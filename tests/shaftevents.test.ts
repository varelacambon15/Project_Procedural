import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { shaftEvent } from "../src/game/shaft";
import { SHAFT_EV, ShaftEvents, type ShaftEvHooks } from "../src/game/shaftevents";

/** Geometría «del hall»: compartida, no se debe liberar. */
const shared = { geo: new THREE.BoxGeometry(1, 1, 1), mat: new THREE.MeshBasicMaterial(), disposed: 0 };
shared.geo.addEventListener("dispose", () => shared.disposed++);
/** Ganchos falsos: cabina en el origen mirando a +X, sala del evento 20 m más allá. */
function fake() {
  const log = { spawned: [] as string[], hurt: 0, hurtEls: [] as (string | undefined)[], bonus: 0, loot: 0, supply: 0, said: [] as string[], weapons: [] as { taken: boolean; gone: boolean }[], living: 0, hatch: false, mobs: [] as { alive: boolean; group: { position: THREE.Vector3 } }[], credits: 500, dark: 0, buff: null as string | null, feetY: 0, crouched: false };
  const hooks: ShaftEvHooks = {
    room: () => ({ center: new THREE.Vector3(20, 0, 0), w: 14, d: 14 }),
    cabin: (x, y, z) => new THREE.Vector3(x, y, z),
    pool: (n) => Array.from({ length: n }, () => "grunt"),
    spawn: (k, at) => { log.spawned.push(k); log.living++; const m = { alive: true, group: { position: at.clone() } }; log.mobs.push(m); return m; },
    alive: (h) => (h as { alive: boolean }).alive,
    living: () => log.living,
    weapon: () => { const w = { taken: false, gone: false }; log.weapons.push(w); return w; },
    taken: (h) => (h as { taken: boolean }).taken,
    discard: (h) => { (h as { gone: boolean }).gone = true; },
    supply: () => { log.supply++; },
    hurt: (d, el) => { log.hurt += d; log.hurtEls.push(el); },
    bonus: (c) => { log.bonus += c; },
    loot: (_, n) => { log.loot += n; },
    glitch: () => {},
    hatch: (o) => { log.hatch = o; },
    say: (k) => { log.said.push(k); },
    spend: (c) => { if (log.credits < c) return false; log.credits -= c; return true; },
    dark: (k) => { log.dark = k; },
    heads: () => log.mobs.filter((m) => m.alive).map((m) => m.group.position),
    stance: () => ({ feetY: log.feetY, crouched: log.crouched }),
    destroy: (h) => { const m = h as { alive: boolean }; if (m.alive) { m.alive = false; log.living--; } },
    buff: (b) => { log.buff = b; },
    hallProps: (n) => Array.from({ length: Math.min(n, 6) }, () => { const o = new THREE.Mesh(shared.geo, shared.mat); return o; }),
    ghostWeapon: (i, into) => { if (i >= 2) return false; into.add(new THREE.Mesh(shared.geo, shared.mat)); return true; },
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
    expect(log.hurtEls.every((e) => e === undefined)).toBe(true); // (el gas no es fuego ni descarga: sin elemento)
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

  it("Pasillo largo: tres francotiradores al fondo de la sala", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("longHall"), 3);
    expect(log.spawned).toEqual(["sniper", "sniper", "sniper"]);
    expect(log.mobs.every((m) => m.group.position.x > 24)).toBe(true);
  });

  it("Torretas: llegan por fases y se pueden hackear quedándose al lado", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("sentryWake"), 5);
    expect(log.spawned.length).toBe(SHAFT_EV.sentryPhases[0]);
    expect(ev.hud).toBe(`⌖ 1/${SHAFT_EV.sentryPhases.length}`);
    const t0 = log.mobs[0].group.position.clone();
    step(ev, 0.1, t0); expect(ev.prompt).toBe("sh.hack");
    ev.update(0.1, t0, true, false, true);
    step(ev, SHAFT_EV.hackTime + 0.2, t0);
    expect(log.mobs[0].alive).toBe(false);
    for (let i = 0; i < 10; i++) { for (const m of log.mobs) if (m.alive) { m.alive = false; log.living--; } step(ev, 0.2, new THREE.Vector3()); }
    expect(log.spawned.length).toBe(SHAFT_EV.sentryPhases.reduce((a, b) => a + b, 0));
    expect(ev.done()).toBe(true);
  });

  it("Alijo en llamas: las franjas queman por turnos, no todo a la vez", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("burningCache"), 3);
    const spots = [14, 17, 20, 23, 26].map((x) => new THREE.Vector3(x, 0, 0));
    let safeSomewhere = 0;
    for (let i = 0; i < 50; i++) {
      ev.update(0.1, new THREE.Vector3(-5, 0, 0), false, true, true);
      const before = log.hurt;
      for (const p of spots) { ev.update(0, p, false, false, true); }
      if (log.hurt === before) safeSomewhere++;
    }
    expect(log.hurt).toBe(0); // (dt = 0 en las comprobaciones: solo cambia el estado)
    expect(safeSomewhere).toBeGreaterThan(0);
    log.hurt = 0; step(ev, SHAFT_EV.firePeriod * 2, new THREE.Vector3(20, 0, 0));
    expect(log.hurt).toBeGreaterThan(0);
    expect(log.hurt).toBeLessThan(SHAFT_EV.fireDps * SHAFT_EV.firePeriod * 2); // (no está siempre encendida)
    expect(log.hurtEls.length).toBeGreaterThan(0);
    expect(log.hurtEls.every((e) => e === "fire")).toBe(true); // (las franjas ardiendo llegan como fuego)
  });

  it("Rejilla láser: duele al tocarla; agachado pasa bajo los altos y saltando sobre los bajos", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("laserGrid"), 5);
    step(ev, 12, new THREE.Vector3(20, 0, 0));
    expect(log.hurt).toBeGreaterThan(0);
    expect(log.hurtEls.every((e) => e === undefined)).toBe(true); // (el láser no es fuego ni descarga: sin elemento inventado)
    const h = log.hurt; log.crouched = true; log.feetY = 0.6; // (agachado en el aire: ni bajos ni altos)
    step(ev, 12, new THREE.Vector3(20, 0, 0));
    expect(log.hurt).toBe(h);
    expect(ev.done()).toBe(false);
    log.weapons[0].taken = true; step(ev, 0.1, new THREE.Vector3(20, 0, 0));
    expect(ev.done()).toBe(true);
  });

  it("Apagón: oscurece y pone visores; al acabar vuelve la luz", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("blackout"), 6);
    log.mobs.push({ alive: true, group: { position: new THREE.Vector3(20, 1.6, 0) } });
    step(ev, 1, new THREE.Vector3());
    expect(log.dark).toBe(1);
    ev.end(); expect(log.dark).toBe(0);
  });

  it("Trato con el proxy: cobra, da la ventaja y caduca en la planta de salida", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("proxyDeal"), 4);
    const cost = SHAFT_EV.proxyCost + SHAFT_EV.proxyCostPerFloor * 4;
    const p = new THREE.Vector3(3.1, 0, 0); // (panel del centro: regeneración)
    step(ev, 0.1, p); expect(ev.prompt).toBe("sh.pick.regen"); expect(ev.promptP).toEqual({ c: cost });
    ev.update(0.1, p, true, false, true);
    expect([log.buff, log.credits, ev.done()]).toEqual(["regen", 500 - cost, true]);
    ev.end(); ev.begin(shaftEvent("landingSquad"), 5); // (planta 5: salida)
    expect(log.buff).toBeNull();
    // Sin créditos no hay trato
    const b = fake(); b.log.credits = 0; b.ev.begin(shaftEvent("proxyDeal"), 4); b.ev.update(0.1, p, true, false, true);
    expect([b.log.buff, b.ev.done()]).toEqual([null, false]);
  });

  it("Tu propio hall: muebles copiados, tus armas deformadas, premio al llegar al centro; no libera lo compartido", () => {
    const { log, ev } = fake(); ev.begin(shaftEvent("mirrorHall"), 8);
    expect(log.spawned).toEqual(["glitch", "glitch", "glitch"]);
    step(ev, 1, new THREE.Vector3(5, 0, 0));
    expect(log.weapons.length).toBe(0);
    step(ev, 0.2, new THREE.Vector3(20, 0, 0));
    expect(log.weapons.length).toBe(1);
    log.weapons[0].taken = true; step(ev, 0.1, new THREE.Vector3(20, 0, 0));
    expect(ev.done()).toBe(false); // (quedan los fallos de código)
    log.living = 0; expect(ev.done()).toBe(true);
    ev.end();
    expect(shared.disposed).toBe(0);
  });
});
