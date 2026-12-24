// Reloj inteligente (24/12): catálogo, textos, hora del dispositivo, guardado y cristal del modelo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WATCH, drawWatch, fixWatch, horaTexto, setWatch, tickWatch, watchOn } from "../src/game/watch";
import { hasKey } from "../src/i18n";

describe("reloj de la muñeca", () => {
  it("un software desconocido o roto deja el reloj apagado", () => { for (const x of ["nada", 3, null, undefined, {}]) expect(fixWatch(x)).toBeNull(); expect(fixWatch("hora")).toBe("hora"); });
  it("todos tienen nombre y descripción en los dos idiomas", () => { for (const l of ["en", "es"] as const) for (const id of ["off", ...WATCH.map((w) => w.id)]) for (const k of [`wt.${id}`, `wt.d.${id}`]) expect(hasKey(l, k), `${l} ${k}`).toBe(true); });
  it("la hora sale en formato de 24 h en español y de 12 h en inglés", () => {
    const d = (h: number, m: number) => new Date(2026, 11, 24, h, m);
    expect(horaTexto(d(0, 5), "es")).toEqual({ h: "00", m: "05", sufijo: "" }); expect(horaTexto(d(0, 5), "en")).toEqual({ h: "12", m: "05", sufijo: "AM" }); expect(horaTexto(d(13, 40), "en")).toEqual({ h: "1", m: "40", sufijo: "PM" });
  });
  it("cada dibujo pinta algo, sin coordenadas rotas, durante 3 minutos; apagado, solo el fondo", () => {
    let n = 0, mal = 0; const g = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => { n++; for (const v of a) if (typeof v === "number" && !Number.isFinite(v)) mal++; }), set: (o, k: string, v) => { o[k] = v; return true; } }) as unknown as CanvasRenderingContext2D;
    drawWatch(g, null, 1, "es"); const base = n;
    for (const w of WATCH) for (let s = 0; s < 180; s += 7.3) { n = 0; drawWatch(g, w.id, s, "es"); expect(n, `${w.id} a los ${s} s`).toBeGreaterThan(base + 1); }
    expect(mal).toBe(0);
  });
  it("de serie está apagado; se enciende al poner software y se apaga al quitarlo", () => {
    const pasa = (s: number) => { for (let i = 0; i < s * 60; i++) tickWatch(1 / 60, "es"); };
    pasa(1); expect(watchOn()).toBe(false); setWatch("cubo"); pasa(0.2); expect(watchOn()).toBe(true); setWatch(null); pasa(1); expect(watchOn()).toBe(false);
  });
  it("el brazo izquierdo trae el cristal como malla propia, con la imagen entera (UV 0..1)", () => {
    const b = readFileSync("assets/equipo3d/brazo_v2_L.glb"), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), m = j.materials.findIndex((x: { name: string }) => x.name === "pantalla"), p = j.meshes[0].primitives.find((x: { material: number }) => x.material === m);
    const a = j.accessors[p.attributes.TEXCOORD_0], v = j.bufferViews[a.bufferView], o = 28 + b.readUInt32LE(12) + (v.byteOffset ?? 0), u: number[] = []; for (let i = 0; i < a.count * 2; i++) u.push(b.readFloatLE(o + i * 4));
    expect(Math.min(...u)).toBeCloseTo(0, 3); expect(Math.max(...u)).toBeCloseTo(1, 3);
  });
});
