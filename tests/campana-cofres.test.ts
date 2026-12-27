// Cofres autorados de los niveles a mano (etapas 2 y 5): `toCampaignLevel` lleva sala de combate y rareza (sin llave) y
// `setupCampaign` los coloca en SU sala con SU rareza y desbloqueados; los niveles sin cofre en sala de combate
// conservan el cofre aleatorio del plan. Se llega al setupCampaign real montando Raid con el DOM falso (como desafios-mano).
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { CampaignRun } from "../src/game/campaignrun";
import { campaignRaidMap, generateLevel, planLevel, validateLevels, type CampaignLevel } from "../src/game/campaign";
import { HAND_LEVELS, combatRooms, toCampaignLevel } from "../src/game/procnetlevels";
import { RARITIES } from "../src/weapons/generator";

const SEEDS = [7, 41, 123]; // 3 semillas por nivel (varias semillas por etapa y nivel)

interface StubDummy { alive: boolean; kind: { key: string; boss: boolean; top: number; scale: number }; group: THREE.Group; center: THREE.Vector3; layers: { value: number; max: number }[]; chase: null; damage(n: number): void }
function mkMobs() {
  const list: StubDummy[] = [];
  return {
    list, stop() {}, hitPlayer() {}, tropa: (k: string) => k,
    spawnAt(kind: string, at: THREE.Vector3) {
      const g = new THREE.Group(); g.position.copy(at);
      const d: StubDummy = {
        alive: true, kind: { key: kind, boss: false, top: 1.8, scale: 1 }, group: g, center: new THREE.Vector3(at.x, 1, at.z),
        layers: [{ value: 10, max: 10 }], chase: null,
        damage(n: number) { if (n > 0) { d.layers[0].value = 0; d.alive = false; } },
      };
      list.push(d); return d;
    },
  };
}
interface Estado { room: { i: number; kind: string; cx: number; cz: number; w: number; d: number }; chest?: THREE.Group }

/** Monta la campaña de verdad (startCampaign → build → setupCampaign) sin navegador. */
function build(L: CampaignLevel, seed: number) {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [], abiertos: THREE.Vector3[] = [];
  const hooks: RaidHooks = {
    mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {},
    onChest(at) { abiertos.push(at); }, announce() {},
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  const run = new CampaignRun(L, planLevel(L, seed));
  raid.startCampaign(run, seed);
  const states = (raid as unknown as { states: Estado[] }).states;
  const sueltos = (raid as unknown as { sueltos: THREE.Group[] }).sueltos;
  return { raid, run, states, sueltos, abiertos };
}
/** setupCampaign real sobre el mapa de campaña ya preparado, sin montar mallas (barrido rápido de semillas). */
function setup(L: CampaignLevel, seed: number) {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [];
  const hooks: RaidHooks = { mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} };
  const raid = new Raid(new THREE.Scene(), hooks), plan = planLevel(L, seed), map = campaignRaidMap(seed, L, plan);
  const states = map.rooms.map((room): Estado => ({ room, started: false, cleared: false, queue: [], spawnT: 0, second: [], t: 0, barriers: [], mobs: [] } as unknown as Estado));
  (raid as unknown as { states: Estado[] }).states = states;
  const run = new CampaignRun(L, plan);
  (raid as unknown as { setupCampaign(run: CampaignRun): void }).setupCampaign(run);
  const sueltos = (raid as unknown as { sueltos: THREE.Group[] }).sueltos;
  return { raid, states, sueltos };
}
/** Las mismas salas de combate que usa setupCampaign (fight/boss, sin la salida). */
function fightsOf(states: Estado[], L: CampaignLevel): Estado[] {
  const path = states.filter((s) => s.room.kind === "fight" || s.room.kind === "boss" || (s.room.kind === "start" && s.room.i > 0)).sort((a, b) => a.room.i - b.room.i);
  return L.objectives.some((o) => o.type === "boss") ? path : path.slice(0, -1);
}
const accentOf = (rarity: CampaignLevel["reward"]["rarity"]) => parseInt(RARITIES.find((x) => x.id === rarity)!.color.slice(1), 16);
const baseLevel = (extra: Partial<CampaignLevel>): CampaignLevel => ({
  id: "e2-l3", theme: "foundry", rooms: 3, difficulty: 1, mod: null,
  objectives: [{ type: "clear" }, { type: "extract" }],
  reward: { credits: 300, rarity: "poco", firstBonus: 2 }, kind: "normal", ...extra,
});

describe("campaña: cofres autorados de los niveles a mano (etapas 2 y 5)", () => {
  it("transporte: lista chests con sala de combate (1..rooms) y rareza, sin llave; los generados no llevan el campo", () => {
    let autorados = 0, sinSala = 0, conLlave23 = 0, conLlaveTotal = 0;
    for (const h of HAND_LEVELS) {
      const L = toCampaignLevel(h), rooms = combatRooms(h);
      const esperados = h.chests.flatMap((c) => { const i = rooms.indexOf(c.room); return i >= 0 ? [{ room: i + 1, rarity: c.rarity }] : []; });
      expect(L.chests ?? [], h.id).toEqual(esperados);
      for (const c of L.chests ?? []) expect(Object.keys(c).sort(), `${h.id}: sala y rareza, sin llave`).toEqual(["rarity", "room"]);
      conLlaveTotal += h.chests.filter((c) => c.key).length;
      if (h.e === 2 || h.e === 5) {
        autorados += esperados.length; sinSala += h.chests.length - esperados.length;
        conLlave23 += h.chests.filter((c) => c.key).length;
        // (el chestRoom de la rebanada 1 sigue puesto y coincide con el primer cofre de la lista)
        expect(L.chestRoom, h.id).toBe(esperados[0]?.room);
      }
    }
    expect(autorados).toBe(12); // 8 de etapa 2 y 4 de etapa 3 caen en sala de combate
    expect(sinSala).toBe(8); // cf/st/sec/b3: salas que no existen en el mapa generado de campaña
    expect(conLlave23).toBe(0); // ningún cofre autorado de etapas 2–3 lleva llave
    expect(conLlaveTotal).toBe(1); // solo el de e1-l8 (key ámbar), que viaja sin llave
    // Niveles generados por semilla: discriminador intacto (sin chests ni chestRoom)
    for (const [e, n, s] of [[2, 3, 7], [4, 5, 1], [10, 9, 3]] as const) {
      const G = generateLevel(e, n, s);
      expect(G.chests, `e${e}-l${n}`).toBeUndefined();
      expect(G.chestRoom).toBeUndefined();
    }
    // e1-l8: el cofre único con llave del HandLevel viaja con su sala y rareza, pero sin `key`
    const l18 = HAND_LEVELS.find((h) => h.id === "e1-l8")!;
    expect(l18.chests).toEqual([{ room: "c1", rarity: "rara", key: "ambar" }]);
    expect(toCampaignLevel(l18).chests).toEqual([{ room: combatRooms(l18).indexOf("c1") + 1, rarity: "rara" }]);
  });

  it("colocación: cada cofre autorado en SU sala, con SU rareza y desbloqueado; sin lista sigue el cofre aleatorio del plan (3 semillas × 20 niveles)", () => {
    let conAutorado = 0, colocados = 0, sinLista = 0;
    for (const h of HAND_LEVELS.filter((l) => l.e === 2 || l.e === 5)) {
      const L = toCampaignLevel(h);
      for (const seed of SEEDS) {
        const at = `${h.id} s${seed}`, c = setup(L, seed), fights = fightsOf(c.states, L);
        expect(fights, `${at}: salas de combate`).toHaveLength(L.rooms);
        const enSalas = fights.flatMap((st, k) => (st.chest ? [{ st, k, chest: st.chest }] : []));
        expect(c.sueltos, `${at}: sin cofres sueltos inesperados`).toHaveLength(0);
        if (L.chests?.length) {
          conAutorado++;
          expect(enSalas, `${at}: un cofre por cofre autorado`).toHaveLength(L.chests.length);
          for (const a of L.chests) {
            const st = fights[a.room - 1], ch = st.chest;
            expect(ch, `${at}: cofre en la sala autorada ${a.room}`).toBeTruthy();
            expect(ch!.userData.campaign, `${at}: cofre de campaña`).toBe(true);
            expect(ch!.userData.rarity, `${at}: rareza autorada`).toBe(a.rarity);
            expect(ch!.userData.accent, `${at}: acento de la rareza`).toBe(accentOf(a.rarity));
            expect(ch!.userData.locked, `${at}: desbloqueado`).toBeFalsy();
            // dentro de su sala (esquina, como el cofre del plan)
            const r = st.room;
            expect(Math.abs(ch!.position.x - (RAID_ORIGIN.x + r.cx)), `${at}: dentro de la sala (x)`).toBeLessThan(r.w / 2);
            expect(Math.abs(ch!.position.z - (RAID_ORIGIN.z + r.cz)), `${at}: dentro de la sala (z)`).toBeLessThan(r.d / 2);
            colocados++;
          }
          // la lista manda: ninguna sala sin cofre autorado recibe además el del plan
          expect(enSalas.every((e) => L.chests!.some((x) => x.room === e.k + 1)), `${at}: sin cofre extra del plan`).toBe(true);
        } else {
          sinLista++;
          // Comportamiento actual: 1 cofre aleatorio en la sala del plan (0xffd040, sin rareza autorada)
          const planRoom = Math.min(fights.length - 1, planLevel(L, seed).chestRoom - 1);
          expect(enSalas, `${at}: solo el cofre del plan`).toHaveLength(1);
          const ch = enSalas[0].chest, st = enSalas[0].st;
          expect(enSalas[0].k, `${at}: sala del cofre del plan`).toBe(planRoom);
          expect(ch.userData.campaign, `${at}: cofre de campaña`).toBe(true);
          expect(ch.userData.rarity, `${at}: sin rareza autorada`).toBeUndefined();
          expect(ch.userData.accent, `${at}: acento de siempre`).toBe(0xffd040);
          expect(ch.userData.locked, `${at}: desbloqueado`).toBeFalsy();
          expect(st.chest).toBe(ch);
        }
        c.raid.end();
      }
    }
    expect(conAutorado).toBe(12 * SEEDS.length); expect(colocados).toBe(12 * SEEDS.length); expect(sinLista).toBe(8 * SEEDS.length);
  });

  it("por startCampaign de verdad (build + setupCampaign): niveles a mano con y sin lista colocan igual que el barrido", () => {
    for (const id of ["e2-l3", "e5-l3", "e5-l7"]) {
      const h = HAND_LEVELS.find((x) => x.id === id)!, L = toCampaignLevel(h), seed = 7, c = build(L, seed), fights = fightsOf(c.states, L);
      const enSalas = fights.flatMap((st, k) => (st.chest ? [{ k, chest: st.chest }] : []));
      if (L.chests?.length) {
        expect(enSalas, `${id}: un cofre`).toHaveLength(1);
        expect(enSalas[0].k, `${id}: sala autorada`).toBe(L.chests[0].room - 1);
        expect(enSalas[0].chest.userData.rarity, `${id}: rareza autorada`).toBe(L.chests[0].rarity);
        expect(enSalas[0].chest.userData.accent, `${id}: acento`).toBe(accentOf(L.chests[0].rarity));
        expect(enSalas[0].chest.userData.locked, `${id}: desbloqueado`).toBeFalsy();
      } else {
        expect(enSalas, `${id}: cofre del plan`).toHaveLength(1);
        expect(enSalas[0].k, `${id}: sala del plan`).toBe(Math.min(fights.length - 1, planLevel(L, seed).chestRoom - 1));
        expect(enSalas[0].chest.userData.rarity, `${id}: sin rareza autorada`).toBeUndefined();
        expect(enSalas[0].chest.userData.accent, `${id}: acento de siempre`).toBe(0xffd040);
      }
      c.raid.end();
    }
  });

  it("la lista manda sobre chestRoom: aunque el plan fije otra sala, no se coloca el cofre del plan", () => {
    const L = baseLevel({ chestRoom: 2, chests: [{ room: 1, rarity: "epica" }, { room: 3, rarity: "legendaria" }] });
    const seed = 7, c = build(L, seed), fights = fightsOf(c.states, L);
    expect(planLevel(L, seed).chestRoom).toBe(2); // (el plan respeta chestRoom; setupCampaign no lo usa si hay lista)
    expect(fights).toHaveLength(3);
    expect(fights[0].chest?.userData.rarity).toBe("epica");
    expect(fights[0].chest?.userData.accent).toBe(accentOf("epica"));
    expect(fights[1].chest).toBeUndefined(); // (ni el del plan en la sala 2)
    expect(fights[2].chest?.userData.rarity).toBe("legendaria");
    expect(fights[2].chest?.userData.accent).toBe(accentOf("legendaria"));
    for (const st of fights) if (st.chest) { expect(st.chest.userData.locked).toBeFalsy(); expect(st.chest.userData.campaign).toBe(true); }
    expect(c.sueltos).toHaveLength(0);
    c.raid.end();
  });

  it("varios cofres autorados en la misma sala: el primero en st.chest y los demás por ponCofre (desbloqueados, sala y rareza)", () => {
    const L = baseLevel({ chests: [{ room: 1, rarity: "poco" }, { room: 1, rarity: "rara" }] });
    const c = build(L, 7), fights = fightsOf(c.states, L), st = fights[0];
    expect(st.chest?.userData.rarity).toBe("poco");
    expect(c.sueltos).toHaveLength(1);
    const extra = c.sueltos[0];
    expect(extra.userData.rarity).toBe("rara");
    expect(extra.userData.accent).toBe(accentOf("rara"));
    expect(extra.userData.sala).toBe(st.room.i);
    expect(extra.userData.locked).toBe(false);
    expect(extra.getObjectByName("lamp")).toBeTruthy();
    expect(Math.abs(extra.position.x - (RAID_ORIGIN.x + st.room.cx))).toBeLessThan(st.room.w / 2);
    expect(extra.position.distanceTo(st.chest!.position)).toBeGreaterThan(1); // (sin solaparse con el primero)
    // posición: sala con sx = 1 (lado +x); el 1.º queda en la esquina de siempre y el 2.º se separa hacia DENTRO, no al muro
    const r = st.room, cx = RAID_ORIGIN.x + r.cx, mitad = r.w / 2 - 1.6;
    expect(r.i % 2, "sala con sx = 1").toBe(1);
    expect(st.chest!.position.x - cx).toBeCloseTo(mitad, 5); // (n = 0: idéntico al cofre del plan)
    expect(extra.position.x - cx).toBeCloseTo(mitad - 1.6, 5); // (hacia el centro)
    expect(Math.abs(extra.position.x - cx)).toBeLessThan(mitad); // (estrictamente dentro, no en el plano del muro)
    c.raid.end();
  });

  it("varios cofres en sala con sx = -1 (lado -x): el 2.º también va hacia dentro y el 1.º queda idéntico", () => {
    const L = baseLevel({ chests: [{ room: 2, rarity: "poco" }, { room: 2, rarity: "rara" }] });
    const c = build(L, 7), fights = fightsOf(c.states, L), st = fights[1], r = st.room, cx = RAID_ORIGIN.x + r.cx, mitad = r.w / 2 - 1.6;
    expect(r.i % 2, "sala con sx = -1").toBe(0);
    expect(c.sueltos).toHaveLength(1);
    expect(st.chest!.position.x - cx).toBeCloseTo(-mitad, 5);
    expect(c.sueltos[0].position.x - cx).toBeCloseTo(-(mitad - 1.6), 5);
    expect(Math.abs(c.sueltos[0].position.x - cx)).toBeLessThan(mitad);
    c.raid.end();
  });

  it("validateLevels valida chests: sala entera en 1..rooms y rareza del set del proyecto; rechaza fuera de rango y rareza inválida", () => {
    const ok = baseLevel({ chests: [{ room: 1, rarity: "poco" }, { room: 3, rarity: "legendaria" }] });
    expect(validateLevels([ok])).toEqual([]);
    const cases: [string, Partial<CampaignLevel>, string][] = [
      ["e2-bad-room0", { chests: [{ room: 0, rarity: "poco" }] }, "cofre en sala 0"],
      ["e2-bad-room4", { chests: [{ room: 4, rarity: "poco" }] }, "cofre en sala 4"],
      ["e2-bad-room-frac", { chests: [{ room: 1.5, rarity: "poco" }] }, "cofre en sala 1.5"],
      ["e2-bad-rarity", { chests: [{ room: 2, rarity: "mitica" as never }] }, "rareza de cofre mitica"],
    ];
    for (const [id, extra, msg] of cases) {
      const err = validateLevels([baseLevel({ id, ...extra })]);
      expect(err, id).toHaveLength(1);
      expect(err[0], id).toContain(msg);
    }
    // los niveles actuales (HandLevel de etapas 1–3 transportados; generados no llevan el campo) siguen válidos
    expect(validateLevels(HAND_LEVELS.filter((h) => h.e <= 3).map(toCampaignLevel))).toEqual([]);
    for (const seed of [1, 7, 42]) expect(validateLevels(Array.from({ length: 10 }, (_, n) => generateLevel(4, n + 1, seed)))).toEqual([]);
  });

  it("cofre autorado con llave (e1-l8, key ámbar): se coloca desbloqueado y con su rareza; la llave no viaja", () => {
    const h = HAND_LEVELS.find((x) => x.id === "e1-l8")!, L = toCampaignLevel(h), room = combatRooms(h).indexOf("c1") + 1;
    const c = build(L, 7), fights = fightsOf(c.states, L), ch = fights[room - 1].chest;
    expect(ch, "cofre en su sala").toBeTruthy();
    expect(ch!.userData.rarity).toBe("rara");
    expect(ch!.userData.locked).toBeFalsy(); // (no queda bloqueado sin llave: trampa permanente)
    // y se abre de verdad al pasar cerca (cofresTick lo abre; no está locked)
    c.raid.update(0.016, ch!.position.clone());
    expect(ch!.userData.open).toBe(true);
    expect(c.abiertos.length).toBeGreaterThan(0);
    c.raid.end();
  });

  it("niveles generados por semilla (sin lista): conservan el cofre aleatorio del plan en la sala que toca", () => {
    for (const [e, n] of [[4, 3], [5, 10]] as const) for (const seed of SEEDS) {
      const L = generateLevel(e, n, seed), at = `e${e}-l${n} s${seed}`, c = build(L, seed), fights = fightsOf(c.states, L);
      const enSalas = fights.flatMap((st, k) => (st.chest ? [{ k, chest: st.chest }] : []));
      const planRoom = Math.min(fights.length - 1, planLevel(L, seed).chestRoom - 1);
      expect(enSalas, `${at}: un cofre del plan`).toHaveLength(1);
      expect(enSalas[0].k, `${at}: sala del plan`).toBe(planRoom);
      expect(enSalas[0].chest.userData.rarity, `${at}: sin rareza autorada`).toBeUndefined();
      expect(enSalas[0].chest.userData.accent, `${at}: acento de siempre`).toBe(0xffd040);
      expect(c.sueltos, `${at}: sin sueltos`).toHaveLength(0);
      c.raid.end();
    }
  });
});
