// Escuadra: mide SOLO los invariantes que squadai.ts declara (constante/comentario citado en el informe)
// sobre salas reales de generateRaid (semillas 1..2000), escuadras con los kinds de cada sala (posiciones
// sembradas dentro de la sala) y el jugador en una puerta de entrada, el centro y puntos interiores.
// Los destinos puros (retreatPoint, sniperPost...) no conocen la sala: se cuentan aparte (fuera de sala)
// para auditar si el llamador los recorta. Uso: npx vite-node tools/escuadra.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { generateRaid, doorsOf, topOf, rng as seedRng, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { rollRaid, raidRunOptions } from "../src/game/raidmissions";
import {
  assignRoles, assignTactics, escortPoint, flankTarget, grenadeReaction, GRENADE_ALERT_RADIUS, DOME_HURT,
  DOME_REACH, MAX_PRESSING, MAX_SUPPRESSING, MAX_TURRETS_PER_COMBAT, medicPost, peekPoints, pickCoverSpot,
  pickDomeTarget, pressingCount, retreatPoint, sniperPost, surroundPoint, wantsTurret, type CoverBox, type TacticMember,
} from "../src/game/squadai";
import { Squad, type SquadMember } from "../src/game/squad";

const args = process.argv.slice(2), nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Cajas sólidas a ras de suelo (las que ocupan el cuerpo): fuera, losas sobre la cabeza y charcos. */
const solid = (c: RaidBox) => c.kind !== "hazard" && c.kind !== "pad" && (c.y ?? 0) < 1.85 && topOf(c) > 0.05;
// (las cajas de raidgen ya vienen en coordenadas del mapa, como `room.cx/cz`: no sumar el centro otra vez)
const toBox = (_room: RaidRoom, c: RaidBox): CoverBox => ({
  min: { x: c.x - c.w / 2, z: c.z - c.d / 2 },
  max: { x: c.x + c.w / 2, z: c.z + c.d / 2 },
});
const insideBox = (p: { x: number; z: number }, b: CoverBox) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z;

interface Inv { att: number; bad: number; ej: string[] }
const blank = (): Inv => ({ att: 0, bad: 0, ej: [] });
const inv: Record<string, Inv> = {
  presionTactics: blank(), flancoTactics: blank(), avanceRoles: blank(), flancoRoles: blank(),
  supresionSquad: blank(), torretaSquad: blank(), torretaPura: blank(), coverSpot: blank(),
  coverMaxDist: blank(), coverTaken: blank(), coverDentro: blank(), peekPropia: blank(),
  granada: blank(), cupula: blank(),
};
const mark = (k: string, bad: boolean, ej: string) => {
  const v = inv[k]; v.att++; if (bad) { v.bad++; if (v.ej.length < 4) v.ej.push(ej); }
};
const dest = { att: 0, fuera: 0, porFn: {} as Record<string, { att: number; fuera: number }> };
const markDest = (fn: string, room: RaidRoom, p: { x: number; z: number }) => {
  dest.att++; const f = (dest.porFn[fn] ??= { att: 0, fuera: 0 }); f.att++;
  if (Math.abs(p.x - room.cx) > room.w / 2 || Math.abs(p.z - room.cz) > room.d / 2) { dest.fuera++; f.fuera++; }
};
const entryOf = (room: RaidRoom, side: string) => side === "n" ? { x: room.cx, z: room.cz + room.d / 2 - 1.5 } : side === "s" ? { x: room.cx, z: room.cz - room.d / 2 + 1.5 } : side === "e" ? { x: room.cx + room.w / 2 - 1.5, z: room.cz } : { x: room.cx - room.w / 2 + 1.5, z: room.cz };

let salas = 0;
for (let s = FROM; s < FROM + N; s++) {
  const map = generateRaid(s, raidRunOptions(rollRaid(s)));
  for (const room of map.rooms) {
    if (!room.enemies.length) continue;
    salas++;
    const r = seedRng((Math.imul(s, 2654435761) ^ Math.imul(room.i + 1, 97) ^ 0xe5c0) >>> 0);
    const members: TacticMember[] = room.enemies.map((kind, i) => ({
      id: i + 1, kind, alive: true,
      pos: { x: room.cx + (r() - 0.5) * Math.max(0.2, room.w - 3), z: room.cz + (r() - 0.5) * Math.max(0.2, room.d - 3) },
      hurt: r() < 0.5 ? 0 : r() * 0.9,
    }));
    const boxes = room.covers.filter(solid).map((c) => toBox(room, c));
    const doors = doorsOf(map, room);
    const players = [
      entryOf(room, doors.length ? doors[Math.floor(r() * doors.length)] : "n"),
      { x: room.cx, z: room.cz },
      { x: room.cx + (r() - 0.5) * (room.w - 4), z: room.cz + (r() - 0.5) * (room.d - 4) },
    ];
    const where = `s${s} sala${room.i} ${room.w}x${room.d}`;
    for (const player of players) {
      // --- assignTactics (MAX_PRESSING, squadai.ts:16-17 y reparto :48) ---
      const tactics = assignTactics(members, player);
      mark("presionTactics", pressingCount(tactics) > MAX_PRESSING, where);
      const flankT = [...tactics.values()].filter((o) => o.tactic === "flank");
      if (flankT.length >= 2) mark("flancoTactics", flankT.every((o) => o.side === flankT[0].side), where);
      // --- assignRoles (:239-:278, tope MAX_PRESSING :244-245) ---
      const roles = assignRoles(members.map((m) => ({ ...m })), player);
      const adv = [...roles.values()].filter((o) => o.role === "advance");
      mark("avanceRoles", adv.length > MAX_PRESSING, where);
      const flankR = [...roles.values()].filter((o) => o.role === "flank");
      if (flankR.length >= 2) mark("flancoRoles", flankR.every((o) => o.side === flankR[0].side), where);
      // --- pickCoverSpot (:292-:313): dentro de maxDist, no ocupado, fuera de toda caja ---
      const taken: { x: number; z: number }[] = [];
      for (const m of members) {
        const sp = pickCoverSpot(m.pos, player, boxes, taken, 12);
        if (!sp) continue;
        const ej = `${where} ${m.kind}`;
        mark("coverSpot", false, ej);
        mark("coverMaxDist", d2(sp.at, m.pos) > 12 + 1e-9, ej);
        mark("coverTaken", taken.some((p) => d2(sp.at, p) < 1.5 - 1e-9), ej);
        mark("coverDentro", boxes.some((b) => insideBox(sp.at, b)), ej);
        const peeks = peekPoints(sp, player);
        mark("peekPropia", peeks.some((q) => insideBox(q, sp.box)), ej);
        taken.push(sp.at);
      }
      // --- granadas (:105-:119): huida más lejos del centro que el enemigo, a radio+1 ---
      for (const at of [player, members[0].pos]) {
        for (const e of grenadeReaction(members, at, GRENADE_ALERT_RADIUS)) {
          const m = members.find((x) => x.id === e.id)!;
          const bad = !m.alive || d2(m.pos, at) > GRENADE_ALERT_RADIUS + 1e-9
            || d2(e.flee, at) <= d2(m.pos, at) + 1e-9 || Math.abs(d2(e.flee, at) - (GRENADE_ALERT_RADIUS + 1)) > 1e-6;
          mark("granada", bad, `${where} ${m.kind}`);
        }
      }
      // --- cúpula (:130-:143): solo heridos >= umbral, vivos, dentro del alcance ---
      for (const m of members.filter((x) => x.kind === "medic")) {
        const t = pickDomeTarget(members, m.id);
        if (!t) continue;
        const bad = !t.alive || t.id === m.id || (t.hurt ?? 0) < DOME_HURT || d2(t.pos, m.pos) > DOME_REACH + 1e-9;
        mark("cupula", bad, `${where} ${t.kind}`);
      }
      // --- destinos puros fuera de sala (diagnóstico para la auditoría del llamador) ---
      for (const [i, m] of members.entries()) {
        markDest("retreatPoint", room, retreatPoint(m.pos, player));
        markDest("sniperPost", room, sniperPost(m.pos, player, i % 2 ? -1 : 1));
        markDest("flankTarget", room, flankTarget(m.pos, player, i % 2 ? -1 : 1));
        markDest("surroundPoint", room, surroundPoint(m.pos, player, i % 2 ? -1 : 1));
        const med = medicPost(members, m.id, player); if (med) markDest("medicPost", room, med);
        const esc = escortPoint(members, m.id, player); if (esc) markDest("escortPoint", room, esc);
      }
    }
    // --- torreta pura (:121-:128) y por combate en Squad (squad.ts:163-:171,522?) ---
    {
      const kinds: string[] = [...new Set([...members.map((m) => m.kind), "commander", "cybercaptain", "gunner"])];
      for (const k of kinds) {
        const bad = wantsTurret(k, 0) !== /^(commander|cybercaptain)$/.test(k) || wantsTurret(k, MAX_TURRETS_PER_COMBAT) || wantsTurret(k, 3);
        mark("torretaPura", bad, `${where} ${k}`);
      }
    }
    // --- Squad.tick: supresión <= MAX_SUPPRESSING (lo cumple el llamador, squad.ts:195-:198) y torretas por combate ---
    {
      const sq = new Squad();
      const mk = (sees: boolean): SquadMember[] => members.map((m) => ({ num: m.id, key: m.kind, pos: m.pos, alive: true, sees, reach: 30, hurt: m.hurt }));
      const pl = players[1];
      let torretas = sq.tick(0.1, 0, mk(true), pl, () => boxes).turrets.length;
      const o1 = sq.tick(0.5, 0.5, mk(false), pl, () => boxes);
      torretas += o1.turrets.length;
      const o2 = sq.tick(0.5, 1.0, mk(false), pl, () => boxes);
      torretas += o2.turrets.length;
      mark("supresionSquad", o2.suppress.size > MAX_SUPPRESSING, where);
      if (members.filter((m) => m.kind === "commander").length >= 2) mark("torretaSquad", torretas > MAX_TURRETS_PER_COMBAT, `${where} torretas=${torretas}`);
    }
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], salas, invariantes: {}, destinosFueraDeSala: dest };
for (const [k, v] of Object.entries(inv)) (out.invariantes as Record<string, unknown>)[k] = { intentos: v.att, violaciones: v.bad, por1000: v.att ? +(v.bad * 1000 / v.att).toFixed(1) : 0, ejemplos: v.ej };
console.log(JSON.stringify(out, null, 1));
