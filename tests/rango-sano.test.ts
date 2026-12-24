// Rango sano: el papel del campo de tiro (rangekit.ts, clase real detrás de buildRangeKit) cumple
// sus invariantes declarados, ejercitado con un DOM grabador (stub como fakedom pero registrando
// los textos de la pantalla de cada calle, donde el papel muestra última puntuación y disparos).
// La herramienta tools/rango-sano.ts mide además lo puro (targetScore/catálogo) en Node.
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { RANGE_DIST, RANGE_LANES, TARGET, TARGETS, targetScore } from "../src/game/rangeprops";

type TextCall = { s: string; x: number; y: number };
const screens: { texts: TextCall[] }[] = [];
function installDom() {
  const grad = { addColorStop: () => {} };
  const mkCtx = (canvas: Record<string, unknown>) => {
    const texts: TextCall[] = [];
    (canvas as { __texts?: TextCall[] }).__texts = texts;
    const base: Record<string, unknown> = {
      canvas,
      fillText: (s: string, x: number, y: number) => { texts.push({ s: String(s), x, y }); },
      createRadialGradient: () => grad, createLinearGradient: () => grad,
      measureText: () => ({ width: 0 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    };
    return new Proxy(base, {
      get: (t, k) => (k in t ? t[k as string] : () => ({ data: new Uint8ClampedArray(4) })),
      set: () => true,
    });
  };
  const mkCanvas = () => { const c: Record<string, unknown> = { width: 0, height: 0, style: {} }; c.getContext = () => mkCtx(c); return c; };
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => { const c = mkCanvas(); if (tag === "canvas") screens.push(c as never); return c; },
    createElementNS: (_ns: string, _tag: string) => ({ style: {}, setAttribute: () => {}, addEventListener: () => {}, getContext: () => mkCtx({}) }),
  };
}

let build: (typeof import("../src/game/rangekit"))["buildRangeKit"];
beforeAll(async () => { installDom(); build = (await import("../src/game/rangekit")).buildRangeKit; });

const CHEST_Y = 0.5 - 236 / 400; // rangekit.ts:66
const HEAD_Y = 0.5 - 84 / 400; // rangekit.ts:163

function setup() {
  const rg = new THREE.Group();
  const shootables: THREE.Object3D[] = [];
  const before = screens.length;
  const kit = build(rg, shootables, () => {});
  rg.updateMatrixWorld(true);
  const papers = shootables.filter((o) => typeof o.userData.onShot === "function") as THREE.Mesh[];
  const laneScreens = (screens.slice(before).map((c) => c as unknown as { width: number; height: number; __texts: TextCall[] })).filter((c) => c.width === 256 && c.height === 128);
  const shoot = (paper: THREE.Mesh, lx: number, ly: number) => {
    rg.updateMatrixWorld(true);
    const pt = paper.localToWorld(new THREE.Vector3(lx, ly, 0));
    (paper.userData.onShot as (p?: THREE.Vector3) => void)(pt);
  };
  const holesOf = (paper: THREE.Mesh) => paper.parent!.children.find((o) => o instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
  const rootOf = (paper: THREE.Mesh) => paper.parent!.parent!; // root (giro de canto) -> swing -> papel
  const shown = (lane: number, x: number) => [...laneScreens[lane].__texts].reverse().find((t) => t.x === x)?.s;
  return { rg, kit, papers, shoot, holesOf, rootOf, shown };
}

describe("rango sano: papel del campo de tiro", () => {
  it("puntuación por impacto: centro y cabeza 10, anillos según targetScore, fuera 0", () => {
    const { papers, shoot, shown, holesOf } = setup();
    expect(papers).toHaveLength(TARGETS.length);
    const p = papers[0];
    shoot(p, 0, CHEST_Y);
    expect(shown(0, 10)).toBe("10"); expect(shown(0, 138)).toBe("1");
    shoot(p, 0, HEAD_Y);
    expect(shown(0, 10)).toBe("10"); expect(shown(0, 138)).toBe("2");
    shoot(p, 0.12, CHEST_Y); // r=0,12 -> 8
    expect(shown(0, 10)).toBe("8");
    shoot(p, 0.3, 0.4); // fuera de los anillos -> 0, pero cuenta el disparo y el agujero
    expect(shown(0, 10)).toBe("0"); expect(shown(0, 138)).toBe("4");
    expect(holesOf(p).count).toBe(4);
    const m = new THREE.Matrix4(); holesOf(p).getMatrixAt(2, m);
    expect(m.elements[12]).toBeCloseTo(0.12, 5); expect(m.elements[13]).toBeCloseTo(CHEST_Y, 5);
  });

  it("papel lleno (TARGET.holes): gira de canto, no puntúa girando y vuelve limpio", () => {
    const { kit, papers, shoot, holesOf, rootOf, shown } = setup();
    const p = papers[1];
    for (let i = 0; i < TARGET.holes; i++) shoot(p, 0.05, CHEST_Y);
    expect(holesOf(p).count).toBe(TARGET.holes);
    expect(shown(1, 138)).toBe(String(TARGET.holes));
    // abatido/girando: el impacto no cuenta (ni agujero ni disparo)
    shoot(p, 0, CHEST_Y);
    expect(holesOf(p).count).toBe(TARGET.holes); expect(shown(1, 138)).toBe(String(TARGET.holes));
    kit.update(0.8); // mitad del giro (1,6 s): todavía no se ha cambiado el papel
    expect(holesOf(p).count).toBe(TARGET.holes);
    expect(Math.abs(rootOf(p).rotation.y)).toBeCloseTo(Math.PI / 2, 6); // de canto
    kit.update(0.1); // pasa el ecuador: papel nuevo
    expect(holesOf(p).count).toBe(0);
    expect(shown(1, 138)).toBe("0"); expect(shown(1, 10)).toBe("--");
    shoot(p, 0, CHEST_Y); // girando aún no puntúa
    expect(holesOf(p).count).toBe(0);
    kit.update(0.7); // giro terminado: de frente otra vez (residuo flotante <1e-9 rad)
    expect(rootOf(p).rotation.y).toBeCloseTo(0, 6);
    shoot(p, 0, CHEST_Y);
    expect(holesOf(p).count).toBe(1); expect(shown(1, 138)).toBe("1"); expect(shown(1, 10)).toBe("10");
  });

  it("temporizador: nunca baja de cero y un dt enorme completa el ciclo sin atascarse", () => {
    const { kit, papers, shoot, holesOf, rootOf } = setup();
    const p = papers[2];
    for (let i = 0; i < TARGET.holes; i++) shoot(p, 0, CHEST_Y);
    kit.update(100); // mucho más que los 1,6 s del giro
    expect(holesOf(p).count).toBe(0);
    expect(rootOf(p).rotation.y).toBe(0);
    shoot(p, 0, CHEST_Y);
    expect(holesOf(p).count).toBe(1);
    kit.update(0); // dt cero: no cambia nada
    expect(holesOf(p).count).toBe(1);
    // tres ciclos seguidos de llenar y expirar
    for (let c = 0; c < 3; c++) {
      for (let i = holesOf(p).count; i < TARGET.holes; i++) shoot(p, 0, CHEST_Y);
      kit.update(2);
      expect(holesOf(p).count, `ciclo ${c}`).toBe(0);
      shoot(p, 0, CHEST_Y);
      expect(holesOf(p).count, `ciclo ${c}`).toBe(1);
    }
  });

  it("targetScore: conjunto {0,5,7,8,9,10}, monotónico por radio y 0 ante no finitos", () => {
    let a = 123456789;
    const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    const allowed = new Set([0, 5, 7, 8, 9, 10]);
    for (let i = 0; i < 2000; i++) {
      const u = (rnd() * 2 - 1) * 0.45, v = (rnd() * 2 - 1) * 0.65, s = targetScore(u, v);
      expect(allowed.has(s), `${u},${v}`).toBe(true);
      const r = Math.hypot(u, v * 0.82);
      const want = r < 0.04 ? 10 : r < 0.09 ? 9 : r < 0.15 ? 8 : r < 0.22 ? 7 : r < 0.3 ? 5 : 0;
      expect(s, `${u},${v}`).toBe(want);
    }
    for (const rr of [0.031, 0.061, 0.111, 0.181, 0.251, 0.351]) {
      const s1 = targetScore(rr, 0), s2 = targetScore(rr * 1.2, 0);
      expect(s2).toBeLessThanOrEqual(s1);
    }
    expect(targetScore(Number.NaN, 0)).toBe(0);
    expect(targetScore(0, Infinity)).toBe(0);
  });

  it("catálogo: un blanco por calle, distancias rotuladas y dentro del raíl", () => {
    expect(TARGETS.map((t) => t.lane).sort()).toEqual(RANGE_LANES.map((_, i) => i));
    for (const t of TARGETS) {
      expect(RANGE_DIST as readonly number[]).toContain(t.dist);
      expect(Math.abs(t.dx) + TARGET.w / 2).toBeLessThan(2.5);
    }
    expect(TARGET.holes).toBeGreaterThan(0);
  });
});
