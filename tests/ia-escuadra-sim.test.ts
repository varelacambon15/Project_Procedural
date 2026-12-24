// Simulación de la escuadra con enemigos de verdad (Waves + Dummy) en una sala con coberturas: supresión, flanqueo,
// asomarse, retirada del malherido y reacción a granadas. Con SOLO_MEDIR=1 solo imprime (para comparar con otra versión).
import "./cortesdom";
import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { Dummy } from "../src/game/dummies";
import { blockers, setBlockers } from "../src/game/projblock";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Waves, type WaveEvents } from "../src/game/waves";
import { buildHumanoid } from "./glb1612";

const DT = 1 / 30, box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
/** Azar fijo: la misma semilla da la misma pelea. */
function seeded(n: number) { let s = n >>> 0; vi.spyOn(Math, "random").mockImplementation(() => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }); }
interface Threat { id: number; at: THREE.Vector3; r: number; age: number }
function arena(kinds: string[], boxes: THREE.Box3[], seed: number, at: [number, number][]) {
  seeded(seed); setBlockers([...boxes, box(0, -15.5, 32, 4, 1), box(0, 27.5, 32, 4, 1), box(-15.5, 6, 1, 4, 44), box(15.5, 6, 1, 4, 44)]);
  const P = new THREE.Vector3(0, 0, 0), scene = new THREE.Scene(), threats: Threat[] = [];
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {} } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => P, () => {}, ev); (w as unknown as { threats: () => Threat[] }).threats = () => threats;
  const ds = kinds.map((k, i) => { const d = w.spawnAt(k, new THREE.Vector3(at[i][0], 0, at[i][1])); const m = buildHumanoid(HUMANOID_FOR_KIND[k]); humanoidBasePose(m.root, m.rig); for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() }; (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false); d.group.rotation.y = Math.PI; return d; });
  const cam = new THREE.PerspectiveCamera(), I = w as unknown as { orbs: { mesh: THREE.Mesh; v: THREE.Vector3 }[]; strikes: { at: THREE.Vector3 }[] };
  const step = (f?: () => void) => { for (const t of threats) t.age += DT; for (const d of ds) d.update(DT, cam, 800, 600); w.update(DT); f?.(); };
  return { P, w, ds, I, threats, step };
}
const hurtTo = (d: Dummy, left: number) => { const l = d.layers[d.layers.length - 1]; for (const x of d.layers) if (x !== l) x.value = 0; l.value = d.maxHp * left; };
// (volver tras retirarse depende mucho de la semilla —de −1 a +6,6 m—: con 6 bastaba crear una malla de más para que cambiara el resultado)
const MUCHAS = Array.from({ length: 24 }, (_, i) => 1 + i);
const SEEDS = [1, 2, 3, 4, 5, 6], old = blockers(), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, log = (s: string) => console.log("SIM " + s), only = !!process.env.SOLO_MEDIR;
afterAll(() => { setBlockers([...old]); vi.restoreAllMocks(); });

describe("escuadra en combate (simulación)", () => {
  it("te escondes: fijan tu sitio con fuego, otros te rodean y cae una granada si no te mueves", () => {
    const shots: number[] = [], found: number[] = [], nades: number[] = [], ang: number[] = [];
    for (const seed of SEEDS) {
      const { P, ds, I, step } = arena(["cyberrifle", "cyberrifle", "cyberpistol", "cyberelite", "cybershotgun"], [box(0, 1.6, 5, 2.6, 0.8), box(-6, 9, 2, 1.1, 1), box(6, 10, 2, 1.1, 1), box(1, 13, 2.4, 2.4, 1)], seed, [[-5, 14], [5, 15], [-8, 12], [8, 13], [0, 16]]);
      P.set(5, 0, 0); for (let i = 0; i < 90; i++) step(); P.set(0, 0, 0); // (visto a campo abierto; luego, tras el muro)
      const seen = new Set<object>(I.orbs), st0 = I.strikes.length; let blind = 0, t = 0, nade = 0, first = -1, a0 = 9, a1 = -9;
      for (; t < 12; t += DT) step(() => {
        const los = ds.some((d) => d.alive && d.seesPlayer); for (const o of I.orbs) if (!seen.has(o)) { seen.add(o); if (first < 0) blind++; }
        if (I.strikes.length > st0) nade = 1; if (first < 0 && los && t > 0.5) first = t;
        for (const d of ds) if (d.group.position.distanceTo(P) < 14) { const a = Math.atan2(d.group.position.x, d.group.position.z); a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      });
      shots.push(blind); found.push(first < 0 ? 12 : first); nades.push(nade); ang.push(THREE.MathUtils.radToDeg(a1 - a0));
    }
    log(`escondido: ${mean(shots).toFixed(1)} disparos a ciegas antes de encontrarte · te encuentran a los ${mean(found).toFixed(1)} s · granada en ${nades.filter(Boolean).length}/${SEEDS.length} · abanico ${mean(ang).toFixed(0)}°`);
    if (only) return; expect(mean(shots)).toBeGreaterThan(3); expect(mean(ang)).toBeGreaterThan(60);
  }, 60000);

  it("cobertura alta: se asoman, disparan y vuelven a esconderse", () => {
    const fired: number[] = [], hid: number[] = [];
    for (const seed of SEEDS) {
      const { P, ds, I, step } = arena(["cybershotgun", "cyberrifle", "gunner", "cyberrifle"], [box(-5, 10, 1.6, 2.6, 1), box(5, 11, 1.6, 2.6, 1), box(0, 13, 1.6, 2.6, 1)], seed, [[0, 8], [-6, 13], [6, 14], [0, 16]]);
      const seen = new Set<object>(); let n = 0, hide = 0, tot = 0;
      for (let t = 0; t < 14; t += DT) step(() => { for (const o of I.orbs) if (!seen.has(o)) { seen.add(o); const p = o.mesh.position; if (ds.slice(1).some((d) => d.group.position.distanceTo(p) < 2)) n++; } if (t > 4) for (const d of ds.slice(1)) { tot++; if (!d.seesPlayer) hide++; } });
      fired.push(n); hid.push(hide / tot); void P;
    }
    log(`cobertura alta: ${mean(fired).toFixed(1)} disparos en 14 s entre tres soldados · ${(100 * mean(hid)).toFixed(0)} % del tiempo a cubierto`);
    if (only) return; expect(mean(fired)).toBeGreaterThan(40); expect(mean(hid)).toBeGreaterThan(0.35);
  }, 60000);

  it("malherido con compañeros: se retira a cubierto y luego vuelve", () => {
    const dist: number[] = [], cov: number[] = [], back: number[] = [];
    for (const seed of MUCHAS) {
      const { P, ds, step } = arena(["cyberrifle", "cyberpistol", "cyberelite"], [box(-6, 14, 2.4, 2.4, 1), box(6, 15, 2.4, 2.4, 1)], seed, [[0, 9], [-5, 9], [5, 9]]);
      for (let i = 0; i < 45; i++) step(); const v = ds[1], d0 = v.group.position.distanceTo(P); hurtTo(v, 0.25);
      let best = 0, hid = 0; for (let t = 0; t < 4.5; t += DT) step(() => { best = Math.max(best, v.group.position.distanceTo(P) - d0); if (t > 2.5 && !v.seesPlayer) hid++; });
      const dr = v.group.position.distanceTo(P); for (let t = 0; t < 9; t += DT) step(); back.push(dr - v.group.position.distanceTo(P)); dist.push(best); cov.push(hid * DT);
    }
    log(`malherido: se aleja ${mean(dist).toFixed(1)} m · ${mean(cov).toFixed(1)} s de 2 fuera de tu vista · luego se acerca ${mean(back).toFixed(1)} m`);
    if (only) return; expect(mean(dist)).toBeGreaterThan(2.5); expect(mean(back)).toBeGreaterThan(0.5);
  }, 60000);

  it("granada a los pies: los que la ven salen del radio; el escudo aguanta", () => {
    const inside: number[] = [];
    for (const seed of SEEDS) {
      const { ds, step, threats } = arena(["cyberrifle", "cyberpistol", "cyberelite", "cybershotgun"], [box(-6, 9, 2, 1.1, 1)], seed, [[-1.5, 10], [1.5, 10], [0, 12], [0, 8.5]]);
      for (let i = 0; i < 20; i++) step(); const c = ds.reduce((a, d) => a.add(d.group.position), new THREE.Vector3()).multiplyScalar(1 / ds.length);
      threats.push({ id: 1, at: c, r: 4, age: 0 }); for (let t = 0; t < 1.6; t += DT) step();
      inside.push(ds.filter((d) => d.group.position.distanceTo(c) < 4).length);
    }
    log(`granada: ${mean(inside).toFixed(1)} de 4 dentro del radio al estallar (1,6 s)`);
    if (only) return; expect(mean(inside)).toBeLessThan(2.5);
  }, 60000);

  it("nadie sale de la sala ni acaba dentro de una cobertura en peleas de 25 s", () => {
    let bad = 0; for (const seed of SEEDS) {
      const bx = [box(-5, 8, 2, 1.1, 1), box(5, 9, 1.4, 2.6, 1.4), box(0, 12, 3, 1.1, 1)], { P, ds, step, threats } = arena(["cyberrifle", "cyberpistol", "cyberelite", "cybershotgun", "medic", "sniper"], bx, seed, [[-4, 14], [4, 14], [0, 17], [-8, 15], [8, 18], [0, 22]]);
      for (let t = 0; t < 25; t += DT) step(() => { P.x = 4 * Math.sin(t * 0.7); if (Math.abs(t - 8) < DT) hurtTo(ds[1], 0.2); if (Math.abs(t - 12) < DT) threats.push({ id: 2, at: ds[0].group.position.clone(), r: 4, age: 0 }); if (t > 14) threats.length = 0;
        for (const d of ds) { const p = d.group.position; if (Math.abs(p.x) > 15.1 || p.z < -15.1 || p.z > 27.1 || !Number.isFinite(p.x + p.z)) bad++; for (const b of bx) if (p.x > b.min.x + 0.05 && p.x < b.max.x - 0.05 && p.z > b.min.z + 0.05 && p.z < b.max.z - 0.05) bad++; } });
    }
    log(`fuera de sitio: ${bad} fotogramas`); expect(bad).toBe(0);
  }, 60000);
});
