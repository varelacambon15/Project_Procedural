// Modificadores de oleada (wavemods.ts): catálogo, textos que dicen el efecto, aplicación citada
// y selección pura (raid/campaña). Lo de Math.random en partida (waves.ts next) se cita, no se ejecuta.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WAVE_MODIFIERS, type WaveModifier } from "../src/game/wavemods";
import { DAILY_MODS } from "../src/game/challenges";
import { RAID_TRAITS, rollRaid } from "../src/game/raidmissions";
import { generateLevel, LEVELS_PER_STAGE, STAGES } from "../src/game/campaign";
import { KINDS } from "../src/game/dummies";

const IDS = Object.keys(WAVE_MODIFIERS) as WaveModifier[];
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcI18n = readFileSync("src/i18n.ts", "utf8");

describe("catálogo (wavemods.ts:6-13)", () => {
  it("los 5 ids de la unión, únicos, con campos en rango y recompensa >1", () => {
    const src = readFileSync("src/game/wavemods.ts", "utf8");
    const union = [...(src.match(/export type WaveModifier = ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]).sort();
    expect(union).toEqual([...IDS].sort());
    expect(new Set(IDS).size).toBe(IDS.length);
    for (const id of IDS) {
      const m = WAVE_MODIFIERS[id];
      expect(m.speed > 0 && m.hp > 0 && m.dmg > 0, id).toBe(true);
      expect(Number.isInteger(m.extraSmall) && m.extraSmall >= 0, id).toBe(true);
      expect(m.reward, `${id} reward`).toBeGreaterThan(1); // (wavemods.ts:3-4)
    }
  });
  it("cada texto dice el número de la tabla, en inglés y en español", () => {
    const expected: Record<string, number> = {
      fast: Math.round((WAVE_MODIFIERS.fast.speed - 1) * 100),
      tough: Math.round((WAVE_MODIFIERS.tough.hp - 1) * 100),
      swarm: WAVE_MODIFIERS.swarm.extraSmall,
      lethal: Math.round((WAVE_MODIFIERS.lethal.dmg - 1) * 100),
    };
    for (const id of IDS) {
      const names = [...srcI18n.matchAll(new RegExp(`"wm\\.${id}":\\s*"([^"]+)"`, "g"))].map((m) => m[1]);
      const descs = [...srcI18n.matchAll(new RegExp(`"wm\\.d\\.${id}":\\s*"([^"]+)"`, "g"))].map((m) => m[1]);
      expect(names.length, `wm.${id} x2 idiomas`).toBe(2);
      expect(descs.length, `wm.d.${id} x2 idiomas`).toBe(2);
      if (id === "noregen") for (const d of descs) expect(/regen/i.test(d), d).toBe(true);
      else for (const d of descs) expect(d, `${id} desc`).toContain(String(expected[id]));
    }
  });
});

describe("aplicación citada en waves.ts/main.ts (sin ejecutar el llamador)", () => {
  const spawnAt = srcWaves.slice(srcWaves.indexOf("spawnAt("), srcWaves.indexOf("spawnAt(") + 1400);
  it("hp, speed y dmg llevan la misma guarda de jefe; el mech sale en oleadas con modificador", () => {
    expect(/M && !k\.boss \? M\.hp : 1/.test(spawnAt)).toBe(true);
    expect(/M && !k\.boss \? M\.speed : 1/.test(spawnAt)).toBe(true);
    expect(/M && !k\.boss \? M\.dmg : 1/.test(spawnAt)).toBe(true);
    expect(/w\.mech = 1/.test(srcWaves)).toBe(true); // (waves.ts:72)
    expect(KINDS.mech.boss).toBe(true);
  });
  it("selección: nunca con jefe, azar desde la 3.ª al 40 %, forzado del día desde la 2.ª", () => {
    const next = srcWaves.slice(srcWaves.indexOf("private next()"), srcWaves.indexOf("private next()") + 900);
    expect(/boss \? null/.test(next)).toBe(true);
    expect(/index >= 2/.test(next) && /Math\.random\(\) < 0\.4/.test(next)).toBe(true);
    expect(/forceMod && this\.index >= 1/.test(next)).toBe(true);
    expect(/WAVE_MODIFIERS\[this\.mod\]\.extraSmall[\s\S]{0,120}push\("cyberpistol"\)/.test(srcWaves)).toBe(true);
    expect(/WAVE_MODIFIERS\[this\.mod\]\.reward/.test(srcWaves.slice(srcWaves.indexOf("onWaveEnd")))).toBe(true);
  });
  it("noregen: guarda en PlayerHealth y bandera puesta por el llamador en oleada, campaña y hack", () => {
    expect(/if \(!this\.noRegen &&/.test(srcWaves)).toBe(true); // waves.ts:957
    expect(/php\.noRegen = mod === "noregen"/.test(srcMain)).toBe(true);
    expect(/noRegen = L\.mod === "noregen"/.test(srcMain)).toBe(true);
    expect(/noRegen = mobs\.mod === "noregen"/.test(srcMain)).toBe(true);
  });
});

describe("selección pura por semilla", () => {
  it("rollRaid: mods del catálogo sin repetir, créditos con el producto de rewards, rasgo incluido", () => {
    for (const seed of [1, 2, 3, 42, 777, 1999]) {
      const run = rollRaid(seed);
      for (const m of run.mods) expect(IDS.includes(m), `s${seed} ${m}`).toBe(true);
      expect(new Set(run.mods).size, `s${seed} sin repetir`).toBe(run.mods.length);
      const prod = run.mods.reduce((k, m) => k * WAVE_MODIFIERS[m].reward, 1);
      expect(run.reward.credits, `s${seed} créditos`).toBe(Math.round((120 + run.rooms * 35 + run.difficulty * 90) * prod));
      const traitMod = RAID_TRAITS[run.trait].mod;
      if (traitMod) expect(run.mods, `s${seed} rasgo`).toContain(traitMod);
    }
  });
  it("campaña: el modificador existe si no es nulo y nunca va en el nivel del jefe", () => {
    for (const seed of [1, 5, 42, 1999]) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      const stage = 1 + (seed % STAGES.length);
      const lv = generateLevel(stage, n, seed);
      const isBoss = lv.objectives.some((o) => o.type === "boss");
      if (lv.mod !== null) expect(IDS.includes(lv.mod), `e${stage} n${n} ${lv.mod}`).toBe(true);
      if (isBoss) expect(lv.mod, `e${stage} jefe`).toBeNull();
    }
  });
  it("los conjuntos de consumidores son del catálogo; el reto diario usa los cinco", () => {
    expect([...DAILY_MODS].sort()).toEqual([...IDS].sort());
    for (const t of Object.values(RAID_TRAITS)) if (t.mod) expect(IDS.includes(t.mod)).toBe(true);
  });
});
