// Ascensor del complejo: dos cabinas iguales (hall y campo de tiro) con la misma pieza que las plantas del descenso
// (torre.ts → Cabina). Las puertas se abren al acercarse; dentro, la tecla de usar lleva a la otra planta. Con las puertas
// cerradas se pasa de una cabina a la otra en el mismo sitio, sin corte, y mientras dura el trayecto se monta lo que falte.
import * as THREE from "three";
import { t, onLang } from "../i18n";
import { Cabina } from "./torre";
import { mergeStatic } from "./merge";
import { PARADAS, type Parada } from "./sitios";

/** Duración mínima del trayecto (s) y distancias a las que se abren y se cierran las puertas (m desde el centro). */
export const TRAYECTO = 2.5, ABRE = 5, CIERRA = 7.5;
/** Lo que tardan las hojas en juntarse, con un poco de margen (s). */ const CERRANDO = 0.95;
export type FaseAscensor = "quieto" | "cierra" | "viaje";

export interface AscensorHooks {
  /** Monta el campo de tiro por trozos; se llama una vez, en el primer trayecto. Devuelve lo que quede por esperar (materiales). */
  monta(): Generator<void, Promise<unknown>>;
  /** Cambia de sitio al jugador (misma postura dentro de la otra cabina). */ lleva(pos: THREE.Vector3, giro: number): void;
  /** Ya está en la otra planta (puertas todavía cerradas). */ sitio(p: Parada): void;
  tiembla(k: number): void;
}

/** Cuenta del trayecto, aparte de la escena (se prueba sola). `listo`: lo que hay que montar ya está. */
export class Viaje {
  fase: FaseAscensor = "quieto"; parada: Parada = "hall"; t = 0;
  get destino(): Parada { return this.parada === "hall" ? "campo" : "hall"; }
  pide() { if (this.fase !== "quieto") return false; this.fase = "cierra"; this.t = 0; return true; }
  /** `dentro`: el jugador sigue en la cabina; `cerrada`: las hojas han llegado. Devuelve lo que acaba de pasar. */
  paso(dt: number, dentro: boolean, cerrada: boolean, listo: boolean): "" | "cancela" | "arranca" | "cambia" | "llega" {
    if (this.fase === "quieto") return "";
    this.t += dt;
    if (this.fase === "cierra") {
      if (!dentro) { this.fase = "quieto"; return "cancela"; }
      if (!cerrada) return ""; this.fase = "viaje"; this.t = 0; return "arranca";
    }
    if (this.t < TRAYECTO || !listo) return "";
    this.parada = this.destino; this.fase = "quieto"; return "llega";
  }
}

export class Ascensor {
  readonly viaje = new Viaje(); readonly cabinas: Partial<Record<Parada, Cabina>> = {};
  private obra: Generator<void, Promise<unknown>> | null = null; private montado = false; private listo = false; private abiertas: Partial<Record<Parada, boolean>> = {}; private paneles: (() => void)[] = []; private tapas: Partial<Record<Parada, THREE.Mesh>> = {}; private fundidas = new Set<Cabina>();
  /** Milisegundos del trozo de montaje más largo y del total (medidas). */ readonly coste = { peor: 0, total: 0, trozos: 0 };
  constructor(scene: THREE.Object3D, private col: THREE.Box3[], private h: AscensorHooks) { this.cabina("hall", scene); onLang(() => this.pinta()); }
  private cabina(p: Parada, donde: THREE.Object3D) {
    const s = PARADAS[p], c = new Cabina(donde as THREE.Scene, this.col, new THREE.Vector3(), { ...s }, p === "hall" ? "0" : "−1");
    c.g.name = `ascensor_${p}`; c.g.add(this.panel(p)); this.tapas[p] = this.tapa(c); this.cabinas[p] = c; return c;
  }
  /** Directorio de plantas en la pared del fondo de la cabina: las dos plantas, con la actual encendida y la otra señalada. */
  private panel(p: Parada) {
    const g = new THREE.Group(); g.position.set(-1.9, 1.58, 0); g.rotation.y = Math.PI / 2;
    const chapa = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.45, metalness: 0.6 }), marco = new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.35, metalness: 0.8 });
    const pon = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); };
    pon(1.36, 0.82, 0.05, 0, 0, 0, chapa); for (const s of [-1, 1]) { pon(0.03, 0.86, 0.075, s * 0.68, 0, 0.004, marco); pon(1.39, 0.03, 0.075, 0, s * 0.415, 0.004, marco); }
    for (const x of [-0.63, 0.63]) for (const y of [-0.37, 0.37]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6).rotateX(Math.PI / 2), marco); q.position.set(x, y, 0.03); g.add(q); }
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = 296; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.74), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); cara.position.z = 0.028; g.add(cara);
    const pinta = () => {
      const c = cv.getContext("2d")!; c.fillStyle = "#0b0e10"; c.fillRect(0, 0, 512, 296); c.textBaseline = "middle";
      (["hall", "campo"] as const).forEach((q, i) => {
        const y = 18 + i * 134, aqui = q === p, va = !aqui && this.viaje.fase !== "quieto"; c.fillStyle = aqui ? "#c98a2a" : va ? "#3a3222" : "#171c20"; c.fillRect(16, y, 480, 122);
        c.strokeStyle = aqui ? "#ffcf7a" : "#4a545c"; c.lineWidth = 3; c.strokeRect(17.5, y + 1.5, 477, 119); c.fillStyle = aqui ? "#141008" : va ? "#ffcf7a" : "#aeb8bf";
        c.font = "700 64px ui-monospace, Consolas, monospace"; c.textAlign = "center"; c.fillText(q === "hall" ? "0" : "−1", 80, y + 64); c.fillRect(144, y + 20, 3, 82);
        c.textAlign = "left"; c.font = "700 32px system-ui, sans-serif"; c.fillText(t(q === "hall" ? "as.hall" : "sign.range"), 166, y + 46, 316); c.font = "500 21px system-ui, sans-serif"; c.fillText(t(aqui ? "as.aqui" : q === "hall" ? "as.hall.d" : "as.campo.d"), 166, y + 86, 316);
      }); tx.needsUpdate = true;
    };
    this.paneles.push(pinta); pinta(); return g;
  }
  /** Tapa oscura al otro lado de las hojas: solo en marcha, para que por la rendija no se vea la sala que se deja. */
  private tapa(c: Cabina) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.5), new THREE.MeshBasicMaterial({ color: 0x050607, side: THREE.DoubleSide })); m.position.set(2.1, 1.25, 0); m.rotation.y = Math.PI / 2; m.visible = false; m.userData.noMerge = true; c.g.add(m); return m; }
  /** Cuando llega el modelo, lo que no se mueve de la cabina pasa a ser una malla por material (65 → una docena). */
  private funde(c: Cabina) {
    if (this.fundidas.has(c) || !c.g.getObjectByName("mov_puerta_L")) return; this.fundidas.add(c);
    const quietas = new Set<THREE.Object3D>(); c.g.traverse((o) => { if (/^mov_|^pantalla_planta$/.test(o.name)) quietas.add(o); });
    for (const o of c.g.children) { const m = o as THREE.Mesh; if (o.type === "Group" && Math.abs(o.position.x - 2) < 1e-6 && o.position.z !== 0) quietas.add(o); if (m.isMesh && m.geometry.type === "PlaneGeometry") quietas.add(o); }
    mergeStatic(c.g, quietas);
  }
  private pinta() { for (const f of this.paneles) f(); }
  get parada() { return this.viaje.parada; }
  get enMarcha() { return this.viaje.fase === "viaje"; }
  /** Dentro de una cabina con las puertas cerradas (para el sonido). */ cerrado(p: THREE.Vector3) { const c = this.cabinas[this.parada]; return !!c && !c.abierta && c.dentro(p); }
  get abierta() { return !!this.cabinas[this.parada]?.abierta; }
  puerta() { return this.cabinas[this.parada]!.punto(2, 1.4, 0); }
  /** Texto de la acción (clave) si el jugador puede pulsar ahora. */
  accion(p: THREE.Vector3): "as.baja" | "as.sube" | null { return this.viaje.fase === "quieto" && this.cabinas[this.parada]?.dentro(p) ? (this.parada === "hall" ? "as.baja" : "as.sube") : null; }
  usa(p: THREE.Vector3) { if (!this.accion(p) || !this.viaje.pide()) return false; this.pinta(); return true; }
  /** El jugador aparece en el hall por otro camino (acabar una partida, cargar): el ascensor vuelve con él. */
  reinicia(p: Parada) { if (this.viaje.parada === p) return; const c = this.cabinas[this.viaje.parada]; if (c && this.abiertas[this.viaje.parada]) { this.abiertas[this.viaje.parada] = false; c.abre(false); c.update(1); } this.viaje.parada = p; this.viaje.fase = "quieto"; this.pinta(); this.h.sitio(p); }

  update(dt: number, p: THREE.Vector3) {
    const v = this.viaje, c = this.cabinas[v.parada]; if (!c) return; this.funde(c); this.tapas[v.parada]!.visible = v.fase === "viaje";
    if (v.fase === "viaje") {
      if (Math.random() < dt * 2) this.h.tiembla(0.06);
      if (!this.montado) { // (un trozo por fotograma: ninguno pasa de lo que tarda un fotograma pesado)
        const t0 = performance.now(); let r: IteratorResult<void, Promise<unknown>>;
        // (si un trozo falla, se baja con lo que haya: mejor un campo a medias que quedarse encerrado en la cabina)
        try { r = (this.obra ??= this.h.monta()).next(); } catch (e) { console.error("campo de tiro", e); r = { done: true, value: Promise.resolve() }; }
        const ms = performance.now() - t0; this.coste.total += ms; this.coste.trozos++; this.coste.peor = Math.max(this.coste.peor, ms);
        if (r.done) { this.montado = true; this.obra = null; const espera = new Promise((s) => setTimeout(s, 4000)); void Promise.race([Promise.resolve(r.value).catch(() => 0), espera]).then(() => { this.listo = true; }); }
      }
    }
    const dentro = c.dentro(p), que = v.paso(dt, dentro, v.t >= CERRANDO, v.parada === "campo" || this.listo);
    if (que === "cancela") this.pinta();
    if (que === "llega" && !this.cabinas[v.parada]) { v.parada = v.destino; this.pinta(); return; } // (no hay cabina abajo: se abre donde estaba)
    if (que === "llega") {
      const n = this.cabinas[v.parada]!, l = c.g.worldToLocal(p.clone()); l.x = THREE.MathUtils.clamp(l.x, -1.6, 1.6); l.z = THREE.MathUtils.clamp(l.z, -1.6, 1.6);
      const q = n.punto(l.x, 0, l.z); q.y = p.y; this.h.lleva(q, n.yaw - c.yaw); this.h.sitio(v.parada); this.pinta(); this.abiertas[v.parada] = true; n.abre(true); this.cabinas[v.destino]?.update(dt); return;
    }
    // Puertas: de cara al que llega; cerradas al irse y durante el trayecto
    const d = Math.hypot(p.x - c.g.position.x, p.z - c.g.position.z), on = v.fase === "quieto" && (dentro || d < (this.abiertas[v.parada] ? CIERRA : ABRE));
    if (on !== !!this.abiertas[v.parada]) { this.abiertas[v.parada] = on; c.abre(on); }
    c.update(dt);
  }
  /** La cabina de abajo cuelga del campo (se enciende y se apaga con él). */
  montaAbajo(raiz: THREE.Object3D) { this.cabina("campo", raiz); }
}
