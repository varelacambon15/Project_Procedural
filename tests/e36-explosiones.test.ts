// E36-4: las explosiones propias no hacen daño al jugador. E36-6: el icono del arma no puede salir con otra encima.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SELF_BLAST_RANGE } from "../src/weapons/effects";
const gun = readFileSync("src/game/gun.ts", "utf8");

describe("E36-4: explosiones propias", () => {
  it("el único daño del arma a su dueño es la contrapartida de «Carga inestable», a menos de 1,5 m", () => {
    expect(SELF_BLAST_RANGE).toBe(1.5);
    expect(gun.match(/hooks\.hurt\?\.\(/g)).toHaveLength(1);
    expect(gun).toMatch(/< SELF_BLAST_RANGE\) this\.hooks\.hurt\?\.\(a\.self\)/);
  });
  it("ni granadas, ni equipamiento, ni súperes dañan al jugador", () => {
    for (const f of ["grenadefx", "gadgetfx", "superfx"]) expect(readFileSync(`src/game/${f}.ts`, "utf8"), f).not.toMatch(/hurtPlayer|onPlayerHit|hooks\.hurt/);
  });
});
describe("E36-6: icono del arma", () => {
  it("si el dibujo falla a medias, la pieza se quita de la escena y se empieza con un renderizador limpio", () => {
    const s = readFileSync("src/game/silhouette.ts", "utf8");
    expect(s).toMatch(/catch \(e\) \{ r\.dispose\(\); kit = null; throw e; \}/); expect(s).toMatch(/finally \{[^\n]*scene\.remove\(obj\)/);
  });
});
