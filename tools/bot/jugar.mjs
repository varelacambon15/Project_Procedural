// Bot que juega solo una partida entera de cada modo con varias semillas y apunta lo que falla.
//   npx vite --port 5173 &   node tools/bot/jugar.mjs [--modos incursion,campana] [--semillas 0-19] [--puerto 5173] [--salida bot.json] [--hilos 3]
// Necesita Playwright instalado en el equipo (no es dependencia del juego).
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { dirname, join } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright"), A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const modes = arg("modos", "incursion,campana,supervivencia,defensa,ascensor,caceria,hack").split(","), [a, b] = arg("semillas", "0-19").split("-").map(Number), port = arg("puerto", "5173"), out = arg("salida", ""), hilos = +arg("hilos", "3");
const jobs = modes.flatMap((m) => Array.from({ length: (b ?? a) - a + 1 }, (_, i) => [m, a + i])), results = [], brain = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "cerebro.js"), "utf8");
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--js-flags=--expose-gc"] });
const worker = async () => {
  let p = null, errs = [], n = 0;
  const open = async () => {
    await p?.context().close().catch(() => {}); p = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage(); errs = []; n = 0;
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 300)); }); p.on("pageerror", (e) => errs.push("EXC " + (e.stack ?? e.message).slice(0, 500)));
    await p.addInitScript(() => localStorage.setItem("pp.settings", JSON.stringify({ quality: "low", physics: false, volume: 0 }))); await p.addInitScript(brain);
    await p.goto(`http://localhost:${port}/`, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  };
  for (let j; (j = jobs.shift());) {
    if (!p || n++ > 6) await open(); errs.length = 0; let r;
    try { r = await Promise.race([p.evaluate(([m, s, o]) => window.__bot(m, s, o), [j[0], j[1], JSON.parse(arg("opt", "{}"))]), new Promise((_, x) => setTimeout(() => x(new Error("la partida no responde en 900 s")), 900000))]); }
    catch (e) { r = { mode: j[0], seed: j[1], fin: "excepcion", avisos: [{ tipo: "excepcion", msg: String(e.message).slice(0, 600) }] }; await open(); }
    r.errores = [...new Set(errs)]; results.push(r);
    console.log(`${r.mode} ${r.seed}: ${r.fin} · ${r.simT ?? "?"} s de juego en ${r.real ?? "?"} s · ${JSON.stringify(r.info ?? {})}${r.errores.length ? ` · ERR ${JSON.stringify(r.errores)}` : ""}`);
    for (const x of r.avisos) console.log("   ", JSON.stringify(x));
    if (out) writeFileSync(out, JSON.stringify(results, null, 1));
  }
};
await Promise.all(Array.from({ length: Math.min(hilos, jobs.length) }, worker)); await browser.close();
const mal = results.filter((r) => r.fin !== "ganada"); console.log(`\n${results.length - mal.length}/${results.length} partidas terminadas`); for (const m of modes) { const R = results.filter((r) => r.mode === m); console.log(`${m}: ${R.filter((r) => r.fin === "ganada").length}/${R.length}`); }
process.exit(0);
