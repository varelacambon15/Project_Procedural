// Genera la galería HTML autocontenida de revólveres combinados (fondo oscuro, agrupada por base,
// filas de 6 tarjetas, rutas relativas revolver/V001.png) a partir del JSON de entrega.
// Uso: node tools/capture/galeria_revolver.mjs <revolver.json> <salida.html>
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const entrada = process.argv[2] ?? "docs/capturas/combinaciones-revolver-16-12/entrega/revolver.json";
const salida = process.argv[3] ?? "revolver.html";
const doc = JSON.parse(await readFile(entrada, "utf8"));

const COLOR = { comun: "#9aa4b2", rara: "#4a9eff", epica: "#b45bff", legendaria: "#ffb347", unica: "#ff5f7a" };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const porBase = new Map();
for (const c of doc.combos) {
  const k = c.base.id;
  if (!porBase.has(k)) porBase.set(k, { base: c.base, items: [] });
  porBase.get(k).items.push(c);
}

const tarjeta = (c) => {
  const accs = [];
  if (c.mira) accs.push(`mira: ${c.mira}`);
  if (c.boca) accs.push(`boca: ${c.boca}`);
  if (c.acabado) accs.push(`acabado: ${c.acabado}`);
  if (c.nivel != null) accs.push(`nivel ${c.nivel}`);
  const swaps = (c.piezasCambiadas ?? []).map((p) => `${p.rol} ← ${p.from}`);
  const cambios = (c.cambios ?? []).filter((x) => !String(x).startsWith("swap:"));
  return `<article class="card">
  <img src="revolver/${esc(c.numero)}.png" alt="${esc(c.nombre)} ${esc(c.numero)}" loading="lazy" width="1280" height="800">
  <div class="cuerpo">
    <div class="fila1"><span class="num">${esc(c.numero)}</span><span class="rar" style="--c:${COLOR[c.rareza] ?? "#9aa4b2"}">${esc(c.rareza)}</span></div>
    <h4>${esc(c.nombre)}</h4>
    <div class="meta">${esc(c.era ?? "—")} · semilla ${esc(c.seed)} · layout ${esc(c.layout)}</div>
    <div class="meta">${esc(accs.join(" · ") || "sin accesorios")}</div>
    ${swaps.length ? `<div class="swaps">piezas: ${esc(swaps.join(", "))}</div>` : ""}
    ${cambios.length ? `<div class="chips">${cambios.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
    <div class="qa">QA brillo ${esc(c.qa?.brillo ?? "—")} · ocupa ${esc(c.qa?.ocupa ?? "—")}</div>
  </div>
</article>`;
};

const secciones = [...porBase.values()].map(({ base, items }) => `<section>
  <h2><span class="et">${esc(base.label)}</span> <code>${esc(base.id)}</code> <span class="cnt">${items.length} combinaciones</span></h2>
  <div class="fila">${items.map(tarjeta).join("\n")}</div>
</section>`).join("\n");

const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Revólveres — combinaciones (V001…)</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #14171c; color: #e6eaf0; font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { padding: 22px 26px 6px; border-bottom: 1px solid #262c35; }
  h1 { margin: 0 0 6px; font-size: 24px; letter-spacing: .2px; }
  .sub { color: #9aa4b2; font-size: 13px; }
  main { padding: 8px 26px 40px; }
  section { margin-top: 26px; }
  h2 { margin: 0 0 10px; font-size: 17px; display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
  h2 .et { color: #fff; }
  h2 code { color: #7fb2ff; font-size: 13px; background: #1b222b; padding: 1px 6px; border-radius: 5px; }
  h2 .cnt { color: #7c8794; font-size: 12px; font-weight: 400; }
  .fila { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
  @media (max-width: 1500px) { .fila { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 900px) { .fila { grid-template-columns: repeat(2, 1fr); } }
  .card { background: #1b2028; border: 1px solid #2a313c; border-radius: 10px; overflow: hidden; display: flex; flex-direction: column; }
  .card img { width: 100%; height: auto; display: block; background: #232a33; border-bottom: 1px solid #2a313c; }
  .cuerpo { padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 5px; }
  .fila1 { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .num { font-size: 26px; font-weight: 700; letter-spacing: .5px; color: #fff; }
  .rar { font-size: 12px; font-weight: 600; color: #14171c; background: var(--c, #9aa4b2); padding: 2px 8px; border-radius: 999px; text-transform: capitalize; }
  .card h4 { margin: 0; font-size: 14px; color: #f2f5f9; }
  .meta { color: #9aa4b2; font-size: 12px; }
  .swaps { color: #86c8ff; font-size: 12px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chips span { font-size: 11px; background: #232b36; border: 1px solid #2f3946; color: #aebdcd; padding: 1px 6px; border-radius: 5px; }
  .qa { color: #6f7a88; font-size: 11px; margin-top: 2px; }
</style>
</head>
<body>
<header>
  <h1>Revólveres — combinaciones (V001…)</h1>
  <div class="sub">${doc.totalCombinaciones} combinaciones · ${doc.totalBases} bases · vista ${esc(doc.vistaFija ?? (doc.vistas || [])[0])} fija · ${esc((doc.tam || []).join("×"))} · fill ${esc(doc.fill)} · QA: ${esc(doc.criterioQA)} · generado ${esc(doc.generado)}</div>
</header>
<main>
${secciones}
</main>
</body>
</html>
`;
await writeFile(salida, html, "utf8");
console.log(`html: ${salida} (${porBase.size} bases, ${doc.combos.length} tarjetas, ${html.length} bytes)`);
