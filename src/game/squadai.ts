// Coordinación pura de escuadras humanoides: no depende de la escena ni del DOM.
import { flankPoint, type P2 } from "./enemyai";

export type Role = "advance" | "flank" | "suppress" | "hold";
type Member = { id: number; pos: P2; alive: boolean; kind: string };
type Assignment = { role: Role; side?: 1 | -1 };

const dist = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Papel de combate visible por tipo (LISTA 28). El asalto presiona, el francotirador busca línea larga y se muda
 * tras `SNIPER_RELOAD_SHOTS`, el escudo avanza de frente cubriendo, el médico va al herido, el artillero (caster)
 * se posiciona y avisa al suelo y el gunner/demás apoyan desde cobertura.
 */
export type Tactic = "press" | "flank" | "cover" | "snipe" | "shield" | "heal" | "support";
/** Como mucho dos enemigos presionando a la vez (asalto o escudo avanzando); el resto flanquea o cubre. */
export const MAX_PRESSING = 2;
/** Disparos que aguanta un francotirador en un puesto antes de cambiarse de sitio. */
export const SNIPER_RELOAD_SHOTS = 2;
/** Radio en el que un enemigo reacciona a una granada cercana (se aparta del punto de caída). */
export const GRENADE_ALERT_RADIUS = 4.5;
/** Radio en el que la muerte de un élite se convierte en aviso y repliegue para los suyos. */
export const ELITE_DOWN_ALERT_RADIUS = 14;
/** Margen de lectura antes de un ataque: pose + sonido llegan al menos medio segundo antes. */
export const TELEGRAPH_SECONDS = 0.5;
/** Tipos que presionan si les toca (los especialistas nunca consumen plaza de presión salvo el escudo). E12 sustituye a
 *  los maniquíes por la plantilla cibersoldado (que ya solo salen en el campo de tiro); se conservan los dos grupos. */
const ASSAULT = /^(small|basic|large|sturdy|elite|cyberpistol|cybershotgun|cybergrenadier|cyberelite|cyberblade|cybershock|cyberbreacher|cyberaxe|cybertwin|cyberhammer)$/;
const ELITE = /^(elite|cyberelite|cybercaptain|commander|boss|warden)$/

export interface TacticOrder { tactic: Tactic; pressing: boolean; side?: 1 | -1; target?: P2 }
export interface TacticMember { id: number; pos: P2; alive: boolean; kind: string; hurt?: number }

/** Papel base que pide cada tipo (antes de repartir plazas de presión y flancos). */
export function baseTactic(kind: string): Tactic {
  if (kind === "sniper") return "snipe";
  if (kind === "medic") return "heal";
  if (kind === "guardian") return "shield";
  if (kind === "gunner" || kind === "caster" || kind === "cyberrifle" || kind === "cybermarker" || kind === "cybersuppress") return "support";
  if (ASSAULT.test(kind)) return "press";
  return "cover";
}

/**
 * Reparte papeles con un tope de `MAX_PRESSING` enemigos presionando. Los especialistas (francotirador, médico,
 * artillero) conservan su papel; los de asalto que no caben flanquean por lados opuestos y el resto cubre.
 */
export function assignTactics(members: readonly TacticMember[], player: P2): Map<number, TacticOrder> {
  const out = new Map<number, TacticOrder>();
  const alive = members.filter((m) => m.alive);
  if (!alive.length) return out;

  const pressCapable = alive.filter((m) => { const b = baseTactic(m.kind); return b === "press" || b === "shield"; })
    .sort((a, b) => {
      // El escudo tiene prioridad para avanzar de frente; el asalto que no cabe flanquea.
      const sa = baseTactic(a.kind) === "shield" ? 0 : 1, sb = baseTactic(b.kind) === "shield" ? 0 : 1;
      return sa - sb || dist(a.pos, player) - dist(b.pos, player);
    });
  const pressing = new Set(pressCapable.slice(0, MAX_PRESSING).map((m) => m.id));

  // Lados de flanco: se reparten según el costado real respecto a la línea al jugador (determinista por orden).
  const flanks = new Map<number, 1 | -1>();
  const flankers = alive.filter((m) => !pressing.has(m.id) && (baseTactic(m.kind) === "press" || baseTactic(m.kind) === "cover"));
  flankers.slice(0, 2).forEach((m, i) => {
    if (i === 0) {
      const dx = player.x - m.pos.x, dz = player.z - m.pos.z;
      const lateral = -dz * (m.pos.x - player.x) + dx * (m.pos.z - player.z);
      flanks.set(m.id, lateral >= 0 ? 1 : -1);
    } else {
      flanks.set(m.id, (flanks.get(flankers[0].id) ?? 1) === 1 ? -1 : 1);
    }
  });

  const wounded = alive.filter((m) => (m.hurt ?? 0) > 0.02).sort((a, b) => (b.hurt ?? 0) - (a.hurt ?? 0));

  for (const m of alive) {
    const base = baseTactic(m.kind);
    if (base === "snipe") { out.set(m.id, { tactic: "snipe", pressing: false }); continue; }
    if (base === "heal") { const t = wounded.find((w) => w.id !== m.id); out.set(m.id, { tactic: "heal", pressing: false, target: t ? { ...t.pos } : undefined }); continue; }
    if (base === "support") { out.set(m.id, { tactic: "support", pressing: false }); continue; }
    if (base === "shield") {
      if (pressing.has(m.id)) out.set(m.id, { tactic: "shield", pressing: true });
      else out.set(m.id, { tactic: "cover", pressing: false });
      continue;
    }
    if (pressing.has(m.id)) { out.set(m.id, { tactic: "press", pressing: true }); continue; }
    if (flanks.has(m.id)) { out.set(m.id, { tactic: "flank", pressing: false, side: flanks.get(m.id) }); continue; }
    out.set(m.id, { tactic: "cover", pressing: false });
  }
  return out;
}

/** Cuántos miembros están presionando (para verificar el tope en tests y depuración). */
export function pressingCount(orders: ReadonlyMap<number, TacticOrder>): number {
  let n = 0; for (const o of orders.values()) if (o.pressing) n++;
  return n;
}

/** El francotirador cambia de puesto tras `SNIPER_RELOAD_SHOTS` disparos (0..1 = avance del cambio, para la pose). */
export function sniperRelocate(shots: number): { move: boolean; k: number } {
  if (shots < SNIPER_RELOAD_SHOTS) return { move: false, k: 0 };
  return { move: true, k: Math.min(1, (shots - SNIPER_RELOAD_SHOTS + 1) / SNIPER_RELOAD_SHOTS) };
}

/**
 * Reacción a una granada: los vivos dentro del radio se apartan del punto de caída (dirección radial, distancia
 * suficiente para salir del área) para que un lanzamiento no los deje quietos.
 */
export function grenadeReaction(members: readonly TacticMember[], at: P2, radius = GRENADE_ALERT_RADIUS): { id: number; flee: P2 }[] {
  const out: { id: number; flee: P2 }[] = [];
  for (const m of members) {
    if (!m.alive) continue;
    const dx = m.pos.x - at.x, dz = m.pos.z - at.z, d = Math.hypot(dx, dz);
    if (d > radius) continue;
    const nx = d < 1e-3 ? 1 : dx / d, nz = d < 1e-3 ? 0 : dz / d;
    out.push({ id: m.id, flee: { x: at.x + nx * (radius + 1), z: at.z + nz * (radius + 1) } });
  }
  return out;
}

/** Tipos que despliegan torreta (comandante y, con E12, el cibercapitán). */
export const TURRETERS = /^(commander|cybercaptain)$/;
/** Torretas que despliega cada comandante por combate (fase 2: 1 por combate). */
export const MAX_TURRETS_PER_COMBAT = 1;
/** ¿Le toca desplegar torreta al tipo `kind` con `deployed` ya puestas en este combate? */
export function wantsTurret(kind: string, deployed: number): boolean {
  return TURRETERS.test(kind) && deployed < MAX_TURRETS_PER_COMBAT;
}

/** Cúpula del sanitario (fase 2): umbral de herida del aliado, alcance, duración, enfriamiento y fracción de vida. */
export const DOME_HURT = 0.5, DOME_REACH = 11, DOME_SECONDS = 6, DOME_COOLDOWN = 14, DOME_MAX_FRAC = 0.45;
/** Aliado vivo (no el propio médico) más herido por encima de `minHurt` y a menos de `reach`; null si no hay. */
export function pickDomeTarget(members: readonly TacticMember[], selfId: number, minHurt = DOME_HURT, reach = DOME_REACH): TacticMember | null {
  const self = members.find((x) => x.id === selfId);
  if (!self) return null;
  let best: TacticMember | null = null;
  for (const m of members) {
    if (!m.alive || m.id === selfId || (m.hurt ?? 0) < minHurt) continue;
    if (dist(m.pos, self.pos) > reach) continue;
    if (!best || (m.hurt ?? 0) > (best.hurt ?? 0) || ((m.hurt ?? 0) === (best.hurt ?? 0) && m.id < best.id)) best = m;
  }
  return best;
}
/** Reparte daño entre cúpula y vida: la cúpula absorbe primero lo que le queda. */
export function domeAbsorb(dmg: number, shield: number): { health: number; shield: number } {
  const s = Math.max(0, shield), d = Math.max(0, dmg), a = Math.min(d, s);
  return { health: d - a, shield: s - a };
}

/** Retirada tras la caída de un élite: cuánto dura y a qué distancia del jugador se repliega. */
export const RETREAT_SECONDS = 4, RETREAT_DIST = 18;
/** Punto alejándose del jugador por el mismo radial del soldado, a `dist` m del jugador. */
export function retreatPoint(self: P2, player: P2, dist = RETREAT_DIST): P2 {
  const dx = self.x - player.x, dz = self.z - player.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return { x: player.x, z: player.z + dist };
  return { x: player.x + (dx / d) * dist, z: player.z + (dz / d) * dist };
}
/** Puesto de tiro del francotirador: a `dist` m del jugador, abierto `side` (±1) unos 0,6 rad respecto a su radial. */
export function sniperPost(self: P2, player: P2, side: 1 | -1, dist = 22): P2 {
  const dx = self.x - player.x, dz = self.z - player.z;
  const a = (Math.hypot(dx, dz) < 1e-3 ? side * Math.PI * 0.5 : Math.atan2(dz, dx)) + side * 0.6;
  return { x: player.x + Math.cos(a) * dist, z: player.z + Math.sin(a) * dist };
}
/** Mina del francotirador cuando el jugador se acerca (fase 3): radio de disparo y enfriamiento. */
export const SNIPER_MINE_RADIUS = 9, SNIPER_MINE_COOLDOWN = 12;
export function sniperMine(playerDist: number, cooldown: number): boolean {
  return playerDist <= SNIPER_MINE_RADIUS && cooldown <= 0;
}
/** Punto detrás de los suyos para el médico cuando no hay heridos: 3 m por detrás del centro de la escuadra respecto al jugador. */
export function medicPost(members: readonly TacticMember[], selfId: number, player: P2, back = 3): P2 | null {
  let sx = 0, sz = 0, n = 0;
  for (const m of members) {
    if (!m.alive || m.id === selfId) continue;
    sx += m.pos.x; sz += m.pos.z; n++;
  }
  if (!n) return null;
  const cx = sx / n, cz = sz / n, dx = cx - player.x, dz = cz - player.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return { x: cx, z: cz + back };
  return { x: cx + (dx / d) * back, z: cz + (dz / d) * back };
}
/** Punto de escolta del guardián: 1,2 m entre el aliado vivo más cercano y el jugador (lo tapa con el escudo). */
export function escortPoint(members: readonly TacticMember[], selfId: number, player: P2, gap = 1.2): P2 | null {
  const self = members.find((x) => x.id === selfId);
  if (!self) return null;
  let ally: TacticMember | null = null;
  for (const m of members) {
    if (!m.alive || m.id === selfId) continue;
    if (!ally || dist(m.pos, self.pos) < dist(ally.pos, self.pos) || (dist(m.pos, self.pos) === dist(ally.pos, self.pos) && m.id < ally.id)) ally = m;
  }
  if (!ally) return null;
  const dx = player.x - ally.pos.x, dz = player.z - ally.pos.z, d = Math.hypot(dx, dz);
  if (d < 1e-3) return { ...ally.pos };
  const k = Math.min(gap, d * 0.5);
  return { x: ally.pos.x + (dx / d) * k, z: ally.pos.z + (dz / d) * k };
}
/** Punto para rodear al jugador por detrás (`small`): radio `radius` a su alrededor, abierto `side` (±1) hacia un costado. */
export function surroundPoint(self: P2, player: P2, side: 1 | -1 = 1, radius = 1.25): P2 {
  const dx = player.x - self.x, dz = player.z - self.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return { x: player.x + side * radius, z: player.z };
  const ux = dx / d, uz = dz / d, px = -uz * side, pz = ux * side;
  return { x: player.x + ux * radius * 0.3 + px * radius * 0.95, z: player.z + uz * radius * 0.3 + pz * radius * 0.95 };
}
/** Tipos que cargan en línea recta al tener al jugador a tiro (fase 3). (E12: large y sturdy pasan a ser el CQC y el cibergranadero.) */
export const CHARGERS = /^(large|sturdy|cybershotgun|cybergrenadier|cyberblade|cybershock|cyberbreacher|cyberaxe|cybertwin|cyberhammer)$/;
/** El élite esquiva de lado cuando el jugador le apunta y no tiene el enfriamiento activo. (E12: el élite pasa a ser el cibersoldado de élite.) */
export function wantsDodge(kind: string, aimed: boolean, cooldown: number): boolean {
  return (kind === "elite" || kind === "cyberelite") && aimed && cooldown <= 0;
}

/** Aviso al morir un élite: el compañero vivo más cercano ordena replegarse. `null` si no era élite o no hay quién hable. */
export function eliteDownAlert(members: readonly TacticMember[], deadKind: string, at: P2, radius = ELITE_DOWN_ALERT_RADIUS): { situacion: string; num: number } | null {
  if (!ELITE.test(deadKind)) return null;
  let best: TacticMember | null = null;
  for (const m of members) {
    if (!m.alive) continue;
    if (dist(m.pos, at) > radius) continue;
    if (!best || dist(m.pos, at) < dist(best.pos, at)) best = m;
  }
  return best ? { situacion: "order_retreat", num: best.id } : null;
}

/**
 * Confirmación de baja del objetivo («kill», radio.ts:7): el hablante vivo más cercano a `at` lo celebra.
 * `habla` excluye a los mudos (`MUTE` de squad.ts); sin predicado, habla el más cercano sea quien sea.
 * `null` si no hay quién hable. Lo releva waves.playerDown (main.ts:1891 lo dispara al caer el jugador).
 */
export function killCallout(members: readonly TacticMember[], at: P2, habla?: (kind: string) => boolean): { situacion: string; num: number } | null {
  let best: TacticMember | null = null;
  for (const m of members) {
    if (!m.alive) continue;
    if (habla && !habla(m.kind)) continue;
    if (!best || dist(m.pos, at) < dist(best.pos, at)) best = m;
  }
  return best ? { situacion: "kill", num: best.id } : null;
}

/** Chulería («taunt», radio.ts:7): segundos escondido y radio al último sitio visto que la disparan (una por episodio). */
export const TAUNT_AFTER_SECONDS = 6, TAUNT_RADIUS = 30;

/** Pista de lectura (pose + sonido) que cada papel anuncia antes de actuar; `wind` en segundos. */
export function roleTelegraph(tactic: Tactic): { wind: number; pose: string; cue: string } {
  switch (tactic) {
    case "press": return { wind: TELEGRAPH_SECONDS, pose: "lean_blade", cue: "charge" };
    case "shield": return { wind: TELEGRAPH_SECONDS, pose: "brace_front", cue: "order_advance" };
    case "snipe": return { wind: TELEGRAPH_SECONDS, pose: "kneel_scope", cue: "spot" };
    case "heal": return { wind: TELEGRAPH_SECONDS, pose: "reach_emitter", cue: "healing" };
    case "support": return { wind: TELEGRAPH_SECONDS, pose: "shoulder_gun", cue: "suppress" };
    case "flank": return { wind: TELEGRAPH_SECONDS, pose: "crouch_run", cue: "order_flank" };
    case "cover": return { wind: TELEGRAPH_SECONDS, pose: "low_brace", cue: "order_advance" };
  }
}

/**
 * Reparte roles entre los vivos. Los flancos se miden sobre la línea del que avanza al jugador; los empates se
 * resuelven por el orden de entrada. Sin datos de visibilidad, `suppress` usa un gunner libre o el más alejado.
 */
export function assignRoles(members: Member[], player: P2): Map<number, Assignment> {
  const out = new Map<number, Assignment>();
  const alive = members.filter((m) => m.alive);
  if (!alive.length) return out;

  // Hasta `MAX_PRESSING` presionan a la vez (squads grandes); con pocos, uno solo. Se eligen los más cercanos.
  const maxPress = Math.min(MAX_PRESSING, alive.length >= 6 ? 2 : 1);
  const order = [...alive].sort((a, b) => dist(a.pos, player) - dist(b.pos, player));
  const advanceList = order.slice(0, maxPress);
  for (const m of advanceList) out.set(m.id, { role: "advance" });
  const advance = advanceList[0];
  let remaining = alive.filter((m) => !out.has(m.id));

  const dx = player.x - advance.pos.x, dz = player.z - advance.pos.z, len = Math.hypot(dx, dz);
  if (len > 1e-6) {
    for (const side of [1, -1] as const) {
      let best: Member | null = null, mostLateral = 0;
      for (const m of remaining) {
        const rx = m.pos.x - advance.pos.x, rz = m.pos.z - advance.pos.z;
        const lateral = (-dz * rx + dx * rz) / len * side;
        if (lateral > mostLateral) { best = m; mostLateral = lateral; }
      }
      if (!best) continue;
      out.set(best.id, { role: "flank", side });
      remaining = remaining.filter((m) => m !== best);
    }
  }

  if (remaining.length) {
    const artillero = (k: string) => k === "cyberrifle" || k === "gunner"; // (E12: el raso con fusil hace de artillero; el gunner sigue en el campo de tiro)
    let suppress = remaining.find((m) => artillero(m.kind)) ?? remaining[0];
    if (!remaining.some((m) => artillero(m.kind))) {
      for (const m of remaining.slice(1)) if (dist(m.pos, player) > dist(suppress.pos, player)) suppress = m;
    }
    out.set(suppress.id, { role: "suppress" });
    remaining = remaining.filter((m) => m !== suppress);
  }
  for (const m of remaining) out.set(m.id, { role: "hold" });
  return out;
}

/** Destino de flanqueo, con la misma geometría que el resto de la IA enemiga. */
export function flankTarget(self: P2, player: P2, side: 1 | -1): P2 {
  return flankPoint(self, player, side);
}

export interface CoverBox { min: P2; max: P2 }
export interface CoverSpot { at: P2; box: CoverBox }
/** Punto a 0,6 m de la cara oculta de una caja, priorizando distancia táctica al jugador y cercanía al soldado. */
export function pickCover(self: P2, player: P2, covers: CoverBox[], taken: P2[], maxDist = 12): P2 | null {
  return pickCoverSpot(self, player, covers, taken, maxDist)?.at ?? null;
}
/** Lo mismo, con la caja elegida (para saber por dónde asomarse). `keep`: caja actual; se conserva mientras siga valiendo, para no ir de una a otra. */
export function pickCoverSpot(self: P2, player: P2, covers: readonly CoverBox[], taken: readonly P2[], maxDist = 12, keep?: CoverBox): CoverSpot | null {
  let best: CoverSpot | null = null, bestSelf = Infinity, bestBand = Infinity;
  for (const box of covers) {
    const center = { x: (box.min.x + box.max.x) * 0.5, z: (box.min.z + box.max.z) * 0.5 };
    const dx = center.x - player.x, dz = center.z - player.z, d = Math.hypot(dx, dz);
    if (d < 1e-6) continue;
    const nx = dx / d, nz = dz / d;
    const halfX = Math.abs(box.max.x - box.min.x) * 0.5, halfZ = Math.abs(box.max.z - box.min.z) * 0.5;
    const support = Math.abs(nx) * halfX + Math.abs(nz) * halfZ;
    const point = { x: center.x + nx * (support + 0.6), z: center.z + nz * (support + 0.6) };
    const selfDist = dist(point, self);
    if (selfDist > maxDist || taken.some((p) => dist(point, p) < 1.5)) continue;
    // (la cara oculta de esta caja puede caer dentro de otra que se solape: ese punto queda descartado)
    if (covers.some((b) => b !== box && point.x > b.min.x && point.x < b.max.x && point.z > b.min.z && point.z < b.max.z)) continue;

    const playerDist = dist(point, player);
    const band = playerDist >= 6 && playerDist <= 18 ? 0 : 1;
    if (keep && band === 0 && sameBox(box, keep)) return { at: point, box };
    if (band < bestBand || (band === bestBand && selfDist < bestSelf)) {
      best = { at: point, box }; bestSelf = selfDist; bestBand = band;
    }
  }
  return best;
}
const sameBox = (a: CoverBox, b: CoverBox) => a.min.x === b.min.x && a.min.z === b.min.z && a.max.x === b.max.x && a.max.z === b.max.z;
/** Los dos puntos para asomarse desde una cobertura alta: un paso a cada lado, justo fuera del canto. */
export function peekPoints(spot: CoverSpot, player: P2, out = 0.5): [P2, P2] {
  const { at, box } = spot, dx = at.x - player.x, dz = at.z - player.z, d = Math.hypot(dx, dz) || 1, px = -dz / d, pz = dx / d;
  const side = Math.abs(px) * Math.abs(box.max.x - box.min.x) * 0.5 + Math.abs(pz) * Math.abs(box.max.z - box.min.z) * 0.5 + out;
  return [{ x: at.x + px * side, z: at.z + pz * side }, { x: at.x - px * side, z: at.z - pz * side }];
}
/** Asomarse: segundos escondido y segundos fuera (da para apuntar, avisar y soltar una ráfaga). */
export const PEEK_HIDE = 1.8, PEEK_OUT = 2.4;
/** Avance (24/12, a lo F.E.A.R.): tras `RELEVO` segundos en un puesto, uno de la escuadra salta a una cobertura más cercana a ti;
 *  si no la hay, se adelanta a campo abierto `AVANCE_SUELTO` segundos. De uno en uno, y los demás le cubren. */
export const RELEVO = 10, RELEVO_ENTRE = 3, AVANCE_SUELTO = 4;

/** Fuego de supresión: segundos que insisten sobre el último sitio donde te vieron y cuántos lo hacen a la vez. */
export const SUPPRESS_SECONDS = 5, MAX_SUPPRESSING = 2;
/** Tipos con cadencia para fijar al jugador (ni francotirador, ni sanitario, ni lanzadores). */
export const SUPPRESSORS = /^(gunner|cyberrifle|cyberpistol|cyberrecruit|cyberlight|cyberelite|cybercaptain)$/;
/** ¿Dispara a ciegas al último punto visto? Solo si no te ve nadie desde hace poco y llega con el arma. */
export function wantsSuppress(kind: string, sees: boolean, lostFor: number, distance: number, reach: number): boolean {
  return SUPPRESSORS.test(kind) && !sees && lostFor > 0.25 && lostFor < SUPPRESS_SECONDS && distance >= 4 && distance <= reach;
}

/** Retirada del malherido: vida perdida que la dispara y cuánto dura. Una vez por soldado y nunca si está solo. */
export const HURT_RETREAT = 0.65, HURT_RETREAT_SECONDS = 4.5;
/** (los que cargan, el escudo, el francotirador —que ya huye— y los mandos no se retiran solos) */
export function wantsHurtRetreat(kind: string, hurt: number, allies: number, done: boolean): boolean {
  return !done && allies > 0 && hurt >= HURT_RETREAT && !CHARGERS.test(kind) && !/^(guardian|sniper|commander|cybercaptain|boss|warden|glitch|caster|small)$/.test(kind);
}

/** Lo que tarda un soldado en darse cuenta de que hay una granada a sus pies (s). */
export const GRENADE_REACT = 0.45;
/** Segundos escondido y quieto tras los que te lanzan una granada al último sitio donde te vieron. */
export const FLUSH_AFTER = 2.5, FLUSH_UNTIL = 9;

/** Las granadas castigan al jugador estático o cubierto, sin riesgo para aliados ni dos lanzamientos seguidos. */
export function shouldThrowGrenade(s: {
  dist: number; playerStillFor: number; playerInCover: boolean;
  squadCooldown: number; selfCooldown: number; friendlyNearTarget: boolean;
}): boolean {
  return s.dist >= 6 && s.dist <= 22 && (s.playerStillFor >= 2.5 || s.playerInCover)
    && s.squadCooldown <= 0 && s.selfCooldown <= 0 && !s.friendlyNearTarget;
}

export const GRENADE_SQUAD_COOLDOWN = 9;
export const GRENADE_SELF_COOLDOWN = 16;

/** Limita la charla de radio globalmente y por situación; solo las llamadas aceptadas actualizan los tiempos. */
export class CalloutGate {
  private lastGlobal = -Infinity;
  private lastBySituation = new Map<string, number>();
  constructor(private globalGap = 2.2) {}

  tryCallout(situacion: string, now: number, perSituationGap = 6): boolean {
    if (now - this.lastGlobal < this.globalGap) return false;
    if (now - (this.lastBySituation.get(situacion) ?? -Infinity) < perSituationGap) return false;
    this.lastGlobal = now;
    this.lastBySituation.set(situacion, now);
    return true;
  }
}

/** Índice de frase en 1..count; si hay última válida, el azar se reparte entre todas las demás. */
export function pickLine(count: number, last: number | null, rnd = Math.random): number {
  const n = Math.max(1, Math.floor(count));
  if (n === 1) return 1;
  const skip = last != null && Number.isInteger(last) && last >= 1 && last <= n ? last : null;
  const slots = n - (skip === null ? 0 : 1);
  const raw = rnd();
  const unit = Number.isFinite(raw) ? Math.max(0, Math.min(1 - Number.EPSILON, raw)) : 0;
  let line = 1 + Math.floor(unit * slots);
  if (skip !== null && line >= skip) line++;
  return line;
}
