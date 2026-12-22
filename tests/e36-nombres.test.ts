// E36-2: un enemigo de ProcNet salía llamado «dummy». El panel de objetivo de la campaña traducía el objetivo
// «eliminar» con `t(\`dummy.${k}\`)`, y los tipos de combate nuevos (cyberelite…) solo tienen nombre `foe.*`:
// se veía la clave en crudo («dummy.cyberelite»). Ahora todo nombre de enemigo pasa por `kindName`.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { kindName } from "../src/game/dummies";
import { HAND_LEVELS } from "../src/game/procnetlevels";
import { STAGES } from "../src/game/campaign";
import { setLang } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const objetivos = [...new Set([
  ...HAND_LEVELS.flatMap((l) => l.objectives.flatMap((o) => [o.target, o.boss])),
  ...STAGES.map((s) => s.boss),
  "mech", "commander", // (objetivos «eliminar» de los niveles generados, campaign.ts)
].filter((x): x is string => !!x))];

describe("E36-2: nombres de enemigos en el HUD de la campaña", () => {
  it("cada objetivo y jefe de la campaña tiene nombre propio en los dos idiomas (ni clave en crudo ni «Dummy»)", () => {
    expect(objetivos).toContain("cyberelite");
    for (const l of ["en", "es"] as const) {
      setLang(l);
      for (const k of objetivos) expect(kindName(k), `${l}:${k}`).not.toMatch(/^(dummy|foe)\.|^Dummy$|^Maniquí$/);
    }
    setLang("en");
  });
  it("main.ts no traduce nombres de enemigo con `dummy.${…}` directamente", () => {
    expect(readFileSync(`${ROOT}src/game/main.ts`, "utf8")).not.toMatch(/t\(`dummy\.\$\{/);
  });
});
