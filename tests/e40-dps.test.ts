// Comparativa de DPS de las legendarias (E40). Simulación: 60 s de fuego continuo y sin fallos, con las estadísticas
// base del tipo, 1 de cada 5 impactos a la cabeza. «Solo»: un jefe que no muere. «Grupo»: tres enemigos de 450 de vida
// a menos de 3 m, que se reponen al morir (el daño de sobra no cuenta). Sirve para comparar entre sí, no como DPS real.
// Ver la tabla: E40_TABLA=1 npx vitest run tests/e40-dps.test.ts
import { describe, expect, it } from "vitest";
import { EFFECTS_L, EffectRunner, SUNCORE, effectDef, isThrownGun, recipeStatMods, type FxAction } from "../src/weapons/effects";
import { PELLETS, TYPE_INFO } from "../src/weapons/generator";
import { PUNCH, reloadTime } from "../src/game/gunfeel";
import { digiPlan } from "../src/game/digistruct";
import { BOOMERANG } from "../src/game/thrownguns";
import type { FireMode, WeaponSpec, WeaponType } from "../src/weapons/types";

const HP = 450, TIME = 60;
const MODE: Partial<Record<WeaponType, FireMode>> = { rifle: "auto", smg: "auto", lmg: "auto", pistol: "semi", revolver: "semi", sniper: "semi", shotgun: "semi" };

function dps(id: string | null, type: WeaponType, group: boolean): number {
  let seed = 1; const rnd = Math.random; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // (repetible)
  try {
    const def = id ? effectDef(id)! : null, mods = recipeStatMods(def ? [{ id: def.id }] : []), base = TYPE_INFO[type as keyof typeof TYPE_INFO].base;
    const stats = { ...base, cargador: Math.max(1, Math.round(base.cargador * mods.cargador)), cadencia: base.cadencia * mods.cadencia };
    const fx = new EffectRunner<number, number>({ effects: def ? [{ id: def.id, tier: "L", family: def.family, icon: "", color: "", element: def.element }] : [], type, fireMode: MODE[type]!, stats } as unknown as WeaponSpec);
    const n = group ? 3 : 1, hp = Array(n).fill(group ? HP : Infinity) as number[], base0 = stats.dano;
    let total = 0, t = 0, ammo = stats.cargador, heat = 0, shots = 0, hits = 0, last = -9;
    const later: { at: number; run: () => void }[] = [];
    const deal = (i: number, dmg: number, head = false) => {
      total += Math.min(dmg, hp[i]); hp[i] -= dmg;
      if (hp[i] <= 0) { hp[i] = HP; run(fx.kill({ target: i, point: 0, baseDmg: base0, mag: stats.cargador, head })); }
    };
    const others = (i: number | undefined, k = n) => [...Array(n).keys()].filter((x) => x !== i).slice(0, k);
    const run = (acts: FxAction<number, number>[]) => { for (const a of acts) switch (a.type) {
      case "explode": others(a.except).forEach((i) => deal(i, a.dmg)); break;
      case "chain": others(a.from, a.range ? a.n : 2).forEach((i) => deal(i, a.dmg)); break; // (generoso: todos al alcance)
      case "bounce": others(a.from, 1).forEach((i) => deal(i, a.dmg)); break;
      case "igniteNear": others(a.except).forEach((i) => deal(i, a.dmg * 0.3)); break;
      case "shards": others(undefined, a.n).forEach((i) => deal(i, a.dmg)); break;
      case "strike": others(a.target).forEach((i) => deal(i, a.dmg)); break;
      case "strikeAt": case "shockwave": case "selfBlast": others(undefined).forEach((i) => deal(i, a.dmg)); break;
      case "pull": later.push({ at: t + a.seconds, run: () => others(undefined).forEach((i) => deal(i, a.then)) }); break;
      case "later": later.push({ at: t + a.delay, run: () => run([a.action]) }); break;
      case "echo": later.push({ at: t + a.delay, run: () => fire(true) }); break;
      case "ammo": ammo = Math.min(stats.cargador, ammo + a.n); break;
      case "refill": ammo = Math.max(ammo, stats.cargador); break;
      case "overfill": ammo = Math.min(Math.floor(stats.cargador * a.cap), ammo + a.n); break;
      case "ghost": others(undefined, 1).forEach((i) => deal(i, a.dmg)); break; // (sin contar que atraviese a más)
      case "floatGun": case "throwGun": {
        const x = a.type === "floatGun" ? { ...a, dmg: a.blast, targets: 1 } : { shot: 0, every: 1, seconds: 1, targets: 1, dmg: a.dmg, ...Object.fromEntries(Object.entries(a.aux ?? {}).filter(([, v]) => v != null)) } as { shot: number; every: number; seconds: number; targets: number; dmg: number };
        const mode = a.type === "throwGun" ? a.mode : undefined, dur = mode === "boomerang" ? BOOMERANG.seconds * BOOMERANG.boomAt : mode === "orbit" ? 1.5 : x.seconds;
        if (x.shot) for (let s = 0.3; s < dur; s += x.every) later.push({ at: t + s, run: () => others(undefined, x.targets).forEach((i) => deal(i, x.shot)) });
        for (let k = 0; k < (mode === "cluster" ? 2 : 1); k++) later.push({ at: t + dur, run: () => others(undefined).forEach((i) => deal(i, x.dmg)) }); // (racimo: la central y una de las cuatro)
        break;
      }
    } };
    const fire = (echo = false) => {
      const m = fx.shot({ fullMag: ammo >= stats.cargador, ammoFrac: ammo / stats.cargador, aiming: true, nearCount: n, pellets: PELLETS[type] ?? 1, sinceShot: t - last, ammoLeft: ammo });
      last = t; shots++;
      const orb = fx.orbs(), punch = PUNCH[type] ?? 1;
      for (let p = 0; p < m.pellets; p++) {
        const crit = m.forceCrit || ++hits % 5 === 0, big = !group;
        const dmg = base0 * m.dmg * punch * (orb ? fx.orbDirect() : 1) * (crit ? m.critMult : 1) * fx.hitMult({ full: hp[0] === HP, big, crit, target: 0, now: t });
        deal(0, dmg, crit); run(fx.afterHit({ target: 0, point: 0, dmg, crit, baseDmg: base0, now: t }));
        if (orb) others(0).forEach((i) => deal(i, base0 * m.dmg * SUNCORE.splash));
      }
      run(fx.afterShot({ shotCount: shots, firstHit: 0, echo, baseDmg: base0, hitAny: true, firstTarget: 0 }));
    };
    const wait = (dt: number, firing: boolean) => { // avanza el reloj en pasos cortos y ejecuta lo pendiente
      for (let left = dt; left > 1e-9;) {
        const s = Math.min(0.02, left); left -= s; t += s; fx.tick(s, { aiming: true, firing, sprinting: false });
        for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].run();
      }
    };
    while (t < TIME) {
      if (ammo <= 0) {
        run(fx.reloadStart(0, base0));
        const time = reloadTime(type, stats.manejo, true) * fx.reloadMult(0);
        wait(isThrownGun(fx.sig) ? digiPlan(time).total : time, false); ammo = stats.cargador; run(fx.reloadEnd()); continue;
      }
      ammo -= Math.min(ammo, fx.ammoPerShot()); const gap = Math.max(60 / (stats.cadencia * fx.rateMult()), fx.orbs() ? SUNCORE.minGap : 0);
      heat += fx.heatPerShot(); fire();
      if (heat >= 1) { wait(fx.overheatTime(), false); heat = 0.3; } else wait(gap, true);
    }
    return total / t;
  } finally { Math.random = rnd; }
}

describe("E40: DPS de las legendarias", () => {
  const TYPES: WeaponType[] = ["rifle", "smg", "lmg", "revolver", "pistol", "sniper", "shotgun"];
  const ids = EFFECTS_L.map((e) => e.id), NEW = ["ghostcannon", "legs", "boomerang", "orbit"];
  const allowed = (id: string, ty: WeaponType) => !effectDef(id)!.only || effectDef(id)!.only!.includes(ty);
  const table = TYPES.map((ty) => { const s0 = dps(null, ty, false), g0 = dps(null, ty, true); return { ty, s0, g0, rows: ids.filter((id) => allowed(id, ty)).map((id) => ({ id, solo: dps(id, ty, false) / s0, group: dps(id, ty, true) / g0 })) }; });
  if (process.env.E40_TABLA) for (const r of table) console.log(`${r.ty} sin efecto: solo ${r.s0.toFixed(0)}, grupo ${r.g0.toFixed(0)}\n` + r.rows.sort((a, b) => b.group - a.group).map((x) => `  ${x.id.padEnd(18)} solo ×${x.solo.toFixed(2)}  grupo ×${x.group.toFixed(2)}`).join("\n"));
  it("Núcleo de Plasma: en automáticas, un 20-40 % por encima del arma sin efecto contra un jefe", () => {
    for (const ty of ["rifle", "smg", "lmg"]) { const x = table.find((t) => t.ty === ty)!.rows.find((r) => r.id === "suncore")!; expect(x.solo, ty).toBeGreaterThan(1.2); expect(x.solo, ty).toBeLessThan(1.4); }
  });
  it("las nuevas mejoran el arma contra un jefe, no la empeoran en grupo y no superan a la mejor de las que ya había", () => {
    for (const { ty, rows } of table) for (const k of ["solo", "group"] as const) {
      const best = Math.max(...rows.filter((r) => !NEW.includes(r.id)).map((r) => r[k]));
      for (const r of rows.filter((x) => NEW.includes(x.id))) { expect(r[k], `${ty} ${r.id} ${k}`).toBeGreaterThan(k === "solo" ? 1 : 0.99); expect(r[k], `${ty} ${r.id} ${k}`).toBeLessThanOrEqual(best); }
    }
  });
});
