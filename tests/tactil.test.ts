// Táctil (movil-tactil): arnés mínimo de DOM para simular dedos sobre TouchControls + Input.read.
// Sin móvil real: se verifican botones en el HTML generado y el flujo botón→Frame.en este proceso.
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (e: never) => void;
function makeEl() {
  const classes = new Set<string>();
  const el = {
    innerHTML: "", hidden: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>,
    listeners: {} as Record<string, Handler>,
    classList: { add: (c: string) => void classes.add(c), remove: (c: string) => void classes.delete(c), contains: (c: string) => classes.has(c), toggle: () => undefined },
    addEventListener(ev: string, fn: Handler) { this.listeners[ev] = fn; },
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    closest: () => null,
    setPointerCapture: () => undefined,
  };
  return el;
}
let created: ReturnType<typeof makeEl>[];
function installDom() {
  created = [];
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = {
    createElement: () => { const el = makeEl(); created.push(el); return el; },
    body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false } },
    addEventListener: () => undefined,
    pointerLockElement: null,
  };
  g.addEventListener = () => undefined;
}
const fakeBtn = (b: string) => {
  const classes = new Set<string>();
  const btn = {
    dataset: { b }, style: {} as Record<string, string>,
    classList: { add: (c: string) => void classes.add(c), remove: (c: string) => void classes.delete(c), contains: (c: string) => classes.has(c) },
    setPointerCapture: () => undefined,
    closest: () => btn,
  };
  return btn;
};
const fakeEv = (b: string) => ({ preventDefault: () => undefined, pointerId: 7, clientX: 10, clientY: 10, target: fakeBtn(b) }) as never;

beforeEach(() => installDom());

describe("táctil: botón E mantenido (recoger del suelo)", () => {
  it("E pulsado llega como interact+useHeld al Frame y al soltar deja de mantenerse", async () => {
    const { Input } = await import("../src/game/input");
    const input = new Input({ addEventListener: () => undefined } as never);
    const touch = input.touch as unknown as { el: ReturnType<typeof makeEl>; enable(): void };
    touch.enable();
    touch.el.listeners.pointerdown(fakeEv("use"));
    const held = input.read(1 / 60, []);
    expect(held.interact).toBe(true);
    expect(held.useHeld).toBe(true);
    touch.el.listeners.pointerup(fakeEv("use"));
    const dropped = input.read(1 / 60, []);
    expect(dropped.useHeld).toBe(false);
    expect(dropped.interact).toBe(false);
  });
});

describe("táctil: equipamiento (gadget)", () => {
  it("existe el botón y llega como gadget+gadgetHeld mantenidos hasta soltarlo", async () => {
    const { Input } = await import("../src/game/input");
    const input = new Input({ addEventListener: () => undefined } as never);
    const touch = input.touch as unknown as { el: ReturnType<typeof makeEl>; enable(): void };
    expect(touch.el.innerHTML).toContain('data-b="gadget"');
    touch.enable();
    touch.el.listeners.pointerdown(fakeEv("gadget"));
    const held = input.read(1 / 60, []);
    expect(held.gadget).toBe(true);
    expect(held.gadgetHeld).toBe(true);
    touch.el.listeners.pointerup(fakeEv("gadget"));
    const dropped = input.read(1 / 60, []);
    expect(dropped.gadgetHeld).toBe(false);
  });
  it("patada y luz existen como botones y llegan al Frame", async () => {
    const { Input } = await import("../src/game/input");
    const input = new Input({ addEventListener: () => undefined } as never);
    const touch = input.touch as unknown as { el: ReturnType<typeof makeEl>; enable(): void };
    expect(touch.el.innerHTML).toContain('data-b="kick"');
    expect(touch.el.innerHTML).toContain('data-b="light"');
    touch.enable();
    touch.el.listeners.pointerdown(fakeEv("kick"));
    expect(input.read(1 / 60, []).kick).toBe(true);
    touch.el.listeners.pointerdown(fakeEv("light"));
    expect(input.read(1 / 60, []).light).toBe(true);
    expect(touch.el.innerHTML).toContain('data-b="inspect"');
    touch.el.listeners.pointerdown(fakeEv("inspect"));
    expect(input.read(1 / 60, []).inspect).toBe(true);
  });
});
