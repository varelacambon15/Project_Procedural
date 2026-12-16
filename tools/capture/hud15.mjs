// Captura del HUD de combate (vida + arma) para revisar el rediseño sci-fi/cyber.
// Uso: node tools/capture/hud15.mjs <antes|despues|mid|low|baja> [puerto] [ancho] [alto]
// Uso (súper): node tools/capture/hud15.mjs super <antes|v1|v2> <0|50|100|use> [puerto] [ancho] [alto]
// Uso (vida): node tools/capture/hud15.mjs vida <v1|v2> <normal|media|baja|trauma> [puerto] [ancho] [alto]
// Uso (mira): node tools/capture/hud15.mjs xh [puerto] [ancho] [alto]  ← recorre tipos reales de arma
// Uso (granadas): node tools/capture/hud15.mjs nade <3|0> [puerto] [ancho] [alto]  ← cuenta real de la bolsa
// Uso (fotogramas): node tools/capture/hud15.mjs full [puerto] [ancho] [alto]  ← pantalla completa + contraste hp
// Uso (escudo): node tools/capture/hud15.mjs shield <full|half|cero|noarm> [puerto] [ancho] [alto]  ← armadura real + barra #pshield (16-12)
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const TAG = process.argv[2] ?? "antes";
const SP_VARIANT = process.argv[3] ?? "v1"; /* antes = tal y como está sin tocar clases */
const SP_CHARGE = process.argv[4] ?? "100";
const SP = TAG === "super";
const HPM = TAG === "vida" && /^v[12]$/.test(process.argv[3] ?? "");
const HP_VARIANT = HPM ? process.argv[3] : "v1";
const HP_STATE = HPM ? (process.argv[4] ?? "normal") : "normal";
const NADE = TAG === "nade";
const NADE_N = NADE ? (process.argv[3] ?? "3") : "3";
const SH = TAG === "shield"; // escudo de armadura (16-12)
const SH_STATE = SH ? (process.argv[3] ?? "full") : "full";
const FULL = TAG === "full";
/* Glifos reales de los módulos (se leen del fuente: si falta uno en el navegador, la captura lo dice). */
const SP_GLYPH_CHARS = SP ? [...new Set([...(((await readFile("src/game/supers.ts", "utf8")).match(/export const SUPER_GLYPH[^=]+=\s*\{([^}]*)\}/)?.[1] ?? "").matchAll(/:\s*"([^"]+)"/g)).map((m) => m[1])])] : [];
const PORT = SP || HPM ? +(process.argv[5] || 5312) : NADE || SH ? +(process.argv[4] || 5312) : +(process.argv[3] || 5312);
const W = SP || HPM ? +(process.argv[6] || 1280) : NADE || SH ? +(process.argv[5] || 1280) : +(process.argv[4] || 1280);
const H = SP || HPM ? +(process.argv[7] || 720) : NADE || SH ? +(process.argv[6] || 720) : +(process.argv[5] || 720);
const OUT = "docs/capturas/hud";
await mkdir(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.setDefaultTimeout(120000); // el arranque con swiftshader y el primer transform de Vite van lentos
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
/* Con Vite en frío la primera pasada se pasa de tiempo (re-optimiza dependencias): se reintenta
   el goto + esperar __game antes de dar la captura por fallida. */
for (let attempt = 1; ; attempt++) {
  try {
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
    break;
  } catch (e) {
    if (attempt >= 3) throw e;
    process.stderr.write(`intento ${attempt} fallido: ${String(e.message).split("\n")[0]} (reintento)\n`);
  }
}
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
/* --- MODO ESCUDO (16-12): armadura real puesta y estado de la barra #pshield; congelado para que la captura no se autorellene --- */
if (SH) {
  await p.evaluate(async ([st]) => {
    const g = window.__game;
    g.inv.armors = []; g.inv.worn = { head: null, torso: null, legs: null };
    if (st !== "noarm") { // piezas reales por la vía de siempre (makeArmor + worn por uid)
      const mod = await import("/src/game/armor.ts");
      for (const [seed, sl] of [[4242, "head"], [4243, "torso"], [4244, "legs"]]) { const a = mod.makeArmor(seed, sl, "epica", "standard"); g.inv.armors.push(a); g.inv.worn[sl] = a.uid; }
    }
    g.applyPerks(); // tope y regen salen de ArmorTotals real
    g.pshield.freeze = true;
    if (st === "half") g.pshield.value = Math.round(g.pshield.cap / 2); else if (st === "cero") g.pshield.value = 0;
    g.inv.changed?.();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, [SH_STATE]);
}
// Espera a que el icono del arma tenga imagen (miniatura) o SVG; con o sin, seguimos.
await p.waitForFunction(() => { const el = document.getElementById("wicon"); return el && (el.querySelector("img")?.src.startsWith("data:") || el.querySelector("svg")); }, null, { timeout: 20000 }).catch(() => undefined);
await p.waitForTimeout(1400);
/* --- MODO SÚPER: prepara carga/variante reales y captura la banda inferior (para ver solapes) --- */
const spPre = SP ? await p.evaluate(async ([variant, charge]) => {
  const g = window.__game, el = document.getElementById("superhud");
  /* El módulo se da por la vía real (se añade a los poseídos), no forzando devUnlock. */
  g.inv.supersOwned = [...new Set([...(g.inv.supersOwned ?? []), "timestop"])];
  g.inv.superId = "timestop";
  /* Granada y equipamiento reales: sin ellos #eqdock mide 0 y la prueba de solapes no vale nada.
     makeGrenade no está en la API de pruebas, así que se importa el módulo real (lo sirve Vite). */
  if (!g.inv.grenade) { const mod = await import("/src/game/grenades.ts"); g.inv.grenades.push(mod.makeGrenade(4242, "frag", "epica")); g.inv.grenadeActive = g.inv.grenades.length - 1; }
  if (!g.inv.gadget && typeof g.makeGadget === "function") { g.inv.gadgets.push(g.makeGadget(4242, "mine", "epica")); g.inv.gadgetActive = g.inv.gadgets.length - 1; }
  g.inv.changed?.();
  const before = el.className;
  if (variant === "v2") { el.classList.remove("sp-v1"); el.classList.add("sp-v2"); } // v1 = la por defecto: no se toca
  const set = charge === "use" ? 1 : Math.max(0, Math.min(100, +charge || 0)) / 100;
  g.meter.charge = set;
  if (charge === "use") { if (g.meter.use()) g.sfx.cast(g.inv.superId); }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { variantClass: el.className, keptClass: before, hasSuper: g.inv.hasSuper(g.inv.superId), charge: g.meter.charge, ready: g.meter.ready, casting: g.sfx.casting, activeLeft: g.sfx.activeLeft, activeTotal: g.sfx.activeTotal };
}, [SP_VARIANT, SP_CHARGE]) : null;
if (SP && SP_CHARGE === "use") await p.waitForTimeout(700); // que el anillo se vea ya en consumo, no al 100 %
const shots = SP || HPM || TAG === "xh" || NADE || FULL || SH ? [] : [["#phealth", "vida"], ["#weaponhud", "arma"], ["#radarhud", "radar"], ["#eqdock", "equipo"]];
for (const [sel, name] of shots) await p.locator(sel).screenshot({ path: `${OUT}/${name}_${TAG}_${W}.png` }).catch(() => undefined);
if (SH) {
  await p.waitForTimeout(500); // barras asentadas
  await p.screenshot({ path: `${OUT}/escudo_${SH_STATE}_${W}x${H}.png` });
  const shDom = await p.evaluate(([st]) => {
    const g = window.__game, el = document.getElementById("pshield"), i = el.querySelector("i");
    const r = (x) => { const q = x.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
    return { game: g.state, shield: st, cap: g.pshield.cap, value: Math.round(g.pshield.value * 10) / 10, hidden: el.hidden, track: r(el), fill: r(i), styleWidth: i.style.width || "0",
      cells: getComputedStyle(el, "::after").backgroundImage.includes("repeating-linear-gradient"), fillBg: getComputedStyle(i).backgroundImage.slice(0, 70), fillColor: getComputedStyle(i).backgroundColor,
      worn: { ...g.inv.worn }, armors: g.inv.armors.map((a) => ({ slot: a.slot, shieldMax: a.shieldMax, epic: a.epic ?? null })), hp: { value: g.php.value, max: g.php.max } };
  }, [SH_STATE]);
  await mkdir(`${OUT}/medidas`, { recursive: true });
  writeFileSync(`${OUT}/medidas/escudo_${SH_STATE}_${W}x${H}.dom.json`, JSON.stringify({ size: [W, H], dom: shDom, errs: errs.slice(0, 6) }, null, 1));
  console.log(JSON.stringify({ shield: SH_STATE, cap: shDom.cap, value: shDom.value, hidden: shDom.hidden, fill: shDom.fill, errs: errs.slice(0, 4) }));
}
if (SP) {
  const band = Math.round(H * 0.4);
  await p.screenshot({ path: `${OUT}/super_${SP_VARIANT}_${SP_CHARGE}_${W}.png`, clip: { x: 0, y: H - band, width: W, height: band } });
  if (SP_CHARGE === "100") await p.locator("#superhud").screenshot({ path: `${OUT}/super_${SP_VARIANT}_100_chip_${W}.png` }).catch(() => undefined);
  if (SP_CHARGE === "100" || SP_CHARGE === "use") await p.screenshot({ path: `${OUT}/pantalla_super_${SP_VARIANT}_${SP_CHARGE}_${W}.png` });
}
/* --- MODO VIDA: variante de barra y estado reales; con trauma se captura la traza a mitad de retardo --- */
if (HPM) {
  const HPVAL = { normal: 74, media: 45, baja: 20 };
  await p.evaluate(async ([v, start]) => {
    const el = document.getElementById("phealth"), g = window.__game;
    if (v === "v2") { el.classList.remove("hp-v1"); el.classList.add("hp-v2"); }
    g.php.noRegen = true; g.php.value = start;
    try { // escudo real (16-12): pieza épica puesta por la vía de siempre; demuestra que sus celdas siguen
      const mod = await import("/src/game/armor.ts");
      const a = mod.makeArmor(4242, "torso", "epica", "standard");
      g.inv.armors.push(a); g.inv.worn.torso = a.uid; g.applyPerks();
      g.pshield.freeze = true; g.pshield.value = Math.round(g.pshield.cap * 0.4);
    } catch { }
  }, [HP_VARIANT, HP_STATE === "trauma" ? 74 : HPVAL[HP_STATE] ?? 74]);
  await p.waitForTimeout(1200); // relleno y traza asentados
  if (HP_STATE === "trauma") { await p.evaluate(() => { window.__game.php.value = 18; }); await p.waitForTimeout(380); } // la traza aún abierta (retardo 0,15 s + 0,55 s)
  await p.screenshot({ path: `${OUT}/vida_${HP_VARIANT}_${HP_STATE}_${W}.png`, clip: { x: 0, y: H - 160, width: Math.min(720, W), height: 160 } });
  await p.locator("#phealth").screenshot({ path: `${OUT}/vida_${HP_VARIANT}_${HP_STATE}_chip_${W}.png` }).catch(() => undefined);
  await p.screenshot({ path: `${OUT}/pantalla_vida_${HP_VARIANT}_${HP_STATE}_${W}.png` });
}
/* --- MODO GRANADAS: cuenta real de la bolsa (3 = plena, 0 = agotada) y sonda de rects ---
   Se congela la recarga (recharge enorme) para que la captura no se autorellene durante el retrato. */
if (NADE) {
  await p.evaluate(async ([n]) => {
    const g = window.__game;
    if (!g.inv.grenades.some((x) => x.kind === "frag")) { const mod = await import("/src/game/grenades.ts"); g.inv.grenades.push(mod.makeGrenade(4242, "frag", "epica")); }
    g.inv.grenadeActive = g.inv.grenades.findIndex((x) => x.kind === "frag");
    g.inv.changed?.();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // syncNade equipa la granada real
    if (g.inv.grenade) g.inv.grenade.recharge = 9999;
    g.pouch.charges = Math.max(0, +n || 0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, [NADE_N]);
  await p.waitForTimeout(500);
  await p.locator("#eqdock").screenshot({ path: `${OUT}/granadas_${NADE_N}_chip_${W}.png` }).catch(() => undefined);
  const band = Math.round(H * 0.4);
  await p.screenshot({ path: `${OUT}/granadas_${NADE_N}_${W}.png`, clip: { x: 0, y: H - band, width: W, height: band } });
}
const nade = NADE ? await p.evaluate(([n]) => {
  const g = window.__game, el = document.getElementById("nadehud"), eq = document.getElementById("eqdock");
  const r = (x) => { if (!x) return null; const q = x.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
  const inter = (a, b) => (!a || !b ? null : Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)));
  const cnt = el.querySelector(".eqcount"), rc = el.querySelector(".eqrc i");
  const boxes = { nade: r(el), eqdock: r(eq), superhud: r(document.getElementById("superhud")), gadget: r(document.getElementById("gadgethud")), weaponhud: r(document.getElementById("weaponhud")), crhud: r(document.getElementById("crhud")) };
  return { n, charges: g.pouch.charges, max: g.inv.grenade?.charges ?? null, kind: g.inv.grenade?.kind ?? null, rarity: g.inv.grenade?.rarity ?? null, hidden: el.hidden, text: cnt?.textContent ?? null, color: getComputedStyle(el).color, countColor: cnt ? getComputedStyle(cnt).color : null, reserveColor: cnt?.querySelector("small") ? getComputedStyle(cnt.querySelector("small")).color : null, rcShown: !!rc, rcW: rc ? Math.round(rc.getBoundingClientRect().width) : null, boxes, overlaps: Object.fromEntries(["superhud", "gadget", "weaponhud", "crhud"].map((k) => [k, inter(boxes.nade, boxes[k])])) };
}, [NADE_N]) : null;
/* --- MODO FOTOGRAMA (full): pantalla completa (1920×1080) con el nivel detrás y la misma arma y
   cámara para todo el lote; los estados se fijan por la vía real (bolsa, medidor, php). La sonda de
   contraste compara la luminancia media de la línea de vida con su alrededor inmediato (bandas de
   14 px, excluida la propia línea) sobre los píxeles del PNG. Salida: docs/capturas/hud/completos +
   docs/capturas/hud/medidas/fotogramas-full.json. --- */
let full = null;
if (FULL) {
  const FD = `${OUT}/completos`; await mkdir(FD, { recursive: true }); await mkdir(`${OUT}/medidas`, { recursive: true });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const probeRect = () => p.evaluate(() => {
    const el = document.getElementById("phealth"), tr = el.querySelector(".ptrack.hp"), fi = tr.querySelector("i");
    const a = tr.getBoundingClientRect(), b = fi.getBoundingClientRect();
    return { x: b.left, y: a.top, h: a.height, cy: a.top + a.height / 2, w: b.width };
  });
  const contrast = async (file, q, v) => {
    const data = (await readFile(file)).toString("base64");
    return p.evaluate(async ([d, r, varv]) => {
      const img = new Image(); img.src = "data:image/png;base64," + d; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
      const lum = (x, y, w, h) => { const px = ctx.getImageData(Math.max(0, Math.round(x)), Math.max(0, Math.round(y)), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).data; let s = 0, n = 0; for (let i = 0; i < px.length; i += 4) { s += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]; n++; } return [s / n, n]; };
      const line = varv === "v1" ? { x: r.x, y: r.cy - 1, w: r.w, h: 2 } : { x: r.x, y: r.y, w: Math.max(4, r.w - 9), h: r.h }; /* v2: fuera la punta biselada (no rellena) */
      const [lL, lN] = lum(line.x, line.y, line.w, line.h);
      const [uL, uN] = lum(line.x - 4, line.y - 14, line.w + 8, 14);
      const [dL, dN] = lum(line.x - 4, line.y + line.h, line.w + 8, 14);
      const aL = (uL * uN + dL * dN) / (uN + dN);
      return { lineLum: Math.round(lL * 10) / 10, aroundLum: Math.round(aL * 10) / 10, delta: Math.round((lL - aL) * 10) / 10, lineW: Math.round(line.w), samples: Math.round(lN + uN + dN) };
    }, [data, q, v]);
  };
  const g0 = await p.evaluate(async () => {
    const g = window.__game;
    if (!g.inv.grenades.some((x) => x.kind === "frag")) { const mod = await import("/src/game/grenades.ts"); g.inv.grenades.push(mod.makeGrenade(4242, "frag", "epica")); }
    g.inv.grenadeActive = g.inv.grenades.findIndex((x) => x.kind === "frag");
    g.inv.supersOwned = [...new Set([...(g.inv.supersOwned ?? []), "timestop"])]; g.inv.superId = "timestop";
    if (!g.inv.gadget && typeof g.makeGadget === "function") { g.inv.gadgets.push(g.makeGadget(4242, "mine", "epica")); g.inv.gadgetActive = g.inv.gadgets.length - 1; }
    g.inv.changed?.();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (g.inv.grenade) g.inv.grenade.recharge = 9999; /* recarga congelada: la cuenta no cambia durante el lote */
    g.php.noRegen = true; g.php.shield = 40; g.php.shieldMax = 100;
    return { grenade: g.inv.grenade?.kind ?? null, super: g.inv.superId, gadget: g.inv.gadget?.kind ?? null };
  });
  const shotsOut = [];
  const shot = async (name) => { const f = `${FD}/${name}.png`; await p.screenshot({ path: f }); shotsOut.push(name); return f; };
  /* granadas: 3 = bolsa plena (sin barra de recarga), 0 = agotada (recarga al 0 %) */
  for (const n of [3, 0]) { await p.evaluate((v) => { window.__game.pouch.charges = v; }, n); await wait(300); await shot(`granadas-${n}`); }
  /* munición: LMG 4242 lleno y luego ≤25 % (ámbar el contador entero a la vez); se rellena para el resto */
  await shot("municion-normal");
  await p.evaluate(() => { const g = window.__game; g.gun.item.ammo = Math.max(1, Math.round((g.gun.item.spec.stats.cargador || 30) * 0.12)); g.inv.changed?.(); }); await wait(400);
  await shot("municion-baja");
  await p.evaluate(() => { const g = window.__game; g.gun.item.ammo = g.gun.item.spec.stats.cargador; g.inv.changed?.(); }); await wait(400);
  /* vida: las dos variantes al 100 % y al ~40 %, asentadas (traza sin volar) + contraste de píxeles */
  const contrastes = {};
  for (const v of ["v1", "v2"]) {
    for (const pct of [100, 40]) {
      await p.evaluate(([vv, pc]) => { const el = document.getElementById("phealth"); el.classList.remove("hp-v1", "hp-v2"); el.classList.add("hp-" + vv); const g = window.__game; g.php.value = Math.round(g.php.max * pc / 100); }, [v, pct]);
      await wait(pct === 40 ? 1600 : 900); /* en v2 la traza (retardo 0,15 s + 0,55 s) debe quedar asentada */
      const f = await shot(`hp-${v}-${pct}`);
      contrastes[`hp-${v}-${pct}`] = await contrast(f, await probeRect(), v);
    }
  }
  /* súper: 0/50/100 por variante; la carga se reajusta en cada foto (el pasivo suma ~0,4 %/s) */
  const sup = [];
  for (const v of ["v1", "v2"]) {
    for (const ch of [0, 50, 100]) {
      await p.evaluate(([vv, cc]) => { const el = document.getElementById("superhud"); el.classList.remove("sp-v1", "sp-v2"); el.classList.add("sp-" + vv); window.__game.meter.charge = cc / 100; }, [v, ch]);
      await wait(350);
      await shot(`sp-${v}-${ch}`);
      sup.push(await p.evaluate(([vv, cc]) => { const el = document.getElementById("superhud"); const r = (x) => { if (!x) return null; const b = x.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; }; return { variant: vv, charge: cc, state: el.className, box: r(el), shown: el.querySelector(".sp-num")?.textContent?.trim() ?? null, realPct: Math.round(window.__game.meter.charge * 100) }; }, [v, ch]));
    }
  }
  /* créditos: chip real tal cual llega el lote (sin gastar ni ganar) */
  await shot("creditos");
  /* mira: pistola y escopeta reales — único cambio de arma del lote porque el aro se decide por tipo */
  const mira = [];
  for (const [ty, name] of [["pistol", "mira-pistola"], ["shotgun", "mira-escopeta"]]) {
    await p.evaluate(([type]) => { const g = window.__game; const spec = g.gen.generate(777, type, "epica"); const item = { uid: 993000 + type.length, spec, ammo: spec.stats.cargador }; g.inv.set({ area: "equip", index: 0 }, item); g.inv.active = 0; g.inv.changed(); g.gun.equip(item, true); }, [ty]);
    await wait(900);
    await shot(name);
    mira.push(await p.evaluate(() => { const el = document.getElementById("crosshair"), q = (s) => el.querySelector(s); return { type: el.dataset.type, ring: getComputedStyle(q(".ring")).display, dot: getComputedStyle(q(".dot")).display, tk: getComputedStyle(q(".tk")).display }; }));
  }
  writeFileSync(`${OUT}/medidas/fotogramas-full.json`, JSON.stringify({ size: [W, H], base: g0, shots: shotsOut, contrast: contrastes, super: sup, mira, errs: errs.slice(0, 6) }, null, 1));
  full = { shots: shotsOut.length, contrast: contrastes, superOk: sup.every((s) => s.realPct === s.charge), miraRing: mira.map((m) => `${m.type}:${m.ring}`), errs: errs.slice(0, 6) };
}
if (!SP && TAG !== "xh" && !FULL) await p.screenshot({ path: `${OUT}/pantalla_${TAG}_${W}.png` });
/* --- Sonda del súper: carga real vs. trazado, geometría, colores, parpadeos y solapes --- */
const sp = SP ? await p.evaluate(async ({ variant, charge, glyphChars }) => {
  const g = window.__game, el = document.getElementById("superhud");
  const r = (x) => { if (!x) return null; const q = x.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
  const cs = (x, p) => (x ? getComputedStyle(x)[p] : null);
  const fill = el.querySelector(".sp-fill"), track = el.querySelector(".sp-track");
  const bar = el.querySelector(".sp-bar i") ?? el.querySelector(".bar i");
  const vis = (x) => !!x && x.getBoundingClientRect().width > 0;
  let mode = null, shownPct = null, dash = null;
  const ringPct = fill ? Math.round((1 - parseFloat(fill.style.strokeDashoffset || cs(fill, "strokeDashoffset")) / parseFloat(cs(fill, "strokeDasharray"))) * 100) : null;
  const barPct = bar && vis(bar.parentElement) ? Math.round((bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width) * 100) : null;
  if (vis(fill)) { mode = "ring"; shownPct = ringPct; dash = { dasharray: parseFloat(cs(fill, "strokeDasharray")), offset: parseFloat(fill.style.strokeDashoffset || cs(fill, "strokeDashoffset")) }; }
  else if (bar && vis(bar)) { mode = "bar"; shownPct = barPct; }
  const inter = (a, b) => (!a || !b ? null : Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)));
  const boxes = { superhud: r(el), eqdock: r(document.getElementById("eqdock")), nade: r(document.getElementById("nadehud")), gadget: r(document.getElementById("gadgethud")), crhud: r(document.getElementById("crhud")), phealth: r(document.getElementById("phealth")), hint: r(document.getElementById("hint")), weaponhud: r(document.getElementById("weaponhud")) };
  const pairs = ["eqdock", "nade", "gadget", "crhud", "phealth", "hint", "weaponhud"].map((k) => [k, inter(boxes.superhud, boxes[k])]);
  const anim = [el, fill, track, el.querySelector(".sp-glyph"), bar].filter(Boolean).map((x) => ({ cls: x.className.baseVal ?? x.className, name: cs(x, "animationName"), dur: cs(x, "animationDuration"), iter: cs(x, "animationIterationCount"), transition: cs(x, "transitionDuration") }));
  const glyph = el.querySelector(".sp-glyph");
  const cover = await (async () => {
    await (document.fonts?.ready ?? Promise.resolve());
    const c = document.createElement("canvas").getContext("2d");
    c.font = glyph ? [cs(glyph, "fontStyle"), `${cs(glyph, "fontSize")} ${cs(glyph, "fontFamily")}`].join(" ") : "21px sans-serif";
    const missing = c.measureText("\uE000").width; // caja de glifo ausente
    const out = {};
    for (const ch of glyphChars) { const w = Math.round(c.measureText(ch).width * 10) / 10; out[ch] = w === Math.round(missing * 10) / 10 && !/^[\x20-\x7e]$/.test(ch) ? "FALTA" : w; }
    return { font: c.font, missingWidth: Math.round(missing * 10) / 10, shown: glyph ? glyph.textContent : null, widths: out };
  })();
  const expected = g.sfx.activeLeft > 0 ? Math.round((g.sfx.activeLeft / (g.sfx.activeTotal || 1)) * 100) : Math.round(g.meter.charge * 100);
  return { variant, charge, mode, ringPct, barPct, realPct: Math.round(g.meter.charge * 100), inUsePct: expected, shownPct, matches: shownPct !== null && Math.abs(shownPct - expected) <= 1, dash, num: el.querySelector(mode === "bar" ? ".sp-strip .sp-num" : ".sp-dial .sp-num")?.textContent?.trim() ?? null, dial: r(el.querySelector(".sp-dial")), strip: r(el.querySelector(".sp-strip")), name: (el.textContent || "").trim().slice(0, 40), hidden: el.hidden, box: boxes.superhud, boxes, overlaps: Object.fromEntries(pairs), ringStroke: fill ? cs(fill, "strokeWidth") : null, ringColor: fill ? cs(fill, "stroke") : null, trackColor: track ? cs(track, "stroke") : null, glyphColor: glyph ? cs(glyph, "fill") || cs(glyph, "color") : null, glyphSize: glyph ? cs(glyph, "fontSize") : null, state: el.className, anim, cover, activeLeft: g.sfx.activeLeft, activeTotal: g.sfx.activeTotal };
}, { variant: SP_VARIANT, charge: SP_CHARGE, glyphChars: SP_GLYPH_CHARS }) : null;
/* --- Sonda de vida: valor real vs. trazado, ancla 320×16, celdas fuera de la hp y retardo de la traza --- */
const hp = HPM ? await p.evaluate(async ([variant, st, final]) => {
  const g = window.__game, el = document.getElementById("phealth");
  const r = (x) => { const q = x.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
  const track = el.querySelector(".ptrack.hp"), fill = track.querySelector("i"), ghost = el.querySelector(".hpghost");
  if (st === "trauma") {
    g.php.value = 74; await new Promise((res) => setTimeout(res, 900)); g.php.value = 18;
    var samples = []; let t0 = 0; // muestreo de la apertura de la traza tras el golpe
    for (const at of [150, 350, 550]) { await new Promise((res) => setTimeout(res, at - t0)); t0 = at; samples.push({ ms: at, fill: Math.round(fill.getBoundingClientRect().width), ghost: Math.round(ghost.getBoundingClientRect().width) }); }
    var openTrail = samples.some((s) => s.ghost - s.fill > 8);
  } else { g.php.value = final; await new Promise((res) => setTimeout(res, 900)); }
  const fr = track.getBoundingClientRect();
  const shel = document.getElementById("pshield");
  return { variant: el.className, state: st, samples: typeof samples !== "undefined" ? samples : null, openTrail: typeof openTrail !== "undefined" ? openTrail : null, ghostTrans: getComputedStyle(ghost).transitionProperty + " " + getComputedStyle(ghost).transitionDuration + " " + getComputedStyle(ghost).transitionDelay, ghostInline: ghost.style.width, reduceFlash: document.body.classList.contains("reduce-flash"), realPct: Math.round(g.php.value / g.php.max * 100), shownPct: Math.round(fill.getBoundingClientRect().width / fr.width * 100), ghostPct: Math.round(ghost.getBoundingClientRect().width / fr.width * 100), trailPx: Math.round(ghost.getBoundingClientRect().width - fill.getBoundingClientRect().width), phpnum: document.getElementById("phpnum").textContent, anchor: r(track), anchorOk: Math.round(fr.width) === 320 && Math.round(fr.height) === 16 && Math.abs(fr.y - (innerHeight - 53)) <= 1, cellsHp: getComputedStyle(track, "::after").backgroundImage.includes("repeating-linear-gradient"), cellsShield: shel && !shel.hidden ? getComputedStyle(shel, "::after").backgroundImage.includes("repeating-linear-gradient") : "hidden", fillH: getComputedStyle(fill).height, fillClip: getComputedStyle(fill).clipPath, marker: getComputedStyle(fill, "::after").content !== "none", classes: [...el.classList].join(" ") };
}, [HP_VARIANT, HP_STATE, { normal: 74, media: 45, baja: 20 }[HP_STATE] ?? 18]) : null;
/* --- MODO MIRA (xh): equipa tipos reales de arma y comprueba aro/punto/ticks, y que el aro no
   reaparece con disparo/recarga/ADS/táctil/esprint (hud() reescribe dataset.type cada cuadro) --- */
const XH = TAG === "xh" ? [] : null;
if (XH) {
  const crop = { x: Math.round(W / 2 - 120), y: Math.round(H / 2 - 120), width: 240, height: 240 };
  for (const ty of ["pistol", "rifle", "lmg", "sniper", "shotgun"]) {
    await p.evaluate(([type]) => {
      const g = window.__game;
      const spec = g.gen.generate(777, type, "epica");
      const item = { uid: 992000 + type.length, spec, ammo: spec.stats.cargador };
      g.inv.set({ area: "equip", index: 0 }, item); g.inv.active = 0; g.inv.changed();
      g.gun.equip(item, true);
      if (type === "sniper") g.gun.aimT = 0.8; /* el francotirador sin apuntar oculta la mira entera */
    }, [ty]);
    await p.waitForTimeout(650);
    const states = await p.evaluate(async () => {
      const g = window.__game, el = document.getElementById("crosshair"), q = (s) => el.querySelector(s);
      const d = () => ({ type: el.dataset.type, ring: getComputedStyle(q(".ring")).display, dot: getComputedStyle(q(".dot")).display, tk: getComputedStyle(q(".tk")).display });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const out = { idle: d() };
      try { g.gun.crossKick = 1; } catch { } out.disparo = d(); await wait(140); out.disparoEstable = d(); try { g.gun.crossKick = 0; } catch { }
      try { g.gun.reloading = true; } catch { } out.recarga = d(); try { g.gun.reloading = false; } catch { }
      try { g.gun.aimT = 1; } catch { } out.ads = d();
      document.body.classList.add("touch"); out.tactil = d(); document.body.classList.remove("touch");
      try { g.player.sprinting = true; } catch { } out.esprint = d(); try { g.player.sprinting = false; } catch { }
      await wait(450); out.asentado = d();
      return out;
    });
    await p.screenshot({ path: `${OUT}/crosshair_${ty}_${W}.png`, clip: crop });
    XH.push({ type: ty, states });
  }
  await p.evaluate(() => {
    const g = window.__game;
    try { g.inv.set({ area: "equip", index: 0 }, null); g.inv.active = 0; g.inv.changed(); g.gun.equip(null, true); } catch { }
    try { if (g.gun.item) g.gun.item = null; } catch { }
  });
  await p.waitForTimeout(650);
  const fist = await p.evaluate(() => {
    const el = document.getElementById("crosshair"), q = (s) => el.querySelector(s);
    return { type: el.dataset.type, ring: getComputedStyle(q(".ring")).display, dot: getComputedStyle(q(".dot")).display, tk: getComputedStyle(q(".tk")).display };
  });
  await p.screenshot({ path: `${OUT}/crosshair_fists_${W}.png`, clip: { x: Math.round(W / 2 - 120), y: Math.round(H / 2 - 120), width: 240, height: 240 } });
  XH.push({ type: "fists", states: { idle: fist } });
}
// Sonda del refuerzo tras capturar: ganar créditos debe actualizar la cifra real y disparar UN ciclo
// de animación (nunca en bucle), con el icono y el número del mismo color. Se mide dos veces: con el
// ajuste «reducir parpadeo» (por defecto ON, debe suprimir la animación) y con los destellos activados
// (debe existir crgain 0.36s de 1 ciclo), para no dejar CSS muerto.
const crGain = !SP && TAG !== "xh" && !NADE && !FULL ? await p.evaluate(async () => {
  const g = window.__game, box = document.getElementById("crhud"), num = document.getElementById("crnum"), coin = document.querySelector("#crhud .crcoin");
  const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const pulse = async () => {
    const before = g.inv.credits; g.earn(25); await frames();
    const cs = getComputedStyle(box);
    const mid = { gainClass: box.classList.contains("gain"), animationName: cs.animationName, duration: cs.animationDuration, iterations: cs.animationIterationCount, shown: num.textContent, credits: g.inv.credits, coinStroke: coin ? getComputedStyle(coin).stroke : null, digitColor: getComputedStyle(num).color };
    await new Promise((r) => setTimeout(r, 600));
    return { before, mid, finalShown: num.textContent, finalCredits: g.inv.credits, matches: num.textContent === String(g.inv.credits) };
  };
  const reduceFlash = document.body.classList.contains("reduce-flash");
  const conParpadeoReducido = await pulse();
  await new Promise((r) => setTimeout(r, 700)); // guarda de 900 ms del propio refuerzo
  document.body.classList.remove("reduce-flash");
  const conDestellos = await pulse();
  if (reduceFlash) document.body.classList.add("reduce-flash");
  return { reduceFlash, conParpadeoReducido, conDestellos };
}, null) : null;
const meta = await p.evaluate(() => {
  const img = document.querySelector("#wicon img");
  const g = window.__game;
  const r = document.getElementById("radarhud");
  const ammoEl = document.getElementById("ammo"), hp = document.getElementById("phpnum");
  const wlvlEl = document.getElementById("wlvl");
  const crEl = document.getElementById("crhud"), crNumEl = document.getElementById("crnum"), crCoin = document.querySelector("#crhud .crcoin");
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
    cr: { text: crEl?.textContent ?? null, shown: crNumEl?.textContent ?? null, realCredits: g.inv?.credits ?? null, showsRealValue: crNumEl ? crNumEl.textContent === String(g.inv.credits) : null, unit: document.querySelector("#crhud small")?.textContent ?? null, coinColor: crCoin ? getComputedStyle(crCoin).stroke : null, digitColor: cs(crNumEl, "color"), boxColor: cs(crEl, "color"), fontVariant: cs(crEl, "fontVariantNumeric"), border: cs(crEl, "borderTopWidth") + " " + cs(crEl, "borderTopColor"), animCount: cs(crEl, "animationIterationCount"), rect: rect(crEl) },
    ammo: { text: ammoEl?.textContent ?? null, low: ammoEl?.classList.contains("low") ?? null, markup: ammoEl?.innerHTML.slice(0, 60) ?? null, digits: glyphs.length, firstDigit: glyph(glyphs[0]), lastDigit: glyph(glyphs[glyphs.length - 1]), reserve: resDigit, counter: cs(ammoEl, "color"), bg: cs(ammoEl, "backgroundColor") },
    hpnum: { text: hp?.textContent ?? null, color: cs(hp, "color"), shadow: cs(hp, "textShadow"), bg: cs(hp, "backgroundColor") } };
});
console.log(JSON.stringify({ tag: TAG, ...(SP ? { variant: SP_VARIANT, charge: SP_CHARGE, spPre, sp } : {}), ...(HPM ? { variant: HP_VARIANT, state: HP_STATE, hp } : {}), ...(XH ? { xh: XH } : {}), ...(NADE ? { nadeN: NADE_N, nade } : {}), ...(FULL ? { full } : {}), size: [W, H], meta, crGain, errs: errs.slice(0, 6) }));
await b.close();
