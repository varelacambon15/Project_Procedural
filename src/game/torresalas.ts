// SHAFT//, el Descenso: salas especiales (diseño del 18/12, §3.5, «Riesgo y apuestas»). Lógica pura: qué sala toca, qué
// sale en la tragaperras, hasta dónde sube el doble o nada y cuál de los tres cofres es el cebo.
import { mulberry32 } from "../weapons/rng";
import type { RarityId } from "../weapons/types";
import { isBossFloor, type FloorInfo } from "./shaftpartida";
import type { ModRareza } from "./torremods";

/** Salas que se juegan peleando o corriendo: se activan en su máquina y las lleva torreretos.ts. */
export const RETOS = ["nido", "dianas", "caja", "pinata", "estampida", "lluvia", "bomba", "duelo", "parpadeo", "ingravida"] as const;
export type RetoId = (typeof RETOS)[number];
export type SalaId = "tragaperras" | "doble" | "cebo" | RetoId;
export const esReto = (id: string | null | undefined): id is RetoId => (RETOS as readonly string[]).includes(id ?? "");
export const SALAS: Record<SalaId, { desde: number; peso: number; color: number }> = { tragaperras: { desde: 2, peso: 3, color: 0xf2a541 }, doble: { desde: 2, peso: 3, color: 0xa864e0 }, cebo: { desde: 3, peso: 3, color: 0x57c46a }, nido: { desde: 2, peso: 3, color: 0xff5a48 }, dianas: { desde: 2, peso: 3, color: 0xffa63a }, caja: { desde: 3, peso: 3, color: 0x5ab4ff }, pinata: { desde: 2, peso: 3, color: 0x6fe0d0 }, estampida: { desde: 4, peso: 3, color: 0xff7a3a }, lluvia: { desde: 3, peso: 3, color: 0xffd257 }, bomba: { desde: 3, peso: 3, color: 0xff4030 }, duelo: { desde: 4, peso: 3, color: 0xc9d4e6 }, parpadeo: { desde: 4, peso: 3, color: 0xf2e24a }, ingravida: { desde: 2, peso: 3, color: 0xa884ff } };
/** Sala especial de la planta: en tres de cada cinco, y nunca la misma que en la planta anterior. */
export function salaDe(seed: number, f: Pick<FloorInfo, "floor">): SalaId | null {
  if (f.floor < 2 || isBossFloor(f.floor)) return null; const r = mulberry32((seed ^ Math.imul(f.floor, 0x4cf5ad43)) >>> 0); if (r() > 0.61) return null;
  const antes = salaDe(seed, { floor: f.floor - 1 }), l = (Object.keys(SALAS) as SalaId[]).filter((s) => f.floor >= SALAS[s].desde && s !== antes); // (la planta del jefe corta la cadena: nunca son más de cuatro pasos)
  let x = r() * l.reduce((a, s) => a + SALAS[s].peso, 0); for (const s of l) if ((x -= SALAS[s].peso) <= 0) return s; return l[0];
}

/** Lo que da una sala: fragmentos, llaves, módulo, arma o un golpe de corrupción. */
export type PremioSala = { t: "fg"; n: number } | { t: "llaves"; n: number } | { t: "modulo"; r: ModRareza } | { t: "arma"; r: RarityId } | { t: "corrupcion"; n: number } | { t: "nada" };

// ---------- Tragaperras ----------
type Simbolo = "fg" | "llave" | "modulo" | "arma" | "calavera";
export const SIMBOLOS: Simbolo[] = ["fg", "llave", "modulo", "arma", "calavera"];
export const TRAGA = { /** Fragmentos por tirada (estrato 1). */ precio: 40, /** Tiradas antes de que se apague. */ tope: 8 } as const;
/** Tabla: probabilidad, símbolo que sale tres veces (o dos) y lo que paga. El resto, nada. */
export const TABLA: { p: number; s: Simbolo; n: 2 | 3; da: PremioSala }[] = [
  { p: 0.015, s: "modulo", n: 3, da: { t: "modulo", r: "legendario" } }, { p: 0.03, s: "arma", n: 3, da: { t: "arma", r: "epica" } }, { p: 0.045, s: "llave", n: 3, da: { t: "llaves", n: 2 } }, { p: 0.06, s: "fg", n: 3, da: { t: "fg", n: 150 } }, { p: 0.08, s: "calavera", n: 3, da: { t: "corrupcion", n: 12 } },
  { p: 0.22, s: "fg", n: 2, da: { t: "fg", n: 30 } }, { p: 0.08, s: "llave", n: 2, da: { t: "llaves", n: 1 } }, { p: 0.05, s: "modulo", n: 2, da: { t: "modulo", r: "comun" } },
];
/** Una tirada: los tres rodillos y el premio. */
export function tirada(r: () => number): { rodillos: Simbolo[]; da: PremioSala } {
  let x = r(); const f = TABLA.find((q) => (x -= q.p) < 0);
  if (!f) { const l = [...SIMBOLOS], o: Simbolo[] = []; while (o.length < 3) o.push(l.splice(Math.floor(r() * l.length), 1)[0]); return { rodillos: o, da: { t: "nada" } }; }
  const o: Simbolo[] = [f.s, f.s, f.s]; if (f.n === 2) { const l = SIMBOLOS.filter((s) => s !== f.s); o[Math.floor(r() * 3)] = l[Math.floor(r() * l.length)]; } return { rodillos: o, da: f.da };
}

// ---------- Doble o nada ----------
/** Escalera de premios y probabilidad de subir desde cada uno. Se empieza gratis; el último ya no se puede doblar. */
export const ESCALERA: { da: PremioSala; sube: number }[] = [
  { da: { t: "fg", n: 40 }, sube: 0.7 }, { da: { t: "arma", r: "rara" }, sube: 0.6 }, { da: { t: "modulo", r: "raro" }, sube: 0.55 }, { da: { t: "arma", r: "epica" }, sube: 0.5 }, { da: { t: "modulo", r: "legendario" }, sube: 0 },
];

/** Estado de la sala especial de una planta. */
export class SalaEspecial {
  /** Tiradas que quedan o, en el doble o nada, escalón en el que va. */ n: number; cerrada = false; ultima: { rodillos: Simbolo[]; da: PremioSala } | null = null; /** Doble o nada: se apostó y se perdió. */ perdida = false;
  /** Cofre que es un cebo (0-2). */ readonly cebo: number; private r: () => number;
  constructor(readonly id: SalaId, seed: number, floor: number) { this.r = mulberry32((seed ^ Math.imul(floor, 0x1b873593)) >>> 0); this.cebo = Math.floor(this.r() * 3); this.n = id === "tragaperras" ? TRAGA.tope : 0; }
  tira() { if (this.id !== "tragaperras" || this.cerrada) return null; this.ultima = tirada(this.r); if (--this.n <= 0) this.cerrada = true; return this.ultima; }
  get escalon() { return ESCALERA[this.n]; }
  /** Dobla: sube un escalón o lo pierde todo. */ dobla(): boolean { if (this.cerrada || !this.escalon.sube) return false; if (this.r() < this.escalon.sube) { this.n++; return true; } this.cerrada = this.perdida = true; return false; }
  /** Se lleva lo que hay. */ coge(): PremioSala | null { if (this.cerrada) return null; this.cerrada = true; return this.escalon.da; }
}
