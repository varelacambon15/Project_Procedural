// Mano anclada (encargo 90): el hueso hand conserva el marco pedido; ceden antebrazo y hombro.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ARM_V2, ARM_V2_LENGTHS, blendArmV2, solveArmV2, solveArmV2Anchored, type HandPose } from "../src/game/arms";

const CURL = { fingers: [1, 1, 1, 1] as [number, number, number, number], thumb: 0.5 };
const wristOf = (p: HandPose) => p.pos.clone().add(new THREE.Vector3(0, 0.003, 0.062).applyQuaternion(p.orient));

describe("mano exacta en su punto de agarre (encargo 90)", () => {
  it("posición y orientación del hueso hand son las pedidas con cualquier hombro", () => {
    const restR = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, -0.3, 0.15));
    const restL = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0.25, -0.2));
    const shoulders = [
      new THREE.Vector3(0.22, -0.38, 0.08), new THREE.Vector3(-0.8, -0.1, 0.4),
      new THREE.Vector3(0.7, -0.9, -0.5), new THREE.Vector3(0, 0.4, 0.2),
      new THREE.Vector3(0.02, -0.2, -1.1),
    ];
    for (const side of [1, -1] as const) for (let j = 0; j < 5; j++) {
      const rest = side > 0 ? restR : restL;
      const pose: HandPose = {
        pos: new THREE.Vector3(0.12 * side - j * 0.025, -0.12 - j * 0.035, -0.22 - j * 0.08),
        orient: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3 + j * 0.41, side * (0.4 + j * 0.3), -0.6 + j * 0.37)),
        curl: CURL, anchored: true, support: side < 0,
      };
      for (const shoulder of shoulders) {
        const s = solveArmV2(shoulder, side, pose, side > 0 ? ARM_V2.poleR : ARM_V2.poleL, j / 4, rest);
        const wantedQ = pose.orient.clone().multiply(rest);
        const actualQ = s.W_f.clone().multiply(s.handRel);
        expect(actualQ.angleTo(wantedQ), `orientación lado ${side}, pose ${j}, hombro ${shoulder.toArray()}`).toBeLessThan(1e-7);
        expect(s.wrist.distanceTo(wristOf(pose)), `muñeca lado ${side}, pose ${j}`).toBeLessThan(1e-9);
        expect(s.elbow.distanceTo(s.wrist)).toBeCloseTo(ARM_V2_LENGTHS.fore, 8);
        expect(s.elbow.distanceTo(s.shoulder)).toBeCloseTo(ARM_V2_LENGTHS.upper, 8);
      }
    }
  });

  it("la mezcla termina exactamente en la solución anclada", () => {
    const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0.1, -0.2));
    const pose: HandPose = { pos: new THREE.Vector3(0.15, -0.18, -0.36), orient: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.8, 0.4, -0.3)), curl: CURL, anchored: true };
    const normal = solveArmV2(ARM_V2.shoulderR, 1, { ...pose, anchored: false }, ARM_V2.poleR, 0, rest);
    const anchored = solveArmV2Anchored(ARM_V2.shoulderR, 1, pose, ARM_V2.poleR, 0, rest);
    expect(blendArmV2(normal, anchored, 0)).toBe(normal);
    expect(blendArmV2(normal, anchored, 1)).toBe(anchored);
    const mid = blendArmV2(normal, anchored, 0.5);
    expect(mid.wrist.distanceTo(normal.wrist.clone().lerp(anchored.wrist, 0.5))).toBeLessThan(1e-9);
  });
});
