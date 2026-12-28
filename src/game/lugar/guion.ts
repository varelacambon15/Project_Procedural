// Lo que pasa en un nivel a mano, sin three ni pantalla: llaves, marcas, puertas, pasos, encuentros y disparadores. Quien lo
// pinta (lugar.ts) le cuenta qué se pisa y qué se usa, y va sacando los sucesos de la cola. Las pruebas lo recorren igual.
import type { Aparato, Efecto, Nivel, Paso, Puerta, Txt, V3 } from "../../data/niveles/tipos";

const T = (es: string, en: string): Txt => ({ es, en });
export type EstadoPuerta = "libre" | "abierta" | "cerrada";
export class Guion {
  readonly marcas = new Set<string>(); /** Puertas ya abiertas por algo (las de `cierre`). */ readonly abiertas = new Set<string>();
  private donde: [number, number] = [NaN, NaN];
  corriente = false; paso: Paso | null = null; ganado = false;
  private readonly hechos = new Set<string>(); private readonly usados = new Set<string>(); private readonly cola: Efecto[] = [];
  /** Torretas desarmadas o puestas de nuestro lado, por encuentro. */ readonly torretas = new Map<string, "apagadas" | "aliadas">();
  readonly empezados = new Set<string>(); readonly limpios = new Set<string>();
  constructor(readonly n: Nivel) { for (const e of n.encuentros) if (e.puesto) this.empezados.add(e.id); }
  /** ¿Se cumple una condición? `corriente`, una marca o llave, o `limpio:<encuentro>`. */
  tiene(c: string): boolean { return c === "corriente" ? this.corriente : c.startsWith("limpio:") ? this.limpios.has(c.slice(7)) : this.marcas.has(c); }
  cumple(l?: readonly string[]): boolean { return !l || l.every((c) => this.tiene(c)); }
  /** Aplica lo que cambia el estado y deja el suceso en la cola para quien lo pinta. */
  haz(al: readonly Efecto[] | undefined) {
    for (const e of al ?? []) {
      if (e.hacer === "llave" || e.hacer === "marca") this.marcas.add(e.id);
      else if (e.hacer === "abrir") this.abiertas.add(e.puerta); else if (e.hacer === "cerrar") this.abiertas.delete(e.puerta);
      else if (e.hacer === "quita") for (const m of e.ids) this.marcas.delete(m);
      else if (e.hacer === "elige") { for (const m of e.quita) this.marcas.delete(m); this.marcas.add(e.marca); }
      else if (e.hacer === "turna") { const i = e.marcas.findIndex((m) => this.marcas.has(m)); for (const m of e.marcas) this.marcas.delete(m); this.marcas.add(e.marcas[(i + 1) % e.marcas.length]); }
      else if (e.hacer === "corriente") this.corriente = true;
      else if (e.hacer === "torretas") { this.torretas.set(e.id, e.modo); this.limpios.add(e.id); }
      else if (e.hacer === "ganar") { if (this.ganado) continue; this.ganado = true; }
      else if (e.hacer === "encuentro") { if (this.empezados.has(e.id)) continue; this.empezados.add(e.id); }
      else if (e.hacer === "paso") { const i = this.n.pasos.findIndex((p) => p.id === e.id); if (i < 0 || (this.paso && i <= this.n.pasos.indexOf(this.paso))) continue; this.paso = this.n.pasos[i]; } // (nunca hacia atrás: se puede ir por libre)
      this.cola.push(e);
    }
    (this.n.juntos ?? []).forEach((j, i) => { if (!this.hechos.has(`juntos:${i}`) && this.cumple(j.necesita)) { this.hechos.add(`juntos:${i}`); this.haz(j.al); } });
  }
  /** Adónde hay que ir ahora. */
  meta(): V3 | null { const p = this.paso, m = p?.metas?.find(([q]) => !this.marcas.has(q)); return p ? (m && (!m[2] || this.tiene(m[2])) ? m[1] : p.en) : null; }
  /** Qué hay que hacer ahora: el texto del paso, o el de `espera` si lo siguiente todavía no se puede. */
  texto(): Txt | null { const p = this.paso, m = p?.metas?.find(([q]) => !this.marcas.has(q)); return p ? (p.espera && m?.[2] && !this.tiene(m[2]) ? p.espera : p.texto) : null; }
  /** Cuántas lleva, si el paso se cuenta. */
  cuenta(): string { const l = this.paso?.cuenta; return l ? ` · ${l.filter((m) => this.marcas.has(m)).length}/${l.length}` : ""; }
  sucesos(): Efecto[] { return this.cola.splice(0); }
  /** El jugador está en (x, y, z), en coordenadas del nivel. */
  pisa(x: number, y: number, z: number) {
    this.donde = [x, z];
    for (const d of this.n.disparadores) if (!this.hechos.has(d.id) && x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1 && y > (d.y0 ?? -1) && y < (d.y1 ?? 99) && this.cumple(d.necesita)) { this.hechos.add(d.id); this.haz(d.al); }
  }
  puertaDe(id: string): Puerta { const p = this.n.puertas.find((q) => q.id === id); if (!p) throw new Error(`puerta «${id}»`); return p; }
  /** Libre: se abre al acercarse. Abierta: se queda abierta. Cerrada: no pasa nadie. */
  puerta(p: Puerta): EstadoPuerta {
    if (p.sin) { if (this.tiene(p.sin)) return (p.vuelve && this.tiene(p.vuelve)) || this.salvo(p) ? "abierta" : "cerrada"; if (!p.con) return "abierta"; }
    if (p.con) return p.con.some((c) => this.tiene(c)) ? "abierta" : "cerrada";
    if (this.abiertas.has(p.id)) return p.cierre === "corriente" || p.cierre === "llave" ? "libre" : "abierta";
    return !p.cierre || (p.cierre === "llave" && this.marcas.has(p.llave!)) ? "libre" : "cerrada";
  }
  private salvo(p: Puerta) { const s = p.salvo, [x, z] = this.donde; return !!s && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1; }
  /** Por qué no se abre. */
  porque(p: Puerta, lado: boolean): Txt | null {
    if (this.puerta(p) !== "cerrada") return null;
    switch (p.cierre) {
      case "llave": { const l = this.n.llaves?.[p.llave ?? ""]; return l ? T(`Cerrada. Falta: ${l.es}`, `Locked. Needs: ${l.en}`) : T("Cerrada: hace falta la tarjeta de seguridad", "Locked: you need the security keycard"); }
      case "corriente": return T("Sin corriente", "No power");
      case "otroLado": return lado ? T("Quitar el cerrojo", "Draw the bolt") : T("Atrancada por el otro lado", "Bolted from the other side");
      case "hielo": return T("Helada: hace falta calor en este lado", "Frozen shut: this side needs heat");
      case "codigo": return T("Cerrada con código", "Locked with a code");
      default: return p.tipo === "panel" ? null : p.tipo === "ascensor" ? (this.corriente || this.n.seApaga ? T("El ascensor no está en esta planta", "The lift is not on this floor") : T("Ascensor sin corriente", "Lift has no power")) : T("Bloqueada", "Sealed");
    }
  }
  /** Quita el cerrojo de una puerta de atajo. */
  descorre(p: Puerta) { if (p.cierre === "otroLado" && !this.abiertas.has(p.id)) this.haz([{ hacer: "abrir", puerta: p.id }]); }
  usado(a: Aparato) { return this.usados.has(a.id); }
  /** Usos gastados de lo que tiene los usos contados. */ readonly gastos = new Map<string, number>(); quedan(a: Aparato) { return (a.usos ?? 1) - (this.gastos.get(a.id) ?? 0); }
  sirve(a: Aparato) { return !this.usados.has(a.id); }
  /** Usa un aparato. Devuelve si ha hecho algo. */
  usa(a: Aparato): boolean { if (!this.sirve(a) || !this.cumple(a.necesita)) return false; const nuevo = !this.usados.has(a.id); if (a.usos) this.gastos.set(a.id, (this.gastos.get(a.id) ?? 0) + 1); if (!a.repite && this.quedan(a) <= 0 || !a.repite && !a.usos) this.usados.add(a.id); if (nuevo) this.haz(a.al); return true; }
  /** Encuentro sin nadie en pie. */
  limpia(id: string) { if (this.limpios.has(id)) return; this.limpios.add(id); this.haz(this.n.encuentros.find((e) => e.id === id)?.al); }
}
