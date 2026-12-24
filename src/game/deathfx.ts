// Muerte del jugador: el guante entra en diagonal desde la esquina, gira la muñeca para mirarse, los dedos se van
// cerrando en cascada y se desintegra desde las yemas con un frente irregular incandescente; de la superficie saltan
// píxeles y esquirlas y la cámara cae. Al volver, lo mismo al revés: el brazo se materializa de abajo arriba con las
// partículas acudiendo a él y un rótulo. Sin luces nuevas ni destellos. Los tiempos de la muerte: deathtimeline.ts.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { playDeathSound } from "./deathsound";
import { DEATH_DURATION, DISSOLVE_START, PIXEL_LIFE, deathCut, deathFall, smooth } from "./deathtimeline";

const GLOVE = 0x5a4a3c, PLATE = 0x2b3038, SLEEVE = 0x55627a, PATCH = 0xd9822b;
const PIXELS = 900, SHARDS = 70;
/** Materialización: dura `REMAT`; el frente sube de `LOW` a `HIGH` (eje de la mano) durante `BUILD`. */
const REMAT = 2.2, BUILD = 1.2, FLY = 0.45, LOW = -0.5, HIGH = 0.24;

interface Bit { mesh: THREE.Mesh; idx: number; local: THREE.Vector3; at: THREE.Vector3; v: THREE.Vector3; born: number; s: number; spin: number }

/** Un brazo (guante y antebrazo) con su frente de desintegración y sus partículas. */
class DeathHand {
  t = 0;
  readonly hand = new THREE.Group();
  private fingers: THREE.Group[][] = [];
  /** Guante real (GLB de los brazos): huesos de los dedos con su reposo. Vacío = mano de respaldo. */
  private glove: { bone: THREE.Object3D; rest: THREE.Quaternion; finger: number; k: number }[] = [];
  private meshes: THREE.Mesh[] = [];
  readonly uni = { uCut: { value: 1 }, uInv: { value: new THREE.Matrix4() } };
  pixels!: THREE.InstancedMesh;
  shards!: THREE.InstancedMesh;
  bits: Bit[] = [];
  chips: Bit[] = [];
  private dummy = new THREE.Object3D();
  private v = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private ex = new THREE.Vector3(1, 0, 0);
  private bx = new THREE.Vector3(); private by = new THREE.Vector3(); private bz = new THREE.Vector3(); private bm = new THREE.Matrix4();
  private col = new THREE.Color();
  /** «Arriba» del mundo en el espacio de la mano: las partículas suben (y las esquirlas caen) aunque la mano esté inclinada. */
  private up = new THREE.Vector3(0, 1, 0);

  constructor(camera: THREE.Camera, readonly side: 1 | -1) {
    const glove = this.material(GLOVE, 0.7), plate = this.material(PLATE, 0.45), sleeve = this.material(SLEEVE, 0.85), patch = this.material(PATCH, 0.6);
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; parent.add(o); this.meshes.push(o); return o;
    };
    // Mano de respaldo (mientras carga el guante o si no hay GLB)
    add(this.hand, new THREE.BoxGeometry(0.098, 0.096, 0.036, 6, 6, 2), glove, 0, 0, 0);
    add(this.hand, new THREE.BoxGeometry(0.07, 0.05, 0.012, 4, 3, 1), plate, 0.004, 0.006, 0.022);
    const chain = (x: number, y: number, rz: number, lens: number[], r: number) => {
      const joints: THREE.Group[] = []; let parent: THREE.Object3D = this.hand, off = y;
      for (let i = 0; i < lens.length; i++) {
        const j = new THREE.Group(); j.position.set(i ? 0 : x, off, 0); if (!i) j.rotation.z = rz; parent.add(j); joints.push(j);
        const rad = r * (1 - i * 0.12);
        add(j, new THREE.CapsuleGeometry(rad, lens[i], 4, 10), glove, 0, lens[i] / 2 + rad * 0.4, 0);
        parent = j; off = lens[i] + rad * 1.3;
      }
      this.fingers.push(joints);
    };
    chain(-0.036, 0.05, 0.1, [0.038, 0.028, 0.02], 0.0112);
    chain(-0.012, 0.054, 0.03, [0.044, 0.032, 0.022], 0.0118);
    chain(0.012, 0.053, -0.035, [0.042, 0.03, 0.022], 0.0115);
    chain(0.036, 0.046, -0.12, [0.033, 0.024, 0.018], 0.0102);
    chain(-0.05, -0.012, 0.85, [0.042, 0.032], 0.0135);
    add(this.hand, new THREE.CylinderGeometry(0.04, 0.043, 0.06, 16, 3), glove, 0, -0.085, 0);
    add(this.hand, new THREE.BoxGeometry(0.03, 0.02, 0.012), patch, 0.012, -0.112, 0.05);
    add(this.hand, new THREE.CylinderGeometry(0.052, 0.066, 0.32, 16, 10), sleeve, 0, -0.285, 0);
    if (side < 0) for (const o of this.hand.children) { o.position.x *= -1; o.rotation.z *= -1; }
    if (typeof window !== "undefined") this.loadGlove();
    this.hand.visible = false;
    camera.add(this.hand);

    const fx = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
    this.pixels = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fx(), PIXELS);
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xffffff }), SHARDS);
    for (const m of [this.pixels, this.shards]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; this.hand.add(m); }
    this.bits = this.seed(PIXELS, 0.0035, 0.0085);
    this.chips = this.seed(SHARDS, 0.007, 0.014);
    for (let i = 0; i < PIXELS; i++) this.pixels.setColorAt(i, this.col.set(0xffffff));
    for (let i = 0; i < SHARDS; i++) this.shards.setColorAt(i, this.col.set([GLOVE, PLATE, SLEEVE, 0x8fe8ff][i % 4]));
  }

  /** La mano que se ve es el guante que lleva el jugador, con sus huesos. */
  private loadGlove() {
    new GLTFLoader().load(this.side > 0 ? "./equipo3d/brazo_v2_R.glb" : "./equipo3d/brazo_v2_L.glb", (g) => {
      const scene = g.scene, hand = scene.getObjectByName("hand"); if (!hand) return;
      scene.updateMatrixWorld(true);
      const skinned: THREE.Mesh[] = [];
      scene.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const src = ([] as THREE.Material[]).concat(m.material)[0] as THREE.MeshStandardMaterial;
        m.material = this.material(src.color?.getHex() ?? GLOVE, src.roughness ?? 0.7);
        m.frustumCulled = false; m.renderOrder = 9; skinned.push(m);
      });
      if (!skinned.length) return;
      // El GLB en reposo ya tiene dedos en -Z y dorso en +Y: basta girarlo (dedos +Y, dorso +Z) y poner la muñeca bajo el origen
      const holder = new THREE.Group(); holder.rotation.x = Math.PI / 2;
      const at = new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld).applyEuler(holder.rotation);
      holder.position.set(0, -0.055, 0).sub(at); holder.add(scene);
      for (const c of [...this.hand.children]) if (c !== this.pixels && c !== this.shards) this.hand.remove(c);
      this.hand.add(holder);
      this.meshes = skinned; this.fingers = [];
      ["index", "middle", "ring", "pinky", "thumb"].forEach((n, finger) => {
        for (let k = 1; k <= 3; k++) { const bone = scene.getObjectByName(`${n}_${k}`); if (bone) this.glove.push({ bone, rest: bone.quaternion.clone(), finger, k: k - 1 }); }
      });
      this.bits = this.seed(PIXELS, 0.0035, 0.0085); this.chips = this.seed(SHARDS, 0.007, 0.014);
    }, undefined, () => { /* sin GLB: queda la mano de respaldo */ });
  }

  /** Material con desintegración: se descarta lo que queda por encima del frente y el borde brilla. */
  private material(color: number, roughness: number) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.1, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uCut = this.uni.uCut; s.uniforms.uInv = this.uni.uInv;
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform mat4 uInv;\nvarying vec3 vHand;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvHand = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uCut;
varying vec3 vHand;
float dHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float dNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float dCut = uCut - (vHand.y + (dNoise(vHand * 75.0) - 0.5) * 0.05 + (dNoise(vHand * 210.0) - 0.5) * 0.016);
if (dCut < 0.0) discard;
float dEdge = 1.0 - smoothstep(0.0, 0.02, dCut);
float dWarm = 1.0 - smoothstep(0.012, 0.055, dCut);
totalEmissiveRadiance += vec3(0.0, 0.2, 0.45) * dWarm + vec3(0.1, 0.95, 1.45) * dEdge;`);
    };
    m.customProgramCacheKey = () => "death-dissolve";
    return m;
  }

  /** Puntos de salida repartidos por la superficie de la mano (en proporción a los vértices de cada pieza). */
  private seed(n: number, min: number, max: number): Bit[] {
    const total = this.meshes.reduce((a, m) => a + m.geometry.attributes.position.count, 0);
    return Array.from({ length: n }, () => {
      let k = Math.floor(Math.random() * total), mesh = this.meshes[0];
      for (const m of this.meshes) { const c = m.geometry.attributes.position.count; if (k < c) { mesh = m; break; } k -= c; }
      const local = new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute, k);
      return { mesh, idx: k, local, at: new THREE.Vector3(), v: new THREE.Vector3(), born: -1, s: min + Math.random() * (max - min), spin: (Math.random() - 0.5) * 14 };
    });
  }

  reset() {
    this.t = 0;
    this.hand.visible = this.pixels.visible = this.shards.visible = true;
    for (const b of [...this.bits, ...this.chips]) b.born = -1;
  }

  hide() { this.hand.visible = this.pixels.visible = this.shards.visible = false; }

  /** Punto de la superficie (ya deformado por los huesos) en el espacio de la mano. */
  private surface(b: Bit) {
    this.v.copy(b.local);
    const sk = b.mesh as THREE.SkinnedMesh; if (sk.isSkinnedMesh) sk.applyBoneTransform(b.idx, this.v);
    return this.v.applyMatrix4(b.mesh.matrixWorld).applyMatrix4(this.uni.uInv.value);
  }

  step(list: Bit[], mesh: THREE.InstancedMesh, cut: number, heavy: boolean) {
    const t = this.t, life = PIXEL_LIFE;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.born < 0 && t > DISSOLVE_START) {
        const p = this.surface(b);
        if (p.y > cut) {
          b.born = t; b.at.copy(p);
          const out = new THREE.Vector3(p.x * 3, 0.2, p.z * 4).normalize();
          // (mismas velocidades que la version que gusto; solo «arriba» es el del mundo, no el de la mano)
          b.v.copy(out).multiplyScalar(0.07 + Math.random() * 0.16).addScaledVector(this.up, heavy ? 0.05 + Math.random() * 0.12 : 0.1 + Math.random() * 0.2).add(new THREE.Vector3((Math.random() - 0.35) * 0.12, 0, Math.random() * 0.07));
        }
      }
      const age = b.born < 0 ? -1 : t - b.born;
      if (age < 0 || age > life) this.dummy.scale.setScalar(0);
      else {
        const a = age / life;
        this.dummy.position.copy(b.at).addScaledVector(b.v, age);
        if (heavy) this.dummy.position.addScaledVector(this.up, -0.75 * age * age);
        else this.dummy.position.x += Math.sin(age * 8 + i) * 0.012 * a;
        this.dummy.rotation.set(b.spin * age, b.spin * 0.7 * age, 0);
        this.dummy.scale.setScalar(b.s * (1 - a * a));
        if (!heavy) mesh.setColorAt(i, this.col.setRGB(0.22 - 0.2 * a, 0.78 - 0.4 * a, 1 - 0.12 * a));
      }
      this.dummy.updateMatrix(); mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (!heavy && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Materialización: cada partícula llega a su punto justo cuando el frente lo alcanza. */
  gather(list: Bit[], mesh: THREE.InstancedMesh) {
    const t = this.t;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.born < 0) { // (una vez: destino y desde dónde viene)
        b.at.copy(this.surface(b)); b.born = 0;
        b.v.set(b.at.x * 2 + (Math.random() - 0.5) * 0.5, (Math.random() - 0.2) * 0.35, b.at.z * 2 + (Math.random() - 0.5) * 0.4).multiplyScalar(0.55);
      }
      const arrive = FLY * 0.5 + BUILD * THREE.MathUtils.clamp((b.at.y - LOW) / (HIGH - LOW), 0, 1);
      const p = (t - (arrive - FLY)) / FLY;
      if (p < 0 || p > 1) this.dummy.scale.setScalar(0);
      else {
        const far = (1 - p) * (1 - p);
        this.dummy.position.copy(b.at).addScaledVector(b.v, far);
        this.dummy.rotation.set(b.spin * far, b.spin * far * 0.7, 0);
        this.dummy.scale.setScalar(b.s * (0.35 + 0.65 * p));
        mesh.setColorAt(i, this.col.setRGB(0.1 + 0.1 * p, 0.5 + 0.35 * p, 1));
      }
      this.dummy.updateMatrix(); mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Sube desde su esquina (`enter` 0..1) y gira la muñeca (`turn` 0..1) hasta poner la palma hacia dentro. */
  pose(enter: number, turn: number, drift: number, jolt: number) {
    const s = this.side, e = enter - 1, back = 1 + 2.1 * e * e * e + 1.1 * e * e; // entra con un leve sobrepaso
    this.hand.position.set(
      s * (0.42 - 0.22 * back) + Math.sin(this.t * 1.7 + s) * 0.007 * drift + s * jolt * 0.014,
      -0.66 + 0.55 * back + Math.sin(this.t * 2.3 + 1 + s) * 0.006 * drift - jolt * 0.022 - (s < 0 ? 0.015 : 0),
      -0.44 - 0.07 * back + 0.02 * jolt);
    // dedos arriba y hacia el centro; el dorso hacia fuera (palmas enfrentadas)
    this.by.set(-0.28 * s, 0.88, -0.38).normalize();
    this.bz.set(s * (0.45 + 0.5 * turn), 0.15, 0.85 - 0.8 * turn);
    this.bz.addScaledVector(this.by, -this.bz.dot(this.by)).normalize();
    this.bx.crossVectors(this.by, this.bz);
    this.hand.quaternion.setFromRotationMatrix(this.bm.makeBasis(this.bx, this.by, this.bz));
    this.hand.scale.setScalar(1.15);
  }

  settle() {
    this.hand.updateMatrixWorld(true);
    this.uni.uInv.value.copy(this.hand.matrixWorld).invert();
    this.up.set(0, 1, 0).applyQuaternion(this.q.copy(this.hand.quaternion).invert());
  }

  /** Dedos en cascada: el índice casi extendido y el meñique el más cerrado, cada uno con su retraso. */
  curlFingers(time: number, extra: number) {
    const base = [0.1, 0.22, 0.32, 0.42, 0.1]; // abiertos, como en la referencia
    const amount = (f: number, k: number) => base[f] * smooth((time - 0.15 - f * 0.09) / 0.8) * (0.7 + k * 0.45) + extra * (0.15 + f * 0.04);
    for (const j of this.glove) j.bone.quaternion.copy(j.rest).multiply(this.q.setFromAxisAngle(this.ex, amount(j.finger, j.k)));
    for (let f = 0; f < this.fingers.length; f++) for (let k = 0; k < this.fingers[f].length; k++) this.fingers[f][k].rotation.x = amount(f, k);
  }
}

export class DeathFx {
  active = false;
  private mode: "die" | "remat" = "die";
  private t = 0;
  private hands: DeathHand[];
  private done: (() => void) | null = null;
  private label: HTMLDivElement | null = null;

  constructor(camera: THREE.Camera) { this.hands = [new DeathHand(camera, 1), new DeathHand(camera, -1)]; }

  private reset() {
    this.t = 0; this.active = true;
    for (const h of this.hands) h.reset();
  }

  private source = 0;
  private blackout?: HTMLDivElement;

  /** Gun ya ha situado el arma y ocultado sus brazos. Dejarla caer sin arrastrar las manos. */
  release(weapon: THREE.Group) {
    if (!this.active || this.mode !== "die" || this.t >= 0.6) return;
    const fall = this.t / 0.6;
    weapon.visible = true;
    weapon.position.y -= 0.82 * fall * fall;
    weapon.position.z -= 0.21 * fall;
    weapon.rotation.z += (this.source || 1) * 0.87 * fall;
  }

  start(done: () => void, source = 0) {
    this.source = source;
    this.blackout = document.createElement("div");
    this.blackout.style.cssText = "position:fixed;inset:0;background:black;opacity:0;pointer-events:none;z-index:61";
    document.body.appendChild(this.blackout);
    this.mode = "die"; this.done = done; this.reset();
    for (const h of this.hands) h.uni.uCut.value = 1;
    document.body.classList.add("dying");
    try { playDeathSound(); } catch { /* sin audio (tests o navegador que lo bloquea): la animación sigue */ }
  }

  /** Reaparición: el brazo se reconstruye y sale un rótulo. */
  materialize(title: string, sub: string) {
    this.mode = "remat"; this.done = null; this.reset();
    for (const h of this.hands) h.uni.uCut.value = LOW;
    if (typeof document === "undefined") return;
    this.label?.remove();
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;left:0;right:0;top:22%;z-index:60;text-align:center;pointer-events:none;font-family:inherit;color:#eafaff;text-shadow:0 0 14px rgba(60,200,255,.55);transition:opacity .35s,letter-spacing .9s ease-out;opacity:0;letter-spacing:.45em";
    const a = document.createElement("div"); a.textContent = title; a.style.cssText = "font-size:calc(34px * var(--txg, 1));font-weight:700";
    const b = document.createElement("div"); b.textContent = sub; b.style.cssText = "font-size:calc(16px * var(--tx, 1));opacity:.8;margin-top:8px;letter-spacing:.12em";
    el.append(a, b); document.body.appendChild(el); this.label = el;
    requestAnimationFrame(() => { el.style.opacity = "1"; el.style.letterSpacing = ".14em"; });
  }

  /** Avanza la animación; devuelve la inclinación de cámara (cabeceo hacia abajo y alabeo) que añadir este fotograma. */
  update(dt: number): { pitch: number; roll: number; drop: number } {
    if (!this.active) return { pitch: 0, roll: 0, drop: 0 };
    this.t += dt * (this.mode === "die" ? DEATH_DURATION / 1.6 : 1);
    return this.mode === "die" ? this.updateDeath() : this.updateRemat();
  }

  private updateDeath() {
    const t = this.t;
    for (const [i, h] of this.hands.entries()) {
      const u = Math.max(0, t - i * 0.09); // la izquierda llega un pelo más tarde
      h.t = t;
      const open = smooth(u / 0.44);
      h.pose(1, smooth(u / 1.35), 0.35, 0);
      h.hand.position.x -= (1 - smooth(u / 1.6)) * h.side * 0.036;
      h.hand.position.y -= 0.034 * smooth(u / 1.65);
      h.curlFingers(u, (1 - open) * 2.8);
      h.settle();
      const cut = deathCut(u);
      h.uni.uCut.value = cut;
      h.step(h.bits, h.pixels, cut, false);
      h.step(h.chips, h.shards, cut, true);
    }
    const fall = deathFall(t);
    fall.roll *= this.source === 0 ? 0.58 : -this.source;
    if (!this.source) fall.pitch -= 0.22 * smooth(t / 2.6);
    if (this.blackout) this.blackout.style.opacity = String(smooth((t - 2.3) / 0.8));
    if (t >= DEATH_DURATION - 1e-8) this.finish();
    return fall;
  }

  private updateRemat() {
    const t = this.t, out = smooth((t - (REMAT - 0.45)) / 0.45);
    for (const [i, h] of this.hands.entries()) {
      h.t = t;
      h.pose(Math.min(1, 0.5 + t / 0.9), 0.85 - 0.55 * smooth((t - 0.9) / 0.9), 1, 0);
      h.hand.position.x += (i ? -0.22 : 0.22) * out; h.hand.position.y -= 0.3 * out; // bajan y aparece el arma
      h.curlFingers(2 - t * 0.5, 1 - smooth((t - 0.8) / 0.8));
      h.settle();
      h.uni.uCut.value = t >= BUILD + FLY * 0.5 ? 1 : LOW + (HIGH - LOW) * THREE.MathUtils.clamp((t - FLY * 0.5) / BUILD, 0, 1);
      h.gather(h.bits, h.pixels);
      h.gather(h.chips, h.shards);
    }
    if (this.label && t > REMAT - 0.4) this.label.style.opacity = "0";
    if (t >= REMAT) this.finish();
    return { pitch: 0, roll: 0, drop: 0 };
  }

  private finish() {
    this.blackout?.remove(); this.blackout = undefined;
    this.active = false;
    for (const h of this.hands) h.hide();
    document.body.classList.remove("dying");
    this.label?.remove(); this.label = null;
    const d = this.done; this.done = null; d?.();
  }
}
