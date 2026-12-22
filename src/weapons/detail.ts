// Piezas de detalle para las armas generadas por código: en vez de cajas y cilindros lisos (que se leían como de
// juguete al lado de los modelos despiezados), chapas y bloques con el canto biselado, huecos de verdad, torneados con
// escalones y ánima, raíles dentados y tornillería con su hueco. Reglas comunes a todas:
//  - geometría sin índice, con normales, color de vértice y UV a 0,5 (el sombreador de acabado lee la UV para gastar los
//    bordes de cada cara: 0,5 = sin borde; aquí el canto gastado va en el color de vértice de los biseles);
//  - bisel claro: es la línea de luz que hace que una arista se lea como metal mecanizado y no como plastilina.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crease, fillet, type P2 } from "./loft";

/** Aclarado del color de vértice en los biseles. */
const WEAR = 1.45;
const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Material de marca (solo cuenta el nombre: `applyFinish` lo cambia por el del acabado). */
export const tag = (name: string) => { let m = mats.get(name); if (!m) mats.set(name, (m = new THREE.MeshStandardMaterial({ name }))); return m; };

/** Remata una geometría sin índice: UV neutra y color de vértice según `shade(normal)`. */
function dress(g: THREE.BufferGeometry, shade: (nx: number, ny: number, nz: number) => number) {
  const n = g.attributes.normal, col = new Float32Array(n.count * 3), uv = new Float32Array(n.count * 2).fill(0.5);
  for (let i = 0; i < n.count; i++) { const k = shade(n.getX(i), n.getY(i), n.getZ(i)); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.clearGroups();
  return g;
}

/** Contorno en sentido antihorario y sin puntos repetidos (el bisel de ExtrudeGeometry falla con vértices dobles). */
function clean(poly: P2[], ccw: boolean): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (const [x, y] of poly) { const l = out[out.length - 1]; if (!l || Math.hypot(l.x - x, l.y - y) > 2e-5) out.push(new THREE.Vector2(x, y)); }
  if (out.length > 1 && out[0].distanceTo(out[out.length - 1]) < 2e-5) out.pop();
  return THREE.ShapeUtils.isClockWise(out) === ccw ? out.reverse() : out;
}

/** Bloque con el perfil `poly` (plano XY) entre z0 y z1, con todos sus cantos biselados `c` y con huecos pasantes. */
export function prism(poly: P2[], z0: number, z1: number, name: string, c = 0.0012, holes: P2[][] = []): THREE.Mesh {
  const t = Math.abs(z1 - z0), b = Math.min(c, t * 0.45), round = b >= 0.0021; // (bisel ancho = canto redondo de verdad)
  const s = new THREE.Shape(clean(poly, true)); s.holes = holes.map((h) => new THREE.Path(clean(h, false)));
  const g = new THREE.ExtrudeGeometry(s, { depth: t - b * 2, bevelEnabled: b > 1e-5, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: round ? 3 : 1, curveSegments: 1, steps: 1 });
  g.translate(0, 0, Math.min(z0, z1) + b);
  if (round || poly.length > 14) crease(g);
  const k = round ? 1.12 : WEAR;
  return new THREE.Mesh(dress(g, (_x, _y, z) => (Math.abs(z) > 0.25 && Math.abs(z) < 0.95 ? k : 1)), tag(name));
}
export const rectP = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** Rectángulo con las esquinas achaflanadas (contorno de tapas, ventanas y ranuras). */
export const cutRect = (x0: number, y0: number, x1: number, y1: number, k = 0.003): P2[] => { const c = Math.min(k, (x1 - x0) * 0.49, (y1 - y0) * 0.49); return [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]]; };
/** Círculo (contorno o hueco). */
export const ringP = (x: number, y: number, r: number, n = 8): P2[] => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
/** Bloque rectangular biselado, centrado en (x, y, z). */
export const block = (w: number, h: number, d: number, x: number, y: number, z: number, name: string, c = 0.001) => prism(rectP(x - w / 2, y - h / 2, x + w / 2, y + h / 2), z - d / 2, z + d / 2, name, c);
/** Quita de una chapa pegada al arma las caras que miran hacia dentro: no se ven nunca y son casi la mitad. */
export function hideBack(o: THREE.Object3D, s: 1 | -1) {
  o.traverse((q) => {
    const g = (q as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (!g || g.index) return;
    const n = g.attributes.normal, keep: number[] = [];
    for (let i = 0; i < n.count; i += 3) if (n.getZ(i) * s > -0.25) keep.push(i, i + 1, i + 2);
    if (keep.length === n.count) return;
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], w = a.itemSize, out = new Float32Array(keep.length * w); keep.forEach((v, i) => { for (let c = 0; c < w; c++) out[i * w + c] = a.array[v * w + c]; }); g.setAttribute(k, new THREE.BufferAttribute(out, w)); }
  });
}
/** La misma chapa en los dos costados: de `z` hacia fuera con el grueso `t`. */
export function sides(g: THREE.Object3D, z: number, t: number, make: (z0: number, z1: number, side: 1 | -1) => THREE.Object3D | null) {
  for (const s of [1, -1] as const) { const m = make(s > 0 ? z : -z - t, s > 0 ? z + t : -z, s); if (m) { hideBack(m, s); g.add(m); } }
}

export type Axis = "x" | "y" | "z";
/**
 * Pieza torneada: perfil [avance, radio] a lo largo del eje. Las caras del perfil quedan con arista viva y el contorno,
 * suave. `flute` = estrías de verdad: [cuántas, hondura 0-1, desde, hasta] (avance); solo hunde ese tramo.
 */
export function turned(profile: P2[], at: [number, number, number], name: string, seg = 16, axis: Axis = "x", flute?: [number, number, number, number]): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  /** Punto a `u` del eje, radio `r` y ángulo `a`; su normal mira hacia el ángulo `an`. */
  const put = (u: number, r: number, a: number, an: number, nu: number, nr: number, k: number) => {
    const c = Math.cos(a), s = Math.sin(a), nc = nr * Math.cos(an), ns = nr * Math.sin(an);
    if (axis === "x") { pos.push(at[0] + u, at[1] + r * c, at[2] + r * s); nor.push(nu, nc, ns); }
    else if (axis === "y") { pos.push(at[0] + r * s, at[1] + u, at[2] + r * c); nor.push(ns, nu, nc); }
    else { pos.push(at[0] + r * c, at[1] + r * s, at[2] + u); nor.push(nc, ns, nu); }
    col.push(k, k, k);
  };
  const depth = (a: number, u: number) => { if (!flute || u < flute[2] - 1e-6 || u > flute[3] + 1e-6) return 1; const q = Math.cos(a * flute[0]); return q > 0.15 ? 1 - flute[1] : 1; };
  const n = flute ? Math.max(seg, flute[0] * 4) : seg;
  for (let i = 0; i + 1 < profile.length; i++) {
    const [u0, r0] = profile[i], [u1, r1] = profile[i + 1], du = u1 - u0, dr = r1 - r0, l = Math.hypot(du, dr);
    if (l < 1e-6) continue;
    const nu = -dr / l, nr = du / l, k = Math.abs(nu) > 0.3 && Math.abs(nu) < 0.95 ? WEAR : 1;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2, b = ((j + 1) / n) * Math.PI * 2, m = (a + b) / 2, na = flute ? m : a, nb = flute ? m : b;
      const A = r0 * depth(a, u0), B = r1 * depth(a, u1), C = r1 * depth(b, u1), D = r0 * depth(b, u0);
      const v = (u: number, r: number, ang: number, an: number) => put(u, r, ang, an, nu, nr, k);
      if (r0 > 1e-6) { v(u0, A, a, na); v(u0, D, b, nb); v(u1, C, b, nb); }
      if (r1 > 1e-6) { v(u0, A, a, na); v(u1, C, b, nb); v(u1, B, a, na); }
    }
  }
  // (orientación: el producto de las caras debe ir con su normal; en un eje va al revés que en los otros)
  for (let t = 0; t < pos.length; t += 9) {
    const x1 = pos[t + 3] - pos[t], y1 = pos[t + 4] - pos[t + 1], z1 = pos[t + 5] - pos[t + 2], x2 = pos[t + 6] - pos[t], y2 = pos[t + 7] - pos[t + 1], z2 = pos[t + 8] - pos[t + 2];
    if ((y1 * z2 - z1 * y2) * nor[t] + (z1 * x2 - x1 * z2) * nor[t + 1] + (x1 * y2 - y1 * x2) * nor[t + 2] < 0)
      for (const arr of [pos, nor, col]) for (let q = 0; q < 3; q++) { const s = arr[t + 3 + q]; arr[t + 3 + q] = arr[t + 6 + q]; arr[t + 6 + q] = s; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2).fill(0.5), 2));
  return new THREE.Mesh(g, tag(name));
}
/** Barra torneada maciza con los dos cantos biselados. */
export const rod = (r: number, len: number, at: [number, number, number], name: string, seg = 12, axis: Axis = "x", c = Math.min(r * 0.25, 0.0012)) =>
  turned([[0, 0], [0, r - c], [c, r], [len - c, r], [len, r - c], [len, 0]], at, name, seg, axis);
/** Tubo con el ánima a la vista en la punta: `steps` son escalones [avance, radio] antes de la boca. */
export const barrelOf = (x0: number, x1: number, y: number, z: number, r: number, bore: number, name: string, seg: number, steps: P2[] = [], flute?: [number, number, number, number]) =>
  turned([[x0, 0], ...(steps.length ? steps : ([[x0, r]] as P2[])), [x1 - 0.0018, r], [x1, r - 0.0018], [x1, bore + 0.0008], [x1 - 0.001, bore], [x1 - 0.03, bore], [x1 - 0.03, 0]], [0, y, z], name, seg, "x", flute);

/** Tornillo o pasador en un costado: cabeza biselada con su hueco (la llave entra ahí). `s` = lado (±1). */
export const screw = (g: THREE.Object3D, x: number, y: number, z: number, s: number, r = 0.0026, name = "procmetal", h = 0.0011) => {
  const p: P2[] = [[0, r], [h, r * 0.8], [h, r * 0.45], [h * 0.2, r * 0.4], [h * 0.2, 0]];
  g.add(turned(p.map(([u, q]) => [u * s, q] as P2), [x, y, z], name, 7, "z"));
};
export const screws2 = (g: THREE.Object3D, x: number, y: number, z: number, r?: number, name?: string) => { screw(g, x, y, z, 1, r, name); screw(g, x, y, -z, -1, r, name); };

/** Raíl dentado de `len` m de largo, con la base en y = 0 y centrado en z: dientes de verdad con el canto biselado. */
export function railStrip(len: number, h: number, w: number, name: string, pitch = 0.01): THREE.Mesh {
  const p: P2[] = [[0, 0], [len, 0]], n = Math.max(1, Math.floor(len / pitch)), step = len / n, lo = h * 0.45, gap = step * 0.24;
  for (let i = n - 1; i >= 0; i--) { const a = i * step + gap, b = (i + 1) * step - gap; p.push([b + 0.0006, lo], [b, h], [a, h], [a - 0.0006, lo]); }
  p.splice(2, 0, [len, lo]); p.push([0, lo]);
  return prism(p, -w / 2, w / 2, name, 0.0012);
}
/** Franja que sigue el perfil de una pieza (con `inset` m de margen arriba y abajo) entre dos x: para chapas laterales. */
export function band(cut: (x: number) => [number, number] | null, x0: number, x1: number, n: number, insetLo: number, insetHi = insetLo): P2[] {
  const lo: P2[] = [], hi: P2[] = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, c = cut(x); if (!c || c[1] - c[0] < insetLo + insetHi + 0.002) continue; lo.push([x, c[0] + insetLo]); hi.push([x, c[1] - insetHi]); }
  return lo.length < 2 ? [] : [...lo, ...hi.reverse()];
}

/**
 * Funde las mallas de una pieza que comparten material en una sola: el detalle son decenas de chapas y tornillos y, sin
 * esto, cada arma del suelo o del inventario costaría más de cien llamadas de dibujo (en la mano ya se fundían).
 */
export function fuse(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; shadow: boolean }>();
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const src = m.geometry, g = src.index ? src.toNonIndexed() : src.clone(), n = g.attributes.position.count, mt = m.material as THREE.Material;
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {}; g.clearGroups();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2).fill(0.5), 2));
    if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    const e = by.get(mt.name) ?? by.set(mt.name, { mat: mt, geos: [], shadow: false }).get(mt.name)!; e.geos.push(g); e.shadow ||= m.castShadow;
  });
  root.clear();
  for (const { mat, geos, shadow } of by.values()) {
    const g = mergeGeometries(geos, false); // (null si algún atributo viene en otro formato: entonces, sueltas; nunca se pierde una malla)
    for (const q of g ? [g] : geos) { const m = new THREE.Mesh(q, mat); m.castShadow = shadow; root.add(m); }
  }
}

/**
 * Pared exterior real de una pieza: `at(x, v, s)` da la z (o la y, con `axis` "y") de su cara más externa del lado `s` en
 * ese punto, o null si ahí no hay nada. Las marcas se apoyan en ella en vez de en la caja envolvente (que incluye
 * guardamontes, miras y resaltes: las marcas quedaban flotando). Recorre los triángulos una vez; cada consulta es barata.
 */
export function wallOf(root: THREE.Object3D, axis: "z" | "y" = "z"): (x: number, v: number, s: 1 | -1) => number | null {
  root.updateMatrixWorld(true);
  const T: number[] = [], p = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
    const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count;
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); if (axis === "z") T.push(p.x, p.y, p.z); else T.push(p.x, p.z, p.y); }
  });
  return (x, v, s) => {
    let best: number | null = null;
    for (let t = 0; t < T.length; t += 9) {
      const x0 = T[t], x1 = T[t + 3], x2 = T[t + 6]; if ((x0 < x && x1 < x && x2 < x) || (x0 > x && x1 > x && x2 > x)) continue;
      const v0 = T[t + 1], v1 = T[t + 4], v2 = T[t + 7]; if ((v0 < v && v1 < v && v2 < v) || (v0 > v && v1 > v && v2 > v)) continue;
      const D = (v1 - v2) * (x0 - x2) + (x2 - x1) * (v0 - v2); if (Math.abs(D) < 1e-14) continue;
      const a = ((v1 - v2) * (x - x2) + (x2 - x1) * (v - v2)) / D, b = ((v2 - v0) * (x - x2) + (x0 - x2) * (v - v2)) / D, c = 1 - a - b;
      if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue;
      const d = a * T[t + 2] + b * T[t + 5] + c * T[t + 8]; if (best === null || d * s > best * s) best = d;
    }
    return best;
  };
}
/** Cota de la pared si el tramo [x0, x1] a la altura `v` es liso (menos de `tol` de diferencia); si no, null. */
export function flatWall(at: ReturnType<typeof wallOf>, x0: number, x1: number, v: number, s: 1 | -1, tol = 0.0008): number | null {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i <= 4; i++) { const d = at(x0 + ((x1 - x0) * i) / 4, v, s); if (d === null) return null; lo = Math.min(lo, d); hi = Math.max(hi, d); if (hi - lo > tol) return null; }
  return s > 0 ? hi : lo;
}

/**
 * Caja con las esquinas y los cantos redondeados según su tamaño, centrada en su propio origen y colocada con `position`
 * (se puede girar y mover después). `soft` = cuánto se redondea el contorno, sobre el lado menor.
 */
export function softBox(w: number, h: number, d: number, x: number, y: number, z: number, name: string, soft = 0.28): THREE.Mesh {
  const m0 = Math.min(w, h), r = Math.min(m0 * soft, 0.008);
  const m = prism(r > 0.0012 ? fillet(rectP(-w / 2, -h / 2, w / 2, h / 2), r, 2) : rectP(-w / 2, -h / 2, w / 2, h / 2), -d / 2, d / 2, name, Math.min(0.0032, d * 0.22, m0 * 0.24));
  m.position.set(x, y, z); return m;
}
/** Contorno de una curva por puntos (los agujeros y panzas de las culatas). */
export const curveP = (sh: THREE.Path, n = 8): P2[] => sh.getPoints(n).map((q) => [q.x, q.y] as P2);

/**
 * El mayor bisel (hasta `c`) que aguanta un contorno con sus huecos sin cruzarse consigo mismo: ni un lado se queda en
 * nada por el camino, ni dos paredes enfrentadas se tocan. (Con más, `ExtrudeGeometry` se comía la culata junto al hueco.)
 */
export function safeBevel(poly: P2[], holes: P2[][], c: number): number {
  const rings = [clean(poly, true), ...holes.map((h) => clean(h, false))], edges = rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]] as const));
  let b = c;
  for (const r of rings) {
    const n = r.length, turn = r.map((q, i) => { const p = r[(i + n - 1) % n], s = r[(i + 1) % n], ux = q.x - p.x, uy = q.y - p.y, vx = s.x - q.x, vy = s.y - q.y; return Math.tan(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) / 2); });
    for (let i = 0; i < n; i++) {
      const p = r[i], q = r[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy), k = turn[i] + turn[(i + 1) % n];
      if (k > 1e-6) b = Math.min(b, (0.9 * l) / k);
      // Desde la mitad del lado, hacia dentro del material: distancia a la pared de enfrente
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, nx = -dy / l, ny = dx / l;
      for (const [e, f] of edges) {
        const ex = f.x - e.x, ey = f.y - e.y, det = ex * ny - ey * nx; if (Math.abs(det) < 1e-12) continue;
        const t = (ex * (e.y - my) - ey * (e.x - mx)) / -det * -1, u = (nx * (e.y - my) - ny * (e.x - mx)) / -det * -1;
        if (t > 1e-6 && u >= 0 && u <= 1) b = Math.min(b, t * 0.42);
      }
    }
  }
  return Math.max(0.0004, b);
}

/**
 * Cargador de tambor de radio `R` y grueso `T`, centrado en el origen y con el eje en X (paralelo al cañón, como los
 * cartuchos): llanta torneada con acanaladuras, radios en relieve, buje, tornillos y llave de cuerda. `chambers` > 0 =
 * cilindro giratorio de escopeta, con sus recámaras a la vista en lugar de los radios.
 */
export function drumMag(R: number, T: number, chambers = 0, name = "magazine", seg = 26): THREE.Group {
  const o = new THREE.Group(), g = new THREE.Group(), hw = T / 2;
  const rim: P2[] = [[0, 0], [0, R * 0.8], [0.002, R * 0.83], [0.002, R * 0.93], [0.0045, R * 0.99], [T * 0.2, R * 0.99]];
  const band: P2[] = []; for (const u of [0.24, 0.42, 0.6]) band.push([T * u, R], [T * (u + 0.012), R * 0.955], [T * (u + 0.12), R * 0.955], [T * (u + 0.132), R]);
  g.add(turned([...rim, ...band, ...rim.slice().reverse().map(([u, r]) => [T - u, r] as P2)], [0, 0, -hw], name, seg, "z"));
  const cap = (p: P2[], s: number): P2[] => p.map(([u, r]) => [u * s, r]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      if (chambers) g.add(turned(cap([[0, R * 0.17], [0.0014, R * 0.155], [0.0014, R * 0.12], [0.0002, R * 0.115], [0.0006, 0]], s), [Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, s * (hw - 0.0004)], "procsteel", 10, "z"));
      else { const h = new THREE.Group(), m = prism([[R * 0.3, -0.003], [R * 0.74, -0.0045], [R * 0.76, 0], [R * 0.74, 0.0045], [R * 0.3, 0.003]], s * (hw - 0.0004), s * (hw + 0.0014), name, 0.0007); hideBack(m, s as 1 | -1); h.rotation.z = a; h.add(m); g.add(h); }
    }
    g.add(turned(cap([[0, R * 0.26], [0.002, R * 0.24], [0.002, R * 0.16], [0.005, R * 0.14], [0.005, 0]], s), [0, 0, s * (hw - 0.0003)], "procmetal", 16, "z"));
    for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * Math.PI * 2; screw(g, Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88, s * (hw - 0.002), s, 0.0021); }
  }
  // Llave de cuerda, en la cara de delante
  const key = prism([[-R * 0.17, -0.003], [R * 0.17, -0.003], [R * 0.17, 0.003], [-R * 0.17, 0.003]], hw + 0.0044, hw + 0.0075, "procmetal", 0.0009); key.rotation.z = 0.5; g.add(key);
  g.rotation.y = Math.PI / 2; o.add(g);
  return o;
}
