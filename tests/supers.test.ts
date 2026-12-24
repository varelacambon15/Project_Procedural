import { describe, expect, it } from "vitest";
import { SUPERS, SUPER_IDS, SuperMeter, sampleHand, track } from "../src/game/supers";

describe("súperes: datos", () => {
  it("hay veintinueve y cada línea de tiempo es coherente", () => {
    expect(SUPER_IDS).toHaveLength(29);
    for (const id of SUPER_IDS) {
      const s = SUPERS[id];
      expect(s.hit).toBeGreaterThan(0); expect(s.hit).toBeLessThan(s.duration);
      for (const keys of [s.right, s.left]) {
        expect(keys[0].t).toBe(0); expect(keys[keys.length - 1].t).toBeCloseTo(s.duration, 5);
        for (let i = 1; i < keys.length; i++) expect(keys[i].t).toBeGreaterThan(keys[i - 1].t);
        for (const k of keys) { expect(k.curl).toBeGreaterThanOrEqual(0); expect(k.curl).toBeLessThanOrEqual(1); }
      }
      for (const tr of [s.fov, s.roll, s.lower]) expect(tr[tr.length - 1][0]).toBeCloseTo(s.duration, 5);
      expect(s.lower[0][1]).toBe(0); expect(s.lower[s.lower.length - 1][1]).toBe(0); // el arma vuelve a su sitio
    }
  });
  it("la manos empiezan y acaban en la misma pose (sin saltos al invocar)", () => {
    for (const id of SUPER_IDS) { const s = SUPERS[id], a = sampleHand(s.right, 0), b = sampleHand(s.right, s.duration); expect(a.pos).toEqual(b.pos); expect(a.curl).toBe(b.curl); }
  });
});

describe("súperes: muestreo y medidor", () => {
  it("interpola entre claves y se queda en los extremos", () => {
    const k = [{ t: 0, pos: [0, 0, 0], rot: [0, 0, 0], curl: 0, thumb: 0 }, { t: 1, pos: [2, 0, 0], rot: [90, 0, 0], curl: 1, thumb: 1 }] as Parameters<typeof sampleHand>[0];
    expect(sampleHand(k, -1).pos[0]).toBe(0); expect(sampleHand(k, 5).pos[0]).toBe(2);
    expect(sampleHand(k, 0.5).pos[0]).toBeCloseTo(1, 5); expect(sampleHand(k, 0.5).rot[0]).toBeCloseTo(45, 5);
    expect(track([[0, 0], [2, 4]], 1)).toBeCloseTo(2, 5);
  });
  it("el medidor sube con las bajas, el jefe da más, y solo se gasta lleno", () => {
    const m = new SuperMeter();
    expect(m.use()).toBe(false);
    for (let i = 0; i < 13; i++) m.kill(); expect(m.ready).toBe(true);
    expect(m.use()).toBe(true); expect(m.charge).toBe(0);
    m.kill(true); expect(m.charge).toBeCloseTo(SuperMeter.BOSS, 5);
    m.update(60); expect(m.charge).toBeGreaterThan(SuperMeter.BOSS);
  });
});

import { ROLLABLE_IDS, SPIRIT_REQ, coreWaves, rollSuperToken, seekerSalvos, spiritProgressVisible, spiritUnlocked } from "../src/game/supers";
describe("súper: detonación de núcleo en oleadas y enjambre en salvas", () => {
  it("el núcleo reparte su daño en oleadas escalonadas y con radio creciente", () => {
    const w = coreWaves(SUPERS.core);
    expect(w).toHaveLength(3);
    expect(w[0].t).toBe(0);
    for (let i = 1; i < w.length; i++) expect(w[i].t - w[i - 1].t).toBeCloseTo(0.4, 5);
    expect(w.reduce((a, x) => a + x.dmg, 0)).toBeCloseTo(SUPERS.core.damage!, 5);
    for (let i = 1; i < w.length; i++) expect(w[i].r).toBeGreaterThan(w[i - 1].r);
    for (const x of w) { expect(x.dmg).toBeGreaterThan(0); expect(x.r).toBeCloseTo(13 * (1 + 0.12 * w.indexOf(x)), 5); }
  });
  it("con waves/waveDelay propios se respeta el reparto (4 oleadas, 0,25 s)", () => {
    const w = coreWaves({ damage: 400, radius: 10, waves: 4, waveDelay: 0.25 });
    expect(w).toHaveLength(4);
    expect(w[3].t).toBeCloseTo(0.75, 5);
    expect(w.reduce((a, x) => a + x.dmg, 0)).toBeCloseTo(400, 5);
    expect(w[0].r).toBeCloseTo(10, 5);
  });
  it("los buscadores salen en dos salvas que suman todos los misiles", () => {
    const s = seekerSalvos(SUPERS.seekers);
    expect(s).toHaveLength(2);
    expect(s.reduce((a, x) => a + x.count, 0)).toBe(SUPERS.seekers.count);
    expect(s[0].delay).toBe(0); expect(s[1].delay).toBeGreaterThan(s[0].delay);
    expect(seekerSalvos({ count: 7, salvos: 3 })).toHaveLength(3);
    expect(seekerSalvos({ count: 7, salvos: 3 }).reduce((a, x) => a + x.count, 0)).toBe(7);
    expect(seekerSalvos({ count: 10, salvos: 99 })).toHaveLength(10);
    expect(seekerSalvos({ count: 10, salvos: 99 }).reduce((a, x) => a + x.count, 0)).toBe(10);
  });
});

describe("súperes: fichas y Spirit Nova", () => {
  it("el sorteo da una súper bloqueada sin repetir y excluye a Spirit Nova", () => {
    expect(ROLLABLE_IDS).toHaveLength(28); expect(ROLLABLE_IDS).not.toContain("spirit");
    expect(rollSuperToken([], 0)).toBe(ROLLABLE_IDS[0]);
    expect(rollSuperToken(["spirit"], 0)).toBe(ROLLABLE_IDS[0]);
    expect(rollSuperToken([ROLLABLE_IDS[0]], 0)).toBe(ROLLABLE_IDS[1]);
    expect(rollSuperToken(ROLLABLE_IDS.slice(0, -1), 0.5)).toBe(ROLLABLE_IDS[ROLLABLE_IDS.length - 1]);
    for (let i = 0; i < ROLLABLE_IDS.length; i++) expect(rollSuperToken(ROLLABLE_IDS.slice(0, i), 0.5)).not.toBe("spirit");
    expect(rollSuperToken(ROLLABLE_IDS, 0.3)).toBeNull();
  });
  it("Spirit Nova exige campaña, defensa 15 y supervivencia 20; el progreso solo se ve tras la primera", () => {
    expect(SPIRIT_REQ).toEqual({ defense: 15, survival: 20 });
    expect(spiritUnlocked({ campaign: false, defense: 15, survival: 20 })).toBe(false);
    expect(spiritUnlocked({ campaign: true, defense: 14, survival: 20 })).toBe(false);
    expect(spiritUnlocked({ campaign: true, defense: 15, survival: 19 })).toBe(false);
    expect(spiritUnlocked({ campaign: true, defense: 15, survival: 20 })).toBe(true);
    expect(spiritProgressVisible({ campaign: false, defense: 0, survival: 0 })).toBe(false);
    expect(spiritProgressVisible({ campaign: true, defense: 0, survival: 0 })).toBe(true);
    expect(spiritProgressVisible({ campaign: false, defense: 15, survival: 0 })).toBe(true);
    expect(spiritProgressVisible({ campaign: false, defense: 0, survival: 20 })).toBe(true);
  });
});

import * as THREE from "three";
import { OPEN_STAGES, TOKEN_LEVELS } from "../src/game/campaign";
import { MAX_SUPER_TOKENS } from "../src/game/progress";
import { SUPREME, SUPREMES, isSupreme } from "../src/game/supers";
import { ECO_SITIO, PLUS_IDS, enMira, esPlus, gira, rebote } from "../src/game/superplus";
describe("súperes supremas y las ocho últimas (24/12)", () => {
  it("cuatro supremas (el Leviatán, retirado) y la que falta por elegir; las otras cuatro nuevas son normales", () => {
    expect(SUPREMES).toEqual(["spirit", "titan", "rift", "ascend"]);
    expect(PLUS_IDS.filter((id) => !isSupreme(id) && id !== "leviathan")).toEqual(["disc", "swap", "mutiny", "echoes"]); for (const id of PLUS_IDS) { if (id !== "leviathan") expect(SUPER_IDS).toContain(id); expect(esPlus(id)).toBe(true); } expect(esPlus("decoy")).toBe(false);
  });
  it("las supremas no salen en el sorteo hasta tener unas cuantas normales", () => {
    const normales = ROLLABLE_IDS.filter((id) => !isSupreme(id));
    for (let n = 0; n < SUPREME.needs; n++) for (const r of [0, 0.5, 0.999]) expect(isSupreme(rollSuperToken(normales.slice(0, n), r))).toBe(false);
    expect(isSupreme(rollSuperToken(normales.slice(0, SUPREME.needs), 0.999))).toBe(true);
  });
  it("hay fichas para todas: las de subir de nivel más las de la campaña", () => {
    expect(MAX_SUPER_TOKENS + OPEN_STAGES * TOKEN_LEVELS.length).toBeGreaterThanOrEqual(ROLLABLE_IDS.length);
  });
  it("cargan más despacio, y cambiar de súper convierte la carga", () => {
    const m = new SuperMeter(); m.kill(true); m.setRate(SUPREME.charge); expect(m.charge).toBeCloseTo(SuperMeter.BOSS * SUPREME.charge, 6);
    const antes = m.charge; m.kill(false); expect(m.charge - antes).toBeCloseTo(SuperMeter.PER_KILL * SUPREME.charge, 6); m.setRate(1); m.setRate(1); expect(m.charge).toBeLessThanOrEqual(1);
  });
  it("la persecución gira como mucho lo que le dejan", () => {
    const v = new THREE.Vector3(0, 0, 1), to = new THREE.Vector3(1, 0, 0); gira(v, to, 0.3); expect(v.length()).toBeCloseTo(1, 6); expect(v.angleTo(new THREE.Vector3(0, 0, 1))).toBeCloseTo(0.3, 5);
    gira(v, new THREE.Vector3(0, 0, -1).normalize(), 9); expect(v.z).toBeCloseTo(-1, 6); gira(v, new THREE.Vector3(0, 0, 1), 0.4); expect(v.angleTo(new THREE.Vector3(0, 0, -1))).toBeCloseTo(0.4, 5);
  });
  it("Permuta elige al que miras, y el disco salta al más cercano sin repetir", () => {
    const e = (x: number, z: number, alive = true) => ({ alive, kind: {}, get center() { return new THREE.Vector3(x, 1, z); } }) as never as import("../src/game/dummies").Dummy;
    const a = e(0, 10), b = e(4, 10), c = e(0, 80), o = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(0, 0, 1);
    expect(enMira(o, d, [b, a, c], 45, 0.3)).toBe(a); expect(enMira(o, d, [c], 45, 0.3)).toBeNull(); expect(enMira(o, d, [b], 45, 0.1)).toBeNull(); expect(enMira(o, d, [a, b], 45, 0.6, (x) => x !== a)).toBe(b);
    expect(rebote(a.center, [a, b, c], a, 18)).toBe(b); expect(rebote(a.center, [a, c], a, 18)).toBeNull(); expect(ECO_SITIO.length).toBeGreaterThanOrEqual(SUPERS.echoes.count!);
  });
});
