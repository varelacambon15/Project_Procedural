// Sonda de AGARRES v2 (encargo 09, 16-12 noche). v1 medía solapes de cajas y distancias 3D; para el defecto que
// señaló el jugador («la mano es un bloque marrón sin dedos legibles») lo que importa es si los cuatro dedos se
// DISTINGUEN EN PANTALLA. Criterio usado: para cada par de dedos contiguos, la distancia entre sus ejes a la altura
// de la falange media, en píxeles, menos los radios proyectados de ambos (Ø 26,2 / 26,8 / 25,0 / 22,2 mm del GLB,
// leídos de .delegaciones/blender/equipo/brazos_v2.py). hueco < 0 = las dos mallas se solapan en proyección: se leen
// como un bloque. Se mide también la yema (punta) con el mismo criterio, el tamaño aparente del dedo, la caja de la
// mano en pantalla, si el antebrazo (codo→muñeca) cruza el centro del cuadro y el solape de la caja de la mano con
// la caja de SU pieza de agarre (mm, criterio del director 5-15 mm).
// Uso: node vmagarre2.mjs --url http://localhost:5173/ [--tipos rifle,lmg] [--gw 1024]
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://localhost:5173/");
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon").split(",");
const GW = Number(arg("gw", "1024")), GH = Number(arg("gh", "576"));
// --k=1 fuerza la escala del viewmodel tras asentar la pose: sirve para separar de qué viene el defecto, del tamaño
// que le da el encuadre por caja a la empuñadura (mano desproporcionada) o del cierre de los dedos.
const KFORZ = arg("k", "") === "" ? null : Number(arg("k", "1"));
// --png <carpeta> --etiqueta antes|despues: además de medir, vuelca una captura limpia (sin HUD) por familia, a
// --gw de ancho y la misma cámara reposada de la medición, para la revisión del director.
const PNG = arg("png", "");
const ETI = arg("etiqueta", "despues");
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
await p.evaluate(({ sinHud }) => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
  // (las capturas van sin HUD: lo que se revisa es el agarre; la métrica numérica no necesita tapar nada)
  if (sinHud) { const st = document.createElement("style"); st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}"; document.head.appendChild(st); }
}, { sinHud: !!PNG });
const semillas = await p.evaluate(({ tipos }) => {
  const g = window.__game, out = {};
  for (const t of tipos) for (let s = 1; s < 6000; s++) {
    try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { out[t] = { sd: s, nombre: w.name, spec: w }; break; } } catch { /* */ }
  }
  return out;
}, { tipos: TIPOS });

await p.evaluate(() => {
  window.__AGR2 = (side, GW, GH, DIAM) => {
    const g = window.__game, m = g.gun.model;
    const arm = side > 0 ? g.gun.arms.right : g.gun.arms.left;
    const HV = arm?.hand;
    if (!m || !HV?.fingers) return { side, error: "sin mano v2" };
    m.group.updateMatrixWorld(true); g.gun.arms.group.updateMatrixWorld(true);
    const V = g.gun.camera.position.constructor;
    const P = (o) => o.getWorldPosition(new V());
    const cadenas = HV.fingers.map((ch) => ch.filter(Boolean));
    const nudos = cadenas.flat().map(P);
    const thumb = (HV.thumb || []).filter(Boolean);
    const huesos = [...nudos, ...thumb.map(P)];
    // Huesos del brazo (codo `fore` y muñeca `hand` del GLB) para la diagonal: codo→muñeca cruza el centro del cuadro.
    const skel = arm.b || {};
    const codo = skel.fore, mun = skel.hand;
    const cam = g.gun.camera, vm = cam.children.find((o) => o.isPerspectiveCamera);
    cam.updateMatrixWorld(true); vm.updateMatrixWorld(true);
    vm.matrixWorldInverse.copy(vm.matrixWorld).invert();
    const depth = (v) => -v.clone().applyMatrix4(vm.matrixWorldInverse).z;
    const scr = (v) => { const s = v.clone().project(vm); return [(0.5 + s.x / 2) * GW, (0.5 - s.y / 2) * GH]; };
    const pxPorMm = (v) => { const d = depth(v); if (!(d > vm.near)) return null; return GH / (2 * Math.tan((vm.fov * Math.PI) / 360) * d * 1000); };
    const mid = cadenas.map((ch) => P(ch[1]).lerp(P(ch[2]), 0.5)); // falange media
    const tip = cadenas.map((ch) => P(ch[ch.length - 1]));
    // (diagnóstico de ejes locales) `largo`: dónde está la 2ª falange en el marco del MCP (qué eje local es el del
    //  dedo). `vecino`: dirección al nudillo del dedo siguiente en el mismo marco (qué eje local es el del ancho).
    //  Hace falta para saber si `qz` de `poseFinger` abre o tuerce y por qué eje afinar la malla.
    const ejes = cadenas.map((ch, f) => {
      const q = ch[0].quaternion.clone().invert();
      const loco = (v) => v.clone().applyQuaternion(q);
      const largo = loco(ch[1].position).toArray().map((x) => +x.toFixed(3));
      const otro = cadenas[f + 1] || cadenas[f - 1];
      const dir = otro ? loco(otro[0].position.clone().sub(ch[0].position)).normalize().toArray().map((x) => +x.toFixed(2)) : null;
      return { largo, vecino: dir };
    });
    const par = (arr, f) => {
      const out = [];
      for (let i = 0; i < 3; i++) {
        const a = arr[i], bx = arr[i + 1], ra = DIAM[i] / 2, rb = DIAM[i + 1] / 2;
        const ka = pxPorMm(a), kb = pxPorMm(bx);
        if (!ka || !kb) { out.push(null); continue; }
        const [ax, ay] = scr(a), [bx2, by2] = scr(bx);
        const dpx = Math.hypot(ax - bx2, ay - by2);
        out.push({ d: Math.round(dpx), r: [Math.round(ra * ka * 2), Math.round(rb * kb * 2)], hueco: Math.round(dpx - (ra * ka + rb * kb)) });
      }
      return out;
    };
    // Caja de la mano y cruce del centro; el antebrazo codo→muñeca cruza x=GW/2 por encima del borde inferior.
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const v of huesos) { if (!(depth(v) > vm.near)) continue; const [sx, sy] = scr(v); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    let brazoCentro = null;
    if (codo && mun) {
      const A = scr(P(codo)), Bp = scr(P(mun));
      const t = (GW / 2 - A[0]) / (Bp[0] - A[0] || 1e-6);
      brazoCentro = t > 0 && t < 1 ? Math.round(A[1] + (Bp[1] - A[1]) * t) : null;
    }
    // Su pieza de agarre y el solape de cajas (mm).
    const roles = side > 0 ? ["trigger", "grip"] : ["grip", "forend"];
    let pieza = null;
    for (const r of roles) { pieza = m.parts.find((x) => x.role === r); if (pieza) break; }
    const bb = (fn) => { const o = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; fn((v) => { for (let a = 0; a < 3; a++) { o.lo[a] = Math.min(o.lo[a], v.getComponent(a)); o.hi[a] = Math.max(o.hi[a], v.getComponent(a)); } }); return o; };
    const hBox = bb((cb) => huesos.forEach(cb));
    for (let a = 0; a < 3; a++) { hBox.lo[a] -= 0.008; hBox.hi[a] += 0.008; }
    const gBox = pieza ? bb((cb) => { pieza.object.updateMatrixWorld(true); pieza.object.traverse((o) => { const pos = o.isMesh ? o.geometry?.attributes?.position : null; if (!pos) return; const t = new V(); for (let i = 0; i < pos.count; i++) cb(t.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)); }); }) : null;
    const ov = gBox ? hBox.lo.map((lo, a) => Math.round((Math.min(hBox.hi[a], gBox.hi[a]) - Math.max(lo, gBox.lo[a])) * 1000)) : null;
    return {
      pieza: pieza ? String(pieza.role || pieza.object?.name).slice(0, 14) : "SIN",
      ov, huecoMedias: par(mid, 0), huecoPuntas: par(tip, 0), ejes,
      // (diagnóstico del abanico) los `ang[3]` que salió de la resolución del agarre (cache de `clearGrip`): 0 = el
      //  abanico no se aplicó en ese dedo (descartado por las guardas o porque no separaba).
      fan: ((g.gun.clearApplied || {})[side > 0 ? "R" : "L"]?.phal || []).map((a) => +((a[3] ?? 0)).toFixed(2)),
      anchoDedoPx: mid.map((v) => { const k = pxPorMm(v); return k ? Math.round(DIAM[mid.indexOf(v)] * k) : null; }),
      altoManoPx: y1 > y0 ? Math.round(y1 - y0) : null, anchoManoPx: x1 > x0 ? Math.round(x1 - x0) : null,
      centroMano: x1 > x0 ? [Math.round((x0 + x1) / 2), Math.round((y0 + y1) / 2)] : null,
      brazoCruzaCentroY: brazoCentro, scrMano: x1 > x0 ? [Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1)] : null,
    };
  };
});

for (const t of TIPOS) {
  const s = semillas[t];
  if (!s) { console.log(`${t} SIN SEMILLA`); continue; }
  const med = await p.evaluate(async ({ spec, GW, GH, kf, pintar }) => {
    const g = window.__game;
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null; g.debug.noDraw = true; g.debug.aim = false;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
    for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
    const kFit = Math.round(g.gun.vmScale * 100) / 100;
    if (kf && g.gun.vmBoxFit) {
      // (el encuadre por caja sigue mandando: se le cambia el objetivo de escala y se reasienta la pose y el agarre)
      g.gun.vmBoxFit = { ...g.gun.vmBoxFit, k: kf };
      for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
    }
    const DIAM = [26.2, 26.8, 25.0, 22.2];
    const R = window.__AGR2(1, GW, GH, DIAM);
    const L = window.__AGR2(-1, GW, GH, DIAM);
    // (la medición ya está hecha: a partir de aquí se pinta, y `noDraw` se suelta solo en el último paso
    //  porque `g.step` es quien renderiza en modo manual; sin esto el canvas queda congelado y todas las
    //  capturas salen idénticas)
    if (pintar) for (let i = 0; i < 4; i++) { g.debug.noDraw = i < 3; if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
    return { R, L, k: g.gun.vmScale, kFit };
  }, { spec: s.spec, GW, GH, kf: KFORZ, pintar: !!PNG });
  if (PNG) { const path = await import("node:path"); await p.waitForTimeout(400); await p.screenshot({ path: path.join(PNG, `${t}-${ETI}.png`) }); }
  const hh = (o) => (o?.huecoMedias || []).map((x) => (x ? x.hueco : "?")).join("/");
  const hp = (o) => (o?.huecoPuntas || []).map((x) => (x ? x.hueco : "?")).join("/");
  const ej = (o) => JSON.stringify(o?.ejes || null);
  console.log(`EJES ${t} R ${ej(med.R)} L ${ej(med.L)}`);
  const kk = `k${(+med.k).toFixed(2)}(fit ${(+med.kFit).toFixed(2)})`;
  console.log(`A2 ${t} ${kk} R medios[${hh(med.R)}] puntas[${hp(med.R)}] fan=${JSON.stringify(med.R?.fan)} ov=${JSON.stringify(med.R?.ov)} manoPx ${med.R?.anchoManoPx}x${med.R?.altoManoPx} dedoPx=${JSON.stringify(med.R?.anchoDedoPx)} brazoY=${med.R?.brazoCruzaCentroY} scr=${JSON.stringify(med.R?.scrMano)}`);
  console.log(`A2 ${t} ${kk} L medios[${hh(med.L)}] puntas[${hp(med.L)}] fan=${JSON.stringify(med.L?.fan)} ov=${JSON.stringify(med.L?.ov)} manoPx ${med.L?.anchoManoPx}x${med.L?.altoManoPx} dedoPx=${JSON.stringify(med.L?.anchoDedoPx)} brazoY=${med.L?.brazoCruzaCentroY} scr=${JSON.stringify(med.L?.scrMano)}`);
}
await b.close();
console.log("A2-FIN");
