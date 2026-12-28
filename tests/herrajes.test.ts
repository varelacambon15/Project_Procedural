import { expect, it } from "vitest";
import { Group, Mesh, Vector3 } from "three";
import { herrajes } from "../src/weapons/herrajes";
import { cerrojoDe } from "../src/game/corredera";
import type { AssembledWeapon } from "../src/weapons/assembler";

it("el pomo viaja con el cerrojo de precisión", () => {
  const id="x-k-tundra-7", object=new Group();
  herrajes(object,id);
  const model={muzzle:new Vector3(0,.026,0),parts:[{role:"receiver",from:{id},object}]} as AssembledWeapon;
  const bolt=cerrojoDe(model,new Vector3(-.19,.007,.051));
  expect(bolt?.o.getObjectByName("herraje")).toBeTruthy();
});
it("cada conjunto lateral ocupa una malla", () => {
  for(const id of ["x-p5-mg4hk","x-t-zorro"]) {
    const node=new Group();
    herrajes(node,id);
    expect(node.children).toHaveLength(1);
    expect((node.children[0] as Mesh).geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
  }
});
