import { afterEach, describe, expect, it, vi } from "vitest";
import { padPhrase, padStyleOf, padText, setPadStyle } from "../src/game/padicons";

afterEach(() => { setPadStyle("xbox"); vi.unstubAllGlobals(); });

describe("botones del mando según la marca", () => {
  it("reconoce los de Sony por el nombre y deja el resto como Xbox", () => {
    expect(padStyleOf("DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)")).toBe("ps");
    expect(padStyleOf("Xbox Wireless Controller")).toBe("xbox");
    expect(padStyleOf("8BitDo Pro 2")).toBe("xbox");
  });
  it("cambia botones y no palabras sueltas", () => {
    setPadStyle("ps");
    expect(padText("LT / RT")).toBe("L2 / R2"); expect(padText("Ⓐ")).toBe("✕");
    expect(padPhrase("Start raid")).toBe("Start raid"); expect(padPhrase("Ⓨ cambiar · Start pausa")).toBe("△ cambiar · Options pausa");
  });
});

describe("stick izquierdo como cruceta en los menús", () => {
  it("un empujón es un paso; mantenido, repite; en zona muerta, nada", async () => {
    const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    vi.stubGlobal("navigator", { getGamepads: () => [pad] });
    const { Input } = await import("../src/game/input");
    const I = Object.create(Input.prototype) as { padRepeat(dt: number, e: boolean[]): boolean[] } & Record<string, unknown>;
    Object.assign(I, { dpadHeld: [0, 0, 0, 0], stickNav: true, stickDir: -1, stickT: 0, deadL: 0.16 }); // (deadL: ajuste por defecto, lo que stickAsDpad lee desde la zona muerta configurable)
    const pasos = (n: number, b: number) => { let c = 0; for (let i = 0; i < n; i++) if (I.padRepeat(1 / 60, [])[b]) c++; return c; };
    pad.axes = [0.2, -0.3, 0, 0]; expect(pasos(60, 12)).toBe(0);
    pad.axes = [0.1, 1, 0, 0]; expect(pasos(12, 13)).toBe(1);
    pad.axes = [0, 0, 0, 0]; pasos(2, 13); pad.axes = [1, 0, 0, 0]; expect(pasos(60, 15)).toBeGreaterThan(4);
    I.stickNav = false; pad.axes = [0, 0, 0, 0]; pasos(2, 13); pad.axes = [0, 1, 0, 0]; expect(pasos(30, 13)).toBe(0);
  });
});
