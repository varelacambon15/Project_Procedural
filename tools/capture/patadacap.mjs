// Tiras de fotogramas de la patada en primera persona (encargo: bota con pierna en Blender).
// Simula una patada con paso fijo y captura todos los fotogramas a 1280x720 y 960x470, más una hoja de contactos.
// Uso: node tools/capture/patadacap.mjs --tag despues [--url http://localhost:5278/]
//       (para la tira "antes", aparta assets/equipo3d/bota_patada.glb: si el GLB falta, gun.ts usa la pierna procedural)
// Reutiliza el modo manual de vmcap.mjs: __game.debug.manual + __game.step(dt).
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://localhost:5278/");
const TAG = arg("tag", "despues");
const SIZES = arg("sizes", "1280x720,960x470").split(",").map((s) => s.split("x").map(Number));
const FRAMES = Number(arg("frames", 33)); // 0,55 s de patada a 60 fps
const OUT = arg("out", path.join("docs", "capturas", "patada", TAG));
const FPS = 60;

async function boot(page) {
  await page.goto(URL_);
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const g = window.__game;
    g.newGame(); g.start.close(); g.state = "play";
    g.debug.manual = true; g.debug.noDraw = true;
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05;
    for (let i = 0; i < 40; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  });
}

/** Arranca una patada limpia; espera a que el GLB esté cargado si se espera la bota. */
async function startKick(page, wantBoot) {
  return page.evaluate(({ wantBoot }) => {
    const g = window.__game, gun = g.gun;
    if (gun.leg && gun.leg.parent) gun.leg.parent.remove(gun.leg);
    gun.kickT = 0; gun.kickCd = 0; gun.leg = null; gun.bootAnkle = null;
    gun.kickT = 1e-4; gun.kickDone = false; gun.kickCd = 0.85;
    gun.update(1 / 60, { kick: false, fire: false, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false });
    return { boot: !!gun.bootAnkle, legName: gun.leg?.children?.[0]?.name ?? null, wantBoot };
  }, { wantBoot });
}

async function capture(page, dir, size, frames) {
  await mkdir(dir, { recursive: true });
  const [W, H] = size;
  for (let f = 0; f < frames; f++) {
    await page.evaluate(({ f }) => {
      const g = window.__game;
      g.debug.noDraw = false; // se dibuja el fotograma que se captura
      g.step(1 / 60);
    }, { f });
    await page.screenshot({ path: path.join(dir, `frame_${String(f).padStart(2, "0")}.png`) });
  }
}

async function sheet(browser, tag, size, frames) {
  const { readFile } = await import("node:fs/promises");
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const dir = path.join(OUT, `${size[0]}x${size[1]}`);
  const imgs = [];
  for (let f = 0; f < frames; f += 1) {
    const b64 = (await readFile(path.join(dir, `frame_${String(f).padStart(2, "0")}.png`))).toString("base64");
    imgs.push({ f, b64 });
  }
  await page.setContent(`<html><body style="margin:0;background:#1b1d21;color:#ddd;font:12px sans-serif">
  <div style="padding:6px 10px;font-weight:bold">Patada ${tag} · ${size[0]}x${size[1]}</div>
  <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:3px;padding:3px">
  ${imgs.map((t) => `<div style="position:relative"><img src="data:image/png;base64,${t.b64}" style="width:100%;display:block">
    <div style="position:absolute;left:2px;top:1px;background:#000a;padding:0 3px">${(t.f / 60).toFixed(2)}s</div></div>`).join("")}
  </div></body></html>`);
  await page.waitForTimeout(120);
  const h = await page.evaluate(() => document.body.scrollHeight);
  await page.setViewportSize({ width: 1500, height: h });
  await page.screenshot({ path: path.join(OUT, `hoja_${size[0]}x${size[1]}.png`), fullPage: true });
  await page.close();
}

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const size of SIZES) {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  page.on("pageerror", (e) => console.error("[pageerror]", e.message));
  await boot(page);
  const st = await startKick(page, TAG === "despues");
  console.log(`${size[0]}x${size[1]} patada: botaGLB=${st.boot} modelo=${st.legName}`);
  // (si la primera patada cayó antes de que terminara la carga, se espera y se repite)
  if (TAG === "despues" && !st.boot) {
    await page.waitForTimeout(2500);
    const st2 = await startKick(page, true);
    console.log(`${size[0]}x${size[1]} segundo intento: botaGLB=${st2.boot} modelo=${st2.legName}`);
  }
  await capture(page, path.join(OUT, `${size[0]}x${size[1]}`), size, FRAMES);
  await page.close();
}
for (const size of SIZES) await sheet(browser, TAG, size, FRAMES);
await browser.close();
console.log("hecho:", TAG, OUT);
