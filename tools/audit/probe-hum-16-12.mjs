// Sonda geométrica 16-12 (PASO 0): arranca el juego en chrome headless (CDP) y vuelca, por tipo humanoide,
// la caja del grupo, las mallas visibles a nivel de suelo (posible peana), los pivotes mov_* de brazo con su
// ángulo hombro→codo→mano, y el estado del arma/scan. No edita nada; solo lee.
// Uso: node tools/audit/probe-hum-16-12.mjs [--url http://127.0.0.1:5213/] [--port 9355]
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";

const A = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith("--")) { const n = a.slice(2); A[n] = process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[++i] : true; }
}
const URL = A.url || "http://127.0.0.1:5213/";
const PORT = +(A.port || 9355);
const REPO = "C:\\Github\\PP-enemigos";
const PID_PATH = path.join(REPO, "capturas", "enemigos", ".chromeProbe.pid");
const HUM = ["small", "basic", "large", "sturdy", "elite", "boss", "caster", "warden", "carrion", "butcher", "polymorph", "mirror", "guardian", "gunner", "sniper", "medic", "commander", "glitch"];
const log = (s) => console.log(new Date().toISOString().slice(11, 19) + " " + s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const c = [];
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
  throw new Error("sin chrome");
}
function launchChrome(exe) {
  const udd = path.join(os.tmpdir(), "probe-chrome-" + PORT);
  const args = ["--remote-debugging-port=" + PORT, "--remote-allow-origins=*", "--window-size=1280,720",
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--user-data-dir=" + udd,
    "--no-first-run", "--mute-audio", "--hide-scrollbars"];
  if (/chrome\.exe$/i.test(exe)) args.push("--headless=new");
  const p = spawn(exe, [...args, URL], { detached: true, stdio: "ignore", windowsHide: true });
  fs.writeFileSync(PID_PATH, String(p.pid));
  log("chrome pid " + p.pid);
}
function killChrome() {
  if (!fs.existsSync(PID_PATH)) return;
  const pid = fs.readFileSync(PID_PATH, "utf8").trim();
  try { spawnSync("taskkill", ["/F", "/T", "/PID" , pid], { stdio: "ignore" }); log("chrome " + pid + " cerrado"); } catch {}
  try { fs.rmSync(PID_PATH); } catch {}
}
let ws, mid = 0;
const pend = new Map();
function send(method, params) {
  return new Promise((res, rej) => { const id = ++mid; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params: params || {} })); });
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
        ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const q = pend.get(m.id); pend.delete(m.id); m.error ? q.rej(new Error(m.error.message)) : q.res(m.result); } };
        ws.onclose = () => { for (const q of pend.values()) q.rej(new Error("ws cerrado")); };
        return;
      }
    } catch {}
    await sleep(1000);
  }
  throw new Error("sin target page :" + PORT);
}

const PAGE = String.raw`
window.__probe = (function () {
  var g = null, V3 = null;
  function stepN(n) { g.debug.manual = true; g.debug.noDraw = true; for (var i = 0; i < n; i++) g.step(1 / 60); }
  function clearAll() {
    try { g.waves.stop(); } catch (e) {}
    for (var i = g.dummies.length - 1; i >= 0; i--) { var x = g.dummies[i]; try { g.scene.remove(x.group); if (x.bar && x.bar.remove) x.bar.remove(); } catch (e) {} }
    g.dummies.length = 0;
  }
  function wbox(o) { // caja mundial de la subárbol de mallas visibles (sin saltar owned)
    var mn = new V3(1e9, 1e9, 1e9), mx = new V3(-1e9, -1e9, -1e9), found = false;
    o.updateMatrixWorld(true);
    o.traverse(function (m) {
      if (!m.isMesh || !m.geometry || !m.visible) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      var bb = m.geometry.boundingBox, mm = m.matrixWorld;
      var xs = [bb.min.x, bb.max.x], ys = [bb.min.y, bb.max.y], zs = [bb.min.z, bb.max.z];
      for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var c = 0; c < 2; c++) {
        var v = new V3(xs[a], ys[b], zs[c]).applyMatrix4(mm);
        found = true;
        if (v.x < mn.x) mn.x = v.x; if (v.x > mx.x) mx.x = v.x;
        if (v.y < mn.y) mn.y = v.y; if (v.y > mx.y) mx.y = v.y;
        if (v.z < mn.z) mn.z = v.z; if (v.z > mx.z) mx.z = v.z;
      }
    });
    return found ? { min: [mn.x, mn.y, mn.z].map(function (v) { return +v.toFixed(3); }), max: [mx.x, mx.y, mx.z].map(function (v) { return +v.toFixed(3); }) } : null;
  }
  function wp(o) { var v = new V3(); o.getWorldPosition(v); return [v.x, v.y, v.z].map(function (x) { return +x.toFixed(3); }); }
  function boot() {
    g = window.__game; V3 = g.player.pos.constructor;
    g.newGame();
    try { g.start.close(); } catch (e) {}
    g.state = "play";
    g.waves.mod = null; g.waves.forceMod = null;
    g.player.pos.set(0, 0, 7); g.player.yaw = Math.PI;
    g.debug.manual = true; g.debug.noDraw = true; g.debug.aim = false; g.debug.fire = false; g.debug.noGun = true;
    stepN(60);
    return true;
  }
  async function run(kinds) {
    if (!g) boot();
    var out = [];
    for (var ki = 0; ki < kinds.length; ki++) {
      var kind = kinds[ki];
      clearAll();
      var d = g.waves.spawnAt(kind, new V3(0, 0, 15));
      if (!d) { out.push({ kind: kind, err: "no spawn" }); continue; }
      d.group.position.set(0, 0, 10); d.group.rotation.y = Math.PI;
      var t = 0; while (!d.model && t < 12000) { await new Promise(function (r) { setTimeout(r, 200); }); t += 200; }
      if (d.bar) d.bar.visible = false;
      stepN(24);
      var rec = { kind: kind, alive: d.alive, fromGlb: !!(d.model && d.model.fromGlb), humanoid: !!(d.model && d.model.humanoid), scale: d.kind.scale || 1 };
      rec.groupBox = wbox(d.group);
      // hijos directos del grupo con malla a nivel de suelo o formas raras (anillos/discos)
      var floor = [];
      d.group.traverse(function (m) {
        if (!m.isMesh || !m.visible) return;
        var b = wbox(m); if (!b) return;
        var geo = m.geometry || {};
        var gname = (geo.constructor && geo.constructor.name) || (m.geometry && m.geometry.type) || "";
        var params = geo.parameters || {};
        if (b.max[1] < 0.25 || /Ring/.test(gname) || (params.outerRadius !== undefined && params.outerRadius > 0.5)) {
          floor.push({ name: m.name || (m.parent && m.parent.name) || "", mat: (m.material && m.material.name) || "", geo: gname, r0: params.innerRadius, r1: params.outerRadius, h: params.height, box: b, owned: !!(m.userData && m.userData.owned), op: m.material && m.material.opacity });
        }
      });
      rec.floor = floor;
      rec.scanOp = +((d.scan && d.scan.material.opacity) || 0).toFixed(2);
      // pivotes de brazo
      var rig = d.model && d.model.rig;
      if (rig) {
        rec.joints = {};
        var torso = rig.get("mov_torso");
        rec.joints.torsoBox = torso ? wbox(torso) : null;
        for (var i = 0; i < 2; i++) {
          var s = i ? "izq" : "der";
          var br = rig.get("mov_brazo_" + s), fa = rig.get("mov_antebrazo_" + s);
          if (!br || !fa) continue;
          var shp = wp(br), elp = wp(fa), fb = wbox(fa);
          rec.joints[s] = {
            shoulder: shp, elbowPivot: elp, forearmBox: fb,
            brRot: [+br.rotation.x.toFixed(3), +br.rotation.y.toFixed(3), +br.rotation.z.toFixed(3)],
            faRot: [+fa.rotation.x.toFixed(3), +fa.rotation.y.toFixed(3), +fa.rotation.z.toFixed(3)],
            brRest: br.userData.rest ? [+br.userData.rest.r.x.toFixed(3), +br.userData.rest.r.y.toFixed(3), +br.userData.rest.r.z.toFixed(3)] : null
          };
        }
      }
      // arma
      rec.gun = d.kind.gun || null; rec.shield = !!d.kind.shield;
      if (d.gunWrist) { rec.gunWristPos = wp(d.gunWrist); rec.gunWristRot = [+d.gunWrist.rotation.z.toFixed(3)]; }
      var gunMeshes = 0; d.group.traverse(function (m) { if (m.isMesh && m.userData && m.userData.noHit) gunMeshes++; });
      rec.noHitMeshes = gunMeshes;
      out.push(rec);
    }
    clearAll();
    return out;
  }
  return { boot: boot, run: run };
})();
"ok";
`;

async function main() {
  if (!(await (await fetch("http://127.0.0.1:" + PORT + "/json/version", { signal: AbortSignal.timeout(1500) }).then((r) => r.ok).catch(() => false)))) {
    launchChrome(findChrome());
    await sleep(4000);
  }
  await connect();
  await send("Page.enable");
  let ready = false;
  for (let t = 0; t < 120; t++) { try { if (await evalJs("!!(window.__game&&window.__game.waves&&window.__game.player)", false)) { ready = true; break; } } catch {} await sleep(1000); }
  if (!ready) {
    log("sin __game: " + JSON.stringify(await evalJs("[document.readyState, location.href, Object.keys(window).length]", false).catch((e) => String(e).slice(0, 120))));
    killChrome();
    throw new Error("el juego no expuso __game");
  }
  await evalJs(PAGE, false);
  log("boot " + JSON.stringify(await evalJs("__probe.boot()")));
  const data = await evalJs("__probe.run(" + JSON.stringify(HUM) + ")");
  const f = path.join(REPO, "capturas", "enemigos", "P-probe-humanoides-16-12.json");
  fs.writeFileSync(f, JSON.stringify(data, null, 1));
  log("volcado " + f + " (" + data.length + " tipos)");
  killChrome();
  return data;
}
const data = await main();
// resumen legible en consola
for (const r of data) {
  const gb = r.groupBox;
  const arm = r.joints ? ["der", "izq"].map((s) => { const j = r.joints[s]; if (!j) return ""; const dx = j.forearmBox ? (j.forearmBox.max[0] + j.forearmBox.min[0]) / 2 : 0; const spread = j.forearmBox ? +Math.max(Math.abs(j.forearmBox.max[2]), Math.abs(j.forearmBox.min[2])).toFixed(2) : "?"; const dy = j.forearmBox ? j.forearmBox.max[1] - j.forearmBox.min[1] : 0; const dzb = j.forearmBox ? Math.abs(j.forearmBox.max[2] - j.shoulder[2]) : 0; const dY = j.forearmBox ? j.shoulder[1] - j.forearmBox.min[1] : 0; return s + " hombro(" + j.shoulder[1].toFixed(2) + "," + j.shoulder[2].toFixed(2) + ") manoAlt=" + (j.forearmBox ? j.forearmBox.min[1].toFixed(2) : "?") + " abert=" + (dY ? (Math.atan2(dzb, dY) * 180 / Math.PI).toFixed(0) : "?") + "°"; }).join(" ") : "sin rig";
  console.log(`${r.kind.padEnd(10)} glb=${r.fromGlb} caja=${gb ? (gb.max[0] - gb.min[0]).toFixed(2) + "x" + (gb.max[1] - gb.min[1]).toFixed(2) + "x" + (gb.max[2] - gb.min[2]).toFixed(2) : "-"} suelo=${r.floor.length}${r.floor.length ? " [" + r.floor.map((f) => `${f.name || f.geo}y${f.box.max[1].toFixed(2)}r${f.r1 ?? "-"}`).join(",") + "]" : ""} scan=${r.scanOp} arma=${r.gun || (r.shield ? "escudo" : "-")} piezasinGolpe=${r.noHitMeshes} ${arm}`);
}
