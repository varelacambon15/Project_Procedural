// Encargo 72b (rama opus/campana): capturas de los soldados y humanoides GLB (encargos 71/71b/72). Genera un ejemplar
// de cada tipo humanoide delante de la cámara a 6 m y captura a 960×470 y 1280×720; más uno muerto con ragdoll
// (física, encargo 70) y otro desmembrado de un tiro en la cabeza. Sirve de referencia visual de la integración.
// Uso: node tools/capture/soldados72.mjs [carpeta]   (por defecto docs/capturas/soldados72)
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "docs/capturas/soldados72";
const PORT = +(process.env.PORT || 5203), URL_ = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

// (copias exactas de los `Kind` de src/game/dummies.ts para las 7 variantes humanoides del encargo; `KINDS` no está
//  expuesto en window.__game. Si cambia la tabla de dummies.ts, actualizar aquí.)
const KINDS = {
  basic: { key: "basic", health: 300, level: 10, cy: 1.08, top: 1.91 },
  small: { key: "small", health: 150, level: 8, scale: 0.72, cy: 1.05, top: 1.85 },
  large: { key: "large", health: 1600, level: 14, scale: 1.4, cy: 1.1, top: 1.95 },
  sturdy: { key: "sturdy", health: 750, level: 12, scale: 1.04, cy: 1.1, top: 1.95 },
  elite: { key: "elite", health: 1400, level: 15, scale: 1.08, cy: 1.09, top: 1.93 },
  caster: { key: "caster", health: 420, level: 12, scale: 0.95, cy: 1.08, top: 1.91 },
  boss: { key: "boss", health: 7000, level: 20, scale: 1.7, boss: true, cy: 1.32, top: 2.33 },
};
const DIST = 6;

/** Quien escuche en el puerto del guion (restos de una ejecución anterior): se cierra para no reutilizarlo por error. */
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

// --- Servidor de desarrollo propio (en segundo plano; se cierra al acabar, también si algo falla) ---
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

let b;
try {
  await up();
  b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 960, height: 470 } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto(URL_); await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 }); await p.waitForTimeout(3000);

  // --- Preparación: campo de tiro en modo manual, sin interfaz, vida infinita y física activa (para el ragdoll) ---
  await p.evaluate((dist) => {
    const DIST = dist;
    const g = window.__game;
    g.setSetting("physics", true);
    g.newGame(); g.start.close(); g.state = "play";
    g.php.max = g.php.value = 1e6; g.debug.manual = true;
    const d0 = g.dummies[0]; // (utilidades colgadas de un muñeco real: clase, overlay de barras y callback de daño)
    window.__Dummy = d0.constructor;
    window.__bars = d0.bar.parentElement;
    window.__onDamage = d0.onDamage;
    // Crea un muñeco del tipo `k` en `pos` y lo deja en la lista viva (lo actualiza el bucle con g.step)
    window.__mk = (k, pos) => {
      const d = new window.__Dummy(k, `${k.key}-cap`, pos, window.__bars, window.__onDamage);
      window.__game.dummies.push(d); window.__game.scene.add(d.group);
      return d;
    };
    // Lo quita de la escena y de la lista (sin esperar a que se funda)
    window.__rm = (d) => {
      d.gone = true; d.group.removeFromParent(); d.bar.remove();
      const l = window.__game.dummies, i = l.indexOf(d); if (i >= 0) l.splice(i, 1);
    };
    // Vacía el campo de tiro: se quedan solo los ejemplares que genera el guion
    for (const d of [...window.__game.dummies]) window.__rm(d);
    // Sitio de tiro: la línea del campo (rangePt(0,0) en mundo) mirando hacia abajo del campo (+Z, yaw π);
    // el ejemplar va DIST delante, de cara al jugador, y la cámara apunta a su pecho
    const PZ = g.world.rangePt(0, 0).z;
    window.__place = (k) => {
      const g = window.__game, V = g.player.pos.constructor;
      g.player.pos.set(0, 0, PZ); g.player.vel.set(0, 0, 0);
      const chest = (k.cy ?? 1.1) * (k.scale ?? 1);
      g.player.yaw = Math.PI; g.player.pitch = Math.atan2(chest - g.player.eye, DIST);
      const d = window.__mk(k, new V(0, 0, PZ + DIST));
      d.group.rotation.y = Math.PI;
      return d;
    };
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
  }, DIST);
  // (la capa de física se importa desde physicsTick, que solo corre dentro de g.step: hay que dar pasos
  //  para que arranque la importación, y luego esperar a que el wasm de Rapier esté listo)
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 30; i++) { g.php.value = g.php.max; g.step(1 / 60); } });
  await p.waitForFunction(() => !!window.__phys, null, { timeout: 60000 });

  const run = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) { g.debug.noDraw = i < n - 1; g.php.value = g.php.max; g.step(1 / 60); } g.debug.noDraw = false; }, ms);
  const vp = async (w, h) => { await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => window.dispatchEvent(new Event("resize"))); };
  const glbReady = () => p.waitForFunction(() => { const d = window.__game.dummies.at(-1); return !!d && !!d.model && d.model.fromGlb && d.model.humanoid; }, null, { timeout: 30000 }).then(() => true).catch(() => false);

  // --- Un ejemplar de cada tipo, de cara y a 6 m, en las dos resoluciones ---
  // (los Kind se cuelgan en window: es la copia literal de dummies.ts de arriba, ya serializada)
  await p.evaluate((K) => { window.__KINDS = K; }, KINDS);
  const ok = {};
  for (const key of Object.keys(KINDS)) {
    await p.evaluate((key) => { window.__place(window.__KINDS[key]); }, key);
    const glb = await glbReady();
    await run(500);
    await p.screenshot({ path: `${OUT}/${key}_960x470.png` });
    await vp(1280, 720); await run(33);
    await p.screenshot({ path: `${OUT}/${key}_1280x720.png` });
    await vp(960, 470);
    await p.evaluate((key) => { const d = window.__game.dummies.find((x) => x.id === `${key}-cap`); if (d) window.__rm(d); }, key);
    ok[key] = glb;
  }
  console.log("glb por tipo:", JSON.stringify(ok));

  // --- Ragdoll: un básico muerto de un disparo (la capa física lo convierte en ragdoll, encargo 70) ---
  await p.evaluate(() => { window.__place(window.__KINDS.basic); });
  await glbReady(); await run(300);
  // (impacto desde detrás del pecho: el cuerpo cae hacia atrás, sin tapar la vista)
  await p.evaluate(() => {
    const g = window.__game, V = g.player.pos.constructor, d = g.dummies.find((x) => x.id === "basic-cap");
    d.damage(1e6, null, true, new V(0, d.kind.cy ?? 1.1, d.group.position.z + 0.5));
  });
  await run(1300);
  await p.screenshot({ path: `${OUT}/ragdoll_960x470.png` });
  await vp(1280, 720); await run(33);
  await p.screenshot({ path: `${OUT}/ragdoll_1280x720.png` });
  await vp(960, 470);
  await p.evaluate(() => { const d = window.__game.dummies.find((x) => x.id === "basic-cap"); if (d) window.__rm(d); });

  // --- Desmembramiento en píxeles: tiro en la cabeza de un élite (la pieza arrancada sale volando) ---
  await p.evaluate(() => { window.__place(window.__KINDS.elite); });
  await glbReady(); await run(200);
  await p.evaluate(() => {
    const g = window.__game, V = g.player.pos.constructor, d = g.dummies.find((x) => x.id === "elite-cap");
    const at = new V(); (d.model.rig.get("mov_cabeza") ?? d.model.root).getWorldPosition(at);
    d.dismember("head", at);
  });
  await run(280); // (el trozo aún vuela; el muñón cian ya se ve)
  await p.screenshot({ path: `${OUT}/desmembrado_960x470.png` });
  await vp(1280, 720); await run(33);
  await p.screenshot({ path: `${OUT}/desmembrado_1280x720.png` });

  console.log(JSON.stringify({ out: OUT, errs: errs.slice(0, 8) }));
} finally {
  try { await b?.close(); } catch { /* ya cerrado */ }
  stop();
}
