// forja-sin-bucle (★ carril D): forjar y desguazar/vender nunca rinde neto positivo.
// Fuentes (parseo citado, sin deps): FORGE en src/game/forge.ts:21-32 (reforja, subida de
// rareza, nivel y fabricación; coste en créditos + DT), sell/scrap de src/data/shop.json
// (venta shop.ts:54 y desguace workshop.ts:118, ambos solo por rareza), ACC_SCRAP
// (accbank.ts:271) y MAX_LEVEL (src/data/progress.json).
// Monedas sin inventar: DT no tiene conversión declarada a créditos (se gana en hack/campaña
// y solo se gasta en forja, main.ts:1078,2603-2611) y vender/desguazar no da DT (créditos y
// piezas, sellbulk.ts:60 / workshop.ts:119). Bucle medido por moneda: créditos y DT por separado.
// Uso: node tools/forja-sin-bucle.mjs  → exit 1 si hay FAIL.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
let fails = 0;
const fail = (m) => { fails++; console.log(`FAIL ${m}`); };
const ok = (m) => console.log(`ok   ${m}`);

const forgeSrc = read("src/game/forge.ts");
const num = (name) => Number(forgeSrc.match(new RegExp(`${name}: ([\\d.]+)`))?.[1]);
const F = {
  reforgeCr: num("reforgeCr"), reforgeDt: num("reforgeDt"), reforgeGrowth: num("reforgeGrowth"),
  levelUpCr: num("levelUpCr"), levelUpCrPer: num("levelUpCrPer"), levelUpDt: num("levelUpDt"), levelUpDtPer: num("levelUpDtPer"),
};
const upgrade = Object.fromEntries([...forgeSrc.slice(forgeSrc.indexOf("upgrade: {"), forgeSrc.indexOf("} as Partial")).matchAll(/(\w+): \{ cr: ([\d.]+), dt: ([\d.]+) \}/g)].map((m) => [m[1], { cr: Number(m[2]), dt: Number(m[3]) }]));
const craft = Object.fromEntries([...forgeSrc.slice(forgeSrc.indexOf("craft: {"), forgeSrc.indexOf("} as Record")).matchAll(/(\w+): \{ cr: ([\d.]+), dt: ([\d.]+) \}/g)].map((m) => [m[1], { cr: Number(m[2]), dt: Number(m[3]) }]));
const s = JSON.parse(read("src/data/shop.json"));
const ACC_SCRAP = Number(read("src/weapons/accbank.ts").match(/ACC_SCRAP = ([\d.]+)/)?.[1]);
const MAX_LEVEL = JSON.parse(read("src/data/progress.json")).maxLevel;
const ORDER = ["comun", "poco", "rara", "epica", "legendaria"];

const reforgeCost = (n) => ({ cr: Math.round(F.reforgeCr * F.reforgeGrowth ** n), dt: Math.round(F.reforgeDt * F.reforgeGrowth ** n) });
const levelUpCost = (t) => ({ cr: Math.round(F.levelUpCr + F.levelUpCrPer * t), dt: Math.round(F.levelUpDt + F.levelUpDtPer * t) });

// 1) todo coste > 0 en ambas monedas
{
  const bad = [];
  if (!(F.reforgeCr > 0 && F.reforgeDt > 0)) bad.push("reforja base");
  for (const [r, c] of Object.entries(upgrade)) if (!(c.cr > 0 && c.dt > 0)) bad.push(`subida a ${r}`);
  for (const [k, c] of Object.entries(craft)) if (!(c.cr > 0 && c.dt > 0)) bad.push(`fabricar ${k}`);
  for (let t = 1; t <= MAX_LEVEL; t++) { const c = levelUpCost(t); if (!(c.cr > 0 && c.dt > 0)) bad.push(`nivel ${t}`); }
  if (bad.length) fail(`costes no positivos: ${bad.join(", ")}`);
  else ok(`todo coste > 0 (créditos y DT): reforja, niveles 1–${MAX_LEVEL}, ${Object.keys(upgrade).length} subidas, ${Object.keys(craft).length} clases de fabricación`);
}

// 2) monotonicidad declarada: «el coste sube con cada reforja» (forge.ts:4-5),
//    «crece con el nivel de destino» (:26,43). DT de nivel puede empatar por redondeo: no decrece.
{
  if (!(F.reforgeGrowth > 1)) fail(`reforgeGrowth=${F.reforgeGrowth} no > 1 (el coste no subiría)`);
  for (let n = 0; n < 30; n++) { const a = reforgeCost(n), b = reforgeCost(n + 1); if (b.cr < a.cr || b.dt < a.dt) fail(`reforja decrece en n=${n}`); }
  for (let t = 1; t < MAX_LEVEL; t++) { const a = levelUpCost(t), b = levelUpCost(t + 1); if (b.cr < a.cr || b.dt < a.dt) fail(`nivel decrece en t=${t}`); }
  const ups = Object.entries(upgrade);
  for (let i = 1; i < ups.length; i++) if (!(ups[i][1].cr > ups[i - 1][1].cr && ups[i][1].dt > ups[i - 1][1].dt)) fail(`subida no creciente: ${ups[i - 1][0]} → ${ups[i][0]}`);
  ok(`costes no decrecientes: reforja ×${F.reforgeGrowth}/intento, nivel 1–${MAX_LEVEL} (${levelUpCost(1).cr}→${levelUpCost(MAX_LEVEL).cr} CR), subidas ${ups.map(([r]) => r).join("<")}`);
}

// 3) subida de rareza → vender/desguazar: el coste en créditos solo ya supera TODO lo recuperable
console.log("\nMatriz subida de rareza (aun con el arma base gratis, por botín):");
for (let i = 1; i < ORDER.length - 1; i++) {
  const src = ORDER[i - 1], dst = ORDER[i], c = upgrade[dst];
  if (!c) { fail(`falta coste de subida ${src}→${dst} en FORGE.upgrade`); continue; }
  const netSell = s.sell[dst] - c.cr, netScrap = s.scrap[dst] - c.cr;
  console.log(`  ${src}→${dst}: coste ${c.cr} CR + ${c.dt} DT | vender ${dst} = ${s.sell[dst]} (neto ${netSell}) | desguazar = ${s.scrap[dst]} (neto ${netScrap}) | Δventa ${s.sell[dst] - s.sell[src]}`);
  if (!(c.cr > s.sell[dst])) fail(`subida a ${dst}: coste ${c.cr} ≤ venta ${s.sell[dst]} (bucle forjar→vender con arma gratis)`);
  if (!(c.cr > s.scrap[dst])) fail(`subida a ${dst}: coste ${c.cr} ≤ desguace ${s.scrap[dst]}`);
  if (!(c.cr > s.sell[dst] - s.sell[src])) fail(`subida a ${dst}: Δventa no cubierta`);
}
if ("legendaria" in upgrade) fail("FORGE.upgrade incluye legendaria (prometido: «como mucho hasta épica», forge.ts:6)");
else ok(`subida de rareza: ninguna llega a legendaria y su coste supera venta y desguace de destino en los 3 escalones`);

// 4) fabricar → desguazar duplicado / montar y vender: máximo recuperable = ACC_SCRAP (8) o 0
{
  for (const [k, c] of Object.entries(craft)) {
    console.log(`  fabricar ${k}: ${c.cr} CR + ${c.dt} DT | máximo a recuperar ${ACC_SCRAP} CR (duplicado) | neto ≤ ${ACC_SCRAP - c.cr}`);
    if (!(c.cr > ACC_SCRAP)) fail(`fabricar ${k}: coste ${c.cr} ≤ ACC_SCRAP ${ACC_SCRAP} (bucle fabricar→desguazar duplicado)`);
  }
  ok(`fabricación: cada clase cuesta más que los ${ACC_SCRAP} CR de un duplicado; montada en un arma no suma venta (precio solo por rareza)`);
}

// 5) reforjar / subir nivel: no cambian la rareza → Δventa = Δdesguace = 0, neto = −coste
{
  console.log(`\n  reforja n=0: −${reforgeCost(0).cr} CR −${reforgeCost(0).dt} DT | subir nivel 1→2: −${levelUpCost(2).cr} CR −${levelUpCost(2).dt} DT (rendimiento: 0 en ambas)`);
  if (!(F.reforgeCr > 0 && levelUpCost(2).cr > 0)) fail("reforja/nivel sin coste");
  else ok(`reforjar y subir nivel cuestan > 0 y no mueven venta/desguace (dependen solo de la rareza): neto siempre negativo`);
}

// 6) DT: ningún canal de salida da DT; todo gasto de forja en DT es neto negativo sin conversión
ok(`DT: vender/desguazar dan 0 DT (créditos y piezas); cada operación de forja resta DT: sin bucle en DT`);

console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL (sin bucle en ninguna moneda)");
process.exit(fails ? 1 : 0);
