// E24: texturas pintadas de los kits (relieve propio, tope de claridad y UV en metros).
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ALBEDO_CAP, adoptPainted, dressPainted, metricUV, paintedLum, paintedTex, tileNoise } from "../src/game/paintedtex";
import { RAID_THEMES } from "../src/game/raidgen";
import { kitFor } from "../src/game/themes";

/** Textura de color liso con lectura de píxeles real (el lienzo falso no la tiene). */
function flat(v: number) {
  const n = 8, data = new Uint8ClampedArray(n * n * 4).fill(v);
  const c = { width: n, height: n, getContext: () => ({ getImageData: () => ({ data }) }) } as unknown as HTMLCanvasElement;
  const t = new THREE.Texture(); t.image = c; adoptPainted(t, c, 2); return t;
}

describe("paintedtex", () => {
  it("todos los kits de tema usan filtro lineal con mipmaps y relieve propio (nada de píxeles gordos)", () => {
    for (const th of RAID_THEMES) {
      const kit = kitFor(th.id, { floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 });
      const mats = [...Array(kit.floorVariants).keys()].map((v) => kit.floor(v, 20, 20)).concat([...Array(kit.wallVariants).keys()].map((v) => kit.wall(v, 20, 5))) as THREE.MeshStandardMaterial[];
      for (const m of mats) {
        if (!m.map) continue;
        expect(m.map.magFilter, th.id).toBe(THREE.LinearFilter);
        expect(m.map.minFilter, th.id).toBe(THREE.LinearMipmapLinearFilter);
        expect(paintedLum(m.map), th.id).not.toBeNull(); // el clon con otra repetición comparte la ficha
        expect(dressPainted(m, ALBEDO_CAP.wall)).toBe(true);
        expect(m.normalMap!.repeat.toArray()).toEqual(m.map.repeat.toArray());
      }
    }
  });
  it("tope de claridad: baja lo que se quemaría, no toca lo oscuro y conserva el tono", () => {
    const hot = new THREE.MeshStandardMaterial({ map: flat(240) }), dark = new THREE.MeshStandardMaterial({ map: flat(60) });
    dressPainted(hot, ALBEDO_CAP.floor); dressPainted(dark, ALBEDO_CAP.floor);
    expect(hot.color.r * paintedLum(hot.map)!).toBeCloseTo(ALBEDO_CAP.floor, 3);
    expect(hot.color.r).toBeCloseTo(hot.color.b, 6);
    expect(dark.color.r).toBe(1);
  });
  it("un mapa que no es pintado se deja para el vestido genérico", () => {
    const m = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    expect(dressPainted(m, 0.3)).toBe(false); expect(m.normalMap).toBeNull();
  });
  it("metricUV: misma densidad en un plano de 34 m y en uno de 110 m", () => {
    const span = (g: THREE.BufferGeometry) => { const u = g.attributes.uv; let mu = 0, mv = 0; for (let i = 0; i < u.count; i++) { mu = Math.max(mu, u.getX(i)); mv = Math.max(mv, u.getY(i)); } return [mu, mv]; };
    const a = span(metricUV(new THREE.PlaneGeometry(34, 30), [48, 110])), b = span(metricUV(new THREE.PlaneGeometry(48, 110), [48, 110]));
    expect(a[0] / 34).toBeCloseTo(b[0] / 48, 6); expect(a[1] / 30).toBeCloseTo(b[1] / 110, 6);
    const box = metricUV(new THREE.BoxGeometry(2, 3, 4), [1, 1]).attributes.uv; // ±x: 4 × 3 m
    expect(Math.max(box.getX(0), box.getX(1))).toBeCloseTo(4, 6);
  });
  it("tileNoise repite sin costura y no se sale de ±1", () => {
    const f = tileNoise(5, 9);
    for (let i = 0; i < 40; i++) { const t = i / 40; expect(f(0, t)).toBeCloseTo(f(1, t), 6); expect(Math.abs(f(t, 0.3))).toBeLessThanOrEqual(1); }
  });
});
