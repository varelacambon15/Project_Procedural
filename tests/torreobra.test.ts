import { describe, expect, it } from "vitest";
import { generateRaid, RAID_THEMES, topOf, type DoorSide, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { compon, cruzable, OBRAS, obras } from "../src/game/torreobra";

const PUERTAS: DoorSide[][] = [["s"], ["s", "n"], ["w", "e"], ["n", "e"], ["s", "w", "n"], ["e", "s", "w"], ["n", "s", "e", "w"]];
const sala = (w = 30, d = 30): RaidRoom => ({ i: 1, kind: "fight", goal: "purge", limit: 0, cx: 0, cz: 0, w, d, cell: [0, 0], covers: [], enemies: [], h: 6, shape: "box" }) as unknown as RaidRoom;
const choca = (a: RaidBox, b: RaidBox) => Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2) > 0.05 && Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2) > 0.05 && Math.min(topOf(a), topOf(b)) - Math.max(a.y ?? 0, b.y ?? 0) > 0.05;
describe("salas compuestas del Shaft", () => {
  it("cada composición cabe con una o dos puertas, deja pasar de una a otra y tiene altura a la que se sube andando", () => {
    const fallos: string[] = []; for (const id of OBRAS) for (const p of PUERTAS.slice(0, 4)) { let bien = 0; for (let s = 1; s <= 6; s++) { const q = compon(id, sala(), p, Object.fromEntries(p.map((d) => [d, 7])), s * 977); if (!q) continue; bien++; const c = cruzable({ ...sala(), ...q }, p); if (!c.puertas || c.alto < 6) fallos.push(`${id} ${p}`); } if (!bien) fallos.push(`${id} ${p}: nunca`); } expect(fallos).toEqual([]);
  });
  it("nada se mete dentro de otra cosa, nada flota sin apoyo y todo queda dentro de la sala", () => {
    const malo: string[] = []; for (const id of OBRAS) for (const p of PUERTAS) for (let s = 1; s <= 4; s++) { const q = compon(id, sala(), p, Object.fromEntries(p.map((d) => [d, 8])), s * 331); if (!q) continue; q.covers.forEach((a, i) => { if (a.kind === "hazard") return; if (Math.abs(a.x) + a.w / 2 > q.w / 2 || Math.abs(a.z) + a.d / 2 > q.d / 2 || topOf(a) > q.h) malo.push(`${id} fuera ${a.kind}`); if (a.kind === "barrier" && (a.y ?? 0) > 0 && !q.covers.some((b) => Math.abs(topOf(b) - a.y!) < 0.05 && Math.abs(a.x - b.x) < b.w / 2 && Math.abs(a.z - b.z) < b.d / 2)) malo.push(`${id} ${p} flota ${a.x.toFixed(1)},${a.z.toFixed(1)}`); for (const b of q.covers.slice(i + 1)) if (b.kind !== "hazard" && choca(a, b)) malo.push(`${id} ${a.kind}+${b.kind}`); }); } expect([...new Set(malo)]).toEqual([]);
  });
  it("en una planta de verdad salen varias, sin repetir seguidas, y la misma semilla da las mismas", () => {
    let n = 0, salas = 0; const vistas = new Set<string>(); for (let s = 1; s <= 40; s++) { const th = RAID_THEMES[s % RAID_THEMES.length].id, m = () => generateRaid(s * 131, { rooms: 9, difficulty: 1, theme: th, layout: "chain", hondo: true }); const a = m(), o = obras(a, 4); expect(obras(m(), 4)).toEqual(o); for (let i = 1; i < o.length; i++) expect(o[i].id).not.toBe(o[i - 1].id); n += o.length; salas += a.rooms.filter((r) => r.kind === "fight").length; o.forEach((q) => vistas.add(q.id)); }
    expect(vistas.size).toBe(OBRAS.length); expect(n / salas).toBeGreaterThan(0.45);
  });
});
