// Los enemigos con arma de fuego (gunpose.ts): las dos manos sobre el arma, el cañón hacia el blanco y los disparos
// saliendo de la boca. Con los GLB reales, sus proporciones por tipo y las armas del generador que llevan en el juego.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Dummy, enemyWeapon, KINDS, randomLook } from "../src/game/dummies";
import { PALM } from "../src/game/gunpose";
import { Waves } from "../src/game/waves";
import { buildHumanoid } from "./glb1612";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler, type AssembledWeapon } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";
vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));
const real = globalThis.fetch;
globalThis.fetch = (async (i: RequestInfo | URL, o?: RequestInit) => { const u = String(i); return /^https?:/.test(u) ? real(i, o) : new Response(await readFile(resolve(__dirname, "../assets", u.replace(/^\.?\//, ""))), { status: 200 }); }) as typeof fetch;
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

const ARMED = Object.keys(HUMANOID_FOR_KIND).filter((k) => KINDS[k].gun), LONG = ["basic", "large", "sturdy", "elite", "commander"];
const guns = new Map<string, AssembledWeapon>();
beforeAll(async () => {
  const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest), asm = new WeaponAssembler(gen, "./weapons/");
  await Promise.all([...ARMED, ...LONG].map(async (k) => { let h = 7; for (const c of `${k}-1612`) h = (h * 31 + c.charCodeAt(0)) >>> 0; const s = gen.generate(h, enemyWeapon(k)!, "comun"); s.tweaks.light = null; s.tweaks.device = null; guns.set(k, await asm.assemble(s)); }));
}, 60000);
const cam = new THREE.PerspectiveCamera();
function soldier(key: string, foe: THREE.Vector3) {
  const g = guns.get(key)!, m = buildHumanoid(HUMANOID_FOR_KIND[key]); humanoidBasePose(m.root, m.rig); for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  Dummy.weaponProvider = null; const d = new Dummy({ ...KINDS[key] }, `a-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  const i = d as unknown as { useModel(m: EnemyModel, l: boolean): void; setWeapon(...a: unknown[]): void; model: EnemyModel }; i.useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  i.setWeapon(g.group.clone(true), g.handles.grip.clone(), { muzzle: g.muzzle, support: g.handles.support, short: enemyWeapon(key) === "pistol" });
  d.needsLos = false; d.seesPlayer = true; d.chase = { target: () => foe, speed: 0, range: 40, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  const run = (n: number) => { for (let k = 0; k < n; k++) d.update(1 / 60, cam, 800, 600); d.group.updateMatrixWorld(true); }; return { d, run, rig: i.model.rig };
}
const palm = (rig: Map<string, THREE.Object3D>, s: "der" | "izq") => PALM[s].clone().applyMatrix4(rig.get("mov_antebrazo_" + s)!.matrixWorld);
/** Distancia de un punto al eje del arma entre la empuñadura y la boca. */
const toGun = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => new THREE.Line3(a, b).closestPointToPoint(p, true, new THREE.Vector3()).distanceTo(p);

describe("armas en manos de los enemigos", () => {
  it("al apuntar: mano derecha en la empuñadura, izquierda en el arma y cañón hacia el blanco", () => {
    const bad: string[] = [], rows: string[] = [];
    for (const key of ARMED) { let r = 0, l = 0, an = 0, sl = 0;
      for (const foe of [new THREE.Vector3(0, 0, 8), new THREE.Vector3(6, 0, 7), new THREE.Vector3(-4, 3, 6), new THREE.Vector3(3, -1.5, 14)]) {
        const { d, run, rig } = soldier(key, foe); run(90); const wrist = (d as unknown as { gunWrist: THREE.Object3D }).gunWrist, grip = wrist.getWorldPosition(new THREE.Vector3()), mz = new THREE.Vector3(), bd = new THREE.Vector3(); expect(d.muzzlePos(mz)).toBe(true); d.barrelDir(bd);
        const sc = KINDS[key].scale ?? 1; r = Math.max(r, palm(rig, "der").distanceTo(grip)); l = Math.max(l, toGun(palm(rig, "izq"), grip, mz) / sc); sl = Math.max(sl, d.grip!.slide);
        an = Math.max(an, THREE.MathUtils.radToDeg(bd.angleTo(foe.clone().setY(foe.y + 1.4).sub(mz))));
      }
      rows.push(`${key}: derecha ${(r * 100).toFixed(1)} cm, izquierda ${(l * 100).toFixed(1)} cm del eje (retrasada ${(sl * 100).toFixed(0)} cm), cañón ${an.toFixed(1)}°`);
      if (r > 0.01 || l > 0.14 || an > 1) bad.push(rows.at(-1)!);
    }
    console.log(rows.join("\n")); expect(bad).toEqual([]);
  });
  it("sin blanco a tiro lleva el arma baja con las dos manos; los de cuerpo a cuerpo con arma larga, también", () => {
    for (const key of [...ARMED, ...LONG]) { const { d, run } = soldier(key, new THREE.Vector3(0, 0, 60)); run(120); const bd = new THREE.Vector3(); expect(d.barrelDir(bd), key).toBe(true); expect(bd.y, key).toBeLessThan(-0.2); expect(Math.max(d.grip!.right, d.grip!.left), key).toBeLessThan(0.01); }
  });
  it("la bala y el fogonazo salen de la boca del arma (antes, del pecho)", () => {
    const foe = new THREE.Vector3(2, 0, 9), scene = new THREE.Scene(), shots: THREE.Vector3[] = [];
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => foe, () => {}, { onEnemyShot: (_: unknown, at: THREE.Vector3) => shots.push(at.clone()) } as never) as unknown as { gunShot(d: Dummy, s: number, dmg: number, g: unknown): void };
    return import("../src/game/gunmen").then(({ GUNMAN }) => { for (const key of Object.keys(GUNMAN)) { const { d, run } = soldier(key, foe); run(90); const mz = new THREE.Vector3(); d.muzzlePos(mz); shots.length = 0; w.gunShot(d, 20, 1, GUNMAN[key as keyof typeof GUNMAN]); expect(shots[0].distanceTo(mz), key).toBeLessThan(0.06); expect(d.center.distanceTo(mz), key).toBeGreaterThan(0.4); } });
  });
});
