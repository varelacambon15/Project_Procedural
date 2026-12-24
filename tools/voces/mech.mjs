#!/usr/bin/env node
// Voz del mech: coge frases del banco de la escuadra (voz grave bm_george) y las pasa por una garganta de máquina:
// más lentas y graves, vocoder de 18 bandas con portadora de sierra, eco de chapa del pecho y altavoz saturado.
//   node tools/voces/mech.mjs            escribe assets/sonidos/voces/mech/*.wav
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const FROM = "assets/sonidos/voces/bm_george/", TO = "assets/sonidos/voces/mech/", LINES = ["spot_2", "spot_3", "charge_1", "charge_3", "taunt_1", "taunt_2", "taunt_3", "lost_3", "suppress_1", "suppress_2", "order_suppress_2"];
const TAU = Math.PI * 2;
function read(f) { const b = readFileSync(f); let p = 12, sr = 24000; for (;;) { const id = b.toString("latin1", p, p + 4), n = b.readUInt32LE(p + 4); if (id === "fmt ") sr = b.readUInt32LE(p + 12); if (id === "data") { const x = new Float64Array(n / 2); for (let i = 0; i < x.length; i++) x[i] = b.readInt16LE(p + 8 + i * 2) / 32768; return { sr, x }; } p += 8 + n + (n & 1); } }
function write(f, x, sr) { const b = Buffer.alloc(44 + x.length * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2)); writeFileSync(f, b); }
function biq(x, type, f, q, sr) { const w = (TAU * f) / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w), [b0, b1, b2] = type === "bp" ? [a, 0, -a] : type === "lp" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : [(1 + c) / 2, -1 - c, (1 + c) / 2], a0 = 1 + a; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const o = new Float64Array(x.length); for (let i = 0; i < x.length; i++) { const y = (b0 * x[i] + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - a) * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = y; o[i] = y; } return o; }
const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), norm = (x, k) => { const g = k / Math.max(1e-9, rms(x)); return x.map((v) => v * g); };
function machine({ x, sr }) {
  // Recorta el silencio, y la baja: 16 % más lenta y grave
  let a = 0, z = x.length - 1; while (Math.abs(x[a]) < 0.02) a++; while (Math.abs(x[z]) < 0.02) z--; const R = 0.84, n = Math.floor((z - a) / R), tail = Math.floor(sr * 0.22), N = n + tail, v = new Float64Array(N);
  for (let i = 0; i < n; i++) { const p = a + i * R, k = Math.floor(p); v[i] = x[k] + ((x[k + 1] ?? 0) - x[k]) * (p - k); }
  // Portadora: dos sierras graves desafinadas, su octava baja y ruido para las consonantes
  const car = new Float64Array(N); let p1 = 0, p2 = 0, p3 = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < N; i++) { const f = 61 * (1 - 0.1 * (i / N)); p1 = (p1 + f / sr) % 1; p2 = (p2 + (f * 1.503) / sr) % 1; p3 = (p3 + (f * 2.008) / sr) % 1; car[i] = (2 * p1 - 1) * 0.6 + (2 * p2 - 1) * 0.35 + (2 * p3 - 1) * 0.35 + rnd() * 0.24; }
  const voc = new Float64Array(N), B = 18;
  for (let b = 0; b < B; b++) { const f = 130 * Math.pow(6400 / 130, b / (B - 1)), q = 5.2, m = biq(biq(v, "bp", f, q, sr), "bp", f, q, sr), c = biq(biq(car, "bp", f, q, sr), "bp", f, q, sr); let e = 0; const at = 1 - Math.exp(-1 / (sr * 0.004)), re = 1 - Math.exp(-1 / (sr * 0.018)), w = 1 + b * 0.16; for (let i = 0; i < N; i++) { const r = Math.abs(m[i]); e += (r - e) * (r > e ? at : re); voc[i] += c[i] * e * w; } }
  // Voz original en anillo por debajo: se entiende lo que dice
  const ring = v.map((s, i) => s * (0.55 + 0.45 * Math.sin((TAU * 47 * i) / sr))), V = norm(voc, 0.16), D = norm(ring, 0.085); let o = V.map((s, i) => s + D[i]);
  // Pecho de chapa: tres ecos cortísimos y realimentados
  for (const [ms, g] of [[7.3, 0.36], [11.9, 0.28], [23, 0.2]]) { const d = Math.round((ms / 1000) * sr); for (let i = d; i < N; i++) o[i] += o[i - d] * g; }
  o = norm(biq(biq(o, "hp", 70, 0.7, sr), "lp", 5200, 0.7, sr), 0.2).map((s) => Math.tanh(s * 2.4)); const lo = biq(o, "lp", 160, 0.8, sr); o = o.map((s, i) => s + lo[i] * 0.6);
  // Altavoz que abre y cierra
  for (const [t, g] of [[0, 0.5], [(n + tail * 0.45) / sr, 0.4]]) for (let i = 0; i < sr * 0.02; i++) { const k = Math.floor(t * sr) + i; if (k < N) o[k] += rnd() * g * Math.exp(-i / (sr * 0.004)); }
  const pk = o.reduce((s, q) => Math.max(s, Math.abs(q)), 0); return { sr, x: o.map((s, i) => (s / pk) * 0.89 * Math.min(1, i / 40, (N - 1 - i) / 400)) };
}
mkdirSync(TO, { recursive: true }); for (const l of LINES) { const r = machine(read(FROM + l + ".wav")); write(`${TO}${l}.wav`, r.x, r.sr); console.log(l, (r.x.length / r.sr).toFixed(2) + " s", "RMS", rms(r.x).toFixed(3)); }
