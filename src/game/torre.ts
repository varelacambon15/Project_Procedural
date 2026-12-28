// SHAFT//, el Descenso (rediseño 18/12, conectado el 24/12): torre infinita al estilo de un mundo misterioso. Entras con
// una pistola, cada planta es un mapa distinto del generador, buscas la cabina de bajada y lo que encuentras se queda en el
// pozo salvo que lo envíes o lo saques al vencer al jefe (cada 5 plantas). La corrupción sube con el tiempo: paga más, pero
// repuebla salas y, al colapsar, llega el Purgador, que cruza paredes y no muere.
// Las reglas viven en shaftpartida.ts (partida), corruption.ts y purger.ts (amenaza) y torreplanta.ts (mapa); aquí, la escena.
import { animeFx } from "./animefx";
import { abreCaja, Tienda, TIENDA, type Articulo, type Premio } from "./torretiendas";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { gateSound } from "./audio";
import type { CorruptionEvent, CorruptionPhase } from "./corruption";
import type { Dummy } from "./dummies";
import { liftEase, liftGear, liftHanger, signMat, type GateState } from "./gates";
import { coverMeshes } from "./props/mesh";
import { jefeDeClave, jefeDeTema, preparaJefe } from "./shaftjefemodelo";
import { JefeShaft, type SonidoJefe } from "./shaftjefes";
import { CuerpoPurga, dpsPurgador, pasoBolas, type PeleaHooks, type SonidoPurga } from "./purgadorpelea";
import { PurgadorFx } from "./purgadorfx";
import { FloorThreat, Purger, type PurgerEvent } from "./purger";
import type { RaidMap, RaidOptions } from "./raidgen";
import { MOD, Modulos, type ModDef } from "./torremods";
import { COFRES, CONDICIONES, INESTABLE, TRATO, contenido, type CofreId, type Contenido, type TratoId } from "./torrecosas";
import { EscenaPlanta, type EscenaHooks } from "./torreescena";
import { EXTRA_ODDS } from "./secretplan";
import { Retos, type Zona } from "./torreretos";
import { esReto, SalaEspecial, TRAGA, type PremioSala } from "./torresalas";
import { EVENTO, EVENTOS, Eventos, eventosDe, type EventoId } from "./torreeventos";
import { addFragments, defeatBoss, descend, floorInfo, floorTheme, keepGoing, startRun, stratumOf, type EntryWeapon, type FloorInfo, type ShaftRun } from "./shaftpartida";
import { DOORS, WALLS } from "./shaftrun";
import { COFRE, pisada, sitioLibre, type Bulto } from "./torresitio";
import { TORRE, dificultad, porEstrato, preparaPlanta, salasDe, salasDeMas, type PlantaLista, type SitioCabina } from "./torreplanta";

export interface TorreHooks {
  colliders: THREE.Box3[]; /** Origen del mapa en el mundo. */ origen: THREE.Vector3;
  /** Monta la planta (raid.start) con la preparación dada y el índice de nivel de los enemigos. */
  monta(seed: number, opt: RaidOptions, prep: (m: RaidMap) => void, indice: number): { pos: THREE.Vector3; yaw: number };
  jugador(): { pos: THREE.Vector3; eye: THREE.Vector3; vel: THREE.Vector3; grounded: boolean };
  /** Arma en la mano: daño por bala, cadencia, tipo y postas (null: puños). */
  arma(): { dano: number; cadencia: number; type: string; pellets: number } | null;
  crea(kind: string, at: THREE.Vector3): Dummy;
  /** Le pone su nombre al Purgador (o a un jefe o eco: clave de texto). */ bautiza(d: Dummy, clave?: string): void; /** Sonidos de los jefes de estrato. */ jefeSuena(que: SonidoJefe, at: THREE.Vector3, tam: number): void;
  /** Centro de una sala ya pisada y lejos del jugador (o null). */ salaLejos(): THREE.Vector3 | null;
  suelo(x: number, z: number, y: number): number;
  repuebla(kinds: string[]): boolean; salas(): number; vivos(): number;
  hiere(dmg: number, de: THREE.Vector3): void; /** Devuelve vida (fracción de la máxima). */ cura(k: number): void; trazo(a: THREE.Vector3, b: THREE.Vector3, color: string): void; disparo(at: THREE.Vector3, tipo: string): void;
  di(key: string, p?: Record<string, string | number>): void; tiembla(k: number): void; /** Módulo recién ganado (aviso y ventajas). */ modulo(id: string): void;
  /** Lo que necesita la escena de la planta (cofres, santuario, afijos). */ escena: Omit<EscenaHooks, "origen" | "colliders" | "crea" | "suelo" | "di" | "jugador">;
  /** Nivel del jugador: escala el daño de lo que explota. */ nivel(): number;
  /** Sala de pelea en la que está el jugador, ya sin nadie (null: ninguna). */ sala(): Zona | null; /** Sala de la planta (por su índice) y sala ya pisada, lejos del jugador. */ zona(i: number): Zona | null; zonaLejos(): Zona | null; /** Un rayo que cae. */ rayo(at: THREE.Vector3): void; /** Algo que se puede acertar a tiros. */ tirable(o: THREE.Object3D, on: boolean): void;
  /** Reglas que cambia un evento mientras dura. */ regla(que: "gravedad" | "sinluz" | "sinmapa", on: boolean): void;
  /** Llegada del Purgador, por pasos: la música se corta, se va la luz, vuelve, está aquí y se ha ido. */ purga(fase: "silencio" | "negro" | "luz" | "esta" | "fuera"): void;
  /** Sonidos, golpes y roturas del Purgador. */ purgaSuena(que: SonidoPurga, at: THREE.Vector3): void; rompe(at: THREE.Vector3, r: number): void; camara(): THREE.Camera; /** Lo cerca que lo tienes (0-1): oscurece los bordes de la vista. */ presencia(k: number): void;
  /** Golpe de efecto en un punto: llegada, salto o dispersión del Purgador. */ efecto(que: "llega" | "salta" | "dispersa", at: THREE.Vector3): void;
}

/** Llegada del Purgador (s): un parpadeo, el apagón, la puerta que se abre sola y él. */
export const LLEGADA = { luces: [[1, "negro"], [1.1, "luz"], [1.22, "negro"], [2.75, "luz"]] as [number, "negro" | "luz"][], puerta: 1.9, fin: 3.3, /** Lo que anda recto hasta estar fuera. */ sale: 2.2 };
let modelo: Promise<THREE.Object3D | null> | null = null;
const cabinaGlb = () => (modelo ??= new GLTFLoader().loadAsync("./shaft/shaft_cabina.glb").then((g) => g.scene as THREE.Object3D, () => null));

/** Cabina de ascensor: la del modo antiguo, con sus cajas, sus hojas y su cartel de estado. */
export class Cabina {
  readonly g = new THREE.Group(); private hojas: { o: THREE.Object3D; z: number }[] = []; private carros: THREE.Group[] = []; private carteles: THREE.Mesh[] = [];
  private k = 0; private meta = 0; private cajas: THREE.Box3[] = []; private puerta = new THREE.Box3(); private visto: GateState | "" = "";
  constructor(scene: THREE.Scene, private col: THREE.Box3[], o: THREE.Vector3, s: SitioCabina, private rotulo: string) {
    this.g.name = "torre_cabina"; this.g.position.set(o.x + s.x, 0, o.z + s.z); this.g.rotation.y = Math.atan2(-s.dz, s.dx); scene.add(this.g); this.g.updateMatrixWorld(true);
    const gear = new THREE.Group(); gear.position.x = 2.0; gear.add(...coverMeshes(liftGear(), 0)); this.g.add(gear);
    for (let i = 0; i < 2; i++) { const h = new THREE.Group(); h.position.set(2.0, 0, (i ? 1 : -1) * 0.5); h.add(...coverMeshes(liftHanger(), 0)); this.carros.push(h); this.g.add(h); }
    for (const l of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.26), signMat("closed")); m.position.set(l < 0 ? 1.93 : 2.16, l < 0 ? 2.98 : 2.62, l < 0 ? 1.2 : 0); m.rotation.y = l * Math.PI / 2; this.carteles.push(m); this.g.add(m); }
    this.g.add(forro(), this.numero());
    void cabinaGlb().then((src) => {
      if (!src || !this.g.parent) return; const r = src.clone(true); this.g.add(r); r.updateMatrixWorld(true);
      for (const n of ["mov_puerta_L", "mov_puerta_R"]) { const h = r.getObjectByName(n); if (h) this.hojas.push({ o: h, z: h.position.z }); } this.coloca();
      const scr = r.getObjectByName("pantalla_planta") as THREE.Mesh | undefined; if (scr) {
        // (la caja sale con el desplegado en cruz: la cara que se ve, la de −X, cogería un trozo del lienzo; ver shaftrun.ts)
        const q = scr.geometry; if (!q.userData.uvPlana) { q.userData.uvPlana = true; q.computeBoundingBox(); const bb = q.boundingBox!, P = q.attributes.position, uv = q.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getZ(i) - bb.min.z) / (bb.max.z - bb.min.z || 1), (P.getY(i) - bb.min.y) / (bb.max.y - bb.min.y || 1)); uv.needsUpdate = true; }
        scr.material = this.matNumero ??= numeroMat(this.rotulo);
      }
    });
    const v = new THREE.Vector3(), mk = (b: readonly number[]) => { const q = new THREE.Box3(); for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) q.expandByPoint(this.g.localToWorld(v.set(x, y, z))); return q; };
    this.cajas = WALLS.map(mk); this.puerta = mk(DOORS); col.push(...this.cajas, this.puerta);
  }
  private matNumero: THREE.MeshBasicMaterial | null = null;
  /** Número de planta en grande junto a la puerta, por fuera. */
  private numero() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), this.matNumero ??= numeroMat(this.rotulo)); m.position.set(2.2, 1.72, 1.72); m.rotation.y = Math.PI / 2; return m; }
  abre(on: boolean) { if ((on ? 1 : 0) !== this.meta) { this.meta = on ? 1 : 0; gateSound(on ? "unlock" : "bolt", 3); } }
  get abierta() { return this.k > 0.5; }
  dentro(p: THREE.Vector3) { const l = this.g.worldToLocal(p.clone()); return Math.abs(l.x) < 2.02 && Math.abs(l.z) < 2.0 && p.y < 1.5; }
  punto(x: number, y: number, z: number) { return this.g.localToWorld(new THREE.Vector3(x, y, z)); }
  /** Rumbo (yaw del jugador) mirando a la puerta desde dentro. */ get yaw() { return this.g.rotation.y - Math.PI / 2; }
  private coloca() { const go = liftEase(this.k) * 0.98; for (const h of this.hojas) h.o.position.z = h.z + (h.z >= 0 ? 1 : -1) * go; this.carros.forEach((h, i) => { h.position.z = (i ? 1 : -1) * (0.5 + go); }); }
  update(dt: number) {
    if (this.k !== this.meta) { this.k = THREE.MathUtils.clamp(this.k + Math.sign(this.meta - this.k) * dt / 0.9, 0, 1); this.coloca(); const i = this.col.indexOf(this.puerta); if (this.abierta && i >= 0) this.col.splice(i, 1); else if (!this.abierta && i < 0) this.col.push(this.puerta); }
    const st: GateState = this.k >= 1 ? "open" : this.k <= 0 ? "closed" : "moving"; if (st !== this.visto) { this.visto = st; for (const m of this.carteles) m.material = signMat(st); }
  }
  quita() { for (const b of [...this.cajas, this.puerta]) { const i = this.col.indexOf(b); if (i >= 0) this.col.splice(i, 1); } this.g.removeFromParent(); for (const m of this.carteles) m.geometry.dispose(); this.matNumero?.map?.dispose(); this.matNumero?.dispose(); }
}

function numeroMat(txt: string) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const g = c.getContext("2d")!; g.fillStyle = "#0a0d0f"; g.fillRect(0, 0, 256, 64); g.strokeStyle = "#6b5a2c"; g.lineWidth = 2; g.strokeRect(5, 5, 246, 54);
  g.fillStyle = "#ffb84a"; g.font = "700 44px ui-monospace, Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, 128, 35); g.fillStyle = "rgba(0,0,0,.28)"; for (let y = 6; y < 60; y += 4) g.fillRect(6, y, 244, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}
/** Lo que se ve por fuera: costillas, zócalo, cornisa, franja de aviso y la máquina encima. Una malla por color. */
let forroGeo: { g: THREE.BufferGeometry; m: THREE.Material }[] | null = null;
function forro() {
  if (!forroGeo) {
    const B = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), gris: THREE.BufferGeometry[] = [], osc: THREE.BufferGeometry[] = [], ama: THREE.BufferGeometry[] = [];
    const X0 = -2.28, X1 = 2.16, Z = 2.2, H = 3.2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) gris.push(B(0.12, H, 0.1, X0 + 0.1 + i * (X1 - X0 - 0.2) / 5, H / 2, s * (Z + 0.05))); // (costillas de los lados)
      for (const y of [0.95, 2.1]) for (let i = 0; i < 5; i++) osc.push(B(0.66, 0.9, 0.03, X0 + 0.54 + i * 0.85, y, s * (Z + 0.02))); // (paños hundidos)
      gris.push(B(0.16, H, 0.62, X1 + 0.04, H / 2, s * 1.92)); osc.push(B(0.05, 2.3, 0.3, X1 + 0.13, 1.35, s * 1.92)); ama.push(B(0.03, 2.42, 0.07, X1 + 0.05, 1.21, s * 1.1)); // (jambas)
    }
    for (let i = 0; i < 6; i++) gris.push(B(0.1, H, 0.12, X0 - 0.05, H / 2, -Z + 0.1 + i * (2 * Z - 0.2) / 5));
    osc.push(B(X1 - X0 + 0.3, 0.28, 2 * Z + 0.3, (X0 + X1) / 2, 0.14, 0)); gris.push(B(X1 - X0 + 0.34, 0.16, 2 * Z + 0.34, (X0 + X1) / 2, H + 0.02, 0));
    // Máquina: bastidor, motor, polea y cables hacia arriba
    osc.push(B(2.4, 0.18, 1.5, -0.2, H + 0.2, 0), B(0.9, 0.7, 0.8, -0.8, H + 0.62, 0), B(0.5, 0.5, 0.36, 0.2, H + 0.52, -0.5)); gris.push(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 18).rotateX(Math.PI / 2).translate(0.25, H + 0.72, 0.1), new THREE.CylinderGeometry(0.12, 0.12, 1.2, 10).rotateX(Math.PI / 2).translate(0.25, H + 0.72, 0.1));
    for (const z of [0.02, 0.1, 0.18]) osc.push(new THREE.CylinderGeometry(0.018, 0.018, 3.4, 5).translate(0.62, H + 2.3, z)); ama.push(B(0.92, 0.07, 0.82, -0.8, H + 0.42, 0));
    const mk = (l: THREE.BufferGeometry[], color: number, metalness: number) => { const g = mergeGeometries(l.map((q) => { const n = q.index ? q.toNonIndexed() : q; return n; }))!; return { g, m: new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness }) }; };
    forroGeo = [mk(gris, 0x4a525a, 0.45), mk(osc, 0x1f2429, 0.35), mk(ama, 0xb8872c, 0.2)];
  }
  const o = new THREE.Group(); for (const q of forroGeo) o.add(new THREE.Mesh(q.g, q.m)); return o;
}

export class Torre {
  run: ShaftRun | null = null; info: FloorInfo | null = null; threat: FloorThreat | null = null;
  llegada: Cabina | null = null; bajada: Cabina | null = null; planta: PlantaLista | null = null; map: RaidMap | null = null;
  /** Bajas y fragmentos ganados en total (resumen). */ ganados = 0;
  /** Módulos de la partida. */ mods = new Modulos(); /** Lo que falta para que el Purgador salga (Señuelo de firma). */ private esperaT = 0;
  /** Qué hay en esta planta y su escena. */ contenido: Contenido | null = null; escena: EscenaPlanta | null = null;
  /** Tratos del santuario en vigor: duran el estrato (la vida, la fuerza de los enemigos y la Codicia) o hasta que llega el Purgador. */ tratos = { estrato: 0, vida: 0, riesgo: 0, codicia: 0, eco: false, mas: 0 };
  private purgador = new Purger(); private cuerpos: CuerpoPurga[] = []; private fx: PurgadorFx | null = null; private patrullaT = 0; private salasN = 0; private ladoT = 0; private lado = 1; private salto: { t: number; at: THREE.Vector3 } | null = null; private superT = 0; private rafaga = 0; private abreT = 0; private faseVista: CorruptionPhase = "estable";
  constructor(private scene: THREE.Scene, private h: TorreHooks) { }
  get active() { return !!this.run && this.run.phase !== "ended"; }
  get corrupcion() { return this.threat?.corruption.value ?? 0; }
  get fase(): CorruptionPhase { return this.threat?.corruption.phase ?? "estable"; }
  get codicia() { const g = this.mods.codicia(this.threat?.corruption.greed ?? 1); return (this.condicion === "inestable" ? 1 + (g - 1) * INESTABLE.codicia : g) + this.tratos.codicia + (this.ev.es("aceleron") ? EVENTO.codicia : 0); }
  get condicion() { return this.contenido?.condicion ?? null; }
  /** Corrupción a la que llega el Purgador. */ get tope() { return Math.min(this.mods.tope, this.tratos.eco ? TRATO.eco : 100); }
  /** Vida máxima que dejan los tratos y la botica. */ get vidaTrato() { return (1 - this.tratos.vida) * (1 + this.tratos.mas); }
  /** El puesto de la planta (null: no hay). */ tienda: Tienda | null = null;
  /** Lo que cuesta un artículo hoy, con las rebajas de los módulos. */ precioDe(a: Articulo) { return a.id === "vendellave" ? a.precio : Math.max(1, Math.round(a.precio * this.mods.precio * this.rebaja)); }
  /** Sala especial de la planta. */ sala: SalaEspecial | null = null;
  /** Lo que cuesta una tirada. */ get precioTirada() { return porEstrato(TRAGA.precio, this.run?.floor ?? 1, TORRE.tienda.estrato); }
  /** Entrega lo que da una sala especial; las armas las da quien llama. */
  daSala(p: PremioSala): ModDef | null {
    const r = this.run!; if (p.t === "fg") this.gana(porEstrato(p.n, r.floor, TORRE.tienda.estrato), false); else if (p.t === "llaves") r.keys += p.n; else if (p.t === "corrupcion") { this.h.tiembla(0.25); this.senal((c) => c.add(p.n)); }
    else if (p.t === "modulo") { const m = this.mods.de(p.r, (Math.random() * 2 ** 31) | 0, r.floor, 1)[0]; if (m) { this.mods.coge(m.id); return m; } this.gana(porEstrato(100, r.floor, TORRE.tienda.estrato), false); } return null;
  }
  /** Veces que has dispersado al Purgador y segundos jugados en esta partida. */ dispersos = 0; reloj = 0;
  /** Rebajas en marcha. */ get rebaja() { return this.ev.es("rebajas") ? EVENTO.precio : 1; }
  /** Tormentas, asaltos, ladrones y salas de reto. */ retos: Retos | null = null;
  /** Eventos de la planta. */ ev = new Eventos([]);
  /** ¿Se puede comprar? (sin mirar los fragmentos) */ hayDe(a: Articulo) { return a.quedan > 0 && (a.id !== "vendellave" || this.llaves > 0) && (a.id !== "vidamax" || !this.tratos.mas) && (a.id !== "calma" || this.corrupcion > 0) && (!a.mod || this.mods.n(a.mod.id) < a.mod.max); }
  /** Paga y entrega lo que es de la torre (módulos, llaves, corrupción, vida máxima); las armas, la vida y la munición las da quien llama. */
  compra(a: Articulo): boolean { if (!this.hayDe(a)) return false; const r = this.run!; if (a.id === "vendellave") { r.keys--; this.gana(a.precio, false); a.quedan--; return true; } if (!this.paga(this.precioDe(a))) return false; a.quedan--; if (a.mod) this.mods.coge(a.mod.id); else if (a.id === "llave") r.keys++; else if (a.id === "calma") this.senal((c) => c.add(-TIENDA.frena)); else if (a.id === "vidamax") { this.tratos.estrato = this.estrato; this.tratos.mas = TIENDA.mas; } return true; }
  /** Caja del mercado negro: lo suyo de la torre lo entrega ya; las armas, quien llama. */
  caja(): Premio & { mod?: ModDef } { const p = abreCaja(Math.random(), Math.random()), r = this.run!; if (p.t === "llaves") r.keys += p.n; else if (p.t === "fg") this.gana(p.n, false); else if (p.t === "modulo") { const m = this.mods.de(p.r, (Math.random() * 2 ** 31) | 0, r.floor, 1)[0]; if (!m) { this.gana(90, false); return { t: "fg", n: 90 }; } this.mods.coge(m.id); return { ...p, mod: m }; } return p; }
  get llaves() { return this.run?.keys ?? 0; }
  /** Cartas para bajar: con «Sin respiro», una más. */ cartas(fin: boolean) { const r = this.run!; return this.mods.cartas(r.seed, r.floor + 1, fin, this.condicion ? CONDICIONES[this.condicion].cartas : 3); }
  /** Abre un cofre cerrado si hay llaves. */
  abreCerrado(c: { id: CofreId; g: THREE.Group }) { const n = COFRES[c.id].llaves, r = this.run!; if (r.keys < n) return false; r.keys -= n; c.g.userData.locked = false; return true; }
  /** Premio de un cofre recién abierto. Los de siempre dan fragmentos y botín al azar (null). */
  premio(at: THREE.Vector3): { id: CofreId; fg: number; arma: (typeof COFRES)[CofreId]["arma"]; mod: ModDef | null; llave: boolean } | null {
    const c = this.escena?.abierto(at), r = this.run; if (!c || !r) return null; if (c.id === "cebo") { const d = this.escena!.despierta(c); this.h.efecto("salta", d.center.clone()); this.h.escena.suena("aviso", at); this.h.tiembla(0.3); this.h.di("to.sl.cebo"); return { id: c.id, fg: 0, arma: null, mod: null, llave: false }; } const D = COFRES[c.id], mod = D.modulo ? this.mods.de(D.modulo, (r.seed ^ Math.imul(r.floor, 7919) ^ D.color) >>> 0, r.floor, 1)[0] ?? null : null;
    const fg = this.gana(porEstrato(D.fg + (D.modulo && !mod ? 100 : 0), r.floor, TORRE.fg.estrato)), llave = Math.random() < D.llave; if (llave) r.keys++; if (mod) this.mods.coge(mod.id); return { id: c.id, fg, arma: D.arma, mod, llave };
  }
  /** ¿Se puede pagar este trato? `armas`: armas del pozo que llevas. */
  puede(t: TratoId, armas: number) { return t === "peso" || t === "ofrenda" ? armas > 0 && (t === "peso" || this.run!.fragments >= TRATO.ofrenda) : t === "sangre" ? !this.tratos.vida : t === "eco" ? !this.tratos.eco && !this.purgador.present : t === "tiempo" ? !this.purgador.present : true; }
  /** Cierra el trato (lo del arma lo hace quien llama). Devuelve los módulos a elegir, si los da. */
  cierra(t: TratoId): ModDef[] {
    const r = this.run!, T = this.tratos, s = (r.seed ^ Math.imul(r.floor, 104729)) >>> 0; T.estrato = this.estrato; this.escena?.gasta();
    if (t === "sangre") { T.vida = TRATO.sangre; return this.mods.de("raro", s, r.floor, 1); }
    if (t === "tiempo") { this.senal((c) => c.add(TRATO.tiempo)); return this.mods.de("raro", s, r.floor, 3); }
    if (t === "eco") { T.eco = true; return this.mods.de("legendario", s, r.floor, 1); }
    if (t === "riesgo") { T.riesgo = TRATO.riesgo; T.codicia = TRATO.codicia; } else if (t === "peso") r.keys += TRATO.peso; else if (t === "ofrenda") this.paga(TRATO.ofrenda); return [];
  }

  /** ¿Es el Purgador? (no se le remata ni suelta nada). */ esPurgador(d: Dummy) { return this.cuerpos.some((c) => c.d === d); }
  get purga() { return this.purgador; }
  /** Daño de los enemigos (sube en Crítica). */ get danoEnemigo() { return this.threat?.corruption.enemyDamageMul ?? 1; }

  empieza(seed: number, arma: EntryWeapon): { pos: THREE.Vector3; yaw: number } | null {
    const r = startRun(seed, arma); if (!r.ok) return null; this.para(); this.run = r.value; this.ganados = this.dispersos = this.reloj = 0; this.purgador = new Purger(); this.mods = new Modulos(); this.tratos = { estrato: 0, vida: 0, riesgo: 0, codicia: 0, eco: false, mas: 0 };
    return this.construye(floorInfo(seed, 1), new FloorThreat(this.purgador, { stratum: 1 }, () => dpsPurgador(this.dps())));
  }
  private dps() { const a = this.h.arma(); return a ? a.dano * a.pellets * (a.cadencia / 60) * 0.55 : 60; }
  private construye(f: FloorInfo, t: FloorThreat) {
    f = { ...f, theme: floorTheme(this.run!.seed, f.floor) }; this.quitaPlanta(); this.info = f; this.threat = t; const C = (this.contenido = contenido(this.run!.seed, f)); this.tienda = C.tienda ? new Tienda(C.tienda, this.run!.seed, f, this.mods) : null; if (this.tratos.estrato !== f.stratum) this.tratos = { estrato: f.stratum, vida: 0, riesgo: 0, codicia: 0, eco: this.tratos.eco, mas: 0 }; if (f.corrupt) t.corruption.value = Math.max(t.corruption.value, f.startCorruption); t.corruption.setFrozen(f.boss); t.corruption.cursed = [...this.mods.ritmo, ...(C.condicion === "inestable" ? [INESTABLE.ritmo] : [])]; this.esperaT = 0;
    const d = dificultad(f), at = this.h.monta((this.run!.seed * 31 + f.floor * 977) >>> 0, { rooms: salasDe(f) + salasDeMas(this.run!.seed, f), hondo: true, difficulty: d.nivel, theme: f.theme, layout: "chain", secrets: f.boss ? false : { ...EXTRA_ODDS, shortcut: 0 }, /* (sin atajos: aquí una compuerta que «se abre desde el otro lado» parecía una puerta rota) */ objectives: !f.boss && f.floor > 2, props: "shaft" }, (m) => { this.map = m; this.planta = preparaPlanta(m, f, C); }, d.indice);
    const P = this.planta!; this.asienta(P); this.bajada = new Cabina(this.scene, this.h.colliders, this.h.origen, P.bajada, `−${f.floor} ▼`); if (P.llegada) this.llegada = new Cabina(this.scene, this.h.colliders, this.h.origen, P.llegada, `−${f.floor}`);
    this.escena = new EscenaPlanta(this.scene, { ...this.h.escena, origen: this.h.origen, colliders: this.h.colliders, crea: this.h.crea, suelo: this.h.suelo, di: this.h.di, jugador: this.h.jugador }, C, f.floor, this.h.nivel(), this.tratos.riesgo, P); this.sala = C.sala && P.especial ? new SalaEspecial(C.sala, this.run!.seed, f.floor) : null; if (this.sala?.id === "cebo") this.escena.ponCebo(P.especial!, this.sala.cebo); this.ev = new Eventos(eventosDe(this.run!.seed, f, C.tienda, C.condicion === "apagon")); this.escena.alMarcado = () => this.marcadoCae(); this.escena.alLlave = () => { this.run!.keys++; this.h.di("to.llave", { n: this.run!.keys }); };
    { const E = this.escena; this.retos = new Retos({ scene: this.scene, jugador: () => this.h.jugador().pos, suelo: this.h.suelo, hueco: (s, p) => E.hueco(s, p), crea: this.h.crea, llega: (at) => this.h.efecto("salta", at.clone().setY(at.y + 1)), rayo: this.h.rayo, explota: this.h.escena.explota, nombre: this.h.escena.nombre, tirable: this.h.tirable, regla: (que, on) => this.regla(que, "sala", on), rompe: (at, grande) => { const F = animeFx(this.scene), c = grande ? 0xffb84a : 0x6fe0d0; F.explosion(at, c, grande ? 1.3 : 0.8); F.cristales(at, c, grande ? 1.2 : 0.8, grande ? 12 : 7, 0.8); }, suena: this.h.escena.suena, di: this.h.di,
      fg: (n) => this.gana(porEstrato(n, f.floor, TORRE.fg.estrato)), cofre: (id, at, yaw) => E.premioEn(id, at, yaw), quitaCofre: this.h.escena.quitaCofre, nivel: this.h.nivel, estrato: () => this.estrato }); }
    if (f.boss) { const j = jefeDeTema(f.theme); if (j) preparaJefe(j); }
    this.salasN = this.h.salas(); this.patrullaT = TORRE.patrulla; this.abreT = 0.9; this.faseVista = this.fase;
    return this.llegada ? { pos: this.llegada.punto(-0.5, 0, 0), yaw: this.llegada.yaw } : at;
  }
  /** Cofres, santuario, puesto y máquina: a un hueco de verdad de su sala, ahora que está construida. */
  private asienta(P: PlantaLista) {
    const O = this.h.origen, col = this.h.colliders, puestos: THREE.Box3[] = []; const pon = (s: SitioCabina, sala: number, b: Bulto, pared: boolean) => {
      const r = this.map!.rooms[sala]; if (!r) return; const q = sitioLibre({ x: O.x + s.x, z: O.z + s.z, dx: s.dx, dz: s.dz }, b, { x0: O.x + r.cx - r.w / 2, x1: O.x + r.cx + r.w / 2, z0: O.z + r.cz - r.d / 2, z1: O.z + r.cz + r.d / 2 }, [...col, ...puestos], pared); if (!q) return;
      s.x = q.x - O.x; s.z = q.z - O.z; s.dx = q.dx; s.dz = q.dz; const p = pisada(s, { ...b, delante: 0 }); puestos.push(new THREE.Box3(new THREE.Vector3(O.x + p.x0, 0, O.z + p.z0), new THREE.Vector3(O.x + p.x1, 2, O.z + p.z1)));
    };
    for (const s of P.cofres) pon(s, P.boveda, COFRE, false);
    if (P.santuario) pon(P.santuario, P.santuario.sala, { ancho: 1, fondo: 0.75, delante: 1.4 }, true); if (P.tienda) pon(P.tienda, P.tienda.sala, { ancho: 1.4, fondo: 0.62, delante: 1.5 }, true);
    if (P.especial) pon(P.especial, P.especial.sala, this.contenido?.sala === "cebo" ? { ancho: 3.6, fondo: 0.7, delante: 1.4 } : { ancho: 0.7, fondo: 0.5, delante: 1.4 }, true);
  }
  /** Baja de planta (o sigue al estrato siguiente tras el jefe). */
  baja() {
    const r = this.run; if (!r) return null; const paga = r.phase === "floor" ? this.gana(porEstrato(TORRE.fg.planta + TORRE.fg.porPlanta * r.floor, r.floor, TORRE.fg.estrato), false) : 0;
    const x = r.phase === "decision" ? keepGoing(r) : descend(r); if (!x.ok) return null;
    return { ...this.construye(x.value, this.threat!.descend(x.value.stratum)), paga };
  }
  /** Fragmentos (con la Codicia de la corrupción). Devuelve los que entran. */
  gana(n: number, codicia = true) { if (!this.run || this.run.phase === "ended") return 0; const v = Math.round(n * (codicia ? this.codicia : 1) * this.mods.fragmentos * (this.condicion ? CONDICIONES[this.condicion].fg : 1) * (this.ev.es("bonanza") ? EVENTO.fg : 1)); addFragments(this.run, v); this.ganados += v; return v; }
  /** Sube la barra a mano (arma corrupta). */ corrompe(n: number) { if (!this.info?.boss && !this.purgador.present) this.senal((c) => c.add(n)); }
  paga(n: number) { return !!this.run && addFragments(this.run, -n).ok; }
  /** Baja de un enemigo: fragmentos por su talla (el Purgador deja los suyos al dispersarse). */
  baja_enemigo(d: Dummy, elite: boolean) {
    if (!this.active || this.esPurgador(d)) return 0; const F = TORRE.fg; if (this.escena?.esCopia(d)) return this.gana(4); this.escena?.eco(d); const n = d.kind.boss ? F.guardian : elite ? F.elite : F.baja;
    if (elite && !d.kind.boss) this.senal((c) => c.killElite()); return this.gana(porEstrato(n, this.run!.floor, F.estrato));
  }
  cofre() { const [a, b] = TORRE.fg.cofre; return this.gana(porEstrato(a + Math.random() * (b - a), this.run!.floor, TORRE.fg.estrato)); }
  /** Jefe vencido: fragmentos, cofre del estrato y la decisión. Devuelve la rareza del cofre. */
  jefeVencido() { const r = this.run; if (!r) return null; const c = defeatBoss(r); if (!c.ok) return null; r.carried = r.carried.filter((x) => x !== c.value); this.gana(porEstrato(TORRE.fg.jefe, r.floor, TORRE.fg.estrato)); this.bajada?.abre(true); return c.value.rarity; }
  private senal(f: Parameters<FloorThreat["signal"]>[0]) { if (this.threat) this.eventos(this.threat.signal(f)); }

  /** Un paso. Devuelve true si el jugador está en la cabina de bajada abierta. */
  update(dt: number, tdt = dt): boolean {
    if (!this.active || !this.threat) return false; const p = this.h.jugador(); this.reloj += dt;
    if (this.abreT > 0 && (this.abreT -= dt) <= 0) { this.llegada?.abre(true); if (!this.info!.boss) this.bajada?.abre(true); }
    // (la cabina de llegada se cierra a tu espalda al alejarte: no se vuelve arriba)
    if (this.llegada?.abierta && !this.llegada.dentro(p.pos) && this.llegada.g.position.distanceTo(p.pos) > 7 && this.llegaT < 0 && this.saleT <= 0) this.llegada.abre(false);
    this.llegada?.update(dt); this.bajada?.update(dt);
    const n = this.h.salas(); if (n > this.salasN) { for (; this.salasN < n; this.salasN++) { this.senal((c) => c.clearRoom()); if (this.mods.limpia) this.senal((c) => c.add(-this.mods.limpia)); this.gana(this.mods.sala * porEstrato(TORRE.fg.sala, this.run!.floor, TORRE.fg.estrato)); } }
    this.mods.tick(dt); this.escena?.update(tdt); this.retos?.update(tdt);
    if (this.abreT <= 0) for (const e of this.ev.tick(tdt, (id) => this.puedeEvento(id))) if (e.que === "empieza") this.empiezaEvento(e.id); else this.acabaEvento(e.id);
    // Ancla: quieto y sin nadie cerca, la barra se para justo antes del colapso. Avaricia: el Purgador no espera al 100 %
    const ancla = this.mods.has("ancla") && this.corrupcion >= MOD.ancla && this.corrupcion < 100 && Math.hypot(p.vel.x, p.vel.z) < 0.5 && this.h.vivos() === 0;
    if (this.abreT <= 0 && !ancla) this.eventos(this.threat.tick(tdt));
    if (this.tope < 100 && !this.purgador.present && !this.info!.boss && this.corrupcion >= this.tope) this.senal((c) => c.add(100));
    if (this.esperaT > 0 && (this.esperaT -= tdt) <= 0 && this.purgador.present) this.llega();
    this.llegando(tdt);
    // Inestable o peor: las salas limpias se vuelven a poblar (en Crítica, con un élite): hay más que ganar… y que temer
    if (!this.info!.boss && this.corrupcion >= 40 && !this.purgador.present && (this.patrullaT -= tdt) <= 0) {
      this.patrullaT = TORRE.patrulla * (this.corrupcion >= 70 ? 0.7 : 1);
      if (this.h.vivos() < 14 && this.h.repuebla(this.corrupcion >= 70 ? ["cyberelite", "cyberpistol", "spider"] : ["cyberpistol", "cyberpistol", "spider"])) this.h.di("to.patrulla");
    }
    this.purgadorTick(tdt, p); this.purgadorFx(tdt, p); if (this.info!.boss) this.jefeTick(tdt);
    return !!this.bajada?.abierta && this.bajada.dentro(p.pos);
  }
  // ---------- Eventos de planta ----------
  private puedeEvento(id: EventoId) { if (this.purgador.present) return false; if (id === "carrera") return !!this.h.zonaLejos() && !this.retos?.reto; return id === "marcado" || id === "capsula" || id === "asalto" || id === "ladron" ? !!this.h.sala() && !this.retos?.reto : id === "dejavu" ? this.salasN > 0 : true; }
  private quienRegla = new Map<string, Set<string>>();
  /** Una regla puede pedirla a la vez un evento y una sala: se pone con el primero y se quita con el último. */
  private regla(que: Parameters<TorreHooks["regla"]>[0], quien: "evento" | "sala", on: boolean) { const q = this.quienRegla.get(que) ?? new Set<string>(), antes = q.size > 0; this.quienRegla.set(que, q); if (on) q.add(quien); else q.delete(quien); if (antes !== q.size > 0) this.h.regla(que, q.size > 0); }
  private empiezaEvento(id: EventoId) {
    const p = this.h.jugador().pos; if (id === "gravedad" || id === "sinluz" || id === "sinmapa") this.regla(id, "evento", true);
    if (id === "aceleron" || id === "respiro") this.ritmoEvento(id);
    if (id === "tormenta") this.retos!.tormenta(true); if (id === "asalto") this.retos!.asalto(this.h.sala()!); if (id === "ladron") this.retos!.ladron(this.h.sala()!); if (id === "carrera") this.retos!.carrera(this.h.zonaLejos()!);
    if (id === "dejavu" && !this.h.repuebla(["cyberpistol", "cyberrifle", "cyberpistol", "spider"])) return; // (si no queda sala libre, no se anuncia)
    if (id === "marcado" || id === "capsula") {
      const s = this.h.sala()!, q = this.escena!.hueco(s, p); this.h.efecto("salta", q.clone().setY(q.y + 1));
      if (id === "marcado") this.escena!.marcado(q, EVENTO.vida); else this.escena!.capsula(q, Math.atan2(p.x - q.x, p.z - q.z));
    }
    this.h.escena.suena("aviso", p); this.h.tiembla(0.12); this.h.di(`to.ev.${id}.a`, { s: EVENTOS[id].dura });
  }
  private acabaEvento(id: EventoId) { if (id === "gravedad" || id === "sinluz" || id === "sinmapa") this.regla(id, "evento", false); if (id === "aceleron" || id === "respiro") this.ritmoEvento(null); if (id === "marcado") this.h.di("to.ev.marcado.f"); if (id === "tormenta") this.retos?.tormenta(false); if (id === "carrera") this.retos?.acabaCarrera(); }
  /** Pulsa la seta de una sala de reto. ¿Ha empezado? */
  pulsaReto(): boolean { const S = this.sala, M = this.escena?.sitioMaquina, E = this.planta?.especial, z = E && this.h.zona(E.sala); if (!S || !esReto(S.id) || S.cerrada || !M || !z || !this.retos || this.retos.reto || this.purgador.present) return false; this.h.di(`to.sl.${S.id}.a`); this.retos.empieza(S.id, z, M.at.clone().add(new THREE.Vector3(Math.sin(M.yaw), 0, Math.cos(M.yaw)).multiplyScalar(2.1)), M.yaw, (ok) => { if (ok || ++S.n >= 2) S.cerrada = true; }); return true; }
  /** La corrupción corre el doble (Acelerón) o se para (Respiro). */
  private ritmoEvento(id: "aceleron" | "respiro" | null) { const c = this.threat?.corruption; if (!c) return; if (!this.info!.boss) c.setFrozen(id === "respiro"); c.cursed = [...this.mods.ritmo, ...(this.condicion === "inestable" ? [INESTABLE.ritmo] : []), ...(id === "aceleron" ? [EVENTO.ritmo] : [])]; }
  /** El élite marcado cae a tiempo: módulo. */
  private marcadoCae() {
    if (!this.ev.es("marcado")) return; this.ev.corta(); const r = this.run!, m = this.mods.de(this.estrato >= 2 ? "legendario" : "raro", (r.seed ^ Math.imul(r.floor, 65537)) >>> 0, r.floor, 1)[0];
    if (m) { this.mods.coge(m.id); this.h.modulo(m.id); } else this.h.di("to.cofre", { n: this.gana(porEstrato(100, r.floor, TORRE.fg.estrato)) });
  }
  private eventos(l: (CorruptionEvent | PurgerEvent)[]) {
    for (const e of l) {
      if (e.kind === "phase") { if (["inestable", "critica", "aviso"].includes(e.to) && this.orden(e.to) > this.orden(this.faseVista)) { this.h.di(`to.fase.${e.to}`); this.h.tiembla(e.to === "aviso" ? 0.35 : 0.15); } this.faseVista = e.to; }
      else if (e.kind === "arrive") { this.tratos.eco = false; if (this.mods.has("senuelo")) { this.esperaT = MOD.senuelo; this.h.di("to.senuelo", { n: MOD.senuelo }); } else this.llega(); if (e.learned && e.learned !== "absorb") setTimeout(() => { if (this.active) this.h.di(`to.sabe.${e.learned}`); }, LLEGADA.fin * 1000 + 2600); }
      else if (e.kind === "reform") { this.h.di("to.vuelve"); this.h.purga("esta"); this.encarna(); }
      else if (e.kind === "scattered") {
        this.h.purga("fuera"); this.dispersos++;
        const n = this.gana(TORRE.fg.purgador); if (this.mods.sinergia("codigo")) this.h.cura(0.3);
        // Contraseña: se va de la planta y la barra vuelve a empezar desde el 60 %
        if (this.mods.has("contrasena")) { this.purgador.leftBehind(); const c = this.threat!.corruption; c.collapsed = false; c.value = MOD.contrasena; this.faseVista = this.fase; this.h.di("to.expulsado", { n }); } else this.h.di("to.disperso", { n });
      }
      else if (e.kind === "state" && e.to === "furia") this.h.di("to.furia");
      else if (e.kind === "split") { const d = this.cuerpos[0]; if (d?.vivo) { const o = this.nace(d.d.group.position.clone().add(new THREE.Vector3(2, 0, 0))); this.cuerpos = [d, o]; this.vida(); this.h.di("to.desdoble"); this.h.efecto("salta", o.d.center.clone()); } }
      else if (e.kind === "superWarn") { this.superT = e.time; this.h.di("to.super"); }
    }
  }
  private orden(f: CorruptionPhase) { return ["estable", "inestable", "critica", "aviso", "colapso"].indexOf(f); }

  // ---------- Jefes de estrato (Fundidor y Archivista) ----------
  jefe: JefeShaft | null = null;
  /** Un jefe de estrato fuera de la torre (campaña): la pelea es suya; quien lo pide la mueve con `update`. */
  jefeEn(d: Dummy, z: { x: number; z: number; w: number; d: number }): JefeShaft | null {
    const id = jefeDeClave(d.kind.key ?? ""); if (!id) return null; this.h.bautiza(d, `to.jf.${id}`);
    return new JefeShaft(d, id, { scene: this.scene, colliders: this.h.colliders, sala: z, suelo: this.h.suelo, jugador: this.h.jugador, suena: (q, at, tam = 1) => this.h.jefeSuena(q, at, tam), tiembla: this.h.tiembla, hiere: this.h.hiere, rompe: this.h.rompe, di: this.h.di, crea: this.h.crea, eco: (e) => this.h.bautiza(e, "to.jf.eco"), tirable: this.h.tirable, dps: () => this.dps(), bala: () => this.h.arma()?.dano ?? 25, nivel: this.h.nivel });
  }
  /** En cuanto la sala suelta a su jefe, lo lleva shaftjefes.ts. */
  private jefeTick(dt: number) {
    if (!this.jefe) {
      const d = this.h.escena.lista().find((q) => q.alive && jefeDeClave(q.kind.key ?? "")), z = d && this.planta && this.h.zona(this.planta.salida); if (!d || !z) return; this.jefe = this.jefeEn(d, z)!;
    }
    this.jefe.update(dt);
  }

  // ---------- El Purgador ----------
  private get pelea(): PeleaHooks { return this.peleaH ??= { colliders: this.h.colliders, suelo: (x, z, y) => this.h.suelo(x, z, y), suena: (q, at) => this.h.purgaSuena(q, at), tiembla: (k) => this.h.tiembla(k), hiere: (n, de) => this.h.hiere(n, de), rompe: (at, r) => this.h.rompe(at, r), camara: () => this.h.camara(),
    enSala: (x, z) => { const O = this.h.origen; return !!this.map?.rooms.some((r) => Math.abs(x - O.x - r.cx) < r.w / 2 - 0.6 && Math.abs(z - O.z - r.cz) < r.d / 2 - 0.6); } }; } private peleaH: PeleaHooks | null = null;
  private nace(at: THREE.Vector3) { const d = this.h.crea("purgador", at); d.chase = null; d.needsLos = false; d.alwaysBar = true; this.fx ??= new PurgadorFx(this.scene); const c = new CuerpoPurga(d, this.fx, this.pelea); this.h.bautiza(d); return c; }
  /** Segundo de la secuencia de llegada (−1: no está llegando). */ private llegaT = -1; /** Segundos que lleva andando para salir de la cabina (la puerta no se cierra hasta que acaba). */ private saleT = 0;
  /** ¿Está llegando? (aún no se le anuncia). */ get llegandoYa() { return this.llegaT >= 0 || this.esperaT > 0; }
  /** Empieza la llegada (DISENO §5.2): silencio, apagón, se abre la cabina por la que viniste y sale él. */
  private llega() { const e = this.ev.corta(); if (e) this.acabaEvento(e); this.llegaT = 0; this.h.purga("silencio"); }
  private llegando(dt: number) {
    if (this.llegaT < 0 || dt <= 0) return; const a = this.llegaT, b = (this.llegaT += dt), pasa = (t: number) => a < t && b >= t;
    for (const [t, f] of LLEGADA.luces) if (pasa(t)) { this.h.purga(f); if (f === "negro") this.h.tiembla(0.2); }
    if (pasa(LLEGADA.puerta)) { this.llegada?.abre(true); this.h.tiembla(0.25); }
    if (b >= LLEGADA.fin) {
      this.llegaT = -1; if (!this.purgador.present) return; const c = this.llegada, d = c ? c.g.position.distanceTo(this.h.jugador().pos) : 0; // (si estás en la misma puerta, viene de otra sala: no te sale encima)
      const sale = !!c && d > 9 && d < 90; this.encarna(sale ? c!.punto(0.4, 0, 0) : null); this.saleT = sale ? LLEGADA.sale : 0; this.h.purga("esta"); this.h.di("to.purga"); this.h.tiembla(0.6);
    }
  }
  private encarna(de: THREE.Vector3 | null = null) {
    const p = this.h.jugador(); let at = de ?? this.h.salaLejos(); if (!at) { const a = Math.random() * Math.PI * 2; at = p.pos.clone().add(new THREE.Vector3(Math.cos(a) * 18, 0, Math.sin(a) * 18)); }
    at.y = this.h.suelo(at.x, at.z, 0.5); this.cuerpos = this.purgador.bodies.map((_, i) => this.nace(at!.clone().add(new THREE.Vector3(i * 2, 0, 0)))); this.vida(); this.h.purgaSuena("rugido", at.clone().setY(at.y + 2.6)); this.h.efecto("llega", at.clone().setY(at.y + 1)); this.salto = null;
  }
  private vida() { this.cuerpos.forEach(({ d }, i) => { const b = this.purgador.bodies[i]; if (b) { d.layers[0].max = b.maxHp; d.layers[0].value = b.hp; } }); }
  /** Bolas en el aire, humo y rayos: siguen aunque él se haya dispersado. */
  private purgadorFx(dt: number, p: ReturnType<TorreHooks["jugador"]>) {
    if (!this.fx || dt <= 0) return; const vivos = this.cuerpos.filter((c) => c.vivo); if (!vivos.length) this.fx.sinCuerpo(); pasoBolas(this.fx, dt, p, this.pelea, this.purgador.damageMul); this.fx.update(dt, this.h.camara());
    const d = Math.min(99, ...vivos.map((c) => c.d.group.position.distanceTo(p.pos))); this.h.presencia(Math.max(0, 1 - d / 30));
  }
  private purgadorTick(dt: number, p: ReturnType<TorreHooks["jugador"]>) {
    const P = this.purgador; if (!P.present || P.state === "dispersado" || dt <= 0 || this.esperaT > 0 || this.llegaT >= 0) return;
    // El daño lo recibe el muñeco: se le pasa a la lógica, que decide si se divide o se dispersa
    this.cuerpos.forEach(({ d }, i) => { const b = P.bodies[i]; if (!b) return; const v = d.alive ? d.layers[0].value : 0; if (v < b.hp - 0.01) this.eventos(P.damage(b.hp - v, "normal", i)); });
    if (!P.present || (P.state as string) === "dispersado") { this.cuerpos = []; return; }
    // Sale de la cabina andando, sin prisa y encogido: es cuando se le ve entero
    if (this.saleT > 0) { this.saleT -= dt; const c = this.cuerpos[0], l = this.llegada; if (!c?.vivo || !l) { this.saleT = 0; return; } c.sale(dt, l.punto(1, 0, 0).sub(l.punto(0, 0, 0)), p.pos); return; }
    this.ladoT -= dt; if (this.ladoT <= 0) { this.ladoT = 2 + Math.random() * 3; this.lado = Math.random() < 0.5 ? -1 : 1; }
    if (this.superT > 0 && (this.superT -= dt) <= 0) this.rafaga = 5; this.rafaga = Math.max(0, this.rafaga - dt);
    const lejos = this.cuerpos[0]?.vivo ? this.cuerpos[0].d.group.position.distanceTo(p.pos) : 0;
    if (!this.salto && lejos > 20) { const e = P.dataStep("cerca"); if (e && e.kind === "dataStepWarn") { const a = Math.random() * Math.PI * 2, at = p.pos.clone().add(new THREE.Vector3(Math.cos(a) * 9, 0, Math.sin(a) * 9)); at.y = this.h.suelo(at.x, at.z, p.pos.y + 0.6); this.salto = { t: e.time, at }; this.h.efecto("salta", at.clone().setY(at.y + 1)); this.h.di("to.salto"); } }
    if (this.salto && (this.salto.t -= dt) <= 0) { for (const c of this.cuerpos) if (c.vivo) c.d.group.position.copy(this.salto.at); this.salto = null; }
    if (P.state === "furia" && lejos < 25) { const s = P.useSuper(); if (s) this.eventos([s]); }
    const vivos = this.cuerpos.filter((c) => c.vivo); vivos.forEach((c, i) => c.update(dt, P, p, vivos.length, this.rafaga > 0, this.lado * (i ? -1 : 1)));
  }

  private quitaPlanta() { this.jefe?.fin(); this.jefe = null; if (this.llegaT >= 0) this.h.purga("luz"); this.llegaT = -1; this.saleT = 0; this.h.purga("fuera"); const e = this.ev.corta(); if (e === "gravedad" || e === "sinluz" || e === "sinmapa") this.regla(e, "evento", false); this.ev = new Eventos([]); this.retos?.quita(); this.retos = null; this.escena?.quita(); this.escena = null; this.contenido = null; this.llegada?.quita(); this.bajada?.quita(); this.llegada = this.bajada = null; this.cuerpos = []; this.fx?.quita(); this.fx = null; this.h.presencia(0); this.salto = null; this.superT = this.rafaga = this.esperaT = 0; }
  /** Desmonta la escena; la partida (run) se queda para el resumen. */
  para() { this.quitaPlanta(); this.threat = null; this.info = null; this.map = null; this.planta = null; }
  /** Estrato en curso. */ get estrato() { return stratumOf(this.run?.floor ?? 1); }
}
