// SHAFT// — Corrupción de planta (DISENO_SHAFT_TORRE.md §4). Lógica PURA: sin three, sin DOM, sin HUD.
// La barra va de 0 a 100 % y sube con el tiempo; la frenan limpiar salas, abatir élites y los terminales. A 100 %
// colapsa (llega el Purgador, ver purger.ts) y se queda llena hasta bajar de planta. En la sala del jefe se congela.
// Quien la use solo le pasa señales (tiempo, alarma, sala limpia…) y lee la fase, la Codicia y los eventos.

export const CORRUPTION = {
  /** Estrato 1: +1 % cada 3 s (100 % ≈ 5 min). */ secPerPct: 3,
  /** Cada estrato sube un 6 % más rápido (compuesto: 1,06^(estrato−1)), con tope ×2. */ perStratum: 1.06, maxStratumMul: 2,
  /** Alarma (sala sellada, Nido). */ alarm: 3,
  /** Arma corrupta: por cargador vacío. */ corruptMag: 1,
  /** Frenos. */ clearRoom: 2, elite: 5, stabilizer: 25,
  /** Codicia: multiplicador de botín = 1 + corrupción × 0,8. */ greed: 0.8,
  /** Arrastre a la planta siguiente: por encima de este valor al bajar, o con el Purgador en la planta. */
  carryOver: 70, carryStart: 15, carryPurger: 25,
  /** Temas corruptos (tras el estrato 10): corrupción inicial. */ corruptThemeStart: 20,
  /** Fases (límite inferior de cada una). */ phases: { inestable: 40, critica: 70, aviso: 90, colapso: 100 },
} as const;

export type CorruptionPhase = "estable" | "inestable" | "critica" | "aviso" | "colapso";
export const PHASE_ORDER: readonly CorruptionPhase[] = ["estable", "inestable", "critica", "aviso", "colapso"];

/** Fase de un valor de corrupción (0–100). */
export function corruptionPhase(pct: number): CorruptionPhase {
  const p = CORRUPTION.phases;
  if (pct >= p.colapso) return "colapso";
  if (pct >= p.aviso) return "aviso";
  if (pct >= p.critica) return "critica";
  if (pct >= p.inestable) return "inestable";
  return "estable";
}

/** Codicia: multiplicador de botín (×1 a 0 %, ×1,8 a 100 %). */
export const greedMultiplier = (pct: number) => 1 + (Math.max(0, Math.min(100, pct)) / 100) * CORRUPTION.greed;

/** Multiplicador de velocidad del estrato (1 en el estrato 1; tope ×2). */
export const stratumRate = (stratum: number) => Math.min(CORRUPTION.maxStratumMul, CORRUPTION.perStratum ** Math.max(0, stratum - 1));

/** Corrupción con la que empieza la planta siguiente al bajar (§4.5). */
export function carryOverStart(pct: number, purgerPresent: boolean): number {
  if (purgerPresent) return CORRUPTION.carryPurger;
  return pct > CORRUPTION.carryOver ? CORRUPTION.carryStart : 0;
}

export type CorruptionEvent =
  | { kind: "phase"; from: CorruptionPhase; to: CorruptionPhase }
  | { kind: "collapse" };

export interface CorruptionOptions {
  /** Estrato actual (1 = plantas 1–5). */ stratum?: number;
  /** Corrupción inicial (arrastre o tema corrupto). */ start?: number;
  /** Velocidad extra de cada módulo maldito (0,10–0,25 cada uno). */ cursed?: number[];
}

export class Corruption {
  /** 0–100. */ value: number;
  stratum: number;
  /** Velocidades extra de los módulos malditos (se suman: dos de +15 % = +30 %). */ cursed: number[];
  /** Sala del jefe: no sube ni baja. */ frozen = false;
  /** Ha llegado a 100: se queda llena hasta bajar. */ collapsed = false;
  private lastPhase: CorruptionPhase;

  constructor(o: CorruptionOptions = {}) {
    this.stratum = Math.max(1, o.stratum ?? 1);
    this.cursed = [...(o.cursed ?? [])];
    this.value = Math.max(0, Math.min(100, o.start ?? 0));
    this.lastPhase = corruptionPhase(this.value);
    if (this.value >= 100) this.collapsed = true;
  }

  get phase(): CorruptionPhase { return corruptionPhase(this.value); }
  get greed(): number { return greedMultiplier(this.value); }
  /** % por segundo con el estrato y los malditos actuales. */
  get ratePerSec(): number { return (1 / CORRUPTION.secPerPct) * stratumRate(this.stratum) * (1 + this.cursed.reduce((a, b) => a + b, 0)); }
  /** Enemigos +15 % de daño en Crítica o más (§4.2). */
  get enemyDamageMul(): number { return this.value >= CORRUPTION.phases.critica ? 1.15 : 1; }

  /** Avanza el tiempo (s). Devuelve los cambios de fase y el colapso, si los hay. */
  tick(dt: number): CorruptionEvent[] {
    if (this.frozen || this.collapsed || dt <= 0) return [];
    return this.add(this.ratePerSec * dt);
  }
  /** Sube por una alarma (+3 %). */ alarm() { return this.add(CORRUPTION.alarm); }
  /** Cargador vaciado con un arma corrupta (+1 %). */ corruptMagEmpty() { return this.add(CORRUPTION.corruptMag); }
  /** Sala limpia (−2 %). */ clearRoom() { return this.add(-CORRUPTION.clearRoom); }
  /** Élite abatido (−5 %). */ killElite() { return this.add(-CORRUPTION.elite); }
  /** Terminal de estabilización (−25 %): quien llama cobra el coste (DT o el 20 % de la vida). */ stabilize() { return this.add(-CORRUPTION.stabilizer); }
  /** Sala del jefe: congela o descongela. */ setFrozen(on: boolean) { this.frozen = on; }

  /** Cambio directo (positivo sube, negativo baja). Colapsada o congelada no se mueve. */
  add(delta: number): CorruptionEvent[] {
    if (this.frozen || this.collapsed || delta === 0) return [];
    this.value = Math.max(0, Math.min(100, this.value + delta));
    const ev: CorruptionEvent[] = [];
    const ph = this.phase;
    if (ph !== this.lastPhase) { ev.push({ kind: "phase", from: this.lastPhase, to: ph }); this.lastPhase = ph; }
    if (this.value >= 100) { this.collapsed = true; ev.push({ kind: "collapse" }); }
    return ev;
  }

  /** Bajada a la planta siguiente: devuelve la barra nueva con el arrastre (§4.5) y el estrato indicado. */
  descend(purgerPresent: boolean, nextStratum = this.stratum): Corruption {
    return new Corruption({ stratum: nextStratum, cursed: this.cursed, start: carryOverStart(this.value, purgerPresent) });
  }
}
