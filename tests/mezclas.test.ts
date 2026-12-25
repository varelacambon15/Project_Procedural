// «Siguen presentes en muchos sitios los sonidos propios de IA» (el usuario, 25/12): vigila que no vuelvan. Las mezclas son
// grabaciones y ninguna canta; lo que se sigue calculando (aire, agua, motores, pisadas) es ruido, no una nota; y nadie
// crea osciladores fuera de una lista corta. Cómo suena de verdad no lo comprueba ningún test.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EVENTS, renderEvent, type SynthEventId } from "../src/game/ambsynth";
import { FOE_CALL_IDS, FOE_LOOPS, FOE_SHOTS, FOE_SR, renderFoe, type FoeLoopId, type FoeShotId } from "../src/game/foesynth";
import { FX_IDS, FX_SR, renderFx } from "../src/game/fxsynth";
import { archivosDe, esMezcla, MEZCLAS, mezcla, ponLector, type MezclaId } from "../src/game/mezclas";

const N = 2048;
function fft(re: Float64Array, im: Float64Array) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const a = (-2 * Math.PI) / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), p = i + k, q = p + l / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } }
/** Cuánta energía audible (>300 Hz) va en picos finos que duran: 0 = ruido o golpe, 1 = nota pura. */
function tonal(x0: Float32Array, sr0: number) {
  const k = sr0 / 32000, x = new Float32Array(Math.floor(x0.length / k)); for (let i = 0; i < x.length; i++) x[i] = x0[Math.floor(i * k)]; const sr = 32000;
  let E = 0, T = 0, best = 0, bf = 0; const hop = 512; let prev: number[] = [];
  for (let o = 0; o === 0 || o + N / 2 < x.length; o += hop) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[o + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); fft(re, im);
    const P = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) P[i] = re[i] ** 2 + im[i] ** 2; const lo = Math.ceil((300 * N) / sr); let e = 0; for (let i = 0; i < N / 2; i++) e += P[i]; const picos: [number, number][] = [];
    for (let i = lo; i < N / 2 - 12; i++) if (P[i] > P[i - 1] && P[i] >= P[i + 1]) { const al = [P[i - 6], P[i - 8], P[i - 10], P[i + 6], P[i + 8], P[i + 10]].sort((a, b) => a - b), m = (al[2] + al[3]) / 2; if (P[i] > 40 * m) picos.push([i, P[i - 2] + P[i - 1] + P[i] + P[i + 1] + P[i + 2]]); }
    let t = 0; for (const [i, w] of picos) if (o === 0 || prev.some((q) => Math.abs(q - i) <= Math.max(2, i * 0.04))) { t += w; if (w > best) { best = w; bf = (i * sr) / N; } } prev = picos.map((q) => q[0]); E += e; T += t; }
  return { t: E > 0 ? T / E : 0, f: Math.round(bf) };
}
const TOPE = 0.16; // (las grabaciones del pack: mediana 0,000 y nueve de cada diez por debajo de 0,061; una gota de verdad sí canta algo)
describe("sin sonidos de sintetizador", () => {
  it("las mezclas están todas en el pack, son cortas y ninguna canta", () => {
    for (const id of Object.keys(MEZCLAS) as MezclaId[]) { const m = MEZCLAS[id]; for (const f of archivosDe(id)) expect(existsSync(`assets/sonidos/${f}`), f).toBe(true); expect(m.nota, id).toBeLessThan(TOPE); expect(m.seg, id).toBeLessThan(6); }
    for (const v of FOE_CALL_IDS) expect(esMezcla(`voz.${v}`), v).toBe(true);
  });
  it("lo que se calcula es ruido, no una nota", () => {
    const agua = new Set(["goteo", "burbujas"]), mal: string[] = [], mira = (n: string, x: Float32Array, sr: number) => { const v = tonal(x, sr).t; if (v > (agua.has(n) ? 0.25 : TOPE)) mal.push(`${n} ${v.toFixed(2)}`); };
    for (const k of Object.keys(FOE_LOOPS) as FoeLoopId[]) mira(k, renderFoe(`bucle:${k}`), FOE_SR); for (const k of Object.keys(FOE_SHOTS) as FoeShotId[]) mira(k, renderFoe(`tiro:${k}`), FOE_SR);
    for (const k of FX_IDS) if (!k.startsWith("tiempo")) mira(k, renderFx(k), FX_SR); for (const k of Object.keys(EVENTS) as SynthEventId[]) mira(k, renderEvent(k, 0, 32000), 32000);
    expect(mal).toEqual([]);
  }, 60_000);
  it("nadie más crea osciladores", () => {
    // audio.ts: empujones graves y la parada del tiempo (así la quiere el usuario) · ambience.ts: mueve un filtro, no suena · deathsound.ts: golpe grave · main.ts: parada del tiempo
    const deja: Record<string, number> = { "audio.ts": 2, "ambience.ts": 1, "deathsound.ts": 1, "main.ts": 1 }, hay: Record<string, number> = {};
    const anda = (d: string) => { for (const f of readdirSync(d)) { const p = `${d}/${f}`; if (statSync(p).isDirectory()) anda(p); else if (f.endsWith(".ts")) { const n = readFileSync(p, "utf8").split("createOscillator(").length - 1; if (n) hay[f] = n; } } };
    anda("src"); expect(hay).toEqual(deja);
  });
  it("si una toma no está cargada, calla; si lo está, suena", () => { ponLector(() => null); expect(mezcla("uiOk")).toBeNull(); const b = {} as AudioBuffer; ponLector((f) => (f.endsWith("_1.ogg") ? b : null)); expect(mezcla("uiOk")).toBe(b); });
});
