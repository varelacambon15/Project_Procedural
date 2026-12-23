// Orden del arranque y de las cargas (tarea 31): qué puede esperar y qué ya está preparado. Lógica pura, sin three ni DOM.

/** Trabajos que no hacen falta para ver el menú. Salen de uno en uno cuando ya se ve, o todos de golpe si se entra a jugar. */
export class LaterQueue {
  private jobs: (() => void)[] = []; private going = false;
  constructor(private wait: (fn: () => void) => void = (fn) => { setTimeout(fn, 120); }) {}
  get pending() { return this.jobs.length; }
  add(job: () => void) { this.jobs.push(job); if (this.going) this.wait(() => this.step()); }
  /** El menú ya está en pantalla: empezar a soltarlos. */
  start() { if (this.going) return; this.going = true; this.wait(() => this.step()); }
  private step() { const j = this.jobs.shift(); if (!j) return; this.run(j); if (this.jobs.length) this.wait(() => this.step()); }
  private run(j: () => void) { try { j(); } catch (e) { console.warn("trabajo aplazado", e); } }
  /** Se entra a un nivel: lo que quede, ya. */
  flush() { this.going = true; for (const j of this.jobs.splice(0)) this.run(j); }
}

export interface LightLike { type: string; castShadow?: boolean; map?: unknown }
/**
 * De qué depende la variante de shader de los enemigos, además del propio material: luces por tipo, sombras, niebla,
 * destino del dibujo y calidad. Con la misma clave ya están compilados y no hay que volver a prepararlos.
 */
export function shaderKey(lights: readonly LightLike[], o: { fog: string; target: boolean; quality: string; shadows: boolean }): string {
  const n: Record<string, number> = {};
  for (const l of lights) { const k = `${l.type}${l.castShadow ? "+s" : ""}${l.map ? "+m" : ""}`; n[k] = (n[k] ?? 0) + 1; }
  return `${Object.keys(n).sort().map((k) => `${k}${n[k]}`).join(",")}|${o.fog}|${o.target ? "cadena" : "lienzo"}|${o.quality}|${o.shadows ? "sombras" : ""}`;
}
