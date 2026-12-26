// Rendimiento (menor, mismo patrón que 37c82605/d265b509 en etiquetas y números de daño): el bloque de
// manchas de Gore.update recomponía la matriz con dos `new THREE.Vector3` por mancha viva y por fotograma
// (tope 320 en PC, cada frame mientras la mancha dura ~20 s). El arreglo reutiliza los temporales de módulo
// que gore.ts ya declara (línea 31: _m, _q, _v, _c; _v como escala, igual que hace `run`) más un temporal de
// posición _p. Las aserciones del patrón son de fuente acotada por bloques (estilo hud-tension: gore.ts aún usa
// `new THREE.Vector3` legítimamente al CREAR cubitos y chunks, y en el setup; el goteo de muñones ya no asigna:
// getWorldPosition sobre _p y velocidad en _v, que bit() clona al guardar) y se añade una guarda
// conductual: la matriz instanciada de la mancha se compone igual (posición sobre el suelo, escala X/Z con la
// misma s, escala Y exactamente 1, rotación en múltiplos de 0,2 rad).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { fileURLToPath } from "node:url";
import { Gore } from "../src/game/gore";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = readFileSync(join(ROOT, "src/game/gore.ts"), "utf8");

// El bloque de manchas dentro de update (del comentario a la llave de cierre a 4 espacios).
const stains = src.match(/\/\/ Manchas: duran ~20 s y se encogen al final\r?\n    \{[\s\S]*?\r?\n    \}/);

describe("Gore.update: manchas sin asignar por fotograma", () => {
  it("el bloque de manchas no compone con new Vector3 (temporales de módulo, patrón de 37c82605)", () => {
    expect(stains).not.toBeNull();
    if (!stains) return;
    expect(stains[0]).not.toContain("new THREE.Vector3"); // antes: posición y escala nuevas por mancha y frame
    expect(stains[0]).toContain("_m.compose(_p.set(s.x, s.y, s.z), _q, _v.set(s.s * k, 1, s.s * k))");
  });

  it("el goteo de muñones no asigna por cubito (getWorldPosition sobre _p, velocidad en _v; bit clona p y v)", () => {
    const drip = src.match(/\/\/ Muñones: emiten antes de mover\r?\n    for \([\s\S]*?\r?\n    \}/);
    expect(drip).not.toBeNull();
    if (!drip) return;
    expect(drip[0]).not.toMatch(/getWorldPosition\(\w+\.clone\(\)\)/); // antes: _v.clone() por muñón y fotograma
    expect(drip[0]).not.toContain("new THREE.Vector3"); // antes: velocidad nueva por cubito emitido
    expect(drip[0]).toContain("getWorldPosition(_p)"); // el temporal de posición de d14f6545
    expect(drip[0]).toContain("_v.set("); // velocidad sobre el temporal; bit() la clona al guardar (gore.ts:66)
  });

  it("conductual: la mancha se compone igual (suelo, escala y rotación)", () => {
    const g = new Gore(); g.attach(new THREE.Scene());
    g.bit(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 0xffffff, { life: 2, floor: 0, stain: true });
    for (let i = 0; i < 40; i++) g.update(1 / 60); // cae, aterriza (~0,44 s) y deja la mancha
    const mesh = (g as unknown as { stainMesh: THREE.InstancedMesh }).stainMesh;
    expect(g.counts.stains).toBe(1);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    expect(p.y).toBeGreaterThan(0.003); // y + 0,004..0,006 sobre el suelo (floor 0)
    expect(p.y).toBeLessThan(0.007);
    expect(s.x).toBeGreaterThanOrEqual(0.03); // s = 0,03..0,08, con k ya a 1 (t < 17 s)
    expect(s.x).toBeLessThanOrEqual(0.08);
    expect(s.y).toBe(1); // la escala Y de la mancha es exactamente 1
    expect(s.z).toBe(s.x); // misma s en X y Z (mancha plana en el suelo)
    const e = new THREE.Euler().setFromQuaternion(q);
    expect(Math.abs(e.y)).toBeLessThanOrEqual(0.6 + 1e-6); // rotación: múltiplos de 0,2 rad (máx. 0,6); +1e-6 por el redondeo float32 de instanceMatrix (getMatrixAt) en el viaje quaternion→Euler, 5 órdenes bajo cualquier rotación errónea
    expect(e.x).toBeCloseTo(0, 10);
    expect(e.z).toBeCloseTo(0, 10);
  });
});