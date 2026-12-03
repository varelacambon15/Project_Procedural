import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { shaftEvent } from "../src/game/shaft";
import { SHAFT_EV, ShaftEvents, type ShaftEvHooks } from "../src/game/shaftevents";

/** Ganchos falsos: cabina en el origen mirando a +X, sala del evento 20 m más allá. */
function fake() {
  const log = { spawned: [] as string[], hurt: 0, bonus: 0, loot: 0, supply: 0, said: [] as string[], weapons: [] as { taken: boolean; gone: boolean }[], living: 0, hatch: false, mobs: [] as { alive: boolean }[] };
  const hooks: ShaftEvHooks = {
    room: () => ({ center: new THREE.Vector3(20, 0, 0), w: 14, d: 14 }),
    cabin: (x, y, z) => new THREE.Vector3(x, y, z),
    pool: (n) => Array.from({ length: n }, () => "grunt"),
    spawn: (k) => { log.spawned.push(k); log.living++; const m = { alive: true }; log.mobs.push(m); return m; },
    alive: (h) => (h as { alive: boolean }).alive,
    living: () => log.living,
    weapon: () => { const w = { taken: false, gone: false }; log.weapons.push(w); return w; },
    taken: (h) => (h as { taken: boolean }).taken,
    discard: (h) => { (h as { gone: boolean }).gone = true; },
    supply: () => { log.supply++; },
    hurt: (d) => { log.hurt += d; },
    bonus: (c) => { log.bonus += c; },
    loot: (_, n) => { log.loot += n; },
    glitch: () => {},
    hatch: (o) => { log.hatch = o; },
    say: (k) => { log.said.push(k); },
  };
  return { log, ev: new ShaftEvents(new THREE.Scene(), hooks) };
}
const step = (e: ShaftEvents, s: number, p: THREE.Vector3, o: { interact?: boolean; inside?: boolean; open?: boolean } = {}) => { for (let t = 0; t < s; t += 0.1) e.update(0.1, p, !!o.interact, !!o.inside, o.open ?? true); };

describe("SHAFT// 81d: eventos de planta", () => {
  it("Armería perdida: tres armas; al coger una, las otras se van", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("lostArmory"), 3);
    expect(log.weapons.length).toBe(3);
    expect(ev.done()).toBe(false);
    log.weapons[1].taken = true; step(ev, 0.2, new THREE.Vector3(20, 0, 0));
    expect(log.weapons.map((w) => w.gone)).toEqual([true, false, true]);
    expect(ev.done()).toBe(true);
  });

  it("Cápsula: al acercarte repone y da botín, una sola vez", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("supplyPod"), 1);
    step(ev, 0.3, new THREE.Vector3(5, 0, 0)); expect(log.supply).toBe(0);
    step(ev, 0.3, new THREE.Vector3(19.5, 0, 0)); step(ev, 0.3, new THREE.Vector3(20, 0, 0));
    expect([log.supply, log.loot, ev.done()]).toEqual([1, 1, true]);
  });

  it("Fuga de gas: daña dentro del gas, no delante; al llegar a la cabina se filtra si las puertas siguen abiertas", () => {
    const { log, ev } = fake(); const def = shaftEvent("gasLeak"); ev.begin(def, 4);
    step(ev, 2, new THREE.Vector3(8, 0, 0)); expect(log.hurt).toBe(0);
    step(ev, 2, new THREE.Vector3(26, 0, 0)); expect(log.hurt).toBeGreaterThan(SHAFT_EV.gasDps * 1.5);
    const h = log.hurt; step(ev, def.time, new THREE.Vector3(0, 0, 0), { inside: true, open: true });
    expect(log.hurt).toBeGreaterThan(h);
    const h2 = log.hurt; step(ev, 2, new THREE.Vector3(0, 0, 0), { inside: true, open: false });
    expect(log.hurt).toBe(h2);
  });

  it("Asalto a la cabina: abre la trampilla y entran por dentro y por las puertas", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("cabinBreach"), 2);
    expect(log.hatch).toBe(true);
    step(ev, SHAFT_EV.breachDelay + 0.2, new THREE.Vector3(-0.6, 0, 0), { inside: true });
    expect(log.spawned.length).toBe(1 + SHAFT_EV.breachOutside);
    ev.end(); expect(log.hatch).toBe(false);
  });

  it("Dos puertas: la arriesgada saca más enemigos y paga al despejar", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("twoDoors"), 6);
    const panel = new THREE.Vector3(3.1, 0, 1.25); // (panel derecho: arriesgado)
    step(ev, 0.1, panel); expect(ev.prompt).toBe("sh.pick.risky");
    ev.update(0.1, panel, true, false, true);
    step(ev, 10, panel);
    expect(log.spawned.length).toBe(4 + Math.floor(6 / 3) + SHAFT_EV.riskyExtra);
    expect(ev.done()).toBe(false);
    log.living = 0; step(ev, 0.2, panel);
    expect(log.bonus).toBe(SHAFT_EV.riskyCredits + SHAFT_EV.riskyCreditsPerFloor * 6);
    expect(ev.done()).toBe(true);
  });

  it("Contrato relámpago: cumplido paga; fallido no", () => {
    for (const win of [true, false]) {
      const { log, ev } = fake(); ev.begin(shaftEvent("flashContract"), 5);
      const p = new THREE.Vector3(3.1, 1.25, 0);
      ev.update(0.1, p, true, false, true);
      expect(ev.hud).toContain(`0/${SHAFT_EV.contractKills}`);
      if (win) for (let i = 0; i < 60 && !log.bonus; i++) { step(ev, 0.5, p); for (const m of log.mobs) if (m.alive) { m.alive = false; log.living--; } }
      else step(ev, SHAFT_EV.contractTime + 1, p);
      expect(log.bonus > 0).toBe(win);
      log.living = 0; step(ev, 1, p);
      expect(ev.done()).toBe(true);
    }
  });

  it("Eco: sala vacía, termina al encontrar el objeto", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("simEcho"), 2);
    step(ev, 7, new THREE.Vector3(15, 0, 0));
    expect(log.said.some((k) => k.startsWith("sh.echo."))).toBe(true);
    expect(ev.done()).toBe(false);
    log.weapons[0].taken = true; step(ev, 0.1, new THREE.Vector3(15, 0, 0));
    expect(ev.done()).toBe(true);
  });

  it("Pelotón: usa el objetivo de siempre", () => {
    const { ev } = fake(); ev.begin(shaftEvent("landingSquad"), 1);
    expect(ev.done()).toBeNull();
  });
});
