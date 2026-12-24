// Objetos «Misc»: tres ranuras equipables del inventario (petición del usuario, 24/12). El catálogo se irá llenando con lo que
// él vaya pidiendo: basta con añadir aquí la entrada y sus textos (`ms.<id>` y `ms.d.<id>`); el guardado, las ranuras y la
// ficha del inventario ya la entienden.
export interface MiscDef { id: string; color: string; /** Dibujo (interior de un SVG de 24×24, a trazo). */ icon: string }
export const MISC: readonly MiscDef[] = [];
export const MISC_SLOTS = 3;
export const miscDef = (id: string | null | undefined, cat: readonly MiscDef[] = MISC) => cat.find((m) => m.id === id) ?? null;
/** Ranuras de una partida guardada: siempre tres, solo objetos que existen y que se tienen, sin repetir. */
export function fixMisc(raw: unknown, owned: readonly string[], cat: readonly MiscDef[] = MISC): (string | null)[] {
  const L = Array.isArray(raw) ? raw : [], out: (string | null)[] = [];
  for (let i = 0; i < MISC_SLOTS; i++) { const id = typeof L[i] === "string" && owned.includes(L[i]) && miscDef(L[i], cat) && !out.includes(L[i]) ? L[i] : null; out.push(id); }
  return out;
}
/** Pone un objeto en una ranura (si estaba en otra, se intercambian) o lo quita si ya estaba ahí. */
export function setMisc(slots: (string | null)[], k: number, id: string): (string | null)[] {
  const out = [...slots], j = out.indexOf(id); if (j === k) { out[k] = null; return out; } if (j >= 0) out[j] = out[k]; out[k] = id; return out;
}
