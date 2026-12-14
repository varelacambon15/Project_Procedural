// Atrezo del escenario (rama sonnet/atrezo): arranca un servidor propio en el puerto 5262 (se cierra al acabar), saca
// la hoja de contacto del catálogo completo (dos variantes de cada objeto) y cuatro salas generadas —incursión por
// tema— en docs/capturas/atrezo/. Uso: node tools/capture/atrezo.mjs [carpeta] [ancho] [alto]
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
const req = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = req("playwright")); }
catch { ({ chromium } = req("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright")); }
const OUT = process.argv[2] ?? "docs/capturas/atrezo", W = +(process.argv[3] || 1280), H = +(process.argv[4] || 720);
const PORT = +(process.env.PORT || 5262), URL_ = `http://localhost:${PORT}/`;
const ROOMS = (process.env.ROOMS ? process.env.ROOMS.split(",").map((s) => s.trim()) : ["datahall", "mess", "freight", "glitch", "trial", "reactorcore"]);
const THEMES = { datahall: "datacore", mess: "labyrinth", freight: "foundry", glitch: "arena", trial: "arena", reactorcore: "reactor", medbay: "biolab", greenhouse: "biolab", pipes: "reactor", shelf: "archive" };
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
    g.debug.manual = true; g.debug.noGun = true;
  });
  const step = (ms) => p.evaluate((ms) => { const g = window.__game, n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) g.step(1 / 60); }, ms);

  // 1. Hoja de contacto: los 32 objetos, dos variantes cada uno, sobre una tarima oscura lejos del complejo. Cuatro capturas.
  const PART = process.argv[5] ?? process.env.PART ?? "all";
  if (PART === "all" || PART === "sheets") await p.evaluate(() => { window.__game.renderer.toneMappingExposure = 1.35; });
  if (PART === "all" || PART === "sheets") for (const part of [0, 1, 2, 3]) {
    await p.evaluate((part) => {
      const g = window.__game; g.propSheet(part);
      g.player.pos.set(2000, 0, 2015); g.player.vel.set(0, 0, 0); g.player.yaw = 0; g.player.pitch = -0.10;
    }, part);
    await step(400);
    await p.screenshot({ path: `${OUT}/hoja_contacto_${part + 1}.png`, timeout: 240000, animations: "disabled" });
    console.log(JSON.stringify({ hoja: part + 1 }));
  }
  await p.evaluate(() => { window.__game.renderer.toneMappingExposure = 1; });

  // 2. Cuatro salas generadas por tema (vista desde la puerta).
  const shot = async (style, tag) => {
    const at = await p.evaluate(([style, theme]) => {
      const g = window.__game;
      g.raid.start(4242, { rooms: 6, difficulty: 1, theme });
      const m = g.raid.map, r = m.rooms.find((x) => x.style === style && x.kind !== "start") ?? m.rooms.find((x) => x.kind === "fight");
      if (!r) return { missing: true, styles: m.rooms.map((x) => [x.i, x.kind, x.style]) };
      const cx = 700 + r.cx, cz = r.cz;
      let sd = null;
      for (const c of m.corridors) {
        if (c.a !== r.i && c.b !== r.i) continue;
        if (c.sides) sd = c.sides[c.a === r.i ? 0 : 1];
        else { const o = m.rooms[c.a === r.i ? c.b : c.a], dx = o.cell[0] - r.cell[0], dz = o.cell[1] - r.cell[1]; sd = dz > 0 ? "n" : dz < 0 ? "s" : dx > 0 ? "e" : "w"; }
        break;
      }
      // Vista desde dentro, 5 m pasado el umbral y algo escorada: se ve la pared de enfrente con su atrezo, sin el jamb.
      if (sd === "n") { g.player.pos.set(cx + 2, 0, cz + r.d / 2 - 5); g.player.yaw = 0; }
      else if (sd === "s") { g.player.pos.set(cx - 2, 0, cz - r.d / 2 + 5); g.player.yaw = Math.PI; }
      else if (sd === "e") { g.player.pos.set(cx + r.w / 2 - 5, 0, cz + 2); g.player.yaw = Math.PI / 2; }
      else { g.player.pos.set(cx - r.w / 2 + 5, 0, cz - 2); g.player.yaw = -Math.PI / 2; }
      g.player.pitch = -0.05;
      return { i: r.i, style: r.style, side: sd, w: r.w, d: r.d, h: r.h, props: r.props?.length ?? 0, covers: r.covers.length };
    }, [style, THEMES[style] ?? "nexus"]);
    if (!at || at.missing) { console.log(`SIN SALA ${style}`, JSON.stringify(at)); return; }
    await step(600);
    await p.screenshot({ path: `${OUT}/${style}_${tag}.png`, timeout: 240000, animations: "disabled" });
    console.log(JSON.stringify({ style, tag, ...at }));
  };
  for (const style of PART === "all" || PART === "rooms" ? ROOMS.slice(0, 4) : []) await shot(style, "puerta");
  // 2b. Close-up de la pieza grande de cada sala (la que debe reconocer la ambientación).
  const BIG = { datahall: "server", mess: "shelf", freight: "minecart", glitch: "barricade" };
  const shotBig = async (style) => {
    const at = await p.evaluate(([style, id, theme]) => {
      const g = window.__game, m = (g.raid.start(4242, { rooms: 6, difficulty: 1, theme }), g.raid.map);
      const r = m.rooms.find((x) => x.style === style && x.kind !== "start") ?? m.rooms.find((x) => x.kind === "fight");
      const props = r?.props ?? [];
      const p = props.find((q) => q.id === id) ?? props.slice().sort((a, b) => Math.hypot(a.x - r.cx, a.z - r.cz) - Math.hypot(b.x - r.cx, b.z - r.cz)).reverse()[0];
      if (!p) return null;
      const dx = r.cx - p.x, dz = r.cz - p.z, L = Math.hypot(dx, dz) || 1;
      g.player.pos.set(700 + p.x + (dx / L) * 3.6, 0, p.z + (dz / L) * 3.6);
      g.player.vel.set(0, 0, 0);
      const vx = p.x - g.player.pos.x + 700, vz = p.z - g.player.pos.z;
      g.player.yaw = Math.atan2(-vx, -vz); g.player.pitch = -0.06;
      return { style, id: p.id, n: props.length };
    }, [style, BIG[style] ?? "", THEMES[style] ?? "nexus"]);
    if (!at) { console.log("SIN PIEZA", style); return; }
    await step(400);
    await p.screenshot({ path: `${OUT}/${style}_pieza.png`, timeout: 240000, animations: "disabled" });
    console.log(JSON.stringify({ pieza: at }));
  };
  for (const style of PART === "all" || PART === "rooms" ? ROOMS.slice(0, 4) : []) await shotBig(style);

  // 3. Extra: una sala de nodo por modo (hackeo, pozo), para ver el atrezo propio de cada ambientación.
  const shotNode = async (mode) => {
    const at = await p.evaluate((mode) => {
      const g = window.__game;
      g.raid.startNode(9090, "fight", [], 0, 1, false, false, false, mode);
      const room = g.raid.map.rooms[1];
      g.player.pos.set(700 + room.cx, 0, room.cz - room.d / 2 + 5);
      g.player.vel.set(0, 0, 0); g.player.yaw = Math.PI; g.player.pitch = -0.05;
      return { mode, props: room.props?.length ?? 0, w: room.w, d: room.d, covers: room.covers.length };
    }, mode);
    await step(600);
    await p.screenshot({ path: `${OUT}/modo_${mode}.png`, timeout: 240000, animations: "disabled" });
    console.log(JSON.stringify({ nodo: at }));
  };
  for (const mode of PART === "all" || PART === "modes" ? ["hack", "shaft"] : []) await shotNode(mode);
  console.log(JSON.stringify({ errs: errs.slice(0, 8) }));
} finally {
  if (b) await b.close();
  stop();
}
