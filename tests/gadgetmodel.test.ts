import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GADGET_MODEL_ALIAS, GADGET_MODEL_MISSING, GADGET_MODEL_SIZE, deployScale, deployTime, fitScale, gadgetModelUrl, loadGadgetModel, preloadGadgetModel } from "../src/game/gadgetmodel";
import { GADGET_KINDS_MODEL } from "../src/game/gadgetfx";
import { GADGET_KINDS, type GadgetKind } from "../src/game/gadgets";

const KINDS = Object.keys(GADGET_KINDS) as GadgetKind[];
const finite = (v: number) => Number.isFinite(v);

describe("modelos GLB del equipamiento", () => {
  it("deployScale está acotada, termina en 1 exacto y no produce NaN", () => {
    for (const kind of KINDS) {
      const dur = deployTime(kind);
      expect(dur).toBeGreaterThanOrEqual(0.3);
      expect(dur).toBeLessThanOrEqual(0.6);
      for (let i = 0; i <= 40; i++) {
        const st = deployScale(kind, (dur * i) / 40);
        for (const v of [st.sx, st.sy, st.sz, st.y]) expect(finite(v)).toBe(true);
        for (const v of [st.sx, st.sy, st.sz]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1.2); }
        expect(st.y).toBeGreaterThanOrEqual(0); expect(st.y).toBeLessThanOrEqual(0.1);
      }
      expect(deployScale(kind, dur)).toEqual({ sx: 1, sy: 1, sz: 1, y: 0, done: true });
      expect(deployScale(kind, dur * 10)).toEqual({ sx: 1, sy: 1, sz: 1, y: 0, done: true });
    }
    // Entradas raras: negativas o NaN no rompen (arrancan en el estado inicial).
    expect(deployScale("turret", -2).sy).toBe(0);
    expect(finite(deployScale("mine", NaN).y)).toBe(true);
  });

  it("cada despliegue crece en su eje (turret Y, shield X/Y) y la mina cae de forma monótona", () => {
    const dur = deployTime("turret");
    for (let i = 1; i <= 30; i++) expect(deployScale("turret", (dur * i) / 30).sy).toBeGreaterThanOrEqual(deployScale("turret", (dur * (i - 1)) / 30).sy);
    const sd = deployTime("shield");
    for (let i = 1; i <= 30; i++) {
      const a = deployScale("shield", (sd * (i - 1)) / 30), b = deployScale("shield", (sd * i) / 30);
      expect(b.sx).toBeGreaterThanOrEqual(a.sx); expect(b.sy).toBeGreaterThanOrEqual(a.sy);
    }
    const md = deployTime("mine");
    for (let i = 1; i <= 30; i++) expect(deployScale("mine", (md * i) / 30).y).toBeLessThanOrEqual(deployScale("mine", (md * (i - 1)) / 30).y);
  });

  it("la cúpula crece en onda (sobreimpulso leve) y vuelve al tamaño exacto", () => {
    const dur = deployTime("dome");
    let peak = 0;
    for (let i = 0; i <= 50; i++) peak = Math.max(peak, deployScale("dome", (dur * i) / 50).sx);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(1.1);
  });

  it("un id inexistente no rompe la carga: devuelve null", async () => {
    await expect(loadGadgetModel("no-existe" as GadgetKind)).resolves.toBeNull();
    await expect(loadGadgetModel("" as GadgetKind)).resolves.toBeNull();
  });

  it("cada tipo con modelo apunta a un GLB existente en assets/equipo3d (sin 404)", () => {
    const assetExists = (url: string) => existsSync(new URL(`../assets/equipo3d/${url.replace("./equipo3d/", "")}`, import.meta.url));
    for (const kind of GADGET_KINDS_MODEL) {
      const url = gadgetModelUrl(kind);
      expect(url, kind).not.toBeNull();
      expect(assetExists(url!), `${kind} -> ${url}`).toBe(true);
    }
    for (const kind of KINDS) {
      const url = gadgetModelUrl(kind);
      if (url) expect(assetExists(url), kind).toBe(true);
    }
    // Alias semánticos: gancho doble reutiliza hook.glb y el muro reutiliza shield.glb.
    expect(gadgetModelUrl("hook2")).toBe("./equipo3d/hook.glb");
    expect(gadgetModelUrl("barrier")).toBe("./equipo3d/shield.glb");
    expect(GADGET_MODEL_ALIAS).toEqual({ hook2: "hook", barrier: "shield" });
    // Los 4 nuevos sin GLB quedan fuera de la precarga y no tienen URL.
    expect([...GADGET_MODEL_MISSING].sort()).toEqual(["dampener", "drone", "healgen", "suppress"]);
    for (const kind of GADGET_MODEL_MISSING) {
      expect(gadgetModelUrl(kind), kind).toBeNull();
      expect(GADGET_KINDS_MODEL, kind).not.toContain(kind);
    }
  });

  it("los tipos sin GLB ni se precargan ni piden nada por red (respaldo primitiva)", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("sin red")));
    vi.stubGlobal("fetch", fetchSpy);
    try {
      for (const kind of GADGET_MODEL_MISSING) {
        preloadGadgetModel(kind);
        await expect(loadGadgetModel(kind)).resolves.toBeNull();
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });

  it("fitScale es segura: ni 0, ni NaN, ni infinito", () => {
    const sizes = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1e-9, 0, 0), new THREE.Vector3(0.5, 2, 1), new THREE.Vector3(NaN, 1, 1)];
    for (const size of sizes) for (const target of [0, -3, NaN, Infinity, 0.5, 5]) {
      const k = fitScale(size, target);
      expect(finite(k)).toBe(true); expect(k).toBeGreaterThan(0);
    }
    expect(fitScale(new THREE.Vector3(0.5, 2, 1), 4)).toBeCloseTo(2);
    expect(fitScale(new THREE.Vector3(0, 0, 0), 2)).toBe(1);
    for (const kind of KINDS) { expect(finite(GADGET_MODEL_SIZE[kind])).toBe(true); expect(GADGET_MODEL_SIZE[kind]).toBeGreaterThan(0); }
  });
});
