import { expect, it } from "vitest";
import { Group, Mesh } from "three";
import { lomo } from "../src/weapons/lomos";

function count(id: string, seed: number, grip: boolean) {
  const group = new Group();
  group.add(new Mesh());
  lomo(group, id, seed, grip);
  const piece = group.getObjectByName("lomo") as Mesh | undefined;
  if (!piece) return 0;
  const p = piece.geometry.getAttribute("position");
  expect(p.array.every(Number.isFinite)).toBe(true);
  return p.count / 3;
}

it("genera tres relieves repetibles para cada empuñadura", () => {
  for (const id of ["x-p4-cz75", "x-p4-m9"]) {
    const variants = [0, 1, 2].map(seed => count(id, seed, true));
    expect(new Set(variants).size).toBe(3);
    expect(count(id, 3, true)).toBe(variants[0]);
    expect(count(id, 1, false)).toBe(0);
  }
});

it("reserva los nervios de cajón a los dos modelos medidos", () => {
  for (const id of ["x-p4-hk45", "x-t-vison"]) {
    expect(count(id, 8, false)).toBeGreaterThan(0);
    expect(count(id, 8, true)).toBe(0);
  }
  expect(count("otro", 0, false)).toBe(0);
});
