// Un nivel a mano en marcha: puertas que corren, aparatos, enemigos que aún no saben que has llegado, la corriente que vuelve, la
// consola que hay que aguantar y el ascensor. Lo monta raid.ts en lugar del mapa por semilla, con sus mismas listas de cajas,
// blancos y enemigos. La geometría es de obra.ts y lo que pasa, de guion.ts.
import * as THREE from "three";
import type { Aparato, Brazo, Cinta, Efecto, Encuentro, Estufa, Nivel, Pantalla, Puerta } from "../../data/niveles/tipos";
import type { CampaignRun } from "../campaignrun";
import type { FloorPlan, PlanExit, PlanMarks, PlanPose, PlanRect } from "../floorplan";
import type { RaidPlace } from "../ambdefs";
import type { Dummy } from "../dummies";
import { foeSounds, gateSound, uiSound } from "../audio";
import { disposeObject3D } from "../dispose";
import { enemyGround } from "../ground";
import { settings } from "../settings";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Guion } from "./guion";
import { monta, type Montaje, type PuertaMontada } from "./obra";
import { tx } from "./texto";
import { AL_REVES } from "./materiales";
import { huecoEn, NORMAL, type Caja } from "./planta";
import { Red } from "./red";
import { choquesDe, paradasDe, piezasDe } from "./cajas";
import { arrastre, BULTO, bultosEn, Montacargas, PASO_BULTO, posaBrazo } from "./maquinas";
import { Rodante } from "./vagonetas";
import { CorrederaMontada } from "./corredera";
import { CorreoMontado } from "./correo";
import { SelloMontado } from "./sello";
import { FranjaMontada } from "./franja";
import { batacazo, CaidaMontada } from "./caida";
import { LectorMontado } from "./lector";
import { apagado, ProyeccionMontada, suelosProyectados } from "./proyeccion";
import { GruaMontada } from "./grua";
import { HornosMontados } from "./hornos";
import { SilencioMontado, type Ruido } from "./silencio";
import { CadenaMontada } from "./cadena";
import { TrenMontado } from "./laminador";
import { EscoriaMontada } from "./escoria";
import { AireMontado } from "./aire";
import { TornoMontado } from "./torno";
import { horizonte } from "./horizonte";
import { remate } from "./remate";
import { Acecho } from "./acecho";
import { Companera } from "./acompana";
import { Ruina } from "./ruina";
import { Jefe, JefePrestado } from "./jefe";
import { Vigilancia } from "./vigilancia";
import { animeFx } from "../animefx";
import { bruma } from "./bruma";
import { Aguas, CUBRE, frenoAgua, lamina, VADO } from "./agua";
import * as P from "./piezas";
import { Rotos, type Clase } from "./rotos";
import type { Hueca } from "../projblock";

/** Lo que el lugar necesita de la incursión que lo aloja. */
export interface Anfitrion {
  O: THREE.Vector3; grupo: THREE.Group; colliders: THREE.Box3[]; shootables: THREE.Object3D[]; run: CampaignRun; tema: string;
  nace(tipo: string, en: THREE.Vector3): Dummy; toast(s: string): void; cura(n: number): void; /** Con la vida al máximo. */ entero(): boolean; dana(n: number): void; frio(si: boolean): void; /** Lo lleva hacia arriba (corriente de aire). */ sube?(v: number, dt: number): void; gira(y: number, k: number): void; golpe(en: THREE.Vector3): void; objetivo(): void; gana(): void; cofre(en: THREE.Vector3, giro: number): THREE.Group; /** Trozos, polvo y ruido de algo que se rompe. */ salta?(caja: THREE.Box3, clase: Clase, desde: THREE.Vector3, fuerza: number, suelo: number): void; /** Revienta un bidón. */ estalla?(en: THREE.Vector3): void; /** Pelea de un jefe del Shaft en ese rectángulo del mundo. */ prestado?(d: Dummy, sala: { x: number; z: number; w: number; d: number }): { update(dt: number): void; dobla(s: number): void } | null;
}
interface Hoja { p: PuertaMontada; box: THREE.Box3; molde: THREE.Mesh; k: number; solida: boolean; espera: number; sono: boolean }
interface Dormido { d: Dummy; chase: NonNullable<Dummy["chase"]>; e: string; ve: number }
const TIRA = new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.8 });
interface Vano { a: string; puerta: number; caja: THREE.Box3 }
const V1 = new THREE.Vector3(), M4 = new THREE.Matrix4(), PUNTAS = Array.from({ length: 8 }, () => new THREE.Vector4());
/** Junta las mallas quietas de un objeto que cuelgan del mismo sitio con el mismo material (las que tienen nombre se mueven o parpadean). */
function funde(o: THREE.Object3D) {
  for (const h of [...o.children]) if (!(h as THREE.Mesh).isMesh) funde(h);
  const por = new Map<THREE.Material, THREE.Mesh[]>(); for (const h of o.children) { const m = h as THREE.Mesh; if (m.isMesh && !m.name && !m.children.length && !Array.isArray(m.material)) (por.get(m.material) ?? por.set(m.material, []).get(m.material)!).push(m); }
  for (const [mat, l] of por) if (l.length > 1) { const g = mergeGeometries(l.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); })); if (!g) continue; const m = new THREE.Mesh(g, mat); m.receiveShadow = l[0].receiveShadow; m.castShadow = l[0].castShadow; for (const q of l) { q.geometry.dispose(); q.removeFromParent(); } o.add(m); }
}
const EN = (a: readonly number[]) => ({ x: a[0], y: a[1], z: a[2] });

const AVISO_LECTOR = { leido: { es: "Te ha leído: todos saben dónde estás", en: "You have been read: they all know where you are" }, otro: { es: "Está leyendo a otro: aprovecha", en: "It is reading someone else: go" } };
const AVISO_SELLO = { vuelven: { es: "La sala vuelve a como estaba: rompe el sello", en: "The room goes back to how it was: break the seal" }, cura: { es: "El sello te ha restaurado", en: "The seal has restored you" }, roto: { es: "Sello roto: lo que caiga aquí se queda caído", en: "Seal broken: what falls here stays down" } };
const AVISO_CORREO = { llega: { es: "Cápsula en la bandeja: devuélvela o apártate", en: "Capsule in the tray: send it back or get clear" }, devuelta: { es: "Devuelta al remitente", en: "Returned to sender" } };
const AVISO_SILENCIO = {
  primero: { es: "Esta sala cuenta el ruido. Dispara poco y espera, o golpea", en: "This room counts noise. Fire little and wait, or strike" }, lleno: { es: "Demasiado ruido: bajan las persianas y sale la guardia", en: "Too much noise: the shutters drop and the guard comes out" },
  abre: { es: "Vuelve el silencio. Suben las persianas", en: "Silence again. The shutters rise" }, reloj: { es: "El reloj da la hora. A la cuarta lo sabrán todos", en: "The clock strikes the hour. On the fourth, they will all know" },
};
const DUDA = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]] as const; // (el que está en un vano asoma a las dos salas)
export class Lugar {
  readonly m: Montaje; readonly guion: Guion; readonly red: Red; readonly raiz: THREE.Group;
  private readonly cajas: THREE.Box3[] = []; private readonly moldes: THREE.Mesh[] = []; private readonly hojas: Hoja[]; private readonly cubos = new Map<number, Caja[]>();
  private readonly aps: { a: Aparato; g: THREE.Group | null; pal?: THREE.Object3D; usos?: THREE.Mesh }[]; readonly cofres: THREE.Group[] = [];
  /** Cada zona, con los vanos por los que se ve la de al lado (y la puerta que lo cierra; −1 = hueco o cristal). */ private readonly vanos = new Map<string, Vano[]>();
  private readonly dormidos: Dormido[] = []; private readonly vivos = new Map<string, Dummy[]>(); private readonly porNacer: { e: Encuentro; i: number; t: number }[] = [];
  private tLuz = -1; private aguanta = 0; private ola = 0; private truenos: { t: number; k: "slam" | "bolt" | "unlock"; d: number }[] = [];
  private readonly fijos: { d: Dummy; x: number; z: number; ve: number; /** Asomado a una ventana: lo que recupera al dejarla. */ asoma?: { v: number; r: number; t: number; mueve?: () => boolean } }[] = []; private readonly mansas = new Set<Dummy>(); private readonly aliadas: { d: Dummy; foe: Dummy | null }[] = []; private tMira = 0; private traza: THREE.Mesh | null = null;
  private readonly pantallas: { p: Pantalla; rt: THREE.WebGLRenderTarget; cam: THREE.PerspectiveCamera; hecha: boolean; /** Sin cámara que dé imagen. */ muda?: boolean; m: THREE.Mesh }[]; private rodando = false; private tRueda = 0; private iRueda = 0;
  private zona = ""; private escena: THREE.Scene | null = null; readonly vistas = new Set<string>(); private readonly yo = new THREE.Vector3(); private readonly bandas: PlanRect[][];
  /** Planta del mapa a la que toca una altura. */
  private piso(y: number) { const l = this.n.alturas; if (!l) return y < 2 ? 0 : y < 5.9 ? 1 : 2; let k = 0; l.forEach((a, i) => { if (y > a - 1.2) k = i; }); return k; }
  /** Muebles, cristales, muros flojos y puertas que se rompen. */ readonly rotos: Rotos;
  constructor(readonly n: Nivel, private readonly h: Anfitrion) {
    const O = h.O; this.m = monta(n); this.guion = new Guion(n); this.raiz = this.m.raiz; this.raiz.position.copy(O); this.m.taller.c.uFoco.value.add(new THREE.Vector2(O.x, O.z)); h.grupo.add(this.raiz);
    // Choque y blancos: las mismas cajas para el jugador, los enemigos y las balas
    const caja3 = (c: Caja) => new THREE.Box3(new THREE.Vector3(c.x0, c.y0, c.z0).add(O), new THREE.Vector3(c.x1, c.y1, c.z1).add(O)), geo = (c: Caja) => new THREE.BoxGeometry(c.x1 - c.x0, c.y1 - c.y0, c.z1 - c.z0).translate((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, (c.z0 + c.z1) / 2);
    const lotes = new Map<string, THREE.BufferGeometry[]>(), molde = (g: THREE.BufferGeometry, suena: string) => { const k = new THREE.Mesh(g, TIRA); k.position.copy(O); k.userData.surface = suena; k.userData.sinFisica = true; k.updateMatrixWorld(true); this.moldes.push(k); h.shootables.push(k); return k; };
    this.rotos = new Rotos({ n, O, m: this.m, guion: this.guion, colliders: h.colliders, shootables: h.shootables, salta: (...a) => h.salta?.(...a), estalla: (en) => h.estalla?.(en), quita: (c, b) => {
      for (const l of [h.colliders, this.cajas]) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } for (const l of this.cubos.values()) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } } });
    for (const q of this.m.cajas) { const { c, suena, hueca } = q; if (this.rotos.suyo(q)) { const b: Hueca = caja3(c); this.cajas.push(b); h.colliders.push(b); this.cubo(c); this.rotos.alta(q, b, molde(geo(c), suena)); continue; } if (suena === "ropero") continue; /* (hueco por dentro: acecho.ts) */ const b: Hueca = caja3(c); this.cajas.push(b); h.colliders.push(b); if (hueca) { b.hueca = true; this.cubo(c); continue; } const k = `${suena}|${Math.floor((c.x0 + c.x1) / 24)}|${Math.floor((c.z0 + c.z1) / 24)}`; (lotes.get(k) ?? lotes.set(k, []).get(k)!).push(geo(c)); this.cubo(c); }
    for (const [k, l] of lotes) molde(mergeGeometries(l)!, k.split("|")[0]);
    { const s = this.m.obra.suelos.filter((q) => q.y === 0).map((q) => geo({ x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, y0: -0.2, y1: 0 })); if (s.length) molde(mergeGeometries(s)!, "hormigon"); }
    this.hojas = this.m.puertas.map((p) => { const box = caja3(p.caja); h.colliders.push(box); return { p, box, molde: molde(geo(p.caja), p.def.tipo === "cristal" ? "cristal" : "metal"), k: p.def.sin && !p.def.con ? 1 : 0, solida: true, espera: 0, sono: false }; }); for (const q of this.hojas) if (q.k) { for (const m of q.p.mallas) m.morphTargetInfluences![0] = 1; if (q.p.panel) q.p.panel.visible = false; }
    for (const q of this.hojas) this.rotos.puerta(q.p.def, q.box, q.molde);
    this.red = new Red(this.m.obra, [...this.m.cajas.map((q) => q.c), ...suelosProyectados(n)], this.m.puertas.map((p) => p.caja), undefined, paradasDe(n));
    enemyGround.at = (x, z, y) => this.suelo(x - O.x, z - O.z, y); enemyGround.climb = null;
    enemyGround.nav = (a, b) => {
      const p = { x: a.x - O.x, y: a.y, z: a.z - O.z }, cerca = Math.hypot(b.x - this.yo.x - O.x, b.z - this.yo.z - O.z) < 1.2, q = { x: b.x - O.x, y: cerca ? this.yo.y : a.y, z: b.z - O.z };
      if (this.red.derecho(p, q, this.pasa)) return null; const s = this.red.siguiente(p, q, this.pasa); return s ? { x: s.x + O.x, z: s.z + O.z } : { x: a.x, z: a.z };
    };
    // Aparatos a la vista
    this.aps = n.aparatos.map((a) => { const [nx, nz] = NORMAL[a.mira], partes = a.forma && a.forma !== "nada" ? P.aparato(a.forma) : []; if (a.usos) { const usos = P.pilotosCabina(a.usos); usos.position.set(a.x, a.y, a.z); usos.rotation.y = Math.atan2(nx, nz); usos.userData.noMerge = usos.userData.noBlock = true; this.zg(a.zona).add(usos); this.marcaUsos(usos, a.usos); return { a, g: null, usos }; } if (!partes.length) return { a, g: null }; const g = this.m.suelta(partes, a.x, a.y, a.z, Math.atan2(nx, nz), true); this.zg(a.zona).add(g);
      let pal: THREE.Object3D | undefined; if (a.forma === "palanca") { pal = this.m.suelta(P.manivela(), a.x, a.y, a.z, Math.atan2(nx, nz), true); g.add(pal); pal.position.set(0, 0.02, 0.15); pal.rotation.set(0.95, 0, 0); } else if (a.forma === "valvula") { pal = this.m.suelta(P.rueda(), a.x, a.y + 1.12, a.z, 0, true); g.add(pal); pal.position.set(0, 1.12, 0); pal.visible = false; } return { a, g, pal }; });
    for (const q of piezasDe({ ...n, muebles: n.muebles.filter((m) => m.con || m.hasta) }, this.m.obra)) { const g = this.m.suelta(q.partes, q.m.x, q.m.y ?? 0, q.m.z, q.m.giro ?? 0, true, q.m.accent); g.visible = !q.m.con; this.zg(q.m.zona).add(g); this.prendidos.push({ g, con: q.m.con, hasta: q.m.hasta }); }
    for (const c of n.cofres) this.cofres.push(h.cofre(new THREE.Vector3(c.x, c.y ?? 0, c.z).add(O), c.giro ?? 0)); n.cofres.forEach((c, i) => { if (c.con) { const q = this.cofres[i], g = c.giro ?? 0; q.userData.locked = true; q.userData.sale = q.position.clone().add(new THREE.Vector3(Math.sin(g) * 0.95, 0.8, Math.cos(g) * 0.95)); /* (lo que da sale por delante del armario, no encima) */ } }); for (const c of this.cofres) funde(c); this.pantallas = (n.pantallas ?? []).map((p) => this.monta(p));
    this.vecinas(); this.bandas = (n.alturas ?? [0, 1, 2]).map((_, i) => i).map((piso) => this.planoDe(piso));
    this.montaMaquinas(caja3, geo, molde); this.montaVagonetas(caja3, geo, molde);
    for (const q of n.gruas ?? []) this.gruas.push(new GruaMontada(q, { n, O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, molde, geo, gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), escena: () => this.escena, dana: h.dana, golpe: h.golpe, cabe: (p, x, z) => this.cabe(p, x, z), cambia: () => this.cierra(), haz: (l) => this.guion.haz(l), prende: (...q) => this.ruina.prende(...q), arde: (x, y, z) => this.ruina.arde(x, y, z), suelo: (x, y, z) => { let b = huecoEn(this.m.obra, x, 0.5, z)?.y0 ?? huecoEn(this.m.obra, x, y, z)?.y0 ?? 0; for (const w of n.pasarelas) if (w.y < y && w.y > b && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) b = w.y; return b; } })); if (this.gruas.length) this.cierra();
    for (const q of n.corredizos ?? []) this.corredizos.push(new CorrederaMontada(q, { n, O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, choques: h.colliders, molde, geo, gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), dana: h.dana, cambia: () => this.cierra() })); if (this.corredizos.length) this.cierra();
    for (const q of n.tornos ?? []) this.tornos.push(new TornoMontado(q, { O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), escena: () => this.escena, haz: (l) => this.guion.haz(l) }));
    if (n.corrientes || n.humos) this.aire = new AireMontado(n.corrientes ?? [], n.humos ?? [], { O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), cabe: (p, x, z) => this.cabe(p, x, z), sube: (v, dt) => h.sube?.(v, dt) });
    for (const q of n.laminadores ?? []) this.laminadores.push(new TrenMontado(q, { O, m: this.m, c: this.m.taller.c, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), escena: () => this.escena, dana: h.dana, cabe: (p, x, z) => this.cabe(p, x, z), cambia: () => this.cierra() }));
    for (const q of n.escorias ?? []) this.escorias.push(new EscoriaMontada(q, { O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, molde, geo, gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), escena: () => this.escena, dana: h.dana, cambia: () => this.cierra() })); if (this.escorias.length) this.cierra();
    for (const q of n.cadenas ?? []) this.cadenas.push(new CadenaMontada(q, { O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, molde, geo, gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), dana: h.dana, cabe: (p, x, z) => this.cabe(p, x, z), cambia: () => this.cierra() })); if (this.cadenas.length) this.cierra();
    if (n.hornos) this.hornos = new HornosMontados(n.hornos, { n, O, m: this.m, c: this.m.taller.c, marcas: this.guion.marcas, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), escena: () => this.escena, libre: (...q) => this.libre(...q), aviso: () => h.toast(tx({ es: "Horno a punto de fundir. Mientras funde no te oyen, y quien lo mira no ve", en: "Furnace about to melt. While it melts they can't hear you, and anyone facing it can't see" })) });
    for (const q of n.proyecciones ?? []) this.proyecciones.push(new ProyeccionMontada(q, { n, O, m: this.m, tiene: (m) => this.guion.tiene(m), zg: (z) => this.zg(z), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, molde, geo, cambia: () => this.cierra() })); if (this.proyecciones.length) this.cierra();
    for (const q of n.lectores ?? []) this.lectores.push(new LectorMontado(q, { O, m: this.m, zg: (z) => this.zg(z), tiene: (m) => this.guion.tiene(m), haz: (e) => this.guion.haz(e), gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), alerta: () => { for (const s of [...this.dormidos]) if (this.n.zonas[q.zona] && s.d.group.position.distanceTo(this.yo.clone().add(O)) < 32) this.despierta(s.e); }, aviso: (k) => h.toast(tx(AVISO_LECTOR[k])) }));
    for (const q of n.caidas ?? []) this.caidas.push(new CaidaMontada(q, { n, O, m: this.m, zg: (z) => this.zg(z), tiene: (m) => this.guion.tiene(m), marca: (m) => this.guion.haz([{ hacer: "marca", id: m }]), caja: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, molde, geo, shootables: h.shootables, gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), dana: h.dana, revienta: (x, y, z) => this.guion.haz([{ hacer: "ruido", en: [x, y, z], r: 14 }]), cambia: () => this.cierra() })); if (this.caidas.length) this.cierra();
    for (const q of n.franjas ?? []) this.franjas.push(new FranjaMontada(q, { n, O, zg: (z) => this.zg(z), tiene: (m) => this.guion.tiene(m), shootables: h.shootables }));
    for (const q of n.sellos ?? []) { const de = (id: string) => n.encuentros.find((e) => e.id === id)!, faltan = (id: string) => { const e = de(id), v = (this.vivos.get(id) ?? []).filter((d) => d.alive); return this.vivos.has(id) ? e.tropa.map((_, i) => i).filter((i) => !v.some((d) => this.puesto.get(d) === i)) : []; };
      this.sellos.push(new SelloMontado(q, { O, m: this.m, zg: (z) => this.zg(z), tiene: (m) => this.guion.tiene(m), haz: (e) => this.guion.haz(e), falta: (id) => faltan(id).length > 0, restaura: (id) => { const e = de(id), l = faltan(id); for (const i of l) { this.nace(e, i, false); const d = this.vivos.get(id)!.at(-1)!; if (this.escena) animeFx(this.escena).haz(d.group.position.clone().setY(d.group.position.y + 5), d.group.position.clone(), 0xffb648, 0.35, 0.5); } return l.length; }, cura: () => this.guion.haz([{ hacer: "vida", n: 999 }]), escena: () => this.escena, aviso: (k) => h.toast(tx(AVISO_SELLO[k])) })); }
    if (n.correo) this.correo = new CorreoMontado(n.correo, { O, m: this.m, zg: (z) => this.zg(z), raiz: this.raiz, tiene: (m) => this.guion.tiene(m), haz: (e) => this.guion.haz(e), gente: () => [...this.vivos.values()].flat().filter((d) => d.alive), aviso: (k) => h.toast(tx(AVISO_CORREO[k])) });
    if (n.silencio) this.silencio = new SilencioMontado(n.silencio, { O, zg: (z) => this.zg(z), tiene: (m) => this.guion.tiene(m), haz: (e) => this.guion.haz(e), aviso: (k) => h.toast(tx(AVISO_SILENCIO[k])) });
    if (n.horizonte) this.raiz.add(horizonte(n)); if (n.remate) this.raiz.add(remate(n.remate, n.cielo === "noche", n.sol));
    if (n.caza) this.acecho = new Acecho({ n, O, m: this.m, red: this.red, guion: this.guion, run: h.run, yo: this.yo, zg: (z) => this.zg(z), pasa: (id) => this.pasa(id) && !this.m.puertas[id].def.refugio, libre: (...q) => this.libre(...q), choca: (c) => { const b = caja3(c); this.cajas.push(b); h.colliders.push(b); return b; }, nace: h.nace, toast: h.toast, dana: h.dana, gira: h.gira, escena: () => this.escena });
    for (const e of n.encuentros) if (e.puesto) e.tropa.forEach((_, i) => this.nace(e, i, true));
    this.ruina = new Ruina({ n, O, guion: this.guion, yo: this.yo, escena: () => this.escena, fuego: this.m.taller.c.uFuego.value, seVe: (z) => this.zg(z).visible, dana: h.dana, golpe: h.golpe });
    if (n.jefe?.prestado) { const j = n.jefe, q = j.prestado!; this.jefe = new JefePrestado(j, { guion: this.guion, vivos: () => this.vivos.get(j.encuentro) ?? [], pelea: (d) => h.prestado?.(d, { x: O.x + (q.x0 + q.x1) / 2, z: O.z + (q.z0 + q.z1) / 2, w: q.x1 - q.x0, d: q.z1 - q.z0 }) ?? null }); } else if (n.jefe) { const j = n.jefe; this.jefe = new Jefe(j, { O, guion: this.guion, yo: this.yo, escena: () => this.escena, vivos: () => this.vivos.get(j.encuentro) ?? [], dana: h.dana, golpe: h.golpe, prende: (x, y, z, r, s) => this.ruina.prende(n.encuentros.find((e) => e.id === j.encuentro)!.zona, x, y, z, r, s) }); }
    if (n.vigilancia) this.ojos = new Vigilancia(n.vigilancia, { O, guion: this.guion, yo: this.yo, shootables: h.shootables, suelta: this.m.suelta, zg: (z) => this.zg(z), escena: () => this.escena, toast: h.toast, libre: (...q) => this.libre(...q), sinSenal: (i) => { const q = this.pantallas[i]; if (q) q.muda = true; } });
    if (n.acompana) this.comp = new Companera(n.acompana, { O, red: this.red, guion: this.guion, yo: this.yo, pasa: this.pasa, libre: (...q) => this.libre(...q), nace: h.nace, mira: () => this.rumbo, blancos: () => [...this.vivos.values()].flat().filter((d) => d.alive && d.chase && !this.mansas.has(d)), tira: (d, v) => { const de = d.center.setY(d.group.position.y + 1.3), en = v.center; this.linea(de, en); foeSounds()?.fire(d); v.damage(Math.max(4, v.maxHp * (v.kind.boss ? 0.005 : 0.045)), null, false, en); } });
    if (n.aguas?.length) this.inunda(); if (n.estufas) this.hiela();
    this.m.luz(-1, 0);
  }
  /** El que te sigue, los escondites y lo que suena (niveles con `caza`). */ private acecho: Acecho | null = null;
  /** Lo que arde, salta o revienta. */ private readonly ruina: Ruina; /** Quien te acompaña. */ private comp: Companera | null = null; private jefe: Jefe | JefePrestado | null = null; readonly ojos: Vigilancia | null = null;
  /** Tornos de taller. */ readonly tornos: TornoMontado[] = []; /** Corrientes y humo. */ readonly aire: AireMontado | null = null;
  /** Trenes de laminación. */ readonly laminadores: TrenMontado[] = [];
  /** Escoria que se vuelca. */ readonly escorias: EscoriaMontada[] = [];
  /** Cadenas de moldes. */ private readonly cadenas: CadenaMontada[] = [];
  /** Hornos que funden por turnos. */ private hornos: HornosMontados | null = null; /** El sitio que cuenta el ruido. */ private silencio: SilencioMontado | null = null; private bajo = false;
  /** Quien juega ha hecho ruido (main.ts): un golpe, un tiro o algo que revienta. */
  ruido(r: Ruido, clase?: string) { this.bajo = r === "callado"; this.silencio?.suena(r, clase); }
  private tiros = -1; private readonly paso0 = new THREE.Vector3(Infinity); private anda = 0; private readonly mirada = new THREE.Vector3(0, 0, -1);
  /** Lo que enseñan los proyectores. */ readonly proyecciones: ProyeccionMontada[] = []; /** Brazos que leen los pasillos. */ readonly lectores: LectorMontado[] = []; /** Cargas colgadas. */ readonly caidas: CaidaMontada[] = []; private alto = -1e9; /** Bloques negros que se corren. */ readonly franjas: FranjaMontada[] = []; /** Lo que devuelve su sala a como estaba. */ readonly sellos: SelloMontado[] = []; /** Qué puesto de su encuentro ocupa cada uno. */ private readonly puesto = new WeakMap<Dummy, number>(); /** Tubos con cápsulas. */ correo: CorreoMontado | null = null; /** Cajones y armarios sobre raíles. */ readonly corredizos: CorrederaMontada[] = [];
  /** Puentes grúa con sus cargas. */ readonly gruas: GruaMontada[] = [];
  // ---------- Agua ----------
  readonly aguas: Aguas | null = null; private readonly laminas: THREE.Mesh[] = []; private readonly antes = new THREE.Vector3(Infinity); private ahogo = 0; private tAgua = 0; private niebla: { c: number; n: number; f: number } | null = null;
  private inunda() {
    const l = this.n.aguas!, c = this.m.taller.c, O = this.h.O, tope = (id: string, y: number) => Math.max(y, ...[...this.n.aparatos, ...this.n.disparadores, ...this.n.encuentros].flatMap((q) => q.al ?? []).concat((this.n.juntos ?? []).flatMap((q) => q.al)).flatMap((e) => (e.hacer === "agua" && e.id === id ? e.fases.map((f) => f[0]) : [])));
    (this as { aguas: Aguas }).aguas = new Aguas(l);
    l.forEach((b, i) => { c.uAguaR.value[i].set(b.x0 + O.x, b.z0 + O.z, b.x1 + O.x, b.z1 + O.z); c.uAguaY.value[i].set(b.y, b.fondo, tope(b.id, b.y), b.halo ?? 0.06); const m = lamina(b, this.n.lamparas, c.uTa); (m.material as THREE.ShaderMaterial).uniforms.uOrigen.value.copy(O); this.laminas.push(m); this.zg(b.zona).add(m); }); this.marea();
  }
  /** Pone cada lámina a su altura y cierra a los enemigos lo que ya cubre. */
  private marea() {
    const a = this.aguas!; a.l.forEach((b, i) => { this.laminas[i].position.y = a.y[i]; this.laminas[i].visible = a.y[i] > b.fondo + 0.02; this.m.taller.c.uAguaY.value[i].x = a.y[i]; });
    this.cierra();
  }
  /** Nodos de la red por los que ahora no se pasa: lo que cubre el agua las paradas donde no está el montacargas y las vagonetas paradas. */
  /** Donde hay un hueco de verdad, caerse duele: cuenta desde lo más alto hasta donde se para. */
  private despena(p: THREE.Vector3) { const y = p.y, cae = y < this.yAntes - 0.02; this.yAntes = y; if (cae) return; const d = batacazo(this.alto - y); this.alto = y; if (d > 0 && d < 400) this.h.dana(d); }
  private yAntes = 0;
  private cierra() {
    const a = this.aguas, r = this.red, h = (r.hondos ??= new Uint8Array(r.px.length));
    for (let k = 0; k < h.length; k++) h[k] = (a && a.hondo(r.px[k], r.py[k], r.pz[k]) > VADO) || this.platas.some((p) => r.py[k] > 0.3 && p.k.dentro(r.px[k], r.pz[k]) && p.k.p.paradas.some((y) => Math.abs(y - r.py[k]) < 0.05) && (p.k.mueve || Math.abs(p.k.y - r.py[k]) > 0.3)) || (r.py[k] < 0.3 && this.platas.some((p) => p.k.y < 0.5 && !p.k.p.auto && !p.k.p.paradas.some((y) => y < 0.5) && p.k.dentro(r.px[k], r.pz[k]))) /* (un tramo caído: no se cruza por los hierros) */ || (!!this.n.proyecciones && apagado(this.n.proyecciones, (m) => this.guion.tiene(m), r.px[k], r.py[k], r.pz[k])) || this.proyecciones.some((q) => q.tapa(r.px[k], r.py[k], r.pz[k])) || this.caidas.some((q) => q.tapa(r.px[k], r.py[k], r.pz[k])) || this.corredizos.some((c) => c.k.cierra(r.px[k], r.py[k], r.pz[k])) || this.gruas.some((g) => g.k.cierra(r.px[k], r.py[k], r.pz[k])) || this.cadenas.some((c) => c.cierra(r.px[k], r.py[k], r.pz[k])) || this.escorias.some((c) => c.k.cierra(r.px[k], r.py[k], r.pz[k])) || this.laminadores.some((c) => c.k.cierra(r.px[k], r.py[k], r.pz[k])) || (r.py[k] < 0.3 && this.trenes.some((t) => t.k.v === 0 && t.k.dentro(r.px[k], r.pz[k], 0.3))) ? 1 : 0;
  }
  // ---------- Frío ----------
  private readonly brasas: { e: Estufa; k: number; si: boolean; m: THREE.Mesh | null }[] = []; private avisoFrio = false; private helado = false; private tTurno = 0; private escarcha: HTMLElement | null = null;
  private encendida({ con, turno }: Estufa) { if (turno && this.guion.tiene(turno.con)) return Math.floor(this.tTurno / turno.cada) % turno.n === turno.i; return con ? con.some((c) => this.guion.tiene(c)) : !turno; }
  private hiela() {
    for (const e of this.n.estufas!) { let m: THREE.Mesh | null = null; if (!e.sala) { m = new THREE.Mesh(P.resistencias(), new THREE.MeshBasicMaterial({ color: 0xff6a22 })); m.position.set(e.x, e.y, e.z); m.rotation.y = this.n.muebles.find((q) => q.id === "estufa" && Math.hypot(q.x - e.x, q.z - e.z) < 0.3)?.giro ?? 0; m.userData.noMerge = m.userData.noBlock = true; this.zg(e.zona).add(m); } const si = this.encendida(e); this.brasas.push({ e, k: si ? 1 : 0, si, m }); }
    for (const b of this.n.bruma ?? []) this.zg(b.zona).add(bruma(b, this.m.taller.c, this.h.O)); this.calienta(0, this.yo);
  }
  private calienta(dt: number, p: THREE.Vector3) {
    const O = this.h.O, c = this.m.taller.c, x = p.x - O.x, z = p.z - O.z; let calor = false; c.uTa.value += dt; if (this.n.estufas!.some((e) => e.turno && this.guion.tiene(e.turno.con))) this.tTurno += dt;
    this.brasas.forEach((q, i) => {
      const { e } = q, si = this.encendida(e), d = Math.hypot(x - e.x, z - e.z); if (si !== q.si) { q.si = si; if (si && !e.sala) gateSound("unlock", d * 0.6); } q.k = Math.max(0, Math.min(1, q.k + (si ? dt / 1.8 : -dt / 1.6)));
      if (q.m) (q.m.material as THREE.MeshBasicMaterial).color.setRGB(0.07 + 2.6 * q.k * (0.94 + 0.06 * Math.sin(c.uTa.value * 23 + i * 2)), 0.065 + 0.62 * q.k, 0.065 + 0.04 * q.k);
      c.uEstufa.value[i]?.set(e.x + O.x, e.y + O.y + 0.6, e.z + O.z, e.radio * q.k * (e.sala ? -1 : 1)); if (q.k > 0.5 && d < e.radio && Math.abs(p.y - e.y) < 2.2) calor = true;
    });
    if (!dt || !calor === this.helado) return; this.helado = !calor; this.h.frio(this.helado); this.empana(this.helado);
    if (this.helado && !this.avisoFrio) { this.avisoFrio = true; this.h.toast(tx({ es: "Bajo cero: solo recuperas vida junto a una estufa encendida", en: "Below zero: you only recover health near a lit heater" })); }
  }
  /** Escarcha en los bordes de la pantalla mientras se está en el frío. */
  private empana(si: boolean) {
    if (typeof document === "undefined") return; const e = (this.escarcha ??= (() => { const d = document.createElement("div"); d.id = "escarcha"; d.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;transition:opacity 1.2s;box-shadow:inset 0 0 14vmin 1vmin rgba(176,208,226,.34)"; document.body.append(d); return d; })()); e.style.opacity = si ? "1" : "0";
  }
  // ---------- Cintas y montacargas ----------
  private readonly platas: { k: Montacargas; g: THREE.Group; cajas: { b: THREE.Box3; y0: number; y1: number }[]; molde: THREE.Mesh; al: Efecto[] }[] = [];
  private readonly brazos: { b: Brazo; t: number; v: number; carro: THREE.Group; mastil: THREE.Group; muneca: THREE.Group; pinza: THREE.Group; cartucho: THREE.Group; i: number }[] = [];
  private readonly corre: { c: Cinta; t: number; v: number; tiras: THREE.InstancedMesh[]; bultos: THREE.InstancedMesh[]; cajas: { b: THREE.Box3; m: THREE.Mesh }[] }[] = [];
  private montaMaquinas(caja3: (c: Caja) => THREE.Box3, geo: (c: Caja) => THREE.BufferGeometry, molde: (g: THREE.BufferGeometry, s: string) => THREE.Mesh) {
    const alX = (c: Cinta) => c.hacia === "e" || c.hacia === "o", varios = (g: THREE.Group, n: number, z: string) => g.children.map((q) => { const o = q as THREE.Mesh, i = new THREE.InstancedMesh(o.geometry, o.material, n); i.frustumCulled = false; i.userData.noMerge = i.userData.noBlock = true; this.zg(z).add(i); return i; });
    for (const c of this.n.cintas ?? []) {
      const x = alX(c), l = x ? c.x1 - c.x0 : c.z1 - c.z0, w = x ? c.z1 - c.z0 : c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, n = Math.ceil(l / PASO_BULTO) + 1, giro = x ? 0 : Math.PI / 2;
      this.corre.push({ c, t: 0.8, v: 0, /* (parados, los bultos quedan lejos de las bocas: nadie se encaja entre uno y otra) */ tiras: varios(this.m.suelta(P.travesano(w), cx, c.y, cz, giro), Math.ceil(l / 0.5) + 1, c.zona), bultos: c.bultos ? varios(this.m.suelta(P.bultoCinta(), cx, c.y, cz, giro), n, c.zona) : [],
        cajas: c.bultos ? Array.from({ length: n }, () => { const q = { x0: -BULTO.r, x1: BULTO.r, z0: -BULTO.r, z1: BULTO.r, y0: 0, y1: BULTO.h }, b = caja3({ ...q, y0: -99, y1: -98 }), m = molde(geo(q), "metal"); this.cajas.push(b); this.h.colliders.push(b); return { b, m }; }) : [] });
    }
    for (const p of this.n.plataformas ?? []) {
      const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, g = this.m.suelta(P.plataforma(p.x1 - p.x0, p.z1 - p.z0, p.baranda ?? ""), cx, p.y, cz, 0), l: { c: Caja; hueca?: boolean }[] = [{ c: { x0: p.x0, x1: p.x1, z0: p.z0, z1: p.z1, y0: -0.2, y1: 0 } }];
      for (const s of p.baranda ?? "") l.push({ hueca: true, c: { x0: s === "e" ? p.x1 - 0.1 : p.x0, x1: s === "o" ? p.x0 + 0.1 : p.x1, z0: s === "s" ? p.z1 - 0.1 : p.z0, z1: s === "n" ? p.z0 + 0.1 : p.z1, y0: 0, y1: 1.08 } });
      const carga = piezasDe({ ...this.n, muebles: p.carga ?? [] }, this.m.obra); for (const q of carga) { const s = this.m.suelta(q.partes, q.m.x, p.y, q.m.z, q.m.giro ?? 0); s.position.set(q.m.x - cx, 0, q.m.z - cz); g.add(s); if (q.m.hasta) this.prendidos.push({ g: s, hasta: q.m.hasta }); } for (const { c } of choquesDe(carga)) l.push({ c });
      const cajas = l.map(({ c, hueca }) => { const b: Hueca = caja3({ ...c, y0: c.y0 + p.y, y1: c.y1 + p.y }); b.hueca = hueca; this.cajas.push(b); this.h.colliders.push(b); return { b, y0: c.y0, y1: c.y1 }; }), k = new Montacargas(p);
      this.zg(p.zona).add(g); for (const q of this.aps) if (q.a.en === p.id && q.g) { g.add(q.g); q.g.position.set(q.a.x - cx, 1.2, q.a.z - cz); }
      this.platas.push({ k, g, cajas, al: [], molde: molde(mergeGeometries(l.filter((q) => !q.hueca).map((q) => geo(q.c)))!, "metal") });
    }
    // Brazos de la cintoteca: el raíl está quieto; carro, mástil, muñeca y pinza se mueven
    for (const b of this.n.brazos ?? []) {
      const m = (b.z0 + b.z1) / 2, z = this.zg(b.zona), s = (p: ReturnType<typeof P.railBrazo>, y: number, bat = false) => this.m.suelta(p, b.x, y, m, 0, bat); z.add(s(P.railBrazo(b.z1 - b.z0, b.techo - b.y), b.y));
      const carro = s(P.carroBrazo(), b.y, true), mastil = s(P.mastilBrazo(b.y - Math.min(...b.paradas.map((q) => q[1])) + 0.5), 3.4), muneca = s(P.munecaBrazo(), 3.4, true), pinza = s(P.pinzaBrazo(), 3.4), cartucho = s(P.cartuchoBrazo(), 3.4, true);
      for (const q of [muneca, pinza, cartucho]) q.position.set(0, 0, 0); pinza.add(cartucho); muneca.add(pinza); mastil.add(muneca); z.add(carro, mastil); this.brazos.push({ b, t: 0, v: 0, carro, mastil, muneca, pinza, cartucho, i: 0 });
    }
    if (this.platas.length) this.cierra(); this.trabaja(0, this.yo);
  }
  /** Mueve cintas y montacargas, y con ellos a quien esté encima. */
  private trabaja(dt: number, p: THREE.Vector3) {
    const O = this.h.O, tiene = (m: string) => this.guion.tiene(m), M = M4, x = p.x - O.x, z = p.z - O.z;
    for (const q of this.corre) {
      const { c } = q, an = c.hacia === "e" || c.hacia === "o", anda = !c.con || tiene(c.con), v0 = q.v; q.v = Math.max(0, Math.min(1, q.v + (anda ? dt : -dt) / 1.6)); if (dt && !q.v && !v0) continue; q.t += dt * q.v;
      const a = an ? c.x0 : c.z0, b = an ? c.x1 : c.z1, [dx, dz] = NORMAL[c.hacia], f = (((q.t * c.v * (dx + dz)) % 0.5) + 0.5) % 0.5, giro = an ? 0 : Math.PI / 2, m = (an ? c.z0 + c.z1 : c.x0 + c.x1) / 2;
      let i = 0; for (let u = Math.ceil((a - f) / 0.5) * 0.5 + f; u < b; u += 0.5, i++) { M.makeRotationY(giro).setPosition(an ? u : m, c.y, an ? m : u); for (const t of q.tiras) if (i < t.instanceMatrix.count) t.setMatrixAt(i, M); } for (const t of q.tiras) { t.count = Math.min(i, t.instanceMatrix.count); t.instanceMatrix.needsUpdate = true; }
      const l = bultosEn(c, q.t); for (const t of q.bultos) { t.count = Math.min(l.length, t.instanceMatrix.count); l.forEach(([bx, bz], j) => { M.makeRotationY(giro).setPosition(bx, c.y, bz); if (j < t.instanceMatrix.count) t.setMatrixAt(j, M); }); t.instanceMatrix.needsUpdate = true; }
      q.cajas.forEach((k, j) => { const e = l[j]; if (!e) { k.b.min.y = -99; k.b.max.y = -98; k.m.position.set(0, -99, 0); k.m.updateMatrixWorld(); return; }
        // (si pilla a alguien contra el final de la cinta, lo atraviesa: que nadie se quede encajado)
        const r = BULTO.r - 0.02, pilla = Math.abs(x - e[0]) < r + 0.3 && Math.abs(z - e[1]) < r + 0.3 && p.y < c.y + BULTO.h - 0.3 && p.y > c.y - 1.6; k.b.min.set(e[0] - r + O.x, pilla ? -99 : c.y, e[1] - r + O.z); k.b.max.set(e[0] + r + O.x, pilla ? -98 : c.y + BULTO.h, e[1] + r + O.z); k.m.position.set(e[0] + O.x, c.y + O.y, e[1] + O.z); k.m.updateMatrixWorld(); });
      if (dt && q.v) { const w = arrastre(c, x, p.y, z) ?? (c.bultos ? arrastre({ ...c, y: c.y + BULTO.h }, x, p.y, z) : null); if (w && this.cabe(p, w[0] * dt * q.v, w[1] * dt * q.v)) { p.x += w[0] * dt * q.v; p.z += w[1] * dt * q.v; } }
    }
    for (const q of this.brazos) { q.v = Math.max(0, Math.min(1, q.v + (!q.b.con || tiene(q.b.con) ? dt : -dt) / 1.5)); q.t += dt * q.v; const a = posaBrazo(q.b, q.t); q.carro.position.z = q.mastil.position.z = a.z; q.mastil.position.y = a.y; q.muneca.rotation.y = a.giro; q.pinza.position.z = a.saca * (q.b.alcance - 0.72);
      if (a.lleva !== q.cartucho.visible) { q.cartucho.visible = a.lleva; if (dt) gateSound("bolt", 4 + Math.hypot(q.b.x - x, a.z - z, a.y - p.y) * 1.6); } }
    for (const q of this.platas) {
      const { k } = q, movia = k.mueve, en = k.encima(x, p.y, z), otros = [...this.vivos.values()].flat().filter((d) => d.alive && k.encima(d.group.position.x - O.x, d.group.position.y, d.group.position.z - O.z)), { dy, llega } = dt ? k.tick(dt, { x, y: p.y, z }, tiene) : { dy: 0, llega: false };
      // Quien se queda justo debajo cuando baja: lo saca por el lado más corto (si no, se queda colgado a dos metros)
      if (dt && k.baja && k.dentro(x, z, 0.35) && p.y < k.y - 0.5 && k.y - p.y < 2.4) { const { x0, x1, z0, z1 } = k.p, v = 1.6 * dt; for (const [, mx, mz] of ([[x - x0, -v, 0], [x1 - x, v, 0], [z - z0, 0, -v], [z1 - z, 0, v]] as const).slice().sort((a, b) => a[0] - b[0])) if (this.cabe(p, mx * 6, mz * 6)) { p.x += mx; p.z += mz; break; } }
      if (dy) { if (en) p.y = Math.max(p.y + dy, k.y); for (const d of otros) d.group.position.y += dy; }
      q.g.position.y = k.y; for (const c of q.cajas) { c.b.min.y = c.y0 + k.y; c.b.max.y = c.y1 + k.y; } if (q.molde.position.y !== O.y + k.y) { q.molde.position.y = O.y + k.y; q.molde.updateMatrixWorld(); }
      if (k.mueve !== movia) { gateSound(llega ? "slam" : "bolt", Math.hypot(x - (k.p.x0 + k.p.x1) / 2, z - (k.p.z0 + k.p.z1) / 2)); this.cierra(); } if (llega) { const al = q.al; q.al = []; this.guion.haz(al); }
    }
  }
  // ---------- Vagonetas ----------
  private readonly trenes: { k: Rodante; g: THREE.Group; cajas: { b: THREE.Box3; x0: number; x1: number }[]; molde: THREE.Mesh; al: { x: number; al: Efecto[] }[]; junta: number; /** Segundos ardiendo (−1 = no). */ fuego: number; quieta: number; roto: boolean }[] = [];
  private readonly subidos: { d: Dummy; t: number; dx: number; dz: number; vel: number | null; /** Bajándose (0..1), hacia qué lado. */ baja?: number; lado?: number }[] = []; private readonly huidos: { d: Dummy; t: number; e: string; va?: boolean; ya?: boolean }[] = []; private quema = 0;
  private montaVagonetas(caja3: (c: Caja) => THREE.Box3, geo: (c: Caja) => THREE.BufferGeometry, molde: (g: THREE.BufferGeometry, s: string) => THREE.Mesh) {
    const luz = this.n.vagonetas?.[0]; // (todas con la luz del sitio de la primera: recorren el nivel entero y ninguna otra les vale)
    for (const d of this.n.vagonetas ?? []) {
      const v = d.variante ?? 0, g = this.m.suelta(P.vagon(v), luz!.x0, d.alto, luz!.z, 0, true), base = (b: P.Bulto): Caja => ({ x0: d.x0 + b.x - b.w / 2, x1: d.x0 + b.x + b.w / 2, z0: d.z + b.z - b.d / 2, z1: d.z + b.z + b.d / 2, y0: d.alto + b.y, y1: d.alto + b.y + b.h });
      const carga = piezasDe({ ...this.n, muebles: d.carga }, this.m.obra); for (const q of carga) { const s = this.m.suelta(q.partes, luz!.x0 + q.m.x, d.alto + (q.m.y ?? 0), luz!.z + q.m.z, q.m.giro ?? 0); s.position.set(q.m.x, q.m.y ?? 0, q.m.z); g.add(s); }
      const l: Caja[] = [{ x0: d.x0 - d.largo / 2, x1: d.x0 + d.largo / 2, z0: d.z - d.ancho / 2, z1: d.z + d.ancho / 2, y0: 0.1, y1: d.alto }, ...P.bultosVagon(v).map(base), ...choquesDe(carga).map(({ c }) => ({ x0: c.x0 + d.x0, x1: c.x1 + d.x0, z0: c.z0 + d.z, z1: c.z1 + d.z, y0: c.y0 + d.alto, y1: c.y1 + d.alto }))];
      const cajas = l.map((c) => { const b = caja3(c); this.cajas.push(b); this.h.colliders.push(b); return { b, x0: c.x0 - d.x0, x1: c.x1 - d.x0 }; }); g.position.z = d.z; this.raiz.add(g);
      if (d.faro) { const f = new THREE.Mesh(mergeGeometries([-0.68, 0.68].map((z) => new THREE.CircleGeometry(0.125, 20).rotateY(Math.PI / 2).translate(2.617, 0.42, z)))!, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 1.9) })); f.userData.noMerge = f.userData.noBlock = true; g.add(f); }
      this.trenes.push({ k: new Rodante(d), g, cajas, molde: molde(mergeGeometries(l.map(geo))!, "metal"), al: [...(d.al ?? [])], junta: 0, fuego: -1, quieta: 0, roto: false });
    }
    if (this.trenes.length) { this.quemaAlgo(0, this.yo); for (const t of this.trenes) this.lleva(t); this.cierra(); }
  }
  private lleva(t: Lugar["trenes"][number]) { const O = this.h.O; t.g.position.x = t.k.x; for (const c of t.cajas) { c.b.min.x = t.k.x + c.x0 + O.x; c.b.max.x = t.k.x + c.x1 + O.x; } t.molde.position.x = O.x + t.k.x - t.k.d.x0; t.molde.updateMatrixWorld(); }
  tren(id: string) { return this.trenes.find((t) => t.k.d.id === id)?.k ?? null; }
  /** Hace rodar las vagonetas, con quien vaya encima, y aparta a los que pillan en la vía. */
  private rueda2(dt: number, p: THREE.Vector3) {
    const O = this.h.O, x = p.x - O.x, z = p.z - O.z, tiene = (m: string) => this.guion.tiene(m), gente = [...this.vivos.values()].flat().filter((d) => d.alive);
    this.trenes.forEach((t, i) => {
      const { k } = t, { d } = k, monta = k.encima(x, p.y, z), frente = k.x + k.m, tapa = !monta && x > frente - 0.15 && x < frente + 0.9 && Math.abs(z - d.z) < d.ancho / 2 + 0.3 && p.y < d.alto + 1, otra = d.tras && this.tren(d.tras.id), movia = k.v > 0, dx = k.tick(dt, tiene, otra ? Math.max(otra.x, x) : null, monta, tapa);
      if (dx) {
        if (monta) p.x += dx; for (const q of gente) { const c = q.group.position, cx = c.x - O.x, cz = c.z - O.z; if (this.subidos.some((s) => s.d === q)) continue; if (k.encima(cx, c.y, cz)) c.x += dx; else if (k.v > 0.6 && !q.kind.fly && cx > frente - 0.2 && cx < frente + 0.55 && Math.abs(cz - d.z) < d.ancho / 2 + 0.2 && c.y < d.alto) { c.x += dx + 0.25; c.z += Math.sign(cz - d.z || 1) * 0.5; if (q.chase) { q.damage(q.maxHp * 0.6, null, false, q.center); gateSound("slam", 4); } } }
        if ((t.junta += dx) > 3) { t.junta -= 3; const lejos = Math.hypot(k.x - x, d.z - z); if (lejos < 40) gateSound("bolt", 7 + lejos); } this.lleva(t);
        for (let j = t.al.length - 1; j >= 0; j--) if (k.x >= t.al[j].x) { const [q] = t.al.splice(j, 1); this.guion.haz(q.al); }
      }
      if (k.v > 0 !== movia) this.cierra();
      const f = this.m.taller.c.uFaro.value[i]; if (f && d.faro) { let r = 38; for (const h of this.hojas) if (h.p.def.tipo === "carga" && h.k < 0.5 && h.p.def.x > frente) r = Math.min(r, h.p.def.x - frente + 1.5); f.set(frente + O.x, d.alto + 0.5 + O.y, d.z + O.z, t.roto ? 0 : r); }
    });
    for (const s of this.subidos) if (s.d.alive) {
      const { k } = this.trenes[s.t], c = s.d.chase; if (k.apea) { // (salta al suelo por el lado de quien juega: que no se quede arriba, tapado por su propia carga)
        if (k.d.huye && s.baja === undefined) { const e = [...this.vivos].find(([, l]) => l.includes(s.d))![0]; this.huidos.push({ d: s.d, t: s.t, e }); this.despierta(e); }
        s.lado ??= z < k.d.z ? -1 : 1; s.baja = Math.min(1, (s.baja ?? 0) + dt / 0.45); const b = s.baja, z1 = s.lado * (k.d.ancho / 2 + 0.55);
        s.d.group.position.set(k.x + s.dx + O.x, k.d.alto * (1 - b * b) + Math.sin(b * Math.PI) * 0.22, k.d.z + s.dz + (z1 - s.dz) * b + O.z);
        if (b >= 1) { if (s.vel !== null && c) c.speed = s.vel; s.d.mayMove = undefined; s.t = -1; } continue;
      }
      if (c) { s.vel ??= c.speed; c.speed = 0; } s.d.group.position.set(k.x + s.dx + O.x, k.d.alto, k.d.z + s.dz + O.z);
    }
    for (let i = this.subidos.length - 1; i >= 0; i--) if (this.subidos[i].t < 0 || !this.subidos[i].d.alive) this.subidos.splice(i, 1);
    // El que huía y ya no tiene adónde: al rato va a por ti y, si aun así sigue vivo, suelta lo que lleva. Nadie se queda sin salida.
    for (const q of this.huidos) { const { quieta, d: { huye: h } } = this.trenes[q.t].k, c = q.d.chase; if (!q.d.alive || !h) continue; if (!q.va && c && quieta > h.busca) { q.va = true; c.range = 5; c.speed *= 1.25; } if (!q.ya && quieta > h.suelta) { q.ya = true; this.guion.haz(h.al); } }
    this.quemaAlgo(dt, p);
  }
  /** La vagoneta que arde: el fuego sale de la batería y avanza por la carga; al final revienta. */
  private quemaAlgo(dt: number, p: THREE.Vector3) {
    const F = this.m.taller.c.uFuego.value, t = this.trenes.find((q) => q.fuego >= 0); if (!t || !this.escena) { F.w = 0; return; } const O = this.h.O, { k } = t; t.fuego += dt; if (k.v === 0) t.quieta += dt;
    const s = t.roto ? 0.6 : Math.min(1, 0.35 + t.fuego * 0.09), en = V1.set(k.x - 2.1 + (t.roto ? 0 : Math.min(1.7, t.fuego * 0.11)) + O.x, k.d.alto + 0.35, k.d.z + O.z).clone(), r = 0.7 + s * 0.8; F.set(en.x, en.y + 0.9, en.z, s * (1.5 + 0.3 * Math.sin(t.fuego * 11) + 0.22 * Math.sin(t.fuego * 23.7)));
    const fx = animeFx(this.escena); fx.llamas(en, 0xff7a1e, r, dt, t.roto ? 0.6 : 1); if (!t.roto) fx.llamas(en.clone().add(new THREE.Vector3(0.55, 0.15, -0.3)), 0xff7a1e, r * 0.7, dt, 0.8); if (Math.random() < dt * 4) fx.humo(en.clone().setY(en.y + 1.9), 0.9, 1, 0x2a2622, 2.2, 0.05);
    const D = Math.hypot(p.x - en.x, p.z - en.z); if (D < r + 0.4 && p.y < en.y + 1.4 && (this.quema -= dt) <= 0) { this.quema = 0.5; this.h.dana(5); }
    if (!t.roto && (t.quieta > 3 || t.fuego > 60)) { t.roto = true; fx.explosion(en.clone().setY(en.y + 0.5), 0xff7a1e, 3); this.h.golpe(en); const d = Math.hypot(p.x - en.x, p.z - en.z, p.y - en.y); if (d < 4.5) this.h.dana(Math.round(45 * (1 - d / 5.5))); }
  }
  /** Repetidores: el blanco es el de siempre; lo que se ve es un armario de radio con el núcleo enjaulado. */
  private readonly nucleos: { d: Dummy; m: THREE.Mesh; roto: boolean }[] = [];
  private repetidor(d: Dummy, zona: string, giro: number) {
    const O = this.h.O, p = d.group.position; d.chase = null; d.layers[0].max = d.layers[0].value = 150; d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).visible = false; });
    const g = this.m.suelta(P.repetidor(), p.x - O.x, p.y, p.z - O.z, giro, true), m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.55, 0.16) })); m.position.y = 2.14; m.userData.noMerge = m.userData.noBlock = true; g.add(m); this.zg(zona).add(g); this.nucleos.push({ d, m, roto: false });
  }
  private late(t: number) {
    for (const q of this.nucleos) if (!q.roto) {
      if (q.d.alive) { (q.m.material as THREE.MeshBasicMaterial).color.setRGB(1.9 + 0.8 * Math.sin(t * 5), 0.42 + 0.14 * Math.sin(t * 5), 0.12); continue; }
      q.roto = true; (q.m.material as THREE.MeshBasicMaterial).color.setRGB(0.05, 0.04, 0.04); const en = q.m.getWorldPosition(new THREE.Vector3()); if (this.escena) { const fx = animeFx(this.escena); fx.explosion(en, 0xffa040, 1.1); fx.descarga(en, 0xffc070, 0.6, 6); } gateSound("slam", 6);
    }
  }
  private tVida = 0;
  /** ¿Cabe el jugador si se le desplaza? */
  private cabe(p: THREE.Vector3, dx: number, dz: number) { const r = 0.34, x = p.x + dx, z = p.z + dz; return !this.h.colliders.some((b) => b.max.y > p.y + 0.43 && b.min.y < p.y + 1.7 && x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z); }
  private nada(dt: number, p: THREE.Vector3) {
    const a = this.aguas!, O = this.h.O; this.m.taller.c.uTa.value += dt; if (a.tick(dt) || this.tAgua < 0) { if ((this.tAgua -= dt) <= -0.2) { this.marea(); this.tAgua = 0; } else { a.l.forEach((_, i) => { this.laminas[i].position.y = a.y[i]; this.m.taller.c.uAguaY.value[i].x = a.y[i]; }); this.tAgua = Math.min(this.tAgua, -1e-3); } }
    const hondo = a.hondo(p.x - O.x, p.y, p.z - O.z);
    // Cuesta andar: se recupera parte de lo avanzado (si ha sido un paso y no un salto de sitio)
    const dx = p.x - this.antes.x, dz = p.z - this.antes.z; if (hondo > 0.2 && Math.hypot(dx, dz) < 1.5) { const k = 1 - frenoAgua(hondo); p.x -= dx * k; p.z -= dz * k; } this.antes.copy(p);
    if (hondo > CUBRE) { this.ahogo += dt; if (this.ahogo > 3) { this.ahogo -= 0.5; this.h.dana(6); } } else this.ahogo = Math.max(0, this.ahogo - dt * 3);
    for (const l of this.vivos.values()) for (const d of l) if (d.alive && !d.kind.fly) { const q = d.group.position; if (a.hondo(q.x - O.x, q.y, q.z - O.z) > VADO + 0.1) d.damage(d.maxHp * dt * 0.6, null, false, d.center); } // (las máquinas no aguantan bajo el agua)
  }
  /** Con la cámara bajo el agua, todo se enturbia: se cambia la niebla solo mientras se pinta. */
  private turbia(cam: THREE.Camera) {
    const f = this.escena?.fog as THREE.Fog | null; if (!this.aguas || !f?.isFog) return; const p = V1.setFromMatrixPosition(cam.matrixWorld).sub(this.h.O); if (!this.aguas.dentro(p.x, p.y, p.z)) return;
    this.niebla = { c: f.color.getHex(), n: f.near, f: f.far }; f.color.setHex(0x0c3048); f.near = 0.2; f.far = 13;
  }
  /** Quien está de tu parte: el rehén o quien te acompaña. */ private get amiga(): Dummy | null { return this.acecho?.rehen ?? this.comp?.d ?? null; }
  private rumbo = 0;
  private zg(z: string) { return this.m.zonas.get(z)!; }
  readonly pasa = (id: number) => this.guion.puerta(this.m.puertas[id].def) !== "cerrada";
  private cubo(c: Caja) { for (let k = Math.floor(c.z0 / 2); k <= Math.floor(c.z1 / 2); k++) for (let i = Math.floor(c.x0 / 2); i <= Math.floor(c.x1 / 2); i++) { const q = k * 400 + i; (this.cubos.get(q) ?? this.cubos.set(q, []).get(q)!).push(c); } }
  /** Lo más alto que hay bajo un punto sin pasar de `y`. */
  private suelo(x: number, z: number, y: number) { let m = 0; for (const c of this.cubos.get(Math.floor(z / 2) * 400 + Math.floor(x / 2)) ?? []) if (c.y1 <= y && c.y1 > m && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) m = c.y1; for (const p of this.platas) if (p.k.y <= y && p.k.y > m && p.k.dentro(x, z)) m = p.k.y; for (const t of this.trenes) if (t.k.d.alto <= y && t.k.d.alto > m && t.k.dentro(x, z)) m = t.k.d.alto; return m; }
  /** Los vanos entre zonas (huecos, ventanas y puertas), cada uno con su caja: por ellos se ve la zona de al lado. */
  private vecinas() {
    const o = this.m.obra, mete = (a: string, b: string, p: number, c: THREE.Box3) => {
      const l = this.vanos.get(a) ?? this.vanos.set(a, []).get(a)!, r = c.clone().expandByScalar(0.6), v = l.find((q) => q.a === b && q.puerta === p && (p >= 0 || q.caja.intersectsBox(r))); if (v) v.caja.union(c); else l.push({ a: b, puerta: p, caja: c.clone() });
    };
    for (let z = 0; z < o.fondo; z++) for (let x = 0; x < o.ancho; x++) for (const [dx, dz] of [[1, 0], [0, 1]]) for (const a of o.huecos[z * o.ancho + x]) for (const b of o.huecos[(z + dz) * o.ancho + x + dx] ?? []) {
      const y0 = Math.max(a.y0, b.y0), y1 = Math.min(a.y1, b.y1); if (y1 - y0 < 0.3 || a.s.zona === b.s.zona) continue;
      // (el vano pertenece a una de las dos zonas: la puerta está a medio metro de la raya)
      const cx = x + (dx ? 1 : 0.5), cz = z + (dz ? 1 : 0.5), i = this.m.puertas.findIndex(({ caja: c, def }) => { const m = def.tipo === "carga" ? 1.6 : 1.15, mx = def.eje === "z" ? m : 0.3, mz = def.eje === "z" ? 0.3 : m; return cx > c.x0 - mx && cx < c.x1 + mx && cz > c.z0 - mz && cz < c.z1 + mz && Math.abs(c.y0 - y0) < 0.6; });
      const c = new THREE.Box3(new THREE.Vector3(cx - (dx ? 0.05 : 0.5), y0, cz - (dz ? 0.05 : 0.5)), new THREE.Vector3(cx + (dx ? 0.05 : 0.5), y1, cz + (dz ? 0.05 : 0.5))); mete(a.s.zona, b.s.zona, i, c); mete(b.s.zona, a.s.zona, i, c);
    }
  }
  /** Antes de pintar, desde cada cámara: solo las zonas cuyo vano se ve, recortando la vista de vano en vano. Una puerta cerrada tapa. */
  private visibles(cam: THREE.Camera) {
    const O = this.h.O, p = V1.setFromMatrixPosition(cam.matrixWorld).sub(O), h = huecoEn(this.m.obra, p.x, p.y, p.z) ?? huecoEn(this.m.obra, this.yo.x, this.yo.y + 1.2, this.yo.z), z0 = h?.s.zona ?? this.zona; if (!z0) return;
    const lejos = this.n.rompible ? new Map<string, number>() : null, v = new Set<string>(), M = M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), va = (z: string, r: readonly number[], de: ReadonlySet<Vano>) => {
      v.add(z); if (de.size > 8) return;
      for (const s of this.vanos.get(z) ?? []) {
        if (de.has(s)) continue; if (s.puerta >= 0 && this.recorta(M, s.caja, r, 1.5)) v.add(`puerta:${this.hojas[s.puerta].p.def.id}`); /* (con ella van el marco y el muro de los lados) */ const q = this.recorta(M, s.caja, r); if (!q) continue; if (lejos) { const d = s.caja.distanceToPoint(p); if (d < (lejos.get(s.a) ?? Infinity)) lejos.set(s.a, d); }
        if (s.puerta >= 0) { const j = this.hojas[s.puerta], d = j.p.def; if (d.tipo === "carga") v.add(d.zona); if (j.k <= 0.01 && d.tipo !== "cristal" && d.tipo !== "estanca") continue; }
        if (s.a !== z0 && ![...de].some((k) => k.a === s.a)) va(s.a, q, new Set(de).add(s));
      }
    };
    va(z0, [-1, -1, 1, 1], new Set()); for (const [k, g] of this.m.zonas) { g.visible = v.has(k); /* (lo que hay dentro de una sala que se ve por una ventana desde lejos no se distingue: solo sus paredes y su luz) */ if (lejos && g.visible && k !== z0 && this.n.zonas[k]?.cielo !== "abierto") { const cerca = (lejos.get(k) ?? 0) < 20; for (const m of g.children) if (m.userData.menudo) m.visible = cerca; } else if (lejos && g.visible) for (const m of g.children) if (m.userData.menudo) m.visible = true; } this.cofres.forEach((c, i) => { c.visible = v.has(this.n.cofres[i].zona); });
    // Un enemigo cuesta unas 19 llamadas: el que está en una sala que no se ve no se pinta. Solo mientras se pinta, porque `visible` lo miran también las reglas del juego.
    const preso = this.amiga; this.asoma(); for (const l of preso ? [...this.vivos.values(), [preso]] : this.vivos.values()) for (const d of l) { const g = d.group; if (g.visible && !DUDA.some(([x, z]) => { const q = huecoEn(this.m.obra, g.position.x - O.x + x, g.position.y + 0.9, g.position.z - O.z + z); return q ? v.has(q.s.zona) : !x && !z; }) || (g.visible && !this.asomado(p, g.position))) { g.visible = false; this.tapados.push(g); } }
  }
  /** ¿Se le ve algo desde ese ojo, o lo tapa un muro entero? (tres alturas y tres anchos) */
  private asomado(ojo: THREE.Vector3, en: THREE.Vector3) {
    const O = this.h.O, x = en.x - O.x, z = en.z - O.z, dx = x - ojo.x, dz = z - ojo.z, l = Math.hypot(dx, dz); if (l < 3) return true; const lx = (-dz / l) * 0.6, lz = (dx / l) * 0.6;
    for (const s of [0, 1, -1]) for (const h of [1.1, 1.8, 0.3]) if (this.m.vox.libre(ojo.x, ojo.y, ojo.z, x + lx * s, en.y + h, z + lz * s)) return true; return false;
  }
  private readonly tapados: THREE.Object3D[] = [];
  private clara() { const f = this.escena?.fog as THREE.Fog | null, q = this.niebla; if (q && f) { f.color.setHex(q.c); f.near = q.n; f.far = q.f; } this.niebla = null; }
  private asoma() { for (const g of this.tapados) g.visible = true; this.tapados.length = 0; }
  /** Rectángulo de pantalla que ocupa una caja, recortado a `r`; nulo si no se ve. */
  private recorta(M: THREE.Matrix4, c: THREE.Box3, r: readonly number[], m = 0.35): number[] | null {
    const O = this.h.O, P4 = PUNTAS; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const pon = (x: number, y: number, w: number) => { x /= w; y /= w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
    for (let i = 0; i < 8; i++) P4[i].set((i & 1 ? c.max.x + m : c.min.x - m) + O.x, (i & 2 ? c.max.y + m : c.min.y - m) + O.y, (i & 4 ? c.max.z + m : c.min.z - m) + O.z, 1).applyMatrix4(M);
    const W = 0.05; for (let i = 0; i < 8; i++) { const a = P4[i]; if (a.w > W) pon(a.x, a.y, a.w); for (const e of [1, 2, 4]) if (!(i & e)) { const b = P4[i | e]; if (a.w > W !== b.w > W) { const k = (W - a.w) / (b.w - a.w); pon(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, W); } } }
    const q = [Math.max(r[0], x0), Math.max(r[1], y0), Math.min(r[2], x1), Math.min(r[3], y1)]; return q[0] < q[2] && q[1] < q[3] ? q : null;
  }

  // ---------- Enemigos ----------
  private nace(e: Encuentro, i: number, puesto: boolean) {
    const q = e.tropa[i], d = this.h.nace(q.tipo, new THREE.Vector3(q.x, q.y ?? 0, q.z).add(this.h.O)); (this.vivos.get(e.id) ?? this.vivos.set(e.id, []).get(e.id)!).push(d); this.puesto.set(d, i);
    if (this.n.caza?.encuentro === e.id && d.chase) this.acecho!.trae(d);
    if (q.mira) { const [x, z] = NORMAL[q.mira]; d.group.rotation.y = Math.atan2(x, z); }
    if (q.tipo === "pylon") return this.repetidor(d, e.zona, d.group.rotation.y);
    if (q.en) { const t = this.trenes.findIndex((k) => k.k.d.id === q.en), { k } = this.trenes[t]; d.mayMove = () => false; const con = k.d.tras?.con; if (con) d.mayFire = () => this.guion.tiene(con); /* (el que huye no se para a pelear hasta que se le persigue) */ this.subidos.push({ d, t, dx: q.x - k.d.x0, dz: q.z - k.d.z, vel: null }); }
    if (q.asoma && d.chase) { const c = d.chase; this.fijos.push({ d, x: d.group.position.x, z: d.group.position.z, ve: q.asoma, asoma: { v: c.speed, r: c.range, t: 0.35, mueve: d.mayMove } }); c.speed = 0; c.range = q.asoma; d.mayMove = () => false; }
    if (q.fijo && d.chase) { d.chase.speed = 0; d.chase.range = q.fijo; d.mayMove = () => false; this.fijos.push({ d, x: d.group.position.x, z: d.group.position.z, ve: q.fijo }); }
    if (!puesto || !d.chase || this.n.caza?.encuentro === e.id) return; this.dormidos.push({ d, chase: d.chase, e: e.id, ve: 0 }); d.chase = null;
    if (q.ronda) d.setPath(d.group.position.clone(), new THREE.Vector3(q.ronda[0], q.y ?? 0, q.ronda[1]).add(this.h.O), 1.1);
  }
  private readonly volando = new WeakMap<Dummy, [number, number, number]>();
  /** Quien está apostado no se mueve; las torretas de nuestro lado buscan a quién disparar. */
  private apostados(dt: number) {
    for (let i = this.fijos.length - 1; i >= 0; i--) {
      const f = this.fijos[i], w = f.asoma; if (!w || !f.d.alive || !f.d.chase) continue; const p = f.d.group.position, O = this.h.O;
      if (w.t > 0 && (w.t -= dt) <= 0) { const x = p.x - O.x, z = p.z - O.z; for (const v of this.n.ventanas) if (v.rompe && v.y0 < p.y + 1.4 && v.y1 > p.y + 1.4) { const l = v.eje === "x" ? z : x, e = v.eje === "x" ? x : z; if (Math.abs(e - v.en) < 2.2 && l > v.a - 0.6 && l < v.b + 0.6) this.rotos.golpe(new THREE.Vector3(v.eje === "x" ? v.en : (v.a + v.b) / 2, (v.y0 + v.y1) / 2, v.eje === "x" ? (v.a + v.b) / 2 : v.en).add(O), 40); } }
      // Lo han herido de verdad o lo tienen al lado, en su planta: deja la ventana y pelea como los demás
      if ((Math.abs(this.yo.y - p.y) < 1.8 && Math.hypot(this.yo.x + O.x - p.x, this.yo.z + O.z - p.z) < 8) || f.d.health < f.d.maxHp * 0.6) { f.d.chase.speed = w.v; f.d.chase.range = w.r; f.d.mayMove = w.mueve; this.fijos.splice(i, 1); }
    }
    for (const f of this.fijos) if (f.d.alive) { const p = f.d.group.position; if (Math.hypot(p.x - f.x, p.z - f.z) > 0.25) { p.x += (f.x - p.x) * Math.min(1, dt * 6); p.z += (f.z - p.z) * Math.min(1, dt * 6); } }
    // Los que vuelan no salen por un muro: al librarse de una pasarela podían aparecer al otro lado, vivos y a salvo de todo.
    for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.kind.fly) {
      const p = d.group.position, o = this.h.O, x = p.x - o.x, y = p.y, z = p.z - o.z, u = this.volando.get(d);
      if (!u) this.volando.set(d, [x, y, z]); else if (this.libre(u[0], y, u[2], x, y, z)) { u[0] = x; u[2] = z; } else { p.x = u[0] + o.x; p.z = u[2] + o.z; }
    }
    if (this.traza && (this.traza.userData.t -= dt) <= 0) this.traza.visible = false;
    if ((this.tMira -= dt) > 0) return; this.tMira = 0.25; const o = this.h.O;
    for (const a of this.aliadas) {
      const c = a.d.center; let m = 18; a.foe = null;
      for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.chase && !this.mansas.has(d)) { const q = d.center, D = q.distanceTo(c); if (D < m && this.libre(c.x - o.x, c.y, c.z - o.z, q.x - o.x, q.y, q.z - o.z)) { m = D; a.foe = d; } }
    }
  }
  /** Lo que tarda un tirador con visor térmico en volver a ver algo cuando se encienden los soles. */
  private ciega() { for (const f of this.fijos) if (f.d.alive && f.d.chase) { (f.d as unknown as { stunT: number }).stunT = 5; f.d.chase.range = Math.min(f.d.chase.range, 15); f.d.chase.interval *= 1.7; f.ve = 15; } }
  private torretas(id: string, modo: "apagadas" | "aliadas") {
    for (let i = this.dormidos.length - 1; i >= 0; i--) { const s = this.dormidos[i]; if (s.e === id) { s.d.chase = s.chase; this.dormidos.splice(i, 1); } }
    for (const d of this.vivos.get(id) ?? []) if (d.alive) {
      this.mansas.add(d); const c = d.chase; if (modo === "apagadas" || !c) { d.chase = null; continue; }
      const y = d.group.rotation.y, frente = d.group.position.clone().add(new THREE.Vector3(Math.sin(y) * 4, 0, Math.cos(y) * 4)), a = { d, foe: null as Dummy | null }; this.aliadas.push(a); d.ally = true; d.needsLos = false; d.mayFire = () => !!a.foe?.alive;
      d.chase = { ...c, target: () => (a.foe?.alive ? a.foe.group.position : frente), range: 18, interval: 0.45, cd: 0.4, onAttack: () => {
        const v = a.foe; if (!v?.alive) return; const de = d.center.setY(d.group.position.y + 1.3), en = v.center; this.linea(de, en); foeSounds()?.fire(d); v.damage(Math.max(18, v.maxHp * (v.kind.boss ? 0.01 : 0.11)), null, false, en);
      } };
    }
  }
  /** Trazo de un disparo de torreta. */
  private linea(a: THREE.Vector3, b: THREE.Vector3) {
    const t = (this.traza ??= (() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 1), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); m.userData.t = 0; this.h.grupo.add(m); return m; })());
    t.position.copy(a).add(b).multiplyScalar(0.5); t.lookAt(b); t.scale.z = a.distanceTo(b); t.visible = true; t.userData.t = 0.06;
  }

  // ---------- Pantallas en directo ----------
  private monta(p: Pantalla) {
    const baja = settings.quality === "low", rt = new THREE.WebGLRenderTarget(baja ? 256 : 384, Math.round((baja ? 256 : 384) * p.alto / p.ancho)), O = this.h.O, cam = new THREE.PerspectiveCamera(p.camara.fov ?? 72, p.ancho / p.alto, 0.1, 60), [nx, nz] = NORMAL[p.mira];
    cam.position.set(p.camara.x, p.camara.y, p.camara.z).add(O); cam.lookAt(new THREE.Vector3(...p.camara.hacia).add(O)); cam.updateMatrixWorld();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.ancho, p.alto), new THREE.MeshBasicMaterial({ map: rt.texture, color: new THREE.Color(1.5, 1.75, 1.7) })); m.position.set(p.x + nx * 0.07, p.y, p.z + nz * 0.07); m.rotation.y = Math.atan2(nx, nz); m.userData.noMerge = m.userData.noBlock = true; this.zg(p.zona).add(m);
    const g = this.m.suelta([P.B("dark", p.ancho + 0.1, p.alto + 0.1, 0.06, 0, 0, 0.03, undefined, 0.015), P.B("red", 0.02, 0.02, 0.01, p.ancho / 2 - 0.02, -p.alto / 2 - 0.025, 0.062, undefined, 0)], p.x, p.y, p.z, Math.atan2(nx, nz)); this.zg(p.zona).add(g); return { p, rt, cam, hecha: false, m };
  }
  /** Una cámara cada vez y pocas veces por segundo, y solo si se está cerca de los monitores. */
  private rueda(r: THREE.WebGLRenderer, cam: THREE.Camera) {
    if (!this.pantallas.length || !(cam as THREE.PerspectiveCamera).isPerspectiveCamera) return; for (const q of this.pantallas) if (q.muda) (q.m.material as THREE.MeshBasicMaterial).color.setRGB(0.05, 0.06, 0.07); const l = this.pantallas.filter((q) => !q.muda && q.p.zona === this.zona && Math.hypot(q.p.x - this.yo.x, q.p.z - this.yo.z) < 13); if (!l.length) return;
    const t = performance.now(), sin = l.find((q) => !q.hecha); if (!sin && t - this.tRueda < (settings.quality === "low" ? 420 : 170)) return; this.tRueda = t; const q = sin ?? l[this.iRueda++ % l.length]; q.hecha = true;
    const antes = r.getRenderTarget(), som = r.shadowMap.autoUpdate; this.rodando = true; r.shadowMap.autoUpdate = false; try { r.setRenderTarget(q.rt); r.clear(); r.render(this.escena!, q.cam); } finally { r.setRenderTarget(antes); r.shadowMap.autoUpdate = som; this.rodando = false; }
  }
  private despierta(e: string) { for (let i = this.dormidos.length - 1; i >= 0; i--) { const s = this.dormidos[i]; if (s.e !== e) continue; s.d.dejaRonda(); s.d.chase = s.chase; s.chase.cd = Math.max(s.chase.cd, 0.7); this.dormidos.splice(i, 1); } }
  private tacha(ax: number, ay: number, az: number, bx: number, by: number, bz: number) { return this.franjas.some((f) => f.tapa(ax, ay, az, bx, by, bz)); }
  private vigila(dt: number) {
    const o = this.h.O, ojo = this.yo; if (this.hornos || this.silencio) this.escucha(dt); if (this.aire?.nubes.length) for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.chase && !d.kind.boss) { const p = d.group.position; if (this.aire.tapa(p.x - o.x, p.y, p.z - o.z, ojo.x, ojo.y, ojo.z)) d.chase.cd = Math.max(d.chase.cd, 0.3); } // (con humo de por medio no aciertan a disparar)
    if (this.franjas.length) for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.chase && !d.kind.boss) { const p = d.group.position; if (this.tacha(p.x - o.x, p.y + 1.4, p.z - o.z, ojo.x, ojo.y + 1.4, ojo.z)) d.chase.cd = Math.max(d.chase.cd, 0.45); }
    for (const s of [...this.dormidos]) {
      const p = s.d.group.position, x = p.x - o.x, z = p.z - o.z, dx = ojo.x - x, dz = ojo.z - z, dist = Math.hypot(dx, dz, ojo.y - p.y); let ya = !s.d.alive || s.ve > 0.8 || s.d.layers.some((l) => l.value < l.max);
      if (!ya && dist < (this.fijos.find((f) => f.d === s.d)?.ve ?? 22)) {
        const y = s.d.group.rotation.y, frente = (dx * Math.sin(y) + dz * Math.cos(y)) / Math.max(0.01, Math.hypot(dx, dz)), ve = (frente > 0.3 || dist < 3) && this.libre(x, p.y + 1.5, z, ojo.x, ojo.y + 1.4, ojo.z) && !this.hornos?.ciega(x, p.y, z, dx, dz, dist) && !this.aire?.tapa(x, p.y, z, ojo.x, ojo.y, ojo.z) && !this.tacha(x, p.y + 1.4, z, ojo.x, ojo.y + 1.4, ojo.z);
        s.ve = ve ? s.ve + dt * (dist < 5 ? 3 : dist < 11 ? 1.4 : 0.8) : Math.max(0, s.ve - dt * 0.5); ya = s.ve > 0.8;
      }
      if (ya) this.despierta(s.e);
    }
    for (let i = this.porNacer.length - 1; i >= 0; i--) { const q = this.porNacer[i]; q.t -= dt; const e = q.e.tropa[q.i]; if (q.t > 0 || (q.t > -3 && q.e.id !== "ascensor" && Math.hypot(e.x - ojo.x, e.z - ojo.z) < 5)) continue; this.nace(q.e, q.i, false); this.porNacer.splice(i, 1); }
    for (const [id, l] of this.vivos) if (!l.some((d) => d.alive && !this.mansas.has(d)) && !this.porNacer.some((q) => q.e.id === id)) this.guion.limpia(id);
  }
  /** Niveles con hornos: se oyen los tiros y las carreras, menos mientras uno funde; y quien te tiene a contraluz no acierta a disparar. */
  private escucha(dt: number) {
    const h = this.hornos, y = this.yo, v = dt ? Math.hypot(y.x - this.paso0.x, y.z - this.paso0.z) / dt : 0; this.paso0.copy(y); this.anda += (Math.min(9, v) - this.anda) * Math.min(1, dt * 6); const n = this.h.run.shots, tira = this.tiros >= 0 && n !== this.tiros; this.tiros = n;
    const r = tira ? (h?.tapa || this.bajo ? 7 : h ? 26 : 18) : this.anda > 5.4 && !h?.tapa ? (h ? 8 : 6) : 0;
    if (r) for (const s of [...this.dormidos]) { const p = s.d.group.position, x = p.x - this.h.O.x, z = p.z - this.h.O.z; if (Math.hypot(x - y.x, (p.y - y.y) * 1.5, z - y.z) < r && (tira || this.libre(x, p.y + 1.5, z, y.x, y.y + 1.4, y.z))) { if (tira) s.ve = 1; else s.ve += dt * 1.2; } }
    if (h?.tapa) for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.chase && !d.kind.boss) { const p = d.group.position, x = p.x - this.h.O.x, z = p.z - this.h.O.z; if (h.ciega(x, p.y, z, y.x - x, y.z - z, Math.hypot(y.x - x, y.z - z))) d.chase.cd = Math.max(d.chase.cd, 0.35); }
  }
  /** Línea libre entre dos puntos: muros (vóxeles) y puertas cerradas. */
  private libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    if (!this.m.vox.libre(ax, ay, az, bx, by, bz)) return false;
    // (tras un cristal fijo no se entera nadie: se le ve sin que él pueda llegar)
    if (this.n.ventanas.some((v) => { if (v.malla || v.rompe) return false; const x = v.eje === "x", d = x ? bx - ax : bz - az, t = (v.en - (x ? ax : az)) / (d || 1e-9); if (t <= 0 || t >= 1) return false; const l = x ? az + (bz - az) * t : ax + (bx - ax) * t, y = ay + (by - ay) * t; return l > v.a && l < v.b && y > v.y0 && y < v.y1; })) return false;
    const r = new THREE.Ray(new THREE.Vector3(ax, ay, az).add(this.h.O), new THREE.Vector3(bx - ax, by - ay, bz - az).normalize()), L = Math.hypot(bx - ax, by - ay, bz - az), t = new THREE.Vector3();
    return !this.hojas.some((h) => h.solida && r.intersectBox(h.box, t) && t.distanceTo(r.origin) < L);
  }
  get despiertos() { let n = this.porNacer.length; for (const l of this.vivos.values()) for (const d of l) if (d.alive && d.chase && (!this.acecho || this.acecho.cuenta(d))) n++; return n; }

  // ---------- Puertas ----------
  private mueve(dt: number) {
    for (const q of this.prendidos) q.g.visible = (!q.con || this.guion.tiene(q.con)) && !(q.hasta && this.guion.tiene(q.hasta));
    const o = this.h.O, preso = this.amiga, gente = [this.yo, ...[...this.vivos.values()].flat().concat(preso ? [preso] : []).filter((d) => d.alive && d.chase).map((d) => ({ x: d.group.position.x - o.x, y: d.group.position.y, z: d.group.position.z - o.z }))];
    for (const h of this.hojas) {
      const d = h.p.def, e = this.guion.puerta(d), cerca = (r: number) => gente.some((p, i) => Math.abs(p.y - d.y) < 1.4 && Math.hypot(p.x - d.x, p.z - d.z) < (i ? r * 0.75 : r)); let quiere = e === "abierta" || (e === "libre" && cerca(2.6 + d.ancho * 0.35));
      if (d.tipo === "ascensor" && this.guion.ganado) quiere = false;
      if (quiere) h.espera = 1.1; else if (e !== "cerrada" && (h.espera -= dt) > 0) quiere = true;
      if (!quiere && h.k > 0 && h.k < 1 && cerca(0.95)) quiere = true;
      const k0 = h.k; h.k = Math.max(0, Math.min(1, h.k + (quiere ? dt : -dt) / (d.tipo === "carga" ? 2.2 : d.tipo === "ascensor" ? 1.1 : d.tipo === "estanca" ? 5 : d.aspecto === "hielo" ? 2.2 : d.aspecto === "muro" ? 0.12 : d.aspecto === "escombros" ? 0.45 : d.tipo === "panel" ? 1.1 : 0.36)));
      const dist = Math.hypot(this.yo.x - d.x, this.yo.z - d.z, this.yo.y - d.y); if (k0 === 0 && h.k > 0 && dist < 2.8) this.acecho?.oye(d.x, d.y, d.z, 6); if (d.aspecto === "escombros" || d.aspecto === "muro") { if (k0 !== h.k && (h.k === 0 || k0 === 0)) gateSound("slam", dist * 0.7); } else if (k0 === 0 && h.k > 0) gateSound(d.tipo === "carga" ? "slam" : "unlock", dist * (d.cierre ? 1 : 2.2)); else if (k0 > 0 && h.k === 0) gateSound("bolt", dist * 2);
      if (h.k !== k0) { const s = h.k * h.k * (3 - 2 * h.k); for (const m of h.p.mallas) m.morphTargetInfluences![0] = s; if (h.p.panel && d.aspecto === "hielo") { h.p.panel.scale.set(1 - s * 0.35, Math.max(0.01, 1 - s), 1 - s * 0.6); h.p.panel.visible = s < 0.985; }
        else if (h.p.panel && d.aspecto === "muro") h.p.panel.visible = s < 0.2; else if (h.p.panel && d.aspecto === "escombros") { h.p.panel.visible = s < 0.985; h.p.panel.position.y = d.y + h.k * h.k * 2.6; }
        else if (h.p.panel) { /* bisagra en el lado norte: se abre hacia dentro y queda pegado a la pared */ const g = s * 1.52, w = d.ancho / 2 - 0.02, q = h.p.panel; (q.userData.giro as number | undefined) ?? (q.userData.giro = q.rotation.y); q.rotation.y = (q.userData.giro as number) + g; q.position.set(d.x + Math.sin(g) * w, d.y, d.z - w + Math.cos(g) * w); } }
      const solida = h.k < 0.6; if (solida !== h.solida) { h.solida = solida; const l = solida ? (h.box.containsPoint(this.yo.clone().add(o).setY(this.yo.y + 0.5)) ? null : 1) : 0; if (l === null) { h.solida = false; } else if (l) { this.h.colliders.push(h.box); this.h.shootables.push(h.molde); } else { const i = this.h.colliders.indexOf(h.box); if (i >= 0) this.h.colliders.splice(i, 1); const j = this.h.shootables.indexOf(h.molde); if (j >= 0) this.h.shootables.splice(j, 1); } }
      const pil = (this.raiz.userData as { piloto: { cerrada: THREE.Material; libre: THREE.Material } }).piloto; for (const p of h.p.piloto) p.material = e === "cerrada" ? pil.cerrada : pil.libre;
    }
  }

  // ---------- Usar cosas ----------
  /** Lo que hay delante: un aparato o una puerta cerrada. */
  delante(p: THREE.Vector3, fx: number, fz: number): { texto: string; usa: boolean; hacer?: () => void } | null {
    const x = p.x - this.h.O.x, z = p.z - this.h.O.z; { const e = this.acecho?.delante(x, p.y, z, fx, fz); if (e) return e; } let mejor: Aparato | null = null, md = Infinity;
    for (const { a } of this.aps) { if (!this.guion.sirve(a) || Math.abs(a.y - p.y - 1) > 1.4 || (a.en && !this.platas.some((q) => q.k.p.id === a.en && !q.k.mueve && Math.abs(q.k.y + 1.2 - a.y) < 0.2))) continue; const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz), [nx, nz] = NORMAL[a.mira]; if (d > (a.radio ?? 1.6) || (d > 0.35 && (dx * fx + dz * fz) / d < 0.55) || -(dx * nx + dz * nz) < -0.35 || d >= md) continue; md = d; mejor = a; }
    if (mejor) { const a = mejor; return this.guion.cumple(a.necesita) ? { texto: tx(a.usar), usa: true, hacer: () => this.usa(a) } : a.falta ? { texto: tx(a.falta), usa: false } : null; }
    for (const { p: q } of this.hojas) { const d = q.def; if (Math.abs(d.y - p.y) > 1 || Math.hypot(d.x - x, d.z - z) > 1.2 + d.ancho * 0.4 || (d.x - x) * fx + (d.z - z) * fz < 0) continue; const lado = !!d.desde && (x - d.x) * NORMAL[d.desde][0] + (z - d.z) * NORMAL[d.desde][1] > 0, s = this.guion.porque(d, lado); if (s) return lado && d.cierre === "otroLado" ? { texto: tx(s), usa: true, hacer: () => this.guion.descorre(d) } : { texto: tx(s), usa: false }; }
    return null;
  }
  /** Muebles que solo están con una marca o hasta que se cumple. */ private readonly prendidos: { g: THREE.Object3D; con?: string; hasta?: string }[] = [];
  private tPalanca = 0;
  /** Los pilotos de la cabina: encendidos los usos que quedan. */
  private marcaUsos(m: THREE.Mesh, quedan: number) { const c = m.geometry.getAttribute("color") as THREE.BufferAttribute; for (let i = 0; i < c.count; i++) { const si = Math.floor(i / P.CARAS_PILOTO) < quedan; if (si) c.setXYZ(i, 0.45, 1.7, 1.55); else c.setXYZ(i, 0.05, 0.055, 0.06); } c.needsUpdate = true; }
  private usa(a: Aparato) {
    if (a.repite || a.usos) { if (this.tPalanca > 0) return; this.tPalanca = 1.2; } if (a.usos && this.h.entero()) { this.h.toast(tx({ es: "Tienes la vida al máximo", en: "You are at full health" })); return; } if (!this.guion.usa(a)) return; const v = this.aps.find((q) => q.a === a)!; uiSound("ok");
    if (v.usos) { this.marcaUsos(v.usos, this.guion.quedan(a)); gateSound("bolt", 5); }
    if ((a.forma === "tarjeta" || a.forma === "tarjetaV" || a.forma === "volante" || a.forma === "bateria" || a.forma === "llave") && v.g) v.g.visible = false;
  }
  private suceso(e: Efecto) {
    const o = this.h.O, run = this.h.run;
    switch (e.hacer) {
      case "llave": this.h.toast(tx(this.n.llaves?.[e.id] ?? { es: "Tarjeta de seguridad", en: "Security keycard" })); break;
      case "torretas": this.torretas(e.id, e.modo); break;
      case "corriente": this.tLuz = 0; this.ciega(); this.h.golpe(new THREE.Vector3(this.n.foco[0], 1.5, this.n.foco[1]).add(o)); this.truenos = [0.45, 1, 1.6, 2.2, 2.7].map((t, i) => ({ t, k: i % 2 ? "bolt" as const : "slam" as const, d: 5 + i * 5 })); break;
      case "encuentro": { const q = this.n.encuentros.find((x) => x.id === e.id)!; if (q) q.tropa.forEach((t, i) => this.porNacer.push({ e: q, i, t: t.tras ?? 0 })); break; }
      case "cumple": if (run.current?.type === e.tipo && run.complete(e.tipo as never)) this.h.objetivo(); break;
      case "agua": this.aguas?.fases(e.id, e.fases); break;
      case "plataforma": { const q = this.platas.find((k) => k.k.p.id === e.id); if (q) { q.al = e.al ?? []; q.k.ve(e.a, e.s); } break; }
      case "ruido": this.acecho?.oye(...e.en, e.r); break; case "reclamo": this.acecho?.toca(e.id); break; case "duelo": this.acecho?.duelo(); break;
      case "tras": this.ruina.tras(e.s, e.al); break; case "revienta": this.ruina.revienta(e.en, e.r, e.dano); break;
      case "vida": this.h.cura(e.n); break; case "arde": { const t = this.trenes.find((q) => q.k.d.id === e.id); if (t && t.fuego < 0) { t.fuego = 0; if (this.escena) animeFx(this.escena).explosion(new THREE.Vector3(t.k.x - 2.2, t.k.d.alto + 0.6, t.k.d.z).add(o), 0xff8a2a, 1.3); } break; }
      case "sonido": gateSound(e.id === "cerrojo" ? "bolt" : e.id === "alarma" ? "unlock" : "slam", 5); break;
      case "marca": this.n.cofres.forEach((c, i) => { if (c.con === e.id) this.cofres[i].userData.locked = false; }); break;
      case "abrir": { const d = this.guion.puertaDe(e.puerta); if (d.cierre === "otroLado") this.h.toast(tx({ es: "Atajo abierto", en: "Shortcut open" })); break; }
      case "ganar": while (run.current && run.current.type !== "extract") if (!run.complete(run.current.type)) break; run.complete("extract"); this.h.gana(); break;
    }
  }
  private mantiene(dt: number) {
    const a = this.aguante, run = this.h.run; if (!a) return; const { k, ya } = a;
    const dentro = Math.hypot(this.yo.x - k.x, this.yo.z - k.z) < k.radio && Math.abs(this.yo.y - k.y) < 1.5, hold = this.dura; let fin = false;
    if (run.current?.type === "hack" && !k.dura) { fin = run.hackTick(dt, dentro); this.aguanta = fin ? hold : run.hackT; } else { this.aguanta = dentro ? this.aguanta + dt : Math.max(0, this.aguanta - dt * 0.25); fin = this.aguanta >= hold; }
    if (k.vacia && this.aguas) { const i = this.aguas.l.findIndex((b) => b.id === k.vacia![0]), y0 = this.aguas.l[i].y; this.aguas.pon(k.vacia[0], y0 + (k.vacia[1] - y0) * Math.max(0, Math.min(1, this.aguanta / hold))); this.tAgua = Math.min(this.tAgua, -1e-3); }
    while (this.ola < k.olas.length && this.aguanta >= k.olas[this.ola][0]) this.guion.haz([{ hacer: "encuentro", id: k.olas[this.ola++][1] }]);
    if (fin) { this.h.objetivo(); this.aguanta = this.ola = 0; this.guion.haz([{ hacer: "marca", id: ya }, ...(k.al ?? [{ hacer: "paso" as const, id: "ascensor" }])]); }
  }
  /** Lo que se está aguantando ahora. */
  private get aguante() { const m = this.guion.marcas; for (const [k, con, ya] of [[this.n.mantener, "copia", "copiado"], [this.n.mantener2, "copia2", "copiado2"]] as const) if (k && m.has(con) && !m.has(ya)) return { k, ya }; return null; }
  /** Lo que se le dice a quien se ha tirado del montacargas a medio aguantar (null si sigue encima). */
  private get caido() { const f = this.aguante?.k.fuera, q = f && this.platas.find((l) => l.k.p.auto); return q && !q.k.dentro(this.yo.x, this.yo.z) && this.yo.y < q.k.y + 0.5 ? f : null; }
  private dicho = ""; /** Lo mismo que el objetivo, pero en medio de la pantalla: al pararse y al caerse. */
  private avisaMonta() { const k = this.aguante?.k; if (!k?.fuera) return; const d = this.caido ? "fuera" : "dentro"; if (d !== this.dicho && this.guion.paso) { this.dicho = d; this.h.toast(tx(this.caido ?? this.guion.paso.texto)); } }
  private get dura() { const c = this.h.run.current; return this.aguante?.k.dura ?? (c?.type === "hack" ? c.hold ?? 12 : 12); }

  update(dt: number, player: THREE.Vector3) {
    if (this.aguas) this.nada(dt, player); if (this.brasas.length) this.calienta(dt, player); if (this.corre.length || this.platas.length || this.brazos.length) this.trabaja(dt, player); if (this.trenes.length) this.rueda2(dt, player); for (const c of this.corredizos) c.update(dt, player); this.correo?.update(dt, player); for (const q of this.sellos) q.update(dt, player); for (const q of this.franjas) q.update(dt, player); if (this.caidas.length) { for (const q of this.caidas) q.update(dt, player); this.despena(player); } for (const q of this.lectores) q.update(dt, player); for (const q of this.proyecciones) q.update(dt, player); for (const g of this.gruas) g.update(dt, player); for (const c of this.cadenas) c.update(dt, player); for (const c of this.laminadores) c.update(dt, player); for (const c of this.escorias) c.update(dt, player); for (const c of this.tornos) c.update(dt, player); this.aire?.update(dt, player); this.silencio?.update(dt, player); if (this.nucleos.length) this.late((this.tVida += dt)); this.desencaja(player, dt); this.yo.copy(player).sub(this.h.O); if (this.platas.length) this.avisaMonta(); if (this.acecho) { this.acecho.update(dt, player); this.yo.copy(player).sub(this.h.O); } this.guion.pisa(this.yo.x, this.yo.y, this.yo.z); this.ruina.update(dt); this.hornos?.update(dt, player, this.mirada); this.comp?.update(dt); this.jefe?.update(dt); this.ojos?.update(dt); this.mueve(dt); this.vigila(dt); this.mantiene(dt);
    for (const e of this.guion.sucesos()) this.suceso(e); this.tPalanca -= dt;
    if (this.tLuz >= 0) this.tLuz += dt; this.m.luz(this.tLuz + (this.n.seApaga ? AL_REVES : 0), dt);
    for (const s of this.truenos) if ((s.t -= dt) <= 0) gateSound(s.k, s.d); this.truenos = this.truenos.filter((s) => s.t > 0);
    for (const q of this.aps) if (q.pal && q.a.forma === "valvula") { q.pal.visible = this.guion.usado(q.a); if (this.guion.marcas.has("copia") && !this.guion.marcas.has("copiado")) q.pal.rotation.y += dt * 1.6; } else if (q.pal) { const quiere = (q.a.repite ? this.guion.tiene(q.a.repite) : this.guion.usado(q.a)) ? -0.95 : 0.95; q.pal.rotation.x += Math.max(-dt * 9, Math.min(dt * 9, quiere - q.pal.rotation.x)); }
    { const z = huecoEn(this.m.obra, this.yo.x, this.yo.y + 1.2, this.yo.z)?.s.zona; if (z) { this.zona = z; this.vistas.add(z); } }
    if (!this.escena) { let o: THREE.Object3D = this.raiz; while (o.parent) o = o.parent; if ((o as THREE.Scene).isScene) { this.escena = o as THREE.Scene; this.escena.onBeforeRender = (r, _s, cam) => { if (!this.rodando) this.rueda(r as THREE.WebGLRenderer, cam); this.visibles(cam); if (!this.rodando) { this.turbia(cam); this.rumbo = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]); this.mirada.set(-Math.sin(this.rumbo), 0, -Math.cos(this.rumbo)); } if (this.acecho) { this.acecho.posa(); if (!this.rodando) this.acecho.ojos = Math.max(0.8, Math.min(1.7, V1.setFromMatrixPosition(cam.matrixWorld).y - this.h.O.y - this.yo.y)); } }; this.escena.onAfterRender = () => { this.asoma(); this.clara(); }; } }
    this.apostados(dt); this.rotos.update(dt);
  }

  /** Quien cae pegado al costado de una caja queda solapado con ella y no podría dar un paso: se le aparta por el lado más corto. */
  private desencaja(p: THREE.Vector3, dt: number) {
    const x = p.x - this.h.O.x, z = p.z - this.h.O.z, r = 0.349; let mx = 0, mz = 0, m = 0.34;
    for (let k = Math.floor((z - r) / 2); k <= Math.floor((z + r) / 2); k++) for (let i = Math.floor((x - r) / 2); i <= Math.floor((x + r) / 2); i++) for (const c of this.cubos.get(k * 400 + i) ?? []) {
      if (c.y1 - p.y <= 0.42 || c.y0 >= p.y + 1.8) continue;
      for (const [d, ax, az] of [[x + r - c.x0, -1, 0], [c.x1 - x + r, 1, 0], [z + r - c.z0, 0, -1], [c.z1 - z + r, 0, 1]]) { const todo = Math.min(x + r - c.x0, c.x1 - x + r, z + r - c.z0, c.z1 - z + r); if (todo > 0 && d === todo && d < m) { m = d; mx = ax * d; mz = az * d; } }
    }
    if (mx || mz) { const v = Math.min(1, (3 * dt) / Math.hypot(mx, mz)); p.x += mx * v; p.z += mz * v; }
  }

  // ---------- Lo que preguntan el HUD, el mapa y el sonido ----------
  hud(): { key: string; p: Record<string, string | number>; frac: number | null } | null {
    const s = this.guion.paso; if (!s) return null; const k = this.aguante ? this.aguanta / this.dura : null; const f = this.caido; return { key: f ? tx(f) : tx(this.guion.texto() ?? s.texto) + this.guion.cuenta(), p: {}, frac: k };
  }
  guia(): { pos: THREE.Vector3; exit: boolean } | null { const s = this.guion.paso; if (!s || s.busca) return null; const e = EN(this.guion.meta()!); return { pos: new THREE.Vector3(e.x, e.y, e.z).add(this.h.O), exit: !!s.salida }; }
  private planoDe(piso: number): PlanRect[] {
    const o = this.m.obra, l: PlanRect[] = [], por = new Map<string, [number, number, number, number]>();
    for (const s of o.suelos) { if (this.piso(s.y) !== piso) continue; const k = s.s.zona, b = por.get(k); if (!b) por.set(k, [s.x0, s.z0, s.x1, s.z1]); else { b[0] = Math.min(b[0], s.x0); b[1] = Math.min(b[1], s.z0); b[2] = Math.max(b[2], s.x1); b[3] = Math.max(b[3], s.z1); } }
    for (const [k, b] of por) l.push(Object.assign({ x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, w: b[2] - b[0], d: b[3] - b[1], kind: "room" as const }, { zona: k })); return l;
  }
  /** Planta del piso en el que se está, con sus puertas. */
  plano(player: PlanPose, marks: PlanMarks): FloorPlan {
    const piso = this.pisoMapa(), rects = this.bandas[piso].filter((r) => (r as unknown as { zona: string }).zona !== "escondite" || this.vistas.has("escondite")).map((r) => { const z = (r as unknown as { zona: string }).zona; return { ...r, current: z === this.zona, state: this.vistas.has(z) ? "clear" as const : "unseen" as const }; });
    const exits: PlanExit[] = this.n.puertas.filter((d) => this.piso(d.y) === piso && (d.tipo !== "panel" || d.aspecto === "hielo")).map((d) => ({ x: d.x, z: d.z, kind: this.guion.puerta(d) === "cerrada" ? "locked" as const : "door" as const })); for (const l of marks.loot) exits.push({ ...l }); if (marks.goal) exits.push({ x: marks.goal.x, z: marks.goal.z, kind: marks.goal.exit ? "extract" : "objective" });
    return { rects, paths: [], exits, player, bounds: { minX: 0, maxX: this.n.ancho, minZ: 3, maxZ: this.n.fondo } };
  }
  private pisoMapa() { const p = this.piso(this.yo.y - 0.4); return this.bandas[p].length ? p : 1; }
  acustica(): RaidPlace {
    const h = huecoEn(this.m.obra, this.yo.x, this.yo.y + 1, this.yo.z), r = this.bandas[this.pisoMapa()].find((q) => (q as unknown as { zona: string }).zona === this.zona) ?? this.bandas[0][0];
    return { theme: this.h.tema, type: "sala", w: r.w, d: r.d, h: h ? h.y1 - h.y0 : 3, open: false, center: { x: r.x + this.h.O.x, y: 0, z: r.z + this.h.O.z }, styles: [], props: [], started: this.despiertos > 0, cleared: this.despiertos === 0 };
  }
  repinta() { this.m.repinta(); }
  quita() {
    this.ojos?.quita(); this.hornos?.quita(); this.silencio?.quita(); this.aire?.quita();
    if (this.helado) this.h.frio(false); this.escarcha?.remove();
    enemyGround.at = null; enemyGround.nav = null; for (const p of this.pantallas) p.rt.dispose(); this.traza?.geometry.dispose(); this.traza?.removeFromParent(); this.asoma(); if (this.escena) this.escena.onBeforeRender = this.escena.onAfterRender = () => {};
    for (const l of [this.cajas, this.hojas.map((h) => h.box)]) for (const b of l) { const i = this.h.colliders.indexOf(b); if (i >= 0) this.h.colliders.splice(i, 1); }
    for (const m of this.moldes) { const i = this.h.shootables.indexOf(m); if (i >= 0) this.h.shootables.splice(i, 1); m.geometry.dispose(); }
    for (const t of [this.m.taller.c.lmA.value, this.m.taller.c.lmB.value]) t?.dispose(); disposeObject3D(this.raiz); this.raiz.removeFromParent();
  }
}
export type { Puerta };
