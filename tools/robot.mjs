// Robot jugador (carril A, tarea robot-jugador): juega solo los 9 modos con semilla y apunta fallos.
// Sin Playwright: Chrome del sistema por CDP (WebSocket global de Node 26) + el cerebro existente
// (tools/bot/cerebro.js) para incursión/campaña/hack/supervivencia/defensa/ascensor/cacería, y rutinas
// propias (__robotTiro/__robotArena/__robotAcciones) para campo de tiro, arena (entrada real: E en el
// terminal de Supervivencia + botón [data-surv]; no existe interactuable "waves") y las acciones que el cerebro no hace (recargar, cambiar de arma,
// granada, equipamiento, súper, menús). Semilla: mulberry32 inyectado con
// Page.addScriptToEvaluateOnNewDocument ANTES de navegar (el juego siembra casi todo con Math.random;
// startCampaign acepta semilla propia pero el resto no), y el cerebro re-siembra al empezar cada modo.
// Uso: node tools/robot.mjs [--modos tiro,arena,supervivencia,defensa,incursion,hack,campana,ascensor,caceria]
//        [--semillas 1-3 | 7] [--tope-real 420] [--salida ruta.json] [--sin-acciones]
// Orden: puerto 5199 libre -> vite propio -> Chrome headless (CDP 9223) -> página -> __game -> por sesión:
// recarga con semilla, arranque, acciones, modo, recogida de fallos. Al final mata SOLO sus PIDs (vite/chrome).
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PUERTO_VITE = 5199, PUERTO_CDP = 9223;
const A = {};
for (let i = 2; i < process.argv.length; i++) { const a = process.argv[i]; if (a.startsWith("--")) { const n = a.slice(2); A[n] = process.argv[i + 1] && !process.argv[i + 1]?.startsWith("--") ? process.argv[++i] : true; } }
const parseSemillas = (s) => { s = String(s || "1-3"); if (s.includes("-")) { const [a, b] = s.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); } return s.split(",").map(Number); };
const MODOS = {
  tiro: { custom: "tiro", limiteSim: 150 },
  arena: { custom: "arena", limiteSim: 240 },
  supervivencia: { cerebro: "supervivencia", limiteSim: 600 },
  defensa: { cerebro: "defensa", limiteSim: 600 },
  incursion: { cerebro: "incursion", limiteSim: 600 },
  hack: { cerebro: "hack", limiteSim: 600 },
  campana: { cerebro: "campana", limiteSim: 900 },
  ascensor: { cerebro: "ascensor", limiteSim: 600 },
  caceria: { cerebro: "caceria", limiteSim: 300 },
};
const ALIAS = { campo: "tiro", "campo-de-tiro": "tiro", campana: "campana", incursion: "incursion", supervivencia: "supervivencia", defensa: "defensa", ascensor: "ascensor", caceria: "caceria", hack: "hack", arena: "arena" };
const modos = String(A.modos || Object.keys(MODOS).join(",")).split(",").map((m) => ALIAS[m.trim()] || m.trim()).filter((m) => MODOS[m]);
const semillas = parseSemillas(A.semillas);
const TOPE_REAL = (+(A["tope-real"] || 420)) * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (s) => console.log(new Date().toISOString().slice(11, 19) + " " + s);
async function puertoOcupado(p) { for (const h of ["127.0.0.1", "localhost"]) { try { const r = await fetch(`http://${h}:${p}/json/version`, { signal: AbortSignal.timeout(800) }); if (r.ok) return true; } catch { /* libre o no es CDP */ } try { const r = await fetch(`http://${h}:${p}/`, { signal: AbortSignal.timeout(800) }); if (r.ok) return true; } catch { /* libre */ } } return false; }
function mata(pid) { if (!pid) return; try { spawnSync("taskkill", ["/F", "/T", "/PID", String(pid)], { stdio: "ignore" }); } catch { /* ya muerto */ } }

// ---------- código de página: monitor + acciones + tiro + arena (sin plantillas: va en String.raw) ----------
const EXTRA = String.raw`
window.__robot = (function () {
  var realSet = window.setTimeout.bind(window);
  var DT = 1 / 60, G = function () { return window.__game; };
  function mulberry(a) { return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function breathe() { return new Promise(function (r) { var c = new MessageChannel(); c.port1.onmessage = function () { r(); }; c.port2.postMessage(0); }); }
  function sleep(ms) { return new Promise(function (r) { realSet(r, ms); }); }
  function stepN(n, heal) { var g = G(); g.debug.manual = true; g.debug.noDraw = true; for (var i = 0; i < n; i++) { if (heal) g.php.value = g.php.max; g.step(DT); } }
  async function runSteps(n, heal) { var left = n; while (left > 0) { var c = Math.min(120, left); stepN(c, heal); left -= c; if (left > 0) await breathe(); } }
  function key(code, down) { window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code: code, key: code, bubbles: true })); }
  function tap(code, frames) { key(code, true); stepN(frames || 3); key(code, false); stepN(2); }
  function aimAt(p) { var g = G(), e = g.player.pos, eye = e.y + (g.player.eye || 1.6); var dx = p.x - e.x, dy = (p.y ?? e.y + 1) - eye, dz = p.z - e.z; g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(dy, Math.hypot(dx, dz)))); }
  async function esperaArma() { var g = G(); for (var j = 0; j < 120 && !(g.gun && g.gun.item && g.gun.model && !(g.gun.equipT > 0) && !g.gun.pending); j++) { stepN(20); await breathe(); await sleep(150); } }

  // ---------- monitor: NaN, fuera de límites declarados, enemigos parados >20 s de simulación ----------
  var mon = { t: 0, _last: -1, fallos: [], avisos: [], seen: new Set(), wrapped: false,
    reset: function () { this.t = 0; this._last = -1; this.fallos.length = 0; this.avisos.length = 0; this.seen.clear(); },
    add: function (lista, tipo, detalle) { var k = tipo.indexOf("fuera-de-limites") >= 0 ? tipo : tipo.indexOf("parado") >= 0 ? tipo + "|" + String(detalle).split(" a ")[0] : tipo + "|" + detalle; if (this.seen.has(k)) return; this.seen.add(k); this[lista].push({ tipo: tipo, t: +this.t.toFixed(1), detalle: detalle }); }, // fuera-de-limites/parado: un aviso por tipo (las coordenadas cambian cada muestra y spameaban)
    install: function () { var g = G(); if (this.wrapped || !g || !g.step) return; var orig = g.step, self = this; g.step = function (dt) { var r = orig(dt); self.tick(dt || DT); return r; }; this.wrapped = true; },
    tick: function (dt) { this.t += dt; if (this.t - this._last < 0.5) return; this._last = this.t; this.sample(); },
    enemigos: function (g) { var out = [], s = new Set(); function push(d) { if (d && d.alive && d.group && d.group.visible && !s.has(d)) { s.add(d); out.push(d); } }
      if (g.hunt && g.hunt.active && g.hunt.clone) push(g.hunt.clone);
      else if (g.waves && g.waves.active) (g.waves.list || []).forEach(push);
      else if (g.raid && g.raid.active && g.raid.current) { var c = g.raid.current; (c.mobs || []).forEach(push); push(c.target); push(c.drone); }
      else (g.mobs.list || []).forEach(push); return out; },
    sample: function () { var g = G(); if (!g || !g.player) return; var P = g.player, fin = isFinite;
      if (!fin(P.pos.x) || !fin(P.pos.y) || !fin(P.pos.z)) { this.add("fallos", "jugador-NaN", P.pos.x + "," + P.pos.y + "," + P.pos.z); return; }
      if (P.pos.x < -1500 || P.pos.x > 2500 || P.pos.z < -1500 || P.pos.z > 2500 || P.pos.y < -3 || P.pos.y > 600) this.add("fallos", "jugador-fuera-de-limites", [P.pos.x, P.pos.y, P.pos.z].map(function (v) { return +v.toFixed(1); }).join(",")); // cotas: el distrito de cacería cuelga de HUNT_ORIGIN x=-1200 (clonehunt.ts, 200 m) y las incursiones se desplazan en +x/+z; el NaN sigue siendo fallo duro
      var self = this;
      this.enemigos(g).forEach(function (d) { var p = d.group.position, tipo = d.kind && d.kind.key || "?";
        if (!fin(p.x) || !fin(p.y) || !fin(p.z)) { self.add("fallos", "enemigo-NaN", tipo + " " + p.x + "," + p.y + "," + p.z); return; }
        var sp = d.chase && d.chase.speed; if (!sp) return; // quietos por diseño (torretas, generadores, tiradores plantados)
        if (d.__rmx === undefined) { d.__rmx = p.x; d.__rmz = p.z; d.__rmt = self.t; return; }
        if (Math.hypot(p.x - d.__rmx, p.z - d.__rmz) > 0.15) { d.__rmx = p.x; d.__rmz = p.z; d.__rmt = self.t; return; }
        var dist = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), rng = d.chase.range ?? 2;
        if (self.t - d.__rmt > 20 && dist > rng + 1) self.add("avisos", "enemigo-parado-20s", tipo + " a " + dist.toFixed(1) + " m de " + [p.x, p.z].map(function (v) { return +v.toFixed(1); }).join(","));
      });
    },
    resumen: function () { return { t: +this.t.toFixed(1), fallos: this.fallos.slice(), avisos: this.avisos.slice() }; }
  };

  async function arranque(seed) { var g = G(); Math.random = mulberry(((seed * 2654435761) >>> 0) || 1);
    try { g.setSetting("physics", false); } catch (e) {}
    try { var r0 = g.renderer; r0.compile = function () { return new Set(); }; r0.compileAsync = async function () {}; r0.render = function () {}; } catch (e) {} // sin dibujo ni compilación real: en SwiftShader tardaría minutos (igual que el cerebro)
    g.newGame(); if (g.start && g.start.close) g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true;
    for (var i = 0; i < 200 && (g.loading && g.loading.active); i++) { stepN(30); if (g.state !== "play") g.state = "play"; await breathe(); await sleep(50); }
    // La partida nueva empieza a puños (main.ts newGameNow): el robot se equipa como el cerebro (specs sembradas).
    try { var w1 = g.gen.generate((seed * 7919 + 4242) >>> 0, "rifle", "epica"); g.inv.set({ area: "equip", index: 0 }, { uid: 910000 + seed, spec: w1, ammo: w1.stats.cargador });
      var w2 = g.gen.generate((seed * 104729 + 77) >>> 0, "pistol", "rara"); g.inv.set({ area: "equip", index: 1 }, { uid: 920000 + seed, spec: w2, ammo: w2.stats.cargador });
      g.inv.active = 0; g.inv.changed(); } catch (e) {}
    try { if (!g.inv.grenades.length) { g.inv.grenades = [{ uid: 990001, kind: "frag", rarity: "comun", seed: seed, damage: 260, radius: 6, charges: 2, recharge: 9, fuse: 1.6 }]; g.inv.grenadeActive = 0; } } catch (e) {}
    try { if (!g.inv.gadget && g.makeGadget) { g.inv.gadgets = [g.makeGadget(seed * 31 + 7, "turret", "epica")]; g.inv.gadgetActive = 0; } } catch (e) {}
    try { if (g.inv.superId && !g.inv.hasSuper(g.inv.superId)) g.inv.supersOwned.push(g.inv.superId); } catch (e) {}
    try { g.inv.changed(); } catch (e) {}
    await esperaArma(); // el ensamblado es async: sin modelo, equipT no baja y el arma no dispara (busy)
    stepN(120);
    return { arma: g.inv.current ? g.inv.current.spec.name : null, armaEnMano: g.gun && g.gun.item ? g.gun.item.spec.name : null, modelo: !!(g.gun && g.gun.model), equipT: g.gun ? +(g.gun.equipT || 0).toFixed(2) : null, pendiente: !!(g.gun && g.gun.pending), granadas: g.pouch ? g.pouch.charges : 0, gadget: !!g.inv.gadget, superEq: g.inv.superId || null, meter: g.meter ? +g.meter.charge.toFixed(2) : null };
  }

  async function cierraMenus() { var g = G(); // sin Escape (abre/cierra pausa con retardo): cierre API + esperas reales (el inventario abre tras un setTimeout del gesto del casco)
    for (var c = 0; c < 16; c++) {
      var sucio = g.state !== "play" || (g.invScreen && g.invScreen.isOpen);
      if (!sucio && c > 1) break;
      try { if (g.invScreen && g.invScreen.isOpen) g.invScreen.close(); } catch (e) {}
      try { g.resume(); } catch (e) {}
      if (g.state !== "play") g.state = "play";
      stepN(20); await sleep(160); await breathe();
    }
    stepN(30); }

  async function acciones(seed) { var g = G(), r = { hecho: {}, notas: [] };
    Math.random = mulberry(((seed * 40503) >>> 0) || 1);
    // disparar y recargar de verdad
    var dum = (g.dummies || []).filter(function (d) { return d.alive; })[0];
    if (dum) { aimAt(dum.center || dum.group.position); }
    var ammo0 = g.inv.current ? g.inv.current.ammo : -1;
    g.debug.fire = true; stepN(45); g.debug.fire = false;
    r.hecho.disparo = ammo0 >= 0 ? (g.inv.current.ammo !== ammo0) : null;
    tap("KeyR", 3); var rec = 0; while (g.gun.reloading && rec < 360) { stepN(30); rec += 30; }
    r.hecho.recarga = rec > 0 ? "si-en-" + rec + "-pasos" : "sin-recarga-visible";
    // cambiar de arma
    var arma0 = g.inv.current ? g.inv.current.spec.name : null;
    tap("KeyQ", 3); stepN(60); var arma1 = g.inv.current ? g.inv.current.spec.name : null;
    r.hecho.cambioArma = arma0 === arma1 ? "sin-segunda-arma-o-q-sin-efecto" : arma0 + "->" + arma1;
    tap("Digit1", 3); stepN(30);
    // granada (tecla real G): las cargas vivas están en pouch.charges (pouch.g es el spec)
    var n0 = g.pouch ? g.pouch.charges : 0;
    if (n0 > 0) { tap("KeyG", 3); stepN(90); r.hecho.granada = (g.pouch ? g.pouch.charges : -1) < n0 ? "lanzada" : "sin-efecto"; }
    else r.hecho.granada = "sin-cargas";
    // equipamiento (X)
    if (g.inv.gadget) { tap("KeyX", 5); stepN(60); r.hecho.gadget = "usado"; } else r.hecho.gadget = "sin-equipamiento";
    // súper (V): carga llena puesta por el robot para ejercer la ruta; sin súper equipada se anota
    if (g.meter && g.inv.superId) { g.meter.charge = 1; tap("KeyV", 3); stepN(120); r.hecho.super = g.meter.charge < 1 ? "invocada" : "sin-efecto"; }
    else r.hecho.super = "sin-super-equipada";
    tap("KeyZ", 3); tap("KeyF", 3); stepN(30); // patada e inspeccionar: que no rompan nada
    // movimiento real
    r.diag = { estado: g.state, cargando: !!(g.loading && g.loading.active), arma: g.inv.current ? g.inv.current.spec.name : null, suelo: !!g.player.onGround };
    var p0 = g.player.pos.clone(); key("Space", true); stepN(10); key("Space", false);
    key("KeyW", true); stepN(120); key("KeyW", false);
    r.hecho.movimiento = +g.player.pos.distanceTo(p0).toFixed(1);
    r.diag.velTrasW = [+g.player.vel.x.toFixed(2), +g.player.vel.z.toFixed(2)];
    // menús: inventario con Tab (abre tras el gesto del casco: se espera tiempo real) y tienda/forja con E
    tap("Tab", 3); stepN(20); await sleep(700); stepN(10);
    r.hecho.menuInventario = g.state + (g.invScreen && g.invScreen.isOpen ? "+invAbierto" : "");
    tap("Tab", 3); stepN(20); await sleep(700);
    r.hecho.menuInventarioCierre = g.state + (g.invScreen && g.invScreen.isOpen ? "+sigueAbierto" : "");
    var ch = (g.world.interactables || []).find(function (i) { return i.id === "chest"; });
    if (ch) { g.player.pos.set(ch.position.x + 1.5, 0, ch.position.z + 1.5); g.player.vel.set(0, 0, 0); aimAt(ch.position); stepN(30); aimAt(ch.position);
      tap("KeyE", 3); stepN(30); await sleep(300); r.hecho.menuTienda = g.state;
    }
    await cierraMenus();
    r.hecho.cierreMenus = g.state + "/" + (g.invScreen ? !!g.invScreen.isOpen : "?");
    if (g.state !== "play") r.notas.push("acciones-no-acaba-en-play");
    g.debug.fire = g.debug.aim = false; stepN(30);
    return r;
  }

  async function tiro(seed) { var g = G(); Math.random = mulberry(((seed ^ 0x71a0) >>> 0) || 1); await cierraMenus(); await esperaArma();
    var ds = (g.dummies || []).filter(function (d) { return d.alive; }).slice(0, 6), disparos = 0, diag = null;
    for (var i = 0; i < ds.length; i++) { var d = ds[i], p = d.group.position;
      g.player.pos.set(p.x, 0, p.z + 10); g.player.vel.set(0, 0, 0); aimAt(d.center || p); stepN(20);
      var a0 = g.inv.current ? g.inv.current.ammo : 0;
      for (var credito = 0; credito < 3; credito++) { g.debug.fire = true; await runSteps(24); g.debug.fire = false; await runSteps(8); } // pulsos para semi/burst
      if (g.inv.current) disparos += Math.max(0, a0 - g.inv.current.ammo);
      if (!diag) diag = { estado: g.state, cargando: !!(g.loading && g.loading.active), arma: g.inv.current ? g.inv.current.spec.name : null, modelo: !!(g.gun && g.gun.model), equipT: g.gun ? +(g.gun.equipT || 0).toFixed(2) : null, pendiente: !!(g.gun && g.gun.pending), ammo0: a0, ammo1: g.inv.current ? g.inv.current.ammo : null, pos: [g.player.pos.x, g.player.pos.y, g.player.pos.z].map(function (v) { return +v.toFixed(1); }), muzzle: g.gun && g.gun.muzzle ? 1 : 0 };
      tap("KeyR", 3); var rec = 0; while (g.gun.reloading && rec < 360) { stepN(30); rec += 30; if (rec % 120 === 0) await breathe(); }
      key("KeyW", true); key("KeyA", i % 2 === 0); stepN(45); key("KeyW", false); key("KeyA", false);
    }
    var gal = (g.world.interactables || []).find(function (x) { return x.id === "gallery"; });
    if (gal) { g.player.pos.set(gal.position.x, 0, gal.position.z + 2); g.player.vel.set(0, 0, 0); stepN(30); tap("KeyE", 3); await runSteps(240);
      g.debug.fire = true; await runSteps(120); g.debug.fire = false; tap("KeyE", 3); stepN(60); }
    return { fin: "hecho", blancos: ds.length, disparos, galeria: !!gal, arma: g.inv.current ? g.inv.current.spec.name : null, modelo: !!(g.gun && g.gun.model), diag: diag };
  }

  async function arena(seed) { var g = G(); Math.random = mulberry(((seed ^ 0xa3e5) >>> 0) || 1);
    if (g.state !== "play") { g.state = "play"; }
    // No hay interactuable "waves" en el mundo actual (handler legado en main.ts): la arena se entra por el
    // terminal SUPERVIVENCIA (E real) y su botón [data-surv] del menú de modos.
    var ids = (g.world.interactables || []).map(function (x) { return x.id; });
    var w = (g.world.interactables || []).find(function (x) { return x.id === "survival"; });
    if (!w) return { fin: "sin-interactuable-oleadas", ids: ids };
    await cierraMenus();
    g.player.pos.set(w.position.x, 0, w.position.z + 1); g.player.vel.set(0, 0, 0); aimAt(w.position); stepN(30); aimAt(w.position);
    tap("KeyE", 3); stepN(30);
    var trasE = g.state;
    if (g.state !== "raidmenu") { tap("KeyE", 3); stepN(30); }
    var btn = document.querySelector("[data-surv]"); if (btn) btn.click(); stepN(30);
    var cap = 240 * 60, n = 0;
    while (n < cap && !(g.waves && g.waves.active)) { stepN(60); n += 60; }
    if (!g.waves.active) return { fin: "no-arranco-oleadas", diag: { trasE: trasE, estado: g.state, btn: !!btn, cargando: !!(g.loading && g.loading.active), raidActiva: !!(g.raid && g.raid.active) } };
    for (var cw = 0; cw < 150 && g.loading && g.loading.active; cw++) { stepN(20); await breathe(); await sleep(200); } // con la carga activa el juego pone la entrada a cero: se espera a que acabe (como waitLoad del cerebro)
    await esperaArma();
    try { if (g.inv.current) { var sp = g.inv.current.spec; sp.stats.dano = 90; sp.stats.cargador = 200; g.inv.current.ammo = 200; g.inv.changed(); } } catch (e) {} // mismo armamento de robot que el cerebro: mide si la oleada se puede seguir, no la dificultad
    var fin = "tope", pasos = 0, disparosAprox = 0, cerca = 0, iters = 0;
    while (pasos < cap) {
      if (g.waves.index >= 2) { fin = "oleada-3-alcanzada"; break; }
      if (!g.waves.active) { fin = "parada-en-oleada-" + (g.waves.index + 1); break; }
      var foes = (g.waves.list || []).filter(function (d) { return d.alive; });
      var d = foes.sort(function (a, b) { return a.group.position.distanceTo(g.player.pos) - b.group.position.distanceTo(g.player.pos); })[0];
      iters++;
      if (d) { var dist = d.group.position.distanceTo(g.player.pos); if (dist < 50) cerca++; aimAt(d.center || d.group.position);
        g.debug.fire = dist < 55 && (dist > 14 ? (pasos % 42) < 12 : true); g.debug.aim = dist > 14; // ráfagas cortas de lejos (el retroceso sube los tiros), continuo cerca; la pausa re-pulsa semi/burst
        if (dist > 18) { key("KeyW", true); key("KeyA", false); key("KeyD", false); } // plantado al disparar: andando la dispersión no acierta (como el cerebro)
        else { key("KeyW", false); key("KeyA", false); key("KeyD", false); }
        if (g.inv.current && g.inv.current.ammo <= 3) tap("KeyR", 2);
      } else { g.debug.fire = false; key("KeyW", false); key("KeyA", false); key("KeyD", false); }
      if (pasos % 600 === 599 && g.pouch && g.pouch.charges > 0) tap("KeyG", 2);
      stepN(10, true); // robot inmortal y con munición repuesta, como el cerebro: mide si se puede seguir, no la dificultad
      try { g.scene.updateMatrixWorld(); } catch (e) {} // sin render, las matrices quedan viejas y los raycasts fallan (el cerebro las refresca)
      if (g.inv.current && g.inv.current.ammo <= 0) { disparosAprox += g.inv.current.spec.stats.cargador; g.inv.current.ammo = g.inv.current.spec.stats.cargador; }
      pasos += 10; if (pasos % 120 === 0) await breathe();
    }
    g.debug.fire = g.debug.aim = false; key("KeyW", false); key("KeyA", false); key("KeyD", false);
    var oleada = g.waves.index + 1;
    var diagF = { estado: g.state, cargando: !!(g.loading && g.loading.active), pos: [+g.player.pos.x.toFixed(1), +g.player.pos.z.toFixed(1)], arma: g.inv.current ? g.inv.current.spec.name : null, modelo: !!(g.gun && g.gun.model), equipT: g.gun ? +(g.gun.equipT || 0).toFixed(2) : null, vivos: (g.waves.list || []).filter(function (x) { return x.alive; }).length, restantes: g.waves.remaining ?? null, disparosAprox: disparosAprox + (g.inv.current ? Math.max(0, g.inv.current.spec.stats.cargador - g.inv.current.ammo) : 0), iters: iters, cercaDe50: cerca };
    try { g.waves.stop(); } catch (e) {} stepN(120);
    return { fin: fin, oleada: oleada, diag: diagF };
  }

  return { mon: mon, arranque: arranque, acciones: acciones, tiro: tiro, arena: arena, mulberry: mulberry };
})();
`;

// ---------- CDP ----------
let ws, mid = 0; const pend = new Map(); const erroresSesion = []; const excepcionesSesion = [];
function cdpSend(method, params = {}) {
  return new Promise((res, rej) => { const id = ++mid; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evalJs(expr, awaitP = true) {
  const r = await cdpSend("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: awaitP });
  if (r.exceptionDetails) throw new Error("EXC: " + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 500));
  return r.result?.value;
}
function conectaCdps() {
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const q = pend.get(m.id); pend.delete(m.id); m.error ? q.rej(new Error(m.error.message)) : q.res(m.result); return; }
    if (m.method === "Runtime.exceptionThrown") excepcionesSesion.push(String(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || "").slice(0, 300));
    if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "assert")) erroresSesion.push(m.params.args?.map((a) => a.value ?? a.description ?? "").join(" ").slice(0, 300));
    if (m.method === "Log.entryAdded" && m.params.entry?.level === "error" && !(m.params.entry.url || "").includes("favicon.ico")) erroresSesion.push(String(m.params.entry.text || "").slice(0, 300)); // el 404 del favicon no es un fallo del juego
  };
  ws.onclose = () => { for (const q of pend.values()) q.rej(new Error("ws cerrado")); pend.clear(); };
}
async function conectaPagina() {
  for (let i = 0; i < 40; i++) {
    try {
      const l = await (await fetch(`http://127.0.0.1:${PUERTO_CDP}/json/list`, { signal: AbortSignal.timeout(3000) })).json();
      const pg = l.find((x) => x.type === "page");
      if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }); conectaCdps(); return; }
    } catch { /* aún no */ }
    await sleep(1000);
  }
  throw new Error("sin target de página en CDP " + PUERTO_CDP);
}
async function esperaGame(segundos = 120) {
  const t0 = Date.now();
  while (Date.now() - t0 < segundos * 1000) { try { if (await evalJs("!!window.__game", false)) return true; } catch { /* navegando */ } await sleep(700); }
  return false;
}

// ---------- arranque ----------
const perfil = join(tmpdir(), "opencode", `kimi-robot-profile-${process.pid}`);
mkdirSync(perfil, { recursive: true });
let vite = null, chrome = null, initId = null;
const brain = readFileSync(join(ROOT, "tools/bot/cerebro.js"), "utf8");
const resultados = [];
const DUROS = new Set(["caida", "fuera-del-mapa", "dentro-de-solido", "no-avanza", "no-empieza", "carga-colgada", "no-vuelve-al-hall", "sin-arma", "estado-raro", "excepcion"]);

try {
  for (let intento = 1; intento <= 3 && await puertoOcupado(PUERTO_VITE); intento++) { log(`puerto ${PUERTO_VITE} ocupado (intento ${intento}/3): espero 8 s`); await sleep(8000); }
  if (await puertoOcupado(PUERTO_VITE)) throw new Error(`puerto ${PUERTO_VITE} ocupado tras 3 reintentos: hay otro servidor y este robot no lo pisa`);
  if (await puertoOcupado(PUERTO_CDP)) throw new Error(`puerto CDP ${PUERTO_CDP} ocupado: otro navegador en marcha (un navegador a la vez)`);
  vite = spawn(process.execPath, [join(ROOT, "node_modules/vite/bin/vite.js"), "--port", String(PUERTO_VITE), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
  log("vite pid " + vite.pid);
  for (let i = 0; i < 240; i++) { if (vite.exitCode !== null) throw new Error("vite murió al arrancar (código " + vite.exitCode + ")"); try { if ((await fetch(`http://localhost:${PUERTO_VITE}/`)).ok) break; } catch { /* aún: vite escucha en localhost (::1), no en 127.0.0.1 */ } await sleep(1000); if (i === 239) throw new Error("vite no arrancó en 240 s"); }
  try { await fetch(`http://localhost:${PUERTO_VITE}/src/game/main.ts`, { signal: AbortSignal.timeout(180000) }); log("vite precalentado (main.ts transformado)"); } catch { log("aviso: precalentado de vite falló o tardó >180 s; se sigue"); }
  chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PUERTO_CDP}`, "--remote-allow-origins=*", `--user-data-dir=${perfil}`, "--window-size=640,360", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--mute-audio", "--no-first-run", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "about:blank"], { stdio: "ignore" });
  log("chrome pid " + chrome.pid);
  await conectaPagina();
  await cdpSend("Page.enable"); await cdpSend("Runtime.enable"); await cdpSend("Log.enable");

  const cargaSesion = async (semilla) => {
    if (initId) { try { await cdpSend("Page.removeScriptToEvaluateOnNewDocument", { identifier: initId }); } catch { /* ya fuera */ } initId = null; }
    const fuente = `(()=>{let a=${semilla >>> 0};Math.random=()=>{a=(a+0x6d2b79f5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};try{localStorage.setItem('pp.settings',JSON.stringify({quality:'low',physics:false,volume:0}));}catch(e){}})();`;
    initId = (await cdpSend("Page.addScriptToEvaluateOnNewDocument", { source: fuente })).identifier;
    for (let intento = 1; intento <= 2; intento++) {
      await cdpSend("Page.navigate", { url: `http://localhost:${PUERTO_VITE}/` });
      if (await esperaGame(150)) break;
      log("sin __game tras 150 s (intento " + intento + "/2): reintento la carga");
      if (intento === 2) throw new Error("window.__game no apareció en 150 s x2");
    }
    await evalJs(EXTRA, false);
    await evalJs(brain, false);
    await evalJs("window.__robot.mon.install(); window.__robot.mon.reset(); true", false);
  };

  for (const modo of modos) for (const semilla of semillas) {
    erroresSesion.length = 0; excepcionesSesion.length = 0;
    const t0 = Date.now(), cfg = MODOS[modo];
    log(`sesión ${modo} semilla ${semilla} (tope real ${TOPE_REAL / 1000} s, ${A["sin-acciones"] ? "sin" : "con"} acciones)`);
    let res = { modo, semilla, fin: "excepcion", fallos: [], avisos: [], acciones: null, detalle: null };
    try {
      await cargaSesion(semilla);
      res.arranque = await evalJs(`window.__robot.arranque(${semilla})`);
      if (!A["sin-acciones"]) res.acciones = await evalJs(`window.__robot.acciones(${semilla})`);
      await evalJs("window.__robot.mon.reset(); true", false);
      const expr = cfg.custom ? `window.__robot.${cfg.custom}(${semilla})` : `window.__bot(${JSON.stringify(cfg.cerebro)}, ${semilla}, {limit:${cfg.limiteSim}, idle:150})`;
      const salida = await Promise.race([evalJs(expr), new Promise((_, rej) => setTimeout(() => rej(new Error("tope-real")), TOPE_REAL))]);
      res.detalle = salida; res.fin = salida?.fin ?? "sin-fin";
      res.simS = salida?.simT ?? null;
      for (const av of salida?.avisos || []) { const s = `${av.tipo}${av.detalle ? ":" + av.detalle : ""}`; (DUROS.has(av.tipo) ? res.fallos : res.avisos).push(s); }
      if (cfg.cerebro && res.fin === "tiempo") res.avisos.push(`sin-acabar-en-tope-${cfg.limiteSim}s-sim`);
      if (cfg.cerebro && !["ganada", "tiempo"].includes(res.fin)) res.fallos.push("fin:" + res.fin);
    } catch (e) {
      res.fin = "excepcion"; res.fallos.push("excepcion-robot:" + String(e.message).slice(0, 300));
    }
    try { const mon = await evalJs("window.__robot.mon.resumen()", false).catch(() => null); if (mon) { res.monitor = mon; for (const f of mon.fallos) res.fallos.push("monitor:" + f.tipo + "@" + f.t + "s " + f.detalle); for (const f of mon.avisos) res.avisos.push("monitor:" + f.tipo + "@" + f.t + "s " + f.detalle); } } catch { /* página caída: queda la excepción */ }
    res.erroresConsola = [...new Set(erroresSesion.filter(Boolean))].slice(0, 10);
    res.excepciones = [...new Set(excepcionesSesion.filter(Boolean))].slice(0, 10);
    for (const x of res.excepciones) res.fallos.push("excepcion-pagina:" + x.slice(0, 160));
    res.realS = Math.round((Date.now() - t0) / 1000);
    resultados.push(res);
    log(`${modo} ${semilla}: fin=${res.fin} sim=${res.simS ?? "?"}s real=${res.realS}s fallos=${res.fallos.length} avisos=${res.avisos.length} consola=${res.erroresConsola.length} exc=${res.excepciones.length}`);
    if (A.salida) writeFileSync(resolve(A.salida), JSON.stringify(resultados, null, 1));
  }
} catch (e) {
  console.error("ROBOT BLOQUEADO: " + e.message);
  resultados.push({ fin: "bloqueo-arranque", fallos: [String(e.message).slice(0, 300)] });
  if (A.salida) writeFileSync(resolve(A.salida), JSON.stringify(resultados, null, 1));
  process.exitCode = 2;
} finally {
  try { ws?.close(); } catch { /* ya */ }
  mata(chrome?.pid); mata(vite?.pid);
  try { rmSync(perfil, { recursive: true, force: true }); } catch { /* perfil en uso: queda en TEMP */ }
  log("PIDs propios muertos (chrome=" + chrome?.pid + " vite=" + vite?.pid + ")");
}
const porModo = {};
for (const r of resultados) { if (!r.modo) continue; (porModo[r.modo] ??= { n: 0, fallos: 0, semis: [] }); porModo[r.modo].n++; if (r.fallos?.length) { porModo[r.modo].fallos += r.fallos.length; porModo[r.modo].semis.push(r.semilla); } }
console.log("RESUMEN " + JSON.stringify(porModo));
