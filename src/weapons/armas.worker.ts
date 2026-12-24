// Trabajo pesado de las armas fuera del hilo del juego (24/12): oclusión de contacto y versión ligera de los enemigos.
import type { Malla } from "../../tools/lib/malla.mjs";
import { pasosAO, type AoDatos } from "./aocalc";
import { aligera } from "./aligera";

export type Tarea = { que: "ao"; datos: AoDatos } | { que: "ligera"; datos: Malla; meta: number };
const yo = self as unknown as { onmessage: ((e: MessageEvent<{ id: number; tarea: Tarea }>) => void) | null; postMessage(m: unknown, t: Transferable[]): void };
yo.onmessage = ({ data: { id, tarea } }) => {
  if (tarea.que === "ligera") { const s = aligera(tarea.datos, tarea.meta); yo.postMessage({ id, sale: s }, []); return; }
  const it = pasosAO(tarea.datos); let r = it.next(); while (!r.done) r = it.next();
  yo.postMessage({ id, sale: r.value }, r.value.flatMap((x) => (x ? [x.buffer as ArrayBuffer] : [])));
};
