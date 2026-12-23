// Suelos y techos (surfgear.ts): repetición de losas, encaje exacto de los paños, alturas y presupuesto.
import "./fakedom";
import { describe, expect, it } from "vitest";
import { generateRaid, isSurface, RAID_THEMES, rng, topOf } from "../src/game/raidgen";
import { sameTiles, surfPlan, SURF_STYLE } from "../src/game/surfgear";
import { patchGeometry } from "../src/game/surfmesh";
import { partsByRole } from "../src/game/props/shapes";

const rooms = RAID_THEMES.flatMap((t) => [1, 2, 3, 4].flatMap((s) => generateRaid(s, { rooms: 7, difficulty: 1, theme: t.id }).rooms.map((r) => ({ t: t.id, s, r }))));
const plan = ({ t, s, r }: (typeof rooms)[number]) => surfPlan(t, r.w, r.d, r.h, { variants: 3, variant: r.i % 3, sky: t === "skyline", top: Math.max(0, ...r.covers.filter(isSurface).map(topOf)), solid: r.covers.map((c) => ({ x: c.x - r.cx, z: c.z - r.cz, w: c.w, d: c.d })) }, rng(r.i * 6151 + s * 31 + 17));

describe("suelos y techos", () => {
  it("la misma losa se repite como mucho en una cuarta parte de la sala (antes, en toda)", () => {
    let cells = 0, most = 0, cc = 0, cm = 0, worst = 0;
    for (const x of rooms) { const p = plan(x), f = sameTiles(p, x.r.w, x.r.d, false); cells += f.cells; most += f.most; worst = Math.max(worst, f.most / f.cells); if (p.ceil.length && SURF_STYLE[x.t]?.ceil.length) { const c = sameTiles(p, x.r.w, x.r.d, true); cc += c.cells; cm += c.most; } }
    console.log(`suelo: ${(cells / rooms.length).toFixed(0)} losas por sala; iguales ${(cells / rooms.length).toFixed(0)} → ${(most / rooms.length).toFixed(1)} (peor sala ${(worst * 100).toFixed(0)} %); techo: ${((cm / cc) * 100).toFixed(0)} % iguales`);
    expect(most / cells).toBeLessThan(0.25); expect(worst).toBeLessThan(0.45); expect(cm / cc).toBeLessThan(0.25);
  });
  it("los paños cubren la sala justa, sin huecos ni solapes", () => {
    for (const x of rooms) for (const l of [plan(x).floor, plan(x).ceil]) { if (!l.length) continue; expect(l.reduce((a, p) => a + (p.x1 - p.x0) * (p.z1 - p.z0), 0)).toBeCloseTo(x.r.w * x.r.d, 4); for (const p of l) { expect(p.x1 - p.x0).toBeGreaterThan(3.5); expect(p.z1 - p.z0).toBeGreaterThan(3.5); } }
    const g = patchGeometry(plan(rooms[0]).floor, rooms[0].r.w, rooms[0].r.d, true); g.computeBoundingBox(); expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeCloseTo(rooms[0].r.w, 4);
  });
  it("el suelo queda a ras y nada del techo baja donde puede llegar un jugador", () => {
    const bad = new Set<string>();
    for (const x of rooms) { const p = plan(x), top = Math.max(0, ...x.r.covers.filter(isSurface).map(topOf)); for (const g of partsByRole([...p.parts, ...p.hung], () => 1).values()) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > 0.13 && y < Math.max(2.9, top + 1.85)) bad.add(`${x.t} ${x.s}/${x.r.i} y=${y.toFixed(1)}`); if (y > x.r.h + 0.06) bad.add(`${x.t} sale por el techo`); if (Math.abs(P.getX(i)) > x.r.w / 2 + 0.05 || Math.abs(P.getZ(i)) > x.r.d / 2 + 0.05) bad.add(`${x.t} atraviesa el muro`); } } }
    expect([...bad]).toEqual([]);
  });
  it("presupuesto: menos de 12.000 triángulos por sala y es determinista", () => {
    let max = 0; for (const x of rooms) max = Math.max(max, [...partsByRole([...plan(x).parts, ...plan(x).hung], () => 1).values()].reduce((a, g) => a + g.attributes.position.count / 3, 0));
    console.log(`máximo ${max} triángulos por sala`); expect(max).toBeLessThan(12000); expect(plan(rooms[5])).toEqual(plan(rooms[5]));
  });
});
