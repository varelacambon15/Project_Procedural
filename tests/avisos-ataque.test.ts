// Avisos de los ataques enemigos: cuánto pasa entre que se empieza a ver y el golpe, por tipo y por ataque. Se simula a
// cada enemigo con sus datos reales; el jugador está lejos y aparece de golpe a su alcance (el peor caso: el primer tiro).
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import data from "../src/data/waves.json";
import { KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Waves, type WaveEvents } from "../src/game/waves";
import { buildHumanoid } from "./glb1612";

const HEAVY = 12, SIN_AVISO = /^(pylon|medic|repairer|fieldmender|roller|coremod)$/; // (curan, no atacan, o avisan al acercarse)
type Row = { kind: string; tipo: string; ms: number; dmg: number; n: number; sonido?: string };
/** Mide el menor aviso (ms) de cada ataque de un tipo en 26 s. */
function measure(kind: string): Row[] {
  const P = new THREE.Vector3(0, 0, 60), scene = new THREE.Scene(), snd = new Set<string>(); let T = 0;
  const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {}, onWarn: (k: string) => snd.add(k) } as unknown as WaveEvents;
  const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => P, () => {}, ev), d = w.spawnAt(kind, new THREE.Vector3()), I = w as unknown as Record<string, { d?: unknown }[]>, D = d as unknown as Record<string, number> & { useModel(m: EnemyModel, l: boolean): void };
  if (HUMANOID_FOR_KIND[kind]) { const m = buildHumanoid(HUMANOID_FOR_KIND[kind]); humanoidBasePose(m.root, m.rig); for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() }; D.useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false); }
  const cam = new THREE.PerspectiveCamera(), R = (data.ranged as Record<string, { range: number; orbDamage: number }>)[kind], dmg = (data.damage as Record<string, number>)[kind] ?? 0, out = new Map<string, Row>();
  const add = (tipo: string, from: number, x: number) => { const r = out.get(tipo) ?? { kind, tipo, ms: Infinity, dmg: x, n: 0 }; r.ms = Math.min(r.ms, (T - from) * 1000); r.n++; out.set(tipo, r); };
  const range = R && R.range > 3 ? Math.min(R.range * 0.7, 14) : 1.3, late = kind === "sniper" || kind === "cyberscout" || kind === "mortarmech" || kind === "bomber"; // (su ataque EMPIEZA el aviso: láser y círculo)
  let wind = -1, vol = -1, salvo = -1; const seen = new Map<object, number>(), W = w as unknown as { alive: object[] };
  const c = d.chase!, attack = c.onAttack; c.onAttack = (x) => { if (!late) add(R && R.range > 3 ? "disparo" : "golpe", wind < 0 ? T : wind, R && R.range > 3 ? R.orbDamage : dmg); attack(x); };
  for (let i = 0; i < 26 * 60; i++) {
    T = i / 60; if (i === 150) P.set(0, 0, range + d.group.position.z);
    // Lo que se ve ANTES de este paso: el amago o la carga, la ráfaga del jefe y la andanada
    const mark = (k: number, t: number) => (k > 0 ? (t < 0 ? T : t) : -1), v = I.volleys[0] as unknown as { t: number } | undefined, v0 = v?.t ?? 0, s0 = I.salvos.length ? (I.salvos[0] as unknown as { t: number }).t : 0;
    wind = mark(Math.max(D.windT > 0 ? 1 : 0, D.charge ?? 0), wind); vol = mark(D.volleyK ?? 0, vol); salvo = mark(D.salvoK ?? 0, salvo);
    const live = new Set<object>([...I.strikes, ...I.aims]);
    d.update(1 / 60, cam, 800, 600); w.update(1 / 60); W.alive.length = 1; // (fuera las torretas que despliega el capitán: se miden aparte)
    if (v && v.t > v0 + 1) add("ráfaga", vol < 0 ? T : vol, R.orbDamage);
    if (I.salvos.length && (I.salvos[0] as unknown as { t: number }).t > s0 + 1) add("lanzar misiles", salvo < 0 ? T : salvo, dmg);
    for (const x of [...I.strikes, ...I.aims]) if (!seen.has(x)) seen.set(x, T);
    for (const x of live) if (!I.strikes.includes(x) && !I.aims.includes(x)) { add("line" in x ? "disparo con láser" : kind === "mech" ? "misil" : kind === "bomber" ? "bomba" : "granada", seen.get(x)!, dmg); seen.delete(x); }
  }
  w.stop(); for (const r of out.values()) r.sonido = [...snd].join("+"); return [...out.values()];
}
describe("avisos de los ataques enemigos", () => {
  it("todos avisan al menos 350 ms antes", () => {
    const rows = Object.keys(data.damage).filter((k) => KINDS[k] && !SIN_AVISO.test(k)).flatMap(measure);
    console.log(rows.map((r) => `${r.kind} · ${r.tipo} · daño ${r.dmg}${r.dmg >= HEAVY ? " (fuerte)" : ""} · ${Math.round(r.ms)} ms · ${r.n} veces · sonido ${r.sonido || "no"}`).join("\n"));
    expect(rows.length).toBeGreaterThan(20);
    if (!process.env.SOLO_MEDIR) expect(rows.filter((r) => r.ms < 349).map((r) => `${r.kind} ${r.tipo} ${Math.round(r.ms)}`)).toEqual([]);
    if (!process.env.SOLO_MEDIR) expect(rows.filter((r) => !r.sonido).map((r) => r.kind)).toEqual([]);
  }, 60000);
});
