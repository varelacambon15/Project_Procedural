// Las cámaras de los niveles a mano: avisan una sola vez, solo si te tienen a la vista un rato, y rotas todas abren la reserva.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { nivelDe } from "../src/data/niveles";
import { Guion } from "../src/game/lugar/guion";
import { VIGILA, Vigilancia } from "../src/game/lugar/vigilancia";

function monta(ve = true) {
  const n = nivelDe("e1-l2")!, guion = new Guion(n), yo = new THREE.Vector3(), shootables: THREE.Object3D[] = [], mudos: number[] = [], avisos: string[] = [], est = { ve };
  const v = new Vigilancia(n.vigilancia!, { O: new THREE.Vector3(700, 0, 0), guion, yo, shootables, suelta: (_p, x, y, z, g) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = g; return o; }, zg: () => new THREE.Group(), escena: () => null, toast: (s) => avisos.push(s), libre: () => est.ve, sinSenal: (i) => mudos.push(i) });
  const c = n.vigilancia![0].camaras[0]; yo.set(c.hacia[0], 0, c.hacia[2]); return { v, guion, yo, shootables, mudos, avisos, est, corre: (s: number) => { for (let i = 0; i < s * 60; i++) v.update(1 / 60); } };
}
const llegan = (g: Guion) => g.sucesos().filter((e) => e.hacer === "encuentro" && e.id === "vistos").length;

describe("cámaras de vigilancia", () => {
  it("dan la alarma si te ven un rato, y los refuerzos llegan una sola vez", () => {
    const m = monta(); let t = 0; while (!m.v.grupos[0].alarma && t < 30) { m.corre(0.1); t += 0.1; } expect(t).toBeGreaterThan(VIGILA.tarda - 0.2); expect(t).toBeLessThan(30); expect(llegan(m.guion)).toBe(1); m.corre(20); expect(llegan(m.guion)).toBe(0);
  });
  it("no ven a través de lo que tapa, y un paso rápido no basta", () => {
    const tapado = monta(false); tapado.corre(40); expect(tapado.v.grupos[0].alarma).toBe(false);
    const rapido = monta(); for (let i = 0; i < 6; i++) { rapido.est.ve = true; rapido.corre(1); rapido.est.ve = false; rapido.corre(3); } expect(rapido.v.grupos[0].alarma).toBe(false);
  });
  it("rotas todas, no hay refuerzos y se abre la reserva; cada una deja sin imagen su monitor", () => {
    const m = monta(), n = m.shootables.length; expect(n).toBe(3); (m.shootables[0].userData.onShot as () => void)(); expect(m.shootables).toHaveLength(2); expect(m.guion.tiene("sinOjos")).toBe(false);
    m.v.rompe(0, 1); m.v.rompe(0, 1); expect(m.guion.tiene("sinOjos")).toBe(false); m.v.rompe(0, 2); expect(m.guion.tiene("sinOjos")).toBe(true); expect(m.mudos).toEqual([0, 1]); expect(m.shootables).toHaveLength(0); m.corre(30); expect(m.v.grupos[0].alarma).toBe(false); expect(m.avisos).toHaveLength(3);
  });
});
