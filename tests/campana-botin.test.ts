// Campaña etapas 2–3 (rebanada 3): rareza autorada del cofre → contenido del botín, botín escrito HandLoot y
// herencia del cofre de la sala secreta. Monta Raid de verdad con el DOM falso (como campana-cofres).
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { CampaignRun } from "../src/game/campaignrun";
import { campaignRaidMap, planLevel, type CampaignLevel } from "../src/game/campaign";
import type { RarityId } from "../src/weapons/types";
import { RARITIES } from "../src/weapons/generator";

const SEEDS = [7, 41, 123];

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
interface Estado { room: { i: number; kind: string; cx: number; cz: number; w: number; d: number }; chest?: THREE.Group; loot?: unknown[] }

/** Monta la campaña de verdad (startCampaign → build → setupCampaign) sin navegador. */
function build(L: CampaignLevel, seed: number, onChest?: (at: THREE.Vector3, rarity?: RarityId) => void) {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [];
  const hooks: RaidHooks = {
    mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {},
    onChest: onChest ?? (() => {}), announce() {},
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  const run = new CampaignRun(L, planLevel(L, seed));
  raid.startCampaign(run, seed);
  const states = (raid as unknown as { states: Estado[] }).states;
  const sueltos = (raid as unknown as { sueltos: THREE.Group[] }).sueltos;
  return { raid, run, states, sueltos };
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
const fightsOf = (states: Estado[], L: CampaignLevel): Estado[] => {
  const path = states.filter((s) => s.room.kind === "fight" || s.room.kind === "boss" || (s.room.kind === "start" && s.room.i > 0)).sort((a, b) => a.room.i - b.room.i);
  return L.objectives.some((o) => o.type === "boss") ? path : path.slice(0, -1);
};
const accentOf = (rarity: RarityId) => parseInt(RARITIES.find((x) => x.id === rarity)!.color.slice(1), 16);
const baseLevel = (extra: Partial<CampaignLevel>): CampaignLevel => ({
  id: "e2-l3", theme: "foundry", rooms: 3, difficulty: 1, mod: null,
  objectives: [{ type: "clear" }, { type: "extract" }],
  reward: { credits: 300, rarity: "poco", firstBonus: 2 }, kind: "normal", ...extra,
});

describe("campaña: rareza autorada del cofre manda en el contenido del botín (rebanada 3A)", () => {
  it("al abrir un cofre autorado, onChest recibe la rareza autorada; sin rareza autorada recibe undefined", () => {
    const L = baseLevel({ chests: [{ room: 1, rarity: "rara" }, { room: 2, rarity: "epica" }] });
    const llamadas: { at: THREE.Vector3; rarity?: RarityId }[] = [];
    const c = build(L, 7, (at, rarity) => llamadas.push({ at, rarity })), fights = fightsOf(c.states, L);
    expect(fights).toHaveLength(3);
    for (const k of [0, 1]) {
      const ch = fights[k].chest!;
      expect(ch, `cofre en sala ${k + 1}`).toBeTruthy();
      c.raid.update(0.016, ch.position.clone());
      expect(ch.userData.open, `cofre ${k + 1} abierto`).toBe(true);
    }
    expect(llamadas.map((x) => x.rarity)).toEqual(["rara", "epica"]);
    for (const l of llamadas) expect(l.at).toBeInstanceOf(THREE.Vector3);
    c.raid.end();
  });

  it("varios cofres autorados en la misma sala (st.chest y suelto) pasan cada uno su rareza", () => {
    const L = baseLevel({ chests: [{ room: 1, rarity: "poco" }, { room: 1, rarity: "rara" }] });
    const rar: (RarityId | undefined)[] = [];
    const c = build(L, 7, (_at, rarity) => rar.push(rarity)), st = fightsOf(c.states, L)[0];
    expect(st.chest?.userData.rarity).toBe("poco");
    expect(c.sueltos).toHaveLength(1);
    c.raid.update(0.016, st.chest!.position.clone());
    c.raid.update(0.016, c.sueltos[0].position.clone());
    expect(rar).toEqual(["poco", "rara"]);
    c.raid.end();
  });

  it("cofre del plan (sin rareza autorada): onChest sigue recibiendo sin rareza", () => {
    const L = baseLevel({}), llamadas: (RarityId | undefined)[] = [];
    const c = build(L, 7, (_at, rarity) => llamadas.push(rarity)), fights = fightsOf(c.states, L);
    const ch = fights.flatMap((st) => (st.chest ? [st.chest] : []))[0];
    expect(ch.userData.rarity).toBeUndefined();
    c.raid.update(0.016, ch.position.clone());
    expect(llamadas).toEqual([undefined]);
    c.raid.end();
  });

  it("cableado en main.ts: dropLoot acepta rareza forzada y salta la banda de pesos de loot.rarity; el resto del camino queda igual", () => {
    const norm = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8").replace(/\s+/g, " ");
    expect(norm).toMatch(/function dropLoot\(source: LootSource, at: THREE\.Vector3, force = false, forcedRarity\?: RarityId\)/);
    expect(norm).toContain("const dropped = forcedRarity ?? (force ? loot.rarity(source) : loot.kill(source, gameTime, onGround));");
    expect(norm).toContain('onChest: (at, rarity) =>');
    expect(norm).toContain('dropLoot("big", at.clone().add(new THREE.Vector3((i - 0.5) * 0.8, 0, 0)), true, rarity)');
    // el resto de dropLoot[big] no cambia con rareza forzada
    expect(norm).toContain("const rarity = tensionLootRarity(dropped, Math.random(), tensionModeNow());");
    expect(norm).toContain("if (Math.random() < 0.12)");
    expect(norm).toContain("if (Math.random() < 0.2)");
    expect(norm).toContain("if (Math.random() < 0.15)");
    expect(norm).toContain("if (Math.random() < 0.1)");
    expect(norm).toContain("soltarArma(rarity, at, a);");
  });
});
