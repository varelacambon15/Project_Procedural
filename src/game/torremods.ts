// SHAFT//, el Descenso: módulos del pozo (diseño del 18/12, §7). Mejoras que solo duran la partida, se acumulan y se
// combinan. Se elige una de tres cada vez que bajas de planta. Lógica pura: aquí viven el catálogo, el sorteo y las
// cuentas; quien dispara, recibe daño o cobra fragmentos solo pregunta (main.ts, torre.ts).
import { mulberry32 } from "../weapons/rng";

export type ModRareza = "comun" | "raro" | "legendario" | "maldito";
export type ModClase = "arma" | "paso" | "aguante" | "botin" | "corrupcion";
export interface ModDef { id: string; r: ModRareza; c: ModClase; /** Veces que se puede acumular. */ max: number; /** Desde esta planta. */ desde?: number }

const D = (id: string, r: ModRareza, c: ModClase, max = 1, desde = 1): ModDef => ({ id, r, c, max, desde });
export const MODULOS: readonly ModDef[] = [
  D("calibre", "comun", "arma", 3), D("martillo", "comun", "arma", 3), D("cargador", "comun", "arma", 3), D("perfora", "comun", "arma", 2), D("caliente", "comun", "arma"),
  D("suela", "comun", "paso", 2), D("placa", "comun", "aguante", 3), D("sangre", "comun", "aguante", 2), D("bolsillo", "comun", "botin", 2), D("ladron", "comun", "corrupcion"),
  D("gracia", "raro", "arma"), D("gatillo", "raro", "arma"), D("desenfunde", "raro", "arma"), D("descarga", "raro", "arma"),
  D("caida", "raro", "paso"), D("desliz", "raro", "paso"), D("aliento", "raro", "aguante"), D("reactivo", "raro", "aguante"), D("regateo", "raro", "botin"),
  D("ancla", "raro", "corrupcion", 1, 2), D("senuelo", "raro", "corrupcion", 1, 2), D("firma", "raro", "corrupcion", 1, 2),
  D("ultima", "legendario", "arma"), D("vida", "legendario", "aguante", 2), D("midas", "legendario", "botin"), D("simbiosis", "legendario", "corrupcion", 1, 3), D("contrasena", "legendario", "corrupcion", 1, 3),
  D("hambre", "maldito", "arma", 1, 2), D("pacto", "maldito", "aguante", 1, 2), D("prisa", "maldito", "paso", 1, 2), D("avaricia", "maldito", "botin", 1, 2),
];
export const modDef = (id: string) => MODULOS.find((m) => m.id === id)!;

/** Parejas que, juntas, dan un efecto extra. */
export const SINERGIAS: readonly { id: string; a: string; b: string }[] = [
  { id: "tormenta", a: "gatillo", b: "descarga" }, { id: "pistolero", a: "desenfunde", b: "gracia" }, { id: "codigo", a: "simbiosis", b: "firma" },
  { id: "abismo", a: "hambre", b: "avaricia" }, { id: "muro", a: "placa", b: "reactivo" }, { id: "limpieza", a: "ladron", b: "bolsillo" },
];

export const MOD = {
  dano: 0.12, cadencia: 0.15, cargador: 0.2, velocidad: 0.08, placa: 0.13, sangre: 2, bolsillo: 0.25, ladron: 4,
  /** Remate por debajo de esta fracción de vida. */ gracia: 0.2, /** Uno de cada N impactos. */ gatillo: 6, desenfunde: 2, calientes: 3,
  descarga: { radio: 4, dano: 60 }, caida: { altura: 3, dano: 80, radio: 4.5 }, desliz: 2, reactivo: { golpe: 0.2, espera: 6, radio: 4, dano: 40 },
  regateo: 0.25, ancla: 95, senuelo: 15, firma: 0.004, ultima: 0.6, vida: 0.5, midas: 4, simbiosis: 0.4, contrasena: 60,
  hambre: 0.3, hambreRitmo: 0.25, pacto: 2, pactoVida: 0.3, prisa: 0.25, prisaRitmo: 0.2, avaricia: 80,
  /** Peso de cada rareza en el sorteo (estrato 1 → 4 o más). */ pesos: { comun: [62, 38], raro: [27, 40], legendario: [4, 14], maldito: [7, 8] } as Record<ModRareza, [number, number]>,
} as const;

export class Modulos {
  /** Módulos con sus copias, por orden de llegada. */ readonly tengo = new Map<string, number>();
  private golpes = 0; private pulsoT = 0; private listo = false; private cambio = -99; /** Plantas en las que ya saltó «Segundo aliento». */ private alientoEn = 0;
  n(id: string) { return this.tengo.get(id) ?? 0; }
  has(id: string) { return this.n(id) > 0; }
  sinergia(id: string) { const s = SINERGIAS.find((x) => x.id === id)!; return this.has(s.a) && this.has(s.b); }
  /** Suma el módulo. Devuelve la sinergia que se acaba de completar (o null); undefined si no cabía. */
  coge(id: string): string | null | undefined {
    const d = modDef(id); if (!d || this.n(id) >= d.max) return undefined; const antes = SINERGIAS.filter((s) => this.sinergia(s.id)).length; this.tengo.set(id, this.n(id) + 1);
    const ya = SINERGIAS.filter((s) => this.sinergia(s.id)); return ya.length > antes ? ya.find((s) => s.a === id || s.b === id)!.id : null;
  }
  /** Tres cartas distintas para bajar a `planta` (siempre las mismas para la misma semilla y nunca las tres comunes). `minimo`: tras un jefe, ninguna común. */
  cartas(seed: number, planta: number, minimo = false, n = 3): ModDef[] {
    const R = mulberry32((seed ^ Math.imul(planta, 0x9e3779b1)) >>> 0), k = Math.min(1, Math.max(0, (Math.ceil(planta / 5) - 1) / 3)), out: ModDef[] = [];
    const cabe = (m: ModDef) => this.n(m.id) < m.max && planta >= (m.desde ?? 1) && !out.includes(m) && !(m.r === "comun" && (minimo || (out.length === n - 1 && out.every((o) => o.r === "comun")))) && !(m.r === "maldito" && out.some((o) => o.r === "maldito"));
    while (out.length < n) {
      const l = MODULOS.filter(cabe); if (!l.length) break;
      // (primero la rareza y luego el módulo: que haya más comunes en el catálogo no cambia lo que sale)
      const rs = (["comun", "raro", "legendario", "maldito"] as ModRareza[]).filter((r) => l.some((m) => m.r === r)), w = rs.map((r) => MOD.pesos[r][0] + (MOD.pesos[r][1] - MOD.pesos[r][0]) * k);
      let x = R() * w.reduce((a, b) => a + b, 0), i = 0; while (i < rs.length - 1 && (x -= w[i]) > 0) i++;
      const q = l.filter((m) => m.r === rs[i]); out.push(q[Math.floor(R() * q.length)]);
    }
    return out;
  }

  /** Módulos de una rareza que aún caben, barajados con la semilla (cofres y santuario). */
  de(rareza: ModRareza, seed: number, planta: number, n: number): ModDef[] { const R = mulberry32(seed >>> 0), l = MODULOS.filter((m) => m.r === rareza && this.n(m.id) < m.max && planta >= (m.desde ?? 1)), out: ModDef[] = []; while (l.length && out.length < n) out.push(l.splice(Math.floor(R() * l.length), 1)[0]); return out; }

  // ---------- Armas ----------
  /** Daño del arma: `corr` corrupción (0–100), `caza` si el Purgador está en la planta, `armas` que llevas encima. */
  dano(corr: number, caza: boolean, armas: number) {
    return (1 + MOD.dano * this.n("calibre") + (this.has("hambre") ? MOD.hambre : 0) + (this.has("firma") ? corr * MOD.firma : 0)) * (this.has("ultima") && armas <= 1 ? 1 + MOD.ultima : 1) * (this.has("simbiosis") && caza ? 1 + MOD.simbiosis : 1);
  }
  get cadencia() { return 1 + MOD.cadencia * this.n("martillo"); }
  get cargador() { return 1 + MOD.cargador * this.n("cargador"); }
  get perfora() { return this.n("perfora"); }
  /** Cambias de arma: el primer disparo queda listo. */ saca(ahora: number) { this.listo = this.has("desenfunde"); this.cambio = ahora; }
  /** Multiplicador del disparo que sale ahora (gasta el de desenfundar). */ disparo() { if (!this.listo) return 1; this.listo = false; return MOD.desenfunde; }
  /** ¿Remata a un enemigo con esta fracción de vida? */ remata(vida: number) { return this.has("gracia") && vida > 0 && vida < MOD.gracia; }
  /** Impacto de bala: true si toca descarga eléctrica. */ impacto() { if (!this.has("gatillo") || ++this.golpes < MOD.gatillo) return false; this.golpes = 0; return true; }
  /** ¿La bala sale ardiendo? (`gastadas`: balas ya usadas del cargador, contando esta). */ arde(gastadas: number) { return this.has("caliente") && gastadas <= MOD.calientes; }
  /** Baja con el arma recién sacada: rellena el cargador. */ rellena(ahora: number) { return this.sinergia("pistolero") && ahora - this.cambio < 2.5; }
  /** Pulso al recargar en vacío. */ get pulso() { if (!this.has("descarga")) return null; const k = this.sinergia("tormenta") ? 1.75 : 1; return { radio: MOD.descarga.radio * k, dano: MOD.descarga.dano * k }; }

  // ---------- Cuerpo ----------
  get velocidad() { return 1 + MOD.velocidad * this.n("suela") + (this.has("prisa") ? MOD.prisa : 0); }
  get vidaMax() { return this.has("pacto") ? 1 - MOD.pactoVida : 1; }
  get aguante() { return (1 - MOD.placa) ** this.n("placa"); }
  /** Vida por baja. */ get sangre() { return MOD.sangre * this.n("sangre"); }
  /** Vida por impacto. */ get chupa() { return this.has("pacto") ? MOD.pacto : 0; }
  tick(dt: number) { this.pulsoT = Math.max(0, this.pulsoT - dt); }
  /** Golpe recibido (fracción de la vida máxima): onda que empuja, o null. */
  golpe(f: number) { if (!this.has("reactivo") || f < MOD.reactivo.golpe || this.pulsoT > 0) return null; this.pulsoT = MOD.reactivo.espera; const k = this.sinergia("muro") ? 1.6 : 1; return { radio: MOD.reactivo.radio * k, dano: MOD.reactivo.dano * k }; }
  /** Ibas a caer: vida con la que sigues (fracción) o 0. El segundo aliento vuelve en cada planta; la vida extra se gasta. */
  salva(planta: number): number {
    if (this.has("aliento") && this.alientoEn !== planta) { this.alientoEn = planta; return 0.01; }
    if (this.has("vida")) { const n = this.n("vida") - 1; if (n) this.tengo.set("vida", n); else this.tengo.delete("vida"); return MOD.vida; } return 0;
  }

  // ---------- Botín y corrupción ----------
  get fragmentos() { return 1 + MOD.bolsillo * this.n("bolsillo") + (this.sinergia("abismo") ? 0.25 : 0); }
  /** Codicia final. */ codicia(g: number) { return this.has("avaricia") ? 1 + (g - 1) * 2 : g; }
  get precio() { return this.has("regateo") ? 1 - MOD.regateo : 1; }
  /** Fragmentos por matar de un tiro a la cabeza. */ get midas() { return this.has("midas") ? MOD.midas : 0; }
  /** Corrupción extra que quita limpiar una sala. */ get limpia() { return this.has("ladron") ? MOD.ladron : 0; }
  /** Fragmentos por sala limpia. */ get sala() { return this.sinergia("limpieza") ? 2 : 1; }
  /** Velocidades extra de la corrupción (malditos). */ get ritmo() { return [...(this.has("hambre") ? [MOD.hambreRitmo] : []), ...(this.has("prisa") ? [MOD.prisaRitmo] : [])]; }
  /** Corrupción a la que llega el Purgador. */ get tope() { return this.has("avaricia") ? MOD.avaricia : 100; }
}
