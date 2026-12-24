// Motor de efectos (animefx.ts): topes, limpieza y geometría de los rayos; y su sonido (fxsynth.ts, fxsound.ts): pegada,
// bucles sin salto, sitio y reparto. Cómo se ven y cómo suenan de verdad no lo comprueba ningún test.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { ANIME_CAPS, AnimeFx, animeFx, esEnergia, paleta, trazoRayo } from "../src/game/animefx";
import { FX_BUCLES, FX_IDS, FX_SR, renderFx } from "../src/game/fxsynth";
import { FX_VOCES, FxSounds, situar, TOTAL_FX } from "../src/game/fxsound";
import { settings } from "../src/game/settings";
import { mulberry32 } from "../src/weapons/rng";

const P = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

describe("motor de efectos", () => {
  it("el rayo empieza y acaba donde debe, y solo se quiebra por el medio", () => {
    const a = P(0, 9, 0), b = P(1, 0, -3), r = trazoRayo(a, b, 0.2, mulberry32(3)); expect(r[0].equals(a)).toBe(true); expect(r[r.length - 1].equals(b)).toBe(true); expect(r.length).toBeGreaterThan(8);
    const l = new THREE.Line3(a, b), q = P(); for (const p of r) expect(l.closestPointToPoint(p, true, q).distanceTo(p)).toBeLessThan(a.distanceTo(b) * 0.45); expect(trazoRayo(a, a, 0.2)).toHaveLength(2);
  });
  it("azul y violeta son energía (llevan rayos); naranja, rojo y gris, no", () => { for (const c of [0x4aa8ff, 0x9a4dff, 0x5affc8]) expect(esEnergia(c), c.toString(16)).toBe(true); for (const c of [0xff8420, 0xff2010, 0x808080, 0xffc040]) expect(esEnergia(c), c.toString(16)).toBe(false); for (const c of paleta(0xff8420)) expect(c.r).toBeGreaterThan(c.b); });
  it("una escena, un motor; no cuelga nada hasta que alguien lo anima", () => { const s = new THREE.Scene(), f = animeFx(s); expect(animeFx(s)).toBe(f); f.explosion(P(0, 1, 0), 0xff8420, 3); expect(s.children).toHaveLength(0); f.update(1 / 60); expect(s.children).toHaveLength(1); f.update(1 / 60); expect(s.children).toHaveLength(1); });
  it("por muchos estallidos que haya no pasa del tope de cada calidad, y se apaga solo", () => {
    const q = settings.quality; for (const c of ["low", "medium", "high"] as const) {
      settings.quality = c; const f = animeFx(new THREE.Scene()); for (let i = 0; i < 60; i++) { f.explosion(P(i % 7, 1, -5), i % 2 ? 0x4aa8ff : 0xff8420, 4); f.onda(P(), 0xff8420, 12, "fuego"); f.bola(P(0, 1, 0), P(0, 0, -9), 0x9a4dff, 0.3, 1 / 60); f.update(1 / 60); const n = f.stats(); expect(n.sprites).toBeLessThanOrEqual(ANIME_CAPS[c].sprites); expect(n.escombros).toBeLessThanOrEqual(ANIME_CAPS[c].escombros); expect(n.cristales).toBeLessThanOrEqual(128); }
      for (let i = 0; i < 60 * 9; i++) f.update(1 / 60); expect(f.activo, c).toBe(false);
    } settings.quality = q;
  });
  it("`reset` lo quita todo, también lo que estaba en cola", () => { const f = animeFx(new THREE.Scene()), g = vi.fn(); f.onda(P(), 0x4aa8ff, 9, "energia"); f.cristales(P(), 0x9fe8ff, 2, 20, 3); f.luego(0.5, g); f.reset(); f.update(1); expect(g).not.toHaveBeenCalled(); expect(f.activo).toBe(false); });
  it("avisa de lo que se oye, con su tamaño", () => { const o: [string, number][] = []; AnimeFx.oye = (q, _p, t) => o.push([q, t]); try { const f = animeFx(new THREE.Scene()); f.explosion(P(), 0xff8420, 3); f.rayo(P(0, 9, 0), P(), 0x4aa8ff, { ancho: 0.1 }); f.rayo(P(), P(0, 0, 1), 0x4aa8ff, { ancho: 0.01 }); expect(o[0]).toEqual(["explosion", 3]); expect(o.filter(([q]) => q === "rayo")).toHaveLength(1); } finally { AnimeFx.oye = null; } });
});

describe("recetas del sonido", () => {
  const rms = (x: Float32Array, a: number, b: number) => { const i0 = Math.floor(a * FX_SR), i1 = Math.min(x.length, Math.floor(b * FX_SR)); let s = 0; for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, i1 - i0)); };
  it("los golpes pegan: el pico llega antes de 60 ms y el arranque manda sobre la cola", () => {
    for (const id of FX_IDS.filter((x) => x !== "succion" && !x.startsWith("tiempo") && !(FX_BUCLES as readonly string[]).includes(x))) {
      const x = renderFx(id); let m = 0, i0 = 0; x.forEach((v, i) => { expect(Number.isFinite(v)).toBe(true); if (Math.abs(v) > m) { m = Math.abs(v); i0 = i; } });
      expect(i0 / FX_SR, id).toBeLessThan(0.06); expect(m, id).toBeLessThanOrEqual(1); expect(m, id).toBeGreaterThan(0.85); expect(rms(x, 0, 0.06) / rms(x, 0.3, 0.9), id).toBeGreaterThan(2); expect(Math.abs(x[x.length - 1]), id).toBeLessThan(0.01);
    }
  }, 20000);
  it("los bucles cierran sin salto y a nivel parejo", () => { for (const id of FX_BUCLES) { const x = renderFx(id); let d = 0; for (let i = 1; i < 4000; i++) d = Math.max(d, Math.abs(x[i] - x[i - 1])); expect(Math.abs(x[0] - x[x.length - 1]), id).toBeLessThanOrEqual(d * 1.2); const a = rms(x, 0, 0.4), b = rms(x, 0.5, 0.9); expect(a / b, id).toBeGreaterThan(0.55); expect(a / b, id).toBeLessThan(1.8); } }, 20000);
  it("el tiempo se para con un golpe y se va apagando; y al seguir, sube hasta el golpe", () => {
    const a = renderFx("tiempoPara"), b = renderFx("tiempoSigue"); for (const x of [a, b]) for (const v of x) if (!Number.isFinite(v) || Math.abs(v) > 1) throw new Error("fuera de rango");
    expect(rms(a, 0, 0.5)).toBeGreaterThan(rms(a, 1, 1.5) * 1.4); expect(rms(a, 1, 1.5)).toBeGreaterThan(rms(a, 2.5, 3)); expect(rms(b, 0.5, 0.7)).toBeGreaterThan(rms(b, 0.1, 0.3) * 1.5); expect(rms(b, 0.72, 0.9)).toBeGreaterThan(rms(b, 0.2, 0.5) * 2);
  });
  it("la misma variante sale siempre igual y otra variante es otra", () => { expect(renderFx("chispa", 1)).toEqual(renderFx("chispa", 1)); expect(renderFx("chispa", 1)).not.toEqual(renderFx("chispa", 2)); });
});

describe("reparto del sonido", () => {
  const mundo = () => {
    let nodos = 0; const param = () => ({ value: 0, setTargetAtTime() {} }), nodo = (extra = {}) => { nodos++; const n: Record<string, unknown> = { connect: (x: unknown) => x, disconnect: () => { nodos--; }, gain: param(), pan: param(), frequency: param(), playbackRate: param(), threshold: param(), ratio: param(), knee: param(), attack: param(), release: param(), start() {}, stop() {}, ...extra }; return n; };
    const ctx = { currentTime: 1, sampleRate: FX_SR, createDynamicsCompressor: nodo, createGain: nodo, createBiquadFilter: nodo, createStereoPanner: nodo, createBufferSource: nodo, createBuffer: (_c: number, n: number, sr: number) => ({ duration: n / sr, getChannelData: () => new Float32Array(n) }) };
    const s = new FxSounds(ctx as unknown as BaseAudioContext, { sfx: nodo() } as never, null); return { ctx, s };
  };
  it("se oye del lado bueno, más bajo y más apagado cuanto más lejos", () => {
    const q = new THREE.Quaternion(), o = { pos: P(), quat: q }; expect(situar(P(5, 0, 0), o).pan).toBeGreaterThan(0.5); expect(situar(P(-5, 0, 0), o).pan).toBeLessThan(-0.5); expect(Math.abs(situar(P(0, 0, -5), o).pan)).toBeLessThan(0.01);
    q.setFromAxisAngle(P(0, 1, 0), Math.PI); expect(situar(P(5, 0, 0), o).pan).toBeLessThan(-0.5); const c = situar(P(0, 0, 2), o), l = situar(P(0, 0, 40), o); expect(c.gain).toBeGreaterThan(l.gain * 5); expect(c.brillo).toBeGreaterThan(l.brillo * 3); expect(Math.abs(situar(P(0.1, 0, 0), o).pan)).toBeLessThan(0.05);
  });
  it("el estallido grande tapa al chispazo de al lado, pero no al de lejos; y no se pasa del tope de voces", () => {
    const { ctx, s } = mundo(); s.preparar(); expect(s.estado.banco).toBe(TOTAL_FX);
    expect(s.suena("boomGrande", P(0, 0, -4))).toBe(true); expect(s.suena("chispa", P(1, 0, -4))).toBe(false); expect(s.suena("chispa", P(9, 0, 4))).toBe(true); expect(s.suena("boomGrande", P(0, 0, -4))).toBe(false); // (repetido al instante)
    for (let i = 0; i < 200; i++) { ctx.currentTime += 0.03; s.suena(i % 3 ? "boom" : "rayo", P(i % 9, 0, -i % 11)); expect(s.estado.vivas).toBeLessThanOrEqual(FX_VOCES); }
  }, 20000);
  it("un bucle dura lo que dure el efecto", () => { const { s } = mundo(), o = { pos: P(), quat: new THREE.Quaternion() }; s.preparar(); for (let i = 0; i < 10; i++) { s.sigue("carga", P(), 1); s.update(o); } expect(s.estado.bucles).toBe(1); for (let i = 0; i < 60; i++) s.update(o); expect(s.estado.bucles).toBe(0); s.sigue("fuego", P(), 1); s.stop(); expect(s.estado.bucles).toBe(0); }, 20000);
});
