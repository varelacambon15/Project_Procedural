// Luminarias con forma real (claude/luminarias), datos puros: carcasa, difusor, rejilla, reflector, casquillos, jaula, cables y
// soportes de cada tipo; qué lleva cada tema; dónde van en salas y pasillos; y la luz pintada (charcos en suelo y paredes con la
// caída real de una fuente difusa). Ni una luz de Three.js: lummesh.ts lo dibuja con tres mallas por mapa.
// Sistemas: `techo` = origen en el techo, cuelga hacia −Y, largo en X · `pared` = origen en el muro, frente a +Z · `peto` = origen
// en lo alto del peto, brazo hacia +Z.
import type { PropPart, PropRole } from "./props/catalog";

type V3 = [number, number, number];
/** Parte que luce: `e` = brillo en el centro (1 = blanco pleno) y `edge` = en el borde. `c` = color propio (si no, el del tema). */
export interface Lens { s: "plate" | "tube" | "cone" | "dome"; x: number; y: number; z: number; w: number; d: number; h?: number; rot?: V3; e: number; edge: number; c?: number; spin?: boolean }
export type LumKind = "louver" | "tubes" | "cage" | "bell" | "slab" | "bar" | "pendant" | "grow" | "laylight" | "flood" | "bulkhead" | "upright" | "sconce" | "post" | "beacon" | "box" | "street";
export interface Fixture {
  parts: PropPart[]; lens: Lens[];
  /** Centro de la fuente respecto al origen y medio largo en X. */ src: V3; half: number;
  /** Cuánto baja (techo) o sobresale (pared y peto) desde el origen. */ reach: number; /** Fondo en Z (techo) o alto (pared). */ wide: number;
  /** Halos: posición y radio. */ halos: { at: V3; r: number; e: number }[];
}
export interface LumOpt { L?: number; drop?: number; low?: boolean; w?: number; h?: number; body?: PropRole }

const Z90: V3 = [0, 0, Math.PI / 2], X90: V3 = [Math.PI / 2, 0, 0];
const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i);

/** Una luminaria del tipo `kind`. `L` = largo, `drop` = cuánto cuelga la varilla, cadena o cable. */
export function fixture(kind: LumKind, o: LumOpt = {}): Fixture {
  const low = !!o.low, d = o.drop ?? 0, parts: PropPart[] = [], lens: Lens[] = [], halos: Fixture["halos"] = [];
  const B = (role: PropRole, w: number, h: number, dd: number, x: number, y: number, z: number, rot?: V3, c = 0, k?: number) => parts.push({ shape: "box", role, w, h, d: dd, x, y, z, rot, c, k });
  const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg = 8, k?: number, open?: boolean) => parts.push({ shape: "cyl", role, r, h, x, y, z, rot, seg, k, open });
  const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3) => parts.push({ shape: "torus", role, r, r2, x, y, z, rot });
  const W = (role: PropRole, r: number, ...pts: V3[]) => parts.push({ shape: "tube", role, r, x: 0, y: 0, z: 0, pts, seg: low ? 4 : r < 0.008 ? 5 : pts.length * 2 });
  const plate = (x: number, y: number, z: number, w: number, dd: number, e: number, edge = e, rot?: V3, c?: number) => lens.push({ s: "plate", x, y, z, w, d: dd, e, edge, rot, c });
  const tube = (x: number, y: number, z: number, l: number, r: number, e: number, rot?: V3, c?: number) => lens.push({ s: "tube", x, y, z, w: l, d: r, e, edge: e * 0.42, rot, c });
  const cone = (x: number, y: number, z: number, r0: number, r1: number, h: number, e: number, edge: number, rot?: V3) => lens.push({ s: "cone", x, y, z, w: r0, d: r1, h, e, edge, rot });
  const dome = (x: number, y: number, z: number, r: number, h: number, e: number, edge: number, rot?: V3, c?: number, spin?: boolean) => lens.push({ s: "dome", x, y, z, w: r, d: r, h, e, edge, rot, c, spin });
  /** Suspensión: florón en el techo y varilla o cadena hasta la carcasa; `feed` = además, el cable de corriente. */
  const hang = (x: number, z: number, role: PropRole = "steel", chain = false) => {
    if (d < 0.08) return; C("metal", 0.045, 0.03, x, -0.015, z, undefined, 8);
    if (!chain) { B(role, 0.014, d, 0.014, x, -d / 2, z); return; }
    const n = Math.max(2, Math.round(d / (low ? 0.34 : 0.15))); for (const i of range(n)) B(role, i % 2 ? 0.034 : 0.012, d / n + 0.012, i % 2 ? 0.012 : 0.034, x, -((i + 0.5) * d) / n, z);
  };
  const feed = (x: number, z: number, y = 0) => { if (d < 0.12) return; B("dark", 0.13, 0.05, 0.1, x, -0.025, z); W("rubber", 0.009, [x, -0.04, z], [x + 0.07, -d * 0.45, z + 0.05], [x - 0.03, -d * 0.8, z + 0.02], [x * 0.7, -d + y, z * 0.4]); };
  const row = (L: number, y: number, r: number, e: number, step = 0.95) => { const n = Math.max(1, Math.round(L / step)); for (const i of range(n)) halos.push({ at: [n > 1 ? -L / 2 + (L * (i + 0.5)) / n : 0, y, 0], r, e }); };

  if (kind === "louver") { // regleta de rejilla: carcasa, reflector en V, dos tubos con casquillo y lamas
    const L = o.L ?? 3, w = 0.62, y = -d; hang(-L * 0.36, 0); hang(L * 0.36, 0); feed(L * 0.1, 0.05);
    B("white", L, 0.035, 0.3, 0, y - 0.018, 0); B("dark", 0.34, 0.045, 0.14, -L * 0.12, y + (d < 0.08 ? -0.03 : 0.02), 0);
    for (const s of [-1, 1]) { B("white", L, 0.012, 0.21, 0, y - 0.07, s * 0.225, [s * 0.52, 0, 0]); B("metal", L + 0.03, 0.055, 0.024, 0, y - 0.15, s * (w / 2 - 0.006), undefined, 0.006); B("metal", 0.03, 0.17, w, s * (L / 2 + 0.005), y - 0.09, 0, undefined, 0.008); }
    plate(0, y - 0.05, 0, L - 0.05, w - 0.1, 0.62, 0.34); for (const s of [-1, 1]) { tube(0, y - 0.092, s * 0.12, L - 0.16, 0.019, 1.35); if (!low) for (const e of [-1, 1]) B("steel", 0.045, 0.045, 0.05, e * (L / 2 - 0.05), y - 0.092, s * 0.12); }
    const n = Math.round(L / (low ? 0.62 : 0.27)); for (const i of range(n - 1)) B("steel", 0.01, 0.06, w - 0.05, -L / 2 + ((i + 1) * L) / n, y - 0.142, 0); B("steel", L - 0.04, 0.06, 0.01, 0, y - 0.142, 0);
    row(L, y - 0.2, 0.75, 0.5); return { parts, lens, halos, src: [0, y - 0.18, 0], half: L / 2, reach: d + 0.18, wide: w };
  }
  if (kind === "tubes" || kind === "cage") { // regleta industrial: dos tubos a la vista bajo alas de chapa; `cage` = estanca con rejilla de alambre
    const L = o.L ?? 2.6, y = -d, body = o.body ?? "white", caged = kind === "cage"; hang(-L * 0.38, 0, "dark", true); hang(L * 0.38, 0, "dark", true); feed(-L * 0.2, 0.04);
    B(body, L, 0.075, 0.13, 0, y - 0.037, 0, undefined, 0.012); for (const s of [-1, 1]) { B(body, L - 0.02, 0.01, 0.17, 0, y - 0.062, s * 0.135, [-s * 0.4, 0, 0]); B("dark", 0.028, 0.09, 0.3, s * (L / 2 - 0.016), y - 0.075, 0); }
    plate(0, y - 0.078, 0, L - 0.1, 0.36, 0.4, 0.2);
    for (const s of [-1, 1]) { tube(0, y - 0.135, s * 0.085, L - 0.16, 0.019, 1.4); for (const e of [-1, 1]) { C("steel", 0.022, 0.05, e * (L / 2 - 0.095), y - 0.135, s * 0.085, Z90, 8); if (!low) B("white", 0.024, 0.085, 0.05, e * (L / 2 - 0.055), y - 0.118, s * 0.085); } }
    if (caged) { const n = Math.round(L / (low ? 0.9 : 0.42)); for (const i of range(n + 1)) { const x = -L / 2 + 0.06 + (i * (L - 0.12)) / n; W("steel", 0.006, [x, y - 0.05, -0.2], [x, y - 0.16, -0.17], [x, y - 0.2, 0], [x, y - 0.16, 0.17], [x, y - 0.05, 0.2]); } for (const z of [-0.12, 0, 0.12]) B("steel", L - 0.1, 0.008, 0.008, 0, y - (z ? 0.185 : 0.2), z); }
    row(L, y - 0.15, 0.7, 0.55); return { parts, lens, halos, src: [0, y - 0.15, 0], half: L / 2, reach: d + (caged ? 0.21 : 0.16), wide: 0.46 };
  }
  if (kind === "bell") { // campana de nave: caja del balasto con aletas, cuello, pantalla abierta, ampolla y jaula, colgada de cadena
    const R = o.w ?? 0.46, y = -d, body = o.body ?? "olive"; hang(0, 0, "steel", true); T("steel", 0.045, 0.01, 0, y + 0.02, 0); feed(0.12, 0, 0.0);
    B("dark", 0.24, 0.2, 0.2, 0, y - 0.11, 0, undefined, 0.018); if (!low) for (const i of range(4)) for (const s of [-1, 1]) B("dark", 0.17, 0.012, 0.03, 0, y - 0.05 - i * 0.04, s * 0.112);
    C("steel", 0.075, 0.08, 0, y - 0.245, 0, undefined, 10); C(body, R, 0.3, 0, y - 0.43, 0, undefined, low ? 10 : 16, 0.24, true); T("steel", R, 0.013, 0, y - 0.58, 0, X90);
    cone(0, y - 0.43, 0, R * 0.23, R * 0.985, 0.295, 0.85, 0.3); dome(0, y - 0.4, 0, 0.085, 0.13, 1.7, 1.3);
    for (const i of range(low ? 4 : 6)) { const a = (i * Math.PI * 2) / (low ? 4 : 6), c = Math.cos(a), s = Math.sin(a); W("steel", 0.007, [c * R, y - 0.58, s * R], [c * R * 0.72, y - 0.66, s * R * 0.72], [c * 0.13, y - 0.69, s * 0.13]); } T("steel", 0.13, 0.008, 0, y - 0.69, 0, X90); if (!low) T("steel", R * 0.62, 0.007, 0, y - 0.665, 0, X90);
    halos.push({ at: [0, y - 0.6, 0], r: 1.15, e: 0.7 }); return { parts, lens, halos, src: [0, y - 0.55, 0], half: 0.1, reach: d + 0.7, wide: R * 2 };
  }
  if (kind === "slab") { // losa de luz enrasada: bastidor, junta de sombra, tres paños de vidrio opal y tornillos
    const L = o.L ?? 4, w = o.w ?? 1.2, y = -0.012 - d; B("dark", L + 0.05, 0.012, w + 0.05, 0, y + 0.004, 0);
    for (const s of [-1, 1]) { B("steel", L + 0.12, 0.05, 0.05, 0, y - 0.018, s * (w / 2 + 0.02), undefined, 0.01); B("steel", 0.05, 0.05, w + 0.09, s * (L / 2 + 0.035), y - 0.018, 0, undefined, 0.01); }
    const n = Math.max(2, Math.round(L / 1.35)), q = L / n; for (const i of range(n)) plate(-L / 2 + q * (i + 0.5), y - 0.012, 0, q - 0.05, w - 0.05, 0.95, 0.68); for (const i of range(n - 1)) B("dark", 0.03, 0.026, w, -L / 2 + q * (i + 1), y - 0.012, 0);
    if (!low) for (const a of [-1, 1]) for (const b of [-1, 1]) C("dark", 0.014, 0.012, a * (L / 2 + 0.035), y - 0.046, b * (w / 2 + 0.02), undefined, 6);
    row(L, y - 0.05, 0.95, 0.35, 1.4); return { parts, lens, halos, src: [0, y - 0.05, 0], half: L / 2, reach: d + 0.06, wide: w + 0.1 };
  }
  if (kind === "bar") { // perfil lineal doble: cuerpo de aluminio, difusor abajo, luz indirecta arriba, travesaños y varillas
    const L = o.L ?? 3.6, y = -d, body = o.body ?? "dark", zs = low ? [0] : [-0.17, 0.17]; hang(-L * 0.34, 0); hang(L * 0.34, 0); feed(0, 0.03);
    for (const z of zs) { B(body, L, 0.085, 0.075, 0, y - 0.045, z, undefined, 0.012); B("steel", L + 0.01, 0.012, 0.09, 0, y - 0.008, z); plate(0, y - 0.0895, z, L - 0.05, 0.05, 1.25, 0.9); if (d > 0.15) plate(0, y + 0.002, z, L - 0.3, 0.05, 0.7, 0.4, [Math.PI, 0, 0]); for (const e of [-1, 1]) B("steel", 0.02, 0.1, 0.09, e * (L / 2 + 0.008), y - 0.045, z, undefined, 0.006); if (!low) for (const x of [-L / 6, L / 6]) B("steel", 0.05, 0.095, 0.083, x, y - 0.045, z); }
    if (!low) for (const x of [-L * 0.34, 0, L * 0.34]) B("steel", 0.05, 0.03, 0.4, x, y - 0.02, 0);
    row(L, y - 0.12, 0.6, 0.5); return { parts, lens, halos, src: [0, y - 0.09, 0], half: L / 2, reach: d + 0.1, wide: low ? 0.1 : 0.45 };
  }
  if (kind === "pendant") { // lámpara de biblioteca: barra de hierro, tres pantallas esmaltadas con ampolla y remate
    const L = o.L ?? 2.6, y = -d, xs = L < 1.6 ? [0] : [-L * 0.36, 0, L * 0.36]; if (xs.length > 1) { B("wood", L * 0.62, 0.04, 0.16, 0, -0.02, 0, undefined, 0.008); hang(-L * 0.24, 0, "dark", true); hang(L * 0.24, 0, "dark", true); B("dark", L, 0.035, 0.035, 0, y - 0.018, 0); for (const e of [-1, 1]) C("yellow", 0.026, 0.05, e * (L / 2 + 0.02), y - 0.018, 0, Z90, 8); } else { hang(0, 0, "dark", true); feed(0.05, 0); }
    for (const x of xs) { C("dark", 0.012, 0.16, x, y - 0.1, 0, undefined, 6); C("yellow", 0.032, 0.07, x, y - 0.2, 0, undefined, 8); C(o.body ?? "olive", 0.23, 0.17, x, y - 0.3, 0, undefined, low ? 9 : 14, 0.3, true); T("yellow", 0.23, 0.008, x, y - 0.385, 0, X90); cone(x, y - 0.3, 0, 0.066, 0.226, 0.167, 0.95, 0.5); dome(x, y - 0.3, 0, 0.05, 0.08, 1.7, 1.4); halos.push({ at: [x, y - 0.38, 0], r: 0.62, e: 0.6 }); }
    return { parts, lens, halos, src: [0, y - 0.36, 0], half: xs.length > 1 ? L * 0.4 : 0.1, reach: d + 0.4, wide: 0.48 };
  }
  if (kind === "grow") { // barra de cultivo: disipador de aletas, tres tiras de diodos, tensores en V y cable
    const L = o.L ?? 2.6, y = -d; for (const s of [-1, 1]) if (d > 0.1) { C("metal", 0.04, 0.03, s * L * 0.34, -0.015, 0); for (const z of [-1, 1]) W("steel", 0.006, [s * L * 0.34, -0.02, 0], [s * L * 0.38, -d, z * 0.3]); } feed(0.15, 0);
    B("metal", L, 0.045, 0.72, 0, y - 0.03, 0, undefined, 0.01); const n = Math.round(L / (low ? 0.5 : 0.17)); for (const i of range(n)) B("dark", 0.014, 0.05, 0.62, -L / 2 + ((i + 0.5) * L) / n, y + 0.015, 0); B("dark", 0.36, 0.09, 0.2, 0, y + 0.05, 0, undefined, 0.012);
    for (const z of [-0.23, 0, 0.23]) { B("white", L - 0.12, 0.012, 0.13, 0, y - 0.058, z); plate(0, y - 0.066, z, L - 0.2, 0.075, z ? 1.15 : 0.75, z ? 0.85 : 0.5, undefined, z ? undefined : 0xe6a8ff); }
    for (const s of [-1, 1]) B("metal", L + 0.02, 0.075, 0.018, 0, y - 0.045, s * 0.36, undefined, 0.005);
    row(L, y - 0.1, 0.8, 0.45); return { parts, lens, halos, src: [0, y - 0.07, 0], half: L / 2, reach: d + 0.08, wide: 0.74 };
  }
  if (kind === "laylight") { // claraboya encendida de techo: bastidor de madera y vidrios opalinos entre montantes
    const L = o.L ?? 8, w = o.w ?? 1, y = -d; for (const s of [-1, 1]) { B("wood", L, 0.16, 0.09, 0, y - 0.08, s * (w / 2), undefined, 0.012); B("wood", 0.09, 0.16, w + 0.09, s * (L / 2), y - 0.08, 0, undefined, 0.012); }
    const n = Math.max(2, Math.round(L / (low ? 2.4 : 1.25))), q = L / n; for (const i of range(n)) plate(-L / 2 + q * (i + 0.5), y - 0.07, 0, q - 0.06, w - 0.1, 0.62, 0.36); for (const i of range(n - 1)) B("wood", 0.05, 0.1, w, -L / 2 + q * (i + 1), y - 0.09, 0); if (!low) B("wood", L, 0.07, 0.03, 0, y - 0.1, 0);
    return { parts, lens, halos, src: [0, y - 0.1, 0], half: L / 2, reach: d + 0.17, wide: w + 0.1 };
  }
  if (kind === "flood") { // proyector: carcasa con aletas, bisel, visera, horquilla y rejilla de diodos (mira a +Z)
    const w = o.w ?? 0.6, h = o.h ?? 0.4; B("dark", w, h, 0.13, 0, 0, 0, undefined, 0.02); for (const i of range(low ? 4 : 8)) B("dark", 0.014, h * 0.86, 0.07, -w / 2 + ((i + 0.5) * w) / (low ? 4 : 8), 0, -0.095);
    for (const s of [-1, 1]) { B("steel", w + 0.03, 0.03, 0.03, 0, s * (h / 2), 0.07); B("steel", 0.03, h, 0.03, s * (w / 2), 0, 0.07); B("yellow", 0.025, h * 0.75, 0.05, s * (w / 2 + 0.03), h * 0.2, -0.01); C("steel", 0.03, 0.03, s * (w / 2 + 0.05), 0, 0, Z90, 8); }
    B("yellow", w + 0.08, 0.025, 0.05, 0, h * 0.58, -0.01); B("dark", w, 0.012, 0.16, 0, h / 2 + 0.03, 0.13, [0.25, 0, 0]); plate(0, 0, 0.071, w - 0.05, h - 0.05, 1.25, 0.8, [-Math.PI / 2, 0, 0]); if (!low) { for (const i of range(3)) B("dark", 0.01, h - 0.05, 0.012, -w / 2 + ((i + 1) * w) / 4, 0, 0.074); B("dark", w - 0.05, 0.01, 0.012, 0, 0, 0.074); }
    halos.push({ at: [0, 0, 0.12], r: 0.8, e: 0.6 }); return { parts, lens, halos, src: [0, 0, 0.1], half: w / 2, reach: 0.22, wide: h };
  }
  if (kind === "bulkhead") { // aplique estanco de ojo de buey: base, aro, vidrio prensado, jaula y tubo de acometida
    B("metal", 0.24, 0.3, 0.035, 0, 0, 0.018, undefined, 0.008); C(o.body ?? "dark", 0.125, 0.06, 0, 0, 0.06, X90, 14); T("steel", 0.118, 0.014, 0, 0, 0.092); dome(0, 0, 0.09, 0.105, 0.075, 1.35, 0.85, [-Math.PI / 2, 0, 0]);
    for (const a of low ? [0] : [0, Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a); W("steel", 0.007, [-0.12 * c, -0.12 * s, 0.09], [-0.085 * c, -0.085 * s, 0.17], [0, 0, 0.185], [0.085 * c, 0.085 * s, 0.17], [0.12 * c, 0.12 * s, 0.09]); } if (!low) T("steel", 0.075, 0.006, 0, 0, 0.176);
    const up = o.h ?? 0.9; C("steel", 0.013, up, 0, 0.15 + up / 2, 0.03, undefined, 6); B("dark", 0.1, 0.1, 0.06, 0, 0.15 + up * 0.62, 0.035, undefined, 0.01); for (const y of [0.3, 0.12 + up]) B("steel", 0.07, 0.02, 0.035, 0, y, 0.025);
    if (!low) for (const a of [-1, 1]) for (const b of [-1, 1]) C("steel", 0.01, 0.012, a * 0.1, b * 0.13, 0.038, X90, 6);
    halos.push({ at: [0, 0, 0.16], r: 0.6, e: 0.6 }); return { parts, lens, halos, src: [0, 0, 0.16], half: 0.05, reach: 0.19, wide: 0.3 };
  }
  if (kind === "upright") { // tubo vertical de pared: canal, casquillos, tubo y dos aletas que lo protegen
    const H = o.h ?? 1.2, body = o.body ?? "dark"; B(body, 0.15, H + 0.14, 0.035, 0, 0, 0.018, undefined, 0.008); plate(0, 0, 0.037, 0.12, H, 0.4, 0.22, [-Math.PI / 2, 0, 0]); tube(0, 0, 0.07, H, 0.02, 1.35, Z90);
    for (const s of [-1, 1]) { C("steel", 0.03, 0.05, 0, s * (H / 2 + 0.015), 0.07, undefined, 8); B(body, 0.1, 0.05, 0.1, 0, s * (H / 2 + 0.055), 0.05, undefined, 0.01); B("steel", 0.01, H * 0.96, 0.085, s * 0.066, 0, 0.06); }
    for (const e of [-1, 1]) halos.push({ at: [0, e * H * 0.24, 0.12], r: 0.55, e: 0.5 }); return { parts, lens, halos, src: [0, 0, 0.1], half: 0.05, reach: 0.12, wide: H + 0.2 };
  }
  if (kind === "sconce") { // aplique de latón: placa, brazo curvo, pantalla y ampolla
    C("yellow", 0.075, 0.025, 0, 0, 0.013, X90, 12); W("yellow", 0.012, [0, 0, 0.02], [0, -0.09, 0.1], [0, -0.04, 0.2], [0, 0.05, 0.22]); C("yellow", 0.035, 0.05, 0, 0.07, 0.22, undefined, 8); C(o.body ?? "olive", 0.15, 0.15, 0, 0.17, 0.22, undefined, 12, 0.55, true); T("yellow", 0.15, 0.006, 0, 0.095, 0.22, X90);
    cone(0, 0.17, 0.22, 0.082, 0.147, 0.148, 1, 0.75); dome(0, 0.12, 0.22, 0.042, 0.07, 1.7, 1.4); halos.push({ at: [0, 0.14, 0.24], r: 0.55, e: 0.6 }); return { parts, lens, halos, src: [0, 0.1, 0.22], half: 0.05, reach: 0.38, wide: 0.35 };
  }
  if (kind === "post" || kind === "street") { // farol de peto (o de calle): placa, poste, codo, cabeza con visera y difusor
    const H = o.h ?? 1.7, A = o.w ?? 0.8, st = kind === "street", r = st ? 0.075 : 0.04, body = o.body ?? "dark"; B("steel", st ? 0.4 : 0.2, 0.03, st ? 0.4 : 0.2, 0, 0.015, 0, undefined, 0.006); if (st) C("dark", 0.13, 0.7, 0, 0.36, 0, undefined, 10, 0.8);
    C(body, r, H - 0.2, 0, (H - 0.2) / 2, 0, undefined, st ? 10 : 8, 0.8); W(body, r * 0.72, [0, H - 0.24, 0], [0, H - 0.04, 0.06], [0, H + 0.02, A * 0.4], [0, H, A * 0.8]); if (!low) for (const a of [-1, 1]) for (const b of [-1, 1]) C("steel", 0.014, 0.025, a * (st ? 0.16 : 0.075), 0.04, b * (st ? 0.16 : 0.075), undefined, 6);
    if (st) { B("dark", 0.12, 0.32, 0.03, 0, 1.2, 0.09, undefined, 0.008); T("steel", 0.082, 0.012, 0, 2.6, 0, X90); W("rubber", 0.012, [0.08, H * 0.5, 0.02], [0.1, H * 0.7, 0.05], [0.05, H - 0.2, 0.1]); }
    const hw = st ? 0.34 : 0.22, hl = st ? 0.66 : 0.4; B(body, hw, 0.07, hl, 0, H + 0.005, A, undefined, 0.014, 0.8); B("steel", hw + 0.02, 0.022, hl + 0.02, 0, H - 0.035, A); if (!low) for (const i of range(3)) B("dark", hw * 0.7, 0.03, 0.012, 0, H + 0.05, A - hl * 0.25 + i * hl * 0.25);
    plate(0, H - 0.047, A, hw - 0.04, hl - 0.05, 1.35, 0.95); halos.push({ at: [0, H - 0.1, A], r: st ? 1.1 : 0.75, e: 0.6 }); return { parts, lens, halos, src: [0, H - 0.05, A], half: 0.1, reach: A + hl / 2, wide: hw };
  }
  if (kind === "beacon") { // baliza giratoria: soporte de pared, zócalo, reflector, cúpula y jaula
    const c = o.body === "red" ? 0xff3a22 : 0xff9a1e; B("metal", 0.2, 0.24, 0.03, 0, -0.06, 0.015, undefined, 0.008); B("metal", 0.17, 0.025, 0.24, 0, -0.03, 0.12); for (const s of [-1, 1]) B("metal", 0.014, 0.14, 0.16, s * 0.07, -0.1, 0.09, [0.55, 0, 0]);
    C("dark", 0.095, 0.05, 0, 0.005, 0.14, undefined, 14); C("steel", 0.1, 0.014, 0, 0.034, 0.14, undefined, 14); dome(0, 0.04, 0.14, 0.078, 0.15, 0.85, 0.5, [Math.PI, 0, 0], c, true); C("steel", 0.02, 0.09, 0, 0.09, 0.14, undefined, 6);
    for (const i of range(low ? 2 : 4)) { const a = (i * Math.PI) / (low ? 2 : 4) + 0.4, x = Math.cos(a), z = Math.sin(a); W("steel", 0.006, [x * 0.095, 0.03, 0.14 + z * 0.095], [x * 0.085, 0.16, 0.14 + z * 0.085], [0, 0.215, 0.14], [-x * 0.085, 0.16, 0.14 - z * 0.085], [-x * 0.095, 0.03, 0.14 - z * 0.095]); } T("steel", 0.094, 0.007, 0, 0.1, 0.14, X90);
    W("rubber", 0.009, [0.05, -0.02, 0.05], [0.1, -0.16, 0.03], [0.04, -0.32, 0.02], [0, -0.5, 0.02]); return { parts, lens, halos, src: [0, 0.1, 0.14], half: 0.04, reach: 0.25, wide: 0.6 };
  }
  // Caja de rótulo luminoso: cuerpo, marco, dos escuadras, tubo de acometida y tornillos (la cara la pone lummesh.ts)
  const w = o.w ?? 1.9, h = o.h ?? 0.42, dp = 0.13; B("dark", w, h, dp, 0, 0, dp / 2 + 0.05, undefined, 0.014); for (const s of [-1, 1]) { B("steel", w + 0.05, 0.035, 0.03, 0, s * (h / 2), dp + 0.055, undefined, 0.006); B("steel", 0.035, h, 0.03, s * (w / 2 + 0.007), 0, dp + 0.055, undefined, 0.006); B("metal", 0.05, h * 0.7, 0.05, s * w * 0.32, 0, 0.025); if (!low) for (const q of [-1, 1]) C("dark", 0.012, 0.012, s * (w / 2 + 0.007), q * (h / 2), dp + 0.074, X90, 6); }
  W("rubber", 0.011, [w * 0.36, h / 2, 0.09], [w * 0.4, h / 2 + 0.14, 0.05], [w * 0.36, h / 2 + 0.4, 0.02]); halos.push({ at: [-w * 0.26, 0, dp + 0.1], r: h * 1.25, e: 0.28 }, { at: [w * 0.26, 0, dp + 0.1], r: h * 1.25, e: 0.28 });
  return { parts, lens, halos, src: [0, 0, dp + 0.08], half: w / 2, reach: dp + 0.08, wide: h };
}

/** Qué monta cada tema: techo, pared y rótulo; `k` = brillo general, `power` = luz pintada y `dead`/`flick` = parte fundida o que titubea. */
export interface LumStyle { ceil: LumKind; hall: LumKind; wall: LumKind; body?: PropRole; wallBody?: PropRole; L: number; per: number; drop: number; k: number; power: number; dead: number; flick: number; beacon: "red" | "amber"; tint: number }
export const LUM_STYLE: Record<string, LumStyle> = {
  datacore: { ceil: "louver", hall: "louver", wall: "upright", L: 3, per: 1, drop: 0.95, k: 0.9, power: 30, dead: 0.08, flick: 0.1, beacon: "amber", tint: 0xbfe8ff },
  foundry: { ceil: "bell", hall: "bell", wall: "bulkhead", body: "olive", L: 1, per: 1, drop: 1.5, k: 0.85, power: 36, dead: 0.14, flick: 0.1, beacon: "amber", tint: 0xffc890 },
  labyrinth: { ceil: "slab", hall: "slab", wall: "upright", wallBody: "steel", L: 4, per: 1, drop: 0, k: 0.8, power: 20, dead: 0.05, flick: 0.05, beacon: "red", tint: 0xf4f6ff },
  arena: { ceil: "flood", hall: "post", wall: "bulkhead", L: 1, per: 1, drop: 0, k: 1, power: 18, dead: 0.08, flick: 0.06, beacon: "red", tint: 0xffe3b0 },
  biolab: { ceil: "cage", hall: "cage", wall: "bulkhead", wallBody: "olive", L: 2.6, per: 1, drop: 0.6, k: 0.9, power: 28, dead: 0.16, flick: 0.12, beacon: "amber", tint: 0xc8ffc8 },
  archive: { ceil: "pendant", hall: "pendant", wall: "sconce", L: 2.6, per: 1, drop: 1.1, k: 0.95, power: 30, dead: 0.08, flick: 0.06, beacon: "red", tint: 0xffdca6 },
  reactor: { ceil: "cage", hall: "cage", wall: "bulkhead", body: "yellow", wallBody: "yellow", L: 2.8, per: 1, drop: 1.0, k: 0.85, power: 32, dead: 0.12, flick: 0.1, beacon: "amber", tint: 0xffd6a8 },
  skyline: { ceil: "post", hall: "post", wall: "post", L: 1, per: 1, drop: 0, k: 1, power: 15, dead: 0.08, flick: 0.05, beacon: "red", tint: 0xffd49a },
  nexus: { ceil: "post", hall: "post", wall: "post", L: 1, per: 1, drop: 0, k: 1, power: 14, dead: 0, flick: 0.08, beacon: "amber", tint: 0xa8fff0 },
  citadel: { ceil: "bar", hall: "bar", wall: "upright", L: 3.6, per: 1, drop: 1.3, k: 0.95, power: 46, dead: 0.04, flick: 0.04, beacon: "red", tint: 0xffe2dc },
};
export const lumStyle = (theme: string): LumStyle => LUM_STYLE[theme] ?? LUM_STYLE.datacore;

export type LumState = "on" | "flick" | "dead";
/** Luminaria colocada: origen en metros de sala o de mapa, giro en Y y estado. */
export interface Placed { kind: LumKind; opt: LumOpt; x: number; y: number; z: number; yaw: number; mount: "techo" | "pared" | "peto"; state: LumState; phase: number }
export interface Box2 { x: number; z: number; w: number; d: number }

/** Largo de suspensión que cabe: nunca baja de donde un jugador de pie (o de pie sobre lo más alto) puede tocarla. */
export function hangDrop(kind: LumKind, want: number, H: number, top: number, body?: PropRole): number {
  const own = fixture(kind, { drop: 0, low: true, body }).reach, room = H - own - Math.max(3.05, top + 2.05); return Math.max(0, Math.min(want, Math.floor(room * 20) / 20));
}
const stateOf = (st: LumStyle, r: () => number): LumState => { const k = r(); return k < st.dead ? "dead" : k < st.dead + st.flick ? "flick" : "on"; };

export interface RoomLum { H: number; w: number; d: number; /** Altura del peto si no hay techo. */ parapet?: number; /** Lo más alto que se pisa. */ top: number; /** Puertas: lado y ancho. */ doors: readonly (readonly ["n" | "s" | "e" | "w", number])[]; /** Coberturas altas (coordenadas de sala). */ tall: readonly Box2[]; /** Sala que se sella: lleva balizas. */ sealed: boolean; low?: boolean; /** Las del techo de sala (a 5 m o más) en versión sencilla: solo Alta lleva la completa. */ lowCeil?: boolean; /** Pared con contrafuertes: posiciones prohibidas. */ keep?: (t: number, len: number) => boolean }
/** Luminarias de una sala (origen en su centro). Las de techo ocupan las mismas filas que los paneles de antes. */
export function roomLuminaires(theme: string, q: RoomLum, r: () => number): Placed[] {
  const st = lumStyle(theme), out: Placed[] = [], open = q.parapet !== undefined, { w, d, H } = q;
  if (!open) {
    const drop = hangDrop(st.ceil, st.drop, H, q.top, st.body), nx: number[] = [];
    for (let x = -w / 2 + 5; x < w / 2; x += 10) nx.push(x);
    for (let z = -d / 2 + 4; z < d / 2; z += 8) for (const x of nx) {
      const L = st.L, cx = Math.min(w / 2 - L / 2 - 0.4, x); if (q.tall.some((c) => Math.abs(c.x - cx) < (c.w + L) / 2 + 0.1 && Math.abs(c.z - z) < c.d / 2 + 0.5)) continue; // (columnas hasta el techo)
      out.push({ kind: st.ceil, opt: { L, drop, low: q.low || q.lowCeil, body: st.body }, x: cx, y: H, z: theme === "foundry" && Math.abs(z) < 1.1 ? (z < 0 ? -1.3 : 1.3) : z /* (el puente grúa corre por el eje) */, yaw: 0, mount: "techo", state: stateOf(st, r), phase: +(r() * 40).toFixed(2) });
    }
  }
  const sides = [["n", true, 1], ["s", true, -1], ["e", false, 1], ["w", false, -1]] as const;
  for (const [s, alongX, sg] of sides) {
    const len = alongX ? w : d, off = (alongX ? d : w) / 2, door = q.doors.find((x) => x[0] === s), step = q.low ? 13 : open ? 9 : 10.5, n = Math.max(1, Math.round((len - 4) / step)), yaw = s === "n" ? Math.PI : s === "s" ? 0 : s === "e" ? -Math.PI / 2 : Math.PI / 2;
    const at = (t: number): [number, number] => (alongX ? [t, sg * off] : [sg * off, t]), clear = (t: number, half: number, gap: number) => Math.abs(t) + half < len / 2 - 0.4 && !(door && Math.abs(t) < door[1] / 2 + gap + half) && !q.keep?.(t, len) && !q.tall.some((c) => { const [x, z] = at(t); return Math.abs(c.x - x) < c.w / 2 + half + 0.4 && Math.abs(c.z - z) < c.d / 2 + half + 0.4; });
    if (theme === "arena") { for (const i of range(n)) { // ruedo: las gradas vuelan sobre el peto; la regleta va bajo la última, mirando a la arena
      const t = -len / 2 + (len * (i + 0.5)) / n, state = stateOf(st, r), phase = +(r() * 40).toFixed(2), v = sg * (off - 3.7); if (!clear(t, 1.1, 0.8) || Math.abs(t) > len / 2 - 5) continue;
      out.push({ kind: "cage", opt: { L: 2, low: q.low, body: "dark" }, x: alongX ? t : v, y: 3.19, z: alongX ? v : t, yaw: alongX ? 0 : Math.PI / 2, mount: "techo", state, phase });
    } } else for (const i of range(n)) {
      const t = -len / 2 + (len * (i + 0.5)) / n + (r() - 0.5) * 1.2, u = [t, t + 1.6, t - 1.6].find((v) => clear(v, 0.3, 0.9)); const state = stateOf(st, r), phase = +(r() * 40).toFixed(2); if (u === undefined) continue;
      const [x, z] = at(u); out.push(open ? { kind: "post", opt: { low: q.low, h: 1.7, w: 1.05 }, x: alongX ? x : x + sg * 0.5, y: q.parapet!, z: alongX ? z + sg * 0.5 : z, yaw, mount: "peto", state, phase } : { kind: st.wall, opt: { low: q.low, body: st.wallBody }, x, y: Math.min(H - 1.4, 2.75), z, yaw, mount: "pared", state, phase });
    }
    if (door && q.sealed && !open) for (const e of [-1, 1]) { const t = e * (door[1] / 2 + (theme === "citadel" ? 1.5 : 0.95)); /* (las jambas de la ciudadela miden más de un metro) */ if (clear(t, 0.1, 0.1)) { const [x, z] = at(t); out.push({ kind: "beacon", opt: { low: q.low, body: st.beacon === "red" ? "red" : "yellow" }, x, y: 3.35, z, yaw, mount: "pared", state: "on", phase: e > 0 ? 0 : 1.57 }); } }
  }
  return out;
}
/** Hueco para el rótulo luminoso de la sala: junto a una puerta, a la altura de la vista larga. Null si no cabe. */
export function signSpot(q: RoomLum, w = 1.9): { x: number; z: number; yaw: number; side: "n" | "s" | "e" | "w" } | null {
  if (q.parapet !== undefined) return null;
  for (const [s, dw] of q.doors) for (const e of [1, -1]) {
    const alongX = s === "n" || s === "s", sg = s === "n" || s === "e" ? 1 : -1, len = alongX ? q.w : q.d, off = (alongX ? q.d : q.w) / 2, t = e * (dw / 2 + 1.75 + w / 2), x = alongX ? t : sg * off, z = alongX ? sg * off : t;
    if (Math.abs(t) + w / 2 > len / 2 - 0.5 || q.keep?.(t - w / 2, len) || q.keep?.(t, len) || q.keep?.(t + w / 2, len) || q.tall.some((c) => Math.abs(c.x - x) < c.w / 2 + 1.4 && Math.abs(c.z - z) < c.d / 2 + 1.4)) continue;
    return { x, z, yaw: s === "n" ? Math.PI : s === "s" ? 0 : s === "e" ? -Math.PI / 2 : Math.PI / 2, side: s };
  }
  return null;
}
export interface HallPiece { u: number; v: number; y: number; lu: number; lv: number; h: number }
/** Luminarias de un tramo de pasillo en ejes u (largo) y v (través, desde el eje): cada ~6 m, apartadas de columnas, muros y dinteles. */
export function legLuminaires(theme: string, q: { u0: number; u1: number; W: number; H: number; parapet?: number; pieces: readonly HallPiece[]; mc: number; m: number; W2: number; low?: boolean }, r: () => number): (Omit<Placed, "x" | "z"> & { u: number; v: number; side?: 1 | -1 })[] {
  const st = lumStyle(theme), len = q.u1 - q.u0, open = q.parapet !== undefined, out: ReturnType<typeof legLuminaires> = []; if (len < 2.2) return out;
  const n = Math.max(1, Math.round(len / (open ? 8 : q.low ? 8 : 6))), half = (u: number) => (q.m > 0 && Math.abs(u - q.mc) < q.m / 2 - 0.6 ? q.W2 : q.W) / 2;
  if (open) { range(n).forEach((i) => { const side = i % 2 ? 1 : -1, u = q.u0 + (len * (i + 0.5)) / n; if (q.m > 0 && Math.abs(Math.abs(u - q.mc) - q.m / 2) < 1) return; out.push({ kind: "post", opt: { low: q.low, h: 1.7, w: 1.05 }, u, v: side * (half(u) + 0.5), side, y: q.parapet!, yaw: 0, mount: "peto", state: stateOf(st, r), phase: +(r() * 40).toFixed(2) }); }); return out; }
  const L = Math.min(st.hall === "pendant" || st.hall === "bell" ? 1 : 2.2, st.L, len * 0.6), top = Math.max(0, ...q.pieces.filter((p) => p.h > 0 && p.y + p.h < 2).map((p) => p.y + p.h)), drop = hangDrop(st.hall, st.drop * 0.6, q.H, top, st.body), F = fixture(st.hall, { L, drop, low: true, body: st.body }), y0 = q.H - F.reach - 0.1;
  const hit = (u: number, v: number) => Math.abs(v) + F.wide / 2 > half(u) - 0.25 || q.pieces.some((p) => (p.h <= 0 || p.y + p.h > y0) && Math.abs(u - p.u) < (p.lu + L) / 2 + 0.15 && Math.abs(v - p.v) < (p.lv + F.wide) / 2 + 0.15);
  for (const i of range(n)) {
    const u = q.u0 + (len * (i + 0.5)) / n, side = half(u) * 0.58, vs = !hit(u, 0) ? [0] : !hit(u + 1.4, 0) && u + 1.4 < q.u1 - 0.8 ? null : [side, -side].filter((v) => !hit(u, v));
    for (const v of vs ?? [0]) out.push({ kind: st.hall, opt: { L, drop, low: q.low, body: st.body }, u: vs ? u : u + 1.4, v, y: q.H, yaw: 0, mount: "techo", state: stateOf(st, r), phase: +(r() * 40).toFixed(2) });
  }
  return out;
}

// ---------- Luz pintada ----------
/** Radio del charco en alturas de lámpara: más allá la caída es menor del 3 % y se funde a cero. */
export const POOL_R = 2.3;
/** Alcance de la mancha de pared en distancias a la lámpara: a los lados y hacia abajo. */
export const WALL_T = 2.6, WALL_S = 3.4;
const fade = (k: number) => { const q = Math.max(0, 1 - k ** 4); return q * q; };
/** Iluminancia relativa en el suelo a `rho` alturas de la vertical: una fuente difusa que mira abajo cae con cos⁴ → 1/(1+ρ²)². */
export const floorFall = (rho: number) => fade(Math.min(1, rho / POOL_R)) / (1 + rho * rho) ** 2;
/** En la pared, a `t` distancias de lado y `s` por debajo de la lámpara: s/(1+s²+t²)², normalizado a su máximo (s = 1/√3). */
export const wallFall = (t: number, s: number) => (s <= 0 ? 0 : ((s / (1 + s * s + t * t) ** 2) / 0.32476) * fade(Math.min(1, Math.abs(t) / WALL_T)) * fade(Math.min(1, s / WALL_S)));
/** Refuerzo del charco bajo una lámpara de potencia `P` a `h` metros y con medio largo `a` (la forma alargada reparte la misma luz). */
export const poolAmp = (P: number, h: number, a: number) => Math.min(1.5, P / (h * h) * (h / Math.hypot(h, 1.1 * a)));
export const wallAmp = (P: number, dist: number) => Math.min(1.1, (P * 0.325) / (dist * dist));
/** Medios lados del charco. */
export const poolHalf = (h: number, a: number): [number, number] => [POOL_R * Math.hypot(h, 1.1 * a), POOL_R * h];
/** Titubeo de una lámpara: casi siempre 1; de vez en cuando dos bajones suaves (nunca más de 3 por segundo ni por debajo de 0,5). */
export function flicker(t: number, phase: number, steady: boolean): number {
  if (steady) return 0.85; const c = (t * 0.21 + phase) % 1; if (c > 0.14) return 1; const x = c / 0.14; return 1 - 0.5 * Math.sin(x * Math.PI * 2) ** 2 * (x < 0.5 ? 1 : 0.7);
}
