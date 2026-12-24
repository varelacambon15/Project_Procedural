// Avisos kill/taunt con emisor medible: killCallout puro (squadai) relevado por waves.playerDown
// (main.ts:1891) y chuleria al perder al jugador en Squad.tick. Guarda MUTE de squad.ts en ambos.
// La reproduccion por radio en partida queda no verificada.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MUTE, Squad, type SquadMember } from "../src/game/squad";
import { TAUNT_AFTER_SECONDS, TAUNT_RADIUS, killCallout } from "../src/game/squadai";
import { rng } from "../src/game/raidgen";

const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const habla = (k: string) => !MUTE.has(k);
const TM = (id: number, kind: string, x: number, z: number, alive = true) => ({ id, kind, pos: { x, z }, alive });

describe("killCallout puro (squadai): el vivo con voz mas cercano al objetivo", () => {
  it("el mudo mas cercano no habla; gana el hablante mas cercano", () => {
    const ms = [TM(1, "glitch", 11, 0), TM(2, "gunner", 14, 0), TM(3, "medic", 30, 0)];
    expect(killCallout(ms, { x: 12, z: 0 }, habla)).toEqual({ situacion: "kill", num: 2 });
    expect(killCallout(ms, { x: 12, z: 0 })?.num).toBe(1);
  });
  it("muertos fuera; sin hablantes vivos, null; empate: el primero", () => {
    expect(killCallout([TM(1, "gunner", 11, 0, false), TM(2, "glitch", 13, 0)], { x: 12, z: 0 }, habla)).toBeNull();
    expect(killCallout([TM(1, "gunner", 10, 0), TM(2, "medic", 14, 0)], { x: 12, z: 0 }, habla)?.num).toBe(1);
    expect(killCallout([], { x: 0, z: 0 }, habla)).toBeNull();
  });
  it("semillas 1/42/1999: nunca un mudo, siempre el hablante mas cercano", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      const kinds = ["glitch", "caster", "warden", "gunner", "medic", "basic"];
      const ms = kinds.map((kind, i) => TM(i + 1, kind, (r() - 0.5) * 40, (r() - 0.5) * 40, r() > 0.2));
      const got = killCallout(ms, { x: 0, z: 0 }, habla);
      const speakers = ms.filter((m) => m.alive && habla(m.kind));
      if (!speakers.length) { expect(got).toBeNull(); continue; }
      const want = speakers.reduce((b, m) => (Math.hypot(m.pos.x, m.pos.z) < Math.hypot(b.pos.x, b.pos.z) ? m : b));
      expect(got).toEqual({ situacion: "kill", num: want.id });
      expect(MUTE.has(want.kind)).toBe(false);
    }
  });
});

describe("taunt en Squad.tick: una chuleria por episodio escondido, de quien tenga voz", () => {
  it("semillas 1/42/1999: 0 antes de TAUNT_AFTER_SECONDS, 1 por episodio, nunca un mudo", () => {
    expect(TAUNT_AFTER_SECONDS).toBe(6);
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      const player = { x: 12 + (r() - 0.5) * 4, z: (r() - 0.5) * 4 };
      const mk = (num: number, key: string, x: number, z: number): SquadMember => ({ num, key, pos: { x, z }, alive: true, sees: true, reach: 20 });
      const members: SquadMember[] = [
        mk(1, "glitch", player.x - 2, player.z),
        mk(2, "gunner", player.x + 3, player.z + 1),
        mk(3, "medic", player.x - 12, player.z + 6),
        mk(4, "elite", player.x + 6, player.z - 9),
      ];
      const byNum = new Map(members.map((m) => [m.num, m]));
      const squad = new Squad();
      const taunts: { tick: number; num: number }[] = [];
      const seen = new Set<string>();
      for (let tick = 0; tick < 140; tick++) {
        const phase = tick < 4 ? "seen" : tick < 94 ? "hidden" : tick < 98 ? "seen" : "hidden";
        members.forEach((m) => { m.sees = phase === "seen"; });
        if (tick === 40) members[3].alive = false;
        const out = squad.tick(0.25, tick * 0.25, members, player, () => [], {});
        for (const c of out.callouts) {
          seen.add(c.situacion);
          if (c.situacion === "taunt") taunts.push({ tick, num: c.num });
        }
      }
      expect(taunts, `s${seed}`).toHaveLength(2);
      for (const t of taunts) {
        const sp = byNum.get(t.num)!;
        expect(MUTE.has(sp.key), `s${seed} taunt por ${sp.key}`).toBe(false);
        const d = Math.hypot(sp.pos.x - player.x, sp.pos.z - player.z);
        expect(d, `s${seed} taunt a ${d} m`).toBeLessThanOrEqual(TAUNT_RADIUS);
      }
      expect(taunts[0].tick - 4, `s${seed} primer taunt`).toBeGreaterThanOrEqual(TAUNT_AFTER_SECONDS / 0.25);
      for (const s of ["charge", "healing", "man_down", "lost", "order_retreat", "spot"]) expect(seen.has(s), `s${seed} sin ${s}`).toBe(true);
    }
  });
});

describe("emisores citados: relevo y banco sin inventar audio", () => {
  it("main dispara playerDown al caer el jugador y waves usa killCallout con MUTE", () => {
    expect(/waves\.playerDown\(\)/.test(srcMain)).toBe(true);
    expect(/killCallout\(/.test(srcWaves) && /!MUTE\.has\(k\)/.test(srcWaves)).toBe(true);
    expect(/radio!\.say\("kill"/.test(srcWaves)).toBe(true);
  });
  it("kill/taunt estan en SITUATIONS y el banco trae lineas de las 4 voces", () => {
    const sits = new Set([...(srcRadio.match(/const SITUATIONS = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
    expect(sits.has("kill") && sits.has("taunt")).toBe(true);
    const raw = JSON.parse(readFileSync("assets/sonidos/voces/indice.json", "utf8")) as { voz: string; situacion: string }[];
    for (const s of ["kill", "taunt"]) for (const v of ["am_onyx", "am_adam", "bm_george", "bm_lewis"]) {
      expect(raw.some((e) => e.voz === v && e.situacion === s), `${v}:${s}`).toBe(true);
    }
  });
  it("el cue de rol se sigue leyendo donde se leia (sin tocar la logica medida)", () => {
    expect(/roleTelegraph\(t\.tactic\)\.cue/.test(srcSquad)).toBe(true);
    expect(/situacion: "taunt"/.test(srcSquad)).toBe(true);
  });
});
