// Desafíos en niveles hechos a mano (startLugar): el camino a mano también avanza la partida de campaña
// (run.tick y stealthTick en raid.update), o «time» se cumpliría siempre con t = 0 y «unseen» nunca sonaría.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { CampaignRun } from "../src/game/campaignrun";
import { planLevel, type CampaignLevel, type Objective } from "../src/game/campaign";
import { nivelDe } from "../src/data/niveles";

interface StubDummy { alive: boolean; kind: { key: string; boss: boolean; top: number; scale: number }; group: THREE.Group; center: THREE.Vector3; layers: { value: number; max: number }[]; chase: null; damage(n: number): void }

function mkMobs() {
  const list: StubDummy[] = [];
  return {
    list,
    stop() {},
    hitPlayer() {},
    tropa: (k: string) => k,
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

const level = (id: string, objectives: Objective[], extra: Partial<CampaignLevel> = {}): CampaignLevel =>
  ({ id, theme: "datacore", rooms: 1, difficulty: 0, mod: null, objectives, reward: { credits: 300, rarity: "rara", firstBonus: 2 }, ...extra });

/** Monta el nivel a mano de verdad (startLugar, hooks.lugares) sobre enemigos de mentira. */
function buildMano(L: CampaignLevel, seed = 7) {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [], said: string[] = [];
  const hooks: RaidHooks = {
    mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {},
    announce(k) { said.push(k); }, lugares: true,
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  const run = new CampaignRun(L, planLevel(L, seed));
  raid.startCampaign(run, seed);
  expect((raid as unknown as { lugar: unknown }).lugar).toBeTruthy(); // (si no, el nivel a mano ya no se estaría probando)
  const n = nivelDe(L.id)!;
  const pos = new THREE.Vector3(n.inicio.x, n.inicio.y ?? 0, n.inicio.z).add(RAID_ORIGIN);
  return { raid, run, mobs, said, pos };
}

describe("desafíos en niveles hechos a mano", () => {
  it("time: el reloj de la partida corre en el camino a mano (antes t se quedaba en 0 y el desafío se cumplía solo)", () => {
    const c = buildMano(level("e1-l1", [{ type: "clear" }, { type: "extract" }]));
    c.run.setChallenge({ type: "time", goal: 1, reward: 10 });
    for (let i = 0; i < 15; i++) c.raid.update(0.1, c.pos);
    expect(c.run.t).toBeCloseTo(1.5, 5);
    expect(c.run.challengeMet()).toBe(false); // (1,5 s > 1 s: antes con t = 0 daba «cumplido»)
    c.raid.end();
  });

  it("unseen: en un nivel de sigilo la alarma sube si te ven (antes stealthTick no corría y «sin ser visto» era gratis)", () => {
    const c = buildMano(level("e1-l5", [{ type: "clear" }, { type: "extract" }], { kind: "stealth" }));
    c.run.setChallenge({ type: "unseen", goal: 0, reward: 10 });
    c.mobs.spawnAt("cyberpistol", c.pos.clone().add(new THREE.Vector3(3, 0, 0))); // (a 3 m: te ve)
    for (let i = 0; i < 20; i++) c.raid.update(0.5, c.pos);
    expect(c.run.alarmOn).toBe(true);
    expect(c.said).toContain("cp.alarmFull");
    expect(c.run.challengeMet()).toBe(false);
    c.raid.end();
  });
});