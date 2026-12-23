// Compuertas de sala (gates.ts): movimiento con peso, estados, presupuesto y que siempre dejan salir.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GATE_H, GATE_T, Gate, gateFrame, gateGoal, gateLeaf, gateMotion, gateSinks, gateState, gateStep, liftEase, liftGear } from "../src/game/gates";
import { partsByRole } from "../src/game/props/shapes";
import { doorWidth, doorsOf, generateRaid, RAID_THEMES } from "../src/game/raidgen";
import { GATE_SOUND } from "../src/game/audio";

const dt = 1 / 60;
const run = (m: ReturnType<typeof gateMotion>, s: number) => { const ks: number[] = [], ev: string[] = []; for (let t = 0; t < s; t += dt) { const e = gateStep(m, dt); if (e) ev.push(e); ks.push(m.k); } return { ks, ev }; };

describe("compuertas", () => {
  it("cierran con peso: aceleran, dan un golpe, rebotan y echan los cerrojos", () => {
    const m = gateMotion(); gateGoal(m, "closed"); expect(gateState(m)).toBe("open");
    const { ks, ev } = run(m, 1.2), v = ks.slice(1).map((k, i) => ks[i] - k), hit = ks.findIndex((k) => k < 0.03);
    expect(v[2]).toBeLessThan(v[hit - 3]); expect(hit * dt).toBeLessThan(GATE_T.close + 0.05);
    expect(Math.max(...ks.slice(hit + 3))).toBeGreaterThan(0.015); expect(ev).toEqual(["slam", "bolt"]); expect(gateState(m)).toBe("locked");
  });
  it("abren después de soltar los cerrojos y acaban abiertas del todo", () => {
    const m = gateMotion(true); gateGoal(m, "open"); const a = run(m, GATE_T.unlock * 0.8);
    expect(m.k).toBeLessThan(0.01); expect(m.bolt).toBe(0); expect(a.ev).toEqual(["unlock"]); expect(gateState(m)).toBe("moving");
    run(m, 1); expect(m.k).toBe(1); expect(gateState(m)).toBe("open");
  });
  it("si se reabre a medio cerrar no pega saltos", () => {
    const m = gateMotion(); gateGoal(m, "closed"); run(m, 0.25); const k = m.k; gateGoal(m, "open"); gateStep(m, dt); expect(Math.abs(m.k - k)).toBeLessThan(0.02);
    expect(liftEase(0)).toBe(0); expect(liftEase(1)).toBe(1);
  });
  it("cartel y hojas siguen al estado", () => {
    const g = new Gate(4), few = g.group.children.length; g.set("closed"); expect(g.group.children.length).toBe(few + 2); // (hojas solo al cerrarse)
     for (let i = 0; i < 90; i++) g.update(dt); expect(g.state).toBe("locked");
    g.set("open"); for (let i = 0; i < 90; i++) g.update(dt); expect(g.state).toBe("open");
  });
  it("caben en 3.000 triángulos y las hojas se guardan enteras dentro del muro en las salas de los diez temas", () => {
    const tris = (p: Parameters<typeof partsByRole>[0]) => [...partsByRole(p, () => 1).values()].reduce((a, g) => a + g.attributes.position.count / 3, 0);
    const widths = new Set<number>(), short: string[] = [];
    for (const t of RAID_THEMES) for (let s = 1; s <= 6; s++) { const map = generateRaid(s, { rooms: 7, difficulty: 1, theme: t.id }); for (const r of map.rooms) for (const sd of doorsOf(map, r)) {
      const w = doorWidth(map, r, sd), len = sd === "n" || sd === "s" ? r.w : r.d; widths.add(w); if (t.id !== "skyline" && !gateSinks(len, w) && (len + 2 - w) / 2 < w / 2) short.push(`${t.id} ${s} sala ${r.i}: hoja ${w / 2} m, muro ${(len - w) / 2} m`); } }
    expect(short).toEqual([]);
    for (const w of widths) { expect(tris(gateFrame(w)), `marco ${w}`).toBeLessThanOrEqual(3000); expect(tris(gateLeaf(w)), `hoja ${w}`).toBeLessThanOrEqual(3000); }
    expect(tris(liftGear())).toBeLessThanOrEqual(3000);
    const b = new THREE.Box3(); for (const g of partsByRole(gateFrame(4), () => 1).values()) { g.computeBoundingBox(); b.union(g.boundingBox!); }
    expect(Math.max(b.max.z, -b.min.z)).toBeLessThanOrEqual(0.5); expect(b.max.y).toBeLessThanOrEqual(GATE_H); // (no sale del grueso del muro)
  });
  it("los tres sonidos son cortos y no saturan", () => { for (const l of Object.values(GATE_SOUND)) { expect(Math.max(...l.map((e) => e.at + e.len))).toBeLessThan(1); expect(Math.max(...l.map((e) => e.vol))).toBeLessThanOrEqual(0.5); } });
});
