// Piezas de la Arena de oleadas (24/12): coberturas, atrezo de los laterales y pieza central construidos con el mismo
// catálogo de formas y materiales que el atrezo de la incursión (props/). Antes eran cajas y cilindros lisos.
// Todo es puro (listas de piezas, sin three): arena.ts lo convierte en mallas y pone las colisiones, que no cambian.
import type { ArenaCenter, ArenaCover, ArenaDressing, ArenaThemeId } from "./arenagen";
import type { PropPart, PropRole } from "./props/catalog";
import { coverGear } from "./props/covergear";

type V3 = [number, number, number];
const PI = Math.PI;
/** Azar fijo por semilla (0–1). */
const dice = (seed: number) => (k: number) => { const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, o: Partial<PropPart> = {}): PropPart => ({ shape: "box", role, w: Math.max(0.006, w), h: Math.max(0.006, h), d: Math.max(0.006, d), x, y, z, ...o });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, o: Partial<PropPart> = {}): PropPart => ({ shape: "cyl", role, r, h, x, y, z, ...o });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
const K = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "chunk", role, w, h, d, x, y, z, rot });
/** Barra o cable entre puntos. */
const bar = (role: PropRole, r: number, ...pts: V3[]): PropPart => ({ shape: "tube", role, r, pts, x: 0, y: 0, z: 0, seg: pts.length === 2 ? 1 : undefined });
/** Lleva un conjunto a su sitio, girado sobre Y. */
export const place = (parts: PropPart[], x: number, y: number, z: number, ry = 0): PropPart[] => parts.map((p) => {
  if (!p.grp) return { ...p, grp: { at: [x, y, z], rot: [0, ry, 0] } };
  const c = Math.cos(ry), s = Math.sin(ry), [a, b, d] = p.grp.at; return { ...p, grp: { at: [x + a * c + d * s, y + b, z - a * s + d * c], rot: [p.grp.rot[0], p.grp.rot[1] + ry, p.grp.rot[2]] } };
});

/** Celosía entre dos cotas de Y: cuatro montantes, aros y aspas. */
function lattice(role: PropRole, hx: number, hz: number, y0: number, y1: number, bay: number, th = 0.07): PropPart[] {
  const o: PropPart[] = [], n = Math.max(1, Math.round((y1 - y0) / bay)), s = (y1 - y0) / n;
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(B(role, th * 1.5, y1 - y0, th * 1.5, x * hx, (y0 + y1) / 2, z * hz));
  for (let i = 0; i <= n; i++) { const y = y0 + i * s; for (const q of [-1, 1]) { o.push(B(role, hx * 2, th, th, 0, y, q * hz, { c: 0 }), B(role, th, th, hz * 2, q * hx, y, 0, { c: 0 })); } }
  for (let i = 0; i < n; i++) { const a = y0 + i * s, b = a + s, f = i % 2 ? 1 : -1; for (const q of [-1, 1]) o.push(bar(role, th * 0.32, [-hx * f, a, q * hz], [hx * f, b, q * hz]), bar(role, th * 0.32, [q * hx, a, -hz * f], [q * hx, b, hz * f])); }
  return o;
}
/** Aislador de porcelana: varilla con platos. */
function insulator(x: number, y: number, z: number, h: number, r = 0.11): PropPart[] {
  const o: PropPart[] = [C("steel", r * 0.28, h + 0.12, x, y + h / 2, z)], n = Math.max(3, Math.round(h / 0.11));
  for (let i = 0; i < n; i++) o.push(C(i % 2 ? "white" : "warm", r * (i % 2 ? 0.72 : 1), h / n * 0.72, x, y + (i + 0.5) * (h / n), z, { seg: 12, k: 0.8 }));
  return o;
}
/** Ferralla que asoma de un hormigón roto. */
function rebar(x: number, y: number, z: number, n: number, span: number, r: (k: number) => number, alongX = true): PropPart[] {
  return Array.from({ length: n }, (_, i) => { const t = (i / Math.max(1, n - 1) - 0.5) * span, h = 0.22 + r(i + 41) * 0.34, a = (r(i + 51) - 0.5) * 0.4, b = (r(i + 61) - 0.5) * 0.4, px = x + (alongX ? t : 0), pz = z + (alongX ? 0 : t); return bar("rust", 0.011, [px, y - 0.1, pz], [px + a * 0.25, y + h * 0.55, pz + b * 0.25], [px + a, y + h, pz + b]); });
}
/** Escombro suelto dentro de un rectángulo. */
export function debris(w: number, d: number, n: number, seed: number, big = 0.55): PropPart[] {
  const r = dice(seed), o: PropPart[] = [];
  for (let i = 0; i < n; i++) { const s = 0.14 + r(i) * r(i + 9) * big, x = (r(i + 20) - 0.5) * w, z = (r(i + 40) - 0.5) * d; o.push(K(i % 4 === 3 ? "warm" : "concrete", s * 1.5, s, s * 1.2, x, s * 0.36, z, [0, r(i + 60) * 6, 0])); }
  for (let i = 0; i < Math.ceil(n / 7); i++) { const x = (r(i + 80) - 0.5) * w * 0.7, z = (r(i + 90) - 0.5) * d * 0.7; o.push(B("concrete", 1 + r(i + 70) * 0.7, 0.14, 0.7, x, 0.2 + r(i + 71) * 0.12, z, { rot: [0.16 + r(i + 72) * 0.2, r(i + 73) * 3, 0.14], c: 0.02 })); o.push(bar("rust", 0.012, [x, 0.2, z], [x + 0.5, 0.45, z + 0.2], [x + 0.8, 0.38, z + 0.5])); }
  return o;
}

// ---------- Coberturas (eje largo en X; `along` las gira) ----------
/** Muro de placas prefabricadas: juntas, herrajes, franja de aviso y alguna placa desmochada con la ferralla fuera. */
function precast(L: number, D: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), o: PropPart[] = [], n = Math.max(1, Math.round(L / 1.15)), pw = L / n, bad = n > 1 && r(1) < 0.6 ? Math.floor(r(2) * n) : -1;
  o.push(B("concrete", L + 0.06, 0.24, D + 0.08, 0, 0.12, 0, { c: 0.05 }));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + pw * (i + 0.5), cut = i === bad ? 0.28 + r(3) * 0.3 : 0, h = H - 0.2 - cut;
    o.push(B("concrete", pw - 0.035, h, D - 0.06, x, 0.2 + h / 2, 0, { c: 0.035 }));
    if (cut) { o.push(...rebar(x, H - cut, 0, 4, pw * 0.75, r)); for (let q = 0; q < 4; q++) o.push(K("concrete", 0.26, 0.2, D * 0.8, x + (q / 3 - 0.5) * pw * 0.75, H - cut + 0.02, 0, [0, q, 0.2])); }
    else for (const s of [-1, 1]) o.push(T("steel", 0.055, 0.012, x + s * pw * 0.28, H + 0.015, 0, [0, r(i) * 2, 0]));
    for (const f of [-1, 1]) {
      const z = f * (D / 2 - 0.028);
      for (const sx of [-1, 1]) for (const y of [0.485, 0.835]) o.push(C("dark", 0.018, 0.012, x + sx * pw * 0.32, 0.2 + h * y, z, { rot: [PI / 2, 0, 0], seg: 8 }));
      for (const y of [0.3, 0.66, 0.9]) o.push(B("concrete", pw - 0.16, h * (y > 0.8 ? 0.08 : 0.27), 0.05, x, 0.2 + h * y, z - f * 0.008, { c: 0.018 }));
      for (let a = 0; a < Math.floor(pw / 0.2); a++) o.push(B(a % 2 ? "dark" : "yellow", 0.17, 0.12, 0.008, x - pw / 2 + 0.12 + a * 0.2, 0.36, z, { c: 0 }));
    }
    if (i) for (const f of [-1, 1]) for (const y of [0.3, 0.74]) { const X = x - pw / 2, Y = 0.2 + (H - 0.2) * y, z = f * (D / 2 - 0.02); o.push(B("steel", 0.3, 0.11, 0.022, X, Y, z, { c: 0.004 })); for (const s of [-1, 1]) o.push(C("dark", 0.018, 0.02, X + s * 0.1, Y, z + f * 0.016, { rot: [PI / 2, 0, 0], seg: 6 })); }
  }
  for (const s of [-1, 1]) { o.push(B("dark", 0.012, H * 0.7, D * 0.36, s * (L / 2 - 0.012), H * 0.5, 0, { c: 0 })); for (const y of [0.24, 0.8]) o.push(B("steel", 0.03, 0.14, D * 0.8, s * (L / 2 - 0.006), H * y, 0, { c: 0.006 })); } // (canal de unión)
  const f = r(5) < 0.5 ? 1 : -1; o.push(B("dark", Math.min(1.5, L * 0.6), 0.07, 0.03, 0, H * 0.84, f * (D / 2 - 0.012), { c: 0.006 }), B("accent", Math.min(1.4, L * 0.55), 0.018, 0.03, 0, H * 0.84, f * (D / 2 + 0.002), { c: 0 }), B("paper", 0.24, 0.15, 0.01, -L * 0.3, H * 0.66, f * (D / 2 - 0.022), { c: 0 }));
  return o;
}
/** Barrera de autopista por tramos: faldón inclinado, ranuras de carretilla y bandas reflectantes. */
function jersey(L: number, D: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), o: PropPart[] = [], n = Math.max(1, Math.round(L / 1.45)), pw = L / n, zi = D * 0.27, y1 = Math.min(0.56, H * 0.52), run = D / 2 - zi, rise = y1 - 0.2, a = Math.atan2(run, rise), len = Math.hypot(run, rise);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + pw * (i + 0.5), w = pw - 0.05;
    o.push(B("concrete", w, 0.21, D, x, 0.105, 0, { c: 0.02 }), B("concrete", w, H - 0.04, zi * 2, x, H / 2 + 0.01, 0, { c: 0.035 }));
    for (const s of [-1, 1]) {
      o.push(B("concrete", w, len + 0.05, 0.1, x, 0.2 + rise / 2, s * (zi + run / 2 - 0.045), { rot: [-s * a, 0, 0], c: 0.012 }));
      for (const q of [-1, 1]) o.push(B("dark", 0.2, 0.09, 0.012, x + q * w * 0.24, 0.05, s * (D / 2), { c: 0 }));
      for (let q = 0; q < Math.floor(w / 0.2); q++) o.push(B(q % 2 ? "white" : "red", 0.18, 0.1, 0.008, x - w / 2 + 0.12 + q * 0.2, H * 0.78, s * (zi + 0.002), { c: 0 }));
    }
    for (const s of [-1, 1]) o.push(T("steel", 0.045, 0.01, x + s * w * 0.3, H + 0.02, 0, [0, PI / 2, 0]));
    if (i) for (const y of [0.35, 0.75]) o.push(T("steel", 0.04, 0.011, x - pw / 2, H * y, 0, [PI / 2, 0, 0]));
    if (r(i + 3) < 0.4) o.push(K("concrete", 0.22, 0.14, 0.2, x + w * 0.4, 0.05, (r(i) < 0.5 ? 1 : -1) * (D / 2 + 0.1)));
  }
  for (const s of [-1, 1]) o.push(B("yellow", 0.03, 0.16, 0.12, s * (L / 2 - 0.02), H * 0.9, 0), B("accent", 0.012, 0.05, 0.06, s * (L / 2 + 0.002), H * 0.9, 0, { c: 0 }));
  return o;
}
/** Parapeto de sacos terreros a soga, con tablones encima. */
function sandbags(L: number, D: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), o: PropPart[] = [], rows = Math.max(3, Math.round(H / 0.2)), rh = H / rows, n = Math.max(2, Math.round(L / 0.62)), bw = L / n, deep = D > 0.85 ? 2 : 1, bd = D / deep;
  for (let j = 0; j < rows; j++) for (let q = 0; q < deep; q++) {
    const odd = (j + q) % 2;
    for (let i = 0; i < n + odd; i++) {
      const half = odd && (i === 0 || i === n), w = half ? bw / 2 : bw, x = odd ? (i === 0 ? -L / 2 + bw / 4 : i === n ? L / 2 - bw / 4 : -L / 2 + bw * i) : -L / 2 + bw * (i + 0.5), k = j * 31 + i * 7 + q * 3;
      if (j === rows - 1 && r(k) < 0.14) continue;
      o.push(B(r(k + 5) < 0.22 ? "olive" : "cloth", w + 0.025, rh * 1.12, bd * (0.96 + r(k + 1) * 0.08), x, rh * (j + 0.5), (q - (deep - 1) / 2) * bd, { rot: [(r(k + 2) - 0.5) * 0.06, (r(k + 3) - 0.5) * 0.1, (r(k + 4) - 0.5) * 0.05], c: rh * 0.36 }));
    }
  }
  o.push(B("wood", L * 0.55, 0.04, 0.16, (r(9) - 0.5) * L * 0.3, H + 0.02, 0, { rot: [0, 0.06, 0] }));
  return o;
}
/** Mampara balística de acero: chapas inclinadas con mirilla, nervios y pies atornillados. */
function shield(L: number, D: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), o: PropPart[] = [], n = Math.max(1, Math.round(L / 1.2)), pw = L / n, f = r(1) < 0.5 ? 1 : -1, col: PropRole = r(2) < 0.5 ? "olive" : "metal";
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + pw * (i + 0.5), w = pw - 0.04;
    o.push(B(col, w, H * 0.56, 0.05, x, H * 0.3, f * D * 0.2, { c: 0.01 }), B(col, w, H * 0.3, 0.05, x, H * 0.85, f * D * 0.2, { c: 0.01 }), B("dark", w - 0.1, H * 0.13, 0.03, x, H * 0.64, f * D * 0.2, { c: 0 }));
    for (const s of [-1, 1]) {
      const X = x + s * (w / 2 - 0.07); o.push(B("dark", 0.08, H - 0.02, 0.1, X, H / 2, f * D * 0.1, { c: 0.01 }), bar("steel", 0.026, [X, H * 0.78, f * D * 0.06], [X, 0.06, -f * D * 0.42]), B("dark", 0.14, 0.05, D * 0.94, X, 0.025, 0));
      for (const y of [0.12, 0.3, 0.48, 0.78, 0.92]) o.push(C("steel", 0.017, 0.024, X, H * y, f * (D * 0.2 + 0.034), { rot: [PI / 2, 0, 0], seg: 6 }));
    }
    for (let q = 0; q < 5; q++) o.push(B(q % 2 ? "dark" : "yellow", w / 6, 0.09, 0.008, x + (q - 2) * (w / 5.4), H * 0.1, f * (D * 0.2 + 0.027), { c: 0 }));
    o.push(B("steel", 0.22, 0.03, 0.05, x, H * 0.44, -f * 0.01), B("paper", 0.16, 0.1, 0.008, x + w * 0.24, H * 0.42, f * (D * 0.2 + 0.027), { c: 0 }));
  }
  o.push(B("steel", L, 0.05, 0.09, 0, H - 0.02, f * D * 0.17), B("accent", L * 0.4, 0.014, 0.012, 0, H - 0.06, f * (D * 0.2 + 0.03), { c: 0 }));
  return o;
}
/** Cajón de madera con marco y aspa. */
function woodcrate(w: number, h: number, d: number, seed: number): PropPart[] {
  const r = dice(seed), o: PropPart[] = [B("dark", w - 0.09, h - 0.05, d - 0.09, 0, h / 2, 0, { c: 0 })];
  for (const f of [0, 1, 2, 3]) {
    const X = f < 2, L = X ? w : d, s = f % 2 ? -1 : 1, off = (X ? d : w) / 2 - 0.03, n = Math.max(4, Math.round(h / 0.17)), ph = (h - 0.04) / n;
    const P = (role: PropRole, a: number, y: number, l: number, hh: number, t: number, rz = 0) => o.push(X ? B(role, l, hh, t, a, y, s * (off + t / 2 - 0.02), { rot: [0, 0, rz], c: 0.006 }) : B(role, t, hh, l, s * (off + t / 2 - 0.02), y, a, { rot: [rz, 0, 0], c: 0.006 }));
    for (let i = 0; i < n; i++) P("wood", 0, 0.02 + ph * (i + 0.5), L - 0.05 - r(i + f * 9) * 0.03, ph - 0.014, 0.035);
    for (const a of [-1, 1]) P("wood", a * (L / 2 - 0.06), h / 2, 0.11, h, 0.062); P("wood", 0, 0.06, L, 0.1, 0.058); P("wood", 0, h - 0.06, L, 0.1, 0.058);
    const la = L - 0.24, lh = h - 0.22; P("wood", 0, h / 2, Math.hypot(la, lh), 0.09, 0.05, (f % 2 ? 1 : -1) * Math.atan2(lh, la));
    for (const a of [-1, 1]) for (const y of [0.06, h - 0.06]) P("steel", a * (L / 2 - 0.06), y, 0.1, 0.1, 0.07);
  }
  for (let i = 0; i < 4; i++) o.push(B("wood", w - 0.02, 0.035, d / 4 - 0.02, 0, h - 0.004, -d / 2 + (i + 0.5) * (d / 4), { c: 0.006 }));
  o.push(B("paper", 0.24, 0.16, 0.01, w * 0.22, h * 0.62, d / 2 + 0.026, { c: 0 }));
  return o;
}
/** Contenedor de carga: chapa ondulada, largueros, cantoneras de izado y puertas con barras de cierre. */
export function container(w: number, h: number, d: number, seed: number, role?: PropRole, rib = 0.014): PropPart[] {
  const along = w >= d, L = along ? w : d, D = along ? d : w, r = dice(seed), col = role ?? (["rust", "blue", "olive", "red"] as const)[Math.floor(r(1) * 4)], o: PropPart[] = [];
  o.push(B(col, L - 0.08, h - 0.16, D - 0.09, 0, h / 2, 0, { c: 0 }));
  const n = Math.round((L - 0.3) / 0.2); for (let i = 0; i < n; i++) for (const s of [-1, 1]) o.push(B(col, 0.105, h - 0.24, 0.045, -L / 2 + 0.15 + (i + 0.5) * ((L - 0.3) / n), h / 2, s * (D / 2 - 0.03), { c: rib }));
  const m = Math.round((D - 0.2) / 0.2); for (let i = 0; i < m; i++) o.push(B(col, 0.045, h - 0.24, 0.105, -L / 2 + 0.03, h / 2, -D / 2 + 0.1 + (i + 0.5) * ((D - 0.2) / m), { c: rib }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { o.push(B("dark", 0.12, h, 0.12, sx * (L / 2 - 0.05), h / 2, sz * (D / 2 - 0.05))); for (const y of [0.07, h - 0.07]) o.push(B("steel", 0.17, 0.13, 0.17, sx * (L / 2 - 0.06), y, sz * (D / 2 - 0.06), { c: 0.02 }), B("dark", 0.07, 0.07, 0.18, sx * (L / 2 - 0.06), y, sz * (D / 2 - 0.055), { c: 0 })); }
  for (const s of [-1, 1]) for (const y of [0.09, h - 0.08]) o.push(B("dark", L - 0.2, 0.13, 0.08, 0, y, s * (D / 2 - 0.02), { c: 0.012 }));
  for (const y of [0.09, h - 0.08]) o.push(B("dark", 0.08, 0.13, D - 0.2, L / 2 - 0.02, y, 0, { c: 0.012 }));
  for (const s of [-1, 1]) { // puertas
    o.push(B(col, 0.05, h - 0.3, D / 2 - 0.1, L / 2 - 0.02, h / 2, s * (D / 4 - 0.025), { c: 0.012 }));
    for (const q of [0.3, 0.72]) { const z = s * (D / 2 - 0.1) * q; o.push(C("steel", 0.017, h - 0.24, L / 2 + 0.022, h / 2, z)); for (const y of [0.2, 0.5, 0.8]) o.push(B("dark", 0.03, 0.05, 0.07, L / 2 + 0.018, h * y, z, { c: 0 })); o.push(B("steel", 0.022, 0.03, D * 0.13, L / 2 + 0.036, h * 0.42, z - s * D * 0.05, { c: 0 })); }
  }
  o.push(B("paper", 0.012, 0.14, 0.24, L / 2 + 0.008, h * 0.7, D * 0.25, { c: 0 }), B("yellow", 0.42, 0.13, 0.01, -L * 0.3, h * 0.72, D / 2 - 0.004, { c: 0 }), B("accent", 0.012, 0.03, D * 0.3, L / 2 + 0.024, h - 0.08, 0, { c: 0 }));
  return along ? o : place(o, 0, 0, 0, PI / 2);
}
/** Columna: hormigón con cantoneras, placa de anclaje, canaletas, caja de conexiones, un desconchón y focos arriba. */
function column(w: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), a = w * 0.84, h = a / 2, o: PropPart[] = [B("concrete", a, H - 0.5, a, 0, (H - 0.5) / 2, 0, { c: 0.05 }), B("steel", w + 0.06, 0.06, w + 0.06, 0, 0.03, 0), B("concrete", a + 0.12, 0.26, a + 0.12, 0, 0.19, 0, { c: 0.03 })];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { o.push(B("steel", 0.1, 1.25, 0.1, x * (h - 0.034), 0.95, z * (h - 0.034), { c: 0.012 }), C("dark", 0.03, 0.05, x * (w / 2 - 0.04), 0.08, z * (w / 2 - 0.04), { seg: 6 })); }
  for (let i = 0; i < 5; i++) o.push(B(i % 2 ? "dark" : "yellow", a + 0.012, 0.16, a + 0.012, 0, 0.5 + i * 0.16, 0, { c: 0.05 }));
  for (const y of [2.1, 3.5]) { o.push(B("dark", a + 0.05, 0.09, a + 0.05, 0, y, 0, { c: 0.05 })); for (const s of [-1, 1]) o.push(C("steel", 0.02, 0.03, s * h * 0.6, y, h + 0.03, { rot: [PI / 2, 0, 0], seg: 6 })); }
  const P = place([ // cara equipada
    C("pipe", 0.035, H - 1, 0, H / 2 + 0.2, h + 0.045), C("pipe", 0.022, H - 1.8, 0.11, H / 2 + 0.6, h + 0.03), B("metal", 0.36, 0.48, 0.13, -0.18, 1.72, h + 0.06), B("dark", 0.3, 0.42, 0.012, -0.18, 1.72, h + 0.128, { c: 0 }), B("steel", 0.02, 0.09, 0.03, -0.06, 1.72, h + 0.14), B("accent", 0.05, 0.02, 0.01, -0.26, 1.87, h + 0.138, { c: 0 }), B("yellow", 0.12, 0.1, 0.008, -0.18, 1.62, h + 0.136, { c: 0 }),
    ...[0, 1, 2, 3].map((i) => B("steel", 0.22, 0.035, 0.05, 0.05, 1.2 + i * 0.85, h + 0.03)),
  ], 0, 0, 0, Math.floor(r(1) * 4) * PI / 2);
  const y = 2.6 + r(3) * 0.4, S = place([B("dark", 0.42, 0.56, 0.02, 0.02, y, h - 0.004, { c: 0 }), ...[-0.12, 0, 0.12].map((x) => bar("rust", 0.013, [x, y - 0.32, h + 0.008], [x + 0.02, y, h + 0.03], [x, y + 0.32, h + 0.006])), B("rust", 0.4, 0.016, 0.016, 0.02, y + 0.1, h + 0.012, { c: 0 }), ...Array.from({ length: 9 }, (_, i) => { const t = (i / 9) * PI * 2; return K("concrete", 0.2, 0.18, 0.06, 0.02 + Math.cos(t) * 0.25, y + Math.sin(t) * 0.33, h + 0.004, [0, 0, t]); })], 0, 0, 0, Math.floor(r(2) * 4) * PI / 2);
  o.push(...P, ...S, B("concrete", a, 0.3, a, 0, H - 0.6, 0, { k: 1.18, c: 0.03 }), B("dark", a * 1.2, 0.08, a * 1.2, 0, H - 0.42, 0));
  for (let i = 0; i < 4; i++) o.push(...place([B("dark", 0.5, 0.3, 0.16, 0, H - 0.2, h + 0.06, { rot: [0.5, 0, 0] }), B("glow", 0.42, 0.22, 0.012, 0, H - 0.24, h + 0.14, { rot: [0.5, 0, 0], c: 0 }), B("steel", 0.05, 0.05, 0.2, 0, H - 0.22, h - 0.06)], 0, 0, 0, i * PI / 2));
  return o;
}
/** Poste de servicio: armario estrecho con registros, rejilla, piloto y antena. */
function servicepost(w: number, H: number, seed: number): PropPart[] {
  const r = dice(seed), h = w / 2, o: PropPart[] = [B("concrete", w + 0.08, 0.18, w + 0.08, 0, 0.09, 0, { c: 0.02 }), B("metal", w - 0.06, H - 0.3, w - 0.06, 0, H / 2 + 0.02, 0, { c: 0.03 }), B("dark", w + 0.02, 0.1, w + 0.02, 0, H - 0.1, 0)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(B("dark", 0.07, H - 0.3, 0.07, x * (h - 0.03), H / 2, z * (h - 0.03)));
  for (let f = 0; f < 4; f++) o.push(...place([B("dark", w - 0.2, 0.62, 0.02, 0, 0.62, h - 0.025, { c: 0.006 }), ...Array.from({ length: 6 }, (_, i) => B("steel", w - 0.28, 0.018, 0.03, 0, 0.42 + i * 0.08, h - 0.012, { c: 0, rot: [0.5, 0, 0] })), B(f % 2 ? "dark" : "olive", w - 0.2, 0.7, 0.02, 0, 1.42, h - 0.025, { c: 0.006 }), B("steel", 0.02, 0.1, 0.03, w * 0.26, 1.42, h - 0.008), B(f === 0 ? "screen" : "dark", w * 0.44, 0.2, 0.012, 0, 2.02, h - 0.02, { c: 0 }), B("accent", 0.03, H * 0.2, 0.012, -w * 0.36, 1.42, h - 0.01, { c: 0 }), B("yellow", 0.12, 0.1, 0.008, 0, 1.18, h - 0.012, { c: 0 })], 0, 0, 0, f * PI / 2));
  o.push(C("steel", 0.012, 0.7, h * 0.5, H + 0.25, h * 0.4), C("dark", 0.05, 0.12, -h * 0.4, H, 0), bar("rubber", 0.022, [-h, 0.3, 0.1], [-h - 0.12, 0.08, 0.14], [-h - 0.4, 0.025, 0.3 + r(1) * 0.3]));
  return o;
}

/** Piezas de una cobertura, con su base en y = 0 y centrada en el origen. */
export function coverParts(c: Pick<ArenaCover, "kind" | "w" | "d" | "h" | "x" | "z" | "id">, theme: ArenaThemeId | null): PropPart[] {
  const seed = c.id * 7.31 + c.w * 13.7 + c.h * 5.1, r = dice(seed), L = Math.max(c.w, c.d), D = Math.min(c.w, c.d), H = c.h, turn = (p: PropPart[]) => (c.d > c.w ? place(p, 0, 0, 0, PI / 2) : p), k = r(0);
  if (c.kind === "wall") return turn(precast(L, D, H, seed));
  if (c.kind === "pillar") return column(c.w, H, seed);
  if (c.kind === "pylon") return servicepost(c.w, H, seed);
  if (c.kind === "container") return container(c.w, H, c.d, seed);
  if (c.kind === "barrier") return turn(k < 0.45 ? jersey(L, D, H, seed) : k < 0.72 ? shield(L, D, H, seed) : sandbags(L, D, H, seed));
  if (k < 0.24 && H < 1.35) return turn(sandbags(L, D, H, seed));
  if (k < 0.5 || (theme === "ruin" && k < 0.6)) return woodcrate(c.w, H, c.d, seed);
  const tech = theme === "substation" || k > 0.78, body: PropRole = tech ? "metal" : (["olive", "blue", "metal"] as const)[Math.floor(r(4) * 3)];
  return [B(body, c.w, H, c.d, 0, H / 2, 0, { c: 0.015 }), ...coverGear(tech ? "tech" : "crate", c.w, H, c.d, seed)];
}

// ---------- Atrezo de los laterales ----------
/** Ventana con marco, travesaños y, según toque, persiana, cristal roto o tablones. Mira a +X. */
function windowX(x: number, y: number, z: number, w: number, h: number, k: number): PropPart[] {
  const o: PropPart[] = [B("dark", 0.05, h, w, x, y, z, { c: 0 }), B("concrete", 0.16, 0.09, w + 0.22, x + 0.05, y - h / 2 - 0.045, z), B("concrete", 0.12, 0.1, w + 0.16, x + 0.03, y + h / 2 + 0.05, z)];
  for (const s of [-1, 1]) o.push(B("steel", 0.07, h, 0.05, x + 0.03, y, z + s * (w / 2 - 0.02)));
  if (k < 0.34) for (let i = 0; i < Math.round(h * 0.62 / 0.09); i++) o.push(B("metal", 0.03, 0.075, w - 0.06, x + 0.045, y + h / 2 - 0.05 - i * 0.09, z, { rot: [0, 0, 0.35], c: 0 }));
  else if (k < 0.6) for (let i = 0; i < 3; i++) o.push(B("wood", 0.03, 0.15, w + 0.12, x + 0.07, y - h * 0.3 + i * h * 0.3, z, { rot: [(i - 1) * 0.12, 0, 0] }));
  else { o.push(B("steel", 0.05, 0.04, w, x + 0.03, y, z, { c: 0 }), B("steel", 0.05, h, 0.04, x + 0.03, y, z, { c: 0 }), B("glass", 0.012, h * 0.46, w * 0.46, x + 0.04, y + h * 0.25, z - w * 0.25, { c: 0 }), B("glass", 0.012, h * 0.46, w * 0.46, x + 0.04, y - h * 0.25, z + w * 0.25, { c: 0 })); }
  return o;
}
/** Fachada en ruinas (mira a +X): bajo con puerta y ventanas, forjado a la vista y planta alta desmochada. */
function facade(w: number, D: number, h: number, seed: number): PropPart[] {
  const r = dice(seed), low = h * 0.58, x = w / 2, bay = D / 3, o: PropPart[] = [B("concrete", w, low, D, 0, low / 2, 0, { c: 0.04 }), B("warm", w + 0.14, 0.42, D + 0.1, 0, 0.21, 0, { c: 0.03 }), B("concrete", w + 0.34, 0.2, D + 0.16, 0, low + 0.02, 0, { c: 0.03 }), B("warm", 0.14, 0.14, D, x + 0.05, low - 0.2, 0)];
  for (let i = 0; i <= 3; i++) o.push(B("concrete", 0.2, low - 0.4, 0.34, x + 0.06, low / 2, -D / 2 + 0.17 + i * ((D - 0.34) / 3), { c: 0.025 }));
  const door = Math.floor(r(1) * 3);
  for (let i = 0; i < 3; i++) {
    const z = -D / 2 + bay * (i + 0.5);
    if (i === door) {
      o.push(B("dark", 0.06, 2.1, 1.1, x + 0.01, 1.07, z, { c: 0 }), B("metal", 0.06, 2.0, 0.5, x + 0.05, 1.05, z - 0.26), B("steel", 0.05, 0.16, 0.03, x + 0.1, 1.05, z - 0.08), B("steel", 0.14, 2.2, 0.08, x + 0.05, 1.1, z - 0.58), B("steel", 0.14, 2.2, 0.08, x + 0.05, 1.1, z + 0.58), B("metal", 0.7, 0.05, 1.5, x + 0.34, 2.28, z, { rot: [0, 0, -0.14] }), B("dark", 0.1, 0.34, 1.3, x + 0.1, low - 0.24, z), B("accent", 0.02, 0.05, 1.1, x + 0.16, low - 0.2, z, { c: 0 }), B("accent", 0.02, 0.05, 0.7, x + 0.16, low - 0.3, z - 0.18, { c: 0 }));
    } else o.push(...windowX(x + 0.01, low * 0.55, z, bay * 0.56, 1.05, r(i + 5)));
  }
  // Planta alta: machones de distinta altura, un hueco con marco y la ferralla arriba
  const up = h - low - 0.12;
  for (let i = 0; i < 7; i++) { const z = -D / 2 + 0.3 + i * ((D - 0.6) / 6), hh = up * (0.35 + r(i + 20) * 0.65); o.push(B("concrete", 0.3, hh, (D - 0.6) / 6 * (i % 2 ? 0.55 : 0.98), x - 0.2, low + 0.12 + hh / 2, z, { c: 0.03 })); if (r(i + 30) < 0.55) o.push(...rebar(x - 0.2, low + 0.12 + hh, z, 3, 0.5, dice(seed + i), false)); o.push(K("concrete", 0.3, 0.22, 0.5, x - 0.2, low + 0.12 + hh, z)); }
  for (const s of [-1, 1]) { const hh = up * (0.5 + r(s + 40) * 0.5); o.push(B("concrete", w * 0.7, hh, 0.28, -w * 0.1, low + 0.12 + hh / 2, s * (D / 2 - 0.2), { c: 0.03 }), K("concrete", w * 0.5, 0.3, 0.3, 0, low + 0.12 + hh, s * (D / 2 - 0.2))); }
  o.push(B("concrete", 1.7, 0.16, 1.4, x * 0.3, low + 0.42, D * 0.12, { rot: [0.2, 0.4, 0.26], c: 0.02 }), B("metal", 0.9, 0.62, 0.62, x - 0.9, low + 0.42, -D * 0.28), T("dark", 0.22, 0.02, x - 0.43, low + 0.44, -D * 0.28, [0, PI / 2, 0]), C("dark", 0.2, 0.02, x - 0.445, low + 0.44, -D * 0.28, { rot: [0, 0, PI / 2] }));
  const pz = D / 2 - 0.36; o.push(C("pipe", 0.055, low, x + 0.2, low / 2, pz), ...[0.5, 1.5, 2.4].map((y) => B("steel", 0.12, 0.05, 0.16, x + 0.16, y, pz)), bar("rubber", 0.018, [x + 0.12, low - 0.1, -D * 0.4], [x + 0.2, low - 0.5, -D * 0.1], [x + 0.14, low - 0.16, D * 0.3]));
  o.push(...place(debris(1.2, D * 0.8, 9, seed + 3, 0.5), x + 0.7, 0, 0));
  return o;
}
/** Devanado de transformador: bobina de cobre con aros, aletas y bornes de porcelana. */
function winding(r0: number, h: number, seed: number, fins = 10): PropPart[] {
  const o: PropPart[] = [C("dark", r0 * 1.06, 0.12, 0, 0.06, 0, { seg: 20 }), C("metal", r0 * 0.86, h - 0.2, 0, h / 2, 0, { seg: 20 }), C("dark", r0 * 1.02, 0.1, 0, h - 0.07, 0, { seg: 20 }), C("steel", r0 * 0.5, 0.08, 0, h + 0.02, 0, { seg: 14 })];
  const n = Math.round((h - 0.4) / 0.13); for (let i = 0; i < n; i++) o.push(T(i % 5 === 2 ? "accent" : "warm", r0 * 0.9, i % 5 === 2 ? 0.02 : 0.05, 0, 0.24 + (i + 0.5) * ((h - 0.44) / n), 0, [PI / 2, 0, 0]));
  for (let i = 0; i < fins; i++) { const a = (i / fins) * PI * 2 + seed; if (i % 5 === 0) o.push(...place([B("dark", 0.07, h - 0.1, 0.1, 0, h / 2, r0 * 0.99), C("steel", 0.02, 0.03, 0, h * 0.8, r0 * 1.05, { rot: [PI / 2, 0, 0], seg: 6 }), C("steel", 0.02, 0.03, 0, h * 0.2, r0 * 1.05, { rot: [PI / 2, 0, 0], seg: 6 })], 0, 0, 0, a)); }
  return o;
}
/** Atrezo de una arena con tema, ya en su sitio. `mid` = centro de la sala en X (para saber hacia dónde mira). */
export function dressingParts(d: ArenaDressing, mid: number): PropPart[] {
  const seed = d.id * 3.7 + d.z, r = dice(seed), face = d.x < mid ? 0 : PI;
  if (d.kind === "facade") return place(facade(d.w, d.d, d.h, seed), d.x, 0, d.z, face);
  if (d.kind === "containerstack") { const h0 = d.h * 0.53, h1 = d.h - h0, a = (["rust", "blue", "olive", "red"] as const), i = Math.floor(r(1) * 4); return [...place(container(d.w, h0, d.d, seed, a[i], 0), d.x, 0, d.z), ...place(container(d.w, h1, d.d * 0.94, seed + 1, a[(i + 1 + Math.floor(r(2) * 3)) % 4], 0), d.x + (r(3) - 0.5) * 0.24, h0, d.z + (r(4) - 0.5) * 0.4, (r(5) - 0.5) * 0.06)]; }
  if (d.kind === "rubble") return place(debris(d.w, d.d, 16, seed, 0.8), d.x, 0, d.z);
  if (d.kind === "coil") return place([B("concrete", d.w, 0.3, d.d, 0, 0.15, 0, { c: 0.03 }), ...place(winding(d.w * 0.34, 1.25, seed), 0, 0.3, 0), ...insulator(-0.3, 1.58, 0, 0.5), ...insulator(0.3, 1.58, 0, 0.5), bar("warm", 0.02, [-0.3, 2.12, 0], [0, 2.3, 0], [0.3, 2.12, 0]), B("metal", 0.5, 0.9, 0.3, 0, 0.75, d.d / 2 - 0.16), B("dark", 0.42, 0.7, 0.012, 0, 0.78, d.d / 2 - 0.006, { c: 0 }), B("yellow", 0.16, 0.14, 0.008, 0, 0.92, d.d / 2 + 0.002, { c: 0 }), B("accent", 0.05, 0.02, 0.01, 0.12, 1.1, d.d / 2 + 0.002, { c: 0 })], d.x, 0, d.z, face - PI / 2);
  if (d.kind === "pylon") {
    const o: PropPart[] = [B("concrete", d.w * 0.8, 0.5, d.d * 0.8, 0, 0.25, 0, { c: 0.04 }), ...lattice("metal", 0.6, 0.6, 0.5, d.h - 0.6, 1.25), B("dark", 1.4, 0.12, 1.4, 0, d.h - 0.55, 0)];
    for (const z of [-1, 0, 1]) o.push(...insulator(0, d.h - 0.5, z * 0.52, 0.5)); o.push(B("metal", 0.1, 0.1, 2.3, 0, d.h - 1.3, 0)); for (const z of [-1, 1]) o.push(...insulator(0, d.h - 1.86, z * 1.05, 0.5, 0.09));
    o.push(B("metal", 0.5, 0.7, 0.24, 0.62, 1.5, 0), B("yellow", 0.008, 0.18, 0.16, 0.875, 1.6, 0, { c: 0 }), B("accent", 0.01, 0.03, 0.08, 0.875, 1.36, 0, { c: 0 })); return place(o, d.x, 0, d.z, face);
  }
  if (d.kind === "truss") {
    const o: PropPart[] = [], w = d.w, n = Math.round(w / 1.2), s = w / n;
    for (const y of [0, 0.6]) for (const z of [-0.28, 0.28]) o.push(B("metal", w, 0.08, 0.08, 0, y, z)); for (let i = 0; i < n; i++) { const x = -w / 2 + i * s, f = i % 2; for (const z of [-0.28, 0.28]) o.push(bar("metal", 0.022, [x, f ? 0.6 : 0, z], [x + s, f ? 0 : 0.6, z])); o.push(B("metal", 0.05, 0.05, 0.56, x, 0, 0, { c: 0 }), B("metal", 0.05, 0.05, 0.56, x, 0.6, 0, { c: 0 })); }
    for (let x = -w / 2 + 4; x < w / 2 - 2; x += 8) o.push(C("dark", 0.03, 0.4, x, -0.2, 0), C("dark", 0.34, 0.2, x, -0.5, 0, { k: 0.5 }), C("glow", 0.27, 0.02, x, -0.6, 0)); return place(o, d.x, d.y, d.z);
  }
  if (d.kind === "cable") { const L = Math.max(d.w, d.d), X = d.w > d.d, o: PropPart[] = []; for (const q of [-0.16, 0, 0.14]) { const n = 6, pts: V3[] = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, sag = -(0.5 + q) * 4 * t * (1 - t); return X ? [(t - 0.5) * L, sag, q] : [q, sag, (t - 0.5) * L]; }); o.push(bar("rubber", 0.026, ...pts)); } return place(o, d.x, d.y, d.z); }
  return [];
}

// ---------- Pieza central ----------
/** Bloque de viviendas partido: cuatro caras con ventanas, forjados a la vista, planta alta corrida y un forjado colgando. */
function tower(c: ArenaCenter): PropPart[] {
  const r = dice(c.x * 3.1 + c.z), w = c.w * 0.78, d = c.d * 0.78, h = c.h * 0.6, o: PropPart[] = [B("concrete", c.w + 0.8, 0.5, c.d + 0.8, 0, 0.25, 0, { c: 0.05 }), B("concrete", w, h, d, 0, h / 2, 0, { c: 0.04 })];
  const fl = [0.62, h * 0.5 + 0.2, h]; for (const y of fl) o.push(B("concrete", w + 0.34, 0.2, d + 0.34, 0, y, 0, { c: 0.03 }));
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(B("concrete", 0.38, h - 0.4, 0.38, x * (w / 2 - 0.1), h / 2 + 0.2, z * (d / 2 - 0.1), { c: 0.03 }));
  for (const [ry, L, off] of [[0, d, w / 2], [PI, d, w / 2], [PI / 2, w, d / 2], [-PI / 2, w, d / 2]] as const) for (let f = 0; f < 2; f++) { const n = Math.max(2, Math.round(L / 1.6)), y0 = fl[f] + 0.1, hh = fl[f + 1] - y0 - 0.1; for (let i = 0; i < n; i++) o.push(...place(windowX(off + 0.01, y0 + hh * 0.52, -L / 2 + (i + 0.5) * (L / n), L / n * 0.55, hh * 0.62, r(i + f * 5 + ry * 3)), 0, 0, 0, ry)); }
  // Planta alta corrida (c.w*0,5 × c.d*0,55), con sus muros rotos
  const X = c.w * 0.14, Z = -c.d * 0.06, W = c.w * 0.5, D = c.d * 0.55, h2 = c.h * 0.34; o.push(B("concrete", W, h2, D, X, h + h2 / 2, Z, { c: 0.04 }), ...place(windowX(W / 2 + 0.01, h + h2 * 0.5, 0, D * 0.5, h2 * 0.5, 0.9), X, 0, Z), ...place(windowX(W / 2 + 0.01, h + h2 * 0.5, 0, D * 0.5, h2 * 0.5, 0.2), X, 0, Z, PI));
  for (let i = 0; i < 9; i++) { const t = (i / 9) * PI * 2, x = X + Math.cos(t) * W * 0.44, z = Z + Math.sin(t) * D * 0.42, hh = 0.2 + r(i + 40) * 0.5; o.push(B("concrete", 0.5, hh, 0.32, x, h + h2 + hh / 2, z, { rot: [0, -t, 0], c: 0.03 }), K("concrete", 0.5, 0.26, 0.4, x, h + h2 + hh, z)); if (i % 2) o.push(...rebar(x, h + h2 + hh, z, 3, 0.4, dice(i + c.x))); }
  o.push(B("concrete", 2.3, 0.18, 1.5, -w * 0.36, h + 0.36, d * 0.3, { rot: [0.32, 0.2, 0.3], c: 0.02 }), ...rebar(-w / 2, h + 0.1, d * 0.2, 5, 1.6, r, false), bar("rubber", 0.02, [X - W / 2, h + 0.9, Z + D / 2], [-w * 0.2, h + 0.3, d / 2 + 0.2], [-w * 0.42, h * 0.55, d / 2 + 0.26], [-w * 0.46, 0.6, d / 2 + 0.3]));
  // Rótulo en vertical, climatizadores y bajante
  o.push(B("dark", 0.5, 1.9, 0.16, w * 0.32, h * 0.62, d / 2 + 0.32), B("accent", 0.04, 1.7, 0.02, w * 0.32 - 0.19, h * 0.62, d / 2 + 0.41, { c: 0 }), B("accent", 0.04, 1.7, 0.02, w * 0.32 + 0.19, h * 0.62, d / 2 + 0.41, { c: 0 }), ...[0, 1, 2].map((i) => B("glow", 0.2, 0.26, 0.02, w * 0.32, h * 0.62 + (i - 1) * 0.5, d / 2 + 0.41, { c: 0 })), B("metal", 0.7, 0.5, 0.4, -w * 0.3, h * 0.78, d / 2 + 0.24), C("dark", 0.18, 0.02, -w * 0.3, h * 0.78, d / 2 + 0.445, { rot: [PI / 2, 0, 0] }), C("pipe", 0.06, h - 0.5, w / 2 + 0.2, h / 2 + 0.25, -d * 0.36));
  o.push(...place(debris(c.w, 1.6, 15, c.x + 5, 0.8), 0, 0, c.d / 2 + 0.7), ...place(debris(1.4, c.d, 8, c.x + 9, 0.6), -c.w / 2 - 0.5, 0, 0));
  return o;
}
/** Pórtico grúa: patas de celosía, viga cajón con carro, gancho con carga y dos bultos debajo. */
function gantry(c: ArenaCenter): PropPart[] {
  const o: PropPart[] = [], lx = c.w / 2 - 0.6, top = c.h - 0.4;
  for (const s of [-1, 1]) o.push(...place([B("concrete", 1.2, 0.2, 1.5, 0, 0.1, 0, { c: 0.03 }), ...lattice("yellow", 0.38, 0.38, 0.2, c.h - 0.75, 1.1, 0.09), B("dark", 0.5, 0.8, 0.3, 0, 1.3, 0.5), B("accent", 0.05, 0.02, 0.01, 0.12, 1.55, 0.655, { c: 0 }), ...[0, 1, 2, 3, 4, 5].map((i) => B(i % 2 ? "dark" : "yellow", 0.92, 0.14, 0.92, 0, 0.32 + i * 0.14, 0, { c: 0 }))], s * lx, 0, 0));
  for (const z of [-0.42, 0.42]) { o.push(B("yellow", c.w + 0.4, 0.5, 0.1, 0, top, z), B("yellow", c.w + 0.4, 0.07, 0.3, 0, top + 0.27, z), B("yellow", c.w + 0.4, 0.07, 0.3, 0, top - 0.27, z)); for (let x = -c.w / 2 + 0.5; x < c.w / 2; x += 0.9) o.push(B("yellow", 0.05, 0.46, 0.24, x, top, z, { c: 0 })); }
  o.push(B("dark", 1.3, 0.46, 1.3, 0.2, top + 0.52, 0), C("steel", 0.2, 0.9, 0.2, top + 0.52, 0, { rot: [PI / 2, 0, 0] }), B("metal", 0.5, 0.3, 0.5, 0.75, top + 0.6, 0.5), B("dark", 0.8, 0.12, 0.7, 0, c.h - 3.0, 0));
  for (const x of [-0.16, 0.16]) for (const z of [-0.1, 0.1]) o.push(bar("steel", 0.014, [0.2 + x, top + 0.3, z], [x, c.h - 3, z]));
  o.push(B("yellow", 0.5, 0.36, 0.3, 0, c.h - 2.86, 0), T("steel", 0.12, 0.035, 0, c.h - 3.16, 0), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => bar("steel", 0.012, [0, c.h - 3.1, 0], [x * 0.5, c.h - 3.42, z * 0.32]))));
  o.push(...place(woodcrate(1.1, 0.7, 0.75, 5), 0, c.h - 4.1, 0), ...place(container(2.6, 1.2, 1.6, 3, "blue"), 0, 0, 0), B("olive", 1.6, 1.1, 1.4, 0, 1.75, 0, { c: 0.015 }), ...place(coverGear("crate", 1.6, 1.1, 1.4, 8), 0, 1.2, 0));
  for (const s of [-1, 1]) o.push(B("dark", 0.2, 0.26, 0.2, s * (c.w / 2 + 0.1), top + 0.44, 0), B("accent", 0.14, 0.12, 0.14, s * (c.w / 2 + 0.1), top + 0.62, 0));
  return o;
}
/** Transformador de alta tensión: tres devanados, radiadores, depósito de aceite, bornes y embarrado. */
function transformer(c: ArenaCenter): PropPart[] {
  const o: PropPart[] = [B("concrete", c.w, 0.5, c.d, 0, 0.25, 0, { c: 0.04 }), B("steel", c.w - 0.3, 0.04, c.d - 0.3, 0, 0.52, 0), B("dark", c.w - 0.7, 0.16, 1.5, 0, 0.6, 0)];
  for (let i = 0; i < Math.floor(c.w / 0.3); i++) o.push(B(i % 2 ? "dark" : "yellow", 0.28, 0.16, 0.01, -c.w / 2 + 0.17 + i * 0.3, 0.38, c.d / 2 + 0.002, { c: 0 }), B(i % 2 ? "dark" : "yellow", 0.28, 0.16, 0.01, -c.w / 2 + 0.17 + i * 0.3, 0.38, -c.d / 2 - 0.002, { c: 0 }));
  for (let i = -1; i <= 1; i++) { const x = i * 1.75; o.push(...place(winding(0.88, 2.6, i + 2, 10), x, 0.62, 0), ...insulator(x - 0.3, 3.3, 0, 0.85, 0.15), ...insulator(x + 0.3, 3.3, 0, 0.55, 0.12), C("steel", 0.07, 0.08, x - 0.3, 4.24, 0)); }
  o.push(C("warm", 0.045, c.w - 1.2, -0.3, 4.28, 0, { rot: [0, 0, PI / 2] }), C("warm", 0.035, c.w - 1.8, 0.3, 3.95, 0, { rot: [0, 0, PI / 2] }));
  for (const s of [-1, 1]) for (let i = 0; i < 14; i++) o.push(B("metal", 0.045, 1.9, 0.42, -c.w / 2 + 0.7 + i * ((c.w - 1.4) / 13), 1.6, s * (c.d / 2 - 0.62), { c: 0 }));
  for (const s of [-1, 1]) for (const y of [0.72, 2.5]) o.push(C("pipe", 0.07, c.w - 1, 0, y, s * (c.d / 2 - 0.62), { rot: [0, 0, PI / 2] }));
  // Depósito de aceite sobre su bancada y pórtico de amarre
  for (const s of [-1, 1]) { o.push(...place(lattice("metal", 0.14, 0.14, 0.5, c.h - 0.35, 0.9, 0.06), s * (c.w / 2 - 0.32), 0, 0), ...insulator(s * 1.2, c.h - 1.0, 0, 0.5, 0.1)); }
  o.push(B("metal", c.w + 0.8, 0.12, 0.3, 0, c.h - 0.36, 0), B("metal", c.w + 0.8, 0.05, 0.4, 0, c.h - 0.28, 0), C("metal", 0.3, 2.2, 0.2, 3.35, -c.d * 0.36, { rot: [0, 0, PI / 2] }), B("dark", 0.1, 0.9, 0.3, -0.6, 2.85, -c.d * 0.36), B("dark", 0.1, 0.9, 0.3, 1, 2.85, -c.d * 0.36), bar("rubber", 0.035, [-1.2, c.h - 0.4, 0], [-1.7, c.h - 0.8, 0], [-2.05, 4.3, 0]), bar("rubber", 0.035, [1.2, c.h - 0.4, 0], [1.6, c.h - 0.8, 0], [1.45, 4.3, 0]));
  o.push(B("metal", 0.9, 1.5, 0.45, -c.w / 2 + 0.7, 1.28, c.d / 2 - 0.26), B("dark", 0.76, 0.6, 0.012, -c.w / 2 + 0.7, 1.66, c.d / 2 - 0.03, { c: 0 }), B("screen", 0.4, 0.24, 0.012, -c.w / 2 + 0.7, 1.72, c.d / 2 - 0.02, { c: 0 }), B("yellow", 0.24, 0.2, 0.01, -c.w / 2 + 0.7, 1.1, c.d / 2 - 0.03, { c: 0 }));
  for (const s of [-1, 1]) for (const y of [0.95, 1.4]) o.push(C("yellow", 0.025, 1.6, c.w / 2 - 1.1, y, s * (c.d / 2 - 0.1), { rot: [0, 0, PI / 2] })); for (const s of [-1, 1]) for (const x of [-1.8, -1.1, -0.4]) o.push(C("yellow", 0.025, 0.95, c.w / 2 + x, 0.97, s * (c.d / 2 - 0.1)));
  return o;
}
export const centerParts = (c: ArenaCenter): PropPart[] => place(c.kind === "tower" ? tower(c) : c.kind === "gantry" ? gantry(c) : transformer(c), c.x, 0, c.z);

/** Boca de metro que se abre en la pared (mira a +X; `D` = ancho de la zona). */
export function metroParts(D: number): PropPart[] {
  const o: PropPart[] = [B("dark", 0.6, 4.3, D * 0.7, 0, 2.15, 0, { c: 0 })], half = D * 0.35;
  for (let i = 0; i < 3; i++) { const x = 0.35 + i * 0.32, k = i * 0.16; for (const s of [-1, 1]) o.push(B(i === 1 ? "steel" : "concrete", 0.3, 4.3 + k, 0.5 + k, x, (4.3 + k) / 2, s * (half + 0.2), { c: 0.03 })); o.push(B(i === 1 ? "steel" : "concrete", 0.3, 0.55 + k, D * 0.7 + 0.9 + k, x, 4.4, 0, { c: 0.03 })); }
  for (const s of [-1, 1]) o.push(B("accent", 0.03, 3.7, 0.04, 1.16, 2.1, s * (half + 0.02), { c: 0 })); o.push(B("accent", 0.03, 0.04, D * 0.68, 1.16, 4.08, 0, { c: 0 }), B("dark", 0.14, 0.6, D * 0.42, 1.25, 4.66, 0), B("screen", 0.02, 0.44, D * 0.38, 1.33, 4.66, 0, { c: 0 }));
  // Andén con borde de botones, vías con traviesas y balasto, catenaria
  o.push(B("concrete", 4.2, 0.3, D, 2.8, 0.15, 0, { c: 0.02 }), B("yellow", 0.22, 0.012, D - 0.2, 4.7, 0.305, 0, { c: 0 }), B("dark", 3.4, 0.03, 2.9, 2.6, 0.31, 0, { c: 0 }));
  for (let x = 1.1; x < 4.4; x += 0.42) o.push(B("wood", 0.2, 0.07, 2.6, x, 0.345, 0)); for (const s of [-1, 1]) { o.push(B("steel", 3.5, 0.09, 0.05, 2.65, 0.42, s * 0.85, { c: 0.01 }), B("steel", 3.5, 0.025, 0.13, 2.65, 0.385, s * 0.85, { c: 0 })); }
  for (let i = 0; i < Math.floor(D / 0.5); i++) o.push(C("yellow", 0.025, 0.02, 4.45, 0.31, -D / 2 + 0.3 + i * 0.5, { seg: 8 }));
  o.push(B("dark", 0.14, 0.5, 0.5, 4.85, 0.25, 0), ...place(debris(1.4, D * 0.6, 8, D + 3, 0.4), 4.6, 0.3, 0)); return o;
}
/** Pilar de la sala de oleadas (cabe en ±0,7 m): base de hormigón, perfil de acero con cartelas y un tubo de luz por cara tras su rejilla. */
export function roomColumn(H: number): PropPart[] {
  const o: PropPart[] = [B("concrete", 1.34, 0.5, 1.34, 0, 0.25, 0, { c: 0.05 }), B("steel", 1.1, 0.05, 1.1, 0, 0.52, 0), B("metal", 0.62, H - 1, 0.62, 0, H / 2, 0, { c: 0.03 }), B("concrete", 1.2, 0.34, 1.2, 0, H - 0.17, 0, { c: 0.04 }), B("dark", 0.9, 0.22, 0.9, 0, H - 0.45, 0)];
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(B("dark", 0.13, H - 1, 0.13, x * 0.37, H / 2 + 0.05, z * 0.37, { c: 0.014 }), C("steel", 0.035, 0.07, x * 0.46, 0.57, z * 0.46, { seg: 6 }), B(x * z > 0 ? "yellow" : "dark", 0.2, 0.3, 0.2, x * 0.58, 0.26, z * 0.58, { c: 0.04 }));
  for (let i = 0; i < 4; i++) {
    const p: PropPart[] = [B("accent", 0.07, H - 3.4, 0.03, 0, H / 2 + 0.55, 0.335, { c: 0.01 }), B("dark", 0.3, 0.1, 0.14, 0, 2.2, 0.36), B("dark", 0.3, 0.1, 0.14, 0, H - 1.05, 0.36), B("dark", 0.46, 1.1, 0.03, 0, 1.3, 0.32, { c: 0.006 })];
    for (const x of [-0.13, 0.13]) p.push(B("steel", 0.018, H - 3.4, 0.018, x, H / 2 + 0.55, 0.405, { c: 0 })); for (let y = 2.6; y < H - 1.2; y += 0.55) p.push(B("steel", 0.3, 0.022, 0.022, 0, y, 0.41, { c: 0 }), B("steel", 0.02, 0.03, 0.1, 0.13, y, 0.36, { c: 0 }), B("steel", 0.02, 0.03, 0.1, -0.13, y, 0.36, { c: 0 }));
    if (i % 2) p.push(...[0, 1, 2, 3, 4, 5].map((k) => B("steel", 0.34, 0.02, 0.04, 0, 0.95 + k * 0.13, 0.342, { rot: [0.5, 0, 0], c: 0 }))); else p.push(B("yellow", 0.2, 0.17, 0.008, 0, 1.5, 0.338, { c: 0 }), B("steel", 0.03, 0.14, 0.03, 0.17, 1.2, 0.342));
    for (const x of [-0.27, 0.27]) p.push(B("steel", 0.02, 0.32, 0.2, x, 0.7, 0.4, { rot: [-0.4, 0, 0] })); o.push(...place(p, 0, 0, 0, i * PI / 2));
  }
  return o;
}
