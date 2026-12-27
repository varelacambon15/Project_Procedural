// Auditoría automática de TODOS los menús y del HUD: abre cada pantalla en español e inglés en varios tamaños y apunta
// texto cortado, solapes, contenido fuera de pantalla, contraste bajo y botones pequeños.
//
// Dos pasos, para que medir sea rápido (el juego por software tarda ~1 s por captura) y se pueda repetir tras cada retoque:
//   1) node tools/audit/menus.mjs --capturar http://localhost:5199 --fotos /tmp/fotos [--lang es] [--solo inventario]
//      Juega, llena el inventario, abre cada menú y guarda su HTML tal cual, con la fuente pixelada y la escena de fondo.
//   2) node tools/audit/menus.mjs --medir /tmp/fotos --salida /tmp/aud [--css src/game] [--tam 1280x720,844x390t] [--ver] [--rapido] [--texto 1.3]
//      Pinta ese HTML con el CSS del proyecto en cada tamaño y apunta los fallos (un JSON por menú, idioma y tamaño).
//      `--ver` guarda también las capturas; `--rapido` se salta el contraste (lo que más tarda);
//      `--texto 1.3` mide con el tamaño de texto de Ajustes al 130 %.
//   node tools/audit/menus.mjs --tabla /tmp/aud-antes /tmp/aud-despues          (tabla antes → después en Markdown)
//   node tools/audit/menus.mjs --lista /tmp/aud [--tam 960x470] [--tipo solape]  (avisos agrupados por elemento)
//
// Tamaños: 960x470, 1280x720, 1920x1080 (ratón) y 844x390t, 390x844t (la «t» emula un teléfono con pantalla táctil).
// Los dos pasos se pueden cortar y repetir: `--seg` limita los segundos y lo ya hecho no se repite.
//
// Cómo se mide:
//  · cortado: el rectángulo del texto se sale de un antepasado que recorta y que no se puede desplazar, o hay elipsis.
//  · fuera: se sale de la ventana (o queda por encima del origen de su zona de desplazamiento) y no hay forma de llegar.
//  · desborda: el texto se sale del botón, ficha o panel que lo contiene.  · horizontal: hay que desplazar a los lados.
//  · solape: dos textos, dos controles, o un control sobre el texto de otro.
//  · contraste: sobre los píxeles de verdad. Se hacen dos capturas, una con el texto transparente (el fondo) y otra con
//    la caja de cada texto rellena de su propio color; así cuentan opacidades, filtros, degradados y la escena 3D.
//    Umbral WCAG AA: 4,5:1, 3:1 en texto grande (≥ 24 px) y 3:1 en controles desactivados (que WCAG deja exentos).
//  · pequeño: zona pulsable < 44 px (táctil) o < 28 px (ratón), comprobada con elementFromPoint.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { bigScale, scaleText } from "../texto-escala.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const TIPOS = ["cortado", "fuera", "desborda", "horizontal", "solape", "contraste", "pequeño"];
const leer = (dir) => readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));

if (process.argv.includes("--tabla")) { tabla(); process.exit(0); }
if (process.argv.includes("--lista")) { lista(); process.exit(0); }

const SOLO = new RegExp(arg("solo", ".")), SEG = Number(arg("seg", 158)), LANGS = arg("lang", "es,en").split(",");
const t0 = Date.now(), queda = () => SEG - (Date.now() - t0) / 1000;
// ---------- Los menús (cada uno se abre desde el estado base: jugando en el hall con el inventario lleno) ----------
const cerrar = () => { const g = window.__game; g.loading.close(); document.querySelectorAll(".screen:not(#loading)").forEach((x) => { x.hidden = true; }); g.invScreen.isOpen = g.bench.isOpen = g.shop.isOpen = false; g.dialog.el.hidden = true; document.querySelectorAll(".tension-warning,[data-aud-tmp]").forEach((x) => x.remove()); if (g.furnMode.active) g.furnMode.stop(); g.start.close(); g.state = "play"; g.dmode.active = false; document.getElementById("toast").classList.remove("show"); document.body.classList.remove("dying"); for (const id of ["pickcard", "huntterm", "prompt"]) document.getElementById(id).hidden = true; };
const inv = (tab, extra = "") => `g.openScreen("inventory"); g.invScreen.tab="${tab}"; ${extra} g.invScreen.render();`;
const toca = (sel) => `document.querySelector('${sel}')?.click();`;
const MENUS = {
  "titulo": `g.__titulo(); g.openStart();`,
  "titulo-partidas": `g.__titulo(); g.openStart("saves"); await g.start.refreshSlots();`,
  "titulo-ajustes": `g.__titulo(); g.setSetting("dev", false); g.openStart("settings");`,
  "titulo-controles": `g.__titulo(); g.openStart("controls");`,
  "pausa": `g.openStart();`,
  "pausa-partidas": `g.openStart("saves"); await g.start.refreshSlots();`,
  "pausa-ajustes-dev": `g.setSetting("dev", true); g.openStart("settings");`,
  "inventario": inv("gear"),
  "inventario-mochila": inv("gear", `g.invScreen.sel = g.inv.pack.find(Boolean).uid;`),
  "inventario-granada": inv("gear", `g.invScreen.selNade = g.inv.grenades[1].uid;`),
  "inventario-equipo": inv("gear", `g.invScreen.selGadget = g.inv.gadgets[1].uid;`),
  "inventario-armadura": inv("armor", `g.invScreen.selArmor = g.inv.armors[3].uid;`),
  "inventario-supers": inv("skills"),
  "inventario-progreso": inv("tree"),
  "inventario-vacio": `const I=g.inv, k=[...I.equip], p=[...I.pack], q=[I.grenades,I.gadgets,I.armors,{...I.worn}]; I.equip.fill(null); I.pack.fill(null); I.grenades=[]; I.gadgets=[]; I.armors=[]; g.invScreen.sel=null; ${inv("gear")} g.__restaura = () => { k.forEach((x,i)=>I.equip[i]=x); p.forEach((x,i)=>I.pack[i]=x); [I.grenades,I.gadgets,I.armors,I.worn]=q; };`,
  "inventario-comparar": `g.openScreen("inventory"); { const w = g.inv.pack.filter(Boolean); g.invScreen.select(w[0].uid); g.invScreen.action("cmp"); g.invScreen.select(w[1].uid); }`,
  "almacen": `g.openScreen("inventory", true);`,
  "taller": `g.openScreen("workbench"); g.bench.bankKind="all"; g.bench.render();`,
  "taller-ranura": `g.openScreen("workbench"); g.bench.bankKind="optic"; g.bench.render();`,
  "taller-config": `g.openScreen("workbench"); g.bench.loadoutsOpen=true; g.bench.render();`,
  "taller-comparar": `g.openScreen("workbench"); g.bench.action("cmp"); g.bench.sel = g.inv.pack.find(Boolean); g.bench.render();`,
  "taller-inspeccion": `g.bench.inspect=true; g.openScreen("workbench");`,
  "tienda": `g.openScreen("shop");`,
  "tienda-lote": `g.openScreen("shop"); g.shop.openBulk(); g.shop.markAll("comun");`,
  "tienda-lote-confirmar": `g.openScreen("shop"); g.shop.openBulk(); g.shop.markAll(); g.shop.askBulk();`,
  "tienda-arma": `g.openScreen("shop"); g.shop.sel=0; g.shop.render();`,
  "tienda-extra": `g.openScreen("shop"); g.shop.sel=4; g.shop.render();`,
  "tienda-capsula": `g.openScreen("shop"); g.shop.show({kind:"weapon", spec:g.inv.pack.find(Boolean).spec}, "pack", false); g.shop.drawReveal(0.3);`,
  "tienda-resultado": `g.openScreen("shop"); g.shop.show({kind:"weapon", spec:g.inv.pack.find(Boolean).spec}, "pack", false); g.shop.skip?.(); g.shop.drawReveal(9);`,
  "forja": `g.openForge();`,
  "forja-fabricar": `g.openForge(); ${toca('#forge [data-fgtab="craft"]')}`,
  "contratos": `g.openContracts();`,
  "mobiliario": `g.openFurniture(); ${toca('#furniture [data-ftab="buy"]')}`,
  "mobiliario-almacen": `g.openFurniture(); ${toca('#furniture [data-ftab="store"]')}`,
  "mobiliario-colocar": `g.startPlacing(g.inv.furniture[0]); g.__pasos(3);`,
  "ordenador-incursion": `g.openRaidMenu("raid");`,
  "ordenador-supervivencia": `g.openRaidMenu("survival");`,
  "ordenador-defensa": `g.openRaidMenu("defense");`,
  "ordenador-campana": `g.openRaidMenu("hack");`,
  "ordenador-shaft": `g.openRaidMenu("shaft");`,
  "ordenador-caza": `g.openRaidMenu("hunt");`,
  "defensa-construir": `g.startDefense(); await g.__cargado(); g.__plataforma(false);`,
  "defensa-mejorar": `g.startDefense(); await g.__cargado(); g.__plataforma(true);`,
  "hack-extraer": `g.hackChoice();`,
  "resumen-ganado": `g.__resumen("won");`,
  "resumen-perdido": `g.__resumen("lost");`,
  "dialogo-renombrar": `g.openScreen("inventory"); void g.dialog.ask(g.t("dlg.renameTitle"), g.inv.current.spec.name, g.inv.current.spec.name); await new Promise(r=>setTimeout(r,60));`,
  "dialogo-error": `g.openScreen("inventory"); void g.dialog.ask(g.t("dlg.renameTitle"), "", "x"); await new Promise(r=>setTimeout(r,60)); const i=document.querySelector("#dialog input"); i.value="<<<<????"; i.dispatchEvent(new Event("input",{bubbles:true}));`,
  "carga": `g.loading.start(g.t("load.dest.hall")); g.loading.total=3; g.loading.progress(0.66, g.t("load.phase.world")); g.loading.shownFrac=0.66; g.loading.paint();`,
  "carga-error": `g.loading.start(g.t("load.dest.hall")); g.loading.fail(new Error("No se pudo montar el nivel: sala 4 sin salida"));`,
  "hud-hall": `g.__jugar(); g.__pasos(4);`,
  "hud-aviso": `g.__jugar(); g.__pasos(2); g.__tras = () => { const e=document.getElementById("toast"); e.textContent=g.t("ui.practiceTip"); e.classList.add("show"); const q=document.getElementById("prompt"); q.hidden=false; q.innerHTML="<kbd>E</kbd> "+g.t("ui.pickTap")+" · "+g.t("ui.pickHold"); document.getElementById("xphud").classList.add("showbar"); };`,
  "hud-ficha-suelo": `g.__jugar(); g.__pasos(2); g.__tras = () => { const c=document.getElementById("pickcard"); c.innerHTML=g.cardHTML(g.inv.pack.find(Boolean).spec); c.hidden=false; };`,
  "hud-campana": `g.startCampaign("e1-l2", 20261214); await g.__cargado(); g.state="play"; g.__pasos(8);`,
  "hud-tension": `g.startCampaign("e1-l2", 20261214); await g.__cargado(); g.state="play"; g.__pasos(4); const m = await import("/src/game/tension.ts"); m.showTensionWarning(1234); document.querySelector(".tension-warning").classList.add("show");`,
  "hud-defensa": `g.startDefense(); await g.__cargado(); g.state="play"; g.__pasos(6);`,
  "hud-caza": `g.__jugar(); g.__pasos(2); g.__tras = () => { const h=document.getElementById("huntterm"); h.hidden=false; h.dataset.kind="hack"; h.dataset.state="hacking"; h.innerHTML='<div class="ht-ring" style="--p:.4"><i><kbd>E</kbd></i></div><div class="ht-label">'+g.t("hu.hackingTitle")+'</div><div class="ht-sub">'+g.t("hu.holdFor")+' <kbd>E</kbd></div>'; };`,
  "muerte": `g.__jugar(); g.__pasos(2); g.deathFx.materialize(g.t("respawn.title"), g.t("respawn.sub")); await new Promise(r=>setTimeout(r,120)); const l=g.deathFx.label; l.style.opacity="1"; l.style.letterSpacing=".14em"; l.dataset.audTmp="1";`,
};

const ESTILO = `*,*::before,*::after{animation:none!important;transition:none!important}#vcursor{display:none!important}
.aud-fondo *{-webkit-text-fill-color:transparent!important}.aud-fondo ::placeholder{color:transparent!important}
.aud-tinta [data-aud]{background:currentColor!important}.aud-tinta *{text-shadow:none!important}`;

// ---------- Navegador ----------
const { chromium } = createRequire(import.meta.url)("playwright");
if (process.argv.includes("--capturar")) await capturar(); else await medir();

/** Paso 1: el juego de verdad. Deja en --fotos un HTML por menú e idioma, la fuente y los fondos. */
async function capturar() {
  const URLA = arg("capturar"), F = arg("fotos", "/tmp/fotos-menus"); mkdirSync(F, { recursive: true });
  const faltan = LANGS.flatMap((l) => Object.keys(MENUS).filter((m) => SOLO.test(m) && !existsSync(`${F}/${l}_${m}.html`)).map((m) => [l, m]));
  if (!faltan.length) return console.log("COMPLETO");
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => console.log("ERROR DE PÁGINA", e.message.slice(0, 200)));
  await p.addInitScript(() => {
    let s = 20261223; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; // (mismas armas en cada pasada)
    const FF = window.FontFace; window.__fuentes = []; window.FontFace = class extends FF { constructor(n, src, d) { super(n, src, d); if (typeof src !== "string") window.__fuentes.push([n, src]); } };
    localStorage.setItem("pp.settings", JSON.stringify({ quality: "low", mapV: 2, physics: false }));
  });
  await p.goto(URLA, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => !!window.__game, null, { timeout: 100000 }); console.log(`juego cargado en ${Math.round((Date.now() - t0) / 1000)} s`);
  await p.evaluate(() => { const g = window.__game; g.debug.manual = true; g.renderer.compileAsync = async () => {}; }); // (sin precalentar sombreadores: aquí no hacen falta)
  await p.evaluate(preparar, existsSync(`${F}/armas.json`) ? JSON.parse(readFileSync(`${F}/armas.json`, "utf8")) : null);
  if (!existsSync(`${F}/armas.json`)) writeFileSync(`${F}/armas.json`, await p.evaluate(() => window.__armas));
  const fuentes = await p.evaluate(() => window.__fuentes.map(([n, s]) => { const u = new Uint8Array(s.buffer ?? s); let t = ""; for (const x of u) t += String.fromCharCode(x); return [n, btoa(t)]; }));
  writeFileSync(`${F}/fuentes.json`, JSON.stringify(fuentes));
  console.log(`listo en ${Math.round((Date.now() - t0) / 1000)} s · faltan ${faltan.length} · fuentes ${fuentes.map((x) => x[0])} · ${await p.evaluate(() => JSON.stringify(window.__crono))}`);
  const foto = async (f) => { await p.addStyleTag({ content: "html.solo-escena body>*:not(#game){visibility:hidden!important}" }); await p.evaluate(() => document.documentElement.classList.add("solo-escena")); await p.screenshot({ path: f, type: "jpeg", quality: 90 }); await p.evaluate(() => document.documentElement.classList.remove("solo-escena")); };
  if (!existsSync(`${F}/fondo.jpg`)) { await p.evaluate(() => { const g = window.__game; g.debug.noDraw = false; g.step(1 / 600); g.debug.noDraw = true; }); await foto(`${F}/fondo.jpg`); }
  for (const [lang, menu] of faltan) {
    if (queda() < 8) { console.log("SIN TIEMPO: repite la orden para seguir"); break; }
    const hud = menu.startsWith("hud") || menu === "muerte" || menu === "mobiliario-colocar";
    try {
      await p.evaluate(({ src, js, lang }) => { (0, eval)(`(${src})()`); const g = window.__game; g.__restaura?.(); g.__restaura = null; g.setLang(lang); return (0, eval)(`(async (g) => { ${js} })`)(g); }, { src: cerrar.toString(), js: MENUS[menu], lang });
      await p.evaluate((hud) => window.__asienta(hud), hud);
      if (hud && lang === LANGS[0]) await foto(`${F}/${menu}.jpg`);
      writeFileSync(`${F}/${lang}_${menu}.html`, await p.evaluate(() => { document.querySelectorAll("input").forEach((i) => { if (i.type === "text") i.setAttribute("value", i.value); }); const c = document.documentElement.cloneNode(true); c.querySelectorAll("script,link,#game canvas,style[data-aud-estilo]").forEach((x) => x.remove()); return c.outerHTML; }));
      console.log("ok", lang, menu, Math.round((Date.now() - t0) / 1000));
    } catch (e) { console.log("FALLO", lang, menu, e.message.split("\n")[0].slice(0, 200)); if (/closed|crash/i.test(e.message)) break; }
  }
  await b.close();
}

/** Paso 2: el HTML guardado con el CSS del proyecto, en cada tamaño e idioma. */
async function medir() {
  const F = arg("medir"), OUT = arg("salida", "/tmp/auditoria-menus"), CSS = arg("css", "src/game"), TX = Number(arg("texto", 1)), VER = process.argv.includes("--ver"), RAPIDO = process.argv.includes("--rapido"); mkdirSync(OUT, { recursive: true });
  const tams = arg("tam", "960x470,1280x720,1920x1080,844x390t,390x844t").split(","), fuentes = JSON.parse(readFileSync(`${F}/fuentes.json`, "utf8"));
  const caras = fuentes.map(([n, d]) => `@font-face{font-family:"${n}";src:url(data:font/ttf;base64,${d})}`).join("\n");
  const b = await chromium.launch(); let falta = 0;
  for (const TAM of tams) {
    const touch = TAM.endsWith("t"), [W, H] = TAM.replace("t", "").split("x").map(Number);
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }), p = await ctx.newPage();
    let html = "";
    await p.route("**/*", (r) => { const u = new URL(r.request().url()).pathname;
      if (u === "/") return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
      if (/\.css$/.test(u) && existsSync(`${CSS}${u}`)) return r.fulfill({ contentType: "text/css", body: scaleText(readFileSync(`${CSS}${u}`, "utf8")) });
      const f = /\.jpg$/.test(u) ? `${F}${u}` : null; return f && existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: "" }); });
    for (const f of readdirSync(F).filter((x) => x.endsWith(".html")).sort()) {
      const [lang, menu] = [f.slice(0, 2), f.slice(3, -5)]; if (!SOLO.test(menu) || !LANGS.includes(lang) || existsSync(`${OUT}/${TAM}_${lang}_${menu}.json`)) continue;
      if (queda() < 4) { falta++; continue; }
      const fondo3d = existsSync(`${F}/${menu}.jpg`) ? menu : "fondo";
      html = "<!doctype html>" + readFileSync(`${F}/${f}`, "utf8").replace("<head>", `<head><link rel="stylesheet" href="/game.css"><link rel="stylesheet" href="/menus.css"><style>:root{--tx:${TX} !important;--txg:${bigScale(TX)} !important}${caras}\n#game{background:url(/${fondo3d}.jpg) center/cover}\n${ESTILO}</style>`);
      await p.goto("http://auditoria.local/"); await p.evaluate(async ([touch, tx]) => { if (tx === "100") delete document.documentElement.dataset.tx; else document.documentElement.dataset.tx = tx; if (touch) { document.documentElement.style.setProperty("--mz", innerWidth > innerHeight ? Math.min(1, Math.max(0.7, Math.min(innerHeight / 440, innerWidth / 860))) : 1); /* (escalaMenus, touch.ts) */ document.body.classList.add("touch"); const t = document.getElementById("touch"); if (t) t.hidden = false; const h = document.getElementById("furnhud"), q = document.getElementById("furntouch"); if (h && q) q.hidden = h.hidden; } await document.fonts.load('20px "SimPixel"'); await document.fonts.ready; }, [touch, String(Math.round(TX * 100))]);
      await p.evaluate(medidor);
      const avisos = new Map(); let pasos = 1;
      for (let k = 0; k < pasos && k < 12; k++) {
        pasos = Math.max(pasos, await p.evaluate((k) => window.__desplaza(k), k));
        const r = await p.evaluate((t) => window.__mide(t), touch);
        if (VER) await p.screenshot({ path: `${OUT}/${TAM}_${lang}_${menu}${k ? `.${k}` : ""}.jpg`, type: "jpeg", quality: 88 });
        if (RAPIDO) { for (const a of r.avisos) { const key = `${a.tipo}|${a.sel}|${a.txt}`; if (!avisos.has(key)) avisos.set(key, a); } continue; }
        await p.evaluate(() => document.documentElement.classList.add("aud-fondo")); const fondo = png(await p.screenshot());
        await p.evaluate(() => document.documentElement.classList.add("aud-tinta")); const tinta = png(await p.screenshot());
        await p.evaluate(() => document.documentElement.classList.remove("aud-fondo", "aud-tinta"));
        for (const x of r.textos) { const c = contraste(fondo, tinta, x.r); if (c && c < x.min - 0.05) r.avisos.push({ tipo: "contraste", sel: x.sel, txt: x.txt, dato: `${c.toFixed(2)} < ${x.min}${x.des ? " (desactivado)" : ""}` }); }
        for (const a of r.avisos) { const key = `${a.tipo}|${a.sel}|${a.txt}`; if (!avisos.has(key)) avisos.set(key, a); }
      }
      writeFileSync(`${OUT}/${TAM}_${lang}_${menu}.json`, JSON.stringify({ tam: TAM, lang, menu, pasos, avisos: [...avisos.values()] }));
    }
    await ctx.close();
  }
  await b.close(); console.log(falta ? `SIN TIEMPO: faltan ${falta}, repite la orden` : `COMPLETO en ${Math.round((Date.now() - t0) / 1000)} s`);
}

// ---------- Dentro de la página ----------
/** Inventario lleno, partidas guardadas y utilidades para abrir cada menú. */
async function preparar(armas) {
  const g = window.__game, V = g.start.view, T = g.invScreen.thumbs, T0 = performance.now(), crono = {}; g.debug.manual = true; g.debug.noDraw = true;
  // El visor 3D y las miniaturas (por software, segundos cada una) no cambian lo que se mide: visor parado y una silueta para todas.
  V.update = () => {}; const show = V.show; V.show = async () => {}; void show; let una = null; const get = T.get.bind(T); T.get = T.photo = (it) => (una ??= get(it));
  // (fuera las fases de la carga: compilan sombreadores y modelos durante decenas de segundos)
  g.loading.complete = async () => { g.loading.close(); return true; };
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  g.__cargado = async () => { for (let i = 0; i < 60 && !document.getElementById("loading").hidden; i++) await espera(100); g.loading.close(); document.getElementById("loading").hidden = true; };
  g.newGame(); g.progreso.todo = true; g.start.close(); g.state = "play"; await g.__cargado(); crono.partida = performance.now() - T0; g.state = "play"; g.php.max = g.php.value = 1e4;
  g.setSetting("dev", true);
  const I = g.inv, dev = (a) => g.start.hooks.dev(a);
  dev("lvl10"); dev("cr"); dev("modules"); dev("gear"); dev("armor"); I.devUnlock = false; g.setSetting("dev", false);
  I.supersOwned = I.supersOwned.slice(0, 5); I.superId = I.supersOwned[0]; I.progress.superTokens = 2;
  const tipos = ["rifle", "smg", "pistol", "shotgun", "sniper", "lmg", "bullpup", "revolver"], vistos = {};
  // El nombre más largo de cada rareza: es el caso peor para fichas y botones
  const lista = armas ?? []; if (!armas) for (let i = 0; i < 64; i++) { try { lista.push(g.gen.generate(9001 + i * 53, tipos[i % 8])); } catch { /* semilla sin arma */ } }
  lista.sort((a, b) => b.name.length - a.name.length);
  const usar = lista.filter((s) => (vistos[s.rarity.id] = (vistos[s.rarity.id] ?? 0) + 1) <= 4).slice(0, 20); window.__armas = JSON.stringify(usar);
  let uid = 90000; const it = (s) => ({ uid: uid++, spec: { ...s, got: 1 }, ammo: s.stats.cargador });
  usar.forEach((s, i) => { const x = it(s); if (i < 2) I.equip[i] = x; else if (i < 13) I.pack[i - 2] = x; else I.storage[i - 13] = x; });
  crono.armas = performance.now() - T0;
  let au = 70000; const visto = new Set(), acc = (kind, id) => { if (!visto.has(id)) { visto.add(id); I.bank.push({ uid: au++, kind, id }); } };
  for (const w of usar.slice(0, 8)) { g.gen.opticOptions(w).slice(0, 5).forEach((id) => acc("optic", id)); g.gen.muzzleOptions(w).slice(0, 4).forEach((id) => acc("muzzle", id)); }
  g.gen.lightPool().slice(0, 4).forEach((x) => acc("light", x.id)); g.gen.kit.options("Device", "any").slice(0, 6).forEach((x) => acc("device", x.id)); crono.accesorios = performance.now() - T0;
  I.pack[1].fresh = true; I.pack[2].spec.fav = true; I.active = 0; I.data = 3456; I.credits = 123456;
  for (const [k, a] of [["head", 0], ["torso", 2], ["legs", 4]]) if (I.armors[a]) I.worn[I.armors[a].slot ?? k] = I.armors[a].uid;
  I.furniture = ["arcade", "sofa", "plant", "coffee"]; I.changed();
  try { const m = await import("/src/game/hallprops.ts"), f = await import("/src/game/furnplace.ts"); I.furniture = m.FURNITURE.filter((x) => f.isFloorFurniture(x.id)).slice(0, 6).map((x) => x.id); } catch { /* se queda la lista de arriba */ }
  I.loadouts = [{ name: "Configuración larga de prueba", type: I.equip[0].spec.type, base: I.equip[0].spec.parts[0].from, acc: {} }];
  g.camp = { levels: { "e1-l1": { done: true, bestTime: 180, runs: 1, challenges: { clears: 4, types: ["headshots", "chest", "accuracy"] } }, "e1-l2": { done: true, bestTime: 220, runs: 2, challenges: { clears: 2, types: ["melee"] } } }, finalReward: false, records: [] };
  await g.saves.save("slot1", g.collect("Partida con un nombre bastante largo")).catch(() => {});
  await g.saves.save("auto", g.collect("Autoguardado")).catch(() => {});
  g.meter.charge = 1;
  g.__pasos = (n) => { for (let i = 0; i < n; i++) g.step(1 / 60); };
  g.__titulo = () => { g.start.hooks.__mode ??= g.start.hooks.mode; g.start.hooks.mode = () => "title"; g.start.hooks.hasSaves = () => true; g.start.hooks.canQuit = () => true; };
  const openStart = g.openStart; g.openStart = (panel) => { openStart(panel === "saves" ? "saves" : undefined); if (panel && panel !== "saves") { g.start.open(panel); } };
  g.__jugar = () => { g.state = "play"; };
  g.__plataforma = (puesta) => { const pad = g.defense.pads[0]; g.dmode.active = true; g.dmode.credits = 5000; g.state = "play"; if (puesta) g.defense.build(pad, "gatling"); g.openBuildMenu(pad); };
  g.__resumen = (r) => { g.showSummary({ result: r, rooms: 6, fights: 6, kills: 48, heads: 17 }, r === "lost" ? { credits: 321, items: [g.inv.pack[0].spec.name] } : null, r === "won" ? [g.inv.pack[0], g.inv.pack[3]].map((x) => x.uid) : []); dispatchEvent(new KeyboardEvent("keydown", { code: "Space" })); };
  crono.total = performance.now() - T0; window.__crono = crono;
  window.__asienta = async (hud) => {
    if (hud) { g.debug.noDraw = false; g.step(1 / 600); g.debug.noDraw = true; } else document.body.classList.add("in-menu");
    if (g.start.isOpen && g.start.hooks.__mode) { g.start.render(); g.start.hooks.mode = g.start.hooks.__mode; }
    g.__tras?.(); g.__tras = null;
    document.querySelector("#start .showcase")?.classList.add("ready");
    await espera(120); await new Promise((r) => requestAnimationFrame(() => r()));
  };
}
/** Lo que mide, dentro de la página. */
function medidor() {
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const raiz = () => { const r = ["shop-reveal", "shop-bulk"].map((x) => document.getElementById(x)).find((x) => x && !x.hidden); /* (ventanas opacas sobre la tienda) */ const ps = [...document.querySelectorAll(".screen")].filter((x) => !x.hidden && visible(x)); if (!ps.length) return document.body; const z = ps.sort((a, c) => (+getComputedStyle(c).zIndex || 0) - (+getComputedStyle(a).zIndex || 0))[0]; return z.id === "shop" && r && !r.hidden ? r : z; };
  const rueda = (e) => { const c = getComputedStyle(e); return { y: /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 1, x: /auto|scroll/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 1, clip: c.overflowX !== "visible" || c.overflowY !== "visible" }; };
  window.__desplaza = (k) => { let n = 1; for (const e of raiz().querySelectorAll("*")) { if (!visible(e) || !rueda(e).y) continue; const paso = e.clientHeight * 0.85, total = Math.ceil((e.scrollHeight - e.clientHeight) / paso) + 1; n = Math.max(n, total); e.scrollTop = k * paso; } return n; };
  const nombre = (e) => { const uno = (x) => x.id ? `#${x.id}` : x.tagName.toLowerCase() + [...x.classList].filter((c) => !/^(sel|on|r-.*|small|wide|ready|sm|in|touch)$/.test(c)).slice(0, 2).map((c) => `.${c}`).join(""); let s = uno(e), q = e.parentElement; for (let i = 0; i < 2 && q && !s.startsWith("#") && q !== document.body; i++, q = q.parentElement) s = `${uno(q)} ${s}`; return s; };
  const MANDO = 'button,a[href],select,input:not([type="text"]),[role="button"],[data-slot]:not(.slotbtn),.fh-slot';
  /** Zona visible de un elemento (recortes de sus antepasados) y si se puede llegar a lo que queda fuera. */
  const zona = (e) => {
    let c = { l: 0, t: 0, r: innerWidth, b: innerHeight }, fijo = { l: 0, t: 0, r: innerWidth, b: innerHeight }, ry = false, rx = false, arriba = null;
    for (let q = e; q && q !== document.documentElement; q = q.parentElement) {
      const s = getComputedStyle(q);
      if ((q !== e || s.textOverflow === "ellipsis") && (s.overflowX !== "visible" || s.overflowY !== "visible")) {
        const b = q.getBoundingClientRect(), m = rueda(q);
        c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
        if (m.y) { ry = true; arriba ??= b.top - q.scrollTop; } if (m.x) rx = true;
        if (!ry) { fijo.t = Math.max(fijo.t, b.top); fijo.b = Math.min(fijo.b, b.bottom); }
        if (!rx) { fijo.l = Math.max(fijo.l, b.left); fijo.r = Math.min(fijo.r, b.right); }
      }
      if (s.position === "fixed") break;
    }
    return { c, fijo, ry, rx, arriba };
  };
  window.__mide = (touch) => {
    const R = raiz(), avisos = [], textos = [], cajas = [], mandos = [], pon = (tipo, e, txt, dato) => avisos.push({ tipo, sel: nombre(e), txt: txt.slice(0, 60), dato });
    document.querySelectorAll("[data-aud]").forEach((x) => x.removeAttribute("data-aud"));
    for (const e of R.querySelectorAll("*")) {
      if (e.closest("svg") || /^(SCRIPT|STYLE)$/.test(e.tagName) || !visible(e)) continue;
      const cs = getComputedStyle(e), m = rueda(e);
      if (m.x && e.tagName !== "INPUT") pon("horizontal", e, "", `${e.scrollWidth} en ${e.clientWidth} px`);
      const z = zona(e), mando = e.matches(MANDO);
      if (mando) {
        const b = e.getBoundingClientRect(), v = { l: Math.max(b.left, z.c.l), t: Math.max(b.top, z.c.t), r: Math.min(b.right, z.c.r), b: Math.min(b.bottom, z.c.b) };
        if (v.r - v.l > 4 && v.b - v.t > 4) mandos.push({ e, v, b });
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2, min = touch ? 44 : 28;
        if (!e.disabled && (b.width < min - 0.5 || b.height < min - 0.5) && cx > z.c.l && cx < z.c.r && cy > z.c.t + 2 && cy < z.c.b - 2) {
          const da = (x, y) => { const h = document.elementFromPoint(x, y); return h && (h === e || e.contains(h) || h.closest("label")?.contains(e)); }, d = min / 2 - 1;
          const ok = (b.width >= min - 0.5 || (da(cx - d, cy) && da(cx + d, cy))) && (b.height >= min - 0.5 || (da(cx, cy - d) && da(cx, cy + d)));
          if (!ok) pon("pequeño", e, (e.textContent || e.title || e.type || "").trim(), `${Math.round(b.width)}×${Math.round(b.height)} < ${min}`);
        }
        if (!z.ry && (b.top < z.fijo.t - 2 || b.bottom > z.fijo.b + 2) || !z.rx && (b.left < z.fijo.l - 2 || b.right > z.fijo.r + 2)) pon("fuera", e, (e.textContent || "").trim(), "control recortado");
      }
      // Texto propio (nodos de texto directos) o valor de un campo
      const rs = [];
      if (e.tagName === "INPUT" && e.type === "text") { const b = e.getBoundingClientRect(); if (e.value || e.placeholder) rs.push({ left: b.left + 2, right: Math.min(b.right, b.left + 60), top: b.top + 4, bottom: b.bottom - 4 }); if (e.scrollWidth > e.clientWidth + 1) pon("cortado", e, e.value, "campo"); }
      else for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim()) { const q = document.createRange(); q.selectNodeContents(n); rs.push(...q.getClientRects()); }
      const txt = (e.tagName === "INPUT" ? e.value || e.placeholder : [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).join(" ")).trim().replace(/\s+/g, " ");
      if (!rs.length || !txt) continue;
      if (cs.textOverflow === "ellipsis" && cs.overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) pon("cortado", e, txt, `elipsis ${e.scrollWidth} en ${e.clientWidth} px`);
      const fs = parseFloat(cs.fontSize), des = !!e.closest(":disabled,[aria-disabled=true],.locked,.claimed,.sold,.dim,.cp-lv.dim");
      const caja = e.closest("button,.btn,.chip,.panel,.tile,.card,.tier,.sc-tile,.slotrow,.zone,.ct-row,.sumloot-item,#toast,#prompt,.eqicon"), kb = caja?.getBoundingClientRect(), kr = caja ? rueda(caja) : {}, elipsis = cs.textOverflow === "ellipsis" && cs.overflowX !== "visible"; // (los puntos suspensivos ya están avisados arriba; un panel con desplazamiento propio no se «desborda»)
      let dicho = false;
      for (const q of rs) {
        if (q.right - q.left < 1) continue;
        const h = q.bottom - q.top, k = Math.max(0, (h - fs * 0.8) / 2), r = { l: q.left, t: q.top + k, r: q.right, b: q.bottom - k };
        if (!dicho && (!z.rx && !elipsis && (r.l < z.fijo.l - 2 || r.r > z.fijo.r + 2) || !z.ry && (r.t < z.fijo.t - 2 || r.b > z.fijo.b + 2))) { dicho = true; const f = z.fijo, v = r.l < -2 || r.r > innerWidth + 2 || r.t < -2 || r.b > innerHeight + 2; pon(v ? "fuera" : "cortado", e, txt, `sale ${Math.round(Math.max(f.l - r.l, r.r - f.r, f.t - r.t, r.b - f.b))} px`); }
        if (!dicho && z.ry && z.arriba != null && r.t < z.arriba - 2) { dicho = true; pon("fuera", e, txt, "por encima del origen de su lista"); }
        if (!dicho && kb && !elipsis && (!kr.x && (r.l < kb.left - 2 || r.r > kb.right + 2) || !kr.y && (r.t < kb.top - 2 || r.b > kb.bottom + 2)) && !caja.classList.contains("sub")) { dicho = true; pon("desborda", e, txt, `sale ${Math.round(Math.max(kb.left - r.l, r.r - kb.right, kb.top - r.t, r.b - kb.bottom))} px de ${nombre(caja)}`); }
        const v = { l: Math.max(r.l, z.c.l), t: Math.max(r.t, z.c.t), r: Math.min(r.r, z.c.r), b: Math.min(r.b, z.c.b) };
        if (v.r - v.l < 3 || v.b - v.t < Math.min(5, (r.b - r.t) * 0.7)) continue;
        cajas.push({ e, v, txt });
        textos.push({ sel: nombre(e), txt: txt.slice(0, 60), r: [v.l, v.t, v.r, v.b].map(Math.round), min: des ? 3 : fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700) ? 3 : 4.5, des });
      }
      e.setAttribute("data-aud", "");
    }
    const pisa = (a, c, m) => Math.min(a.r, c.r) - Math.max(a.l, c.l) > m && Math.min(a.b, c.b) - Math.max(a.t, c.t) > m;
    for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) { const a = cajas[i], c = cajas[j]; if (a.e === c.e || !pisa(a.v, c.v, 2)) continue; avisos.push({ tipo: "solape", sel: `${nombre(a.e)} ✕ ${nombre(c.e)}`, txt: `${a.txt.slice(0, 30)} / ${c.txt.slice(0, 30)}`, dato: "texto con texto" }); }
    for (let i = 0; i < mandos.length; i++) {
      const a = mandos[i];
      for (let j = i + 1; j < mandos.length; j++) { const c = mandos[j]; if (a.e.contains(c.e) || c.e.contains(a.e) || !pisa(a.v, c.v, 3)) continue; avisos.push({ tipo: "solape", sel: `${nombre(a.e)} ✕ ${nombre(c.e)}`, txt: `${a.e.textContent.trim().slice(0, 24)} / ${c.e.textContent.trim().slice(0, 24)}`, dato: "control con control" }); }
      for (const c of cajas) if (!a.e.contains(c.e) && !c.e.contains(a.e) && !(a.e.closest("label") && a.e.closest("label") === c.e.closest("label")) && pisa(a.v, c.v, 3)) avisos.push({ tipo: "solape", sel: `${nombre(a.e)} ✕ ${nombre(c.e)}`, txt: `${a.e.textContent.trim().slice(0, 24)} / ${c.txt.slice(0, 30)}`, dato: "control sobre texto" });
    }
    return { avisos, textos };
  };
}

// ---------- Imagen y contraste ----------
/** Lector de PNG mínimo (RGB/RGBA de 8 bits, lo que da Playwright): sin dependencias. */
function png(buf) {
  let o = 8, w = 0, h = 0, n = 3; const idat = [];
  while (o < buf.length) { const len = buf.readUInt32BE(o), id = buf.toString("latin1", o + 4, o + 8); if (id === "IHDR") { w = buf.readUInt32BE(o + 8); h = buf.readUInt32BE(o + 12); n = buf[o + 17] === 6 ? 4 : 3; } else if (id === "IDAT") idat.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(idat)), paso = w * n, d = Buffer.alloc(paso * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (paso + 1)], src = y * (paso + 1) + 1, dst = y * paso;
    for (let x = 0; x < paso; x++) {
      const a = x >= n ? d[dst + x - n] : 0, u = y ? d[dst + x - paso] : 0, c = x >= n && y ? d[dst + x - paso - n] : 0; let v = raw[src + x];
      if (f === 1) v += a; else if (f === 2) v += u; else if (f === 3) v += (a + u) >> 1; else if (f === 4) { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      d[dst + x] = v & 255;
    }
  }
  return { w, h, n, d };
}
function contraste(fondo, tinta, [l, t, r, b]) {
  const lum = (im, x, y) => { const i = (y * im.w + x) * im.n, c = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * c(im.d[i]) + 0.7152 * c(im.d[i + 1]) + 0.0722 * c(im.d[i + 2]); };
  const F = [], T = [];
  for (let y = Math.max(0, t); y < Math.min(b, fondo.h); y++) for (let x = Math.max(0, l); x < Math.min(r, fondo.w); x += 2) { F.push(lum(fondo, x, y)); T.push(lum(tinta, x, y)); }
  if (F.length < 6) return null;
  const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], f = med(F), k = med(T);
  return (Math.max(f, k) + 0.05) / (Math.min(f, k) + 0.05);
}

// ---------- Tablas ----------
function tabla() {
  const i = process.argv.indexOf("--tabla"), A = leer(process.argv[i + 1]), D = leer(process.argv[i + 2]), tams = [...new Set(D.map((x) => x.tam))].sort((a, c) => a.endsWith("t") - c.endsWith("t") || parseInt(a) - parseInt(c));
  const n = (L, f) => L.filter(f).reduce((s, x) => s + x.avisos.filter((a) => a.tipo !== "fallo").length, 0);
  console.log(`| Menú | ${tams.join(" | ")} |\n|---|${tams.map(() => "---").join("|")}|`);
  for (const m of [...new Set(D.map((x) => x.menu))].sort()) console.log(`| ${m} | ${tams.map((t) => `${n(A, (x) => x.menu === m && x.tam === t)} → ${n(D, (x) => x.menu === m && x.tam === t)}`).join(" | ")} |`);
  console.log(`| **Total** | ${tams.map((t) => `**${n(A, (x) => x.tam === t)} → ${n(D, (x) => x.tam === t)}**`).join(" | ")} |`);
  console.log(`\n| Tipo | ${tams.join(" | ")} |\n|---|${tams.map(() => "---").join("|")}|`);
  const k = (L, t, tipo) => L.filter((x) => x.tam === t).reduce((s, x) => s + x.avisos.filter((a) => a.tipo === tipo).length, 0);
  for (const tipo of TIPOS) console.log(`| ${tipo} | ${tams.map((t) => `${k(A, t, tipo)} → ${k(D, t, tipo)}`).join(" | ")} |`);
}
function lista() {
  const tam = arg("tam"), solo = new RegExp(arg("solo", ".")), tipo = arg("tipo"), g = new Map();
  for (const x of leer(arg("lista"))) if ((!tam || x.tam === tam) && solo.test(x.menu)) for (const a of x.avisos) if (!tipo || a.tipo === tipo) { const k = `${a.tipo} · ${a.sel}`; const e = g.get(k) ?? { n: 0, m: new Set(), t: new Set(), ej: [] }; e.n++; e.m.add(x.menu); e.t.add(x.tam); if (e.ej.length < 2) e.ej.push(`«${a.txt}» ${a.dato}`); g.set(k, e); }
  for (const [k, e] of [...g].sort((a, c) => c[1].n - a[1].n)) console.log(`${e.n}× ${k}  [${[...e.t].join(" ")}] {${[...e.m].slice(0, 5).join(", ")}${e.m.size > 5 ? "…" : ""}} ${e.ej.join(" | ")}`);
}
