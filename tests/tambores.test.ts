import { expect, it } from "vitest";
import { Mesh } from "three";
import { ejeTambor } from "../src/game/corredera";
import { tamborNuevo } from "../src/weapons/tambores";

it.each([["x-rev-h", .02605], ["x-p5-magnum", .0289]] as const)("centra el giro de %s", (id, y) => {
  const geo = tamborNuevo(id);
  const axis = ejeTambor(new Mesh(geo));
  expect(axis?.y).toBeCloseTo(y, 5);
  expect(axis?.z).toBeCloseTo(0, 5);
  expect(geo.attributes.position.count / 3).toBeLessThan(2200);
});
