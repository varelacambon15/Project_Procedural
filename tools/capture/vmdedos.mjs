// ¿Se LEEN los dedos? (encargo 09, 16-12 noche). Dos medidas del FOTOGRAMA, como las mira el jugador, en la MISMA
// página y con el MISMO agarre resuelto (el resolver de agarre no es determinista: comparar tandas distintas era
// ruido). Palancas que prueba la sonda:
//   fan = 0/1        → quitar/dejar los `ang[3]` (abducción del MCP) que salió de HandV2.resolveGrip
//   sx  = lista      → multiplicador sobre la escala X actual del hueso del nudillo (con FINGER_FLAT=0,78 en código,
//                      sx 1,28 vuelve al guante de fábrica y sx 0,85 lo aprieta más)
// Medidas:
//   V  valles de luminancia a lo largo de la fila de nudillos (4 dedos = 3 valles) y su caída en niveles
//   G  hueco real de silueta entre dedos contiguos (px), de los vértices de la malla skinned proyectados con el
//      skinning de three.js recalculado en CPU (bindMatrix, bone.matrixWorld y boneInverses), no con los Ø teóricos
// Uso: node vmdedos.mjs --url http://localhost:5217/ --tipos rifle,lmg --sx 1.28,1 --png C:\...\dedos
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://localhost:5217/");
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon").split(",");
const SX = arg("sx", "1.28,1").split(",").map(Number);
const GW = Number(arg("gw", "1024")), GH = Number(arg("gh", "576"));
const PNG = arg("png", ""), ETI = arg("etiqueta", "prueba");
if (PNG) { const { mkdirSync } = await import("node:fs"); mkdirSync(PNG, { recursive: true }); }

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: GW, height: GH } });
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 220)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(() => { window.__game.setSetting?.("quality", "medium"); window.__game.newGame?.(); });
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => {
  await p.evaluate(() => { try { window.__game.start.close(); } catch { /* */ } window.__game.state = "play"; });
});
await p.evaluate(() => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
});
const semillas = await p.evaluate(({ tipos }) => {
  const g = window.__game, out = {};
  for (const t of tipos) for (let s = 1; s < 6000; s++) {
    try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { out[t] = { sd: s, spec: w }; break; } } catch { /* */ }
  }
  return out;
}, { tipos: TIPOS });

await p.evaluate(({ GW, GH }) => {
  const V3 = () => new (window.__game.gun.camera.position.constructor)();
  const M4 = () => new (window.__game.gun.camera.matrixWorld.constructor)();
  window.__SET = (fanOn, sx) => {
    const g = window.__game;
    for (const c of (g.gun.gripClear || []).values?.() || []) {
      const ph = c?.res?.phal;
      if (!ph) continue;
      if (!c._orig) c._orig = ph.map((a) => a.slice());
      for (let f = 0; f < 4; f++) ph[f][3] = fanOn ? (c._orig[f][3] ?? 0) : 0;
    }
    for (const arm of [g.gun.arms.right, g.gun.arms.left]) {
      const HV = arm?.hand;
      if (!HV?.fingers) continue;
      if (!HV._base) HV._base = HV.fingers.map((ch) => ch[0].scale.x); // (incluye FINGER_FLAT si está en el código)
      HV.fingers.forEach((ch, f) => { ch[0].scale.x = HV._base[f] * sx; });
    }
  };
  const vis = () => {
    const g = window.__game, cam = g.gun.camera, vm = cam.children.find((o) => o.isPerspectiveCamera);
    cam.updateMatrixWorld(true); vm.updateMatrixWorld(true);
    vm.matrixWorldInverse.copy(vm.matrixWorld).invert();
    return {
      vm,
      scr: (v) => { const s = v.clone().project(vm); return [(0.5 + s.x / 2) * GW, (0.5 - s.y / 2) * GH]; },
      dentro: (v) => -v.clone().applyMatrix4(vm.matrixWorldInverse).z > vm.near,
    };
  };
  /** Hueco de silueta (px) entre dedos contiguos, midiendo los VÉRTICES de la malla (no los Ø teóricos). */
  window.__GAP = (side) => {
    const g = window.__game, HV = (side > 0 ? g.gun.arms.right : g.gun.arms.left)?.hand;
    if (!HV?.fingers) return { error: "sin mano v2" };
    // (las matrices tienen que estar al dia DESDE la raiz: la escena de la mano cuelga de la camara del viewmodel, no
    //  del grupo de brazos; si no, el skinning en CPU sale inflado y la caja no vale)
    HV.scene?.updateWorldMatrix?.(true, true) ?? g.gun.arms.group.updateMatrixWorld(true);
    const mallas = [];
    HV.scene?.traverse?.((o) => { if (o.isSkinnedMesh && o.skeleton?.boneInverses) mallas.push(o); });
    if (!mallas.length) return { error: "sin skinned mesh" };
    const V = vis();
    const dedo = [];  // [dedo][2] = huesos de falange 1 y 2 (la parte que se ve en el puño cerrado)
    for (let f = 0; f < 4; f++) dedo.push([HV.fingers[f][0], HV.fingers[f][1]]);
    const nombre = new Map();
    dedo.forEach((ch, f) => ch.forEach((b) => nombre.set(b, f)));
    const val = dedo.map(() => []);
    for (const mesh of mallas) {
      const sk = mesh.skeleton, geo = mesh.geometry;
      const pa = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
      // (ojo: `getX(i)` ya multiplica por itemSize —estos atributos son vec4—, así que se leen los arrays crudos)
      const siA = si.array, swA = sw.array;
      // (skinning en CPU con la fórmula de three.js r160: bindMatrix · (bone.matrixWorld · boneInverse) · bindMatrixInverse)
      const off = sk.bones.map((bo, i) => M4().copy(bo.matrixWorld).multiply(sk.boneInverses[i]));
      const bindM = mesh.bindMatrix, unbind = mesh.bindMatrixInverse ?? M4().copy(bindM).invert();
      const base = V3(), acc = V3(), one = V3();
      for (let v = 0; v < pa.count; v++) {
        let f = -1;
        for (let c = 0; c < 4; c++) {
          const bi = siA[v * 4 + c], ww = swA[v * 4 + c];
          if (ww < 0.5) continue;
          const d = nombre.get(sk.bones[bi]);
          if (d !== undefined) { f = d; break; } // (vértice dominado por una falange 1 o 2: la parte del puño que se ve)
        }
        if (f < 0) continue;
        base.fromBufferAttribute(pa, v).applyMatrix4(bindM);
        acc.set(0, 0, 0);
        let wsum = 0;
        for (let c = 0; c < 4; c++) {
          const bi = siA[v * 4 + c], ww = swA[v * 4 + c];
          if (!ww || bi >= off.length) continue;
          wsum += ww;
          acc.add(one.copy(base).applyMatrix4(off[bi]).multiplyScalar(ww));
        }
        if (wsum > 0) acc.divideScalar(wsum);
        acc.applyMatrix4(unbind).applyMatrix4(mesh.matrixWorld);
        if (!V.dentro(acc)) continue;
        val[f].push(V.scr(acc));
      }
    }
    // Dirección de la fila de nudillos en pantalla (MCP índice → MCP meñique), para medir el hueco a lo largo de ella.
    const A = V.scr(dedo[3][0].getWorldPosition(V3())), B = V.scr(dedo[0][0].getWorldPosition(V3()));
    const dxx = B[0] - A[0], dyy = B[1] - A[1], L = Math.hypot(dxx, dyy) || 1e-6;
    const ux = dxx / L, uy = dyy / L;
    const franja = val.map((pts) => {
      if (pts.length < 12) return null;
      const s = pts.map(([x, y]) => x * ux + y * uy).sort((a, c) => a - c);
      const med = (q) => s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))];
      const p10 = med(0.06), p90 = med(0.94), c = (p10 + p90) / 2;   // (recorta los 2-3 vertices locos de los extremos)
      return { n: pts.length, c, w: p90 - p10 };
    });
    const hueco = [];
    for (let i = 0; i < 3; i++) hueco.push(franja[i] && franja[i + 1] ? Math.round(Math.abs(franja[i + 1].c - franja[i].c) - (franja[i].w + franja[i + 1].w) / 2) : null);
    // Sanity: caja total de los dedos proyectados (si sale de 300 px, el skinning está mal: no usar la medida).
    const todos = val.flat();
    const caja = todos.length ? [Math.min(...todos.map((q) => q[0])), Math.min(...todos.map((q) => q[1])), Math.max(...todos.map((q) => q[0])), Math.max(...todos.map((q) => q[1]))].map(Math.round) : null;
    return { filaPx: Math.round(L), caja, ancho: franja.map((f) => (f ? Math.round(f.w) : null)), n: franja.map((f) => (f ? f.n : 0)), hueco };
  };
  /** Perfil de luminancia a lo largo de la fila de nudillos + valles (dedos que se distinguen sin interprete). */
  window.__PERFIL = (side) => {
    const g = window.__game, HV = (side > 0 ? g.gun.arms.right : g.gun.arms.left)?.hand;
    if (!HV?.fingers) return { error: "sin mano v2" };
    const cv = document.querySelector("canvas");
    const ex = cv.width / GW, ey = cv.height / GH; // (el canvas puede ir a otra resolución que la vista CSS)
    const c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = cv.height;
    const ctx = c2.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(cv, 0, 0);
    const W = c2.width, H = c2.height;
    const px = ctx.getImageData(0, 0, W, H).data;
    const lum = (x, y) => {
      const xi = Math.round(x * ex), yi = Math.round(y * ey);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) return null;
      const i = (yi * W + xi) * 4;
      return 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    };
    g.gun.model?.group.updateMatrixWorld(true); g.gun.arms.group.updateMatrixWorld(true);
    const V = vis();
    const P = (o) => V3().setFromMatrixPosition(o.matrixWorld);
    const A = V.scr(P(HV.fingers[0][0])), B = V.scr(P(HV.fingers[3][0]));
    if (!V.dentro(P(HV.fingers[0][0])) || !V.dentro(P(HV.fingers[3][0]))) return { error: "nudillos fuera de profundidad" };
    const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1e-6;
    const nx = -dy / L, ny = dx / L;
    const perfil = (shift) => {
      const out = [];
      for (let kk = 0; kk <= 60; kk++) {
        const t = kk / 60, cx = A[0] + dx * t + nx * shift, cy = A[1] + dy * t + ny * shift;
        let s = 0, n = 0;
        for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const v = lum(cx + a * 1.5, cy + e * 1.5); if (v != null) { s += v; n++; } }
        out.push(n ? s / n : null);
      }
      return out.map((v, i, arr) => (v == null ? null : (() => { let s = v, n = 1; for (let j = i - 1; j <= i + 1; j++) if (j !== i && arr[j] != null) { s += arr[j]; n++; } return s / n; })()));
    };
    const valles = (pf) => {
      const u = pf.filter((x) => x != null);
      if (u.length < 9) return { n: 0, caida: 0, periodo: null };
      let idx = [];
      for (let i = 1; i < u.length - 1; i++) if (u[i] <= u[i - 1] && u[i] <= u[i + 1] && u[i] < u[i - 1] + 0.4) idx.push(i);
      idx = idx.filter((i) => {
        const izq = Math.max(...u.slice(0, i)), der = Math.max(...u.slice(i + 1));
        return Math.min(izq, der) - u[i] >= 6;
      });
      const caidas = idx.map((i) => Math.round(Math.min(Math.max(...u.slice(0, i)), Math.max(...u.slice(i + 1))) - u[i]));
      const per = idx.length > 1 ? Math.round((idx[idx.length - 1] - idx[0]) / (idx.length - 1) * (L / 60)) : null;
      return { n: idx.length, caida: caidas.length ? Math.round(caidas.reduce((a, c) => a + c, 0) / caidas.length) : 0, periodo: per };
    };
    const pf0 = perfil(0), pf10 = perfil(10);
    const caja = [A, B].reduce((o, q) => [Math.min(o[0], q[0]), Math.min(o[1], q[1]), Math.max(o[2], q[2]), Math.max(o[3], q[3])], [1e9, 1e9, -1e9, -1e9]);
    return { nudillosPx: Math.round(L), v0: valles(pf0), v10: valles(pf10), caja: caja.map((x, i) => Math.round(x * (i % 2 ? ey : ex))) };
  };
  /** Recorte ampliado ×4 de la zona de la mano (evidencia para revisar a ojo, sin interpretes). */
  window.__RECORTE = (caja) => {
    const cv = document.querySelector("canvas");
    const x0 = Math.max(0, (caja?.[0] ?? 0) - 24), y0 = Math.max(0, (caja?.[1] ?? 0) - 24);
    const x1 = Math.min(cv.width, (caja?.[2] ?? 0) + 24), y1 = Math.min(cv.height, (caja?.[3] ?? 0) + 24);
    const w = Math.max(8, x1 - x0), h = Math.max(8, y1 - y0);
    const c2 = document.createElement("canvas");
    c2.width = w * 4; c2.height = h * 4;
    const ctx = c2.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, x0, y0, w, h, 0, 0, w * 4, h * 4);
    return c2.toDataURL("image/png");
  };
}, { GW, GH });

let k = 0;
for (const t of TIPOS) {
  const s = semillas[t];
  if (!s) { console.log(`${t} SIN SEMILLA`); continue; }
  const r = await p.evaluate(async ({ spec, sxList, pedirPng }) => {
    const g = window.__game;
    const it = { uid: 720000 + Math.floor(Math.random() * 9999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null; g.debug.aim = false; g.debug.noDraw = true;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r2) => setTimeout(r2, 20));
    for (let i = 0; i < 480; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
    const out = [];
    for (const fan of [1]) for (const sx of sxList) {
      window.__SET(fan, sx);
      for (let i = 0; i < 220; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
      // (el fotograma se pinta al final: `g.step` renderiza en modo manual y `drawImage` tiene que ver el buffer vivo)
      g.debug.noDraw = false; if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); g.debug.noDraw = true;
      const R = window.__PERFIL(1), L = window.__PERFIL(-1);
      const GR = window.__GAP(1), GL = window.__GAP(-1);
      const rec = pedirPng ? { R: window.__RECORTE(R.caja), L: window.__RECORTE(L.caja) } : null;
      out.push({ fan, sx, R, L, GR, GL, rec });
    }
    window.__SET(1, 1);
    return { k: Math.round(g.gun.vmScale * 100) / 100, out };
  }, { spec: s.spec, sxList: SX, pedirPng: !!PNG });
  for (const o of r.out) {
    console.log(`VW ${t} k${r.k} fan${o.fan} sx${o.sx} R valles=${o.R?.v0?.n}/${o.R?.v10?.n} caida=${o.R?.v0?.caida}/${o.R?.v10?.caida} nud=${o.R?.nudillosPx} fila=${o.GR?.filaPx} caja=${(o.GR?.caja || []).join(",")} dedosPx=${(o.GR?.ancho || []).join("/")} hueco=${(o.GR?.hueco || []).join("/")} nv=${(o.GR?.n || []).join("/")} | L valles=${o.L?.v0?.n}/${o.L?.v10?.n} caida=${o.L?.v0?.caida}/${o.L?.v10?.caida} caja=${(o.GL?.caja || []).join(",")} dedosPx=${(o.GL?.ancho || []).join("/")} hueco=${(o.GL?.hueco || []).join("/")} ${o.R?.error || o.L?.error || o.GR?.error || o.GL?.error || ""}`);
    if (o.rec) {
      const fs = await import("node:fs"), path = await import("node:path");
      const recortar = (x) => Buffer.from(x.replace(/^data:image\/png;base64,/, ""), "base64");
      fs.writeFileSync(path.join(PNG, `${t}-${ETI}-sx${o.sx}-R.png`), recortar(o.rec.R));
      fs.writeFileSync(path.join(PNG, `${t}-${ETI}-sx${o.sx}-L.png`), recortar(o.rec.L));
      k++;
    }
  }
}
await b.close();
console.log("VW-FIN recortes=" + k);
