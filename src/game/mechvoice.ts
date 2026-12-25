// El mech amenaza de viva voz (24/12): frases del banco de la escuadra pasadas por una garganta de máquina
// (`tools/voces/mech.mjs`). Aquí, qué dice y cuándo; suena por foesound.ts, como cualquier otra voz.
export type MechSay = "ve" | "acecha" | "andanada" | "tocado";
export const MECH_DB = 1;
/** Frases de cada situación (archivos de `sonidos/voces/mech/`). */
export const MECH_LINES: Record<MechSay, readonly string[]> = {
  ve: ["spot_2", "spot_3", "charge_3"], acecha: ["taunt_1", "taunt_2", "taunt_3", "lost_3"], andanada: ["suppress_1", "suppress_2", "order_suppress_2"], tocado: ["taunt_1", "order_suppress_2", "charge_1"],
};
export const MECH_FILES = [...new Set(Object.values(MECH_LINES).flat())].map((f) => `voces/mech/${f}.ogg`);
export const mechFile = (s: MechSay, n: number) => `voces/mech/${MECH_LINES[s][n % MECH_LINES[s].length]}.ogg`;
/** Pausa entre frases (s): lo justo para que imponga y no canse. */
export const TALK = { gap: 7.5, spread: 6, salvo: 4 };
interface Mind { next: number; seen: boolean; low: boolean; last: string; want?: { say: MechSay; line: string } }
/** Turno de palabra de cada mech: al verte, con cada andanada, al quedar tocado y, si no, amenazas sueltas sin repetir la última. */
export class MechTalk {
  private of = new Map<string, Mind>();
  next(id: string, t: number, o: { sees: boolean; salvo: boolean; low: boolean }, rand: () => number): { say: MechSay; n: number } | null {
    let m = this.of.get(id); if (!m) this.of.set(id, (m = { next: t + 0.9, seen: false, low: false, last: "" })); // (primero suena su bocina)
    const say: MechSay | null = o.low && !m.low && t > m.next - TALK.gap ? "tocado" : t < m.next - (o.salvo ? TALK.salvo : 0) ? null : o.salvo ? "andanada" : o.sees && !m.seen ? "ve" : t >= m.next ? "acecha" : null;
    if (!say) return null; const L = MECH_LINES[say]; let n = Math.floor(rand() * L.length) % L.length; if (L[n] === m.last) n = (n + 1) % L.length;
    m.want = { say, line: L[n] }; return { say, n };
  }
  /** La última que se le pidió ha sonado: hasta dentro de un rato, callado. */
  said(id: string, t: number, secs: number) { const m = this.of.get(id); if (!m?.want) return; m.last = m.want.line; if (m.want.say === "tocado") m.low = true; m.seen = true; m.next = t + secs + TALK.gap + TALK.spread * ((m.last.length * 7) % 10) / 10; }
}
