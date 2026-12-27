// Ritmo de los tiroteos (24/12, «los enemigos se mueven mucho», «lluvia de balas continua»): peleas simuladas con enemigos de
// verdad en una sala con coberturas. Mide cuánto andan los que disparan, cuántos te disparan a la vez y cuánto daño llega.
// Con SOLO_MEDIR=1 solo imprime (para comparar versiones).
import "./cortesdom";
import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { blockers, setBlockers } from "../src/game/projblock";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { Waves, type WaveEvents } from "../src/game/waves";
import { KINDS } from "../src/game/dummies";
import { escala, Puesto, Reparto, Turnos, Golpes } from "../src/game/tiroteo";
import { gunmanOf } from "../src/game/gunmen";
import data from "../src/data/waves.json";
import { buildHumanoid } from "./glb1612";
import { HAND_LEVELS, toCampaignLevel } from "../src/game/procnetlevels";
import { campaignRaidMap, planLevel } from "../src/game/campaign";

const DT = 1 / 30, box = (x: number, z: number, w: number, h: number, d: number) => new THREE.Box3(new THREE.Vector3(x - w / 2, 0, z - d / 2), new THREE.Vector3(x + w / 2, h, z + d / 2));
const old = blockers(); afterAll(() => { setBlockers([...old]); vi.restoreAllMocks(); });
function seeded(n: number) { let s = n >>> 0; vi.spyOn(Math, "random").mockImplementation(() => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }); }
export interface Ritmo { andan: number; quietos: number; cambios: number; aLaVez: number; pico: number; balas: number; dps: number }
/** Media de `semillas` peleas de 20 s contra un jugador que se mueve de lado (nadie muere: solo se mira cómo pelean). */
function pelea(kinds: string[], nivel: number, semillas: number): Ritmo {
  const R: Ritmo = { andan: 0, quietos: 0, cambios: 0, aLaVez: 0, pico: 0, balas: 0, dps: 0 };
  for (let sem = 1; sem <= semillas; sem++) {
    seeded(sem * 97); setBlockers([box(-5, 9, 2.4, 1.1, 1), box(5, 10, 2.4, 1.1, 1), box(0, 13, 2, 2.6, 1), box(-9, 14, 2, 2.6, 1), box(9, 15, 2, 1.1, 1), box(0, -15.5, 32, 4, 1), box(0, 27.5, 32, 4, 1), box(-15.5, 6, 1, 4, 44), box(15.5, 6, 1, 4, 44)]);
    const P = new THREE.Vector3(), scene = new THREE.Scene(); let dano = 0;
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => P, () => {}, { onWaveEnd() {}, onAllDone() {}, onPlayerHit(x: number) { dano += x; } } as unknown as WaveEvents); w.index = nivel;
    const ds = kinds.map((k, i) => { const d = w.spawnAt(k, new THREE.Vector3((i - (kinds.length - 1) / 2) * 3.2, 0, 15 + (i % 3) * 2)), hs = HUMANOID_FOR_KIND[k]; if (hs) { const m = buildHumanoid(hs); humanoidBasePose(m.root, m.rig); for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() }; (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true } as EnemyModel, false); } return d; });
    const cam = new THREE.PerspectiveCamera(), I = w as unknown as { orbs: { mesh: THREE.Object3D }[] }, vistos = new Set<object>(), tir = ds.filter((d) => KINDS[d.kind.key].gun);
    const ant = tir.map((d) => d.group.position.clone()), ult = tir.map(() => -9), parado = tir.map(() => true), S = { m: 0, q: 0, n: 0, c: 0, v: 0, vn: 0, pico: 0, b: 0 }; let dano0 = 0;
    for (let t = 0; t < 24; t += DT) {
      P.x = 2.5 * Math.sin(t * 0.8); for (const d of ds) d.update(DT, cam, 800, 600); w.update(DT); const mide = t > 4; if (!mide) dano0 = dano;
      for (const o of I.orbs) if (!vistos.has(o)) { vistos.add(o); let b = -1, bd = 2.5; tir.forEach((d, i) => { const q = Math.hypot(d.group.position.x - o.mesh.position.x, d.group.position.z - o.mesh.position.z); if (q < bd) { bd = q; b = i; } }); if (b >= 0) ult[b] = t; if (mide) S.b++; }
      tir.forEach((d, i) => { const p = d.group.position, m = Math.hypot(p.x - ant[i].x, p.z - ant[i].z); ant[i].copy(p); const q = m / DT < 0.25; if (mide) { S.m += m; S.n++; if (q) S.q++; if (parado[i] && !q) S.c++; } parado[i] = q; });
      if (mide) { const v = ult.filter((u) => t - u < 0.6).length; S.v += v; S.vn++; S.pico = Math.max(S.pico, v); }
    }
    const seg = S.vn * DT; R.andan += S.m / tir.length / seg * 60 / semillas; R.quietos += S.q / S.n / semillas; R.cambios += S.c / tir.length / seg * 60 / semillas; R.aLaVez += S.v / S.vn / semillas; R.pico += S.pico / semillas; R.balas += S.b / seg / semillas; R.dps += (dano - dano0) / seg / semillas;
  }
  return R;
}
const di = (n: string, r: Ritmo) => console.log(`RITMO ${n}: ${r.andan.toFixed(0)} m/min por tirador · quietos ${(100 * r.quietos).toFixed(0)} % · ${r.cambios.toFixed(0)} arranques/min · ${r.aLaVez.toFixed(2)} disparando a la vez (pico ${r.pico.toFixed(1)}) · ${r.balas.toFixed(1)} balas/s · ${r.dps.toFixed(1)} daño/s`);
const solo = !!process.env.SOLO_MEDIR;
describe("ritmo de los tiroteos", () => {
  it("al principio (nivel 0): pocos te disparan a la vez y con pistola", () => {
    const r = pelea(["cyberpistol", "cyberpistol", "cyberpistol", "cyberpistol", "cyberpistol", "cyberrifle"], 0, 4); di("inicio, 6 tiradores", r); if (solo) return;
    // (antes del cambio: 104 m/min, quietos 9 %, 3,17 a la vez, 28,7 de daño/s)
    expect(r.andan).toBeLessThan(70); expect(r.quietos).toBeGreaterThan(0.55); expect(r.aLaVez).toBeLessThan(2.2); expect(r.dps).toBeLessThan(14); expect(r.dps).toBeGreaterThan(3);
  }, 60000);
  it("más adelante (nivel 10): aprietan, pero siguen plantándose", () => {
    const r = pelea(["cyberpistol", "cyberpistol", "cyberrifle", "cyberrifle", "cyberelite", "cybershotgun"], 10, 4); di("avanzado, 6 tiradores", r); if (solo) return;
    // (antes: 97 m/min, quietos 0 %, 2,39 a la vez, 29,5 de daño/s)
    expect(r.andan).toBeLessThan(65); expect(r.quietos).toBeGreaterThan(0.55); expect(r.dps).toBeLessThan(36); expect(r.dps).toBeGreaterThan(18);
  }, 60000);
});
describe("piezas de tiroteo.ts", () => {
  it("la escalada solo sube: subfusiles, puntería, cadencia y turnos", () => {
    for (let i = 0; i < 15; i++) { const a = escala(i), b = escala(i + 1); expect(b.subfusil).toBeGreaterThanOrEqual(a.subfusil); expect(b.dispersion).toBeLessThanOrEqual(a.dispersion); expect(b.espera).toBeLessThanOrEqual(a.espera); expect(b.turnos).toBeGreaterThanOrEqual(a.turnos); expect(b.reaccion).toBeLessThanOrEqual(a.reaccion); }
    expect(escala(0).subfusil).toBe(0); expect(escala(20).subfusil).toBe(0.5); expect(escala(20).dispersion).toBe(1); expect(escala(-1).espera, "sin partida manda la ficha").toBe(1);
  });
  it("turnos: nunca más de los que tocan, y rotan", () => {
    const T = new Turnos(() => 0.5), veces = new Map<number, number>(); for (let t = 0; t < 30; t += 0.1) { let n = 0; for (let i = 0; i < 6; i++) if (T.pide(i, t, 2)) { n++; veces.set(i, (veces.get(i) ?? 0) + 1); } expect(n).toBeLessThanOrEqual(2); }
    expect(veces.size, "a todos les toca").toBe(6);
  });
  it("puesto: se planta al verte, aguanta segundos y no se levanta si nadie le da paso; una orden de correr manda siempre", () => {
    const p = new Puesto(() => 0.5), e = { ve: true, aTiro: true, d: 10, alcance: 14, fija: false, corre: false, llego: true, turno: () => true }; expect(p.paso(0.1, e)).toBe(true);
    let s = 0; while (p.paso(0.1, e)) s += 0.1; expect(s).toBeGreaterThan(3); expect(s).toBeLessThan(6.5);
    const q = new Puesto(() => 0.5); q.paso(0.1, e); for (let i = 0; i < 200; i++) expect(q.paso(0.1, { ...e, turno: () => false })).toBe(true); expect(q.paso(0.1, { ...e, corre: true })).toBe(false);
  });
  it("reparto: al principio casi la mitad cuerpo a cuerpo y el resto con pistola; los duros llegan después", () => {
    const saca = (index: number, lista: string[]) => { const R = new Reparto(), n: Record<string, number> = {}; for (const k of lista) { const x = R.tipo(k, index); n[x] = (n[x] ?? 0) + 1; } return n; }, rasos = Array.from({ length: 40 }, () => "cyberpistol");
    const a = saca(0, [...rasos, "cyberrifle", "drone"]); expect(a.cyberblade).toBeGreaterThanOrEqual(17); expect(a.cyberrifle).toBeUndefined(); expect(a.drone).toBe(1); expect(a.cyberaxe).toBeUndefined(); expect(a.cyberbreacher).toBeUndefined();
    const sala = saca(0, ["cyberpistol", "cyberpistol", "cyberpistol", "cyberpistol"]); expect(sala.cyberblade, "cada sala pequeña tiene los suyos").toBeGreaterThanOrEqual(1); expect((sala.cyberpistol ?? 0) + (sala.cyberrecruit ?? 0)).toBeGreaterThanOrEqual(2);
    const z = saca(12, [...rasos, "cyberrifle"]); for (const k of ["cyberblade", "cybershock", "cyberbreacher", "cyberaxe", "cyberrifle"]) expect(z[k], k).toBeGreaterThan(0); expect(z.cyberpistol + z.cyberrecruit + z.cyberlight).toBeGreaterThan(25);
    // Frágiles (27/12): más de la mitad de los que disparan al principio, sin androides (arma larga) en el primer nivel; al final, casi la mitad
    expect(a.cyberlight).toBeUndefined(); expect(a.cyberrecruit).toBeGreaterThan(a.cyberpistol); expect(z.cyberlight).toBeGreaterThan(2); expect(z.cyberrecruit).toBeGreaterThan(5); expect(z.cyberpistol).toBeGreaterThan(z.cyberrecruit + z.cyberlight);
    expect(saca(-1, rasos).cyberpistol, "sin partida no se toca").toBe(40);
  });
});
describe("cibersoldados duros y tiradores frágiles", () => {
  it("el estándar aguanta más del doble que los frágiles y pega más; los frágiles disparan de uno en uno", () => {
    const R = data.ranged as Record<string, { orbDamage: number; range: number; interval: number }>;
    for (const f of ["cyberrecruit", "cyberlight"]) { expect(KINDS.cyberpistol.health, f).toBeGreaterThan(KINDS[f].health * 2); expect(gunmanOf(f)!.shots).toBe(1); const dps = (k: string) => (R[k].orbDamage * gunmanOf(k)!.shots) / R[k].interval; expect(dps(f), f).toBeLessThan(dps("cyberpistol") / 2); }
    expect(R.cyberlight.range).toBeGreaterThan(R.cyberrifle.range); expect(gunmanOf("cyberrecruit", true)!.shots).toBe(3);
  });
});
describe("la tropa escrita en los niveles es la que sale", () => {
  it("etapas 1-3: el mapa que se juega lleva los enemigos del nivel, y en el primero no hay capitanes ni sabuesos", () => {
    for (const h of HAND_LEVELS) {
      const L = toCampaignLevel(h); expect(L.enemies!.length, h.id).toBe(L.rooms);
      const map = campaignRaidMap(11, L, planLevel(L, 11)); const jugada = map.rooms.filter((r) => r.kind === "fight").flatMap((r) => r.enemies), escrita = new Set([...h.rooms.flatMap((r) => r.enemies), ...h.objectives.map((o) => (o as { target?: string }).target ?? "")]);
      if (h.id === "e1-l1") { expect(jugada.length).toBeGreaterThan(8); for (const k of jugada) expect(["cyberpistol", "drone"], k).toContain(k); }
      // (los élites cambian de variante según la etapa, y los duelos y los jefes ponen su propia escolta)
      if (h.kind !== "duel" && !h.rooms.some((r) => r.role === "jefe")) for (const k of jugada) expect(escrita.has(k) || /^cyber|commander|guardian|gunner/.test(k), `${h.id}: ${k}`).toBe(true);
    }
  });
  it("cuerpo a cuerpo: al principio solo golpea uno a la vez, y se turnan todos", () => {
    const G = new Golpes(), E = escala(0), da = [0, 0, 0, 0]; let a = 0, max = 0; const fin: number[] = [];
    for (let t = 0; t < 30; t += 1 / 60) { for (let n = 0; n < 4; n++) if (G.pide(n, t, E.golpes, E.entreGolpes, 0.8)) { da[n]++; a++; fin.push(t + 0.8); } max = Math.max(max, fin.filter((x) => x > t).length); }
    expect(E.golpes).toBe(1); expect(escala(12).golpes).toBe(3); expect(max).toBe(1); expect(a).toBeGreaterThan(25);
    expect(Math.max(...da) - Math.min(...da)).toBeLessThanOrEqual(1);
  });
});
