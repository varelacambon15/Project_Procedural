// tools/capture/detalle.mjs — nivel FPS: medida + capturas limpias (rev B, 15/12).
// Uso (raiz del repo): node tools/capture/detalle.mjs --tag b2_despues [--seed 777001] [--quality medium] [--steps 60]
//        [--reuse b2_despues]  copia las camaras exactas de ese tag (para que antes/despues compartan plano)
//        [--old]               reproduce el flujo de la rev A y vuelca el estado del DOM (prueba de por que salia el menu)
// Rev B corrige la rev A: newGame() NO cierra el menu de inicio (solo resume()/start.close(), main.ts:989-997 y 1001)
// y tampoco esperabamos a que se fuera la pantalla de carga: la foto salia con el menu montado encima.
// Antes de cada PNG se comprueba por DOM+estado y se guarda el volcado <tag>_<plano>.dom.json; si sigue tapando, no
// guarda la foto y aborta con el estado del DOM. No abre imagenes: solo escribe ficheros y anota sus PID.
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const TAG = arg('--tag', 'run');
const SEED = Number(arg('--seed', '777001'));
const QUALITY = arg('--quality', 'medium');
const STEPS = Number(arg('--steps', '60'));
const SETTLE = Number(arg('--settle', '12'));
const GRAZE = Number(arg('--graze', '1.5'));
const FRAC = Number(arg('--frac', '0.333'));
const REUSE = arg('--reuse', '');
const OLD = process.argv.includes('--old');
const HUD = arg('--hud', 'off');
const PORT = Number(arg('--port', '5311'));
const VW = Number(arg('--width', '1920')), VH = Number(arg('--height', '1080'));
const OUTDIR = path.join(root, 'docs', 'capturas', 'detalle');
fs.mkdirSync(OUTDIR, { recursive: true });
// patron de tools/capture/salas.mjs, pero sin dejar #bars fuera (el propio juego oculta #bars y #numbers con
// body.in-menu, game.css:200): aqui se ocultan TODAS las capas DOM menos el canvas
const CLEAN_CSS = 'body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}';

function loadPlaywright() {
  const req = createRequire(path.join(root, 'package.json'));
  try { return req('playwright'); } catch { }
  const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  if (fs.existsSync(cache)) { for (const d of fs.readdirSync(cache)) { try { return req(path.join(cache, d, 'node_modules', 'playwright')); } catch { } } }
  throw new Error('playwright no resuelto (node_modules ni caché npx)');
}
const get = (p) => new Promise((res) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: p, timeout: 1500 }, (x) => { x.resume(); res(x.statusCode); }); r.on('error', () => res(0)); r.on('timeout', () => { r.destroy(); res(0); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- helpers del lado de la pagina ----------
const INSTALL = () => {
  const g = window.__game;
  const V3 = () => Object.getPrototypeOf(g.player.pos).constructor;
  const cam = () => { let c = null; g.scene.traverse((o) => { if (!c && o.isCamera && o.parent === g.scene) c = o; }); return c; };
  const cvs = () => document.querySelector('#game canvas') || document.querySelector('canvas');
  const IDS = ['start', 'loading', 'raidmenu', 'inventory', 'workbench', 'shop', 'contracts', 'forge', 'furniture', 'dialog',
    'crosshair', 'weaponhud', 'hint', 'phealth', 'numbers', 'bars', 'dmgflash', 'scope', 'reddot', 'superhud', 'xphud',
    'eqdock', 'loot', 'prompt', 'toast', 'bossbar', 'hitmark', 'tooltip', 'vcursor', 'savedot', 'modestatus', 'cpobj', 'game'];
  const node = (id) => {
    const el = document.getElementById(id);
    if (!el) return { id, missing: true, painted: false };
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const painted = cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity || '1') > 0.01 && r.width > 0 && r.height > 0;
    return { id, hiddenAttr: el.hasAttribute('hidden'), display: cs.display, visibility: cs.visibility, opacity: cs.opacity, z: cs.zIndex, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], painted };
  };
  const paintedIds = () => IDS.filter((i) => i !== 'game' && node(i).painted);
  const anyPainted = () => [...document.body.children].filter((el) => el.id !== 'game' && node(el.id).painted).map((el) => el.id || el.tagName.toLowerCase() + '.' + el.className);
  const world = (x, y, z) => g.raid.group.localToWorld(new (V3())(x, y, z));
  const inside = (p) => (g.raid.boxes || []).filter((b) => b.containsPoint(new (V3())(p[0], p[1], p[2]))).length;
  const blocked = (from, to, n) => {   // sin incluir el extremo: el canto esta en el borde de su propia caja
    const B = g.raid.boxes || [];
    for (let i = 1; i < n; i++) {
      const k = i / n;
      if (B.some((b) => b.containsPoint(new (V3())(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k)))) return +k.toFixed(3);
    }
    return -1;
  };
  const upd = () => { const c = cam(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); return c; };
  const camInfo = (c) => ({ pos: [+c.position.x.toFixed(3), +c.position.y.toFixed(3), +c.position.z.toFixed(3)], yaw: +c.rotation.y.toFixed(4), pitch: +c.rotation.x.toFixed(4), roll: +c.rotation.z.toFixed(4) });
  const snap = (tag) => {
    const c = upd(), cv = cvs(), r = cv.getBoundingClientRect(), info = g.renderer.info.render;
    let meshes = 0, tris = 0;
    g.raid.group.traverse((o) => { if (o.isMesh && o.visible && o.geometry) { meshes++; const G = o.geometry; tris += (G.index ? G.index.count : G.attributes.position.count) / 3; } });
    const cp = c.position;
    return {
      tag, when: new Date().toISOString(), state: g.state, startOpen: !!g.start.isOpen, bodyClass: document.body.className,
      cleanStyle: !!document.getElementById('cap-clean'), menuPainted: node('start').painted, loadingPainted: node('loading').painted,
      paintedOver: paintedIds(), paintedBodyChildren: anyPainted(),
      menuNode: node('start'), loadingNode: node('loading'), nodes: IDS.map(node),
      canvas: { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], attr: [cv.width, cv.height], dpr: devicePixelRatio },
      camera: Object.assign({ order: c.rotation.order, fov: +c.fov.toFixed(2), aspect: +c.aspect.toFixed(4), near: c.near, far: c.far }, camInfo(c)),
      player: { pos: [g.player.pos.x, g.player.pos.y, g.player.pos.z].map((v) => +v.toFixed(3)), yaw: +g.player.yaw.toFixed(4), pitch: +g.player.pitch.toFixed(4), eyeOverFeet: +(cp.y - g.player.pos.y).toFixed(3), onGround: !!g.player.onGround },
      boxes: (g.raid.boxes || []).length, cameraInsideBoxes: inside([cp.x, cp.y, cp.z]),
      meshes, tris, info: { calls: info.calls, tris: info.triangles, frame: info.frame, geometries: g.renderer.info.memory.geometries, textures: g.renderer.info.memory.textures },
      debug: Object.assign({}, g.debug),
    };
  };
  const pose = (o) => {
    g.player.pos.set(o.feet[0], o.feet[1], o.feet[2]);
    if (g.player.vel) g.player.vel.set(0, 0, 0);
    g.player.yaw = o.yaw; g.player.pitch = o.pitch;
    for (let i = 0; i < (o.settle || 0); i++) g.step(1 / 60);
    const c = upd(), cp = c.position;
    const pr = (p) => { const q = new (V3())(p[0], p[1], p[2]).project(c); return [+q.x.toFixed(4), +q.y.toFixed(4)]; };
    const a = pr(o.aim), b = pr(o.aim2);
    return {
      camera: camInfo(c), edgeNdc: [a, b], edgeHeightFrac: +(Math.abs(a[1] - b[1]) / 2).toFixed(3),
      cornerInView: o.corner ? pr(o.corner) : null,
      distToCorner: o.corner ? +Math.hypot(cp.x - o.corner[0], cp.z - o.corner[2]).toFixed(2) : null,
      cameraInsideBoxes: inside([cp.x, cp.y, cp.z]),
      losBlockedAt: o.corner ? blocked([cp.x, cp.y, cp.z], o.corner, 24) : null,
      player: { pos: [g.player.pos.x, g.player.pos.y, g.player.pos.z].map((v) => +v.toFixed(3)), onGround: !!g.player.onGround },
      requested: o,
    };
  };
  const clean = (css) => { if (document.getElementById('cap-clean')) return true; const st = document.createElement('style'); st.id = 'cap-clean'; st.textContent = css; document.head.appendChild(st); return true; };
  window.__cap = { cam, node, snap, pose, paintedIds, anyPainted, world, inside, blocked, clean, upd, eye: () => +(cam().position.y - g.player.pos.y).toFixed(3) };
};

// ---------- montar la incursion y cosechar las cajas ----------
const BUILD = ({ seed, steps, quality }) => {
  const g = window.__game;
  const proto = Object.getPrototypeOf(g.raid.group), origAdd = proto.add, rec = [];
  proto.add = function (child) {
    try {
      const G0 = child && child.geometry, P0 = (G0 && G0.parameters) || {};
      const rbox = !!G0 && P0.width === 1 && P0.height === 1 && P0.depth === 1 && (P0.widthSegments || 1) >= 3;
      if (child && child.isMesh && G0 && (P0.width !== undefined || rbox)) {
        const G = child.geometry, s = child.scale, m = child.material;
        if (!G.boundingBox) G.computeBoundingBox();
        const bb = G.boundingBox;
        rec.push({
          w: +((bb.max.x - bb.min.x) * s.x).toFixed(3), h: +((bb.max.y - bb.min.y) * s.y).toFixed(3), d: +((bb.max.z - bb.min.z) * s.z).toFixed(3),
          x: +child.position.x.toFixed(2), y: +child.position.y.toFixed(2), z: +child.position.z.toFixed(2),
          tri: (G.index ? G.index.count : G.attributes.position.count) / 3, geoType: rbox ? 'RoundedBoxGeometry' : G.type,
          mat: (m && (m.name || m.type)) || '?', tex: (m && m.map && m.map.image && m.map.image.width) || 0,
          noMerge: !!(child.userData && child.userData.noMerge),
        });
      }
    } catch { }
    return origAdd.apply(this, arguments);
  };
  const at = g.raid.start(seed, { rooms: 6, difficulty: 0 });
  g.player.pos.copy(at.pos); g.player.yaw = at.yaw; g.player.pitch = 0;
  proto.add = origAdd;
  if (g.setSetting) g.setSetting('quality', quality);
  g.debug.manual = true;
  for (let i = 0; i < steps; i++) g.step(1 / 60);

  const bev = { n: 0, tris: 0, extra: 0, noMerge: 0 };
  for (const r of rec) if (r.geoType === 'RoundedBoxGeometry') { bev.n++; bev.tris += r.tri; bev.extra += r.tri - 12; if (r.noMerge) bev.noMerge++; }
  const elig = (r) => Math.min(r.w, r.h, r.d) >= 0.55 && Math.max(r.w, r.h, r.d) <= 6.5;
  const isBev = (r) => r.geoType === 'RoundedBoxGeometry';
  const cands = rec.filter((r) => isBev(r) || elig(r)).map((r) => {
    const c = window.__cap.world(r.x, r.y, r.z), hw = r.w / 2, hd = r.d / 2;
    const eye = window.__cap.cam().position, sp = g.player.pos;
    const corner = [[c.x - hw, c.z - hd], [c.x + hw, c.z - hd], [c.x + hw, c.z + hd], [c.x - hw, c.z + hd]]
      .map(([x, z]) => [x, c.y + r.h / 2, z])
      .sort((u, v) => Math.hypot(u[0] - sp.x, u[2] - sp.z) - Math.hypot(v[0] - sp.x, v[2] - sp.z))[0];
    return {
      size: [r.w, r.h, r.d], center: [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)], corner: [+corner[0].toFixed(3), +corner[1].toFixed(3), +corner[2].toFixed(3)],
      top: +(c.y + r.h / 2).toFixed(3), bottom: +(c.y - r.h / 2).toFixed(3), beveled: isBev(r), mat: r.mat, tex: r.tex,
      dSpawn: +Math.hypot(c.x - sp.x, c.z - sp.z).toFixed(2),
    };
  }).filter((t) => t.dSpawn >= 1.4 && t.dSpawn <= 16).sort((a, b) => a.dSpawn - b.dSpawn);
  return {
    spawn: { pos: [at.pos.x, at.pos.y, at.pos.z].map((v) => +v.toFixed(3)), yaw: +at.yaw.toFixed(4) },
    boxesBuilt: rec.length, beveled: bev, candidates: cands.slice(0, 6),
    texturedCandidates: cands.filter((t) => t.tex >= 256).slice(0, 6),
    eye: window.__cap.eye(),
  };
};

const { chromium } = loadPlaywright();
const srv = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'dev', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
const pids = { node: process.pid, vite: srv.pid, own: [] };
const pidFile = path.join(OUTDIR, `${TAG}.pids.json`);
fs.writeFileSync(pidFile, JSON.stringify(pids));
const kill = (pid) => { if (pid) try { spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { } };
const alive = (pid) => { if (!pid) return false; try { return (spawnSync('tasklist', ['/fi', `pid eq ${pid}`, '/fo', 'csv', '/nh'], { encoding: 'utf8' }).stdout || '').includes(String(pid)); } catch { return false; } };
// Playwright no expone .process() en la version resuelta aqui (y wmic ya no existe en este Windows): los PID
// propios se ven comparando la lista de navegadores headless ANTES y DESPUES de lanzar el suyo, sin tocar
// los chrome.exe del usuario ni los headless de otras sesiones.
const procs = () => {
  const r = spawnSync('tasklist', ['/fo', 'csv', '/nh'], { encoding: 'utf8' });
  const out = [];
  for (const line of (r.stdout || '').split(/\r?\n/)) {
    const c = line.split('","').map((s) => s.replace(/^"|"$/g, ''));
    if (c.length < 2) continue;
    const pid = Number(c[1]);
    if (pid) out.push({ pid, name: (c[0] || '').toLowerCase() });
  }
  return out;
};
const browsers = () => procs().filter((p) => /^chrome-headless-shell\.exe$|^headless_shell\.exe$/.test(p.name)).map((p) => p.pid);

try {
  let up = 0;
  for (let i = 0; i < 120 && !up; i++) { await sleep(500); up = await get('/') === 200; }
  if (!up) throw new Error('vite dev no respondio en :' + PORT);

  const before = browsers();
  const browser = await chromium.launch({ args: ['--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => console.log('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__game && window.__game.raid && window.__game.player && window.__game.renderer, null, { timeout: 240000 });
  pids.own = browsers().filter((p) => !before.includes(p));   // solo los chrome-headless que nacio de ESTE arnés
  fs.writeFileSync(pidFile, JSON.stringify(pids));
  console.log('PIDS ' + JSON.stringify(pids));
  if (!pids.own.length) console.log('AVISO: no se detecto ningun chrome-headless propio; al terminar habria que revisar huerfanos a mano');
  await page.evaluate(INSTALL);

  const boot = await page.evaluate(() => window.__cap.snap('boot'));
  const poses = REUSE && fs.existsSync(path.join(OUTDIR, `${REUSE}.poses.json`)) ? JSON.parse(fs.readFileSync(path.join(OUTDIR, `${REUSE}.poses.json`), 'utf8')) : null;
  const out = { tag: TAG, seed: SEED, quality: QUALITY, mode: OLD ? 'old' : 'fixed', reuse: REUSE || null, pids, hud: HUD, boot: { paintedOver: boot.paintedOver, state: boot.state, canvas: boot.canvas } };

  if (OLD) {
    // rev A tal cual, para documentar la causa con datos
    const built = await page.evaluate(async ({ seed }) => {
      const g = window.__game;
      g.newGame();
      await new Promise((r) => setTimeout(r, 300));
      const at = g.raid.start(seed, { rooms: 6, difficulty: 0 });
      g.player.pos.copy(at.pos); g.player.yaw = at.yaw; g.player.pitch = 0;
      if (g.setSetting) g.setSetting('quality', 'medium');
      g.debug.manual = true;
      for (let i = 0; i < 40; i++) g.step(1 / 60);
      return { spawn: [at.pos.x, at.pos.y, at.pos.z].map((v) => +v.toFixed(3)), yaw: +at.yaw.toFixed(4) };
    }, { seed: SEED });
    const s = await page.evaluate(() => window.__cap.snap('old-flujo'));
    out.oldFlow = { built, state: s.state, startOpen: s.startOpen, paintedOver: s.paintedOver, menuNode: s.menuNode, loadingNode: s.loadingNode, canvas: s.canvas, info: s.info, camera: s.camera };
    fs.writeFileSync(path.join(OUTDIR, `${TAG}.json`), JSON.stringify(out, null, 1));
    await page.screenshot({ path: path.join(OUTDIR, `${TAG}.png`), timeout: 120000, animations: 'disabled' });
    console.log('OLD_FLOW ' + JSON.stringify({ state: s.state, startOpen: s.startOpen, menu: s.menuNode, carga: s.loadingNode, pintados: s.paintedOver, info: s.info }));
    await browser.close();
  } else {
    await page.evaluate((q) => { const g = window.__game; g.setSetting('quality', q); g.newGame(); }, QUALITY);
    await page.waitForFunction(() => !window.__cap.node('loading').painted, null, { timeout: 120000 });
    const built = await page.evaluate(BUILD, { seed: SEED, steps: STEPS, quality: QUALITY });
    await page.evaluate((css) => {
      const g = window.__game;
      g.start.close(); g.state = 'play';                 // lo que hace resume(): cerrar #start y pasar a play (main.ts:994)
      document.body.classList.remove('nav-keys');
      g.debug.noGun = true;                              // switch existente: fuera el modelo de manos del plano
      if (css) window.__cap.clean(css);                  // y el HUD/capas DOM, con el patron de salas.mjs
    }, HUD === 'off' ? CLEAN_CSS : null);

    const t0 = Date.now();
    for (;;) {
      const s = await page.evaluate(() => window.__cap.snap('wait-ready'));
      const ready = s.state === 'play' && !s.startOpen && !s.menuPainted && !s.loadingPainted && s.paintedOver.length === 0 &&
        s.boxes > 0 && s.info.calls > 0 && s.info.frame > 3;
      out.ready = { ms: Date.now() - t0, ready, state: s.state, startOpen: s.startOpen, paintedOver: s.paintedOver, boxes: s.boxes, calls: s.info.calls, frame: s.info.frame };
      if (ready) break;
      if (Date.now() - t0 > 60000) {
        fs.writeFileSync(path.join(OUTDIR, `${TAG}.abort.json`), JSON.stringify({ tag: TAG, last: s, ready: out.ready }, null, 1));
        throw new Error('el DOM sigue tapando tras 60 s: pintados=' + JSON.stringify(s.paintedOver) + ' menu=' + s.menuPainted + ' carga=' + s.loadingPainted + ' state=' + s.state + ' (volcado en ' + TAG + '.abort.json)');
      }
      await sleep(1000);
      await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__game.step(1 / 60); });
    }
    for (let i = 0; i < 4; i++) { await page.evaluate(() => { for (let j = 0; j < 15; j++) window.__game.step(1 / 60); }); await sleep(200); }

    const eye = built.eye;
    const floor = built.spawn.pos[1];

    // pose = { feet, yaw, pitch, settle, aim, aim2, corner }
    const mkCorners = (t) => ({ aim: [t.corner[0], t.top, t.corner[2]], aim2: [t.corner[0], t.bottom, t.corner[2]], corner: t.corner });
    const poseFor = (t, dist, aimY) => {
      const dx = t.corner[0] - t.center[0], dz = t.corner[2] - t.center[2], L = Math.hypot(dx, dz) || 1;
      const cx = t.corner[0] + (dx / L) * dist, cz = t.corner[2] + (dz / L) * dist;
      const feet = [+cx.toFixed(3), +Math.max(floor, t.center[1] - eye).toFixed(3), +cz.toFixed(3)];
      const horiz = Math.hypot(t.corner[0] - cx, t.corner[2] - cz);
      return Object.assign({
        feet, yaw: +Math.atan2(-(t.corner[0] - cx), -(t.corner[2] - cz)).toFixed(4),
        pitch: +Math.atan2(aimY - (feet[1] + eye), horiz).toFixed(4), settle: SETTLE, dist: +dist.toFixed(2), aimY: +aimY.toFixed(2),
        target: { center: t.center, size: t.size, beveled: t.beveled, mat: t.mat, tex: t.tex, dSpawn: t.dSpawn },
      }, mkCorners(t));
    };

    // Guarda solo si el plano esta limpio. Con menu/pantalla de carga pintados NO guarda: espera (60 s) y reintentamos
    // la misma pose; si la camara cae dentro de una caja se rechaza en el acto (esperar no lo arregla).
    const grab = (name, r) => page.evaluate((q) => ({ p: window.__cap.pose(q), s: window.__cap.snap(q.tag) }), Object.assign({}, r.requested, { tag: name }));
    const saveShot = async (name, r) => {
      const t0 = Date.now();
      let cur = await grab(name, r), s = cur.s;
      for (;;) {
        const blockers = s.paintedOver.filter((i) => i !== 'game');
        if (s.cameraInsideBoxes) {
          fs.writeFileSync(path.join(OUTDIR, `${TAG}_${name}.refused.json`), JSON.stringify({ name, pose: cur.p, snap: s }, null, 1));
          throw new Error(`plano ${name} rechazado: la camara esta dentro de ${s.cameraInsideBoxes} cajas de la incursion (volcado en ${TAG}_${name}.refused.json)`);
        }
        if (!s.menuPainted && !s.loadingPainted && !blockers.length) break;
        if (Date.now() - t0 > 60000) {
          fs.writeFileSync(path.join(OUTDIR, `${TAG}_${name}.refused.json`), JSON.stringify({ name, pose: cur.p, snap: s }, null, 1));
          throw new Error(`plano ${name} rechazado tras 60 s: menu=${s.menuPainted} rect=${JSON.stringify(s.menuNode.rect)} carga=${s.loadingPainted} pintados=${JSON.stringify(blockers)} state=${s.state} (volcado en ${TAG}_${name}.refused.json)`);
        }
        await sleep(1000);
        await page.evaluate(() => { const g = window.__game; g.start.close(); g.state = 'play'; for (let i = 0; i < 6; i++) window.__game.step(1 / 60); });
        cur = await grab(name, r); s = cur.s;
      }
      fs.writeFileSync(path.join(OUTDIR, `${TAG}_${name}.dom.json`), JSON.stringify({ pose: cur.p, snap: s }, null, 1));
      const png = path.join(OUTDIR, `${TAG}_${name}.png`);
      await page.screenshot({ path: png, timeout: 120000, animations: 'disabled' });
      return { shot: { name, png: path.relative(root, png).replace(/\\/g, '/'), camera: s.camera, canvas: s.canvas, calls: s.info.calls, tris: s.info.tris, paintedOver: s.paintedOver, edgeFrac: cur.p.edgeHeightFrac, dist: cur.p.distToCorner, los: cur.p.losBlockedAt }, snap: s, pose: cur.p };
    };
    const shoot = async (name, wanted) => {
      const o = poses && poses[name] ? Object.assign({}, poses[name], { settle: SETTLE }) : wanted;
      const r = await page.evaluate((q) => window.__cap.pose(q), o);
      const got = await saveShot(name, r);
      if (poses && poses[name] && poses[name].achieved) {
        const a = poses[name].achieved;
        out[name] = { reused: true, pose: got.pose, snap: got.snap, deltaVsReuse: { dPos: got.pose.camera.pos.map((v, i) => +(v - a.pos[i]).toFixed(3)), dYaw: +(got.pose.camera.yaw - a.yaw).toFixed(4), dPitch: +(got.pose.camera.pitch - a.pitch).toFixed(4) } };
      } else out[name] = { pose: got.pose, snap: got.snap };
      shots.push(got.shot);
      return { o, r };
    };

    const shots = [];
    out.metrics = await page.evaluate(() => window.__cap.snap('medida'));
    out.built = built;
    out.diag = await page.evaluate(() => fetch(location.origin + '/src/game/raid.ts').then((x) => x.text()).then((t) => ({ len: t.length, rbox: t.includes('RoundedBoxGeometry'), propBevel: t.includes('propBevel') })));

    // 1) spawn: la camara que suelta el generador, pitch 0
    const t0c = built.candidates[0];
    const spawnWanted = { feet: built.spawn.pos, yaw: built.spawn.yaw, pitch: 0, settle: SETTLE, aim: t0c ? [t0c.corner[0], t0c.top, t0c.corner[2]] : built.spawn.pos, aim2: t0c ? [t0c.corner[0], t0c.bottom, t0c.corner[2]] : [built.spawn.pos[0], built.spawn.pos[1] + 2, built.spawn.pos[2]], corner: t0c ? t0c.corner : null };
    const sp = await shoot('spawn', spawnWanted);

    // 2) cerca: canto vertical de la pieza chaflanada mas cercana, encajado a ~1/3 de la altura
    if (poses && poses.cerca) {
      await shoot('cerca', null);
    } else if (t0c) {
      const halfTan = Math.tan((Math.PI / 180) * (out.metrics.camera.fov / 2));
      let dist = Math.max(2.4, Math.min(9, t0c.size[1] / (2 * halfTan * FRAC)));
      let last = null;
      for (let i = 0; i < 5; i++) {
        const p = poseFor(t0c, dist, t0c.top - 0.25 * t0c.size[1]);
        last = await page.evaluate((q) => window.__cap.pose(q), p);
        if (last.cameraInsideBoxes > 0 || last.losBlockedAt >= 0) { dist += 1.2; continue; }
        if (Math.abs(last.edgeHeightFrac - FRAC) < 0.04) break;
        dist = Math.max(1.8, Math.min(12, dist * (last.edgeHeightFrac / FRAC)));
      }
      out.cercaSolve = { target: t0c, dist, edgeHeightFrac: last.edgeHeightFrac, requested: last.requested };
      const got = await saveShot('cerca', last);
      out.cerca = { pose: got.pose, snap: got.snap }; shots.push(got.shot);
    }

    // 3) rasante: 1,5 m del canto de la pieza chaflanada con el mapa mas grande (costuras de projectUV)
    const tg = (built.texturedCandidates.length ? built.texturedCandidates : built.candidates)[0];
    if (tg) {
      if (poses && poses.rasante) await shoot('rasante', null);
      else {
        const p = poseFor(tg, GRAZE, tg.top - 0.15);
        const r = await page.evaluate((q) => window.__cap.pose(q), p);
        const got = await saveShot('rasante', r);
        out.rasante = { pose: got.pose, snap: got.snap };
        shots.push(got.shot);
        out.rasanteSolve = { target: tg, requested: p, edgeHeightFrac: got.pose.edgeHeightFrac, distToCorner: got.pose.distToCorner };
      }
    }

    out.shots = shots;
    const keep = (x) => x && x.requested ? Object.assign({}, x.requested, { achieved: x.camera }) : null;
    fs.writeFileSync(path.join(OUTDIR, `${TAG}.poses.json`), JSON.stringify({
      spawn: { feet: sp.o.feet, yaw: sp.o.yaw, pitch: sp.o.pitch, settle: SETTLE, aim: sp.o.aim, aim2: sp.o.aim2, corner: sp.o.corner, achieved: sp.r.camera },
      cerca: keep(out.cerca && out.cerca.pose), rasante: keep(out.rasante && out.rasante.pose),
    }, null, 1));
    fs.writeFileSync(path.join(OUTDIR, `${TAG}.json`), JSON.stringify(out, null, 1));
    console.log('RESULT ' + JSON.stringify({
      tag: TAG, diag: out.diag, boxesBuilt: out.built.boxesBuilt, beveled: out.built.beveled, ready: out.ready,
      measure: { tris: out.metrics.tris, calls: out.metrics.info.calls, frame: out.metrics.info.frame, camera: out.metrics.camera },
      shots: shots.map((s) => ({ n: s.name, cam: s.camera.pos, yaw: s.camera.yaw, pitch: s.camera.pitch, calls: s.calls, tris: s.tris, paintedOver: s.paintedOver, png: s.png })),
      cercaFrac: out.cerca && out.cerca.pose.edgeHeightFrac, cercaInside: out.cerca && out.cerca.pose.cameraInsideBoxes, cercaLos: out.cerca && out.cerca.pose.losBlockedAt,
      ras: out.rasante && { dist: out.rasante.pose.distToCorner, frac: out.rasante.pose.edgeHeightFrac, inside: out.rasante.pose.cameraInsideBoxes, los: out.rasante.pose.losBlockedAt },
      deltaReuse: { spawn: out.spawn && out.spawn.deltaVsReuse, cerca: out.cerca && out.cerca.deltaVsReuse, rasante: out.rasante && out.rasante.deltaVsReuse },
    }));
    await browser.close();
  }
} finally {
  const mine = [...new Set([srv.pid, ...pids.own].filter(Boolean))];
  for (const p of mine) kill(p);
  kill(srv.pid);
  await sleep(2000);
  const left = mine.filter(alive);
  fs.writeFileSync(pidFile, JSON.stringify({ pids, left }));
  console.log('PIDS_KILLED ' + JSON.stringify({ lanzados: mine, siguenVivos: left }));
}
