import { it, expect } from "vitest";
import * as T from "three";
import { agrupaEnReposo, agrupaFijas } from "../src/game/merge";

it("agrupa solo material idéntico y conserva los originales para medir los dedos", () => {
  const root = new T.Group(), mat = new T.MeshStandardMaterial(), g = new T.BoxGeometry();
  const a = new T.Mesh(g, mat), b = new T.Mesh(g, mat), ajena = new T.Mesh(g, mat.clone()), palanca = new T.Mesh(g, mat);
  palanca.name = "mov_palanca";
  b.position.x = 2;
  const fijas = [a,b,ajena,palanca];
  root.add(...fijas);
  agrupaFijas(root, fijas);
  expect(root.children).toHaveLength(5);
  expect(a.visible && b.visible).toBe(true);
  expect(a.material.visible || b.material.visible).toBe(false);
  expect(ajena.material.visible && palanca.material.visible).toBe(true);
  expect(new T.Box3().setFromObject(root.children[4]).max.x).toBeCloseTo(2.5);
  expect(new T.Box3().setFromObject(b).max.x).toBeCloseTo(2.5);
  agrupaEnReposo(root, false);
  expect(a.material).toBe(mat);
  expect(root.children[4].visible).toBe(false);
  agrupaEnReposo(root, true);
  expect(a.material.visible).toBe(false);
});
