// defensefx (auditoría Bloque D): selección de objetivo sin búsqueda en cooldown, mismo desempate que el sort
// estable anterior, y liberación de los recursos propios (proyectiles y torres de mesh()) en cada retirada
// sin tocar las geometrías compartidas a nivel de módulo. Montado de verdad en Node con escena Three.js.
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DefenseFx, type Pad } from "../src/game/defensefx";
import { setBlockers } from "../src/game/projblock";
import type { Dummy } from "../src/game/dummies";

/** Enemigo falso: solo lo que defensefx toca (posición, centro y llamadas de efecto). */
function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true,
    center: new THREE.Vector3(x, y + 0.9, z),
    group: { position: new THREE.Vector3(x, y, z) },
    slow: vi.fn(), freeze: vi.fn(), push: vi.fn(),
  };
  return d as unknown as Dummy;
}
function rig(foes: Dummy[]) {
  const scene = new THREE.Scene(), onHit = vi.fn(), sound = vi.fn();
  const fx = new DefenseFx(scene, { enemies: () => foes, onHit, sound });
  const pad: Pad = { pos: new THREE.Vector3(0, 0, 0), marker: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), placed: null };
  fx.pads.push(pad);
  return { scene, fx, pad, onHit, sound };
}
function meshes(root: THREE.Object3D) { const out: THREE.Mesh[] = []; root.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); }); return out; }

describe("defensefx: selección de objetivo (misma semántica que antes)", () => {
  it("en cooldown de disparo no busca objetivo; al acabar el cooldown elige al más cercano", () => {
    const a = foe(5, 0), b = foe(-4, 0), r = rig([a, b]);
    r.fx.build(r.pad, "gatling");
    r.pad.placed!.t = 0.05;
    const dTo = vi.spyOn(THREE.Vector3.prototype, "distanceTo"), dSq = vi.spyOn(THREE.Vector3.prototype, "distanceToSquared");
    try {
      r.fx.update(0.01, true); // 0.05 - 0.01 = 0.04 > 0: no puede disparar
      expect(dTo).not.toHaveBeenCalled(); expect(dSq).not.toHaveBeenCalled();
      expect(r.onHit).not.toHaveBeenCalled();
      r.pad.placed!.t = 0;
      r.fx.update(0.01, true);
      expect(r.onHit).toHaveBeenCalledTimes(1);
      expect(r.onHit.mock.calls[0][0]).toBe(b); // -4 está más cerca que 5
    } finally { dTo.mockRestore(); dSq.mockRestore(); }
  });

  it("empate a distancia: gana el primero de foes (como el sort estable + [0]); sin enemigos no dispara", () => {
    const a = foe(5, 0), b = foe(-5, 0);
    const r1 = rig([a, b]); r1.fx.build(r1.pad, "gatling"); r1.fx.update(0.01, true);
    expect(r1.onHit).toHaveBeenCalledTimes(1); expect(r1.onHit.mock.calls[0][0]).toBe(a);
    const r2 = rig([b, a]); r2.fx.build(r2.pad, "gatling"); r2.fx.update(0.01, true);
    expect(r2.onHit.mock.calls[0][0]).toBe(b);
    const r3 = rig([]); r3.fx.build(r3.pad, "gatling"); r3.fx.update(0.01, true);
    expect(r3.onHit).not.toHaveBeenCalled();
  });

  it("mortero respeta el mínimo de 8 m (no elige al más cercano si está por dentro)", () => {
    const near = foe(3, 0), far = foe(12, 0);
    const r = rig([near, far]); r.fx.build(r.pad, "mortar"); r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    expect(r.fx.shots[0].target).toBe(far);
  });

  it("en cooldown la cabeza sigue al último objetivo adquirido (sin buscar ni disparar) y al salir re-selecciona por cercanía", () => {
    const a = foe(5, 0), b = foe(9, 0);
    const r = rig([a, b]); r.fx.build(r.pad, "gatling");
    r.fx.update(0.01, true); // adquiere a (el más cercano) y dispara
    expect(r.onHit).toHaveBeenCalledTimes(1); expect(r.onHit.mock.calls[0][0]).toBe(a);
    const aim = r.pad.placed!.aim!;
    expect(Math.abs(aim.rotation.y)).toBeCloseTo(Math.PI / 2); // mira a (5,0)
    // a se mueve a (0,5) y b pasa a ser el más cercano, pero en cooldown manda el último adquirido
    a.center.set(0, 0.9, 5); a.group.position.set(0, 0, 5);
    b.center.set(2, 0.9, 0); b.group.position.set(2, 0, 0);
    const dTo = vi.spyOn(THREE.Vector3.prototype, "distanceTo"), dSq = vi.spyOn(THREE.Vector3.prototype, "distanceToSquared");
    try { r.fx.update(0.01, true); } finally { dTo.mockRestore(); dSq.mockRestore(); }
    expect(r.onHit).toHaveBeenCalledTimes(1); // sin disparar
    expect(dTo).not.toHaveBeenCalled(); expect(dSq).not.toHaveBeenCalled(); // sin búsqueda en cooldown
    expect(Math.abs(aim.rotation.y)).toBeCloseTo(Math.PI); // sigue a `a` en su nueva posición
    r.pad.placed!.t = 0;
    r.fx.update(0.01, true); // al salir, selección normal: el más cercano ahora es b
    expect(r.onHit).toHaveBeenCalledTimes(2); expect(r.onHit.mock.calls[1][0]).toBe(b);
  });

  it("sin objetivo previo el cooldown no rompe ni gira; si el último objetivo muere, el yaw queda fijo", () => {
    const a = foe(5, 0);
    const r = rig([a]); r.fx.build(r.pad, "gatling");
    r.pad.placed!.t = 0.05;
    const aim = r.pad.placed!.aim!;
    r.fx.update(0.01, true); // nunca adquirió objetivo
    expect(r.onHit).not.toHaveBeenCalled(); expect(aim.rotation.y).toBe(0);
    r.pad.placed!.t = 0; r.fx.update(0.01, true); // adquiere y dispara a a
    expect(r.onHit).toHaveBeenCalledTimes(1);
    const yaw = aim.rotation.y;
    a.alive = false; a.center.set(0, 0.9, 5); a.group.position.set(0, 0, 5);
    r.fx.update(0.01, true); // en cooldown con el último muerto: no gira hacia su centro
    expect(aim.rotation.y).toBe(yaw); expect(r.onHit).toHaveBeenCalledTimes(1);
  });

  it("splash/mortar/missile/chain/cone/frost también siguen mirando al último objetivo en cooldown", () => {
    const casos: [string, number][] = [["cannon", 5], ["mortar", 12], ["rockets", 5], ["tesla", 5], ["flamer", 5], ["cryo", 5]];
    for (const [id, dist] of casos) {
      const a = foe(dist, 0), r = rig([a]); r.fx.build(r.pad, id);
      r.fx.update(0.01, true); // adquiere a a (mortar: a dist >= 8) y dispara
      const aim = r.pad.placed!.aim!, hits = r.onHit.mock.calls.length, shots = r.fx.shots.length;
      a.center.set(0, 0.9, dist); a.group.position.set(0, 0, dist);
      r.fx.update(0.01, true); // cooldown: sigue mirando a a, sin disparos nuevos
      expect(Math.abs(aim.rotation.y), id).toBeCloseTo(Math.PI);
      expect(r.onHit.mock.calls.length, id).toBe(hits);
      expect(r.fx.shots.length, id).toBe(shots);
    }
  });

  it("misiles: el reparto entre objetivos usa la misma lista en orden de foes", () => {
    const a = foe(6, 0), b = foe(0, 7), c = foe(-5, 0);
    const r = rig([a, b, c]); r.fx.build(r.pad, "rockets"); r.fx.update(0.01, true);
    const targets = r.fx.shots.map((s) => s.target);
    expect(targets.length).toBeGreaterThan(1);
    r.fx.shots.forEach((s, i) => expect(s.target).toBe([a, b, c][i % 3]));
  });
});

describe("defensefx: liberación de recursos propios sin tocar los compartidos", () => {
  it("proyectil al impactar: libera su material pero NO la geometría compartida sphereGeo", () => {
    const r = rig([foe(5, 0)]); r.fx.build(r.pad, "cannon"); r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    const m = r.fx.shots[0].m, mat = m.material as THREE.Material, geo = m.geometry;
    const matD = vi.spyOn(mat, "dispose"), geoD = vi.spyOn(geo, "dispose");
    try {
      r.fx.update(1, true); // k >= 1: impacto/caducidad
      expect(r.fx.shots).toHaveLength(0);
      expect(matD).toHaveBeenCalled();
      expect(geoD).not.toHaveBeenCalled();
      expect(m.parent).toBeNull();
    } finally { geoD.mockRestore(); }
  });

  it("sell(): libera geometrías y materiales del grupo de torre", () => {
    const r = rig([]); r.fx.build(r.pad, "gatling");
    const root = r.pad.placed!.root, ms = meshes(root);
    expect(ms.length).toBeGreaterThan(0);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.sell(r.pad);
    expect(root.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("upgrade(): libera el grupo viejo y monta uno nuevo", () => {
    const r = rig([]); r.fx.build(r.pad, "gatling");
    const old = r.pad.placed!.root, ms = meshes(old);
    expect(ms.length).toBeGreaterThan(0);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.upgrade(r.pad);
    expect(old.parent).toBeNull();
    expect(r.pad.placed!.root).not.toBe(old);
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("torre con geometrías compartidas (tar): dispone sus materiales y deja intactas discGeo/ringGeo", () => {
    const r = rig([]); r.fx.build(r.pad, "tar");
    const root = r.pad.placed!.root, ms = meshes(root);
    expect(ms.length).toBeGreaterThanOrEqual(2);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    const shared = ms.map((m) => m.geometry.type === "CircleGeometry" || m.geometry.type === "RingGeometry");
    expect(shared.some(Boolean)).toBe(true); expect(shared.some((s) => !s)).toBe(true); // disco/anillo + marcas de nivel
    r.fx.sell(r.pad);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
    gD.forEach((s, i) => expect(s.mock.calls.length > 0, ms[i].geometry.type).toBe(!shared[i])); // discGeo/ringGeo intactas; la marca sí se libera
    gD.forEach((s) => s.mockRestore());
  });

  it("muro derruido en update(): vende y libera su grupo", () => {
    const r = rig([foe(1, 0)]); r.fx.build(r.pad, "barrier"); // el muro solo pierde vida con enemigos a <1,8 m
    const root = r.pad.placed!.root, ms = meshes(root);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.pad.placed!.hp = 0.1;
    r.fx.update(0.01, true);
    expect(r.pad.placed).toBeNull(); expect(root.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("clear(): libera torres, proyectiles y fx pendientes; no dispone geometrías compartidas", () => {
    const r = rig([foe(5, 0)]);
    r.fx.build(r.pad, "cannon");
    r.fx.update(0.01, true); // dispara y deja un proyectil vivo
    expect(r.fx.shots).toHaveLength(1);
    const proj = r.fx.shots[0].m, projMat = proj.material as THREE.Material, projGeo = proj.geometry;
    const pm = vi.spyOn(projMat, "dispose"), pg = vi.spyOn(projGeo, "dispose");
    const root = r.pad.placed!.root, ms = meshes(root);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.clear();
    expect(pm).toHaveBeenCalled(); expect(pg).not.toHaveBeenCalled();
    expect(proj.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(r.fx.pads).toHaveLength(0); expect(r.fx.shots).toHaveLength(0); expect(r.fx.fx).toHaveLength(0);
    pg.mockRestore();
  });

  it("clear(): también libera los materiales de los fx (rayos) pendientes", () => {
    const r = rig([foe(5, 0)]);
    r.fx.build(r.pad, "gatling");
    r.fx.update(0.01, true); // dispara: deja un rayo (bolt) en fx
    const fxs = r.fx.fx;
    expect(fxs.length).toBeGreaterThan(0);
    const mD = fxs.map((f) => vi.spyOn(f.m.material as THREE.Material, "dispose"));
    r.fx.clear();
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });
});

// ---- Línea de visión: las torres no deben alcanzar a través de las coberturas sólidas (auditoría Bloque D, modos) ----
// Cajas reales de projblock (setBlockers). Cobertura de 2,4 m de alto y 1,4 de fondo centrada en z negativo.
function blocker(cx: number, cz: number, w = 3, h = 2.4, d = 1.4) {
  return new THREE.Box3(new THREE.Vector3(cx - w / 2, 0, cz - d / 2), new THREE.Vector3(cx + w / 2, h, cz + d / 2));
}
/** Enemigo falso conservando los mocks (para comprobar slow/freeze). */
function foeFull(x: number, z: number, y = 0) {
  return { alive: true, center: new THREE.Vector3(x, y + 0.9, z), group: { position: new THREE.Vector3(x, y, z) }, slow: vi.fn(), freeze: vi.fn(), push: vi.fn() };
}

describe("defensefx: línea de visión (coberturas sólidas)", () => {
  afterEach(() => setBlockers([]));

  it("gun: si el más cercano está tras cobertura, dispara al visible más lejano (no se queda sin objetivo)", () => {
    const near = foe(0, -5), far = foe(10, -12);
    const r = rig([near, far]); r.fx.build(r.pad, "gatling");
    setBlockers([blocker(0, -3, 2)]);
    r.fx.update(0.01, true);
    expect(r.onHit).toHaveBeenCalledTimes(1);
    expect(r.onHit.mock.calls[0][0]).toBe(far);
  });

  it("gun: sin cobertura elige igual que antes (al más cercano) — daño idéntico", () => {
    const near = foe(0, -5), far = foe(10, -12);
    const r = rig([near, far]); r.fx.build(r.pad, "gatling");
    r.fx.update(0.01, true);
    expect(r.onHit).toHaveBeenCalledTimes(1);
    expect(r.onHit.mock.calls[0][0]).toBe(near);
    expect(r.onHit.mock.calls[0][2]).toBe(12); // dmg[0] del gatling, sin tocar
  });

  it("beam: corta el haz al perder LOS (sin dañar) y vuelve a dañar al recuperarla", () => {
    const a = foe(0, -8);
    const r = rig([a]); r.fx.build(r.pad, "laser");
    r.fx.update(0.01, true); // adquiere y dispara
    expect(r.onHit).toHaveBeenCalledTimes(1);
    setBlockers([blocker(0, -4, 6)]); // cobertura entre la torre y a
    r.pad.placed!.t = 0;
    r.fx.update(0.01, true);
    expect(r.onHit).toHaveBeenCalledTimes(1); // sin LOS: el haz se corta ese fotograma
    setBlockers([]);
    r.pad.placed!.t = 0;
    r.fx.update(0.01, true);
    expect(r.onHit).toHaveBeenCalledTimes(2); // recupera y vuelve a dañar
  });

  it("chain: la adquisición del primer objetivo usa LOS; los saltos siguen igual", () => {
    const near = foe(0, -5), far = foe(6, -11);
    const r = rig([near, far]); r.fx.build(r.pad, "tesla");
    setBlockers([blocker(0, -4, 2)]);
    r.fx.update(0.01, true);
    expect(r.onHit.mock.calls[0][0]).toBe(far);
    expect(r.onHit.mock.calls.some((c) => c[0] === near)).toBe(false); // el salto no llega (>6 m)
  });

  it("cone: el cono no quema a quien está tras cobertura, sí al de delante", () => {
    const behind = foe(0, -7.5), front = foe(0, -5);
    const r = rig([behind, front]); r.fx.build(r.pad, "flamer");
    setBlockers([blocker(0, -6.3, 3)]);
    r.fx.update(0.01, true);
    const hit = r.onHit.mock.calls.map((c) => c[0]);
    expect(hit).toContain(front);
    expect(hit).not.toContain(behind);
  });

  it("frost: no daña ni ralentiza a quien está tras cobertura; sin cobertura sí", () => {
    const behind = foeFull(0, -8);
    const r = rig([behind as unknown as Dummy]); r.fx.build(r.pad, "cryo");
    setBlockers([blocker(0, -4, 6)]);
    r.fx.update(0.01, true);
    expect(r.onHit).not.toHaveBeenCalled();
    expect(behind.slow).not.toHaveBeenCalled();
    setBlockers([]);
    r.fx.update(0.01, true);
    expect(r.onHit).toHaveBeenCalledTimes(1);
    expect(r.onHit.mock.calls[0][0]).toBe(behind as unknown as Dummy);
    expect(behind.slow).toHaveBeenCalled();
  });

  it("splash (cannon): adquiere con LOS; el proyectil va al visible, no al de la cobertura", () => {
    const near = foe(0, -5), far = foe(10, -12);
    const r = rig([near, far]); r.fx.build(r.pad, "cannon");
    setBlockers([blocker(0, -3, 2)]);
    r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    expect(r.fx.shots[0].target).toBe(far);
  });

  it("missile (rockets): con el único enemigo tras cobertura no dispara ningún proyectil (antes disparaba)", () => {
    const a = foe(0, -8);
    const r = rig([a]); r.fx.build(r.pad, "rockets");
    setBlockers([blocker(0, -4, 6)]); // muro sólido entre la boca y el centro de a
    r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(0);
  });

  it("missile: la salva se reparte solo entre los enemigos con línea de visión desde la boca", () => {
    const behind = foe(0, -8), visible = foe(5, -8); // ambos en rango; solo visible tiene LOS
    const r = rig([behind, visible]); r.fx.build(r.pad, "rockets");
    setBlockers([blocker(0, -4, 2)]);
    r.fx.update(0.01, true);
    expect(r.fx.shots.length).toBeGreaterThan(0);
    for (const s of r.fx.shots) expect(s.target).toBe(visible);
    expect(r.fx.shots.some((s) => s.target === behind)).toBe(false);
  });

  it("mortar: conserva la selección sin LOS (dispara en arco por encima de los muros, por diseño)", () => {
    const a = foe(0, -12); // a más de 8 m (mínimo del mortero) y tras cobertura
    const r = rig([a]); r.fx.build(r.pad, "mortar");
    setBlockers([blocker(0, -6, 8)]);
    r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    expect(r.fx.shots[0].target).toBe(a);
  });

  it("estallido: no daña al enemigo tras el muro dentro del radio; el del punto de impacto recibe el falloff intacto", () => {
    const behind = foe(0, -8.4), target = foe(0, -6), side = foe(2, -6); // behind a 2,4 m del impacto (< splash 2,5 del cannon)
    const r = rig([behind, target, side]); r.fx.build(r.pad, "cannon");
    setBlockers([blocker(0, -7, 6)]); // muro entre el punto de estallido y behind; target y side quedan vistos
    r.fx.update(0.01, true); // dispara al visible más cercano (target)
    expect(r.fx.shots).toHaveLength(1);
    r.fx.update(1, true); // k >= 1: estallido en target.center
    const hits = r.onHit.mock.calls.filter((c) => c[3] === "explosive");
    expect(hits.map((c) => c[0])).toContain(target);
    expect(hits.map((c) => c[0])).toContain(side);
    expect(hits.map((c) => c[0])).not.toContain(behind);
    expect(hits.find((c) => c[0] === target)![2]).toBe(110); // dmg[0] del cannon a dist 0: falloff intacto, daño pleno
    expect(hits.find((c) => c[0] === side)![2]).toBeCloseTo(66); // 110 * (1 - 0,5 * 2/2,5): fórmula sin tocar
  });
});
