// Importador de modelos de fuera (Tripo y similares): una malla fina, sin piezas ni nombres y mirando a cualquier lado, tiene
// que acabar como un arma del juego: orientada, a su medida, despiezada y dentro del presupuesto de triángulos.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error (herramientas en JS sin tipos)
import { escribirGLB, leerGLB } from "../tools/lib/glb-general.mjs";
// @ts-expect-error (herramientas en JS sin tipos)
import { cascara, empaquetar, ondular } from "../tools/lib/falso-tripo.mjs";
// @ts-expect-error (herramientas en JS sin tipos)
import { importarArma, importarHumanoide, importarObjeto, porNombre, segmentoDe } from "../tools/lib/importar.mjs";
import manifest from "../assets/weapons/manifest.json";
import { WeaponGenerator } from "../src/weapons/generator";

type V = [number, number, number];
const caja = (a: V, b: V): number[] => { const v = (i: number): V => [i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]], q = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; return q.flatMap(([i, j, k, l]) => [i, j, k, i, k, l].flatMap((n) => v(n!))); };
/** Fusil de cajas, mirando a +X: culata, cajón, guardamanos con cañón, empuñadura inclinada no hace falta, y cargador. */
const PIEZAS: Record<string, number[]> = {
  stock: caja([-0.45, -0.05, -0.02], [-0.2, 0.05, 0.02]), receiver: caja([-0.2, 0, -0.025], [0.08, 0.08, 0.025]),
  front: [...caja([0.08, 0.01, -0.022], [0.3, 0.07, 0.022]), ...caja([0.3, 0.032, -0.009], [0.46, 0.05, 0.009])], grip: caja([-0.16, -0.1, -0.014], [-0.115, 0, 0.014]), magazine: caja([-0.02, -0.15, -0.013], [0.05, 0, 0.013]),
};
const fina = (s: number[]) => ondular(cascara(s, 0.005), 0.0003), giro = [0, Math.PI / 2 + 0.03, 0], opc = { giro, escala: 1.7 };
let fundida: Buffer, partes: Buffer; beforeAll(() => { fundida = empaquetar([fina(Object.values(PIEZAS).flat())], opc); partes = empaquetar(Object.values(PIEZAS).map(fina), opc); }, 60_000);

describe("importar un arma", () => {
  for (const [caso, dame] of [["en una sola malla", () => fundida], ["separada en tripo_part_N", () => partes]] as const) it(caso, async () => {
    const r = importarArma(await leerGLB(dame()), { id: "x-t-test", tipo: "rifle", nombre: "TEST", era: "modern", accion: "automatica" }), w = r.entrada, B = w.partBounds;
    expect(w.parts.map((p: { role: string }) => p.role).sort()).toEqual(["front", "grip", "magazine", "receiver", "stock"]);
    expect(w.bounds.max[0] - w.bounds.min[0]).toBeCloseTo(0.9, 1); // (largo de un fusil, venga a la escala que venga)
    expect(B.stock.max[0]).toBeLessThan(B.front.min[0]); // boca a +X
    expect(B.magazine.max[1] - B.magazine.min[1]).toBeGreaterThan(0.1); expect(B.magazine.min[1]).toBeLessThan(B.receiver.min[1]); // derecha, no boca abajo
    expect(Math.abs(w.bounds.max[2] + w.bounds.min[2])).toBeLessThan(0.004); expect(w.triangles).toBeLessThanOrEqual(12_000); expect(r.informe.desviacionMm.p95).toBeLessThan(1.2);
    for (const a of ["boca", "pozo_cargador", "raíl_superior", "linea_mira", "raíl_inferior", "raíl_frontal"]) expect(w.anchors[a], a).toHaveLength(3); expect(w.excluded).toBeTruthy();
    const g = await leerGLB(r.glb); expect(new Set(g.mallas.map((m: { name: string }) => m.name))).toEqual(new Set(["front", "grip", "magazine", "receiver", "stock"])); for (const m of g.mallas) for (const v of m.P) expect(Number.isFinite(v)).toBe(true);
  }, 60_000);

  it("sin aprobar no cambia el botín; aprobada, sale", async () => {
    const glb = await leerGLB(partes), de = (estado?: string) => importarArma(glb, { id: "x-t-test", tipo: "rifle", nombre: "TEST", era: "modern", accion: "automatica", estado }).entrada, con = (w?: unknown) => new WeaponGenerator({ ...manifest, weapons: w ? [...manifest.weapons, w] : manifest.weapons } as never), serie = (g: WeaponGenerator) => Array.from({ length: 120 }, (_, s) => JSON.stringify(g.generate(s + 1, "rifle").parts));
    const base = serie(con()); expect(serie(con(de()))).toEqual(base); expect(serie(con(de("aprobada"))).some((p) => p.includes("x-t-test"))).toBe(true);
  }, 90_000);

  it("respeta los cortes y las piezas dados a mano", async () => {
    const r = importarArma(await leerGLB(partes), { id: "x-t-test", tipo: "rifle", cortes: { culata: -0.25 }, piezas: { tripo_part_0: "culata", tripo_part_4: "fuera" } }); expect(r.cortes.culata).toBe(-0.25); expect(r.entrada.parts.map((p: { role: string }) => p.role)).not.toContain("magazine");
    expect(porNombre("Magazine_01")).toBe("magazine"); expect(porNombre("tripo_part_3")).toBeNull();
  }, 60_000);
});

describe("lee los formatos en que exporta Tripo", () => {
  const abre = (b: Buffer) => { const n = b.readUInt32LE(12); return { j: JSON.parse(b.subarray(20, 20 + n).toString()), bin: Buffer.from(b.subarray(28 + n)) }; };
  const cierra = (j: unknown, bin: Uint8Array) => { let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 32)]); const b = Buffer.concat([Buffer.from(bin), Buffer.alloc((4 - (bin.length % 4)) % 4)]), h = Buffer.alloc(20), c = Buffer.alloc(8); h.write("glTF"); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + b.length, 8); h.writeUInt32LE(s.length, 12); h.writeUInt32LE(0x4e4f534a, 16); c.writeUInt32LE(b.length, 0); c.writeUInt32LE(0x004e4942, 4); return Buffer.concat([h, s, c, b]); };
  const P = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1], T = [0, 1, 2, 0, 2, 3, 0, 4, 5, 0, 5, 1], sopaDe = (m: { P: ArrayLike<number>; T: ArrayLike<number> }) => Array.from(m.T).flatMap((i) => [0, 1, 2].map((c) => Math.round(m.P[i * 3 + c]! * 100) / 100)), esperado = T.flatMap((i) => P.slice(i * 3, i * 3 + 3));
  const base = (vistas: unknown[], ext: string, prim: object) => ({ asset: { version: "2.0" }, extensionsUsed: [ext], extensionsRequired: [ext], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "tripo_part_0" }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, ...prim }] }], bufferViews: vistas, buffers: [{ byteLength: 0 }] as { byteLength: number }[] });

  it("meshopt", async () => {
    const E = createRequire(import.meta.url)("meshoptimizer/meshopt_encoder.js"); await E.ready;
    const v = Buffer.from(E.encodeGltfBuffer(new Uint8Array(new Float32Array(P).buffer), 6, 12, "ATTRIBUTES")), i = Buffer.from(E.encodeGltfBuffer(new Uint8Array(new Uint32Array(T).buffer), 12, 4, "TRIANGLES")), pad = Buffer.alloc((4 - (v.length % 4)) % 4), o = v.length + pad.length;
    const j = { ...base([{ buffer: 1, byteLength: 72, byteStride: 12, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: 0, byteLength: v.length, byteStride: 12, count: 6, mode: "ATTRIBUTES" } } }, { buffer: 1, byteOffset: 72, byteLength: 48, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: o, byteLength: i.length, byteStride: 4, count: 12, mode: "TRIANGLES" } } }], "EXT_meshopt_compression", {}), accessors: [{ bufferView: 0, componentType: 5126, count: 6, type: "VEC3" }, { bufferView: 1, componentType: 5125, count: 12, type: "SCALAR" }] };
    j.buffers = [{ byteLength: o + i.length }, { byteLength: 120 }]; const g = await leerGLB(cierra(j, Buffer.concat([v, pad, i]))); expect(sopaDe(g.mallas[0])).toHaveLength(36); expect([...sopaDe(g.mallas[0])].sort()).toEqual([...esperado].sort());
  });

  it("Draco", async () => {
    const f = createRequire(import.meta.url).resolve("three").replace(/build\/.*$/, "examples/jsm/libs/draco/draco_encoder.js"), m = { exports: {} as unknown }; new Function("module", "exports", "require", "__dirname", "__filename", readFileSync(f, "utf8"))(m, m.exports, createRequire(import.meta.url), dirname(f), f);
    const { D } = await new Promise<{ D: any }>((r) => (m.exports as (o: object) => { then: (f: (x: any) => void) => void })({}).then((x) => { delete x.then; r({ D: x }); })), B = new D.MeshBuilder(), M = new D.Mesh(), id = B.AddFloatAttributeToMesh(M, D.POSITION, 6, 3, new Float32Array(P)); B.AddFacesToMesh(M, 4, new Uint32Array(T)); const E = new D.Encoder(); E.SetAttributeQuantization(D.POSITION, 14); const A = new D.DracoInt8Array(), n = E.EncodeMeshToDracoBuffer(M, A), out = Buffer.alloc(n); for (let i = 0; i < n; i++) out.writeInt8(A.GetValue(i), i);
    const j = { ...base([{ buffer: 0, byteLength: n }], "KHR_draco_mesh_compression", { extensions: { KHR_draco_mesh_compression: { bufferView: 0, attributes: { POSITION: id } } } }), accessors: [{ componentType: 5126, count: 6, type: "VEC3" }, { componentType: 5125, count: 12, type: "SCALAR" }] }; j.buffers = [{ byteLength: n }];
    expect([...sopaDe((await leerGLB(cierra(j, out))).mallas[0])].sort()).toEqual([...esperado].sort());
  });

  it("normales, jerarquía y ejes del nodo", async () => {
    const b = abre(escribirGLB([{ name: "a", pos: [1, 2, 3], prims: [{ P: esperado, N: esperado.map((_, i) => (i % 3 === 2 ? 1 : 0)), mat: { name: "m" } }] }])); b.j.nodes.push({ name: "raiz", scale: [2, 2, 2], children: [0] }); b.j.scenes[0].nodes = [b.j.nodes.length - 1];
    const g = await leerGLB(cierra(b.j, b.bin)), m = g.mallas[0]; expect(m.name).toBe("a"); expect(b.j.nodes[0].translation).toEqual([1, 2, 3]); const X = Array.from(m.P as number[]).filter((_, i) => i % 3 === 0); expect([Math.min(...X), Math.max(...X)]).toEqual([0, 2]); // (los puntos se dan en el mundo; el pivote no los mueve)
  });
  it("no se traga cualquier cosa", async () => { await expect(leerGLB(Buffer.from("esto no es un modelo, es un texto"))).rejects.toThrow(); });
});

describe("importar personajes y robots", () => {
  it("reconoce los huesos de Tripo, Mixamo, Unity y Unreal", () => {
    for (const [n, s] of [["mixamorig:LeftForeArm", "mov_antebrazo izq"], ["L_Upperarm", "mov_brazo izq"], ["upperarm_r", "mov_brazo der"], ["R_Calf", "mov_espinilla der"], ["thigh_l", "mov_muslo izq"], ["RightUpLeg", "mov_muslo der"], ["Head", "mov_cabeza "], ["Spine02", "mov_torso "], ["Hips", "pelvis "], ["LeftHandIndex1", "mov_antebrazo izq"], ["LeftShoulder", "mov_torso "]] as const) { const r = segmentoDe(n); expect(`${r?.[0]} ${r?.[1] ?? ""}`, n).toBe(s); }
  });
  it("un personaje sin esqueleto se rechaza con una explicación", async () => { const g = await leerGLB(partes); expect(() => importarHumanoide(g, { id: "t" })).toThrow(/Auto Rig/); });
  it("robot: piezas móviles con pivote donde tocan el cuerpo, en el suelo y a su altura", async () => {
    const g = await leerGLB(empaquetar([fina(caja([-0.3, 0.3, -0.12], [0.3, 0.6, 0.12])), fina(caja([0.15, 0, 0.1], [0.24, 0.35, 0.18]))], { escala: 0.5 })), r = importarObjeto(g, { id: "t", tipo: "robot", alto: 1.2, moviles: { mov_pata_1: ["tripo_part_1"] } }), s = await leerGLB(r.glb), n = s.nodos.find((q: { name: string }) => q.name === "mov_pata_1");
    let lo = 9, hi = -9; for (const m of s.mallas) for (let i = 1; i < m.P.length; i += 3) { lo = Math.min(lo, m.P[i]); hi = Math.max(hi, m.P[i]); } expect(lo).toBeCloseTo(0, 1); expect(hi).toBeCloseTo(1.2, 1); expect(n.m.elements[13]).toBeGreaterThan(0.5); expect(r.informe.triangulos[1]).toBeLessThanOrEqual(3500);
    expect(() => importarObjeto(g, { id: "t", tipo: "robot", moviles: { mov_x: ["no_existe"] } })).toThrow(/no_existe/);
  }, 60_000);
});
