// Lo que se rompe en un nivel con `rompible`: muebles, cristales, muros flojos y puertas. Los muebles y los cristales siguen
// fundidos con su sala (no cuestan nada) hasta que revientan: entonces se quitan sus vértices, su caja de choque y su blanco,
// y dejan cascotes. Los muros flojos y las puertas se abren por el guion, así que la gente pasa por el hueco nuevo.
import * as THREE from "three";
import type { Mueble, Nivel, Puerta, Ventana } from "../../data/niveles/tipos";
import type { Caja } from "./planta";
import type { Guion } from "./guion";
import type { Solido } from "./cajas";
import type { Montaje } from "./obra";

export type Clase = "madera" | "metal" | "cristal" | "muro";
/** Aguante en los mismos «puntos de castigo» que las coberturas (breakables.ts: fusil 13, escopeta 8 por posta, bomba 260). */
export function aguante(m: Pick<Mueble, "id">, c: Caja): number {
  if (DUROS.has(m.id)) return Infinity; if (m.id === "barrel") return 26;
  const v = (c.x1 - c.x0) * (c.y1 - c.y0) * (c.z1 - c.z0); return Math.round(Math.max(24, Math.min(300, 30 + v * 46)));
}
/** Lo que aguanta siempre: es lo que da forma al patio y a los pisos. */
const DUROS = new Set<string>(["container", "guias", "columna", "marcoEstanco", "cabina", "reserva", "elevator"]);
const MADERA = new Set<string>(["desk", "pallet", "pale", "cajas", "mostrador", "mesaJuntas", "barra", "mesaComer", "libreria", "sofa", "puesto", "cot", "fieldbed", "plant", "jardinera", "arbol", "bancos", "mesaLectura", "estanteSala", "librero", "fichero"]);
/** Lo que se rompe en un nivel con `enseres`: lo que un tiro rompería de verdad y no hace falta para jugar. */
const ENSERES = new Set<string>(["cajas", "pale", "desk", "puesto", "silla", "sofa", "mesaComer", "mesaJuntas", "mostrador", "libreria", "estanteria", "shelf", "archivador", "locker", "ropero", "armario", "plant", "jardinera", "bancos", "vending", "cart", "carro", "bin", "maleta", "barrel", "cot", "fieldbed", "taller", "mesaLectura", "fichero"]);
/** ¿Se rompe este mueble? Lo que aparece o se va con el guion no, ni lo que está bajo una pasarela o una boca de conducto: puede ser el paso para subir. */
export function enser(n: Pick<Nivel, "pasarelas" | "muebles">, m: Mueble): boolean {
  if (!ENSERES.has(m.id) || m.con || m.hasta) return false; const y = m.y ?? 0, M = 2.4;
  if (n.pasarelas.some((p) => p.y > y + 0.5 && p.y < y + 3.2 && m.x > Math.min(p.x0, p.x1) - M && m.x < Math.max(p.x0, p.x1) + M && m.z > Math.min(p.z0, p.z1) - M && m.z < Math.max(p.z0, p.z1) + M)) return false;
  return !n.muebles.some((q) => (q.id === "boca" || q.id === "conducto") && Math.hypot(q.x - m.x, q.z - m.z) < M);
}
export const claseDe = (id: string): Clase => (MADERA.has(id) ? "madera" : "metal");

export interface Escombrera { n: Nivel; O: THREE.Vector3; m: Montaje; guion: Guion; colliders: THREE.Box3[]; shootables: THREE.Object3D[];
  /** Saltan trozos de lo que ocupaba `caja` (con su polvo y su ruido). */ salta(caja: THREE.Box3, clase: Clase, desde: THREE.Vector3, fuerza: number, suelo: number): void; /** Un bidón: revienta y hiere alrededor. */ estalla(en: THREE.Vector3): void; /** Ya no choca. */ quita(c: Caja, b: THREE.Box3): void }
interface Rompible { de: Mueble | Ventana; clase: Clase; vida: number; cajas: { c: Caja; b: THREE.Box3; blanco: THREE.Mesh }[]; todo: THREE.Box3; roto: boolean }

export class Rotos {
  readonly l: Rompible[] = []; private readonly por = new Map<object, Rompible>(); private readonly muros: { d: Puerta; b: THREE.Box3; vida: number }[] = []; private readonly pend: { t: number; en: THREE.Vector3 }[] = [];
  constructor(private readonly s: Escombrera) {}
  /** ¿Este sólido es de algo que se rompe? */
  suyo(q: Solido): boolean { const n = this.s.n; if (!q.de || (!n.rompible && !n.enseres) || (!n.rompible && !("eje" in q.de) && !enser(n, q.de as Mueble))) return false; return "eje" in q.de ? !!(q.de as Ventana).rompe : aguante(q.de as Mueble, q.c) < Infinity; }
  alta(q: Solido, b: THREE.Box3, blanco: THREE.Mesh) {
    const de = q.de as Mueble | Ventana, cristal = "eje" in de; let r = this.por.get(de);
    if (!r) { r = { de, clase: cristal ? "cristal" : claseDe(de.id), vida: 0, cajas: [], todo: b.clone(), roto: false }; this.por.set(de, r); this.l.push(r); }
    r.vida += cristal ? 5 : aguante(de as Mueble, q.c); r.todo.union(b); r.cajas.push({ c: q.c, b, blanco }); const yo = r; blanco.userData.onShot = (p: THREE.Vector3, k = 22) => this.dale(yo, p, k, 0);
  }
  /** Una puerta o un muro flojo, con su blanco. */
  puerta(d: Puerta, b: THREE.Box3, blanco: THREE.Mesh) { if (d.tipo === "panel" ? !d.rompe : !this.s.n.rompible || !!d.cierre || d.tipo === "ascensor") return; const q = { d, b, vida: d.rompe ? 150 : d.tipo === "cristal" ? 12 : d.tipo === "carga" ? 900 : 170 }; this.muros.push(q); blanco.userData.onShot = (p: THREE.Vector3, k = 22) => this.abre(q, p, k, 0); }
  private abre(q: Rotos["muros"][number], p: THREE.Vector3, k: number, fuerza: number) {
    if (q.vida <= 0) return; q.vida -= k; if (q.vida > 0) return;
    this.s.guion.haz([{ hacer: "abrir", puerta: q.d.id }]); this.s.salta(q.b, q.d.rompe ? "muro" : q.d.tipo === "cristal" ? "cristal" : "metal", p, fuerza, q.d.y);
  }
  private dale(r: Rompible, p: THREE.Vector3, k: number, fuerza: number) {
    if (r.roto) return; r.vida -= k; if (r.vida > 0) return; r.roto = true; const { s } = this;
    for (const t of s.m.trozos.get(r.de) ?? []) { const a = t.m.geometry.attributes.position as THREE.BufferAttribute, x = a.getX(t.i), y = a.getY(t.i), z = a.getZ(t.i); for (let i = t.i; i < t.i + t.n; i++) a.setXYZ(i, x, y, z); a.addUpdateRange(t.i * 3, t.n * 3); a.needsUpdate = true; }
    for (const q of r.cajas) { s.quita(q.c, q.b); const i = s.shootables.indexOf(q.blanco); if (i >= 0) s.shootables.splice(i, 1); }
    s.salta(r.todo, r.clase, p, fuerza, r.todo.min.y); if ("id" in r.de && r.de.id === "barrel") this.pend.push({ t: 0.08, en: r.todo.getCenter(new THREE.Vector3()) });
  }
  /** Bala o golpe en un punto (de quien sea). */
  golpe(p: THREE.Vector3, k: number): boolean {
    const dentro = (b: THREE.Box3) => p.x > b.min.x - 0.12 && p.x < b.max.x + 0.12 && p.y > b.min.y - 0.12 && p.y < b.max.y + 0.12 && p.z > b.min.z - 0.12 && p.z < b.max.z + 0.12;
    for (const r of this.l) if (!r.roto && dentro(r.todo) && r.cajas.some((q) => dentro(q.b))) { this.dale(r, p, k, 0); return true; }
    for (const q of this.muros) if (q.vida > 0 && dentro(q.b)) { this.abre(q, p, k, 0); return true; } return false;
  }
  hay(p: THREE.Vector3, m = 0.35) { return this.l.some((r) => !r.roto && r.vida < 400 && r.todo.distanceToPoint(p) <= m) || this.muros.some((q) => q.vida > 0 && q.b.distanceToPoint(p) <= m); }
  /** Explosión: el cristal salta el doble de lejos. */
  onda(en: THREE.Vector3, r: number, k = 1) {
    const f = (b: THREE.Box3, R: number) => { const d = b.distanceToPoint(en); return d > R ? 0 : 300 * k * (1 - d / R) ** 1.2; };
    for (const q of [...this.l]) if (!q.roto) { const g = f(q.todo, q.clase === "cristal" ? r * 1.8 : r); if (g > 0) this.dale(q, en, g, 1); }
    for (const q of this.muros) if (q.vida > 0) { const g = f(q.b, r * 0.9) * 1.4; if (g > 0) this.abre(q, en, g, 1); }
  }
  /** Corte del disco a la altura de `en`. */
  corta(en: THREE.Vector3, r: number) { for (const q of [...this.l]) if (!q.roto && q.todo.distanceToPoint(en) < r * 0.6) this.dale(q, en, 200, 0.4); }
  /** ¿Sigue entero ese cristal? */
  entera(v: Ventana) { return !this.por.get(v)?.roto; }
  update(dt: number) { for (let i = this.pend.length - 1; i >= 0; i--) if ((this.pend[i].t -= dt) <= 0) { const [q] = this.pend.splice(i, 1); this.s.estalla(q.en); } }
}
