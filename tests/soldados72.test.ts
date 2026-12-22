// Encargo 72: soldados y humanoides de Blender en el juego. Comprueba que cada tipo humanoide tiene modelo asignado
// y que los nodos `mov_*` (y `pelvis`) existen realmente en el GLB de `assets/enemigos/`, con las cinco ranuras de
// material que recolorea `Dummy.tintMaterial`. El GLB se lee con un parser simple de su chunk JSON (sin WebGL).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HUMANOID_FOR_KIND, HUMANOID_HEIGHT, HUMANOID_SHAPES, humanoidFor, isHumanoidShape, type HumanoidShape } from "../src/game/enemymodels";

/** Tipos humanoides de `KINDS` (`src/game/dummies.ts`): los que no llevan `shape` de robot. */
const HUMANOID_KINDS = ["small", "basic", "large", "sturdy", "elite", "boss", "caster", "warden", "guardian", "gunner", "sniper", "medic", "commander", "glitch", "cyberrifle", "cyberpistol", "cybershotgun", "cybergrenadier", "cyberelite", "cybercaptain"];
/** Raíces independientes del pack 18 (`raw/pack18_soldados_seg/LEEME.md`), sobre su pivote. */
const ROOTS = ["pelvis", "mov_torso", "mov_cabeza", "mov_brazo_izq", "mov_brazo_der", "mov_antebrazo_izq", "mov_antebrazo_der", "mov_muslo_izq", "mov_muslo_der", "mov_espinilla_izq", "mov_espinilla_der"];
const SLOTS = ["mat_traje", "mat_oscuro", "mat_chaleco", "mat_acento", "mat_visor"];

/** Chunk JSON de un GLB (cabecera de 12 bytes + chunk: longitud, tipo "JSON" y datos). */
function glbJson(file: string): { nodes: { name?: string }[]; materials: { name?: string }[] } {
  const buf = readFileSync(file);
  expect(buf.subarray(0, 4).toString("latin1")).toBe("glTF");
  const len = buf.readUInt32LE(12);
  expect(buf.subarray(16, 20).toString("latin1")).toBe("JSON");
  return JSON.parse(buf.subarray(20, 20 + len).toString("utf8"));
}

describe("soldados y humanoides de GLB (encargo 72)", () => {
  it("cada tipo humanoide tiene modelo asignado (y solo modelos del catálogo)", () => {
    for (const k of HUMANOID_KINDS) {
      const s = humanoidFor(k);
      expect(s, `sin modelo para ${k}`).toBeTruthy();
      expect(isHumanoidShape(s)).toBe(true);
      expect(HUMANOID_SHAPES).toContain(s);
      expect(HUMANOID_FOR_KIND[k]).toBe(s);
    }
    // (los robots y el muñeco de primitivas no cuelgan de este reparto)
    expect(humanoidFor("hound")).toBeNull();
    expect(humanoidFor("core")).toBeNull();
  });

  it("cada GLB existe, tiene los once nodos sobre su pivote y las cinco ranuras de material", () => {
    for (const s of HUMANOID_SHAPES) {
      const file = join("assets", "enemigos", `${s}.glb`);
      expect(existsSync(file), `falta ${file}`).toBe(true);
      const j = glbJson(file);
      const names = new Set(j.nodes.map((n) => n.name ?? ""));
      for (const r of ROOTS) expect(names.has(r), `${s}: falta el nodo ${r}`).toBe(true);
      const mats = new Set(j.materials.map((m) => m.name ?? ""));
      for (const slot of SLOTS) expect(mats.has(slot), `${s}: falta ${slot}`).toBe(true);
    }
  });

  it("las alturas medidas del GLB van con cada modelo (cy/top coherentes en KINDS)", () => {
    for (const s of HUMANOID_SHAPES) expect(HUMANOID_HEIGHT[s as HumanoidShape]).toBeGreaterThan(1.5);
    // (berserker, el más alto, es el que llevan los jefes escalados)
    expect(humanoidFor("boss")).toBe("humanoide_berserker");
    expect(HUMANOID_HEIGHT.humanoide_berserker).toBeGreaterThan(HUMANOID_HEIGHT.soldado_base);
  });
});
