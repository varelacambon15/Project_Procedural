// Capturas del modelo 3D de la granada 'orb' (proyectil) y de su miniatura, para el encargo de diseno del 15-12.
// Uso: node tools/capture/energyorb.mjs <antes|despues> [url]
// Requisitos: servidor de desarrollo (vite) en la url (por defecto http://localhost:5199/) y Playwright de la cache de npx.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js")("playwright");
const TAG = process.argv[2] ?? "antes";
const URL = process.argv[3] ?? "http://localhost:5199/";
const OUT = "docs/capturas/diseno-15-12";
await mkdir(OUT, { recursive: true });

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(URL);
await p.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await p.waitForTimeout(2500);
await p.evaluate(() => {
  const g = window.__game;
  g.newGame(); g.start.close(); g.state = "play";
  g.debug.manual = true;
  const st = document.createElement("style");
  st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
  document.head.appendChild(st);
  g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0;
  for (let i = 0; i < 30; i++) g.step(1 / 60);
});
// El GLB del equipamiento tarda: se esperan unos segundos y se informa de cuántas mallas tiene el orbe
const info = await p.evaluate(async () => {
  const gm = await import("/src/game/grenademodel.ts");
  const g = window.__game;
  const [base, tbase] = await Promise.all([gm.loadGrenadeModel(), gm.loadTimeGrenadeModel()]);
  const orb = gm.grenadeObject(base, "orb", "rara", 0.13);
  const frag = gm.grenadeObject(base, "frag", "rara", 0.13);
  const time = gm.grenadeObject(tbase, "time", "rara", 0.13);
  orb.name = "cap-orb"; frag.name = "cap-frag"; time.name = "cap-time";
  // El hall reposiciona al jugador: se pegan a la cámara principal para garantizar el encuadre
  const cam = g.scene.getObjectByProperty("isPerspectiveCamera", true);
  if (cam) {
    cam.add(orb, frag, time);
    orb.position.set(0, -0.06, -0.5); frag.position.set(-0.17, -0.06, -0.5); time.position.set(0.17, -0.06, -0.5);
  } else {
    orb.position.set(0, 1.62, 2.45); frag.position.set(-0.16, 1.62, 2.45); time.position.set(0.16, 1.62, 2.45);
    g.scene.add(orb, frag, time);
  }
  window.__caporb = orb;
  return { cam: !!cam, kids0: orb.children.length, fragKids: frag.children.length, timeKids: time.children.length };
});
await p.waitForTimeout(6000);
const kids = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60; i++) g.step(1 / 60); const o = window.__caporb; let n = 0; o.traverse((m) => { if (m.isMesh) n++; }); return n; });
for (const [i, rot] of [0, 1.1, 2.2, 3.3, 4.4].entries()) {
  await p.evaluate((r) => { window.__caporb.rotation.y = r; const g = window.__game; for (let i = 0; i < 20; i++) g.step(1 / 60); }, rot);
  await p.screenshot({ path: `${OUT}/orb_${TAG}_giro${i}.png`, timeout: 180000 });
}
// Miniaturas de la tienda (normal y plana) y de la frag como referencia de estilo
const thumbs = await p.evaluate(async () => {
  const gm = await import("/src/game/grenademodel.ts");
  const out = {};
  for (const [k, kind] of [["orb", "orb"], ["orbflat", "orb"], ["frag", "frag"]]) {
    out[k] = await gm.grenadeThumb(kind, "rara", k.endsWith("flat"));
  }
  return out;
});
for (const [k, url] of Object.entries(thumbs)) {
  if (url && url.startsWith("data:")) await writeFile(`${OUT}/mini_${k}_${TAG}.png`, Buffer.from(url.split(",")[1], "base64"));
}
console.log(JSON.stringify({ tag: TAG, ...info, meshesOrbTrasEspera: kids, errs: errs.slice(0, 6) }));
await b.close();
