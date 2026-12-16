// PASO 3 (16/12, segunda pasada): acabado sin subir coste. Comprueba lo que promete el módulo `acabado`:
// texturas procedurales pequeñas, cacheadas (una instancia para todo el juego) y con los ajustes antipixelado
// (sRGB, mipmaps, anisotropía); la horquilla de rugosidad/metalicidad por pieza; y que la fusión por vértice
// conserva las UV, que es lo que permite poner `map` en el material fundido. Sin WebGL ni DOM: DataTexture
// y geometrías normales de three.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ACABADO, acabadoMaterial, texturaAcabado } from "../src/game/acabado";
import { VertexPbrMaterial, mergeByVertexPbr } from "../src/game/vcmerge";

describe("PASO 3: textura procedural cacheada", () => {
  it("una instancia por familia, con sRGB, mipmaps y anisotropía", () => {
    const tela = texturaAcabado("tela"), tela2 = texturaAcabado("tela"), metal = texturaAcabado("metal");
    expect(tela).toBe(tela2); // (cacheada: no se regenera por enemigo ni por material)
    expect(metal).not.toBe(tela);
    expect([tela.image.width, tela.image.height]).toEqual([256, 256]);
    expect([metal.image.width, metal.image.height]).toEqual([128, 128]);
    for (const t of [tela, metal]) {
      expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
      expect(t.generateMipmaps).toBe(true);
      expect(t.minFilter).toBe(THREE.LinearMipmapLinearFilter);
      expect(t.anisotropy).toBeGreaterThan(1);
      expect(t.wrapS).toBe(THREE.RepeatWrapping);
    }
    // Bytes crudos en RAM (≈ lo que sube a GPU con mipmaps ×1.33): es un coste fijo, no por tipo.
    expect(tela.image.data.byteLength).toBe(256 * 256 * 4);
    expect(metal.image.data.byteLength).toBe(128 * 128 * 4);
  });

  it("mapa claro y en escala de grises: ensucia, no oscurece el traje", () => {
    for (const clase of ["tela", "metal"] as const) {
      const d = texturaAcabado(clase).image.data as Uint8Array;
      let suma = 0, min = 255, max = 0;
      for (let i = 0; i < d.length; i += 4) {
        expect(d[i]).toBe(d[i + 1]); expect(d[i + 1]).toBe(d[i + 2]); expect(d[i + 3]).toBe(255);
        suma += d[i]; min = Math.min(min, d[i]); max = Math.max(max, d[i]);
      }
      expect(suma / (d.length / 4)).toBeGreaterThan(180); // media clara (~0.75+): el color del tipo domina
      expect(max - min).toBeGreaterThan(25); // (y tiene variación real: no es un blanco plano)
    }
  });

  it("sin costura: primera y última columna enlazan con el periodo de la celosía", () => {
    // La trama de celda 1 sobre 64 nodos debe cerrar: el último texel no puede saltar contra el primero
    // en más del doble del paso medio entre columnas vecinas.
    const d = texturaAcabado("tela").image.data as Uint8Array, N = 256;
    const px = (x: number) => d[x * 4];
    let pasoMedio = 0;
    for (let x = 1; x < N; x++) pasoMedio += Math.abs(px(x) - px(x - 1));
    pasoMedio /= N - 1;
    expect(Math.abs(px(0) - px(N - 1))).toBeLessThan(pasoMedio * 2.5);
  });
});

describe("PASO 3: horquilla PBR por ranura", () => {
  it("los cinco mat_* del pack caen en metal 0,3-0,6 y rough 0,45-0,75", () => {
    for (const nombre of ["mat_traje", "mat_chaleco", "mat_oscuro", "mat_acento", "mat_visor"]) {
      const m = new THREE.MeshStandardMaterial({ name: nombre, roughness: 0.2, metalness: 0.75 });
      expect(acabadoMaterial(m), nombre).toBe(true);
      expect(m.roughness, nombre).toBeGreaterThanOrEqual(0.45);
      expect(m.roughness, nombre).toBeLessThanOrEqual(0.75);
      expect(m.metalness, nombre).toBeGreaterThanOrEqual(0.3);
      expect(m.metalness, nombre).toBeLessThanOrEqual(0.6);
      expect(m.map, nombre).toBe(texturaAcabado(ACABADO[nombre].clase)); // (misma instancia compartida)
    }
    // Los materiales del generador o de los robots no están en la tabla: intocados.
    const ajeno = new THREE.MeshStandardMaterial({ name: "primary", roughness: 0.2, metalness: 0.75 });
    expect(acabadoMaterial(ajeno)).toBe(false);
    expect(ajeno.roughness).toBe(0.2); expect(ajeno.map).toBeNull();
  });
});

describe("PASO 3: la fusión por vértice conserva las UV", () => {
  function pieza(mat: THREE.Material, g: THREE.BufferGeometry, x: number) {
    const m = new THREE.Mesh(g, mat); m.position.x = x; return m;
  }
  it("dos mallas con UV -> fundida con UV (el map del acabado necesita dónde muestrear)", () => {
    const padre = new THREE.Group();
    const a = pieza(new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.6, metalness: 0.3 }), new THREE.BoxGeometry(0.2, 0.3, 0.1), 0);
    const b = pieza(new THREE.MeshStandardMaterial({ color: 0x202020, roughness: 0.5, metalness: 0.45 }), new THREE.BoxGeometry(0.1, 0.2, 0.2), 0.4);
    padre.add(a, b);
    const f = mergeByVertexPbr([a, b], new VertexPbrMaterial());
    expect(f).not.toBeNull();
    const g = f!.geometry;
    expect(g.attributes.uv, "fusión sin UV").toBeTruthy();
    expect(g.attributes.uv.count).toBe(g.attributes.position.count);
    let min = 9, max = -9;
    for (let i = 0; i < g.attributes.uv.count; i++) { min = Math.min(min, g.attributes.uv.getX(i), g.attributes.uv.getY(i)); max = Math.max(max, g.attributes.uv.getX(i), g.attributes.uv.getY(i)); }
    expect(min).toBeGreaterThanOrEqual(0); expect(max).toBeLessThanOrEqual(1);
  });

  it("una malla sin UV -> fundida igualmente (sin UV, pero sin perder la fusión ni sus llamadas)", () => {
    const padre = new THREE.Group();
    const g1 = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const g2 = new THREE.BoxGeometry(0.2, 0.2, 0.2); g2.deleteAttribute("uv");
    const a = pieza(new THREE.MeshStandardMaterial(), g1, 0), b = pieza(new THREE.MeshStandardMaterial(), g2, 0.3);
    padre.add(a, b);
    const f = mergeByVertexPbr([a, b], new VertexPbrMaterial());
    expect(f).not.toBeNull();
    expect(f!.geometry.attributes.uv).toBeFalsy();
    expect(f!.geometry.attributes.position.count).toBe(72); // (2 cubos de 12 triángulos, no indexado)
  });
});
