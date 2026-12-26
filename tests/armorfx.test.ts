import { describe, expect, it } from "vitest";
import { ARMOR_FX, ARMOR_SET_FX, SHIELD, armorTotals, damageTaken, makeArmor, type ArmorEpic, type ArmorLegendary, type ArmorSpec, type ArmorVariant } from "../src/game/armor";
import { ArmorFx, PlayerShield } from "../src/game/armorfx";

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

  it("Escudo de emergencia: al bajar del 25 % salva el golpe, suma el resto al escudo y tiene 30 s de enfriamiento", () => {
    const f = fxWith(piece("torso", { epic: "lastStand" }));
    const r = f.hurt(40, "melee", 0.5, 100, 1);
    expect(r.lastStand).toBe(true);
    expect(0.5 - r.dmg / 100).toBeCloseTo(ARMOR_FX.lastStandAt, 6); // salvado hasta el umbral (como antes)
    expect(r.tempShield).toBe(ARMOR_FX.lastStandShield - 15); // 40 concedidos, 15 gastados en el golpe
    f.tick(ARMOR_FX.lastStandTime + 0.1);
    expect(f.hurt(20, "melee", 0.3, 100, 1).lastStand).toBeUndefined(); // en enfriamiento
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
  it("Disipador: el fuego (elemento fire) también recarga la granada, también si llega como melee", () => {
    const h = fxWith(piece("torso", { epic: "heatsink" }));
    expect(h.hurt(20, "orb", 1, 100, 1, "fire").nadeCharge).toBe(true);
    expect(fxWith(piece("torso", { epic: "heatsink" })).hurt(22, "melee", 1, 100, 1, "fire").nadeCharge).toBe(true);
    expect(fxWith(piece("torso", { epic: "heatsink" })).hurt(22, "orb", 1, 100, 1, "shock").nadeCharge).toBeUndefined(); // (descarga no enciende Disipador)
    expect(fxWith(piece("torso", { epic: "heatsink" })).hurt(22, "melee", 1, 100, 1).nadeCharge).toBeUndefined();
    expect(fxWith(piece("torso", { epic: "reactivePlate" })).hurt(20, "orb", 1, 100, 1, "fire").nadeCharge).toBeUndefined(); // (sin Disipador no hay recarga)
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

  // Escudo unificado (espec 16-12): puntos 4, 5 y 7 de las pruebas obligatorias.
  describe("PlayerShield (16-12)", () => {
    it("4) daño: el escudo absorbe antes de la reducción; sin escudo el daño va íntegro (con su reducción) a vida", () => {
      const s = new PlayerShield(); s.configure(40, SHIELD.delay, SHIELD.rate);
      expect(s.value).toBe(40); // estrenar escudo: lleno
      s.value = 20;
      expect(s.hurt(30)).toBeCloseTo(10); // 20 absorbidos, 10 pasan a vida
      expect(s.value).toBe(0);
      const t = armorTotals([]); // con reducción 0 lo que pasa es lo que cuenta la vida
      expect(damageTaken(t, "melee")).toBe(1);
      // Sin armadura puesta: cap 0, no absorbe nada y el daño va entero por su tubería de siempre
      const bare = new PlayerShield(); bare.configure(0, SHIELD.delay, SHIELD.rate);
      expect(bare.hurt(30)).toBe(30);
      // Y con reducción (torso pesada legendaria), el resto llega reducido a vida
      const a = makeArmor(21, "torso", "legendaria", "heavy");
      expect(30 * damageTaken(armorTotals([a, null, null]), "melee")).toBeLessThan(30);
    });
    it("5) regen: 3,5 s de silencio, 12/s hasta el tope sin pasarse; shieldDelay 2,5 s; shieldRate 18/s", () => {
      const s = new PlayerShield(); s.configure(100, SHIELD.delay, SHIELD.rate);
      s.hurt(60); // valor 40, reloj de silencio a cero
      s.tick(3.4); expect(s.value).toBe(40); // dentro del silencio no recupera
      s.tick(0.2); expect(s.value).toBeCloseTo(40 + 12 * 0.2); // cumplidos los 3,5 s, suma 12/s
      s.tick(1); expect(s.value).toBeCloseTo(40 + 12 * 1.2);
      s.hurt(1); s.value = 99; s.tick(3.5 + 10); expect(s.value).toBe(100); // sin pasarse del tope
      const d = new PlayerShield(); d.configure(100, Math.max(SHIELD.delayMin, SHIELD.delay - SHIELD.delayCut), SHIELD.rate);
      d.hurt(60); d.tick(2.4); expect(d.value).toBe(40); d.tick(0.2); expect(d.value).toBeGreaterThan(40);
      const q = armorTotals([makeArmor(21, "torso", "legendaria", "heavy")]);
      expect(q.shieldDelay).toBeGreaterThanOrEqual(SHIELD.delayMin); // sin épico: 3,5 s
      const mk = (fx: ArmorEpic, seed: number) => ({ ...makeArmor(seed, "torso", "epica", "standard"), epic: fx } as ArmorSpec);
      const one = armorTotals([mk("shieldDelay", 5), null, null]);
      expect(one.shieldDelay).toBeCloseTo(SHIELD.delay - SHIELD.delayCut);
      const two = armorTotals([mk("shieldDelay", 5), mk("shieldDelay", 6), null]); // un solo shieldDelay
      expect(two.shieldDelay).toBeCloseTo(SHIELD.delay - SHIELD.delayCut);
      const many = armorTotals([mk("shieldDelay", 5), mk("shieldDelay", 6), mk("shieldDelay", 7)]);
      expect(many.shieldDelay).toBeCloseTo(SHIELD.delay - SHIELD.delayCut);
      const rate1 = armorTotals([mk("shieldRate", 8), null, null]);
      expect(rate1.shieldRate).toBeCloseTo(SHIELD.rate * 1.5);
      const rate2 = armorTotals([mk("shieldRate", 8), mk("shieldRate", 9), null]);
      expect(rate2.shieldRate).toBeCloseTo(SHIELD.rate * 2);
      const rate3 = armorTotals([mk("shieldRate", 8), mk("shieldRate", 9), mk("shieldRate", 10)]); // tope +100 %
      expect(rate3.shieldRate).toBeCloseTo(SHIELD.rate * 2);
      const rr = new PlayerShield(); rr.configure(100, SHIELD.delay, rate1.shieldRate);
      rr.hurt(90); rr.tick(3.4); expect(rr.value).toBe(10);
      rr.tick(0.2); expect(rr.value).toBeCloseTo(10 + rate1.shieldRate * 0.2); // 18/s con un recarga reforzada
      rr.tick(1); expect(rr.value).toBeCloseTo(10 + rate1.shieldRate * 1.2);
      const floor = armorTotals([mk("shieldDelay", 1), mk("shieldDelay", 2), mk("shieldDelay", 3)]);
      expect(floor.shieldDelay).toBeGreaterThanOrEqual(SHIELD.delayMin);
    });
    it("7) lastStand: los 40 se suman al escudo actual, superan el tope 3 s y al caducar no pasan de shieldCap", () => {
      const f = fxWith(piece("torso", { epic: "lastStand" }));
      const s = new PlayerShield(); s.configure(30, SHIELD.delay, SHIELD.rate);
      s.value = 10; // escudo partially gastado antes del golpe que dispara el emergencies
      const r = f.hurt(40, "melee", 0.5, 100, 1);
      expect(r.lastStand).toBe(true);
      s.lastStand(r.tempShield!, ARMOR_FX.lastStandTime); // lo que no se gastó en salvar la vida
      expect(s.value).toBeCloseTo(10 + ARMOR_FX.lastStandShield - 15); // 35: por encima del tope 30
      expect(s.value).toBeGreaterThan(s.cap);
      s.tick(ARMOR_FX.lastStandTime - 0.1); expect(s.value).toBeGreaterThan(s.cap); // sigue vigente
      s.tick(0.2); expect(s.value).toBe(30); // caducado: recortado a shieldCap, sin pasarse
    });
    it("7b) lastStand con 0 piezas de escudo (cap = 0): no deja 40 fantasma en el escudo", () => {
      const s = new PlayerShield(); s.configure(0, SHIELD.delay, SHIELD.rate);
      expect(s.cap).toBe(0);
      s.lastStand(ARMOR_FX.lastStandShield, ARMOR_FX.lastStandTime);
      expect(s.value).toBe(0);
      s.tick(1); expect(s.value).toBe(0);
    });
    it("configure: vaciar equipo quita el escudo; reducir tope recorta; renovar vida rellena", () => {
      const s = new PlayerShield(); s.configure(40, 3.5, 12);
      s.hurt(10); expect(s.value).toBe(30);
      s.configure(25, 3.5, 12); expect(s.value).toBe(25); // bajar una pieza: recortado
      s.configure(0, 3.5, 12); expect(s.cap).toBe(0); expect(s.value).toBe(0);
      expect(s.hurt(30)).toBe(30); // sin armadura: la barra y el escudo desaparecen
      s.configure(40, 3.5, 12); expect(s.value).toBe(40); // equipo nuevo: empieza lleno
      s.hurt(20); s.refill(); expect(s.value).toBe(40); // muerte/combate nuevo: otra vez lleno
    });
  });
});
