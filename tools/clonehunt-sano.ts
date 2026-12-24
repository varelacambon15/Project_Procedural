// Cacería del clon (clonehunt.ts + cloneai.ts + huntterm.ts + districtgen.ts): lo declarado, medido en puro.
// La escena (Three) no se ejecuta: victoria/extracto/terminal se miden por parseo citado de sus reglas.
// La ficha de «clone» se parsea de su literal en clonehunt.ts:372 (aún no vive en el catálogo estático).
// Uso: npx vite-node tools/clonehunt-sano.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync, readdirSync } from "node:fs";
import { KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, HUMANOID_HEIGHT } from "../src/game/enemymodels";
import {
  CLONE, CLONE_DIFFICULTY, CloneBrain,
  cloneBurstTime, cloneHealth, cloneHitChance, clonePauseTime, cloneReactionTime, cloneWeapon,
} from "../src/game/cloneai";
import { DISTRICT, generateDistrict, insideBuilding, nearestNode, findPath } from "../src/game/districtgen";
import { TERM, extractProgress, holdFraction, holdProgress, termPhase } from "../src/game/huntterm";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
type Cat = "ficha" | "unicoClon" | "vidaArma" | "dificultad" | "cerebro" | "distrito" | "terminales" | "victoria";
const cats: Cat[] = ["ficha", "unicoClon", "vidaArma", "dificultad", "cerebro", "distrito", "terminales", "victoria"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcHunt = readFileSync("src/game/clonehunt.ts", "utf8");
const srcDummies = readFileSync("src/game/dummies.ts", "utf8");
const srcModels = readFileSync("src/game/enemymodels.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");

// --- Ficha: ¿vive «clone» en el catálogo estático? ¿El literal de runtime cumple el tipo Kind? ---
{
  mark("ficha", "KINDS.clone ausente en el catálogo estático (dummies.ts:71)", !("clone" in KINDS));
  mark("ficha", "registro con cast en clonehunt.ts:371-372", /as unknown as Record<string, unknown>/.test(srcHunt) && /HUMANOID_FOR_KIND as Record<string, string>/.test(srcHunt));
  const lit = srcHunt.match(/K\.clone = \{([^}]+)\}/)?.[1] ?? "";
  const field = (name: string) => lit.match(new RegExp(`${name}:\\s*("[^"]*"|[\\d.]+)`))?.[1];
  const gunUnion = [...(srcDummies.match(/gun\?: ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
  mark("ficha", `key=${field("key")}`, field("key") !== '"clone"');
  const health = Number(field("health")), level = Number(field("level")), cy = Number(field("cy")), top = Number(field("top"));
  mark("ficha", `health=${health} level=${level}`, !(finite(health) && health > 0 && finite(level) && level > 0));
  mark("ficha", `gun=${field("gun")} ∈ {${gunUnion.join(",")}}`, !gunUnion.includes((field("gun") ?? "").replace(/"/g, "")));
  mark("ficha", `cy=${cy} top=${top}`, !(finite(cy) && finite(top) && cy > 0 && top > cy));
  const hs = srcHunt.match(/HUMANOID_FOR_KIND as Record<string, string>\)\.clone = "(\w+)"/)?.[1] ?? "";
  const shapes = [...(srcModels.match(/export type HumanoidShape = ([^;]+);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]);
  mark("ficha", `humanoide=${hs}`, !shapes.includes(hs) || !(hs in HUMANOID_HEIGHT));
  for (const [k, v] of Object.entries(KINDS)) {
    mark("ficha", `${k} key/health/level`, !(v.key === k && finite(v.health) && v.health > 0 && finite(v.level) && v.level > 0));
  }
  mark("ficha", "HUMANOID_FOR_KIND ⊆ KINDS (estático)", Object.keys(HUMANOID_FOR_KIND).some((k) => !(k in KINDS)));
}
// --- Un único clon: un spawn, un cerebro, una ficha (parseo en todo src/game) ---
{
  const count = (s: string, re: RegExp) => [...s.matchAll(re)].length;
  mark("unicoClon", `hooks.spawn("clone") en clonehunt=${count(srcHunt, /hooks\.spawn\("clone"/g)}`, count(srcHunt, /hooks\.spawn\("clone"/g) !== 1);
  mark("unicoClon", `spawnClone(d)=${count(srcHunt, /this\.spawnClone\(d\)/g)} new CloneBrain=${count(srcHunt, /new CloneBrain\(d\)/g)}`,
    count(srcHunt, /this\.spawnClone\(d\)/g) !== 1 || count(srcHunt, /new CloneBrain\(d\)/g) !== 1);
  let total = 0;
  for (const f of readdirSync("src/game")) if (f.endsWith(".ts")) total += count(readFileSync(`src/game/${f}`, "utf8"), /spawn\("clone"/g);
  mark("unicoClon", `spawn("clone") en src/game=${total}`, total !== 1);
  mark("unicoClon", "main pasa el kind con cast (2257)", !/spawn: \(kind, pos\) => mobs\.spawnAt\(kind as never, pos\)/.test(srcMain));
  mark("unicoClon", "sin persecución propia (chase=null, clonehunt.ts:376)", !/c\.chase = null; c\.needsLos = false; c\.alwaysBar = true/.test(srcHunt));
  mark("unicoClon", "terminal usado una sola vez (used, clonehunt.ts:408,420)", !(/if \(tm\.used\) continue/.test(srcHunt) && /tm\.used = true/.test(srcHunt)));
}
// --- Dificultad: única perilla monótona (cloneai.ts:10-25,149-174) ---
{
  mark("dificultad", `CLONE_DIFFICULTY=${CLONE_DIFFICULTY}`, !(CLONE_DIFFICULTY >= 0 && CLONE_DIFFICULTY <= 1));
  mark("dificultad", `reaction(0)=${cloneReactionTime(0)} reaction(1)=${cloneReactionTime(1)}`, Math.abs(cloneReactionTime(0) - 1.15) > 1e-9 || Math.abs(cloneReactionTime(1) - 0.5) > 1e-9);
  mark("dificultad", `burst(0)=${cloneBurstTime(0)} burst(1)=${cloneBurstTime(1)} pause(0)=${clonePauseTime(0)} pause(1)=${clonePauseTime(1)}`,
    Math.abs(cloneBurstTime(0) - 1.2) > 1e-9 || Math.abs(cloneBurstTime(1) - 1.7) > 1e-9 || Math.abs(clonePauseTime(0) - 1.45) > 1e-9 || Math.abs(clonePauseTime(1) - 0.35) > 1e-9);
  let ph = -1, pr = Infinity, pb = -1, pp = Infinity, pc = -1, pw = -1, pa = -1;
  for (let i = 0; i <= 100; i++) {
    const d = i / 100;
    const h = cloneHealth({ dano: 20, cadencia: 240 }, 1, d), w = cloneWeapon({ dano: 20, cadencia: 240 }, 1, d);
    const products = w.rate * w.dmg, acc = cloneHitChance(5, 0, false, d);
    mark("dificultad", `diff ${d}: vida/arma/puntería monótonas`, !(h >= ph && products >= pw && acc >= pa));
    mark("dificultad", `diff ${d}: reacción/pausa bajan, ráfaga sube`, !(cloneReactionTime(d) <= pr && clonePauseTime(d) <= pp && cloneBurstTime(d) >= pb));
    ph = h; pw = products; pa = acc; pr = cloneReactionTime(d); pp = clonePauseTime(d); pb = cloneBurstTime(d);
  }
  for (const diff of [0, CLONE_DIFFICULTY, 1]) {
    const acc = 0.55 + 0.3 * diff;
    mark("dificultad", `techo a quemarropa diff=${diff}: ${cloneHitChance(0, 0, false, diff)} vs ${acc}`, Math.abs(cloneHitChance(0, 0, false, diff) - acc) > 1e-9);
    let prev = Infinity;
    for (const dist of [0, 5, 15, 30, 60, 80]) {
      const v = cloneHitChance(dist, 0, false, diff);
      const range = Math.max(0.15, 1 - dist / CLONE.sight);
      mark("dificultad", `diff=${diff} dist=${dist} v=${v}`, v > acc + 1e-12 || v > prev + 1e-12 || Math.abs(v - Math.min(acc, acc * range)) > 1e-9);
      prev = v;
    }
    for (const sp of [0, 3, 7, 10]) {
      const move = sp > 7 ? 0.5 : sp > 3 ? 0.72 : 1;
      mark("dificultad", `diff=${diff} vel=${sp}`, Math.abs(cloneHitChance(10, sp, false, diff) - Math.min(acc, acc * Math.max(0.15, 1 - 10 / CLONE.sight) * move)) > 1e-9);
      mark("dificultad", `diff=${diff} vel=${sp} aéreo`, !(cloneHitChance(10, sp, true, diff) <= cloneHitChance(10, sp, false, diff) + 1e-12));
    }
  }
  mark("dificultad", "rangos CLONE", !(CLONE.engage < CLONE.sight && CLONE.hear < CLONE.sight && CLONE.retreat < CLONE.back && CLONE.back < 1 && CLONE.regen > 0 && CLONE.superCharge > CLONE.superTime));
}
// --- Terminales/extracción puros (huntterm.ts) y constantes HUNT declaradas (clonehunt.ts:7-8,31-32) ---
{
  const huntNum = (name: string) => Number(srcHunt.match(new RegExp(`${name}:\\s*([\\d.]+)`))?.[1]);
  const termHold = huntNum("termHold"), reveal = huntNum("reveal"), exHold = huntNum("exHold");
  mark("terminales", `termHold=${termHold} reveal=${reveal} exHold=${exHold} (cabecera: 1,5 s / 8 s / 3 s)`, termHold !== 1.5 || reveal !== 8 || exHold !== 3);
  for (const t of [0, 0.5, 1.5, 2]) for (const inside of [true, false]) for (const held of [true, false]) for (const dt of [0.1, 1]) {
    const want = !inside ? 0 : held ? Math.min(termHold, t + dt) : Math.min(termHold, Math.max(0, t - dt * TERM.leak)); // (acotado a 0..hold, huntterm.ts:21)
    const got = holdProgress(t, inside, held, dt, termHold);
    mark("terminales", `hold t=${t} in=${inside} held=${held} dt=${dt} -> ${got}`, got !== want || got < 0 || got > termHold);
  }
  for (const t of [0, 1, 3, 4]) for (const inside of [true, false]) {
    const want = inside ? Math.min(exHold, t + 0.5) : 0;
    mark("terminales", `extract t=${t} in=${inside}`, extractProgress(t, inside, 0.5, exHold) !== want);
  }
  mark("terminales", "fases y fracción", !(termPhase(0, termHold) === "free" && termPhase(termHold / 2, termHold) === "hacking" && termPhase(termHold, termHold) === "done"
    && holdFraction(termHold / 2, termHold) === 0.5 && holdFraction(99, termHold) === 1 && holdFraction(-1, termHold) === 0));
}
// --- Victoria/derrota citadas (llamador Three/main: solo parseo) ---
{
  mark("victoria", "onWin solo sin vida y una vez (clonehunt.ts:447)", !/if \(!c\.alive\) \{[^}]*onWin\(\)[^}]*this\.clone = null/.test(srcHunt));
  mark("victoria", "extracción al completar exHold (clonehunt.ts:436)", !/this\.exit\.t >= HUNT\.exHold[\s\S]{0,90}onExtract\(\)/.test(srcHunt));
  mark("victoria", "terminal revela y delata (clonehunt.ts:421)", !(/this\.cl\.revealT = HUNT\.reveal/.test(srcHunt) && /this\.brainPing = true/.test(srcHunt)));
  mark("victoria", "derrota en main con la cacería activa (main.ts:1903)", !/if \(hunt\.active\) \{ huntEnd\("lost"\); return; \}/.test(srcMain));
}
// --- Por semilla: vida/arma del clon, cerebro puro y distrito puro ---
let stallsMin = Infinity, cablesMin = Infinity;
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const dano = 5 + r() * 55, cadencia = 60 + r() * 1140, pellets = 1 + Math.floor(r() * 8);
  for (const diff of [CLONE_DIFFICULTY, 0, 1, r()]) {
    const dps = 30 + 8 * diff, rate = Math.min(9, Math.max(0.7, cadencia / 60));
    const wantW = { rate, dmg: Math.max(3, Math.min(30, dps / rate)) };
    const gotW = cloneWeapon({ dano, cadencia }, pellets, diff);
    mark("vidaArma", `s${seed} arma diff=${diff.toFixed(2)}`, Math.abs(gotW.rate - wantW.rate) > 1e-9 || Math.abs(gotW.dmg - wantW.dmg) > 1e-9 || gotW.rate * gotW.dmg > dps + 1e-9);
    const wantH = Math.round(Math.min(1800, Math.max(700, dano * pellets * (cadencia / 60) * (8 + 7 * diff))));
    const gotH = cloneHealth({ dano, cadencia }, pellets, diff);
    mark("vidaArma", `s${seed} vida diff=${diff.toFixed(2)} dano=${dano.toFixed(1)} cad=${cadencia.toFixed(0)} pel=${pellets}`, gotH !== wantH || gotH < 700 || gotH > 1800);
  }
  const d = generateDistrict(seed);
  stallsMin = Math.min(stallsMin, d.stalls.length); cablesMin = Math.min(cablesMin, d.cables.length);
  const towerFaces = d.faces.filter((f) => d.blds[f.b].tower).length;
  const dPlCl = Math.hypot(d.spawn.player.x - d.spawn.clone.x, d.spawn.player.z - d.spawn.clone.z);
  const dExPl = Math.hypot(d.extract.x - d.spawn.player.x, d.extract.z - d.spawn.player.z);
  const dExCl = Math.hypot(d.extract.x - d.spawn.clone.x, d.extract.z - d.spawn.clone.z);
  const termKeys = new Set(d.terminals.map((t) => `${t.x},${t.z}`));
  const spawnKeys = new Set([`${d.spawn.player.x},${d.spawn.player.z}`, `${d.spawn.clone.x},${d.spawn.clone.z}`]);
  mark("distrito", `s${seed} terminales=${d.terminals.length} vents=${d.vents.length} holos=${d.holos.length}/${Math.min(DISTRICT.holos, towerFaces)} stalls=${d.stalls.length} cables=${d.cables.length}`,
    d.terminals.length !== DISTRICT.terminals || d.vents.length !== DISTRICT.vents
    || d.holos.length !== Math.min(DISTRICT.holos, towerFaces)
    || d.stalls.length > DISTRICT.stalls || d.cables.length > DISTRICT.cables);
  mark("distrito", `s${seed} terminales distintos y fuera de los spawns`, termKeys.size !== d.terminals.length || d.terminals.some((t) => spawnKeys.has(`${t.x},${t.z}`)));
  mark("distrito", `s${seed} spawns dist=${dPlCl.toFixed(0)} extractPl=${dExPl.toFixed(0)} extractCl=${dExCl.toFixed(0)}`,
    dPlCl <= 110 || dExPl <= 70 || dExCl <= 50
    || insideBuilding(d, d.spawn.player.x, d.spawn.player.z, 0) || insideBuilding(d, d.spawn.clone.x, d.spawn.clone.z, 0));
  // Grafo: walk simétrico, tejados con zip/drop, todo alcanzable desde el jugador
  let sym = true, roofs = true;
  const linkSet = new Set<string>();
  d.nodes.forEach((n, i) => n.links.forEach((l) => linkSet.add(`${i}->${l.to}:${l.kind}`)));
  d.nodes.forEach((n, i) => n.links.forEach((l) => { if (l.kind === "walk" && !linkSet.has(`${l.to}->${i}:walk`)) sym = false; }));
  d.nodes.forEach((n, i) => {
    if (n.roof == null) return;
    if (!d.nodes.some((m, j) => linkSet.has(`${j}->${i}:zip`)) || !n.links.some((l) => l.kind === "drop")) roofs = false;
  });
  const from = nearestNode(d, d.spawn.player);
  const seen = new Set([from]); const q = [from];
  while (q.length) { const u = q.pop()!; for (const l of d.nodes[u].links) if (!seen.has(l.to)) { seen.add(l.to); q.push(l.to); } }
  const toC = nearestNode(d, d.spawn.clone);
  mark("distrito", `s${seed} grafo sym=${sym} roofs=${roofs} alcanzados=${seen.size}/${d.nodes.length}`,
    !sym || !roofs || seen.size !== d.nodes.length || (toC !== from && findPath(d, from, toC).length === 0));
  // Cerebro puro: 60 ticks con el patrón de sentidos, órdenes siempre válidas
  const brain = new CloneBrain(d, rng(seed * 7919 + 13), 8);
  const nodeSet = new Set(d.nodes.map((n) => `${n.x},${n.y},${n.z}`));
  const pos = { ...d.spawn.clone };
  let brainOk = true;
  for (let tick = 0; tick < 60 && brainOk; tick++) {
    const o = brain.tick({
      pos: { ...pos }, hp: tick < 30 ? 1 : tick < 50 ? 0.3 : 0.95,
      sees: tick % 17 < 5, player: { ...d.spawn.player },
      shot: tick === 10, ping: tick === 40, hurt: tick === 20,
    }, 0.1);
    const targets = [o.move, o.zip, o.drop].filter(Boolean) as { x: number; y: number; z: number }[];
    if (!["hunt", "engage", "search", "retreat", "patrol"].includes(o.mode)) brainOk = false;
    if ((o.zip || o.drop) && o.fire) brainOk = false; // (cloneai.ts:119: no dispara con el gancho)
    if (![-1, 0, 1].includes(o.strafe)) brainOk = false;
    if (targets.some((t) => !nodeSet.has(`${t.x},${t.y},${t.z}`))) brainOk = false;
    if (![pos.x, pos.y, pos.z, o.move?.x ?? 0].every(Number.isFinite)) brainOk = false;
    if (o.zip) Object.assign(pos, o.zip); else if (o.drop) Object.assign(pos, o.drop);
    else if (o.move) { const dx = o.move.x - pos.x, dz = o.move.z - pos.z, l = Math.hypot(dx, dz); if (l > 0.5) { pos.x += (dx / l) * 0.5; pos.z += (dz / l) * 0.5; } }
  }
  const fresh = new CloneBrain(d, rng(seed * 104729 + 7), 8); // hurtT=99 de nacimiento (cloneai.ts:55): sin daño reciente
  const regenOk = fresh.regen(1, 0.2) === CLONE.regen && fresh.regen(1, 1) === 0 && brain.regen(0.1, 0.5) === 0;
  mark("cerebro", `s${seed} órdenes válidas en 60 ticks`, !brainOk);
  mark("cerebro", `s${seed} regen tras 4 s sin daño (cloneai.ts:64)`, !regenOk);
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { stallsMinimo: stallsMin, cablesMinimo: cablesMin },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
