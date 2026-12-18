// Barrido geométrico determinista de las bases/combos de armas (punto 22, auditoría 17-12).
// No abre imágenes: regenera cada combo con la seed del JSON, comprueba que coincide con el JSON y
// mide la geometría lateral (perfiles/juntas/cajas del manifest) de las piezas colocadas.
// Uso (desde la raíz del repo):
//   node_modules/.bin/vite-node tools/armas-scan-17-12/scan.ts -- [--json-dir DIR] [--out FILE]
// Salida: JSON con resumen, similitudes por base y un registro por combo (métricas + avisos).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { WeaponGenerator } from "../../src/weapons/generator";
import { similarity, stretchAll } from "../../src/weapons/variation";
import { kitPlacements } from "../../src/weapons/kit";

const argv = process.argv.slice(2);
const arg = (k: string, d: string) => {
  const i = argv.indexOf("--" + k);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d;
};
const JSON_DIR = arg("json-dir", "C:/Github/Misc/galeria/resultados/armas/combinaciones");
const OUT = arg("out", "C:/Users/varel/AppData/Local/Temp/armas-scan-17-12.json");
const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "assets/weapons/manifest.json");
const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
const gen = new WeaponGenerator(manifest);
const byId = new Map<string, any>(manifest.weapons.map((w: any) => [w.id, w]));
const kitById = new Map<string, any>((manifest.kit ?? []).map((k: any) => [k.id, k]));

const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 16);
const round = (v: number, n = 4) => (Number.isFinite(v) ? +v.toFixed(n) : null);
const normFrom = (f: any) => (typeof f === "string" ? f : f?.id ?? "");

type Col = { x: number; lo: number; hi: number };
function samplePlaced(p: any): { cols: Col[]; x0: number; x1: number; y0: number; y1: number; nulls: number; total: number; holes: [number, number][] } {
  const prof = p.profile;
  const { x0, x1, top, bot } = prof;
  const N = top.length;
  const sc = p.scale ?? [1, 1, 1];
  const off = p.offset ?? [0, 0, 0];
  const cols: Col[] = [];
  const holes: [number, number][] = [];
  const X = (x: number) => stretchAll(x, p.stretch) * sc[0] + off[0];
  let nulls = 0, runStart = -1;
  for (let k = 0; k < N; k++) {
    const t = top[k], b = bot[k];
    const xa = x0 + ((x1 - x0) * k) / N, xb = x0 + ((x1 - x0) * (k + 1)) / N;
    if (t === null || b === null) {
      nulls++;
      if (runStart < 0) runStart = k;
      continue;
    }
    if (runStart >= 0) {
      const ra = x0 + ((x1 - x0) * runStart) / N, rb = xa;
      holes.push([Math.min(X(ra), X(rb)), Math.max(X(ra), X(rb))]);
      runStart = -1;
    }
    for (const x of [xa, (xa + xb) / 2, xb]) {
      const a = b * sc[1] + off[1], c = t * sc[1] + off[1];
      cols.push({ x: X(x), lo: Math.min(a, c), hi: Math.max(a, c) });
    }
  }
  if (runStart >= 0) {
    const ra = x0 + ((x1 - x0) * runStart) / N, rb = x1;
    holes.push([Math.min(X(ra), X(rb)), Math.max(X(ra), X(rb))]);
  }
  cols.sort((a, b) => a.x - b.x);
  if (!cols.length) return { cols, x0: NaN, x1: NaN, y0: NaN, y1: NaN, nulls, total: N, holes };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const c of cols) { minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x); minY = Math.min(minY, c.lo); maxY = Math.max(maxY, c.hi); }
  return { cols, x0: minX, x1: maxX, y0: minY, y1: maxY, nulls, total: N, holes };
}

function yAt(cols: Col[], x: number): { lo: number; hi: number } | null {
  if (!cols.length) return null;
  if (x <= cols[0].x) return { lo: cols[0].lo, hi: cols[0].hi };
  if (x >= cols[cols.length - 1].x) return { lo: cols[cols.length - 1].lo, hi: cols[cols.length - 1].hi };
  let lo = 0, hi = cols.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cols[m].x <= x) lo = m; else hi = m; }
  const a = cols[lo], b = cols[hi];
  const f = b.x - a.x > 1e-9 ? (x - a.x) / (b.x - a.x) : 0;
  return { lo: a.lo + (b.lo - a.lo) * f, hi: a.hi + (b.hi - a.hi) * f };
}

function mergeGaps(intervals: [number, number][], minGap: number) {
  const iv = intervals.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b >= a).sort((p, q) => p[0] - q[0]);
  const merged: [number, number][] = [];
  for (const v of iv) {
    if (!merged.length || v[0] > merged[merged.length - 1][1]) merged.push([v[0], v[1]]);
    else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], v[1]);
  }
  const gaps: { at: number; size: number }[] = [];
  for (let i = 1; i < merged.length; i++) {
    const g = merged[i][0] - merged[i - 1][1];
    if (g > minGap) gaps.push({ at: merged[i - 1][1], size: g });
  }
  return { merged, gaps };
}

function profileFragments(top: any[], bot: any[]) {
  // tramos con datos separados por columnas nulas (piezas con bloques sueltos)
  let frags = 0, inRun = false;
  for (let k = 0; k < top.length; k++) {
    const ok = top[k] !== null && bot[k] !== null;
    if (ok && !inRun) { frags++; inRun = true; } else if (!ok) inRun = false;
  }
  return frags;
}

/** Separación vertical entre dos intervalos [lo,hi] (0 si se tocan/solapan). */
const vGap = (a: { lo: number; hi: number }, b: { lo: number; hi: number }) => Math.max(0, Math.max(a.lo - b.hi, b.lo - a.hi));

/** Contacto entre dos piezas (perfiles): en el tramo X común, hueco vertical mínimo; si no se solapan en X, distancia al borde. */
function contact(A: any, B: any) {
  if (!A.cols.length || !B.cols.length) return null;
  const ox0 = Math.max(A.x0, B.x0), ox1 = Math.min(A.x1, B.x1);
  if (ox1 - ox0 > 1e-4) {
    let best = Infinity, bestX = NaN;
    let measured = 0;
    for (const c of A.cols) {
      if (c.x < ox0 - 1e-6 || c.x > ox1 + 1e-6) continue;
      const b = yAt(B.cols, c.x); if (!b) continue;
      const g = vGap(c, b); measured++;
      if (g < best) { best = g; bestX = c.x; }
    }
    if (measured) return { gap: best, xOverlap: ox1 - ox0, atX: bestX, mode: "overlap" as const };
  } else if (ox1 - ox0 >= -1e-4) {
    // caras tocándose o con solape mínimo (<0.1 mm): medir en el punto de contacto
    const x = (ox0 + ox1) / 2, ya = yAt(A.cols, x), yb = yAt(B.cols, x);
    if (ya && yb) return { gap: vGap(ya, yb), xOverlap: ox1 - ox0, atX: x, mode: "overlap" as const };
  }
  // separación real en X: distancia al borde más cercano
  const Aleft = A.x1 < B.x0;
  const xa = Aleft ? A.x1 : A.x0, xb = Aleft ? B.x0 : B.x1;
  const ya = yAt(A.cols, xa), yb = yAt(B.cols, xb);
  const dx = Math.abs(xb - xa);
  const dy = ya && yb ? vGap(ya, yb) : NaN;
  return { gap: Math.max(dx, dy), xGap: dx, vGap: dy, xOverlap: Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), mode: "edge" as const };
}

type Violation = { code: string; value: number | string | null; detail?: string };

function scanCombo(c: any, cat: string) {
  const violations: Violation[] = [];
  const seed = Number(c.seed);
  let spec: any = null;
  let regenErr: string | null = null;
  try { spec = gen.generate(seed, c.categoria, c.rareza); } catch (e: any) { regenErr = String(e?.message ?? e).slice(0, 200); }
  const rec: any = {
    numero: c.numero, categoria: c.categoria, archivo: cat,
    base: c.base?.id, seed, rareza: c.rareza, layout: c.layout,
    viol: violations,
  };
  if (!spec) { violations.push({ code: "REGEN_ERROR", value: regenErr }); return rec; }

  // 1) fidelidad JSON <-> regeneración
  const sp = spec.parts.map((p: any) => ({ role: p.role, from: normFrom(p.from) }));
  const jp = (c.partes ?? []).map((p: any) => ({ role: p.rol, from: normFrom(p.from) }));
  rec.parts = sp;
  rec.tweaks = spec.tweaks;
  if (spec.type !== c.categoria) violations.push({ code: "MISMATCH_TYPE", value: `${spec.type}≠${c.categoria}` });
  if (spec.layout !== c.layout) violations.push({ code: "MISMATCH_LAYOUT", value: `${spec.layout}≠${c.layout}` });
  if (JSON.stringify(sp) !== JSON.stringify(jp)) violations.push({ code: "MISMATCH_PARTS", value: JSON.stringify(sp) + " ≠ " + JSON.stringify(jp) });
  if (spec.name !== c.nombre) violations.push({ code: "MISMATCH_NAME", value: `${spec.name}≠${c.nombre}` });

  // 2) piezas/roles básicos
  const roleCount = new Map<string, number>();
  for (const p of sp) roleCount.set(p.role, (roleCount.get(p.role) ?? 0) + 1);
  for (const [r, n] of roleCount) if (n > 1) violations.push({ code: "DUP_ROLE", value: `${r}x${n}` });
  for (const p of sp) {
    const e = p.from.startsWith("k-") ? kitById.get(p.from) : byId.get(p.from);
    if (!e) violations.push({ code: "PART_MISSING_MANIFEST", value: `${p.role}:${p.from}` });
    else if (e.donor) { /* piezas sueltas de biblioteca: prestan pieza a propósito */ }
    else if (e.excluded || e.quarantine) violations.push({ code: "PART_EXCLUDED_FLAG", value: `${p.role}:${p.from}:${e.excluded ?? e.quarantine}` });
  }
  // donantes repetidos en varios roles (misma arma presta dos piezas; se registra, no es fallo por sí solo)
  const fromRoles = new Map<string, string[]>();
  for (const p of sp) { const a = fromRoles.get(p.from) ?? []; a.push(p.role); fromRoles.set(p.from, a); }
  const dupDonors: string[] = [];
  for (const [id, roles] of fromRoles) if (id !== sp[0]?.from && roles.length > 1) dupDonors.push(`${id}:${roles.join("+")}`);
  if (dupDonors.length) rec.dupDonors = dupDonors;
  // NaN en tweaks
  for (const [k, v] of Object.entries(spec.tweaks ?? {})) {
    if (typeof v === "number" && !Number.isFinite(v)) violations.push({ code: "TWEAK_NAN", value: k });
  }
  const tw = spec.tweaks ?? {};

  // 3) geometría colocada
  let placedOut: any;
  try { placedOut = gen.placedParts(spec.layout, spec.parts, spec.tweaks, spec.barrelLength); }
  catch (e: any) { violations.push({ code: "PLACED_ERROR", value: String(e?.message ?? e).slice(0, 160) }); return rec; }
  const placed = placedOut.placed as any[];
  const boxes = placedOut.boxes as any[];

  const pieces: any[] = [];
  for (const p of placed) {
    const s = samplePlaced(p);
    const frags = profileFragments(p.profile.top, p.profile.bot);
    pieces.push({ role: "", ...s, frags, profileX0: p.profile.x0, profileX1: p.profile.x1 });
  }
  // placedParts no guarda el rol en Placed: recuperarlo por el orden en que los pone (byRole)
  for (const [role, p] of placedOut.byRole as Map<string, any>) {
    const i = placed.indexOf(p);
    if (i >= 0) pieces[i].role = role;
  }
  const recv = pieces.find((p) => p.role === "receiver");
  const byRole: Record<string, any> = {};
  for (const p of pieces) if (p.role) byRole[p.role] = p;

  rec.pieces = pieces.map((p) => ({
    role: p.role, x0: round(p.x0), x1: round(p.x1), y0: round(p.y0), y1: round(p.y1),
    nulls: p.nulls, total: p.total, frags: p.frags,
    holes: p.holes.map(([a, b]: [number, number]) => [round(a), round(b)]),
    len: round(p.x1 - p.x0), h: round(p.y1 - p.y0),
  }));
  rec.boxes = boxes.map((b: any) => [round(b.x0), round(b.x1), round(b.y0), round(b.y1)]);

  // 4) bbox/silueta global
  let sil: any[] = [];
  try { sil = gen.silhouette(spec.layout, spec.parts, spec.tweaks, spec.barrelLength); } catch (e: any) { violations.push({ code: "SIL_ERROR", value: String(e?.message ?? e).slice(0, 120) }); }
  let sx0 = Infinity, sx1 = -Infinity, sy0 = Infinity, sy1 = -Infinity;
  for (const s of sil) { if (s[0] < sx0) sx0 = s[0]; if (s[0] > sx1) sx1 = s[0]; if (s[1] < sy0) sy0 = s[1]; if (s[2] > sy1) sy1 = s[2]; }
  const L = sx1 - sx0, H = sy1 - sy0;
  rec.sil = { x0: round(sx0), x1: round(sx1), y0: round(sy0), y1: round(sy1), L: round(L), H: round(H), aspect: round(L / Math.max(1e-6, H), 3) };

  // huecos internos en X entre piezas/cajas (sin contar el propio perfil)
  const intervals: [number, number][] = [];
  for (const p of pieces) if (Number.isFinite(p.x0)) intervals.push([p.x0, p.x1]);
  for (const b of boxes) intervals.push([b.x0, b.x1]);
  const mg = mergeGaps(intervals, 0.0015);
  if (mg.gaps.length) violations.push({ code: "X_GAP", value: round(Math.max(...mg.gaps.map((g) => g.size)), 4), detail: JSON.stringify(mg.gaps.map((g) => [round(g.at, 3), round(g.size, 4)])) });
  rec.silGaps = mg.gaps.map((g) => [round(g.at), round(g.size, 4)]);

  // fragmentos en perfiles (columnas nulas partiendo el perfil): aviso de dato, no siempre visible
  for (const p of pieces) {
    if (p.frags > 1) violations.push({ code: "PROFILE_FRAGMENTS", value: `${p.role || "extra"}:${p.frags}` });
    if (p.total && p.nulls / p.total > 0.4) violations.push({ code: "PROFILE_HOLLOW", value: `${p.role || "extra"}:${round(p.nulls / p.total, 2)}` });
  }

  // 5) piezas vs cajón (contacto real usando el ancla de junta, no el borde del perfil del cajón)
  const baseId = sp[0]?.from;
  const base = byId.get(baseId);
  const joints = base?.joints;
  rec.joints = joints ? { rear: { pos: joints.rear.pos.map((v: number) => round(v)), size: joints.rear.size?.[0] }, front: { pos: joints.front.pos.map((v: number) => round(v)), size: joints.front.size?.[0] }, grip: { pos: joints.grip.pos.map((v: number) => round(v)), size: joints.grip.size?.[0] } } : null;
  const pieceMetrics: any = {};
  // piezas en parts que no quedaron colocadas (las sustituciones por código y la culata quitada son esperadas)
  const expectedSkip = (role: string) =>
    (role === "stock" && (tw.nostock || tw.pstock)) ||
    (role === "front" && tw.pfront) ||
    (role === "magazine" && tw.drum) ||
    (spec.layout === "kit" && role === "stock" && tw.nostock);
  for (const p of sp) {
    if (["stock", "front", "grip", "magazine"].includes(p.role) && !byRole[p.role] && !expectedSkip(p.role)) {
      violations.push({ code: "PART_NOT_PLACED", value: `${p.role}:${p.from}` });
    }
  }
  if (spec.layout === "modular-long" && joints && recv && recv.cols.length) {
    for (const role of ["stock", "front", "grip", "magazine"] as const) {
      const p = byRole[role];
      if (!p || !p.cols.length) continue;
      const m: any = {};
      if (role === "stock" || role === "front") {
        const anchor = role === "stock" ? joints.rear : joints.front;
        const at = { x: anchor.pos[0], y: anchor.pos[1] };
        const folded = role === "stock" && !!tw.fold;
        const c = contact(p, recv);
        if (c) { m.contactGap = round(c.gap); m.xOverlap = round(c.xOverlap); m.xGap = c.mode === "edge" ? round((c as any).xGap) : 0; m.vGap = round((c as any).vGap ?? c.gap); if (c.atX != null) m.contactAt = round(c.atX); }
        // cara de la pieza en el ancla y tramo del cajón en esa misma X
        const faceY = folded ? null : yAt(p.cols, at.x);
        const recvY = folded ? null : yAt(recv.cols, at.x);
        if (faceY && recvY) {
          m.face = [round(faceY.lo), round(faceY.hi)];
          m.recvAtJoint = [round(recvY.lo), round(recvY.hi)];
          m.jointVGap = round(vGap(faceY, recvY));
          m.jointOverlapY = round(Math.min(faceY.hi, recvY.hi) - Math.max(faceY.lo, recvY.lo));
          m.faceInRecv = faceY.lo >= recvY.lo - 0.002 && faceY.hi <= recvY.hi + 0.002;
          m.recvH = round(recvY.hi - recvY.lo);
          m.stepTop = round(faceY.hi - recvY.hi);
          m.stepBot = round(faceY.lo - recvY.lo);
        }
        m.folded = folded;
        pieceMetrics[role] = m;
        if (!folded && c && c.gap > 0.003) {
          violations.push({ code: role === "stock" || role === "front" ? "JOINT_GAP" : "FLOAT_X", value: `${role}:${round(c.gap)}`, detail: `xGap=${round(c.mode === "edge" ? (c as any).xGap : 0)} vGap=${round((c as any).vGap ?? c.gap)}` });
        }
      } else {
        // empuñadura / cargador: hueco mínimo con CUALQUIERA de las demás piezas colocadas (cajón, culata, frente, empuñadura)
        let best: any = null;
        for (const other of pieces) {
          if (other === p || !other.cols.length) continue;
          const c = contact(p, other);
          if (c && (!best || c.gap < best.gap)) best = { ...c, with: other.role || "extra" };
        }
        if (best) {
          m.attachGap = round(best.gap);
          m.attachWith = best.with;
          m.attachXOverlap = round(best.xOverlap);
          m.attachMode = best.mode;
        }
        if (role === "magazine") { m.magLen = round(p.x1 - p.x0); m.magHeight = round(p.y1 - p.y0); }
        pieceMetrics[role] = m;
        if (best && best.gap > 0.006) violations.push({ code: "FLOAT_BELOW", value: `${role}:${round(best.gap)}`, detail: `vs ${best.with} (${best.mode})` });
        if (best && best.xOverlap < -0.002) violations.push({ code: "NO_X_UNDER_RECV", value: `${role}:${round(best.xOverlap)}` });
      }
    }
    // magazine en el cajón pero sin pieza colocada (solo si la base tiene pozo y no es tambor)
    if (base?.sockets?.magazine && !byRole.magazine && !tw.drum) violations.push({ code: "MAG_SOCKET_EMPTY", value: base.id });
    if (!base?.sockets?.magazine && byRole.magazine) violations.push({ code: "MAG_UNEXPECTED", value: base?.id ?? String(baseId) });
  } else if (spec.layout === "modular-long" && recv && recv.cols.length) {
    // base sin joints (cuerpo entero / modular-pistol): solo hueco con el cajón por intersección de perfiles
    for (const role of ["stock", "front", "grip", "magazine"] as const) {
      const p = byRole[role]; if (!p || !p.cols.length) continue;
      const c = contact(p, recv);
      if (c) pieceMetrics[role] = { contactGap: round(c.gap), xOverlap: round(c.xOverlap), mode: c.mode };
      if (c && c.gap > 0.006) violations.push({ code: "FLOAT_BELOW", value: `${role}:${round(c.gap)}`, detail: c.mode });
    }
  }
  rec.pieceMetrics = pieceMetrics;

  // 6) longitudes y proporciones
  const TYPE_LENGTH: Record<string, number> = { pistol: 0.22, revolver: 0.26, smg: 0.5, rifle: 0.9, bullpup: 0.75, shotgun: 1.0, sniper: 1.2, lmg: 1.15 };
  const tl = TYPE_LENGTH[spec.type] ?? 0.9;
  rec.lenRatio = round(L / tl, 3);
  if (L / tl > 1.45 || L / tl < 0.5) violations.push({ code: "LEN_EXTREME", value: round(L / tl, 3), detail: `L=${round(L, 3)} tipo=${spec.type}` });
  if (L / Math.max(1e-6, H) < 1.15) violations.push({ code: "ASPECT_LOW", value: round(L / H, 3) });
  if (H > L) violations.push({ code: "TALLER_THAN_LONG", value: round(H / L, 3) });

  // 7) parecido a la base y coherencia con lineage
  let simBase: number | null = null;
  try { simBase = similarity(gen.baseSilhouette(spec.layout, spec.parts), sil); } catch {}
  rec.simBase = simBase != null ? round(simBase, 4) : null;
  rec.lineageSim = spec.lineage?.similarity ?? null;
  if (simBase != null && spec.lineage?.similarity != null && Math.abs(simBase - spec.lineage.similarity) > 0.06) {
    violations.push({ code: "SIM_MISMATCH", value: `${round(simBase, 3)}≠${spec.lineage.similarity}` });
  }
  if (simBase != null && simBase > 0.985) violations.push({ code: "SIM_TOO_HIGH", value: round(simBase, 4) });
  if (simBase != null && simBase < 0.55) violations.push({ code: "SIM_TOO_LOW", value: round(simBase, 4) });

  // 8) QA de encuadre del JSON (sin abrir imágenes)
  const qa = c.qa ?? {};
  rec.qa = {
    ok: qa.ok, ocupaArea: qa.ocupaArea, anchoRel: qa.anchoRel, altoRel: qa.altoRel,
    armaPx: qa.armaPx, brillo: qa.brillo, quemados: qa.quemados,
    bocaIzquierda: qa.bocaIzquierda, gripAbajo: qa.gripAbajo, theta: qa.theta, phi: qa.phi,
    tamArma: qa.tamArma,
  };
  if (qa.ok === false) violations.push({ code: "QA_NOT_OK", value: qa.err ?? "ok=false" });
  if (qa.anchoRel != null && qa.anchoRel > 0.95) violations.push({ code: "QA_WIDTH_EXTREME", value: qa.anchoRel });
  if (qa.altoRel != null && qa.altoRel > 0.92) violations.push({ code: "QA_HEIGHT_EXTREME", value: qa.altoRel });
  if (qa.gripAbajo === false) violations.push({ code: "QA_GRIP_UP", value: false });
  if (qa.bocaIzquierda === false) violations.push({ code: "QA_MUZZLE_RIGHT", value: false });
  if (qa.theta != null && Math.abs(qa.theta - Math.PI / 2) > 0.06) violations.push({ code: "QA_TILT_THETA", value: qa.theta });
  if (qa.ocupaArea != null && qa.ocupaArea < 0.05) violations.push({ code: "QA_SMALL_AREA", value: qa.ocupaArea });
  if (qa.ocupaArea != null && qa.ocupaArea > 0.4) violations.push({ code: "QA_BIG_AREA", value: qa.ocupaArea });
  if (qa.tamArma && rec.sil) {
    // el render incluye accesorios (mira/boca); avisar solo si la diferencia es enorme
    const dz = qa.tamArma[2] / Math.max(1e-6, L);
    if (dz > 1.5 || dz < 0.6) violations.push({ code: "QA_TAM_DIFF", value: `${round(dz, 2)}x` });
  }

  // 9) kit: colocaciones reales por sockets
  if (spec.layout === "kit") {
    try {
      const kp = kitPlacements(gen.kit, spec);
      rec.kitPlacements = kp.placements.map((pl: any) => {
        const b = pl.part.bounds;
        const x0 = pl.pos[0] + b.min[0] * pl.stretch, x1 = pl.pos[0] + b.max[0] * pl.stretch;
        const y0 = pl.pos[1] + b.min[1], y1 = pl.pos[1] + b.max[1];
        const z0 = pl.pos[2] + b.min[2], z1 = pl.pos[2] + b.max[2];
        return { role: pl.role, id: pl.part.id, x0: round(x0), x1: round(x1), y0: round(y0), y1: round(y1), z0: round(z0), z1: round(z1), stretch: round(pl.stretch, 3) };
      });
      for (const pl of rec.kitPlacements) {
        if (pl.role === "receiver") continue;
        // hueco/contacto con la plataforma o cualquier otra pieza del kit
        let minGapX = Infinity, minGapY = Infinity;
        for (const o of rec.kitPlacements) {
          if (o === pl) continue;
          const gx = Math.max(0, Math.max(pl.x0 - o.x1, o.x0 - pl.x1));
          const gy = Math.max(0, Math.max(pl.y0 - o.y1, o.y0 - pl.y1));
          minGapX = Math.min(minGapX, gx); minGapY = Math.min(minGapY, gy);
        }
        if (minGapX > 0.004 && minGapY > 0.004) violations.push({ code: "KIT_FLOATING", value: `${pl.role}:${pl.id}`, detail: `dx=${round(minGapX)} dy=${round(minGapY)}` });
        if (Math.abs(pl.x0) > 1.5 || Math.abs(pl.x1) > 1.5 || Math.abs(pl.y0) > 0.5 || Math.abs(pl.y1) > 0.5) violations.push({ code: "KIT_PART_WILD", value: `${pl.role}:${pl.id}` });
      }
    } catch (e: any) { violations.push({ code: "KIT_ERROR", value: String(e?.message ?? e).slice(0, 120) }); }
  }

  return rec;
}

// ---- carga de los 8 JSON de categoría
const files = readdirSync(JSON_DIR).filter((f) => /^bases-.*\.json$/.test(f)).sort();
const inputs: Record<string, string> = {};
const combos: any[] = [];
for (const f of files) {
  const p = path.join(JSON_DIR, f);
  inputs[f] = sha(p);
  const j = JSON.parse(readFileSync(p, "utf8"));
  for (const c of j.combos ?? []) combos.push({ c, cat: f });
}
const records: any[] = [];
const silOf = new Map<string, any[]>();
const t0 = Date.now();
for (const { c, cat } of combos) {
  const r = scanCombo(c, cat);
  records.push(r);
  if (r.layout && r.parts) {
    try {
      const spec = gen.generate(r.seed, r.categoria, r.rareza);
      silOf.set(r.numero, gen.silhouette(r.layout, r.parts, spec.tweaks, spec.barrelLength));
    } catch {}
  }
}

// similitud entre los 3 combos de una misma base y contra combos de otras bases de la categoría
const byBaseCat = new Map<string, any[]>();
for (const r of records) {
  const key = r.categoria + "::" + r.base;
  if (!byBaseCat.has(key)) byBaseCat.set(key, []);
  byBaseCat.get(key)!.push(r);
}
const simWithin: Record<string, any> = {};
for (const [key, arr] of byBaseCat) {
  const pairs: any[] = [];
  for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
    const a = silOf.get(arr[i].numero), b = silOf.get(arr[j].numero);
    if (!a || !b) continue;
    const s = similarity(a, b);
    pairs.push({ a: arr[i].numero, b: arr[j].numero, sim: round(s, 4) });
    if (s > 0.97) {
      arr[i].viol.push({ code: "COMBO_TWIN", value: `${arr[j].numero}:${round(s, 3)}` });
      arr[j].viol.push({ code: "COMBO_TWIN", value: `${arr[i].numero}:${round(s, 3)}` });
    }
  }
  simWithin[key] = pairs;
}
// pares casi idénticos entre bases distintas de la misma categoría
const crossTwins: any[] = [];
const byCat = new Map<string, any[]>();
for (const r of records) { if (!byCat.has(r.categoria)) byCat.set(r.categoria, []); byCat.get(r.categoria)!.push(r); }
for (const [cat, arr] of byCat) {
  for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
    if (arr[i].base === arr[j].base) continue;
    const a = silOf.get(arr[i].numero), b = silOf.get(arr[j].numero);
    if (!a || !b) continue;
    const s = similarity(a, b);
    if (s > 0.94) {
      crossTwins.push({ categoria: cat, a: arr[i].numero, b: arr[j].numero, baseA: arr[i].base, baseB: arr[j].base, sim: round(s, 4) });
      if (s > 0.965) {
        arr[i].viol.push({ code: "CROSS_BASE_TWIN", value: `${arr[j].numero}:${round(s, 3)}` });
        arr[j].viol.push({ code: "CROSS_BASE_TWIN", value: `${arr[i].numero}:${round(s, 3)}` });
      }
    }
  }
}

const summary = {
  generado: new Date().toISOString(),
  ms: Date.now() - t0,
  manifest: sha(MANIFEST_PATH),
  inputs,
  totalCombos: records.length,
  totalBases: new Set(records.map((r) => r.categoria + "::" + r.base)).size,
  conViolaciones: records.filter((r) => r.viol.length > 0).length,
  porCodigo: (() => { const m: Record<string, number> = {}; for (const r of records) for (const v of r.viol) m[v.code] = (m[v.code] ?? 0) + 1; return m; })(),
  crossTwins: crossTwins.sort((a, b) => b.sim - a.sim).slice(0, 30),
};
const out = { summary, simWithin, records };
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("escrito", OUT, "combos", records.length);
