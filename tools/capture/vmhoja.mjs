// Hoja de capturas del viewmodel en cadera (encargo 09, paso 5). Nueve familias con pose fija y un acercamiento
// del guardamanos de la escopeta. Nadie mira las imágenes: el encuadre del acercamiento se resuelve proyectando la
// caja de la pieza con la cámara del viewmodel (setViewOffset = recorte ampliado del mismo fotograma) y cada celda
// de la hoja se compone con el recorte calculado. Salida: PNG + JSON con las cifras de cada tira.
// Uso: node tools/capture/vmhoja.mjs --out docs/capturas/vm-16-12 --url http://[::1]:5173/
import { createRequire } from "node:module";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";

const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://[::1]:5173/");
const OUT = path.resolve(arg("out", "docs/capturas/vm-16-12"));
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon").split(",");
const ETI = arg("etiqueta", "despues");
const W = Number(arg("ancho", "1280")), H = Number(arg("alto", "720"));

await mkdir(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* */ }
  g.newGame?.();
});
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => {
  await p.evaluate(() => { try { window.__game.start.close(); } catch { /* */ } window.__game.state = "play"; });
});
await p.evaluate(() => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
  const st = document.createElement("style"); st.id = "cap-hud";
  st.textContent = "body > *:not(#game){visibility:hidden !important} #game,#game canvas{visibility:visible !important}";
  document.head.appendChild(st);
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
});

const resumen = { url: URLA, etiqueta: ETI, tam: [W, H], pose: "cadera quieta, 420 pasos a 1/60, sin HUD", armas: [], errores: [] };
for (const t of TIPOS) {
  const eq = await p.evaluate(async (t) => {
    const g = window.__game;
    let sem = null;
    for (let s = 1; s < 6000; s++) { try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { sem = { sd: s, spec: w }; break; } } catch { /* */ } }
    if (!sem) return null;
    const it = { uid: 760000 + Math.floor(Math.random() * 99999), spec: sem.spec, ammo: sem.spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null; g.debug.noDraw = true; g.debug.aim = false;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
    for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
    return { sd: sem.sd, nombre: sem.spec.name };
  }, t);
  if (!eq) { resumen.errores.push(`${t}: sin semilla`); continue; }
  // caja proyectada del arma y de la pieza de agarde delantero (guardamanos/bomba) en fracciones de pantalla
  const cajas = await p.evaluate(() => {
    const g = window.__game;
    const vm = g.gun.camera.children.find((o) => o.isPerspectiveCamera);
    g.gun.model.group.updateMatrixWorld(true); vm.updateMatrixWorld(true);
    vm.matrixWorldInverse.copy(vm.matrixWorld).invert(); vm.updateProjectionMatrix();
    const V = g.gun.camera.position.constructor;
    const proy = (obj) => {
      const bb = obj.geometry.boundingBox || (obj.geometry.computeBoundingBox(), obj.geometry.boundingBox);
      const r = { x0: 9, x1: -9, y0: 9, y1: -9 };
      for (let i = 0; i < 8; i++) {
        const v = new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(obj.matrixWorld);
        v.project(vm);
        const sx = 0.5 + v.x / 2, sy = 0.5 - v.y / 2;
        r.x0 = Math.min(r.x0, sx); r.x1 = Math.max(r.x1, sx); r.y0 = Math.min(r.y0, sy); r.y1 = Math.max(r.y1, sy);
      }
      return r;
    };
    const armas = { total: null };
    let pump = null;
    g.gun.model.group.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
      const c = proy(o);
      if (!armas.total) armas.total = c;
      else { armas.total = { x0: Math.min(armas.total.x0, c.x0), x1: Math.max(armas.total.x1, c.x1), y0: Math.min(armas.total.y0, c.y0), y1: Math.max(armas.total.y1, c.y1) }; }
      const nm = (o.name || "").toLowerCase();
      const rol = (o.userData?.rol || o.parent?.name || "").toString().toLowerCase();
      if (/pump|bomba|handguard|forend|front/.test(nm + " " + rol)) {
        if (!pump || (c.x1 - c.x0) * (c.y1 - c.y0) > (pump.x1 - pump.x0) * (pump.y1 - pump.y0)) pump = c;
      }
    });
    return { armas: armas.total, pump };
  });
  await p.evaluate(() => { window.__game.debug.noDraw = false; for (let i = 0; i < 4; i++) { if (window.__game.player?.vel) window.__game.player.vel.set(0, 0, 0); window.__game.step(1 / 60); } window.__game.debug.noDraw = true; });
  const fich = path.join(OUT, `${ETI}_cadera_${t}.png`);
  await p.screenshot({ path: fich, timeout: 240000 });
  const rect = (c, m = 0.03) => [Math.max(0, c.x0 - m), Math.max(0, c.y0 - m), Math.min(1, c.x1 + m), Math.min(1, c.y1 + m)];
  resumen.armas.push({ tipo: t, ...eq, fichero: fich, caja: cajas.armas, pump: cajas.pump, rect: rect(cajas.armas) });
  console.log(`tira ${t} (semilla ${eq.sd}) -> ${path.basename(fich)} caja ${JSON.stringify(cajas.armas).slice(0, 90)}`);

  // Acercamiento del guardamanos (solo escopeta): recorte ampliado con la misma cámara y la misma pose.
  if (t === "shotgun" && cajas.pump) {
    const ZOOM = Number(arg("zoom", "2.6"));
    const cerca = await p.evaluate(({ pump, zoom, W, H }) => {
      const g = window.__game;
      const vm = g.gun.camera.children.find((o) => o.isPerspectiveCamera);
      const cx = ((pump.x0 + pump.x1) / 2) * W, cy = ((pump.y0 + pump.y1) / 2) * H;
      const w = Math.min(W, Math.max(160, (pump.x1 - pump.x0) * W * zoom)), h = Math.min(H, Math.max(120, (pump.y1 - pump.y0) * H * zoom));
      const x = Math.max(0, Math.min(W - w, cx - w / 2)), y = Math.max(0, Math.min(H - h, cy - h / 2));
      vm.setViewOffset(W, H, x, y, w, h); vm.updateProjectionMatrix();
      g.debug.noDraw = false;
      for (let i = 0; i < 4; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
      g.debug.noDraw = true;
      const r = { x, y, w, h };
      return r;
    }, { pump: cajas.pump, zoom: ZOOM, W, H });
    const fich2 = path.join(OUT, `${ETI}_guardamanos_shotgun.png`);
    await p.screenshot({ path: fich2, timeout: 240000 });
    await p.evaluate(() => {
      const g = window.__game, vm = g.gun.camera.children.find((o) => o.isPerspectiveCamera);
      vm.clearViewOffset(); vm.updateProjectionMatrix();
    });
    resumen.armas.find((a) => a.tipo === t).guardamanos = { fichero: fich2, ...cerca };
    console.log(`acercamiento guardamanos -> ${path.basename(fich2)} recorte ${JSON.stringify(cerca)}`);
  }
  await p.evaluate(() => { window.__game.debug.noDraw = true; });
}

// ---- hoja de contacto: las 9 tiras recortadas por su caja, compuestas por HTML (nunca se mira el resultado) ----
const tiles = [];
for (const a of resumen.armas) {
  const buf = await readFile(a.fichero);
  const [x0, y0, x1, y1] = a.rect, cw = x1 - x0, ch = y1 - y0;
  tiles.push({ b64: buf.toString("base64"), x0, y0, cw, ch, label: `${a.tipo} · ${a.nombre} · s${a.sd}`, w: W, h: H });
}
const hoja = await b.newPage({ viewport: { width: 1800, height: 400 } });
const celdas = tiles.map((t) => `<div style="position:relative;overflow:hidden;aspect-ratio:${((t.cw * t.w) / (t.ch * t.h)).toFixed(4)};background:#000">
  <img src="data:image/png;base64,${t.b64}" style="position:absolute;left:${((-t.x0 / t.cw) * 100).toFixed(3)}%;top:${((-t.y0 / t.ch) * 100).toFixed(3)}%;width:${(100 / t.cw).toFixed(3)}%;height:${(100 / t.ch).toFixed(3)}%">
  <div style="position:absolute;left:2px;top:1px;font:11px sans-serif;color:#eee;background:#000b;padding:0 4px">${t.label}</div></div>`).join("");
await hoja.setContent(`<html><body style="margin:0;background:#161a1f;color:#ddd">
  <div style="padding:6px 10px;font:bold 14px sans-serif">Viewmodel en cadera · ${ETI} · pose fija 420 pasos · 1280x720</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;padding:4px">${celdas}</div></body></html>`);
const alto = await hoja.evaluate(() => document.body.scrollHeight);
await hoja.setViewportSize({ width: 1800, height: alto + 4 });
const fichHoja = path.join(OUT, `${ETI}_hoja_cadera.png`);
await hoja.screenshot({ path: fichHoja, timeout: 240000 });
await hoja.close();
resumen.hoja = fichHoja;
resumen.errores.push(...errs.slice(0, 6).map((e) => "página: " + e));
await writeFile(path.join(OUT, `${ETI}_hoja_metricas.json`), JSON.stringify(resumen, null, 1));
console.log("hoja:", fichHoja, "| errores:", resumen.errores.length);
await b.close();
console.log("VMHOJA-FIN");
