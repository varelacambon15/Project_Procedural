import { describe, expect, it } from "vitest";
import { CLONE, CLONE_DIFFICULTY, CloneBrain, cloneHealth, cloneHitChance, clonePauseTime, cloneReactionTime, cloneWeapon } from "../src/game/cloneai";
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
  it("a la vista y cerca: reacciona y luego se planta a disparar (ráfagas)", () => {
    const b = new CloneBrain(d, () => 0.2, 99);
    const p = { x: 0, y: 0, z: 0 }, pl = { x: 10, y: 0, z: 0 };
    let o = b.tick({ pos: p, hp: 1, sees: true, player: pl }, 0.1);
    expect(o.mode).toBe("engage"); expect(o.fire).toBe(false); // (tiempo de reacción: no dispara al verte)
    expect(o.move).toBeNull(); expect(o.strafe).not.toBe(0); // (se coloca de lado mientras reacciona)
    // Pasada la reacción (~0,86 s con el valor cómodo) entra en su primera ráfaga y dispara
    for (let i = 0; i < 12; i++) o = b.tick({ pos: p, hp: 1, sees: true, player: pl }, 0.1);
    expect(o.fire).toBe(true);
    // Con la súper cargada y viéndolo tiempo suficiente, sobremarcha
    b.superT = CLONE.superCharge;
    for (let i = 0; i < 30; i++) o = b.tick({ pos: p, hp: 1, sees: true, player: pl }, 0.1);
    expect(o.overdrive).toBe(true);
  });
  it("el clon no trepa con el gancho y dispara en el mismo fotograma", () => {
    // (a) Perseguir a un jugador en un tejado lejano obliga a usar el gancho (sin verlo, no se planta en engage).
    const A = new CloneBrain(d, () => 0.5, 0);
    const roof = d.nodes.find((n) => n.roof != null)!;
    const pl = { x: roof.x, y: roof.y, z: roof.z };
    let p = { ...d.spawn.clone }, zips = 0, zipWithFire = 0;
    for (let i = 0; i < 1500; i++) {
      const o = A.tick({ pos: p, hp: 1, sees: false, player: pl }, 0.1);
      if (o.zip || o.drop) { zips++; if (o.fire) zipWithFire++; Object.assign(p, o.zip ?? o.drop!); }
      else if (o.move) { const dx = o.move.x - p.x, dz = o.move.z - p.z, l = Math.hypot(dx, dz); if (l > 0) { p.x += (dx / l) * 0.5; p.z += (dz / l) * 0.5; } }
    }
    expect(zips).toBeGreaterThan(0); expect(zipWithFire).toBe(0); // trepa, y ningún fotograma de gancho dispara
    // (b) Plantado ante el jugador dispara; ese fotograma no está subiendo ni cayendo.
    const B = new CloneBrain(d, () => 0.3, 99);
    const pp = { x: 0, y: 0, z: 0 }, ppl = { x: 12, y: 0, z: 0 };
    let fired = 0, fireWithZip = 0;
    for (let i = 0; i < 40; i++) { const o = B.tick({ pos: pp, hp: 1, sees: true, player: ppl }, 0.1); if (o.fire) { fired++; if (o.zip || o.drop) fireWithZip++; } }
    expect(fired).toBeGreaterThan(0); expect(fireWithZip).toBe(0);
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
  it("puntería, arma y vida del clon (calibrados y con tope por dificultad)", () => {
    // puntería: de cerca > de lejos; correr y estar en el aire la empeoran
    expect(cloneHitChance(5, 0, false)).toBeGreaterThan(cloneHitChance(50, 0, false));
    expect(cloneHitChance(10, 8, false)).toBeLessThan(cloneHitChance(10, 0, false));
    expect(cloneHitChance(10, 0, true)).toBeLessThan(cloneHitChance(10, 0, false));
    // tope de acierto ~0,685 a quemarropa con el valor cómodo (antes 0,85): ya no es un láser
    expect(cloneHitChance(2, 0, false)).toBeLessThanOrEqual(0.7);
    expect(cloneHitChance(2, 0, false)).toBeGreaterThan(cloneHitChance(2, 0, false, 0)); // más difícil, más certero
    // arma: DPS bruto derivado de la dificultad (30+8·diff); rifle rápido = cadencia topada, pistola lenta = daño topado
    const rifle = cloneWeapon({ dano: 40, cadencia: 600 }), sniper = cloneWeapon({ dano: 150, cadencia: 50 });
    expect(rifle.rate).toBeCloseTo(9, 5); expect(rifle.rate * rifle.dmg).toBeCloseTo(30 + 8 * CLONE_DIFFICULTY, 0);
    expect(sniper.rate).toBeCloseTo(0.83, 1); expect(sniper.dmg).toBe(30);
    // vida: DPS del jugador · (8+7·diff), acotado 700-1800 (TTK orientativo del jugador 8-15 s)
    expect(cloneHealth({ dano: 40, cadencia: 600 })).toBe(1800); // 400 DPS · 11,15 → tope máximo
    expect(cloneHealth({ dano: 10, cadencia: 60 })).toBe(700); // 10 DPS → suelo
    expect(cloneHealth({ dano: 20, cadencia: 240 })).toBe(Math.round(20 * 4 * (8 + 7 * CLONE_DIFFICULTY))); // 80 DPS → en rango, sin topar
    expect(cloneHealth({ dano: 20, cadencia: 240 }, 1, 0)).toBeLessThan(cloneHealth({ dano: 20, cadencia: 240 }, 1, 1)); // más difícil, más gordo
  });

  it("la dificultad es la única perilla: subirla empeora todos los números del clon", () => {
    for (let x = 0; x <= 1; x += 0.25) {
      const a = x, b = Math.min(1, x + 0.25);
      expect(cloneHealth({ dano: 20, cadencia: 240 }, 1, b)).toBeGreaterThanOrEqual(cloneHealth({ dano: 20, cadencia: 240 }, 1, a));
      expect(cloneHitChance(5, 0, false, b)).toBeGreaterThanOrEqual(cloneHitChance(5, 0, false, a));
      expect(cloneReactionTime(b)).toBeLessThanOrEqual(cloneReactionTime(a));
      expect(clonePauseTime(b)).toBeLessThanOrEqual(clonePauseTime(a));
      expect(cloneWeapon({ dano: 20, cadencia: 240 }, 1, b).rate * cloneWeapon({ dano: 20, cadencia: 240 }, 1, b).dmg)
        .toBeGreaterThanOrEqual(cloneWeapon({ dano: 20, cadencia: 240 }, 1, a).rate * cloneWeapon({ dano: 20, cadencia: 240 }, 1, a).dmg);
    }
  });

  it("márgenes de diseño: TTK jugador→clon 8-15 s y clon→jugador a quemarropa >3 s", () => {
    const PLAYER_HP = 100, normal = { dano: 24, cadencia: 400 }, playerDps = normal.dano * (normal.cadencia / 60);
    for (let diff = 0.25; diff <= 0.75; diff += 0.1) {
      const ttk = cloneHealth(normal, 1, diff) / playerDps; // fuego sostenido del jugador sobre el clon
      expect(ttk).toBeGreaterThanOrEqual(8); expect(ttk).toBeLessThanOrEqual(15);
    }
    // Peor caso para el jugador: fuego sostenido del clon a quemarropa, sin contar reacción ni pausas (que lo alargan).
    for (let diff = 0; diff <= 1; diff += 0.1) {
      const w = cloneWeapon(normal, 1, diff), close = cloneHitChance(2, 0, false, diff);
      const ttkOnPlayer = PLAYER_HP / (w.rate * w.dmg * close);
      expect(ttkOnPlayer).toBeGreaterThan(3); // siempre más de 3 s para morir a bocajarro
    }
  });
});
