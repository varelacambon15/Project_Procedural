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

function padreDe(g: Gltf, hijo: string): string | null {
  const idx = g.nodes.findIndex((n) => n.name === hijo);
  if (idx < 0) return null;
  const p = g.nodes.find((n) => (n.children || []).includes(idx));
  return p?.name ?? null;
}

describe("17/12: el granadero entra en el plantel (D6/D2)", () => {
  it("ningún GLB humanoide queda sin uso y el Ametrallador deja de clonar al Básico", () => {
    const usados = new Set(Object.values(HUMANOID_FOR_KIND));
    const sinUso = HUMANOID_SHAPES.filter((s) => !usados.has(s));
    expect(sinUso, `GLB humanoides sin asignar: ${sinUso.join(", ")}`).toEqual([]);
    expect(humanoidFor("gunner")).toBe("humanoide_granadero");
    expect(humanoidFor("basic")).toBe("soldado_base");
    expect(humanoidFor("medic")).toBe("soldado_base");
    // (soldado_base pasa de 3 tipos a 2: el Ametrallador ya no es un clon más de Básico/Médico)
    const base = Object.keys(HUMANOID_FOR_KIND).filter((k) => HUMANOID_FOR_KIND[k] === "soldado_base");
    expect(base.sort()).toEqual(["basic", "clone", "cyberrecruit", "cyberrifle", "cybershock", "medic"]); // E12: el fusilero cibernético usa el modelo base; clone-ficha: «clone» también (catálogo); 24/12: el soldado de la porra también
  });

  it("el granadero trae sus piezas propias colgadas del hueso que las anima", () => {
    const g = glbJson("humanoide_granadero");
    const esperado: [string, string][] = [
      ["pieza_granadero_lanzagranadas", "mov_antebrazo_der"],
      ["pieza_granadero_hombrera", "mov_brazo_izq"],
      ["pieza_granadero_visera", "mov_cabeza"],
      ["pieza_granadero_cinturon", "mov_torso"],
    ];
    for (const [pieza, hueso] of esperado) expect(padreDe(g, pieza), `${pieza} no cuelga de ${hueso}`).toBe(hueso);
  });

  it("todos los humanoides caben en su tope (8.000 los detallados del 24/12, 4.000 el resto) y el granadero va sin texturas, luces ni cámaras", () => {
    for (const s of HUMANOID_SHAPES) expect(tris(glbJson(s)), `${s}: fuera de presupuesto`).toBeLessThanOrEqual(DETALLADOS.has(s) ? 8000 : 4000);
    const g = glbJson("humanoide_granadero");
    expect(tris(g)).toBe(3874);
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
