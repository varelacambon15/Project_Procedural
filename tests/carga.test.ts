import { describe, expect, it } from "vitest";
import { LaterQueue, shaderKey } from "../src/game/boot";

describe("arranque: lo que puede esperar (tarea 31)", () => {
  const manual = () => { const q: (() => void)[] = []; return { wait: (f: () => void) => { q.push(f); }, tick: () => q.shift()?.() }; };
  it("no suelta nada hasta que el menú está en pantalla, y luego de uno en uno", () => {
    const m = manual(), out: number[] = [], q = new LaterQueue(m.wait); q.add(() => out.push(1)); q.add(() => out.push(2));
    m.tick(); expect(out).toEqual([]); q.start(); m.tick(); expect(out).toEqual([1]); m.tick(); expect(out).toEqual([1, 2]); expect(q.pending).toBe(0);
  });
  it("al entrar a un nivel sale todo de golpe y nada se repite", () => {
    const m = manual(), out: number[] = [], q = new LaterQueue(m.wait); q.add(() => out.push(1)); q.add(() => out.push(2)); q.start(); q.flush();
    expect(out).toEqual([1, 2]); m.tick(); m.tick(); expect(out).toEqual([1, 2]);
  });
  it("un trabajo que llega tarde también se hace, y uno que falla no corta la cola", () => {
    const m = manual(), out: number[] = [], q = new LaterQueue(m.wait), w = console.warn; console.warn = () => {};
    q.add(() => { throw new Error("x"); }); q.add(() => out.push(2)); q.start(); m.tick(); m.tick(); q.add(() => out.push(3)); m.tick(); m.tick(); console.warn = w; expect(out).toEqual([2, 3]);
  });
});
describe("cuándo hay que volver a preparar los enemigos", () => {
  const o = { fog: "lineal", target: false, quality: "low", shadows: true }, L = (type: string, castShadow = false) => ({ type, castShadow });
  it("mismas luces en otro orden: ya están preparados", () => { expect(shaderKey([L("PointLight"), L("DirectionalLight", true)], o)).toBe(shaderKey([L("DirectionalLight", true), L("PointLight")], o)); });
  it("otra luz, sombra, niebla, calidad o destino: hay que prepararlos", () => {
    const b = shaderKey([L("PointLight")], o); for (const x of [shaderKey([L("PointLight"), L("PointLight")], o), shaderKey([L("PointLight", true)], o), shaderKey([L("PointLight")], { ...o, fog: "" }), shaderKey([L("PointLight")], { ...o, target: true }), shaderKey([L("PointLight")], { ...o, quality: "high" })]) expect(x).not.toBe(b);
  });
});
