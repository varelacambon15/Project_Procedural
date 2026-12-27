// Mano de apoyo en armas largas (nota del usuario: "arma mal agarrada... desde el guardamanos delantero, o como la
// Vector de CoD Ghosts"). Regla:
//  - con guardamanos (`front`/`pump`): en el guardamanos delantero;
//  - compacta con cargador delante: en la parte delantera del cajon, nunca en el cargador;
//  - sin sitio delante: envuelve la mano del gatillo (`wrap`).
// Muestra de 300 armas largas generadas y ensambladas: el ancla de apoyo queda pegada a una pieza valida y nunca al
// cargador ni en el aire.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest, WeaponType } from "../src/weapons/types";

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
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

const LONG: WeaponType[] = ["smg", "rifle", "shotgun", "sniper", "lmg", "bullpup"];
const distBox = (p: THREE.Vector3, b: THREE.Box3) => {
  const q = p.clone();
  q.x = Math.max(b.min.x, Math.min(b.max.x, q.x)); q.y = Math.max(b.min.y, Math.min(b.max.y, q.y)); q.z = Math.max(b.min.z, Math.min(b.max.z, q.z));
  return q.distanceTo(p);
};

describe("mano de apoyo en armas largas", () => {
  it("300 armas largas: el ancla de apoyo queda pegada a una pieza valida, nunca al cargador ni en el aire", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    let total = 0, frontN = 0, pumpN = 0, recvN = 0, wrapN = 0, vgripN = 0;
    for (const type of LONG) {
      let n = 0;
      for (let s = 0; s < 80 && n < 50; s++) {
        const w = gen.generate(s * 11 + 1, type);
        let a; try { a = await asm.assemble(w); } catch { continue; }
        n++; total++;
        const h = a.handles, hold = w.hold!, sup = hold.hip;
        const piece = h.supportPiece;
        if (piece === "front") frontN++; else if (piece === "pump") pumpN++; else if (piece === "wrap") wrapN++; else if (piece === "receiver") recvN++;
        if (sup === "vgrip") vgripN++;
        const boxes = a.parts.map((q) => ({ role: q.role, b: new THREE.Box3().setFromObject(q.object) })).filter((q) => !q.b.isEmpty());
        const union = (roles: string[]) => boxes.filter((q) => roles.includes(q.role)).reduce<THREE.Box3 | null>((u, q) => u ? u.union(q.b) : q.b.clone(), null);
        const magB = union(["magazine"]), recvB = union(["receiver", "frame", "body"]);
        const frontB = union(["front", "pump"]);
        const fresh = new THREE.Vector3();
        // Ancla que usa el juego para el perfil elegido (sin las variantes elegidas a mano en el banco).
        let p: THREE.Vector3 | null;
        if (piece === "wrap" || sup === "grip") p = piece === "wrap" ? h.anchors.front : h.anchors.grip;
        else if (sup === "vgrip") p = h.anchors.vgrip;
        else if (sup === "pump") p = h.anchors.pump;
        else p = h.anchors[sup] ?? h.anchors.front;
        expect(p, `${type} ${w.name}: sin ancla de apoyo`).toBeTruthy();
        expect([p!.x, p!.y, p!.z].every(Number.isFinite), `${type} ${w.name}: ancla no finita`).toBe(true);
        // (1) Pegada a la pieza que le toca (caja de la pieza: guardamanos, cajon o empunadura envuelta).
        // Integración 19-12: si el ensamblador decide envolver el gatillo (`wrap`), el ancla es la de wrap (arriba se
        // elige igual, con prioridad sobre el perfil vgrip) y se comprueba con la regla de wrap, no con la de vgrip.
        if (sup === "vgrip" && piece !== "wrap") {
          // Empunadura vertical: sobre el dispositivo o, si estaba fuera de alcance, en el guardamanos.
          const devB = union(["device"]);
          const d = Math.min(devB ? distBox(p!, devB) : Infinity, frontB ? distBox(p!, frontB) : Infinity, recvB ? distBox(p!, recvB) : Infinity);
          expect(d, `${type} ${w.name}: vgrip a ${(d * 100).toFixed(1)} cm`).toBeLessThanOrEqual(0.014);
        } else if (piece === "wrap" || sup === "grip") {
          const gripB = union(["grip"]);
          const d = Math.min(gripB ? distBox(p!, gripB) : Infinity, recvB ? distBox(p!, recvB) : Infinity);
          expect(d, `${type} ${w.name}: envuelve el gatillo pero el ancla esta a ${(d * 100).toFixed(1)} cm`).toBeLessThanOrEqual(0.016);
        } else if (piece === "front" || piece === "pump") {
          const box = union([piece]);
          expect(box, `${type} ${w.name}: pieza ${piece} sin caja`).toBeTruthy();
          const d = distBox(p!, box!);
          expect(d, `${type} ${w.name}: ancla de ${piece} a ${(d * 100).toFixed(1)} cm de la pieza`).toBeLessThanOrEqual(0.014);
        } else if (piece === "receiver") {
          const box = union(["receiver", "frame", "body"]);
          expect(box, `${type} ${w.name}: sin cajon`).toBeTruthy();
          const d = distBox(p!, box!);
          expect(d, `${type} ${w.name}: ancla de cajon a ${(d * 100).toFixed(1)} cm`).toBeLessThanOrEqual(0.014);
        }
        // (2) Nunca en el cargador: si el cargador sobresale por debajo del cajon, el ancla no cae en su columna.
        if (magB && recvB && magB.min.y < recvB.min.y - 0.004 && p!.x > magB.min.x + 0.004 && p!.x < magB.max.x - 0.004 && p!.y < magB.max.y + 0.001) {
          void fresh;
          throw new Error(`${type} ${w.name}: el ancla de apoyo cae sobre el cargador (x=${p!.x.toFixed(3)}, mag ${magB.min.x.toFixed(3)}..${magB.max.x.toFixed(3)})`);
        }
      }
      expect(n, `${type}: no se ensamblaron 50 armas`).toBe(50);
    }
    expect(total).toBe(300);
    // Cobertura de las reglas: hay guardamanos, cajon, envueltas al gatillo y empunaduras verticales.
    expect(frontN).toBeGreaterThan(30);
    expect(pumpN).toBeGreaterThan(5);
    expect(recvN).toBeGreaterThan(0);
    expect(recvN + wrapN).toBeGreaterThan(0); // (27/12) la única envuelta era una SKARN-61 con el frente estirado un 59 %; ya no se deforma
    expect(vgripN).toBeGreaterThan(0);
  }, 600000);
});
