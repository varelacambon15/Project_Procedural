// Into the ProcNet: los 30 niveles hechos a mano (etapas 1, 2 y 5) y el bloqueo «coming soon» de las demás.
import { describe, expect, it } from "vitest";
import { LEVELS_PER_STAGE, STAGES, OPEN_STAGES, finishLevel, isUnlocked, levelId, levelKindAt, newCampaign, planLevel, stageComingSoon, validateLevels, generateLevel } from "../src/game/campaign";
import { HAND_LEVELS, campaignLevel, combatRooms, handLevel, layoutSignature, solveHandLevel, toCampaignLevel, type HandLevel } from "../src/game/procnetlevels";

// Enemigos que existen en KINDS (dummies.ts; se copia la lista para no cargar three en la prueba).
const KIND_IDS = new Set("brote,cyberplate,cyberscout,mortarmech,cyberhammer,cybertech,fieldturret,roofspider,stalker,broodspider,smokedrone,webspider,fieldmender,cybermarker,cybertwin,cybersuppress,cybersapper,small,basic,large,sturdy,elite,boss,caster,warden,drone,spider,roller,turret,hound,repairer,sentinel,gunroller,bomber,swarmling,pylon,mech,core,carrion,butcher,overcharge,polymorph,nodule,condenser,mirror,coremod,guardian,gunner,sniper,medic,commander,glitch,cyberrifle,cyberpistol,cybershotgun,cybergrenadier,cyberelite,cybercaptain,cyberblade,cybershock,cyberbreacher,cyberaxe".split(","));
const win = { completed: true, seconds: 100, damageTaken: 0, chest: true };

describe("ProcNet a mano: etapas 1, 2 y 5", () => {
  it("30 niveles, 10 por etapa, en orden e1-l1..e5-l10", () => {
    expect(HAND_LEVELS.map((l) => l.id)).toEqual([1, 2, 5].flatMap((e) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => levelId(e, k + 1))));
  });
  it.each(HAND_LEVELS.map((l) => [l.id, l] as [string, HandLevel]))("%s se puede completar: llegada → objetivos en orden → salida, llaves antes de su puerta, sin salas inalcanzables", (_id, l) => {
    const s = solveHandLevel(l);
    expect(s.errors).toEqual([]);
    expect(s.completable).toBe(true);
    expect(s.unreachable).toEqual([]);
    expect(s.chests).toBe(l.chests.length);
    const keys = l.rooms.filter((r) => r.key).map((r) => r.key);
    expect([...s.keys].sort()).toEqual([...keys].sort());
  });
  it("cada llave abre algo y su puerta no la encierra (quitar la llave deja el nivel sin acabar o con salas fuera)", () => {
    for (const l of HAND_LEVELS) for (const k of l.rooms.filter((r) => r.key).map((r) => r.key!)) {
      const sinLlave: HandLevel = { ...l, rooms: l.rooms.map((r) => (r.key === k ? { ...r, key: undefined } : r)), chests: l.chests.map((c) => (c.key === k ? { ...c, key: undefined } : c)) };
      const s = solveHandLevel(sinLlave);
      expect(s.errors.length + s.unreachable.length + (s.completable ? 0 : 1), `${l.id}: la llave ${k} no hace falta para nada`).toBeGreaterThan(0);
    }
  });
  it("último objetivo: extract en la salida o boss del jefe de la etapa en su sala", () => {
    for (const l of HAND_LEVELS) {
      const last = l.objectives[l.objectives.length - 1], room = l.rooms.find((r) => r.id === last.room)!;
      if (l.n === LEVELS_PER_STAGE) { expect(last.type).toBe("boss"); expect(last.boss).toBe(STAGES[l.e - 1].boss); expect(room.role).toBe("jefe"); }
      else { expect(last.type).toBe("extract"); expect(room.role).toBe("salida"); }
    }
  });
  it("convertidos al CampaignLevel del juego pasan validateLevels y planLevel", () => {
    const lv = HAND_LEVELS.map(toCampaignLevel);
    expect(validateLevels(lv)).toEqual([]);
    for (const l of lv) { const p = planLevel(l, 7); expect(p.rooms.length).toBe(l.rooms); }
  });
  it("el tipo de nivel es el que ya anuncia el selector (levelKindAt)", () => {
    for (const l of HAND_LEVELS) expect(l.kind).toBe(levelKindAt(l.e, l.n));
  });
  it("deterministas: la semilla del intento no cambia un nivel a mano; las demás siguen por semilla", () => {
    for (const l of HAND_LEVELS) expect(campaignLevel(l.e, l.n, 1)).toEqual(campaignLevel(l.e, l.n, 999));
    expect(campaignLevel(5, 1, 5)).toEqual(toCampaignLevel(handLevel(5, 1)!));
    expect(campaignLevel(4, 1, 5)).toEqual(generateLevel(4, 1, 5));
    expect(handLevel(4, 1)).toBeNull();
  });
  it("sin repetir trazado dentro de la misma etapa", () => {
    for (const e of [1, 2, 5]) {
      const sigs = HAND_LEVELS.filter((l) => l.e === e).map(layoutSignature);
      expect(new Set(sigs).size).toBe(sigs.length);
    }
  });
  it("variedad real: por etapa ≥8 tipos de objetivo, ≥6 formas de sala y ≥3 niveles con llaves; enemigos existentes", () => {
    for (const e of [1, 2, 5]) {
      const ls = HAND_LEVELS.filter((l) => l.e === e);
      expect(new Set(ls.flatMap((l) => l.objectives.map((o) => o.type))).size).toBeGreaterThanOrEqual(8);
      expect(new Set(ls.flatMap((l) => l.rooms.map((r) => r.shape))).size).toBeGreaterThanOrEqual(6);
      expect(ls.filter((l) => l.rooms.some((r) => r.key)).length).toBeGreaterThanOrEqual(3);
      for (const l of ls) for (const r of l.rooms) for (const k of r.enemies) expect(KIND_IDS.has(k), `${l.id}/${r.id}: ${k}`).toBe(true);
    }
  });
  it("progresión: la amenaza por sala de combate crece de etapa a etapa y de la primera mitad a la segunda", () => {
    // Amenaza ponderada (un élite no es un pequeño): contar enemigos a secas castiga el duelo de un solo élite.
    const W: Record<string, number> = { swarmling: 0.5, drone: 0.8, hound: 1.2, spider: 1.2, turret: 1.5, glitch: 1.5, bomber: 1.5, medic: 1.5, repairer: 1.5, cyberrifle: 2, cyberpistol: 1.5, cybershotgun: 2.5, cybergrenadier: 2, sniper: 2, caster: 2, guardian: 3, commander: 4, cybercaptain: 4, cyberelite: 6 };
    const perRoom = (ls: readonly HandLevel[]) => { const rs = ls.flatMap((l) => combatRooms(l).map((id) => l.rooms.find((r) => r.id === id)!)).filter((r) => r.role !== "jefe"); return rs.reduce((a, r) => a + r.enemies.reduce((t, k) => t + (W[k] ?? 1), 0), 0) / rs.length; };
    const e1 = HAND_LEVELS.filter((l) => l.e === 1), e2 = HAND_LEVELS.filter((l) => l.e === 2), e3 = HAND_LEVELS.filter((l) => l.e === 5);
    expect(perRoom(e2)).toBeGreaterThan(perRoom(e1));
    expect(perRoom(e3)).toBeGreaterThan(perRoom(e2));
    expect(perRoom(e1.slice(5, 9))).toBeGreaterThan(perRoom(e1.slice(0, 4)));
    expect(perRoom(e3.slice(5, 9))).toBeGreaterThan(perRoom(e3.slice(0, 4)));
    expect(e1[0].mod).toBeNull(); // el primero sin modificador
    expect(e3[0].mod).toBeNull();
  });
});

describe("etapas sin hacer: coming soon", () => {
  it("abiertas la 1, la 2 y la 5; vencer al jefe de la 2 abre la 5 (se saltan las cerradas) y al de la 5, ninguna", () => {
    expect(OPEN_STAGES).toBe(3);
    expect([1, 2, 5, 3, 4, 8].map(stageComingSoon)).toEqual([false, false, false, true, true, true]);
    let s = newCampaign();
    expect(isUnlocked(s, "e5-l1")).toBe(false);
    for (const l of HAND_LEVELS) {
      const r = finishLevel(s, toCampaignLevel(l), win); s = r.state;
      if (l.id === "e2-l10") expect(r.rewards.unlocked).toBe("e5-l1");
      if (l.id === "e5-l10") expect(r.rewards.unlocked).toBeNull();
    }
    expect(isUnlocked(s, "e5-l10")).toBe(true);
    expect(isUnlocked(s, "e4-l1")).toBe(false);
  });
});
