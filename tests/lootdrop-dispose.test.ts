// Retirada de un drop de botín (lootdrop.GroundItem.remove): los recursos PROPIOS de la pieza se liberan y los del GLB
// base (que comparten todas las copias: materiales `tinted` y geometrías del GLB) NUNCA se disponen. Antes, remove()
// solo sacaba la malla de la escena y dejaba el modelo en GPU: fuga lenta por cada drop que expiraba o se recogía.
// La misma frontera vale para granadas (`pintar` clona los materiales) y gadgets (`cloneGadget` igual): la copia se
// marca propia y la base GLB queda registrada como compartida al cargar.
import "./fakedom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GroundItem } from "../src/game/lootdrop";
import { armorObject } from "../src/game/armormodel";
import { grenadeObject, loadGrenadeModel } from "../src/game/grenademodel";
import { loadGadgetModel } from "../src/game/gadgetmodel";
import { gadgetIcon } from "../src/game/gadgetthumb";
import { countResources, disposeLoose, isShared, share } from "../src/game/dispose";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// El GLTFLoader carga con `fetch`: en Node se sirven los GLB reales desde assets/ (mismo patrón que tests/gadgetmodel.test.ts).
const realFetch = globalThis.fetch, RealRequest = globalThis.Request;
const absolute = (u: string) => (/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : new URL(u, "http://localhost/").href);
globalThis.Request = class extends RealRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) { super(typeof input === "string" ? absolute(input) : input, init); }
} as typeof Request;
globalThis.ProgressEvent ??= class extends Event { lengthComputable = false; loaded = 0; total = 0; constructor(type: string, init?: { lengthComputable?: boolean; loaded?: number; total?: number }) { super(type); Object.assign(this, init); } } as unknown as typeof ProgressEvent;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = absolute(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (!url.startsWith("http://localhost/")) return realFetch(input as RequestInfo, init);
  const buf = await readFile(resolve(ROOT, "assets", url.replace(/^http:\/\/localhost\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "model/gltf-binary" } });
}) as typeof fetch;
function mount(body: THREE.Object3D) {
  const scene = new THREE.Scene();
  const item = new GroundItem(scene, [], new THREE.Vector3(0, 1, 0), new THREE.Vector3(), "rara", "#ffffff");
  item.setModel(body);
  return { scene, item };
}
/** Ejecuta `fn` recogiendo (sin deduplicar) geometrías y materiales que se disponen. */
function disposed(fn: () => void) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
  const og = THREE.BufferGeometry.prototype.dispose, om = THREE.Material.prototype.dispose;
  THREE.BufferGeometry.prototype.dispose = function () { geos.add(this); return og.call(this); };
  THREE.Material.prototype.dispose = function () { mats.add(this); return om.call(this); };
  try { fn(); } finally { THREE.BufferGeometry.prototype.dispose = og; THREE.Material.prototype.dispose = om; }
  return { geos, mats };
}
/** Geometrías y materiales únicos que cuelgan de un objeto (referencias, para vigilar cuáles se disponen). */
function resourcesOf(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { geos.add(m.geometry); for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x); } });
  return { geos, mats };
}

describe("retirada del botín: libera lo propio y respeta lo compartido", () => {
  it("la armadura procedural se marca como propia y remove() libera sus geometrías y materiales", () => {
    const body = armorObject("torso", "standard", "rara");
    expect(body.userData.owned).toBe(true); // (la marca distingue la pieza por código de las copias del GLB)
    const own = countResources(body);
    expect(own.geometries).toBeGreaterThan(5); // (~8-10 geometrías nuevas por llamada: aquí no hay GLB que las comparta)
    const { scene, item } = mount(body);
    const { geos, mats } = disposed(() => item.remove());
    expect(scene.children).not.toContain(item.mesh); // (sale de la escena)
    expect(geos.size).toBe(own.geometries); // todas sus geometrías propias, liberadas
    expect(mats.size).toBe(own.materials + 2); // sus materiales + los dos del LootMark (disco y haz)
  });

  it("un modelo GLB/compartido no se dispone: geometría y material de caché intactos", () => {
    const sharedGeo = share(new THREE.BoxGeometry(0.3, 0.3, 0.3));
    const sharedMat = share(new THREE.MeshStandardMaterial());
    const body = new THREE.Group();
    body.add(new THREE.Mesh(sharedGeo, sharedMat)); // copia que comparte geo/material de la base (patrón glbObject/grenadeObject)
    const { scene, item } = mount(body);
    const geoSpy = vi.spyOn(sharedGeo, "dispose"), matSpy = vi.spyOn(sharedMat, "dispose");
    item.remove();
    expect(scene.children).not.toContain(item.mesh);
    expect(geoSpy).not.toHaveBeenCalled();
    expect(matSpy).not.toHaveBeenCalled();
    expect(isShared(sharedGeo)).toBe(true);
    geoSpy.mockRestore(); matSpy.mockRestore();
  });

  it("reemplazar el modelo no deja vivo el anterior (setModel dos veces)", () => {
    const first = armorObject("head", "light", "rara");
    const own = countResources(first);
    const { item } = mount(first);
    const { geos } = disposed(() => item.setModel(armorObject("torso", "heavy", "epica")));
    expect(geos.size).toBe(own.geometries); // el primero se libera al sustituirse (antes se quedaba colgado)
  });

  it("patrón de fuente: remove() pasa por disposeLoose solo con los recursos propios marcados", () => {
    const remove = readFileSync(join(ROOT, "src/game/lootdrop.ts"), "utf8").match(/remove\(\) \{[\s\S]*?\n  \}/);
    expect(remove).not.toBeNull();
    expect(remove![0]).toContain("disposeLoose(this.mesh)");
    expect(remove![0]).toContain("this.mesh.userData.owned");
    const armor = readFileSync(join(ROOT, "src/game/armormodel.ts"), "utf8");
    expect(armor).toContain("shareBase(wrap)"); // geometrías y materiales del GLB base: de caché
    expect(armor).toContain("t = share(c)"); // materiales teñidos (visor/testigo): de caché
  });

  it("la granada GLB se marca propia: remove() libera los materiales clonados por pintar y no la base", async () => {
    const base = await loadGrenadeModel("frag"); // GLB real de suelo, cargado por `cargar` (shareBase)
    expect(base).not.toBeNull();
    const body = grenadeObject(base, "frag", "rara", 0.22);
    expect(body.userData.owned).toBe(true);
    const baseRes = resourcesOf(base!), cloneMats = resourcesOf(body).mats;
    expect(cloneMats.size).toBeGreaterThan(0);
    for (const g of baseRes.geos) expect(isShared(g)).toBe(true); // geometrías de la base: de caché
    for (const m of cloneMats) expect(isShared(m)).toBe(false); // clonados por pintar en esta llamada
    const { item } = mount(body);
    const { geos, mats } = disposed(() => item.remove());
    for (const m of cloneMats) expect(mats.has(m), "material clonado por pintar liberado").toBe(true);
    for (const g of baseRes.geos) expect(geos.has(g)).toBe(false);
    for (const m of baseRes.mats) expect(mats.has(m)).toBe(false);
  });

  it("el gadget GLB se marca propio: remove() libera los materiales clonados por copia y no la base", async () => {
    const body = await loadGadgetModel("turret"); // clon real de cloneGadget sobre el GLB de equipamiento
    expect(body).not.toBeNull();
    expect(body!.userData.owned).toBe(true);
    const { geos, mats } = resourcesOf(body!);
    expect(mats.size).toBeGreaterThan(0);
    for (const g of geos) expect(isShared(g)).toBe(true); // geometrías de la base: de caché (shareBase en loadBase)
    for (const m of mats) expect(isShared(m)).toBe(false); // clonados por cloneGadget en esta copia
    const { item } = mount(body!);
    const d = disposed(() => item.remove());
    for (const m of mats) expect(d.mats.has(m), "material clonado por copia liberado").toBe(true);
    for (const g of geos) expect(d.geos.has(g)).toBe(false);
    const otra = await loadGadgetModel("turret"); // la base sigue viva para la siguiente copia
    for (const g of resourcesOf(otra!).geos) expect(d.geos.has(g)).toBe(false);
  });

  it("gadgetIcon (fallback procedural) es todo propio: remove() libera geo y materiales", () => {
    const icon = gadgetIcon("turret", "rara");
    expect(icon.userData.owned).toBe(true);
    const own = countResources(icon);
    const { item } = mount(icon);
    const { geos, mats } = disposed(() => item.remove());
    expect(geos.size).toBe(own.geometries);
    expect(mats.size).toBe(own.materials + 2); // suyos + los dos del LootMark
  });

  it("la granada sin GLB (bola procedural) es propia: remove() libera su geo y material", () => {
    const body = grenadeObject(null, "shock", "rara", 0.22); // electrica:suelo nunca se carga en este fichero
    expect(body.userData.owned).toBe(true);
    const own = countResources(body);
    const { item } = mount(body);
    const { geos, mats } = disposed(() => item.remove());
    expect(geos.size).toBe(own.geometries);
    expect(mats.size).toBe(own.materials + 2);
  });

  it("el orbe procedural (granada reclasificada) es propio: remove() libera lo creado por llamada", () => {
    const body = grenadeObject(null, "orb", "rara", 0.22);
    expect(body.userData.owned).toBe(true);
    const own = countResources(body);
    const { item } = mount(body);
    const { geos, mats } = disposed(() => item.remove());
    expect(geos.size).toBe(own.geometries);
    expect(mats.size).toBe(own.materials + 2);
  });

  it("la reclasificada con GLB asíncrono nace propia: lo que llega tras setModel también se libera al retirar", async () => {
    const body = grenadeObject(null, "knife", "rara", 0.22);
    expect(body.userData.owned).toBe(true); // la marca se lee en setModel, antes de que llegue el modelo
    const { item } = mount(body);
    await expect.poll(() => body.children.length).toBeGreaterThan(0); // llega el clon de loadGadgetModel
    const { geos, mats } = resourcesOf(body);
    expect(mats.size).toBeGreaterThan(0);
    const d = disposed(() => item.remove());
    for (const m of mats) expect(d.mats.has(m), "material del clon asíncrono liberado").toBe(true);
    for (const g of geos) expect(d.geos.has(g)).toBe(false); // geometrías base compartidas
  });

  it("discGeo/beamGeo quedan compartidos: un disposeLoose sobre la marca no los libera", () => {
    const { item } = mount(armorObject("head", "light", "rara"));
    const geos = resourcesOf(item.mark.group).geos;
    expect(geos.size).toBe(2); // disco y haz, los dos de módulo
    for (const g of geos) expect(isShared(g)).toBe(true);
    const d = disposed(() => disposeLoose(item.mark.group));
    for (const g of geos) expect(d.geos.has(g)).toBe(false);
  });

  it("patrón de fuente: granada y gadget registran su base al cargar y marcan la copia al devolverla", () => {
    const grenade = readFileSync(join(ROOT, "src/game/grenademodel.ts"), "utf8");
    expect(grenade).toContain("shareBase(wrap)"); // en cargar: la base GLB queda de caché
    expect(grenade).toContain("o.userData.owned = true"); // el clon de grenadeObject se devuelve propio
    const gadget = readFileSync(join(ROOT, "src/game/gadgetmodel.ts"), "utf8");
    expect(gadget).toContain("shareBase(wrap)"); // en loadBase
    expect(gadget).toContain("copy.userData.owned = true"); // cloneGadget devuelve la copia propia
    const thumb = readFileSync(join(ROOT, "src/game/gadgetthumb.ts"), "utf8");
    expect(thumb).toContain("g.userData.owned = true"); // gadgetIcon (fallback) se devuelve propio
  });
});
