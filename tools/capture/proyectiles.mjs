// Encargo 69: capturas de los proyectiles enemigos contra la geometría (orbe que choca con una columna, francotirador
// tras una columna que no dispara y láser cortado por la columna). Playwright no está instalado en el repo, así que se
// conduce el Chromium de respaldo de Playwright por CDP (sin dependencias nuevas).
// Uso: node tools/capture/proyectiles.mjs <carpeta> [ancho] [alto]   (con el servidor de Vite ya levantado)
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const OUT = process.argv[2] ?? "docs/capturas/proyectiles", W = +(process.argv[3] || 960), H = +(process.argv[4] || 470);
const PORT = 9333, URLGAME = process.env.URL ?? "http://localhost:5202/";
const CHROME = process.env.CHROME ?? join(process.env.LOCALAPPDATA, "ms-playwright", "chromium-1255", "chrome-win64", "chrome.exe");
mkdirSync(OUT, { recursive: true });

const prof = mkdtempSync(join(tmpdir(), "pgcap-"));
const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, `--window-size=${W},${H}`,
  "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-first-run", "--no-default-browser-check", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* (aún arrancando) */ }
    await sleep(250);
  }
  throw new Error("Chromium no ha abierto el puerto de depuración");
}

class CDP {
  constructor(url) { this.id = 0; this.wait = new Map(); this.logs = []; this.ws = new WebSocket(url); this.ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.method === "Runtime.exceptionThrown") this.logs.push(String(m.params.exceptionDetails.text)); if (m.id && this.wait.has(m.id)) { this.wait.get(m.id)(m); this.wait.delete(m.id); } }); }
  open() { return new Promise((res, rej) => { this.ws.addEventListener("open", res, { once: true }); this.ws.addEventListener("error", rej, { once: true }); }); }
  send(method, params = {}) { const id = ++this.id; return new Promise((res, rej) => { this.wait.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "error en la página");
    return r.result.value;
  }
}

const cdp = new CDP(await target()); await cdp.open();
await cdp.send("Page.enable"); await cdp.send("Runtime.enable");
await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await cdp.send("Page.navigate", { url: URLGAME });
for (let i = 0; i < 240; i++) { if (await cdp.eval("!!window.__game").catch(() => false)) break; await sleep(500); }
if (!(await cdp.eval("!!window.__game"))) throw new Error("el juego no ha arrancado");
await sleep(3000);

const shot = async (name) => {
  const r = await cdp.send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: W, height: H, scale: 1 }, captureBeyondViewport: false });
  const buf = Buffer.from(r.data, "base64");
  writeFileSync(join(OUT, `${W}x${H}_${name}.png`), buf);
  console.log("captura", `${W}x${H}_${name}.png`, buf.length, "B");
};
const run = (ms, draw = false) => cdp.eval(`(() => { const g = window.__game, n = Math.max(1, Math.round(${ms} / (1000 / 60))); for (let i = 0; i < n; i++) { g.debug.noDraw = ${!draw} && i < n - 1; g.step(1 / 60); } g.debug.noDraw = false; return n; })()`);
/** Avanza hasta que se cumpla la condición (como mucho `ms`). */
const until = async (cond, ms = 6000) => { for (let t = 0; t < ms; t += 100) { if (await cdp.eval(cond)) return t; await run(100); } return -1; };
const spawnFoe = (kind, x, z, yaw) => cdp.eval(`(() => { const g = window.__game, V = g.player.pos.constructor; const d = g.waves.spawnAt(${JSON.stringify(kind)}, new V(${x}, 0, ${z})); d.group.rotation.y = ${yaw}; window.__demo = d; return { needsLos: d.needsLos, range: d.chase?.range, kind: d.kind.key }; })()`);

// --- Escenario: la sala de la arena. Las columnas de luz están a x = ±28,8; z = −15,5 / −39,5 / −63,5 (cajas de 1,4 m
// de lado y 9 m de alto). Jugador al sur de la columna de z = −39,5 y tirador al norte: la columna queda entre los dos.
await cdp.eval(`(() => {
  const g = window.__game; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play";
  const st = document.createElement("style"); st.textContent = "body > *:not(canvas):not(#bars){visibility:hidden !important} canvas{visibility:visible !important}"; document.head.appendChild(st);
  g.arena.set({ accent: 0xe07a2a, covers: [] }, false); // (sin coberturas al azar: el escenario es determinista)
  g.player.pos.set(27.9, 0, -34); g.player.vel.set(0, 0, 0); g.player.yaw = -0.16; g.player.pitch = -0.02;
  g.debug.manual = true; return true; })()`);
await run(600);

console.log("francotirador", JSON.stringify(await spawnFoe("sniper", 28.8, -47, 0)));
await cdp.eval("window.__demo.chase.speed = 0"); // (quieto: se aísla la condición de disparo de la de flanquear)
const hp0 = await cdp.eval("+window.__game.php.value.toFixed(1)");
await run(4500); // (4,5 s a cubierto: con línea de visión ya habría disparado)
let st = await cdp.eval(`(() => { const g = window.__game; return { aims: g.waves.aims.length, orbs: g.waves.orbs.length, hp: +g.php.value.toFixed(1), pos: window.__demo.group.position.toArray().map((v) => +v.toFixed(2)) }; })()`);
console.log(`tras 4,5 s a cubierto (hp ${hp0} → ${st.hp}):`, JSON.stringify(st));
await shot("1_francotirador_tras_columna_no_dispara");

// (asoma a la vista: ahora sí enciende el láser de aviso y acaba disparando)
await cdp.eval(`(() => { const g = window.__game; g.php.value = g.php.max; g.player.pos.set(22.5, 0, -34); return true; })()`);
const aimT = await until("window.__game.waves.aims.some((a) => a.d === window.__demo)", 6000);
st = await cdp.eval(`(() => { const g = window.__game, a = g.waves.aims.find((x) => x.d === window.__demo), p = g.player.pos.clone(); p.y += 1.4; return { tras: ${aimT}, laser: !!a, len: a ? +a.line.scale.z.toFixed(2) : 0, distancia: +window.__demo.center.distanceTo(p).toFixed(2) }; })()`);
console.log("con línea de visión:", JSON.stringify(st));
console.log("  cajas en el segmento tirador→jugador:", JSON.stringify(await cdp.eval(`(() => { const g = window.__game, V = g.player.pos.constructor, a = window.__demo.center.clone(), b = g.player.pos.clone(); b.y += 1.4; const lo = new V(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.min(a.z, b.z)), hi = new V(Math.max(a.x, b.x), Math.max(a.y, b.y), Math.max(a.z, b.z)); const box = new g.world.colliders[0].constructor(lo, hi); return g.world.colliders.filter((x) => x.intersectsBox(box)).map((x) => [x.min.toArray().map((v) => +v.toFixed(1)), x.max.toArray().map((v) => +v.toFixed(1))]); })()`)));
const controlT = await until("window.__game.waves.orbs.length > 0", 3000);
console.log("control: con línea de visión dispara (orbe en vuelo a los", controlT, "ms)");

// (vuelve a esconderse: francotirador nuevo, a la vista, y se oculta con el láser ya encendido)
await cdp.eval(`(() => { const g = window.__game; for (const d of g.waves.list) d.damage(1e9, null, false, d.center); window.__demo = null; g.php.value = g.php.max; return true; })()`);
await run(400);
await spawnFoe("sniper", 28.8, -47, 0);
await cdp.eval("window.__demo.chase.speed = 0");
console.log("tras ocultarse, láser:", await until("window.__game.waves.aims.some((a) => a.d === window.__demo)", 6000));
await cdp.eval(`(() => { const g = window.__game; g.player.pos.set(27.9, 0, -34); return true; })()`);
await run(100);
st = await cdp.eval(`(() => { const g = window.__game, a = g.waves.aims.find((x) => x.d === window.__demo), p = g.player.pos.clone(); p.y += 1.4; const from = window.__demo.center; return a ? { laserLen: +a.line.scale.z.toFixed(2), distanciaAlJugador: +from.distanceTo(p).toFixed(2), caraDeLaColumna: +Math.hypot(from.x - 28.8, from.z + 40.2).toFixed(2) } : { laser: false }; })()`);
console.log("oculto a media puntería:", JSON.stringify(st));
await run(1600);
st = await cdp.eval(`(() => { const g = window.__game; return { orbs: g.waves.orbs.length, hp: +g.php.value.toFixed(1) }; })()`);
console.log("tras resolverse la puntería a cubierto:", JSON.stringify(st), "(hp inicial " + hp0 + ")");

// (orbe contra la columna: se fuerza al lanzador a disparar a través de ella y el jugador se aparta en el último
// momento: así se ve el impacto de lado, no desde detrás del propio orbe)
await cdp.eval(`(() => { const g = window.__game; for (const d of g.waves.list) d.damage(1e9, null, false, d.center); window.__demo = null; g.php.value = g.php.max; g.player.pos.set(27.9, 0, -34); g.player.yaw = -0.16; return true; })()`);
await run(400);
console.log("lanzador", JSON.stringify(await spawnFoe("caster", 28.8, -47, 0)));
await cdp.eval("window.__demo.needsLos = false");
let impact = null;
for (let i = 0; i < 120; i++) {
  await run(50);
  const s2 = await cdp.eval(`(() => { const g = window.__game, o = g.waves.orbs[0]; return { puffs: g.waves.puffs.length, z: o ? +o.mesh.position.z.toFixed(2) : null }; })()`);
  if (s2.puffs) { impact = s2; break; }
  if (s2.z !== null && s2.z > -42.6) { // (el orbe está a punto de llegar: el jugador se aparta para verlo de lado)
    await cdp.eval(`(() => { const g = window.__game; g.player.pos.set(24.6, 0, -34); g.player.yaw = -0.62; return true; })()`);
  }
}
const stD = await cdp.eval(`(() => { const g = window.__game; return { chispazos: g.waves.puffs.length, orbes: g.waves.orbs.length, hp: +g.php.value.toFixed(1) }; })()`);
console.log("orbe contra la columna:", JSON.stringify({ ...impact, ...stD }));
await run(17, true); // (un fotograma dibujado con el chispazo)
await shot("2_orbe_impacta_en_la_columna");

console.log("errores de página:", JSON.stringify(cdp.logs.slice(0, 5)));
cdp.ws.close(); chrome.kill();
