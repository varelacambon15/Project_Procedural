// Auditoria enemigos 15-12 (entrega B): capturas por CDP puro, sin playwright ni cambios en el juego.
// Lanza chrome headless (swiftshader), espera window.__game, inyecta __audit y dispara 1280x720 por tipo/estado.
// Uso (en remoto): node tools\audit\cdp-capture-15-12.mjs [--url http://127.0.0.1:5211/] [--port 9333]
//   [--out C:\Github\PP-enemigos\capturas\enemigos] [--kinds small,basic] [--states reposo,caminar,ataque,impacto,aturdido,muerte]
//   [--force] [--chrome <exe>] [--kill]
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const A = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) { const n = a.slice(2); A[n] = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true; }
}
const URL = A.url || "http://127.0.0.1:5211/";
const PORT = +(A.port || 9333);
const OUT = A.out || "C:\\Github\\PP-enemigos\\capturas\\enemigos";
const ALL_KINDS = ["small", "basic", "large", "sturdy", "elite", "boss", "caster", "warden", "drone", "spider", "roller", "turret", "hound", "repairer", "sentinel", "gunroller", "bomber", "swarmling", "pylon", "mech", "core", "carrion", "butcher", "overcharge", "polymorph", "nodule", "condenser", "mirror", "coremod", "guardian", "gunner", "sniper", "medic", "commander", "glitch"];
const ALL_STATES = ["reposo", "caminar", "ataque", "impacto", "aturdido", "muerte"];
const kinds = A.kinds ? String(A.kinds).split(",") : ALL_KINDS;
const states = A.states ? String(A.states).split(",") : ALL_STATES;
const MAN = path.join(OUT, "manifiesto-captura.json");
fs.mkdirSync(OUT, { recursive: true });

function log(s) { console.log(new Date().toISOString().slice(11, 19) + " " + s); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- chrome ----------
function findChrome() {
  const c = [];
  if (A.chrome) c.push(A.chrome);
  const ms = process.env.LOCALAPPDATA + "\\ms-playwright";
  try {
    for (const d of fs.readdirSync(ms)) {
      if (/^chromium(_headless_shell)?-\d+$/.test(d)) {
        for (const sub of ["chrome-headless-shell-win64", "chrome-win64", "chrome-win"]) {
          for (const exe of ["chrome-headless-shell.exe", "headless_shell.exe", "chrome.exe"]) {
            c.push(path.join(ms, d, sub, exe));
          }
        }
      }
    }
  } catch {}
  c.push("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe");
  for (const p of c) if (p && fs.existsSync(p)) return p;
  throw new Error("sin chrome: " + c.join(" | "));
}
async function cdpAlive() { try { const r = await fetch("http://127.0.0.1:" + PORT + "/json/version", { signal: AbortSignal.timeout(2000) }); return r.ok; } catch { return false; } }
function launchChrome(exe) {
  const udd = path.join(process.env.TEMP, "cap-chrome-" + PORT);
  const args = ["--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--window-size=1280,720",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--user-data-dir=" + udd,
    "--no-first-run", "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows"];
  if (/chrome\.exe$/i.test(exe)) args.push("--headless=new");
  const p = spawn(exe, [...args, URL], { detached: true, stdio: "ignore", windowsHide: true });
  fs.writeFileSync(path.join(OUT, ".chrome.pid"), String(p.pid));
  log("chrome pid " + p.pid + " " + exe);
}
function killChrome() {
  const f = path.join(OUT, ".chrome.pid");
  if (!fs.existsSync(f)) return;
  const pid = fs.readFileSync(f, "utf8").trim();
  try { spawnSync("taskkill", ["/F", "/T", "/PID", pid], { stdio: "ignore" }); log("chrome " + pid + " cerrado"); } catch {}
  fs.rmSync(f);
}
import { spawnSync } from "node:child_process";

// ---------- CDP minimo ----------
let ws, mid = 0;
const pend = new Map();
function send(method, params) {
  return new Promise((res, rej) => {
    const id = ++mid;
    pend.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
}
async function evalJs(expr, awaitP = true) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: awaitP });
  if (r.exceptionDetails) throw new Error("EXC: " + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 400));
  return r.result.value;
}
async function connect() {
  for (let t = 0; t < 30; t++) {
    try {
      const l = await (await fetch("http://127.0.0.1:" + PORT + "/json/list", { signal: AbortSignal.timeout(3000) })).json();
      const pg = l.find((x) => x.type === "page" && /^http/.test(x.url));
      if (pg) {
        ws = new WebSocket(pg.webSocketDebuggerUrl);
        await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
        ws.onmessage = (ev) => {
          const m = JSON.parse(ev.data);
          if (m.id && pend.has(m.id)) { const q = pend.get(m.id); pend.delete(m.id); m.error ? q.rej(new Error(m.error.message)) : q.res(m.result); }
        };
        ws.onclose = () => { for (const q of pend.values()) q.rej(new Error("ws cerrado")); };
        return pg;
      }
    } catch {}
    await sleep(1000);
  }
  throw new Error("sin target page en :" + PORT);
}
async function screenshot(file) {
  const r = await send("Page.captureScreenshot", { format: "png" });
  fs.writeFileSync(file, Buffer.from(r.data, "base64"));
  return fs.statSync(file).size;
}

// ---------- codigo de pagina (sin backticks ni interpolacion dentro) ----------
const PAGE = String.raw`
window.__audit = (function () {
  var g = null, V = null, cam = null, d = null;
  var PRO = { drone: 1, spider: 1, roller: 1, turret: 1, pylon: 1, nodule: 1, condenser: 1 };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function step(n) { g.debug.manual = true; g.debug.noDraw = true; for (var i = 0; i < n; i++) g.step(1 / 60); }
  function clear() {
    try { g.waves.stop(); } catch (e) {}
    for (var i = g.dummies.length - 1; i >= 0; i--) { var x = g.dummies[i]; try { g.scene.remove(x.group); if (x.bar && x.bar.remove) x.bar.remove(); } catch (e) {} }
    g.dummies.length = 0;
  }
  function freeze() {
    var c = d.chase; if (!c) return;
    c.cd = 1e9; c.speed = 0; c.range = 0.01;
    var p = d.group.position; c.target = function () { return p; };
  }
  function aimNow() {
    var c0 = d.center.clone();
    var pr = { x: 9, y: 9 };
    for (var it = 0; it < 3; it++) {
      g.player.applyCamera(cam, 0); cam.updateMatrixWorld(true);
      var dx = c0.x - cam.position.x, dz = c0.z - cam.position.z, dy = c0.y - cam.position.y;
      g.player.yaw = Math.atan2(-dx, -dz);
      g.player.pitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));
      g.player.applyCamera(cam, 0); cam.updateMatrixWorld(true);
      var q = c0.clone().project(cam); pr = { x: +q.x.toFixed(3), y: +q.y.toFixed(3) };
      if (Math.abs(pr.x) < 0.02 && Math.abs(pr.y) < 0.02) break;
      g.player.yaw -= pr.x * 0.45; g.player.pitch += pr.y * 0.45;
    }
    return pr;
  }
  async function boot() {
    g = window.__game; V = g.player.pos.constructor;
    if (!document.getElementById("acss1512")) {
      var st = document.createElement("style"); st.id = "acss1512";
      st.textContent = "body > *:not(canvas):not(#bars){visibility:hidden !important} canvas{visibility:visible !important}";
      document.head.appendChild(st);
    }
    try { g.setSetting("physics", true); } catch (e) {}
    g.newGame();
    try { g.start.close(); } catch (e) {}
    g.state = "play";
    g.waves.mod = null; g.waves.forceMod = null;
    g.player.pos.set(0, 0, 7); g.player.yaw = Math.PI; g.player.pitch = -0.05;
    try { g.player.health = 1e9; } catch (e) {}
    g.debug.manual = true; g.debug.noDraw = true; g.debug.aim = false; g.debug.fire = false; g.debug.noGun = true;
    cam = null; g.scene.traverse(function (o) { if (o.isPerspectiveCamera && o.parent === g.scene) cam = o; });
    step(60);
    return { cam: !!cam, state: g.state };
  }
  async function frame(kind, state) {
    var t0 = Date.now(), notes = [];
    clear();
    d = g.waves.spawnAt(kind, new V(0, 0, 15));
    if (!d) return { ok: false, kind: kind, state: state, notes: ["spawnAt devolvio null"] };
    var sc = (d.kind && d.kind.scale) || 1;
    var dist = Math.min(13, Math.max(3.4, 2.2 + 3.6 * sc));
    d.group.position.set(0, 0, 7 + dist);
    d.group.rotation.y = Math.PI;
    var c = d.chase, origRange = c ? c.range : 0;
    if (!PRO[kind]) {
      var t = 0;
      while (!(d.model && d.model.fromGlb) && t < 14000) { await wait(200); t += 200; }
      if (!(d.model && d.model.fromGlb)) notes.push("GLB no cargo: respaldo procedural");
    } else await wait(150);
    if (state === "reposo") { freeze(); step(45); }
    else if (state === "caminar") {
      if (c) { c.cd = 1e9; c.range = Math.min(origRange, dist + 1.2); }
      d.group.position.z = 7 + dist + 2.6;
      var kk = 0, moved = false;
      while (kk < 320 && !moved) {
        g.debug.noDraw = true; g.step(1 / 60); kk++;
        var dz = d.group.position.z - g.player.pos.z;
        if (d.speedNow > 0.4 && dz >= dist - 1.2 && dz <= dist + 2.2) moved = true;
      }
      if (!moved && d.speedNow < 0.4) notes.push("sin desplazamiento (speedNow bajo: quieto por diseno)");
    }
    else if (state === "ataque") {
      if (c) { c.cd = 0.25; c.range = Math.min(20, Math.max(1.4, Math.min(origRange, dist + 1.0))); }
      d.spotT = 99;
      var kk = 0;
      while (kk < 300 && d.alive && d.attackT <= 0.22) {
        if (kk % 10 === 0) aimNow();
        g.debug.noDraw = true; g.step(1 / 60); kk++;
      }
      if (!d.alive) notes.push("autodestruccion antes de golpear");
      else if (d.attackT <= 0.05) { d.attackT = 0.3; notes.push("ataque forzado: la IA no disparo en 300 pasos"); }
      freeze(); step(1);
    }
    else if (state === "impacto") {
      freeze(); step(10);
      var ctr = d.center.clone();
      g.player.applyCamera(cam, 0); cam.updateMatrixWorld(true);
      var dir = ctr.clone().sub(cam.position).normalize();
      d.react("body", ctr, dir, Math.max(1, Math.round(d.maxHp * 0.08)), false, true);
      step(3);
    }
    else if (state === "aturdido") {
      freeze(); step(6);
      d.staggerT = 0.9; d.stunT = Math.max(d.stunT, 0.6);
      step(8);
    }
    else if (state === "muerte") {
      freeze(); step(4);
      d.damage(1e9, null, false, d.center.clone());
      for (var kk = 0; kk < 40; kk++) { g.debug.noDraw = true; g.step(1 / 60); if (!d.alive && kk > 6) break; }
      if (d.alive) notes.push("inmune a dano directo: mecanica propia");
    }
    else return { ok: false, kind: kind, state: state, notes: ["estado desconocido"] };
    if (state === "reposo" || state === "caminar" || state === "muerte" || state === "aturdido" || state === "impacto") aimNow();
    g.player.health = 1e9; g.state = "play";
    g.debug.noDraw = false; g.step(1 / 60); g.debug.noDraw = true;
    await wait(140);
    return {
      ok: true, kind: kind, state: state, scale: +sc.toFixed(2), dist: +dist.toFixed(1),
      glb: !!(d.model && d.model.fromGlb), humanoid: !!(d.model && d.model.humanoid),
      alive: d.alive, gone: !!d.gone, ragdolled: !!d.ragdolled, proj: aimNow(), notes: notes, secs: +((Date.now() - t0) / 1000).toFixed(1)
    };
  }
  return { boot: boot, frame: frame, clear: clear };
})();
"audit listo"
`;

// ---------- main ----------
if (!(await cdpAlive())) {
  const exe = findChrome();
  launchChrome(exe);
  for (let t = 0; t < 30 && !(await cdpAlive()); t++) await sleep(1000);
  if (!(await cdpAlive())) { log("chrome no levanto CDP"); process.exit(1); }
} else log("reutilizando chrome en :" + PORT);
const pg = await connect();
log("conectado a " + pg.url);
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await evalJs("location.href === " + JSON.stringify(URL) + " ? 'ok' : (location.href = " + JSON.stringify(URL) + ", 'nav')", false);
for (let t = 0; t < 120; t++) { if (await evalJs("!!(window.__game&&window.__game.waves&&window.__game.player)", false)) break; await sleep(1000); }
if (!(await evalJs("!!(window.__game&&window.__game.waves)", false))) { log("__game no aparecio"); process.exit(1); }
await evalJs("String(document.title)");
await evalJs("window.__err=(window.__err||[]);addEventListener('error',function(e){window.__err.push(String(e.message).slice(0,200))});1", false);
await evalJs(PAGE);
const bt = await evalJs("__audit.boot()");
log("boot " + JSON.stringify(bt));

let man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, "utf8")) : [];
const byFile = new Map(man.map((e) => [e.file, e]));
let done = 0, fail = 0;
for (const kind of kinds) {
  for (const st of states) {
    const file = kind + "_" + st + ".png";
    if (byFile.has(file) && !A.force) { done++; continue; }
    const t = Date.now();
    let meta;
    try { meta = await evalJs("__audit.frame(" + JSON.stringify(kind) + "," + JSON.stringify(st) + ")"); }
    catch (e) { meta = { ok: false, kind, state: st, notes: ["driver: " + String(e.message).slice(0, 160)] }; }
    let kb = 0;
    try { kb = Math.round((await screenshot(path.join(OUT, file))) / 1024); } catch (e) { meta.ok = false; meta.notes = (meta.notes || []).concat("cap: " + e.message); }
    if (meta.ok) {
      meta.file = file; meta.kb = kb; meta.secs = +((Date.now() - t) / 1000).toFixed(1);
      if (kb < 25) meta.notes = (meta.notes || []).concat("PNG pequeno (" + kb + " KB): posible escena vacia");
      if (Math.abs(meta.proj.x) > 0.45 || Math.abs(meta.proj.y) > 0.6) meta.notes = (meta.notes || []).concat("fuera de encuadre");
    } else { meta.file = file; meta.kb = kb; fail++; }
    if (meta.humanoid === undefined) Object.assign(meta, { scale: null, dist: null, glb: null, humanoid: null, proj: null });
    byFile.set(file, meta);
    man = [...byFile.values()].sort((a, b) => (a.file > b.file ? 1 : -1));
    fs.writeFileSync(MAN, JSON.stringify(man, null, 1));
    done++;
    log(done + " " + file + " ok=" + meta.ok + " " + kb + "KB " + (meta.notes && meta.notes.length ? " | " + meta.notes.join("; ") : ""));
  }
}
const er = await evalJs("window.__err||[]");
log("hechas " + done + " (fallidas " + fail + "), pagina errs: " + JSON.stringify(er).slice(0, 300));
if (A.kill) killChrome();
process.exit(0);
