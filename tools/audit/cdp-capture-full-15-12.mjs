// Auditoria enemigos 15-12 (entrega completa v2): capturas CDP con camara manual + renderer.render,
// hojas de modelos antes/despues (recorte al enemigo), secuencias alerta/carrera a 100 ms y analisis de luz de dano.
// Reutiliza el patron de cdp-capture-15-12.mjs (entrega B). Sin cambios en src/ salvo checkout temporal para ANTES.
// Uso (en remoto): node tools\audit\cdp-capture-full-15-12.mjs [--url http://127.0.0.1:5211/] [--port 9351]
//   [--out C:\Github\PP-enemigos\capturas\enemigos] [--chrome <exe>] [--keep] [--smoke] [--no-before] [--no-damage] [--no-seq] [--kinds a,b]
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";

const A = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) { const n = a.slice(2); A[n] = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true; }
}
const URL = A.url || "http://127.0.0.1:5211/";
const PORT = +(A.port || 9351);
const REPO = "C:\\Github\\PP-enemigos";
const OUT = A.out || path.join(REPO, "capturas", "enemigos");
const BEFORE_COMMIT = "ee3469e";
const SMOKE = !!A.smoke;
// Orden canonico = orden de KINDS en src/game/dummies.ts (verificado 15-12).
const ALL_KINDS = [
  "small", "basic", "large", "sturdy", "elite", "boss", "caster", "warden",
  "drone", "spider", "roller", "turret", "hound", "repairer", "sentinel", "gunroller",
  "bomber", "swarmling", "pylon", "mech", "core", "carrion", "butcher", "overcharge",
  "polymorph", "nodule", "condenser", "mirror", "coremod", "guardian", "gunner", "sniper",
  "medic", "commander", "glitch"
];
// Vida base de KINDS (dummies.ts:39-90). Efectiva en juego: x0.8 no-jefes (ENEMY_HEALTH_SCALE), x1.0 jefes; oleadas aplican mas factores.
const KIND_HEALTH = {
  small: 150, basic: 300, large: 1600, sturdy: 750, elite: 1400, boss: 7000,
  caster: 420, warden: 9000, drone: 260, spider: 380, roller: 120, turret: 600,
  hound: 340, repairer: 240, sentinel: 900, gunroller: 420, bomber: 380,
  swarmling: 45, pylon: 900, mech: 6500, core: 12000, carrion: 9000, butcher: 8500,
  overcharge: 10000, polymorph: 9500, nodule: 900, condenser: 1000, mirror: 1300,
  coremod: 700, guardian: 1800, gunner: 360, sniper: 240, medic: 320, commander: 1600, glitch: 420
};
const KIND_LABEL = {
  small: "Pequeno", basic: "Basico", large: "Grande", sturdy: "Robusto", elite: "Elite", boss: "Jefe oleadas",
  caster: "Lanzador", warden: "Guardian de oleadas", drone: "Dron", spider: "Arana", roller: "Rodante", turret: "Torreta",
  hound: "Sabueso", repairer: "Reparador", sentinel: "Centinela", gunroller: "Rodante artillero",
  bomber: "Bombardero", swarmling: "Enjambre", pylon: "Generador", mech: "Mech", core: "Nucleo final",
  carrion: "Carrona (jefe e3)", butcher: "Verdugo (jefe e4)", overcharge: "Sobrecarga (jefe e7)", polymorph: "Polimorfo (jefe e9)",
  nodule: "Nodulo", condenser: "Condensador", mirror: "Espejo (clon)", coremod: "Modulo nucleo",
  guardian: "Guardian escudo", gunner: "Tirador", sniper: "Francotirador", medic: "Medico", commander: "Comandante", glitch: "Fallo de codigo"
};
let KINDS = ALL_KINDS.slice();
if (A.kinds) KINDS = String(A.kinds).split(",").map((s) => s.trim()).filter(Boolean);
const VIEWS = SMOKE ? ["front"] : ["front", "threequarter", "profile"];
const ALERT_KINDS = SMOKE ? ["basic"] : ["basic", "hound"]; // base humanoide + ojos bajos (sabueso)
const RUN_KINDS = SMOKE ? ["hound"] : ["hound", "spider", "roller"];
fs.mkdirSync(OUT, { recursive: true });
const MAN_PATH = path.join(OUT, "F-manifiesto.json");
const DMG_PATH = path.join(OUT, "F-damage.json");
const PID_PATH = path.join(OUT, ".chromeF.pid");

function log(s) { console.log(new Date().toISOString().slice(11, 19) + " " + s); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function freeGB() { return os.freemem() / 1073741824; }
async function waitRam(minGB, maxMin) {
  const t0 = Date.now();
  let n = 0;
  while (freeGB() < minGB) {
    if ((Date.now() - t0) / 60000 > maxMin) { log("AVISO: RAM libre " + freeGB().toFixed(2) + " GB tras esperar; sigo igualmente"); return; }
    if (n++ % 3 === 0) log("RAM libre " + freeGB().toFixed(2) + " GB < " + minGB + ": espero...");
    await sleep(10000);
  }
  log("RAM libre " + freeGB().toFixed(2) + " GB OK");
}

// ---------- chrome (solo el nuestro: pidfile propio, puerto propio) ----------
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
  const udd = path.join(os.tmpdir(), "cap-chrome-full-" + PORT);
  const args = ["--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--window-size=1280,720",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--user-data-dir=" + udd,
    "--no-first-run", "--mute-audio", "--hide-scrollbars", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows"];
  if (/chrome\.exe$/i.test(exe)) args.push("--headless=new");
  const p = spawn(exe, [...args, URL], { detached: true, stdio: "ignore", windowsHide: true });
  fs.writeFileSync(PID_PATH, String(p.pid));
  log("chrome pid " + p.pid + " " + exe + " puerto " + PORT);
}
function killChrome() {
  if (!fs.existsSync(PID_PATH)) return;
  const pid = fs.readFileSync(PID_PATH, "utf8").trim();
  try { spawnSync("taskkill", ["/F", "/T", "/PID", pid], { stdio: "ignore" }); log("chrome propio " + pid + " cerrado"); } catch {}
  try { fs.rmSync(PID_PATH); } catch {}
}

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
  if (r.exceptionDetails) throw new Error("EXC: " + JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text).slice(0, 400));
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
async function screenshot(file, clip) {
  const params = { format: "png" };
  if (clip) params.clip = { x: clip.x, y: clip.y, width: clip.width, height: clip.height, scale: 1 };
  const r = await send("Page.captureScreenshot", params);
  fs.writeFileSync(file, Buffer.from(r.data, "base64"));
  return fs.statSync(file).size;
}

// ---------- codigo de pagina (sin backticks ni interpolacion dentro; sin THREE global: se deriva de instancias) ----------
const PAGE = String.raw`
window.__audit2 = (function () {
  var g = null, V3 = null, cam = null, d = null, seq = null;
  var PRO = { drone: 1, spider: 1, roller: 1, turret: 1, pylon: 1, nodule: 1, condenser: 1, bomber: 1, swarmling: 1 };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function stepN(n) { g.debug.manual = true; g.debug.noDraw = true; for (var i = 0; i < n; i++) g.step(1 / 60); }
  function clearAll() {
    try { g.waves.stop(); } catch (e) {}
    for (var i = g.dummies.length - 1; i >= 0; i--) { var x = g.dummies[i]; try { g.scene.remove(x.group); if (x.bar && x.bar.remove) x.bar.remove(); } catch (e) {} }
    g.dummies.length = 0;
  }
  function VW() { var c = g.renderer.domElement; return { w: c.clientWidth || 1280, h: c.clientHeight || 720 }; }
  function renderNow() { cam.updateMatrixWorld(true); g.renderer.render(g.scene, cam); }
  function boundsOf(root) {
    var mn = new V3(1e9, 1e9, 1e9), mx = new V3(-1e9, -1e9, -1e9), found = false;
    root.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      if (o.userData && o.userData.owned) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var mi = 0; mi < mats.length; mi++) { var mm = mats[mi]; if (mm && mm.transparent && mm.opacity === 0) return; }
      var geo = o.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      var bb = geo.boundingBox; if (!bb) return;
      found = true;
      var m = o.matrixWorld;
      var xs = [bb.min.x, bb.max.x], ys = [bb.min.y, bb.max.y], zs = [bb.min.z, bb.max.z];
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++) {
        var v = new V3(xs[a], ys[b], zs[c]).applyMatrix4(m);
        if (v.x < mn.x) mn.x = v.x; if (v.x > mx.x) mx.x = v.x;
        if (v.y < mn.y) mn.y = v.y; if (v.y > mx.y) mx.y = v.y;
        if (v.z < mn.z) mn.z = v.z; if (v.z > mx.z) mx.z = v.z;
      }
    });
    return found ? { min: mn, max: mx } : null;
  }
  function projectBox(box) {
    var vw = VW();
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, mxn = 0, behind = false;
    var xs = [box.min.x, box.max.x], ys = [box.min.y, box.max.y], zs = [box.min.z, box.max.z];
    for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++) {
      var p = new V3(xs[a], ys[b], zs[c]).project(cam);
      if (p.z > 1 || p.z < -1) behind = true;
      var px = (p.x * 0.5 + 0.5) * vw.w, py = (0.5 - p.y * 0.5) * vw.h;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
      var an = Math.max(Math.abs(p.x), Math.abs(p.y));
      if (an > mxn) mxn = an;
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1, maxNdc: mxn, behind: behind };
  }
  function clipFromRect(r) {
    var vw = VW();
    var padx = (r.x1 - r.x0) * 0.12, pady = (r.y1 - r.y0) * 0.12;
    var x = Math.max(0, Math.floor(r.x0 - padx)), y = Math.max(0, Math.floor(r.y0 - pady));
    var x1 = Math.min(vw.w, Math.ceil(r.x1 + padx)), y1 = Math.min(vw.h, Math.ceil(r.y1 + pady));
    return { x: x, y: y, width: Math.max(8, x1 - x), height: Math.max(8, y1 - y), full: (x === 0 && y === 0 && x1 >= vw.w && y1 >= vw.h) };
  }
  function placeCam(aim, az, dist) {
    cam.position.set(aim.x + Math.sin(az) * dist, aim.y, aim.z + Math.cos(az) * dist);
    cam.lookAt(aim.x, aim.y, aim.z);
    cam.updateMatrixWorld(true);
  }
  function fitAndPlace(az) {
    var box = boundsOf(d.group);
    if (!box) return null;
    var ctr = d.center.clone();
    var aim = new V3((box.min.x + box.max.x) / 2, ctr.y, (box.min.z + box.max.z) / 2);
    var size = box.max.clone().sub(box.min);
    var rad = 0.5 * Math.sqrt(size.x * size.x + size.y * size.y + size.z * size.z);
    var fovV = cam.fov * Math.PI / 180;
    var fovH = 2 * Math.atan(Math.tan(fovV / 2) * (cam.aspect || 16 / 9));
    var f = Math.min(fovV, fovH);
    var dist = Math.max(1.8, Math.min(10, rad / Math.sin(f / 2) * 1.18));
    var res = null;
    for (var it = 0; it < 5; it++) {
      placeCam(aim, az, dist);
      res = projectBox(box);
      if (!res || res.behind) { dist *= 1.35; continue; }
      var m = res.maxNdc;
      if (m > 0.86) { dist *= Math.min(2.4, m / 0.82); continue; }
      if (m < 0.6 && it < 2) { dist *= Math.max(0.5, m / 0.8); continue; }
      break;
    }
    placeCam(aim, az, dist);
    res = projectBox(box);
    return { dist: +dist.toFixed(2), aim: aim.toArray(), boxSize: size.toArray().map(function (v) { return +v.toFixed(2); }), rect: res, clip: res ? clipFromRect(res) : null };
  }
  async function waitModel(dd) {
    var t = 0;
    while (!dd.model && t < 12000) { await wait(200); t += 200; }
    return !!dd.model;
  }
  async function boot() {
    g = window.__game; V3 = g.player.pos.constructor;
    if (!document.getElementById("acssF1512")) {
      var st = document.createElement("style"); st.id = "acssF1512";
      st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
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
    var ColorK = (g.scene.background && g.scene.background.constructor) || null;
    if (!ColorK) { g.scene.traverse(function (o) { if (!ColorK && o.isMesh && o.material && o.material.color) ColorK = o.material.color.constructor; }); }
    if (ColorK) g.scene.background = new ColorK(0x151a22);
    g.scene.fog = null;
    stepN(60);
    return { cam: !!cam, vw: VW() };
  }
  async function spawnReady(kind, px, pz, rotY) {
    clearAll();
    d = g.waves.spawnAt(kind, new V3(0, 0, 15));
    if (!d) return { ok: false, notes: ["spawnAt null"] };
    d.group.position.set(px, 0, pz);
    d.group.rotation.y = rotY;
    var ready = await waitModel(d);
    d.chase = null;
    stepN(24);
    return { ok: true, glb: !!(d.model && d.model.fromGlb), humanoid: !!(d.model && d.model.humanoid), modelReady: ready, maxHp: d.maxHp };
  }
  var AZ = { front: Math.PI, threequarter: Math.PI - Math.PI / 4, profile: Math.PI - Math.PI / 2 };
  async function captureView(kind, view) {
    var s = await spawnReady(kind, 0, 10, Math.PI);
    if (!s.ok) return { ok: false, kind: kind, view: view, notes: s.notes };
    var fit = fitAndPlace(AZ[view] !== undefined ? AZ[view] : Math.PI);
    if (!fit) return { ok: false, kind: kind, view: view, notes: ["bounds vacio"] };
    renderNow();
    return { ok: true, kind: kind, view: view, glb: s.glb, humanoid: s.humanoid, modelReady: s.modelReady, maxHp: s.maxHp, dist: fit.dist, boxSize: fit.boxSize, clip: fit.clip, rectBehind: fit.rect ? fit.rect.behind : true, maxNdc: fit.rect ? +fit.rect.maxNdc.toFixed(3) : -1 };
  }
  // ---- secuencia alerta: enemigo girado lejos del jugador; al asomar (f3) gana vision y reacciona ----
  async function setupAlerta(kind) {
    var s = await spawnReady(kind, 0, 10, Math.PI + 0.9);
    if (!s.ok) return { ok: false, notes: s.notes };
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    stepN(6);
    var fit = fitAndPlace(Math.PI - 0.7);
    if (!fit) return { ok: false, notes: ["bounds vacio"] };
    seq = { mode: "alerta", kind: kind, az: Math.PI - 0.7, dist: fit.dist, aim: new V3(fit.aim[0], fit.aim[1], fit.aim[2]), rot0: Math.PI + 0.9 };
    return { ok: true, glb: s.glb, humanoid: s.humanoid };
  }
  function alertaFrame(i) {
    if (!seq || seq.mode !== "alerta") return { ok: false, notes: ["sin setupAlerta"] };
    var box;
    if (i === 3) {
      g.player.pos.set(cam.position.x, 0, cam.position.z);
      g.player.vel.set(0, 0, 0);
      d.chase = { target: function () { return g.player.pos; }, speed: 0, range: 6, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
    }
    stepN(6);
    placeCam(seq.aim, seq.az, seq.dist);
    renderNow();
    box = boundsOf(d.group);
    var clip = null;
    if (box) { var r = projectBox(box); if (r && !r.behind) clip = clipFromRect(r); }
    return { ok: true, frame: i, ms: i * 100, clip: clip, alertT: +(d.alertT || 0).toFixed(3), sees: !!d.seesPlayer, rotY: +d.group.rotation.y.toFixed(3) };
  }
  // ---- secuencia carrera: de parado a velocidad maxima, lateral frente a camara fija ----
  async function setupCarrera(kind) {
    var s = await spawnReady(kind, -3.2, 10, Math.PI / 2);
    if (!s.ok) return { ok: false, notes: s.notes };
    var sp = (d.chase && d.chase.speed) || 0;
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    d.speedNow = 0; d.walkT = 0;
    var ctr = d.center.clone();
    seq = { mode: "carrera", kind: kind, az: Math.PI + 0.4, dist: 4.2, aim: new V3(-1.2, ctr.y, 10), tgt: new V3(14, 0, 10), sp: sp };
    return { ok: true, glb: s.glb, humanoid: s.humanoid, chaseSpeed: sp };
  }
  function carreraFrame(i) {
    if (!seq || seq.mode !== "carrera") return { ok: false, notes: ["sin setupCarrera"] };
    if (i === 1) {
      d.chase = { target: function () { return seq.tgt; }, speed: seq.sp, range: 0.5, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
    }
    if (i > 0) stepN(6);
    placeCam(seq.aim, seq.az, seq.dist);
    renderNow();
    var box = boundsOf(d.group), clip = null;
    if (box) { var r = projectBox(box); if (r) clip = clipFromRect(r); }
    return { ok: true, frame: i, ms: i * 100, clip: clip, speedNow: +(d.speedNow || 0).toFixed(2), posX: +d.group.position.x.toFixed(2), posZ: +d.group.position.z.toFixed(2) };
  }
  // ---- analisis de luz en estado de dano (impacto normal, como la hoja anterior) ----
  function scanSources() {
    var lights = [], li = 0;
    g.scene.traverse(function (o) {
      if (o.isLight) {
        var p = new V3(); o.getWorldPosition(p);
        lights.push({ i: li, type: o.type, col: o.color ? o.color.getHex() : 0, inten: o.intensity, pos: [p.x, p.y, p.z] });
        li++;
      }
    });
    var byMat = {};
    d.group.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var k = 0; k < mats.length; k++) {
        var m = mats[k];
        if (!m || !m.emissive) continue;
        var key = m.uuid;
        var ei = m.emissiveIntensity || 0;
        if (!byMat[key]) {
          var wp = new V3(); o.getWorldPosition(wp);
          byMat[key] = { key: key, matName: m.name || "", meshName: o.name || "", col: m.emissive.getHex(), inten: ei, pos: [wp.x, wp.y, wp.z] };
        } else if (ei > byMat[key].inten) byMat[key].inten = ei;
      }
    });
    return { lights: lights, ems: byMat };
  }
  function warmOf(hex) { var r = (hex >> 16) & 255, gg = (hex >> 8) & 255, b = hex & 255; return r > gg && r > b; }
  function oscHz(series, base, peak) {
    if (peak - base < 1e-6 || series.length < 3) return 0;
    var mid = base + (peak - base) * 0.5, up = 0, prev = series[0];
    for (var i = 1; i < series.length; i++) { if (prev < mid && series[i] >= mid) up++; prev = series[i]; }
    var secs = (series.length - 1) / 60;
    return secs > 0 ? +(up / secs).toFixed(2) : 0;
  }
  async function analyzeDamage(kind) {
    var s = await spawnReady(kind, 0, 10, Math.PI);
    if (!s.ok) return { ok: false, kind: kind, notes: s.notes };
    var fit = fitAndPlace(AZ.threequarter);
    if (!fit) return { ok: false, kind: kind, notes: ["bounds vacio"] };
    var camPos = cam.position.toArray();
    var ctr = d.center.clone();
    var ctrArr = ctr.toArray();
    var base = scanSources();
    var dir = ctr.clone().sub(cam.position).normalize();
    d.react("body", ctr, dir, Math.max(1, Math.round(d.maxHp * 0.08)), false, true);
    var NF = 120;
    var lightSeries = {}, lightMeta = {}, emSeries = {}, emMeta = {}, hg = [], fl = [];
    var baseLight = {}, baseEm = {};
    base.lights.forEach(function (l) { baseLight[l.i] = l.inten; lightMeta[l.i] = { i: l.i, type: l.type, col: l.col, pos: l.pos, base: l.inten }; lightSeries[l.i] = []; });
    Object.keys(base.ems).forEach(function (k) { var e = base.ems[k]; baseEm[k] = e.inten; emMeta[k] = { key: k, matName: e.matName, meshName: e.meshName, col: e.col, pos: e.pos, base: e.inten }; emSeries[k] = []; });
    for (var f = 0; f < NF; f++) {
      stepN(1);
      var sc = scanSources();
      sc.lights.forEach(function (l) {
        if (!lightSeries[l.i]) { lightSeries[l.i] = []; lightMeta[l.i] = { i: l.i, type: l.type, col: l.col, pos: l.pos, base: baseLight[l.i] !== undefined ? baseLight[l.i] : l.inten }; }
        lightSeries[l.i].push(l.inten);
      });
      Object.keys(sc.ems).forEach(function (k) {
        var e = sc.ems[k];
        if (!emSeries[k]) { emSeries[k] = []; emMeta[k] = { key: k, matName: e.matName, meshName: e.meshName, col: e.col, pos: e.pos, base: baseEm[k] !== undefined ? baseEm[k] : e.inten }; }
        emSeries[k].push(e.inten);
      });
      hg.push(+(d.hitGlow || 0).toFixed(3));
      fl.push(+(d.flash || 0).toFixed(3));
    }
    function summarize(metaMap, seriesMap, kindTag) {
      var out = [];
      Object.keys(seriesMap).forEach(function (k) {
        var ser = seriesMap[k], m = metaMap[k];
        var peak = base0 = 0;
        for (var i = 0; i < ser.length; i++) if (ser[i] > peak) peak = ser[i];
        var warm = warmOf(m.col);
        var dx = m.pos[0] - camPos[0], dy = m.pos[1] - camPos[1], dz = m.pos[2] - camPos[2];
        var dSrc = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var ex = ctrArr[0] - camPos[0], ey = ctrArr[1] - camPos[1], ez = ctrArr[2] - camPos[2];
        var dEne = Math.sqrt(ex * ex + ey * ey + ez * ez);
        var item = { tag: kindTag, key: k, name: m.matName || m.type || "", mesh: m.meshName || "", col: ("#" + (m.col).toString(16).padStart(6, "0")), warm: warm, base: +m.base.toFixed(3), peak: +peak.toFixed(3), oscHz: oscHz(ser, m.base, peak), behind: dSrc > dEne + 0.3, distCam: +dSrc.toFixed(2), pos: m.pos.map(function (v) { return +v.toFixed(2); }) };
        if (warm && (peak >= 0.5 || (m.base < 0.5 && peak > m.base + 0.3))) {
          item.series = ser.filter(function (v, idx) { return idx % 2 === 0; }).map(function (v) { return +v.toFixed(2); });
        }
        out.push(item);
      });
      return out;
    }
    var lights = summarize(lightMeta, lightSeries, "light");
    var ems = summarize(emMeta, emSeries, "emissive");
    var hgPeak = 0; hg.forEach(function (v) { if (v > hgPeak) hgPeak = v; });
    return { ok: true, kind: kind, glb: s.glb, maxHp: s.maxHp, camPos: camPos.map(function (v) { return +v.toFixed(2); }), enemyCenter: ctrArr.map(function (v) { return +v.toFixed(2); }), glowColor: d.glowColor ? ("#" + d.glowColor.getHex().toString(16).padStart(6, "0")) : null, hitGlowPeak: hgPeak, hitGlowSeries: hg.filter(function (v, idx) { return idx % 2 === 0; }), flashPeak: Math.max.apply(null, fl.concat([0])), lights: lights, ems: ems };
  }
  return { boot: boot, captureView: captureView, setupAlerta: setupAlerta, alertaFrame: alertaFrame, setupCarrera: setupCarrera, carreraFrame: carreraFrame, analyzeDamage: analyzeDamage, clearAll: clearAll };
})();
"audit2 listo"
`;

// ---------- git (checkout temporal de src/ para ANTES; restauracion verificada) ----------
function gitRun(args) {
  const r = spawnSync("git", args, { cwd: REPO, encoding: "utf8", windowsHide: true });
  return { code: r.status, out: (r.stdout || "") + (r.stderr || "") };
}
function checkoutBefore() {
  const r = gitRun(["checkout", BEFORE_COMMIT, "--", "src"]);
  if (r.code !== 0) throw new Error("git checkout antes: " + r.out.slice(0, 300));
  log("checkout " + BEFORE_COMMIT + " (solo src/) hecho");
}
function restoreHead() {
  const r = gitRun(["checkout", "HEAD", "--", "src"]);
  if (r.code !== 0) throw new Error("git restore HEAD: " + r.out.slice(0, 300));
  const st = gitRun(["status", "--porcelain", "--", "src"]);
  const clean = st.out.trim() === "";
  log("restaurado HEAD; src limpio: " + clean + (clean ? "" : " | " + st.out.trim().slice(0, 300)));
  if (!clean) throw new Error("src NO limpio tras restaurar");
}

// ---------- manifiesto ----------
const MAN = { modelsAfter: [], modelsBefore: [], seqAfter: {}, seqBefore: {}, damage: [] };
function saveMan() { fs.writeFileSync(MAN_PATH, JSON.stringify(MAN, null, 1)); }
function saveDmg() { fs.writeFileSync(DMG_PATH, JSON.stringify(MAN.damage, null, 1)); }

// ---------- pagina / arranque ----------
async function waitGame() {
  for (let t = 0; t < 120; t++) { try { if (await evalJs("!!(window.__game&&window.__game.waves&&window.__game.player)", false)) return true; } catch {} await sleep(1000); }
  return false;
}
async function reloadBoot(tag) {
  await evalJs("location.reload()", false);
  if (!(await waitGame())) throw new Error("sin __game tras reload (" + tag + ")");
  await evalJs(PAGE);
  const bt = await evalJs("__audit2.boot()");
  log("boot " + tag + " " + JSON.stringify(bt));
  return bt;
}
async function shot(file, clip) {
  const kb = Math.round((await screenshot(path.join(OUT, file), clip || null)) / 1024);
  return kb;
}

// ---------- secciones ----------
async function modelsSection(tag, kinds, views) {
  const list = tag === "after" ? MAN.modelsAfter : MAN.modelsBefore;
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[i];
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    for (const view of views) {
      let meta = { ok: false, kind, view, eNum, notes: ["sin meta"] };
      try { meta = await evalJs("__audit2.captureView(" + JSON.stringify(kind) + "," + JSON.stringify(view) + ")"); }
      catch (e) { meta.notes = ["driver: " + String(e.message).slice(0, 200)]; }
      const file = "F_m" + tag + "_" + eNum + "_" + kind + "_" + view + ".png";
      let kb = 0;
      if (meta.ok) { try { kb = await shot(file, meta.clip); } catch (e) { meta.ok = false; meta.notes = (meta.notes || []).concat("cap: " + String(e.message).slice(0, 120)); } }
      if (meta.ok && kb < 8) meta.notes = (meta.notes || []).concat("PNG pequeno " + kb + " KB");
      list.push({ eNum, kind, label: KIND_LABEL[kind], health: KIND_HEALTH[kind], view, file, kb, ok: meta.ok, glb: meta.glb, humanoid: meta.humanoid, modelReady: meta.modelReady, maxHp: meta.maxHp, dist: meta.dist, boxSize: meta.boxSize, clip: meta.clip, maxNdc: meta.maxNdc, notes: meta.notes || [] });
      saveMan();
      log("  " + file + " " + kb + "KB ok=" + meta.ok + (meta.notes && meta.notes.length ? " | " + meta.notes.join("; ") : ""));
    }
  }
}
async function seqAlertaSection(tag, kinds) {
  const store = tag === "after" ? MAN.seqAfter : MAN.seqBefore;
  for (const kind of kinds) {
    let su = { ok: false };
    try { su = await evalJs("__audit2.setupAlerta(" + JSON.stringify(kind) + ")"); } catch (e) { su = { ok: false, notes: [String(e.message).slice(0, 200)] }; }
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    const rec = { eNum, kind, label: KIND_LABEL[kind], setup: su, frames: [] };
    if (!su.ok) { log("  alerta " + kind + " SETUP FAIL " + JSON.stringify(su.notes || [])); store["alerta_" + kind] = rec; saveMan(); continue; }
    for (let f = 0; f < 8; f++) {
      let fm = { ok: false };
      try { fm = await evalJs("__audit2.alertaFrame(" + f + ")"); } catch (e) { fm = { ok: false, notes: [String(e.message).slice(0, 160)] }; }
      const file = "F_s" + tag + "_alerta_" + kind + "_f" + f + ".png";
      let kb = 0;
      if (fm.ok) { try { kb = await shot(file, fm.clip); } catch (e) { fm.ok = false; fm.notes = (fm.notes || []).concat("cap: " + String(e.message).slice(0, 120)); } }
      rec.frames.push({ file, kb, alertT: fm.alertT, sees: fm.sees, rotY: fm.rotY, clip: fm.clip });
      log("  " + file + " " + kb + "KB alertT=" + fm.alertT + " sees=" + fm.sees);
    }
    store["alerta_" + kind] = rec; saveMan();
  }
}
async function seqCarreraSection(tag, kinds) {
  const store = tag === "after" ? MAN.seqAfter : MAN.seqBefore;
  for (const kind of kinds) {
    let su = { ok: false };
    try { su = await evalJs("__audit2.setupCarrera(" + JSON.stringify(kind) + ")"); } catch (e) { su = { ok: false, notes: [String(e.message).slice(0, 200)] }; }
    const rec = { kind, label: KIND_LABEL[kind], setup: su, frames: [] };
    if (!su.ok) { log("  carrera " + kind + " SETUP FAIL " + JSON.stringify(su.notes || [])); store["carrera_" + kind] = rec; saveMan(); continue; }
    for (let f = 0; f < 8; f++) {
      let fm = { ok: false };
      try { fm = await evalJs("__audit2.carreraFrame(" + f + ")"); } catch (e) { fm = { ok: false, notes: [String(e.message).slice(0, 160)] }; }
      const file = "F_s" + tag + "_carrera_" + kind + "_f" + f + ".png";
      let kb = 0;
      if (fm.ok) { try { kb = await shot(file, fm.clip); } catch (e) { fm.ok = false; fm.notes = (fm.notes || []).concat("cap: " + String(e.message).slice(0, 120)); } }
      rec.frames.push({ file, kb, speedNow: fm.speedNow, posX: fm.posX, posZ: fm.posZ, clip: fm.clip });
      log("  " + file + " " + kb + "KB v=" + fm.speedNow + " x=" + fm.posX);
    }
    store["carrera_" + kind] = rec; saveMan();
  }
}
async function damageSection(kinds) {
  for (const kind of kinds) {
    let meta = { ok: false, kind, notes: ["sin meta"] };
    try { meta = await evalJs("__audit2.analyzeDamage(" + JSON.stringify(kind) + ")"); }
    catch (e) { meta.notes = ["driver: " + String(e.message).slice(0, 200)]; }
    MAN.damage.push({ kind, ...meta });
    saveMan(); saveDmg();
    const warmL = (meta.lights || []).filter((x) => x.warm && x.peak >= 0.5).length;
    const warmE = (meta.ems || []).filter((x) => x.warm && x.peak >= 0.5).length;
    log("  dano " + kind + ": ok=" + meta.ok + " lucesCalidas=" + warmL + " emisivosCalidos=" + warmE + " hitGlowPeak=" + meta.hitGlowPeak);
  }
}

// ---------- main ----------
async function main() {
  await waitRam(3, 25);
  if (await cdpAlive()) {
    if (fs.existsSync(PID_PATH)) log("reutilizando chrome propio en :" + PORT);
    else { log("ERROR: puerto " + PORT + " ocupado por un chrome ajeno; aborta (usa --port libre)"); process.exit(2); }
  } else {
    launchChrome(findChrome());
    for (let t = 0; t < 30 && !(await cdpAlive()); t++) await sleep(1000);
    if (!(await cdpAlive())) { log("chrome no levanto CDP"); process.exit(1); }
  }
  const pg = await connect();
  log("conectado a " + pg.url);
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await evalJs("location.href === " + JSON.stringify(URL) + " ? 'ok' : (location.href = " + JSON.stringify(URL) + ", 'nav')", false);
  if (!(await waitGame())) { log("__game no aparecio"); process.exit(1); }
  await evalJs(PAGE);
  const bt = await evalJs("__audit2.boot()");
  log("boot " + JSON.stringify(bt));

  log("=== MODELOS DESPUES (HEAD) ===");
  await modelsSection("after", KINDS, VIEWS);

  if (!A["no-damage"]) {
    log("=== ANALISIS LUZ DE DANO (HEAD, todos los tipos) ===");
    await damageSection(KINDS);
  }
  if (!A["no-seq"]) {
    log("=== SECUENCIAS DESPUES: alerta (basic + sabueso ojos bajos) ===");
    await seqAlertaSection("after", ALERT_KINDS);
    log("=== SECUENCIAS DESPUES: carrera (sabueso, arana, rodante) ===");
    await seqCarreraSection("after", RUN_KINDS);
  }
  if (!A["no-before"]) {
    log("=== ANTES (" + BEFORE_COMMIT + "): checkout src, modelos 3/4 + secuencias ===");
    try {
      checkoutBefore();
      await reloadBoot("antes");
      await modelsSection("before", KINDS, ["threequarter"]);
      if (!A["no-seq"]) {
        await seqAlertaSection("before", ALERT_KINDS);
        await seqCarreraSection("before", RUN_KINDS);
      }
    } finally {
      try { restoreHead(); } catch (e) { log("ERROR restaurando HEAD: " + e.message); }
      try { await reloadBoot("restaurado"); } catch (e) { log("AVISO: reload tras restore fallo: " + e.message); }
    }
  }
  saveMan(); saveDmg();
  log("=== COMPLETADO ===");
  log("Manifiesto: " + MAN_PATH);
  log("Dano: " + DMG_PATH);
  if (!A.keep) killChrome();
  process.exit(0);
}
main().catch(async (e) => {
  log("ERROR: " + e.message);
  try { restoreHead(); } catch {}
  if (!A.keep) killChrome();
  process.exit(1);
});
