// El que te sigue por todo el nivel: qué oye, qué ve, adónde va y cuándo se retira. Es solo la cabeza (se prueba sin pantalla):
// mover el cuerpo, abrir armarios y alumbrar lo hace lugar.ts. No hace trampas: sabe lo que ha visto u oído y, de ronda,
// solo tiende a pasar cerca. Hasta el duelo no se le puede matar: malherido se va, y vuelve con menos vida.
import type { Cazador, V3 } from "../../data/niveles/tipos";

export interface P3 { x: number; y: number; z: number }
export type Modo = "quieto" | "ronda" | "oye" | "ataca" | "busca" | "abre" | "huye";
/** Lo que percibe en este paso. */
export interface Sentidos { yo: P3; tu: P3; /** Hay línea limpia hasta ti y estás delante de él. */ ve: boolean; /** Dentro de un armario cerrado. */ oculto: boolean; /** A oscuras tarda más en darse cuenta. */ oscuro?: boolean }
const lejos = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 1.5;
const p3 = (v: V3): P3 => ({ x: v[0], y: v[1], z: v[2] });
/** Ir a por ti a ciegas dura esto: ha visto hacia dónde ibas. */ const INERCIA = 0.9;
export class Caza {
  modo: Modo = "quieto"; meta: P3; /** Segundos parado en la meta. */ pausa = 0; sospecha = 0; /** Segundos sin verte (desde que te vio). */ sinVer = 99; /** Segundos sin saber nada de ti. */ calma = 0;
  visto: P3 | null = null; duelo = false; /** Veces que se ha ido malherido. */ heridas = 0;
  /** Reclamo al que va. */ reclamo: string | null = null; private cola: P3[] = []; private hechos: P3[] = []; private metido = false; private tHuye = 0; private atasco = 0; private yo0: P3 | null = null;
  constructor(readonly d: Cazador, private readonly rnd: () => number = Math.random) { this.meta = p3(d.puntos[0]); }
  get velocidad(): number { const v = this.d.vel; return this.pausa > 0 || this.modo === "quieto" ? 0 : this.modo === "ronda" ? v[0] : this.modo === "ataca" ? v[2] : this.modo === "huye" ? v[2] * 1.35 : v[1]; }
  /** Te tiene localizado. */ get encima() { return this.modo === "ataca" || this.modo === "abre"; }
  empieza() { if (this.modo === "quieto") { this.modo = "ronda"; this.pausa = 0; } }
  private va(modo: Modo, a: P3) { this.modo = modo; this.meta = { ...a }; this.pausa = 0; this.atasco = 0; if (modo !== "oye") this.reclamo = null; }
  /** Algo suena en `en` y se oye hasta `r` metros (los pisos lo apagan). */
  ruido(en: P3, r: number, yo: P3, reclamo: string | null = null): boolean {
    if (this.modo === "quieto" || this.modo === "huye" || this.encima || lejos(yo, en) > r) return false;
    if (this.modo === "oye" && this.reclamo && !reclamo && lejos(yo, en) > 6) return false; // (de camino a un reclamo no le distrae cualquier cosa)
    if (this.modo === "oye" && lejos(this.meta, en) < 1.5) { this.meta = { ...en }; return true; }
    this.va("oye", en); this.reclamo = reclamo; this.calma = 0; return true;
  }
  /** Punto al que ir de ronda: a una distancia de ti que se va cerrando cuanto más tiempo lleva sin saber de ti, y sin repetir los últimos. */
  private elige(tu: P3) {
    const aro = Math.max(this.duelo ? 4 : 6, 17 - this.calma * 0.16); let m: P3 | null = null, md = Infinity;
    for (const q of this.d.puntos) { const p = p3(q); if (this.hechos.some((h) => lejos(h, p) < 0.5)) continue; const k = Math.abs(lejos(p, tu) - aro) + this.rnd() * 7; if (k < md) { md = k; m = p; } }
    m ??= p3(this.d.puntos[0]); this.hechos.push(m); if (this.hechos.length > Math.min(5, this.d.puntos.length - 2)) this.hechos.shift(); this.va("ronda", m);
  }
  /** Le has dado. */
  pega(tu: P3) { if (this.modo === "quieto" || this.modo === "huye" || this.encima) return; this.sospecha = Math.min(0.95, this.sospecha + 0.5); this.visto = { ...tu }; this.va("oye", tu); }
  /** Malherido: se va al refugio que más lejos te quede. */
  hiere(tu: P3) { this.heridas++; this.sospecha = 0; this.cola = []; this.tHuye = 0; const l = this.d.refugios.map(p3).sort((a, b) => lejos(b, tu) - lejos(a, tu)); this.va("huye", l[0]); }
  /** Un paso. Devuelve lo que acaba de pasar, si algo. */
  tick(dt: number, s: Sentidos): "vuelve" | "teVe" | "abre" | "apaga" | null {
    if (this.modo === "quieto") return null;
    const D = lejos(s.yo, s.tu), llega = Math.hypot(s.yo.x - this.meta.x, s.yo.z - this.meta.z) < 0.7 && Math.abs(s.yo.y - this.meta.y) < 1; this.calma += dt;
    if (this.modo === "huye") { this.tHuye += dt; if (this.tHuye > this.d.cura) { this.elige(s.tu); return "vuelve"; } return null; }
    // Atascado: si no avanza, deja esa meta (una puerta que ya no se abre, alguien en medio)
    if (this.velocidad > 0 && !(this.modo === "ataca" && s.ve)) { if (!this.yo0 || lejos(this.yo0, s.yo) > 0.4) { this.yo0 = { ...s.yo }; this.atasco = 0; } else if ((this.atasco += dt) > 3) { this.atasco = 0; if (this.modo === "ronda") this.elige(s.tu); else this.busca(s.yo); } }
    if (s.ve) {
      this.sospecha = Math.min(1.5, this.sospecha + dt * (D < 4 ? 5 : D < 9 ? 1.9 : D < 15 ? 1.05 : 0.55) * (s.oscuro ? 0.6 : 1)); this.visto = { ...s.tu };
      if (this.encima || this.sospecha >= 1) { const nuevo = !this.encima; this.sinVer = 0; this.calma = 0; this.metido = false; if (this.modo !== "ataca") this.va("ataca", s.tu); this.meta = { ...s.tu }; if (nuevo) return "teVe"; }
      else if (this.sospecha > 0.3 && this.modo !== "oye") this.va("oye", s.tu);
      return null;
    }
    if (!this.encima) this.sospecha = Math.max(0, this.sospecha - dt * 0.25);
    if (this.modo === "ataca") {
      this.sinVer += dt; if (s.oculto && !this.metido) { this.metido = true; if (this.sinVer < INERCIA + 0.6 && D < 9) { this.va("abre", s.tu); return null; } }
      if (this.sinVer < INERCIA && !s.oculto) this.visto = { ...s.tu }; this.meta = { ...(this.visto ?? s.tu) }; if (this.sinVer > INERCIA && (llega || this.sinVer > 7)) this.busca(s.yo); return null;
    }
    if (this.modo === "abre") { if (!s.oculto) { this.va("ataca", s.tu); return null; } if (Math.hypot(s.yo.x - s.tu.x, s.yo.z - s.tu.z) < 1.9 && Math.abs(s.yo.y - s.tu.y) < 1) return "abre"; return null; }
    if (!llega) return null;
    this.pausa += dt; const espera = this.modo === "oye" ? 2.6 : this.modo === "busca" ? 1.9 : 2.2; if (this.pausa < espera) return null;
    if (this.modo === "oye") { const r = this.reclamo; this.busca(s.yo); return r ? "apaga" : null; }
    if (this.modo === "busca" && this.cola.length) { this.va("busca", this.cola.shift()!); return null; }
    this.elige(s.tu); return null;
  }
  /** Mira en los dos sitios más cercanos a donde te perdió. */
  private busca(yo: P3) { this.sospecha = Math.min(this.sospecha, 0.5); const c = this.visto ?? yo; this.cola = this.d.puntos.map(p3).filter((p) => lejos(p, yo) > 1.5).sort((a, b) => lejos(a, c) - lejos(b, c)).slice(0, 2); this.visto = null; const p = this.cola.shift(); if (p) this.va("busca", p); else this.va("ronda", yo); }
}
