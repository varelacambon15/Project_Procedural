// Silencio (3-1). La sala cuenta el ruido de quien juega: un tiro sube el indicador, un rato callado lo baja, y si se llena caen las
// persianas (marca `persianas`) y sale la guardia. La cuenta (`Medidor`) es pura y se prueba sin pantalla; `SilencioMontado` enciende
// los pilotos de los medidores de pared, pinta el indicador y toca el reloj que, al final, rompe el silencio por su cuenta.
import * as THREE from "three";
import type { Efecto, Silencio } from "../../data/niveles/tipos";
import { audio, cueOut, gateSound } from "../audio";
import { MEDIDOR } from "./piezasarchivo";

export type Ruido = "golpe" | "callado" | "tiro" | "explosion";
/** Lo que llena un tiro sin silenciador según el arma: con pistola, catorce seguidos; con fusil, veinte. */
const TIRO: Record<string, number> = { smg: 0.04, rifle: 0.05, bullpup: 0.05, lmg: 0.045, pistol: 0.07, revolver: 0.11, shotgun: 0.13, sniper: 0.16 };
export const SIL = { golpe: 0.01, callado: 0.008, explosion: 0.45, /** Segundos callado hasta que empieza a bajar, y cuánto baja por segundo. */ espera: 1.6, baja: 0.14, /** Aquí avisa. */ medio: 0.55, /** Cerrado: lo menos y lo más que dura, aunque quede guardia. */ min: 4, max: 28, /** Segundos entre campanadas. */ gong: 2.4 } as const;
export const cuantoSuena = (r: Ruido, clase = "rifle") => (r === "tiro" ? TIRO[clase] ?? 0.06 : SIL[r]);

export type SucesoSilencio = "medio" | "lleno" | "abre" | "gong";
export class Medidor {
  v = 0; cerrado = false; /** Guardias que ya han salido. */ i = 0; /** Campanadas dadas. */ gongs = 0; private calla = 9; private t = 0; private tGong = 1.2; private turno = "";
  constructor(readonly s: Silencio) {}
  /** ¿Cuenta algo? Ni antes de entrar, ni al acabar, ni cuando ya no queda guardia que mandar. */
  vivo(tiene: (m: string) => boolean) { return (!this.s.desde || tiene(this.s.desde)) && !tiene(this.s.hasta) && (this.cerrado || tiene(this.s.reloj.con) || this.i < this.s.guardias.length); }
  suena(r: Ruido, clase: string, tiene: (m: string) => boolean) { if (this.cerrado || tiene(this.s.reloj.con) || !this.vivo(tiene)) return; this.v = Math.min(1, this.v + cuantoSuena(r, clase)); this.calla = 0; }
  /** Encuentro que acaba de salir (o el último). */ get guardia() { return this.turno; }
  tick(dt: number, tiene: (m: string) => boolean): SucesoSilencio | null {
    if (!this.vivo(tiene)) { this.v = 0; if (this.cerrado) { this.cerrado = false; return "abre"; } return null; }
    const cierra = (g: string) => { this.cerrado = true; this.v = 1; this.t = 0; this.turno = g; return "lleno" as const; };
    if (tiene(this.s.reloj.con) && this.gongs < 4) { if ((this.tGong -= dt) > 0) return null; this.tGong = SIL.gong; this.gongs++; this.v = Math.max(this.v, this.gongs / 4); return this.gongs === 4 ? cierra(this.s.reloj.guardia) : "gong"; }
    if (this.cerrado) { this.t += dt; if (this.t > SIL.min && (tiene(`limpio:${this.turno}`) || this.t > SIL.max)) { this.cerrado = false; this.v = 0; return "abre"; } return null; }
    if (this.v >= 1) return cierra(this.s.guardias[this.i++]);
    this.calla += dt; if (this.calla > SIL.espera) this.v = Math.max(0, this.v - SIL.baja * dt);
    const aviso = this.v >= SIL.medio && !this.avisado; if (aviso) this.avisado = true; else if (this.v < SIL.medio * 0.6) this.avisado = false; return aviso ? "medio" : null;
  }
  private avisado = false;
}

export interface MundoSilencio { O: THREE.Vector3; zg(z: string): THREE.Group; tiene(m: string): boolean; haz(l: readonly Efecto[]): void; aviso(k: "primero" | "lleno" | "abre" | "reloj"): void }
const APAGADO = new THREE.Color(0.035, 0.03, 0.025), VERDE = new THREE.Color(0.5, 1.5, 0.75), AMBAR = new THREE.Color(2.6, 1.25, 0.2), ROJO = new THREE.Color(3, 0.3, 0.16);
export class SilencioMontado {
  readonly k: Medidor; private readonly luces: THREE.BufferAttribute; private readonly mallas: THREE.Mesh[] = []; private antes = ""; private t = 0; private caja: HTMLElement | null = null; private dicho = false;
  constructor(readonly s: Silencio, private readonly w: MundoSilencio) {
    this.k = new Medidor(s); const g = MEDIDOR.pilotos(); this.luces = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3); g.setAttribute("color", this.luces); const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    for (const q of s.medidores) { const o = new THREE.Mesh(g, m); o.position.set(q.x, q.y, q.z); o.rotation.y = q.giro; o.userData.noMerge = o.userData.noBlock = true; w.zg(q.zona).add(o); this.mallas.push(o); } this.pinta();
  }
  suena(r: Ruido, clase = "rifle") { const w = this.w; if (!this.dicho && r === "tiro" && this.k.vivo((m) => w.tiene(m))) { this.dicho = true; w.aviso("primero"); } this.k.suena(r, clase, (m) => w.tiene(m)); }
  update(dt: number, p: THREE.Vector3) {
    this.t += dt; const { k, w, s } = this, e = k.tick(dt, (m) => w.tiene(m)), lejos = Math.min(20, ...s.medidores.map((q) => Math.hypot(p.x - w.O.x - q.x, p.z - w.O.z - q.z)));
    if (e === "medio") gateSound("bolt", 3 + lejos * 0.4); // (el golpe de sello que avisa)
    if (e === "gong" || (e === "lleno" && k.gongs === 4 && k.guardia === s.reloj.guardia)) { campanada(Math.hypot(p.x - w.O.x - s.reloj.x, p.z - w.O.z - s.reloj.z)); if (k.gongs === 1) w.aviso("reloj"); }
    if (e === "lleno") { gateSound("slam", 3); w.haz([{ hacer: "marca", id: "persianas" }, { hacer: "encuentro", id: k.guardia }]); if (k.guardia !== s.reloj.guardia) w.aviso("lleno"); }
    if (e === "abre") { gateSound("unlock", 3); w.haz([{ hacer: "quita", ids: ["persianas"] }]); if (k.guardia !== s.reloj.guardia) w.aviso("abre"); }
    this.pinta(); this.hud();
  }
  /** Cuántos de los ocho pilotos lucen y de qué color. */
  private pinta() {
    const n = Math.ceil(this.k.v * 8 - 0.02), late = this.k.cerrado && Math.sin(this.t * 9) < -0.1, q = `${n}|${late}`; if (q === this.antes) return; this.antes = q;
    const por = this.luces.count / 8; for (let i = 0; i < 8; i++) { const c = i >= n || late ? APAGADO : i < 4 ? VERDE : i < 6 ? AMBAR : ROJO; for (let v = 0; v < por; v++) this.luces.setXYZ(i * por + v, c.r, c.g, c.b); } this.luces.needsUpdate = true;
  }
  /** Indicador en pantalla: solo mientras hay ruido que contar. */
  private hud() {
    if (typeof document === "undefined") return; const v = this.k.v, ve = v > 0.005; if (!ve && !this.caja) return;
    const e = (this.caja ??= (() => { const d = document.createElement("div"); d.id = "ruido"; d.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 20c2.6 1.2 4.4-.6 4.6-2.8.2-2.4 4-3.8 4-7.8a5.6 5.6 0 0 0-11.2 0"/><path d="M8.6 9.6a2.6 2.6 0 0 1 5 0c0 1.600-1.600 1.900-1.800 3.400"/></svg>${"<i></i>".repeat(16)}`; document.body.append(d); return d; })());
    e.style.opacity = ve ? "1" : "0"; e.classList.toggle("lleno", this.k.cerrado); const n = Math.ceil(v * 16 - 0.02); [...e.querySelectorAll("i")].forEach((q, i) => { q.className = i >= n ? "" : i < 8 ? "a" : i < 12 ? "b" : "c"; });
  }
  quita() { this.caja?.remove(); this.caja = null; for (const m of this.mallas) m.removeFromParent(); }
}
/** Una campanada de reloj de sala: el golpe del mazo y los parciales desafinados del bronce, cada uno con su caída. */
function campanada(d: number) {
  try {
    const a = audio(), L = 4.2, b = a.createBuffer(1, a.sampleRate * L, a.sampleRate), o = b.getChannelData(0), P = [[0.5, 0.5, 1.1], [1, 1, 1.5], [1.19, 0.55, 2.1], [1.5, 0.4, 2.6], [2, 0.7, 2.8], [2.52, 0.3, 4], [3.01, 0.22, 5], [4.17, 0.16, 7]];
    for (let i = 0; i < o.length; i++) { const t = i / a.sampleRate; let v = (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.8; for (const [f, g, c] of P) v += Math.sin(6.2832 * 131 * f * t + f) * g * Math.exp(-t * c) * (1 + 0.12 * Math.sin(t * 5 * f)); o[i] = v * 0.24 * Math.min(1, t * 900); }
    const s = a.createBufferSource(), g = a.createGain(), lo = a.createBiquadFilter(); s.buffer = b; lo.type = "lowpass"; lo.frequency.value = Math.max(900, 5200 - d * 110); g.gain.value = Math.min(0.9, 9 / Math.max(9, d)); s.connect(lo); lo.connect(g); g.connect(cueOut()); s.onended = () => g.disconnect(); s.start();
  } catch { /* sin audio */ }
}
