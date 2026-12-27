import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { golpeCurve } from "../src/game/anim";
import { VIAJE_PALANCA, partir, tapa } from "../src/game/corredera";
import { TRACKS, conPalanca } from "../src/game/vmtracks";

const area = (p: ArrayLike<number>) => { const v = (i: number) => new THREE.Vector3(p[i], p[i + 1], p[i + 2]); let s = 0; for (let i = 0; i < p.length; i += 9) { const a = v(i); s += v(i + 3).sub(a).cross(v(i + 6).sub(a)).length() / 2; } return s; };

describe("mecanismos de disparo", () => {
  it("el golpe sale cerrado, llega atrás del todo y vuelve a cerrar", () => {
    expect(golpeCurve(0)).toBeCloseTo(0, 5); expect(golpeCurve(1)).toBeCloseTo(0, 5); expect(golpeCurve(3)).toBeCloseTo(0, 5);
    const v = Array.from({ length: 101 }, (_, i) => golpeCurve(i / 100)), tope = Math.max(...v); expect(tope).toBeGreaterThan(0.97); expect(tope).toBeLessThanOrEqual(1.0001);
    expect(v.indexOf(tope)).toBeLessThan(50); // atrás más rápido que la vuelta
  });
  it("partir un cajón no pierde ni inventa superficie", () => {
    const g = new THREE.BoxGeometry(0.2, 0.05, 0.03).toNonIndexed().attributes.position.array as Float32Array, r = partir(g, [], 1, 0.01);
    expect(area(r.si[0])).toBeGreaterThan(0); expect(area(r.si[0]) + area(r.no[0])).toBeCloseTo(area(g), 6);
    expect(tapa(r.borde, 1).length).toBeGreaterThan(0); // el corte se cierra
  });
  it("en vacío la palanca está atrás hasta que la mano la suelta", () => {
    const base = TRACKS.rifle.reloadEmpty!, tr = conPalanca(base, VIAJE_PALANCA); expect(conPalanca(base, VIAJE_PALANCA)).toBe(tr);
    const suelta = tr.slide!.find((k) => k.v === 0)!.t, ase = tr.left!.filter((k) => k.v.at === "charge" && k.v.hand === "grab").map((k) => k.t);
    expect(ase.length).toBeGreaterThan(1); expect(Math.max(...ase)).toBeLessThan(suelta); expect(tr.left!.every((k, i, l) => !i || k.t >= l[i - 1].t)).toBe(true);
  });
});
