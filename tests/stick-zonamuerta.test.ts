// La zona muerta del ajuste (padDeadL) también manda en el stick como cruceta de menús: antes eran
// 0,55/0,35 fijos y un ajuste alto no se respetaba. Con el ajuste por defecto (0,16) no cambia nada.
// Arnés como tactil.test.ts; el stick se simula sustituyendo input.pad.
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (e: never) => void;
function makeEl() {
  return {
    innerHTML: "", hidden: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>,
    classList: { add: () => undefined, remove: () => undefined, contains: () => false, toggle: () => undefined },
    addEventListener: () => undefined, querySelector: () => makeEl(), querySelectorAll: () => [] as unknown[],
    closest: () => null, appendChild: () => undefined, setPointerCapture: () => undefined,
  };
}
function installDom() {
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = { createElement: () => makeEl(), body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, contains: () => false } }, addEventListener: () => undefined, pointerLockElement: null };
  g.addEventListener = () => undefined;
  g.removeEventListener = () => undefined;
}
beforeEach(() => installDom());

const padConStick = (x: number) => ({ connected: true, id: "prueba", axes: [x, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }) as unknown as Gamepad;

async function montar() {
  const { Input } = await import("../src/game/input");
  return new Input({ addEventListener: () => undefined } as never);
}

describe("stick como cruceta en menús: zona muerta del ajuste", () => {
  it("con zona muerta alta (0,35) un empuje medio (0,6) ya no navega el menú", async () => {
    const input = await montar();
    input.deadL = 0.35;
    input.pad = () => padConStick(0.6);
    const out = input.padRepeat(1 / 60, []);
    expect(out[15] ?? false).toBe(false); // antes cruzaba (0,6 > 0,55) y navegaba igual con el ajuste alto
  });
  it("con zona muerta alta el ajuste sí navega si se empuja de verdad (por encima de su banda)", async () => {
    const input = await montar();
    input.deadL = 0.35;
    input.pad = () => padConStick(0.9);
    const out = input.padRepeat(1 / 60, []);
    expect(out[15] ?? false).toBe(true);
  });
  it("con el ajuste por defecto (0,16) la conducta es la de siempre: 0,56 navega y 0,5 no", async () => {
    const input = await montar();
    input.pad = () => padConStick(0.56);
    expect(input.padRepeat(1 / 60, [])[15] ?? false).toBe(true);
    const otro = await montar();
    otro.pad = () => padConStick(0.5);
    expect(otro.padRepeat(1 / 60, [])[15] ?? false).toBe(false);
  });
});