// Voces de enemigo por estado: paso, motor, alerta (call), daño (hurt), salto (jump) y disparo.
// Medido por tools/voces-enemigo.ts (2000 semillas) sin tocar datos; aquí, las fuentes reales.
import "./cortesdom";
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS } from "../src/game/dummies";
import { FOE_VOICES, STEP_DB, soundsOf } from "../src/game/foedefs";
import { FOE_CALLS, FOE_LOOPS, FOE_SHOTS, renderFoe, variantsOf, type FoeSoundId } from "../src/game/foesynth";
import { rng } from "../src/game/raidgen";

const SIN_VOZ = ["condenser", "core", "coremod", "nodule", "overcharge", "pylon"]; // audio-enemigos.test.ts:60
const ALERTA_MUDA_DECLARADA = new Set(["roller"]); // foedefs.ts:36; sin receta "bola" en foesynth.ts:82-85

describe("voces por estado (foedefs.ts:7-15, foesound.ts:149-166)", () => {
  it("todo estado emitido por un kind tiene su receta o su muestra del pack", () => {
    const manifest = JSON.parse(readFileSync("assets/sonidos/manifest.json", "utf8")) as { tipos?: Record<string, { disparo?: string[] }> };
    for (const [kind, v] of Object.entries(FOE_VOICES)) {
      const ids = (["duro", "metal", "blando"] as const).flatMap((f) => soundsOf(kind, f));
      if (v.step) {
        expect(v.step in STEP_DB, `${kind} paso`).toBe(true);
        for (const f of ["duro", "metal", "blando"]) expect(ids, `${kind} paso:${f}`).toContain(`paso:${v.step}:${f}`);
      }
      if (v.loop) expect(v.loop.id in FOE_LOOPS && ids.includes(`bucle:${v.loop.id}` as FoeSoundId), `${kind} motor`).toBe(true);
      for (const c of [v.call, v.hurt, v.jump]) if (c) expect(c in FOE_CALLS && ids.includes(`voz:${c}` as FoeSoundId), `${kind} voz:${c}`).toBe(true);
      if (v.shot) {
        if ("synth" in v.shot) expect(v.shot.synth in FOE_SHOTS && ids.includes(`tiro:${v.shot.synth}` as FoeSoundId), `${kind} tiro`).toBe(true);
        else expect(manifest.tipos?.[v.shot.pack]?.disparo?.length, `${kind} pack:${v.shot.pack}`).toBeGreaterThan(0);
      }
    }
  });
  it("lo que el emisor siempre pide tiene línea: daño en todos, paso o motor en todos, paso en humanoides", () => {
    for (const [kind, v] of Object.entries(FOE_VOICES)) {
      expect(v.hurt, `${kind} hurt (foesound.ts:165)`).toBeTruthy();
      expect(v.step || v.loop, `${kind} paso/motor`).toBeTruthy();
      if (!KINDS[kind].shape) expect(v.step, `${kind} paso`).toBeTruthy();
      if (!v.call) expect(ALERTA_MUDA_DECLARADA.has(kind), `${kind} alerta muda no declarada`).toBe(true);
    }
  });
  it("el conjunto sin voz es exactamente el declarado (audio-enemigos:60)", () => {
    expect(Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort()).toEqual([...SIN_VOZ].sort());
  });
  it("sin claves duplicadas en el literal de FOE_VOICES (ponderarían en silencio)", () => {
    const src = readFileSync("src/game/foedefs.ts", "utf8");
    const raw = src.slice(src.indexOf("export const FOE_VOICES"), src.indexOf("\n};", src.indexOf("export const FOE_VOICES")));
    const block = raw.slice(raw.indexOf("{")).split("\n").filter((l) => !l.trimStart().startsWith("//")).join("\n");
    const nested = new Set(["step", "call", "hurt", "jump", "loop", "shot", "id", "db", "synth", "pack", "gain", "rate", "pitch", "big", "moving", "gait"]);
    const keys = [...block.matchAll(/(\w+):/g)].map((m) => m[1]).filter((x) => !nested.has(x));
    expect(keys).toHaveLength(Object.keys(FOE_VOICES).length);
    expect(new Set(keys).size, "sin duplicadas").toBe(keys.length);
  });
  it("toda receta declarada suena para algún kind y estado", () => {
    const usedCalls = new Set<string>(), usedLoops = new Set<string>(), usedShots = new Set<string>();
    for (const v of Object.values(FOE_VOICES)) {
      for (const c of [v.call, v.hurt, v.jump]) if (c) usedCalls.add(c);
      if (v.loop) usedLoops.add(v.loop.id);
      if (v.shot && "synth" in v.shot) usedShots.add(v.shot.synth);
    }
    for (const c of Object.keys(FOE_CALLS)) expect(usedCalls.has(c), `voz:${c}`).toBe(true);
    for (const l of Object.keys(FOE_LOOPS)) expect(usedLoops.has(l), `bucle:${l}`).toBe(true);
    for (const s of Object.keys(FOE_SHOTS)) expect(usedShots.has(s), `tiro:${s}`).toBe(true);
  });
});

describe("selección de variante sembrada y pack en disco", () => {
  it("con semillas concretas, la variante elegida por pick() suena (finita y no muda)", () => {
    const voiced = Object.keys(FOE_VOICES).sort();
    for (const seed of [1, 7, 42, 1999]) {
      const kind = voiced[seed % voiced.length];
      const r = rng(seed);
      for (const id of soundsOf(kind, "duro")) {
        const v = Math.floor(r() * variantsOf(id));
        const x = renderFoe(id, v, 8000);
        expect(x.length, `${kind} ${id}`).toBeGreaterThan(0);
        expect(x.every(Number.isFinite), `${kind} ${id}`).toBe(true);
        expect(Math.max(...x.map(Math.abs)), `${kind} ${id}#${v}`).toBeGreaterThan(0);
      }
    }
  });
  it("el manifiesto de disparos del pack: sin duplicar (ponderar) y con fichero >0", () => {
    const manifest = JSON.parse(readFileSync("assets/sonidos/manifest.json", "utf8")) as { tipos?: Record<string, { disparo?: string[] }> };
    for (const w of ["rifle", "sniper", "lmg", "smg", "pistol", "shotgun"]) {
      const l = manifest.tipos?.[w]?.disparo ?? [];
      expect(l.length, w).toBeGreaterThan(0);
      expect(new Set(l).size, `${w} sin duplicados`).toBe(l.length);
      for (const f of l) {
        const p = `assets/sonidos/${f}`;
        expect(existsSync(p) && statSync(p).size > 0, `${w}:${f}`).toBe(true);
      }
    }
  });
});
