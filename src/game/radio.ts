// Avisos grabados de la escuadra: selección estable de voz, antirrepetición y reproducción posicional.
import { loadSamples, playSampleAt, sample, type Quat, type Vec3 } from "./audio";
import { CalloutGate, pickLine } from "./squadai";

const VOICES = ["am_onyx", "am_adam", "bm_george", "bm_lewis"] as const;
const SITUATIONS = new Set([
  "spot", "lost", "suppress", "man_down", "kill", "charge", "taunt", "healing",
  "order_advance", "order_flank", "order_suppress", "order_retreat", "last",
]);

interface VoiceLine {
  voz: string;
  situacion: string;
  n: number;
  archivo: string;
}

function isVoiceLine(value: unknown): value is VoiceLine {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return typeof e.voz === "string" && VOICES.some((v) => v === e.voz)
    && typeof e.situacion === "string" && SITUATIONS.has(e.situacion)
    && typeof e.n === "number" && Number.isInteger(e.n)
    && typeof e.archivo === "string";
}

const keyOf = (voice: string, situation: string) => `${voice}:${situation}`;

export class Radio {
  private lines = new Map<string, VoiceLine[]>();
  private last = new Map<string, number>();
  private gate = new CalloutGate();
  private loaded = false;
  /** Quien reparte las voces de los enemigos (foesound.ts): si está, la frase entra en su tope. */
  player: ((buf: AudioBuffer, gain: number, pos: Vec3) => boolean) | null = null;

  /** Carga índice y WAV; cualquier fallo deja la radio muda. */
  async load(): Promise<void> {
    this.loaded = false;
    this.lines.clear();
    this.last.clear();
    try {
      const response = await fetch("./sonidos/voces/indice.json");
      if (!response.ok) return;
      const raw: unknown = await response.json();
      if (!Array.isArray(raw)) return;
      const entries = raw.filter(isVoiceLine);
      const next = new Map<string, VoiceLine[]>();
      for (const entry of entries) {
        const key = keyOf(entry.voz, entry.situacion);
        const list = next.get(key) ?? [];
        list.push(entry);
        next.set(key, list);
      }
      for (const list of next.values()) list.sort((a, b) => a.n - b.n);
      const files = [...new Set(entries.map((e) => `voces/${e.archivo}`))];
      await loadSamples(files);
      this.lines = next;
      this.loaded = true;
    } catch {
      this.lines.clear();
      this.loaded = false;
    }
  }

  /** La misma entidad conserva su voz, también con ids negativos. */
  voiceFor(enemyId: number): string {
    const i = ((Math.trunc(enemyId) % VOICES.length) + VOICES.length) % VOICES.length;
    return VOICES[i];
  }

  /** Reproduce una frase del banco si existe, está cargada y la puerta de avisos lo permite. */
  say(situacion: string, enemyId: number, pos: Vec3, listener: Vec3, quat: Quat, now: number): boolean {
    if (!this.loaded || !SITUATIONS.has(situacion)) return false;
    const voice = this.voiceFor(enemyId), key = keyOf(voice, situacion);
    const lines = this.lines.get(key);
    if (!lines?.length) return false;

    const line = pickLine(lines.length, this.last.get(key) ?? null);
    const entry = lines[line - 1];
    const buf = sample(`voces/${entry.archivo}`);
    if (!buf || !this.gate.tryCallout(situacion, now)) return false;
    if (!(this.player ? this.player(buf, 0.8, pos) : playSampleAt(buf, 0.8, pos, listener, quat))) return false;
    this.last.set(key, line);
    return true;
  }
}
