// Las hojas de las puertas de los niveles a mano: cerradas tapan el vano y, abiertas del todo, lo dejan libre. Falló en la 0.30.1: en
// las de muro de x fija cada hoja corría hacia la otra, se cruzaban y la puerta parecía cerrada aunque ya no chocase.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { NIVELES } from "../src/data/niveles";
import { hojasDe, recorre, unePuerta } from "../src/game/lugar/piezas";
import { partsByRole } from "../src/game/props/shapes";

const casos = [...NIVELES.flatMap((n) => n.puertas.filter((d) => d.tipo !== "panel").map((d) => [`${n.id} ${d.id}`, d] as const)),
  ...(["x", "z"] as const).flatMap((eje) => (["doble", "cristal", "ascensor", "carga"] as const).map((tipo) => [`${tipo} en ${eje}`, { x: 5, y: 1, z: 7, ancho: 3, alto: 2.6, eje, tipo }] as const))];
describe("puertas de los niveles a mano", () => {
  it.each(casos)("%s: abre de verdad", (_, d) => {
    // Lo mismo que hace el juego: cada hoja lleva escrito su recorrido y se pinta mezclándolo según lo abierta que esté (0…1)
    const tramo = (k: number) => hojasDe(d).map(({ partes, M, va }) => {
      const g = unePuerta([...partsByRole(partes, () => 1, false).values()].map((q) => recorre(q.applyMatrix4(M), va))), p = g.attributes.position, m = g.morphAttributes.position[0], b = new THREE.Box3(), v = new THREE.Vector3(), w = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); w.fromBufferAttribute(m, i); b.expandByPoint(g.morphTargetsRelative ? v.addScaledVector(w, k) : v.lerp(w, k)); }
      return d.eje === "x" ? [b.min.x - d.x, b.max.x - d.x] : [b.min.z - d.z, b.max.z - d.z];
    }).sort((a, b) => a[0] - b[0]);
    const [a, b] = tramo(0), [p, q] = tramo(1), w = d.ancho / 2;
    expect(a[0]).toBeCloseTo(-w, 1); expect(a[1]).toBeCloseTo(0, 1); expect(b[0]).toBeCloseTo(0, 1); expect(b[1]).toBeCloseTo(w, 1); // cerrada: de jamba a jamba
    expect(p[1]).toBeLessThan(-w + 0.1); expect(q[0]).toBeGreaterThan(w - 0.1); // abierta: el vano, libre
  });
});
