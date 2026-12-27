// node tools/relevo/prueba-armas.mjs <url> [tipos] [semillas por tipo=20] [desde=1] : coge armas del sorteo real y las usa (disparar, apuntar, recargar a medias y en vacío,
// inspeccionar, golpear, cambiar), sin dibujar. Avisa de errores, de recargas que no acaban, de disparos que no salen y de posiciones imposibles.
// EFECTOS=L (o A, B) recorre en su lugar todos los efectos de ese nivel, cada uno en `semillas` armas de cada clase que lo admite.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, tipos = "pistol,revolver,smg,rifle,bullpup,shotgun,sniper,lmg", n = "20", desde = "1"] = process.argv.slice(2), t0 = Date.now();
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 90000 });
await p.evaluate(() => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; for (let i = 0; i < 30; i++) g.step(1 / 60); });
let malas = 0; const nivel = process.env.EFECTOS;
const defs = nivel ? await p.evaluate(async (L) => { const M = await import("/src/weapons/effects.ts"); return M.EFFECT_DEFS.filter((e) => L.includes(e.tier)).map((e) => ({ id: e.id, tier: e.tier, only: e.only ?? null })); }, nivel) : [null];
for (const t of tipos.split(",")) for (const ef of defs) if (!ef?.only || ef.only.includes(t)) for (let k = 0; k < +n; k++) {
  const r = await p.evaluate(async ({ t, s, ef }) => {
    const g = window.__game, gun = g.gun, D = g.debug, mal = []; let spec; try { spec = g.gen.generate(s, t); } catch (e) { return `${t} ${s} generar: ${e.message}`; }
    if (ef) spec.effects = [{ id: ef.id, tier: ef.tier }]; const cap = spec.stats.cargador, it = { uid: 9e5 + s, spec, ammo: cap }, paso = (seg, fin) => { for (let i = 0; i < seg * 30; i++) { g.step(1 / 30); g.php.value = g.php.max; if (fin?.()) return true; } return false; };
    const prueba = (que, f) => { try { const m = f(); if (m) mal.push(`${que}: ${m}`); } catch (e) { mal.push(`${que}: ERROR ${e.message.slice(0, 90)}`); gun.reloadT = 0; } D.fire = D.aim = false; const v = gun.viewmodel; v.updateMatrixWorld(true); let nan = false; v.traverse((o) => { if (!Number.isFinite(o.matrixWorld.elements[12] + o.matrixWorld.elements[0])) nan = true; }); if (nan) mal.push(`${que}: posición imposible`); };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0; gun.pending = null; gun.holsterT = 0; gun.reloadT = 0; gun.model = null;
    try { await gun.equip(it, true); for (let i = 0; i < 500 && !gun.model; i++) await new Promise((q) => setTimeout(q, 10)); } catch (e) { return `${t} ${s} montar: ${e.message}`; } if (!gun.model) return `${t} ${s} ${spec.parts[0].from}: no se monta`;
    prueba("sacar", () => { paso(1.5); }); prueba("disparar", () => { const a = it.ammo; D.fire = true; const ok = paso(2, () => it.ammo < a) || ef?.id === "suncore"; D.fire = false; paso(0.6); return ok ? "" : "no sale el tiro"; });
    prueba("apuntar", () => { D.aim = true; paso(0.7); const x = gun.aimT; D.aim = false; paso(0.4); return x > 0.95 ? "" : `se queda en ${x.toFixed(2)}`; });
    for (const am of [Math.max(1, Math.floor(cap / 2)), 0]) if (cap > am) prueba(am ? "recarga a medias" : "recarga en vacío", () => { it.ammo = am; gun.startReload(); const ok = paso(14, () => it.ammo > am && gun.reloadT <= 0); paso(0.4); return ok ? "" : `no acaba (${it.ammo}/${cap}, quedan ${gun.reloadT.toFixed(1)} s)`; });
    prueba("inspeccionar", () => { gun.inspectT = 2.6; paso(2.8); }); prueba("golpear", () => { gun.melee?.(); paso(1); });
    return mal.length ? `${t} ${s} ${spec.name} ${spec.parts[0].from} [${spec.effects.map((e) => e.id).join()}] ${mal.join(" · ")}` : "";
  }, { t, s: +desde + k * 17 + (ef ? defs.indexOf(ef) * 5 : 0), ef }).catch((e) => `${t} ${k}: ${e.message.slice(0, 160)}`);
  if (r) { malas++; console.log(r); } if (k === +n - 1 && ef === defs.at(-1)) console.log(`${Math.round((Date.now() - t0) / 1000)}s ${t}: ${+n * defs.length} armas`);
}
console.log(malas ? `${malas} armas con fallos` : "sin fallos"); await b.close();
