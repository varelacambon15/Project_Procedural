// Miras al apuntar (ADS): el punto de mira tiene que caer en el centro de la pantalla y ninguna pieza del arma
// puede tapar la línea de visión; además, una mira montada no puede atravesar el cajón ni otros accesorios.
// Se mide sobre las armas ensambladas de verdad (mallas y datos del ensamblador), no con los números de la pose.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler, type AssembledWeapon } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";
import { ViewAnimator, VM_FOV, type AnimInput } from "../src/game/anim";
import { VM_BACK } from "../src/game/vmfit";

vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));

const root = resolve(__dirname, "..");
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/^https?:/.test(url)) return realFetch(input as RequestInfo, init);
  const buf = await readFile(resolve(root, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

const W = 960, H = 470;
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
// suite-rapida: UN ensamblador para los cuatro tests (su caché de GLB por instancia se pierde al recrearlo
// en cada test: re-parsear ~100 GLB cuatro veces) y plantilla de spec por semilla memoizada y clonada
// (generate es determinista por semilla; test 1 y test 4 recorren las mismas semillas s*97+13).
const asm = new WeaponAssembler(gen, "./weapons/");
const specCache = new Map<number, ReturnType<typeof gen.generate>>();
const specOf = (seed: number) => {
  let w = specCache.get(seed);
  if (!w) { w = gen.generate(seed); specCache.set(seed, w); }
  return structuredClone(w);
};

const base = (o: Partial<AnimInput> = {}): AnimInput => ({ dt: 1 / 60, time: 0, ads: 1, moving: 0, sprinting: false, grounded: true, vy: 0, lookX: 0, lookY: 0, length: 0.7, sightY: 0.05, reload: null, draw: 0, holster: 0, inspect: null, cycle: null, empty: false, ...o });

/** ¿Es esta malla transparente (cristal de la mira), retícula o inserto luminoso? No tapa la vista. */
function seeThrough(m: THREE.Mesh): boolean {
  const mats = ([] as THREE.Material[]).concat(m.material);
  return mats.some((x) => x.transparent && (x.opacity ?? 1) < 0.98)
    || /lens|glass|cristal|dot|reticle|rejilla|inserto/i.test(m.name)
    || mats.some((x) => /glass|lens|cristal|dot|reticle/i.test(x.name));
}

/** Centro del hueco por el que se mira (coordenadas de la pieza): el tramo abierto más alto cerrado por material. */
function holeY(object: THREE.Object3D): number | null {
  object.updateMatrixWorld(true);
  object.updateMatrix();
  const inv = object.matrixWorld.clone().invert();
  const meshes: THREE.Mesh[] = [];
  object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible !== false && !seeThrough(m)) meshes.push(m); });
  if (!meshes.length) return null;
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of meshes) { const p = m.geometry.attributes.position; if (!p) continue; for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); }
  if (box.isEmpty()) return null;
  const ray = new THREE.Raycaster(), dir = new THREE.Vector3(1, 0, 0).transformDirection(object.matrixWorld).normalize(), at = new THREE.Vector3();
  const N = 80, ys: number[] = [], open: boolean[] = [];
  for (let i = 0; i <= N; i++) {
    const y = box.min.y + (box.max.y - box.min.y) * i / N; ys.push(y);
    at.set(box.min.x - 0.03, y, 0).applyMatrix4(object.matrixWorld);
    ray.set(at, dir); ray.far = (box.max.x - box.min.x) + 0.06;
    open.push(ray.intersectObjects(meshes, false).length === 0);
  }
  let bi = -1, bj = -1;
  for (let i = 1; i < N; i++) {
    if (!open[i]) continue;
    let j = i; while (j < N && open[j + 1]) j++;
    if (!open[i - 1] && j < N && !open[j + 1] && j - i >= 2 && i > bi) { bi = i; bj = j; }
    i = j;
  }
  return bi < 0 ? null : new THREE.Vector3(0, (ys[bi] + ys[bj]) / 2, 0).applyMatrix4(object.matrix).y;
}

/** ¿La línea de mira (a la altura de grupo `y`) pasa por el hueco de la pieza, sin tocar su material? */
function openAt(object: THREE.Object3D, y: number): boolean {
  object.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible !== false && !seeThrough(m)) meshes.push(m); });
  if (!meshes.length) return true;
  const inv = object.matrixWorld.clone().invert();
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of meshes) { const p = m.geometry.attributes.position; if (!p) continue; for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); }
  if (box.isEmpty()) return true;
  const local = new THREE.Vector3(0, y, 0).applyMatrix4(object.matrixWorld.clone().invert()).y;
  if (local < box.min.y || local > box.max.y) return false; // la línea va por fuera de la mira
  const at = new THREE.Vector3(box.min.x - 0.03, local, 0).applyMatrix4(object.matrixWorld);
  const dir = new THREE.Vector3(1, 0, 0).transformDirection(object.matrixWorld).normalize();
  const ray = new THREE.Raycaster(); ray.set(at, dir); ray.far = (box.max.x - box.min.x) + 0.06;
  return ray.intersectObjects(meshes, false).length === 0;
}
function sightPart(a: AssembledWeapon): AssembledWeapon["parts"][number] | null {
  const isSight = (q: AssembledWeapon["parts"][number]) => q.role === "scope" && q.object.visible !== false;
  const optic = a.parts.find((q) => isSight(q) && (q.from.pack === "acc" || q.from.pack === "kit"));
  if (optic) return optic;
  if (a.sightX === undefined) return a.parts.find(isSight) ?? null;
  return a.parts.find((q) => isSight(q) && (() => { const b = new THREE.Box3().setFromObject(q.object); return !b.isEmpty() && a.sightX! >= b.min.x - 0.005 && a.sightX! <= b.max.x + 0.005; })()) ?? null;
}

/** Mueve el arma a la pose real de ADS (misma fórmula que gun.ts: grupo +X hacia delante) y devuelve la cámara. */
function aim(a: AssembledWeapon, spec: { type: string; hold?: { stance?: string } }, cam: THREE.PerspectiveCamera) {
  const anim = new ViewAnimator(); anim.setClass(spec.type, spec.hold?.stance);
  const inp = base({ length: a.length, sightY: a.sightY ?? 0.05, sightX: a.sightX, sightZ: a.sightZ, opticX: a.sightX === undefined ? a.opticX : undefined, gripX: a.handles.grip.x, gripY: a.handles.grip.y, nearEye: spec.type === "bullpup" });
  for (let i = 0; i < 90; i++) anim.update(inp);
  const pose = anim.update(inp);
  a.group.rotation.y = Math.PI / 2;
  a.group.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  a.group.updateMatrixWorld(true);
  return cam;
}

describe("miras al apuntar (ADS)", () => {
  it("el hueco de la mira cae en el centro de la pantalla (muestra grande de armas y miras)", async () => {
    const cam = new THREE.PerspectiveCamera(VM_FOV, W / H, 0.02, 30); cam.position.z = VM_BACK; cam.updateMatrixWorld(true);
    let checked = 0, bad = 0, worst = 0; const rows: string[] = []; const perOptic = new Map<string, number>();
    for (let s = 0; s < 20000 && checked < 160; s++) {
      const w = specOf(s * 97 + 13);
      let a; try { a = await asm.assemble(w); } catch { continue; }
      if (a.sightY === null) continue;
      const part = sightPart(a); if (!part) continue;
      const optic = part.from.pack === "acc" || (part.from.pack === "kit" && !/ironsight/i.test(part.from.id));
      checked++;
      const key = `${part.from.pack}:${part.from.id}`;
      perOptic.set(key, (perOptic.get(key) ?? 0) + 1);
      if (optic) {
        // Óptica: la línea de la mira debe ver a través de su hueco (si va por la carcasa, «la mira atraviesa»)
        if (openAt(part.object, a.sightY)) continue;
        bad++;
        if (rows.length < 20) rows.push(`${w.name} [${w.type}] ${key}: la línea va por el cuerpo de la óptica (sightY=${a.sightY.toFixed(3)})`);
        continue;
      }
      // Las nuestras (28/12): por la línea se tiene que ver, y la cabeza del alza ha de llegar a ella (en una de tangente, el
      // hueco bajo la tabla no es el de mirar)
      if (/^iron:h-/.test(part.from.id)) { if (openAt(part.object, a.sightY + 0.0002) || (() => { const b = new THREE.Box3().setFromObject(part.object).max.y; return b > a.sightY! - 0.001 && b <= a.sightY! + 0.0003; })()) continue; bad++; rows.push(`${w.name} [${w.type}] ${key}: tapada en la línea`); continue; }
      const y = holeY(part.object); if (y === null) continue; // muescas abiertas: sin agujero que medir
      aim(a, w, cam);
      const p = new THREE.Vector3(a.sightX ?? a.opticX ?? a.handles.grip.x, y, 0).applyMatrix4(a.group.matrixWorld).project(cam);
      const dx = (p.x * 0.5 + 0.5) * W - W / 2, dy = (0.5 - p.y * 0.5) * H - H / 2, e = Math.hypot(dx, dy);
      worst = Math.max(worst, e);
      if (e > 8) { bad++; if (rows.length < 20) rows.push(`${w.name} [${w.type}] ${key} sightY=${a.sightY.toFixed(3)} hueco=${y.toFixed(3)} -> ${e.toFixed(1)}px (dy=${dy.toFixed(1)})`); }
    }
    console.log(`mira centrada: ${checked} armas, ${perOptic.size} miras, ${bad} fuera, peor ${worst.toFixed(1)} px`);
    for (const r of rows) console.log("  " + r);
    expect(checked).toBeGreaterThan(100);
    expect(perOptic.size).toBeGreaterThan(8);
    expect(bad, rows.join("\n")).toBe(0);
  }, 1800000);

  it("ninguna mira atraviesa el cajón ni otros accesorios", async () => {
    let checked = 0, bad = 0; const rows: string[] = [];
    const solidBox = (o: THREE.Object3D) => {
      const b = new THREE.Box3();
      o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.visible !== false && !seeThrough(m)) b.expandByObject(m); });
      return b;
    };
    for (let s = 0; s < 20000 && checked < 120; s++) {
      const w = specOf(s * 71 + 5);
      let a; try { a = await asm.assemble(w); } catch { continue; }
      const sights = a.parts.filter((q) => q.role === "scope" && q.object.visible !== false && q.from.id !== "riser" && (q.from.pack === "acc" || (q.from.pack === "kit" && !/ironsight/i.test(q.from.id))));
      if (!sights.length) continue;
      checked++;
      const solids: THREE.Object3D[] = a.parts.filter((p) => p.role !== "scope" && p.role !== "muzzle").map((p) => p.object);
      const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
      for (const q of sights) {
        const b = solidBox(q.object); if (b.isEmpty()) continue;
        // Techo real del arma justo bajo el centro de la mira (sin miras ni boca): la línea de la mira tiene que
        // pasar por encima del cajón en ese punto (si el cajón asoma sobre la línea, al apuntar tapa la vista).
        let top = -Infinity;
        for (const z of [0, -0.01, 0.01]) {
          ray.set(new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.15, z), down);
          const h = ray.intersectObjects(solids, true).find((r) => (r.object as THREE.Mesh).isMesh);
          if (h && h.point.y > top) top = h.point.y;
        }
        if (Number.isFinite(top) && a.sightY! < top + 0.001) {
          bad++;
          if (rows.length < 15) rows.push(`${w.name} [${w.type}] ${q.from.id}: la línea (${a.sightY!.toFixed(3)}) no pasa por encima del cajón (${top.toFixed(3)})`);
        }
      }
    }
    console.log(`solape de miras: ${checked} armas, ${bad} atravesadas`);
    for (const r of rows) console.log("  " + r);
    expect(checked).toBeGreaterThan(80);
    expect(bad, rows.join("\n")).toBe(0);
  }, 1800000);

it("ninguna pieza del arma tapa la línea de visión al apuntar", async () => {
    const cam = new THREE.PerspectiveCamera(VM_FOV, W / H, 0.02, 30); cam.position.z = VM_BACK; cam.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const fwd = new THREE.Vector3(0, 0, -1), from = new THREE.Vector3(0, 0.002, 0);
    let checked = 0, blocked = 0; const rows: string[] = [];
    for (let s = 0; s < 20000 && checked < 120; s++) {
      const w = specOf(s * 89 + 7);
      let a; try { a = await asm.assemble(w); } catch { continue; }
      if (a.sightY === null) continue;
      // Solo miras: óptica montada o alza/punto del catálogo de hierros. Las líneas deducidas del lomo (bodyLine)
      // y las miras propias de los modelos son otro sistema (tarea 6) y el código no las sube a propósito en
      // pistolas, revólveres y escopetas.
      const hasOptic = a.parts.some((q) => q.role === "scope" && (q.from.pack === "acc" || (q.from.pack === "kit" && !/ironsight/i.test(q.from.id))));
      const hasIrons = a.parts.some((q) => q.role === "scope" && q.from.pack === "iron");
      // (las escopetas y las miras de hierro integradas del kit se dejan como están: su apuntado no se toca)
      if (a.bodyLine || w.type === "shotgun" || (!hasOptic && !hasIrons)) continue;
      const sight = a.parts.filter((q) => q.role === "scope");
      if (!sight.length) continue;
      checked++;
      aim(a, w, cam);
      // La línea es horizontal y pasa por el centro de la pantalla; se mira a través del hueco de la mira.
      ray.set(from, fwd); ray.far = 2.5;
      const hits = ray.intersectObjects(a.group.children, true).filter((h) => {
        const m = h.object as THREE.Mesh;
        if (!m.isMesh || seeThrough(m) || !m.visible) return false;
        let vis = true; for (let p = m.parent; p; p = p.parent) if (p.visible === false) vis = false;
        if (!vis) return false;
        // Las piezas de mira pueden estar en la línea (el punto de mira); a través de su hueco sí se ve.
        for (const q of sight) { let inScope = false; q.object.traverse((o) => { if (o === m) inScope = true; }); if (inScope) return false; }
        return h.point.z < -0.02;
      });
      if (hits.length) {
        blocked++;
        if (rows.length < 20) {
          const h = hits[0], m = h.object as THREE.Mesh;
          const mat = ([] as THREE.Material[]).concat(m.material)[0];
          const owner = a.parts.find((q) => { let inside = false; q.object.traverse((o) => { if (o === m) inside = true; }); return inside; });
          rows.push(`${w.name} [${w.type}] ${w.optic ?? "hierros"} bodyLine=${a.bodyLine} own=${!!a.ownSight}: "${m.name || m.geometry.type}" mat=${mat?.name || "?"} role=${owner?.role ?? "?"} from=${owner?.from.id ?? "?"} a ${(-h.point.z).toFixed(3)} m`);
        }
      }
    }
    console.log(`línea despejada: ${checked} armas, ${blocked} tapadas`);
    for (const r of rows) console.log("  " + r);
    expect(checked).toBeGreaterThan(80);
    expect(blocked, rows.join("\n")).toBe(0);
  }, 1800000);

  it("el alza rústica (iron:hi_rustica) apunta al centro de la pantalla (<2 px)", async () => {
    const cam = new THREE.PerspectiveCamera(VM_FOV, W / H, 0.02, 30); cam.position.z = VM_BACK; cam.updateMatrixWorld(true);
    // (28/12: ya no sale en armas nuevas —llevan las de hierros.ts—, pero las partidas guardadas la conservan como óptica
    //  explícita: se monta a mano en las largas con anclas de raíl)
    const cabe = (w: ReturnType<typeof gen.generate>) => { const b = gen.byId.get(w.parts[0].from); return w.layout === "modular-long" && !w.optic && ["rifle", "smg", "sniper", "bullpup"].includes(w.type) && !!b?.anchors?.["raíl_superior"] && !!b?.anchors?.["raíl_frontal"]; };
    let checked = 0, explicit = 0, noHole = 0, bad = 0, worst = 0; const rows: string[] = []; const types = new Set<string>();
    for (let s = 0; s < 1700 && checked < 40; s++) {
      const w = specOf(s * 97 + 13);
      if (!cabe(w)) continue; w.optic = "iron:hi_rustica";
      let a; try { a = await asm.assemble(w); } catch { continue; }
      if (a.sightY === null) continue;
      const part = sightPart(a); if (!part || part.from.id !== "iron:hi_rustica") continue;
      checked++; types.add(w.type);
      explicit++;
      const y = holeY(part.object);
      if (y === null) { noHole++; continue; } // no debería pasar: la mirilla rústica tiene hueco cerrado
      aim(a, w, cam);
      const p = new THREE.Vector3(a.sightX ?? a.opticX ?? a.handles.grip.x, y, 0).applyMatrix4(a.group.matrixWorld).project(cam);
      const dx = (p.x * 0.5 + 0.5) * W - W / 2, dy = (0.5 - p.y * 0.5) * H - H / 2, e = Math.hypot(dx, dy);
      worst = Math.max(worst, e);
      if (e >= 2) { bad++; if (rows.length < 20) rows.push(`${w.name} [${w.type}] seed=${w.seed}: ${e.toFixed(2)} px (dx=${dx.toFixed(2)}, dy=${dy.toFixed(2)})`); }
    }
    console.log(`alza rústica: ${checked} armas (${explicit} explícitas), ${types.size} tipos, ${bad} fuera, peor ${worst.toFixed(2)} px`);
    for (const r of rows) console.log("  " + r);
    expect(checked).toBeGreaterThan(15);
    expect(explicit).toBeGreaterThan(0);
    expect(noHole).toBe(0);
    expect(bad, rows.join("\n")).toBe(0);
    expect(worst).toBeLessThan(2);
  }, 1800000);
});