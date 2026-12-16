// Auditoría de todas las armas: primeros planos + viewmodel en juego + métricas medidas (sin mirar imágenes).
// Generaliza el arnés de closeup.mjs (clon del arma colgado de la cámara del viewmodel, encuadre por
// proyección de la caja y fondo neutro) a los 11 tipos del generador y añade métricas geométricas por
// pieza: solapes de AABB, anclas de mano, cajas de manos, encuadre en juego y alineación de miras.
//
// Requisitos: servidor de desarrollo (vite) en `--url` y Playwright de la caché de npx. No escribe en src/.
// Uso:
//   node tools/capture/armas.mjs --tipos pistol,revolver --raridades comun [--dry]
//   node tools/capture/armas.mjs --modo hojas            // hojas de contactos desde los JSON+PNG existentes
// Opciones: --url --out docs/capturas/diseno-15-12/armas-auditoria --semillas "pistol:12,..."
//           --fill 0.68 --views lateral-izq,lateral-dcho,trescuartos,frontal
//           --tamCloseup 1600x1000 --tamJuego 1920x1080 --etiqueta A
// Salida: <out>/<tipo>_<rareza>_<vista>.png, <out>/<tipo>_<rareza>_juego.png,
//         <out>/armas_metricas[_<etiqueta>].json, <out>/hojas/*.png
import { createRequire } from "node:module";
import { mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };

const URLA = arg("url", "http://localhost:5199/");
const OUT = path.resolve(arg("out", "docs/capturas/diseno-15-12/armas-auditoria"));
const MODO = arg("modo", "capturas");
const ETI = arg("etiqueta", "") ? `_${arg("etiqueta", "")}` : "";
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,bullpup,shotgun,sniper,launcher,flamethrower,lmg,harpoon").split(",");
const RARIDADES = arg("raridades", "comun").split(",");
const SEMILLAS = arg("semillas", "");
const FILL = Number(arg("fill", "0.68"));
const VISTAS = arg("views", "lateral-izq,lateral-dcho,trescuartos,frontal").split(",");
const [CW, CH] = arg("tamCloseup", "1600x1000").split("x").map(Number);
const [GW, GH] = arg("tamJuego", "1920x1080").split("x").map(Number);
const DRY = argv.includes("--dry");
const JSON_SALIDA = path.join(OUT, `armas_metricas${ETI}.json`);
const SEMILLA_ARCO = Number(arg("semilla", "1"));
const PARECIDO = Number(arg("parecido", "1"));

/**
 * Arcos declarados en el código (fuente de verdad, no memoria): PISTOL_ARCHES y LONG_ARCHES.
 * Se leen los ficheros del repo y se extrae id/etiqueta/familia/eras de cada entrada.
 */
async function arcosDeFuentes() {
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const saca = async (ficha, variable) => {
    const txt = await readFile(path.join(raiz, "src/weapons", ficha), "utf8");
    const i = txt.indexOf(`export const ${variable}`);
    if (i < 0) throw new Error(`${ficha}: no se encuentra ${variable}`);
    const cuerpo = txt.slice(i, i + 60000);
    const out = [];
    for (const m of cuerpo.matchAll(/\bid:\s*"([^"]+)"/g)) {
      const trozo = cuerpo.slice(m.index, m.index + 420);
      const label = /,\s*label:\s*"([^"]+)"/.exec(trozo)?.[1] ?? m[1];
      const family = /,\s*family:\s*"([^"]+)"/.exec(trozo)?.[1];
      const eras = (/,\s*eras:\s*\[([^\]]*)\]/.exec(trozo)?.[1] ?? "").split(",").map((s) => s.trim().replace(/^"|"$/g, "")).filter(Boolean);
      if (!family || !eras.length) continue; // no es una entrada de arco (subobjeto del diseño)
      if (!out.some((a) => a.id === m[1])) out.push({ id: m[1], label, family, eras });
    }
    return out;
  };
  const p15 = await saca("pistolgen.ts", "PISTOL_ARCHES");
  const lg = await saca("longgen.ts", "LONG_ARCHES");
  return [...p15.map((a) => ({ ...a, largo: false })), ...lg.map((a) => ({ ...a, largo: true }))];
}

await mkdir(OUT, { recursive: true });
const resumen = { url: URLA, calidad: "medium", closeup: [CW, CH], juego: [GW, GH], fill: FILL, criterios: { brilloArma: [60, 170], desvioMin: 15, ocupaLin: [0.5, 0.85], juegoBrilloMin: 25 }, armas: {}, errores: [], aviso: "las métricas son medidas del modelo y del lienzo; ninguna imagen fue mirada" };
// Reanudable: si ya hay JSON con la misma etiqueta, se conservan las armas ya medidas.
try {
  const viejo = JSON.parse(await readFile(JSON_SALIDA, "utf8"));
  if (viejo?.armas) { resumen.armas = viejo.armas; resumen.reanudado = Object.keys(viejo.armas).length; }
} catch { /* primera pasada */ }

// ---------------------------------------------------------------- modo hojas
if (MODO === "hojas") {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const archivos = (await readdir(OUT)).filter((f) => /^armas_metricas.*\.json$/.test(f));
  const armas = {};
  for (const f of archivos) {
    const j = JSON.parse(await readFile(path.join(OUT, f), "utf8"));
    for (const [k, v] of Object.entries(j.armas ?? {})) (armas[k] ??= []).push(v);
  }
  const porTipo = {};
  for (const [clave, vs] of Object.entries(armas)) for (const v of vs) (porTipo[v.tipo] ??= []).push({ ...v, clave });
  /** Lee un PNG y lo pinta recortado (fracciones rect) en una celda de la hoja. Nunca se mira: solo se compone. */
  const hoja = async (tiles, titulo, fich) => {
    const pg = await b.newPage({ viewport: { width: 1800, height: 400 } });
    const imgs = await Promise.all(tiles.map(async (t) => ({ ...t, b64: (await readFile(t.file)).toString("base64") })));
    const celdas = imgs.map((t) => {
      const [x0, y0, x1, y1] = t.rect, cw = Math.max(0.05, x1 - x0), ch = Math.max(0.05, y1 - y0);
      return `<div style="position:relative;overflow:hidden;aspect-ratio:${((cw * t.w) / (ch * t.h)).toFixed(4)};background:#000">
      <img src="data:image/png;base64,${t.b64}" style="position:absolute;left:${((-x0 / cw) * 100).toFixed(3)}%;top:${((-y0 / ch) * 100).toFixed(3)}%;width:${(100 / cw).toFixed(3)}%;height:${(100 / ch).toFixed(3)}%">
      <div style="position:absolute;left:2px;top:1px;font:11px sans-serif;color:#eee;background:#000b;padding:0 4px">${t.label}</div></div>`;
    }).join("");
    await pg.setContent(`<html><body style="margin:0;background:#161a1f;color:#ddd">
      <div style="padding:6px 10px;font:bold 14px sans-serif">${titulo}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:4px">${celdas}</div></body></html>`);
    const h = await pg.evaluate(() => document.body.scrollHeight);
    await pg.setViewportSize({ width: 1800, height: h + 4 });
    await pg.screenshot({ path: fich, timeout: 240000 });
    await pg.close();
    console.log("hoja:", fich);
  };
  const marge = (r, m = 0.05) => [Math.max(0, r.x0 - m), Math.max(0, r.y0 - m), Math.min(1, r.x1 + m), Math.min(1, r.y1 + m)];
  await mkdir(path.join(OUT, "hojas"), { recursive: true });
  for (const [tipo, lista] of Object.entries(porTipo)) {
    for (const v of lista) {
      const tiles = (v.capturas ?? []).filter((c) => c.existe).map((c) => ({ file: c.fichero, w: c.tam ? c.tam[0] : CW, h: c.tam ? c.tam[1] : CH, rect: marge(c.rect ?? { x0: 0, y0: 0, x1: 1, y1: 1 }, c.vista === "juego" ? 0.02 : 0.06), label: `${v.nombre} · ${c.vista}${c.alto ? ` · h=${c.alto}` : ""}` }));
      if (tiles.length) await hoja(tiles, `${v.clave ?? tipo} · ${v.nombre} (${v.rareza}, semilla ${v.semilla}, arco ${v.arco ?? "-"})`, path.join(OUT, "hojas", `hoja_${v.clave ?? `${tipo}_${v.rareza}`}.png`));
    }
  }
  const resumenTiles = [];
  for (const lista of Object.values(porTipo)) for (const v of lista) {
    const g = (v.capturas ?? []).find((c) => c.vista === "juego" && c.existe);
    if (g) resumenTiles.push({ file: g.fichero, w: GW, h: GH, rect: marge(v.pantallajuego?.rectBucle ?? v.pantalla?.rectBucle ?? { x0: 0.15, y0: 0.2, x1: 0.95, y1: 0.95 }, 0.03), label: `${v.tipo}/${v.rareza} ${v.nombre}` });
  }
  if (resumenTiles.length) await hoja(resumenTiles, `Viewmodels en juego (todas las armas medidas)`, path.join(OUT, "hojas", `hoja_RESUMEN_juego.png`));
  await b.close();
  console.log("hecho hojas:", Object.keys(porTipo).length, "tipos");
  process.exit(0);
}

// ---------------------------------------------------------------- modo capturas
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: CW, height: CH } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
p.on("console", (m) => { if (m.type() === "error") errs.push("consola: " + m.text().slice(0, 160)); });

await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2500);

// Arranque: calidad media, modo manual, cámara quieta y utilidades de caja/proyección/fondo.
resumen.camara = await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* si no hay setter, se queda la calidad guardada */ }
  try { g.state = "play"; } catch { /* */ }
  g.newGame?.();
  try { g.start.close(); } catch { /* */ }
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = false;
  const st = document.createElement("style"); st.id = "cap-hud";
  // El lienzo vive DENTRO de #game (index.html:11): ocultar «body > *:not(canvas)» tapaba también el lienzo
  // (causa de las capturas de juego negras del 15/12). Se ocultan las hermanas de #game y solo se deja su canvas.
  st.textContent = "body > *:not(#game){visibility:hidden !important} #game,#game canvas{visibility:visible !important}";
  document.head.appendChild(st);
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
  const cam = g.gun.camera;
  const vmCam = cam.children.find((o) => o.isPerspectiveCamera);
  if (!cam || !vmCam) throw new Error("no se localizan las cámaras del juego");
  const V = cam.position.constructor, M = cam.matrixWorld.constructor;
  const cap = { g, cam, vmCam, V, M, rig: null, oculto: [], bgOld: g.scene.background, vistas: null };
  window.__cap = cap;

  // Luces de estudio para los primeros planos: la misma tanda del banco del juego (bench/main.ts:19-22,
  // cómo se ilumina un arma allí) + el environment map del arma (scene.environment=weaponEnv, main.ts:127),
  // que no se toca. Colgadas de la cámara del viewmodel y en capa 1, para que al ocultar el mundo el clon
  // no quede a oscuras (causa de la silueta negra del 15/12: ocultarMundo apagaba las luces de la escena).
  if (!cap.studio) {
    const Hemi = g.scene.children.find((o) => o.isHemisphereLight)?.constructor;
    const Dir = g.scene.children.find((o) => o.isDirectionalLight)?.constructor;
    if (Hemi && Dir) {
      const mkDir = (color, inten, pos) => {
        const l = new Dir(color, inten); l.position.set(...pos); l.layers.set(1); vmCam.add(l);
        l.target.position.set(0, 0, -0.32); vmCam.add(l.target);
        return l;
      };
      const hemi = new Hemi(0xffffff, 0x666666, 1.5); hemi.layers.set(1); vmCam.add(hemi);
      cap.studio = { hemi, key: mkDir(0xffffff, 1.9, [0.8, 1.2, 1.1]), rim: mkDir(0xdff0ff, 2.6, [-1.2, 1.1, -1.4]), top: mkDir(0xffffff, 0.9, [0, 2.2, 0.4]) };
      cap.baseInt = Object.fromEntries(Object.entries(cap.studio).map(([k, l]) => [k, l.intensity]));
      cap.luzEstudio = (ver) => { for (const l of Object.values(cap.studio)) l.visible = ver; };
      cap.luzEstudio(false);
    }
  }

  /** Caja alineada con los ejes del objeto, en el espacio de `espacio` (por defecto, el suyo propio). */
  cap.boxEn = (root, espacio, ignorarVisible) => {
    root.updateMatrixWorld(true);
    const inv = (espacio ?? root).matrixWorld.clone().invert();
    let box = null;
    const add = (v) => { if (!box) box = { min: v.clone(), max: v.clone() }; else { box.min.min(v); box.max.max(v); } };
    root.traverse((o) => {
      if (!o.isMesh || (!ignorarVisible && !o.visible)) return;
      const geo = o.geometry;
      if (!geo || !geo.attributes || !geo.attributes.position) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox, m = new M().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < 8; i++) add(new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m));
    });
    return box;
  };
  /** Proyecta las 8 esquinas de una caja (matriz mundial dada) y devuelve fracciones de pantalla y profundidad. */
  cap.ndc = (mat, cámara, box, esLocal) => {
    cámara.updateMatrixWorld(true);
    cámara.matrixWorldInverse.copy(cámara.matrixWorld).invert();
    cámara.updateProjectionMatrix();
    const m = esLocal ? new M().multiplyMatrices(cámara.matrixWorld, mat) : mat;
    const r = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, dmin: 1e9 };
    for (let i = 0; i < 8; i++) {
      const v = new V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      v.applyMatrix4(m);
      const cam = v.clone().applyMatrix4(cámara.matrixWorldInverse);
      const dz = -cam.z;
      v.project(cámara);
      r.x0 = Math.min(r.x0, v.x); r.x1 = Math.max(r.x1, v.x);
      r.y0 = Math.min(r.y0, v.y); r.y1 = Math.max(r.y1, v.y);
      r.dmin = Math.min(r.dmin, dz);
    }
    return { ...r, h: (r.y1 - r.y0) / 2, w: (r.x1 - r.x0) / 2, cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 };
  };
  cap.rect = (caja) => ({ x0: +Math.max(0, (caja.x0 + 1) / 2).toFixed(4), x1: +Math.min(1, (caja.x1 + 1) / 2).toFixed(4), y0: +Math.max(0, 1 - (caja.y1 + 1) / 2).toFixed(4), y1: +Math.min(1, 1 - (caja.y0 + 1) / 2).toFixed(4) });
  cap.ocultarMundo = () => {
    for (const ch of g.scene.children) {
      if (ch.isCamera || ch.userData.capkeep) continue;
      ch.traverse((o) => {
        if (o.userData.capkeep) return;
        if (o.userData.capv === undefined) o.userData.capv = o.visible;
        if (o.visible) { o.visible = false; cap.oculto.push(o); }
      });
    }
    if (!cap.bgNeutro) {
      const fondo = g.scene.background;
      const Col = fondo && fondo.isColor ? fondo.constructor : (g.scene.children.find((c) => c.isMesh && c.material?.color)?.material.color.constructor);
      if (Col) cap.bgNeutro = new Col(0x596474);
    }
    if (cap.bgNeutro) g.scene.background = cap.bgNeutro;
  };
  cap.mostrarMundo = () => { for (const o of cap.oculto) o.visible = o.userData.capv; cap.oculto.length = 0; g.scene.background = cap.bgOld; };
  cap.hud = (ver) => { const s = document.getElementById("cap-hud"); if (s) s.disabled = !ver; };
  /** Fotogramas de reposo y estadística por píxeles del lienzo (media, desviación típica, ocupación, quemados). */
  cap.disparo = (rect, fondoNeutral) => {
    g.debug.noDraw = false;
    for (let i = 0; i < 3; i++) g.step(1 / 60);
    const cv = g.renderer.domElement;
    const c2 = document.createElement("canvas");
    c2.width = cv.width; c2.height = cv.height;
    const ctx = c2.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(cv, 0, 0);
    const W = c2.width, H = c2.height, px = ctx.getImageData(0, 0, W, H).data;
    const r0 = Math.max(0, Math.floor((rect ? rect.x0 : 0) * W)), r1 = Math.min(W, Math.ceil((rect ? rect.x1 : 1) * W));
    const t0 = Math.max(0, Math.floor((rect ? rect.y0 : 0) * H)), t1 = Math.min(H, Math.ceil((rect ? rect.y1 : 1) * H));
    const lum = (i) => 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    // Fondo neutral: se muestrea en las esquinas del fotograma (en el primer plano el fondo es uniforme).
    const cs = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].map(([x, y]) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; });
    const bg = [0, 1, 2].map((k) => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
    const dBg = (i) => Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]);
    let qDentro = 0, nDentro = 0, qFuera = 0, nFuera = 0, armaDentro = 0;
    let sSum = 0, sSum2 = 0, sN = 0, fSum = 0, fSum2 = 0, fN = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const i = (y * W + x) * 4;
      const quemado = px[i] >= 250 && px[i + 1] >= 250 && px[i + 2] >= 250;
      const L = lum(i);
      fSum += L; fSum2 += L * L; fN++;
      if (x >= r0 && x < r1 && y >= t0 && y < t1) {
        nDentro++; if (quemado) qDentro++;
        const esArma = fondoNeutral ? dBg(i) > 42 : true;
        if (esArma) { sSum += L; sSum2 += L * L; sN++; }
        if (fondoNeutral && dBg(i) > 42) armaDentro++;
      } else { nFuera++; if (quemado) qFuera++; }
    }
    return {
      lienzo: [W, H], mediaFrame: +(fSum / Math.max(1, fN)).toFixed(1),
      brilloArma: sN ? +(sSum / sN).toFixed(1) : null,
      desvioArma: sN ? +Math.sqrt(Math.max(0, sSum2 / sN - (sSum / sN) ** 2)).toFixed(1) : null,
      ocupaSujeto: nDentro && fondoNeutral ? +(armaDentro / nDentro).toFixed(3) : null,
      bgLuma: +(0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]).toFixed(1),
      quemadosEnSujeto: nDentro ? +(qDentro / nDentro).toFixed(4) : null,
      quemadosFueraSujeto: nFuera ? +(qFuera / nFuera).toFixed(4) : null,
      triangulos: g.renderer.info.render.triangles, exposicion: g.renderer.toneMappingExposure,
    };
  };
  /** Estado del DOM y del render antes de cada PNG de juego (patrón de tools/capture/detalle.mjs). */
  cap.estadoDom = () => {
    const IDS = ["start", "loading", "raidmenu", "inventory", "workbench", "shop", "contracts", "forge", "furniture",
      "crosshair", "weaponhud", "hint", "phealth", "numbers", "bars", "dmgflash", "scope", "reddot", "superhud",
      "xphud", "eqdock", "loot", "prompt", "toast", "bossbar", "hitmark", "pickcard"];
    const pintada = (id) => { const el = document.getElementById(id); if (!el) return false; const cs = getComputedStyle(el), r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity || "1") > 0.01 && r.width > 0 && r.height > 0; };
    const cv = g.renderer.domElement, info = g.renderer.info.render;
    return {
      state: g.state, startOpen: !!g.start?.isOpen, bodyClass: document.body.className,
      pintadas: IDS.filter(pintada),
      bodyHijosPintados: [...document.body.children].filter((el) => el.id !== "game" && pintada(el.id)).map((el) => el.id || el.tagName.toLowerCase()),
      canvas: { attr: [cv.width, cv.height], css: [cv.clientWidth, cv.clientHeight], dpr: devicePixelRatio, cssPadre: cv.parentElement?.id ?? null },
      frame: info.frame, calls: info.calls, noDraw: g.debug.noDraw, noGun: g.debug.noGun,
    };
  };
  for (let i = 0; i < 30; i++) g.step(1 / 60);
  return { fovJuego: +cam.fov.toFixed(2), fovViewmodel: +vmCam.fov.toFixed(2), near: +vmCam.near.toFixed(4), calidad: g.renderer.toneMapping ? "tonemap" : "directo", exposicion: g.renderer.toneMappingExposure };
});

/** Escanea la primera semilla de cada tipo (determinista: subiendo desde 1) o usa las dadas. */
const semillas = await p.evaluate(({ tipos, semillasArg }) => {
  const g = window.__game, dados = {}, out = {};
  for (const par of (semillasArg || "").split(",")) if (par) { const [t, s] = par.split(":"); if (s) dados[t] = Number(s); }
  for (const t of tipos) {
    if (dados[t]) { const w = g.gen.generate(dados[t], t); out[t] = { semilla: dados[t], nombre: w.name, from: w.parts?.[0]?.from ?? "" }; continue; }
    for (let s = 1; s < 4000; s++) {
      try { const w = g.gen.generate(s, t); if (w?.parts?.[0]?.from) { out[t] = { semilla: s, nombre: w.name, from: w.parts[0].from }; break; } } catch { /* semilla inválida para el tipo */ }
    }
  }
  return out;
}, { tipos: TIPOS, semillasArg: SEMILLAS });

// ---------- funciones de página (se reevalúan en cada arma: el modelo cambia) ----------
const EQUIPAR = (spec) => p.evaluate(async (spec) => {
  const g = window.__game;
  const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
  g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
  g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
  await g.gun.equip(it, true);
  for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
  if (!g.gun.model) throw new Error("el modelo del arma no llegó a montar");
  g.debug.noDraw = true;
  for (let i = 0; i < 150; i++) g.step(1 / 60); // reposo asentado (animación de equipo terminada)
  g.debug.noDraw = false;
}, spec);

/** Clon inmóvil del arma bajo la cámara del viewmodel + ejes propios + métrica geométrica completa. */
const ARMAR = () => p.evaluate(({ umbralSolape }) => {
  const g = window.__game, cap = window.__cap, m = g.gun.model;
  if (!m) throw new Error("el arma no ha montado modelo");
  const { V, M, vmCam } = cap;
  vmCam.updateMatrixWorld(true);
  const caja = cap.boxEn(m.group);
  if (!caja) throw new Error("caja del arma vacía");
  const ctr = caja.min.clone().add(caja.max).multiplyScalar(0.5);
  const tam = caja.max.clone().sub(caja.min);
  const mz = new V(m.muzzle.x, m.muzzle.y, m.muzzle.z);
  const gp = new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z);
  let fwd = mz.clone().sub(ctr);
  if (fwd.lengthSq() < 1e-9) fwd = new V(0, 0, -1);
  fwd.normalize();
  let up = gp.clone().sub(ctr);
  up.sub(fwd.clone().multiplyScalar(up.dot(fwd)));
  if (up.lengthSq() < 1e-9) up = new V(0, 1, 0);
  up.normalize().negate();
  if (Math.abs(up.dot(fwd)) > 0.7) { const a = new V(0, 1, 0); up = a.sub(fwd.clone().multiplyScalar(a.dot(fwd))).normalize(); }
  const B = new M().makeBasis(fwd, up, new V().crossVectors(fwd, up));
  const Grupo = m.group.constructor;
  if (cap.rig) cap.rig.rig.removeFromParent();
  const rig = new Grupo(); rig.name = "cap-rig"; rig.layers.set(1);
  const clon = m.group.clone(true);
  clon.matrixAutoUpdate = false;
  clon.traverse((o) => { o.layers.set(1); o.userData.capkeep = true; });
  rig.add(clon); vmCam.add(rig);
  g.debug.noGun = true; // el viewmodel real se apaga: el clon queda como único sujeto (capa 1, pasada del viewmodel)
  const dReal = Math.max(vmCam.near * 3, -vmCam.worldToLocal(ctr.clone().applyMatrix4(m.group.matrixWorld)).z);
  cap.rig = { rig, clon, box: caja, ctr, B, dReal };

  // --- métrica por pieza (cajas en el espacio del grupo) ---
  const partes = [];
  for (const pt of m.parts ?? []) {
    const box = cap.boxEn(pt.object, m.group);
    if (!box) continue;
    let tris = 0, mallas = 0;
    pt.object.traverse((o) => { if (o.isMesh) { mallas++; tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3); } });
    partes.push({ rol: pt.role, id: pt.from?.id ?? "?", pack: pt.from?.pack ?? "?", min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z], mallas, triangulos: Math.round(tris) });
  }
  const solapes = [];
  // Roles que van montados encima de otra pieza (un solape ahí es el diseño) y cuerpos que se ensamblan entre sí.
  const MONTADA = /^(scope|muzzle|accessory|device|magazine|charging|trigger|paint|sim|mark|sight|rail)$/;
  const CUERPO = /^(receiver|body|frame|slide|barrel|stock|grip|handguard|front|tube|chamber|drum|cylinder|foregrip|housing|receiver_top)$/;
  for (let i = 0; i < partes.length; i++) for (let j = i + 1; j < partes.length; j++) {
    const a = partes[i], c = partes[j];
    const d = [Math.min(a.max[0], c.max[0]) - Math.max(a.min[0], c.min[0]), Math.min(a.max[1], c.max[1]) - Math.max(a.min[1], c.min[1]), Math.min(a.max[2], c.max[2]) - Math.max(a.min[2], c.min[2])];
    const ejes = d.filter((x) => x > umbralSolape).length;
    if (ejes < 2) continue;
    const ext = (q) => Math.max(q.max[0] - q.min[0], q.max[1] - q.min[1], q.max[2] - q.min[2]);
    const sev = Math.max(...d) / Math.max(1e-4, Math.min(ext(a), ext(c)));
    const declarada = MONTADA.test(a.rol) || MONTADA.test(c.rol) || (CUERPO.test(a.rol) && CUERPO.test(c.rol));
    solapes.push({
      piezas: `${a.rol}:${a.id} ↔ ${c.rol}:${c.id}`, dims: d.map((x) => +x.toFixed(3)),
      tipo: MONTADA.test(a.rol) || MONTADA.test(c.rol) ? "montaje" : "cuerpos", unionDeclarada: !!declarada,
      grave: Math.max(...d) > 0.04 && sev > (declarada ? 0.55 : 0.35), sevPct: +(sev * 100).toFixed(1),
    });
  }
  solapes.sort((x, y) => y.sevPct - x.sevPct);
  // --- anclas de mano/pieza y su distancia a la malla más próxima ---
  const cajaObj = (min, max) => ({ min: new V(...min), max: new V(...max) });
  const distCaja = (v, c) => { const dx = Math.max(c.min.x - v.x, 0, v.x - c.max.x), dy = Math.max(c.min.y - v.y, 0, v.y - c.max.y), dz = Math.max(c.min.z - v.z, 0, v.z - c.max.z); return Math.hypot(dx, dy, dz); };
  const dentroDe = (v, c) => v.x >= c.min.x && v.x <= c.max.x && v.y >= c.min.y && v.y <= c.max.y && v.z >= c.min.z && v.z <= c.max.z;
  const anclas = {};
  const h = m.handles;
  for (const [n, v] of Object.entries({ grip: h.grip, support: h.support, magwell: h.magwell, charge: h.charge, muzzle: m.muzzle, alza: new V(m.sightX ?? h.grip.x + 0.06, m.sightY ?? h.grip.y, 0) })) {
    if (!v) { anclas[n] = null; continue; }
    const pto = new V(v.x, v.y, v.z);
    const cs = partes.map((q) => ({ q, c: cajaObj(q.min, q.max) }));
    let mejor = null; const dentro = [];
    for (const { q, c } of cs) { const dd = distCaja(pto, c); if (!mejor || dd < mejor.dist) mejor = { rol: q.rol, id: q.id, dist: dd }; if (dentroDe(pto, c) && q.rol !== "trigger") dentro.push(q.rol + ":" + q.id); }
    anclas[n] = { pos: [v.x, v.y, v.z].map((x) => +x.toFixed(3)), piezaMasCercana: mejor.rol + ":" + mejor.id, distancia: +mejor.dist.toFixed(4), dentroDe: dentro };
  }
  // --- manos reales del viewmodel (rig de brazos) en el espacio del grupo del arma ---
  const unen = (arr) => {
    let out = null;
    for (const r of arr) { const bb = cap.boxEn(r, m.group); if (!bb) continue; out = out ?? { min: bb.min.clone(), max: bb.max.clone() }; out.min.min(bb.min); out.max.max(bb.max); }
    return out;
  };
  // Cada lado del rig: v1 tiene `hand.g` (malla); v2 (GLG con huesos) no tiene `.g`: se toma la caja de los
  // huesos de los dedos y pulgar, ensanchada medio grosor de palma (la malla skinned no da caja fiable).
  const PALM_HALF = 0.038;
  const manos = {};
  for (const [lado, hm] of [["derecha", g.gun.arms?.right], ["izquierda", g.gun.arms?.left]]) {
    let bb = hm?.hand?.g ? cap.boxEn(hm.hand.g, m.group) : null;
    if (!bb && hm?.hand?.fingers) {
      g.scene.updateMatrixWorld(true);
      const pts = [...hm.hand.fingers.flat(), ...hm.hand.thumb].map((b) => b?.getWorldPosition?.(new V()));
      const inv = m.group.matrixWorld.clone().invert();
      for (const q of pts) if (q) {
        const p = q.applyMatrix4(inv);
        if (!bb) bb = { min: p.clone(), max: p.clone() }; else { bb.min.min(p); bb.max.max(p); }
      }
      if (bb) { bb.min.add(new V(-PALM_HALF, -PALM_HALF, -PALM_HALF)); bb.max.add(new V(PALM_HALF, PALM_HALF, PALM_HALF)); }
    }
    if (!bb) { manos[lado] = { disponible: false }; continue; }
    const caja = { min: new V(...[bb.min.x, bb.min.y, bb.min.z]), max: new V(...[bb.max.x, bb.max.y, bb.max.z]) };
    const tocando = [], atravesadas = [];
    for (const q of partes) {
      const c = cajaObj(q.min, q.max);
      const d = [Math.min(caja.max[0], c.max.x) - Math.max(caja.min[0], c.min.x), Math.min(caja.max[1], c.max.y) - Math.max(caja.min[1], c.min.y), Math.min(caja.max[2], c.max.z) - Math.max(caja.min[2], c.min.z)];
      if (d[0] > 0 && d[1] > 0 && d[2] > 0) { tocando.push(q.rol + ":" + q.id); if (d.filter((x) => x > 0.02).length >= 2) atravesadas.push({ pieza: q.rol + ":" + q.id, dims: d.map((x) => +x.toFixed(3)) }); }
    }
    const cajaAntebrazo = hm?.fore?.g ? cap.boxEn(hm.fore.g, m.group) : null;
    manos[lado] = {
      disponible: true,
      caja: { min: [bb.min.x, bb.min.y, bb.min.z].map((x) => +x.toFixed(3)), max: [bb.max.x, bb.max.y, bb.max.z].map((x) => +x.toFixed(3)) },
      tamano: [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z].map((x) => +x.toFixed(3)),
      solapeCon: tocando, dentroDePieza: atravesadas,
      antebrazoCercaDelCanion: cajaAntebrazo ? +Math.abs(cajaAntebrazo.max.x - caja.max.x).toFixed(3) : null,
    };
  }
  return {
    cajaMetros: tam.toArray ? [tam.x, tam.y, tam.z].map((v) => +v.toFixed(4)) : null,
    tamano: [tam.x, tam.y, tam.z].map((v) => +v.toFixed(4)),
    pivoteOffset: [ctr.x, ctr.y, ctr.z].map((v) => +v.toFixed(4)),
    proporcion: +(Math.max(tam.x, tam.y, tam.z) / Math.min(tam.x, tam.y, tam.z)).toFixed(2),
    mallas: partes.reduce((s, q) => s + q.mallas, 0), triangulos: partes.reduce((s, q) => s + q.triangulos, 0),
    distanciaViewmodel: +dReal.toFixed(3), partes, solapes, anclas, manos,
    ejes: { avance: [fwd.x, fwd.y, fwd.z].map((v) => +v.toFixed(2)), arriba: [up.x, up.y, up.z].map((v) => +v.toFixed(2)) },
  };
}, { umbralSolape: 0.02 });

/** Encuadre por vista (mismo método que closeup.mjs: giro en el plano de imagen + escala + distancia). */
const ENCUADRAR = () => p.evaluate(({ fill, VISTAS }) => {
  const cap = window.__cap, { M, V, vmCam } = cap, r = cap.rig;
  const tan = Math.tan((vmCam.fov * Math.PI) / 360), asp = vmCam.aspect;
  const hv = r.box.max.clone().sub(r.box.min).multiplyScalar(0.5);
  const BT = r.B.clone().transpose();
  const BASE = {
    "lateral-izq": [[-1, 0, 0], [0, 1, 0]],
    "lateral-dcho": [[1, 0, 0], [0, 1, 0]],
    "trescuartos": [[0.78, 0, 0.62], [0, 1, 0]],
    "frontal": [[0, 0, 1], [0, 1, 0]],
  };
  const giro = (X0, Y0, rho) => {
    const c = Math.cos(rho), s = Math.sin(rho);
    const rz = (v) => new V(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]);
    const Xt = rz(X0).normalize(), Yt = rz(Y0);
    const Yc = Yt.sub(Xt.clone().multiplyScalar(Yt.dot(Xt)));
    if (Yc.lengthSq() < 1e-8) return null;
    Yc.normalize();
    const C = new M().makeBasis(Xt, Yc, new V().crossVectors(Xt, Yc));
    return new M().multiplyMatrices(C, BT);
  };
  const ext = (R) => {
    const e = R.elements;
    return [Math.abs(e[0]) * hv.x + Math.abs(e[4]) * hv.y + Math.abs(e[8]) * hv.z,
      Math.abs(e[1]) * hv.x + Math.abs(e[5]) * hv.y + Math.abs(e[9]) * hv.z,
      Math.abs(e[2]) * hv.x + Math.abs(e[6]) * hv.y + Math.abs(e[10]) * hv.z];
  };
  const matriz = (R, k, d, tx, ty) => new M().makeTranslation(tx, ty, -d).multiply(R)
    .multiply(new M().makeScale(k, k, k)).multiply(new M().makeTranslation(-r.ctr.x, -r.ctr.y, -r.ctr.z));
  const mide = (R, k, d, tx, ty) => cap.ndc(matriz(R, k, d, tx, ty), vmCam, r.box, true);
  const vistas = {}, todos = {};
  for (const nombre of VISTAS) {
    const par = BASE[nombre];
    if (!par) throw new Error(`vista desconocida ${nombre}`);
    let mejor = null; const intentos = [];
    todos[nombre] = intentos;
    for (const rho of [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.15, 1.3, 1.45, 1.6]) {
      const R = giro(par[0], par[1], rho);
      if (!R) continue;
      const [Ex, Ey, Ez] = ext(R);
      if (!(Ey > 0) || !(Ex > 0)) continue;
      const fillMax = (0.93 * Ey * asp) / Ex;
      const f = Math.min(fill, fillMax);
      const ratio = (f * tan * Ez) / Ey;
      intentos.push({ rho, Ex: +Ex.toFixed(3), Ey: +Ey.toFixed(3), Ez: +Ez.toFixed(3), fillMax: +fillMax.toFixed(2), ratio: +ratio.toFixed(2), f: +f.toFixed(2) });
      if (f < 0.3) continue; // no llega al 30% del alto sin desbordar el ancho
      if (ratio > 3) continue; // perspectiva extrema: la pieza de atrás saldría diminuta
      let d = Math.max(r.dReal, vmCam.near * 6, ratio * 0.5);
      let k = (f * 2 * d * tan) / Ey, tx = 0, ty = 0, caja = null;
      for (let it = 0; it < 26; it++) {
        caja = mide(R, k, d, tx, ty);
        if (!Number.isFinite(caja.h) || caja.h <= 0) { caja = null; break; }
        if (caja.dmin <= vmCam.near * 1.2) { d *= 1.6; continue; }
        k = Math.max(0.02, Math.min(400, k * (f / caja.h)));
        tx -= caja.cx * d * tan * asp; ty -= caja.cy * d * tan;
        if (it > 5 && Math.abs(caja.h - f) < 0.004 && Math.abs(caja.cx) < 0.004 && Math.abs(caja.cy) < 0.004) break;
      }
      if (!caja || !Number.isFinite(caja.h)) continue;
      const v = { rho, k, d, tx, ty, h: caja.h, w: caja.w, cx: caja.cx, cy: caja.cy, dmin: caja.dmin, f, ext: [Ex, Ey, Ez] };
      v.valido = v.h >= 0.6 && v.w <= 0.95 && v.dmin > vmCam.near * 1.15 && Math.abs(v.cx) < 0.03 && Math.abs(v.cy) < 0.03;
      const punt = (v.valido ? 0 : 100) + (v.valido ? 0 : Math.abs(v.h - 0.6) * 2) + ratio + v.rho * 0.02 + Math.abs(v.cx) + Math.abs(v.cy);
      if (!mejor || punt < mejor.punt) mejor = { ...v, punt, R };
    }
    if (!mejor) throw new Error(`encuadre imposible en ${nombre}: ${JSON.stringify(intentos).slice(0, 500)}`);
    const R = mejor.R;
    vistas[nombre] = {
      mat: matriz(R, mejor.k, mejor.d, mejor.tx, mejor.ty).toArray(),
      rho: +mejor.rho.toFixed(2), k: +mejor.k.toFixed(3), d: +mejor.d.toFixed(3), tx: mejor.tx, ty: mejor.ty, f: mejor.f,
      Rmat: R.toArray(), ext: mejor.ext,
      alto: +mejor.h.toFixed(3), ancho: +mejor.w.toFixed(3), valido: !!mejor.valido, depthMin: +mejor.dmin.toFixed(4),
    };
  }
  cap.vistas = vistas;
  /** Rearma una vista con otro relleno (f) sin cambiar el giro: para cumplir el criterio de ocupación 50-85 %. */
  cap.refito = (nombre, fNueva) => {
    const v = cap.vistas[nombre];
    if (!v || !v.ext) return null;
    const [Ex, Ey, Ez] = v.ext;
    const R = new M().fromArray(v.Rmat);
    let d = Math.max(v.d, Math.max(r.dReal, vmCam.near * 6, (fNueva * tan * Ez) / Ey * 0.5));
    let k = (fNueva * 2 * d * tan) / Ey, tx = v.tx ?? 0, ty = v.ty ?? 0, caja = null;
    for (let it = 0; it < 30; it++) {
      caja = mide(R, k, d, tx, ty);
      if (!Number.isFinite(caja.h) || caja.h <= 0) return null;
      if (caja.dmin <= vmCam.near * 1.2) { d *= 1.6; continue; }
      k = Math.max(0.02, Math.min(400, k * (fNueva / caja.h)));
      tx -= caja.cx * d * tan * asp; ty -= caja.cy * d * tan;
      if (it > 5 && Math.abs(caja.h - fNueva) < 0.004 && Math.abs(caja.cx) < 0.004 && Math.abs(caja.cy) < 0.004) break;
    }
    if (!caja || !Number.isFinite(caja.h)) return null;
    v.mat = matriz(R, k, d, tx, ty).toArray();
    v.k = +k.toFixed(3); v.d = +d.toFixed(3); v.tx = tx; v.ty = ty; v.f = fNueva;
    v.alto = +caja.h.toFixed(3); v.ancho = +caja.w.toFixed(3);
    return { alto: v.alto, ancho: v.ancho, f: fNueva };
  };
  cap.pose = (nombre) => {
    const v = cap.vistas[nombre];
    r.clon.matrix.fromArray(v.mat);
    r.clon.matrixWorldNeedsUpdate = true;
    return cap.ndc(r.clon.matrix, vmCam, r.box, true);
  };
  return vistas;
}, { fill: FILL, VISTAS });

/** Métricas del viewmodel tal como se ve en juego (cámara y pose reales, sin clon). */
const MEDIRJUEGO = () => p.evaluate(({ gw, gh }) => {
  const g = window.__game, cap = window.__cap, m = g.gun.model, vm = cap.vmCam;
  cap.cam.updateMatrixWorld(true); // el padre de vmCam: si está obsoleto, todas las proyecciones salen detrás
  vm.updateMatrixWorld(true);
  vm.matrixWorldInverse.copy(vm.matrixWorld).invert();
  vm.updateProjectionMatrix();
  const { V } = cap;
  m.group.updateMatrixWorld(true);
  const scr = (mundo) => {
    const dz = -(mundo.clone().applyMatrix4(vm.matrixWorldInverse).z);
    const q = mundo.clone().project(vm);
    return { x: 0.5 + q.x / 2, y: 0.5 - q.y / 2, detras: dz <= vm.near * 0.5, z: dz };
  };
  /** Punto del espacio del grupo del arma → mundo. */
  const wm = (v) => v.clone().applyMatrix4(m.group.matrixWorld);
  const b = { x0: 1, x1: 0, y0: 1, y1: 0 };
  let algunoDetras = false;
  m.group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const pos = o.geometry?.attributes?.position; if (!pos) return;
    const v = new V();
    for (let i = 0; i < pos.count; i += 7) {
      v.fromBufferAttribute(pos, i);
      const s = scr(v.clone().applyMatrix4(o.matrixWorld));
      if (s.detras) { algunoDetras = true; continue; }
      b.x0 = Math.min(b.x0, s.x); b.x1 = Math.max(b.x1, s.x); b.y0 = Math.min(b.y0, s.y); b.y1 = Math.max(b.y1, s.y);
    }
  });
  const grip = scr(wm(new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z)));
  const boca = scr(wm(new V(m.muzzle.x, m.muzzle.y, m.muzzle.z)));
  const alza = scr(wm(new V(m.sightX ?? m.handles.grip.x + 0.06, m.sightY ?? m.handles.grip.y, 0)));
  const escala = g.gun.vmScale ?? null;
  const fueraDeEncuadre = [];
  for (const pt of m.parts ?? []) {
    const box = cap.boxEn(pt.object, m.group);
    if (!box) continue;
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, detras = false;
    for (let i = 0; i < 8; i++) {
      const v = new V(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
      const s = scr(wm(v));
      if (s.detras) { detras = true; continue; }
      x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
    }
    const fuera = detras ? "tras la cámara" : (x1 < 0 || x0 > 1 || y1 < 0 || y0 > 1) ? "fuera del fotograma" : null;
    if (fuera) fueraDeEncuadre.push(`${pt.role}:${pt.from?.id ?? "?"} (${fuera})`);
  }
  return {
    rectBucle: { x0: +b.x0.toFixed(3), y0: +b.y0.toFixed(3), x1: +b.x1.toFixed(3), y1: +b.y1.toFixed(3) },
    altoPantallaPct: +((b.y1 - b.y0) * 100).toFixed(1), anchoPantallaPct: +((b.x1 - b.x0) * 100).toFixed(1),
    canionPctAncho: +Math.abs(boca.x - grip.x).toFixed(3),
    miraDesvioPx: [+((alza.x - 0.5) * gw).toFixed(0), +((alza.y - 0.5) * gh).toFixed(0)],
    bocaEnPantalla: [+boca.x.toFixed(3), +boca.y.toFixed(3)], GripEnPantalla: [+grip.x.toFixed(3), +grip.y.toFixed(3)],
    hayGeometriaTrasCamara: algunoDetras, vmFitEscala: escala, fueraDeEncuadre,
    fov: +vm.fov.toFixed(1),
    // Diagnóstico de cámaras: si las proyecciones salen fuera, aquí se ve por qué.
    diag: {
      posCamMundo: cap.cam.position.toArray().map((n) => +n.toFixed(3)),
      posVm: vm.position.toArray().map((n) => +n.toFixed(3)),
      posArmaMundo: m.group.getWorldPosition(new V()).toArray().map((n) => +n.toFixed(3)),
      escalaArma: m.getWorldScale ? m.getWorldScale(new V()).toArray().map((n) => +n.toFixed(3)) : null,
      escalaGrupo: m.group.getWorldScale ? m.group.getWorldScale(new V()).toArray().map((n) => +n.toFixed(3)) : null,
      cerca: +vm.near.toFixed(4), lejos: +vm.far.toFixed(1),
      zCamGrip: +scr(wm(new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z))).z.toFixed(3),
      zCamCentro: +scr(wm(new V(0, 0, 0))).z.toFixed(3),
      hijoDeCamara: vm.parent === cap.cam,
      padresArma: (() => { const s = []; let o = m.group; while (o && s.length < 6) { s.push((o.name || o.type) + (o.parent === cap.cam ? "<cam" : "")); o = o.parent; } return s; })(),
    },
  };
}, { gw: GW, gh: GH });

// ---------------------------------------------------------------- barrido de armas
/** Objetivos: por tipo (una semilla al azar de cada tipo) o por arco declarado en el código. */
const ARCOS = argv.includes("--arcos");
let objetivos = [];
if (ARCOS) {
  const lista = await arcosDeFuentes();
  console.log("arcos leídos del código:", lista.length, lista.map((a) => a.id).join(","));
  const solo = arg("familias", "");
  const FILTRO = solo ? solo.split(",") : null;
  for (const a of lista) {
    if (FILTRO && !FILTRO.includes(a.family) && !FILTRO.includes(a.id)) continue;
    for (const rar of RARIDADES) objetivos.push({ clave: `${a.id}_${rar}`, familia: a.family, tipo: a.family, arco: a, rar });
  }
} else {
  for (const tipo of TIPOS) {
    const sd = semillas[tipo];
    if (!sd) { resumen.errores.push(`${tipo}: sin semilla válida en el escaneo`); continue; }
    for (const rar of RARIDADES) objetivos.push({ clave: `${tipo}_${rar}`, familia: tipo, tipo, semilla: sd.semilla, rar });
  }
}
objetivos = objetivos.filter((o) => {
  if (resumen.armas[o.clave]) { console.log("ya medido, se omite:", o.clave); return false; }
  return true;
});
await p.setViewportSize({ width: CW, height: CH });
for (const obj of objetivos) {
  {
    const clave = obj.clave, rar = obj.rar;
    const t0 = Date.now();
    try {
      const spec = await p.evaluate(({ o, semilla, parecido, rar }) => {
        const g = window.__game;
        if (o.arco) {
          const era = o.arco.eras[0];
          return o.arco.largo ? g.gen.generateLongAt(semilla, o.arco.id, era, parecido, rar)
            : g.gen.generatePistolAt(semilla, o.arco.id, era, parecido, rar);
        }
        return g.gen.generate(Number(semilla), o.tipo, rar);
      }, { o: { arco: obj.arco, tipo: obj.tipo }, semilla: obj.semilla ?? SEMILLA_ARCO, parecido: PARECIDO, rar });
      await EQUIPAR(spec);
      const geo = await ARMAR();
      await p.evaluate(() => { const cap = window.__cap; if (cap.studio && cap.baseInt) for (const [k, l] of Object.entries(cap.studio)) l.intensity = cap.baseInt[k]; });
      const vistas = await ENCUADRAR();
      const capturas = [];
      await p.evaluate(() => { window.__cap.luzEstudio?.(true); });
      const ocupaLin = (rc) => +Math.max(rc.x1 - rc.x0, rc.y1 - rc.y0).toFixed(3);
      for (const nombre of VISTAS) {
        let caja = await p.evaluate((n) => { const cap = window.__cap; const c = cap.pose(n); cap.ocultarMundo(); return { rect: cap.rect(c), h: +c.h.toFixed(3), w: +c.w.toFixed(3), dmin: +c.dmin.toFixed(3) }; }, nombre);
        const ajustes = [];
        for (let it = 0; it < 3; it++) {
          const oc = ocupaLin(caja.rect);
          if (oc >= 0.5 && oc <= 0.85) break;
          const r = await p.evaluate(({ n, f }) => window.__cap.refito(n, f) ?? null, { n: nombre, f: oc > 0.85 ? 0.8 : 0.7 });
          if (!r) break;
          const caja2 = await p.evaluate((n) => { const cap = window.__cap; const c = cap.pose(n); return { rect: cap.rect(c), h: +c.h.toFixed(3), w: +c.w.toFixed(3), dmin: +c.dmin.toFixed(3) }; }, nombre);
          ajustes.push({ antes: oc, f: r.alto, despues: ocupaLin(caja2.rect) });
          const moved = Math.abs(ocupaLin(caja2.rect) - oc) > 0.015;
          caja = caja2;
          if (!moved) break;
        }
        let med = {}, criterios = null;
        for (let intento = 0; intento < 4; intento++) {
          med = DRY ? {} : await p.evaluate(({ rr }) => window.__cap.disparo(rr, true), { rr: caja.rect });
          const oc = ocupaLin(caja.rect);
          const okB = med.brilloArma != null && med.brilloArma >= 60 && med.brilloArma <= 170;
          const okD = med.desvioArma != null && med.desvioArma > 15;
          const okE = oc >= 0.5 && oc <= 0.85;
          criterios = { brilloArma: med.brilloArma ?? null, brilloOk: okB, desvioArma: med.desvioArma ?? null, sdOk: okD, ocupaLin: oc, ocupaOk: okE, intentos: intento + 1, luz: null };
          if (DRY || (okB && okD && okE)) break;
          const demasiadoLuz = (med.brilloArma ?? 999) > 170;
          await p.evaluate(({ bajar }) => {
            const cap = window.__cap; if (!cap.studio) return;
            const f = bajar ? 0.72 : 1.32;
            for (const k of ["key", "rim", "top"]) cap.studio[k].intensity = Math.min(14, Math.max(0.15, cap.studio[k].intensity * f));
            if (!bajar) cap.studio.hemi.intensity = Math.max(0.3, cap.studio.hemi.intensity * 0.85);
          }, { bajar: demasiadoLuz });
          criterios.luz = await p.evaluate(() => Object.fromEntries(Object.entries(window.__cap.studio ?? {}).map(([k, l]) => [k, +l.intensity.toFixed(2)])));
        }
        const fich = path.join(OUT, `${clave}_${nombre}.png`);
        if (!DRY) { await p.screenshot({ path: fich, timeout: 240000 }); }
        capturas.push({ vista: nombre, fichero: fich, existe: !DRY, tam: [CW, CH], rect: caja.rect, alto: caja.h, ancho: caja.w, ajustes, pixel: med, criterios });
      }
      // --- métricas en juego y captura del viewmodel a 1920×1080 con HUD visible ---
      // Los asientos de animación se hacen SIN dibujar (debug.noDraw): las métricas salen de las matrices,
      // no de los píxeles, y dibujar el mundo en GL por software cuesta segundos por fotograma.
      await p.setViewportSize({ width: 960, height: 540 });
      await p.evaluate(() => {
        const cap = window.__cap;
        cap.luzEstudio?.(false); cap.rig.rig.visible = false; cap.mostrarMundo(); cap.g.debug.noGun = false; cap.hud(true);
        cap.g.debug.noDraw = true;
        for (let i = 0; i < 20; i++) cap.g.step(1 / 60);
        cap.g.debug.noDraw = false;
        for (let i = 0; i < 2; i++) cap.g.step(1 / 60);
        return null;
      });
      const pantalla = await MEDIRJUEGO();
      // Segunda pasada: pose de puntería (ADQ) — la mira debe caer cerca del centro si el arma apunta a la retícula.
      await p.evaluate(() => {
        const cap = window.__cap;
        cap.g.debug.aim = true;
        cap.g.debug.noDraw = true;
        for (let i = 0; i < 90; i++) cap.g.step(1 / 60); // asentado del fundido de apuntar
        cap.g.debug.noDraw = false;
        for (let i = 0; i < 2; i++) cap.g.step(1 / 60);
        return null;
      });
      const enApunte = await MEDIRJUEGO();
      await p.evaluate(() => {
        const cap = window.__cap;
        cap.g.debug.aim = false;
        cap.g.debug.noDraw = true;
        for (let i = 0; i < 90; i++) cap.g.step(1 / 60);
        cap.g.debug.noDraw = false;
        return null;
      });
      await p.setViewportSize({ width: GW, height: GH });
      // Captura de juego según tools/capture/detalle.mjs: N fotogramas, volcar .dom.json ANTES del PNG y
      // no escribir el PNG si el plano está sucio (capas DOM pintadas, state!=play, lienzo negro o rect nulo).
      let dom = null, medJuego = {}, limpio = false;
      const rectJ = pantalla.rectBucle && pantalla.rectBucle.x1 > pantalla.rectBucle.x0 && pantalla.rectBucle.y1 > pantalla.rectBucle.y0 ? pantalla.rectBucle : null;
      for (let intento = 0; intento < 3 && !limpio; intento++) {
        await p.evaluate(() => { for (let i = 0; i < 8; i++) window.__cap.g.step(1 / 60); });
        dom = await p.evaluate(() => window.__cap.estadoDom());
        medJuego = DRY ? {} : await p.evaluate(({ rr }) => window.__cap.disparo(rr, false), { rr: rectJ });
        limpio = !DRY && dom.state === "play" && !dom.startOpen && dom.pintadas.length === 0 && dom.bodyHijosPintados.length === 0 &&
          dom.canvas.attr[0] > 0 && dom.canvas.attr[1] > 0 && (medJuego.mediaFrame ?? 0) > 25 && !!rectJ;
        if (!limpio && !DRY) await p.evaluate(() => { const cap = window.__cap; try { cap.g.start.close(); } catch { /* */ } cap.g.state = "play"; cap.hud(true); for (let i = 0; i < 10; i++) cap.g.step(1 / 60); });
      }
      const fichJuego = path.join(OUT, `${clave}_juego.png`);
      if (!DRY) {
        await writeFile(fichJuego.replace(/\.png$/, ".dom.json"), JSON.stringify({ dom, pixel: medJuego, limpio, rectArma: rectJ }, null, 1));
        if (limpio) await p.screenshot({ path: fichJuego, timeout: 300000 });
      }
      capturas.push({ vista: "juego", fichero: fichJuego, existe: !DRY && limpio, tam: [GW, GH], rect: rectJ, pixel: medJuego,
        criterios: { mediaFrame: medJuego.mediaFrame ?? null, brilloOk: (medJuego.mediaFrame ?? 0) > 25, rectNoNulo: !!rectJ, domLimpio: limpio, startOpen: dom?.startOpen ?? null, pintadas: dom?.pintadas ?? [] } });
      await p.evaluate(() => {
        const cap = window.__cap;
        cap.hud(false); cap.g.debug.noGun = true; cap.rig.rig.visible = true; cap.ocultarMundo();
        return null;
      });
      await p.setViewportSize({ width: CW, height: CH });
      const banderas = [];
      if (pantalla.altoPantallaPct < 22) banderas.push("arma pequeña en pantalla");
      if (pantalla.altoPantallaPct > 110) banderas.push("arma enorme en pantalla");
      if (Math.abs(enApunte.miraDesvioPx[0]) > 60 || Math.abs(enApunte.miraDesvioPx[1]) > 45) banderas.push("mira desalineada al apuntar");
      if (geo.solapes.some((s) => !s.unionDeclarada)) banderas.push("solapes sin declarar");
      if (geo.solapes.some((s) => s.grave)) banderas.push("solapes graves");
      if (Object.values(geo.manos).some((x) => x && (x.dentroDePieza ?? []).length)) banderas.push("mano dentro de pieza");
      if (geo.anclas.grip && geo.anclas.grip.distancia > 0.04) banderas.push("empuñadura sin contacto");
      if (pantalla.fueraDeEncuadre.length) banderas.push("piezas fuera del encuadre");
      if (pantalla.hayGeometriaTrasCamara) banderas.push("geometría tras la cámara");
      if (capturas.some((c) => c.vista !== "juego" && c.criterios && !c.criterios.brilloOk)) banderas.push("closeup: brillo fuera de 60-170");
      if (capturas.some((c) => c.vista !== "juego" && c.criterios && !c.criterios.sdOk)) banderas.push("closeup: desviación típica <=15");
      if (capturas.some((c) => c.vista !== "juego" && c.criterios && !c.criterios.ocupaOk)) banderas.push("closeup: ocupación fuera de 50-85%");
      if (capturas.some((c) => c.vista === "juego" && !c.existe)) banderas.push("juego: plano sucio, sin PNG");
      resumen.armas[clave] = {
        clave,
        tipo: obj.familia, arco: obj.arco?.id ?? null, era: obj.arco?.eras[0] ?? null, parecido: obj.arco ? PARECIDO : null,
        rareza: rar, semilla: obj.semilla ?? SEMILLA_ARCO, nombre: spec.name, from: String(spec.parts?.[0]?.from?.id ?? spec.parts?.[0]?.from ?? ""),
        accesorios: (spec.parts ?? []).filter((x) => ["scope", "muzzle", "accessory", "device"].includes(x.role)).map((x) => `${x.role}:${x.from}`),
        geometrico: geo, pantallajuego: pantalla, enApunte, vistasEncuadre: vistas, capturas, banderas,
      };
      await writeFile(JSON_SALIDA, JSON.stringify(resumen, null, 1));
      console.log(`${clave} ok: ${spec.name} ${((Date.now() - t0) / 1000).toFixed(0)}s altoJ=${pantalla.altoPantallaPct}% anchoJ=${pantalla.anchoPantallaPct}% solapes=${geo.solapes.length}(${geo.solapes.filter((s) => s.grave).length}graves) miraHip=${JSON.stringify(pantalla.miraDesvioPx)} miraAdq=${JSON.stringify(enApunte.miraDesvioPx)} banderas=${JSON.stringify(banderas)}`);
    } catch (e) {
      resumen.errores.push(`${clave}: ${String(e.message).slice(0, 400)}`);
      await writeFile(JSON_SALIDA, JSON.stringify(resumen, null, 1));
      console.log(`${clave} ERROR ${String(e.stack ?? e.message).replace(/\s+/g, " ").slice(0, 500)}`);
      try { await p.evaluate(() => { const cap = window.__cap; cap.hud(false); cap.g.debug.noGun = false; cap.rig?.rig?.removeFromParent(); cap.rig = null; cap.mostrarMundo(); }); } catch { /* */ }
      await p.setViewportSize({ width: CW, height: CH });
    }
  }
}
resumen.avisos = errs.slice(0, 12);
await writeFile(JSON_SALIDA, JSON.stringify(resumen, null, 1));
await b.close();
console.log("hecho:", Object.keys(resumen.armas).length, "armas;", resumen.errores.length, "errores");
