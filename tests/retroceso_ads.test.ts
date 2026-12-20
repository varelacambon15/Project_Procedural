// (notas 19/12) Retroceso al apuntar estilo Call of Duty: el arma entera sube con su mira alineada y la cámara recibe un
// retroceso real (que desplaza el disparo) que sube por disparo y se recupera; en cadera no cambia nada.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ADS_KICK_PITCH, ViewAnimator, animParams, recoilPunch, recoilRecover, type AnimInput } from "../src/game/anim";
import { RECOIL_SCALE, adsCamKick, camKickShot, camRecoverFactor } from "../src/game/gunfeel";

const CLASSES = ["pistol", "smg", "rifle", "shotgun", "sniper", "revolver", "bullpup", "lmg"];
const DANO: Record<string, number> = { pistol: 30, smg: 22, rifle: 28, shotgun: 15, sniper: 150, revolver: 62, bullpup: 28, lmg: 26 };
const MANEJO = 60;
const DEG = 180 / Math.PI;
const SIGHT_Y = 0.05, REAR_X = 0.2, FRONT_X = 0.6;

const input = (o: Partial<AnimInput> = {}): AnimInput => ({ dt: 1 / 120, time: 0, ads: 1, moving: 0, sprinting: false, grounded: true, vy: 0, lookX: 0, lookY: 0, length: 0.8, sightY: SIGHT_Y, sightX: REAR_X, gripX: 0.05, reload: null, draw: 0, holster: 0, inspect: null, cycle: null, empty: false, ...o });

/** Alza y punto de mira en coordenadas de la cámara (el modelo va girado: +X del arma → −Z de la cámara). */
function sights(pose: { pos: [number, number, number]; rot: [number, number, number] }) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.rot));
  const at = (x: number) => new THREE.Vector3(0, SIGHT_Y, -x).applyQuaternion(q).add(new THREE.Vector3(...pose.pos));
  const rear = at(REAR_X), front = at(FRONT_X);
  return { rear, front, angle: Math.atan2(front.y - rear.y, rear.z - front.z) };
}

/** Fuerza del muelle visual por disparo, como en `Gun.fire` (manejo 60, sin accesorios). */
const strength = (type: string, aim: number) => Math.min(2.2, RECOIL_SCALE * (1.4 - MANEJO / 100) * (1 - aim * 0.35) * recoilPunch(type, DANO[type]));

function kickTrace(type: string, ads: number) {
  const a = new ViewAnimator(); a.setClass(type);
  for (let i = 0; i < 240; i++) a.update(input({ ads })); // reposo
  const base = a.update(input({ ads }));
  const s0 = sights(base);
  a.shot(strength(type, ads));
  let maxAng = 0, maxRise = 0, maxSep = 0, maxPitch = 0;
  for (let i = 0; i < 240; i++) {
    const p = a.update(input({ ads }));
    const s = sights(p);
    maxAng = Math.max(maxAng, Math.abs(s.angle - s0.angle));
    maxRise = Math.max(maxRise, s.rear.y - s0.rear.y);
    maxSep = Math.max(maxSep, Math.abs((s.front.y - s0.front.y) - (s.rear.y - s0.rear.y)));
    maxPitch = Math.max(maxPitch, Math.abs(p.rot[0] - base.rot[0]));
  }
  const end = sights(a.update(input({ ads })));
  return { maxAng, maxRise, maxSep, maxPitch, back: Math.abs(end.rear.y - s0.rear.y) };
}

/** Retroceso de cámara: subida de un disparo y vuelta (simulación del bucle de `Gun.update`). */
function camShot(type: string, aim: number) {
  const ctrl = (1.4 - MANEJO / 100) * recoilPunch(type, DANO[type]);
  const rp = animParams(type).recoil;
  const kickPower = RECOIL_SCALE * rp.power * (1.4 - MANEJO / 100) * (1 - aim * 0.35) * recoilPunch(type, DANO[type]);
  const hip = rp.vertical * kickPower;
  const ck = camKickShot(type, aim, hip, ctrl);
  let recoil = ck.spring; const dt = 1 / 120;
  const curve: number[] = [];
  for (let t = 0; t < 1.5; t += dt) { recoil += (0 - recoil) * Math.min(1, dt * (5 + MANEJO / 12) * recoilRecover(type) * camRecoverFactor(type, aim)); curve.push(recoil); }
  return { before: hip, spring: ck.spring, carry: ck.carry, total: ck.spring + ck.carry, after: recoil, half: curve[Math.round(0.1 / dt)] };
}

describe("retroceso al apuntar (estilo CoD)", () => {
  it("en ADS la línea alza-punto sigue alineada con la vista y el arma entera sube y vuelve", () => {
    for (const c of CLASSES) {
      const r = kickTrace(c, 1);
      expect(r.maxAng * DEG, `${c}: ángulo de la línea de mira`).toBeLessThan(0.5);
      expect(r.maxSep * 1000, `${c}: separación alza-punto (mm)`).toBeLessThan(3.5);
      expect(r.maxRise, `${c}: el arma sube`).toBeGreaterThan(0.002);
      expect(r.back, `${c}: vuelve`).toBeLessThan(0.0005);
    }
  });

  it("en cadera el retroceso visual es el de siempre (cabeceo de clase)", () => {
    for (const c of CLASSES) {
      const hip = kickTrace(c, 0), ads = kickTrace(c, 1);
      expect(hip.maxPitch).toBeGreaterThan(ads.maxPitch * 4);
      expect(hip.maxPitch).toBeGreaterThan(0.2 * animParams(c).kick.pitch * strength(c, 0) * animParams(c).kick.peak);
    }
  });

  it("la cámara sube de verdad en ADS por disparo (> antes) y se recupera; en cadera no cambia", () => {
    for (const c of CLASSES) {
      const ads = camShot(c, 1), hip = camShot(c, 0);
      expect(ads.spring, c).toBeGreaterThan(0);
      expect(ads.total, c).toBeGreaterThan(ads.before * 1.4); // antes casi nada en ADS (el resto era cabeceo visual)
      expect(ads.carry, c).toBeGreaterThanOrEqual(0);
      expect(ads.after, `${c}: vuelve`).toBeLessThan(ads.spring * 0.05);
      expect(ads.half, `${c}: no vuelve de golpe`).toBeGreaterThan(ads.spring * 0.2);
      // cadera: idéntico a antes (sin parte permanente)
      expect(hip.spring).toBeCloseTo(hip.before, 10); expect(hip.carry).toBe(0);
    }
  });

  it("patrón por clase: el francotirador y la escopeta patean más que el subfusil y el fusil", () => {
    const tot = (c: string) => camShot(c, 1).total;
    expect(tot("sniper")).toBeGreaterThan(tot("rifle") * 2);
    expect(tot("shotgun")).toBeGreaterThan(tot("smg") * 2);
    expect(tot("pistol")).toBeGreaterThan(tot("rifle"));
    expect(tot("rifle")).toBeGreaterThan(tot("smg"));
    expect(adsCamKick("desconocida")).toEqual(adsCamKick("rifle"));
  });

  it("tabla antes → después (informativa)", () => {
    const rows = CLASSES.map((c) => {
      const cam = camShot(c, 1), vis = kickTrace(c, 1), a = animParams(c);
      return {
        clase: c,
        "cámara ADS antes (°/disparo)": +(cam.before * DEG).toFixed(2),
        "cámara ADS después (°/disparo)": +(cam.total * DEG).toFixed(2),
        "de ello permanente (°)": +(cam.carry * DEG).toFixed(2),
        "arma ADS cabeceo antes (°)": +(vis.maxPitch / ADS_KICK_PITCH * a.kick.pitch * DEG).toFixed(1),
        "arma ADS cabeceo después (°)": +(vis.maxPitch * DEG).toFixed(2),
        "arma ADS sube (mm)": +(vis.maxRise * 1000).toFixed(1),
      };
    });
    console.table(rows);
    expect(rows.length).toBe(CLASSES.length);
  });
});
