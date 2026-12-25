import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MusicDirector, type MusicCtx } from "../src/game/music";

/**
 * Banco de escucha sin navegador: reproductores con reloj propio, tiempo de carga, latencia al arrancar y la cola
 * muda REAL de cada fichero. Mide lo que oiría el jugador: potencia total (suma de volumen²) y desfase entre capas.
 */
const FPS = 60, DT = 1 / FPS;
/** Último segundo con sonido de cada fichero, medido con ffmpeg (umbral: 8 dB por debajo de su media). */
const AUDIBLE: Record<string, number> = { i2: 115.5, i3: 117, p2: 110, d1: 112.5, j1: 119.5, l1: 29.5 };
const BPM: Record<string, number> = { t: 90, i: 150, p: 140, j: 160, d: 172, h: 92, s: 92, r: 128 };
let bank: SimAudio[] = [], loadS = 0.4, latS = 0.05;
class SimAudio {
  id: string; preload = ""; volume = 1; paused = true; readyState = 0; duration = NaN; playbackRate = 1;
  private _src: string; private age = 0; private lat = 0; private pos = 0; private h: Array<() => void> = [];
  constructor(src = "") { this._src = src; this.id = src.replace(/^.*\/|\.ogg$/g, ""); bank.push(this); }
  get src() { return this._src; }
  set src(v: string) { this._src = v; if (!v) this.paused = true; }
  get currentTime() { return this.pos; }
  set currentTime(v: number) { this.pos = v; }
  addEventListener(_: string, f: () => void) { this.h.push(f); }
  play() { if (this.paused) { this.paused = false; this.lat = latS; } return Promise.resolve(); }
  pause() { this.paused = true; }
  tick(dt: number) {
    this.age += dt;
    if (this.readyState === 0 && this.age >= loadS) { this.readyState = 4; this.duration = this.id === "l1" ? 30 : 120; for (const f of this.h) f(); }
    if (this.paused || this.readyState < 2) return;
    if (this.lat > 0) { this.lat -= dt; return; }
    this.pos = Math.min(this.duration, this.pos + dt * this.playbackRate);
  }
  get power() {
    if (this.paused || this.readyState < 2 || this.lat > 0 || this.pos >= (AUDIBLE[this.id] ?? this.duration)) return 0;
    return this.volume ** 2;
  }
}
const prev = (globalThis as { Audio?: unknown }).Audio;
beforeEach(() => { bank = []; loadS = 0.4; latS = 0.05; (globalThis as { Audio?: unknown }).Audio = SimAudio; });
afterEach(() => { (globalThis as { Audio?: unknown }).Audio = prev; });

/** Avanza `s` segundos y devuelve la potencia relativa (1 = una pista a pleno) y el desfase máximo entre capas (ms). */
function run(m: MusicDirector, s: number, c: MusicCtx, full = 1) {
  let min = Infinity, jump = 0, last = -1, off = 0; const pow: number[] = [];
  for (let i = 0; i < Math.round(s * FPS); i++) {
    for (const a of bank) a.tick(DT);
    m.update(DT, c);
    const p = bank.reduce((x, a) => x + a.power, 0) / full;
    pow.push(p); min = Math.min(min, p); if (last >= 0) jump = Math.max(jump, Math.abs(p - last)); last = p;
    const on = bank.filter((a) => a.power > full * 0.02 && BPM[a.id[0]]);
    for (const a of on) for (const b of on) if (a !== b && a.id[0] === b.id[0]) {
      const beat = 60 / BPM[a.id[0]], d = (((a.currentTime - b.currentTime) % beat) + beat * 1.5) % beat - beat / 2;
      off = Math.max(off, Math.abs(d) * 1000);
    }
  }
  return { min, jump, off, pow, end: last };
}
/** Volumen pleno de una pista con los ajustes por defecto. */
function fullPower() { const m = new MusicDirector(); const r = run(m, 8, { scene: "range", intensity: 0 }); bank = []; return r.end; }
const R = (intensity: 0 | 1 | 2): MusicCtx => ({ scene: "raid", intensity });
const show = (n: string, r: { min: number; jump: number; off: number }) => process.env.MUSICA_NUM && console.log(`${n}: mínimo ${(10 * Math.log10(Math.max(1e-4, r.min))).toFixed(1)} dB · salto por fotograma ${(r.jump * 100).toFixed(1)} % · desfase ${r.off.toFixed(0)} ms`);
/** Sin corte: nunca baja más de 1,5 dB, ni salta más de un 6 % de potencia en un fotograma. */
function noCut(n: string, r: { min: number; jump: number; off: number }) {
  show(n, r);
  if (process.env.MUSICA_NUM) return;
  expect(10 * Math.log10(r.min), n).toBeGreaterThan(-1.5); expect(r.jump, n).toBeLessThan(0.06); expect(r.off, n).toBeLessThan(20);
}

describe("la música no se corta", () => {
  it("al entrar en combate (alerta y combate, con la pista precargada o llegando tarde)", () => {
    const F = fullPower();
    for (const load of [0.05, 0.4, 2]) {
      loadS = load; bank = []; const m = new MusicDirector(); run(m, 8, R(0), F);
      noCut(`alerta, carga ${load} s`, run(m, 4.13, R(1), F));
      noCut(`combate, carga ${load} s`, run(m, 4.13, R(2), F));
      noCut(`vuelta a la calma, carga ${load} s`, run(m, 6, R(0), F));
    }
  });
  it("al entrar en incursión desde el hall pasando por la carga, aunque la carga dure un suspiro", () => {
    const F = fullPower();
    for (const load of [0.05, 1.5]) for (const wait of [0.3, 3]) {
      loadS = load; bank = []; const m = new MusicDirector(); run(m, 10, { scene: "range", intensity: 0 }, F);
      noCut(`carga ${wait} s (fichero ${load} s)`, run(m, wait, { scene: "loading", intensity: 0 }, F));
      noCut(`incursión tras ${wait} s (fichero ${load} s)`, run(m, 8, R(1), F));
    }
  });
  it("una carga no cambia de canción: sigue lo que sonaba, sin la capa de combate, y del hall se pasa al nivel en un solo cruce", () => {
    const F = fullPower(), m = new MusicDirector(), carga: MusicCtx = { scene: "hold", intensity: 0 };
    run(m, 8, { scene: "hall", intensity: 0 }, F); const antes = m.current; noCut("carga", run(m, 5, carga, F)); expect(m.current).toBe(antes);
    noCut("al nivel", run(m, 8, R(0), F)); expect(m.current).toBe("i1");
    run(m, 6, R(2), F); expect(m.current).toBe("i3"); noCut("carga tras un combate", run(m, 6, carga, F)); expect(m.current).toBe("i1");
    bank = []; const nuevo = new MusicDirector(); run(nuevo, 3, carga, F); expect(nuevo.current).toBe("l1"); // (al arrancar no sonaba nada)
  });
  it("al aparecer el jefe y en su segunda fase", () => {
    const F = fullPower(), m = new MusicDirector(); run(m, 8, R(2), F);
    noCut("jefe", run(m, 6, { scene: "boss", intensity: 2, bossPhase: 1 }, F));
    noCut("jefe, fase 2", run(m, 6, { scene: "boss", intensity: 2, bossPhase: 2 }, F));
  });
  it("si la intensidad va y viene cada poco", () => {
    const F = fullPower(), m = new MusicDirector(); run(m, 8, R(0), F);
    let w = { min: 9, jump: 0, off: 0 };
    for (const i of [1, 2, 1, 2, 0, 1, 2, 1] as const) { const r = run(m, 0.55, R(i), F); w = { min: Math.min(w.min, r.min), jump: Math.max(w.jump, r.jump), off: Math.max(w.off, r.off) }; }
    noCut("vaivén", w);
  });
  it("en los bucles ni al cambiar de capa cerca del final (las pistas tienen cola muda)", () => {
    const F = fullPower();
    for (const s of ["raid", "procnet"] as const) for (const i of [0, 1, 2] as const) {
      bank = []; const m = new MusicDirector(); run(m, 8, { scene: s, intensity: i }, F);
      noCut(`bucle ${s} ${i}`, run(m, 125, { scene: s, intensity: i }, F));
    }
    bank = []; const m = new MusicDirector(); run(m, 113, { scene: "procnet", intensity: 0 }, F);
    noCut("cambio de capa en la cola", run(m, 8, { scene: "procnet", intensity: 1 }, F));
  });
  it("los momentos cortos (subir de nivel, legendaria) agachan la música en rampa, no de golpe", () => {
    const F = fullPower(), m = new MusicDirector(); run(m, 8, R(2), F);
    const music = () => bank.filter((a) => /^i/.test(a.id)).reduce((x, a) => x + a.power, 0) / F;
    let last = music(), jump = 0, min = 1;
    m.sting("legendary");
    for (let i = 0; i < 12 * FPS; i++) { for (const a of bank) a.tick(DT); m.update(DT, R(2)); const p = music(); jump = Math.max(jump, Math.abs(p - last)); min = Math.min(min, p); last = p; }
    show("momento corto", { min, jump, off: 0 });
    if (process.env.MUSICA_NUM) return;
    expect(min).toBeLessThan(0.2); expect(jump).toBeLessThan(0.1); expect(last).toBeGreaterThan(0.95);
  });
});

describe("transiciones restantes: las que el turno anterior no midió", () => {
  const F0 = () => fullPower();
  it("defensa: oleada a oleada (d1<->d2), en frío y con carga lenta", () => {
    const F = F0();
    for (const load of [0.05, 0.4, 2, 4]) {
      bank = []; const m = new MusicDirector(); run(m, 8, R(2), F);
      loadS = load; // la pista de defensa no está precargada desde incursión: este retraso es real
      noCut(`defensa entra, carga ${load} s`, run(m, 6, { scene: "defense", intensity: 1, wave: false }, F));
      noCut(`defensa, oleada, carga ${load} s`, run(m, 6, { scene: "defense", intensity: 2, wave: true }, F));
      noCut(`defensa, calma, carga ${load} s`, run(m, 6, { scene: "defense", intensity: 0, wave: false }, F));
    }
  });
  it("procnet5 (fase final): p1->p4 y procnet p3->p4 sin corte", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, { scene: "procnet", intensity: 0 }, F);
    noCut("procnet5 alerta", run(m, 6, { scene: "procnet5", intensity: 1 }, F));
    noCut("procnet5 combate", run(m, 6, { scene: "procnet5", intensity: 2 }, F));
    bank = []; const m2 = new MusicDirector(); run(m2, 8, { scene: "procnet", intensity: 2 }, F);
    noCut("procnet3->5 en combate", run(m2, 6, { scene: "procnet5", intensity: 2 }, F));
  });
  it("bucle de jefe y de defensa, y cambio en la cola muda (j1/d1)", () => {
    const F = F0();
    for (const [name, c] of [["jefe", { scene: "boss", intensity: 2, bossPhase: 1 }], ["defensa d1", { scene: "defense", intensity: 0, wave: false }], ["defensa d2", { scene: "defense", intensity: 2, wave: true }]] as const) {
      bank = []; const m = new MusicDirector(); run(m, 8, c, F);
      noCut(`bucle ${name}`, run(m, 125, c, F));
    }
    bank = []; const m = new MusicDirector(); run(m, 8, { scene: "boss", intensity: 2, bossPhase: 1 }, F); run(m, 104, { scene: "boss", intensity: 2, bossPhase: 1 }, F);
    noCut("jefe cambia de fase en la cola", run(m, 8, { scene: "boss", intensity: 2, bossPhase: 2 }, F));
    bank = []; const m2 = new MusicDirector(); run(m2, 8, { scene: "defense", intensity: 0, wave: false }, F); run(m2, 101, { scene: "defense", intensity: 0, wave: false }, F);
    noCut("defensa cambia de oleada en la cola", run(m2, 8, { scene: "defense", intensity: 2, wave: true }, F));
  });
  it("ascensor SHAFT: viaje (s1) entra y sale sin corte", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, R(1), F);
    noCut("entra el viaje", run(m, 7, { scene: "shaft", intensity: 0, travel: true }, F));
    noCut("llega a la planta", run(m, 7, { scene: "shaft", intensity: 1, travel: false }, F));
    noCut("vuelve el viaje", run(m, 7, { scene: "shaft", intensity: 2, travel: true }, F));
  });
  it("si el jefe aparece y desaparece cada poco (escena que oscila)", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, R(2), F);
    let w = { min: 9, jump: 0, off: 0 };
    for (const c of [{ scene: "boss", intensity: 2, bossPhase: 1 }, R(2), { scene: "boss", intensity: 2, bossPhase: 2 }, R(1)] as MusicCtx[]) { const r = run(m, 0.55, c, F); w = { min: Math.min(w.min, r.min), jump: Math.max(w.jump, r.jump), off: Math.max(w.off, r.off) }; }
    noCut("oscilación con jefe", w);
    noCut("y al quedarse en jefe", run(m, 6, { scene: "boss", intensity: 2, bossPhase: 2 }, F));
  });
  it("hall<->campo de tiro oscilando y lista del hall al cerrar el bucle", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, { scene: "range", intensity: 0 }, F);
    let w = { min: 9, jump: 0, off: 0 };
    for (const c of [{ scene: "hall", intensity: 0 }, { scene: "range", intensity: 0 }, { scene: "hall", intensity: 0 }, { scene: "range", intensity: 0 }] as MusicCtx[]) { const r = run(m, 0.55, c, F); w = { min: Math.min(w.min, r.min), jump: Math.max(w.jump, r.jump), off: Math.max(w.off, r.off) }; }
    noCut("oscilación hall/campo", w);
    noCut("hall se queda", run(m, 8, { scene: "hall", intensity: 0 }, F));
    noCut("hall: ambient-03 -> h1", run(m, 125, { scene: "hall", intensity: 0 }, F));
    noCut("hall: h1 -> ambient-03", run(m, 125, { scene: "hall", intensity: 0 }, F));
  });
  it("bucles de título, mando, campo de tiro y carga (l1 es corta y sin pulso)", () => {
    const F = F0();
    for (const [name, c, s] of [["título", { scene: "title", intensity: 0 }, 125], ["mando", { scene: "command", intensity: 0 }, 125], ["campo", { scene: "range", intensity: 0 }, 125], ["carga", { scene: "loading", intensity: 0 }, 40]] as const) {
      bank = []; const m = new MusicDirector(); run(m, 8, c, F);
      noCut(`bucle ${name}`, run(m, s, c, F));
    }
  });
  it("silencio breve y largo: al volver no salta por fotograma", () => {
    const F = F0();
    for (const [name, sil] of [["silencio de 1 s", 1], ["silencio de 6 s", 6]] as const) {
      bank = []; const m = new MusicDirector(); run(m, 8, R(2), F);
      run(m, sil, { scene: "silent", intensity: 0 }, F); // bajar a silencio es a propósito: ahí no se mide mínimo
      const r = run(m, 8, R(2), F);
      const rec = r.pow.findIndex((p) => p > 0.95) / FPS;
      show(name, { min: r.end, jump: r.jump, off: 0 }); if (process.env.MUSICA_NUM) console.log(`${name}: vuelve a pleno en ${rec.toFixed(2)} s`);
      if (process.env.MUSICA_NUM) continue;
      expect(r.jump, name).toBeLessThan(0.06); expect(r.end, name).toBeGreaterThan(0.95); expect(rec, name).toBeLessThan(4);
    }
  });
  it("carga muy lenta en frío (10 s): la vieja no debe retirarse a mitad", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, R(2), F);
    loadS = 10;
    noCut("defensa, carga de 10 s", run(m, 16, { scene: "defense", intensity: 1, wave: true }, F));
  });
  it("los cinco momentos cortos agachan la música en rampa", () => {
    const F = F0();
    for (const s of ["levelUp", "victory", "defeat", "legendary", "levelDone"] as const) {
      bank = []; const m = new MusicDirector(); run(m, 8, R(2), F);
      const music = () => bank.filter((a) => /^i/.test(a.id)).reduce((x, a) => x + a.power, 0) / F;
      let last = music(), jump = 0, min = 1;
      m.sting(s);
      for (let i = 0; i < 16 * FPS; i++) { for (const a of bank) a.tick(DT); m.update(DT, R(2)); const p = music(); jump = Math.max(jump, Math.abs(p - last)); min = Math.min(min, p); last = p; }
      show(`momento ${s}`, { min, jump, off: 0 });
      if (process.env.MUSICA_NUM) continue;
      expect(min, s).toBeLessThan(0.2); expect(jump, s).toBeLessThan(0.1); expect(last, s).toBeGreaterThan(0.95);
    }
  });
  it("un momento corto durante un cruce de capas no rompe el cruce", () => {
    const F = F0(), m = new MusicDirector(); run(m, 8, R(0), F);
    run(m, 0.4, R(1), F);
    m.sting("legendary");
    const music = () => bank.filter((a) => /^i/.test(a.id)).reduce((x, a) => x + a.power, 0) / F;
    let last = music(), jump = 0;
    for (let i = 0; i < 12 * FPS; i++) { for (const a of bank) a.tick(DT); m.update(DT, R(1)); const p = music(); jump = Math.max(jump, Math.abs(p - last)); last = p; }
    show("legendaria en pleno cruce", { min: last, jump, off: 0 });
    if (process.env.MUSICA_NUM) return;
    expect(jump).toBeLessThan(0.1); expect(last).toBeGreaterThan(0.95);
  });
});

describe("entrada a compás", () => {
  const start = (m: MusicDirector, id: string) => { for (let i = 0; i < 6 * FPS; i++) { for (const a of bank) a.tick(DT); m.update(DT, ctx); const a = bank.find((x) => x.id === id && !x.paused); if (a) return bank.find((x) => x.id === from && !x.paused)!.currentTime; } return NaN; };
  let ctx: MusicCtx = R(0), from = "i1";
  it("la capa entra en un pulso y la pista de otro modo en un compás, y pronto", () => {
    for (const t of [6.03, 7.21, 8.37]) {
      bank = []; const m = new MusicDirector(); run(m, t, R(0)); const t0 = bank.find((a) => a.id === "i1" && !a.paused)!.currentTime;
      ctx = R(2); from = "i1"; const at = start(m, "i3");
      expect(Math.abs(at / 0.4 - Math.round(at / 0.4)) * 400).toBeLessThan(75); // se lanza en el pulso (150 bpm), adelantada lo que tarda en sonar
      expect(at - t0).toBeLessThan(0.7);
      run(m, 6, R(2)); const t1 = bank.find((a) => a.id === "i3" && !a.paused)!.currentTime;
      ctx = { scene: "boss", intensity: 2 }; from = "i3"; const bt = start(m, "j1");
      expect(Math.abs(bt / 1.6 - Math.round(bt / 1.6)) * 1600).toBeLessThan(75); // compás de la incursión
      expect(bt - t1).toBeLessThan(1.9);
    }
  });
});
