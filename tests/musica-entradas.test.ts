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
