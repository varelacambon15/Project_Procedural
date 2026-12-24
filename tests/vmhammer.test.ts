import { describe, expect, it } from "vitest";
import { Bone, Group, Vector3 } from "three";
import { cockPhase, cockThumb } from "../src/game/vmhammer";

describe("amartillado de acción simple", () => {
  it("apoya antes del clic a los 220 ms y descansa a los 420 ms", () => {
    expect(cockPhase(0).weight).toBe(0);
    expect(cockPhase(0.155)).toEqual({ weight: 1, pull: 0 });
    expect(cockPhase(0.22)).toEqual({ weight: 1, pull: 1 });
    expect(cockPhase(0.42).weight).toBeCloseTo(0);
  });

  it("mueve solo el pulgar de los dos armazones compatibles", () => {
    for (const id of ["x-p3-rev-45lc", "x-p5-magnum", "x-p4-nagant"]) {
      const group = new Group();
      const thumb = [new Bone(), new Bone(), new Bone()];
      group.add(thumb[0]); thumb[0].add(thumb[1]); thumb[1].add(thumb[2]);
      thumb[1].position.x = 0.032; thumb[2].position.x = 0.024;
      cockThumb(id, 0.22, thumb, group, new Vector3(0.07, 0.045, 0));
      expect(thumb[0].quaternion.w < 1).toBe(id !== "x-p4-nagant");
      expect(thumb[0].position.length()).toBe(0);
      expect(thumb[0].quaternion.length()).toBeCloseTo(1);
    }
  });
});

it("sigue el pivote móvil sin alterar la palma ni el martillo", () => {
  const group = new Group(), hammer = new Group();
  hammer.name = "mov_martillo";
  group.add(hammer);
  group.position.set(1, 2, 3);
  group.rotation.y = 0.6;
  const thumb = [new Bone(), new Bone(), new Bone()];
  group.add(thumb[0]); thumb[0].add(thumb[1]); thumb[1].add(thumb[2]);
  thumb[1].position.x = 0.032; thumb[2].position.x = 0.024;
  hammer.position.set(0.06, 0.024, 0);
  for (const angle of [0, 0.62]) {
    hammer.rotation.z = angle;
    thumb.forEach(bone => bone.quaternion.identity());
    const point = hammer.localToWorld(new Vector3(-0.018, 0.024, 0));
    const distance = () => thumb[2].getWorldPosition(new Vector3()).lerp(thumb[1].getWorldPosition(new Vector3()), -0.79).distanceTo(point);
    const before = distance();
    cockThumb("x-p3-rev-45lc", 0.18, thumb, group, new Vector3());
    expect(distance()).toBeLessThan(before);
    expect(hammer.rotation.z).toBe(angle);
    expect(thumb[0].position.length()).toBe(0);
  }
});
