// Lista los nodos de cada GLB humanoide (nombre + traducción local sin aplicar a hijos) y busca piezas candidatas a peana.
// Uso: node tools/audit/glb-nodes-16-12.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "..", "assets", "enemigos");
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".glb"))) {
  const buf = fs.readFileSync(path.join(dir, f));
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
  const names = (json.nodes || []).map((n) => n.name || "(anon)");
  console.log("### " + f);
  console.log(names.join(", "));
  // candidatos a peana: mallas anchas y planas cerca de y=0
  const meshes = [];
  (json.nodes || []).forEach((n, i) => {
    if (n.mesh === undefined) return;
    const prims = json.meshes[n.mesh].primitives || [];
    let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (const p of prims) {
      const a = json.accessors[p.attributes.POSITION];
      if (!a || !a.min) continue;
      a.min.forEach((v, k) => { if (v < min[k]) min[k] = v; });
      a.max.forEach((v, k) => { if (v > max[k]) max[k] = v; });
    }
    meshes.push({ name: n.name || "(anon)", ty: (n.translation || [0, 0, 0])[1], min, max });
  });
  const low = meshes.filter((m) => Math.abs((m.ty || 0) + (m.min[1] + m.max[1]) / 2) < 0.18 && (m.max[0] - m.min[0]) > 0.3 && (m.max[2] - m.min[2]) > 0.3 && (m.max[1] - m.min[1]) < 0.12);
  if (low.length) console.log("PEANA-CANDIDATOS: " + low.map((m) => `${m.name}@y${(m.ty ?? 0).toFixed(2)} h=${(m.max[1] - m.min[1]).toFixed(2)} w=${(m.max[0] - m.min[0]).toFixed(2)}x${(m.max[2] - m.min[2]).toFixed(2)}`).join(" | "));
  // rotaciones de hombros (pose por defecto del GLB) + quién es su padre
  const parentOf = new Map();
  (json.nodes || []).forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, json.nodes[c].name || "(anon)")));
  (json.nodes || []).forEach((n) => { if (/mov_brazo|mov_antebrazo|pelvis|mov_torso/.test(n.name || "")) console.log(`  pose ${n.name}: rot=${JSON.stringify(n.rotation || null)} trans=${JSON.stringify(n.translation || null)} parent=${parentOf.get((json.nodes || []).indexOf(n)) ?? "(root)"}`); });
}
