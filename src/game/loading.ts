// Pantalla de carga de las transiciones (encargo 78, paso 2): terminal SIM// a pantalla completa con progreso por
// fases, consejo aleatorio y nombre del destino. La lógica de secuenciación es pura (tests en tests/loading.test.ts);
// el DOM se crea aquí mismo para no tocar index.html. Sin DOM (tests, SSR) el módulo sigue siendo importable.
import { t } from "../i18n";

/** Duración mínima de la pantalla para que se vea la animación (el trabajo puede tardar más; nunca menos). */
export const LOAD_MIN_MS = 1200;
/** Cantidad de consejos ES/EN en `load.tip.*`. */
export const LOAD_TIP_COUNT = 8;

export interface LoadStep {
  label: string;
  run: () => void | Promise<void>;
}
export interface LoadClock {
  now(): number;
  sleep(ms: number): Promise<void>;
}
export const realClock: LoadClock = {
  now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};
export type LoadProgress = (fraction: number, label: string) => void;

/**
 * Ejecuta las fases en orden y avisa del progreso real (fracción completada tras cada fase). Garantiza `minMs`
 * totales: si el trabajo terminó antes, espera el resto. Un fallo propaga la excepción y deja el progreso donde iba.
 */
export async function runLoadSteps(steps: readonly LoadStep[], onProgress: LoadProgress, clock: LoadClock = realClock, minMs = LOAD_MIN_MS): Promise<void> {
  const started = clock.now();
  const total = Math.max(1, steps.length);
  let done = 0;
  onProgress(0, steps[0]?.label ?? "");
  for (const step of steps) {
    await step.run();
    done++;
    onProgress(Math.min(1, done / total), step.label);
  }
  const left = minMs - (clock.now() - started);
  if (left > 0) await clock.sleep(left);
  onProgress(1, "");
}

/** Índice de consejo determinista a partir de un aleatorio en [0,1) (así se puede testear). */
export function pickTip(rand: number = Math.random()): number {
  const r = Number.isFinite(rand) ? rand : 0;
  return Math.min(LOAD_TIP_COUNT - 1, Math.max(0, Math.floor(r * LOAD_TIP_COUNT)));
}

const pct = (n: number) => `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;

/** Pantalla de carga. `start()` se llama de forma síncrona antes de montar el destino; `complete()` cierra cuando
 *  han acabado las fases (con duración mínima). Si algo falla, `complete()` devuelve false y deja el error visible. */
export class LoadingScreen {
  active = false;
  private el: HTMLElement | null = null;
  private dest: HTMLElement | null = null;
  private phase: HTMLElement | null = null;
  private pct: HTMLElement | null = null;
  private fill: HTMLElement | null = null;
  private tip: HTMLElement | null = null;
  private log: HTMLElement | null = null;
  private err: HTMLElement | null = null;
  /** Generación: si llega otra transición mientras termina una anterior, esta no debe tapar la nueva. */
  private seq = 0;

  constructor() {
    if (typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "screen loading";
    el.id = "loading";
    el.hidden = true;
    el.innerHTML = `<div class="term loadterm">
      <header class="termbar"><span class="sim">SIM//</span><h1>${t("load.title")}</h1><span class="load-dest"></span></header>
      <section class="panel loadpanel">
        <div class="load-glyph"><i></i><i></i><i></i><span>◈</span></div>
        <div class="load-readout"><span class="load-phase"></span><b class="load-pct">0%</b></div>
        <div class="load-bar"><i></i></div>
        <div class="load-log"></div>
        <p class="load-tip"></p>
      </section>
      <footer class="foot"><span class="sim">SIM//</span><span class="load-foot"></span></footer>
    </div><div class="load-error" hidden></div>`;
    document.body.appendChild(el);
    this.el = el;
    this.dest = el.querySelector(".load-dest");
    this.phase = el.querySelector(".load-phase");
    this.pct = el.querySelector(".load-pct");
    this.fill = el.querySelector(".load-bar i");
    this.tip = el.querySelector(".load-tip");
    this.log = el.querySelector(".load-log");
    this.err = el.querySelector(".load-error");
  }

  /** Muestra la pantalla de inmediato (antes de generar el nivel). */
  start(destination: string) {
    this.seq++;
    if (!this.el) return;
    this.active = true;
    this.el.hidden = false;
    this.el.classList.remove("err");
    if (this.dest) this.dest.textContent = `${t("load.dest")} ${destination}`;
    if (this.phase) this.phase.textContent = t("load.phase.world");
    if (this.pct) this.pct.textContent = pct(0);
    if (this.fill) this.fill.style.width = pct(0);
    if (this.tip) this.tip.textContent = `${t("load.tipLabel")} ${t(`load.tip.${pickTip()}`)}`;
    const foot = this.el.querySelector<HTMLElement>(".load-foot");
    if (foot) foot.textContent = t("load.title");
    if (this.log) this.log.textContent = "";
    if (this.err) this.err.hidden = true;
  }

  /** Progreso real por fases: barra, porcentaje y traza de lo que ya terminó. */
  progress(fraction: number, label: string) {
    if (!this.el) return;
    if (this.fill) this.fill.style.width = pct(fraction);
    if (this.pct) this.pct.textContent = pct(fraction);
    if (label && this.phase && this.phase.textContent !== label) {
      this.phase.textContent = label;
      if (this.log) this.log.textContent = `${this.log.textContent ? `${this.log.textContent}\n` : ""}> ${label}`;
    }
  }

  /** Ejecuta el resto de fases, espera la duración mínima y oculta la pantalla. false = error mostrado. */
  async complete(steps: readonly LoadStep[], minMs = LOAD_MIN_MS): Promise<boolean> {
    const mine = this.seq;
    try {
      await runLoadSteps(steps, (f, label) => { if (this.seq === mine) this.progress(f, label); }, realClock, minMs);
      if (this.seq !== mine) return true; // la reemplazó otra transición: no se toca la pantalla nueva
      this.progress(1, t("load.phase.ready"));
      await realClock.sleep(140); // se ve el estado «listo» un instante antes de destapar el mundo
      if (this.seq !== mine) return true;
      this.close();
      return true;
    } catch (e) {
      if (this.seq === mine) this.fail(e);
      return false;
    }
  }

  /** Congela la pantalla para inspección/capturas: invalida el cierre de la carga en curso. */
  hold() { this.seq++; }

  /** Error visible (nunca pantalla negra): el llamador decide cuándo `close()` y volver al hall. */
  fail(error: unknown) {
    if (!this.el) return;
    this.active = true;
    this.el.hidden = false;
    this.el.classList.add("err");
    const msg = error instanceof Error ? error.message : String(error);
    if (this.err) { this.err.hidden = false; this.err.textContent = t("load.error", { e: msg.slice(0, 180) }); }
    if (this.phase) this.phase.textContent = t("load.phase.failed");
  }

  close() {
    if (!this.el) return;
    this.el.hidden = true;
    this.el.classList.remove("err");
    this.active = false;
  }
}
