import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const S = process.env.SALIDA ?? ".", b = await chromium.launch({ args: ["--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), err = []; p.on("pageerror", (e) => err.push(e.message));
await p.addInitScript(() => { try { const k = "pg-settings"; localStorage.setItem(k, JSON.stringify({ ...(JSON.parse(localStorage.getItem(k) || "{}")), quality: "low", lang: "es" })); } catch {} });
await p.goto(process.argv[2] ?? "http://localhost:5312/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__game?.startTorre, null, { timeout: 50000 });
const est = () => p.evaluate(() => { const g = window.__game, m = g.torre.mods; return { planta: g.torre.run?.floor, mods: [...m.tengo], cad: g.gun.perks.rate, mag: g.gun.magCap, perf: g.gun.perks.pierce, vel: +g.player.speedMult.toFixed(3), vidaMax: g.php?.max, fg: g.torre.run?.fragments }; });
await p.evaluate(() => { const g = window.__game; g.newGame(); g.start.close(); g.setSetting("quality", "low"); g.setSetting("lang", "es"); g.debug.noDraw = true; g.startTorre(20261225); }); await p.waitForFunction(() => window.__game.torre.active && window.__game.torre.bajada, null, { timeout: 40000 }); await p.waitForTimeout(2500); console.log("inicio", JSON.stringify(await est()));
await p.evaluate(() => window.__game.openTorre()); await p.waitForTimeout(600); await p.screenshot({ path: `${S}/mu/mod1.png` });
console.log("cartas", await p.evaluate(() => [...document.querySelectorAll("[data-tomod]")].map((x) => x.dataset.tomod + "/" + x.dataset.r).join(" ")));
await p.evaluate(() => { document.querySelector("[data-tomod]").click(); }); await p.waitForFunction(() => window.__game.torre.run.floor === 2 && window.__game.torre.bajada, null, { timeout: 40000 }); await p.waitForTimeout(1500); console.log("planta 2", JSON.stringify(await est()));
// el resto, a mano: varios módulos y sinergia para ver la lista
await p.evaluate(() => { const m = window.__game.torre.mods; for (const i of ["martillo", "cargador", "cargador", "perfora", "gatillo", "firma", "hambre", "ultima"]) m.coge(i); window.__game.openTorre(); }); await p.waitForTimeout(500); await p.screenshot({ path: `${S}/mu/mod2.png` });
await p.setViewportSize({ width: 960, height: 470 }); await p.waitForTimeout(300); await p.screenshot({ path: `${S}/mu/mod3.png` });
await p.evaluate(() => { document.querySelector("[data-tomod]").click(); }); await p.waitForFunction(() => window.__game.torre.run.floor === 3 && window.__game.torre.bajada, null, { timeout: 40000 }); await p.waitForTimeout(1200); console.log("planta 3", JSON.stringify(await est()));
console.log("errores", err); await b.close();
