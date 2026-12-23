// Reparte las luminarias de la incursión: dónde van lo dice luminaires.ts; aquí se colocan en el mapa y se pinta su luz en el suelo,
// en lo que se pisa y en las paredes, recortada a cada superficie (nunca asoma por el hueco de una puerta).
import * as THREE from "three";
import type { LegPlan } from "./corridorplan";
import { t } from "../i18n";
import { legLuminaires, lumStyle, roomLuminaires, signSpot, type Placed, type RoomLum } from "./luminaires";
import type { Clip, LumBatch, PutOpt, SignSheet } from "./lummesh";

export type Door = readonly ["n" | "s" | "e" | "w", number];
export interface RoomSite { i: number; kind: string; label?: string; cx: number; cz: number; w: number; d: number; H: number; parapet?: number; doors: readonly Door[]; covers: readonly { x: number; z: number; w: number; d: number; h: number; y?: number }[]; tops: readonly { x: number; z: number; w: number; d: number; top: number }[]; sealed: boolean; low: boolean; lowCeil?: boolean; keep?: RoomLum["keep"] }
const LIFT = 0.03, DOOR_H = 4.2;
/** Lo que se cuenta de una sala para repartir sus luces (en coordenadas de sala). */
export const roomSpec = (q: RoomSite): RoomLum => ({ H: q.H, w: q.w, d: q.d, parapet: q.parapet, top: Math.max(0, ...q.tops.map((c) => c.top)), doors: q.doors, tall: q.covers.filter((c) => (c.y ?? 0) + c.h > 2.4).map((c) => ({ x: c.x - q.cx, z: c.z - q.cz, w: c.w, d: c.d })), sealed: q.sealed, low: q.low, lowCeil: q.lowCeil, keep: q.keep });

export function lightRoom(b: LumBatch, signs: SignSheet, theme: string, O: THREE.Vector3, q: RoomSite, r: () => number): Placed[] {
  const st = lumStyle(theme), spec = roomSpec(q), X = O.x + q.cx, Z = O.z + q.cz, list = roomLuminaires(theme, spec, r);
  const floor: Clip[] = [{ s0: X - q.w / 2, s1: X + q.w / 2, t0: Z - q.d / 2, t1: Z + q.d / 2 }];
  const walls = q.parapet !== undefined ? [] : (["n", "s", "e", "w"] as const).map((s) => {
    const wallX = s === "n" || s === "s", sg = s === "n" || s === "e" ? 1 : -1, c = wallX ? X : Z, half = (wallX ? q.w : q.d) / 2, door = q.doors.find((x) => x[0] === s), clips: Clip[] = [];
    if (door) { const g = door[1] / 2 + 0.35; clips.push({ s0: c - half, s1: c - g, t0: 0.02, t1: q.H }, { s0: c + g, s1: c + half, t0: 0.02, t1: q.H }, { s0: c - g, s1: c + g, t0: DOOR_H + 0.4, t1: q.H }); } else clips.push({ s0: c - half, s1: c + half, t0: 0.02, t1: q.H });
    return { s, wallX, face: (wallX ? Z : X) + sg * ((wallX ? q.d : q.w) / 2 - 0.07), clips };
  });
  for (const p of list) {
    const o: PutOpt = { tint: st.tint, k: st.k, state: p.state, phase: p.phase, room: q.i }, { at, half } = b.put(p.kind, p.opt, X + p.x, p.y, Z + p.z, p.yaw, o), alongX = Math.abs(Math.sin(p.yaw)) < 0.5;
    if (p.kind === "beacon") { const w = walls.find((x) => Math.abs((x.wallX ? at.z : at.x) - x.face) < 0.6); if (w) b.wash(at, w.wallX, w.face, 1.7, 0.9, w.clips, { ...o, tint: st.beacon === "red" ? 0xff2a18 : 0xff9a20 }, 2); continue; }
    if (p.mount === "pared") { const w = walls.find((x) => Math.abs((x.wallX ? at.z : at.x) - x.face) < 0.8); if (w) b.wash(at, w.wallX, w.face, 2.1, 0.9, w.clips, o); b.pool(at, half, alongX, LIFT, floor, st.power * 0.12, o); continue; }
    const hall = p.mount === "peto" ? 9 : theme === "arena" ? 8 : st.power;
    b.pool(at, half, alongX, LIFT, floor, hall, o);
    for (const c of q.tops) if (c.top > 0.25 && c.top < at.y - 0.6) b.pool(at, half, alongX, c.top + LIFT, [{ s0: O.x + c.x - c.w / 2, s1: O.x + c.x + c.w / 2, t0: O.z + c.z - c.d / 2, t1: O.z + c.z + c.d / 2 }], hall, o);
    for (const w of walls) b.wall(at, w.wallX === alongX ? half : 0.1, w.wallX, w.face, w.clips, hall, o);
    if (q.parapet === undefined && q.H - at.y > 0.45) b.pool(at, half, alongX, q.H - LIFT, floor, 0.1 * (q.H - at.y) ** 2 * 3, o); // (lo que rebota arriba en las que cuelgan)
  }
  const s = signSpot(spec);
  if (s) {
    const y = 2.75, yaw = s.yaw, { at } = b.put("box", { w: 1.9, h: 0.42, low: q.low }, X + s.x, y, Z + s.z, yaw, { tint: st.tint, k: 0.7, room: q.i }), w = walls.find((x) => x.s === s.side)!;
    const n = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); signs.add(new THREE.Vector3(X + s.x, y, Z + s.z).addScaledVector(n, SIGN_FACE), yaw, 1.82, 0.4, String(q.i + 1).padStart(2, "0"), (q.label ?? t(`lum.${q.kind}`)).toUpperCase());
    b.wash(at, w.wallX, w.face, 1.5, 0.45, w.clips, { tint: st.tint, room: q.i });
  }
  return list;
}
/** Distancia de la pared a la cara del rótulo: 5 mm por delante de su caja (fixture "box"). */
export const SIGN_FACE = 0.188;

export function lightLeg(b: LumBatch, theme: string, O: THREE.Vector3, leg: LegPlan, q: { lo: number; hi: number; W: number; H: number; parapet?: number; low: boolean }, r: () => number) {
  const st = lumStyle(theme), list = legLuminaires(theme, { u0: q.lo, u1: q.hi, W: q.W, H: q.H, parapet: q.parapet, pieces: leg.pieces, mc: leg.mc, m: leg.m, W2: leg.W2, low: q.low }, r), Au = leg.alongZ ? O.z : O.x, Av = (leg.alongZ ? O.x : O.z) + leg.v;
  const zones = leg.m > 0 ? [[q.lo, leg.mc - leg.m / 2, q.W], [leg.mc - leg.m / 2, leg.mc + leg.m / 2, leg.W2], [leg.mc + leg.m / 2, q.hi, q.W]] : [[q.lo, q.hi, q.W]];
  const floor: Clip[] = zones.filter(([a, c]) => c - a > 0.1).map(([a, c, w]) => (leg.alongZ ? { s0: Av - w / 2, s1: Av + w / 2, t0: Au + a, t1: Au + c } : { s0: Au + a, s1: Au + c, t0: Av - w / 2, t1: Av + w / 2 }));
  for (const p of list) {
    const x = leg.alongZ ? Av + p.v : Au + p.u, z = leg.alongZ ? Au + p.u : Av + p.v, yaw = p.side ? (leg.alongZ ? (p.side > 0 ? -Math.PI / 2 : Math.PI / 2) : p.side > 0 ? Math.PI : 0) : leg.alongZ ? Math.PI / 2 : 0;
    const o: PutOpt = { tint: st.tint, k: st.k, state: p.state, phase: p.phase }, { at, half } = b.put(p.kind, p.opt, x, p.y, z, yaw, o), P = p.side ? 9 : st.power * 0.42;
    b.pool(at, half, p.side ? leg.alongZ : !leg.alongZ, LIFT, floor, P, o);
    for (const s of leg.pieces) if (s.m === "step" && s.h > 0.05) { const [a, c, v0, v1] = [Au + s.u - s.lu / 2, Au + s.u + s.lu / 2, Av + s.v - s.lv / 2, Av + s.v + s.lv / 2]; b.pool(at, half, !leg.alongZ, s.y + s.h + LIFT, [leg.alongZ ? { s0: v0, s1: v1, t0: a, t1: c } : { s0: a, s1: c, t0: v0, t1: v1 }], P, o); }
    if (q.parapet === undefined) for (const [a, c, w] of zones) if (c - a > 0.1) for (const sv of [-1, 1]) b.wall(at, half, !leg.alongZ, Av + sv * (w / 2 - 0.07), [{ s0: Au + a, s1: Au + c, t0: 0.02, t1: q.H }], P, o);
  }
  return list;
}
