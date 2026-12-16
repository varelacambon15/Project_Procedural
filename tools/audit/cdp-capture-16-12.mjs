// Capturas de enemigos 16-12 (PASO 1-3): hojas compuestas DENTRO de la pagina (canvas 2D) con etiquetas
// E01..E35, nombre, vida real medida y vista; camara a la altura del pecho a ~3 m (min 3), recorte al enemigo
// con margen 15 %, fondo liso (mallas del mundo ocultas), sin HUD. QA por pixeles: brillo medio del enemigo
// 50-200 y ocupacion vertical >= 60 % del recorte; si falla, sube luz ambiental de relleno y reintenta.
// Secciones: --sec after|afterseq|before|beforeseq [--smoke] [--keep]. Reutiliza patrones de
// tools/audit/cdp-capture-15-12.mjs y cdp-capture-full-15-12.mjs. No toca src/ salvo checkout temporal ANTES.
// Uso remoto: node tools\audit\cdp-capture-16-12.mjs --sec after --keep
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
const PORT = +(A.port || 9352);
const REPO = "C:\\Github\\PP-enemigos";
const OUT = A.out || path.join(REPO, "capturas", "enemigos");
const BEFORE_COMMIT = "ee3469e";
const SEC = String(A.sec || "after");
const SMOKE = !!A.smoke;
// Orden canonico E01..E35 = orden de KINDS en src/game/dummies.ts (verificado por el driver 15-12).
const ALL_KINDS = [
  "small", "basic", "large", "sturdy", "elite", "boss", "caster", "warden",
  "drone", "spider", "roller", "turret", "hound", "repairer", "sentinel", "gunroller",
  "bomber", "swarmling", "pylon", "mech", "core", "carrion", "butcher", "overcharge",
  "polymorph", "nodule", "condenser", "mirror", "coremod", "guardian", "gunner", "sniper",
  "medic", "commander", "glitch"
];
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
if (SMOKE && !A.kinds) KINDS = ["basic", "spider", "roller", "core"];
const VIEWS = ["front", "threequarter", "profile"];
const VIEW_ES = { front: "Frente", threequarter: "3/4", profile: "Perfil" };
const ALERT_KINDS = SMOKE ? ["basic"] : ["basic", "hound"];
const RUN_KINDS = SMOKE ? ["hound"] : ["hound", "spider", "roller"];
fs.mkdirSync(OUT, { recursive: true });
const MAN_PATH = path.join(OUT, "G-manifiesto.json");
const PID_PATH = path.join(OUT, ".chromeG.pid");

function log(s) { console.log(new Date().toISOString().slice(11, 19) + " " + s); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function freeGB() { return os.freemem() / 1073741824; }
async function waitRam(minGB, maxMin) {
  const t0 = Date.now();
  let n = 0;
  while (freeGB() < minGB) {
    if ((Date.now() - t0) / 60000 > maxMin) { log("AVISO: RAM libre " + freeGB().toFixed(2) + " GB tras esperar; sigo"); return; }
    if (n++ % 3 === 0) log("RAM libre " + freeGB().toFixed(2) + " GB < " + minGB + ": espero...");
    await sleep(10000);
  }
  log("RAM libre " + freeGB().toFixed(2) + " GB OK");
}

function findChrome() {
  const c = [];
  if (A.chrome) c.push(A.chrome);
  const ms = process.env.LOCALAPPDATA + "\\ms-playwright";
  try {
    for (const d of fs.readdirSync(ms)) {
      if (/^chromium(_headless_shell)?-\d+$/.test(d)) {
        for (const sub of ["chrome-headless-shell-win64", "chrome-win64", "chrome-win"])
          for (const exe of ["chrome-headless-shell.exe", "headless_shell.exe", "chrome.exe"]) c.push(path.join(ms, d, sub, exe));
      }
    }
  } catch {}
  c.push("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe");
  for (const p of c) if (p && fs.existsSync(p)) return p;
  throw new Error("sin chrome: " + c.join(" | "));
}
async function cdpAlive() { try { const r = await fetch("http://127.0.0.1:" + PORT + "/json/version", { signal: AbortSignal.timeout(2000) }); return r.ok; } catch { return false; } }
function launchChrome(exe) {
  const udd = path.join(os.tmpdir(), "cap-chrome-g-" + PORT);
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

// ---------- codigo de pagina ----------
const PAGE = String.raw`
window.__aud3 = (function () {
  var g = null, V3 = null, cam = null, d = null, seq = null;
  var sheet = null, sctx = null, png = "";
  var hidden = [], fillLight = null, fillI = 0, AmbientCtor = null, HemiCtor = null, ColorCtor = null;
  var BGR = 21, BGG = 26, BGB = 34;
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function stepN(n) { g.debug.manual = true; g.debug.noDraw = true; for (var i = 0; i < n; i++) g.step(1 / 60); }
  function clearAll() {
    try { g.waves.stop(); } catch (e) {}
    for (var i = g.dummies.length - 1; i >= 0; i--) { var x = g.dummies[i]; try { g.scene.remove(x.group); if (x.bar && x.bar.remove) x.bar.remove(); } catch (e) {} }
    g.dummies.length = 0;
  }
  function VW() { var c = g.renderer.domElement; return { w: c.clientWidth || 1280, h: c.clientHeight || 720 }; }
  function hideWorld() {
    for (var i = 0; i < hidden.length; i++) hidden[i].visible = true;
    hidden = [];
    g.scene.traverse(function (o) {
      if (!o.visible) return;
      if (o.isLight || o.isCamera) return;
      if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return;
      var p = o, skip = false;
      while (p) { if (d && p === d.group) { skip = true; break; } p = p.parent; }
      if (skip) return;
      hidden.push(o); o.visible = false;
    });
  }
  function renderNow() {
    hideWorld();
    if (fillLight && d) { var p = new V3(); p.copy(cam.position); p.y += 0.5; fillLight.position.copy(p); }
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
  }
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
  function clipFromRect(r, margin) {
    var vw = VW();
    margin = margin || 0.15;
    var padx = (r.x1 - r.x0) * margin, pady = (r.y1 - r.y0) * margin;
    var x = Math.max(0, Math.floor(r.x0 - padx)), y = Math.max(0, Math.floor(r.y0 - pady));
    var x1 = Math.min(vw.w, Math.ceil(r.x1 + padx)), y1 = Math.min(vw.h, Math.ceil(r.y1 + pady));
    return { x: x, y: y, width: Math.max(8, x1 - x), height: Math.max(8, y1 - y) };
  }
  function placeCam(aim, az, dist) {
    cam.position.set(aim.x + Math.sin(az) * dist, aim.y, aim.z + Math.cos(az) * dist);
    cam.lookAt(aim.x, aim.y - 0.1, aim.z);
    cam.updateMatrixWorld(true);
  }
  // Camara al pecho, a 3 m como minimo; se aleja solo si el modelo no entra.
  function fitAndPlace(az) {
    var box = boundsOf(d.group);
    if (!box) return null;
    var size = box.max.clone().sub(box.min);
    var aim = new V3((box.min.x + box.max.x) / 2, box.min.y + size.y * 0.62, (box.min.z + box.max.z) / 2);
    var rad = 0.5 * Math.sqrt(size.x * size.x + size.y * size.y + size.z * size.z);
    var fovV = cam.fov * Math.PI / 180;
    var fovH = 2 * Math.atan(Math.tan(fovV / 2) * (cam.aspect || 16 / 9));
    var f = Math.min(fovV, fovH);
    var dist = Math.max(3, Math.min(12, rad / Math.sin(f / 2) * 1.12));
    var res = null;
    for (var it = 0; it < 5; it++) {
      placeCam(aim, az, dist);
      res = projectBox(box);
      if (!res || res.behind) { dist *= 1.3; continue; }
      if (res.maxNdc > 0.85) { dist *= Math.min(2.2, res.maxNdc / 0.8); continue; }
      break;
    }
    placeCam(aim, az, dist);
    res = projectBox(box);
    return { dist: +dist.toFixed(2), aim: aim.toArray().map(function (v) { return +v.toFixed(2); }), boxSize: size.toArray().map(function (v) { return +v.toFixed(2); }), clip: res ? clipFromRect(res) : null };
  }
  // ---- QA por pixeles: brillo medio del enemigo y ocupacion vertical del recorte ----
  function measure(clip) {
    var cv = document.createElement("canvas");
    var el = g.renderer.domElement, sc = el.width / (el.clientWidth || el.width);
    cv.width = clip.width; cv.height = clip.height;
    var cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(el, clip.x * sc, clip.y * sc, clip.width * sc, clip.height * sc, 0, 0, clip.width, clip.height);
    var px = cx.getImageData(0, 0, cv.width, cv.height).data;
    var sum = 0, cnt = 0, minR = 1e9, maxR = -1;
    for (var yy = 0; yy < cv.height; yy++) {
      var inRow = 0;
      for (var xx = 0; xx < cv.width; xx++) {
        var i = (yy * cv.width + xx) * 4;
        var r = px[i], gg = px[i + 1], b = px[i + 2];
        if (Math.abs(r - BGR) + Math.abs(gg - BGG) + Math.abs(b - BGB) > 45) {
          inRow++; cnt++;
          sum += 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        }
      }
      if (inRow >= 3) { if (yy < minR) minR = yy; if (yy > maxR) maxR = yy; }
    }
    if (!cnt) return { lum: -1, occ: 0, frac: 0 };
    return { lum: +Math.round(sum / cnt), occ: +( (maxR - minR + 1) / cv.height ).toFixed(2), frac: +(cnt / (cv.width * cv.height)).toFixed(2) };
  }
  function setFill(v) {
    if (!fillLight) {
      if (AmbientCtor) fillLight = new AmbientCtor(0xffffff, 0);
      else if (HemiCtor) fillLight = new HemiCtor(0xffffff, 0x3a3f4a, 0);
      else return false;
      g.scene.add(fillLight);
    }
    fillLight.intensity = v;
    fillI = v;
    return true;
  }
  // Ajusta luz de relleno hasta cumplir brillo objetivo (sin pasarse del techo).
  function tuneLight(clip) {
    var m = measure(clip), tries = 0;
    while (m.lum >= 0 && m.lum < 50 && tries < 5) {
      if (!setFill((fillI || 0) + 0.55)) break;
      renderNow();
      m = measure(clip);
      tries++;
    }
    while (m.lum > 200 && tries < 8) {
      setFill(Math.max(0, (fillI || 0) - 0.4));
      renderNow();
      m = measure(clip);
      tries++;
      if (fillI <= 0 && m.lum > 200) { m.lumOver = true; break; }
    }
    m.fill = +fillI.toFixed(2);
    m.pass = m.lum >= 50 && m.lum <= 200 && m.occ >= 0.6;
    return m;
  }
  // ---- hoja compuesta ----
  function beginSheet(w, h, title) {
    sheet = document.createElement("canvas"); sheet.width = w; sheet.height = h;
    sctx = sheet.getContext("2d");
    sctx.fillStyle = "#0d1017"; sctx.fillRect(0, 0, w, h);
    sctx.fillStyle = "#e8ecf4"; sctx.font = "bold 26px sans-serif";
    sctx.fillText(title, 14, 34);
    png = "";
  }
  // Dibuja el ultimo render del canvas WebGL recortado (clip) dentro de la celda (contain) con capton.
  function drawCell(x, y, w, h, clip, caption) {
    var el = g.renderer.domElement, sc = el.width / (el.clientWidth || el.width);
    var s = Math.min(w / clip.width, h / clip.height);
    var dw = Math.round(clip.width * s), dh = Math.round(clip.height * s);
    var dx = x + Math.round((w - dw) / 2), dy = y + Math.round((h - dh) / 2);
    sctx.fillStyle = "#161b25"; sctx.fillRect(x, y, w, h);
    sctx.drawImage(el, clip.x * sc, clip.y * sc, clip.width * sc, clip.height * sc, dx, dy, dw, dh);
    sctx.fillStyle = "rgba(10,12,18,0.78)"; sctx.fillRect(x, y, w, 22);
    sctx.fillStyle = "#cdd7e8"; sctx.font = "15px sans-serif";
    sctx.fillText(caption, x + 6, y + 16);
    return { dx: dx, dy: dy, dw: dw, dh: dh };
  }
  function drawBar(x, y, w, h, text) {
    sctx.fillStyle = "#1d2634"; sctx.fillRect(x, y, w, h);
    sctx.fillStyle = "#f2c94c"; sctx.font = "bold 18px sans-serif";
    sctx.fillText(text, x + 8, y + h - 8);
  }
  async function finishSheet() {
    png = sheet.toDataURL("image/png").split(",")[1];
    return { len: png.length, w: sheet.width, h: sheet.height };
  }
  async function waitModel(dd) {
    var t = 0;
    while (!dd.model && t < 12000) { await wait(200); t += 200; }
    return !!dd.model;
  }
  async function boot() {
    g = window.__game; V3 = g.player.pos.constructor;
    if (!document.getElementById("acssG1612")) {
      var st = document.createElement("style"); st.id = "acssG1612";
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
    g.scene.traverse(function (o) {
      if (o.isAmbientLight && !AmbientCtor) AmbientCtor = o.constructor;
      if (o.isHemisphereLight && !HemiCtor) HemiCtor = o.constructor;
    });
    var CK = (g.scene.background && g.scene.background.constructor) || null;
    if (!CK) g.scene.traverse(function (o) { if (!CK && o.isMesh && o.material && o.material.color) CK = o.material.color.constructor; });
    if (CK) { g.scene.background = new CK(BGR / 255, BGG / 255, BGB / 255); BGR = Math.round(g.scene.background.r * 255); BGG = Math.round(g.scene.background.g * 255); BGB = Math.round(g.scene.background.b * 255); }
    g.scene.fog = null;
    stepN(60);
    return { cam: !!cam, ambient: !!AmbientCtor, hemi: !!HemiCtor, vw: VW() };
  }
  async function spawnReady(kind, px, pz, rotY) {
    clearAll();
    d = g.waves.spawnAt(kind, new V3(0, 0, 15));
    if (!d) return { ok: false, notes: ["spawnAt null"] };
    d.group.position.set(px, 0, pz);
    d.group.rotation.y = rotY;
    var ready = await waitModel(d);
    d.chase = null;
    if (d.bar) d.bar.visible = false;
    stepN(24);
    return { ok: true, glb: !!(d.model && d.model.fromGlb), humanoid: !!(d.model && d.model.humanoid), maxHp: d.maxHp };
  }
  var AZ = { front: Math.PI, threequarter: Math.PI - Math.PI / 4, profile: Math.PI - Math.PI / 2 };
  // Una fila de la hoja: spawnea el kind y dispara las 3 vistas en el mismo tick (sin await tras render).
  async function modelRow(kind, eNum, label, views, y, cw, ch, x0, gap) {
    var s = await spawnReady(kind, 0, 10, Math.PI);
    if (!s.ok) return { ok: false, kind: kind, eNum: eNum, notes: s.notes };
    var meta = { ok: true, eNum: eNum, kind: kind, glb: s.glb, maxHp: s.maxHp, y: y, views: {} };
    for (var vi = 0; vi < views.length; vi++) {
      var view = views[vi];
      var fit = fitAndPlace(AZ[view] !== undefined ? AZ[view] : Math.PI);
      if (!fit || !fit.clip) { meta.views[view] = { ok: false, notes: ["bounds vacio"] }; continue; }
      renderNow();
      var q = tuneLight(fit.clip);
      drawCell(x0 + vi * (cw + gap), y + 30, cw, ch, fit.clip, eNum + " " + label + " hp " + s.maxHp + " - " + VIEW_ES[view]);
      meta.views[view] = { ok: true, dist: fit.dist, aimY: fit.aim[1], boxSize: fit.boxSize, clip: fit.clip, lum: q.lum, occ: q.occ, frac: q.frac, fill: q.fill, pass: q.pass };
    }
    return meta;
  }
  // ---- alerta: enemigo girado; en f3 asoma el jugador y gana vision ----
  async function setupAlerta(kind) {
    var s = await spawnReady(kind, 0, 10, Math.PI + 0.9);
    if (!s.ok) return { ok: false, notes: s.notes };
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    stepN(6);
    var fit = fitAndPlace(Math.PI - 0.7);
    if (!fit) return { ok: false, notes: ["bounds vacio"] };
    seq = { mode: "alerta", kind: kind, az: Math.PI - 0.7, dist: fit.dist, aim: new V3(fit.aim[0], fit.aim[1], fit.aim[2]) };
    return { ok: true, glb: s.glb };
  }
  function alertaFrame(i, x, y, cw, ch, caption) {
    if (!seq || seq.mode !== "alerta") return { ok: false, notes: ["sin setupAlerta"] };
    if (i === 3) {
      g.player.pos.set(cam.position.x, 0, cam.position.z);
      g.player.vel.set(0, 0, 0);
      d.chase = { target: function () { return g.player.pos; }, speed: 0, range: 6, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
    }
    stepN(6);
    placeCam(seq.aim, seq.az, seq.dist);
    renderNow();
    var box = boundsOf(d.group), clip = box ? clipFromRect(projectBox(box)) : null;
    var m = { ok: true, frame: i, ms: i * 100, alertT: +(d.alertT || 0).toFixed(3), sees: !!d.seesPlayer, rotY: +d.group.rotation.y.toFixed(3) };
    if (clip) { m.lum = measure(clip).lum; drawCell(x, y, cw, ch, clip, caption); }
    else { m.notes = ["sin clip"]; }
    return m;
  }
  // ---- carrera: de parado a velocidad maxima, lateral frente a camara fija ----
  async function setupCarrera(kind) {
    var s = await spawnReady(kind, -3.2, 10, Math.PI / 2);
    if (!s.ok) return { ok: false, notes: s.notes };
    var sp = (d.chase && d.chase.speed) || 0;
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    d.speedNow = 0; d.walkT = 0;
    var ctr = d.center.clone();
    seq = { mode: "carrera", kind: kind, az: Math.PI + 0.4, dist: 4.2, aim: new V3(-1.2, Math.max(ctr.y, 0.55), 10), tgt: new V3(14, 0, 10), sp: sp };
    return { ok: true, glb: s.glb, chaseSpeed: sp };
  }
  function carreraFrame(i, x, y, cw, ch, caption) {
    if (!seq || seq.mode !== "carrera") return { ok: false, notes: ["sin setupCarrera"] };
    if (i === 1) {
      d.chase = { target: function () { return seq.tgt; }, speed: seq.sp, range: 0.5, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
    }
    if (i > 0) stepN(6);
    placeCam(seq.aim, seq.az, seq.dist);
    renderNow();
    var box = boundsOf(d.group), clip = box ? clipFromRect(projectBox(box)) : null;
    var m = { ok: true, frame: i, ms: i * 100, speedNow: +(d.speedNow || 0).toFixed(2), posX: +d.group.position.x.toFixed(2) };
    if (clip) drawCell(x, y, cw, ch, clip, caption);
    else m.notes = ["sin clip"];
    return m;
  }
  return { boot: boot, modelRow: modelRow, setupAlerta: setupAlerta, alertaFrame: alertaFrame, setupCarrera: setupCarrera, carreraFrame: carreraFrame, beginSheet: beginSheet, drawBar: drawBar, finishSheet: finishSheet, clearAll: clearAll,
    get chunks() { return Math.ceil(png.length / 1600000); },
    chunk: function (i) { return png.substr(i * 1600000, 1600000); } };
})();
"aud3 listo"
`;

// ---------- git (ANTES) ----------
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
  if (st.out.trim() !== "") throw new Error("src NO limpio tras restaurar: " + st.out.slice(0, 200));
  log("restaurado HEAD; src limpio OK");
}

// ---------- manifiesto ----------
let MAN = { after: null, before: null, seqAfter: null, seqBefore: null };
if (fs.existsSync(MAN_PATH)) { try { MAN = JSON.parse(fs.readFileSync(MAN_PATH, "utf8")); } catch {} }
function saveMan() { fs.writeFileSync(MAN_PATH, JSON.stringify(MAN, null, 1)); }

async function waitGame() {
  for (let t = 0; t < 120; t++) { try { if (await evalJs("!!(window.__game&&window.__game.waves&&window.__game.player)", false)) return true; } catch {} await sleep(1000); }
  return false;
}
async function reloadBoot(tag) {
  await evalJs("location.reload()", false);
  if (!(await waitGame())) throw new Error("sin __game tras reload (" + tag + ")");
  await evalJs(PAGE);
  const bt = await evalJs("__aud3.boot()");
  log("boot " + tag + " " + JSON.stringify(bt));
  return bt;
}
async function pullPng(file) {
  const n = await evalJs("__aud3.chunks");
  let b64 = "";
  for (let i = 0; i < n; i++) b64 += await evalJs("__aud3.chunk(" + i + ")");
  fs.writeFileSync(file, Buffer.from(b64, "base64"));
  const kb = Math.round(fs.statSync(file).size / 1024);
  log("  -> " + path.basename(file) + " " + kb + " KB");
  return kb;
}

// ---------- secciones ----------
async function modelsSheet(tag, views) {
  const cw = 348, ch = 372, gap = 10, rowH = 30 + ch + 12, x0 = 14;
  const W = x0 + views.length * (cw + gap) + 8;
  const H = 52 + KINDS.length * rowH + 14;
  const file = path.join(OUT, "G_H_" + tag + ".png");
  await evalJs("__aud3.beginSheet(" + W + "," + H + "," + JSON.stringify(tag === "after" ? "ENEMIGOS DESPUES (HEAD) - 35 tipos x 3 vistas - camara pecho ~3m, recorte+15%, sin HUD" : "ENEMIGOS ANTES (ee3469e) - 35 tipos - 3/4 - camara identica") + ")");
  const rows = [];
  for (let i = 0; i < KINDS.length; i++) {
    const kind = KINDS[i];
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    const y = 52 + i * rowH;
    const label = KIND_LABEL[kind] || kind;
    let meta;
    try { meta = await evalJs("__aud3.modelRow(" + JSON.stringify(kind) + "," + JSON.stringify(eNum) + "," + JSON.stringify(label) + "," + JSON.stringify(views) + "," + y + "," + cw + "," + ch + "," + x0 + "," + gap + ")"); }
    catch (e) { meta = { ok: false, notes: ["driver: " + String(e.message).slice(0, 160)] }; }
    if (meta.ok) await evalJs("__aud3.drawBar(" + x0 + "," + y + "," + (W - 2 * x0) + ",24," + JSON.stringify(eNum + " · " + label + " · " + kind + " · vida real " + meta.maxHp) + ")");
    else await evalJs("__aud3.drawBar(" + x0 + "," + y + "," + (W - 2 * x0) + ",24," + JSON.stringify(eNum + " · " + label + " · " + kind + " · FALLO: " + (meta.notes || []).join(" ")) + ")");
    rows.push(meta);
    const vs = Object.entries(meta.views || {}).map(([v, m]) => v + (m.ok ? " lum=" + m.lum + " occ=" + m.occ + (m.pass ? "" : " !QA") : ":FAIL"));
    log("  " + eNum + " " + kind + " " + (meta.ok ? "hp=" + meta.maxHp + " " + vs.join(" | ") : "FAIL " + JSON.stringify(meta.notes || [])));
    MAN[tag === "after" ? "after" : "before"] = { file: path.basename(file), W, H, rows };
    saveMan();
  }
  const info = await evalJs("__aud3.finishSheet()");
  log("  sheet " + JSON.stringify(info));
  await pullPng(file);
  const fails = rows.filter((r) => !r.ok).length;
  const qaBad = rows.flatMap((r) => Object.values(r.views || {})).filter((v) => v.ok && !v.pass);
  log("  filas=" + rows.length + " fail=" + fails + " celdas QA-fuera=" + qaBad.length + "/" + rows.flatMap((r) => Object.values(r.views || {})).filter((v) => v.ok).length);
}
async function seqSection(kindList, mode) {
  const tagA = mode === "alerta" ? "alerta" : "carrera";
  const cw = 456, ch = 356, gap = 8, x0 = 12, labelH = 30;
  const rowsN = kindList.length;
  const W = x0 + 4 * (cw + gap) + 4;
  const H = 52 + rowsN * (labelH + 2 * ch + 12 + gap) + 14;
  const file = path.join(OUT, "G_s_" + tagA + "_" + (SEC === "beforeseq" ? "before" : "after") + ".png");
  await evalJs("__aud3.beginSheet(" + W + "," + H + "," + JSON.stringify((SEC === "beforeseq" ? "ANTES (ee3469e) " : "DESPUES (HEAD) ") + tagA + " - 8 fotogramas x 100 ms") + ")");
  const rec = { file: path.basename(file), W, H, seqs: [] };
  for (let r = 0; r < rowsN; r++) {
    const kind = kindList[r];
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    const su = await evalJs("__aud3.setup" + (mode === "alerta" ? "Alerta" : "Carrera") + "(" + JSON.stringify(kind) + ")");
    if (!su.ok) { log("  " + tagA + " " + kind + " SETUP FAIL " + JSON.stringify(su.notes || [])); rec.seqs.push({ kind, eNum, setup: su, frames: [] }); continue; }
    const yLab = 52 + r * (labelH + 2 * ch + 12 + gap);
    await evalJs("__aud3.drawBar(" + x0 + "," + yLab + "," + (W - 24) + ",24," + JSON.stringify(eNum + " · " + KIND_LABEL[kind] + " · " + kind + (mode === "carrera" ? " (vel persecucion " + su.chaseSpeed + " m/s)" : " (alerta al asomar el jugador en f3)")) + ")");
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const col = f % 4, row = Math.floor(f / 4);
      const x = x0 + col * (cw + gap), y = yLab + labelH + 6 + row * (ch + gap);
      const cap = mode === "alerta" ? "f" + f + " · " + (f * 100) + " ms" : "f" + f + " · " + (f * 100) + " ms";
      const fm = await evalJs("__aud3." + (mode === "alerta" ? "alerta" : "carrera") + "Frame(" + f + "," + x + "," + y + "," + cw + "," + ch + "," + JSON.stringify(cap) + ")");
      frames.push(fm);
      log("  " + tagA + " " + kind + " f" + f + " " + JSON.stringify(mode === "alerta" ? { alertT: fm.alertT, sees: fm.sees, rotY: fm.rotY } : { v: fm.speedNow, x: fm.posX }));
    }
    rec.seqs.push({ kind, eNum, setup: su, frames });
    (MAN["seq" + (SEC === "beforeseq" ? "Before" : "After")] ||= {})[tagA] = rec;
    saveMan();
  }
  const info = await evalJs("__aud3.finishSheet()");
  await pullPng(file);
  log("  seq sheet " + JSON.stringify(info));
}

// ---------- main ----------
async function main() {
  await waitRam(3, 25);
  if (await cdpAlive()) {
    if (fs.existsSync(PID_PATH)) log("reutilizando chrome propio en :" + PORT);
    else { log("ERROR: puerto " + PORT + " ocupado por chrome ajeno (usa --port)"); process.exit(2); }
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
  await evalJs("__aud3.boot()");

  let didBefore = false;
  try {
    if (SEC === "after") { await modelsSheet("after", SMOKE ? ["threequarter"] : VIEWS); }
    else if (SEC === "afterseq") {
      await seqSection(ALERT_KINDS, "alerta");
      await seqSection(RUN_KINDS, "carrera");
    }
    else if (SEC === "before") {
      checkoutBefore(); didBefore = true;
      await reloadBoot("antes");
      await modelsSheet("before", ["threequarter"]);
    }
    else if (SEC === "beforeseq") {
      checkoutBefore(); didBefore = true;
      await reloadBoot("antes-seq");
      await seqSection(ALERT_KINDS, "alerta");
      await seqSection(RUN_KINDS, "carrera");
    }
    else { log("sec desconocida " + SEC); process.exit(1); }
  } finally {
    if (didBefore) {
      try { restoreHead(); } catch (e) { log("ERROR restaurando HEAD: " + e.message); }
      try { await reloadBoot("restaurado"); } catch (e) { log("AVISO reload post-restore: " + e.message); }
    }
  }
  saveMan();
  log("=== COMPLETADO " + SEC + " ===");
  if (!A.keep) killChrome();
  process.exit(0);
}
main().catch(async (e) => {
  log("ERROR: " + e.message);
  try { const st = gitRun(["status", "--porcelain", "--", "src"]); if (st.out.trim()) restoreHead(); } catch {}
  if (!A.keep) killChrome();
  process.exit(1);
});
