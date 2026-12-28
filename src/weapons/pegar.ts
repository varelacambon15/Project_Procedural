/**
 * Pegado de piezas por su malla (E35): culata y guardamanos se colocan por el punto de unión del manifiesto, que sale de la
 * CAJA de la pieza. Si lo que llega hasta la caja es un detalle suelto (una patilla, un muelle, el pestillo), el cuerpo de
 * la pieza quedaba a uno o varios centímetros del cajón: «armas partidas». Aquí se mide el hueco de verdad, a lo largo
 * del cañón, entre las dos mallas, y se cierra.
 */
import * as THREE from "three";
import { tag } from "./detail";
import { clavePos, leeXYZ } from "./leer";
import { guardPath, sweep } from "./loft";

/** Cara más adelantada (`front`) o más atrasada de unas mallas en cada celda (y, z); NaN donde no hay nada. */
function face(objs: THREE.Object3D[], ys: number[], zs: number[], front: boolean, vert = false): Float64Array {
  const nz = zs.length, out = new Float64Array(ys.length * nz).fill(NaN), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), y0 = ys[0], y1 = ys[ys.length - 1], dy = (y1 - y0) / Math.max(1, ys.length - 1), dz = (zs[nz - 1] - zs[0]) / Math.max(1, nz - 1);
  for (const o of objs) o.traverse((q) => {
    const m = q as THREE.Mesh, p = (m.isMesh ? m.geometry.attributes.position : null) as THREE.BufferAttribute | null; if (!p) return;
    const ix = m.geometry.index, n = ix ? ix.count : p.count, at = (i: number) => (ix ? ix.getX(i) : i);
    // (las paredes paralelas al cañón de una pieza abierta no se ven de frente: cuentan sus aristas)
    const edge = (p0: THREE.Vector3, p1: THREE.Vector3) => {
      const k = Math.min(200, Math.max(1, Math.ceil(Math.max(Math.abs(p1.y - p0.y) / dy, Math.abs(p1.z - p0.z) / dz))));
      for (let e = 0; e <= k; e++) {
        const t = e / k, i = Math.round((p0.y + (p1.y - p0.y) * t - y0) / dy), j = Math.round((p0.z + (p1.z - p0.z) * t - zs[0]) / dz); if (i < 0 || i >= ys.length || j < 0 || j >= nz) continue;
        const h = i * nz + j, x = k === 1 ? (front ? Math.max(p0.x, p1.x) : Math.min(p0.x, p1.x)) : p0.x + (p1.x - p0.x) * t; if (Number.isNaN(out[h]) || (front ? x > out[h] : x < out[h])) out[h] = x;
      }
    };
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, at(i)).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, at(i + 1)).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(p, at(i + 2)).applyMatrix4(m.matrixWorld);
      if (vert) for (const q of [a, b, c]) { const x = q.x; q.x = q.y; q.y = x; } // (mirando de abajo arriba)
      const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y); if (hi < y0 - dy / 2 || lo > y1 + dy / 2) continue;
      edge(a, b); edge(b, c); edge(c, a);
      const d = (b.z - c.z) * (a.y - c.y) + (c.y - b.y) * (a.z - c.z); if (Math.abs(d) < 1e-12) continue;
      for (let k = Math.max(0, Math.ceil((lo - y0) / dy)); k < ys.length && ys[k] <= hi; k++) for (let j = 0; j < nz; j++) {
        const u = ((b.z - c.z) * (ys[k] - c.y) + (c.y - b.y) * (zs[j] - c.z)) / d, v = ((c.z - a.z) * (ys[k] - c.y) + (a.y - c.y) * (zs[j] - c.z)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const x = u * a.x + v * b.x + (1 - u - v) * c.x, h = k * nz + j; if (Number.isNaN(out[h]) || (front ? x > out[h] : x < out[h])) out[h] = x;
      }
    }
  });
  return out;
}

/** Hueco (m) a lo largo del cañón entre la pieza de atrás y la de delante; 0 si se tocan, null si no están enfrentadas. */
export function gapX(rear: THREE.Object3D[], front: THREE.Object3D[], medio = false): number | null {
  const R = new THREE.Box3(), F = new THREE.Box3(); for (const o of rear) R.expandByObject(o); for (const o of front) F.expandByObject(o);
  const y0 = Math.max(R.min.y, F.min.y) + 1e-4, y1 = Math.min(R.max.y, F.max.y) - 1e-4; const z0 = Math.max(R.min.z, F.min.z) + 1e-4, z1 = Math.min(R.max.z, F.max.z) - 1e-4; if (y1 - y0 < 0.004 || z1 - z0 < 0.002) return null;
  const n = Math.max(2, Math.round((y1 - y0) / 0.0025)), ys = Array.from({ length: n + 1 }, (_, i) => y0 + ((y1 - y0) * i) / n), m = Math.max(4, Math.round((z1 - z0) / 0.003)), zs = Array.from({ length: m + 1 }, (_, i) => z0 + ((z1 - z0) * i) / m); // (todo el ancho común: hay culatas que solo tocan por los costados)
  const r = face(rear, ys, zs, true), f = face(front, ys, zs, false), g: number[] = [];
  // Hueco de cada franja de altura, visto de perfil (una pieza que abraza a la otra por fuera ya la toca)
  const nz = zs.length;
  for (let k = 0; k <= n; k++) { let a = -Infinity, b = Infinity; for (let j = 0; j < nz; j++) { const h = k * nz + j; if (r[h] > a) a = r[h]; if (f[h] < b) b = f[h]; } if (a > -Infinity && b < Infinity) g.push(b - a); }
  if (g.length < 2) return null;
  // Contacto = al menos 6 mm de altura (o el 30 % de la común): una esquirla o una patilla suelta que roza no cuenta
  g.sort((a, b) => a - b); const c = Math.max(0, g[Math.min(Math.round(0.006 / Math.max(1e-4, (y1 - y0) / n)), Math.floor(g.length * 0.3))]);
  // (E37) …y con 6 mm de apoyo aún se veía una rendija en el resto de la junta: `medio` pide que cierre la mitad de la altura
  // (el resto de la pieza entra en la otra; como mucho 1,2 cm más de lo que pide el contacto)
  return medio ? Math.min(c + 0.012, Math.max(c, g[Math.floor(g.length * 0.5)])) : c;
}

/** Acerca `move` a `fixed` hasta que se toquen (1 mm de encaje). `dir` = 1: va hacia la boca (culata); -1: hacia atrás. */
export function glueX(move: THREE.Object3D, fixed: THREE.Object3D, dir: 1 | -1, max = 0.07): number {
  move.updateMatrixWorld(true); fixed.updateMatrixWorld(true);
  const g = dir === 1 ? gapX([move], [fixed], true) : gapX([fixed], [move], true); if (g === null || g < 0.002 || g > max) return 0;
  move.position.x += dir * (g + 0.001); move.updateMatrixWorld(true); return g;
}

/**
 * Sube la empuñadura hasta que su cabeza toca el cajón (22/12): con la junta del manifiesto alguna prestada colgaba a un
 * centímetro. Se mide, franja a franja, la altura entre lo alto de la empuñadura y los bajos del cajón que tiene encima.
 */
export function glueUp(grip: THREE.Object3D, recv: THREE.Object3D, max = 0.045): number {
  grip.updateMatrixWorld(true); recv.updateMatrixWorld(true);
  const G = new THREE.Box3().setFromObject(grip), R = new THREE.Box3().setFromObject(recv), x0 = Math.max(G.min.x, R.min.x) + 5e-4, x1 = Math.min(G.max.x, R.max.x) - 5e-4; if (x1 - x0 < 0.01) return 0;
  const n = Math.max(6, Math.round((x1 - x0) / 0.002)), xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n), zs = Array.from({ length: 9 }, (_, i) => -0.012 + i * 0.003), g = face([grip], xs, zs, true, true), r = face([recv], xs, zs, false, true), top: number[] = [];
  for (let k = 0; k <= n; k++) { let t = -Infinity, b = Infinity; for (let j = 0; j < 9; j++) { const h = k * 9 + j; if (g[h] > t) t = g[h]; if (r[h] < b) b = r[h]; } if (t > G.max.y - 0.022 && b < Infinity) top.push(b - t); }
  if (top.length < 4) return 0; top.sort((a, b) => a - b);
  const d = top[Math.floor(top.length * 0.55)]; if (d < 0.0015 || d > max) return 0;
  grip.position.y += d + 0.0015; grip.updateMatrixWorld(true); return d;
}

/**
 * Gatillo y guardamonte cuando no los trae ni el cajón ni la empuñadura (22/12: varias armas de pack los llevaban en su propia
 * empuñadura y al montarles otra se quedaban sin ellos). Mira de verdad delante de la empuñadura, a la altura del dedo, y si
 * no hay nada construye los dos entre ella y `tope` (el cargador). Null si ya tiene o no hay sitio
 * (`seguro`: se sabe que el cajón no los trae; no se mira).
 */
export function gatillo(recv: THREE.Object3D, grip: THREE.Object3D, tope: number, seguro = false): THREE.Group | null {
  recv.updateMatrixWorld(true); grip.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), D = new THREE.Vector3(1, 0, 0), arriba = new THREE.Vector3(0, 1, 0), b = new THREE.Box3().setFromObject(grip), da = (o: THREE.Object3D[], x: number, y: number, d: THREE.Vector3, far: number, zs = [0.0004, 0.0021, -0.0021]) => {
    let m: number | null = null; for (const z of zs) { ray.set(new THREE.Vector3(x, y, z), d); ray.far = far; for (const h of ray.intersectObjects(o, true)) m = m === null ? h.distance : Math.min(m, h.distance); } return m;
  };
  const suelo = (x: number) => { const l = [0.014, 0.024].map((d) => da([recv], x + d, b.min.y - 0.02, arriba, 0.32, [0.0135, -0.0135])).filter((q): q is number => q !== null); return l.length ? b.min.y - 0.02 + Math.max(...l) : null; }, frente = (y: number) => { const f = [[0.0072, -0.0072], [0.003, -0.003, 0.0104, -0.0104]].reduce<number | null>((q, z) => q ?? da([grip], b.max.x + 0.01, y, new THREE.Vector3(-1, 0, 0), 0.25, z), null); return f === null ? null : b.max.x + 0.01 - f; };
  // (el suelo se mide a 13 mm del centro: los guardamontes que ya hay son más estrechos; y el frente, justo por debajo de él)
  let x0 = frente(b.max.y - (b.max.y - b.min.y) * 0.4), y0: number | null = null; for (let i = 0; i < 2; i++) { if (x0 === null) return null; y0 = suelo(x0); if (y0 === null) return null; x0 = frente(y0 - 0.014); } if (x0 === null || y0 === null) return null;
  let L = Math.min(0.05, tope - x0 - 0.002);
  // (el brocal del cargador, ancho y a plomo, es una pared que acorta el hueco; un gatillo que ya estuviera es estrecho)
  { const w = [0.006, 0.014, 0.022].flatMap((dy) => [0.0095, -0.0095].map((z) => da([recv], x0 + 0.001, y0! - dy, D, 0.05, [z]))); if (w.every((d) => d !== null)) L = Math.min(L, Math.min(...(w as number[])) - 0.0005); }
  if (L < 0.018 || b.min.y > y0 - 0.03) return null;
  if (!seguro) for (const dy of [0.006, 0.01, 0.014, 0.019]) { const d = da([recv, grip], x0 + 0.001, y0 - dy, D, L < 0.045 ? L - 0.002 : 0.045); if (d !== null && d > 0.006) return null; }
  const g = new THREE.Group(), yb = y0 - 0.029, met = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, tag("procmetal")); m.castShadow = true; g.add(m); };
  met(sweep([[x0 - 0.006, yb + 0.004], ...guardPath(x0, x0 + L - 0.002, y0 + 0.002, yb, 0.003, 0.011).slice(3)], 0.0026, 0.0095, { segs: 1 }));
  met(sweep([[x0 + L * 0.52, y0 + 0.003], [x0 + L * 0.53, y0 - 0.006], [x0 + L * 0.47, y0 - 0.012], [x0 + L * 0.49, y0 - 0.018], [x0 + L * 0.58, y0 - 0.0225]], 0.0042, 0.0062, { segs: 1 }));
  g.children[1].name = "hoja_gatillo";
  g.name = "gatillo"; return g;
}

type Isla = { t: number[]; b: [number, number, number, number] };
const islasDe = new WeakMap<THREE.BufferGeometry, Isla[]>();
function islas(g: THREE.BufferGeometry): Isla[] {
  let R = islasDe.get(g); if (R) return R; const p = g.attributes.position, ix = g.index, n = p.count, N = ix ? ix.count : n, par = Int32Array.from({ length: n }, (_, i) => i), at = (i: number) => (ix ? ix.getX(i) : i), F = (i: number) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map<number, number>(), V = leeXYZ(p);
  for (let i = 0; i < n; i++) { const k = clavePos(V[i * 3], V[i * 3 + 1], V[i * 3 + 2], 1e4), q = m.get(k); if (q === undefined) m.set(k, i); else par[F(i)] = F(q); }
  for (let i = 0; i < N; i += 3) { par[F(at(i))] = F(at(i + 1)); par[F(at(i + 1))] = F(at(i + 2)); }
  const M = new Map<number, Isla>(); for (let i = 0; i < N; i += 3) { const r = F(at(i)); let e = M.get(r); if (!e) M.set(r, (e = { t: [], b: [9, -9, 9, -9] })); e.t.push(i); for (let k = 0; k < 3; k++) { const j = at(i + k) * 3, x = V[j], y = V[j + 1], c = e.b; if (x < c[0]) c[0] = x; if (x > c[1]) c[1] = x; if (y < c[2]) c[2] = y; if (y > c[3]) c[3] = y; } }
  R = [...M.values()].sort((a, b) => b.t.length - a.t.length); islasDe.set(g, R); return R;
}
/**
 * Quita el guardamonte y el gatillo que una empuñadura prestada trae sueltos por delante (22/12: en un cajón que ya tiene los
 * suyos salían dos, uno detrás de otro; si el cajón no los tiene, los pone `gatillo`). Devuelve los triángulos quitados.
 */
export function sinGuarda(grip: THREE.Object3D): number {
  let n = 0; const ms: THREE.Mesh[] = []; grip.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry.attributes.position) ms.push(m); });
  let cuerpo: Isla | null = null; for (const m of ms) { const c = islas(m.geometry)[0]; if (c && (!cuerpo || c.t.length > cuerpo.t.length)) cuerpo = c; } if (!cuerpo) return 0; const X = cuerpo.b[1], alto = cuerpo.b[3] - cuerpo.b[2];
  for (const m of ms) {
    const I = islas(m.geometry), fuera = I.filter((e) => e !== cuerpo && e.b[1] > X + 0.006 && (e.b[0] + e.b[1]) / 2 > X - 0.02 && e.b[2] > cuerpo!.b[2] + alto * 0.15); if (!fuera.length) continue;
    const g0 = m.geometry, ix = g0.index, out: number[] = [], at = (i: number) => (ix ? ix.getX(i) : i); for (const e of I) if (!fuera.includes(e)) for (const t of e.t) out.push(at(t), at(t + 1), at(t + 2)); for (const e of fuera) n += e.t.length;
    if (g0.groups.length > 1) continue; const g = g0.clone(); g.setIndex(out); if (g.groups.length === 1) { g.clearGroups(); g.addGroup(0, out.length, g0.groups[0].materialIndex); } m.geometry = g;
  }
  return n;
}
