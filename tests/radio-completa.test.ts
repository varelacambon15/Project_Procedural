// Radio de escuadra (`radio.ts`): el manifiesto de voces debe coincidir con el disco.
// Las listas VOICES/SITUATIONS no se exportan de radio.ts: se citan aquí de radio.ts:5-9
// (la herramienta tools/radio-completa.mjs las parsea de la fuente y además mide duraciones OGG).
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import indice from "../assets/sonidos/voces/indice.json";

const VOICES = ["am_onyx", "am_adam", "bm_george", "bm_lewis"] as const;
const SITUATIONS = [
  "spot", "lost", "suppress", "man_down", "kill", "charge", "taunt", "healing",
  "order_advance", "order_flank", "order_suppress", "order_retreat", "last",
] as const;
const dir = new URL("../assets/sonidos/voces/", import.meta.url);

interface Line { voz: string; situacion: string; n: number; archivo: string; duracion_s?: number }
const lines = indice as Line[];

describe("radio de escuadra: manifiesto contra disco (radio-completa)", () => {
  it("cada línea referencia una voz y situación declaradas, con n entero > 0", () => {
    expect(lines.length).toBe(140);
    for (const e of lines) {
      expect(VOICES, e.archivo).toContain(e.voz);
      expect(SITUATIONS, e.archivo).toContain(e.situacion);
      expect(Number.isInteger(e.n) && e.n > 0, e.archivo).toBe(true);
      expect(typeof e.duracion_s === "number" && e.duracion_s > 0, e.archivo).toBe(true);
    }
  });

  it("sin claves (voz|situación|n) ni archivos duplicados", () => {
    expect(new Set(lines.map((e) => `${e.voz}|${e.situacion}|${e.n}`)).size).toBe(lines.length);
    expect(new Set(lines.map((e) => e.archivo)).size).toBe(lines.length);
  });

  it("las 52 combinaciones voz×situación tienen líneas, con n continuo 1..total", () => {
    const want = (s: string) => s === "spot" ? 4 : s.startsWith("order_") || s === "last" ? 2 : 3;
    for (const v of VOICES) for (const s of SITUATIONS) {
      const got = lines.filter((e) => e.voz === v && e.situacion === s).map((e) => e.n).sort((a, b) => a - b);
      expect(got, `${v}|${s}`).toEqual(Array.from({ length: want(s) }, (_, i) => i + 1));
    }
  });

  it("cada archivo existe en disco con tamaño > 0 y cabecera OGG Vorbis válida", () => {
    for (const e of lines) {
      const f = new URL(e.archivo, dir).pathname.replace(/^\/([A-Za-z]:)/, "$1");
      expect(existsSync(f), e.archivo).toBe(true);
      expect(statSync(f).size, e.archivo).toBeGreaterThan(0);
      const head = readFileSync(f).subarray(0, 40).toString("latin1");
      expect(head.startsWith("OggS") && head.includes("vorbis"), e.archivo).toBe(true);
    }
  });
});
