import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GESTOS, poseEnergia, type EstiloEnergia } from "../src/game/manoenergia";
import { DETONADOR, Detonador, aprieta, poseDetonador } from "../src/game/detonador";
import { piernaPatada } from "../src/game/piernas";

const L = Object.keys(GESTOS) as EstiloEnergia[];
describe("gestos de la mano al invocar energía", () => {
  it("cada rayo tiene el suyo, y la mano va seguida: sin saltos ni valores rotos", () => {
    const vistos = new Set<string>();
    for (const e of L) for (const side of [1, -1] as const) {
      let antes: THREE.Vector3 | null = null;
      for (let i = 0; i <= 200; i++) { const r = poseEnergia(e, i / 200, side, false, i / 60); expect([...r.pos.toArray(), ...r.orient.toArray(), ...r.phal.flat(), r.thumb].every(Number.isFinite), `${e} ${i}`).toBe(true); if (antes) expect(r.pos.distanceTo(antes), `${e} ${i}`).toBeLessThan(0.03); antes = r.pos; }
      vistos.add(poseEnergia(e, 0.38, side, false, 0).pos.toArray().map((v) => v.toFixed(3)).join());
    }
    expect(vistos.size).toBe(L.length * 2);
  });
  it("empieza y acaba en el agarre del arma, y suelta con el brazo por delante", () => { for (const e of L) { expect(poseEnergia(e, 0, -1, false, 0).w).toBe(0); expect(poseEnergia(e, 1, -1, false, 0).w).toBe(0); expect(poseEnergia(e, e === "eblade" ? 0.52 : 0.47, -1, false, 0).pos.z).toBeLessThan(-0.45); } });
  it("la onda de choque abre la palma hacia el enemigo con los dedos separados", () => { const r = poseEnergia("epulse", 0.47, -1, false, 0), palma = new THREE.Vector3(0, -1, 0).applyQuaternion(r.orient); expect(palma.z).toBeLessThan(-0.9); expect(Math.abs(r.phal[0][3] - r.phal[3][3])).toBeGreaterThan(0.6); expect(Math.max(...r.phal.map((p) => p[1]))).toBeLessThan(0.15); });
});
describe("pierna de la patada voladora", () => {
  it("bota, pantalón y protecciones, sin geometría rota y con presupuesto", () => {
    const g = piernaPatada(); let tri = 0; const mats = new Set<string>(); g.updateMatrixWorld(true);
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const P = m.geometry.attributes.position; tri += P.count / 3; mats.add((m.material as THREE.Material).name); expect((P.array as Float32Array).every(Number.isFinite)).toBe(true); expect((m.geometry.attributes.normal.array as Float32Array).every(Number.isFinite), m.name).toBe(true); });
    expect(mats.size).toBeGreaterThanOrEqual(9); expect(tri).toBeGreaterThan(15000); expect(tri).toBeLessThan(36000); expect(g.getObjectByName("mov_tobillo")).toBeTruthy();
    const b = new THREE.Box3().setFromObject(g); expect(b.max.y).toBeGreaterThan(0.2); expect(b.min.z).toBeGreaterThan(-0.12); expect(b.max.z).toBeGreaterThan(0.5); // (punta arriba, suela por delante, rodilla hacia ti)
  });
});
describe("detonador del explosivo remoto", () => {
  it("la palanca se aprieta justo al detonar y vuelve suelta", () => { expect(aprieta(DETONADOR.abre)).toBe(0); expect(aprieta(DETONADOR.pulsa)).toBe(1); expect(aprieta(0.9)).toBe(0); });
  it("la mano sale del arma y vuelve, sin saltos, y los dedos cierran al apretar", () => {
    for (const s of [1, -1] as const) { let a: THREE.Vector3 | null = null; for (let i = 0; i <= 120; i++) { const r = poseDetonador(i / 120, s); if (a) expect(r.centro.distanceTo(a)).toBeLessThan(0.05); a = r.centro; } expect(poseDetonador(0, s).w).toBe(0); expect(poseDetonador(1, s).w).toBe(0); expect(poseDetonador(0.5, s).phal[1][1]).toBeGreaterThan(poseDetonador(0.35, s).phal[1][1] + 0.2); }
  });
  it("modelo dentro del presupuesto de equipamiento", () => { const d = new Detonador(0xff8030); d.pon(0.5, 0.86, 0xff8030); let t = 0; d.root.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) t += (g.index?.count ?? g.attributes.position.count) / 3; }); console.log("triángulos", t); expect(t).toBeLessThan(16000); });
});
