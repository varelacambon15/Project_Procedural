// Soldados cuerpo a cuerpo (24/12): perfiles distintos, arma en la mano, golpe que avisa, llega y deja un hueco para responder,
// y aturdimiento de la porra que nunca te encadena.
import "./cortesdom";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CONTACTO, CQC, CQC_KINDS, cqcCorta, cqcPose, holdMelee, STUN_INMUNE, stunK } from "../src/game/cqc";
import { bordeAlto } from "../src/game/cqcweapon";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { StunState } from "../src/game/stunfx";
import { WARN_MIN } from "../src/game/enemyai";
import { humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "./glb1612";

const datos = JSON.parse(readFileSync(new URL("../src/data/waves.json", import.meta.url), "utf8")) as { speed: Record<string, number>; damage: Record<string, number> };
const crea = (k: string) => {
  const d = new Dummy({ ...KINDS[k] }, `cqc-${k}`, new THREE.Vector3(0, 0, 0), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook()), m = buildHumanoid("soldado_base"); humanoidBasePose(m.root, m.rig);
  (d as unknown as { useModel(m: EnemyModel, late: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true } as EnemyModel, false); return d;
};
const cam = new THREE.PerspectiveCamera();

describe("cuerpo a cuerpo", () => {
  it("los cuatro tienen papeles distintos: el blindado aguanta, la porra aturde, el hacha es lenta y pega más", () => {
    for (const k of CQC_KINDS) { expect(KINDS[k]?.cqc, k).toBe(true); expect(datos.speed[k], k).toBeGreaterThan(0); expect(existsSync(new URL(`../assets/enemigos/armas/${CQC[k].arma}.glb`, import.meta.url)), CQC[k].arma).toBe(true); expect(CQC[k].wind, `${k}: aviso`).toBeGreaterThanOrEqual(WARN_MIN); }
    const vida = (k: string) => KINDS[k].health, D = datos.damage, S = datos.speed;
    expect(vida("cyberbreacher")).toBeGreaterThan(vida("cyberblade") * 3);
    expect(CQC_KINDS.filter((k) => CQC[k].stun > 0)).toEqual(["cybershock"]);
    for (const k of ["cyberblade", "cybershock", "cyberbreacher"] as const) { expect(D.cyberaxe).toBeGreaterThan(D[k] * 1.5); expect(S.cyberaxe).toBeLessThan(S[k]); expect(CQC.cyberaxe.wind).toBeGreaterThan(CQC[k].wind); }
    expect(S.cyberblade, "ninguno te alcanza si corres").toBeLessThan(4.6);
  });
  it("la postura es continua durante todo el golpe (sin saltos de brazo)", () => {
    for (const k of CQC_KINDS) for (const n of [0, 1]) {
      const P = CQC[k], dt = 1 / 120; let wind = P.wind, since = 99, ant: THREE.Vector3 | null = null, max = 0;
      for (let i = 0; i < 400; i++) { if (wind > 0) { wind -= dt; if (wind <= 0) { wind = 0; since = 0; } } else since += dt; const p = cqcPose(k, { wind, since, n, run: 0 }), tip = p.g.clone().add(new THREE.Vector3(P.filo[1], 0, 0).applyQuaternion(p.q)); if (ant) max = Math.max(max, tip.distanceTo(ant)); ant = tip; }
      expect(max, `${k}: la punta salta ${max.toFixed(3)} m en 8 ms`).toBeLessThan(0.26);
    }
  });
  it("las manos llegan al arma en todas las posturas (< 2 cm) y las dos en las de dos manos", () => {
    const m = buildHumanoid("soldado_base"); humanoidBasePose(m.root, m.rig); const muneca = new THREE.Group(); m.rig.get("mov_antebrazo_der")!.add(muneca);
    for (const k of CQC_KINDS) for (const [wind, since] of [[0, 99], [CQC[k].wind * 0.4, 99], [CONTACTO * 0.5, 99], [0, 0.1], [0, 0.4]]) {
      const r = holdMelee(m.rig, muneca, k, cqcPose(k, { wind, since, n: 0, run: 0 })); expect(r, k).toBeTruthy(); expect(r!.right, `${k} derecha ${wind}/${since}`).toBeLessThan(0.02); if (CQC[k].apoyo !== null) expect(r!.left, `${k} izquierda ${wind}/${since}`).toBeLessThan(0.09);
    }
  });
  it("prepara, silba, toca y se queda clavado; si te apartas durante el amago, falla", () => {
    for (const k of CQC_KINDS) for (const huye of [false, true]) {
      const d = crea(k), yo = new THREE.Vector3(0, 0, CQC[k].reach - 0.2), ev: string[] = []; let golpes = 0, tAire = 0, tToca = 0, quieto = 0;
      d.chase = { target: () => yo, speed: datos.speed[k], range: CQC[k].reach, interval: CQC[k].wind + CQC[k].recover + 0.15, damage: 5, cd: 0, onAttack: () => { golpes++; } };
      d.onSwing = (q) => ev.push(q); let t = 0;
      for (; t < CQC[k].wind + 0.12; t += 1 / 60) { d.update(1 / 60, cam, 800, 450); if (huye && t > CQC[k].wind * 0.3) yo.z += 7.2 / 60; if (!tAire && ev.includes("aire")) tAire = t; if (!tToca && ev.includes("toca")) tToca = t; }
      expect(ev[0], `${k}: no silba`).toBe("aire"); expect(golpes, `${k} ${huye ? "huyendo" : "quieto"}`).toBe(huye ? 0 : 1);
      if (!huye) expect(tToca - tAire).toBeGreaterThan(0.08);
      expect(d.recovering).toBe(true); yo.z = 9; const z0 = d.group.position.z; while (d.recovering && quieto < 200) { d.update(1 / 60, cam, 800, 450); quieto++; }
      expect(Math.abs(d.group.position.z - z0), `${k}: se mueve mientras se recupera`).toBeLessThan(0.12); d.dispose();
    }
  });
  it("la estela solo sale cuando el arma pasa", () => { expect(cqcCorta("cyberaxe", { wind: 0.6, since: 99, n: 0, run: 0 })).toBe(false); expect(cqcCorta("cyberaxe", { wind: 0.05, since: 99, n: 0, run: 0 })).toBe(true); expect(cqcCorta("cyberaxe", { wind: 0, since: 0.5, n: 0, run: 0 })).toBe(false); });
  it("el filo de luz recorre toda la hoja aunque la malla tenga pocos vértices", () => {
    const tri = [0, 0, 0, 1, 0, 0, 0.5, 1, 0], b = bordeAlto(tri, 0, 1, 10); let hueco = 0; const xs = [...new Set([...b].filter((_, i) => i % 3 === 0).map((x) => +x.toFixed(3)))].sort((a, c) => a - c); for (let i = 1; i < xs.length; i++) hueco = Math.max(hueco, xs[i] - xs[i - 1]);
    expect(xs.length).toBe(11); expect(hueco).toBeLessThan(0.11);
  });
});
describe("aturdimiento", () => {
  it("frena de golpe, se suelta y no se puede encadenar", () => {
    const s = new StunState(); expect(s.speed).toBe(1); expect(s.hit(1.1)).toBe(true); s.tick(0.1); expect(s.speed).toBeCloseTo(0.35, 2); expect(s.hit(1.1), "protegido").toBe(false);
    for (let t = 0; t < 1.1; t += 0.05) s.tick(0.05); expect(s.speed).toBe(1); let libre = 0; for (let t = 0; t < 30; t += 0.05) { s.tick(0.05); s.hit(1.1); if (s.speed === 1) libre += 0.05; }
    expect(libre / 30, "la mayor parte del tiempo libre aunque te peguen sin parar").toBeGreaterThan(0.65); expect(STUN_INMUNE).toBeGreaterThan(CQC.cybershock.stun * 2); expect(stunK(0.2, 0)).toBe(0);
  });
});
