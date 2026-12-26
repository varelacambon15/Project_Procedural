// Táctil pegado: si falla la captura del puntero y el dedo se suelta fuera del elemento (o se pierde el
// pointerup o el foco), fire/crouch/useHeld quedaban pegados. El soltar también se escucha en la
// ventana y en lostpointercapture, y el blur de input.ts suelta el táctil. Arnés como tactil.test.ts
// guardando los listeners de ventana.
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
const win = new Map<string, Handler[]>();
function installDom() {
  win.clear();
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = {
    createElement: () => makeEl(),
    body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false } },
    addEventListener: () => undefined,
    pointerLockElement: null,
  };
  g.addEventListener = (ev: string, fn: Handler) => { const l = win.get(ev) ?? []; l.push(fn); win.set(ev, l); };
  g.removeEventListener = () => undefined;
}
const fire = (ev: string, e: unknown) => { for (const fn of win.get(ev) ?? []) fn(e as never); };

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
const fakeEv = (b: string, pointerId = 7) => ({ preventDefault: () => undefined, pointerId, clientX: 10, clientY: 10, target: fakeBtn(b) }) as never;
// Evento de soltar cuyo objetivo NO es el botón (el dedo acabó fuera, sin captura)
const sueltoFuera = (pointerId = 7) => ({ preventDefault: () => undefined, pointerId, clientX: 900, clientY: 900, target: { closest: () => null } }) as never;

beforeEach(() => installDom());

async function montar() {
  const { Input } = await import("../src/game/input");
  const input = new Input({ addEventListener: () => undefined } as never);
  const touch = input.touch as unknown as { el: ReturnType<typeof makeEl>; enable(): void };
  touch.enable();
  return { input, touch };
}

describe("táctil: el botón no se queda pegado", () => {
  it("perder el foco (blur) suelta todo el táctil", async () => {
    const { input } = await montar();
    input.touch.el.listeners.pointerdown(fakeEv("fire"));
    expect(input.read(1 / 60, []).fire).toBe(true);
    fire("blur", {});
    expect(input.read(1 / 60, []).fire).toBe(false);
    expect(input.read(1 / 60, []).crouch).toBe(false);
  });
  it("soltar fuera del elemento (captura fallida) limpia el botón por puntero", async () => {
    const { input } = await montar();
    input.touch.el.listeners.pointerdown(fakeEv("crouch"));
    expect(input.read(1 / 60, []).crouch).toBe(true);
    fire("pointerup", sueltoFuera());
    expect(input.read(1 / 60, []).crouch).toBe(false);
  });
  it("un puntero que pierde la captura limpia su botón (asociación puntero→botón)", async () => {
    const { input, touch } = await montar();
    expect(touch.el.listeners.lostpointercapture).toBeTruthy();
    input.touch.el.listeners.pointerdown(fakeEv("use"));
    expect(input.read(1 / 60, []).useHeld).toBe(true);
    touch.el.listeners.lostpointercapture(fakeEv("use"));
    expect(input.read(1 / 60, []).useHeld).toBe(false);
  });
  it("release() vacía la asociación puntero→botón: un id reutilizado no apaga el botón de otro dedo", async () => {
    const { input } = await montar();
    input.touch.el.listeners.pointerdown(fakeEv("fire", 7));
    expect(input.read(1 / 60, []).fire).toBe(true);
    input.touch.release();
    expect(input.read(1 / 60, []).fire).toBe(false);
    // Otro dedo vuelve a pulsar fire con otro puntero
    input.touch.el.listeners.pointerdown(fakeEv("fire", 8));
    expect(input.read(1 / 60, []).fire).toBe(true);
    // El navegador reutiliza el 7 (p. ej. stick/look) y suelta fuera: drop por ventana no debe pisarlo
    fire("pointerup", sueltoFuera(7));
    expect(input.read(1 / 60, []).fire).toBe(true);
  });
  it("up() de un puntero no registrado sobre un botón mantenido por otro no lo suelta", async () => {
    const { input, touch } = await montar();
    input.touch.el.listeners.pointerdown(fakeEv("fire", 7));
    expect(input.read(1 / 60, []).fire).toBe(true);
    touch.el.listeners.pointerup(fakeEv("fire", 99));
    expect(input.read(1 / 60, []).fire).toBe(true);
    // Y el dedo dueño sí lo suelta
    touch.el.listeners.pointerup(fakeEv("fire", 7));
    expect(input.read(1 / 60, []).fire).toBe(false);
  });
  it("el soltar normal dentro del elemento sigue funcionando igual que antes", async () => {
    const { input, touch } = await montar();
    input.touch.el.listeners.pointerdown(fakeEv("fire"));
    touch.el.listeners.pointerup(fakeEv("fire"));
    expect(input.read(1 / 60, []).fire).toBe(false);
  });
});