// Encargo 78, paso 3: capturas de la pantalla de carga y comprobación de fugas en 5 idas y vueltas.
// Mismo entorno que carga78.mjs (Chromium + SwiftShader, Vite en un puerto libre distinto de 5199/5202).
// Arranca y cierra su propio servidor y navegador.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";

const req = createRequire(import.meta.url);
function loadPlaywright() {
  try { return req("playwright"); } catch { /* buscar en la caché de npx */ }
  const roots = [
    path.join(process.env.LOCALAPPDATA || "", "npm-cache", "_npx"),
    path.join(process.env.HOME || process.env.USERPROFILE || "", ".npm", "_npx"),
  ];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    for (const dir of fs.readdirSync(root)) {
      const p = path.join(root, dir, "node_modules", "playwright");
      if (fs.existsSync(p)) { try { return req(p); } catch { /* seguir */ } }
    }
  }
  throw new Error("Playwright no encontrado: añade su carpeta a NODE_PATH");
}
const { chromium } = loadPlaywright();
const OUT = path.resolve(process.argv[2] || "docs/capturas/carga78");
fs.mkdirSync(OUT, { recursive: true });

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => (p === 5199 || p === 5202 ? resolve(freePort()) : resolve(p)));
    });
  });
}
const PORT = await freePort();
const URL = `http://127.0.0.1:${PORT}/`;
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"] });
let viteLog = "";
vite.stdout.on("data", (d) => { viteLog += d.toString(); });
vite.stderr.on("data", (d) => { viteLog += d.toString(); });
async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    if (vite.exitCode !== null) throw new Error(`Vite murió: ${viteLog}`);
    try { const r = await fetch(URL); if (r.ok) return; } catch { /* arrancando */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Vite no arrancó: ${viteLog}`);
}

const result = { port: PORT, url: URL, shots: [], leaks: [], errs: [] };
let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });

  // --- Capturas de la pantalla de carga en los dos tamaños pedidos ---
  for (const [w, h, file] of [[1280, 720, "carga_1280x720.png"], [960, 470, "carga_960x470.png"]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on("pageerror", (e) => result.errs.push(e.message));
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__game, null, { polling: 50, timeout: 120000 });
    await page.waitForTimeout(5200); // precalentado de arranque
    await page.evaluate(() => { const g = window.__game; g.newGame(); g.start.close(); g.state = "play"; g.php.max = g.php.value = 1e9; });
    await page.waitForTimeout(1500); // que termine la carga de «nueva partida»
    const state = await page.evaluate(() => {
      window.__game.debug.fire = false;
      window.__game.startRaid();
      const el = document.querySelector("#loading");
      return { visible: !!el && !el.hidden, phase: el?.querySelector(".load-phase")?.textContent, pct: el?.querySelector(".load-pct")?.textContent, dest: el?.querySelector(".load-dest")?.textContent, tip: el?.querySelector(".load-tip")?.textContent, errs: el?.querySelector(".load-error")?.textContent };
    });
    if (!state.visible) {
      console.log("Diagnóstico:", JSON.stringify({ state: await page.evaluate(() => window.__game.state), errs: result.errs }));
      throw new Error(`${file}: la pantalla de carga no se mostró al disparar startRaid()`);
    }
    // Congelar y dejar la barra a media carga: la captura en SwiftShader tarda más que los 1,2 s mínimos.
    await page.evaluate(() => { const l = window.__game.loading; l.hold(); l.progress(0.46, "Compiling shaders and textures"); });
    const shot = path.join(OUT, file);
    await page.screenshot({ path: shot });
    state.pct = await page.evaluate(() => document.querySelector("#loading .load-pct").textContent);
    result.shots.push({ file, w, h, state });
    console.log(`Captura ${file}: ${state.dest} · ${state.phase} · ${state.pct}`);
    await page.close();
  }

  // --- Fugas: 10 idas y vueltas hall↔incursión y 5 hall↔oleadas (SHOTS_ONLY=1 lo salta) ---
  if (!process.env.SHOTS_ONLY) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => result.errs.push(e.message));
  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__game, null, { polling: 50, timeout: 120000 });
  await page.waitForTimeout(5200);
  await page.evaluate(() => { const g = window.__game; g.newGame(); g.start.close(); g.state = "play"; g.php.max = g.php.value = 1e9; });
  await page.waitForTimeout(1600);
  const mem = () => page.evaluate(() => ({ ...window.__game.renderer.info.memory }));
  result.base = await mem();
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.__game.startRaid());
    await page.waitForTimeout(1550);
    const raid = await mem();
    await page.evaluate(() => { const g = window.__game; g.raid.end(); g.waves.stop(); g.state = "play"; });
    await page.waitForTimeout(850);
    const hall = await mem();
    result.leaks.push({ cycle: i + 1, mode: "raid", raid, hall });
  }
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => { const g = window.__game; g.php.max = g.php.value = 1e9; g.waves.start(); });
    await page.waitForTimeout(1550);
    const raid = await mem();
    await page.evaluate(() => { const g = window.__game; g.waves.stop(); g.state = "play"; });
    await page.waitForTimeout(850);
    const hall = await mem();
    result.leaks.push({ cycle: i + 1, mode: "survival", raid, hall });
  }
  result.final = await mem();
  for (const l of result.leaks) console.log(`fuga ${l.mode} ${l.cycle}: raid ${l.raid.geometries}/${l.raid.textures} → hall ${l.hall.geometries}/${l.hall.textures}`);
  console.log(`base ${result.base.geometries}/${result.base.textures} → final ${result.final.geometries}/${result.final.textures}`);
  await page.close();
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  vite.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 300));
  if (vite.exitCode === null) vite.kill("SIGKILL");
}
if (!process.env.SHOTS_ONLY) {
  fs.writeFileSync(path.join(OUT, "carga78_despues.json"), JSON.stringify(result, null, 2));
  console.log(`Datos: ${path.join(OUT, "carga78_despues.json")}`);
}
