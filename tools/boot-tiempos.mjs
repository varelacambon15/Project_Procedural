// Tiempos de arranque (tarea boot-tiempos): mide proceso→HTML→título→hall→incursión vía CDP.
// Patrón de lanzamiento basado en tools/robot.mjs de la rama kimi/a-robot-jugador (mismo Chrome del
// sistema, vite en 5199, semilla mulberry32 pre-navegación); este fichero es nuevo y no lo importa.
// Sin tocar src/: los hitos se observan sondeando el DOM y window.__game (estado, loading.active,
// raid.active) desde fuera. Entorno declarado: Chrome headless + SwiftShader, calidad baja,
// semilla fija (defecto 7) para que la generación de la incursión sea repetible.
// Uso: node tools/boot-tiempos.mjs [--runs 3] [--semilla 7] [--tope-tramo 420] [--sin-compilar] [--salida ruta]
//   --sin-compilar = camino B si la compilación real de shaders no llega al tope: anula
//   renderer.compile/compileAsync al ver el título (las fases de carga siguen corriendo).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PUERTO_VITE = 5199, PUERTO_CDP = 9223;
const A = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith("--")) { const n = a.slice(2); A[n] = process.argv[i + 1] && !process.argv[i + 1]?.startsWith("--") ? process.argv[++i] : true; } }
const RUNS = Math.max(1, +(A.runs || 3)), SEMILLA = +(A.semilla || 7) >>> 0;
const TOPE_TRAMO = (+(A["tope-tramo"] || 420)) * 1000;
const SIN_COMPILAR = !!A["sin-compilar"];
const SALIDA = A.salida ? resolve(A.salida) : join(ROOT, "docs/boot-tiempos-resultado.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (s) => console.log(new Date().toISOString().slice(11, 19) + " " + s);
const ahora = () => performance.now();
async function puertoOcupado(p) { for (const h of ["127.0.0.1", "localhost"]) { try { const r = await fetch(`http://${h}:${p}/json/version`, { signal: AbortSignal.timeout(800) }); if (r.ok) return true; } catch { /* libre o no es CDP */ } try { const r = await fetch(`http://${h}:${p}/`, { signal: AbortSignal.timeout(800) }); if (r.ok) return true; } catch { /* libre */ } } return false; }
function mata(pid) { if (!pid) return; try { spawnSync("taskkill", ["/F", "/T", "/PID", String(pid)], { stdio: "ignore" }); } catch { /* ya muerto */ } }

// ---------- CDP ----------
let ws = null, mid = 0; const pend = new Map();
let tByte = null; // Network.responseReceived del documento (primer byte/HTML)
function conectaCdps() {
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const q = pend.get(m.id); pend.delete(m.id); m.error ? q.rej(new Error(m.error.message)) : q.res(m.result); return; }
    if (m.method === "Network.responseReceived" && m.params.type === "Document" && tByte === null) tByte = ahora();
  };
  ws.onclose = () => { for (const q of pend.values()) q.rej(new Error("ws cerrado")); pend.clear(); };
}
function cdpSend(method, params = {}) {
  return new Promise((res, rej) => { const id = ++mid; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evalJs(expr) {
  const r = await cdpSend("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: false });
  if (r.exceptionDetails) return null;
  return r.result?.value;
}
async function conectaPagina() {
  for (let i = 0; i < 40; i++) {
    try {
      const l = await (await fetch(`http://127.0.0.1:${PUERTO_CDP}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
      const pg = l.find((x) => x.type === "page");
      if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); conectaCdps(); return; }
    } catch { /* aún no */ }
    await sleep(1000);
  }
  throw new Error("sin target de página en CDP " + PUERTO_CDP);
}
const SNAP = `(() => { const g = window.__game, el = document.querySelector('#start'), nb = document.querySelector('[data-menu="new"]');
  return { titulo: !!(el && !el.hidden && nb), foco: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.menu || null : null,
    game: !!g, estado: g ? g.state : null, cargando: g && g.loading ? !!g.loading.active : null, raid: g && g.raid ? !!g.raid.active : null }; })()`;

async function esperaSnap(cond, topeMs, desde) {
  let vueltas = 0;
  while (ahora() - desde < topeMs) {
    const s = await evalJs(SNAP).catch(() => null);
    if (s && cond(s)) return { s, t: ahora() };
    vueltas++;
    await sleep(vueltas % 5 === 0 ? 400 : 200);
  }
  return null;
}
async function hallEstable(desde) { // estado play sin carga, sostenido en dos sondeos
  let ok = 0;
  while (ahora() - desde < TOPE_TRAMO) {
    const s = await evalJs(SNAP).catch(() => null);
    if (s && s.estado === "play" && s.cargando === false) { if (++ok >= 2) return ahora(); } else ok = 0;
    await sleep(500);
  }
  return null;
}
async function raidLista(desde) {
  let ok = 0;
  while (ahora() - desde < TOPE_TRAMO) {
    const s = await evalJs(SNAP).catch(() => null);
    if (s && s.raid === true && s.cargando === false && s.estado === "play") { if (++ok >= 2) return ahora(); } else ok = 0;
    await sleep(500);
  }
  return null;
}

// ---------- arranque ----------
let vite = null, viteListoMs = null;
const resultados = [];
try {
  for (let intento = 1; intento <= 3 && await puertoOcupado(PUERTO_VITE); intento++) { log(`puerto ${PUERTO_VITE} ocupado (intento ${intento}/3): espero 8 s`); await sleep(8000); }
  if (await puertoOcupado(PUERTO_VITE)) throw new Error(`puerto ${PUERTO_VITE} ocupado tras 3 reintentos: no se pisa`);
  if (await puertoOcupado(PUERTO_CDP)) throw new Error(`puerto CDP ${PUERTO_CDP} ocupado: otro navegador en marcha`);
  const tVite0 = ahora();
  vite = spawn(process.execPath, [join(ROOT, "node_modules/vite/bin/vite.js"), "--port", String(PUERTO_VITE), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  log("vite pid " + vite.pid);
  for (let i = 0; i < 240; i++) { if (vite.exitCode !== null) throw new Error("vite murió al arrancar (código " + vite.exitCode + ")"); try { if ((await fetch(`http://localhost:${PUERTO_VITE}/`)).ok) break; } catch { /* aún: vite escucha en localhost (::1) */ } await sleep(1000); if (i === 239) throw new Error("vite no arrancó en 240 s"); }
  try { await fetch(`http://localhost:${PUERTO_VITE}/src/game/main.ts`, { signal: AbortSignal.timeout(180000) }); } catch { log("aviso: precalentado de main.ts falló/tardó; se sigue"); }
  viteListoMs = Math.round(ahora() - tVite0);
  log(`vite listo en ${viteListoMs} ms (spawn→listo+precalentado, una vez)`);

  for (let run = 1; run <= RUNS; run++) {
    const perfil = join(tmpdir(), "opencode", `kimi-boot-profile-${process.pid}-${run}`);
    mkdirSync(perfil, { recursive: true });
    let chrome = null;
    const res = { run, condicion: SIN_COMPILAR ? "sin-compilar" : "real", semilla: SEMILLA, fin: "sin-completar", tramosMs: {}, totalMs: null };
    try {
      chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PUERTO_CDP}`, "--remote-allow-origins=*", `--user-data-dir=${perfil}`, "--window-size=640,360", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--no-first-run", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
      log(`run ${run}/${RUNS} chrome pid ${chrome.pid}`);
      await conectaPagina();
      await cdpSend("Page.enable"); await cdpSend("Network.enable"); await cdpSend("Runtime.enable");
      const fuente = `(()=>{let a=${SEMILLA};Math.random=()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};try{localStorage.setItem('pp.settings',JSON.stringify({quality:'low',physics:false,volume:0}));}catch(e){}})();`;
      await cdpSend("Page.addScriptToEvaluateOnNewDocument", { source: fuente });
      tByte = null;
      const t0 = ahora();
      await cdpSend("Page.navigate", { url: `http://localhost:${PUERTO_VITE}/` });
      const hitByte = await esperaSnap(() => tByte !== null, 60000, t0);
      res.tramosMs["proceso->html"] = tByte !== null ? Math.round(tByte - t0) : null;
      const hitTitulo = await esperaSnap((s) => s.titulo && s.foco === "new", 180000, t0);
      res.tramosMs["html->titulo"] = hitTitulo ? Math.round(hitTitulo.t - (tByte ?? t0)) : null;
      if (!hitTitulo) { res.fin = "fallo-titulo"; res.falloEnMs = Math.round(ahora() - t0); continue; }
      const tTitulo = hitTitulo.t;
      if (SIN_COMPILAR) await evalJs(`(() => { const g = window.__game; if (g) { g.renderer.compile = () => new Set(); g.renderer.compileAsync = async () => {}; } return !!g; })()`);
      await evalJs(`document.querySelector('[data-menu="new"]')?.click()`);
      const tHall = await hallEstable(tTitulo);
      res.tramosMs["titulo->hall"] = tHall ? Math.round(tHall - tTitulo) : null;
      if (!tHall) { res.fin = "fallo-hall"; res.falloEnMs = Math.round(ahora() - t0); continue; }
      await evalJs(`window.__game && window.__game.startRaid()`);
      const tRaid = await raidLista(tHall);
      res.tramosMs["hall->incursion"] = tRaid ? Math.round(tRaid - tHall) : null;
      if (!tRaid) { res.fin = "fallo-incursion"; res.falloEnMs = Math.round(ahora() - t0); resultados.push(res); continue; }
      res.totalMs = Math.round(tRaid - t0);
      res.fin = "completa";
      log(`run ${run}: completa total=${(res.totalMs / 1000).toFixed(1)}s ` + JSON.stringify(res.tramosMs));
    } catch (e) {
      res.fin = "excepcion"; res.error = String(e.message).slice(0, 300);
      log(`run ${run}: excepcion ${res.error}`);
    } finally {
      mata(chrome?.pid);
      try { ws?.close(); } catch { /* ya */ }
      ws = null;
      for (let i = 0; i < 30 && await puertoOcupado(PUERTO_CDP); i++) await sleep(1000); // el Chrome anterior tarda en soltar el 9223: si el siguiente arranca encima, no expone target CDP
      try { rmSync(perfil, { recursive: true, force: true }); } catch { /* en uso: queda en TEMP */ }
      resultados.push(res);
    }
  }
} catch (e) {
  console.error("BOOT BLOQUEADO: " + e.message);
  resultados.push({ fin: "bloqueo-arranque", error: String(e.message).slice(0, 300) });
  process.exitCode = 2;
} finally {
  mata(vite?.pid);
  log("vite propio muerto (pid " + vite?.pid + ")");
}

const resumen = { viteSpawnListaMs: viteListoMs, condicion: SIN_COMPILAR ? "sin-compilar" : "real", semilla: SEMILLA, runs: resultados };
const tramos = ["proceso->html", "html->titulo", "titulo->hall", "hall->incursion"];
for (const t of tramos) {
  const vals = resultados.map((r) => r.tramosMs?.[t]).filter((v) => v != null).sort((a, b) => a - b);
  resumen[t] = vals.length ? { n: vals.length, medianaMs: vals[Math.floor(vals.length / 2)], rangoMs: [vals[0], vals[vals.length - 1]], valoresMs: vals } : { n: 0 };
}
const totales = resultados.map((r) => r.totalMs).filter((v) => v != null).sort((a, b) => a - b);
resumen.total = totales.length ? { n: totales.length, medianaMs: totales[Math.floor(totales.length / 2)], rangoMs: [totales[0], totales[totales.length - 1]], valoresMs: totales } : { n: 0 };
writeFileSync(SALIDA, JSON.stringify(resumen, null, 1));
console.log("RESUMEN " + JSON.stringify(resumen));
log("salida: " + SALIDA);
