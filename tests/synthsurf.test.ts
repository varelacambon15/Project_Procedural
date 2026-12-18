// Audio procedural por superficie (17-12): la tabla de pasos cubre todos los suelos que declara el mundo, reutiliza las
// muestras `paso_*` del pack (no las sustituye), y cada receta —por pie, pisada normal y aterrizaje— dura lo de su banda
// y no satura. Ambiente del SHAFT: el zumbido sube con la corrupción y el latido solo suena en el aviso (90–99 %).
// Lo que se mide aquí es duración, nivel y forma de los parámetros; cómo suena queda «pendiente de oído».
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { SURFACES, stepKey, surfaceOf } from "../src/game/surfaces";
import {
  STEP_TABLE, STEP_IDS, FOOT, LANDING, renderStep, stepRecipe, peakOf, audibleDur, SR,
  shaftHum, shaftHeartbeat, renderBeat, renderHum, WARN, type Foot, type StepId,
} from "../src/game/synthsurf";

const PEAK_MAX = 0.9; // margen bajo 1,0 (sin saturar al sumarse a la muestra con su ganancia)
const FEET: Foot[] = ["L", "R"];
const manifest = JSON.parse(readFileSync(resolve(__dirname, "..", "assets", "sonidos", "manifest.json"), "utf8"));

describe("pasos por superficie: cobertura", () => {
  it("hay receta para las 9 superficies de surfaces.ts y la variante del SHAFT", () => {
    expect(SURFACES.length).toBe(9);
    for (const id of STEP_IDS) expect(STEP_TABLE[id as StepId], id).toBeDefined();
    expect(Object.keys(STEP_TABLE).sort()).toEqual([...STEP_IDS].sort());
  });
  it("cubre las etiquetas de suelo que declara hoy el código del mundo (userData.surface)", () => {
    const dir = resolve(__dirname, "..", "src", "game");
    const tags = new Set<string>();
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts"))) {
      const src = readFileSync(resolve(dir, f), "utf8");
      for (const m of src.matchAll(/userData\.surface\s*=\s*"([a-z]+)"/g)) tags.add(m[1]);
    }
    expect(tags.size).toBeGreaterThanOrEqual(3); // baldosa (hall), rejilla (pasarelas), metal (vigas) a 17-12
    for (const t of tags) expect(STEP_TABLE[t as StepId], `etiqueta del mundo sin receta: ${t}`).toBeDefined();
  });
  it("y lo que deduce surfaceOf por material (sin etiqueta)", () => {
    const hints = [{}, { metalness: 0.8 }, { transparent: true, opacity: 0.4 }, { color: 0x6b4a30, roughness: 0.8 }, { roughness: 0.2 }];
    for (const h of hints) expect(STEP_TABLE[surfaceOf(h)]).toBeDefined();
  });
  it("reutiliza las muestras paso_* que ya suenan (misma clave que stepKey; existe en el pack)", () => {
    for (const s of SURFACES) {
      expect(STEP_TABLE[s].sample).toBe(stepKey(s));
      expect(manifest.efectos[STEP_TABLE[s].sample]?.length, s).toBeGreaterThan(0);
    }
    expect(manifest.efectos[STEP_TABLE.shaft.sample]?.length).toBeGreaterThan(0);
    expect(stepRecipe("baldosa", true).id).toBe("shaft");
  });
});

describe("pasos por superficie: duración y nivel medidos", () => {
  for (const id of STEP_IDS) {
    const r = STEP_TABLE[id as StepId];
    it(`${id}: duración dentro de [${r.band[0]}, ${r.band[1]}] s y pico ≤ ${PEAK_MAX} (2 pies × 12 pisadas)`, () => {
      let dMin = Infinity, dMax = 0, pMax = 0;
      for (const foot of FEET) for (let step = 0; step < 12; step++) {
        const x = renderStep(r, foot, { step });
        const d = audibleDur(x), p = peakOf(x);
        dMin = Math.min(dMin, d); dMax = Math.max(dMax, d); pMax = Math.max(pMax, p);
        expect(d, `${id} ${foot} #${step}`).toBeLessThan(x.length / SR); // la cola cabe en el búfer
      }
      expect(dMin).toBeGreaterThanOrEqual(r.band[0]);
      expect(dMax).toBeLessThanOrEqual(r.band[1]);
      expect(pMax).toBeLessThanOrEqual(PEAK_MAX);
      expect(pMax).toBeGreaterThan(0.08); // y se oye
    });
    it(`${id}: aterrizaje más largo y fuerte, sin saturar`, () => {
      for (const foot of FEET) {
        const n = renderStep(r, foot, { step: 3 }), l = renderStep(r, foot, { step: 3, landing: true });
        expect(peakOf(l)).toBeLessThanOrEqual(PEAK_MAX);
        expect(audibleDur(l)).toBeGreaterThan(audibleDur(n));
        expect(audibleDur(l)).toBeLessThanOrEqual(r.band[1] * LANDING.decay * 1.15);
      }
    });
  }
  it("variantes por pie: distintas entre sí, mismo nivel (±40 %), deterministas", () => {
    const rms = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
    expect(FOOT.L.pitch).toBeLessThan(1); expect(FOOT.R.pitch).toBeGreaterThan(1);
    for (const id of STEP_IDS) {
      const r = STEP_TABLE[id as StepId];
      const l = renderStep(r, "L", { step: 1 }), rr = renderStep(r, "R", { step: 1 });
      expect(l.some((v, i) => v !== rr[i]), id).toBe(true);
      const k = rms(l) / rms(rr);
      expect(k, id).toBeGreaterThan(0.6); expect(k, id).toBeLessThan(1.4);
      expect(renderStep(r, "L", { step: 1 })).toEqual(l);
    }
  });
});

describe("ambiente del SHAFT por corrupción", () => {
  it("el zumbido sube con la corrupción (tono, nivel, brillo, batido, ruido y trémolo no bajan nunca)", () => {
    let prev = shaftHum(0);
    for (let c = 1; c <= 100; c++) {
      const h = shaftHum(c);
      for (const k of ["freq", "gain", "cutoff", "detuneCents", "noise", "wobbleHz"] as const) expect(h[k], `${k} @${c}`).toBeGreaterThanOrEqual(prev[k]);
      prev = h;
    }
    expect(shaftHum(100).gain).toBeGreaterThanOrEqual(3 * shaftHum(0).gain);
    expect(shaftHum(-20)).toEqual(shaftHum(0)); expect(shaftHum(140)).toEqual(shaftHum(100));
  });
  it("el zumbido no satura a ningún nivel de corrupción", () => {
    for (let c = 0; c <= 100; c += 10) {
      const x = renderHum(shaftHum(c), 0.5);
      expect(peakOf(x), `@${c}`).toBeLessThanOrEqual(PEAK_MAX);
      expect(peakOf(x), `@${c}`).toBeGreaterThan(0.01);
    }
  });
  it("latido solo en el aviso 90–99 % (ni antes ni en el 100 %)", () => {
    for (let c = 0; c < WARN[0]; c += 0.5) expect(shaftHeartbeat(c), `@${c}`).toBeNull();
    expect(shaftHeartbeat(100)).toBeNull();
    for (let c = 90; c < 100; c += 0.5) expect(shaftHeartbeat(c), `@${c}`).not.toBeNull();
  });
  it("el latido se acelera, es grave, no se solapa consigo mismo y no satura", () => {
    let prev = 0;
    for (let c = 90; c < 100; c += 0.5) {
      const b = shaftHeartbeat(c)!;
      expect(b.bpm).toBeGreaterThanOrEqual(prev); prev = b.bpm;
      expect(b.freq).toBeLessThanOrEqual(60);
      const x = renderBeat(b), d = audibleDur(x);
      expect(peakOf(x), `@${c}`).toBeLessThanOrEqual(PEAK_MAX);
      expect(d).toBeGreaterThanOrEqual(0.35); expect(d).toBeLessThanOrEqual(0.6);
      expect(d, `solape @${c}`).toBeLessThan(60 / b.bpm);
    }
    expect(shaftHeartbeat(99)!.bpm).toBeGreaterThan(shaftHeartbeat(90)!.bpm + 30);
  });
});
