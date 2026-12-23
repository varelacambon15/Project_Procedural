// Juega partidas seguidas en la misma página y mide, tras cada una y ya en el hall, lo que no se libera.
//   npx vite --port 5173 &   node tools/memoria/medir.mjs [--puerto 5173] [--partidas 20] [--salida memoria.json]
// Opciones: --plan modo:semilla:final,…  (final: ganar | morir | salir)   --solo modo:semilla:final (la misma, tantas veces como --partidas)
//   --pilas (de dónde sale cada recurso que queda: más lento)   --calidad low|medium|high   --cada 120 (pasos entre dibujos)
//   --cerrojo fichero --tanda 150 (juega a tandas de esos segundos y suelta el cerrojo entre una y otra, para compartir el equipo)
// Sale con error si algo crece de una partida a otra. Necesita Playwright instalado (no es dependencia del juego).
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url"; import { dirname, join } from "node:path";
import { crecimiento, tabla, PLAN } from "./cuentas.mjs";
const { chromium } = createRequire(import.meta.url)("playwright"), A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, si = (k) => A.includes(`--${k}`);
const port = arg("puerto", "5173"), N = +arg("partidas", "20"), out = arg("salida", ""), solo = arg("solo", ""), base = arg("plan", "") ? arg("plan").split(",") : PLAN, plan = Array.from({ length: N }, (_, i) => solo || base[i % base.length]).map((x) => x.split(":"));
const aqui = dirname(fileURLToPath(import.meta.url)), lee = (f) => readFileSync(join(aqui, f), "utf8"), espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Cerrojo compartido: se coge para trabajar y se suelta entre tandas (la página se queda parada) ----------
const lock = arg("cerrojo", ""), tanda = +arg("tanda", "150") * 1000; let dueno = null, desde = 0;
const coge = async () => { if (!lock || dueno) return; dueno = spawn("flock", [lock, "sh", "-c", "echo ya; exec sleep 175"], { stdio: ["ignore", "pipe", "ignore"], detached: true }); await new Promise((r) => dueno.stdout.once("data", r)); desde = Date.now(); };
const suelta = async () => { if (!dueno) return; try { process.kill(-dueno.pid); } catch { /* ya había acabado */ } dueno = null; await espera(1500); };
const turno = async () => { if (lock && dueno && Date.now() - desde > tanda) { await suelta(); await coge(); } };
process.on("exit", () => { try { if (dueno) process.kill(-dueno.pid); } catch { /* ya había acabado */ } });

await coge();
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--js-flags=--expose-gc --max-old-space-size=3500", "--enable-precise-memory-info"] });
const p = await browser.newPage({ viewport: { width: 320, height: 180 } }), errs = [];
p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on("pageerror", (e) => errs.push("EXC " + (e.stack ?? e.message).slice(0, 500)));
// Three.js con avisos: nace, sube a la gráfica y se libera (solo en esta página; el paquete no se toca)
await p.route(/\/deps\/.*\.js/, async (r) => {
  const res = await r.fetch(); let s = await res.text();
  if (s.includes("var EventDispatcher = class")) {
    const T = "globalThis.__T?.", pon = (marca, tipo) => { const n = s.split(marca).length - 1; if (n !== 1) throw new Error(`Three.js ha cambiado: ${marca} sale ${n} veces`); s = s.replace(marca, `${marca} ${T}nace(this, "${tipo}");`); };
    pon('this.isTexture = true;', "t"); pon('this.isMaterial = true;', "m"); pon('this.isBufferGeometry = true;', "g"); pon('this.isRenderTarget = true;', "r");
    s = s.replace("  addEventListener(type, listener) {\n    if (this._listeners", `  addEventListener(type, listener) {\n    ${T}sube(this, type);\n    if (this._listeners`).replace("  dispatchEvent(event) {\n", `  dispatchEvent(event) {\n    ${T}muere(this, event);\n`);
  }
  await r.fulfill({ response: res, body: s });
});
await p.addInitScript((q) => localStorage.setItem("pp.settings", JSON.stringify({ quality: q, physics: true, volume: 0.05 })), arg("calidad", "low"));
await p.addInitScript(lee("sonda.js")); await p.addInitScript(lee("../bot/cerebro.js"));
const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable"); await cdp.send("HeapProfiler.enable");
await p.goto(`http://localhost:${port}/`, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => !!window.__game, null, { timeout: 150000 });
await p.evaluate(([c, t]) => { window.__T.pilas = t; window.__T.prepara(c); }, [+arg("cada", "120"), si("pilas")]); await espera(6000); // (el precalentado de armas del arranque acaba solo)

/** Lanza algo en la página y lo deja correr por tandas: entre una y otra la página espera y el cerrojo queda libre. */
const corre = async (expr, arg0, max = 900000) => {
  let fin = false, r, err; const q = p.evaluate(expr, arg0).then((x) => { r = x; }, (e) => { err = e; }).finally(() => { fin = true; }), t0 = Date.now(); let parado = 0;
  while (!fin) {
    await Promise.race([q, espera(1000)]);
    if (!fin && lock && Date.now() - desde > tanda) { const a = Date.now(); await p.evaluate(() => { window.__botPausa = new Promise((r) => { window.__botSigue = r; }); }); await suelta(); await coge(); await p.evaluate(() => { window.__botPausa = null; window.__botSigue(); }); parado += Date.now() - a; }
    if (Date.now() - t0 - parado > max) throw new Error("la partida no responde");
  }
  if (err) throw err; return r;
};
const mide = async () => {
  await corre(() => window.__T.reposo(), null); await espera(2500); // (tiempo de verdad: que acaben los sonidos)
  for (let i = 0; i < 4; i++) { await cdp.send("HeapProfiler.collectGarbage"); await espera(150); }
  const c = await p.evaluate(() => window.__T.cuenta()), m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  return { memMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), ...c, nodosDOM: m.Nodes, oyentesDOM: m.JSEventListeners, nodosAudio: m.AudioHandlers };
};
const filas = []; const guarda = () => { if (out) writeFileSync(out, JSON.stringify(filas, null, 1)); };
/** Final de cada partida en las opciones del bot. */
const FIN = { ganar: { dmg: 3000, limit: 240 }, morir: { dmg: 300, morir: 45 }, salir: { dmg: 600, limit: 60 } };
for (const [i, [modo, semilla, final]] of plan.entries()) {
  await turno(); await p.evaluate((n) => { window.__T.partida = n; }, i + 1); errs.length = 0; const t0 = Date.now(); let r;
  try { r = await corre(([m, s, o]) => window.__bot(m, s, o), [modo, +semilla + Math.floor(solo ? 0 : i / base.length) * 100, FIN[final]]); } catch (e) { r = { fin: "excepcion", avisos: [String(e.message).slice(0, 300)] }; }
  const f = { partida: i + 1, modo, final, fin: r.fin, tema: r.info?.tema ?? "", simT: r.simT, real: Math.round((Date.now() - t0) / 1000), ...(await mide()), errores: [...new Set(errs)].slice(0, 4), avisos: (r.avisos ?? []).map((a) => a.tipo ?? a) };
  filas.push(f); guarda(); console.log(JSON.stringify(f));
}
if (si("pilas")) for (const [t, m] of [["gmtr", "debe"], ["gmtr", "vivos"]]) { const L = await p.evaluate(([t, m]) => window.__T.culpables(2, t, m), [t, m]); console.log(`\n## ${m === "debe" ? "La gráfica no los ha soltado" : "Siguen en memoria"} (nacidos desde la partida 2): ${L.reduce((a, x) => a + x[1], 0)}`); for (const [k, n] of L.slice(0, 60)) console.log(`${n} × ${k}`); }
if (si("pilas")) { const L = await p.evaluate(() => window.__T.sombreadores(3)); console.log(`\n## Sombreadores compilados desde la partida 3: ${L.length}\n${L.join("\n")}`); }
await browser.close(); console.log("\n" + tabla(filas));
const mal = crecimiento(filas); for (const x of mal) console.log(`CRECE ${x.que}: ${x.antes} → ${x.despues} (+${x.porPartida} por partida)`); console.log(mal.length ? `\n${mal.length} medidas crecen de una partida a otra` : "\nNada crece de una partida a otra");
process.exit(mal.length ? 1 : 0);
