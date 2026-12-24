// Hilo aparte que calcula los búferes del ambiente (ver ambrender.ts).
import { renderJob, type RenderJob } from "./ambrender";

const me = self as unknown as { onmessage: ((e: MessageEvent<RenderJob>) => void) | null; postMessage(m: unknown, t: Transferable[]): void };
me.onmessage = (e) => { const r = renderJob(e.data); me.postMessage(r, r.ch.map((c) => c.buffer as ArrayBuffer)); };
