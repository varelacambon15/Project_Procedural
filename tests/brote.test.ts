// 27/12 · Brote (bicho del biolaboratorio) y redondeo de los modelos de arma antiguos.
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BROTE, buildBrote } from "../src/game/brote";
import { KINDS } from "../src/game/dummies";
import { enemyModelNow } from "../src/game/enemymodels";
import { FACCIONES, familia } from "../src/game/facciones";
import { FOE_VOICES } from "../src/game/foedefs";
import { setBlockers } from "../src/game/projblock";
import { Waves, type WaveEvents } from "../src/game/waves";
import { hasKey } from "../src/i18n";
import { porPanos, redondea } from "../src/weapons/normales";

const cam = new THREE.PerspectiveCamera(), DT = 1 / 60, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function arena(yo: THREE.Vector3) {
  const onPlayerHit = vi.fn(), ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit } as unknown as WaveEvents, w = new Waves(new THREE.Scene(), [], { appendChild: () => {} } as unknown as HTMLElement, () => yo, () => {}, ev);
  return { w, onPlayerHit, pasa: (s: number) => { for (let i = 0; i < s * 60; i++) { for (const d of [...w.list]) d.update(DT, cam, 800, 600); w.update(DT); } } };
}
afterEach(() => { setBlockers([]); });

describe("Brote", () => {
  it("tiene ficha, voz, nombre en los dos idiomas, familia de bicho y vive en el biolaboratorio", () => {
    expect(KINDS.brote.shape).toBe("brote"); expect(FOE_VOICES.brote).toBeTruthy(); for (const l of ["es", "en"] as const) expect(hasKey(l, "dummy.brote")).toBe(true); expect(familia("brote")).toBe("bicho");
    expect(FACCIONES.biolab.gente.some(([k]) => k === "brote")).toBe(true); for (const [t, f] of Object.entries(FACCIONES)) if (t !== "biolab") expect(f.gente.some(([k]) => k === "brote"), t).toBe(false);
  });
  it("modelo: pisa el suelo, cabe en el presupuesto y la garganta y los pétalos son el punto débil", () => {
    const m = enemyModelNow("brote"); let tri = 0; const z: Record<string, string> = {}; m.root.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { tri += (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; z[q.name] = q.userData.zone; } });
    expect(tri).toBeLessThanOrEqual(9500); expect([z.garganta, z.petalo_1, z.carne, z.pata_1_1, z.latigo_2_3]).toEqual(["head", "head", "body", "limb", "limb"]);
    const b = new THREE.Box3().setFromObject(buildBrote()); expect(Math.abs(b.min.y)).toBeLessThan(0.05); expect(b.max.y).toBeLessThan(1.45);
  });
  it("golpea desde más lejos que una araña y avisa antes", () => {
    const a = arena(V(0, 0, 2.6)), d = a.w.spawnAt("brote", V(0, 0, 0)); expect(d.chase!.range).toBeGreaterThan(2.2); a.pasa(0.9); let aviso = 0; for (let i = 0; i < 300 && !a.onPlayerHit.mock.calls.length; i++) { a.pasa(DT); if (d.warnK > 0) aviso += DT; } expect(a.onPlayerHit).toHaveBeenCalled(); expect(aviso).toBeGreaterThan(0.45); a.w.stop();
  });
  it("se regenera si lo dejan tranquilo, y no mientras recibe daño", () => {
    const a = arena(V(0, 0, 30)), d = a.w.spawnAt("brote", V(0, 0, 0)), h = d.maxHp; d.damage(h * 0.5, null, false, d.center); a.pasa(BROTE.espera - 0.3); expect(d.health).toBeCloseTo(h * 0.5, 3); a.pasa(2.3); expect(d.health).toBeGreaterThan(h * 0.6);
    const v = d.health; d.damage(1, null, false, d.center); a.pasa(2); expect(d.health).toBeCloseTo(v - 1, 3); a.w.stop();
  });
});

describe("modelos de arma antiguos", () => {
  const tubo = () => { const g = new THREE.CylinderGeometry(0.01, 0.01, 0.2, 10, 1); g.deleteAttribute("uv"); return g; }, grietas = (g: THREE.BufferGeometry) => { const P = g.attributes.position, I = g.index!.array, k = (i: number) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, m = new Map<string, number>(); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = k(I[t + e]), b = k(I[t + (e + 1) % 3]), q = a < b ? `${a}|${b}` : `${b}|${a}`; m.set(q, (m.get(q) ?? 0) + 1); } return [...m.values()].filter((n) => n !== 2).length; };
  it("un cañón de 10 lados se redondea sin abrir grietas y una caja se queda igual", () => {
    const g = tubo(); porPanos(g, new Uint8Array(g.attributes.position.count), 0.75); const t0 = g.index!.count / 3; expect(redondea(g, 9000)).toBe(true); expect(g.index!.count / 3).toBeGreaterThan(t0 * 1.4); expect(grietas(g)).toBe(0);
    const P = g.attributes.position; let peor = 0; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)); if (r > 0.005) peor = Math.max(peor, Math.abs(r - 0.01)); } expect(peor).toBeLessThan(0.0002); // (con 10 lados rectos el error era de 0,5 mm)
    const c = new THREE.BoxGeometry(0.1, 0.1, 0.1); porPanos(c, new Uint8Array(24), 0.75); expect(redondea(c, 9000)).toBe(false); expect(c.index!.count).toBe(36);
  });
  it("la marca de metal es la misma en todo el paño", () => { const c = new THREE.BoxGeometry(0.1, 0.1, 0.1, 4, 4, 4), n = c.attributes.position.count, P = c.attributes.position, m = Uint8Array.from({ length: n }, (_, i) => (P.getX(i) > 0.02 ? 1 : 0)), z = porPanos(c, m), Q = c.attributes.position; for (let i = 0; i < z.length; i++) if (Q.getX(i) < -0.04 && Math.abs(Q.getY(i)) < 0.049) expect(z[i]).toBe(0); expect(z.some((x) => x === 1)).toBe(true); });
});
