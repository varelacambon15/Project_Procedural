import { describe, expect, it } from "vitest";
import { Pool, fxCaps, FX_CAPS_MEDIUM, TRACER_EVERY, TRACER_NEUTRAL, tracerColor, impactMaterial, impactColor, flashKindFor, FlashLimiter, type FxResource } from "../src/game/fxpool";

describe("pools de efectos: topes y reciclaje", () => {
  it("nunca superan el tope: acquire devuelve null al llenarse", () => {
    let made = 0;
    const p = new Pool<string>(3, () => `obj-${made++}`);
    expect(p.capacity).toBe(3);
    const got = [p.acquire(), p.acquire(), p.acquire()];
    expect(got).toEqual(["obj-0", "obj-1", "obj-2"]);
    expect(p.size).toBe(3);
    expect(p.acquire()).toBeNull();
    expect(made).toBe(3); // no crea la cuarta ranura al estar llena
  });

  it("reciclan: al liberar, la siguiente adquisición reutiliza el objeto", () => {
    let made = 0;
    const p = new Pool<number>(2, () => made++);
    const a = p.acquire()!, b = p.acquire()!;
    expect([a, b]).toEqual([0, 1]);
    p.release(a);
    expect(p.size).toBe(1);
    expect(p.freeCount).toBe(1);
    const c = p.acquire()!;
    expect(c).toBe(a);
    expect(made).toBe(2);
    expect(p.size).toBe(2);
  });

  it("ignoran liberaciones ajenas y flames repetidos no duplican ranuras", () => {
    const p = new Pool<string>(2, () => "x");
    const a = p.acquire()!;
    p.release("forastero");
    expect(p.size).toBe(1);
    expect(p.freeCount).toBe(0);
    p.release(a); p.release(a);
    expect(p.freeCount).toBe(1);
  });

  it("el reset se aplica en cada adquisición", () => {
    let n = 0;
    const p = new Pool<number>(1, () => 0, (v) => { void v; n++; });
    const v = p.acquire()!; p.release(v); p.acquire();
    expect(n).toBe(2);
  });

  it("muchos ciclos de adquirir/liberar no crean más de `cap` objetos y releaseAll vacía el pool", () => {
    let made = 0;
    const p = new Pool<number>(4, () => made++);
    for (let i = 0; i < 500; i++) {
      const got: number[] = [];
      for (let k = 0; k < 7; k++) { const v = p.acquire(); if (v !== null) got.push(v); }
      expect(got.length).toBe(4);
      expect(p.acquire()).toBeNull();
      for (const v of got) p.release(v);
    }
    expect(made).toBe(4); // solo se construyeron las 4 ranuras del tope
    expect(p.size).toBe(0);
    expect(p.freeCount).toBe(4);
    for (let k = 0; k < 4; k++) p.acquire();
    expect(p.size).toBe(4);
    p.releaseAll();
    expect(p.size).toBe(0);
    expect(p.freeCount).toBe(4);
    // forEachAll ve también las ranuras libres (limpieza de mallas de CombatFx al cambiar de calidad o disponer)
    const all: number[] = [];
    p.forEachAll((v) => all.push(v));
    expect(all.sort()).toEqual([0, 1, 2, 3]);
  });
});

describe("topes por calidad", () => {
  it("Bajo reduce todos los topes a la mitad (mínimo 1) y Medio/Alto son la referencia", () => {
    const low = fxCaps("low"), medium = fxCaps("medium"), high = fxCaps("high");
    const keys = Object.keys(FX_CAPS_MEDIUM) as FxResource[];
    for (const k of keys) {
      expect(medium[k]).toBe(FX_CAPS_MEDIUM[k]);
      expect(high[k]).toBe(FX_CAPS_MEDIUM[k]);
      expect(low[k]).toBe(Math.max(1, Math.floor(FX_CAPS_MEDIUM[k] / 2)));
      expect(low[k]).toBeLessThanOrEqual(medium[k]);
    }
  });

  it("un pool construido con el tope de Bajo respeta ese tope", () => {
    const cap = fxCaps("low").casing, p = new Pool<object>(cap, () => ({}));
    for (let i = 0; i < cap; i++) expect(p.acquire()).not.toBeNull();
    expect(p.acquire()).toBeNull();
    expect(p.size).toBe(cap);
  });

  it("las trazadoras son más frecuentes según sube la calidad", () => {
    expect(TRACER_EVERY.high).toBeLessThan(TRACER_EVERY.medium);
    expect(TRACER_EVERY.medium).toBeLessThan(TRACER_EVERY.low);
  });
});

describe("impactos por material", () => {
  it("clasifica metal, hormigón y carne", () => {
    expect(impactMaterial({ metal: true })).toBe("metal");
    expect(impactMaterial({ zone: "shield" })).toBe("concrete");
    expect(impactMaterial({ zone: "head" })).toBe("flesh");
    expect(impactMaterial({ zone: "body" })).toBe("flesh");
    expect(impactMaterial({ zone: "limb" })).toBe("flesh");
    expect(impactMaterial({})).toBe("concrete");
  });

  it("elige colores de la paleta de forma determinista con un rng inyectado", () => {
    expect(impactColor("metal", () => 0)).toBe(0xffd27a);
    expect(impactColor("concrete", () => 0.999)).toBe(0xd8d0c0);
    expect(impactColor("flesh", () => 0)).toBe(0xf0e6d8);
    expect(impactColor("flesh", () => 0.4)).toBe(0xc0b4a4);
  });
});

describe("color de las trazadoras", () => {
  it("es neutro por defecto (aunque el arma sea rara o épica) y solo cambia con elemento o efecto legendario", () => {
    expect(tracerColor()).toBe(TRACER_NEUTRAL);
    expect(tracerColor({ element: null })).toBe(TRACER_NEUTRAL);
    expect(tracerColor({ element: "fuego" })).not.toBe(TRACER_NEUTRAL);
    expect(tracerColor({ element: "electrico" })).not.toBe(TRACER_NEUTRAL);
    expect(tracerColor({ element: "explosive" })).not.toBe(TRACER_NEUTRAL);
    expect(tracerColor({ sig: "verdict", sigColor: "#ffd060" })).toBe("#ffd060");
    expect(tracerColor({ sig: "suncore" })).not.toBe(TRACER_NEUTRAL);
    // un elemento no pisa el color legendario
    expect(tracerColor({ element: "fuego", sig: "verdict", sigColor: "#ffd060" })).toBe("#ffd060");
  });
});

describe("fogonazos: tipo y tope por segundo", () => {
  it("elige el tipo según el arma (silenciada manda; escopeta, elemento o normal)", () => {
    expect(flashKindFor({})).toBe("normal");
    expect(flashKindFor({ quiet: true, type: "shotgun", element: "fuego" })).toBe("suppressed");
    expect(flashKindFor({ type: "shotgun" })).toBe("shotgun");
    expect(flashKindFor({ element: "electrico" })).toBe("electric");
    expect(flashKindFor({ element: "fuego" })).toBe("fire");
    expect(flashKindFor({ element: "explosive" })).toBe("normal");
  });

  it("la puerta deja pasar como mucho 3 fogonazos en cualquier ventana de 1 s", () => {
    const gate = new FlashLimiter();
    expect(gate.allow(0)).toBe(true);
    expect(gate.allow(100)).toBe(true);
    expect(gate.allow(200)).toBe(true);
    expect(gate.allow(300)).toBe(false); // cuarto en el mismo segundo: fuera
    expect(gate.allow(999)).toBe(false);
    expect(gate.allow(1000)).toBe(true); // el de t=0 ya salió de la ventana
    expect(gate.allow(1050)).toBe(false); // siguen 100, 200 y 1000 dentro
    expect(gate.allow(1101)).toBe(true); // el de t=100 sale
    expect(gate.allow(1150)).toBe(false);
    // Barrido de 10 s con disparo rápido: nunca más de 3 en 1 s
    const fast = new FlashLimiter(); const ok: number[] = [];
    for (let now = 0; now < 10000; now += 60) if (fast.allow(now)) ok.push(now);
    expect(ok.length).toBeGreaterThan(0);
    for (let i = 0; i < ok.length; i++) expect(ok.filter((t) => t >= ok[i] && t < ok[i] + 1000).length).toBeLessThanOrEqual(3);
  });
});
