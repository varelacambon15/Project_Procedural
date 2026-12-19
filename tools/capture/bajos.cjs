// lee el JSON final de un log de vmcheck y muestra los puntos más bajos por arma
const fs = require("fs");
const file = process.argv[2];
const line = fs.readFileSync(file, "utf8").split(/\r?\n/).find((x) => x.startsWith("### "));
const j = JSON.parse(line.slice(4));
for (const t of Object.keys(j.informe)) {
  const r = j.informe[t].reposo;
  console.log(t, JSON.stringify(r.bajos), "h-fit", j.informe[t].fit.box && j.informe[t].fit.box.h, "bbox", JSON.stringify(r.bbox), "fuera", JSON.stringify(j.informe[t].fit.fueraDePart));
}
