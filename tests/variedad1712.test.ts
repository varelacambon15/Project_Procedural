// 17/12: el GLB `humanoide_granadero` (pack 14, 3.874 tris) estaba en `assets/enemigos` y se precargaba, pero
// ningún tipo lo usaba (auditoría D6) y el Ametrallador repetía el cuerpo del Básico y el Médico (D2). Ahora
// `gunner` monta el granadero: cuerpo ancho con visera, hombrera, cinturón de granadas y lanzagranadas en el
// antebrazo derecho. Se comprueba sin WebGL: reparto de GLB sin recursos muertos, piezas colgadas de su hueso,
// presupuesto de humanoides (<= 4.000 tris montados) y que el GLB no trae texturas, luces ni cámaras.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DETALLADOS, HUMANOID_FOR_KIND, HUMANOID_SHAPES, humanoidFor, type HumanoidShape } from "../src/game/enemymodels";

interface Gltf {
  nodes: { name?: string; mesh?: number; children?: number[] }[];
  meshes: { primitives: { indices?: number; attributes: { POSITION: number }; material?: number }[] }[];
  accessors: { count: number }[];
  materials: { name?: string }[];
  images?: unknown[];
  textures?: unknown[];
  cameras?: unknown[];
  extensionsUsed?: string[];
}

function glbJson(shape: HumanoidShape): Gltf {
  const buf = readFileSync(join("assets", "enemigos", `${shape}.glb`));
  expect(buf.subarray(0, 4).toString("latin1"), `${shape}: no es GLB`).toBe("glTF");
  const len = buf.readUInt32LE(12);
  expect(buf.subarray(16, 20).toString("latin1"), `${shape}: sin chunk JSON`).toBe("JSON");
  return JSON.parse(buf.subarray(20, 20 + len).toString("utf8")) as Gltf;
}

/** Triángulos montados: suma de índices (o posiciones si no hay índices) de todas las mallas del GLB. */
function tris(g: Gltf): number {
  let n = 0;
  for (const node of g.nodes) {
    if (node.mesh == null) continue;
    for (const p of g.meshes[node.mesh]?.primitives || []) {
      const count = p.indices != null ? g.accessors[p.indices].count : g.accessors[p.attributes.POSITION].count;
      n += count / 3;
    }
  }
  return Math.round(n);
}


describe("17/12: el granadero entra en el plantel (D6/D2)", () => {
  it("ningún GLB humanoide queda sin uso y el Ametrallador deja de clonar al Básico", () => {
    const usados = new Set(Object.values(HUMANOID_FOR_KIND));
    const sinUso = HUMANOID_SHAPES.filter((s) => !usados.has(s));
    expect(sinUso, `GLB humanoides sin asignar: ${sinUso.join(", ")}`).toEqual([]);
    expect(humanoidFor("gunner")).toBe("soldado_tirador"); // (28/12: los cuatro que quedaban con cuerpo viejo estrenan uno detallado cada uno, `tools/cuerpos-soldados.mjs`)
    expect(["cybergrenadier", "cybersapper", "cybercaptain"].map(humanoidFor)).toEqual(["soldado_granadero", "soldado_zapador", "soldado_capitan"]);
    expect(humanoidFor("basic")).toBe("soldado_base");
    expect(humanoidFor("medic")).toBe("soldado_base");
    // (soldado_base pasa de 3 tipos a 2: el Ametrallador ya no es un clon más de Básico/Médico)
    const base = Object.keys(HUMANOID_FOR_KIND).filter((k) => HUMANOID_FOR_KIND[k] === "soldado_base");
    expect(base.sort()).toEqual(["basic", "clone", "cyberrecruit", "cyberrifle", "cybershock", "medic"]); // E12: el fusilero cibernético usa el modelo base; clone-ficha: «clone» también (catálogo); 24/12: el soldado de la porra también
  });

  it("los cuatro cuerpos nuevos traen los once nodos que anima la zancada, en sus dos versiones", () => {
    for (const s of ["soldado_tirador", "soldado_granadero", "soldado_zapador", "soldado_capitan"] as const) for (const f of [s, `lejos/${s}`]) {
      const names = glbJson(f as HumanoidShape).nodes.map((n) => n.name ?? "").sort();
      expect(names, f).toEqual(["mov_antebrazo_der", "mov_antebrazo_izq", "mov_brazo_der", "mov_brazo_izq", "mov_cabeza", "mov_espinilla_der", "mov_espinilla_izq", "mov_muslo_der", "mov_muslo_izq", "mov_torso", "pelvis"]);
    }
  });

  it("todos los humanoides caben en su tope (8.000 los detallados del 24/12, 4.000 el resto) y el granadero va sin texturas, luces ni cámaras", () => {
    for (const s of HUMANOID_SHAPES) expect(tris(glbJson(s)), `${s}: fuera de presupuesto`).toBeLessThanOrEqual(DETALLADOS.has(s) ? 8000 : 4000);
    const g = glbJson("soldado_granadero");
    expect(tris(glbJson("lejos/soldado_granadero" as HumanoidShape))).toBeLessThanOrEqual(2000);
    const mats = new Set(g.materials.map((m) => m.name));
    for (const slot of ["mat_traje", "mat_chaleco", "mat_oscuro", "mat_acento", "mat_visor"]) {
      expect(mats.has(slot), `falta la ranura ${slot}`).toBe(true);
    }
    expect(g.images || []).toEqual([]);
    expect(g.textures || []).toEqual([]);
    expect(g.cameras || []).toEqual([]);
    expect((g.extensionsUsed || []).filter((e) => /light/i.test(e))).toEqual([]);
  });
});
