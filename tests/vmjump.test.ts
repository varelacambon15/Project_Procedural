import { expect, it } from "vitest";
import { JumpOffset } from "../src/game/vmjump";

function drop(height: number, hz = 60) {
  const jump = new JumpOffset();
  const dt = 1 / hz;
  const samples = [jump.update(dt, true, 0)];
  for (let i = 0; i < hz / 2; i++) samples.push(jump.update(dt, false, -2 * height));
  for (let i = 0; i < hz; i++) samples.push(jump.update(dt, true, 0));
  return samples;
}

it("baja al despegar y queda inmóvil en reposo", () => {
  const jump = new JumpOffset();
  expect(jump.update(1/60,true,0)).toBe(0);
  expect(jump.update(1/60,false,6)).toBeLessThan(0);
});

it.each([30,60,120])("escala la compresión y recupera a %i Hz", hz => {
  const high = drop(3,hz), low = drop(0.25,hz);
  expect(Math.min(...high)).toBeLessThan(Math.min(...low));
  expect(Math.max(...high.slice(hz*0.8))).toBeGreaterThan(0);
  expect(high.at(-1)).toBe(0);
  for (let n=1;n<high.length;n++) expect(Math.abs(high[n]-high[n-1])).toBeLessThan(0.073/hz);
});
