import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GADGET_MODEL_ALIAS, GADGET_MODEL_MISSING, GADGET_MODEL_SIZE, deployScale, deployTime, fitScale, gadgetModelUrl, loadGadgetModel, preloadGadgetModel } from "../src/game/gadgetmodel";
import { GadgetFx, GADGET_KINDS_MODEL, type GadgetHooks } from "../src/game/gadgetfx";
import { GADGET_KINDS, makeGadget, type GadgetKind } from "../src/game/gadgets";

// El GLTFLoader carga con `new Request(...)` y `fetch`: en Node se sirven los assets desde el disco y las rutas
// relativas se resuelven contra un origen local ficticio (mismo patrón que tests/sentry_model.test.ts).
const root = resolve(__dirname, ".."), realFetch = globalThis.fetch, RealRequest = globalThis.Request;
const absolute = (u: string) => (/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : new URL(u, "http://localhost/").href);
globalThis.Request = class extends RealRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) { super(typeof input === "string" ? absolute(input) : input, init); }
} as typeof Request;
globalThis.ProgressEvent ??= class extends Event { lengthComputable = false; loaded = 0; total = 0; constructor(type: string, init?: { lengthComputable?: boolean; loaded?: number; total?: number }) { super(type); Object.assign(this, init); } } as unknown as typeof ProgressEvent;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = absolute(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (!url.startsWith("http://localhost/")) return realFetch(input as RequestInfo, init);
  const buf = await readFile(resolve(root, "assets", url.replace(/^http:\/\/localhost\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "model/gltf-binary" } });
}) as typeof fetch;

// Los 4 equipos nuevos de `fcd5216`: presupuesto, pivotes `mov_*` y rango de mallas/materiales.
const NUEVOS = {
  drone: { triMax: 3000, movs: ["mov_rotor_l", "mov_rotor_r", "mov_torreta"], mallas: [4, 6], mats: [2, 4] },
  healgen: { triMax: 3000, movs: ["mov_nucleo"], mallas: [1, 80], mats: [1, 8] },
  dampener: { triMax: 3000, movs: ["mov_anillo"], mallas: [1, 80], mats: [1, 8] },
  suppress: { triMax: 3000, movs: ["mov_torreta", "mov_canones"], mallas: [1, 80], mats: [1, 8] },
} as const;
type GlbJson = {
  nodes?: { name?: string; children?: number[] }[];
  meshes?: { primitives: { indices?: number; attributes: Record<string, number> }[] }[];
  accessors?: { count: number }[];
  materials?: { name?: string; pbrMetallicRoughness?: unknown }[];
  images?: unknown[]; textures?: unknown[]; cameras?: unknown[];
  extensionsUsed?: string[];
};
/** JSON del contenedor GLB (cabecera + chunk JSON), sin pasar por Three. */
function glbJson(kind: string): GlbJson {
  const buf = readFileSync(resolve(__dirname, "..", "assets", "equipo3d", `${kind}.glb`));
  expect(buf.readUInt32LE(0), kind).toBe(0x46546c67); // 'glTF'
  expect(buf.readUInt32LE(4), kind).toBe(2);
  expect(buf.readUInt32LE(8), kind).toBe(buf.length);
  expect(buf.readUInt32LE(16), kind).toBe(0x4e4f534a); // chunk JSON
  return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString("utf8")) as GlbJson;
}

const KINDS = Object.keys(GADGET_KINDS) as GadgetKind[];
const finite = (v: number) => Number.isFinite(v);

describe("modelos GLB del equipamiento", () => {
  it("deployScale está acotada, termina en 1 exacto y no produce NaN", () => {
    for (const kind of KINDS) {
      const dur = deployTime(kind);
      expect(dur).toBeGreaterThanOrEqual(0.3);
      expect(dur).toBeLessThanOrEqual(0.6);
      for (let i = 0; i <= 40; i++) {
        const st = deployScale(kind, (dur * i) / 40);
        for (const v of [st.sx, st.sy, st.sz, st.y]) expect(finite(v)).toBe(true);
        for (const v of [st.sx, st.sy, st.sz]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1.2); }
        expect(st.y).toBeGreaterThanOrEqual(0); expect(st.y).toBeLessThanOrEqual(0.1);
      }
      expect(deployScale(kind, dur)).toEqual({ sx: 1, sy: 1, sz: 1, y: 0, done: true });
      expect(deployScale(kind, dur * 10)).toEqual({ sx: 1, sy: 1, sz: 1, y: 0, done: true });
    }
    // Entradas raras: negativas o NaN no rompen (arrancan en el estado inicial).
    expect(deployScale("turret", -2).sy).toBe(0);
    expect(finite(deployScale("mine", NaN).y)).toBe(true);
  });

  it("cada despliegue crece en su eje (turret Y, shield X/Y) y la mina cae de forma monótona", () => {
    const dur = deployTime("turret");
    for (let i = 1; i <= 30; i++) expect(deployScale("turret", (dur * i) / 30).sy).toBeGreaterThanOrEqual(deployScale("turret", (dur * (i - 1)) / 30).sy);
    const sd = deployTime("shield");
    for (let i = 1; i <= 30; i++) {
      const a = deployScale("shield", (sd * (i - 1)) / 30), b = deployScale("shield", (sd * i) / 30);
      expect(b.sx).toBeGreaterThanOrEqual(a.sx); expect(b.sy).toBeGreaterThanOrEqual(a.sy);
    }
    const md = deployTime("mine");
    for (let i = 1; i <= 30; i++) expect(deployScale("mine", (md * i) / 30).y).toBeLessThanOrEqual(deployScale("mine", (md * (i - 1)) / 30).y);
  });

  it("la cúpula crece en onda (sobreimpulso leve) y vuelve al tamaño exacto", () => {
    const dur = deployTime("dome");
    let peak = 0;
    for (let i = 0; i <= 50; i++) peak = Math.max(peak, deployScale("dome", (dur * i) / 50).sx);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(1.1);
  });

  it("un id inexistente no rompe la carga: devuelve null", async () => {
    await expect(loadGadgetModel("no-existe" as GadgetKind)).resolves.toBeNull();
    await expect(loadGadgetModel("" as GadgetKind)).resolves.toBeNull();
  });

  it("cada tipo con modelo apunta a un GLB existente en assets/equipo3d (sin 404)", () => {
    const assetExists = (url: string) => existsSync(new URL(`../assets/equipo3d/${url.replace("./equipo3d/", "")}`, import.meta.url));
    for (const kind of GADGET_KINDS_MODEL) {
      const url = gadgetModelUrl(kind); if (GADGET_MODEL_MISSING.includes(kind)) { expect(url, kind).toBeNull(); continue; } // (hechos por código: el hacha)
      expect(url, kind).not.toBeNull();
      expect(assetExists(url!), `${kind} -> ${url}`).toBe(true);
    }
    for (const kind of KINDS) {
      const url = gadgetModelUrl(kind);
      if (url) expect(assetExists(url), kind).toBe(true);
    }
    // Alias semánticos: gancho doble reutiliza hook.glb y el muro reutiliza shield.glb.
    expect(gadgetModelUrl("hook2")).toBe("./equipo3d/hook.glb");
    expect(gadgetModelUrl("barrier")).toBe("./equipo3d/shield.glb");
    expect(GADGET_MODEL_ALIAS).toEqual({ hook2: "hook", barrier: "shield" });
    // Los 4 equipos nuevos ya tienen GLB propio: en precarga, con URL y fuera de la lista de faltantes.
    expect([...GADGET_MODEL_MISSING]).toEqual(["axe", "magshield"]);
    for (const kind of Object.keys(NUEVOS) as GadgetKind[]) {
      expect(gadgetModelUrl(kind), kind).toBe(`./equipo3d/${kind}.glb`);
      expect(GADGET_KINDS_MODEL, kind).toContain(kind);
    }
    for (const kind of GADGET_MODEL_MISSING) {
      expect(gadgetModelUrl(kind), kind).toBeNull();
      if (kind === "axe") expect(GADGET_KINDS_MODEL, kind).toContain(kind); // (se hace por código y se prepara igual; el escudo magnético no despliega nada)
    }
  });

  it("el respaldo primitiva sigue sin pedir nada por red para ids desconocidos", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("sin red")));
    vi.stubGlobal("fetch", fetchSpy);
    try {
      for (const kind of ["no-existe", ""] as GadgetKind[]) {
        preloadGadgetModel(kind);
        await expect(loadGadgetModel(kind)).resolves.toBeNull();
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });

  it("los 4 GLB nuevos son contenedores GLB válidos, con sus pivotes mov_*, sin texturas ni luces y bajo presupuesto", () => {
    for (const kind of Object.keys(NUEVOS) as (keyof typeof NUEVOS)[]) {
      const spec = NUEVOS[kind], j = glbJson(kind);
      const names = (j.nodes ?? []).map((n) => n.name ?? "");
      for (const n of spec.movs) expect(names, `${kind}:${n}`).toContain(n);
      // Presupuesto del equipamiento (24/12: el dron pasa a cuadricóptero de Tripo, de 1.200 a 3.000 tris y de 3 a 4 materiales).
      expect(names.length, kind).toBeGreaterThanOrEqual(spec.mallas[0]);
      expect(names.length, kind).toBeLessThanOrEqual(spec.mallas[1]);
      expect((j.materials ?? []).length, kind).toBeGreaterThanOrEqual(spec.mats[0]);
      expect((j.materials ?? []).length, kind).toBeLessThanOrEqual(spec.mats[1]);
      for (const m of j.materials ?? []) expect(m.pbrMetallicRoughness, `${kind}:${m.name}`).toBeTruthy();
      let tris = 0;
      for (const m of j.meshes ?? []) for (const p of m.primitives) {
        tris += (p.indices !== undefined ? j.accessors![p.indices].count : j.accessors![p.attributes.POSITION].count) / 3;
      }
      expect(Number.isInteger(tris), kind).toBe(true);
      expect(tris, kind).toBeGreaterThan(0);
      expect(tris, kind).toBeLessThanOrEqual(spec.triMax);
      // Sin imágenes, texturas, cámaras ni luces.
      expect(j.images ?? [], kind).toHaveLength(0);
      expect(j.textures ?? [], kind).toHaveLength(0);
      expect(j.cameras ?? [], kind).toHaveLength(0);
      expect((j.extensionsUsed ?? []).includes("KHR_lights_punctual"), kind).toBe(false);
    }
    // `mov_canones` va colgado de `mov_torreta` (apunta con la torreta y se anima como hijo).
    const sup = glbJson("suppress"), nodes = sup.nodes ?? [];
    const tor = nodes.findIndex((n) => n.name === "mov_torreta"), can = nodes.findIndex((n) => n.name === "mov_canones");
    expect(tor).toBeGreaterThanOrEqual(0); expect(can).toBeGreaterThanOrEqual(0);
    expect(nodes[tor].children ?? []).toContain(can);
  });

  it("los 4 GLB nuevos cargan con GLTFLoader con su escala, origen y orientación", async () => {
    for (const kind of Object.keys(NUEVOS) as (keyof typeof NUEVOS)[]) {
      const g = await loadGadgetModel(kind);
      expect(g, kind).not.toBeNull();
      g!.updateMatrixWorld(true);
      for (const n of NUEVOS[kind].movs) expect(g!.getObjectByName(n), `${kind}:${n}`).toBeTruthy();
      const box = new THREE.Box3().setFromObject(g!), size = box.getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.y, size.z), kind).toBeCloseTo(GADGET_MODEL_SIZE[kind], 3);
      expect(finite(box.min.y) && finite(size.y), kind).toBe(true);
      if (kind === "drone") {
        // Vuela: origen en el centro del casco (media altura por encima y por debajo del pivote).
        expect(Math.abs(box.min.y + box.max.y), kind).toBeLessThan(0.02);
        expect(size.y, kind).toBeLessThan(Math.min(size.x, size.z)); // silueta de manta, más ancha que alta
        // Morro/lente y torreta hacia +X (el juego la gira con rotation.y = atan2(-dz, x)).
        const tor = g!.getObjectByName("mov_torreta")!.getWorldPosition(new THREE.Vector3());
        expect(tor.x, kind).toBeGreaterThan(0.1);
        // Los rotores quedan a izquierda/derecha (eje Z), a la misma altura y a lo largo del cuerpo.
        const l = g!.getObjectByName("mov_rotor_l")!.getWorldPosition(new THREE.Vector3());
        const r = g!.getObjectByName("mov_rotor_r")!.getWorldPosition(new THREE.Vector3());
        expect(Math.sign(l.z)).toBe(-Math.sign(r.z));
        expect(Math.abs(l.x - r.x), kind).toBeLessThan(0.05);
        expect(Math.abs(l.y - r.y), kind).toBeLessThan(0.02);
      } else {
        // En el suelo: la base se apoya en y = 0 (sin hundirse).
        expect(box.min.y, kind).toBeGreaterThanOrEqual(-0.05);
        expect(box.min.y, kind).toBeLessThan(0.02);
      }
    }
  });

  it("fitScale es segura: ni 0, ni NaN, ni infinito", () => {
    const sizes = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1e-9, 0, 0), new THREE.Vector3(0.5, 2, 1), new THREE.Vector3(NaN, 1, 1)];
    for (const size of sizes) for (const target of [0, -3, NaN, Infinity, 0.5, 5]) {
      const k = fitScale(size, target);
      expect(finite(k)).toBe(true); expect(k).toBeGreaterThan(0);
    }
    expect(fitScale(new THREE.Vector3(0.5, 2, 1), 4)).toBeCloseTo(2);
    expect(fitScale(new THREE.Vector3(0, 0, 0), 2)).toBe(1);
    for (const kind of KINDS) { expect(finite(GADGET_MODEL_SIZE[kind])).toBe(true); expect(GADGET_MODEL_SIZE[kind]).toBeGreaterThan(0); }
  });

  it("los 4 equipos nuevos tienen su miniatura 2D en assets/equipo", () => {
    for (const kind of Object.keys(NUEVOS)) {
      const png = readFileSync(resolve(__dirname, "..", "assets", "equipo", `${kind}.png`));
      expect(png.subarray(1, 4).toString("ascii"), kind).toBe("PNG");
      expect(png.length, kind).toBeGreaterThan(1000);
    }
  });

  it("los pivotes nuevos se animan mientras el equipo está activo y el objeto se retira al acabar", async () => {
    // Escena mínima con el GLB ya cargado en caché (sin render): se inspeccionan los nodos `mov_*` tras `update`.
    const setup = (kind: GadgetKind) => {
      const scene = new THREE.Scene(), feet = new THREE.Vector3(0, 0, 0);
      const hooks: GadgetHooks = {
        enemies: () => [], onHit: () => undefined, colliders: [], shootables: [],
        view: () => ({ eye: new THREE.Vector3(0, 1.5, 2), dir: new THREE.Vector3(0, 0, -1) }),
        feet: () => feet, lunge: () => undefined, launch: () => undefined, refill: () => undefined,
        boost: () => undefined, slowTime: () => undefined, moveDir: () => null, teleport: () => undefined,
        sound: () => undefined, heal: () => undefined,
      };
      return { scene, fx: new GadgetFx(scene, hooks), g: makeGadget(1, kind, "comun") };
    };

    // Dron: rotores en contragiro sobre su eje Y local (misma convención que los rotores enemigos).
    const d = setup("drone"); await loadGadgetModel("drone");
    expect(d.fx.use(d.g)).toBe(true);
    const drone = d.scene.children[0], rl = drone.getObjectByName("mov_rotor_l"), rr = drone.getObjectByName("mov_rotor_r");
    expect(rl && rr).toBeTruthy();
    d.fx.update(0.1);
    expect(rl!.rotation.y).toBeCloseTo(3.2, 4);
    expect(rr!.rotation.y).toBeCloseTo(-3.2, 4);
    d.fx.update(20);
    expect(d.scene.children).toHaveLength(0);

    // Dampener: el anillo inclinado precesa sobre Y y la raíz sigue su giro de siempre.
    const a = setup("dampener"); await loadGadgetModel("dampener");
    expect(a.fx.use(a.g)).toBe(true);
    const damp = a.scene.children[0], ring = damp.getObjectByName("mov_anillo");
    expect(ring).toBeTruthy();
    a.fx.update(0.1);
    expect(ring!.rotation.y).toBeCloseTo(0.22, 4);
    expect(damp.rotation.y).toBeCloseTo(0.04, 4);
    a.fx.update(20);
    expect(a.scene.children).toHaveLength(0);

    // Healgen: el núcleo gira y late entre 0,93 y 1,07 de escala (sin luces nuevas).
    const h = setup("healgen"); await loadGadgetModel("healgen");
    expect(h.fx.use(h.g)).toBe(true);
    const heal = h.scene.children[0], nuc = heal.getObjectByName("mov_nucleo");
    expect(nuc).toBeTruthy();
    h.fx.update(0.1);
    expect(nuc!.rotation.y).toBeCloseTo(0.18, 4);
    const s1 = nuc!.scale.x;
    h.fx.update(0.1);
    expect(nuc!.rotation.y).toBeCloseTo(0.36, 4);
    const s2 = nuc!.scale.x;
    expect(s1).toBeGreaterThan(0.93); expect(s1).toBeLessThan(1.07);
    expect(s2).toBeGreaterThan(0.93); expect(s2).toBeLessThan(1.07);
    expect(Math.abs(s2 - s1)).toBeGreaterThan(0.01);
    h.fx.update(20);
    expect(h.scene.children).toHaveLength(0);

    // Suppress: el tambor de cañones gira sobre su eje X local (hereda el yaw de mov_torreta).
    const s = setup("suppress"); await loadGadgetModel("suppress");
    expect(s.fx.use(s.g)).toBe(true);
    const sup = s.scene.children[0], can = sup.getObjectByName("mov_canones"), tor = sup.getObjectByName("mov_torreta");
    expect(can && tor).toBeTruthy();
    s.fx.update(0.1);
    expect(can!.rotation.x).toBeCloseTo(0.6, 4);
    s.fx.update(20);
    expect(s.scene.children).toHaveLength(0);
  });
});
