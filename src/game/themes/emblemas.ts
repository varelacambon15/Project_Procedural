// Las máquinas grandes que presiden una sala (columna de datos, vasija del reactor, inductor de la ciudadela y torre de fichas):
// estructura que se sostiene (zócalo, raíles, aros con soportes, bridas con tornillos) y movimiento con sentido: luces que recorren
// la pila y un carro que sube y baja. Antes eran un cilindro con aros sueltos girando en el aire.
import * as THREE from "three";
import { settings } from "../settings";
import type { ThemeWorld } from "./kit";

const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const vidrio = std(0x24343c, 0.35, 0, { transparent: true, opacity: 0.14, depthWrite: false });
/** Materiales con textura del propio mapa (chapa, madera), en tonos separados para que se lean las piezas. */
const mats = (w: ThemeWorld) => ({ acero: w.glow(0x3d464c), oscuro: w.glow(0x14181b), claro: w.glow(0x737b80), goma: w.glow(0x0b0d0e), cobre: w.glow(0x7a4526), laton: w.glow(0x96753a), madera: w.glow(0x38251a), madera2: w.glow(0x543724), papel: w.glow(0xb9ad92), rojo: w.glow(0x6a241d), franja: w.glow(0xa07820), vidrio });

const baja = () => settings.quality === "low", lados = (n: number) => (baja() ? Math.max(6, Math.round(n * 0.6)) : n); // (en Baja, menos lados y sin tornillos)

/** Banco de piezas alrededor de un eje vertical en (x, z). */
class Banco {
  readonly m: ReturnType<typeof mats>; constructor(readonly w: ThemeWorld, readonly x: number, readonly z: number) { this.m = mats(w); }
  pon(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) { const q = new THREE.Mesh(g, m); q.rotation.set(rx, ry, rz, "YXZ"); q.position.set(this.w.O.x + this.x + x, y, this.w.O.z + this.z + z); this.w.g.add(q); return q; }
  cil(r0: number, r1: number, h: number, y: number, m: THREE.Material, s = 24, abierto = false) { return this.pon(new THREE.CylinderGeometry(r1, r0, h, lados(s), 1, abierto), m, 0, y, 0); }
  /** Pieza repetida en corro: caja de ancho × alto × fondo a radio r, mirando afuera. */
  corro(n: number, r: number, a: number, h: number, f: number, y: number, m: THREE.Material, a0 = 0) { for (let i = 0; i < n; i++) { const t = a0 + (i / n) * Math.PI * 2; this.pon(new THREE.BoxGeometry(a, h, f), m, Math.sin(t) * r, y, Math.cos(t) * r, t); } }
  tornillos(n: number, r: number, y: number, a0 = 0, t = 0.035) { if (baja()) return; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; this.pon(new THREE.CylinderGeometry(t, t, 0.05, 5), this.m.claro, Math.sin(a) * r, y, Math.cos(a) * r); } }
  brida(r: number, h: number, y: number, n = 16) { this.cil(r, r, h, y, this.m.acero, 28); this.tornillos(n, r - 0.07, y + h / 2 + 0.015); }
  /** Zócalo cuadrado con chaflán, rejillas y pie de goma. */
  zocalo(l: number, h: number) {
    const { w, x, z, m } = this; w.box(l, h * 0.8, l, x, h * 0.4, z, m.oscuro, true); w.box(l + 0.06, 0.07, l + 0.06, x, 0.035, z, m.goma, false); w.box(l - 0.16, h * 0.2, l - 0.16, x, h * 0.9, z, m.acero, false);
    for (let c = 0; c < 4; c++) { const a = (c * Math.PI) / 2, s = Math.sin(a), k = Math.cos(a); for (let i = -1; i <= 1; i++) { const u = i * l * 0.3; for (let j = 0; j < 3; j++) this.pon(new THREE.BoxGeometry(l * 0.2, 0.022, 0.03), m.goma, s * (l / 2 + 0.005) + k * u, h * (0.3 + j * 0.13), k * (l / 2 + 0.005) - s * u, a); } }
  }
  /** Aro de sección cuadrada con sus soportes hasta los raíles. */
  aro(r: number, y: number, m: THREE.Material, alto = 0.1, n = 4, a0 = Math.PI / 4) { const g = new THREE.LatheGeometry([[r - 0.05, -alto / 2], [r + 0.05, -alto / 2], [r + 0.05, alto / 2], [r - 0.05, alto / 2], [r - 0.05, -alto / 2]].map(([a, b]) => new THREE.Vector2(a, b)), lados(26)); g.computeVertexNormals(); this.pon(g, m, 0, y, 0); this.corro(n, r + 0.06, 0.16, alto * 1.5, 0.08, y, this.m.oscuro, a0); }
  /** Raíles verticales en H con placas de anclaje. */
  railes(r: number, y0: number, y1: number, n = 4, a0 = Math.PI / 4) { const h = y1 - y0, y = (y0 + y1) / 2; this.corro(n, r, 0.17, h, 0.03, y, this.m.acero, a0); this.corro(n, r + 0.05, 0.04, h, 0.08, y, this.m.oscuro, a0); this.corro(n, r + 0.1, 0.17, h, 0.03, y, this.m.acero, a0); for (const p of [y0 + 0.02, y1 - 0.02]) this.corro(n, r + 0.05, 0.3, 0.04, 0.3, p, this.m.claro, a0); }
  /** Cable o tubo por puntos locales. */
  tubo(p: [number, number, number][], r: number, m: THREE.Material) { this.pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), 14, r, lados(7)), m, 0, 0, 0); }
  /** Luces que se encienden en ola, de abajo arriba. */
  ola(luces: THREE.Mesh[], v: number, filas: number) { luces.forEach((l) => { l.userData.noMerge = true; }); this.w.tick((t) => { const u = (t * v) % (filas + 3); for (const l of luces) { const d = u - (l.userData.fila as number); l.visible = d >= 0 && d < 3; } }); }
}

/** Columna de datos: pila de platos dentro de un tubo de vidrio, con un cabezal que sube y baja leyéndolos. */
export function columnaDatos(w: ThemeWorld, x: number, z: number, top: number, luz: number) {
  const b = new Banco(w, x, z), { m } = b, y0 = 0.55, y1 = top - 0.45, n = Math.floor((y1 - y0 - 0.5) / 0.36), luces: THREE.Mesh[] = [];
  b.zocalo(2.7, 0.45); b.brida(1.28, 0.12, 0.5); b.railes(1.34, 0.5, y1 + 0.1); b.cil(1.12, 1.12, y1 - y0, (y0 + y1) / 2, m.vidrio, 28, true); b.cil(0.2, 0.2, y1 - y0, (y0 + y1) / 2, m.acero, 12);
  for (let i = 0; i < n; i++) { const y = y0 + 0.36 + i * 0.36; b.cil(0.82, 0.82, 0.1, y, m.oscuro, 26); b.cil(0.86, 0.86, 0.025, y + 0.055, m.claro, 26); if (i % 3 === 2) b.aro(1.2, y + 0.18, m.acero, 0.08); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i * 0.26, q = b.pon(new THREE.BoxGeometry(0.2, 0.03, 0.02), w.glow(k % 3 ? luz : 0x7fe0a0, 1), Math.sin(a) * 0.825, y, Math.cos(a) * 0.825, a); if (k % 2) { q.userData.fila = i; luces.push(q); } } }
  b.brida(1.28, 0.14, y1 + 0.06); b.cil(1.1, 0.7, 0.34, y1 + 0.3, m.oscuro, 24); for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4, r = 0.45; b.tubo([[Math.sin(a) * r, y1 + 0.4, Math.cos(a) * r], [Math.sin(a) * r * 1.3, y1 + 0.85, Math.cos(a) * r * 1.3], [Math.sin(a + 0.5) * r * 2.2, y1 + 1.5, Math.cos(a + 0.5) * r * 2.2]], 0.05, i % 2 ? m.goma : m.oscuro); }
  b.ola(luces, 3, n);
  // cabezal lector: aro partido que recorre dos raíles
  const cab = new THREE.Group(); cab.userData.noMerge = true; const aro = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.045, 6, 24), m.claro); aro.rotation.x = Math.PI / 2; cab.add(aro);
  for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.22), m.oscuro), l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.02), w.glow(luz, 1.2)); q.position.set(s * 0.98, 0, 0); l.position.set(s * 0.98, 0.02, 0.12); cab.add(q, l); } for (const c of cab.children) c.userData.noMerge = true;
  cab.position.set(w.O.x + x, 1, w.O.z + z); w.g.add(cab); w.tick((t) => { const u = (t * 0.09) % 1, k = u < 0.5 ? u * 2 : 2 - u * 2, e = k * k * (3 - 2 * k); cab.position.y = y0 + 0.4 + e * (y1 - y0 - 0.8); });
}

/** Vasija del reactor: cuerpo con mirillas, bridas atornilladas, aros de contención sujetos a raíles y tuberías de refrigeración. */
export function vasijaReactor(w: ThemeWorld, x: number, z: number, top: number, luz: number) {
  const b = new Banco(w, x, z), { m } = b, y0 = 0.6, y1 = top - 0.3, H = y1 - y0, luces: THREE.Mesh[] = [];
  b.zocalo(4.2, 0.5); b.brida(1.62, 0.16, 0.58, 20); b.railes(1.78, 0.5, y1);
  b.cil(1.3, 1.3, H * 0.3, y0 + H * 0.15, m.acero, 28); b.cil(1.3, 1.02, H * 0.07, y0 + H * 0.335, m.acero, 28); b.cil(0.9, 0.9, H * 0.34, y0 + H * 0.53, w.glow(luz, 0.75), 20); b.cil(1.02, 1.02, H * 0.34, y0 + H * 0.53, m.vidrio, 24, true); b.corro(10, 1.0, 0.2, H * 0.34, 0.1, y0 + H * 0.53, m.oscuro); b.cil(1.02, 1.3, H * 0.07, y0 + H * 0.725, m.acero, 28); b.cil(1.3, 1.3, H * 0.2, y0 + H * 0.86, m.acero, 28); b.cil(1.3, 0.7, 0.35, y1 + 0.13, m.oscuro, 28);
  for (const u of [0.3, 0.37, 0.69, 0.76]) b.brida(u > 0.33 && u < 0.72 ? 1.16 : 1.42, 0.09, y0 + H * u, 18); b.cil(1.315, 1.315, 0.14, y0 + H * 0.13, m.franja, 28, true);
  const n = 6; for (let i = 0; i < n; i++) { const y = y0 + H * (0.41 + i * 0.048); if (i % 2) b.aro(1.5, y, m.cobre, 0.12); } for (const u of [0.08, 0.22, 0.82, 0.94]) b.aro(1.62, y0 + H * u, m.oscuro, 0.1);
  // mirillas del cuerpo bajo, en ola
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.52, y = y0 + H * 0.045 + i * 0.16 + H * 0.12; b.pon(new THREE.BoxGeometry(0.34, 0.1, 0.05), m.goma, Math.sin(a) * 1.3, y, Math.cos(a) * 1.3, a); const q = b.pon(new THREE.BoxGeometry(0.26, 0.045, 0.06), w.glow(luz, 1.1), Math.sin(a) * 1.305, y, Math.cos(a) * 1.305, a); q.userData.fila = i; luces.push(q); }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, s = Math.sin(a), k = Math.cos(a), y = y0 + H * (0.24 - (i % 2) * 0.08); b.tubo([[s * 1.2, y, k * 1.2], [s * 1.75, y, k * 1.75], [s * 1.92, y - 0.15, k * 1.92], [s * 1.94, 0.45, k * 1.94]], 0.11, i % 2 ? m.rojo : m.claro); b.pon(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 14), m.acero, s * 1.42, y, k * 1.42, a, Math.PI / 2); }
  b.tubo([[0.3, y1 + 0.25, 0], [0.32, y1 + 0.7, 0.1], [0.9, y1 + 1.2, 0.2], [2.2, y1 + 1.35, 0.2]], 0.13, m.claro); b.tubo([[-0.3, y1 + 0.25, 0], [-0.3, y1 + 0.8, -0.2], [-0.6, y1 + 1.5, -1]], 0.1, m.cobre);
  b.ola(luces, 2.2, 4);
}

/** Inductor: pila de aisladores y bobinas de cobre entre ocho costillas; el haz pasa por el centro. */
export function inductor(w: ThemeWorld, x: number, z: number, top: number, luz: number) {
  const b = new Banco(w, x, z), { m } = b, y0 = 0.8, H = top - y0, n = Math.max(4, Math.round(H / 1.35)), luces: THREE.Mesh[] = [];
  b.zocalo(3.4, 0.8); b.brida(1.45, 0.14, 0.86, 20); b.cil(0.16, 0.16, H, y0 + H / 2, w.glow(luz, 1), 10); b.cil(0.42, 0.42, H, y0 + H / 2, m.vidrio, 18, true);
  for (let i = 0; i < n; i++) { const y = y0 + (H * (i + 0.5)) / n, h = H / n; for (let k = 0; k < 4; k++) b.cil(0.78, 0.62, 0.09, y - h * 0.32 + k * 0.13, k % 2 ? m.oscuro : m.claro, 22, false); const bob = new THREE.TorusGeometry(0.86, 0.05, baja() ? 3 : 4, lados(20)); for (let k = 0; k < 4; k++) b.pon(bob, m.cobre, 0, y + h * 0.12 + k * 0.095, 0, 0, Math.PI / 2); b.aro(1.12, y + h * 0.12 + 0.14, m.acero, 0.16, 8, 0); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * (Math.PI / 4), q = b.pon(new THREE.BoxGeometry(0.22, 0.05, 0.02), w.glow(luz, 1.1), Math.sin(a) * 1.18, y + h * 0.12 + 0.14, Math.cos(a) * 1.18, a); q.userData.fila = i; luces.push(q); } }
  // costillas: viga vertical con riostra a cada bobina
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; b.pon(new THREE.BoxGeometry(0.16, H, 0.26), m.oscuro, Math.sin(a) * 1.42, y0 + H / 2, Math.cos(a) * 1.42, a); b.pon(new THREE.BoxGeometry(0.22, H, 0.04), m.acero, Math.sin(a) * 1.57, y0 + H / 2, Math.cos(a) * 1.57, a); for (let k = 0; k < n; k++) b.pon(new THREE.BoxGeometry(0.1, 0.08, 0.3), m.claro, Math.sin(a) * 1.22, y0 + (H * (k + 0.5)) / n + (H / n) * 0.12 + 0.14, Math.cos(a) * 1.22, a); }
  b.brida(1.5, 0.12, top - 0.06, 20); b.ola(luces, 2.6, n);
}

/** Torre de fichas: archivador octogonal de madera con sus cajones, tiradores de latón, cornisa y unos cuantos abiertos. */
export function torreFichas(w: ThemeWorld, x: number, z: number, top: number) {
  const b = new Banco(w, x, z), { m } = b, R = 1.35, ap = R * Math.cos(Math.PI / 8), lado = 2 * R * Math.sin(Math.PI / 8), y0 = 0.42, H = top - y0 - 0.45, filas = Math.round(H / 0.42);
  for (const [a, c] of [[2.46, 1.02], [1.02, 2.46], [1.8, 1.8]]) w.box(a, top - 0.1, c, x, top / 2 - 0.05, z, m.madera, true); // (el choque, dentro del octógono)
  b.pon(new THREE.CylinderGeometry(R + 0.22, R + 0.28, 0.2, 8), m.madera, 0, 0.1, 0, Math.PI / 8); b.pon(new THREE.CylinderGeometry(R + 0.06, R + 0.18, 0.22, 8), m.madera2, 0, 0.31, 0, Math.PI / 8); b.pon(new THREE.CylinderGeometry(R - 0.03, R - 0.03, H, 8), m.madera, 0, y0 + H / 2, 0, Math.PI / 8);
  b.pon(new THREE.CylinderGeometry(R + 0.2, R + 0.04, 0.16, 8), m.madera2, 0, y0 + H + 0.08, 0, Math.PI / 8); b.pon(new THREE.CylinderGeometry(R + 0.26, R + 0.26, 0.09, 8), m.madera, 0, y0 + H + 0.2, 0, Math.PI / 8); b.pon(new THREE.CylinderGeometry(0.5, R * 0.95, 0.22, 8), m.madera2, 0, y0 + H + 0.35, 0, Math.PI / 8);
  for (let c = 0; c < 8; c++) { const a = (c * Math.PI) / 4, s = Math.sin(a), k = Math.cos(a), pon = (u: number, y: number, f: number, g: THREE.BufferGeometry, q: THREE.Material) => b.pon(g, q, s * (ap + f) + k * u, y, k * (ap + f) - s * u, a);
    pon(lado / 2, y0 + H / 2, -0.02, new THREE.CylinderGeometry(0.055, 0.055, H, 8), m.madera2);
    for (let i = 0; i < filas; i++) for (const e of [-1, 1]) { const h = H / filas, y = y0 + h * (i + 0.5), u = (e * lado) / 4, r = Math.abs(Math.sin(c * 12.9 + i * 78.2 + e * 37.7) * 43758.5) % 1, abre = r > 0.94 ? 0.32 : r > 0.88 ? 0.14 : 0, L = lado / 2 - 0.07; pon(u, y, abre / 2, new THREE.BoxGeometry(L, h - 0.05, 0.05 + abre), m.madera2); if (abre) pon(u, y + h * 0.42, abre / 2, new THREE.BoxGeometry(L - 0.07, 0.09, abre - 0.04), m.papel); pon(u, y + h * 0.14, abre + 0.028, new THREE.BoxGeometry(L * 0.5, h * 0.2, 0.012), m.papel); pon(u, y - h * 0.14, abre + 0.045, new THREE.BoxGeometry(L * 0.32, 0.028, 0.045), m.laton); } }
}
