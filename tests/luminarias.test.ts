// Luminarias con forma y luz pintada: lo esencial. Coste por lámpara, ninguna luz real nueva, nada en el paso ni que pare balas,
// caída de luz correcta y parpadeo suave (fijo con «Reducir destellos»).
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { RAID_THEMES, doorsOf, doorWidth, isSurface, rng, topOf } from "../src/game/raidgen";
import { fixture, flicker, floorFall, POOL_R, roomLuminaires, wallFall, type LumKind } from "../src/game/luminaires";
import { fixtureTris, LumBatch } from "../src/game/lummesh";
import { settings } from "../src/game/settings";

const KINDS: LumKind[] = ["louver", "tubes", "cage", "bell", "slab", "bar", "pendant", "grow", "laylight", "flood", "bulkhead", "upright", "sconce", "post", "beacon", "box", "street"];
const build = (theme: string, seed = 11) => {
  const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} };
  const raid = new Raid(new THREE.Scene(), hooks); raid.start(seed, { rooms: 7, difficulty: 0, theme }); return { raid, hooks };
};
const group = (raid: Raid) => (raid as unknown as { group: THREE.Group }).group;

describe("luminarias", () => {
  it("cada una tiene carcasa y algo que luce, y no pasa de su presupuesto", () => {
    for (const k of KINDS) {
      const f = fixture(k), o = { drop: 1.1 }, full = fixtureTris(k, o), low = fixtureTris(k, { ...o, low: true }); // (con su suspensión)
      expect(f.parts.length, k).toBeGreaterThan(1); if (k !== "box") expect(f.lens.length, k).toBeGreaterThan(0);
      expect(full, k).toBeLessThanOrEqual(1500); expect(low, k).toBeLessThanOrEqual(Math.min(1200, full));
    }
  });
  it.each(RAID_THEMES.map((t) => t.id))("%s: sin luces reales, tres mallas de luz como mucho y sin parar balas", (theme) => {
    const { raid, hooks } = build(theme); let real = 0; const own: Record<string, number> = {};
    group(raid).traverse((o) => { if ((o as THREE.Light).isLight) real++; if (o.name.startsWith("lum_") && o.parent === group(raid)) { own[o.name] = (own[o.name] ?? 0) + 1; expect(hooks.shootables).not.toContain(o); const p = (o as THREE.Mesh).geometry.attributes.position.array; expect(p.some((v) => !Number.isFinite(v))).toBe(false); } });
    expect(real).toBe(0); expect(own).toEqual({ lum_lens: 1, lum_paint: 1, lum_halo: 1 });
  });
  it.each(RAID_THEMES.map((t) => t.id))("%s: ninguna estorba: por encima de la cabeza o pegada a la pared, y lejos del hueco de la puerta", (theme) => {
    for (const seed of [11, 4]) {
      const { raid } = build(theme, seed), map = raid.map!; let n = 0;
      for (const q of map.rooms) {
        const doors = doorsOf(map, q).map((s) => [s, doorWidth(map, q, s)] as const), top = Math.max(0, ...q.covers.filter(isSurface).map(topOf)), open = theme === "arena" || theme === "skyline" || theme === "nexus", spec = { H: q.h, w: q.w, d: q.d, parapet: open ? 1.2 : undefined, top, doors, tall: [], sealed: true };
        const list = roomLuminaires(theme, spec, rng(q.i + 1)); n += list.length; expect(roomLuminaires(theme, spec, rng(q.i + 1))).toEqual(list);
        for (const p of list) {
          const f = fixture(p.kind, p.opt);
          if (p.mount === "techo") expect(p.y - f.reach, `${p.kind} en ${q.i}`).toBeGreaterThanOrEqual(theme === "arena" ? 2.9 : Math.min(q.h - 0.5, Math.max(3, top + 2)));
          else {
            const wx = q.w / 2 - Math.abs(p.x), wz = q.d / 2 - Math.abs(p.z); expect(Math.min(wx, wz)).toBeLessThanOrEqual(0.01); // en el plano de su pared o en el peto
            if (p.mount === "pared") expect(f.reach, p.kind).toBeLessThanOrEqual(0.4);
            for (const [s, w] of doors) { const ax = s === "n" || s === "s", off = ax ? p.z * (s === "n" ? 1 : -1) - q.d / 2 : p.x * (s === "e" ? 1 : -1) - q.w / 2; if (Math.abs(off) < 0.6) expect(Math.abs(ax ? p.x : p.z), `${p.kind} en la puerta ${s}`).toBeGreaterThan(w / 2 + 0.3); }
          }
        }
      }
      expect(n).toBeGreaterThan(map.rooms.length);
    }
  });
  it("no se crea ninguna luz en sus módulos", () => { for (const f of ["luminaires", "lummesh", "raidlum"]) expect(readFileSync(new URL(`../src/game/${f}.ts`, import.meta.url), "utf8")).not.toMatch(/new THREE\.\w*Light\(/); });
  it("la luz pintada cae con la distancia y llega a cero en el borde", () => {
    expect(floorFall(0)).toBe(1); expect(floorFall(1)).toBeCloseTo(0.25, 1); expect(floorFall(POOL_R)).toBe(0);
    for (let r = 0; r < POOL_R; r += 0.1) expect(floorFall(r + 0.1)).toBeLessThan(floorFall(r));
    expect(wallFall(0, 1 / Math.sqrt(3))).toBeCloseTo(1, 1); expect(wallFall(0, 0)).toBe(0); expect(wallFall(1, 0.6)).toBeLessThan(wallFall(0, 0.6));
  });
  it("el titubeo es suave y se detiene con «Reducir destellos»", () => {
    let dips = 0, was = false; for (let t = 0; t < 60; t += 0.01) { const k = flicker(t, 0.3, false); expect(k).toBeGreaterThanOrEqual(0.5); expect(k).toBeLessThanOrEqual(1); expect(flicker(t, 0.3, true)).toBe(0.85); if (k < 0.8 && !was) dips++; was = k < 0.8; }
    expect(dips / 60).toBeLessThan(1);
    const b = new LumBatch(), prev = settings.reduceFlash; settings.reduceFlash = true; b.update(0.1); expect(b.uniforms.uSteady.value).toBe(1); settings.reduceFlash = false; b.update(0.1); expect(b.uniforms.uSteady.value).toBe(0); settings.reduceFlash = prev;
  });
  it("una lámpara fundida no pinta luz ni halo", () => { const b = new LumBatch(), o = { tint: 0xffffff, state: "dead" as const }, { at, half } = b.put("louver", { L: 3 }, 0, 5, 0, 0, o); b.pool(at, half, true, 0, [{ s0: -9, s1: 9, t0: -9, t1: 9 }], 30, o); expect(b.finish().map((m) => m.name).filter((n) => n.startsWith("lum_"))).toEqual(["lum_lens"]); });
});
