// Compuertas de las salas (claude/puertas): dos hojas blindadas que corren por dentro del muro, con marco, guías, cremallera
// y motores a la vista, cerrojos y un cartel de estado en las dos caras (abierta, moviéndose, bloqueada). Sustituyen al
// plano de energía naranja que tapaba la puerta. Colisión: la misma caja de siempre, la pone y la quita raid.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { t } from "../i18n";
import type { PropPart, PropRole } from "./props/catalog";
import { coverMeshes } from "./props/mesh";

export type GateState = "open" | "moving" | "locked" | "closed";
export const GATE_H = 4.2;
/** Segundos de cada movimiento: caída de cierre, rebote, retirada de cerrojos y apertura. */
export const GATE_T = { close: 0.42, settle: 0.22, unlock: 0.28, open: 0.62 } as const;

/** Movimiento de la hoja: `k` = 1 abierta, 0 cerrada; `bolt` = 1 cerrojos echados. Puro, para poder probarlo. */
export interface GateMotion { k: number; bolt: number; goal: "open" | "closed"; t: number; from: number }
export const gateMotion = (closed = false): GateMotion => ({ k: closed ? 0 : 1, bolt: closed ? 1 : 0, goal: closed ? "closed" : "open", t: 99, from: closed ? 0 : 1 });
export function gateGoal(m: GateMotion, goal: GateMotion["goal"]) { if (m.goal !== goal) { m.goal = goal; m.t = 0; m.from = m.k; } }
/** Avanza el movimiento y devuelve lo que ha sonado en este paso (golpe de cierre, cerrojos, arranque). */
export function gateStep(m: GateMotion, dt: number): "slam" | "bolt" | "unlock" | null {
  const a = m.t, b = (m.t += dt);
  if (m.goal === "closed") {
    // Con masa: arranca despacio, acelera hasta el tope, rebota 3 cm y asienta; después entran los cerrojos
    const c = GATE_T.close, s = GATE_T.settle;
    m.k = b < c ? m.from * (1 - (b / c) ** 2.4) : b < c + s ? 0.022 * Math.sin(((b - c) / s) * Math.PI) * m.from : 0;
    m.bolt = Math.min(1, Math.max(0, (b - c - s) / 0.12));
    return a < c && b >= c ? "slam" : a < c + s && b >= c + s ? "bolt" : null;
  }
  const u = GATE_T.unlock, x = Math.min(1, Math.max(0, (b - u) / GATE_T.open));
  m.bolt = Math.max(0, 1 - b / (u * 0.7)) * (m.from < 0.5 ? 1 : 0);
  m.k = m.from + (1 - m.from) * (x * x * (3 - 2 * x)); // (suave al arrancar y al llegar)
  return a === 0 ? "unlock" : null;
}
export const gateState = (m: GateMotion): GateState => (m.k > 0.995 ? "open" : m.k < 0.005 && m.bolt >= 1 && m.goal === "closed" ? "locked" : "moving");

const Z90: [number, number, number] = [0, 0, Math.PI / 2], X90: [number, number, number] = [Math.PI / 2, 0, 0];
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c = 0, rot?: [number, number, number]): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: [number, number, number], seg?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg });

/** Marco fijo: guía de suelo, viga superior con cremallera y motores, juntas y soportes del cartel. Vano de `w` metros en X. */
export function gateFrame(w: number, H = GATE_H): PropPart[] {
  const out: PropPart[] = [];
  out.push(B("steel", w, 0.012, 0.34, 0, 0.012, 0), B("dark", w, 0.014, 0.05, 0, 0.014, 0.075), B("dark", w, 0.014, 0.05, 0, 0.014, -0.075)); // guía de suelo a ras
  for (const s of [-1, 1]) {
    out.push(B("dark", w, 0.3, 0.12, 0, H - 0.17, s * 0.27, 0.02), B("steel", w, 0.04, 0.05, 0, H - 0.34, s * 0.23)); // viga y carril
    for (let x = -w / 2 + 0.14; x < w / 2; x += 0.28) out.push(B("steel", 0.09, 0.05, 0.03, x, H - 0.385, s * 0.23)); // cremallera
    for (const e of [-1, 1]) {
      const x = e * (w / 2 - 0.03);
      out.push(B("steel", 0.05, H - 0.32, 0.1, x, (H - 0.32) / 2, s * 0.22, 0.012), B("rubber", 0.03, H - 0.36, 0.05, x, (H - 0.36) / 2, s * 0.14)); // jamba y junta
      for (let y = 0.4; y < H - 0.5; y += 0.62) out.push(C("dark", 0.018, 0.02, x, y, s * 0.275, X90, 6));
      const mx = e * w * 0.28; // motorreductor con eje, volante y cable
      out.push(B("yellow", 0.4, 0.2, 0.16, mx, H - 0.17, s * 0.4, 0.025), C("dark", 0.075, 0.22, mx + e * 0.3, H - 0.17, s * 0.4, Z90, 10), C("steel", 0.06, 0.05, mx - e * 0.22, H - 0.17, s * 0.4, Z90, 10));
      for (let i = 0; i < 4; i++) out.push(B("dark", 0.014, 0.17, 0.17, mx + e * (0.22 + i * 0.045), H - 0.17, s * 0.4));
      out.push({ shape: "tube", role: "rubber", r: 0.014, seg: 6, x: 0, y: 0, z: 0, pts: [[mx - e * 0.1, H - 0.27, s * 0.42], [e * w * 0.17, H - 0.36, s * 0.39], [e * 0.52, H - 0.24, s * 0.36]] });
    }
    out.push(B("dark", 1.0, 0.36, 0.05, 0, H - 0.2, s * 0.355, 0.012)); // caja del cartel de estado
  }
  return out;
}

/** ¿Hay que guardar las hojas bajo el suelo? Sí si el muro que queda a cada lado del vano no da para meterlas (puertas anchas en salas estrechas). */
export const gateSinks = (wallLen: number, w: number) => (wallLen - w) / 2 + 1 < w / 2 + 0.05;

/** Una hoja (la derecha, x ≥ 0: borde de unión en x = 0). La izquierda es su espejo, girada media vuelta. */
export function gateLeaf(w: number): PropPart[] {
  const H = GATE_H - 0.34, L = w / 2, out: PropPart[] = [B("metal", L, H, 0.16, L / 2, H / 2 + 0.02, 0, 0.02)];
  for (const s of [-1, 1]) {
    const z = s * 0.085;
    for (const y of [0.14, H * 0.36, H * 0.68, H - 0.08]) out.push(B("dark", L - 0.06, 0.13, 0.05, L / 2 + 0.02, y, z, 0.014)); // costillas
    for (let i = 0; i < 3; i++) { const y0 = [0.27, H * 0.36 + 0.14, H * 0.68 + 0.14][i], y1 = [H * 0.36 - 0.14, H * 0.68 - 0.14, H - 0.22][i], n = Math.max(1, Math.min(3, Math.round((L - 0.4) / 1))); for (let j = 0; j < n; j++) { const pw = (L - 0.42) / n; out.push(B("metal", pw - 0.08, y1 - y0, 0.03, 0.3 + pw * (j + 0.5), (y0 + y1) / 2, z, 0.01)); for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(B("steel", 0.034, 0.034, 0.03, 0.3 + pw * (j + 0.5) + a * (pw / 2 - 0.09), (y0 + y1) / 2 + b * ((y1 - y0) / 2 - 0.05), z + s * 0.012)); } }
    for (let i = 0, y = 0.14; y < H - 0.1; i++, y += 0.24) out.push(B(i % 2 ? "yellow" : "dark", 0.15, 0.24, 0.022, 0.1, y + 0.02, z)); // franjas en el canto de unión
    for (const y of [H * 0.36, H * 0.68]) { out.push(B("steel", 0.34, 0.17, 0.05, 0.34, y, z + s * 0.03, 0.012), C("steel", 0.035, 0.5, 0.4, y, z + s * 0.06, Z90, 8)); for (const x of [0.22, 0.58]) out.push(B("dark", 0.05, 0.1, 0.07, x, y, z + s * 0.045)); } // cerrojos
    out.push(B("paper", 0.34, 0.16, 0.006, L * 0.62, H * 0.52, z + s * 0.02), B("yellow", 0.34, 0.03, 0.007, L * 0.62, H * 0.52 - 0.12, z + s * 0.02));
  }
  for (let y = 0.35; y < H - 0.2; y += 0.7) out.push(B("dark", 0.05, 0.3, 0.1, -0.02, y, 0)); // dientes que encajan con la otra hoja
  out.push(B("rubber", L - 0.04, 0.05, 0.12, L / 2, 0.03, 0));
  return out;
}

const COLOR: Record<GateState, string> = { open: "#4dff9a", moving: "#ffc23a", locked: "#ff4a3a", closed: "#8fb4cc" };
/** Puerta abierta que lleva al objetivo (encendida) o que no (a media luz). El resto de estados no cambia. */
export type GateGuide = "si" | "no" | null;
const GUIA = { si: 1.5, no: 0.24 } as const;
const lightCache = new Map<string, THREE.MeshBasicMaterial>();
/** Tira de luz del color del estado (jambas y hojas): se lee aunque el marco del tema tape el cartel. Sin luces reales. */
function lightMat(s: GateState, g: GateGuide = null): THREE.MeshBasicMaterial { const k = `${s}|${g}`; let m = lightCache.get(k); if (!m) { m = new THREE.MeshBasicMaterial({ color: COLOR[s] }); m.color.multiplyScalar(g ? GUIA[g] : 0.9); m.userData.shared = true; lightCache.set(k, m); } return m; }
const signCache = new Map<string, THREE.MeshBasicMaterial>();
/** Cartel de estado: icono y texto (nunca solo color: también se distingue por la forma). */
export function signMat(s: GateState, guide: GateGuide = null): THREE.MeshBasicMaterial {
  const text = t(`gate.${s}`), key = `${s}|${text}|${guide}`; const hit = signCache.get(key); if (hit) return hit;
  const c = document.createElement("canvas"); c.width = 256; c.height = 84; const g = c.getContext("2d")!;
  g.fillStyle = "#0a0d10"; g.fillRect(0, 0, 256, 84); g.strokeStyle = g.fillStyle = COLOR[s]; g.lineWidth = 6; g.strokeRect(5, 5, 246, 74);
  if (s === "locked") { g.fillRect(24, 40, 34, 26); g.lineWidth = 6; g.beginPath(); g.arc(41, 38, 11, Math.PI, 0); g.stroke(); }
  else if (s === "open") { g.beginPath(); g.moveTo(22, 34); g.lineTo(42, 34); g.lineTo(42, 20); g.lineTo(64, 42); g.lineTo(42, 64); g.lineTo(42, 50); g.lineTo(22, 50); g.closePath(); g.fill(); }
  else if (s === "closed") { g.lineWidth = 5; g.strokeRect(22, 20, 42, 44); g.fillRect(41, 20, 5, 44); }
  else { g.beginPath(); g.moveTo(43, 18); g.lineTo(66, 64); g.lineTo(20, 64); g.closePath(); g.stroke(); g.fillRect(40, 34, 6, 15); g.fillRect(40, 53, 6, 6); }
  g.font = "700 30px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 160, 44, 168);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: tex }); m.color.setScalar(guide ? Math.min(1.2, GUIA[guide]) : 0.85); m.userData.shared = true; signCache.set(key, m); return m;
}

/** Geometría de marcos y hojas por ancho: se calcula una vez y la comparten todas las compuertas. */
const parts = new Map<string, [THREE.BufferGeometry, THREE.Material][]>();
function shared(kind: "marco" | "hoja", w: number): THREE.Mesh[] {
  const key = `${kind}|${w}`; let l = parts.get(key);
  if (!l) { l = coverMeshes(kind === "marco" ? gateFrame(w) : gateLeaf(w), 0).map((m) => [m.geometry, m.material as THREE.Material]); parts.set(key, l); }
  return l.map(([g, m]) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.userData.noBlock = true; return o; });
}
/** Precarga las geometrías de hoja de los anchos dados por el mismo camino que prepare() (`shared`):
 *  el primer cierre de cada ancho deja de pagar la creación. Idempotente: la caché manda. */
export function preloadGateLeaves(widths: Iterable<number>) {
  for (const w of new Set(widths)) shared("hoja", w);
}
/** Los dos carteles (una cara cada uno) en una malla. */
const signGeo = (() => { let g: THREE.BufferGeometry | null = null; return () => (g ??= mergeGeometries([-1, 1].map((z) => { const p = new THREE.PlaneGeometry(1, 1); if (z < 0) p.rotateY(Math.PI); return p.translate(0, 0, z * 0.5); }))!); })();
const boltMat = new THREE.MeshStandardMaterial({ color: 0xd8dde0, metalness: 0.8, roughness: 0.25 }); boltMat.userData.shared = true;
const live = <T extends THREE.Mesh>(m: T): T => { m.userData.noMerge = m.userData.noBlock = true; return m; };

/** Compuerta montada: origen en el centro del vano, a ras de suelo; el vano va a lo largo de X. */
export class Gate {
  readonly group = new THREE.Group();
  readonly motion = gateMotion();
  private leaves: THREE.Group[] = []; private bolts: THREE.Mesh[] = []; private signs: THREE.Mesh[] = []; private lights: THREE.Mesh[] = [];
  private shown = ""; private guide: GateGuide = null;
  /** `sink` = las hojas se guardan bajo el suelo (temas al aire libre, sin muro donde meterlas). */
  constructor(readonly width: number, private sink = false) {
    this.group.name = "gate"; this.group.add(...shared("marco", width)); // (lo fijo se funde con el resto del mapa)
    const sign = live(new THREE.Mesh(signGeo(), signMat("open"))); sign.scale.set(0.92, 0.3, 0.764); sign.position.y = GATE_H - 0.2; this.signs.push(sign);
    // Tiras en las jambas, siempre a la vista (una sola malla por compuerta)
    const strip: THREE.BufferGeometry[] = [-1, 1].flatMap((x) => [-1, 1].map((z) => new THREE.BoxGeometry(0.03, 0.9, 0.05).translate(x * (width / 2 - 0.065), 1.75, z * 0.3)));
    const l = live(new THREE.Mesh(mergeGeometries(strip)!, lightMat("open"))); this.lights.push(l); for (const s of strip) s.dispose();
    this.group.add(sign, l); this.pose();
  }
  /** Crea las hojas (solo hacen falta en las puertas que llegan a cerrarse). raid.ts lo pide al montar las salas que se bloquean. */
  prepare() {
    if (this.leaves.length) return;
    const H = GATE_H - 0.34, w = this.width, boltGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8).rotateZ(Math.PI / 2);
    for (const side of [0, 1]) {
      const g = new THREE.Group(); g.rotation.y = side ? Math.PI : 0; g.userData.noMerge = true;
      for (const m of shared("hoja", w)) { live(m).castShadow = true; g.add(m); }
      // Cartel a la altura de los ojos y tira de luz sobre la costilla
      const c = live(new THREE.Mesh(signGeo(), signMat("open"))); c.scale.set(0.76, 0.25, 0.25); c.position.set(0.62, 1.86, 0); this.signs.push(c);
      const b = live(new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.5, 0.03, 0.235), lightMat("open"))); b.position.set(w / 4 + 0.15, H * 0.36 + 0.085, 0); this.lights.push(b);
      g.add(c, b); this.leaves.push(g); this.group.add(g);
      if (!side) for (const y of [H * 0.36, H * 0.68]) for (const z of [-1, 1]) { const r = live(new THREE.Mesh(boltGeo, boltMat)); r.position.set(0.4, y, z * 0.15); g.add(r); this.bolts.push(r); }
    }
    this.shown = ""; this.pose();
  }
  get state(): GateState { return gateState(this.motion); }
  /** Desplaza las hojas según `motion`; abiertas del todo no se dibujan (están dentro del muro). */
  pose() {
    const { k, bolt } = this.motion, L = this.width / 2;
    this.leaves.forEach((g, i) => { g.visible = k < 0.995; if (this.sink) g.position.set(0, -k * (GATE_H - 0.3), 0); else g.position.x = (i ? -1 : 1) * k * (L + 0.02); });
    for (const b of this.bolts) b.position.x = 0.4 - bolt * 0.42;
    const s = this.state, g = s === "open" ? this.guide : null, key = `${s}|${g}`; if (key !== this.shown) { this.shown = key; for (const m of this.signs) m.material = signMat(s, g); for (const m of this.lights) m.material = lightMat(s, g); }
  }
  /** Luz de guía: solo se nota con la puerta abierta. */
  guia(g: GateGuide) { if (g !== this.guide) { this.guide = g; this.pose(); } }
  set(goal: "open" | "closed") { if (goal === "closed") this.prepare(); gateGoal(this.motion, goal); }
  /** Avanza la animación; devuelve el sonido que toca, si lo hay. */
  update(dt: number) { if (this.motion.t > 3) return null; const s = gateStep(this.motion, dt); this.pose(); return s; }
}

/** Mecanismo de las puertas del ascensor (ProcNet): carril, correa con poleas, motor y tope, sobre el vano de 2 m a lo largo de Z. */
export function liftGear(): PropPart[] {
  const out: PropPart[] = [B("dark", 0.05, 0.3, 3.9, 0, 2.62, 0, 0.01), B("steel", 0.05, 0.035, 3.86, -0.04, 2.5, 0), B("steel", 0.02, 0.02, 3.86, -0.045, 2.72, 0), B("rubber", 0.012, 0.03, 3.4, -0.06, 2.67, 0), B("rubber", 0.012, 0.03, 3.4, -0.06, 2.585, 0), B("yellow", 0.13, 0.17, 0.34, -0.1, 2.63, -1.5, 0.02), B("steel", 0.02, 0.014, 2, -0.02, 0.012, 0)];
  for (const z of [-1.7, 1.7]) out.push(C("steel", 0.05, 0.05, -0.05, 2.628, z, Z90, 12), C("dark", 0.018, 0.08, -0.05, 2.628, z, Z90, 6));
  for (let z = -1.85; z <= 1.86; z += 0.37) out.push(C("steel", 0.012, 0.02, -0.03, 2.755, z, Z90, 6));
  return out;
}
/** Carro de una hoja del ascensor: dos ruedas en el carril y la pletina que la cuelga (centro de la hoja en z = 0). */
export const liftHanger = (): PropPart[] => [B("steel", 0.02, 0.16, 0.7, -0.03, 2.45, 0, 0.005), ...[-0.26, 0.26].flatMap((z) => [C("dark", 0.034, 0.03, -0.055, 2.54, z, Z90, 12), C("steel", 0.012, 0.045, -0.055, 2.54, z, Z90, 6)]), B("yellow", 0.022, 0.05, 0.12, -0.032, 2.4, 0)];
/** Abertura → recorrido de la hoja del ascensor: arranca y frena con suavidad. */
export const liftEase = (k: number) => k * k * (3 - 2 * k);
