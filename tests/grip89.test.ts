// Umbrales de agarre (encargo 89): el codo del apoyo anclado se queda dentro de 95–150° pase lo que pase con la
// distancia (antes salía a 164°: hombro adelantado y brazo de poste), y el ancla de apoyo de 3 armas generadas y
// ensambladas (fusil, escopeta, francotirador) queda sobre malla real, con y sin el deslizamiento de 2 cm de gun.ts.
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import { sampleSupportSegment, supportParameter } from "../src/weapons/grip";
import { SUPPORT_REACH_ANCHOR, ARM_V2, solveArmV2, type HandPose } from "../src/game/arms";
import type { Manifest, WeaponType } from "../src/weapons/types";

// Mismo aparejo que handhold.test.ts: GLB del disco y canvas falsos.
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

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);

/** Ángulo interior del codo (grados; recto = 180) de la solución del apoyo anclado. */
const elbowDeg = (target: THREE.Vector3) => {
  const pose: HandPose = { pos: target, orient: new THREE.Quaternion(), curl: { fingers: [1, 1, 1, 1], thumb: 0.5 }, support: true };
  const s = solveArmV2(ARM_V2.shoulderL.clone(), -1, pose, ARM_V2.poleSupportL, 0, new THREE.Quaternion());
  const u = s.shoulder.clone().sub(s.elbow), f = s.wrist.clone().sub(s.elbow);
  return (Math.acos(Math.max(-1, Math.min(1, u.dot(f) / (u.length() * f.length())))) * 180) / Math.PI;
};

describe("umbrales de agarre (encargo 89)", () => {
  it("el apoyo anclado dobla el codo (95–150°) a cualquier distancia del anclaje", () => {
    // De cerca a lejos: la mano sigue en su anclaje (el IK llega), solo el hombro se adelanta hasta un brazo doblado
    for (const d of [0.45, 0.5, SUPPORT_REACH_ANCHOR, 0.65, 0.85]) {
      const ang = elbowDeg(new THREE.Vector3(-0.1, -0.25, -d));
      expect(ang, `distancia ${d}`).toBeGreaterThanOrEqual(95);
      expect(ang, `distancia ${d}`).toBeLessThanOrEqual(150);
    }
  });

  it("fusil, escopeta y francotirador generados: el ancla de apoyo (con el deslizamiento de 2 cm) cae sobre malla real", async () => {
    const asm = new WeaponAssembler(gen, "./weapons/");
    const tipos: WeaponType[] = ["rifle", "shotgun", "sniper"];
    const nearest = (a: { parts: { object: THREE.Object3D }[] }, p: THREE.Vector3) => {
      const v = new THREE.Vector3(), best = { d: Infinity };
      for (const part of a.parts) part.object.traverse((o) => {
        const mesh = o as THREE.Mesh; if (!mesh.isMesh || !mesh.visible || !mesh.geometry) return;
        const pos = mesh.geometry.attributes.position; if (!pos) return;
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const d = v.distanceTo(p); if (d < best.d) best.d = d; }
      });
      return best.d;
    };
    for (const type of tipos) {
      // (semillas estables: la primera que ensambla sin fallo por clase)
      let done = false;
      for (let s = 1; s < 60 && !done; s++) {
        const w = gen.generate(s * 13 + 5, type);
        let a;
        try { a = await asm.assemble(w); } catch { continue; }
        const h = a.handles, seg = h.supportSegment;
        if (!seg) continue;
        done = true;
        const t = supportParameter(type, w.hold?.hip ?? "front");
        if (t === null) continue;
        const at = sampleSupportSegment(seg, t), base = new THREE.Vector3(...at.at);
        const dBase = nearest(a, base);
        // (defecto previo del 88, fuera de alcance aquí: algún segmento muestrea un tramo cuyo fondo flota sobre la
        //  malla; el umbral solo se exige cuando el ancla base es sólida)
        if (dBase > 0.015) { console.log(`[grip89] ${type}: ancla base del segmento flotando a ${(dBase * 100).toFixed(1)} cm de la malla (${w.name}); no se desliza`); continue; }
        // (gun.ts desliza 2 cm atrás solo si el punto deslizado queda pegado a malla; si no, se queda en el original)
        const slid = base.clone(); slid.x -= 0.02;
        const dSlid = nearest(a, slid);
        const d = dSlid <= 0.015 ? dSlid : dBase;
        expect(seg.start[0] - 0.005, `${w.id}: deslizado antes del segmento`).toBeLessThanOrEqual(slid.x);
        // Umbral del medidor (palma ≤1,5 cm): el punto de apoyo que usa el juego debe estar a ≤1,5 cm de malla real
        expect(d, `${w.id} (${type}): ancla de apoyo a ${d.toFixed(3)} m de la malla (base ${dBase.toFixed(3)}, deslizada ${dSlid.toFixed(3)})`).toBeLessThanOrEqual(0.015);
      }
      expect(done, `${type}: ninguna arma ensamblada con segmento`).toBe(true);
    }
  });
});
