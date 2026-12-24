import "./fakedom"; // lienzo falso para `surfaceMat` (pinta mapas procedurales en Node)
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { PBR_ALBEDO_MEAN, PBR_DETAIL_K, PBR_SURFACE_CODE, PBR_TILE_M, applyPbrToMaterial, dropTopMip, estimatePbrVramMb, matsOld, pbrAlbedoOf, pbrDetailOf, pbrLum, pbrUrl, tagPbr, transcoderUrl, type PbrCode } from "../src/game/pbrmaterials";
import { surfaceMat, type SurfKind } from "../src/game/surfmaps";
import { kitPbrSurface } from "../src/game/hallkit";
import { genericKit } from "../src/game/themes/generic";
import { tuneMaterials } from "../src/game/gfx";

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

  it("applyPbrToMaterial pone el albedo como detalle, normal y el ORM en roughness (G), metalness (B) y ao (R) sin tocar el color", () => {
    const tex = (w = 1024, h = 1024) => { const t = new THREE.Texture(); t.image = { width: w, height: h } as never; return t; };
    const albedo = tex(), normal = tex(512, 512), orm = tex();
    const mat = new THREE.MeshStandardMaterial({ color: 0x3c4046, roughness: 0.62, metalness: 0.15 });
    applyPbrToMaterial(mat, { albedo, normal, orm }, "M01");
    expect(mat.map).toBeNull(); // (E30) el escaneo no impone su tono: entra como detalle de luminancia
    expect(pbrAlbedoOf(mat)).toBe(albedo);
    expect(pbrDetailOf(mat)!.pbrInvMean.value).toBeCloseTo(1 / pbrLum(PBR_ALBEDO_MEAN.M01), 5);
    expect(mat.normalMap).toBe(normal);
    expect(mat.roughnessMap).toBe(orm);
    expect(mat.metalnessMap).toBe(orm);
    expect(mat.aoMap).toBe(orm);
    // los escalares se conservan: surfaceOf clasifica impactos/pasos por ellos (no debe cambiar el sonido)
    expect(mat.roughness).toBe(0.62);
    expect(mat.metalness).toBe(0.15);
    expect(mat.color.getHex()).toBe(0x3c4046); // el tono lo sigue mandando el color previo
  });

  it("(E30) identidad de color: el mapa de diseño se conserva y el procedural de surfmaps pasa a tinte con su media", () => {
    const tex = () => { const t = new THREE.Texture(); t.image = { width: 8, height: 8 } as never; return t; };
    const pbr = { albedo: tex(), normal: tex(), orm: tex() };
    const design = tex(), withDesign = new THREE.MeshStandardMaterial({ map: design });
    applyPbrToMaterial(withDesign, pbr, "M01");
    expect(withDesign.map).toBe(design);
    expect(pbrDetailOf(withDesign)!.pbrTint.value.toArray()).toEqual([1, 1, 1]);
    const proc = surfaceMat(new THREE.MeshStandardMaterial({ color: 0x808890 }), "concrete", 1);
    const mean = proc.map!.userData.meanLin as number[];
    expect(proc.map!.userData.surfmap).toBe(true);
    applyPbrToMaterial(proc, pbr, "M02");
    expect(proc.map).toBeNull();
    expect(pbrDetailOf(proc)!.pbrTint.value.toArray()).toEqual(mean);
    expect(proc.color.getHex()).toBe(0x808890); // el color (y con él el sonido de impactos) no cambia
    for (const c of Object.keys(PBR_ALBEDO_MEAN) as PbrCode[]) {
      expect(pbrLum(PBR_ALBEDO_MEAN[c]), c).toBeGreaterThan(0);
      expect(PBR_DETAIL_K[c], c).toBeGreaterThan(0); expect(PBR_DETAIL_K[c], c).toBeLessThanOrEqual(1);
    }
  });

  it("(E30) aplicar dos veces el mismo material no inyecta el shader dos veces", () => {
    const tex = () => { const t = new THREE.Texture(); t.image = { width: 8, height: 8 } as never; return t; };
    const mat = new THREE.MeshStandardMaterial();
    applyPbrToMaterial(mat, { albedo: tex(), normal: tex(), orm: tex() }, "M02");
    applyPbrToMaterial(mat, { albedo: tex(), normal: tex(), orm: tex() }, "M02");
    const sh = { uniforms: {}, fragmentShader: "#include <common>\n#include <map_fragment>", vertexShader: "" } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(sh, undefined as never);
    expect(sh.fragmentShader.match(/uniform sampler2D pbrAlbedo/g)?.length).toBe(1);
  });

  it("(E30) Baja: dropTopMip deja la versión ligera (mitad de lado) de una textura comprimida", () => {
    const t = new THREE.CompressedTexture([{ data: new Uint8Array(16), width: 1024, height: 1024 }, { data: new Uint8Array(4), width: 512, height: 512 }, { data: new Uint8Array(1), width: 256, height: 256 }] as never, 1024, 1024);
    dropTopMip(t);
    expect(t.mipmaps.length).toBe(2);
    expect((t.image as { width: number }).width).toBe(512);
  });

  it("el kit del hall mapea pieza+material a superficie PBR y respeta los acentos", () => {
    expect(kitPbrSurface("suelo_modulo", "hormigon", "concrete")).toBe("suelo");
    expect(kitPbrSurface("pared_modulo", "hormigon", "concrete")).toBe("pared");
    expect(kitPbrSurface("pilar_hangar", "hormigon2", "concrete")).toBe("pared");
    expect(kitPbrSurface("viga_techo", "acero", "steel")).toBe("techo");
    expect(kitPbrSurface("pared_modulo", "acero", "steel")).toBe("metalCepillado");
    expect(kitPbrSurface("pared_modulo", "acero_pint", "painted")).toBe("metalPintado");
    expect(kitPbrSurface("contenedor_carga", "acero_pint", "painted")).toBe("chapa");
    expect(kitPbrSurface("suelo_banda", "baldosa", "tile")).toBe("suelo");
    expect(kitPbrSurface("pared_modulo", "goma", "rubber")).toBe("goma");
    for (const a of ["amarillo", "cian", "negro", "ambar", "foco"]) expect(kitPbrSurface("pared_modulo", a, "painted"), a).toBeNull();
  });

  it("tagPbr guarda superficie y repetición en el material sin tocar sus mapas", () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    tagPbr(mat, "suelo", [7.5, 17.1875]);
    expect(mat.userData.pbr).toEqual({ surface: "suelo", repeat: [7.5, 17.1875] });
    expect(mat.map).toBeNull();
  });

  it("tuneMaterials afina todos los slots PBR con tope 8 y respeta NearestFilter", () => {
    const tex = (minFilter = THREE.LinearMipmapLinearFilter) => { const t = new THREE.Texture(); t.minFilter = minFilter; return t; };
    const orm = tex(), near = tex(THREE.NearestFilter);
    const mat = new THREE.MeshStandardMaterial();
    applyPbrToMaterial(mat, { albedo: tex(), normal: tex(), orm });
    mat.emissiveMap = near;
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
    tuneMaterials(scene, 16, false); // ultra pediría 16: el tope es 8
    expect(pbrAlbedoOf(mat)!.anisotropy).toBe(8);
    expect(mat.normalMap!.anisotropy).toBe(8);
    expect(mat.roughnessMap!.anisotropy).toBe(8);
    expect(mat.metalnessMap!.anisotropy).toBe(8);
    expect(mat.aoMap!.anisotropy).toBe(8);
    expect(near.anisotropy).toBe(1); // NearestFilter (pixel art del juego) no se toca
    tuneMaterials(scene, 4, false);
    expect(pbrAlbedoOf(mat)!.anisotropy).toBe(4);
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

describe("cobertura PBR del paso 2 (superficies grandes)", () => {
  it("surfaceMat etiqueta cada tipo procedural con su superficie PBR equivalente y repetición [1, 1]", () => {
    const cases: [SurfKind, string][] = [
      ["concrete", "pared"], ["painted", "metalPintado"], ["steel", "metalCepillado"], ["tile", "suelo"],
      ["ceiling", "techo"], ["crate", "madera"], ["wood", "madera"], ["rubber", "goma"],
    ];
    for (const [kind, surface] of cases) {
      const m = surfaceMat(new THREE.MeshStandardMaterial(), kind, 1);
      expect(m.userData.pbr, kind).toEqual({ surface, repeat: [1, 1] });
      expect(m.userData.surf, kind).toEqual({ kind, tile: 1 }); // el sonido de impactos sigue clasificando por aquí
    }
  });

  it("el kit genérico etiqueta suelo/pared/techo con la repetición de sus mapas procedurales", () => {
    const kit = genericKit({ floor: "#4e545c", wall: "#5e646d", trim: 0xff4a8a, accent: 0x3fd0d8 }, "instalacion");
    const floor = kit.floor(0, 32, 24) as THREE.MeshStandardMaterial;
    expect(floor.userData.pbr).toEqual({ surface: "suelo", repeat: [5, 3.75] }); // w/6.4, d/6.4 (richFloor)
    const wall = kit.wall(0, 12, 6) as THREE.MeshStandardMaterial;
    expect(wall.userData.pbr).toEqual({ surface: "pared", repeat: [3, 1.875] }); // len/4, h/3.2 (panelTex)
    const ceil = kit.ceiling() as THREE.MeshStandardMaterial;
    expect(ceil.userData.pbr).toEqual({ surface: "techo", repeat: [4, 4] }); // repetición fija (shortcut en generic.ts)
  });
});
