// ¿Tapan las manos la mira al apuntar? Para cada arma pinta el fotograma con y sin brazos y cuenta los píxeles que cambian
// en la zona de la mira (centro, de -8% a +5% de alto) y por encima del horizonte de la mira.
// «arma» = cuánto tapa el arma sola (sin brazos) justo encima del punto de mira, donde debería verse el blanco.
//   node tools/relevo/miras-tapadas.mjs <url> --tipo pistol --desde 0 --n 20 [--ids x-k-lark-22,...]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf("--" + k); return i >= 0 ? A[i + 1] : d; };
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200))); await p.routeWebSocket(/.*/, () => {});
await p.goto(A[0], { timeout: 90000 }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 60000 });
await p.evaluate(() => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05; for (let i = 0; i < 30; i++) g.step(1 / 60); });
const tipo = arg("tipo", "pistol"), d = +arg("desde", 0), n = +arg("n", 20);
for (let i = d; i < d + n && process.uptime() < 95; i++) {
  const r = await p.evaluate(async ({ s, tipo }) => {
    const g = window.__game, gun = g.gun, spec = g.gen.generate(s, tipo), it = { uid: 800000 + s, spec, ammo: spec.stats.cargador }, src = g.gfx?.renderer?.domElement ?? g.renderer?.domElement ?? document.querySelector("canvas");
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; gun.pending = null; gun.holsterT = 0; gun.model = null; g.debug.aim = false; await gun.equip(it, true); for (let k = 0; k < 400 && !gun.model; k++) await new Promise((q) => setTimeout(q, 20));
    const go = (t) => { for (let k = 0; k < t * 60; k++) g.step(1 / 60); }; go(1.4); g.debug.aim = true; go(0.8);
    const foto = () => { g.debug.noDraw = false; g.step(1e-5); g.debug.noDraw = true; const c = document.createElement("canvas"); c.width = 240; c.height = 135; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0, 240, 135); return x.getImageData(0, 0, 240, 135).data; };
    const a = foto(), G = gun.arms.group, y = G.position.y; const pad = G.parent; pad.remove(G); const c = foto(); pad.add(G); const an = gun.anchor, v0 = an.visible, pa = an.parent; pa.remove(an); const z = foto(); pa.add(an); an.visible = v0; let arma = 0; for (let v = 58; v < 67; v++) for (let u = 113; u < 127; u++) { const q = (v * 240 + u) * 4; if (Math.abs(c[q] - z[q]) + Math.abs(c[q + 1] - z[q + 1]) + Math.abs(c[q + 2] - z[q + 2]) >= 45) arma++; }
    let cen = 0, tot = 0, alto = 135; for (let v = 0; v < 135; v++) for (let u = 0; u < 240; u++) { const q = (v * 240 + u) * 4; if (Math.abs(a[q] - c[q]) + Math.abs(a[q + 1] - c[q + 1]) + Math.abs(a[q + 2] - c[q + 2]) < 45) continue; tot++; if (v < alto && Math.abs(u - 120) < 14) alto = v; if (Math.abs(u - 120) < 14 && v > 57 && v < 80) cen++; }
    return [s, spec.name, spec.parts[0].from, gun.sight, "centro", (cen / (27 * 22) * 100).toFixed(0) + "%", "borde", ((alto / 135 - .5) * 100).toFixed(0), "arma", (arma / 126 * 100).toFixed(0) + "%"].join(" ");
  }, { s: i * 7 + 3, tipo }); console.log(r);
}
await b.close();
