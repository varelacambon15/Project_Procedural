// Salud de los generadores de niveles: 2.000 semillas por generador (raid, hack, arena, distrito y sala secreta),
// comprobando a pie lo que el juego promete: salas alcanzables, puertas sin tapar, nada fuera ni cruzado,
// coberturas donde toca y, en el distrito, grafo de calle completo. Puro sobre los datos del generador
// (RoomGrid para andar dentro de una sala, corridorLegs/corridorRects para los pasillos): no monta Three.
// Uso: npx vite-node tools/niveles-sanos.ts [semillas=2000] [desde=1] [--solo=raid,hack,arena,district,secret] [--ejemplos=5]
import "../tests/fakedom";
import { generateRaid, doorsOf, doorWidth, RAID_THEMES, type RaidMap, type RaidRoom, type DoorSide } from "../src/game/raidgen";
import { rollRaid, raidRunOptions } from "../src/game/raidmissions";
import { corridorLegs } from "../src/game/corridorplan";
import { RoomGrid, type GridBox } from "../src/game/roomgrid";
import { planExtras, corridorRects, secretAt, secretChest, secretInner, secretLane, secretOuter, depths, type Rect } from "../src/game/secretplan";
import { hackChoices, hackEnemies, nodeData, cipherLimit, GUARDIAN_EVERY } from "../src/game/hackgen";
import { generateArena, mutateArena, ARENA_THEME_IDS, type ArenaBounds, type ArenaLayout } from "../src/game/arenagen";
import { generateDistrict, DISTRICT } from "../src/game/districtgen";

const args = process.argv.slice(2), T0 = Date.now();
const nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const solo = args.find((a) => a.startsWith("--solo="))?.slice(7).split(",") ?? ["raid", "hack", "arena", "district", "secret"];
const MAXEJ = Number(args.find((a) => a.startsWith("--ejemplos="))?.slice(11) ?? 5);
type Fail = (tipo: string, detalle: string) => void;
interface Stats { niveles: number; conFallo: number; fallos: Record<string, number>; ocurrencias: Record<string, number>; ejemplos: Record<string, string[]>; unidadesExtra: number }
const mkStats = (): Stats => ({ niveles: 0, conFallo: 0, fallos: {}, ocurrencias: {}, ejemplos: {}, unidadesExtra: 0 });
const stats: Record<string, Stats> = {};
function level(gen: string, fn: (fail: Fail) => void) {
  const st = (stats[gen] ??= mkStats()), seen = new Set<string>();
  fn((tipo, detalle) => {
    st.ocurrencias[tipo] = (st.ocurrencias[tipo] ?? 0) + 1;
    if (!seen.has(tipo)) { seen.add(tipo); st.fallos[tipo] = (st.fallos[tipo] ?? 0) + 1; }
    const e = (st.ejemplos[tipo] ??= []); if (e.length < MAXEJ && !e.includes(detalle)) e.push(detalle);
  });
  st.niveles++; if (seen.size) st.conFallo++;
}
const rectOf = (r: { cx: number; cz: number; w: number; d: number }): Rect => ({ x0: r.cx - r.w / 2, x1: r.cx + r.w / 2, z0: r.cz - r.d / 2, z1: r.cz + r.d / 2 });
const covRect = (c: { x: number; z: number; w: number; d: number }): Rect => ({ x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 });
const hit = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.z0 < b.z1 - 1e-6 && a.z1 > b.z0 + 1e-6;
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, x1: r.x1 + m, z0: r.z0 - m, z1: r.z1 + m });

/** Rejilla de una sala igual que secretplan.walkable, pero admitiendo escalones de 0,42 m (como el arnés de tests). */
function roomGridRoom(map: RaidMap, room: RaidRoom): RoomGrid {
  const low = (c: RaidRoom["covers"][number]) => (c.y ?? 0) < 2.6;
  const boxes: GridBox[] = room.covers.filter((c) => low(c) && c.kind !== "hazard" && c.kind !== "pad").map((c) => { const q = covRect(c); return { min: { x: q.x0, y: c.y ?? 0, z: q.z0 }, max: { x: q.x1, y: (c.y ?? 0) + c.h, z: q.z1 } }; });
  const seeds = doorsOf(map, room).map((s) => ({ x: room.cx + (s === "e" ? room.w / 2 - 1.5 : s === "w" ? 1.5 - room.w / 2 : 0), z: room.cz + (s === "n" ? room.d / 2 - 1.5 : s === "s" ? 1.5 - room.d / 2 : 0) }));
  return new RoomGrid(rectOf(room), boxes, seeds.length ? seeds : [{ x: room.cx, z: room.cz }], { step: 0.42, avoid: room.covers.filter((c) => c.kind === "hazard" || c.kind === "pad").map(covRect) });
}
const doorPoint = (room: RaidRoom, s: DoorSide, inw = 1.5) => ({ x: room.cx + (s === "e" ? room.w / 2 - inw : s === "w" ? inw - room.w / 2 : 0), z: room.cz + (s === "n" ? room.d / 2 - inw : s === "s" ? inw - room.d / 2 : 0) });
/** Rectángulo de la boca hacia dentro (ancho de puerta real, `depth` m de fondo). */
function mouthRect(map: RaidMap, room: RaidRoom, s: DoorSide, width: number, depth = 2.2): Rect {
  const half = width / 2, alongX = s === "n" || s === "s", sg = s === "n" || s === "e" ? 1 : -1;
  return alongX
    ? { x0: room.cx - half, x1: room.cx + half, z0: sg > 0 ? room.cz + room.d / 2 - depth : room.cz - room.d / 2, z1: sg > 0 ? room.cz + room.d / 2 : room.cz - room.d / 2 + depth }
    : { x0: sg > 0 ? room.cx + room.w / 2 - depth : room.cx - room.w / 2, x1: sg > 0 ? room.cx + room.w / 2 : room.cx - room.w / 2 + depth, z0: room.cz - half, z1: room.cz + half };
}

/** Salud de un mapa de raid (puro). `tag` prefija el detalle. */
function checkRaidMap(map: RaidMap, fail: Fail, tag: string, grid = true) {
  // Grafo de salas por pasillos normales (los de servicio nacen cerrados: no cuentan).
  const seenR = new Set([0]), q = [0];
  for (let h = 0; h < q.length; h++) for (const c of map.corridors) { if (c.service) continue; const o = c.a === q[h] ? c.b : c.b === q[h] ? c.a : -1; if (o >= 0 && !seenR.has(o)) { seenR.add(o); q.push(o); } }
  if (seenR.size !== map.rooms.length) fail("grafo", `${tag}: salas sin camino ${map.rooms.filter((r) => !seenR.has(r.i)).map((r) => r.i).join(",")}`);
  const cells = new Set<string>();
  for (const r of map.rooms) { const k = r.cell.join(","); if (cells.has(k)) fail("celdaRepetida", `${tag}: celda ${k} repetida`); cells.add(k); }
  for (let i = 0; i < map.rooms.length; i++) for (let j = i + 1; j < map.rooms.length; j++)
    if (overlap(rectOf(map.rooms[i]), rectOf(map.rooms[j])) > 0.05) fail("salasSolapadas", `${tag}: salas ${i}-${j}`);
  // Pasillos: tramos contra salas terceras y conexión sala-sala.
  for (const c of map.corridors) {
    const A = map.rooms[c.a], B = map.rooms[c.b];
    if (c.bend) { if (Math.abs(B.cell[0] - A.cell[0]) !== 1 || Math.abs(B.cell[1] - A.cell[1]) !== 1) fail("pasilloCodo", `${tag}: codo ${c.a}-${c.b} no diagonal`); }
    else if (Math.abs(B.cell[0] - A.cell[0]) + Math.abs(B.cell[1] - A.cell[1]) !== 1) fail("pasilloNoAdyacente", `${tag}: ${c.a}-${c.b} celdas ${A.cell}->${B.cell}`);
    for (const leg of corridorLegs(map, c)) {
      const len = Math.abs(leg.u1 - leg.u0);
      if (len <= 0.05) fail("pasilloSinLargo", `${tag}: ${c.a}-${c.b} tramo ${len.toFixed(2)} m`);
      const hw = c.width / 2, r: Rect = leg.alongZ ? { x0: leg.v - hw, x1: leg.v + hw, z0: Math.min(leg.u0, leg.u1), z1: Math.max(leg.u0, leg.u1) } : { x0: Math.min(leg.u0, leg.u1), x1: Math.max(leg.u0, leg.u1), z0: leg.v - hw, z1: leg.v + hw };
      for (const room of map.rooms) if (room.i !== c.a && room.i !== c.b && overlap(r, rectOf(room)) > 0.05) fail("pasilloCruzaSala", `${tag}: pasillo ${c.a}-${c.b} cruza sala ${room.i} (${room.kind})`);
    }
  }
  for (const room of map.rooms) {
    const rr = rectOf(room);
    for (const c of room.covers) {
      const q2 = covRect(c);
      if (c.w <= 0 || c.d <= 0 || c.h <= 0) fail("coberturaDegenerada", `${tag}: sala ${room.i} ${c.kind} ${c.w}x${c.d}x${c.h}`);
      if (q2.x0 < rr.x0 - 0.06 || q2.x1 > rr.x1 + 0.06 || q2.z0 < rr.z0 - 0.06 || q2.z1 > rr.z1 + 0.06) fail("coberturaFuera", `${tag}: sala ${room.i} (${room.kind}/${room.style}) ${c.kind} en ${c.x.toFixed(1)},${c.z.toFixed(1)} fuera de ${room.w}x${room.d}`);
      if (["crate", "pillar", "barrier", "rack"].includes(c.kind ?? "")) for (const o of room.covers) {
        if (o === c || !(o.kind === "notch" || o.kind === "wall")) continue;
        const yov = Math.min((c.y ?? 0) + c.h, (o.y ?? 0) + o.h) - Math.max(c.y ?? 0, o.y ?? 0);
        if (yov > 0.05 && overlap(q2, covRect(o)) > 0.04) fail("sueltaEnMuro", `${tag}: sala ${room.i} ${c.kind} dentro de ${o.kind}`);
      }
    }
    if (room.kind === "fight" || room.kind === "boss") {
      const n = room.covers.filter((c) => c.kind !== "hazard" && c.kind !== "pad" && (c.y ?? 0) + c.h > 0.75 && (c.y ?? 0) < 1.9 && c.w * c.d >= 0.4).length;
      if (!n) fail("sinCobertura", `${tag}: sala ${room.i} (${room.kind}/${room.style}) sin cobertura a altura de cuerpo`);
    }
    const sides = [...new Set(doorsOf(map, room))];
    if (!sides.length) fail("sinPuertas", `${tag}: sala ${room.i} sin puerta`);
    for (const s of sides) {
      const full = mouthRect(map, room, s, doorWidth(map, room, s)), strip = mouthRect(map, room, s, 0.9);
      for (const c of room.covers) {
        if ((c.y ?? 0) + c.h <= 0.45 || (c.y ?? 0) >= 1.8) continue; // (escalón que se pisa o losa por encima de la cabeza: no tapa)
        const q2 = covRect(c);
        if (overlap(q2, strip) > 0.01) fail("puertaCentro", `${tag}: sala ${room.i} (${room.kind}/${room.style}) puerta ${s} tapada en el centro por ${c.kind}`);
        else if (overlap(q2, full) > 0.01) fail("puertaInvadida", `${tag}: sala ${room.i} (${room.kind}/${room.style}) puerta ${s} invadida por ${c.kind}`);
      }
    }
    if (grid && sides.length) {
      const g = roomGridRoom(map, room);
      for (const s of sides) { const p = doorPoint(room, s); if (!g.reachable(p.x, p.z)) fail("puertaAislada", `${tag}: sala ${room.i} (${room.kind}/${room.style}) puerta ${s} no conecta dentro de la sala`); }
    }
  }
}

// ---------- raid ----------
if (solo.includes("raid")) for (let s = FROM; s < FROM + N; s++) {
  const run = rollRaid(s), map = generateRaid(s, raidRunOptions(run));
  level("raid", (fail) => checkRaidMap(map, fail, `semilla ${s} (${map.theme}/${run.layout})`));
  if (s % 250 === 0) console.error(`raid ${s}`);
}

// ---------- hack (red de nodos; la sala de nodo se monta como en raid.startNode: sala 1 de un mapa de 3) ----------
if (solo.includes("hack")) for (let s = FROM; s < FROM + N; s++) level("hack", (fail) => {
  const tag = `semilla ${s}`;
  for (let d = 1; d <= GUARDIAN_EVERY; d++) {
    const ch = hackChoices(s, d);
    if (d % GUARDIAN_EVERY === 0) { if (ch.length !== 1 || ch[0].kind !== "guardian") fail("guardianNoSolo", `${tag} prof ${d}`); }
    else {
      if (ch.length < 2 || ch.length > 3) fail("opcionesRaras", `${tag} prof ${d}: ${ch.length} opciones`);
      if (new Set(ch.map((c) => c.kind)).size !== ch.length) fail("opcionesRepetidas", `${tag} prof ${d}: ${ch.map((c) => c.kind).join(",")}`);
      if (!ch.some((c) => c.kind === "fight" || c.kind === "elite")) fail("sinCombate", `${tag} prof ${d}: ${ch.map((c) => c.kind).join(",")}`);
    }
    for (const node of ch) {
      const en = hackEnemies(node);
      if (node.kind === "loot" && en.length) fail("botinConEnemigos", `${tag} prof ${d} botín con enemigos`);
      if (node.kind !== "loot" && !en.length) fail("nodoSinEnemigos", `${tag} prof ${d} ${node.kind} sin enemigos`);
      if (node.kind === "guardian" && en[0] !== "warden") fail("guardianSinJefe", `${tag} prof ${d}`);
      if (nodeData(node) <= 0 || (node.kind === "cipher" && cipherLimit(en.length) <= 0)) fail("datosRaros", `${tag} prof ${d} ${node.kind}`);
      // Geometría de la sala de nodo (fight; el botín se monta con las coberturas vacías en startNode).
      stats.hack!.unidadesExtra++;
      const base = generateRaid(node.seed, { rooms: 3, difficulty: 0 });
      const nodeMap: RaidMap = { ...base, rooms: base.rooms.slice(0, 2), corridors: base.corridors.filter((c) => c.a < 2 && c.b < 2) };
      const room = { ...nodeMap.rooms[1], kind: node.kind === "loot" ? "loot" as const : "fight" as const, covers: node.kind === "loot" ? [] : nodeMap.rooms[1].covers };
      checkRaidMap({ ...nodeMap, rooms: [nodeMap.rooms[0], room] }, fail, `${tag} prof ${d} ${node.kind} (nodo ${node.seed})`, true);
    }
  }
});

// ---------- arena (salas de oleadas; cotas reales de world.wavesRoom en main) ----------
const AB: ArenaBounds = { x0: -30, x1: 30, z0: -75.5, z1: -1.5 };
function checkArena(a: ArenaLayout, fail: Fail, tag: string) {
  const solids = [...a.covers.map((c) => ({ ...c, label: c.kind })), ...(a.center ? [{ ...a.center, label: a.center.kind }] : []), ...a.dressing.filter((d) => d.solid).map((d) => ({ ...d, label: d.kind }))];
  for (const c of solids) if (c.x - c.w / 2 < AB.x0 - 0.06 || c.x + c.w / 2 > AB.x1 + 0.06 || c.z - c.d / 2 < AB.z0 - 0.06 || c.z + c.d / 2 > AB.z1 + 0.06)
    fail("fueraDeArena", `${tag}: ${c.label} en ${c.x.toFixed(1)},${c.z.toFixed(1)} (${c.w.toFixed(1)}x${c.d.toFixed(1)})`);
  for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) {
    const p = solids[i], q2 = solids[j];
    if (Math.abs(p.x - q2.x) < (p.w + q2.w) / 2 - 0.01 && Math.abs(p.z - q2.z) < (p.d + q2.d) / 2 - 0.01) fail("solape", `${tag}: ${p.label} con ${q2.label}`);
  }
  for (const c of a.covers) if (Math.abs(c.x) < 1.5 && c.z - c.d / 2 < AB.z0 + 10) fail("carrilEntrada", `${tag}: ${c.kind} en el carril de entrada`);
  if (a.covers.length < 14) fail("pocasCoberturas", `${tag}: ${a.covers.length} coberturas`);
  // Recorrido a pie (misma rejilla que tests/arenavariedad: 1 m, margen 0,5).
  const S = 1, W = Math.floor((AB.x1 - AB.x0) / S), D = Math.floor((AB.z1 - AB.z0) / S), g = new Uint8Array(W * D);
  for (const c of solids) {
    const i0 = Math.max(0, Math.ceil((c.x - c.w / 2 - 0.5 - AB.x0) / S - 0.5)), i1 = Math.min(W - 1, Math.floor((c.x + c.w / 2 + 0.5 - AB.x0) / S - 0.5));
    const j0 = Math.max(0, Math.ceil((c.z - c.d / 2 - 0.5 - AB.z0) / S - 0.5)), j1 = Math.min(D - 1, Math.floor((c.z + c.d / 2 + 0.5 - AB.z0) / S - 0.5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.abs(AB.x0 + (i + 0.5) * S - c.x) < c.w / 2 + 0.5 && Math.abs(AB.z0 + (j + 0.5) * S - c.z) < c.d / 2 + 0.5) g[j * W + i] = 1;
  }
  const seen = new Uint8Array(W * D), qq: number[] = [];
  const push = (i: number, j: number) => { const k = j * W + i; if (i >= 0 && j >= 0 && i < W && j < D && !g[k] && !seen[k]) { seen[k] = 1; qq.push(k); } };
  push(W >> 1, 2);
  let farOk = false;
  for (let h = 0; h < qq.length; h++) { const i = qq[h] % W, j = Math.floor(qq[h] / W); if (j >= D - 7) farOk = true; push(i + 1, j); push(i - 1, j); push(i, j + 1); push(i, j - 1); }
  let free = 0, got = 0; for (let k = 0; k < g.length; k++) { free += 1 - g[k]; got += seen[k]; }
  if (free && got / free <= 0.97) fail("arenaNoRecorrible", `${tag}: alcanzable ${(100 * got / free).toFixed(1)} %`);
  if (!farOk) fail("fondoInalcanzable", `${tag}: no se llega al fondo`);
}
if (solo.includes("arena")) for (let s = FROM; s < FROM + N; s++) {
  level("arena", (fail) => checkArena(generateArena(s, AB, 22, ARENA_THEME_IDS[s % ARENA_THEME_IDS.length]), fail, `semilla ${s} temática`));
  level("arena", (fail) => checkArena(generateArena(s, AB), fail, `semilla ${s} clásica`));
  const themed = generateArena(s, AB, 22, ARENA_THEME_IDS[s % ARENA_THEME_IDS.length]);
  level("arena", (fail) => checkArena(mutateArena(themed, AB), fail, `semilla ${s} mutada`));
  if (s % 250 === 0) console.error(`arena ${s}`);
}

// ---------- distrito (cacería del clon) ----------
if (solo.includes("district")) for (let s = FROM; s < FROM + N; s++) level("district", (fail) => {
  const tag = `semilla ${s}`, d = generateDistrict(s), H = DISTRICT.size / 2;
  // Cubo espacial de 25 m para no recorrer todos los edificios en cada muestreo de tramo.
  const brects = d.blds.map(rectOf), bucket = new Map<string, number[]>();
  d.blds.forEach((b, bi) => { const r = brects[bi]; for (let gx = Math.floor((r.x0 + H) / 25); gx <= Math.floor((r.x1 + H) / 25); gx++) for (let gz = Math.floor((r.z0 + H) / 25); gz <= Math.floor((r.z1 + H) / 25); gz++) { const k = `${gx},${gz}`; (bucket.get(k) ?? bucket.set(k, []).get(k)!).push(bi); } });
  const insideB = (x: number, z: number, m: number) => (bucket.get(`${Math.floor((x + H) / 25)},${Math.floor((z + H) / 25)}`) ?? []).some((bi) => { const r = brects[bi]; return x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m; });
  for (const b of d.blds) if (Math.abs(b.x) + b.w / 2 > H + 0.01 || Math.abs(b.z) + b.d / 2 > H + 0.01 || b.w <= 0.9 || b.d <= 0.9) fail("edificioFuera", `${tag}: edificio ${b.x},${b.z} ${b.w}x${b.d}`);
  for (let i = 0; i < d.blds.length; i++) for (let j = i + 1; j < d.blds.length; j++) {
    const a = d.blds[i], b = d.blds[j];
    if ((a.w + b.w) / 2 - Math.abs(a.x - b.x) > 0.01 && (a.d + b.d) / 2 - Math.abs(a.z - b.z) > 0.01 && overlap(rectOf(a), rectOf(b)) > 0.01) fail("edificiosSolapados", `${tag}: ${i}-${j}`);
  }
  // Calle invadida: un edificio bajo no pisa las franjas de calle interiores.
  const streetRect = (iv: [number, number], alongZ: boolean): Rect => alongZ ? { x0: iv[0], x1: iv[1], z0: -H + DISTRICT.edge, z1: H - DISTRICT.edge } : { x0: -H + DISTRICT.edge, x1: H - DISTRICT.edge, z0: iv[0], z1: iv[1] };
  for (const b of d.blds) { if (b.tower) continue; const r = rectOf(b);
    for (const iv of d.streetsX) if (overlap(r, streetRect(iv, true)) > 0.01) fail("calleInvadida", `${tag}: edificio en calle X ${iv[0].toFixed(1)}`);
    for (const iv of d.streetsZ) if (overlap(r, streetRect(iv, false)) > 0.01) fail("calleInvadida", `${tag}: edificio en calle Z ${iv[0].toFixed(1)}`);
  }
  for (const n of d.nodes) if (n.roof == null && insideB(n.x, n.z, 0)) fail("nodoEnEdificio", `${tag}: nodo ${n.x.toFixed(1)},${n.z.toFixed(1)}`);
  for (const [i, n] of d.nodes.entries()) for (const l of n.links) if (l.kind === "walk") {
    const m = d.nodes[l.to];
    for (let t = 0.1; t < 1; t += 0.1) if (insideB(n.x + (m.x - n.x) * t, n.z + (m.z - n.z) * t, 0.8)) { fail("tramoPorEdificio", `${tag}: ${i}->${l.to}`); break; }
  }
  // Grafo completo desde el clon (enlaces tal cual: andar simétrico, zip/drop dirigidos).
  const from = d.nodes.findIndex((n) => n.x === d.spawn.clone.x && n.z === d.spawn.clone.z && n.roof == null);
  const seenN = new Set([from]), qq = [from];
  for (let h = 0; h < qq.length; h++) for (const l of d.nodes[qq[h]].links) if (!seenN.has(l.to)) { seenN.add(l.to); qq.push(l.to); }
  if (seenN.size !== d.nodes.length) fail("grafoDistrito", `${tag}: ${d.nodes.length - seenN.size} nodos sin camino desde el clon`);
  for (const n of d.nodes) if (n.roof != null) { const b = d.blds[n.roof]; if (!b?.roof || Math.abs(n.y - b.h) > 0.01 || Math.abs(n.x - b.x) > b.w / 2 || Math.abs(n.z - b.z) > b.d / 2) fail("tejadoRaro", `${tag}: tejado ${n.roof}`); }
  if (d.blds.filter((b) => b.roof).length < 15) fail("pocosTejados", `${tag}: ${d.blds.filter((b) => b.roof).length}`);
  for (const p of [d.spawn.player, d.spawn.clone, d.extract, ...d.terminals]) if (insideB(p.x, p.z, 0.4)) fail("objetivoEnEdificio", `${tag}: punto ${p.x.toFixed(1)},${p.z.toFixed(1)} dentro`);
  if (d.terminals.length !== DISTRICT.terminals) fail("terminalesRaras", `${tag}: ${d.terminals.length}`);
});

// ---------- sala secreta / atajo / reto (secretplan sobre mapas con todos los temas y trazados en rotación) ----------
const LAYOUTS = [undefined, "linear", "patio", "open", "floors", "zigzag", "spiral"] as const;
if (solo.includes("secret")) for (let s = FROM; s < FROM + N; s++) level("secret", (fail) => {
  const theme = RAID_THEMES[s % RAID_THEMES.length].id;
  const map: RaidMap = generateRaid(s, { rooms: 5 + (s % 4), difficulty: (s % 3) as 0 | 1 | 2, theme, layout: LAYOUTS[s % LAYOUTS.length], objectives: s % 2 === 0, vertical: s % 9 === 0 });
  const tag = `semilla ${s} (${theme})`;
  const e = planExtras(map, { secret: 1, shortcut: 1, dare: 1 });
  if (!e.secret) fail("sinSecreta", `${tag}: con probabilidad 1 no cupo secreta`);
  if (e.secret) {
    const sc = e.secret, host = map.rooms[sc.host], outer = secretOuter(sc), inner = secretInner(sc), lane = secretLane(sc);
    if (host.kind === "boss" || host.goal !== "purge" || !!host.sealed || (host.kind === "start" && host.i > 0)) fail("secretaEnSellada", `${tag}: anfitriona ${host.i} ${host.kind}/${host.goal}`);
    for (const q of map.rooms) if (q !== host && overlap(grow(rectOf(q), 1), outer) > 0.01) fail("secretaTocaSala", `${tag}: toca sala ${q.i}`);
    for (const q of corridorRects(map)) if (hit(q, outer)) fail("secretaTocaPasillo", `${tag}: toca un pasillo`);
    if (hit(rectOf(host), inner)) fail("secretaDentroAnfitriona", `${tag}: interior dentro de la anfitriona`);
    const ch = secretChest(sc);
    if (!(ch.x > inner.x0 && ch.x < inner.x1 && ch.z > inner.z0 && ch.z < inner.z1)) fail("cofreFuera", `${tag}: cofre fuera del interior`);
    for (const c of host.covers) if ((c.y ?? 0) < 2.6 && hit(covRect(c), lane)) fail("secretaCarrilTapado", `${tag}: carril tapado por ${c.kind}`);
    const g = roomGridRoom(map, host);
    for (const [u, v] of [[0, -1.2], [sc.hand * 1.55, -1.1]] as const) { const p = secretAt(sc, u, v); if (!g.reachable(p.x, p.z)) fail("secretaInalcanzable", `${tag}: frente/mecanismo inalcanzable en sala ${host.i}`); }
  }
  if (e.shortcut) {
    const sc2 = e.shortcut, dep = depths({ ...map, corridors: map.corridors.filter((c) => !c.service) });
    if (dep[sc2.deep] < dep[sc2.shallow] + 2) fail("atajoSaltaProgreso", `${tag}: salta de ${dep[sc2.shallow]} a ${dep[sc2.deep]}`);
    for (const q of [map.rooms[sc2.deep], map.rooms[sc2.shallow]]) if (q.kind === "boss" || (q.kind === "start" && q.i > 0)) fail("atajoProhibido", `${tag}: en sala ${q.i}`);
    const legs = corridorRects({ ...map, corridors: [sc2.corridor] }), rest = corridorRects({ ...map, corridors: map.corridors.filter((q) => q !== sc2.corridor) });
    for (const l of legs) {
      for (const q of rest) if (hit(l, q)) fail("atajoCruzaPasillo", `${tag}: cruza otro pasillo`);
      for (const q of map.rooms) if (q.i !== sc2.deep && q.i !== sc2.shallow && hit(l, grow(rectOf(q), 1))) fail("atajoCruzaSala", `${tag}: cruza sala ${q.i}`);
    }
  }
  if (e.dare) { const q = map.rooms[e.dare.room]; if (q.kind !== "fight" || q.goal !== "purge" || !q.enemies.length) fail("retoRaro", `${tag}: reto en sala ${q.i} ${q.kind}/${q.goal}`); }
});

// ---------- salida ----------
const out: Record<string, unknown> = { semillasDesde: FROM, semillasPorGenerador: N, generadores: solo, segundos: +((Date.now() - T0) / 1000).toFixed(1) };
for (const [gen, st] of Object.entries(stats)) {
  const per1000 = Object.fromEntries(Object.entries(st.fallos).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(1000 * v / Math.max(1, st.niveles)).toFixed(1)]));
  out[gen] = { niveles: st.niveles, unidadesExtra: st.unidadesExtra || undefined, conFallo: st.conFallo, fallosPor1000: per1000, fallos: st.fallos, ocurrencias: st.ocurrencias, ejemplos: st.ejemplos };
}
console.log(JSON.stringify(out, null, 1));
