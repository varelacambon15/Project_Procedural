import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { segmentBlocked, segmentHitsPlayer, setBlockers } from "../src/game/projblock";

/** Caja de 2 × 3 × 2 m centrada en (0, 1.5, 0): de (1, 3, 1) a (−1, 0, −1). */
const box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 3, 1));

describe("segmentBlocked (proyectiles contra la geometría del nivel)", () => {
  it("atraviesa una caja de lado a lado: bloquea y devuelve la entrada", () => {
    const hit = segmentBlocked(new THREE.Vector3(-4, 1.5, 0), new THREE.Vector3(4, 1.5, 0), [box]);
    expect(hit).not.toBeNull();
    expect(hit!.x).toBeCloseTo(-1, 5); // (la cara por la que entra)
    expect(hit!.y).toBeCloseTo(1.5, 5);
    expect(hit!.z).toBeCloseTo(0, 5);
  });

  it("pasa por encima de la caja: no bloquea", () => {
    expect(segmentBlocked(new THREE.Vector3(-4, 4, 0), new THREE.Vector3(4, 4, 0), [box])).toBeNull();
  });

  it("pasa por al lado (sin tocar): no bloquea", () => {
    expect(segmentBlocked(new THREE.Vector3(-4, 1.5, 3), new THREE.Vector3(4, 1.5, 3), [box])).toBeNull();
  });

  it("segmento que empieza dentro de la caja: bloquea en el origen", () => {
    const hit = segmentBlocked(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(4, 1.5, 0), [box]);
    expect(hit).not.toBeNull();
    expect(hit!.x).toBeCloseTo(0, 5);
  });

  it("un segmento corto que acaba antes de la caja no la toca", () => {
    expect(segmentBlocked(new THREE.Vector3(-4, 1.5, 0), new THREE.Vector3(-2, 1.5, 0), [box])).toBeNull();
  });

  it("sin cajas no bloquea nada (campo de tiro sin obstáculos)", () => {
    expect(segmentBlocked(new THREE.Vector3(-4, 1.5, 0), new THREE.Vector3(4, 1.5, 0), [])).toBeNull();
  });

  it("usa las cajas registradas con setBlockers y devuelve la primera de varias", () => {
    const near = new THREE.Box3(new THREE.Vector3(-3, 0, -0.5), new THREE.Vector3(-2, 3, 0.5));
    setBlockers([box, near]);
    const hit = segmentBlocked(new THREE.Vector3(-6, 1.5, 0), new THREE.Vector3(6, 1.5, 0));
    expect(hit).not.toBeNull();
    expect(hit!.x).toBeCloseTo(-3, 5); // (la más cercana al origen del segmento)
    setBlockers([]);
  });
});

describe("segmentHitsPlayer (el proyectil barre su tramo del fotograma)", () => {
  /** Jugador en el origen con los ojos a 1,3 m (cuerpo de 0,1 a 1,9 m y 0,55 m de medio ancho). */
  const eye = new THREE.Vector3(0, 1.3, 0);

  it("bala rápida (110 m/s) que cruza al jugador entre dos fotogramas: impacta", () => {
    // 110 m/s a 60 fps son 1,83 m por paso: empieza delante y acaba detrás sin parar nunca dentro del cuerpo
    const t = segmentHitsPlayer(new THREE.Vector3(0, 1.3, -1.5), new THREE.Vector3(0, 1.3, 0.33), eye);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThan(0);
    expect(t!).toBeLessThan(1);
  });

  it("el punto final queda fuera pero el tramo pasa por dentro (el fallo que se corrige)", () => {
    const a = new THREE.Vector3(0, 1.3, 2), b = new THREE.Vector3(0, 1.3, -0.94); // (|z| = 0,94 > 0,55 en ambos extremos)
    expect(Math.abs(a.z) < 0.55 || Math.abs(b.z) < 0.55).toBe(false);
    expect(segmentHitsPlayer(a, b, eye)).not.toBeNull();
  });

  it("pasa al lado (0,9 m): no impacta", () => {
    expect(segmentHitsPlayer(new THREE.Vector3(0.9, 1.3, -3), new THREE.Vector3(0.9, 1.3, 3), eye)).toBeNull();
  });

  it("pasa por encima de la cabeza o por debajo de los pies: no impacta", () => {
    expect(segmentHitsPlayer(new THREE.Vector3(0, 2.05, -3), new THREE.Vector3(0, 2.05, 3), eye)).toBeNull();
    expect(segmentHitsPlayer(new THREE.Vector3(0, 0.02, -3), new THREE.Vector3(0, 0.02, 3), eye)).toBeNull();
  });

  it("un tramo corto que se queda antes del jugador no lo toca", () => {
    expect(segmentHitsPlayer(new THREE.Vector3(0, 1.3, -4), new THREE.Vector3(0, 1.3, -1), eye)).toBeNull();
  });

  it("si el origen ya está dentro, la entrada es el origen (t = 0)", () => {
    expect(segmentHitsPlayer(new THREE.Vector3(0.2, 1.3, 0.2), new THREE.Vector3(3, 1.3, 0.2), eye)).toBe(0);
  });

  it("un tramo diagonal que roza el cuerpo impacta antes de salir", () => {
    const t = segmentHitsPlayer(new THREE.Vector3(-1.5, 0.6, -1.5), new THREE.Vector3(1.5, 2, 1.5), eye);
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThan(0);
    expect(t!).toBeLessThan(1);
  });
});
