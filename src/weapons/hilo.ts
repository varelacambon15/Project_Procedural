import type { Tarea } from "./armas.worker";

// Un hilo aparte para todo el juego: las armas hacen cola en él. Si el navegador no lo deja crear, o falla, se responde
// null y quien pide lo calcula en su sitio.
let hilo: Worker | null | undefined, turno = 0;
const espera = new Map<number, (sale: unknown) => void>();

export function enHilo<T>(tarea: Tarea): Promise<T | null> {
  if (hilo === undefined) try {
    hilo = typeof Worker === "undefined" ? null : new Worker(new URL("./armas.worker.ts", import.meta.url), { type: "module" });
    if (hilo) {
      hilo.onmessage = (e: MessageEvent<{ id: number; sale: unknown }>) => { const ok = espera.get(e.data.id); espera.delete(e.data.id); ok?.(e.data.sale); };
      hilo.onerror = () => { hilo = null; for (const ok of espera.values()) ok(null); espera.clear(); };
    }
  } catch { hilo = null; }
  if (!hilo) return Promise.resolve(null);
  const w = hilo, id = ++turno;
  return new Promise((ok) => { espera.set(id, ok as (s: unknown) => void); w.postMessage({ id, tarea }); });
}
