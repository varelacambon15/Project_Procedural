// Deslizamiento de los pies: cuánto se mueve por el suelo, en cada paso, el punto de la bota que está apoyado.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { buildHumanoid } from "./glb1612";
import data from "../src/data/waves.json";

const cam = new THREE.PerspectiveCamera(), L = 0.55, AN = 0.11;
export function walk(key: string, speed: number, dir: number, sec = 5) {
  const m = buildHumanoid(HUMANOID_FOR_KIND[key]); humanoidBasePose(m.root, m.rig);
  m.root.updateMatrixWorld(true); for (const n of ["izq", "der"]) { const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!; if (sh.parent !== th) th.attach(sh); } // (como `wrap`)
  // (la bota separada de la tibia, como hace `splitFeet` con el GLB)
  const feet = process.env.SIN_PIE ? [] : ["izq", "der"].map((n) => { const f = new THREE.Group(); f.name = "pie_" + n; f.position.y = -(L - AN); const sh = m.rig.get("mov_espinilla_" + n)!; sh.add(f); sh.userData.shin = L; m.rig.set("pie_" + n, f); return f; });
  for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
  Dummy.weaponProvider = null; const d = new Dummy({ ...KINDS[key] }, `p-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  // Objetivo que se aleja a su paso: así anda sin parar; `dir` = rumbo respecto a donde mira (0 al frente, π/2 de lado, π de espaldas)
  const foe = new THREE.Vector3(0, 0, 30); d.needsLos = false; d.seesPlayer = true; d.chase = { target: () => foe, speed, range: dir ? 50 : 0.1, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  (d as unknown as { strafeDir: number; dodge: unknown }).strafeDir = 0;
  const sc = KINDS[key].scale ?? 1, pts = ["izq", "der"].map((n, i) => [0.1, 0, -0.1].map((x) => ({ o: feet[i] ?? m.rig.get("mov_espinilla_" + n)!, p: new THREE.Vector3(x, feet[i] ? -AN : -L, 0) })));
  const at = () => { d.group.updateMatrixWorld(true); return pts.map((f) => f.map((q) => q.p.clone().applyMatrix4(q.o.matrixWorld))); };
  const log: { p: THREE.Vector3[][] }[] = [], n = Math.round(sec * 60);
  for (let i = 0; i < n; i++) {
    // (de lado o de espaldas lo mueve la orden de la escuadra, como en el juego, mientras te sigue encarando)
    if (dir) { const q = d.group.position; d.squadGoal = new THREE.Vector3(q.x + Math.sin(dir) * 8, 0, q.z + Math.cos(dir) * 8); foe.set(q.x, 0, q.z + 12); }
    d.update(1 / 60, cam, 800, 600); if (i > 40) log.push({ p: at() });
  }
  // Apoyado = el punto más bajo, y a menos de 1 cm del punto más bajo de toda la marcha (corriendo hay fase de vuelo)
  let low = 9, slip = 0, foot = -1, acc = 0; const per: number[] = []; for (const f of log) for (const q of f.p.flat()) low = Math.min(low, q.y);
  for (let i = 0; i + 1 < log.length; i++) {
    let bf = -1, bp = 0, by = low + 0.01; log[i].p.forEach((f, a) => f.forEach((q, b) => { if (q.y < by - 1e-4) { by = q.y; bf = a; bp = b; } })); if (bf < 0) continue;
    const A = log[i].p[bf][bp], B = log[i + 1].p[bf][bp]; if (B.y > low + 0.012) continue; // (ese punto ya se está levantando)
    const s = Math.hypot(B.x - A.x, B.z - A.z); if (bf !== foot) { if (foot >= 0) per.push(acc); acc = 0; foot = bf; } acc += s; slip += s;
  }
  const at0 = log[0].p[0][1], at1 = log.at(-1)!.p[0][1], len = Math.max(0.1, Math.hypot(at1.x - at0.x, at1.z - at0.z)); return { cm: (per.length ? per.reduce((a, b) => a + b, 0) / per.length : slip) * 100, m: (slip / len) * 100, len, steps: per.length, low: low * 100, sc, d };
}
const CASES: [string, number, number, string][] = [["basic", 1.2, 0, "andar"], ["basic", 2.4, 0, "paso vivo"], ["basic", 4.5, 0, "correr"], ["cyberrifle", 2, Math.PI / 2, "de lado"], ["cyberrifle", 1.8, Math.PI, "de espaldas"], ["large", 1.6, 0, "grande"], ["small", 3.6, 0, "pequeño"], ["boss", 2, 0, "jefe"]];

describe("pisada de los humanoides", () => {
  it("el pie apoyado no resbala: menos de 2 cm por paso (antes, ver tabla)", () => {
    const rows = CASES.map(([k, v, a, t]) => ({ t, k, v, ...walk(k, v, a) }));
    console.log(rows.map((r) => `${r.t} (${r.k}, ${r.v} m/s): ${r.cm.toFixed(1)} cm por paso, ${r.m.toFixed(0)} cm por metro, ${r.len.toFixed(1)} m, ${r.steps} pasos, punto más bajo ${r.low.toFixed(1)} cm`).join("\n"));
    if (process.env.SIN_PIE) return;
    for (const r of rows) { expect(r.cm, r.t).toBeLessThan(2); expect(r.low, r.t).toBeGreaterThan(-2.5); expect(r.steps, r.t).toBeGreaterThan(4); }
  });
  it("los grandes caen de espaldas con mucho castigo de frente, se levantan y no se encadenan", async () => {
    if (process.env.SIN_PIE) return;
    const { KNOCKDOWN } = await import("../src/game/enemyai"), T = KNOCKDOWN.fall + KNOCKDOWN.lie + KNOCKDOWN.rise;
    for (const key of ["large", "sturdy", "guardian", "basic", "boss"]) {
      const { d } = walk(key, 0.5, 0, 1), big = /large|sturdy|guardian/.test(key), hit = () => { const f = new THREE.Vector3(0, 0, -1).applyQuaternion(d.group.quaternion); for (let i = 0; i < 4; i++) d.react("body", d.center, f, d.maxHp * 0.1, false, false); };
      hit(); let low = 9, t = 0; const head = () => { d.group.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition((d as unknown as { model: EnemyModel }).model.rig.get("mov_cabeza")!.matrixWorld); }, h0 = head().y;
      expect(d.knockedDown, key).toBe(big); if (!big) continue;
      for (; t < T + 0.05; t += 1 / 60) { d.update(1 / 60, cam, 800, 600); const h = head(); low = Math.min(low, h.y); expect(h.y, key).toBeGreaterThan(0); if (Math.abs(t - 0.8) < 0.01) { const back = h.sub(d.group.position).applyQuaternion(d.group.quaternion.clone().invert()); expect(back.z, `${key}: cae hacia atrás`).toBeLessThan(-1); } }
      expect(low / h0, `${key}: tendido`).toBeLessThan(0.4); expect(d.knockedDown, key).toBe(false); for (let i = 0; i < 40; i++) d.update(1 / 60, cam, 800, 600); expect(head().y / h0, `${key}: de pie`).toBeGreaterThan(0.93); hit(); expect(d.knockedDown, `${key}: sin encadenar`).toBe(false);
    }
  });
  it("la recarga cabe en la pausa entre andanadas de cada tipo: no cambia la cadencia", async () => {
    if (process.env.SIN_PIE) return;
    const { enemyReload } = await import("../src/game/enemyai");
    for (const [k, r] of Object.entries(data.ranged as Record<string, { interval: number }>)) if (KINDS[k]?.gun) { const wait = KINDS[k].gun === "sniper" ? 1.5 : r.interval * 0.17; expect(wait + enemyReload(r.interval), k).toBeLessThan(r.interval); expect(enemyReload(r.interval), k).toBeGreaterThan(0.7); }
  });
});
