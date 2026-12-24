// Nightcity sana (carril D): el atrezo fijo de nightcity.ts cumple en datos lo que declara.
// Construcción real con THREE + stub DOM (fakedom, como temas-completos); el consumidor es
// world.ts:950 (dims), 974 (visible solo de noche) y 992 (recoloca keyLights[0..3]).
// nightcity no es tema elegible (informe temas-completos): aquí solo datos de la pieza.
import "./fakedom";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { buildNightCity, type NightCity } from "../src/game/nightcity";
import { settings } from "../src/game/settings";

const DIMS = { W: 48, FRONT: -82, BACK: 4.5, H: 7.5 }; // world.ts:85 + llamada world.ts:950
const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), "utf8");
function build(): NightCity {
  return buildNightCity(new THREE.Scene(), DIMS);
}
const ser = (l: NightCity["spots"]) => l.map((s) => [s.pos.x, s.pos.y, s.pos.z, s.color, s.power]);

describe("nightcity sana: contrato e ids", () => {
  it("devuelve el grupo nightcity en escena, las dos texturas y update; un solo nombre", () => {
    const scene = new THREE.Scene();
    const city = buildNightCity(scene, DIMS);
    expect(city.group.name).toBe("nightcity"); // 38
    expect(scene.children).toContain(city.group);
    expect(city.wallMap).toBeInstanceOf(THREE.Texture); // 13-14
    expect(city.floorMap).toBeInstanceOf(THREE.Texture);
    expect(city.wallMap).not.toBe(city.floorMap);
    expect(typeof city.update).toBe("function"); // 19
    const named: string[] = [];
    city.group.traverse((o) => { if (o.name) named.push(o.name); });
    // nightcity.ts solo nombra el grupo (38); LumBatch nombra sus dos mallas de lote (lummesh.ts:200) — cada nombre, una vez
    expect(named).toEqual(["nightcity", "lum_lens", "lum_halo"]);
    expect(new Set(named).size).toBe(named.length);
  });

  it("fuentes: semilla fija (37), suelo de titileo (367) y TOP=15 (312) están declarados", () => {
    const t = src("nightcity.ts");
    expect(t).toContain("rng(20261113)");
    expect(t).toContain("nunca por debajo de 0.6");
    expect(t).toContain("settings.reduceFlash");
    expect(t).toContain("const TOP = 15");
    expect(t.split(/\r?\n/).slice(0, 291).join("\n")).not.toContain("Math.random"); // construcción sin azar (22)
  });
});

describe("nightcity sana: spots y keyLights", () => {
  it("23 spots con campos obligatorios válidos y dentro de los muros (142,244,278,308)", () => {
    const city = build();
    expect(city.spots.length).toBe(23); // 13 neones (150-163) + 7 sodio (241) + 1 foco (278) + 2 pilares (308)
    for (const s of city.spots) {
      expect([s.pos.x, s.pos.y, s.pos.z].every(Number.isFinite)).toBe(true);
      expect(Number.isInteger(s.color) && s.color >= 0 && s.color <= 0xffffff).toBe(true);
      expect(s.power).toBeGreaterThan(0);
      expect(Math.abs(s.pos.x)).toBeLessThanOrEqual(DIMS.W / 2); // muros L/R (149) y sodio (244) hacia dentro
      expect(s.pos.y).toBeGreaterThanOrEqual(0);
      expect(s.pos.y).toBeLessThanOrEqual(DIMS.H);
      expect(s.pos.z).toBeGreaterThanOrEqual(DIMS.FRONT);
    }
    // 5 spots del hall tras el borde del recinto (BACK=4.5): rótulos 158/163 y sodio 241 en los muros del hall (world.ts:175,179)
    expect(city.spots.filter((s) => s.pos.z > DIMS.BACK).map((s) => s.pos.z).sort((a, b) => a - b)).toEqual([6, 9, 10, 14, 16]);
  });

  it("keyLights: las 8 declaradas (17), subconjunto de spots, a más de 9 m y en orden de potencia", () => {
    const city = build();
    expect(city.keyLights.length).toBe(8);
    for (const k of city.keyLights) expect(city.spots).toContain(k); // 354-359: mismas referencias
    let min = Infinity;
    for (let i = 0; i < city.keyLights.length; i++)
      for (let j = i + 1; j < city.keyLights.length; j++) min = Math.min(min, city.keyLights[i].pos.distanceTo(city.keyLights[j].pos));
    expect(min).toBeGreaterThan(9); // 353,357 — hoy 10 (sodio z6/z16)
    const powers = city.keyLights.map((k) => k.power);
    expect(powers).toEqual([...powers].sort((a, b) => b - a));
  });

  it("la luna cae dentro de la esfera de cielo declarada (74,87)", () => {
    const city = build();
    let skyR = 0, moonD = 0;
    city.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry instanceof THREE.SphereGeometry) skyR = Math.max(skyR, mesh.geometry.parameters.radius);
      if (mesh.isMesh && mesh.position.length() > 0 && mesh.position.z === -200) moonD = mesh.position.length();
    });
    expect(skyR).toBe(240);
    expect(moonD).toBeGreaterThan(0);
    expect(moonD).toBeLessThan(skyR);
  });
});

describe("nightcity sana: determinismo y titileo", () => {
  it("dos construcciones son idénticas en spots, keyLights y árbol (semilla 22,37)", () => {
    const a = build(), b = build();
    expect(ser(a.spots)).toEqual(ser(b.spots));
    expect(ser(a.keyLights)).toEqual(ser(b.keyLights));
    const tree = (c: NightCity) => {
      const out: string[] = [];
      c.group.traverse((o) => out.push(`${o.type}@${o.position.x.toFixed(6)},${o.position.y.toFixed(6)},${o.position.z.toFixed(6)}`));
      return out;
    };
    expect(tree(a)).toEqual(tree(b));
  });

  it("el titileo baja solo a 0.6 con reduceFlash apagado y vuelve a 1 con el ajuste (366-367)", () => {
    const city = build();
    const mats = new Set<THREE.MeshBasicMaterial>();
    city.group.traverse((o) => {
      const mm = (o as THREE.Mesh).material;
      for (const m of Array.isArray(mm) ? mm : mm ? [mm] : [])
        if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial && m.transparent && m.opacity === 1) mats.add(m as THREE.MeshBasicMaterial);
    });
    expect(mats.size).toBeGreaterThanOrEqual(13); // las 13 láminas de neón (139) + fijos transparentes a 1
    const prev = settings.reduceFlash;
    let min = 1, sawFloor = false;
    settings.reduceFlash = false;
    for (let i = 0; i < 3000; i++) {
      city.update(0.05);
      for (const m of mats) { min = Math.min(min, m.opacity); if (m.opacity === 0.6) sawFloor = true; }
    }
    expect(min).toBeGreaterThanOrEqual(0.6);
    expect(sawFloor).toBe(true);
    settings.reduceFlash = true;
    city.update(0.05);
    for (const m of mats) expect(m.opacity).toBe(1);
    settings.reduceFlash = prev;
  });
});

describe("nightcity sana: el consumidor (solo lectura)", () => {
  it("world monta la pieza con BACK local 4.5, la enseña de noche y recoloca 4 luces", () => {
    const w = src("world.ts");
    expect(w).toContain("buildNightCity(rg as unknown as THREE.Scene, { W, FRONT, BACK: 4.5, H })"); // 950
    expect(w).toContain("city.group.visible = on"); // 974: 'solo se ve de noche' (nightcity.ts:4)
    expect(w).toContain("i >= 2 && i < 6 ? city.keyLights[i - 2]"); // 992: keyLights[0..3] en las 4 del campo
    expect(w).toContain("if (night) city.update(dt)"); // 1052
  });

  it("los edificios de la cabecera están anulados a propósito (114-115), no se miden como faltantes", () => {
    const t = src("nightcity.ts");
    expect(t).toContain("(sin edificios alrededor");
    expect(t).toContain("void building;");
  });
});
