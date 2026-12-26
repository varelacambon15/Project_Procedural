// Pad desconectado: sin mando no se limpiaba padPrev/useT/bumpT, así que al reconectar había flancos
// espurios (un botón que estaba pulsado al desconectar no volvía a dar flanco) y un Ⓧ a medio mantener
// que ya no disparaba recarga al soltar. Arnés como tactil.test.ts guardando listeners de ventana.
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (e: never) => void;
const win = new Map<string, Handler[]>();
function makeEl() {
  return {
    innerHTML: "", hidden: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>,
    classList: { add: () => undefined, remove: () => undefined, contains: () => false, toggle: () => undefined },
    addEventListener: () => undefined, querySelector: () => makeEl(), querySelectorAll: () => [] as unknown[],
    closest: () => null, appendChild: () => undefined, setPointerCapture: () => undefined,
  };
}
function installDom() {
  win.clear();
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = { createElement: () => makeEl(), body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, contains: () => false } }, addEventListener: () => undefined, pointerLockElement: null };
  g.addEventListener = (ev: string, fn: Handler) => { const l = win.get(ev) ?? []; l.push(fn); win.set(ev, l); };
  g.removeEventListener = () => undefined;
}
const fire = (ev: string) => { for (const fn of win.get(ev) ?? []) fn({} as never); };
const botones = (...pulsados: number[]) => Array.from({ length: 17 }, (_, i) => ({ pressed: pulsados.includes(i), value: pulsados.includes(i) ? 1 : 0 }));
const padFalso = (...pulsados: number[]) => ({ connected: true, id: "prueba", axes: [0, 0, 0, 0], buttons: botones(...pulsados) }) as unknown as Gamepad;

beforeEach(() => installDom());

async function montar() {
  const { Input } = await import("../src/game/input");
  const input = new Input({ addEventListener: () => undefined } as never);
  expect(win.get("gamepaddisconnected")?.length).toBeGreaterThan(0); // hay handler de desconexión
  return input;
}

describe("mando desconectado: estado a neutro al reconectar", () => {
  it("un botón pulsado al desconectar vuelve a dar flanco al reconectar (padPrev limpio)", async () => {
    const input = await montar();
    input.pad = () => padFalso(0);
    expect(input.padEdges()[0]).toBe(true); // Ⓐ entra
    fire("gamepaddisconnected");
    expect(input.padEdges()[0]).toBe(true); // reconectado y pulsado otra vez: flanco otra vez (antes se perdía)
  });
  it("un Ⓧ interrumpido por la desconexión vuelve a funcionar: toque corto = recarga", async () => {
    const input = await montar();
    input.pad = () => padFalso(2);
    // Mantener Ⓧ supera el umbral de usar (0,18 s): queda useT/useDone a medio camino
    input.read(0.2, input.padEdges());
    fire("gamepaddisconnected");
    // Reconectado: toque corto (un fotograma pulsado y suelto) debe recargar, no «usar» fantasma
    input.pad = () => padFalso(2);
    input.read(1 / 60, input.padEdges());
    input.pad = () => padFalso();
    const frame = input.read(1 / 60, input.padEdges());
    expect(frame.reload).toBe(true);
    expect(frame.holdUse ?? false).toBe(false);
  });
});