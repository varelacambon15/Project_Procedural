// Sondea por qué launcher y flamethrower no generan spec válida (sin capturar).
// Uso: node sonda_tipos.mjs <url>  — subido a tools/capture.
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/.pnpm/lock.yaml");
const { chromium } = req("playwright");
const URLA = process.argv[2] || "http://127.0.0.1:5199/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
const r = await p.evaluate(() => {
  const g = window.__game, out = {};
  for (const t of ["launcher", "flamethrower"]) {
    let ok = 0, err = "", first = null;
    for (let s = 1; s <= 6000; s++) {
      try { const w = g.gen.generate(s, t); if (w?.parts?.[0]?.from) { ok++; if (!first) first = { s, nombre: w.name, tipo: w.type, partes: w.parts.length, from: w.parts[0].from }; } }
      catch (e) { if (!err) err = String(e && e.message || e).slice(0, 160); }
    }
    out[t] = { first, ok, err };
  }
  out.tipos = g.gen.types;
  return out;
});
console.log(JSON.stringify(r, null, 1));
await b.close();
