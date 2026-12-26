// Bloque D (sonido): el AudioContext se crea al cargar el pack, antes del primer gesto, así que nace suspendido.
// `resumeAudio()` lo reanuda y main.ts lo llama con el primer gesto (ratón, tecla o mando), retirando el listener
// cuando ya corre. Aquí se prueba con un AudioContext de mentira y con la fuente de main.ts.
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

class FakeNode {
  connect(n: unknown) { return n; }
  disconnect() { /* suelta */ }
}
class FakeAudioContext {
  state = "suspended";
  currentTime = 0;
  sampleRate = 48000;
  destination = new FakeNode();
  resume = vi.fn(async () => { this.state = "running"; });
  createGain() { return Object.assign(new FakeNode(), { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} } }); }
  createDynamicsCompressor() { return Object.assign(new FakeNode(), { threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }); }
}

const main = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8");

describe("Bloque D: contexto de audio suspendido", () => {
  it("resumeAudio reanuda el contexto si está suspended (y no hace nada si ya corre)", async () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.resetModules();
    try {
      const { audio, resumeAudio } = await import("../src/game/audio");
      const a = audio() as unknown as FakeAudioContext;
      expect(a.state).toBe("suspended");
      resumeAudio();
      expect(a.resume).toHaveBeenCalledTimes(1);
      expect(a.state).toBe("running");
      resumeAudio(); // ya no está suspendido: ni un resume más
      expect(a.resume).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });

  it("main.ts reanuda con el primer gesto y retira el listener cuando el contexto ya corre", () => {
    expect(main).toContain("resumeAudio");
    const go = main.match(/const go = \(\) => \{ resumeAudio\(\);[^\n]*\};/);
    expect(go, "listener de gesto que reanuda").not.toBeNull();
    expect(go![0]).toContain('audio().state === "running"');
    expect(go![0]).toContain("removeEventListener(ev, go)");
    expect(main).toContain('const EVS = ["pointerdown", "keydown", "gamepadconnected"] as const;');
  });
});
