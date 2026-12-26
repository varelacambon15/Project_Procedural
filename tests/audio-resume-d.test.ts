// Bloque D (sonido): (3) el AudioContext se crea al cargar el pack, antes del primer gesto, así que nace suspendido:
// `resumeAudio()` lo reanuda y main.ts lo llama con el primer gesto, retirando el listener cuando ya corre.
// (4) hurtCue y armorCue «move» sueltan sus nodos al terminar (patrón de fxsound.ts), no por parada global de zona.
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

class FakeNode {
  disconnected = false;
  onended: (() => void) | null = null;
  connect(n: unknown) { return n; }
  disconnect() { this.disconnected = true; }
}
class FakeAudioContext {
  state = "suspended";
  currentTime = 0;
  sampleRate = 48000;
  destination = new FakeNode();
  nodes: FakeNode[] = [];
  resume = vi.fn(async () => { this.state = "running"; });
  private add<T extends FakeNode>(n: T): T { this.nodes.push(n); return n; }
  createGain() { return this.add(Object.assign(new FakeNode(), { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} } })); }
  createDynamicsCompressor() { return this.add(Object.assign(new FakeNode(), { threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} })); }
  createStereoPanner() { return this.add(Object.assign(new FakeNode(), { pan: { value: 0 } })); }
  createOscillator() { return this.add(Object.assign(new FakeNode(), { type: "sine", frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, start() {}, stop() {} })); }
  createBufferSource() { return this.add(Object.assign(new FakeNode(), { buffer: null, start() {}, stop() {} })); }
  createBiquadFilter() { return this.add(Object.assign(new FakeNode(), { type: "lowpass", Q: { value: 0 }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } })); }
  createBuffer(_ch: number, len: number) { return { getChannelData: () => new Float32Array(len) }; }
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

describe("Bloque D: nodos que se sueltan al terminar", () => {
  async function withFakeCtx<T>(f: (audio: typeof import("../src/game/audio"), ctx: FakeAudioContext) => T): Promise<T> {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    vi.resetModules();
    try {
      const audio = await import("../src/game/audio");
      const ctx = audio.audio() as unknown as FakeAudioContext;
      ctx.state = "running"; ctx.currentTime = 1; // (hurtCue limita a uno cada 90 ms: fuera de la ventana inicial)
      return f(audio, ctx);
    } finally { vi.unstubAllGlobals(); }
  }

  it("hurtCue: el panoramizador se desconecta cuando acaba el golpe", async () => {
    const res = await withFakeCtx(({ hurtCue }, ctx) => {
      hurtCue(true, 0.5);
      const panner = ctx.nodes.find((n) => "pan" in n);
      const osc = ctx.nodes.find((n) => typeof n.onended === "function");
      expect(panner, "crea el panoramizador").toBeTruthy();
      expect(osc, "el oscilador avisa al acabar").toBeTruthy();
      expect(panner!.disconnected).toBe(false);
      osc!.onended!();
      return panner!.disconnected;
    });
    expect(res).toBe(true);
  });

  it("armorCue «move»: el soplo suelta su nodo al acabar la fuente", async () => {
    const res = await withFakeCtx(({ armorCue }, ctx) => {
      armorCue("kickoff"); // familia «move» (ver ARMOR_CUE)
      const src = ctx.nodes.find((n) => typeof n.onended === "function");
      const gain = ctx.nodes.find((n) => "gain" in n && (n as unknown as { gain: { value: number } }).gain.value === 0.12);
      expect(src, "la fuente avisa al acabar").toBeTruthy();
      expect(gain, "el nodo final del soplo").toBeTruthy();
      expect(gain!.disconnected).toBe(false);
      src!.onended!();
      return gain!.disconnected;
    });
    expect(res).toBe(true);
  });
});
