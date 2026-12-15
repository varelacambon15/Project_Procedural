// Hojas resumen por pareja del HUD: variante v1 arriba, v2 abajo, cada fila reducida a 1280 px de
// ancho. Lee los fotogramas de docs/capturas/hud/completos y escribe resumen-*.png junto a ellos.
// Uso: node tools/capture/hojas-hud.mjs [dirCapturas]
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const DIR = process.argv[2] ?? "docs/capturas/hud/completos";
const PAIRAS = [["vida-100", "hp-v1-100", "hp-v2-100"], ["vida-40", "hp-v1-40", "hp-v2-40"], ["super-0", "sp-v1-0", "sp-v2-0"], ["super-50", "sp-v1-50", "sp-v2-50"], ["super-100", "sp-v1-100", "sp-v2-100"]];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const out = [];
for (const [name, top, bot] of PAIRAS) {
  const a = readFileSync(`${DIR}/${top}.png`).toString("base64");
  const c = readFileSync(`${DIR}/${bot}.png`).toString("base64");
  const png = await p.evaluate(async ([t, btm]) => {
    const load = async (d) => { const img = new Image(); img.src = "data:image/png;base64," + d; await img.decode(); return img; };
    const i1 = await load(t), i2 = await load(btm);
    const W = 1280, rowH = Math.round(i1.height * (W / i1.width));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = rowH * 2 + 4;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#0d0e0f"; ctx.fillRect(0, 0, cv.width, cv.height); /* costura visible entre v1 y v2 */
    ctx.drawImage(i1, 0, 0, W, rowH); ctx.drawImage(i2, 0, rowH + 4, W, rowH);
    return cv.toDataURL("image/png").slice("data:image/png;base64,".length);
  }, [a, c]);
  const f = `${DIR}/resumen-${name}.png`;
  writeFileSync(f, Buffer.from(png, "base64"));
  out.push(f);
}
await b.close();
console.log(JSON.stringify(out));
