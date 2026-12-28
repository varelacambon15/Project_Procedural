// Brazos v2 (encargo 67): IK de dos huesos real con estiramiento limitado y límite de muñeca.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { Arms,
  ARM_V2,
  ARM_V2_STRETCH,
  ARM_V2_LENGTHS,
  ARM_CLEAR_DEPTH,
  ARM_CLEAR_Z,
  ADS_SUPPORT_DROP,
  GRIP_MAX_ANG,
  ABD_MAX,
  splayLibre,
  Hand,
  PALM_HALF,
  WRIST_DEV,
  WRIST_FLEX,
  buildGripFrame,
  clampWrist,
  forearmNearView,
  measureGripSection,
  sectionDist,
  solveArm2,
  solveArmV2,
  supportWithdrawal,
  supportHandPoints,
  supportGripCurl,
  aimConePenetration,
  reachBack,
  SUPPORT_REACH,
  SUPPORT_REACH_ANCHOR,
  wristAngles,
  type Curl,
} from "../src/game/arms";
import { VM_BACK } from "../src/game/vmfit";
import { VM_FOV } from "../src/game/anim";
import { handgunSupportAnchor, sampleSupportSegment, supportParameter, type SupportSegment } from "../src/weapons/grip";

const S = new THREE.Vector3(0.22, -0.4, 0.04); // hombro derecho v2 (espacio de cámara)
const POLE = new THREE.Vector3(0.55, -0.9, 1).normalize();
const NAT = ARM_V2_LENGTHS.upper + ARM_V2_LENGTHS.fore; // 0,57 m hasta la muñeca

describe("arms v2: IK de dos huesos (solveArm2)", () => {
  it("alcanza el objetivo con error < 1 mm cuando está a alcance", () => {
    const targets = [
      new THREE.Vector3(0.16, -0.14, -0.35), // empuñadura de pistola
      new THREE.Vector3(-0.1, -0.25, -0.5), // guardamanos
      new THREE.Vector3(0.05, -0.3, -0.45),
      new THREE.Vector3(0.3, -0.2, -0.3),
      new THREE.Vector3(-0.05, -0.45, -0.3),
    ];
    for (const t of targets) {
      const d = t.distanceTo(S);
      if (d > NAT) continue;
      const { wrist, elbow, stretch } = solveArm2(S, t, POLE);
      expect(stretch).toBe(1);
      expect(wrist.distanceTo(t)).toBeLessThan(0.001); // la muñeca llega al objetivo
      expect(elbow.distanceTo(S)).toBeLessThan(0.001 + ARM_V2_LENGTHS.upper); // brazo 0,30 sin estirar
      expect(Math.abs(elbow.distanceTo(S) - ARM_V2_LENGTHS.upper)).toBeLessThan(0.001);
      expect(Math.abs(wrist.distanceTo(elbow) - ARM_V2_LENGTHS.fore)).toBeLessThan(0.001);
    }
  });

  it("no estira los huesos más de un 4 %", () => {
    for (const t of [new THREE.Vector3(0.1, -0.2, -0.7), new THREE.Vector3(-0.3, -0.1, -1.2), new THREE.Vector3(0, 0, -3)]) {
      const { elbow, stretch } = solveArm2(S, t, POLE);
      expect(stretch).toBeLessThanOrEqual(1 + ARM_V2_STRETCH + 1e-9);
      expect(elbow.distanceTo(S) / ARM_V2_LENGTHS.upper).toBeLessThanOrEqual(1 + ARM_V2_STRETCH + 1e-9);
    }
  });

  it("con el objetivo fuera de alcance la longitud total ≤ 0,57·1,04", () => {
    for (const t of [new THREE.Vector3(0.1, -0.2, -0.9), new THREE.Vector3(-0.5, -0.2, -1.5), new THREE.Vector3(2, 1, -4)]) {
      const { wrist, elbow, stretch } = solveArm2(S, t, POLE);
      expect(stretch).toBe(1 + ARM_V2_STRETCH);
      expect(wrist.distanceTo(S)).toBeLessThanOrEqual(NAT * (1 + ARM_V2_STRETCH) + 1e-9); // 0,57·1,04
      expect(wrist.distanceTo(elbow)).toBeLessThanOrEqual(ARM_V2_LENGTHS.fore * (1 + ARM_V2_STRETCH) + 1e-9);
      // la mano se queda en la dirección del objetivo (llega hasta donde puede)
      const dir = t.clone().sub(S).normalize();
      expect(wrist.clone().sub(S).normalize().dot(dir)).toBeGreaterThan(0.999);
    }
  });
});

describe("arms v2: límite de muñeca (clampWrist)", () => {
  const flexDev = (q: THREE.Quaternion) => wristAngles(q);
  it("respeta flexión ±55° y desviación ±35°", () => {
    const big = [
      new THREE.Euler(2.5, 0, 0),
      new THREE.Euler(-2.5, 0.4, 0),
      new THREE.Euler(0, 0, 1.9),
      new THREE.Euler(2.2, 0.8, -1.7),
      new THREE.Euler(3.1, -1.2, 2.6),
    ];
    for (const e of big) {
      const q = new THREE.Quaternion().setFromEuler(e);
      const { flex, dev } = flexDev(clampWrist(q));
      expect(Math.abs(flex)).toBeLessThanOrEqual(WRIST_FLEX + 1e-6);
      expect(Math.abs(dev)).toBeLessThanOrEqual(WRIST_DEV + 1e-6);
    }
  });
  it("conserva lo que cabe dentro de los límites y el giro sobre el antebrazo", () => {
    const inFlex = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(40));
    expect(Math.abs(flexDev(clampWrist(inFlex)).flex - THREE.MathUtils.degToRad(40))).toBeLessThan(1e-6);
    const inDev = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(-30));
    expect(Math.abs(flexDev(clampWrist(inDev)).dev + THREE.MathUtils.degToRad(30))).toBeLessThan(1e-6);
    const twist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.2);
    expect(Math.abs(flexDev(clampWrist(twist)).twist - 1.2)).toBeLessThan(1e-6); // el giro no se limita
  });
});

// ---------- Agarre por geometría (encargo 68): la mano rodea la sección real de la malla ----------
/** Nube de puntos de la superficie de un cilindro de radio `r` y eje Y (como una empuñadura redonda). */
function cylinderPts(r: number, h = 0.1): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    for (let k = 0; k <= 8; k++) out.push(new THREE.Vector3(Math.cos(a) * r, -h / 2 + (h * k) / 8, Math.sin(a) * r));
  }
  return out;
}
/** Nube de puntos de la superficie de una caja (sección `w` × `d` en X/Z, eje Y). */
function boxPts(w: number, d: number, h = 0.1): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let k = 0; k <= 4; k++) {
    const y = -h / 2 + (h * k) / 4;
    for (let i = 0; i <= 8; i++) {
      const u = -w / 2 + (w * i) / 8, v = -d / 2 + (d * i) / 8;
      out.push(new THREE.Vector3(u, y, -d / 2), new THREE.Vector3(u, y, d / 2));
      out.push(new THREE.Vector3(-w / 2, y, v), new THREE.Vector3(w / 2, y, v));
    }
  }
  return out;
}

/** Pone una mano procedural sobre su anclaje y devuelve la distancia firmada de sus falanges a la sección. */
function gripHand(pts: THREE.Vector3[], palm: THREE.Vector3) {
  const section = measureGripSection(pts, new THREE.Vector3(), new THREE.Vector3(0, 1, 0), palm, 0.015);
  expect(section).not.toBeNull();
  const s = section!;
  const frame = buildGripFrame(s, 1);
  const root = new THREE.Group();
  const hand = new Hand(root, 1, false);
  hand.g.position.copy(frame.pos);
  hand.g.quaternion.copy(frame.orient);
  root.updateMatrixWorld(true);
  const fit = hand.fitGrip((p) => sectionDist(s, p));
  // (aplica el resultado como lo hará `Curl.phal`: la mano ya queda cerrada sobre la sección)
  hand.set({ pos: frame.pos, orient: frame.orient, curl: { fingers: [1, 1, 1, 1], thumb: 1, phal: fit.phal, thumbPhal: fit.thumbPhal } }, 1);
  root.updateMatrixWorld(true);
  const tips: number[][] = [], joints: number[][] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let f = 0; f < 4; f++) {
    hand.tipWorlds(f, v);
    tips.push(v.map((p) => sectionDist(s, p)));
    joints.push(hand.fingers[f].map((j) => sectionDist(s, j.getWorldPosition(new THREE.Vector3()))));
  }
  const thumbTips = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  hand.tipWorlds(0, thumbTips, true);
  return { fit, tips, joints, thumb: thumbTips.map((p) => sectionDist(s, p)), section: s };
}

describe("arms v2: agarre por geometría (encargo 68)", () => {
  it("cilindro Ø 3 cm: las yemas quedan a ≤ 4 mm de la superficie y ninguna falange lo atraviesa", () => {
    const { tips, joints, fit } = gripHand(cylinderPts(0.015), new THREE.Vector3(0, 0, 1));
    for (const f of tips) expect(Math.abs(f[2])).toBeLessThanOrEqual(0.004); // la yema (punta de la distal)
    for (const f of tips) for (const d of f) expect(d).toBeGreaterThan(-0.002); // ni una punta dentro
    for (const f of joints) for (const d of f) expect(d).toBeGreaterThan(-0.002); // ni una articulación dentro
    // (cada falange con su ángulo, dentro de los topes)
    for (const a of fit.phal) if (a) for (let k = 0; k < a.length; k++) expect(a[k]).toBeLessThanOrEqual(GRIP_MAX_ANG[k] + 1e-6);
  });

  it("caja 3×6 cm: las yemas quedan a ≤ 4 mm de la superficie y ninguna falange la atraviesa", () => {
    const { tips, joints } = gripHand(boxPts(0.03, 0.06), new THREE.Vector3(1, 0, 0)); // (palma en la cara de 6 cm, dedos alrededor del ancho de 3)
    for (const f of tips) expect(Math.abs(f[2])).toBeLessThanOrEqual(0.004);
    for (const f of tips) for (const d of f) expect(d).toBeGreaterThan(-0.002);
    for (const f of joints) for (const d of f) expect(d).toBeGreaterThan(-0.002);
  });
});

// ---------- Encargo 68d: al apuntar, el brazo de apoyo no entra en el cono de la mira ----------
/** Marco del hueso `hand` en reposo, leído del GLB del brazo (cadena de rotaciones hasta la escena), como hace `ArmV2`. */
function glbHandRestQ(file: string): THREE.Quaternion {
  const b = readFileSync(new URL(file, import.meta.url));
  const len = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + len).toString("utf8")) as { nodes: { name: string; rotation?: number[]; children?: number[] }[] };
  const parent = new Map<number, number>();
  json.nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)));
  const q = (n: { rotation?: number[] }) => new THREE.Quaternion(...((n.rotation ?? [0, 0, 0, 1]) as [number, number, number, number]));
  let o = json.nodes.findIndex((n) => n.name === "hand");
  expect(o).toBeGreaterThanOrEqual(0);
  const out = q(json.nodes[o]);
  for (let p = parent.get(o); p !== undefined; p = parent.get(o)) { out.premultiply(q(json.nodes[p])); o = p; }
  return out;
}
/** Cámara del viewmodel (como main.ts): FOV propio, retrasada `VM_BACK`, plano cercano 0,02. */
const TAN_VM = Math.tan(THREE.MathUtils.degToRad(VM_FOV / 2));
/** Distancia al centro de pantalla de un punto (espacio de la cámara) en fracciones del ALTO, y su profundidad. */
function screenDist(p: THREE.Vector3, aspect: number): { d: number; depth: number } {
  const depth = VM_BACK - p.z;
  return { depth, d: Math.hypot(p.x / (depth * TAN_VM * aspect) / 2, p.y / (depth * TAN_VM) / 2) };
}
/** Marco del arma al apuntar (espacio de la cámara): +X boca → −Z, +Y arriba → +Y, +Z derecha → +X. */
const Q_ADS = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
/** Superficie de una barra a lo largo de X (sección `h` en Y × `w` en Z), centrada en (`cx`, `cy`, 0). */
function barPts(len: number, h: number, w: number, cx: number, cy: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let k = 0; k <= 4; k++) for (let i = 0; i <= 8; i++) {
    const x = cx - len / 2 + (len * k) / 4, u = -w / 2 + (w * i) / 8, v = -h / 2 + (h * i) / 8;
    out.push(new THREE.Vector3(x, cy + v, -w / 2), new THREE.Vector3(x, cy + v, w / 2), new THREE.Vector3(x, cy - h / 2, u), new THREE.Vector3(x, cy + h / 2, u));
  }
  return out;
}
/**
 * Poses ADS medidas en el juego (sonda del 68d): dónde queda el punto de agarre de la mano izquierda en el espacio de la
 * cámara y la sección real que rodea (caja en el espacio del arma: anchura `w` en Z, alto `h` en Y, centro `dy` sobre el
 * punto), con la pista de palma del anclaje que usó el juego.
 */
const ADS_SCENES: Record<string, { at: THREE.Vector3; cam: THREE.Vector3; w: number; h: number; dy: number; palm: THREE.Vector3 }> = {
  // MAC-55-C s17: agarre 5 cm detrás del guardamanos, sobre el cajón (el anclaje más cercano es el del cerrojo)
  escopeta: { at: new THREE.Vector3(-0.024, 0.031, 0), cam: new THREE.Vector3(0, -0.052, -0.084), w: 0.05, h: 0.09, dy: -0.015, palm: new THREE.Vector3(0, 0.333, -0.943) },
  // 799A s38: sobre el guardamanos
  lmg: { at: new THREE.Vector3(0.077, 0.038, 0), cam: new THREE.Vector3(0, -0.137, -0.148), w: 0.055, h: 0.06, dy: 0.02, palm: new THREE.Vector3(0, 0.061, -0.998) },
};
const CURL: Curl["fingers"] = [1.3, 1.3, 1.3, 1.3];
/** Mano izquierda de apoyo en ADS (como gun.ts/geoJob: sección dinámica, dedos por encima, giro de 90° hacia abajo y
 *  retirada `ADS_SUPPORT_DROP` hacia abajo) → brazo v2 resuelto. */
function adsLeftArm(sc: (typeof ADS_SCENES)[string]) {
  const section = measureGripSection(barPts(0.04, sc.h, sc.w, sc.at.x, sc.at.y + sc.dy), sc.at, new THREE.Vector3(1, 0, 0), sc.palm, 0.015, 0.06);
  expect(section).not.toBeNull();
  const frame = buildGripFrame(section!, -1, PALM_HALF, true, Math.PI / 2);
  const t = sc.cam.clone().sub(sc.at.clone().applyQuaternion(Q_ADS)); // el punto de agarre cae donde lo midió el juego
  const pos = frame.pos.clone().applyQuaternion(Q_ADS).add(t).add(new THREE.Vector3(0, -ADS_SUPPORT_DROP, 0));
  const orient = Q_ADS.clone().multiply(frame.orient);
  const sol = solveArmV2(ARM_V2.shoulderL, -1, { pos, orient, curl: { fingers: CURL, thumb: 0.4 } }, ARM_V2.poleL, 1, glbHandRestQ("../assets/equipo3d/brazo_v2_L.glb"));
  const fore = Array.from({ length: 13 }, (_, i) => sol.elbow.clone().lerp(sol.wrist, i / 12));
  return { sol, fore, hand: pos };
}

describe("arms v2: al apuntar el brazo de apoyo no entra en el cono de la mira (encargo 68d)", () => {
  for (const [nombre, sc] of Object.entries(ADS_SCENES)) {
    it(`${nombre}: en ADS ni la palma ni ningún punto del antebrazo izquierdo proyectan a menos del 12 % del alto del centro (960×470 y 1280×720)`, () => {
      const { fore, hand } = adsLeftArm(sc);
      for (const aspect of [960 / 470, 1280 / 720]) for (const p of [...fore, hand]) {
        expect(p.z, "el antebrazo queda delante de la cámara").toBeLessThan(VM_BACK);
        expect(screenDist(p, aspect).d, `punto ${p.toArray().map((x) => x.toFixed(3))}`).toBeGreaterThanOrEqual(0.12);
      }
      // (la mano de apoyo baja con el apuntado: en el costado del arma, a 8 cm de la cámara, tapaba la mira)
      expect(hand.y).toBeLessThan(sc.cam.y - 0.02);
    });
    it(`${nombre}: nada del antebrazo queda a menos de near + 3 cm de la cámara del viewmodel`, () => {
      const { sol, fore } = adsLeftArm(sc);
      for (const p of fore) expect(VM_BACK - p.z).toBeGreaterThanOrEqual(ARM_CLEAR_DEPTH);
      expect(forearmNearView(sol.elbow, sol.wrist)).toBe(false);
      // (el hombro baja y se abre al apuntar: el codo, por debajo de la pantalla)
      expect(sol.shoulder.distanceTo(ARM_V2.shoulderL.clone().add(ARM_V2.adsShoulderL))).toBeLessThan(1e-9);
      expect(screenDist(sol.elbow, 960 / 470).d).toBeGreaterThanOrEqual(0.12);
    });
  }

  it("sin apuntar (ads 0) el hombro y el polo no cambian: la pose de cadera es la de siempre", () => {
    const sc = ADS_SCENES.escopeta;
    const p = { pos: sc.cam.clone(), orient: Q_ADS.clone(), curl: { fingers: CURL, thumb: 0.4 } };
    const rest = glbHandRestQ("../assets/equipo3d/brazo_v2_L.glb");
    const hip = solveArmV2(ARM_V2.shoulderL, -1, p, ARM_V2.poleL, 0, rest), ads = solveArmV2(ARM_V2.shoulderL, -1, p, ARM_V2.poleL, 1, rest);
    expect(hip.shoulder.equals(ARM_V2.shoulderL)).toBe(true);
    expect(ads.shoulder.equals(ARM_V2.shoulderL.clone().add(ARM_V2.adsShoulderL))).toBe(true);
    expect(hip.wrist.distanceTo(ads.wrist)).toBeLessThan(1e-9); // la muñeca es la de la mano: no se mueve
  });

  it("zona próxima: un antebrazo que cruza delante de la cámara dentro del encuadre echa el codo hacia delante (≥ near + 3 cm)", () => {
    // Mano colgando de la muñeca en el centro de la pantalla a 8 cm (el ADS de la escopeta antes del encargo): el codo
    // salía por detrás de la cámara y la manga llenaba la mitad del cuadro
    const x = new THREE.Vector3(0, 0, -1), y = new THREE.Vector3(-0.94, 0.33, 0), z = new THREE.Vector3(0.33, 0.94, 0);
    const p = { pos: new THREE.Vector3(-0.02, -0.006, -0.083), orient: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), curl: { fingers: CURL, thumb: 0.4 } };
    const sol = solveArmV2(ARM_V2.shoulderL, -1, p, ARM_V2.poleL, 0, glbHandRestQ("../assets/equipo3d/brazo_v2_L.glb"));
    expect(sol.elbow.z).toBeLessThanOrEqual(ARM_CLEAR_Z + 1e-12);
    for (let i = 0; i <= 12; i++) { const q = sol.elbow.clone().lerp(sol.wrist, i / 12); expect(VM_BACK - q.z).toBeGreaterThanOrEqual(ARM_CLEAR_DEPTH); }
    expect(forearmNearView(sol.elbow, sol.wrist)).toBe(false);
    // (la muñeca no se mueve: la mano sigue en el arma; solo cambia el codo)
    const w = p.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(p.orient));
    expect(sol.wrist.distanceTo(w)).toBeLessThan(0.001);
  });

  it("zona próxima: tras resolver, ningún antebrazo (izquierdo ni derecho, apuntando o no) cruza delante de la cámara a menos de near + 3 cm", () => {
    const poses = [
      { pos: new THREE.Vector3(0.16, -0.14, -0.35), orient: new THREE.Quaternion() }, // empuñadura de pistola
      { pos: new THREE.Vector3(-0.1, -0.25, -0.5), orient: new THREE.Quaternion() },   // guardamanos
      { pos: new THREE.Vector3(0.2, -0.2, -0.12), orient: new THREE.Quaternion() },    // mano pegada a la cámara, abajo a la derecha
      { pos: new THREE.Vector3(-0.02, 0.0, -0.09), orient: new THREE.Quaternion() },   // mano pegada, en el centro
      { pos: new THREE.Vector3(-0.17, 0.035, -0.2), orient: new THREE.Quaternion() },  // gesto del casco
      { pos: new THREE.Vector3(0.152, -0.103, -0.137), orient: new THREE.Quaternion() }, // empuñadura en cadera (el codo salía por detrás)
    ];
    for (const side of [1, -1] as const) {
      const rest = glbHandRestQ(side < 0 ? "../assets/equipo3d/brazo_v2_L.glb" : "../assets/equipo3d/brazo_v2_R.glb");
      for (const ads of [0, 0.5, 1]) for (const q of poses) {
        const sol = solveArmV2(side < 0 ? ARM_V2.shoulderL : ARM_V2.shoulderR, side, { ...q, curl: { fingers: CURL, thumb: 0.4 } }, side < 0 ? ARM_V2.poleL : ARM_V2.poleR, ads, rest);
        const tag = `lado ${side} ads ${ads} pos ${q.pos.toArray()}`;
        expect(forearmNearView(sol.elbow, sol.wrist), tag).toBe(false);
        for (let i = 0; i <= 12; i++) { const p = sol.elbow.clone().lerp(sol.wrist, i / 12); if (p.z < VM_BACK) expect(VM_BACK - p.z, `${tag} punto ${p.toArray().map((x) => x.toFixed(3))}`).toBeGreaterThanOrEqual(ARM_CLEAR_DEPTH - 1e-6); }
        expect(Number.isFinite(sol.elbow.x + sol.elbow.y + sol.elbow.z + sol.wrist.x)).toBe(true);
        // (el codo no se estira ni se encoge: huesos con su longitud, ± el estiramiento del IK)
        const a = sol.elbow.distanceTo(sol.shoulder) / ARM_V2_LENGTHS.upper, b = sol.elbow.distanceTo(sol.wrist) / ARM_V2_LENGTHS.fore;
        expect(Math.abs(a - sol.stretch), tag).toBeLessThan(1e-6); expect(Math.abs(b - sol.stretch), tag).toBeLessThan(1e-6);
      }
    }
  });
});

describe("arms v2: marco de la mano de apoyo (encargo 68d)", () => {
  /** Guardamanos: barra horizontal (eje X = boca) de 3 × 5 cm; la palma, en su costado izquierdo (−Z). */
  const bar = () => measureGripSection(barPts(0.04, 0.05, 0.03, 0, 0), new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.06, -1), 0.015, 0.06)!;
  const axes = (o: THREE.Quaternion) => ({ wrist: new THREE.Vector3(0, 0, 1).applyQuaternion(o), back: new THREE.Vector3(0, 1, 0).applyQuaternion(o), thumb: new THREE.Vector3(1, 0, 0).applyQuaternion(o) });
  it("sin `fingersUp` la muñeca miraba hacia arriba (la mano colgaba del guardamanos); con él, los dedos por encima y la muñeca hacia abajo", () => {
    const s = bar();
    expect(axes(buildGripFrame(s, -1).orient).wrist.y).toBeGreaterThan(0.9);
    const f = buildGripFrame(s, -1, PALM_HALF, true);
    const a = axes(f.orient);
    expect(a.wrist.y).toBeLessThan(-0.9);     // muñeca hacia abajo → el antebrazo llega desde abajo
    expect(a.back.z).toBeLessThan(-0.9);      // el dorso sigue mirando hacia fuera: la palma, en la misma cara
    expect(f.pos.z).toBeLessThan(-0.015);     // el centro de la palma, a la izquierda del guardamanos
    expect(Math.abs(f.pos.z - (-0.015 - PALM_HALF))).toBeLessThan(0.002); // a ras (holgura de 1 mm)
  });
  it("con `turn` la mano gira sobre el agarre hacia abajo y lo coge por debajo, sin saltos y con el marco ortonormal", () => {
    const s = bar();
    const under = buildGripFrame(s, -1, PALM_HALF, true, Math.PI / 2), a = axes(under.orient);
    expect(a.back.y).toBeLessThan(-0.95);     // el dorso mira al suelo: la palma, bajo el guardamanos
    expect(Math.abs(a.wrist.y)).toBeLessThan(0.1); // muñeca horizontal: nunca hacia arriba
    expect(under.pos.y).toBeLessThan(-0.025); // bajo el guardamanos
    expect(Math.abs(under.pos.y - (-0.025 - PALM_HALF))).toBeLessThan(0.002);
    const m = new THREE.Matrix4().makeBasis(a.thumb, a.back, a.wrist);
    expect(m.determinant()).toBeCloseTo(1, 9);
    // Continuo: entre pasos de 0,3 rad la mano gira < 0,35 rad (ningún volteo de 180° al pasar por abajo)
    let prev = buildGripFrame(s, -1, PALM_HALF, true, 0).orient;
    for (let t = 0.3; t <= Math.PI / 2 + 1e-9; t += 0.3) {
      const q = buildGripFrame(s, -1, PALM_HALF, true, t).orient;
      expect(prev.angleTo(q)).toBeLessThan(0.35);
      prev = q;
    }
  });
  it("el giro no altera la mano derecha de la empuñadura ni los agarres verticales (sin `fingersUp`, `turn` 0)", () => {
    const s = measureGripSection(cylinderPts(0.015), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), 0.015)!;
    const a = buildGripFrame(s, 1), b = buildGripFrame(s, 1, PALM_HALF, true);
    expect(a.orient.angleTo(b.orient)).toBeLessThan(1e-9); // (fingersUp solo actúa si la muñeca mirara arriba)
    const v = measureGripSection(barPts(0.04, 0.04, 0.03, 0, 0), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), 0.015, 0.06)!;
    const c = buildGripFrame(v, -1, PALM_HALF, true);
    expect(axes(c.orient).wrist.y).toBeLessThan(0.1); // empuñadura vertical: la muñeca va hacia la culata, no arriba
  });
});

describe("arms v2: mano de apoyo que sigue agarrando al apuntar (encargo 68e)", () => {
  const rest = () => glbHandRestQ("../assets/equipo3d/brazo_v2_L.glb");
  const pose = (pos: THREE.Vector3) => ({ pos, orient: Q_ADS.clone(), curl: { fingers: CURL, thumb: 0.4 } });
  it("arma larga cuyo antebrazo NO cruza el cono: la mano de apoyo queda a < 2 cm de su ancla", () => {
    const anchor = new THREE.Vector3(-0.05, -0.2, -0.5); // guardamanos largo, bajo y adelantado
    const shoulder = ARM_V2.shoulderL.clone().add(ARM_V2.adsShoulderL);
    const d = supportWithdrawal(pose(anchor), shoulder, ARM_V2.poleL, 1, rest());
    expect(d).toBeLessThan(0.02);
    const sol = solveArmV2(ARM_V2.shoulderL, -1, pose(anchor.clone().add(new THREE.Vector3(0, -d, 0))), ARM_V2.poleL, 1, rest());
    expect(sol.wrist.distanceTo(anchor)).toBeLessThan(0.2); // (la muñeca sigue la mano: el brazo llega al guardamanos)
  });
  it("la retirada nunca pasa del tope y crece sin saltos con el apuntado", () => {
    const sc = ADS_SCENES.escopeta, shoulder = ARM_V2.shoulderL.clone().add(ARM_V2.adsShoulderL);
    let prev = 0;
    for (let k = 0; k <= 10; k++) {
      const d = supportWithdrawal(pose(sc.cam.clone()), shoulder, ARM_V2.poleL, k / 10, rest());
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(ADS_SUPPORT_DROP + 1e-9);
      expect(Math.abs(d - prev)).toBeLessThanOrEqual(ADS_SUPPORT_DROP + 1e-9);
      prev = d;
    }
    expect(supportWithdrawal(pose(sc.cam.clone()), shoulder, ARM_V2.poleL, 0, rest())).toBe(0);
  });
  it("zona próxima: al acercar la mano a la cámara el codo no salta (≤ 3 cm entre pasos de 5 mm; antes del 68e, ~15 cm de golpe)", () => {
    let prev: THREE.Vector3 | null = null, worst = 0, at = '';
    const steps: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const pos = new THREE.Vector3(-0.06, -0.12, -0.45 + i * 0.005);
      const sol = solveArmV2(ARM_V2.shoulderL, -1, pose(pos), ARM_V2.poleL, 0, rest());
      if (prev) { const st = prev.distanceTo(sol.elbow); steps.push(st.toFixed(3)); if (st > worst) { worst = st; at = `z ${pos.z.toFixed(3)} codo ${sol.elbow.toArray().map((x) => x.toFixed(3))}`; } }
      if (process.env.PERFIL) console.log(i, pos.z.toFixed(3), sol.elbow.toArray().map((x) => x.toFixed(3)).join(','), prev ? prev.distanceTo(sol.elbow).toFixed(4) : '');
      prev = sol.elbow.clone();
    }
    expect(worst, `${at} · pasos ${steps.join(" ")}`).toBeLessThan(0.03);
  });
  it("en la cadera (restos de apuntado < 10 %) no hay retirada: la mano no se queda colgando bajo el arma", () => {
    const sc = ADS_SCENES.escopeta, shoulder = ARM_V2.shoulderL.clone().add(ARM_V2.adsShoulderL);
    for (const a of [0, 0.001, 0.05, 0.1]) expect(supportWithdrawal(pose(sc.cam.clone()), shoulder, ARM_V2.poleL, a, rest())).toBe(0);
  });
  it("ancla fuera de alcance (ametralladora): la mano se desliza hacia la cámara hasta donde llega el brazo", () => {
    const sh = ARM_V2.shoulderL.clone(), far = pose(new THREE.Vector3(0.16, -0.17, -0.71));
    const q = reachBack(far, sh);
    const wrist = q.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(q.orient));
    expect(wrist.distanceTo(sh)).toBeCloseTo(SUPPORT_REACH, 4);
    expect(q.pos.x).toBe(far.pos.x); expect(q.pos.y).toBe(far.pos.y); // (solo se mueve a lo largo del arma)
    const near = pose(new THREE.Vector3(-0.05, -0.2, -0.3));
    expect(reachBack(near, sh)).toBe(near); // (a alcance: intacta)
  });
});

describe("agarres por anclajes paramétricos (encargo 88)", () => {
  const segment: SupportSegment = {
    start: [0, -0.05, 0], end: [0.5, -0.05, 0], boreY: 0,
    samples: Array.from({ length: 5 }, (_, i) => ({ t: i / 4, center: [i * 0.125, -0.025, 0], bottom: -0.05, top: 0, width: 0.04, height: 0.05 })),
  };
  it("cada clase queda dentro del segmento y bajo el cañón, con palma arriba y dedos al lado derecho", () => {
    for (const type of ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"]) {
      const t = supportParameter(type, "front")!;
      const at = sampleSupportSegment(segment, t).at;
      expect(at[0], type).toBeGreaterThanOrEqual(segment.start[0]); expect(at[0], type).toBeLessThanOrEqual(segment.end[0]);
      const s = measureGripSection(barPts(0.04, 0.05, 0.04, at[0], -0.025), new THREE.Vector3(...at), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))!;
      const frame = buildGripFrame(s, -1), back = new THREE.Vector3(0, 1, 0).applyQuaternion(frame.orient), fingers = new THREE.Vector3(0, 0, -1).applyQuaternion(frame.orient);
      expect(frame.pos.y, type).toBeLessThan(segment.boreY);
      expect(back.y, type).toBeLessThan(-0.95); expect(fingers.z, type).toBeGreaterThan(0.95);
    }
    expect(supportParameter("shotgun", "pump")).toBeNull(); // el bombeo conserva el centro real de su corredera
  });

  it("en ADS ningún punto de la caja del guante entra en el cono; una mano alta sí lo detecta", () => {
    const s = measureGripSection(barPts(0.04, 0.05, 0.04, 0, -0.025), new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))!;
    const frame = buildGripFrame(s, -1), orient = Q_ADS.clone().multiply(frame.orient);
    const rotated = frame.pos.clone().applyQuaternion(Q_ADS), anchor = new THREE.Vector3(0, -0.11, -0.38);
    const p = { pos: rotated.add(anchor.clone().sub(rotated)), orient, curl: { fingers: CURL, thumb: 0.4 } };
    for (const aspect of [960 / 470, 1280 / 720]) expect(aimConePenetration(supportHandPoints(p), aspect)).toBeLessThan(0);
    const bad = { pos: new THREE.Vector3(0, 0, -0.38), orient: Q_ADS.clone(), curl: { fingers: CURL, thumb: 0.4 } };
    expect(aimConePenetration(supportHandPoints(bad))).toBeGreaterThan(0);
  });

  it("pistola y revólver: toda la mano de apoyo queda bajo la corredera y a la izquierda de la de disparo", () => {
    const slideTop = 0.03;
    // La orientación exacta se construye como en gun.ts (dedos y dorso).
    const fingers = new THREE.Vector3(0.72, -0.18, 0.67), back = new THREE.Vector3(-0.18, 0.22, -0.96);
    const z = fingers.clone().normalize().negate(), y = back.clone().sub(z.clone().multiplyScalar(back.dot(z))).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    const orient = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    for (const r of [new THREE.Vector3(0, -0.01, 0), new THREE.Vector3(0.01, -0.08, 0.01)]) {
      const at = new THREE.Vector3(...handgunSupportAnchor([r.x, r.y, r.z], slideTop));
      const p = { pos: at, orient: orient.clone(), curl: { fingers: CURL, thumb: 0.4 } };
      expect(at.z).toBeLessThan(r.z); expect(at.y).toBeLessThan(r.y);
      for (const q of supportHandPoints(p)) expect(q.y).toBeLessThan(slideTop);
    }
  });
});

describe("apoyo 88b: la mano final rodea el guardamanos y no sale del segmento", () => {
  const segment: SupportSegment = {
    start: [0, -0.05, 0], end: [0.5, -0.05, 0], boreY: 0,
    samples: Array.from({ length: 5 }, (_, i) => ({ t: i / 4, center: [i * 0.125, -0.025, 0], bottom: -0.05, top: 0, width: 0.04, height: 0.05 })),
  };
  const cases = [
    { name: "fusil", type: "rifle", support: "front" as const, z: -0.68 },
    { name: "escopeta de bombeo", type: "shotgun", support: "pump" as const, z: -0.65 },
    { name: "francotirador", type: "sniper", support: "front" as const, z: -0.72 },
  ];
  for (const c of cases) it(`${c.name}: alcance < 1,5 cm, dedos cerrados y palma bajo la cara inferior`, () => {
    // La bomba conserva el centro real de su corredera; las otras clases usan su parámetro de apoyo.
    const t = c.support === "pump" ? 0.5 : supportParameter(c.type, c.support)!;
    const { at, section: sc } = sampleSupportSegment(segment, t);
    const s = measureGripSection(barPts(0.04, sc.height, sc.width, at[0], sc.center[1]), new THREE.Vector3(...at), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))!;
    const frame = buildGripFrame(s, -1), fit = {
      phal: [[0, 0, 0], [0.2, 0.1, 0], [1.1, 0.2, 0.1], [0.8, 0, 0]], thumbPhal: [0, 0, 0], thumbTurn: 0,
    };
    for (const sp of [0, 1]) {
      const curl = supportGripCurl(fit, { fingers: CURL, thumb: 0.4 }, sp);
      for (const a of curl.phal!) {
        // (91) La base de los dedos apoya ya en la cara inferior: el suelo de la proximal baja de 1,0 a 0,3 (referencias del usuario).
        expect(a![0], `${c.name}: falange proximal`).toBeGreaterThanOrEqual(0.3);
        for (const x of a!) expect(x, `${c.name}: ningún dedo recto`).toBeGreaterThan(0);
      }
    }
    const orient = Q_ADS.clone().multiply(frame.orient), pos = new THREE.Vector3(0.04, -0.1, c.z);
    const translation = pos.clone().sub(frame.pos.clone().applyQuaternion(Q_ADS));
    const p = { pos, orient, curl: supportGripCurl(fit, { fingers: CURL, thumb: 0.4 }, 0), support: true };
    const rest = glbHandRestQ("../assets/equipo3d/brazo_v2_L.glb");
    const sol = solveArmV2(ARM_V2.shoulderL, -1, p, ARM_V2.poleL, 0, rest);
    const wristTarget = pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(orient));
    expect(sol.wrist.distanceTo(wristTarget), `${c.name}: IK no recorta la muñeca`).toBeLessThan(0.001);
    expect(sol.shoulder.distanceTo(sol.wrist)).toBeLessThanOrEqual(SUPPORT_REACH_ANCHOR + 0.001);
    const actualQ = sol.W_f.clone().multiply(sol.handRel).multiply(rest.clone().invert());
    const actualPalm = sol.wrist.clone().sub(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(actualQ));
    const anchorCam = new THREE.Vector3(...at).applyQuaternion(Q_ADS).add(translation);
    expect(actualPalm.distanceTo(anchorCam), `${c.name}: palma final → punto del segmento`).toBeLessThan(0.015);
    const inv = Q_ADS.clone().invert(), localPalm = actualPalm.clone().sub(translation).applyQuaternion(inv);
    expect(localPalm.y).toBeLessThan(segment.boreY);
    expect(at[1] - localPalm.y, `${c.name}: contacto con cara inferior`).toBeGreaterThan(0);
    expect(at[1] - localPalm.y, `${c.name}: menos de 2 cm de la cara inferior`).toBeLessThan(0.02);
    const localQ = inv.multiply(actualQ), fingers = new THREE.Vector3(0, 0, -1).applyQuaternion(localQ), back = new THREE.Vector3(0, 1, 0).applyQuaternion(localQ);
    expect(fingers.z, `${c.name}: dedos al lado derecho`).toBeGreaterThan(0.85);
    expect(-back.y, `${c.name}: palma hacia arriba`).toBeGreaterThan(0.85);
  });
});

describe("índice libre: sobregiro acotado (17-12)", () => {
  it("hasta 0,4 rad no amplifica el ángulo natural del agarre", () => {
    for (const raw of [0, 0.15, -0.25, 0.4, -0.4]) expect(splayLibre(raw)).toBeCloseTo(raw, 12);
  });
  it("es continua en 0,4 rad (sin el salto de la fórmula anterior)", () => {
    const eps = 1e-4;
    expect(Math.abs(splayLibre(0.4 + eps) - splayLibre(0.4 - eps))).toBeLessThan(3 * eps);
    expect(Math.abs(splayLibre(-0.4 - eps) - splayLibre(-0.4 + eps))).toBeLessThan(3 * eps);
  });
  it("francotirador: sobregiro acotado (≤ 10,3° con el ángulo natural −0,755 rad) y tope ±1,1", () => {
    const raw = -0.7547; // ángulo natural del índice libre en el agarre del francotirador (43,2°)
    const q = splayLibre(raw), extra = Math.abs(q - raw);
    expect(extra).toBeGreaterThan(0.15); // separa la silueta del medio (hueco > 0)
    expect(extra).toBeLessThanOrEqual(0.45 * (Math.abs(raw) - 0.4) + 1e-9);
    expect(extra * 180 / Math.PI).toBeLessThan(10.4); // (antes con 1,45·raw: 19,5°)
    for (const r of [-0.78, -0.72, 0.7, 0.78]) expect(Math.abs(splayLibre(r) - r)).toBeLessThanOrEqual(0.45 * (Math.abs(r) - 0.4) + 1e-9);
    for (let r = -1.4; r <= 1.4; r += 0.01) {
      expect(Math.abs(splayLibre(r))).toBeLessThanOrEqual(1.1 + 1e-12);
      expect(Math.abs(splayLibre(r + 1e-3) - splayLibre(r))).toBeLessThanOrEqual(0.0015 + 1e-9);
    }
    expect(ABD_MAX).toBeGreaterThanOrEqual(1.1);
  });
});

describe("brazos mientras cargan (28/12)", () => {
  it("los provisionales no se ven nunca: ni antes de cargar los nuevos ni después", async () => {
    const cam = new THREE.Object3D(), a = new Arms(cam); const mallas = () => { let n = 0; a.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
    expect(mallas()).toBe(0); expect(a.rightHand).toBeTruthy(); await new Promise((r) => setTimeout(r, 50)); expect(mallas()).toBe(0);
  });
});
