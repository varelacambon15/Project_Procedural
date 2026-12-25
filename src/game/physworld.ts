// Capa de física del juego (tarea 1, prototipo). Solo existe si la física está activa (`settings.physics`; sin fijar,
// encendida): carga Rapier en segundo plano, convierte en ragdoll a los humanoides que mueren,
// empuja con las explosiones y pone (en modo desarrollador) unos objetos sueltos de prueba en el campo de tiro. Desactivada no se crea y el
// juego no descarga Rapier.
import * as THREE from "three";
import { Physics, type Body } from "./physics";
import { Ragdoll, type Solid } from "./ragdoll";
import type { Dummy } from "./dummies";
import { SoftFall } from "./softfall";
import { blockers } from "./projblock";

export const physicsEnabled = (s: { physics?: boolean }) => s.physics ?? true;

/**
 * Tiempo que avanza la física de los cuerpos (E09): en la parada del tiempo (`timeScale` 0) los ragdolls se quedan
 * donde estaban, con la pose de su muerte, y caen al reanudarse el tiempo. Antes la física seguía con el tiempo real
 * mientras los vivos se congelaban: un muerto durante la parada se desplomaba delante del jugador.
 */
export const bodyDt = (dt: number, timeScale: number) => dt * Math.max(0, timeScale);

/** Tiempo por fotograma para crear ragdolls (ms; al menos uno siempre). */
const CREATE_MS = 4;

/** Las paredes resbalan más que el suelo: un muerto apoyado en una se escurre hasta sentarse, no se queda de pie. */
const WALL_FRICTION = 0.3;

interface Prop { mesh: THREE.Mesh; body: Body }
/** Caja estáticas registrada de la escena (para que los ragdolls no atraviesen suelo, plataformas ni coberturas). */
interface StaticRec extends Solid { body: Body }

/** Radio de daño de siempre de `Gun.explode` y lo que empuja la física con él. */
const RADIO_BASE = 2.2, EMPUJE_BASE = 5;
/**
 * Envuelve la explosión de las armas para que además empuje los cuerpos sueltos. Pasa todos los argumentos tal cual:
 * antes se perdía el último, el radio, y con la física activada toda explosión de arma hacía daño a 2,2 m.
 */
export function conEmpuje<A extends unknown[]>(explode: (at: THREE.Vector3, ...a: A) => void, empuja: (at: THREE.Vector3, radio: number) => void): (at: THREE.Vector3, ...a: A) => void {
  return (at, ...a) => { const r = typeof a[5] === "number" ? a[5] : RADIO_BASE; empuja(at, Math.max(EMPUJE_BASE, r * 1.3)); explode(at, ...a); };
}

/**
 * Malla que junta piezas sueltas de media sala (moldes de impacto, muros fundidos): su caja envolvente no es un sólido, y
 * tomarla por uno dejaba a los muertos y a las piezas arrancadas dentro de un bloque macizo, temblando o flotando. Esas
 * salas ya dan sus cajas de choque por `blockers()`.
 */
export const fundida = (m: THREE.Mesh, s: THREE.Vector3) => m.geometry.type === "BufferGeometry" && s.x > 4 && s.z > 4 && s.y > 0.7;

export class PhysicsLayer {
  ph: Physics | null = null;
  private rags = new Map<Dummy, Ragdoll>();
  private props: Prop[] = [];
  private skipped = new WeakSet<Dummy>();
  private maxRags = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches ? 6 : 24;
  private statics = new Map<THREE.Object3D | THREE.Box3, StaticRec>();
  /** Mallas descartadas (pequeñas, sin geometría o de enemigos): no se vuelven a medir cada medio segundo. Con ~2.000
   *  mallas en una incursión, medirlas otra vez costaba ~2 ms dos veces por segundo. */
  private rejected = new WeakSet<THREE.Object3D>();
  private syncT = 0;
  /** Medidas para el informe: ms por paso, cuerpos y ragdolls activos. */
  readonly stats = { stepMs: 0, bodies: 0, ragdolls: 0, loadMs: 0 };
  constructor(private scene: THREE.Scene, private shootables: THREE.Object3D[], private camera: THREE.Camera, props = false) {
    void Physics.load().then((R) => {
      this.ph = new Physics(R); this.ph.addGround(0); this.stats.loadMs = Physics.loadMs;
      this.ph.warm(); // (el primer ragdoll costaba ~14 ms más que los siguientes: tirón en la primera muerte)
      this.warmRagdoll(); SoftFall.rapier = true;
      if (props) this.spawnProps();
      this.syncStatics();
    }).catch((e) => console.warn("Rapier no ha cargado", e)); // (sin física: las muertes de siempre)
  }

  /**
   * Precalentado del código de `Ragdoll` (06/12): tras `Physics.warm`, la primera muerte aún costaba ~6 ms más que las
   * siguientes por compilar en caliente su JS (cajas de las piezas, articulaciones, límites y sincronía). Se monta un
   * muñeco de cajas lejos de todo, se dan unos pasos con las mismas llamadas que en `update` y se deshace en el acto
   * (antes de dibujar ningún fotograma).
   */
  private warmRagdoll() {
    const ph = this.ph!;
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshBasicMaterial();
    const box = (x: number, y: number, sx: number, sy: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, 0); m.scale.set(sx, sy, 0.2); return m; };
    const limb = (x: number, y: number, len: number) => {
      const top = new THREE.Group(); top.position.set(x, y, 0); top.add(box(0, -len / 2, 0.1, len));
      const low = new THREE.Group(); low.position.set(0, -len, 0); low.add(box(0, -len / 2, 0.09, len)); top.add(low);
      return [top, low] as [THREE.Object3D, THREE.Object3D];
    };
    const body = new THREE.Group(); body.position.set(-9000, 500, -9000);
    body.add(box(0, 1.3, 0.4, 0.6));
    const head = box(0, 1.8, 0.22, 0.24); body.add(head);
    const arms = [limb(-0.28, 1.55, 0.3), limb(0.28, 1.55, 0.3)], legs = [limb(-0.12, 0.95, 0.45), limb(0.12, 0.95, 0.45)];
    for (const [t] of [...arms, ...legs]) body.add(t);
    try {
      const r = new Ragdoll(ph, this.scene, { body, head: [head], arms, legs, isSevered: () => false }, new THREE.Vector3(2, 0.1, 0), null, (x, z, maxY) => this.groundAt(x, z, maxY));
      for (let i = 0; i < 3; i++) { r.hold(false); r.guard(); r.limitCones(); r.settle(); ph.world.step(); r.sync(1 / 60); }
      r.torso(); r.dispose();
    } catch (e) { console.warn("precalentado del ragdoll", e); }
    geo.dispose(); mat.dispose();
  }

  /** 6 cajas y 3 barriles junto al campo de tiro: reaccionan a las balas y a las explosiones. */
  private spawnProps() {
    const ph = this.ph!;
    const crate = new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.85 });
    const barrel = new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: 0.45, metalness: 0.55 });
    const add = (mesh: THREE.Mesh, body: Body) => {
      mesh.userData.physicsProp = true; // (no generar una caja estática para su propio cuerpo dinámico)
      mesh.castShadow = mesh.receiveShadow = true; this.scene.add(mesh); this.shootables.push(mesh);
      // (los disparos los empujan: impulso en el punto, en la dirección de la vista)
      mesh.userData.onShot = (p: THREE.Vector3) => {
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));
        const m = body.mass(), k = Math.min(12, 2.5 * m); // (un balazo: ~2,5 m/s en una caja, menos en lo pesado)
        ph.applyImpulse(body, { x: dir.x * k, y: dir.y * k + 0.15 * k, z: dir.z * k }, { x: p.x, y: p.y, z: p.z });
      };
      this.props.push({ mesh, body });
    };
    for (let i = 0; i < 6; i++) {
      const s = i < 3 ? 0.5 : 0.36, x = 2.4 + (i % 3) * 0.7, y = s / 2 + (i < 3 ? 0 : 0.52), z = 11.5;
      add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crate), ph.box({ x, y, z }, { x: s / 2, y: s / 2, z: s / 2 }, 60)); // (caja vacía de madera, ~60 kg/m³)
    }
    for (let i = 0; i < 3; i++) {
      const x = -2.6 - i * 0.75, z = 11.8;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 16), barrel), ph.cylinder({ x, y: 0.45, z }, 0.45, 0.28, 150)); // (barril metálico casi vacío)
    }
  }

  /**
   * Sólidos del nivel. Primero, las cajas con las que choca el jugador (`blockers()`: TODAS las paredes, también las de
   * menos de medio metro); luego, los suelos y plataformas de la escena y las coberturas que no tengan caja propia. Antes
   * solo valían las mallas de más de 0,5 m de ancho y de fondo: los muertos caían a través de las paredes finas. Se revisa
   * cada medio segundo para dar de alta lo que aparezca (salas de incursión, puertas) y de baja lo que se retire.
   */
  private syncStatics() {
    const ph = this.ph; if (!ph) return;
    const level = blockers(), boxes = new Set(level);
    for (const b of boxes) {
      const r = this.statics.get(b);
      if (r) {
        if (r.x0 === b.min.x && r.x1 === b.max.x && r.z0 === b.min.z && r.z1 === b.max.z && r.top === b.max.y && r.y0 === b.min.y) continue;
        ph.remove(r.body); this.statics.delete(b); // (se ha movido: puertas y barreras)
      }
      const x = b.max.x - b.min.x, y = b.max.y - b.min.y, z = b.max.z - b.min.z;
      if (!(x > 0 && y > 0 && z > 0 && x < 1e4 && y < 1e4 && z < 1e4)) continue;
      const body = ph.addStaticBox({ x: b.min.x + x / 2, y: b.min.y + y / 2, z: b.min.z + z / 2 }, { x: x / 2, y: y / 2, z: z / 2 }, undefined, y > 0.6 ? WALL_FRICTION : 0.9);
      this.statics.set(b, { body, x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, y0: b.min.y, top: b.max.y });
    }
    const shoot = new Set(this.shootables), box = new THREE.Box3(), s = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), k = new THREE.Vector3(), lb = new THREE.Box3(), M = new THREE.Matrix4();
    for (const o of shoot) {
      const m = o as THREE.Mesh;
      if (this.statics.has(m) || this.rejected.has(m) || this.props.some((p) => p.mesh === m)) continue;
      if (!(m as { isMesh?: boolean }).isMesh || !m.geometry || m.userData?.dummy || m.userData?.sinFisica) { this.rejected.add(m); continue; }
      if (!m.visible) continue; // (oculta: se vuelve a mirar cuando se vea)
      box.setFromObject(m);
      if (box.isEmpty()) continue;
      box.getSize(s);
      // Suelos/plataformas grandes (aunque sean planos finos) y coberturas medianas; lo pequeño no merece colisión
      const floor = s.x >= 1.5 && s.z >= 1.5 && s.y <= 0.6;
      const cover = s.x >= 0.5 && s.z >= 0.5 && s.y >= 0.35;
      if ((!floor && !cover) || fundida(m, s)) { this.rejected.add(m); continue; }
      // (la mayoría de las coberturas son la malla de una caja que ya está puesta: no se dobla)
      if (level.some((b) => box.min.x > b.min.x - 0.03 && box.max.x < b.max.x + 0.03 && box.min.z > b.min.z - 0.03 && box.max.z < b.max.z + 0.03 && box.min.y > b.min.y - 0.03 && box.max.y < b.max.y + 0.03)) { this.rejected.add(m); continue; }
      let body: Body, top = box.max.y;
      // (coberturas giradas: la caja de la propia malla, girada con ella, y no su envolvente, que sobresale por las esquinas)
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      m.matrixWorld.decompose(c, q, k); lb.copy(m.geometry.boundingBox!); const turned = cover && s.y > 0.6 && Math.abs(q.y) > 0.02 && Math.abs(Math.abs(q.y) - Math.SQRT1_2) > 0.02 && Math.abs(q.x) + Math.abs(q.z) < 0.02;
      if (turned) {
        lb.getCenter(c).applyMatrix4(M.copy(m.matrixWorld)); lb.getSize(s).multiply(k);
        body = ph.addStaticBox({ x: c.x, y: c.y, z: c.z }, { x: s.x / 2, y: s.y / 2, z: s.z / 2 }, { x: q.x, y: q.y, z: q.z, w: q.w });
      } else {
        box.getCenter(c);
        const hy = Math.max(s.y / 2, 0.05);
        const cy = s.y < 0.1 ? box.max.y - hy : c.y; // (los suelos planos: la cara superior a la altura del plano)
        body = ph.addStaticBox({ x: c.x, y: cy, z: c.z }, { x: s.x / 2, y: hy, z: s.z / 2 }); top = cy + hy;
      }
      this.statics.set(m, { body, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, y0: Math.min(box.min.y, top - 0.1), top });
    }
    for (const [m, rec] of [...this.statics]) {
      if (boxes.has(m as THREE.Box3) || shoot.has(m as THREE.Object3D)) continue;
      ph.remove(rec.body); this.statics.delete(m);
    }
  }
  /** Sólidos a menos de `r` metros de un punto. */
  private near(p: THREE.Vector3, r: number): Solid[] {
    const out: Solid[] = [];
    for (const s of this.statics.values()) if (s.x0 < p.x + r && s.x1 > p.x - r && s.z0 < p.z + r && s.z1 > p.z - r && s.y0 < p.y + r && s.top > p.y - r) out.push(s);
    return out;
  }

  /** Altura del suelo (la cara superior más alta) bajo (x, z), ignorando lo que esté por encima de `maxY`. */
  groundAt(x: number, z: number, maxY: number): number {
    let g = 0;
    for (const s of this.statics.values()) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.top <= maxY && s.top > g) g = s.top;
    return g;
  }

  /** Explosión: empuja objetos y ragdolls (y, con `fresh`, a los que acaban de morir por ella). */
  explode(at: THREE.Vector3, radius: number, force = 9) { this.ph?.applyExplosion({ x: at.x, y: at.y, z: at.z }, radius, force); }

  /** Cúpulas de estasis activas (granada de tiempo): centro y radio horizontal. */
  holdZones?: () => { at: THREE.Vector3; r: number }[];

  update(dt: number, all: Dummy[]) {
    const ph = this.ph; if (!ph) return;
    // (altas y bajas de las cajas estáticas del nivel)
    this.syncT -= dt;
    if (this.syncT <= 0) { this.syncT = 0.5; this.syncStatics(); }
    // Nuevos muertos humanoides → ragdoll (con el empuje del disparo o la explosión que los mató)
    // (crear uno cuesta ~1 ms: los de una misma explosión se reparten en pocos fotogramas; y en táctil hay un tope a la
    //  vez, a partir del cual se usa la caída de siempre)
    const t0 = performance.now();
    for (const d of all) {
      if (d.alive) { this.skipped.delete(d); continue; }
      if (d.ragdolled || this.rags.has(d) || this.skipped.has(d)) continue;
      if (performance.now() - t0 > CREATE_MS) break;
      const parts = d.ragdollParts(); if (!parts) continue;
      if (this.rags.size >= this.maxRags) { this.skipped.add(d); d.noRapier = true; continue; }
      d.ragdolled = true;
      // (el empuje de la muerte es una velocidad, ~1–3 m/s: el ragdoll la reparte en impulso según cada masa)
      const kick = parts.push.clone().setLength(Math.max(1.2, parts.push.length()));
      kick.y += 0.12;
      try { const r = new Ragdoll(ph, this.scene, parts, kick, d.center, (x, z, maxY) => this.groundAt(x, z, maxY), d.launch, this.near(d.center, 1.6 * Math.max(1, d.kind.scale ?? 1))); this.rags.set(d, r); d.physRagdoll = r; }
  catch (e) { // (el ragdoll ya se deshizo solo: este enemigo usa la caída de siempre y no se reintenta)
  d.ragdolled = false; d.noRapier = true; this.skipped.add(d); console.warn("[ragdoll] no se pudo crear; caída clásica", e);
  }
    }
    // (estasis de la granada de tiempo: los ragdolls dentro de una cúpula activa se quedan suspendidos en el aire)
    const zones = this.holdZones?.() ?? [];
    const inZone = (r: Ragdoll) => { const t = zones.length ? r.torso() : null; return !!t && zones.some((z) => Math.hypot(t.x - z.at.x, t.z - z.at.z) < z.r); };
    const n = ph.update(dt, () => { for (const r of this.rags.values()) { r.capture(); r.hold(inZone(r)); r.guard(); r.limitCones(); if (!r.held) r.settle(); } });
    for (const [d, r] of this.rags) {
      r.sync(dt, ph.alpha);
      // Fin: el muñeco se ha fundido (5 s), ha desaparecido o reaparece (blancos de práctica)
      if (r.age > 5.2 || d.gone || d.alive) { if (d.physRagdoll === r) d.physRagdoll = null; r.dispose(); this.rags.delete(d); if (!d.alive) d.ragdolled = d.gone; }
    }
    for (const p of this.props) { const t = p.body.translation(), q = p.body.rotation(); p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(q.x, q.y, q.z, q.w); }
    if (n) { this.stats.stepMs = ph.lastStepMs; this.stats.bodies = ph.world.bodies.len(); this.stats.ragdolls = this.rags.size; }
  }
}
