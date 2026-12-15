// Escanea semillas y lista revólveres procedurales (para vmcap --seeds). Uso: node tools/capture/seedrev.mjs [url]
// Playwright puede estar instalado fuera del proyecto: require lo resuelve con NODE_PATH (igual que adscheck.mjs).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const URL = process.argv[2] ?? "http://localhost:5199/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
await p.goto(URL);
await p.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await p.waitForTimeout(2000);
const out = await p.evaluate(() => {
  const g = window.__game;
  const found = {};
  for (let s = 1; s < 4000 && Object.keys(found).length < 6; s++) {
    const w = g.gen.generate(s, "revolver");
    const from = w.parts?.[0]?.from ?? "";
    const m = /^pp-(r[a-z]+)-/.exec(from);
    if (!m) continue;
    const arch = m[1];
    if (found[arch]) continue;
    found[arch] = { seed: s, name: w.name, era: w.era, rar: w.rarity?.id, from };
  }
  return found;
});
console.log(JSON.stringify(out, null, 1));
await b.close();
