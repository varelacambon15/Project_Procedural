// Puestos cerrados del hall (progreso.ts): los mostradores llevan una persiana de lamas echada y los ordenadores de modo la
// pantalla en reposo, con una placa holográfica tenue (candado, condición y progreso). Al abrirse no cambian de golpe:
// siguen cerrados hasta que el jugador se acerca y los ve, y entonces la persiana sube (o el ordenador arranca) delante de
// él; hasta la primera visita llevan la marca «NUEVO». Sin luces nuevas y sin tocar la geometría de world.ts.
import * as THREE from "three";
import { t } from "../i18n";
import { audio, cueMat, out } from "./audio";
import { HALL_STATIONS } from "./hallcollide";
import { TIENDA } from "./hallplano";
import { materia, resuena } from "./materia";
import type { PropPart, PropRole } from "./props/catalog";
import { coverMeshes } from "./props/mesh";
import { DESBLOQUEOS, type Desbloqueo, type Progresion } from "./progreso";
import type { Interactable } from "./world";

// (el cajón acaba a 2,06 m: más alto tapaba los carteles de la pared a quien se acerca)
/** Persiana de cada mostrador, en el sistema del puesto (frente +Z): ancho, de qué altura a cuál, a qué distancia y fondo de los costados. */
const PUESTO: Record<string, { w: number; y0: number; y1: number; z: number; fondo: number }> = {
  chest: { w: 1.86, y0: 0, y1: 1.86, z: 0.74, fondo: 1.1 }, workbench: { w: 2.74, y0: 0, y1: 1.86, z: 0.74, fondo: 1.25 },
  contracts: { w: 2.3, y0: 0.84, y1: 2.0, z: 0.2, fondo: 0.16 }, forge: { w: 2.44, y0: 0, y1: 1.86, z: 0.72, fondo: 1.1 }, furniture: { w: 1.24, y0: 0, y1: 1.94, z: 0.46, fondo: 0.7 },
};
const SITIO: Record<string, readonly [number, number, number]> = { furniture: [TIENDA.x, TIENDA.z, TIENDA.yaw] };
for (const s of HALL_STATIONS) SITIO[s.id === "bench" ? "workbench" : s.id] = [s.x, s.z, s.yaw];
const LAMA = 0.092, CAJA = 0.2, SUBIDA = 1.7;
/** Nombre de cada puesto (los mismos textos de sus carteles). */
export const NOMBRE: Record<string, string> = { chest: "sign.shop", workbench: "sign.workshop", contracts: "sign.contracts", furniture: "fs.sign", forge: "sign.forge", raid: "sign.raid", edificio: "ed.sign", survival: "sign.survival", shaft: "sign.shaft", defense: "sign.defense", hunt: "sign.hunt", hack: "sign.hack" };

const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c = 0): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: [number, number, number]): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot });
const Z90: [number, number, number] = [0, 0, Math.PI / 2];

/** Armazón: guías, cajón del rodillo con su motor y costados que cierran el hueco hasta la pared. */
function armazon(p: { w: number; y0: number; y1: number; z: number; fondo: number }): PropPart[] {
  const o: PropPart[] = [], H = p.y1 - p.y0, ym = (p.y0 + p.y1) / 2, X = p.w / 2 + 0.05, Y = p.y1 + CAJA / 2;
  for (const s of [-1, 1]) {
    o.push(B("dark", 0.09, H, 0.1, s * X, ym, p.z, 0.012), B("steel", 0.02, H, 0.03, s * (X - 0.05), ym, p.z + 0.055)); // guía y su labio
    for (let y = p.y0 + 0.25; y < p.y1; y += 0.55) o.push(C("steel", 0.014, 0.012, s * X, y, p.z + 0.054, [Math.PI / 2, 0, 0]));
    if (p.fondo > 0.3) { o.push(B("metal", 0.035, H, p.fondo, s * (X + 0.02), ym, p.z - p.fondo / 2, 0.006)); for (const y of [p.y0 + 0.4, ym, p.y1 - 0.3]) o.push(B("dark", 0.02, 0.06, p.fondo - 0.1, s * (X + 0.045), y, p.z - p.fondo / 2)); }
    if (p.y0 < 0.1) o.push(B("steel", 0.18, 0.03, 0.2, s * X, 0.015, p.z, 0.006));
  }
  o.push(B("dark", p.w + 0.24, CAJA, 0.3, 0, Y, p.z - 0.06, 0.03), B("steel", p.w + 0.24, 0.025, 0.02, 0, p.y1 + 0.03, p.z + 0.095), B("rubber", p.w, 0.03, 0.06, 0, p.y1 + 0.004, p.z));
  for (let x = -p.w / 2 + 0.2; x < p.w / 2; x += 0.42) o.push(B("dark", 0.03, CAJA - 0.06, 0.02, x, Y, p.z + 0.095, 0.004));
  o.push(B("yellow", 0.2, 0.09, 0.14, p.w / 2 - 0.08, Y + 0.13, p.z - 0.02, 0.02), C("dark", 0.035, 0.1, p.w / 2 - 0.23, Y + 0.13, p.z - 0.02, Z90)); // motor
  if (p.y0 > 0.1) o.push(B("dark", p.w + 0.2, 0.05, 0.12, 0, p.y0 - 0.02, p.z, 0.01)); // (la del tablero apoya en su repisa)
  return o;
}
const lama = (w: number): PropPart[] => [B("metal", w, LAMA - 0.014, 0.026, 0, 0, 0, 0.009), B("dark", w, 0.018, 0.012, 0, LAMA / 2, 0)];
/** Zócalo de la persiana: canto de goma, tirador y cerradura. */
const zocalo = (w: number): PropPart[] => [B("steel", w, 0.11, 0.05, 0, 0.07, 0.004, 0.01), B("rubber", w, 0.03, 0.06, 0, 0.012, 0), B("dark", 0.34, 0.035, 0.05, -w * 0.24, 0.075, 0.04, 0.01), B("dark", 0.12, 0.09, 0.05, w * 0.18, 0.075, 0.035, 0.012), C("steel", 0.018, 0.02, w * 0.18, 0.075, 0.066, [Math.PI / 2, 0, 0])];

// ---------------------------------------------------------------- placa holográfica
const PLACA = [512, 256] as const;
class Placa {
  readonly mesh: THREE.Mesh; private g: CanvasRenderingContext2D; private tx: THREE.CanvasTexture; private mat: THREE.MeshBasicMaterial; private clave = "";
  constructor(w: number) {
    const c = document.createElement("canvas"); [c.width, c.height] = PLACA; this.g = c.getContext("2d")!;
    this.tx = new THREE.CanvasTexture(c); this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * PLACA[1]) / PLACA[0]), this.mat); this.mesh.renderOrder = 6; this.mesh.userData.noBlock = true; this.mesh.name = "placa-bloqueo";
  }
  brillo(k: number) { this.mat.opacity = k; this.mesh.visible = k > 0.01; }
  pinta(titulo: string, nota: string, hay: number, meta: number, nuevo: boolean) {
    const k = `${titulo}|${nota}|${hay}/${meta}|${nuevo}`; if (k === this.clave) return; this.clave = k;
    const g = this.g, [W, H] = PLACA, tinta = nuevo ? "#ffd08a" : "#a9c9d2", fondo = nuevo ? "rgba(34,22,8,.62)" : "rgba(8,17,21,.66)";
    g.clearRect(0, 0, W, H); g.fillStyle = fondo; g.fillRect(6, 6, W - 12, H - 12);
    g.strokeStyle = tinta; g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(7, 7, W - 14, H - 14); g.globalAlpha = 1;
    g.lineWidth = 5; for (const [x, y, a, b] of [[7, 7, 1, 1], [W - 7, 7, -1, 1], [7, H - 7, 1, -1], [W - 7, H - 7, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 26, y); g.lineTo(x, y); g.lineTo(x, y + b * 26); g.stroke(); }
    // Candado (abierto en lo recién desbloqueado)
    g.fillStyle = tinta; g.lineWidth = 10; const cx = 82, cy = 128; g.beginPath(); g.roundRect(cx - 34, cy - 10, 68, 54, 7); g.fill();
    g.beginPath(); if (nuevo) { g.moveTo(cx - 21, cy - 12); g.lineTo(cx - 21, cy - 40); g.arc(cx, cy - 40, 21, Math.PI, Math.PI * 1.85); } else { g.moveTo(cx - 21, cy - 10); g.lineTo(cx - 21, cy - 30); g.arc(cx, cy - 30, 21, Math.PI, 0); g.lineTo(cx + 21, cy - 10); } g.stroke();
    g.fillStyle = nuevo ? "#2a1b08" : "#0c161a"; g.beginPath(); g.arc(cx, cy + 12, 8, 0, 7); g.fill(); g.fillRect(cx - 3.5, cy + 14, 7, 18);
    // Condición y progreso
    g.textBaseline = "middle"; g.fillStyle = tinta; let px = 62; g.font = `bold ${px}px monospace`; while (g.measureText(titulo).width > W - 172 && px > 26) { px -= 2; g.font = `bold ${px}px monospace`; } g.fillText(titulo, 146, meta > 1 ? 88 : 104);
    g.globalAlpha = 0.75; px = 28; g.font = `${px}px monospace`; while (g.measureText(nota).width > W - 172 && px > 15) { px--; g.font = `${px}px monospace`; } g.fillText(nota, 146, meta > 1 ? 140 : 156); g.globalAlpha = 1;
    if (meta > 1 && !nuevo) { const n = Math.min(meta, 20), x0 = 146, an = W - 176, s = an / n; for (let i = 0; i < n; i++) { g.globalAlpha = i < Math.floor((hay / meta) * n) ? 0.95 : 0.2; g.fillRect(x0 + i * s, 182, s - 5, 14); } g.globalAlpha = 1; }
    g.globalAlpha = 0.1; g.fillStyle = "#000"; for (let y = 8; y < H - 8; y += 5) g.fillRect(8, y, W - 16, 2); g.globalAlpha = 1; // (barrido de la proyección)
    this.tx.needsUpdate = true;
  }
}
/** Texto de la condición: «Nivel 3» o «Supera 1-3». */
export function condicion(p: Progresion, id: string): { titulo: string; hay: number; meta: number } {
  const r = p.requisito(id); return { titulo: r.clase === "nivel" ? t("pr.nivel", { n: r.meta }) : t("pr.supera", { e: r.e, n: r.n }), hay: r.hay, meta: r.meta };
}

// ---------------------------------------------------------------- puestos
type Fase = "cerrado" | "abriendo" | "abierto";
interface Puesto { d: Desbloqueo; fase: Fase; k: number; pos: THREE.Vector3; frente: THREE.Vector3; pone(k: number): void; placa: Placa; caja?: THREE.Object3D }
/** Altura de la placa sobre la persiana echada. */ const altura = (p: { y0: number; y1: number }) => (p.y0 > 0.1 ? 1.66 : Math.min(1.56, p.y1 - 0.6));
const ease = (x: number) => x * x * (3 - 2 * x);

export class HallBloqueo {
  private grupo = new THREE.Group(); private puestos: Puesto[] = []; private panelT = 0; private barrido = 0; private reloj = 0; private lejos = false; private reposo: THREE.MeshBasicMaterial;
  constructor(scene: THREE.Scene, private world: { interactables: Interactable[]; shootables: THREE.Object3D[] }, private prog: Progresion) {
    this.grupo.name = "bloqueos"; scene.add(this.grupo);
    this.reposo = new THREE.MeshBasicMaterial({ color: 0x0a1013 });
    for (const d of DESBLOQUEOS) {
      if (d.nivel === 1) continue;
      const it = world.interactables.find((i) => i.id === d.id);
      if (PUESTO[d.id]) this.puestos.push(this.persiana(d, it?.object)); else if (it) this.puestos.push(this.consola(d, it));
    }
    this.sincroniza();
  }

  /** Mostrador: armazón fijo, lamas que suben y se recogen en el cajón, y la placa delante. */
  private persiana(d: Desbloqueo, obj?: THREE.Object3D): Puesto {
    const p = PUESTO[d.id], [x, z, yaw] = SITIO[d.id], g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; g.name = `persiana-${d.id}`;
    for (const m of coverMeshes(armazon(p), 0xffc23a)) g.add(m);
    const n = Math.ceil((p.y1 + 0.06 - p.y0 - 0.12) / LAMA), lamas = coverMeshes(lama(p.w), 0).map((m) => { const im = new THREE.InstancedMesh(m.geometry, m.material, n); im.receiveShadow = true; im.frustumCulled = false; im.userData.noBlock = true; g.add(im); return im; });
    const base = new THREE.Group(); for (const m of coverMeshes(zocalo(p.w), 0)) base.add(m); g.add(base);
    const placa = new Placa(Math.min(1.36, p.w - 0.3)); placa.mesh.position.set(0, altura(p), p.z + 0.12); g.add(placa.mesh);
    // Parada de balas: la persiana echada es chapa (la malla no se dibuja, solo recibe el disparo)
    const para = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.y1 - p.y0, 0.05), new THREE.MeshBasicMaterial({ visible: false })); para.position.set(0, (p.y0 + p.y1) / 2, p.z); g.add(para);
    this.grupo.add(g); g.updateMatrixWorld(true);
    const luces: [THREE.PointLight, number][] = []; obj?.traverse((o) => { const l = o as THREE.PointLight; if (l.isPointLight && l.intensity > 0) luces.push([l, l.intensity]); }); for (const l of (obj?.userData.luces ?? []) as THREE.PointLight[]) if (l.intensity > 0) luces.push([l, l.intensity]); // (la lámpara propia del puesto, apagada mientras esté cerrado)
    const M = new THREE.Matrix4(), H = p.y1 - p.y0 - 0.1;
    const pone = (k: number) => {
      const alza = k * H, sh = this.world.shootables, i0 = sh.indexOf(para);
      base.position.set(0, p.y0 + alza, p.z);
      for (let i = 0; i < n; i++) { const y = p.y0 + 0.13 + LAMA * (i + 0.5) + alza, v = y < p.y1 + 0.08 ? 1 : 0; M.makeScale(v, v, v).setPosition(0, y, p.z); for (const im of lamas) im.setMatrixAt(i, M); }
      for (const im of lamas) im.instanceMatrix.needsUpdate = true;
      for (const [l, v] of luces) l.intensity = v * k;
      if (k < 0.5 && i0 < 0) sh.push(para); else if (k >= 0.5 && i0 >= 0) sh.splice(i0, 1);
    };
    return { d, fase: "cerrado", k: 0, pos: new THREE.Vector3(x, 1.4, z), frente: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), pone, placa, caja: g };
  }

  /** Ordenador de modo: pantalla en reposo, sin franjas ni testigos; al abrirse, arranca. */
  private consola(d: Desbloqueo, it: Interactable): Puesto {
    const obj = it.object, yaw = obj.rotation.y + Math.PI / 2, frente = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const placa = new Placa(1.5); placa.mesh.position.copy(obj.position).addScaledVector(frente, 0.62).setY(2.52); placa.mesh.rotation.y = yaw; this.grupo.add(placa.mesh);
    const apagado = (m: THREE.Material): THREE.Material | null => {
      const b = m as THREE.MeshBasicMaterial, s = m as THREE.MeshStandardMaterial;
      if (b.isMeshBasicMaterial) { if (!b.map) return null; if (!b.userData.tenue) return this.reposo; const c = b.clone(); c.color.setHex(b.userData.tenue as number); return c; } // (las fotos de la sala de mando se quedan a media luz)
      if (!s.isMeshStandardMaterial || !(s.emissiveIntensity > 0.02) || s.emissive.getHex() === 0) return null;
      const c = s.clone(); c.emissive.set(0); c.emissiveIntensity = 0; c.color.lerp(new THREE.Color(0x14181c), 0.85); if (c.transparent) c.opacity = Math.min(c.opacity, 0.1); return c;
    };
    // (en un mapa aparte y no en `userData`: SHAFT// clona estos puestos, y clonar pasa `userData` por JSON)
    const mats = new Map<THREE.Mesh, { on: THREE.Material; off: THREE.Material }>();
    const pone = (k: number) => obj.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material)) return;
      // (el modelo del puesto llega después que el hall: se mira cada vez, y solo cuesta la primera)
      if (!mats.has(m) && k < 1) { const off = apagado(m.material); if (off) mats.set(m, { on: m.material, off }); }
      const u = mats.get(m); if (!u) return;
      const on = k >= 1 || (k > 0.35 && Math.sin(k * 61) > 0.15 - k); m.material = on ? u.on : u.off; // (arranque: un par de parpadeos y se queda)
      if (k >= 1) { if (u.off !== this.reposo) u.off.dispose(); mats.delete(m); }
    });
    return { d, fase: "cerrado", k: 0, pos: obj.position.clone().setY(1.5), frente, pone, placa };
  }

  /** Al cargar o empezar partida: cada puesto como le toca, sin animar. Lo nuevo sin visitar sigue echado hasta acercarse. */
  sincroniza() {
    for (const p of this.puestos) { const ab = this.prog.abierto(p.d.id) && !this.pendiente(p.d.id); p.fase = ab ? "abierto" : "cerrado"; p.k = ab ? 1 : 0; p.pone(p.k); if (p.caja) p.caja.visible = !ab; }
    this.cierraPanel(); this.rotulos();
  }
  /** Abierto pero sin haberlo visto levantarse. */
  private pendiente(id: string) { return !this.prog.todo && !this.prog.p.visto.includes(id); }
  private rotulos() {
    for (const p of this.puestos) {
      if (this.prog.abierto(p.d.id)) p.placa.pinta(t("pr.nuevo"), t(NOMBRE[p.d.id]), 0, 0, true);
      else { const c = condicion(this.prog, p.d.id); p.placa.pinta(c.titulo.toLocaleUpperCase(), t(NOMBRE[p.d.id]), c.hay, c.meta, false); }
    }
  }
  private suena(p: Puesto, dist: number, fin: boolean) {
    try {
      const a = audio(), v = Math.max(0.15, 1 - dist / 22), T = a.currentTime;
      if (!p.caja) { materia(a, out(), fin ? "cierre" : "carga", (fin ? 0.25 : 0.4) * v, 0.9); if (!fin) resuena(a, out(), 120, 210, T + 0.08, 0.9, 0.05 * v, 5); return; }
      if (fin) { materia(a, out(), "chapa", 0.42 * v, 0.9); materia(a, out(), "cierre", 0.3 * v, 0.8, T + 0.05); return; }
      materia(a, out(), "cierre", 0.5 * v, 0.8); resuena(a, out(), 64, 92, T + 0.1, SUBIDA, 0.16 * v, 5); // cerradura y motor
      for (let i = 0; i < 9; i++) materia(a, out(), "pieza", (0.1 + 0.03 * (i % 3)) * v, 0.6 + 0.02 * i, T + 0.2 + (i * (SUBIDA - 0.3)) / 9); // lamas que entran en el rodillo
    } catch { /* sin audio */ }
  }

  /** `activo`: jugando (sin menús). `fuera`: en una partida, lejos del hall. `mira`: hacia dónde se mira. */
  update(dt: number, activo: boolean, fuera: boolean, pos: THREE.Vector3, mira: THREE.Vector3) {
    this.grupo.visible = !fuera;
    if (fuera) { // (de vuelta, los armazones de lo ya abierto se han retirado)
      if (!this.lejos) { this.lejos = true; this.cierraPanel(); for (const p of this.puestos) if (p.caja && p.fase === "abierto") p.caja.visible = false; } return;
    }
    this.lejos = false; if (!activo) return;
    this.reloj += dt;
    if ((this.barrido -= dt) <= 0) {
      this.barrido = 0.4; const nuevos = this.prog.pendientes(); if (nuevos.length && this.panelT <= 0) { this.prog.avisa(nuevos.map((d) => d.id)); this.panel(nuevos); }
      this.rotulos();
      for (const p of this.puestos) { if (p.fase === "abierto" && !this.prog.abierto(p.d.id)) { p.fase = "cerrado"; p.k = 0; p.pone(0); if (p.caja) p.caja.visible = true; } else if (p.fase === "cerrado" && !p.caja) p.pone(0); }
    }
    for (const p of this.puestos) {
      const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z, dist = Math.hypot(dx, dz), ve = dist < 4 || (dx * mira.x + dz * mira.z) / (dist || 1) > 0.72;
      if (p.fase === "cerrado" && this.prog.abierto(p.d.id) && ((dist < 13 && ve) || this.prog.todo)) { p.fase = "abriendo"; this.suena(p, dist, false); }
      if (p.fase === "abriendo") { p.k = Math.min(1, p.k + dt / (p.caja ? SUBIDA : 0.9)); p.pone(p.caja ? ease(p.k) : p.k); if (p.k >= 1) { p.fase = "abierto"; this.suena(p, dist, true); } }
      // Placa: tenue de lejos y más clara al acercarse; en lo nuevo, sigue hasta la primera visita
      const nuevo = this.prog.esNuevo(p.d.id), lejos = Math.max(0, Math.min(1, (26 - dist) / 14)), pulso = 0.03 * Math.sin(this.reloj * 1.7 + p.pos.z);
      p.placa.brillo(p.fase === "cerrado" ? (0.42 + 0.4 * lejos + pulso) : nuevo ? 0.8 + pulso : Math.max(0, 1 - p.k * 1.6) * 0.8);
      if (p.caja) { // (al subir la persiana, la marca «NUEVO» queda como una etiqueta en el cajón)
        const c = PUESTO[p.d.id], m = p.placa.mesh, arriba = nuevo && p.fase !== "cerrado", a = arriba ? Math.min(1, p.k * 1.4) : 0;
        m.position.set(0, THREE.MathUtils.lerp(altura(c), c.y1 + CAJA / 2, ease(a)), c.z + 0.12); m.scale.setScalar(1 - 0.42 * ease(a));
      }
    }
    if (this.panelT > 0 && (this.panelT -= dt) <= 0) this.cierraPanel();
  }

  /** Aviso no modal con lo que se acaba de abrir. */
  private panel(l: Desbloqueo[]) {
    const el = document.getElementById("nuevohall"); if (!el) return;
    el.innerHTML = `<h2>${t("pr.panel")}</h2>${l.map((d) => `<p><b>${t(NOMBRE[d.id])}</b><span>${t(`pr.d.${d.id}`)}</span></p>`).join("")}`;
    el.hidden = false; this.panelT = 6 + l.length * 1.5; cueMat("gana", 0.34, 0.9);
  }
  private cierraPanel() { this.panelT = 0; const el = document.getElementById("nuevohall"); if (el) el.hidden = true; }
}
