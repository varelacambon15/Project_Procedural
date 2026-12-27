// node tools/relevo/hueco-al-apuntar.mjs <url> [tipos] [semillas=400] : un arma por cuerpo; apunta y dispara, y mide qué parte de la pantalla enseña el INTERIOR del modelo
// (caras vistas por detrás porque la cámara está dentro) y qué parte del centro (cruz de la mira hacia abajo) tapa el arma.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, tipos = "rifle,bullpup,smg,shotgun,sniper,lmg,pistol,revolver", n = "400"] = process.argv.slice(2), t0 = Date.now();
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 90000 });
await p.evaluate(() => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; g.player.pos.set(0, 0, 6); for (let i = 0; i < 30; i++) g.step(1 / 60); });
for (const t of tipos.split(",")) {
  const L = await p.evaluate(({ t, n }) => { const g = window.__game, m = (window.__c = new Map()); for (let s = 1; s < n * 7; s += 7) { let w; try { w = g.gen.generate(s, t); } catch { continue; } if (w.optic || w.parts[0].from.startsWith("p")) continue; if (!m.has(w.parts[0].from)) m.set(w.parts[0].from, w); } return [...m.keys()]; }, { t, n: +n });
  let mal = 0;
  for (const id of L) {
    const r = await p.evaluate(async (id) => {
      const g = window.__game, T = g.THREE, gun = g.gun, spec = window.__c.get(id), it = { uid: 7e5 + Math.floor(Math.random() * 1e5), spec, ammo: spec.stats.cargador }; g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; g.debug.aim = g.debug.fire = false; gun.pending = null; gun.holsterT = 0; gun.reloadT = 0; gun.model = null; await gun.equip(it, true); for (let i = 0; i < 400 && !gun.model; i++) await new Promise((q) => setTimeout(q, 10)); if (!gun.model) return null; for (let i = 0; i < 60; i++) g.step(1 / 30);
      const cam = g.camera.children.find((q) => q.isPerspectiveCamera), rc = new T.Raycaster(); rc.layers.enableAll();
      const mide = () => { const ms = []; gun.model.group.updateWorldMatrix(true, true); cam.updateWorldMatrix(true, false); (function v(o) { if (!o.visible) return; if (o.isMesh && !o.material.transparent) ms.push(o); o.children.forEach(v); })(gun.model.group); let d = 0, c = 0; const N = 24, M = 14; for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { rc.setFromCamera(new T.Vector2(((i + 0.5) / N) * 2 - 1, 1 - ((j + 0.5) / M) * 2), cam); rc.near = 0.02; rc.far = 3; const old = ms.map((m) => m.material.side); ms.forEach((m) => { m.material.side = T.DoubleSide; }); const h = rc.intersectObjects(ms, false)[0]; ms.forEach((m, k) => { m.material.side = old[k]; }); if (!h) continue; c++; if (h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(rc.ray.direction) > 0.02) d++; } return [d / (N * M), c / (N * M)]; };
      g.debug.aim = true; for (let i = 0; i < 45; i++) g.step(1 / 60); const q = mide(); g.debug.fire = true; g.step(1 / 60); g.debug.fire = false; let peor = 0; for (let i = 0; i < 5; i++) { g.step(1 / 60); peor = Math.max(peor, mide()[0]); } g.debug.aim = false; return [q[0], q[1], peor, gun.sight];
    }, id).catch((e) => { console.log(id, e.message.slice(0, 120)); return null; });
    if (r && (r[0] > 0.02 || r[2] > 0.03 || r[1] > 0.36)) { mal++; console.log(`  ${t} ${id} (${r[3]}): interior ${(r[0] * 100).toFixed(0)}% · al disparar ${(r[2] * 100).toFixed(0)}% · tapa ${(r[1] * 100).toFixed(0)}%`); }
  }
  console.log(`${Math.round((Date.now() - t0) / 1000)}s ${t}: ${mal} de ${L.length}`);
}
await b.close();
