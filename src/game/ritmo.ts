// Ritmo de fotogramas (24/12): tope de fotogramas por segundo y resolución que se ajusta sola. Sin DOM ni Three: se prueba suelto.

export const FPS_MAX = [0, 30, 60, 90, 120] as const;
export type FpsMax = (typeof FPS_MAX)[number];

const mediana = (a: number[], p = 0.5) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };

/**
 * Tope de fotogramas. En una pantalla de 144 Hz un tope de 60 a pelo sale a tirones (dos refrescos, tres, dos…): se redondea al
 * reparto entero más cercano (72). Y si el equipo no llega, no se salta nada: solo se espera cuando sobra tiempo.
 */
export class Tope {
  private dts: number[] = []; private antes = 0; private ultimo = -1e9; refresco = 16.7;
  toca(t: number, max: number): boolean {
    const d = t - this.antes; this.antes = t; if (d > 1 && d < 100) { this.dts.push(d); if (this.dts.length > 60) this.dts.shift(); if (this.dts.length >= 20) this.refresco = mediana(this.dts, 0.2); }
    const n = max > 0 ? Math.max(1, Math.floor(1000 / this.refresco / max + 0.35)) : 1;
    if (n > 1 && t - this.ultimo < n * this.refresco * 0.75) return false;
    this.ultimo = t; return true;
  }
}

const PASOS = [1, 0.85, 0.72], VENTANA = 90;
/**
 * Resolución automática. Si jugando no se llega al ritmo previsto, baja un paso; si bajar no mejora nada (el freno es otro), lo
 * devuelve y no insiste en un buen rato. Cuando sobra, sube de nuevo, cada vez con más calma para no oscilar.
 */
export class ResolucionAuto {
  private paso = 0; private dts: number[] = []; private salta = 0; private prueba = 0; private quieto = 0; private bien = 0; private paciencia = 25;
  get escala() { return PASOS[this.paso]; }
  reinicia() { this.paso = 0; this.dts.length = 0; this.prueba = 0; this.quieto = 0; this.bien = 0; this.paciencia = 25; }
  /** Milisegundos reales entre fotogramas (solo jugando). Devuelve si la escala ha cambiado. */
  mide(ms: number, objetivoMs: number): boolean {
    if (ms > 250) return false; // (una carga o la ventana oculta: no cuenta)
    this.quieto = Math.max(0, this.quieto - ms / 1000); if (this.salta > 0) { this.salta--; return false; }
    this.dts.push(ms); if (this.dts.length < VENTANA) return false;
    const m = mediana(this.dts); this.dts.length = 0;
    if (this.prueba) { const antes = this.prueba; this.prueba = 0; if (m > antes * 0.94) { this.quieto = 120; return this.cambia(-1); } }
    if (m > objetivoMs * 1.2) { this.bien = 0; if (this.paso < PASOS.length - 1 && !this.quieto) { this.prueba = m; return this.cambia(1); } return false; }
    if (this.paso && m < objetivoMs * 1.08) { this.bien += (m * VENTANA) / 1000; if (this.bien > this.paciencia) { this.bien = 0; this.paciencia = Math.min(240, this.paciencia * 2); return this.cambia(-1); } } else this.bien = 0;
    return false;
  }
  private cambia(d: number) { this.paso = Math.max(0, Math.min(PASOS.length - 1, this.paso + d)); this.salta = 12; return true; }
}

/** Gráficas de móvil, integradas o por programa: de primeras, calidad baja aunque el sistema diga que es un PC (juego de Windows emulado). */
export const graficaFloja = (gpu: string) => /adreno|mali|powervr|xclipse|turnip|swiftshader|llvmpipe|intel.*\b(u?hd|gma)\b/i.test(gpu);
