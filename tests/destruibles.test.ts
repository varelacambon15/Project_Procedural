import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("../src/game/surfmaps", () => ({ surfaceMat: <T>(m: T) => m })); // (sin lienzo en las pruebas)
import * as THREE from "three";
import { Breakables, PUNCH, breakKind, clipPoly, type BreakKind } from "../src/game/breakables";
import { mergeStatic } from "../src/game/merge";
import { setBlockers, segmentBlocked } from "../src/game/projblock";
import type { RaidBox } from "../src/game/raidgen";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), O = V(0, 0, 0);
let col: THREE.Box3[], shoot: THREE.Object3D[], g: THREE.Group, B: Breakables, rotos: number;
/** Pieza sola en el origen, con otra malla del mismo material para que se fundan. */
function pone(kind: BreakKind, c: RaidBox) {
  const mat = new THREE.MeshStandardMaterial(), m = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), mat), otra = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); m.position.set(c.x, c.h / 2, c.z); otra.position.set(30, 0.5, 0); g.add(m, otra); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m); col.push(b); shoot.push(m); B.add(kind, c, O, [m], [b]); mergeStatic(g); return B.list[B.list.length - 1];
}
beforeEach(() => { col = []; shoot = []; g = new THREE.Group(); rotos = 0; setBlockers(col); B = new Breakables({ scene: g, colliders: col, shootables: shoot, onBreak: (_a, n) => { rotos += n; } }); });

describe("objetos destruibles a trozos", () => {
  it("unas balas en el mismo sitio abren un agujero por el que se ve y se dispara, y el resto sigue cubriendo", () => {
    const it1 = pone("barrier", { x: 0, z: 0, w: 3, d: 0.4, h: 1.4, kind: "barrier" }), a = V(0.2, 0.9, 3), b = V(0.2, 0.9, -3);
    expect(segmentBlocked(a, b)).not.toBeNull();
    let n = 0; while (segmentBlocked(a, b) && n < 40) { B.hit(it1, V(0.2, 0.9, 0.2), PUNCH.rifle); n++; }
    expect(n).toBeGreaterThan(2); expect(n).toBeLessThan(12); expect(rotos).toBeGreaterThan(0); expect(it1.broken).toBe(false);
    expect(segmentBlocked(V(1.3, 0.5, 3), V(1.3, 0.5, -3))).not.toBeNull(); expect(segmentBlocked(V(-1.3, 0.5, 3), V(-1.3, 0.5, -3))).not.toBeNull();
  });
  it("lo que se queda sin apoyo se cae", () => {
    const it1 = pone("barrier", { x: 0, z: 0, w: 0.46, d: 0.46, h: 2, kind: "barrier" }); // (una sola columna de fragmentos)
    for (let i = 0; i < 30 && it1.cells!.filter((c) => c.live).length === it1.cells!.length; i++) B.hit(it1, it1.cells![1].at, PUNCH.rifle);
    expect(it1.cells!.slice(1).every((c) => !c.live)).toBe(true);
  });
  it("la columna se come por abajo, pero lo de arriba sigue colgado del techo", () => {
    const it1 = pone("pillar", { x: 0, z: 0, w: 1.4, d: 1.4, h: 6, kind: "pillar" }); for (let i = 0; i < 8; i++) B.blast(V(0, 1.4, 0.9), 4);
    expect(it1.broken).toBe(true); expect(it1.cells!.some((c) => c.live)).toBe(true); expect(segmentBlocked(V(0, 1.2, 3), V(0, 1.2, -3))).toBeNull(); expect(segmentBlocked(V(0, 5, 3), V(0, 5, -3))).not.toBeNull();
  });
  it("una granada arranca un buen trozo de caja, no toda la sala", () => {
    const it1 = pone("crate", { x: 0, z: 0, w: 2.6, d: 1.4, h: 1.4, kind: "crate" }); B.blast(V(1.5, 0.5, 0), 3, 1); const v = it1.cells!.filter((c) => c.live).length / it1.cells!.length;
    expect(v).toBeGreaterThan(0.25); expect(v).toBeLessThan(0.85);
  });
  it("los fragmentos cubren la superficie entera y al dividirse no falta ni sobra nada", () => {
    const it1 = pone("crate", { x: 0, z: 0, w: 2, d: 1.2, h: 1.2, kind: "crate" }); while (!B.prepare(it1, 1)) { /* a ratos */ }
    let area = 0; const a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0); for (const q of it1.cells!) for (const l of q.frag.values()) for (let i = 0; i < l.length; i += 33) { a.set(l[i], l[i + 1], l[i + 2]); b.set(l[i + 11], l[i + 12], l[i + 13]); c.set(l[i + 22], l[i + 23], l[i + 24]); area += b.sub(a).cross(c.sub(a)).length() / 2; }
    expect(area).toBeCloseTo(2 * (2 * 1.2 + 2 * 1.2 + 1.2 * 1.2), 2);
  });
  it("al acabar el nivel no deja cajas ni mallas", () => {
    const it1 = pone("crate", { x: 0, z: 0, w: 2, d: 1.2, h: 1.2, kind: "crate" }); B.blast(V(1, 0.6, 0), 3); expect(it1.g).not.toBeNull(); expect(shoot.length).toBeGreaterThan(0); B.clear();
    expect(col.length).toBe(0); expect(shoot.length).toBe(0); expect(B.list.length).toBe(0);
  });
  it("solo se rompe lo que toca el suelo y no sostiene nada; muros y pasarelas, nunca", () => {
    const base: RaidBox = { x: 3, z: 4, w: 2, d: 1, h: 1.2, kind: "crate" }; let n = 0; for (let i = 0; i < 400; i++) if (breakKind({ ...base, x: i * 1.37 }, [])) n++;
    expect(n / 400).toBeGreaterThan(0.6); expect(n / 400).toBeLessThan(0.8);
    for (const kind of ["wall", "platform", "block", "rack", "deck"] as const) for (let i = 0; i < 50; i++) expect(breakKind({ ...base, x: i, kind }, [])).toBeNull();
    for (let i = 0; i < 50; i++) { const c = { ...base, x: i }; expect(breakKind(c, [c, { ...c, y: 1.2, h: 1 }])).toBeNull(); }
  });
  it("recortar un polígono por un plano conserva solo su lado", () => { const q = clipPoly([[0, 0, 0], [2, 0, 0], [2, 2, 0], [0, 2, 0]], { n: V(1, 0, 0), d: 1 }); expect(q.length).toBe(4); expect(Math.max(...q.map((v) => v[0]))).toBe(1); });
});
