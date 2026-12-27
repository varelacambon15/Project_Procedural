// «Cepo láser» (27/12, pedido del usuario): al caer salta, se queda flotando y tiende doce haces hasta lo que tenga
// alrededor. Quien corta uno (o quien la alcanza con una explosión) la dispara: se lanza hacia ahí y estalla.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import type { GrenadeSpec } from "./grenades";
import { segmentBlocked } from "./projblock";

export const SNARE = { haces: 12, alto: 1.35, subida: 0.42, tendido: 0.22, vida: 22, alcance: 9, embestida: 0.2, holgura: 0.12 };
export interface P3 { x: number; y: number; z: number }

/** Direcciones de los doce haces: ocho bajas (cortan el paso entre tobillo y cintura) y cuatro altas, con giro propio. */
export function direcciones(giro: number, rnd: () => number = Math.random): P3[] {
  return Array.from({ length: SNARE.haces }, (_, i) => {
    const alta = i % 3 === 2, a = giro + (i / SNARE.haces) * Math.PI * 2 + (rnd() - 0.5) * 0.3, e = alta ? 0.35 + rnd() * 0.5 : -(0.16 + rnd() * 0.22);
    return { x: Math.cos(a) * Math.cos(e), y: Math.sin(e), z: Math.sin(a) * Math.cos(e) };
  });
}

/** Distancia mínima entre el segmento `a`-`b` (un haz) y el eje vertical de un cuerpo, de `y0` a `y1` en (x, z). */
export function distHaz(a: P3, b: P3, x: number, z: number, y0: number, y1: number): number {
  let m = Infinity;
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, l2 = dx * dx + dz * dz;
  const prueba = (t: number) => { const px = a.x + dx * t, py = a.y + dy * t, pz = a.z + dz * t; m = Math.min(m, Math.hypot(px - x, py - Math.min(y1, Math.max(y0, py)), pz - z)); };
  const t0 = l2 > 1e-9 ? Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0; prueba(t0);
  // (el punto más cercano en planta puede pasar por encima de la cabeza: se prueba también donde el haz cruza cada altura)
  if (Math.abs(dy) > 1e-6) for (const y of [y0, y1]) { const t = (y - a.y) / dy; if (t > 0 && t < 1) prueba(t); }
  return m;
}

interface Cepo {
  g: GrenadeSpec; mesh: THREE.Object3D; de: THREE.Vector3; at: THREE.Vector3; t: number; estado: "sube" | "tiende" | "vigila" | "embiste";
  puntas: THREE.Vector3[]; haz: THREE.InstancedMesh | null; halo: THREE.InstancedMesh | null; clavos: THREE.InstancedMesh | null; a: THREE.Vector3; b: THREE.Vector3;
}
export interface SnareHooks {
  dummies(): Dummy[];
  /** Estalla en `at`. */ boom(g: GrenadeSpec, at: THREE.Vector3): void;
  suena(que: "salta" | "tiende" | "salto", at: THREE.Vector3): void;
}

const tubo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), punta = new THREE.OctahedronGeometry(0.03);
const COL = new THREE.Color(0xff3a1c);
const Y = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c0 = new THREE.Vector3();

export class Snares {
  private lista: Cepo[] = [];
  constructor(private scene: THREE.Scene, private hooks: SnareHooks) {}
  get activos() { return this.lista.length; }

  /** La granada ya parada en `de`: empieza a subir. Se queda con el modelo que volaba. */
  arma(g: GrenadeSpec, mesh: THREE.Object3D, de: THREE.Vector3) {
    const arriba = de.clone().setY(de.y + SNARE.alto), techo = segmentBlocked(de.clone().setY(de.y + 0.1), arriba);
    if (techo) arriba.y = Math.max(de.y + 0.25, techo.y - 0.25);
    mesh.rotation.set(0, mesh.rotation.y, 0);
    this.lista.push({ g, mesh, de: de.clone(), at: arriba, t: 0, estado: "sube", puntas: [], haz: null, halo: null, clavos: null, a: new THREE.Vector3(), b: new THREE.Vector3() });
    this.hooks.suena("salta", de);
  }

  private tiende(c: Cepo) {
    const o = c.mesh.position.clone(), alc = SNARE.alcance * Math.min(1.35, c.g.radius / 5);
    for (const d of direcciones(Math.random() * 6.28)) {
      // Busca dónde clavarse; si en esa dirección no hay nada cerca, el haz se inclina hacia el suelo (o se queda corto si apuntaba arriba)
      const lejos = o.clone().addScaledVector(v.set(d.x, d.y, d.z), alc);
      let p: THREE.Vector3 | null = segmentBlocked(o, lejos)?.clone() ?? null;
      if (!p && d.y > 0) { lejos.copy(o).addScaledVector(v.set(d.x, -0.3 - d.y * 0.4, d.z).normalize(), alc); p = segmentBlocked(o, lejos)?.clone() ?? null; }
      if (!p) p = lejos.y < 0 ? o.clone().lerp(lejos, o.y / (o.y - lejos.y)) : lejos;
      if (p.y < 0) p = o.clone().lerp(p, o.y / (o.y - p.y));
      c.puntas.push(p);
    }
    const capa = (geo: THREE.BufferGeometry, color: THREE.Color, op: number) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), SNARE.haces);
      m.frustumCulled = false; this.scene.add(m); return m;
    };
    c.haz = capa(tubo, COL.clone().lerp(new THREE.Color(0xffffff), 0.45), 0.95); c.halo = capa(tubo, COL, 0.16); c.clavos = capa(punta, COL.clone().lerp(new THREE.Color(0xffffff), 0.3), 1);
    this.hooks.suena("tiende", o);
  }

  /** Dibuja los haces hasta la fracción `k` de su largo. */
  private pinta(c: Cepo, k: number, brillo: number) {
    const o = c.mesh.position;
    c.puntas.forEach((p, i) => {
      v.copy(p).sub(o); const l = v.length() * k; q.setFromUnitVectors(Y, v.normalize()); c0.copy(o).addScaledVector(v, l / 2);
      c.haz!.setMatrixAt(i, m4.compose(c0, q, s.set(0.0055, l, 0.0055))); c.halo!.setMatrixAt(i, m4.compose(c0, q, s.set(0.026, l, 0.026)));
      c.clavos!.setMatrixAt(i, m4.compose(c0.copy(o).addScaledVector(v, l), q, s.setScalar(1)));
    });
    for (const m of [c.haz!, c.halo!, c.clavos!]) m.instanceMatrix.needsUpdate = true;
    (c.halo!.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.16 * brillo;
  }

  update(dt: number) {
    for (const c of [...this.lista]) {
      c.t += dt;
      if (c.estado === "sube") {
        const k = Math.min(1, c.t / SNARE.subida), e = 1 - (1 - k) ** 3; // (salta de golpe y frena arriba)
        c.mesh.position.lerpVectors(c.de, c.at, e); c.mesh.rotation.y += dt * 22 * (1 - k * 0.85);
        if (k >= 1) { c.estado = "tiende"; c.t = 0; this.tiende(c); }
        continue;
      }
      if (c.estado === "embiste") {
        const k = Math.min(1, c.t / SNARE.embestida); c.mesh.position.lerpVectors(c.a, c.b, k * k); c.mesh.rotation.x += dt * 30;
        if (c.haz) this.pinta(c, 1 - k, 1);
        if (k >= 1) { const at = c.mesh.position.clone(); this.quita(c); this.hooks.boom(c.g, at); }
        continue;
      }
      if (c.estado === "vigila") { c.mesh.position.y = c.at.y + Math.sin(c.t * 2.1) * 0.02; c.mesh.rotation.y += dt * 0.8; }
      this.pinta(c, c.estado === "tiende" ? Math.min(1, c.t / SNARE.tendido) : 1, 0.5 + 0.5 * Math.sin(c.t * 5));
      if (c.estado === "tiende") { if (c.t >= SNARE.tendido) { c.estado = "vigila"; c.t = 0; } continue; }
      if (c.t > SNARE.vida) { const at = c.mesh.position.clone(); this.quita(c); this.hooks.boom(c.g, at); continue; }
      for (const d of this.hooks.dummies()) {
        if (!d.alive) continue;
        const e = d.kind.scale ?? 1, p = d.group.position, medio = d.center, r = 0.3 * e + SNARE.holgura, y0 = Math.min(p.y, medio.y - 0.4 * e), y1 = medio.y + 0.75 * e;
        if (Math.hypot(p.x - c.mesh.position.x, p.z - c.mesh.position.z) > SNARE.alcance * 1.5) continue;
        if (!c.puntas.some((h) => distHaz(c.mesh.position, h, p.x, p.z, y0, y1) < r)) continue;
        this.salta(c, medio); break;
      }
    }
  }

  private salta(c: Cepo, hacia: THREE.Vector3) {
    c.a.copy(c.mesh.position); const lejos = hacia.clone(), choque = segmentBlocked(c.a, lejos);
    c.b.copy(choque ?? lejos).lerp(c.a, 0.12); c.estado = "embiste"; c.t = 0; this.hooks.suena("salto", c.a);
  }

  /** Una explosión a `at` de `r` metros: los cepos que alcance saltan hacia ella. */
  golpe(at: THREE.Vector3, r: number) { for (const c of this.lista) if ((c.estado === "vigila" || c.estado === "tiende") && c.mesh.position.distanceTo(at) < r) this.salta(c, at.clone().setY(Math.max(at.y, 0.3))); }

  private quita(c: Cepo) {
    this.scene.remove(c.mesh); for (const m of [c.haz, c.halo, c.clavos]) if (m) { this.scene.remove(m); (m.material as THREE.Material).dispose(); m.dispose(); }
    this.lista = this.lista.filter((x) => x !== c);
  }
  clear() { for (const c of [...this.lista]) this.quita(c); }
}
