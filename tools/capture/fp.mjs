// Hoja de primera persona: solo la vista del juego, en grande, por arma y pose (cadera, apuntando, disparando, recargando).
// Uso: node tools/capture/fp.mjs --armas rifle:3,pistol:7 [--poses cadera,mira,recarga@0.4] [--url …] [--w 960 --h 470] [--cols 2] [--out fp.png]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const W = +arg("w", 960), H = +arg("h", 470), COLS = +arg("cols", 2), OUT = arg("out", "fp.png");
const armas = arg("armas", "rifle:3").split(",").map((s) => { const [type, seed] = s.split(":"); return { type, seed: +seed }; }), poses = arg("poses", "cadera,mira").split(",");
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
const out = [];
for (const a of armas) for (const pose of poses) {
  const r = await p.evaluate(async ({ a, pose, nueva }) => {
    const g = window.__game, G = g.gun, c = g.renderer.domElement; g.debug.fire = false; g.debug.noDraw = true;
    if (nueva) {
      const spec = g.gen.generate(a.seed, a.type), it = { uid: 700000 + (Math.random() * 1e5 | 0), spec, ammo: spec.stats.cargador };
      g.debug.aim = false; g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; G.pending = null; G.holsterT = 0; G.model = null;
      await G.equip(it, true); for (let i = 0; i < 400 && !G.model; i++) await new Promise((r) => setTimeout(r, 25));
      for (let i = 0; i < 150; i++) g.step(1 / 60);
    }
    const [id, at] = pose.split("@"); g.debug.aim = id === "mira" || id === "disparo-mira";
    for (let n = 0; n < 1600 && (n < 70 || G.clearJob || G.clearWait < 30); n++) g.step(1 / 60);
    if (id === "recarga") { G.item.ammo = 1; G.startReload(); const T = G.reloadT; for (let i = 0; i < 900 && G.reloadT > T * (1 - (+at || 0.4)); i++) g.step(1 / 60); }
    if (id.startsWith("disparo")) { g.debug.fire = true; for (let i = 0; i < 4; i++) g.step(1 / 60); g.debug.fire = false; }
    g.debug.noDraw = false; g.step(1 / 60); const url = c.toDataURL("image/jpeg", 0.93); g.debug.noDraw = true;
    if (id === "recarga") for (let i = 0; i < 900 && G.reloadT > 0; i++) g.step(1 / 60);
    return { url, t: `${a.type} ${a.seed} · ${G.spec.name} · ${pose}` };
  }, { a, pose, nueva: pose === poses[0] });
  out.push(r);
}
const q = await b.newPage({ viewport: { width: W * COLS, height: 400 } });
await q.setContent(`<body style="margin:0;background:#15171a;color:#dde;font:14px sans-serif;display:grid;grid-template-columns:repeat(${COLS},${W}px)">${out.map((o) => `<div><div style="padding:3px 6px">${o.t}</div><img src="${o.url}" width="${W}" height="${H}" style="display:block"></div>`).join("")}</body>`);
await q.screenshot({ path: OUT, fullPage: true }); await b.close();
