import { it, expect } from "vitest";
import { Group, Mesh } from "three";
import { cantonera, placaLateral } from "../src/weapons/cantonera";
import perfiles from "../src/weapons/cantoneras.json";

it("conserva una sola malla por cantonera y coordenadas finitas", () => {
  for (const id of Object.keys(perfiles)) {
    const group = new Group();
    cantonera(group,id);
    expect(group.children).toHaveLength(1);
    const m = group.children[0] as Mesh;
    expect(m.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
  }
});
it("deja intactos los donantes sin perfil y reúne las placas laterales", () => {
  const g = new Group();
  cantonera(g,"otro");
  expect(g.children).toHaveLength(0);
  placaLateral(g);
  expect(g.children).toHaveLength(1);
});
