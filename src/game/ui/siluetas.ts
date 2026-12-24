// Siluetas de las armas guardadas entre partidas (IndexedDB): dibujar una cuesta montar el arma entera, y en una consola
// portátil, con la mochila llena, eran minutos de huecos vacíos cada vez que se abría el juego. La clave es lo que se ve
// (especificación + color + versión), así que un arma cambiada en el taller se vuelve a dibujar sola.
const BASE = "pp-siluetas", TABLA = "s", TOPE = 600;
/** Súbelo si cambian los modelos o el dibujo de las siluetas. */ export const VERSION_SILUETA = 1;

let base: Promise<IDBDatabase | null> | null = null;
const abre = () => (base ??= new Promise((ok) => {
  if (typeof indexedDB === "undefined") return ok(null);
  try { const q = indexedDB.open(BASE, 1); q.onupgradeneeded = () => q.result.createObjectStore(TABLA); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); q.onblocked = () => ok(null); } catch { ok(null); }
}));
/** Resumen corto de un texto (dos FNV de 32 bits): basta para no confundir armas. */
export function resumen(s: string): string {
  let a = 0x811c9dc5, b = 0x1234567; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
export async function lee(clave: string): Promise<string | null> {
  const d = await abre(); if (!d) return null;
  return new Promise((ok) => { try { const q = d.transaction(TABLA).objectStore(TABLA).get(clave); q.onsuccess = () => ok(typeof q.result === "string" ? q.result : null); q.onerror = () => ok(null); } catch { ok(null); } });
}
let escritas = 0;
export async function escribe(clave: string, url: string) {
  const d = await abre(); if (!d) return;
  try {
    const s = d.transaction(TABLA, "readwrite").objectStore(TABLA); s.put(url, clave);
    if (++escritas % 50 === 1) { const n = s.count(); n.onsuccess = () => { if (n.result > TOPE) s.clear(); }; } // (sin orden de uso: al llenarse, borrón; se rehacen las que hagan falta)
  } catch { /* sin sitio en el disco: se redibujará */ }
}
