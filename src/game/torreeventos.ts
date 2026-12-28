// SHAFT//, el Descenso: eventos que pasan mientras exploras una planta (diseño del 18/12, §3.6). Uno por planta desde la
// segunda y a veces dos desde el estrato 2; los anuncia un cartel y casi todos duran unos segundos. Lógica pura: qué toca,
// cuándo y cuánto dura; lo que hacen en la escena lo pone torre.ts.
import { mulberry32 } from "../weapons/rng";
import { isBossFloor, type FloorInfo } from "./shaftpartida";
import type { TiendaId } from "./torretiendas";

export type EventoId = "bonanza" | "aceleron" | "respiro" | "rebajas" | "gravedad" | "sinluz" | "sinmapa" | "marcado" | "dejavu" | "capsula" | "tormenta" | "asalto" | "ladron" | "carrera";
interface EventoDef { /** Segundos que dura (0: pasa y ya está). */ dura: number; /** Planta desde la que sale. */ desde: number; peso: number; /** A favor o en contra (color del cartel). */ tono: "bien" | "mal" }
export const EVENTOS: Record<EventoId, EventoDef> = {
  bonanza: { dura: 25, desde: 2, peso: 3, tono: "bien" }, aceleron: { dura: 25, desde: 3, peso: 2, tono: "mal" }, respiro: { dura: 30, desde: 2, peso: 2, tono: "bien" }, rebajas: { dura: 45, desde: 2, peso: 3, tono: "bien" },
  gravedad: { dura: 20, desde: 2, peso: 2, tono: "bien" }, sinluz: { dura: 35, desde: 3, peso: 2, tono: "mal" }, sinmapa: { dura: 30, desde: 4, peso: 1, tono: "mal" },
  marcado: { dura: 60, desde: 3, peso: 3, tono: "mal" }, dejavu: { dura: 0, desde: 3, peso: 2, tono: "mal" }, capsula: { dura: 0, desde: 2, peso: 3, tono: "bien" },
  // (28/12, torreretos.ts)
  tormenta: { dura: 22, desde: 4, peso: 2, tono: "mal" }, asalto: { dura: 0, desde: 3, peso: 3, tono: "mal" }, ladron: { dura: 0, desde: 2, peso: 3, tono: "bien" }, carrera: { dura: 34, desde: 3, peso: 3, tono: "bien" },
};
export const EVENTO = { /** Bonanza: los fragmentos, por esto. */ fg: 2, /** Rebajas: los precios, por esto. */ precio: 0.5, /** Acelerón: corrupción de más y Codicia. */ ritmo: 1, codicia: 0.6, gravedad: 0.4, luz: 0.45, /** Vida del élite marcado. */ vida: 1.3, primero: [35, 75] as [number, number], segundo: [55, 95] as [number, number], /** Lo que espera como mucho a que se pueda (s). */ espera: 40 } as const;

interface EventoPlan { id: EventoId; /** Segundos de planta a los que salta. */ a: number }
/** Eventos de una planta: la misma semilla da siempre los mismos. */
export function eventosDe(seed: number, f: FloorInfo, tienda: TiendaId | null, apagada = false): EventoPlan[] {
  if (f.floor < 2 || isBossFloor(f.floor)) return []; const r = mulberry32((seed ^ Math.imul(f.floor, 0x35a7bd1d)) >>> 0), n = r() < 0.8 ? (f.stratum >= 2 && r() < 0.5 ? 2 : 1) : 0, out: EventoPlan[] = []; let t = 0;
  // (rebajas, solo con tienda; el corte de luz no pisa a la condición «Apagón»)
  const l = (Object.keys(EVENTOS) as EventoId[]).filter((e) => f.floor >= EVENTOS[e].desde && (e !== "rebajas" || !!tienda) && (e !== "sinluz" || !apagada));
  for (let i = 0; i < n && l.length; i++) {
    let x = r() * l.reduce((a, e) => a + EVENTOS[e].peso, 0), k = 0; while (k < l.length - 1 && (x -= EVENTOS[l[k]].peso) > 0) k++;
    const [a, b] = i ? EVENTO.segundo : EVENTO.primero, id = l.splice(k, 1)[0]; t += a + r() * (b - a); out.push({ id, a: Math.round(t) }); t += EVENTOS[id].dura;
  }
  return out;
}

/** Reloj de los eventos de una planta. */
export class Eventos {
  private t = 0; private cola: EventoPlan[]; activo: { id: EventoId; t: number } | null = null;
  constructor(plan: EventoPlan[]) { this.cola = [...plan]; }
  es(id: EventoId) { return this.activo?.id === id; }
  /** Un paso. `puede`: ¿se puede lanzar ahora? (si no, espera un rato y si no, se pierde). */
  tick(dt: number, puede: (id: EventoId) => boolean): { que: "empieza" | "acaba"; id: EventoId }[] {
    const out: { que: "empieza" | "acaba"; id: EventoId }[] = []; this.t += dt;
    if (this.activo && (this.activo.t -= dt) <= 0) out.push({ que: "acaba", id: this.corta()! });
    const s = this.cola[0]; if (this.activo || !s || this.t < s.a) return out;
    if (puede(s.id)) { this.cola.shift(); if (EVENTOS[s.id].dura) this.activo = { id: s.id, t: EVENTOS[s.id].dura }; out.push({ que: "empieza", id: s.id }); } else if (this.t > s.a + EVENTO.espera) this.cola.shift();
    return out;
  }
  /** Acaba ya el que esté en marcha. */ corta(): EventoId | null { const a = this.activo?.id ?? null; this.activo = null; return a; }
}
