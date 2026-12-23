// Tamaño del texto: la transformación de las hojas de estilo no se deja letras fuera y a 100 % no cambia nada.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error (herramienta sin tipos)
import { scaleText, bigScale } from "../tools/texto-escala.mjs";
const css = ["game", "menus"].map((f) => readFileSync(new URL(`../src/game/${f}.css`, import.meta.url), "utf8")).join("\n");
/** Con el tamaño normal, calc(X * var(--tx, 1)) vale X: se deshace para comparar. */
const undo = (s: string) => s.replace(/calc\(((?:[^()]|\([^()]*\))*) \* var\(--txg?, 1\)\)/g, "$1");
describe("tamaño del texto", () => {
  it("escala font-size, --fs y la abreviatura font, con su interlineado", () => {
    expect(scaleText("a{font-size:12px;color:red}")).toBe("a{font-size:calc(12px * var(--tx, 1));color:red}");
    expect(scaleText("a{font: 400 8px/14px var(--display);}")).toBe("a{font: 400 calc(8px * var(--tx, 1))/calc(14px * var(--tx, 1)) var(--display);}");
    expect(scaleText("a{font: 700 clamp(26px, 5vh, 40px) var(--d)}")).toBe("a{font: 700 calc(clamp(26px, 5vh, 40px) * var(--txg, 1)) var(--d)}");
    expect(scaleText(":root{--fs: clamp(13px, .95vw, 15px);}")).toBe(":root{--fs: calc(clamp(13px, .95vw, 15px) * var(--tx, 1));}");
    expect(scaleText("a{font-size:.8em} /* font-size: 9px */ b{font: inherit;padding:4px}")).toBe("a{font-size:.8em} /* font-size: 9px */ b{font: inherit;padding:4px}");
    expect(bigScale(1.3)).toBeCloseTo(1.15);
  });
  it("en las hojas del juego no queda ninguna letra en px sin escalar y a 100 % son las mismas de antes", () => {
    const out = scaleText(css) as string;
    const left = [...out.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(?:font-size|--fs|[{;\s]font)\s*:\s*([^;}]+)/g)].filter((m) => /\dpx/.test(m[1]) && !m[1].includes("--tx"));
    expect(left.map((m) => m[0])).toEqual([]);
    const flat = (s: string) => s.replace(/\s+/g, " ").replace(/ (?=[;}!])/g, "");
    expect(flat(undo(out)) === flat(undo(css))).toBe(true); // (undo también en la hoja: algún tamaño ya lleva --txg a mano)
  });
});
