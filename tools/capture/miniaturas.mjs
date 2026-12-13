// Capturas de la tienda del hall para revisar las miniaturas de armas (encargo: salen casi negras).
// Uso: node tools/capture/miniaturas.mjs <antes|despues> [ancho] [alto]
// Requisitos: servidor de desarrollo en http://localhost:5246/ y Playwright de la caché de npx.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js")("playwright");
const TAG = process.argv[2] ?? "antes";
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720);
const OUT = "docs/capturas/miniaturas";
await mkdir(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.goto("http://localhost:5246/");
await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(() => { const g = window.__game; g.newGame(); g.start.close(); g.openChest(); });
// espera a que las miniaturas del escaparate carguen (img.src asignado)
await p.waitForFunction(() => {
  const imgs = [...document.querySelectorAll("#shop img[data-thumb]")];
  return imgs.length > 0 && imgs.every((i) => i.src.startsWith("data:"));
}, null, { timeout: 60000 }).catch(() => undefined);
await p.waitForTimeout(1200);
await p.locator("#shop").screenshot({ path: `${OUT}/tienda_${TAG}_${W}.png` });
await p.screenshot({ path: `${OUT}/pantalla_${TAG}_${W}.png` });
const meta = await p.evaluate(() => {
  const g = window.__game;
  const imgs = [...document.querySelectorAll("#shop img[data-thumb]")];
  return imgs.map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, ok: i.src.startsWith("data:"), len: i.src.length }));
});
console.log(JSON.stringify({ tag: TAG, size: [W, H], thumbs: meta, errs: errs.slice(0, 6) }));
await b.close();