// Primeros planos del revólver procedural y del Energy Orb (encargo de diseño del 15-12).
// No se mira ninguna imagen: el encuadre se resuelve proyectando la caja del modelo (matemáticas de la
// cámara del viewmodel) y la quemadura se mide por píxeles del fotograma leído del canvas.
//
// Requisitos: servidor de desarrollo (vite) en `--url` y Playwright de la caché de npx.
// Uso:
//   node tools/capture/closeup.mjs --tag despues --url http://localhost:5199/
//   node tools/capture/closeup.mjs --tag antes --url http://localhost:5211/ --seeds "comun:123,legendaria:456"
// Opciones: --mode all|revolver|orb  --class rmedium  --rarities comun,legendaria  --fill 0.68
//           --gunSize 1600x1000  --orbSize 2000x1200  --orbRarities rara,legendaria  --out docs/...
// Salida: <out>/<tag>_<clase>_<rareza>_<vista>.png (4 vistas), <tag>_orbe_<rareza>.png (+_sinemisivo.png de
// diagnóstico) y <tag>_metricas.json con encuadre, profundidad, triángulos y píxeles quemados.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };

const TAG = arg("tag", "despues");
const URLA = arg("url", "http://localhost:5199/");
const OUT = arg("out", "docs/capturas/diseno-15-12/revolver-primerplano");
const MODE = arg("mode", "all");
const CLASE = arg("class", "rmedium");
const RAREZAS = arg("rarities", "comun,legendaria").split(",");
const SEMILLAS = arg("seeds", "");
const FILL = Number(arg("fill", "0.68"));
const ORB_FILL = Number(arg("orbFill", "0.60"));
const [RW, RH] = arg("gunSize", "1600x1000").split("x").map(Number);
const [OW, OH] = arg("orbSize", "2000x1200").split("x").map(Number);
const ORB_RAR = arg("orbRarities", "rara,legendaria").split(",");
const VISTAS = arg("views", "perfil-izq,perfil-dcho,arriba,3cuartos").split(",");
const DRY = argv.includes("--dry"); // solo encuadre y métricas, sin PNG (para ajustar el guion rápido)

await mkdir(OUT, { recursive: true });
const resumen = { tag: TAG, url: URLA, clase: CLASE, altoObjetivo: FILL, disparos: [], errores: [] };

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: RW, height: RH } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e.message).slice(0, 200)));
p.on("console", (m) => { if (m.type() === "error") errs.push("consola: " + m.text().slice(0, 160)); });

await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2500);

// ---------- arranque: modo manual, sin HUD, cámara quieta y utilidades de encuadre ----------
resumen.camara = await p.evaluate(async ({ fill }) => {
  const g = window.__game;
  try { g.state = "play"; } catch { /* si `state` no es escribible, se dibuja cada 4 fotogramas */ }
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = false;
  const st = document.createElement("style");
  st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
  document.head.appendChild(st);
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
  const cam = g.gun.camera;
  const vmCam = cam.children.find((o) => o.isPerspectiveCamera);
  if (!cam || !vmCam) throw new Error("no se localizan las cámaras del juego");
  const V = cam.position.constructor, M = cam.matrixWorld.constructor;
  const cap = { g, cam, vmCam, V, M, rig: null, orb: null, oculto: [], bgOld: g.scene.background, fill, vistas: null };
  window.__cap = cap;

  /** Caja alineada con los ejes del objeto, en su propio espacio, midiendo las cajas de sus geometrías. */
  cap.boxLocal = (root) => {
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    let box = null;
    const add = (v) => { if (!box) box = { min: v.clone(), max: v.clone() }; else { box.min.min(v); box.max.max(v); } };
    root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const geo = o.geometry;
      if (!geo || !geo.attributes || !geo.attributes.position) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox, m = new M().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < 8; i++) add(new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(m));
    });
    return box;
  };
  /** Proyecta las 8 esquinas de una caja local con la matriz dada (fracciones de pantalla y profundidad).
   *  `esLocal` = la matriz está en el espacio de la cámara (caso del clon colgado de la cámara del
   *  viewmodel); si no, se toma como matriz mundial. */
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
      const dz = -cam.z; // en el espacio de la cámara lo de delante es z negativa
      v.project(cámara);
      r.x0 = Math.min(r.x0, v.x); r.x1 = Math.max(r.x1, v.x);
      r.y0 = Math.min(r.y0, v.y); r.y1 = Math.max(r.y1, v.y);
      r.dmin = Math.min(r.dmin, dz);
    }
    return { ...r, h: (r.y1 - r.y0) / 2, w: (r.x1 - r.x0) / 2, cx: (r.x0 + r.x1) / 2, cy: (r.y0 + r.y1) / 2 };
  };
  /** Deja fondo neutro sin tocar luces, tono ni exposición (las luces del viewmodel van con la cámara). */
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
      if (Col) cap.bgNeutro = new Col(0x596474); // fondo neutro de estudio (tras el tono sale gris medio)
    }
    if (cap.bgNeutro) g.scene.background = cap.bgNeutro;
  };
  cap.mostrarMundo = () => {
    for (const o of cap.oculto) o.visible = o.userData.capv;
    cap.oculto.length = 0;
    g.scene.background = cap.bgOld;
  };
  /** Dibuja varios fotogramas y mide el resultado: quemados dentro/fuera del área del sujeto y coste. */
  cap.disparo = (rect) => {
    g.debug.noDraw = false;
    for (let i = 0; i < 5; i++) g.step(1 / 60);
    const cv = g.renderer.domElement;
    const c2 = document.createElement("canvas");
    c2.width = cv.width; c2.height = cv.height;
    const ctx = c2.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(cv, 0, 0);
    const W = c2.width, H = c2.height, px = ctx.getImageData(0, 0, W, H).data;
    const r0 = Math.max(0, Math.floor((rect ? rect.x0 : 0) * W)), r1 = Math.min(W, Math.ceil((rect ? rect.x1 : 1) * W));
    const t0 = Math.max(0, Math.floor((rect ? rect.y0 : 0) * H)), t1 = Math.min(H, Math.ceil((rect ? rect.y1 : 1) * H));
    let qDentro = 0, nDentro = 0, qFuera = 0, nFuera = 0, lumDentro = 0, lumTotal = 0, nTotal = 0, maxLum = 0, lumFuera = 0;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        const i = (y * W + x) * 4;
        const lum = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        const quemado = px[i] >= 250 && px[i + 1] >= 250 && px[i + 2] >= 250;
        nTotal++; lumTotal += lum; if (lum > maxLum) maxLum = lum;
        if (x >= r0 && x < r1 && y >= t0 && y < t1) { nDentro++; lumDentro += lum; if (quemado) qDentro++; }
        else { nFuera++; lumFuera += lum; if (quemado) qFuera++; }
      }
    }
    return {
      lienzo: [W, H],
      quemadosEnSujeto: nDentro ? +(qDentro / nDentro).toFixed(4) : null,
      quemadosFueraSujeto: nFuera ? +(qFuera / nFuera).toFixed(4) : null,
      areaSujeto: nDentro ? +(nDentro / nTotal).toFixed(3) : null,
      lumMedia: +(lumTotal / nTotal).toFixed(1),
      lumSujeto: nDentro ? +(lumDentro / nDentro).toFixed(1) : null,
      lumFondo: nFuera ? +(lumFuera / nFuera).toFixed(1) : null,
      lumMax: maxLum,
      triangulos: g.renderer.info.render.triangles,
      llamadas: g.renderer.info.render.calls,
      exposicion: g.renderer.toneMappingExposure,
      toneMapping: g.renderer.toneMapping,
    };
  };

  for (let i = 0; i < 30; i++) g.step(1 / 60);
  return { fovJuego: +cam.fov.toFixed(2), fovViewmodel: +vmCam.fov.toFixed(2), nearViewmodel: +vmCam.near.toFixed(4), nearJuego: +cam.near.toFixed(4), aspect: +cam.aspect.toFixed(3), exposicion: g.renderer.toneMappingExposure };
}, { fill: FILL });

// ---------- escaneo (o recepción) de semillas por clase y rareza ----------
resumen.semillas = await p.evaluate(({ clase, rarezas, seedsArg }) => {
  const g = window.__game, out = {};
  const rar = (w) => (typeof w.rarity === "string" ? w.rarity : w.rarity?.id) || null;
  if (seedsArg) {
    for (const par of seedsArg.split(",")) {
      const [r, s] = par.split(":");
      if (!s) continue;
      const w = g.gen.generate(Number(s), "revolver");
      out[r] = { semilla: Number(s), nombre: w.name, rareza: rar(w), from: w.parts?.[0]?.from ?? "" };
    }
    return out;
  }
  for (let s = 1; s < 20000 && Object.keys(out).length < rarezas.length; s++) {
    const w = g.gen.generate(s, "revolver");
    const m = /^pp-([a-z]+)-/.exec(w.parts?.[0]?.from ?? "");
    if (!m || m[1] !== clase) continue;
    const r = rar(w);
    if (!rarezas.includes(r) || out[r]) continue;
    out[r] = { semilla: s, nombre: w.name, rareza: r, from: w.parts[0].from };
  }
  return out;
}, { clase: CLASE, rarezas: RAREZAS, seedsArg: SEMILLAS });
for (const r of RAREZAS) if (!resumen.semillas[r]) resumen.errores.push(`sin semilla ${r} de clase ${CLASE}`);

// ---------- piezas de página reutilizables ----------
const EQUIPAR = async (spec) => {
  await p.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 400 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    g.debug.noDraw = true;
    for (let i = 0; i < 120; i++) g.step(1 / 60); // asentado (pausa de equipo terminada)
    g.debug.noDraw = false;
  }, spec);
};

// Clon inmóvil del arma colgado de la cámara del viewmodel + ejes propios medidos de la malla
const ARMAR = () => p.evaluate(() => {
  const g = window.__game, cap = window.__cap, m = g.gun.model;
  if (!m) throw new Error("el arma no ha montado modelo");
  const { V, M, vmCam } = cap;
  const box = cap.boxLocal(m.group);
  if (!box) throw new Error("caja del arma vacía");
  const ctr = box.min.clone().add(box.max).multiplyScalar(0.5);
  const tam = box.max.clone().sub(box.min);
  const mz = new V(m.muzzle.x, m.muzzle.y, m.muzzle.z);
  const gp = new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z);
  let fwd = mz.clone().sub(ctr);
  if (fwd.lengthSq() < 1e-9) fwd = new V(0, 0, -1);
  fwd.normalize();
  let up = gp.clone().sub(ctr);
  up.sub(fwd.clone().multiplyScalar(up.dot(fwd)));
  if (up.lengthSq() < 1e-9) up = new V(0, 1, 0);
  up.normalize().negate(); // la empuñadura cae bajo el eje del cañón: su opuesto es el "arriba" del arma
  if (Math.abs(up.dot(fwd)) > 0.7) { const a = new V(0, 1, 0); up = a.sub(fwd.clone().multiplyScalar(a.dot(fwd))).normalize(); }
  const right = new V().crossVectors(fwd, up);
  const B = new M().makeBasis(fwd, up, right);
  const Grupo = m.group.constructor;
  const rig = new Grupo(); rig.name = "cap-rig"; rig.layers.set(1);
  const clon = m.group.clone(true);
  clon.matrixAutoUpdate = false;
  clon.traverse((o) => { o.layers.set(1); o.userData.capkeep = true; });
  rig.add(clon); vmCam.add(rig);
  vmCam.updateMatrixWorld(true);
  const dReal = Math.max(vmCam.near * 3, -vmCam.worldToLocal(ctr.clone().applyMatrix4(m.group.matrixWorld)).z);
  let mallas = 0, tris = 0;
  clon.traverse((o) => { if (o.isMesh) { mallas++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
  cap.rig = { rig, clon, box, ctr, B, tam, dReal };
  g.debug.noGun = true; // oculta el viewmodel y los brazos reales: el clon va en su propia rama
  return {
    caja: [tam.x, tam.y, tam.z].map((v) => +v.toFixed(4)),
    proporcion: +(Math.max(tam.x, tam.y, tam.z) / Math.min(tam.x, tam.y, tam.z)).toFixed(2),
    distanciaViewmodel: +dReal.toFixed(3), mallas, triangulosClon: Math.round(tris),
    ejes: { avance: [fwd.x, fwd.y, fwd.z].map((v) => +v.toFixed(2)), arriba: [up.x, up.y, up.z].map((v) => +v.toFixed(2)) },
  };
});

// Encuadre: giro en el plano de imagen + escala + distancia, buscando alto >= 60% sin pasarse de ancho y
// sin que el arma se meta en el plano cercano (la ratio profundidad/distancia no depende de la escala, así
// que si un giro no cabe se prueba el siguiente).
const ENCUADRAR = () => p.evaluate(({ fill, VISTAS }) => {
  const cap = window.__cap, { M, V, vmCam } = cap, r = cap.rig;
  const tan = Math.tan((vmCam.fov * Math.PI) / 360), asp = vmCam.aspect;
  const hv = r.box.max.clone().sub(r.box.min).multiplyScalar(0.5);
  const BT = r.B.clone().transpose();
  const BASE = {
    "perfil-izq": [[-1, 0, 0], [0, 1, 0]],   // flanco izquierdo de cara, boca a la izquierda
    "perfil-dcho": [[1, 0, 0], [0, 1, 0]],   // flanco derecho de cara, boca a la derecha
    "arriba": [[1, 0, 0], [0, 0, 1]],        // cenital: se ve lomo y tambor entero
    "3cuartos": [[0.78, 0, 0.62], [0, 1, 0]], // héroe: boca hacia el espectador y a la derecha
  };
  // Giro en el plano de imagen: se rota la pareja (adónde va el avance del arma, adónde va su arriba)
  // alrededor del eje de visión de la cámara. Así el cenital puede ponerse con el cañón vertical sin
  // convertirse en una vista de morro.
  const giro = (X0, Y0, rho) => {
    const c = Math.cos(rho), s = Math.sin(rho);
    const rz = (v) => new V(v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]).normalize();
    const Xt = rz(X0), Yt = rz(Y0);
    const Yc = Yt.sub(Xt.clone().multiplyScalar(Yt.dot(Xt)));
    if (Yc.lengthSq() < 1e-8) return null;
    Yc.normalize();
    const C = new M().makeBasis(Xt, Yc, new V().crossVectors(Xt, Yc));
    return new M().multiplyMatrices(C, BT);
  };
  const ext = (R) => {
    const e = R.elements; // columna a columna: fila0 = e[0],e[4],e[8] | fila1 = e[1],e[5],e[9] | fila2 = e[2],e[6],e[10]
    return [Math.abs(e[0]) * hv.x + Math.abs(e[4]) * hv.y + Math.abs(e[8]) * hv.z,
      Math.abs(e[1]) * hv.x + Math.abs(e[5]) * hv.y + Math.abs(e[9]) * hv.z,
      Math.abs(e[2]) * hv.x + Math.abs(e[6]) * hv.y + Math.abs(e[10]) * hv.z];
  };
  const matriz = (R, k, d, tx, ty) => new M().makeTranslation(tx, ty, -d).multiply(R)
    .multiply(new M().makeScale(k, k, k)).multiply(new M().makeTranslation(-r.ctr.x, -r.ctr.y, -r.ctr.z));
  const mide = (R, k, d, tx, ty) => cap.ndc(matriz(R, k, d, tx, ty), vmCam, r.box, true);
  const vistas = {};
  const todos = {};
  for (const nombre of VISTAS) {
    const par = BASE[nombre];
    if (!par) throw new Error(`vista desconocida ${nombre}`);
    let mejor = null;
    const intentos = [];
    todos[nombre] = intentos;
    for (const rho of [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.15, 1.3, 1.45, 1.6]) {
      const R = giro(par[0], par[1], rho);
      const [Ex, Ey, Ez] = ext(R);
      if (!(Ey > 0) || !(Ex > 0)) continue;
      // con este giro, cuánto alto de pantalla cabe sin pasarse del 93% del ancho
      const fillMax = (0.93 * Ey * asp) / Ex;
      const f = Math.min(fill, fillMax);
      const ratio = (f * tan * Ez) / Ey; // media profundidad del arma sobre su distancia (perspectiva)
      intentos.push({ rho, Ex: +Ex.toFixed(3), Ey: +Ey.toFixed(3), Ez: +Ez.toFixed(3), fillMax: +fillMax.toFixed(2), ratio: +ratio.toFixed(2) });
      if (f < 0.6) continue;      // no llega al 60% del alto sin desbordar el ancho
      if (ratio > 0.85) continue; // se comería el plano cercano
      let d = Math.max(r.dReal, vmCam.near * 6);
      let k = (f * 2 * d * tan) / Ey, tx = 0, ty = 0, caja = null;
      for (let it = 0; it < 26; it++) {
        caja = mide(R, k, d, tx, ty);
        if (!Number.isFinite(caja.h) || caja.h <= 0) { caja = null; break; }
        if (caja.dmin <= vmCam.near * 1.2) { d *= 1.7; continue; }
        k = Math.max(0.02, Math.min(400, k * (f / caja.h)));
        tx -= caja.cx * d * tan * asp; ty -= caja.cy * d * tan;
        if (it > 5 && Math.abs(caja.h - f) < 0.004 && Math.abs(caja.cx) < 0.004 && Math.abs(caja.cy) < 0.004) break;
      }
      if (!caja || !Number.isFinite(caja.h)) continue;
      const v = { rho, k, d, tx, ty, h: caja.h, w: caja.w, cx: caja.cx, cy: caja.cy, dmin: caja.dmin, f };
      v.valido = v.h >= 0.6 && v.w <= 0.95 && v.dmin > vmCam.near * 1.15 && Math.abs(v.cx) < 0.03 && Math.abs(v.cy) < 0.03;
      // entre válidas: la menos profunda (perspectiva más plana) y, a igualdad, el giro más pequeño
      const punt = (v.valido ? 0 : 100) + ratio + v.rho * 0.01 + Math.abs(v.cx) + Math.abs(v.cy);
      if (!mejor || punt < mejor.punt) mejor = { ...v, punt };
    }
    if (!mejor) throw new Error(`encuadre imposible en ${nombre}: ${JSON.stringify(intentos).slice(0, 600)}`);
    const R = giro(par[0], par[1], mejor.rho);
    vistas[nombre] = {
      mat: matriz(R, mejor.k, mejor.d, mejor.tx, mejor.ty).toArray(),
      rho: +mejor.rho.toFixed(2), k: +mejor.k.toFixed(3), d: +mejor.d.toFixed(3),
      tx: +mejor.tx.toFixed(4), ty: +mejor.ty.toFixed(4), alto: +mejor.h.toFixed(3), ancho: +mejor.w.toFixed(3),
      altoObjetivo: +mejor.f.toFixed(3),
      centradoX: +mejor.cx.toFixed(3), centradoY: +mejor.cy.toFixed(3), depthMin: +mejor.dmin.toFixed(4), valido: !!mejor.valido,
      intentos: mejor.valido ? undefined : intentos,
    };
  }
  cap.vistas = vistas;
  cap.pose = (nombre) => {
    const v = cap.vistas[nombre];
    r.clon.matrix.fromArray(v.mat);
    r.clon.matrixWorldNeedsUpdate = true;
    return cap.ndc(r.clon.matrix, vmCam, r.box, true);
  };
  return { vistas, intentos: todos };
}, { fill: FILL, VISTAS });

const RECT = (caja) => ({
  x0: Math.max(0, (caja.x0 + 1) / 2), x1: Math.min(1, (caja.x1 + 1) / 2),
  y0: Math.max(0, 1 - (caja.y1 + 1) / 2), y1: Math.min(1, 1 - (caja.y0 + 1) / 2),
});

const tam = async (w, h) => {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(() => { const g = window.__cap.g; g.debug.noDraw = false; for (let i = 0; i < 8; i++) g.step(1 / 60); });
};

// ---------- revólver ----------
if (MODE !== "orb") {
  await tam(RW, RH);
  for (const rar of RAREZAS) {
    const sd = resumen.semillas[rar];
    if (!sd) continue;
    try {
      await p.evaluate(() => {
        const cap = window.__cap;
        if (cap.rig) { cap.rig.rig.removeFromParent(); cap.rig = null; }
        cap.g.debug.noGun = false;
      });
      const spec = await p.evaluate((seed) => window.__game.gen.generate(Number(seed), "revolver"), sd.semilla);
      await EQUIPAR(spec);
      await p.evaluate(() => { window.__cap.vistas = null; });
      resumen[`arma_${rar}`] = await ARMAR();
      const encuadre = await ENCUADRAR();
      resumen.encuadre = resumen.encuadre || {};
      resumen.encuadre[rar] = encuadre.vistas;
      resumen.intentos = resumen.intentos || {};
      resumen.intentos[rar] = encuadre.intentos;
      for (const nombre of VISTAS) {
        const rect = await p.evaluate((n) => {
          const cap = window.__cap;
          const caja = cap.pose(n);
          cap.ocultarMundo();
          return {
            caja: { h: +caja.h.toFixed(3), w: +caja.w.toFixed(3), cx: +caja.cx.toFixed(3), cy: +caja.cy.toFixed(3), dmin: +caja.dmin.toFixed(4) },
            rect: { x0: Math.max(0, (caja.x0 + 1) / 2), x1: Math.min(1, (caja.x1 + 1) / 2), y0: Math.max(0, 1 - (caja.y1 + 1) / 2), y1: Math.min(1, 1 - (caja.y0 + 1) / 2) },
          };
        }, nombre);
        const med = DRY ? {} : await p.evaluate((r) => window.__cap.disparo(r), rect.rect);
        if (!DRY && med.triangulos < 200) resumen.errores.push(`${rar}/${nombre}: sólo ${med.triangulos} triángulos dibujados (el clon no se está renderizando)`);
        const fich = path.join(OUT, `${TAG}_${CLASE}_${rar}_${nombre}.png`);
        if (!DRY) await p.screenshot({ path: fich, timeout: 240000 });
        resumen.disparos.push({ tipo: "revolver", fichero: fich, rareza: rar, semilla: sd.semilla, arma: sd.nombre, vista: nombre, encuadre: encuadre.vistas[nombre], caja: rect.caja, ...med });
      }
    } catch (e) {
      resumen.errores.push(`revólver ${rar}: ${String(e.message).slice(0, 300)}`);
    }
  }
}

// ---------- Energy Orb (como el proyectil real: pasada del mundo, con bloom y exposición de juego) ----------
if (MODE !== "revolver") {
  await tam(OW, OH);
  await p.evaluate(() => { window.__cap.g.debug.noGun = true; });
  for (const rar of ORB_RAR) {
    try {
      const info = await p.evaluate(async ({ rar, fill, alto }) => {
        const g = window.__game, cap = window.__cap, { V, cam } = cap;
        if (cap.orb) { cap.orb.removeFromParent(); cap.orb = null; }
        const gm = await import("/src/game/grenademodel.ts");
        const modelo = await gm.loadGrenadeModel();
        const orb = gm.grenadeObject(modelo, "orb", rar, alto);
        orb.name = "cap-orbe"; orb.userData.capkeep = true;
        orb.traverse((o) => { o.userData.capkeep = true; o.layers.set(0); });
        g.scene.add(orb);
        cap.orb = orb;
        const box = cap.boxLocal(orb);
        if (!box) throw new Error("caja del orbe vacía (¿no cargó el GLB?)");
        let d = 0.7;
        const cw = new V(), dir = new V(0, 0, -1);
        const q = new (cam.quaternion.constructor)();
        const coloca = () => {
          cam.updateMatrixWorld(true);
          cam.getWorldPosition(cw); cam.getWorldQuaternion(q);
          dir.applyQuaternion(q).normalize();
          orb.position.copy(cw).addScaledVector(dir, d);
          orb.rotation.set(0.18, 0.62, 0);
          orb.updateMatrixWorld(true);
        };
        for (let it = 0; it < 20; it++) {
          coloca();
          const caja = cap.ndc(orb.matrixWorld, cam, box);
          if (!Number.isFinite(caja.h) || caja.h <= 0) break;
          d = Math.max(cam.near * 2.2, Math.min(6, d * Math.max(0.6, Math.min(1.7, caja.h / fill))));
          if (Math.abs(caja.h - fill) < 0.006 && Math.abs(caja.cx) < 0.02 && Math.abs(caja.cy) < 0.02) break;
        }
        coloca();
        const caja = cap.ndc(orb.matrixWorld, cam, box);
        const mats = [];
        orb.traverse((o) => {
          if (!o.isMesh) return;
          for (const x of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!x) continue;
            mats.push({ tipo: x.type, emisivo: x.emissive ? "#" + x.emissive.getHexString() : null, intensidad: x.emissiveIntensity ?? null, toneMapped: x.toneMapped ?? null, color: x.color ? "#" + x.color.getHexString() : null });
          }
        });
        cap.orbRect = { x0: Math.max(0, (caja.x0 + 1) / 2), x1: Math.min(1, (caja.x1 + 1) / 2), y0: Math.max(0, 1 - (caja.y1 + 1) / 2), y1: Math.min(1, 1 - (caja.y0 + 1) / 2) };
        cap.ocultarMundo();
        return {
          glb: !!modelo, distancia: +d.toFixed(3), alto: +caja.h.toFixed(3), ancho: +caja.w.toFixed(3),
          centradoX: +caja.cx.toFixed(3), centradoY: +caja.cy.toFixed(3), depthMin: +caja.dmin.toFixed(3),
          tamano: [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z].map((v) => +v.toFixed(3)),
          mallas: (() => { let n = 0; orb.traverse((o) => { if (o.isMesh) n++; }); return n; })(), materiales: mats.slice(0, 30),
        };
      }, { rar, fill: ORB_FILL, alto: 0.5 });
      const med = DRY ? {} : await p.evaluate(() => { const cap = window.__cap; for (let i = 0; i < 4; i++) cap.g.step(1 / 60); return cap.disparo(cap.orbRect); });
      if (!DRY && med.triangulos < 60) resumen.errores.push(`orbe ${rar}: sólo ${med.triangulos} triángulos dibujados`);
      const fich = path.join(OUT, `${TAG}_orbe_${rar}.png`);
      if (!DRY) await p.screenshot({ path: fich, timeout: 240000 });
      resumen.disparos.push({ tipo: "orbe", fichero: fich, rareza: rar, ...info, ...med });
      // atribución de la quemadura: si al apagar el emisivo desaparecen los blancos saturados, el origen es
      // el material (y su bloom), no la exposición de la cámara
      if (DRY) continue;
      const diag = await p.evaluate(() => {
        const cap = window.__cap, lista = [];
        cap.orb.traverse((o) => {
          if (!o.isMesh) return;
          for (const x of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!x || x.emissiveIntensity === undefined) continue;
            lista.push([x, x.emissiveIntensity]); x.emissiveIntensity = 0;
          }
        });
        const med = cap.disparo(cap.orbRect);
        for (const [x, v] of lista) x.emissiveIntensity = v;
        return med;
      });
      const fich2 = path.join(OUT, `${TAG}_orbe_${rar}_sinemisivo.png`);
      await p.screenshot({ path: fich2, timeout: 240000 });
      resumen.disparos.push({ tipo: "orbe-sinemisivo", fichero: fich2, rareza: rar, ...diag });
    } catch (e) {
      resumen.errores.push(`orbe ${rar}: ${String(e.message).slice(0, 300)}`);
    }
  }
}

// ---------- cierre ----------
await p.evaluate(() => {
  const cap = window.__cap, g = cap.g;
  if (cap.orb) { cap.orb.removeFromParent(); cap.orb = null; }
  if (cap.rig) { cap.rig.rig.removeFromParent(); cap.rig = null; }
  cap.mostrarMundo();
  g.debug.noGun = false; g.debug.manual = false; g.debug.noDraw = false; g.debug.fire = false; g.debug.aim = false;
});
resumen.avisos = errs.slice(0, 12);
await writeFile(path.join(OUT, `${TAG}_metricas.json`), JSON.stringify(resumen, null, 1));
console.log(JSON.stringify({
  tag: TAG, camara: resumen.camara, semillas: resumen.semillas, errores: resumen.errores,
  recuento: resumen.disparos.map((d) => `${d.fichero} alto=${d.alto ?? d.caja?.h ?? "-"} ancho=${d.ancho ?? d.caja?.w ?? "-"} quemSujeto=${d.quemadosEnSujeto ?? "-"} quemFuera=${d.quemadosFueraSujeto ?? "-"} tri=${d.triangulos ?? "-"}`),
}, null, 1));
await b.close();
