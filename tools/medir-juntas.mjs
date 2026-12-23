// Junta del mango medida en el CUELLO de cada empuñadura (la franja por la que entra en el cajón) y no en la caja de la pieza
// entera: con la caja, la inclinación, el pico de la culata y hasta el guardamonte contaban como ancho, y un mango ajeno entraba
// 1-3 cm atrasado o adelantado e hinchado. La misma medida para lo que recibe (joints.grip) y para lo que se presta (gripFace).
// Se pasa tras cortar-mangos.mjs; después solo va asentar-correderas.mjs. `--ver` solo enseña los cambios.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, parse, r4 } from "./glb-piezas.mjs";
const DIR = new URL("../assets/weapons/", import.meta.url).pathname, MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), VER = process.argv.includes("--ver");
/** Medidos a mano: la pieza no tiene un cuello que se pueda leer (tapas en rampa, marcos cerrados, faldones: cuenta el frente, que es donde va el dedo). [x centro, ancho] */
const A_MANO = { "x-p5-esc1": [-0.242, 0.054], "x-arx-160": [-0.0792, 0.053], "x-fusil-3": [-0.172, 0.065], "x-sniper-0": [-0.284, 0.058], "x-k-krone-sg": [-0.203, 0.042], "x-p4-qb327": null, "x-lev-12": null, "x-p4-nagant": null, "x-k-cobb-500": null };
/** Intervalos de x que ocupa la pieza a la altura `y` (los trozos sueltos —un guardamonte por delante— quedan aparte). */
function cortes(G, y, aire = 0.003) {
  const L = []; for (let i = 0; i < G.idx.length; i += 3) { const x = []; for (let k = 0; k < 3; k++) { const a = G.idx[i + k] * 3, c = G.idx[i + ((k + 1) % 3)] * 3, d0 = G.P[a + 1] - y, d1 = G.P[c + 1] - y; if (d0 * d1 < 0) x.push(G.P[a] + ((G.P[c] - G.P[a]) * d0) / (d0 - d1)); } if (x.length === 2) L.push([Math.min(...x), Math.max(...x)]); }
  L.sort((a, b) => a[0] - b[0]); const R = []; for (const s of L) { const u = R[R.length - 1]; if (u && s[0] <= u[1] + aire) u[1] = Math.max(u[1], s[1]); else R.push([...s]); } return R.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0] ?? null;
}
const REV_IDS = new Set(["x-p4-nagant", "x-p3-rev-45lc", "x-p5-magnum", "x-p6-mp412rex", "x-k-orsini-6", "x-k-judge-44", "x-k-desperado"]);
let n = 0;
for (const e of MAN.weapons) {
  if (!e.id.startsWith("x-") || !e.file || e.noGrip || !e.joints?.gripFace || !e.partBounds?.grip || A_MANO[e.id] === null || REV_IDS.has(e.id)) continue;
  const G = parse(readFileSync(DIR + e.file)).find((p) => p.role === "grip"); if (!G) continue; const top = boxOf([G]).hi[1], C = [];
  for (let d = 0.004; d < 0.03; d += 0.003) { let c = cortes(G, top - d); if (c && c[1] - c[0] < 0.03) c = cortes(G, top - d, 0.014); if (c) C.push([d, ...c]); } if (C.length < 4) continue;
  const w = (c) => c[2] - c[1], hondo = C.filter((c) => c[0] > 0.012).map(w).sort((a, b) => a - b), med = hondo[Math.floor(hondo.length / 2)], c = C.find((q) => w(q) >= med * 0.92 && w(q) <= med * 1.12) ?? C[Math.floor(C.length / 2)];
  const [x, s] = A_MANO[e.id] ?? [(c[1] + c[2]) / 2, w(c)], J = e.joints.grip, F = e.joints.gripFace; if (Math.abs(J.pos[0] - x) < 0.0005 && Math.abs(J.size[0] - s) < 0.0005) continue;
  console.log(e.id.padEnd(18), "x", J.pos[0], "->", r4(x), "· ancho", J.size[0], "->", r4(s)); n++;
  for (const j of [J, F]) { j.pos = [r4(x), j.pos[1], 0]; j.size = [r4(s), 0]; }
}
// Revólveres: la cabeza del mango encaja en una esquina (lomo plano + pared del guardamonte) o en un corte en diagonal. La junta es ese
// punto, en el armazón y en el mango, y el ancho el mismo en todos: son mangos a tamaño real y se prestan sin escalar. [armazón x, y, mango x, y] (mm)
const REV = { "x-p4-nagant": [-46, 14.4, -46, 14.4], "x-p3-rev-45lc": [-57, 14, -57, 13], "x-p5-magnum": [-65, 2, -65, 2], "x-p6-mp412rex": [-54, -2, -55, -3], "x-k-orsini-6": [-50, 14, -50, 14], "x-k-judge-44": [-72.5, 7.5, -76, 5], "x-k-desperado": [-97, 5, -97, 5] };
for (const [id, [x, y, u, v]] of Object.entries(REV)) { const e = MAN.weapons.find((w) => w.id === id), J = e.joints.grip, F = e.joints.gripFace; J.pos = [r4(x / 1e3), r4(y / 1e3), 0]; F.pos = [r4(u / 1e3), r4(v / 1e3), 0]; J.size = [0.042, 0]; F.size = [0.042, 0]; }
console.log(n, "juntas de mango y", Object.keys(REV).length, "de revólver"); if (!VER) writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
