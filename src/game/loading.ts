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
/** Adónde se va: nombre grande, foto (assets/menu/<foto>.webp) y línea pequeña de encima. */
export type Destino = string | [nombre: string, foto: string, linea?: string];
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
  private tipLabel: HTMLElement | null = null;
  private tipText: HTMLElement | null = null;
  private step: HTMLElement | null = null;
  private kicker: HTMLElement | null = null; private foto: HTMLImageElement | null = null;
  private err: HTMLElement | null = null;
  /** Generación: si llega otra transición mientras termina una anterior, esta no debe tapar la nueva. */
  private seq = 0;
  /** Fases totales de la carga en curso (para el contador «fase 2/3»). Lo fija `complete()`. */
  total = 0;
  /** Progreso real objetivo y el que se está mostrando: el porcentaje y la barra se animan hacia el real
   *  (nunca por delante de él) para que no salten de golpe entre fases. */
  private targetFrac = 0;
  private shownFrac = 0;
  private raf = 0;

  constructor() {
    if (typeof document === "undefined") return;
    const el = document.createElement("div");
    el.className = "screen loading";
    el.id = "loading";
    el.hidden = true;
    el.innerHTML = `<div class="load-foto"><img alt=""></div>
      <div class="load-que"><span class="load-kicker"></span><b class="load-dest"></b></div>
      <aside class="load-tip"><b class="load-tip-label"></b><p class="load-tip-text"></p></aside>
      <div class="load-pie"><div class="load-readout"><span class="load-phase"></span><span class="load-step"></span><b class="load-pct">0%</b></div><div class="load-bar"><i></i></div></div>
      <div class="load-error" hidden></div>`;
    document.body.appendChild(el);
    this.el = el;
    this.dest = el.querySelector(".load-dest");
    this.phase = el.querySelector(".load-phase");
    this.pct = el.querySelector(".load-pct");
    this.fill = el.querySelector(".load-bar i");
    this.tipLabel = el.querySelector(".load-tip-label");
    this.tipText = el.querySelector(".load-tip-text");
    this.kicker = el.querySelector(".load-kicker"); this.foto = el.querySelector(".load-foto img");
    this.err = el.querySelector(".load-error");
    this.step = el.querySelector(".load-step");
  }

  /** Muestra la pantalla de inmediato (antes de generar el nivel). */
  start(destino: Destino) {
    const [nombre, foto, linea] = typeof destino === "string" ? [destino, "", ""] : destino;
    this.seq++;
    if (!this.el) return;
    this.active = true;
    this.el.hidden = false;
    this.el.classList.remove("err", "out");
    this.total = 0; this.targetFrac = 0; this.shownFrac = 0;
    if (this.dest) this.dest.textContent = nombre;
    if (this.kicker) this.kicker.textContent = linea || t("load.dest").replace(/:$/, "");
    // La foto del sitio (la misma del menú donde se elige); si no la hay, queda el fondo oscuro
    if (this.foto) { const src = `./menu/${foto || "hall"}.webp`; if (this.foto.getAttribute("src") !== src) this.foto.src = src; }
    if (this.phase) this.phase.textContent = t("load.phase.world");
    this.paint();
    if (this.step) this.step.textContent = "";
    if (this.tipLabel) this.tipLabel.textContent = t("load.tipLabel");
    if (this.tipText) this.tipText.textContent = t(`load.tip.${pickTip()}`);
    if (this.err) this.err.hidden = true;
  }

  /** Pinta el porcentaje y la barra con el progreso mostrado. */
  private paint() {
    if (this.pct) this.pct.textContent = pct(this.shownFrac);
    if (this.fill) this.fill.style.width = pct(this.shownFrac);
  }

  /** Anima porcentaje y barra hacia el progreso real (≈300 ms), sin pasarse nunca del objetivo. */
  private animate() {
    if (typeof requestAnimationFrame === "undefined") { this.shownFrac = this.targetFrac; this.paint(); return; }
    if (this.raf) return;
    const step = () => {
      this.raf = 0;
      const d = this.targetFrac - this.shownFrac;
      this.shownFrac = Math.abs(d) < 0.002 ? this.targetFrac : this.shownFrac + d * 0.18;
      this.paint();
      if (this.shownFrac !== this.targetFrac) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /** Progreso real por fases: barra, porcentaje y traza de lo que ya terminó. */
  progress(fraction: number, label: string) {
    if (!this.el) return;
    this.targetFrac = Math.max(0, Math.min(1, fraction));
    this.animate();
    if (this.step && this.total > 0) {
      const n = Math.min(this.total, Math.max(1, Math.ceil(fraction * this.total)));
      this.step.textContent = t("load.step", { n: n.toLocaleString(), d: this.total.toLocaleString() });
    }
    if (label && this.phase && this.phase.textContent !== label) {
      this.phase.textContent = label;
    }
  }

  /** Ejecuta el resto de fases, espera la duración mínima y oculta la pantalla. false = error mostrado. */
  async complete(steps: readonly LoadStep[], minMs = LOAD_MIN_MS): Promise<boolean> {
    const mine = this.seq;
    this.total = Math.max(1, steps.length);
    try {
      await runLoadSteps(steps, (f, label) => { if (this.seq === mine) this.progress(f, label); }, realClock, minMs);
      if (this.seq !== mine) return true; // la reemplazó otra transición: no se toca la pantalla nueva
      this.progress(1, t("load.phase.ready"));
      await realClock.sleep(320); // se ve el estado «listo» un instante antes de destapar el mundo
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

  /** Cierra con un fundido corto (no un corte a negro); si otra transición vuelve a abrir la pantalla
   *  mientras se desvanece, el cierre pendiente se anula. */
  close() {
    if (!this.el) return;
    this.active = false;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    const el = this.el;
    el.classList.add("out");
    el.classList.remove("err");
    setTimeout(() => {
      if (!el.classList.contains("out")) return; // se reabrió: no se toca
      el.hidden = true;
      el.classList.remove("out");
    }, 200);
  }
}
