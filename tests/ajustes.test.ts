// Opciones de la tarea 24: migración de lo guardado, sensibilidad por mira, zona muerta y sacudidas.
import { afterEach, describe, expect, it, vi } from "vitest";
import { hasKey } from "../src/i18n";
import { BIND_ORDER, PAD_ORDER, stick } from "../src/game/input";
import { COLOR_MODES, lookScale, migrateSettings, RANGES, sideFov, zoomSensKey, type Settings } from "../src/game/settings";

const KEY = "pp.settings";
/** Evalúa `settings.ts` desde cero con ese guardado delante y devuelve también lo que queda escrito. */
async function boot(seed: string | null) {
  let v = seed;
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => (k === KEY ? v : null), setItem: (k: string, n: string) => { if (k === KEY) v = n; }, removeItem: () => { v = null; } } });
  vi.resetModules();
  return { m: await import("../src/game/settings"), stored: () => JSON.parse(v ?? "null") as Settings };
}
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; vi.resetModules(); });

describe("ajustes guardados: migración y datos dañados", () => {
  it("las sacudidas de sí/no pasan a intensidad sin perder lo elegido", async () => {
    expect((await boot(JSON.stringify({ mapV: 2, screenShake: true }))).m.settings.screenShake).toBe(1);
    expect((await boot(JSON.stringify({ mapV: 2, screenShake: false }))).m.settings.screenShake).toBe(0);
    expect((await boot(JSON.stringify({ mapV: 2, screenShake: 0.35 }))).m.settings.screenShake).toBe(0.35);
  });
  it("un guardado antiguo conserva lo suyo y estrena lo nuevo con el valor de siempre", async () => {
    const { m } = await boot(JSON.stringify({ mapV: 2, fov: 90, adsSens: 0.7, binds: { jump: "KeyJ" } }));
    expect(m.settings).toMatchObject({ fov: 90, adsSens: 0.7, binds: { jump: "KeyJ" }, zoomSens1: 1, zoomSens2: 1, zoomSens6: 1, padDeadL: 0.16, padDeadR: 0.16, colorblind: "off", textSize: 1 });
  });
  it("lo dañado vuelve a su valor y el resto se respeta", () => {
    const s = migrateSettings({ mapV: 2, fov: "90", sensitivity: null, volume: 7, padDeadL: -3, textSize: 9, colorblind: "arcoiris", quality: "ultra", minimap: "sí", binds: { jump: 4, use: "KeyH" }, padBinds: [], screenShake: NaN, night: true });
    expect(s).toMatchObject({ fov: 75, sensitivity: 1, volume: 1, padDeadL: 0, textSize: 1, colorblind: "off", quality: "ultra", minimap: true, binds: { use: "KeyH" }, padBinds: {}, screenShake: 1, night: true });
  });
  it("un guardado anterior con el ajuste arms retirado carga sin romper y conserva el resto", async () => {
    const { m } = await boot(JSON.stringify({ mapV: 2, arms: false, fov: 90, night: true }));
    expect(m.settings).toMatchObject({ fov: 90, night: true }); // la clave vieja queda inerte: nadie la lee
  });
  it("un guardado ilegible o que no es un objeto no impide arrancar", async () => {
    for (const bad of ["{rota", "null", "7", "[1,2]", "\"hola\""]) expect((await boot(bad)).m.settings.fov, bad).toBe(75);
  });
  it("lo que se cambia sobrevive a volver a abrir el juego", async () => {
    const a = await boot(null);
    const set: Partial<Settings> = { zoomSens1: 0.8, zoomSens2: 1.2, zoomSens6: 0.65, padDeadL: 0.08, padDeadR: 0.24, fov: 96, colorblind: "deutan", textSize: 1.3, screenShake: 0.4, reduceFlash: false };
    for (const [k, v] of Object.entries(set)) a.m.setSetting(k as keyof Settings, v as never);
    expect((await boot(JSON.stringify(a.stored()))).m.settings).toMatchObject(set);
  });
  it("cargar una partida antigua no borra las opciones de la persona, y en un equipo nuevo valen las de la partida", async () => {
    const a = await boot(JSON.stringify({ mapV: 2, textSize: 1.3, colorblind: "protan", screenShake: 0.2 }));
    a.m.replaceSettings({ mapV: 2, screenShake: true as never, volume: 0.3 });
    expect(a.m.settings).toMatchObject({ textSize: 1.3, colorblind: "protan", screenShake: 0.2, volume: 0.3 });
    const b = await boot(null);
    b.m.replaceSettings({ mapV: 2, screenShake: false as never, fov: 88 });
    expect(b.m.settings).toMatchObject({ screenShake: 0, fov: 88 });
  });
});

describe("sensibilidad por aumento de la mira", () => {
  const ZOOMS = [1, 1.1, 1.15, 1.25, 1.3, 1.35, 2, 2.5, 3, 4, 4.5, 5, 6, 8, 10, 12], one = { adsSens: 1, zoomSens1: 1, zoomSens2: 1, zoomSens6: 1 };
  it("con todo a 1 el giro es exactamente el de antes, con cualquier mira y sensibilidad al apuntar", () => {
    const before = (ads: number, z: number, k: number) => (1 - k * (1 - 1 / Math.max(1.5, z))) * (1 + (ads - 1) * k);
    for (const z of ZOOMS) for (const k of [0, 0.3, 1]) for (const ads of [0.3, 1, 1.7]) expect(lookScale({ ...one, adsSens: ads }, z, k)).toBe(before(ads, z, k));
  });
  it("cada mira usa solo su grupo y sin apuntar no cambia nada", () => {
    expect(ZOOMS.map((z) => zoomSensKey(z).slice(-1)).join("")).toBe("1111112222266666");
    const s = { ...one, zoomSens2: 0.5 };
    expect(lookScale(s, 3, 1)).toBeCloseTo(lookScale(one, 3, 1) / 2, 10);
    expect(lookScale(s, 1.25, 1)).toBe(lookScale(one, 1.25, 1));
    expect(lookScale(s, 8, 1)).toBe(lookScale(one, 8, 1));
    expect(lookScale(s, 3, 0)).toBe(1);
  });
});

describe("zona muerta del mando", () => {
  it("con el 16 % de siempre el stick responde como antes", () => {
    const before = (v: number, c: number) => (Math.abs(v) < 0.16 ? 0 : Math.sign(v) * Math.pow((Math.abs(v) - 0.16) / 0.84, c));
    for (let v = -1; v <= 1; v += 0.05) for (const c of [1, 2.2]) expect(stick(v, c, 0.16)).toBeCloseTo(before(v, c), 12);
  });
  it("cada stick respeta la suya y a tope siempre llega a 1", () => {
    for (const d of [0, 0.16, 0.5]) { expect(stick(1, 1, d)).toBeCloseTo(1); expect(stick(-1, 2.2, d)).toBeCloseTo(-1); expect(stick(0, 1, d)).toBe(0); }
    expect(stick(0.2, 1, 0.1)).toBeGreaterThan(0); expect(stick(0.2, 2.2, 0.3)).toBe(0);
  });
});

describe("textos y límites de las opciones nuevas", () => {
  it("todo tiene texto en los dos idiomas", () => {
    const keys = [...Object.keys(RANGES).map((k) => `set.${k}`), ...COLOR_MODES.map((m) => `set.cb.${m}`), ...["foe", "boss", "ally", "goal"].map((k) => `set.cb.${k}`), "set.stickL", "set.stickR", ...BIND_ORDER.map((a) => `bind.${a}`), ...PAD_ORDER.map((a) => `pbind.${a}`)];
    for (const l of ["es", "en"] as const) expect(keys.filter((k) => !hasKey(l, k))).toEqual([]);
  });
  it("el campo de visión dice cuánto se ve a lo ancho", () => { expect(sideFov(75, 16 / 9)).toBe(108); expect(sideFov(60, 16 / 9)).toBe(91); expect(sideFov(100, 16 / 9)).toBe(129); });
});
