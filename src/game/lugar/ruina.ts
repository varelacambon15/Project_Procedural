// Lo que se rompe en un nivel a mano: explosiones con su espera, fuego que quema y arcos eléctricos que saltan entre dos bornes.
// Qué puerta tapa el derrumbe o qué muro se abre lo dicen las marcas del guion; aquí solo se ve, se oye y hace daño.
import * as THREE from "three";
import type { Efecto, Nivel, Peligro } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { audio, cueOut } from "../audio";
import { resuena } from "../materia";
import type { Guion } from "./guion";

export interface Obrero { n: Nivel; O: THREE.Vector3; guion: Guion; yo: THREE.Vector3; escena(): THREE.Scene | null; fuego: THREE.Vector4; seVe(zona: string): boolean; dana(n: number): void; golpe(en: THREE.Vector3): void }
const NARANJA = 0xff7a1e, ARCO = 0x9fd4ff, V = new THREE.Vector3(), W = new THREE.Vector3();
/** Focos de un rectángulo de fuego: uno cada poco más de un metro. */
const focos = (p: Peligro): [number, number][] => { const w = p.x1 - p.x0, d = p.z1 - p.z0, i = Math.max(1, Math.round(w / 1.3)), k = Math.max(1, Math.round(d / 1.3)), l: [number, number][] = []; for (let a = 0; a < i; a++) for (let b = 0; b < k; b++) l.push([p.x0 + ((a + 0.5) * w) / i, p.z0 + ((b + 0.5) * d) / k]); return l; };
/** ¿Está activo un arco a los `t` segundos? Avisa medio segundo antes. */
export const faseArco = (p: Pick<Peligro, "cada" | "dura">, t: number): "quieto" | "avisa" | "salta" => { const c = p.cada ?? 3, d = p.dura ?? 1.2, u = t % c; return u < d ? "salta" : u > c - 0.55 ? "avisa" : "quieto"; };

export class Ruina {
  private readonly mechas: { t: number; al: Efecto[] }[] = []; private readonly l: { p: Peligro; f: [number, number][]; t: number; de: number; /** Segundos que le quedan (lo que prende por el camino). */ queda?: number }[]; private tDano = 0; private tSuena = 0; private tSopla = 0; private reloj = 0;
  constructor(private readonly s: Obrero) { this.l = (s.n.peligros ?? []).map((p, i) => ({ p, f: p.tipo === "fuego" ? focos(p) : [], t: i * 0.7, de: i * 0.7 })); }
  tras(s: number, al: Efecto[]) { this.mechas.push({ t: s, al }); }
  /** Explosión en un punto del nivel: se ve, sacude y, de cerca, hiere. */
  revienta(en: readonly number[], r: number, dano = 0) {
    const e = this.s.escena(), p = new THREE.Vector3(en[0], en[1], en[2]).add(this.s.O); if (e) { const fx = animeFx(e); fx.explosion(p, NARANJA, r); fx.escombro(p, r, 14, p.y - en[1] + 0.02); fx.humo(p, r * 0.8, 4, 0x2a2622, 3, 0.05); } this.s.golpe(p);
    const d = this.s.yo.distanceTo(V.set(en[0], en[1], en[2])); if (dano && d < r * 1.6) this.s.dana(Math.round(dano * (1 - d / (r * 2))));
  }
  /** Prende el suelo unos segundos (el chorreo de una cuchara). Donde ya arde, lo alarga. */
  prende(zona: string, x: number, y: number, z: number, r: number, s: number) {
    const ya = this.l.find((q) => q.queda !== undefined && Math.abs(q.p.y - y) < 0.5 && Math.hypot((q.p.x0 + q.p.x1) / 2 - x, (q.p.z0 + q.p.z1) / 2 - z) < r * 0.9); if (ya) { ya.queda = Math.max(ya.queda!, s); return; }
    this.l.push({ p: { tipo: "fuego", zona, x0: x - r, x1: x + r, z0: z - r, z1: z + r, y }, f: [[x + r * 0.4, z], [x - r * 0.4, z + r * 0.3], [x, z - r * 0.5]], t: 0, de: 0, queda: s });
  }
  /** ¿Arde ese punto por lo que ha ido cayendo? */
  arde(x: number, y: number, z: number, m = 0): boolean { return this.l.some(({ p, queda }) => queda !== undefined && Math.abs(p.y - y) < 1 && x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m); }
  activo(p: Peligro) { const g = this.s.guion; return (!p.con || g.tiene(p.con)) && !(p.sin && g.tiene(p.sin)); }
  update(dt: number) {
    this.reloj += dt; for (let i = this.mechas.length - 1; i >= 0; i--) if ((this.mechas[i].t -= dt) <= 0) { const [m] = this.mechas.splice(i, 1); this.s.guion.haz(m.al); }
    for (let i = this.l.length - 1; i >= 0; i--) { const q = this.l[i]; if (q.queda !== undefined && (q.queda -= dt) <= 0) { this.l.splice(i, 1); this.s.fuego.w = 0; } }
    if (!this.l.length) return; const e = this.s.escena(), { yo, O } = this.s; this.tDano -= dt; this.tSuena -= dt; this.tSopla -= dt; let luz = Infinity; this.s.fuego.w = 0;
    const cerca: { d: number; x: number; y: number; z: number; r: number }[] = [];
    for (const q of this.l) {
      const { p } = q; if (!this.activo(p)) { q.t = q.de; continue; } q.t += dt; const dx = Math.max(p.x0 - yo.x, 0, yo.x - p.x1), dz = Math.max(p.z0 - yo.z, 0, yo.z - p.z1), D = Math.hypot(dx, dz), junto = Math.abs(yo.y - p.y) < 1.7;
      if (p.tipo === "fuego") {
        if (D < 0.4 && junto && this.tDano <= 0) { this.tDano = 0.45; this.s.dana(6); }
        if (D < 26 && this.s.seVe(p.zona)) for (const [x, z] of q.f) cerca.push({ d: Math.hypot(x - yo.x, z - yo.z, (p.y - yo.y) * 0.6), x, y: p.y, z, r: 0.95 * Math.min(1, 0.4 + q.t * 0.5, 0.25 + (q.queda ?? 9) * 0.4) });
        continue;
      }
      const f = faseArco(p, q.t); if (f === "quieto" || D > 24) continue;
      if (p.tipo === "vapor") { // (chorro que sale de su rejilla: antes, un hilillo)
        const x = (p.x0 + p.x1) / 2 + O.x, z = (p.z0 + p.z1) / 2 + O.z, r = (p.x1 - p.x0) / 2; if (f === "salta" && D < 0.25 && junto && this.tDano <= 0) { this.tDano = 0.45; this.s.dana(8); }
        if (e && this.s.seVe(p.zona) && Math.random() < dt * (f === "salta" ? 15 : 5)) { const k = f === "salta" ? 1 : 0.3; for (let i = 0; i < (k === 1 ? 3 : 1); i++) animeFx(e).humo(V.set(x + (Math.random() - 0.5) * r, p.y + 0.3 + i * 0.8 * k, z + (Math.random() - 0.5) * r), r * (0.55 + i * 0.22) * (0.5 + k * 0.5), 1, 0xdfe8ee, 0.55, 0.62); }
        if (f === "salta" && D < 12 && this.tSopla <= 0) { this.tSopla = 0.3; const v = Math.min(1, 3 / Math.max(1.5, D)); try { const a = audio(); resuena(a, cueOut(), 2600, 1700, a.currentTime, 0.42, 0.09 * v, 0.7); } catch { this.tSopla = 1; } } continue;
      } const a = V.set(p.x0, p.y, p.z0).add(O), b = W.set(p.x1, p.y1 ?? p.y, p.z1).add(O);
      if (f === "avisa") { if (e && Math.random() < dt * 14) animeFx(e).descarga(Math.random() < 0.5 ? a : b, ARCO, 0.3, 2); continue; }
      if (e && Math.random() < dt * 26) animeFx(e).rayo(a, b, ARCO, { ancho: 0.035 + Math.random() * 0.03, vida: 0.12, ramas: 2, golpe: Math.random() < 0.25 });
      { const lx = p.x1 - p.x0, lz = p.z1 - p.z0, k = Math.max(0, Math.min(1, ((yo.x - p.x0) * lx + (yo.z - p.z0) * lz) / (lx * lx + lz * lz || 1))); if (Math.hypot(yo.x - p.x0 - lx * k, yo.z - p.z0 - lz * k) < 0.6 && Math.abs(yo.y - (p.suelo ?? 0)) < 1.6 && this.tDano <= 0) { this.tDano = 0.5; this.s.dana(9); } }
    }
    cerca.sort((a, b) => a.d - b.d);
    if (e) for (const c of cerca.slice(0, 9)) { const p = new THREE.Vector3(c.x, c.y, c.z).add(O); animeFx(e).llamas(p, NARANJA, c.r, dt, c.d > 14 ? 0.45 : 0.8); if (Math.random() < dt * 0.9) animeFx(e).humo(p.setY(p.y + 1.9), 0.9, 1, 0x2a2622, 2.4, 0.05); }
    const c = cerca[0]; if (c) { luz = c.d; const t = this.reloj; if (luz < 14) this.s.fuego.set(c.x + O.x, c.y + O.y + 0.9, c.z + O.z, Math.min(1, (14 - luz) / 6) * (0.95 + 0.16 * Math.sin(t * 11) + 0.12 * Math.sin(t * 23.7))); }
    if (c && c.d < 16 && this.tSuena <= 0) { this.tSuena = 0.16 + Math.random() * 0.12; const v = Math.min(1, 3 / Math.max(1.5, c.d)); try { const a = audio(), n = a.currentTime; resuena(a, cueOut(), 190 + Math.random() * 120, 120, n, 0.4, 0.1 * v, 0.9); if (Math.random() < 0.4) resuena(a, cueOut(), 1500 + Math.random() * 1800, 900, n, 0.03, 0.12 * v, 1.2); } catch { this.tSuena = 1; } }
  }
}
