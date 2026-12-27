// Suelos y techos con variedad (claude/suelos-techos). Dos cosas: (1) el suelo y el techo de cada sala se parten en paños
// con distinta variante, giro y desfase del dibujo, separados por juntas, para que la misma losa no se repita de pared a
// pared; (2) instalaciones propias de cada tema: conductos, bandejas de cables, tuberías, placas caídas, rejillas, tapas,
// remiendos, grietas y manchas. Todo sin colisión, sin luces, determinista por semilla y fundido por material.
import type { PropPart, PropRole } from "./props/catalog";

export interface Rect { x0: number; x1: number; z0: number; z1: number }
/** Paño de suelo o techo: rectángulo (coordenadas de sala, centro en 0), variante, cuartos de giro y desfase en metros. */
export interface Patch extends Rect { variant: number; turn: 0 | 1 | 2 | 3; du: number; dv: number }
export type DecalKind = "stain" | "crack" | "puddle" | "scorch" | "joint";
export interface Decal { x: number; z: number; w: number; d: number; rot: number; kind: DecalKind; up: boolean }
export interface SurfPlan { floor: Patch[]; ceil: Patch[]; parts: PropPart[]; /** Lo que cuelga del techo (se pinta algo más claro para que se lea). */ hung: PropPart[]; decals: Decal[]; /** Piezas por zona, para contar repeticiones. */ marks: { x: number; z: number; r: number; id: string; up: boolean }[] }

type Ceil = "duct" | "tray" | "pipes" | "broken" | "vent" | "sprinkler";
type Floor = "grate" | "cover" | "patch" | "cable" | "drain";
interface Style { ceil: Ceil[]; floor: Floor[]; decals: DecalKind[]; /** Hueco bajo el techo que ocupa la estructura del tema (m). */ drop: number; joint: PropRole; duct: PropRole; pipe: PropRole }
/** Vocabulario de cada tema: qué cuelga del techo y qué hay en el suelo. */
export const SURF_STYLE: Record<string, Style> = {
  datacore: { ceil: ["tray", "duct", "vent", "tray", "broken"], floor: ["cover", "cable", "grate"], decals: ["stain"], drop: 0.5, joint: "steel", duct: "metal", pipe: "pipe" },
  foundry: { ceil: ["pipes", "duct", "pipes", "vent"], floor: ["patch", "grate", "patch", "drain"], decals: ["scorch", "stain", "crack"], drop: 1.25, joint: "rust", duct: "rust", pipe: "rust" },
  labyrinth: { ceil: [], floor: ["drain", "patch"], decals: ["crack", "stain", "crack"], drop: 0.4, joint: "concrete", duct: "metal", pipe: "pipe" },
  arena: { ceil: ["duct", "tray", "vent"], floor: ["patch", "drain"], decals: ["scorch", "crack", "stain"], drop: 0.6, joint: "steel", duct: "dark", pipe: "pipe" },
  biolab: { ceil: ["pipes", "duct", "broken", "sprinkler"], floor: ["drain", "grate", "cover"], decals: ["puddle", "stain", "crack"], drop: 0.5, joint: "steel", duct: "steel", pipe: "olive" },
  archive: { ceil: ["duct", "sprinkler", "vent", "broken"], floor: ["cover", "drain"], decals: ["stain", "crack", "puddle"], drop: 0.6, joint: "wood", duct: "steel", pipe: "red" },
  reactor: { ceil: ["pipes", "duct", "tray", "pipes"], floor: ["grate", "patch", "cover"], decals: ["puddle", "scorch", "stain"], drop: 0.7, joint: "steel", duct: "steel", pipe: "yellow" },
  skyline: { ceil: [], floor: ["drain", "patch", "cover"], decals: ["puddle", "crack", "stain"], drop: 0, joint: "rubber", duct: "metal", pipe: "pipe" },
  nexus: { ceil: [], floor: ["cover", "grate"], decals: [], drop: 0, joint: "dark", duct: "metal", pipe: "pipe" },
  citadel: { ceil: ["tray", "duct", "sprinkler", "vent"], floor: ["grate", "cover"], decals: ["scorch", "stain"], drop: 0.6, joint: "dark", duct: "dark", pipe: "steel" },
};
const DEFAULT = SURF_STYLE.datacore;

const Z90: [number, number, number] = [0, 0, Math.PI / 2], X90: [number, number, number] = [Math.PI / 2, 0, 0];
type R = () => number;

/** Parte un rectángulo en paños de 4 m de lado como mínimo; dos paños vecinos nunca llevan el mismo dibujo alineado. */
export function splitPatches(w: number, d: number, variants: number, main: number, r: R): Patch[] {
  const out: Patch[] = [], go = (q: Rect, depth: number) => {
    const W = q.x1 - q.x0, D = q.z1 - q.z0, alongX = W >= D, L = alongX ? W : D;
    if (depth <= 0 || L < 8 || (depth < 3 && W * D < 60)) { const n = out.length; out.push({ ...q, variant: variants > 1 && r() < 0.32 ? (main + 1 + Math.floor(r() * (variants - 1))) % variants : main, turn: ((n + Math.floor(r() * 2) * 2) % 4) as 0 | 1 | 2 | 3, du: +(r() * 7).toFixed(2), dv: +(r() * 7).toFixed(2) }); return; }
    const c = Math.round((0.32 + r() * 0.36) * L * 2) / 2, k = Math.min(L - 4, Math.max(4, c));
    if (alongX) { go({ ...q, x1: q.x0 + k }, depth - 1); go({ ...q, x0: q.x0 + k }, depth - 1); } else { go({ ...q, z1: q.z0 + k }, depth - 1); go({ ...q, z0: q.z0 + k }, depth - 1); }
  };
  go({ x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }, w * d > 420 ? 4 : 3);
  return out;
}

/** Aberturas de un suelo o techo de `w`×`d`: `solid` son las coberturas, `H` la altura y `top` lo más alto que se puede pisar. */
export function surfPlan(theme: string, w: number, d: number, H: number, o: { variants: number; variant: number; solid: readonly { x: number; z: number; w: number; d: number }[]; top: number; sky?: boolean; low?: boolean }, r: R): SurfPlan {
  const st = SURF_STYLE[theme] ?? DEFAULT, parts: PropPart[] = [], decals: Decal[] = [], marks: SurfPlan["marks"] = [];
  const B = (role: PropRole, bw: number, bh: number, bd: number, x: number, y: number, z: number, rot?: [number, number, number], c = 0) => parts.push({ shape: "box", role, w: bw, h: bh, d: bd, x, y, z, rot, c });
  const C = (role: PropRole, rad: number, h: number, x: number, y: number, z: number, rot?: [number, number, number], seg?: number) => parts.push({ shape: "cyl", role, r: rad, h, x, y, z, rot, seg });
  const W = (role: PropRole, rad: number, ...pts: [number, number, number][]) => parts.push({ shape: "tube", role, r: rad, x: 0, y: 0, z: 0, pts, seg: o.low ? 4 : pts.length * 3 });
  const floor = splitPatches(w, d, o.variants, o.variant, r), ceil = o.sky ? [] : splitPatches(w, d, 1, 0, r);
  const free = (x: number, z: number, bw: number, bd: number) => Math.abs(x) + bw / 2 < w / 2 - 0.3 && Math.abs(z) + bd / 2 < d / 2 - 0.3 && !o.solid.some((c) => Math.abs(c.x - x) < (c.w + bw) / 2 + 0.05 && Math.abs(c.z - z) < (c.d + bd) / 2 + 0.05);

  // ---------- Suelo ----------
  // Juntas en los bordes interiores de los paños. Pintadas (se difuminan con la distancia): como piezas de 7 cm, de lejos
  // no llegaban a un píxel y se veían a rayas.
  for (const p of floor) {
    const W2 = p.x1 - p.x0, D2 = p.z1 - p.z0;
    if (p.x1 < w / 2 - 0.01) decals.push({ x: p.x1, z: (p.z0 + p.z1) / 2, w: D2, d: 0.44, rot: Math.PI / 2, kind: "joint", up: false });
    if (p.z1 < d / 2 - 0.01) decals.push({ x: (p.x0 + p.x1) / 2, z: p.z1, w: W2, d: 0.44, rot: 0, kind: "joint", up: false });
  }
  const nf = Math.min(o.low ? 5 : 12, Math.round((w * d) / 34));
  for (let i = 0, tries = 0; i < nf && tries < nf * 5; tries++) {
    const kind = st.floor[i % st.floor.length], turn = r() < 0.5, k = 0.8 + r() * 0.5;
    const [bw, bd] = kind === "grate" ? [1.8 * k, 0.6] : kind === "drain" ? [0.5, 0.5] : kind === "cable" ? [2.4 * k, 0.34] : kind === "cover" ? [0.9, 0.9 * k] : [1.5 * k, 1.1];
    const fw = turn ? bd : bw, fd = turn ? bw : bd, x = (r() - 0.5) * (w - 1.5), z = (r() - 0.5) * (d - 1.5); if (!free(x, z, fw, fd)) continue;
    i++; marks.push({ x, z, r: Math.max(fw, fd) / 2, id: `${kind}${Math.round(k * 10)}${turn}`, up: false });
    const F = (role: PropRole, a: number, h: number, b: number, u: number, y: number, v: number) => B(role, turn ? b : a, h, turn ? a : b, x + (turn ? v : u), y, z + (turn ? u : v));
    const bolt = (u: number, v: number) => F("steel", 0.035, 0.008, 0.035, u, 0.017, v);
    if (kind === "grate" || kind === "drain") { // hueco oscuro con marco y pletinas
      F("rubber", bw, 0.006, bd, 0, 0.004, 0); for (const s of [-1, 1]) { F("steel", bw, 0.014, 0.05, 0, 0.007, s * (bd / 2 - 0.025)); F("steel", 0.05, 0.014, bd, s * (bw / 2 - 0.025), 0.007, 0); }
      const n = Math.round(bw / (o.low ? 0.2 : 0.12)); for (let q = 1; q < n; q++) F("steel", 0.02, 0.011, bd - 0.1, -bw / 2 + (q * bw) / n, 0.0065, 0); if (kind === "grate") F("steel", bw - 0.1, 0.012, 0.022, 0, 0.007, 0);
    } else if (kind === "cover") { // tapa de registro con asas y bisagras
      F("dark", bw, 0.008, bd, 0, 0.004, 0); F("metal", bw - 0.07, 0.013, bd - 0.07, 0, 0.0065, 0); for (const s of [-1, 1]) { F("rubber", 0.16, 0.003, 0.06, 0, 0.0145, s * (bd / 2 - 0.13)); F("steel", 0.12, 0.006, 0.016, 0, 0.0165, s * (bd / 2 - 0.13)); for (const t of [-1, 1]) bolt(s * (bw / 2 - 0.08), t * (bd / 2 - 0.08)); } F("yellow", bw - 0.3, 0.003, 0.03, 0, 0.0145, 0);
    } else if (kind === "patch") { // remiendo de chapa atornillado, algo torcido
      const a = (r() - 0.5) * 0.24; B(r() < 0.5 ? "rust" : "metal", fw, 0.013, fd, x, 0.0065, z, [0, a, 0]); const c = Math.cos(a), s = Math.sin(a); for (const u of [-1, 0, 1]) for (const v of [-1, 1]) { const px = u * (fw / 2 - 0.07), pz = v * (fd / 2 - 0.07); B("steel", 0.035, 0.008, 0.035, x + px * c + pz * s, 0.017, z - px * s + pz * c, [0, a, 0]); }
    } else { // canaleta de cables con la tapa abierta a un lado
      F("rubber", bw, 0.005, bd, 0, 0.0035, 0); for (const s of [-1, 1]) F("steel", bw, 0.016, 0.03, 0, 0.008, s * (bd / 2 - 0.015)); for (let q = 0; q < 4; q++) F((["blue", "yellow", "rubber", "red"] as const)[q], bw, 0.012, 0.016, 0, 0.0085, -0.09 + q * 0.055);
      F("metal", bw * 0.55, 0.013, bd - 0.04, bw * 0.2, 0.0165, 0);
    }
  }
  for (let i = 0; st.decals.length && i < Math.min(14, Math.round((w * d) / 30)); i++) { const s = 1.2 + r() * 2.6, kind = st.decals[i % st.decals.length], x = (r() - 0.5) * (w - s), z = (r() - 0.5) * (d - s); decals.push({ x, z, w: s, d: s * (0.7 + r() * 0.5), rot: r() * 6.28, kind, up: false }); marks.push({ x, z, r: s / 2, id: `${kind}${Math.round(s * 4)}`, up: false }); }

  // ---------- Techo ----------
  const ground = parts.length;
  const yc = H - st.drop, room = yc - Math.max(3.1, o.top + 2.1); // (nunca por debajo de donde llega un jugador de pie o saltando)
  if (!o.sky && st.ceil.length && room > 0.35) {
    // Tendidos de pared a pared, entre las filas de paneles de luz (fila cada 8 m) y sin dos iguales seguidos
    const runs: number[] = []; for (let z = -d / 2 + 0.9; z < d / 2 - 0.6; z += 8) runs.push(z + (r() - 0.5) * 0.8, z + 7 - r() * 0.7);
    let k0 = Math.floor(r() * st.ceil.length);
    runs.filter((z) => Math.abs(z) < d / 2 - 0.55).slice(0, o.low ? 4 : 7).forEach((z, i) => {
      const kind = st.ceil[(k0 + i) % st.ceil.length], a = -w / 2 + (r() < 0.35 ? w * (0.15 + r() * 0.2) : 0), b = w / 2 - (r() < 0.35 ? w * (0.15 + r() * 0.2) : 0), L = b - a, m = (a + b) / 2;
      marks.push(...Array.from({ length: Math.max(1, Math.round(L / 2)) }, (_, q) => ({ x: a + q * 2 + 1, z, r: 0.9, id: `${kind}${i}${q % (3 + i % 3)}`, up: true })));
      if (kind === "duct") { // conducto rectangular con bridas, tirantes, salidas de aire y codo a la pared
        const h = Math.min(0.42 + r() * 0.2, room + 0.01) /* (con el techo justo, más plano) */, dw = 0.55 + r() * 0.35, y = yc - h / 2 - 0.12; B(st.duct, L, h, dw, m, y, z, undefined, 0.02);
        for (let x = a + 0.8 + r(); x < b - 0.3; x += 2.4) { B("steel", 0.05, h + 0.07, dw + 0.07, x, y, z); if (!o.low) for (const s of [-1, 1]) B("steel", 0.02, H - y, 0.02, x, (H + y) / 2, z + s * (dw / 2 + 0.02)); }
        for (let x = a + 2 + r() * 2; x < b - 1.5; x += 4.6 + r()) { B("dark", 0.9, 0.05, dw * 0.7, x, y - h / 2 - 0.015, z); for (let q = 0; q < 3; q++) B("steel", 0.82, 0.02, 0.07, x, y - h / 2 - 0.045, z + (q - 1) * dw * 0.22, [0.6, 0, 0]); }
      } else if (kind === "tray") { // bandeja de cables: largueros, travesaños, mazo y un cable descolgado
        const y = yc - 0.32; for (const s of [-1, 1]) B("steel", L, 0.09, 0.02, m, y, z + s * 0.22); for (let x = a + 0.2; x < b; x += o.low ? 1.6 : 0.9) B("steel", 0.04, 0.015, 0.44, x, y - 0.035, z); for (let x = a + 1; x < b; x += 2.6) for (const s of [-1, 1]) B("dark", 0.02, H - y, 0.02, x, (H + y) / 2, z + s * 0.235);
        const col: PropRole[] = ["rubber", "blue", "rubber", "yellow", "rubber", "red"]; for (let q = 0; q < (o.low ? 3 : 6); q++) C(col[q], 0.022 + (q % 3) * 0.008, L - 0.1, m, y + (q % 2) * 0.035, z - 0.16 + q * 0.062, Z90, 5);
        const x = a + 1 + (L - 2) * r(), sag = Math.min(room * 0.6, 0.5 + r() * 0.5); W("rubber", 0.018, [x - 0.8, y, z + 0.2], [x - 0.35, y - sag * 0.8, z + 0.28], [x + 0.2, y - sag, z + 0.3], [x + 0.9, y, z + 0.2]);
      } else if (kind === "pipes") { // haz de tuberías con abrazaderas, válvula y bridas
        const n = 2 + Math.floor(r() * 2); for (let q = 0; q < n; q++) { const rad = [0.13, 0.08, 0.055][q], v = z + [0, 0.3, -0.24][q], y = yc - 0.2 - rad; C(q ? st.pipe : st.duct, rad, L, m, y, v, Z90, o.low ? 6 : q ? 7 : 10); for (let x = a + 1.2 + q; x < b - 0.5; x += 3.4) C("steel", rad * 1.45, 0.07, x, y, v, Z90, o.low ? 5 : 8); }
        for (let x = a + 0.8; x < b; x += 2.8) { B("dark", 0.06, 0.05, 0.86, x, yc - 0.12, z); B("dark", 0.03, H - yc + 0.12, 0.03, x, (H + yc - 0.12) / 2, z + 0.4); B("dark", 0.03, H - yc + 0.12, 0.03, x, (H + yc - 0.12) / 2, z - 0.4); }
        const x = a + L * (0.3 + r() * 0.4); if (room > 0.6) { parts.push({ shape: "torus", role: "red", r: 0.15, r2: 0.016, x, y: yc - 0.62, z, rot: X90 }); C("steel", 0.02, 0.2, x, yc - 0.53, z); } /* (con el techo justo, sin volante: bajaba a la altura de la cabeza) */ C("red", 0.17, 0.26, x, yc - 0.33, z, Z90, 10);
      } else if (kind === "sprinkler") { // línea contra incendios con rociadores
        const y = yc - 0.1; C("red", 0.035, L, m, y, z, Z90, 8); for (let x = a + 1; x < b - 0.5; x += 3) { C("red", 0.02, 0.16, x, y - 0.08, z); C("steel", 0.045, 0.012, x, y - 0.18, z, undefined, 8); B("steel", 0.03, H - y, 0.03, x + 0.4, (H + y) / 2, z); }
      } else if (kind === "vent") { // difusores cuadrados sueltos, cada uno a su aire
        for (let x = a + 1.5 + r() * 2; x < b - 1; x += 3.5 + r() * 2.5) { const s = 0.7 + r() * 0.4; B("steel", s, 0.05, s, x, yc + st.drop - 0.03, z); for (let q = 1; q < 4; q++) B("dark", s * (1 - q * 0.24), 0.02, s * (1 - q * 0.24), x, yc + st.drop - 0.055 - q * 0.012, z); }
      } else { // zona rota: hueco, placa descolgada, cables pelados y cascotes en el suelo
        const x = m + (r() - 0.5) * L * 0.5, s = 1.5 + r() * 0.8, y = H - 0.02; z = Math.max(-d / 2 + 1.1, Math.min(d / 2 - 1.1, z)); B("rubber", s, 0.02, s * 0.8, x, y - 0.005, z); for (const q of [-1, 1]) { B("steel", s + 0.08, 0.05, 0.05, x, y - 0.03, z + q * s * 0.4); B("steel", 0.05, 0.05, s * 0.8, x + q * s / 2, y - 0.03, z); }
        B("concrete", s * 0.5, 0.03, s * 0.72, x + s * 0.27, y - s * 0.2, z, [0, 0, 1.05], 0); const low = Math.min(1.3, room + st.drop - 0.1); for (let q = 0; q < 4; q++) { const px = x - s * 0.35 + q * 0.16; W((["rubber", "red", "rubber", "yellow"] as const)[q], 0.014, [px, y, z], [px + 0.06, y - low * 0.4, z + 0.05 * (q - 1)], [px - 0.05 + q * 0.05, y - low * (0.6 + 0.12 * q), z + 0.08 * (q - 1)]); }
        for (let q = 0; q < 7; q++) { const cs = 0.1 + r() * 0.16, cx = x + (r() - 0.5) * 1.6, cz = z + (r() - 0.5) * 1.4; if (free(cx, cz, cs, cs)) parts.push({ shape: "chunk", role: "concrete", w: cs, h: cs * 0.4, d: cs * 0.8, x: cx, y: cs * 0.14, z: cz, rot: [0, r() * 3, 0] }); }
      }
    });
    for (let i = 0; i < Math.min(8, Math.round((w * d) / 60)); i++) { const s = 1.6 + r() * 2.4, x = (r() - 0.5) * (w - s), z = (r() - 0.5) * (d - s); decals.push({ x, z, w: s, d: s * (0.6 + r() * 0.5), rot: r() * 6.28, kind: r() < 0.7 ? "stain" : "crack", up: true }); marks.push({ x, z, r: s / 2, id: `s${Math.round(s * 4)}`, up: true }); }
  }
  const low = parts.slice(ground).filter((p) => p.shape === "chunk"); // (los cascotes de la zona rota están en el suelo)
  return { floor, ceil, parts: [...parts.slice(0, ground), ...low], hung: parts.slice(ground).filter((p) => p.shape !== "chunk"), decals, marks };
}

/** Cuántas veces sale la misma losa en una superficie: celdas de 2×2 m con el mismo dibujo, giro, desfase y piezas encima. */
export function sameTiles(plan: SurfPlan, w: number, d: number, up: boolean): { cells: number; most: number } {
  const seen = new Map<string, number>(); let cells = 0;
  for (let x = -w / 2 + 1; x < w / 2; x += 2) for (let z = -d / 2 + 1; z < d / 2; z += 2) {
    const l = up ? plan.ceil : plan.floor, i = l.findIndex((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1);
    const key = `${i}|${plan.marks.filter((m) => m.up === up && Math.abs(m.x - x) < m.r + 1 && Math.abs(m.z - z) < m.r + 1).map((m) => m.id).sort().join()}`;
    seen.set(key, (seen.get(key) ?? 0) + 1); cells++;
  }
  return { cells, most: Math.max(0, ...seen.values()) };
}
