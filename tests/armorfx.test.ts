import { describe, expect, it } from "vitest";
import { ARMOR_FX, ARMOR_SET_FX, armorTotals, makeArmor, type ArmorEpic, type ArmorLegendary, type ArmorSpec, type ArmorVariant } from "../src/game/armor";
import { ArmorFx } from "../src/game/armorfx";

/** Pieza épica o legendaria con el efecto pedido (sin depender de la semilla). */
function piece(slot: ArmorSpec["slot"], fx: { epic?: ArmorEpic; legendary?: ArmorLegendary }, variant: ArmorVariant = "standard"): ArmorSpec {
  return { ...makeArmor(1, slot, fx.legendary ? "legendaria" : "epica", variant), epic: fx.epic, legendary: fx.legendary };
}
function fxWith(...worn: ArmorSpec[]) { const f = new ArmorFx(); f.set(armorTotals(worn)); return f; }

describe("armaduras 22b en juego (armorfx)", () => {
  it("sin armadura no cambia nada", () => {
    const f = new ArmorFx();
    expect(f.hurt(30, "orb", 1, 100, 0)).toEqual({ dmg: 30 });
    expect(f.kill(true)).toEqual({ heal: 0, superGain: 0 });
    expect([f.speedMult(), f.rateMult(), f.recoilMult(true), f.reloadMult(true), f.shotDmg()]).toEqual([1, 1, 1, 1, 1]);
    expect(f.land(10)).toBe(false);
  });

  it("Escudo de emergencia: al bajar del 25 % salva el golpe, dura 3 s y tiene 30 s de enfriamiento", () => {
    const f = fxWith(piece("torso", { epic: "lastStand" }));
    const r = f.hurt(40, "melee", 0.5, 100, 1);
    expect(r.lastStand).toBe(true);
    expect(0.5 - r.dmg / 100).toBeCloseTo(ARMOR_FX.lastStandAt, 6);
    f.tick(ARMOR_FX.lastStandTime + 0.1);
    expect(f.shield).toBe(0);
    expect(f.hurt(20, "melee", 0.3, 100, 1).lastStand).toBeUndefined();
    f.tick(ARMOR_FX.lastStandCd);
    expect(f.hurt(20, "melee", 0.3, 100, 1).lastStand).toBe(true);
  });

  it("Vampiro y Sobrecarga neural", () => {
    expect(fxWith(piece("torso", { epic: "leech" })).kill(false).heal).toBe(ARMOR_FX.leechHeal);
    const n = fxWith(piece("head", { epic: "neuralSurge" }));
    expect(n.kill(false).superGain).toBe(0);
    expect(n.kill(true).superGain).toBe(ARMOR_FX.neuralSurge);
  });

  it("Espejo Negro rebota solo balas y con su probabilidad", () => {
    const f = fxWith(piece("torso", { legendary: "blackMirror" }));
    expect(f.hurt(20, "orb", 1, 100, 0.1)).toMatchObject({ dmg: 0, reflect: 20 });
    expect(f.hurt(20, "orb", 1, 100, 0.5).reflect).toBeUndefined();
    expect(f.hurt(20, "melee", 1, 100, 0).reflect).toBeUndefined();
  });

  it("Placa reactiva y Disipador reaccionan a las explosiones", () => {
    expect(fxWith(piece("torso", { epic: "reactivePlate" })).hurt(30, "explosive", 1, 100, 1).push).toBe(ARMOR_FX.reactiveRadius);
    expect(fxWith(piece("torso", { epic: "heatsink" })).hurt(30, "explosive", 1, 100, 1).nadeCharge).toBe(true);
    expect(fxWith(piece("torso", { epic: "heatsink" })).hurt(30, "orb", 1, 100, 1).nadeCharge).toBeUndefined();
  });

  it("Calma: menos retroceso al apuntar tras 2 s sin daño", () => {
    const f = fxWith(piece("head", { epic: "steady" }));
    f.tick(ARMOR_FX.steadyCalm + 0.1);
    expect(f.recoilMult(true)).toBeCloseTo(1 - ARMOR_FX.steadyRecoil);
    expect(f.recoilMult(false)).toBe(1);
    f.hurt(5, "orb", 1, 100, 1);
    expect(f.recoilMult(true)).toBe(1);
  });

  it("Impulso, Aterrizaje duro y Recarga en carrera", () => {
    const k = fxWith(piece("legs", { epic: "kickoff" }));
    k.slide();
    expect(k.speedMult()).toBeCloseTo(1 + ARMOR_FX.kickoffSpeed);
    k.tick(ARMOR_FX.kickoffTime + 0.1);
    expect(k.speedMult()).toBe(1);
    const h = fxWith(piece("legs", { epic: "hardLanding" }));
    expect(h.land(1)).toBe(false);
    expect(h.land(3)).toBe(true);
    const r = fxWith(piece("legs", { epic: "runGun" }));
    expect(r.reloadMult(true)).toBeLessThan(1);
    expect(r.reloadMult(false)).toBe(1);
  });

  it("Corazón de Reactor salta una sola vez al llenarse la súper", () => {
    const f = fxWith(piece("torso", { legendary: "reactorHeart" }, "heavy"));
    expect(f.superFull(false)).toBe(false);
    expect(f.superFull(true)).toBe(true);
    expect(f.superFull(true)).toBe(false);
    f.superFull(false);
    expect(f.superFull(true)).toBe(true);
  });

  it("Zancada Cero y Pistones Titán", () => {
    expect(fxWith(piece("legs", { legendary: "zeroStride" }, "light")).canAirJump).toBe(true);
    expect(fxWith(piece("legs", { legendary: "titanPistons" }, "heavy")).ram).toBe(true);
    expect(fxWith(piece("legs", { epic: "kickoff" })).canAirJump).toBe(false);
  });

  it("conjuntos de 3: ligero (primer disparo tras deslizarse), mediano (cadencia tras recarga vacía), pesado (ráfaga de daño)", () => {
    const L = fxWith(piece("head", { epic: "ping" }, "light"), piece("torso", { epic: "leech" }, "light"), piece("legs", { epic: "kickoff" }, "light"));
    L.slide();
    expect(L.shotDmg()).toBeCloseTo(1 + ARMOR_SET_FX.light.three.slideFirstShot);
    expect(L.shotDmg()).toBe(1);
    const M = fxWith(piece("head", { epic: "ping" }), piece("torso", { epic: "leech" }), piece("legs", { epic: "runGun" }));
    M.reload(false); expect(M.rateMult()).toBe(1);
    M.reload(true); expect(M.rateMult()).toBeCloseTo(1 + ARMOR_SET_FX.standard.three.emptyReloadRof);
    M.tick(ARMOR_SET_FX.standard.three.time + 0.1); expect(M.rateMult()).toBe(1);
    const H = fxWith(piece("head", { epic: "ping" }, "heavy"), piece("torso", { epic: "leech" }, "heavy"), piece("legs", { epic: "runGun" }, "heavy"));
    expect(H.hurt(30, "melee", 1, 200, 1).dmg).toBe(30);
    H.hurt(30, "melee", 1, 200, 1); // (60 en menos de 1 s: salta la reducción)
    expect(H.hurt(40, "melee", 1, 200, 1).dmg).toBeCloseTo(40 * (1 - ARMOR_SET_FX.heavy.three.burstGuard));
    // Con 2 piezas no hay efecto de 3
    const two = fxWith(piece("head", { epic: "ping" }, "light"), piece("torso", { epic: "leech" }, "light"));
    two.slide(); expect(two.shotDmg()).toBe(1);
  });

  it("2.ª tanda: Ojo de halcón, Radar pasivo, Corona, Paso fantasma y Ojo del Pozo", () => {
    const h = fxWith(piece("head", { epic: "hawkeye" }));
    let fired = 0;
    for (let i = 0; i < 120; i++) if (h.hawkeye(true, 1 / 60)) fired++;
    expect(fired).toBe(1); // (una vez por cada vez que apuntas, al cumplirse 1 s)
    h.hawkeye(false, 1 / 60);
    for (let i = 0; i < 70; i++) if (h.hawkeye(true, 1 / 60)) fired++;
    expect(fired).toBe(2);
    const p = fxWith(piece("head", { epic: "ping" }));
    let pings = 0;
    for (let i = 0; i < 60 * 17; i++) if (p.ping(1 / 60)) pings++;
    expect(pings).toBe(Math.floor(17 / ARMOR_FX.pingEvery));
    expect(fxWith(piece("head", { legendary: "architectCrown" }, "light")).crown(true)).toBe(true);
    expect(fxWith(piece("head", { legendary: "architectCrown" }, "light")).crown(false)).toBe(false);
    const g = fxWith(piece("legs", { epic: "ghostStep" }));
    expect(g.spotDelay(true)).toBe(ARMOR_FX.ghostStepDetect);
    expect(g.spotDelay(false)).toBe(0);
    expect(new ArmorFx().spotDelay(true)).toBe(0);
    expect(fxWith(piece("head", { legendary: "shaftEye" })).shaftEye).toBe(true);
    expect(new ArmorFx().hawkeye(true, 5)).toBe(false);
  });

  it("avisa de cada efecto al saltar (para el texto de la primera vez)", () => {
    const f = fxWith(piece("torso", { epic: "leech" }), piece("legs", { epic: "hardLanding" }));
    const seen: string[] = []; f.onFire = (id) => seen.push(id);
    f.kill(false); f.land(1); f.land(3);
    expect(seen).toEqual(["leech", "hardLanding"]);
  });
});
