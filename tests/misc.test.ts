import { describe, expect, it } from "vitest";
import { MISC, fixMisc, setMisc, type MiscDef } from "../src/game/misc";
import { getLang, setLang, t } from "../src/i18n";
const C: MiscDef[] = ["a", "b", "c"].map((id) => ({ id, color: "#fff", icon: "" }));
describe("ranuras Misc", () => {
  it("siempre son tres, y una partida antigua o estropeada queda vacía", () => { expect(fixMisc(undefined, [])).toEqual([null, null, null]); expect(fixMisc({ x: 1 }, ["a"], C)).toEqual([null, null, null]); });
  it("al cargar solo quedan objetos que existen, que se tienen y sin repetir", () => { expect(fixMisc(["a", "a", "z", "b"], ["a", "b", "z"], C)).toEqual(["a", null, null]); expect(fixMisc(["c", "b"], ["b"], C)).toEqual([null, "b", null]); });
  it("poner, intercambiar y quitar", () => { let s = setMisc([null, null, null], 1, "a"); expect(s).toEqual([null, "a", null]); s = setMisc(s, 2, "b"); s = setMisc(s, 1, "b"); expect(s).toEqual([null, "b", "a"]); expect(setMisc(s, 1, "b")).toEqual([null, null, "a"]); });
  it("lo del catálogo tiene nombre y descripción en los dos idiomas", () => { const l = getLang(); for (const g of ["es", "en"] as const) { setLang(g); for (const m of MISC) for (const k of [`ms.${m.id}`, `ms.d.${m.id}`]) expect(t(k)).not.toBe(k); } setLang(l); });
});
