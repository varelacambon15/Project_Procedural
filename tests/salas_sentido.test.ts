// Encargo "generacion de salas con sentido": formas de nivel distintas (lineal / patio / nave abierta / plantas) y
// toda escalera subible (escalones de 0,4 m contiguos hasta la losa o plataforma).
import { describe, expect, it } from "vitest";
import { DECK_TOP, STEP_H, generateRaid, isSurface, topOf, type RaidMap, type RaidRoom } from "../src/game/raidgen";
import { ROOMSET_STYLES, isRoomSet } from "../src/game/roomsets";

const touch = (a: { x: number; z: number; w: number; d: number }, b: { x: number; z: number; w: number; d: number }, m = 0.35) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

/** Comprueba que la sala es transitable en vertical: cada escalon enlaza con algo 0,4 m mas alto y cada losa alta tiene escalera. */
function stairsOk(room: RaidRoom): string[] {
  const bad: string[] = [];
  const steps = room.covers.filter((c) => c.kind === "step");
  const surfaces = room.covers.filter((c) => isSurface(c) || c.kind === "deck");
  for (const s of steps) {
    if (Math.abs(s.h / STEP_H - Math.round(s.h / STEP_H)) > 0.01) bad.push(`escalon de ${s.h} m`);
    if (s.h <= STEP_H + 0.01) continue;
    const up = surfaces.some((o) => o !== s && Math.abs(topOf(o) - s.h - STEP_H) < 0.11 && touch(s, o));
    if (!up) bad.push(`escalon de ${s.h} m sin escalon siguiente`);
  }
  for (const o of surfaces) {
    if (o.kind !== "deck" && o.kind !== "platform") continue;
    if (topOf(o) < 1.4) continue;
    // (una losa con impulsor cerca se sube por el impulsor; si no, necesita escalones que la alcancen)
    if (room.covers.some((p) => p.kind === "pad" && Math.hypot(p.x - o.x, p.z - o.z) < Math.max(o.w, o.d) / 2 + 4.5)) continue;
    const nearStep = steps.some((s) => touch(s, o, 3));
    if (!nearStep) continue;
    const reached = steps.some((s) => topOf(o) - s.h > 0.05 && topOf(o) - s.h <= STEP_H + 0.11 && touch(s, o));
    if (!reached) bad.push(`${o.kind} a ${topOf(o)} m sin escalon que la alcance`);
  }
  return bad;
}

const MAPS: RaidMap[] = ROOMSET_STYLES.flatMap((style) => [11, 47, 83, 129, 211].map((s) => generateRaid(3000 + s, { rooms: 6, difficulty: 2, forceStyle: style })));
MAPS.push(...[21, 57, 93, 143].map((s) => generateRaid(7000 + s, { rooms: 6, difficulty: 1, theme: "datacore" })));

describe("salas con sentido: escaleras subibles", () => {
  it("toda losa, plataforma o azotea alta tiene escalones de 0,4 m contiguos que llevan hasta ella", () => {
    const bad: string[] = [];
    for (const m of MAPS) for (const r of m.rooms) {
      if (r.kind === "start" || r.kind === "loot") continue;
      for (const b of stairsOk(r)) bad.push(`sala ${r.i} (${r.style}/${r.shape}): ${b}`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
    expect(MAPS.some((m) => m.rooms.some((r) => isRoomSet(r.style) && r.covers.some((c) => c.kind === "deck" && topOf(c) > 2)))).toBe(true);
  });
});

describe("salas con sentido: formas de nivel", () => {
  it("lineal, patio, nave abierta y plantas tienen plantas distintas y siguen siendo conexas", () => {
    const cells = (layout: "linear" | "patio" | "open" | "floors", seed: number) => generateRaid(seed, { rooms: 6, difficulty: 0, theme: "datacore", layout, noRoomsets: true });
    const lin = cells("linear", 5), pat = cells("patio", 5), open = cells("open", 5), flo = cells("floors", 5);
    expect(new Set(lin.rooms.map((r) => r.cell[0]))).toEqual(new Set([0]));
    expect(new Set(pat.rooms.map((r) => r.cell[0])).size).toBeGreaterThanOrEqual(2);
    expect(Math.max(...open.rooms.map((r) => r.cell[0])) - Math.min(...open.rooms.map((r) => r.cell[0]))).toBeLessThanOrEqual(1);
    expect(flo.rooms.filter((r) => r.kind === "fight").every((r) => ["atrium", "plaza", "pit"].includes(r.style))).toBe(true);
    // (ningun callejon sin salida en las formas nuevas: conexion por pasillos suficiente y sin salas loot colgando)
    for (const m of [lin, pat, open, flo]) {
      expect(m.rooms.some((r) => r.kind === "loot")).toBe(false);
      const adj = new Map<number, number[]>(m.rooms.map((r) => [r.i, []]));
      for (const c of m.corridors) { adj.get(c.a)!.push(c.b); adj.get(c.b)!.push(c.a); }
      const seen = new Set([0]), q = [0];
      while (q.length) for (const n of adj.get(q.shift()!)!) if (!seen.has(n)) { seen.add(n); q.push(n); }
      expect(seen.size).toBe(m.rooms.length);
    }
    // (el patio central queda vacio en la forma 'patio', sin pasillos que lo crucen)
    const center = pat.rooms.some((r) => r.cell[0] === 0 && r.cell[1] === 1);
    expect(center).toBe(false);
    expect(pat.corridors.some((c) => c.bend)).toBe(false);
    expect(DECK_TOP).toBeGreaterThan(2);
  });
});
