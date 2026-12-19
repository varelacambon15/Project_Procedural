// tools/capture/drawcalls.mjs — desglose de draw calls del hall (spawn/cerca/rasante) por pasada, objeto y material.
// Uso (raiz del repo): node tools/capture/drawcalls.mjs --tag antes [--mats-old] [--port 5251] [--quality medium]
// Intercepta renderer.renderBufferDirect durante UN frame de __game.step (pasada de color, sombras y post) y agrupa.
// No abre imagenes ni guarda PNG: solo JSON en docs/capturas/drawcalls/<tag>.json. Mata solo sus propios procesos.
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const TAG = arg('--tag', 'run');
const QUALITY = arg('--quality', 'medium');
const MATS_OLD = process.argv.includes('--mats-old');
const PORT = Number(arg('--port', '5251'));
const SHOTS = process.argv.includes('--shots');
const OUTDIR = path.join(root, 'docs', 'capturas', 'drawcalls');
fs.mkdirSync(OUTDIR, { recursive: true });
const req = createRequire(path.join(root, 'package.json'));
const { chromium } = req('playwright');
const get = (p) => new Promise((res) => { const r = http.get({ host: '127.0.0.1', port: PORT, path: p, timeout: 1500 }, (x) => { x.resume(); res(x.statusCode); }); r.on('error', () => res(0)); r.on('timeout', () => { r.destroy(); res(0); }); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kill = (pid) => { if (pid) try { spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { } };
const browsers = () => (spawnSync('tasklist', ['/fo', 'csv', '/nh'], { encoding: 'utf8' }).stdout || '').split(/\r?\n/)
  .map((l) => l.split('","').map((s) => s.replace(/^"|"$/g, ''))).filter((c) => /^(chrome-headless-shell|headless_shell)\.exe$/i.test(c[0] || '')).map((c) => Number(c[1]));

const srv = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'dev', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
let own = [];
const t0 = Date.now();
try {
  let up = false;
  for (let i = 0; i < 120 && !up; i++) { await sleep(500); up = (await get('/')) === 200; }
  if (!up) throw new Error('vite no responde en :' + PORT);
  const before = browsers();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--enable-gpu', '--use-angle=d3d11'] });
  own = browsers().filter((p) => !before.includes(p));
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(300000);
  page.on('pageerror', (e) => console.log('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://127.0.0.1:' + PORT + '/' + (MATS_OLD ? '?mats=old' : ''), { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__game && window.__game.player && window.__game.renderer, null, { timeout: 240000 });
  await page.evaluate((q) => { const g = window.__game; g.setSetting('quality', q); g.newGame(); }, QUALITY);
  await page.waitForFunction(() => { const el = document.getElementById('loading'); return !el || getComputedStyle(el).display === 'none' || el.hasAttribute('hidden'); }, null, { timeout: 120000 });
  await page.evaluate(() => { const g = window.__game; g.debug.manual = true; g.start.close(); g.state = 'play'; g.debug.noGun = true; g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = 0; for (let i = 0; i < 60; i++) g.step(1 / 60); });
  const pbr = await page.evaluate(async () => {
    const g = window.__game; if (!g.pbrReady) return null;
    const v = await Promise.race([g.pbrReady, new Promise((r) => setTimeout(() => r({ timeout: true }), 90000))]);
    const listo = Math.round(performance.now());
    const fmt = {}; g.scene.traverse((o) => { const m = o.material; if (!o.isMesh || !m || !m.userData || !m.userData.pbrApplied) return;
      for (const [k, t] of [['albedo', m.map], ['normal', m.normalMap], ['orm', m.roughnessMap]]) if (t) { const key = k + ':' + t.format + (t.isCompressedTexture ? ':comp' : ':raw') + ':' + (t.image && t.image.width) + 'x' + (t.image && t.image.height) + ':mips' + ((t.mipmaps && t.mipmaps.length) || 0); fmt[key] = (fmt[key] || 0) + 1; } });
    const gl = g.renderer.getContext(); const ext = (gl.getSupportedExtensions() || []).filter((e) => /s3tc|bptc|etc|astc|rgtc/i.test(e));
    return v && v.timeout ? { timeout: true } : { first: v.first && v.first.applied, second: v.second && v.second.applied, vram: v.vramMb && v.vramMb.mb, listoMsDesdeCarga: listo, formatos: fmt, extComprimidas: ext };
  });
  for (let i = 0; i < 6; i++) { await page.evaluate(() => { for (let j = 0; j < 15; j++) window.__game.step(1 / 60); }); await sleep(400); }

  const PROBE = (pose) => {
    const g = window.__game, R = g.renderer;
    g.player.pos.set(pose.feet[0], pose.feet[1], pose.feet[2]); g.player.yaw = pose.yaw; g.player.pitch = pose.pitch;
    if (g.player.vel) g.player.vel.set(0, 0, 0);
    for (let i = 0; i < 12; i++) g.step(1 / 60);
    const label = (o) => { const n = []; for (let p = o; p && n.length < 3; p = p.parent) if (p.name) n.push(p.name); return n.join('<') || o.type; };
    const groups = new Map(); const passes = {}; let total = 0;
    const objs = new Set(); const mats = new Set(); const drawn = []; const shadowObjs = [];
    const orig = R.renderBufferDirect;
    R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const rt = R.getRenderTarget();
      const pass = scene === null || material.isMeshDepthMaterial || material.isMeshDistanceMaterial ? 'sombra' : rt ? 'rt' : 'pantalla';
      passes[pass] = (passes[pass] || 0) + 1; total++;
      const m = material;
      const key = pass + ' | ' + label(object) + ' | ' + m.type + (m.userData && m.userData.pbrApplied ? '+pbr' : '') + (object.isInstancedMesh ? ' inst' + object.count : '') + (m.transparent ? ' transp' : '');
      const e = groups.get(key) || { n: 0, tris: 0 }; e.n++;
      const G = geometry; e.tris += Math.round(((G.index ? G.index.count : (G.attributes.position ? G.attributes.position.count : 0)) / 3) * (object.isInstancedMesh ? object.count : 1));
      groups.set(key, e);
      if (pass === 'pantalla' || pass === 'rt') { objs.add(object.uuid); mats.add(m.uuid); drawn.push([object, m]); } else shadowObjs.push(object);
      return orig.apply(this, arguments);
    };
    let info;
    try { g.step(1 / 60); info = { calls: R.info.render.calls, tris: R.info.render.triangles }; } finally { R.renderBufferDirect = orig; }
    // Malla visibles de la escena: cuantas son estaticas no instanciadas con material compartible (candidatas a fusion)
    let meshes = 0, inst = 0, castShadow = 0, pbrMeshes = 0;
    g.scene.traverse((o) => { if (!o.isMesh || !o.visible) return; meshes++; if (o.isInstancedMesh) inst++; if (o.castShadow) castShadow++; if (o.material && o.material.userData && o.material.userData.pbrApplied) pbrMeshes++; });

    // Por que no se fusionan las mallas sueltas de la pasada de color: ancestro bajo la escena, material, motivos
    const matUse = new Map(); g.scene.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) matUse.set(o.material.uuid, (matUse.get(o.material.uuid) || 0) + 1); });
    const topOf = (o) => { let p = o; while (p.parent && p.parent !== g.scene) p = p.parent; return p; };
    const pName = (o) => !o.parent ? 'detached' : o.parent === g.scene ? 'scene' : (o.parent.name || o.parent.type);
    const sig = (m) => m.type + ':' + (m.name || '') + ':' + (m.color ? m.color.getHexString() : '') + ':' + (m.map ? 'map' : '') + (m.emissive && m.emissive.getHex() ? 'em' : '') + (m.transparent ? 'T' : '');
    const why = new Map(); const ex = new Map();
    for (const [o, m] of drawn) {
      if (o.isInstancedMesh) continue;
      const t = topOf(o);
      const k = 'top=' + (t === o ? 'self' : (t.name || t.type) + '#' + t.children.length) + ' | parent=' + pName(o) + ' | geo=' + o.geometry.type + ' | ' + sig(m) + ' | matShared=' + (matUse.get(m.uuid) || 0) + (o.userData.noMerge ? ' noMerge' : '') + (o.matrixAutoUpdate ? '' : ' static');
      why.set(k, (why.get(k) || 0) + 1);
      if (!ex.has(k)) { const ch = []; for (let q = o; q && q !== g.scene && ch.length < 6; q = q.parent) ch.push((q.name || q.type) + (q.userData && Object.keys(q.userData).length ? '{' + Object.keys(q.userData).slice(0, 3).join(',') + '}' : '')); const wp = o.getWorldPosition(new o.position.constructor()); ex.set(k, ch.join('<') + ' @' + [wp.x, wp.y, wp.z].map((v) => v.toFixed(1)).join(',') + (o.geometry.parameters ? ' ' + JSON.stringify(o.geometry.parameters).slice(0, 80) : '') + ' op=' + (m.opacity ?? 1)); }
    }
    const sigCount = new Map(); for (const [o, m] of drawn) if (!o.isInstancedMesh) { const k = sig(m); const s = sigCount.get(k) || new Set(); s.add(m.uuid); sigCount.set(k, s); }
    const dupSigs = [...sigCount.entries()].filter(([, s]) => s.size > 1).map(([k, s]) => ({ k, mats: s.size })).sort((a, b) => b.mats - a.mats).slice(0, 20);
    const whyTop = [...why.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, n]) => ({ n, k, ex: ex.get(k) }));

    const kitMats = {}; g.scene.traverse((o) => { if (!o.isInstancedMesh || !/^kit_/.test(o.name)) return; const m = o.material; (kitMats[o.name] = kitMats[o.name] || []).push([m.name, m.color && m.color.getHexString(), +(m.roughness ?? 0).toFixed(2), +(m.metalness ?? 0).toFixed(2), m.emissive && m.emissive.getHexString(), m.userData.pbr ? m.userData.pbr.surface + ':' + m.userData.pbr.repeat : '-', m.map ? (m.map.userData.pbrMap || 'proc') : '', m.transparent ? 'T' : '', o.geometry.attributes.uv ? 'uv' : 'nouv', o.geometry.attributes.color ? 'vc' : ''].join(' ')); });

    const shWhy = new Map(); for (const o of shadowObjs) { const t = topOf(o); const p = t.getWorldPosition ? t.getWorldPosition(new t.position.constructor()) : null;
      const k = (t === o ? 'self:' + (o.name || o.geometry.type) : (t.name || t.type) + '#' + t.children.length + ' ud=' + Object.keys(t.userData || {}).slice(0, 4).join(',')) + (p ? ' @' + [p.x, p.y, p.z].map((v) => v.toFixed(0)).join(',') : '');
      shWhy.set(k, (shWhy.get(k) || 0) + 1); }
    const shadowTop = [...shWhy.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => ({ n, k }));
    const top = [...groups.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 45).map(([k, v]) => ({ k, n: v.n, tris: v.tris }));
    const shadows = { enabled: R.shadowMap.enabled, autoUpdate: R.shadowMap.autoUpdate, needsUpdate: R.shadowMap.needsUpdate };
    const warm = g.scene.children.filter((o) => o.isGroup && o.position.y === -60).map((o) => o.children.length);
    const dum = {}; g.scene.traverse((o) => { const d = o.userData && o.userData.dummy; if (!o.isMesh || !d) return; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; const e = dum[d.id] || (dum[d.id] = { vis: 0, cast: 0, alive: d.alive }); if (v) { e.vis++; if (o.castShadow) e.cast++; } });
    return { pose, warm, info, dum, hooked: total, passes, distinctObjs: objs.size, distinctMats: mats.size, scene: { meshes, inst, castShadow, pbrMeshes }, shadows, top, whyTop, dupSigs, kitMats, shadowTop };
  };
  const poses = {
    spawn: { feet: [0, 0, 6], yaw: Math.PI, pitch: 0 },
    cerca: { feet: [0, 0, 2], yaw: Math.PI, pitch: 0 },
    rasante: { feet: [0, 0, 9], yaw: Math.PI, pitch: -0.35 },
    ...(SHOTS ? { muneco: { feet: [2.5, 0, 55.6], yaw: Math.PI, pitch: -0.05 }, galeria: { feet: [14, 0, 37.4], yaw: Math.PI, pitch: -0.35 } } : {}),
  };
  const out = { tag: TAG, matsOld: MATS_OLD, quality: QUALITY, pbr, shots: {} };
  for (const [n, p] of Object.entries(poses)) {
    // 3 frames por pose (las sombras pueden ir en frames alternos: shadowFrame en gfx.ts)
    out.shots[n] = [];
    for (let f = 0; f < 9; f++) out.shots[n].push(await page.evaluate(PROBE, p));
    if (SHOTS) await page.screenshot({ path: path.join(OUTDIR, `${TAG}_${n}.png`) });
  }
  fs.writeFileSync(path.join(OUTDIR, `${TAG}.json`), JSON.stringify(out, null, 1));
  const med = (v) => { const a = [...v].sort((x, y) => x - y); return a[a.length >> 1]; };
  out.resumen = Object.fromEntries(Object.entries(out.shots).map(([n, a]) => { const col = a.map((s) => (s.passes.rt || 0) + (s.passes.pantalla || 0)), sh = a.map((s) => s.passes.sombra || 0).filter((x) => x > 0), tr = a.map((s) => s.info.tris);
    return [n, { color: { min: Math.min(...col), med: med(col), max: Math.max(...col) }, sombra: sh.length ? { med: med(sh), n: sh.length } : null, trisMed: med(tr), warm: a.map((s) => s.warm.join('+')).join(' ') }]; }));
  fs.writeFileSync(path.join(OUTDIR, `${TAG}.json`), JSON.stringify(out, null, 1));
  console.log('RESULT ' + JSON.stringify({ tag: TAG, matsOld: MATS_OLD, pbr, ms: Date.now() - t0, resumen: out.resumen }));
  await browser.close();
} catch (e) {
  console.log('ERROR ' + String(e && e.stack || e).slice(0, 800));
  process.exitCode = 1;
} finally {
  for (const p of [srv.pid, ...own]) kill(p);
}
