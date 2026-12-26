// Campaña etapas 2–3 (rebanada 3): rareza autorada del cofre → contenido del botín, botín escrito HandLoot y
// herencia del cofre de la sala secreta. Monta Raid de verdad con el DOM falso (como campana-cofres).
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { CampaignRun } from "../src/game/campaignrun";
import { campaignRaidMap, generateLevel, planLevel, validateLevels, type CampaignLevel, type LootPiece } from "../src/game/campaign";
import { HAND_LEVELS, combatRooms, toCampaignLevel, type HandLevel } from "../src/game/procnetlevels";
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
function build(L: CampaignLevel, seed: number, onChest?: (at: THREE.Vector3, rarity?: RarityId, loot?: readonly LootPiece[]) => void) {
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
    expect(norm).toContain('onChest: (at, rarity, loot) =>');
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

describe("campaña: botín escrito HandLoot (rebanada 3B)", () => {
  it("transporte: toCampaignLevel lleva a CampaignLevel.loot solo el HandLoot de salas de combate (sala 1..rooms) con sus campos", () => {
    const h = HAND_LEVELS.find((x) => x.id === "e2-l3")!, rooms = combatRooms(h);
    expect(rooms.length).toBeGreaterThanOrEqual(3);
    const extra: HandLevel = {
      ...h,
      rooms: h.rooms.map((r) => r.id === rooms[0]
        ? { ...r, loot: [{ kind: "creditos", amount: 40 }, { kind: "municion" }] }
        : r.id === rooms[2] ? { ...r, loot: [{ kind: "arma", rarity: "rara" }] } : r),
    };
    const L = toCampaignLevel(extra);
    expect(L.loot).toEqual([
      { room: 1, kind: "creditos", amount: 40 },
      { room: 1, kind: "municion" },
      { room: 3, kind: "arma", rarity: "rara" },
    ]);
    expect(Object.keys(L.loot![0]).sort()).toEqual(["amount", "kind", "room"]);
    expect(Object.keys(L.loot![1]).sort()).toEqual(["kind", "room"]); // sin amount ni rarity inventados
    expect(Object.keys(L.loot![2]).sort()).toEqual(["kind", "rarity", "room"]);
  });

  it("transporte: en los 30 niveles a mano el HandLoot vive en 13 salas cf/st/sec/b3 (9 cofre + 4 secreta) y en 0 salas de combate", () => {
    let salasConLoot = 0, piezas = 0, enCombate = 0, enCombatePiezas = 0, transportadas = 0;
    const porEtapa: Record<number, number> = {}, porKind: Record<string, number> = {};
    for (const h of HAND_LEVELS) {
      const L = toCampaignLevel(h), rooms = combatRooms(h);
      for (const r of h.rooms) if (r.loot?.length) {
        salasConLoot++; porEtapa[h.e] = (porEtapa[h.e] ?? 0) + 1; piezas += r.loot.length;
        for (const l of r.loot) porKind[l.kind] = (porKind[l.kind] ?? 0) + 1;
        if (rooms.includes(r.id)) { enCombate++; enCombatePiezas += r.loot.length; }
      }
      transportadas += L.loot?.length ?? 0;
    }
    expect({ salasConLoot, piezas, enCombate, enCombatePiezas, transportadas }).toEqual({ salasConLoot: 13, piezas: 21, enCombate: 0, enCombatePiezas: 0, transportadas: 0 });
    expect(porEtapa).toEqual({ 1: 5, 2: 2, 3: 6 });
    expect(porKind).toEqual({ municion: 4, botiquin: 2, modulo: 3, registro: 4, creditos: 3, arma: 5 });
    for (const h of HAND_LEVELS) expect(toCampaignLevel(h).loot, h.id).toBeUndefined(); // (sin campo = comportamiento actual)
    // los generados por semilla tampoco llevan el campo
    for (const [e, n, s] of [[2, 3, 7], [4, 5, 1]] as const) expect(generateLevel(e, n, s).loot).toBeUndefined();
  });

  it("colocación: setupCampaign deja cada pieza en su sala de combate (st.loot) con sus campos; salas fuera de rango o fraccionarias se ignoran", () => {
    const L = baseLevel({
      loot: [
        { room: 2, kind: "creditos", amount: 75 }, { room: 2, kind: "arma", rarity: "epica" },
        { room: 1, kind: "botiquin" }, { room: 999, kind: "municion" }, { room: 1.5, kind: "registro" }, { room: 0, kind: "modulo", rarity: "rara" },
      ],
    });
    const c = setup(L, 7), fights = fightsOf(c.states, L);
    expect(fights).toHaveLength(3);
    expect(fights[0].loot).toEqual([{ kind: "botiquin" }]);
    expect(fights[1].loot).toEqual([{ kind: "creditos", amount: 75 }, { kind: "arma", rarity: "epica" }]);
    expect(fights[2].loot).toBeUndefined();
    for (const st of c.states) if (!fights.includes(st)) expect(st.loot).toBeUndefined();
    c.raid.end();
  });

  it("colocación desde toCampaignLevel: el HandLoot autorado en una sala de combate llega a la sala del mapa de verdad (startCampaign)", () => {
    const h = HAND_LEVELS.find((x) => x.id === "e2-l3")!, rooms = combatRooms(h);
    const extra: HandLevel = { ...h, rooms: h.rooms.map((r) => (r.id === rooms[1] ? { ...r, loot: [{ kind: "modulo", rarity: "rara" }, { kind: "creditos", amount: 90 }] } : r)) };
    const L = toCampaignLevel(extra);
    expect(L.loot).toEqual([{ room: 2, kind: "modulo", rarity: "rara" }, { room: 2, kind: "creditos", amount: 90 }]);
    const c = build(L, 7), fights = fightsOf(c.states, L);
    expect(fights[0].loot).toBeUndefined();
    expect(fights[1].loot).toEqual([{ kind: "modulo", rarity: "rara" }, { kind: "creditos", amount: 90 }]);
    expect(fights[2].loot).toBeUndefined();
    c.raid.end();
  });

  it("sin botín escrito (niveles a mano actuales y generados): ninguna sala recibe st.loot", () => {
    const ids = ["e2-l2", "e3-l9", "e1-l6"];
    for (const id of ids) {
      const L = toCampaignLevel(HAND_LEVELS.find((h) => h.id === id)!), c = setup(L, 7);
      for (const st of c.states) expect(st.loot, `${id} sala ${st.room.i}`).toBeUndefined();
      c.raid.end();
    }
    const G = generateLevel(4, 3, 7), c = setup(G, 7);
    for (const st of c.states) expect(st.loot).toBeUndefined();
    c.raid.end();
  });
});

describe("campaña: sala secreta hereda botín/rareza y validación (rebanada 3C)", () => {
  it("transporte: toCampaignLevel lleva a secretChest la rareza y el botín de la sala secreta (HandLevel sec): 4 niveles, 7 piezas", () => {
    const esperados: Record<string, { rarity: RarityId; loot: unknown[] }> = {
      "e1-l5": { rarity: "poco", loot: [{ kind: "registro" }, { kind: "creditos", amount: 60 }] },
      "e1-l9": { rarity: "rara", loot: [{ kind: "registro" }] },
      "e3-l2": { rarity: "poco", loot: [{ kind: "registro" }, { kind: "creditos", amount: 80 }] },
      "e3-l9": { rarity: "rara", loot: [{ kind: "registro" }, { kind: "arma", rarity: "rara" }] },
    };
    let conSec = 0, conLoot = 0, piezas = 0; const raridades: Record<string, number> = {};
    for (const h of HAND_LEVELS) {
      const L = toCampaignLevel(h);
      if (!h.rooms.some((r) => r.role === "secreta")) { expect(L.secretChest, h.id).toBeUndefined(); continue; }
      conSec++; const e = esperados[h.id];
      expect(e, `${h.id}: en el mapa de esperados`).toBeTruthy();
      expect(L.secretChest, h.id).toEqual(e);
      expect(L.secret, h.id).toBe(true);
      expect(Object.keys(L.secretChest!).sort(), `${h.id}: solo rarity y loot`).toEqual(["loot", "rarity"]);
      for (const p of L.secretChest!.loot ?? []) expect(Object.keys(p).every((k) => ["kind", "amount", "rarity"].includes(k)), `${h.id}: pieza sin campos extra`).toBe(true);
      piezas += L.secretChest!.loot!.length; conLoot++;
      raridades[L.secretChest!.rarity!] = (raridades[L.secretChest!.rarity!] ?? 0) + 1;
    }
    expect({ conSec, conLoot, piezas, raridades }).toEqual({ conSec: 4, conLoot: 4, piezas: 7, raridades: { poco: 2, rara: 2 } });
    // 2 de etapa 1 y 2 de etapa 3; ninguno de etapa 2 (no tiene sala secreta)
    expect(HAND_LEVELS.filter((h) => toCampaignLevel(h).secretChest).map((h) => h.id)).toEqual(["e1-l5", "e1-l9", "e3-l2", "e3-l9"]);
  });

  it("herencia: el cofre de la sala secreta hereda rareza (acento y material), userData.rarity y botín escritos; sin dato queda el genérico", () => {
    let heredados = 0;
    for (const id of ["e1-l5", "e1-l9", "e3-l2", "e3-l9"]) {
      const L = toCampaignLevel(HAND_LEVELS.find((h) => h.id === id)!), sc = L.secretChest!;
      const c = build(L, 7), ex = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras, ch = ex?.chest;
      expect(ch, `${id}: cofre de la secreta`).toBeTruthy();
      expect(ch!.userData.rarity, id).toBe(sc.rarity);
      const acc = accentOf(sc.rarity!);
      expect(ch!.userData.accent, id).toBe(acc);
      expect(ch!.userData.loot, id).toEqual(sc.loot);
      // el acento llega al material emisivo del cofre
      const mats = new Set<THREE.Material>(); ch!.traverse((o) => { const m = (o as THREE.Mesh).material; if (m && !Array.isArray(m)) mats.add(m); });
      expect([...mats].some((m) => { const s = m as THREE.MeshStandardMaterial; return s.emissive?.getHex() === acc && s.color.getHex() === acc; }), `${id}: material con el acento`).toBe(true);
      expect(ch!.userData.locked, `${id}: bloqueado hasta abrir la puerta`).toBe(true);
      expect(ch!.visible, `${id}: oculto hasta abrir la puerta`).toBe(false);
      heredados++; c.raid.end();
    }
    expect(heredados).toBe(4);
    // sin secretChest autorado: cofre genérico de siempre (0xffd040, sin rareza ni botín)
    const c0 = build(baseLevel({ secret: true }), 7), ex0 = (c0.raid as unknown as { extras?: { chest?: THREE.Group } }).extras, ch0 = ex0?.chest;
    expect(ch0, "cofre genérico de la secreta").toBeTruthy();
    expect(ch0!.userData.rarity).toBeUndefined();
    expect(ch0!.userData.loot).toBeUndefined();
    expect(ch0!.userData.accent).toBe(0xffd040);
    expect(ch0!.userData.locked).toBe(true);
    expect(ch0!.visible).toBe(false);
    c0.raid.end();
  });

  it("al abrir el cofre de la secreta (tras abrirse la puerta), onChest recibe su rareza autorada", () => {
    const L = toCampaignLevel(HAND_LEVELS.find((h) => h.id === "e3-l9")!), rar: (RarityId | undefined)[] = [];
    const c = build(L, 7, (_at, r) => rar.push(r));
    const ch = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras?.chest!;
    ch.visible = true; ch.userData.locked = false; // (la puerta secreta acaba de abrirse)
    c.raid.update(0.016, ch.position.clone());
    expect(ch.userData.open).toBe(true);
    expect(rar).toContain("rara");
    c.raid.end();
  });

  it("validateLevels valida loot y secretChest: sala 1..rooms, kind del set, amount entero positivo y rarezas del set", () => {
    const ok = baseLevel({
      loot: [{ room: 1, kind: "municion" }, { room: 3, kind: "arma", rarity: "rara" }, { room: 2, kind: "creditos", amount: 80 }],
      secretChest: { rarity: "rara", loot: [{ kind: "registro" }, { kind: "arma", rarity: "rara" }] },
    });
    expect(validateLevels([ok])).toEqual([]);
    // rareza omitida en el cofre secreto también vale (solo botín)
    expect(validateLevels([baseLevel({ secretChest: { loot: [{ kind: "creditos", amount: 60 }] } })])).toEqual([]);
    const cases: [string, Partial<CampaignLevel>, string][] = [
      ["e2-loot-room0", { loot: [{ room: 0, kind: "municion" }] }, "botín en sala 0"],
      ["e2-loot-room4", { loot: [{ room: 4, kind: "municion" }] }, "botín en sala 4"],
      ["e2-loot-room-frac", { loot: [{ room: 1.5, kind: "municion" }] }, "botín en sala 1.5"],
      ["e2-loot-kind", { loot: [{ room: 1, kind: "oro" as never }] }, "botín de tipo oro"],
      ["e2-loot-amount0", { loot: [{ room: 1, kind: "creditos", amount: 0 }] }, "botín con cantidad 0"],
      ["e2-loot-amount-neg", { loot: [{ room: 1, kind: "creditos", amount: -5 }] }, "botín con cantidad -5"],
      ["e2-loot-amount-frac", { loot: [{ room: 1, kind: "creditos", amount: 1.5 }] }, "botín con cantidad 1.5"],
      ["e2-loot-rarity", { loot: [{ room: 1, kind: "arma", rarity: "mitica" as never }] }, "botín con rareza mitica"],
      ["e2-sec-rarity", { secretChest: { rarity: "mitica" as never } }, "rareza de cofre secreto mitica"],
      ["e2-sec-kind", { secretChest: { loot: [{ kind: "oro" as never }] } }, "botín secreto de tipo oro"],
      ["e2-sec-amount", { secretChest: { loot: [{ kind: "creditos", amount: 0 }] } }, "botín secreto con cantidad 0"],
      ["e2-sec-lootrarity", { secretChest: { loot: [{ kind: "arma", rarity: "mitica" as never }] } }, "botín secreto con rareza mitica"],
    ];
    for (const [id, extra, msg] of cases) {
      const err = validateLevels([baseLevel({ id, ...extra })]);
      expect(err, id).toHaveLength(1);
      expect(err[0], id).toContain(msg);
    }
    // los niveles actuales (HandLevel de etapas 1–3 transportados; generados no llevan los campos) siguen válidos
    expect(validateLevels(HAND_LEVELS.filter((h) => h.e <= 3).map(toCampaignLevel))).toEqual([]);
    for (const seed of [1, 7, 42]) expect(validateLevels(Array.from({ length: 10 }, (_, n) => generateLevel(4, n + 1, seed)))).toEqual([]);
  });
});

describe("campaña: entrega del botín escrito al abrir el cofre (rebanada 4)", () => {
  const mainNorm = () => readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8").replace(/\s+/g, " ");

  it("plomería: al abrir el cofre de la secreta, onChest recibe userData.loot como tercer parámetro (e3-l9 real: registro + arma rara)", () => {
    const L = toCampaignLevel(HAND_LEVELS.find((h) => h.id === "e3-l9")!), calls: { rarity?: RarityId; loot?: readonly LootPiece[] }[] = [];
    const c = build(L, 7, (_at, rarity, loot) => calls.push({ rarity, loot }));
    const ch = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras?.chest!;
    ch.visible = true; ch.userData.locked = false;
    c.raid.update(0.016, ch.position.clone());
    expect(ch.userData.open).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].rarity).toBe("rara");
    expect(calls[0].loot).toEqual([{ kind: "registro" }, { kind: "arma", rarity: "rara" }]);
    c.raid.end();
  });

  it("plomería: cofre sin botín escrito (genérico o con lista vacía) sigue llamando a onChest sin tercer parámetro", () => {
    for (const extra of [{ secret: true }, { secret: true, secretChest: { loot: [] } }] as Partial<CampaignLevel>[]) {
      const calls: (readonly LootPiece[] | undefined)[] = [];
      const c = build(baseLevel(extra), 7, (_at, _rarity, loot) => calls.push(loot));
      const ch = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras?.chest!;
      ch.visible = true; ch.userData.locked = false;
      c.raid.update(0.016, ch.position.clone());
      expect(ch.userData.open).toBe(true);
      expect(calls).toEqual([undefined]);
      c.raid.end();
    }
    // una lista vacía puesta a mano viaja tal cual (el consumidor la trata como "sin piezas")
    const calls: (readonly LootPiece[] | undefined)[] = [];
    const c = build(baseLevel({ secret: true }), 7, (_at, _rarity, loot) => calls.push(loot));
    const ch = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras?.chest!;
    ch.userData.loot = []; ch.visible = true; ch.userData.locked = false;
    c.raid.update(0.016, ch.position.clone());
    expect(calls).toEqual([[]]);
    c.raid.end();
  });

  it("transporte tolerante: piezas de kinds sin datos reales (botiquín, arma sin rareza, créditos sin amount) llegan íntegras a onChest sin romper cofresTick", () => {
    const L = baseLevel({ secret: true, secretChest: { rarity: "poco", loot: [{ kind: "botiquin" }, { kind: "arma" }, { kind: "creditos" }, { kind: "modulo" }] } });
    const calls: (readonly LootPiece[] | undefined)[] = [];
    const c = build(L, 7, (_at, _rarity, loot) => calls.push(loot));
    const ch = (c.raid as unknown as { extras?: { chest?: THREE.Group } }).extras?.chest!;
    ch.visible = true; ch.userData.locked = false;
    expect(() => c.raid.update(0.016, ch.position.clone())).not.toThrow();
    expect(calls).toEqual([[{ kind: "botiquin" }, { kind: "arma" }, { kind: "creditos" }, { kind: "modulo" }]]);
    c.raid.end();
  });

  it("main.ts onChest: concede las piezas escritas ADEMÁS de los 2 drops normales con banda, por kind y sin cantidades inventadas", () => {
    const norm = mainNorm();
    const a = norm.indexOf("onChest: (at, rarity, loot) => {"), b = norm.indexOf("onWin: () => {", a);
    expect(a).toBeGreaterThan(0); expect(b).toBeGreaterThan(a);
    const body = norm.slice(a, b);
    // botín normal de la rebanada 3 intacto y ANTES de las piezas escritas
    const normal = body.indexOf('for (let i = 0; i < 2; i++) dropLoot("big", at.clone().add(new THREE.Vector3((i - 0.5) * 0.8, 0, 0)), true, rarity);');
    const piezas = body.indexOf("for (const p of loot)");
    expect(normal).toBeGreaterThan(0); expect(piezas).toBeGreaterThan(normal);
    expect(body).toContain("if (Array.isArray(loot))");
    // cada pieza va en try/catch: una que falle no corta al resto ni al botín normal
    const loop = body.slice(piezas, body.indexOf("}", body.indexOf("catch", piezas)) + 1);
    expect(body.slice(piezas)).toMatch(/^for \(const p of loot\) \{ try \{.*\} catch \{/);
    expect(loop).toContain('if (p.kind === "creditos")');
    expect(body).toContain('if (p.kind === "creditos") { const n = p.amount ?? 0; if (n > 0) earn(n); }'); // amount ausente o 0 → nada
    expect(body).toContain('else if (p.kind === "arma") { if (p.rarity) soltarArma(p.rarity, at.clone(), Math.random() * Math.PI * 2); }'); // sin rarity propia: se omite
    expect(body).toContain('else if (p.kind === "modulo") darModulo(p.rarity ?? rarity);'); // misma llamada que dropLoot
    // kinds sin camino: declarados en el sitio de concesión, no silenciosos
    for (const k of ["municion", "botiquin", "registro"]) expect(body).toContain(k);
    expect(body).toContain("kinds sin camino: se transportan pero no se concede; requiere decisión de economía.");
    expect(body).toContain("registro: el id es derivable (level.record de la etapa, via raid.campaign.level), pero no hay camino de presentacion: collectRecord no tiene llamadas en src, raid no tiene pickup/aviso de registro (el coleccionable de incursion es onCollect/hallcollect, otro sistema) ni clave de texto; concederlo en silencio sin aviso queda para decision con su presentacion.");
    expect(body).not.toMatch(/camp = collectRecord/);
    expect(body).not.toMatch(/inv\.credits \+=/);
    // módulo: el helper es literalmente el camino de dropLoot (mismo newAcc("light", m.id), aviso y autosave)
    expect(norm).toContain("function darModulo(rarity: RarityId | undefined) { const m = MODULES[Math.floor(Math.random() * MODULES.length)]; inv.bank.push(newAcc(\"light\", m.id)); toast(t(\"ui.lootAcc\", { n: accName(m.id) })); if (rarity) rarityChime(LEVEL[rarity] ?? 0); autosave(); }");
    expect(norm).toContain("if (Math.random() < 0.1) { darModulo(rarity); return; }");
  });
});
