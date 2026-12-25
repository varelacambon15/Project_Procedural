// Quien te acompaña en un nivel a mano: anda detrás de ti por la red de caminos, se para cuando te paras, dispara a lo que ve y
// nadie puede matarla. Si se queda sin camino (un salto, un derrumbe), aparece por donde has pasado cuando no la miras.
import * as THREE from "three";
import type { Acompana } from "../../data/niveles/tipos";
import type { Dummy } from "../dummies";
import type { Guion } from "./guion";
import { NORMAL } from "./planta";
import type { Red } from "./red";

export interface Escena { O: THREE.Vector3; red: Red; guion: Guion; yo: THREE.Vector3; pasa(id: number): boolean; libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean; nace(tipo: string, en: THREE.Vector3): Dummy; blancos(): Dummy[]; tira(d: Dummy, a: Dummy): void; mira(): number }
const CERCA = 2.7, LEJOS = 9, V = new THREE.Vector3();
export class Companera {
  readonly d: Dummy; private readonly paso = new THREE.Vector3(); private foe: Dummy | null = null; private tMira = 0; private tRuta = 0; private perdida = 0; private tFin = 0; private readonly migas: THREE.Vector3[] = []; private anda = false;
  constructor(private readonly q: Acompana, private readonly s: Escena) {
    const d = (this.d = s.nace(q.tipo, new THREE.Vector3(q.x, q.y, q.z).add(s.O))), [nx, nz] = NORMAL[q.mira], c = d.chase; d.group.rotation.y = Math.atan2(nx, nz); d.ally = true; d.invulnerable = true; d.alwaysBar = false; d.needsLos = false; (d as unknown as { toCore: boolean }).toCore = true; this.paso.copy(d.group.position);
    d.mayFire = () => !this.anda && !!this.foe?.alive;
    d.chase = { damage: 0, ...c, target: () => (!this.anda && this.foe?.alive ? this.foe.group.position : this.paso), speed: 4.4, range: 0.2, interval: 0.6, cd: 1, onAttack: () => { const v = this.foe; if (v?.alive && !this.anda) s.tira(d, v); } };
  }
  update(dt: number) {
    const { O, yo, red } = this.s, p = this.d.group.position, x = p.x - O.x, z = p.z - O.z, D = Math.hypot(yo.x - x, yo.z - z, (yo.y - p.y) * 1.5), u = this.migas[this.migas.length - 1]; if (!u || u.distanceTo(yo) > 0.8) { this.migas.push(yo.clone()); if (this.migas.length > 14) this.migas.shift(); }
    if ((this.tMira -= dt) <= 0) { this.tMira = 0.25; this.foe = null; let m = 17; for (const d of this.s.blancos()) { const c = d.group.position, l = Math.hypot(c.x - p.x, c.z - p.z, c.y - p.y); if (l < m && this.s.libre(x, p.y + 1.4, z, c.x - O.x, c.y + 1.3, c.z - O.z)) { m = l; this.foe = d; } } }
    this.anda = this.anda ? D > CERCA * 0.8 : D > (this.foe ? LEJOS : CERCA) * 1.25; const c = this.d.chase!; c.range = this.anda ? 0.2 : this.foe ? 18 : 0.2; c.speed = D > 8 ? 6.4 : 4.4;
    if (!this.anda) { this.paso.copy(p); this.perdida = 0; }
    else if ((this.tRuta -= dt) <= 0) {
      this.tRuta = 0.25; const de = { x, y: p.y, z }, a = { x: yo.x, y: yo.y, z: yo.z }; let t: { x: number; z: number } | null = red.derecho(de, a, (i) => this.s.pasa(i)) ? a : red.siguiente(de, a, (i) => this.s.pasa(i)); this.perdida = t ? Math.max(0, this.perdida - 0.1) : this.perdida + 0.25; t ??= { x, z }; this.paso.set(t.x + O.x, p.y, t.z + O.z);
    }
    if (D > 20) this.perdida += dt; if (this.perdida > 2.2) this.reaparece();
    // En la salida, los dos: se da por hecho en cuanto está cerca, y si tarda se la trae
    const [hx, hy, hz] = this.q.hasta; if (!this.s.guion.marcas.has(this.q.marca) && Math.hypot(yo.x - hx, yo.z - hz) < 2.2 && Math.abs(yo.y - hy) < 1.2) { this.tFin += dt; if (D < 5) this.s.guion.haz([{ hacer: "marca", id: this.q.marca }]); else if (this.tFin > 3) this.reaparece(true); }
  }
  /** La pone en una miga del camino que quede detrás de la vista. */
  private reaparece(ya = false) {
    const { yo, O, red } = this.s, g = this.s.mira(), fx = -Math.sin(g), fz = -Math.cos(g);
    for (let i = this.migas.length - 1; i >= 0; i--) { const m = this.migas[i], d = V.copy(m).sub(yo), l = Math.hypot(d.x, d.z); if (!ya && (l < 2.2 || (d.x * fx + d.z * fz) / (l || 1) > 0.1)) continue; if (ya && l < 1) continue; const k = red.nodo({ x: m.x, y: m.y, z: m.z }, 1); if (k < 0 || Math.abs(red.py[k] - yo.y) > 1.2) continue; this.d.group.position.set(red.px[k] + O.x, red.py[k], red.pz[k] + O.z); this.paso.copy(this.d.group.position); this.perdida = 0; return; }
    this.perdida = 1.6;
  }
}
