// Armas en el suelo: salen del cofre, de los enemigos o se sueltan desde el inventario. Caen con peso, quedan tumbadas
// con su marca de rareza (lootdrop.ts) y se recogen mirándolas y pulsando el botón de interactuar.
import { settings } from "./settings";
import * as THREE from "three";
import { ligeraAsync } from "../weapons/ligera";
import type { WeaponAssembler } from "../weapons/assembler";
import type { Item } from "./inventory";
import { LootMark, layable, newFall, stepFall, type Fall } from "./lootdrop";

export interface Pickup {
  item: Item; root: THREE.Group; model: THREE.Group | null; fall: Fall; t: number;
  /** Marca de rareza (disco y haz), postura y cuerpo que gira al caer. */
  mark: LootMark; body: ReturnType<typeof layable> | null; rot: THREE.Quaternion; yaw: number; landed: boolean;
  /** Efecto de simulación: se compila de abajo arriba al aparecer y se desintegra al caducar. */
  clip: THREE.Plane; scan: THREE.Mesh; compileT: number; age: number; expires: number | null; dissolveT: number;
  /** Partículas que suben por el haz (más cuanto más rara); null en blancas y verdes. */
  motes: THREE.Points | null;
}
const MOTES = [0, 0, 0, 6, 12];
/** Segundos de «compilarse» al aparecer: corto, para que la caída se vea. */ const COMPILE = 0.3;
export interface SpawnOptions { compile?: boolean; expires?: number | null }

const scanGeo = new THREE.RingGeometry(0.3, 0.36, 32), REST = new THREE.Quaternion();

export class Pickups {
  readonly list: Pickup[] = [];
  /** Compila los shaders de un objeto en segundo plano antes de mostrarlo (sin tirón). Lo pone main.ts. */
  prewarm: ((o: THREE.Object3D) => Promise<unknown>) | null = null;
  /** Golpe contra el suelo (fuerza en m/s): el sonido lo pone main.ts. */
  onLand: ((at: THREE.Vector3, force: number) => void) | null = null;
  constructor(private scene: THREE.Scene, private asm: WeaponAssembler, private colliders: THREE.Box3[]) {}

  /** Suelta un arma en `pos`, con un impulso opcional (p. ej. al salir del cofre). */
  spawn(item: Item, pos: THREE.Vector3, vel = new THREE.Vector3(), opts: SpawnOptions = {}): Pickup {
    const root = new THREE.Group(); root.position.copy(pos);
    const color = new THREE.Color(item.spec.rarity.color), mark = new LootMark(item.spec.rarity.id, item.spec.rarity.color), lvl = mark.level;
    // Sin luz propia: añadir o quitar una luz cambia el número de luces y obliga a recompilar todos los shaders
    // (congelaba el juego unos segundos cada vez que caía un arma). El haz y el disco ya marcan la rareza.
    const scan = new THREE.Mesh(scanGeo, new THREE.MeshBasicMaterial({ color: 0x9fe8ee, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    scan.rotation.x = -Math.PI / 2; root.add(scan);
    let motes: THREE.Points | null = null;
    if (MOTES[lvl]) {
      const pos = new Float32Array(MOTES[lvl] * 3);
      for (let i = 0; i < MOTES[lvl]; i++) { const a = Math.random() * Math.PI * 2, r = 0.05 + Math.random() * 0.12; pos.set([Math.cos(a) * r, Math.random() * 1.6, Math.sin(a) * r], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      motes = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.028, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
      root.add(motes); motes.visible = false;
    }
    this.scene.add(root, mark.group);
    const p: Pickup = { motes, item, root, model: null, mark, body: null, rot: new THREE.Quaternion(), yaw: Math.random() * Math.PI * 2, landed: false, fall: newFall(vel), t: Math.random() * 6, clip: new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6), scan, compileT: opts.compile ? 0 : -1, age: 0, expires: opts.expires ?? null, dissolveT: -1 };
    this.list.push(p);
    // (24/12) Una sola malla de 9.000 triángulos: de 11-85 llamadas de dibujo por arma en el suelo a 1, y a metro y medio no se distingue
    this.asm.assemble(item.spec, { ao: "no" }).then((b) => ligeraAsync(b.group, 9000)).then((group) => {
      if (!this.list.includes(p)) { group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); return; }
      const built = { group };
      // Materiales propios con plano de recorte (para compilar y desintegrar solo esta arma)
      const cache = new Map<THREE.Material, THREE.Material>();
      built.group.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true;
        const conv = (src: THREE.Material) => { if (!cache.has(src)) { const c = src.clone(); c.clippingPlanes = [p.clip]; cache.set(src, c); } return cache.get(src)!; };
        m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
      });
      const show = () => { if (this.list.includes(p)) { p.model = built.group; p.body = layable(built.group, p.yaw); root.add(p.body.pivot); this.pose(p); } };
      if (this.prewarm) this.prewarm(built.group).then(show, show); else show();
    }).catch(() => undefined);
    return p;
  }

  private pose(p: Pickup) { if (p.body) { p.body.pivot.quaternion.copy(p.rot); p.body.pivot.position.y = p.body.lift; } }

  remove(p: Pickup) {
    const i = this.list.indexOf(p); if (i < 0) return;
    this.list.splice(i, 1); this.scene.remove(p.root); p.mark.dispose();
    // Libera lo propio de esta arma (materiales clonados con su plano de recorte, partículas)
    p.root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh && !(o as THREE.Points).isPoints) return;
      if (o === p.motes) p.motes.geometry.dispose();
      if (o.name === "arma_ligera") m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const x of mats) if (x.clippingPlanes?.includes(p.clip) || o === p.motes || o === p.scan) x.dispose();
    });
  }

  update(dt: number, eye: THREE.Vector3 | null = null) {
    for (const p of [...this.list]) {
      p.t += dt; p.age += dt;
      // Compilar (0,3 s) y desintegrar (0,8 s) con línea de escaneo
      const y0 = p.root.position.y - 0.35, H = 0.8;
      const sm = p.scan.material as THREE.MeshBasicMaterial;
      if (p.expires != null && p.age > p.expires && p.dissolveT < 0) p.dissolveT = 0;
      if (p.dissolveT >= 0) {
        p.dissolveT += dt; const h = H * Math.max(0, 1 - p.dissolveT / 0.8);
        p.clip.constant = y0 + h; p.scan.position.y = y0 - p.root.position.y + h; sm.opacity = 0.9;
        if (p.dissolveT > 0.8) { this.remove(p); continue; }
      } else if (p.compileT >= 0 && p.model) {
        p.compileT += dt; const h = H * Math.min(1, p.compileT / COMPILE);
        p.clip.constant = y0 + h; p.scan.position.y = y0 - p.root.position.y + h; sm.opacity = 0.9;
        if (p.compileT >= COMPILE) { p.compileT = -1; p.clip.constant = 1e6; sm.opacity = 0; }
      } else if (p.compileT >= 0) p.clip.constant = -1e6; // aún cargando: oculta
      else { p.clip.constant = 1e6; sm.opacity = 0; }
      if (!p.fall.resting || p.fall.settle >= 0) {
        const hit = stepFall(p.fall, p.root.position, p.rot, p.body?.rest ?? REST, dt, this.colliders);
        if (hit) { if (!p.landed) this.onLand?.(p.root.position, hit); p.landed = true; if (p.motes) p.motes.visible = true; }
        this.pose(p);
      } else if (p.body && p.rot.angleTo(p.body.rest) > 0.01) { p.rot.copy(p.body.rest); this.pose(p); } // (el modelo llegó con la pieza ya en el suelo)
      p.mark.group.position.copy(p.root.position); p.mark.update(dt, p.landed && p.dissolveT < 0, eye);
      if (p.motes) {
        const a = p.motes.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (0.5 + (i % 3) * 0.2); if (y > 1.6) y = 0; a.setY(i, y); }
        a.needsUpdate = true;
      }
      // Aviso antes de caducar: en los últimos 10 s el haz y el anillo parpadean, cada vez más rápido
      if (p.expires != null && p.dissolveT < 0) {
        const left = p.expires - p.age;
        // (con «Reducir destellos», un pulso lento y siempre igual: medio por segundo)
        p.root.visible = p.mark.group.visible = left > 10 || Math.sin(p.t * (settings.reduceFlash ? 3 : 6 + (10 - left) * 1.6)) > -0.6;
      }
    }
  }

  /** El arma a la que apunta el jugador (o la más cercana delante), a menos de 2,5 m. */
  target(eye: THREE.Vector3, dir: THREE.Vector3): Pickup | null {
    let best: Pickup | null = null, bestScore = Infinity;
    for (const p of this.list) {
      const c = p.root.position.clone().add(new THREE.Vector3(0, 0.15, 0));
      const to = c.sub(eye); const d = to.length();
      if (d > 2.75) continue;
      const ang = dir.angleTo(to.normalize());
      if (ang > 0.75) continue;
      const score = ang * 2 + d * 0.3;
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best;
  }
}
