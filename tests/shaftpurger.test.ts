// SHAFT// §4–§5: corrupción y Purgador, por ticks deterministas (sin three ni DOM).
import { describe, expect, it } from "vitest";
import { CORRUPTION, Corruption, carryOverStart, corruptionPhase, greedMultiplier, stratumRate } from "../src/game/corruption";
import { FloorThreat, PURGER, Purger, purgerAbilities, purgerBaseHp, purgerGrowth } from "../src/game/purger";

const run = (f: (dt: number) => unknown, seconds: number, dt = 0.1) => { for (let t = 0; t < seconds - 1e-9; t += dt) f(dt); };

describe("corrupción (§4)", () => {
  it("estrato 1: 100 % en ~5 min (+1 % cada 3 s)", () => {
    const c = new Corruption();
    run((dt) => c.tick(dt), 150);
    expect(c.value).toBeCloseTo(50, 5);
    run((dt) => c.tick(dt), 151);
    expect(c.value).toBe(100);
    expect(c.collapsed).toBe(true);
  });
  it("6 % más rápido por estrato con tope ×2", () => {
    expect(stratumRate(1)).toBe(1);
    expect(stratumRate(2)).toBeCloseTo(1.06, 10);
    expect(stratumRate(30)).toBe(2);
  });
  it("fases en sus límites", () => {
    expect([0, 39.9, 40, 69.9, 70, 89.9, 90, 99.9, 100].map(corruptionPhase)).toEqual(
      ["estable", "estable", "inestable", "inestable", "critica", "critica", "aviso", "aviso", "colapso"]);
  });
  it("subidas y frenos; congelada en la sala del jefe; colapsada no baja", () => {
    const c = new Corruption({ start: 50 });
    c.alarm(); expect(c.value).toBe(53);
    c.clearRoom(); expect(c.value).toBe(51);
    c.killElite(); expect(c.value).toBe(46);
    c.stabilize(); expect(c.value).toBe(21);
    c.corruptMagEmpty(); expect(c.value).toBe(22);
    c.setFrozen(true); run((dt) => c.tick(dt), 60); c.alarm(); expect(c.value).toBe(22);
    c.setFrozen(false);
    const full = new Corruption({ start: 99.5 }); full.alarm(); expect(full.collapsed).toBe(true);
    full.stabilize(); expect(full.value).toBe(100);
  });
  it("malditos aceleran (+10–25 % cada uno)", () => {
    const a = new Corruption(), b = new Corruption({ cursed: [0.25, 0.25] });
    run((dt) => { a.tick(dt); b.tick(dt); }, 30);
    expect(b.value / a.value).toBeCloseTo(1.5, 5);
  });
  it("Codicia = 1 + corrupción × 0,8", () => {
    expect(greedMultiplier(0)).toBe(1); expect(greedMultiplier(50)).toBeCloseTo(1.4); expect(greedMultiplier(100)).toBeCloseTo(1.8);
  });
  it("arrastre al bajar: >70 % → 15 %, con Purgador → 25 %, si no 0", () => {
    expect(carryOverStart(65, false)).toBe(0);
    expect(carryOverStart(75, false)).toBe(CORRUPTION.carryStart);
    expect(carryOverStart(20, true)).toBe(CORRUPTION.carryPurger);
  });
  it("eventos de fase en orden al subir", () => {
    const c = new Corruption(); const seen: string[] = [];
    run((dt) => { for (const e of c.tick(dt)) seen.push(e.kind === "phase" ? e.to : e.kind); }, 301);
    expect(seen).toEqual(["inestable", "critica", "aviso", "colapso", "collapse"]);
  });
});

describe("Purgador (§5)", () => {
  it("al 100 % llega en Acecho, a los 20 s caza y a los 60 s en la planta entra en Furia", () => {
    const p = new Purger();
    const ft = new FloorThreat(p, { start: 99 }, () => 100);
    const states: string[] = [];
    run((dt) => { for (const e of ft.tick(dt)) if (e.kind === "state") states.push(e.to); }, 70);
    expect(states).toEqual(["acecho", "caza", "furia"]);
    expect(p.appearance).toBe(1);
    expect(p.speedMul).toBe(PURGER.speedFury);
    expect(p.damageMul).toBe(1);
    expect(p.leavesZones).toBe(true);
  });
  it("persigue más rápido que tú desde la Caza; daño ×0,7 fuera de Furia", () => {
    const p = new Purger(); p.arrive(100);
    expect(p.speedMul).toBe(0.9); expect(p.damageMul).toBeCloseTo(0.7);
    run((dt) => p.tick(dt), 20);
    expect(p.state).toBe("caza"); expect(p.speedMul).toBeGreaterThan(1); expect(p.damageMul).toBeCloseTo(0.7);
    expect(p.brainHp()).toBe(1); // sin retirada en CloneBrain
  });
  it("a 0 de vida se dispersa (da fragmento) y vuelve a los 25 s con toda la vida", () => {
    const p = new Purger(); p.arrive(100);
    const max = p.hp; expect(max).toBe(1500);
    const ev = p.damage(max);
    expect(ev.some((e) => e.kind === "scattered")).toBe(true);
    expect(p.state).toBe("dispersado"); expect(p.fragments).toBe(1); expect(p.speedMul).toBe(0);
    run((dt) => p.tick(dt), 24.9);
    expect(p.state).toBe("dispersado");
    const back = p.tick(0.2);
    expect(back.some((e) => e.kind === "reform")).toBe(true);
    expect(p.hp).toBe(max); expect(p.state).toBe("caza");
    expect(p.damage(10, "normal").length).toBe(0); expect(p.hp).toBe(max - 10);
  });
  it("disperso no recibe daño; fuego no le hace nada", () => {
    const p = new Purger(); p.arrive(100);
    p.damage(500, "fire"); expect(p.hp).toBe(1500);
    p.damage(1500); p.damage(100); expect(p.hp).toBe(0); expect(p.fragments).toBe(1);
  });
  it("eléctrico aturde 0,5 s con 4 s de espera", () => {
    const p = new Purger(); p.arrive(100); run((dt) => p.tick(dt), 20);
    expect(p.damage(1, "electric").some((e) => e.kind === "stunned")).toBe(true);
    expect(p.stunned).toBe(true); expect(p.speedMul).toBe(0);
    run((dt) => p.tick(dt), 0.6); expect(p.stunned).toBe(false);
    expect(p.damage(1, "electric").some((e) => e.kind === "stunned")).toBe(false); // en espera
    run((dt) => p.tick(dt), 3.5);
    expect(p.damage(1, "electric").some((e) => e.kind === "stunned")).toBe(true);
  });
  it("vida: 8 s de tu DPS con mínimo 1.500 y sin tope", () => {
    expect(purgerBaseHp(100)).toBe(1500); expect(purgerBaseHp(1000)).toBe(8000);
  });
  it("aprende una habilidad por aparición: 2.ª Paso de datos, 5.ª Desdoble; 6.ª+ crece un 15 %", () => {
    const p = new Purger(); const learned: (string | null)[] = [];
    for (let i = 0; i < 6; i++) {
      const ev = p.arrive(100); const a = ev.find((e) => e.kind === "arrive");
      learned.push(a && a.kind === "arrive" ? a.learned : null);
      p.leftBehind();
    }
    expect(learned).toEqual([null, "dataStep", "absorb", "super", "split", null]);
    expect(purgerAbilities(2)).toEqual(["dataStep"]);
    expect(purgerAbilities(5)).toEqual(["dataStep", "absorb", "super", "split"]);
    expect(purgerGrowth(5)).toBe(1); expect(purgerGrowth(6)).toBeCloseTo(1.15); expect(purgerGrowth(7)).toBeCloseTo(1.3);
    expect(p.appearance).toBe(6); expect(p.hp).toBe(0); // se quedó atrás
  });
  it("2.ª aparición: Paso de datos con 1 s de aviso y espera; 1.ª no puede", () => {
    const p = new Purger(); p.arrive(100); run((dt) => p.tick(dt), 21);
    expect(p.dataStep("sala-3")).toBeNull();
    p.leftBehind(); p.arrive(100); run((dt) => p.tick(dt), 21);
    const w = p.dataStep("sala-3");
    expect(w).toEqual({ kind: "dataStepWarn", room: "sala-3", time: 1 });
    expect(p.dataStep("sala-4")).toBeNull();
    run((dt) => p.tick(dt), PURGER.dataStepCooldown + 0.2);
    expect(p.dataStep("sala-4")).not.toBeNull();
  });
  it("5.ª aparición: Desdoble al bajar del 50 % en dos copias de media vida; dispersa al caer las dos", () => {
    const p = new Purger();
    for (let i = 0; i < 4; i++) { p.arrive(100); p.leftBehind(); }
    p.arrive(100); expect(p.appearance).toBe(5);
    expect(p.damage(800).some((e) => e.kind === "split")).toBe(true);
    expect(p.bodies.length).toBe(2);
    expect(p.bodies.map((b) => b.maxHp)).toEqual([750, 750]);
    expect(p.bodies.every((b) => b.hp === 700)).toBe(true);
    p.damage(700, "normal", 0); expect(p.state).not.toBe("dispersado");
    p.damage(700, "normal", 1); expect(p.state).toBe("dispersado");
    run((dt) => p.tick(dt), 25.1);
    expect(p.bodies.length).toBe(1); expect(p.hp).toBe(1500);
  });
  it("súper una vez por aparición (4.ª+) con 1,5 s de aviso; Absorción cura un 10 % (3.ª+)", () => {
    const p = new Purger();
    for (let i = 0; i < 3; i++) { p.arrive(100); p.leftBehind(); }
    p.arrive(100); run((dt) => p.tick(dt), 21);
    expect(p.useSuper()).toEqual({ kind: "superWarn", time: 1.5 }); expect(p.useSuper()).toBeNull();
    p.damage(300); const ab = p.absorbEcho();
    expect(ab[0]).toEqual({ kind: "absorbed", heal: 150 }); expect(p.hp).toBe(1350);
  });
  it("bajar con el Purgador presente: se queda atrás y la siguiente planta empieza al 25 %", () => {
    const p = new Purger(); const ft = new FloorThreat(p, { start: 100 }, () => 100);
    expect(p.present).toBe(false); // empezar ya colapsado no lo trae: llega en el colapso
    const ft2 = new FloorThreat(p, { start: 99.9 }, () => 100);
    run((dt) => ft2.tick(dt), 1);
    expect(p.present).toBe(true);
    const next = ft2.descend();
    expect(p.present).toBe(false); expect(next.corruption.value).toBe(25);
    void ft;
  });
  it("determinista: la misma secuencia da los mismos eventos", () => {
    const trace = () => {
      const p = new Purger(); const ft = new FloorThreat(p, { stratum: 3, cursed: [0.1] }, () => 250); const out: string[] = [];
      run((dt) => { for (const e of ft.tick(dt)) out.push(JSON.stringify(e)); }, 400, 0.05);
      return out;
    };
    expect(trace()).toEqual(trace());
  });
});
