// Panel dev de los puños (F4): solo puede registrarse con el modo dev del proyecto (settings.dev,
// el mismo patrón que main.ts usa para la física y los súperes). Antes el F4 y su panel capturaban
// el teclado en la build normal. La guarda ajustada de los puños (tuneFist) sigue intacta: se carga
// del almacenamiento FUERA de la condición, porque la pose publicada depende de ella.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = readFileSync(join(ROOT, "src/game/fisttuner.ts"), "utf8");

type Handler = (e: never) => void;
const win = new Map<string, Handler[]>();
const grad = { addColorStop: () => {} };
const ctx = new Proxy({}, { get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
function makeEl() {
  return {
    width: 0, height: 0, innerHTML: "", hidden: false, style: {} as Record<string, string>, dataset: {} as Record<string, string>,
    getContext: () => ctx,
    classList: { add: () => undefined, remove: () => undefined, contains: () => false, toggle: () => undefined },
    addEventListener: () => undefined, querySelector: () => makeEl(), querySelectorAll: () => [] as unknown[],
    closest: () => null, appendChild: () => undefined, setPointerCapture: () => undefined,
  };
}
function installDom() {
  win.clear();
  const g = globalThis as unknown as Record<string, unknown>;
  g.document = { createElement: () => makeEl(), createElementNS: () => makeEl(), body: { appendChild: () => undefined, classList: { add: () => undefined, remove: () => undefined, contains: () => false } }, addEventListener: () => undefined, pointerLockElement: null };
  g.addEventListener = (ev: string, fn: Handler) => { const l = win.get(ev) ?? []; l.push(fn); win.set(ev, l); };
  g.removeEventListener = () => undefined;
}
beforeEach(() => installDom());

describe("panel dev F4 (fisttuner)", () => {
  it("el registro del keydown y el panel van bajo settings.dev; la carga del ajuste guardado, fuera", () => {
    const puerta = src.indexOf("if (settings.dev)");
    expect(puerta).toBeGreaterThan(-1);
    const listener = src.indexOf('window.addEventListener("keydown", onKey, true)');
    expect(listener).toBeGreaterThan(puerta); // el F4 solo se registra en modo dev
    const carga = src.indexOf("PUNOS_AJUSTE");
    expect(carga).toBeGreaterThan(-1);
    expect(carga).toBeLessThan(puerta); // la pose fijada se aplica en build normal (tuneFist la usa)
    expect(src).toContain('from "./settings"');
  });
  it("en build normal (dev=false) importar el módulo no registra ningún keydown", async () => {
    await import("../src/game/fisttuner");
    expect(win.get("keydown")).toBeUndefined();
  });
});