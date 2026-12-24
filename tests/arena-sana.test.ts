// Arena de oleadas: invariantes declarados en arenagen.ts/waves.ts/waves.json
// medidos por tools/arena-sana.ts (2000 semillas). Semillas concretas que fallaban antes.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import {
  ACCENTS, ARENA_PATTERNS, ARENA_THEME_ACCENT, ARENA_THEME_IDS, generateArena, mutateArena,
  type ArenaBounds, type ArenaCover, type ArenaEvent, type ArenaLayout,
} from "../src/game/arenagen";
import { KINDS } from "../src/game/dummies";
import { extraWave } from "../src/game/waves";
import wavesData from "../src/data/waves.json";

// Límites reales de partida (main.ts:2708: wavesRoom x±30, z −76..−1,5 con z0+0,5).
const B: ArenaBounds = { x0: -30, x1: 30, z0: -75.5, z1: -1.5 };
const MID = (B.x0 + B.x1) / 2;
const SEEDS = [1, 2, 3, 4, 8, 10, 28, 44, 57, 63, 64, 67, 71];
const MODES = [undefined, ...ARENA_THEME_IDS] as const;
const inside = (c: { x: number; z: number; w: number; d: number }) =>
  c.x - c.w / 2 >= B.x0 && c.x + c.w / 2 <= B.x1 && c.z - c.d / 2 >= B.z0 && c.z + c.d / 2 <= B.z1;
const overlap = (a: { x: number; z: number; w: number; d: number }, b: { x: number; z: number; w: number; d: number }) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
const inCorridor = (c: ArenaCover) => c.x + c.w / 2 > MID - 3 && c.x - c.w / 2 < MID + 3 && c.z - c.d / 2 < B.z0 + 14;
const inZone = (c: ArenaCover, e: ArenaEvent) =>
  Math.abs(c.x - e.x) < (c.w + e.w) / 2 + 1 && Math.abs(c.z - e.z) < (c.d + e.d) / 2 + 1;
const chain = (seed: number, theme: (typeof MODES)[number], steps = 3): ArenaLayout[] => {
  const out: ArenaLayout[] = [];
  let prev = generateArena(seed, B, 22, theme);
  out.push(prev);
  for (let i = 0; i < steps; i++) { prev = mutateArena(prev, B); out.push(prev); }
  return out;
};

describe("arena sana: generador puro (arenagen.ts)", () => {
  it("determinismo estricto: misma semilla → misma arena, ids incluidos (antes 1000/1000)", () => {
    for (const seed of SEEDS) for (const theme of MODES)
      expect(JSON.stringify(generateArena(seed, B, 22, theme))).toBe(JSON.stringify(generateArena(seed, B, 22, theme)));
  });
  it("dentro de la sala, sin solapes (cobertura-cobertura y cobertura-centro) y cuenta declarada", () => {
    for (const seed of SEEDS) for (const theme of MODES) {
      const a = generateArena(seed, B, 22, theme);
      for (const c of [...a.covers, ...(a.center ? [a.center] : []), ...a.dressing.filter((d) => d.solid)])
        expect(inside(c), `${seed} ${theme ?? "clásica"} ${c.kind}`).toBe(true);
      for (let i = 0; i < a.covers.length; i++) {
        if (a.center) expect(overlap(a.covers[i], a.center)).toBe(false);
        for (let j = i + 1; j < a.covers.length; j++) expect(overlap(a.covers[i], a.covers[j])).toBe(false);
      }
      if (theme) { expect(a.covers.length).toBeLessThanOrEqual(22); expect(a.covers.length).toBeGreaterThanOrEqual(18); }
      else expect(a.covers.length).toBe(22);
    }
  });
  it("pasillo de entrada libre con la caja completa (clásicas s10/s44/s63/s67/s71 fallaban antes)", () => {
    for (const seed of SEEDS) for (const theme of MODES)
      for (const c of generateArena(seed, B, 22, theme).covers) expect(inCorridor(c), `s${seed} ${theme ?? "clásica"}`).toBe(false);
  });
  it("ninguna cobertura en la línea de aparición (z=spawnZ, x en ±spawnWidth/2)", () => {
    for (const seed of SEEDS) for (const theme of MODES) for (const c of generateArena(seed, B, 22, theme).covers) {
      const onLine = Math.abs(wavesData.spawnZ - c.z) < c.d / 2 && c.x + c.w / 2 > -wavesData.spawnWidth / 2 && c.x - c.w / 2 < wavesData.spawnWidth / 2;
      expect(onLine, `s${seed} ${theme ?? "clásica"}`).toBe(false);
    }
    // y la propia línea cae dentro de la sala
    expect(-wavesData.spawnWidth / 2).toBeGreaterThanOrEqual(B.x0); expect(wavesData.spawnWidth / 2).toBeLessThanOrEqual(B.x1);
    expect(wavesData.spawnZ).toBeGreaterThanOrEqual(B.z0); expect(wavesData.spawnZ).toBeLessThanOrEqual(B.z1);
  });
  it("catálogo: piezas, atrezo, centro por tema, patrón y acento declarados", () => {
    const pieces = new Set(["crate", "wall", "pillar", "barrier", "pylon", "container"]);
    const dress = new Set(["facade", "containerstack", "rubble", "truss", "pylon", "cable", "coil", "hazard"]);
    const centerOf = { ruin: "tower", hangar: "gantry", substation: "transformer" } as const;
    for (const seed of SEEDS) for (const theme of MODES) {
      const a = generateArena(seed, B, 22, theme);
      for (const c of a.covers) expect(pieces.has(c.kind), c.kind).toBe(true);
      for (const d of a.dressing) expect(dress.has(d.kind), d.kind).toBe(true);
      if (theme) {
        expect(a.center?.kind).toBe(centerOf[theme]); expect(a.lanes).toHaveLength(3);
        expect(a.accent).toBe(ARENA_THEME_ACCENT[theme]);
        expect(ARENA_PATTERNS).toContain(a.pattern!);
      } else {
        expect(a.center).toBeNull(); expect(a.lanes).toEqual([]); expect(a.dressing).toEqual([]); expect(a.event).toBeNull();
        expect(ACCENTS).toContain(a.accent);
      }
    }
  });
  it("mutación: dentro, sin solapes ni con centro/atrezo sólido, acento nuevo, etapa +1, cuenta ≤ prev+2 (s4/s64 y s8/s28/s57 fallaban antes)", () => {
    for (const seed of SEEDS) for (const theme of MODES) {
      const layouts = chain(seed, theme);
      for (let i = 1; i < layouts.length; i++) {
        const m = layouts[i], prev = layouts[i - 1], tag = `s${seed} ${theme ?? "clásica"} mut${i}`;
        expect(m.stage, tag).toBe(prev.stage + 1);
        expect(m.accent, tag).not.toBe(prev.accent); expect(ACCENTS).toContain(m.accent);
        expect(m.covers.length, tag).toBeLessThanOrEqual(prev.covers.length + 2);
        for (const c of m.covers) {
          expect(inside(c), tag).toBe(true);
          if (m.center) expect(overlap(c, m.center), tag).toBe(false);
          for (const d of m.dressing.filter((x) => x.solid)) expect(overlap(c, d), tag).toBe(false);
        }
        for (let j = 0; j < m.covers.length; j++) for (let k = j + 1; k < m.covers.length; k++)
          expect(overlap(m.covers[j], m.covers[k]), tag).toBe(false);
      }
    }
  });
  it("evento de mutación rota collapse→fog→metro y la boca del metro queda despejada (660/1000 antes)", () => {
    const rotation = ["collapse", "fog", "metro"] as const;
    for (const seed of [2, 3, 8, 57]) for (const theme of ARENA_THEME_IDS) {
      const layouts = chain(seed, theme);
      for (let i = 1; i < layouts.length; i++) {
        expect(layouts[i].event?.kind, `s${seed} ${theme} mut${i}`).toBe(rotation[(layouts[i].stage - 1) % 3]);
        if (layouts[i].event?.kind === "metro")
          for (const c of layouts[i].covers) expect(inZone(c, layouts[i].event!), `s${seed} ${theme} mut${i}`).toBe(false);
      }
    }
    // clásica y defensa: sin evento
    for (const seed of [1, 4]) for (const l of chain(seed, undefined)) expect(l.event).toBeNull();
    const themed = generateArena(2, B, 22, "ruin");
    expect(mutateArena(themed, B, "defense").event).toBeNull();
  });
});

describe("arena sana: oleadas (waves.ts + waves.json)", () => {
  const waveAt = (w: number): Record<string, number> =>
    (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
  it("jefe: exactamente un warden cada bossEvery oleadas y ninguno fuera", () => {
    expect(wavesData.bossEvery).toBe(5);
    for (let w = 1; w <= 100; w++) expect(waveAt(w).warden ?? 0, `oleada ${w}`).toBe(w % wavesData.bossEvery === 0 ? 1 : 0);
  });
  it("todos los tipos de oleada existen en KINDS y ningún conteo es cero (sentinel=0 en la 8 antes)", () => {
    for (let w = 1; w <= 100; w++) for (const [k, n] of Object.entries(waveAt(w))) {
      expect(k in KINDS, `oleada ${w}: ${k}`).toBe(true);
      expect(n, `oleada ${w}: ${k}`).toBeGreaterThan(0);
    }
    expect(extraWave(3, 8).sentinel).toBeUndefined();
  });
  it("mini-jefe mech: 1 solo en generadas pares desde la 4.ª y nunca en oleada de jefe", () => {
    for (let w = wavesData.waves.length + 1; w <= 100; w++) {
      const n = w - wavesData.waves.length;
      expect(waveAt(w).mech ?? 0, `oleada ${w}`).toBe(w % wavesData.bossEvery !== 0 && n >= 4 && n % 2 === 0 ? 1 : 0);
    }
  });
});
