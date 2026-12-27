// Ficha del clon en el catálogo estático (clone-ficha): KINDS.clone, modelo soldado_base y voz soldado decidida.
// La escena Three no se ejecuta: calentamiento (main.ts:1689) y spawn se citan por parseo.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS, enemyWeapon } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, HUMANOID_HEIGHT, HUMANOID_SHAPES, HUMANOID_SILUETA, humanoidFor } from "../src/game/enemymodels";
import { FOE_VOICES, soundsOf } from "../src/game/foedefs";

const srcHunt = readFileSync("src/game/clonehunt.ts", "utf8");
const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcE12 = readFileSync("tests/e12.test.ts", "utf8");

describe("ficha «clone» en el catálogo (dummies.ts:71)", () => {
  it("es el literal que se registraba en runtime, sin shape/boss/scale añadidos", () => {
    expect(KINDS.clone).toEqual({ key: "clone", health: 2000, level: 20, gun: "rifle", cy: 1.08, top: 1.91 });
  });
  it("campos válidos para Kind: gun en la unión declarada y cy<top", () => {
    const gunUnion = [...(srcDummies.match(/gun\?: ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(gunUnion).toContain(KINDS.clone.gun);
    expect(KINDS.clone.cy).toBeGreaterThan(0);
    expect(KINDS.clone.top).toBeGreaterThan(KINDS.clone.cy!);
    expect(enemyWeapon("clone")).toBe("rifle"); // (dummies.ts:225)
  });
  it("el catálogo entero sigue sano: 68 fichas, keys y subconjuntos", () => {
    expect(Object.keys(KINDS).length).toBe(68); // (27/12: el ciberrecluta y el androide tirador; los trece del 27/12, tanda27.ts, y antes 49: 41 + clone + los cuatro cuerpo a cuerpo del 24/12 + railturret + houndblind + zapdrone)
    expect(Object.keys(KINDS).filter((k) => k === "clone")).toHaveLength(1);
    for (const [k, v] of Object.entries(KINDS)) {
      expect(v.key, k).toBe(k);
      expect(v.health > 0 && v.level > 0, k).toBe(true);
    }
    for (const k of Object.keys(HUMANOID_FOR_KIND)) expect(k in KINDS, `modelo sin ficha: ${k}`).toBe(true);
    for (const k of Object.keys(FOE_VOICES)) expect(k in KINDS, `voz sin ficha: ${k}`).toBe(true);
  });
  it("ya no hay registro runtime con cast en clonehunt y el spawn sigue siendo único", () => {
    expect(/K\.clone = \{/.test(srcHunt)).toBe(false);
    expect(/HUMANOID_FOR_KIND/.test(srcHunt)).toBe(false);
    expect([...srcHunt.matchAll(/hooks\.spawn\("clone"/g)]).toHaveLength(1);
  });
});

describe("modelo del clon: soldado_base con silueta neutra (enemymodels.ts:27-35,236)", () => {
  it("humanoidFor resuelve soldado_base, con altura y tabla de silueta", () => {
    expect(humanoidFor("clone")).toBe("soldado_base");
    expect(HUMANOID_SHAPES).toContain("soldado_base");
    expect(HUMANOID_HEIGHT.soldado_base).toBeGreaterThan(1.5);
    expect(HUMANOID_SILUETA.clone).toEqual({ torso: [1, 1, 1] }); // (neutra: sin prendas ni estirón, como cuando la entrada no existía y humanoidSilhouette retornaba)
    const base = Object.keys(HUMANOID_FOR_KIND).filter((k) => HUMANOID_FOR_KIND[k] === "soldado_base").sort();
    expect(base).toEqual(["basic", "clone", "cyberrecruit", "cyberrifle", "cybershock", "medic"]);
  });
});

describe("voz del clon: receta soldado existente, sin inventar audio (foedefs.ts:20-24)", () => {
  it("FOE_VOICES.clone es la receta soldado (paso media + voz/dolor de soldado)", () => {
    expect(FOE_VOICES.clone).toEqual(FOE_VOICES.basic);
    expect(FOE_VOICES.clone).toMatchObject({ step: "media", call: "soldado", hurt: "soldado_ay" });
    for (const f of ["duro", "metal", "blando"] as const) expect(soundsOf("clone", f)).toContain("paso:media:" + f);
    expect(soundsOf("clone", "duro")).toContain("voz:soldado");
    expect(soundsOf("clone", "duro")).toContain("voz:soldado_ay");
  });
  it("el conjunto sin voz no se mueve: sigue en 6 (audio-enemigos.test.ts:60 sin cambios)", () => {
    expect(Object.keys(KINDS).filter((k) => !FOE_VOICES[k]).sort()).toEqual(["condenser", "core", "coremod", "nodule", "overcharge", "pylon"]);
    for (const [k, v] of Object.entries(FOE_VOICES)) {
      expect(!!v.step || !!v.loop, k).toBe(true);
      expect(v.hurt, k).toBeTruthy();
      if (!KINDS[k].shape) expect(v.step, k).toBeTruthy();
    }
  });
});

describe("consumidores del catálogo tras la entrada (citas)", () => {
  it("el calentamiento de main.ts:1689 enumerará warm-clone una vez: aceptado, sin tocar main.ts", () => {
    expect(/for \(const k of Object\.keys\(KINDS\)\)/.test(srcMain)).toBe(true);
    expect(/warm-\$\{k\}/.test(srcMain)).toBe(true);
  });
  it("e12 no se ve afectado: clone no está en su conjunto MANIQUI (e12.test.ts:68)", () => {
    const maniqui = [...(srcE12.match(/MANIQUI = new Set\(\[([^\]]+)\]\)/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
    expect(maniqui.sort()).toEqual(["basic", "boss", "elite", "large", "small", "sturdy"]);
    expect(maniqui).not.toContain("clone");
  });
});
