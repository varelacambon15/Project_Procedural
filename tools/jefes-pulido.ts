// Jefes pulidos: mide SOLO invariantes declarados en código sobre (a) salas reales de generateRaid
// (semillas 1..2000): exactamente 1 sala boss (raidgen.ts:168), alcanzable por puertas desde start,
// tamaño 32..40 (:156-157), altura 9..11 (:244), estilo nunca "pit" (:255-257) y un único warden (:498);
// y (b) las máquinas puras coreboss/stageboss: umbrales de fase en (0,1) decrecientes, HP>0 incluso con
// maxHp<=0 (clamp al crear), fase monótona y HP en rango al pelear, aviso mínimo antes de cada fuego
// (CORE.warn / STAGE.warn), barrido del láser de 180° y hueco de onda que gira 90° por onda (coreboss.ts:4-5,30-32),
// y que el jefe muere si se le daña bien. Uso: npx vite-node tools/jefes-pulido.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { generateRaid, doorsOf } from "../src/game/raidgen";
import { rollRaid, raidRunOptions } from "../src/game/raidmissions";
import { CORE, newCoreBoss, coreBossStep } from "../src/game/coreboss";
import { STAGE, STAGE_BOSS_KINDS, newStageBoss, stageBossStep, stageBossInvulnerable } from "../src/game/stageboss";
import { enemyLevel, enemyHealthMult, MAX_LEVEL } from "../src/game/progress";

const args = process.argv.slice(2), nums = args.filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
interface Inv { att: number; bad: number; ej: string[] }
const inv: Record<string, Inv> = {};
const blank = (k: string) => (inv[k] ??= { att: 0, bad: 0, ej: [] });
const mark = (k: string, bad: boolean, ej: string) => { const v = blank(k); v.att++; if (bad) { v.bad++; if (v.ej.length < 4) v.ej.push(ej); } };

let mapas = 0, salasBoss = 0;
for (let s = FROM; s < FROM + N; s++) {
  const map = generateRaid(s, raidRunOptions(rollRaid(s)));
  mapas++;
  const bosses = map.rooms.filter((r) => r.kind === "boss");
  mark("unaBoss", bosses.length !== 1, `s${s} boss=${bosses.length}`);
  salasBoss += bosses.length;
  if (bosses.length === 1) {
    const boss = bosses[0];
    // BFS por puertas (doorsOf -> celda vecina en esa dirección) desde la sala start
    const byCell = new Map(map.rooms.map((r) => [`${r.cell[0]},${r.cell[1]}`, r]));
    const start = map.rooms.find((r) => r.kind === "start") ?? map.rooms[0];
    const seen = new Set<number>([start.i]), q = [start];
    while (q.length) {
      const r = q.shift()!;
      for (const sd of doorsOf(map, r)) {
        const c = sd === "n" ? [r.cell[0], r.cell[1] + 1] : sd === "s" ? [r.cell[0], r.cell[1] - 1] : sd === "e" ? [r.cell[0] + 1, r.cell[1]] : [r.cell[0] - 1, r.cell[1]];
        const nb = byCell.get(`${c[0]},${c[1]}`);
        if (nb && !seen.has(nb.i)) { seen.add(nb.i); q.push(nb); }
      }
    }
    mark("alcanzable", !seen.has(boss.i), `s${s} sala${boss.i}`);
    mark("tamBoss", boss.w < 32 || boss.w > 40 || boss.d < 32 || boss.d > 40, `s${s} ${boss.w}x${boss.d}`);
    mark("alturaBoss", boss.h < 9 || boss.h > 11, `s${s} h=${boss.h} estilo=${boss.style}`);
    mark("estiloNoPit", boss.style === "pit", `s${s} estilo=${boss.style}`);
    mark("unJefeWarden", boss.enemies.filter((e) => e === "warden").length !== 1, `s${s} enemies=${boss.enemies[0]}`);
  }
}

// --- Escalado de HP (progress.ts:38-60 vía waves.ts:210-211; fórmula de dificultad raid.ts:1688/1712) ---
for (const kind of ["warden", "core", "carrion", "butcher", "overcharge", "polymorph"]) {
  let prev = -Infinity;
  for (let pl = 1; pl <= MAX_LEVEL; pl++) {
    const v = enemyHealthMult(enemyLevel(pl, kind, 0));
    if (pl > 1) mark("hpEscaladoNivel", v < prev - 1e-12, `${kind} pl${pl}`);
    prev = v;
  }
}
for (const base of [CORE.maxHp, STAGE.carrion.hp, STAGE.butcher.hp, STAGE.overcharge.hp, STAGE.polymorph.hp]) {
  let prev = -Infinity;
  for (let d = 0; d <= 10; d++) {
    const v = Math.round(base * (1 + 0.15 * d));
    if (d > 0) mark("hpEscaladoDificultad", v < prev, `base${base} d${d}`);
    prev = v;
  }
}

// --- Máquinas puras: umbrales, clamp de HP y pelea simulada con daño correcto ---
const DTS = 0.1;
for (let s = FROM; s < FROM + N; s++) {
  mark("umbralesCore", !(CORE.phase3At > 0 && CORE.phase3At < CORE.openAt && CORE.openAt < 1), `s${s}`);
  mark("umbralesStage", !(STAGE.phase3At > 0 && STAGE.phase3At < STAGE.phase2At && STAGE.phase2At < 1), `s${s}`);
  mark("hpPositivoCore", newCoreBoss(s, 0).hp < 1 || newCoreBoss(s, -50).maxHp < 1, `s${s}`);
  // Núcleo: módulos a 120/paso, núcleo a 40/paso cuando abre
  {
    let st = newCoreBoss(s), prevPhase = 1, warnAt: number | null = null, prevWave: number | null = null, badPhase = false, badHp = false;
    for (let i = 0; i < 3000 && !st.dead; i++) {
      const r = coreBossStep(st, DTS, {
        moduleDamage: st.modules.map((m, index) => ({ index, amount: m.alive ? 120 : 0 })).filter((x) => x.amount > 0),
        damageCore: 40,
      });
      st = r.state;
      if (st.phase < prevPhase) badPhase = true;
      prevPhase = st.phase;
      if (st.hp < 0 || st.hp > st.maxHp) badHp = true;
      for (const ev of r.events) {
        if (ev.type === "laserWarn") { mark("barridoLaser", Math.abs(ev.sweep - Math.PI) > 1e-9, `s${s}`); warnAt = st.t; }
        else if (ev.type === "waveWarn") {
          if (prevWave !== null) { let diff = (ev.angle - prevWave) % (Math.PI * 2); if (diff < 0) diff += Math.PI * 2; mark("huecoOnda", Math.abs(diff - Math.PI / 2) > 1e-9, `s${s}`); }
          prevWave = ev.angle; warnAt = st.t;
        } else if (ev.type === "laserFire" || ev.type === "waveFire") {
          if (warnAt !== null) mark("avisoCore", st.t - warnAt < CORE.warn - 1e-6, `s${s} aviso=${(st.t - warnAt).toFixed(2)}`);
          warnAt = null;
        }
      }
    }
    mark("faseMonotonaCore", badPhase, `s${s}`);
    mark("hpRangoCore", badHp, `s${s}`);
    mark("muereCore", !st.dead, `s${s} hp=${st.hp}`);
  }
  for (const kind of STAGE_BOSS_KINDS) {
    mark("hpPositivoStage", newStageBoss(kind, s, 0).hp < 1 || newStageBoss(kind, s, -50).maxHp < 1, `s${s} ${kind}`);
    let st = newStageBoss(kind, s), prevPhase = 1, warnAt: number | null = null, badPhase = false, badHp = false;
    for (let i = 0; i < 6000 && !st.dead; i++) {
      const invuln = stageBossInvulnerable(st);
      const r = stageBossStep(st, DTS, {
        partDamage: st.parts.map((p, index) => ({ index, amount: p.alive ? 250 : 0 })).filter((x) => x.amount > 0),
        cloneDamage: st.clone?.alive ? 250 : 0,
        damageBody: invuln ? (kind === "butcher" && st.mode === "wall" ? 250 : 0) : 60,
        player: { x: 10, z: 0 },
      });
      st = r.state;
      if (st.phase < prevPhase) badPhase = true;
      prevPhase = st.phase;
      if (st.hp < 0 || st.hp > st.maxHp) badHp = true;
      for (const ev of r.events) {
        if (ev.type !== "attack") continue;
        if (ev.stage === "warn") warnAt = st.t;
        else if (warnAt !== null) { mark("avisoStage", st.t - warnAt < STAGE.warn - 1e-6, `s${s} ${kind} aviso=${(st.t - warnAt).toFixed(2)}`); warnAt = null; }
      }
    }
    mark("faseMonotonaStage", badPhase, `s${s} ${kind}`);
    mark("hpRangoStage", badHp, `s${s} ${kind}`);
    mark("muereStage", !st.dead, `s${s} ${kind} hp=${st.hp} fase=${st.phase}`);
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], mapas, salasBoss, invariantes: {} };
for (const [k, v] of Object.entries(inv)) (out.invariantes as Record<string, unknown>)[k] = { intentos: v.att, violaciones: v.bad, por1000: v.att ? +(v.bad * 1000 / v.att).toFixed(1) : 0, ejemplos: v.ej };
console.log(JSON.stringify(out, null, 1));
