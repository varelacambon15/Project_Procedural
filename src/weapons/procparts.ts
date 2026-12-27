// Piezas generadas por código para cambios estructurales de silueta: culatas (tubo, esqueleto, maciza) y
// guardamanos (tubo ventilado, caja con raíles) con cañón. Son formas geométricas sencillas, como las reales, y se
// montan en la junta del cajón (armas despiezadas) o en un corte del cuerpo (armas enteras).
// Coordenadas del arma: metros, +X hacia la boca, +Y arriba. `at` es el centro de la junta.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { barrelOf, curveP, prism, safeBevel, screws2, softBox, turned } from "./detail";
import { arcPath, crease, fillet, sweep, type P2 } from "./loft";
import type { Profile } from "./variation";

/** Culatas: tubo, esqueleto, maciza; y (prompt 05-A) plegable de alambre, de madera, de polímero tipo brace y de carabina. */
export type StockKind = "tube" | "skeleton" | "solid" | "folding" | "wood" | "polymer" | "carbine";
export type FrontKind = "tube" | "quad" | "slot";
export interface ProcStock { kind: StockKind; at: [number, number]; h: number; w: number; len: number; drop: number }
export interface ProcFront { kind: FrontKind; at: [number, number]; h: number; w: number; len: number; barrel: number; d: number }

const N = 20;
/** Perfil a partir de una función que da [abajo, arriba] en cada x (o null si no hay pieza). */
function profileFrom(x0: number, x1: number, f: (x: number) => [number, number] | null): Profile {
  const top: (number | null)[] = [], bot: (number | null)[] = [];
  for (let k = 0; k < N; k++) { const x = x0 + ((x1 - x0) * (k + 0.5)) / N; const v = f(x); bot.push(v ? v[0] : null); top.push(v ? v[1] : null); }
  return { x0, x1, top, bot };
}

/** Silueta de la culata: va desde la junta hacia atrás, con caída hacia la cantonera. */
export function stockProfile(s: ProcStock): Profile {
  const [ax, ay] = s.at, x0 = ax - s.len;
  return profileFrom(x0, ax, (x) => {
    const t = (ax - x) / s.len; // 0 en la junta, 1 en la cantonera
    const yc = ay - s.drop * t;
    if (t > 0.94) return [yc - s.h * 0.65, s.kind === "polymer" ? ay + tuboR(s) + 0.002 : yc + s.h * 0.45]; // cantonera
    if (s.kind === "tube") return [yc - s.h * 0.3, yc + s.h * 0.32]; // (culata telescópica con cuerpo, no una varilla)
    if (s.kind === "skeleton") return [yc - s.h * (0.4 + 0.2 * t), yc + s.h * 0.35];
    if (s.kind === "folding") return [yc - s.h * (0.15 + 0.45 * t), yc + s.h * 0.3];
    if (s.kind === "polymer") { const r = tuboR(s); return t < 0.3 ? [ay - r, ay + r] : [ay - r - 0.011 + ((yc - s.h * 0.62 - ay + r + 0.011) * Math.max(0, t - 0.4)) / 0.6, ay + r + 0.006]; }
    if (s.kind === "carbine") return [yc - s.h * (0.5 + 0.35 * t), yc + s.h * (0.42 + 0.12 * Math.min(1, t * 2))];
    if (s.kind === "wood") return [yc - s.h * (0.42 + 0.38 * t), yc + s.h * (0.4 + 0.08 * Math.sin(Math.min(1, t * 1.4) * Math.PI))];
    return [yc - s.h * (0.45 + 0.25 * t), yc + s.h * 0.42];
  });
}
/** Silueta del guardamanos y el cañón que sobresale. */
export function frontProfile(f: ProcFront): Profile {
  const [ax, ay] = f.at, x1 = ax + f.len + f.barrel;
  return profileFrom(ax, Math.max(x1, ax + f.len), (x) => (x <= ax + f.len ? [ay - f.h * 0.48, ay + f.h * 0.48] : f.barrel > 0 ? [ay - f.d / 2, ay + f.d / 2] : null));
}

const box = (w: number, h: number, d: number, x: number, y: number, name = "proc") => softBox(w, h, d, x, y, 0, name);
const rod = (a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 16, name = "procmetal") => {
  const len = a.distanceTo(b), c = Math.min(r * 0.3, 0.0016), m = turned([[-len / 2, 0], [-len / 2, r - c], [c - len / 2, r], [len / 2 - c, r], [len / 2, r - c], [len / 2, 0]], [0, 0, 0], name, Math.max(12, seg), "y");
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return m;
};

/** Pletina de sección rectangular entre dos puntos del plano XY (alto `t`, ancho `w`). */
const bar = (a: THREE.Vector3, b: THREE.Vector3, t: number, w: number) => {
  const len = a.distanceTo(b); const m = softBox(len + t * 0.6, t, w, 0, 0, 0, "procmetal", 0.4);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); return m;
};
/** Radio del tubo de la culata de polímero. */
const tuboR = (s: ProcStock) => Math.min(0.0145, Math.max(0.0115, s.h * 0.2));
/**
 * Detalle de una culata maciza (27/12): sin él era un bloque liso, y es lo que más ocupa en pantalla. Carrillera atornillada en los
 * costados con su lomo estriado, abrazadera de acero en la junta, estrías bajo ella y enganche de correa. `top` y `bot` dan el borde a
 * lo largo (0 = junta, 1 = cantonera); `z`, medio grueso. Todo asoma como mucho 2 mm.
 */
function detallaCulata(g: THREE.Group, s: ProcStock, z: number, top: (t: number) => number, bot: (t: number) => number, o: { car: [number, number]; alto: number; est?: [number, number]; lisa?: boolean; aro: number; qd: number }) {
  const X = (t: number) => s.at[0] - s.len * t, [a, b] = o.car, lados = (f: P2[], h: number, m: string, c = 0.0006) => { for (const q of [-1, 1]) g.add(prism(f, q > 0 ? z - 0.001 : -z - h, q > 0 ? z + h : -z + 0.001, m, c)); };
  const m = 0.0075, k = 0.005, u = (t: number) => top(t) - m, v = (t: number) => top(t) - m - (top(t) - bot(t)) * o.alto;
  lados([[X(a) - k, u(a)], [X((a + b) / 2), u((a + b) / 2)], [X(b) + k, u(b)], [X(b), u(b) - k], [X(b), v(b) + k], [X(b) + k, v(b)], [X((a + b) / 2), v((a + b) / 2)], [X(a) - k * 2.4, v(a)], [X(a), v(a) + k * 1.6], [X(a), u(a) - k]], 0.0018, "procpad", 0.0009);
  for (const t of [a + (b - a) * 0.12, b - (b - a) * 0.1]) screws2(g, X(t), (u(t) + v(t)) / 2, z + 0.0014, 0.0026);
  // Lomo estriado: nervios cruzados que siguen la línea de arriba
  const n = Math.max(5, Math.round((s.len * (b - a)) / 0.0068)), an = Math.max(0.005, z - 0.0085);
  if (!o.lisa) for (let i = 0; i < n; i++) { const t = a + ((b - a) * (i + 0.5)) / n, y = top(t), r = box(0.0032, 0.0022, an * 2, X(t), y - 0.0004, "procpad"); r.rotation.z = Math.atan2(top(t - 0.02) - top(t + 0.02), s.len * 0.04); g.add(r); }
  // Abrazadera de la junta con su tornillo
  if (o.aro) { const x0 = X(o.aro), x1 = x0 - 0.011, y1 = top(o.aro) + 0.0013, y0 = bot(o.aro) - 0.0013, e = 0.004; g.add(prism([[x0, y0], [x0, y1], [x1, y1 + (top(o.aro + 0.011 / s.len) - top(o.aro))], [x1, y0 + (bot(o.aro + 0.011 / s.len) - bot(o.aro))]], -z - 0.0014, z + 0.0014, "procmetal", Math.min(e, 0.003))); screws2(g, (x0 + x1) / 2, (y0 + y1) / 2 + 0.004, z + 0.0012, 0.0022); }
  if (o.est) for (let i = 0; i < 6; i++) { const t = o.est[0] + ((o.est[1] - o.est[0]) * i) / 5, y1 = v(t) - 0.0045, y0 = bot(t) + 0.009; if (y1 - y0 > 0.005) lados([[X(t) - 0.0011, y0], [X(t) + 0.0011, y0], [X(t) + 0.0041, y1], [X(t) + 0.0019, y1]], 0.0009, "procpad", 0.0003); }
  // Enganche rápido de la correa: casquillo hundido
  if (o.qd) for (const q of [-1, 1]) { const y = top(o.qd) - (top(o.qd) - bot(o.qd)) * 0.72, c = turned([[-0.001, 0.0062], [0.0008, 0.0062], [0.0014, 0.0055], [0.0014, 0.0042], [-0.0004, 0.0038], [-0.0004, 0]], [0, 0, 0], "procmetal", 14, "x"); c.rotation.y = q > 0 ? -Math.PI / 2 : Math.PI / 2; c.position.set(X(o.qd), y, q * z); g.add(c); }
}
/** Culata por código (coordenadas del arma). */
export function buildStock(s: ProcStock): THREE.Group {
  const g = new THREE.Group(); const [ax, ay] = s.at; const bx = ax - s.len, by = ay - s.drop;
  // Cantonera de goma: dorso en curva y ranuras horizontales
  { const poli = s.kind === "polymer", yt = poli ? ay + tuboR(s) + 0.002 : by + s.h * 0.45, h = yt - (by - s.h * 0.65), cy = yt - h / 2, n = Math.max(5, Math.round(h / 0.009)), back: P2[] = [];
    for (let i = 0; i <= n * 2; i++) { const t = i / (n * 2); back.push([bx - 0.003 * Math.sin(t * Math.PI) + (i % 2 ? 0.0016 : 0), cy + h / 2 - h * t]); }
    g.add(prism([[bx + 0.014, cy - h / 2], [bx + 0.014, cy + h / 2], ...back], -s.w * 0.525, s.w * 0.525, "procpad", 0.003)); }
  if (s.kind === "tube") {
    // Culata telescópica con cuerpo: tubo grueso, carrillera, tope de ajuste y cantonera ancha (antes una varilla fina)
    const rr = Math.max(0.011, s.h * 0.3);
    g.add(rod(new THREE.Vector3(ax, ay + s.h * 0.08, 0), new THREE.Vector3(bx + 0.012, by + s.h * 0.08, 0), rr, 12));
    g.add(box(0.034, s.h * 0.72, s.w * 0.92, ax - 0.017, ay, "procmetal"));
    g.add(box(s.len * 0.42, s.h * 0.22, s.w * 0.72, ax - s.len * 0.26, ay + s.h * 0.34, "procpad")); // carrillera
    g.add(box(0.012, s.h * 0.34, s.w * 0.8, ax - s.len * 0.62, by + s.h * 0.42, "procmetal")); // tope de ajuste
  } else if (s.kind === "skeleton") {
    // Esqueleto: marco de pletina (barra superior, inferior y travesaño), una sola pieza ancha como las reales
    // (las varillas finas a cada lado se leían como alambre en armas largas)
    const th = Math.max(0.011, s.h * 0.24), wd = Math.max(0.012, s.w * 0.55);
    const top = bar(new THREE.Vector3(ax, ay + s.h * 0.3, 0), new THREE.Vector3(bx + 0.01, by + s.h * 0.3, 0), th, wd);
    const lo = bar(new THREE.Vector3(ax, ay - s.h * 0.35, 0), new THREE.Vector3(bx + 0.01, by - s.h * 0.55, 0), th, wd);
    const mid = bar(new THREE.Vector3(ax - s.len * 0.45, ay - s.drop * 0.45 + s.h * 0.3, 0), new THREE.Vector3(ax - s.len * 0.62, ay - s.drop * 0.62 - s.h * 0.42, 0), th * 0.85, wd * 0.9);
    g.add(top, lo, mid);
    g.add(box(0.02, s.h * 0.8, s.w * 0.8, ax - 0.01, ay - s.h * 0.02, "procmetal"));
  } else if (s.kind === "folding") {
    // Plegable de alambre: varilla superior, diagonal desde abajo de la junta y bisagra
    const rr = Math.max(0.0048, s.h * 0.13);
    for (const z of [-1, 1]) {
      const zz = z * s.w * 0.3;
      g.add(rod(new THREE.Vector3(ax, ay + s.h * 0.25, zz), new THREE.Vector3(bx + 0.006, by + s.h * 0.25, zz), rr, 6));
      g.add(rod(new THREE.Vector3(ax, ay - s.h * 0.15, zz), new THREE.Vector3(bx + 0.006, by - s.h * 0.55, zz), rr, 6));
    }
    // Cantonera de chapa curvada (más visible que la almohadilla sola)
    g.add(box(0.006, s.h * 1.15, s.w * 0.95, bx + 0.003, by - s.h * 0.15, "procmetal"));
    g.add(box(0.012, s.h * 0.6, s.w * 0.8, ax - 0.006, ay + s.h * 0.05, "procmetal"));
    g.add(rod(new THREE.Vector3(ax - 0.012, ay - s.h * 0.15, -s.w * 0.44), new THREE.Vector3(ax - 0.012, ay - s.h * 0.15, s.w * 0.44), 0.0048, 14));
  } else if (s.kind === "wood" || s.kind === "polymer" || s.kind === "carbine") {
    // Maciza de madera (lomo recto y quilla), brace de polímero (fina, con ranura de correa) o de carabina (con carrillera)
    const sh = new THREE.Shape(), k = s.kind;
    const topY = (t: number) => ay - s.drop * t + s.h * (k === "carbine" ? 0.42 + 0.12 * Math.min(1, t * 2) : k === "polymer" ? 0.3 : 0.4);
    // (el brace de polímero se estrecha hacia la cantonera y lleva una ranura grande para la correa del antebrazo)
    // (la de carabina: muñeca estrecha junto a la junta y talón que baja hacia la cantonera)
    const botY = (t: number) => ay - s.drop * t - s.h * (k === "carbine" ? (t < 0.3 ? 0.32 : 0.32 + 0.75 * (t - 0.3)) : k === "polymer" ? 0.3 + 0.12 * t : 0.4 + 0.4 * t);
    // La de polímero corre sobre un tubo recto que sigue el eje del arma (22/12): vaina, tirante en diagonal hasta el talón y
    // hueco en triángulo. Antes el tubo caía torcido y el cuerpo, fino, quedaba colgando por debajo.
    const rt = tuboR(s), t0 = k === "polymer" ? 0.3 : 0;
    if (k === "carbine" || k === "wood") {
      // Carabina y madera con forma: lomo con leve carrillera, talón redondeado, panza curva hasta la muñeca estrecha y un
      // vaciado ovalado detrás (antes la madera larga salía como una tabla plana de bordes rectos: auditoría 22a)
      const X = (t: number) => ax - s.len * t;
      sh.moveTo(ax, topY(0));
      sh.quadraticCurveTo(X(0.45), topY(0.45) + s.h * 0.06, X(0.93), topY(0.93));
      sh.quadraticCurveTo(X(1), topY(1), X(1), topY(1) - s.h * 0.12);
      sh.lineTo(X(1), botY(1) + s.h * 0.1);
      sh.quadraticCurveTo(X(1), botY(1), X(0.92), botY(0.95));
      sh.quadraticCurveTo(X(0.55), botY(0.55) + s.h * 0.08, X(0.3), botY(0.3));
      sh.quadraticCurveTo(X(0.12), botY(0.12) + s.h * 0.1, ax, botY(0));
      sh.closePath();
      if (k === "carbine") {
        const hx = X(0.66), hy = (topY(0.66) + botY(0.66)) / 2, hw = s.len * 0.16, hh = (topY(0.66) - botY(0.66)) * 0.2;
        const hole = new THREE.Path(); hole.absellipse(hx, hy, hw, hh, 0, Math.PI * 2, false, 0); sh.holes.push(hole);
      }
    } else {
      const X = (t: number) => ax - s.len * t, yT = ay + rt + 0.004, yB = ay - rt - 0.005, toe = by - s.h * 0.62;
      sh.moveTo(X(t0), yT - 0.002); sh.lineTo(X(0.42), yT); sh.lineTo(X(0.55), yT + 0.004); sh.lineTo(X(0.88), yT + 0.004); sh.lineTo(X(1), yT - 0.002);
      sh.lineTo(X(1), toe); sh.lineTo(X(0.86), toe + 0.002); sh.lineTo(X(0.4), yB - 0.006); sh.lineTo(X(t0), yB); sh.closePath();
    }
    if (k === "polymer") {
      const X = (t: number) => ax - s.len * t, yB = ay - rt - 0.005, toe = by - s.h * 0.62;
      g.add(rod(new THREE.Vector3(ax, ay, 0), new THREE.Vector3(X(0.8), ay, 0), rt, 18));
      for (const t of [0.1, 0.17, 0.24]) g.add(box(0.005, 0.003, 0.007, X(t), ay - rt - 0.0008, "procpad")); // muescas de los puntos de ajuste
      { const a = X(0.5), b = X(0.86), yb = (x: number) => yB - 0.006 + ((toe + 0.008 - yB) * (X(0.4) - x)) / (X(0.4) - X(0.86)), gr = 0.0075; if (yB - 0.004 - (yb(b) + gr) > 0.007) { const sl = new THREE.Path(); sl.moveTo(a, yB - 0.004); sl.lineTo(b, yB - 0.004); sl.lineTo(b, yb(b) + gr); sl.lineTo(a, Math.min(yB - 0.006, yb(a) + gr)); sl.closePath(); sh.holes.push(sl); } }
      const pal = box(0.03, 0.0045, s.w * 0.34, X(0.47), yB - 0.0045, "procmetal"); g.add(pal); // palanca de ajuste
      for (const t of [0.6, 0.66, 0.72, 0.78]) for (const z of [-1, 1]) { const rib = box(0.0035, rt * 1.3, 0.0016, X(t), ay + 0.001, "procpad"); rib.position.z = z * s.w * 0.425; g.add(rib); }
    }
    const depth = Math.max(s.w * 0.85, k === "polymer" ? rt * 2 + 0.005 : 0);
    // (canto redondo de verdad, un tercio del grueso: antes era una tabla con el borde achaflanado)
    const mn = k === "wood" ? "Wood" : k === "polymer" ? "proctape" : "proc", body = k === "polymer" ? fillet(curveP(sh), 0.008, 3) : curveP(sh, 9), z = depth / 2;
    const gaps = sh.holes.map((q) => (k === "polymer" ? fillet(curveP(q as THREE.Path), 0.0035, 3) : curveP(q as THREE.Path, 12)));
    g.add(prism(body, -z, z, mn, safeBevel(body, gaps, Math.min(depth * (k === "polymer" ? 0.24 : 0.32), 0.0095)), gaps));
    // Pasadores de la cantonera y anilla de la correa
    screws2(g, ax - s.len * 0.93, ay - (k === "polymer" ? 0.004 : s.drop * 0.93), z, 0.0028);
    { const lx = ax - s.len * (k === "polymer" ? 0.92 : 0.8), ly = k === "polymer" ? by - s.h * 0.62 + 0.001 : (() => { let y = Infinity; for (let q = 0; q < body.length; q++) { const a = body[q], b = body[(q + 1) % body.length]; if ((a[0] - lx) * (b[0] - lx) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + ((b[1] - a[1]) * (lx - a[0])) / (b[0] - a[0])); } return (Number.isFinite(y) ? y : botY(0.8)) + 0.002; })(); /* (medido en la panza curva: la anilla quedaba suelta por debajo) */ g.add(new THREE.Mesh(sweep(arcPath(lx, ly - 0.004, 0.0055, 0, Math.PI * 2, 10), 0.0018, 0.0022, { closed: true }), new THREE.MeshStandardMaterial({ name: "procmetal" }))); }
    if (k === "carbine") detallaCulata(g, s, z, (t) => topY(t) + s.h * 0.05 * Math.sin(Math.min(1, t * 1.6) * Math.PI), (t) => { const x = ax - s.len * t; let y = Infinity; for (let q = 0; q < body.length; q++) { const a = body[q], b = body[(q + 1) % body.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) y = Math.min(y, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])); } return Number.isFinite(y) ? y : botY(t); }, { car: [0.13, 0.5], alto: 0.4, est: [0.1, 0.3], aro: 0.004, qd: 0.88 });
    if (k === "polymer") detallaCulata(g, s, z, (t) => ay + rt + 0.004 + (t > 0.55 && t < 0.88 ? 0.004 : 0), (t) => (t < 0.4 ? ay - rt - 0.007 : ay - rt - 0.011 + ((by - s.h * 0.62 - ay + rt + 0.011) * (t - 0.4)) / 0.46), { car: [0.4, 0.84], alto: 0.42, aro: 0.31, qd: 0.93 });
    // Unión a la junta (adaptador de metal)
    g.add(box(0.016, s.h * 0.55, s.w * 0.7, ax - 0.006, ay - s.h * 0.02, "procmetal"));
  } else {
    // Maciza: perfil extruido (lomo recto, quilla que baja hacia la cantonera)
    // Maciza con agujero para el pulgar y quilla que se estrecha hacia la junta
    const sh = new THREE.Shape();
    sh.moveTo(ax, ay + s.h * 0.4); sh.lineTo(ax - s.len * 0.35, ay - s.drop * 0.35 + s.h * 0.36); sh.lineTo(bx, by + s.h * 0.42); sh.lineTo(bx, by - s.h * 0.7);
    sh.lineTo(ax - s.len * 0.55, ay - s.drop * 0.55 - s.h * 0.4); sh.lineTo(ax - s.len * 0.18, ay - s.h * 0.3); sh.lineTo(ax, ay - s.h * 0.42); sh.closePath();
    const hole = new THREE.Path();
    const ht = Math.min(0.58, Math.max(0.42, 0.1 / s.len + 0.175)); // (el hueco empieza detrás del tubo del amortiguador, que mide 9,3 cm: se veía el tubo por dentro)
    const hx = ax - s.len * ht, hy = ay - s.drop * ht - s.h * 0.02, hw = s.len * 0.16, hh = s.h * 0.22;
    hole.moveTo(hx + hw, hy); hole.quadraticCurveTo(hx + hw, hy + hh, hx, hy + hh); hole.lineTo(hx - hw * 0.6, hy + hh * 0.6); hole.quadraticCurveTo(hx - hw, hy - hh * 0.2, hx, hy - hh * 0.5); hole.closePath();
    sh.holes.push(hole);
    const z = s.w * 0.425;
    const body = fillet(curveP(sh), 0.012, 4), gap = [fillet(curveP(hole, 6), 0.005, 2)];
    g.add(prism(body, -z, z, "proc", safeBevel(body, gap, Math.min(z * 0.6, 0.009)), gap));
    { const L = (p: P2[]) => (t: number) => { for (let i = 1; i < p.length; i++) if (t <= p[i][0]) return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (t - p[i - 1][0])) / (p[i][0] - p[i - 1][0]); return p[p.length - 1][1]; };
      const a = L([[0, ay + s.h * 0.4], [0.35, ay - s.drop * 0.35 + s.h * 0.36], [1, by + s.h * 0.42]]), b = L([[0, ay - s.h * 0.42], [0.18, ay - s.h * 0.3], [0.55, ay - s.drop * 0.55 - s.h * 0.4], [1, by - s.h * 0.7]]);
      detallaCulata(g, s, z, a, b, { car: [0.05, 0.235], alto: 0.5, lisa: true, aro: 0.004, qd: 0.93 }); detallaCulata(g, s, z, a, b, { car: [ht + 0.2, 0.93], alto: 0.36, aro: 0, qd: 0 }); }
    // Chapa de refuerzo con sus tornillos junto a la cantonera y a la junta
    for (const t of [0.95]) screws2(g, ax - s.len * t, ay - s.drop * t + s.h * 0.08, z, 0.003);
  }
  return g;
}

/**
 * Culata de hombro que se engancha al lomo del mango (como las de Mauser o Luger): la culata y una zapata de acero que copia el lomo real,
 * con su gancho por arriba y dos tornillos. `lomo` es el contorno del mango. Sin ella quedaba separada (carabina) o tocando por una esquina.
 */
export function buildHeelStock(s: ProcStock, lomo: P2[]): THREE.Group {
  const g = buildStock(s), [ax, ay] = s.at;
  const atras = (y: number) => { let x = Infinity; for (let i = 0; i < lomo.length; i++) { const a = lomo[i], b = lomo[(i + 1) % lomo.length]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) x = Math.min(x, a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])); } return x; };
  const y0 = Math.max(ay - s.h * (s.kind === "wood" ? 0.38 : 0.3), Math.min(...lomo.map((p) => p[1])) + 0.004), y1 = ay + s.h * 0.4, n = 8, cara: P2[] = [];
  for (let i = 0; i <= n; i++) { const y = y0 + ((y1 + 0.006 - y0) * i) / n, x = atras(y); if (Number.isFinite(x)) cara.push([x + 0.006, y]); }
  if (cara.length < 3) return g;
  const xs = ax - 0.012, ult = cara[cara.length - 1], poli = fillet([[xs, y0 + 0.0015], ...cara, [Math.min(ult[0] - 0.007, ax + 0.004), ult[1]], [xs, y1 - 0.003]], 0.0012, 2), z = s.w * 0.37;
  g.add(prism(poli, -z, z, "procmetal", 0.0016));
  const xm = (xs + cara[n >> 1][0]) / 2; for (const t of [0.24, 0.72]) screws2(g, xm + (atras(y0 + (y1 - y0) * t) - atras(ay)) * 0.5, y0 + (y1 - y0) * t, z, 0.0026);
  return g;
}

/** Guardamanos y cañón por código. Devuelve también la boca (punta del cañón). */
export function buildFront(f: ProcFront): { group: THREE.Group; barrel: THREE.Group; muzzle: THREE.Vector3 } {
  const g = new THREE.Group(); const [ax, ay] = f.at;
  if (f.kind === "quad") {
    g.add(box(f.len, f.h * 0.86, f.w * 0.9, ax + f.len / 2, ay));
    // Raíles en los cuatro lados (arriba, abajo y laterales), con sus dientes
    for (let x = ax + 0.006; x < ax + f.len - 0.006; x += 0.011) {
      g.add(box(0.005, 0.005, f.w * 0.5, x, ay + f.h * 0.46, "rail"), box(0.005, 0.005, f.w * 0.5, x, ay - f.h * 0.46, "rail"));
    }
    for (const z of [-1, 1]) { const side = box(f.len * 0.9, f.h * 0.3, 0.004, ax + f.len / 2, ay, "rail"); side.position.z = z * f.w * 0.47; g.add(side); }
  } else if (f.kind === "slot") {
    // Guardamanos moderno de ranuras (tipo M-LOK): sección octogonal, raíl superior continuo y ranuras alargadas
    const R = f.h * 0.47, cc = Math.min(0.003, R * 0.2), body = turned([[0, 0], [0, R - cc], [cc, R], [f.len - cc, R], [f.len, R - cc], [f.len, 0]], [0, 0, 0], "proc", 24);
    body.position.set(ax, ay, 0); body.scale.set(1, 1, Math.min(1, f.w / f.h)); g.add(body);
    for (let x = ax + 0.005; x < ax + f.len - 0.004; x += 0.01) g.add(box(0.005, 0.005, f.w * 0.45, x, ay + f.h * 0.47, "rail"));
    for (let x = ax + f.len * 0.1; x < ax + f.len * 0.88; x += Math.max(0.026, f.len * 0.2)) for (const z of [-1, 1]) {
      const v = box(Math.min(0.02, f.len * 0.13), f.h * 0.12, 0.003, x + 0.01, ay - f.h * 0.05, "vent"); v.position.z = z * f.w * 0.45; g.add(v);
    }
    g.add(box(0.008, f.h * 0.7, f.w * 0.7, ax + f.len - 0.004, ay, "cap"));
  } else {
    // Guardamanos tubular con cuerpo: camisa gruesa y dos abrazaderas que lo unen al cajón y a la boca. Antes era un
    // tubo de 20-30 mm que parecía flotar bajo el cañón (auditoría 22a).
    const R = f.h * 0.5, st: P2[] = [[0, 0], [0, R - 0.002], [0.002, R]]; // (camisa con aros torneados)
    for (const t of [0.09, 0.93]) st.push([f.len * t, R], [f.len * t + 0.0012, R - 0.0014], [f.len * t + 0.0034, R - 0.0014], [f.len * t + 0.0046, R]);
    g.add(turned([...st, [f.len - 0.002, R], [f.len, R - 0.002], [f.len, 0]], [ax, ay, 0], "proc", 24));
    g.add(box(0.014, f.h * 1.08, f.h * 1.08, ax + 0.007, ay, "procmetal"));
    for (let x = ax + f.len * 0.12; x < ax + f.len * 0.9; x += f.len * 0.14) for (const z of [-1, 1]) {
      const v = box(f.len * 0.08, f.h * 0.22, 0.004, x, ay + f.h * 0.08, "vent"); v.position.z = z * f.h * 0.5; g.add(v);
    }
    g.add(box(0.012, f.h * 1.02, f.h * 1.02, ax + f.len - 0.006, ay, "cap"));
  }
  const barrel = new THREE.Group();
  if (f.barrel <= 0) return { group: g, barrel, muzzle: new THREE.Vector3(ax + f.len, ay, 0) };
  const bl = f.barrel + 0.02;
  barrel.add(barrelOf(ax + f.len - 0.02, ax + f.len - 0.02 + bl, ay, 0, f.d / 2, f.d * 0.29, "barrel", 20));
  return { group: g, barrel, muzzle: new THREE.Vector3(ax + f.len + f.barrel, ay, 0) };
}

/** Recorta una geometría (no indexada) por un plano x = c, quedándose con la parte `keep` ("below" = x < c). */
export function clipX(geo: THREE.BufferGeometry, c: number, keep: "below" | "above"): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position.array as ArrayLike<number>;
  const col = g.attributes.color?.array as ArrayLike<number> | undefined;
  const outP: number[] = [], outC: number[] = [];
  const inside = (x: number) => (keep === "below" ? x <= c : x >= c);
  const groups = g.groups.length ? g.groups : [{ start: 0, count: p.length / 3, materialIndex: 0 }];
  const ng = new THREE.BufferGeometry();
  for (const gr of groups) {
    const start = outP.length / 3;
    for (let v = gr.start; v < gr.start + gr.count; v += 3) {
      const P = [0, 1, 2].map((k) => [p[(v + k) * 3], p[(v + k) * 3 + 1], p[(v + k) * 3 + 2]]);
      const Cc = [0, 1, 2].map((k) => (col ? [col[(v + k) * 3], col[(v + k) * 3 + 1], col[(v + k) * 3 + 2]] : [1, 1, 1]));
      const ins = P.map((q) => inside(q[0]));
      const n = ins.filter(Boolean).length;
      if (n === 3) { for (let k = 0; k < 3; k++) { outP.push(...P[k]); outC.push(...Cc[k]); } continue; }
      if (n === 0) continue;
      // Polígono recortado (Sutherland–Hodgman con un plano) y abanico de triángulos
      const poly: number[][] = [], pc: number[][] = [];
      for (let k = 0; k < 3; k++) {
        const a = P[k], b = P[(k + 1) % 3], ia = ins[k], ib = ins[(k + 1) % 3];
        if (ia) { poly.push(a); pc.push(Cc[k]); }
        if (ia !== ib) { const t = (c - a[0]) / (b[0] - a[0]); poly.push([c, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); pc.push(Cc[k].map((x, i) => x + (Cc[(k + 1) % 3][i] - x) * t)); }
      }
      for (let k = 1; k + 1 < poly.length; k++) for (const i of [0, k, k + 1]) { outP.push(...poly[i]); outC.push(...pc[i]); }
    }
    if (g.groups.length) ng.addGroup(start, outP.length / 3 - start, gr.materialIndex);
  }
  ng.setAttribute("position", new THREE.Float32BufferAttribute(outP, 3));
  if (col) ng.setAttribute("color", new THREE.Float32BufferAttribute(outC, 3));
  if (g.attributes.uv) ng.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((outP.length / 3) * 2).fill(0.5), 2)); // (UV neutra: sin ella el acabado gastaba la pieza entera)
  crease(ng); ng.computeBoundingBox(); ng.computeBoundingSphere();
  return ng;
}

/** Recorta un perfil (silueta) por x = c. */
export function clipProfile(p: Profile, c: number, keep: "below" | "above"): Profile {
  const n = p.top.length, out = { ...p, top: [...p.top], bot: [...p.bot] };
  for (let k = 0; k < n; k++) { const x = p.x0 + ((p.x1 - p.x0) * (k + 0.5)) / n; if (keep === "below" ? x > c : x < c) { out.top[k] = null; out.bot[k] = null; } }
  return out;
}

// ---------- Biblioteca de añadidos por era (realistas o sci-fi), también usada por los kits de modernización ----------
/** Cubierta angulosa segmentada sobre el guardamanos (sci-fi). `y` centro, `h` alto, `w` ancho. */
export function buildCover(x0: number, x1: number, y: number, h: number, w: number): THREE.Group {
  // Guardamanos moderno de ranuras (en vez de la carcasa angulosa sci-fi): caja de cantos suaves, frente achaflanado,
  // fila de ranuras alargadas a cada lado y raíl corto arriba
  const g = new THREE.Group(); const L = x1 - x0;
  const sh = new THREE.Shape();
  sh.moveTo(0, -h / 2); sh.lineTo(L * 0.96, -h / 2); sh.lineTo(L, -h * 0.3); sh.lineTo(L, h * 0.38); sh.lineTo(L * 0.97, h / 2); sh.lineTo(0, h / 2); sh.closePath();
  g.add(prism(fillet(curveP(sh).map(([a, b]) => [a + x0, b + y] as P2), 0.006, 3), -w / 2, w / 2, "proc", Math.min(w * 0.26, 0.007)));
  for (let x = x0 + L * 0.12; x < x1 - L * 0.12; x += Math.max(0.022, L * 0.16)) for (const z of [-1, 1]) {
    const sl = box(Math.min(0.016, L * 0.1), h * 0.22, 0.004, x, y - h * 0.05, "procpad"); sl.position.z = z * (w / 2 - 0.0012); g.add(sl);
  }
  for (let x = x0 + L * 0.2; x < x0 + L * 0.55; x += 0.008) g.add(box(0.004, 0.003, w * 0.5, x, y + h / 2 + 0.002, "procmetal"));
  return g;
}
/** Cargador moderno de polímero (antes "celda de energía"): ligera curva, ventana testigo, base con labio y adaptador. */
export function buildCell(at: [number, number], h: number, w: number): THREE.Group {
  const g = new THREE.Group(); const [x, y] = at;
  const sh = new THREE.Shape();
  sh.moveTo(-0.019, 0); sh.lineTo(0.019, 0); sh.lineTo(0.024, -h * 0.9); sh.lineTo(0.022, -h); sh.lineTo(-0.014, -h); sh.lineTo(-0.017, -h * 0.9); sh.closePath();
  g.add(prism(fillet(curveP(sh).map(([a, b]) => [a + x, b + y - 0.006] as P2), 0.003, 2), -w * 0.425, w * 0.425, "proctape", 0.0024));
  g.add(box(0.046, 0.007, w * 1.05, x + 0.003, y - h - 0.006, "procpad")); // base con labio
  for (const z of [-1, 1]) { const win = box(0.006, h * 0.45, 0.001, x - 0.008, y - h * 0.4, "procpad"); win.position.z = z * (w * 0.425 + 0.0006); g.add(win); }
  for (let k = 0.2; k < 0.85; k += 0.15) for (const z of [-1, 1]) { const rib = box(0.03, 0.0025, 0.001, x + 0.004, y - h * k, "procpad"); rib.position.z = z * (w * 0.425 + 0.0006); g.add(rib); }
  return g;
}
/** Tramo de raíl lateral con sus dientes (antes "pantalla"): pieza moderna atornillada al costado del cajón. */
export function buildDisplay(at: [number, number], side: number): THREE.Group {
  const g = new THREE.Group();
  const base = box(0.034, 0.012, 0.004, at[0], at[1], "procmetal"); base.position.z = side; g.add(base);
  for (let x = at[0] - 0.014; x <= at[0] + 0.014; x += 0.007) { const tooth = box(0.0035, 0.012, 0.003, x, at[1], "procmetal"); tooth.position.z = side + Math.sign(side) * 0.003; g.add(tooth); }
  return g;
}
/** Adaptador visible (brida con tornillos) donde un kit se une a la base. */
export function buildAdapter(x: number, y: number, w: number): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.016, 0.01, w * 1.1, x, y, "procmetal"));
  for (const z of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.003, 6), new THREE.MeshStandardMaterial({ name: "procpad" })); b.rotation.x = Math.PI / 2; b.position.set(x, y, z * (w * 0.55 + 0.001)); g.add(b); }
  return g;
}
/**
 * Cinta enrollada (rústica): una sola tira en espiral, ceñida a la sección real de la pieza y con las vueltas solapadas. Antes era
 * una caja del alto y el ancho máximos, y sobre una culata de alambre o de marco parecía una almohada atada. `obj` = lo que se
 * venda (culata, guardamanos…); `libre(x0, x1, y0, y1)` = si no hay ahí una mira o un accesorio. Con hueco en medio se venda solo el
 * tubo; si no hay un tramo parejo de grosor razonable, no hay cinta (null).
 */
export function buildTape(obj: THREE.Object3D[], x: number, len: number, h: number, libre: (x0: number, x1: number, y0: number, y1: number) => boolean): THREE.Group | null {
  const paso = 0.0095, L = Math.min(Math.max(len, 0.04), 0.068), n = Math.max(3, Math.round(L / paso)) * 2, T: number[] = [], v = new THREE.Vector3();
  for (const o of obj) o.traverse((c) => {
    const m = c as THREE.Mesh; if (!m.isMesh || !m.visible) return; const a = m.geometry.attributes.position, ix = m.geometry.index, N = ix ? ix.count : a.count;
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); T.push(v.x, v.y, v.z); }
  });
  // Tramos macizos del corte por x = c: [abajo, arriba, puntos (y, z)]
  type Tramo = [number, number, P2[]]; const memo = new Map<number, Tramo[]>();
  const corte = (c: number): Tramo[] => {
    const k = Math.round(c * 1e5), ya = memo.get(k); if (ya) return ya; const S: Tramo[] = [];
    for (let t = 0; t < T.length; t += 9) {
      if ((T[t] < c && T[t + 3] < c && T[t + 6] < c) || (T[t] > c && T[t + 3] > c && T[t + 6] > c)) continue; const q: P2[] = [];
      for (const [i, j] of [[0, 3], [3, 6], [6, 0]]) { const a = T[t + i] - c, b = T[t + j] - c; if (a * b < 0) { const f = a / (a - b); q.push([T[t + i + 1] + (T[t + j + 1] - T[t + i + 1]) * f, T[t + i + 2] + (T[t + j + 2] - T[t + i + 2]) * f]); } }
      if (q.length === 2) S.push([Math.min(q[0][0], q[1][0]), Math.max(q[0][0], q[1][0]), q]);
    }
    S.sort((a, b) => a[0] - b[0]); const R: Tramo[] = [];
    for (const s of S) { const u = R[R.length - 1]; if (u && s[0] < u[1] + 0.0015) { u[1] = Math.max(u[1], s[1]); u[2].push(...s[2]); } else R.push([s[0], s[1], [...s[2]]]); }
    memo.set(k, R); return R;
  };
  let mejor: { x: number; q: Tramo[]; p: number } | null = null;
  for (const d of [0, 0.015, -0.015, 0.03, -0.03, 0.045, -0.045, 0.06, -0.06]) for (const s0 of corte(x + d)) {
    const q: Tramo[] = [s0]; let mal = 0;
    for (let i = 1; i <= n; i++) {
      const u = q[q.length - 1], w = corte(x + d + (L * i) / n).filter((r) => Math.min(r[1], u[1]) - Math.max(r[0], u[0]) > 0.6 * Math.min(r[1] - r[0], u[1] - u[0])).sort((a, b) => Math.abs(a[1] - a[0] - u[1] + u[0]) - Math.abs(b[1] - b[0] - u[1] + u[0]))[0];
      if (!w) { mal = 9; break; } mal = Math.max(mal, Math.abs(w[1] - u[1]), Math.abs(w[0] - u[0])); q.push(w);
    }
    if (mal > 0.0032) continue; const alto = Math.max(...q.map((r) => r[1] - r[0])), bajo = Math.min(...q.map((r) => r[1] - r[0])); if (bajo < 0.006 || alto > 0.074) continue;
    if (!libre(x + d, x + d + L, Math.min(...q.map((r) => r[0])), Math.max(...q.map((r) => r[1])))) continue;
    const p = Math.abs(d) * 2 + mal * 3 + Math.abs(Math.min(h, 0.06) - alto) * 0.5; if (!mejor || p < mejor.p) mejor = { x: x + d, q, p };
  }
  if (!mejor) return null; const { q, x: X } = mejor, M = 26, A = Array.from({ length: M }, (_, i) => (i / M) * Math.PI * 2), gr = Math.min(0.0014, 0.0004 + Math.min(...q.map((r) => r[1] - r[0])) * 0.03);
  // Envolvente de cada corte (la cinta tensa salta los huecos): radio en cada ángulo, desde el centro
  const R0 = q.map((s) => {
    const cy = (s[0] + s[1]) / 2, zs = s[2].map((p) => p[1]), cz = (Math.min(...zs) + Math.max(...zs)) / 2, P = s[2].map((p) => [p[0] - cy, p[1] - cz] as P2).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const media = (Q: P2[]) => { const H: P2[] = []; for (const p of Q) { while (H.length > 1 && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; }, H = [...media(P), ...media([...P].reverse())];
    const rad = (t: number) => { const dy = Math.cos(t), dz = Math.sin(t); let r = 0; H.forEach((a, i) => { const b = H[(i + 1) % H.length], ey = b[0] - a[0], ez = b[1] - a[1], D = dy * ez - dz * ey; if (Math.abs(D) < 1e-12) return; const s1 = (a[0] * ez - a[1] * ey) / D, u = (a[0] * dz - a[1] * dy) / D; if (s1 > 0 && u >= -1e-6 && u <= 1 + 1e-6) r = Math.max(r, s1); }); return r; };
    return { cy, cz, r: A.map((t) => Math.max(rad(t), (rad(t - Math.PI / M) + rad(t + Math.PI / M)) / 2, rad(t - Math.PI / M) * 0.985, rad(t + Math.PI / M) * 0.985)) };
  });
  const R = R0.map((s, i) => ({ ...s, r: s.r.map((v, k) => Math.max(v, R0[i - 1]?.r[k] ?? 0, R0[i + 1]?.r[k] ?? 0)) })); // (con los cortes vecinos: los dientes de un raíl no asoman)
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], an = paso * 1.35, tot = (n / 2) * M;
  for (let i = 0; i <= tot; i++) {
    const k = i % M, t = A[k], c = (L * i) / tot, f = (c / L) * n, j = Math.min(n - 1, Math.floor(f)), e = f - j, r = R[j].r[k] * (1 - e) + R[j + 1].r[k] * e, cy = R[j].cy * (1 - e) + R[j + 1].cy * e, cz = R[j].cz * (1 - e) + R[j + 1].cz * e, dy = Math.cos(t), dz = Math.sin(t);
    const fin = Math.min(1, (tot - i) / (M * 0.3)), pon = (dx: number, g0: number, nx: number, w: number) => { const g = g0 > 0 ? g0 * fin + 0.0002 * (1 - fin) : g0; pos.push(X + Math.min(L + 0.003, Math.max(-0.003, c + dx * fin)), cy + dy * (r + g), cz + dz * (r + g)); const l = Math.hypot(1, nx); nor.push(nx / l, dy / l, dz / l); uv.push(0.5, w); };
    pon(-an / 2, 0.0003, -0.1, 0.2); pon(an / 2 - 0.0005, gr, 0, 0.5); pon(an / 2 - 0.0005, gr, 0.8, 0.5); pon(an / 2, -0.0004, 2, 0.8);
    if (i < tot) { const a = i * 4, b = a + 4; for (const z of [0, 2]) idx.push(a + z, b + z, a + z + 1, a + z + 1, b + z, b + z + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: "proctape" }))); return g;
}
/** Parche de chapa remachado (rústica). */
export function buildPatch(x: number, y: number, side: number, s = 0.035): THREE.Group {
  const g = new THREE.Group();
  const p = box(s, s * 0.7, 0.002, x, y, "procmetal"); p.position.z = side; p.rotation.z = 0.08; g.add(p);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const r = box(0.003, 0.003, 0.002, x + dx * s * 0.4, y + dy * s * 0.25, "procpad"); r.position.z = side + Math.sign(side) * 0.0015; g.add(r); }
  return g;
}

const torres = new Map<string, THREE.BufferGeometry>();
/**
 * Soporte de mira de `w`×`h`×`d` m centrado en el origen (como un `BoxGeometry`): pie con mordaza y tornillos, cuerpo más
 * estrecho con los costados rebajados y ventanas, y meseta arriba. Los alzadores altos eran un taco macizo que parecía un ladrillo
 * bajo la mira. Por debajo de 11 mm se queda en taco: no hay sitio para más. Geometría compartida por medida (al medio milímetro).
 */
export function sightTower(w: number, h: number, d: number): THREE.BufferGeometry {
  const q = (v: number) => Math.round(v * 2000) / 2000, key = `${q(w)}|${q(h)}|${q(d)}`; let g = torres.get(key); if (g) return g;
  if (h < 0.011) { g = new THREE.BoxGeometry(w, h, d); torres.set(key, g); return g; }
  const W = w / 2, y0 = -h / 2, y1 = h / 2, pie = Math.min(0.006, h * 0.24), mes = Math.min(0.0036, h * 0.16), c = Math.min(0.0011, w * 0.06);
  const saca = (p: [number, number][], fondo: number, huecos: [number, number][][] = [], z = 0) => {
    const s = new THREE.Shape(p.map((v) => new THREE.Vector2(...v))); for (const u of huecos) s.holes.push(new THREE.Path(u.map((v) => new THREE.Vector2(...v))));
    const b = 0.0005, e = new THREE.ExtrudeGeometry(s, { depth: fondo - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 4 }); e.translate(0, 0, z - fondo / 2 + b); return e;
  };
  const alta = h > w * 1.25; // (alta: con la cintura de siempre eran dos patas torcidas; casi recta y con travesaños en aspa)
  const m = alta ? W * 0.14 : Math.min(W * 0.36, h * 0.3), a = y0 + pie - 0.0006, b = y1 - mes + 0.0006, H = b - a, lado = (t: number) => W - 0.0006 - m * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8, n = 6, bor: [number, number][] = [];
  for (let i = 0; i <= n; i++) bor.push([lado(i / n) , a + (H * i) / n]); for (let i = n; i >= 0; i--) bor.push([-lado(i / n), a + (H * i) / n]);
  const hue: [number, number][][] = [], libre = 2 * (W - m) - 0.006; if (alta && libre > 0.006) { // celosía: triángulos alternos entre barras de 2,4 mm
    const k = Math.max(2, Math.round(H / (libre * 0.8))), h0 = a + 0.003, paso = (b - 0.003 - h0) / k, L = libre / 2 + 0.0006, t = 0.0012;
    for (let i = 0; i < k; i++) { const u = h0 + i * paso + t, v = h0 + (i + 1) * paso - t, e = i % 2 ? -1 : 1, g = t * 2.2; const P = (q: [number, number][]) => { hue.push(e > 0 ? q : q.map(([x, y]) => [-x, y] as [number, number]).reverse()); }; P([[-L, u + g], [-L, v], [L - g, v]]); P([[-L + g, u], [L, v - g], [L, u]]); }
  } else if (H > 0.0095 && libre > 0.006) { const k = Math.max(1, Math.round(libre / 0.024)), an = (libre - (k - 1) * 0.004) / k, h0 = a + Math.min(0.0032, H * 0.2), h1 = b - Math.min(0.0032, H * 0.2), r = Math.min(an, h1 - h0) * 0.24;
    for (let i = 0; i < k; i++) { const x0 = -libre / 2 + i * (an + 0.004), x1 = x0 + an; hue.push([[x0 + r, h0], [x0, h0 + r], [x0, h1 - r], [x0 + r, h1], [x1 - r, h1], [x1, h1 - r], [x1, h0 + r], [x1 - r, h0]]); } }
  const G: THREE.BufferGeometry[] = [saca([[-W, y0], [W, y0], [W, y0 + pie - c], [W - c, y0 + pie], [-W + c, y0 + pie], [-W, y0 + pie - c]], d), saca([[-W, y1 - mes], [W, y1 - mes], [W, y1], [-W, y1]], d * 0.94), saca(bor, d * 0.66, hue)];
  const nt = w > 0.034 ? 2 : 1; for (let i = 0; i < nt; i++) for (const s of [1, -1]) { const t = new THREE.CylinderGeometry(Math.min(0.0023, pie * 0.4), Math.min(0.0025, pie * 0.44), 0.0012, 6).toNonIndexed(); t.rotateX((s * Math.PI) / 2); t.translate(nt === 1 ? 0 : (i ? 1 : -1) * W * 0.6, y0 + pie * 0.48, s * (d / 2 + 0.0004)); G.push(t); }
  g = mergeGeometries(G, false)!; const uv = g.attributes.uv as THREE.BufferAttribute; (uv.array as Float32Array).fill(0.5); // (0,5 = sin borde gastado: las UV de la extrusión van en metros)
  torres.set(key, g); return g;
}
