import "./fakedom";
import { describe, expect, it } from "vitest";
import data from "../src/data/waves.json";
import { KINDS } from "../src/game/dummies";
import {
  ALERT_SECONDS, KNOCKDOWN, WARN_MIN, alertGain, alertPose, chargeLevel, flankPoint, knockPose,
  meleeReach, meleeWindOf, pickHealTarget, pounceState, robotWind, rollerBeep, separation, shotWind,
} from "../src/game/enemyai";
import { grenadeReaction, sniperMine, wantsSuppress } from "../src/game/squadai";

// Reacción/detección declarada en enemyai.ts (y memoria de squadai): casos límite exactos.
// La cadena replica dummies.ts:2104/1491 (meleeWind con GLB || shotWind || robotWind).
const SIN_AVISO = /^(pylon|medic|repairer|fieldmender|roller|coremod|core|nodule|condenser|overcharge)$/;
const ranged = data.ranged as Record<string, { range: number }>;
const rangeStat = (k: string) => ranged[k]?.range ?? (KINDS[k].shape === "roller" ? 1.4 : KINDS[k].shape === "hound" ? 2.1 : data.attackRange);
const cadena = (key: string, modelHumanoid: boolean) => {
  const kind = KINDS[key], r = rangeStat(key);
  return (modelHumanoid && !kind.gun && r <= 2.6 ? meleeWindOf(key) : 0) || shotWind(kind.shape, kind.gun, r) || robotWind(kind.shape);
};

describe("ia-reaccion: aviso mínimo de la cadena completa", () => {
  it("todo tipo atacante avisa >= WARN_MIN con y sin modelo GLB humanoide", () => {
    const attackers = Object.keys(data.damage).filter((k) => KINDS[k] && !SIN_AVISO.test(k) && KINDS[k].key !== "sniper");
    for (const k of attackers) {
      const human = !KINDS[k].shape || KINDS[k].shape === "humanoid";
      for (const mh of human ? [true, false] : [false]) expect(cadena(k, mh), `${k} mh=${mh}`).toBeGreaterThanOrEqual(WARN_MIN - 1e-9);
    }
  });
  it("sin GLB, los 9 cuerpo a cuerpo de oleada caen al suelo WARN_MIN (antes: 0)", () => {
    for (const k of ["small", "basic", "large", "sturdy", "elite", "warden", "guardian", "commander", "glitch"])
      expect(cadena(k, false), k).toBe(WARN_MIN);
    expect(cadena("large", true)).toBe(meleeWindOf("large")); // (con GLB manda el ritmo exacto por tipo)
    expect(cadena("sniper", true)).toBe(0); // (el suyo es el láser del llamador, 1,2 s)
  });
  it("shotWind en la frontera 2,6 m: dentro WARN_MIN, fuera 0,38; robot y sniper siempre 0", () => {
    expect(shotWind(undefined, undefined, 2.6)).toBe(WARN_MIN);
    expect(shotWind(undefined, undefined, 2.6 + 1e-9)).toBe(0.38);
    expect(shotWind("humanoid", "rifle", 1)).toBe(WARN_MIN);
    expect(shotWind("drone", undefined, 20)).toBe(0);
    expect(shotWind(undefined, "sniper", 2)).toBe(0);
    expect(shotWind(undefined, "sniper", 42)).toBe(0);
  });
  it("meleeWindOf y robotWind declarados nunca bajan de WARN_MIN", () => {
    for (const k of ["large", "sturdy", "boss", "warden", "guardian", "small", "glitch", "elite", "commander", "basic", "caster"])
      expect(meleeWindOf(k), k).toBeGreaterThanOrEqual(WARN_MIN);
    for (const s of ["sentinel", "gunroller", "bomber", "mech", "drone", "turret", "spider", "hound", "swarmling"])
      expect(robotWind(s), s).toBeGreaterThanOrEqual(WARN_MIN);
    expect(robotWind("sentinel")).toBe(0.75);
  });
});

describe("ia-reaccion: alerta, salto y carga en el tick exacto", () => {
  it("alertGain solo en el flanco de subida y sin enfriamiento (tabla completa)", () => {
    for (const prev of [false, true]) for (const seen of [false, true]) for (const cool of [-0.1, 0, 0.1, 6])
      expect(alertGain(prev, seen, cool), `${prev}/${seen}/${cool}`).toBe(seen && !prev && cool <= 0 ? ALERT_SECONDS : 0);
    // (desaparece y reaparece: solo la reaparición con cool<=0 vuelve a armar)
    expect(alertGain(true, false, 0)).toBe(0);
    expect(alertGain(false, true, 0)).toBe(ALERT_SECONDS);
    expect(alertGain(false, true, 0.01)).toBe(0);
  });
  it("alertPose vale 0 en los extremos y dentro de (0, dur]", () => {
    expect(alertPose(0)).toBe(0);
    expect(alertPose(ALERT_SECONDS)).toBeCloseTo(0, 9);
    expect(alertPose(ALERT_SECONDS + 0.01)).toBe(0);
    expect(alertPose(0.15)).toBeCloseTo(1, 6);
  });
  it("pounceState: agachado en [0,0,38), salto en [0,38,0,76), nada fuera", () => {
    expect(pounceState(-1e-9).phase).toBe("none");
    expect(pounceState(0).phase).toBe("crouch");
    expect(pounceState(0.379).phase).toBe("crouch");
    expect(pounceState(0.38).phase).toBe("leap");
    expect(pounceState(0.759).phase).toBe("leap");
    expect(pounceState(0.76).phase).toBe("none");
  });
  it("chargeLevel: 0 antes de la ventana, 1 al disparar", () => {
    expect(chargeLevel(0.75, 0.75)).toBe(0);
    expect(chargeLevel(0.749, 0.75)).toBeGreaterThan(0);
    expect(chargeLevel(0, 0.75)).toBe(1);
    expect(chargeLevel(0, 0)).toBe(0);
  });
});

describe("ia-reaccion: radios declarados en la frontera", () => {
  it("flanco: a 5 m justo 0,8 m de lado; lejos con tope 4,5 m y siempre de su lado", () => {
    expect(Math.abs(flankPoint({ x: 0, z: 0 }, { x: 5, z: 0 }, 1).z)).toBeCloseTo(0.8, 9);
    expect(Math.abs(flankPoint({ x: 0, z: 0 }, { x: 5.1, z: 0 }, 1).z)).toBeGreaterThan(0.8);
    const far = flankPoint({ x: 0, z: 0 }, { x: 100, z: 0 }, -1);
    expect(Math.abs(far.z)).toBeCloseTo(4.5, 9);
    expect(Math.sign(far.z)).toBe(-1);
  });
  it("cura: herido justo 2 % fuera, justo dentro de `reach` dentro, en el borde fuera", () => {
    const cand = (x: number, hurt: number) => ({ x, z: 0, hurt, alive: true });
    expect(pickHealTarget({ x: 0, z: 0 }, [cand(1, 0.02)])).toBe(-1);
    expect(pickHealTarget({ x: 0, z: 0 }, [cand(1, 0.021)])).toBe(0);
    expect(pickHealTarget({ x: 0, z: 0 }, [cand(11, 0.9)])).toBe(-1);
    expect(pickHealTarget({ x: 0, z: 0 }, [cand(10.999, 0.9)])).toBe(0);
  });
  it("separación: a `radius` exacto no empuja; el empuje nunca pasa de maxPush", () => {
    expect(separation({ x: 0, z: 0 }, [{ x: 1.2, z: 0 }], 1.2, 0.6)).toEqual({ x: 0, z: 0 });
    const p = separation({ x: 0, z: 0 }, [{ x: 0.1, z: 0 }, { x: 0, z: 0.1 }, { x: -0.1, z: 0 }], 1.2, 0.6);
    expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(0.6 + 1e-9);
  });
  it("alcance cuerpo a cuerpo y pitido en su borde exacto", () => {
    expect(meleeReach(1.6, 1.2, 1.6)).toBe(true);
    expect(meleeReach(1.6, 1.21, 1.6)).toBe(false);
    expect(meleeReach(1.61, 0, 1.6)).toBe(false);
    expect(rollerBeep(14)).toBeCloseTo(0.59, 9);
    expect(rollerBeep(14.01)).toBe(0);
    expect(rollerBeep(0)).toBeCloseTo(0.09, 9);
  });
  it("derribo: tumbado solo entre fall y fall+lie; null fuera del total", () => {
    const total = KNOCKDOWN.fall + KNOCKDOWN.lie + KNOCKDOWN.rise;
    expect(knockPose(KNOCKDOWN.fall)?.down).toBe(true);
    expect(knockPose(KNOCKDOWN.fall + KNOCKDOWN.lie - 0.01)?.down).toBe(true);
    expect(knockPose(KNOCKDOWN.fall + KNOCKDOWN.lie)?.down).toBe(false);
    expect(knockPose(total)).toBeNull();
    expect(knockPose(-0.01)).toBeNull();
  });
});

describe("ia-reaccion: memoria del llamador (squadai, solo lectura)", () => {
  it("supresión solo con el objetivo perdido entre 0,25 s y 5 s, a 4 m..reach", () => {
    const base = { kind: "cyberrifle", sees: false, lostFor: 1, distance: 10, reach: 20 };
    expect(wantsSuppress(base.kind, base.sees, 0.25, base.distance, base.reach)).toBe(false);
    expect(wantsSuppress(base.kind, base.sees, 0.26, base.distance, base.reach)).toBe(true);
    expect(wantsSuppress(base.kind, base.sees, 4.99, base.distance, base.reach)).toBe(true);
    expect(wantsSuppress(base.kind, base.sees, 5, base.distance, base.reach)).toBe(false);
    expect(wantsSuppress(base.kind, true, 1, base.distance, base.reach)).toBe(false);
    expect(wantsSuppress(base.kind, base.sees, 1, 3.99, base.reach)).toBe(false);
    expect(wantsSuppress(base.kind, base.sees, 1, 20, base.reach)).toBe(true);
    expect(wantsSuppress(base.kind, base.sees, 1, 20.01, base.reach)).toBe(false);
  });
  it("granada: reacciona en el radio exacto y huye a radio+1; mina en su radio exacto", () => {
    const m = [{ id: 1, pos: { x: 4.5, z: 0 }, alive: true, kind: "cyberpistol" }];
    expect(grenadeReaction(m, { x: 0, z: 0 })).toHaveLength(1);
    expect(grenadeReaction([{ ...m[0], pos: { x: 4.51, z: 0 } }], { x: 0, z: 0 })).toHaveLength(0);
    expect(Math.hypot(...Object.values(grenadeReaction(m, { x: 0, z: 0 })[0].flee) as [number, number])).toBeCloseTo(5.5, 9);
    expect(sniperMine(9, 0)).toBe(true);
    expect(sniperMine(9.01, 0)).toBe(false);
    expect(sniperMine(9, 0.01)).toBe(false);
  });
});
