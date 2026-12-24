// Fases de jefes puros (stageboss.ts, coreboss.ts, squadai.ts: roleTelegraph): mide SOLO lo declarado.
// Umbrales 66 %/33 % (stageboss.ts:2,24-25; coreboss.ts:28), aviso mínimo (STAGE.warn :23 / CORE.warn :30),
// monotonía de fase y contenido de la fase 3. Las mallas/poses son Three: aquí no se ejecutan.
// Uso: npx vite-node tools/jefes-fases.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { STAGE, STAGE_BOSS_KINDS, newStageBoss, stageBossStep, type StageBossInput, type StageBossKind, type StageBossState } from "../src/game/stageboss";
import { CORE, newCoreBoss, coreBossStep, type CoreBossInput, type CoreBossState } from "../src/game/coreboss";
import { roleTelegraph, TELEGRAPH_SECONDS, type Tactic } from "../src/game/squadai";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const DT = 1 / 60, EPS = 0.02;
type Cat = "umbralStage" | "umbralCore" | "monotonia" | "saltoDoble" | "letal" | "avisosStage" | "avisosCore" | "alternanciaCore" | "contenidoFase3" | "telegraphPuro" | "bossfxCues";
const cats: Cat[] = ["umbralStage", "umbralCore", "monotonia", "saltoDoble", "letal", "avisosStage", "avisosCore", "alternanciaCore", "contenidoFase3", "telegraphPuro", "bossfxCues"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

function exposeStage(s: StageBossState): StageBossState {
  if (s.kind === "carrion" || s.kind === "overcharge") return stageBossStep(s, DT, { partDamage: s.parts.map((_, i) => ({ index: i, amount: 1e9 })) }).state;
  if (s.kind === "polymorph") return stageBossStep(s, DT, { cloneDamage: 1e9 }).state;
  return s; // butcher en suelo ya es vulnerable
}
function hitStage(s: StageBossState, targetHp: number): { s: StageBossState; phases: number[] } {
  const r = stageBossStep(s, DT, { damageBody: Math.max(0, s.hp - targetHp) });
  return { s: r.state, phases: r.events.filter((e) => e.type === "phase").map((e) => (e.type === "phase" ? e.n : 0)) };
}
function openCore(s: CoreBossState): CoreBossState {
  return coreBossStep(s, DT, { moduleDamage: s.modules.map((_, i) => ({ index: i, amount: 99999 })) }).state;
}
function hitCore(s: CoreBossState, targetHp: number): { s: CoreBossState; phases: number[]; spawns: number } {
  const r = coreBossStep(s, DT, { damageCore: Math.max(0, s.hp - targetHp) });
  return { s: r.state, phases: r.events.filter((e) => e.type === "phase").map((e) => (e.type === "phase" ? e.n : 0)), spawns: r.events.filter((e) => e.type === "modulesSpawn").length };
}
function runStage(s: StageBossState, secs: number, input?: (st: StageBossState) => StageBossInput) {
  const evs: { at: number; ev: ReturnType<typeof stageBossStep>["events"][number] }[] = [];
  for (let i = 0, n = Math.round(secs / DT); i < n; i++) { const r = stageBossStep(s, DT, input?.(s) ?? {}); s = r.state; for (const ev of r.events) evs.push({ at: s.t, ev }); }
  return { s, evs };
}
function runCore(s: CoreBossState, secs: number, input?: (st: CoreBossState) => CoreBossInput) {
  const evs: { at: number; ev: ReturnType<typeof coreBossStep>["events"][number] }[] = [];
  for (let i = 0, n = Math.round(secs / DT); i < n; i++) { const r = coreBossStep(s, DT, input?.(s) ?? {}); s = r.state; for (const ev of r.events) evs.push({ at: s.t, ev }); }
  return { s, evs };
}

for (let seed = FROM; seed < FROM + N; seed++) {
  // ---- Umbrales exactos y contenido de fase (stageboss, maxHp 10000) ----
  for (const kind of STAGE_BOSS_KINDS) {
    const tag = `s${seed} ${kind}`;
    let s = hitStage(exposeStage(newStageBoss(kind, seed, 10000)), 6601).s;
    mark("umbralStage", `${tag} hp=6601 phase=${s.phase}`, s.phase !== 1);
    const r2 = hitStage(s, 6600); s = r2.s;
    mark("umbralStage", `${tag} hp=6600 phase=${s.phase} ev=${r2.phases}`, s.phase !== 2 || JSON.stringify(r2.phases) !== "[2]");
    if (kind === "carrion" || kind === "overcharge") {
      const base = kind === "carrion" ? STAGE.carrion.noduleHp : STAGE.overcharge.condenserHp;
      mark("contenidoFase3", `${tag} partesF2=${s.parts.filter((p) => p.alive).length}x${s.parts[0]?.hp}`, !(s.parts.length === 3 && s.parts.every((p) => p.alive && p.hp === Math.round(base * 0.7))));
    }
    if (kind === "polymorph") mark("contenidoFase3", `${tag} formaF2=${s.form}`, s.form !== 1);
    s = hitStage(exposeStage(s), 3301).s; // (al cambiar de fase las partes/clon vuelven: hay que re-exponer, como en partida)
    mark("umbralStage", `${tag} hp=3301 phase=${s.phase}`, s.phase !== 2);
    const r3 = hitStage(s, 3300); s = r3.s;
    mark("umbralStage", `${tag} hp=3300 phase=${s.phase} ev=${r3.phases}`, s.phase !== 3 || JSON.stringify(r3.phases) !== "[3]");
    if (kind === "carrion" || kind === "overcharge") {
      const base = kind === "carrion" ? STAGE.carrion.noduleHp : STAGE.overcharge.condenserHp;
      mark("contenidoFase3", `${tag} partesF3=${s.parts.filter((p) => p.alive).length}x${s.parts[0]?.hp}`, !(s.parts.length === 3 && s.parts.every((p) => p.alive && p.hp === Math.round(base * 0.5))));
    }
    if (kind === "polymorph") mark("contenidoFase3", `${tag} formaF3=${s.form}`, s.form !== 2);
    // Monotonía: ni retrocede al "curar" el estado ni repite eventos en bajada gradual
    const healed = stageBossStep({ ...s, hp: s.maxHp }, DT, {}).state;
    mark("monotonia", `${tag} subida phase=${healed.phase}`, healed.phase !== 3);
    let g = exposeStage(newStageBoss(kind, seed + 7, 10000)); const seq: number[] = []; let prev = 1, ok = true;
    for (let pct = 99; pct >= 1; pct--) { const r = hitStage(exposeStage(g), pct * 100); g = r.s; if (g.phase < prev) ok = false; prev = g.phase; seq.push(...r.phases); }
    mark("monotonia", `${tag} gradual ev=${seq.join(",")} fase=${g.phase}`, !ok || JSON.stringify(seq) !== "[2,3]" || g.phase !== 3);
    // Salto doble en un golpe y golpe letal directo
    const jump = hitStage(exposeStage(newStageBoss(kind, seed + 13, 10000)), 2000);
    mark("saltoDoble", `${tag} 100%->20% phase=${jump.s.phase} ev=${jump.phases}`, jump.s.phase !== 3 || JSON.stringify(jump.phases) !== "[2,3]");
    const lethal = hitStage(exposeStage(newStageBoss(kind, seed + 17, 10000)), 0);
    mark("letal", `${tag} letal phase=${lethal.s.phase} ev=${lethal.phases} dead=${lethal.s.dead}`, !(lethal.s.dead && lethal.s.phase === 3 && JSON.stringify(lethal.phases) === "[2,3]"));
  }
  // ---- Umbrales exactos y contenido (core, maxHp 10000) ----
  {
    const tag = `s${seed} core`;
    let s = hitCore(openCore(newCoreBoss(seed, 10000)), 6601).s;
    mark("umbralCore", `${tag} hp=6601 phase=${s.phase}`, s.phase !== 1);
    const r2 = hitCore(s, 6600); s = r2.s;
    mark("umbralCore", `${tag} hp=6600 phase=${s.phase} ev=${r2.phases}`, s.phase !== 2 || JSON.stringify(r2.phases) !== "[2]");
    s = hitCore(s, 3301).s;
    mark("umbralCore", `${tag} hp=3301 phase=${s.phase}`, s.phase !== 2);
    const r3 = hitCore(s, 3300); s = r3.s;
    mark("umbralCore", `${tag} hp=3300 phase=${s.phase} ev=${r3.phases} spawn=${r3.spawns}`, s.phase !== 3 || JSON.stringify(r3.phases) !== "[3]" || r3.spawns !== 1);
    mark("contenidoFase3", `${tag} módulosF3=${s.modules.filter((m) => m.alive).length}x${s.modules[0]?.hp}`, !(s.modules.filter((m) => m.alive).length === CORE.phase3Modules && s.modules.every((m) => m.hp === CORE.phase3ModuleHp)));
    const healed = coreBossStep({ ...s, hp: s.maxHp }, DT, {}).state;
    mark("monotonia", `${tag} subida phase=${healed.phase}`, healed.phase !== 3);
    let g = openCore(newCoreBoss(seed + 7, 10000)); const seq: number[] = []; let prev = 1, ok = true;
    for (let pct = 99; pct >= 1; pct--) { const r = hitCore(g, pct * 100); g = r.s; if (g.phase < prev) ok = false; prev = g.phase; seq.push(...r.phases); }
    mark("monotonia", `${tag} gradual ev=${seq.join(",")} fase=${g.phase}`, !ok || JSON.stringify(seq) !== "[2,3]" || g.phase !== 3);
    const jump = hitCore(openCore(newCoreBoss(seed + 13, 10000)), 2000);
    mark("saltoDoble", `${tag} 100%->20% phase=${jump.s.phase} ev=${jump.phases}`, jump.s.phase !== 3 || JSON.stringify(jump.phases) !== "[2,3]");
    const lethal = hitCore(openCore(newCoreBoss(seed + 17, 10000)), 0);
    mark("letal", `${tag} letal phase=${lethal.s.phase} ev=${lethal.phases} dead=${lethal.s.dead}`, !(lethal.s.dead && lethal.s.phase === 3 && JSON.stringify(lethal.phases) === "[2,3]"));
  }
  // ---- Avisos mínimo sin daño cancelador (un jefe rotado por semilla + láser de fase 1) ----
  {
    const kind = STAGE_BOSS_KINDS[seed % 4];
    const r = runStage(newStageBoss(kind, seed, 10000), 15, () => ({ player: { x: 3, z: 1 } }));
    const warns = r.evs.filter((e) => e.ev.type === "attack" && e.ev.stage === "warn");
    const fires = r.evs.filter((e) => e.ev.type === "attack" && e.ev.stage === "fire");
    let badGap = 0;
    for (let i = 0; i < Math.min(warns.length, fires.length); i++) if (fires[i].at - warns[i].at < STAGE.warn - EPS) badGap++;
    mark("avisosStage", `s${seed} ${kind} warns=${warns.length} fires=${fires.length} huecosMal=${badGap}`, badGap > 0 || fires.length > warns.length || warns.length < 2);
    const c = runCore(newCoreBoss(seed, 10000), 20);
    const lw = c.evs.filter((e) => e.ev.type === "laserWarn"), lf = c.evs.filter((e) => e.ev.type === "laserFire");
    let badCore = 0;
    for (let i = 0; i < Math.min(lw.length, lf.length); i++) if (lf[i].at - lw[i].at < CORE.warn - EPS) badCore++;
    mark("avisosCore", `s${seed} láser warns=${lw.length} fires=${lf.length} huecosMal=${badCore}`, badCore > 0 || lf.length > lw.length || lw.length < 2);
  }
  // ---- Fase 2/3 del núcleo en subconjunto: onda avisada, invocación y alternancia ----
  if (seed % 10 === 0) {
    const opened = openCore(newCoreBoss(seed, 10000));
    let hitOnce = false;
    const b = runCore(opened, 46, () => (!hitOnce ? (hitOnce = true, { damageCore: 4000 }) : {}));
    const ww = b.evs.filter((e) => e.ev.type === "waveWarn"), wf = b.evs.filter((e) => e.ev.type === "waveFire");
    let badW = 0;
    for (let i = 0; i < Math.min(ww.length, wf.length); i++) if (wf[i].at - ww[i].at < CORE.warn - EPS) badW++;
    const summons = b.evs.filter((e) => e.ev.type === "summon");
    mark("avisosCore", `s${seed} onda warns=${ww.length} fires=${wf.length} huecosMal=${badW}`, badW > 0 || wf.length > ww.length || ww.length < 2);
    mark("contenidoFase3", `s${seed} invocaciones=${summons.length} n=${summons[0]?.ev.type === "summon" ? summons[0].ev.n : "-"}`, summons.length < 1 || summons.some((e) => e.ev.type !== "summon" || e.ev.n !== CORE.summonCount));
    let hit3 = false;
    const c3 = runCore(openCore(newCoreBoss(seed + 3, 10000)), 60, () => (!hit3 ? (hit3 = true, { damageCore: 8000 }) : {}));
    const seq = c3.evs.filter((e) => e.ev.type === "laserFire" || e.ev.type === "waveFire");
    let altBad = seq.length < 4;
    for (let i = 1; i < seq.length; i++) if (seq[i].ev.type === seq[i - 1].ev.type) altBad = true;
    if (seq.length && (seq[0].ev.type !== "laserFire" || (seq[0].ev.type === "laserFire" && seq[0].ev.beams !== 2))) altBad = true;
    mark("alternanciaCore", `s${seed} seq=${seq.map((e) => e.ev.type === "laserFire" ? `L${e.ev.beams}` : "W").join(",")}`, altBad);
  }
}
// ---- roleTelegraph puro y cues de bossfx (parseo citado: no exportados) ----
{
  const EXPECTED: Record<Tactic, [string, string]> = {
    press: ["lean_blade", "charge"], shield: ["brace_front", "order_advance"], snipe: ["kneel_scope", "spot"],
    heal: ["reach_emitter", "healing"], support: ["shoulder_gun", "suppress"], flank: ["crouch_run", "order_flank"], cover: ["low_brace", "order_advance"],
  };
  for (const t of Object.keys(EXPECTED) as Tactic[]) {
    const tg = roleTelegraph(t);
    mark("telegraphPuro", `${t}: wind=${tg.wind} pose=${tg.pose} cue=${tg.cue}`, !(tg.wind === TELEGRAPH_SECONDS && tg.pose === EXPECTED[t][0] && tg.cue === EXPECTED[t][1]));
  }
  const src = readFileSync("src/game/bossfx.ts", "utf8");
  const base = src.match(/const BASE[^=]+= \{([^}]+)\}/)?.[1] ?? "";
  const cueBlock = src.match(/const CUE[^=]+= \{([\s\S]+?)\n\};/)?.[1] ?? "";
  const cueRows = [...cueBlock.matchAll(/(\w+): \{([^}]+)\}/g)];
  const cueBad = cueRows.length !== 7 || cueRows.some((r) => !/dur: [\d.]+/.test(r[2]) || !/gain: [\d.]+/.test(r[2]));
  mark("bossfxCues", `BASE=[${base.trim().slice(0, 60)}] cues=${cueRows.map((r) => r[1]).join(",")}`, !(cueBad === false && ["carrion", "butcher", "overcharge", "polymorph"].every((k) => base.includes(`${k}:`))));
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
