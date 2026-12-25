// Ambiente sonoro: acústica de sala (RT60 y respuestas), recetas, reglas por sala y mezcla con un AudioContext de mentira
// que cuenta nodos (nada colgado al cambiar de sala, pausar o salir). Cómo suena no lo comprueba ningún test.
import { describe, expect, it } from "vitest";
import { measureRt, quantize, renderIR, RT_LIMITS, rt60, spaceKey, wetDb, type Space } from "../src/game/acoustics";
import { MEZCLAS, ponLector, type MezclaId } from "../src/game/mezclas";
import { AMB_IDS, AMBIENCES, ambOfTheme, ambScene, bedMix, eventPool, MOOD_PACE, pickEvent, placeEvent, reactionOf, sizeOf, STYLE_EVENTS, type AmbCtx, type AmbId } from "../src/game/ambdefs";
import { AmbientSound, toEar } from "../src/game/ambience";
import { EVENT_RMS, EVENTS, loud100, peak, renderEvent, renderTexture, TEXTURE_RMS, TEXTURES, type EventId, type TextureId } from "../src/game/ambsynth";
import { buildMix, DUCK, DUCK_TAU, duckAmount, RoomReverb } from "../src/game/mixbus";
import { RAID_THEMES } from "../src/game/raidgen";
import { mulberry32 } from "../src/weapons/rng";

const SR = 48000;
const nave: Space = { w: 36, d: 36, h: 8, finish: "chapa" }, cuarto: Space = { w: 14, d: 12, h: 4, finish: "chapa" }, cabina: Space = { w: 4, d: 4, h: 3.3, finish: "cabina" };

ponLector((f) => ({ duration: MEZCLAS[f.replace(/^mezcla\/(.*)_\d+\.ogg$/, "$1") as MezclaId].seg }) as AudioBuffer);
describe("acústica de sala", () => {
  it("el RT60 crece con el volumen y se queda en márgenes creíbles", () => {
    expect(rt60(nave)[1]).toBeGreaterThan(rt60(cuarto)[1]); expect(rt60(cuarto)[1]).toBeGreaterThan(rt60(cabina)[1]);
    expect(rt60(nave)[1]).toBeGreaterThan(1.4); expect(rt60(nave)[1]).toBeLessThan(2.8);
    expect(rt60(cabina)[1]).toBeLessThan(0.6);
    for (const id of AMB_IDS) for (const v of rt60({ w: 30, d: 30, h: 7, finish: AMBIENCES[id].finish, open: AMBIENCES[id].open })) { expect(v).toBeGreaterThanOrEqual(RT_LIMITS[0]); expect(v).toBeLessThanOrEqual(RT_LIMITS[1]); }
  });
  it("sin techo la sala es mucho más seca; el papel se come los agudos", () => {
    expect(rt60({ ...nave, finish: "hormigon", open: true })[1]).toBeLessThan(rt60({ ...nave, finish: "hormigon" })[1] * 0.5);
    const [lo, , hi] = rt60({ ...nave, finish: "archivo" }); expect(hi).toBeLessThan(lo * 0.5);
  });
  it("la respuesta cumple el RT60 calculado (±25 %), con energía 1, sin muestras rotas y siempre igual", () => {
    for (const s of [nave, cuarto, { w: 22, d: 20, h: 8.7, finish: "piedra" } as Space]) {
      const [l, r] = renderIR(s, SR), rt = rt60(quantize(s))[1], m = (measureRt(l, SR) + measureRt(r, SR)) / 2;
      expect(m / rt).toBeGreaterThan(0.75); expect(m / rt).toBeLessThan(1.25);
      let e = 0; for (const c of [l, r]) for (const v of c) e += v * v; expect(e / 2).toBeCloseTo(1, 1);
      expect(l.every(Number.isFinite)).toBe(true); expect(peak(l)).toBeLessThanOrEqual(1);
    }
    expect(renderIR(cuarto, SR)[0]).toEqual(renderIR(cuarto, SR)[0]);
  });
  it("salas casi iguales comparten respuesta y el nivel de sala no pasa del directo", () => {
    expect(spaceKey({ ...nave, w: 35.2 })).toBe(spaceKey(nave)); expect(spaceKey({ ...nave, w: 36, d: 28 })).toBe(spaceKey({ ...nave, w: 28, d: 36 }));
    expect(spaceKey(nave)).not.toBe(spaceKey(cuarto));
    for (const s of [nave, cuarto, cabina]) { expect(wetDb(s)).toBeLessThanOrEqual(-11); expect(wetDb(s)).toBeGreaterThanOrEqual(-18); }
  });
});

describe("recetas", () => {
  it("los sucesos salen al nivel de referencia, sin saturar y acaban en silencio", () => {
    for (const id of Object.keys(EVENTS) as EventId[]) {
      const x = renderEvent(id, 0, 24000), d = x.length / 24000;
      expect(x.every(Number.isFinite), id).toBe(true); expect(peak(x), id).toBeLessThanOrEqual(0.901);
      const r = loud100(x, 24000); expect(r, id).toBeLessThanOrEqual(EVENT_RMS * 1.02); expect(r, id).toBeGreaterThan(EVENT_RMS * 0.35);
      expect(Math.abs(x[x.length - 1]), id).toBeLessThan(0.002); expect(d, id).toBeLessThan(4.6);
    }
  });
  it("dos versiones del mismo suceso son distintas y la misma se repite igual", () => {
    expect(renderEvent("crujido", 0, 24000)).toEqual(renderEvent("crujido", 0, 24000)); expect(renderEvent("crujido", 1, 24000)).not.toEqual(renderEvent("crujido", 0, 24000));
  });
  it("las texturas cierran el bucle sin salto, en estéreo y al nivel de referencia", () => {
    for (const id of Object.keys(TEXTURES) as TextureId[]) {
      const { data: [l, r] } = renderTexture(id); let e = 0, step = 0;
      for (const c of [l, r]) for (const v of c) e += v * v;
      expect(Math.sqrt(e / (2 * l.length)), id).toBeCloseTo(TEXTURE_RMS, 3);
      for (let i = 1; i < l.length; i++) step = Math.max(step, Math.abs(l[i] - l[i - 1]));
      expect(Math.abs(l[0] - l[l.length - 1]), id).toBeLessThanOrEqual(step * 1.05);
      expect(l, id).not.toEqual(r);
    }
  }, 60_000);
});

describe("reglas por sitio y por sala", () => {
  it("todos los temas de incursión y los modos tienen ambiente propio", () => {
    for (const t of RAID_THEMES) { expect(ambOfTheme(t.id)).toBe(t.id); expect(eventPool(t.id as AmbId).length).toBeGreaterThanOrEqual(5); expect(AMBIENCES[t.id as AmbId].layers.some((l) => l.role === "tension")).toBe(true); }
    const firmas = AMB_IDS.map((id) => AMBIENCES[id].layers.map((l) => l.tex + l.db).join()); expect(new Set(firmas).size).toBe(AMB_IDS.length);
    expect(ambOfTheme("no-existe")).toBe("nexus");
  });
  it("la sala cambia la mezcla: combate, despejada, pasillo, jefe y tamaño", () => {
    const calma = bedMix("sala", "calma", nave), lucha = bedMix("sala", "combate", nave), limpia = bedMix("sala", "limpia", nave);
    expect(lucha.db.tension).toBeGreaterThan(-3); expect(calma.db.tension).toBeLessThan(-50); expect(limpia.db.tension).toBeLessThan(-50);
    expect(lucha.db.vida).toBeLessThan(calma.db.vida); expect(limpia.db.maquina).toBeLessThan(calma.db.maquina - 5);
    expect(bedMix("jefe", "combate", nave).db.tension).toBeGreaterThan(lucha.db.tension); expect(bedMix("pasillo", "calma", nave).db.maquina).toBeLessThan(calma.db.maquina);
    expect(sizeOf(nave)).toBeGreaterThan(sizeOf(cuarto)); expect(bedMix("sala", "calma", cuarto).db.maquina).toBeGreaterThan(calma.db.maquina); expect(bedMix("sala", "calma", cuarto).cutoff).toBeGreaterThan(calma.cutoff);
  });
  it("los sucesos salen del atrezo que los explica, nunca encima del jugador, y no se repiten seguidos", () => {
    const r = mulberry32(3), me = { x: 0, y: 1.6, z: 0 }, goteo = { id: "goteo", w: 1, at: "techo" } as const;
    expect(placeEvent(goteo, me, me, nave, r, [{ id: "desk", x: 5, z: 5 }, { id: "pipe", x: 6, z: 2 }])).toMatchObject({ x: 6, z: 2, far: false });
    for (const id of AMB_IDS) for (const e of eventPool(id, Object.keys(STYLE_EVENTS))) { const p = placeEvent(e, me, { x: 4, y: 0, z: -3 }, nave, r), d = Math.hypot(p.x, p.z); expect(d).toBeGreaterThanOrEqual(2.99); expect(d).toBeLessThan(39); expect(p.far).toBe(e.at === "lejos"); }
    let last: EventId | undefined; for (let i = 0; i < 200; i++) { const e = pickEvent(eventPool("foundry"), r, last)!; expect(e.id).not.toBe(last); last = e.id; }
    expect(MOOD_PACE.combate).toBeGreaterThan(MOOD_PACE.calma * 2);
  });
  it("las reacciones llegan después de la explosión y se apagan con la distancia", () => {
    const cerca = reactionOf("explosion", "foundry", 5), lejos = reactionOf("explosion", "foundry", 30);
    expect(cerca.every((e) => e.at >= 0.15)).toBe(true); expect(lejos[0].db).toBeLessThan(cerca[0].db - 8);
    expect(reactionOf("explosion", "arena", 5).some((e) => e.id === "sacudida")).toBe(false); // (sin techo no hay estructura que cruja)
  });
  const base: AmbCtx = { screen: "juego", pos: { x: 0, y: 0, z: 10 }, night: false, fighting: 0 };
  it("elige sitio: hall, mando, campo de tiro de día y de noche, distrito, supervivencia, cabina y sala de incursión", () => {
    expect(ambScene(base)!.id).toBe("hall"); expect(ambScene({ ...base, pos: { x: 40, y: 0, z: 18 } })!.id).toBe("command");
    expect(ambScene({ ...base, pos: { x: 0, y: 0, z: 50 } })!.id).toBe("range"); expect(ambScene({ ...base, pos: { x: 0, y: 0, z: 50 }, night: true })!.id).toBe("night");
    expect(ambScene({ ...base, hunt: true })!.id).toBe("city"); expect(ambScene({ ...base, waves: { x0: -30, x1: 30, z0: -76, z1: -1 }, fighting: 1 })).toMatchObject({ id: "survival", mood: "alerta" });
    const raid = { theme: "biolab", type: "sala" as const, w: 24, d: 24, h: 6, open: false, center: { x: 0, y: 0, z: 0 }, styles: ["pit"], props: [], started: false, cleared: false };
    expect(ambScene({ ...base, raid })).toMatchObject({ id: "biolab", mood: "calma" }); expect(ambScene({ ...base, raid, cabin: true })!.id).toBe("shaft");
    expect(ambScene({ ...base, raid: { ...raid, started: true }, fighting: 0 })!.mood).toBe("alerta"); expect(ambScene({ ...base, raid: { ...raid, started: true }, fighting: 2 })!.mood).toBe("combate");
    expect(ambScene({ ...base, raid: { ...raid, started: true, cleared: true }, fighting: 2 })!.mood).toBe("limpia");
  });
  it("portada y carga en silencio, pausa a cero y menús de fondo", () => {
    expect(ambScene({ ...base, screen: "portada" })).toBeNull(); expect(ambScene({ ...base, screen: "pausa" })!.level).toBe(0); expect(ambScene({ ...base, screen: "menu" })!.level).toBeLessThan(0.5);
  });
});

// ---------- AudioContext de mentira: cuenta nodos conectados y deja correr el reloj a mano ----------
class Param { value = 0; setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime(v: number) { this.value = v; } setTargetAtTime(v: number) { this.value = v; } cancelScheduledValues() { /* nada */ } }
function fakeCtx() {
  const on = new Set<object>(), ending: { at: number; f: () => void }[] = [];
  const ctx = { currentTime: 0, sampleRate: 8000, on, convolvers: 0 };
  const node = (extra: object = {}) => { const n = { connect<T>(to: T) { on.add(n); return to; }, disconnect() { on.delete(n); }, gain: new Param(), frequency: new Param(), detune: new Param(), Q: new Param(), positionX: new Param(), positionY: new Param(), positionZ: new Param(), playbackRate: new Param(), ...extra }; return n; };
  const src = () => { const n = node({ onended: null as null | (() => void), start(t: number) { if (!n.loop && n.buffer) ending.push({ at: (t ?? 0) + n.buffer.duration, f: () => n.onended?.() }); }, stop(t: number) { ending.push({ at: t, f: () => n.onended?.() }); } }) as ReturnType<typeof node> & { onended: null | (() => void); loop?: boolean; buffer?: { duration: number } }; return n; };
  Object.assign(ctx, { createGain: () => node(), createBiquadFilter: () => node(), createPanner: () => node(), createWaveShaper: () => node(), createIIRFilter: () => node(), createOscillator: src, createBufferSource: src,
    createConvolver: () => { ctx.convolvers++; return node(); }, createBuffer: (ch: number, n: number, sr: number) => { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, duration: n / sr, sampleRate: sr, getChannelData: (c: number) => d[c] }; } });
  const run = (t: number) => { ctx.currentTime += t; for (const e of ending.splice(0)) if (e.at <= ctx.currentTime) e.f(); else ending.push(e); };
  return { ctx: ctx as unknown as BaseAudioContext, raw: ctx, run };
}

describe("mezcla y limpieza", () => {
  it("el atenuador no se mueve con pasos y baja del todo con disparos y avisos", () => {
    for (const d of [DUCK.sfx, DUCK.cue]) { expect(duckAmount(0, d)).toBe(0); expect(duckAmount(d.lo, d)).toBe(0); expect(20 * Math.log10(1 - duckAmount(d.hi * 2, d))).toBeCloseTo(-d.depth, 5); expect(duckAmount(d.hi * 0.9, d)).toBeGreaterThan(duckAmount(d.lo * 1.1, d)); }
    // un aviso flojo de 35 ms (media rectificada 0,016) llega al tope antes de acabar: clip·(1−e^(−t/tau)) ≥ hi
    const lvl = Math.min(DUCK.cue.clip, 0.016 * DUCK.cue.drive) * (1 - Math.exp(-0.02 / DUCK_TAU)); expect(lvl).toBeGreaterThan(DUCK.cue.hi);
  });
  it("una convolución por sala y nunca más de dos durante el cruce", () => {
    const { ctx, run } = fakeCtx(), room = new RoomReverb(ctx, ctx.createGain());
    room.setRoom(cuarto); expect(room.active).toBe(1); room.setRoom({ ...cuarto, w: 14.4 }); expect(room.active).toBe(1);
    room.setRoom(nave); expect(room.active).toBe(2); room.setRoom(cabina); expect(room.active).toBe(2);
    run(2); room.sweep(); expect(room.active).toBe(1); room.setRoom(null); run(2); room.sweep(); expect(room.active).toBe(0);
  });
  it("tras cambiar 6 veces de tema y 30 de sala, pausar y salir no queda ningún nodo de más", () => {
    const { ctx, raw, run } = fakeCtx(), mix = buildMix(ctx, ctx.createGain()), amb = new AmbientSound(ctx, mix, mulberry32(9)), ear = { pos: { x: 0, y: 1.6, z: 0 }, quat: { x: 0, y: 0, z: 0, w: 1 } };
    const base0 = raw.on.size, ids = AMB_IDS.slice(0, 3);
    for (let i = 0; i < 30; i++) {
      const id = ids[Math.floor(i / 5) % 3], s = (level: number) => ({ id, type: "sala" as const, mood: (["calma", "combate", "limpia"] as const)[i % 3], center: { x: 0, y: 0, z: 0 }, styles: [], props: [], level, space: { ...cuarto, w: 12 + (i % 5) * 4 } });
      amb.set(s(1)); for (let k = 0; k < 60; k++) { run(0.1); amb.update(0.1, ear); if (k === 30) amb.react("explosion", { x: 4, y: 0, z: 4 }); }
      expect(amb.stats().beds).toBeLessThanOrEqual(2); expect(amb.stats().rooms).toBeLessThanOrEqual(2);
      if (i % 10 === 9) { amb.set(s(0)); for (let k = 0; k < 60; k++) { run(0.1); amb.update(0.1, ear); } expect(amb.stats()).toMatchObject({ beds: 0, events: 0 }); }
    }
    amb.stop(); for (let k = 0; k < 60; k++) { run(0.1); amb.update(0.1, ear); }
    expect(amb.stats()).toMatchObject({ beds: 0, events: 0, rooms: 0 }); expect(raw.on.size).toBeLessThanOrEqual(base0);
  }, 60_000);
  it("un punto delante del jugador queda en −Z del oyente aunque gire", () => {
    const q = { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }; // (90° a la izquierda: mira a −X)
    const v = toEar({ x: -5, y: 0, z: 0 }, { pos: { x: 0, y: 0, z: 0 }, quat: q }); expect(v.z).toBeCloseTo(-5); expect(v.x).toBeCloseTo(0);
  });
});
