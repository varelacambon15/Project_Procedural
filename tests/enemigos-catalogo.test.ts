// Catálogo de enemigos: invariantes declarados en dummies.ts/foedefs.ts/enemymodels.ts
// medidos por tools/enemigos-catalogo.ts (2000 semillas), sin tocar el catálogo.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import { KINDS, UNARMED_KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND } from "../src/game/enemymodels";
import { FOE_VOICES } from "../src/game/foedefs";
import { extraWave } from "../src/game/waves";
import { coreWave } from "../src/game/defense";
import { rng, roomEnemies } from "../src/game/raidgen";
import { HAND_LEVELS } from "../src/game/procnetlevels";
import { STAGE_BOSS_KINDS } from "../src/game/stageboss";
import wavesData from "../src/data/waves.json";

const SHAPES = new Set(["humanoid", "drone", "spider", "roller", "turret", "hound", "repairer", "sentinel", "gunroller", "bomber", "swarmling", "mech", "pylon", "core", "coremod"]); // dummies.ts:45
const GUNS = new Set(["rifle", "sniper", "pistol", "shotgun", "crossbow"]); // dummies.ts:53
const MELEES = new Set(["pistol", "smg", "shotgun", "rifle", "sniper"]); // dummies.ts:55
const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);

describe("catálogo KINDS (dummies.ts)", () => {
  it("41 tipos sin duplicados: clave = nombre, vida >0 finita, nivel entero ≥1", () => {
    const names = Object.keys(KINDS);
    expect(names).toHaveLength(41); // (un duplicado en el literal bajaría el recuento en silencio)
    for (const [name, k] of Object.entries(KINDS)) {
      expect(k.key, name).toBe(name);
      expect(finite(k.health) && k.health > 0, `${name} health`).toBe(true);
      expect(Number.isInteger(k.level) && k.level >= 1, `${name} level`).toBe(true);
    }
  });
  it("opcionales en rango y formas dentro del conjunto declarado", () => {
    for (const [name, k] of Object.entries(KINDS)) {
      if (k.shape !== undefined) expect(SHAPES.has(k.shape), `${name} shape=${k.shape}`).toBe(true);
      if (k.scale !== undefined) expect(k.scale > 0, `${name} scale`).toBe(true);
      if (k.fly !== undefined) expect(k.fly >= 0, `${name} fly`).toBe(true);
      if (k.cy !== undefined) expect(k.cy >= 0, `${name} cy`).toBe(true);
      if (k.cy !== undefined && k.top !== undefined) expect(k.top > k.cy, `${name} top>cy`).toBe(true);
      if (k.gun !== undefined) expect(GUNS.has(k.gun), `${name} gun`).toBe(true);
      if (k.melee !== undefined) expect(MELEES.has(k.melee), `${name} melee`).toBe(true);
      for (const f of ["boss", "glitch", "shield", "fixed"] as const)
        if (k[f] !== undefined) expect(typeof k[f], `${name} ${f}`).toBe("boolean");
      if (k.paint) for (const f of ["suit", "dark", "vest"] as const) expect(finite(k.paint[f]), `${name} paint.${f}`).toBe(true);
    }
  });
  it("jefes con flag: warden, mech y los 4 de etapa; conjunto boss exacto", () => {
    expect(KINDS.warden.boss).toBe(true); // waves.ts:49 (jefe cada bossEvery)
    expect(KINDS.mech.boss).toBe(true); // waves.ts:72 (mini-jefe)
    for (const b of STAGE_BOSS_KINDS) { expect(b in KINDS, b).toBe(true); expect(KINDS[b].boss, b).toBe(true); }
    const flagged = Object.entries(KINDS).filter(([, k]) => k.boss).map(([n]) => n).sort();
    expect(flagged).toEqual(["boss", "butcher", "carrion", "core", "mech", "overcharge", "polymorph", "warden"]);
  });
  it("humanoides armados salvo apoyo declarado, con modelo asignado; UNARMED existen", () => {
    for (const u of UNARMED_KINDS) expect(u in KINDS, u).toBe(true);
    for (const [name, k] of Object.entries(KINDS)) {
      if (k.shape) continue;
      if (!UNARMED_KINDS.includes(name)) expect(k.gun ?? k.melee, name).toBeTruthy();
      expect(HUMANOID_FOR_KIND[name], `${name} modelo`).toBeTruthy();
    }
  });
});

describe("consumidores puros: todo kind referenciado existe", () => {
  it("oleadas de supervivencia (diseño + generadas) y defensa", () => {
    for (let w = 1; w <= 60; w++) {
      const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
      for (const k of Object.keys(comp)) expect(k in KINDS, `oleada ${w}: ${k}`).toBe(true);
    }
    for (const seed of [1, 2, 42]) { const r = rng(seed); for (let w = 1; w <= 40; w++) for (const k of coreWave(w, r)) expect(k in KINDS, `defensa s${seed} oleada ${w}: ${k}`).toBe(true); }
  });
  it("raid por paso y dificultad, niveles a mano, y tablas waves.json", () => {
    for (const seed of [1, 7, 42]) { const r = rng(seed ^ 0x51ed27); for (let d = 0; d <= 2; d++) for (let step = 0; step < 10; step++) for (const k of roomEnemies(r, step, 10, d)) expect(k in KINDS, `s${seed} d${d} paso${step}: ${k}`).toBe(true); }
    for (const h of HAND_LEVELS) for (const room of h.rooms) for (const k of room.enemies) expect(k in KINDS, `${h.id}/${room.id}: ${k}`).toBe(true);
    for (const t of ["speed", "damage", "ranged"] as const) for (const k of Object.keys(wavesData[t])) expect(k in KINDS, `${t}.${k}`).toBe(true);
  });
  it("stats de oleada en rango: speed/damage ≥0 finitos; ranged válido", () => {
    for (const t of ["speed", "damage"] as const) for (const [k, v] of Object.entries(wavesData[t])) expect(finite(v) && v >= 0, `${t}.${k}=${v}`).toBe(true);
    for (const [k, r] of Object.entries(wavesData.ranged)) {
      expect(r.range > 0 && r.interval > 0, `${k} ranged`).toBe(true);
      expect(r.orbSpeed >= 0 && r.orbDamage >= 0, `${k} orb`).toBe(true);
    }
  });
});

describe("voces por tipo (foedefs.ts)", () => {
  it("toda voz es de un tipo del catálogo y todo tipo salvo exclusiones declaradas tiene voz", () => {
    for (const k of Object.keys(FOE_VOICES)) expect(k in KINDS, k).toBe(true);
    const sinVoz = new Set(["pylon", "core", "coremod", "nodule", "condenser", "overcharge"]); // foedefs.ts:22 + audio-enemigos.test.ts:60 (overcharge suena por bossfx.ts)
    for (const name of Object.keys(KINDS)) if (!sinVoz.has(name)) expect(FOE_VOICES[name], name).toBeTruthy();
    expect(Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort()).toEqual([...sinVoz].sort());
  });
  it("los kinds que nombra enemyai.ts existen en el catálogo", () => {
    for (const k of ["large", "sturdy", "boss", "warden", "guardian", "small", "glitch", "elite", "commander", "gunroller", "bomber", "mech"]) expect(k in KINDS, k).toBe(true); // enemyai.ts:153,163
  });
});
