// PASO 1 (16/12, encargo de presentación): los humanoides no llevan peana. Se comprueba en tres sitios: los nodos
// del GLB (por nombre y por forma), el muñeco procedural con el que nace un enemigo y qué es exactamente lo que
// apoya en el suelo —aquí: la suela de la bota, que es parte de la espinilla del modelo, no un objeto aparte—.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HUMANOID_SHAPES } from "../src/game/enemymodels";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { buildHumanoid, glb, lado, positions, worldVerts } from "./glb1612";

describe("PASO 1: sin peana en los humanoides", () => {
  it("ningún nodo de los GLB humanoides es una peana (por nombre o por forma: disco ancho y fino en el suelo)", () => {
    const malas: string[] = [];
    for (const shape of HUMANOID_SHAPES) {
      const g = glb(shape);
      const visit = (i: number, padre: THREE.Matrix4) => {
        const n = g.json.nodes[i];
        const m = new THREE.Matrix4().compose(
          n.translation ? new THREE.Vector3().fromArray(n.translation) : new THREE.Vector3(),
          new THREE.Quaternion(n.rotation?.[0] ?? 0, n.rotation?.[1] ?? 0, n.rotation?.[2] ?? 0, n.rotation?.[3] ?? 1),
          n.scale ? new THREE.Vector3().fromArray(n.scale) : new THREE.Vector3(),
        ).premultiply(padre);
        for (const p of g.json.meshes[n.mesh ?? -1]?.primitives || []) {
          const vs = positions(g, p.attributes.POSITION).map((v) => new THREE.Vector3(...v).applyMatrix4(m));
          if (!vs.length) continue;
          const minimo = Math.min(...vs.map((v) => v.y)), maximo = Math.max(...vs.map((v) => v.y));
          const radio = Math.max(...vs.map((v) => Math.hypot(v.x, v.z)));
          const nombre = (n.name || "").toLowerCase();
          if (/peana|pedestal|zocalo|plataforma|platform|stand|disc/.test(nombre)) malas.push(`${shape}: nodo «${n.name}» por nombre`);
          if (minimo <= 0.1 && maximo - minimo <= 0.1 && radio >= 0.25) {
            malas.push(`${shape}: nodo «${n.name}» con forma de peana (y ${minimo.toFixed(2)}..${maximo.toFixed(2)} m, radio ${radio.toFixed(2)} m)`);
          }
        }
        for (const c of n.children || []) visit(c, m);
      };
      (g.json.scenes?.[0]?.nodes ?? []).forEach((i) => visit(i, new THREE.Matrix4()));
    }
    expect(malas).toEqual([]);
  });

  it("el muñeco con el que nace un humanoide (con aspecto, como lo generan las oleadas) tampoco lleva peana", () => {
    const d = new Dummy({ ...KINDS.basic }, "sin-peana", new THREE.Vector3(0, 0, 8), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
    const nombres: string[] = [];
    d.group.traverse((o) => { if (/peana|pedestal|base|platform/i.test(o.name)) nombres.push(o.name); });
    expect(nombres).toEqual([]);
  });

  it("lo que apoya en el suelo son las suelas: nacen en y≈0 y cuelgan de la espinilla", () => {
    const resumen: string[] = [];
    for (const shape of HUMANOID_SHAPES) {
      const b = buildHumanoid(shape);
      const botas = ["der", "izq"].flatMap((s) => worldVerts(b.rig.get("mov_espinilla_" + s)!));
      const yMin = Math.min(...botas.map((v) => v.y));
      expect(yMin, `${shape}: la suela no apoya en el suelo (${yMin.toFixed(3)} m)`).toBeLessThanOrEqual(0.001);
      expect(yMin, `${shape}: la bota atraviesa el suelo (${yMin.toFixed(3)} m)`).toBeGreaterThanOrEqual(-0.02);
      const banda = botas.filter((v) => v.y <= 0.06);
      resumen.push(`${shape} y=${yMin.toFixed(3)} huella ${(2 * Math.max(...banda.map(lado))).toFixed(2)}×${(2 * Math.max(...banda.map((v) => Math.abs(v.z)))).toFixed(2)} m`);
    }
    console.log(resumen.join("\n"));
  });
});
