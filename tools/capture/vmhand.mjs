// Sonda de manos/brazos del viewmodel (encargo 16-12, paso 2). Mide EN JUEGO con la cámara real (vmCam):
// largo de mano (muñeca→punta del corazón, con la punta extrapolada como en HandV2), ancho de nudillos, caja en
// pantalla (puntos óseos + 12 mm de partes blandas), lo más ALTO visible del antebrazo y la distancia de muñeca y
// nudillos al ancla de empuñadura del arma. En cadera y apuntando.
// Uso: node tools/capture/vmhand.mjs [--tipos ...] [--url http://[::1]:5173/]
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://[::1]:5173/");
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon").split(",");
const GW = Number(arg("gw", "1280")), GH = Number(arg("gh", "720"));

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: GW, height: GH } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* */ }
  g.newGame?.(); // (el flujo de carga necesita fotogramas: con `manual` puesto ya, el juego se queda en `title` y
  // `gun.update` ignora `debug.aim` → la medida de ADS salía falsa; 16-12 paso 3)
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

const semillas = await p.evaluate(({ tipos }) => {
  const g = window.__game, out = {};
  for (const t of tipos) for (let s = 1; s < 6000; s++) {
    try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { out[t] = { sd: s, nombre: w.name, spec: w }; break; } } catch { /* */ }
  }
  return out;
}, { tipos: TIPOS });

const HAND = (side) => {
  const g = window.__game;
  const vm = g.gun.camera.children.find((o) => o.isPerspectiveCamera);
  g.gun.camera.updateMatrixWorld(true); vm.updateMatrixWorld(true);
  vm.matrixWorldInverse.copy(vm.matrixWorld).invert(); vm.updateProjectionMatrix();
  const arm = side === "R" ? g.gun.arms?.right : g.gun.arms?.left;
  if (!arm) return { error: "sin brazo" };
  if (!arm.b) return { v1: true };
  const V = g.gun.camera.position.constructor;
  const scr = (v) => { const q = v.clone().project(vm); return [0.5 + q.x / 2, 0.5 - q.y / 2]; };
  const wp = (o) => o.getWorldPosition(new V());
  const H = arm.hand, B = arm.b;
  const wrist = wp(B.hand);
  const knuckles = [0, 1, 2, 3].map((f) => wp(H.fingers[f][0]));
  const tips = [0, 1, 2, 3].map((f) => { const a = wp(H.fingers[f][1]), c = wp(H.fingers[f][2]); return c.clone().addScaledVector(c.clone().sub(a).normalize(), a.distanceTo(c) * 0.395); });
  const tTip = (() => { const a = wp(H.thumb[1]), c = wp(H.thumb[2]); return c.clone().addScaledVector(c.clone().sub(a).normalize(), a.distanceTo(c) * 0.79); })();
  const elbow = wp(B.fore);
  // profundidad (m) de muñeca y codo respecto a la cámara del viewmodel: manda sobre lo grande que sale la mano
  // en pantalla (tamaño angular = tamaño / profundidad). Con el fit nuevo, si la empuñadura se queda a 0,3 m la
  // mano ocupa un tercio del cuadro (queja original).
  const dep = (v) => -v.clone().applyMatrix4(vm.matrixWorldInverse).z;
  const dWr = +dep(wrist).toFixed(3), dEl = +dep(elbow).toFixed(3);
  const len = wrist.distanceTo(tips[1]); // muñeca → punta del corazón
  const kn = Math.max(...knuckles.map((a) => Math.max(...knuckles.map((c) => a.distanceTo(c)))));
  const thumbOut = Math.max(...tips.concat(tTip, ...knuckles).map((x) => wrist.distanceTo(x)));
  // caja en pantalla de la mano (huesos + 12 mm de partes blandas hacia fuera del centro)
  const c0 = wrist.clone().add(knuckles[1]).multiplyScalar(0.5);
  const bb = { x0: 1, x1: 0, y0: 1, y1: 0 };
  for (const pt of [wrist, ...knuckles, ...tips, tTip]) {
    const s = scr(pt.clone().add(pt.clone().sub(c0).normalize().multiplyScalar(0.012)));
    bb.x0 = Math.min(bb.x0, s[0]); bb.x1 = Math.max(bb.x1, s[0]); bb.y0 = Math.min(bb.y0, s[1]); bb.y1 = Math.max(bb.y1, s[1]);
  }
  // antebrazo: lo más alto visible (y mínima; null = fuera de cuadro). 12 muestras codo→muñeca.
  let foreTop = 9, foreVis = false;
  for (let i = 0; i <= 12; i++) {
    const s = scr(elbow.clone().lerp(wrist, i / 12));
    if (s[0] >= 0 && s[0] <= 1 && s[1] >= 0 && s[1] <= 1) { foreVis = true; foreTop = Math.min(foreTop, s[1]); }
  }
  const m = g.gun.model;
  let dW = null, dK = null;
  if (m) {
    const gw = new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z).applyMatrix4(m.group.matrixWorld);
    dW = +wrist.distanceTo(gw).toFixed(3);
    dK = +(knuckles.reduce((a, q) => a.add(q), new V()).divideScalar(4).distanceTo(gw)).toFixed(3);
  }
  return {
    handScale: +B.hand.scale.x.toFixed(3),
    len: +len.toFixed(3), kn: +kn.toFixed(3), reach: +thumbOut.toFixed(3),
    scr: [+bb.x0.toFixed(3), +bb.y0.toFixed(3), +bb.x1.toFixed(3), +bb.y1.toFixed(3)],
    scrWH: [+((bb.x1 - bb.x0) * 100).toFixed(1), +((bb.y1 - bb.y0) * 100).toFixed(1)],
    foreTop: foreVis ? +foreTop.toFixed(3) : null,
    el: scr(elbow).map((n) => +n.toFixed(3)),
    dWr, dEl,
    dW, dK,
  };
};

for (const t of TIPOS) {
  const s = semillas[t];
  if (!s) { console.log(`${t}: sin semilla`); continue; }
  await p.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    g.debug.noDraw = true;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
    g.debug.aim = false;
    for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
  }, s.spec);
  const hipR = await p.evaluate(HAND, "R"), hipL = await p.evaluate(HAND, "L");
  await p.evaluate(async () => { window.__game.debug.aim = true; for (let i = 0; i < 150; i++) { if (window.__game.player?.vel) window.__game.player.vel.set(0, 0, 0); window.__game.step(1 / 60); } });
  const adsR = await p.evaluate(HAND, "R"), adsL = await p.evaluate(HAND, "L");
  await p.evaluate(() => { window.__game.debug.aim = false; for (let i = 0; i < 40; i++) { if (window.__game.player?.vel) window.__game.player.vel.set(0, 0, 0); window.__game.step(1 / 60); } });
  console.log(`${t} (${s.nombre})`);
  console.log(`${t} HIP R ${JSON.stringify(hipR)}`);
  console.log(`${t} HIP L ${JSON.stringify(hipL)}`);
  console.log(`${t} ADS R ${JSON.stringify(adsR)}`);
  console.log(`${t} ADS L ${JSON.stringify(adsL)}`);
}
console.log("ERRORES:", errs.length, errs.slice(0, 4).join(" || "));
await b.close();
