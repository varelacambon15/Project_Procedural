// progreso-formulas (carril D): la forma de la curva XP declarada es la que cumplen las funciones.
// Uso: npx vite-node tools/progreso-formulas.ts [muestras=2000] [semilla=1]  (exit 1 si hay violaciones)
// Node directo no importa progress.ts (su import de progress.json sin atributo da
// ERR_IMPORT_ATTRIBUTE_MISSING, probado; es el estilo Vite de todo src/): vite-node, ya
// instalado con vitest, importa las funciones reales sin tocar el import.
// Heredado sin recontar: dificultad (E1) contrastó levelDamage/enemyHealthMult/
// enemyDamageMult/playerHealthMult/enemyLevel (progress.ts:38-43,57-60) en TTK/TTD/CR-min.
import { MAX_LEVEL, MAX_SUPER_TOKENS, PROGRESS, addXp, enemyLevel, killXp, migrateProgress, newProgress, rollWeaponLevel, tokensAtLevel, waveXp, xpToNext, type ProgressState } from "../src/game/progress.ts";

const N = Number(process.argv[2] ?? 2000), SEED = Number(process.argv[3] ?? 1);
function mulberry32(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
let fails = 0;
const bad = (m: string) => { fails++; console.log(`VIOLACION ${m}`); };

// --- Forma: xpToNext (progress.ts:23; progress.json xp base100 mult40 exp1.35, _doc L->L+1) ---
if (MAX_LEVEL !== 100) bad(`MAX_LEVEL=${MAX_LEVEL} (declarado 100 en progress.ts:1,6 y progress.json)`);
let minDiff = Infinity, prev = xpToNext(1), monoDiff = true, prevDiff = -Infinity;
if (!(prev > 0) || !Number.isInteger(prev)) bad(`xpToNext(1)=${prev} no entero positivo`);
for (let l = 2; l <= MAX_LEVEL; l++) {
  const cur = xpToNext(l);
  if (!(cur > prev)) bad(`xpToNext no estrictamente creciente: xpToNext(${l - 1})=${prev} -> xpToNext(${l})=${cur}`);
  if (!Number.isInteger(cur) || !(cur > 0)) bad(`xpToNext(${l})=${cur} no entero positivo`);
  const d = cur - prev;
  if (d < minDiff) minDiff = d;
  if (d < prevDiff) monoDiff = false;
  prevDiff = d; prev = cur;
}
if (!monoDiff) bad("los saltos entre niveles no crecen (exp 1.35 en progress.json debería hacerlos no decrecientes)");

// --- Ida y vuelta: acumulado exacto y justo por debajo de cada umbral (progress.ts:26-35) ---
const reach: number[] = [0, 0]; // reach[L] = XP acumulado desde nivel 1 para llegar a L
for (let l = 1; l < MAX_LEVEL; l++) reach[l + 1] = reach[l] + xpToNext(l);
for (let L = 1; L <= MAX_LEVEL; L++) {
  const p = newProgress();
  const up = addXp(p, reach[L]);
  if (p.level !== L || p.xp !== 0 || up !== L - 1) bad(`ida exacta L=${L}: addXp(${reach[L]}) -> nivel ${p.level} xp ${p.xp} up ${up}`);
  if (p.superTokens !== tokensAtLevel(L)) bad(`ida exacta L=${L}: fichas ${p.superTokens} != tokensAtLevel(${L})=${tokensAtLevel(L)}`);
  if (L >= 2) {
    const q = newProgress();
    addXp(q, reach[L] - 1);
    if (q.level !== L - 1 || q.xp !== xpToNext(L - 1) - 1) bad(`justo bajo umbral L=${L}: addXp(${reach[L] - 1}) -> nivel ${q.level} xp ${q.xp} (esperado ${L - 1}/${xpToNext(L - 1) - 1})`);
  }
}

// --- Muestras sembradas: totales frescos y estados parciales válidos contra oráculo acumulado ---
function oracle(total: number): { level: number; xp: number } {
  if (total >= reach[MAX_LEVEL]) return { level: MAX_LEVEL, xp: 0 };
  let lo = 1, hi = MAX_LEVEL;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (reach[mid] <= total) lo = mid; else hi = mid - 1; }
  return { level: lo, xp: total - reach[lo] };
}
for (let i = 0; i < N; i++) {
  let p: ProgressState, total: number, startLevel = 1;
  if (i % 2 === 0) { total = Math.floor(rnd() * reach[MAX_LEVEL] * 1.25); p = newProgress(); }
  else {
    startLevel = 1 + Math.floor(rnd() * (MAX_LEVEL - 1));
    const r = Math.floor(rnd() * xpToNext(startLevel)), gain = Math.floor(rnd() * 2 * xpToNext(startLevel));
    p = { level: startLevel, xp: r, skills: {}, superTokens: 0 };
    total = reach[startLevel] + r + gain;
    addXp(p, gain);
    const exp0 = oracle(total);
    if (p.level !== exp0.level || p.xp !== exp0.xp || p.superTokens !== tokensAtLevel(exp0.level) - tokensAtLevel(startLevel)) bad(`muestra ${i} parcial L0=${startLevel}: total ${total} -> ${p.level}/${p.xp}/tok${p.superTokens} (esperado ${exp0.level}/${exp0.xp}/${tokensAtLevel(exp0.level) - tokensAtLevel(startLevel)})`);
    continue;
  }
  const up = addXp(p, total);
  const exp = oracle(total);
  if (p.level !== exp.level || p.xp !== exp.xp || up !== exp.level - 1 || p.superTokens !== tokensAtLevel(exp.level)) bad(`muestra ${i} fresca: total ${total} -> ${p.level}/${p.xp}/up${up}/tok${p.superTokens} (esperado ${exp.level}/${exp.xp})`);
  if (p.level > MAX_LEVEL || p.level < 1 || p.xp < 0 || p.superTokens > MAX_SUPER_TOKENS) bad(`muestra ${i}: fuera de topes nivel ${p.level} xp ${p.xp} tok ${p.superTokens}`);
}

// --- Topes declarados: nivel máximo, XP no positiva no mueve, fichas, caps de arma/enemigo ---
{
  const p = newProgress();
  if (addXp(p, 1e12) !== MAX_LEVEL - 1 || p.level !== MAX_LEVEL || p.xp !== 0 || p.superTokens !== MAX_SUPER_TOKENS) bad(`XP enorme no topa en ${MAX_LEVEL}: ${JSON.stringify(p)}`);
  const snap = JSON.stringify(p);
  if (addXp(p, 500) !== 0 || JSON.stringify(p) !== snap) bad("addXp en el nivel máximo movió el estado (progress.ts:27)");
  const q = newProgress(); addXp(q, 250);
  const snapQ = JSON.stringify(q);
  for (const n of [0, -1, -1e9]) if (addXp(q, n) !== 0 || JSON.stringify(q) !== snapQ) bad(`addXp(${n}) movió el estado (progress.ts:27)`);
}
for (let l = 0; l <= 200; l++) {
  const t = tokensAtLevel(l);
  if (t < 0 || t > MAX_SUPER_TOKENS) bad(`tokensAtLevel(${l})=${t} fuera de 0..${MAX_SUPER_TOKENS}`);
  if (l > 0 && t < tokensAtLevel(l - 1)) bad(`tokensAtLevel decrece en ${l}`);
}
if (tokensAtLevel(1) !== 0 || tokensAtLevel(4) !== 0 || tokensAtLevel(5) !== 1 || tokensAtLevel(99) !== 19 || tokensAtLevel(100) !== 20 || tokensAtLevel(101) !== 20) bad("hitos de ficha incorrectos (progress.ts:15-19: 1 en el 5 … 20 en el 100)");
for (const pl of [1, 7, 20, 99, 100]) for (let k = 0; k < 200; k++) {
  const w = rollWeaponLevel(pl, k / 200);
  if (w < 1 || w > MAX_LEVEL || !Number.isInteger(w)) bad(`rollWeaponLevel(${pl},${k / 200})=${w} fuera de 1..${MAX_LEVEL} (progress.ts:46-49)`);
}
for (const kind of [...Object.keys(PROGRESS.enemy.offset), "desconocida"]) for (const wave of [0, 4, 5, 137, 1000]) {
  const e = enemyLevel(100, kind, wave);
  if (e < 1 || e > MAX_LEVEL + 5) bad(`enemyLevel(100,${kind},${wave})=${e} fuera de 1..${MAX_LEVEL + 5} (progress.ts:57-60)`);
}
{
  const mig = migrateProgress({ level: 250, xp: -5, skills: {} }, []);
  if (mig.level !== MAX_LEVEL || mig.xp !== 0) bad(`migrateProgress topes: ${JSON.stringify(mig)} (progress.ts:110-111)`);
  const mig1 = migrateProgress({ level: 0, xp: 10, skills: {} }, []);
  if (mig1.level !== 1 || mig1.xp !== 10) bad(`migrateProgress mínimo: ${JSON.stringify(mig1)}`);
}
// Ganancias no decrecientes con el nivel (progress.json kill.perLevel>0, wave; redondeo admite empates)
for (const kind of Object.keys(PROGRESS.kill).filter((k) => k !== "perLevel")) for (let l = 1; l < MAX_LEVEL; l++) if (killXp(kind, l + 1) < killXp(kind, l)) bad(`killXp(${kind}) decrece en nivel ${l}`);
for (let n = 1; n < 50; n++) if (waveXp(n + 1, 10) < waveXp(n, 10)) bad(`waveXp decrece en oleada ${n}`);

console.log(`MAX_LEVEL=${MAX_LEVEL} xpToNext(1)=${xpToNext(1)} xpToNext(99)=${xpToNext(99)} xpToNext(100)=${xpToNext(100)} acumulado100=${reach[MAX_LEVEL]} saltoMin=${minDiff} saltosMonotonos=${monoDiff}`);
console.log(`muestras=${N} semilla=${SEED} (mitad frescas con rebose x1.25, mitad parciales válidas)`);
if (fails) { console.log(`\nRESULTADO: ${fails} violaciones`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones`);
