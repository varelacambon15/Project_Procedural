// Jugador de prueba para los objetivos de sala: monta la incursión DE VERDAD (raid.ts con sus colisionadores) sobre enemigos
// de mentira y anda por ella a velocidad de jugador. No usa roomgrid.ts: lleva su propia rejilla con las cajas del juego,
// para que un fallo de colocación no se tape a sí mismo. Nunca se teletransporta dentro de la sala.
import "./fakedom";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { doorsOf, doorWidth, type RaidMap, type RaidOptions, type RaidRoom } from "../src/game/raidgen";
import { CampaignRun } from "../src/game/campaignrun";
import { planLevel, type CampaignLevel } from "../src/game/campaign";
import type { Objective } from "../src/game/campaign";

export interface Foe { alive: boolean; gone: boolean; invulnerable: boolean; toCore: boolean; domeShield: number; kind: { key: string; boss: boolean; top: number; scale: number }; group: THREE.Group; center: THREE.Vector3; layers: { value: number; max: number }[]; maxHp: number; hitboxes: THREE.Object3D[]; chase: { target(): THREE.Vector3 } | null; damage(n: number): number }
export interface StateView { room: RaidRoom; obj?: Objective | null; started: boolean; cleared: boolean; pre?: boolean; mobs: Foe[]; queue: string[]; barriers: unknown[]; chest?: THREE.Group; task?: { status: string; guide(): { x: number; z: number } | null } | null; target?: Foe; zoneG?: THREE.Group }
type Core = { pos: THREE.Vector3; targets(k: string): boolean; hit(d: number): void } | null;

export function mkMobs() {
  const list: Foe[] = [];
  const m = {
    list, core: null as Core, hurt: 0, deaths: 0,
    stop() { list.length = 0; },
    hitPlayer(d: number) { m.hurt += d; },
    tropa: (k: string) => k,
    spawnAt(kind: string, at: THREE.Vector3) {
      const g = new THREE.Group(); g.position.copy(at);
      const d: Foe = {
        alive: true, gone: false, invulnerable: false, domeShield: 0, toCore: !!m.core?.targets(kind), kind: { key: kind, boss: false, top: 1.8, scale: 1 }, group: g, center: new THREE.Vector3(at.x, 1, at.z),
        layers: [{ value: 10, max: 10 }], maxHp: 10, hitboxes: [], chase: { target: () => new THREE.Vector3() },
        damage(n: number) { if (n <= 0 || !d.alive || d.invulnerable) return 0; d.layers[0].value -= n; if (d.layers[0].value <= 0) { d.layers[0].value = 0; d.alive = false; d.gone = true; m.deaths++; } return n; },
      };
      list.push(d); return d;
    },
  };
  return m;
}

export interface Rig { raid: Raid; mobs: ReturnType<typeof mkMobs>; colliders: THREE.Box3[]; said: string[]; states: StateView[]; map: RaidMap; run: CampaignRun | null; out: { won: number; failed: number } }
export function rig(kind: { raid: RaidOptions; prep?: (m: RaidMap) => void } | { level: CampaignLevel }, seed: number): Rig {
  const mobs = mkMobs(), colliders: THREE.Box3[] = [], said: string[] = [], out = { won: 0, failed: 0 };
  const hooks: RaidHooks = { mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() { out.won++; }, onChest() {}, onFail() { out.failed++; }, announce(k) { said.push(k); } };
  const raid = new Raid(new THREE.Scene(), hooks); let run: CampaignRun | null = null;
  if ("level" in kind) { run = new CampaignRun(kind.level, planLevel(kind.level, seed)); raid.startCampaign(run, seed); } else raid.start(seed, kind.raid, kind.prep);
  return { raid, mobs, colliders, said, run, out, states: (raid as unknown as { states: StateView[] }).states, map: raid.map! };
}

const O = RAID_ORIGIN, R = 0.36, STEP = 0.42, H = 1.8, G = 0.5;
// suite-rapida: direcciones del BFS fuera del bucle (antes se creaban 8 arrays por nodo expandido).
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
export class Bot {
  readonly pos = new THREE.Vector3(); walked = 0;
  constructor(readonly r: Rig, readonly st: StateView) {
    // Entra por la puerta, 2 m adentro (donde la sala ya lo cuenta como dentro)
    const rm = st.room, s = doorsOf(r.map, rm)[0] ?? "n", dx = s === "e" ? 1 : s === "w" ? -1 : 0, dz = s === "n" ? 1 : s === "s" ? -1 : 0; void doorWidth;
    this.pos.set(O.x + rm.cx + dx * (rm.w / 2 - 2), 0, O.z + rm.cz + dz * (rm.d / 2 - 2));
    if (this.solid(this.pos.x, this.pos.z)) { const n = this.near((x, z) => -Math.hypot(x - this.pos.x, z - this.pos.z)); if (n) this.pos.set(n.x, 0, n.z); }
  }
  solid(x: number, z: number) { return this.r.colliders.some((b) => b.max.y > STEP && b.min.y < H && x > b.min.x - R && x < b.max.x + R && z > b.min.z - R && z < b.max.z + R); }
  private near(score: (x: number, z: number) => number) {
    const rm = this.st.room; let best: { x: number; z: number } | null = null, bs = -Infinity;
    for (let x = O.x + rm.cx - rm.w / 2 + 1; x < O.x + rm.cx + rm.w / 2 - 1; x += G) for (let z = O.z + rm.cz - rm.d / 2 + 1; z < O.z + rm.cz + rm.d / 2 - 1; z += G) if (!this.solid(x, z)) { const s = score(x, z); if (s > bs) { bs = s; best = { x, z }; } }
    return best;
  }
  /** Camino por la rejilla propia hasta estar a `within` m del punto (o lo más cerca que se pueda). */
  route(tx: number, tz: number, within: number): THREE.Vector3[] {
    const rm = this.st.room, x0 = O.x + rm.cx - rm.w / 2 - 1, z0 = O.z + rm.cz - rm.d / 2 - 1, W = Math.ceil((rm.w + 2) / G), D = Math.ceil((rm.d + 2) / G);
    const wall = new Uint8Array(W * D), prev = new Int32Array(W * D).fill(-2), at = (n: number) => ({ x: x0 + (n % W) * G, z: z0 + Math.floor(n / W) * G });
    for (const b of this.r.colliders) {
      if (b.max.y <= STEP || b.min.y >= H) continue;
      const a = Math.max(0, Math.ceil((b.min.x - R - x0) / G)), c = Math.min(W - 1, Math.floor((b.max.x + R - x0) / G)), e = Math.max(0, Math.ceil((b.min.z - R - z0) / G)), f = Math.min(D - 1, Math.floor((b.max.z + R - z0) / G));
      for (let j = e; j <= f; j++) for (let i = a; i <= c; i++) wall[j * W + i] = 1;
    }
    const si = Math.round((this.pos.x - x0) / G), sj = Math.round((this.pos.z - z0) / G); let s = -1, sd = 9;
    for (let j = Math.max(0, sj - 3); j <= Math.min(D - 1, sj + 3); j++) for (let i = Math.max(0, si - 3); i <= Math.min(W - 1, si + 3); i++) { const n = j * W + i, d = Math.hypot(i - si, j - sj); if (!wall[n] && d < sd) { sd = d; s = n; } }
    if (s < 0) return [];
    const q = [s]; prev[s] = -1; let best = s, bd = Infinity;
    for (let h = 0; h < q.length; h++) {
      const n = q[h], i = n % W, j = (n - i) / W;
      const d = Math.hypot(x0 + i * G - tx, z0 + j * G - tz); if (d < bd) { bd = d; best = n; } if (d <= within) { best = n; break; }
      for (const [a, b] of DIRS) { const x = i + a, z = j + b, m = z * W + x; if (x < 0 || z < 0 || x >= W || z >= D || wall[m] || prev[m] !== -2 || (a && b && (wall[j * W + x] || wall[z * W + i]))) continue; prev[m] = n; q.push(m); }
    }
    const out: THREE.Vector3[] = []; for (let n = best; n >= 0; n = prev[n]) { const p = at(n); out.push(new THREE.Vector3(p.x, 0, p.z)); }
    return out.reverse();
  }
  private path: THREE.Vector3[] = []; private pi = 0; private goal = new THREE.Vector3(1e9, 0, 0); private pathT = 0;
  /** Un paso hacia el punto a `v` m/s, parando a `within` m. Devuelve si ya está. */
  go(tx: number, tz: number, within: number, dt: number, v = 4.6): boolean {
    if (Math.hypot(this.pos.x - tx, this.pos.z - tz) <= within) { this.path = []; this.pi = 0; return true; }
    this.pathT -= dt;
    if (this.pathT <= 0 || Math.hypot(this.goal.x - tx, this.goal.z - tz) > 0.8) { this.path = this.route(tx, tz, Math.max(0.3, within - 0.35)); this.pi = 0; this.goal.set(tx, 0, tz); this.pathT = 1.5; }
    let left = v * dt;
    while (left > 0 && this.pi < this.path.length) {
      const p = this.path[this.pi], d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), k = Math.min(1, left / Math.max(1e-6, d));
      this.pos.x += (p.x - this.pos.x) * k; this.pos.z += (p.z - this.pos.z) * k; this.walked += d * k; left -= d; if (k >= 1) this.pi++; else break;
    }
    return Math.hypot(this.pos.x - tx, this.pos.z - tz) <= within;
  }
}
