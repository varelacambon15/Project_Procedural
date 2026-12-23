#!/usr/bin/env node
// Armas de pack modeladas cabeceando: el cajón y el cañón apuntaban entre 7° hacia abajo y 3° hacia arriba respecto al eje +X,
// así que con piezas de otras armas ninguna junta casaba (y el arma apuntaba al suelo). Se giran sobre la unión con la
// culata hasta dejar el cañón horizontal. Las culatas que ya estaban a nivel solo siguen el giro en la unión.
// Uso: node tools/nivelar-modelos.mjs   (idempotente: marca `nivelado` en el manifest)
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8"));
/** Cabeceo medido en el cañón y en las caras planas del cajón (grados; + = boca arriba), y si la culata ya estaba a nivel. */
const CABECEO = { "x-p5-sr410": [-7.2], "x-p5-lpm1": [-4.6, true], "x-p5-duplet": [-4.15], "x-p5-esc1": [-4, true], "x-p5-lpm4": [-3.8], "x-p5-magnum": [-2.7], "x-k-volkov-30": [-1.84, true], "x-p5-rpd": [-1.4, true], "x-p5-mg338": [1.35], "x-p5-vsv": [2.5], "x-p5-mg4hk": [2.87], "x-p6-mauser": [3.15] };
for (const [id, [g, culataRecta]] of Object.entries(CABECEO)) {
  const e = MAN.weapons.find((w) => w.id === id); if (!e || e.nivelado) continue; const ps = parse(readFileSync(DIR + e.file)), [px, py] = e.joints?.rear?.pos ?? [0, 0];
  const giro = (x, y, k = 1) => { const a = (-g * k * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c, c, s]; };
  for (const p of ps) for (let i = 0; i < p.P.length; i += 3) { const t = Math.min(1, Math.max(0, (p.P[i] - (px - 0.07)) / 0.07)), k = p.role === "stock" && culataRecta ? t * t * (3 - 2 * t) : 1, [x, y, c, s] = giro(p.P[i], p.P[i + 1], k), nx = p.N[i], ny = p.N[i + 1]; p.P[i] = x; p.P[i + 1] = y; p.N[i] = nx * c - ny * s; p.N[i + 1] = nx * s + ny * c; }
  writeFileSync(DIR + e.file, build(ps)); const mv = (p) => { if (Array.isArray(p) && p.length === 3) { const [x, y] = giro(p[0], p[1]); p[0] = r4(x); p[1] = r4(y); } };
  for (const o of [e.joints, e.sockets]) for (const s of Object.values(o ?? {})) mv(s?.pos); for (const a of Object.values(e.anchors ?? {})) mv(a);
  const caja = (b, L) => { if (!b || !L.length) return; const q = boxOf(L); b.min = q.lo.map(r4); b.max = q.hi.map(r4); }; caja(e.bounds, ps);
  for (const [r, b] of Object.entries(e.partBounds ?? {})) caja(b, ps.filter((p) => p.role === r)); for (const r of Object.keys(e.profiles ?? {})) { const L = ps.filter((p) => p.role === r); if (L.length) e.profiles[r] = profile(L); }
  e.nivelado = true; console.log(id, `${g}° → 0°`);
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
