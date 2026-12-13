// Muerte del jugador: la mano sube de golpe delante de la cara, tiembla, se crispa y se desintegra desde la punta de
// los dedos hasta el antebrazo con un frente irregular incandescente; de la superficie saltan píxeles y esquirlas.
// La cámara cae cuando empieza a deshacerse. Sin luces nuevas ni destellos. Los tiempos están en deathtimeline.ts.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { playDeathSound } from "./deathsound";
import { DEATH_DURATION, DISSOLVE_START, PIXEL_LIFE, deathCut, deathRise, smooth } from "./deathtimeline";

const GLOVE = 0x5a4a3c, PLATE = 0x2b3038, SLEEVE = 0x55627a, PATCH = 0xd9822b;
const PIXELS = 900, SHARDS = 70;

interface Bit { mesh: THREE.Mesh; idx: number; local: THREE.Vector3; at: THREE.Vector3; v: THREE.Vector3; born: number; s: number; spin: number }

export class DeathFx {
  active = false;
  private t = 0;
  private hand = new THREE.Group();
  private fingers: THREE.Group[][] = [];
  private meshes: THREE.Mesh[] = [];
  private uni = { uCut: { value: 1 }, uInv: { value: new THREE.Matrix4() } };
  private pixels!: THREE.InstancedMesh;
  private shards!: THREE.InstancedMesh;
  private bits: Bit[] = [];
  private chips: Bit[] = [];
  private done: (() => void) | null = null;
  private dummy = new THREE.Object3D();
  private v = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private ex = new THREE.Vector3(1, 0, 0);
  private col = new THREE.Color();
  /** Guante real (GLB de los brazos): huesos de los dedos con su reposo. Vacío = mano de respaldo. */
  private glove: { bone: THREE.Object3D; rest: THREE.Quaternion; finger: number; k: number }[] = [];

  constructor(camera: THREE.Camera) {
    const glove = this.material(GLOVE, 0.7), plate = this.material(PLATE, 0.45), sleeve = this.material(SLEEVE, 0.85), patch = this.material(PATCH, 0.6);
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; parent.add(o); this.meshes.push(o); return o;
    };
    // Palma, placa dorsal y nudillos
    add(this.hand, new THREE.BoxGeometry(0.098, 0.096, 0.036, 6, 6, 2), glove, 0, 0, 0);
    add(this.hand, new THREE.BoxGeometry(0.07, 0.05, 0.012, 4, 3, 1), plate, 0.004, 0.006, 0.022);
    for (let i = 0; i < 4; i++) add(this.hand, new THREE.BoxGeometry(0.019, 0.016, 0.02, 2, 2, 2), plate, -0.035 + i * 0.0235, 0.046, 0.012);
    add(this.hand, new THREE.CapsuleGeometry(0.019, 0.062, 4, 10), glove, 0, -0.048, 0, Math.PI / 2);
    // Dedos de tres falanges articuladas
    const chain = (x: number, y: number, rz: number, lens: number[], r: number) => {
      const joints: THREE.Group[] = []; let parent: THREE.Object3D = this.hand, off = y;
      for (let i = 0; i < lens.length; i++) {
        const j = new THREE.Group(); j.position.set(i ? 0 : x, off, 0); if (!i) j.rotation.z = rz; parent.add(j); joints.push(j);
        const rad = r * (1 - i * 0.12);
        add(j, new THREE.CapsuleGeometry(rad, lens[i], 4, 10), glove, 0, lens[i] / 2 + rad * 0.4, 0);
        if (i < lens.length - 1) add(j, new THREE.CylinderGeometry(rad * 1.08, rad * 1.08, 0.007, 10, 1), plate, 0, lens[i] + rad * 0.7, 0);
        parent = j; off = lens[i] + rad * 1.3;
      }
      this.fingers.push(joints);
    };
    chain(-0.036, 0.05, 0.1, [0.038, 0.028, 0.02], 0.0112);
    chain(-0.012, 0.054, 0.03, [0.044, 0.032, 0.022], 0.0118);
    chain(0.012, 0.053, -0.035, [0.042, 0.03, 0.022], 0.0115);
    chain(0.036, 0.046, -0.12, [0.033, 0.024, 0.018], 0.0102);
    chain(-0.05, -0.012, 0.85, [0.042, 0.032], 0.0135);
    // Muñeca, puño con correa y manga
    add(this.hand, new THREE.CylinderGeometry(0.04, 0.043, 0.06, 16, 3), glove, 0, -0.085, 0);
    add(this.hand, new THREE.CylinderGeometry(0.052, 0.052, 0.022, 16, 1), plate, 0, -0.112, 0);
    add(this.hand, new THREE.BoxGeometry(0.03, 0.02, 0.012), patch, 0.012, -0.112, 0.05);
    add(this.hand, new THREE.CylinderGeometry(0.052, 0.066, 0.32, 16, 10), sleeve, 0, -0.285, 0);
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

  /** Sustituye la mano de piezas sueltas por el guante que lleva el jugador (13/12, «parece un conjunto de formas»). */
  private loadGlove() {
    new GLTFLoader().load("./equipo3d/brazo_v2_R.glb", (g) => {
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
      // muñeca bajo el origen, dedos hacia arriba y dorso hacia la cámara (marco del hueso: dedos -Z, dorso +Y)
      const want = new THREE.Matrix4().makeTranslation(0, -0.055, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      const holder = new THREE.Group();
      want.multiply(hand.matrixWorld.clone().invert()).decompose(holder.position, holder.quaternion, holder.scale);
      holder.add(scene);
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

  start(done: () => void) {
    this.active = true; this.t = 0; this.done = done;
    this.hand.visible = this.pixels.visible = this.shards.visible = true;
    for (const b of [...this.bits, ...this.chips]) b.born = -1;
    this.uni.uCut.value = 1;
    document.body.classList.add("dying");
    try { playDeathSound(); } catch { /* sin audio (tests o navegador que lo bloquea): la animación sigue */ }
  }

  private step(list: Bit[], mesh: THREE.InstancedMesh, cut: number, heavy: boolean) {
    const t = this.t, life = PIXEL_LIFE;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.born < 0 && t > DISSOLVE_START) {
        // posición actual de ese punto de la superficie, en el espacio de la mano
        this.v.copy(b.local); const sk = b.mesh as THREE.SkinnedMesh; if (sk.isSkinnedMesh) sk.applyBoneTransform(b.idx, this.v);
        this.v.applyMatrix4(b.mesh.matrixWorld).applyMatrix4(this.uni.uInv.value);
        if (this.v.y > cut) {
          b.born = t; b.at.copy(this.v);
          const out = new THREE.Vector3(this.v.x * 3, 0.2, this.v.z * 4).normalize();
          b.v.copy(out).multiplyScalar(0.07 + Math.random() * 0.16).add(new THREE.Vector3((Math.random() - 0.35) * 0.12, heavy ? 0.05 + Math.random() * 0.12 : 0.1 + Math.random() * 0.2, Math.random() * 0.07));
        }
      }
      const age = b.born < 0 ? -1 : t - b.born;
      if (age < 0 || age > life) this.dummy.scale.setScalar(0);
      else {
        const a = age / life;
        this.dummy.position.copy(b.at).addScaledVector(b.v, age);
        if (heavy) this.dummy.position.y -= 0.75 * age * age;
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

  /** Avanza la animación; devuelve la inclinación de cámara (cabeceo hacia abajo y alabeo) que añadir este fotograma. */
  update(dt: number): { pitch: number; roll: number; drop: number } {
    if (!this.active) return { pitch: 0, roll: 0, drop: 0 };
    this.t += dt; const t = this.t;
    // Sube con rebote, tiembla (senos, no ruido por fotograma) y cada vez más débil se hunde
    const up = deathRise(t), tremble = 0.0045 * Math.max(0, 1 - t / 2.2), sag = smooth((t - 1.8) / 1.4);
    const jolt = t > 0.55 && t < 0.68 ? Math.sin((t - 0.55) / 0.13 * Math.PI) : 0;
    this.hand.position.set(0.24 + Math.sin(t * 41) * tremble + jolt * 0.012, -0.57 + 0.43 * up - 0.06 * sag - jolt * 0.015 + Math.sin(t * 53) * tremble, -0.46 + 0.025 * jolt); // (13/12, «muy centrada») abajo a la derecha, sin tapar el centro
    this.hand.rotation.set(-0.15 - 0.25 * sag, 0.55 - 0.3 * smooth(t / 1.4), -0.3 + 0.22 * smooth(t / 1.0) + 0.12 * sag);
    this.hand.scale.setScalar(1.3);
    // Dedos: se abren de golpe y luego se van crispando
    const curl = smooth((t - 0.45) / 1.0);
    for (let f = 0; f < this.fingers.length; f++) {
      const thumb = f === 4, j = this.fingers[f];
      for (let i = 0; i < j.length; i++) {
        const twitch = Math.sin(t * (23 + f * 5) + i) * 0.07 * Math.max(0, 1 - t / 1.8);
        j[i].rotation.x = (thumb ? 0.25 : 0.18 + i * 0.22) * curl * (1 + f * 0.14) + 0.55 * jolt * (i ? 1 : 0.4) + twitch;
      }
    }
    for (const j of this.glove) {
      const twitch = Math.sin(t * (23 + j.finger * 5) + j.k) * 0.07 * Math.max(0, 1 - t / 1.8);
      const a = (j.finger === 4 ? 0.12 : 0.18 + j.k * 0.2) * curl * (1 + j.finger * 0.16) - 0.12 * jolt + twitch;
      j.bone.quaternion.copy(j.rest).multiply(this.q.setFromAxisAngle(this.ex, a));
    }
    this.hand.updateMatrixWorld(true);
    this.uni.uInv.value.copy(this.hand.matrixWorld).invert();
    const cut = deathCut(t);
    this.uni.uCut.value = cut;
    this.step(this.bits, this.pixels, cut, false);
    this.step(this.chips, this.shards, cut, true);
    if (t >= DEATH_DURATION) this.finish();
    // Cámara: golpe corto al morir y caída cuando la mano ya se está deshaciendo
    const hit = t < 0.22 ? Math.sin((t / 0.22) * Math.PI) : 0, f2 = smooth((t - 1.6) / 1.5);
    return { pitch: 0.035 * hit - 0.3 * f2, roll: -0.03 * hit + 0.4 * f2, drop: 0.95 * f2 };
  }
  private finish() {
    this.active = false; this.hand.visible = this.pixels.visible = this.shards.visible = false;
    document.body.classList.remove("dying");
    const d = this.done; this.done = null; d?.();
  }
}
