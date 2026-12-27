// Kit del hangar (encargo 80b → montaje 80c): paredes, pilares, vigas, suelo y contenedores de Blender sobre el hall de
// `world.ts` (48 × 40 m, 7,5 m de alto). Cada pieza se carga una vez, se funde por material y se dibuja instanciada:
// una llamada de dibujo por material de pieza, la sala entera. Las paredes del kit van delante de las antiguas (que
// siguen dando la colisión exterior); el suelo antiguo queda invisible pero sigue recibiendo impactos y pasos.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { dress, kindOfName, type SurfKind } from "./surfmaps";
import { tagPbr, type PbrSurface } from "./pbrmaterials";
import { CONTENEDORES, PILARES, losetaTapada } from "./hallplano";
import { HALL as SITIO } from "./sitios";

export type KitPiece = "pared_modulo" | "pared_modulo_b" | "pilar_hangar" | "viga_techo" | "suelo_modulo" | "suelo_banda" | "contenedor_carga";

/** Caja de cada pieza en su GLB (medida): +X frente, +Y arriba, origen en el suelo. */
export const KIT_BOX: Record<KitPiece, [number, number, number, number, number, number]> = {
  pared_modulo: [-0.17, 0, -2, 0.44, 7.5, 2],
  pared_modulo_b: [-0.17, 0, -2, 0.46, 7.5, 2],
  pilar_hangar: [-0.42, 0, -0.42, 0.42, 7.5, 0.42],
  viga_techo: [-2, 0, -0.25, 2, 1.29, 0.25],
  suelo_modulo: [-2.01, 0, -2.01, 2.01, 0.07, 2.01],
  suelo_banda: [-2.01, 0, -2.01, 2.01, 0.07, 2.01],
  contenedor_carga: [-0.64, 0, -1.07, 0.64, 1.2, 1.07],
};

export interface KitPlacement { piece: KitPiece; pos: [number, number, number]; rotY: number; scaleZ?: number; collide?: boolean }

/** Medidas del hall (sitios.ts) y puerta de la sala de mando: [desde, hasta] sobre la pared derecha. */
export const HALL = { ...SITIO, doorRight: [16, 20] } as const;

/** Vigas del techo (centro en z). */
export const VIGAS = [8, 16, 24, 32] as const;

const inDoor = (a: number, b: number, d: readonly [number, number]) => a < d[1] - 1e-6 && b > d[0] + 1e-6;

/** Distribución del kit (pura: se prueba sin escena). */
export function hallKitLayout(): KitPlacement[] {
  const { W, BACK, H } = HALL, X = W / 2, out: KitPlacement[] = [];
  let n = 0;
  // Variante B (con armario saliente a 1,5–3 m) solo donde no cuelga nada de la pared antigua (armero, máquinas, radio,
  // carteles: `hallprops.ts`); en el resto, la A, cuya cara queda casi a ras
  const wall = (busy: readonly number[], at: number): KitPiece => ((n++ * 7) % 3 === 1 && busy.every((b) => Math.abs(b - at) > 2.6) ? "pared_modulo_b" : "pared_modulo");
  const busyL = [2, 6, 10, 14, 18, 22, 26, 34, 38], busyR = [6, 10, 14, 22, 26], busyF = [-22, -18, -10, -6, -2, 2, 8, 10, 14, 18], busyB = [-18, -14, -10, -4.5, 10, 14];
  // Hundidos en la pared antigua: el cuerpo del panel (x = 0,14 en el GLB) asoma 2 cm y la cara de chapa 6 cm, así
  // que lo que cuelga de la pared (armero, carteles, máquinas) sigue delante. Solo la bandeja de cables (a 5,5 m) sale.
  const back = -0.12;
  // Laterales (módulos de 4 m a lo largo de z), saltando el de la puerta
  for (let z = 2; z < BACK; z += 4) {
    out.push({ piece: wall(busyL, z), pos: [-X + back, 0, z], rotY: 0, collide: true });
    if (!inDoor(z - 2, z + 2, HALL.doorRight)) out.push({ piece: wall(busyR, z), pos: [X - back, 0, z], rotY: Math.PI, collide: true });
  }
  // Fondo (z = BACK, con el ascensor delante) y frente (z = 0), cerrados
  for (let x = -X + 2; x < X; x += 4) {
    out.push({ piece: wall(busyF, x), pos: [x, 0, back], rotY: -Math.PI / 2, collide: true });
    out.push({ piece: wall(busyB, x), pos: [x, 0, BACK - back], rotY: Math.PI / 2, collide: true });
  }
  // Pilares: esquinas y cada 8 m, fuera de los huecos de puerta y de los puestos (punto 34: ninguno delante de un
  // cartel o una interacción; la pared izquierda es la armería y la frontal, el almacén), apoyados en la cara de los paneles
  const pin = 0.50;
  for (const [x, z] of [...[-X + pin, X - pin].flatMap((x) => [[x, pin], [x, BACK - pin]]), ...PILARES.izq.map((z) => [-X + pin, z]), ...PILARES.dcha.map((z) => [X - pin, z]),
    ...PILARES.frente.map((x) => [x, pin]), ...PILARES.fondo.map((x) => [x, BACK - pin])]) {
    out.push({ piece: "pilar_hangar", pos: [x, 0, z], rotY: 0, collide: true });
  }
  // Vigas del techo cada 8 m, de pared a pared
  for (const z of VIGAS) for (let x = -X + 2; x < X; x += 4) out.push({ piece: "viga_techo", pos: [x, H - KIT_BOX.viga_techo[4], z], rotY: 0 });
  // Suelo 4 × 4 m, hundido 4,8 cm (la cara de hormigón queda 2 mm sobre el suelo antiguo, sin parpadeo). La franja amarillo/negro, solo
  // donde avisa de algo: ante el ascensor (borde en z = 32)
  for (let z = 2; z < BACK; z += 4) for (let x = -X + 2; x < X; x += 4) {
    if (losetaTapada(x, z)) continue; // (bajo la goma, la tarima o la moqueta no se ve)
    const band = Math.abs(x) < 8 && z === BACK - 10;
    out.push({ piece: band ? "suelo_banda" : "suelo_modulo", pos: [x, -0.048, z], rotY: band ? 0 : (((x * 3 + z * 5) & 3) * Math.PI) / 2 });
  }
  // Contenedores de carga, en Intendencia: dos en el suelo y uno encima
  for (const [x, y, z, rotY] of CONTENEDORES) out.push({ piece: "contenedor_carga", pos: [x, y, z], rotY, ...(y ? {} : { collide: true }) });
  return out;
}

export function placementMatrix(p: KitPlacement, m = new THREE.Matrix4()): THREE.Matrix4 {
  return m.compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rotY), new THREE.Vector3(1, 1, p.scaleZ ?? 1));
}

/** Caja de colisión de una pieza colocada (caja del GLB transformada). */
export function placementBox(p: KitPlacement): THREE.Box3 {
  const b = KIT_BOX[p.piece];
  // Paredes: solo hasta la cara de chapa (el armario de la B y la bandeja alta no frenan al jugador junto al armero)
  const front = p.piece.startsWith("pared") ? 0.2 : b[3];
  return new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(front, b[4], b[5])).applyMatrix4(placementMatrix(p));
}

const FILE: Record<KitPiece, string> = {
  pared_modulo: "pared_modulo", pared_modulo_b: "pared_modulo_b", pilar_hangar: "pilar_hangar", viga_techo: "viga_techo",
  suelo_modulo: "suelo_modulo", suelo_banda: "suelo_modulo", contenedor_carga: "contenedor_carga",
};
/** Mallas que se quitan del suelo liso (la franja solo va en `suelo_banda`). */
const NO_BAND = /^banda_/;

/** Acentos de color del kit que NO se visten de PBR: su color plano es la señal (amarillo, cian, negro…). */
const KIT_ACCENTS = new Set(["amarillo", "cian", "negro", "ambar", "foco"]);

/**
 * Superficie PBR de un material del kit según la pieza y su tipo (`kindOfName`), siguiendo el `use` del manifiesto:
 * suelo de hormigón M01, pared/pilar M02, techo M03, metal pintado M04, contenedor de chapa M05, rejilla/goma/madera…
 * Los acentos devuelven null (conservan su material anterior).
 */
export function kitPbrSurface(piece: KitPiece, matName: string, kind: SurfKind): PbrSurface | null {
  if (KIT_ACCENTS.has(matName.toLowerCase())) return null;
  switch (kind) {
    case "concrete": return piece.startsWith("suelo") ? "suelo" : "pared";
    case "steel": return piece === "viga_techo" ? "techo" : "metalCepillado";
    case "painted": return piece === "contenedor_carga" ? "chapa" : "metalPintado";
    case "rubber": return "goma";
    case "tile": return "suelo";
    case "wood": return "madera";
    case "ceiling": return "techo";
    case "crate": return "madera";
  }
}

/** Calidad baja: las cajas biseladas (44 triángulos, casi todas las piezas del kit) pasan a cajas lisas de 12. El resto no se toca. */
export function sinBiseles(root: THREE.Object3D): void {
  const tri = (m: THREE.Mesh) => (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, nodos: [THREE.Object3D, THREE.Mesh[]][] = [];
  root.traverse((o) => { const hs = o.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh); if (hs.length === 2 && o.type === "Group") nodos.push([o, hs]); else for (const h of hs) if (hs.length !== 2 || o.type !== "Group") nodos.push([o, [h]]); });
  for (const [, ms] of nodos) {
    if (Math.abs(ms.reduce((a, m) => a + tri(m), 0) - 44) > 0.5) continue;
    const b = new THREE.Box3(); for (const m of ms) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!); }
    // (solo si es una caja derecha en su propio eje: su volumen casi llena la caja que la envuelve; una diagonal, no)
    const u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3(), o = b.getCenter(new THREE.Vector3()), tam = b.getSize(new THREE.Vector3()); let vol = 0;
    for (const m of ms) { const q = m.geometry.attributes.position, ix = m.geometry.index, n = ix?.count ?? q.count, at = (i: number, r: THREE.Vector3) => r.fromBufferAttribute(q, ix ? ix.getX(i) : i).sub(o); for (let i = 0; i < n; i += 3) vol += at(i, u).dot(at(i + 1, v).cross(at(i + 2, w))) / 6; }
    const recta = vol > 0.8 * tam.x * tam.y * tam.z;
    if (!recta) continue; const cara = ms.reduce((a, m) => (tri(m) < tri(a) ? m : a));
    cara.geometry = new THREE.BoxGeometry(tam.x, tam.y, tam.z).translate(o.x, o.y, o.z); for (const m of ms) if (m !== cara) m.removeFromParent();
  }
}

/** Funde las mallas de un GLB por material, en el sistema del GLB. */
function mergeByMaterial(root: THREE.Object3D, skip?: RegExp, piece?: KitPiece): { geo: THREE.BufferGeometry; mat: THREE.Material }[] {
  root.updateMatrixWorld(true);
  const groups = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || (skip && skip.test(m.name))) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    // UV en metros (proyección por caja según la normal): misma densidad de píxel en toda la pieza, se llame como se
    // llame el UV original (algunas mallas del GLB no traen TEXCOORD_0). El material la escala con `tile`.
    const pos = g.attributes.position as THREE.BufferAttribute, nor = g.attributes.normal as THREE.BufferAttribute;
    const tile = kindOfName(m.material.name || "").tile;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const u = nx >= ny && nx >= nz ? z : x, v = ny >= nx && ny >= nz ? z : y;
      uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.applyMatrix4(m.matrixWorld);
    (groups.get(m.material) ?? groups.set(m.material, []).get(m.material)!).push(g);
  });
  const out: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  for (const [mat, list] of groups) {
    const geo = mergeGeometries(list, false); if (!geo) continue;
    if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      const sm = mat as THREE.MeshStandardMaterial, { kind } = kindOfName(sm.name || "");
      if (!sm.transparent && sm.emissive.getHex() === 0) {
        dress(sm, kind, 1, 1);
        // PBR con repetición [1,1]: la UV ya va en metros/tile (ver arriba), la misma densidad que hoy.
        const surf = piece ? kitPbrSurface(piece, sm.name || "", kind) : null;
        if (surf) tagPbr(sm, surf, [1, 1]);
      }
    }
    out.push({ geo, mat });
  }
  return out;
}

/** De las vigas, la sombra la da el acero: ni juntas de goma ni lámparas (52.000 triángulos menos por pasada). */
const SIN_SOMBRA: ReadonlySet<string> = new Set(["goma", "foco", "cian"]);
/** Piezas que proyectan sombra (las grandes y planas no: paredes y suelo solo la reciben). */
const CASTS: Partial<Record<KitPiece, boolean>> = { pilar_hangar: true, viga_techo: true, contenedor_carga: true };

/**
 * Monta el kit: las colisiones entran ya (antes de que el jugador se mueva) y las mallas cuando cargan los GLB.
 * Si un GLB falla, esa pieza no aparece y el hall antiguo sigue debajo. Devuelve el grupo y la promesa de carga.
 */
export function mountHallKit(scene: THREE.Scene, colliders: THREE.Box3[], baseUrl = "./hall/", ligero = false): { group: THREE.Group; ready: Promise<number> } {
  const layout = hallKitLayout();
  for (const p of layout) if (p.collide) colliders.push(placementBox(p));
  const group = new THREE.Group(); group.name = "hallkit"; scene.add(group);
  const byPiece = new Map<KitPiece, KitPlacement[]>();
  for (const p of layout) (byPiece.get(p.piece) ?? byPiece.set(p.piece, []).get(p.piece)!).push(p);
  const loader = new GLTFLoader(), files = new Map<string, Promise<THREE.Object3D | null>>();
  const load = (f: string) => files.get(f) ?? files.set(f, loader.loadAsync(baseUrl + f + ".glb").then((g) => { if (ligero) sinBiseles(g.scene); return g.scene; }, () => null)).get(f)!;
  const ready = Promise.all([...byPiece].map(async ([piece, list]) => {
    const root = await load(FILE[piece]);
    if (!root) return 0;
    const m = new THREE.Matrix4();
    let calls = 0;
    for (const { geo, mat } of mergeByMaterial(root, piece === "suelo_modulo" ? NO_BAND : undefined, piece)) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => im.setMatrixAt(i, placementMatrix(p, m)));
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = !!CASTS[piece] && !(piece === "viga_techo" && SIN_SOMBRA.has(mat.name)); im.receiveShadow = true; im.name = "kit_" + piece;
      group.add(im); calls++;
    }
    return calls;
  })).then((n) => n.reduce((a, b) => a + b, 0));
  return { group, ready };
}
