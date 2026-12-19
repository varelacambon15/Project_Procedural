// Capturas de enemigos 16-12 (PASO 1-3). Hojas compuestas DENTRO de la pagina: cada celda hace
// renderNow + drawImage(del canvas WebGL al canvas 2D de la hoja) en el MISMO tick (probado 16-12:
// preserveDrawingBuffer=false impide leer los pixeles mas tarde, y Page.captureScreenshot llega tarde
// y sale lisa; drawImage sincrono si funciona). QA por pixeles sobre esos mismos pixels: fondo real por
// esquinas + umbral dinamico (el tonemapping altera el color de scene.background), brillo medio del
// enemigo 50-200 y ocupacion vertical >= 60 % del recorte; si baja de 50 sube luz ambiental de relleno
// y re-renderiza (hasta 9 pasos de +1,4; umbrales lum 55-210 y ocupacion 0,62). Etiqueta por celda:
// E01..E35, nombre, vida real (maxHp medido en spawn) y vista.
// Camara al pecho (62 % del alto del bbox) a >=3 m, recorte margen 15 %, fondo liso (mallas del mundo
// ocultas en runtime), sin HUD (CSS + debug.noGun). Orden E = orden de KINDS en src/game/dummies.ts.
// Secciones: --sec after|afterseq|before|beforeseq [--smoke] [--keep] [--noco] [--url] [--kinds a,b].
// --noco: no toca src/ (para un servidor que ya apunta al commit deseado). Ojo con el servidor: :5211 es el
// worktree ANTES en ee3469e; el HEAD de esta rama se sirve con vite en :5213 usando vite.capturas-16-12.config.ts.
// Sin --noco hace checkout temporal de src/ a ee3469e y restaura HEAD al terminar (verificado con git status).
// Uso remoto: node tools\audit\cdp-capture-16-12.mjs --sec after --noco --url http://127.0.0.1:5213/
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
// --filetag: sufijo del archivo y del hueco del manifiesto, para recapturar un subconjunto (p. ej. los
// humanoides del 16/12) sin pisar la hoja de los 35 tipos que ya esta capturada.
const FTAG = A.filetag ? "-" + String(A.filetag) : "";
const SMOKE = !!A.smoke;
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
if (SMOKE && !A.kinds) KINDS = ["basic", "spider", "roller", "mech"];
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
  var g = null, V3 = null, cam = null, d = null, seq = null, rc = null;
  var VIEW_ES = { front: "Frente", threequarter: "3/4", profile: "Perfil" };
  var sheet = null, sctx = null, png = "";
  var hidden = [], fillLight = null, fillI = 0, AmbientCtor = null, HemiCtor = null;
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
    // "glitch" se oculta a si mismo 1 frame de cada 16 (~6 %) y durante el salto: para hoja de modelos se fuerza visible
    if (d) { d.group.visible = true; if (d.body) d.body.visible = true; }
    rc.updateMatrixWorld(true);
    g.renderer.render(g.scene, rc);
  }
  function boundsOf(root) {
    if (root.updateMatrixWorld) root.updateMatrixWorld(true);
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
      var p = new V3(xs[a], ys[b], zs[c]).project(rc);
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
    rc.position.set(aim.x + Math.sin(az) * dist, aim.y, aim.z + Math.cos(az) * dist);
    rc.up.set(0, 1, 0);
    rc.lookAt(aim.x, aim.y - 0.1, aim.z);
    rc.updateMatrixWorld(true);
    rc.matrixWorldInverse.copy(rc.matrixWorld).invert();
  }
  // Camara al pecho (62 % del alto del bbox), a 3 m como minimo; se aleja solo si el modelo no entra.
  function fitAndPlace(az) {
    var box = boundsOf(d.group);
    if (!box) return null;
    var size = box.max.clone().sub(box.min);
    var aim = new V3((box.min.x + box.max.x) / 2, box.min.y + size.y * 0.62, (box.min.z + box.max.z) / 2);
    var rad = 0.5 * Math.sqrt(size.x * size.x + size.y * size.y + size.z * size.z);
    var fovV = rc.fov * Math.PI / 180;
    var fovH = 2 * Math.atan(Math.tan(fovV / 2) * (rc.aspect || 16 / 9));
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
  // Mide sobre el canvas 2D de la hoja YA pintado (misma llamada sync tras drawImage del WebGL).
  // (x,y,w,h) = rectangulo real de la imagen del juego dentro de la celda; el fondo se toma de SUS esquinas.
  function measureRect(x, y, w, h) {
    if (w < 12 || h < 12) return { lum: -1, occ: 0, frac: 0, bg: [0, 0, 0] };
    var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    var cx2 = cv.getContext("2d", { willReadFrequently: true });
    cx2.drawImage(sheet, x, y, w, h, 0, 0, w, h);
    var px = cx2.getImageData(0, 0, w, h).data;
    var cs = [[1, 1], [w - 5, 1], [1, h - 5], [w - 5, h - 5]];
    var br = 0, bg = 0, bb = 0, samples = [], i, ci, ox, oy;
    for (ci = 0; ci < cs.length; ci++) for (oy = 0; oy < 4; oy++) for (ox = 0; ox < 4; ox++) {
      i = ((cs[ci][1] + oy) * w + cs[ci][0] + ox) * 4;
      br += px[i]; bg += px[i + 1]; bb += px[i + 2];
      samples.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
    }
    var n = samples.length;
    br = Math.round(br / n); bg = Math.round(bg / n); bb = Math.round(bb / n);
    var mb = samples.reduce(function (a, b) { return a + b; }, 0) / n, sd = 0;
    for (i = 0; i < n; i++) sd += (samples[i] - mb) * (samples[i] - mb);
    sd = Math.sqrt(sd / n);
    var thr = Math.max(16, 5 + 2.2 * sd);
    var sum = 0, cnt = 0, minR = 1e9, maxR = -1;
    for (var yy = 0; yy < h; yy++) {
      var inRow = 0;
      for (var xx = 0; xx < w; xx++) {
        i = (yy * w + xx) * 4;
        if (Math.abs(px[i] - br) + Math.abs(px[i + 1] - bg) + Math.abs(px[i + 2] - bb) > thr) {
          inRow++; cnt++;
          sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        }
      }
      if (inRow >= 3) { if (yy < minR) minR = yy; if (yy > maxR) maxR = yy; }
    }
    if (!cnt) return { lum: -1, occ: 0, frac: 0, bg: [br, bg, bb], minR: 0, maxR: 0, span: 0 };
    return {
      lum: Math.round(sum / cnt), occ: +((maxR - minR + 1) / h).toFixed(2), frac: +(cnt / (w * h)).toFixed(2),
      bg: [br, bg, bb], minR: minR, maxR: maxR, span: maxR - minR + 1
    };
  }
  // Celda sincrona: render + copiar al canvas de la hoja + QA (ajusta luz y repite) + caption.
  function shoot(clip0, azOrAim, x, y, w, h, caption, isAim) {
    if (!clip0) return { ok: false, notes: ["sin clip"] };
    var q = null, m = { ok: true };
    var clip = { x: clip0.x, y: clip0.y, width: clip0.width, height: clip0.height }, tight = 0;
    for (var tries = 0; tries < 9; tries++) {
      renderNow();
      // copiar la region al canvas 2D (misma synchronous tick: unica forma de leer WebGL aqui)
      var el = g.renderer.domElement, sc = el.width / (el.clientWidth || el.width);
      var s = Math.min(w / clip.width, h / clip.height);
      var dw = Math.round(clip.width * s), dh = Math.round(clip.height * s);
      var dx = x + Math.round((w - dw) / 2), dy = y + Math.round((h - dh) / 2);
      sctx.fillStyle = "#0b0e14"; sctx.fillRect(x, y, w, h);
      sctx.drawImage(el, clip.x * sc, clip.y * sc, clip.width * sc, clip.height * sc, dx, dy, dw, dh);
      sctx.fillStyle = "rgba(10,12,18,0.78)"; sctx.fillRect(x, y, w, 22);
      sctx.fillStyle = "#cdd7e8"; sctx.font = "15px sans-serif";
      sctx.fillText(caption, x + 6, y + 16);
      var my = Math.max(dy, y + 23);
      q = measureRect(dx, my, dw, dy + dh - my);
      if (q.lum < 0) break;
      if (q.lum < 55 && setFill(fillI + 1.4)) { m.fillUp = +fillI.toFixed(2); continue; }
      if (q.lum > 210 && fillI > 0.1) { setFill(Math.max(0, fillI - 1.0)); continue; }
      // recorte holgado: aprieta solo en vertical (escala uniforme, no deforma) hasta cubrir >=62 % del alto
      if (q.occ < 0.62 && tight < 3 && q.frac < 0.9) {
        var vwv = VW();
        var spanSrc = q.span / s;
        var cenSrc = clip.y + (my - dy) / s + (q.minR + q.span / 2) / s;
        var nh = Math.max(spanSrc / 0.66, spanSrc * 1.12, 40);
        if (nh >= clip.height - 1) break;
        var ny = Math.round(cenSrc - nh / 2);
        if (ny < 0) ny = 0;
        if (ny + nh > vwv.h) ny = Math.max(0, Math.round(vwv.h - nh));
        clip = { x: clip.x, y: ny, width: clip.width, height: Math.round(nh) };
        tight++; m.tight = tight; continue;
      }
      break;
    }
    m.clip = clip; m.lum = q.lum; m.occ = q.occ; m.frac = q.frac; m.bg = q.bg;
    m.fill = +fillI.toFixed(2);
    m.pass = q.lum >= 50 && q.lum <= 200 && q.occ >= 0.6;
    // diagnostico 16-12: centro leido del WebGL directamente vs lo que quedo en la hoja
    try {
      var t = document.createElement("canvas"); t.width = 16; t.height = 16;
      var tc = t.getContext("2d", { willReadFrequently: true });
      tc.drawImage(el, (clip.x + clip.width / 2) * sc - 8, (clip.y + clip.height / 2) * sc - 8, 16, 16, 0, 0, 16, 16);
      var p = tc.getImageData(0, 0, 16, 16).data, sr = 0, sg = 0, sb = 0, ii, n2 = p.length / 4;
      for (ii = 0; ii < p.length; ii += 4) { sr += p[ii]; sg += p[ii + 1]; sb += p[ii + 2]; }
      var sp = sctx.getImageData(dx + Math.round(dw / 2) - 4, my + Math.round((dy + dh - my) / 2) - 4, 8, 8).data;
      var ar = 0, ag = 0, ab = 0, n3 = sp.length / 4;
      for (ii = 0; ii < sp.length; ii += 4) { ar += sp[ii]; ag += sp[ii + 1]; ab += sp[ii + 2]; }
      m.dbg = { direct: [Math.round(sr / n2), Math.round(sg / n2), Math.round(sb / n2)], sheet: [Math.round(ar / n3), Math.round(ag / n3), Math.round(ab / n3)], al: sp[3], dw: dw, dh: dh, my: my };
    } catch (e) { m.dbg = { err: String(e.message).slice(0, 80) }; }
    return m;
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
    cam = null; rc = null;
    g.scene.traverse(function (o) { if (o.isPerspectiveCamera && o.parent === g.scene && !cam) cam = o; });
    g.scene.traverse(function (o) { if (o.isPerspectiveCamera && !rc) rc = o; });
    if (rc) {
      var CK2 = rc.constructor;
      var vw0 = VW();
      rc = new CK2(45, vw0.w / vw0.h, 0.1, 2000);
      rc.updateProjectionMatrix();
    }
    g.scene.traverse(function (o) {
      if (o.isAmbientLight && !AmbientCtor) AmbientCtor = o.constructor;
      if (o.isHemisphereLight && !HemiCtor) HemiCtor = o.constructor;
    });
    var CK = (g.scene.background && g.scene.background.constructor) || null;
    if (!CK) g.scene.traverse(function (o) { if (!CK && o.isMesh && o.material && o.material.color) CK = o.material.color.constructor; });
    if (CK) g.scene.background = new CK(21 / 255, 26 / 255, 34 / 255);
    g.scene.fog = null;
    setFill(0);
    stepN(60);
    return { cam: !!cam, rc: !!rc, ambient: !!AmbientCtor, hemi: !!HemiCtor, vw: VW() };
  }
  async function beginRow(kind) {
    clearAll();
    fillI = 0; if (fillLight) fillLight.intensity = 0;
    d = g.waves.spawnAt(kind, new V3(0, 0, 15));
    if (!d) return { ok: false, notes: ["spawnAt null"] };
    d.group.position.set(0, 0, 10);
    d.group.rotation.y = Math.PI;
    var ready = await waitModel(d);
    // velocidad real que el juego le dio al spawning (la usa la secuencia de carrera antes de anular el chase)
    var cs = d.chase ? d.chase.speed : 0;
    d.chase = null;
    if (d.bar) d.bar.visible = false;
    stepN(24);
    return { ok: true, glb: !!(d.model && d.model.fromGlb), humanoid: !!(d.model && d.model.humanoid), maxHp: d.maxHp, chaseSpeed: +cs.toFixed(2), modelReady: ready };
  }
  var AZ = { front: Math.PI, threequarter: Math.PI - Math.PI / 4, profile: Math.PI - Math.PI / 2 };
  function shootView(view, x, y, w, h, caption) {
    var fit = fitAndPlace(AZ[view] !== undefined ? AZ[view] : Math.PI);
    if (!fit) return { ok: false, notes: ["bounds vacio"] };
    var m = shoot(fit.clip, null, x, y, w, h, caption);
    m.dist = fit.dist; m.aimY = fit.aim[1]; m.boxSize = fit.boxSize;
    return m;
  }
  async function setupAlerta(kind) {
    var s = await beginRow(kind);
    if (!s.ok) return { ok: false, notes: s.notes };
    d.group.rotation.y = Math.PI + 0.9;
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    // re-arma la reaccion de alerta (enfriamiento 6 s del juego) para poder fotografiarla: solo runtime, no toca src
    d.alertT = 0; d.alertCool = 0; d.seenPrev = false;
    stepN(6);
    var fit = fitAndPlace(Math.PI - 0.7);
    if (!fit) return { ok: false, notes: ["bounds vacio"] };
    seq = { mode: "alerta", kind: kind, az: Math.PI - 0.7, dist: fit.dist, aim: fit.aim };
    return { ok: true, glb: s.glb, maxHp: s.maxHp };
  }
  // datos de la pose que cambian con la reaccion (cadera/pecho/giro del torso GLB/zancada)
  function poseInfo() {
    var o = { bodyRotX: 0, bodyY: 0, legRot: null, legName: "", torsoY: null };
    try {
      if (d.body) { o.bodyRotX = +d.body.rotation.x.toFixed(3); o.bodyY = +d.body.position.y.toFixed(3); }
      var rig = d.model && d.model.rig;
      if (d.spiderLegs && d.spiderLegs.length) { o.legRot = +d.spiderLegs[0].g.rotation.y.toFixed(3); o.legName = "pata_aranita"; }
      else if (d.legs && d.legs.length) { o.legRot = +d.legs[0].rotation.x.toFixed(3); o.legName = "pierna_proc"; }
      else if (d.rollBall) { o.legRot = +d.rollBall.rotation.x.toFixed(3); o.legName = "bola"; }
      else if (rig && rig.get) {
        var names = ["mov_pata_1", "mov_pierna_izq", "mov_brazo_izq", "mov_alita_1"];
        for (var ni = 0; ni < names.length; ni++) {
          var lnode = rig.get(names[ni]);
          if (lnode) { o.legRot = +(names[ni].indexOf("pata") >= 0 ? lnode.rotation.z : lnode.rotation.y).toFixed(3); o.legName = names[ni]; break; }
        }
        var t = rig.get("mov_torso"); if (t) o.torsoY = +t.rotation.y.toFixed(3);
      }
    } catch (e) { o.poseErr = String(e.message).slice(0, 60); }
    return o;
  }
  function alertaFrame(i, x, y, w, h) {
    if (!seq || seq.mode !== "alerta") return { ok: false, notes: ["sin setupAlerta"] };
    var trace = null;
    if (i === 3) {
      g.player.pos.set(rc.position.x, 0, rc.position.z);
      g.player.vel.set(0, 0, 0);
      d.chase = { target: function () { return g.player.pos; }, speed: 0, range: 6, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
      d.alertCool = 0; d.seenPrev = false; d.alertT = 0;
      // traza paso a paso el flanco de vision (diagnostico: confirma que la reaccion arranca de verdad)
      trace = [];
      for (var s = 0; s < 6; s++) {
        stepN(1);
        trace.push({ s: s + 1, a: +(d.alertT || 0).toFixed(3), prev: !!d.seenPrev, sees: !!d.seesPlayer, cool: +(d.alertCool || 0).toFixed(2), spot: +(d.spotT || 0).toFixed(2), rot: +d.group.rotation.y.toFixed(3) });
      }
    } else stepN(6);
    placeCam(new V3(seq.aim[0], seq.aim[1], seq.aim[2]), seq.az, seq.dist);
    renderNow();
    var box = boundsOf(d.group);
    var p = poseInfo();
    var m = { ms: i * 100, alertT: +(d.alertT || 0).toFixed(3), sees: !!d.seesPlayer, rotY: +d.group.rotation.y.toFixed(3), bodyRotX: p.bodyRotX, bodyY: p.bodyY, torsoY: p.torsoY };
    var sh = box ? shoot(clipFromRect(projectBox(box)), null, x, y, w, h,
      "f" + i + " - " + (i * 100) + " ms - alerta " + m.alertT + " s - ve " + (m.sees ? 1 : 0) + " - rotY " + m.rotY + " - torso " + (p.torsoY === null ? "-" : p.torsoY) + " - pecho " + p.bodyRotX) : { ok: false, notes: ["sin bounds"] };
    m.ok = sh.ok !== false;
    m.lum = sh.lum; m.occ = sh.occ; m.frac = sh.frac; m.clip = sh.clip;
    if (trace) m.trace = trace;
    if (sh.notes) m.notes = sh.notes;
    return m;
  }
  async function setupCarrera(kind) {
    var s = await beginRow(kind);
    if (!s.ok) return { ok: false, notes: s.notes };
    d.group.position.set(-3.2, 0, 10);
    d.group.rotation.y = Math.PI / 2;
    var sp = s.chaseSpeed > 0 ? s.chaseSpeed : 2.6;
    g.player.pos.set(0, 0, -40); g.player.vel.set(0, 0, 0);
    d.speedNow = 0; d.walkT = 0;
    stepN(2);
    var ctr = d.center.clone();
    seq = { mode: "carrera", kind: kind, az: Math.PI + 0.4, dist: 4.2, aim: [-1.2, Math.max(0.55, ctr.y), 10], tgt: new V3(14, 0, 10), sp: sp };
    return { ok: true, glb: s.glb, maxHp: s.maxHp, chaseSpeed: sp };
  }
  function carreraFrame(i, x, y, w, h) {
    if (!seq || seq.mode !== "carrera") return { ok: false, notes: ["sin setupCarrera"] };
    if (i === 1) {
      d.chase = { target: function () { return seq.tgt; }, speed: seq.sp, range: 0.5, interval: 1e9, damage: 0, cd: 1e9, onAttack: function () {} };
    }
    if (i > 0) stepN(6);
    var box = boundsOf(d.group);
    if (!box) return { ok: false, notes: ["sin bounds"] };
    // la camara sigue al corredor (mismo az/dist): el recorte lo mantiene centrado
    var sz = box.max.clone().sub(box.min);
    var aim = new V3((box.min.x + box.max.x) / 2, box.min.y + sz.y * 0.62, (box.min.z + box.max.z) / 2);
    placeCam(aim, seq.az, seq.dist);
    renderNow();
    var p = poseInfo();
    var m = { ok: true, ms: i * 100, speedNow: +(d.speedNow || 0).toFixed(2), posX: +d.group.position.x.toFixed(2), walkT: +(d.walkT || 0).toFixed(2), legRot: p.legRot, legName: p.legName };
    var sh = shoot(clipFromRect(projectBox(box)), null, x, y, w, h, "f" + i + " - " + (i * 100) + " ms - v " + m.speedNow + " m/s - x " + m.posX + " - zancada " + (p.legRot === null ? "-" : p.legRot));
    m.ok = sh.ok !== false;
    m.lum = sh.lum; m.occ = sh.occ; m.clip = sh.clip;
    if (sh.notes) m.notes = sh.notes;
    return m;
  }
  function beginSheet(w, h, title) {
    sheet = document.createElement("canvas"); sheet.width = w; sheet.height = h;
    sctx = sheet.getContext("2d", { willReadFrequently: true });
    sctx.fillStyle = "#0d1017"; sctx.fillRect(0, 0, w, h);
    sctx.fillStyle = "#e8ecf4"; sctx.font = "bold 26px sans-serif";
    sctx.fillText(title, 14, 34);
    png = "";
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
  // ---- diagnostico 16-12: por que el render sale liso ----
  function diag(view) {
    if (!d) return { err: "sin enemigo (beginRow primero)" };
    var info = g.renderer.info.render;
    var kids = [], n = 0, vis = 0;
    d.group.traverse(function (o) {
      n++;
      if (o.isMesh) { kids.push({ t: o.type, v: !!o.visible, cast: !!o.castShadow, mat: (o.material && o.material.type) || "?", op: o.material ? o.material.opacity : 1 }); if (o.visible) vis++; }
    });
    var el = g.renderer.domElement, sc = el.width / (el.clientWidth || el.width);
    function sample(tag) {
      var t = document.createElement("canvas"); t.width = 16; t.height = 16;
      var tc = t.getContext("2d", { willReadFrequently: true });
      var box = boundsOf(d.group);
      var fit = projectBox(box); var c = clipFromRect(fit);
      tc.drawImage(el, (c.x + c.width / 2) * sc - 8, (c.y + c.height / 2) * sc - 8, 16, 16, 0, 0, 16, 16);
      var p = tc.getImageData(0, 0, 16, 16).data;
      return { tag: tag, c: [c.x, c.y, c.width, c.height], px: [p[0], p[1], p[2], p[3]], mid: [p[256], p[257], p[258], p[259]] };
    }
    var fit = fitAndPlace(AZ[view] || Math.PI);
    var out = { dInScene: d.group.parent === g.scene, dPos: d.group.position.toArray(), nObjs: n, meshes: kids.slice(0, 8), visMeshes: vis,
      camFound: !!cam, rcPos: rc ? rc.position.toArray().map(function (v) { return +v.toFixed(2); }) : null, rcFov: rc ? rc.fov : null, fit: fit ? { dist: fit.dist, aim: fit.aim, clip: fit.clip } : null,
      infoBefore: { calls: info.calls, tris: info.triangles } };
    renderNow();
    out.afterRenderNow = { calls: info.calls, tris: info.triangles, px: sample("renderNow") };
    // restaurar visibilidad y render del mundo entero con rc
    for (var i = 0; i < hidden.length; i++) hidden[i].visible = true;
    hidden = [];
    rc.updateMatrixWorld(true);
    g.renderer.render(g.scene, rc);
    out.renderFull = { calls: info.calls, tris: info.triangles, px: sample("full") };
    return out;
  }
  // ---- sonda 16-12 (pase 2/3): coste real por tipo. Las llamadas se miden por resta (escena con el
  // dummy menos escena sin el dummy) porque el entorno aporta un fijo que varia entre sesiones.
  function probeKind() {
    var meshes = 0, tris = 0, conMap = 0, mats = {}, seen = [];
    d.group.traverse(function (o) {
      var m = o; if (!m.isMesh || !m.visible) return;
      meshes++;
      var g2 = m.geometry;
      if (g2 && g2.attributes && g2.attributes.position) tris += (g2.index ? g2.index.count : g2.attributes.position.count) / 3;
      var mt = m.material;
      if (mt) {
        var nm = mt.name || mt.type; mats[nm] = (mats[nm] || 0) + 1;
        if (seen.indexOf(mt) < 0) { seen.push(mt); if (mt.map) conMap++; }
      }
    });
    var inf = g.renderer.info;
    // El juego trabaja con info.autoReset=false (los contadores quedan congelados: explica los valores
    // uniformes de las pasadas de 20:0x). Para la resta hay que resetear a mano entre render y render.
    var ar = inf.autoReset; inf.autoReset = true;
    fitAndPlace(Math.PI); // (sin encuadrar, el dummy queda fuera de la pirámide y el cull lo borra: llamadas 0)
    renderNow(); var ca = inf.render.calls, ta = inf.render.triangles;
    // renderNow fuerza visible al dummy (caso glitch): para la pasada sin dummy se retira d un momento.
    var dd = d; d = null;
    renderNow(); var cb = inf.render.calls, tb = inf.render.triangles;
    d = dd; inf.autoReset = ar;
    return {
      meshes: meshes, trisGeo: Math.round(tris), materiales: seen.length, ranuras: mats, mallasConMapa: conMap,
      calls: ca - cb, trisRender: ta - tb,
      texturasGPU: inf.memory.textures, geomsGPU: inf.memory.geometries,
      programas: inf.programs ? inf.programs.length : -1
    };
  }
  return { boot: boot, beginRow: beginRow, shootView: shootView, setupAlerta: setupAlerta, alertaFrame: alertaFrame,
    setupCarrera: setupCarrera, carreraFrame: carreraFrame, beginSheet: beginSheet, drawBar: drawBar, finishSheet: finishSheet, diag: diag, probeKind: probeKind,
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
  const file = path.join(OUT, "G_H_" + tag + FTAG + ".png");
  // Título con el HEAD real y el número de tipos de la hoja: sirve tanto para la hoja de los 35
  // como para la recaptura de los humanoides del 16/12 (`--kinds`), que es lo que se mira después.
  const head = gitRun(["rev-parse", "--short", "HEAD"]).out.trim() || "?";
  await evalJs("__aud3.beginSheet(" + W + "," + H + "," + JSON.stringify(
    tag === "after"
      ? "ENEMIGOS DESPUES (HEAD " + head + ") - " + KINDS.length + " tipos x " + views.length + " vistas - camara pecho >=3m, recorte+15%, sin HUD"
      : "ENEMIGOS ANTES (" + BEFORE_COMMIT + ") - " + KINDS.length + " tipos - " + views.length + "/4 - camara identica") + ")");
  const rows = [];
  for (let i = 0; i < KINDS.length; i++) {
    const kind = KINDS[i];
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    const y = 52 + i * rowH;
    const label = KIND_LABEL[kind] || kind;
    let meta;
    try { meta = await evalJs("__aud3.beginRow(" + JSON.stringify(kind) + ")"); }
    catch (e) { meta = { ok: false, notes: ["beginRow: " + String(e.message).slice(0, 160)] }; }
    if (meta.ok) {
      meta.views = {};
      for (let vi = 0; vi < views.length; vi++) {
        const view = views[vi];
        let vm = { ok: false, notes: ["sin disparo"] };
        try {
          vm = await evalJs("__aud3.shootView(" + JSON.stringify(view) + "," + (x0 + vi * (cw + gap)) + "," + (y + 30) + "," + cw + "," + ch + "," +
            JSON.stringify(eNum + " " + label + " hp " + Math.round(meta.maxHp) + " - " + VIEW_ES[view]) + ")");
        } catch (e) { vm = { ok: false, notes: ["shootView: " + String(e.message).slice(0, 160)] }; }
        meta.views[view] = vm;
      }
    }
    const barTxt = meta.ok
      ? eNum + " · " + label + " · " + kind + " · vida real " + Math.round(meta.maxHp) + (meta.glb ? " · GLB" : " · procedural")
      : eNum + " · " + label + " · " + kind + " · FALLO " + (meta.notes || []).join(" ").slice(0, 90);
    try { await evalJs("__aud3.drawBar(" + x0 + "," + y + "," + (W - 2 * x0) + ",24," + JSON.stringify(barTxt) + ")"); } catch {}
    rows.push({ eNum, kind, label, y, ...meta });
    const vs = Object.entries(meta.views || {}).map(([v, m]) => v + (m.ok ? " lum=" + m.lum + " occ=" + m.occ + " bg=" + JSON.stringify(m.bg) + " dbg=" + JSON.stringify(m.dbg) + (m.pass ? "" : " !QA") : ":FAIL " + JSON.stringify(m.notes || [])));
    log("  " + eNum + " " + kind + " " + (meta.ok ? "hp=" + Math.round(meta.maxHp) + " " + vs.join(" | ") : "FAIL " + JSON.stringify(meta.notes || [])));
    MAN[(tag === "after" ? "after" : "before") + FTAG] = { file: path.basename(file), W, H, rows };
    saveMan();
  }
  const info = await evalJs("__aud3.finishSheet()");
  log("  sheet " + JSON.stringify(info));
  await pullPng(file);
  const fails = rows.filter((r) => !r.ok).length;
  const cells = rows.flatMap((r) => Object.values(r.views || {}));
  const qaBad = cells.filter((v) => v.ok && !v.pass);
  log("  filas=" + rows.length + " fail=" + fails + " celdas=" + cells.filter((v) => v.ok).length + " QA-fuera=" + qaBad.length + (qaBad.length ? " -> " + qaBad.map((v) => v.lum + "/" + v.occ).join(",") : ""));
}
async function seqSection(kindList, mode) {
  const side = SEC === "beforeseq" ? "before" : "after";
  const cw = 456, ch = 356, gap = 8, x0 = 12, labelH = 28;
  const W = x0 + 4 * (cw + gap) + 4;
  const H = 52 + kindList.length * (labelH + 2 * (ch + gap)) + 14;
  const file = path.join(OUT, "G_s_" + mode + "_" + side + ".png");
  await evalJs("__aud3.beginSheet(" + W + "," + H + "," + JSON.stringify((side === "before" ? "ANTES (ee3469e) · " : "DESPUES (HEAD) · ") + mode + " · 8 fotogramas x 100 ms de sim, recorte al enemigo") + ")");
  const rec = { file: path.basename(file), W, H, seqs: [] };
  for (let r = 0; r < kindList.length; r++) {
    const kind = kindList[r];
    const eNum = "E" + String(ALL_KINDS.indexOf(kind) + 1).padStart(2, "0");
    let su;
    try { su = await evalJs("__aud3.setup" + (mode === "alerta" ? "Alerta" : "Carrera") + "(" + JSON.stringify(kind) + ")"); }
    catch (e) { su = { ok: false, notes: [String(e.message).slice(0, 160)] }; }
    if (!su.ok) { log("  " + mode + " " + kind + " SETUP FAIL " + JSON.stringify(su.notes || [])); rec.seqs.push({ kind, eNum, setup: su, frames: [] }); continue; }
    const yLab = 52 + r * (labelH + 2 * (ch + gap));
    const frames = [];
    for (let f = 0; f < 8; f++) {
      const col = f % 4, row = Math.floor(f / 4);
      const x = x0 + col * (cw + gap), y = yLab + labelH + 4 + row * (ch + gap);
      let fm;
      try { fm = await evalJs("__aud3." + mode + "Frame(" + f + "," + x + "," + y + "," + cw + "," + ch + ")"); }
      catch (e) { fm = { ok: false, notes: [String(e.message).slice(0, 160)] }; }
      frames.push(fm);
      log("  " + mode + " " + kind + " f" + f + " " + JSON.stringify(mode === "alerta"
        ? { alertT: fm.alertT, sees: fm.sees, rotY: fm.rotY, torso: fm.torsoY, pecho: fm.bodyRotX, cadera: fm.bodyY, lum: fm.lum, occ: fm.occ }
        : { v: fm.speedNow, x: fm.posX, walkT: fm.walkT, zancada: fm.legRot, nod: fm.legName, lum: fm.lum, occ: fm.occ }) + (fm.trace ? " TRACE " + JSON.stringify(fm.trace) : ""));
    }
    await evalJs("__aud3.drawBar(" + x0 + "," + yLab + "," + (W - 24) + ",24," + JSON.stringify(eNum + " · " + KIND_LABEL[kind] + " · " + kind + (mode === "carrera" ? " · vel persecucion " + su.chaseSpeed + " m/s" : " · vida real " + Math.round(su.maxHp) + " · el jugador asoma en f3")) + ")");
    rec.seqs.push({ kind, eNum, setup: su, frames });
    (MAN["seq" + (side === "before" ? "Before" : "After")] ||= {})[mode] = rec;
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
  if (A.probe) {
    // Sonda de coste por tipo (mallas, materiales, llamadas de dibujo y texturas) con el enemigo solo en pantalla.
    // El arma del generador llega asíncrona: sin espera hay filas que se miden sin ella (elite 25 vs 43 mallas
    // entre pasadas del mismo código) y el antes/después no es comparable.
    const head = gitRun(["rev-parse", "--short", "HEAD"]).out.trim() || "?";
    const rows = [];
    for (const kind of KINDS) {
      let s, p = null;
      try { s = await evalJs("__aud3.beginRow(" + JSON.stringify(kind) + ")"); } catch (e) { s = { ok: false, notes: [String(e.message).slice(0, 120)] }; }
      // Varias pasadas con descanso: el arma llega asíncrona y hubo filas sorprendidas a medio montar
      // (basic sin cuerpo en pv). La medida buena es la del estado completo => la de más mallas visibles.
      for (let t = 0; t < 5; t++) {
        await new Promise((r) => setTimeout(r, 1000));
        let q;
        try { q = await evalJs("__aud3.probeKind()"); } catch (e) { q = { err: String(e.message).slice(0, 120) }; }
        if (q && (!p || (q.meshes || 0) > (p.meshes || 0))) p = q;
      }
      rows.push({ kind, glb: !!(s && s.glb), ...p });
      log("  " + kind + " " + JSON.stringify(p));
    }
    const f = path.join(OUT, "P-coste" + FTAG + ".json");
    fs.writeFileSync(f, JSON.stringify({ head, url: URL, rows }, null, 1));
    log("sonda " + f + " head=" + head);
    killChrome();
    process.exit(0);
  }

  let didBefore = false;
  try {
    if (SEC === "after") { await modelsSheet("after", SMOKE ? ["threequarter"] : ["front", "threequarter", "profile"]); }
    else if (SEC === "afterseq") {
      await seqSection(ALERT_KINDS, "alerta");
      await seqSection(RUN_KINDS, "carrera");
    }
    else if (SEC === "before") {
      // --noco: el servidor ya apunta a un worktree en ee3469e (p. ej. C:\Github\PP-antes); no se toca src/
      if (!A.noco) { checkoutBefore(); didBefore = true; }
      await reloadBoot("antes");
      await modelsSheet("before", ["threequarter"]);
    }
    else if (SEC === "beforeseq") {
      if (!A.noco) { checkoutBefore(); didBefore = true; }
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
