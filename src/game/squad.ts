// Escuadra de humanoides (02/12, bloque 2): reparte roles con squadai, da a cada uno un destino (flanco o cobertura),
// decide granadas y avisos por radio. Lógica pura sobre una interfaz mínima (Waves la alimenta con sus Dummy).
import type { P2 } from "./enemyai";
import { assignRoles, assignTactics, eliteDownAlert, flankTarget, pickCover, roleTelegraph, shouldThrowGrenade, GRENADE_SELF_COOLDOWN, GRENADE_SQUAD_COOLDOWN, type Role, type Tactic, type TacticOrder } from "./squadai";

/** `reach`: hasta dónde puede disparar desde una cobertura (0: cuerpo a cuerpo, nunca se cubre). */
export interface SquadMember { num: number; key: string; pos: P2; alive: boolean; sees: boolean; reach?: number; hurt?: number }
export interface Callout { situacion: string; num: number }
export interface SquadOut {
  /** Destino de escuadra por miembro (null: persecución normal). */ goals: Map<number, P2 | null>;
  /** Miembros ya en su cobertura (se quedan y disparan desde ahí). */ holding: Set<number>;
  grenades: { num: number; at: P2 }[];
  /** Mini-torretas que despliega el cibercapitán junto a él (E12). */ turrets: { num: number; at: P2 }[];
  /** Avisos de este paso, por prioridad (Waves los pasa a la radio, que filtra con su puerta). */ callouts: Callout[];
}

/** Tipos que no hablan por radio (jefes, glitch, lanzadores de esferas). */
const MUTE = new Set(["warden", "boss", "glitch", "caster"]);
/** Tipos que lanzan granada. */
const THROWERS = new Set(["cyberelite", "cybercaptain", "commander"]); // (E12: granadas del cyelite y el cibercapitan)
/** Tipos que despliegan mini-torretas (E12: el cibercapitán y su equipo pesado). */
const TURRET_CAPTAINS = new Set(["cybercaptain"]);
const TURRET_FIRST = 6, TURRET_COOLDOWN = 30;
const ROLE_EVERY = 0.5, SPOT_GAP = 4, STILL_MOVE = 0.6;
const PRIORITY: Record<string, number> = { man_down: 1, spot: 2 };
const d2 = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);

export class Squad {
  private roleT = 0;
  private roles = new Map<number, { role: Role; side?: 1 | -1 }>();
  private tactics = new Map<number, TacticOrder>();
  private seenTactic = new Map<number, Tactic>();
  private goals = new Map<number, P2 | null>();
  private still = 0; private ref: P2 | null = null;
  private turretCd = new Map<number, number>();
  private squadCd = 0; private selfCd = new Map<number, number>();
  private seeing = new Map<number, boolean>(); private lastSpot = new Map<number, number>();
  private wasAlive = new Map<number, boolean>();
  private peak = 0; private lastSaid = false;
  private suppressSaid = new Set<number>();
  private orderSig = "";

  /** Un paso. `covers` solo se pide al repartir roles (cada 0,5 s). */
  tick(dt: number, now: number, members: SquadMember[], player: P2, covers: () => { min: P2; max: P2 }[]): SquadOut {
    const out: SquadOut = { goals: this.goals, holding: new Set(), grenades: [], turrets: [], callouts: [] };
    const alive = members.filter((m) => m.alive);
    // Jugador quieto: se mide desde un punto de referencia que se renueva al moverse más de 0,6 m
    if (!this.ref || d2(this.ref, player) > STILL_MOVE) { this.ref = { x: player.x, z: player.z }; this.still = 0; } else this.still += dt;
    this.squadCd -= dt; for (const [k, v] of this.selfCd) this.selfCd.set(k, v - dt);

    // Roles y destinos (cada 0,5 s)
    this.roleT -= dt;
    if (this.roleT <= 0) {
      this.roleT = ROLE_EVERY;
      this.roles = assignRoles(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key })), player);
      this.tactics = assignTactics(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key, hurt: m.hurt })), player);
      const boxes = alive.length > 1 ? covers() : [], taken: P2[] = [];
      this.goals = new Map();
      for (const m of alive) {
        const r = this.roles.get(m.num);
        const t = this.tactics.get(m.num);
        let g: P2 | null = null;
        if (r?.role === "flank" && r.side) g = flankTarget(m.pos, player, r.side);
        else if ((r?.role === "suppress" || r?.role === "hold") && (m.reach ?? 0) > 0) {
          g = pickCover(m.pos, player, boxes, taken);
          if (g && d2(g, player) > (m.reach ?? 0)) g = null; // (desde ahí no llegaría a disparar)
          if (g) taken.push(g);
        }
        // Papeles especialistas (LISTA 28): cada tipo hace lo suyo, no solo «avanzar o cubrirse».
        if (t?.tactic === "snipe") {
          // Busca línea larga: si está cerca, retrocede a ~22 m del jugador por su mismo radial.
          if (d2(m.pos, player) < 18) {
            const dx = m.pos.x - player.x, dz = m.pos.z - player.z, l = Math.hypot(dx, dz) || 1;
            g = { x: player.x + (dx / l) * 22, z: player.z + (dz / l) * 22 };
          } else g = null;
        } else if (t?.tactic === "heal") {
          // Va a por el herido; si ya está encima, se queda curando.
          g = t.target && d2(m.pos, t.target) > 2.5 ? { ...t.target } : null;
        } else if (t?.tactic === "shield") {
          // Avanza de frente, cubriendo a los que van detrás: nunca se queda en cobertura.
          g = null;
        }
        this.goals.set(m.num, g);
        // Anuncio del papel al asignarse (voz/gesto); los mudos y la cobertura no hablan de más.
        if (t && !MUTE.has(m.key) && t.tactic !== "cover" && this.seenTactic.get(m.num) !== t.tactic) {
          out.callouts.push({ situacion: roleTelegraph(t.tactic).cue, num: m.num });
        }
        if (t) this.seenTactic.set(m.num, t.tactic);
      }
      out.goals = this.goals;
      // Órdenes del comandante cuando cambia el reparto de flancos
      const cmd = alive.find((m) => m.key === "cybercaptain") ?? alive.find((m) => m.key === "commander");
      const sig = [...this.roles].filter(([, r]) => r.role === "flank").map(([k]) => k).sort().join(",");
      if (cmd && alive.length > 1 && sig !== this.orderSig) out.callouts.push({ situacion: sig ? "order_flank" : "order_advance", num: cmd.num });
      this.orderSig = sig;
    }
    for (const m of alive) { const g = this.goals.get(m.num); if (g && (this.roles.get(m.num)?.role === "suppress" || this.roles.get(m.num)?.role === "hold") && d2(m.pos, g) < 0.8) out.holding.add(m.num); }

    // Avisos
    const talkers = alive.filter((m) => !MUTE.has(m.key));
    for (const m of members) {
      const was = this.wasAlive.get(m.num);
      if (was && !m.alive) { // baja: lo dice el compañero vivo más cercano
        let best: SquadMember | null = null; for (const o of talkers) if (!best || d2(o.pos, m.pos) < d2(best.pos, m.pos)) best = o;
        if (best) out.callouts.push({ situacion: "man_down", num: best.num });
        // La muerte de un élite hace repliegue: los suyos reaccionan (LISTA 28).
        const alert = eliteDownAlert(members.map((x) => ({ id: x.num, pos: x.pos, alive: x.alive, kind: x.key })), m.key, m.pos);
        if (alert) out.callouts.push(alert);
      }
      this.wasAlive.set(m.num, m.alive);
      if (!m.alive) continue;
      const prev = this.seeing.get(m.num) ?? false;
      if (m.sees && !prev && !MUTE.has(m.key) && now - (this.lastSpot.get(m.num) ?? -Infinity) > SPOT_GAP) { out.callouts.push({ situacion: "spot", num: m.num }); this.lastSpot.set(m.num, now); }
      this.seeing.set(m.num, m.sees);
      if (m.key === "cyberrifle" && out.holding.has(m.num) && m.sees && !this.suppressSaid.has(m.num)) { out.callouts.push({ situacion: "suppress", num: m.num }); this.suppressSaid.add(m.num); }
      if (!out.holding.has(m.num)) this.suppressSaid.delete(m.num);
    }
    this.peak = Math.max(this.peak, alive.length);
    if (alive.length === 1 && this.peak >= 3 && !this.lastSaid && !MUTE.has(alive[0].key)) { out.callouts.push({ situacion: "last", num: alive[0].num }); this.lastSaid = true; }
    if (alive.length === 0) { this.peak = 0; this.lastSaid = false; }

    // Granadas: cyelite, cibercapitan y comandante que ven al jugador quieto
    const friendlyNear = alive.some((m) => d2(m.pos, player) < 4);
    for (const m of alive) {
      if (!THROWERS.has(m.key) || !m.sees) continue;
      if (shouldThrowGrenade({ dist: d2(m.pos, player), playerStillFor: this.still, playerInCover: false, squadCooldown: this.squadCd, selfCooldown: this.selfCd.get(m.num) ?? 0, friendlyNearTarget: friendlyNear })) {
        out.grenades.push({ num: m.num, at: { x: player.x, z: player.z } });
        this.squadCd = GRENADE_SQUAD_COOLDOWN; this.selfCd.set(m.num, GRENADE_SELF_COOLDOWN);
        break; // (una por escuadra y paso)
      }
    }
    // Mini-torretas (E12): el cibercapitán despliega una al poco de entrar en combate y luego cada TURRET_COOLDOWN
    for (const m of alive) {
      if (!TURRET_CAPTAINS.has(m.key) || !m.sees) continue;
      const next = this.turretCd.get(m.num);
      if (next === undefined) { this.turretCd.set(m.num, now + TURRET_FIRST); continue; }
      if (now >= next) { out.turrets.push({ num: m.num, at: { x: m.pos.x, z: m.pos.z } }); this.turretCd.set(m.num, now + TURRET_COOLDOWN); }
    }
    out.callouts.sort((a, b) => (PRIORITY[a.situacion] ?? 3) - (PRIORITY[b.situacion] ?? 3));
    return out;
  }

  /** Olvida a los que ya no están (para que los mapas no crezcan sin fin). */
  prune(keep: Set<number>) {
    for (const m of [this.selfCd, this.seeing, this.lastSpot, this.wasAlive, this.turretCd] as Map<number, unknown>[]) for (const k of [...m.keys()]) if (!keep.has(k)) m.delete(k);
  }
}
