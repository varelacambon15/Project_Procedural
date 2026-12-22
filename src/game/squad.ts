// Escuadra de humanoides (02/12, bloque 2): reparte roles con squadai, da a cada uno un destino (flanco o cobertura),
// decide granadas y avisos por radio. Lógica pura sobre una interfaz mínima (Waves la alimenta con sus Dummy).
import type { P2 } from "./enemyai";
import {
  assignRoles, assignTactics, baseTactic, CHARGERS, DOME_COOLDOWN, DOME_MAX_FRAC, DOME_SECONDS, eliteDownAlert,
  escortPoint, flankTarget, medicPost, pickCover, pickDomeTarget, retreatPoint, roleTelegraph, shouldThrowGrenade, sniperMine,
  sniperRelocate, sniperPost, SNIPER_MINE_COOLDOWN, SNIPER_RELOAD_SHOTS, wantsTurret,
  GRENADE_SELF_COOLDOWN, GRENADE_SQUAD_COOLDOWN, RETREAT_SECONDS, type Role, type Tactic, type TacticMember, type TacticOrder,
} from "./squadai";

/** `reach`: hasta dónde puede disparar desde una cobertura (0: cuerpo a cuerpo, nunca se cubre). `shots`: disparos hechos (francotirador). */
export interface SquadMember { num: number; key: string; pos: P2; alive: boolean; sees: boolean; reach?: number; hurt?: number; shots?: number }
export interface Callout { situacion: string; num: number }
export interface SquadOut {
  /** Destino de escuadra por miembro (null: persecución normal). */ goals: Map<number, P2 | null>;
  /** Miembros ya en su cobertura (se quedan y disparan desde ahí). */ holding: Set<number>;
  grenades: { num: number; at: P2 }[];
  /** Torretas que despliega el comandante (1 por comandante y combate) y mini-torretas que despliega el cibercapitán junto a él (E12). */
  turrets: { num: number; at: P2 }[];
  /** Cúpulas de escudo del sanitario sobre un aliado malherido (`target` = número de miembro). */
  domes: { num: number; target: number; at: P2; seconds: number; frac: number }[];
  /** Minas que deja el francotirador al acercarse el jugador. */ mines: { num: number; at: P2 }[];
  /** Avisos de este paso, por prioridad (Waves los pasa a la radio, que filtra con su puerta). */ callouts: Callout[];
}

/** Tipos que no hablan por radio (jefes, glitch, lanzadores de esferas). */
const MUTE = new Set(["warden", "boss", "glitch", "caster"]);
/** Tipos que lanzan granada. */
const THROWERS = new Set(["gunner", "cyberelite", "cybercaptain", "commander"]); // (E12: granadas del ciberélite y el cibercapitán; el gunner conserva la suya)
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
  private turretDone = new Set<number>(); private domeCd = new Map<number, number>();
  private sniperReloc = new Map<number, { goal: P2; atShots: number }>(); private relocDone = new Map<number, number>();
  private snipeSide = new Map<number, 1 | -1>(); private mineCd = new Map<number, number>(); private fleeT = new Map<number, number>();
  private retreatT = 0; private chargeSaid = new Set<number>();
  private seeing = new Map<number, boolean>(); private lastSpot = new Map<number, number>();
  private wasAlive = new Map<number, boolean>();
  private peak = 0; private lastSaid = false;
  private suppressSaid = new Set<number>();
  private orderSig = "";

  /** Un paso. `covers` solo se pide al repartir roles (cada 0,5 s). */
  tick(dt: number, now: number, members: SquadMember[], player: P2, covers: () => { min: P2; max: P2 }[]): SquadOut {
    const out: SquadOut = { goals: this.goals, holding: new Set(), grenades: [], turrets: [], domes: [], mines: [], callouts: [] };
    const alive = members.filter((m) => m.alive);
    const tm: TacticMember[] = members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key, hurt: m.hurt }));
    if (!alive.length) this.resetCombat();
    // Jugador quieto: se mide desde un punto de referencia que se renueva al moverse más de 0,6 m
    if (!this.ref || d2(this.ref, player) > STILL_MOVE) { this.ref = { x: player.x, z: player.z }; this.still = 0; } else this.still += dt;
    this.squadCd -= dt; for (const [k, v] of this.selfCd) this.selfCd.set(k, v - dt);
    for (const [k, v] of this.domeCd) this.domeCd.set(k, v - dt);
    for (const [k, v] of this.mineCd) this.mineCd.set(k, v - dt);
    for (const [k, v] of this.fleeT) this.fleeT.set(k, v - dt);
    if (this.retreatT > 0) this.retreatT = Math.max(0, this.retreatT - dt);

    // Roles y destinos (cada 0,5 s)
    this.roleT -= dt;
    if (this.roleT <= 0) {
      this.roleT = ROLE_EVERY;
      this.roles = assignRoles(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key })), player);
      this.tactics = assignTactics(tm, player);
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
          // Cambia de puesto tras `SNIPER_RELOAD_SHOTS` disparos (fase 3): alterna de lado a ~22 m.
          const shots = m.shots ?? 0;
          let rel = this.sniperReloc.get(m.num);
          const done = this.relocDone.get(m.num) ?? 0;
          if (shots < done) this.relocDone.delete(m.num);
          if (rel && (d2(m.pos, rel.goal) < 1.5 || shots < rel.atShots)) { this.relocDone.set(m.num, rel.atShots); this.sniperReloc.delete(m.num); rel = undefined; }
          if (!rel && sniperRelocate(shots).move && shots >= (this.relocDone.get(m.num) ?? 0) + SNIPER_RELOAD_SHOTS) {
            const prev = this.snipeSide.get(m.num) ?? -1;
            const side: 1 | -1 = prev === 1 ? -1 : 1; this.snipeSide.set(m.num, side);
            rel = { goal: sniperPost(m.pos, player, side), atShots: shots }; this.sniperReloc.set(m.num, rel);
          }
          if (rel) g = rel.goal;
          else if (d2(m.pos, player) < 18) {
            // Busca línea larga: si está cerca, retrocede a ~22 m del jugador por su mismo radial.
            const dx = m.pos.x - player.x, dz = m.pos.z - player.z, l = Math.hypot(dx, dz) || 1;
            g = { x: player.x + (dx / l) * 22, z: player.z + (dz / l) * 22 };
          } else g = null;
        } else if (t?.tactic === "heal") {
          // Va a por el herido; si ya está encima, se queda curando; sin heridos, detrás de los suyos.
          if (t.target) g = d2(m.pos, t.target) > 2.5 ? { ...t.target } : null;
          else g = medicPost(tm, m.num, player);
        } else if (t?.tactic === "shield") {
          // Escolta y tapa al soldado más cercano (fase 3); sin compañía, avanza de frente.
          g = escortPoint(tm, m.num, player);
        } else if (CHARGERS.test(m.key) && m.sees) {
          // large/sturdy: carga en línea recta cuando tiene al jugador a tiro.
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
    // Fase 2/3: destinos que pueden cambiar en cualquier paso (no solo cada 0,5 s)
    for (const m of alive) {
      if (this.retreatT > 0) this.goals.set(m.num, retreatPoint(m.pos, player));
      if ((this.fleeT.get(m.num) ?? 0) > 0) this.goals.set(m.num, retreatPoint(m.pos, player, 22));
      if (CHARGERS.test(m.key) && m.sees) {
        if (!this.chargeSaid.has(m.num)) {
          if (!out.callouts.some((c) => c.num === m.num && c.situacion === "charge")) out.callouts.push({ situacion: "charge", num: m.num });
          this.chargeSaid.add(m.num);
        }
      } else if (CHARGERS.test(m.key)) this.chargeSaid.delete(m.num);
    }
    // Comandante: una torreta por combate (en cuanto ve al jugador), a su lado. (E12: el cibercapitán también entra en
    // TURRETERS, pero sus mini-torretas llevan su propio ritmo, más abajo: primera a los 6 s y luego cada 30 s.)
    for (const m of alive) {
      if (TURRET_CAPTAINS.has(m.key) || !wantsTurret(m.key, this.turretDone.has(m.num) ? 1 : 0) || !m.sees) continue;
      const dx = player.x - m.pos.x, dz = player.z - m.pos.z, l = Math.hypot(dx, dz) || 1;
      out.turrets.push({ num: m.num, at: { x: m.pos.x - (dz / l) * 1.2, z: m.pos.z + (dx / l) * 1.2 } });
      this.turretDone.add(m.num);
      if (!MUTE.has(m.key)) out.callouts.push({ situacion: "order_suppress", num: m.num });
    }
    // Sanitario: cúpula sobre el aliado malherido más cercano; francotirador: mina y huida si el jugador se acerca.
    for (const m of alive) {
      if (baseTactic(m.key) === "heal" && (this.domeCd.get(m.num) ?? 0) <= 0) {
        const t = pickDomeTarget(tm, m.num);
        if (t) {
          out.domes.push({ num: m.num, target: t.id, at: { ...t.pos }, seconds: DOME_SECONDS, frac: DOME_MAX_FRAC });
          this.domeCd.set(m.num, DOME_COOLDOWN);
          if (!MUTE.has(m.key)) out.callouts.push({ situacion: "healing", num: m.num });
        }
      }
      if (m.key === "sniper" && m.sees && sniperMine(d2(m.pos, player), this.mineCd.get(m.num) ?? 0)) {
        out.mines.push({ num: m.num, at: { x: m.pos.x, z: m.pos.z } });
        this.mineCd.set(m.num, SNIPER_MINE_COOLDOWN);
        this.fleeT.set(m.num, 3);
        this.goals.set(m.num, retreatPoint(m.pos, player, 22));
        out.callouts.push({ situacion: "order_suppress", num: m.num });
      }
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
        if (alert) { out.callouts.push(alert); this.retreatT = RETREAT_SECONDS; }
      }
      this.wasAlive.set(m.num, m.alive);
      if (!m.alive) continue;
      const prev = this.seeing.get(m.num) ?? false;
      if (m.sees && !prev && !MUTE.has(m.key) && now - (this.lastSpot.get(m.num) ?? -Infinity) > SPOT_GAP) { out.callouts.push({ situacion: "spot", num: m.num }); this.lastSpot.set(m.num, now); }
      this.seeing.set(m.num, m.sees);
      if ((m.key === "cyberrifle" || m.key === "gunner") && out.holding.has(m.num) && m.sees && !this.suppressSaid.has(m.num)) { out.callouts.push({ situacion: "suppress", num: m.num }); this.suppressSaid.add(m.num); }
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

  /** Sin humanoides vivos (fin de combate): se reinician los despliegues de un solo uso y la retirada. */
  resetCombat() {
    this.turretDone.clear(); this.sniperReloc.clear(); this.relocDone.clear(); this.mineCd.clear(); this.fleeT.clear();
    this.turretCd.clear(); // (E12: en un combate nuevo el cibercapitán vuelve a esperar sus 6 s para la primera mini-torreta)
    this.retreatT = 0;
  }

  /** Olvida a los que ya no están (para que los mapas no crezcan sin fin). */
  prune(keep: Set<number>) {
    const maps: { keys(): IterableIterator<number>; delete(k: number): boolean }[] = [this.selfCd, this.seeing, this.lastSpot, this.wasAlive, this.turretDone, this.turretCd, this.domeCd, this.mineCd, this.fleeT, this.relocDone, this.snipeSide, this.chargeSaid, this.sniperReloc];
    for (const m of maps) for (const k of [...m.keys()]) if (!keep.has(k)) m.delete(k);
  }
}
