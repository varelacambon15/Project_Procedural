// Campo de tiro (tarea 7): las distancias rotuladas son las de verdad, medidas desde los ojos del tirador en su puesto.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BENCH, DIVIDERS, PLAYER_R, RAIL, RANGE, RANGE_DIST, RANGE_LANES, TAPE, TAPE_NUMBERS, TARGET, TARGETS, TRAP, rangePropsLayout, targetScore } from "../src/game/rangeprops";

const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), "utf8");
/** Dónde queda el centro del jugador apoyado en el mostrador. */
const shooter = BENCH.z1 + PLAYER_R;

describe("distancias del campo de tiro", () => {
  it("el tirador apoyado en el mostrador está en el cero (y su radio es el del jugador)", () => {
    expect(shooter).toBeCloseTo(0, 9);
    expect(src("player.ts")).toContain(`readonly radius = ${PLAYER_R}`);
  });
  it("líneas, focos y dianas están a la distancia que ponen, con menos de 5 cm de error", () => {
    const lens = rangePropsLayout().filter((p) => p.kind === "spotLens");
    for (const d of RANGE_DIST) for (const p of lens.filter((l) => Math.abs(l.z + d) < 2)) expect(Math.abs(shooter - p.z - d)).toBeLessThan(0.05);
    for (const T of TARGETS) { expect(RANGE_DIST as readonly number[]).toContain(T.dist); expect(Math.hypot(T.dx, T.dist) - T.dist).toBeLessThan(0.1); }
    expect(src("world.ts")).toContain("ln.position.set(0, 0.012, -d)");
  });
  it("la cinta numera todas las distancias rotuladas y llega hasta antes del parabalas", () => {
    for (const d of RANGE_DIST) expect(TAPE_NUMBERS as readonly number[]).toContain(d);
    expect(TAPE.last).toBeGreaterThan(Math.max(...TAPE_NUMBERS)); expect(-TAPE.last).toBeGreaterThan(TRAP.z1);
    expect(new Set(TAPE_NUMBERS).size).toBe(TAPE_NUMBERS.length);
  });
});

describe("piezas del campo de tiro", () => {
  it("una diana por calle, colgada bajo el raíl, dentro de su calle y sin tocar el suelo", () => {
    expect(TARGETS.map((x) => x.lane).sort()).toEqual(RANGE_LANES.map((_, i) => i));
    for (const T of TARGETS) { expect(T.dx + TARGET.w / 2).toBeLessThan(2.5); expect(-T.dist).toBeGreaterThan(RAIL.z1); }
    expect(TARGET.y - TARGET.h / 2).toBeGreaterThan(0.5); expect(TARGET.y + TARGET.h / 2).toBeLessThan(2.2);
  });
  it("los muñecos fijos no tapan la diana de su calle", () => {
    const fixed = [...src("dummies.ts").matchAll(/add\("\w+", lanes\[(\d)\], -(\d+)\)/g)].map((x) => [+x[1], +x[2]]); expect(fixed.length).toBeGreaterThan(5);
    for (const [lane, z] of fixed) { const T = TARGETS.find((x) => x.lane === lane)!; if (z > T.dist) continue; expect((T.dx * z) / T.dist, `calle ${lane}: muñeco a ${z}`).toBeGreaterThanOrEqual(0); expect(Math.abs(z - T.dist)).toBeGreaterThan(2); }
  });
  it("puestos, mamparas y parabalas caben en la sala", () => {
    for (const x of RANGE_LANES) expect(DIVIDERS.some((d) => Math.abs(d - x) < 2.4)).toBe(false);
    expect(BENCH.half).toBeLessThan(RANGE.W / 2 - 3); // queda paso a los lados
    expect(TRAP.z0).toBeGreaterThanOrEqual(RANGE.FRONT); expect(TRAP.h).toBeLessThan(RANGE.H - 2);
  });
  it("puntuación: 10 en el centro, menos hacia fuera y 0 fuera de los anillos", () => {
    expect([0, 0.06, 0.12, 0.2, 0.28, 0.4].map((u) => targetScore(u, 0))).toEqual([10, 9, 8, 7, 5, 0]);
  });
  it("sin luces reales", () => { expect(src("rangekit.ts")).not.toMatch(/new THREE\.\w*Light\(/); });
});
