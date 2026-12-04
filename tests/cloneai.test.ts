import { describe, expect, it } from "vitest";
import { CLONE, CloneBrain, cloneHealth, cloneHitChance, cloneWeapon } from "../src/game/cloneai";
import { generateDistrict, nearestNode, type P3 } from "../src/game/districtgen";

const d = generateDistrict(42);
/** Simula al clon siguiendo sus órdenes (andar a 5 m/s; el gancho y la caída le llevan al punto). */
function run(b: CloneBrain, pos: P3, player: P3, steps: number, sees = () => false, hp = () => 1) {
  const p = { ...pos }; let zips = 0, near = Infinity, maxY = 0;
  for (let i = 0; i < steps; i++) {
    const o = b.tick({ pos: p, hp: hp(), sees: sees(), player }, 0.1);
    if (o.zip) { Object.assign(p, o.zip); zips++; } else if (o.drop) Object.assign(p, o.drop);
    else if (o.move) { const dx = o.move.x - p.x, dz = o.move.z - p.z, l = Math.hypot(dx, dz); const st = Math.min(l, 0.5); if (l > 0) { p.x += (dx / l) * st; p.z += (dz / l) * st; } }
    near = Math.min(near, Math.hypot(p.x - player.x, p.z - player.z)); maxY = Math.max(maxY, p.y);
  }
  return { p, zips, near, maxY };
}

describe("IA del clon", () => {
  it("sin saber nada patrulla; con un pulso va a por el último punto conocido", () => {
    const b = new CloneBrain(d, () => 0.3, 1);
    const player = { ...d.spawn.player };
    b.tick({ pos: d.spawn.clone, hp: 1, sees: false, player }, 0.1);
    expect(b.mode).toBe("patrol");
    const r = run(b, d.spawn.clone, player, 12);
    expect(b.mode).toBe("hunt"); expect(b.lastKnown).toEqual(player);
    const r2 = run(b, r.p, player, 900);
    expect(r2.near).toBeLessThan(12); // (llega a la zona y busca)
  });
  it("sube con el gancho si el jugador está en un tejado", () => {
    const roof = d.nodes.find((n) => n.roof != null)!;
    const player = { x: roof.x, y: roof.y, z: roof.z };
    const b = new CloneBrain(d, () => 0.5, 0);
    const r = run(b, d.spawn.clone, player, 1500);
    expect(r.zips).toBeGreaterThan(0); expect(r.maxY).toBeCloseTo(roof.y); expect(r.near).toBeLessThan(1);
  });
  it("a la vista y cerca: se planta y dispara; con la súper cargada, sobremarcha", () => {
    const b = new CloneBrain(d, () => 0.2, 99);
    const p = { x: 0, y: 0, z: 0 }, pl = { x: 10, y: 0, z: 0 };
    let o = b.tick({ pos: p, hp: 1, sees: true, player: pl }, 0.1);
    expect(o.mode).toBe("engage"); expect(o.fire).toBe(true); expect(o.move).toBeNull(); expect(o.strafe).not.toBe(0);
    b.superT = CLONE.superCharge;
    for (let i = 0; i < 30; i++) o = b.tick({ pos: p, hp: 1, sees: true, player: pl }, 0.1);
    expect(o.overdrive).toBe(true);
  });
  it("herido se retira lejos del jugador y vuelve cuando se ha curado", () => {
    const b = new CloneBrain(d, () => 0.5, 99);
    const pl = { ...d.spawn.player }, start = d.nodes[nearestNode(d, { x: pl.x + 30, y: 0, z: pl.z + 30 })];
    let hp = 0.2;
    const r = run(b, start, pl, 300, () => false, () => hp);
    expect(b.mode).toBe("retreat");
    expect(Math.hypot(r.p.x - pl.x, r.p.z - pl.z)).toBeGreaterThan(Math.hypot(start.x - pl.x, start.z - pl.z));
    expect(b.regen(1, 0.2)).toBeGreaterThan(0); expect(b.regen(1, 1)).toBe(0);
    hp = 0.9; b.tick({ pos: r.p, hp, sees: false, player: pl }, 0.1); expect(b.mode).not.toBe("retreat");
  });
  it("oír un disparo cerca le da tu posición; lejos, no", () => {
    const b = new CloneBrain(d, () => 0.5, 99);
    b.tick({ pos: { x: 0, y: 0, z: 0 }, hp: 1, sees: false, player: { x: 80, y: 0, z: 0 }, shot: true }, 0.1); expect(b.lastKnown).toBeNull();
    b.tick({ pos: { x: 0, y: 0, z: 0 }, hp: 1, sees: false, player: { x: 40, y: 0, z: 0 }, shot: true }, 0.1); expect(b.lastKnown).toEqual({ x: 40, y: 0, z: 0 });
    b.tick({ pos: { x: 0, y: 0, z: 0 }, hp: 1, sees: false, player: { x: 90, y: 0, z: 0 }, ping: true }, 0.1); expect(b.lastKnown?.x).toBe(90);
  });
  it("puntería, arma y vida del clon", () => {
    expect(cloneHitChance(5, 0, false)).toBeGreaterThan(cloneHitChance(50, 0, false));
    expect(cloneHitChance(10, 8, false)).toBeLessThan(cloneHitChance(10, 0, false));
    expect(cloneHitChance(10, 0, true)).toBeLessThan(cloneHitChance(10, 0, false));
    const rifle = cloneWeapon({ dano: 40, cadencia: 600 }), sniper = cloneWeapon({ dano: 150, cadencia: 50 });
    expect(rifle.rate * rifle.dmg).toBeCloseTo(30); expect(sniper.dmg).toBeCloseTo(36); expect(sniper.rate).toBeCloseTo(0.83, 1);
    expect(cloneHealth({ dano: 40, cadencia: 600 })).toBe(2000); expect(cloneHealth({ dano: 10, cadencia: 60 })).toBe(900);
  });
});
