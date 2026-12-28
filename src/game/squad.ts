// Escuadra de humanoides (02/12, bloque 2): reparte roles con squadai, da a cada uno un destino (flanco o cobertura),
// decide granadas y avisos por radio. Lógica pura sobre una interfaz mínima (Waves la alimenta con sus Dummy).
import type { P2 } from "./enemyai";
import {
  assignRoles, assignTactics, baseTactic, CHARGERS, DOME_COOLDOWN, DOME_MAX_FRAC, DOME_SECONDS, eliteDownAlert,
  escortPoint, flankTarget, medicPost, pickDomeTarget, retreatPoint, roleTelegraph, shouldThrowGrenade, sniperMine,
  sniperRelocate, sniperPost, SNIPER_MINE_COOLDOWN, SNIPER_RELOAD_SHOTS, TAUNT_AFTER_SECONDS, TAUNT_RADIUS, wantsTurret,
  FLUSH_AFTER, FLUSH_UNTIL, GRENADE_REACT, grenadeReaction, HURT_RETREAT_SECONDS, MAX_SUPPRESSING, AVANCE_SUELTO, RELEVO, RELEVO_ENTRE, PEEK_HIDE, PEEK_OUT, peekPoints, pickCoverSpot, wantsHurtRetreat, wantsSuppress,
  GRENADE_SELF_COOLDOWN, GRENADE_SQUAD_COOLDOWN, RETREAT_SECONDS, type CoverBox, type CoverSpot, type Role, type Tactic, type TacticMember, type TacticOrder,
} from "./squadai";

/** `reach`: hasta dónde puede disparar desde una cobertura (0: cuerpo a cuerpo, nunca se cubre). `shots`: disparos hechos (francotirador). `y`: altura de los pies (plataforma/losa); sin ella, 0. */
export interface SquadMember { num: number; key: string; pos: P2; alive: boolean; sees: boolean; /** Lanza granadas aunque su tipo no lo haga (soldado de élite o campeón, grados.ts). */ granadas?: boolean; reach?: number; hurt?: number; shots?: number; y?: number }
/** Lo que la escuadra sabe del sitio. Todo es opcional: sin ello se comporta como en campo abierto. */
export interface SquadEnv {
  /** Granadas del jugador a punto de estallar (`age`: segundos a la vista). */ threats?: readonly { id: number; at: P2; r: number; age: number }[];
  /** ¿Se ve al jugador de pie en `p` desde `from`? */ los?(from: P2, p: P2): boolean;
  /** ¿Se puede correr en línea recta? */ open?(from: P2, to: P2): boolean;
}
export interface Callout { situacion: string; num: number }
export interface SquadOut {
  /** Destino de escuadra por miembro (null: persecución normal). */ goals: Map<number, P2 | null>;
  /** Miembros ya en su cobertura (se quedan y disparan desde ahí). */ holding: Set<number>;
  grenades: { num: number; at: P2 }[];
  /** Torretas que despliega el comandante (1 por comandante y combate) y mini-torretas que despliega el cibercapitán junto a él (E12). */
  turrets: { num: number; at: P2 }[];
  /** Cúpulas de escudo del sanitario sobre un aliado malherido (`target` = número de miembro). */
  domes: { num: number; target: number; at: P2; seconds: number; frac: number }[];
  /** Minas que deja el francotirador al acercarse el jugador (`y`: altura del suelo donde se planta; sin ella, 0). */ mines: { num: number; at: { x: number; z: number; y?: number } }[];
  /** Fuego de supresión: a qué punto dispara cada uno aunque no te vea. */ suppress: Map<number, P2>;
  /** Los que corren (granada a los pies o malheridos): no se paran a disparar. */ running: Set<number>; /** Quien tiene una cobertura asignada (se asoma y se esconde sin dejar el puesto). */ covered: Set<number>;
  /** Avisos de este paso, por prioridad (Waves los pasa a la radio, que filtra con su puerta). */ callouts: Callout[];
}

/** Tipos que no hablan por radio (jefes, glitch, lanzadores de esferas). */
export const MUTE = new Set(["warden", "boss", "glitch", "caster"]);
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
  /** Dónde vio la escuadra al jugador por última vez y desde cuándo no lo ve nadie (Infinity: nunca). */ private lastSeen: P2 | null = null; private lostT = Infinity; private lostSaid = true; private tauntSaid = true;
  private spots = new Map<number, CoverSpot>(); private peek = new Map<number, { t: number; out: boolean; at: P2 | null }>();
  /** Segundos en el puesto actual, y quién se está adelantando a campo abierto. */ private puestoT = new Map<number, number>(); private avance = new Map<number, { t: number; at: P2 }>(); private relevoCd = 0;
  private hurtT = new Map<number, number>(); private hurtDone = new Set<number>(); private hurtGoal = new Map<number, P2>(); private fleeing = new Map<string, P2>();

  /** Un paso. `covers` solo se pide al repartir roles (cada 0,5 s). */
  tick(dt: number, now: number, members: SquadMember[], player: P2, covers: () => CoverBox[], env: SquadEnv = {}): SquadOut {
    const out: SquadOut = { goals: this.goals, holding: new Set(), grenades: [], turrets: [], domes: [], mines: [], suppress: new Map(), running: new Set(), covered: new Set(), callouts: [] };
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

    // Memoria compartida: el último sitio donde alguien vio al jugador
    if (alive.some((m) => m.sees)) { this.lastSeen = { x: player.x, z: player.z }; this.lostT = 0; this.lostSaid = false; this.tauntSaid = false; } else this.lostT += dt;
    for (const [k, v] of this.hurtT) this.hurtT.set(k, v - dt);

    this.relevoCd -= dt;
    for (const [k, v] of this.avance) if ((v.t -= dt) <= 0) this.avance.delete(k);
    for (const m of alive) if (this.spots.has(m.num) && d2(m.pos, this.spots.get(m.num)!.at) < 2.6) this.puestoT.set(m.num, (this.puestoT.get(m.num) ?? 0) + dt); else this.puestoT.delete(m.num);

    // Roles y destinos (cada 0,5 s)
    this.roleT -= dt;
    if (this.roleT <= 0) {
      this.roleT = ROLE_EVERY;
      this.roles = assignRoles(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.alive, kind: m.key })), player);
      // (quien está asomándose sigue en su cobertura: ese paso de lado lo convertía en flanco y la abandonaba)
      for (const [k, r] of this.roles) if (r.role === "flank" && this.peek.has(k) && this.spots.has(k)) this.roles.set(k, { role: "suppress" });
      this.tactics = assignTactics(tm, player);
      const boxes = alive.length > 1 ? covers() : [], taken: P2[] = [];
      this.goals = new Map();
      for (const m of alive) {
        const r = this.roles.get(m.num);
        const t = this.tactics.get(m.num);
        let g: P2 | null = null;
        // (las coberturas de los demás están ocupadas: sin contarlas, se las quitaban unos a otros y no paraban quietos)
        const ocupadas = [...taken, ...alive.filter((o) => o !== m && this.spots.has(o.num)).map((o) => this.spots.get(o.num)!.at)];
        const flanco = r?.role === "flank" && !!r.side;
        if (r?.role !== "suppress" && r?.role !== "hold" && !flanco) { this.spots.delete(m.num); this.peek.delete(m.num); }
        if (flanco) {
          g = flankTarget(m.pos, player, r!.side!);
          // Rodea de cobertura en cobertura (24/12): si junto a su flanco hay una desde la que te ve al asomarse, va a esa y
          // pelea desde ahí. Si os habéis perdido de vista, abre el flanco a pecho descubierto hasta encontrarte.
          const prev = this.spots.get(m.num), sp = (m.reach ?? 0) > 0 && this.lostT < 1.5 ? prev ? pickCoverSpot(m.pos, player, boxes, ocupadas, 12, prev.box) : pickCoverSpot(g, player, boxes, ocupadas, 7) ?? pickCoverSpot(m.pos, player, boxes, ocupadas, 5) : null;
          if (sp && d2(sp.at, player) <= (m.reach ?? 0) && (!env.los || env.los(sp.at, player) || peekPoints(sp, player).some((q) => env.los!(q, player)))) { this.spots.set(m.num, sp); g = sp.at; taken.push(g); } else { this.spots.delete(m.num); this.peek.delete(m.num); }
        }
        else if ((r?.role === "suppress" || r?.role === "hold") && (m.reach ?? 0) > 0) {
          const sp = pickCoverSpot(m.pos, player, boxes, ocupadas, 12, this.spots.get(m.num)?.box); g = sp?.at ?? null;
          if (g && d2(g, player) > (m.reach ?? 0)) g = null; // (desde ahí no llegaría a disparar)
          if (sp && g) this.spots.set(m.num, sp); else { this.spots.delete(m.num); this.peek.delete(m.num); }
          if (g) taken.push(g);
        }
        // Relevo: lleva un rato en su puesto → a otra cobertura más cercana; sin ella, se adelanta un tramo
        const suelto = this.avance.get(m.num), sitio = this.spots.get(m.num), lejos = d2(m.pos, player);
        if (suelto) { g = suelto.at; this.spots.delete(m.num); this.peek.delete(m.num); }
        else if (sitio && (this.puestoT.get(m.num) ?? 0) > RELEVO && this.relevoCd <= 0 && alive.length > 1 && lejos > 8 && (this.hurtT.get(m.num) ?? 0) <= 0) {
          const k = Math.min(5, lejos * 0.35) / lejos, cerca = { x: m.pos.x + (player.x - m.pos.x) * k, z: m.pos.z + (player.z - m.pos.z) * k };
          const sp = pickCoverSpot(cerca, player, boxes.filter((b) => b !== sitio.box && !(b.min.x === sitio.box.min.x && b.min.z === sitio.box.min.z)), ocupadas, 6);
          this.relevoCd = RELEVO_ENTRE; this.puestoT.delete(m.num); this.peek.delete(m.num);
          if (sp && d2(sp.at, player) < lejos - 1) { this.spots.set(m.num, sp); g = sp.at; }
          else { this.spots.delete(m.num); g = cerca; this.avance.set(m.num, { t: AVANCE_SUELTO, at: cerca }); }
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
        out.mines.push({ num: m.num, at: { x: m.pos.x, z: m.pos.z, y: m.y } });
        this.mineCd.set(m.num, SNIPER_MINE_COOLDOWN);
        this.fleeT.set(m.num, 3);
        this.goals.set(m.num, retreatPoint(m.pos, player, 22));
        out.callouts.push({ situacion: "order_suppress", num: m.num });
      }
    }
    this.peekTick(dt, alive, player, env);
    this.hurtTick(alive, player, covers, out);
    this.threatTick(alive, tm, env, out);
    for (const m of alive) { if (out.running.has(m.num)) continue; const g = this.goals.get(m.num); if (g && (this.roles.get(m.num)?.role === "suppress" || this.roles.get(m.num)?.role === "hold" || this.spots.has(m.num)) && d2(m.pos, g) < (this.peek.has(m.num) ? 0.3 : 0.8)) out.holding.add(m.num); } // (asomándose hay que llegar de verdad: con 0,8 m se quedaba a medio camino, ni escondido ni fuera)

    // Supresión: mientras nadie te ve, uno o dos fijan el último sitio donde estabas y los demás se mueven
    if (this.lastSeen && this.lostT > 0) {
      const at = this.lastSeen, can = alive.filter((m) => !out.running.has(m.num) && this.roles.get(m.num)?.role !== "flank" && wantsSuppress(m.key, m.sees, this.lostT, d2(m.pos, at), m.reach ?? 0)).sort((a, b) => d2(a.pos, at) - d2(b.pos, at));
      for (const m of can.slice(0, MAX_SUPPRESSING)) { out.suppress.set(m.num, at); if (!this.suppressSaid.has(m.num)) { out.callouts.push({ situacion: "suppress", num: m.num }); this.suppressSaid.add(m.num); } }
      if (!this.lostSaid && this.lostT > 1) { this.lostSaid = true; const t = alive.find((m) => !MUTE.has(m.key) && !out.suppress.has(m.num)); if (t) out.callouts.push({ situacion: "lost", num: t.num }); }
      // Lleva rato escondido: el más cercano con voz se burla para que salga (una vez por escondite)
      if (!this.tauntSaid && this.lostT > TAUNT_AFTER_SECONDS) { const t = alive.filter((m) => !MUTE.has(m.key) && !out.suppress.has(m.num) && d2(m.pos, at) <= TAUNT_RADIUS).sort((x, y) => d2(x.pos, at) - d2(y.pos, at))[0]; if (t) { out.callouts.push({ situacion: "taunt", num: t.num }); this.tauntSaid = true; } }
    }

    // Avisos
    const talkers = alive.filter((m) => !MUTE.has(m.key));
    for (const m of members) {
      const was = this.wasAlive.get(m.num);
      if (was && !m.alive) { // baja: lo dice el compañero vivo más cercano
        let best: SquadMember | null = null; for (const o of talkers) if (!best || d2(o.pos, m.pos) < d2(best.pos, m.pos)) best = o;
        if (best) out.callouts.push({ situacion: "man_down", num: best.num });
        // La muerte de un élite hace repliegue: los suyos reaccionan (LISTA 28).
        const alert = eliteDownAlert(members.map((x) => ({ id: x.num, pos: x.pos, alive: x.alive, kind: x.key })), m.key, m.pos);
        if (alert) { const sp = members.find((x) => x.num === alert.num); if (sp && !MUTE.has(sp.key)) out.callouts.push(alert); this.retreatT = RETREAT_SECONDS; }
      }
      this.wasAlive.set(m.num, m.alive);
      if (!m.alive) continue;
      const prev = this.seeing.get(m.num) ?? false;
      if (m.sees && !prev && !MUTE.has(m.key) && now - (this.lastSpot.get(m.num) ?? -Infinity) > SPOT_GAP) { out.callouts.push({ situacion: "spot", num: m.num }); this.lastSpot.set(m.num, now); }
      this.seeing.set(m.num, m.sees);
      if ((m.key === "cyberrifle" || m.key === "gunner") && out.holding.has(m.num) && m.sees && !this.suppressSaid.has(m.num)) { out.callouts.push({ situacion: "suppress", num: m.num }); this.suppressSaid.add(m.num); }
      if (!out.holding.has(m.num) && !out.suppress.has(m.num)) this.suppressSaid.delete(m.num);
    }
    this.peak = Math.max(this.peak, alive.length);
    if (alive.length === 1 && this.peak >= 3 && !this.lastSaid && !MUTE.has(alive[0].key)) { out.callouts.push({ situacion: "last", num: alive[0].num }); this.lastSaid = true; }
    if (alive.length === 0) { this.peak = 0; this.lastSaid = false; }

    // Granadas: cyelite, cibercapitan y comandante que ven al jugador quieto
    const friendlyNear = alive.some((m) => d2(m.pos, player) < 4);
    for (const m of alive) {
      if (!(THROWERS.has(m.key) || m.granadas) || out.running.has(m.num)) continue;
      if (!m.sees) { // (escondido y quieto: una granada al último sitio donde te vieron, no a donde estés ahora)
        const at = this.lastSeen; if (!at || this.lostT < FLUSH_AFTER || this.lostT > FLUSH_UNTIL) continue;
        if (!shouldThrowGrenade({ dist: d2(m.pos, at), playerStillFor: 0, playerInCover: true, squadCooldown: this.squadCd, selfCooldown: this.selfCd.get(m.num) ?? 0, friendlyNearTarget: alive.some((o) => d2(o.pos, at) < 4) })) continue;
        out.grenades.push({ num: m.num, at: { ...at } }); this.squadCd = GRENADE_SQUAD_COOLDOWN; this.selfCd.set(m.num, GRENADE_SELF_COOLDOWN);
        break;
      }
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
    for (const n of this.spots.keys()) out.covered.add(n);
    out.callouts.sort((a, b) => (PRIORITY[a.situacion] ?? 3) - (PRIORITY[b.situacion] ?? 3));
    return out;
  }

  /** Cobertura alta: quien está detrás y no ve al jugador se asoma por el canto desde el que sí, dispara y vuelve. */
  private peekTick(dt: number, alive: SquadMember[], player: P2, env: SquadEnv) {
    if (!env.los) return;
    for (const m of alive) {
      const sp = this.spots.get(m.num), g = this.goals.get(m.num);
      if (!sp || !g || (m.reach ?? 0) <= 0 || !m.alive) { this.peek.delete(m.num); continue; }
      let p = this.peek.get(m.num);
      if (!p) { if (m.sees || d2(m.pos, sp.at) > 0.8) continue; p = { t: PEEK_HIDE * 0.5, out: false, at: null }; this.peek.set(m.num, p); }
      p.t -= dt;
      if (p.t <= 0) {
        p.out = !p.out; p.t = p.out ? PEEK_OUT : PEEK_HIDE; p.at = null;
        if (p.out) { const ok = peekPoints(sp, player).filter((q) => env.los!(q, player) && (env.open?.(m.pos, q) ?? true)).sort((a, b) => d2(a, m.pos) - d2(b, m.pos)); if (ok[0]) p.at = ok[0]; else p.out = false; }
      }
      this.goals.set(m.num, p.out && p.at ? p.at : sp.at);
    }
  }
  /** Malherido y con compañeros: se retira a una cobertura lejos del jugador (o junto al sanitario) y luego vuelve. */
  private hurtTick(alive: SquadMember[], player: P2, covers: () => CoverBox[], out: SquadOut) {
    for (const m of alive) {
      if (wantsHurtRetreat(m.key, m.hurt ?? 0, alive.length - 1, this.hurtDone.has(m.num))) {
        this.hurtDone.add(m.num); this.hurtT.set(m.num, HURT_RETREAT_SECONDS);
        const med = alive.find((o) => o.key === "medic" && d2(o.pos, m.pos) < 14), far = d2(m.pos, player);
        const boxes = covers().filter((b) => Math.hypot((b.min.x + b.max.x) / 2 - player.x, (b.min.z + b.max.z) / 2 - player.z) > Math.max(8, far - 1));
        this.hurtGoal.set(m.num, med ? retreatPoint(med.pos, player, d2(med.pos, player) + 1.2) : pickCoverSpot(m.pos, player, boxes, [...this.hurtGoal.values()], 14)?.at ?? retreatPoint(m.pos, player, Math.max(far, 12) + 4));
        if (!MUTE.has(m.key)) out.callouts.push({ situacion: "order_retreat", num: m.num });
      }
      if ((this.hurtT.get(m.num) ?? 0) > 0) { const g = this.hurtGoal.get(m.num)!; this.goals.set(m.num, g); this.peek.delete(m.num); if (d2(m.pos, g) > 0.8) out.running.add(m.num); }
      else if (this.hurtGoal.delete(m.num)) this.hurtT.delete(m.num);
    }
  }
  /** Granada del jugador a los pies: tras un instante, los que están en su radio salen corriendo por el lado despejado. */
  private threatTick(alive: SquadMember[], tm: TacticMember[], env: SquadEnv, out: SquadOut) {
    const th = env.threats ?? []; if (!th.length) { this.fleeing.clear(); return; }
    for (const g of th) {
      if (g.age < GRENADE_REACT) continue;
      for (const e of grenadeReaction(tm, g.at, g.r)) {
        const m = alive.find((x) => x.num === e.id); if (!m || m.key === "guardian" || m.key === "warden" || m.key === "boss") continue; // (el escudo aguanta; los jefes no huyen)
        const id = `${g.id}:${m.num}`; let to = this.fleeing.get(id);
        if (!to) {
          const a0 = Math.atan2(e.flee.z - g.at.z, e.flee.x - g.at.x), R = g.r + 1.5;
          for (const da of [0, 0.7, -0.7, 1.4, -1.4]) { const q = { x: g.at.x + Math.cos(a0 + da) * R, z: g.at.z + Math.sin(a0 + da) * R }; if (env.open?.(m.pos, q) ?? true) { to = q; break; } }
          this.fleeing.set(id, to ??= e.flee);
        }
        this.goals.set(m.num, to); this.peek.delete(m.num); out.running.add(m.num);
      }
    }
  }

  /** Sin humanoides vivos (fin de combate): se reinician los despliegues de un solo uso y la retirada. */
  resetCombat() {
    this.turretDone.clear(); this.sniperReloc.clear(); this.relocDone.clear(); this.mineCd.clear(); this.fleeT.clear();
    this.turretCd.clear(); // (E12: en un combate nuevo el cibercapitán vuelve a esperar sus 6 s para la primera mini-torreta)
    this.retreatT = 0; this.lastSeen = null; this.lostT = Infinity; this.lostSaid = true; this.tauntSaid = true;
    this.puestoT.clear(); this.avance.clear(); this.relevoCd = 0; this.spots.clear(); this.peek.clear(); this.hurtT.clear(); this.hurtDone.clear(); this.hurtGoal.clear(); this.fleeing.clear();
  }

  /** Olvida a los que ya no están (para que los mapas no crezcan sin fin). */
  prune(keep: Set<number>) {
    const maps: { keys(): IterableIterator<number>; delete(k: number): boolean }[] = [this.selfCd, this.seeing, this.lastSpot, this.wasAlive, this.turretDone, this.turretCd, this.domeCd, this.mineCd, this.fleeT, this.relocDone, this.snipeSide, this.chargeSaid, this.sniperReloc, this.puestoT, this.avance, this.spots, this.peek, this.hurtT, this.hurtDone, this.hurtGoal];
    for (const m of maps) for (const k of [...m.keys()]) if (!keep.has(k)) m.delete(k);
  }
}
