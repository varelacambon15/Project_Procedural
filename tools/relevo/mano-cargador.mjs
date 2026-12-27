// node tools/relevo/mano-cargador.mjs <url> [tipos] [semillas=250] [aviso cm=5] : un arma por cuerpo y tipo de cargador; recarga y mide a qué distancia queda la mano izquierda
// del cargador en los momentos en que debería tenerlo cogido (sacar, meter). Si no llega, el cargador sale o entra solo.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, tipos = "rifle,smg,bullpup,lmg,shotgun,sniper,pistol", n = "250", av = "5"] = process.argv.slice(2), t0 = Date.now();
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 90000 });
await p.evaluate(() => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; for (let i = 0; i < 30; i++) g.step(1 / 60); });
for (const t of tipos.split(",")) {
  const L = await p.evaluate(({ t, n }) => { const g = window.__game, m = (window.__c = new Map()); for (let s = 1; s < n * 7; s += 7) { let w; try { w = g.gen.generate(s, t); } catch { continue; } const f = w.parts[0].from, k = f.startsWith("p") ? `${f.split("-").slice(0, 2).join("-")}/${w.tweaks?.long?.feed.kind ?? w.tweaks?.pistol?.mag.kind ?? ""}` : f; if (!m.has(k)) m.set(k, [s, w]); } return [...m.keys()]; }, { t, n: +n });
  let mal = 0;
  for (const id of L) {
    const r = await p.evaluate(async (id) => {
      const g = window.__game, T = g.THREE, gun = g.gun, [s, spec] = window.__c.get(id), it = { uid: 7e5 + Math.floor(Math.random() * 1e5), spec, ammo: spec.stats.cargador }; g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; g.debug.aim = g.debug.fire = false; gun.pending = null; gun.holsterT = 0; gun.reloadT = 0; gun.model = null;
      await gun.equip(it, true); for (let i = 0; i < 400 && !gun.model; i++) await new Promise((q) => setTimeout(q, 10)); if (!gun.model || !gun.mag) return null; for (let i = 0; i < 50; i++) g.step(1 / 30);
      it.ammo = 1; gun.startReload(); const st = gun.anim.reloadOverride?.style; if (st && st !== "mag") return null; let peor = 0, cuando = 0, ks = null; const w = new T.Vector3(), q = new T.Vector3();
      for (let i = 0; i < 400 && gun.reloadT > 0; i++) { g.step(1 / 60); if (!gun.mag?.object.visible || !["hand", "well"].includes(gun.keyMagPrev)) continue; const k = gun.keyed; if (!k) continue; const l = k.track.left; let j = 0; while (j < l.length - 2 && l[j + 1].t <= k.t) j++; const cog = (v) => v.at === "mag" || v.at === "magwell"; if (!cog(l[j].v) || !cog(l[j + 1].v)) continue; ks = 1;
        gun.model.group.updateWorldMatrix(true, true); { const H = gun.arms.leftHand, m = H.fingers[1][0]; m.getWorldPosition(w); w.lerp(H.thumb[0].getWorldPosition(new T.Vector3()), 0.4); }; gun.model.group.localToWorld(q.copy(gun.model.handles.magwell).add(gun.mag.object.position).sub(gun.mag.base)); const d = w.distanceTo(q); if (d > peor) { peor = d; cuando = k.t; } }
      return ks ? [peor * 100, cuando, s] : null;
    }, id).catch((e) => { console.log(id, e.message.slice(0, 160)); return null; });
    if (r && r[0] > +av) { mal++; console.log(`  ${t} ${r[2]} ${id}: ${r[0].toFixed(1)} cm al ${(r[1] * 100).toFixed(0)}%`); }
  }
  console.log(`${Math.round((Date.now() - t0) / 1000)}s ${t}: ${mal} de ${L.length}`);
}
await b.close();
