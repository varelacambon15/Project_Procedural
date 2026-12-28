// Hoja de agarres en primera persona: por arma, la vista del juego (cadera y apuntando) y tres vistas de una cámara auxiliar
// alrededor de las manos (izquierda, derecha y desde abajo), que es donde se ve si los dedos tocan, flotan o atraviesan.
// Requisitos: servidor de desarrollo en marcha y Playwright.
// Uso: node tools/capture/agarres.mjs --armas rifle:3,pistol:7 [--url http://127.0.0.1:5199/] [--out agarres.png] [--w 480 --h 270] [--solo cadera]
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(process.cwd() + "/x.js")("playwright");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const W = +arg("w", 480), H = +arg("h", 270), OUT = arg("out", "agarres.png");
const armas = arg("armas", "rifle:3").split(",").map((s) => { const [type, seed, base] = s.split(":"); return { type, seed: +seed, base }; });
const poses = arg("solo", "") ? [arg("solo")] : ["cadera", "mira"];
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on("pageerror", (e) => console.error("[página]", e.message.slice(0, 200)));
await p.goto(arg("url", "http://127.0.0.1:5199/"));
await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 }); await p.waitForTimeout(1500);
await p.evaluate(() => {
  const g = window.__game; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true;
  const st = document.createElement("style"); st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}"; document.head.appendChild(st);
  g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05; for (let i = 0; i < 30; i++) g.step(1 / 60);
});
const filas = [];
for (const a of armas) {
  const info = await p.evaluate(async (a) => {
    const g = window.__game, spec = g.gen.generate(a.seed, a.type);
    if (a.base) { for (const q of spec.parts) q.from = a.base; if (spec.tweaks) { spec.tweaks.light = null; spec.tweaks.device = null; } } const it = { uid: 700000 + (Math.random() * 1e5 | 0), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true); for (let i = 0; i < 400 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 25));
    g.debug.fire = false; g.debug.aim = false; for (let i = 0; i < 150; i++) g.step(1 / 60);
    return { name: spec.name, base: spec.parts[0].from, layout: spec.layout, hold: spec.hold ? `${spec.hold.variant ?? ""}/${spec.hold.hip}>${spec.hold.ads}` : "—" };
  }, a);
  const imgs = [];
  for (const pose of poses) {
    imgs.push(...await p.evaluate(({ mira }) => {
      const g = window.__game, c = g.renderer.domElement, out = []; g.debug.aim = mira;
      // (el ajuste de dedos se calcula a trozos: se espera a que esté el de las dos manos)
      let n = 0; for (; n < 1600 && (n < 90 || g.gun.clearJob || g.gun.clearWait < 30); n++) g.step(1 / 60);
      window.__pasos = n; g.debug.noDraw = false; g.step(1 / 60);
      out.push(c.toDataURL("image/jpeg", 0.92)); g.debug.noDraw = true;
      const gun = g.gun, m = gun.model, cam = gun.camera, vm = cam.children.find((x) => x.isPerspectiveCamera), V = cam.position.constructor;
      cam.updateMatrixWorld(true); m.group.updateMatrixWorld(true);
      const e = m.handles.grip, s = m.handles.anchors.front ?? m.handles.support, corto = /pistol|revolver/.test(gun.spec.type), xs = corto ? 0.02 : Math.min(0.24, Math.max(0.1, s.x - e.x)) / 2;
      const C = new V(e.x + xs, e.y + (corto ? -0.01 : 0.01), 0), D = corto ? 0.3 : 0.56, aux = vm.clone(false), sc = g.scene, r = g.renderer, bg = sc.background, fog = sc.fog;
      let luz = null; sc.traverse((o) => { if (o.isLight && !luz) luz = o; }); sc.fog = null; sc.background = new luz.color.constructor(0.42, 0.45, 0.48); aux.near = 0.02; aux.far = 5; aux.fov = 42; aux.updateProjectionMatrix();
      for (const d of [[0.25, 0.12, -1], [0.25, 0.12, 1], [0.35, -1, -0.45]]) { // izquierda, derecha, desde abajo (espacio del arma)
        const P = m.group.localToWorld(C.clone().add(new V(...d).normalize().multiplyScalar(D))), T = m.group.localToWorld(C.clone()); aux.position.copy(P); aux.up.copy(new V(0, 1, 0).transformDirection(m.group.matrixWorld)); aux.lookAt(T); aux.updateMatrixWorld(true);
        const ac = r.autoClear; r.setRenderTarget(null); r.autoClear = true; r.render(sc, aux); r.autoClear = ac; out.push(c.toDataURL("image/jpeg", 0.92)); }
      sc.background = bg; sc.fog = fog;
      return out;
    }, { mira: pose === "mira" })); info.pasos = [...(info.pasos ?? []), await p.evaluate(() => window.__pasos)];
  }
  filas.push({ info, imgs });
}
// Hoja: una fila por arma y pose
const q = await b.newPage({ viewport: { width: W * 5 + 24, height: 400 } });
await q.setContent(`<body style="margin:0;background:#15171a;color:#dde;font:13px sans-serif">${filas.map(({ info: n, imgs }, i) => poses.map((po, j) => `<div style="padding:4px 6px"><b>${armas[i].type} ${armas[i].seed}</b> · ${n.name} · ${n.base} · ${n.layout} · agarre ${n.hold} · ${po}</div><div style="display:flex">${imgs.slice(j * 4, j * 4 + 4).map((u) => `<img src="${u}" width="${W}" height="${H}">`).join("")}</div>`).join("")).join("")}</body>`);
await q.setViewportSize({ width: W * 4, height: 400 }); await q.screenshot({ path: OUT, fullPage: true });
await b.close(); console.log(filas.map((f, i) => `${armas[i].type}:${armas[i].seed} ${f.info.name} ${f.info.base} ${f.info.hold} pasos ${f.info.pasos}`).join("\n"));
