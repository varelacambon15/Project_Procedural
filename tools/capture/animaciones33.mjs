// Encargo LISTA_PENDIENTES 33: tiras de fotogramas de esprint (con arma y con puños) y de la patada.
// Arranca su propio servidor de desarrollo en el puerto 5237 y lo cierra al terminar (también si falla).
// Uso: node tools/capture/animaciones33.mjs <carpeta-salida>   (p. ej. docs/capturas/animaciones/antes)
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const req = createRequire(import.meta.url);
// (Playwright puede estar instalado fuera del proyecto: `PLAYWRIGHT_PATH` apunta a su carpeta)
let chromium;
for (const id of ["playwright", process.env.PLAYWRIGHT_PATH].filter(Boolean)) {
  try { chromium = req(id).chromium; break; } catch { /* siguiente */ }
}
if (!chromium) throw new Error("no se encuentra playwright (define PLAYWRIGHT_PATH)");
const OUT = process.argv[2] ?? "docs/capturas/animaciones/actual";
const PORT = +(process.env.PORT || 5237), URL_ = `http://localhost:${PORT}/`;
const SIZES = [[960, 470], [1280, 720]];
const FRAMES = 12;

function killPort() {
  if (process.platform !== "win32") { try { execSync(`lsof -ti tcp:${PORT} | xargs -r kill -9`); } catch { /* nada */ } return; }
  try {
    for (const line of execSync("netstat -ano").toString().split(/\r?\n/)) {
      if (!line.includes(`:${PORT} `) || !/LISTENING/i.test(line)) continue;
      const pid = line.trim().split(/\s+/).pop();
      if (pid && pid !== "0") execSync(`taskkill /PID ${pid} /T /F`, { stdio: "ignore" });
    }
  } catch { /* no había nada */ }
}

killPort();
const srv = spawn("npx", ["vite", "--port", String(PORT), "--strictPort"], { stdio: "ignore", shell: process.platform === "win32" });
const stop = () => {
  if (!srv.killed) {
    if (process.platform === "win32") spawn("taskkill", ["/pid", String(srv.pid), "/T", "/F"], { stdio: "ignore" });
    else srv.kill();
  }
  killPort();
};
async function up() {
  for (let i = 0; i < 160; i++) { try { if ((await fetch(URL_)).ok) return; } catch { /* aún no */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error("el servidor de desarrollo no arranca");
}

/** Hoja de contactos: una fila de fotogramas con su tiempo. */
async function sheet(browser, tiles, title, file) {
  const page = await browser.newPage({ viewport: { width: 1880, height: 700 } });
  const imgs = await Promise.all(tiles.map(async (t) => ({ ...t, b64: (await readFile(t.file)).toString("base64") })));
  await page.setContent(`<html><body style="margin:0;background:#17191d;color:#ddd;font:13px sans-serif">
  <div style="padding:6px 10px;font-weight:bold">${title}</div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px">
  ${imgs.map((t) => `<div style="position:relative;overflow:hidden;aspect-ratio:${t.w / t.h}"><img src="data:image/png;base64,${t.b64}" style="width:100%;display:block">
    <div style="position:absolute;left:2px;top:1px;font-size:11px;background:#000a;padding:0 3px">${t.label}</div></div>`).join("")}
  </div></body></html>`);
  await page.waitForTimeout(100);
  const h = await page.evaluate(() => document.body.scrollHeight);
  await page.setViewportSize({ width: 1880, height: h });
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
}

async function boot(page) {
  await page.goto(URL_, { timeout: 180000, waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    g.newGame(); g.start.close(); g.state = "play";
    g.debug.manual = true; g.debug.noDraw = true;
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    g.debug.noDraw = false;
    // Esprint forzado sin mover al jugador (la cámara se queda en el sitio para la tira de fotogramas)
    g.__forceSprint = false;
    const pu = g.player.update.bind(g.player);
    g.player.update = function (dt, f, aiming, lookScale) {
      if (g.__forceSprint) { f.sprint = true; f.moveZ = Math.max(f.moveZ, 1); }
      pu(dt, f, aiming, lookScale);
      if (g.__forceSprint) this.pos.set(0, 0, 6);
    };
  });
}

async function equipRifle(page) {
  await page.evaluate(async () => {
    const g = window.__game;
    const spec = g.gen.generate(77031, "rifle");
    const it = { uid: 933001, spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 400 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
    for (let i = 0; i < 120; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  });
}
async function equipFists(page) {
  await page.evaluate(async () => {
    const g = window.__game;
    await g.gun.equip(null, true);
    g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
    for (let i = 0; i < 120; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  });
}

/** Tira de una acción con paso fijo; `prep` la prepara (devuelve duración). */
async function strip(page, browser, name, size, dur, prep) {
  const [W, H] = size;
  const folder = path.join(OUT, name);
  await mkdir(folder, { recursive: true });
  await page.evaluate(prep ? new Function(`return (${prep.toString()})()`) : () => undefined);
  const n = FRAMES, sub = Math.max(1, Math.round((dur / n) * 60)), tiles = [];
  for (let f = 0; f < n; f++) {
    await page.evaluate(({ sub }) => {
      const g = window.__game;
      for (let i = 0; i < sub; i++) { g.debug.noDraw = i < sub - 1; g.step(1 / 60); }
      g.debug.noDraw = false;
    }, { sub });
    const t = +((f + 1) * sub / 60).toFixed(2);
    const file = path.join(folder, `${name}_${W}x${H}_${String(f).padStart(2, "0")}.png`);
    await page.screenshot({ path: file });
    tiles.push({ w: W, h: H, file, label: `${t}s` });
  }
  await sheet(browser, tiles, `${name} · ${W}×${H}`, path.join(OUT, `${name}_${W}x${H}.png`));
  return tiles;
}

let b;
try {
  await up();
  b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const [W, H] of SIZES) {
    const page = await b.newPage({ viewport: { width: W, height: H } });
    page.on("pageerror", (e) => console.error("[pageerror]", e.message));
    await boot(page);
    // 1) Esprint con arma (entrada desde parado: primeras imágenes muestran la mezcla)
    await equipRifle(page);
    await strip(page, b, "espint_arma", [W, H], 1.3, () => { window.__game.__forceSprint = true; });
    await page.evaluate(() => { window.__game.__forceSprint = false; });
    // 2) Esprint con puños
    await equipFists(page);
    await strip(page, b, "espint_punos", [W, H], 1.3, () => { window.__game.__forceSprint = true; });
    await page.evaluate(() => { window.__game.__forceSprint = false; });
    // 3) Patada (sin arma, pierna limpia; 0,55 s de la acción)
    await strip(page, b, "patada", [W, H], 0.6, () => { const g = window.__game; g.gun.kickT = 1e-4; g.gun.kickDone = false; g.gun.kickCd = 0.85; });
    await page.close();
  }
  await writeFile(path.join(OUT, "LEEME.txt"), "Tiras de fotogramas del encargo 33 (LISTA_PENDIENTES): esprint con arma, esprint con puños y patada, a 960×470 y 1280×720. Generadas con tools/capture/animaciones33.mjs (servidor propio en el puerto 5237).\n");
  console.log("hecho:", OUT);
} finally {
  if (b) await b.close();
  stop();
}