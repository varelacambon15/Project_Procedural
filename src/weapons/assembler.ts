// Monta en 3D un arma generada: carga los .glb de cada pieza y las coloca en sus puntos de anclaje.
import { pule } from "./normales";
import { tipoManejo } from "./clase";
import { recubrir } from "./lente";
import { rebuild as reconstruirCargador } from "./cargadores3";
import { herrajes } from "./herrajes";
import { cantonera, placaLateral } from "./cantonera";
import { tamborNuevo, ventanaYMartillo } from "./tambores";
import { lomo } from "./lomos";
import * as THREE from "three";
import { shareGeometry } from "../game/dispose";
import "./rayo";
import { buildLight } from "./lights";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { NO_TWEAKS, type AssetEntry, type PartRole, type WeaponSpec } from "./types";
import { BASE_SIZE, TYPE_LENGTH, bodyZones, drumOf, ironRisers, magAjenoCap, magInGrip, magScaleCap, pieceScale, slideFront, soloPunta, type WeaponGenerator } from "./generator";
import { midZone, stretchAll, stretchX, type Stretches } from "./variation";
import { claseHierro, esHierroPropio, hierroDe, HIERROS, levantaHierro } from "./hierros";
import { apoyosCorta, extraeAlzaLarga, rebaja } from "./montahierros";
import { KIT_FLIP, isKit, kitLabel, kitPlacements, type KitPart } from "./kit";
import { tramoVisto, type Tramo } from "./canones";
import { accessory, buildMuzzle, buildOptic, isIron, isUbgl } from "./accessories";
import { applyFinish, currentFinishQuality, WEAPON_MAX_ENV, WEAPON_MIN_ROUGH } from "./finish";
import { embocadura, tapaTrasera } from "./encaje";
import { gatillo, glueUp, glueX, sinGuarda } from "./pegar";
import { brassDetail, qualityProfile, rarityTicks } from "./finish-data";
import { roughnessTexture } from "./textures";
import { contactAO, contactAOAsync } from "./ao";
import { marcaZonas, type Boca } from "./zonas";
import { ADDON_ROLE, buildAddon, buildCheek } from "./addons";
import { buildPistol } from "./pistolmesh";
import { gripPoly, type PistolDesign } from "./pistolgen";
import { buildLong } from "./longmesh";
import { block, cutRect, drumMag, flatWall, fuse, prism, railStrip, turned, wallOf } from "./detail";
import { ensureGrip, gripTraits, sampleSupportSegment, supportParameter, supportTargetAt, type Support, type SupportSegment, type SupportSection } from "./grip";
import { isModule } from "./modules";
import { posts, seat, apoyoLateral } from "./apoyo";
import { acortaCuello, asientoMira, perfilMira } from "./miracorta";
import { leeTri, leeXYZ, islas } from "./leer";
/** Despiece de las pistolas generadas por código. */
const PP_EXPLODE: Record<string, [number, number, number]> = { slide: [0, 1.2, 0], barrel: [1.4, 0.6, 0], frame: [0, 0, 0], grip: [-0.3, -0.8, 0], magazine: [0, -1.6, 0], trigger: [-0.8, 0.4, 0] };

interface Stamp { w: number; h: number; d: number; x: number; y: number; z: number; rz?: number }
/** Marcas y vetas diminutas: todas las cajitas se funden en UNA malla, luego una sola llamada de dibujo por grupo. */
function markMesh(stamps: Stamp[], name: string): THREE.Mesh {
  const geos = stamps.map((s) => {
    const g = new THREE.BoxGeometry(s.w, s.h, s.d);
    if (s.rz) g.rotateZ(s.rz);
    g.translate(s.x, s.y, s.z);
    return g;
  });
  const geo = mergeGeometries(geos, false) ?? geos[0];
  for (const g of geos) if (g !== geo) g.dispose();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name }));
  m.name = name; // applyFinish necesita el nombre para escoger el material del acabado común
  return m;
}
import { buildAdapter, buildCell, buildCover, buildDisplay, buildFront, buildHeelStock, buildPatch, buildStock, buildTape, clipX, sightTower, type ProcStock } from "./procparts";

/** Detalla el guardamanos liso del kit (se leía como una cuña sin terminar). Trabaja en coordenadas de la pieza. */
function dressHandguard(node: THREE.Object3D) {
  node.updateMatrixWorld(true);
  const b = new THREE.Box3(); node.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrix)); } });
  if (b.isEmpty()) return;
  // (22/12) El guardamanos es un cono: el raíl y las ranuras salían rectos, pegados a la caja, y por delante quedaban en el
  // aire. Ahora siguen la malla: alma entre el raíl y el lomo, ranuras a ras de la pared y boca torneada.
  const cuerpo = new THREE.Group(); node.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const c = new THREE.Mesh(m.geometry); c.applyMatrix4(m.matrix); cuerpo.add(c); } }); // (la malla del kit sola, en sus ejes)
  const cy = (b.min.y + b.max.y) / 2, L = b.max.x - b.min.x, v = new THREE.Vector3(), pts: [number, number, number][] = [];
  node.traverse((o) => { const m = o as THREE.Mesh, p = m.isMesh ? m.geometry.getAttribute("position") : null; if (p) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(m.matrix); pts.push([v.x, v.y - cy, Math.abs(v.z)]); } });
  const cab = (x0: number, x1: number, k: 1 | 2) => pts.reduce((a, p) => (p[0] >= x0 && p[0] <= x1 ? Math.max(a, p[k]) : a), 0);
  const at = [0.16, 0.9].map((t) => { const x = b.min.x + L * t; let r = L * 0.03, y = 0, z = 0; while (!(y > 0.004 && z > 0.004) && r < L) { y = cab(x - r, x + r, 1); z = cab(x - r, x + r, 2); r *= 1.5; } return [x, y, z]; });
  const de = (x: number, k: 1 | 2) => at[0][k] + ((at[1][k] - at[0][k]) * (x - at[0][0])) / (at[1][0] - at[0][0]), top = (x: number) => cy + Math.min(b.max.y - cy, de(x, 1));
  const x0 = b.min.x + L * 0.05, x1 = b.max.x - L * 0.06, yR = b.max.y + 0.0045, w = Math.max(0.018, (b.max.z - b.min.z) * 0.42);
  const rail = railStrip(x1 - x0, 0.0062, w, "rail", 0.0105); rail.position.set(x0, yR - 0.0026, 0); node.add(rail);
  node.add(prism([[x0 + 0.001, top(x0) - 0.004], [x1 - 0.001, top(x1) - 0.004], [x1 - 0.001, yR - 0.0025], [x0 + 0.001, yR - 0.0025]], -w * 0.3, w * 0.3, "rail", 0.0008));
  const muro = wallOf(cuerpo), n = Math.max(3, Math.floor((x1 - x0) / 0.036)), hs = (b.max.y - b.min.y) * 0.075;
  for (let i = 0; i < n; i++) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0), l = ((x1 - x0) / n) * 0.34, y0 = cy - hs + y * hs * 1.7, w0 = muro(x - l * 0.7, y0, z as 1 | -1), w1 = muro(x + l * 0.7, y0, z as 1 | -1), u = muro(x, y0 + hs * 0.6, z as 1 | -1), d = muro(x, y0 - hs * 0.6, z as 1 | -1); if (w0 === null || w1 === null || u === null || d === null) continue;
    const m = prism(cutRect(-l, -hs, l, hs, hs * 0.8), -0.0016, 0.0016, "vent", 0.0004); m.position.set(x, y0, (w0 + w1) / 2 - z * 0.0009); m.rotation.set(Math.atan2(d - u, hs * 1.2) * -1, -Math.atan2(w1 - w0, l * 1.4), 0); node.add(m);
  }
  const rb = Math.min(de(b.max.x, 1), de(b.max.x, 2)); node.add(turned([[0, rb * 0.6], [0, rb * 1.02], [0.0012, rb * 1.06], [0.0068, rb * 1.06], [0.008, rb * 1.0], [0.008, rb * 0.6]], [b.max.x - 0.006, cy, 0], "procmetal", 22));
}

/**
 * Agarre vertical: la malla con forma de agarre (más alta que larga, colgando por debajo del eje) entre las piezas de
 * accesorio o de guardamanos. La mano va a media altura de esa malla.
 */
function vgripAnchor(parts: { object: THREE.Object3D; role: PartRole }[]): THREE.Vector3 | null {
  let best: THREE.Box3 | null = null;
  for (const p of parts) {
    if (p.role !== "device" && p.role !== "front") continue;
    p.object.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const b = new THREE.Box3().setFromObject(m), h = b.max.y - b.min.y, l = b.max.x - b.min.x;
      if (h > 0.035 && h > l * 1.15 && l < 0.07 && (!best || b.min.y < best.min.y)) best = b;
    });
  }
  if (!best) return null;
  const b = best as THREE.Box3;
  return new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * 0.45, 0);
}

/**
 * Altura del lomo de una pieza junto a la junta (x = jx, hacia `dir`): mediana, en columnas entre 6 y 60 mm, del techo del
 * cuerpo macizo que pasa a la altura `jy`. Un asa de transporte (con aire debajo) o un alza suelta no cuentan. Corta los
 * triángulos con el plano de cada columna en vez de lanzar rayos: hay modelos con las caras de arriba del revés
 * (x-p5-esc1), que un rayo atraviesa. Con `outer`, el punto más alto de cada columna, asas incluidas.
 */
export function spineY(obj: THREE.Object3D, jx: number, jy: number, dir: 1 | -1, outer = false): number | null {
  const xs = Array.from({ length: 10 }, (_, i) => jx + dir * 0.006 * (i + 1)), cuts: [number, number][][] = xs.map(() => []), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  obj.updateMatrixWorld(true);
  obj.traverse((o) => {
    const m = o as THREE.Mesh, p = (m.isMesh ? m.geometry.attributes.position : null) as THREE.BufferAttribute | null; if (!p) return;
    const ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
      const x0 = Math.min(v[0].x, v[1].x, v[2].x), x1 = Math.max(v[0].x, v[1].x, v[2].x);
      xs.forEach((x, c) => {
        if (x < x0 || x > x1 || x0 === x1) return; let lo = Infinity, hi = -Infinity;
        for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a.x - x) * (b.x - x) > 0 || a.x === b.x) continue; const y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        if (hi >= lo) cuts[c].push([lo, hi]);
      });
    }
  });
  const ys: number[] = [];
  for (const c of cuts) {
    if (!c.length) continue; if (outer) { ys.push(Math.max(...c.map((q) => q[1]))); continue; } c.sort((a, b) => a[0] - b[0]);
    const solid: [number, number][] = []; for (const [lo, hi] of c) { const l = solid[solid.length - 1]; if (l && lo <= l[1] + 0.006) l[1] = Math.max(l[1], hi); else solid.push([lo, hi]); } // (menos de 6 mm de aire es una ranura)
    const far = (q: [number, number]) => Math.max(0, q[0] - jy, jy - q[1]); ys.push(solid.reduce((a, b) => (far(b) < far(a) ? b : a))[1]);
  }
  ys.sort((a, b) => a - b); return ys.length ? ys[ys.length >> 1] : null;
}

/**
 * Cuerpos con el alza fundida en la malla (orejas en U al fondo del cajón, estilo subfusil compacto): no llevan las
 * miras de hierro de serie —se veían dos alzas y la propia, pegada al ojo, tapaba media pantalla al apuntar (bloque 7,
 * kestrel-9)—; se apunta por el lomo, por encima de esas orejas.
 */
const REAR_IN_BODY = new Set<string>(["x-k-kestrel-9"]);
/** El modelo trae sus propias miras de hierro (alza de serie): no se le montan las del catálogo. Una óptica de serie
 *  (punto rojo, holográfica, visor) no cuenta: sin óptica montada se oculta y lleva las de hierro del catálogo. */
/** Largo del pie de una mira (lo que toca abajo del todo), en X: el taco que la sube llega a todas sus patas (E37: medía siempre 5 cm). */
const footX = (o: THREE.Object3D, cx: number): [number, number] => {
  o.updateMatrixWorld(true);
  const lo = new THREE.Box3().setFromObject(o).min.y + 0.003, v = new THREE.Vector3(); let a = cx - 0.012, b = cx + 0.012;
  o.traverse((q) => { const g = (q as THREE.Mesh).isMesh ? (q as THREE.Mesh).geometry.attributes.position : null; if (g) for (let i = 0; i < g.count; i++) { v.fromBufferAttribute(g as THREE.BufferAttribute, i).applyMatrix4(q.matrixWorld); if (v.y < lo) { a = Math.min(a, v.x); b = Math.max(b, v.x); } } });
  return [a, b];
};
const ownIrons = (e: { ownSight?: { kind: string } } | undefined) => e?.ownSight?.kind === "alza";

export interface AssembledPart { object: THREE.Object3D; role: PartRole; from: AssetEntry; explode: THREE.Vector3; base: THREE.Vector3 }
/** Punto de anclaje de cada ranura de accesorio (óptica, boca, bajo el cañón y módulo), en coordenadas del grupo;
 *  null si el arma no tiene esa montura; Módulo usa el cajón si no hay raíl. El taller proyecta estos puntos. */
export interface WeaponMounts { optic: THREE.Vector3 | null; muzzle: THREE.Vector3 | null; device: THREE.Vector3 | null; light: THREE.Vector3 | null }
export interface AssembledWeapon {
  group: THREE.Group; parts: AssembledPart[]; length: number;
  /** Alto del arma montada (m, sin girar). */ height?: number;
  /** Se cumple cuando la oclusión de contacto ya está aplicada (con `asyncAO`, se calcula después, en tramos). */ ao?: Promise<void>;
  /** Punta del cañón (o del accesorio de boca), en coordenadas del grupo. */ muzzle: THREE.Vector3;
  /** Altura de la línea de mira (centro de la mira, si la lleva), en coordenadas del grupo. */ sightY: number | null;
  /** Con miras de hierro: posición (X, hacia la boca) del alza respecto al centro; el ojo se pone justo detrás. */ sightX?: number;
  /** Miras desplazadas a un lado (Z, + derecha): el arma se corre lo mismo al apuntar. */ sightZ?: number;
  /** Sin mira montada: la de serie del modelo (alza, punto rojo, visor…) con la que se apunta. */ ownSight?: { kind: string; zoom: number };
  /** La línea de mira sale del lomo del cajón porque el modelo no trae alza que mirar (ni pieza ni `ownSight`): no hay
   *  nada entre el ojo y el blanco que recortar con el plano cercano del viewmodel (ver `Gun.vmNear`). */
  bodyLine?: boolean;
  /** Con óptica (montada o propia del modelo) y sin alza: X de su lente trasera (coordenadas del grupo); el ojo se coloca por ella al apuntar. */ opticX?: number;
  /** Aumentos de la mira (1 = sin mira). */ zoom: number;
  /** Puntos de agarre (coordenadas del grupo): mano derecha en la empuñadura, izquierda en el guardamanos,
   *  pozo del cargador y palanca de carga. Los usan los brazos (IK) y las animaciones de recarga. */
  handles: { grip: THREE.Vector3; support: THREE.Vector3; magwell: THREE.Vector3; charge: THREE.Vector3;
    /** Punto de la mano de apoyo para cada soporte del perfil de agarre (05-E); null si el arma no lo tiene. */
    anchors: Record<Support, THREE.Vector3 | null>;
    /** Cara inferior del guardamanos y cinco secciones para el agarre paramétrico (88). */
    supportSegment: SupportSegment | null;
    /** Sin sitio delante (guardamanos ni parte delantera del cajon): la mano de apoyo envuelve la del gatillo. */
    supportWrap: boolean;
    /** Pieza en la que apoya la mano de apoyo: guardamanos (`front`/`pump`), cajon, envuelta al gatillo o pistola. */
    supportPiece: "front" | "pump" | "receiver" | "wrap" | "handgun" };
  /** Monturas de las 4 ranuras de accesorio (coordenadas del grupo, ya centrado); null si el arma no tiene esa zona. */
  mounts: WeaponMounts;
}

const v3 = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);

/** Hueco para la luz de una pistola: de una lista (x, y de la panza) de la punta hacia atrás, el tramo plano que queda delante
 *  del guardamonte: [x de atrás, x de delante, altura]. null si no hay ni 1,8 cm de armazón que la sujete. */
export function huecoLuz(panza: readonly (readonly [number, number])[]): [number, number, number] | null {
  if (!panza.length) return null; panza = panza.map((q, i) => [q[0], Math.min(q[1], panza[i - 1]?.[1] ?? q[1], panza[i + 1]?.[1] ?? q[1])] as const); /* (las ranuras del raíl no cortan el tramo) */ const mango = panza.findIndex((q) => q[1] < panza[0][1] - 0.055), P = mango < 0 ? panza : panza.slice(0, mango), T: [number, number, number][] = [];
  for (let i = 0; i < P.length; i++) { let j = i; while (j + 1 < P.length && Math.abs(P[j + 1][1] - P[i][1]) < 0.0035) j++; if (P[i][0] - P[j][0] >= 0.0175) { let y = Infinity; for (let k = i; k <= j; k++) y = Math.min(y, P[k][1]); T.push([P[j][0], P[i][0], y]); i = j; } }
  // (el último tramo antes del mango es el guardamonte; el que va delante y más alto, el raíl)
  const g = T.pop(); for (const q of T.reverse()) if (g && q[2] > g[2] + 0.008) return q; return null;
}
/** Bultos del modelo que sobran, por nodo y caja (se va lo que cabe entero dentro). */
const SOBRA: Record<string, { nodo: string; lo: [number, number, number]; hi: [number, number, number] }[]> = { "x-k-negev-b": [{ nodo: "receiver", lo: [-0.0215, 0.0715, -0.02], hi: [0.1165, 0.14, 0.02] }, { nodo: "front", lo: [0.2505, 0.068, -0.004], hi: [0.2645, 0.12, 0.004] }] };
/** Quita de una malla los trozos sueltos que caben enteros en la caja. Devuelve cuántos triángulos se han ido. */
export function quitaIslas(g: THREE.BufferGeometry, lo: readonly number[], hi: readonly number[]): number {
  const I = g.index; if (!I) return 0; const fuera = new Set<number>();
  for (const e of islas(g, new THREE.Matrix4())) if (e.caja.min.x > lo[0] && e.caja.min.y > lo[1] && e.caja.min.z > lo[2] && e.caja.max.x < hi[0] && e.caja.max.y < hi[1] && e.caja.max.z < hi[2]) for (const t of e.tris) fuera.add(t);
  if (fuera.size) { const L: number[] = []; for (let t = 0; t < I.count / 3; t++) if (!fuera.has(t)) L.push(I.getX(t * 3), I.getX(t * 3 + 1), I.getX(t * 3 + 2)); g.setIndex(L); }
  return fuera.size;
}
/**
 * (E35) Quita del guardamanos las «tapas de corte» sueltas: al despiezar el modelo, el corte entre cajón y guardamanos
 * quedó cerrado con una cara plana (grosor nulo a lo largo del cañón) con la silueta del cajón original, más alta que
 * el propio guardamanos. Dentro de su cajón no se ve; montada en otro cajón asoma por encima: de lado no se ve (está de
 * canto), pero al apuntar tapa el centro de la vista con una mancha negra (AT-762, «bloque negro de mira»), y el ajuste
 * de las miras de hierro subía alza y punto hasta 12 cm para pasar por encima (TSF-6845N, «alza alta que tapa»).
 * Se quita una pieza conexa si es plana en X (< 1,5 mm), mide más de 12 mm de alto y de ancho, y sobresale más de 5 mm
 * por encima del resto del guardamanos a ±1 cm de ella. Una tapa normal (el final de un tubo) no sobresale y se queda.
 * Casos en el manifiesto (auditoría de todas las piezas «front»): x-k-krone-sg y x-k-tundra-7.
 */
export function sinTapasDeCorte(mesh: THREE.Mesh): number {
  const geo = mesh.geometry, pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos || pos.count < 8 || geo.groups.length > 1 || Object.keys(geo.morphAttributes).length) return 0;
  if (Object.values(geo.attributes).some((a) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)) return 0;
  const nv = pos.count, index = geo.index, nt = index ? index.count / 3 : nv / 3;
  const vi = (t: number, k: number) => (index ? index.getX(t * 3 + k) : t * 3 + k);
  // Vértices soldados por posición (el modelo los duplica por normal/uv) y piezas conexas por triángulos
  const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
  const find = (x: number) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const join = (a: number, b: number) => { a = find(a); b = find(b); if (a !== b) par[b] = a; };
  const plano = new Map<number, number>(), seen = new Map<number, number>(), V = leeXYZ(pos);
  // (redondeo a 0,01 mm; el signo va aparte porque antes la clave era texto y «-0» no era «0»)
  const T = 2 ** 25, q5 = (v: number) => T + (v < 0 ? -1 - 2 * Math.round(-v * 1e5) : 2 * Math.round(v * 1e5));
  for (let i = 0; i < nv; i++) { const xy = q5(V[i * 3]) * T * 2 + q5(V[i * 3 + 1]); let e = plano.get(xy); if (e === undefined) plano.set(xy, (e = plano.size)); const k = e * T * 2 + q5(V[i * 3 + 2]), o = seen.get(k); if (o === undefined) seen.set(k, i); else join(o, i); }
  for (let t = 0; t < nt; t++) { join(vi(t, 0), vi(t, 1)); join(vi(t, 0), vi(t, 2)); }
  const box = new Map<number, number[]>(); // raíz → [minX, maxX, minY, maxY, minZ, maxZ]
  for (let i = 0; i < nv; i++) {
    const r = find(i); let b = box.get(r); if (!b) box.set(r, (b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]));
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
    b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], y); b[3] = Math.max(b[3], y); b[4] = Math.min(b[4], z); b[5] = Math.max(b[5], z);
  }
  if (box.size < 2) return 0;
  const drop = new Set<number>();
  for (const [r, b] of box) {
    if (!(b[1] - b[0] < 0.0015 && b[3] - b[2] > 0.012 && b[5] - b[4] > 0.012)) continue;
    let roof = -Infinity;
    for (let i = 0; i < nv; i++) if (find(i) !== r && Math.abs(V[i * 3] - b[0]) < 0.01) roof = Math.max(roof, V[i * 3 + 1]);
    if (Number.isFinite(roof) && b[3] - roof > 0.005) drop.add(r);
  }
  if (!drop.size) return 0;
  // Geometría nueva solo con los vértices que siguen en uso (las cajas y los barridos por vértices no deben ver la tapa)
  const remap = new Int32Array(nv).fill(-1), used: number[] = [], keep: number[] = [];
  for (let t = 0; t < nt; t++) {
    if (drop.has(find(vi(t, 0)))) continue;
    for (let k = 0; k < 3; k++) { const i = vi(t, k); if (remap[i] < 0) { remap[i] = used.length; used.push(i); } keep.push(remap[i]); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
    const arr = new (a.array.constructor as new (n: number) => THREE.TypedArray)(used.length * a.itemSize);
    for (let j = 0; j < used.length; j++) for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[used[j] * a.itemSize + c];
    g.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  g.setIndex(keep); g.computeBoundingBox(); g.computeBoundingSphere();
  mesh.geometry = g;
  return drop.size;
}

/**
 * Centro del hueco de una mira (mira de hierro o ventana de una óptica), en coordenadas locales de la pieza.
 * Rayos a lo largo del arma (local +X, z = 0): se buscan los tramos sin material; el que cuenta es el más alto
 * que está cerrado por material arriba y abajo (el agujero del alza, no el hueco de debajo de su base). Cristales,
 * retículas e insertos no cuentan como material. Null si la mira es una muesca abierta (sin agujero cerrado).
 */
export function apertureCenter(object: THREE.Object3D): number | null {
  object.updateMatrixWorld(true);
  const inv = object.matrixWorld.clone().invert();
  const meshes: THREE.Mesh[] = [];
  object.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || m.visible === false) return;
    const mats = ([] as THREE.Material[]).concat(m.material);
    if (mats.some((x) => x.transparent && (x.opacity ?? 1) < 0.98)) return;
    if (/lens|glass|cristal|dot|reticle|rejilla|inserto/i.test(m.name) || mats.some((x) => /glass|lens|cristal|dot|reticle/i.test(x.name))) return;
    meshes.push(m);
  });
  if (!meshes.length) return null;
  const box = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of meshes) { const pos = m.geometry.attributes.position; if (!pos) continue; for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).applyMatrix4(inv)); }
  if (box.isEmpty()) return null;
  const ray = new THREE.Raycaster(), dir = new THREE.Vector3(1, 0, 0).transformDirection(object.matrixWorld).normalize(), at = new THREE.Vector3();
  const N = 80, ys: number[] = [], open: boolean[] = [];
  for (let i = 0; i <= N; i++) {
    const y = box.min.y + (box.max.y - box.min.y) * i / N; ys.push(y);
    at.set(box.min.x - 0.03, y, 0).applyMatrix4(object.matrixWorld);
    ray.set(at, dir); ray.far = (box.max.x - box.min.x) + 0.06;
    open.push(ray.intersectObjects(meshes, false).length === 0);
  }
  let bi = -1, bj = -1;
  for (let i = 1; i < N; i++) {
    if (!open[i]) continue;
    let j = i; while (j < N && open[j + 1]) j++;
    // cerrado por material a los dos lados y con un mínimo de 2 muestras (no una rendija de un pelo)
    if (!open[i - 1] && j < N && !open[j + 1] && j - i >= 2 && i > bi) { bi = i; bj = j; }
    i = j;
  }
  if (bi < 0) return null;
  return (ys[bi] + ys[bj]) / 2;
}

export class WeaponAssembler {
  private loader = new GLTFLoader();
  private cache = new Map<string, Promise<THREE.Group>>();
  /** En el juego: la oclusión de contacto se calcula en tramos tras montar el arma (sin tirones). */
  asyncAO = false;
  /** Sin oclusión de contacto (herramientas de medida en Node: no cambia la geometría y cuesta ~0,5 s por arma). */
  noAO = false;

  constructor(private gen: WeaponGenerator, private baseUrl: string) {}

  /** Aumento de una mira de la biblioteca del usuario (undefined si no lo es). */
  kitZoom(id: string): number | undefined { return this.gen.kit.byId.get(id)?.zoom; }
  private load(entry: AssetEntry): Promise<THREE.Group> {
    if (!this.cache.has(entry.id)) {
      let p = this.fetchModel(this.baseUrl + entry.file);
      // Modelos del usuario (u-…): superficie con mucho ruido fino; normales suavizadas con pliegue (las aristas de
      // verdad, por encima de ~40°, siguen marcadas) para que no se vean como papel arrugado
      if (entry.id.startsWith("u-")) p = p.then((sc) => { sc.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry = toCreasedNormals(m.geometry, 0.7); }); return sc; });
      // (E35) Tapas de corte sueltas en el guardamanos (ver sinTapasDeCorte)
      const fr = entry.parts.find((q) => q.role === "front");
      if (fr) p = p.then((sc) => { const n = sc.getObjectByName(fr.node); if (n) n.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) sinTapasDeCorte(m); }); return sc; });
      // Visor macizo fundido en el modelo: con las miras del juego encima quedaban dos miras
      const so = SOBRA[entry.id];
      if (so) p = p.then((sc) => { for (const q of so) sc.getObjectByName(q.nodo)?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) quitaIslas(m.geometry, q.lo, q.hi); }); return sc; });
      // Qué parte de cada pieza es metal (cañón, guardamonte, tornillos): lo usa el acabado
      p = p.then((sc) => { for (const q of entry.parts) { const n = sc.getObjectByName(q.node); if (n) marcaZonas(n, q.role, entry.sockets.muzzle as Boca | undefined, entry.pack === "kit39" && entry.origen !== "importada" ? 0.75 : 0); } return sc; });
      this.cache.set(entry.id, p.then(sc => { shareGeometry(sc); return sc; }));
    }
    return this.cache.get(entry.id)!;
  }

  /**
   * Carga un .glb, o un .gltf en JSON con el buffer incrustado en base64. En este segundo caso el buffer se
   * descodifica aquí y se reconstruye un .glb en memoria: algunos visores bloquean que el cargador lea URIs data:.
   */
  private async fetchModel(url: string): Promise<THREE.Group> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    let buf = await res.arrayBuffer();
    if (new Uint32Array(buf, 0, 1)[0] !== 0x46546c67) buf = jsonToGlb(JSON.parse(new TextDecoder().decode(buf)));
    const gltf = await this.loader.parseAsync(buf, "");
    shareGeometry(gltf.scene);
    return gltf.scene;
  }

  /** Pieza del kit con las curvas redondeadas (las aristas vivas y los cristales no se tocan: ver `pule`). */
  private async fetchKit(part: KitPart): Promise<THREE.Group> {
    const sc = await this.fetchModel(this.baseUrl + part.file);
    sc.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !([] as THREE.Material[]).concat(m.material).some((x) => x.transparent || /lens|glass|crist/i.test(x.name))) pule(m.geometry); });
    return sc;
  }

  /** Carga de antemano todas las piezas del kit (son pequeñas): así las armas del kit se montan al instante.
   *  Por tandas cortas: si se lanzan todas a la vez, satura la cola de red y el arma que se está mostrando
   *  (menú principal, taller) se queda esperando detrás de ~150 piezas sin aparecer. */
  preloadKit() {
    const parts = [...this.gen.kit.parts];
    const LANZAMIENTOS = 4;
    const next = () => {
      const p = parts.pop();
      if (!p) return;
      if (!this.cache.has(p.id)) this.cache.set(p.id, this.fetchKit(p));
      void this.cache.get(p.id)!.then(next, next);
    };
    for (let i = 0; i < LANZAMIENTOS; i++) next();
  }

  /** Pieza del kit: sus mallas con el acabado común (el cristal de las miras se conserva). */
  /**
   * Mitad de una mira de hierro (alza o punto): el alzador se estira en Y hasta `riser` y la cabeza (y su inserto
   * luminoso) sube encima. El inserto conserva su material emisivo.
   */
  private async ironNode(file: string, riser: number, glbRiser: number): Promise<THREE.Group> {
    const mia = levantaHierro(file, riser); // (las nuestras se hacen por código, con su taco ya a la medida)
    if (mia) return mia;
    const key = "iron:" + file;
    if (!this.cache.has(key)) this.cache.set(key, this.fetchModel(this.baseUrl + file));
    const scene = (await this.cache.get(key)!).clone(true);
    scene.traverse((o) => {
      if (/^alzador/.test(o.name)) {
        // (alto: soporte con forma en vez del taco estirado; mismas medidas, así que la mira no se mueve)
        const a = o as THREE.Mesh, k = riser / glbRiser; if (!a.isMesh || riser < 0.011) o.scale.y *= k;
        else { a.geometry.computeBoundingBox(); const b = a.geometry.boundingBox!, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); a.geometry = sightTower(s.x, s.y * k, s.z); a.position.x += c.x; a.position.y += c.y * k; a.position.z += c.z; }
      }
      else if (/^cabeza/.test(o.name) && !/^cabeza/.test(o.parent?.name ?? "")) o.position.y += riser - glbRiser;
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.castShadow = true; const mats = ([] as THREE.Material[]).concat(m.material); if (!mats.some((x) => /inserto/.test(x.name))) m.material = Array.isArray(m.material) ? m.material.map(finish) : finish(m.material); }
    });
    const g = new THREE.Group(); g.add(scene); return g;
  }

  private async kitNode(part: KitPart): Promise<THREE.Group> {
    if (!this.cache.has(part.id)) this.cache.set(part.id, this.fetchKit(part));
    const scene = await this.cache.get(part.id)!;
    const g = new THREE.Group();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const c = new THREE.Mesh(m.geometry, Array.isArray(m.material) ? m.material.map(finish) : finish(m.material));
      if (part.id.startsWith("k-att-") && /lens/i.test(m.name)) {
        const materials = Array.isArray(c.material) ? c.material : [c.material];
        for (const mat of materials) if (mat instanceof THREE.MeshStandardMaterial && mat.transparent) recubrir(mat);
      }
      c.name = m.name; c.castShadow = true; c.receiveShadow = true;
      g.add(c);
    });
    return g;
  }

  /**
   * Pieza de accesorio propia (77a, GLB en assets/weapons/misc/acc): origen en su punto de montaje, con el acabado
   * común y conservando la jerarquía de nodos (los pivotes mov_* se despliegan después). Null si la pieza no existe
   * o le falta su GLB: en ese caso el taller no la ofrece y nunca se monta una pieza invisible.
   */
  private async accGlb(id: string): Promise<THREE.Group | null> {
    const def = accessory(id);
    if (!def?.glb) return null;
    const key = "acc-glb:" + def.glb;
    if (!this.cache.has(key)) {
      // Si el archivo falta o no carga, la pieza no se monta (nunca invisible) y el arma se construye sin ella
      this.cache.set(key, this.fetchModel(this.baseUrl + "misc/acc/" + def.glb).catch(() => null as unknown as THREE.Group));
    }
    const scene = await this.cache.get(key)!;
    if (!scene) return null;
    const clone = scene.clone(true);
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      m.material = Array.isArray(m.material) ? m.material.map(finish) : finish(m.material);
    });
    return clone;
  }

  /** Bípode plegable propio con las patas desplegadas (−90° sobre la Z local de cada pivote mov_pata_*). */
  private async bipodNode(id: string): Promise<THREE.Group | null> {
    const g = await this.accGlb(id);
    if (g) for (const n of ["mov_pata_L", "mov_pata_R"]) { const p = g.getObjectByName(n); if (p) p.rotation.z -= Math.PI / 2; }
    return g;
  }

  /**
   * Lanzador bajo el cañón provisional (93b) para cuando aún no está el GLB de 93a: cajas y cilindros a escala real,
   * con la misma convención (origen en la abrazadera, +X hacia la boca) y los mismos pivotes mov_* para animarlo.
   */
  private buildUbglFallback(id: string): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ name: "UbglBody", color: 0x26282c, metalness: 0.5, roughness: 0.55 });
    const steel = new THREE.MeshStandardMaterial({ name: "UbglSteel", color: 0x3a3d42, metalness: 0.8, roughness: 0.35 });
    const accent = new THREE.MeshStandardMaterial({ name: "UbglAccent", color: 0x9a6a2a, metalness: 0.7, roughness: 0.4 });
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = body) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m;
    };
    // Abrazadera que agarra el guardamanos por debajo (su cara superior toca el arma)
    box(0.1, 0.022, 0.05, 0.05, -0.011, 0, steel);
    box(0.04, 0.05, 0.05, 0.09, -0.035, 0, body);
    if (id === "acc:ubgl_plasma") {
      // Lanzabolas: cuerpo corto con el núcleo emisivo al frente (mov_nucleo)
      box(0.14, 0.05, 0.045, 0.1, -0.055, 0, body);
      box(0.035, 0.055, 0.05, 0.18, -0.06, 0, steel);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ name: "UbglCore", color: 0x1d4a52, emissive: 0x36e0ff, emissiveIntensity: 1.4, metalness: 0.2, roughness: 0.3 }));
      core.name = "mov_nucleo"; core.position.set(0.18, -0.06, 0); g.add(core);
      box(0.02, 0.02, 0.05, 0.02, -0.04, 0, accent);
    } else if (id === "acc:ubgl_escopeta") {
      // Escopeta auxiliar: cañón corto bajo el guardamanos y corredera (mov_corredera)
      box(0.1, 0.045, 0.042, 0.07, -0.05, 0, body);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.2, 12), steel);
      barrel.rotation.z = -Math.PI / 2; barrel.position.set(0.19, -0.058, 0); g.add(barrel);
      const pump = new THREE.Group(); pump.name = "mov_corredera"; pump.position.set(0.14, -0.062, 0);
      const pm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.028, 0.046), body); pump.add(pm); g.add(pump);
      box(0.012, 0.03, 0.042, 0.03, -0.07, 0, accent);
    } else {
      // Lanzagranadas: tubo abierto en parábola (mov_tubo gira desde la bisagra trasera)
      box(0.1, 0.04, 0.044, 0.07, -0.045, 0, body);
      const tube = new THREE.Group(); tube.name = "mov_tubo"; tube.position.set(0.05, -0.058, 0);
      const tm = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.24, 14, 1, true), steel);
      tm.rotation.z = -Math.PI / 2; tm.position.x = 0.12; tube.add(tm); g.add(tube);
      const breech = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), steel); breech.position.set(0.05, -0.058, 0); g.add(breech);
      box(0.014, 0.026, 0.044, 0.03, -0.078, 0, accent);
    }
    return g;
  }

  /** Copia las mallas de un rol de un arma (geometría compartida, material propio). */
  private async nodes(entry: AssetEntry, role: PartRole): Promise<THREE.Group> {
    const scene = await this.load(entry);
    const g = new THREE.Group();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && roleOf(m) === role) {
        const c = new THREE.Mesh(m.geometry, Array.isArray(m.material) ? m.material.map(finish) : finish(m.material));
        c.castShadow = true; c.receiveShadow = true;
        g.add(c);
      }
    });
    return g;
  }

  /** `ao`: «no» = sin oclusión de contacto (siluetas); «luego» = al final de la cola (decorado, lo que nadie mira aún). */
  async assemble(spec: WeaponSpec, op: { ao?: "no" | "luego" } = {}): Promise<AssembledWeapon> {
    // Montar un arma son 50-150 ms seguidos (el triple en una consola portátil): en partida se reparte entre fotogramas.
    let turno = performance.now(); const respira = async () => { if (this.asyncAO && performance.now() - turno > 6) { await new Promise((r) => setTimeout(r, 0)); turno = performance.now(); } };
    const group = new THREE.Group();
    const parts: AssembledPart[] = [];
    const get = (id: string) => this.gen.byId.get(id)!;
    const add = (object: THREE.Object3D, role: PartRole, from: AssetEntry, explode: [number, number, number]) => {
      group.add(object); parts.push({ object, role, from, explode: new THREE.Vector3(...explode), base: object.position.clone() });
    };
    /** Techo real del arma (sin miras ni boca) en una franja de X: rayos hacia abajo. Sirve para apoyar una mira
     *  sobre lo que hay DEBAJO de ella, no sobre el punto más alto del arma entero (que puede estar en otra zona). */
    const topUnder = (x0: number, x1: number): number => {
      group.updateMatrixWorld(true);
      const solids: THREE.Object3D[] = parts.filter((p) => p.role !== "scope" && p.role !== "muzzle").map((p) => p.object);
      const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0); let top = -Infinity;
      for (let x = x0; x <= x1 + 1e-6; x += 0.01) for (const z of [0, -0.006, 0.006]) {
        ray.set(new THREE.Vector3(x, 2, z), down);
        const h = ray.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh);
        if (h && h.point.y > top) top = h.point.y;
      }
      return top;
    };
    const corta = spec.type === "pistol" || spec.type === "revolver";
    /** Asiento de una óptica (aún en el origen) sobre un ancla: cuánto se mueve y el techo que ve. `eje` = altura del centro de su cristal. */
    const sienta = (opt: THREE.Object3D, at: THREE.Vector3, eje: number, hasta: number) => {
      const p = perfilMira(opt), pie = footX(opt, (p.x0 + p.x1) / 2), alto = (x0: number, x1: number, si: number) => { const y = topUnder(x0, x1); return Number.isFinite(y) ? y : si; };
      const techo = alto(at.x - 0.2, Math.max(at.x + p.x1, hasta), new THREE.Box3().setFromObject(group).max.y);
      return { dy: asientoMira({ ancla: at.y, suelo: p.suelo, vientre: p.vientre, eje, bajoPie: alto(at.x + pie[0], at.x + pie[1], techo), bajoCuerpo: alto(at.x + p.x0, at.x + p.x1, techo), techo, corta }), techo };
    };
    let muzzle: THREE.Vector3 | null = null;
    // Monturas de las 4 ranuras de accesorio (30j): se van fijando según el arma; al final se centran como la boca
    const mounts: WeaponMounts = { optic: null, muzzle: null, device: null, light: null };
    // Raíles del pack del usuario en coordenadas del arma montada (miras de hierro y ópticas): raíl_superior del cajón o
    // del cuerpo y raíl_frontal del guardamanos que lleve
    let railTop: THREE.Vector3 | null = null, railFront: THREE.Vector3 | null = null;
    const first = this.gen.byId.get(spec.parts[0].from);
    const length0 = first ? first.bounds.max[0] - first.bounds.min[0] : TYPE_LENGTH[spec.type] ?? 0.9;
    let muzzleDiameter = 0.03;
    let opticTarget: THREE.Vector3 | null = null;
    let opticLength = 0;

    let sightKit: number | null = null;
    let bodyZoneUsed: Stretches = null;
    if (spec.layout === "kit") {
      // Kit modular: cada pieza en su socket, recorriendo el árbol desde la plataforma
      const { placements: todas, muzzle: mz, opticAt } = kitPlacements(this.gen.kit, spec);
      // (28/12: las miras del kit no se montan: su sitio se lo quedan las nuestras)
      const suyas = todas.filter((pl) => pl.role === "sight"), placements = todas.filter((pl) => pl.role !== "sight");
      if (!spec.optic) { const f = suyas.find((pl) => /front/.test(pl.part.id)), t = suyas.find((pl) => !/front/.test(pl.part.id)); if (t || opticAt) railTop = v3(t?.pos ?? opticAt!); if (f) railFront = v3(f.pos); }
      let kitOptic: THREE.Object3D | null = null;
      // Todas las piezas se cargan a la vez (en paralelo), y luego se colocan en orden
      const nodes = await Promise.all(placements.map((pl) => this.kitNode(pl.part)));
      for (const [i, pl] of placements.entries()) {
        const node = nodes[i];
        node.position.set(...pl.pos); node.scale.x = pl.stretch;
        if (KIT_FLIP.has(pl.part.id)) node.rotation.y = Math.PI;
        // Monturas del kit: el origen de cada pieza es su punto de unión (socket)
        if (pl.role === "device") mounts.device = v3(pl.pos);
        if (pl.role === "muzzle") mounts.muzzle = v3(pl.pos); // (socket de boca, antes de alargarlo el supresor)
        if (pl.role === "magazine") {
          // (tope de alto del cargador: un cargador de 200 mm en una pistola desentona —auditoría 22a—; igual que la silueta)
          const ky = magScaleCap(spec.type, pl.part.bounds.max[1] - pl.part.bounds.min[1], spec.tweaks?.magLen ?? 1);
          node.scale.y = ky;
        }
        // Escopeta del kit sin culata: el tubo donde iba montada se queda en una tapa corta (colgaba 11 cm pelado)
        if (pl.part.id === "k-platform-12ga-01" && spec.tweaks?.nostock) node.traverse((o) => {
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          m.geometry = m.geometry.clone(); const p = m.geometry.getAttribute("position");
          for (let k = 0; k < p.count; k++) { const x = p.getX(k); if (x < -0.152) p.setX(k, -0.152 + (x + 0.152) * 0.12); }
        });
        const role: PartRole = pl.role === "sight" ? "scope" : pl.role;
        add(node, role, { id: pl.part.id, label: kitLabel(pl.part.id), pack: "kit" } as AssetEntry, KIT_EXPLODE[pl.role] ?? [0, 0.6, 0]);
        if (pl.role === "scope") {
          kitOptic = node;
          // Mira del kit: la línea de mira pasa por el centro del cristal
          node.updateMatrixWorld(true);
          const lens = node.children.find((c) => /lens/i.test(c.name)) ?? node;
          const b = new THREE.Box3().setFromObject(lens); sightKit = (b.min.y + b.max.y) / 2;
          if (pl.part.lens) sightKit = node.localToWorld(new THREE.Vector3(...pl.part.lens)).y; // (centro de la abertura, ver LENS_Y_FIX)
          if (corta) sightKit -= acortaCuello(node);
        }
        // Guardamanos liso del kit, adaptado en vez de descartado: raíl superior, ranuras laterales y remate delantero
        if (pl.part.id === "k-handguard-556-01") dressHandguard(node);
      }
      // Culata y guardamanos por código sobre los sockets de la plataforma
      if (spec.tweaks?.pstock) add(buildStock(spec.tweaks.pstock), "stock", { id: `proc-stock-${spec.tweaks.pstock.kind}`, label: "Stock", pack: "proc" } as AssetEntry, [-1.2, 0, 0]);
      if (spec.tweaks?.pfront) add(buildFront(spec.tweaks.pfront).group, "front", { id: `proc-front-${spec.tweaks.pfront.kind}`, label: "Handguard", pack: "proc" } as AssetEntry, [1.1, 0.2, 0]);
      const kd = spec.tweaks?.device ? this.gen.kit.byId.get(spec.tweaks.device.id) : null;
      if (kd && spec.tweaks?.device) { const dev = await this.kitNode(kd); dev.scale.setScalar(DEVICE_SCALE(spec.type)); dev.position.set(spec.tweaks.device.at[0], spec.tweaks.device.at[1] + 0.002, 0); add(dev, "device", { id: kd.id, label: kitLabel(kd.id), pack: "kit" } as AssetEntry, [0.4, -1.1, 0]); }
      else if (spec.tweaks?.device?.id.startsWith("acc:")) {
        // Bípode propio (77b): en el primer socket Device libre del árbol (sin contar la pieza de dispositivo del kit, si la hubiera)
        const dev = await this.bipodNode(spec.tweaks.device.id);
        const zone = spec.tweaks.device.at;
        const free = kitPlacements(this.gen.kit, { ...spec, parts: spec.parts.filter((p) => p.role !== "device") });
        const host = free.placements.find((pl) => pl.part.sockets.Device?.length);
        const s = host?.part.sockets.Device![0];
        if (dev && host && s) { dev.position.set(host.pos[0] + s[0] * host.stretch, host.pos[1] + s[1] + 0.002, host.pos[2] + s[2]); add(dev, "device", { id: spec.tweaks.device.id, label: spec.tweaks.device.id, pack: "acc" } as AssetEntry, [0.6, -1.2, 0]); }
        else if (dev && zone[0]) { dev.position.set(zone[0], zone[1] + 0.002, 0); add(dev, "device", { id: spec.tweaks.device.id, label: spec.tweaks.device.id, pack: "acc" } as AssetEntry, [0.6, -1.2, 0]); }
      }
      // Mira del kit: su borde inferior real se apoya sobre el techo medido del arma (antes bastaba con que el centro
      // de la lente quedara sobre él, y la mitad baja del tubo quedaba dentro del cajón)
      if (kitOptic && sightKit !== null) {
        group.updateMatrixWorld(true);
        const ob = new THREE.Box3().setFromObject(kitOptic);
        if (!ob.isEmpty()) {
          const at = kitOptic.position.clone(); kitOptic.position.set(0, 0, 0); const { dy: riser, techo: top } = sienta(kitOptic, at, sightKit - at.y, ob.max.x); kitOptic.position.copy(at);
          if (Math.abs(riser) > 0.001) {
            kitOptic.position.y += riser; sightKit += riser;
            if (mounts.optic) mounts.optic.y += riser;
            if (riser > 0.002) {
              // Columna desde el apoyo real hasta el borde inferior de la óptica (si el techo de la franja está más alto,
              // la pieza no queda flotando): ancho = huella de la mira, fondo = techo medido bajo su centro
              const cx = (ob.min.x + ob.max.x) / 2, optBottom = ob.min.y + riser;
              const seat = topUnder(cx - 0.03, cx + 0.03), base = (Number.isFinite(seat) ? Math.min(top, seat) : top) - 0.002;
              const bh = Math.max(0.006, optBottom - base);
              const pie = footX(kitOptic, cx);
              const block = new THREE.Mesh(sightTower(pie[1] - pie[0], bh, 0.022), new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }));
              block.position.set((pie[0] + pie[1]) / 2, (optBottom + base) / 2, 0);
              add(block, "scope", { id: "riser", label: "Riser", pack: "proc" } as AssetEntry, [0, 1.2, 0]);
            }
          }
        }
      }
      if (mz) { muzzle = v3(mz); muzzleDiameter = spec.type === "shotgun" ? 0.026 : spec.type === "pistol" ? 0.014 : 0.018; }
      if (opticAt) mounts.optic = v3(opticAt); // socket de la mira del kit (con o sin óptica montada)
      // Sin dispositivo montado: la montura es el primer socket Device libre (del guardamanos o del cajón)
      if (!mounts.device) {
        const host = placements.find((pl) => pl.part.sockets.Device?.length);
        if (host) { const s = host.part.sockets.Device[0]; mounts.device = new THREE.Vector3(host.pos[0] + s[0] * host.stretch, host.pos[1] + s[1], host.pos[2] + s[2]); }
      }
      if (!mounts.muzzle && mz) mounts.muzzle = v3(mz);
      if (opticAt && spec.optic && !isKit(spec.optic)) { opticTarget = v3(opticAt); opticLength = spec.type === "pistol" ? 0.05 : 0.1; }
    } else if (spec.layout === "proc-long" && spec.tweaks?.long) {
      // Arma larga generada por código: malla del diseño, pieza a pieza con su rol (cajón, culata, cargador, corredera…)
      this.gen.ensureDesign(spec);
      // (con una boca montada, la de serie se quita: antes iban una detrás de otra)
      const dl = spec.tweaks.long, built = buildLong(spec.muzzle && dl.barrel.muzzle !== "none" ? { ...dl, barrel: { ...dl.barrel, muzzle: "none" } } : dl, { legendary: spec.rarity.id === "legendaria" });
      const EXP: Partial<Record<PartRole, [number, number, number]>> = { receiver: [0, 0, 0], stock: [-1.2, 0, 0], barrel: [1.5, 0, 0], front: [1, 0.25, 0], pump: [1, -0.4, 0], magazine: [0, -1.2, 0], grip: [-0.2, -1, 0], muzzle: [2, 0.3, 0], trigger: [-0.3, -0.6, 0], charging: [0.2, 0.8, 0], device: [0.6, -1, 0] };
      for (const p of built.parts) if (p.role !== "trigger") fuse(p.object); // (una malla por material y pieza)
      for (const p of built.parts) add(p.object, p.role, { id: `pl-${p.role}`, label: p.role, pack: "proc" } as AssetEntry, EXP[p.role] ?? [0, 0, 0]);
      muzzle = built.muzzle.clone(); muzzleDiameter = spec.tweaks.long.barrel.d;
      if (built.railAt) { opticTarget = built.railAt.clone(); opticLength = built.railLength; }
      sightKit = built.sightY; 
      // Bípode propio (77b): bajo el guardamanos, en su cara inferior, hacia su punta
      if (spec.tweaks.device?.id.startsWith("acc:")) {
        const dev = await this.bipodNode(spec.tweaks.device.id);
        const fr = built.parts.find((p) => p.role === "front") ?? built.parts.find((p) => p.role === "barrel");
        if (dev && fr) { const b = new THREE.Box3().setFromObject(fr.object); dev.position.set(b.min.x + (b.max.x - b.min.x) * 0.8, b.min.y + 0.002, 0); add(dev, "device", { id: spec.tweaks.device.id, label: spec.tweaks.device.id, pack: "acc" } as AssetEntry, [0.6, -1, 0]); }
      } else if (spec.tweaks.device) {
        const kp = this.gen.kit.byId.get(spec.tweaks.device.id), at = spec.tweaks.device.at; // (empuñaduras: bajo el guardamanos)
        if (kp) { const dev = await this.kitNode(kp); dev.scale.setScalar(DEVICE_SCALE(spec.type)); dev.position.set(at[0], at[1] + 0.002, 0); add(dev, "device", { id: kp.id, label: kitLabel(kp.id), pack: "kit" } as AssetEntry, [0.4, -1.1, 0]); }
      }
    } else if (spec.layout === "modular-pistol" && spec.tweaks?.pistol) {
      // Pistola modular generada por código: la malla sale del diseño (pistolmesh), pieza a pieza con su rol
      const hadStock = !!spec.tweaks.pstock;
      this.gen.ensureDesign(spec); // (partidas antiguas: diseño al formato actual)
      if (hadStock && !spec.tweaks.pstock) ensureGrip(spec); // (pierde la culata: el agarre de culata ya no vale)
      const tw = spec.tweaks!, rar = spec.rarity.id, built = buildPistol(tw.pistol!, { legendary: rar === "legendaria", rich: rar === "legendaria" || rar === "epica" });
      for (const p of built.parts) if (p.role !== "trigger") fuse(p.object); // (una malla por material y pieza)
      for (const p of built.parts) add(p.object, p.role, { id: `pp-${p.role}`, label: p.role, pack: "proc" } as AssetEntry, PP_EXPLODE[p.role] ?? [0, 0, 0]);
      muzzle = built.muzzle.clone(); muzzleDiameter = tw.pistol!.barrel.d;
      if (built.railAt) { opticTarget = built.railAt.clone(); opticLength = built.railLength; }
      sightKit = built.sightY;
      if (tw.pstock) add(culataPistola(tw.pstock, tw.pistol!), "stock", { id: `proc-stock-${tw.pstock.kind}`, label: "Stock", pack: "proc" } as AssetEntry, [-1.2, 0, 0]);
      const kd = tw.device ? this.gen.kit.byId.get(tw.device.id) : null;
      if (kd && tw.device) { const dev = await this.kitNode(kd); dev.scale.setScalar(DEVICE_SCALE(spec.type)); dev.position.set(tw.device.at[0], tw.device.at[1] + 0.002, 0); add(dev, "device", { id: kd.id, label: kitLabel(kd.id), pack: "kit" } as AssetEntry, [0.4, -1.1, 0]); }
    } else if (spec.layout === "modular-pistol") {
      const frameE = get(spec.parts.find((p) => p.role === "frame")!.from);
      const slideE = get(spec.parts.find((p) => p.role === "slide")!.from);
      const barrelE = get(spec.parts.find((p) => p.role === "barrel")!.from);
      const frame = await this.nodes(frameE, "frame");
      add(frame, "frame", frameE, [0, 0, 0]);
      // La corredera se apoya en el socket "slide" del armazón (donde iba la corredera original).
      const slide = await this.nodes(slideE, "slide");
      const slideOff = v3(frameE.sockets.slide!.pos).sub(v3(slideE.sockets.slide!.pos));
      slide.position.copy(slideOff);
      add(slide, "slide", slideE, [0, 1, 0]);
      // El cañón va en el socket "barrel" de la corredera, con longitud procedural.
      const barrel = await this.nodes(barrelE, "barrel");
      const src = barrelE.sockets.barrel!, dst = slideE.sockets.barrel!;
      const L = spec.barrelLength;
      barrel.scale.set(L, 1, 1);
      barrel.position.set(dst.pos[0] - src.pos[0] * L, dst.pos[1] - src.pos[1], 0).add(slideOff);
      add(barrel, "barrel", barrelE, [0.8, 1.6, 0]);
      muzzle = new THREE.Vector3(dst.pos[0] + (src.length ?? 0.04) * L, dst.pos[1], 0).add(slideOff);
      muzzleDiameter = (frameE.sockets.muzzle?.diameter ?? 0.03) * 0.6;
    } else {
      const bodyE = get(spec.parts[0].from);
      if (spec.layout === "modular-long") {
        // Cajón en el origen; culata, guardamanos y empuñadura (de otras armas de la familia) en sus juntas.
        const J = bodyE.joints!;
        const recv = await this.nodes(bodyE, "receiver");
        lomo(recv, bodyE.id, spec.seed, false);
        herrajes(recv, bodyE.id);
        if (bodyE.id === "x-k-mauler-b") placaLateral(recv);
        if (bodyE.id === "x-rev-h") ventanaYMartillo(recv, bodyE.id);
        add(recv, "receiver", bodyE, [0, 0, 0]);
        const tw = spec.tweaks ?? NO_TWEAKS;
        /** Anota lo que se ha acercado una pieza (mm, para los tests) y pone al día su sitio de reposo. */
        const glued = (role: PartRole, node: THREE.Object3D, g: number) => { if (!g) return; parts.find((p) => p.role === role && p.object === node)?.base.copy(node.position); ((group.userData.pegado ??= {}) as Record<string, number>)[role] = g * 1000; };
        // Cada pieza se escala a la sección de su junta y recibe su variación leve (largo, tamaño, ángulo).
        const attach = async (role: "stock" | "front" | "grip", joint: "rear" | "front" | "grip", face: "stockFace" | "frontFace" | "gripFace", explode: [number, number, number]) => {
          const donor = get(spec.parts.find((p) => p.role === role)!.from);
          const node = await this.nodes(donor, role);
          if (role === "grip") lomo(node, donor.id, spec.seed, true);
          if (role === "stock" && (bodyE.type === "shotgun" || bodyE.id === "x-k-mauler-b")) cantonera(node, donor.id);
          const sv = new THREE.Vector3(...pieceScale(bodyE, donor, role, tw));
          const k = sv.y;
          // Largo por zonas: solo se estira el tramo central; los extremos con detalle quedan intactos
          const prof = donor.profiles?.[role], fx = donor.joints![face].pos[0];
          const zone = !prof ? null : role === "stock" ? midZone(prof.x0, fx, tw.stock, 0.25, 0.2, true) : role === "front" && !soloPunta(donor) ? midZone(fx, prof.x1, tw.front, 0.15, 0.25) : null;
          if (zone) stretchNode(node, zone);
          node.scale.copy(sv);
          const anchor = v3(J[joint].pos);
          const own = donor === bodyE;
          if (role === "grip") {
            // La empuñadura gira un poco sobre su junta (la propia no se desplaza; la ajena se alinea por su cara)
            const pivot = new THREE.Group(); pivot.position.copy(anchor);
            if (own) { if (!(bodyE.type === "smg" && magInGrip(bodyE))) bendGrip(node, recv, anchor, tw.grip, tw.gripAngle); /* (con el cargador por dentro no se dobla: asomaba por detrás) */ node.scale.set(1, 1, 1); node.position.copy(anchor).negate(); pivot.add(node); add(pivot, role, donor, explode); return { donor, k: 1, node: pivot, sv: new THREE.Vector3(1, 1, 1), zone }; }
            pivot.rotation.z = tw.gripAngle;
            node.position.copy(v3(donor.joints![face].pos).multiply(sv).negate());
            const gb = donor.partBounds?.grip; if (gb) node.position.z = -((gb.min[2] + gb.max[2]) / 2) * sv.z;
            pivot.add(node); add(pivot, role, donor, explode);
            return { donor, k, node: pivot, sv, zone };
          }
          const fp = v3(donor.joints![face].pos);
          node.position.copy(own ? new THREE.Vector3(fp.x * (1 - sv.x), anchor.y * (1 - sv.y), 0) : anchor.sub(fp.multiply(sv)));
          // Pieza ajena descentrada de lado en su modelo de origen (p. ej. el guardamanos del M60): se lleva al eje del arma
          const pb = donor.partBounds?.[role];
          if (!own && pb) node.position.z = -((pb.min[2] + pb.max[2]) / 2) * sv.z;
          // Guardamanos ajeno a la altura del cañón (03/12, x-p5-esc1 con el de la x-k-falke-36): algunas juntas delanteras
          // están medidas por debajo del eje, y el ajeno, centrado en ellas, quedaba con su cañón 2–3 cm bajo el del arma
          // (escalón con el cajón, cañones dobles y punto de mira en un poste altísimo). Se lleva su boca a la altura de la
          // boca del arma base cuando el desfase pasa de 1,2 cm (como mucho 3,5 cm, en los dos sentidos).
          // (E31, 22/12) …pero solo si así la línea de arriba de la junta (el lomo del cajón y el del guardamanos, lo que se
          // ve en primera persona) queda más seguida. Con la boca alineada siempre, 404 de 890 frentes ajenos bajaban o
          // subían 1,2–3,5 cm sobre su junta y dejaban un escalón con el cajón (techo medio de 8,7 a 14,7 mm; empeoraba en
          // 236 y mejoraba en 48): el «AK866» y la mayoría de las piezas «mal integradas».
          if (role === "front" && !own && !slideFront(bodyE)) { // (la corredera entera va por su línea de apoyo: ni se sube a la boca ni se adelanta)
            const bocaY = (e: AssetEntry) => e.anchors?.["boca"]?.[1] ?? e.sockets.muzzle?.pos[1];
            const want = bocaY(bodyE), have = bocaY(donor);
            if (want != null && have != null) {
              const off = want - (node.position.y + have * sv.y);
              const bore = Math.abs(off) > 0.012 ? THREE.MathUtils.clamp(off, -0.035, 0.035) : 0, jx = J.front.pos[0];
              const jy = J.front.pos[1], step = (outer: boolean) => { const a = spineY(recv, jx, jy, -1, outer), b = spineY(node, jx, jy, 1, outer); return a === null || b === null ? null : b - a; };
              const solid = step(false), out = step(true); // (> 0: el guardamanos queda más alto que el cajón)
              let sh = bore;
              if (solid !== null && out !== null) {
                // El peor de los dos escalones, el del cuerpo macizo y el del perfil: se mueve solo si mejora (> 2 mm). Si ni
                // quieto ni con la boca alineada queda seguido, se prueba a igualar el lomo (también como mucho 3,5 cm)
                const cost = (d: number) => Math.max(Math.abs(solid + d), Math.abs(out + d)), top = THREE.MathUtils.clamp(-solid, -0.035, 0.035);
                sh = cost(bore) < cost(0) - 0.002 ? bore : 0; if (cost(sh) > 0.012 && cost(top) < cost(sh) - 0.002) sh = top;
              }
              if (sh) { node.position.y += sh; node.userData.boreShift = sh; }
            }
          }
          add(node, role, donor, explode);
          return { donor, k, node, sv, zone };
        };
        if (tw.pstock && !tw.nostock) {
          const st = buildStock(tw.pstock); add(st, "stock", { id: `proc-stock-${tw.pstock.kind}`, label: "Stock", pack: "proc" } as AssetEntry, [-1.2, 0, 0]);
          // (22/12: el cajón de pack está abierto por detrás y la culata por código no lo tapaba ni lo tocaba)
          group.updateMatrixWorld(true); const t = tapaTrasera(recv, J.rear.pos[0]); if (t) { add(t.g, "receiver", bodyE, [-0.4, 0, 0]); const d = t.x + 0.003 - tw.pstock.at[0]; if (d > 0.002 && d < 0.07) { st.position.x += d; glued("stock", st, d); } }
        }
        else if (bodyE.noStock) { /* sin ranura de culata */ }
        else if (!tw.nostock) {
          const st = await attach("stock", "rear", "stockFace", [-1.2, 0, 0]);
          if (!tw.fold && st.donor !== bodyE) glued("stock", st.node, glueX(st.node, recv, 1)); // (E35: pegada por la malla, no por su caja)
          if (tw.fold) {
            // Culata plegada: media vuelta sobre la junta, al costado del cajón
            const ax = J.rear.pos[0];
            st.node.rotation.y = Math.PI;
            st.node.position.x = 2 * ax - st.node.position.x;
            st.node.position.z = (bodyE.bounds.max[2] - bodyE.bounds.min[2]) * 0.5 + 0.012;
          }
        } else {
          // Sin culata: una placa trasera cierra el cajón
          const h = J.rear.size?.[0] ?? 0.04, w = (bodyE.bounds.max[2] - bodyE.bounds.min[2]) * 0.8;
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.012, h * 0.9, w), new THREE.MeshStandardMaterial({ name: "endplate" }));
          cap.position.set(J.rear.pos[0] - 0.005, J.rear.pos[1], 0);
          add(cap, "receiver", bodyE, [-0.5, 0, 0]);
        }
        let fr: Awaited<ReturnType<typeof attach>> | null = null;
        if (tw.pfront) {
          const pf = buildFront(tw.pfront);
          add(pf.group, "front", { id: `proc-front-${tw.pfront.kind}`, label: "Handguard", pack: "proc" } as AssetEntry, [1.1, 0.2, 0]);
          add(pf.barrel, "barrel", { id: "proc-barrel", label: "Barrel", pack: "proc" } as AssetEntry, [1.6, 0, 0]);
          muzzle = pf.muzzle; muzzleDiameter = tw.pfront.d;
        } else { fr = await attach("front", "front", "frontFace", [1.1, 0.2, 0]); if (fr.donor !== bodyE && !slideFront(bodyE)) glued("front", fr.node, glueX(fr.node, recv, -1, spec.type === "revolver" ? 0.02 : spec.type === "pistol" ? 0.008 : undefined)); }
        // (22/12) Donde el guardamanos o la culata no tienen la sección del cajón, una embocadura hace la transición: sin escalones secos
        if (spec.type !== "pistol" && spec.type !== "revolver") {
          group.updateMatrixWorld(true); const mag = bodyE.sockets.magazine, stk = parts.find((p) => p.role === "stock");
          const pone = (pieza: THREE.Object3D | undefined, jx: number, dir: 1 | -1, sitio: number, own: boolean) => { const e = pieza && embocadura(recv, pieza, jx, dir, { sitio, min: own ? 0.006 : 0.003 }); if (e) add(e, "receiver", bodyE, [dir * 0.5, 0, 0]); };
          if (fr) pone(fr.node, J.front.pos[0], 1, mag ? J.front.pos[0] - mag.pos[0] - (mag.size?.[0] ?? 0.03) / 2 - 0.006 : 0.02, fr.donor === bodyE);
          if (stk && !tw.fold && stk.from.pack !== "proc") pone(stk.object, J.rear.pos[0], -1, 0.012, stk.from === bodyE);
        }
        if (spec.parts.some((p) => p.role === "grip")) { const gp = await attach("grip", "grip", "gripFace", [0, -1, 0]); if (gp.donor !== bodyE && spec.type !== "pistol" && spec.type !== "revolver") {
          if (bodyE.id !== "x-subfusil-3") sinGuarda(gp.node); /* (ese cajón tiene gatillo pero no guardamonte: vale el prestado) */ glued("grip", gp.node, glueUp(gp.node, recv));
        } else if (gp.donor !== bodyE && spec.type === "revolver") glued("grip", gp.node, glueUp(gp.node, recv, 0.02)); }
        { const a = bodyE.anchors?.["raíl_superior"]; if (a) railTop = new THREE.Vector3(a[0], a[1], 0); }
        // Arma corta: la corredera (propia o ajena) puede tapar el raíl del armazón; la mira se apoya en lo más alto de verdad
        if (railTop && fr && (spec.type === "pistol" || spec.type === "revolver")) {
          fr.node.updateMatrixWorld(true); let top = -Infinity; const v = new THREE.Vector3(), x = railTop.x;
          fr.node.traverse((o) => { const q = (o as THREE.Mesh).geometry?.attributes?.position; if (!q) return; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q as THREE.BufferAttribute, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x - x) < 0.02 && v.y > top) top = v.y; } });
          if (top > railTop.y - 0.004) railTop.y = top;
        }
        if (fr?.donor.anchors?.["raíl_frontal"]) { const a = fr.donor.anchors["raíl_frontal"]; railFront = new THREE.Vector3(stretchX(a[0], fr.zone), a[1], 0).multiply(fr.sv).add(fr.node.position).setZ(0); }
        if (fr && fr.donor.sockets.muzzle) {
          const m = fr.donor.sockets.muzzle;
          muzzle = new THREE.Vector3(stretchX(m.pos[0], fr.zone), m.pos[1], m.pos[2]).multiply(fr.sv).add(fr.node.position);
          muzzleDiameter = (m.diameter ?? 0.02) * fr.k;
        }
      } else {
        const body = await this.nodes(bodyE, "body");
        // Tramo delantero (cañón) estirado por zonas; la boca y el cajón quedan intactos
        const prof = bodyE.profiles?.body;
        bodyZoneUsed = prof && spec.layout === "body" ? bodyZones(prof, spec.tweaks ?? NO_TWEAKS) : null;
        if (bodyZoneUsed) stretchNode(body, bodyZoneUsed);
        // Cortes del cuerpo para poner culata o guardamanos por código
        const twb = spec.tweaks ?? NO_TWEAKS;
        if (twb.cutFront != null || twb.cutRear != null) body.traverse((o) => {
          const m = o as THREE.Mesh; if (!m.isMesh) return;
          if (twb.cutFront != null) m.geometry = clipX(m.geometry, twb.cutFront, "below");
          if (twb.cutRear != null) m.geometry = clipX(m.geometry, twb.cutRear, "above");
        });
        add(body, "body", bodyE, [0, 0, 0]);
        if (twb.pstock) add(buildStock(pistolStockAt(spec, twb.pstock, prof)), "stock", { id: `proc-stock-${twb.pstock.kind}`, label: "Stock", pack: "proc" } as AssetEntry, [-1.2, 0, 0]);
        if (bodyE.sockets.muzzle) { const m = bodyE.sockets.muzzle; muzzle = new THREE.Vector3(stretchAll(m.pos[0], bodyZoneUsed), m.pos[1], m.pos[2]); muzzleDiameter = m.diameter ?? 0.03; }
        { const a = bodyE.anchors?.["raíl_superior"], b = bodyE.anchors?.["raíl_frontal"];
          if (a) railTop = new THREE.Vector3(stretchAll(a[0], bodyZoneUsed), a[1], 0);
          if (b) railFront = new THREE.Vector3(stretchAll(b[0], bodyZoneUsed), b[1], 0); }
        if (twb.pfront) {
          // Conjunto en la boca sin corte: se apoya donde acaba de verdad la malla del cuerpo (algunos modelos traen
          // medidas de relleno en el manifiesto y la malla es más corta): nada flotando
          let pfr = twb.pfront;
          if (twb.cutFront == null) {
            body.updateMatrixWorld(true);
            // Solo lo que se ve (el modelo puede traer piezas ocultas más largas)
            let bx = -Infinity; const v = new THREE.Vector3();
            body.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (v.x > bx) bx = v.x; } });
            if (pfr.at[0] > bx - 0.004) pfr = { ...pfr, at: [bx - 0.012, pfr.at[1]] };
          }
          const pf = buildFront(pfr);
          add(pf.group, "front", { id: `proc-front-${pfr.kind}`, label: "Handguard", pack: "proc" } as AssetEntry, [1.1, 0.2, 0]);
          add(pf.barrel, "barrel", { id: "proc-barrel", label: "Barrel", pack: "proc" } as AssetEntry, [1.6, 0, 0]);
          muzzle = pf.muzzle; muzzleDiameter = pfr.d;
        }
      }
      // Cargador: su parte superior encaja en el pozo del cuerpo; se escala al ancho del pozo original.
      const magPick = spec.parts.find((p) => p.role === "magazine");
      const tw2 = spec.tweaks ?? NO_TWEAKS;
      if (magPick && bodyE.sockets.magazine && tw2.drum) {
        // Cargador de tambor (pieza cilíndrica, como los reales) en el pozo
        const d = drumOf(bodyE);
        const drum = new THREE.Group();
        // (el tambor cuelga justo bajo la boca del brocal, y un cuello a la medida del pozo entra en él)
        const boca = bocaDelBrocal(parts.filter((p) => p.role === "receiver").map((p) => p.object), d.x, d.cuello[0], group), y = boca === null ? d.y : Math.min(d.y, boca - d.R + 0.003), alto = d.y + d.R + 0.012 - (y + d.R * 0.8);
        drum.add(drumMag(d.R, d.w, 0, "drum"), block(d.cuello[0], alto, d.cuello[1], 0, d.R * 0.8 + alto / 2, 0, "drum", 0.002));
        drum.position.set(d.x, y, 0);
        add(drum, "magazine", { id: "drum", label: "Drum", pack: "proc" } as AssetEntry, [0, -1.2, 0]);
      } else if (magPick && bodyE.sockets.magazine) {
        const magS = get(magPick.from), magE = magS.sockets.magazine ? magS : bodyE; // (partidas guardadas con un cargador que ya no existe: el suyo)
        const mag = await this.nodes(magE, "magazine");
        reconstruirCargador(mag, magE.id);
        if (magE.id === "x-rev-h") {
          const drum = mag.children[0] as THREE.Mesh;
          drum.geometry = tamborNuevo(magE.id);
        }
        const want = bodyE.sockets.magazine, have = magE.sockets.magazine!;
        const k = THREE.MathUtils.clamp((want.size?.[0] ?? 1) / (have.size?.[0] ?? 1), 0.6, 1.6);
        // cargador alargado: crece hacia abajo desde el pozo (con el tope de alto del tipo, igual que la silueta)
        const mb = magE.partBounds?.magazine, magH = mb ? mb.max[1] - mb.min[1] : magE.bounds.max[1] - magE.bounds.min[1];
        let ky = magScaleCap(spec.type, magH, k * (tw2.magLen ?? 1)); if (magE.id !== bodyE.id) ky = magAjenoCap(bodyE.type, magH, ky);
        // (E31) Grosor del cargador ajeno: entre ×0,7 y ×1,35 del cargador propio del cajón (como culata y guardamanos,
        // ver `pieceScale`): escalado solo por el largo del pozo, uno grueso asomaba por los costados del cajón
        let kz = k; const omb = bodyE.partBounds?.magazine;
        if (omb && mb && magE.id !== bodyE.id) { const r = (omb.max[2] - omb.min[2]) / Math.max(1e-4, mb.max[2] - mb.min[2]); kz = THREE.MathUtils.clamp(THREE.MathUtils.clamp(k, r * 0.7, r), 0.5, 1.6); } // (nunca más grueso que el propio: con ×1,35 atravesaba el brocal)
        // (E37) Cargador de otra arma con el mismo pozo: algo más fino que el propio, que si no traspasa la pared del pozo
        if (omb && mb && magE.id !== bodyE.id && bodyE.pozo && bodyE.pozo === magE.pozo) kz = Math.min(kz, (0.82 * (omb.max[2] - omb.min[2])) / Math.max(1e-4, mb.max[2] - mb.min[2]));
        mag.scale.set(k, ky, kz);
        mag.position.copy(v3(want.pos).sub(v3(have.pos).multiply(new THREE.Vector3(k, ky, kz))));
        if (magE.id !== bodyE.id) encajarCargador(mag, await this.nodes(bodyE, "magazine"), parts.map((p) => p.object), group);
        add(mag, "magazine", magE, [0, -1.2, 0]);
      }
      // Detalles añadidos: raíl superior y accesorio real del pack modular bajo el guardamanos
      if (tw2.rail) {
        const [x0, x1r, y] = tw2.rail;
        // (auditoría 4c, 04/12: el raíl va a la altura del lomo del cajón de punta a punta y, sobre un frente prestado
        //  más bajo, quedaba en el aire hasta 2,8 cm: se recorta al tramo que apoya de verdad —superficie a ±4 mm— y,
        //  si al recortarlo queda en menos de 5 cm, no se pone)
        group.updateMatrixWorld(true);
        const sol: THREE.Object3D[] = parts.filter((p) => !["magazine", "muzzle", "scope", "accessory", "device", "charging"].includes(p.role)).map((p) => p.object);
        const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
        const surf = (x: number) => { let top = -Infinity; for (const z of [0, -0.006, 0.006]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        // (solo corta donde el raíl queda en el aire —superficie más de 4 mm por debajo— dos muestras seguidas: una
        //  ventana de expulsión no lo corta; donde la superficie queda por encima, el raíl no se ve y se deja)
        let x1 = x0, miss = 0;
        for (let x = x0 + 0.005; x <= x1r; x += 0.01) { if (surf(x) < y - 0.004) { if (++miss >= 2) break; } else { miss = 0; x1 = Math.min(x1r, x + 0.005); } }
        const L = x1 - x0;
        if (x1 >= x1r - 0.006 || L >= 0.05) { // (un raíl que no se ha recortado se queda aunque sea corto)
        const rail = new THREE.Group();
        const baseM = new THREE.Mesh(new THREE.BoxGeometry(L, 0.007, 0.021), new THREE.MeshStandardMaterial({ name: "rail" })); baseM.position.set(L / 2, 0.0035, 0); rail.add(baseM);
        for (let x = 0.004; x < L - 0.003; x += 0.01) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.021), new THREE.MeshStandardMaterial({ name: "rail" })); t.position.set(x + 0.0025, 0.009, 0); rail.add(t); }
        rail.position.set(x0, y - 0.001, 0);
        add(rail, "scope", { id: "rail", label: "Rail", pack: "proc" } as AssetEntry, [0, 0.8, 0]);
        }
      }
      if (tw2.device) {
        const kp = this.gen.kit.byId.get(tw2.device.id);
        if (kp) { const dev = await this.kitNode(kp); dev.scale.setScalar(DEVICE_SCALE(spec.type)); dev.position.set(tw2.device.at[0], tw2.device.at[1] + 0.002, 0); add(dev, "device", { id: kp.id, label: kitLabel(kp.id), pack: "kit" } as AssetEntry, [0.4, -1.1, 0]); }
        else {
          // Bípode propio (77b): mismo ancla bajo el guardamanos que la pieza del kit
          const dev = await this.bipodNode(tw2.device.id);
          if (dev) { dev.position.set(tw2.device.at[0], tw2.device.at[1] + 0.002, 0); add(dev, "device", { id: tw2.device.id, label: tw2.device.id, pack: "acc" } as AssetEntry, [0.6, -1.2, 0]); }
        }
      }
      // Bípode del pack del usuario: origen en su cara superior, patas desplegadas hacia −Y (tamaño real)
      if (tw2.bipod) {
        const kp = this.gen.kit.byId.get(tw2.bipod.id);
        if (kp) { const bp = await this.kitNode(kp); let by = tw2.bipod.at[1];
          // Se apoya en lo más bajo que hay de verdad sobre él (la silueta medida puede contar otra pieza y lo dejaba colgando)
          const rc = new THREE.Raycaster(new THREE.Vector3(tw2.bipod.at[0], by - 0.2, 0), new THREE.Vector3(0, 1, 0)); group.updateMatrixWorld(true);
          const hit = rc.intersectObject(group, true)[0]; if (hit && Math.abs(hit.point.y - by) > 0.004) by = hit.point.y;
          if (hit) { bp.position.set(tw2.bipod.at[0], by + 0.002, 0); add(bp, "device", { id: kp.id, label: kitLabel(kp.id), pack: "kit" } as AssetEntry, [0.6, -1.2, 0]); } }
      }
      if (bodyE.sockets.optic) { opticTarget = v3(bodyE.sockets.optic.pos); opticLength = bodyE.sockets.optic.size?.[0] ?? 0; }
      else if (bodyE.sockets.rail) { opticTarget = v3(bodyE.sockets.rail.pos); opticLength = bodyE.sockets.rail.length ?? 0.1; }
      // Packs del usuario: la óptica se apoya en su raíl_superior real (con la mira decorativa oculta no queda en el aire)
      if (railTop && bodyE.pack === "kit39") { opticTarget = railTop.clone(); opticLength ||= 0.1; }
    }
    let sight: number | null = sightKit, zoom = isKit(spec.optic) ? accessory(spec.optic)?.zoom ?? 1 : 1;
    await respira();
    // Montura de la óptica en armas despiezadas o enteras: el socket o raíl donde se apoya (antes del elevador)
    if (!mounts.optic && opticTarget) mounts.optic = opticTarget.clone();

    // Mira: la propia del arma o una de otra arma/accesorio, apoyada en el socket "optic" o en la parte superior.
    const optAcc = accessory(spec.optic);
    let ironRearX: number | null = null;
    // (auditoría 4c: las largas por código de lomo liso no traen alza ni punto, y en el bullpup la banda del cañón queda
    //  por debajo del cajón —Lynx 9: se apuntaba por encima de un lomo vacío—; esas también montan las de serie)
    // Miras de hierro de serie: un arma larga sin mira (ni accesorio ni la propia del modelo) monta las de su era en el
    // raíl, para apuntar a través de ellas en vez de con un simple zoom. No cuentan como accesorio (no cambian el arma).
    const handgunT = spec.type === "pistol" || spec.type === "revolver";
    // (23/12: las ametralladoras, bullpups y demás largas por código —todas menos las escopetas, que traen las suyas— también:
    //  con raíl, asa o alza tallada se apuntaba por el lomo, sin alza ni punto que mirar)
    const procIron = !spec.optic && spec.layout === "proc-long";
    // (28/12, petición del usuario: todas las armas llevan miras, también las cortas, las escopetas y las del kit; uno de los
    //  diez juegos de su clase —hierros.ts—, según su época y su semilla. Las que traía el modelo se extraen.)
    const defaultIron = !spec.optic ? hierroDe(claseHierro(spec), spec.era, spec.seed) : undefined;
    await respira();
    const ironSet = isIron(spec.optic) ? HIERROS.find((j) => `iron:${j.id}` === spec.optic) ?? this.gen.manifest.iron?.find((j) => `iron:${j.id}` === spec.optic) : defaultIron;
    const mias = esHierroPropio(ironSet?.id);
    // (armas sin anclajes de raíl: se buscan en el lomo del arma, el alza sobre el cajón y el punto cerca de la boca)
    // Largas por código: el alza sobre la empuñadura (bullpup) o en la zaga del cajón, y el punto donde acaba el lomo alto
    // (asa, raíl o guardamanos). Si el cargador va encima (plato o peine), el alza detrás de él y el punto delante.
    /** Miras a un lado (Z): con peine alto encima del cajón (tipo Bren), sobre un brazo a la izquierda, como en la real. */ let miraZ = 0;
    if (ironSet && procIron) {
      group.updateMatrixWorld(true);
      const solids: THREE.Object3D[] = parts.filter((p) => ["receiver", "front", "barrel", "pump"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
      const topAt = (x: number) => { let top = -Infinity; for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
      const d = spec.tweaks!.long!, bx = (r: string) => { const b = new THREE.Box3(); for (const p of parts) if (p.role === r) b.expandByObject(p.object); return b; };
      const rec = bx("receiver"), mag = bx("magazine"), fr = bx("front"), arriba = !mag.isEmpty() && mag.max.y > rec.max.y + 0.012;
      let xr = d.family === "bullpup" ? d.grip.x - 0.01 : rec.min.x + 0.045;
      if (arriba && mag.min.x - 0.02 < xr + 0.02) xr = Math.max(rec.min.x + 0.012, mag.min.x - 0.03);
      // (con asa, las dos en su lomo, una en cada punta, como en un bullpup militar)
      let xAsa: number | null = null;
      if (d.top === "handle" && !arriba) {
        const L: [number, number][] = []; for (let x = rec.min.x; x < Math.max(rec.max.x, fr.max.x); x += 0.004) L.push([x, topAt(x)]);
        const H = Math.max(...L.map((q) => q[1])), m = L.filter((q) => q[1] > H - 0.004); if (m.length > 1 && m[m.length - 1][0] - m[0][0] > 0.12) { xr = m[0][0] + 0.01; xAsa = m[m.length - 1][0] - 0.01; }
      }
      const min = Math.max(xr + (xAsa === null ? 0.18 : 0.08), arriba ? mag.max.x + 0.02 : -Infinity), xf0 = xAsa ?? Math.max(min, Math.max(rec.max.x, fr.isEmpty() ? -Infinity : fr.max.x) - 0.018);
      // (el punto, en lo más adelantado que no baje más de 11 mm del lomo del alza: si no, queda en lo alto de un poste)
      const yr = topAt(xr); let xf = xf0; while (xf > min && !(topAt(xf) > yr - 0.011)) xf -= 0.006;
      if (!(topAt(xf) > yr - 0.011)) xf = xf0;
      if (d.feed.kind === "topbox" && arriba) {
        miraZ = -(Math.max(-mag.min.z, 0.016) + 0.017);
        for (const [x, y] of [[xr, yr], [xf, topAt(xf)]]) {
          if (!Number.isFinite(y)) continue;
          const arm = new THREE.Mesh(sightTower(0.03, 0.009, -miraZ + 0.018), new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }));
          arm.position.set(x, y - 0.0044, miraZ / 2); add(arm, "scope", { id: "riser", label: "Riser", pack: "proc" } as AssetEntry, [0, 1.2, 0]);
        }
      }
      const yf = topAt(xf); if (Number.isFinite(yr) && Number.isFinite(yf)) { railTop = new THREE.Vector3(xr, yr, 0); railFront = new THREE.Vector3(xf, yf, 0); }
    }
    if (ironSet && (!railTop || !railFront) && !(mias && handgunT)) {
      group.updateMatrixWorld(true);
      const bb = new THREE.Box3(); for (const p of parts) if (p.role !== "magazine" && p.role !== "muzzle") bb.union(new THREE.Box3().setFromObject(p.object));
      if (!bb.isEmpty()) {
        const L = bb.max.x - bb.min.x, v = new THREE.Vector3(), rcT = new THREE.Raycaster(), dnT = new THREE.Vector3(0, -1, 0), solT: THREE.Object3D[] = parts.filter((p) => !["magazine", "muzzle", "scope"].includes(p.role)).map((p) => p.object);
        const topAt = (x: number) => { let top = -Infinity; for (const p of parts) if (p.role !== "magazine" && p.role !== "muzzle" && p.role !== "scope") p.object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (Math.abs(v.x - x) < 0.015 && Math.abs(v.z) < 0.025 && v.y > top) top = v.y; } });
          // (y con un rayo: los modelos de pocos polígonos no tienen vértices en esa franja y se quedaban sin miras —rifle:16—)
          if (spec.type !== "shotgun") for (const z of [0, -0.006, 0.006]) { rcT.set(new THREE.Vector3(x, 1, z), dnT); const h = rcT.intersectObjects(solT, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; }
          return top; };
        const xr = bb.min.x + L * 0.5, xf = bb.max.x - L * 0.06, yr = topAt(xr), yf = topAt(xf);
        if (Number.isFinite(yr) && Number.isFinite(yf)) { railTop = railTop ?? new THREE.Vector3(xr, yr, 0); railFront = railFront ?? new THREE.Vector3(xf, yf, 0); }
      }
    }
    // Ancla del alza en la cola del cajón, más baja que su lomo (tundra-7: sobre la muñeca, en un poste): se asienta en el lomo
    if (ironSet && railTop && railFront && spec.layout === "modular-long" && spec.type !== "shotgun") {
      group.updateMatrixWorld(true);
      const rs: THREE.Object3D[] = parts.filter((p) => p.role === "receiver").map((p) => p.object), b = new THREE.Box3(), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0); for (const o of rs) b.expandByObject(o);
      const topAt = (x: number) => { let top = -Infinity; for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(rs, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
      const x = b.min.x + (b.max.x - b.min.x) * 0.4, y = b.isEmpty() ? -Infinity : topAt(x);
      if (railTop.x < b.min.x + (b.max.x - b.min.x) * 0.2 && y > railTop.y + 0.012) railTop = new THREE.Vector3(x, y, 0);
    }
    await respira();
    if (ironSet && mias && REAR_IN_BODY.has(spec.parts[0].from)) { group.updateMatrixWorld(true); for (const p of parts) if (p.role === "receiver") extraeAlzaLarga(p.object); }
    // Armas cortas: alza en la zaga de la corredera (o del puente) y punto cerca de la boca, a la misma altura
    let corto = false;
    if (ironSet && mias && handgunT) {
      group.updateMatrixWorld(true); const cor = spec.type === "pistol" && parts.some((p) => p.role === "slide");
      const sol = parts.filter((p) => (cor ? p.role === "slide" : ["receiver", "frame", "body", "front", "barrel"].includes(p.role))).map((p) => p.object);
      const q = apoyosCorta(sol, muzzle?.x ?? Infinity, spec.type === "revolver");
      if (q) {
        const h = ironSet.rear.h, line = Math.max(q.yr, q.yf, q.alto - h + 0.0035) + h, from = { id: spec.optic ?? `iron:${ironSet.id}`, label: ironSet.name, pack: "iron" } as AssetEntry;
        const rear = await this.ironNode(ironSet.rear.file, line - q.yr - h, 0), front = await this.ironNode(ironSet.front.file, line - q.yf - h, 0);
        rear.position.set(q.xr, q.yr, 0); front.position.set(q.xf, q.yf, 0); rear.userData.ironRear = "propia";
        add(rear, "scope", from, [0, 1.4, 0]); add(front, "scope", from, [0.6, 1.2, 0]); ironRearX = q.xr + ironSet.rear.lens[0]; sight = line; corto = true;
      }
    }
    if (corto) { /* (ya montadas) */ } else if (ironSet && railTop && railFront) {
      // Miras de hierro: alza en raíl_superior y punto en raíl_frontal, con los alzadores a la altura que deja la línea
      // centro_lente → punta paralela al cañón (si se sale del rango, al máximo)
      // (si no cabe en el rango de los alzadores, el punto de mira sube lo que haga falta —hasta 10 cm— para quedar en la
      // línea del alza; antes se ponían los dos al máximo y el punto quedaba centímetros por debajo de la línea de mira)
      const risers = (rt: THREE.Vector3, rf: THREE.Vector3): [number, number] => ironRisers(ironSet, rt.y, rf.y) ?? (() => {
        const d = (rt.y + ironSet.riser.min + ironSet.rear.h) - (rf.y + ironSet.riser.min + ironSet.front.h);
        return d > 0 ? [ironSet.riser.min, Math.min(0.1, ironSet.riser.min + d)] : [Math.min(0.1, ironSet.riser.min - d), ironSet.riser.min];
      })();
      // Ancla sin nada debajo (23/12: el cañón sustituto corto recorta el frente más abajo, con el punto ya puesto, y lo dejaba flotando
      // a 3-9 cm de la boca —smg:346, smg:356, smg:8297—): retrocede al sitio más adelantado con apoyo llano; mejor si no queda muy por debajo del alza.
      {
        group.updateMatrixWorld(true);
        const corte = muzzle ? muzzle.x - (accessory(spec.muzzle)?.barrel?.trim ?? -1) : Infinity;
        const sol: THREE.Object3D[] = parts.filter((p) => ["receiver", "front", "barrel", "pump", "body"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
        const topAt = (x: number) => { let top = -Infinity; if (x > corte) return top; for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        if (!Number.isFinite(topAt(railFront.x))) {
          let alto: THREE.Vector3 | null = null, otro: THREE.Vector3 | null = null;
          for (let x = railFront.x - 0.004; x > railTop.x + 0.025 && !alto; x -= 0.004) {
            const T = [-0.012, 0, 0.012].map((d) => topAt(x + d)), y = Math.max(...T);
            if (!(y - Math.min(...T) < 0.0045)) continue;
            if (y > railTop.y - 0.025) alto = new THREE.Vector3(x, y, 0); else otro ??= new THREE.Vector3(x, y, 0);
          }
          railFront = alto ?? otro ?? railFront;
        }
      }
      // Frente con silenciador integrado (x-mp9) en otro cajón (23/12, smg:401): el punto iba en un poste encima del tubo, lejos y más
      // bajo que el alza. Va a lo más adelantado del cajón que quede a la altura del alza (≥ 8 cm entre los dos).
      if (spec.layout === "modular-long" && spec.parts.some((p) => p.role === "front" && p.from === "x-mp9") && railTop.y - railFront.y > 0.012) {
        group.updateMatrixWorld(true); const sol: THREE.Object3D[] = parts.filter((p) => p.role === "receiver").map((p) => p.object), b = new THREE.Box3(), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0); for (const o of sol) b.expandByObject(o);
        const topAt = (x: number) => { let top = -Infinity; for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        for (let x = b.max.x - 0.012; x > railTop.x + 0.08; x -= 0.004) { const T = [-0.01, 0, 0.01].map((d) => topAt(x + d)); if (Math.max(...T) > railTop.y - 0.008 && Math.max(...T) - Math.min(...T) < 0.0045) { railFront = new THREE.Vector3(x, Math.max(...T), 0); break; } }
      }
      // Alza casi pegada al punto (23/12: ak12, smg-s y smg45 con un frente corto, 45 a 80 mm entre las dos): se retrasa por el
      // mismo lomo, sin salir del cajón, hasta dejar 20 cm.
      if (spec.layout === "modular-long" && railFront.x - railTop.x < 0.16) {
        group.updateMatrixWorld(true); const sol: THREE.Object3D[] = parts.filter((p) => p.role === "receiver").map((p) => p.object), b = new THREE.Box3(), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0); for (const o of sol) b.expandByObject(o);
        const topAt = (x: number) => { let top = -Infinity; for (const z of [0, -0.006, 0.006]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        let mejor: THREE.Vector3 | null = null;
        for (let x = railTop.x - 0.01; x > Math.max(b.min.x + 0.05, railFront.x - 0.2); x -= 0.005) { const T = [-0.014, 0, 0.014].map((d) => topAt(x + d)); if (Math.abs(T[1] - railTop.y) < 0.012 && Math.max(...T) - Math.min(...T) < 0.0045) mejor = new THREE.Vector3(x, Math.max(...T), 0); }
        if (mejor) railTop = mejor;
      }
      // Punto fundido en el guardamanos (torre, orejas): se rebaja hasta lo que tiene al lado y en su sitio va el nuestro
      if (mias && spec.layout === "modular-long" && spec.type !== "shotgun") {
        group.updateMatrixWorld(true); const sol: THREE.Object3D[] = parts.filter((p) => ["receiver", "front", "barrel", "pump"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
        const at = (x: number) => { let top = -Infinity; for (const z of [0, -0.004, 0.004]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        const T: [number, number][] = []; for (let x = railTop.x; x < (muzzle?.x ?? railTop.x) + 0.01; x += 0.003) T.push([x, at(x)]);
        const hi = T.filter((q) => q[0] > railTop!.x + 0.12).reduce((a, b) => (b[1] > a[1] ? b : a), [0, -Infinity] as [number, number]);
        const lado = T.filter((q) => { const d = Math.abs(q[0] - hi[0]); return d > 0.026 && d < 0.05 && Number.isFinite(q[1]); }).map((q) => q[1]), resto = Math.max(...T.filter((q) => Math.abs(q[0] - hi[0]) > 0.04).map((q) => q[1]));
        if (lado.length && Number.isFinite(hi[1]) && hi[1] > resto + 0.006) {
          const y = Math.max(...lado); rebaja(sol, hi[0] - 0.03, hi[0] + 0.03, y, hi[1] + 0.02); group.updateMatrixWorld(true);
          if (Math.abs(railFront.x - hi[0]) < 0.03) railFront = new THREE.Vector3(railFront.x, y, 0);
        }
      }
      let [ar, af] = risers(railTop, railFront);
      // Punto de mira sobre lo que haya de verdad (auditoría 4c, 04/12): el ancla raíl_frontal es la del frente original
      // del cajón; con un frente prestado más bajo el poste flotaba 1,4–2,4 cm (helvet-9 con evo3, vectra-8 con
      // shotgun-1). Se asienta en la superficie medida con un rayo si se separa más de 3 mm (y menos de 8 cm).
      {
        group.updateMatrixWorld(true);
        const sol: THREE.Object3D[] = parts.filter((p) => !["magazine", "muzzle", "scope", "accessory", "device", "charging"].includes(p.role)).map((p) => p.object);
        const rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0); let top = -Infinity;
        for (const z of [0, -0.006, 0.006]) { rc.set(new THREE.Vector3(railFront.x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; }
        if (Number.isFinite(top) && Math.abs(top - railFront.y) > 0.003 && Math.abs(top - railFront.y) < 0.08) { railFront = new THREE.Vector3(railFront.x, top, 0); [ar, af] = risers(railTop, railFront); }
      }
      // Punto de mira en un poste altísimo (03/12, escopeta x-p5-esc1: el anclaje del guardamanos ajeno caía sobre el
      // cañón fino, muy por debajo del alza, y el poste crecía hasta 10 cm encima del apagallamas): se retrasa por el
      // lomo hasta el punto más adelantado que esté lo bastante alto para que el poste quede corto, sin acercarse a
      // menos de 18 cm del alza (radio de mira mínimo).
      if (af - ironSet.riser.min > 0.03) {
        group.updateMatrixWorld(true);
        const need = railFront.y + (af - ironSet.riser.min) - 0.02;
        // (rayo vertical desde arriba: las piezas de pocos polígonos no tienen vértices a mitad de tramo y el lomo «no estaba»)
        const solids: THREE.Object3D[] = parts.filter((p) => !["magazine", "muzzle", "scope", "accessory", "device", "charging"].includes(p.role)).map((p) => p.object);
        const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
        const topAt = (x: number) => { let top = -Infinity; for (const z of [0, -0.006, 0.006]) { ray.set(new THREE.Vector3(x, 1, z), down); const h = ray.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        // (si ningún punto llega, el más adelantado de lo más alto del tramo: el final del guardamanos, no el cañón)
        const samples: [number, number][] = [];
        for (let x = railFront.x - 0.01; x > railTop.x + 0.18; x -= 0.01) samples.push([x, topAt(x)]);
        const hi = Math.max(...samples.map((q) => q[1]));
        const pick = samples.find((q) => q[1] >= need) ?? samples.find((q) => q[1] >= hi - 0.006);
        if (pick && pick[1] > railFront.y + 0.01) { railFront = new THREE.Vector3(pick[0], pick[1], 0); [ar, af] = risers(railTop, railFront); }
      }
      // Si el cajón, la culata o una tapa asoman por encima de la línea de mira en el tramo que va del ojo a la boca, al
      // apuntar tapan la vista (nota del usuario: la tapa del cajón de la 799A ocupaba media pantalla): se suben los dos
      // alzadores lo mismo (la línea sigue paralela al cañón) hasta dejar la línea 4 mm por encima de lo más alto de esa
      // franja. Antes solo se miraban 22 cm detrás del alza —donde va el ojo—; las tapas, asas y visores de delante
      // quedaban fuera y podían tapar el punto de mira.
      {
        const xr = railTop.x + ironSet.rear.lens[0], x0 = xr - (procIron ? 0.17 : 0.22), x1 = Math.max(xr, muzzle?.x ?? xr);
        let top = -Infinity, cerca = -Infinity; const v = new THREE.Vector3(); // (22 cm detrás: cajones altos en bullpups)
        group.updateMatrixWorld(true);
        for (const p of parts) if (p.role !== "scope" && p.role !== "muzzle" && (p.role !== "magazine" || procIron)) p.object.traverse((o) => {
          const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (v.x > x0 && v.x < x1 && Math.abs(v.z - miraZ) < (miraZ ? 0.013 : 0.02)) { if (v.y > top) top = v.y; if (v.x < xr && v.y > cerca) cerca = v.y; } }
        });
        // (15/12: los vértices no ven las caras grandes de los modelos de pocos polígonos —un cajón con esquinas en
        //  z = ±3 cm deja la cara superior fuera de la franja—; se remata con rayos hacia abajo en la franja de la mira)
        {
          const solids: THREE.Object3D[] = parts.filter((p) => !["scope", "muzzle", ...(procIron ? [] : ["magazine"])].includes(p.role)).map((p) => p.object);
          const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
          for (let x = Math.max(x0, railTop.x); x <= x1; x += 0.004) for (const z of [0, -0.006, 0.006]) {
            ray.set(new THREE.Vector3(x, (top === -Infinity ? railTop.y : top) + 0.03, z + miraZ), down);
            const h = ray.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh);
            if (h && h.point.y > top) top = h.point.y;
          }
          for (let x = xr - 0.165; x <= xr; x += 0.008) { ray.set(new THREE.Vector3(x, 1, miraZ), down); const h = ray.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > cerca) cerca = h.point.y; }
        }
        // (23/12: el cajón que queda entre el ojo y el alza, a 14 mm: a 4 mm llenaba la mitad baja de la pantalla y el plano
        //  cercano lo cortaba en hueco —sniper:52, bullpup:17—)
        const lift = Math.max(0, Math.max(top + (procIron ? 0.014 : 0.004), cerca + (spec.type === "shotgun" ? 0.022 : 0.014)) - (railTop.y + ar + ironSet.rear.h));
        if (lift > 0) { ar = Math.min(ironSet.riser.max + 0.06, ar + lift); af = Math.min(ironSet.riser.max + 0.06, af + lift); }
      }
      // Punto de mira propio del guardamanos (torre tipo A2, orejas de un subfusil): si sobresale lo bastante, se apunta por él
      // y no se monta otro delante (rifle:30 llevaba dos); el alza sube o baja hasta esa altura.
      let propio = false;
      if (!mias && spec.layout === "modular-long" && spec.type !== "shotgun") {
        const solids: THREE.Object3D[] = parts.filter((p) => ["receiver", "front", "barrel", "pump"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
        const xr = railTop.x + ironSet.rear.lens[0], T: [number, number][] = []; let cerca = -Infinity;
        const at = (x: number) => { let top = -Infinity; for (const z of [0, -0.004, 0.004]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        for (let x = xr - 0.16; x < (muzzle?.x ?? xr) + 0.01; x += 0.003) { const y = at(x); if (x < xr) cerca = Math.max(cerca, y); T.push([x, y]); }
        const hi = T.filter((q) => q[0] > xr + 0.14).reduce((a, b) => (b[1] > a[1] ? b : a), [0, -Infinity] as [number, number]);
        const ancho = T.filter((q) => q[1] > hi[1] - 0.01 && q[0] > xr), resto = Math.max(...T.filter((q) => Math.abs(q[0] - hi[0]) > 0.04).map((q) => q[1]));
        const a2 = hi[1] + 0.0005 - railTop.y - ironSet.rear.h;
        if (Number.isFinite(hi[1]) && ancho.length * 0.003 < 0.045 && ancho.every((q) => Math.abs(q[0] - hi[0]) < 0.045) && hi[1] > resto + 0.006 && hi[1] > cerca + 0.01 && a2 >= ironSet.riser.min - 0.001 && a2 < 0.05) { propio = true; ar = Math.max(ironSet.riser.min, a2); }
      }
      // La línea de mira (y la punta del punto de mira) la fijan los datos del alza; el hueco real del alza puede
      // quedar unos milímetros por debajo porque el modelo no estira el cabezal igual que su `centro_lente`. Al
      // apuntar, el ojo iba por el centro_lente y el agujero salía bajo el punto de mira (nota del usuario: «hay
      // que alinear la mira»): se sube el alza (se estira su alzador) lo justo para que el hueco quede en la línea.
      let lineY = railTop.y + ar + ironSet.rear.h;
      // (las nuestras se asientan en la superficie real bajo su pie: el ancla del modelo quedaba 4-7 mm por encima en algunos)
      if (mias && !miraZ) {
        group.updateMatrixWorld(true); const sol: THREE.Object3D[] = parts.filter((p) => !["magazine", "muzzle", "scope", "accessory", "device", "charging"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
        const pie1 = (x: number) => { let top = -Infinity; for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        const pie = (x: number) => { let top = -Infinity; for (const d of [-0.008, 0, 0.008]) for (const z of [0, -0.005, 0.005]) { rc.set(new THREE.Vector3(x + d, 1, z), dn); const h = rc.intersectObjects(sol, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } return top; };
        // (en el canto de un asa o de un raíl, medio pie quedaba volando: se mete unos milímetros hacia dentro)
        const centra = (x: number, d: number) => { for (const k of [0, 1, 2, 3, 4]) { const c = [-0.005, 0.005].map((q) => Math.max(pie1(x + d * k + q - 0.0018), pie1(x + d * k + q + 0.0018))); if (Math.min(...c) > pie(x + d * k) - 0.003) return x + d * k; } return x; };
        const xt = centra(railTop.x, 0.005), xf = centra(railFront.x, -0.005); railTop = new THREE.Vector3(xt, railTop.y, 0); railFront = new THREE.Vector3(xf, railFront.y, 0);
        const yt = pie(xt), yf = pie(xf);
        if (Math.abs(yt - railTop.y) < 0.03) railTop = new THREE.Vector3(railTop.x, yt, 0);
        if (Math.abs(yf - railFront.y) < 0.03) railFront = new THREE.Vector3(railFront.x, yf, 0);
        lineY = Math.max(lineY, railTop.y + ironSet.rear.h, railFront.y + ironSet.front.h); ar = lineY - railTop.y - ironSet.rear.h;
      }
      let rear = await this.ironNode(ironSet.rear.file, ar, ironSet.riser.glb);
      if (mias) af = lineY - railFront.y - ironSet.front.h;
      else for (let it = 0; it < 3; it++) {
        const hole = apertureCenter(rear);
        if (hole === null) break;
        const d = lineY - (railTop.y + hole);
        if (Math.abs(d) < 0.0015) break;
        ar = Math.min(ironSet.riser.max + 0.08, ar + d);
        rear = await this.ironNode(ironSet.rear.file, ar, ironSet.riser.glb);
      }
      const front = await this.ironNode(ironSet.front.file, af, ironSet.riser.glb);
      const hole2 = mias ? null : apertureCenter(rear);
      const liftAfter = hole2 === null ? 0 : lineY - (railTop.y + hole2); // (alzas sin alzador elástico: se sube la pieza)
      rear.position.copy(railTop); rear.position.y += Math.abs(liftAfter) < 0.001 ? 0 : liftAfter; front.position.copy(railFront); rear.position.z += miraZ; front.position.z += miraZ; ironRearX = railTop.x + ironSet.rear.lens[0];
      rear.userData.ironRear = mias ? "propia" : ironSet.subtype; // (02/12: el visor oculta el alza de mirilla al apuntar del todo, ver gun.ts. 28/12: las nuestras se quedan: su hueco está hecho para mirar por él)
      const from = { id: spec.optic ?? `iron:${ironSet.id}`, label: ironSet.name, pack: "iron" } as AssetEntry;
      if (Math.abs(liftAfter) > 0.002) {
        // Alza sin alzador elástico: la pieza sube sobre un taco (no queda flotando sobre el raíl)
        const block = new THREE.Mesh(sightTower(0.032, Math.abs(liftAfter) + 0.002, 0.02), new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }));
        block.position.set(railTop.x, railTop.y + liftAfter / 2, miraZ);
        add(block, "scope", { id: "riser", label: "Riser", pack: "proc" } as AssetEntry, [0, 1.2, 0]);
      }
      add(rear, "scope", from, [0, 1.4, 0]); if (!propio) add(front, "scope", from, [0.6, 1.2, 0]);
      sight = lineY; // (la línea no se mueve: solo se sube el alza hasta su hueco; el punto de mira sigue en ella)
    } else if (optAcc && opticTarget && !isKit(spec.optic) && !isIron(spec.optic)) {
      // Mira propia, generada a medida del raíl
      const { group: opt, sightHeight } = buildOptic(optAcc.id, opticLength, length0);
      // (en un arma corta, sin el cuello de fusil: el eje de la mira queda a dos dedos de la corredera)
      const eje = sightHeight - (corta ? acortaCuello(opt, optAcc.id === "acc:reddot" ? 0.0232 : undefined) : 0);
      opt.updateMatrixWorld(true);
      const ob0 = new THREE.Box3().setFromObject(opt), bottom = ob0.isEmpty() ? 0 : ob0.min.y;
      // El asiento más bajo que deja limpia la línea de mira: se mira de 20 cm por detrás (ahí va el ojo) a la boca
      const { dy: riser, techo: top } = sienta(opt, opticTarget, eje, muzzle?.x ?? opticTarget.x + 0.35);
      opt.position.copy(opticTarget).add(new THREE.Vector3(0, riser, 0));
      if (riser > 0.002) {
        // Columna desde el apoyo real hasta el borde inferior de la óptica (si el techo de la franja está más alto,
        // la pieza no queda flotando): fondo = techo medido bajo su centro
        const optBottom = opticTarget.y + riser + bottom;
        const seat = topUnder(opticTarget.x - 0.03, opticTarget.x + 0.03), base = (Number.isFinite(seat) ? Math.min(top, seat) : top) - 0.002;
        const bh = Math.max(0.006, optBottom - base);
        const pie = footX(opt, opticTarget.x);
        const block = new THREE.Mesh(sightTower(pie[1] - pie[0], bh, 0.022), new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }));
        block.position.set((pie[0] + pie[1]) / 2, (optBottom + base) / 2, 0);
        add(block, "scope", { id: "riser", label: "Riser", pack: "proc" } as AssetEntry, [0, 1.2, 0]);
      }
      opticTarget.y += riser;
      group.add(opt);
      parts.push({ object: opt, role: "scope", from: { id: optAcc.id, label: optAcc.id, pack: "acc" } as AssetEntry, explode: new THREE.Vector3(0, 1.4, 0), base: opt.position.clone() });
      sight = opticTarget.y + eje; zoom = optAcc.zoom ?? 1;
    } else if (isKit(spec.optic) && opticTarget && spec.layout !== "kit") {
      // Mira real (accesorio del kit) sobre el raíl de un arma despiezada o entera, con elevador si hace falta
      const kp = this.gen.kit.byId.get(spec.optic);
      if (kp) {
        const opt = await this.kitNode(kp), corto = corta ? acortaCuello(opt) : 0;
        opt.updateMatrixWorld(true);
        const ob = new THREE.Box3().setFromObject(opt);
        const bottom = ob.isEmpty() ? kp.bounds.min[1] : ob.min.y;
        const lens = opt.children.find((c) => /lens/i.test(c.name));
        const lb = lens ? new THREE.Box3().setFromObject(lens) : null;
        const lensY = kp.lens ? kp.lens[1] - corto : lb ? (lb.min.y + lb.max.y) / 2 : kp.bounds.max[1] * 0.6;
        const { dy: riser, techo: top } = sienta(opt, opticTarget, lensY, muzzle?.x ?? opticTarget.x + 0.35);
        opt.position.copy(opticTarget).add(new THREE.Vector3(0, riser, 0));
        if (riser > 0.002) {
          const cx = opticTarget.x + (ob.isEmpty() ? 0 : (ob.min.x + ob.max.x) / 2), optBottom = opticTarget.y + riser + bottom;
          const seat = topUnder(cx - 0.03, cx + 0.03), base = (Number.isFinite(seat) ? Math.min(top, seat) : top) - 0.002;
          const bh = Math.max(0.006, optBottom - base);
          const pie = footX(opt, cx);
          const block = new THREE.Mesh(sightTower(pie[1] - pie[0], bh, 0.022), new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 }));
          block.position.set((pie[0] + pie[1]) / 2, (optBottom + base) / 2, 0);
          add(block, "scope", { id: "riser", label: "Riser", pack: "proc" } as AssetEntry, [0, 1.2, 0]);
        }
        add(opt, "scope", { id: kp.id, label: kitLabel(kp.id), pack: "kit" } as AssetEntry, [0, 1.4, 0]);
        sight = opticTarget.y + riser + lensY; zoom = kp.zoom ?? accessory(spec.optic)?.zoom ?? 1;
      }
    } else if (spec.optic?.startsWith("pp-") || spec.optic?.startsWith("pl-")) {
      // Óptica integrada de una pistola generada: ya es parte de su malla (corredera)
      zoom = 2.5;
    } else if (spec.optic && opticTarget && !isKit(spec.optic) && !isIron(spec.optic)) {
      const optE = get(spec.optic);
      const opt = await this.nodes(optE, "scope");
      if (optE.id !== spec.parts[0].from) {
        const src = optE.sockets.optic!;
        const k = THREE.MathUtils.clamp(opticLength / (src.size?.[0] ?? opticLength), 0.4, 2.5);
        opt.scale.setScalar(k);
        opt.position.copy(opticTarget.clone().sub(v3(src.pos).multiplyScalar(k)));
      }
      add(opt, "scope", optE, [0, 1.4, 0]);
      const ob = new THREE.Box3().setFromObject(opt); sight = (ob.min.y + ob.max.y) / 2; zoom = 2.5;
    }

    await respira();
    // Accesorio de boca: su parte trasera en la boca del cañón, escalado al diámetro.
    // El diámetro medido en las armas enteras es el del frontal del modelo (corredera, guardamanos), no el del ánima:
    // se limita por clase para que un supresor de pistola no salga con el grosor de una lata.
    const BORE_MAX: Record<string, number> = { pistol: 0.013, revolver: 0.014, smg: 0.015, rifle: 0.017, bullpup: 0.017, sniper: 0.018, lmg: 0.018, shotgun: 0.022 };
    muzzleDiameter = Math.min(muzzleDiameter, BORE_MAX[tipoManejo(spec)] ?? 0.02);
    // Ancla de la ranura de boca: la boca del cañón (antes de que el accesorio la alargue)
    if (!mounts.muzzle && muzzle) mounts.muzzle = muzzle.clone();
    const muzAcc = accessory(spec.muzzle);
    // (el frente del x-mp9 ya es un silenciador: con otro en la boca salían dos seguidos —smg:49, smg:418—; el del accesorio no se dibuja)
    const yaSilenciado = !!muzAcc?.quiet && spec.layout === "modular-long" && spec.parts.some((p) => p.role === "front" && p.from === "x-mp9");
    if (yaSilenciado) { /* vale el tubo del frente */ }
    else if (isKit(spec.muzzle) && muzzle && spec.layout !== "kit") {
      // Supresor real en la boca, escalado al calibre (diámetro de la boca)
      const kp = this.gen.kit.byId.get(spec.muzzle);
      if (kp) {
        const dev = await this.kitNode(kp);
        const dia = kp.bounds.max[1] - kp.bounds.min[1];
        const k = THREE.MathUtils.clamp((muzzleDiameter * 2.2) / dia, 0.45, 1.15);
        dev.scale.setScalar(k); dev.position.copy(muzzle).add(new THREE.Vector3(-0.002, 0, 0));
        add(dev, "muzzle", { id: kp.id, label: kitLabel(kp.id), pack: "kit" } as AssetEntry, [1.2, 0.3, 0]);
        muzzle = muzzle.clone().add(new THREE.Vector3(kp.bounds.max[0] * k, 0, 0));
      }
    } else if (muzAcc && muzzle && !isKit(spec.muzzle)) {
      // Pieza 77a con GLB propio: origen en su punto de montaje (la boca), escalada al ánima
      const glb = muzAcc.glb ? await this.accGlb(muzAcc.id) : null;
      if (glb && muzzle) {
        let bb = new THREE.Box3().setFromObject(glb);
        // (piezas de las donantes: su origen no está en la boca; se lleva la cara trasera al origen y el eje a y=z=0)
        if (muzAcc.center) { for (const c of glb.children) c.position.sub(new THREE.Vector3(bb.min.x, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2)); bb = new THREE.Box3().setFromObject(glb); }
        const dia = Math.max(0.001, bb.max.y - bb.min.y);
        const k = THREE.MathUtils.clamp((muzzleDiameter * (muzAcc.bore ?? 2.2)) / dia, 0.4, 1.4);
        glb.scale.setScalar(k);
        glb.position.copy(muzzle).add(new THREE.Vector3(-0.002, 0, 0));
        group.add(glb);
        parts.push({ object: glb, role: "muzzle", from: { id: muzAcc.id, label: muzAcc.id, pack: "acc" } as AssetEntry, explode: new THREE.Vector3(1.2, 0.3, 0), base: glb.position.clone() });
        muzzle = muzzle.clone().add(new THREE.Vector3((bb.max.x - bb.min.x) * k, 0, 0));
      } else {
      // Cañón sustituto «corto»: recorta el tramo delantero (cuerpo, guardamanos o cañón) y monta la boca en el corte
      // Con cañón a la vista, se corta solo ese tramo y el sustituto nace ahí (el corto sin él recorta a ciegas `trim`).
      let tramo: Tramo | undefined;
      if (muzAcc.barrel && muzAcc.barrel.forma[1] !== "-") {
        group.updateMatrixWorld(true); tramo = tramoVisto(parts.filter((p) => p.role !== "muzzle").map((p) => p.object), muzzle, muzzleDiameter / 2);
      }
      const recorte = tramo?.e || muzAcc.barrel?.trim;
      if (recorte && muzzle) {
        // (la bocacha de serie se va con el tramo cortado: se quedaba en el aire delante del corte. Antes no se notaba
        // porque el cañón de las armas por código tampoco se cortaba: sus piezas iban giradas y el corte no las encontraba)
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].role === "muzzle") { group.remove(parts[i].object); parts.splice(i, 1); }
        let cut = muzzle.x - recorte;
        // (kit: el bloque del punto de mira va ensartado en el cañón; cortado más atrás se quedaba en el aire —rifle:452—)
        group.updateMatrixWorld(true);
        if (!tramo?.e) for (const p of parts) if (/^k-ironsight-front/.test(p.from.id)) { const x = new THREE.Box3().setFromObject(p.object).max.x + 0.008; if (x > cut) cut = Math.min(x, muzzle.x); }
        for (const p of parts) {
          if (p.role !== "barrel" && p.role !== "body" && p.role !== "front") continue;
          p.object.updateMatrixWorld(true);
          const lx = p.object.worldToLocal(new THREE.Vector3(cut, muzzle.y, muzzle.z)).x;
          p.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry = clipX(m.geometry, lx, "below"); });
        }
        if (!tramo?.e) muzzle = new THREE.Vector3(cut, muzzle.y, muzzle.z);
        mounts.muzzle = muzzle.clone();
      }
      // Dispositivo de boca propio, del diámetro exacto del cañón
      // Revólver clásico: el compensador se dibuja como un contrapeso liso de cañón (sin ranuras modernas)
      const { group: dev, length: dl } = buildMuzzle(spec.type === "revolver" && spec.era === "classic" && muzAcc.id === "acc:compensator" ? "acc:weight" : muzAcc.id, muzzleDiameter, length0, tramo);
      dev.position.copy(muzzle).add(new THREE.Vector3(-0.002, 0, 0));
      group.add(dev);
      parts.push({ object: dev, role: "muzzle", from: { id: muzAcc.id, label: muzAcc.id, pack: "acc" } as AssetEntry, explode: new THREE.Vector3(1.2, 0.3, 0), base: dev.position.clone() });
      muzzle = muzzle.clone().add(new THREE.Vector3(dl, 0, 0));
      }
    } else if (spec.muzzle && muzzle && this.gen.byId.has(spec.muzzle)) {
      const accE = get(spec.muzzle);
      const acc = await this.nodes(accE, "muzzle");
      const h = accE.bounds.max[1] - accE.bounds.min[1];
      const k = THREE.MathUtils.clamp(Math.max(muzzleDiameter * 2.2, length0 * 0.04) / h, 0.05, 4);
      acc.scale.setScalar(k);
      acc.position.set(muzzle.x - accE.bounds.min[0] * k, muzzle.y - ((accE.bounds.min[1] + accE.bounds.max[1]) / 2) * k, 0);
      add(acc, "muzzle", accE, [1.2, 0.3, 0]);
      muzzle = new THREE.Vector3(acc.position.x + (accE.bounds.max[0] - accE.bounds.min[0]) * k, muzzle.y, 0);
    }

    await respira();
    // Gatillo y guardamonte cuando la empuñadura prestada venía sin ellos (con el cargador ya en su sitio: marca el tope)
    {
      const rc = parts.find((p) => p.role === "receiver"), gp = parts.find((p) => p.role === "grip"), mg = parts.find((p) => p.role === "magazine");
      if (rc && gp && gp.from !== rc.from && rc.from.pack !== "proc" && rc.from.id === "x-tar-21" /* (los demás cajones ya traen los suyos: tools/cortar-mangos.mjs) */) {
        group.updateMatrixWorld(true); const mb = mg ? new THREE.Box3().setFromObject(mg.object) : null, gb = new THREE.Box3().setFromObject(gp.object);
        const g = gatillo(rc.object, gp.object, mb && mb.max.x > gb.max.x ? mb.min.x : Infinity, true); if (g) add(g, "receiver", rc.from, [0, -0.6, 0]);
      }
    }
    await respira();
    // Acabado único por rol (descarta colores y texturas de origen)
    // Añadidos de era y de kits de modernización (biblioteca común), con sus adaptadores
    const ea = spec.tweaks?.eraAdds;
    const proc = (id: string) => ({ id, label: id, pack: "proc" } as AssetEntry);
    if (ea) {
      // (22/12: las placas van a ras de la pared de verdad; con el medio ancho de la caja quedaban en el aire)
      let muro: ReturnType<typeof wallOf> | null = null; const pared = (x: number, y: number, m: number, lado: number) => { group.updateMatrixWorld(true); muro ??= wallOf(group); let z = 0; const s = lado < 0 ? -1 : 1; for (const dx of [-m, 0, m]) for (const dy of [-0.007, 0, 0.007]) z = Math.max(z, (muro(x + dx, y + dy, s) ?? 0) * s); return z > 0.004 && z < Math.abs(lado) + 0.004 ? z * s : null; };
      if (ea.cover) add(buildCover(ea.cover[0], ea.cover[1], ea.cover[2], ea.cover[3], ea.cover[4]), "front", proc("era-cover"), [1, 0.4, 0]);
      if (ea.cell) {
        // La celda sustituye al cargador
        const mi = parts.findIndex((p) => p.role === "magazine");
        if (mi >= 0) { group.remove(parts[mi].object); parts.splice(mi, 1); }
        add(buildCell([ea.cell[0], ea.cell[1]], ea.cell[2], ea.cell[3]), "magazine", proc("era-cell"), [0, -1.2, 0]);
      }
      if (ea.display) add(buildDisplay([ea.display[0], ea.display[1]], pared(ea.display[0], ea.display[1], 0.015, ea.display[2]) ?? ea.display[2]), "charging", proc("era-display"), [0, 0.6, 1]);
      for (const a of ea.adapters ?? []) add(buildAdapter(a[0], a[1], a[2]), "charging", proc("era-adapter"), [0, 0.5, 0]);
      if (ea.tapes?.length) {
        group.updateMatrixWorld(true); const estorbo = parts.filter((p) => ["scope", "accessory", "device", "magazine", "charging"].includes(p.role)).map((p) => new THREE.Box3().setFromObject(p.object)), venda = parts.filter((p) => ["stock", "receiver", "front"].includes(p.role)).map((p) => p.object);
        const libre = (x0: number, x1: number, y0: number, y1: number) => !estorbo.some((b) => b.min.x < x1 && b.max.x > x0 && b.min.y < y1 + 0.001 && b.max.y > y0 - 0.001);
        for (const t of ea.tapes) { const c = buildTape(venda, t[0], t[2], t[3], libre); if (c) add(c, "stock", proc("era-tape"), [0, 0.5, 0]); }
      }
      for (const p of ea.patches ?? []) add(buildPatch(p[0], p[1], pared(p[0], p[1], 0.014, p[2]) ?? p[2]), "charging", proc("era-patch"), [0, 0, 1]);
    }
    await respira();
    // Añadidos estructurales (banda, tetón, cubrecañón, bípode, asa…), en la caja que usó la silueta
    if (spec.tweaks?.adds?.length) {
      const rp0 = parts.find((p) => p.role === "receiver" || p.role === "body" || p.role === "frame");
      const rb = rp0 ? new THREE.Box3().setFromObject(rp0.object) : null;
      const thick = rb ? Math.min(0.05, (rb.max.z - rb.min.z) * 0.8) : 0.03;
      // (E37) El asa de transporte cae sobre el alza y su barra tapa la vista: con miras de hierro en ese tramo, o detrás, no se pone
      const tapa = (a: NonNullable<NonNullable<WeaponSpec["tweaks"]>["adds"]>[number]) => a.kind === "handle" && !!ironSet && ironRearX !== null && sight !== null && a.x1 > ironRearX - 0.03 && a.y + a.h > sight - 0.006;
      const cul = parts.find((p) => p.role === "stock")?.object;
      for (const a of spec.tweaks.adds) if (a.kind === "cheek") { const c = cul && buildCheek(a, cul); if (c) add(c, "stock", proc("add-cheek"), [0, 0.8, 0]); } else if (!tapa(a)) add(buildAddon(a, thick), ADDON_ROLE[a.kind], proc(`add-${a.kind}`), [0, a.y < 0 ? -0.8 : 0.8, 0]);
    }
    await respira();
    // Marca de fabricación grabada y rareza discreta: una sola malla para todos los rasgos del cajón.
    // En Bajo solo queda la línea de marca (sin números de rareza ni grabado en el cañón).
    const fq = currentFinishQuality(), fqp = qualityProfile(fq);
    {
      const rp = parts.find((p) => p.role === "receiver" || p.role === "body" || p.role === "frame");
      if (rp) {
        const b = new THREE.Box3().setFromObject(rp.object), c = b.getCenter(new THREE.Vector3());
        const L = Math.min(0.05, (b.max.x - b.min.x) * 0.22);
        const y = c.y + (b.max.y - c.y) * 0.35;
        const stamps: Stamp[] = [];
        // (22/12: sobre la pared real de la pieza, en la franja lisa más cercana; iban a la caja envolvente, que incluye
        // guardamontes y resaltes, y flotaban hasta 3 cm. Si en un costado no hay sitio liso, ahí no se marca)
        const wall = wallOf(rp.object), rows = (y1: number) => Array.from({ length: Math.ceil((b.max.y - b.min.y) / 0.002) }, (_, i) => b.min.y + 0.001 + i * 0.002).sort((p, q) => Math.abs(p - y1) - Math.abs(q - y1));
        for (const s of [1, -1] as const) {
          let z: number | null = null, yy = y;
          for (const q of [y, ...rows(y)]) { const h1 = flatWall(wall, c.x - L * 0.72, c.x + L * 0.45, q, s); if (h1 !== null) { z = h1 + s * 0.0002; yy = q; break; } }
          if (z === null) continue;
          stamps.push({ w: L, h: 0.0022, d: 0.001, x: c.x - L * 0.2, y: yy, z });
          if (fqp.details) {
            const put = (st: Stamp) => { const q = wall(st.x, st.y, s); if (q !== null && Math.abs(q - z!) < 0.0012) stamps.push({ ...st, z: q + s * 0.0002 }); };
            put({ w: 0.004, h: 0.0022, d: 0.001, x: c.x + L * 0.4, y: yy - 0.004, z });
            const ticks = rarityTicks(spec.rarity.id);
            for (let i = 0; i < ticks; i++) put({ w: 0.0014, h: 0.0026, d: 0.001, x: c.x - L * 0.2 + L * (0.08 + i * 0.14), y: yy - 0.007, z });
          }
        }
        if (stamps.length) add(markMesh(stamps, "simmark"), "charging", proc("sim-mark"), [0, 0, 0]);
        // Legendarias: veta de energía segmentada y más fina (antes era una barra continua demasiado gruesa),
        // un único detalle de latón en gatillo/palanca y ninguna luz real ni boquilla de color.
        if (spec.rarity.id === "legendaria") {
          const col = new THREE.Color(spec.rarity.color).multiplyScalar(0.72);
          const veinStamps: Stamp[] = [];
          const Lr = (b.max.x - b.min.x) * 0.56, y0 = c.y - (c.y - b.min.y) * 0.15;
          for (const s of [1, -1] as const) {
            // La fila con más tramos lisos cerca de la altura de siempre (antes, en el aire junto al gatillo o en la ventana)
            const seg = Lr / fqp.veinSegments, x0 = c.x - Lr / 2; let best: Stamp[] = [];
            for (const q of rows(y0)) {
              const row: Stamp[] = [];
              for (let i = 0; i < fqp.veinSegments; i++) { const xm = x0 + (i + 0.5) * seg, z = flatWall(wall, xm - seg * 0.39, xm + seg * 0.39, q, s); if (z !== null) row.push({ w: seg * 0.78, h: 0.0009, d: 0.0008, x: xm, y: q, z: z + s * 0.0002 }); }
              if (row.length > best.length) best = row; if (best.length === fqp.veinSegments) break;
            }
            veinStamps.push(...best);
            if (fqp.details && best.length) for (const k of [-0.26, 0.28]) { const x = c.x + Lr * k, q = best[0].y + 0.0034, z = flatWall(wall, x - 0.003, x + 0.003, q, s); if (z !== null) veinStamps.push({ w: 0.008, h: 0.0009, d: 0.0008, x, y: q, z: z + s * 0.0002, rz: 0.6 }); }
          }
          const bp = spec.type === "pistol" || spec.type === "revolver" ? undefined : parts.find((p) => p.role === "barrel");
          if (bp) {
            const bb = new THREE.Box3().setFromObject(bp.object), bc = bb.getCenter(new THREE.Vector3()), lomo = wallOf(bp.object, "y");
            const seg = (bb.max.x - bb.min.x) * 0.62 / fqp.veinSegments;
            for (let i = 0; i < fqp.veinSegments; i++) { const x = bb.min.x + (i + 0.5) * seg, q = flatWall(lomo, x - seg * 0.4, x + seg * 0.4, bc.z, 1, 0.0015); if (q !== null) veinStamps.push({ w: seg * 0.8, h: 0.0008, d: 0.0008, x, y: q + 0.0002, z: bc.z }); }
          }
          if (veinStamps.length) {
            const vm = markMesh(veinStamps, "legendvein"), vein = vm.material as THREE.MeshStandardMaterial;
            vein.color.copy(col); vein.emissive.copy(col); vein.emissiveIntensity = 0.95; vein.roughness = 0.4;
            add(vm, "charging", proc("legend-vein"), [0, 0, 0]);
          }
        }
      }
    }
    await respira();
    // Numeración grabada en el cañón (o en la corredera de las pistolas), en su costado. (22/12: se ponía en lo más alto de
    // la caja de la pieza, que con el punto de mira queda 1-2 cm por encima del cañón: dos rayitas flotando en el aire.
    // Ahora se mide con un rayo dónde está de verdad el costado; si a esa x no hay pared, no se graba.)
    // (las largas por código traen su propio grabado en la malla del cañón)
    if (fqp.details && spec.layout !== "proc-long") {
      const ep = parts.find((p) => p.role === "barrel") ?? parts.find((p) => p.role === "slide");
      if (ep) {
        group.updateMatrixWorld(true);
        const eb = new THREE.Box3().setFromObject(ep.object);
        if (!eb.isEmpty()) {
          const cx = (eb.min.x + eb.max.x) / 2, len = Math.min(0.045, (eb.max.x - eb.min.x) * 0.24), s = Math.max(0.2, ep.object.scale.x), rc = new THREE.Raycaster();
          const at = (z: number, y: number) => { rc.set(new THREE.Vector3(cx, y, z > 0 ? eb.max.z + 0.05 : eb.min.z - 0.05), new THREE.Vector3(0, 0, z > 0 ? -1 : 1)); return rc.intersectObject(ep.object, true).find((h) => (h.object as THREE.Mesh).isMesh)?.point; };
          const stamps: Stamp[] = [];
          for (const [z, k] of [[1, 1], [-1, 0.72]]) {
            let hit: THREE.Vector3 | undefined;
            for (const q of [0.7, 0.55, 0.4]) { hit = at(z, eb.min.y + (eb.max.y - eb.min.y) * q); if (hit) break; }
            if (!hit) continue;
            const l = ep.object.worldToLocal(hit.clone().add(new THREE.Vector3(0, 0, z * 0.0002)));
            stamps.push({ w: (len * k) / s, h: 0.0007, d: 0.0006, x: l.x, y: l.y, z: l.z });
          }
          if (stamps.length) ep.object.add(markMesh(stamps, "procengrave"));
        }
      }
    }

    await respira();
    // Oclusión de contacto entre piezas (una vez por arma montada)
    const aoKey = JSON.stringify(spec);
    const ao = this.noAO || op.ao === "no" ? Promise.resolve() : this.asyncAO ? contactAOAsync(group, parts.map((p) => p.object), undefined, undefined, undefined, aoKey, undefined, op.ao === "luego" ? 0 : 1) : (contactAO(group, parts.map((p) => p.object), undefined, undefined, undefined, aoKey), Promise.resolve());
    // Las legendarias: un único detalle pequeño en latón (gatillo o palanca), nunca el cargador ni la boca
    const legendary = brassDetail(spec.rarity.id);
    // (nunca una pieza grande como el accesorio de boca: parecería un juguete; solo gatillo o palanca)
    const hl = legendary ? parts.find((p) => p.role === "trigger") ?? parts.find((p) => p.role === "charging") : undefined;
    // Encargo 85: los accesorios montados toman el acabado del arma (carcasa primary, detalle metal, lente intacta):
    // óptica montada del banco/kit, piezas de boca, bajo el cañón (device), linterna/láser y piezas acc:.
    // Las piezas del árbol del kit (sus miras y bocas propias, «de serie») y los raíles siguen en su slot de siempre.
    const accSlot = (p: AssembledPart) =>
      p.role === "device" || p.role === "accessory" ||
      (spec.layout !== "kit" && (p.role === "muzzle" || (p.role === "scope" && (p.from.pack === "kit" || p.from.pack === "acc"))));
    for (const p of parts) {
      applyFinish(p.object, p.role === "front" && soloPunta(p.from) ? "slide" : p.role /* (la punta es corredera: en otro tono parecía un parche) */, spec.paint, legendary, p === hl, spec.era, spec.rarity.id, accSlot(p), p.from.id);
      if (this.asyncAO && performance.now() - turno > 6) await respira();
    }

    await respira();
    // Variación leve del largo de las armas enteras
    // (el largo de las armas enteras ya se varió por zonas)
    // Estilos igualados: los modelos más gruesos que un arma real se estrechan un poco.
    const raw = new THREE.Box3().setFromObject(group);
    const thick = raw.max.z - raw.min.z, long = raw.max.x - raw.min.x;
    const maxRatio = MAX_THICKNESS[spec.type] ?? 0.1;
    if (thick / long > maxRatio) group.scale.z = Math.max(0.6, (maxRatio * long) / thick);
    // (23/12) …pero lo redondo que se atornilla encima (miras y bocas) no: el aro de la mira y el supresor salían ovalados
    if (group.scale.z < 0.995) for (const p of parts) {
      const o = p.object, r = o.rotation; if ((p.role !== "scope" && p.role !== "muzzle") || (p.from.pack !== "kit" && p.from.pack !== "acc") || o.parent !== group || Math.abs(r.x) + Math.abs(r.y) + Math.abs(r.z) > 0.01) continue;
      o.scale.z /= group.scale.z;
    }

    await respira();
    // Modelos con escala propia (compactos que el conversor agrandó): se encoge el arma entera alrededor del origen
    // Ranura 4 (accesorio): linterna o láser. En armas largas, en el costado izquierdo del tramo delantero (pegado a la
    // pieza que hay a esa altura); en pistolas, bajo el armazón como antes
    const lt = spec.tweaks?.light;
    if (lt?.id && isUbgl(lt.id)) {
      // Lanzador bajo el cañón (93): cuelga de la cara inferior del guardamanos, en la x de la ranura de módulo.
      // Si el GLB de 93a aún no está, se usa la pieza provisional con los mismos pivotes.
      const node = (await this.accGlb(lt.id)) ?? this.buildUbglFallback(lt.id);
      group.updateMatrixWorld(true);
      // Sin raíl de módulo (armas guardadas antes, o sin punto de luz): cuelga de la mitad del guardamanos
      let x = lt.at[0];
      if (!Number.isFinite(x) || Math.abs(x) < 0.05) {
        const fb = new THREE.Box3();
        for (const p of parts) if (p.role === "front" || p.role === "barrel") fb.expandByObject(p.object);
        if (!fb.isEmpty()) x = (fb.min.x + fb.max.x) / 2;
      }
      // Cara inferior real del guardamanos en esa x: un rayo hacia arriba desde debajo del arma (las piezas de pocos
      // polígonos no tienen vértices en mitad del tramo, así que buscar vértices cercanos fallaba y quedaba un hueco)
      const targets: THREE.Object3D[] = [];
      for (const p of parts) if (["frame", "receiver", "body", "slide", "front", "barrel"].includes(p.role)) targets.push(p.object);
      let bottom = Infinity;
      const ray = new THREE.Raycaster();
      // (el rayo trabaja en coordenadas del mundo y la pieza se coloca en las del arma: se convierte ida y vuelta)
      for (const dz of [0, -0.01, 0.01]) {
        const from = group.localToWorld(new THREE.Vector3(x, -1, dz)), up = group.localToWorld(new THREE.Vector3(x, 1, dz)).sub(from).normalize();
        ray.set(from, up);
        const hit = ray.intersectObjects(targets, true).find((h) => (h.object as THREE.Mesh).isMesh);
        if (hit) { const y = group.worldToLocal(hit.point.clone()).y; if (y < bottom) bottom = y; }
      }
      node.position.set(x, Number.isFinite(bottom) ? bottom : lt.at[1], 0);
      add(node, "accessory", { id: lt.id, label: lt.id, pack: "proc" } as AssetEntry, [0.5, 0, 1]);
      applyFinish(node, "accessory", spec.paint, legendary, false, spec.era, spec.rarity.id, true);
    } else if (lt?.id && !isModule(lt.id)) {
      const kp = this.gen.kit.byId.get(lt.id);
      const node = kp ? await this.kitNode(kp) : buildLight(lt.id);
      node.scale.setScalar(DEVICE_SCALE(spec.type) * (kp ? 1 : 1.05));
      // Pistolas: bajo el raíl y delante del guardamonte, nunca debajo ni dentro (HK45: el láser salía dentro del aro). Se
      // recorre la panza desde la punta hacia atrás; solo si no hay sitio se queda en el costado, como venía
      let sitio: [number, number, number] | null = null;
      if (spec.type === "pistol") {
        group.updateMatrixWorld(true); const T3 = parts.filter((p) => ["frame", "receiver", "body", "slide", "front", "grip"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), caja = new THREE.Box3(); for (const o of T3) caja.expandByObject(o);
        const panza: [number, number][] = []; for (let x = caja.max.x - 0.004; x > caja.min.x + (caja.max.x - caja.min.x) * 0.15; x -= 0.005) { rc.set(new THREE.Vector3(x, caja.min.y - 0.1, 0.0007), new THREE.Vector3(0, 1, 0)); const h = rc.intersectObjects(T3, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h) panza.push([x, h.point.y]); }
        sitio = huecoLuz(panza);
      }
      if (lt.side && !sitio) {
        group.updateMatrixWorld(true);
        // Sección real del arma junto a la ranura: vértices de las piezas estructurales cerca de x (±1,5 cm),
        // cara izquierda. Con las cajas enteras de las piezas la linterna colgaba en el aire cuando el punto de
        // la ranura caía bajo el cañón o sobre el hueco del cargador (AX-556B4 de acc_color, encargo 85)
        const v = new THREE.Vector3(); let zMin = Infinity, yLo = Infinity, yHi = -Infinity;
        for (const p of parts) {
          if (["magazine", "stock", "grip", "device", "scope", "muzzle", "charging", "trigger", "accessory"].includes(p.role)) continue;
          p.object.traverse((o) => {
            const m = o as THREE.Mesh; if (!m.isMesh) return;
            const pos = m.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
              if (Math.abs(v.x - lt.at[0]) > 0.015 || v.z > 0.002) continue;
              zMin = Math.min(zMin, v.z); yLo = Math.min(yLo, v.y); yHi = Math.max(yHi, v.y);
            }
          });
        }
        // Provisional en z = 0 para medir su caja; la altura real manda sobre el punto de la ranura
        node.rotation.x = Math.PI / 2; node.position.set(lt.at[0], lt.at[1], 0); // (costado izquierdo: el que se ve en primera persona)
        node.updateMatrixWorld(true);
        const lb = new THREE.Box3().setFromObject(node);
        const halfH = lb.isEmpty() ? 0.012 : (lb.max.y - lb.min.y) / 2 + 0.002;
        if (!lb.isEmpty() && Number.isFinite(yLo) && Number.isFinite(yHi)) {
          // Dentro de la sección que sí tiene pared a esa x; si la sección es más baja que la luz, centrado en ella
          const centerY = (lb.min.y + lb.max.y) / 2, flat = yHi - yLo < halfH * 2;
          const want = flat ? (yLo + yHi) / 2 : THREE.MathUtils.clamp(centerY, yLo + halfH, yHi - halfH);
          node.position.y += want - centerY;
          node.updateMatrixWorld(true);
          const b2 = new THREE.Box3().setFromObject(node);
          // Cara izquierda del arma a la altura de la luz (o la más saliente de la sección, si la banda es curva)
          let surf = Infinity;
          for (const p of parts) {
            if (["magazine", "stock", "grip", "device", "scope", "muzzle", "charging", "trigger", "accessory"].includes(p.role)) continue;
            p.object.traverse((o) => {
              const m = o as THREE.Mesh; if (!m.isMesh) return;
              const pos = m.geometry.attributes.position;
              for (let i = 0; i < pos.count; i++) {
                v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
                if (Math.abs(v.x - lt.at[0]) < 0.02 && Math.abs(v.y - (b2.min.y + b2.max.y) / 2) < halfH && v.z < surf) surf = v.z;
              }
            });
          }
          if (!Number.isFinite(surf)) surf = Number.isFinite(zMin) ? zMin : -0.012;
          // Apoyada: su cara que mira al arma roza la superficie (0,8 mm dentro, sin pelear con el acabado)
          node.position.z += surf + 0.0008 - b2.max.z;
        } else {
          node.position.set(lt.at[0], lt.at[1], Number.isFinite(zMin) ? zMin : -0.012);
        }
      } else {
        // Bajo el armazón, pegado a su cara inferior (al raíl o al guardamonte): antes colgaba con un hueco visible
        // entre la luz y el arma (auditoría 22a). Se sube hasta tocar la pieza que hay justo encima
        node.position.set(lt.at[0], lt.at[1] + 0.002, 0);
        node.updateMatrixWorld(true);
        const lb = new THREE.Box3().setFromObject(node);
        const v = new THREE.Vector3();
        let bottom = Infinity;
        for (const p of parts) {
          if (!["frame", "receiver", "body", "slide", "front", "barrel"].includes(p.role)) continue;
          p.object.traverse((o) => {
            const m = o as THREE.Mesh; if (!m.isMesh) return;
            const pos = m.geometry.attributes.position;
            for (let i = 0; i < pos.count; i++) {
              v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
              if (Math.abs(v.x - lt.at[0]) < 0.014 && Math.abs(v.z) < 0.02 && v.y < bottom) bottom = v.y;
            }
          });
        }
        if (Number.isFinite(bottom) && bottom - lb.max.y > 0.0005) node.position.y += Math.min(0.045, bottom - lb.max.y + 0.0015);
        if (sitio && !lb.isEmpty()) {
          const L = new THREE.Box3().setFromObject(node), [atras, delante, y] = sitio, cabe = delante + 0.02 - atras, k = THREE.MathUtils.clamp(cabe / (L.max.x - L.min.x), 0.72, 1); node.scale.multiplyScalar(k); node.updateMatrixWorld(true); L.setFromObject(node);
          node.position.x += atras + 0.002 - L.min.x; node.position.y += y + 0.0012 - L.max.y;
        }
      }
      add(node, "accessory", { id: lt.id, label: lt.id, pack: kp ? "kit" : "proc" } as AssetEntry, [0.5, 0, 1]);
      // (la linterna/láser se añade después del pase de acabado: se repinta aquí como accesorio montado, encargo 85)
      applyFinish(node, "accessory", spec.paint, legendary, false, spec.era, spec.rarity.id, true);
    }
    await respira();
    // Nada en el aire: lo colgado sube hasta tocar el arma y las carrilleras bajan (en mm, para los tests)
    const seated: { id: string; mm: number }[] = []; group.userData.apoyo = seated;
    const holds = () => parts.filter((p) => !["magazine", "scope", "accessory", "device", "charging", "trigger"].includes(p.role) && !p.from.id.startsWith("add-")).map((p) => p.object);
    group.updateMatrixWorld(true);
    for (const p of parts) {
      if (p.role === "accessory" && lt?.side && spec.layout === "kit") {
        const dz = apoyoLateral(p.object, holds());
        if (dz) p.base.z += dz;
        continue;
      }
      // La cinta de esta caja debe entrar por la ranura del cajón. La chapa
      // lateral sobresale y falsea la distancia de apoyo vertical genérica.
      if (p.role === "magazine" && spec.parts[0].from === "x-t-buey" && p.from.id === "x-k-bastion-l") {
        p.object.position.y += .032;
        p.base.y += .032;
        p.object.updateMatrixWorld(true);
        seated.push({ id: p.from.id, mm: 32 });
        continue;
      }
      const colgado = p.role === "magazine" && ["x-t-armadillo","x-p4-m2"].includes(spec.parts[0].from);
      if (p.role !== "device" && p.from.id !== "add-cheek" && !colgado) continue;
      const dy = seat(p.object, holds(), p.role === "device" || colgado, colgado ? .02 : .09); if (!dy) continue;
      p.base.y += dy; seated.push({ id: p.from.id, mm: dy * 1000 }); if (p.role === "device" && mounts.device) mounts.device.y += dy;
    }
    await respira();
    // Monturas de las ranuras sin pieza montada aún (30j): el punto donde se colgaría el accesorio.
    // Con pieza montada, el centro de su caja (el botón del taller apunta a lo que se ve).
    group.updateMatrixWorld(true);
    if (!mounts.device) {
      const dev = [...parts].reverse().find((p) => p.role === "device");
      if (dev) { const b = new THREE.Box3().setFromObject(dev.object); if (!b.isEmpty()) mounts.device = b.getCenter(new THREE.Vector3()); }
    }
    if (!mounts.device) { const at = spec.tweaks?.deviceZone ?? spec.tweaks?.device?.at ?? this.gen.underBarrel(spec); if (at) mounts.device = new THREE.Vector3(at[0], at[1], 0); }
    if (!mounts.light) {
      const lamp = parts.find((p) => p.role === "accessory");
      if (lamp) { const b = new THREE.Box3().setFromObject(lamp.object); if (!b.isEmpty()) mounts.light = b.getCenter(new THREE.Vector3()); }
    }
    if (!mounts.light) {
      const visible = spec.tweaks?.light && !isModule(spec.tweaks.light.id) ? spec.tweaks.light : null;
      const at = spec.tweaks?.lightZone?.at ?? visible?.at;
      if (at) mounts.light = new THREE.Vector3(at[0], at[1], 0);
    }
    // Sin raíl lateral, la ranura Módulo apunta al cajón de mecanismos (los módulos internos no crean una pieza 3D).
    if (!mounts.light) {
      const core = parts.find((p) => p.role === "receiver" || p.role === "body" || p.role === "frame");
      if (core) { const b = new THREE.Box3().setFromObject(core.object); if (!b.isEmpty()) mounts.light = b.getCenter(new THREE.Vector3()); }
    }
    const size = BASE_SIZE[spec.parts[0]?.from ?? ""] ?? 1;
    if (size !== 1) {
      for (const p of parts) { p.object.position.multiplyScalar(size); p.object.scale.multiplyScalar(size); }
      muzzle?.multiplyScalar(size); if (sight !== null) sight *= size; if (ironRearX !== null) ironRearX *= size;
      for (const k of ["optic", "muzzle", "device", "light"] as const) mounts[k]?.multiplyScalar(size);
      group.updateMatrixWorld(true);
    }
    await respira();
    // Centrar y guardar posiciones base para el despiece.
    const box = new THREE.Box3().setFromObject(group);
    // Mira integrada en el modelo (asa-mira, visor de fábrica) sin óptica añadida: la línea de mira pasa por el centro de
    // esa mira; si no, el arma apuntaba por encima de todo el modelo y la mira "no funcionaba"
    // Packs del usuario (kit39): su mira integrada (alza, asa del G36C…) es decorativa; con una mira montada se oculta
    // Mira de serie del modelo (packs del usuario): su pieza "scope" no la monta nadie más; se añade aquí
    const decor: { object: THREE.Object3D }[] = [];
    { const be = this.gen.byId.get(spec.parts[0].from);
      if (be?.pack === "kit39" && be.parts.some((p) => p.role === "scope")) {
        const sc = await this.nodes(be, "scope");
        if (sc.children.length) { if (size !== 1) { sc.scale.setScalar(size); } add(sc, "scope", be, [0, 1.4, 0]); decor.push({ object: sc }); }
      } }
    // Óptica de serie del modelo (punto rojo, holográfica, visor) sin óptica montada: no se ve ni se apunta por ella;
    // el arma lleva sus miras de hierro (defaultIron) y la óptica se monta como accesorio desmontable (nota del usuario:
    // «o tengan mira de hierro, o miras desmontables»; antes el taller decía «óptica vacía» con una óptica a la vista)
    const os = this.gen.byId.get(spec.parts[0].from)?.ownSight;
    // (28/12: también el alza de serie: el arma lleva uno de nuestros juegos)
    if (spec.optic || corto || ironSet || !ownIrons(this.gen.byId.get(spec.parts[0].from))) for (const p of decor) p.object.visible = false;
    // Sin mira montada se apunta por la de serie del modelo (su alza), si la tiene
    let ownSight: { kind: string; zoom: number } | undefined;
    if (!spec.optic && !ironSet && os && os.kind === "alza" && decor.length) {
      const ob = new THREE.Box3(); for (const p of decor) ob.expandByObject(p.object);
      if (!ob.isEmpty()) {
        const lx = os.lens ? os.lens[0] * size : os.kind === "alza" ? ob.min.x : (ob.min.x + ob.max.x) / 2;
        // Alza de serie: la línea pasa por el agujero real de la mira (no por el borde de su caja); si es una
        // muesca abierta, por su borde alto, como antes.
        const hole = os.kind === "alza" && !os.lens ? apertureCenter(decor[0].object) : null;
        // Alza de mirilla (hueco cerrado) que es solo el alza (no alza y punto en una pieza): como las mirillas del
        // catálogo, se oculta al apuntar del todo (gun.ts) para que el aro no tape la vista (nota del usuario, ELL6537)
        if (hole !== null && ob.max.x - ob.min.x < 0.12) decor[0].object.userData.ironRear = "mirilla";
        const ly = os.lens ? os.lens[1] * size : os.kind === "alza" ? (hole ?? ob.max.y - 0.003) : ob.min.y + (ob.max.y - ob.min.y) * 0.62;
        sight = ly; ironRearX = lx; ownSight = { kind: os.kind, zoom: os.zoom };
      }
    }
    await respira();
    // Miras sobre un hueco (guardamanos ajeno más bajo, cañón a la vista): un poste hasta el arma; la mira no se mueve
    group.updateMatrixWorld(true);
    for (const p of parts.filter((q) => q.role === "scope" && q.object.visible)) {
      const at = new THREE.Matrix4().copy(p.object.matrixWorld).invert();
      for (const m of posts(p.object, holds(), parts.filter((q) => q.role === "scope" && q !== p && q.object.visible).map((q) => q.object))) { seated.push({ id: `poste ${p.from.id}`, mm: m.userData.gap * 1000 }); m.applyMatrix4(at); p.object.add(m); }
    }
    if (sight === null) {
      const own = parts.filter((p) => p.role === "scope" && p.from.id !== "rail" && p.from.id !== "riser" && p.from.pack !== "kit39");
      if (own.length) { const ob = new THREE.Box3(); for (const p of own) ob.expandByObject(p.object); if (!ob.isEmpty()) { sight = ob.min.y + (ob.max.y - ob.min.y) * 0.62; zoom = Math.max(zoom, 1.6); } }
    }
    // Sin ninguna mira (pistolas, revólveres y armas cuyo modelo no trae alza): se apunta por el lomo, como con las
    // miras integradas de una pistola: alza en la parte trasera de la corredera/cajón y punto cerca de la boca; la línea
    // de mira pasa por lo más alto del lomo delantero. Antes se apuntaba «estilo Black» (arma a un lado, sin alinear).
    let bodyLine = false; // (la línea no sale de unas miras del modelo sino del lomo: ver el ajuste de más abajo)
    if (!spec.optic && ironRearX === null && sight !== null && !ownSight) {
      // (miras propias del modelo como piezas —pistolas procedurales—: se apunta por ellas, el ojo detrás de la trasera)
      group.updateMatrixWorld(true);
      const own = parts.filter((p) => p.role === "scope" && p.from.id !== "rail" && p.from.id !== "riser");
      if (own.length) { const ob = new THREE.Box3(); for (const p of own) ob.expandByObject(p.object); if (!ob.isEmpty() && ob.max.x - ob.min.x > 0.04) { ironRearX = ob.min.x; sight = ob.max.y - 0.0015; } }
      // (pistolas modulares: traen la altura de sus miras pero no la posición del alza: va en la parte trasera)
      // (y armas largas generadas por código con su altura de mira pero sin alza: el alza a un tercio del cajón)
      if (ironRearX === null) { const hg = spec.type === "pistol" || spec.type === "revolver"; const bb = new THREE.Box3(); for (const p of parts) if (p.role !== "magazine" && p.role !== "muzzle" && p.role !== "stock") bb.union(new THREE.Box3().setFromObject(p.object)); if (!bb.isEmpty()) { ironRearX = bb.min.x + (bb.max.x - bb.min.x) * (hg ? 0.12 : 0.35); bodyLine = true; } }
    }
    if (!spec.optic && ironRearX === null && sight === null) {
      group.updateMatrixWorld(true);
      const bb = new THREE.Box3(); for (const p of parts) if (p.role !== "magazine" && p.role !== "muzzle" && p.role !== "stock") bb.union(new THREE.Box3().setFromObject(p.object));
      if (!bb.isEmpty()) {
        const L = bb.max.x - bb.min.x, v = new THREE.Vector3();
        const topAt = (x0: number, x1: number) => { let top = -Infinity; for (const p of parts) if (p.role !== "magazine" && p.role !== "muzzle" && p.role !== "stock") p.object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (v.x >= x0 && v.x <= x1 && Math.abs(v.z) < 0.015 && v.y > top) top = v.y; } }); return top; };
        const handgun = spec.type === "pistol" || spec.type === "revolver";
        const xr = bb.min.x + L * (handgun ? 0.12 : 0.35), yf = topAt(bb.max.x - L * 0.2, bb.max.x - L * 0.02), yr = topAt(xr - L * 0.06, xr + L * 0.06);
        if (Number.isFinite(yf) && Number.isFinite(yr)) { sight = Math.max(yf, Math.min(yr, yf + 0.012)) + 0.001; ironRearX = xr; bodyLine = true; }
      }
    }
    // (Si una pieza asoma por encima de la línea entre el ojo y la boca —el cajón justo detrás del alza, pero también
    //  tapas y asas de delante—, al apuntar tapa la vista. En las líneas deducidas del lomo se sube por encima de lo más
    //  alto de TODA la franja; con miras propias del modelo solo se mira el tramo detrás del alza, donde va el ojo, para
    //  no desalinear esas miras.)
    //  Margen: 11 mm en las líneas del lomo (el círculo de mira mide ~11 mm a la distancia del ojo: con 4 mm la tapa del
    //  cajón seguía dentro —nota del usuario, 799A—); 4 mm si hay miras propias. En armas cortas y escopetas no se toca
    //  (nota del usuario: las cortas llevan la mira en la corredera y en las escopetas el apuntado se queda como está).
    if (!spec.optic && (!ironSet || (bodyLine && spec.type === "shotgun")) && ironRearX !== null && sight !== null && !ownSight) {
      const lift = bodyLine && !handgunT && spec.type !== "shotgun";
      const escopeta = bodyLine && spec.type === "shotgun", margin = lift ? 0.011 : escopeta ? 0.022 : 0.004; // (escopetas sin alza: a 4 mm el ojo rozaba el lomo y el retroceso lo metía dentro del cajón, que se veía hueco)
      group.updateMatrixWorld(true); const v = new THREE.Vector3(); let top = -Infinity;
      const x0 = ironRearX - 0.2, x1 = lift ? Math.max(ironRearX, muzzle?.x ?? box.max.x) : ironRearX - (bodyLine ? 0 : 0.012); // (con miras propias, sin contar la propia alza: la línea subía 9 mm por encima de su mirilla)
      for (const p of parts) if (p.role !== "scope" && p.role !== "muzzle" && p.role !== "magazine") p.object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (v.x > x0 && v.x < x1 && Math.abs(v.z) < 0.02 && v.y > top) top = v.y; } });
      if (escopeta) { const solids = parts.filter((p) => !["scope", "muzzle", "magazine"].includes(p.role)).map((p) => p.object), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0); for (let x = x0; x <= x1; x += 0.008) { rc.set(v.set(x, 1, 0), dn); const h = rc.intersectObjects(solids, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h && h.point.y > top) top = h.point.y; } } // (caras grandes sin vértices a mitad)
      if (Number.isFinite(top) && top + margin > sight) sight = top + margin;
    }
    // Miras de hierro: la línea de mira pasa por la punta del punto de mira (la pieza de mira más adelantada), que es la
    // que marca el blanco; si el alza y el punto no están a la misma altura, manda el punto (hasta 2,5 cm de diferencia)
    if (!ironSet && ironRearX !== null && sight !== null) {
      group.updateMatrixWorld(true);
      let best: THREE.Box3 | null = null, bx = -Infinity;
      for (const p of parts) if (p.role === "scope" && p.from.id !== "rail" && p.from.id !== "riser") { const bb = new THREE.Box3().setFromObject(p.object); if (!bb.isEmpty() && bb.min.x > ironRearX + 0.08 && bb.max.x > bx) { bx = bb.max.x; best = bb; } }
      if (best && Math.abs(best.max.y - 0.0015 - sight) < 0.006) sight = best.max.y - 0.0015;
    }
    // (la cinta de la era rústica sobresale un poco de la culata: en culatas altas asomaba en la línea de mira; ahí no se pone)
    if (sight !== null) for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (p.from.id !== "era-tape") continue; p.object.updateWorldMatrix(true, true); if (new THREE.Box3().setFromObject(p.object).max.y > sight - 0.002) { group.remove(p.object); parts.splice(i, 1); } }
    // Canal central en el raíl auxiliar si corta la línea de las miras de hierro.
    // Se conservan el asiento lateral, la altura de la mira y la caja exterior.
    if (sight !== null && !miraZ) for (const p of parts) {
      if (p.from.id !== "rail") continue;
      const rail = p.object, bounds = new THREE.Box3().setFromObject(rail);
      if (sight > bounds.max.y || sight < bounds.min.y) continue;
      for (const child of rail.children) {
        if (!(child instanceof THREE.Mesh)) continue;
        const old = child.geometry as THREE.BufferGeometry;
        const sides = [-1,1].map(side => old.clone().scale(1,1,.32).translate(0,0,side*.00714));
        child.geometry = mergeGeometries(sides);
      }
    }
    // X de la lente trasera de la óptica visible (montada o propia del modelo), sin contar miras de hierro, raíles ni bases
    let opticX: number | undefined;
    if (ironRearX === null) {
      group.updateMatrixWorld(true); const ob = new THREE.Box3();
      for (const p of parts) if (p.role === "scope" && p.object.visible !== false && p.from.pack !== "iron" && p.from.id !== "rail" && p.from.id !== "riser" && !/^k-ironsight/.test(p.from.id)) ob.expandByObject(p.object);
      if (!ob.isEmpty()) opticX = ob.min.x;
    }
    const center = box.getCenter(new THREE.Vector3());
    center.z = 0; // el eje del arma (cañón, mira) está en z = 0: así al apuntar la mira queda centrada
    const length = box.max.x - box.min.x;
    for (const p of parts) { p.object.position.sub(center); p.base.copy(p.object.position); p.explode.multiplyScalar(length * 0.18); }
    for (const k of ["optic", "muzzle", "device", "light"] as const) mounts[k]?.sub(center);
    const muzzleOut = (muzzle ?? new THREE.Vector3(box.max.x, center.y, 0)).clone().sub(center);
    group.updateMatrixWorld(true);
    await respira();
    const handles = this.handles(spec, parts, new THREE.Box3().setFromObject(group), muzzleOut);
    // Muchos modelos traen paredes de una sola cara (tapas, tambores, gomas de ocular): desde el otro lado se veía el hueco y el fondo. En la mano ya
    // iban a dos caras (`Gun.equip`); ahora también en el taller, los iconos y el suelo. Los cristales, no; las sombras, con la cara de siempre.
    group.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const q of Array.isArray(m) ? m : [m]) if (!q.transparent && q.side === THREE.FrontSide) { q.side = THREE.DoubleSide; q.shadowSide ??= THREE.BackSide; q.needsUpdate = true; } });
    return { ao, height: raw.max.y - raw.min.y, group, parts, length, muzzle: muzzleOut, sightY: sight === null ? null : sight - center.y, sightX: ironRearX === null ? undefined : ironRearX - center.x, sightZ: miraZ ? miraZ * size : undefined, opticX: opticX === undefined ? undefined : opticX - center.x, ownSight, bodyLine, zoom, handles, mounts };
  }

  /** Estima dónde agarran las manos: empuñadura (junta o detrás del cargador), guardamanos, pozo y palanca. */
  private handles(spec: WeaponSpec, parts: AssembledPart[], box: THREE.Box3, muzzle: THREE.Vector3) {
    const L = box.max.x - box.min.x, H = box.max.y - box.min.y;
    const part = (role: PartRole) => parts.find((p) => p.role === role);
    /** Caja de la pieza, o null si no aporta malla (caja vacía) o algún extremo no es finito: sus cuentas daban NaN. */
    const boxOf = (o: THREE.Object3D): THREE.Box3 | null => {
      const b = new THREE.Box3().setFromObject(o);
      return b.isEmpty() || ![b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite) ? null : b;
    };
    const handgun = spec.type === "pistol" || spec.type === "revolver";
    // Pistola o revólver con culata de hombro: se sujeta a dos manos (la de apoyo nunca sobre la empuñadura)
    const stockPistol = handgun && gripTraits(spec).stock;
    const mag = part("magazine"); const magBox = mag ? boxOf(mag.object) : null;
    // Por defecto, bajo el cajón junto a su parte trasera (si la pieza de la empuñadura no da una caja válida)
    let grip = new THREE.Vector3(box.min.x + L * (handgun ? 0.35 : 0.38), box.min.y + H * 0.3, 0);
    const gp = part("grip") ?? part("frame");
    const gpart = part("grip");
    const pistolete = !handgun && !!gpart && !part("stock") && !spec.tweaks?.pstock; // (arma larga con empuñadura y sin culata: cobb-500, qb327)
    const whole = gp ?? part("body");
    if (!gpart && spec.type === "revolver" && whole) {
      // Revólver: el armazón (o el modelo entero) es todo el arma (cañón, tambor y culata); la empuñadura es su parte baja trasera
      const b = boxOf(whole.object);
      if (b) { const w = b.max.x - b.min.x, hh = b.max.y - b.min.y; grip = new THREE.Vector3(b.min.x + w * 0.13, b.min.y + hh * 0.3, 0); }
    } else if (gp) { const b = boxOf(gp.object); if (b) grip = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y - (b.max.y - b.min.y) * (pistolete ? 0.27 : 0.35), 0);
      // (23/12: hay empuñaduras que traen el guardamonte: el centro de su caja caía sobre el gatillo y la mano no la cogía)
      if (b && gpart && !handgun) { const x = ejeDelMango(gp.object, b, grip.y); if (x != null) grip.x = x; } }
    else if (spec.type === "pistol" && spec.layout === "body" && part("body") && boxOf(part("body")!.object)) {
      // (91d) Pistola de una pieza: la empuñadura se mide en su propio cuerpo (con culata, la caja entera la bajaba y la echaba atrás)
      const b = boxOf(part("body")!.object)!;
      grip = new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * 0.18, b.min.y + (b.max.y - b.min.y) * 0.36, 0);
    }
    else if (handgun && magBox) grip = new THREE.Vector3((magBox.min.x + magBox.max.x) / 2, magBox.max.y - (magBox.max.y - magBox.min.y) * 0.3, 0);
    // Cargador en la empuñadura (MP7, Uzi, MP9…: subfusil con el cargador en la mitad trasera): se agarra el cargador
    else if (magBox && spec.type === "smg" && (magBox.min.x + magBox.max.x) / 2 < box.min.x + L * 0.5) grip = new THREE.Vector3((magBox.min.x + magBox.max.x) / 2, magBox.max.y - (magBox.max.y - magBox.min.y) * 0.25, 0);
    else if (magBox) grip = new THREE.Vector3(magBox.min.x - L * 0.09, box.min.y + H * 0.32, 0);
    else if (spec.type === "smg") grip = gripFromShape(parts, box) ?? grip;
    // (AST-012) Cajones con el gatillo en su extremo trasero y sin empuñadura propia: los repartos de arriba (por el largo o
    // por el cargador) caían por delante del gatillo y el guante tapaba la mira. La mano va a la muñeca de la culata.
    const muneca = !gpart && !handgun ? MUNECA[`${spec.parts[0].from}+${part("stock")?.from.id}`] ?? MUNECA[spec.parts[0].from] : undefined, mbx = muneca && (part("receiver") ?? part("body"));
    const mb0 = mbx ? boxOf(mbx.object) : null;
    if (muneca && mb0) grip = new THREE.Vector3(mb0.min.x + (mb0.max.x - mb0.min.x) * muneca[0], mb0.min.y + (mb0.max.y - mb0.min.y) * muneca[1], 0);
    // Largo de tiro: en un arma de hombro la mano de disparo está a ≥ 30 cm del talón de la culata (si sale menos, el
    // punto estaba en la culata: «disparar con la culata»)
    // (23/12: solo sin empuñadura propia: con ella la mano va a ella, aunque la culata sea corta; salía 7-10 cm por delante)
    if (!handgun && spec.type !== "bullpup" && spec.type !== "smg" && grip.x < box.min.x + 0.3 && L > 0.8 && !gpart && !muneca) grip.x = box.min.x + Math.min(0.36, L * 0.3);
    // Ninguna coordenada puede salir NaN/Infinity (una pieza sin malla daba cajas vacías y la empuñadura se perdía)
    if (![grip.x, grip.y, grip.z].every(Number.isFinite)) grip = new THREE.Vector3(box.min.x + L * (handgun ? 0.35 : 0.38), box.min.y + H * 0.3, 0);
    const fp = part("pump") ?? part("front");
    const fb = fp ? boxOf(fp.object) : null;
    // Piezas del cuerpo, el armazón, el agarre delantero y la corredera de bombeo (también para los anclajes)
    const dev = part("device"), db = dev ? boxOf(dev.object) : null;
    // (anclajes: las armas por código traen el cuerpo como `receiver`, no como `body`; sin él, el anclaje `frame` de las
    //  pistolas con culata del kit y de todas las armas largas salía nulo y copiaba el guardamanos)
    const fr = part("frame") ?? part("receiver") ?? part("body"), frb = fr ? boxOf(fr.object) : null;
    const pump = part("pump"), pb = pump ? boxOf(pump.object) : null;
    const front = part("front"), fb2 = front ? boxOf(front.object) : null;
    let support = handgun
      // Pistola o revólver con culata: la mano de apoyo va delante, bajo el armazón (nunca encima de la otra mano)
      ? stockPistol && frb ? new THREE.Vector3(frb.min.x + (frb.max.x - frb.min.x) * 0.6, Math.max(frb.min.y + 0.004, grip.y - 0.012), 0) : grip.clone().add(new THREE.Vector3(0.01, -0.01, 0))
      : fb ? new THREE.Vector3(fb.min.x + (fb.max.x - fb.min.x) * 0.35, fb.min.y + (fb.max.y - fb.min.y) * 0.15, 0)
      // Sin guardamanos aparte (armas de una pieza): justo delante del cargador, bajo el cajón; nunca a media altura del
      // largo total (con la culata incluida caía sobre el cañón)
      // (fusiles, escopetas, LMG… de una pieza: la mano va al guardamanos, a un 40 % del tramo empuñadura→boca y a unos
      // 22-28 cm de la empuñadura; antes quedaba a 16 cm, pegada a ella, como agarrando una pistola)
      : spec.type !== "smg" ? new THREE.Vector3(grip.x + Math.min(0.4, Math.max(0.24, (box.max.x - grip.x) * 0.4)), Math.max(box.min.y + H * 0.35, grip.y), 0)
      : magBox && magBox.max.x > grip.x ? new THREE.Vector3(Math.max(magBox.max.x + 0.035, grip.x + 0.1), Math.max(grip.y, magBox.max.y - 0.005), 0)
      : new THREE.Vector3(Math.min(box.min.x + L * 0.68, grip.x + 0.16), Math.max(box.min.y + H * 0.35, grip.y), 0);
    if (![support.x, support.y, support.z].every(Number.isFinite)) support = grip.clone();
    const magwell = magBox ? new THREE.Vector3((magBox.min.x + magBox.max.x) / 2, magBox.min.y + (magBox.max.y - magBox.min.y) * 0.2, 0) : grip.clone().add(new THREE.Vector3(L * 0.1, -H * 0.1, 0));
    const charge = new THREE.Vector3(handgun ? box.min.x + L * 0.25 : box.min.x + L * 0.5, box.max.y - H * 0.15, 0);
    const supBuild = buildSupportSegment(parts, grip, magBox, muzzle, spec);
    const supportSegment = supBuild.seg, supportWrap = supBuild.wrap;
    // Mano de apoyo en armas largas: guardamanos delantero si lo hay; si no, la parte delantera del cajon delante
    // del cargador; sin sitio, envuelve la mano del gatillo (`supportWrap`). Nunca en el cargador ni en el aire.
    let frontAnchor: THREE.Vector3 | null = null;
    if (!handgun && !stockPistol) {
      if (supportWrap) frontAnchor = grip.clone().add(new THREE.Vector3(0.012, -0.018, 0));
      else if (supportSegment) frontAnchor = new THREE.Vector3(...supportTargetAt(supportSegment, grip.x, spec.type, supportParameter(spec.type, "front") ?? 0.5));
    }
    // Anclajes de la mano de apoyo por soporte (perfil de agarre): cada uno sobre su pieza
    const anchors: Record<Support, THREE.Vector3 | null> = {
      none: null,
      // Dos manos en la empuñadura: la de apoyo envuelve a la principal, algo por delante y por debajo
      grip: grip.clone().add(new THREE.Vector3(0.012, -0.018, 0)),
      front: frontAnchor ? frontAnchor.clone() : (fb2 ? new THREE.Vector3(fb2.min.x + (fb2.max.x - fb2.min.x) * 0.35, fb2.min.y + (fb2.max.y - fb2.min.y) * 0.2, 0) : handgun && !stockPistol ? null : support.clone()),
      vgrip: vgripAnchor(parts) ?? (db ? new THREE.Vector3((db.min.x + db.max.x) / 2, db.min.y + (db.max.y - db.min.y) * 0.45, 0) : null),
      mag: magBox ? new THREE.Vector3(magBox.max.x - (magBox.max.x - magBox.min.x) * 0.3, magBox.max.y - (magBox.max.y - magBox.min.y) * 0.4, 0) : null,
      frame: frb ? new THREE.Vector3(frb.min.x + (frb.max.x - frb.min.x) * 0.72, frb.min.y + 0.004, 0) : null,
      pump: pb ? new THREE.Vector3((pb.min.x + pb.max.x) / 2, pb.min.y + (pb.max.y - pb.min.y) * 0.2, 0) : null,
      custom: null, // (agarre libre: lo calcula gun.ts a partir de la posición elegida)
    };
    // La mano de apoyo nunca agarra la punta del cañón: como mucho a ~55 % del tramo empuñadura→boca y a un antebrazo
    // de distancia (armas cortas tipo MP5K: justo delante del cargador)
    // La mano de apoyo llega hasta donde acaba el cuerpo grueso del arma (cajón o guardamanos, leído de su forma), sin
    // pasar al cañón fino ni a más de un antebrazo: en una MP7 envuelve la parte delantera del cajón; en una MP5K se queda
    // delante del cargador
    // Armas largas: la palma de apoyo, en la cara inferior real del guardamanos o del cuerpo a esa altura (leída de la
    // forma), no a media altura (se veía la mano en el costado o por encima)
    // (solo en subfusiles: en fusiles de una pieza el cargador cuenta como cuerpo y el guardamanos, más fino, quedaba fuera:
    // la mano de apoyo se quedaba junto a la empuñadura, como con una pistola)
    const smg = spec.type === "smg", end = smg && L < 0.45 ? thickEnd(parts, box, grip.x) : null; // (solo subfusiles compactos tipo MP7)
    const reach = Math.min(smg ? 0.17 : 0.42, (box.max.x - grip.x) * (smg ? 0.55 : 0.45), end !== null ? Math.max(0.06, end - 0.02 - grip.x) : Infinity);
    for (const a of [support, anchors.front]) if (a) { if (a.x > grip.x + reach) a.x = grip.x + reach; if (smg && !fb && a.x < grip.x + reach * 0.8) a.x = grip.x + reach * 0.8; if (a.y > grip.y + 0.06) a.y = grip.y + 0.06; }
    // (después de acercarla: la palma de apoyo, pegada a la cara inferior real del arma en su columna, hacia arriba o
    // hacia abajo; antes se calculaba donde estaba antes de acercarla y quedaba flotando bajo el guardamanos)
    // Ni pegada a la empuñadura (mano sobre mano, como con una pistola): un mínimo por delante, y luego a la cara inferior
    if (!handgun) for (const a of [support, anchors.front]) if (a) { const mn = Math.min(reach, smg ? Math.max(0.14, (box.max.x - grip.x) * 0.35) : Math.max(0.2, (box.max.x - grip.x) * 0.32)); if (a.x - grip.x < mn) a.x = grip.x + mn; }
    // (si en ese punto cuelga el cargador, la mano va justo delante de él, no encima del arma)
    if (!handgun) for (const a of [support, anchors.front]) if (a) { for (let i = 0; i < 8; i++) { const b = colBottom(parts, a.x); if (b === null || b > a.y - 0.09) break; a.x += 0.012; } }
    if (!handgun) for (const a of [support, anchors.front]) if (a) { const b = colBottom(parts, a.x); if (b !== null && b - a.y < 0.14 && a.y - b < 0.12) a.y = b + 0.004; }
    // Anclajes que faltan (pieza ausente o sin caja válida) o con coordenadas no finitas: la mano de apoyo va al
    // guardamanos (`front`) o al soporte calculado; nunca a la empuñadura en armas largas ni en pistolas con culata,
    // donde la mano izquierda quedaba encima de la derecha, como si el arma fuese a una mano
    if (!handgun || stockPistol) {
      const fb3 = anchors.front ?? support;
      for (const k of ["frame", "pump", "vgrip", "mag"] as const) {
        const a = anchors[k];
        if (!a || ![a.x, a.y, a.z].every(Number.isFinite)) anchors[k] = fb3.clone();
      }
    }
    // Ningún anclaje puede salir con NaN/Infinity: se descarta (la mano cae al soporte al usarlo)
    for (const k of Object.keys(anchors) as Support[]) {
      const a = anchors[k];
      if (a && ![a.x, a.y, a.z].every(Number.isFinite)) anchors[k] = null;
    }
    if (frontAnchor) anchors.front = frontAnchor;
    if (!handgun && !pb && frontAnchor) anchors.pump = frontAnchor.clone();
    // Empuñadura vertical fuera del alcance: la mano vuelve al guardamanos (pieza valida), no al aire.
    if (!handgun && anchors.front && supportSegment) {
      const v = anchors.vgrip;
      if (v && (![v.x, v.y, v.z].every(Number.isFinite) || v.x - grip.x > 0.34 || v.x - grip.x < 0.06)) {
        const fx = anchors.front.x, x0 = supportSegment.start[0], x1 = supportSegment.end[0];
        const magBlocksX = (x: number) => !!magBox && magBox.max.x > grip.x + 0.01 && x > magBox.min.x + 0.004 && x < magBox.max.x - 0.004;
        let done = false;
        if (x1 > x0 + 0.025) {
          let x = Math.min(x1, Math.max(x0, fx));
          x = Math.min(x, grip.x + 0.32);
          x = Math.min(x1, Math.max(x0, Math.max(x, grip.x + 0.09)));
          if (x - grip.x >= 0.08 && x - grip.x <= 0.345 && !magBlocksX(x)) {
            const off = x - 0.012 >= x0 + 0.002 ? -0.012 : 0.012;
            const sx = THREE.MathUtils.clamp(x + off, x0, x1);
            const p = sampleSupportSegment(supportSegment, (sx - x0) / (x1 - x0)).at;
            anchors.vgrip = new THREE.Vector3(p[0], p[1], p[2]);
            done = true;
          }
        }
        if (!done && frb) {
          // Guardamanos fuera de alcance o tapado por el cargador: parte delantera del cajon (pieza valida).
          const lo = Math.max(frb.min.x + 0.008, grip.x + 0.08), hi = Math.min(frb.max.x - 0.008, grip.x + 0.32);
          let x = Math.min(hi, Math.max(lo, grip.x + 0.12));
          if (magBlocksX(x)) {
            const ahead = magBox!.max.x + 0.008, behind = magBox!.min.x - 0.008;
            if (ahead >= lo && ahead <= hi) x = ahead;
            else if (behind >= lo && behind <= hi) x = behind;
          }
          anchors.vgrip = new THREE.Vector3(THREE.MathUtils.clamp(x, Math.min(lo, hi), Math.max(lo, hi)), frb.min.y + 0.004, 0);
        }
      }
    }
    return { grip, support, magwell, charge, anchors, supportSegment, supportWrap, supportPiece: supportWrap ? "wrap" : supBuild.piece };
  }
}

/** Despiece del kit (dirección en la que se separa cada pieza) y qué piezas llevan el color principal o el secundario. */
const KIT_EXPLODE: Partial<Record<string, [number, number, number]>> = {
  receiver: [0, 0, 0], barrel: [1.5, 0, 0], front: [1, 0.25, 0], stock: [-1.2, 0, 0], grip: [-0.2, -1, 0], magazine: [0, -1.2, 0], muzzle: [2, 0.3, 0],
  scope: [0, 1.4, 0], sight: [0, 1, 0], trigger: [0, -0.7, 0], charging: [-0.5, 0.8, 0], slide: [0, 1, 0], pump: [0.8, -0.7, 0], device: [0.6, -1.1, 0],
};

/** Los accesorios bajo el cañón son de tamaño de fusil: en armas cortas se reducen. */
/**
 * Empuñadura de un arma de una pieza (sin empuñadura ni cargador aparte), leída de su forma: por columnas a lo largo
 * del arma, lo que cuelga por debajo del cajón. El tramo colgante más trasero que no es la culata es la empuñadura
 * (en una MP7 o una Uzi, empuñadura y cargador son el mismo tramo). La mano va arriba de ese tramo, bajo el cajón.
 */
/**
 * (23/12) Culata de una pistola por código. Con el ancla en el mango (caída negativa) la de polímero, que corre sobre un tubo recto, salía
 * retorcida: en revólver se hace la de carabina y en pistola moderna sube al armazón. Se arregla aquí para que valga en armas guardadas.
 */
function culataPistola(s: ProcStock, d: PistolDesign): THREE.Group {
  if (s.drop >= 0) return buildStock(s);
  if (s.kind === "polymer" && d.family !== "revolver") return buildStock({ ...s, at: [0.004, -d.frame.h * 0.22], drop: 0.014 });
  return buildHeelStock(s.kind === "polymer" ? { ...s, kind: "carbine", drop: -0.018 } : s, gripPoly(d));
}
/** (91d) Culata de una pistola de una pieza: detrás de la corredera, por encima de la mano (antes salía del centro de la
 *  empuñadura y atravesaba la muñeca). Vale también para las armas ya guardadas. */
function pistolStockAt(spec: WeaponSpec, s: ProcStock, prof: { x0: number; x1: number; top: (number | null)[]; bot: (number | null)[] } | null | undefined): ProcStock {
  if (spec.type !== "pistol" || !prof) return s;
  const k = Math.min(prof.top.length - 1, Math.floor(prof.top.length * 0.06)), t = prof.top[k], b = prof.bot[k];
  if (t == null || b == null || t - b < 0.07) return s; // (solo si la trasera es la propia empuñadura)
  return { ...s, at: [prof.x0 + (prof.x1 - prof.x0) * 0.1, Math.max(s.at[1], t + 0.003)] };
}
/** Muñeca de la culata (donde va la mano de disparo) por cajón, o por cajón+culata, en fracciones de la caja del cajón: x desde su trasera, y desde abajo. */
const MUNECA: Record<string, [number, number]> = { "x-t-cigarra": [0.54, 0.38],
  "x-p4-mosin": [-0.09, 0.42],
  "x-p4-mosin+x-k-vorona-d": [-0.09, 0.3], // (culata con hueco para el pulgar: la mano abraza su montante)
  "x-shotgun-1": [-0.4, 0.28],
  "x-k-krone-45+x-k-krone-45": [0.24, 0.03], // (28/12: la empuñadura va en la culata; la mano caía en el gatillo y, con guardamanos largo, en el cargador)
  "x-k-valdern-12": [-0.2, 0.22], // (caía en mitad del cajón y al apuntar el guante tapaba el arma entera)
};
/**
 * Centro del mango a la altura `y` en una empuñadura que trae el guardamonte: la franja baja solo tiene mango y da su
 * centro; la inclinación la da el canto trasero. `null` si a esa altura la pieza no es más ancha que un mango.
 */
function ejeDelMango(o: THREE.Object3D, b: THREE.Box3, y: number): number | null {
  const h = b.max.y - b.min.y, v = new THREE.Vector3(), t = (y - b.min.y) / h, fr = [[0.08, 0.27], [0.38, 0.57], [t - 0.07, t + 0.07]].map(([a, c]) => ({ a, c, lo: Infinity, hi: -Infinity }));
  o.updateMatrixWorld(true);
  o.traverse((c) => {
    const m = c as THREE.Mesh, pos = m.isMesh ? m.geometry.attributes.position : null; if (!pos) return;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); const k = (v.y - b.min.y) / h; for (const f of fr) if (k >= f.a && k <= f.c) { f.lo = Math.min(f.lo, v.x); f.hi = Math.max(f.hi, v.x); } }
  });
  const [bajo, medio, mano] = fr; if (!(mano.hi - mano.lo > 0.095) || !(bajo.hi - bajo.lo < 0.1) || !Number.isFinite(medio.lo)) return null;
  const x = (bajo.lo + bajo.hi) / 2 + THREE.MathUtils.clamp((medio.lo - bajo.lo) / 0.3, -0.05, 0.25) * (t - 0.175);
  return THREE.MathUtils.clamp(x, b.min.x, (b.min.x + b.max.x) / 2);
}
function gripFromShape(parts: AssembledPart[], box: THREE.Box3): THREE.Vector3 | null {
  const body = parts.find((p) => p.role === "body"); if (!body) return null;
  const N = 48, L = box.max.x - box.min.x, minY = new Array<number>(N).fill(Infinity), v = new THREE.Vector3();
  body.object.updateMatrixWorld(true);
  body.object.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); const k = Math.min(N - 1, Math.max(0, Math.floor(((v.x - box.min.x) / L) * N))); if (v.y < minY[k]) minY[k] = v.y; }
  });
  const fin = minY.filter(Number.isFinite); if (fin.length < N * 0.6) return null;
  // Fondo del cajón: la mediana de los fondos de la mitad delantera (allí solo hay cajón, guardamanos y cañón)
  const front = minY.slice(Math.floor(N * 0.45)).filter(Number.isFinite).sort((a, b) => a - b);
  const recv = front[Math.floor(front.length * 0.6)] ?? box.min.y + (box.max.y - box.min.y) * 0.6;
  const drop = (k: number) => Number.isFinite(minY[k]) && minY[k] < recv - 0.025;
  // Tramos colgantes en el 70 % trasero; se descarta el que toca el extremo trasero (la culata)
  const segs: [number, number][] = [];
  for (let k = 0; k < Math.floor(N * 0.7); k++) { if (!drop(k)) continue; let e = k; while (e + 1 < N && drop(e + 1)) e++; segs.push([k, e]); k = e; }
  const cand = segs.filter(([a]) => a > N * 0.08);
  if (!cand.length) return null;
  const [a, b] = cand[0]; // el más trasero que no es culata
  const xa = box.min.x + (L * a) / N, xb = box.min.x + (L * (b + 1)) / N;
  // (tramo muy ancho = empuñadura y cargador juntos o guardamonte largo: la mano, hacia su parte trasera)
  const x = xb - xa > 0.07 ? xa + 0.03 : (xa + xb) / 2;
  // Altura: a ~5,5 cm del fondo de la empuñadura (la mano la abarca), nunca por encima del fondo del cajón
  let segMin = Infinity; for (let k = a; k <= b; k++) segMin = Math.min(segMin, minY[k]);
  return new THREE.Vector3(x, Math.min(recv - 0.022, segMin + 0.055), 0);
}
/** Cara inferior del arma (sin cargador, empuñaduras ni accesorios) en la columna x. */
/** Punto más bajo del arma (cualquier pieza salvo culata, mira y accesorios) en la columna x, por vértices. */
function colBottom(parts: AssembledPart[], x: number): number | null {
  let lo = Infinity; const v = new THREE.Vector3();
  for (const p of parts) {
    if (["stock", "scope", "device", "accessory", "muzzle"].includes(p.role)) continue;
    p.object.updateMatrixWorld(true);
    p.object.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; if (!pos) return;
      for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (Math.abs(v.x - x) < 0.014 && v.y < lo) lo = v.y; } });
  }
  return Number.isFinite(lo) ? lo : null;
}

/**
 * Segmento de apoyo del encargo 88: del frente del brocal a 2 cm de la boca, siguiendo la cara inferior real.
 * Se mide una sola vez al ensamblar; las cinco rodajas conservan centro, ancho y alto para que las manos no dependan
 * de nombres de piezas ni de ajustes por modelo. Los anclajes antiguos se conservan para recargas y otros sistemas.
 */
function buildSupportSegment(parts: AssembledPart[], grip: THREE.Vector3, magBox: THREE.Box3 | null, muzzle: THREE.Vector3, spec: WeaponSpec): { seg: SupportSegment | null; wrap: boolean; piece: "front" | "pump" | "receiver" | "wrap" | "handgun" } {
  const handgun = spec.type === "pistol" || spec.type === "revolver";
  const boxOfPart = (p: AssembledPart): THREE.Box3 | null => {
    const b = new THREE.Box3().setFromObject(p.object);
    return b.isEmpty() || ![b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].every(Number.isFinite) ? null : b;
  };
  const unionBox = (rs: PartRole[]): THREE.Box3 | null => {
    const set = new Set(rs); let u: THREE.Box3 | null = null;
    for (const p of parts) { if (!set.has(p.role)) continue; const b = boxOfPart(p); if (!b) continue; u = u ? u.union(b) : b.clone(); }
    return u;
  };
  const mkTris = (rs: PartRole[]): THREE.Vector3[][] => {
    const set = new Set(rs), tris: THREE.Vector3[][] = [];
    for (const p of parts) {
      if (!set.has(p.role)) continue;
      p.object.updateMatrixWorld(true);
      p.object.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const pos = m.geometry.attributes.position, idx = m.geometry.index; if (!pos) return;
        const at = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m.matrixWorld);
        for (let t = 0, n = idx ? idx.count : pos.count; t + 2 < n; t += 3) tris.push([at(t), at(t + 1), at(t + 2)]);
      });
    }
    return tris;
  };
  const cutWith = (tris: THREE.Vector3[][]) => (x: number) => {
    let top = -Infinity, bottom = Infinity, z0 = Infinity, z1 = -Infinity;
    for (const tr of tris) for (let e = 0; e < 3; e++) {
      const a = tr[e], b = tr[(e + 1) % 3], da = a.x - x, db = b.x - x;
      if ((da > 0) === (db > 0)) continue;
      const k = da / (da - db), y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
      top = Math.max(top, y); bottom = Math.min(bottom, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    return top > bottom && z1 > z0 ? { top, bottom, z0, z1 } : null;
  };
  const xMax = muzzle.x - 0.02;
  let roles: PartRole[] = ["receiver", "frame", "body", "front", "pump", "slide"];
  let piece: "front" | "pump" | "receiver" | "wrap" | "handgun" = handgun ? "handgun" : "receiver";
  let tris: THREE.Vector3[][] = [];
  let x0 = NaN, x1 = NaN, wrap = false;
  if (handgun) {
    const b = unionBox(["frame", "body", "slide", "front"]) ?? unionBox(["body", "frame", "slide"]);
    if (!b) return { seg: null, wrap: false, piece: "handgun" };
    const magEnd = magBox && magBox.max.x > grip.x ? magBox.max.x + 0.006 : grip.x + 0.02;
    x0 = Math.max(b.min.x + 0.003, Math.min(magEnd, b.max.x - 0.02));
    x1 = Math.min(b.max.x - 0.002, xMax);
    if (!(x1 > x0 + 0.012)) { x0 = Math.max(b.min.x + 0.002, grip.x + 0.01); x1 = Math.min(b.max.x - 0.002, xMax); }
    roles = ["frame", "body", "slide", "front"];
    tris = mkTris(roles);
  } else {
    // Armas largas: primero el guardamanos delantero (pieza `front` o `pump` con cara inferior real bajo el eje del
    // canon), nunca la pieza de arriba; si no lo hay, la parte delantera del cajon delante del cargador (subfusiles
    // compactos tipo Vector); si no queda sitio, envolver la mano del gatillo.
    type Pick = { roles: PartRole[]; tris: THREE.Vector3[][]; x0: number; x1: number };
    const validSpan = (tr: THREE.Vector3[][], xa: number, xb: number): { xa: number; xb: number } | null => {
      if (!(xb > xa + 0.005)) return null;
      const cut = cutWith(tr), N = 24, dx = (xb - xa) / N;
      let first = -1, last = -1;
      for (let i = 0; i <= N; i++) {
        const c = cut(xa + dx * i);
        if (c && c.bottom < muzzle.y - (laxo ? -0.006 : 0.001) && c.z1 - c.z0 >= (laxo ? 0.019 : 0.026) && c.top - c.bottom >= 0.018) { if (first < 0) first = i; last = i; }
      }
      if (first < 0 || last <= first) return null;
      return { xa: xa + dx * first, xb: xa + dx * last };
    };
    let picked: Pick | null = null, laxo = false;
    const busca = () => { for (const rs of [["front"], ["pump"]] as PartRole[][]) {
      const b = unionBox(rs);
      if (!b || b.max.x - b.min.x < 0.03 || b.max.x <= grip.x + 0.04 || b.min.y >= muzzle.y - (laxo ? -0.006 : 0.004)) continue;
      const xa0 = Math.max(b.min.x + 0.003, grip.x + 0.045);
      const xb0 = Math.min(b.max.x - 0.003, xMax);
      if (xb0 - xa0 < 0.02) continue;
      // Un cargador que sube hasta la pieza (p. ej. bullpup o escopeta con cargador delante): el apoyo va delante o
      // detras de el, nunca encima (se prueban los dos tramos que deja libres y se elige el mayor).
      const block = magBox && magBox.max.x > grip.x + 0.01 && magBox.min.y < b.min.y + 0.002 && magBox.max.y > b.min.y - 0.02
        ? [magBox.min.x - 0.006, magBox.max.x + 0.008] as [number, number] : null;
      const intervals: [number, number][] = block
        ? [[xa0, Math.min(xb0, block[0])], [Math.max(xa0, block[1]), xb0]].filter(([a, z]) => z - a >= 0.022) as [number, number][]
        : [[xa0, xb0]];
      if (!intervals.length) continue;
      const tr = mkTris(rs);
      let best: { xa: number; xb: number } | null = null;
      for (const [a, z] of intervals) {
        const span = validSpan(tr, a, z);
        if (span && span.xb - span.xa >= 0.022 && (!best || span.xb - span.xa > best.xb - best.xa)) best = span;
      }
      if (!best) continue;
      picked = { roles: rs, tris: tr, x0: best.xa, x1: best.xb };
      piece = rs[0] === "pump" ? "pump" : "front";
      break;
    } };
    busca();
    // (23/12) Sin sitio delante del cargador: antes que poner una mano sobre la otra, el guardamanos aunque sea fino o vaya por encima del cañón
    if (!picked && magBox) { const cj = unionBox(["receiver", "frame", "body"]); if (cj && magBox.min.y < cj.min.y - 0.004 && magBox.max.x > grip.x + 0.015 && magBox.max.x + 0.022 >= Math.min(cj.max.x - 0.002, xMax)) { laxo = true; busca(); } }
    const pk = picked as Pick | null; // (se rellena dentro de `busca`)
    if (!pk) {
      const frb = unionBox(["receiver", "frame", "body"]);
      if (frb) {
        roles = ["receiver", "frame", "body"];
        const magLow = !!magBox && magBox.min.y < frb.min.y - 0.004;
        const magFront = !!magBox && magLow && magBox.max.x > grip.x + 0.015;
        const frontEdge = Math.min(frb.max.x - 0.002, xMax);
        let start = grip.x + 0.05;
        let blocked = false;
        if (magFront && magBox) {
          if (magBox.max.x + 0.022 < frontEdge) start = Math.max(start, magBox.max.x + 0.008);
          else blocked = true; // el cargador ocupa todo el frente: no hay sitio delante
        }
        let xa = Math.max(frb.min.x + 0.003, start);
        let xb = frontEdge - 0.001;
        tris = mkTris(roles);
        if (blocked || xb - xa < 0.025) {
          wrap = true;
          xa = Math.max(frb.min.x + 0.002, Math.min(frontEdge - 0.012, grip.x + 0.01));
          xb = Math.max(xa + 0.008, Math.min(frontEdge, xa + 0.02));
        } else {
          const span = validSpan(tris, xa, xb);
          if (span && span.xb - span.xa >= 0.012) { xa = span.xa; xb = span.xb; }
        }
        x0 = xa; x1 = xb;
      } else {
        const any = unionBox(["receiver", "frame", "body", "front"]);
        if (!any) return { seg: null, wrap: false, piece: "receiver" };
        roles = ["receiver", "frame", "body", "front"];
        x0 = Math.max(any.min.x + 0.003, grip.x + 0.04);
        x1 = Math.min(any.max.x - 0.003, xMax);
        tris = mkTris(roles);
      }
    } else {
      roles = pk.roles; tris = pk.tris; x0 = pk.x0; x1 = pk.x1;
    }
  }
  if (!(x1 > x0 + 0.004) || ![x0, x1, muzzle.y].every(Number.isFinite)) return { seg: null, wrap, piece };
  const cut = cutWith(tris);
  const fallback = unionBox(roles) ?? unionBox(["front", "pump", "receiver", "frame", "body"]);
  const mk = (t: number): SupportSection => {
    const x = x0 + (x1 - x0) * t;
    let c = cut(x);
    for (let d = 0.002; !c && d < 0.08; d += 0.002) c = cut(x - d) ?? cut(x + d);
    const bx = fallback;
    const fb = c ?? { top: (bx ? bx.max.y : muzzle.y + 0.01), bottom: (bx ? bx.min.y : muzzle.y - 0.01), z0: (bx ? bx.min.z : muzzle.z - 0.01), z1: (bx ? bx.max.z : muzzle.z + 0.01) };
    let { top, bottom, z0, z1 } = fb;
    if (bottom > muzzle.y - 0.004) bottom = muzzle.y - 0.004;
    top = Math.max(top, bottom + 0.006);
    return { t, center: [x, (top + bottom) / 2, (z0 + z1) / 2] as [number, number, number], bottom, top,
      width: Math.max(0.006, z1 - z0), height: Math.max(0.006, top - bottom) };
  };
  const fine = Array.from({ length: 33 }, (_, i) => mk(i / 32));
  const samples = [0, 8, 16, 24, 32].map((k) => ({ ...fine[k], t: k / 32 }));
  const a = samples[0], b = samples[4];
  return { seg: { start: [a.center[0], a.bottom, a.center[2]], end: [b.center[0], b.bottom, b.center[2]], boreY: muzzle.y, samples, fine }, wrap, piece: wrap ? "wrap" : piece };
}
/** Hasta dónde llega por delante el cuerpo grueso del arma (columnas con al menos el 55 % del alto del cajón). */
function thickEnd(parts: AssembledPart[], box: THREE.Box3, gx: number): number | null {
  const N = 48, L = box.max.x - box.min.x, lo = new Array<number>(N).fill(Infinity), hi = new Array<number>(N).fill(-Infinity), v = new THREE.Vector3();
  for (const p of parts) {
    if (["magazine", "stock", "scope", "device", "accessory", "muzzle", "grip", "charging"].includes(p.role)) continue;
    p.object.updateMatrixWorld(true);
    p.object.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const pos = m.geometry.attributes.position; if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 3000));
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); const k = Math.min(N - 1, Math.max(0, Math.floor(((v.x - box.min.x) / L) * N))); if (v.y < lo[k]) lo[k] = v.y; if (v.y > hi[k]) hi[k] = v.y; }
    });
  }
  const k0 = Math.max(0, Math.floor(((gx - box.min.x) / L) * N));
  const h = (k: number) => (Number.isFinite(lo[k]) ? hi[k] - lo[k] : 0);
  const ref = Math.max(...Array.from({ length: Math.min(6, N - k0) }, (_, i) => h(k0 + i)));
  if (!(ref > 0)) return null;
  let e = k0; while (e + 1 < N && h(e + 1) >= ref * 0.55) e++;
  return box.min.x + (L * (e + 1)) / N;
}
const DEVICE_SCALE = (type: string) => (type === "pistol" || type === "revolver" ? 0.62 : type === "smg" ? 0.85 : 1);

/** Grosor máximo (ancho / largo) según el tipo, como en armas reales. */
const MAX_THICKNESS: Partial<Record<string, number>> = { pistol: 0.17, revolver: 0.2, smg: 0.12, rifle: 0.08, bullpup: 0.1, shotgun: 0.075, sniper: 0.075, lmg: 0.11, launcher: 0.16, flamethrower: 0.16 };

/**
 * Acabado común a todos los packs, para que convivan: colores poco saturados y en el rango de tonos
 * de un arma real (acero, polímero, madera). El metal refleja el entorno; plásticos y madera, poco.
 */
function finish(src: THREE.Material): THREE.Material {
  const m = src.clone() as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial || /Lens|Glass/i.test(m.name)) return m;
  const wood = /Wood|Handle/i.test(m.name);
  const polymer = /Polymer|Plastic|Black2/i.test(m.name);
  if (!m.map) {
    const hsl = { h: 0, s: 0, l: 0 }; m.color.getHSL(hsl);
    m.color.setHSL(hsl.h, hsl.s * (wood ? 0.6 : 0.3), THREE.MathUtils.clamp(hsl.l, 0.02, wood ? 0.3 : 0.24));
  }
  if (wood) { m.metalness = 0.0; m.roughness = 0.72; }
  else if (polymer) { m.metalness = 0.12; m.roughness = 0.72; } // polímero mate
  else { m.metalness = Math.max(m.metalness, 0.75); m.roughness = Math.max(Math.min(m.roughness, 0.4), WEAPON_MIN_ROUGH); } // acero, sin brillo de espejo
  // Variación de rugosidad compartida (mapa pequeño de lienzo, cacheado por clase): acero, polímero y madera
  // devuelven la luz con matices en vez de un acabado plano
  if (!m.roughnessMap) m.roughnessMap = roughnessTexture(wood ? "wood" : polymer ? "polymer" : "steel");
  m.envMapIntensity = Math.min(m.envMapIntensity, WEAPON_MAX_ENV); // tope de brillo (encargo arma quemada)
  m.userData.envBoost = 1; // sin sobreprecio de entorno: el arma FP usa el envMapIntensity de creación
  return m;
}

/** Rol de una malla: el primer antecesor que lo declara (las mallas multimaterial se cargan como grupo + hijos). */
/** Contacto de la empuñadura propia con su cajón: por vértice, cuánto se mueve (0 = pegado al cajón, 1 = libre). */
const gripWeights = new WeakMap<THREE.BufferGeometry, Float32Array>();
/**
 * Tamaño y ángulo de la empuñadura PROPIA: se dobla en vez de girar entera. Su guardamonte y su unión son la misma
 * superficie que el cajón, y al girarla o escalarla se abría la junta (guardamonte partido, bordes en zigzag). Los puntos
 * que tocan el cajón, o quedan a la altura de su junta, no se mueven, y el cambio va creciendo a lo largo de `reach` metros.
 */
function bendGrip(node: THREE.Object3D, recv: THREE.Object3D, anchor: THREE.Vector3, scale: number, angle: number, reach = 0.035) {
  if (Math.abs(scale - 1) < 1e-3 && Math.abs(angle) < 1e-3) return;
  const NEAR = 0.0015, near: { t: THREE.Triangle; b: THREE.Box3 }[] = []; let ready = false;
  node.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    const src = m.geometry, p = src.attributes.position;
    let w = gripWeights.get(src);
    if (!w) {
      src.computeBoundingBox(); const box = src.boundingBox!.clone().expandByScalar(NEAR), v = new THREE.Vector3(), c = new THREE.Vector3();
      if (!ready) {
        ready = true; // (triángulos del cajón que rozan la caja de la empuñadura)
        recv.traverse((q) => {
          const g = (q as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, a = g?.attributes.position; if (!a) return;
          const V = leeXYZ(a), I = leeTri(g!.index, a.count), n = I.length, at = (i: number) => { const k = I[i] * 3; return new THREE.Vector3(V[k], V[k + 1], V[k + 2]); }, { min: lo, max: hi } = box;
          for (let i = 0; i < n; i += 3) { let fuera = false; for (let e = 0; e < 3 && !fuera; e++) { const p = V[I[i] * 3 + e], q = V[I[i + 1] * 3 + e], r = V[I[i + 2] * 3 + e], c = e === 0 ? "x" : e === 1 ? "y" : "z"; fuera = Math.max(p, q, r) + NEAR < lo[c] || Math.min(p, q, r) - NEAR > hi[c]; } if (fuera) continue; const t = new THREE.Triangle(at(i), at(i + 1), at(i + 2)), b = new THREE.Box3().setFromPoints([t.a, t.b, t.c]).expandByScalar(NEAR); if (b.intersectsBox(box)) near.push({ t, b }); }
        });
      }
      const seam = new Map<string, [number, number, number]>();
      for (let i = 0; i < p.count; i++) {
        v.set(p.getX(i), p.getY(i), p.getZ(i));
        if (near.some((k) => k.b.containsPoint(v) && k.t.closestPointToPoint(v, c).distanceToSquared(v) < NEAR * NEAR)) seam.set(`${Math.round(v.x / NEAR)},${Math.round(v.y / NEAR)},${Math.round(v.z / NEAR)}`, [v.x, v.y, v.z]);
      }
      if (!seam.size) seam.set("", [anchor.x, anchor.y, anchor.z]);
      const S = [...seam.values()]; w = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        let d = Infinity; const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        for (const s of S) d = Math.min(d, (x - s[0]) ** 2 + (y - s[1]) ** 2 + (z - s[2]) ** 2);
        const t = Math.min(1, Math.sqrt(d) / reach, Math.max(0, anchor.y - y) / reach); w[i] = t * t * (3 - 2 * t); // (nada se mueve a la altura de la junta)
      }
      gripWeights.set(src, w);
    }
    const g = src.clone(), q = g.attributes.position, c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < q.count; i++) { const x = (p.getX(i) - anchor.x) * scale, y = (p.getY(i) - anchor.y) * scale; q.setXY(i, p.getX(i) + (anchor.x + x * c - y * s - p.getX(i)) * w[i], p.getY(i) + (anchor.y + x * s + y * c - p.getY(i)) * w[i]); }
    q.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); m.geometry = g;
  });
}

function roleOf(o: THREE.Object3D): string | null {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) {
    if (typeof n.userData.role === "string") return n.userData.role;
    const m = /^(body|slide|frame|barrel|magazine|scope|muzzle)/.exec(n.name);
    if (m) return m[1];
  }
  return null;
}

/** Estira por zonas la geometría de un nodo (en su propio marco). La geometría se copia: la caché no se toca. */
function stretchNode(node: THREE.Object3D, z: Stretches) {
  if (!z) return;
  node.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    m.geometry = m.geometry.clone();
    const p = m.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setX(i, stretchAll(p.getX(i), z));
    p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
  });
}

/** Convierte un glTF JSON con buffer en base64 en un .glb binario. */
function jsonToGlb(json: { buffers?: { uri?: string; byteLength: number }[] }): ArrayBuffer {
  let bin = new Uint8Array(0);
  const uri = json.buffers?.[0]?.uri;
  if (uri?.startsWith("data:")) {
    const raw = atob(uri.slice(uri.indexOf(",") + 1));
    bin = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    delete json.buffers![0].uri;
  }
  const pad = (n: number) => (n + 3) & ~3;
  let jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jLen = pad(jsonBytes.length), bLen = pad(bin.length);
  const out = new Uint8Array(12 + 8 + jLen + (bin.length ? 8 + bLen : 0));
  const dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.length, true);
  dv.setUint32(12, jLen, true); dv.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jLen); out.set(jsonBytes, 20);
  if (bin.length) { const o = 20 + jLen; dv.setUint32(o, bLen, true); dv.setUint32(o + 4, 0x004e4942, true); out.set(bin, o + 8); }
  jsonBytes = new Uint8Array(0);
  return out.buffer;
}
/** Altura de la boca del brocal: lo más bajo del cajón en la franja del pozo (rayos desde abajo), en coordenadas del arma. */
function bocaDelBrocal(cajon: THREE.Object3D[], x: number, len: number, group: THREE.Object3D): number | null {
  group.updateMatrixWorld(true); const rc = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0), H: number[] = [];
  for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) { rc.set(new THREE.Vector3(x + (i / 8) * len, -0.6, k * 0.005), up); const h = rc.intersectObjects(cajon, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h) H.push(h.point.y); }
  return H.length ? Math.min(...H) : null;
}

/** Cargador ajeno: donde asoma del brocal se centra con el propio del cajón (a lo largo y a lo ancho) y, si se queda corto, sube hasta tocar. */
function encajarCargador(mag: THREE.Object3D, propio: THREE.Object3D, cajon: THREE.Object3D[], group: THREE.Object3D) {
  group.updateMatrixWorld(true); mag.updateMatrixWorld(true); propio.updateMatrixWorld(true);
  const puntos = (o: THREE.Object3D) => { const P: THREE.Vector3[] = []; o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const g = m.geometry, a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count; for (let i = 0; i < n; i++) P.push(new THREE.Vector3().fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld)); }); return P; };
  // sección horizontal de la malla a la altura y: [x0, x1, z0, z1]
  const corte = (P: THREE.Vector3[], y: number) => { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let i = 0; i < P.length; i += 3) for (let e = 0; e < 3; e++) { const a = P[i + e], b = P[i + ((e + 1) % 3)]; if (a.y < y === b.y < y) continue; const t = (y - a.y) / (b.y - a.y), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return x1 > x0 ? [x0, x1, z0, z1] : null; };
  const O = puntos(propio), M = puntos(mag); if (!O.length || !M.length) return;
  const oy = O.reduce((r, p) => [Math.min(r[0], p.y), Math.max(r[1], p.y)], [9, -9]), rc = new THREE.Raycaster(), Z = new THREE.Vector3(0, 0, -1);
  const tapa = (x: number, y: number) => { rc.set(new THREE.Vector3(x, y, 0.4), Z); return rc.intersectObjects(cajon, true).length > 0; };
  // boca del brocal: lo más bajo del cajón que todavía tapa el cargador propio
  let boca = oy[1]; for (let y = oy[1] - 0.004; y > oy[0] + 0.02; y -= 0.004) { const c = corte(O, y); if (c && [0.3, 0.5, 0.7].some((u) => tapa(c[0] + (c[1] - c[0]) * u, y))) boca = y; }
  const y = Math.max(oy[0] + 0.01, boca - 0.006), a = corte(O, y), b = corte(M, y);
  if (a && b) { const dx = (a[0] + a[1] - b[0] - b[1]) / 2, dz = (a[2] + a[3] - b[2] - b[3]) / 2; if (Math.abs(dx) < 0.045) mag.position.x += dx; if (Math.abs(dz) < 0.01) mag.position.z += dz; }
  // hueco por arriba: del techo del cargador al bajo del cajón, en el tercio central
  mag.updateMatrixWorld(true); const caja = new THREE.Box3().setFromObject(mag), arriba = new THREE.Vector3(0, 1, 0), abajo = new THREE.Vector3(0, -1, 0); let hueco = 0;
  for (const u of [0.3, 0.4, 0.5, 0.6, 0.7]) { const x = caja.min.x + (caja.max.x - caja.min.x) * u, cz = (caja.min.z + caja.max.z) / 2; rc.set(new THREE.Vector3(x, caja.max.y + 0.01, cz), abajo); const t = rc.intersectObject(mag, true)[0]; if (!t || t.point.y < caja.max.y - 0.03) continue; rc.set(new THREE.Vector3(x, t.point.y - 0.004, cz), arriba); const h = rc.intersectObjects(cajon, true)[0]; if (h) hueco = Math.max(hueco, h.point.y - t.point.y); }
  if (hueco > 0.0005 && hueco < 0.04) mag.position.y += hueco + 0.003;
}
