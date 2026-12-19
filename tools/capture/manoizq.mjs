// Sonda: posición de la mano izquierda en coordenadas del arma antes/durante/después de inspeccionar y recargar.
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const URLA = process.argv[2] ?? "http://127.0.0.1:5262/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(() => { const g = window.__game; try { g.setSetting("quality", "low"); } catch {} g.newGame?.(); });
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => { await p.evaluate(() => { try { window.__game.start.close(); } catch {} window.__game.state = "play"; }); });
await p.evaluate(() => { const g = window.__game; g.debug.manual = true; g.debug.noDraw = true; if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; } });
const out = await p.evaluate(async () => {
  const g = window.__game, u = g.gun, res = {};
  const find = (type, pred, max = 20000) => { for (let s = 1; s < max; s++) { try { const w = g.gen.generate(s, type, "comun"); if (w?.parts?.[0]?.from && pred(w)) return w; } catch {} } return null; };
  const cands = {
    escopetaCargador: find("shotgun", (w) => (w.parts ?? []).some((q) => q.role === "magazine"), 3000),
    pistola: find("pistol", () => true),
    rifle: find("rifle", () => true),
  };
  const step = (n) => { for (let i = 0; i < n; i++) { g.player?.vel?.set(0, 0, 0); g.step(1 / 60); } };
  const hand = () => { const m = u.model; m.group.updateMatrixWorld(true); const v = u.arms.leftHand.fingers[1][0].getWorldPosition(new m.group.position.constructor()); m.group.worldToLocal(v); const r = u.arms.rightHand.fingers[1][0].getWorldPosition(new m.group.position.constructor()); m.group.worldToLocal(r); return { L: [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)], R: [+r.x.toFixed(3), +r.y.toFixed(3), +r.z.toFixed(3)] }; };
  for (const [k, spec] of Object.entries(cands)) {
    if (!spec) { res[k] = "no encontrada"; continue; }
    const it = { uid: 800000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; u.pending = null; u.holsterT = 0; u.model = null;
    await u.equip(it, true); for (let i = 0; i < 600 && !u.model; i++) await new Promise((r) => setTimeout(r, 20));
    step(240); await new Promise((r) => setTimeout(r, 600)); step(120); // (deja que terminen los trabajos de holgura)
    const mags = u.model.parts.filter((q) => q.role === "magazine").length;
    const r0 = hand();
    u.inspectT = (u.constructor.INSPECT_DUR ?? 3); step(Math.round((u.constructor.INSPECT_DUR ?? 3) * 30)); const rIns = hand(); const insp = [rIns.L]; for (const f of [0.25, 0.25]) { step(Math.round((u.constructor.INSPECT_DUR ?? 3) * 60 * f)); insp.push(hand().L); }
    step(Math.round((u.constructor.INSPECT_DUR ?? 3) * 30) + 90); await new Promise((r) => setTimeout(r, 600)); step(120); const r1 = hand();
    it.ammo = 0; u.startReload(); const estilo = u.anim.reloadOverride?.style ?? "pista"; const fases = (u.anim.reloadOverride?.phases ?? []).map((q) => q[0] + ":" + q[1].toFixed(2)).join(" "); const RD = Math.round((u.reloadDur ?? 2) * 60); const rec = []; for (const f of [0.15, 0.5, 0.9, 0.97]) { step(Math.round(RD * f) - (rec.length ? Math.round(RD * [0.15,0.5,0.9,0.97][rec.length-1]) : 0)); rec.push(hand().L); } step(RD + 120); await new Promise((r) => setTimeout(r, 600)); step(120); const r2 = hand();
    res[k] = { estilo, fases, nombre: spec.name, arch: spec.archetype, mags, reposo: r0, inspeccionando: rIns, insp, trasInspeccion: r1, trasRecarga: r2, recarga: rec, sup: u.model.handles?.support ? "si" : "no" };
  }
  return res;
});
console.log(JSON.stringify(out, null, 1)); console.log("errs", errs.slice(0, 3));
await b.close();
