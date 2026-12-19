// Medición de rendimiento (lote 0): ventana de estadísticas, prueba A/B y registro de sesión con los campos nuevos. Lógica pura.
import { describe, expect, it } from "vitest";
import { GpuTimer, PerfBench, PerfWindow, benchVerdict, percentile, textToBase64, type BenchStep } from "../src/game/perfstat";
import { SessionRecorder } from "../src/game/session";

describe("percentile", () => {
  it("mediana y p95 sobre una lista", () => {
    const a = Array.from({ length: 101 }, (_, i) => i); // 0..100
    expect(percentile(a, 0.5)).toBe(50);
    expect(percentile(a, 0.95)).toBe(95);
    expect(percentile([], 0.5)).toBe(0);
    expect(percentile([7], 0.95)).toBe(7);
  });
});

describe("PerfWindow", () => {
  it("fps, percentiles y tirones por umbral", () => {
    const w = new PerfWindow();
    for (let i = 0; i < 95; i++) w.push(16.7, 5);
    w.push(60, 20); w.push(120, 30); w.push(300, 40); w.push(55, 10); w.push(30, 8);
    const s = w.take()!;
    expect(s.n).toBe(100);
    expect(s.h50).toBe(4); // 60, 120, 300, 55
    expect(s.h100).toBe(2); // 120, 300
    expect(s.h250).toBe(1); // 300
    expect(s.dtMax).toBe(300);
    expect(s.dtP50).toBeCloseTo(16.7, 1);
    expect(s.fps).toBeGreaterThan(40); expect(s.fps).toBeLessThan(60);
    expect(s.gpuAvg).toBeNull();
    expect(w.size).toBe(0); // take() vacía
  });

  it("espera = fotograma real − CPU (si la CPU va holgada, el cuello es GPU/vsync)", () => {
    const w = new PerfWindow();
    for (let i = 0; i < 20; i++) w.push(33.3, 6, 28);
    const s = w.take()!;
    expect(s.cpuAvg).toBeCloseTo(6, 1);
    expect(s.esperaAvg).toBeCloseTo(27.3, 1);
    expect(s.gpuAvg).toBeCloseTo(28, 1); expect(s.gpuP95).toBeCloseTo(28, 1);
  });

  it("ignora valores inválidos y devuelve null con menos de 2 fotogramas", () => {
    const w = new PerfWindow();
    w.push(NaN, 1); w.push(-5, 1); w.push(0, 1); w.push(16, NaN);
    expect(w.size).toBe(1);
    expect(w.take()).toBeNull();
  });
});

describe("GpuTimer", () => {
  it("sin extensión (o sin contexto) no hace nada ni lanza", () => {
    expect(new GpuTimer(null).supported).toBe(false);
    const t = new GpuTimer({ getExtension: () => null, createQuery: () => ({}), deleteQuery() {}, beginQuery() {}, endQuery() {}, getQueryParameter: () => 0, getParameter: () => 0, QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2 });
    expect(t.supported).toBe(false);
    t.begin(); t.end(); expect(t.poll()).toEqual([]);
  });

  it("con extensión: devuelve los ms de las consultas listas y descarta las disjuntas", () => {
    let disjoint = false; const ready = new Map<unknown, number>();
    const gl = {
      getExtension: () => ({ TIME_ELAPSED_EXT: 10, GPU_DISJOINT_EXT: 11 }),
      createQuery: () => { const q = {}; ready.set(q, 4_000_000); return q; }, // 4 ms
      deleteQuery() {}, beginQuery() {}, endQuery() {},
      getQueryParameter: (q: unknown, p: number) => (p === 2 ? ready.has(q) : ready.get(q)),
      getParameter: () => disjoint, QUERY_RESULT: 1, QUERY_RESULT_AVAILABLE: 2,
    };
    const t = new GpuTimer(gl);
    expect(t.supported).toBe(true);
    t.begin(); t.end();
    expect(t.poll()).toEqual([4]);
    disjoint = true; t.begin(); t.end();
    expect(t.poll()).toEqual([]);
  });
});

describe("PerfBench", () => {
  const mk = () => {
    const log: string[] = [];
    const steps: BenchStep[] = [
      { id: "base-1", label: "Normal", settleS: 1, apply: () => log.push("A+"), revert: () => log.push("A-") },
      { id: "res50", label: "Mitad", settleS: 1, apply: () => log.push("B+"), revert: () => log.push("B-") },
      { id: "base-2", label: "Normal 2", settleS: 1, apply: () => log.push("C+"), revert: () => log.push("C-") },
    ];
    let done: ReturnType<typeof Object> | null = null as never;
    const msgs: string[] = [];
    const b = new PerfBench(steps, { progress: (t) => msgs.push(t), done: (r) => { done = r as never; } }, 2);
    return { b, log, msgs, getDone: () => done as unknown as { id: string; stats: { fps: number } | null }[] | null };
  };

  it("aplica, espera, mide y deshace cada paso en orden", () => {
    const { b, log, getDone } = mk();
    b.start();
    expect(log).toEqual(["A+"]);
    // 1 s de espera + 2 s de medida por paso, a 50 fps (20 ms): 150 fotogramas por paso
    for (let i = 0; i < 150 * 3 + 5; i++) b.feed(20, 5, null);
    expect(b.active).toBe(false);
    expect(log).toEqual(["A+", "A-", "B+", "B-", "C+", "C-"]);
    const r = getDone()!;
    expect(r.map((x) => x.id)).toEqual(["base-1", "res50", "base-2"]);
    expect(r[0].stats!.fps).toBeCloseTo(50, 0);
  });

  it("abort deshace el paso aplicado y no sigue", () => {
    const { b, log, msgs } = mk();
    b.start();
    for (let i = 0; i < 80; i++) b.feed(20, 5);
    b.abort("prueba");
    expect(b.active).toBe(false);
    expect(log).toEqual(["A+", "A-"]);
    expect(msgs[msgs.length - 1]).toContain("cancelada");
    b.feed(20, 5); // ya no hace nada
    expect(log).toEqual(["A+", "A-"]);
  });

  it("un paso que lanza al aplicar no rompe la prueba", () => {
    const b = new PerfBench([{ id: "x", label: "X", settleS: 0.1, apply() { throw new Error("no"); }, revert() { throw new Error("no"); } }], { progress() {}, done() {} }, 0.1);
    expect(() => { b.start(); for (let i = 0; i < 30; i++) b.feed(20, 5); }).not.toThrow();
  });
});

describe("benchVerdict", () => {
  const st = (fps: number) => ({ n: 100, fps, dtP50: 1000 / fps, dtP95: 1200 / fps, dtMax: 40, h50: 0, h100: 0, h250: 0, cpuAvg: 6, cpuP95: 8, esperaAvg: 10, gpuAvg: null, gpuP95: null });
  it("señala el ajuste que más mejora respecto a la media de las bases", () => {
    const v = benchVerdict([
      { id: "base-1", label: "Normal", stats: st(40) },
      { id: "res50", label: "Resolución a la mitad", stats: st(58) },
      { id: "sinsombras", label: "Sin sombras", stats: st(42) },
      { id: "base-2", label: "Normal 2", stats: st(40) },
    ]);
    expect(v.baseFps).toBe(40);
    expect(v.best).toContain("Resolución a la mitad");
    expect(v.best).toContain("+45 %");
  });
  it("avisa si las dos bases difieren más de un 10 % y no inventa mejoras pequeñas", () => {
    const v = benchVerdict([
      { id: "base-1", label: "Normal", stats: st(40) },
      { id: "sinluces", label: "Sin luces", stats: st(41) },
      { id: "base-2", label: "Normal 2", stats: st(50) },
    ]);
    expect(v.lines.some((l) => l.startsWith("AVISO"))).toBe(true);
    expect(v.best).toBeNull();
  });
});

describe("registro de sesión con medidas reales", () => {
  it("la fila de rendimiento lleva tiempo real, tirones y CPU sin perder los campos de siempre", async () => {
    const files = new Map<string, string>();
    const io = { write: async (rel: string, b64: string) => { files.set(rel, b64); } };
    const rec = new SessionRecorder(io, async () => "QUJD", () => ({ calls: 120, tris: 50000 }), () => ({ modo: "hall", calidad: "medium" }));
    rec.start();
    for (let i = 0; i < 700; i++) { rec.frame(i === 5 ? 200 : 16.7, 6, 5); rec.tick(1 / 60); }
    rec.stop(); await new Promise((r) => setTimeout(r, 0));
    const key = [...files.keys()].find((k) => k.endsWith("eventos.jsonl"))!;
    const rows = new TextDecoder().decode(Uint8Array.from(atob(files.get(key)!), (c) => c.charCodeAt(0))).trim().split("\n").map((l) => JSON.parse(l));
    const perf = rows.find((r) => r.e === "rendimiento");
    expect(perf).toBeTruthy();
    expect(perf.calls).toBe(120); expect(perf.tris).toBe(50000); expect(perf.modo).toBe("hall"); expect(perf.calidad).toBe("medium");
    expect(perf.dtMax).toBe(200); expect(perf.h100).toBe(1); expect(perf.cpuMs).toBeCloseTo(6, 1); expect(perf.gpuMs).toBeCloseTo(5, 1);
    expect(typeof perf.fps).toBe("number");
  });
  it("sin medidas de fotograma la fila sigue siendo la de siempre", async () => {
    const files = new Map<string, string>();
    const io = { write: async (rel: string, b64: string) => { files.set(rel, b64); } };
    const rec = new SessionRecorder(io, async () => "QUJD", () => ({ calls: 1, tris: 2 }), () => ({}));
    rec.start(); for (let i = 0; i < 700; i++) rec.tick(1 / 60); rec.stop(); await new Promise((r) => setTimeout(r, 0));
    const key = [...files.keys()].find((k) => k.endsWith("eventos.jsonl"))!;
    const perf = new TextDecoder().decode(Uint8Array.from(atob(files.get(key)!), (c) => c.charCodeAt(0))).trim().split("\n").map((l) => JSON.parse(l)).find((r) => r.e === "rendimiento");
    expect(perf.dtP50).toBeUndefined(); expect(perf.fps).toBeGreaterThan(0);
  });
});

describe("textToBase64", () => {
  it("codifica UTF-8", () => { expect(atob(textToBase64("añ"))).toBe(String.fromCharCode(0x61, 0xc3, 0xb1)); });
});
