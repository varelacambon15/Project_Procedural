import { expect, it } from "vitest";
import { Matrix4 } from "three";
import { ajustarDedos, type GripSolid } from "../src/game/gripclear";

it("mejora el contacto sin cambiar la palma ni penetrar el plano", () => {
  const solid = { dist: (x: number) => x } as GripSolid;
  const poses = [.013,.008,.01].map((x,i) => ({ ang: [i * .06], pts: [x,0,0] }));
  const job = { poses, radius: .01, contact: .5, want: [0], stray: 0 };
  const pick = [poses[0], poses[0], poses[0]];
  ajustarDedos(solid, [job, job, {...job, contact: 0}], pick, new Matrix4().elements);
  expect(pick).toEqual([poses[0],poses[2],poses[0]]);
});
