// Sello de las partidas: identificador de escritura (`rev`, primero del texto) y suma de comprobación (`check`, al
// final). El resto del JSON es el de siempre: las partidas sin sello se leen igual y las selladas las abre también una
// versión anterior del juego. `desktop/main.cjs` repite `sound` y `revOf`: si cambia algo aquí, cambia allí.

/** Suma de 53 bits (cyrb53) en hexadecimal: detecta bytes cambiados que siguen siendo JSON válido. */
export function checksum(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16);
}

export const newRev = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** Texto listo para escribir: los datos con su identificador delante y su suma detrás. */
export function seal(data: object, rev: string): string {
  const { rev: _r, check: _c, ...rest } = data as Record<string, unknown>;
  const body = JSON.stringify({ rev, ...rest }), sum = checksum(body);
  return `${body.slice(0, -1)},"check":"${sum}"}`;
}

const SUM = /,"check":"([0-9a-f]+)"\}$/;
/** ¿El texto está entero? JSON válido y, si lleva suma, que coincida (las partidas de antes no la llevan). */
export function sound(s: string | null | undefined): s is string {
  if (!s) return false;
  const m = SUM.exec(s.slice(-40));
  if (m && checksum(`${s.slice(0, -m[0].length)}}`) !== m[1]) return false;
  try { const d: unknown = JSON.parse(s); return !!d && typeof d === "object" && !Array.isArray(d); } catch { return false; }
}

/** Identificador de la escritura (null: partida de antes, sin sello). */
export const revOf = (s: string | null | undefined): string | null => (s ? /^\{"rev":"([^"]*)"/.exec(s)?.[1] ?? null : null);
