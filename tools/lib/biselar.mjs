// Biselado de mallas de pocos polígonos (E37). Trabaja sobre una sopa de triángulos (solo posiciones: la sombra se calcula después, con `sombra`):
//  1. suelda vértices y parte los bordes con vértices ajenos encima (uniones en T);
//  2. junta los triángulos coplanarios en caras planas (polígonos con agujeros);
//  3. cada canto vivo convexo se recorta por los dos lados: cada cara encoge y entre ambas aparece un chaflán; en los tubos
//     de 6-8 caras el recorte es proporcional, así que salen con el doble de lados;
//  4. las normales de las caras planas mandan y el chaflán las funde: el canto se ve redondeado y lo plano sigue plano.
// La malla queda igual de cerrada que estaba: en un vértice de borde abierto no se recorta nada.
import * as THREE from "three";

const V = THREE.Vector3;
/**
 * Muchos modelos ya traen un chaflán, pero de menos de 1,4 mm: a la distancia del juego no se ve. Se deshace (cada tira
 * estrecha entre dos caras vuelve al canto donde se cortan sus planos) para que `biselar` haga uno que se note.
 */
export function desbiselar(P, ancho = 0.0014) {
  const map = new Map(), pos = [], id = (o) => { const k = `${Math.round(P[o] / 2e-5)},${Math.round(P[o + 1] / 2e-5)},${Math.round(P[o + 2] / 2e-5)}`; let i = map.get(k); if (i === undefined) { map.set(k, (i = pos.length)); pos.push(new V(P[o], P[o + 1], P[o + 2])); } return i; };
  const T = []; for (let o = 0; o < P.length; o += 9) { const v = [id(o), id(o + 3), id(o + 6)], n = pos[v[1]].clone().sub(pos[v[0]]).cross(pos[v[2]].clone().sub(pos[v[0]])), a = n.length(); if (a > 1e-12) T.push({ v, n: n.divideScalar(a), a }); }
  const E = new Map(), EK = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a); T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3], q = EK(a, b); (E.get(q) ?? E.set(q, { a, b, f: [] }).get(q)).f.push(i); } });
  // caras planas
  const F = new Int32Array(T.length).fill(-1), nb = T.map(() => []); for (const e of E.values()) if (e.f.length === 2) { nb[e.f[0]].push(e.f[1]); nb[e.f[1]].push(e.f[0]); }
  const faces = []; for (const i of T.map((_, i) => i).sort((a, b) => T[b].a - T[a].a)) { if (F[i] >= 0) continue; const f = { n: T[i].n, p: pos[T[i].v[0]], t: [], e: [], id: faces.length }; faces.push(f); F[i] = f.id; const st = [i]; while (st.length) { const c = st.pop(); f.t.push(c); for (const j of nb[c]) if (F[j] < 0 && T[j].n.dot(f.n) > 0.9995 && T[j].v.every((v) => Math.abs(pos[v].clone().sub(f.p).dot(f.n)) < 8e-5)) { F[j] = f.id; st.push(j); } } }
  for (const e of E.values()) { if (e.f.length !== 2) { for (const i of e.f) faces[F[i]].open = true; continue; } const [a, b] = e.f.map((i) => F[i]); if (a !== b) { faces[a].e.push([e, b]); faces[b].e.push([e, a]); } }
  const len = (e) => pos[e.a].distanceTo(pos[e.b]), par = pos.map((_, i) => i), find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  // tiras: caras estrechas sin ningún canto entrante (las estrías y los dientes finos sí lo tienen, y se respetan)
  const third = (i, e) => T[i].v.find((v) => v !== e.a && v !== e.b);
  for (const f of faces) {
    if (!f.e.length) continue; let ax = f.e[0][0], m = 0, small = true; for (const [e] of f.e) { const l = len(e); if (l > m) { m = l; ax = e; } if (l > ancho * 1.3) small = false; }
    f.axis = pos[ax.b].clone().sub(pos[ax.a]).normalize(); if (!small) { const q = f.n.clone().cross(f.axis); let lo = 9, hi = -9; for (const i of f.t) for (const v of T[i].v) { const s = pos[v].dot(q); lo = Math.min(lo, s); hi = Math.max(hi, s); } if (hi - lo > ancho || m < (hi - lo) * 2) continue; }
    if (f.e.some(([e, o]) => f.n.dot(faces[o].n) < 0.985 && len(e) > 2e-4 && pos[third(e.f[F[e.f[0]] === f.id ? 1 : 0], e)].clone().sub(pos[e.a]).dot(f.n) > 1e-5)) continue;
    f.strip = true; f.small = small;
  }
  if (!faces.some((f) => f.strip)) return P;
  for (const f of faces) if (f.strip) for (const [e] of f.e) if (len(e) <= ancho * 1.6 && (f.small || Math.abs(pos[e.b].clone().sub(pos[e.a]).normalize().dot(f.axis)) < 0.9)) par[find(e.a)] = find(e.b);
  const cl = new Map(); pos.forEach((_, i) => { const r = find(i); (cl.get(r) ?? cl.set(r, []).get(r)).push(i); });
  const pl = pos.map(() => new Set()); T.forEach((t, i) => { if (!faces[F[i]].strip) for (const v of t.v) pl[v].add(F[i]); });
  const np = pos.map((p) => p);
  for (const L of cl.values()) {
    if (L.length < 2) continue; const c = new V(); for (const v of L) c.add(pos[v]); c.divideScalar(L.length); const Q = new Set(L.flatMap((v) => [...pl[v]])); if (Q.size < 2 || L.some((v) => pos[v].distanceTo(c) > ancho * 1.5)) continue;
    // punto donde se cortan los planos de alrededor
    const x = c.clone(); for (let it = 0; it < 80; it++) for (const k of Q) { const f = faces[k]; x.addScaledVector(f.n, -(x.clone().sub(f.p).dot(f.n))); }
    if (x.distanceTo(c) > ancho * 1.8 || [...Q].some((k) => Math.abs(x.clone().sub(faces[k].p).dot(faces[k].n)) > 2e-4)) continue; for (const v of L) np[v] = x;
  }
  // donde algo ancho se daría la vuelta, ese canto se queda como estaba
  for (let it = 0; it < 12; it++) {
    const bad = new Set(); T.forEach((t, i) => { const [a, b, c] = t.v.map((v) => np[v]); if (a === b || b === c || a === c) return; const n = b.clone().sub(a).cross(c.clone().sub(a)), l = n.length(); if (l > 1e-11 && n.dot(t.n) < 0.3 * l) for (const v of t.v) if (np[v] !== pos[v]) bad.add(find(v)); });
    if (!bad.size) break; for (const r of bad) for (const v of cl.get(r)) np[v] = pos[v];
  }
  const out = []; for (const t of T) { const [a, b, c] = t.v.map((v) => np[v]); if (a === b || b === c || a === c || b.clone().sub(a).cross(c.clone().sub(a)).length() < 1e-12) continue; out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
  return out;
}

/** Opciones: `max` ancho máximo del chaflán en cantos a escuadra (m); `round` parte de la cara que se come en tubos;
 *  `min` cantos más cortos que esto se dejan; `budget` triángulos que se pueden añadir. */
export function biselar(P, { max = 0.0022, round = 0.24, roundMax = 0.004, min = 0.0035, budget = Infinity, smooth = 38, facing = null, desb = true } = {}) {
  if (desb) P = desbiselar(P);
  const nIn = P.length / 9;
  // ── 1. Soldar
  const Q = 2e-5, map = new Map(), pos = [], idOf = (x, y, z) => { const k = `${Math.round(x / Q)},${Math.round(y / Q)},${Math.round(z / Q)}`; let i = map.get(k); if (i === undefined) { i = pos.length; pos.push(new V(x, y, z)); map.set(k, i); } return i; };
  let T = []; const seen = new Set();
  for (let t = 0; t < nIn; t++) {
    const o = t * 9, a = idOf(P[o], P[o + 1], P[o + 2]), b = idOf(P[o + 3], P[o + 4], P[o + 5]), c = idOf(P[o + 6], P[o + 7], P[o + 8]); if (a === b || b === c || a === c) continue;
    const s = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(s)) continue; seen.add(s);
    const e1 = pos[b].clone().sub(pos[a]), n = e1.cross(pos[c].clone().sub(pos[a])); if (n.length() < 1e-12) { seen.delete(s); T.push({ v: [a, b, c], sliver: true }); continue; }
    T.push({ v: [a, b, c] });
  }
  T = T.filter((t) => !t.sliver);
  const EK = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a);
  const edges = () => { const E = new Map(); T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t.v[k], b = t.v[(k + 1) % 3], q = EK(a, b); let e = E.get(q); if (!e) E.set(q, (e = { a: Math.min(a, b), b: Math.max(a, b), f: [] })); e.f.push([i, a < b ? 1 : -1]); } }); return E; };
  // Uniones en T: un borde abierto con vértices de otro borde abierto encima se parte por ellos
  for (let pass = 0; pass < 3; pass++) {
    const E = edges(), open = [...E.values()].filter((e) => e.f.length === 1); if (!open.length) break;
    const cell = 0.01, grid = new Map(), vs = new Set(); for (const e of open) { vs.add(e.a); vs.add(e.b); }
    const key = (x, y, z) => `${x},${y},${z}`; for (const v of vs) { const p = pos[v], k = key(Math.floor(p.x / cell), Math.floor(p.y / cell), Math.floor(p.z / cell)); (grid.get(k) ?? grid.set(k, []).get(k)).push(v); }
    const cuts = new Map();
    for (const e of open) {
      const a = pos[e.a], b = pos[e.b], d = b.clone().sub(a), L = d.length(); if (L < 1e-4) continue; d.divideScalar(L); const hit = new Set(), n = Math.ceil(L / cell);
      if (n > 200) continue;
      const near = new Set(); for (let i = 0; i <= n; i++) { const p = a.clone().addScaledVector(d, Math.min(L, i * cell)); for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) near.add(key(Math.floor(p.x / cell) + x, Math.floor(p.y / cell) + y, Math.floor(p.z / cell) + z)); }
      for (const k of near) for (const v of grid.get(k) ?? []) { if (v === e.a || v === e.b) continue; const r = pos[v].clone().sub(a), s = r.dot(d); if (s < 5e-5 || s > L - 5e-5) continue; if (r.addScaledVector(d, -s).length() < 5e-5) hit.add(v); }
      if (hit.size) cuts.set(EK(e.a, e.b), { t: e.f[0][0], a: e.a, vs: [...hit].sort((x, y) => pos[x].distanceTo(a) - pos[y].distanceTo(a)) });
    }
    if (!cuts.size) break;
    const byT = new Map(); for (const [k, c] of cuts) (byT.get(c.t) ?? byT.set(c.t, new Map()).get(c.t)).set(k, c);
    const N = []; T.forEach((t, i) => {
      const m = byT.get(i); if (!m) { N.push(t); return; }
      const [k, c] = m.entries().next().value; const j = [0, 1, 2].find((q) => EK(t.v[q], t.v[(q + 1) % 3]) === k), a = t.v[j], b = t.v[(j + 1) % 3], o = t.v[(j + 2) % 3], L = c.a === a ? c.vs : [...c.vs].reverse(), chain = [a, ...L, b];
      for (let q = 0; q + 1 < chain.length; q++) if (chain[q] !== o && chain[q + 1] !== o) N.push({ v: [chain[q], chain[q + 1], o] });
    }); T = N;
  }
  const normal = (t) => pos[t.v[1]].clone().sub(pos[t.v[0]]).cross(pos[t.v[2]].clone().sub(pos[t.v[0]]));
  // Trozos con las caras hacia dentro: se les da la vuelta (los cerrados, por su volumen; los abiertos, por el lado que ve cielo)
  {
    const E = edges(), par = T.map((_, i) => i), find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, open = new Set();
    for (const e of E.values()) if (e.f.length === 2 && e.f[0][1] !== e.f[1][1]) par[find(e.f[0][0])] = find(e.f[1][0]);
    for (const e of E.values()) if (e.f.length !== 2 || e.f[0][1] === e.f[1][1]) for (const [i] of e.f) open.add(find(i));
    const comp = new Map(); T.forEach((t, i) => { const r = find(i); (comp.get(r) ?? comp.set(r, []).get(r)).push(t); });
    for (const [r, L] of comp) {
      let flip = !open.has(r) && L.reduce((a, t) => a + pos[t.v[0]].dot(pos[t.v[1]].clone().cross(pos[t.v[2]])), 0) < 0;
      if (facing) { let v = 0, w = 0; for (const t of L) { const n = normal(t), a = n.length(); if (a < 1e-10) continue; const q = a * facing(pos[t.v[0]].clone().add(pos[t.v[1]]).add(pos[t.v[2]]).divideScalar(3), n.divideScalar(a)); v += q; w += Math.abs(q); } if (w) flip = v < -0.2 * w; else if (open.has(r)) flip = false; }
      if (flip) for (const t of L) t.v = [t.v[0], t.v[2], t.v[1]];
    }
  }
  T = T.filter((t) => { t.n = normal(t); t.area = t.n.length() / 2; if (t.area < 1e-12) return false; t.n.normalize(); return true; });
  const E = edges();
  // ── 2. Caras planas
  const par = T.map((_, i) => i), find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const good = (e) => e.f.length === 2 && e.f[0][1] !== e.f[1][1];
  { // (se crece desde el triángulo mayor y se compara con SU normal, para que una curva suave no acabe en una sola cara)
    const nb = T.map(() => []); for (const e of E.values()) if (good(e)) { nb[e.f[0][0]].push(e.f[1][0]); nb[e.f[1][0]].push(e.f[0][0]); }
    const done = new Uint8Array(T.length); for (const i of T.map((_, i) => i).sort((a, b) => T[b].area - T[a].area)) {
      if (done[i]) continue; done[i] = 1; const st = [i], n = T[i].n, p0 = pos[T[i].v[0]];
      while (st.length) { const c = st.pop(); for (const j of nb[c]) if (!done[j] && T[j].n.dot(n) > 0.9998 && T[j].v.every((v) => Math.abs(pos[v].clone().sub(p0).dot(n)) < 6e-5)) { done[j] = 1; par[j] = i; st.push(j); } }
    }
  }
  const F = T.map((_, i) => find(i)), faces = new Map(); T.forEach((t, i) => { const r = F[i]; let f = faces.get(r); if (!f) faces.set(r, (f = { t: [], n: new V(), area: 0 })); f.t.push(i); f.n.addScaledVector(t.n, t.area); f.area += t.area; }); for (const f of faces.values()) f.n.normalize();
  // ── 3. Cantos: abanico de cada vértice partido en sectores
  const vt = pos.map(() => []); T.forEach((t, i) => t.v.forEach((v, k) => vt[v].push([i, k])));
  const openV = new Uint8Array(pos.length); for (const e of E.values()) if (!good(e)) openV[e.a] = openV[e.b] = 1;
  const COS = Math.cos((smooth * Math.PI) / 180), extent = new Map();
  /** Ancho de la cara medido en perpendicular al canto. */
  const span = (r, e, dir) => { const f = faces.get(r), q = f.n.clone().cross(dir); let lo = 0, hi = 0; const o = pos[e.a]; for (const i of f.t) for (const v of T[i].v) { const s = pos[v].clone().sub(o).dot(q); if (s < lo) lo = s; if (s > hi) hi = s; } return Math.max(-lo, hi); };
  const cand = [], extra = [];
  for (const e of E.values()) {
    e.d = 0; e.hard = true; if (!good(e)) continue; const [i, j] = [e.f[0][0], e.f[1][0]], fi = F[i], fj = F[j]; if (fi === fj) { e.hard = false; e.flat = true; continue; }
    const na = faces.get(fi).n, nb = faces.get(fj).n, cos = na.dot(nb), dir = pos[e.b].clone().sub(pos[e.a]), L = dir.length(); dir.divideScalar(L);
    const oj = T[j].v.find((v) => v !== e.a && v !== e.b), convex = pos[oj].clone().sub(pos[e.a]).dot(T[i].n) < 0; e.cos = cos;
    e.hard = cos < COS; if (!e.hard && cos < 0.955 && L > 0.008 && Math.min(span(fi, e, dir), span(fj, e, dir)) > 0.0055) e.hard = true;
    if (!e.hard && convex && cos < 0.95 && L > 0.006) { const w = Math.min(span(fi, e, dir), span(fj, e, dir)); if (w > 0.0022) { e.d = Math.min(roundMax, w * round); e.frac = 1; e.w = L * w; extra.push(e); } continue; }
    if (!e.hard || !convex || cos < -0.9 || L < min) continue;
    const w = Math.min(span(fi, e, dir), span(fj, e, dir)); if (w < 0.0012) continue;
    e.d = cos > 0.4 ? Math.min(roundMax, w * round) : Math.min(max, w * 0.22); if (e.d < 2.2e-4) { e.d = 0; continue; } e.frac = cos > 0.4 ? e.d / (w * round) : 0; e.w = L * e.d * Math.sqrt(1 - Math.max(-1, Math.min(1, cos)) ** 2 + 0.2); cand.push(e);
  }
  // Si no caben todos en el presupuesto, los que más se ven (largo × ancho)
  cand.sort((a, b) => b.w - a.w); let left = budget; for (const e of cand) { if (left <= 0) e.d = 0; else left -= 4; }
  extra.sort((a, b) => b.w - a.w); for (const e of extra) { if (left <= 0) e.d = 0; else { left -= 4; e.hard = true; cand.push(e); } } // (tubos de 9-16 lados, si sobra sitio)
  const E2 = (a, b) => E.get(EK(a, b));
  /** Sectores de un vértice: triángulos seguidos sin cruzar un canto vivo, con los cantos que los cierran. */
  const sectors = pos.map((_, v) => {
    const L = vt[v]; if (!L.length || openV[v]) return null;
    const byIn = new Map(); for (const [i, k] of L) byIn.set(T[i].v[(k + 1) % 3], i); // (triángulo v, a, b: entra por a, sale por b)
    const nx = (i) => { const k = T[i].v.indexOf(v), b = T[i].v[(k + 2) % 3]; return [b, byIn.get(b)]; };
    // que sea un solo abanico
    let c = L[0][0], n = 0; do { const q = nx(c)[1]; if (q === undefined) return null; c = q; n++; } while (c !== L[0][0] && n <= L.length); if (n !== L.length) return null;
    let start = null; for (const [i, k] of L) if (E2(v, T[i].v[(k + 1) % 3]).hard) { start = i; break; } if (start === null) return null;
    const out = []; c = start; let cur = null, m = 0;
    do { const k = T[c].v.indexOf(v), a = T[c].v[(k + 1) % 3]; if (E2(v, a).hard) { if (cur) cur.out = a; cur = { tris: [], in: a }; out.push(cur); } cur.tris.push(c); c = nx(c)[1]; m++; } while (c !== start && m < 500);
    cur.out = out[0].in; return out;
  });
  const secOf = new Map(); sectors.forEach((S, v) => S?.forEach((s, q) => { for (const t of s.tris) secOf.set(t * 1e7 + v, q); }));
  const place = () => { for (let v = 0; v < pos.length; v++) { const S = sectors[v]; if (!S) continue; for (const s of S) {
    s.p = pos[v]; if (S.length < 2) continue; const ea = E2(v, s.in), eb = E2(v, s.out); if (!ea.d && !eb.d) continue;
    const ua = pos[s.in].clone().sub(pos[v]).normalize(), ub = pos[s.out].clone().sub(pos[v]).normalize(), n = new V(); for (const t of s.tris) n.addScaledVector(T[t].n, T[t].area); n.normalize();
    const cr = ua.clone().cross(ub).dot(n), dt = ua.dot(ub), o = new V(), D = Math.max(ea.d, eb.d);
    if (Math.abs(cr) < 0.12 && dt < 0) o.copy(n.clone().cross(ua)).multiplyScalar(ea.d && eb.d ? (ea.d + eb.d) / 2 : 0); // (canto que sigue recto; si uno de los dos no se bisela, el chaflán muere aquí)
    else if (Math.abs(cr) < 0.12) { o.set(0, 0, 0); } else o.addScaledVector(ua, eb.d / cr).addScaledVector(ub, ea.d / cr);
    if (o.length() > D * 3.2) o.setLength(D * 3.2); s.p = pos[v].clone().add(o);
  } } };
  const at = (t, v) => { const S = sectors[v]; return S ? S[secOf.get(t * 1e7 + v)].p : pos[v]; };
  // Contorno de cada cara plana (para volver a triangularla ya encogida)
  const loops = new Map();
  for (const [r, f] of faces) {
    const next = new Map(); let ok = f.t.length > 1;
    if (ok) for (const i of f.t) for (let k = 0; k < 3; k++) { const a = T[i].v[k], b = T[i].v[(k + 1) % 3], e = E2(a, b); if (e.flat) continue; if (next.has(a)) { ok = false; break; } next.set(a, [b, i]); }
    if (!ok) { loops.set(r, null); continue; }
    const L = []; while (next.size) { const s = next.keys().next().value, l = []; let c = s, g = 0; while (next.has(c) && g++ < 5000) { const [b, i] = next.get(c); next.delete(c); l.push([c, i]); c = b; } if (c !== s || l.length < 3) { ok = false; break; } L.push(l); }
    loops.set(r, ok ? L : null);
  }
  const flatOut = (r) => { // → [[p,p,p,v,v,v],…] o null si la cara se ha roto al encoger
    const f = faces.get(r), L = loops.get(r), n = f.n;
    if (!L) { const o = []; for (const i of f.t) { const p = T[i].v.map((v) => at(i, v)), m = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])); if (m.dot(T[i].n) < T[i].area * 0.05) return null; o.push([...p, i, ...T[i].v]); } return o; }
    const u = pos[L[0][1][0]].clone().sub(pos[L[0][0][0]]).normalize(), w = n.clone().cross(u), R = L.map((l) => l.map(([v, i]) => ({ p: at(i, v), v, i }))), flat = R.map((l) => l.map((q) => new THREE.Vector2(q.p.dot(u), q.p.dot(w))));
    const A = flat.map((l) => THREE.ShapeUtils.area(l)), A0 = L.map((l) => THREE.ShapeUtils.area(l.map(([v]) => new THREE.Vector2(pos[v].dot(u), pos[v].dot(w)))));
    for (let i = 0; i < A.length; i++) if (A[i] * A0[i] <= 0) return null; const o = A.indexOf(Math.max(...A)); if (A[o] <= 0 || A.some((a, i) => i !== o && a > 0)) return null;
    const H = flat.filter((_, i) => i !== o), all = [...R[o], ...R.filter((_, i) => i !== o).flat()], tri = THREE.ShapeUtils.triangulateShape(flat[o].slice(), H.map((h) => h.slice())), out = []; let s = 0; const want = A.reduce((a, b) => a + b, 0);
    for (const [a, b, c] of tri) { const p = [all[a], all[b], all[c]], m = p[1].p.clone().sub(p[0].p).cross(p[2].p.clone().sub(p[0].p)), ar = m.dot(n) / 2; s += Math.abs(ar); if (ar < 1e-13) { if (ar < -1e-9) return null; } out.push([p[0].p, p[1].p, p[2].p, p[0].i, p[0].v, p[1].v, p[2].v]); }
    return Math.abs(s - want) > want * 0.004 + 1e-9 ? null : out;
  };
  // Contornos que no se pueden triangular ni sin encoger (se tocan a sí mismos): esas caras conservan sus triángulos
  { const keep = [...E.values()].map((e) => [e, e.d]); for (const e of E.values()) e.d = 0; place(); for (const r of faces.keys()) if (loops.get(r) && !flatOut(r)) loops.set(r, null); for (const [e, d] of keep) e.d = d; }
  // Se encoge; las caras que se rompen piden chaflanes más estrechos a sus cantos
  const cut = cand.filter((e) => e.d); let res = new Map();
  for (let it = 0; it < 16; it++) {
    place(); res = new Map(); const bad = []; for (const r of faces.keys()) { const o = flatOut(r); if (o) res.set(r, o); else bad.push(r); }
    if (!bad.length) break;
    for (const r of bad) { const vs = new Set(); for (const i of faces.get(r).t) for (const v of T[i].v) vs.add(v); for (const v of vs) for (const [i, k] of vt[v]) for (const q of [1, 2]) { const e = E2(v, T[i].v[(k + q) % 3]); if (e.d && e.mark !== it) { e.mark = it; e.d = it % 8 < 5 ? e.d * 0.5 : 0; if (e.d < 1.2e-4) e.d = 0; } } }
    if (it === 15) place();
  }
  for (const r of faces.keys()) if (!res.has(r)) { const o = []; for (const i of faces.get(r).t) o.push([...T[i].v.map((v) => at(i, v)), i, ...T[i].v]); res.set(r, o); }
  // ── 4. Normales por sector: la media de las caras que lo forman, con peso por superficie
  const secN = new Map(), nAt = (i, v) => {
    const S = sectors[v]; let k, L; if (S) { const q = secOf.get(i * 1e7 + v); k = v * 1000 + q; L = S[q].tris; } else { k = -(i * 1e7 + v) - 1; L = null; }
    let n = secN.get(k); if (n) return n; n = new V();
    if (!L) L = vt[v].map((x) => x[0]).filter((j) => faces.get(F[j]).n.dot(faces.get(F[i]).n) > COS); // (abanico abierto: las caras parecidas)
    const fs = new Set(L.map((j) => F[j])); for (const r of fs) n.addScaledVector(faces.get(r).n, Math.sqrt(faces.get(r).area)); if (n.length() < 1e-9) n.copy(T[i].n); n.normalize();
    // En un tubo la normal se inclina hacia la cara vecina: radial de verdad, no a bandas
    if (S) { const s = S[secOf.get(i * 1e7 + v)], b = n.clone(); for (const o of new Set([s.in, s.out])) { const e = E2(v, o); if (!e.frac || e.cos < 0.3) continue; const mine = s.tris.includes(e.f[0][0]) ? 1 : 0; b.addScaledVector(faces.get(F[e.f[mine][0]]).n, e.d ? 0.39 * e.frac : e.cos >= COS ? 1 : 0); } n = b.normalize(); }
    secN.set(k, n); return n;
  };
  const oP = [], oN = [], tri = (p, n) => { if (p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length() < 1e-11) return; for (let k = 0; k < 3; k++) { oP.push(p[k].x, p[k].y, p[k].z); oN.push(n[k].x, n[k].y, n[k].z); } };
  for (const [r, L] of res) { const inF = new Map(); for (const i of faces.get(r).t) for (const v of T[i].v) inF.set(v, i); for (const q of L) tri([q[0], q[1], q[2]], [4, 5, 6].map((k) => nAt(inF.get(q[k]), q[k]))); }
  let bev = 0;
  for (const e of E.values()) {
    if (!good(e) || !e.hard) continue; const [i, si] = e.f[0], j = e.f[1][0], [a, b] = si > 0 ? [e.a, e.b] : [e.b, e.a]; // (la cara i recorre a→b)
    const p = [at(i, b), at(i, a), at(j, a), at(j, b)]; if (p[0].distanceTo(p[3]) < 1e-6 && p[1].distanceTo(p[2]) < 1e-6) continue; bev++;
    const n = [nAt(i, b), nAt(i, a), nAt(j, a), nAt(j, b)]; tri([p[0], p[1], p[2]], [n[0], n[1], n[2]]); tri([p[0], p[2], p[3]], [n[0], n[2], n[3]]);
  }
  // Esquinas: el hueco que dejan tres o más caras recortadas
  sectors.forEach((S, v) => { if (!S || S.length < 3) return; const p = S.map((s) => s.p), n = S.map((s) => nAt(s.tris[0], v)); for (let k = 1; k + 1 < S.length; k++) tri([p[0], p[k], p[k + 1]], [n[0], n[k], n[k + 1]]); });
  return { P: oP, N: oN, tris: oP.length / 9, before: nIn, bevels: bev, open: [...E.values()].filter((e) => !good(e)).length, edges: E.size };
}

/**
 * Sombra de contacto por vértice (0-1) de varias mallas a la vez: rayos cortos en la semiesfera de la normal contra todo el
 * arma. `piso` evita los negros: la del conversor bajaba a 0,25 en media malla y dejaba caras lisas a manchas.
 */
export function sombra(parts, { reach = 0.018, rays = 20, piso = 0.6 } = {}) {
  const all = []; for (const p of parts) for (let i = 0; i < p.P.length; i++) all.push(p.P[i]);
  const n = all.length / 9, cell = 0.006, grid = new Map(), K = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512), f = Math.floor;
  for (let t = 0; t < n; t++) { const o = t * 9, lo = [0, 1, 2].map((c) => f(Math.min(all[o + c], all[o + 3 + c], all[o + 6 + c]) / cell)), hi = [0, 1, 2].map((c) => f(Math.max(all[o + c], all[o + 3 + c], all[o + 6 + c]) / cell)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = K(x, y, z); let g = grid.get(k); if (!g) grid.set(k, (g = [])); g.push(t); } }
  const stamp = new Int32Array(n); let id = 0;
  const hit = (ox, oy, oz, dx, dy, dz) => {
    id++; let best = reach; const steps = Math.ceil(reach / (cell * 0.5));
    for (let s = 0; s <= steps; s++) {
      const d = (s * reach) / steps; if (d > best + cell) break; const g = grid.get(K(f((ox + dx * d) / cell), f((oy + dy * d) / cell), f((oz + dz * d) / cell))); if (!g) continue;
      for (const t of g) { if (stamp[t] === id) continue; stamp[t] = id; const o = t * 9, ax = all[o], ay = all[o + 1], az = all[o + 2], e1x = all[o + 3] - ax, e1y = all[o + 4] - ay, e1z = all[o + 5] - az, e2x = all[o + 6] - ax, e2y = all[o + 7] - ay, e2z = all[o + 8] - az;
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue; const iv = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * iv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * iv; if (v < 0 || u + v > 1) continue; const h = (e2x * qx + e2y * qy + e2z * qz) * iv; if (h > 2e-5 && h < best) best = h; }
    }
    return best / reach;
  };
  const memo = new Map();
  return parts.map((p) => { const C = new Float32Array(p.P.length); for (let i = 0; i < p.P.length; i += 3) {
    const nx = p.N[i], ny = p.N[i + 1], nz = p.N[i + 2], k = [p.P[i], p.P[i + 1], p.P[i + 2]].map((q) => Math.round(q * 2e4)).join() + [nx, ny, nz].map((q) => Math.round(q * 8)).join(); let a = memo.get(k);
    if (a === undefined) {
      const ux = Math.abs(nx) < 0.8 ? 1 : 0, uy = 1 - ux; let ax = ny * 0 - nz * uy, ay = nz * ux - nx * 0, az = nx * uy - ny * ux; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax; let s = 0;
      for (let q = 0; q < rays; q++) { const r2 = (q + 0.5) / rays, ph = q * 2.399963, sr = Math.sqrt(r2 * 0.92), c = Math.sqrt(1 - r2 * 0.92), x = Math.cos(ph) * sr, y = Math.sin(ph) * sr, dx = ax * x + bx * y + nx * c, dy = ay * x + by * y + ny * c, dz = az * x + bz * y + nz * c; s += hit(p.P[i] + nx * 2e-4, p.P[i + 1] + ny * 2e-4, p.P[i + 2] + nz * 2e-4, dx, dy, dz); }
      a = piso + (1 - piso) * Math.min(1, (s / rays) * 1.12); memo.set(k, a);
    }
    C[i] = C[i + 1] = C[i + 2] = a; } return C; });
}

/**
 * ¿Qué lado de una cara se ve desde fuera? Mapas de profundidad del arma entera desde los seis lados: > 0 si se ve la cara
 * de delante, < 0 si se ve la de atrás y 0 si no se ve. (Contar paredes con rayos se equivocaba en las piezas huecas.)
 */
export function airSide(tris) {
  const G = 0.002, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < tris.length; i++) { const c = i % 3; if (tris[i] < lo[c]) lo[c] = tris[i]; if (tris[i] > hi[c]) hi[c] = tris[i]; }
  const vistas = []; for (const ax of [0, 1, 2]) for (const s of [1, -1]) {
    const u = ax === 0 ? 1 : 0, v = ax === 2 ? 1 : 2, nx = Math.ceil((hi[u] - lo[u]) / G) + 2, ny = Math.ceil((hi[v] - lo[v]) / G) + 2, Z = new Float32Array(nx * ny).fill(-99);
    for (let i = 0; i < tris.length; i += 9) {
      const ux = (tris[i + u] - lo[u]) / G, vx = (tris[i + v] - lo[v]) / G, bx = (tris[i + 3 + u] - lo[u]) / G - ux, by = (tris[i + 3 + v] - lo[v]) / G - vx, cx = (tris[i + 6 + u] - lo[u]) / G - ux, cy = (tris[i + 6 + v] - lo[v]) / G - vx, d = bx * cy - by * cx; if (Math.abs(d) < 1e-9) continue;
      for (let a = Math.max(0, Math.ceil(ux + Math.min(0, bx, cx))); a <= Math.min(nx - 1, ux + Math.max(0, bx, cx)); a++) for (let b = Math.max(0, Math.ceil(vx + Math.min(0, by, cy))); b <= Math.min(ny - 1, vx + Math.max(0, by, cy)); b++) {
        const px = a - ux, py = b - vx, f = (px * cy - py * cx) / d, g = (bx * py - by * px) / d; if (f < 0 || g < 0 || f + g > 1) continue; const z = (tris[i + ax] + f * (tris[i + 3 + ax] - tris[i + ax]) + g * (tris[i + 6 + ax] - tris[i + ax])) * s; if (z > Z[a * ny + b]) Z[a * ny + b] = z;
      }
    }
    vistas.push({ ax, s, u, v, nx, ny, Z });
  }
  const C = ["x", "y", "z"];
  return (m, n) => { let r = 0; for (const { ax, s, u, v, nx, ny, Z } of vistas) { const k = n[C[ax]] * s; if (Math.abs(k) < 0.3) continue; const a = Math.round((m[C[u]] - lo[u]) / G), b = Math.round((m[C[v]] - lo[v]) / G); if (a < 0 || b < 0 || a >= nx || b >= ny) continue; if (Z[a * ny + b] < m[C[ax]] * s + 0.0012 + G * Math.sqrt(1 / (k * k) - 1) * 0.7) r += k; } return r; };
}
