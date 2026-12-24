// Las ocho últimas súperes (24/12). Cuatro normales: Disco segador (rebota de enemigo en enemigo y vuelve a la mano),
// Permuta (cambias tu sitio por el de un enemigo y él se queda de cebo), Motín (los enemigos se pelean entre ellos) y
// Escuadra eco (tres copias que disparan contigo). Cuatro supremas: Puño del titán, Leviatán, Corte final y Ascensión.
// `SuperFx` lleva la invocación, el reloj y el fin de cada una; aquí vive lo que hacen. Sin luces nuevas.
import * as THREE from "three";
import type { Dummy, Element } from "./dummies";
import type { HandPose } from "./arms";
import type { SuperHooks } from "./superfx";
import type { AnimeFx } from "./animefx";
import { SUPERS, type SuperId } from "./supers";
import { forja, holoSoldado, quitaHolo } from "./energiamat";
import { pieza3d, preparaSuper3d } from "./super3d";
import { PALM, heldGun, holdGun, type HeldGun } from "./gunpose";
import { segmentBlocked } from "./projblock";

/** Lo que `SuperFx` presta: escena, efectos, daño en área y cámara. */
export interface Kit {
  scene: THREE.Scene; hooks: SuperHooks; power(): number; dur(id: SuperId): number;
  fx(): AnimeFx; alive(): Dummy[]; pie(o: THREE.Vector3): THREE.Vector3;
  blast(o: THREE.Vector3, dmg: number, r: number, element: Element, push: number): void;
  punch(fov: number, roll?: number): void; slowmo(sec: number, k?: number): void;
}
export const PLUS_IDS = ["disc", "swap", "mutiny", "echoes", "titan", "leviathan", "rift", "ascend"] as const;
export type PlusId = (typeof PLUS_IDS)[number];
export const esPlus = (id: SuperId | null | undefined): id is PlusId => (PLUS_IDS as readonly string[]).includes(id ?? "");
/** Color de la energía de cada una. */
export const PLUS_COLOR: Record<PlusId, number> = { disc: 0x3df0c0, swap: 0xc060ff, mutiny: 0xff3060, echoes: 0x5ad0ff, titan: 0xffa030, leviathan: 0x30d8ff, rift: 0xd8e4ff, ascend: 0xffd850 };

const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);
const azar = (a: number, b: number) => a + Math.random() * (b - a);
/** Gira `v` (unitario) hacia `to` como mucho `max` radianes. */
export function gira(v: THREE.Vector3, to: THREE.Vector3, max: number): THREE.Vector3 {
  const a = v.angleTo(to); if (a <= max || a < 1e-4) return v.copy(to);
  const eje = new THREE.Vector3().crossVectors(v, to); if (eje.lengthSq() < 1e-8) eje.crossVectors(v, Math.abs(v.y) < 0.9 ? UP : Z);
  return v.applyAxisAngle(eje.normalize(), max).normalize();
}
/** Enemigo más centrado en la vista dentro de un cono (`ang` radianes) y con línea limpia; null si no hay. */
export function enMira(o: THREE.Vector3, dir: THREE.Vector3, list: Dummy[], max: number, ang: number, ok: (d: Dummy) => boolean = () => true): Dummy | null {
  let best: Dummy | null = null, ba = ang;
  for (const d of list) { if (!ok(d)) continue; const to = d.center.sub(o), l = to.length(); if (l > max || l < 0.5) continue; const a = dir.angleTo(to); if (a < ba && !segmentBlocked(o, d.center)) { ba = a; best = d; } }
  return best;
}
/** El siguiente rebote del disco: el más cercano a la vista que no acabe de recibir. */
export function rebote(p: THREE.Vector3, list: Dummy[], last: Dummy | null, max: number): Dummy | null {
  let best: Dummy | null = null, bd = max;
  for (const d of list) { if (d === last) continue; const k = d.center.distanceTo(p); if (k < bd && !segmentBlocked(p, d.center)) { bd = k; best = d; } }
  return best;
}
/** Sitios de la escuadra respecto a ti: [a un lado (+ derecha), hacia delante]. */
export const ECO_SITIO: [number, number][] = [[-2, 2.5], [2, 2.5], [-3.3, 1.6]];
/** Hasta dónde llega la pelea de un motín (m). */ const CERCA = 24;
const EXTREMO = (d: Dummy) => !!d.kind.boss || !!d.kind.fixed;

interface Duelo { d: Dummy; chase: Dummy["chase"]; target: (() => THREE.Vector3) | null; onAttack: ((x: number) => void) | null; mayFire: Dummy["mayFire"]; onSwing: Dummy["onSwing"]; foe: Dummy | null; cd: number; traidor: boolean }

export class SuperPlus {
  /** Pide acabar antes de tiempo (el disco ha vuelto, la bestia se ha quedado sin presas…). */ fin = false;
  private col = 0xffffff; private id: PlusId | null = null;
  private disco: { g: THREE.Group; mat: THREE.ShaderMaterial; p: THREE.Vector3; v: THREE.Vector3; dest: Dummy | null; last: Dummy | null; n: number; lejos: number; vuelve: boolean } | null = null;
  private cebo: { d: Dummy; holo: THREE.Group } | null = null;
  private duelos: Duelo[] = []; private reparto = 0;
  private ecos: { g: THREE.Group; arma: THREE.Group; held: HeldGun | null; p: THREE.Vector3; blanco: Dummy | null; kick: number }[] = [];
  private puno: { m: THREE.Mesh; mat: THREE.ShaderMaterial; p: THREE.Vector3; d: THREE.Vector3; v: number; lejos: number; fin: number; roto: number; hit: Set<Dummy>; boom: boolean } | null = null;
  private sierpe: { cabeza: THREE.Mesh; cuerpo: THREE.InstancedMesh; mats: THREE.ShaderMaterial[]; p: THREE.Vector3; d: THREE.Vector3; via: THREE.Vector3[]; presa: Dummy | null; cd: number; pasa: number; hit: Map<Dummy, number>; caza: boolean } | null = null;
  private corte: { velo: THREE.Mesh; list: Dummy[]; planos: { n: THREE.Vector3; p: THREE.Vector3 }[]; next: number; hecho: boolean } | null = null;
  private bolas: { p: THREE.Vector3; v: THREE.Vector3; t: number }[] = []; private tiroT = 0; private mano = 1; private patada = [0, 0]; private alza = 0;
  /** Gatillo apretado (Ascensión): lo pone main.ts cada fotograma. */ gatillo = false;
  constructor(private k: Kit) { preparaSuper3d(); }

  private get f() { return this.k.fx(); }
  private ojo(o: THREE.Vector3) { const v = this.k.hooks.view?.(); return v ?? { o: o.clone().setY(o.y + 1.6), dir: new THREE.Vector3(0, 0, -1) }; }
  private golpea(d: Dummy, dmg: number, el: Element = "electrico") { this.k.hooks.onHit(d, d.center, dmg, el); }

  /** Se desata. `false` = no ha encontrado a quién hacérselo (la carga se devuelve). */
  trigger(id: PlusId, o: THREE.Vector3): boolean {
    this.id = id; this.fin = false; this.col = PLUS_COLOR[id]; const tl = SUPERS[id], F = this.f, pie = this.k.pie(o), eye = this.ojo(o), H = this.k.hooks;
    switch (id) {
      case "disc": {
        const p = H.hand?.() ?? eye.o.clone(), mat = forja(this.col, 0x2c3238, 1.2), g = new THREE.Group(), m = new THREE.Mesh(pieza3d("disco"), mat); mat.uniforms.uDis.value = 0; g.add(m); g.scale.setScalar(1.7); this.k.scene.add(g);
        this.disco = { g, mat, p, v: eye.dir.clone().normalize(), dest: enMira(eye.o, eye.dir, this.k.alive(), tl.range ?? 40, 0.5), last: null, n: 0, lejos: 0, vuelve: false };
        F.lineas(p, this.col, 0.8, 10); this.k.punch(5, -2); H.shake(0.15); return true;
      }
      case "swap": {
        const d = enMira(eye.o, eye.dir, this.k.alive(), tl.range ?? 45, 0.42, (x) => !EXTREMO(x)); if (!d || !H.teleport) return false;
        const a = o.clone(), b = d.group.position.clone(), yb = this.k.pie(d.center).y; b.y = yb - 0.02;
        for (const q of [a, b]) { const s = this.k.pie(q); F.haz(s, s.clone().setY(s.y + 7), this.col, 0.7, 0.4); F.anillo(s.clone().setY(s.y + 0.05), this.col, 3.4, 0.5); }
        F.rayo(a.clone().setY(a.y + 1.1), d.center, this.col, { ancho: 0.14, vida: 0.35, ramas: 5 });
        d.group.position.set(a.x, d.group.position.y - b.y + a.y, a.z); H.teleport(b);
        d.freeze(this.k.dur(id), tl.vuln ?? 2);
        const holo = holoSoldado(this.col, 1.86 * (d.kind.scale ?? 1)); holo.position.set(a.x, a.y, a.z); this.k.scene.add(holo); this.cebo = { d, holo };
        F.onda(this.k.pie(b), this.col, tl.radius ?? 6, "energia"); // (la onda no toca al cebo: tiene que quedar en pie para que lo acribillen)
        for (const x of this.k.alive()) { if (x === d) continue; const q = x.center.sub(b).setY(0), l = q.length(), r = tl.radius ?? 6; if (l > r) continue; this.golpea(x, (tl.damage ?? 420) * (1 - 0.5 * l / r) * this.k.power()); if (x.alive) x.push(q.normalize(), 1.4); }
        this.k.slowmo(0.3, 0.25); this.k.punch(16, 3); H.flash?.(0.4, this.col); H.shake(0.35); H.sound("boom"); return true;
      }
      case "mutiny": {
        const list = this.k.alive().filter((d) => !EXTREMO(d) && d.center.distanceTo(o) < (tl.range ?? 30)).map((d) => ({ d, a: eye.dir.angleTo(d.center.sub(eye.o)) + (segmentBlocked(eye.o, d.center) ? 2 : 0) })).sort((x, y) => x.a - y.a).slice(0, tl.count ?? 4).map((x) => x.d);
        if (!list.length) return false;
        // (la mitad de los que hay cerca, para que haya pelea; si solo hay uno, revienta él)
        const cerca = this.k.alive().filter((d) => d.center.distanceTo(list[0].center) < CERCA).length; list.length = Math.max(1, Math.min(list.length, Math.ceil(cerca / 2)));
        const h = H.hand?.() ?? eye.o; for (const d of list) { F.rayo(h, d.center, this.col, { ancho: 0.06, vida: 0.4, ramas: 3 }); F.descarga(d.center, this.col, 0.9, 6); F.impacto(d.center, this.col, 0.9); this.enfrenta(d, true); }
        F.onda(pie, this.col, 7, "energia"); this.reparto = 0; this.k.punch(5, -2); H.flash?.(0.25, this.col); H.shake(0.2); H.sound("zap"); return true;
      }
      case "echoes": {
        const der = new THREE.Vector3(-eye.dir.z, 0, eye.dir.x).normalize();
        for (let i = 0; i < Math.min(ECO_SITIO.length, tl.count ?? 3); i++) {
          const g = holoSoldado(this.col, 1.84), arma = new THREE.Group(), p = pie.clone().addScaledVector(der, ECO_SITIO[i][0] * 0.3); ((g.userData.rig as Map<string, THREE.Object3D> | undefined)?.get("mov_antebrazo_der") ?? g).add(arma); arma.position.copy(PALM.der); g.position.copy(p); this.k.scene.add(g);
          const e = { g, arma, held: null as HeldGun | null, p, blanco: null as Dummy | null, kick: 0 }; this.ecos.push(e);
          void H.arma?.().then((w) => { if (!w || !this.ecos.includes(e)) return; const mat = this.matHolo(g), caja = new THREE.Group(); if (w.muzzle && w.support) e.held = heldGun(w.group, w.grip, w.muzzle, w.support, false, w.mag); w.group.position.sub(w.grip); caja.add(w.group); w.group.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.userData.compartida = true; if (mat) m.material = mat; } }); arma.add(caja); }).catch(() => undefined);
          F.anillo(p.clone().setY(p.y + 0.05), this.col, 2, 0.5); F.haz(p, p.clone().setY(p.y + 3.4), this.col, 0.4, 0.35);
        }
        F.onda(pie, this.col, 6, "energia"); this.k.punch(5, 0); H.flash?.(0.2, this.col); H.shake(0.15); return true;
      }
      case "titan": {
        const d = eye.dir.clone().setY(0); if (d.lengthSq() < 1e-4) d.set(0, 0, -1); d.normalize(); this.puno0.copy(o);
        // (las paredes lo paran; las coberturas, que quedan por debajo de los 2,6 m, se las lleva por delante)
        const alto = new THREE.Vector3(o.x, pie.y + 2.6, o.z), tope = segmentBlocked(alto, alto.clone().addScaledVector(d, tl.range ?? 40)), lim = Math.max(4, tope ? tope.distanceTo(alto) : tl.range ?? 40), s = Math.min(7, lim * 0.55);
        const mat = forja(this.col, 0x59544c, 1.15), m = new THREE.Mesh(pieza3d("puno"), mat), toberas = this.toberas(mat), p = new THREE.Vector3(o.x, pie.y + 2.5, o.z).addScaledVector(d, s); m.position.copy(p); m.quaternion.setFromUnitVectors(Z, d); m.frustumCulled = false; m.add(toberas); mat.uniforms.uVeta.value = 0; this.k.scene.add(m);
        this.puno = { m, mat, p, d, v: 0, lejos: s, fin: lim, roto: 0, hit: new Set(), boom: false };
        F.pulso(p, this.col, 4, 0.5); F.lineas(p, this.col, 3.5, 24); F.onda(pie, this.col, 6, "polvo"); this.k.punch(-6, 2); H.flash?.(0.3, this.col); H.shake(0.4); H.sound("boom"); return true;
      }
      case "leviathan": {
        const at = (H.aim?.(9) ?? o.clone().addScaledVector(eye.dir, 8)); at.y = this.k.pie(at.setY(o.y + 0.5)).y;
        const n = tl.count ?? 12, mats = [forja(this.col, 0x2a333c, 1.25), forja(this.col, 0x2a333c, 1.05)], cabeza = new THREE.Mesh(pieza3d("leviatan_cabeza"), mats[0]), cuerpo = new THREE.InstancedMesh(pieza3d("leviatan_vertebra"), mats[1], n);
        cabeza.frustumCulled = cuerpo.frustumCulled = false; const p = at.clone().setY(at.y - 2.5), d = new THREE.Vector3(eye.dir.x * 0.25, 1, eye.dir.z * 0.25).normalize(), via: THREE.Vector3[] = [];
        for (let i = 0; i < 260; i++) via.push(p.clone().setY(p.y - i * 0.1)); this.k.scene.add(cabeza, cuerpo);
        this.sierpe = { cabeza, cuerpo, mats, p, d, via, presa: null, cd: 0.55, pasa: 0, hit: new Map(), caza: true };
        for (const m of mats) m.uniforms.uDis.value = 0;
        F.explosion(at.clone().setY(at.y + 0.4), this.col, 3.2, { rayos: true, fuerza: 1.4 }); F.onda(at, this.col, 9, "polvo"); F.escombro(at.clone().setY(at.y + 0.2), 3, 26, at.y); F.haz(at, at.clone().setY(at.y + 9), this.col, 1.6, 0.6);
        this.k.blast(at, 260 * this.k.power(), 4, "electrico", 1.5); this.k.punch(9, 2); this.k.slowmo(0.25, 0.3); H.flash?.(0.4, this.col); H.shake(0.6); H.sound("boom"); return true;
      }
      case "rift": {
        const list = this.k.alive().filter((d) => { const to = d.center.sub(eye.o), l = to.length(); return l < (tl.range ?? 45) && (l < 5 || eye.dir.angleTo(to) < 0.85) && !segmentBlocked(eye.o, d.center); }).slice(0, tl.count ?? 14);
        // (velo: la sala se apaga y los tajos, que se dibujan después, quedan encendidos)
        const velo = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0x04060c, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false })); velo.renderOrder = 12; velo.frustumCulled = false; velo.raycast = () => undefined; velo.position.copy(eye.o); this.k.scene.add(velo);
        this.corte = { velo, list, planos: list.map((d) => ({ n: new THREE.Vector3(azar(-0.7, 0.7), azar(0.5, 1), azar(-0.4, 0.4)).normalize(), p: d.center })), next: 0, hecho: false };
        this.k.slowmo(this.k.dur(id) + 0.12, 0.05); this.k.punch(-9, -4); H.flash?.(0.35, 0xffffff); H.sound("zap"); return true;
      }
      case "ascend": {
        this.alza = 0; this.tiroT = 0; H.levitate?.(this.k.dur(id), pie.y + 1.5);
        F.explosion(pie.clone().setY(pie.y + 0.3), this.col, 3.4, { rayos: true, humo: false }); F.onda(pie, this.col, tl.radius ?? 9, "energia"); F.haz(pie, pie.clone().setY(pie.y + 16), this.col, 1.5, 0.7); F.escombro(pie, 2.6, 22, pie.y);
        this.k.blast(pie, 320 * this.k.power(), tl.radius ?? 9, "electrico", 1.6); this.k.punch(14, 0); this.k.slowmo(0.3, 0.3); H.flash?.(0.5, this.col); H.shake(0.6); H.sound("boom"); return true;
      }
    }
  }

  /** Un fotograma del efecto (`t` segundos desde que se desató). */
  tick(id: PlusId, t: number, dt: number, o: THREE.Vector3) {
    if (id === "disc") this.discoTick(dt, o); else if (id === "swap") this.ceboTick(t, dt); else if (id === "mutiny") this.motinTick(t, dt); else if (id === "echoes") this.ecosTick(t, dt, o);
    else if (id === "titan") this.punoTick(t, dt, o); else if (id === "leviathan") this.sierpeTick(t, dt, o); else if (id === "rift") this.corteTick(t, o); else this.ascensoTick(dt, o);
  }

  // ---------- Disco segador ----------
  private discoTick(dt: number, o: THREE.Vector3) {
    const s = this.disco; if (!s) { this.fin = true; return; } const tl = SUPERS.disc, F = this.f, pecho = o.clone().setY(o.y + 1.25);
    if (s.dest && !s.dest.alive) s.dest = rebote(s.p, this.k.alive(), null, 18);
    const meta = s.vuelve ? pecho : s.dest ? s.dest.center : null, v = 27 + Math.min(12, s.n * 1.5);
    if (meta) gira(s.v, meta.clone().sub(s.p).normalize(), dt * (s.vuelve ? 14 : 11));
    let paso = v * dt; if (meta) paso = Math.min(paso, Math.max(0.05, meta.distanceTo(s.p)));
    const q = s.p.clone().addScaledVector(s.v, paso), muro = s.vuelve || s.dest ? null : segmentBlocked(s.p, q); s.lejos += paso;
    if (muro) { F.impacto(muro, this.col, 0.8); F.lineas(muro, this.col, 0.8, 10); this.k.hooks.rompe?.(muro, 1.5); s.p.copy(muro).addScaledVector(s.v, -0.3); s.v.negate(); s.dest = rebote(s.p, this.k.alive(), null, 18); s.vuelve = !s.dest; } else s.p.copy(q);
    // Corta a todo el que roza por el camino, no solo a su presa
    for (const d of s.vuelve ? [] : this.k.alive()) {
      if (d === s.last || d.center.distanceTo(s.p) > 0.75 + 0.45 * (d.kind.scale ?? 1)) continue;
      const vivo = d.alive, c = d.center; s.n++; s.last = d; this.golpea(d, (tl.damage ?? 240) * this.k.power() * (1 + 0.12 * (s.n - 1)));
      F.impacto(c, this.col, 1.1); F.lineas(c, this.col, 1, 12); F.descarga(c, this.col, 0.8, 3); this.k.hooks.shake(0.1); this.k.hooks.sound("shot"); this.k.punch(1.5, s.n % 2 ? 0.8 : -0.8);
      if (vivo && !d.alive) { this.k.slowmo(0.09, 0.3); this.k.hooks.slice?.(d, c, new THREE.Vector3(azar(-0.25, 0.25), 1, azar(-0.25, 0.25)), s.v.clone().multiplyScalar(4).setY(2)); }
      s.dest = s.n >= (tl.count ?? 12) ? null : rebote(s.p, this.k.alive(), d, 18); if (!s.dest) s.vuelve = true; break;
    }
    if (!s.vuelve && !s.dest && s.lejos > (tl.range ?? 40)) s.vuelve = true;
    s.g.position.copy(s.p); { const b = s.v.clone().setY(0).normalize(); s.g.quaternion.setFromUnitVectors(UP, UP.clone().addScaledVector(b, 0.28).normalize()); } s.g.children[0].rotation.y += dt * 34; s.mat.uniforms.uT.value += dt;
    F.anillo(s.p.clone(), this.col, 1.15, 0.12, 0.9); F.estela(s.p, this.col, 0.1, dt); if (Math.random() < dt * 20) F.lineas(s.p, this.col, 0.6, 3);
    if (s.vuelve && s.p.distanceTo(pecho) < 0.9) { // de vuelta en la mano: cada enemigo tocado devuelve algo de carga
      this.k.hooks.refund?.(Math.min(0.3, s.n * 0.03)); F.pulso(s.p, this.col, 1.6, 0.3); this.k.punch(-4, 1); this.k.hooks.sound("shot"); this.quitaDisco(); this.fin = true;
    }
  }
  private quitaDisco() { if (!this.disco) return; this.disco.g.removeFromParent(); this.disco.mat.dispose(); this.disco = null; }

  // ---------- Permuta ----------
  /** Dónde está el cebo (los enemigos van a por él), o null. */
  get ceboPos(): THREE.Vector3 | null { return this.cebo && this.cebo.d.alive ? this.cebo.d.group.position : null; }
  /** Un ataque que iba a por ti se lo lleva el cebo (y le duele mucho más). */
  cobra(dmg: number) { const c = this.cebo; if (!c || !c.d.alive) return; this.golpea(c.d, Math.max(30, c.d.maxHp * 0.03, dmg * 6) * this.k.power(), null); this.f.impacto(c.d.center, this.col, 0.7); }
  private ceboTick(t: number, dt: number) {
    const c = this.cebo; if (!c) { this.fin = true; return; } c.holo.position.x = c.d.group.position.x; c.holo.position.z = c.d.group.position.z; c.holo.rotation.y += dt * 0.6; const p = this.k.pie(c.d.center);
    this.f.carga(p, this.col, 0.35, dt, 1); if (Math.random() < dt * 2.5) this.f.anillo(p.clone().setY(p.y + 0.06), this.col, 2.4, 0.5, 0.7);
    if (!c.d.alive || t > this.k.dur("swap") - 0.02) this.fin = true;
  }

  // ---------- Motín ----------
  /** Pone a un enemigo a pelear con los suyos: cambia su objetivo y a quién le duele su ataque; se deshace en `suelta`. */
  private enfrenta(d: Dummy, traidor: boolean, foe: Dummy | null = null) {
    const ya = this.duelos.find((x) => x.d === d); if (ya) { ya.foe = foe ?? ya.foe; return; }
    const c = d.chase, q: Duelo = { d, chase: c, target: c?.target ?? null, onAttack: c?.onAttack ?? null, mayFire: d.mayFire, onSwing: d.onSwing, foe, cd: azar(0.4, 1.1), traidor }; this.duelos.push(q);
    if (c) { c.target = () => q.foe?.alive ? q.foe.group.position : q.target!(); c.onAttack = (x) => { if (q.foe?.alive) this.pega(q); else if (!traidor) q.onAttack!(x); }; if (traidor) c.cd = Math.min(c.cd, 0.4); d.mayFire = () => true; d.onSwing = undefined; }
  }
  private suelta(q: Duelo) { if (q.chase) { q.chase.target = q.target!; q.chase.onAttack = q.onAttack!; q.d.mayFire = q.mayFire; q.d.onSwing = q.onSwing; } this.duelos.splice(this.duelos.indexOf(q), 1); }
  /** Un ataque dentro de la pelea: quita una parte de la vida del rival (a los jefes, mucho menos). */
  private pega(q: Duelo) {
    const v = q.foe!, a = new THREE.Vector3(); if (!q.d.muzzlePos(a)) a.copy(q.d.center); const n = q.d.kind.gun ? 3 : 1, tl = SUPERS.mutiny, dmg = Math.max(q.traidor ? tl.damage ?? 70 : 25, v.maxHp * (v.kind.boss ? 0.02 : q.traidor ? tl.frac ?? 0.2 : 0.08)) * (q.traidor ? this.k.power() : 1) / n;
    for (let i = 0; i < n; i++) this.f.luego(i * 0.09, () => {
      if (!v.alive || !q.d.alive) return; const b = v.center.add(new THREE.Vector3(azar(-0.2, 0.2), azar(-0.3, 0.3), azar(-0.2, 0.2))), c = q.traidor ? this.col : 0xffd080;
      if (q.d.kind.gun) { if (q.d.muzzlePos(a)) q.d.recoil(0.55); this.f.haz(a.clone(), b, c, 0.045, 0.12); this.f.impacto(a, c, 0.3, 0.07); this.k.hooks.sound("shot"); } else this.f.lineas(b, c, 0.8, 8);
      this.f.impacto(b, c, 0.45); this.golpea(v, dmg, null);
    });
  }
  private motinTick(t: number, dt: number) {
    const F = this.f, vivos = this.k.alive(), T = this.duelos.filter((q) => q.traidor && q.d.alive), leales = vivos.filter((d) => !T.some((q) => q.d === d) && T.some((q) => q.d.center.distanceTo(d.center) < CERCA));
    for (const q of [...this.duelos]) if (!q.d.alive) this.suelta(q);
    if (!T.length || (!leales.length && t > 1.2)) { this.fin = true; return; } // (sin nadie con quien pelear, revientan ya)
    if ((this.reparto -= dt) <= 0 && leales.length) { // cada segundo se vuelve a repartir quién pega a quién
      this.reparto = 1; for (const q of [...this.duelos]) if (!q.traidor) this.suelta(q);
      for (const q of T) { const c = [...leales].sort((a, b) => a.center.distanceTo(q.d.center) - b.center.distanceTo(q.d.center)); q.foe = c.find((d) => !segmentBlocked(q.d.center, d.center)) ?? c[0]; for (const d of c.slice(0, 2)) if (d.center.distanceTo(q.d.center) < 16 && !d.kind.boss) this.enfrenta(d, false, q.d); }
    }
    for (const q of T) {
      const d = q.d, s = d.kind.scale ?? 1, p = this.k.pie(d.center); if (Math.random() < dt * 9) F.descarga(d.center, this.col, 0.55 * s, 1); if (Math.random() < dt * 2) F.anillo(p.clone().setY(p.y + 0.05), this.col, 1.6 * s, 0.55, 0.9);
      // (marca sobre la cabeza: se distingue de lejos a quién no hay que disparar)
      F.esfera(d.group.position.clone().setY(d.group.position.y + 2.35 * s), this.col, 0.07, dt, 0.5);
      if (!q.chase && q.foe && (q.cd -= dt) <= 0) { q.cd = 1.2; this.pega(q); } // (los que no persiguen: blancos de práctica)
    }
    if (t > this.k.dur("mutiny") - 0.02) this.fin = true;
  }

  // ---------- Escuadra eco ----------
  private matHolo(g: THREE.Object3D): THREE.Material | null { let r: THREE.Material | null = null; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !r) r = m.material as THREE.Material; }); return r; }
  /** Boca del arma de una copia (o la altura del hombro, mientras el arma llega). */
  private bocaEco(e: { g: THREE.Group; arma: THREE.Group; held: HeldGun | null }) { return e.held ? e.arma.localToWorld(e.held.muzzle.clone()) : e.g.localToWorld(new THREE.Vector3(0, 1.4, 0.8)); }
  private ecosTick(t: number, dt: number, o: THREE.Vector3) {
    const eye = this.ojo(o), F = this.f, der = new THREE.Vector3(-eye.dir.z, 0, eye.dir.x).normalize(), fr = new THREE.Vector3(der.z, 0, -der.x), list = this.k.alive(), mira = enMira(eye.o, eye.dir, list, 60, 0.12), fin = this.k.dur("echoes") - t;
    this.ecos.forEach((e, i) => {
      const [a, b] = ECO_SITIO[i], ojos = o.clone().setY(o.y + 1.2), want = ojos.clone().addScaledVector(der, a).addScaledVector(fr, b), muro = segmentBlocked(ojos, want); if (muro) want.copy(muro).lerp(ojos, 0.3);
      e.p.lerp(want, Math.min(1, dt * 7)); e.p.y = this.k.pie(want).y; e.g.position.copy(e.p); e.kick = Math.max(0, e.kick - dt * 7);
      const pecho = e.p.clone().setY(e.p.y + 1.3); e.blanco = mira ?? (e.blanco?.alive && !segmentBlocked(pecho, e.blanco.center) ? e.blanco : list.filter((d) => d.center.distanceTo(pecho) < 38 && !segmentBlocked(pecho, d.center)).sort((x, y) => x.center.distanceTo(pecho) - y.center.distanceTo(pecho))[i] ?? null);
      const at = e.blanco ? e.blanco.center : eye.o.clone().addScaledVector(eye.dir, 40), to = at.clone().sub(pecho); e.g.rotation.y = Math.atan2(to.x, to.z);
      // (misma postura que los soldados: hombro, empuñadura y guardamanos; eje del modelo: +X al frente)
      const rig = e.g.userData.rig as Map<string, THREE.Object3D> | undefined; if (rig && e.held) holdGun(rig, e.arma, e.held, new THREE.Vector3(Math.hypot(to.x, to.z), to.y, 0).normalize(), 1, e.kick, 0);
      if (Math.random() < dt * 1.2) F.descarga(pecho, this.col, 0.5, 1); if (fin < 0.5 && Math.random() < dt * 20) F.lineas(pecho, this.col, 0.7, 3);
    });
  }
  /** Has disparado: las copias disparan a la vez, cada una a lo suyo. */
  disparo() { if (this.id !== "echoes") return; for (const e of this.ecos) { e.kick = 1; const a = this.bocaEco(e), b = e.blanco?.alive ? e.blanco.center.add(new THREE.Vector3(azar(-0.15, 0.15), azar(-0.25, 0.25), azar(-0.15, 0.15))) : a.clone().addScaledVector(this.ojo(a).dir, 30); this.f.haz(a, b, this.col, 0.035, 0.1, 0.9); this.f.impacto(a, this.col, 0.28, 0.06); } }
  /** Has acertado con `dmg`: cada copia hace una parte de ese daño a su blanco. */
  acierto(dmg: number) { if (this.id !== "echoes" || !this.ecos.length) return; const tl = SUPERS.echoes; for (const e of this.ecos) if (e.blanco?.alive) { this.f.impacto(e.blanco.center, this.col, 0.4, 0.1); this.golpea(e.blanco, dmg * (tl.frac ?? 0.35) * this.k.power(), null); } }

  // ---------- Puño del titán ----------
  /** Toberas en la boca del guantelete: es lo que se ve desde atrás cuando sale disparado. */
  private toberas(mat: THREE.Material) {
    const g = new THREE.Group(), aro = new THREE.TorusGeometry(0.34, 0.075, 10, 26), tubo = new THREE.CylinderGeometry(0.4, 0.33, 0.5, 24, 1, true).rotateX(Math.PI / 2), llama = new THREE.CircleGeometry(0.31, 24).rotateY(Math.PI), fuego = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.col).multiplyScalar(1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const uno = (x: number, y: number, s: number) => { const b = new THREE.Group(); b.add(new THREE.Mesh(aro, mat), new THREE.Mesh(tubo, mat), new THREE.Mesh(llama, fuego)); b.children[0].position.z = -0.22; b.children[2].position.z = -0.1; b.position.set(x, y, 0); b.scale.setScalar(s); g.add(b); };
    uno(0, 0, 1.7); for (let i = 0; i < 6; i++) uno(Math.cos(i * Math.PI / 3) * 0.92, Math.sin(i * Math.PI / 3) * 0.92, 0.82); g.position.set(0, -0.42, -2.88); g.rotation.x = -0.2; return g;
  }
  private punoTick(t: number, dt: number, o: THREE.Vector3) {
    const s = this.puno; if (!s) { this.fin = true; return; } const tl = SUPERS.titan, F = this.f, U = s.mat.uniforms; U.uT.value += dt; const forma = 0.82, y0 = this.k.pie(o).y, der = new THREE.Vector3(-s.d.z, 0, s.d.x);
    // (nace de lado y con los nudillos en alto, para que se vea entero; luego se vence hacia delante y sale)
    const lado = 2.1 * (1 - THREE.MathUtils.smoothstep(s.lejos, 5, 18));
    if (t < forma) { const k = t / forma; U.uDis.value = Math.max(0, 1 - k * 2); const caida = THREE.MathUtils.smoothstep(k, 0.7, 1) ** 2, sube = 1.12 * (1 - caida) + 0.16 * Math.sin(Math.PI * Math.min(1, k / 0.7)), z = s.d.clone().multiplyScalar(Math.cos(sube)).addScaledVector(UP, Math.sin(sube)).addScaledVector(der, -0.3 * (1 - caida)).normalize();
      s.m.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(Z, s.d)).premultiply(new THREE.Quaternion().setFromUnitVectors(s.d, z)); s.m.position.copy(s.p).addScaledVector(der, lado).addScaledVector(s.d, -1.2 * k * k).setY(s.p.y - 0.25 * (1 - caida)); s.m.scale.setScalar(0.62 + 0.38 * k); s.v = 0; F.converge(s.m.position, this.col, 4, k, dt); this.k.hooks.shake(0.05 + 0.12 * k); return; }
    U.uDis.value = s.boom ? Math.min(1, (s.roto += dt) * 1.7) : 0;
    if (!s.boom) {
      s.v = Math.min(52, s.v + dt * 190); s.lejos = Math.min(s.fin, s.lejos + s.v * dt); const p = s.p.set(this.puno0.x, y0 + 2.5 - Math.min(0.75, s.v * 0.015), this.puno0.z).addScaledVector(s.d, s.lejos); p.addScaledVector(der, lado); s.m.position.copy(p).addScaledVector(s.d, -1.2 * Math.max(0, 1 - s.v / 30)); s.m.quaternion.setFromUnitVectors(Z, s.d.clone().addScaledVector(der, s.lejos < 18 ? -0.12 : 0).normalize());
      const frente = p.clone().addScaledVector(s.d, 2.6), cola = p.clone().addScaledVector(s.d, -3.1), suelo = this.k.pie(p);
      F.hazVivo(cola, cola.clone().addScaledVector(s.d, -2.6), this.col, 0.5, 0.55); for (let i = 0; i < 2; i++) F.humo(suelo.clone().add(new THREE.Vector3(azar(-1.5, 1.5), 0.3, azar(-1.5, 1.5))), 1.3, 1, 0x8a8070, 1.1, 0.25); if (Math.random() < dt * 40) F.escombro(suelo, 1.6, 3, suelo.y); F.quemado(suelo, this.col, 1.3, 2.6); F.lineas(frente, this.col, 2, 4);
      this.k.hooks.rompe?.(frente.clone().setY(suelo.y + 0.8), 4.5); this.k.hooks.shake(0.22);
      for (const d of this.k.alive()) { if (s.hit.has(d)) continue; const c = d.center.sub(p), a = c.dot(s.d), l = c.clone().addScaledVector(s.d, -a).setY(0).length(); if (a < -3.2 || a > 3.4 || l > (tl.radius ?? 2.8) + 0.4 * (d.kind.scale ?? 1)) continue; s.hit.add(d); const e = d.center; this.golpea(d, (tl.damage ?? 1100) * this.k.power(), "explosive"); d.push(s.d.clone().setY(0), 6); F.impacto(e, this.col, 1.8, 0.18); F.lineas(e, this.col, 1.6, 16); this.k.slowmo(0.1, 0.25); }
      if (s.lejos >= s.fin) {
        s.boom = true; const b = frente.clone().setY(suelo.y + 1.2).addScaledVector(s.d, -1), r = tl.range ? 8 : 7;
        F.explosion(b, this.col, r * 0.8, { fuerza: 1.6, rayos: true }); F.onda(suelo, this.col, r * 1.5, "polvo"); F.luego(0.12, () => F.onda(suelo, this.col, r, "fuego")); F.escombro(b, 4, 40, suelo.y); for (let i = 0; i < 6; i++) F.luego(i * 0.03, () => { const g = Math.random() * 6.28; F.rayo(b, b.clone().add(new THREE.Vector3(Math.cos(g) * r, azar(0, 3), Math.sin(g) * r)), this.col, { ancho: 0.1, vida: 0.25, ramas: 3 }); });
        this.k.blast(b, (tl.damage ?? 1100) * 0.8 * this.k.power(), r, "explosive", 2); this.k.hooks.rompe?.(b, 9); this.k.slowmo(0.4, 0.18); this.k.punch(16, 3); this.k.hooks.flash?.(0.6, this.col); this.k.hooks.shake(0.8); this.k.hooks.sound("boom");
      }
    } else { if (Math.random() < dt * 30) F.lineas(s.m.position.clone().add(new THREE.Vector3(azar(-1, 1), azar(-1, 1), azar(-1, 1))), this.col, 1, 3); if (s.roto > 0.62) this.fin = true; }
  }
  /** Desde dónde se lanzó (el puño sigue recto aunque te muevas). */ private puno0 = new THREE.Vector3();

  // ---------- Leviatán ----------
  private sierpeTick(t: number, dt: number, o: THREE.Vector3) {
    const s = this.sierpe; if (!s) { this.fin = true; return; } const tl = SUPERS.leviathan, F = this.f, D = this.k.dur("leviathan"), muere = D - t, list = this.k.alive(), piso = this.k.pie(o).y; for (const m of s.mats) m.uniforms.uT.value += dt;
    s.cd -= dt; s.pasa -= dt; for (const [d, v] of s.hit) if (v < t - 1.1) s.hit.delete(d);
    if (s.cd <= 0 && (!s.presa?.alive || s.pasa > 0)) { if (s.pasa <= 0 || !s.presa?.alive) { // elige presa: la más cercana a la cabeza entre las que no acaba de morder, y mejor si te está rondando a ti
      s.presa = list.filter((d) => !s.hit.has(d) && d.center.distanceTo(o) < (tl.range ?? 40)).sort((a, b) => a.center.distanceTo(s.p) + a.center.distanceTo(o) * 0.3 - b.center.distanceTo(s.p) - b.center.distanceTo(o) * 0.3)[0] ?? list[0] ?? null; } }
    const ang = t * 1.5, ronda = new THREE.Vector3(o.x + Math.cos(ang) * 6.5, piso + 3.2 + Math.sin(t * 2.1) * 0.7, o.z + Math.sin(ang) * 6.5), alto = s.p.clone().addScaledVector(s.d, 5).setY(piso + 4);
    const meta = t < 0.55 ? s.p.clone().setY(s.p.y + 5) : s.pasa > 0 ? alto : s.presa?.alive ? s.presa.center : ronda, v = (t < 0.55 ? 13 : s.presa?.alive && s.pasa <= 0 ? 17 : 12) * (0.9 + 0.1 * Math.sin(t * 9));
    const to = meta.clone().sub(s.p), cerca = to.length(); gira(s.d, to.normalize(), dt * (cerca < 5 ? 6.5 : 3.6)); s.d.y += Math.sin(t * 6) * 0.02; s.d.normalize();
    s.p.addScaledVector(s.d, v * dt); if (t > 0.6) s.p.y = THREE.MathUtils.clamp(s.p.y, piso + 0.9, piso + 4.6);
    // Rastro cada 0,1 m: el cuerpo pasa exactamente por donde pasó la cabeza
    while (s.via[0].distanceTo(s.p) > 0.1) { const q = s.via[0].clone().lerp(s.p, 0.1 / s.via[0].distanceTo(s.p)); s.via.unshift(q); s.via.pop(); }
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), mira = (a: THREE.Vector3, b: THREE.Vector3) => { m4.lookAt(b, a, UP); return q4.setFromRotationMatrix(m4); }; // (+Z hacia `b`)
    s.cabeza.position.copy(s.p); s.cabeza.quaternion.copy(mira(s.p, s.p.clone().add(s.d))); s.cabeza.scale.setScalar(0.82);
    const n = s.cuerpo.count, paso = 11; for (let i = 0; i < n; i++) {
      const a = s.via[Math.min(s.via.length - 1, 10 + i * paso)], b = s.via[Math.min(s.via.length - 1, 16 + i * paso)], w = (i === 0 ? 1.2 : 1.45) * (1 - 0.68 * (i / (n - 1)) ** 1.5), c = a.clone().lerp(b, 0.5), giro = mira(b, a).multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.sin(t * 4 - i * 0.5) * 0.18));
      s.cuerpo.setMatrixAt(i, new THREE.Matrix4().compose(c, giro, new THREE.Vector3(w, w, 0.86)));
      if (Math.random() < dt * 1.3) F.descarga(c, this.col, 0.8, 1);
    }
    s.cuerpo.instanceMatrix.needsUpdate = true; const boca = s.p.clone().addScaledVector(s.d, 0.9); F.esfera(boca.clone().addScaledVector(s.d, -0.35), this.col, 0.16, dt, 1.4); if (Math.random() < dt * 26) F.lineas(s.via[Math.floor(Math.random() * n * paso)], this.col, 0.7, 2);
    for (const d of list) if (!s.hit.has(d) && d.center.distanceTo(boca) < (tl.radius ?? 2.1) + 0.4 * (d.kind.scale ?? 1)) { // bocado
      const vivo = d.alive, c = d.center; s.hit.set(d, t); this.golpea(d, (tl.damage ?? 520) * this.k.power()); if (!d.kind.boss) d.freeze(0.7, 1.3); if (d.alive) d.push(s.d.clone().setY(0).normalize(), 2.5); F.explosion(c, this.col, 1.5, { rayos: true, humo: false }); F.descarga(c, this.col, 1.1, 6); this.k.hooks.shake(0.25); this.k.hooks.sound("zap"); this.k.punch(2.5, azar(-1, 1));
      if (vivo && !d.alive) this.k.slowmo(0.1, 0.3); if (d === s.presa) { s.pasa = 0.5; s.presa = null; }
    }
    if (muere < 0.55) for (const m of s.mats) m.uniforms.uDis.value = 1 - muere / 0.55;
    if (muere < 0.02) { this.fin = true; const c = s.p.clone(), g = this.k.pie(c); F.explosion(c, this.col, 6, { rayos: true, fuerza: 1.5 }); F.onda(g, this.col, 11, "energia"); this.k.blast(g, (tl.damage ?? 520) * 1.6 * this.k.power(), 8, "electrico", 1.5); this.k.punch(10, 2); this.k.slowmo(0.3, 0.25); this.k.hooks.flash?.(0.45, this.col); this.k.hooks.shake(0.6); this.k.hooks.sound("boom"); for (let i = 4; i < n * paso; i += 14) { const q = s.via[i]; F.luego(i * 0.003, () => F.explosion(q, this.col, 1.6, { rayos: true, humo: false })); } }
  }

  // ---------- Corte final ----------
  private corteTick(t: number, o: THREE.Vector3) {
    const s = this.corte; if (!s) { this.fin = true; return; } const D = this.k.dur("rift"), F = this.f, tl = SUPERS.rift, eye = this.ojo(o), resta = D - t; s.velo.position.copy(eye.o); (s.velo.material as THREE.MeshBasicMaterial).opacity = 0.72 * Math.min(1, t / 0.18);
    if (!s.hecho && t >= s.next && resta > 0.12) { // tajos que se quedan suspendidos: sobre los marcados y por el aire de delante
      s.next += 0.045; const n = Math.floor(t / 0.045), k = s.list.length ? n % s.list.length : -1, der = new THREE.Vector3(-eye.dir.z, 0, eye.dir.x).normalize();
      const c = k >= 0 ? s.planos[k].p.clone().add(new THREE.Vector3(azar(-0.3, 0.3), azar(-0.4, 0.4), azar(-0.3, 0.3))) : eye.o.clone().addScaledVector(eye.dir, azar(6, 16)).addScaledVector(der, azar(-4, 4)), l = azar(2.4, 5.5), g = azar(-1.25, 1.25), u = der.clone().multiplyScalar(Math.cos(g)).addScaledVector(UP, Math.sin(g)).addScaledVector(eye.dir, azar(-0.35, 0.35)).normalize();
      F.haz(c.clone().addScaledVector(u, -l), c.clone().addScaledVector(u, l), 0x7fa8ff, 0.075, resta + 0.16, 1.4); F.impacto(c, 0xbfd4ff, 0.8, 0.1); this.k.hooks.shake(0.06); if (n % 3 === 0) this.k.hooks.sound("shot"); this.k.punch(0.4, n % 2 ? 1 : -1);
    }
    if (!s.hecho && resta <= 0.06) {
      s.hecho = true; this.k.hooks.flash?.(0.75, 0xffffff); this.k.hooks.shake(0.8); this.k.punch(18, 5); this.k.hooks.sound("boom"); F.onda(this.k.pie(o), this.col, 14, "energia");
      s.list.forEach((d, i) => { const c = d.center, vivo = d.alive, q = s.planos[i]; if (!vivo) return; this.golpea(d, (tl.damage ?? 1700) * this.k.power(), null); F.lineas(c, 0xbfd4ff, 1.8, 18); F.impacto(c, 0xffffff, 1.6, 0.2); F.descarga(c, 0x9fc0ff, 1, 4); if (!d.alive) this.k.hooks.slice?.(d, c, q.n, q.n.clone().multiplyScalar(4).setY(3)); });
      { const c = eye.o.clone().addScaledVector(eye.dir, 7), der = new THREE.Vector3(-eye.dir.z, 0, eye.dir.x).normalize().multiplyScalar(14); F.haz(c.clone().sub(der).setY(c.y - 3), c.clone().add(der).setY(c.y + 3), 0xaac6ff, 0.35, 0.3, 1.6); } // (el tajo que lo cierra todo, de lado a lado)
      this.fin = true;
    }
  }

  // ---------- Ascensión ----------
  /** ¿Manda la Ascensión sobre las manos? (el arma se guarda y el gatillo lanza energía). */ get ascendido() { return this.id === "ascend" && !this.fin; }
  private ascensoTick(dt: number, o: THREE.Vector3) {
    const F = this.f, tl = SUPERS.ascend, pie = this.k.pie(o), H = this.k.hooks; this.alza = Math.min(1, this.alza + dt * 4); this.patada = this.patada.map((x) => Math.max(0, x - dt * 7.5)); this.tiroT -= dt;
    F.carga(new THREE.Vector3(o.x, Math.max(pie.y, o.y - 0.9), o.z), this.col, 0.55, dt, 1.7); if (Math.random() < dt * 2.2) F.anillo(pie.clone().setY(pie.y + 0.05), this.col, 3.2, 0.6, 0.6); if (Math.random() < dt * 5) F.escombro(pie, 0.8, 1, pie.y);
    if (this.gatillo && this.tiroT <= 0 && this.alza > 0.6) {
      this.tiroT = 1 / (tl.rate ?? 8); this.mano = -this.mano; const eye = this.ojo(o), h = H.hand?.(new THREE.Vector3(0.17 * this.mano, -0.15, -0.62)) ?? eye.o.clone(), d = enMira(eye.o, eye.dir, this.k.alive(), 60, 0.07), lejos = segmentBlocked(eye.o, eye.o.clone().addScaledVector(eye.dir, 60)), at = d ? d.center : lejos ?? eye.o.clone().addScaledVector(eye.dir, 60);
      this.bolas.push({ p: h, v: at.clone().sub(h).normalize().multiplyScalar(46), t: 0 }); this.patada[this.mano > 0 ? 0 : 1] = 1; F.impacto(h, this.col, 0.34, 0.08); this.k.punch(0.9, 0.35 * this.mano); H.shake(0.07); H.sound("shot");
    }
    this.bolasTick(dt);
  }
  private bolasTick(dt: number) {
    const F = this.f, tl = SUPERS.ascend; for (const b of [...this.bolas]) {
      const a = b.p.clone(); b.p.addScaledVector(b.v, dt); b.t += dt; F.bola(b.p, b.v, this.col, 0.17, dt); const muro = segmentBlocked(a, b.p), l = b.v.clone().normalize(), largo = a.distanceTo(b.p);
      const d = this.k.alive().find((x) => { const c = x.center.sub(a), q = THREE.MathUtils.clamp(c.dot(l), 0, largo); return c.addScaledVector(l, -q).length() < 0.35 + 0.5 * (x.kind.scale ?? 1); });
      if (!d && !muro && b.t < 1.6 && b.p.y > 0) continue; const p = d ? d.center : muro ?? b.p, r = 2.2; this.bolas.splice(this.bolas.indexOf(b), 1);
      F.explosion(p, this.col, r * 0.62, { rayos: Math.random() < 0.4, humo: false }); this.k.hooks.shake(0.08); this.k.hooks.rompe?.(p, 1.6); if (d) { this.golpea(d, (tl.damage ?? 170) * this.k.power()); if (!d.kind.boss) d.push(l.clone().setY(0).normalize(), 0.5); }
      for (const x of this.k.alive()) if (x !== d) { const q = x.center.distanceTo(p); if (q < r) this.golpea(x, (tl.damage ?? 170) * 0.5 * (1 - 0.6 * q / r) * this.k.power()); }
    }
  }
  /** Manos durante la Ascensión: palmas al frente que se turnan al disparar; sin disparar, puños a los lados. */
  manos(): { right: HandPose; left: HandPose; lower: number; fov: number; roll: number; pitch: number } | null {
    if (!this.ascendido) return null; const t = performance.now() / 1000, k = this.alza * this.alza * (3 - 2 * this.alza);
    const h = (s: number, kick: number): HandPose => {
      const p = new THREE.Vector3(s * 0.24, -0.42 - (s < 0 ? 0.08 : 0), -0.3).lerp(new THREE.Vector3(s * (0.19 - 0.03 * kick), -0.185 + 0.012 * Math.sin(t * 2.2 + s) + 0.03 * kick, -0.44 - 0.12 * Math.sin(Math.PI * Math.min(1, kick)) + 0.03 * (1 - kick)), k), g = THREE.MathUtils.degToRad;
      return { pos: p, orient: new THREE.Quaternion().setFromEuler(new THREE.Euler(g(58 + 18 * kick), g(s * -4), g(s * -30 * (1 - kick) - s * 6), "YXZ")), curl: { fingers: [0.24 - 0.2 * kick, 0.28 - 0.22 * kick, 0.32 - 0.22 * kick, 0.36 - 0.22 * kick], thumb: 0.18 } };
    };
    return { right: h(1, this.patada[0]), left: h(-1, this.patada[1]), lower: 1, fov: 4 * k, roll: 0, pitch: 0 };
  }

  /** Acaba el efecto (por tiempo, porque ya está o porque se corta). `seco` = sin remate: cambio de zona o muerte. */
  acaba(id: PlusId, o: THREE.Vector3, seco = false) {
    const F = this.f, P = this.k.power();
    if (!seco) {
      if (id === "swap" && this.cebo) { const d = this.cebo.d, c = d.center; F.explosion(c, this.col, 2.4, { rayos: true }); if (d.alive) this.golpea(d, (SUPERS.swap.damage ?? 420) * P); this.k.hooks.sound("boom"); this.k.hooks.shake(0.2); }
      if (id === "mutiny") { const T = this.duelos.filter((q) => q.traidor), solos = !this.k.alive().some((d) => !T.some((q) => q.d === d) && T.some((q) => q.d.center.distanceTo(d.center) < CERCA)); for (const q of this.duelos.filter((x) => x.traidor && x.d.alive)) { const c = q.d.center; F.explosion(c, this.col, 1.7, { rayos: true }); this.golpea(q.d, solos ? q.d.maxHp * 2 : q.d.maxHp * 0.5 * P); } this.k.hooks.sound("boom"); this.k.hooks.shake(0.25); this.k.punch(4, 1); }
      if (id === "echoes") for (const e of this.ecos) { const c = e.p.clone().setY(e.p.y + 1); F.pulso(c, this.col, 1.6, 0.35); F.lineas(c, this.col, 1.2, 12); }
      if (id === "ascend") { const p = this.k.pie(o); F.onda(p, this.col, 7, "energia"); F.explosion(o.clone().setY(o.y + 0.2), this.col, 2.2, { rayos: true, humo: false }); this.k.blast(p, 260 * P, 7, "electrico", 1.3); this.k.punch(6, 0); this.k.hooks.shake(0.35); }
    }
    for (const q of [...this.duelos]) this.suelta(q);
    this.quitaDisco(); if (this.cebo) { quitaHolo(this.cebo.holo); this.cebo = null; } for (const e of this.ecos) quitaHolo(e.g); this.ecos = [];
    if (this.puno) { this.puno.m.removeFromParent(); this.puno.m.children[0]?.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (m.material !== this.puno!.mat) (m.material as THREE.Material).dispose(); } }); this.puno.mat.dispose(); this.puno = null; }
    if (this.sierpe) { this.sierpe.cabeza.removeFromParent(); this.sierpe.cuerpo.removeFromParent(); this.sierpe.cuerpo.dispose(); for (const m of this.sierpe.mats) m.dispose(); this.sierpe = null; }
    if (seco) this.bolas = []; if (this.corte) { this.corte.velo.removeFromParent(); this.corte.velo.geometry.dispose(); (this.corte.velo.material as THREE.Material).dispose(); this.corte = null; } this.id = null; this.fin = false;
  }
  /** Lo que sigue vivo aunque el efecto haya acabado (bolas en vuelo). */
  cola(dt: number) { if (this.id !== "ascend" && this.bolas.length) { this.col = PLUS_COLOR.ascend; this.bolasTick(dt); } }
}
