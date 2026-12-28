// Hoja de armas en primera persona: una fila por arma y una columna por momento.
//   node tools/relevo/hojarmas.mjs <url> <salida.jpg> --tipo pistol [--desde 0] [--n 8] [--semillas 3,10]
//        [--momentos reposo,ads,tiro,adstiro:.03,rec:.15,rec:.3,vac:.8,insp:.5] [--ancho 960 --alto 470] [--zona .25,.2,1,1] [--celda 300]
//        --cuerpos x-k-cobb-500,x-t-zorro busca en el sorteo la primera arma con cada cuerpo
// Las armas salen del sorteo real: --desde/--n eligen el tramo; --semillas 3,10 las fija.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(process.cwd() + "/x.js")("playwright");
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf("--" + k); return i >= 0 ? A[i + 1] : d; };
const [url, out] = A, W = +arg("ancho", 960), H = +arg("alto", 470);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 200)));
await p.routeWebSocket(/.*/, () => {}); // (sin recarga en caliente: editar mientras captura no la corta)
await p.goto(url, { timeout: 90000 }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 60000 });
const sel = await p.evaluate(({ tipo, semillas, desde, n, cuerpos }) => {
  const g = window.__game, m = (window.__m = new Map()); if (cuerpos) { const f = new Set(cuerpos), BT = g.gen.byType, todo = BT.get(tipo); for (const id of cuerpos) { BT.set(tipo, todo.filter((q) => q.id === id)); for (let s = 3; s < 300; s += 7) { const w = g.gen.generate(s, tipo); if (w.parts[0].from === id) { m.set(`${s} ${w.name} ${id}`, w); f.delete(id); break; } } } BT.set(tipo, todo); for (let s = 3; 0;) { const w = g.gen.generate(s, tipo); if (f.delete(w.parts[0].from)) m.set(`${s} ${w.name} ${w.parts[0].from}`, w); } return [...m.keys()]; } for (const s of semillas ?? Array.from({ length: n }, (_, i) => (desde + i) * 7 + 3)) { const w = g.gen.generate(s, tipo); m.set(`${s} ${w.name} ${w.parts[0].from}`, w); } return [...m.keys()];
}, { tipo: arg("tipo", "pistol"), semillas: arg("semillas", "")?.split(",").filter(Boolean).map(Number).length ? arg("semillas").split(",").map(Number) : null, desde: +arg("desde", 0), n: +arg("n", 8), cuerpos: arg("cuerpos")?.split(",") });
console.log("sel", Math.round(process.uptime()), sel.join("|")); await p.evaluate(() => { const g = window.__game; g.gun.prewarm = null; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05; for (let i = 0; i < 30; i++) g.step(1 / 60); });
console.log("listo", Math.round(process.uptime())); const mom = arg("momentos", "reposo,ads,tiro,rec:.12,rec:.28,rec:.45,rec:.62,rec:.8,vac:.82,vac:.92").split(","), Z = arg("zona", ".22,.12,1,1").split(",").map(Number), C = +arg("celda", 230);
const data = await p.evaluate(async ({ sel, mom, Z, C, W, H }) => {
  const g = window.__game, ch = Math.round(C * ((Z[3] - Z[1]) * H) / ((Z[2] - Z[0]) * W)), cv = document.createElement("canvas"); cv.width = C * mom.length; cv.height = (ch + 14) * sel.length; const c = cv.getContext("2d"); c.fillStyle = "#111"; c.fillRect(0, 0, cv.width, cv.height); c.font = "11px sans-serif";
  const src = g.gfx?.renderer?.domElement ?? g.renderer?.domElement ?? document.querySelector("canvas"), go = (t, draw) => { const n = Math.max(1, Math.round(t * 60)); for (let i = 0; i < n; i++) { g.debug.noDraw = !(draw && i === n - 1); g.step(1 / 60); } };
  for (let r = 0; r < sel.length; r++) {
    const spec = window.__m.get(sel[r]), it = { uid: 700000 + r, spec, ammo: spec.stats.cargador }; g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; const gun = g.gun; gun.pending = null; gun.holsterT = 0; gun.model = null; g.debug.fire = g.debug.aim = false;
    const T0 = performance.now(); await gun.equip(it, true); for (let i = 0; i < 400 && !gun.model; i++) await new Promise((q) => setTimeout(q, 5)); (window.__t ??= []).push(sel[r] + " " + Math.round(performance.now() - T0) + " ms"); go(1.6);
    for (let k = 0; k < mom.length; k++) {
      const [a, f] = mom[k].split(":"), q = +(f ?? 0); g.debug.fire = g.debug.aim = false; gun.inspectT = 0; gun.reloadT = 0; it.ammo = spec.stats.cargador; go(0.7);
      if (a === "reposo") go(0.02, 1); else if (a === "abierta") { it.ammo = 0; gun.reloadT = 0; go(0.05 + q, 1); } else if (a === "abiertaads") { g.debug.aim = true; go(0.6); it.ammo = 0; gun.reloadT = 0; go(0.05, 1); } else if (a === "ads") { g.debug.aim = true; go(0.8, 1); } else if (a === "tiro" || a === "adstiro") { if (a === "adstiro") { g.debug.aim = true; go(0.6); } g.debug.fire = true; go(0.017); g.debug.fire = false; go(0.034 + q, 1); }
      else if (a === "rec" || a === "vac") { it.ammo = a === "vac" ? 0 : Math.max(1, Math.floor(spec.stats.cargador / 3)); gun.startReload(); go(gun.reloadDur * q, 1); } else if (a === "insp") { gun.inspectT = 2.6; go(2.6 * q, 1); } else if (a === "saca") { gun.equipT = gun.equipDur; go(gun.equipDur * q, 1); }
      c.drawImage(src, Z[0] * src.width, Z[1] * src.height, (Z[2] - Z[0]) * src.width, (Z[3] - Z[1]) * src.height, k * C, r * (ch + 14) + 14, C, ch); c.fillStyle = "#fd8"; c.fillText((k ? "" : sel[r] + " ") + mom[k], k * C + 3, r * (ch + 14) + 11);
    }
  }
  return cv.toDataURL("image/jpeg", 0.88);
}, { sel, mom, Z, C, W, H });
writeFileSync(out, Buffer.from(data.split(",")[1], "base64")); console.log((await p.evaluate(() => window.__t)).join("\n")); console.log(Math.round(process.uptime()) + "s hecho", sel.join(" ")); await b.close();
