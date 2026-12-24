import type { Tarea } from "./armas.worker";

// Un hilo aparte para todo el juego. Las armas hacen cola AQUÍ, de una en una, y pasa antes lo que el jugador tiene
// delante (prioridad 1) que el decorado y los enemigos (0): al empezar se montan unas cincuenta y, sin orden, la silueta del
// inventario esperaba a la última. Si el navegador no deja crear el hilo, o falla, se responde null y quien pide lo calcula.
let hilo: Worker | null | undefined, ocupado: Pedido | null = null;
interface Pedido { tarea: Tarea; prio: number; ok: (sale: unknown) => void }
const cola: Pedido[] = [];

function sigue() {
  if (!hilo || ocupado || !cola.length) return;
  let k = 0; for (let i = 1; i < cola.length; i++) if (cola[i].prio > cola[k].prio) k = i;
  ocupado = cola.splice(k, 1)[0]; hilo.postMessage({ id: 0, tarea: ocupado.tarea });
}
export function enHilo<T>(tarea: Tarea, prio = 1): Promise<T | null> {
  if (hilo === undefined) try {
    hilo = typeof Worker === "undefined" ? null : new Worker(new URL("./armas.worker.ts", import.meta.url), { type: "module" });
    if (hilo) {
      hilo.onmessage = (e: MessageEvent<{ sale: unknown }>) => { const p = ocupado; ocupado = null; p?.ok(e.data.sale); sigue(); };
      hilo.onerror = () => { hilo = null; ocupado?.ok(null); ocupado = null; for (const p of cola.splice(0)) p.ok(null); };
    }
  } catch { hilo = null; }
  if (!hilo) return Promise.resolve(null);
  return new Promise((ok) => { cola.push({ tarea, prio, ok: ok as (s: unknown) => void }); sigue(); });
}
