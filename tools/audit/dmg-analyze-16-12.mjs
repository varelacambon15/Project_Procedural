// Análisis F-damage.json: luces cálidas detrás del enemigo en estado de daño, intensidad en el tiempo y frecuencia de parpadeo.
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync("capturas/enemigos/F-damage.json", "utf8"));
const rows = [];
for (const k of d) {
  if (!k.ok) continue;
  const items = [...(k.lights || []), ...(k.ems || [])];
  for (const x of items) {
    if (!x.warm) continue;
    const behind = !!x.behind;
    const swing = +(x.peak - x.base).toFixed(2);
    if ((x.tag === "light" && x.peak >= 1) || swing >= 0.5) rows.push({ kind: k.kind, tag: x.tag, name: x.name, mesh: x.mesh || "", col: x.col, behind, distCam: x.distCam, base: x.base, peak: x.peak, oscHz: x.oscHz, series: x.series ? x.series.slice(0, 24) : null, hitGlowPeak: k.hitGlowPeak, glowColor: k.glowColor });
  }
}
rows.sort((a, b) => b.peak - a.peak);
console.log(JSON.stringify(rows, null, 1));
// luces calidas DETRAS por kind, top
const byKind = {};
for (const r of rows) if (r.behind) (byKind[r.kind] ||= []).push(r.name + " peak=" + r.peak + " osc=" + r.oscHz);
console.log("BEHIND-WARM por kind:", JSON.stringify(byKind, null, 1));
