// Evidencia del encargo «desafíos»: arranca vite en 5274, captura el aviso inicial, el HUD con el desafío y el
// selector de niveles, y lo cierra todo. Uso: node tools/capture/desafios.mjs
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/package.json");
const { chromium } = req("playwright");
const OUT = "docs/capturas/desafios";
mkdirSync(OUT, { recursive: true });
const vite = spawn("cmd.exe", ["/c", "npx", "vite", "--port", "5274", "--strictPort"], { cwd: process.cwd(), stdio: "ignore" });
const stop = () => { try { spawn("taskkill", ["/pid", String(vite.pid), "/T", "/F"]); } catch { /* ya cerrado */ } };
const waitServer = async () => {
  for (let i = 0; i < 120; i++) { try { const r = await fetch("http://localhost:5274/"); if (r.ok) return; } catch { /* arrancando */ } await new Promise((r) => setTimeout(r, 500)); }
  throw new Error("vite no arrancó en 5274");
};
try {
  await waitServer();
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto("http://localhost:5274/");
  await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await p.waitForTimeout(2500);
  // Inicio de nivel: el aviso del desafío sale a los 0,9 s de empezar.
  await p.evaluate(() => {
    const g = window.__game; g.setLang("es"); g.setSetting("physics", false); g.newGame(); g.progreso.todo = true; g.start.close(); g.state = "play";
    g.php.max = g.php.value = 1e6; g.debug.manual = true;
    g.startCampaign("e1-l1", 20261214);
  });
  const run = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) { g.debug.noDraw = i < n - 1; g.php.value = g.php.max; g.step(1 / 60); } g.debug.noDraw = false; }, ms);
  await p.waitForTimeout(5000); // (la pantalla de carga se cierra en tiempo real; el aviso sigue en pantalla hasta gastar fotogramas)
  await run(30);
  await p.screenshot({ path: `${OUT}/01_aviso_inicial.png` });
  await run(2500);
  await p.screenshot({ path: `${OUT}/02_hud_desafio.png` });
  console.log(JSON.stringify(await p.evaluate(() => {
    const c = window.__game.raid.campaign;
    return { challenge: c?.challenge, hud: c?.challengeState(), challengeLine: document.querySelector("#cpobj .cpch")?.textContent, hidden: document.querySelector("#cpobj .cpch")?.hidden };
  })));
  await run(2200); // (gasta el aviso antes de capturar el selector)
  // Selector de niveles con progreso de desafíos (sin recargar: se abre sobre la partida en curso).
  await p.evaluate(() => {
    const g = window.__game;
    g.camp = {
      levels: {
        "e1-l1": { done: true, bestTime: 180, runs: 1, challenges: { clears: 4, types: ["headshots", "chest", "accuracy"] } },
        "e1-l2": { done: true, bestTime: 220, runs: 2, challenges: { clears: 2, types: ["melee", "nodeath"] } },
        "e1-l3": { done: true, bestTime: 240, runs: 1, challenges: { clears: 1, types: ["time"] } },
      },
      finalReward: false, records: [],
    };
    g.openRaidMenu("hack");
  });
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/03_selector_niveles.png` });
  console.log(JSON.stringify({ errs: errs.slice(0, 8) }));
  await b.close();
} finally {
  stop();
}
