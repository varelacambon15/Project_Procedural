// Encargo 65b (rama opus/campana): jefe final «El Núcleo» con su GLB de Blender. Arranca un servidor de desarrollo
// propio (puerto 5203), juega el nivel h5 de la campaña, lleva al jugador a la sala del jefe con vida infinita y captura
// la fase 1 cerrada, la apertura a mitad, la fase 2 abierta y la fase 3. Además mide: si el modelo es el GLB (y no la
// reserva procedural), el tamaño del núcleo frente a la sala y si algún pétalo de la fase abierta atraviesa el suelo.
// Uso: node tools/capture/jefe.mjs [carpeta] [ancho] [alto]   (por defecto docs/capturas/jefe_nucleo 960 470)
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? "docs/capturas/jefe_nucleo", W = +(process.argv[3] || 960), H = +(process.argv[4] || 470);
const PORT = +(process.env.PORT || 5203), URL_ = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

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
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto(URL_); await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 }); await p.waitForTimeout(3000);

  // --- Preparación: nivel h5 con los anteriores dados por jugados, sin físicas, interfaz oculta y vida infinita ---
  await p.evaluate(() => {
    const g = window.__game; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play";
    g.php.max = g.php.value = 1e6; g.debug.manual = true;
    const c = { levels: {}, finalReward: false };
    for (const id of ["h1", "h2", "h3", "h4"]) c.levels[id] = { done: true, stars: [], bestTime: 300, runs: 1 };
    g.camp = c;
    // Caja envolvente en coordenadas de mundo de las mallas de un objeto (`filter` = nombre de malla, por expresión regular)
    const V = g.player.pos.constructor;
    window.__bb = (obj, filter) => {
      obj.updateMatrixWorld(true);
      const re = filter ? new RegExp(filter, "i") : null;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let n = 0;
      obj.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const name = (o.name || o.parent?.name || "").toLowerCase();
        if (re && !re.test(name)) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox;
        for (let i = 0; i < 8; i++) {
          const v = new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld);
          mn[0] = Math.min(mn[0], v.x); mn[1] = Math.min(mn[1], v.y); mn[2] = Math.min(mn[2], v.z);
          mx[0] = Math.max(mx[0], v.x); mx[1] = Math.max(mx[1], v.y); mx[2] = Math.max(mx[2], v.z);
        }
        n++;
      });
      return n ? { min: mn.map((x) => +x.toFixed(2)), max: mx.map((x) => +x.toFixed(2)), size: mn.map((x, i) => +(mx[i] - x).toFixed(2)), n } : null;
    };
    // El jefe, la pelea de la sala y el jugador (lo usan las utilidades de abajo)
    window.__boss = () => { const s = g.raid.states.find((x) => x.room.kind === "boss"); return { s, f: s?.coreFight, core: s?.core }; };
    // Mira al centro del núcleo desde donde esté el jugador (la cámara solo se mueve al dibujar: luego hay que dar un paso)
    window.__aim = () => {
      const { core } = window.__boss(); if (!core?.model) return;
      const bb = window.__bb(core.model.root), yc = (bb.min[1] + bb.max[1]) / 2;
      const dx = core.group.position.x - g.player.pos.x, dz = core.group.position.z - g.player.pos.z;
      g.player.yaw = Math.atan2(-dx, -dz);
      g.player.pitch = Math.atan2(yc - (g.player.pos.y + g.player.eye), Math.hypot(dx, dz));
    };
    // (los módulos dejan de disparar durante las capturas; si no, sus orbes tapan al jefe)
    window.__quiet = () => { const { f } = window.__boss(); if (f) for (const m of f.state.modules) m.fireT = 999; };
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.startCampaign("h5", 4242);
  });

  const run = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) { g.debug.noDraw = i < n - 1; g.php.value = g.php.max; g.step(1 / 60); } g.debug.noDraw = false; }, ms);
  const shot = (n) => p.screenshot({ path: `${OUT}/${n}.png` });

  // --- Sala del jefe: centro y medidas de la sala (origen de la incursión en x = 700) ---
  const room = await p.evaluate(() => {
    const g = window.__game, s = g.raid.states.find((x) => x.room.kind === "boss");
    return s ? { i: s.room.i, cx: 700 + s.room.cx, cz: s.room.cz, w: s.room.w, d: s.room.d } : null;
  });
  console.log("sala jefe", JSON.stringify(room));
  if (!room) throw new Error("h5 no tiene sala de jefe");

  // Vista desde un punto de la sala (en metros, relativo al centro del núcleo), mirando a su centro
  const view = async (ox, oz) => {
    await p.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, 0, z); g.player.vel.set(0, 0, 0); window.__aim(); }, [room.cx + ox, room.cz + oz]);
    await run(60);
  };

  await view(0, Math.min(room.d / 2 - 3, 9));
  // (entra en la sala: el jefe aparece con la reserva y, en cuanto llega el GLB, se cambia al modelo de Blender)
  await run(1200);
  await p.waitForFunction(() => { const { core } = window.__boss(); return !!core?.model?.fromGlb; }, null, { timeout: 30000 });
  await p.evaluate(() => window.__quiet());
  await run(400);

  const probe = (label) => p.evaluate((label) => {
    const { core, f } = window.__boss(), st = f.state;
    const bb = window.__bb(core.model.root), pe = window.__bb(core.model.root, "petalo");
    return {
      label, fase: st.phase, abierto: st.open, openK: +core.openK.toFixed(2), vida: +(st.hp / st.maxHp).toFixed(2),
      modulos: st.modules.map((m) => (m.alive ? "vivo" : "caído")).join(","),
      glb: { nucleo: !!core.model?.fromGlb, modulos: f.mods.map((d) => !!d?.model?.fromGlb) },
      grupoY: +core.group.position.y.toFixed(2), nucleoY: [bb.min[1], bb.max[1]], nucleo: bb.size,
      petalosY: [pe.min[1], pe.max[1]],
      modulosY: f.mods.filter(Boolean).map((d) => window.__bb(d.model.root).min[1]),
    };
  }, label);

  await view(5.5, 7);
  await shot("glb_1_fase1_cerrado");
  console.log("fase1", JSON.stringify(await probe("fase1")));

  // --- Se derriban los cuatro módulos: el núcleo se abre (a mitad: ~0,45 s de animación) ---
  await p.evaluate(() => { const { f } = window.__boss(); for (const d of f.mods) d?.damage(1e9, null, false, d.center); });
  await view(0, Math.min(room.d / 2 - 3, 9));
  await run(400);
  await shot("glb_2_abriendo");
  console.log("abriendo", JSON.stringify(await probe("abriendo")));
  await run(1600);
  await shot("glb_3_abierto");

  // --- Fase 2: la vida baja del 66 % (el núcleo se queda abierto y baja) ---
  await p.evaluate(() => {
    const { core, f } = window.__boss(); const want = f.state.maxHp * 0.6;
    core.damage(core.health - want, null, false, core.center);
  });
  await run(900); await p.evaluate(() => window.__quiet());
  await shot("glb_4_fase2");
  console.log("fase2", JSON.stringify(await probe("fase2")));

  // --- Fase 3: por debajo del 33 % vuelven dos módulos ---
  await p.evaluate(() => {
    const { core, f } = window.__boss(); const want = f.state.maxHp * 0.25;
    core.damage(core.health - want, null, false, core.center);
  });
  await run(2000); await p.evaluate(() => window.__quiet()); await run(300);
  await shot("glb_5_fase3");
  console.log("fase3", JSON.stringify(await probe("fase3")));

  // Lateral y de cerca del núcleo abierto (para juzgar la escala contra la sala y el suelo)
  await view(6.5, 4.5); await shot("glb_6_lateral");
  await view(0, 4.2); await shot("glb_7_cerca");

  console.log(JSON.stringify({ room, errs: errs.slice(0, 8) }));
} finally {
  try { await b?.close(); } catch { /* ya cerrado */ }
  stop();
}
