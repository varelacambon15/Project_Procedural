// Sonido de los enemigos: reparto de voces (prioridad, topes, liberación), recetas, sitio (distancia, paredes, detrás) y
// FoeSounds con un AudioContext de mentira que cuenta nodos. Cómo suena no lo comprueba ningún test.
import { existsSync } from "node:fs";
import { MECH_FILES, MECH_LINES, mechFile, MechTalk } from "../src/game/mechvoice";
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KINDS } from "../src/game/dummies";
import { FOE_VOICES, floorOf, gaitRate2, soundsOf, stepDb, strikes, wrapTurn } from "../src/game/foedefs";
import { airCut, coverBetween, direction, distanceGain, FALL, occlusionCut, occlusionGain, shelfOf } from "../src/game/foespace";
import { FoeSounds, type Foe } from "../src/game/foesound";
import { FOE_CALL_IDS, FOE_LOOPS, FOE_RMS, FOE_SHOTS, renderFoe, type FoeSoundId } from "../src/game/foesynth";
import { esMezcla, MEZCLAS, ponLector, type MezclaId } from "../src/game/mezclas";
import { loud100, peak } from "../src/game/ambsynth";
import { buildMix } from "../src/game/mixbus";
import { CAPS, CUT, scoreOf, SPARE, threatOf, VoicePool, type Ask, type Group } from "../src/game/voicepool";
import { mulberry32 } from "../src/weapons/rng";

// Grabaciones de mentira, con la duración de verdad
ponLector((f) => ({ duration: MEZCLAS[f.replace(/^mezcla\/(.*)_\d+\.ogg$/, "$1") as MezclaId].seg }) as AudioBuffer);
const ask = (foe: string, group: Group, threat: 0 | 1 | 2 | 3, dist: number, o: Partial<Ask> = {}): Ask => ({ foe, kind: "k" + foe, group, score: scoreOf(group, threat, dist), secs: 1, ...o });

describe("reparto de voces", () => {
  it("te ataca > te ve > cerca > resto, y a igual peligro aviso > disparo > radio > voz > paso > motor", () => {
    expect([threatOf({ attacking: true, sees: true, dist: 40 }), threatOf({ attacking: false, sees: true, dist: 40 }), threatOf({ attacking: false, sees: false, dist: 5 }), threatOf({ attacking: false, sees: false, dist: 30 })]).toEqual([3, 2, 1, 0]);
    expect(scoreOf("motor", 3, 50)).toBeGreaterThan(scoreOf("disparo", 2, 1)); expect(scoreOf("motor", 2, 50)).toBeGreaterThan(scoreOf("voz", 1, 1)); expect(scoreOf("motor", 1, 11)).toBeGreaterThan(scoreOf("voz", 0, 13));
    const g: Group[] = ["aviso", "disparo", "radio", "voz", "paso", "motor"]; for (let i = 1; i < g.length; i++) expect(scoreOf(g[i - 1], 3, 59)).toBeGreaterThan(scoreOf(g[i], 3, 0));
    expect(scoreOf("paso", 2, 3)).toBeGreaterThan(scoreOf("paso", 2, 20)); expect(scoreOf("aviso", 0, 60)).toBeGreaterThan(scoreOf("disparo", 3, 0));
  });
  it("no pasa del tope total ni de los topes por sonido, tipo y enemigo", () => {
    const p = new VoicePool(), r = mulberry32(4), G: Group[] = ["aviso", "disparo", "radio", "voz", "paso", "motor"];
    for (let i = 0, t = 0; i < 6000; i++, t += 0.01) {
      const f = Math.floor(r() * 50); for (const v of p.live) if (v.until <= t) p.ended(v);
      p.ask(t, { foe: "f" + f, kind: "t" + (f % 6), group: G[Math.floor(r() * 6)], score: 0, secs: 0.2 + r(), ...{ score: scoreOf(G[i % 6], Math.floor(r() * 4) as 0, r() * 40) } });
      const L = p.live; expect(L.length).toBeLessThanOrEqual(CAPS.total); expect(p.busy(t)).toBeLessThanOrEqual(CAPS.total + SPARE);
      for (const g of G) expect(L.filter((v) => v.group === g).length).toBeLessThanOrEqual(CAPS.group[g]);
      for (let k = 0; k < 6; k++) expect(L.filter((v) => v.kind === "t" + k && ["paso", "voz", "motor"].includes(v.group)).length).toBeLessThanOrEqual(CAPS.kind);
      expect(L.filter((v) => v.foe === "f" + f && v.group !== "aviso").length).toBeLessThanOrEqual(CAPS.foe);
      expect(new Set(L.map((v) => v.slot)).size).toBe(L.length);
    }
  });
  it("lleno, el que te ataca echa al menos importante; uno igual o peor se queda fuera", () => {
    const p = new VoicePool(); for (let i = 0; i < 6; i++) p.ask(0, ask("p" + i, "paso", 0, 20 + i));
    for (let i = 0; i < 4; i++) p.ask(0, ask("m" + i, "motor", 1, 5)); for (let i = 0; i < 6; i++) p.ask(0, ask("d" + i, "disparo", 2, 10)); expect(p.live.length).toBe(16);
    expect(p.ask(1, ask("x", "motor", 0, 40))).toBeNull(); expect(p.ask(1, ask("x", "paso", 0, 24.5))).toBeNull();
    const got = p.ask(1, ask("y", "aviso", 3, 4))!; expect(got.cut.map((v) => v.foe)).toEqual(["p5"]); expect(p.live.length).toBe(16); expect(p.busy(1)).toBe(17);
    // el canal del cortado no se reutiliza hasta que acaba su fundido
    expect(p.slots[got.cut[0].slot]).toBeNull(); const next = p.ask(1.01, ask("z", "aviso", 3, 5))!; expect(next.voice.slot).not.toBe(got.cut[0].slot);
    expect(p.busy(1.02 + CUT)).toBe(16);
  });
  it("ningún paso, motor, voz ni disparo le quita el sitio a un aviso", () => {
    const p = new VoicePool({ ...CAPS, total: 3 } as unknown as typeof CAPS); for (let i = 0; i < 3; i++) p.ask(0, ask("a" + i, "aviso", 3, 50, { kind: "av" + i }));
    for (const g of ["disparo", "radio", "voz", "paso", "motor"] as Group[]) expect(p.ask(1, ask("n", g, 3, 0)), g).toBeNull();
    expect(p.ask(1, ask("cerca", "aviso", 3, 2))!.cut[0].foe).toMatch(/^a/);
  });
  it("sin sitio repetido: un enemigo no dobla voz, y su paso nuevo releva al viejo", () => {
    const p = new VoicePool(); expect(p.ask(0, ask("a", "voz", 2, 5))).not.toBeNull(); expect(p.ask(1, ask("a", "voz", 3, 5))).toBeNull();
    p.ask(1, ask("a", "paso", 2, 5)); expect(p.ask(1.3, ask("a", "paso", 2, 5))!.cut.length).toBe(1); expect(p.ask(1.31, ask("b", "paso", 2, 5, { kind: "ka" }))).toBeNull(); // (mismo tipo a 10 ms: se funden en uno)
  });
});

describe("recetas", () => {
  const ids = [...new Set(Object.keys(KINDS).flatMap((k) => (["duro", "metal", "blando"] as const).flatMap((f) => soundsOf(k, f))))];
  it("todos los enemigos que se mueven tienen sonido; los inmóviles sin arma y las piezas del jefe final, no", () => {
    expect(Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort()).toEqual(["condenser", "core", "coremod", "nodule", "overcharge", "pylon"]);
    for (const [k, v] of Object.entries(FOE_VOICES)) { expect(KINDS[k], k).toBeTruthy(); expect(!!v.step || !!v.loop, k).toBe(true); expect(v.hurt, k).toBeTruthy(); if (!KINDS[k].shape) expect(v.step, k).toBeTruthy(); }
    expect(ids.length).toBeGreaterThan(50);
    for (const c of FOE_CALL_IDS) expect(ids, c).toContain(`voz:${c}`);
    expect(Object.keys(FOE_SHOTS).filter((s) => !ids.includes(`tiro:${s}` as FoeSoundId))).toEqual([]);
  });
  it("salen a su nivel, sin saturar, sin clic al empezar ni al acabar y siempre iguales", () => {
    for (const id of ids.filter((i) => !i.startsWith("voz:"))) { // (las voces son grabaciones: tests/mezclas.test.ts)
      const x = renderFoe(id, 0, 16000); expect(x.every(Number.isFinite), id).toBe(true); expect(peak(x), id).toBeLessThanOrEqual(0.901);
      if (id.startsWith("bucle:")) { let e = 0, s = 0; for (const v of x) e += v * v; for (let i = 1; i < x.length; i++) s = Math.max(s, Math.abs(x[i] - x[i - 1])); expect(Math.sqrt(e / x.length), id).toBeLessThanOrEqual(FOE_RMS * 1.01); expect(Math.abs(x[0] - x[x.length - 1]), id).toBeLessThanOrEqual(s * 1.05); continue; }
      const l = loud100(x, 16000); expect(l, id).toBeGreaterThan(FOE_RMS * 0.3); expect(l, id).toBeLessThanOrEqual(FOE_RMS * 1.02);
      expect(Math.abs(x[0]), id).toBeLessThan(0.002); expect(Math.abs(x[x.length - 1]), id).toBeLessThan(0.002); expect(x.length / 16000, id).toBeLessThan(1.6);
    }
    expect(renderFoe("paso:media:duro", 1, 16000)).toEqual(renderFoe("paso:media:duro", 1, 16000)); expect(renderFoe("paso:media:duro", 1, 16000)).not.toEqual(renderFoe("paso:media:duro", 0, 16000));
  }, 60_000);
  it("cuanto más pesa, más grave y más fuerte pisa", () => {
    const low = (id: FoeSoundId) => { const x = renderFoe(id, 0, 16000); let l = 0, a = 0, b = 0; for (const v of x) { l += 0.045 * (v - l); a += l * l; b += v * v; } return a / b; }; // (parte por debajo de ~115 Hz)
    expect(low("paso:giga:duro")).toBeGreaterThan(low("paso:media:duro")); expect(low("paso:media:duro")).toBeGreaterThan(low("paso:ligera:duro"));
    expect(stepDb("giga", 2, 1.4)).toBeGreaterThan(stepDb("pesada", 2, 1.04)); expect(stepDb("pesada", 2, 1)).toBeGreaterThan(stepDb("media", 2, 1)); expect(stepDb("media", 0.6, 1)).toBeLessThan(stepDb("media", 3, 1) - 4);
  });
  it("suelos de las muestras de pasos → tres familias", () => { expect([floorOf("rejilla"), floorOf("metal"), floorOf("hormigon"), floorOf("baldosa"), floorOf("arena")]).toEqual(["metal", "metal", "duro", "duro", "blando"]); });
});

describe("compás", () => {
  it("dos apoyos por ciclo, en los extremos del muslo", () => {
    let n = strikes(0, "media"); const at: number[] = []; for (let w = 0; w < Math.PI * 4; w += 0.001) { const k = strikes(w, "media"); if (k !== n) { at.push(w); n = k; } }
    expect(at.length).toBe(4); at.forEach((w) => expect(Math.abs(Math.sin(w))).toBeGreaterThan(0.9999));
  });
  it("el bucle de patas se engancha a la animación: menos de 25 ms de desfase tras un segundo", () => {
    const L = FOE_LOOPS.patas, per = 4.6; let clock = 0.37, pos = 0, rate = 1; // (vueltas)
    for (let i = 0; i < 40; i++) { const dt = 0.05; clock += per * dt; pos += (dt * rate * L.cyc!) / L.sec; rate = gaitRate2("patas", per, wrapTurn(clock - pos)); }
    expect(Math.abs(wrapTurn(clock - pos)) / per).toBeLessThan(0.025);
  });
});

describe("sitio", () => {
  const ear = { pos: { x: 0, y: 1.6, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } };
  it("más lejos, más flojo y más apagado, hasta callar", () => { for (const f of Object.values(FALL)) { expect(distanceGain(1, f)).toBe(1); let p = 1.01; for (let d = 3; d <= f.far; d += 0.5) { const g = distanceGain(d, f); expect(g).toBeLessThan(p); p = g; } expect(distanceGain(f.far, f)).toBe(0); } expect(airCut(30)).toBeLessThan(airCut(10)); });
  it("detrás suena más apagado que delante y arriba más brillante que abajo", () => {
    const s = (x: number, y: number, z: number) => shelfOf(direction({ x, y, z }, ear)); expect(s(0, 1.6, 8)).toBeLessThan(s(0, 1.6, -8) - 5); expect(s(0, 6, -3)).toBeGreaterThan(s(0, -3, -3) + 2);
    expect(direction({ x: 5, y: 1.6, z: 0 }, ear).x).toBeCloseTo(1); expect(Math.abs(direction({ x: 0.2, y: 1.6, z: 0 }, ear).x)).toBeLessThan(0.2);
  });
  it("una pared apaga, una cobertura baja solo un poco y dos paredes más", () => {
    const box = (z: number, h: number) => new THREE.Box3(new THREE.Vector3(-5, 0, z - 0.2), new THREE.Vector3(5, h, z + 0.2)), at = { x: 0, y: 1, z: -10 };
    const c = [[], [box(-8, 1.4)], [box(-5, 4)], [box(-5, 4), box(-7, 4)]].map((b) => coverBetween(ear.pos, at, b)); expect(c).toEqual([0, 0.5, 1, 1.5]);
    for (let i = 1; i < 4; i++) { expect(occlusionGain(c[i])).toBeLessThan(occlusionGain(c[i - 1])); expect(occlusionCut(c[i])).toBeLessThan(occlusionCut(c[i - 1])); }
  });
});

// ---------- AudioContext de mentira ----------
class Param { value = 0; setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } setTargetAtTime(v: number) { this.value = v; } cancelScheduledValues() { /* nada */ } }
function fakeCtx() {
  const ending: { at: number; f: () => void }[] = [], raw = { currentTime: 0, sampleRate: 16000, fixed: 0, live: 0 };
  const node = (extra: object = {}) => { raw.fixed++; const n = { connect<T>(to: T) { return to; }, disconnect() { /* nada */ }, ...extra } as Record<string, unknown>; for (const k of ["gain", "frequency", "detune", "Q", "positionX", "positionY", "positionZ", "pan", "playbackRate"]) n[k] = new Param(); return n; };
  const src = () => { raw.fixed--; let done = false; const n: Record<string, unknown> = node({ onended: null, disconnect() { raw.live--; }, start() { raw.live++; const b = n.buffer as { duration: number }; if (!n.loop) ending.push({ at: raw.currentTime + b.duration, f: end }); }, stop(t?: number) { ending.push({ at: t ?? 0, f: end }); } }), end = () => { if (done) return; done = true; (n.onended as (() => void) | null)?.(); }; return n; };
  Object.assign(raw, { createGain: () => node(), createBiquadFilter: () => node(), createPanner: () => node(), createStereoPanner: () => node(), createWaveShaper: () => node(), createIIRFilter: () => node(), createConvolver: () => node(), createBufferSource: src, createBuffer: (ch: number, n: number, sr: number) => { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, duration: n / sr, getChannelData: (i: number) => d[i] }; } });
  const run = (t: number) => { raw.currentTime += t; for (const e of ending.splice(0)) if (e.at <= raw.currentTime) e.f(); else ending.push(e); };
  return { ctx: raw as unknown as BaseAudioContext, raw, run };
}
const foe = (id: string, key: string, x: number, z: number): Foe & { stepClock: number; attacking: boolean; health: number; seesPlayer: boolean; alive: boolean } => { const k = KINDS[key]; return { id, alive: true, kind: k, group: { position: { x, y: 0, z }, visible: true }, chase: {}, seesPlayer: false, needsLos: true, stepClock: 0, attacking: false, health: 100, maxHp: 100, intangible: false, stasisB: null }; };
function world(seed = 1) { const f = fakeCtx(), mix = buildMix(f.ctx, f.ctx.createGain()), s = new FoeSounds(f.ctx, mix, null, mulberry32(seed)), ear = { pos: { x: 0, y: 1.6, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } }; return { ...f, s, ear, step: (list: Foe[], n = 1, each?: (i: number) => void) => { for (let i = 0; i < n; i++) { each?.(i); f.run(1 / 30); s.update(1 / 30, list, ear); } } }; }
const walk = (l: ReturnType<typeof foe>[], v = 2.4) => () => { for (const f of l) { f.group.position.x += v / 30; f.stepClock += 0.4; if (Math.abs(f.group.position.x) > 12) f.group.position.x = -12; } };

describe("enemigos en marcha", () => {
  it("dormido no suena; despierto pisa y su motor suena; al morir se cortan y solo queda su muerte", () => {
    const w = world(), d = foe("d", "drone", 3, -4), b = foe("b", "basic", 0, -5); d.chase = null; b.chase = null;
    w.step([d, b], 40); expect(w.s.stats().voices).toBe(0); d.chase = {}; b.chase = {};
    w.step([d, b], 60, walk([b])); expect(w.s.playing.map((p) => p.group)).toEqual(expect.arrayContaining(["motor", "paso"]));
    d.alive = false; b.alive = false; w.step([d, b]); expect(w.s.playing.map((p) => [p.group, p.kind])).toEqual(expect.arrayContaining([["voz", "muere:drone"], ["voz", "muere:basic"]])); w.step([d, b], 60); expect(w.s.playing).toEqual([]); expect(w.raw.live).toBe(0); // (desde el 24/12 solo queda su último grito, una vez)
  });
  it("todos los que tienen voz suenan al morir, y un soldado con casco abatido en la cabeza no grita", () => {
    for (const [k, v] of Object.entries(FOE_VOICES)) { expect(v.die, k).toBeTruthy(); expect(esMezcla(`voz.${v.die!}`), k).toBe(true); }
    const pide: string[] = [], w = world(), b = foe("b", "basic", 0, -5) as ReturnType<typeof foe> & { deathHit?: { part: string } }, s = w.s as unknown as { pick(id: string): unknown }, p = s.pick.bind(w.s); s.pick = (id) => { pide.push(id); return p(id); };
    w.step([b], 5); b.deathHit = { part: "head" }; b.alive = false; w.step([b], 3); expect(pide).toContain("voz:casco_corte"); expect(pide).not.toContain("voz:soldado_muere");
  });
  it("el mech habla al verte, avisa de la andanada y no se repite ni se atropella", () => {
    const T = new MechTalk(), R = mulberry32(3), dicho: { t: number; f: string }[] = [];
    for (let t = 0; t < 120; t += 0.1) { const s = T.next("m", t, { sees: t > 2, salvo: Math.abs(t % 9 - 4) < 0.05, low: t > 90 }, R); if (s) { dicho.push({ t, f: mechFile(s.say, s.n) }); T.said("m", t, 2.5); } }
    expect(dicho.length).toBeGreaterThan(6); expect(dicho.length).toBeLessThan(20); for (let i = 1; i < dicho.length; i++) { expect(dicho[i].t - dicho[i - 1].t).toBeGreaterThan(2.5); expect(dicho[i].f).not.toBe(dicho[i - 1].f); }
    for (const f of MECH_FILES) expect(existsSync(`assets/sonidos/${f}`), f).toBe(true); expect(MECH_LINES.ve.length).toBeGreaterThan(1);
  });
  it("el mech coge vueltas al apuntar, purga vapor tras la ráfaga y da la alarma con poca vida", () => {
    const w = world(), m = foe("m", "mech", 0, -8) as ReturnType<typeof foe> & { charge: number; fireT: number }, oye = () => w.s.playing.map((p) => p.kind); m.charge = 0; m.fireT = 0; w.step([m], 5);
    m.charge = 0.2; w.step([m], 2); expect(oye()).toContain("mech"); expect(w.s.playing.some((p) => p.group === "aviso")).toBe(true); w.step([m], 60); m.charge = 0; m.fireT = 1; w.step([m], 3); m.fireT = 0; w.step([m], 2); expect(w.s.playing.some((p) => p.group === "aviso")).toBe(true); w.step([m], 90);
    expect(w.s.playing.some((p) => p.group === "aviso")).toBe(false); m.health = 20; w.step([m], 2); expect(w.s.playing.some((p) => p.group === "aviso")).toBe(true);
  });
  it("50 enemigos: nunca más de 16 voces, el mismo número de nodos y ninguna fuente al parar", () => {
    const w = world(3), keys = ["cyberpistol", "cyberrifle", "basic", "large", "hound", "spider", "drone", "swarmling", "sentinel", "elite"], r = mulberry32(8), l = Array.from({ length: 50 }, (_, i) => foe("f" + i, keys[i % keys.length], (r() - 0.5) * 24, (r() - 0.5) * 24));
    w.step(l, 5); const nodes = w.raw.fixed; expect(w.s.stats().nodes).toBe((CAPS.total + SPARE) * 4);
    w.step(l, 900, (i) => { walk(l)(); const f = l[i % 50]; f.seesPlayer = i % 3 === 0; f.attacking = i % 7 === 0; if (i % 5 === 0) f.health = Math.max(1, f.health - 20); if (i % 2 === 0) w.s.fire(f); expect(w.s.stats().voices).toBeLessThanOrEqual(CAPS.total); expect(w.raw.live).toBeLessThanOrEqual(CAPS.total + SPARE); });
    expect(w.s.peak.voices).toBeGreaterThan(12); expect(w.raw.fixed).toBe(nodes);
    w.s.stop(); w.run(1); expect(w.s.stats()).toMatchObject({ voices: 0, sources: 0 }); expect(w.raw.live).toBe(0);
  }, 30_000);
  it("con todo lleno, quien te ataca se oye y los avisos entran con una llamada", () => {
    const w = world(5), l = Array.from({ length: 40 }, (_, i) => foe("f" + i, ["cyberrifle", "elite", "large", "drone", "sniper"][i % 5], -10 + (i % 10) * 2, -6 - Math.floor(i / 10) * 4)); w.step(l, 60, walk(l));
    const lejos = l[39]; lejos.attacking = true; let oido = 0; w.step(l, 40, () => { walk(l)(); if (w.s.playing.some((p) => p.foe === lejos.id)) oido++; }); expect(oido).toBeGreaterThan(10);
    expect(w.s.warn("shot", l[7].group.position, 0.4, false, 0.26)).toBe(true); expect(w.s.playing.some((p) => p.group === "aviso")).toBe(true); expect(w.s.stats().voices).toBeLessThanOrEqual(CAPS.total);
  });
  it("un enemigo que desaparece de la lista no deja su motor sonando", () => { const w = world(), d = foe("d", "drone", 0, -4); w.step([d], 30); expect(w.s.stats().voices).toBeGreaterThan(0); w.step([], 10); expect(w.raw.live).toBe(0); });
  it("si existe el contador de pisadas de la animación nueva, manda él", () => {
    const w = world(), b = foe("b", "basic", 0, -4); (b as Foe).footwork = { steps: 0 }; const f = (b as Foe).footwork!; w.step([b], 30, walk([b])); expect(w.s.playing.some((p) => p.group === "paso")).toBe(false);
    w.step([b], 1, () => { walk([b])(); f.steps++; }); expect(w.s.playing.some((p) => p.group === "paso")).toBe(true);
  });
});
