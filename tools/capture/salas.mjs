// Salas temáticas nuevas (rama sonnet/salas): arranca un servidor propio en el puerto 5250 (se cierra al acabar),
// fuerza cada sala con raid.start({ forceStyle }) y guarda una vista desde la puerta y otra desde una esquina en
// docs/capturas/salas/. Uso: node tools/capture/salas.mjs [carpeta] [ancho] [alto]
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
const req = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = req("playwright")); }
catch { ({ chromium } = req("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright")); }
const OUT = process.argv[2] ?? "docs/capturas/salas", W = +(process.argv[3] || 960), H = +(process.argv[4] || 470);
const PORT = +(process.env.PORT || 5250), URL_ = `http://localhost:${PORT}/`;
const STYLES = (process.env.STYLES ? process.env.STYLES.split(",").map((s) => s.trim()) : ["trial", "medbay", "reactorcore", "freight", "greenhouse", "mess", "pipes", "datahall", "glitch"]);
mkdirSync(OUT, { recursive: true });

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
  await p.goto(URL_, { waitUntil: "domcontentloaded", timeout: 120000 }); await p.waitForFunction(() => !!window.__game, null, { timeout: 180000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const g = window.__game; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play";
    const st = document.createElement("style"); st.textContent = "body > *:not(canvas):not(#bars){visibility:hidden !important} canvas{visibility:visible !important}"; document.head.appendChild(st);
    g.debug.manual = true;
  });
  const step = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) g.step(1 / 60); }, ms);
  const shot = async (style, tag, from) => {
    const at = await p.evaluate(([style, from]) => {
      const g = window.__game;
      g.raid.start(4242, { rooms: 6, difficulty: 0, forceStyle: style });
      const m = g.raid.map, r = m.rooms.find((x) => x.style === style);
      if (!r) return { missing: true, styles: m.rooms.map((x) => [x.i, x.kind, x.style]) };
      const cx = 700 + r.cx, cz = r.cz;
      let sd = null;
      for (const c of m.corridors) {
        if (c.a !== r.i && c.b !== r.i) continue;
        if (c.sides) sd = c.sides[c.a === r.i ? 0 : 1];
        else { const o = m.rooms[c.a === r.i ? c.b : c.a], dx = o.cell[0] - r.cell[0], dz = o.cell[1] - r.cell[1]; sd = dz > 0 ? "n" : dz < 0 ? "s" : dx > 0 ? "e" : "w"; }
        break;
      }
      if (from === "door" && sd) {
        const inset = 1.5;
        if (sd === "n") { g.player.pos.set(cx, 0, cz + r.d / 2 - inset); g.player.yaw = 0; }
        else if (sd === "s") { g.player.pos.set(cx, 0, cz - r.d / 2 + inset); g.player.yaw = Math.PI; }
        else if (sd === "e") { g.player.pos.set(cx + r.w / 2 - inset, 0, cz); g.player.yaw = Math.PI / 2; }
        else { g.player.pos.set(cx - r.w / 2 + inset, 0, cz); g.player.yaw = -Math.PI / 2; }
      } else {
        g.player.pos.set(cx - r.w / 2 + 1.6, 0, cz - r.d / 2 + 1.6);
        g.player.yaw = Math.atan2(-(r.w / 2 - 1.6), -(r.d / 2 - 1.6));
      }
      g.player.pitch = -0.03;
      return { i: r.i, side: sd, w: r.w, d: r.d, h: r.h, covers: r.covers.length, deco: r.deco?.length ?? 0 };
    }, [style, from]);
    if (!at || at.missing) { console.log(`SIN SALA ${style}`, JSON.stringify(at)); return; }
    await step(500);
    await p.screenshot({ path: `${OUT}/${style}_${tag}.png`, timeout: 120000, animations: "disabled" });
    console.log(JSON.stringify({ style, tag, ...at }));
  };
  for (const style of STYLES) {
    await shot(style, "puerta", "door");
    await shot(style, "esquina", "corner");
  }
  console.log(JSON.stringify({ errs: errs.slice(0, 8) }));
} finally {
  if (b) await b.close();
  stop();
}