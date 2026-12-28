// El guardado del registro de sesión en desarrollo (POST /__session/write) usaba `mkdir`/`writeFile` con callback como si
// fueran promesas: el servidor de `npm run dev` se caía al llegar la primera captura.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");
describe("servidor de desarrollo: registro de sesión", () => {
  it("mkdir y writeFile son los de promesas", () => {
    expect(src).toMatch(/import \{ mkdir, writeFile \} from "node:fs\/promises";/);
    expect(src.match(/import \{([^}]*)\} from "node:fs";/)?.[1]).not.toMatch(/\b(mkdir|writeFile)\b/);
  });
});
