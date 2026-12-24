// muebles-bien (carril D): la colocación de muebles del hall respeta en puro las reglas declaradas.
// Funciones reales de src/game/furnplace.ts (puro: su único import es de tipos, Node lo importa tal cual).
// Reglas medidas (furnplace.ts): GRID 0,25 (:10) y ROT_STEP 15° (:11) vía snap() (:63-66); límites
// HALL_BOUNDS con WALL_MARGIN (:13/:12, fits :101); sin solape con otros colocados ni con los
// rectángulos fijos HALL_BLOCKERS (:30-55, fits :98-104; borde tocado no es solape, :79);
// suelo sí / pared-fijos no colocables (:15-27, fits :99). Oráculos independientes de overlaps():
// área de intersección por recorte de polígonos y AABB de rectángulo girado.
// Uso: node tools/muebles-bien.ts [intentos=2000] [semilla=1]  (exit 1 si hay violaciones)
import { fits, FOOTPRINT, GRID, HALL_BLOCKERS, HALL_BOUNDS, ROT_STEP, WALL_FURNITURE, WALL_MARGIN, pickAt, sanitizePlaced, snap, isFloorFurniture } from "../src/game/furnplace.ts";

const N = Number(process.argv[2] ?? 2000), SEED = Number(process.argv[3] ?? 1);
function mulberry32(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];

type Rect = { x: number; z: number; w: number; d: number; rot: number };
function poly(r: Rect): [number, number][] {
  const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = r.w / 2, hd = r.d / 2;
  return ([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]] as const).map(([x, z]) => [r.x + c * x + s * z, r.z - s * x + c * z] as [number, number]);
}
function clipArea(a: Rect, b: Rect): number {
  let subj = poly(a); const cl = poly(b);
  const cross = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  let sign = Math.sign(cross(cl[0], cl[1], cl[2])) || 1;
  for (let i = 0; i < cl.length && subj.length; i++) {
    const e0 = cl[i], e1 = cl[(i + 1) % cl.length], out: [number, number][] = [];
    const inside = (p: [number, number]) => sign * cross(e0, e1, p) >= -1e-12;
    for (let j = 0; j < subj.length; j++) {
      const cur = subj[j], prev = subj[(j + subj.length - 1) % subj.length];
      const ci = inside(cur), pi = inside(prev);
      if (ci !== pi) {
        const d1 = cross(e0, e1, cur), d0 = cross(e0, e1, prev), t = d0 / (d0 - d1);
        out.push([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t]);
      }
      if (ci) out.push(cur);
    }
    subj = out;
  }
  let area = 0;
  for (let i = 0; i < subj.length; i++) { const [x1, z1] = subj[i], [x2, z2] = subj[(i + 1) % subj.length]; area += x1 * z2 - x2 * z1; }
  return Math.abs(area / 2);
}
const aabb = (r: Rect) => { const a = Math.abs(r.rot * Math.PI / 180), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { ex: (r.w / 2) * c + (r.d / 2) * s, ez: (r.w / 2) * s + (r.d / 2) * c }; };
const insideBounds = (r: Rect) => { const { ex, ez } = aabb(r); return r.x - ex >= HALL_BOUNDS.minX + WALL_MARGIN - 1e-9 && r.x + ex <= HALL_BOUNDS.maxX - WALL_MARGIN + 1e-9 && r.z - ez >= HALL_BOUNDS.minZ + WALL_MARGIN - 1e-9 && r.z + ez <= HALL_BOUNDS.maxZ - WALL_MARGIN + 1e-9; };
const rectOf = (id: string, p: { x: number; z: number; rot: number }): Rect => ({ ...p, ...FOOTPRINT[id as keyof typeof FOOTPRINT] });
function pointIn(r: Rect, x: number, z: number): boolean {
  const p = poly(r);
  let pos = false, neg = false;
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % 4];
    const cr = (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1);
    if (cr > 1e-9) pos = true; else if (cr < -1e-9) neg = true;
    if (pos && neg) return false;
  }
  return true;
}

const counts = new Map<string, number>(), examples = new Map<string, string>();
const bad = (rule: string, ex: string) => { counts.set(rule, (counts.get(rule) ?? 0) + 1); if (!examples.has(rule)) examples.set(rule, ex); };
const FLOOR = Object.keys(FOOTPRINT);
const NONFLOOR = [...WALL_FURNITURE, "rack", "shop", "mezzanine", "no-existe", ""];
const randRot = () => rnd() < 0.7 ? Math.floor(rnd() * 24) * ROT_STEP + (rnd() < 0.3 ? pick([-360, 360, 720]) : 0) : rnd() * 720 - 360;
const randPose = () => snap(-27 + rnd() * 54, -3 + rnd() * 34, randRot());

// --- Escenario A: secuencia de colocaciones con fits() + HALL_BLOCKERS (como furnmode.ts:179) ---
const placed: { id: string; x: number; z: number; rot: number }[] = [];
let accepted = 0;
for (let i = 0; i < N; i++) {
  const nonFloor = rnd() < 0.12;
  const id = nonFloor ? pick(NONFLOOR) : pick(FLOOR);
  const pose = randPose(), ex = `${id} rot=${pose.rot} celda=(${pose.x},${pose.z})`;
  // snap en rejilla y giro en el conjunto declarado
  if (Math.abs(pose.x / GRID - Math.round(pose.x / GRID)) > 1e-9 || Math.abs(pose.z / GRID - Math.round(pose.z / GRID)) > 1e-9) bad("snap: centro fuera de la rejilla 0,25", ex);
  if (!(pose.rot >= 0 && pose.rot < 360) || pose.rot % ROT_STEP !== 0) bad("snap: giro fuera de [0,360) múltiplo de 15°", ex);
  const ok = fits(id, pose, placed, HALL_BLOCKERS);
  if (!isFloorFurniture(id)) { if (ok) bad("fits acepta mueble no colocable (pared/fijo/desconocido)", ex); continue; }
  if (placed.some((p) => p.id === id)) continue; // una pieza por id en el hall (furnmode lo garantiza al retirar la anterior)
  const r = rectOf(id, pose);
  const oracleFree = insideBounds(r) && !placed.some((p) => clipArea(r, rectOf(p.id, p)) > 1e-6) && !HALL_BLOCKERS.some((b) => clipArea(r, b) > 1e-6);
  if (ok) {
    accepted++;
    if (!insideBounds(r)) bad("aceptado fuera de la zona (con margen de pared)", ex);
    for (const p of placed) if (clipArea(r, rectOf(p.id, p)) > 1e-6) bad(`aceptado solapa a ${p.id}`, ex);
    for (const b of HALL_BLOCKERS) if (clipArea(r, b) > 1e-6) bad("aceptado solapa un bloqueador fijo", `${ex} bloqueador=(${b.x},${b.z},${b.w}x${b.d})`);
    placed.push({ id, ...pose });
  } else if (oracleFree) bad("rechazado pese a estar libre según el oráculo (falso negativo)", ex);
}
console.log(`A secuencia: ${accepted} colocados válidos de ${N} intentos`);

// --- Escenario B: sanitizePlaced (ruta del guardado, save.ts:272) ---
let kept = 0;
for (let i = 0; i < N; i++) {
  const id = rnd() < 0.15 ? pick(NONFLOOR) : pick(FLOOR);
  const raw = { id, x: -27 + rnd() * 54, z: -3 + rnd() * 34, rot: randRot() };
  const out = sanitizePlaced([raw]);
  if (!out.length) continue;
  kept++;
  const p = out[0], ex = `${p.id} rot=${p.rot} celda=(${p.x},${p.z})`;
  const r = rectOf(p.id, p);
  if (!insideBounds(r)) bad("sanitize deja huella fuera de la zona", ex);
  for (const b of HALL_BLOCKERS) if (clipArea(r, b) > 1e-6) { bad("sanitize acepta solape con bloqueador fijo", `${ex} bloqueador=(${b.x},${b.z},${b.w}x${b.d})`); break; }
}
console.log(`B sanitize (1 entrada): ${kept} conservados de ${N}`);
// B2: lotes con solapes entre sí y duplicados
for (let b = 0; b < N / 10; b++) {
  const raw = Array.from({ length: 8 }, () => ({ id: pick(FLOOR), x: -10 + rnd() * 20, z: rnd() * 28, rot: randRot() }));
  const out = sanitizePlaced(raw);
  const ids = out.map((p) => p.id);
  if (new Set(ids).size !== ids.length) bad("sanitize duplica id", ids.join(","));
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++)
    if (clipArea(rectOf(out[i].id, out[i]), rectOf(out[j].id, out[j])) > 1e-6) bad(`sanitize solapa ${out[i].id} con ${out[j].id}`, `${out[i].id}@(${out[i].x},${out[i].z},${out[i].rot})`);
}
console.log("B2 sanitize (lotes de 8): sin solapes entre conservados salvo conteo arriba");

// --- Escenario C: pickAt contra punto-en-rectángulo independiente ---
for (let i = 0; i < N; i++) {
  const x = -27 + rnd() * 54, z = -3 + rnd() * 34;
  const got = pickAt(x, z, placed)?.id ?? null;
  let want: string | null = null;
  for (let j = placed.length - 1; j >= 0; j--) if (pointIn(rectOf(placed[j].id, placed[j]), x, z)) { want = placed[j].id; break; }
  if (got !== want) bad("pickAt no coincide con el oráculo", `punto=(${x.toFixed(2)},${z.toFixed(2)}) got=${got} want=${want}`);
}
console.log(`C pickAt: ${placed.length} colocados como referencia`);

let total = 0;
for (const [rule, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) { total += n; console.log(`VIOLACION ${n}/${N} ${rule} — ej: ${examples.get(rule)}`); }
console.log(total ? `\nRESULTADO: ${total} violaciones` : "\nRESULTADO: sin violaciones");
process.exit(total ? 1 : 0);
