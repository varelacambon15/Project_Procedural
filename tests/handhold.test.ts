// Mano de apoyo (encargo 30): un arma larga o una pistola/revólver con culata se sujeta a dos manos, y ningún anclaje de
// la mano izquierda puede salir con coordenadas no finitas (la mano desaparecía o quedaba encima de la derecha).
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import { gripChoices, gripTraits, sampleSupportSegment, supportParameter } from "../src/weapons/grip";
import type { Manifest, WeaponType } from "../src/weapons/types";
import type { Support } from "../src/weapons/grip";

// La oclusión de contacto (rayos por vértice) no interviene en las manos y cuesta ~0,5 s por arma: fuera de este test.
vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));

const root = resolve(__dirname, "..");
/** El ensamblador carga los .glb con `fetch` y dibuja mapas de rugosidad con canvas: en Node se sirven del disco. */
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

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const fin = (v: { x: number; y: number; z: number } | null | undefined) => !!v && [v.x, v.y, v.z].every(Number.isFinite);

const CLASSES: WeaponType[] = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"];

describe("mano de apoyo (encargo 30)", () => {
  it("ninguna pistola o revólver con culata de hombro se ofrece (ni se elige) a una mano", () => {
    let withStock = 0;
    for (let s = 0; s < 1500; s++) {
      const w = gen.generate(s * 7 + 3, s % 3 === 0 ? "revolver" : "pistol");
      if (!w.tweaks.pstock || w.tweaks.nostock) continue;
      withStock++;
      // La variante guardada y la preferida sujetan a dos manos (nunca `none`, que era a una mano)
      expect(w.hold, w.id).toBeTruthy();
      expect(w.hold!.hip, w.id).not.toBe("none");
      expect(w.hold!.ads, w.id).not.toBe("none");
      // Y el banco no ofrece la de una mano ni la que alterna
      for (const g of gripChoices(w)) expect(["one", "switch"], `${w.id} ${g.variant}`).not.toContain(g.variant);
    }
    expect(withStock).toBeGreaterThan(30);
  });

  it("300 armas de cada clase: los anclajes de la mano de apoyo existen y son finitos", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let bad = 0, assembled = 0, failed = 0, missing = 0, frameMissing = 0;
    for (const type of CLASSES) {
      for (let s = 0; s < 300; s++) {
        const w = gen.generate(s * 11 + 1, type);
        let a;
        try { a = await asm.assemble(w); } catch { failed++; continue; }
        assembled++;
        const h = a.handles;
        if (!fin(h.grip) || !fin(h.support)) { bad++; continue; }
        // Ningún anclaje puede salir con NaN/Infinity (la mano desaparecía)
        for (const k of Object.keys(h.anchors) as Support[]) {
          const p = h.anchors[k];
          if (p && !fin(p)) { bad++; break; }
        }
        // En armas largas y cortas con culata el anclaje del perfil de agarre siempre existe: si la pieza no lo da, se
        // usa el guardamanos (nunca la empuñadura, que dejaba la mano izquierda encima de la derecha)
        const twoHanded = w.type !== "pistol" && w.type !== "revolver" || w.hold?.stance !== "hip";
        // El anclaje `frame` (perfil de las pistolas con culata) se lee del armazón, el cajón o el cuerpo: en armas por
        // código y del kit faltaba (el cuerpo llega como `receiver`) y acababa copiando el guardamanos.
        if (twoHanded && (!h.anchors.frame || !fin(h.anchors.frame))) frameMissing++;
        if (twoHanded) {
          for (const sup of [w.hold?.hip, w.hold?.ads]) {
            if (!sup || sup === "none" || sup === "custom") continue;
            if (!h.anchors[sup]) { missing++; if (missing < 6) console.log("SIN ANCLAJE", type, w.id, sup); }
          }
        }
      }
    }
    expect(assembled).toBeGreaterThan(CLASSES.length * 250);
    expect(failed).toBeLessThan(CLASSES.length * 20);
    expect(bad).toBe(0);
    expect(missing).toBe(0);
    expect(frameMissing).toBe(0);
  }, 900000);

  it("empuñadura vertical delantera (por código): el anclaje cae en ella, no en el guardamanos", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let n = 0;
    for (const type of ["shotgun", "lmg", "bullpup"] as WeaponType[]) {
      let found = 0;
      for (let s = 0; s < 300 && found < 2; s++) {
        const w = gen.generate(s * 19 + 3, type);
        // (solo las de código: en las del kit la empuñadura vertical va fundida en el guardamanos y no se puede aislar)
        if (w.layout !== "proc-long" || !gripTraits(w).vgrip) continue;
        const a = await asm.assemble(w);
        const v = a.handles.anchors.vgrip, f = a.handles.anchors.front;
        expect(v, `${type} semilla ${s}`).toBeTruthy();
        expect(fin(v), `${type} semilla ${s}`).toBe(true);
        // (distinta del guardamanos: antes el anclaje ausente copiaba `front` y la mano no agarraba la empuñadura)
        if (f) expect(v!.distanceTo(f), `${type} semilla ${s}`).toBeGreaterThan(0.004);
        expect(v!.x - a.handles.grip.x, `${type} semilla ${s}`).toBeGreaterThan(0.05);
        expect(v!.y, `${type} semilla ${s}`).toBeLessThan(a.muzzle.y);
        found++; n++;
      }
      expect(found, type).toBeGreaterThan(0);
    }
    expect(n).toBeGreaterThan(2);
  }, 600000);
});

describe("segmento de apoyo por geometría (encargo 88)", () => {
  it("armas reales de cada clase: cinco secciones finitas y el apoyo paramétrico queda dentro y bajo el eje del cañón", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    for (const type of CLASSES) {
      let checked = 0;
      for (let s = 0; s < 12 && checked < 5; s++) {
        const w = gen.generate(s * 17 + 9, type);
        let a;
        try { a = await asm.assemble(w); } catch { continue; }
        const seg = a.handles.supportSegment;
        expect(seg, `${type} ${w.id}`).not.toBeNull();
        expect(seg!.samples, type).toHaveLength(5);
        for (const section of seg!.samples) {
          expect([...section.center, section.bottom, section.top, section.width, section.height].every(Number.isFinite), type).toBe(true);
          expect(section.width, type).toBeGreaterThan(0); expect(section.height, type).toBeGreaterThan(0);
        }
        const t = supportParameter(type, "front")!;
        const at = sampleSupportSegment(seg!, t).at;
        expect(at[0], type).toBeGreaterThanOrEqual(seg!.start[0] - 1e-6);
        expect(at[0], type).toBeLessThanOrEqual(seg!.end[0] + 1e-6);
        expect(at[1], `${type} ${w.id}`).toBeLessThan(seg!.boreY);
        checked++;
      }
      expect(checked, type).toBeGreaterThanOrEqual(4);
    }
  }, 300000);
});

