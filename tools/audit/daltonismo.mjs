// Simulación numérica de daltonismo: ¿se distinguen los colores que en el juego significan cosas distintas?
//   node tools/audit/daltonismo.mjs           (tabla antes → después en Markdown; sin dependencias)
// Se simula cada color con dos modelos (Brettel 1997 y Machado 2009, dicromacia completa) y se toma el PEOR de los dos;
// la diferencia es ΔE2000: < 5 no se distinguen de un vistazo, ≥ 15 se distinguen bien aunque sean pequeños.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const rgb = (hex) => { const n = typeof hex === "number" ? hex : parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => lin(v / 255)); };
const mul = (m, c) => [0, 1, 2].map((i) => Math.max(0, Math.min(1, m[i * 3] * c[0] + m[i * 3 + 1] * c[1] + m[i * 3 + 2] * c[2])));
const MACHADO = {
  protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
const BRETTEL = {
  protan: { a: [0.1498, 1.19548, -0.34528, 0.10764, 0.84864, 0.04372, 0.00384, -0.0054, 1.00156], b: [0.1457, 1.16172, -0.30742, 0.10816, 0.85291, 0.03892, 0.00386, -0.00524, 1.00139], n: [0.00048, 0.00393, -0.00441] },
  deutan: { a: [0.36477, 0.86381, -0.22858, 0.26294, 0.64245, 0.09462, -0.02006, 0.02728, 0.99278], b: [0.37298, 0.88166, -0.25464, 0.25954, 0.63506, 0.1054, -0.0198, 0.02784, 0.99196], n: [-0.00281, -0.00611, 0.00892] },
  tritan: { a: [1.01277, 0.13548, -0.14826, -0.01243, 0.86812, 0.14431, 0.07589, 0.805, 0.11911], b: [0.93678, 0.18979, -0.12657, 0.06154, 0.81526, 0.1232, -0.37562, 1.12767, 0.24796], n: [0.03901, -0.02788, -0.01113] },
};
/** Cómo ve ese color cada modelo (RGB lineal). `off` = visión normal. */
export function simulate(hex, mode) {
  const c = rgb(hex); if (mode === "off") return [c];
  const B = BRETTEL[mode], side = c[0] * B.n[0] + c[1] * B.n[1] + c[2] * B.n[2] >= 0 ? B.a : B.b;
  return [mul(side, c), mul(MACHADO[mode], c)];
}
export function lab([r, g, b]) {
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116);
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047), y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b), z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function de2000([L1, a1, b1], [L2, a2, b2]) {
  const D = Math.PI / 180, C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)));
  const p1 = a1 * (1 + G), p2 = a2 * (1 + G), C1 = Math.hypot(p1, b1), C2 = Math.hypot(p2, b2), hue = (a, b) => (a || b ? (Math.atan2(b, a) / D + 360) % 360 : 0), h1 = hue(p1, b1), h2 = hue(p2, b2);
  const dL = L2 - L1, dC = C2 - C1; let dh = C1 * C2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh * D / 2), L = (L1 + L2) / 2, Cm = (C1 + C2) / 2;
  const H = !(C1 * C2) ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2;
  const T = 1 - 0.17 * Math.cos((H - 30) * D) + 0.24 * Math.cos(2 * H * D) + 0.32 * Math.cos((3 * H + 6) * D) - 0.2 * Math.cos((4 * H - 63) * D);
  const Sl = 1 + 0.015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), Sc = 1 + 0.045 * Cm, Sh = 1 + 0.015 * Cm * T, Rt = -2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * Math.sin(60 * D * Math.exp(-(((H - 275) / 25) ** 2)));
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}
/** Diferencia con la que ve esos dos colores alguien con ese daltonismo (el peor de los dos modelos). */
export function diff(a, b, mode) { const A = simulate(a, mode), B = simulate(b, mode); return Math.min(...A.map((x, i) => de2000(lab(x), lab(B[i])))); }
/** Contraste WCAG contra el fondo de los menús y del HUD. */
export function contrast(hex, bg = "#0a1012") { const l = (h) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, x = l(hex), y = l(bg); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

if (process.argv[1]?.endsWith("daltonismo.mjs")) {
  const { PALETTES, CRITICAL } = await import("../../src/game/palettes.ts");
  const of = (P, k) => (k === "hud" ? "#7fe6ec" : k === "hit" ? "#ffffff" : P[k]), modes = ["protan", "deutan", "tritan"], n = (v) => v.toFixed(0);
  console.log("| Pareja | Protanopia | Deuteranopia | Tritanopia |\n|---|---|---|---|");
  for (const [a, b] of CRITICAL) console.log(`| ${a} / ${b} | ${modes.map((m) => `${n(diff(of(PALETTES.off, a), PALETTES.off[b], m))} → ${n(diff(of(PALETTES[m], a), PALETTES[m][b], m))}`).join(" | ")} |`);
  for (const m of modes) {
    const all = (P) => CRITICAL.map(([a, b]) => diff(of(P, a), P[b], m)), x = all(PALETTES.off), y = all(PALETTES[m]);
    console.log(`${m}: peor pareja ${Math.min(...x).toFixed(1)} → ${Math.min(...y).toFixed(1)}; parejas por debajo de 17: ${x.filter((v) => v < 17).length} → ${y.filter((v) => v < 17).length} de ${CRITICAL.length}; contraste mínimo ${Math.min(...Object.values(PALETTES[m]).map((c) => contrast(c))).toFixed(1)}:1`);
  }
}
