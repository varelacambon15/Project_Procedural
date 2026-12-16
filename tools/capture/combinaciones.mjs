// Galería de COMBINACIONES GENERADAS de REVÓLVERES (type "revolver"): escaneo empírico de bases, render
// lateral fijo y QA por píxeles. Adaptado del arnés docs/tools/capture/armas.mjs (clon del arma colgado de la
// cámara del viewmodel, encuadre por proyección de la caja, luz de estudio y fondo neutro). No toca src/ del
// juego y nunca mira imágenes: todo el QA es por sondas de píxeles del lienzo y se registra en JSON.
// Sin arpón: el filtro de tipo es "revolver" y no se aplica a ningún otro tipo.
//
// Requisitos: vite sirviendo el worktree en --url y Playwright de la caché de npx.
// Uso:
//   node tools/capture/combinaciones.mjs --modo escanear [--url http://127.0.0.1:5242/] [--out docs/capturas/combinaciones-revolver-16-12]
//   node tools/capture/combinaciones.mjs --modo render   [--url ...] [--out ...] [--tam 1280x800] [--fill 0.68]
//   node tools/capture/combinaciones.mjs --modo todo
// Opciones: --porBase 6 --rarezas comun,rara,comun,rara,epica,legendaria --maxSemillas 6000 --maxSeg 900
//           --vistas lateral-izq (vista lateral pura fija para TODAS las combinaciones)
// Salida (en --out): scan.json (incremental), render.json (incremental), png/<base>__<seed>.png,
//                    entrega/revolver.json + entrega/revolver/V001.png...
import { createRequire } from "node:module";
import { mkdir, writeFile, readFile, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };

const URLA = arg("url", "http://127.0.0.1:5242/");
const OUT = path.resolve(arg("out", "docs/capturas/combinaciones-revolver-16-12"));
const MODO = arg("modo", "todo");
const FILL = Number(arg("fill", "0.68"));
const [CW, CH] = arg("tam", "1280x800").split("x").map(Number);
const POR_BASE = Number(arg("porBase", "6"));
const RAR_CICLO = arg("rarezas", "comun,rara,comun,rara,epica,legendaria").split(",");
const MAX_SEMILLAS = Number(arg("maxSemillas", "6000"));
const MAX_SEG = Number(arg("maxSeg", "900")) * 1000;
const VISTAS = arg("vistas", "lateral-izq").split(",");
const LOTE = Number(arg("lote", "20"));
const SCAN_FILE = path.join(OUT, "scan.json");
const RENDER_FILE = path.join(OUT, "render.json");
const PNG_DIR = path.join(OUT, "png");
const ENTREGA = path.join(OUT, "entrega");

await mkdir(OUT, { recursive: true });
await mkdir(PNG_DIR, { recursive: true });
await mkdir(ENTREGA, { recursive: true });

const T_INICIO = Date.now();
const chromeArgs = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];

// Bases válidas para esta entrega: revólveres reales del pozo (bases x-*), sin las procedurales pp- / pl-.
// El layout no se filtra: se detecta empíricamente junto a la base y solo se registra.
const baseValida = (w) => w && w.type === "revolver" && w.parts?.[0]?.from && !/^(pp-|pl-)/.test(w.parts[0].from);

const recortaSpec = (w) => ({
  seed: w.seed, type: w.type, layout: w.layout, nombre: w.name, rareza: w.rarity?.id ?? null, era: w.era ?? null,
  arquetipo: w.archetype ?? null, nivel: w.level ?? null, modLevel: w.modLevel ?? null,
  mira: w.optic ?? null, boca: w.muzzle ?? null, acabado: w.paint?.id ?? null,
  partes: (w.parts ?? []).map((p) => ({ rol: p.role, from: p.from })),
  cambios: Array.isArray(w.lineage?.changes) ? [...w.lineage.changes] : [],
  piezasCambiadas: (w.lineage?.swaps ?? []).map((p) => ({ rol: p.role, from: p.from })),
});

// ============================================================ FASE 1: ESCANEO
async function escanear() {
  let estado = { inicio: T_INICIO, siguienteSemilla: 1, bases: {}, ultimaBaseNueva: 1, escaneadas: 0 };
  if (existsSync(SCAN_FILE)) {
    try { const v = JSON.parse(await readFile(SCAN_FILE, "utf8")); if (v && v.bases) estado = { ...estado, ...v }; } catch { /* se rehace */ }
  }
  const b = await chromium.launch({ args: chromeArgs });
  const p = await b.newPage({ viewport: { width: 800, height: 600 } });
  p.on("pageerror", (e) => console.log("pageerror:", String(e.message).slice(0, 200)));
  await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
  await p.waitForTimeout(1000);
  console.log(`escaneo: arranca en semilla ${estado.siguienteSemilla}; bases ya vistas ${Object.keys(estado.bases).length}`);
  while (estado.siguienteSemilla <= MAX_SEMILLAS) {
    const desde = estado.siguienteSemilla, hasta = Math.min(MAX_SEMILLAS, desde + LOTE - 1);
    const necesita = {};
    // índice de rareza = posición que ocupará el siguiente combo de esa base (no los cupos restantes)
    for (const [id, info] of Object.entries(estado.bases)) necesita[id] = info.combos.length;
    const r = await p.evaluate(({ desde, hasta, necesita, rarCiclo, porBase }) => {
      const g = window.__game;
      const falta = { ...necesita };
      const hits = [], nuevas = {}, errs = 0;
      for (let s = desde; s <= hasta; s++) {
        let w;
        try { w = g.gen.generate(s, "revolver"); } catch { errs++; continue; }
        if (!w || w.type !== "revolver") continue;
        const layout = w.layout;
        const baseId = w.parts?.[0]?.from;
        if (!baseId || /^(pp-|pl-)/.test(baseId)) continue;
        if (!(baseId in falta)) {
          // base nueva detectada empíricamente (aún sin cupo asignado)
          nuevas[baseId] = { id: baseId, label: g.gen.byId.get(baseId)?.label ?? baseId, layout };
        }
        if (falta[baseId] === undefined) falta[baseId] = 0;
        if (falta[baseId] >= porBase) continue;
        if (falta[baseId] >= rarCiclo.length) continue;
        const rar = rarCiclo[falta[baseId]];
        let wf;
        try { wf = g.gen.generate(s, "revolver", rar); } catch { continue; }
        if (!wf || wf.type !== "revolver" || wf.layout !== layout || wf.parts?.[0]?.from !== baseId) continue;
        const label = g.gen.byId.get(baseId)?.label ?? baseId;
        hits.push({ baseId, layout, label, rarezaPedida: rar, spec: {
          seed: wf.seed, type: wf.type, layout: wf.layout, nombre: wf.name, rareza: wf.rarity?.id ?? null, era: wf.era ?? null,
          arquetipo: wf.archetype ?? null, nivel: wf.level ?? null, modLevel: wf.modLevel ?? null,
          mira: wf.optic ?? null, boca: wf.muzzle ?? null, acabado: wf.paint?.id ?? null,
          partes: (wf.parts ?? []).map((x) => ({ rol: x.role, from: x.from })),
          cambios: Array.isArray(wf.lineage?.changes) ? [...wf.lineage.changes] : [],
          piezasCambiadas: (wf.lineage?.swaps ?? []).map((x) => ({ rol: x.role, from: x.from })),
        } });
        falta[baseId]++;
      }
      return { hits, nuevas, falta, errs };
    }, { desde, hasta, necesita, rarCiclo: RAR_CICLO, porBase: POR_BASE });
    for (const [id, info] of Object.entries(r.nuevas)) {
      if (!estado.bases[id]) { estado.bases[id] = { ...info, descubiertaEn: desde, combos: [] }; estado.ultimaBaseNueva = desde; console.log(`base nueva: ${id} (${info.label}, ${info.layout}) en semilla ~${desde}`); }
    }
    for (const h of r.hits) {
      const info = estado.bases[h.baseId] ??= { id: h.baseId, label: h.label, layout: h.layout, combos: [] };
      if (info.combos.length < POR_BASE && !info.combos.some((c) => c.seed === h.spec.seed)) info.combos.push({ ...h.spec, rarezaPedida: h.rarezaPedida });
    }
    estado.siguienteSemilla = hasta + 1;
    estado.escaneadas = estado.siguienteSemilla - 1;
    const total = Object.values(estado.bases).reduce((s, x) => s + x.combos.length, 0);
    const completas = Object.values(estado.bases).filter((x) => x.combos.length >= POR_BASE).length;
    await writeFile(SCAN_FILE, JSON.stringify(estado, null, 1));
    if (desde % (LOTE * 5) === 1 || r.hits.length) console.log(`semilla ${hasta}: bases=${Object.keys(estado.bases).length} completas=${completas} combos=${total} (${((Date.now() - T_INICIO) / 1000).toFixed(0)}s)`);
    const todasCompletas = Object.values(estado.bases).length > 0 && Object.values(estado.bases).every((x) => x.combos.length >= POR_BASE);
    const colaSinNuevas = hasta - estado.ultimaBaseNueva;
    if (todasCompletas && colaSinNuevas >= Number(arg("cola", "800"))) { console.log(`escaneo: todas las bases vistas están completas y ${colaSinNuevas} semillas sin bases nuevas; paro en ${hasta}`); break; }
    if (Date.now() - T_INICIO > MAX_SEG) { console.log(`escaneo: tope de tiempo (${MAX_SEG / 1000}s) en semilla ${hasta}`); break; }
  }
  await b.close();
  const res = { siguienteSemilla: estado.siguienteSemilla, bases: Object.keys(estado.bases).length, combos: Object.values(estado.bases).reduce((s, x) => s + x.combos.length, 0), seg: +((Date.now() - T_INICIO) / 1000).toFixed(1) };
  console.log("escaneo fin:", JSON.stringify(res));
  return estado;
}

// ============================================================ FASE 2: RENDER
async function render() {
  const estado = JSON.parse(await readFile(SCAN_FILE, "utf8"));
  let hechos = {};
  if (existsSync(RENDER_FILE)) { try { hechos = JSON.parse(await readFile(RENDER_FILE, "utf8")); } catch { hechos = {}; } }
  const b = await chromium.launch({ args: chromeArgs });
  const p = await b.newPage({ viewport: { width: CW, height: CH } });
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
  p.on("console", (m) => { if (m.type() === "error") errs.push("consola: " + m.text().slice(0, 160)); });
  await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
  await p.waitForTimeout(2000);

  // --- init de cámara/estudio (mismo arnés que armas.mjs) ---
  const camara = await p.evaluate(async ({ CW, CH }) => {
    const g = window.__game;
    try { g.setSetting("quality", "medium"); } catch { /* */ }
    try { g.state = "play"; } catch { /* */ }
    g.newGame?.();
    try { g.start.close(); } catch { /* */ }
    g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = false;
    const st = document.createElement("style"); st.id = "cap-hud";
    st.textContent = "body > *:not(#game){visibility:hidden !important} #game,#game canvas{visibility:visible !important}";
    document.head.appendChild(st);
    if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
    const cam = g.gun.camera;
    const vmCam = cam.children.find((o) => o.isPerspectiveCamera);
    if (!cam || !vmCam) throw new Error("no se localizan las cámaras del juego");
    const V = cam.position.constructor, M = cam.matrixWorld.constructor;
    const cap = { g, cam, vmCam, V, M, rig: null, oculto: [], bgOld: g.scene.background, vistas: null };
    window.__cap = cap;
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
      const cs = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]].map(([x, y]) => { const i = (y * W + x) * 4; return [px[i], px[i + 1], px[i + 2]]; });
      const bg = [0, 1, 2].map((k) => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
      const dBg = (i) => Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]);
      let qDentro = 0, nDentro = 0, qFuera = 0, nFuera = 0, armaDentro = 0;
      let sSum = 0, sSum2 = 0, sN = 0, fSum = 0, fSum2 = 0, fN = 0;
      let negros = 0, blancos = 0;
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4;
        const quemado = px[i] >= 250 && px[i + 1] >= 250 && px[i + 2] >= 250;
        const negro = px[i] <= 6 && px[i + 1] <= 6 && px[i + 2] <= 6;
        const L = lum(i);
        fSum += L; fSum2 += L * L; fN++;
        if (x >= r0 && x < r1 && y >= t0 && y < t1) {
          nDentro++; if (quemado) qDentro++; if (negro) negros++; if (L >= 250) blancos++;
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
        negrosEnSujeto: nDentro ? +(negros / nDentro).toFixed(4) : null,
        blancosEnSujeto: nDentro ? +(blancos / nDentro).toFixed(4) : null,
        pixelesArma: sN, triangulos: g.renderer.info.render.triangles, exposicion: g.renderer.toneMappingExposure,
      };
    };
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    const cv = g.renderer.domElement;
    return { canvas: [cv.width, cv.height], css: [cv.clientWidth, cv.clientHeight], pedido: [CW, CH], fovViewmodel: +vmCam.fov.toFixed(2), exposicion: g.renderer.toneMappingExposure };
  }, { CW, CH });
  console.log("camara:", JSON.stringify(camara));

  const EQUIPAR = (spec) => p.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    if (!g.gun.model) throw new Error("el modelo del arma no llegó a montar");
    g.debug.noDraw = true;
    for (let i = 0; i < 150; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  }, spec);

  const ARMAR = () => p.evaluate(() => {
    const g = window.__game, cap = window.__cap, m = g.gun.model;
    if (!m) throw new Error("el arma no ha montado modelo");
    const { V, M, vmCam } = cap;
    vmCam.updateMatrixWorld(true);
    const caja = cap.boxEn(m.group);
    if (!caja) throw new Error("caja del arma vacía");
    const ctr = caja.min.clone().add(caja.max).multiplyScalar(0.5);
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
    g.debug.noGun = true;
    const dReal = Math.max(vmCam.near * 3, -vmCam.worldToLocal(ctr.clone().applyMatrix4(m.group.matrixWorld)).z);
    cap.rig = { rig, clon, box: caja, ctr, B, dReal };
    return { ok: true, tam: [caja.max.x - caja.min.x, caja.max.y - caja.min.y, caja.max.z - caja.min.z].map((v) => +v.toFixed(3)) };
  });

  const ENCUADRAR = () => p.evaluate(({ fill, VISTAS }) => {
    const cap = window.__cap, { M, V, vmCam } = cap, r = cap.rig;
    const tan = Math.tan((vmCam.fov * Math.PI) / 360), asp = vmCam.aspect;
    const hv = r.box.max.clone().sub(r.box.min).multiplyScalar(0.5);
    const BT = r.B.clone().transpose();
    const BASE = { "lateral-izq": [[-1, 0, 0], [0, 1, 0]], "lateral-dcho": [[1, 0, 0], [0, 1, 0]] };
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
    const vistas = {};
    for (const nombre of VISTAS) {
      const par = BASE[nombre];
      if (!par) throw new Error(`vista desconocida ${nombre}`);
      let mejor = null; const intentos = [];
      for (const rho of [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.15, 1.3, 1.45, 1.6]) {
        const R = giro(par[0], par[1], rho);
        if (!R) continue;
        const [Ex, Ey, Ez] = ext(R);
        if (!(Ey > 0) || !(Ex > 0)) continue;
        const fillMax = (0.93 * Ey * asp) / Ex;
        const f = Math.min(fill, fillMax);
        const ratio = (f * tan * Ez) / Ey;
        intentos.push({ rho, f: +f.toFixed(2), ratio: +ratio.toFixed(2) });
        if (f < 0.25) continue;
        if (ratio > 3) continue;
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
        if (!caja || !caja.h) continue;
        if (!Number.isFinite(caja.h)) continue;
        const v = { rho, k, d, tx, ty, h: caja.h, w: caja.w, cx: caja.cx, cy: caja.cy, dmin: caja.dmin, f, ext: [Ex, Ey, Ez] };
        v.valido = v.h >= 0.55 && v.w <= 0.95 && v.dmin > vmCam.near * 1.15 && Math.abs(v.cx) < 0.03 && Math.abs(v.cy) < 0.03;
        const punt = (v.valido ? 0 : 100) + (v.valido ? 0 : Math.abs(v.h - 0.6) * 2) + ratio + v.rho * 0.02 + Math.abs(v.cx) + Math.abs(v.cy);
        if (!mejor || punt < mejor.punt) mejor = { ...v, punt, R };
      }
      if (!mejor) throw new Error(`encuadre imposible en ${nombre}: ${JSON.stringify(intentos).slice(0, 400)}`);
      const R = mejor.R;
      vistas[nombre] = {
        mat: matriz(R, mejor.k, mejor.d, mejor.tx, mejor.ty).toArray(),
        rho: +mejor.rho.toFixed(2), k: +mejor.k.toFixed(3), d: +mejor.d.toFixed(3), tx: mejor.tx, ty: mejor.ty, f: mejor.f,
        alto: +mejor.h.toFixed(3), ancho: +mejor.w.toFixed(3), valido: !!mejor.valido, depthMin: +mejor.dmin.toFixed(4),
      };
    }
    cap.vistas = vistas;
    cap.pose = (nombre) => {
      const v = cap.vistas[nombre];
      r.clon.matrix.fromArray(v.mat);
      r.clon.matrixWorldNeedsUpdate = true;
      return cap.ndc(r.clon.matrix, vmCam, r.box, true);
    };
    return Object.fromEntries(Object.entries(vistas).map(([k, v]) => [k, { rho: v.rho, alto: v.alto, ancho: v.ancho, valido: v.valido, f: v.f }]));
  }, { fill: FILL, VISTAS });

  // QA por píxeles de la entrega: brillo del arma > 40, ocupación > 0.12 y que el sujeto no sea negro ni
  // blanco total (más salvaguardas de que hay fondo y píxeles de arma). Todo queda en JSON.
  const evalua = (m) => m && m.brilloArma != null && m.ocupaSujeto != null && m.brilloArma > 40 && m.ocupaSujeto > 0.12 && (m.negrosEnSujeto ?? 0) < 0.9 && (m.blancosEnSujeto ?? 0) < 0.6 && (m.mediaFrame ?? 0) > 20 && m.pixelesArma > 500;

  // orden de trabajo: bases por id (numeración estable V001… agrupada por base)
  const bases = Object.values(estado.bases).sort((a, b) => a.id.localeCompare(b.id));
  let nOK = 0, nErr = 0, nSkip = 0;
  for (const base of bases) {
    for (let ci = 0; ci < base.combos.length; ci++) {
      const combo = base.combos[ci];
      const clave = `${base.id}__${combo.seed}`;
      const fichPNG = path.join(PNG_DIR, `${clave}.png`);
      if (hechos[clave] && hechos[clave].ok && existsSync(fichPNG)) { nSkip++; continue; }
      const t0 = Date.now();
      try {
        const spec = await p.evaluate(({ seed, rar, baseId, layout }) => {
          const g = window.__game;
          const w = g.gen.generate(seed, "revolver", rar);
          if (!w || w.type !== "revolver" || w.layout !== layout || w.parts?.[0]?.from !== baseId) throw new Error(`spec cambió: ${w?.type}/${w?.layout}/${w?.parts?.[0]?.from}`);
          return w;
        }, { seed: combo.seed, rar: combo.rarezaPedida, baseId: base.id, layout: base.layout });
        await EQUIPAR(spec);
        await ARMAR();
        await p.evaluate(() => { const cap = window.__cap; if (cap.studio && cap.baseInt) for (const [k, l] of Object.entries(cap.studio)) l.intensity = cap.baseInt[k]; });
        const vistasInfo = await ENCUADRAR();
        await p.evaluate(() => { window.__cap.luzEstudio?.(true); });

        const medirVista = async (nombre) => {
          const caja = await p.evaluate((n) => { const cap = window.__cap; const c = cap.pose(n); cap.ocultarMundo(); return { rect: cap.rect(c), h: +c.h.toFixed(3), w: +c.w.toFixed(3), dmin: +c.dmin.toFixed(3) }; }, nombre);
          let med = null;
          for (let intento = 0; intento < 4; intento++) {
            med = await p.evaluate(({ rr }) => window.__cap.disparo(rr, true), { rr: caja.rect });
            if (evalua(med)) break;
            const bajar = (med.brilloArma ?? 999) > 190 || (med.quemadosEnSujeto ?? 0) > 0.25 || (med.blancosEnSujeto ?? 0) > 0.4;
            await p.evaluate(({ bajar }) => {
              const cap = window.__cap; if (!cap.studio) return;
              const f = bajar ? 0.72 : 1.32;
              for (const k of ["key", "rim", "top"]) cap.studio[k].intensity = Math.min(14, Math.max(0.15, cap.studio[k].intensity * f));
              if (!bajar) cap.studio.hemi.intensity = Math.max(0.3, cap.studio.hemi.intensity * 0.85);
            }, { bajar });
          }
          const buf = await p.screenshot({ timeout: 240000 });
          return { caja, med, buf };
        };

        const resVistas = {};
        for (const nombre of VISTAS) {
          const rv = await medirVista(nombre);
          resVistas[nombre] = { ...rv, ok: evalua(rv.med), encuadre: vistasInfo[nombre] };
        }
        // elegir UNA vista lateral: lateral-izq salvo que no pase QA o que lateral-dcho dé bastante mejor ocupación
        let elegida = VISTAS[0];
        if (VISTAS.length > 1) {
          const a = resVistas[VISTAS[0]], c = resVistas[VISTAS[1]];
          if ((!a.ok && c.ok) || (a.ok && c.ok && (c.med.ocupaSujeto ?? 0) > (a.med.ocupaSujeto ?? 0) + 0.04)) elegida = VISTAS[1];
        }
        const el = resVistas[elegida];
        await writeFile(fichPNG, el.buf);
        hechos[clave] = {
          baseId: base.id, layout: base.layout, seed: combo.seed, rarezaPedida: combo.rarezaPedida, vista: elegida,
          qa: {
            brillo: el.med.brilloArma, ocupa: el.med.ocupaSujeto, desvio: el.med.desvioArma,
            quemados: el.med.quemadosEnSujeto, negros: el.med.negrosEnSujeto, blancos: el.med.blancosEnSujeto,
            mediaFrame: el.med.mediaFrame, bgLuma: el.med.bgLuma, pixelesArma: el.med.pixelesArma, triangulos: el.med.triangulos,
            rect: el.caja.rect, alto: el.caja.h, ancho: el.caja.w, ok: el.ok, vista: elegida,
          },
          alternativas: Object.fromEntries(Object.entries(resVistas).map(([k, v]) => [k, { brillo: v.med.brilloArma, ocupa: v.med.ocupaSujeto, ok: v.ok, alto: v.caja.h }])),
          png: path.basename(fichPNG), ms: Date.now() - t0,
        };
        await writeFile(RENDER_FILE, JSON.stringify(hechos, null, 1));
        if (el.ok) nOK++; else nErr++;
        console.log(`${clave} ${base.layout} ${combo.rarezaPedida} → ${el.ok ? "OK" : "QA-FALLO"} vista=${elegida} brillo=${el.med.brilloArma} ocupa=${el.med.ocupaSujeto} desvio=${el.med.desvioArma} alto=${el.caja.h} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      } catch (e) {
        nErr++;
        hechos[clave] = { baseId: base.id, layout: base.layout, seed: combo.seed, rarezaPedida: combo.rarezaPedida, ok: false, error: String(e.message ?? e).slice(0, 400) };
        await writeFile(RENDER_FILE, JSON.stringify(hechos, null, 1));
        console.log(`${clave} ERROR ${String(e.message ?? e).replace(/\s+/g, " ").slice(0, 300)}`);
        try { await p.evaluate(() => { const cap = window.__cap; cap.luzEstudio?.(false); cap.rig?.rig?.removeFromParent(); cap.rig = null; cap.mostrarMundo(); }); } catch { /* */ }
      }
      await p.setViewportSize({ width: CW, height: CH });
    }
  }
  await b.close();
  console.log(`render fin: ok=${nOK} fallos=${nErr} omitidos(ya hechos)=${nSkip} errsPagina=${errs.length}`, errs.slice(0, 5));
  await finalizar(estado, hechos);
}

// ============================================================ FASE 3: ENTREGA NUMERADA
async function finalizar(estado, hechos) {
  const bases = Object.values(estado.bases).sort((a, b) => a.id.localeCompare(b.id));
  const lista = [];
  let n = 0;
  const dirP = path.join(ENTREGA, "revolver");
  await mkdir(dirP, { recursive: true });
  for (const base of bases) {
    for (const combo of base.combos) {
      const clave = `${base.id}__${combo.seed}`;
      const h = hechos[clave];
      if (!h || h.error) continue;
      n++;
      const numero = `V${String(n).padStart(3, "0")}`;
      const origen = path.join(PNG_DIR, `${clave}.png`);
      if (existsSync(origen)) await copyFile(origen, path.join(dirP, `${numero}.png`));
      lista.push({
        numero, categoria: "revolver",
        base: { id: base.id, label: base.label || base.id },
        nombre: combo.nombre, rareza: combo.rareza, rarezaPedida: combo.rarezaPedida, era: combo.era,
        seed: combo.seed, layout: combo.layout, vista: h.vista,
        partes: combo.partes, mira: combo.mira, boca: combo.boca, acabado: combo.acabado, nivel: combo.nivel,
        cambios: combo.cambios, piezasCambiadas: combo.piezasCambiadas,
        qa: { brillo: h.qa?.brillo ?? null, ocupa: h.qa?.ocupa ?? null, ok: !!h.ok, ...h.qa },
      });
    }
  }
  const doc = {
    generado: new Date().toISOString(), categoria: "revolver", vistas: VISTAS, vistaFija: VISTAS[0],
    tam: [CW, CH], fill: FILL, criterioQA: "brillo>40, ocupa>0.12, negros<0.90, blancos<0.60, mediaFrame>20, pixelesArma>500",
    totalBases: bases.length, totalCombinaciones: lista.length, combos: lista,
  };
  await writeFile(path.join(ENTREGA, "revolver.json"), JSON.stringify(doc, null, 1));
  console.log(`entrega: ${bases.length} bases, ${lista.length} combinaciones → ${ENTREGA}`);
}

if (MODO === "escanear") await escanear();
else if (MODO === "render") await render();
else { await escanear(); await render(); }
