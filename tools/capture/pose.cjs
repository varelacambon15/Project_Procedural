// Volca pose + caja del solver del último vmcheck. Uso: node pose.cjs <log> [tipos,...]
const fs = require("fs");
const log = process.argv[2];
const tipos = (process.argv[3] || "").split(",").filter(Boolean);
const line = fs.readFileSync(log, "utf8").split(/\r?\n/).find((l) => l.startsWith("### "));
const j = JSON.parse(line.slice(4));
for (const t of tipos.length ? tipos : Object.keys(j.informe)) {
  const r = j.informe[t]; if (!r) continue;
  console.log(t, "pose", JSON.stringify(r.reposo.pose), "grip", JSON.stringify(r.reposo.gripPant),
    "fitbox", JSON.stringify(r.fit.box || null), "fuera", JSON.stringify(r.fit.fueraDePart || null));
}
