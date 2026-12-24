// Remapeo de tipo de objetivo (raid.ts:393, extraído a roomtask.remapTaskKind): identidad si cabe
// (taskFits, roomtask.ts:261, estricto >), si no el primer TASK_KINDS que cabe, null si ninguno.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TASK_KINDS, remapTaskKind, taskFits, type TaskKind } from "../src/game/roomtask";
import type { RoomGrid } from "../src/game/roomgrid";
import { rng } from "../src/game/raidgen";

const srcRaid = readFileSync("src/game/raid.ts", "utf8");
const srcRoom = readFileSync("src/game/roomtask.ts", "utf8");
const TH: Record<TaskKind, number> = { escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 };
const grid = (area: number) => ({ area }) as unknown as RoomGrid;
const spec = (kind: TaskKind, area: number): TaskKind | null =>
  area * 0.25 > TH[kind] ? kind : (TASK_KINDS.find((x) => area * 0.25 > TH[x]) ?? null);

describe("remapTaskKind: contrato por casos citados", () => {
  it("identidad: si el tipo cabe, sale el mismo (y taskFits es estricto >)", () => {
    for (const k of TASK_KINDS) expect(remapTaskKind(k, grid(500)), k).toBe(k);
    expect(taskFits("defend", grid(240))).toBe(false); // (240*0,25 = 60, no > 60)
    expect(taskFits("defend", grid(244))).toBe(true);
    expect(remapTaskKind("defend", grid(244))).toBe("defend");
  });
  it("remapea al primer tipo que cabe en el orden TASK_KINDS", () => {
    // (área*0,25 = 75: caben defend/hack/hunt; manda defend, primero en el orden)
    expect(remapTaskKind("reactor", grid(300))).toBe("defend");
    expect(remapTaskKind("escort", grid(300))).toBe("defend");
    // (área*0,25 = 50: solo cabe hunt, el umbral menor)
    expect(remapTaskKind("defend", grid(200))).toBe("hunt");
    expect(remapTaskKind("hack", grid(200))).toBe("hunt");
    expect(remapTaskKind("reactor", grid(200))).toBe("hunt");
    // (frontera: 60 no cabe defend/hack, sí hunt)
    expect(remapTaskKind("defend", grid(240))).toBe("hunt");
  });
  it("sin cupo: null para todo tipo (beginTask devuelve false y la sala se queda limpiando)", () => {
    for (const k of TASK_KINDS) expect(remapTaskKind(k, grid(160)), k).toBeNull(); // (40 no es > 40)
    for (const k of TASK_KINDS) expect(remapTaskKind(k, grid(0)), k).toBeNull();
  });
  it("semillas 1/42/1999: barrido kind×área contra la tabla declarada de umbrales", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      for (let i = 0; i < 40; i++) {
        const kind = TASK_KINDS[Math.floor(r() * TASK_KINDS.length)];
        const area = Math.floor(r() * 520);
        expect(remapTaskKind(kind, grid(area)), `s${seed} ${kind} area=${area}`).toBe(spec(kind, area));
      }
    }
  });
  it("ningún remapeo (no identidad) entrega escort: su umbral es el máximo y ya no cupo", () => {
    for (const area of [0, 100, 160, 200, 240, 300, 360]) for (const k of TASK_KINDS) {
      const out = remapTaskKind(k, grid(area));
      if (out !== k) expect(out, `${k} area=${area}`).not.toBe("escort");
    }
  });
});

describe("consumidores e intactos citados", () => {
  it("beginTask usa el helper con su false, y la presa de hunt sigue igual", () => {
    expect(/if \(raid\) \{ const k = remapTaskKind\(kind, g\); if \(!k\) return false;/.test(srcRaid)).toBe(true);
    expect(srcRaid.includes('"cybercaptain", "cyberelite", "commander"')).toBe(true);
    expect(/TASK_KINDS\.find\(\(x\) => taskFits\(x, g\)\)/.test(srcRaid)).toBe(false);
  });
  it("taskFits y el filtro del reparto quedan intactos", () => {
    expect(srcRoom.includes("escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40")).toBe(true);
    expect(/export function remapTaskKind/.test(srcRoom)).toBe(true);
    const srcGen = readFileSync("src/game/raidgen.ts", "utf8");
    expect(srcGen.includes('k !== "escort" || Math.max(f.w, f.d) >= 24')).toBe(true);
  });
});
