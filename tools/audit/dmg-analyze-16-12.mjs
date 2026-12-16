// Análisis compacto F-damage.json: luces cálidas detrás del enemigo (id = posicion), oscilacion, y emisivos de dano.
import fs from "node:fs";
// Ruta opcional como primer argumento (por defecto el F-damage.json del lote).
const d = JSON.parse(fs.readFileSync(process.argv[2] || "capturas/enemigos/F-damage.json", "utf8"));
const lights = [];
d.forEach((k) => { if (k.ok) (k.lights || []).forEach((x) => { if (x.warm && x.peak >= 1) lights.push({ kind: k.kind, ...x }); }); });
const posKey = (x) => x.pos.map((v) => Math.round(v * 2) / 2).join(",");
const uniq = new Map();
for (const L of lights) if (!uniq.has(posKey(L))) uniq.set(posKey(L), { pos: posKey(L), col: L.col, base: L.base, peak: L.peak, oscHz: L.oscHz, n: 1 });
else uniq.get(posKey(L)).n++;
console.log("Luces calidas unicas (pos|col|base|peak|oscHz|nKinds):");
[...uniq.values()].forEach((v) => console.log(" ", JSON.stringify(v)));
console.log("Kinds con luz calida DETRAS y su peak/osc:");
d.forEach((k) => {
  if (!k.ok) return;
  const back = (k.lights || []).filter((x) => x.warm && x.behind);
  if (!back.length) return;
  const mx = back.reduce((a, b) => (b.peak > a.peak ? b : a));
  const ems = (k.ems || []).filter((x) => x.peak - x.base >= 0.3).map((x) => x.name + " " + x.base + "->" + x.peak + " osc=" + x.oscHz);
  console.log(" ", k.kind, "| detrasN=" + back.length, "peak=" + mx.peak, "base=" + mx.base, "oscHz=" + mx.oscHz, "distCam=" + mx.distCam, "| emisivosSaltan=[" + ems.join("; ") + "] hitGlowPeak=" + k.hitGlowPeak, "glow=" + k.glowColor);
});
console.log("Serie hitGlow (basic, 0.5s post-impacto, cada 2 frames):", JSON.stringify((d.find((x) => x.kind === "basic") || {}).hitGlowSeries || []));
const ser = (d.find((x) => x.kind === "basic") || {}).hitGlowSeries || [];
let cross = 0, half = 0.05;
for (let i = 1; i < ser.length; i++) if ((ser[i - 1] < half) !== (ser[i] < half) && ser[i] >= half) cross++;
console.log("Cruces al alza hitGlow en", (ser.length - 1) * 2 / 60 + " s =>", ser.length > 1 ? (cross / ((ser.length - 1) * 2 / 60)).toFixed(2) : 0, "Hz");
