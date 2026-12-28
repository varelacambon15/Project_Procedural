import { describe, expect, it } from "vitest";
import { gateRounds } from "../src/game/vmtracks";
import { checkTrack, maxAngularSpeed } from "../src/game/vmpose";

const fases = (n: number) => { const p: [string, number][] = [["tilt", 0.5], ["gate", 0.35], ...Array.from({ length: n }, () => ["round", 1] as [string, number]), ["close", 0.35], ["settle", 0.45]], t = p.reduce((a, x) => a + x[1], 0); return p.map(([i, w]) => [i, w / t] as [string, number]); };
describe("recarga por la portilla, bala a bala", () => {
  it("de una a ocho balas: claves en orden, empieza y acaba en reposo y sin latigazos", () => {
    for (let n = 1; n <= 8; n++) { const tr = gateRounds(fases(n)), v = maxAngularSpeed(tr, 0.75 + 0.38 * n); expect(checkTrack(tr)).toEqual([]); expect(v).toBeLessThan(18); }
  });
  it("la mano va a la cartuchera una sola vez y empuja una vez por bala", () => {
    const tr = gateRounds(fases(6)), left = tr.left!;
    expect(left.filter((k) => k.v.hand === "pinch" && k.v.at === "cyl").length).toBe(18);
    const ult = left.map((k) => k.v.at).lastIndexOf("cam"), prim = left.findIndex((k) => k.v.hand === "pinch"); expect(ult).toBeLessThan(prim);
  });
});
