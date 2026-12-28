// Hornos eléctricos que funden por turnos (2-2). La cuenta (`Turnos`) es pura y se prueba sin pantalla: calma, aviso y fusión, un
// horno detrás de otro, saltándose los parados. `HornosMontados` baja los electrodos, enciende el resplandor, ciega y ruge.
// Mientras uno funde se cumple la marca `funde:<id>`: con ella van el arco de su cuarto y lo que escupe por la puerta.
import * as THREE from "three";
import type { Horno, Hornos, Nivel } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { audio, cueOut, gateSound } from "../audio";
import type { Dummy } from "../dummies";
import { settings } from "../settings";
import type { Compartido } from "./materiales";
import type { Montaje } from "./obra";
import * as F from "./piezasfundicion";

export type FaseHorno = "calma" | "aviso" | "funde";
export class Turnos {
  fase: FaseHorno = "calma"; t = 0; /** El que toca (−1: todos parados). */ i = -1; /** Fuerza del arco, 0..1: sube en un segundo y se va en otro. */ k = 0;
  constructor(readonly h: Hornos) {}
  parado(i: number, tiene: (m: string) => boolean) { return tiene(this.h.lista[i].para); }
  private siguiente(tiene: (m: string) => boolean) { const n = this.h.lista.length; for (let k = 1; k <= n; k++) { const j = (this.i + k + n) % n; if (!this.parado(j, tiene)) return j; } return -1; }
  /** Avanza y devuelve la fase en la que acaba de entrar. */
  tick(dt: number, tiene: (m: string) => boolean): FaseHorno | null {
    const [aviso, funde, calma] = this.h.ritmo, antes = this.fase, pasa = (f: FaseHorno) => { this.fase = f; this.t = 0; }; this.t += dt;
    if (this.fase !== "calma" && this.parado(this.i, tiene)) pasa("calma"); // (se corta en el acto)
    else if (this.fase === "calma" && this.t >= calma) { const j = this.siguiente(tiene); this.t = j < 0 ? calma : 0; if (j >= 0) { this.i = j; pasa("aviso"); } }
    else if (this.fase === "aviso" && this.t >= aviso) pasa("funde"); else if (this.fase === "funde" && this.t >= funde) pasa("calma");
    this.k = Math.max(0, Math.min(1, this.k + (this.fase === "funde" ? dt : -dt * 1.4))); return this.fase !== antes ? this.fase : null;
  }
}
/** De dónde sale el resplandor: el hueco entre la bóveda y la cuba. */
export const arcoDe = (h: Horno): [number, number, number] => [h.x, h.y + 3.5, h.z];
/** Cuánto ciega (0..1) un arco de fuerza `k` a quien está en (x, z) y mira hacia (dx, dz), normalizado. A más de 34 m ya no. */
export function deslumbra(h: Horno, k: number, x: number, z: number, dx: number, dz: number): number {
  const ax = h.x - x, az = h.z - z, d = Math.hypot(ax, az); if (d < 0.01 || k <= 0) return 0; const c = (ax * dx + az * dz) / d, s = Math.max(0, Math.min(1, (c - 0.45) / 0.45));
  return k * s * s * (3 - 2 * s) * Math.max(0, Math.min(1, (34 - d) / 14));
}

const ARCO = new THREE.Color(1, 0.72, 0.42), NCH = 70, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Vector3(), EJE = new THREE.Vector3(0, 1, 0);
export interface MundoHornos { n: Nivel; O: THREE.Vector3; m: Montaje; c: Compartido; marcas: Set<string>; tiene(m: string): boolean; zg(z: string): THREE.Group; gente(): Dummy[]; escena(): THREE.Scene | null; /** ¿Se ve ese punto desde (x, y, z)? */ libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean; aviso(): void }
export class HornosMontados {
  readonly k: Turnos; private readonly l: { h: Horno; el: THREE.Group; luz: THREE.MeshBasicMaterial; giro: THREE.MeshBasicMaterial; baja: number }[] = []; private readonly ch: THREE.InstancedMesh; private readonly vivas: { p: THREE.Vector3; v: THREE.Vector3; t: number }[] = [];
  private t = 0; private velo: HTMLElement | null = null; private antes = ""; private sirena = 0; private ve = true; private tVe = 0; private rugido: { g: GainNode; fin(): void } | null = null; private avisado = false;
  constructor(readonly h: Hornos, private readonly s: MundoHornos) {
    this.k = new Turnos(h); const suelto = (g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.userData.noMerge = q.userData.noBlock = true; return q; };
    for (const q of h.lista) {
      const z = s.zg(q.zona), el = s.m.suelta(F.electrodos(), q.x, q.y, q.z, 0, true), luz = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false }), giro = new THREE.MeshBasicMaterial({ color: 0 }), g = new THREE.Group(); z.add(el);
      // Lo que se ve al rojo: la rendija bajo la bóveda, los tres agujeros de los electrodos y el hueco de la puerta de escoria
      g.add(suelto(new THREE.CylinderGeometry(3.02, 3.06, 0.2, 48, 1, true).translate(0, 3.16, 0), luz), suelto(new THREE.CircleGeometry(1.25, 28).rotateX(-Math.PI / 2).translate(0, 4.03, 0), luz), suelto(new THREE.PlaneGeometry(1.24, 0.82).translate(0, 2.06, 3.1), luz)); g.position.set(q.x, q.y, q.z); z.add(g);
      const ba = suelto(new THREE.SphereGeometry(0.16, 14, 10).translate(-3.9, 5.75, 0), giro); g.add(ba); this.l.push({ h: q, el, luz, giro, baja: 0 });
    }
    this.ch = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9), toneMapped: false }), NCH); this.ch.count = 0; this.ch.frustumCulled = false; this.ch.userData.noMerge = this.ch.userData.noBlock = true; s.zg(h.lista[0].zona).add(this.ch);
    if (h.caja) s.c.uFuegoR.value.set(h.caja.x0 + s.O.x, h.caja.z0 + s.O.z, h.caja.x1 + s.O.x, h.caja.z1 + s.O.z); this.pinta(0);
  }
  /** El que está fundiendo ahora mismo, con fuerza de sobra para cegar. */ get activo(): Horno | null { return this.k.k > 0.35 && this.k.i >= 0 ? this.h.lista[this.k.i] : null; }
  /** ¿No ve lo que mira quien está ahí? (`dx`, `dz`: hacia dónde mira; de cerca no hay contraluz que valga) */
  ciega(x: number, y: number, z: number, dx: number, dz: number, dist: number): boolean { const a = this.activo; if (!a || dist < 5) return false; const l = Math.hypot(dx, dz) || 1; return deslumbra(a, this.k.k, x, z, dx / l, dz / l) > 0.45 && this.s.libre(x, y + 1.6, z, ...cerca(a, x, z)); }
  /** Con un horno en marcha no se oye nada que no esté al lado. */ get tapa() { return this.k.k > 0.35; }
  update(dt: number, p: THREE.Vector3, dir: THREE.Vector3 | null) {
    this.t += dt; const { k, s } = this, x = p.x - s.O.x, z = p.z - s.O.z, f = k.tick(dt, (m) => s.tiene(m)), a = k.i >= 0 ? this.h.lista[k.i] : null;
    for (const q of this.h.lista) { const m = `funde:${q.id}`; if (k.fase === "funde" && q === a) s.marcas.add(m); else s.marcas.delete(m); }
    const lejos = a ? Math.hypot(x - a.x, z - a.z) : 99;
    if (f === "aviso") { if (!this.avisado) { this.avisado = true; s.aviso(); } this.sirena = 0; gateSound("bolt", 3 + lejos * 0.3); } if (f === "funde") gateSound("slam", 2 + lejos * 0.25);
    if (k.fase === "aviso" && (this.sirena -= dt) <= 0) { this.sirena = 0.62; gateSound("unlock", 3 + lejos * 0.3); }
    this.pinta(dt); this.salpica(dt, k.k > 0.5 ? a : null); this.ruge(a ? k.k * Math.max(0.25, Math.min(1, 9 / Math.max(6, lejos))) : 0);
    if ((this.tVe -= dt) <= 0) { this.tVe = 0.12; this.ve = !!a && k.k > 0 && s.libre(x, p.y - s.O.y + 1.6, z, ...cerca(a, x, z)); }
    this.tapaVista(a && this.ve && dir ? deslumbra(a, k.k, x, z, dir.x, dir.z) : 0, a, x, z, dir);
  }
  private pinta(dt: number) {
    const { k } = this, a = k.i; const vibra = 0.88 + 0.12 * Math.sin(this.t * 61) * Math.sin(this.t * 23.3);
    this.l.forEach((q, i) => {
      const on = i === a ? k.k : 0, quiere = i === a && k.fase !== "calma" ? 1 : 0; q.baja += Math.max(-dt / 1.8, Math.min(dt / 2.2, quiere - q.baja)); q.el.position.y = q.h.y + (1 - q.baja) * 1.35; q.el.position.x = q.h.x + (on > 0.3 ? Math.sin(this.t * 67) * 0.012 : 0);
      // (el baño sigue al rojo cuando no funde, y también con el horno parado: es lo único que alumbra a oscuras)
      const c = 0.55 + on * 5.2 * vibra; q.luz.color.setRGB(c * 1.25, c * (0.36 + on * 0.34), c * (0.07 + on * 0.27)); const gira = i === a && k.fase !== "calma"; q.giro.color.setHex(0xffa21e).multiplyScalar(gira && Math.sin(this.t * 11) > -0.2 ? 3.2 : 0.16);
    });
    const u = this.s.c.uFuego.value, h = a >= 0 ? this.h.lista[a] : null; if (h && k.k > 0.01) { const [x, y, z] = arcoDe(h), O = this.s.O; u.set(x + O.x, y + O.y + 0.8, z + O.z, k.k * 7.5 * vibra); this.s.c.uFuegoC.value.set(ARCO.r, ARCO.g, ARCO.b); } else u.w = 0;
  }
  /** Chispas que saltan de la bóveda y de la puerta y caen botando. */
  private salpica(dt: number, a: Horno | null) {
    const l = this.vivas, suelo = (a ?? this.h.lista[0]).y; if (a && dt) { let n = dt * 46; while (n > 0 && l.length < NCH) { if (n < 1 && Math.random() > n) break; n--; const puerta = Math.random() < 0.55, w = Math.random() * 6.283; l.push(puerta ? { p: new THREE.Vector3(a.x + (Math.random() - 0.5), a.y + 2, a.z + 3.15), v: new THREE.Vector3((Math.random() - 0.5) * 3.4, 1 + Math.random() * 3, 2 + Math.random() * 4.5), t: 0.9 + Math.random() * 0.8 } : { p: new THREE.Vector3(a.x + Math.cos(w) * 1.1, a.y + 4.1, a.z + Math.sin(w) * 1.1), v: new THREE.Vector3(Math.cos(w) * 3, 3 + Math.random() * 4, Math.sin(w) * 3), t: 1 + Math.random() }); }
      const e = this.s.escena(); if (e && Math.random() < dt * 5 && settings.quality !== "low") animeFx(e).humo(V.set(a.x + (Math.random() - 0.5) * 2, a.y + 5, a.z + (Math.random() - 0.5) * 2).add(this.s.O), 1.5, 1, 0x4a3a30, 2.4, 0.1); }
    for (let i = l.length - 1; i >= 0; i--) { const q = l[i]; if ((q.t -= dt) <= 0) { l.splice(i, 1); continue; } q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < suelo + 0.03 && q.v.y < 0 && q.p.y > suelo - 0.6) { q.p.y = suelo + 0.03; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; } }
    this.ch.count = l.length; l.forEach((q, i) => { const v = q.v.length(); Q.setFromUnitVectors(EJE.set(0, 0, 1), V.copy(q.v).divideScalar(v || 1)); M.compose(q.p, Q, E.set(1, 1, Math.min(1.5, 0.15 + v * 0.13))); this.ch.setMatrixAt(i, M); }); if (l.length) this.ch.instanceMatrix.needsUpdate = true;
  }
  /** Velo de luz en pantalla: más claro hacia donde está el horno, y sin parpadeos. */
  private tapaVista(k: number, a: Horno | null, x: number, z: number, dir: THREE.Vector3 | null) {
    if (typeof document === "undefined") return; const e = (this.velo ??= (() => { const d = document.createElement("div"); d.id = "resplandor"; d.style.cssText = "position:fixed;inset:0;pointer-events:none;opacity:0"; const lienzo = [...document.querySelectorAll("canvas")].find((c) => c.clientWidth > innerWidth * 0.9); if (lienzo) lienzo.after(d); else document.body.append(d); /* (por debajo de los datos en pantalla) */ return d; })());
    let u = 50; if (a && dir) { const w = Math.atan2((a.x - x) * -dir.z + (a.z - z) * dir.x, (a.x - x) * dir.x + (a.z - z) * dir.z); u = 50 + Math.max(-1, Math.min(1, w / 0.8)) * 50; }
    const q = `${(k * 0.9).toFixed(2)}|${u.toFixed(0)}`; if (q === this.antes) return; this.antes = q; e.style.opacity = (k * 0.9).toFixed(2); if (k > 0) e.style.background = `radial-gradient(circle at ${u.toFixed(0)}% 40%, rgba(255,246,226,.98) 0, rgba(255,214,150,.86) 20vmax, rgba(255,150,60,.5) 46vmax, rgba(120,46,10,.24) 90vmax)`;
  }
  /** El arco de corriente alterna: zumbido grave a 100 Hz, rugido y crepitar. */
  private ruge(v: number) {
    if (v <= 0.01 && !this.rugido) return; try {
      const a = audio(), n = a.currentTime; if (!this.rugido) {
        const g = a.createGain(), b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const f = i / a.sampleRate, z = Math.abs(Math.sin(Math.PI * 100 * f)); d[i] = (Math.random() * 2 - 1) * (0.35 + 0.65 * z * z * z) + (Math.random() < 0.0016 ? (Math.random() - 0.5) * 5 : 0); }
        const s = a.createBufferSource(); s.buffer = b; s.loop = true; const lo = a.createBiquadFilter(); lo.type = "lowpass"; lo.frequency.value = 420; const hi = a.createBiquadFilter(); hi.type = "bandpass"; hi.frequency.value = 1700; hi.Q.value = 0.6; const gh = a.createGain(); gh.gain.value = 0.22; const o = a.createOscillator(); o.type = "sawtooth"; o.frequency.value = 50; const lo2 = a.createBiquadFilter(); lo2.type = "lowpass"; lo2.frequency.value = 240; const go = a.createGain(); go.gain.value = 0.35;
        s.connect(lo); lo.connect(g); s.connect(hi); hi.connect(gh); gh.connect(g); o.connect(lo2); lo2.connect(go); go.connect(g); g.gain.value = 0; g.connect(cueOut()); s.start(); o.start(); this.rugido = { g, fin: () => { s.stop(); o.stop(); g.disconnect(); } };
      } this.rugido.g.gain.setTargetAtTime(v * 0.42, n, 0.12); if (v <= 0.01 && this.k.i >= 0 && this.h.lista.every((_, i) => this.k.parado(i, (m) => this.s.tiene(m)))) { const r = this.rugido; r.g.gain.setTargetAtTime(0, n, 0.2); }
    } catch { /* sin audio */ }
  }
  quita() { this.velo?.remove(); this.velo = null; try { this.rugido?.fin(); } catch { /* ya parado */ } this.rugido = null; for (const q of this.h.lista) this.s.marcas.delete(`funde:${q.id}`); }
}
/** Punto del resplandor por el lado de quien mira (el centro lo tapa la propia cuba). */
const cerca = (h: Horno, x: number, z: number): [number, number, number] => { const d = Math.hypot(x - h.x, z - h.z) || 1; return [h.x + ((x - h.x) / d) * 3.7, h.y + 3.5, h.z + ((z - h.z) / d) * 3.7]; };
