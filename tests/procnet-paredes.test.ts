// ProcNet (campaña de nivel fijo): «los enemigos se marchan atravesando paredes» (nota del usuario, 15/12).
// Causa reproducida aquí: Dummy.update solo llamaba a unstick() con el retroceso a cero (la línea exigía
// knock.lengthSq() < 1e-4), pero cada bala que encaja añade retroceso (react, dummies.ts:250) y a ese ritmo
// nunca llegaba a agotarse (decae exp(-9·dt), dummies.ts:1501): mientras le disparabas, la persecución —que es
// avance directo sin física, dummies.ts:1537— cruzaba los muros de 1 m de la incursión (raid.ts) sin que nadie
// proyectara al enemigo fuera. Los tests usan la proyección real (projblock.unstickPoint, extraída tal cual de
// Dummy.unstick) y las fórmulas del bucle de tiroteo.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { unstickPoint } from "../src/game/projblock";

const R = 0.32; // círculo del enemigo: 0.32 × scale (Dummy.unstick, scale 1)
const TOP = 1.5; // tronco tenido en cuenta: 1.5 × scale
/** Muro como los de la incursión: 1 m de grueso (box(l, h, 1, …) en raid.ts) y de suelo a techo. */
const WALL = new THREE.Box3(new THREE.Vector3(0, 0, -3), new THREE.Vector3(1, 4, 3));

/** ¿El círculo del enemigo (en p) solapa la caja, con el mismo filtro vertical que usa unstickPoint? */
const overlaps = (p: THREE.Vector3, b: THREE.Box3) =>
  b.max.y > p.y + 0.6 && b.min.y < p.y + TOP && p.x > b.min.x - R && p.x < b.max.x + R && p.z > b.min.z - R && p.z < b.max.z + R;

describe("unstickPoint (proyección real extraída de Dummy.unstick)", () => {
  it("dentro del muro: sale por la cara más cercana y deja de solaparlo", () => {
    const p = new THREE.Vector3(0.4, 0, 0); // algo más cerca de la cara -x
    expect(unstickPoint(p, R, TOP, [WALL])).toBe(true);
    expect(p.x).toBeCloseTo(-R - 1e-3, 4);
    expect(overlaps(p, WALL)).toBe(false);
  });

  it("no toca el muro: no mueve nada", () => {
    const p = new THREE.Vector3(-2.5, 0, 0);
    expect(unstickPoint(p, R, TOP, [WALL])).toBe(false);
    expect(p.x).toBeCloseTo(-2.5, 9);
  });

  it("suelo, escalón o plataforma por debajo de la rodilla: no cuenta como muro", () => {
    const step = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 0.55, 1)); // top 0.55 ≤ p.y+0.6
    const p = new THREE.Vector3(0, 0, 0); // de pie encima
    expect(unstickPoint(p, R, TOP, [step])).toBe(false);
  });

  it("viga o techo por encima de la cabeza: no cuenta como muro", () => {
    const beam = new THREE.Box3(new THREE.Vector3(-1, 1.6, -1), new THREE.Vector3(1, 2.4, 1)); // min.y ≥ p.y+top
    const p = new THREE.Vector3(0, 0, 0);
    expect(unstickPoint(p, R, TOP, [beam])).toBe(false);
  });

  it("dentro de la esquina de dos muros: las dos pasadas sacan de ambos", () => {
    const a = new THREE.Box3(new THREE.Vector3(0, 0, -3), new THREE.Vector3(1, 4, 0));
    const b = new THREE.Box3(new THREE.Vector3(0.5, 0, 0), new THREE.Vector3(3.5, 4, 1));
    const p = new THREE.Vector3(0.7, 0, 0.2); // solapa los dos a la vez
    expect(unstickPoint(p, R, TOP, [a, b])).toBe(true);
    expect(overlaps(p, a)).toBe(false);
    expect(overlaps(p, b)).toBe(false);
  });
});

/**
 * Tiroteo contra un enemigo cuerpo a cuerpo detrás de un muro, con las fórmulas de Dummy.update:
 * impulso de react (dummies.ts:250, masa 1, impacto normal), avance y decaimiento del knock (1501),
 * persecución directa (1537, rango 0 = el peor caso) y el unstick con su puerta (1608).
 * `oldGate` reproduce la condición retirada (unstick solo con knock ≈ 0).
 */
function firefight(oldGate: boolean, seconds = 5) {
  const dt = 1 / 60, speed = 4, shotEvery = 0.12, dmg = 40; // fusil: ~8 disparos/s, 40 de daño
  const p = new THREE.Vector3(-2.5, 0, 0), knock = new THREE.Vector3();
  const player = new THREE.Vector3(6.5, 0, 0); // al otro lado del muro
  let shotT = 0, everInsideAfterUnstick = false;
  for (let f = 0; f < Math.round(seconds / dt); f++) {
    shotT -= dt;
    if (shotT <= 0) {
      shotT = shotEvery; // la bala empuja al enemigo en su dirección (jugador → enemigo)
      knock.add(p.clone().sub(player).setY(0).normalize().multiplyScalar(Math.min(1, dmg / 60) * 0.8));
    }
    if (knock.lengthSq() > 1e-4) { p.addScaledVector(knock, dt); knock.multiplyScalar(Math.exp(-9 * dt)); }
    const to = player.clone().sub(p); to.y = 0;
    p.addScaledVector(to.normalize(), Math.min(to.length(), speed * dt));
    const gate = oldGate ? knock.lengthSq() < 1e-4 : true;
    if (gate) unstickPoint(p, R, TOP, [WALL]);
    if (gate && overlaps(p, WALL)) everInsideAfterUnstick = true;
  }
  return { p, crossed: p.x > WALL.max.x + R, everInsideAfterUnstick };
}

describe("tiroteo en ProcNet (reproducción del atravesar paredes)", () => {
  it("con la puerta antigua (knock a cero) el enemigo cruza el muro mientras le disparas", () => {
    const r = firefight(true);
    expect(r.crossed).toBe(true); // (así de injugable estaba: nadie proyectaba mientras recibía balas)
    expect(r.p.x).toBeGreaterThan(WALL.max.x);
  });

  it("con la puerta actual (sin condición de knock) el muro lo retiene aunque no pare de recibir balas", () => {
    const r = firefight(false);
    expect(r.crossed).toBe(false);
    expect(r.everInsideAfterUnstick).toBe(false);
    expect(r.p.x).toBeLessThan(WALL.min.x);
  });

  it("Dummy.update llama a unstick sin la condición de knock (línea real de dummies.ts)", () => {
    const src = readFileSync(new URL("../src/game/dummies.ts", import.meta.url), "utf8");
    const calls = src.split(/\r?\n/).filter((l) => l.includes("this.unstick();"));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatch(/this\.alive\s*&&\s*!this\.path\s*\)/);
    expect(calls[0]).not.toMatch(/knock/);
  });
});
