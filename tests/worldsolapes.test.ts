import { describe, expect, it } from "vitest";
import { RAID_THEMES, generateRaid, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { generateArena, mutateArena, type ArenaBounds, type ArenaCover } from "../src/game/arenagen";

// Solapes de atrezo (encargo «piezas que se atraviesan / clipping»): el generador no debe colocar dos piezas sólidas
// ocupando el mismo volumen (> 5 cm en los tres ejes) ni meter atrezo en la franja de una puerta. Las piezas
// decorativas planas (`hazard`) y las plataformas elevadas que se cruzan por debajo no cuentan como solape.
const EPS = 0.05;

interface Box3 { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
function boxOf(c: RaidBox): Box3 {
  const y0 = c.y ?? 0;
  return { x0: c.x - c.w / 2, x1: c.x + c.w / 2, y0, y1: y0 + c.h, z0: c.z - c.d / 2, z1: c.z + c.d / 2 };
}
function overlap(a: Box3, b: Box3): { x: number; y: number; z: number } {
  return {
    x: Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
    y: Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
    z: Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
  };
}
/** Caja sólida que ocupa volumen de juego (excluye el foso pintado y el techo). */
const solid = (c: RaidBox) => c.kind !== "hazard";
/** Piezas que se atraviesan entre sí en el volumen de juego. */
function intruders(room: RaidRoom): string[] {
  const out: string[] = [];
  const list = room.covers.filter(solid);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    // (dos losas del mismo nivel que se encuentran —balcón y puente— se unen a propósito: su solape es la junta)
    if (a.kind === "deck" && b.kind === "deck" && (a.y ?? 0) === (b.y ?? 0)) continue;
    const o = overlap(boxOf(a), boxOf(b));
    if (o.x > EPS && o.y > EPS && o.z > EPS) out.push(`${a.kind}@${a.x.toFixed(1)},${a.z.toFixed(1)} × ${b.kind}@${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
  return out;
}

const MAPS = RAID_THEMES.flatMap((t) => [11, 23, 37, 52, 61, 74].map((s) => generateRaid(4000 + s, { rooms: 7, difficulty: 2, theme: t.id })));
const BOUNDS: ArenaBounds = { x0: -16, x1: 16, z0: 12, z1: 48 };
const ARENAS = Array.from({ length: 40 }, (_, i) => {
  let a = generateArena(9000 + i, BOUNDS);
  for (let st = 0; st < 3; st++) a = mutateArena(a, BOUNDS);
  return a;
});

describe("atorno sin solapes", () => {
  it("la incursión no atraviesa piezas sólidas entre sí", () => {
    const bad: string[] = [];
    for (const m of MAPS) for (const r of m.rooms) {
      if (r.kind === "start" || r.kind === "loot") continue;
      for (const s of intruders(r)) bad.push(`sala ${r.i} (${r.style}/${r.shape}): ${s}`);
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });

  it("las arenas no colocan coberturas solapadas", () => {
    const bad: string[] = [];
    for (const a of ARENAS) {
      const covers: ArenaCover[] = a.covers;
      for (let i = 0; i < covers.length; i++) for (let j = i + 1; j < covers.length; j++) {
        const p = covers[i], q = covers[j];
        const ox = Math.min(p.x + p.w / 2, q.x + q.w / 2) - Math.max(p.x - p.w / 2, q.x - q.w / 2);
        const oz = Math.min(p.z + p.d / 2, q.z + q.d / 2) - Math.max(p.z - p.d / 2, q.z - q.d / 2);
        const oy = Math.min(p.h, q.h);
        if (ox > EPS && oz > EPS && oy > EPS) bad.push(`semilla ${a.seed} etapa ${a.stage}: ${p.kind} × ${q.kind}`);
      }
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });
});