// E12: la familia «maniquí» (small, basic, large, sturdy, elite, boss «Coloso de prueba») solo existe en el campo de
// tiro. Ningún generador de combate (oleadas, incursiones, ProcNet, defensa, hackeo, cacería y azoteas) la crea; en su
// lugar va la plantilla de cibersoldados (raso, CQC, asalto, granadero, élite y capitán), con nombre propio `foe.*`.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { KINDS, spawnDummies } from "../src/game/dummies";
import { extraWave } from "../src/game/waves";
import { coreWave } from "../src/game/defense";
import { roomEnemies, rng } from "../src/game/raidgen";
import { hackChoices, hackEnemies } from "../src/game/hackgen";
import { Squad } from "../src/game/squad";
import { HAND_LEVELS } from "../src/game/procnetlevels";
import { hasKey, setLang } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** Familia maniquí: solo el campo de tiro. */
const MANIQUI = new Set(["small", "basic", "large", "sturdy", "elite", "boss"]);
/** Plantilla definitiva del usuario (19/12): los seis tipos medianos de combate. */
const PLANTILLA = ["cyberpistol", "cybershotgun", "cyberrifle", "cybergrenadier", "cyberelite", "cybercaptain"];

const sinManiqui = (ks: Iterable<string>, de: string) => {
  const malos = [...new Set(ks)].filter((k) => MANIQUI.has(k));
  expect(malos, `${de}: tipos de maniquí en combate`).toEqual([]);
};

describe("E12: el maniquí solo en el campo de tiro", () => {
  it("los generadores de combate no crean ningún tipo de la familia maniquí", () => {
    // oleadas generadas y oleadas de diseño de waves.json
    for (let n = 1; n <= 12; n++) for (let w = 1; w <= 20; w++) sinManiqui(Object.keys(extraWave(n, w)), `extraWave(${n}, ${w})`);
    const waves = JSON.parse(readFileSync(`${ROOT}src/data/waves.json`, "utf8")) as { waves: Record<string, number>[] };
    for (const [i, w] of waves.waves.entries()) sinManiqui(Object.keys(w), `waves.json[${i}]`);
    // defensa
    for (let w = 1; w <= 12; w++) sinManiqui(coreWave(w, rng(w * 7919)), `coreWave(${w})`);
    // incursiones (tabla ponderada de salas de combate)
    for (let d = 0; d <= 4; d++) {
      for (let s = 0; s < 25; s++) {
        const ks = roomEnemies(rng((s * 7919 + d * 104729) >>> 0), 2, 6, d);
        expect(ks.length, `roomEnemies(d=${d}, s=${s}) vacía`).toBeGreaterThan(0);
        sinManiqui(ks, `roomEnemies(d=${d}, s=${s})`);
      }
    }
    // hackeo: los enemigos de cada tipo de nodo que sale de los generadores
    for (const node of hackChoices(42, 1).concat(hackChoices(7, 6), hackChoices(99, 12))) {
      const pool = hackEnemies(node);
      expect(pool.length, `hackgen ${node.kind}: pool vacía`).toBeGreaterThan(0);
      sinManiqui(pool, `hackgen ${node.kind}`);
    }
    // ProcNet a mano (etapas 1-3): todos los enemigos de todas las salas
    for (const l of HAND_LEVELS) for (const r of l.rooms) sinManiqui(r.enemies, `ProcNet ${l.id}/${r.id}`);
  });

  it("los generadores tampoco los citan por su clave (barrido de fuentes)", () => {
    // (hackgen queda fuera del barrido: su tabla de nodos cita el rol "élite", que no es un tipo de enemigo; sus
    // pools de enemigos sí se recorren arriba con `hackEnemies`)
    const fuentes = ["waves.ts", "defense.ts", "raid.ts", "raidgen.ts", "procnetlevels.ts", "campaign.ts", "shaftevents.ts", "raidmissions.ts"];
    for (const f of fuentes) {
      const src = readFileSync(`${ROOT}src/game/${f}`, "utf8");
      // (solo claves usadas como elemento de lista de enemigos: `["basic", …]` o `x, "basic"`; no tipos ni claves de nodo)
      const usos = [...src.matchAll(/[\[,] ?["'`](small|basic|large|sturdy|elite)["'`](?=[,\]])/g)].map((m) => m[1]);
      expect([...new Set(usos)], `${f}: claves de maniquí citadas`).toEqual([]);
    }
  });

  it("la plantilla de combate del usuario está completa y cada tipo existe en KINDS", () => {
    for (const k of PLANTILLA) expect(KINDS[k as keyof typeof KINDS], `sin ficha para ${k}`).toBeTruthy();
    expect(Object.keys(KINDS).filter((k) => MANIQUI.has(k)).sort()).toEqual(["basic", "boss", "elite", "large", "small", "sturdy"]);
  });

  it("el campo de tiro sigue creando sus maniquíes, con los mismos tipos de siempre", () => {
    const list = spawnDummies({ add: () => {} } as never, [0, 1, 2, 3, 4, 5], { appendChild: () => {} } as never, () => {});
    const tipos = list.map((d) => d.kind.key);
    expect(tipos.length).toBe(15);
    for (const k of ["small", "basic", "large", "sturdy", "elite", "boss"]) expect(tipos, `el campo de tiro ha perdido ${k}`).toContain(k);
    expect(tipos.filter((k) => k === "boss")).toHaveLength(1); // (el Coloso de prueba, solo uno)
  });

  it("el cibercapitán despliega mini-torretas y ningún otro tipo lo hace", () => {
    const player = { x: 0, z: 10 }, covers = (): { min: { x: number; z: number }; max: { x: number; z: number } }[] => [];
    const cap = { num: 1, key: "cybercaptain", pos: { x: 0, z: 0 }, alive: true, sees: true, reach: 20 };
    const raso = { num: 2, key: "cyberpistol", pos: { x: 2, z: 0 }, alive: true, sees: true, reach: 20 };
    const sq = new Squad(); let first = -1, total = 0;
    for (let t = 0; t <= 65; t += 0.5) { const out = sq.tick(0.5, t, [cap, raso], player, covers); if (out.turrets.length) { if (first < 0) first = t; total += out.turrets.length; } }
    expect(first, "la primera mini-torreta llega a los pocos segundos").toBeGreaterThanOrEqual(6);
    expect(first, "sin esperar demasiado").toBeLessThanOrEqual(8);
    expect(total, "una cada recarga, sin lluvia de torretas").toBeGreaterThanOrEqual(2);
    const sq2 = new Squad(); let delRaso = 0;
    for (let t = 0; t <= 65; t += 0.5) delRaso += sq2.tick(0.5, t, [raso], player, covers).turrets.length;
    expect(delRaso, "el raso no despliega torretas").toBe(0);
  });

  it("los seis tipos de combate tienen nombre propio `foe.*` en es y en (y no dependen de `dummy.*`)", () => {
    for (const lang of ["es", "en"] as const) {
      setLang(lang);
      for (const k of PLANTILLA) expect(hasKey(lang, `foe.${k}`), `${lang}: falta foe.${k}`).toBe(true);
    }
  });
});
