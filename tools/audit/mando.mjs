// Recorrido de los menús con mando: conecta un mando falso y comprueba, en el juego de verdad, que con la cruceta se
// llega a todo lo que se puede pulsar, que el foco se ve y no se pierde solo, y que no hay trampas de foco.
//   node tools/audit/mando.mjs http://localhost:5199 [--solo tienda] [--seg 158] [--tam 1280x720]
// Sale una línea por pantalla: pulsables, sin alcanzar (y cuáles), sin salida, y si el foco aguanta 1,5 s quieto.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const URLA = process.argv[2], SOLO = new RegExp(arg("solo", ".")), SEG = Number(arg("seg", 158)), [W, H] = arg("tam", "1280x720").split("x").map(Number), t0 = Date.now();
const PANTALLAS = {
  "ajustes": `g.openStart("settings");`,
  "controles": `g.openStart("controls");`,
  "inventario": `g.openScreen("inventory");`,
  "armadura": `g.openScreen("inventory"); g.invScreen.tab = "armor"; g.invScreen.render();`,
  "habilidades": `g.openScreen("inventory"); g.invScreen.tab = "skills"; g.invScreen.render();`,
  "progreso": `g.openScreen("inventory"); g.invScreen.tab = "tree"; g.invScreen.render();`,
  "almacen": `g.openScreen("inventory", true);`,
  "comparar": `g.openScreen("inventory"); g.invScreen.select(g.inv.pack.find(Boolean).uid); g.invScreen.action("cmp");`,
  "taller": `g.bench.inspect = false; g.openScreen("workbench");`,
  "inspeccion": `g.bench.inspect = true; g.openScreen("workbench");`,
  "tienda": `g.openScreen("shop");`,
  "tienda-lote": `g.openScreen("shop"); g.shop.openBulk?.();`,
  "tienda-lote-confirmar": `g.openScreen("shop"); if (g.shop.openBulk) { g.shop.openBulk(); g.shop.markAll(); g.shop.askBulk(); }`,
  "modo-raid": `g.openRaidMenu("edificio");`,
  "modo-asalto": `g.openRaidMenu("raid");`,
  "modo-oleadas": `g.openRaidMenu("survival");`,
  "modo-defensa": `g.openRaidMenu("defense");`,
  "modo-hack": `g.openRaidMenu("hack");`,
  "modo-shaft": `g.openRaidMenu("shaft");`,
  "modo-caza": `g.openRaidMenu("hunt");`,
  "contratos": `g.openContracts();`,
  "forja": `g.openForge();`,
  "mobiliario": `g.openFurniture();`,
};
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on("pageerror", (e) => console.log("ERROR DE PÁGINA", e.message.slice(0, 200)));
await p.addInitScript(() => {
  let s = 20261223; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
  localStorage.setItem("pp.settings", JSON.stringify({ quality: "low", mapV: 2, physics: false }));
  const botones = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), mando = { connected: true, index: 0, id: "falso", buttons: botones, axes: [0, 0, 0, 0] };
  navigator.getGamepads = () => [mando]; window.__mando = mando;
});
await p.goto(URLA, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => !!window.__game, null, { timeout: 100000 });
await p.evaluate(async () => {
  const g = window.__game, I = g.inv; g.debug.manual = true; g.debug.noDraw = true; g.renderer.compileAsync = async () => {};
  g.loading.complete = async () => { g.loading.close(); return true; }; g.start.view.update = () => {}; g.start.view.show = async () => {}; g.invScreen.thumbs.get = g.invScreen.thumbs.photo = async () => "data:,";
  g.newGame(); g.progreso.todo = true; g.start.close(); g.state = "play"; await new Promise((r) => setTimeout(r, 600)); g.loading.close(); document.getElementById("loading").hidden = true;
  g.setSetting("dev", true); for (const a of ["lvl10", "cr", "gear", "armor"]) g.start.hooks.dev(a); g.setSetting("dev", false);
  const tipos = ["rifle", "smg", "pistol", "shotgun", "sniper", "lmg", "bullpup", "revolver"]; let uid = 90000;
  for (let i = 0; i < 20; i++) { const s = g.gen.generate(9001 + i * 53, tipos[i % 8]), it = { uid: uid++, spec: { ...s, got: 1 + i }, ammo: s.stats.cargador }; if (i < 2) I.equip[i] = it; else if (i < 13) I.pack[i - 2] = it; else I.storage[i - 13] = it; }
  I.pack[2].spec.fav = true; I.credits = 900; let au = 70000;
  for (const id of g.gen.muzzleOptions(I.equip[0].spec).slice(0, 6)) I.bank.push({ uid: au++, kind: "muzzle", id });
  I.changed();
  window.__pulsa = (k) => { const q = window.__mando.buttons[k]; g.step(1 / 60); q.pressed = true; q.value = 1; g.step(1 / 60); q.pressed = false; q.value = 0; g.step(1 / 60); };
  window.__pulsa(9); g.start.close(); g.state = "play";
});
let malos = 0;
for (const [n, js] of Object.entries(PANTALLAS)) {
  if (!SOLO.test(n)) continue; if ((Date.now() - t0) / 1000 > SEG - 15) { console.log("SIN TIEMPO"); break; }
  const r = await p.evaluate(async (js) => {
    const g = window.__game, espera = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelectorAll(".screen").forEach((x) => { x.hidden = true; }); g.invScreen.isOpen = g.bench.isOpen = g.shop.isOpen = false; g.state = "play"; document.activeElement?.blur?.();
    await (0, eval)(`(async (g) => { ${js} })`)(g); await espera(30); g.step(1 / 60);
    const items = () => g.nav.items(), clave = (e) => { const a = [...e.attributes].filter((x) => x.name.startsWith("data-") && !/confirm|why|armed|nav|thumb/.test(x.name) && x.value !== "").map((x) => `${x.name}=${x.value}`)[0]; return e.id || a || e.className; };
    const mapa = () => new Map(items().map((e) => [clave(e), e]));
    if (!g.nav.current) g.nav.first(); const ini = clave(g.nav.current), visto = new Set([ini]), cola = [ini], atascos = [];
    while (cola.length && visto.size < 400) {
      const k = cola.shift(); let sale = 0; if (!mapa().has(k)) continue; // (un botón que solo sale con otra arma elegida)
      for (const d of ["up", "down", "left", "right"]) {
        const e = mapa().get(k); if (!e) break; e.focus({ preventScroll: true }); const e2 = mapa().get(k); if (e2 && document.activeElement !== e2) e2.focus({ preventScroll: true });
        if (e.type === "range" && (d === "left" || d === "right")) continue;
        g.nav.move(d); const c = g.nav.current; if (!c) { atascos.push(`${k}:${d}→nada`); continue; } const kc = clave(c); if (kc !== k) { sale++; if (!visto.has(kc)) { visto.add(kc); cola.push(kc); } }
      }
      if (!sale) atascos.push(k);
    }
    const todo = [...mapa().keys()], faltan = todo.filter((k) => !visto.has(k));
    // ¿El foco aguanta quieto? (1,5 s de juego) y ¿se ve? (contorno dentro de la ventana)
    g.nav.first(); g.nav.move("down"); const antes = clave(g.nav.current); for (let i = 0; i < 90; i++) g.step(1 / 60); const c = g.nav.current, cs = c && getComputedStyle(c), q = c?.getBoundingClientRect();
    return { n: todo.length, faltan, atascos, aguanta: !!c && clave(c) === antes, visible: !!c && cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 && q.top >= -1 && q.bottom <= innerHeight + 1, desactivados: [...document.querySelectorAll(".screen:not([hidden]) button:disabled")].length };
  }, js).catch((e) => ({ error: e.message.split("\n")[0].slice(0, 160) }));
  if (r.error || r.faltan.length || r.atascos.length || !r.aguanta || !r.visible) malos++;
  console.log(n.padEnd(22), r.error ?? `pulsables ${r.n} · sin alcanzar ${r.faltan.length}${r.faltan.length ? ` (${r.faltan.slice(0, 6).join(", ")})` : ""} · trampas ${r.atascos.length}${r.atascos.length ? ` (${r.atascos.slice(0, 3).join(", ")})` : ""} · foco quieto ${r.aguanta ? "aguanta" : "SE PIERDE"} · ${r.visible ? "se ve" : "NO SE VE"}`);
}
console.log(malos ? `${malos} pantallas con fallos` : "TODO BIEN", `· ${Math.round((Date.now() - t0) / 1000)} s`);
await b.close();
