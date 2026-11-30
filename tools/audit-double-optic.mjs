// Auditoría de la doble mira (encargo 84): para cada cuerpo no excluido de cada tipo con mira de serie, monta una
// óptica del banco y comprueba que solo queda UNA mira visible. La mira de serie puede ser
//   a) una pieza de rol "scope" del cuerpo (se monta sola o queda oculta si hay óptica),
//   b) una mira fundida en la malla del cuerpo (BAKED_SCOPE del generador; no se puede ocultar) —
// en ambos casos con una óptica montada solo puede verse una.
// También repasa la geometría de cada cuerpo (franja central sobre la línea del raíl) y avisa de los que escondan
// una mira fundida que no esté en la lista auditada (repaso a la vista: tools/probe84 → capturas laterales).
// Uso: node tools/audit-double-optic.mjs [--url http://localhost:5199/] [--json <ruta>]  (requiere Playwright: NODE_PATH=…)
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://localhost:5199/");
const JSON_OUT = arg("json", "docs/capturas/doble_mira/audit.json");
const { chromium } = require("playwright");

/** Cuerpos con la mira de serie fundida en la malla (auditados a la vista, encargo 84). Debe coincidir con
 *  BAKED_SCOPE en src/weapons/generator.ts; si difiere, la auditoría avisa. Desde el encargo 86 queda VACÍA:
 *  los cuerpos con mira de serie usan las versiones sin mira de raw/sin_miras (tools/sinmiras86.mjs). */
const FUNDIDAS = new Set<string>([
  // (vacía desde el 86: ver BAKED_SCOPE en src/weapons/generator.ts)
]);

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 470 } });
page.on("pageerror", (e) => console.error("[pageerror]", e.message));
await page.goto(URL_);
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await p(1500);

async function p(ms) { await new Promise((r) => setTimeout(r, ms)); }

/** Una muestra por cuerpo: barrido global de semillas (todas las clases) y, para los cuerpos que no salgan,
 *  búsqueda dirigida en su clase. Luego monta la primera óptica del banco que admita el arma. */
const rows = await page.evaluate(async (fundidas) => {
  const g = window.__game, gen = g.gen, man = gen.manifest;
  const { WeaponAssembler } = await import("/src/weapons/assembler.ts");
  const asm = new WeaponAssembler(gen, "./weapons/");
  const out = [];
  const bodies = man.weapons.filter((w) => !w.excluded && !w.donor && w.parts.some((x) => x.role === "body" || x.role === "receiver"));
  // Barrido global: cada cuerpo que aparezca queda con su (semilla, clase). Las clases comparten la secuencia.
  const found = new Map();
  for (let s = 0; s < 2600; s++) {
    for (const type of gen.types) {
      let w;
      try { w = gen.generate(s * 19 + 11, type); } catch { continue; } // (launcher/flamethrower: fuera del botín)
      const id = w.parts[0].from;
      if (!found.has(id) && bodies.some((b) => b.id === id)) found.set(id, { spec: w, seed: s * 19 + 11 });
    }
  }
  for (const body of bodies) {
    let spec = found.get(body.id)?.spec ?? null;
    for (let s = 0; s < 2500 && !spec; s++) {
      let w;
      try { w = gen.generate(s * 19 + 11, body.type); } catch { continue; }
      if (w.parts[0].from === body.id) spec = w;
    }
    if (!spec) { out.push({ body: body.id, type: body.type, pack: body.pack, error: "sin muestra" }); continue; }
    // Óptica del banco: la primera que admita el arma (miras de hierro fuera: la regla es sobre ópticas montadas)
    const opts = gen.opticOptions(spec).filter((o) => !o.startsWith("iron:"));
    const optic = opts[0] ?? null;
    const withOptic = optic ? { ...structuredClone(spec), optic } : structuredClone(spec);
    let devices = 0, detail = [], review = null, opticShown = false;
    try {
      const built = await asm.assemble(withOptic);
      if (built.ao) await built.ao;
      for (const part of built.parts) {
        if (part.role !== "scope") continue;
        let vis = part.object.visible !== false, n = 0;
        part.object.traverse((o) => { if (o.isMesh && o.visible) n++; });
        if (!n) vis = false;
        if (!vis) continue;
        const own = part.from.id === body.id;
        // rail y riser son soportes de montaje hechos por código, no miras
        if (part.from.pack === "proc" && (part.from.id === "rail" || part.from.id === "riser")) continue;
        detail.push({ id: part.from.id, pack: part.from.pack, own });
        if (part.from.pack === "iron") continue; // miras de hierro montadas: solo si la óptica es de hierro (no es el caso)
        devices++;
        if (withOptic.optic && part.from.id === withOptic.optic) opticShown = true;
      }
      if (fundidas.includes(body.id)) devices++; // la mira fundida siempre se ve
      // Repaso geométrico: geometría del cuerpo por encima de la línea del raíl en su tramo (posible mira fundida)
      const rs = body.sockets?.rail ?? null, an = body.anchors?.["raíl_superior"] ?? null;
      const lineY = an ? an[1] : rs ? rs.pos[1] : null;
      if (lineY != null && !fundidas.includes(body.id)) {
        const cx = an ? an[0] : rs.pos[0], len = rs?.length ?? 0.12;
        const x0 = cx - len / 2 - 0.03, x1 = cx + len / 2 + 0.03;
        const THREE = (await import("/node_modules/three/build/three.module.js"));
        const v = new THREE.Vector3(); let top = -Infinity;
        for (const part of built.parts) {
          if (part.role !== "body" && part.role !== "receiver") continue;
          part.object.traverse((o) => {
            const m = o; if (!m.isMesh) return;
            const pos = m.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
              if (Math.abs(v.z) > 0.02 || v.x < x0 || v.x > x1) continue;
              if (v.y - lineY > top) top = v.y - lineY;
            }
          });
        }
        if (top > 0.03) review = +top.toFixed(3);
      }
    } catch (e) { out.push({ body: body.id, type: body.type, pack: body.pack, error: e.message }); continue; }
    out.push({ body: body.id, type: body.type, pack: body.pack, fundida: fundidas.includes(body.id), opticOpts: opts.length, optic, opticShown, devices, detail, review });
  }
  return out;
}, [...FUNDIDAS]);

const bad = rows.filter((r) => !r.error && r.devices > 1);
const review = rows.filter((r) => r.review != null);
const noSample = rows.filter((r) => r.error);
console.log(`\ncuerpos con muestra: ${rows.length - noSample.length} (sin muestra: ${noSample.length})`);
console.log(`DOBLE MIRA (óptica montada + mira de serie visible): ${bad.length}`);
for (const r of bad) console.log(`  ✗ ${r.body.padEnd(26)} ${r.type.padEnd(8)} fundida=${r.fundida} optic=${r.optic} vistas=${r.devices} ${JSON.stringify(r.detail)}`);
console.log(`\nRepaso a la vista (geometría >3 cm sobre el raíl, no en la lista auditada): ${review.length}`);
for (const r of review) console.log(`  ? ${r.body.padEnd(26)} ${r.type.padEnd(8)} +${(r.review * 1000).toFixed(0)} mm sobre el raíl`);
if (review.length) console.log("  (estos necesitan captura lateral y decisión: o entran en BAKED_SCOPE o son asa/alza de silueta)");
await writeFile(JSON_OUT, JSON.stringify({ rows }, null, 1));
console.log("detalle en " + JSON_OUT);
await browser.close();
