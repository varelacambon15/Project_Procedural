// Props del hall hechos en Blender (17-12): máquina de bebidas, banco y caja de suministros (tools/blender/hall).
// Carga los GLB con el GLTFLoader de three (el del juego) y comprueba el estándar de docs/ESTANDAR-PROPS-BLENDER.md:
// presupuesto (≤2.000 triángulos), materiales Principled compartidos (mismos nombres en los tres), origen en el centro de
// la base apoyada en el suelo, frente +X, y que sus medidas son las de las cajas que sustituyen en hallprops.ts (así las
// colisiones del juego siguen valiendo). Aún no se usan en el juego (raw/hall_v2).
import { describe, expect, it, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const DIR = resolve(__dirname, "..", "raw", "hall_v2");
const LIMIT = 2000;
/** Material compartido: nombre → color sRGB (el mismo que el MeshStandardMaterial equivalente de hallprops.ts). */
const SHARED: Record<string, number> = {
  hall_acero: 0x8a939c, hall_oscuro: 0x23282e, hall_madera: 0x6b4a30, hall_pintura_roja: 0xb8342e,
  hall_caja: 0x55606a, hall_cincha: 0xd08a2a, hall_goma: 0x14161a, hall_cristal: 0x0b1218, hall_emisivo_ambar: 0xffb040, hall_marfil: 0xcfc9b8,
};
/** Caja de referencia en el GLB (x = fondo/frente, y = alto, z = ancho) y tolerancia, según la caja del juego. */
const PROPS: Record<string, { size: [number, number, number]; tol: number; mats: string[] }> = {
  // box(1.3, 2.1, 0.9): ancho 1,3, alto 2,1, fondo 0,9 (+ marcos y teclas que salen unos mm del frente)
  maquina_bebidas: { size: [0.9, 2.1, 1.3], tol: 0.03, mats: ["hall_pintura_roja", "hall_oscuro", "hall_acero", "hall_emisivo_ambar", "hall_cristal"] },
  // banco: 2,4 x 0,5 de planta; el respaldo llega a 0,75 + 0,2 = 0,95 en la versión de cajas
  banco: { size: [0.5, 0.95, 2.4], tol: 0.04, mats: ["hall_madera", "hall_acero", "hall_goma"] },
  // box(s, s, s) con s = 0,9 (+ asas laterales: 4 cm por lado; la colisión del juego sigue siendo el cubo)
  caja_suministros: { size: [0.9, 0.9, 0.9], tol: 0.09, mats: ["hall_caja", "hall_cincha", "hall_acero"] },
};

const loaded: Record<string, THREE.Group> = {};
beforeAll(async () => {
  for (const id of Object.keys(PROPS)) {
    const buf = readFileSync(resolve(DIR, `${id}.glb`));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    loaded[id] = (await new GLTFLoader().parseAsync(ab, "")).scene;
  }
});
const tris = (g: THREE.Object3D) => { let n = 0; g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; }); return n; };
const mats = (g: THREE.Object3D) => { const s = new Map<string, THREE.MeshStandardMaterial>(); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of [m.material].flat()) s.set(x.name, x as THREE.MeshStandardMaterial); }); return s; };

describe("props del hall en Blender (raw/hall_v2)", () => {
  for (const [id, ref] of Object.entries(PROPS)) {
    describe(id, () => {
      it(`presupuesto ≤ ${LIMIT} triángulos`, () => {
        const n = tris(loaded[id]);
        expect(n).toBeGreaterThan(300);
        expect(n).toBeLessThanOrEqual(LIMIT);
      });
      it("solo materiales compartidos del hall, con su color", () => {
        const m = mats(loaded[id]);
        for (const name of ref.mats) expect(m.has(name), name).toBe(true);
        for (const [name, mat] of m) {
          expect(Object.keys(SHARED), `material no compartido: ${name}`).toContain(name);
          expect(mat.isMeshStandardMaterial).toBe(true);
          // (Blender guarda el color lineal: tras la ida y vuelta sRGB se admite ±2/255 por canal)
          const want = new THREE.Color().setHex(SHARED[name], THREE.SRGBColorSpace), got = mat.color;
          for (const k of ["r", "g", "b"] as const) expect(Math.abs(got[k] - want[k]) * 255, `${name}.${k}`).toBeLessThanOrEqual(2);
        }
        // sin texturas (los GLB del hall no llevan mapas)
        for (const mat of m.values()) expect(mat.map).toBeNull();
      });
      it("origen en el centro de la base, apoyado en el suelo", () => {
        const b = new THREE.Box3().setFromObject(loaded[id]);
        expect(b.min.y).toBeCloseTo(0, 3);
        expect(Math.abs((b.min.z + b.max.z) / 2)).toBeLessThan(0.02);
        expect(Math.abs((b.min.x + b.max.x) / 2)).toBeLessThan(0.03);
      });
      it("medidas de la caja que sustituye (las colisiones del juego siguen valiendo)", () => {
        const s = new THREE.Box3().setFromObject(loaded[id]).getSize(new THREE.Vector3());
        expect(Math.abs(s.x - ref.size[0]), `fondo ${s.x}`).toBeLessThanOrEqual(ref.tol);
        expect(Math.abs(s.y - ref.size[1]), `alto ${s.y}`).toBeLessThanOrEqual(ref.tol);
        expect(Math.abs(s.z - ref.size[2]), `ancho ${s.z}`).toBeLessThanOrEqual(ref.tol);
      });
    });
  }
  it("frente +X: el escaparate y el panel de la máquina miran a +X", () => {
    const g = loaded.maquina_bebidas;
    const at = (n: string) => new THREE.Box3().setFromObject(g.getObjectByName(n)!);
    const body = new THREE.Box3().setFromObject(g);
    expect(at("escaparate_fondo").max.x).toBeGreaterThan(body.max.x - 0.03);
    expect(at("tira_ambar").max.x).toBeGreaterThan(body.max.x - 0.01);
    // el hueco del escaparate queda detrás del plano de canvas del juego (x = 0,46 del grupo)
    expect(at("escaparate_fondo").max.x).toBeLessThan(0.46);
  });
  it("los tres comparten los materiales comunes (mismo nombre en cada GLB)", () => {
    const common = ["hall_acero"];
    for (const id of Object.keys(PROPS)) for (const c of common) expect(mats(loaded[id]).has(c), `${id}:${c}`).toBe(true);
  });
});
