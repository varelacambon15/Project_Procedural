// Piloto del estándar de enemigos de Blender (18/12): humanoide_granadero rehecho (tools/blender/enemigos). Carga el
// GLB con el GLTFLoader de three (el mismo del juego) y comprueba el contrato de enemymodels.ts/dummies.ts —segmentos
// `mov_*` con pivote y reposo identidad, jerarquía que deja `wrap()`, materiales por nombre—, el presupuesto (≤4.000
// triángulos), los 5 clips y que, en TODOS los fotogramas de los clips, cada articulación sigue unida a su segmento
// (sin rendijas: la continuidad del volumen, medida). Aún no se usa en el juego (raw/enemigos_v2).
import { describe, expect, it, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const FILE = resolve(__dirname, "..", "raw", "enemigos_v2", "humanoide_granadero.glb");
const SEGMENTS = ["pelvis", "mov_torso", "mov_cabeza", "mov_brazo_der", "mov_brazo_izq", "mov_antebrazo_der", "mov_antebrazo_izq", "mov_muslo_der", "mov_muslo_izq", "mov_espinilla_der", "mov_espinilla_izq"];
/** Padre en el GLB = lo que deja `wrap()` (enemymodels.ts): así no hay que reparentar nada al cargar. */
const PARENT: Record<string, string | null> = {
  pelvis: null, mov_torso: null, mov_cabeza: null, mov_muslo_der: null, mov_muslo_izq: null,
  mov_brazo_der: "mov_torso", mov_brazo_izq: "mov_torso", mov_antebrazo_der: "mov_brazo_der", mov_antebrazo_izq: "mov_brazo_izq",
  mov_espinilla_der: "mov_muslo_der", mov_espinilla_izq: "mov_muslo_izq",
};
/** Articulaciones (hijo, segmento al que se une): su pivote tiene que quedar dentro/pegado al volumen del padre. */
const JOINTS: [string, string][] = [
  ["mov_torso", "pelvis"], ["mov_cabeza", "mov_torso"], ["mov_brazo_der", "mov_torso"], ["mov_brazo_izq", "mov_torso"],
  ["mov_antebrazo_der", "mov_brazo_der"], ["mov_antebrazo_izq", "mov_brazo_izq"], ["mov_muslo_der", "pelvis"], ["mov_muslo_izq", "pelvis"],
  ["mov_espinilla_der", "mov_muslo_der"], ["mov_espinilla_izq", "mov_muslo_izq"],
];
const CLIPS: Record<string, [number, number, boolean]> = { idle: [2, 3, true], andar: [0.8, 1.2, true], atacar: [0.6, 1.2, false], recibir_dano: [0.3, 0.6, false], caer: [1, 2, false] };
const MATERIALS = ["mat_traje", "mat_oscuro", "mat_chaleco", "mat_acento", "mat_visor"];

let gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] };
const node = (n: string) => gltf.scene.getObjectByName(n)!;
/** Malla propia de un segmento (sin las piezas `pieza_*` ni los segmentos hijos), en el espacio local del nodo. */
function ownBox(seg: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  const visit = (o: THREE.Object3D, m: THREE.Matrix4) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) { mesh.geometry.computeBoundingBox(); box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(m)); }
    for (const c of o.children) if (!SEGMENTS.includes(c.name) && !c.name.startsWith("pieza_")) visit(c, m.clone().multiply(c.matrix));
  };
  visit(seg, new THREE.Matrix4());
  return box;
}

beforeAll(async () => {
  const buf = readFileSync(FILE);
  gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "") as unknown as typeof gltf;
});

describe("granadero piloto: contrato con el cargador", () => {
  it("11 segmentos con la jerarquía de wrap(), pivote en la articulación y reposo identidad", () => {
    for (const s of SEGMENTS) {
      const o = node(s); expect(o, s).toBeTruthy();
      expect(o.parent?.name ?? null, s).toBe(PARENT[s] ?? gltf.scene.name);
      expect(o.quaternion.angleTo(new THREE.Quaternion()), s).toBeLessThan(1e-4);
      expect(o.scale.distanceTo(new THREE.Vector3(1, 1, 1)), s).toBeLessThan(1e-4);
    }
    // (pivotes donde el juego los espera: hombros arriba del todo del torso, rodillas a media pierna)
    const w = (s: string) => node(s).getWorldPosition(new THREE.Vector3());
    gltf.scene.updateMatrixWorld(true);
    expect(w("mov_brazo_der").y).toBeGreaterThan(1.4); expect(w("mov_brazo_der").z).toBeGreaterThan(0.2); // (derecha = +Z del GLB)
    expect(w("mov_espinilla_izq").y).toBeGreaterThan(0.5); expect(w("mov_espinilla_izq").y).toBeLessThan(0.62);
  });
  it("piezas especiales `pieza_granadero_*` colgando del segmento que las mueve", () => {
    const want: Record<string, string> = { pieza_granadero_lanzagranadas: "mov_antebrazo_der", pieza_granadero_hombrera: "mov_brazo_izq", pieza_granadero_visera: "mov_cabeza", pieza_granadero_tambor: "mov_torso", pieza_granadero_cinturon: "pelvis" };
    for (const [p, seg] of Object.entries(want)) expect(node(p)?.parent?.name, p).toBe(seg);
  });
  it("≤4.000 triángulos, sin texturas, los 5 materiales del contrato (mat_visor emisivo)", () => {
    let tris = 0; const mats = new Set<string>();
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
      for (const mt of ([] as THREE.Material[]).concat(m.material)) { mats.add(mt.name); expect((mt as THREE.MeshStandardMaterial).map ?? null).toBeNull(); }
    });
    expect(tris).toBeLessThanOrEqual(4000); expect(tris).toBeGreaterThan(2500);
    expect([...mats].sort()).toEqual([...MATERIALS].sort());
    let visor: THREE.MeshStandardMaterial | null = null;
    gltf.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).name === "mat_visor") visor = m.material as THREE.MeshStandardMaterial; });
    expect(visor!.emissive.getHex()).not.toBe(0);
  });
  it("1,90 m apoyado en el suelo, mirando a +X (visor y cañón delante)", () => {
    gltf.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(gltf.scene);
    expect(b.min.y).toBeGreaterThan(-0.01); expect(b.min.y).toBeLessThan(0.01);
    expect(b.max.y).toBeGreaterThan(1.87); expect(b.max.y).toBeLessThan(1.93);
    const visor = new THREE.Box3().setFromObject(node("mov_cabeza")).getCenter(new THREE.Vector3());
    expect(new THREE.Box3().setFromObject(node("mov_cabeza")).max.x).toBeGreaterThan(0.15); expect(visor.y).toBeGreaterThan(1.6);
  });
});

describe("granadero piloto: clips", () => {
  it("5 clips con su nombre y duración, animando los 11 segmentos; idle y andar cierran el bucle", () => {
    expect(gltf.animations.map((c) => c.name).sort()).toEqual(Object.keys(CLIPS).sort());
    for (const c of gltf.animations) {
      const [lo, hi, loop] = CLIPS[c.name];
      expect(c.duration, c.name).toBeGreaterThanOrEqual(lo); expect(c.duration, c.name).toBeLessThanOrEqual(hi);
      const animated = new Set(c.tracks.map((t) => t.name.split(".")[0]));
      for (const s of SEGMENTS) expect(animated.has(s), `${c.name}: ${s}`).toBe(true);
      if (loop) for (const t of c.tracks) {
        const n = t.getValueSize(), v = t.values;
        for (let i = 0; i < n; i++) expect(Math.abs(v[i] - v[v.length - n + i]), `${c.name} ${t.name}`).toBeLessThan(1e-3);
      }
    }
  });
  it("continuidad medida: en todos los fotogramas de todos los clips cada articulación sigue unida a su segmento (≤2 cm)", () => {
    const boxes = new Map(SEGMENTS.map((s) => [s, ownBox(node(s))]));
    const mixer = new THREE.AnimationMixer(gltf.scene);
    for (const c of gltf.animations) {
      mixer.stopAllAction(); const a = mixer.clipAction(c); a.play();
      for (let t = 0; t <= c.duration + 1e-6; t += 1 / 30) {
        mixer.setTime(t); gltf.scene.updateMatrixWorld(true);
        for (const [child, parent] of JOINTS) {
          const p = node(parent).worldToLocal(node(child).getWorldPosition(new THREE.Vector3()));
          expect(boxes.get(parent)!.distanceToPoint(p), `${c.name} t=${t.toFixed(2)} ${child}→${parent}`).toBeLessThanOrEqual(0.02);
        }
      }
      a.stop();
    }
  });
  it("pies: en idle apoyados (±2 cm) y andando no se hunden más de 6 cm; al caer no atraviesa el suelo (≤8 cm) y acaba tendido", () => {
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const feet = (t: number, c: THREE.AnimationClip) => {
      mixer.stopAllAction(); mixer.clipAction(c).play(); mixer.setTime(t); gltf.scene.updateMatrixWorld(true);
      return Math.min(...["mov_espinilla_der", "mov_espinilla_izq"].map((s) => new THREE.Box3().setFromObject(node(s)).min.y));
    };
    const clip = (n: string) => gltf.animations.find((c) => c.name === n)!;
    for (let t = 0; t < 2.4; t += 0.2) expect(Math.abs(feet(t, clip("idle")))).toBeLessThan(0.02);
    let lowest = 1; for (let t = 0; t < 1; t += 1 / 30) lowest = Math.min(lowest, feet(t, clip("andar")));
    expect(lowest).toBeGreaterThan(-0.06);
    feet(clip("caer").duration - 1e-3, clip("caer")); // (setTime(duración) con bucle vuelve al fotograma 0)
    expect(node("mov_cabeza").getWorldPosition(new THREE.Vector3()).y).toBeLessThan(0.5);
    const c = clip("caer"); mixer.stopAllAction(); mixer.clipAction(c).play();
    for (let t = 0; t < c.duration; t += 1 / 30) { mixer.setTime(t); gltf.scene.updateMatrixWorld(true); expect(new THREE.Box3().setFromObject(gltf.scene).min.y, `caer t=${t.toFixed(2)}`).toBeGreaterThan(-0.08); }
  });
  it("atacar: el lanzagranadas del antebrazo derecho llega a apuntar al frente", () => {
    const mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(gltf.animations.find((c) => c.name === "atacar")!).play();
    mixer.setTime(0.3); gltf.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(node("pieza_granadero_lanzagranadas"));
    expect(b.max.x).toBeGreaterThan(0.45); // (en reposo cuelga junto a la pierna, x < 0,2)
    expect(b.getCenter(new THREE.Vector3()).y).toBeGreaterThan(1.1);
  });
});
