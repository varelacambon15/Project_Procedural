// Umbrales del nucleo de defensa (CORE_HP 2500, defense.ts:66): la vida bajaba en silencio (solo HUD numerico).
// Ahora coreAlerts (66 %/33 %) avisa una sola vez por umbral y partida, con el cue boom ya existente, desde
// hitCore (defensefx.ts:210). El aviso no es voz de radio (devuelve numeros): la guarda MUTE no aplica.
import "./cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CORE_ALERTS, CORE_HP, coreAlerts, coreWave } from "../src/game/defense";
import { DefenseFx } from "../src/game/defensefx";
import { rng } from "../src/game/raidgen";

const fxDe = (sounds: string[]) => {
  const fx = new DefenseFx(new THREE.Scene(), { enemies: () => [], onHit: () => {}, sound: (k) => { sounds.push(k); } });
  fx.setup(new THREE.Vector3(), 20, rng(7), [], "hangar");
  return fx;
};

describe("defensa-avisos: emisor puro por umbral", () => {
  it("coreAlerts: cruza en el umbral exacto, una vez por umbral gracias a seen", () => {
    expect(CORE_ALERTS).toEqual([0.66, 0.33]);
    const vacio = new Set<number>();
    expect(coreAlerts(1, vacio)).toEqual([]);
    expect(coreAlerts(0.7, vacio)).toEqual([]);
    expect(coreAlerts(0.66, vacio)).toEqual([0.66]); // (en el umbral ya cuenta)
    expect(coreAlerts(0.5, vacio)).toEqual([0.66]);
    expect(coreAlerts(0.5, new Set([0.66]))).toEqual([]);
    expect(coreAlerts(0.33, vacio)).toEqual([0.66, 0.33]);
    expect(coreAlerts(0.2, new Set([0.66, 0.33]))).toEqual([]);
    expect(coreAlerts(0, vacio)).toEqual([0.66, 0.33]);
    // (sin voz: solo numeros de umbral, jamas situacion de radio)
    for (const t of coreAlerts(0, vacio)) expect(typeof t).toBe("number");
  });
  it("semillas 1/42/1999: dano hasta morir emite [0.66, 0.33] sin repetir", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed), seen = new Set<number>(), emitted: number[] = [];
      let frac = 1;
      while (frac > 0) { frac = Math.max(0, frac - (2 + Math.floor(r() * 23)) / 100); for (const t of coreAlerts(frac, seen)) { seen.add(t); emitted.push(t); } }
      expect(emitted, `s${seed}`).toEqual([0.66, 0.33]);
    }
  });
});

describe("defensa-avisos: relevo real en hitCore", () => {
  it("un boom por umbral; reparar y recruzar no repite; el letal devuelve true", () => {
    const sounds: string[] = [];
    const fx = fxDe(sounds);
    expect(fx.core.hp).toBe(CORE_HP);
    fx.hitCore(1000); // (60 %)
    expect(sounds).toEqual(["boom"]);
    fx.hitCore(200); // (52 %: sin umbral nuevo)
    expect(sounds).toEqual(["boom"]);
    fx.hitCore(600); // (28 %)
    expect(sounds).toEqual(["boom", "boom"]);
    fx.core.hp = 2000; // (reparacion, como el repairer)
    fx.hitCore(1500); // (recruza en papel: ya sonaron)
    expect(sounds).toEqual(["boom", "boom"]);
    expect(fx.hitCore(99999)).toBe(true);
    expect(fx.core.hp).toBe(0);
    fx.clear();
  });
  it("el escudo absorbe antes que la vida: sin dano a hp no hay aviso", () => {
    const sounds: string[] = [];
    const fx = fxDe(sounds);
    fx.core.shield = 1000;
    expect(fx.hitCore(1000)).toBe(false); // (lo absorbe el escudo)
    expect(fx.core.hp).toBe(CORE_HP); expect(sounds).toEqual([]);
    fx.hitCore(900); // (64 %: cruza el 66)
    expect(sounds).toEqual(["boom"]);
    fx.clear();
  });
  it("un setup nuevo reinicia los umbrales (otra partida, otra emision)", () => {
    const sounds: string[] = [];
    const fx = fxDe(sounds);
    fx.hitCore(1000); expect(sounds).toEqual(["boom"]);
    fx.setup(new THREE.Vector3(), 20, rng(8), [], "hangar");
    fx.hitCore(1000); expect(sounds).toEqual(["boom", "boom"]);
    fx.clear();
  });
});

describe("defensa-avisos: intactos citados", () => {
  it("oleadas, HUD y precedencia decoy/escudo quedan como estaban", () => {
    const srcMain = readFileSync("src/game/main.ts", "utf8");
    const srcFx = readFileSync("src/game/defensefx.ts", "utf8");
    expect(srcMain).toContain('toast(t("df.wave"');
    expect(srcMain).toContain('toast(t("df.cleared"');
    expect(srcMain).toContain('toast(t("df.end"');
    expect(srcMain).toContain('t("df.hud"');
    expect(srcFx).toContain('behavior === "decoy"');
    expect(coreWave(5, rng(1))).toContain("warden"); // (jefe cada 5 oleadas, defense.ts:82-88)
    expect(CORE_HP).toBe(2500);
  });
});
