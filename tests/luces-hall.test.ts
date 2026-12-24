// Luces hall (carril D): el alumbrado del hall como sistema de luces del juego —las 8
// PointLight de world y las pintadas LumBatch del hall— existe una vez, dentro de la caja
// declarada (world.ts:83-85) y con los campos de luminaires/lummesh. Heredado sin recontar:
// los 23 spots y las 8 keyLights de nightcity ya los midió nightcity-sana.
import "./fakedom";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { LUM_STYLE, fixture, flicker, floorFall, hangDrop, lumStyle, poolAmp, wallAmp, wallFall, type LumKind } from "../src/game/luminaires";
import { LumBatch } from "../src/game/lummesh";
import { settings } from "../src/game/settings";

const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), "utf8");
const lumSrc = src("luminaires.ts");
const KINDS = [...lumSrc.split("\n")[10].matchAll(/"([a-z]+)"/g)].map((x) => x[1]) as LumKind[];
const OPTS = [{}, { low: true }, { L: 2.6, drop: 0.5, w: 1.2, h: 1.4, body: "dark" as const }];

describe("luces hall: declaraciones de luminarias (luminaires/lummesh)", () => {
  it("los 17 kinds de LumKind construyen fixture completo y válido en todas las opts", () => {
    expect(KINDS).toHaveLength(17);
    expect(new Set(KINDS).size).toBe(17);
    for (const kind of KINDS) for (const opt of OPTS) {
      const f = fixture(kind, opt);
      expect(f.parts.length, kind).toBeGreaterThan(0);
      if (kind === "box") expect(f.lens, kind).toHaveLength(0); // la cara la pone lummesh (luminaires.ts:132)
      else expect(f.lens.length, kind).toBeGreaterThan(0);
      expect(f.src.every(Number.isFinite), kind).toBe(true);
      expect(f.half).toBeGreaterThanOrEqual(0);
      expect(f.reach).toBeGreaterThan(0);
      expect(f.wide).toBeGreaterThan(0);
      for (const p of f.parts) {
        expect(["box", "cyl", "torus", "tube"]).toContain(p.shape);
        expect(typeof p.role === "string" && p.role.length > 0).toBe(true);
      }
      for (const l of f.lens) {
        expect(["plate", "tube", "cone", "dome"]).toContain(l.s);
        expect([l.x, l.y, l.z, l.w, l.d, l.e, l.edge].every(Number.isFinite), kind).toBe(true);
        expect(l.w).toBeGreaterThan(0);
        expect(l.d).toBeGreaterThan(0);
        expect(l.e).toBeGreaterThan(0);
        expect(l.edge).toBeGreaterThanOrEqual(0);
        expect(l.edge).toBeLessThanOrEqual(l.e + 1e-9);
        if (l.c !== undefined) expect(Number.isInteger(l.c) && l.c >= 0 && l.c <= 0xffffff).toBe(true);
      }
      for (const h of f.halos) {
        expect(h.at.every(Number.isFinite)).toBe(true);
        expect(h.r).toBeGreaterThan(0);
        expect(h.e).toBeGreaterThan(0);
      }
    }
  });

  it("hangDrop nunca deja la luminaria donde un jugador de pie pueda tocarla (luminaires.ts:159-162)", () => {
    for (const kind of KINDS) for (const H of [7.5, 9, 12]) for (const top of [0, 1.5]) for (const want of [0, 0.42, 1.5, 3]) {
      const drop = hangDrop(kind, want, H, top);
      expect(drop).toBeGreaterThanOrEqual(0);
      expect(drop).toBeLessThanOrEqual(want);
      const bottom = H - fixture(kind, { drop, low: true }).reach;
      expect(bottom, `${kind} H=${H} top=${top} want=${want}`).toBeGreaterThanOrEqual(Math.max(3.05, top + 2.05) - 1e-9);
    }
  });

  it("caídas y titileo declarados: floorFall/wallFall en [0,1], amps topados, flicker ≥0.5", () => {
    for (let rho = 0; rho <= 5; rho += 0.1) {
      const v = floorFall(rho);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      if (rho >= 2.3) expect(v).toBe(0);
    }
    expect(wallFall(0, 0)).toBe(0);
    expect(wallFall(3, -1)).toBe(0);
    for (let t = -5; t <= 5; t += 0.5) for (let s = 0; s <= 10; s += 0.5) {
      const v = wallFall(t, s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1.001);
    }
    expect(wallFall(0, 1 / Math.sqrt(3))).toBeCloseTo(1, 2);
    for (const P of [9, 14, 18, 20, 28, 30, 32, 36, 46]) for (const h of [0.3, 1, 3, 7.5]) for (const a of [0.05, 0.5, 1.8]) {
      expect(poolAmp(P, h, a)).toBeLessThanOrEqual(1.5);
      expect(poolAmp(P, h, a)).toBeGreaterThanOrEqual(0);
      expect(wallAmp(P, h)).toBeLessThanOrEqual(1.1);
      expect(wallAmp(P, h)).toBeGreaterThanOrEqual(0);
    }
    for (const phase of [0, 0.37, 5, 39.9]) for (let t = 0; t < 20; t += 0.01) {
      const v = flicker(t, phase, false);
      expect(v).toBeGreaterThanOrEqual(0.5 - 1e-12);
      expect(v).toBeLessThanOrEqual(1);
      expect(flicker(t, phase, true)).toBe(0.85);
    }
  });

  it("LUM_STYLE completo por tema (interfaz 139): kinds válidos, fracciones con hueco a on", () => {
    const entries = Object.entries(LUM_STYLE);
    expect(entries).toHaveLength(10);
    for (const [name, st] of entries) {
      for (const f of ["ceil", "hall", "wall"] as const) expect(KINDS, `${name}.${f}`).toContain(st[f]);
      expect(st.L).toBeGreaterThan(0);
      expect(st.per).toBeGreaterThan(0);
      expect(st.drop).toBeGreaterThanOrEqual(0);
      expect(st.k).toBeGreaterThan(0);
      expect(st.power).toBeGreaterThan(0);
      expect(st.dead).toBeGreaterThanOrEqual(0);
      expect(st.flick).toBeGreaterThanOrEqual(0);
      expect(st.dead + st.flick).toBeLessThan(1);
      expect(["red", "amber"]).toContain(st.beacon);
      expect(Number.isInteger(st.tint) && st.tint >= 0 && st.tint <= 0xffffff).toBe(true);
    }
    expect(lumStyle("inexistente")).toBe(LUM_STYLE.datacore); // 152
  });
});

describe("luces hall: LumBatch real (lummesh)", () => {
  it("cuenta cada put una vez, topa la sala a 15 de 16, y finish emite las 3 mallas con nombre único", () => {
    const b = new LumBatch();
    expect(b.uniforms.uOn.value).toHaveLength(16); // lummesh.ts:51,141
    b.put("tubes", { L: 1.05, drop: 0.12 }, -22.9, 3.5, 15.4, Math.PI / 2, { tint: 0xffd060, k: 0.9 });
    b.put("bar", { L: 2.4, drop: 0.42 }, 14, 7.5, 8, 0, { tint: 0xffd060, k: 0.9 });
    const { at, half } = b.put("slab", { L: 4 }, 41, 6.5, 18, 0, { tint: 0xa8e4ea, k: 0.75 });
    b.pool(at, half, true, 0.03, [{ s0: 25.5, s1: 56.5, t0: 4.5, t1: 31.5 }], 16, { tint: 0xa8e4ea, k: 0.75 });
    b.put("bar", { L: 2.4, drop: 0.42 }, -14, 7.5, 8, 0, { tint: 0xffd060, k: 0.9, state: "flick" });
    b.put("tubes", { L: 1.05 }, 22.9, 3.5, 22, Math.PI / 2, { tint: 0xffd060, state: "dead", room: 99 });
    expect(b.count.lamps).toBe(5);
    expect(b.count.flick).toBe(1);
    expect(b.count.dead).toBe(1);
    expect(b.count.pools).toBeGreaterThanOrEqual(1);
    b.seal(99, true);
    expect(b.uniforms.uOn.value[15]).toBe(1);
    const meshes = b.finish();
    const named = meshes.filter((m) => m.name.startsWith("lum_")).map((m) => m.name);
    expect(named).toEqual(["lum_lens", "lum_paint", "lum_halo"]); // lummesh.ts:196-200, una vez por modo
    for (const m of meshes) if (m.name.startsWith("lum_")) expect(m.userData.noMerge).toBe(true);
    const lens = meshes.find((m) => m.name === "lum_lens")!;
    const anim = (lens.geometry.getAttribute("aAnim") as THREE.BufferAttribute).array;
    for (let i = 2; i < anim.length; i += 3) expect(anim[i]).toBeLessThanOrEqual(15);
    const prev = settings.reduceFlash;
    settings.reduceFlash = false;
    b.update(0.1);
    expect(b.uniforms.uSteady.value).toBe(0);
    settings.reduceFlash = true;
    b.update(0.1);
    expect(b.uniforms.uSteady.value).toBe(1);
    settings.reduceFlash = prev;
  });
});

describe("luces hall: el sistema en world (solo lectura)", () => {
  it("8 PointLight declaradas sin posición duplicada; las 2 del hall dentro de la caja", () => {
    const w = src("world.ts");
    expect(w).toContain("8 luces en total (el número de luces no cambia nunca");
    expect(w).toContain("new THREE.PointLight(WARM, 34, 24, 1.4)");
    const line = w.split("\n").find((l) => l.includes("for (const [x, z, y] of"))!;
    const fixed = [...line.matchAll(/\[(-?\d+),\s*(-?\d+),\s*(H|RH)\]/g)].map((x) => [x[1], x[2], x[3]]);
    expect(fixed).toEqual([["-14", "8", "H"], ["14", "8", "H"], ["-10", "-55", "RH"], ["10", "-22", "RH"]]);
    expect(w).toContain("city.group.visible = on"); // de noche las 4 del campo se recolocan (992); hall y oleadas siguen (990)
    expect(w).toContain("i >= 2 && i < 6 ? city.keyLights[i - 2]");
  });

  it("las 5 pintadas de puesto (hueLamp) son distintas y caen en la caja del hall", () => {
    const w = src("world.ts");
    const calls = [...w.matchAll(/hueLamp\((-?[\d.]+),\s*(-?[\d.]+),\s*(true|false)\)/g)].map((x) => ({ x: +x[1], z: +x[2], alongX: x[3] === "true" }));
    expect(calls).toHaveLength(5);
    expect(new Set(calls.map((c) => `${c.x},${c.z}`)).size).toBe(5);
    for (const c of calls) {
      expect(Math.abs(c.x)).toBeLessThanOrEqual(24);
      expect(c.z).toBeGreaterThanOrEqual(0);
      expect(c.z).toBeLessThanOrEqual(28);
    }
    expect(w).toContain('lb.put("bar"'); // barras de las lámparas del hall/oleadas vía alias lb (942)
  });
});
