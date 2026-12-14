// Pantallitas físicas de los módulos de información (83d-C): el dibujo es puro, así que se prueba con un
// contexto de lienzo falso que apunta cada operación (colores, textos y arcos) sin necesitar DOM.
import { describe, expect, it } from "vitest";
import { paintAmmoScreen, paintHeartScreen, paintMarkChip } from "../src/game/modulepaint";

type Call = { op: string; args: unknown[] };

function fakeCtx() {
  const calls: Call[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_t, k) => (typeof k === "string" ? (...args: unknown[]) => { calls.push({ op: k, args }); } : undefined),
    set: (_t, k, v) => { calls.push({ op: `set:${String(k)}`, args: [v] }); return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const arcs = (c: Call[]) => c.filter((x) => x.op === "arc");
const uses = (c: Call[], color: string) => c.some((x) => x.op === "set:fillStyle" && x.args[0] === color);

describe("pantallita del sensor de latidos", () => {
  it("un punto por enemigo y el radar se dibuja aunque no haya nadie", () => {
    const empty = fakeCtx();
    paintHeartScreen(empty.ctx, 96, 96, [], 0);
    expect(arcs(empty.calls).length).toBeGreaterThan(3); // marco, anillos, barrido y jugador
    expect(uses(empty.calls, "#ff5a4e")).toBe(false);

    const two = fakeCtx();
    paintHeartScreen(two.ctx, 96, 96, [{ id: "a", angle: -20, dist: 5 }, { id: "b", angle: 40, dist: 18 }], 0.5);
    expect(uses(two.calls, "#ff5a4e")).toBe(true);
    // (un tono rojo por blip, además del halo translúcido)
    expect(two.calls.filter((x) => x.op === "set:fillStyle" && x.args[0] === "#ff5a4e").length).toBe(2);
  });
});

describe("pantalla del contador digital de munición", () => {
  it("cifra, cargador y color según el nivel", () => {
    const ok = fakeCtx();
    paintAmmoScreen(ok.ctx, 192, 64, 7, 30, "ok");
    expect(ok.calls.some((x) => x.op === "fillText" && x.args[0] === "7")).toBe(true);
    expect(ok.calls.some((x) => x.op === "fillText" && x.args[0] === "/30")).toBe(true);
    expect(uses(ok.calls, "#7dffd0")).toBe(true);

    const red = fakeCtx();
    paintAmmoScreen(red.ctx, 192, 64, 0, 0, "red");
    expect(red.calls.some((x) => x.op === "fillText" && x.args[0] === "0")).toBe(true);
    expect(red.calls.some((x) => x.op === "fillText" && x.args[0] === "/0")).toBe(true);
    expect(uses(red.calls, "#ff5a4e")).toBe(true);
  });
});

describe("chip marcador de objetivo", () => {
  it("LED verde al marcar y ámbar mientras adquiere", () => {
    const locked = fakeCtx();
    paintMarkChip(locked.ctx, 40, 24, 1, true);
    expect(uses(locked.calls, "#5cff9a")).toBe(true);
    expect(locked.calls.some((x) => x.op === "fillText" && x.args[0] === "TM")).toBe(true);

    const seeking = fakeCtx();
    paintMarkChip(seeking.ctx, 40, 24, 0.5, false);
    expect(uses(seeking.calls, "#ffb43a")).toBe(true);
    const idle = fakeCtx();
    paintMarkChip(idle.ctx, 40, 24, 0, false);
    expect(uses(idle.calls, "#1d6b62")).toBe(true);
  });
});