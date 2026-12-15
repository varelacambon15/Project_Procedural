// Captura del HUD de combate (vida + arma) para revisar el rediseño sci-fi/cyber.
// Uso: node tools/capture/hud15.mjs <antes|despues|mid|low|baja> [puerto] [ancho] [alto]
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const TAG = process.argv[2] ?? "antes";
const PORT = +(process.argv[3] || 5312);
const W = +(process.argv[4] || 1280), H = +(process.argv[5] || 720);
const OUT = "docs/capturas/hud";
await mkdir(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.goto(`http://localhost:${PORT}/`);
await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
// Montar el hall (newGame carga en diferido) y pasar a "play" (resume fuerza el estado).
await p.evaluate(() => { const g = window.__game; g.newGame(); });
await p.waitForFunction(() => document.getElementById("loading")?.hidden === true, null, { timeout: 60000 }).catch(() => undefined);
await p.evaluate(() => { const g = window.__game; g.resume(); });
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 15000 }).catch(() => undefined);
// El hall empieza sin arma: fabricamos un ítem (Item = {uid,spec,ammo}) y lo equipamos para ver el HUD.
await p.evaluate(() => {
  const g = window.__game;
  if (g.gun.item) return;
  try {
    // LMG: cargador grande, así el contador tiene varios dígitos y se puede comparar el primero con el último.
    const spec = g.gen.generate(4242, "lmg", "epica"); g.gen.refresh?.(spec); /* spec.level: el nivel real que tira el generador con esa semilla */
    const item = { uid: 990001, spec, ammo: spec.stats.cargador };
    g.inv.set({ area: "equip", index: 0 }, item); g.inv.active = 0; g.inv.changed();
    g.gun.equip(item, true);
  } catch (e) { /* el HUD se ve igual sin arma */ }
});
// Fija la vida para ver el llenado; congela la regeneración para que la captura sea estable.
await p.evaluate((tag) => { const g = window.__game; g.php.noRegen = true; g.php.value = tag === "low" ? 20 : tag === "mid" ? 45 : 74; if (tag === "baja" && g.gun.item) g.gun.item.ammo = Math.max(1, Math.round((g.gun.item.spec.stats.cargador || 30) * 0.12)); const d = (g.dummies || []).find((x) => x.alive); if (d) { d.group.visible = true; d.group.position.set(g.player.pos.x + 10, 0, g.player.pos.z - 14); } }, TAG);
// Espera a que el icono del arma tenga imagen (miniatura) o SVG; con o sin, seguimos.
await p.waitForFunction(() => { const el = document.getElementById("wicon"); return el && (el.querySelector("img")?.src.startsWith("data:") || el.querySelector("svg")); }, null, { timeout: 20000 }).catch(() => undefined);
await p.waitForTimeout(1400);
await p.locator("#phealth").screenshot({ path: `${OUT}/vida_${TAG}_${W}.png` }).catch(() => undefined);
await p.locator("#weaponhud").screenshot({ path: `${OUT}/arma_${TAG}_${W}.png` }).catch(() => undefined);
await p.locator("#radarhud").screenshot({ path: `${OUT}/radar_${TAG}_${W}.png` }).catch(() => undefined);
await p.locator("#eqdock").screenshot({ path: `${OUT}/equipo_${TAG}_${W}.png` }).catch(() => undefined);
await p.screenshot({ path: `${OUT}/pantalla_${TAG}_${W}.png` });
const meta = await p.evaluate(() => {
  const img = document.querySelector("#wicon img");
  const g = window.__game;
  const r = document.getElementById("radarhud");
  const ammoEl = document.getElementById("ammo"), hp = document.getElementById("phpnum");
  const wlvlEl = document.getElementById("wlvl");
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const cs = (el, prop) => (el ? getComputedStyle(el)[prop] : null);
  // Color real de cada dígito del cargador: se mide sobre el elemento que pinta el glifo (se excluye <small>, que es la reserva).
  const glyphs = [];
  const walk = (el) => { for (const n of el.childNodes) { if (n.nodeType === 3) { for (const ch of n.textContent) if (/\d/.test(ch)) glyphs.push({ ch, el: n.parentElement }); } else if (n.nodeType === 1 && n.tagName !== "SMALL") walk(n); } };
  if (ammoEl) walk(ammoEl);
  const glyph = (g) => (g ? { char: g.ch, paintedBy: (g.el.id ? "#" + g.el.id : g.el.tagName.toLowerCase()) + (g.el.className ? "." + String(g.el.className).split(" ")[0] : ""), color: getComputedStyle(g.el).color } : null);
  const res = ammoEl?.querySelector("small");
  const resDigit = res && [...res.childNodes].some((n) => n.nodeType === 3 && /\d/.test(n.textContent)) ? { paintedBy: "#" + (res.className || "small"), color: getComputedStyle(res).color } : null;
  return { state: g.state, hasItem: !!g.gun?.item, itemUid: g.gun?.item?.uid ?? null, type: g.gun?.item?.spec?.type ?? null, wiconHasImg: !!img, imgNatural: img ? [img.naturalWidth, img.naturalHeight] : null, wiconHtml: document.getElementById("wicon").innerHTML.slice(0, 40), radar: { hidden: r?.hidden ?? null, blips: document.querySelectorAll("#radarhud .rblips div:not([hidden])").length, ticks: document.querySelectorAll("#radarhud .rtape i").length },
    wlvl: { text: wlvlEl?.textContent ?? null, specLevel: g.gun?.item?.spec?.level ?? null, showsRealLevel: wlvlEl && g.gun?.item ? wlvlEl.textContent.includes(String(g.gun.item.spec.level)) : null, color: cs(wlvlEl, "color"), border: cs(wlvlEl, "borderTopColor"), rect: rect(wlvlEl), weaponhud: rect(document.getElementById("weaponhud")) },
    ammo: { text: ammoEl?.textContent ?? null, low: ammoEl?.classList.contains("low") ?? null, markup: ammoEl?.innerHTML.slice(0, 60) ?? null, digits: glyphs.length, firstDigit: glyph(glyphs[0]), lastDigit: glyph(glyphs[glyphs.length - 1]), reserve: resDigit, counter: cs(ammoEl, "color"), bg: cs(ammoEl, "backgroundColor") },
    hpnum: { text: hp?.textContent ?? null, color: cs(hp, "color"), shadow: cs(hp, "textShadow"), bg: cs(hp, "backgroundColor") } };
});
console.log(JSON.stringify({ tag: TAG, size: [W, H], meta, errs: errs.slice(0, 6) }));
await b.close();
