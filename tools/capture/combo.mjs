// Capturas del combo de puños: arranca vite (5282), captura las tiras del combo completo y de la ventana rota,
// y lo cierra todo. Pensado para lanzarse con turno.ps1 (una sola sesión de navegador a la vez).
import { spawn } from "node:child_process";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require_ = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require_("playwright")); }
catch { ({ chromium } = require_("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright")); }
const PORT = 5282, URL_ = `http://localhost:${PORT}/`, OUT = "docs/capturas/combo";
const CROP = [0.18, 0.28, 0.82, 1]; // (zona de los puños)

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const stop = () => { try { server.kill(); } catch { /* ya cerrado */ } };
process.on("exit", stop);
for (let i = 0; ; i++) {
  try { const r = await fetch(URL_); if (r.ok) break; } catch { /* arrancando */ }
  if (i > 120) { stop(); throw new Error("vite no arranca"); }
  await new Promise((r) => setTimeout(r, 250));
}

await mkdir(path.join(OUT, "fotogramas"), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 470 } });
await page.goto(URL_);
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(async () => {
  const g = window.__game;
  g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true;
  const st = document.createElement("style");
  st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
  document.head.appendChild(st);
  g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.04;
  await g.gun.equip(null);
  for (let i = 0; i < 90; i++) g.step(1 / 60);
});
const state = () => page.evaluate(() => { const g = window.__game; const d = g.dummies[1]; return { step: g.gun.punchStep, t: +g.gun.punchT.toFixed(3), heavy: g.gun.punchHeavy, side: g.gun.punchSide, recoil: +g.gun.recoil.toFixed(3), combo: g.gun.fistCombo.step, window: +g.gun.fistCombo.window.toFixed(2), dummyZ: d ? +d.group.position.z.toFixed(2) : null }; });
const press = async () => { await page.evaluate(() => { const g = window.__game; g.debug.fire = true; g.step(1 / 60); g.debug.fire = false; }); };
const tick = async (n) => { for (let i = 0; i < n; i++) await page.evaluate(() => window.__game.step(1 / 60)); };

/** Captura `n` fotogramas (uno cada `every` pasos) de la acción en curso. */
async function capture(prefix, n, every, log) {
  const files = [];
  for (let i = 0; i < n; i++) {
    if (i > 0) await tick(every);
    const s = await state(); log.push({ f: i, ...s });
    const file = path.join(OUT, "fotogramas", `${prefix}_${String(i).padStart(2, "0")}.png`);
    await page.screenshot({ path: file }); files.push(file);
  }
  return files;
}

/** Hoja de contactos con los fotogramas en orden. */
async function sheet(files, labels, title, out) {
  const tiles = [];
  for (let i = 0; i < files.length; i++) {
    const b64 = (await readFile(files[i])).toString("base64");
    const [x0, y0, x1, y1] = CROP, cw = x1 - x0, ch = y1 - y0;
    tiles.push(`<div style="width:300px"><div style="position:relative;overflow:hidden;width:300px;aspect-ratio:${(cw * 960) / (ch * 470)}"><img src="data:image/png;base64,${b64}" style="position:absolute;left:${(-x0 / cw) * 100}%;top:${(-y0 / ch) * 100}%;width:${100 / cw}%;height:${100 / ch}%"></div><div style="font:12px sans-serif;color:#ddd;padding:2px 0">${labels[i]}</div></div>`);
  }
  const sp = await browser.newPage({ viewport: { width: 1600, height: 800 } });
  await sp.setContent(`<body style="margin:0;background:#111"><h2 style="font:16px sans-serif;color:#eee;margin:8px 12px">${title}</h2><div style="display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 12px">${tiles.join("")}</div></body>`);
  await sp.screenshot({ path: out, fullPage: true });
  await sp.close();
}

try {
  const comboLog = [], labels = [];
  const files = [];
  // Combo completo: izquierda, derecha y remate encadenados dentro de la ventana.
  for (const [step, n] of [[1, 20], [2, 20], [3, 30]]) {
    if (step > 1) await tick(22); // (se encadena en cuanto el anterior termina y abre la ventana)
    await press();
    const part = await capture(`combo${step}`, 10, 2, comboLog);
    files.push(...part);
    for (let i = 0; i < part.length; i++) labels.push(`golpe ${step} · ${i * 2}/60 s`);
    await tick(n - 20 > 0 ? n - 20 : 0);
  }
  await sheet(files, labels, "Combo de puños: izquierda → derecha → remate (0,5 s de ventana)", path.join(OUT, "combo_completo.png"));
  await writeFile(path.join(OUT, "combo_completo.json"), JSON.stringify(comboLog, null, 1));

  // Ventana rota: primer golpe, pausa larga (> 0,5 s tras terminar) y el siguiente vuelve a ser la izquierda.
  await tick(70);
  const brokeLog = [], brokeLabels = [], brokeFiles = [];
  await press();
  let part = await capture("rota_a", 6, 3, brokeLog);
  brokeFiles.push(...part); for (let i = 0; i < part.length; i++) brokeLabels.push(`pausa ${i * 3}/60 s`);
  await tick(60);
  brokeLog.push({ nota: "ventana cerrada", ...(await state()) });
  await press();
  part = await capture("rota_b", 10, 2, brokeLog);
  brokeFiles.push(...part); for (let i = 0; i < part.length; i++) brokeLabels.push(`reinicio ${i * 2}/60 s`);
  await sheet(brokeFiles, brokeLabels, "Ventana rota: tras 0,5 s el combo vuelve a empezar por la izquierda", path.join(OUT, "ventana_rota.png"));
  await writeFile(path.join(OUT, "ventana_rota.json"), JSON.stringify(brokeLog, null, 1));

  // Impacto contra un muñeco: empuje del remate y sacudida de cámara (recoil) en el registro.
  await tick(70); // (cierra la ventana y deja el combo a cero)
  await page.evaluate(() => {
    const g = window.__game, d = g.dummies[1];
    d.group.position.set(0, 0, 8.2); d.group.visible = true; d.alive = true; d.group.updateMatrixWorld(true);
  });
  await tick(5);
  const hitLog = [], hitLabels = [], hitFiles = [];
  for (const step of [1, 2, 3]) {
    await press();
    const part = await capture(`impacto${step}`, 8, 2, hitLog);
    hitFiles.push(...part);
    for (let i = 0; i < part.length; i++) hitLabels.push(`golpe ${step} · ${i * 2}/60 s`);
    if (step < 3) await tick(10); // (llega al final del golpe, deja pasar la cadencia y abre la ventana)
  }
  await sheet(hitFiles, hitLabels, "Impacto: el remate empuja al muñeco y da el golpe de cámara", path.join(OUT, "combo_impacto.png"));
  await writeFile(path.join(OUT, "combo_impacto.json"), JSON.stringify(hitLog, null, 1));
  console.log("hecho:", path.join(OUT, "combo_completo.png"), path.join(OUT, "ventana_rota.png"), path.join(OUT, "combo_impacto.png"));
} finally {
  await browser.close();
  stop();
}
