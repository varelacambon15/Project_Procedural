// Cálculo de los búferes del ambiente (texturas, sucesos y respuestas de sala). En la partida va en un worker, para que
// entrar en un sitio o cambiar de sala no cueste ni un fotograma; sin worker (tests, medidas) se calcula en el momento.
import { renderIR, type Space } from "./acoustics";
import { renderFoe, type FoeSoundId } from "./foesynth";
import { renderFx, type FxSoundId } from "./fxsynth";
import { renderEvent, renderTexture, type EventId, type TextureId } from "./ambsynth";

export type RenderJob = { kind: "tex"; id: TextureId } | { kind: "ev"; id: EventId; v: number; sr: number } | { kind: "ir"; space: Space; sr: number } | { kind: "fx"; id: FxSoundId; v: number; sr: number } | { kind: "foe"; id: FoeSoundId; v: number; sr: number };
export interface Rendered { sr: number; ch: Float32Array[] }
export function renderJob(j: RenderJob): Rendered {
  if (j.kind === "tex") { const t = renderTexture(j.id); return { sr: t.sr, ch: t.data }; }
  if (j.kind === "ev") return { sr: j.sr, ch: [renderEvent(j.id, j.v, j.sr)] };
  if (j.kind === "foe") return { sr: j.sr, ch: [renderFoe(j.id, j.v, j.sr)] };
  if (j.kind === "fx") return { sr: j.sr, ch: [renderFx(j.id, j.v, j.sr)] };
  return { sr: j.sr, ch: renderIR(j.space, j.sr) };
}
export function toBuffer(a: BaseAudioContext, r: Rendered): AudioBuffer {
  const b = a.createBuffer(r.ch.length, r.ch[0].length, r.sr); r.ch.forEach((c, i) => b.getChannelData(i).set(c)); return b;
}

/** Cola de cálculo: de uno en uno, lo urgente (texturas y salas) antes que los sucesos. */
export class RenderQueue {
  private jobs: { key: string; job: RenderJob; done: (r: Rendered) => void }[] = []; private busy: (typeof this.jobs)[number] | null = null;
  private w: Worker | null = null;
  constructor(make: () => Promise<Worker>) {
    make().then((w) => {
      this.w = w;
      w.onmessage = (e: MessageEvent<Rendered>) => { const j = this.busy; this.busy = null; j?.done(e.data); this.next(); };
      w.onerror = () => { this.w = null; this.fallback(); };
      this.next();
    }).catch(() => this.fallback());
  }
  get pending() { return this.jobs.length + (this.busy ? 1 : 0); }
  ask(key: string, job: RenderJob, done: (r: Rendered) => void, urgent = true) {
    if (this.busy?.key === key || this.jobs.some((j) => j.key === key)) return;
    const j = { key, job, done };
    if (urgent) { const k = this.jobs.findIndex((x) => x.job.kind === "ev"); this.jobs.splice(k < 0 ? this.jobs.length : k, 0, j); } else this.jobs.push(j);
    this.next();
  }
  /** Olvida los sucesos que aún no se han calculado (otro sitio, otros sonidos). */
  dropEvents() { this.jobs = this.jobs.filter((j) => j.job.kind !== "ev"); }
  private next() { if (!this.w || this.busy || !this.jobs.length) return; this.busy = this.jobs.shift()!; this.w.postMessage(this.busy.job); }
  /** Sin worker (navegador raro): lo mismo en el hilo principal, repartido para no parar el juego de golpe. */
  private fallback() {
    if (this.busy) { this.jobs.unshift(this.busy); this.busy = null; }
    setInterval(() => { const j = this.jobs.shift(); if (j) j.done(renderJob(j.job)); }, 50);
  }
}
