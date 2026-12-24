import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { DISCO_ALTO, DiscoCorte } from "../src/game/discocorte";
import { setBlockers } from "../src/game/projblock";
import { SUPERS } from "../src/game/supers";
import type { Kit } from "../src/game/superplus";

const caja = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
/** Enemigo de mentira a `z` metros por delante (el disco va hacia −Z). */
const foe = (x: number, z: number, vida = 1000, boss = false) => ({ alive: true, vida, golpes: 0, kind: { boss }, center: new THREE.Vector3(x, 1, -z), push() { /* no se mueve */ } });
function mundo(foes: ReturnType<typeof foe>[] = [], cajas: THREE.Box3[] = []) {
  setBlockers(cajas); const nada = new Proxy({}, { get: () => () => undefined }), partidos: unknown[] = [], cortes: number[] = [], booms: THREE.Vector3[] = [], scene = new THREE.Scene();
  const k = { scene, power: () => 1, dur: () => 12, fx: () => nada, alive: () => foes.filter((f) => f.alive), pie: (o: THREE.Vector3) => new THREE.Vector3(o.x, 0, o.z), blast: (o: THREE.Vector3) => { booms.push(o.clone()); }, punch() {}, slowmo() {},
    hooks: { onHit(d: ReturnType<typeof foe>, _p: unknown, n: number) { d.golpes++; if ((d.vida -= n) <= 0) d.alive = false; }, slice(d: unknown) { partidos.push(d); }, sierra(at: THREE.Vector3) { cortes.push(at.z); }, shake() {}, sound() {} } } as unknown as Kit;
  const ojo = new THREE.Vector3(0, 1.62, 0), d = new DiscoCorte(k), lanza = (dir = new THREE.Vector3(0, 0, -1)) => { for (let i = 1; i <= 30; i++) d.forma(i / 30, 1 / 60, ojo, dir); d.lanza(ojo, dir); };
  return { d, scene, partidos, cortes, booms, lanza, vuela: (s: number) => { for (let i = 0; i < s * 60 && !d.fin; i++) d.vuelo(1 / 60); } };
}
afterEach(() => setBlockers([]));

describe("disco cortante", () => {
  it("se forma por encima de la cabeza y crece hasta su tamaño", () => {
    const m = mundo(); m.lanza(); expect(m.d.pos.y).toBeGreaterThan(2.6); expect(m.scene.children[0].scale.x).toBeCloseTo(SUPERS.disc.radius!, 3);
  });
  it("atraviesa a todos los que pilla sin frenarse y parte a los que mata", () => {
    const f = [foe(0, 8), foe(1.8, 12), foe(-2, 16), foe(0, 25), foe(5, 14)], m = mundo(f); m.lanza(); m.vuela(4); expect(f.slice(0, 4).map((x) => x.alive)).toEqual([false, false, false, false]); expect(m.partidos).toHaveLength(4); expect(f[4].alive).toBe(true); // (a 5 m del centro no llega)
  });
  it("va a media velocidad y baja a la cintura, también si apuntas al suelo", () => {
    for (const dir of [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -0.4, -1).normalize()]) { const m = mundo(); m.lanza(dir); m.vuela(1.5); const z = m.d.pos.z; expect(m.d.pos.y).toBeLessThan(1.4); expect(m.d.pos.y).toBeGreaterThanOrEqual(DISCO_ALTO - 1e-6); m.vuela(1); expect(z - m.d.pos.z).toBeGreaterThan(8); expect(z - m.d.pos.z).toBeLessThan(14); }
  });
  it("a un jefe le da el golpe y lo sigue serrando mientras lo cruza", () => {
    const b = foe(0, 12, 1e6, true), m = mundo([b]); m.lanza(); m.vuela(4); expect(b.golpes).toBeGreaterThan(2); expect(1e6 - b.vida).toBeGreaterThan(SUPERS.disc.damage!); expect(1e6 - b.vida).toBeLessThan(SUPERS.disc.damage! * 2.2);
  });
  it("pasa por encima de una cobertura cortándola y revienta contra la pared", () => {
    const m = mundo([], [caja(-2, 0, -10.5, 2, 1.4, -9.5), caja(-10, 0, -31, 10, 4, -30)]); m.lanza(); m.vuela(1.8); expect(m.d.fin).toBe(false); expect(m.d.pos.z).toBeLessThan(-11); expect(m.cortes.length).toBeGreaterThan(10);
    m.vuela(4); expect(m.d.fin).toBe(true); expect(m.booms).toHaveLength(1); expect(m.booms[0].z).toBeGreaterThan(-30.1); expect(m.booms[0].z).toBeLessThan(-28.5); expect(m.scene.children).toHaveLength(0);
  });
  it("sin nada delante acaba al llegar a su alcance; pegado a una pared no nace dentro", () => {
    const m = mundo(); m.lanza(); m.vuela(12); expect(m.d.fin).toBe(true); expect(-m.d.pos.z).toBeGreaterThan(SUPERS.disc.range!); const p = mundo([], [caja(-10, 0, -2, 10, 4, -1.5)]); p.lanza(); expect(p.d.pos.z).toBeGreaterThan(-1.5);
  });
});
