// Registro de logros (tarea 20): grados, contadores, cobro único, partidas antiguas y datos dañados.
import { describe, expect, it } from "vitest";
import { ACHS, CATS, FAR, GRADES, MASTERY, MEDALS, PRIZE, WEAPONS, add, addKill, best, check, claim, medals, newAch, parseAch, pending, seedFromWeapons, value, type Snapshot } from "../src/game/achievements";
import { WEAPON_TYPES } from "../src/game/contracts";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import { SUPER_IDS } from "../src/game/supers";
import { ALL_LEVEL_IDS, LEVELS_PER_STAGE, OPEN_STAGES } from "../src/game/campaign";
import { MAX_LEVEL } from "../src/game/progress";
import { hasKey } from "../src/i18n";
const zero: Snapshot = { level: 1, survival: 0, defense: 0, shaft: 0, raids: 0, campaign: 0, legends: 0, supers: 0, furniture: 0 };
const kill = { weapon: "rifle" as string | null, head: false, dist: 10, boss: false, blast: false };
const by = (id: string) => ACHS.find((a) => a.id === id)!;

describe("registro de logros", () => {
  it("ids únicos, metas crecientes y alcanzables, textos en los dos idiomas", () => {
    expect(new Set(ACHS.map((a) => a.id)).size).toBe(ACHS.length); expect(MEDALS).toBe(60); expect([...WEAPONS].sort()).toEqual([...WEAPON_TYPES].sort());
    for (const a of ACHS) { expect(a.goals[0]).toBeLessThan(a.goals[1]); expect(a.goals[1]).toBeLessThan(a.goals[2]); for (const l of ["es", "en"] as const) expect(hasKey(l, `ach.${a.id}`) && hasKey(l, `ach.${a.id}.d`), a.id).toBe(true); }
    for (const l of ["es", "en"] as const) for (const k of [...CATS.map((c) => `c.${c}`), ...GRADES.map((g) => `g.${g}`), "title", "of", "claim", "none", "full", "paid", "got", "gotMore", "waiting"]) expect(hasKey(l, `ach.${k}`), k).toBe(true);
    expect(by("campaign").goals[2]).toBeLessThanOrEqual(Math.min(ALL_LEVEL_IDS.length, OPEN_STAGES * LEVELS_PER_STAGE)); expect(by("supers").goals[2]).toBeLessThanOrEqual(SUPER_IDS.length); expect(by("level").goals[2]).toBeLessThanOrEqual(MAX_LEVEL); expect(by("arsenal").goals[2]).toBe(WEAPONS.length);
  });
  it("las bajas cuentan donde toca", () => {
    const s = newAch(); addKill(s, { ...kill, head: true, dist: FAR }); addKill(s, { ...kill, weapon: null }); addKill(s, { ...kill, head: true, dist: 90, boss: true, blast: true });
    expect(s.n).toEqual({ kills: 3, "w.rifle": 1, heads: 1, far: 1, fists: 1, bosses: 1, blast: 1 });
  });
  it("cada grado sale una vez, se cobra una vez y no se pierde si el dato baja", () => {
    const s = newAch(); add(s, "kills", 100); expect(check(s, zero).map((x) => [x.ach.id, x.grade])).toEqual([["kills", 1]]); expect(check(s, zero)).toEqual([]);
    expect(pending(s)).toEqual({ n: 1, credits: PRIZE[0] }); expect(claim(s)).toBe(PRIZE[0]); expect(claim(s)).toBe(0);
    check(s, { ...zero, legends: 3 }); expect(s.got.legends).toBe(2); check(s, zero); expect(s.got.legends).toBe(2); expect(claim(s)).toBe(PRIZE[0] + PRIZE[1]); expect(medals(s)).toBe(3);
  });
  it("todo al máximo: 60 medallas y el total de premios previsto", () => {
    const s = newAch(); for (const a of ACHS) if (!(a.from in zero) && a.from !== "arsenal") add(s, a.from as never, a.goals[2]); for (const w of WEAPONS) add(s, `w.${w}`, MASTERY);
    check(s, { level: 60, survival: 20, defense: 15, shaft: 20, raids: 40, campaign: 30, legends: 6, supers: 12, furniture: 20 }); expect(medals(s)).toBe(MEDALS); expect(claim(s)).toBe(13800);
    for (const a of ACHS) expect(value(s, a, { ...zero, ...{ [a.from]: a.goals[2] } }), a.id).toBeGreaterThanOrEqual(a.goals[2]);
  });
  it("hackeo: cuenta el mejor, no la suma", () => { const s = newAch(); best(s, "hackDepth", 3); best(s, "hackDepth", 2); expect(s.n.hackDepth).toBe(3); });
  it("guardar y cargar conserva todo; datos dañados no rompen ni regalan", () => {
    const s = newAch(); add(s, "kills", 1200); check(s, zero); claim(s); expect(parseAch(JSON.parse(JSON.stringify(s)))).toEqual(s);
    for (const x of [null, 5, "x", [], { n: 3, got: [], paid: "a" }]) expect(parseAch(x)).toEqual(newAch());
    const bad = parseAch({ n: { kills: -4, heads: "9", raro: NaN, fists: 7.8 }, got: { kills: 99, nada: 2 }, paid: { heads: 2 } }); expect(bad.n).toEqual({ fists: 7 }); expect(bad.got).toEqual({ kills: 3, heads: 2 }); expect(pending(bad).n).toBe(3);
  });
  it("partida anterior: recupera las bajas de las armas y lo que ya estaba conseguido", () => {
    const s = newAch(); seedFromWeapons(s, [{ type: "rifle", kills: 60 }, { type: "smg", kills: 55 }, { type: "pistol" }]); check(s, { ...zero, level: 12, raids: 1 });
    expect(s.got).toEqual({ kills: 1, arsenal: 1, level: 1, raids: 1 });
  });
  it("viaja en la partida guardada; sin el campo, carga igual", () => {
    const s = newAch(); add(s, "kills", 150); check(s, zero);
    const base = { version: SAVE_VERSION, savedAt: "", name: "", playSeconds: 0, credits: 5, weapons: [], active: 0, bank: [], shop: {}, settings: {}, lang: "es", pixelLevel: 64 };
    const a = parseSave(JSON.stringify({ ...base, achievements: s })), b = parseSave(JSON.stringify(base));
    expect(a.data && parseAch(a.data.achievements)).toEqual(s); expect(b.data).toBeTruthy(); expect(b.data!.achievements).toBeUndefined();
  });
});
