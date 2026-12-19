// Medición de rendimiento (lote 0, 15/12): estadísticas por ventana de tiempo real, temporizador de GPU opcional y una
// prueba A/B (en el vestíbulo, con la cámara quieta) que apaga una cosa cada vez para ver qué sube los fps.
// La lógica no toca el DOM ni el renderizador: los efectos de cada paso, el reloj y la salida se inyectan (así se prueba en Node).
// Nada de esto cambia el aspecto del juego: solo mide, y solo se activa con el registro de sesión o la prueba (tecla F7).

export interface PerfStats {
  /** Fotogramas de la ventana. */ n: number;
  /** FPS medios (1000 / ms medio de fotograma real). */ fps: number;
  /** ms de fotograma real: mediana, percentil 95 y máximo. */ dtP50: number; dtP95: number; dtMax: number;
  /** Fotogramas de más de 50, 100 y 250 ms (tirones). */ h50: number; h100: number; h250: number;
  /** ms de CPU del fotograma (la función del fotograma, que incluye enviar el dibujo): media y percentil 95. */ cpuAvg: number; cpuP95: number;
  /** ms de espera = fotograma real − CPU (GPU + sincronía vertical). Si es grande y la CPU baja, el cuello es la GPU o el vsync. */ esperaAvg: number;
  /** ms de GPU (consulta de tiempo) o null si el navegador no la ofrece. */ gpuAvg: number | null; gpuP95: number | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
export function percentile(a: number[], p: number): number {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
}

/** Acumula fotogramas y entrega las estadísticas de la ventana (la sesión cada ~10 s; la prueba A/B por paso). */
export class PerfWindow {
  private dt: number[] = []; private cpu: number[] = []; private gpu: number[] = [];
  constructor(private readonly cap = 6000) {}
  get size() { return this.dt.length; }
  push(dtMs: number, cpuMs: number, gpuMs: number | null = null) {
    if (!(dtMs > 0) || !Number.isFinite(dtMs)) return;
    if (this.dt.length < this.cap) { this.dt.push(dtMs); this.cpu.push(Number.isFinite(cpuMs) ? Math.max(0, cpuMs) : 0); }
    if (gpuMs != null && Number.isFinite(gpuMs) && gpuMs >= 0 && this.gpu.length < this.cap) this.gpu.push(gpuMs);
  }
  reset() { this.dt = []; this.cpu = []; this.gpu = []; }
  /** Estadísticas de la ventana y vaciado; null si hay menos de 2 fotogramas. */
  take(): PerfStats | null {
    const n = this.dt.length;
    if (n < 2) { this.reset(); return null; }
    const dtAvg = avg(this.dt), cpuAvg = avg(this.cpu);
    const out: PerfStats = {
      n, fps: r1(1000 / dtAvg),
      dtP50: r1(percentile(this.dt, 0.5)), dtP95: r1(percentile(this.dt, 0.95)), dtMax: r1(Math.max(...this.dt)),
      h50: this.dt.filter((x) => x > 50).length, h100: this.dt.filter((x) => x > 100).length, h250: this.dt.filter((x) => x > 250).length,
      cpuAvg: r1(cpuAvg), cpuP95: r1(percentile(this.cpu, 0.95)), esperaAvg: r1(Math.max(0, dtAvg - cpuAvg)),
      gpuAvg: this.gpu.length ? r1(avg(this.gpu)) : null, gpuP95: this.gpu.length ? r1(percentile(this.gpu, 0.95)) : null,
    };
    this.reset();
    return out;
  }
}

/** Interfaz mínima de la extensión de consultas de tiempo (WebGL2: EXT_disjoint_timer_query_webgl2). */
interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
interface TimerGl {
  getExtension(name: string): unknown;
  createQuery(): unknown; deleteQuery(q: unknown): void;
  beginQuery(target: number, q: unknown): void; endQuery(target: number): void;
  getQueryParameter(q: unknown, pname: number): unknown; getParameter(pname: number): unknown;
  QUERY_RESULT: number; QUERY_RESULT_AVAILABLE: number;
}

/** Tiempo de GPU por fotograma con consultas de tiempo. Si el navegador no las ofrece (o fallan), no hace nada y `supported` es false. */
export class GpuTimer {
  private ext: TimerExt | null = null; private gl: TimerGl | null = null;
  private pending: unknown[] = []; private active: unknown = null;
  constructor(gl: unknown) {
    try {
      const g = gl as TimerGl | null;
      if (g && typeof g.createQuery === "function") { this.gl = g; this.ext = (g.getExtension("EXT_disjoint_timer_query_webgl2") as TimerExt | null) ?? null; }
    } catch { this.ext = null; }
  }
  get supported() { return !!this.ext; }
  /** Antes de dibujar el fotograma. */
  begin() {
    if (!this.ext || !this.gl || this.active) return;
    try { const q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.active = q; } catch { this.ext = null; }
  }
  /** Justo después de dibujarlo. */
  end() {
    if (!this.ext || !this.gl || !this.active) return;
    try { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.active); } catch { this.ext = null; }
    this.active = null;
    while (this.pending.length > 10) { try { this.gl.deleteQuery(this.pending.shift()); } catch { /* sin consulta */ } } // (si no se recogen, no se acumulan)
  }
  /** Resultados ya disponibles, en ms (se descartan los que el driver marca como «disjuntos»). */
  poll(): number[] {
    const out: number[] = [];
    if (!this.ext || !this.gl) return out;
    try {
      const gl = this.gl, disjoint = !!gl.getParameter(this.ext.GPU_DISJOINT_EXT);
      while (this.pending.length) {
        const q = this.pending[0];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
        this.pending.shift();
        const ns = Number(gl.getQueryParameter(q, gl.QUERY_RESULT)); gl.deleteQuery(q);
        if (!disjoint && Number.isFinite(ns)) out.push(ns / 1e6);
      }
    } catch { this.ext = null; }
    return out;
  }
}

// ---------- Prueba A/B ----------

export interface BenchStep {
  id: string; label: string;
  /** Segundos de espera antes de medir (apagar una luz o las sombras recompila los materiales: un tirón de varios segundos). */ settleS: number;
  apply(): void; revert(): void;
}
export interface BenchResult { id: string; label: string; stats: PerfStats | null }
export interface BenchHooks { progress(text: string): void; done(results: BenchResult[]): void }

/** Recorre los pasos: aplica, espera, mide MEASURE_S, deshace y sigue. Se alimenta con `feed` en cada fotograma. */
export class PerfBench {
  active = false;
  results: BenchResult[] = [];
  private i = -1; private phase: "settle" | "measure" = "settle"; private t = 0; private applied = false;
  private win = new PerfWindow();
  constructor(private readonly steps: BenchStep[], private readonly hooks: BenchHooks, private readonly measureS = 10) {}
  get totalSeconds() { return this.steps.reduce((s, x) => s + x.settleS + this.measureS, 0); }
  start() {
    if (this.active) return;
    this.results = []; this.i = -1; this.active = true; this.applied = false;
    this.next();
  }
  /** Cada fotograma real: ms desde el anterior, ms de CPU del fotograma, ms de GPU si hay. */
  feed(dtMs: number, cpuMs: number, gpuMs: number | null = null) {
    if (!this.active || !(dtMs > 0)) return;
    this.t += dtMs / 1000;
    const s = this.steps[this.i], n = this.steps.length;
    if (this.phase === "settle") {
      if (this.t >= s.settleS) { this.phase = "measure"; this.t = 0; this.win.reset(); }
      this.hooks.progress(`${this.i + 1}/${n} ${s.label}: preparando… ${Math.max(0, Math.ceil(s.settleS - this.t))} s`);
      return;
    }
    this.win.push(dtMs, cpuMs, gpuMs);
    this.hooks.progress(`${this.i + 1}/${n} ${s.label}: midiendo… ${Math.max(0, Math.ceil(this.measureS - this.t))} s`);
    if (this.t >= this.measureS) { this.results.push({ id: s.id, label: s.label, stats: this.win.take() }); this.next(); }
  }
  /** Cancela y deja todo como estaba (cambio de pantalla, pausa, salir del vestíbulo…). */
  abort(reason: string) {
    if (!this.active) return;
    this.undo(); this.active = false;
    this.hooks.progress(`Prueba cancelada: ${reason}`);
  }
  private undo() { if (this.applied && this.i >= 0 && this.i < this.steps.length) { try { this.steps[this.i].revert(); } catch { /* el paso ya estaba deshecho */ } } this.applied = false; }
  private next() {
    this.undo();
    this.i++;
    if (this.i >= this.steps.length) { this.active = false; this.hooks.done(this.results); return; }
    const s = this.steps[this.i];
    try { s.apply(); this.applied = true; } catch { this.applied = false; }
    this.phase = "settle"; this.t = 0; this.win.reset();
    this.hooks.progress(`${this.i + 1}/${this.steps.length} ${s.label}: preparando… ${s.settleS} s`);
  }
}

/** Resumen legible y veredicto: cuánto cambian los fps cada ajuste respecto a la media de las medidas base. */
export function benchVerdict(results: BenchResult[]): { baseFps: number; lines: string[]; best: string | null } {
  const bases = results.filter((r) => r.id.startsWith("base") && r.stats).map((r) => r.stats!.fps);
  const baseFps = bases.length ? r1(avg(bases)) : 0;
  const lines: string[] = [];
  let best: { id: string; gain: number } | null = null;
  for (const r of results) {
    const st = r.stats;
    if (!st) { lines.push(`${r.label}: sin datos`); continue; }
    const gain = baseFps > 0 ? Math.round(((st.fps - baseFps) / baseFps) * 100) : 0;
    const gpu = st.gpuAvg == null ? "GPU n/d" : `GPU ${st.gpuAvg} ms`;
    lines.push(`${r.label}: ${st.fps} fps (${gain >= 0 ? "+" : ""}${gain} %) · fotograma p50 ${st.dtP50} / p95 ${st.dtP95} ms · CPU ${st.cpuAvg} ms · espera ${st.esperaAvg} ms · ${gpu} · tirones >50 ms: ${st.h50}`);
    if (!r.id.startsWith("base") && (!best || gain > best.gain)) best = { id: r.label, gain };
  }
  if (bases.length >= 2) {
    const drift = Math.abs(bases[0] - bases[bases.length - 1]) / Math.max(1, baseFps);
    if (drift > 0.1) lines.push(`AVISO: las dos medidas base difieren un ${Math.round(drift * 100)} %: la prueba no es fiable (había movimiento, otra tarea o la GPU cambió de frecuencia).`);
  }
  return { baseFps, lines, best: best && best.gain >= 5 ? `${best.id} (+${best.gain} %)` : null };
}

/** Base64 de un texto UTF-8 (para escribir el informe con el mismo canal que las capturas de la sesión). */
export function textToBase64(s: string): string {
  const u = new TextEncoder().encode(s); let bin = "";
  for (const c of u) bin += String.fromCharCode(c);
  return btoa(bin);
}
