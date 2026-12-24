// Objetivos de sala (escoltar, defender, reactor, piratear y cazar) en incursión y campaña: SIEMPRE se pueden terminar.
// Un jugador de prueba (salabot.ts) entra andando por la puerta y los juega sobre el mapa de verdad con muchas semillas y los
// diez temas, en tres supuestos: normal; el peor caso (no mata a nadie y el carro o la antena reciben fuego sin parar); y
// yéndose de la sala a medias con los enemigos caídos fuera.
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { Bot, rig, type Rig, type StateView } from "./salabot";
import { RAID_ORIGIN } from "../src/game/raid";
import { RAID_THEMES, generateRaid, type RaidMap } from "../src/game/raidgen";
import { HAND_LEVELS, toCampaignLevel } from "../src/game/procnetlevels";
import { DefendTask, EscortTask, HackTask, HuntTask, ReactorTask, TASK_KINDS, isTask, type RoomTask, type TaskKind } from "../src/game/roomtask";
import { partsByRole } from "../src/game/props/shapes";
import * as PARTS from "../src/game/props/taskparts";
import { hasKey } from "../src/i18n";

const dt = 0.1;
type How = "normal" | "peor caso" | "se va";
const keys = new Set<string>();
interface End { kind: string; result: "hecho" | "fallado" | "colgado"; t: number; chest: boolean; hurt: number }

/** Juega la sala entera. Devuelve cómo ha acabado. */
function play(r: Rig, st: StateView, how: How, limit = 260): End {
  const bot = new Bot(r, st); r.mobs.hurt = 0; let t = 0, kill = 0, task: RoomTask | null = null, away = false, failed = false, target: { x: number; z: number } | null = null;
  for (; t < limit && !st.cleared && !r.run?.failed; t += dt) {
    task = (st.task as unknown as RoomTask | null) ?? task; const live = st.task as unknown as RoomTask | null; if (task && !live) failed = true;
    // Enemigos: normal = cae uno cada 2,5 s; peor caso = solo cae el objetivo de la caza, y el fuego sobre lo protegido no para
    kill += dt;
    if (kill > 2.5) {
      kill = 0; const pal = (r.raid as unknown as { convoy: unknown }).convoy, foes = r.mobs.list.filter((f) => f.alive && !f.invulnerable && f !== pal).sort((a, b) => a.group.position.distanceTo(bot.pos) - b.group.position.distanceTo(bot.pos));
      if (how !== "peor caso" || failed || st.pre) foes[0]?.damage(99); else if (live instanceof HuntTask && !live.shielded) for (const f of foes) f.damage(99);
      if (how === "peor caso" && !live && !failed) foes[0]?.damage(99);
    }
    if (how === "peor caso") r.mobs.core?.hit(50);
    if (how === "se va" && t > 9 && t < 9.05 + dt) { away = true; bot.pos.set(RAID_ORIGIN.x + st.room.cx + st.room.w / 2 + 9, 0, RAID_ORIGIN.z + st.room.cz + st.room.d / 2 + 9); for (const f of r.mobs.list) f.group.position.set(5000, -40, 5000); }
    if (away && t > 25) { away = false; const back = new Bot(r, st); bot.pos.copy(back.pos); expect(st.cleared || st.barriers.length === 0, "la puerta sigue cerrada con el jugador fuera").toBe(true); }
    if (live && !away) {
      const g = live.guide(); keys.add(live.hud().key);
      if (live instanceof EscortTask) { const p = live.at, b = live.why === "block" ? -2 : 0; bot.go(p.x + Math.sin(p.yaw) * b, p.z + Math.cos(p.yaw) * b, b ? 0.8 : 2.2, dt); }
      else if (g) bot.go(g.x, g.z, live instanceof HuntTask ? 8 : live instanceof DefendTask ? 2.4 : live instanceof HackTask && live.cut < 0 ? 2.4 : 1.5, dt);
    } else if (!live && !away && r.raid.guideTarget() && !target) target = null;
    r.raid.update(dt, bot.pos);
  }
  if (away) bot.pos.copy(new Bot(r, st).pos);
  const chest = !!st.chest; if (chest && !r.run) { const c = st.chest!.position; for (let i = 0; i < 300 && !st.chest!.userData.open; i++) { bot.go(c.x, c.z, 1.6, dt); r.raid.update(dt, bot.pos); } expect(st.chest!.userData.open, `el cofre no se alcanza (${st.room.i} ${task?.kind} ${how}: a ${bot.pos.distanceTo(c).toFixed(1)} m)`).toBe(true); }
  return { kind: task?.kind ?? "-", result: r.run?.failed || failed ? "fallado" : st.cleared ? "hecho" : "colgado", t: Math.round(t), chest, hurt: Math.round(r.mobs.hurt) };
}
/** Incursión con un objetivo en cada sala de combate (los cinco tipos por turno). */
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
const fights = (r: Rig) => r.states.filter((s) => s.room.kind === "fight");

const table: Record<string, { n: number; ok: number; sum: number; max: number }> = {};
const note = (how: string, e: End) => { const k = `${how} · ${e.kind}`, c = (table[k] ??= { n: 0, ok: 0, sum: 0, max: 0 }); c.n++; if (e.result === "hecho") c.ok++; c.sum += e.t; c.max = Math.max(c.max, e.t); };
afterAll(() => { for (const [k, c] of Object.entries(table).sort()) console.log(`${k}: ${c.ok}/${c.n} · media ${Math.round(c.sum / c.n)} s · máx ${c.max} s`); });

describe("incursión: los cinco objetivos se terminan en los diez temas", () => {
  it.each(RAID_THEMES.map((t, i) => [t.id, i] as const))("%s", (theme, i) => {
    const bad: string[] = [];
    for (let s = 0; s < 5; s++) {
      const seed = 100 * i + 17 * s + 3, r = rig({ raid: { rooms: 8, difficulty: (s % 3) as 0 | 1 | 2, theme }, prep: forced(s * 2 + i) }, seed);
      for (const [n, st] of fights(r).entries()) {
        const how = (["normal", "peor caso", "se va"] as const)[(n + s + Math.floor(n / 5)) % 3], e = play(r, st, how); note(how, e);
        // Yéndose a medias se puede perder el cofre, nunca quedarse atascado
        if (how === "se va" ? e.result === "colgado" : e.result !== "hecho" || !e.chest) bad.push(`${seed}/${st.room.i} ${how} ${e.kind}: ${e.result} en ${e.t} s`);
        if (st.barriers.length) bad.push(`${seed}/${st.room.i}: puertas cerradas al acabar`);
      }
      if (r.out.failed) bad.push(`${seed}: la partida se ha perdido`); r.raid.end(); expect(r.mobs.core).toBeNull();
    }
    expect(bad).toEqual([]);
  }, 60000);
});

describe("incursión: fallar no acaba la partida", () => {
  it.each(TASK_KINDS.map((k) => [k]))("%s: sin hacerle caso, no hay cofre, llegan refuerzos y la sala se abre al limpiarla", (kind) => {
    const r = rig({ raid: { rooms: 6, difficulty: 1, theme: "arena" }, prep: (m) => { for (const f of m.rooms) if (f.kind === "fight") f.goal = kind; } }, 77), st = fights(r)[1], bot = new Bot(r, st);
    let t = 0; const door = bot.pos.clone();
    for (; t < 400 && (st.task || t < 1); t += dt) {
      const k = st.task as unknown as RoomTask | null, down = (k instanceof EscortTask || k instanceof DefendTask) && k.down, g = k?.guide();
      if (down && g) bot.go(g.x, g.z, 2, dt); else bot.go(door.x, door.z, 0.5, dt); // (arregla lo que se cae, pero no lo acompaña)
      k?.hit(50); r.raid.update(dt, bot.pos);
    }
    expect(st.cleared).toBe(false); expect(r.said).toContain(`ob.${kind}.fail`); expect(st.mobs.filter((f) => f.alive).length + st.queue.length).toBeGreaterThan(0);
    expect(st.mobs.some((f) => f.invulnerable)).toBe(false); expect(r.mobs.core).toBeNull();
    for (let k = 0; k < 300 && !st.cleared; k++) { for (const f of r.mobs.list) f.damage(99); r.raid.update(dt, bot.pos); }
    expect(st.cleared).toBe(true); expect(st.chest).toBeUndefined(); expect(st.barriers.length).toBe(0); expect(r.out.failed).toBe(0); r.raid.end();
  });
});

describe("campaña: los objetivos de los niveles a mano se terminan", () => {
  const lv = HAND_LEVELS.map(toCampaignLevel), kindOf = (t: string): TaskKind | null => (t === "eliminate" ? "hunt" : isTask(t) ? t : null);
  const cases = lv.flatMap((l) => l.objectives.flatMap((o, k) => (kindOf(o.type) ? [[`${l.id} ${o.type}`, l, k] as const] : [])));
  it("cada etapa jugable tiene los cinco repartidos", () => {
    const all = new Set(cases.map(([, l, k]) => kindOf(l.objectives[k].type))); expect([...all].sort()).toEqual([...TASK_KINDS].sort());
  });
  it.each(cases)("%s", (_n, l, k) => {
    const bad: string[] = [];
    for (const seed of [1, 2]) for (const how of ["normal", "peor caso"] as const) {

      const r = rig({ level: l }, seed); r.run!.idx = k; const st = r.states.find((s) => s.obj === l.objectives[k])!;
      r.raid.update(dt, new THREE.Vector3()); const e = play(r, st, how); note(`campaña ${how}`, e);
      if (e.result !== "hecho" || r.run!.idx !== k + 1) bad.push(`semilla ${seed} ${how}: ${e.result} en ${e.t} s`); r.raid.end();
    }
    expect(bad).toEqual([]);
  }, 40000);
});

describe("mecánicas", () => {
  it("la ruta del carro nunca pisa una cobertura y el carro no sale del suelo de la sala", () => {
    let routes = 0, steps = 0, inside = 0, across = 0;
    for (const [i, th] of RAID_THEMES.entries()) for (const seed of [5]) {
      const r = rig({ raid: { rooms: 8, difficulty: 0, theme: th.id }, prep: (m) => { for (const f of m.rooms) if (f.kind === "fight") f.goal = "escort"; } }, seed * 31 + i);
      for (const st of fights(r)) {
        r.raid.update(dt, new Bot(r, st).pos); const k = st.task as unknown as RoomTask; if (!(k instanceof EscortTask)) continue; routes++;
        const own = (st as unknown as { cartBox: THREE.Box3 }).cartBox, solid = r.colliders.filter((b) => b !== own && b.max.y > 0.12 && b.min.y < 1.6);
        for (k.s = 0; k.s < k.len; k.s += 0.2) { const p = k.at; steps++; if (solid.some((b) => p.x > b.min.x - 0.4 && p.x < b.max.x + 0.4 && p.z > b.min.z - 0.4 && p.z < b.max.z + 0.4)) inside++; }
        // Lo que hacía antes el dron: línea recta de punta a punta
        const a = k.route[0], b = k.route[k.route.length - 1]; if (solid.some((q) => { for (let u = 0; u <= 1; u += 0.02) { const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u; if (x > q.min.x && x < q.max.x && z > q.min.z && z < q.max.z) return true; } return false; })) across++;
      }
      r.raid.end();
    }
    console.log(`escolta: ${routes} rutas, ${steps} puntos, ${inside} dentro de algo; en línea recta habrían atravesado algo ${across}`);
    expect(routes).toBeGreaterThan(50); expect(inside).toBe(0); expect(across).toBeGreaterThan(5);
  }, 60000);
  const one = (kind: TaskKind) => { const r = rig({ raid: { rooms: 6, difficulty: 0, theme: "arena" }, prep: (m) => { for (const f of m.rooms) if (f.kind === "fight") f.goal = kind; } }, 12), st = fights(r)[1], bot = new Bot(r, st); r.raid.update(dt, bot.pos); return { r, st, bot, k: st.task as unknown as RoomTask }; };
  it("piratear: alejarse lo pausa sin perder lo hecho, y con un repetidor caído la consola no avanza", () => {
    const { r, k } = one("hack"); const h = k as HackTask, at = new THREE.Vector3(h.at.x + 1, 0, h.at.z), far = new THREE.Vector3(h.at.x + 9, 0, h.at.z);
    for (let i = 0; i < 40; i++) r.raid.update(dt, at); const a = h.prog; expect(a).toBeGreaterThan(2);
    for (let i = 0; i < 20; i++) r.raid.update(dt, far); expect(h.prog).toBeCloseTo(a, 0); expect(h.link).toBe(0); expect(r.said).toContain("ob.hack.lost");
    for (let i = 0; i < 90 && h.cut < 0; i++) r.raid.update(dt, at); expect(h.cut).toBe(0); const b = h.prog; for (let i = 0; i < 40; i++) r.raid.update(dt, at); expect(h.prog).toBe(b);
    for (let i = 0; i < 14; i++) r.raid.update(dt, new THREE.Vector3(h.relays[0].x + 0.9, 0, h.relays[0].z)); expect(h.cut).toBe(-1); r.raid.end();
  });
  it("reactor: por pasos y en orden; la descarga avisa 3 s, hace daño cerca y no detrás de una cobertura ni lejos", () => {
    const { r, k } = one("reactor"); const q = k as ReactorTask, near = new THREE.Vector3(q.at.x + 3, 0, q.at.z), far = new THREE.Vector3(q.at.x + 20, 0, q.at.z);
    for (let i = 0; i < 60; i++) r.raid.update(dt, new THREE.Vector3(q.breaker.x + 1, 0, q.breaker.z)); expect(q.trip).toBe(0); // (sin válvulas no hay corte)
    const blast = (p: THREE.Vector3) => { q.heat = 0.999; q.warn = 0; r.mobs.hurt = 0; let warn = 0; const n = q.bursts; for (let i = 0; i < 60 && q.bursts === n; i++) { r.raid.update(dt, p); if (q.warn > 0) warn += dt; } return { hurt: r.mobs.hurt, warn }; };
    r.colliders.push(new THREE.Box3(new THREE.Vector3(q.at.x - 4, 0, q.at.z - 3), new THREE.Vector3(q.at.x - 2.6, 2, q.at.z + 3)));
    const a = blast(near); expect(a.hurt).toBeGreaterThan(30); expect(a.hurt).toBeLessThan(60); expect(a.warn).toBeGreaterThan(2.7);
    expect(blast(new THREE.Vector3(q.at.x - 5.2, 0, q.at.z)).hurt).toBe(0); q.bursts = 0; expect(blast(far).hurt).toBe(0); r.raid.end();
  });
  it("caza: con guardaespaldas cerca no se le puede dañar; sin ellos, sí; y si se cae de la sala, vuelve", () => {
    const { r, st, bot, k } = one("hunt"); const prey = (st as unknown as { prey: StateView["mobs"][0] }).prey, G = (st as unknown as { guards: StateView["mobs"] }).guards;
    for (const g of st.mobs) g.group.position.copy(prey.group.position); r.raid.update(dt, bot.pos); r.raid.update(dt, bot.pos); expect(G.length).toBe(3); expect(prey.invulnerable).toBe(true);
    prey.group.position.set(9000, -50, 0); for (let i = 0; i < 25; i++) r.raid.update(dt, bot.pos); expect(Math.abs(prey.group.position.x - RAID_ORIGIN.x - st.room.cx)).toBeLessThan(st.room.w / 2);
    for (const g of G) g.damage(99); for (let i = 0; i < 10; i++) r.raid.update(dt, bot.pos); expect(prey.invulnerable).toBe(false); prey.damage(99); r.raid.update(dt, bot.pos); expect(st.cleared).toBe(true); expect(k.status).toBe("done"); r.raid.end();
  });
});

describe("reparto, modelos y textos", () => {
  it("la incursión lleva objetivos en menos de la mitad de las salas, nunca en la primera, y el mapa no cambia", () => {
    for (const rooms of [4, 6, 8]) {
      let f = 0, n = 0, with0 = 0; const by: Record<string, number> = {};
      for (let s = 1; s <= 400; s++) {
        const a = generateRaid(s * 7919, { rooms, difficulty: 0 }), m = generateRaid(s * 7919, { rooms, difficulty: 0, objectives: true }), fi = m.rooms.filter((x) => x.kind === "fight"), t = fi.filter((x) => isTask(x.goal));
        expect(isTask(fi[0].goal)).toBe(false); expect(t.length).toBeLessThanOrEqual(fi.length / 2); if (fi.length >= 3) expect(t.length).toBeGreaterThanOrEqual(1); if (t.length <= 5) expect(new Set(t.map((x) => x.goal)).size).toBe(t.length);
        expect(m.rooms.map((x) => [x.cx, x.cz, x.w, x.d, x.covers.length, x.enemies.join()])).toEqual(a.rooms.map((x) => [x.cx, x.cz, x.w, x.d, x.covers.length, x.enemies.join()]));
        f += fi.length; n += t.length; if (!t.length) with0++; for (const x of t) by[x.goal] = (by[x.goal] ?? 0) + 1;
      }
      console.log(`${rooms} salas: ${n}/${f} de combate con objetivo (${Math.round((100 * n) / f)} %), ${with0} incursiones de 400 sin ninguno`, by); expect(n / f).toBeGreaterThan(0.15); expect(n / f).toBeLessThan(0.5);
      for (const k of TASK_KINDS) expect(by[k]).toBeGreaterThan(10);
    }
  });
  it("cada máquina tiene como mucho 3.000 triángulos, con sus partes móviles", () => {
    const tris = (p: ReturnType<typeof PARTS.cartParts>) => [...partsByRole(p, () => 1).values()].reduce((a, g) => a + g.attributes.position.count / 3, 0);
    const T = { carro: tris(PARTS.cartParts()), muelle: tris(PARTS.dockParts()), antena: tris(PARTS.antennaParts()), reactor: tris(PARTS.reactorParts()) + tris(PARTS.rodParts()), válvula: tris(PARTS.valveParts()) + tris(PARTS.wheelParts()), consola: tris(PARTS.consoleParts()), seccionador: tris(PARTS.breakerParts()) + tris(PARTS.leverParts()), repetidor: tris(PARTS.relayParts()) };
    console.log(T); for (const [k, n] of Object.entries(T)) { expect(n, k).toBeLessThanOrEqual(3000); expect(n, k).toBeGreaterThan(900); }
  });
  it("todo lo que dicen está en los dos idiomas y con los mismos huecos", () => {
    const src = readFileSync(new URL("../src/i18n.ts", import.meta.url), "utf8"), D = new Map<string, string[]>(); // (primero inglés, luego español)
    for (const m of src.matchAll(/"(ob\.[\w.]+|cp\.(?:obj|goal|done)\.(?:defend|reactor))": "([^"]*)"/g)) D.set(m[1], [...(D.get(m[1]) ?? []), m[2]]);
    expect(D.size).toBeGreaterThan(50); for (const k of keys) expect(D.has(k), k).toBe(true); const h = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort();
    for (const [k, v] of D) { expect(v.length, k).toBe(2); expect(hasKey("en", k) && hasKey("es", k), k).toBe(true); expect(h(v[1]), k).toEqual(h(v[0])); expect(v[1], k).not.toBe(v[0]); }
  });
});

describe("nada dentro de un pilar", () => {
  // En archive, datacore, labyrinth y biolab los pilares se dibujan sin caja de colisión: mirando solo las cajas, la antena salía dentro.
  it("ni las piezas ni la ruta del carro caen dentro de pilares o estantes, tengan caja o no", () => {
    let spots = 0, inside = 0, route = 0, routeIn = 0;
    for (const kind of TASK_KINDS) for (const theme of ["archive", "datacore", "labyrinth", "biolab", "citadel"] as const) for (const seed of [1, 2]) {
      const r = rig({ raid: { rooms: 6, difficulty: 0, theme, objectives: true }, prep: (m) => { for (const f of m.rooms) if (f.kind === "fight") f.goal = kind; } }, seed);
      for (const st of r.states.filter((s) => s.room.kind === "fight")) {
        const rm = st.room; r.raid.update(0.05, new THREE.Vector3(700 + rm.cx, 0, rm.cz)); if (!st.task) continue;
        const hit = (x: number, z: number) => rm.covers.some((c) => (c.kind === "pillar" || c.kind === "rack") && (c.y ?? 0) < 1 && Math.abs(x - 700 - c.x) < c.w / 2 + 0.2 && Math.abs(z - c.z) < c.d / 2 + 0.2);
        for (const q of st.task.spots) { spots++; if (hit(q.x, q.z)) inside++; }
        if (st.task.kind === "escort") { const k = st.task as EscortTask; for (k.s = 0; k.s < k.len; k.s += 0.25) { route++; if (hit(k.at.x, k.at.z)) routeIn++; } }
      }
      r.raid.end();
    }
    console.log(`piezas ${spots}, dentro ${inside}; ruta ${route}, dentro ${routeIn}`);
    expect(spots).toBeGreaterThan(150); expect([inside, routeIn]).toEqual([0, 0]);
  }, 200000);
});

// Reparto en datos puros (tools/objetivos-sala.ts, 2000 semillas): compatibilidad sala-tarea.
// El bloque pesado de arriba juega las salas; este solo genera mapas, sin montar la incursión.
describe("reparto: compatibilidad sala-objetivo (datos)", () => {
  const NEED = { escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 } as const; // roomtask.ts:261
  const gen = (seed: number) => generateRaid(seed, { rooms: ([6, 8, 10] as const)[seed % 3], difficulty: (seed % 3) as 0 | 1 | 2, objectives: true });
  const tasksOf = (seed: number) => gen(seed).rooms.filter((r) => r.kind === "fight" && isTask(r.goal));
  it("cada tarea repartida supera la huella de su sala (fallaban s3, s4, s13, s42, s80 y s81)", () => {
    for (let seed = 1; seed <= 120; seed++) for (const f of tasksOf(seed)) {
      expect((f.w * f.d) * 0.25, `s${seed} sala${f.i} ${f.goal} ${f.w}x${f.d}`).toBeGreaterThan(NEED[f.goal as keyof typeof NEED]);
      if (f.goal === "escort") expect(Math.max(f.w, f.d), `s${seed} sala${f.i} escort`).toBeGreaterThanOrEqual(24);
    }
  });
  it("sin repetir tipo en la misma incursión", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const kinds = tasksOf(seed).map((f) => f.goal);
      expect(new Set(kinds).size, `s${seed}: ${kinds.join(",")}`).toBe(kinds.length);
    }
  });
  it("con objetivos, el mapa solo cambia en goal/limit/evento y a lo sumo un forzado sobre contrarreloj", () => {
    const strip = (rooms: ReturnType<typeof gen>["rooms"]) => rooms.map(({ goal: _g, limit: _l, event: _e, ...r }) => r);
    for (let seed = 1; seed <= 40; seed++) {
      const size = ([6, 8, 10] as const)[seed % 3], difficulty = (seed % 3) as 0 | 1 | 2;
      const m = gen(seed), plain = generateRaid(seed, { rooms: size, difficulty });
      expect(strip(m.rooms), `s${seed}`).toEqual(strip(plain.rooms));
      expect(m.corridors, `s${seed}`).toEqual(plain.corridors);
      const forced = m.rooms.filter((r, i) => plain.rooms[i].goal === "timed" && isTask(r.goal));
      expect(forced.length, `s${seed} forzados`).toBeLessThanOrEqual(1);
    }
  });
});
