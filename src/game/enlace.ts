// Juego abierto desde un enlace privado de claude.ai: las notas de prueba (F9 o el botón) y los errores se guardan en la
// base de datos de la página, donde se leen sin tener que descargar ni mandar archivos. Fuera de ahí no hace nada.
interface Doc { set(d: Record<string, unknown>): Promise<unknown>; update(d: Record<string, unknown>): Promise<unknown> }
interface Claude { use(n: "db"): Promise<{ doc(p: string): Doc } | null>; use(n: "assets"): Promise<{ upload(b: Blob): Promise<{ id: string }> } | null> }
const claude = (): Claude | null => { const c = (globalThis as unknown as { claude?: Claude }).claude; return typeof c?.use === "function" ? c : null; };
/** ¿Se está jugando desde el enlace? */ export const enEnlace = () => claude() !== null;

const MAX_ERRORES = 20; let errores = 0, ultima = "", n = 0;
const ruta = () => `notas/${new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 17)}-${n++}`;
const limpio = (d: Record<string, unknown>) => JSON.parse(JSON.stringify(d)) as Record<string, unknown>;
/** Guarda una nota o un error; devuelve si ha llegado. */
export async function enviaNota(tipo: "nota" | "marca" | "error", texto: string, contexto: Record<string, unknown>): Promise<boolean> {
  const c = claude(); if (!c || (tipo === "error" && errores++ >= MAX_ERRORES)) return false; const p = ruta(); if (tipo !== "error") ultima = p;
  try { const db = await c.use("db"); if (!db) return false; await db.doc(p).set({ tipo, texto: texto.slice(0, 600), fecha: new Date().toISOString(), contexto: limpio(contexto) }); return true; } catch { return false; }
}
/** Captura de la última nota: se sube aparte y la nota se queda con su referencia. */
export async function enviaCaptura(b64: string): Promise<void> {
  const c = claude(), p = ultima; if (!c || !p) return; ultima = "";
  try { const [db, as] = await Promise.all([c.use("db"), c.use("assets")]); if (!db || !as) return; const u = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)), r = await as.upload(new Blob([u], { type: "image/jpeg" })); await db.doc(p).update({ captura: r.id }); } catch { /* la nota ya está guardada: solo falta la imagen */ }
}
