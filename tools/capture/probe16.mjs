// Sonda de diagnóstico para el arnés de armas (medir, no adivinar).
// Uso (en la raíz del repo): node tools/capture/probe16.mjs [url]  → vuelca C:/Users/varel/AppData/Local/Temp/probe16.json
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const URLA = process.argv[2] ?? "http://127.0.0.1:5199/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrs = [];
p.on("pageerror", (e) => pageErrs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(3000);
const out = await p.evaluate(async () => {
  const g = window.__game, r = {};
  const ok = (f) => { try { return f(); } catch (e) { return { __err: String(e).slice(0, 160) }; } };
  r.state = g.state;
  // import desde la página (vite sirve TS)
  const ge = await import("/src/weapons/generator.ts").catch((e) => ({ __err: String(e).slice(0, 160) }));
  r.RAR = ge && ge.RARITIES ? ge.RARITIES.map((x) => x.id) : String(ge?.__err ?? "sin RARITIES");
  r.tiposOk = {};
  const TIPOS = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "launcher", "flamethrower", "lmg", "harpoon"];
  for (const t of TIPOS) {
    let sd = 0, name = null, err = null;
    for (let s = 1; s < 4000; s++) { try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { sd = s; name = w.name; break; } } catch (e) { err = String(e).slice(0, 90); } }
    r.tiposOk[t] = { sd, name, err };
  }
  // rarezas sobre un tipo
  r.rarTest = {};
  for (const rar of (Array.isArray(r.RAR) ? r.RAR : ["comun", "rara", "epica", "legendaria"])) {
    r.rarTest[rar] = ok(() => { const w = g.gen.generate(7, "pistol", rar); return { nombre: w.name, raridad: w.rarity?.id ?? w.rarity }; });
  }
  // estructura de brazos
  const a = g.gun.arms;
  r.arms = { presente: !!a, claves: a ? Object.keys(a).slice(0, 20) : null };
  for (const lado of ["right", "left"]) {
    const arm = a?.[lado];
    r.arms[lado] = arm ? {
      claves: Object.keys(arm).slice(0, 24),
      hand: !!arm.hand,
      handClaves: arm.hand ? Object.keys(arm.hand).slice(0, 24) : null,
      mallasMano: ok(() => { let n = 0; (arm.hand?.g ?? arm.hand)?.traverse?.((o) => { if (o.isMesh) n++; }); return n; }),
      gVisible: arm.hand?.g?.visible ?? null,
      fore: !!arm.fore,
    } : "ausente";
  }
  r.vmScale = g.gun.vmScale ?? null;
  // dibujado real: frames, lienzo, luminancia leída al instante y tras ceder el task
  const info0 = g.renderer.info.render.frame;
  g.debug.noDraw = false;
  for (let i = 0; i < 10; i++) g.step(1 / 60);
  r.frameDelta = g.renderer.info.render.frame - info0;
  const lumNow = ok(() => {
    const cv = g.renderer.domElement, c2 = document.createElement("canvas");
    c2.width = cv.width; c2.height = cv.height;
    const cx = c2.getContext("2d", { willReadFrequently: true }); cx.drawImage(cv, 0, 0);
    const d = cx.getImageData(0, 0, c2.width, c2.height).data; let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
    return { lum: +(s / n).toFixed(1), w: cv.width, h: cv.height };
  });
  r.lumInmediata = lumNow;
  const lumLater = await new Promise((res) => setTimeout(() => {
    const cv = g.renderer.domElement, c2 = document.createElement("canvas");
    c2.width = cv.width; c2.height = cv.height;
    const cx = c2.getContext("2d", { willReadFrequently: true }); cx.drawImage(cv, 0, 0);
    const d = cx.getImageData(0, 0, c2.width, c2.height).data; let s = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 97) { s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
    res({ lum: +(s / n).toFixed(1), w: cv.width, h: cv.height });
  }, 60));
  r.lumTrasCeder = lumLater;
  r.lienzo = { css: [g.renderer.domElement.clientWidth, g.renderer.domElement.clientHeight], attr: [g.renderer.domElement.width, g.renderer.domElement.height], padre: g.renderer.domElement.parentElement?.id ?? null, inner: [innerWidth, innerHeight], dpr: devicePixelRatio };
  r.paint = (() => {
    const IDS = ["start", "loading", "raidmenu", "inventory", "crosshair", "weaponhud", "hint", "phealth", "numbers", "bars", "dmgflash", "scope", "superhud", "xphud", "eqdock", "loot", "prompt", "toast", "bossbar"];
    return IDS.filter((i) => { const el = document.getElementById(i); if (!el) return false; const cs = getComputedStyle(el), rc = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && parseFloat(cs.opacity || "1") > 0.01 && rc.width > 0 && rc.height > 0; });
  })();
  r.state2 = g.state; r.gunModel = !!g.gun.model;
  return r;
});
out.pageErrs = pageErrs.slice(0, 8);
await writeFile("C:/Users/varel/AppData/Local/Temp/probe16.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out).slice(0, 3000));
await b.close();
