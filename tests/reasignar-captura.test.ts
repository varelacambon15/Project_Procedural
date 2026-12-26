// Reasignar una tecla se come TODA la tecla en origen: antes solo cortaba Escape y el evento seguía
// hasta el menú de Controles (Retroceso lo cerraba; flechas y Enter movían el foco durante la captura).
// Arnés mínimo como tactil.test.ts, pero guardando los listeners de ventana para poder dispararlos.
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (e: never) => void;
const win = new Map<string, Handler[]>();
function makeEl() {
  const el = {
    innerHTML: "", hidden: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>,
    classList: { add: () => undefined, remove: () => undefined, contains: () => false, toggle: () => undefined },
    addEventListener: () => undefined, querySelector: () => makeEl(), querySelectorAll: () => [] as unknown[],
    closest: () => null, appendChild: () => undefined, setPointerCapture: () => undefined,
  };
  return el;
}
function installDom() {
  win.clear();
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = { createElement: () => makeEl(), body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, contains: () => false } }, addEventListener: () => undefined, pointerLockElement: null };
  g.addEventListener = (ev: string, fn: Handler) => { const l = win.get(ev) ?? []; l.push(fn); win.set(ev, l); };
  g.removeEventListener = () => undefined;
}
const fire = (ev: string, e: unknown) => { for (const fn of win.get(ev) ?? []) fn(e as never); };
const tecla = (code: string) => {
  const calls: string[] = [];
  return { code, calls, preventDefault: () => void calls.push("preventDefault"), stopImmediatePropagation: () => void calls.push("stopImmediatePropagation"), stopPropagation: () => void calls.push("stopPropagation"), target: null, repeat: false };
};

beforeEach(() => installDom());

async function montar() {
  const { Input } = await import("../src/game/input");
  return new Input({ addEventListener: () => undefined } as never);
}

describe("captura de reasignación de tecla", () => {
  it("una tecla cualquiera (Retroceso) se consume en origen: preventDefault + stopImmediatePropagation", async () => {
    const input = await montar();
    const capturadas: string[] = [];
    input.captureKey((c) => void capturadas.push(c));
    const ev = tecla("Backspace");
    fire("keydown", ev);
    expect(capturadas).toEqual(["Backspace"]); // la tecla se asigna igual que antes
    expect(ev.calls).toContain("preventDefault");
    expect(ev.calls).toContain("stopImmediatePropagation"); // y no llega al menú de Controles
  });
  it("Escape sigue cancelando la captura y cortando la propagación como hasta ahora", async () => {
    const input = await montar();
    const capturadas: string[] = [];
    input.captureKey((c) => void capturadas.push(c));
    const ev = tecla("Escape");
    fire("keydown", ev);
    expect(capturadas).toEqual([""]); // cancelación (f(""))
    expect(ev.calls).toContain("stopImmediatePropagation");
  });
});