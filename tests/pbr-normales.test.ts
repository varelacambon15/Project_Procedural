// Las normales PBR se codifican con `--normal_mode` (X en RGB, Y en alfa): el shader tiene que leerlas de ahí. Si uno de los
// dos lados cambia sin el otro, el relieve sale como ruido y aparecen bloques negros (NaN).
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PBR_NORMAL_CHUNK, PBR_SURFACE_CODE } from "../src/game/pbrmaterials";

describe("normales PBR", () => {
  it("el shader lee X de R e Y de alfa y reconstruye Z", () => {
    expect(PBR_NORMAL_CHUNK).toContain("texture2D( normalMap, vNormalMapUv ).ra * 2.0 - 1.0");
    expect(PBR_NORMAL_CHUNK).not.toContain("texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n\tmapN.xy *=");
    expect(PBR_NORMAL_CHUNK).toContain("mapN.z = sqrt(");
  });
  it("los 12 materiales están en el repo con sus 3 mapas y las normales llevan --normal_mode", () => {
    const codes = Object.values(PBR_SURFACE_CODE);
    expect(readdirSync("public/materials").sort()).toEqual([...codes].sort());
    for (const c of codes) {
      expect(readdirSync(`public/materials/${c}`).sort()).toEqual(["albedo", "normal", "orm"].map((m) => `${c}_${m}.ktx2`));
      expect(readFileSync(`public/materials/${c}/${c}_normal.ktx2`).subarray(0, 1200).toString("latin1")).toContain("--normal_mode");
    }
  });
});
