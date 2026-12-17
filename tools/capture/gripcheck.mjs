// Medidor de agarres (encargo 89): para cada arma de las specs guardadas, en cadera y en ADS, tras 240 pasos,
// mide EN EL SISTEMA DEL ARMA (`m.group.worldToLocal`) dónde queda cada mano respecto a su punto de agarre:
//  - mano derecha: centro de la palma vs `handles.grip` (cm) y si los 4 dedos tocan la malla (punta a <1 cm);
//  - mano izquierda: centro de la palma vs su punto objetivo (`supportSegment` en su `t`, empuñadura vertical,
//    bomba o ancla de pistola), si la palma queda bajo el eje del cañón, cierre de dedos y ángulo del codo
//    (grados; recto = 180).
// Salida: <out>/gripcheck<tag>.json, <out>/gripcheck<tag>.md y una captura 1280x720 por arma y pose.
// Umbrales (encargo 89): palma ≤1,5 cm del objetivo, ≥3 dedos en contacto, codo izquierdo entre 95° y 150°.
// Con `--merge _antes`, si existe <out>/gripcheck_antes.json añade a la tabla la comparación antes/después.
//
// Uso: node tools/capture/gripcheck.mjs [--url http://localhost:5208/] [--specs C:/.../specs_usuario.json]
//          [--out docs/capturas/gripcheck] [--tag _antes] [--steps 240] [--size 1280x720] [--merge _antes]
// Requisitos: servidor de desarrollo en marcha (no se gestiona aquí) y Playwright (ruta fija de npx).
import { createRequire } from "node:module";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
const { chromium } = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js")("playwright");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://localhost:5208/");
const SPECS = JSON.parse((await import("node:fs")).readFileSync(arg("specs", "C:/Users/varel/AppData/Local/Temp/sonda/specs_usuario.json"), "utf8"));
const OUT = arg("out", "docs/capturas/gripcheck");
const TAG = arg("tag", "");
const STEPS = Number(arg("steps", 240));
const [W, H] = (arg("size", "1280x720") || "1280x720").split("x").map(Number);
const MERGE = arg("merge", "");
const ONLY = (arg("only", "") || "").toLowerCase();
const DEBUG = process.argv.includes("--debug");

async function boot(page) {
  await page.goto(URL_);
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    g.newGame(); g.start.close(); g.state = "play";
    g.debug.manual = true; g.debug.noDraw = true;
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
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 400 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
    for (let i = 0; i < 120; i++) g.step(1 / 60); // asentado
    g.debug.noDraw = false;
  }, spec);
}

/** Medición de una pose (ya asentada): todo en el sistema del arma, más ángulo de codo y encuadre de la mano R. */
const MEASURE = (sz) => {
  const g = window.__game, gun = g.gun, m = gun.model; if (!m) return null;
  const W = sz.W, H = sz.H;
  const cam = gun.camera, vm = cam.children.find((c) => c.isPerspectiveCamera);
  const V3 = cam.position.constructor;
  cam.updateMatrixWorld(true); vm.updateMatrixWorld(true); m.group.updateMatrixWorld(true);
  const toW = (p) => m.group.worldToLocal(p.clone());
  const cm = (v) => Math.round(v * 1000) / 10;
  // Triángulos próximos a los anclajes (15 cm): distancias punto↔SUPERFICIE, nunca a vértices sueltos.
  const tris = [], anchors = [m.handles.grip, m.handles.support, ...Object.values(m.handles.anchors)].filter(Boolean);
  const va = new V3(), vb = new V3(), vc = new V3();
  m.group.traverse((o) => {
    if (!o.isMesh || !o.visible) return; const pos = o.geometry.attributes.position; if (!pos) return;
    const idx = o.geometry.index, n = idx ? idx.count : pos.count;
    const at = (i, out) => out.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = 0; i + 2 < n; i += 3) {
      at(i, va); at(i + 1, vb); at(i + 2, vc);
      const a = toW(va.clone()), b = toW(vb.clone()), c = toW(vc.clone());
      const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3), r = Math.max(mid.distanceTo(a), mid.distanceTo(b), mid.distanceTo(c));
      if (!anchors.some((p) => mid.distanceTo(p) <= 0.15 + r)) continue;
      tris.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, mid.x, mid.y, mid.z, r]);
    }
  });
  // Closest Point on Triangle (Ericson), con escalares para no reservar vectores por triángulo y consulta.
  const pointTri2 = (p, t) => {
    const ax = t[0], ay = t[1], az = t[2], abx = t[3] - ax, aby = t[4] - ay, abz = t[5] - az, acx = t[6] - ax, acy = t[7] - ay, acz = t[8] - az;
    const apx = p.x - ax, apy = p.y - ay, apz = p.z - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    let x = ax, y = ay, z = az;
    if (!(d1 <= 0 && d2 <= 0)) {
      const bpx = p.x - t[3], bpy = p.y - t[4], bpz = p.z - t[5], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { x = t[3]; y = t[4]; z = t[5]; }
      else {
        const vc0 = d1 * d4 - d3 * d2;
        if (vc0 <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); x = ax + abx * v; y = ay + aby * v; z = az + abz * v; }
        else {
          const cpx = p.x - t[6], cpy = p.y - t[7], cpz = p.z - t[8], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          if (d6 >= 0 && d5 <= d6) { x = t[6]; y = t[7]; z = t[8]; }
          else {
            const vb0 = d5 * d2 - d1 * d6;
            if (vb0 <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); x = ax + acx * w; y = ay + acy * w; z = az + acz * w; }
            else {
              const va0 = d3 * d6 - d5 * d4;
              if (va0 <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); x = t[3] + (t[6] - t[3]) * w; y = t[4] + (t[7] - t[4]) * w; z = t[5] + (t[8] - t[5]) * w; }
              else { const den = 1 / (va0 + vb0 + vc0), v = vb0 * den, w = vc0 * den; x = ax + abx * v + acx * w; y = ay + aby * v + acy * w; z = az + abz * v + acz * w; }
            }
          }
        }
      }
    }
    const dx = p.x - x, dy = p.y - y, dz = p.z - z; return dx * dx + dy * dy + dz * dz;
  };
  const meshDist = (w) => { let best = Infinity; for (const t of tris) { const dx = w.x - t[9], dy = w.y - t[10], dz = w.z - t[11], rr = Math.sqrt(best) + t[12]; if (dx * dx + dy * dy + dz * dz > rr * rr) continue; const d = pointTri2(w, t); if (Number.isFinite(d) && d < best) best = d; } return Math.sqrt(best); };
  const tipDist = (w) => Math.max(0, meshDist(w) - 0.008); // radio aproximado de la yema: 0,8 cm
  // Manos (v2: huesos; v1: grupos procedurales)
  const hands = { r: gun.arms.rightHand, l: gun.arms.leftHand };
  const isBone = !!hands.r?.fingers?.[0]?.[0]?.isBone;
  const wp = (o) => o.getWorldPosition(new V3());
  const handBone = (hand) => { let b = hand.fingers[0][0]; while (b && b.name !== "hand") b = b.parent; return b; };
  const sceneBones = (hb) => { let r = hb; while (r.parent && r.parent.isBone) r = r.parent; const o = {}; (r.parent ?? r).traverse((n) => { if (n.isBone) o[n.name] = n; }); return o; };
  const B = isBone ? { R: sceneBones(handBone(hands.r)), L: sceneBones(handBone(hands.l)) } : null;
  const palmOf = (hand, bones) => {
    if (isBone) { // centro de palma: entre los nudillos (centroide) y la muñeca
      const c = hand.fingers.map((ch) => wp(ch[0])).reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / 4);
      return c.lerp(wp(bones.hand), 0.45);
    }
    return wp(hand.g); // (v1: el origen del grupo ES el centro de la palma)
  };
  const tipOf = (hand, f) => {
    const ch = hand.fingers[f];
    if (isBone) { const a = wp(ch[1]), b = wp(ch[2]); const d = b.clone().sub(a), len = d.length() || 0.02; return b.add(d.normalize().multiplyScalar(len * 0.79)); }
    const out = [new V3(), new V3(), new V3()]; hand.tipWorlds(f, out); return out[2];
  };
  const thumbTip = (hand) => {
    if (isBone) { const a = wp(hand.thumb[1]), b = wp(hand.thumb[2]); const d = b.clone().sub(a), len = d.length() || 0.02; return b.add(d.normalize().multiplyScalar(len * 0.79)); }
    const out = [new V3(), new V3(), new V3()]; hand.tipWorlds(0, out, true); return out[2];
  };
  const deg = (v, a, b) => { const u = a.clone().sub(v), w = b.clone().sub(v); return Math.acos(Math.max(-1, Math.min(1, u.dot(w) / (u.length() * w.length() || 1e-9)))) * 180 / Math.PI; };
  // Objetivo de la mano de apoyo (misma cuenta que gun.updateHands)
  const supParam = (type, s, at = 0.5) => {
    if (s === "custom") return Math.min(1, Math.max(0, at));
    if (s !== "front" && s !== "frame") return null;
    return type === "smg" ? 0.1 : type === "bullpup" ? 0.8 : type === "sniper" ? 0.7 : type === "lmg" ? 0.5 : type === "shotgun" ? 0.6 : type === "rifle" ? 0.62 : 0.6;
  };
  const segAt = (seg, t) => {
    const u = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    const s = seg.fine && seg.fine.length >= 2 ? seg.fine : seg.samples;
    let i = 0; while (i + 1 < s.length - 1 && s[i + 1].t < u) i++;
    const a = s[i], b = s[Math.min(i + 1, s.length - 1)], f = a === b ? 0 : Math.min(1, Math.max(0, (u - a.t) / (b.t - a.t || 1)));
    const l = (x, y) => x + (y - x) * f;
    return new V3(l(a.center[0], b.center[0]), l(a.bottom, b.bottom), l(a.center[2], b.center[2]));
  };
  const h = m.handles, spec = gun.spec, hold = spec?.hold, type = spec?.type;
  const handgun = type === "pistol" || type === "revolver";
  const k = Math.min(1, Math.max(0, gun.aimT ?? 0));
  const twoHanded = !hold ? true : hold.stance !== "hip";
  const fin = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
  // (91) Igual que gun.ts: la empuñadura vertical fuera de alcance y la escopeta de dos cañones resuelven como `front`.
  const vFar = fin(h.anchors.vgrip) && !!h.supportSegment && h.anchors.vgrip.x - h.grip.x > 0.38;
  const doubleBarrel = spec?.archetype === "double";
  const norm = (s) => s === "vgrip" && (doubleBarrel || vFar) ? "front" : s;
  const sNow = (k > 0.5 ? norm(hold?.ads) : norm(hold?.hip)) ?? "front";
  // Mano derecha
  const palmR = palmOf(hands.r, B.R);
  const palmRw = toW(palmR);
  const tipsR = [0, 1, 2, 3].map((f) => toW(tipOf(hands.r, f)));
  const thR = toW(thumbTip(hands.r));
  const dPalmR = cm(Math.max(0, meshDist(palmRw) - 0.0115)); // del centro de palma a su superficie y de ahí al arma
  const tipsRcm = tipsR.map((t) => cm(tipDist(t)));
  const thRcm = cm(tipDist(thR));
  // Marco pedido por la sección frente al marco real de la mano (misma palma/dirección que la sonda 90).
  const frameR = gun.geoJob(m, 1, h.grip)?.frame ?? null;
  const knR = hands.r.fingers.map((ch) => toW(wp(ch[0]))), wristRw = toW(wp(B.R.hand));
  const centerR = knR.reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / 4);
  const realDirR = centerR.clone().sub(wristRw).normalize();
  const wantDirR = frameR ? new V3(0, 0, -1).applyQuaternion(frameR.orient) : null;
  const dirRdeg = wantDirR ? Math.round(Math.acos(Math.max(-1, Math.min(1, wantDirR.dot(realDirR)))) * 1800 / Math.PI) / 10 : null;
  const posRcm = frameR ? cm(palmRw.distanceTo(frameR.pos)) : null;
  // Encuadre de la mano derecha en pantalla (fracción del alto; para detectar manos «enormes» en primer plano)
  const pr = (p) => { const v = p.clone().project(vm); return [0.5 + v.x / 2, 0.5 - v.y / 2]; };
  const spanPts = isBone ? [...hands.r.fingers.map((ch) => wp(ch[0])), wp(B.R.hand)] : [wp(hands.r.g)];
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const p of spanPts) { const [sx, sy] = pr(p); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  // (x es fracción del ANCHO: a unidades de alto se pasa por W/H)
  // Objetivo y mano izquierda
  let target = null, tSrc = sNow;
  const t = supParam(type, sNow, hold?.at);
  if (t !== null && h.supportSegment && (!handgun || twoHanded)) {
    // Misma cuenta que gun.ts (`supportTargetAt`): recorte de 4 cm por detrás y 7,5 por delante en el segmento, tope de
    // alcance desde la empuñadura (28 cm; 36 en ametralladora; 45 en agarre libre) e interpolación con la tabla `fine`.
    // (bb98b7d quitó el deslizamiento de 2 cm de gun.ts; el medidor lo seguía aplicando y marcaba fallos falsos de palmaL.)
    const sg = h.supportSegment, x0 = sg.start[0], x1 = sg.end[0], len = x1 - x0 || 1;
    const lo = Math.min(x0 + 0.04, (x0 + x1) / 2);
    const hi = Math.max(lo, Math.min(x1 - 0.075, h.grip.x + (sNow === "custom" ? 0.45 : type === "lmg" ? 0.36 : 0.28)));
    const x = Math.min(hi, Math.max(lo, x0 + len * t));
    target = segAt(sg, (x - x0) / len);
    tSrc = `segmento(${sNow} t=${(+t).toFixed(2)})`;
  }
  else if (handgun && sNow === "grip" && twoHanded) { const st = m.sightY ?? h.charge.y; target = new V3(palmRw.x - 0.018, Math.min(palmRw.y - 0.032, st - 0.066), palmRw.z - 0.028); tSrc = "envuelve"; }
  else if (sNow === "custom") { const f = Math.min(1, Math.max(0, hold?.at ?? 0.5)), xA = h.grip.x + 0.07, xB = Math.min(m.muzzle.x - 0.04, h.grip.x + 0.42); target = new V3(xA + (xB - xA) * f, (h.anchors.front ?? h.support).y, 0); tSrc = "custom"; }
  else if (fin(h.anchors[sNow])) { target = h.anchors[sNow].clone(); tSrc = sNow; }
  else if (handgun && !twoHanded) { target = null; tSrc = "1 mano"; }
  else if (fin(h.support) && twoHanded) { target = h.support.clone(); tSrc = "support"; }
  const palmLw = toW(palmOf(hands.l, B.L));
  const tipsL = [0, 1, 2, 3].map((f) => toW(tipOf(hands.l, f)));
  const thL = toW(thumbTip(hands.l));
  const tipsLcm = tipsL.map((t2) => cm(tipDist(t2)));
  const thLcm = cm(tipDist(thL));
  const elbowL = B ? deg(wp(B.L.fore), wp(B.L.upper ?? B.L.root), wp(B.L.hand)) : null;
  const handScaleR = isBone ? B.R.hand.scale.x : hands.r.g.scale.x;
  return {
    pose: gun.aimT > 0.5 ? "ads" : "hip", hold: hold ? `${hold.variant}/${hold.hip}>${hold.ads}${hold.at != null ? "@" + (+hold.at).toFixed(2) : ""}` : null,
    palmR_grip_cm: dPalmR, palmR_anchor_cm: cm(palmRw.distanceTo(h.grip)), tipsR_cm: tipsRcm, thumbR_cm: thRcm, fingersR: tipsRcm.filter((d) => d < 1).length,
    wantDir_realDir_deg: dirRdeg, wantPos_realPalm_cm: posRcm,
    supportKind: tSrc, target: target ? [+target.x.toFixed(3), +target.y.toFixed(3), +target.z.toFixed(3)] : null,
    palmL_target_cm: target ? cm(palmLw.distanceTo(target)) : null, palmL_surface_cm: cm(Math.max(0, meshDist(palmLw) - 0.0115)),
    palmL_bore_cm: cm(m.muzzle.y - palmLw.y), // (positivo = palma bajo el eje del cañón)
    tipsL_cm: tipsLcm, thumbL_cm: thLcm, fingersL: tipsLcm.filter((d) => d < 1).length,
    elbowL_deg: elbowL === null ? null : Math.round(elbowL),
    spanR_pct: Math.round(Math.min(500, Math.max(y1 - y0, (x1 - x0) * W / H)) * 1000) / 10,
    depthR_cm: cm(-cam.worldToLocal(palmR.clone()).z), handScaleR: Math.round(handScaleR * 1000) / 1000,
  };
};

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
const GLB = arg("glb", ""); // sustituye los brazos por los GLB de otra carpeta (comparar versiones)
if (GLB) await page.route("**/brazo_v2_*.glb*", (r) => r.fulfill({ path: `${GLB}/${r.request().url().match(/brazo_v2_[LR].glb/)[0]}` }));
page.on("pageerror", (e) => console.error("[pageerror]", e.message));
await boot(page);
const results = [];
for (const spec of SPECS) {
  if (ONLY && !(`${spec.type} ${spec.name}`.toLowerCase().includes(ONLY))) continue;
  const slug = `${spec.name}`.replace(/[^A-Za-z0-9-]+/g, "_") + "_s" + spec.seed;
  await equip(page, spec);
  const row = { cls: spec.type, name: spec.name, seed: spec.seed, poses: {} };
  for (const pose of ["hip", "ads"]) {
    await page.evaluate(({ aim, steps }) => {
      const g = window.__game;
      g.debug.fire = false; g.debug.aim = aim;
      for (let i = 0; i < steps; i++) { g.debug.noDraw = i < steps - 1; g.step(1 / 60); } // (solo se pinta el último: g.step renderiza en modo manual)
    }, { aim: pose === "ads", steps: STEPS });
    const mm = await page.evaluate(MEASURE, { W, H });
    if (DEBUG) {
      const fits = await page.evaluate(() => {
        const gun = window.__game.gun;
        const gf = gun.gripFits;
        const out = { size: gf?.size ?? null, keys: gf ? [...gf.keys()] : null, fits: {} };
        if (gf) for (const [k, v] of gf) out.fits[k] = { hand: v.hand === gun.arms.rightHand ? "R" : v.hand === gun.arms.leftHand ? "L" : "?", phal: v.fit?.phal?.map((a) => a ? a.map((x) => +x.toFixed(2)) : null), thumb: v.fit?.thumbPhal?.map((x) => +x.toFixed(2)) };
        return out;
      });
      console.log("  [fits]", JSON.stringify(fits));
    }
    row.poses[pose] = mm;
    await mkdir(OUT, { recursive: true });
    await page.screenshot({ path: path.join(OUT, `${spec.type}_${slug}_${pose}.png`) });
    console.log(`${spec.type} ${spec.name} [${pose}] palmaR↔sup ${mm?.palmR_grip_cm} cm dedosR ${mm?.fingersR}/4 dir ${mm?.wantDir_realDir_deg ?? "—"}° palma ${mm?.wantPos_realPalm_cm ?? "—"} cm | apoyo ${mm?.supportKind} palmaL ${mm?.palmL_target_cm ?? "—"} cm dedosL ${mm?.fingersL}/4 codo ${mm?.elbowL_deg ?? "—"}°`);
  }
  results.push(row);
}
await browser.close();
const okRow = (mm) => {
  if (!mm) return false;
  const r = mm.palmR_grip_cm <= 1.5 && mm.fingersR >= 3;
  const l = mm.palmL_target_cm === null || (mm.palmL_target_cm <= 1.5 && mm.fingersL >= 3 && mm.elbowL_deg !== null && mm.elbowL_deg >= 95 && mm.elbowL_deg <= 150);
  return r && l;
};
let md = `# gripcheck${TAG} — agarres por arma (encargo 89)\n\nMedido en el sistema del arma. Umbrales: palma ≤1,5 cm del objetivo, ≥3 dedos con punta a <1 cm de la malla, codo izquierdo 95–150°.\nColumnas: palmaR↔emp (cm) | dedosR | palmaL↔apoyo (cm) | dedosL | codo L | encuadre mano R (% alto) | veredicto.\n\n| arma | pose | palmaR↔emp | dedosR | palmaL↔apoyo | dedosL | codo L | span R | veredicto |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const r of results) for (const pose of ["hip", "ads"]) {
  const mm = r.poses[pose];
  md += `| ${r.cls} ${r.name} | ${pose} | ${mm ? mm.palmR_grip_cm : "—"} | ${mm ? mm.fingersR : "—"}/4 | ${mm && mm.palmL_target_cm !== null ? mm.palmL_target_cm : "—"} | ${mm ? mm.fingersL : "—"}/4 | ${mm && mm.elbowL_deg !== null ? mm.elbowL_deg + "°" : "—"} | ${mm ? mm.spanR_pct : "—"}% | ${okRow(mm) ? "OK" : "FALLA"} |\n`;
}
// Comparación antes/después (--merge _antes)
if (MERGE) {
  try {
    const prev = JSON.parse(await readFile(path.join(OUT, `gripcheck${MERGE}.json`), "utf8"));
    const key = (r) => `${r.cls}|${r.name}|${r.seed}`;
    const old = new Map(prev.map((r) => [key(r), r]));
    md += `\n## Antes → después\n\n| arma | pose | palmaR↔emp | dedosR | palmaL↔apoyo | dedosL | codo L | span R | veredicto |\n|---|---|---|---|---|---|---|---|---|\n`;
    for (const r of results) for (const pose of ["hip", "ads"]) {
      const o = old.get(key(r))?.poses?.[pose], n = r.poses[pose];
      const fmt = (v, suffix = "") => v === null || v === undefined ? "—" : v + suffix;
      md += `| ${r.cls} ${r.name} | ${pose} | ${fmt(o?.palmR_grip_cm)}→${fmt(n?.palmR_grip_cm)} | ${fmt(o?.fingersR)}/4→${fmt(n?.fingersR)}/4 | ${fmt(o?.palmL_target_cm)}→${fmt(n?.palmL_target_cm)} | ${fmt(o?.fingersL)}/4→${fmt(n?.fingersL)}/4 | ${fmt(o?.elbowL_deg, "°")}→${fmt(n?.elbowL_deg, "°")} | ${fmt(o?.spanR_pct, "%")}→${fmt(n?.spanR_pct, "%")} | ${okRow(o) ? "OK" : "FALLA"}→${okRow(n) ? "OK" : "FALLA"} |\n`;
    }
  } catch (e) { console.error("[merge] sin antes:", e.message); }
}
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, `gripcheck${TAG}.json`), JSON.stringify(results, null, 1));
await writeFile(path.join(OUT, `gripcheck${TAG}.md`), md);
console.log(`hecho: ${results.length} armas → ${path.join(OUT, `gripcheck${TAG}.json`)} y .md`);
