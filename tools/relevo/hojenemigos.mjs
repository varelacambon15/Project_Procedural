// Hoja de enemigos en el campo de tiro: una fila por escena y una columna por instante.
//   node tools/relevo/hojenemigos.mjs <url> <salida.jpg> "broodspider:0,10" "smokedrone:-2,14 cyberrifle:2,15" [--t 0.4,1.5,3,mata,.6] [--zona .2,.1,.8,1] [--celda 480]
// Escena: tipo:x,z separados por espacios (el jugador está en 0,4 mirando a +z). «mata» en --t acaba con el primero.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf("--" + k); return i >= 0 ? A.splice(i, 2)[1] : d; };
const T = arg("t", "0.4,1.5,3").split(","), Z = arg("zona", "0,0,1,1").split(",").map(Number), C = +arg("celda", 480), W = +arg("ancho", 960), H = +arg("alto", 470), quieto = arg("quieto", "");
const [url, out, ...esc] = A;
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.on("pageerror", (e) => console.log("ERROR", e.message.slice(0, 300)));
await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { timeout: 90000 }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 60000 });
const r = await p.evaluate(async ({ esc, T, Z, C, W, H, quieto }) => {
  const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.setSetting("physics", false); g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true;
  const V = g.player.pos.constructor, pon = () => { g.player.pos.set(0, 0, 4); g.player.yaw = Math.PI; g.player.pitch = -0.04; if ("hp" in g.player) g.player.hp = 1e5; if ("health" in g.player) g.player.health = 1e5; };
  const src = g.gfx?.renderer?.domElement ?? g.renderer?.domElement ?? document.querySelector("canvas"), ch = Math.round(C * ((Z[3] - Z[1]) * H) / ((Z[2] - Z[0]) * W)), cols = T.filter((x) => !x.startsWith("mata")), cv = document.createElement("canvas"); cv.width = C * cols.length; cv.height = (ch + 14) * esc.length;
  const c = cv.getContext("2d"); c.fillStyle = "#111"; c.fillRect(0, 0, cv.width, cv.height); c.font = "11px sans-serif"; const log = [];
  const go = (t, d) => { const n = Math.max(1, Math.round(t * 60)); for (let i = 0; i < n; i++) { pon(); g.debug.noDraw = !(d && i === n - 1); g.step(1 / 60); } };
  go(0.5);
  for (let y = 0; y < esc.length; y++) {
    const en = esc[y].split(" ").map((e) => { const [k, q] = e.split(":"), [x, z] = q.split(",").map(Number); const d = g.waves.spawnAt(k, new V(x, 0, z)); if (quieto) { d.chase = null; d.group.rotation.y = Math.PI; } return d; });
    for (let i = 0; i < 10; i++) { go(0.02); await new Promise((q) => setTimeout(q, 60)); }
    let k = 0; for (const t of T) { if (t === "mata0") { if (en.length > 1) en[0].damage(1e6, null, false, en[0].center); continue; } if (t === "mata") { en[0].damage(1e6, null, false, en[0].center); continue; } go(+t, true); c.drawImage(src, Z[0] * src.width, Z[1] * src.height, (Z[2] - Z[0]) * src.width, (Z[3] - Z[1]) * src.height, k * C, y * (ch + 14) + 14, C, ch); c.fillStyle = "#fd8"; c.fillText((k ? "" : esc[y] + " ") + "+" + t, k * C + 3, y * (ch + 14) + 11); k++; }
    log.push(en.map((d) => [d.kind.key, d.alive, +d.group.position.x.toFixed(1), +d.group.position.z.toFixed(1), +d.group.position.y.toFixed(1)]), g.waves.living, g.waves.fijado, g.waves.nubes?.length); g.waves.stop?.(); for (const d of g.waves.list) { d.damage(1e7, null, false, d.center); } go(4);
  }
  return { img: cv.toDataURL("image/jpeg", 0.88), log };
}, { esc, T, Z, C, W, H, quieto });
writeFileSync(out, Buffer.from(r.img.split(",")[1], "base64")); console.log(Math.round(process.uptime()) + "s", JSON.stringify(r.log)); await b.close();
