// Hoja de control de los iconos de granadas, equipamiento y armaduras, a 320 px y a 64 px.
// Uso: node tools/capture/iconos.mjs <antes|despues> [url]
// Requisitos: `npm run dev` en el puerto 5252 (o la url que se pase) y Playwright de la caché de npx.
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const { chromium } = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js")("playwright");
const TAG = process.argv[2] ?? "despues";
const URL = process.argv[3] ?? "http://localhost:5252/";
const OUT = "docs/capturas/iconos";
await mkdir(OUT, { recursive: true });

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.goto(URL);
await p.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await p.waitForTimeout(1500);

const meta = await p.evaluate(async () => {
  const gm = await import("/src/game/grenademodel.ts");
  const gt = await import("/src/game/gadgetthumb.ts");
  const am = await import("/src/game/armormodel.ts");
  const { GRENADE_KINDS } = await import("/src/game/grenades.ts");
  const { GADGET_KINDS } = await import("/src/game/gadgets.ts");
  const { ARMOR_SLOTS, ARMOR_VARIANTS } = await import("/src/game/armor.ts");

  const grenades = Object.keys(GRENADE_KINDS);
  const gadgets = Object.keys(GADGET_KINDS);
  const armors = [];
  for (const s of ARMOR_SLOTS) for (const v of ARMOR_VARIANTS) armors.push([s, v]);

  const cells = [];
  for (const k of grenades) cells.push({ cat: "Granadas", name: k, url: await gm.grenadeThumb(k, "rara") });
  for (const k of gadgets) cells.push({ cat: "Equipamiento", name: k, url: await gt.gadgetThumb(k, "rara") });
  for (const [s, v] of armors) cells.push({ cat: "Armaduras", name: `${s} · ${v}`, url: am.armorThumb(s, v, "rara") });
  // Muestra de rarezas (misma granada con los cinco aros).
  for (const r of ["comun", "poco", "rara", "epica", "legendaria"]) cells.push({ cat: "Rarezas (frag)", name: r, url: await gm.grenadeThumb("frag", r) });

  document.getElementById("iconos-sheet")?.remove();
  const sheet = document.createElement("div");
  sheet.id = "iconos-sheet";
  sheet.style.cssText = "position:absolute;top:0;left:0;z-index:99999;background:#141a20;color:#dfe7ef;font:12px/1.3 system-ui,sans-serif;padding:16px;";
  let html = `<h1 style="font-size:18px;margin:0 0 12px">Iconos · ${location.port} · Vanilla</h1>`;
  let current = "";
  for (const c of cells) {
    if (c.cat !== current) { html += `<h2 style="font-size:14px;margin:16px 0 6px;color:#9fc7e8">${c.cat}</h2><div style="display:flex;flex-wrap:wrap;gap:10px">`; current = c.cat; }
    html += `<div style="background:#1c242c;border:1px solid #2b3540;border-radius:6px;padding:6px;width:336px">
      <div style="font-weight:600;margin-bottom:4px">${c.name}</div>
      <img src="${c.url}" width="320" height="140" style="display:block;background:#2a3340;border-radius:4px">
      <div style="display:flex;align-items:center;gap:8px;margin-top:4px">
        <img src="${c.url}" width="64" height="64" style="background:#2a3340;border-radius:3px;object-fit:contain">
        <span style="color:#8fa3b8">64 px</span>
      </div></div>`;
  }
  html += "</div>";
  sheet.innerHTML = html;
  document.body.appendChild(sheet);
  return { cells: cells.length, grenades: grenades.length, gadgets: gadgets.length, armors: armors.length };
});
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/hoja_${TAG}.png`, fullPage: true });
console.log(JSON.stringify({ tag: TAG, ...meta, errs: errs.slice(0, 8) }));
await b.close();
