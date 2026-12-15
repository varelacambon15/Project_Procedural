// tools/capture/detalle.mjs — medida del nivel (triángulos/draw calls) + auditoría de filtrado de texturas.
// Uso (en la raíz del repo): node tools/capture/detalle.mjs --tag baseline [--seed 777001] [--quality medium] [--steps 40]
// Patrón del arnés carga78: Playwright + Chromium SwiftShader + vite dev. No abre imágenes: deja el PNG en disco.
import { spawn } from 'node:child_process';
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
const STEPS = Number(arg('--steps', '40'));
const PORT = Number(arg('--port', '5311'));
const VW = Number(arg('--width', '1920')), VH = Number(arg('--height', '1080'));
const OUTDIR = path.join(root, 'docs', 'capturas', 'detalle');
fs.mkdirSync(OUTDIR, { recursive: true });

function loadPlaywright() {
  const req = createRequire(path.join(root, 'package.json'));
  try { return req('playwright'); } catch { }
  const cache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  if (fs.existsSync(cache)) { for (const d of fs.readdirSync(cache)) { try { return req(path.join(cache, d, 'node_modules', 'playwright')); } catch { } } }
  throw new Error('playwright no resuelto (node_modules ni caché npx)');
}
const get = (p) => new Promise((res) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: p, timeout: 1500 }, (x) => { x.resume(); res(x.statusCode); }); r.on('error', () => res(0)); r.on('timeout', () => { r.destroy(); res(0); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { chromium } = loadPlaywright();
const srv = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'dev', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore', detached: process.platform !== 'win32' });
const stop = () => { try { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(srv.pid), '/T', '/F'], { stdio: 'ignore' }); else process.kill(-srv.pid, 'SIGTERM'); } catch { } };
try {
  let up = 0;
  for (let i = 0; i < 120 && !up; i++) { await sleep(500); up = await get('/') === 200; }
  if (!up) throw new Error('vite dev no respondió en :' + PORT);

  const browser = await chromium.launch({ args: ['--disable-gpu-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => console.log('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__game && window.__game.raid && window.__game.player, null, { timeout: 240000 });

  const out = await page.evaluate(async ({ seed, quality, steps }) => {
    const g = window.__game;
    const diag = await fetch(location.origin + '/src/game/raid.ts', { headers: { accept: 'text/javascript' } }).then((r) => r.text()).then((t) => ({ len: t.length, rbox: t.includes('RoundedBoxGeometry'), propBevel: t.includes('propBevel') })).catch((e) => ({ err: String(e) }));
    g.newGame();                                   // deja el juego en 'play' con hub+armas vivos (patrón carga78)
    await new Promise((r) => setTimeout(r, 300));

    // —— cosecha de cajas ANTES del merge: enganchamos Group.prototype.add solo durante raid.start ——
    const proto = Object.getPrototypeOf(g.raid.group);
    const origAdd = proto.add;
    const rec = [];
    proto.add = function (child) {
      try {
        // OJO: RoundedBoxGeometry NO define .type y mergeVertices devuelve geometry.clone() (unidad,
        // segments=5 por defecto del constructor, indexado). Se reconoce por: caja unidad subdividida.
        const G0 = child && child.geometry, P0 = (G0 && G0.parameters) || {};
        const rbox = !!G0 && P0.width === 1 && P0.height === 1 && P0.depth === 1 && (P0.widthSegments || 1) >= 3;
        if (child && child.isMesh && G0 && (P0.width !== undefined || rbox)) {
          const G = child.geometry, P = G.parameters || {}, s = child.scale;
          if (!G.boundingBox) G.computeBoundingBox();
          const bb = G.boundingBox, sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
          rec.push({
            w: +(sx * s.x).toFixed(3), h: +(sy * s.y).toFixed(3), d: +(sz * s.z).toFixed(3),
            x: +child.position.x.toFixed(2), y: +child.position.y.toFixed(2), z: +child.position.z.toFixed(2),
            tri: (G.index ? G.index.count : G.attributes.position.count) / 3,
            indexed: !!G.index, attrs: Object.keys(G.attributes).sort().join(','),
            geoType: rbox ? 'RoundedBoxGeometry' : G.type, mat: (child.material && (child.material.name || child.material.type)) || '?',
            noMerge: !!(child.userData && child.userData.noMerge),
          });
        }
      } catch { }
      return origAdd.apply(this, arguments);
    };

    const at = g.raid.start(seed, { rooms: 6, difficulty: 0 });   // mobs=null: sin enemigos (medida estable)
    g.player.pos.copy(at.pos); g.player.yaw = at.yaw; g.player.pitch = 0;
    proto.add = origAdd;

    //buckets de tamaño (reparto para decidir alcance del bisel) + cuenta de las cajas chaflanadas
    const buck = { small: { n: 0, tris: 0 }, mid: { n: 0, tris: 0 }, big: { n: 0, tris: 0 }, other: { n: 0, tris: 0 } };
    const bev = { n: 0, tris: 0, extra: 0, noMerge: 0 };
    for (const r of rec) {
      // coste REAL del bisel = tris de la RoundedBox (108) - los 12 que tenía la caja plana
      if (r.geoType === 'RoundedBoxGeometry') { bev.n++; bev.tris += r.tri; bev.extra += r.tri - 12; if (r.noMerge) bev.noMerge++; }
      const mx = Math.max(r.w, r.h, r.d);
      const k = r.geoType !== 'BoxGeometry' && r.geoType !== 'RoundedBoxGeometry' ? 'other' : mx < 1.2 ? 'small' : mx < 2.2 ? 'mid' : 'big';
      buck[k].n++; buck[k].tris += r.tri;
    }

    // Candidatos al chaflán por umbral (sin saber collide; el ratio con el caso actual calibra):
    // cada caja chaflanada cuesta +96 tris fijos, así que el extra se puede proyectar aquí.
    const combos = [[0.55, 4.5], [0.55, 6.5], [0.5, 6.5], [0.7, 6.5], [0.55, 8]];
    const cand = {};
    for (const [mn, mx] of combos) {
      let n = 0;
      for (const r of rec) { const a = Math.min(r.w, r.h, r.d), b = Math.max(r.w, r.h, r.d); if (a >= mn && b <= mx) n++; }
      cand[`mn${mn}_mx${mx}`] = { n, extraProy: n * 96 };
    }

    if (g.setSetting) g.setSetting('quality', quality);
    g.debug.manual = true;
    for (let i = 0; i < steps; i++) g.step(1 / 60);

    const tri = (o) => { const G = o.geometry; return (G.index ? G.index.count : G.attributes.position.count) / 3; };
    let ltris = 0, lmeshes = 0, lhidden = 0;
    g.raid.group.traverse((o) => { if (o.isMesh && o.geometry) { if (!o.visible) { lhidden++; return; } lmeshes++; ltris += tri(o); } });
    let stris = 0, smeshes = 0;
    g.scene.traverse((o) => { if (o.isMesh && o.visible && o.geometry && o.userData && o.userData.noMerge === undefined && (o.parent === g.raid.group || (o.parent && o.parent.parent === g.raid.group))) { smeshes++; stris += tri(o); } });

    const F = { 1003: 'Nearest', 1006: 'Linear', 1004: 'NearestMipmapNearest', 1005: 'NearestMipmapLinear', 1007: 'LinearMipmapNearest', 1008: 'LinearMipmapLinear' };
    const walk = (rootObj) => {
      const seen = new Set(), list = [];
      rootObj.traverse((o) => {
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) {
          if (!m || seen.has(m.uuid)) continue; seen.add(m.uuid);
          if (!m.map) continue;
          list.push({ mat: m.name || m.type, min: F[m.map.minFilter] || m.map.minFilter, mag: F[m.map.magFilter] || m.map.magFilter, mip: !!m.map.generateMipmaps, aniso: m.map.anisotropy, size: m.map.image ? m.map.image.width + 'x' + m.map.image.height : '?' });
        }
      });
      return list;
    };
    const cap = g.renderer.capabilities.getMaxAnisotropy();
    // Candidatas a primer plano: cajas elegibles (mn≥0,55 y lado mayor ≤6,5) más cercanas al spawn, entre 1,6 y 12 m.
    const elig = (r) => Math.min(r.w, r.h, r.d) >= 0.55 && Math.max(r.w, r.h, r.d) <= 6.5;
    const targets = rec.filter((r) => elig(r))
      .map((r) => ({ d: +Math.hypot(r.x - g.player.pos.x, r.z - g.player.pos.z).toFixed(2), w: r.w, h: r.h, d2: r.d, x: r.x, y: r.y, z: r.z, mat: r.mat }))
      .filter((t) => t.d >= 1.6 && t.d <= 12).sort((a, b) => a.d - b.d).slice(0, 5);
    return {
      seed, quality, steps,
      targets,
      spawn: { x: +at.pos.x.toFixed(2), y: +at.pos.y.toFixed(2), z: +at.pos.z.toFixed(2), yaw: +at.yaw.toFixed(3) },
      boxes: { total: rec.length, tris: rec.reduce((a, r) => a + r.tri, 0), buckets: buck, beveled: bev, cand },
      diag,
      live: { raidMeshes: lmeshes, raidHidden: lhidden, raidTris: ltris, sceneExtraMeshes: smeshes, sceneExtraTris: stris },
      frame: { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles },
      tex: { cap, raid: walk(g.raid.group), scene: walk(g.scene) },
    };
  }, { seed: SEED, quality: QUALITY, steps: STEPS });

  // resumen de filtrado para no volcar la lista entera en stdout
  const tally = (l) => { const t = {}; for (const m of l) { const k = `${m.min}|mip:${m.mip}|aniso:${m.aniso}`; t[k] = (t[k] || 0) + 1; } return t; };
  out.tex.raidTally = tally(out.tex.raid);
  out.tex.sceneTally = tally(out.tex.scene);
  out.tex.raidUntuned = out.tex.raid.filter((m) => m.mip && m.aniso < 2);
  out.tex.raidNoMip = out.tex.raid.filter((m) => !m.mip);

  const shot = path.join(OUTDIR, `${TAG}_spawn.png`);
  await page.screenshot({ path: shot });
  out.shot = path.relative(root, shot).replace(/\\/g, '/');

  // Segundo plano: misma partida, girado hacia la caja chaflanable más cercana (evidence visual del chaflán).
  const t = (out.targets || [])[0];
  if (t) {
    out.aim = await page.evaluate(({ t }) => {
      const g = window.__game, p = g.player.pos;
      g.player.yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z));
      // al canto superior de la pieza (es donde el chaflán se ve de perfil contra el fondo)
      const eye = p.y + 1.7, top = t.y + t.h / 2;
      g.player.pitch = Math.max(-0.4, Math.min(0.4, Math.atan2(top - eye, t.d)));
      for (let i = 0; i < 6; i++) g.step(1 / 60);
      return { dist: t.d, size: [t.w, t.h, t.d2], at: [t.x, t.y, t.z], mat: t.mat, yaw: +g.player.yaw.toFixed(3), pitch: +g.player.pitch.toFixed(3), pos: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], calls: g.renderer.info.render.calls };
    }, { t });
    const shot2 = path.join(OUTDIR, `${TAG}_cerca.png`);
    await page.screenshot({ path: shot2 });
    out.shot2 = path.relative(root, shot2).replace(/\\/g, '/');
  }

  fs.writeFileSync(path.join(OUTDIR, `${TAG}.json`), JSON.stringify(out, null, 1));

  console.log('RESULT: ' + JSON.stringify({
    tag: TAG, boxes: out.boxes, diag: out.diag, live: out.live, frame: out.frame, spawn: out.spawn,
    aim: out.aim, targets: out.targets,
    cap: out.tex.cap, raidMats: out.tex.raid.length, raidTally: out.tex.raidTally,
    raidNoMip: out.tex.raidNoMip, raidUntuned: out.tex.raidUntuned.length, shot: out.shot, shot2: out.shot2,
  }));
  await browser.close();
} finally { stop(); }
