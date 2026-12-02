import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSamples, playSampleAt, sample, type SampleHandle } from "../src/game/audio";
import { Radio } from "../src/game/radio";

vi.mock("../src/game/audio", () => ({
  loadSamples: vi.fn(),
  sample: vi.fn(),
  playSampleAt: vi.fn(),
}));

const loadSamplesMock = vi.mocked(loadSamples);
const sampleMock = vi.mocked(sample);
const playMock = vi.mocked(playSampleAt);
const pos = { x: 1, y: 2, z: 3 };
const listener = { x: 0, y: 1.7, z: 0 };
const quat = { x: 0, y: 0, z: 0, w: 1 };
const index = [
  { voz: "am_onyx", situacion: "spot", n: 1, texto: "Contact!", archivo: "am_onyx/spot_1.wav", duracion_s: 1 },
  { voz: "am_onyx", situacion: "spot", n: 2, texto: "There!", archivo: "am_onyx/spot_2.wav", duracion_s: 1 },
  { voz: "am_onyx", situacion: "lost", n: 1, texto: "Lost visual!", archivo: "am_onyx/lost_1.wav", duracion_s: 1 },
];
let fetchMock: ReturnType<typeof vi.fn>;

function respondsWith(body: unknown): Response {
  return { ok: true, json: async () => body } as Response;
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  loadSamplesMock.mockResolvedValue([]);
  sampleMock.mockReturnValue(null);
  playMock.mockReturnValue(null);
});

afterEach(() => vi.unstubAllGlobals());

describe("radio de escuadra", () => {
  it("asigna una voz estable por id entre las cuatro disponibles", () => {
    const radio = new Radio();
    expect([0, 1, 2, 3].map((id) => radio.voiceFor(id))).toEqual(["am_onyx", "am_adam", "bm_george", "bm_lewis"]);
    expect(radio.voiceFor(4)).toBe(radio.voiceFor(0));
    expect(radio.voiceFor(-1)).toBe(radio.voiceFor(3));
    expect(new Radio().voiceFor(17)).toBe(radio.voiceFor(17));
  });

  it("carga el índice y precarga todas las rutas relativas al pack de sonidos", async () => {
    fetchMock.mockResolvedValue(respondsWith(index));
    const radio = new Radio();
    await expect(radio.load()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith("./sonidos/voces/indice.json");
    expect(loadSamplesMock).toHaveBeenCalledWith([
      "voces/am_onyx/spot_1.wav", "voces/am_onyx/spot_2.wav", "voces/am_onyx/lost_1.wav",
    ]);
  });

  it("say respeta la puerta, usa ganancia 0,8 y no repite la última frase de esa voz y situación", async () => {
    fetchMock.mockResolvedValue(respondsWith(index));
    sampleMock.mockImplementation((file) => ({ file }) as unknown as AudioBuffer);
    playMock.mockReturnValue({} as SampleHandle);
    const radio = new Radio();
    await radio.load();

    expect(radio.say("spot", 0, pos, listener, quat, 0)).toBe(true);
    expect(radio.say("lost", 0, pos, listener, quat, 1)).toBe(false);
    expect(radio.say("lost", 0, pos, listener, quat, 2.2)).toBe(true);
    expect(radio.say("spot", 0, pos, listener, quat, 5)).toBe(false);
    expect(radio.say("spot", 0, pos, listener, quat, 8.2)).toBe(true);
    expect(playMock).toHaveBeenCalledTimes(3);
    expect(playMock.mock.calls[0].slice(1)).toEqual([0.8, pos, listener, quat]);
    const firstSpot = playMock.mock.calls[0][0] as unknown as { file: string };
    const secondSpot = playMock.mock.calls[2][0] as unknown as { file: string };
    expect(secondSpot.file).not.toBe(firstSpot.file);
  });

  it("una situación desconocida devuelve false sin bloquear el siguiente aviso", async () => {
    const unknown = { voz: "am_onyx", situacion: "inventada", n: 1, archivo: "am_onyx/inventada_1.wav" };
    fetchMock.mockResolvedValue(respondsWith([...index, unknown]));
    sampleMock.mockReturnValue({} as AudioBuffer);
    playMock.mockReturnValue({} as SampleHandle);
    const radio = new Radio();
    await radio.load();
    expect(radio.say("inventada", 0, pos, listener, quat, 0)).toBe(false);
    expect(radio.say("spot", 0, pos, listener, quat, 0)).toBe(true);
    expect(playMock).toHaveBeenCalledTimes(1);
  });

  it("sin índice queda inerte y load no propaga el error", async () => {
    fetchMock.mockRejectedValue(new Error("sin índice"));
    const radio = new Radio();
    await expect(radio.load()).resolves.toBeUndefined();
    expect(radio.say("spot", 0, pos, listener, quat, 0)).toBe(false);
    expect(loadSamplesMock).not.toHaveBeenCalled();
    expect(playMock).not.toHaveBeenCalled();
  });
});
