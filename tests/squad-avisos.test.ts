// Avisos de escuadra: roleTelegraph (squadai.ts:222-233) → productores de squad.ts → radio (radio.ts).
// La pose/retardo en escena no tienen consumidor en puro (petición renovada): aquí se caracteriza con parseo.
import "./cortesdom";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Squad, type SquadMember } from "../src/game/squad";
import { TELEGRAPH_SECONDS, baseTactic, eliteDownAlert, roleTelegraph, type Tactic } from "../src/game/squadai";
import { KINDS } from "../src/game/dummies";
import { rng } from "../src/game/raidgen";

const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcSquadai = readFileSync("src/game/squadai.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const quoted = (s: string) => [...s.matchAll(/"(\w+)"/g)].map((m) => m[1]);
const SITUATIONS = new Set(quoted(srcRadio.match(/const SITUATIONS = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? ""));
const VOICES = quoted(srcRadio.match(/const VOICES = \[([^\]]+)\]/)?.[1] ?? "");
const MUTE = new Set(quoted(srcSquad.match(/const MUTE = new Set\(\[([^\]]+)\]\)/)?.[1] ?? ""));
const TACTICS: Tactic[] = ["press", "flank", "cover", "snipe", "shield", "heal", "support"];

describe("roleTelegraph (squadai.ts:222-233): wind 0,5 s, pose y cue por papel", () => {
  it("tabla completa: retardo declarado en los 7, poses únicas, cues en la radio", () => {
    expect(TELEGRAPH_SECONDS).toBe(0.5); // (squadai.ts:24-25: «al menos medio segundo antes»)
    const tabla: Record<Tactic, { pose: string; cue: string }> = {
      press: { pose: "lean_blade", cue: "charge" },
      shield: { pose: "brace_front", cue: "order_advance" },
      snipe: { pose: "kneel_scope", cue: "spot" },
      heal: { pose: "reach_emitter", cue: "healing" },
      support: { pose: "shoulder_gun", cue: "suppress" },
      flank: { pose: "crouch_run", cue: "order_flank" },
      cover: { pose: "low_brace", cue: "order_advance" },
    };
    const poses = new Set<string>();
    for (const t of TACTICS) {
      const tg = roleTelegraph(t);
      expect(tg.wind, t).toBe(0.5);
      expect(tg.pose, t).toBe(tabla[t].pose);
      expect(tg.cue, t).toBe(tabla[t].cue);
      expect(SITUATIONS.has(tg.cue), `${t} cue en SITUATIONS`).toBe(true);
      poses.add(tg.pose);
    }
    expect(poses.size).toBe(TACTICS.length);
    // (cover y shield comparten cue; cover nunca se emite por esta vía: squad.ts:140 lo excluye)
    const emitted = TACTICS.filter((t) => t !== "cover").map((t) => roleTelegraph(t).cue);
    expect(new Set(emitted).size).toBe(emitted.length);
    expect(/t\.tactic !== "cover"/.test(srcSquad)).toBe(true);
  });
  it("todo tipo de KINDS tiene papel base; los de la tabla se reparten como se declara", () => {
    for (const k of Object.keys(KINDS)) expect(TACTICS).toContain(baseTactic(k));
    expect(baseTactic("sniper")).toBe("snipe");
    expect(baseTactic("medic")).toBe("heal");
    expect(baseTactic("guardian")).toBe("shield");
    expect(baseTactic("gunner")).toBe("support");
    expect(baseTactic("elite")).toBe("press");
    expect(baseTactic("basic")).toBe("press");
  });
});

describe("productores y banco de radio", () => {
  it("todo lo emitido por la escuadra existe en SITUATIONS; kill/taunt quedan sin emisor (petición)", () => {
    const produced = new Set<string>([
      ...[...srcSquad.matchAll(/situacion: "(\w+)"/g)].map((m) => m[1]),
      ...[...srcSquadai.matchAll(/situacion: "(\w+)"/g)].map((m) => m[1]),
      ...TACTICS.filter((t) => t !== "cover").map((t) => roleTelegraph(t).cue),
    ]);
    for (const s of produced) expect(SITUATIONS.has(s), s).toBe(true);
    expect(produced.has("kill")).toBe(false); // (solo en radio.ts:7 y en el banco: ningún emisor lo llama en src/game)
    expect(produced.has("taunt")).toBe(false);
  });
  it("el banco cubre las 13 situaciones para las 4 voces (índice en solo lectura)", () => {
    const raw = JSON.parse(readFileSync("assets/sonidos/voces/indice.json", "utf8")) as { voz: string; situacion: string }[];
    expect(new Set(raw.map((e) => e.situacion))).toEqual(SITUATIONS);
    for (const s of SITUATIONS) for (const v of VOICES) {
      expect(raw.some((e) => e.voz === v && e.situacion === s), `${v}:${s}`).toBe(true);
    }
    for (const e of raw) expect(VOICES.includes(e.voz) && SITUATIONS.has(e.situacion), `${e.voz}:${e.situacion}`).toBe(true);
  });
  it("consumidor citado: waves pasa cada aviso a radio.say; lo desconocido se descarta en silencio declarado", () => {
    expect(/radio!\.say\(c\.situacion, d\.num/.test(srcWaves)).toBe(true); // waves.ts:476
    expect(/!SITUATIONS\.has\(situacion\)\) return false/.test(srcRadio)).toBe(true); // radio.ts:74
    expect(/if \(!lines\?\.\length\) return false/.test(srcRadio)).toBe(true); // radio.ts:77
  });
});

describe("emisión simulada (Squad.tick puro, semillas concretas)", () => {
  const member = (num: number, key: string, x: number, z: number, extra: Partial<SquadMember> = {}): SquadMember =>
    ({ num, key, pos: { x, z }, alive: true, sees: false, reach: 20, ...extra });
  it("con el élite muerto y un mudo a 2 m, ningún mudo habla (el repliegue no lo voz el glitch)", () => {
    const members = [
      member(1, "elite", 12, 0),
      member(2, "glitch", 14, 0, { reach: 0 }),
      member(3, "gunner", -20, 0),
    ];
    // eliteDownAlert en puro elige al más cercano aunque sea mudo (squadai.ts:211-219)…
    const alert = eliteDownAlert(members.map((m) => ({ id: m.num, pos: m.pos, alive: m.num !== 1, kind: m.key })), "elite", { x: 12, z: 0 });
    expect(alert?.num).toBe(2);
    // …pero Squad no deja hablar a los mudos (squad.ts:35-36,211): el aviso se filtra y el repliegue queda.
    const squad = new Squad();
    squad.tick(0.25, 0, members, { x: 0, z: 0 }, () => [], {});
    members[0].alive = false;
    const out = squad.tick(0.25, 0.25, members, { x: 0, z: 0 }, () => [], {});
    for (const c of out.callouts) {
      const sp = members.find((m) => m.num === c.num)!;
      expect(MUTE.has(sp.key), `${c.situacion} por ${sp.key}`).toBe(false);
      expect(SITUATIONS.has(c.situacion), c.situacion).toBe(true);
    }
    expect(out.callouts.some((c) => c.num === 2)).toBe(false);
    expect(out.callouts.some((c) => c.situacion === "man_down")).toBe(true); // (lo dice el hablante más cercano)
  });
  it("semillas 1/42/1999: todo aviso emitido es de la radio, de un miembro y nunca de un mudo", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      const kinds = ["elite", seed % 2 ? "glitch" : "caster", "medic", "sniper", "guardian", "gunner"];
      const members: SquadMember[] = kinds.map((key, i) => {
        const a = r() * Math.PI * 2, d = 10 + r() * 18;
        return member(i + 1, key, Math.cos(a) * d, Math.sin(a) * d, { hurt: i === 4 ? 0.8 : 0 });
      });
      const byNum = new Map(members.map((m) => [m.num, m]));
      const squad = new Squad();
      const seen = new Set<string>();
      for (let tick = 0; tick < 120; tick++) {
        if (tick === 60) members[0].alive = false;
        members.forEach((m, i) => { m.sees = (((tick >> 2) + i) % 2 === 0) && m.alive; });
        const out = squad.tick(0.25, tick * 0.25, members, { x: 0, z: 0 }, () => [], {});
        for (const c of out.callouts) {
          seen.add(c.situacion);
          expect(SITUATIONS.has(c.situacion), `s${seed} t${tick} ${c.situacion}`).toBe(true);
          const sp = byNum.get(c.num);
          expect(sp, `s${seed} num=${c.num}`).toBeTruthy();
          expect(MUTE.has(sp!.key), `s${seed} ${c.situacion} por ${sp!.key}`).toBe(false);
        }
      }
      expect(seen.size).toBeGreaterThan(3);
    }
  });
});

describe("cableado pose/wind (caracterización: petición renovada)", () => {
  it("nadie en src/game lee .wind ni .pose de roleTelegraph; squad.ts:141 solo lee .cue", () => {
    let reads = 0;
    for (const f of readdirSync("src/game")) {
      if (!f.endsWith(".ts")) continue;
      reads += [...readFileSync(`src/game/${f}`, "utf8").matchAll(/roleTelegraph\([^)]*\)\.(wind|pose)/g)].length;
    }
    expect(reads).toBe(0);
    expect(/roleTelegraph\(t\.tactic\)\.cue/.test(srcSquad)).toBe(true);
    expect(readdirSync("src/game").filter((f) => f.endsWith(".ts") && readFileSync(`src/game/${f}`, "utf8").includes("TELEGRAPH_SECONDS"))).toEqual(["squadai.ts"]);
  });
});
