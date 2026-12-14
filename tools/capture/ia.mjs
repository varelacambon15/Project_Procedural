// LISTA 28: tiras de fotogramas de la telegrafía por papel (asalto, tirador, escudo, médico, artillero).
// Un solo script: arranca vite en 5286, captura y lo cierra. Uso: node tools/capture/ia.mjs <carpeta> [ancho] [alto]
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright");

const OUT = process.argv[2] || "docs/capturas/ia";
const W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720);
const PORT = 5286, URL = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], {
  cwd: process.cwd(), env: { ...process.env }, stdio: "ignore",
});
const stopVite = () => { try { vite.kill(); } catch { /* ya parado */ } };
process.on("exit", stopVite);

async function waitServer() {
  for (let i = 0; i < 90; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch { /* aún no */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("vite no arrancó en 45 s");
}
await waitServer();

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto(URL); await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const g = window.__game;
    g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play";
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas):not(#bars){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.debug.manual = true;
  });
  const run = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) { g.debug.noDraw = i < n - 1; g.step(1 / 60); } g.debug.noDraw = false; }, ms);
  const look = (x, z, yaw, pitch = -0.04) => p.evaluate(([x, z, yaw, pitch]) => { const g = window.__game; g.player.pos.set(x, 0, z); g.player.yaw = yaw; g.player.pitch = pitch; }, [x, z, yaw, pitch]);
  const clear = () => p.evaluate(() => { const g = window.__game; for (const d of g.__en ?? []) { g.scene.remove(d.group); d.bar.remove(); const i = g.dummies.indexOf(d); if (i >= 0) g.dummies.splice(i, 1); } g.__en = []; });
  const spawn = (kind, x, z) => p.evaluate(([kind, x, z]) => { const g = window.__game, V = g.player.pos.constructor; const d = g.waves.spawnAt(kind, new V(x, 0, z)); (g.__en ??= []).push(d); return d.kind.key; }, [kind, x, z]);
  const strip = async (name, times) => { for (let i = 0; i < times.length; i++) { await run(times[i]); await p.screenshot({ path: `${OUT}/${name}_${i + 1}.png` }); } };
  await run(1200);

  // 1) Asalto: presiona hacia el jugador y amaga el golpe.
  await look(0, 4, Math.PI); await spawn("basic", 0, 9); await run(700);
  await strip("asalto", [0, 180, 180]);

  // 2) Tirador: busca línea larga, enciende el láser y dispara.
  await clear(); await look(0, 4, Math.PI); await spawn("sniper", 0, 18); await strip("tirador", [600, 500, 400]);

  // 3) Escudo: avanza de frente cubriendo.
  await clear(); await look(0, 4, Math.PI); await spawn("guardian", -1, 13); await strip("escudo", [400, 500, 500]);

  // 4) Médico: va a por el herido y se ilumina al curar.
  await clear(); await look(0, 4, Math.PI);
  const hurt = await spawn("basic", 3, 14);
  await p.evaluate(() => { const g = window.__game; const s = g.__en[0]; s.layers[0].value = s.layers[0].max * 0.3; s.chase = null; });
  await spawn("medic", -4, 16); await strip("medico", [500, 700, 700]);

  // 5) Artillero: se posiciona y anuncia el ataque con el amago del lanzador.
  await clear(); await look(0, 4, Math.PI); await spawn("caster", 0, 17); await strip("artillero", [600, 500, 500]);

  const st = await p.evaluate(() => (window.__game.__en ?? []).map((d) => [d.kind.key, d.alive, +d.group.position.x.toFixed(1), +d.group.position.z.toFixed(1)]));
  console.log(JSON.stringify({ st, hurt, errs: errs.slice(0, 6) }));
} finally {
  await b.close(); stopVite();
}
