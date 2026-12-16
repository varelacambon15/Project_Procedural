import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { PBR_SURFACE_CODE, PBR_TILE_M, applyPbrToMaterial, estimatePbrVramMb, matsOld, pbrUrl, transcoderUrl, type PbrCode } from "../src/game/pbrmaterials";

const manifest = JSON.parse(readFileSync(new URL("../tools/materials/manifest.json", import.meta.url), "utf8")) as {
  materials: { id: string; tile_m: [number, number] }[];
};

describe("materiales PBR KTX2 (carga)", () => {
  it("cada superficie enlaza a un código del manifiesto con su tile_m", () => {
    const byCode = new Map(manifest.materials.map((m) => [m.id.split("_")[0], m] as const));
    for (const code of Object.values(PBR_SURFACE_CODE)) {
      expect(byCode.has(code), code).toBe(true);
      expect(PBR_TILE_M[code as PbrCode]).toEqual(byCode.get(code)!.tile_m);
    }
    expect(PBR_SURFACE_CODE.suelo).toBe("M01");
    expect(PBR_SURFACE_CODE.pared).toBe("M02");
    expect(PBR_SURFACE_CODE.techo).toBe("M03");
    expect(PBR_SURFACE_CODE.madera).toBe("M10");
  });

  it("las URLs son locales (materials/ y basis/, sin CDN)", () => {
    expect(pbrUrl("M01", "albedo")).toMatch(/materials\/M01\/M01_albedo\.ktx2$/);
    expect(pbrUrl("M02", "orm")).toMatch(/materials\/M02\/M02_orm\.ktx2$/);
    expect(transcoderUrl()).toMatch(/basis\/$/);
    expect(pbrUrl("M01", "albedo")).not.toMatch(/^https?:/);
  });

  it("?mats=old activa el material anterior; cualquier otra cosa, PBR", () => {
    expect(matsOld("?mats=old")).toBe(true);
    expect(matsOld("?foo=1&mats=old")).toBe(true);
    expect(matsOld("?mats=new")).toBe(false);
    expect(matsOld("")).toBe(false);
  });

  it("applyPbrToMaterial pone albedo/normal y el ORM en roughness (G), metalness (B) y ao (R) sin tocar el color", () => {
    const tex = (w = 1024, h = 1024) => { const t = new THREE.Texture(); t.image = { width: w, height: h } as never; return t; };
    const albedo = tex(), normal = tex(512, 512), orm = tex();
    const mat = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.62, metalness: 0.15 });
    applyPbrToMaterial(mat, { albedo, normal, orm });
    expect(mat.map).toBe(albedo);
    expect(mat.normalMap).toBe(normal);
    expect(mat.roughnessMap).toBe(orm);
    expect(mat.metalnessMap).toBe(orm);
    expect(mat.aoMap).toBe(orm);
    expect(mat.roughness).toBe(1);
    expect(mat.metalness).toBe(1);
    expect(mat.color.getHex()).toBe(0x3c4046); // el tono lo sigue mandando el color previo
  });

  it("la estimación de VRAM cuenta el ORM una sola vez y suma mipmaps", () => {
    const tex = (w: number, h: number) => { const t = new THREE.Texture(); t.image = { width: w, height: h } as never; return t; };
    const orm = tex(1024, 1024);
    const mat = new THREE.MeshStandardMaterial();
    applyPbrToMaterial(mat, { albedo: tex(1024, 1024), normal: tex(512, 512), orm });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
    const { mb, textures } = estimatePbrVramMb(scene);
    // albedo BC1 0,5 B/px + normal BC5 1 B/px + orm BC1 0,5 B/px, ×4/3 por mipmaps
    const expected = ((1024 * 1024 * 0.5 + 512 * 512 * 1 + 1024 * 1024 * 0.5) * (4 / 3)) / 1e6;
    expect(textures).toBe(3);
    expect(mb).toBeCloseTo(expected, 3);
  });
});
