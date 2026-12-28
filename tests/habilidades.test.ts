import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BRANCHES, SKILLS, branchPoints, canRaise, isEffect, migrateProgress, newProgress, perks, pointsFree, raise, skillNode } from "../src/game/progress";
import { SkillFx } from "../src/game/skillfx";
import { SKILL_GLYPHS } from "../src/game/skillicons";
import { hasKey } from "../src/i18n";

const con = (...ids: string[]) => { const s = new SkillFx(); s.set(new Set(ids)); return s; };
const YA = { hp: 1, mag: 1, sliding: false, sprinting: false, crouched: false, grounded: true }, baja = { head: false, melee: false, nade: false, gun: true };
const todas = BRANCHES.flatMap((b) => SKILLS[b]);

describe("árbol de habilidades nuevo", () => {
  it("cinco ramas, 60 habilidades sin repetir, con icono propio y textos en los dos idiomas", () => {
    expect(BRANCHES).toHaveLength(5); expect(todas).toHaveLength(60); expect(new Set(todas.map((n) => n.id)).size).toBe(60); expect(new Set(todas.map((n) => SKILL_GLYPHS[n.id])).size).toBe(60);
    for (const n of todas) { expect(SKILL_GLYPHS[n.id], n.id).toBeTruthy(); for (const l of ["es", "en"] as const) for (const k of [`pg.s.${n.id}`, `pg.d.${n.id}`]) expect(hasKey(l, k), `${l}:${k}`).toBe(true); }
    expect(todas.filter(isEffect).length).toBeGreaterThanOrEqual(30);
  });
  it("cada rama se puede completar y con 99 puntos no da para todas", () => {
    let total = 0; for (const b of BRANCHES) { const p = newProgress(); p.level = 100; for (let v = 0; v < 12; v++) for (const n of SKILLS[b]) for (let i = 0; i < n.max; i++) raise(p, n.id); expect(SKILLS[b].every((n) => p.skills[n.id] === n.max), b).toBe(true); total += branchPoints(p, b); }
    expect(total).toBeGreaterThan(99 * 1.5);
  });
  it("los efectos cuestan dos puntos y piden puntos en su rama", () => {
    const p = newProgress(); p.level = 8; expect(canRaise(p, "r_double")).toBe(false); for (let i = 0; i < 5; i++) raise(p, "r_jump"); raise(p, "r_sprint"); expect(pointsFree(p)).toBe(1); expect(canRaise(p, "r_double")).toBe(false); p.level = 9; expect(raise(p, "r_double")).toBe(true); expect(pointsFree(p)).toBe(0); expect(perks(p).fx.has("r_double")).toBe(true); expect(raise(p, "r_double")).toBe(false);
  });
  it("las partidas de antes conservan lo que tenían", () => { const p = migrateProgress({ level: 30, xp: 0, skills: { g_dmg: 8, t_speed: 4, s_wind: 1 }, superTokens: 0 }, []); expect(pointsFree(p)).toBe(29 - 13); const k = perks(p); expect(k.dmg).toBeCloseTo(1.16); expect(k.speed).toBeCloseTo(1.06); expect(k.secondWind).toBe(true); });
});

describe("efectos", () => {
  it("sin canjear no hacen nada", () => { const s = con(); const k = s.kill({ ...baja, head: true, melee: true, nade: true }); expect(k).toEqual({ heal: 0, regen: false, superGain: 0, nade: 0, burst: false, arcs: false, refill: false }); s.reloaded(); s.thrown(); s.tick(9, { ...YA, hp: 0.1, mag: 0.1, crouched: true, sliding: true, sprinting: true }); expect([s.dmg, s.rate, s.speed, s.melee]).toEqual([1, 1, 1, 1]); expect(s.hurt(true, () => 0.01)).toEqual({ mult: 1, burst: false }); expect(s.buffs()).toEqual([]); });
  it("desenfreno se acumula hasta tres y caduca", () => { const s = con("g_rampage"); for (let i = 0; i < 5; i++) s.kill(baja); expect(s.dmg).toBeCloseTo(1.21); s.tick(4, YA); expect(s.dmg).toBeCloseTo(1.21); s.tick(1.1, YA); s.tick(0.01, YA); expect(s.dmg).toBe(1); });
  it("cargador caliente pide recargar a tiempo", () => { const s = con("g_killclip"); s.reloaded(); expect(s.dmg).toBe(1); s.kill(baja); s.tick(1, YA); s.reloaded(); expect(s.dmg).toBeCloseTo(1.2); const r = con("g_killclip"); r.kill(baja); r.tick(5, YA); r.reloaded(); expect(r.dmg).toBe(1); });
  it("trío perfecto: tres a la cabeza seguidos", () => { const s = con("g_triple"); expect([true, true, false, true, true, true].map((h) => s.hit(h))).toEqual([0, 0, 0, 0, 0, 2]); });
  it("segunda piel amortigua solo el primer golpe", () => { const s = con("s_skin"); s.tick(7, YA); expect(s.hurt(true, () => 1).mult).toBeCloseTo(0.4); expect(s.hurt(true, () => 1).mult).toBe(1); });
  it("campo de emergencia salta una vez y descansa", () => { const s = con("s_burst"); s.tick(0.1, YA); expect(s.hurt(false, () => 0.5).burst).toBe(false); expect(s.hurt(false, () => 0.2).burst).toBe(true); expect(s.hurt(false, () => 0.1).burst).toBe(false); s.tick(46, YA); expect(s.hurt(false, () => 0.1).burst).toBe(true); });
  it("bajas cuerpo a cuerpo: vida, cargador y furia; carroñero cada cinco", () => { const s = con("b_life", "b_reload", "b_fury", "s_leech", "t_scav"), k = s.kill({ ...baja, melee: true, gun: false }); expect(k.heal).toBeCloseTo(0.16); expect(k.refill).toBe(true); expect(s.melee).toBeCloseTo(1.4); expect([1, 2, 3, 4, 5].map(() => s.kill(baja).superGain)).toEqual([0, 0, 0, 0.08, 0]); });
  it("quitar una habilidad corta lo que tuviera en marcha", () => { const s = con("r_wind"); s.kill(baja); expect(s.speed).toBeCloseTo(1.12); s.set(new Set()); expect(s.speed).toBe(1); });
  it("los números de las fichas salen de los datos", () => { for (const n of todas) if (n.v) for (const l of ["es", "en"]) { const src = readFileSync("src/i18n.ts", "utf8"), at = l === "es" ? src.lastIndexOf(`"pg.d.${n.id}"`) : src.indexOf(`"pg.d.${n.id}"`), txt = src.slice(at, src.indexOf('", "', at)); for (const m of txt.matchAll(/\{(\w)\}/g)) expect(skillNode(n.id)!.v![m[1]], `${n.id}.${m[1]}`).toBeDefined(); } });
});
