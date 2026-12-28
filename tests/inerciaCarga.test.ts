import { it, expect } from "vitest";
import { cierre, muelleMag } from "../src/game/inerciaCarga";

it("el pulso se invierte al meter el cargador y respeta los extremos", () => {
  const a = {mode:"well",out:0} as const, b = {...a,out:.05};
  const f = (t:number) => muelleMag([{t:0,v:a},{t:.5,v:b},{t:1,v:a}], t);
  expect(f(.125)).toBeCloseTo(.0009);
  expect(f(.625)).toBeCloseTo(-.0009);
  expect([0,.5,1].map(f)).toEqual([0,0,0]);
});
it("el cierre rebota una sola vez tras llegar al tope", () => {
  const f = (t:number) => cierre([{t:0,v:1},{t:.8,v:0},{t:1,v:0}], t);
  expect(f(.814)).toBeCloseTo(.032);
  expect(f(.8)).toBe(0);
  expect(f(.84)).toBe(0);
});
