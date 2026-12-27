// Identidad de salas de los niveles a mano (etapas 2 y 5): el objetivo y la tropa de cada sala de combate quedan en SU
// sala autorada (planLevel + prepareCampaignMap), sin huecos al azar. Datos puros: sin navegador ni three.
import { describe, expect, it } from "vitest";
import { campaignRaidMap, generateLevel, planLevel, type CampaignLevel, type Objective } from "../src/game/campaign";
import { HAND_LEVELS, combatRooms, toCampaignLevel, type HandLevel, type HandObjective } from "../src/game/procnetlevels";
import { applyEliteMix } from "../src/game/elitevariants";

const SEEDS = Array.from({ length: 8 }, (_, i) => i * 37 + 5); // 8 semillas por etapa y nivel
const inRoomObjectives = (h: HandLevel) => h.objectives.filter((o) => o.type !== "extract");
const authoredObjective = (h: HandLevel, id: string): HandObjective | null => inRoomObjectives(h).find((o) => o.room === id) ?? null;
const sinSala = ({ room: _room, ...o }: HandObjective): Objective => o as Objective;
/** Tropa esperada de una sala de combate NO jefe: la autorada de ESA sala con las reglas fijas de prepareCampaignMap
 *  (eliminate pone su objetivo, hack/destroy recorta al 55 %, fuera warden y variantes de élite de la etapa). */
function tropaEsperada(h: HandLevel, k: number, L: CampaignLevel): string[] {
  const id = combatRooms(h)[k], r = h.rooms.find((x) => x.id === id)!, o = authoredObjective(h, id);
  let e = [...r.enemies];
  if (o?.type === "eliminate") e = [o.target ?? "commander", ...e.filter((x) => x !== "commander")];
  if (o?.type === "hack" || o?.type === "destroy") e = e.slice(0, Math.ceil(e.length * 0.55));
  e = e.filter((x) => x !== "warden");
  e = applyEliteMix(e, h.e, k);
  if (o?.type === "eliminate") e[0] = o.target ?? "commander";
  // (tipo «duel»: la sala central de combate baja a un élite y dos acompañantes, línea 463 de campaign.ts)
  if ((L.kind ?? "normal") === "duel" && k === Math.floor(L.rooms / 2)) e = [o?.type === "eliminate" ? o.target ?? "commander" : "cyberelite", "cyberpistol", "cyberpistol"];
  return e;
}

describe("campaña: identidad de salas de los niveles a mano (etapas 2 y 5)", () => {
  for (const e of [2, 5]) {
    it(`etapa ${e}: cada objetivo y la tropa de cada sala quedan en su sala autorada (${SEEDS.length} semillas × 10 niveles)`, () => {
      let salas = 0, conObjetivo = 0, exactas = 0, recortadas = 0;
      for (const h of HAND_LEVELS.filter((l) => l.e === e)) {
        const L = toCampaignLevel(h), orden = combatRooms(h);
        expect(orden, h.id).toHaveLength(L.rooms);
        expect(inRoomObjectives(h).map((o) => o.room), `${h.id}: una sala por objetivo`).toHaveLength(new Set(inRoomObjectives(h).map((o) => o.room)).size);
        for (const seed of SEEDS) {
          const plan = planLevel(L, seed), map = campaignRaidMap(seed, L, plan);
          // (tras prepareCampaignMap: las salas de combate son fight/boss en orden de recorrido; la salida es kind "start")
          const fightRooms = map.rooms.filter((r) => r.kind === "fight" || r.kind === "boss").sort((a, b) => a.i - b.i);
          expect(fightRooms, `${h.id} s${seed}: salas de combate en el mapa`).toHaveLength(L.rooms);
          for (let k = 0; k < L.rooms; k++) {
            const id = orden[k], authored = h.rooms.find((r) => r.id === id)!, O = authoredObjective(h, id);
            const planRoom = plan.rooms.find((r) => r.room === k + 1)!, mapRoom = fightRooms[k];
            const at = `${h.id} s${seed} sala ${k + 1} (${id})`;
            salas++;
            // (a) el objetivo está en su sala autorada (plan y mapa)
            expect(planRoom.objective, `${at}: objetivo`).toEqual(O ? sinSala(O) : null);
            if (O) {
              conObjetivo++;
              if (O.type === "boss") {
                expect(mapRoom.kind, `${at}: sala de jefe`).toBe("boss");
                expect(mapRoom.enemies[0], `${at}: jefe`).toBe(O.boss);
                continue; // (la escolta del jefe no es a mano: la añade la regla del jefe, línea 434)
              }
              expect(mapRoom.kind, at).toBe("fight");
              expect(mapRoom.goal, `${at}: sala sellada con objetivo`).toBe("purge");
              expect(mapRoom.sealed, `${at}: sellada`).toBe(true);
            } else expect(mapRoom.kind, at).toBe("fight");
            // (b) la tropa de ESA sala es la autorada de esa sala (con las reglas fijas del objetivo de esa sala)
            const want = tropaEsperada(h, k, L);
            expect(mapRoom.enemies.length, `${at}: recuento por sala`).toBe(want.length);
            expect(mapRoom.enemies, `${at}: tropa por sala`).toEqual(want);
            const regla = (O && ["hack", "destroy", "eliminate"].includes(O.type)) || ((L.kind ?? "normal") === "duel" && k === Math.floor(L.rooms / 2));
            if (!regla) {
              exactas++;
              expect(mapRoom.enemies.length, `${at}: recuento = autorado`).toBe(authored.enemies.length);
            } else recortadas++;
          }
          // Cofre: si el autorado cae en una sala de combate, el plan lo fija a esa sala (no al azar).
          expect(plan.chestRoom, `${h.id} s${seed}: cofre`).toBe(L.chestRoom ?? plan.chestRoom);
          if (L.chestRoom !== undefined) expect(plan.chestRoom, `${h.id} s${seed}: cofre autorado`).toBe(L.chestRoom);
          expect(plan.chestRoom).toBeGreaterThanOrEqual(1); expect(plan.chestRoom).toBeLessThanOrEqual(L.rooms);
        }
      }
      // (las salas con hack/destroy/eliminate recortan o inyectan objetivo por regla fija: 437/439 de campaign.ts)
      expect(salas).toBeGreaterThan(0); expect(conObjetivo).toBeGreaterThan(0); expect(exactas).toBeGreaterThan(recortadas);
    });
  }

  it("cofre autorado: en sala de combate queda fijo (chestRoom y lista chests); en sala no-combate (cf/st/sec/b3, sin sala en el mapa) sigue aleatorio", () => {
    let fijos = 0, pendientes = 0;
    for (const h of HAND_LEVELS.filter((l) => l.e === 2 || l.e === 5)) {
      const L = toCampaignLevel(h), rooms = combatRooms(h), c = h.chests[0]?.room;
      if (c && rooms.includes(c)) { fijos++; expect(L.chestRoom, h.id).toBe(rooms.indexOf(c) + 1); expect(L.chests, h.id).toEqual([{ room: rooms.indexOf(c) + 1, rarity: h.chests[0].rarity }]); for (const s of SEEDS) expect(planLevel(L, s).chestRoom, `${h.id} s${s}`).toBe(L.chestRoom); }
      else { pendientes++; expect(L.chestRoom, h.id).toBeUndefined(); expect(L.chests, h.id).toBeUndefined(); for (const s of SEEDS) { const p = planLevel(L, s).chestRoom; expect(p).toBeGreaterThanOrEqual(1); expect(p).toBeLessThanOrEqual(L.rooms); } }
    }
    expect(fijos).toBeGreaterThan(0); expect(pendientes).toBeGreaterThan(0);
  });

  it("niveles generados por semilla: sin identidad autorada, siguen con huecos y cofre al azar (no cambia el generador)", () => {
    for (const [e, n] of [[2, 3], [4, 5], [8, 9]] as const) {
      const L = generateLevel(e, n, 1);
      expect(L.objectiveRooms).toBeUndefined(); expect(L.chestRoom).toBeUndefined();
      const planes = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(planLevel(L, s).rooms.map((r) => r.objective?.type ?? "-")) + ":" + planLevel(L, s).chestRoom));
      expect(planes.size, `e${e}-l${n}: el plan generado varía con la semilla`).toBeGreaterThan(1);
    }
    // Los niveles a mano de etapa 1 (que en juego van por startLugar/data/niveles) también transportan su identidad.
    const L1 = toCampaignLevel(HAND_LEVELS[0]);
    expect(L1.rooms).toBe(3);
    expect(L1.objectiveRooms).toEqual([1, 2]);
    expect(planLevel(L1, 7).rooms.map((r) => r.objective?.type ?? null)).toEqual(["clear", "hack", null]);
  });
});
