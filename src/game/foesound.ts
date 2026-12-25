// Los enemigos se oyen: pisadas con cada apoyo, motores, voces sin palabras y disparos, con dirección, distancia y
// paredes. Mira a los enemigos (no los toca), decide qué pide cada uno y el reparto (voicepool.ts) dice qué cabe.
// También pasan por aquí los disparos del pack, la radio de la escuadra y los avisos de ataque (`warn`), para que un
// solo tope mande sobre todo lo que hacen. Dormidos (sin persecución) y muertos: callados.
import type * as THREE from "three";
import { ALARM_DB, ARM_DB, CALL_DB, DIE_DB, FOE_VOICES, floorOf, gaitRate2, HURT_DB, motorRate, soundsOf, stepDb, strikes, VENT_DB, wrapTurn, type FoeVoice } from "./foedefs";
import { airCut, BIG_FALL, coverBetween, direction, distanceGain, FALL, occlusionCut, occlusionGain, shelfOf, type Cover, type Ear3, type Fall, type P3 } from "./foespace";
import { Strips, type Place } from "./foestrips";
import { FOE_LOOPS, FOE_SR, isLoop, renderFoe, variantsOf, type FoeCallId, type FoeSoundId, type StepFloor } from "./foesynth";
import { CAPS, CUT, scoreOf, SPARE, threatOf, VoicePool, type Group, type Threat, type Voice } from "./voicepool";
import { toBuffer, type RenderQueue } from "./ambrender";
import { MECH_DB, MechTalk, type MechSay } from "./mechvoice";
import type { Mix } from "./mixbus";
import type { WarnKind } from "./warnsfx";
import { mezcla, type MezclaId } from "./mezclas";
import type { Surface } from "./surfaces";

/** Lo que se mira de un enemigo (`Dummy` lo cumple). */
export interface Foe {
  id: string; alive: boolean; kind: { key: string; shape?: string; scale?: number; boss?: boolean; cy?: number };
  group: { position: P3; visible: boolean }; chase: unknown; seesPlayer: boolean; needsLos: boolean;
  /** Reloj de la animación del paso y si está atacando o amagando. */ stepClock: number; attacking: boolean;
  health: number; maxHp: number; intangible: boolean; stasisB: unknown; footwork?: { steps: number };
  /** Cómo ha muerto (zona del golpe). */ deathHit?: { part: string } | null; /** Mech: disparo que se carga, ráfaga en curso y andanada que viene. */ charge?: number; fireT?: number; salvoK?: number;
}
interface Mem { dead?: boolean; mech?: { charge: number; fire: number; salvo: number; armT: number; ventT: number; alarmT: number }; seq: number; x: number; z: number; speed: number; strike: number; steps: number; clock: number; turns: number; hp: number; hurt: number; hurtT: number; callT: number; saw: boolean; hot: number; cover: Cover; coverT: number; floor: StepFloor; floorT: number; jump: boolean; dist: number; threat: Threat; at: P3; loopT: number }
interface Sound { v: Voice; foe: Foe | null; mem: Mem | null; at: P3; /** Dónde está respecto a los pies de su dueño: le sigue. */ off: P3; base: number; fall: Fall; loop?: { id: NonNullable<FoeVoice["loop"]>; pos: number; rate: number; t: number }; cover: Cover }
const db = (x: number) => Math.pow(10, x / 20), EMPTY: readonly THREE.Box3[] = [];
/** Tras un ataque, cuánto sigue contando como «te está atacando» (s). */
const HOT = 1.2;

export class FoeSounds {
  readonly pool = new VoicePool(); private strips: Strips; private bank = new Map<string, AudioBuffer>(); private bytes = 0; private sounds = new Map<Voice, Sound>();
  private mem = new WeakMap<Foe, Mem>(); private seq = 0; private t10 = 0; private t20 = 0; private ear: Ear3 = { pos: { x: 0, y: 0, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } };
  private rays = 0; private quiet = true; private rot = 0;
  /** Cajas del nivel, suelo bajo un punto y muestra de disparo del pack: los pone main.ts. */
  boxes: () => readonly THREE.Box3[] = () => EMPTY;
  floorAt: ((p: P3) => Surface) | null = null;
  pack: ((weapon: string) => AudioBuffer | null) | null = null;
  /** Para medir: máximos y coste medio del paso (ms). */
  peak = { voices: 0, sources: 0 }; ms = 0; refused = 0; stolen = 0;
  constructor(private a: BaseAudioContext, private mix: Mix, private queue: RenderQueue | null = null, private rand: () => number = Math.random) { this.strips = new Strips(a, CAPS.total + SPARE); }

  stats() { const g: Partial<Record<Group, number>> = {}; for (const v of this.pool.live) g[v.group] = (g[v.group] ?? 0) + 1; return { voices: this.pool.live.length, busy: this.pool.busy(this.a.currentTime), sources: this.strips.sources, nodes: this.strips.nodes, groups: g, peak: { ...this.peak }, bank: this.bank.size, kb: Math.round(this.bytes / 1024), refused: this.refused, stolen: this.stolen, ms: this.ms }; }
  /** Voces que suenan ahora (para pruebas): de quién y qué. */
  get playing() { return this.pool.live.map((v) => ({ foe: v.foe, kind: v.kind, group: v.group, score: v.score })); }

  // ---------- Búferes ----------
  private buffer(id: FoeSoundId, v: number): AudioBuffer | null {
    if (id.startsWith("voz:")) return mezcla(`voz.${id.slice(4)}` as MezclaId, this.rand); // (grabaciones: ya tienen su caché)
    const key = `${id}#${v}`, b = this.bank.get(key);
    if (b) { this.bank.delete(key); this.bank.set(key, b); return b; }
    const keep = (x: AudioBuffer) => { this.bank.set(key, x); this.bytes += x.length * 4; for (const [k, o] of this.bank) { if (this.bytes < 9e6) break; this.bank.delete(k); this.bytes -= o.length * 4; } return x; }; // (tira lo que lleva más sin usarse)
    if (this.queue) { this.queue.ask("foe:" + key, { kind: "foe", id, v, sr: FOE_SR }, (r) => { if (!this.bank.has(key)) keep(toBuffer(this.a, r)); }); return null; }
    return keep(toBuffer(this.a, { sr: FOE_SR, ch: [renderFoe(id, v)] }));
  }
  /** Frase del mech (la pone main.ts). */ line: ((s: MechSay, n: number) => AudioBuffer | null) | null = null; private talk = new MechTalk();
  /** Cualquier versión ya calculada; si no hay ninguna, la pide y calla. */
  private pick(id: FoeSoundId) { const n = variantsOf(id), k = Math.floor(this.rand() * n); for (let i = 0; i < n; i++) { const b = this.buffer(id, (k + i) % n); if (b) return b; } return null; }
  private known = new Set<string>();
  private prepare(kind: string, floor: StepFloor) {
    const key = kind + floor; if (this.known.has(key)) return; this.known.add(key);
    for (const id of soundsOf(kind, floor)) for (let v = 0; v < variantsOf(id); v++) this.buffer(id, v);
  }

  // ---------- Sitio y volumen ----------
  private placeOf(at: P3, base: number, fall: Fall, cover: Cover): Place & { d: number } {
    const v = direction(at, this.ear); return { dir: v, d: v.d, level: base * distanceGain(v.d, fall) * occlusionGain(cover), cut: Math.min(occlusionCut(cover), airCut(v.d)), shelf: shelfOf(v) };
  }
  /** Paredes entre el oyente y un punto: con presupuesto por paso, y la respuesta vale un cuarto de segundo. */
  private coverOf(m: Mem | null, at: P3): Cover {
    const t = this.a.currentTime; if (m && t - m.coverT < 0.25) return m.cover;
    if (this.rays <= 0) return m ? m.cover : 0; this.rays--;
    const c = coverBetween(this.ear.pos, at, this.boxes()); if (m) { m.cover = c; m.coverT = t; } return c;
  }

  private ask(foe: Foe | null, m: Mem | null, group: Group, buf: AudioBuffer | null, base: number, at: P3, o: { rate?: number; fall?: Fall; bus?: AudioNode; threat?: Threat; kind?: string; id?: string; loop?: Sound["loop"]; offset?: number } = {}): Sound | null {
    if (!buf || this.quiet) return null;
    const fall = o.fall ?? FALL[group], d = Math.hypot(at.x - this.ear.pos.x, at.y - this.ear.pos.y, at.z - this.ear.pos.z); if (d >= fall.far) return null;
    const threat = o.threat ?? m?.threat ?? 1, rate = o.rate ?? 1, got = this.pool.ask(this.a.currentTime, { foe: foe?.id ?? o.id ?? "", kind: foe?.kind.key ?? o.kind ?? "", group, score: scoreOf(group, threat, d), secs: o.loop ? Infinity : (buf.duration - (o.offset ?? 0)) / rate });
    if (!got) { this.refused++; return null; }
    for (const v of got.cut) { this.stolen++; this.strips.cut(v.slot, CUT); this.sounds.delete(v); }
    const cover = this.coverOf(m, m ? m.at : at), p = foe?.group.position ?? at, s: Sound = { v: got.voice, foe, mem: m, at: { x: at.x, y: at.y, z: at.z }, off: { x: at.x - p.x, y: at.y - p.y, z: at.z - p.z }, base, fall, loop: o.loop, cover };
    this.sounds.set(got.voice, s);
    this.strips.start(got.voice.slot, buf, o.bus ?? this.mix.foe, this.placeOf(at, base, fall, cover), { rate, loop: !!o.loop, offset: o.offset, fade: o.loop ? 0.25 : 0, done: () => { this.pool.ended(got.voice); this.sounds.delete(got.voice); } });
    const n = this.pool.live.length; if (n > this.peak.voices) this.peak.voices = n; if (this.strips.sources > this.peak.sources) this.peak.sources = this.strips.sources;
    return s;
  }
  private end(s: Sound, fade: number) { this.strips.cut(s.v.slot, fade); this.pool.release(s.v, this.a.currentTime, fade); this.sounds.delete(s.v); }
  private voiceOf(foe: Foe, group: Group) { for (const s of this.sounds.values()) if (s.foe === foe && s.v.group === group) return s; return null; }

  // ---------- Lo que le mandan ----------
  /** Enemigo vivo más cercano a un punto (quién ha disparado), entre los que se oyen en este paso. */
  private near(at: P3, max = 2.6): Foe | null { let b: Foe | null = null, bd = max; for (const f of this.list) { if (!f.alive) continue; const p = f.group.position, d = Math.hypot(p.x - at.x, p.z - at.z); if (d < bd) { bd = d; b = f; } } return b; }
  private list: readonly Foe[] = [];
  /** Disparo de un soldado con una muestra del pack (con la sala, como hasta ahora). Quien dispara cuenta como «te ataca». */
  shot(buf: AudioBuffer | null, gain: number, at: P3, rate = 0.95 + this.rand() * 0.1) {
    const f = this.near(at), m = f ? this.of(f) : null; if (m) { m.hot = this.a.currentTime + HOT; m.threat = 3; }
    this.ask(f, m, "disparo", buf, gain, at, { rate, bus: this.mix.sfx, threat: 3 });
  }
  /** Disparo de los que salían mudos (dron, torreta, centinela, lanzador, artillero, francotirador, mech, jefe). */
  fire(f: Foe) {
    const v = FOE_VOICES[f.kind.key], s = v?.shot, m = this.of(f), t = this.a.currentTime; m.hot = t + HOT; m.threat = 3; if (!s) return;
    const at = this.mouth(f), rate = 0.95 + this.rand() * 0.1;
    if ("synth" in s) this.ask(f, m, "disparo", this.pick(`tiro:${s.synth}`), db(s.db), at, { rate, bus: this.mix.sfx, threat: 3 });
    else this.ask(f, m, "disparo", this.pack?.(s.pack) ?? null, s.gain, at, { rate: rate * (s.rate ?? 1), bus: this.mix.sfx, threat: 3 });
  }
  /** Frase de la escuadra: una cada vez y solo la quita un aviso. Devuelve si suena. */
  say(buf: AudioBuffer | null, gain: number, at: P3): boolean { const f = this.near(at, 3); return !!this.ask(f, f ? this.of(f) : null, "radio", buf, gain, at, { bus: this.mix.sfx, threat: 3 }); }
  /**
   * Aviso de un ataque que llega en `dur` s: una mezcla de grabaciones cuyo golpe está AL FINAL, así que se empieza por
   * donde haga falta para que acabe a la vez que el ataque. `gain` es su `WARN_SFX.gain[kind]`.
   * Va por el bus de avisos, seco, y aparta ambiente y enemigos; ningún otro sonido se lo quita.
   * Si nace en un enemigo le sigue; si es un punto del suelo (bomba, misil), se queda ahí. En `beep`, `dur` es la cercanía (0..1) y sube el tono.
   */
  warn(kind: WarnKind, at: P3, dur: number, heavy: boolean, gain: number): boolean {
    if (this.quiet) return false;
    const beep = kind === "beep", len = Math.max(0.1, Math.min(1.6, dur)), rate = beep ? 1 + 0.35 * dur : heavy ? 0.86 : 1, b = mezcla(`aviso.${kind}`, this.rand); if (!b) return false;
    const f = this.near(at, 1), m = f ? this.of(f) : null; if (m) { m.hot = this.a.currentTime + Math.max(HOT, dur); m.threat = 3; }
    return !!this.ask(f, m, "aviso", b, gain * (heavy ? 1.15 : 1), at, { rate, offset: beep ? 0 : Math.max(0, b.duration - len * rate), bus: this.mix.cue, threat: 3, kind, id: f ? undefined : kind });
  }

  // ---------- Cada fotograma ----------
  private of(f: Foe): Mem {
    let m = this.mem.get(f); const p = f.group.position;
    if (!m) { const c = f.stepClock; m = { seq: 0, x: p.x, z: p.z, speed: 0, strike: NaN, steps: f.footwork?.steps ?? 0, clock: c, turns: 0, hp: f.health, hurt: 0, hurtT: -9, callT: -9, saw: false, hot: -9, cover: 0, coverT: -9, floor: "duro", floorT: -9, jump: false, dist: 99, threat: 0, at: { x: p.x, y: p.y, z: p.z }, loopT: -9 }; this.mem.set(f, m); }
    return m;
  }
  /** Boca o centro del cuerpo. */
  private mouth(f: Foe): P3 { const p = f.group.position, k = f.kind.scale ?? 1, up = f.kind.shape && f.kind.shape !== "humanoid" ? f.kind.cy ?? 0.6 : 1.55; return { x: p.x, y: p.y + up * k, z: p.z }; }

  /** Calla a todos (pausa, menú, parada del tiempo, salir del nivel). */
  stop(fade = 0.12) { if (this.quiet) return; this.quiet = true; for (const s of [...this.sounds.values()]) this.end(s, fade); }
  /** Un paso de juego. `foes`: todos los del mundo; `dt` en segundos reales. */
  update(dt: number, foes: readonly Foe[], ear: Ear3) {
    const t0 = performance.now(), t = this.a.currentTime; this.quiet = false; this.list = foes; this.seq++; this.rays = 4;
    this.ear = { pos: { x: ear.pos.x, y: ear.pos.y, z: ear.pos.z }, quat: { x: ear.quat.x, y: ear.quat.y, z: ear.quat.z, w: ear.quat.w } };
    const slow = (this.t10 -= dt) <= 0, move = (this.t20 -= dt) <= 0; if (slow) this.t10 = 0.1; if (move) this.t20 = 0.05;
    let floors = slow ? 1 : 0; const wants: { f: Foe; m: Mem; v: FoeVoice; score: number }[] = [], n = foes.length; this.rot = n ? (this.rot + 1) % n : 0;
    for (let i = 0; i < n; i++) {
      const f = foes[(i + this.rot) % n], v = FOE_VOICES[f.kind.key]; if (!v) continue; // (empieza cada vez por uno distinto: el presupuesto de paredes se reparte)
      const m = this.of(f), p = f.group.position; if (f.alive && f.group.visible) m.seq = this.seq; else { if (!f.alive && !m.dead) { m.dead = true; if (f.group.visible) this.dies(f, v); } continue; } // (sin marcar = callado: ver abajo)
      m.dead = false;
      const sp = dt > 1e-4 ? Math.hypot(p.x - m.x, p.z - m.z) / dt : m.speed; m.speed += (Math.min(sp, 12) - m.speed) * Math.min(1, dt * 10); m.x = p.x; m.z = p.z;
      const d = (m.dist = Math.hypot(p.x - ear.pos.x, p.y - ear.pos.y, p.z - ear.pos.z)), awake = !!f.chase && !f.stasisB, clock = f.stepClock;
      m.at.x = p.x; m.at.y = p.y + Math.max(0.9, (f.kind.cy ?? 1) * (f.kind.scale ?? 1)); m.at.z = p.z;
      if (f.attacking) m.hot = Math.max(m.hot, t + 0.3);
      // (quien no comprueba si te ve —robots de cerca— cuenta como que te ve si no hay pared en medio)
      const human = !f.kind.shape || f.kind.shape === "humanoid", sees = awake && (human || f.needsLos ? f.seesPlayer : d < 25 && m.cover < 1);
      m.threat = threatOf({ attacking: awake && m.hot > t, sees, dist: d });
      if (d < 50) this.prepare(f.kind.key, m.floor);
      if (d < 50 && t - m.coverT > 0.25) this.coverOf(m, m.at);
      if (v.step && floors > 0 && d < 30 && m.speed > 0.3 && t - m.floorT > 1.5 && this.floorAt) { floors--; m.floorT = t; m.floor = floorOf(this.floorAt(p)); }

      // Pisada: justo cuando el pie apoya (contador de la pisada nueva si existe; si no, el reloj de la animación)
      if (v.step) {
        const k = strikes(clock, v.step), st = f.footwork?.steps, hit = st !== undefined ? st !== m.steps : k !== m.strike && !Number.isNaN(m.strike);
        m.strike = k; m.steps = st ?? 0;
        if (hit && !f.stasisB && m.speed > 0.25 && (v.step !== "mech" || awake)) this.ask(f, m, "paso", this.pick(`paso:${v.step}:${m.floor}`), db(stepDb(v.step, m.speed, f.kind.scale ?? 1)), { x: p.x, y: p.y + 0.05, z: p.z }, { rate: 0.94 + this.rand() * 0.12, fall: v.big || v.step === "giga" ? BIG_FALL : undefined });
      }
      const adv = clock - m.clock; m.clock = clock;
      if (v.loop?.gait) { const turns = Math.max(0, adv) * v.loop.gait; m.turns += ((dt > 1e-4 ? turns / dt : 0) - m.turns) * Math.min(1, dt * 12); }

      // Voces: al verte, al dolerse y al saltar
      if (awake) {
        if (sees && !m.saw && t - m.callT > 7 && v.call && !this.voiceOf(f, "radio")) { if (this.ask(f, m, "voz", this.pick(`voz:${v.call}`), db(CALL_DB), this.mouth(f), { rate: (v.pitch ?? 1) * (0.96 + this.rand() * 0.08), fall: v.big ? BIG_FALL : undefined })) m.callT = t; }
        if (f.intangible && !m.jump && v.jump) this.ask(f, m, "voz", this.pick(`voz:${v.jump}`), db(CALL_DB), this.mouth(f));
      }
      m.saw = sees; m.jump = f.intangible;
      if (f.health < m.hp - 0.01) m.hurt += (m.hp - f.health) / Math.max(1, f.maxHp); else m.hurt = Math.max(0, m.hurt - dt * 0.15);
      m.hp = f.health;
      if (m.hurt > (f.kind.boss ? 0.05 : 0.12) && t - m.hurtT > 0.9 && v.hurt && f.chase) { m.hurtT = t; m.hurt = 0; const o = this.voiceOf(f, "voz"); if (o) this.end(o, CUT); this.ask(f, m, "voz", this.pick(`voz:${v.hurt}`), db(HURT_DB), this.mouth(f), { rate: (v.pitch ?? 1) * (0.95 + this.rand() * 0.1), fall: v.big ? BIG_FALL : undefined }); }
      if (v.arm && awake) this.menace(f, m, v, t);
      if (slow && v.loop && awake && d < (v.big ? BIG_FALL : FALL.motor).far && (v.loop.gait ? m.turns > 0.4 : !v.loop.moving || m.speed > 0.4)) wants.push({ f, m, v, score: scoreOf("motor", m.threat, d) });
    }
    if (slow) this.motors(wants, t);
    // Los que ya no están, han muerto o duermen: se apagan enseguida (los disparos ya hechos acaban su cola)
    for (const s of [...this.sounds.values()]) {
      const g = s.v.group, f = s.foe; if (!f || !s.mem) continue;
      if (s.mem.seq !== this.seq && g !== "disparo") { this.end(s, 0.06); continue; }
      if (g === "motor" && (!f.chase || f.stasisB)) this.end(s, 0.2);
    }
    for (const v of this.pool.overdue(t)) { const s = this.sounds.get(v); if (s) this.end(s, CUT); else this.pool.ended(v); }
    if (move) for (const s of this.sounds.values()) this.follow(s, t);
    this.ms += (performance.now() - t0 - this.ms) * 0.05;
  }
  /** Muere: lo suyo se corta en el acto (ver `update`) y queda el último grito, o el robot que se apaga, donde ha caído. */
  private dies(f: Foe, v: FoeVoice) {
    if (!v.die) return; const o = this.voiceOf(f, "voz"); if (o) this.end(o, CUT); const head = v.radio && f.deathHit?.part === "head";
    this.ask(null, null, "voz", this.pick(`voz:${head ? "casco_corte" : v.die}`), db(DIE_DB), this.mouth(f), { rate: (v.pitch ?? 1) * (0.94 + this.rand() * 0.12), fall: v.big ? BIG_FALL : undefined, threat: 3, kind: `muere:${f.kind.key}`, id: `muere:${f.id}` });
  }
  /** Mech: cañones que cogen vueltas al empezar a apuntar, vapor al acabar la ráfaga, alarma con poca vida y frases. */
  private menace(f: Foe, m: Mem, v: FoeVoice, t: number) {
    const M = (m.mech ??= { charge: 0, fire: 0, salvo: 0, armT: -9, ventT: -9, alarmT: -9 }), ch = f.charge ?? 0, fi = f.fireT ?? 0, sa = f.salvoK ?? 0, low = f.health < f.maxHp * 0.25;
    const suena = (id: FoeCallId, d: number) => this.ask(f, m, "aviso", this.pick(`voz:${id}`), db(d), this.mouth(f), { rate: 0.97 + this.rand() * 0.06, fall: BIG_FALL, threat: 3, kind: id });
    if (v.arm && ch > 0 && M.charge <= 0 && t - M.armT > 2.5 && suena(v.arm, ARM_DB)) M.armT = t;
    if (v.vent && fi <= 0 && M.fire > 0 && t - M.ventT > 5 && suena(v.vent, VENT_DB)) M.ventT = t;
    if (v.alarm && low && t - M.alarmT > 6 && suena(v.alarm, ALARM_DB)) M.alarmT = t;
    if (v.talk && this.line) { const s = this.talk.next(f.id, t, { sees: f.seesPlayer || m.threat >= 2, salvo: sa > 0 && M.salvo <= 0, low }, this.rand); if (s) { const b = this.line(s.say, s.n); if (b && this.ask(f, m, "radio", b, db(MECH_DB), this.mouth(f), { fall: BIG_FALL, threat: 3 })) this.talk.said(f.id, t, b.duration); } }
    M.charge = ch; M.fire = fi; M.salvo = sa;
  }
  /** Motores: los que más importan; los demás esperan callados. Quien ya suena tiene preferencia, para que no parpadee. */
  private motors(wants: { f: Foe; m: Mem; v: FoeVoice; score: number }[], t: number) {
    const on = (f: Foe) => this.voiceOf(f, "motor"); wants.sort((a, b) => b.score - a.score);
    for (const s of [...this.sounds.values()]) if (s.v.group === "motor") { const w = wants.find((x) => x.f === s.foe); if (!w) this.end(s, 0.25); else s.v.score = w.score; }
    for (const { f, m, v } of wants.slice(0, CAPS.group.motor + 1)) {
      if (on(f) || t - m.loopT < 0.5) continue; const l = v.loop!, id = `bucle:${l.id}` as FoeSoundId, b = this.pick(id); if (!b || !isLoop(id)) continue;
      const cyc = FOE_LOOPS[l.id].cyc, turn = l.gait ? m.clock * l.gait : 0, from = cyc ? (((turn % cyc) + cyc) % cyc) / cyc : this.rand(), rate = l.gait ? gaitRate2(l.id, m.turns, 0) : motorRate(m.speed, false);
      m.loopT = t; this.ask(f, m, "motor", b, db(l.db), this.body(f), { rate, loop: { id: l, pos: from * (cyc ?? 1), rate, t }, offset: from * b.duration, fall: v.big ? BIG_FALL : undefined });
    }
  }
  private body(f: Foe): P3 { const p = f.group.position; return { x: p.x, y: p.y + (f.kind.cy ?? 0.5) * (f.kind.scale ?? 1), z: p.z }; }
  private follow(s: Sound, t: number) {
    const f = s.foe, m = s.mem;
    if (f && m && s.v.group !== "disparo") { const p = f.group.position; s.at.x = p.x + s.off.x; s.at.y = p.y + s.off.y; s.at.z = p.z + s.off.z; s.cover += (m.cover - s.cover) * 0.35; }
    let base = s.base;
    if (s.loop && m) {
      const l = s.loop, def = l.id, L = FOE_LOOPS[def.id]; let r: number;
      if (def.gait) {
        // Lleva la cuenta de por dónde va el bucle y lo arrima a las patas
        l.pos += ((t - l.t) * l.rate * (L.cyc ?? 1)) / L.sec; r = gaitRate2(def.id, m.turns, wrapTurn(m.clock * def.gait - l.pos)); base *= Math.min(1, m.speed / 2);
      } else { r = motorRate(m.speed, m.threat === 3); if (def.moving) base *= Math.min(1, m.speed / 3); }
      l.t = t; if (Math.abs(r - l.rate) > 0.004) { l.rate = r; this.strips.rate(s.v.slot, r); }
    }
    const pl = this.placeOf(s.at, base, s.fall, s.cover); this.strips.place(s.v.slot, pl);
    if (s.v.group !== "motor" && m && s.v.group !== "aviso" && s.v.group !== "radio" && s.v.group !== "disparo") s.v.score = scoreOf(s.v.group, m.threat, pl.d);
  }
}
