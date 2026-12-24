// Simulación de la economía POR MODO DE JUEGO (200 partidas y 200 trayectorias por modo), para comparar con
// docs/ECONOMIA.md. No cambia nada del juego: importa sus funciones y datos y los juega con un jugador simulado.
//
// Uso: npx vite-node tools/sim-economia.ts [n=200] [horas=10] [--json salida.json] [--md salida.md] [--sin-sens]
// Reproducible: todo el azar sale de mulberry32 con semillas fijas (misma entrada → misma salida byte a byte).
//
// Del juego se importan: botín (LootDirector, loot.json), tienda (shop.ts, shop.json), tensión y muerte (tension.ts),
// niveles y experiencia (progress.ts), mapas y enemigos (raidgen.ts, campaign.ts, procnetlevels.ts, defense.ts, shaft.ts,
// waves.json/extraWave), vida y tamaño de enemigos (KINDS), rachas, objetivos de oleada, forja, contratos y retos.
//
// Lo que vive dentro de main.ts/raid.ts y no se puede importar se REPLICA aquí (bloque REPLICA, con archivo:línea). Si
// alguien cambia esas líneas, hay que cambiarlo también aquí.
import "../tests/fakedom";
import { readFileSync, writeFileSync } from "node:fs";
import shopData from "../src/data/shop.json";
import wavesData from "../src/data/waves.json";
import { campaignRaidMap, finishLevel, isUnlocked, levelId, newCampaign, planLevel, rollChallenge, type CampaignState, type ChallengeType } from "../src/game/campaign";
import { campaignLevel } from "../src/game/procnetlevels";
import { WEEK_CHAIN, WEEK_PRIZE, dailyCredits } from "../src/game/challenges";
import { refreshContracts } from "../src/game/contracts";
import { BUILD_BETWEEN, BUILD_TIME, SPAWN_GAP, coreWave } from "../src/game/defense";
import { ENEMY_HEALTH_SCALE, KINDS } from "../src/game/dummies";
import { summary } from "../src/game/economy";
import { FORGE } from "../src/game/forge";
import { addXp, enemyDamageMult, enemyHealthMult, enemyLevel, killXp, newProgress, rollWeaponLevel, waveXp, xpToNext, levelDamage, type ProgressState } from "../src/game/progress";
import { generateRaid, roomEnemies } from "../src/game/raidgen";
import { SHAFT, canExit, exitShaft, newShaft, shaftDifficulty, shaftEvent, stepShaft } from "../src/game/shaft";
import { SHAFT_EMPTY, SHAFT_EV, SHAFT_HALF, SHAFT_MIX } from "../src/game/shaftevents";
import { CRATES, SHOP, ensureShowcase, openCrate, showcasePrice, showcaseRarities, type ShopState } from "../src/game/shop";
import { STAGE_BOSS_KINDS } from "../src/game/stageboss";
import { StreakTracker } from "../src/game/streaks";
import { deathCreditLoss, tensionCredits, tensionLootRarity } from "../src/game/tension";
import { WaveObjective } from "../src/game/waveobjectives";
import { WAVE_MODIFIERS, type WaveModifier } from "../src/game/wavemods";
import { extraWave } from "../src/game/waves";
import { LootDirector, type LootSource } from "../src/weapons/loot";
import { mulberry32, type Rng } from "../src/weapons/rng";
import type { RarityId } from "../src/weapons/types";

// ------------------------------------------------------------------------------------------------ hipótesis
/** Lo que el código NO fija. Todo lo demás sale del juego. */
export const HIP = {
  /** Daño útil por segundo (vida de diseño que se baja por segundo) al ritmo «de diseño». Lo dicen dos números del juego:
   *  la sala a contrarreloj da 3,2 s por enemigo (raidgen.ts:490; ≈330 de vida media) y el desafío de tiempo suma 90 s por
   *  un jefe (campaign.ts, CH_TIME_BOSS; guardián = 9.000). */
  dps: 100,
  /** Cuánto más lento que ese ritmo de diseño (que es un reto) va un jugador normal. */ ritmo: 1.5,
  /** Entre bajas: buscar, recargar y apuntar (s, se multiplica por el ritmo). */ pausa: 1,
  /** Al entrar en una sala, antes de la primera baja, y entre salas: andar 46 m y mirar alrededor (s). */ entrada: 6, transito: 15,
  /** Riesgo de morir por segundo de combate con 8 enemigos en la sala (sube con la raíz del número de enemigos). */ riesgo: 4.6e-4,
  /** Variación de un jugador a otro (sigma lognormal) en ritmo y en riesgo. */ sigma: 0.25,
  /** Parte del botín del suelo que se recoge (caduca a los 60 s). */ recoge: 0.9,
  /** Cofres que se encuentran: los de sala de botín y los escondidos de la campaña. */ cofreSala: 0.95, cofreOculto: 0.6,
  /** Bajas a la cabeza y, por oleada, no recibir daño / no recargar. */ cabeza: 0.25, limpia: 0.12, sinRecargar: 0.05,
  /** Desafíos de la campaña que se superan (los que dependen de la habilidad). */ desafio: 0.4,
  /** Defensa: cuánto multiplican el daño las construcciones por oleada (hasta el tope) y parte del riesgo que queda. */ torretas: 0.25, torretasMax: 4, riesgoDefensa: 0.6,
  /** Ascensor: a qué planta de salida se planta cada perfil. */ pozo: [{ planta: 5, p: 0.4 }, { planta: 10, p: 0.4 }, { planta: 20, p: 0.2 }],
  /** Cacería: minutos (mediana y sigma) y resultado. */ cazaMin: 5, cazaSigma: 0.35, cazaGana: 0.6, cazaExtrae: 0.15,
  /** Hall entre partidas: resumen, tienda, inventario y carga (s). */ hall: 60,
  /** Tope de una partida sin fin (s). */ tope: 3600,
  /** Deshacerse de las armas sobrantes: «venta» (tienda) o «desguace» (inventario). */ salida: "venta" as "venta" | "desguace",
};
export type Hip = typeof HIP;

// ------------------------------------------------------------------------------------------------ réplica
/** Copia de lo que no se puede importar. Los valores son los del juego (no los cambies aquí para «probar»: usa CAMBIOS). */
const REPLICA = {
  /** main.ts:1828 (RAID_DIFF). */ raid: [{ rarity: "rara", cr: 1, xp: 0.3 }, { rarity: "epica", cr: 1.6, xp: 0.45 }, { rarity: "legendaria", cr: 2.4, xp: 0.6 }] as { rarity: RarityId; cr: number; xp: number }[],
  /** main.ts:1874: en difícil, la mitad de las veces épica en lugar de legendaria. */ raidLegendaria: 0.5,
  /** main.ts:1877: (120 + 12·nivel) · dificultad · salas/6. */ raidCr: [120, 12],
  /** main.ts:2169-2170: cacería ganada 400 + 10·nivel CR, 30 DT y 600 XP; extraer, 60 CR. */ caza: { cr: 400, crNivel: 10, dt: 30, xp: 600, extrae: 60 },
  /** main.ts:2421: defensa, oleada · (60 + 4·nivel); 2422: XP. */ defensa: [60, 4],
  /** main.ts:2836-2867 (dropLoot): de cada hallazgo, equipamiento, granada, armadura, lanzador (solo legendario), módulo; el resto, arma. */
  reparto: { equipo: 0.12, granada: 0.2, armadura: 0.15, lanzador: 0.15, modulo: 0.1 },
  /** main.ts:1866 (onChest): cada cofre suelta 2 hallazgos «grandes» sin pasar por la probabilidad. */ cofre: 2,
  /** main.ts:2263: arma en el suelo de SHAFT//, épica 15 % (o mínima épica). */ pozoEpica: 0.15,
};
/** Palancas para probar propuestas EN MEMORIA (los ficheros del juego no se tocan). */
export interface Cambios {
  /** Probabilidad de legendaria al ganar en difícil, por número de salas. */ raidLegendaria?: Record<number, number>;
  /** Datos (DT) por ganar una incursión, por dificultad; por oleada de defensa/supervivencia; por planta del ascensor. */
  dtIncursion?: [number, number, number]; dtOleada?: number; dtPlanta?: number;
  /** El premio de salida del ascensor lleva también el +50 % de tensión. */ pozoTension?: boolean;
  /** Créditos por oleada de defensa: [base, por nivel]. */ defensa?: [number, number];
  /** Multiplica las rachas de la defensa. */ rachaDefensa?: number;
  /** Campaña: multiplica los créditos del nivel y cambia el ×2 de la primera vez. */ campana?: number; primeraVez?: number;
  /** Multiplica créditos de ganar una cacería. */ caza?: number;
  /** Fin de oleada. */ finOleada?: number;
}

const ORDEN: RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
const rango = (r: RarityId | null) => (r ? ORDEN.indexOf(r) : -1);
type Cuenta = Record<RarityId, number>;
const cero = (): Cuenta => ({ comun: 0, poco: 0, rara: 0, epica: 0, legendaria: 0 });
type Modo = "raid" | "campaign" | "survival" | "defense" | "shaft" | "hunt";
export interface Variante { id: string; nombre: string; modo: Modo; rooms?: number; diff?: 0 | 1 | 2; etapa?: number; /** Campaña: niveles ya superados (sin el ×2 de la primera vez). */ repetida?: boolean }

/** Jugador simulado (nivel, reloj del botín, campaña): se conserva entre partidas de una trayectoria. */
interface Jugador { r: Rng; prog: ProgressState; loot: LootDirector; reloj: number; mejor: RarityId | null; camp: CampaignState; ritmo: number; riesgo: number }
interface Hallazgo { r: RarityId; t: number; fijo: boolean }
export interface Partida {
  seg: number; bajas: number; muerto: boolean; ganada: boolean;
  /** Créditos: bajas, rachas, fin de oleada, objetivos de oleada y premio del modo. */ cr: { bajas: number; rachas: number; oleadas: number; objetivos: number; premio: number };
  dt: number; armas: Hallazgo[]; /** Hallazgos que no son armas. */ otros: number; /** Bajas por tamaño (lo que decide créditos y botín). */ fuentes: { small: number; normal: number; big: number; boss: number }; /** Oleada, planta o salas. */ hito: number;
}

function vidaEnemigo(kind: string, pl: number, index: number, mod: WaveModifier | null): { hp: number; dm: number; boss: boolean } {
  // waves.ts, spawnAt: vida de diseño × nivel × 8 % por oleada desde la 5.ª × modificador; dummies.ts:822, ×0,8 salvo jefes
  const k = KINDS[kind] ?? KINDS.cyberpistol, M = mod ? WAVE_MODIFIERS[mod] : null, lv = enemyLevel(pl, kind, index);
  const hp = k.health * enemyHealthMult(lv) * wavesData.healthScale * (1 + Math.max(0, index - wavesData.waves.length + 1) * 0.08) * (M && !k.boss ? M.hp : 1) * (k.boss ? 1 : ENEMY_HEALTH_SCALE);
  // (el arma del jugador es de su nivel: se compara con el daño de un arma de su nivel)
  const arma = levelDamage(pl) / levelDamage(12);
  return { hp: hp / arma, dm: (enemyDamageMult(lv) / enemyDamageMult(pl)) * (M ? M.dmg : 1) * (mod === "noregen" ? 1.3 : 1), boss: !!k.boss };
}
const fuente = (kind: string): LootSource => { const k = KINDS[kind], sc = k?.scale ?? 1; return k?.boss || sc >= 1.3 ? "big" : sc < 0.85 ? "small" : "normal"; }; // main.ts:566

/** Una partida en curso: bajas, botín y créditos con las reglas del juego. */
class Sesion {
  p: Partida = { seg: 0, bajas: 0, muerto: false, ganada: false, cr: { bajas: 0, rachas: 0, oleadas: 0, objetivos: 0, premio: 0 }, dt: 0, armas: [], otros: 0, fuentes: { small: 0, normal: 0, big: 0, boss: 0 }, hito: 0 };
  racha = new StreakTracker();
  constructor(readonly j: Jugador, readonly h: Hip, readonly c: Cambios, /** "raid" en zona de tensión, "" si no (main.ts:1213). */ readonly tension: string, readonly modoRacha: "survival" | "defense" | "raid") {}
  get pl() { return this.j.prog.level; }
  gana(n: number, k: keyof Partida["cr"], tension = this.tension) { this.p.cr[k] += tensionCredits(n, tension); } // main.ts:1217
  espera(s: number) { this.p.seg += s; this.j.reloj += s; }
  /** main.ts:2836-2867: qué es el hallazgo; solo cuenta como arma lo que llega a pickups.spawn. */
  suelta(src: LootSource, forzado = false) {
    const j = this.j, r = j.r, base = forzado ? j.loot.rarity(src) : j.loot.kill(src, j.reloj, 0); if (!base) return;
    const rar = tensionLootRarity(base, r(), this.tension), R = REPLICA.reparto;
    if (r() >= this.h.recoge) return;
    if (r() < R.equipo || r() < R.granada || r() < R.armadura || (rar === "legendaria" && r() < R.lanzador) || r() < R.modulo) { this.p.otros++; return; }
    this.p.armas.push({ r: rar, t: this.p.seg, fijo: false });
  }
  arma(rar: RarityId, fijo = true) { this.p.armas.push({ r: rar, t: this.p.seg, fijo }); }
  /** Un grupo de enemigos (sala u oleada). Devuelve false si el jugador cae. */
  combate(kinds: string[], index: number, mod: WaveModifier | null, o: { mult?: number; riesgo?: number; alMatar?: (cabeza: boolean) => void } = {}): boolean {
    const { h, j, p } = this, denso = Math.sqrt(Math.max(1, kinds.length) / 8);
    const espera = h.entrada * j.ritmo; this.espera(espera);
    for (const k of kinds) {
      const e = vidaEnemigo(k, this.pl, index, mod);
      const dt = ((e.hp / (h.dps * (o.mult ?? 1))) + h.pausa / (o.mult ?? 1)) * j.ritmo * Math.exp((j.r() + j.r() + j.r() - 1.5) * 0.9);
      this.espera(dt);
      j.loot.combat(j.reloj); j.loot.tick(dt, j.reloj);
      if (j.r() < 1 - Math.exp(-j.riesgo * dt * denso * e.dm * (o.riesgo ?? 1))) { p.muerto = true; return false; }
      const cabeza = j.r() < h.cabeza; p.bajas++; o.alMatar?.(cabeza);
      // main.ts:544-570 (onKill): racha, créditos, experiencia y botín
      const t = this.racha.kill(j.reloj, this.modoRacha); if (t) this.gana(Math.round(t.credits * (this.modoRacha === "defense" ? this.c.rachaDefensa ?? 1 : 1)), "rachas");
      const src = fuente(k); p.fuentes[e.boss ? "boss" : (src as "small" | "normal" | "big")]++; this.gana(e.boss ? SHOP.income.boss : SHOP.income[src as "small" | "normal" | "big"], "bajas");
      addXp(j.prog, killXp(k, enemyLevel(this.pl, k, index)));
      this.suelta(src);
    }
    return true;
  }
  cofre() { for (let i = 0; i < REPLICA.cofre; i++) this.suelta("big", true); }
}

// ------------------------------------------------------------------------------------------------ modos
function incursion(s: Sesion, rooms: number, diff: 0 | 1 | 2): void {
  const { j, h, p } = s, map = generateRaid((j.r() * 2 ** 31) | 0, { rooms, difficulty: diff }), index = diff * 5; // main.ts:2205
  for (const room of map.rooms) {
    if (room.kind === "start") continue;
    s.espera(h.transito);
    if (room.kind === "loot") { if (j.r() < h.cofreSala) s.cofre(); continue; }
    const t0 = p.seg, jefe = room.kind === "boss";
    const mobs = jefe ? [...room.enemies, ...refuerzosJefe(j.r, diff)] : room.enemies;
    if (!s.combate(mobs, index, null)) return;
    p.hito++;
    if (room.goal === "timed" && p.seg - t0 <= room.limit && j.r() < h.cofreSala) s.cofre(); // raid.ts:1588
  }
  // main.ts:1870-1884 (onWin)
  const D = REPLICA.raid[diff], k = rooms / 6, leg = s.c.raidLegendaria?.[rooms] ?? REPLICA.raidLegendaria;
  s.arma(D.rarity === "legendaria" && j.r() >= leg ? "epica" : D.rarity);
  s.gana(Math.round((REPLICA.raidCr[0] + REPLICA.raidCr[1] * s.pl) * D.cr * k), "premio");
  addXp(j.prog, xpToNext(s.pl) * D.xp * k);
  p.dt += s.c.dtIncursion ? Math.round(s.c.dtIncursion[diff] * k) : 0;
  p.ganada = true;
}
/** raid.ts, bossPhases: al 66 % (2 + dificultad) y al 33 % (4 + dificultad) llegan refuerzos. */
function refuerzosJefe(r: Rng, diff: number): string[] {
  const adds = ["guardian", "cybergrenadier", "drone", "spider", "caster", "cyberelite"];
  return Array.from({ length: 2 + diff + 4 + diff }, () => adds[Math.floor(r() * adds.length)]);
}
const SUERTE: Partial<Record<ChallengeType, number>> = { nodeath: 1, onearm: 0.7, nogear: 0.5, unseen: 0.25, melee: 0.2, nodamage: 0.3 };
function campana(s: Sesion, e: number, n: number): void {
  const { j, h, p } = s, seed = (j.r() * 2 ** 31) | 0, L = campaignLevel(e, n, seed), plan = planLevel(L, seed), map = campaignRaidMap(seed, L, plan);
  const reto = rollChallenge(L, (j.r() * 2 ** 31) | 0), index = L.difficulty * 5 + (e - 1) * 2 + (n - 1); // main.ts:2095
  const fights = map.rooms.filter((x) => (x.kind === "fight" || x.kind === "boss")).sort((a, b) => a.i - b.i);
  let cofre = false;
  const cierra = (ok: boolean) => {
    const met = !!reto && ok && (reto.type === "time" ? p.seg <= reto.goal : reto.type === "chest" ? cofre : j.r() < (SUERTE[reto.type] ?? h.desafio));
    const res = finishLevel(j.camp, L, { completed: ok, seconds: p.seg, damageTaken: 0, chest: cofre, challenge: reto ? { type: reto.type, goal: reto.goal, met, reward: reto.reward } : undefined });
    j.camp = res.state; return res.rewards;
  };
  for (let i = 0; i < fights.length; i++) {
    const room = fights[i], o = plan.rooms[i]?.objective ?? null, d = L.difficulty, grupos: string[][] = [[...room.enemies]];
    const refuerzo = (k: number) => Array.from({ length: k }, () => roomEnemies(j.r, 2, 6, d)[0]);
    s.espera(h.transito);
    for (const ev of (L.events ?? []).filter((x) => x.room === i + 1)) { // raid.ts:415-440 (fireCampaignEvent)
      if (ev.kind === "ambush") grupos[0].push(...refuerzo(4 + d)); else if (ev.kind === "reinforcements") grupos[0].push(...refuerzo(3 + d));
      else if (ev.kind === "stash") { grupos[0].push(...refuerzo(4)); s.cofre(); cofre = true; } else if (ev.kind === "secret") { if (j.r() < h.cofreSala) { s.cofre(); cofre = true; } }
    }
    if (o?.type === "survive") for (let w = 1; w < (o.waves ?? 1); w++) grupos.push(roomEnemies(j.r, 3, 6, d)); // raid.ts:1436
    if (o?.type === "hack") grupos.push(refuerzo(2 * Math.ceil((o.hold ?? 0) / 8))); // raid.ts:454 (2 cada 4 s mientras queden pocos: la mitad del tiempo)
    if (o?.type === "destroy") { grupos[0].push(...Array.from({ length: o.count ?? 3 }, () => "pylon")); grupos.push(refuerzo(4)); } // raid.ts:461
    if (o?.type === "boss" && !(STAGE_BOSS_KINDS as readonly string[]).includes(o.boss ?? "")) grupos[0].push(...refuerzosJefe(j.r, d));
    for (const g of grupos) if (!s.combate(g, index, L.mod)) { cierra(false); return; }
    if (o && ["escort", "zone", "sabotage", "chase", "rescue", "collect", "power", "precision"].includes(o.type)) s.espera(Math.min(60, (o.hold ?? 20) * (o.type === "zone" ? o.count ?? 1 : 1)) * 0.6); // (parte del objetivo se hace luchando)
    if (!cofre && plan.chestRoom === i + 1 && j.r() < h.cofreOculto) { s.cofre(); cofre = true; }
    p.hito++;
  }
  s.espera(h.transito);
  const R = cierra(true); // main.ts:2108-2128 (campaignWin)
  const nivel = (R.credits - (R.challenge?.reward ?? 0)) * (s.c.campana ?? 1) * (R.firstClear && s.c.primeraVez ? s.c.primeraVez / L.reward.firstBonus : 1);
  s.gana(Math.round(nivel) + (R.challenge?.reward ?? 0), "premio");
  if (R.rarity) { s.arma(R.guaranteed ? "legendaria" : R.rarity); if (L.kind === "vault") s.arma(R.rarity); }
  addXp(j.prog, xpToNext(s.pl) * (0.35 + 0.1 * (n - 1) + 0.1 * (e - 1)));
  p.dt += FORGE.campaignPerLevel * e * (R.firstClear ? 2 : 1); p.ganada = true;
}
function supervivencia(s: Sesion): void {
  const { j, h, p } = s, obj = new WaveObjective(), mods = Object.keys(WAVE_MODIFIERS) as WaveModifier[];
  for (let i = 0; p.seg < h.tope; i++) {
    // waves.ts, next(): oleadas de diseño y luego generadas; modificador en el 40 % desde la 3.ª, nunca con jefe
    const w = (i < wavesData.waves.length ? wavesData.waves[i] : extraWave(i - wavesData.waves.length + 1, i + 1)) as Record<string, number>;
    const cola = Object.entries(w).flatMap(([k, n]) => Array.from({ length: n }, () => k)); baraja(j.r, cola);
    const mod = "warden" in w ? null : i >= 2 && j.r() < 0.4 ? mods[Math.floor(j.r() * mods.length)] : null;
    if (mod) for (let k = 0; k < WAVE_MODIFIERS[mod].extraSmall; k++) cola.push("cyberpistol");
    p.hito = i + 1; obj.begin(i + 1, j.reloj, j.r);
    if (!s.combate(cola, i, mod, { alMatar: (c) => obj.hit(c) })) return;
    if (j.r() >= h.limpia) obj.damage(); if (j.r() >= h.sinRecargar) obj.reload();
    // main.ts:1686-1688 (onWaveEnd): objetivo, créditos por el modificador, experiencia y botín de fin de oleada
    const c = obj.finish(j.reloj), reward = mod ? WAVE_MODIFIERS[mod].reward : 1; if (c) s.gana(c, "objetivos");
    s.gana(Math.round((s.c.finOleada ?? SHOP.income.waveEnd) * reward), "oleadas"); addXp(j.prog, waveXp(i + 1, s.pl) * reward); s.suelta("waveEnd");
    p.dt += s.c.dtOleada ?? 0;
    s.espera(wavesData.pauseBetween);
  }
}
function defensa(s: Sesion): void {
  const { j, h, p } = s; s.espera(BUILD_TIME);
  for (let w = 1; p.seg < h.tope; w++) {
    p.hito = w; const cola = coreWave(w, j.r), index = Math.floor(w * 0.8); // main.ts:2382
    const mult = Math.min(h.torretasMax, 1 + h.torretas * (w - 1)), t0 = p.seg;
    if (!s.combate(cola, index, null, { mult, riesgo: h.riesgoDefensa * mult })) break; // (el riesgo es por oleada: si las torretas la acortan, no baja en la misma medida)
    const min = (cola.length / 2) * SPAWN_GAP + 10; if (p.seg - t0 < min) s.espera(min - (p.seg - t0)); // (salen de dos en dos y andan ~26 m)
    p.dt += s.c.dtOleada ?? 0;
    s.espera(BUILD_BETWEEN);
  }
  const [a, b] = s.c.defensa ?? REPLICA.defensa;
  s.gana(Math.round(p.hito * (a + s.pl * b)), "premio", ""); addXp(j.prog, xpToNext(s.pl) * Math.min(2, p.hito * 0.1));
}
function pozo(s: Sesion): void {
  const { j, h, p } = s, st = newShaft((j.r() * 2 ** 31) | 0); let x = j.r(), meta = 5; for (const q of h.pozo) { if (x < q.p) { meta = q.planta; break; } x -= q.p; }
  for (;;) {
    s.espera(st.t); stepShaft(st, st.t + 1e-6, { playerInside: true }); // viaje → puertas abiertas
    const f = st.floor, ev = shaftEvent(st.event!), diff = shaftDifficulty(f, s.pl), index = Math.round(f * 1.5), t0 = p.seg; p.hito = f; // main.ts:2223
    const mod: WaveModifier | null = diff.modifiers ? (["fast", "tough"] as const)[f % 2] : null, sorteo = (elite: boolean) => roomEnemies(j.r, elite ? 3 : Math.min(3, f % 4), 4, elite ? 2 : Math.min(2, Math.floor(f / 8)));
    let mobs: string[] = [];
    if (ev.kind !== "loot" && !SHAFT_EMPTY.includes(ev.id)) { // main.ts:2213-2222 (build)
      const mix = SHAFT_MIX[ev.id], pool = mix ? mix.keys : sorteo(false), n = Math.round((SHAFT_HALF.includes(ev.id) ? Math.max(2, Math.ceil(diff.wave / 2)) : diff.wave) * (mix?.k ?? 1));
      mobs = Array.from({ length: n }, (_, i) => pool[i % pool.length]); if (ev.id === "warden") mobs = ["warden", ...mobs.slice(0, 3)];
    }
    const suelo = (min: "rara" | "epica") => { if (j.r() < h.cofreSala) s.arma(min === "epica" || j.r() < REPLICA.pozoEpica ? "epica" : "rara", false); }; // main.ts:2263
    let premio = 0, hallazgos = 0; // shaftevents.ts (begin/update): lo propio de cada evento
    if (ev.id === "cabinBreach") mobs.push(...sorteo(false).slice(0, 1 + SHAFT_EV.breachOutside));
    else if (ev.id === "longHall") mobs.push(...Array.from({ length: SHAFT_EV.longHallSnipers }, () => "sniper"));
    else if (ev.id === "sentryWake") mobs = Array.from({ length: SHAFT_EV.sentryPhases.reduce((a, b) => a + b, 0) }, () => "turret");
    else if (ev.id === "mirrorHall") mobs = Array.from({ length: SHAFT_EV.mirrorGlitches }, () => "glitch");
    else if (ev.id === "twoDoors") { const riesgo = j.r() < 0.5, base = 4 + Math.floor(f / 3), n = riesgo ? base + SHAFT_EV.riskyExtra : Math.max(2, Math.round(base * SHAFT_EV.safeFrac)); mobs = sorteo(riesgo).slice(0, n); while (mobs.length < n) mobs.push("cyberpistol"); if (riesgo) { premio = SHAFT_EV.riskyCredits + SHAFT_EV.riskyCreditsPerFloor * f; hallazgos = SHAFT_EV.riskyLoot; } }
    else if (ev.id === "flashContract") { mobs = Array.from({ length: SHAFT_EV.contractKills }, () => sorteo(false)[0]); }
    if (mobs.length && !s.combate(mobs, index, mod)) return; // muerte: se pierde lo ganado en el pozo (shaft.ts, dieInShaft)
    if (ev.id === "flashContract" && p.seg - t0 <= SHAFT_EV.contractTime) { premio = SHAFT_EV.contractCredits + SHAFT_EV.contractCreditsPerFloor * f; hallazgos = SHAFT_EV.contractLoot; }
    if (!mobs.length) s.espera(Math.min(ev.time, 18));
    if (ev.id === "lostArmory") suelo(f >= 8 ? "epica" : "rara"); else if (ev.id === "simEcho") suelo("rara"); else if (ev.id === "laserGrid") suelo(f >= 8 ? "epica" : "rara"); else if (ev.id === "mirrorHall") suelo(f >= 10 ? "epica" : "rara");
    else if (ev.id === "supplyPod") s.suelta("big", true); else if (ev.id === "burningCache" && j.r() < h.cofreSala) s.cofre();
    st.credits += premio; for (let i = 0; i < hallazgos; i++) s.suelta("big");
    p.dt += s.c.dtPlanta ?? 0;
    if (canExit(f) && f >= meta) { // main.ts:2317-2327 (shaftEnd): el premio se cobra con modo explícito "", sin el +50 %
      const r = exitShaft(st)!; s.gana(r.credits, "premio", s.c.pozoTension ? "elevator" : ""); addXp(j.prog, r.xp); s.arma(r.chest); p.ganada = true; return;
    }
    stepShaft(st, st.t + 1e-6, { done: true, playerInside: true }); s.espera(SHAFT.closeWarn); stepShaft(st, st.t + 1e-6, { playerInside: true });
  }
}
function caceria(s: Sesion): void {
  const { j, h, p, c } = s, C = REPLICA.caza; s.espera(h.cazaMin * 60 * (j.ritmo / h.ritmo) * Math.exp((j.r() + j.r() + j.r() - 1.5) * 2 * h.cazaSigma));
  const x = j.r();
  if (x < h.cazaGana) { p.bajas = 1; p.hito = 1; s.gana(SHOP.income.normal, "bajas"); j.loot.combat(j.reloj); s.suelta("normal"); s.gana(Math.round((C.cr + s.pl * C.crNivel) * (c.caza ?? 1)), "premio"); p.dt += C.dt; addXp(j.prog, C.xp); p.ganada = true; }
  else if (x < h.cazaGana + h.cazaExtrae) { p.seg *= 0.6; s.gana(C.extrae, "premio"); } else p.muerto = true;
}
function baraja<T>(r: Rng, a: T[]) { for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } }

function nuevo(seed: number, h: Hip, nivel = 1): Jugador {
  const r = mulberry32(seed), g = () => (r() + r() + r() + r() - 2) * 1.73; // ≈ normal(0,1)
  return { r, prog: { ...newProgress(), level: nivel }, loot: new LootDirector(mulberry32(seed * 31 + 7)), reloj: 0, mejor: null, camp: newCampaign(), ritmo: h.ritmo * Math.exp(g() * h.sigma), riesgo: h.riesgo * Math.exp(g() * h.sigma * 1.5) };
}
/** Siguiente nivel de campaña: el primero sin superar; con las tres etapas hechas, uno al azar de la 3. */
function siguiente(j: Jugador): [number, number] {
  for (let e = 1; e <= 3; e++) for (let n = 1; n <= 10; n++) if (isUnlocked(j.camp, levelId(e, n)) && !j.camp.levels[levelId(e, n)]?.done) return [e, n];
  return [3, 1 + Math.floor(j.r() * 10)];
}
export function jugar(j: Jugador, v: Variante, h: Hip, c: Cambios): Partida {
  const tension = v.modo === "raid" || v.modo === "shaft" ? "raid" : ""; // main.ts:1213: en el ascensor raid.active también es cierto
  const s = new Sesion(j, h, c, tension, v.modo === "defense" ? "defense" : v.modo === "survival" ? "survival" : "raid");
  if (v.modo === "raid") incursion(s, v.rooms!, v.diff!);
  else if (v.modo === "campaign") { const [e, n] = v.etapa ? [v.etapa, 1 + Math.floor(j.r() * 10)] : siguiente(j); campana(s, e, n); }
  else if (v.modo === "survival") supervivencia(s); else if (v.modo === "defense") defensa(s); else if (v.modo === "shaft") pozo(s); else caceria(s);
  return s.p;
}
export const total = (p: Partida) => p.cr.bajas + p.cr.rachas + p.cr.oleadas + p.cr.objetivos + p.cr.premio;

// ------------------------------------------------------------------------------------------------ 200 partidas sueltas
const med = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : NaN; };
const media = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pct = (xs: number[], q: number) => { const a = [...xs].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
export function partidas(v: Variante, n: number, h: Hip = HIP, c: Cambios = {}) {
  const ps: { p: Partida; quedan: Cuenta }[] = [];
  for (let i = 0; i < n; i++) {
    const j = nuevo(7001 + i * 101, h, 10); j.mejor = "rara";
    if (v.etapa) for (let e = 1; e <= v.etapa; e++) for (let k = 1; k <= 10; k++) j.camp.levels[levelId(e, k)] = { done: e < v.etapa || !!v.repetida, bestTime: null, runs: 0, challenges: { clears: 0, types: [] } };
    const p = jugar(j, v, h, c), q = cero(); for (const a of quedan(p, v, j.mejor)) q[a.r]++;
    ps.push({ p, quedan: q });
  }
  const min = media(ps.map((x) => x.p.seg)) / 60, cr = media(ps.map((x) => total(x.p))), arm = cero(); for (const x of ps) for (const k of ORDEN) arm[k] += x.quedan[k] / n;
  const parte = (k: keyof Partida["cr"]) => media(ps.map((x) => x.p.cr[k]));
  const bajas = ps.reduce((a, x) => a + x.p.bajas, 0), sueltas = ps.reduce((a, x) => a + x.p.armas.filter((y) => !y.fijo).length, 0);
  return { v, n, gana: ps.filter((x) => x.p.ganada).length / n, muere: ps.filter((x) => x.p.muerto).length / n, hito: med(ps.map((x) => x.p.hito)), min, minMed: med(ps.map((x) => x.p.seg)) / 60,
    bajas: bajas / n, bpm: bajas / n / min, cr, crMed: med(ps.map((x) => total(x.p))), crP10: pct(ps.map((x) => total(x.p)), 0.1), crP90: pct(ps.map((x) => total(x.p)), 0.9), crMin: cr / min,
    partes: { bajas: parte("bajas"), rachas: parte("rachas"), oleadas: parte("oleadas"), objetivos: parte("objetivos"), premio: parte("premio") }, extraMin: (cr - parte("bajas") - parte("oleadas")) / min,
    fuentes: { small: ps.reduce((a, x) => a + x.p.fuentes.small, 0), normal: ps.reduce((a, x) => a + x.p.fuentes.normal, 0), big: ps.reduce((a, x) => a + x.p.fuentes.big, 0), boss: ps.reduce((a, x) => a + x.p.fuentes.boss, 0) }, otros: media(ps.map((x) => x.p.otros)),
    dt: media(ps.map((x) => x.p.dt)), armas: arm, armasTot: ORDEN.reduce((a, k) => a + arm[k], 0), armas100: (100 * sueltas) / Math.max(1, bajas) };
}
/** Armas con las que se vuelve: en zona de tensión, al caer se pierde la mochila (se queda la que se haya equipado por mejorar). */
function quedan(p: Partida, v: Variante, mejor: RarityId | null): Hallazgo[] {
  if (!p.muerto || (v.modo !== "raid" && v.modo !== "shaft")) return p.armas;
  const top = p.armas.reduce<Hallazgo | null>((a, x) => (rango(x.r) > rango(a?.r ?? mejor) ? x : a), null);
  return top ? [top] : [];
}

// ------------------------------------------------------------------------------------------------ 200 trayectorias
export const METAS = { avanzada: { cr: CRATES.advanced.price, dt: 0 }, elite: { cr: CRATES.elite.price, dt: 0 }, forjaPoco: FORGE.upgrade.poco!, forjaRara: FORGE.upgrade.rara!, forjaEpica: FORGE.upgrade.epica! };
type Meta = keyof typeof METAS;
export interface Trayecto {
  primera: Record<"rara" | "epica" | "legendaria", { t: number; via: string } | null>; ahorro: Record<Meta, number | null>;
  /** En la 1.ª hora. */ h1: { cr: number; saldo: number; perdido: number; armas: number; legendaria: boolean; compras: number; partidas: number; nivel: number };
}
/** Partida nueva jugando solo a un modo, con visita al hall entre partidas. El comprador es el de economy.ts (misma
 *  política) con lo que el juego hace de verdad: empieza sin armas, primera cápsula gratis y solo compra en el hall. */
export function trayecto(v: Variante, seed: number, horas: number, h: Hip = HIP, c: Cambios = {}): Trayecto {
  const j = nuevo(seed, h), st: ShopState = { spent: 0, history: [], freeUsed: false }, fin = horas * 3600;
  let cr: number = SHOP.newGameCredits, hucha: number = SHOP.newGameCredits, dt = 0, reloj = 0, mejor: RarityId | null = null, ganado = 0, perdido = 0, armas = 0, compras = 0, n = 0;
  const primera: Trayecto["primera"] = { rara: null, epica: null, legendaria: null }, ahorro = Object.fromEntries(Object.keys(METAS).map((k) => [k, null])) as Trayecto["ahorro"];
  let h1: Trayecto["h1"] | null = null;
  const valor = (r: RarityId) => (h.salida === "venta" ? (shopData as unknown as { sell: Cuenta }).sell[r] : shopData.scrap[r]);
  const tiene = (r: RarityId, t: number, via: string, regalo = false) => {
    for (const k of ["rara", "epica", "legendaria"] as const) if (rango(r) >= rango(k) && (!primera[k] || t < primera[k]!.t)) primera[k] = { t: t / 60, via };
    const sobra = rango(r) > rango(mejor) ? mejor : r; if (rango(r) > rango(mejor)) mejor = r;
    if (sobra) { cr += valor(sobra); if (!regalo) hucha += valor(sobra); ganado += valor(sobra); }
  };
  const foto = () => { h1 ??= { cr: ganado, saldo: cr, perdido, armas, legendaria: !!primera.legendaria && primera.legendaria.t <= 60, compras, partidas: n, nivel: j.prog.level }; };
  const tienda = () => {
    for (let k = 0; k < 40; k++) {
      if (st.freeUsed === false) { const o = openCrate(st, cr, "common", j.r); if (o.ok) tiene(o.rarity, reloj, "gratis"); continue; }
      const sc = ensureShowcase(st, reloj, seed * 7 + 3), rar = showcaseRarities(sc);
      const op = rar.map((x, i) => ({ x, i, p: showcasePrice(x, rollWeaponLevel(j.prog.level, ((seed + i * 37 + sc.round * 11) % 97) / 97)) })).filter((q) => !sc.sold[q.i] && rango(q.x) > rango(mejor));
      const paga = op.filter((q) => q.p <= cr).sort((a, b) => rango(b.x) - rango(a.x))[0];
      if (paga) { sc.sold[paga.i] = true; cr -= paga.p; compras++; tiene(paga.x, reloj, "escaparate", true); continue; }
      // economy.ts:58-72: la caja común si sale más barata por mejora esperada; si no, ahorra o avanzada desde azul
      const pUp = Object.entries(CRATES.common.odds).filter(([q]) => rango(q as RarityId) > rango(mejor)).reduce((a, [, x]) => a + (x ?? 0), 0), barata = Math.min(...op.map((q) => q.p));
      const espera = op.length > 0 && !(rango(mejor) <= rango("poco") && pUp > 0 && CRATES.common.price / pUp < barata);
      const id = rango(mejor) <= rango("poco") ? "common" : "advanced";
      if (espera || mejor === "legendaria" || cr < CRATES[id].price) return;
      const o = openCrate(st, cr, id, j.r); if (!o.ok) return; cr -= o.price; compras++; tiene(o.rarity, reloj, "cápsula", true);
    }
  };
  tienda();
  while (reloj < fin && !(primera.legendaria && ahorro.elite != null && (ahorro.forjaEpica != null || dt === 0) && h1)) {
    j.mejor = mejor; const p = jugar(j, v, h, c), t0 = reloj; n++;
    for (const a of quedan(p, v, mejor)) { if (t0 + a.t > 3600) foto(); armas++; tiene(a.r, t0 + a.t, a.fijo ? "premio" : "botín"); }
    reloj += p.seg; if (reloj > 3600) foto();
    cr += total(p); hucha += total(p); ganado += total(p); dt += p.dt;
    if (p.muerto) { const l = deathCreditLoss(cr); cr -= l; perdido += l; hucha -= deathCreditLoss(hucha); }
    reloj += h.hall; j.reloj = reloj;
    for (const k of Object.keys(METAS) as Meta[]) if (ahorro[k] == null && hucha >= METAS[k].cr && dt >= METAS[k].dt) ahorro[k] = reloj / 60;
    tienda(); if (reloj > 3600) foto();
  }
  foto(); return { primera, ahorro, h1: h1! };
}
export function trayectos(v: Variante, n: number, horas: number, h: Hip = HIP, c: Cambios = {}, tanda = 0) {
  const ts = Array.from({ length: n }, (_, i) => trayecto(v, 4001 + (i + tanda * n) * 97, horas, h, c)), inf = (x: number | null | undefined) => x ?? Infinity;
  const via = (k: "rara" | "epica" | "legendaria") => { const m = new Map<string, number>(); for (const t of ts) { const q = t.primera[k]?.via; if (q) m.set(q, (m.get(q) ?? 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).map(([q, x]) => `${q} ${Math.round((100 * x) / n)} %`).slice(0, 2).join(", "); };
  const t = (k: "rara" | "epica" | "legendaria") => med(ts.map((x) => inf(x.primera[k]?.t)));
  return { v, n, horas, rara: t("rara"), epica: t("epica"), legendaria: t("legendaria"), leg1h: ts.filter((x) => x.h1.legendaria).length / n, viaEpica: via("epica"), viaLeg: via("legendaria"), viaRara: via("rara"),
    ahorro: Object.fromEntries((Object.keys(METAS) as Meta[]).map((k) => [k, med(ts.map((x) => inf(x.ahorro[k])))])) as Record<Meta, number>,
    h1: { cr: med(ts.map((x) => x.h1.cr)), saldo: med(ts.map((x) => x.h1.saldo)), perdido: med(ts.map((x) => x.h1.perdido)), armas: med(ts.map((x) => x.h1.armas)), compras: med(ts.map((x) => x.h1.compras)), nivel: med(ts.map((x) => x.h1.nivel)) } };
}

// ------------------------------------------------------------------------------------------------ salida
export const VARIANTES: Variante[] = [
  ...([0, 1, 2] as const).flatMap((d) => [4, 6, 8].map((r): Variante => ({ id: `raid-${r}-${d}`, nombre: `Incursión ${["normal", "difícil", "pesadilla"][d]}, ${r} salas`, modo: "raid", rooms: r, diff: d }))),
  ...[1, 2, 3].map((e): Variante => ({ id: `campaign-${e}`, nombre: `Campaña, etapa ${e}`, modo: "campaign", etapa: e })), { id: "campaign-3r", nombre: "Campaña, etapa 3 repetida", modo: "campaign", etapa: 3, repetida: true },
  { id: "survival", nombre: "Supervivencia", modo: "survival" }, { id: "defense", nombre: "Defensa del núcleo", modo: "defense" },
  { id: "shaft", nombre: "Ascensor (SHAFT//)", modo: "shaft" }, { id: "hunt", nombre: "Cacería del clon", modo: "hunt" },
];
export const CARRERAS: Variante[] = [
  ...["raid-6-0", "raid-6-1", "raid-4-2", "raid-6-2"].map((id) => VARIANTES.find((v) => v.id === id)!),
  { id: "campaign", nombre: "Campaña (etapas 1-3 en orden)", modo: "campaign" }, ...["survival", "defense", "shaft", "hunt"].map((id) => VARIANTES.find((v) => v.id === id)!),
];
const f0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString("es-ES", { useGrouping: "always" } as never) : "—"), f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1).replace(".", ",") : "—"), f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => `${Math.round(x * 100)} %`;
export const tiempo = (m: number, horas: number) => (!Number.isFinite(m) ? `>${horas} h` : m < 100 ? `${f1(m)} min` : `${f1(m / 60)} h`);
export const tabla = (cab: string[], filas: (string | number)[][]) => [`| ${cab.join(" | ")} |`, `|${cab.map(() => "---").join("|")}|`, ...filas.map((x) => `| ${x.join(" | ")} |`)].join("\n");
type P = ReturnType<typeof partidas>; type T = ReturnType<typeof trayectos>;
export const filaP = (x: P) => [x.v.nombre, x.v.modo === "survival" || x.v.modo === "defense" ? `oleada ${x.hito}` : x.v.modo === "shaft" ? `${pc(x.gana)} sale (planta ${x.hito})` : pc(x.gana), f1(x.min), f1(x.bajas), f1(x.bpm), f0(x.cr), `${f0(x.crP10)}–${f0(x.crP90)}`, f1(x.crMin), f0(x.partes.bajas), f0(x.partes.rachas), f0(x.partes.oleadas), f0(x.partes.objetivos), f0(x.partes.premio), f1(x.extraMin), f0(x.dt)];
export const CAB_P = ["Modo", "Éxito", "Min", "Bajas", "Bajas/min", "CR", "CR p10–p90", "CR/min", "de bajas", "de rachas", "fin de oleada", "objetivos", "premio", "Extra CR/min", "DT"];
export const filaA = (x: P) => [x.v.nombre, ...ORDEN.map((k) => f2(x.armas[k])), f1(x.armasTot), f1(x.armas100)];
export const CAB_A = ["Modo", "Blanca", "Verde", "Azul", "Morada", "Legendaria", "Total", "Armas del suelo por 100 bajas"];
export const filaT = (x: T) => [x.v.nombre, tiempo(x.rara, x.horas), tiempo(x.epica, x.horas), tiempo(x.legendaria, x.horas), pc(x.leg1h), x.viaEpica, x.viaLeg, f0(x.h1.cr), f0(x.h1.saldo), f0(x.h1.perdido), f0(x.h1.armas), x.h1.compras, x.h1.nivel];
export const CAB_T = ["Modo", "1.ª azul", "1.ª morada", "1.ª legendaria", "Leg. en 1 h", "Vía de la morada", "Vía de la legendaria", "CR ganados 1 h", "Saldo 1 h", "Perdido al morir 1 h", "Armas 1 h", "Compras 1 h", "Nivel 1 h"];
/** Solo la campaña y la cacería dan DT: en los demás modos la forja no llega nunca. */
const forja = (m: number, x: T) => (!Number.isFinite(m) && x.v.modo !== "campaign" && x.v.modo !== "hunt" ? "nunca (sin DT)" : tiempo(m, x.horas));
export const filaM = (x: T) => [x.v.nombre, ...(Object.keys(METAS) as Meta[]).map((k) => (METAS[k].dt ? forja(x.ahorro[k], x) : tiempo(x.ahorro[k], x.horas)))];
export const CAB_M = ["Modo", `Cápsula avanzada (${METAS.avanzada.cr})`, `Cápsula de élite (${METAS.elite.cr})`, `Forja a verde (${METAS.forjaPoco.cr}+${METAS.forjaPoco.dt} DT)`, `Forja a azul (${METAS.forjaRara.cr}+${METAS.forjaRara.dt} DT)`, `Forja a morada (${METAS.forjaEpica.cr}+${METAS.forjaEpica.dt} DT)`];

/** Propuestas (valor actual → propuesto), probadas en memoria. Ninguna está aplicada. */
export const PROPUESTAS: { id: string; texto: string; c: Cambios; en: string[] }[] = [
  { id: "P1", texto: "Legendaria al ganar en Pesadilla: 50 % siempre → 15 % (4 salas), 30 % (6), 50 % (8)", c: { raidLegendaria: { 4: 0.15, 6: 0.3, 8: 0.5 } }, en: ["raid-4-2", "raid-6-2", "raid-8-2"] },
  { id: "P2", texto: "DT fuera de la campaña: incursión 0 → 15/25/40 (× salas/6), oleada de supervivencia o defensa 0 → 3, planta del ascensor 0 → 3", c: { dtIncursion: [15, 25, 40], dtOleada: 3, dtPlanta: 3 }, en: ["raid-6-0", "raid-6-1", "raid-6-2", "survival", "defense", "shaft"] },
  { id: "P3", texto: "Premio de salida del ascensor con el +50 % de tensión", c: { pozoTension: true }, en: ["shaft"] },
  { id: "P4a", texto: "Defensa: premio por oleada 60 + 4·nivel → 40 + 2·nivel", c: { defensa: [40, 2] }, en: ["defense"] },
  { id: "P4b", texto: "P4a y rachas de la defensa ×1,2 → ×0,4", c: { defensa: [40, 2], rachaDefensa: 0.4 / 1.2 }, en: ["defense"] },
  { id: "P5a", texto: "Campaña: primera vez ×2 → ×1,5", c: { primeraVez: 1.5 }, en: ["campaign"] },
  { id: "P5b", texto: "P5a y créditos de los niveles −25 %", c: { primeraVez: 1.5, campana: 0.75 }, en: ["campaign"] },
  { id: "P6", texto: "Fin de oleada 25 → 40", c: { finOleada: 40 }, en: ["survival"] },
];
export const SENSIBILIDAD: [string, Partial<Hip>][] = [
  ["Base", {}], ["Ritmo un 33 % más rápido (×1,0, el de los retos)", { ritmo: 1 }], ["Ritmo un 50 % más lento (×2,25)", { ritmo: 2.25 }],
  ["Riesgo a la mitad", { riesgo: HIP.riesgo / 2 }], ["Riesgo al doble", { riesgo: HIP.riesgo * 2 }], ["Torretas flojas (tope ×2)", { torretasMax: 2 }], ["Recoge el 60 % del botín", { recoge: 0.6 }], ["Desguaza en vez de vender", { salida: "desguace" }], ["Sin tiempo de hall", { hall: 0 }],
];

/** Avisa si las líneas de main.ts copiadas en REPLICA ya no dicen lo mismo. */
export function replicaAlDia(): string[] {
  const src = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8");
  return ['{ rarity: "rara", cr: 1, xp: 0.3 }, { rarity: "epica", cr: 1.6, xp: 0.45 }, { rarity: "legendaria", cr: 2.4, xp: 0.6 }', 'D.rarity === "legendaria" && Math.random() < 0.5 ? "epica"', "(120 + 12 * inv.progress.level) * D.cr * k", "earn(400 + inv.progress.level * 10); inv.data += 30", "earn(60)", "dmode.wave * (60 + inv.progress.level * 4)", 'min === "epica" || Math.random() < 0.15', 'earn(r.credits, "")'].filter((x) => !src.includes(x));
}

function main() {
  for (const x of replicaAlDia()) console.error(`AVISO: main.ts ya no contiene «${x}»: revisa REPLICA en tools/sim-economia.ts`);
  const num = process.argv.slice(2).filter((x) => /^\d+$/.test(x)).map(Number), n = num[0] ?? 200, horas = num[1] ?? 10, out: string[] = [];
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const P = VARIANTES.map((v) => partidas(v, n)), T = CARRERAS.map((v) => trayectos(v, n, horas));
  out.push(`### A. ${n} partidas sueltas por modo (jugador de nivel 10)`, "", tabla(CAB_P, P.map(filaP)), "", `### B. Armas con las que se vuelve por partida (media de ${n})`, "", tabla(CAB_A, P.map(filaA)), "",
    `### C. ${n} trayectorias por modo desde partida nueva (medianas, hasta ${horas} h)`, "", tabla(CAB_T, T.map(filaT)), "", "### D. Tiempo hasta poder pagar cada mejora sin gastar en nada más (mediana)", "", tabla(CAB_M, T.map(filaM)), "");
  // E. El modelo del documento (economy.ts), tal cual, con los «extra» del documento y con los medidos
  const M = ([["Oleadas (0)", 0], ["Incursión (30)", 30], ["Cacería (45)", 45], ["Campaña (55)", 55]] as [string, number][]).map(([k, x]) => ({ k, s: summary(n, 60, { extraPerMinute: x }) })), s6 = summary(n * 5, 480);
  out.push(`### E. El modelo del documento (\`economy.ts\`), repetido hoy (${n} partidas de 1 h)`, "", tabla(["Modo (extra CR/min)", "1.ª azul", "1.ª morada", "Legendaria en 1 h", "Ganado", "Saldo", "Armas del suelo"], M.map(({ k, s }) => [k, f1(s.first.rara.any), f1(s.first.epica.any), pc(s.within.legendaria), f0(s.earned), f0(s.credits), s.pickups])), "", `Primera legendaria (${n * 5} partidas de 8 h de oleadas): mediana ${f1(s6.first.legendaria.any / 60)} h.`, "");
  // F. Contratos, reto diario y cadena semanal (no están en el documento): lo que ofrecen, con los generadores del juego
  const dias = Array.from({ length: n }, (_, i) => refreshContracts(null, new Date(2026, 0, 1 + i)).list), dia = media(dias.map((l) => l.filter((x) => x.period === "day").reduce((a, x) => a + x.reward, 0))), sem = media(dias.map((l) => l.filter((x) => x.period === "week").reduce((a, x) => a + x.reward, 0)));
  const ol = P.find((x) => x.v.id === "survival")!.hito;
  out.push(`### F. Ingresos por día que el documento no cuenta (máximo, ${n} fechas)`, "", tabla(["Fuente", "CR"], [["3 contratos diarios", f0(dia)], [`Reto diario (oleada ${ol})`, f0(dailyCredits(ol))], ["2 contratos semanales ÷ 7", f0(sem / 7)], [`Cadena semanal (${WEEK_CHAIN.length} etapas, ${WEEK_PRIZE.credits} CR y una ${WEEK_PRIZE.rarity}) ÷ 7`, f0(WEEK_PRIZE.credits / 7)], ["**Total por día**", f0(dia + dailyCredits(ol) + (sem + WEEK_PRIZE.credits) / 7)]]), "");
  let sens: { k: string; P: P[]; T: T[] }[] = [];
  if (!process.argv.includes("--sin-sens")) {
    const vp = ["raid-6-0", "raid-4-2", "campaign-2", "survival", "defense", "shaft", "hunt"].map((id) => VARIANTES.find((v) => v.id === id)!), vt = ["raid-6-0", "raid-4-2", "campaign", "survival", "defense", "shaft", "hunt"].map((id) => CARRERAS.find((v) => v.id === id)!), m = Math.min(n, 200);
    sens = SENSIBILIDAD.map(([k, d]) => ({ k, P: vp.map((v) => partidas(v, m, { ...HIP, ...d })), T: vt.map((v) => trayectos(v, m, horas, { ...HIP, ...d })) }));
    out.push(`### G. Sensibilidad: CR/min de partida`, "", tabla(["Supuesto", ...vp.map((v) => v.nombre)], sens.map((x) => [x.k, ...x.P.map((q) => f1(q.crMin))])), "", "### H. Sensibilidad: minutos hasta la 1.ª morada / 1.ª legendaria", "", tabla(["Supuesto", ...vt.map((v) => v.nombre)], sens.map((x) => [x.k, ...x.T.map((q) => `${tiempo(q.epica, horas)} / ${tiempo(q.legendaria, horas)}`)])), "", "### I. Sensibilidad: éxito (u oleada mediana) y bajas por minuto", "", tabla(["Supuesto", ...vp.map((v) => v.nombre)], sens.map((x) => [x.k, ...x.P.map((q) => `${q.v.modo === "survival" || q.v.modo === "defense" ? `ol. ${q.hito}` : pc(q.gana)} / ${f1(q.bpm)}`)])), "");
  }
  // J. Propuestas
  const antes = new Map<string, { P: P | null; T: T }>(), una = (id: string, c: Cambios) => { const vp = VARIANTES.find((v) => v.id === id), vt = CARRERAS.find((v) => v.id === id) ?? vp!; return { P: vp ? partidas(vp, n, HIP, c) : null, T: trayectos(vt, n, horas, HIP, c) }; };
  const filas = PROPUESTAS.flatMap((q) => q.en.map((id) => {
    if (!antes.has(id)) antes.set(id, una(id, {})); const a = antes.get(id)!, b = una(id, q.c), d = (x: string, y: string) => (x === y ? x : `${x} → **${y}**`), tt = (k: "epica" | "legendaria") => d(tiempo(a.T[k], horas), tiempo(b.T[k], horas));
    return [q.id, a.T.v.nombre, a.P && b.P ? d(f1(a.P.crMin), f1(b.P.crMin)) : "—", d(f0(a.T.h1.cr), f0(b.T.h1.cr)), tt("epica"), tt("legendaria"), d(pc(a.T.leg1h), pc(b.T.leg1h)), d(forja(a.T.ahorro.forjaRara, a.T), forja(b.T.ahorro.forjaRara, b.T))];
  }));
  out.push("### J. Propuestas probadas en memoria (antes → después)", "", ...PROPUESTAS.map((q) => `- **${q.id}.** ${q.texto}`), "", tabla(["Prop.", "Modo", "CR/min de partida", "CR ganados 1 h", "1.ª morada", "1.ª legendaria", "Leg. en 1 h", "Forja a azul pagable"], filas), "");
  const F = P.reduce((a, x) => ({ small: a.small + x.fuentes.small, normal: a.normal + x.fuentes.normal, big: a.big + x.fuentes.big, boss: a.boss + x.fuentes.boss }), { small: 0, normal: 0, big: 0, boss: 0 }), todas = F.small + F.normal + F.big + F.boss;
  out.push("### K. Tamaño de los enemigos que salen (todas las partidas de A)", "", tabla(["Pequeño (3 CR)", "Normal (5 CR)", "Grande no jefe (15 CR)", "Jefe (40 CR)"], [[F.small, F.normal, F.big, F.boss].map((x) => `${f0(x)} (${f1((100 * x) / todas)} %)`)]), "");
  if (!process.argv.includes("--sin-sens")) { // cuánto baila cada mediana por puro azar
    const tandas = CARRERAS.map((v) => Array.from({ length: 5 }, (_, k) => trayectos(v, n, horas, HIP, {}, k))), ab = (xs: number[], f: (x: number) => string) => `${f(Math.min(...xs))} – ${f(Math.max(...xs))}`, h = (x: number) => tiempo(x, horas);
    out.push(`### L. Ruido: mínimo y máximo de la mediana en 5 tandas de ${n} trayectorias con otras semillas`, "", tabla(["Modo", "1.ª azul", "1.ª morada", "1.ª legendaria", "Leg. en 1 h", "CR ganados 1 h"], tandas.map((t) => [t[0].v.nombre, ab(t.map((x) => x.rara), h), ab(t.map((x) => x.epica), h), ab(t.map((x) => x.legendaria), h), ab(t.map((x) => x.leg1h), pc), ab(t.map((x) => x.h1.cr), f0)])), "");
  }
  const md = out.join("\n"); if (arg("--md")) writeFileSync(arg("--md")!, md + "\n"); else console.log(md);
  if (arg("--json")) writeFileSync(arg("--json")!, JSON.stringify({ n, horas, HIP, P, T, F, sens }, null, 1));
}
if (!process.env.VITEST) main(); // (importado desde un test: no imprime nada)
