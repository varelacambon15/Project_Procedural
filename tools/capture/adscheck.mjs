// Oclusión del arma al apuntar (encargo 61): para cada clase y una batería de semillas, equipa el arma, entra en ADS
// completo y mide qué parte de la pantalla tapa el viewmodel (arma + brazos).
//
// Método: se renderiza SOLO la capa del viewmodel (la cámara `vmCam` del juego, con fondo blanco puro) directamente al
// lienzo y se leen los píxeles con `gl.readPixels`. Todo píxel que no sea blanco es geometría del arma/brazos: el fondo
// blanco hace visibles también las superficies negras (un fondo negro las ocultaría y una lente transparente deja pasar
// el blanco, como debe). Se cuenta el % tapado de un círculo centrado en pantalla (radio = 7 % de la altura) y el de la
// mitad inferior.
//
// Requisitos: servidor de desarrollo en marcha (puerto 5199) y Playwright (`NODE_PATH=…`).
// Uso:
//   node tools/capture/adscheck.mjs [--classes pistol,revolver] [--seeds 25] [--url http://localhost:5199/]
//        [--out docs/capturas/adscheck] [--json docs/capturas/adscheck.json] [--shots 10]
// Salida: JSON con todas las medidas, tabla por consola y PNG de las peores en <out>/.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
// (Playwright puede estar instalado fuera del proyecto: se resuelve con require, que respeta NODE_PATH)
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://localhost:5199/");
const CLASSES = arg("classes", "pistol,revolver,smg,rifle,lmg,shotgun,sniper").split(",");
const NSEEDS = Number(arg("seeds", 25));
const OUT = arg("out", "docs/capturas/adscheck");
const JSON_OUT = arg("json", "docs/capturas/adscheck.json");
const SHOTS = Number(arg("shots", 10));
const MASKS = Number(arg("masks", 10));
const W = 960, H = 470;

/** Semilla de cada arma de la batería: s*7+3 (s = 1..N). */
const seedsFor = () => Array.from({ length: NSEEDS }, (_, i) => (i + 1) * 7 + 3);

async function boot(page) {
  await page.goto(URL_);
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    g.newGame(); g.start.close(); g.state = "play";
    g.debug.manual = true; g.debug.noDraw = true;
    // Fuera HUD y menús: solo el lienzo
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  });
}

async function equip(page, spec) {
  await page.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 800000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 400 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
    for (let i = 0; i < 120; i++) g.step(1 / 60); // asentado
    g.debug.noDraw = false;
  }, spec);
}

/** Entra en ADS completo (≥ 0,6 s de pasos) y mide la oclusión del viewmodel sobre fondo blanco. */
const ADS_MEASURE = () => {
  const g = window.__game, gun = g.gun, m = gun.model;
  if (!m) return null;
  const cam = gun.camera, vm = cam.children.find((c) => c.isPerspectiveCamera);
  if (!vm) return null;
  g.debug.noDraw = true; g.debug.aim = true;
  for (let i = 0; i < 90; i++) g.step(1 / 60); // 1,5 s: aimT llega a 1 y la pose se asienta
  // Un fotograma dibujado: además de la pose, pasa `syncLayers` del juego (las piezas del arma recién cargadas, si no,
  // se quedarían en la capa 0 y la cámara del viewmodel no las vería)
  g.debug.noDraw = false; g.step(1 / 60); g.debug.noDraw = true;
  const r = g.renderer, sc = g.scene, gl = r.getContext();
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  // Estado del renderizador que hay que devolver tal cual
  const prevRT = r.getRenderTarget(), prevAuto = r.autoClear, prevBg = sc.background, prevAlpha = r.getClearAlpha();
  let col = null;
  sc.traverse((o) => { if (!col && o.material && !Array.isArray(o.material) && o.material.color) col = o.material.color.clone(); });
  const prevClear = col ? r.getClearColor(col) : null;
  // Solo la capa del viewmodel, fondo blanco puro. Las piezas transparentes (cristales de las ópticas) se ocultan:
  // al apuntar se mira A TRAVÉS de ellas, así que no cuentan como oclusión.
  const glass = [];
  const hideGlass = (root) => root.traverse((o) => {
    const me = o; if (!me.isMesh || !me.visible) return;
    const mats = Array.isArray(me.material) ? me.material : [me.material];
    if (mats.some((mt) => mt && mt.transparent && mt.opacity < 0.9)) { glass.push({ object: me, visible: me.visible }); me.visible = false; }
  });
  hideGlass(gun.viewmodel); hideGlass(gun.arms.group);
  const px = new Uint8Array(W * H * 4);
  const renderMask = () => {
    r.setRenderTarget(null); r.autoClear = true; r.setClearColor(0xffffff, 1); sc.background = null;
    cam.updateMatrixWorld(true); r.render(sc, vm);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  };
  // Recuento: tapado = píxel no blanco (luminancia < 235). readPixels va de abajo arriba: y < H/2 es la mitad inferior.
  const cx = W / 2, cy = H / 2, rad = 0.07 * H, rad2 = rad * rad;
  const count = () => {
    let cN = 0, cHit = 0, lN = 0, lHit = 0;
    for (let y = 0; y < H; y++) {
      const lower = y < H / 2;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        const hit = lum < 235 ? 1 : 0;
        if (lower) { lN++; lHit += hit; }
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= rad2) { cN++; cHit += hit; }
      }
    }
    return { occCenter: +(100 * cHit / Math.max(1, cN)).toFixed(1), occLower: +(100 * lHit / Math.max(1, lN)).toFixed(1) };
  };
  renderMask();
  const all = count();
  // «Cuerpo»: lo mismo sin las piezas de mira (el alza, el punto, la óptica…): separa lo que tapa el arma de lo que
  // tapa la propia mira al mirar por ella (una ventana pequeña cuenta aquí como mira, no como cañón).
  const sites = [];
  for (const p of m.parts) if (p.role === "scope" && p.object.visible) { sites.push(p.object); p.object.visible = false; }
  renderMask();
  const body = count();
  for (const o of sites) o.visible = true;
  for (const g2 of glass) g2.object.visible = g2.visible;
  // Devolver el estado
  sc.background = prevBg; r.setRenderTarget(prevRT); r.autoClear = prevAuto;
  if (prevClear) r.setClearColor(prevClear, prevAlpha); else r.setClearColor(0x000000, 1);
  return {
    occCenter: all.occCenter,
    occLower: all.occLower,
    occBody: body.occCenter,
    aimT: +gun.aimT.toFixed(3),
    sight: gun.sight,
    sightY: +gun.sightY.toFixed(4),
    msightY: m.sightY === null ? null : +m.sightY.toFixed(4),
    msightX: m.sightX === undefined ? null : +m.sightX.toFixed(4),
    opticX: m.opticX === undefined ? null : +m.opticX.toFixed(4),
    height: m.height ? +m.height.toFixed(3) : null,
  };
};

const RESET = () => { const g = window.__game; g.debug.aim = false; g.debug.noDraw = true; for (let i = 0; i < 40; i++) g.step(1 / 60); g.debug.noDraw = false; };

/** Lo que tapa el viewmodel, en blanco y negro, con el círculo medido marcado: para revisar a ojo las peores. */
const ADS_MASK = () => {
  const g = window.__game, gun = g.gun, m = gun.model;
  if (!m) return null;
  const cam = gun.camera, vm = cam.children.find((c) => c.isPerspectiveCamera);
  if (!vm) return null;
  g.debug.noDraw = true; g.debug.aim = true;
  for (let i = 0; i < 90; i++) g.step(1 / 60);
  g.debug.noDraw = false; g.step(1 / 60); g.debug.noDraw = true;
  const r = g.renderer, sc = g.scene, gl = r.getContext();
  const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  const prevRT = r.getRenderTarget(), prevAuto = r.autoClear, prevBg = sc.background, prevAlpha = r.getClearAlpha();
  let col = null;
  sc.traverse((o) => { if (!col && o.material && !Array.isArray(o.material) && o.material.color) col = o.material.color.clone(); });
  const prevClear = col ? r.getClearColor(col) : null;
  const glass = [];
  const hideGlass = (root) => root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.some((mt) => mt && mt.transparent && mt.opacity < 0.9)) { glass.push({ object: o, visible: o.visible }); o.visible = false; }
  });
  hideGlass(gun.viewmodel); hideGlass(gun.arms.group);
  r.setRenderTarget(null); r.autoClear = true; r.setClearColor(0xffffff, 1); sc.background = null;
  cam.updateMatrixWorld(true);
  r.render(sc, vm);
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const g2 of glass) g2.object.visible = g2.visible;
  sc.background = prevBg; r.setRenderTarget(prevRT); r.autoClear = prevAuto;
  if (prevClear) r.setClearColor(prevClear, prevAlpha); else r.setClearColor(0x000000, 1);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d"), img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const src = (H - 1 - y) * W * 4, dst = y * W * 4;
    for (let x = 0; x < W * 4; x++) img.data[dst + x] = px[src + x];
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = "#ff2800"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 0.07 * H, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, H / 2); ctx.lineTo(W / 2 + 9, H / 2); ctx.moveTo(W / 2, H / 2 - 9); ctx.lineTo(W / 2, H / 2 + 9); ctx.stroke();
  return c.toDataURL("image/png");
};

/** Captura normal (con el juego dibujando, HUD oculto) y máscara de oclusión de un arma ya equipada en ADS. */
async function shot(page, spec, file, maskFile) {
  await equip(page, spec);
  if (maskFile) {
    const url = await page.evaluate(ADS_MASK);
    if (url) await writeFile(maskFile, Buffer.from(url.split(",")[1], "base64"));
  }
  await page.evaluate(() => { const g = window.__game; g.debug.aim = true; g.debug.noDraw = true; for (let i = 0; i < 90; i++) g.step(1 / 60); g.debug.noDraw = false; g.step(1 / 60); });
  await page.screenshot({ path: file });
  await page.evaluate(() => { const g = window.__game; g.debug.aim = false; g.debug.noDraw = false; });
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => console.error("[pageerror]", e.message));
await boot(page);
await mkdir(OUT, { recursive: true });

const rows = [], specs = [];
for (const cls of CLASSES) {
  for (const seed of seedsFor()) {
    const spec = await page.evaluate(({ seed, cls }) => window.__game.gen.generate(seed, cls), { seed, cls });
    specs.push(spec);
    await equip(page, spec);
    const m = await page.evaluate(ADS_MEASURE);
    await page.evaluate(RESET);
    if (!m) { console.error(`sin modelo: ${cls} ${seed}`); continue; }
    const row = { cls, seed, name: spec.name, base: spec.parts[0].from, optic: spec.optic ?? null, ownSight: spec.ownSight ?? null, ...m };
    rows.push(row);
    console.log(`${cls.padEnd(8)} ${String(seed).padStart(3)} ${spec.name.padEnd(12)} ${String(row.base).padEnd(28)} ${(row.optic ?? "-").padEnd(24)} centro ${String(row.occCenter).padStart(5)}%  cuerpo ${String(row.occBody).padStart(5)}%  mitad ${String(row.occLower).padStart(5)}%`);
  }
}

rows.sort((a, b) => b.occCenter - a.occCenter || b.occLower - a.occLower);
await writeFile(JSON_OUT, JSON.stringify({ size: [W, H], rows }, null, 1));

// Peores: PNG con el juego dibujando normalmente
const worst = rows.slice(0, SHOTS);
for (const [i, row] of worst.entries()) {
  const spec = specs.find((s) => s.name === row.name && s.seed === row.seed && s.type === row.cls);
  if (!spec) continue;
  const file = path.join(OUT, `${String(i + 1).padStart(2, "0")}_${row.cls}_${row.name.replace(/[^A-Za-z0-9-]+/g, "_")}_s${row.seed}.png`);
  const maskFile = i < MASKS ? file.replace(/\.png$/, "_mask.png") : null;
  await shot(page, spec, file, maskFile);
  row.shot = path.relative(path.dirname(JSON_OUT), file).split(path.sep).join("/");
}
await writeFile(JSON_OUT, JSON.stringify({ size: [W, H], rows }, null, 1));

console.log("\n== Las 10 peores (oclusión del centro) ==");
console.log("pos clase    semilla nombre       base                         óptica                   centro  cuerpo  mitad");
for (const [i, r] of worst.entries()) console.log(`${String(i + 1).padStart(3)} ${r.cls.padEnd(8)} ${String(r.seed).padStart(7)} ${r.name.padEnd(12)} ${String(r.base).padEnd(28)} ${(r.optic ?? "-").padEnd(24)} ${String(r.occCenter).padStart(6)}% ${String(r.occBody).padStart(6)}% ${String(r.occLower).padStart(5)}%`);
const over = rows.filter((r) => r.occCenter > 5), overBody = rows.filter((r) => r.occBody > 5);
console.log(`\nArmas con oclusión de centro > 5 %: ${over.length} de ${rows.length} (solo el cuerpo del arma, sin sus miras: ${overBody.length})`);
console.log("hecho:", JSON_OUT);
await browser.close();
