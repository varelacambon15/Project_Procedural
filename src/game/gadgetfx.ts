// Efectos del equipamiento en juego (LB / X): mini torreta, escudo y cúpula desplegables, bola de energía, gancho,
// mina, pozo de gravedad, campo de estasis, plataforma de salto, baliza, cuchillo, cargas en cadena, arpón, señuelo,
// granada de fallo, caja de munición, inyector, propulsor y teleportador.
// Sin luces nuevas: todo emisivo o aditivo.
import { cupula } from "./energiamat";
import { settings } from "./settings";
import * as THREE from "three";
import { aroSuelo } from "./arosuelo";
import { GRAPPLE } from "./grapple";
import type { Dummy } from "./dummies";
import type { GadgetKind, GadgetSpec } from "./gadgets";
import { GADGET_KINDS, isDevice, GRAVITY_WELL, TURRET_INTERVAL } from "./gadgets";
import { deployScale, deployTime, gadgetModelNow, preloadGadgetModel } from "./gadgetmodel";
import { BEAM_RADIUS } from "./combatfx";
import { animeFx, esEnergia } from "./animefx";
import { createTurretTarget, type TurretTarget } from "./turrets";
import { segmentBlocked } from "./projblock";
import { alSuelo, delante } from "./apunta";
import { falloff, KNIFE_BLEED } from "./grenades";
import { HACHA, tocaCuerpo } from "./hacha";

export interface GadgetHooks {
  /** Un estallido de `r` metros rompe lo rompible. */ rompe?(at: THREE.Vector3, r: number): void;
  enemies(): Dummy[];
  onHit(d: Dummy, point: THREE.Vector3, dmg: number, element: "fuego" | "electrico" | "explosive" | "cortante" | null): void;
  colliders: THREE.Box3[]; shootables: THREE.Object3D[];
  /** Ojo del jugador y hacia dónde mira. */ view(): { eye: THREE.Vector3; dir: THREE.Vector3 };
  /** Pies del jugador. */ feet(): THREE.Vector3;
  lunge(dir: THREE.Vector3, dist: number, time: number): void;
  launch(vy: number): void;
  /** Gancho clavado en `p` (estilo Just Cause, 03/12): `floor` si la superficie mira hacia arriba (se aterriza); `range` es el alcance usado. */ anchor?(p: THREE.Vector3, dist: number, floor: boolean, range?: number): void;
  /** Objetos a los que se engancha el gancho (toda la escena visible; si falta, `shootables`). */ hookables?(): THREE.Object3D[];
  /** Recarga el arma al momento (caja de munición). */ refill(): void;
  /** Mejora temporal de velocidad y cadencia (inyector). */ boost(sec: number, k: number): void;
  /** Inyección temporal: todo menos tú va a `k` de velocidad durante `sec` s. */ slowTime(sec: number, k: number): void;
  /** Dirección en la que se mueve el jugador (propulsor); null si está quieto. */ moveDir(): THREE.Vector3 | null;
  teleport(p: THREE.Vector3): void;
  /** Cura al jugador (generador de vida). */
  heal?(amount: number): void;
  /** Punto de la palma, para lo que sale de ella (esfera de energía). */ palm?(): THREE.Vector3;
  sound(kind: "boom" | "zap" | "shot" | "swing" | "knifeHit" | "axeThrow" | "axeHit" | "axeWall"): void;
  /** Haz de energía (opcional): si se entrega, usa el pool acotado de `CombatFx`; si falta, línea propia. */
  beam?(from: THREE.Vector3, to: THREE.Vector3, color: number): void;
}
interface Live { kind: GadgetSpec["kind"]; g: GadgetSpec; root: THREE.Object3D; t: number; cd: number; dep: number; pos: THREE.Vector3; box?: THREE.Box3; vel?: THREE.Vector3; target?: TurretTarget }

const add = (c: number, op = 0.5) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
const solid = (c: number, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4, emissive: e || 0x000000, emissiveIntensity: e ? 1.4 : 0 });
/** Tipos que despliegan un GLB en el mundo (se precargan al crear el sistema; el resto se carga al usarse). */
/** Primer impacto del gancho contra mallas visibles y opacas (sin enemigos, cuerda ni efectos marcados con noHook). */
export function hookRay(eye: THREE.Vector3, dir: THREE.Vector3, range: number, objs: THREE.Object3D[]): THREE.Intersection | null {
  const ray = new THREE.Raycaster(eye, dir, 0.5, range);
  for (const h of ray.intersectObjects(objs, true)) {
    const o = h.object as THREE.Mesh; if (!o.isMesh || (o as unknown as THREE.InstancedMesh).isInstancedMesh && !h.face) continue;
    let vis = true, skip = false; o.traverseAncestors((a) => { if (!a.visible) vis = false; if (a.userData.noHook || a.userData.dummy) skip = true; });
    if (!o.visible || !vis || skip || o.userData.noHook || o.userData.dummy || o.userData.noBlock) continue;
    const m = ([] as THREE.Material[]).concat(o.material)[0] as THREE.Material & { opacity?: number };
    if (m && m.transparent && (m.opacity ?? 1) < 0.5) continue;
    return h;
  }
  return null;
}
export const GADGET_KINDS_MODEL: GadgetKind[] = ["turret", "shield", "dome", "mine", "hook", "gravity", "slowfield", "jump", "beacon", "decoy", "glitch", "ammo", "teleport", "orb", "hook2", "barrier", "drone", "healgen", "dampener", "suppress", "axe", "knife"];

/**
 * Arpón eléctrico: su cable es `width` veces el grosor de un haz de energía, y al clavarse deja un destello de
 * `flash` metros y `arcs` arcos sueltos de hasta `arcReach` metros alrededor del punto de impacto.
 */
export const HARPOON_FX = { width: 3, flash: 1.2, arcs: 3, arcReach: 1.6 } as const;
/** Radio de los tramos de los arcos eléctricos (varillas finas) y tramos de cada arco. */
export const ARC_RADIUS = 0.012;
const ARC_SEGS = 6;
const UP = new THREE.Vector3(0, 1, 0);
/** Cilindro unitario que las varillas de gadgetfx (cable y arcos del arpón) orientan y escalan. */
const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);

/**
 * Recorrido de un arco eléctrico de `a` a `b`: línea quebrada de `ARC_SEGS` tramos cuyos puntos se desvían hasta
 * `jag` metros en dos ejes perpendiculares al recorrido; la desviación es nula en los extremos y máxima en el centro.
 */
export function arcPoints(a: THREE.Vector3, b: THREE.Vector3, jag = 0.2, rnd: () => number = Math.random): THREE.Vector3[] {
  const d = b.clone().sub(a), len = d.length();
  if (len < 1e-4) return [a.clone(), b.clone()];
  const dir = d.clone().divideScalar(len);
  // (si el arco es casi vertical, el primer eje se toma horizontal para que los dos sean perpendiculares al recorrido)
  const side = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(dir, UP).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= ARC_SEGS; i++) {
    const k = i / ARC_SEGS, w = i === 0 || i === ARC_SEGS ? 0 : Math.sin(Math.PI * k) * jag; // (los extremos, exactos)
    pts.push(a.clone().addScaledVector(d, k).addScaledVector(side, (rnd() * 2 - 1) * w).addScaledVector(up, (rnd() * 2 - 1) * w));
  }
  return pts;
}

export class GadgetFx {
  private live: Live[] = [];
  private fx: { m: THREE.Object3D; t: number; life: number }[] = [];
  /** Objetos GLB breves (gancho clavado, caja de munición) que se retiran solos. */
  private staged: { m: THREE.Object3D; t: number; life: number; kind: GadgetKind }[] = [];
  /** Enemigos con fallo (se atacan entre ellos) y segundos que les quedan. */ readonly glitched = new Map<Dummy, number>();
  /** Señuelo activo: los enemigos van a por él en vez de a por ti. */ get decoyPos() { const l = this.live.find((x) => x.kind === "decoy"); return l ? l.pos : null; }
  /** Torretas con vida que los enemigos pueden elegir como blanco (el dron no entra). */
  get turretTargets(): TurretTarget[] { return this.live.filter((l) => l.target && l.target.hp > 0).map((l) => l.target!); }
  /** Baliza del teleportador colocada: la siguiente pulsación lleva al jugador a ella (sin gastar carga). */
  tryTeleport() { const i = this.live.findIndex((x) => x.kind === "teleport"); if (i < 0) return false; const L = this.live[i]; { const c = GADGET_KINDS.teleport.color, a = this.hooks.feet().clone(); for (const p of [a, L.pos]) { this.anime.haz(p.clone(), p.clone().setY(p.y + 7), c, 0.6, 0.45); this.anime.descarga(p.clone().setY(p.y + 1), c, 1.1, 5); } } this.hooks.teleport(L.pos.clone()); this.burst(L.pos.clone().setY(1), 1.5, GADGET_KINDS.teleport.color); this.scene.remove(L.root); this.live.splice(i, 1); return true; }
  /** Enemigos marcados por la baliza (reciben más daño) hasta el instante dado. */ readonly marked = new Map<Dummy, number>();
  private time = 0;
  /** Temporizadores vivos (cargas en cadena); `clear()` los cancela para que no estallen en otra zona. */
  private timers = new Set<ReturnType<typeof setTimeout>>();
  constructor(private scene: THREE.Scene, private hooks: GadgetHooks) {
    // Los GLB se cargan en segundo plano al arrancar: el primer uso ya suele tenerlos listos (si no, primitiva).
    for (const k of GADGET_KINDS_MODEL) preloadGadgetModel(k);
  }

  /** Copia lista del GLB del tipo (null = se usa la primitiva) y calienta la caché para el siguiente uso. */
  private model(kind: GadgetKind) { preloadGadgetModel(kind); return gadgetModelNow(kind); }
  /** Objeto GLB breve que se retira solo (gancho clavado, caja de munición). */
  private stage(m: THREE.Object3D, at: THREE.Vector3, kind: GadgetKind, life = 1.2, yaw = 0) {
    m.position.copy(at); m.rotation.y = yaw; m.scale.setScalar(0);
    this.scene.add(m); this.staged.push({ m, t: 0, life, kind });
  }
  /** Retira el gancho clavado (al soltar la cuerda). */
  releaseHook() { for (const s of this.staged) if (s.kind === "hook") s.t = Math.max(s.t, s.life - 0.25); }
  /** Parpadeo único de las luces del modelo (sensor de la mina al asentarse). */
  private pulse(root: THREE.Object3D) {
    const glows: { m: THREE.MeshStandardMaterial; i: number }[] = [];
    root.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      for (const mat of ([] as THREE.Material[]).concat(mesh.material)) {
        const s = mat as THREE.MeshStandardMaterial;
        if (s.emissive && s.emissive.getHex() !== 0) glows.push({ m: s, i: s.emissiveIntensity });
      }
    });
    if (!glows.length) return;
    for (const gl of glows) gl.m.emissiveIntensity = gl.i * 4;
    setTimeout(() => { for (const gl of glows) gl.m.emissiveIntensity = gl.i; }, 140);
  }

  /** Reducción del daño que recibe el jugador (cúpula): 1 = ninguna. */
  guardAt(p: THREE.Vector3) {
    let k = 1;
    for (const l of this.live) {
      if (l.kind === "dome" && l.pos.distanceTo(p) < l.g.radius) k = Math.min(k, 1 - l.g.power);
      // Amortiguador: reduce el daño mientras dura (se coloca a tus pies)
      if (l.kind === "dampener" && l.t < l.g.duration) k = Math.min(k, 1 - l.g.power);
    }
    return k;
  }
  /** Marca a un enemigo `sec` s (dron de reconocimiento). */ mark(d: Dummy, sec: number) { this.marked.set(d, Math.max(this.marked.get(d) ?? 0, this.time + sec)); }
  /** Daño extra a un enemigo marcado. */ markMult(d: Dummy) { return (this.marked.get(d) ?? 0) > this.time ? 1.25 : 1; }

  private ahead(dist: number, onGround = true) {
    const { eye, dir } = this.hooks.view(); const f = dir.clone().setY(0).normalize();
    const p = onGround ? delante(this.hooks.feet(), f, dist) : this.hooks.feet().clone().addScaledVector(f, dist).setY(eye.y); return { p, f, eye, dir };
  }
  private nearest(from: THREE.Vector3, r: number, los = false) { let best: Dummy | null = null, bd = r; for (const d of this.hooks.enemies()) { if (!d.alive) continue; const dd = d.center.distanceTo(from); if (dd < bd && (!los || !segmentBlocked(from, d.center))) { bd = dd; best = d; } } return best; }
  /** Hasta `n` enemigos vivos más cercanos dentro de `r`, en orden de distancia (criterio de `nearest`). */
  private nearestMany(from: THREE.Vector3, r: number, n: number, los = false) {
    const list: { d: Dummy; dist: number }[] = [];
    for (const d of this.hooks.enemies()) { if (!d.alive) continue; const dist = d.center.distanceTo(from); if (dist < r && (!los || !segmentBlocked(from, d.center))) list.push({ d, dist }); }
    list.sort((a, b) => a.dist - b.dist);
    return list.slice(0, n).map((e) => e.d);
  }
  private beam(a: THREE.Vector3, b: THREE.Vector3, c: number) {
    if (this.hooks.beam) { this.hooks.beam(a, b, c); return; }
    const g = new THREE.BufferGeometry().setFromPoints([a, b]); const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.9 })); this.scene.add(m); this.fx.push({ m, t: 0, life: 0.08 });
  }
private get anime() { return animeFx(this.scene); }
  private burst(at: THREE.Vector3, r: number, c: number) { this.anime.pulso(at, c, r, 0.4); }
  /** Varilla aditiva de radio `r` entre dos puntos (cilindro unitario orientado y estirado); se apaga sola como los demás efectos breves. */
  private rod(a: THREE.Vector3, b: THREE.Vector3, r: number, c: number, life: number, fx: string) {
    const d = b.clone().sub(a), len = Math.max(0.001, d.length());
    const m = new THREE.Mesh(rodGeo, add(c, 0.7)); m.userData.fx = fx;
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); m.scale.set(r, len, r);
    this.scene.add(m); this.fx.push({ m, t: 0, life });
  }
  private explode(at: THREE.Vector3, r: number, dmg: number, c: number) {
    // (carga explosiva = fuego de verdad; las de energía, con su color y sus rayos)
    const e = esEnergia(c); this.anime.explosion(at, e ? c : 0xff8420, r * 0.8, { rayos: e }); this.hooks.sound("boom"); this.hooks.rompe?.(at, r);
    for (const d of this.hooks.enemies()) { if (!d.alive) continue; const dd = d.center.distanceTo(at); if (dd >= r) continue; const c = d.center; const dmgF = segmentBlocked(at, c) ? 0 : falloff({ damage: dmg, radius: r }, Math.max(0, dd - 0.3 * (d.kind?.scale ?? 1))); if (dmgF > 0) { this.hooks.onHit(d, c, dmgF, "explosive"); d.push(c.clone().sub(at).setY(0).normalize(), 1.2 * (1 - 0.5 * dd / r)); } }
  }

  /** Hachas en el aire o clavadas (`fija`: segundos que le quedan; `d`: enemigo en el que va clavada) y cuchillos de vuelo, solo a la vista. */
  private hachas: { m: THREE.Object3D; pos: THREE.Vector3; v: THREE.Vector3; g: GadgetSpec; t: number; giro: number; yaw: number; fija?: number; d?: Dummy; local?: THREE.Vector3; hueso?: THREE.Object3D; yawD?: number; muerta?: boolean }[] = [];
  private filos: { m: THREE.Object3D; a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number }[] = [];
  private lanzaCuchillo(a: THREE.Vector3, b: THREE.Vector3) { const m = this.model("knife"); if (!m) return; m.scale.multiplyScalar(0.55); m.position.copy(a); m.rotation.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), "YXZ"); this.scene.add(m); this.filos.push({ m, a: a.clone(), b: b.clone(), t: 0, dur: Math.max(0.05, a.distanceTo(b) / 75) }); }
  private posaHacha(h: { m: THREE.Object3D; pos: THREE.Vector3; yaw: number; giro: number }) { h.m.position.copy(h.pos); h.m.rotation.set(0, h.yaw, -h.giro, "YXZ"); }
  private mueveHachas(dt: number) {
    for (let i = this.filos.length - 1; i >= 0; i--) { const f = this.filos[i]; f.t += dt; const k = f.t / f.dur; f.m.position.lerpVectors(f.a, f.b, Math.min(1, k)); if (k >= 1) { this.scene.remove(f.m); this.filos.splice(i, 1); } }
    for (let i = this.hachas.length - 1; i >= 0; i--) {
      const h = this.hachas[i]; h.t += dt;
      if (h.fija !== undefined) { // Clavada: en un enemigo va con él hasta que cae; en la pared, se queda un rato
        h.fija -= dt; if (h.d?.alive) { h.hueso!.updateWorldMatrix(true, false); h.hueso!.localToWorld(h.pos.copy(h.local!)); h.yaw = h.yawD! + h.d.group.rotation.y; this.posaHacha(h); }
        else if (h.d) { h.d = undefined; h.fija = undefined; h.muerta = true; h.v.set(0, 0.6, 0); h.t = 0; continue; }
        if (h.fija <= 0) { if (h.d) { h.d = undefined; h.fija = undefined; h.muerta = true; h.v.set(0, 0.6, 0); h.t = 0; } else { this.scene.remove(h.m); this.hachas.splice(i, 1); } }
        continue;
      }
      h.v.y -= HACHA.cae * dt; const a = h.pos.clone(), b = a.clone().addScaledVector(h.v, dt); h.giro += (h.muerta ? 5 : HACHA.giro) * dt;
      const muro = segmentBlocked(a, b), suelo = alSuelo(b.clone()).y + 0.03; let fin = muro ?? b;
      if (!h.muerta) {
        let mejor: Dummy | null = null, punto = fin, cerca = Infinity;
        for (const d of this.hooks.enemies()) { if (!d.alive && !d.ragdolled) continue; const sc = d.kind?.scale ?? 1, humano = !d.kind?.shape, p = tocaCuerpo(a, fin, d.center, (humano ? 0.42 : 0.6) * sc, (humano ? 0.95 : 0.6) * sc), q = p ? p.distanceTo(a) : Infinity; if (q < cerca) { cerca = q; mejor = d; punto = p!; } }
        if (mejor) {
          const plano = h.v.clone().setY(0).normalize(), viva = mejor.alive; this.hooks.onHit(mejor, punto, h.g.power, "cortante"); mejor.push(plano, HACHA.empuje); this.hooks.sound("axeHit"); h.pos.copy(punto); h.giro = 0.35;
          if (viva && mejor.alive) { h.d = mejor; h.fija = 1.8; h.pos.set(mejor.center.x, punto.y - 0.1, mejor.center.z).addScaledVector(plano, -0.36 * (mejor.kind?.scale ?? 1)); /* (la hoja entra en el pecho, no se queda en el aire) */ h.hueso = mejor.torso ?? mejor.group; h.hueso.updateWorldMatrix(true, false); h.local = h.hueso.worldToLocal(h.pos.clone()); h.yawD = h.yaw - mejor.group.rotation.y; } else { h.muerta = true; h.v.copy(plano).multiplyScalar(1.5).setY(1.2); h.t = 0; }
          this.posaHacha(h); continue;
        }
      }
      if (muro && !h.muerta) { h.pos.copy(muro).addScaledVector(h.v.clone().normalize(), -0.12); h.giro = 0.2; h.fija = 5; this.anime.impacto(muro.clone(), 0xffd9a0, 0.3, 0.12); this.hooks.sound("axeWall"); }
      else if (fin.y <= suelo) { fin = fin.clone(); fin.y = suelo + (h.muerta ? 0 : 0.1); h.pos.copy(fin); h.fija = 5; if (h.muerta) { h.m.position.copy(fin); h.m.rotation.set(Math.PI / 2, 0, h.yaw); continue; } h.giro = 1.1; this.anime.humo(fin.clone(), 0.35, 3, 0x8a8478, 0.7, 0.2); this.hooks.sound("axeWall"); }
      else { h.pos.copy(muro ?? b); if (muro) { h.v.x = h.v.z = 0; } if (h.t > HACHA.vida) h.fija = 0; }
      this.posaHacha(h);
    }
  }
  /** Usa el equipamiento; devuelve false si no se pudo (p. ej. el gancho sin nada a lo que engancharse). */
  use(g: GadgetSpec): boolean {
    const c = GADGET_KINDS[g.kind].color, root = new THREE.Group();
    const L: Live = { kind: g.kind, g, root, t: 0, cd: 0, dep: 0, pos: new THREE.Vector3() };
    switch (g.kind) {
      case "hook": case "hook2": {
        // Estilo Just Cause: cualquier superficie visible a su alcance; a un enemigo en la mira lo atrae hacia ti
        const { eye, dir } = this.hooks.view(), range = Math.max(g.radius, GRAPPLE.range);
        const hit = hookRay(eye, dir, range, this.hooks.hookables?.() ?? this.hooks.shootables);
        let foe: Dummy | null = null, fd = hit?.distance ?? range;
        for (const d of this.hooks.enemies()) { if (!d.alive) continue; const to = d.center.clone().sub(eye), along = to.dot(dir); if (along < 1 || along > fd) continue; if (to.addScaledVector(dir, -along).length() < 0.7 * (d.kind.scale ?? 1)) { fd = along; foe = d; } }
        if (foe) {
          this.beam(eye.clone().add(new THREE.Vector3(0, -0.2, 0)), foe.center, c); this.anime.descarga(foe.center, c); this.anime.impacto(foe.center, c, 0.4); this.hooks.sound("zap");
          foe.push(eye.clone().sub(foe.center).setY(0).normalize(), Math.min(3.5, 0.6 + fd * 0.12)); // (tirón hacia ti)
          return true;
        }
        if (!hit) return false;
        this.beam(eye.clone().add(new THREE.Vector3(0, -0.2, 0)), hit.point, c); this.anime.impacto(hit.point, c, 0.3); this.anime.lineas(hit.point, c, 0.5, 6);
        const hook = this.model("hook"); if (hook) { this.releaseHook(); this.stage(hook, hit.point.clone(), "hook", 600, Math.atan2(-dir.z, dir.x)); }
        const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        this.hooks.anchor?.(hit.point.clone(), hit.distance, n.y > 0.7 || hit.point.y < 0.05, range);
        return true;
      }
      case "orb": {
        const { eye, dir } = this.hooks.view();
        const orb = this.model("orb");
        if (orb) root.add(orb);
        else {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), add(c, 0.9)); root.add(m);
          const halo = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), add(c, 0.3)); root.add(halo);
        }
        root.rotation.y = Math.atan2(-dir.z, dir.x); if (g.talla) root.scale.setScalar(g.talla);
        L.pos.copy(this.hooks.palm?.() ?? eye.clone().addScaledVector(dir, 0.8)); const meta = eye.clone().addScaledVector(dir, 22); L.vel = (segmentBlocked(eye, meta) ?? meta).clone().sub(L.pos).normalize().multiplyScalar(22); break;
      }
      case "turret": {
        const { p, f } = this.ahead(1.6); L.pos.copy(p);
        const turret = this.model("turret");
        if (turret) root.add(turret);
        else {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.5, 10), solid(0x3a4048)); b.position.y = 0.25; root.add(b); const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.5), solid(0x4a5058, c)); h.position.y = 0.62; h.name = "head"; root.add(h);
        }
        root.rotation.y = Math.atan2(-f.z, f.x); // (mira hacia donde miras hasta que vea un enemigo)
        break;
      }
      case "axe": {
        // Proyectil de verdad: sale de la mano hacia lo que hay en la mira, cae y voltea
        const { eye, dir } = this.hooks.view(), lado = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), m = this.model("axe") ?? new THREE.Group();
        const pos = eye.clone().addScaledVector(dir, 0.45).addScaledVector(lado, -0.16), v = eye.clone().addScaledVector(dir, 18).sub(pos).normalize().multiplyScalar(HACHA.vel); v.y += HACHA.sube;
        this.scene.add(m); m.position.copy(pos); this.hachas.push({ m, pos, v, g, t: 0, giro: 0.6, yaw: Math.atan2(-dir.z, dir.x) }); this.posaHacha(this.hachas[this.hachas.length - 1]); this.hooks.sound("axeThrow"); return true;
      }
      case "knife": case "harpoon": {
        // Instantáneo: lo que hay en la mira (enemigo más cercano a la línea de tiro, hasta su alcance)
        const { eye, dir } = this.hooks.view(); let best: Dummy | null = null, bd = 1e9;
        for (const d of this.hooks.enemies()) { if (!d.alive && !(g.kind === "knife" && d.ragdolled)) continue; const to = d.aimCenter.clone().sub(eye), along = to.dot(dir); if (along < 0 || along > (g.kind === "knife" ? g.radius : 22) || segmentBlocked(eye, d.aimCenter)) continue; const off = to.clone().addScaledVector(dir, -along).length(); if (off < 0.9 && along < bd) { bd = along; best = d; } }
        const end = best ? best.aimCenter.clone() : eye.clone().addScaledVector(dir, 12), from = eye.clone().add(new THREE.Vector3(0, -0.2, 0));
        this.beam(from, end, c); this.hooks.sound(g.kind === "knife" ? "swing" : "zap");
        // Arpón: además del haz fino, un cable 3 veces más grueso
        if (g.kind === "harpoon") this.rod(from, end, BEAM_RADIUS * HARPOON_FX.width, c, 0.16, "cable");
        if (g.kind === "knife") this.lanzaCuchillo(from, end);
        if (!best) return true;
        if (g.kind === "knife") { this.hooks.onHit(best, best.aimCenter, g.power, "cortante"); best.sangra?.(g.power * KNIFE_BLEED.share, KNIFE_BLEED.seconds); this.hooks.sound("knifeHit"); return true; } // filo: corta, no revienta la cabeza
        // ...y al clavarse, destello y arcos sueltos alrededor del impacto
        this.burst(end, HARPOON_FX.flash, c);
        { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), add(c, 0.6)); m.position.copy(end); m.scale.setScalar(HARPOON_FX.flash * 0.3); m.userData.r = HARPOON_FX.flash; this.scene.add(m); this.fx.push({ m, t: 0, life: 0.35 }); }
        this.anime.rayo(from, end, c, { ancho: 0.05, vida: 0.3, ramas: 4 });
        for (let k = 0; k < HARPOON_FX.arcs; k++) {
          const a = Math.random() * Math.PI * 2, reach = HARPOON_FX.arcReach * (0.5 + Math.random() * 0.5);
          const to = end.clone().add(new THREE.Vector3(Math.cos(a) * reach, (Math.random() - 0.5) * reach, Math.sin(a) * reach)), pts = arcPoints(end, to, 0.12);
          for (let i = 1; i < pts.length; i++) this.rod(pts[i - 1], pts[i], ARC_RADIUS, c, 0.1, "arc"); // (el hilo fino de dentro; el resplandor y las ramas, del motor)
          this.anime.rayo(end, to, c, { ancho: ARC_RADIUS * 2.5, vida: 0.28, ramas: 2, golpe: false });
        }
        this.hooks.onHit(best, best.center, g.power, "electrico");
        for (const d of this.hooks.enemies()) if (d !== best && d.alive && d.center.distanceTo(best.center) < g.radius && !segmentBlocked(best.center, d.center)) { this.anime.rayo(best.center, d.center, c, { ancho: 0.045, vida: 0.3 }); this.hooks.onHit(d, d.center, g.power * 0.5, "electrico"); d.slow(g.duration, 0.3); }
        best.slow(g.duration, 0.1); return true;
      }
      case "chain": {
        const { p, f } = this.ahead(4); for (let k = 0; k < 3; k++) { const id = setTimeout(() => { this.timers.delete(id); this.explode(p.clone().addScaledVector(f, k * 2.2).setY(p.y + 0.6), g.radius, g.power, c); }, 250 + k * 280); this.timers.add(id); }
        this.hooks.sound("zap"); return true;
      }
      case "ammo": {
        this.hooks.refill();
        const crate = this.model("ammo"); if (crate) this.stage(crate, this.hooks.feet().clone(), "ammo", 1.4);
        this.burst(this.hooks.feet().clone().setY(1), 1.2, c); return true;
      }
      case "chrono": this.hooks.slowTime(g.duration, g.power); this.burst(this.hooks.feet().clone().setY(1.2), 1, c); return true;
      case "inject": this.hooks.boost(g.duration, g.power); this.burst(this.hooks.feet().clone().setY(1.2), 1, c); return true;
      case "thrust": { const md = this.hooks.moveDir() ?? this.hooks.view().dir.clone().setY(0).normalize(); this.hooks.lunge(md, g.power, 0.22); { const p = this.hooks.feet().clone(); this.anime.humo(p.clone().setY(p.y + 0.3), 0.7, 5, 0x9098a0, 0.9, 0.3); this.anime.anillo(p.clone().setY(p.y + 0.05), c, 2.4, 0.35); } this.burst(this.hooks.feet().clone().setY(0.8), 1, c); return true; }
      case "teleport": {
        // Primera pulsación: se lanza la baliza (unos metros por delante); la segunda (sin gastar carga) te lleva a ella
        const { p } = this.ahead(9); L.pos.copy(p);
        const beacon = this.model("teleport");
        if (beacon) root.add(beacon);
        else {
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), add(c, 0.9)); m.position.y = 0.6; root.add(m);
          const ring = aroSuelo(0.7, add(c, 0.9)); root.add(ring);
        }
        break;
      }
      case "decoy": case "glitch": {
        const at = g.kind === "decoy" ? this.ahead(3).p : this.ahead(7).p; L.pos.copy(at);
        const deco = this.model(g.kind);
        if (deco) root.add(deco);
        if (g.kind === "decoy") { if (!deco) { const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 4, 10), add(c, 0.45)); body.position.y = 0.85; root.add(body); } }
        else { this.burst(at.clone().setY(at.y + 1), g.radius, c); for (const d of this.hooks.enemies()) if (d.alive && d.center.distanceTo(at) < g.radius && !segmentBlocked(at, d.center)) this.glitched.set(d, g.duration); }
        break;
      }
      case "shield": case "barrier": {
        const { p, f } = this.ahead(2.2); L.pos.copy(p);
        const panel = this.model(g.kind);
        if (panel) { panel.rotation.y = -Math.PI / 2; root.add(panel); } // (+X del GLB al frente local +Z del muro)
        else {
          const wall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 0.18), add(c, 0.35)); wall.position.y = 1.15; root.add(wall);
          const edge = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.08, 0.22), add(c, 0.9)); edge.position.y = 2.3; root.add(edge);
        }
        // La colisión sigue siendo el muro de siempre (3,2 × 2,3 × 0,18), aunque el modelo sea más compacto.
        const collider = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.3, 0.18), solid(0x000000)); collider.position.y = 1.15; collider.visible = false; root.add(collider);
        root.rotation.y = Math.atan2(f.x, f.z);
        root.position.copy(p); root.updateMatrixWorld(true); L.box = new THREE.Box3().setFromObject(collider); this.hooks.colliders.push(L.box); break;
      }
      case "dome": case "slowfield": case "gravity": case "beacon": {
        const at = g.kind === "dome" || g.kind === "beacon" ? alSuelo(this.hooks.feet().clone()) : this.ahead(Math.min(10, g.radius + 2)).p;
        L.pos.copy(at);
        const device = this.model(g.kind);
        if (device) root.add(device);
        // El módulo es el modelo; la cúpula/pozo de área sigue mostrando el radio de juego (sin cambiarlo).
        if (g.kind !== "beacon") {
          root.add(cupula(c, g.radius, g.kind === "gravity", g.kind === "dome" ? 0.6 : 0.45));
          const ring = aroSuelo(g.radius, add(c, 0.8)); root.add(ring);
        } else if (!device) { const sph = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), add(c, 0.12)); sph.material.side = THREE.DoubleSide; root.add(sph); }
        if (g.kind === "beacon") { for (const d of this.hooks.enemies()) if (d.alive && d.center.distanceTo(at) < g.radius) this.marked.set(d, this.time + g.duration); this.burst(at.clone().setY(at.y + 1), g.radius * 0.5, c); }
        break;
      }
      case "mine": case "jump": {
        const { p } = this.ahead(g.kind === "mine" ? 2 : 1.8); L.pos.copy(p);
        const device = this.model(g.kind);
        if (device) root.add(device);
        else {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(g.kind === "jump" ? g.radius : 0.3, g.kind === "jump" ? g.radius : 0.34, 0.1, 18), solid(0x2c3036, c)); disc.position.y = 0.05; root.add(disc);
          const lamp = new THREE.Mesh(new THREE.CircleGeometry(g.kind === "jump" ? g.radius * 0.8 : 0.12, 18), add(c, 0.9)); lamp.rotation.x = -Math.PI / 2; lamp.position.y = 0.11; root.add(lamp);
        }
        break;
      }
      case "drone": case "suppress": {
        // Torreta que vuela: el dron se queda flotando a la altura del pecho y dispara solo (igual que la torreta)
        const { p } = this.ahead(4); L.pos.copy(p); L.pos.y += g.kind === "drone" ? 1.25 : 0;
        const device = this.model(g.kind); if (device) root.add(device);
        else {
          const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.35), solid(0x2c3036, c)); body.position.y = 0.1; root.add(body);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), add(c, 0.9)); eye.position.set(0, 0.1, 0.2); root.add(eye);
        }
        break;
      }
      case "healgen": case "dampener": {
        // Emisor de área: se despliega a tus pies y actúa sobre el jugador
        L.pos.copy(this.hooks.feet());
        const device = this.model(g.kind); if (device) root.add(device);
        else {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.6, 12), solid(0x2c3036, c)); post.position.y = 0.3; root.add(post);
          const ring = aroSuelo(g.radius, add(c, 0.8)); root.add(ring);
        }
        break;
      }
    }
    if (isDevice(g.kind)) for (const x of this.live) if (x.kind === g.kind) x.t = Math.max(x.t, x.g.duration); // (uno por tipo: el anterior del mismo tipo se recoge)
    root.position.copy(L.pos); root.scale.set(1, 1, 1); this.scene.add(root);
    if (g.kind === "turret" || g.kind === "suppress") L.target = createTurretTarget(g.kind, L.pos, g.rarity, (_applied, hp) => {
      this.anime.impacto(L.pos.clone().setY(L.pos.y + 0.65), hp > 0 ? 0xffc060 : 0xff7a3a, hp > 0 ? 0.22 : 0.6, 0.1);
    });
    this.live.push(L); this.hooks.sound("zap");
    // Despliegue: arranca en el estado inicial (escala 0, mina 10 cm arriba) y una chispa al brotar la torreta
    const d0 = deployScale(g.kind, 0); root.scale.set(d0.sx, d0.sy, d0.sz); root.position.y = L.pos.y + d0.y;
    if (g.kind === "turret") this.burst(L.pos.clone().setY(L.pos.y + 0.15), 1.1, c);
    return true;
  }

  update(dt: number) {
    this.time += dt; this.mueveHachas(dt);
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = f.t / f.life; if (f.m.userData.r) f.m.scale.setScalar(f.m.userData.r * (0.3 + 0.7 * k)); ((f.m as THREE.Mesh).material as THREE.Material & { opacity: number }).opacity = Math.max(0, 0.7 * (1 - k)); if (k >= 1) { this.scene.remove(f.m); this.fx.splice(i, 1); } }
    for (let i = this.staged.length - 1; i >= 0; i--) { const s = this.staged[i]; s.t += dt; const st = deployScale(s.kind, s.t); s.m.scale.set(st.sx, st.sy, st.sz); if (s.t >= s.life) { this.scene.remove(s.m); this.staged.splice(i, 1); } }
    const feet = this.hooks.feet();
    for (let i = this.live.length - 1; i >= 0; i--) {
      const L = this.live[i], g = L.g; L.t += dt; L.cd -= dt; let done = (g.duration > 0 && L.t >= g.duration) || L.target?.hp === 0;
      if (!L.target || L.target.hp > 0) switch (L.kind) {
        case "orb": {
          L.pos.addScaledVector(L.vel!, dt); L.root.position.copy(L.pos); L.root.rotation.x += dt * 9; this.anime.bola(L.pos, L.vel!, GADGET_KINDS.orb.color, 0.26 * (g.talla ?? 1) * Math.min(1, 0.4 + L.t * 5), dt) /* (sale de la palma creciendo: no tapa la vista) */;
          const hitE = this.hooks.enemies().some((d) => d.alive && d.center.distanceTo(L.pos) < 0.9);
          const hitW = this.hooks.colliders.some((b) => b.containsPoint(L.pos)) || L.pos.y < 0.1;
          if (hitE || hitW || L.t > 2) { this.explode(L.pos.clone(), g.radius, g.power, GADGET_KINDS.orb.color); done = true; }
          break;
        }
        case "turret": case "drone": case "suppress": {
          L.root.updateMatrixWorld();
          const from = L.root.localToWorld(new THREE.Vector3(0, 0.62, 0));
          // La torreta de supresión reparte cada ráfaga entre los 3 enemigos más cercanos; torreta normal y dron, a uno.
          const targets = L.kind === "suppress" ? this.nearestMany(from, g.radius, 3, true) : [this.nearest(from, g.radius, true)].filter((x): x is Dummy => !!x);
          const d = targets[0];
          if (d) {
            const aim = Math.atan2(-(d.center.z - from.z), d.center.x - from.x);
            const head = L.root.getObjectByName("mov_torreta") ?? L.root.getObjectByName("head");
            if (head) head.rotation.y = (head.name === "mov_torreta" ? aim : Math.atan2(d.center.x - from.x, d.center.z - from.z)) - L.root.rotation.y;
            else L.root.rotation.y = aim;
            if (L.cd <= 0) {
              L.cd = TURRET_INTERVAL;
              for (const t of targets) {
                this.anime.impacto(from, 0xffc060, 0.22, 0.07); this.anime.impacto(t.center, GADGET_KINDS[L.kind].color, 0.2, 0.09);
                this.beam(from, t.center, GADGET_KINDS[L.kind].color);
                this.hooks.onHit(t, t.center, g.power, null);
                // Torreta de supresión: además frena a cada objetivo un instante
                if (L.kind === "suppress") t.slow(0.6, 0.45);
              }
              this.hooks.sound("shot");
            }
          }
          // Pivotes propios del GLB: rotores del dron (contragiro) y tambor de cañones del suppress.
          if (L.kind === "drone") {
            for (const n of ["mov_rotor_l", "mov_rotor_l2"]) { const r = L.root.getObjectByName(n); if (r) r.rotation.y += dt * 32; }
            for (const n of ["mov_rotor_r", "mov_rotor_r2"]) { const r = L.root.getObjectByName(n); if (r) r.rotation.y -= dt * 32; }
          } else if (L.kind === "suppress") {
            const can = L.root.getObjectByName("mov_canones");
            if (can) can.rotation.x += dt * 6;
          }
          break;
        }
        case "healgen": {
          // Generador de vida: cura al jugador mientras esté dentro del radio
          if (feet.distanceTo(L.pos) < g.radius && L.t < g.duration) this.hooks.heal?.(g.power * dt * 100);
          L.root.rotation.y += dt * 0.6; this.anime.carga(L.pos, GADGET_KINDS.healgen.color, 0.15, dt, g.radius * 0.5);
          // Núcleo emisivo: gira y late leve; el pivote es una esfera, el latido lo hace perceptible.
          const nuc = L.root.getObjectByName("mov_nucleo");
          if (nuc) { nuc.rotation.y += dt * 1.8; nuc.scale.setScalar(1 + 0.07 * Math.sin(L.t * 6)); }
          break;
        }
        case "dampener": {
          L.root.rotation.y += dt * 0.4;
          // Anillo giroscópico inclinado: precesa sobre su eje Y local.
          const ring = L.root.getObjectByName("mov_anillo");
          if (ring) ring.rotation.y += dt * 2.2;
          break;
        }
        case "mine": {
          const d = this.nearest(L.pos.clone().setY(1), 2.2, true);
          if (d && L.t > 0.6) { this.explode(L.pos.clone().setY(L.pos.y + 0.6), g.radius, g.power, GADGET_KINDS.mine.color); done = true; }
          break;
        }
        case "gravity": case "slowfield": {
          for (const d of this.hooks.enemies()) {
            if (!d.alive || d.group.position.distanceTo(L.pos) > g.radius) continue;
            if (L.kind === "slowfield") d.slow(0.3, g.power);
            // Pozo de gravedad: solo control (arrastra al centro y los deja a media velocidad); no hace daño
            else { const to = L.pos.clone().sub(d.group.position).setY(0); if (to.length() > 0.6) d.group.position.addScaledVector(to.normalize(), dt * GRAVITY_WELL.pull); d.slow(0.3, GRAVITY_WELL.slow); }
          }
          L.root.rotation.y += dt * (L.kind === "gravity" ? 3 : 0.5);
          if (L.kind === "gravity") { const c = L.pos.clone().setY(L.pos.y + 1); this.anime.vortice(c, GADGET_KINDS.gravity.color, g.radius, dt); this.anime.esfera(c, 0x7a3aff, 0.35, dt, 1.5); }
          else this.anime.carga(L.pos, GADGET_KINDS.slowfield.color, 0.2, dt, g.radius * 0.45);
          break;
        }
        case "dome": {
          const a = L.root.getObjectByName("mov_anillo_nucleo_1"), b = L.root.getObjectByName("mov_anillo_nucleo_2");
          if (a) a.rotation.y += dt * 2.2;
          if (b) b.rotation.y -= dt * 1.5;
          break;
        }
        case "decoy": L.root.rotation.y += dt * 1.5; L.root.visible = settings.reduceFlash || Math.random() > 0.06; break;
        case "teleport": L.root.rotation.y += dt * 3; break;
        case "jump": if (feet.distanceTo(L.pos) < g.radius && feet.y - L.pos.y < 0.3 && L.cd <= 0) { L.cd = 0.6; this.hooks.launch(g.power); this.anime.haz(L.pos.clone(), L.pos.clone().setY(L.pos.y + 4), GADGET_KINDS.jump.color, 0.7, 0.35, 0.6); this.burst(L.pos.clone().setY(0.3), 1.5, GADGET_KINDS.jump.color); } break;
        case "beacon": L.root.position.y = L.pos.y + 0.02 + Math.sin(L.t * 4) * 0.02; break;
      }
      // Despliegue (0,3–0,6 s): solo visual, no toca colisión, daño, radio ni duración
      if (L.kind !== "orb" && L.dep < deployTime(L.kind)) {
        L.dep = Math.min(deployTime(L.kind), L.dep + dt);
        const st = deployScale(L.kind, L.dep);
        L.root.scale.set(st.sx, st.sy, st.sz);
        if (L.kind !== "beacon") L.root.position.y = L.pos.y + st.y;
        if (st.done && L.kind === "mine") this.pulse(L.root);
      }
      // Al acabar se desvanece (el escudo libera su colisión)
      if (done) {
        if (L.target?.hp === 0) { this.anime.explosion(L.pos.clone().setY(L.pos.y + 0.45), 0xff8a3a, 0.85, { rayos: true }); this.anime.humo(L.pos.clone().setY(L.pos.y + 0.4), 0.5, 4, 0x4a4e54, 0.8, 0.7); this.hooks.sound("boom"); }
        this.scene.remove(L.root); if (L.target) L.target.hp = 0; if (L.box) { const k = this.hooks.colliders.indexOf(L.box); if (k >= 0) this.hooks.colliders.splice(k, 1); }
        this.live.splice(i, 1);
      } else if (g.duration > 0 && g.duration - L.t < 1) L.root.visible = Math.floor(L.t * 10) % 2 === 0;
    }
    for (const [d, t] of this.marked) if (t <= this.time || !d.alive) this.marked.delete(d);
    // Fallo: cada afectado golpea al enemigo más cercano cada 0,8 s y se queda casi quieto
    for (const [d, left] of this.glitched) {
      if (!d.alive || left <= 0) { this.glitched.delete(d); continue; }
      const nl = left - dt; this.glitched.set(d, nl); d.slow(0.3, 0.15);
      if (Math.floor(nl / 0.8) !== Math.floor(left / 0.8)) { let o: Dummy | null = null, od = 6; for (const e of this.hooks.enemies()) if (e !== d && e.alive && !segmentBlocked(d.center, e.center)) { const dd = e.center.distanceTo(d.center); if (dd < od) { od = dd; o = e; } } if (o) { this.anime.rayo(d.center, o.center, GADGET_KINDS.glitch.color, { ancho: 0.04 }); this.hooks.onHit(o, o.center, 45, "electrico"); } }
    }
  }
  /** Quita todo (al cambiar de zona o de partida). */
  clear() { for (const id of this.timers) clearTimeout(id); this.timers.clear(); for (const L of this.live) { this.scene.remove(L.root); if (L.target) L.target.hp = 0; if (L.box) { const k = this.hooks.colliders.indexOf(L.box); if (k >= 0) this.hooks.colliders.splice(k, 1); } } this.live = []; for (const f of this.fx) this.scene.remove(f.m); this.fx = []; for (const s of this.staged) this.scene.remove(s.m); this.staged = []; for (const h of [...this.hachas, ...this.filos]) this.scene.remove(h.m); this.hachas = []; this.filos = []; this.marked.clear(); this.glitched.clear(); }
}
