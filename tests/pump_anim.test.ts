// Escopetas de bombeo (`fireMode: "pump"`): la corredera tiene que existir como pieza con rol `pump` y moverse de
// verdad. `gun.ts` solo desplaza `this.moving.pump` (la pieza con rol `pump`) con `pose.parts.pump`; el ancla
// `anchors.pump` se rellena con el guardamanos (`frontAnchor`) aunque no haya corredera, así que no sirve sola.
// Se generan 3000 escopetas, se comprueban los diseños proc-long (polígonos y cambios 3-5 con >=2 estructurales) y se
// ensambla una muestra por layout/base para comprobar pieza real, ancla sobre ella y desplazamiento del bombeo.
// Límite conocido (kit39): modular-long monta un único GLB `guardamanos_canon` (cañón+guardamanos, sin nodo de
// corredera) y las armas de layout `body` son una pieza monolítica; no se inventan piezas.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import { LONG_STRUCTURAL, longPolys } from "../src/weapons/longgen";
import { animParams, pumpCurve } from "../src/game/anim";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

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
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as unknown as object) };
const gen = new WeaponGenerator(JSON.parse(readFileSync(resolve(root, "assets/weapons/manifest.json"), "utf8")) as Manifest);

const keyOf = (w: WeaponSpec) => {
  const base = w.layout === "proc-long" ? w.parts[0].from.split("-").slice(0, 3).join("-") : w.parts[0].from;
  return `${w.layout}|${base}`;
};

describe("escopetas de bombeo: pieza pump real y móvil", () => {
  it("3000 escopetas: toda escopeta pump con corredera posible tiene pieza `pump`, ancla encima y se desplaza", async () => {
    const N = 3000;
    let pumpTotal = 0, procLongPump = 0, kitPump = 0;
    const limited = new Map<string, number>();
    const samples = new Map<string, WeaponSpec[]>();
    for (let s = 0; s < N; s++) {
      const w = gen.generate(s, "shotgun");
      if (w.fireMode !== "pump") continue;
      pumpTotal++;
      if (w.layout === "proc-long") {
        procLongPump++;
        const d = w.tweaks!.long!;
        const polys = longPolys(d);
        expect(polys.some((p) => p.role === "pump"), `seed ${s} (${w.id}): diseño pump sin polígono rol pump (fore=${d.fore.kind}, feed=${d.feed.kind})`).toBe(true);
        expect(d.feed.kind, `seed ${s} (${w.id}): pump sin depósito tubular`).toBe("tube");
        const ch = w.lineage?.changes ?? [];
        expect(ch.length, `seed ${s} (${w.id}): cambios ${ch.join(",")}`).toBeGreaterThanOrEqual(3);
        expect(ch.length, `seed ${s} (${w.id}): cambios ${ch.join(",")}`).toBeLessThanOrEqual(5);
        expect(ch.filter((c) => LONG_STRUCTURAL.has(c)).length, `seed ${s} (${w.id}): sin 2 estructurales (${ch.join(",")})`).toBeGreaterThanOrEqual(2);
      } else if (w.layout === "kit") {
        kitPump++;
      } else {
        const k = keyOf(w);
        limited.set(k, (limited.get(k) ?? 0) + 1);
      }
      const k = keyOf(w);
      const list = samples.get(k) ?? [];
      if (list.length < 1) { list.push(w); samples.set(k, list); }
    }
    expect(pumpTotal, "no salen escopetas pump").toBeGreaterThan(100);
    expect(procLongPump, "no salen escopetas pump proc-long").toBeGreaterThan(0);
    expect(kitPump, "no salen escopetas pump de kit").toBeGreaterThan(0);

    const cyc = animParams("shotgun").cycle;
    expect(cyc.part).toBe("pump");
    expect(cyc.travel).toBeGreaterThan(0);
    expect(pumpCurve(0.25).pull).toBeGreaterThan(0);
    const asm = new WeaponAssembler(gen, "./weapons/");
    let okAssembled = 0;
    for (const [k, list] of samples) {
      const limitedLayout = k.startsWith("modular-long|") || k.startsWith("body|");
      for (const w of list) {
        const a = await asm.assemble(w);
        const found = a.parts.filter((p) => p.role === "pump");
        if (limitedLayout) {
          // Límite del kit (un solo nodo `guardamanos_canon` / `body`): si algún día el GLB trae corredera, también se comprueba.
          if (!found.length) continue;
        }
        expect(found.length, `${k} seed ${w.seed}: ${found.length} piezas pump`).toBe(1);
        const pump = found[0];
        const b0 = new THREE.Box3().setFromObject(pump.object);
        expect(b0.isEmpty(), `${k} seed ${w.seed}: pieza pump sin malla`).toBe(false);
        const type = w.type;
        const ap = a.handles.anchors.pump!;
        expect(ap && [ap.x, ap.y, ap.z].every(Number.isFinite), `${k} seed ${w.seed}: ancla pump no finita`).toBe(true);
        expect(ap.x, `${k} seed ${w.seed}: ancla pump fuera de la corredera en X`).toBeGreaterThanOrEqual(b0.min.x - 0.005);
        expect(ap.x, `${k} seed ${w.seed}: ancla pump fuera de la corredera en X`).toBeLessThanOrEqual(b0.max.x + 0.005);
        expect(ap.y, `${k} seed ${w.seed}: ancla pump fuera de la corredera en Y`).toBeGreaterThanOrEqual(b0.min.y - 0.005);
        expect(ap.y, `${k} seed ${w.seed}: ancla pump fuera de la corredera en Y`).toBeLessThanOrEqual(b0.max.y + 0.005);
        // Mismo efecto que gun.ts: part.object.position = part.base + (-travel, 0, 0) al bombear.
        expect(pump.base, `${k} seed ${w.seed}: pieza pump sin base`).toBeTruthy();
        const off = cyc.travel * pumpCurve(0.25).pull;
        pump.object.position.copy(pump.base).add(new THREE.Vector3(-off, 0, 0));
        const b1 = new THREE.Box3().setFromObject(pump.object);
        expect(b1.min.x, `${k} seed ${w.seed}: la corredera no se desplaza en X`).toBeCloseTo(b0.min.x - off, 5);
        expect(b1.max.x, `${k} seed ${w.seed}: la corredera no se desplaza en X`).toBeCloseTo(b0.max.x - off, 5);
        expect(b1.min.y, `${k} seed ${w.seed}: la corredera no debe moverse en Y`).toBeCloseTo(b0.min.y, 5);
        expect(type).toBe("shotgun");
        okAssembled++;
      }
    }
    expect(okAssembled, "no se ensambló ninguna escopeta pump con corredera").toBeGreaterThan(0);
  }, 600000);
});
