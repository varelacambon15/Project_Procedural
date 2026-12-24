// Pose de los puños (19/12, nota del usuario «arregla los puños, que se ven deformes y mal»): medida sobre el esqueleto
// real del guante (`brazo_v2_*.glb`, sin WebGL) con `Gun` sin arma. En reposo y durante todo el golpe: muñeca recta,
// guardia de boxeo (palmas hacia dentro, nudillos arriba), golpe con nudillos al frente, pulgar cruzado por fuera de
// índice y corazón sin tocarlos y antebrazo entrando por la esquina inferior de su lado.
import "./fakedom";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { armV2Ready } from "../src/game/arms";
import { VM_FOV } from "../src/game/anim";
import { VM_BACK } from "../src/game/vmfit";
import { punchPhase } from "../src/game/fistTuner";
import { Gun, type Control } from "../src/game/gun";

// Los GLB del brazo se leen del disco (en el juego los pide el cargador por URL)
vi.spyOn(GLTFLoader.prototype, "loadAsync").mockImplementation(async function (this: GLTFLoader, url: string) {
  const f = readFileSync(new URL(`../assets/${url.replace("./", "")}`, import.meta.url));
  return this.parseAsync(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength), "");
});

const DT = 1 / 60;
const deg = THREE.MathUtils.radToDeg;
type Bones = Record<string, THREE.Bone>;

async function rig() {
  const v2 = await armV2Ready();
  expect(v2.left && v2.right).toBeTruthy();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100); // en el origen: su espacio = el del mundo
  scene.add(camera);
  const gun = new Gun(camera, scene, { assemble: async () => null } as never, [], { dummies: () => [], onShot: () => {}, onHit: () => 0 } as never);
  const ctrl = (fire = false): Control => ({ fire, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false });
  for (let i = 0; i < 120; i++) gun.update(DT, ctrl()); // guardia asentada
  const st = gun as unknown as { arms: { right: { b: Bones }; left: { b: Bones } }; punchT: number; punchDur: number; punchSide: number };
  return { gun, ctrl, st, camera };
}

/** Medidas de un puño en el espacio de la cámara (hueso `hand`: +Y hacia los dedos, +Z hacia la palma). */
function measure(b: Bones, side: 1 | -1) {
  b.hand.updateWorldMatrix(true, true);
  const P = (n: string) => b[n].getWorldPosition(new THREE.Vector3());
  const q = b.hand.getWorldQuaternion(new THREE.Quaternion()), wrist = P("hand");
  const fore = wrist.clone().sub(P("fore")).normalize(); // codo → muñeca
  const knuckles = new THREE.Vector3(0, 1, 0).applyQuaternion(q); // muñeca → nudillos (eje de los metacarpianos)
  const palm = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  // Marco local de la mano sin la escala del puño (metros del guante)
  const inv = b.hand.matrixWorld.clone().invert();
  const L = (v: THREE.Vector3) => v.clone().applyMatrix4(inv);
  const tipOf = (d: string, len: number) => { const p3 = P(`${d}_3`), p2 = P(`${d}_2`); return p3.clone().add(p3.clone().sub(p2).normalize().multiplyScalar(len * b.hand.scale.x)); };
  const chain = (d: string, len: number) => [P(`${d}_1`), P(`${d}_2`), P(`${d}_3`), tipOf(d, len)].map(L);
  const thumb = [P("thumb_1"), P("thumb_2"), P("thumb_3"), tipOf("thumb", 0.026)].map(L);
  const fingers = ["index", "middle", "ring"].map((d) => chain(d, 0.022));
  const samples = (c: THREE.Vector3[]) => c.slice(0, -1).flatMap((p, i) => [0, 0.25, 0.5, 0.75].map((t) => p.clone().lerp(c[i + 1], t))).concat(c.slice(-1));
  const fingerPts = fingers.flatMap(samples);
  const gap = Math.min(...samples(thumb.slice(1)).map((s) => Math.min(...fingerPts.map((f) => f.distanceTo(s)))));
  // Pantalla del viewmodel (cámara retrasada VM_BACK, FOV propio): coordenadas normalizadas −1..1
  const t = Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
  const ndc = (v: THREE.Vector3) => { const z = v.z - VM_BACK; return { x: v.x / -z / t / (16 / 9), y: v.y / -z / t, z }; };
  return { side, wristDeg: deg(fore.angleTo(knuckles)), knuckles, palm, thumbTip: thumb[3], thumbIp: thumb[2], index: fingers[0], middle: fingers[1], gap, elbow: ndc(P("fore")), wrist: ndc(wrist) };
}

function expectFist(m: ReturnType<typeof measure>, what: string) {
  const tag = `${what} (${m.side > 0 ? "derecha" : "izquierda"})`;
  expect(m.wristDeg, `${tag}: muñeca recta`).toBeLessThan(15);
  expect(m.palm.x * m.side, `${tag}: palma hacia dentro`).toBeLessThan(-0.3);
  // Pulgar doblado y cruzado por fuera (lado palma) de las falanges medias de índice y corazón: la articulación sobre
  // el índice y la punta sobre el corazón, por detrás de los nudillos y sin tocar ningún dedo
  const { thumbTip: tip, thumbIp: ip, index: ix, middle: mx } = m;
  const lo = Math.min(ix[1].x, mx[1].x) - 0.006, hi = Math.max(ix[1].x, mx[1].x) + 0.006;
  expect(tip.x, `${tag}: punta del pulgar entre índice y corazón`).toBeGreaterThan(lo);
  expect(tip.x, `${tag}: punta del pulgar entre índice y corazón`).toBeLessThan(hi);
  expect(Math.abs(ip.x - ix[1].x), `${tag}: el pulgar pasa por encima del índice`).toBeLessThan(0.008);
  expect(Math.abs(tip.x - mx[1].x), `${tag}: y cruza hacia el corazón`).toBeLessThan(Math.abs(ip.x - mx[1].x) - 0.01);
  for (const p of [tip, ip]) {
    expect(p.z - Math.max(ix[2].z, mx[2].z), `${tag}: pulgar por fuera de los dedos`).toBeGreaterThan(0.012);
    expect(p.y, `${tag}: pulgar detrás de los nudillos`).toBeLessThan(Math.min(ix[1].y, mx[1].y) - 0.01);
    expect(p.y, `${tag}: pulgar a la altura de las falanges medias`).toBeGreaterThan(Math.min(ix[2].y, mx[2].y) - 0.015);
  }
  expect(m.gap, `${tag}: el pulgar no atraviesa los dedos`).toBeGreaterThan(0.015);
}

describe("puños: pose medida sobre el esqueleto del guante", () => {
  it("en reposo: muñeca recta, nudillos al frente, palma dentro/abajo, pulgar cruzado y antebrazo desde abajo", async () => {
    const { st } = await rig();
    for (const side of [1, -1] as const) {
      const m = measure(side > 0 ? st.arms.right.b : st.arms.left.b, side);
      expectFist(m, "reposo");
      expect(m.palm.x * m.side, "reposo: palmas mirándose").toBeLessThan(-0.6);
      expect(m.palm.z, "reposo: palma en diagonal hacia la cámara (se ven dedos y pulgar)").toBeGreaterThan(0.1);
      expect(m.knuckles.y, "reposo: nudillos arriba").toBeGreaterThan(0.5);
      expect(m.knuckles.z, "reposo: y algo al frente").toBeLessThan(-0.3);
      expect(m.wrist.x * side, "la muñeca, en la mitad de su lado").toBeGreaterThan(0.2);
      expect(m.elbow.y, "el codo, fuera por debajo de la pantalla").toBeLessThan(-1);
      expect(m.elbow.x * side, "el codo, de su lado").toBeGreaterThan(0);
    }
  });

  it("durante el golpe (izquierdo y derecho): muñeca recta y nudillos al blanco en todo el recorrido", async () => {
    const { gun, ctrl, st } = await rig();
    const sides = new Set<number>();
    for (let n = 0; n < 2; n++) {
      gun.update(DT, ctrl(true));
      let peak = false;
      for (let i = 0; i < 60 && st.punchT > 0; i++) {
        const side = st.punchSide as 1 | -1, b = side > 0 ? st.arms.right.b : st.arms.left.b;
        const m = measure(b, side);
        expect(m.wristDeg).toBeLessThan(15);
        expect(m.knuckles.z).toBeLessThan(-0.5); // (de la guardia, nudillos arriba-al frente, al golpe)
        const k = st.punchT / st.punchDur;
        if (!peak && k > 0.26 && k < 0.4) { peak = true; sides.add(side); expectFist(m, "golpe"); expect(m.knuckles.z, "golpe: nudillos al blanco").toBeLessThan(-0.7); expect(m.palm.y, "golpe: palma hacia abajo").toBeLessThan(-0.3); }
        gun.update(DT, ctrl());
      }
      expect(peak).toBe(true);
      for (let i = 0; i < 4; i++) gun.update(DT, ctrl()); // (enfriamiento corto: el siguiente entra en la ventana del combo)
    }
    expect(sides.size).toBe(2); // el combo alterna los puños
  });
});

describe("puños: ritmo del golpe", () => {
  it("carga, contacto antes de resolverse el daño (k = 0,28), clavada y vuelta a cero sin saltos", () => {
    for (const step of [1, 2, 3] as const) {
      expect(punchPhase(step, 0).ext).toBe(0); expect(punchPhase(step, 0.06).wind).toBeGreaterThan(0.6); expect(punchPhase(step, 0.06).ext).toBe(0);
      expect(punchPhase(step, 0.28).ext).toBe(1); expect(punchPhase(step, 0.38).ext).toBe(1); expect(punchPhase(step, 0.999).ext).toBeLessThan(0.01); expect(punchPhase(step, 0.999).back).toBeLessThan(0.05);
      for (let k = 0.41, a = punchPhase(step, 0.4).ext; k < 1; k += 0.01) { const e = punchPhase(step, k).ext; expect(e).toBeLessThanOrEqual(a + 1e-9); expect(a - e).toBeLessThan(0.06); a = e; }
    }
  });
});
