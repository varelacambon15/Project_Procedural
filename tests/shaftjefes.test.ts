import * as THREE from "three";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { arde, enPlaca, JEFE, JefeShaft, type JefeHooks } from "../src/game/shaftjefes";
import { gestoNuevo, JEFES, jefeDeClave, jefeDeTema, montaJefe, posaJefe, JEFE_KIND, type JefeId } from "../src/game/shaftjefemodelo";
import { t, setLang } from "../src/i18n";

/** Escena mínima sacada del GLB: nodos y mallas sin decodificar texturas. */
function escena(id: JefeId) {
  const b = readFileSync(`assets/jefes/${id}.glb`), n = b.readUInt32LE(12), j = JSON.parse(b.toString("utf8", 20, 20 + n)), bin = b.subarray(28 + n), S = new THREE.Group(); let tri = 0;
  const N = j.nodes.map((q: { name: string; mesh: number; translation: number[] }) => { const a = j.accessors[j.meshes[q.mesh].primitives[0].attributes.POSITION], v = j.bufferViews[a.bufferView], g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(new Uint8Array(bin.subarray(v.byteOffset, v.byteOffset + a.count * 12)).buffer), 3)); tri += a.count / 3; const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial()); m.name = q.name; m.position.fromArray(q.translation); return m; });
  j.nodes.forEach((q: { children?: number[] }, i: number) => q.children?.forEach((c) => N[i].add(N[c]))); for (const r of j.scenes[0].nodes) S.add(N[r]); return { S, tri };
}
function monta(id: JefeId, z = 12) {
  const scene = new THREE.Scene(), group = new THREE.Group(), heridas: number[] = [], dichos: string[] = [], ecos: string[] = [], jug = { pos: new THREE.Vector3(0, 0, z), eye: new THREE.Vector3(0, 1.6, z), vel: new THREE.Vector3(), grounded: true }, layers = [{ value: 1000, max: 1000 }];
  const d = { alive: true, group, layers, invulnerable: false, chase: {}, get center() { return group.position.clone().setY(2); }, ponCuerpo: (m: { root: THREE.Object3D }) => group.add(m.root) };
  const h: JefeHooks = { scene, colliders: [], sala: { x: 0, z: 0, w: 38, d: 34 }, suelo: () => 0, jugador: () => jug, suena() {}, tiembla() {}, hiere: (n) => { heridas.push(n); }, rompe() {}, di: (k) => { dichos.push(k); }, crea: (k) => { ecos.push(k); return { alive: true, layers: [{ value: 100, max: 100 }], center: new THREE.Vector3(), damage: vi.fn() } as never; }, eco() {}, tirable() {}, dps: () => 100, bala: () => 30, nivel: () => 1 };
  const j = new JefeShaft(d as never, id, h); j.monta(montaJefe(id, escena(id).S)); const pasa = (s: number, f?: () => boolean) => { for (let i = 0; i < s * 60; i++) { j.update(1 / 60); if (f?.()) return true; } return false; }; return { j, d, h, jug, heridas, dichos, ecos, layers, pasa, scene };
}

describe("jefes de estrato del Shaft", () => {
  it("los modelos miden unos cuatro metros, caben en 6.000 triángulos y tienen todos sus huesos y zonas", () => {
    for (const id of JEFES) { const { S, tri } = escena(id), m = montaJefe(id, S), b = new THREE.Box3().setFromObject(m.root), z = new Set<string>(); m.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) z.add(o.userData.zone); }); expect(tri, id).toBeLessThanOrEqual(6000); expect(b.max.y).toBeGreaterThan(3.8); expect(b.max.y).toBeLessThan(4.5); expect(Math.abs(b.min.y)).toBeLessThan(0.05); expect([...z].sort()).toEqual(["body", "head", "limb"]);
      for (const h of ["cadera", "torso", "cabeza", "brazo_izq", "antebrazo_der", "mano_izq", "muslo_der", "espinilla_izq", "pie_der"]) expect(m.rig.has(h), `${id} ${h}`).toBe(true); }
  });
  it("el Archivista es bastante más estrecho que el Fundidor", () => { const w = (id: JefeId) => new THREE.Box3().setFromObject(montaJefe(id, escena(id).S).root).getSize(new THREE.Vector3()).x; expect(w("archivista")).toBeLessThan(w("fundidor") * 0.7); });
  it("ninguna pose hunde el cuerpo ni da valores raros", () => {
    for (const id of JEFES) { const m = montaJefe(id, escena(id).S); for (const que of ["", "golpe", "lanza", "planta", "alza", "zarpa"] as const) for (const k of [0, 0.3, 0.5, 0.7, 0.95]) { posaJefe(id, m.rig, { ...gestoNuevo(), que, k, paso: k * 6, anda: que ? 0 : 1 }); m.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m.root); expect(Number.isFinite(b.min.y)).toBe(true); expect(b.min.y, `${id} ${que} ${k}`).toBeGreaterThan(-0.6); } }
  });
  it("cada tema tiene su jefe y su ficha", () => { expect(jefeDeTema("reactor")).toBe("fundidor"); expect(jefeDeTema("archive")).toBe("archivista"); expect(jefeDeTema("datacore")).toBeNull(); for (const id of JEFES) { expect(jefeDeClave(JEFE_KIND[id].key)).toBe(id); for (const l of ["es", "en"] as const) { setLang(l); for (const k of ["", ".a", ".b"]) expect(t(`to.jf.${id}${k}`)).not.toContain("to.jf"); } } });
  it("los anillos se alternan: donde arde uno, con la otra paridad se está a salvo", () => { for (let r = 1.5; r < 20; r += 0.7) expect(arde(r, 0, 0)).toBe(!arde(r, 0, 1)); expect(enPlaca(1, 0, [{ x: 0, z: 0 }])).toBe(true); expect(enPlaca(3, 0, [{ x: 0, z: 0 }])).toBe(false); });
  it("el Fundidor no hiere durante la entrada y su martillazo se esquiva apartándose", () => {
    const a = monta("fundidor", 3); a.pasa(JEFE.entrada - 0.1); expect(a.heridas).toHaveLength(0); expect(a.d.invulnerable).toBe(true); expect(a.pasa(8, () => a.heridas.length > 0)).toBe(true); expect(a.d.invulnerable).toBe(false);
    const b = monta("fundidor", 3); b.pasa(8, () => b.j.g.que === "golpe" && b.j.g.k > 0.1); b.jug.pos.set(9, 0, 9); b.jug.eye.set(9, 1.6, 9); b.pasa(1.4); expect(b.heridas).toHaveLength(0);
  });
  it("al 50 % inunda la sala y en una placa fría (o en alto) no quema", () => {
    const a = monta("fundidor", 12); a.pasa(JEFE.entrada + 0.1); a.layers[0].value = 490; expect(a.pasa(6, () => a.j.placas.length === 3)).toBe(true); expect(a.dichos).toContain("to.jf.fundidor.b"); const q = a.j.placas[0]; a.jug.pos.set(q.x, 0, q.z); a.jug.eye.set(q.x, 1.6, q.z); a.heridas.length = 0; a.pasa(JEFE.fundidor.inunda.aviso + 2); expect(a.heridas).toHaveLength(0);
    a.jug.pos.set(q.x > 0 ? -17 : 17, 0, q.z > 0 ? -15 : 15); if (!enPlaca(a.jug.pos.x, a.jug.pos.z, a.j.placas)) { a.pasa(1); expect(a.heridas.length).toBeGreaterThan(1); a.heridas.length = 0; a.jug.pos.y = 1.2; a.pasa(0.6); expect(a.heridas).toHaveLength(0); }
  });
  it("el Archivista se archiva al 75 %: intocable hasta derribar las tres estanterías, y luego queda rendido", () => {
    const a = monta("archivista", 11); a.pasa(JEFE.entrada + 0.1); a.layers[0].value = 740; a.pasa(0.1); expect(a.j.archivado).toBe(true); expect(a.d.invulnerable).toBe(true); expect(a.j.estantes).toHaveLength(3); expect(a.ecos).toHaveLength(3);
    a.j.tocaEstante(a.j.estantes[0], 30); expect(a.j.estantes[0].viva).toBe(true); for (const e of [...a.j.estantes]) a.j.tocaEstante(e, 1e6); a.pasa(0.1); expect(a.j.archivado).toBe(false); expect(a.d.invulnerable).toBe(false); a.pasa(1); expect(a.j.g.rendido).toBeGreaterThan(0.8);
  });
  it("si no se derriban, el archivo se abre solo: la pelea nunca se atasca", () => { const a = monta("archivista", 11); a.pasa(JEFE.entrada + 0.1); a.layers[0].value = 740; a.pasa(0.1); expect(a.pasa(JEFE.archivista.archivo.tope + 1, () => !a.j.archivado)).toBe(true); });
  it("al morir o dejar la planta no queda nada suyo en la escena", () => { for (const id of JEFES) { const a = monta(id, 12); a.pasa(JEFE.entrada + 9); a.d.alive = false; a.pasa(0.1); const resto = a.scene.children.filter((o) => (o as THREE.Mesh).isMesh); expect(resto, id).toHaveLength(0); expect(a.j.estantes).toHaveLength(0); } });
});
