// Mide la variedad de las incursiones y comprueba que todas se recorren de la entrada al jefe.
// Uso: npx vite-node tools/variedad-niveles.ts [semillas=200] [desde=1]
// Los niveles son los que da el juego (rollRaid) y el recorrido se comprueba contra los colisionadores reales de Raid:
// rejilla de 0,5 m, jugador de 0,35 m de radio y 1,8 m de alto, escalones de hasta 0,42 m, sin saltar ni pisar fosos.
import "../tests/fakedom";
import * as THREE from "three";
import { Raid, RAID_ORIGIN as O, type RaidHooks } from "../src/game/raid";
import { generateRaid, type RaidCorridor, type RaidMap } from "../src/game/raidgen";
import { raidRunOptions, rollRaid } from "../src/game/raidmissions";
import * as plans from "../src/game/corridorplan";

const N = Number(process.argv[2] ?? 200), FROM = Number(process.argv[3] ?? 1);
/** Forma de cada pasillo del mapa, tal como se recorre. */
function kinds(m: RaidMap): string[] { return m.corridors.map((c, i) => (c.bend ? "codo:" : "") + plans.corridorKinds(m)[i]); }
const lenOf = (m: RaidMap, c: RaidCorridor) => { const a = m.rooms[c.a], b = m.rooms[c.b]; return c.bend ? 40 : a.cell[0] === b.cell[0] ? Math.abs(a.cz - b.cz) - (a.d + b.d) / 2 : Math.abs(a.cx - b.cx) - (a.w + b.w) / 2; };

export function walk(raid: Raid, colliders: THREE.Box3[]): { ok: boolean; missing: number[] } {
  const m = raid.map!, S = 0.5, R = 0.35, STEP = 0.42;
  const x0 = Math.min(...m.rooms.map((r) => r.cx - r.w / 2)) - 12, x1 = Math.max(...m.rooms.map((r) => r.cx + r.w / 2)) + 12;
  const z0 = Math.min(...m.rooms.map((r) => r.cz - r.d / 2)) - 12, z1 = Math.max(...m.rooms.map((r) => r.cz + r.d / 2)) + 12;
  const W = Math.ceil((x1 - x0) / S), D = Math.ceil((z1 - z0) / S), cells: THREE.Box3[][] = Array.from({ length: W * D }, () => []);
  for (const b of colliders) {
    const i0 = Math.max(0, Math.ceil((b.min.x - O.x - R - x0) / S)), i1 = Math.min(W - 1, Math.floor((b.max.x - O.x + R - x0) / S));
    const j0 = Math.max(0, Math.ceil((b.min.z - O.z - R - z0) / S)), j1 = Math.min(D - 1, Math.floor((b.max.z - O.z + R - z0) / S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * W + i].push(b);
  }
  // Suelo real: salas y pasillos (con 4 m de margen a los lados por los tramos ensanchados, que cierran sus propios muros)
  const floor = new Uint8Array(W * D);
  const fill = (a0: number, a1: number, b0: number, b1: number) => { for (let j = Math.max(0, Math.ceil((b0 - z0) / S)); j <= Math.min(D - 1, (b1 - z0) / S); j++) for (let i = Math.max(0, Math.ceil((a0 - x0) / S)); i <= Math.min(W - 1, (a1 - x0) / S); i++) floor[j * W + i] = 1; };
  for (const r of m.rooms) fill(r.cx - r.w / 2, r.cx + r.w / 2, r.cz - r.d / 2, r.cz + r.d / 2);
  for (const c of m.corridors) {
    const pts: [number, number][] = c.bend ? [[c.x0, c.z0], c.bend, [c.x1, c.z1]] : [[c.x0, c.z0], [c.x1, c.z1]], h = c.width / 2 + 4;
    for (let k = 1; k < pts.length; k++) { const [p, q] = [pts[k - 1], pts[k]]; const alongZ = p[0] === q[0]; fill(Math.min(p[0], q[0]) - (alongZ ? h : 0), Math.max(p[0], q[0]) + (alongZ ? h : 0), Math.min(p[1], q[1]) - (alongZ ? 0 : h), Math.max(p[1], q[1]) + (alongZ ? 0 : h)); }
  }
  const haz = (raid as unknown as { hazards: { x0: number; x1: number; z0: number; z1: number }[] }).hazards;
  const seen = new Map<number, number[]>(), q: [number, number, number][] = [];
  const stand = (i: number, j: number, y: number): number | null => {
    if (i < 0 || j < 0 || i >= W || j >= D || !floor[j * W + i]) return null;
    let g = 0; for (const b of cells[j * W + i]) if (b.max.y <= y + STEP && b.max.y > g) g = b.max.y;
    for (const b of cells[j * W + i]) if (b.max.y > g + 0.02 && b.min.y < g + 1.8) return null;
    const x = O.x + x0 + i * S, z = O.z + z0 + j * S;
    if (g < 0.15 && haz.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)) return null;
    return g;
  };
  const push = (i: number, j: number, y: number) => { const g = stand(i, j, y); if (g === null) return; const k = j * W + i, s = seen.get(k) ?? []; if (s.some((v) => Math.abs(v - g) < 0.05)) return; s.push(g); seen.set(k, s); q.push([i, j, g]); };
  const s0 = m.rooms[0]; push(Math.round((s0.cx - x0) / S), Math.round((s0.cz - z0) / S), 0.5);
  for (let h = 0; h < q.length; h++) { const [i, j, y] = q[h]; push(i + 1, j, y); push(i - 1, j, y); push(i, j + 1, y); push(i, j - 1, y); }
  const missing = m.rooms.filter((r) => { let n = 0; for (const k of seen.keys()) { const x = x0 + (k % W) * S, z = z0 + Math.floor(k / W) * S; if (Math.abs(x - r.cx) < r.w / 2 - 1 && Math.abs(z - r.cz) < r.d / 2 - 1) n++; } return n < 40; }).map((r) => r.i);
  if (process.env.MAPA) { const L: string[] = []; for (let j = D - 1; j >= 0; j -= 2) { let l = ""; for (let i = 0; i < W; i += 1) { const k = j * W + i; l += seen.has(k) ? "." : floor[k] ? (stand(i, j, 0) === null ? "#" : "o") : " "; } if (l.trim()) L.push(l.replace(/ +$/, "")); } console.log(L.join("\n")); }
  return { ok: !missing.length, missing };
}
const hooks = (): RaidHooks => ({ mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} });

let same = 0, pairs = 0, roomSame = 0, roomPairs = 0, walkOk = 0, distinct = 0, all = 0; const count: Record<string, number> = {}, topo = new Set<string>(), bad: string[] = [], entropy: number[] = [], t0 = Date.now(), layouts: Record<string, Set<string>> = {}, seq = new Set<string>();
for (let s = FROM; s < FROM + N; s++) {
  const run = rollRaid(s), opt = raidRunOptions(run), m = generateRaid(s, opt), k = kinds(m);
  const main = m.rooms.filter((r) => r.kind !== "loot");
  const path = main.map((r) => r.cell.join(",")).join(" "); topo.add(path); (layouts[run.layout] ??= new Set()).add(path);
  k.forEach((x) => { count[x] = (count[x] ?? 0) + 1; all++; });
  const mk: string[] = []; for (let i = 1; i < main.length; i++) { const ci = m.corridors.findIndex((c) => c.a === main[i - 1].i && c.b === main[i].i); if (ci >= 0) mk.push(k[ci]); }
  for (let i = 1; i < mk.length; i++) { pairs++; if (mk[i] === mk[i - 1]) same++; }
  distinct += new Set(mk).size / mk.length; seq.add(mk.join(">"));
  const f = main.filter((r) => r.kind === "fight"); for (let i = 1; i < f.length; i++) { roomPairs++; if (f[i].style === f[i - 1].style) roomSame++; }
  if (process.env.SIN_PASEO) continue;
  const h = hooks(), raid = new Raid(new THREE.Scene(), h); raid.start(s, opt);
  const w = walk(raid, h.colliders); if (w.ok) walkOk++; else bad.push(`${s} (${m.theme}/${run.layout}) salas ${w.missing.map((i) => m.rooms[i].kind + ":" + m.rooms[i].style).join(",")}`);
  raid.stop?.();
}
entropy.push(-Object.values(count).reduce((a, n) => a + (n / all) * Math.log2(n / all), 0));
console.log(JSON.stringify({ semillas: N, desde: FROM, pasillos: all, formas: Object.fromEntries(Object.entries(count).sort((a, b) => b[1] - a[1]).map(([a, n]) => [a, +(100 * n / all).toFixed(1)])), entropiaBits: +entropy[0].toFixed(2), seguidosIguales: +(100 * same / pairs).toFixed(1), distintosPorNivel: +(100 * distinct / N).toFixed(1), secuenciasPasillos: seq.size, trazados: topo.size, trazadosPorForma: Object.fromEntries(Object.entries(layouts).map(([a, b]) => [a, b.size])), salasSeguidasIguales: +(100 * roomSame / roomPairs).toFixed(1), recorribles: walkOk, fallos: bad, s: (Date.now() - t0) / 1000 }, null, 1));
