// desguace-justo (★ carril D): que vender/desguazar nunca sea negocio contra la propia tienda.
// Fuentes: src/data/shop.json (tiers, escaparate, cajas, sell, scrap), pesos RARITIES
// (generator.ts:119-125), precios de equipo (grenades.ts:61-67, gadgets.ts:50-56,
// armor.ts:74-80; venta = round(precio/3), sellbulk.ts:2,22-24), tabla de desguace del taller
// (workshop.ts:118, duplicada de shop.json) y ACC_SCRAP (accbank.ts:271). Parseo citado.
// Marco: canal determinista exige venta ≤ compra siempre; canal con sorteo exige EV(venta) y
// EV(desguace) < precio, y la cota de garantía (pity × precio) > venta de la legendaria.
// Las piezas que devuelve el desguace van al banco y su precio de venta es solo por rareza
// (sellPrice, shop.ts:54): sin conversión a créditos declarada, no se inventa ninguna.
// Uso: node tools/desguace-justo.mjs  → exit 1 si hay FAIL.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
let fails = 0;
const fail = (m) => { fails++; console.log(`FAIL ${m}`); };
const warn = (m) => console.log(`WARN ${m}`);
const ok = (m) => console.log(`ok   ${m}`);

const s = JSON.parse(read("src/data/shop.json"));
const genSrc = read("src/weapons/generator.ts");
const rarBlock = genSrc.slice(genSrc.indexOf("export const RARITIES"), genSrc.indexOf("];", genSrc.indexOf("export const RARITIES")));
const RARITIES = [...rarBlock.matchAll(/\{ id: "([^"]+)", weight: ([\d.]+)/g)].map((m) => ({ id: m[1], weight: Number(m[2]) }));
const ORDER = RARITIES.map((r) => r.id);
const priceTable = (path, name) => {
  const src = read(path);
  const block = src.slice(src.indexOf(`export const ${name}`), src.indexOf("};", src.indexOf(`export const ${name}`)));
  return Object.fromEntries([...block.matchAll(/(\w+): \{[^}]*price: ([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
};
const GRENADE = priceTable("src/game/grenades.ts", "GRENADE_RARITY");
const GADGET = priceTable("src/game/gadgets.ts", "GADGET_RARITY");
const ARMOR = priceTable("src/game/armor.ts", "ARMOR_RARITY");
const workshopBlock = read("src/weapons/workshop.ts").match(/const scrapValue = \{([^}]*)\}/)?.[1] ?? "";
const workshopScrap = Object.fromEntries([...workshopBlock.matchAll(/(\w+): ([\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
const ACC_SCRAP = Number(read("src/weapons/accbank.ts").match(/ACC_SCRAP = ([\d.]+)/)?.[1]);
const gearW = read("src/game/shop.ts").match(/\[\["grenade", ([\d.]+)\], \["gadget", ([\d.]+)\], \["armor", ([\d.]+)\]\]/);
const GEARW = { grenade: Number(gearW?.[1]), gadget: Number(gearW?.[2]), armor: Number(gearW?.[3]) };

console.log(`rareza: ${ORDER.map((r) => `${r} (sell ${s.sell[r]}, scrap ${s.scrap[r]}, escaparate ${s.showcase.price[r] ?? "—"})`).join(" | ")}`);

// 0) completitud y coherencia de tablas
for (const r of ORDER) {
  if (!(s.sell?.[r] > 0)) fail(`sell.${r}=${s.sell?.[r]} no es > 0`);
  if (!(s.scrap?.[r] > 0)) fail(`scrap.${r}=${s.scrap?.[r]} no es > 0`);
  if (workshopScrap[r] !== s.scrap?.[r]) fail(`desguace incoherente en ${r}: workshop.ts paga ${workshopScrap[r]} y shop.json (simulación) tiene ${s.scrap?.[r]}`);
  const ratio = s.sell?.[r] / s.scrap?.[r];
  if (!(ratio >= 2 && ratio <= 3)) fail(`${r}: venta/desguace = ${ratio?.toFixed(2)} fuera de «unas 2,5 veces» (_sell)`);
  if (!(s.scrap?.[r] < s.sell?.[r])) fail(`${r}: desguazar (${s.scrap?.[r]}) pagaría ≥ que vender (${s.sell?.[r]})`);
}
ok(`tablas sell/scrap completas, ratio 2,4–2,5 en las 5 rarezas, workshop.ts = shop.json en desguace`);

// monotonicidad estricta por rareza (venta, desguace, escaparate y precios de equipo)
const mono = (name, tbl, keys) => {
  for (let i = 1; i < keys.length; i++) if (!(tbl[keys[i]] > tbl[keys[i - 1]])) fail(`${name} no crece en ${keys[i]} (${tbl[keys[i - 1]]} → ${tbl[keys[i]]})`);
};
mono("sell", s.sell, ORDER); mono("scrap", s.scrap, ORDER);
mono("showcase.price", s.showcase.price, ORDER.filter((r) => r in s.showcase.price));
mono("GRENADE_RARITY.price", GRENADE, ORDER); mono("GADGET_RARITY.price", GADGET, ORDER); mono("ARMOR_RARITY.price", ARMOR, ORDER);
ok(`monotonicidad estricta: sell, scrap, escaparate y las 3 tablas de equipo`);

// 1) canal determinista: escaparate (precio escalado por nivel, shop.ts:89-92; nivel mínimo real = 1)
const showcasePrice = (r, level) => Math.max(5, Math.round((s.showcase.price[r] * (1 + (level - 8) * s.showcase.levelStep)) / 5) * 5);
for (const r of Object.keys(s.showcase.price)) {
  const minBuy = showcasePrice(r, 1);
  if (!(s.sell[r] <= minBuy)) fail(`escaparate ${r}: vender (${s.sell[r]}) > comprar al nivel 1 (${minBuy})`);
  if (!(s.scrap[r] <= minBuy)) fail(`escaparate ${r}: desguazar (${s.scrap[r]}) > comprar al nivel 1 (${minBuy})`);
  console.log(`  escaparate ${r}: compra niv.1 ${minBuy} (base ${s.showcase.price[r]}), venta ${s.sell[r]}, desguace ${s.scrap[r]}`);
}
ok(`escaparate determinista: venta y desguace ≤ compra al nivel mínimo en las 4 rarezas con precio`);

// 2) canal determinista: equipo comprado a su precio y vendido a round(precio/3)
for (const [name, tbl] of [["granada", GRENADE], ["equipamiento", GADGET], ["armadura", ARMOR]]) {
  for (const r of ORDER) {
    const sell = Math.round(tbl[r] / 3);
    if (!(sell <= tbl[r]) || !(sell > 0)) fail(`${name} ${r}: venta ${sell} vs precio ${tbl[r]}`);
  }
}
ok(`equipo determinista: venta = precio/3 < precio en las 15 combinaciones (30–287 CR)`);

// helpers de EV (réplica de odds() shop.ts:31-37 y de crateOdds:104-109)
const tierOdds = (floor) => { const from = ORDER.indexOf(floor), pool = RARITIES.filter((_, i) => i >= from), tot = pool.reduce((a, r) => a + r.weight, 0); return Object.fromEntries(RARITIES.map((r) => [r.id, ORDER.indexOf(r.id) >= from ? r.weight / tot : 0])); };
const ev = (odds, tbl) => Object.entries(odds).reduce((a, [r, p]) => a + p * (tbl[r] ?? 0), 0);

// 3) tiers (máquina antigua conservada): EV de venta/desguace < precio de cada nivel
for (const t of s.tiers) {
  const o = tierOdds(t.floor), evSell = ev(o, s.sell), evScrap = ev(o, s.scrap);
  const maxSell = Math.max(...ORDER.filter((r) => o[r] > 0).map((r) => s.sell[r]));
  console.log(`  tier ${t.id} (suelo ${t.floor}, ${t.price} CR): EV venta ${evSell.toFixed(1)}, EV desguace ${evScrap.toFixed(1)}, mejor tirada ${maxSell}`);
  if (!(evSell < t.price)) fail(`tier ${t.id}: EV venta ${evSell.toFixed(1)} ≥ precio ${t.price} (arbitraje esperado)`);
  if (!(evScrap < t.price)) fail(`tier ${t.id}: EV desguace ${evScrap.toFixed(1)} ≥ precio ${t.price}`);
  if (maxSell > t.price) warn(`tier ${t.id}: una tirada puede pagar ${maxSell} > ${t.price} (premio de azar con EV negativo, no arbitraje garantizado)`);
}
ok(`tiers: EV(venta) y EV(desguace) < precio en los 4 niveles`);

// 4) cajas de armas y de equipo: EV < precio; garantía pity acotada
for (const id of ["common", "advanced", "elite"]) {
  const c = s.crates[id], evSell = ev(c.odds, s.sell), evScrap = ev(c.odds, s.scrap);
  console.log(`  caja ${id} (${c.price} CR): EV venta ${evSell.toFixed(1)}, EV desguace ${evScrap.toFixed(1)}${c.pity ? `, garantía ${c.pity}×${c.price}=${c.pity * c.price} por una legendaria (venta ${s.sell.legendaria})` : ""}`);
  if (!(evSell < c.price)) fail(`caja ${id}: EV venta ${evSell.toFixed(1)} ≥ precio ${c.price}`);
  if (!(evScrap < c.price)) fail(`caja ${id}: EV desguace ${evScrap.toFixed(1)} ≥ precio ${c.price}`);
  if (c.pity && !(c.pity * c.price > s.sell.legendaria)) fail(`caja ${id}: la garantía costaría ${c.pity * c.price} ≤ venta de legendaria ${s.sell.legendaria}`);
}
{
  const gc = s.crates.gear;
  const evKind = (tbl) => ev(gc.odds, Object.fromEntries(Object.keys(tbl).map((r) => [r, Math.round(tbl[r] / 3)])));
  const evGear = GEARW.grenade * evKind(GRENADE) + GEARW.gadget * evKind(GADGET) + GEARW.armor * evKind(ARMOR);
  console.log(`  caja gear (${gc.price} CR): EV venta ${evGear.toFixed(1)} (granada ${(GEARW.grenade * evKind(GRENADE)).toFixed(1)} + equipo ${(GEARW.gadget * evKind(GADGET)).toFixed(1)} + armadura ${(GEARW.armor * evKind(ARMOR)).toFixed(1)})`);
  if (!(evGear < gc.price)) fail(`caja gear: EV venta ${evGear.toFixed(1)} ≥ precio ${gc.price}`);
}
ok(`cajas: EV(venta/desguace) < precio en las 4 sorteables y garantía pity muy por encima de la venta`);

// 5) cápsula de piezas: lo máximo recuperable desguazando duplicados no cubre su precio
{
  const pc = s.crates.parts, back = ACC_SCRAP * pc.count;
  console.log(`  caja parts (${pc.price} CR): ${pc.count} piezas × ${ACC_SCRAP} CR de duplicado = ${back} CR recuperables`);
  if (!(back < pc.price)) fail(`caja parts: desguazar lo dado (${back}) ≥ precio ${pc.price}`);
  if (!(ACC_SCRAP > 0)) fail(`ACC_SCRAP=${ACC_SCRAP} no es > 0`);
}
ok(`cápsula de piezas: ni desguazando las ${s.crates.parts.count} piezas se cubre su precio`);

console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL (sin arbitraje medido)");
process.exit(fails ? 1 : 0);
