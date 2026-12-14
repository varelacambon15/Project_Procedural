// Capturas del encargo «arenas con identidad»: arranca vite en 5280, captura las 3 ambientaciones de Supervivencia y
// las 3 de Defensa (con su marcador de núcleo) y compone una hoja. Un solo proceso: navegador + vite, y lo cierra todo.
// Uso: node tools/capture/arenas.mjs [carpeta salida]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const OUT = resolve(process.argv[2] ?? "docs/capturas/arenas");
const PORT = 5280, ROOT = resolve(import.meta.dirname, "../..");
const PLAYWRIGHT = "C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright";
const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);
mkdirSync(OUT, { recursive: true });

const vite = spawn(process.execPath, [join(ROOT, "node_modules/vite/bin/vite.js"), "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
const waitServer = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://localhost:${PORT}/`)).ok) return; } catch { /* aún no */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error("vite no arrancó"); };
let browser;
try {
  await waitServer();
  browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const open = async () => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
    await p.evaluate(() => { const g = window.__game; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play"; g.php.max = g.php.value = 1e6; });
    await p.waitForTimeout(1200);
    return { p, errs };
  };
  const shots = [];
  for (const theme of ["ruin", "hangar", "substation"]) {
    const { p, errs } = await open();
    await p.evaluate((t) => { const g = window.__game; g.survOpt.theme = t; g.startSurvival(); }, theme);
    await p.waitForFunction(() => window.__game.waves.active, null, { timeout: 45000 });
    await p.evaluate(() => { const g = window.__game, w = g.world.wavesRoom; g.player.pos.set(0, 0, w.z0 + 9); g.player.vel.set(0, 0, 0); g.player.yaw = Math.PI; g.player.pitch = -0.04; });
    await p.waitForTimeout(1500);
    const f = `sv_${theme}.png`; await p.screenshot({ path: join(OUT, f) }); shots.push([f, `Supervivencia · ${theme}`]);
    console.log("sv", theme, errs.slice(0, 3));
    await p.close();
  }
  for (const theme of ["ruin", "hangar", "substation"]) {
    const { p, errs } = await open();
    await p.evaluate((t) => { const g = window.__game; g.defOpt.theme = t; g.startDefense(); }, theme);
    await p.waitForFunction(() => window.__game.dmode.active, null, { timeout: 45000 });
    await p.evaluate(() => { const g = window.__game, c = g.defense.core.pos; g.player.pos.set(c.x, 0, c.z + 12); g.player.vel.set(0, 0, 0); g.player.yaw = 0; g.player.pitch = -0.04; });
    await p.waitForTimeout(1800);
    const f = `df_${theme}.png`; await p.screenshot({ path: join(OUT, f) }); shots.push([f, `Defensa · ${theme}`]);
    console.log("df", theme, errs.slice(0, 3));
    if (theme === "hangar") {
      await p.evaluate(() => { const g = window.__game, c = g.defense.core.pos; g.player.pos.set(c.x + 1.5, 0, c.z + 5.5); g.player.yaw = 0.25; g.player.pitch = 0.05; });
      await p.waitForTimeout(1200);
      await p.screenshot({ path: join(OUT, "df_marcador.png") }); shots.push(["df_marcador.png", "Marcador del núcleo"]);
    }
    await p.close();
  }
  // Extra: escenario que cambia en Supervivencia (niebla y línea de metro).
  {
    const { p, errs } = await open();
    await p.evaluate(() => { const g = window.__game; g.survOpt.theme = "substation"; g.startSurvival(); });
    await p.waitForFunction(() => window.__game.waves.active, null, { timeout: 45000 });
    await p.evaluate(() => { const g = window.__game, w = g.world.wavesRoom; g.player.pos.set(0, 0, w.z0 + 9); g.player.vel.set(0, 0, 0); g.player.yaw = Math.PI; g.player.pitch = -0.04; });
    const mutate = (n) => p.evaluate((n) => { const g = window.__game; let l = g.arena.layout; for (let i = 0; i < n; i++) l = g.mutateArena(l, g.arena.bounds); g.arena.set(l, true, g.player.pos); return l.event?.kind ?? null; }, n);
    console.log("evento niebla", await mutate(2));
    await p.waitForTimeout(1600); await p.screenshot({ path: join(OUT, "sv_evento_niebla.png") }); shots.push(["sv_evento_niebla.png", "Evento · niebla"]);
    console.log("evento metro", await mutate(1));
    await p.evaluate(() => { const g = window.__game, e = g.arena.layout?.event; if (e) { const px = e.x > 0 ? e.x - 10 : e.x + 10; g.player.pos.set(px, 0, e.z); g.player.vel.set(0, 0, 0); g.player.yaw = Math.atan2(-(e.x - px), 0); g.player.pitch = 0.02; } });
    await p.waitForTimeout(1600); await p.screenshot({ path: join(OUT, "sv_evento_metro.png") }); shots.push(["sv_evento_metro.png", "Evento · línea de metro"]);
    console.log("eventos", errs.slice(0, 3));
    await p.close();
  }
  // Hoja de contactos 3×2 con las seis ambientaciones.
  const sheet = await browser.newPage({ viewport: { width: 1980, height: 1000 } });
  const imgs = shots.map(([f, label]) => {
    const b64 = readFileSync(join(OUT, f)).toString("base64");
    return `<figure><img src="data:image/png;base64,${b64}"><figcaption>${label}</figcaption></figure>`;
  }).join("");
  await sheet.setContent(`<html><body style="margin:0;background:#0b0e12;color:#9fe3e8;font:600 18px ui-monospace,monospace"><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px">${imgs}</div><style>figure{margin:0}img{width:100%;display:block;border:1px solid #26313a}figcaption{padding:4px 6px;letter-spacing:.12em;text-transform:uppercase;font-size:14px}</style></body></html>`);
  await sheet.waitForTimeout(400);
  await sheet.screenshot({ path: join(OUT, "hoja_ambientaciones.png"), fullPage: true });
  console.log("hoja", join(OUT, "hoja_ambientaciones.png"));
  await sheet.close();
} finally {
  if (browser) await browser.close();
  vite.kill();
}