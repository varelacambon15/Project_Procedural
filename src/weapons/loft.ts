// Geometría por secciones para las armas generadas (en vez de extruir el perfil y tener cantos de caja):
//  - loftPoly: recorre un polígono de perfil a lo largo de un eje y en cada estación pone una sección de rectángulo con
//    esquinas redondeadas (radio arriba y abajo por separado). Da correderas con el canto biselado o redondo,
//    armazones con la quilla redondeada y empuñaduras de sección casi elíptica que siguen su ángulo.
//  - sweep: barre una sección redondeada a lo largo de un camino 2D (guardamonte, gatillo, asas): piezas de varilla
//    con su hueco de verdad.
// Todo en low poly con sombreado plano, y desgaste en las esquinas pintado en el color de vértice.
import * as THREE from "three";

export type P2 = [number, number];

/** Corte vertical de un polígono en x: [abajo, arriba] (o null si no lo corta). */
export function cutPoly(poly: P2[], x: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length];
    if (x < Math.min(x1, x2) || x > Math.max(x1, x2)) continue;
    const vals = x1 === x2 ? [y1, y2] : [y1 + ((x - x1) / (x2 - x1)) * (y2 - y1)];
    for (const v of vals) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  }
  return lo <= hi ? [lo, hi] : null;
}

export interface LoftOpts {
  /** Medio ancho (z) en cada x local. */
  half: (x: number) => number;
  /** Radio de las esquinas de arriba y de abajo como fracción del medio ancho (0 = canto vivo, 1 = media caña). */
  rTop: number; rBot: number;
  /** Puntos por esquina (1 = chaflán; 3-4 = redondeado). */
  segs?: number;
  /** Estaciones a lo largo del eje (además de los vértices del polígono). */
  n?: number;
  /** Marco local: origen y ángulo del eje X local (para empuñaduras y cargadores inclinados). */
  origin?: P2; angle?: number;
  /** Desgaste en esquinas (aclarado del color de vértice). */
  wear?: number;
  /** Solo un tramo del eje (en u local, de 0 a 1 sobre el largo de la pieza): anillos, bandas, abrazaderas. */
  range?: [number, number];
  /** Engorde de la sección (m): para piezas que abrazan a otra (cintas, abrazaderas). */
  grow?: number;
  /** Estaciones extra (en x local), p. ej. a ambos lados de cada ranura de unas estrías. */
  extraX?: number[];
  /** Rebaje en el costado derecho (+z): entre x0 y x1, por encima de y, la pieza se hunde `depth` (ventana de expulsión). */
  notch?: { x0: number; x1: number; y: number; depth: number };
  /** Ventana pasante (en coordenadas locales): en ese tramo la pieza se parte en una parte de arriba y otra de abajo. */
  hole?: { x0: number; x1: number; y0: number; y1: number };
  /** Sección de superelipse con este exponente (2 = elipse, 3-4 = cuadrada de costados abombados) en vez de rectángulo de esquinas redondeadas. */
  oval?: number;
  /** Radio (m) con que se redondean los dos extremos de la pieza (inicio y fin del eje): sin tapas planas de canto vivo. */
  soft?: number | [number, number];
}

/**
 * Redondea las esquinas de un contorno: cada vértice con giro de más de 10° se cambia por un arco de `n` tramos que
 * empieza a `r` metros de él (o al 45 % del lado, si no cabe). Las siluetas dejan de ser de línea recta y pico.
 */
export function fillet(poly: P2[], r: number | ((p: P2) => number), n = 3): P2[] {
  // (un vértice repetido se saltaba con su esquina entera: a las culatas de madera les faltaba la punta de abajo)
  poly = poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-6; });
  const out: P2[] = [], N = poly.length;
  for (let i = 0; i < N; i++) {
    const p = poly[i], a = poly[(i + N - 1) % N], b = poly[(i + 1) % N], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (la < 1e-6 || lb < 1e-6) continue;
    const ua: P2 = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub: P2 = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    if (ua[0] * ub[0] + ua[1] * ub[1] < -0.985) { out.push(p); continue; }
    const c = Math.min(typeof r === "number" ? r : r(p), la * 0.45, lb * 0.45), A: P2 = [p[0] + ua[0] * c, p[1] + ua[1] * c], B: P2 = [p[0] + ub[0] * c, p[1] + ub[1] * c];
    // (control del arco: entre el vértice y la cuerda, para que se parezca a un arco de círculo)
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  }
  return out;
}

/** Normales suavizadas: las caras que se juntan con menos de `angle` radianes comparten normal; las demás guardan su arista. */
export function crease(g: THREE.BufferGeometry, angle = 0.62): THREE.BufferGeometry {
  const pos = g.attributes.position.array as ArrayLike<number>, n = g.attributes.position.count, fn = new Float32Array(n), nor = new Float32Array(n * 3), cos = Math.cos(angle), at = new Map<number, number[]>();
  const F = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const i = t * 3, ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z), k = l || 1;
    for (let v = 0; v < 3; v++) {
      F[i + v * 3] = x / k; F[i + v * 3 + 1] = y / k; F[i + v * 3 + 2] = z / k; fn[t + v] = l;
      const key = (Math.round(pos[i + v * 3] * 4e4) + 65536) * 4294967296 + (Math.round(pos[i + v * 3 + 1] * 4e4) + 32768) * 65536 + (Math.round(pos[i + v * 3 + 2] * 4e4) + 32768), q = at.get(key);
      if (q) q.push(t + v); else at.set(key, [t + v]);
    }
  }
  for (const L of at.values()) for (const v of L) {
    let x = 0, y = 0, z = 0; const a = F[v * 3], b = F[v * 3 + 1], c = F[v * 3 + 2];
    for (const u of L) if (F[u * 3] * a + F[u * 3 + 1] * b + F[u * 3 + 2] * c > cos) { x += F[u * 3] * fn[u]; y += F[u * 3 + 1] * fn[u]; z += F[u * 3 + 2] * fn[u]; }
    const l = Math.hypot(x, y, z); if (l > 0) { nor[v * 3] = x / l; nor[v * 3 + 1] = y / l; nor[v * 3 + 2] = z / l; } else nor[v * 3 + 1] = 1;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}

/** Sección (y, z) de un rectángulo de esquinas redondeadas; siempre el mismo número de puntos. */
function section(y0: number, y1: number, half: number, rT: number, rB: number, segs: number, ySplit?: number, oval?: number): P2[] {
  if (oval && ySplit === undefined) {
    // (superelipse, en el mismo orden: +z, arriba, -z, abajo)
    const n = segs * 5, m = (y0 + y1) / 2, a = (y1 - y0) / 2, k = 2 / oval, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), k);
    return Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2; return [m + a * pw(Math.sin(t)), half * pw(Math.cos(t))] as P2; });
  }
  const h = Math.max(1e-5, y1 - y0);
  const t = Math.min(rT * half, h * (rB <= 0.03 ? 0.97 : 0.5), half), b = Math.min(rB * half, h * (rT <= 0.03 ? 0.97 : 0.5), half); // (media caña entera si el otro lado va plano)
  const out: P2[] = [];
  const arc = (cy: number, cz: number, r: number, a0: number, a1: number) => { for (let i = 0; i <= segs; i++) { const a = a0 + ((a1 - a0) * i) / segs; out.push([cy + Math.sin(a) * r, cz + Math.cos(a) * r]); } };
  // Esquinas en orden: abajo-derecha (+z), arriba-derecha, arriba-izquierda, abajo-izquierda
  arc(y0 + b, half - b, b, -Math.PI / 2, 0);
  // Punto extra en el costado derecho (para rebajes como la ventana de expulsión): mismo número de puntos siempre
  if (ySplit !== undefined) out.push([Math.min(Math.max(ySplit, y0 + b), y1 - t), half]);
  arc(y1 - t, half - t, t, 0, Math.PI / 2);
  arc(y1 - t, -half + t, t, Math.PI / 2, Math.PI);
  arc(y0 + b, -half + b, b, Math.PI, Math.PI * 1.5);
  return out;
}

/** Construye la malla final: triángulos orientados hacia fuera (respecto al eje de cada estación) y desgaste. */
function finish(pos: number[], centers: number[] | null, wear: number) {
  // Orientación: cada triángulo debe mirar en sentido contrario a su centro de referencia
  if (centers) for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t], ay = pos[t + 1], az = pos[t + 2], bx = pos[t + 3], by = pos[t + 4], bz = pos[t + 5], cx = pos[t + 6], cy = pos[t + 7], cz = pos[t + 8];
    const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const k = t / 3, rx = (ax + bx + cx) / 3 - centers[k], ry = (ay + by + cy) / 3 - centers[k + 1], rz = (az + bz + cz) / 3 - centers[k + 2];
    if (nx * rx + ny * ry + nz * rz < 0) for (let i = 0; i < 3; i++) { const s = pos[t + 3 + i]; pos[t + 3 + i] = pos[t + 6 + i]; pos[t + 6 + i] = s; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  crease(g);
  const nor = g.attributes.normal, col = new Float32Array(nor.count * 3).fill(1);
  for (let i = 0; i < nor.count; i++) { const y = Math.abs(nor.getY(i)), z = Math.abs(nor.getZ(i)); if (y > 0.25 && z > 0.25) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = wear; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * Pieza por secciones a partir de su polígono de perfil. Si hay tramos sin pieza (huecos), cada tramo es un sólido.
 */
export function loftPoly(poly: P2[], o: LoftOpts): THREE.BufferGeometry {
  const ang = o.angle ?? 0, [ox, oy] = o.origin ?? [0, 0];
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // Polígono en coordenadas locales (u a lo largo del eje, v a lo ancho)
  const local: P2[] = poly.map(([x, y]) => { const dx = x - ox, dy = y - oy; return [dx * ca + dy * sa, -dx * sa + dy * ca]; });
  const us = local.map((p) => p[0]), u0 = Math.min(...us), u1 = Math.max(...us);
  const n = o.n ?? 24, segs = o.segs ?? 2, E = (u1 - u0) * 1e-3;
  const xs = new Set<number>();
  for (let i = 0; i <= n; i++) xs.add(u0 + E + ((u1 - u0 - 2 * E) * i) / n);
  // (dos estaciones pegadas solo donde hay un canto a plomo; en los demás vértices basta una)
  local.forEach((p, i) => { const plumb = [local[(i + 1) % local.length], local[(i + local.length - 1) % local.length]].some((q) => Math.abs(q[0] - p[0]) < E * 2); for (const d of plumb ? [-E, E] : [0]) if (p[0] + d > u0 && p[0] + d < u1) xs.add(p[0] + d); });
  const [s0, s1] = typeof o.soft === "number" ? [o.soft, o.soft] : o.soft ?? [0, 0];
  for (const k of [0.04, 0.17, 0.38, 0.66, 1]) { if (s0) xs.add(u0 + E + s0 * k); if (s1) xs.add(u1 - E - s1 * k); }
  /** Cuánto se mete la superficie cerca de un extremo redondeado. */
  const tuck = (u: number) => { const f = (d: number, r: number) => (r && d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d))) : 0); return Math.max(f(u - u0, s0), f(u1 - u, s1)); };
  for (const u of o.extraX ?? []) if (u > u0 && u < u1) xs.add(u);
  const R = o.range ? [u0 + (u1 - u0) * o.range[0], u0 + (u1 - u0) * o.range[1]] : null;
  if (R) for (const d of [E, -E]) { xs.add(R[0] + d); xs.add(R[1] + d); }
  const gr = o.grow ?? 0;
  const st = [...xs].filter((u) => !R || (u >= R[0] && u <= R[1])).sort((a, b) => a - b).map((u) => { const c = cutPoly(local, u); const q = Math.min(tuck(u), c ? (c[1] - c[0]) * 0.45 : 0); return { u, c: c ? ([c[0] - gr + q, c[1] + gr - q] as [number, number]) : null }; });
  const pos: number[] = [];
  const W = (u: number, v: number, z: number): [number, number, number] => [ox + u * ca - v * sa, oy + u * sa + v * ca, z];
  // (la sección va siempre abajo → +z → arriba → -z, así que el sentido de las caras se sabe de antemano; adivinarlo por el
  //  centro fallaba con pendientes fuertes: las ondas de los dedos salían del revés y parecían agujeros)
  const tri = (a: number[], b: number[], c: number[]) => { pos.push(...a, ...b, ...c); };
  type St = { u: number; s: P2[]; mid: number };
  let run: St[] = [];
  const flush = () => {
    if (run.length >= 2) {
      const m = run[0].s.length;
      for (let i = 0; i + 1 < run.length; i++) {
        const A = run[i], B = run[i + 1];
        for (let k = 0; k < m; k++) {
          const k2 = (k + 1) % m;
          const a = W(A.u, A.s[k][0], A.s[k][1]), b = W(B.u, B.s[k][0], B.s[k][1]), c = W(B.u, B.s[k2][0], B.s[k2][1]), d = W(A.u, A.s[k2][0], A.s[k2][1]);
          tri(a, b, c); tri(a, c, d);
        }
      }
      // Tapas: abanico desde el centro de la sección, mirando hacia fuera del sólido
      for (const [S, out] of [[run[0], -1], [run[run.length - 1], 1]] as const) {
        const c = W(S.u, S.mid, 0);
        for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; const p = W(S.u, S.s[k][0], S.s[k][1]), q = W(S.u, S.s[k2][0], S.s[k2][1]); if (out < 0) tri(c, p, q); else tri(c, q, p); }
      }
    }
    run = [];
  };
  // Con ventana: tres tiras (fuera de la ventana, por encima y por debajo de ella), cada una con sus tramos
  const H = o.hole;
  const NT = o.notch;
  if (NT) for (const x of [NT.x0, NT.x1]) for (const d of [-E, E]) { const u = x + d; if (u > u0 && u < u1) st.push({ u, c: cutPoly(local, u) }); }
  const sec = (y0: number, y1: number, hw: number, rT: number, rB: number, u: number) => {
    const s2 = section(y0, y1, hw, rT, rB, segs, NT ? NT.y : undefined, o.oval);
    if (NT && u > NT.x0 && u < NT.x1) for (const p of s2) if (p[1] > 0 && p[0] >= NT.y - 1e-6) p[1] = Math.min(p[1], hw - NT.depth);
    return s2;
  };
  if (H) for (const x of [H.x0, H.x1]) { st.push({ u: x - E, c: cutPoly(local, x - E) }, { u: x + E, c: cutPoly(local, x + E) }); }
  st.sort((a, b) => a.u - b.u);
  const runs: { main: St[]; up: St[]; lo: St[] } = { main: [], up: [], lo: [] };
  // (las tiras de encima y debajo de la ventana entran un pelo en los tramos macizos: a tope se veía la luz por la junta)
  const close = (k: keyof typeof runs) => { run = runs[k]; if (k !== "main" && run.length >= 2) { run[0].u -= E * 4; run[run.length - 1].u += E * 4; } flush(); runs[k] = []; };
  for (const { u, c } of st) {
    const inHole = !!H && u > H.x0 && u < H.x1;
    if (!c) { close("main"); close("up"); close("lo"); continue; }
    const [wx] = W(u, (c[0] + c[1]) / 2, 0), hw = Math.max(0.0004, o.half(wx) + gr - tuck(u));
    if (!inHole) { close("up"); close("lo"); runs.main.push({ u, s: sec(c[0], c[1], hw, o.rTop, o.rBot, u), mid: (c[0] + c[1]) / 2 }); continue; }
    close("main");
    if (c[1] > H!.y1 + 1e-4) runs.up.push({ u, s: sec(Math.max(c[0], H!.y1), c[1], hw, o.rTop, 0.15, u), mid: (Math.max(c[0], H!.y1) + c[1]) / 2 }); else close("up");
    if (c[0] < H!.y0 - 1e-4) runs.lo.push({ u, s: sec(c[0], Math.min(c[1], H!.y0), hw, 0.15, o.rBot, u), mid: (c[0] + Math.min(c[1], H!.y0)) / 2 }); else close("lo");
  }
  close("main"); close("up"); close("lo");
  return finish(pos, null, o.oval || segs > 2 ? 1 + ((o.wear ?? 1.2) - 1) * 0.3 : o.wear ?? 1.2); // (los redondeos se leen por la luz, no por el canto pintado)
}

/**
 * Varilla barrida a lo largo de un camino 2D (en XY), con sección redondeada de grueso `t` (en el plano) y ancho
 * `w` (en z). Con `closed`, el camino se cierra.
 */
export function sweep(path: P2[], t: number, w: number, opts: { closed?: boolean; segs?: number; r?: number; wear?: number } = {}): THREE.BufferGeometry {
  const segs = opts.segs ?? 1, r = opts.r ?? 0.5;
  const sec = section(-t / 2, t / 2, w / 2, r, r, segs);
  const N = path.length, pos: number[] = [], ctr: number[] = [];
  const frames = path.map((p, i) => {
    const a = path[opts.closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = path[opts.closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
    const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    return { p, n: [-ty / l, tx / l] as P2 };
  });
  const V = (f: { p: P2; n: P2 }, s: P2): number[] => [f.p[0] + f.n[0] * s[0], f.p[1] + f.n[1] * s[0], s[1]];
  const m = sec.length, last = opts.closed ? N : N - 1;
  for (let i = 0; i < last; i++) {
    const A = frames[i], B = frames[(i + 1) % N];
    const cen = [(A.p[0] + B.p[0]) / 2, (A.p[1] + B.p[1]) / 2, 0];
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m;
      const a = V(A, sec[k]), b = V(B, sec[k]), c = V(B, sec[k2]), d = V(A, sec[k2]);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let q = 0; q < 6; q++) ctr.push(...cen);
    }
  }
  if (!opts.closed) for (const [F, G] of [[frames[0], frames[1]], [frames[N - 1], frames[N - 2]]]) {
    const c = [F.p[0], F.p[1], 0], back = [G.p[0], G.p[1], 0];
    for (let k = 0; k < m; k++) { const k2 = (k + 1) % m; pos.push(...c, ...V(F, sec[k]), ...V(F, sec[k2])); for (let q = 0; q < 3; q++) ctr.push(...back); }
  }
  return finish(pos, ctr, opts.wear ?? 1.15);
}

/** Camino de un arco (centro, radio, ángulos) para guardamontes y gatillos. */
export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number, n = 8): P2[] {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
}
/** Camino de un rectángulo con esquinas redondeadas, abierto por arriba (guardamonte): de arriba-atrás a arriba-delante. */
export function guardPath(x0: number, x1: number, yTop: number, yBot: number, rBack: number, rFront: number): P2[] {
  const out: P2[] = [[x0, yTop]];
  out.push(...arcPath(x0 + rBack, yBot + rBack, rBack, Math.PI, Math.PI * 1.5, 4));
  out.push(...arcPath(x1 - rFront, yBot + rFront, rFront, Math.PI * 1.5, Math.PI * 2, 4));
  out.push([x1, yTop]);
  return out;
}
