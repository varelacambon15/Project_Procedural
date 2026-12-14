// Atrezo de escenario (encargo Â«mobiliario y decoraciÃ³n segÃºn la ambientaciÃ³nÂ»): el catÃ¡logo tiene piezas de volumen con
// dos variantes, y la colocaciÃ³n deja libres las puertas y el centro, no pisa coberturas ni se solapa consigo misma.
// Como es decoraciÃ³n (sin colisiÃ³n), las pruebas ademÃ¡s cruzan la sala de puerta a puerta contando sus huellas como
// obstÃ¡culos: si el atrezo bloqueara el paso, no habrÃ­a camino.
import { describe, expect, it } from "vitest";
import { RAID_THEMES, doorsOf, generateRaid, isSurface, topOf } from "../src/game/raidgen";
import { PROP_DEFS, PROP_KINDS, PROP_VARIANTS, propSetFor, type PropAmbience } from "../src/game/props/catalog";
import { centerRect, layoutArenaProps, layoutCoreProps, layoutFaceProps, layoutRoomProps, propRect, type PropInstance } from "../src/game/props/place";

const SEEDS = [11, 47, 83, 129];
const MAPS = RAID_THEMES.flatMap((t) => SEEDS.map((s) => generateRaid(4000 + s, { rooms: 7, difficulty: 2, theme: t.id })));
const MODES: PropAmbience[] = ["survival", "defense", "hack", "shaft", "clone"];

/** Huellas de dos piezas se solapan (> 5 cm). */
function overlap(a: PropInstance, b: PropInstance): boolean {
  const p = propRect(a.id, a.x, a.z, a.rot), q = propRect(b.id, b.x, b.z, b.rot);
  return Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0.05 && Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) > 0.05;
}

/** Celda de 0,4 m libre: recorre desde la primera puerta y comprueba que llega a las demÃ¡s (con el atrezo como muro). */
function pathBetweenDoors(room: { cx: number; cz: number; w: number; d: number; covers: { x: number; z: number; w: number; d: number; h: number; y?: number; kind?: string }[] }, doors: ("n" | "s" | "e" | "w")[], props: PropInstance[]): boolean {
  if (doors.length < 2) return true;
  const S = 0.4, nx = Math.floor(room.w / S), nz = Math.floor(room.d / S);
  const block = (x: number, z: number) => {
    if (props.some((p) => { const r = propRect(p.id, p.x, p.z, p.rot); return x > r.x0 - 0.25 && x < r.x1 + 0.25 && z > r.z0 - 0.25 && z < r.z1 + 0.25; })) return true;
    return room.covers.some((c) => {
      if (c.kind === "hazard" || c.kind === "deck") return false;
      const y0 = c.y ?? 0;
      if (y0 >= 1.9) return false;
      if (isSurface(c) && c.kind === "step") return false;
      return Math.abs(x - c.x) < c.w / 2 + 0.25 && Math.abs(z - c.z) < c.d / 2 + 0.25 && y0 < 1.7 && topOf(c) > 0.3;
    });
  };
  const idx = (x: number, z: number) => Math.floor((z - room.cz + room.d / 2) / S) * nx + Math.floor((x - room.cx + room.w / 2) / S);
  const doorPoint = (sd: "n" | "s" | "e" | "w") => sd === "n" ? [room.cx, room.cz + room.d / 2 - 2.2] : sd === "s" ? [room.cx, room.cz - room.d / 2 + 2.2] : sd === "e" ? [room.cx + room.w / 2 - 2.2, room.cz] : [room.cx - room.w / 2 + 2.2, room.cz];
  const first = doorPoint(doors[0]), start = idx(first[0], first[1]);
  const seen = new Set<number>([start]), q = [start];
  while (q.length) {
    const n = q.pop()!, ix = n % nx, iz = Math.floor(n / nx);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = ix + dx, z = iz + dz;
      if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
      const id = z * nx + x, px = room.cx - room.w / 2 + (x + 0.5) * S, pz = room.cz - room.d / 2 + (z + 0.5) * S;
      if (seen.has(id) || block(px, pz)) continue;
      seen.add(id); q.push(id);
    }
  }
  return doors.slice(1).every((sd) => { const [x, z] = doorPoint(sd); return seen.has(idx(x, z)); });
}

describe("atrezo de escenario", () => {
  it("el catÃ¡logo tiene al menos 20 objetos distintos, cada uno con dos variantes y volumen real", () => {
    expect(PROP_KINDS.length).toBeGreaterThanOrEqual(20);
    expect(PROP_VARIANTS).toBe(2);
    for (const id of PROP_KINDS) {
      const d = PROP_DEFS[id];
      expect(d.parts.length).toBeGreaterThanOrEqual(3);
      expect(d.alt?.length ?? 0).toBeGreaterThanOrEqual(3);
      expect(d.w).toBeGreaterThan(0); expect(d.d).toBeGreaterThan(0); expect(d.h).toBeGreaterThan(0);
    }
  });

  it("cada ambientaciÃ³n tiene su juego y al menos una pieza grande propia", () => {
    for (const amb of ["incursion", ...MODES] as PropAmbience[]) {
      const themes = amb === "incursion" || amb === "campaign" ? RAID_THEMES.map((t) => t.id) : [undefined];
      for (const theme of themes) {
        const set = propSetFor(amb, theme);
        expect(set.items.length).toBeGreaterThanOrEqual(3);
        expect(set.big.length).toBeGreaterThanOrEqual(1);
        for (const id of set.big) expect(PROP_DEFS[id].big).toBe(true);
      }
    }
  });

  it("la incursiÃ³n coloca el atrezo dentro de la sala, sin solapes y con el centro y las puertas libres", () => {
    const bad: string[] = [];
    let rooms = 0, bigRooms = 0;
    for (const m of MAPS) for (const room of m.rooms) {
      if (room.kind === "start") continue;
      rooms++;
      const doors = doorsOf(m, room);
      const props = layoutRoomProps("incursion", m.theme, room, doors, () => 0.37, room.covers, 20);
      const center = centerRect(room);
      if (props.some((p) => PROP_DEFS[p.id].big)) bigRooms++;
      for (let i = 0; i < props.length; i++) {
        const p = props[i], r = propRect(p.id, p.x, p.z, p.rot);
        if (r.x0 < room.cx - room.w / 2 - 0.01 || r.x1 > room.cx + room.w / 2 + 0.01 || r.z0 < room.cz - room.d / 2 - 0.01 || r.z1 > room.cz + room.d / 2 + 0.01) bad.push(`fuera ${p.id} sala ${room.i}`);
        if (Math.min(r.x1, center.x1) - Math.max(r.x0, center.x0) > 0 && Math.min(r.z1, center.z1) - Math.max(r.z0, center.z0) > 0) bad.push(`centro ${p.id} sala ${room.i}`);
        for (let j = i + 1; j < props.length; j++) if (overlap(p, props[j])) bad.push(`solape ${p.id}Ã—${props[j].id} sala ${room.i}`);
        for (const c of room.covers) {
          if (c.kind === "hazard") continue;
          const cr = { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 };
          if (Math.min(r.x1, cr.x1) - Math.max(r.x0, cr.x0) > 0.05 && Math.min(r.z1, cr.z1) - Math.max(r.z0, cr.z0) > 0.05) bad.push(`cobertura ${p.id} sala ${room.i}`);
        }
      }
      if (props.length >= 3 && doors.length >= 2 && !pathBetweenDoors(room, doors, props)) bad.push(`paso bloqueado sala ${room.i}`);
    }
    expect(bad.slice(0, 12)).toEqual([]);
    expect(rooms).toBeGreaterThan(50);
    expect(bigRooms).toBeGreaterThan(rooms * 0.5);
  });

  it("el atrezo nunca se mete en la franja de una puerta ni cruza el paso entre puertas", () => {
    const bad: string[] = [];
    for (const m of MAPS) for (const room of m.rooms) {
      if (room.kind === "start") continue;
      const doors = doorsOf(m, room);
      const props = layoutRoomProps("incursion", m.theme, room, doors, () => 0.61, room.covers, 20);
      for (const p of props) {
        const r = propRect(p.id, p.x, p.z, p.rot);
        for (const sd of doors) {
          if (sd === "n" || sd === "s") {
            const wall = room.cz + (sd === "n" ? 1 : -1) * (room.d / 2 - 2.8);
            if (Math.abs((r.z0 + r.z1) / 2 - wall) < 2.8 + (r.z1 - r.z0) / 2 + 0.2 && Math.abs((r.x0 + r.x1) / 2 - room.cx) < 2.5 + (r.x1 - r.x0) / 2 + 0.2) bad.push(`puerta ${sd} ${p.id} sala ${room.i}`);
          } else {
            const wall = room.cx + (sd === "e" ? 1 : -1) * (room.w / 2 - 2.8);
            if (Math.abs((r.x0 + r.x1) / 2 - wall) < 2.8 + (r.x1 - r.x0) / 2 + 0.2 && Math.abs((r.z0 + r.z1) / 2 - room.cz) < 2.5 + (r.z1 - r.z0) / 2 + 0.2) bad.push(`puerta ${sd} ${p.id} sala ${room.i}`);
          }
        }
      }
    }
    expect(bad.slice(0, 12)).toEqual([]);
  });

  it("la arena (supervivencia y defensa) coloca su atrezo sin solapes y deja la entrada y el ruedo libres", () => {
    const b = { x0: -16, x1: 16, z0: 12, z1: 48 };
    const bad: string[] = [];
    for (const amb of ["survival", "defense"] as const) for (let i = 0; i < 12; i++) {
      const covers = Array.from({ length: 8 }, (_, k) => ({ x: -14 + (k * 4.1) % 28, z: 18 + (k * 7.7) % 24, w: 1.6, d: 1.4 }));
      const props = layoutArenaProps(amb, b, () => 0.23 + i * 0.01, covers, [], 10);
      for (let j = 0; j < props.length; j++) {
        const p = props[j], r = propRect(p.id, p.x, p.z, p.rot);
        if (r.x0 < b.x0 || r.x1 > b.x1 || r.z0 < b.z0 || r.z1 > b.z1) bad.push(`fuera ${amb} ${p.id}`);
        if (Math.abs(p.x - (b.x0 + b.x1) / 2) < 3 && p.z < b.z0 + 14) bad.push(`entrada ${amb} ${p.id}`);
        for (let k = j + 1; k < props.length; k++) if (overlap(p, props[k])) bad.push(`solape ${amb} ${p.id}Ã—${props[k].id}`);
        for (const c of covers) { const cr = { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 }; if (Math.min(r.x1, cr.x1) - Math.max(r.x0, cr.x0) > 0.05 && Math.min(r.z1, cr.z1) - Math.max(r.z0, cr.z0) > 0.05) bad.push(`cobertura ${amb} ${p.id}`); }
      }
    }
    expect(bad.slice(0, 12)).toEqual([]);
  });

  it("la defensa arma el puesto fortificado en anillo alrededor del nÃºcleo, sin solapes ni pisar el nÃºcleo", () => {
    for (let i = 0; i < 12; i++) {
      const props = layoutCoreProps("defense", { x: 0, z: 0 }, 5.5, () => 0.19 + i * 0.061, 10);
      expect(props.length).toBeGreaterThanOrEqual(6);
      for (let j = 0; j < props.length; j++) {
        const p = props[j];
        expect(Math.hypot(p.x, p.z)).toBeGreaterThan(5.5);
        for (let k = j + 1; k < props.length; k++) expect(overlap(p, props[k])).toBe(false);
      }
    }
  });

  it("la calle de la caza de clones arrima contenedores, puestos y neones a las fachadas sin amontonarse", () => {    const faces = Array.from({ length: 60 }, (_, i) => ({ x: (i % 8) * 20 - 70, z: Math.floor(i / 8) * 20 - 60, nx: i % 2 ? 1 : 0, nz: i % 2 ? 0 : 1, w: 8 + (i % 5) * 3 }));
    const props = layoutFaceProps(faces, () => 0.41, 26);
    expect(props.length).toBeGreaterThan(20);
    for (let i = 0; i < props.length; i++) for (let j = i + 1; j < props.length; j++) expect(overlap(props[i], props[j])).toBe(false);
  });
});

