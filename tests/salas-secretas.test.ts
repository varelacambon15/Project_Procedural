// Salas secretas, atajos y retos (secretplan.ts, raidextras.ts, dares.ts): muchas semillas, los diez temas y los niveles de
// campaña. Lo que importa: que nunca dejen dentro una llave, un objetivo, la salida o a un enemigo; que el mapa se pueda
// acabar sin tocarlos; y que la secreta sea siempre alcanzable una vez abierta.
import { rig, Bot, type Rig } from "./salabot";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { hasKey } from "../src/i18n";
import { corridorLegs } from "../src/game/corridorplan";
import { Dare, setupDare } from "../src/game/dares";
import { raidPlan } from "../src/game/floorplan";
import { campaignRaidOptions, generateLevel, planLevel, prepareCampaignMap } from "../src/game/campaign";
import { campaignLevel, handLevel, toCampaignLevel } from "../src/game/procnetlevels";
import { partsByRole } from "../src/game/props/shapes";
import { dareParts, plateParts, SECRET_LOOKS } from "../src/game/props/secretparts";
import { RAID_ORIGIN } from "../src/game/raid";
import { doorsOf, generateRaid, RAID_THEMES, rng, type RaidMap, type RaidOptions } from "../src/game/raidgen";
import { RoomGrid } from "../src/game/roomgrid";
import { corridorRects, DARE_KINDS, depths, planExtras, SECRET_STYLE, secretAt, secretChest, secretInner, secretLane, secretOuter, type Rect } from "../src/game/secretplan";

const ALL = { secret: 1, shortcut: 1, dare: 1 }, O = RAID_ORIGIN, THEMES = RAID_THEMES.map((t) => t.id);
const hit = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const rect = (r: { cx: number; cz: number; w: number; d: number }, m = 0): Rect => ({ x0: r.cx - r.w / 2 - m, x1: r.cx + r.w / 2 + m, z0: r.cz - r.d / 2 - m, z1: r.cz + r.d / 2 + m });
const strip = (m: RaidMap) => JSON.stringify({ rooms: m.rooms, corridors: m.corridors.filter((c) => !c.service) });
const LAYOUTS = [undefined, "linear", "patio", "open", "floors", "zigzag", "spiral"] as const;
/** Rejilla de todo el mapa con los colisionadores del juego: a qué se llega andando desde un punto. */
function world(r: Rig, from: { x: number; z: number }) {
  const xs = r.map.rooms.flatMap((q) => [q.cx - q.w / 2, q.cx + q.w / 2]), zs = r.map.rooms.flatMap((q) => [q.cz - q.d / 2, q.cz + q.d / 2]);
  // (las tarimas de los pasillos se suben en dos peldaños de 0,4 m: para esta rejilla, que no sabe de peldaños, son suelo)
  const inRoom = (b: THREE.Box3) => r.map.rooms.some((q) => hit({ x0: b.min.x - O.x, x1: b.max.x - O.x, z0: b.min.z - O.z, z1: b.max.z - O.z }, rect(q))), solid = r.colliders.filter((b) => b.max.y > 0.81 || inRoom(b));
  return new RoomGrid({ x0: O.x + Math.min(...xs) - 12, x1: O.x + Math.max(...xs) + 12, z0: O.z + Math.min(...zs) - 12, z1: O.z + Math.max(...zs) + 12 }, solid, [from], { radius: 0.36, step: 0.42 });
}
const run = (r: Rig, s: number, p: THREE.Vector3) => { for (let t = 0; t < s; t += 0.05) r.raid.update(0.05, p); };
const far = new THREE.Vector3(O.x, 0, O.z);

describe("reparto (mapa puro)", () => {
  it("no cambia el mapa de siempre, no se solapa con nada y nunca cae donde hay que ir por obligación", () => {
    const seen = { secret: 0, shortcut: 0, dare: 0, n: 0, auto: 0 };
    for (const theme of THEMES) for (let i = 0; i < 42; i++) {
      const opt: RaidOptions = { rooms: [5, 6, 8, 10][i % 4], difficulty: (i % 3) as 0 | 1 | 2, theme, layout: LAYOUTS[i % 7], objectives: i % 2 === 0, vertical: i % 9 === 0 }, seed = 1000 + i * 7919;
      const base = strip(generateRaid(seed, opt)), m = generateRaid(seed, opt), dep = depths(m), e = planExtras(m, ALL); seen.n++; if (opt.layout === undefined || opt.layout === "open") seen.auto++;
      expect(strip(m), `${theme} ${seed}`).toBe(base);
      if (e.secret) {
        seen.secret++; const s = e.secret, host = m.rooms[s.host], box = secretOuter(s);
        expect(host.kind === "boss" || host.goal !== "purge" || !!host.sealed || (host.kind === "start" && host.i > 0)).toBe(false);
        for (const q of m.rooms) if (q !== host) expect(hit(rect(q, 1), box), `${theme} ${seed} sala ${q.i}`).toBe(false);
        for (const q of corridorRects(m)) expect(hit(q, box), `${theme} ${seed} pasillo`).toBe(false);
        expect(hit(rect(host), secretInner(s))).toBe(false);
        for (const c of host.covers) if ((c.y ?? 0) < 2.6) expect(hit({ x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 }, secretLane(s))).toBe(false);
      }
      if (e.shortcut) {
        seen.shortcut++; const c = e.shortcut.corridor, A = m.rooms[c.a], B = m.rooms[c.b];
        expect(m.corridors.filter((q) => q.service)).toEqual([c]);
        for (const q of [A, B]) expect(q.kind === "boss" || (q.kind === "start" && q.i > 0)).toBe(false);
        expect(dep[e.shortcut.deep]).toBeGreaterThanOrEqual(dep[e.shortcut.shallow] + 2);
        const legs = corridorRects({ ...m, corridors: [c] }), rest = corridorRects({ ...m, corridors: m.corridors.filter((q) => q !== c) });
        for (const l of legs) { for (const q of rest) expect(hit(l, q)).toBe(false); for (const q of m.rooms) if (q !== A && q !== B) expect(hit(l, rect(q, 1))).toBe(false); }
        expect(corridorLegs(m, c)).toHaveLength(1);
      }
      if (e.dare) { seen.dare++; const q = m.rooms[e.dare.room]; expect(q.kind).toBe("fight"); expect(q.goal).toBe("purge"); if (e.dare.room === e.secret?.host) expect(m.rooms.filter((x) => x.kind === "fight" && x.goal === "purge" && x.enemies.length && Math.min(x.w, x.d) >= 18 && !x.enemies.includes("warden") && !x.event)).toHaveLength(1); }
    }
    expect(seen.secret / seen.n).toBeGreaterThan(0.95); expect(seen.dare / seen.n).toBeGreaterThan(0.7); expect(seen.shortcut / seen.auto).toBeGreaterThan(0.12); // (solo caben con salas vecinas sin paso: reparto normal y abierto)
  }, 60000);
  it("como mucho una de cada por mapa y con la frecuencia prevista", () => {
    let s = 0; const N = 300; for (let i = 0; i < N; i++) if (planExtras(generateRaid(77 + i * 131, { rooms: 6, difficulty: 1 })).secret) s++;
    expect(s / N).toBeGreaterThan(0.45); expect(s / N).toBeLessThan(0.65);
  }, 30000);
  it("cada tema tiene su puerta, su pista y su mecanismo, todos por debajo de 3.000 triángulos", () => {
    const sigs = new Set<string>();
    for (const t of THEMES) {
      const L = SECRET_LOOKS[t]; expect(L, t).toBeTruthy(); sigs.add(`${L.anim}|${SECRET_STYLE[t].act}|${L.inside}`);
      const tris = (p: Parameters<typeof partsByRole>[0]) => [...partsByRole(p, () => 1).values()].reduce((a, g) => a + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
      for (const p of [L.leaf, L.trigger, L.move, L.frame, L.link(1.2)]) expect(tris(p), t).toBeLessThanOrEqual(3000);
      for (const k of [`se.hint.${t}`, `se.${SECRET_STYLE[t].act}.${t}`]) for (const l of ["es", "en"] as const) expect(hasKey(l, k), `${l} ${k}`).toBe(true);
    }
    expect(sigs.size).toBe(THEMES.length); expect([...partsByRole([...dareParts(), ...plateParts()], () => 1).values()].reduce((a, g) => a + g.attributes.position.count / 3, 0)).toBeLessThan(3000);
    const keys = ["se.found", "sc.use", "sc.far", "sc.open", "da.title", "da.ready", "da.wait", "da.echo.play", "da.echo.watch", "da.echo.again", "da.win", "da.lose", "da.aim.go", "da.run.go", ...DARE_KINDS.flatMap((k) => [`da.${k}.use`, `da.${k}.start`])];
    for (const k of keys) for (const l of ["es", "en"] as const) expect(hasKey(l, k), `${l} ${k}`).toBe(true);
  });
});

describe("dentro del juego (raid.ts con sus colisionadores)", () => {
  /** Comprueba un mapa montado: cerrado, abierto y vuelto a cerrar todo lo opcional. */
  function check(r: Rig, bare: Rig, tag: string) {
    const e = r.map.extras!, s0 = r.map.rooms[0], start = { x: O.x + s0.cx, z: O.z + s0.cz }, x = r.raid.extras!;
    let g = world(r, start); const mid = (i: number) => { const q = r.map.rooms[i]; return doorsOf({ ...r.map, corridors: r.map.corridors.filter((c) => !c.service) }, q).map((s) => ({ x: O.x + q.cx + (s === "e" ? q.w / 2 - 1.5 : s === "w" ? 1.5 - q.w / 2 : 0), z: O.z + q.cz + (s === "n" ? q.d / 2 - 1.5 : s === "s" ? 1.5 - q.d / 2 : 0) })); };
    // Sin abrir nada: a todas las salas (llaves, objetivos, jefe y salida van siempre en ellas) se llega igual
    // que en el mismo mapa sin extras. (Se compara con él: en alguna sala de datacore los armarios del tema ya estrechan el paso)
    const g0 = world(bare, start), lost = r.map.rooms.filter((q) => mid(q.i).some((p) => g0.reachable(p.x, p.z) && !g.reachable(p.x, p.z))).map((q) => `${q.i} ${q.kind}`); bare.raid.end();
    expect(lost, tag).toEqual([]);
    if (e.secret) {
      const s = e.secret, inn = secretInner(s), box = { x0: O.x + inn.x0, x1: O.x + inn.x1, z0: O.z + inn.z0, z1: O.z + inn.z1 }, c = secretChest(s), front = secretAt(s, 0, -1.2), trig = secretAt(s, s.hand * 1.55, -1.1);
      const inside = (p: { x: number; z: number }) => p.x > box.x0 - 1 && p.x < box.x1 + 1 && p.z > box.z0 - 1 && p.z < box.z1 + 1;
      for (const p of [front, trig]) expect(g.reachable(O.x + p.x, O.z + p.z), `${tag} delante`).toBe(true);
      expect(g.reachable(O.x + c.x, O.z + c.z), `${tag} cerrada`).toBe(false);
      // Nada obligatorio dentro: ni enemigos, ni objetivos, ni la baliza de salida, ni otros cofres
      for (const m of r.mobs.list) expect(inside(m.group.position), `${tag} enemigo`).toBe(false);
      for (const st of r.states) { expect(st.chest ? inside(st.chest.position) : false).toBe(false); expect(st.room.i === s.host && !!st.obj, `${tag} objetivo en la anfitriona`).toBe(false); }
      const gt = r.raid.guideTarget(); if (gt) expect(inside(gt.pos)).toBe(false);
      expect(raidPlan(r.map, { x: 0, z: 0, yaw: 0 }).rects).toHaveLength(r.map.rooms.length);
      x.fire(); run(r, 3.6, far); expect(s.open, tag).toBe(true);
      expect(raidPlan(r.map, { x: 0, z: 0, yaw: 0 }).rects).toHaveLength(r.map.rooms.length + 1);
      g = world(r, start); const near = [0.9, 1.2, 1.5].some((k) => { const q = secretAt(s, s.shift, s.d + 0.15 - k); return g.reachable(O.x + q.x, O.z + q.z); }); expect(near, `${tag} abierta: hasta el cofre`).toBe(true);
    }
    if (e.shortcut) {
      const c = e.shortcut, A = { x: O.x + c.x, z: O.z + c.z }, step = (k: number) => ({ x: A.x + (c.alongZ ? 0 : k * c.dir), z: A.z + (c.alongZ ? k * c.dir : 0) });
      g = world(r, start); // (cerrado: los dos lados se alcanzan, cada uno por su sala, y desde fuera no se puede abrir)
      for (const [k, room] of [[-1.2, c.shallow], [1.2, c.deep]]) if (mid(room).some((p) => g0.reachable(p.x, p.z))) expect(g.reachable(step(k).x, step(k).z), `${tag} atajo ${k}`).toBe(true);
      const look = { x: c.alongZ ? 0 : c.dir, z: c.alongZ ? c.dir : 0 }, out = step(-1.4), pin = new THREE.Vector3(out.x, 0, out.z);
      expect(r.raid.extraPrompt(pin, look.x, look.z)).toEqual({ key: "sc.far", use: false }); expect(r.raid.extraUse(pin, look.x, look.z)).toBe(false);
      const lv = new THREE.Vector3(step(1.5).x, 0, step(1.5).z), dx = c.alongZ ? -1 : 0, dz = c.alongZ ? 0 : -1;
      expect(r.raid.extraPrompt(lv, dx, dz)?.key).toBe("sc.use"); expect(raidPlan(r.map, { x: 0, z: 0, yaw: 0 }).paths).toHaveLength(r.map.corridors.length - 1);
      const blocked = () => r.colliders.some((b) => b.max.y > 1 && b.min.y < 1 && A.x > b.min.x && A.x < b.max.x && A.z > b.min.z && A.z < b.max.z);
      expect(blocked()).toBe(true); expect(r.raid.extraUse(lv, dx, dz)).toBe(true); run(r, 1.4, far); expect(blocked()).toBe(false); expect(c.corridor.open).toBe(true);
      expect(raidPlan(r.map, { x: 0, z: 0, yaw: 0 }).paths).toHaveLength(r.map.corridors.length);
    }
    const d = x.dare; if (d) { for (const q of [d.set, ...(d.set.kind === "run" ? d.set.spots : [])]) { const pt = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => g.reachable(q.x + a, q.z + b)); expect(pt, `${tag} reto`).toBe(true); } }
    const n = r.colliders.length; expect(n).toBeGreaterThan(0); r.raid.end(); expect(r.colliders).toHaveLength(0);
    return { secret: !!e.secret, shortcut: !!e.shortcut, dare: d?.set.kind ?? "" };
  }
  /** El mismo nivel de campaña sin nada opcional. */
  const plain = (l: Parameters<typeof prepareCampaignMap>[1], seed: number) => { const run = planLevel(l, seed); return rig({ raid: { ...campaignRaidOptions(seed, l), secrets: undefined }, prep: (m) => prepareCampaignMap(m, l, run) }, seed); };
  for (const theme of THEMES) it(`incursión, ${theme}: todo alcanzable cerrado, y la secreta y el atajo se abren y se recorren`, () => {
    let sec = 0; const kinds = new Set<string>();
    for (let i = 0; i < 5; i++) { const opt: RaidOptions = { rooms: [6, 8][i % 2], difficulty: 0, theme, objectives: true }, r = rig({ raid: { ...opt, secrets: ALL } }, 31 + i * 5711); r.raid.update(0.05, far); const o = check(r, rig({ raid: opt }, 31 + i * 5711), `${theme} ${31 + i * 5711}`); if (o.secret) sec++; kinds.add(o.dare); }
    expect(sec).toBeGreaterThanOrEqual(4); expect(kinds.size).toBeGreaterThan(1);
  }, 60000);
  it("campaña: en todas las etapas se puede acabar sin tocar nada opcional y ningún objetivo cae dentro", () => {
    let sec = 0, n = 0;
    for (let e = 1; e <= 10; e++) for (const k of [2, 5, 9]) { const l = campaignLevel(e, k, 40 + e * 13 + k), r = rig({ level: { ...l, secret: true } }, 500 + e * 91 + k); r.raid.update(0.05, far); n++; if (check(r, plain(l, 500 + e * 91 + k), `${e}-${k}`).secret) sec++; }
    expect(sec / n).toBeGreaterThan(0.7);
  }, 100000);
  it("los niveles escritos a mano con sala secreta la llevan; los demás, según la suerte", () => {
    const l = toCampaignLevel(handLevel(1, 5)!); expect(l.secret).toBe(true); expect("secret" in generateLevel(4, 2, 9)).toBe(false);
    const r = rig({ level: l }, 4242); expect(r.map.extras!.secret).toBeTruthy(); r.raid.end();
  });
  it("sin `secrets` (hack, ascensor y defensa) no hay nada de esto", () => { const r = rig({ raid: { rooms: 6, difficulty: 0 } }, 5); expect(r.raid.extras).toBeNull(); expect(r.map.extras).toBeUndefined(); expect(r.raid.extraPrompt(far, 0, 1)).toBeNull(); });
  it("sobre la puerta sigue habiendo pared y a los lados también (de fuera no se ve el hueco)", () => {
    for (const theme of THEMES) {
      const r = rig({ raid: { rooms: 6, difficulty: 0, theme, secrets: ALL } }, 31), s = r.map.extras!.secret!, g = (r.raid as unknown as { group: THREE.Group }).group; g.updateMatrixWorld(true);
      const ray = new THREE.Raycaster();
      for (const [u, y] of [[0, 2.8], [-1.2, 1], [1.2, 1], [-1.2, 2.8], [1.2, 2.8], [0, 1.2]]) { const q = secretAt(s, u, -3); ray.set(new THREE.Vector3(O.x + q.x, y, O.z + q.z), new THREE.Vector3(s.ox, 0, s.oz)); ray.far = 3.6; const h = ray.intersectObject(g, true).filter((x) => { const m = (x.object as THREE.Mesh).material as THREE.Material; return m && m.visible && !m.transparent; }); expect(h.length, `${theme} u ${u} y ${y}`).toBeGreaterThan(0); }
      // Y por el vano, ya abierto, no cruza nada a la altura del cuerpo (en el reactor pasaba una tubería del tema)
      r.raid.extras!.fire(); run(r, 3.6, far); g.updateMatrixWorld(true);
      for (const y of [0.6, 1.12, 1.6]) for (const u of [-0.4, 0, 0.4]) { const q = secretAt(s, u, -4); ray.set(new THREE.Vector3(O.x + q.x, y, O.z + q.z), new THREE.Vector3(s.ox, 0, s.oz)); ray.far = 5.4; const h = ray.intersectObject(g, true).filter((x) => { const m = (x.object as THREE.Mesh).material as THREE.Material; let o: THREE.Object3D | null = x.object, vis = true; while (o) { vis &&= o.visible; o = o.parent; } return vis && m?.visible && !m.transparent && (x.object as THREE.Mesh).isMesh; }); expect(h.map((x) => +x.distance.toFixed(2)), `${theme} vano u ${u} y ${y}`).toEqual([]); }
      r.raid.end();
    }
  }, 60000);
  it("lo que se dispara recibe el tiro sin nada delante, y lo que se usa responde a la tecla", () => {
    for (const theme of THEMES) for (const seed of [31, 132]) {
      const r = rig({ raid: { rooms: 6, difficulty: 0, theme, secrets: ALL } }, seed), s = r.map.extras!.secret!, shoot = (r.raid as unknown as { hooks: { shootables: THREE.Object3D[] } }).hooks.shootables; r.raid.update(0.05, far);
      const p = secretAt(s, s.hand * 1.55, -1.6), at = new THREE.Vector3(O.x + p.x, 0, O.z + p.z); expect(r.raid.extraPrompt(at, s.ox, s.oz)).toEqual({ key: `se.${s.act}.${theme}`, use: s.act === "use" });
      if (s.act === "use") expect(r.raid.extraUse(at, s.ox, s.oz)).toBe(true);
      else {
        expect(r.raid.extraUse(at, s.ox, s.oz)).toBe(false); const q = secretAt(s, s.hand * 1.0, -4), t = secretAt(s, s.hand * 1.55, -0.2), y = SECRET_LOOKS[theme].y, from = new THREE.Vector3(O.x + q.x, 1.6, O.z + q.z), dir = new THREE.Vector3(O.x + t.x, y, O.z + t.z).sub(from).normalize();
        for (const m of shoot) m.updateWorldMatrix(true, false); const h = new THREE.Raycaster(from, dir, 0, 8).intersectObjects(shoot, false)[0]; expect(h?.object.userData.onShot, `${theme} ${seed}`).toBeTypeOf("function"); h.object.userData.onShot(h.point);
      }
      run(r, 3.4, far); expect(s.open, theme).toBe(true); r.raid.end(); expect(shoot).toHaveLength(0);
    }
  }, 60000);
  it("el cofre secreto se abre una vez y solo con la puerta abierta; quien pasa de todo no pierde nada", () => {
    const r = rig({ raid: { rooms: 6, difficulty: 0, theme: "archive", secrets: ALL } }, 31), s = r.map.extras!.secret!, c = secretChest(s), at = new THREE.Vector3(O.x + c.x, 0, O.z + c.z), hooks = (r.raid as unknown as { hooks: { onChest: (p: THREE.Vector3) => void } }).hooks, spy = vi.fn(); hooks.onChest = spy;
    const seen = () => { let n = 0; r.raid.extras!.keep.forEach((k) => k.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; })); return n; }, shut = seen(); expect(r.raid.extras!.chest!.visible).toBe(false); // (cerrada, lo de dentro no se pinta)
    run(r, 0.3, at); expect(spy).not.toHaveBeenCalled(); r.raid.extras!.fire(); expect(r.raid.extras!.chest!.visible).toBe(true); expect(seen()).toBeGreaterThan(shut + 30); run(r, 3.5, far); run(r, 0.3, at); run(r, 0.3, at); expect(spy).toHaveBeenCalledTimes(1);
  });
});

describe("retos", () => {
  const grid = () => new RoomGrid({ x0: 0, x1: 24, z0: 0, z1: 22 }, [], [{ x: 2, z: 2 }]);
  const make = (kind: (typeof DARE_KINDS)[number], seed = 3) => new Dare(setupDare(kind, grid(), { x: 12, z: 11 }, rng(seed), () => true)!, rng(seed + 1));
  it("la carrera se gana corriendo por el camino real y se pierde parado; se puede repetir", () => {
    for (let k = 1; k <= 20; k++) {
      const d = make("run", k), p = { x: d.set.x, z: d.set.z }; d.begin();
      for (let t = 0; t < 60 && d.status === "run"; t += 0.05) { const s = d.set.spots[d.at], l = Math.hypot(s.x - p.x, s.z - p.z) || 1; p.x += ((s.x - p.x) / l) * Math.min(l, 5.6 * 0.05); p.z += ((s.z - p.z) / l) * Math.min(l, 5.6 * 0.05); d.update(0.05, p, true); }
      expect(d.status).toBe("done");
      const q = make("run", k); q.begin(); for (let t = 0; t < 80; t += 0.1) q.update(0.1, { x: -9, z: -9 }, true); expect(q.status).toBe("idle"); expect(q.begin()).toEqual(["go"]);
    }
  });
  it("la primera baliza sale delante y a la vista del poste", () => {
    for (const theme of THEMES) for (const seed of [31, 390]) {
      const r = rig({ raid: { rooms: 6, difficulty: 0, theme, secrets: ALL } }, seed), d = r.raid.extras!.dare; if (d?.set.kind === "run") {
        const c = r.map.rooms[r.map.extras!.dare!.room], a = d.set, f = a.spots[0], ang = Math.atan2(O.x + c.cx - a.x, O.z + c.cz - a.z) - Math.atan2(f.x - a.x, f.z - a.z);
        expect(Math.cos(ang), `${theme} ${seed}`).toBeGreaterThan(0.8); expect(Math.hypot(f.x - a.x, f.z - a.z)).toBeLessThan(10); expect(a.spots.length).toBeGreaterThanOrEqual(5);
      } r.raid.end();
    }
  }, 60000);
  it("puntería: cinco de seis bastan, cuatro no", () => {
    for (const [skip, want] of [[1, "done"], [2, "idle"]] as const) { const d = make("aim"); d.begin(); let left: number = skip, last = -1; for (let t = 0; t < 40 && d.status === "run"; t += 0.05) { d.update(0.05, { x: 0, z: 0 }, true); if (d.at >= 0 && d.at !== last) { last = d.at; if (left > 0) left--; else d.shoot(d.at); } } expect(d.status).toBe(want); }
  });
  it("memoria: hay que repetir el orden; si fallas, lo vuelve a enseñar; y al irte de la sala se deja estar", () => {
    const d = make("echo"); d.begin(); const wait = () => { for (let t = 0; t < 9 && !d.playing; t += 0.05) d.update(0.05, { x: 0, z: 0 }, true); };
    wait(); expect(d.shoot(d.order[1])).toEqual(["miss"]); expect(d.playing).toBe(false); wait(); for (const i of d.order.slice()) d.shoot(i); expect(d.status).toBe("done");
    const q = make("echo"); q.begin(); for (let t = 0; t < 6; t += 0.1) q.update(0.1, { x: 0, z: 0 }, false); expect(q.status).toBe("idle");
  });
  it("solo se ofrece con la sala despejada, da un premio y no cierra puertas", () => {
    const r = rig({ raid: { rooms: 6, difficulty: 0, theme: "foundry", secrets: ALL } }, 31), e = r.map.extras!, d = r.raid.extras!.dare!, hooks = (r.raid as unknown as { hooks: { onDare?: (p: THREE.Vector3) => void } }).hooks, spy = vi.fn(); hooks.onDare = spy;
    r.raid.update(0.05, far); const at = new THREE.Vector3(d.set.x, 0, d.set.z + 1.2); expect(r.raid.extraPrompt(at, 0, -1)).toEqual({ key: "da.wait", use: false }); expect(r.raid.extraUse(at, 0, -1)).toBe(false);
    const st = r.states[e.dare!.room], b = new Bot(r, st); for (const m of st.mobs) m.damage(99); for (let t = 0; t < 2; t += 0.05) r.raid.update(0.05, b.pos); expect(st.cleared).toBe(true);
    expect(r.raid.extraUse(at, 0, -1)).toBe(true); expect(st.barriers).toHaveLength(0); expect(r.raid.extras!.hud()).toBeTruthy();
    const x = r.raid.extras! as unknown as { play(e: string[]): void }; x.play(["win"]); expect(spy).toHaveBeenCalledTimes(1);
  });
});
