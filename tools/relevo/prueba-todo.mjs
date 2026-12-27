// node tools/relevo/prueba-todo.mjs <url> [que=enemigos,supers,aparatos,granadas] [filtro] : usa uno a uno todos los enemigos (pelear, encajar, morir), súperes,
// aparatos y granadas del juego, sin dibujar. Avisa de errores (también los que el juego se traga), de enemigos que no se mueven ni atacan, que no mueren,
// de objetos que se quedan en la escena al acabar y de posiciones imposibles.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, que = "enemigos,supers,aparatos,granadas", filtro = ""] = process.argv.slice(2), t0 = Date.now(); let vistos = [];
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 480, height: 270 } });
p.on("pageerror", (e) => vistos.push(e.message.slice(0, 200))); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load|WebSocket|net::/.test(m.text())) vistos.push(m.text().slice(0, 260)); });
await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 90000 });
await p.evaluate(() => {
  const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true;
  const V = g.player.pos.constructor, T = window.__T = { V, dano: 0 };
  T.paso = (s, f) => { for (let i = 0; i < s * 30; i++) { if (g.state !== "play") g.state = "play"; g.step(1 / 30); if (g.php.value < g.php.max) { T.dano += g.php.max - g.php.value; g.php.value = g.php.max; } if (f?.()) return true; } return false; };
  T.pon = () => { g.player.pos.set(0, 0, 4); g.player.yaw = Math.PI; g.player.pitch = -0.04; };
  T.nan = () => { let r = ""; g.scene.traverse((o) => { if (!r && !Number.isFinite(o.position.x + o.position.y + o.position.z + o.quaternion.x + o.scale.x)) r = o.name || o.type; }); return r; };
  T.limpia = () => { g.waves.stop?.(); for (const d of [...g.waves.list]) if (d.alive) d.damage(1e7, null, false, d.center); T.paso(6); };
  T.cuenta = () => { let n = 0; g.scene.traverse(() => n++); return n; }; T.pon(); T.paso(1);
});
const lista = { enemigos: () => p.evaluate(async () => Object.keys((await import("/src/game/dummies.ts")).KINDS)), supers: () => p.evaluate(async () => Object.keys((await import("/src/game/supers.ts")).SUPERS)),
  aparatos: () => p.evaluate(async () => (await import("/src/game/gadgets.ts")).GADGET_KIND_LIST), granadas: () => p.evaluate(async () => (await import("/src/game/grenades.ts")).GRENADE_KIND_LIST) };
let malos = 0;
for (const q of que.split(",")) { const L = (await lista[q]()).filter((k) => k[0] !== "_").filter((k) => !filtro || filtro.split("+").includes(k)); for (const k of L) { vistos = []; const r = await p.evaluate(async ({ q, k }) => {
  const g = window.__game, T = window.__T, mal = []; T.pon(); const antes = T.cuenta(); let nota = "";
  const espera = async () => { for (let i = 0; i < 8; i++) { T.paso(0.04); await new Promise((r) => setTimeout(r, 40)); } };
  try {
    if (q === "enemigos") {
      const d = g.waves.spawnAt(k, new T.V(1, 0, 14)); if (!d) return { r: "no aparece" }; await espera(); const p0 = d.group.position.clone(), h0 = d.hp ?? d.health; T.dano = 0; let mov = 0;
      T.paso(14, () => { T.pon(); mov = Math.max(mov, d.group.position.distanceTo(p0)); return !d.alive; }); if (T.nan()) mal.push("posición imposible en " + T.nan());
      nota = `se mueve ${mov.toFixed(1)} m, hace ${Math.round(T.dano)} de daño`; if (mov < 0.3 && !T.dano) mal.push("ni se mueve ni ataca");
      if (d.alive) { d.damage((h0 || 100) * 0.3, null, false, d.center); T.paso(1); for (let i = 0; i < 40 && d.alive; i++) { d.damage(1e6, null, false, d.center); T.paso(0.3); } if (d.alive) mal.push("no muere"); }
      T.paso(6);
    } else {
      const e = [g.waves.spawnAt("cyberrifle", new T.V(0, 0, 12)), g.waves.spawnAt("cybershotgun", new T.V(2, 0, 15))].filter(Boolean); await espera(); let h = 0; const v0 = e.map((d) => d.hp ?? d.health);
      if (q === "supers") { g.sfx.cast(k); T.paso(40, () => { h++; return h > 30 && !g.sfx.casting && !g.sfx.busy; }); nota = `dura ${(h / 30).toFixed(1)} s`; if (g.sfx.busy || g.sfx.casting) mal.push("no acaba en 40 s"); }
      if (q === "aparatos") { const s = g.makeGadget(7, k); g.inv.gadget = s; const ok = /^(rturret|recon|rcar|rcbomb|bombcar)$/.test(k) || !g.gadgets.use ? g.remote.start(s, g.player.pos, g.player.yaw) : g.gadgets.use(s) || g.remote.start?.(s, g.player.pos, g.player.yaw); if (!ok) mal.push("no se puede usar"); T.paso(12); g.remote.clear?.(); T.paso(30); }
      if (q === "granadas") { const { makeGrenade, isGadgetGrenade } = await import("/src/game/grenades.ts"), s = makeGrenade(7, k); g.inv.grenade = s; nota = isGadgetGrenade(k) ? "aparato" : ""; const o = g.camera.getWorldPosition(new T.V()), di = g.camera.getWorldDirection(new T.V()); if (isGadgetGrenade(k)) { const { gadgetSpecForGrenade } = await import("/src/game/gadgets.ts"); if (!g.gadgets.use(gadgetSpecForGrenade(s))) mal.push("no se puede usar"); } else g.nades.throw(s, o.addScaledVector(di, 0.5), di.setY(di.y + 0.12)); T.paso(14); }
      nota += ` · daño a los dos ${e.map((d, i) => (d.alive ? Math.round(v0[i] - (d.hp ?? d.health)) : "muerto")).join("/")}`; if (T.nan()) mal.push("posición imposible en " + T.nan());
    }
  } catch (e) { mal.push("ERROR " + (e.stack || e.message).slice(0, 260)); }
  T.limpia(); await new Promise((r) => setTimeout(r, 30)); const queda = T.cuenta() - antes; return { r: mal.join(" · "), nota, queda };
}, { q, k }).catch((e) => ({ r: "ROTO " + e.message.slice(0, 200) })); const E = [...new Set(vistos)]; if (r.r || E.length) malos++; console.log(`${r.r || E.length ? "✗" : "·"} ${q} ${k}: ${r.nota ?? ""}${r.queda ? ` · quedan ${r.queda} objetos` : ""} ${r.r} ${E.join(" | ")}`); }
  console.log(`${Math.round((Date.now() - t0) / 1000)}s ${q}: ${L.length}`); }
console.log(malos ? `${malos} con fallos` : "sin fallos"); await b.close();
