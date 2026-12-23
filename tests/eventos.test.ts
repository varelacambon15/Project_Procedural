// Eventos a mitad de sala (apagón, refuerzos, gas, mercader y élite): como mucho uno por sala, nunca encima de un objetivo, y
// la sala SIEMPRE se puede terminar. El mismo jugador de prueba de los objetivos (salabot.ts) los juega sobre los mapas de
// verdad: cortándolos, sin hacerles caso y yéndose de la sala.
import { describe, expect, it } from "vitest";
import { Bot, rig, type Rig, type StateView } from "./salabot";
import { RAID_ORIGIN } from "../src/game/raid";
import { RAID_THEMES, generateRaid, type RaidMap } from "../src/game/raidgen";
import { EV, ROOM_EVENTS, type RoomEvent, type RoomEventKind } from "../src/game/roomevent";
import { HAND_LEVELS, toCampaignLevel } from "../src/game/procnetlevels";
import { generateLevel, type CampaignLevel } from "../src/game/campaign";
import { partsByRole } from "../src/game/props/shapes";
import { kioskParts, leakParts } from "../src/game/props/eventparts";
import { hasKey } from "../src/i18n";

const dt = 0.1; type St = StateView & { ev?: RoomEvent; foe?: { alive: boolean }; cpEv?: { kind: string } };
type How = "lo corta" | "ni caso" | "se va";
function play(r: Rig, st: St, how: How) {
  const bot = new Bot(r, st), pay = { squad: 0, hurt: 0 }; r.mobs.hurt = 0; let t = 0, kill = 0, away = false; const first = r.mobs.list.length;
  for (; t < 160 && (!st.cleared || t < 3); t += dt) {
    kill += dt; if (kill > (t < 24 ? 6 : 1.5)) { kill = 0; const f = st.mobs.filter((x) => x.alive && !x.invulnerable); if (t > 24 || f.length > 1) f[0]?.damage(99); } // (deja a uno en pie hasta que el evento haya pasado)
    if (how === "se va" && t > 9 && t < 9.15) { away = true; bot.pos.set(RAID_ORIGIN.x + st.room.cx + st.room.w / 2 + 9, 0, RAID_ORIGIN.z + st.room.cz + st.room.d / 2 + 9); }
    if (away && t > 22) { away = false; bot.pos.copy(new Bot(r, st).pos); }
    const g = st.ev?.guide(); if (how === "lo corta" && g && !away) bot.go(g.x, g.z, 1.5, dt);
    r.raid.update(dt, bot.pos);
  }
  for (let i = 0; i < 3; i++) r.raid.update(dt, bot.pos);
  pay.squad = r.mobs.list.length - first; pay.hurt = r.mobs.hurt; return { t, bot, ...pay };
}
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = "purge"; f.limit = 0; f.event = ROOM_EVENTS[(first + k) % ROOM_EVENTS.length]; }); };
const fights = (r: Rig) => r.states.filter((s) => s.room.kind === "fight") as St[];

describe("reparto", () => {
  it("uno por sala, nunca en la primera ni donde hay objetivo o contrarreloj, sin repetir, y sin cambiar el mapa", () => {
    const n: Record<string, number> = {}; let rooms = 0, ev = 0;
    for (const size of [4, 6, 8]) for (let seed = 1; seed <= 200; seed++) {
      const o = { rooms: size as 4, difficulty: 1 as const }, m = generateRaid(seed, { ...o, objectives: true }), plain = generateRaid(seed, o), f = m.rooms.filter((x) => x.kind === "fight"), with_ = f.filter((x) => x.event);
      expect(f[0].event).toBeUndefined(); expect(new Set(with_.map((x) => x.event)).size).toBe(with_.length); expect(m.rooms.filter((x) => x.kind !== "fight" && x.event)).toEqual([]);
      for (const x of with_) { expect(x.goal).toBe("purge"); n[x.event!] = (n[x.event!] ?? 0) + 1; }
      expect(with_.length).toBeLessThanOrEqual(Math.max(1, Math.round(f.length / 3))); expect(plain.rooms.some((x) => x.event)).toBe(false);
      expect(m.rooms.map((x) => [x.cx, x.cz, x.w, x.d, x.covers.length])).toEqual(plain.rooms.map((x) => [x.cx, x.cz, x.w, x.d, x.covers.length])); rooms += f.length; ev += with_.length;
    }
    console.log(`salas de combate con evento: ${Math.round((ev / rooms) * 100)} %`, JSON.stringify(n)); for (const k of ROOM_EVENTS) expect(n[k], k).toBeGreaterThan(20);
  });
  it("campaña: ningún suceso cae en la sala de un objetivo ni dos en la misma", () => {
    const levels: CampaignLevel[] = [...HAND_LEVELS.map((l) => toCampaignLevel(l))]; for (let e = 1; e <= 10; e++) for (const n of [2, 6, 9]) levels.push(generateLevel(e, n, 77));
    let had = 0, kept = 0, onTop = 0;
    for (const l of levels) {
      if (!l.events?.length) continue; const r = rig({ level: l }, 9), order = (r.states as St[]).filter((s) => s.room.kind !== "start" || s.room.i > 0).sort((a, b) => a.room.i - b.room.i); had += l.events.length;
      for (const v of l.events) { const o = order[v.room - 1]?.obj; if (o && o.type !== "clear") onTop++; }
      for (const s of r.states as St[]) if (s.cpEv) { kept++; expect(!s.obj || s.obj.type === "clear", `${l.id} ${s.obj?.type}`).toBe(true); }
      r.raid.end();
    }
    console.log(`campaña: ${had} sucesos, ${onTop} caían sobre un objetivo; ahora 0, y salen ${kept}`); expect(kept).toBeGreaterThan(had * 0.5);
  }, 60000);
});

describe("siempre se puede terminar la sala", () => {
  it.each(RAID_THEMES.map((t, i) => [t.id, i] as const))("%s", (theme, i) => {
    const bad: string[] = [];
    for (let s = 0; s < 3; s++) {
      const r = rig({ raid: { rooms: 8, difficulty: (s % 3) as 0 | 1 | 2, theme }, prep: forced(s * 2 + i) }, 70 * i + 13 * s + 5), how = (["lo corta", "ni caso", "se va"] as const)[s];
      for (const st of fights(r)) {
        const kind = st.room.event as RoomEventKind, e = play(r, st, how), ev = st.ev, id = `${theme} ${kind} ${how}`; if (!st.cleared) { bad.push(`${id}: colgada`); continue; } if (!ev) { console.log(`${id}: no cabe`); expect(kind, id).toBe("gas"); continue; } // (el gas pide sala grande)
        if (how === "lo corta" && ["blackout", "squad", "gas"].includes(kind)) { if (!ev.cut) bad.push(`${id}: no se puede cortar`); if (kind === "gas" && e.hurt > 25) bad.push(`${id}: cerrar la llave cuesta ${e.hurt} de vida`); }
        if (how === "ni caso" && kind === "squad" && e.squad < 3) bad.push(`${id}: no llegan`);
        if (kind === "champion") { if (!st.foe) bad.push(`${id}: no sale`); else if (!st.chest) bad.push(`${id}: sin cofre`); }
        if (kind === "merchant") {
          const k = ev.spot!, a = (k.q * Math.PI) / 2; r.raid.update(dt, e.bot.pos); const b = new Bot(r, st); let sold = 0;
          for (const [j, x] of [-0.58, 0, 0.58].entries()) { const tx = k.x + Math.cos(a) * x + Math.sin(a) * 1.55, tz = k.z - Math.sin(a) * x + Math.cos(a) * 1.55; for (let q = 0; q < 400 && !b.go(tx, tz, 0.22, dt); q++) r.raid.update(dt, b.pos); const g = r.raid.stall(b.pos, 8); if (g?.good === (["heal", "ammo", "weapon"] as const)[j] && !g.sold) { g.take(); sold++; } }
          if (sold !== 3) bad.push(`${id}: solo se compran ${sold} de 3`);
        } else if (ev.phase !== "done") bad.push(`${id}: el evento sigue tras despejar`);
      }
      r.raid.end();
    }
    if (bad.length) console.log("MAL", bad.join(" · ")); expect(bad).toEqual([]);
  }, 60000);
});

describe("cada evento por dentro", () => {
  it("apagón y gas caducan solos, avisan antes y el apagado devuelve la luz", () => {
    expect(EV.squad.warn).toBeGreaterThanOrEqual(8); expect(EV.gas.warn).toBeGreaterThanOrEqual(2);
    const lit: number[] = [], r = rig({ raid: { rooms: 6, difficulty: 1, theme: "foundry" }, prep: forced(0) }, 5); (r.raid as unknown as { hooks: { onDark(k: number): void } }).hooks.onDark = (k) => lit.push(k);
    const st = fights(r)[0], b = new Bot(r, st); for (let t = 0; t < 12; t += dt) r.raid.update(dt, b.pos); expect(Math.max(...lit)).toBe(1); r.raid.end(); expect(lit[lit.length - 1]).toBe(0);
  });
  it("modelos dentro del presupuesto y textos en los dos idiomas", () => {
    for (const [n, p] of [["puesto", kioskParts()], ["tubería", leakParts()]] as const) { let t = 0; for (const g of partsByRole(p, () => 1).values()) t += g.attributes.position.count / 3; console.log(n, Math.round(t), "triángulos"); expect(t, n).toBeLessThanOrEqual(3000); }
    const two = (k: string) => expect(hasKey("en", k) && hasKey("es", k), k).toBe(true);
    for (const k of ["blackout", "squad", "gas"]) for (const s of ["warn", "go", "use", "cut"]) two(`ev.${k}.${s}`);
    for (const k of ["ev.blackout.on", "ev.blackout.off", "ev.gas.on", "ev.gas.off", "ev.squad.on", "ev.champion.warn", "ev.champion.on", "ev.champion.go", "ev.champion.ok", "ev.merchant.on", "ev.buy.heal", "ev.buy.ammo", "ev.buy.weapon"]) two(k);
  });
});
