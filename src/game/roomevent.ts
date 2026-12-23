// Eventos a mitad de sala (puro, sin three): apagón, refuerzos, escape de gas, mercader y enemigo de élite. Los usan la
// incursión (raidgen.ts: assignEvents) y los sucesos de la campaña. Aquí está cuándo saltan, qué los corta y cuándo se
// acaban solos; raid.ts pone enemigos, daño y luz, y eventview.ts lo dibuja.
//
// Reglas: uno por sala, solo en salas de «limpiar» (nunca encima de otro objetivo, del contrarreloj ni del jefe) y ninguno
// puede dejar la sala sin terminar: el apagón y el gas caducan, los refuerzos son finitos y el mercader llega con la sala
// ya despejada.
import { Placer, type TaskHud, type TaskSpot } from "./roomtask";
import type { Pt, RoomGrid } from "./roomgrid";

export type RoomEventKind = "blackout" | "squad" | "gas" | "merchant" | "champion";
export const ROOM_EVENTS: readonly RoomEventKind[] = ["blackout", "squad", "gas", "merchant", "champion"];

/** Segundos, metros y daño de cada evento. */
export const EV = {
  /** Desde que se entra hasta que salta. */ delay: 6,
  blackout: { warn: 1.6, last: 24, use: 1.4 },
  squad: { warn: 10, use: 1.2 },
  gas: { warn: 2.5, last: 30, use: 1.5, r0: 1.6, r1: 5.5, grow: 9, tick: 0.5, dmg: 4 },
  champion: { warn: 2.5, hp: 1.6 },
  /** Distancia a la que una máquina se maneja y a la que se compra. */ reach: 1.9, buy: 2.4,
} as const;

export type Good = "heal" | "ammo" | "weapon";
export const GOODS: readonly Good[] = ["heal", "ammo", "weapon"];
export type RoomEvEvent =
  | { t: "say"; key: string; p?: Record<string, string | number> }
  /** Sonidos: aviso que se acerca, máquina manejada, final. */ | { t: "alarm" } | { t: "step" }
  | { t: "squad"; n: number } | { t: "champion" } | { t: "chest" } | { t: "hurt"; dmg: number };

export class RoomEvent {
  t = 0; phase: "idle" | "warn" | "on" | "done" = "idle"; private pt = 0; use = 0; private hurtT = 0;
  /** Se ha cortado a mano (y no por tiempo). */ cut = false;
  /** Mercader: lo que ya se ha vendido. */ readonly sold = new Set<Good>();
  private queue: RoomEvEvent[] = [];
  constructor(readonly kind: RoomEventKind, readonly difficulty: number, /** Máquina que lo corta, o el puesto del mercader. */ readonly spot: TaskSpot | null, /** Tubería rota (gas). */ readonly leak: TaskSpot | null = null) {}
  drain(): RoomEvEvent[] { const q = this.queue; this.queue = []; return q; }
  private emit(e: RoomEvEvent) { this.queue.push(e); }
  private go(p: RoomEvent["phase"]) { this.phase = p; this.pt = 0; this.use = 0; }
  /** Segundos que lleva en la fase de ahora. */ get since() { return this.pt; }
  get useT() { return this.kind === "blackout" ? EV.blackout.use : this.kind === "gas" ? EV.gas.use : EV.squad.use; }
  /** Oscuridad de la sala, 0..1 (parpadea antes de irse la luz). */
  get dark() {
    if (this.kind !== "blackout") return 0;
    if (this.phase === "warn") return Math.sin(this.pt * 31) * Math.sin(this.pt * 13) > 0.1 ? 0.75 : 0;
    return this.phase === "on" ? Math.min(1, 0.6 + this.pt * 2) : 0;
  }
  /** Radio de la nube de gas (m). */
  get cloud() { return this.kind === "gas" && this.phase === "on" ? EV.gas.r0 + (EV.gas.r1 - EV.gas.r0) * Math.min(1, this.pt / EV.gas.grow) : 0; }

  /** `clear`: la sala ya está despejada; `alive`: sigue vivo el enemigo de élite. */
  tick(dt: number, i: { x: number; y: number; z: number; here: boolean; clear: boolean; alive?: boolean }) {
    if (this.phase === "done") return;
    if (this.kind === "merchant") {
      if (this.phase === "idle" && i.clear) { this.go("on"); this.emit({ t: "say", key: "ev.merchant.on" }); this.emit({ t: "alarm" }); }
      this.pt += dt; return;
    }
    if (this.kind === "champion" && this.phase === "on" && i.alive === false) { this.go("done"); this.emit({ t: "step" }); this.emit({ t: "chest" }); this.emit({ t: "say", key: "ev.champion.ok" }); return; }
    // Sala despejada: lo que no haya saltado ya no salta y lo demás se apaga solo (el élite tiene que caer para que se despeje)
    if (i.clear) { this.go("done"); return; }
    if (i.here) this.t += dt;
    this.pt += dt; const near = !!this.spot && i.here && i.y < 1.7 && Math.hypot(i.x - this.spot.x, i.z - this.spot.z) < EV.reach;
    if (this.phase === "idle") {
      if (this.t >= EV.delay) { this.go("warn"); this.emit({ t: "alarm" }); this.emit({ t: "say", key: `ev.${this.kind}.warn`, p: { s: EV.squad.warn } }); }
      return;
    }
    // Manejar la máquina: quedarse al lado; si te apartas, el avance baja despacio
    if (this.spot && this.kind !== "champion") {
      this.use = near ? this.use + dt : Math.max(0, this.use - dt * 0.5);
      if (this.use >= this.useT) { this.cut = true; this.go("done"); this.emit({ t: "step" }); this.emit({ t: "say", key: `ev.${this.kind}.cut` }); return; }
    }
    if (this.phase === "warn") {
      const w = EV[this.kind as "blackout"].warn; if (this.pt < w) return;
      if (this.kind === "squad") { this.go("done"); this.emit({ t: "squad", n: 3 + this.difficulty }); this.emit({ t: "say", key: "ev.squad.on" }); return; }
      const k = this.use; this.go("on"); this.use = k; if (this.kind === "champion") this.emit({ t: "champion" }); else this.emit({ t: "say", key: `ev.${this.kind}.on` });
      return;
    }
    if (this.kind === "blackout" && this.pt >= EV.blackout.last) { this.go("done"); this.emit({ t: "say", key: "ev.blackout.off" }); }
    if (this.kind === "gas") {
      if (this.pt >= EV.gas.last) { this.go("done"); this.emit({ t: "say", key: "ev.gas.off" }); return; }
      const l = this.leak ?? this.spot!, inside = i.here && i.y < 2.2 && Math.hypot(i.x - l.x, i.z - l.z) < this.cloud;
      this.hurtT = inside ? this.hurtT - dt : Math.min(this.hurtT, 0.25); if (inside && this.hurtT <= 0) { this.hurtT = EV.gas.tick; this.emit({ t: "hurt", dmg: EV.gas.dmg + this.difficulty }); }
    }
  }
  /** Adónde ir ahora (máquina que lo corta), para la marca del HUD. */
  guide(): Pt | null { if (this.kind === "merchant") return this.phase === "on" && this.pt < 20 && !this.sold.size ? this.spot : null; return this.spot && this.phase !== "done" && this.phase !== "idle" ? this.spot : null; }
  hud(): TaskHud | null {
    if (this.phase === "idle" || this.phase === "done" || this.kind === "merchant") return null;
    const used = this.use > 0.05, s = this.kind === "squad" ? EV.squad.warn - this.pt : this.kind === "blackout" ? EV.blackout.last - this.pt : EV.gas.last - this.pt;
    if (this.kind === "champion") return { key: this.phase === "warn" ? "ev.champion.warn" : "ev.champion.go", p: {}, frac: null };
    return { key: `ev.${this.kind}.${used ? "use" : "go"}`, p: { s: Math.max(0, Math.ceil(this.phase === "warn" && this.kind !== "squad" ? s + EV[this.kind as "gas"].warn : s)) }, frac: used ? this.use / this.useT : null };
  }
}

/** ¿Cabe en la sala? (suelo alcanzable en m²) */
export const eventFits = (kind: RoomEventKind, g: RoomGrid) => g.area * 0.25 > (kind === "gas" ? 90 : kind === "champion" ? 30 : 45);

/** Monta el evento: las máquinas, siempre en suelo al que se llega andando, con paso alrededor y fuera de la nube. */
export function makeEvent(kind: RoomEventKind, g: RoomGrid, difficulty: number, player: Pt, rnd: () => number): RoomEvent {
  if (kind === "champion") return new RoomEvent(kind, difficulty, null);
  const pl = new Placer(g, rnd, player), mid: Pt = { x: (g.rect.x0 + g.rect.x1) / 2, z: (g.rect.z0 + g.rect.z1) / 2 };
  if (kind === "merchant") { const at = pl.put("kiosk", (x, z, n) => Math.hypot(x - mid.x, z - mid.z) * 0.6 + Math.max(0, 6 - Math.hypot(x - player.x, z - player.z)) * 3 + g.clear(n) * 0.2, player); return new RoomEvent(kind, difficulty, at); }
  if (kind === "gas") {
    // La llave, a unos 11 m de la entrada; la fuga, más adentro y a 8 m o más: se llega a cerrarla sin pisar la nube
    const v = pl.put("valve", pl.around(player, 11), mid), fp = g.field(player), at = fp[g.cell(v)];
    const leak = pl.put("leak", (x, z, n) => (fp[n] === Infinity ? Infinity : Math.hypot(x - mid.x, z - mid.z) * 0.5 + Math.max(0, EV.gas.r1 + 2.5 - Math.hypot(x - v.x, z - v.z)) * 20 + Math.max(0, at + 4 - fp[n]) * 4), player);
    return new RoomEvent(kind, difficulty, v, leak);
  }
  return new RoomEvent(kind, difficulty, pl.put(kind === "blackout" ? "breaker" : "relay", pl.around(player, 12), player));
}
