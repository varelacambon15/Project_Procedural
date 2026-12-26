// Rendimiento (menor, mismo patrón que 37c82605 en las etiquetas): DamageNumbers.update proyectaba con
// it.pos.clone() cada número y cada fotograma (tope 60 → ~3600 alloc/s en ráfaga). El arreglo reutiliza el
// temporal de módulo _gt (el mecanismo que el commit de etiquetas ya dejó en dummies.ts). Como contar
// asignaciones no es observable, la aserción del patrón es de fuente (estilo hud-tension) y se añade una
// guarda conductual de que la escritura DOM por fotograma (transform/opacidad/display mientras el número
// vive) no cambió: la proyección depende de la cámara, así que sigue escribiéndose cada fotograma.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = readFileSync(join(ROOT, "src/game/dummies.ts"), "utf8");

// DOM falso mínimo (mismo enfoque que barras-refresco.test.ts: montado en vi.hoisted, antes de que
// dummies.ts cree sus texturas de lienzo al cargarse).
const dom = vi.hoisted(() => {
  const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
  function element(): any {
    const e: any = {
      width: 0, height: 0, hidden: false, children: [] as unknown[], className: "", textContent: "",
      getContext: () => ctx,
      style: new Proxy({} as Record<string, string>, {
        get: (t, k) => (typeof k === "string" && k in t ? t[k] : ""),
        set: (t, k, v) => { if (typeof k === "string") t[k] = String(v); return true; },
      }),
      appendChild(c: any) { e.children.push(c); return c; },
      remove() {}, addEventListener() {},
    };
    e.classList = {
      set: new Set<string>(),
      add: (c: string) => e.classList.set.add(c),
      remove: (c: string) => e.classList.set.delete(c),
    };
    return e;
  }
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => element(),
    createElementNS: () => element(),
    getElementById: () => element(),
    documentElement: element(),
    body: element(),
  };
  return {};
});

import { DamageNumbers } from "../src/game/dummies";

describe("DamageNumbers.update sin asignaciones de proyección", () => {
  const cls = src.match(/export class DamageNumbers \{[\s\S]*?\n\}/);
  const upd = src.match(/update\(dt: number, camera: THREE\.Camera, w: number, h: number\) \{[\s\S]*?\n  \}/);

  it("el bucle de update no proyecta con .clone() (temporal _gt del módulo, patrón de 37c82605)", () => {
    expect(upd).not.toBeNull();
    if (!upd) return;
    expect(upd[0]).not.toContain(".clone()"); // antes: it.pos.clone().project(camera) por número y fotograma
    expect(upd[0]).toContain("_gt.copy(it.pos).project(camera)"); // el temporal que ya usa refrescaBarra
    // el clone de spawn se queda: cada número guarda su pos propio (lo verificado antes de tocar)
    expect(cls?.[0]).toContain("pos: at.clone()");
  });

  it("no cambia la escritura DOM: transform/opacidad/display por fotograma mientras el número vive", () => {
    expect(cls).not.toBeNull();
    if (!cls) return;
    expect(cls[0]).toContain("it.el.style.transform = `translate(");
    expect(cls[0]).toContain("it.el.style.opacity");
    expect(cls[0]).toContain("it.el.style.display = p.z < 1 ? \"\" : \"none\"");
    expect(cls[0]).toContain("if (it.t > 1)"); // la vida de los números no cambia
  });

  it("conductual: sigue proyectando y escribiendo el transform en cada fotograma", () => {
    const overlay = document.createElement("div");
    const dn = new DamageNumbers(overlay as HTMLElement);
    const cam = new THREE.PerspectiveCamera(75, 960 / 470, 0.1, 200);
    cam.position.set(0, 1.6, 5);
    cam.updateMatrixWorld(true);
    dn.spawn(10, "#fff", false, new THREE.Vector3(0, 1, 0));
    expect(overlay.children.length).toBe(1);
    const el = (overlay.children as unknown as { style: Record<string, string>; textContent: string }[])[0];
    dn.update(1 / 60, cam, 960, 470);
    const tf1 = el.style.transform;
    expect(tf1).toContain("translate(");
    expect(el.style.display).toBe(""); // delante de cámara
    expect(el.textContent).toBe("10");
    dn.update(1 / 60, cam, 960, 470);
    expect(el.style.transform).not.toBe(tf1); // el número sube: el transform se sigue escribiendo cada fotograma
  });
});