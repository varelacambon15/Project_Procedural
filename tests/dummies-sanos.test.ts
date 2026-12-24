// Muñecos del campo de tiro: lo declarado en dummies.ts (spawnDummies:2350-2366, constantes)
// y rangeprops.ts (calles y sala), medido por tools/dummies-sanos.ts (2000 semillas) sin tocar datos.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ENEMY_HEALTH_SCALE, IMPACT, KINDS, WAVES_ROOM_Z, enemyWeapon, impactKnock, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND } from "../src/game/enemymodels";
import { RANGE, RANGE_LANES } from "../src/game/rangeprops";
import { extraWave } from "../src/game/waves";
import { rng } from "../src/game/raidgen";
import wavesData from "../src/data/waves.json";

const src = readFileSync("src/game/dummies.ts", "utf8");
// Colocación literal de spawnDummies (dummies.ts:2357-2365): tipo, calle (índice o x fija), z.
const PLACED: [string, number, number][] = [
  ["small", 0, -10], ["basic", 1, -15], ["sturdy", 2, -25],
  ["basic", 3, -25], ["large", 4, -35], ["small", 5, -50],
  ["large", 0, -40], ["basic", 5, -18], ["small", 2, -12],
  // Móviles declarados: basic en x=0 z=-20 (ruta ±14, v=3) y elite en x=0 z=-42 (ruta ±12, v=2.2).
  ["basic", -1, -20], ["elite", -1, -42], ["boss", -1, -64],
  // Zona de entrenamiento: x=-21,5.
  ["small", -2, -6], ["basic", -2, -8.5], ["small", -2, -11],
];
const STREET = ["small", "basic", "sturdy", "large", "elite", "boss"];
const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);

describe("muñecos de calle (spawnDummies)", () => {
  it("15 colocaciones con los 6 tipos declarados, todos en KINDS", () => {
    expect(PLACED).toHaveLength(15);
    expect(new Set(PLACED.map(([k]) => k))).toEqual(new Set(STREET));
    for (const [k] of PLACED) expect(k in KINDS, k).toBe(true);
  });
  it("colocación dentro de la sala: z en [FRONT, 0), calles 0..5, rutas y entrenamiento dentro de RANGE.W", () => {
    for (const [k, lane, z] of PLACED) {
      expect(z < 0 && z >= RANGE.FRONT, `${k} z=${z}`).toBe(true);
      if (lane >= 0) expect(lane < RANGE_LANES.length, `${k} calle ${lane}`).toBe(true);
    }
    expect(RANGE_LANES).toHaveLength(6); // world.lanes (world.ts:89) trae las mismas 6
    for (const x of [14, 12]) expect(x).toBeLessThanOrEqual(RANGE.W / 2);
    expect(21.5).toBeLessThanOrEqual(RANGE.W / 2);
  });
  it("ficha de cada tipo de calle completa y en rango", () => {
    for (const name of STREET) {
      const k = KINDS[name];
      expect(k.key, name).toBe(name);
      expect(finite(k.health) && k.health > 0, `${name} health`).toBe(true);
      expect(Number.isInteger(k.level) && k.level >= 1, `${name} level`).toBe(true);
      expect(finite(k.cy) && finite(k.top) && k.top > k.cy, `${name} cy/top`).toBe(true);
      if (k.scale !== undefined) expect(k.scale > 0, `${name} scale`).toBe(true);
    }
  });
  it("armados y con modelo y tinta: los 6 empuñan arma generada (no son apoyo)", () => {
    const MELEES = new Set(["pistol", "smg", "shotgun", "rifle", "sniper"]), GUNS = new Set(["rifle", "sniper", "pistol", "shotgun", "crossbow"]);
    const tint = src.slice(src.indexOf("const HUMANOID_TINT"), src.indexOf("\n};", src.indexOf("const HUMANOID_TINT")));
    for (const name of STREET) {
      const w = enemyWeapon(name);
      expect(w, name).toBeTruthy(); // dummies.ts:225-228 (apoyo sin arma: solo medic/repairer)
      expect(MELEES.has(w!) || GUNS.has(w!), `${name} arma ${w}`).toBe(true);
      expect(HUMANOID_FOR_KIND[name], `${name} modelo`).toBeTruthy();
      expect(new RegExp(`^  ${name}: \\{`, "m").test(tint), `${name} tinta`).toBe(true);
    }
  });
});

describe("constantes puras de dummies.ts", () => {
  it("escala de vida, impacto y frontera en lo declarado", () => {
    expect(ENEMY_HEALTH_SCALE).toBe(0.8); // dummies.ts:58-59 (el constructor no escala jefes: :879)
    expect(IMPACT).toEqual({ flinch: { head: 3.1, body: 2.3, limb: 1.5 }, knockRef: 60, knock: 1.2, knockBig: 2.4 }); // :60-66
    expect(WAVES_ROOM_Z).toBe(28.5); // :135
    const burn = Number(src.match(/const BURN_DPS_CAP = ([\d.]+)/)?.[1]); // :133 (no exportada)
    expect(finite(burn) && burn > 0).toBe(true);
  });
  it("impactKnock: fijo no retrocede, sin daño no empuja y nunca pasa del tope", () => {
    for (const dmg of [0, 10, 60, 600]) for (const big of [false, true]) for (const mass of [0.5, 1, 2]) {
      const v = impactKnock(dmg, big, mass), cap = (big ? IMPACT.knockBig : IMPACT.knock) / mass;
      expect(v >= 0 && v <= cap + 1e-12, `dmg=${dmg} big=${big} m=${mass}`).toBe(true);
      if (dmg === 0) expect(v).toBe(0);
      expect(impactKnock(dmg, big, mass, true)).toBe(0);
    }
    expect(impactKnock(600, false, 1)).toBe(IMPACT.knock); // tope con daño sobrado
    expect(impactKnock(600, true, 1)).toBe(IMPACT.knockBig);
  });
  it("colores de elemento: los cuatro del tipo Element", () => {
    const keys = [...(src.match(/const ELEMENT_COLOR[^}]+}/)?.[0] ?? "").matchAll(/(\w+): "#/g)].map((m) => m[1]).sort();
    expect(keys).toEqual(["cortante", "electrico", "explosive", "fuego"]); // dummies.ts:37,132
  });
  it("aspecto al azar con semilla: bulto y accesorios dentro de lo declarado", () => {
    const EXTRAS = new Set(["helmet", "vest", "pack", "visor", "pads"]); // dummies.ts:196
    for (const seed of [1, 2, 42, 1999]) {
      const r = rng(seed);
      for (let i = 0; i < 25; i++) {
        const look = randomLook(r);
        expect(look.bulk >= 0.92 && look.bulk < 1.12, `s${seed} bulk=${look.bulk}`).toBe(true); // :202
        expect(look.extras.every((e) => EXTRAS.has(e))).toBe(true);
        expect(finite(look.suit) && finite(look.dark) && finite(look.vest)).toBe(true);
      }
    }
  });
  it("los tipos que consume waves.ts existen en el catálogo", () => {
    for (let w = 1; w <= 60; w++) {
      const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
      for (const k of Object.keys(comp)) expect(k in KINDS, `oleada ${w}: ${k}`).toBe(true);
    }
  });
});
