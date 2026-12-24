// Guardia del bucle principal: una excepción en un fotograma se registra y el bucle sigue (no se congela el juego).
import { describe, expect, it } from "vitest";
import { LOOP_ERROR_EVERY, LOOP_ERROR_LIMIT, LoopGuard } from "../src/game/loopguard";

describe("guardia del bucle", () => {
  it("un paso correcto no registra nada y devuelve su duración", () => {
    const logs: string[] = [];
    let t = 0;
    const g = new LoopGuard({ error: (m) => logs.push(m) }, () => (t += 16));
    const r = g.run(() => undefined);
    expect(r).toEqual({ ok: true, ms: 16 });
    expect(logs).toEqual([]);
    expect(g.errors).toBe(0);
  });

  it("una excepción se registra y no se propaga: el bucle puede seguir", () => {
    const logs: string[] = [];
    const g = new LoopGuard({ error: (m) => logs.push(m) }, () => 0);
    expect(() => g.run(() => { throw new Error("boom"); })).not.toThrow();
    expect(g.errors).toBe(1);
    expect(logs[0]).toContain("bucle (fallo 1)");
    expect(logs[0]).toContain("boom");
    // (y el siguiente paso vuelve a ejecutarse)
    let ran = false;
    expect(g.run(() => { ran = true; }).ok).toBe(true);
    expect(ran).toBe(true);
  });

  it("no inunda el registro: los primeros fallos y luego uno de cada LOOP_ERROR_EVERY", () => {
    const logs: string[] = [];
    const g = new LoopGuard({ error: (m) => logs.push(m) }, () => 0);
    for (let i = 0; i < LOOP_ERROR_EVERY * 2; i++) g.run(() => { throw new Error("x"); });
    expect(g.errors).toBe(LOOP_ERROR_EVERY * 2);
    expect(logs.length).toBe(LOOP_ERROR_LIMIT + 2); // 5 primeros + los de 120 y 240
    expect(logs[LOOP_ERROR_LIMIT]).toContain(`fallo ${LOOP_ERROR_EVERY}`);
  });

  it("acepta valores no-Error lanzados", () => {
    const logs: string[] = [];
    const g = new LoopGuard({ error: (m) => logs.push(m) }, () => 0);
    g.run(() => { throw "texto"; });
    expect(logs[0]).toContain("texto");
  });

  it("una parte que falla no corta el resto del fotograma y avisa solo la primera vez", () => {
    const logs: string[] = [], avisos: string[] = []; const g = new LoopGuard({ error: (m) => logs.push(m) }, () => 0); g.onPart = (n) => avisos.push(n);
    let dibujado = 0;
    for (let i = 0; i < 50; i++) { const r = g.run(() => { g.part("enemigos", () => { throw new Error("sin padre"); }); dibujado++; }); expect(r.ok).toBe(true); }
    expect(dibujado).toBe(50); expect(avisos).toEqual(["enemigos"]); expect(g.parts.get("enemigos")).toBe(50); expect(logs.length).toBe(LOOP_ERROR_LIMIT); expect(logs[0]).toContain("enemigos (fallo 1)");
  });
});
