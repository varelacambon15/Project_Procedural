// Paso 4 (solapes de la escopeta): vuelca las cajas por pieza en el espacio del arma y calcula AQUÍ los solapes
// reales de cajas (intersección 3D, no el criterio viejo de «2 ejes») para ver qué toca con qué y cuánto.
// Uso: node tools/capture/solapes.mjs [--url http://[::1]:5173/] [--tipos shotgun,rifle]
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://[::1]:5173/");
const TIPOS = arg("tipos", "shotgun").split(",");

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* */ }
  g.newGame?.(); // (el estado `play` de verdad: con `manual` antes se queda en `title`)
});
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => {
  await p.evaluate(() => { try { window.__game.start.close(); } catch { /* */ } window.__game.state = "play"; });
});
await p.evaluate(() => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
});
const semillas = await p.evaluate(({ tipos }) => {
  const g = window.__game, out = {};
  for (const t of tipos) for (let s = 1; s < 6000; s++) {
    try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { out[t] = { sd: s, nombre: w.name, spec: w }; break; } } catch { /* */ }
  }
  return out;
}, { tipos: TIPOS });

const DUMP = () => {
  const g = window.__game, m = g.gun.model;
  const V = m.group.position.constructor, MM = m.group.matrixWorld.constructor; // (los constructores vivos: el módulo THREE no está global)
  m.group.updateMatrixWorld(true);
  const inv = m.group.matrixWorld.clone().invert();
  const boxEn = (root) => {
    root.updateMatrixWorld(true);
    let box = null;
    const add = (v) => { if (!box) box = { min: v.clone(), max: v.clone() }; else { box.min.min(v); box.max.max(v); } };
    root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const geo = o.geometry; if (!geo || !geo.attributes || !geo.attributes.position) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox, mat = new MM().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < 8; i++) add(new V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(mat));
    });
    return box;
  };
  const partes = [];
  const cajasMalla = []; // (16-12, paso 4) caja por MALLA suelta, no por pieza: una «pieza» tipo culata-varilla son
  // varios cuerpos; la caja de la pieza entera esconde huecos y hace parecer real un roce que no toca superficie.
  for (const pt of m.parts) {
    const bb = boxEn(pt.object); if (!bb) continue;
    let tris = 0, mallas = 0;
    pt.object.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      mallas++;
      tris += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3);
      const mb = boxEn(o);
      if (mb) cajasMalla.push({ rol: pt.role, id: pt.from?.id ?? "?", m: mallas, min: [mb.min.x, mb.min.y, mb.min.z].map((x) => +x.toFixed(4)), max: [mb.max.x, mb.max.y, mb.max.z].map((x) => +x.toFixed(4)) });
    });
    partes.push({ rol: pt.role, id: pt.from?.id ?? "?", pack: pt.from?.pack ?? "?", min: [bb.min.x, bb.min.y, bb.min.z].map((x) => +x.toFixed(4)), max: [bb.max.x, bb.max.y, bb.max.z].map((x) => +x.toFixed(4)), mallas, triangulos: Math.round(tris) });
  }
  return { partes, cajasMalla, anclas: m.handles, sightX: m.sightX, opticX: m.opticX, length: m.length, height: m.height };
};

for (const t of TIPOS) {
  const s = semillas[t];
  if (!s) { console.log(t, "sin semilla"); continue; }
  await p.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 900000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
    for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
  }, s.spec);
  const d = await p.evaluate(DUMP);
  console.log("### " + JSON.stringify({ tipo: t, nombre: s.nombre, semilla: s.sd, ...d }));
  // Criterio (16-12, paso 4), igual que en `armas.mjs`: intersección real en los 3 ejes y al menos un eje con
  // 2 cm de penetración. Las cajas enteras de las piezas son optimistas (una culata-varilla son varios cuerpos),
  // así que se calculan DOS pasos: pieza↔pieza y malla↔malla, y se marca «envoltorio» lo que es un manguito
  // pensado (la caja menor cabe dentro de la mayor en los dos ejes perpendiculares al largo del arma).
  const ext = (q) => Math.max(q.max[0] - q.min[0], q.max[1] - q.min[1], q.max[2] - q.min[2]);
  const CRUDO = 0.02; // un roce de milímetros no es solape
  function pasar(lista, etiqueta) {
    const out = [];
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
      const a = lista[i], c = lista[j];
      if (etiqueta === "malla" && a.rol === c.rol && a.id === c.id) continue; // mallas de la misma pieza: montaje
      const g3 = [Math.min(a.max[0], c.max[0]) - Math.max(a.min[0], c.min[0]), Math.min(a.max[1], c.max[1]) - Math.max(a.min[1], c.min[1]), Math.min(a.max[2], c.max[2]) - Math.max(a.min[2], c.min[2])];
      if (g3.some((x) => x <= 0) || !g3.some((x) => x > CRUDO)) continue;
      const sev = Math.max(...g3) / Math.max(1e-4, Math.min(ext(a), ext(c)));
      const hol = 0.008;
      const dentro = (menor, mayor) => [1, 2].every((e) => menor.min[e] >= mayor.min[e] - hol && menor.max[e] <= mayor.max[e] + hol);
      const env = dentro(a, c) || dentro(c, a);
      out.push({ p: `${a.rol}:${a.id}${etiqueta === "malla" ? "#" + a.m : ""} <-> ${c.rol}:${c.id}${etiqueta === "malla" ? "#" + c.m : ""}`, d: g3.map((x) => +x.toFixed(3)), sev: +(sev * 100).toFixed(1), env });
    }
    out.sort((x, y) => y.sev - x.sev);
    return out;
  }
  for (const [lista, etiqueta] of [[d.partes, "pieza"], [d.cajasMalla || [], "malla"]]) {
    const o = pasar(lista, etiqueta);
    const mal = o.filter((x) => !x.env);
    console.log(`${t} solapes ${etiqueta}: ${o.length} (envoltorios ${o.length - mal.length}, pinchazos ${mal.length})`);
    for (const x of mal.slice(0, 8)) console.log("   ", x.p, JSON.stringify(x.d), x.sev + "%");
  }
}
console.log("errs", JSON.stringify(errs.slice(0, 4)));
await b.close();
