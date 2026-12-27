// node tools/relevo/coste-niveles.mjs <url> [niveles=1..10] [calidad=high] [etapa=1] : llamadas de dibujo y triángulos de cada nivel, mirando en ocho direcciones desde
// un punto de cada zona transitable (rejilla de 6 m). Dice la media, el peor punto y qué objetos pesan más allí.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, nivs = "1,2,3,4,5,6,7,8,9,10", cal = "high", et = "1"] = process.argv.slice(2);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 320, height: 160 } }); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.addInitScript((q) => { try { localStorage.setItem("pg-settings", JSON.stringify({ quality: q })); } catch {} }, cal); await p.routeWebSocket(/.*/, () => {});
await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 90000 });
await p.evaluate((et) => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.debug.manual = true; g.debug.noDraw = true; g.newGame(); g.start.close(); g.state = "play"; for (let n = 1; n <= 10; n++) g.camp.levels[`e${et}-l${n}`] = { done: true, stars: 1 }; }, et);
for (const n of nivs.split(",")) {
  await p.evaluate((id) => { const g = window.__game; g.state = "play"; window.__ok = false; Promise.resolve(g.startCampaign(id, 7)).then(() => { window.__ok = true; }); }, `e${et}-l${n}`);
  try { await p.waitForFunction(() => window.__ok && window.__game.raid.active && !window.__game.loading.active, null, { timeout: 90000 }); } catch { console.log(`${et}-${n} no arranca`); continue; }
  console.log(await p.evaluate(async (nom) => {
    const g = window.__game, L = g.raid.lugar, red = L?.red, V = g.player.pos.constructor, pts = new Map(), info = g.renderer.info, R = []; if (!red) return `${nom}: sin red de paso`;
    for (let i = 0; i < red.px.length; i++) { const k = `${Math.round(red.px[i] / 6)},${Math.round(red.pz[i] / 6)},${Math.round(red.py[i] / 3)}`; if (!pts.has(k)) pts.set(k, new V(red.px[i] + L.h.O.x, red.py[i], red.pz[i] + L.h.O.z)); }
    const auto = info.autoReset; info.autoReset = false; let peor = { c: 0 };
    for (const q of pts.values()) for (let a = 0; a < 4; a++) { for (let i = 0; i < 2; i++) { g.state = "play"; g.php.value = g.php.max; g.player.pos.copy(q); g.player.yaw = a * Math.PI / 2; g.player.pitch = 0; g.debug.noDraw = !i; if (i) info.reset(); g.step(1 / 60); } const c = info.render.calls, t = info.render.triangles; R.push([c, t]); if (c > peor.c) peor = { c, t, q: q.toArray().map((x) => +x.toFixed(1)), a }; }
    info.autoReset = auto; g.debug.noDraw = true; const m = (i) => Math.round(R.reduce((s, r) => s + r[i], 0) / R.length), M = (i) => Math.max(...R.map((r) => r[i]));
    return `${nom}: ${pts.size} puntos · llamadas media ${m(0)} peor ${M(0)} · triángulos media ${Math.round(m(1) / 1000)}k peor ${Math.round(M(1) / 1000)}k · peor en ${peor.q} hacia ${peor.a * 90}°`;
  }, `${et}-${n}`));
}
await b.close();
