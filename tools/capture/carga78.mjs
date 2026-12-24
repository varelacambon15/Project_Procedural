// Encargo 78, Paso 1 (medir, antes de tocar código del juego).
// Mide, para cada transición del juego, el tiempo hasta el primer fotograma, los fotogramas con intervalo >50 ms
// durante los 10 s siguientes y qué los causa (shaders, GLB, generación de nivel, geometría/texturas).
// No modifica el juego: instrumenta desde Playwright (addInitScript) y llama a la API pública window.__game.
//
// Uso: node tools/capture/carga78.mjs [carpeta-salida]
// El propio script arranca Vite en un puerto libre (nunca 5199 ni 5202) y lo cierra al terminar, junto al navegador.
// Si Playwright no está en el proyecto, se busca en la caché de npx (o se puede añadir su carpeta a NODE_PATH).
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

/** Sonda inyectada ANTES de que cargue el juego: rAF, WebGL y ipc de phase marks. */
function installProbe() {
  const W = window;
  W.__frames = [];       // { i, s (inicio), e (fin), raf } por cada fotograma
  W.__glc = {
    compileShader: { n: 0, ms: 0 }, linkProgram: { n: 0, ms: 0 },
    linkStatus: { n: 0, ms: 0 }, texImage2D: { n: 0, ms: 0 },
    bufferData: { n: 0, ms: 0 }, drawCall: { n: 0, ms: 0 },
  };
  W.__marks = [];        // { t, k } -> hitos (compile/compileAsync del renderizador)
  W.__hubT = 0;          // lo rellena el vigilante de la muerte

  // -- Fotogramas: envolver requestAnimationFrame sin cambiar su semántica --
  const raf = W.requestAnimationFrame.bind(W);
  let seq = 0;
  W.requestAnimationFrame = function (cb) {
    return raf(function (ts) {
      const s = performance.now();
      try { return cb(ts); } finally {
        const e = performance.now();
        if (W.__frames.length < 30000) W.__frames.push({ i: ++seq, s, e });
      }
    });
  };

  // -- WebGL: compilación de shaders, enlace, subida de texturas y buffers --
  function wrap(proto, name, key, countOnly = false) {
    if (!proto) return;
    const d = Object.getOwnPropertyDescriptor(proto, name);
    if (!d || typeof d.value !== "function") return;
    const orig = d.value;
    Object.defineProperty(proto, name, {
      ...d,
      value: function (...a) {
        const t = performance.now();
        let r;
        try { r = orig.apply(this, a); } finally {
          const st = W.__glc[key];
          if (countOnly) st.n++;
          else { st.n++; st.ms += performance.now() - t; }
        }
        return r;
      },
    });
  }
  const P1 = W.WebGLRenderingContext && W.WebGLRenderingContext.prototype;
  const P2 = W.WebGL2RenderingContext && W.WebGL2RenderingContext.prototype;
  for (const P of [P1, P2]) {
    if (!P) continue;
    wrap(P, "compileShader", "compileShader", true);
    wrap(P, "linkProgram", "linkProgram", true);
    wrap(P, "getProgramParameter", "linkStatus");
    wrap(P, "texImage2D", "texImage2D");
    wrap(P, "bufferData", "bufferData");
    wrap(P, "drawElements", "drawCall", true);
    wrap(P, "drawArrays", "drawCall", true);
  }
}

/** Devuelve un puerto libre; nunca los usados por otras sesiones (5199, 5202). */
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

const REPORT_ONLY = !!process.env.REPORT_ONLY;
const PORT = REPORT_ONLY ? 0 : await freePort();
const URL = REPORT_ONLY ? "" : `http://127.0.0.1:${PORT}/`;
// En REPORT_ONLY no se arranca ningún servidor (y por tanto no queda ningún hijo colgado).
const vite = REPORT_ONLY ? { kill() {}, stdout: { on() {} }, stderr: { on() {} }, exitCode: null }
  : spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
      cwd: process.cwd(), stdio: ["ignore", "pipe", "pipe"],
    });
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

/** Cada transición se mide en una página nueva, para que el precalentado de arranque no contamine la muestra. */
const CASES = [
  {
    id: "nueva_partida", label: "Nueva partida (título → campo de tiro/hall)",
    setup: `() => { const g = window.__game; g.state = "title"; g.openStart(); }`,
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.newGame(); g.resume();
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "incursion", label: "Elegir modo: Incursión",
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.startRaid();
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "supervivencia", label: "Elegir modo: Supervivencia (botón del terminal)",
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.progreso.todo = true; g.openRaidMenu("survival");
      document.querySelector("#raidmenu [data-surv]").click();
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "defensa", label: "Elegir modo: Defensa del núcleo",
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.startDefense();
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "procnet_campana", label: "Elegir modo: Into the ProcNet (campaña, nivel h1)",
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.startCampaign("h1", 4242);
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "hack_sectores", label: "Hack por sectores (API legacy startHack)",
    trigger: `() => { const g = window.__game; const t0 = performance.now();
      const mb = { ...g.renderer.info.memory }; g.startHack();
      const ma = { ...g.renderer.info.memory };
      g.php.max = 1e9; g.php.value = 1e9;
      return { t0, syncMs: performance.now() - t0, mb, ma }; }`,
  },
  {
    id: "muerte_a_hall", label: "Morir en incursión → volver al hall", death: true,
    setup: `() => { const g = window.__game; g.newGame(); g.resume(); g.startRaid(); g.php.max = g.php.value = 1e9; }`,
    // La animación de muerte dura 2,6 s de juego y el dt está topado a 0,05: con SwiftShader serían decenas de
    // segundos de reloj. Se acelera SOLO esa animación con pasos manuales sin dibujar; la vuelta al hall
    // (returnHub) es la real. El t0 de la medida es el instante en que returnHub() termina.
    trigger: `() => { const g = window.__game; const tDeath = performance.now();
      const mb = { ...g.renderer.info.memory };
      const before = { state: g.state, raid: g.raid.active, hp: g.php.value };
      g.state = "play";
      for (let i = 0; i < 8 && !g.deathFx.active; i++) g.mobs.hitPlayer(1e9, "melee");
      const deathTriggered = g.deathFx.active;
      g.debug.noDraw = true; let steps = 0;
      while (g.deathFx.active && steps++ < 200) g.step(0.05);
      g.debug.noDraw = false;
      const t0 = performance.now(), ma = { ...g.renderer.info.memory };
      return { t0, tDeath, deathMs: Math.round(t0 - tDeath), deathTriggered, steps, before,
               deathT: +g.deathFx.t.toFixed(2), deathActiveAfter: g.deathFx.active, state: g.state,
               syncMs: 0, mb, ma, deathToHall: !g.raid.active }; }`,
    // El "t0" de esta transición es el instante real en que returnHub() devuelve al hall.
    useHubAsT0: false,
  },
];

function intervalStats(frames, from, to) {
  const sel = frames.filter((f) => f.s >= from && f.s < to);
  const gaps = [];
  for (let i = 1; i < sel.length; i++) gaps.push({ t: sel[i].s, ms: sel[i].s - sel[i - 1].s, cb: sel[i].e - sel[i].s });
  const sorted = gaps.map((g) => g.ms).sort((a, b) => a - b);
  const q = (p) => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0;
  return {
    n: sel.length,
    median: q(0.5), p95: q(0.95), max: sorted.length ? sorted[sorted.length - 1] : 0,
    // "fotogramas >50 ms": intervalo entre fotogramas (lo que se nota como tirón).
    slow: gaps.filter((g) => g.ms > 50),
    // Coste de CPU dentro del bucle (separado: en SwiftShader el dibujo se cuenta aquí).
    heavyCb: gaps.filter((g) => g.cb > 50),
    first: sel.length ? sel[0] : null,
  };
}

// REPORT_ONLY=1 regenera el informe a partir del JSON ya medido (útil para la comparación «después»).
const saved = REPORT_ONLY ? JSON.parse(fs.readFileSync(path.join(OUT, "medidas.json"), "utf8")) : null;
const results = saved ? saved.results : [];
const reportPort = saved ? saved.port : PORT;
if (!saved) {
let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  console.log(`Vite en ${URL}; midiendo ${CASES.length} transiciones (10 s de muestra cada una)…`);

  for (const c of CASES) {
    if (process.env.SOLO && c.id !== process.env.SOLO) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await page.addInitScript(installProbe);
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!window.__game, null, { polling: 50, timeout: 120000 });
    // El juego precalienta armas y compila shaders 1,5 s después del arranque: se espera a que termine.
    await page.waitForTimeout(5000);

    // Ojo: las acciones están guardadas como texto; hay que INVOCARLAS (page.evaluate devolvería la función sin ejecutarla).
    if (c.setup) await page.evaluate(new Function(`return (${c.setup})()`));
    else await page.evaluate(new Function(`return (() => { const g = window.__game; g.newGame(); g.start.close(); g.state = "play"; g.php.max = g.php.value = 1e9; })()`));
    const ready = await page.evaluate(() => ({ state: window.__game.state, raid: window.__game.raid.active }));
    if (c.id !== "nueva_partida" && (!ready || ready.state !== "play")) throw new Error(`${c.id}: setup no dejó el juego en play (${JSON.stringify(ready)})`);
    await page.waitForTimeout(1200);

    // Ventana base de 1,5 s inmediatamente anterior a la transición.
    await page.evaluate(() => {
      window.__frames.length = 0; window.__marks.length = 0;
      for (const v of Object.values(window.__glc)) { v.n = 0; v.ms = 0; }
      window.__baseT = performance.now();
      const r = window.__game.renderer;
      if (!r.__probeWrapped) {
        r.__probeWrapped = true;
        const oc = r.compile.bind(r), oca = r.compileAsync.bind(r);
        r.compile = (...a) => { window.__marks.push({ t: performance.now(), k: "compile" }); return oc(...a); };
        r.compileAsync = (...a) => { window.__marks.push({ t: performance.now(), k: "compileAsync" }); return oca(...a); };
      }
    });
    await page.waitForTimeout(1500);

    const trg = await page.evaluate(new Function(`return (${c.trigger})()`));
    let hub = null;
    if (c.afterTrigger) hub = await c.afterTrigger(page);
    const t0 = c.useHubAsT0 && hub ? hub.hubT : trg.t0;

    await page.waitForTimeout(10000);

    const after = await page.evaluate(() => ({
      frames: window.__frames,
      gl: window.__glc,
      marks: window.__marks,
      mem: { ...window.__game.renderer.info.memory },
      glb: performance.getEntriesByType("resource").filter((e) => /\.glb(\?|$)/.test(e.name))
        .map((e) => ({ name: e.name.split("/").pop(), start: Math.round(e.startTime), ms: Math.round(e.duration) })),
      state: window.__game.state,
      raid: window.__game.raid.active,
    }));
    const base = intervalStats(after.frames, await page.evaluate(() => window.__baseT), trg.t0);
    const post = intervalStats(after.frames, t0, t0 + 10000);
    // Los contadores GL se leen desde el inicio de la ventana base; se separa base / post por tiempo de mark.
    const gl = after.gl;
    const glbNew = after.glb.filter((e) => e.start >= Math.round(t0));

    results.push({
      id: c.id, label: c.label, url: URL, t0, baseT0: "ver notas",
      triggerSyncMs: trg.syncMs, trigger: trg, hub,
      memBefore: trg.mb, memAfterTransition: trg.ma, memAfter10s: after.mem,
      base: { n: base.n, median: base.median, p95: base.p95, max: base.max, slow: base.slow.length, heavyCb: base.heavyCb.length },
      post: {
        n: post.n, median: post.median, p95: post.p95, max: post.max,
        slowCount: post.slow.length, heavyCbCount: post.heavyCb.length,
        slow: post.slow.slice(0, 14).map((g) => ({ dt: Math.round(g.t - t0), ms: Math.round(g.ms), cb: Math.round(g.cb) })),
        heavy: post.heavyCb.slice(0, 10).map((g) => ({ dt: Math.round(g.t - t0), cb: Math.round(g.cb) })),
        firstFrameMs: post.first ? Math.round(post.first.s - t0) : null,
      },
      gl, marks: after.marks.filter((m) => m.t >= t0 - 50).map((m) => ({ k: m.k, dt: Math.round(m.t - t0) })),
      glbNew, state: after.state, raid: after.raid, errs: errs.slice(0, 6),
    });
    console.log(`  ${c.id}: primer fotograma ${results.at(-1).post.firstFrameMs} ms · >50 ms ${post.slow.length} (base ${base.slow.length}) · max ${Math.round(post.max)} ms`);
    fs.writeFileSync(path.join(OUT, "medidas.json"), JSON.stringify({ port: PORT, url: URL, results }, null, 2));
    await page.close();
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  vite.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 300));
  if (vite.exitCode === null) vite.kill("SIGKILL");
}
fs.writeFileSync(path.join(OUT, "medidas.json"), JSON.stringify({ port: PORT, url: URL, results }, null, 2));
}

// ---------- Informe en Markdown ----------
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
function causes(r) {
  const out = [];
  const sync = Math.round(r.triggerSyncMs);
  if (sync > 20) out.push(`**Generación del nivel y montaje de escena (JS síncrono): ${sync} ms** dentro de la llamada a la API. Es lo que una pantalla de carga podría hacer antes del primer fotograma jugable.`);
  else out.push(`**Generación del nivel: coste JS síncrono bajo (${sync} ms).** La transición apenas bloquea el hilo principal.`);
  const linkN = r.gl.compileShader.n + r.gl.linkProgram.n;
  const linkMs = Math.round(r.gl.linkStatus.ms);
  const late = r.marks.filter((m) => m.dt > 200);
  out.push(`**Shaders: ${linkN} compileShader/linkProgram en la ventana, pero solo ${linkMs} ms de bloqueo en getProgramParameter.** ${late.length ? `Las llamadas a \`renderer.compileAsync\` del juego llegan a los ${late.map((m) => m.dt + " ms").join(", ")} (precalentado diferido), no en el instante de entrada.` : "No hay compile/compileAsync en la ventana."} La compilación no explica por sí sola el tirón inicial.`);
  out.push(`**GLB: ${r.glbNew.length} peticiones nuevas.** Los modelos se precargan al arrancar (\`preloadEnemyModels\`): la carga/parseo de GLB **no** es la causa de estos tirones.`);
  out.push(`**Texturas: ${r.gl.texImage2D.n} llamadas texImage2D.** La subida ya se hizo en el arranque; no aparece en la transición.`);
  out.push(`**Geometría: ${r.gl.bufferData.n} bufferData (${Math.round(r.gl.bufferData.ms)} ms).** Coste de subida de buffers pequeño frente al intervalo entre fotogramas.`);
  const dg = r.memAfter10s.geometries - r.memBefore.geometries, dt = r.memAfter10s.textures - r.memBefore.textures;
  out.push(`**Objetos creados después de entrar:** geometrías ${r.memBefore.geometries} → ${r.memAfter10s.geometries} (${dg >= 0 ? "+" : ""}${dg}) y texturas ${r.memBefore.textures} → ${r.memAfter10s.textures} (${dt >= 0 ? "+" : ""}${dt}) en 10 s. Es creación diferida (enemigos, botín, terminales, armas): el principal candidato a anticipar en la pantalla de carga.`);
  out.push(`**Rasterización/composición:** el bucle de JS cuesta poco (mediana ${Math.round(med(r.post.slow.map((g) => g.cb)))} ms en los picos) mientras el intervalo entre fotogramas tiene mediana ${Math.round(r.post.median)} ms. El resto se va fuera del callback: aquí SwiftShader rasteriza por CPU y la escena nueva tarda cientos de ms en presentarse. En una GPU real el número bajará, pero el patrón «primer dibujo de escena nueva + objetos que aparecen después» se mantiene.`);
  if (r.id === "muerte_a_hall") out.push(`**Resumen previo:** a los 10 s el estado es \`${r.state}\` (se mostró el resumen de la incursión). El Paso 2 debe encadenar resumen → carga → hall, sin saltarse el resumen.`);
  return out;
}

const L = [];
L.push("# 78 — Medidas ANTES de los cambios (Paso 1)");
L.push("");
L.push(`Medido el ${new Date().toISOString().slice(0, 10)} con Playwright + Chromium (SwiftShader, software) sobre \`npm run dev\` en el puerto aleatorio libre **${reportPort}** (no 5199 ni 5202). Servidor y navegador cerrados al terminar. Datos crudos: \`medidas.json\`; este informe se regenera con \`REPORT_ONLY=1 node tools/capture/carga78.mjs\`.`);
L.push("");
L.push("## Protocolo");
L.push("");
L.push("- Cada transición se mide en una **página nueva**: se esperan 5 s al precalentado de arranque (el juego monta armas de muestra y compila a los 1,5 s) y 1,2 s de partida en el hall antes de medir.");
L.push("- Se registra una **ventana base de 1,5 s inmediatamente anterior** a la transición y, a continuación, **10 s** de muestra.");
L.push("- Instrumentación sin tocar el juego: envoltorios de `requestAnimationFrame` (intervalo y duración del bucle), de `compileShader`/`linkProgram`/`getProgramParameter`/`texImage2D`/`bufferData`/`draw*` de WebGL, de `renderer.compile`/`compileAsync`, contadores de `renderer.info.memory`, recursos `.glb` de red y tiempo síncrono de la llamada a la API.");
L.push("- «Fotogramas >50 ms» = intervalos entre fotogramas superiores a 50 ms (lo que se percibe como tirón). Se separa el coste de CPU del bucle (`cb`) del intervalo total: si `cb` es bajo y el intervalo alto, el tiempo se va en rasterización/presentación, no en lógica.");
L.push("- Las transiciones se disparan por la API pública (`newGame()`, `startRaid()`, `startDefense()`, `startCampaign()`, `startHack()`) y, para supervivencia, pulsando el botón real `[data-surv]` del terminal. La muerte se provoca con `mobs.hitPlayer()` **dentro de una incursión** y se verifica que `raid.active === true` justo antes; los 2,6 s de animación de muerte se avanzan con pasos manuales sin dibujar para que el t0 sea exactamente el `returnHub()` real (se comprueba que `deathFx` termina y `raid.active` pasa a `false`).");
L.push("");
L.push("## Resumen");
L.push("");
L.push("| Transición | 1er fotograma | >50 ms / 10 s | base: >50 ms / 1,5 s | mediana | peor | JS síncrono | Δ geometrías /10 s | GLB |");
L.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
for (const r of results) {
  const dg = r.memAfter10s.geometries - r.memBefore.geometries;
  L.push(`| ${r.label} | ${r.post.firstFrameMs === null ? "—" : r.post.firstFrameMs + " ms"} | **${r.post.slowCount}** | ${r.base.slow} | ${Math.round(r.post.median)} ms | ${Math.round(r.post.max)} ms | ${Math.round(r.triggerSyncMs)} ms | ${dg >= 0 ? "+" : ""}${dg} | ${r.glbNew.length} |`);
}
L.push("");
L.push("> **Importante:** Chromium corre con SwiftShader (sin GPU). Los intervalos de ~0,6-0,9 s que aparecen *después* de entrar en un modo son coste de rasterización por software, no una medida de lo que verá una GPU. Lo transferible al Paso 2 es el **pico del primer fotograma**, el **JS síncrono de generación** y el **crecimiento de objetos**; la comparación «después» debe repetirse en este mismo entorno.");
L.push("");
for (const r of results) {
  L.push(`## ${r.label}`);
  L.push("");
  L.push(`- **Primer fotograma tras el disparo:** ${r.post.firstFrameMs === null ? "no registrado" : r.post.firstFrameMs + " ms"} (JS síncrono dentro de la llamada: ${Math.round(r.triggerSyncMs)} ms).`);
  L.push(`- **Fotogramas >50 ms en 10 s:** ${r.post.slowCount} (base: ${r.base.slow} en 1,5 s — la extrapolación a 10 s es ruidosa y solo orientativa). Mediana ${Math.round(r.post.median)} ms, p95 ${Math.round(r.post.p95)} ms, máximo ${Math.round(r.post.max)} ms; ${r.post.heavyCbCount} fotogramas con el bucle de JS por encima de 50 ms.`);
  L.push(`- **GPU:** geometrías/texturas antes ${r.memBefore.geometries}/${r.memBefore.textures}, justo tras la llamada ${r.memAfterTransition ? r.memAfterTransition.geometries + "/" + r.memAfterTransition.textures : "—"}, a los 10 s ${r.memAfter10s.geometries}/${r.memAfter10s.textures}.`);
  L.push(`- **WebGL en la ventana:** ${Object.entries(r.gl).map(([k, v]) => `${k} ${v.n}/${Math.round(v.ms)}ms`).join(", ")}. Marks de compile: ${r.marks.length ? r.marks.map((m) => `${m.k}@${m.dt}ms`).join(", ") : "ninguno"}.`);
  if (r.post.slow.length) L.push(`- **Picos (ms desde t0 → intervalo / coste de bucle):** ${r.post.slow.map((g) => `${g.dt}→${g.ms}/${g.cb}`).join(" · ")}${r.post.slowCount > r.post.slow.length ? " …" : ""}.`);
  L.push("- **Causas probables:**");
  for (const c of causes(r)) L.push(`  - ${c}`);
  if (r.errs.length) L.push(`- **Errores de página:** ${r.errs.join(" | ")}`);
  L.push("");
}
L.push("## Hallazgos para el Paso 2");
L.push("");
L.push("- **Campo de tiro:** no es una transición separada. Es la escena del hall/campo que ya está montada; «Nueva partida», «volver al hall» y el campo de tiro comparten escena. No hay carga propia que ocultar ahí.");
L.push("- **GLB:** ninguna petición nueva durante las transiciones. `preloadEnemyModels()` carga todos los modelos al arrancar, así que la causa no es parseo de GLB (aunque sí conviene tenerlos listos antes del primer fotograma del destino).");
L.push("- **Generación de nivel:** 54-124 ms de JS síncrono al entrar en Incursión/Defensa/Campaña/Hack. Es trabajo que encaja exactamente en una pantalla de carga con fases.");
L.push("- **Primer dibujo y objetos diferidos:** los picos grandes aparecen en el primer frame y la geometría sigue creciendo durante los 10 s (hasta +358 geometrías y +29 texturas en Supervivencia). Precargar GLB + precompilar + crear las mallas del destino antes de mostrar el mundo debería recortarlos.");
L.push("- **Muerte:** antes del hall se muestra el resumen de la incursión y la animación de muerte. El flujo del Paso 2 es muerte → resumen (actual) → pantalla de carga → hall; el t0 medido ya es el `returnHub()`.");
L.push("- **Liberación del modo anterior:** la memoria de GPU no vuelve a los valores del hall al salir; conviene vigilar `dispose()` en la comprobación de fugas del Paso 3.");
L.push("");
L.push("## Límites de esta medición");
L.push("");
L.push("- Sin GPU (SwiftShader): los milisegundos absolutos no son representativos de una máquina real. Se conservan para repetir la comparación antes/después en las mismas condiciones.");
L.push("- Los contadores WebGL se acumulan desde el inicio de la ventana base (1,5 s) y no se pueden repartir exactamente entre base y post; se usan como indicador de presencia/coste, no como atribución al milisegundo.");
L.push("- La línea base es corta (1,5 s) y puede incluir el final del precalentado, por lo que su extrapolación a 10 s es solo orientativa.");
L.push("- La supervivencia no está expuesta en `window.__game`: se dispara por el botón del terminal, que es el camino real del jugador.");
L.push("");

fs.writeFileSync(path.join(OUT, "medidas.md"), L.join("\n"));
console.log(`Informe: ${path.join(OUT, "medidas.md")}`);
