// SHAFT// — máquina de partida (lógica pura): simulaciones deterministas de partidas enteras.
import { describe, expect, it } from "vitest";
import {
  SHAFT_RUN, SHAFT_THEMES, addFragments, convertFragments, defeatBoss, descend, die, exitRun, floorInfo, isBossFloor, keepGoing,
  pickUp, startRun, stratumChestRarity, stratumTheme, transport, withShaftRecord, type EntryWeapon, type ShaftRun,
} from "../src/game/shaftpartida";

const PISTOLA: EntryWeapon = { id: "mi_pistola", type: "pistol", rarity: "epica" };
const run = (seed = 42, entry = PISTOLA): ShaftRun => { const r = startRun(seed, entry); if (!r.ok) throw new Error(r.error); return r.value; };
const must = <T,>(x: { ok: true; value: T } | { ok: false; error: string }): T => { if (!x.ok) throw new Error(x.error); return x.value; };

describe("entrada", () => {
  it("solo pistola o revólver propios: con escopeta (o fusil, o lanzador) es un error", () => {
    expect(startRun(1, { id: "e", type: "shotgun", rarity: "rara" })).toEqual({ ok: false, error: "arma_no_permitida" });
    for (const type of ["rifle", "smg", "launcher", "sniper"] as const) expect(startRun(1, { id: "x", type, rarity: "rara" }).ok).toBe(false);
    expect(startRun(1, { id: "r", type: "revolver", rarity: "poco" }).ok).toBe(true);
    const r = run(); expect([r.floor, r.phase, r.carried.length, r.fragments]).toEqual([1, "floor", 0, 0]);
  });
});

describe("estratos, temas y jefes", () => {
  it("jefe en 5, 10, 15…; estrato de 5 plantas; cofre rara/épica/legendaria", () => {
    expect([4, 5, 6, 10, 15].map(isBossFloor)).toEqual([false, true, false, true, true]);
    expect([1, 2, 3, 4, 9].map(stratumChestRarity)).toEqual(["rara", "epica", "epica", "legendaria", "legendaria"]);
  });
  it("temas por semilla: cada vuelta de 10 estratos usa los 10 sin repetir; deterministas; otra semilla, otro orden", () => {
    for (const seed of [1, 7, 99]) {
      const lap1 = Array.from({ length: 10 }, (_, i) => stratumTheme(seed, i + 1));
      expect(new Set(lap1)).toEqual(new Set(SHAFT_THEMES));
      expect(Array.from({ length: 10 }, (_, i) => stratumTheme(seed, i + 1))).toEqual(lap1);
    }
    const a = Array.from({ length: 10 }, (_, i) => stratumTheme(1, i + 1)), b = Array.from({ length: 10 }, (_, i) => stratumTheme(2, i + 1));
    expect(a).not.toEqual(b);
  });
  it("pasado el estrato 10, temas corruptos con corrupción inicial del 20 %", () => {
    expect(floorInfo(3, 50)).toMatchObject({ stratum: 10, corrupt: false, startCorruption: 0, boss: true });
    expect(floorInfo(3, 51)).toMatchObject({ stratum: 11, corrupt: true, startCorruption: SHAFT_RUN.corruptStart });
    expect(SHAFT_RUN.corruptStart).toBe(20);
  });
});

describe("partidas simuladas", () => {
  it("hasta la planta 6 sin morir: 4 plantas, jefe del estrato 1, cofre raro, SEGUIR y estrato 2 con otro tema", () => {
    const r = run(42);
    const t1 = floorInfo(42, 1).theme;
    for (let f = 2; f <= 4; f++) expect(must(descend(r))).toMatchObject({ floor: f, stratum: 1, theme: t1, boss: false });
    expect(must(descend(r))).toMatchObject({ floor: 5, boss: true }); expect(r.phase).toBe("boss");
    expect(descend(r)).toEqual({ ok: false, error: "fase_incorrecta" }); // (no se baja sin vencer al jefe)
    expect(must(defeatBoss(r))).toMatchObject({ kind: "weapon", rarity: "rara" }); expect(r.keys).toBe(1); expect(r.phase).toBe("decision");
    const f6 = must(keepGoing(r));
    expect(f6).toMatchObject({ floor: 6, stratum: 2, boss: false }); expect(f6.theme).not.toBe(t1);
    expect(r.phase).toBe("floor"); expect(r.best).toBe(6); expect(r.outcome).toBeNull();
  });
  it("muerte en la planta 3: conserva su arma de entrada y lo transportado; pierde lo demás; fragmentos a mitad de tasa", () => {
    const r = run(7);
    must(pickUp(r, { id: "fusil_pozo", kind: "weapon", rarity: "rara" }));
    must(pickUp(r, { id: "smg_pozo", kind: "weapon", rarity: "epica" }));
    must(pickUp(r, { id: "mod_cadencia", kind: "module", rarity: "rara" }));
    must(addFragments(r, 900));
    must(descend(r));
    must(transport(r, "smg_pozo", 300)); expect(r.fragments).toBe(600);
    must(descend(r)); expect(r.floor).toBe(3);
    const res = must(die(r));
    expect(res.outcome).toBe("death"); expect(res.entry).toEqual(PISTOLA);
    expect(res.kept.map((x) => x.id)).toEqual(["smg_pozo"]);
    expect(res.lost.map((x) => x.id).sort()).toEqual(["fusil_pozo", "mod_cadencia"]);
    expect(res.extracted).toBeNull(); expect(res.credits).toBe(300); expect(res.credits).toBe(convertFragments(600, "exit") / 2);
    expect(r.carried).toEqual([]); expect(r.phase).toBe("ended");
    expect(descend(r)).toEqual({ ok: false, error: "partida_terminada" });
  });
  it("no se puede salir en la planta 3 (ni en la del jefe antes de vencerlo)", () => {
    const r = run(5); must(descend(r)); must(descend(r));
    expect(exitRun(r, null)).toEqual({ ok: false, error: "no_se_puede_salir" });
    must(descend(r)); must(descend(r)); expect(r.phase).toBe("boss");
    expect(exitRun(r, null)).toEqual({ ok: false, error: "no_se_puede_salir" });
    expect(defeatBoss(run(5))).toEqual({ ok: false, error: "no_es_planta_de_jefe" });
  });
  it("salir tras el jefe: extrae 1 arma del pozo (no la de entrada ni un módulo); lo transportado también vuelve; 1 CR por FG", () => {
    const r = run(11);
    must(pickUp(r, { id: "escopeta_pozo", kind: "weapon", rarity: "rara" })); must(pickUp(r, { id: "mod_1", kind: "module", rarity: "poco" }));
    must(addFragments(r, 1500)); must(transport(r, "escopeta_pozo", 0));
    for (let i = 0; i < 4; i++) must(descend(r));
    const chest = must(defeatBoss(r));
    expect(exitRun(r, PISTOLA.id)).toEqual({ ok: false, error: "no_extraible" });
    expect(exitRun(r, "mod_1")).toEqual({ ok: false, error: "no_extraible" });
    expect(exitRun(r, "nada")).toEqual({ ok: false, error: "objeto_inexistente" });
    const res = must(exitRun(r, chest.id));
    expect(res.outcome).toBe("exit"); expect(res.extracted).toEqual(chest); expect(res.entry).toEqual(PISTOLA);
    expect(res.kept.map((x) => x.id).sort()).toEqual(["cofre_estrato_1", "escopeta_pozo"]);
    expect(res.lost.map((x) => x.id)).toEqual(["mod_1"]); expect(res.credits).toBe(1500);
  });
  it("conversión §6.6: tramo de 4.000 FG (salir 1 y 1/2; morir 1/2 y 1/3)", () => {
    expect(convertFragments(4000, "exit")).toBe(4000); expect(convertFragments(6000, "exit")).toBe(5000);
    expect(convertFragments(4000, "death")).toBe(2000); expect(convertFragments(7000, "death")).toBe(3000);
    expect(convertFragments(-5, "exit")).toBe(0);
  });
  it("partida larga determinista hasta la planta 16: jefes en 5/10/15 con cofres rara/épica/épica y récord 16", () => {
    const go = (seed: number) => {
      const r = run(seed), log: string[] = [];
      while (r.floor < 16) {
        if (r.phase === "boss") log.push(`J${r.floor}:${must(defeatBoss(r)).rarity}`);
        else if (r.phase === "decision") log.push(`${must(keepGoing(r)).theme}`);
        else must(descend(r));
      }
      return { r, log };
    };
    const a = go(2024), b = go(2024);
    expect(a.log).toEqual(b.log);
    expect(a.log.filter((x) => x.startsWith("J"))).toEqual(["J5:rara", "J10:epica", "J15:epica"]);
    expect(a.r.best).toBe(16); expect(a.r.keys).toBe(3);
  });
  it("récord: records.shaft = planta más honda; nunca baja", () => {
    const r = run(3); for (let i = 0; i < 3; i++) must(descend(r));
    expect(withShaftRecord({ survival: 12 }, r)).toEqual({ survival: 12, shaft: 4 });
    expect(withShaftRecord({ shaft: 9 }, r).shaft).toBe(9);
    expect(withShaftRecord(undefined, r).shaft).toBe(4);
  });
  it("fragmentos y transportador: no se gasta lo que no hay; no se envía un módulo ni el arma de entrada", () => {
    const r = run(9); must(pickUp(r, { id: "w", kind: "weapon", rarity: "rara" })); must(pickUp(r, { id: "m", kind: "module", rarity: "rara" }));
    expect(transport(r, "w", 100)).toEqual({ ok: false, error: "fragmentos_insuficientes" });
    expect(transport(r, "m")).toEqual({ ok: false, error: "no_extraible" });
    expect(transport(r, PISTOLA.id)).toEqual({ ok: false, error: "no_extraible" });
    expect(addFragments(r, -1)).toEqual({ ok: false, error: "fragmentos_insuficientes" });
  });
});
