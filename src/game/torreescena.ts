// SHAFT//, el Descenso: escena de lo que hay en cada planta (torrecosas.ts): cofres con llave, santuario, el enemigo que
// lleva la llave, afijos de los élites y la condición de la planta. La usa Torre (torre.ts), que manda.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { maquinaParts, nucleoParts, puestoParts, santuarioParts, SANTUARIO_Y } from "./props/torreparts";
import { coverMeshes } from "./props/mesh";
import type { PropPart } from "./props/catalog";
import { SALAS } from "./torresalas";
import { AFIJO, AFIJOS, COFRES, afijosDe, type AfijoId, type CofreId, type Contenido, type TratoId } from "./torrecosas";
import type { PlantaLista, SitioCabina } from "./torreplanta";
import { TIENDAS } from "./torretiendas";

export interface EscenaHooks {
  origen: THREE.Vector3; colliders: THREE.Box3[];
  lista(): Dummy[]; crea(kind: string, at: THREE.Vector3): Dummy; suelo(x: number, z: number, y: number): number; jugador(): { pos: THREE.Vector3 };
  cofre(at: THREE.Vector3, color: number, yaw: number, cerrado: boolean): THREE.Group; quitaCofre(g: THREE.Group): void; explota(at: THREE.Vector3, radio: number, dano: number): void; esElite(k: string): boolean;
  nombre(d: Dummy, afijos: readonly string[]): void; di(key: string, p?: Record<string, string | number>): void; suena(que: "llave" | "santuario" | "aviso", at: THREE.Vector3): void;
}
interface Marcado { d: Dummy; afijos: AfijoId[]; llave: boolean; anillo: THREE.Mesh | null; copia: boolean; /** El del evento «Objetivo marcado». */ meta?: boolean; marca?: THREE.Mesh; vida: number; t: number; crias: Dummy[]; muerto: boolean }
export interface CofrePuesto { id: CofreId; g: THREE.Group }

interface Mueble { g: THREE.Group; caja: THREE.Box3; at: THREE.Vector3 }
export class EscenaPlanta {
  cofres: CofrePuesto[] = []; private altar: { g: THREE.Group; nucleo: THREE.Group; caja: THREE.Box3; at: THREE.Vector3 } | null = null; tratos: TratoId[] = []; private usado = false; private puesto: Mueble | null = null; private maquina: Mueble | null = null;
  private vistos = new WeakSet<Dummy>(); private marcados: Marcado[] = []; private n = 0; private t = 0;
  private bombas: { at: THREE.Vector3; t: number; g: THREE.Mesh }[] = []; private ecos: { k: string; at: THREE.Vector3; t: number }[] = []; private esEco = new WeakSet<Dummy>(); private siguienteCopia = false;
  constructor(private scene: THREE.Scene, private h: EscenaHooks, private c: Contenido, private floor: number, private nivel: number, private vidaExtra: number, p: PlantaLista) {
    const O = h.origen; p.cofres.forEach((s, i) => { const id = c.cofres[i]; if (!id) return; const D = COFRES[id], g = h.cofre(new THREE.Vector3(O.x + s.x, 0, O.z + s.z), D.color, Math.atan2(s.dx, s.dz), D.llaves > 0); g.userData.sala = p.boveda; this.cofres.push({ id, g }); });
    if (p.santuario && c.tratos.length) this.ponAltar(p.santuario); if (p.tienda && c.tienda) this.puesto = this.ponMueble("torre_puesto", p.tienda, puestoParts(), TIENDAS[c.tienda].color, 1.36, 0.58);
    if (p.especial && c.sala && c.sala !== "cebo") this.maquina = this.ponMueble("torre_maquina", p.especial, maquinaParts(c.sala), SALAS[c.sala].color, 0.6, 0.46);
  }
  /** Los tres cofres de la sala «cebo»: iguales, y uno es un robot. */
  ponCebo(s: SitioCabina, cebo: number) { const O = this.h.origen; for (let i = 0; i < 3; i++) { const o = (i - 1) * 2.6, at = new THREE.Vector3(O.x + s.x + s.dz * o, 0, O.z + s.z - s.dx * o); this.cofres.push({ id: i === cebo ? "cebo" : "verde", g: this.h.cofre(at, COFRES.verde.color, Math.atan2(s.dx, s.dz), false) }); } }
  /** El cebo se despierta: el cofre desaparece y sale el robot, que lleva una llave. */
  despierta(c: CofrePuesto) {
    this.h.quitaCofre(c.g); const d = this.h.crea("hound", c.g.position.clone()); this.vistos.add(d); if (this.vidaExtra) for (const l of d.layers) l.max = l.value = l.max * (1 + this.vidaExtra); this.pon(d, afijosDe(this.floor, Math.random), true); this.h.nombre(d, ["llavero"]); return d;
  }
  private ponMueble(nombre: string, s: SitioCabina, partes: PropPart[], color: number, ancho: number, fondo: number): Mueble {
    const g = new THREE.Group(), O = this.h.origen; g.name = nombre; g.position.set(O.x + s.x, 0, O.z + s.z); g.rotation.y = Math.atan2(s.dx, s.dz); g.add(...coverMeshes(partes, color)); this.scene.add(g); g.updateMatrixWorld(true);
    const at = g.position.clone(), lx = Math.abs(s.dx) > 0.5, a = lx ? fondo : ancho, b = lx ? ancho : fondo, caja = new THREE.Box3(new THREE.Vector3(at.x - a, 0, at.z - b), new THREE.Vector3(at.x + a, 2.7, at.z + b)); this.h.colliders.push(caja); return { g, caja, at };
  }
  private ponAltar(s: SitioCabina) {
    const g = new THREE.Group(), O = this.h.origen; g.name = "torre_santuario"; g.position.set(O.x + s.x, 0, O.z + s.z); g.rotation.y = Math.atan2(s.dx, s.dz); g.add(...coverMeshes(santuarioParts(), 0xb07cff));
    const nucleo = new THREE.Group(); nucleo.position.y = SANTUARIO_Y; nucleo.add(...coverMeshes(nucleoParts(), 0xb07cff)); g.add(nucleo); this.scene.add(g); g.updateMatrixWorld(true);
    const at = g.position.clone(), lx = Math.abs(s.dx) > 0.5, caja = new THREE.Box3(new THREE.Vector3(at.x - (lx ? 0.7 : 0.95), 0, at.z - (lx ? 0.95 : 0.7)), new THREE.Vector3(at.x + (lx ? 0.7 : 0.95), 2.4, at.z + (lx ? 0.95 : 0.7))); this.h.colliders.push(caja);
    this.altar = { g, nucleo, caja, at }; this.tratos = this.c.tratos;
  }
  /** Lo que tienes delante y se puede usar: un cofre cerrado o el santuario. */
  delante(): { tipo: "cofre"; cofre: CofrePuesto } | { tipo: "santuario" } | { tipo: "tienda" } | { tipo: "maquina" } | null {
    const p = this.h.jugador().pos; for (const c of this.cofres) if (!c.g.userData.open && c.g.userData.locked && c.g.position.distanceTo(p) < 2) return { tipo: "cofre", cofre: c };
    if (this.puesto && this.puesto.at.distanceTo(p) < 2.3) return { tipo: "tienda" };
    if (this.maquina && this.maquina.at.distanceTo(p) < 1.9) return { tipo: "maquina" };
    return this.altar && !this.usado && this.altar.at.distanceTo(p) < 2.5 ? { tipo: "santuario" } : null;
  }
  /** El cofre que se acaba de abrir en este punto (null: uno de los de siempre). */
  abierto(at: THREE.Vector3) { return this.cofres.find((c) => Math.hypot(c.g.position.x - at.x, c.g.position.z - at.z) < 0.5) ?? null; }
  gasta() { this.usado = true; if (this.altar) { this.altar.nucleo.visible = false; this.h.suena("santuario", this.altar.at); } }
  esCopia(d: Dummy) { return this.marcados.find((m) => m.d === d)?.copia ?? this.esEco.has(d); }

  update(dt: number) {
    this.t += dt; if (this.altar && !this.usado) { const n = this.altar.nucleo; n.rotation.y += dt * 0.9; n.position.y = SANTUARIO_Y + Math.sin(this.t * 1.7) * 0.03; }
    for (const c of this.cofres) if (c.id === "cebo" && c.g.visible) c.g.rotation.z = this.t % 5.5 < 0.28 ? Math.sin(this.t * 70) * 0.012 : 0; // (la pista: el cebo se estremece un instante cada pocos segundos)
    for (const d of this.h.lista()) if (d.alive && !this.vistos.has(d)) { this.vistos.add(d); if (d.kind.key !== "purgador" && !d.ally && !d.kind.boss) this.nuevo(d); }
    for (const m of this.marcados) this.paso(m, dt);
    if (this.marcados.some((m) => m.muerto)) this.marcados = this.marcados.filter((m) => !m.muerto);
    for (const b of this.bombas) { b.t -= dt; const k = 1 - Math.max(0, b.t) / AFIJO.volatil.espera; b.g.scale.setScalar(0.15 + 0.85 * k); (b.g.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.5 * Math.abs(Math.sin(k * k * 18)); if (b.t <= 0) { quita(b.g); this.h.explota(b.at, AFIJO.volatil.radio, AFIJO.volatil.dano * this.nivel); } }
    this.bombas = this.bombas.filter((b) => b.t > 0);
    for (const e of this.ecos) if ((e.t -= dt) <= 0) { this.siguienteCopia = true; const d = this.h.crea(e.k, e.at); this.vistos.add(d); this.siguienteCopia = false; this.esEco.add(d); for (const l of d.layers) l.max = l.value = l.max * AFIJO.eco.vida; this.h.nombre(d, ["eco"]); tinte(d, 0x3fd0ff); }
    this.ecos = this.ecos.filter((e) => e.t > 0);
  }
  private nuevo(d: Dummy) {
    this.n++; if (this.vidaExtra) for (const l of d.layers) l.max = l.value = l.max * (1 + this.vidaExtra);
    const llave = this.c.llaveros.includes(this.n), afijos = this.h.esElite(d.kind.key) ? afijosDe(this.floor, Math.random) : []; if (!llave && !afijos.length) return; this.pon(d, afijos, llave); this.h.nombre(d, [...(llave ? ["llavero"] : []), ...afijos]);
  }
  private pon(d: Dummy, afijos: AfijoId[], llave: boolean) {
    const m: Marcado = { d, afijos, llave, anillo: null, copia: false, vida: 1, t: 4, crias: [], muerto: false }; this.marcados.push(m);
    if (afijos.includes("acelerado") && d.chase) { d.chase.speed *= AFIJO.acelerado; d.chase.interval /= AFIJO.acelerado; }
    if (afijos.includes("pesado")) { for (const l of d.layers) l.max = l.value = l.max * AFIJO.pesado.vida; d.group.scale.multiplyScalar(AFIJO.pesado.talla); }
    m.anillo = anillo(llave ? 0xffcc44 : AFIJOS[afijos[0]].color, 0.62, 0.72); d.group.add(m.anillo); return m;
  }
  private paso(m: Marcado, dt: number) {
    const d = m.d, pos = d.group.position; if (!d.alive) { this.cae(m); return; } if (m.anillo) m.anillo.rotation.z += dt; if (m.marca) m.marca.rotation.y += dt * 1.6;
    const max = d.layers.reduce((a, l) => a + l.max, 0), v = d.layers.reduce((a, l) => a + l.value, 0) / max;
    if (m.afijos.includes("inestable") && m.vida - v >= AFIJO.inestable.vida) { m.vida = v; const a = Math.random() * Math.PI * 2, q = pos.clone().add(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(AFIJO.inestable.salto)); d.chase?.clamp?.(q); if (this.libre(q)) { this.h.suena("aviso", pos); q.y = this.h.suelo(q.x, q.z, pos.y + 0.6); pos.copy(q); } }
    if (m.afijos.includes("invocador") && d.chase && (m.t -= dt) <= 0) { m.t = AFIJO.invocador.cada; m.crias = m.crias.filter((x) => x.alive); for (let i = 0; i < AFIJO.invocador.n && m.crias.length < AFIJO.invocador.tope; i++) m.crias.push(this.cria("swarmling", pos, i, d)); }
  }
  /** Sitio libre de una sala, lejos del jugador pero dentro. */
  hueco(s: { x: number; z: number; w: number; d: number }, p: THREE.Vector3) {
    let best = new THREE.Vector3(s.x, 0, s.z), bd = -1;
    for (let i = 0; i < 40; i++) { const q = new THREE.Vector3(s.x + (Math.random() - 0.5) * (s.w - 3), 0, s.z + (Math.random() - 0.5) * (s.d - 3)); q.y = this.h.suelo(q.x, q.z, p.y + 0.6); const d = -Math.abs(Math.hypot(q.x - p.x, q.z - p.z) - 9); if ((bd === -1 || d > bd) && this.libre(q)) { bd = d; best = q; } }
    return best;
  }
  /** Evento «Objetivo marcado»: un élite con dos afijos y una marca encima. */
  marcado(at: THREE.Vector3, vida: number) {
    const d = this.h.crea("cyberelite", at); this.vistos.add(d); const l = Object.keys(AFIJOS) as AfijoId[], afijos = [0, 1].map(() => l.splice(Math.floor(Math.random() * l.length), 1)[0]);
    for (const c of d.layers) c.max = c.value = c.max * vida; const m = this.pon(d, afijos, false); m.meta = true; this.h.nombre(d, ["marcado", ...afijos]);
    // (un rombo que gira sobre su cabeza: se ve por encima de las coberturas sin tapar la vista)
    const marca = new THREE.Mesh(new THREE.OctahedronGeometry(0.1).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: 0xffb84a })); marca.position.y = 2.3; marca.name = "marca"; d.group.add(marca); m.marca = marca;
  }
  /** Evento «Cápsula caída»: un cofre sin llave en la sala. */
  premioEn(id: CofreId, at: THREE.Vector3, yaw: number) { const g = this.h.cofre(at.clone(), COFRES[id].color, yaw, false); this.cofres.push({ id, g }); return g; }
  capsula(at: THREE.Vector3, yaw: number) { this.cofres.push({ id: "verde", g: this.h.cofre(at.clone(), COFRES.verde.color, yaw, false) }); }
  alMarcado: (() => void) | null = null;
  /** Punto sin ninguna caja encima. */
  private libre(q: THREE.Vector3) { return !this.h.colliders.some((b) => q.x > b.min.x - 0.5 && q.x < b.max.x + 0.5 && q.z > b.min.z - 0.5 && q.z < b.max.z + 0.5 && b.max.y > q.y + 0.5 && b.min.y < q.y + 1.6); }
  private cria(k: string, pos: THREE.Vector3, i: number, madre: Dummy) { const q = pos.clone().add(new THREE.Vector3(i ? 1.1 : -1.1, 0, 0.4)); madre.chase?.clamp?.(q); const d = this.h.crea(k, this.libre(q) ? q : pos.clone()); this.vistos.add(d); if (d.chase && madre.chase?.clamp) d.chase.clamp = madre.chase.clamp; return d; }
  private cae(m: Marcado) {
    m.muerto = true; const d = m.d, pos = d.group.position.clone(); if (m.anillo) quita(m.anillo); if (m.marca) quita(m.marca); if (m.meta) this.alMarcado?.();
    if (m.llave) { this.alLlave?.(); this.h.suena("llave", pos); }
    if (m.afijos.includes("volatil")) { const g = anillo(AFIJOS.volatil.color, 0, AFIJO.volatil.radio); g.position.copy(pos).setY(pos.y + 0.06); this.scene.add(g); this.bombas.push({ at: pos.clone().setY(pos.y + 0.6), t: AFIJO.volatil.espera, g }); this.h.suena("aviso", pos); }
    if (m.afijos.includes("dividido")) for (let i = 0; i < AFIJO.dividido.n; i++) { const c = this.cria(d.kind.key, pos, i, d); for (const l of c.layers) l.max = l.value = l.max * AFIJO.dividido.vida; c.group.scale.multiplyScalar(AFIJO.dividido.talla); this.marcados.push({ d: c, afijos: [], llave: false, anillo: null, copia: true, vida: 1, t: 0, crias: [], muerto: false }); }
  }
  /** Baja en una planta con «Ecos»: vuelve una vez. */
  eco(d: Dummy) { if (this.c.condicion !== "ecos" || this.esCopia(d) || d.kind.boss || this.ecos.length > 5) return; this.ecos.push({ k: d.kind.key, at: d.group.position.clone(), t: AFIJO.eco.espera }); }
  alLlave: (() => void) | null = null;
  /** Sitio de la máquina de la planta y hacia dónde mira. */ get sitioMaquina() { return this.maquina ? { at: this.maquina.at, yaw: this.maquina.g.rotation.y } : null; }
  get creando() { return this.siguienteCopia; }
  quita() {
    for (const m of this.marcados) { if (m.anillo) quita(m.anillo); if (m.marca) quita(m.marca); } for (const b of this.bombas) quita(b.g); this.marcados = []; this.bombas = []; this.ecos = [];
    for (const m of [this.puesto, this.maquina]) if (m) { const i = this.h.colliders.indexOf(m.caja); if (i >= 0) this.h.colliders.splice(i, 1); m.g.removeFromParent(); m.g.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) x.geometry.dispose(); }); } this.puesto = this.maquina = null;
    if (this.altar) { const i = this.h.colliders.indexOf(this.altar.caja); if (i >= 0) this.h.colliders.splice(i, 1); this.altar.g.removeFromParent(); this.altar.g.traverse((o) => { const x = o as THREE.Mesh; if (x.isMesh) x.geometry.dispose(); }); this.altar = null; } this.cofres = [];
  }
}
function anillo(color: number, r0: number, r1: number) { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, r0 ? 6 : 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; return m; }
function quita(m: THREE.Mesh) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
/** Un eco: la misma figura, con la malla encendida en azul. */
export function tinte(d: Dummy, color: number) { const root = (d as unknown as { model?: { root: THREE.Object3D } }).model?.root; root?.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const f = (x: THREE.Material) => { const s = (x as THREE.MeshStandardMaterial).clone(); if (s.emissive) { s.emissive.set(color); s.emissiveIntensity = 0.55; } return s; }; m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); }); }
