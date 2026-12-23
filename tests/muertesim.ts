// Simulador de muertes en Node (no es un test): monta un enemigo con las piezas reales de su GLB y un arma en la mano
// junto a una pared, una cobertura o en campo abierto, lo mata con una zona y un arma, y mide sobre los VÉRTICES que se
// ven cuánto se mete en la pared y en el suelo, y cuánto se mueve cuando ya debería estar quieto.
import "./cortesdom";
import * as THREE from "three";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Dummy, KINDS, randomLook, type Element, type Zone } from "../src/game/dummies";
import { Physics } from "../src/game/physics";
import { PhysicsLayer } from "../src/game/physworld";
import { setBlockers } from "../src/game/projblock";
import { buildHumanoid } from "./glb1612";

export interface Case {
  kind: string; /** Rapier (true) o la caída animada */ phys: boolean;
  weapon?: string; element?: Element; zone?: Zone; dmg?: number; /** perdigones que entran en el mismo disparo */ pellets?: number;
  /** empujón de la explosión (como hacen las granadas tras matar) */ push?: number;
  /** rumbo del disparo (rad; 0 = hacia +Z, que es donde está la pared) y hacia dónde mira el enemigo */ shot: number; face: number;
  /** pared: grosor y alto (m) y separación de los pies; sin ella, campo abierto */ wall?: { t: number; h: number; d: number };
  melee?: boolean; hz?: number; sec?: number; limbLow?: boolean; side?: number;
}
export interface Result {
  /** cm que asoma dentro de la pared: vivo, lo peor durante la caída y ya tendido (cuerpo; aparte, el arma) */
  alive: number; peak: number; rest: number; gun: number;
  /** cm bajo el suelo: lo peor pasado 1 s, y tendido */ floorPeak: number; floor: number;
  /** cm/s y grados/s del punto que más se mueve, de 2,5 a 4 s */ creep: number; spin: number; /** temblor: cm/s que se recorren sin ir a ninguna parte (camino menos avance), de 2,5 a 4 s */ jitter: number;
  /** s hasta que nada se mueve a más de 2 cm/s */ quiet: number;
  /** altura de la cabeza y de la cadera al final (m) y desplazamiento del cuerpo (m) */ head: number; hip: number; moved: number;
  /** ángulo (grados) del cuerpo tendido respecto al rumbo del disparo: 0 = cae a favor, 180 = hacia quien dispara */ fall: number;
  /** segundos hasta que la cabeza baja de 60 cm */ down: number; asleep: boolean; d: Dummy; layer: PhysicsLayer | null; /** pieza que más se mete */ who: { p: number; pn: string; f: number; fn: string }; /** sigue en pie, apoyado */ stand: boolean;
}
// (en el código de antes no existe: el simulador vale para medir los dos)
const mod = import.meta.glob("../src/game/deathstyle.ts", { eager: true }) as Record<string, { hitClass?: (o: { weapon?: string; element?: Element; melee?: boolean }) => string }>;
const hitClass = Object.values(mod)[0]?.hitClass;
const soft = Object.values(import.meta.glob("../src/game/softfall.ts", { eager: true }) as Record<string, { SoftFall?: { rapier: boolean } }>)[0];
const V0 = new THREE.Vector3(), cam = new THREE.PerspectiveCamera();
export async function setup(kind: string, scene: THREE.Scene) {
  const m = buildHumanoid(HUMANOID_FOR_KIND[kind]); humanoidBasePose(m.root, m.rig); m.root.updateMatrixWorld(true);
  for (const n of ["izq", "der"]) { const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!; if (sh.parent !== th) th.attach(sh); }
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  // (arma de mentira con el tamaño de un fusil; 0,3 m la pistola)
  const len = KINDS[kind].gun === "pistol" || KINDS[kind].melee === "pistol" ? 0.3 : 0.8, g = new THREE.Group();
  const gun = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.06), new THREE.MeshStandardMaterial()); gun.position.set(len * 0.25, 0.03, 0); g.add(gun); gun.name = "arma";
  Dummy.weaponProvider = () => Promise.resolve({ group: g, grip: new THREE.Vector3(0, 0, 0), muzzle: new THREE.Vector3(len * 0.75, 0.03, 0), support: new THREE.Vector3(len * 0.35, 0, 0), short: len < 0.5 });
  const d = new Dummy({ ...KINDS[kind] }, `m-${kind}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  scene.add(d.group); d.needsLos = false; d.seesPlayer = true;
  return { d, rig: m.rig, gun };
}
/** Vértices (uno de cada tres) de las mallas visibles del cuerpo y del arma, en el mundo. */
function verts(meshes: THREE.Mesh[], out: (v: THREE.Vector3, m: THREE.Mesh) => void) {
  const v = new THREE.Vector3();
  for (const m of meshes) {
    let vis = true; for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible) { vis = false; break; }
    if (!vis) continue; m.updateWorldMatrix(true, false);
    const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i += 3) out(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld), m);
  }
}
export async function simulate(c: Case): Promise<Result> {
  const scene = new THREE.Scene(), shoot: THREE.Object3D[] = [], boxes: THREE.Box3[] = [];
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40)); floor.rotation.x = -Math.PI / 2; scene.add(floor); shoot.push(floor); floor.updateMatrixWorld(true);
  if (c.wall) { const w = new THREE.Mesh(new THREE.BoxGeometry(12, c.wall.h, c.wall.t)); w.position.set(0, c.wall.h / 2, c.wall.t / 2); scene.add(w); w.updateMatrixWorld(true); shoot.push(w); boxes.push(new THREE.Box3().setFromObject(w)); }
  setBlockers(boxes);
  const { d, rig, gun } = await setup(c.kind, scene), sc = KINDS[c.kind].scale ?? 1;
  d.group.position.set(0, 0, c.wall ? -Math.max(0.32 * sc, c.wall.d) : 0); d.group.rotation.y = c.face;
  let layer: PhysicsLayer | null = null; if (soft?.SoftFall) soft.SoftFall.rapier = false;
  if (c.phys) { layer = new PhysicsLayer(scene, shoot, cam); await Physics.load(); await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); }
  const dt = 1 / (c.hz ?? 60), body: THREE.Mesh[] = []; d.body.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m !== gun) body.push(m); });
  // Vivo y encarando a un blanco lejano medio segundo: la postura con la que muere en el juego
  const foe = new THREE.Vector3(Math.sin(c.face) * 20, 0, Math.cos(c.face) * 20).add(d.group.position); d.chase = { target: () => foe, speed: 0, range: 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const p0 = d.group.position.clone();
  for (let i = 0; i < 40; i++) { d.group.position.copy(p0); d.group.rotation.y = c.face; d.update(1 / 60, cam, 800, 600); layer?.update(1 / 60, [d]); }
  const who = { p: 0, pn: '', f: 0, fn: '' }, top = c.wall?.h ?? 0, measure = () => {
    let pen = 0, pg = 0, low = 9;
    // (una pared entera no se puede pasar: cuenta todo lo que asome más allá; una cobertura baja sí se salta por encima)
    const thick = c.wall && top < 2 ? c.wall.t : 99, into = (v: THREE.Vector3) => (c.wall && v.y < top && Math.abs(v.x) < 6 && v.z > 0 && v.z < thick ? Math.min(v.z, thick - v.z, top - v.y) : 0);
    verts(body, (v, m) => { const k = into(v); if (k > pen) { pen = k; if (k * 100 > who.p) { who.p = k * 100; who.pn = m.parent!.name; } } if (v.y < low) { low = v.y; if (-v.y * 100 > who.f) { who.f = -v.y * 100; who.fn = m.parent!.name; } } }); verts([gun], (v) => { pg = Math.max(pg, into(v)); low = Math.min(low, v.y); });
    return { pen: pen * 100, pg: pg * 100, low: Math.max(0, -low) * 100 };
  };
  const alive = measure().pen;
  const node = (n: string) => rig.get(n)!.getWorldPosition(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(c.shot), 0, Math.cos(c.shot));
  const zone = c.zone ?? "body", s = c.side ?? 1, at = zone === "head" ? node("mov_cabeza") : zone === "limb" ? node(c.limbLow ? (s > 0 ? "mov_espinilla_der" : "mov_espinilla_izq") : s > 0 ? "mov_antebrazo_der" : "mov_antebrazo_izq") : d.center;
  const from0 = node("mov_cabeza"), hip0 = node("mov_torso").y, n = c.pellets ?? 1, dmg = c.dmg ?? 60;
  const React = d.react.bind(d) as unknown as (z: Zone, p: THREE.Vector3, v: THREE.Vector3, k: number, cr: boolean, fx: boolean, w?: string) => void;
  for (let i = 0; i < n; i++) { d.damage(i ? 1 : 1e9, c.element ?? null, false, at); React(zone, at, dir, dmg, zone === "head", false, hitClass ? hitClass({ weapon: c.weapon, element: c.element, melee: c.melee }) : undefined); }
  if (c.push) d.push(dir, c.push);
  const sec = c.sec ?? 4.1, pts = ["mov_torso", "mov_cabeza", "mov_antebrazo_izq", "mov_antebrazo_der", "mov_espinilla_izq", "mov_espinilla_der"].map((k) => rig.get(k)!);
  let prev: { p: THREE.Vector3; q: THREE.Vector3 }[] | null = null, peak = 0, rest = 0, pgun = 0, fp = 0, fl = 0, creep = 0, spin = 0, quiet = 0, down = 9; const path = pts.map(() => 0), start: THREE.Vector3[] = [];
  for (let i = 0; i * dt < sec; i++) {
    const t = (i + 1) * dt; d.update(dt, cam, 800, 600); layer?.update(dt, [d]);
    const now = pts.map((o) => ({ p: o.localToWorld(new THREE.Vector3(0, 0.15, 0.05)), q: new THREE.Vector3(0, 1, 0).transformDirection(o.matrixWorld) }));
    if (prev) for (let k = 0; k < pts.length; k++) {
      const v = now[k].p.distanceTo(prev[k].p) / dt * 100, w = now[k].q.angleTo(prev[k].q) / dt * 57.3;
      if (v > 2) quiet = t; if (t > 2.5) { start[k] ??= prev[k].p; path[k] += v * dt; creep = Math.max(creep, v); spin = Math.max(spin, w); }
    }
    prev = now; if (down > 8 && now[1].p.y < 0.6 * sc) down = t;
    if (i % 4 === 0) { const m = measure(); if (t > 0.25) { peak = Math.max(peak, m.pen); pgun = Math.max(pgun, m.pg); } if (t > 1) fp = Math.max(fp, m.low); if (t > 2.5) { rest = Math.max(rest, m.pen); fl = Math.max(fl, m.low); } }
  }
  const jitter = Math.max(0, ...start.map((a, k) => (path[k] - a.distanceTo(prev![k].p) * 100) / (sec - 2.5)));
  const up0 = V0.set(0, 1, 0).transformDirection(rig.get("mov_torso")!.matrixWorld).y, h = node("mov_cabeza"), hip = node("mov_torso"), v = h.clone().sub(hip).setY(0);
  const fall = Math.abs(Math.atan2(v.x * dir.z - v.z * dir.x, v.x * dir.x + v.z * dir.z)) * 57.3;
  const ragged = (layer as unknown as { rags: Map<Dummy, { bodies: { isSleeping(): boolean }[] }> } | null)?.rags.get(d);
  return { alive, peak, rest, gun: pgun, floorPeak: fp, floor: fl, creep, spin, jitter, quiet, head: h.y, hip: hip.y, moved: Math.hypot(hip.x - p0.x, hip.z - p0.z), fall, down, asleep: ragged ? ragged.bodies.every((b) => b.isSleeping()) : true, d, layer: ((void from0), layer), who, stand: up0 > 0.6 && hip.y > 0.62 * hip0 };
}
