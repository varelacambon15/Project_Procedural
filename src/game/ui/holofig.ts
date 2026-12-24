// Figura holográfica en 3D de la pestaña Armadura (24/12): el soldado del juego y, encima, los MISMOS modelos de armadura
// que se llevan puestos, dibujados como un holograma (relieve por facetas, contorno encendido, líneas de despiece y barrido).
// El cuerpo va en cian tenue; cada pieza puesta, en el color de su rareza. Gira despacio y se puede arrastrar para girarla.
// Usa el renderizador de los iconos (ni un contexto WebGL más) y se copia a un lienzo 2D. Si no se puede, queda el dibujo SVG.
import * as THREE from "three";
import { ARMOR_RARITY, type ArmorSlot } from "../armor";
import { armorHoloObject } from "../armormodel";
import { humanoidModelNow } from "../enemymodels";
import { studioRenderer } from "../iconstudio";
import { armorHoloSVG, type WornArmor } from "./holo";

/** Tamaño del dibujo (px): el doble del hueco en pantalla. */
export const HOLO_W = 480, HOLO_H = 720;
const CIAN = "#5fe0ff", ALTO = 1.8;
const uBarrido = { value: 0 };

const VERT = `varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec4 mv = viewMatrix * w; vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = w.y; gl_Position = projectionMatrix * mv; }`;
/** Relleno: luz suave de arriba, contorno encendido, renglones finos y la franja del barrido. Sale con alfa premultiplicado. */
const FRAG = `uniform vec3 c; uniform float fuerza; uniform float uB; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec3 n = normalize(vN); float f = pow(1.0 - clamp(abs(dot(n, normalize(vV))), 0.0, 1.0), 2.2);
  float l = clamp(dot(n, normalize(vec3(-0.45, 0.8, 0.55))), 0.0, 1.0);
  float r = 0.82 + 0.18 * step(0.5, fract(gl_FragCoord.y / 4.0));
  float b = smoothstep(0.05, 0.0, abs(vY - uB)) * 0.45;
  float k = (0.10 + 0.42 * l * l + 0.85 * f) * r * fuerza + b * fuerza;
  vec3 col = mix(c, vec3(0.85, 0.98, 1.0), clamp(f * 0.35 + b * 0.5, 0.0, 0.6)) * k;
  gl_FragColor = vec4(col, clamp(0.30 * fuerza + k * 0.75, 0.0, 0.96)); }`;
const FRAG_LINEA = `uniform vec3 c; uniform float fuerza; void main(){ gl_FragColor = vec4(c * fuerza, 0.0); }`;
const suma = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;

const mats = new Map<string, { relleno: THREE.ShaderMaterial; linea: THREE.ShaderMaterial }>();
function matDe(color: string, fuerza: number) {
  const k = `${color}:${fuerza}`; let m = mats.get(k); if (m) return m;
  const c = { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, u = { c, fuerza: { value: fuerza }, uB: uBarrido };
  m = {
    relleno: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    linea: new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG_LINEA, uniforms: { c, fuerza: { value: fuerza * 0.42 } }, ...suma }),
  };
  mats.set(k, m); return m;
}
const aristas = new WeakMap<THREE.BufferGeometry, THREE.EdgesGeometry>();
/** Pasa un modelo entero a holograma: relleno + líneas de despiece (aristas de más de 32°). */
function aHolo(root: THREE.Object3D, color: string, fuerza: number, luces = /visor|testigo/) {
  const M = matDe(color, fuerza), V = matDe("#d8fbff", 1.15), L: [THREE.Mesh, boolean][] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.userData.mat = (m.material as THREE.Material).name ?? ""; L.push([m, luces.test(m.userData.mat)]); } });
  for (const [m, luz] of L) {
    const x = luz ? V : M; m.material = x.relleno; m.castShadow = m.receiveShadow = false; m.frustumCulled = false;
    let e = aristas.get(m.geometry); if (!e) aristas.set(m.geometry, e = new THREE.EdgesGeometry(m.geometry, 32));
    const l = new THREE.LineSegments(e, x.linea); l.frustumCulled = false; m.add(l);
  }
}
/** Caja de lo que se ve bajo unos nodos, en metros de la figura. */
function caja(nodos: (THREE.Object3D | undefined)[]) { const b = new THREE.Box3(); for (const n of nodos) if (n) b.expandByObject(n, true); return b; }

/** Centro y radio de la muñeca: el corte de las mallas del antebrazo a esa altura. */
function muneca(nodo: THREE.Object3D, y: number) {
  const b = new THREE.Box3(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], q = new THREE.Vector3();
  nodo.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
      for (let k = 0; k < 3; k++) { const a = v[k], c = v[(k + 1) % 3]; if ((a.y - y) * (c.y - y) < 0) b.expandByPoint(q.lerpVectors(a, c, (y - a.y) / (c.y - a.y))); }
    }
  });
  if (b.isEmpty()) b.setFromObject(nodo);
  const r = Math.min(0.036, Math.max(0.028, b.getSize(q).z / 2)); return { x: b.max.x - r - 0.02, z: (b.min.z + b.max.z) / 2, r }; // (medido desde fuera: por dentro el corte coge también la funda del brazo)
}

/** Aro del proyector: dos círculos y marcas, en el suelo. */
function peana(): THREE.LineSegments {
  const P: number[] = [], aro = (r: number, n: number, hueco = 0) => { for (let i = 0; i < n; i++) { if (hueco && i % hueco === 0) continue; for (const j of [i, i + 1]) { const a = (j / n) * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } };
  aro(0.42, 72); aro(0.5, 72, 6); aro(0.3, 48, 4);
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, r = i % 9 ? 0.46 : 0.4; P.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  return new THREE.LineSegments(g, matDe(CIAN, 1.3).linea);
}

const NODOS: Record<ArmorSlot, RegExp> = { head: /^mov_cabeza$/, torso: /^mov_torso$/, legs: /^(pelvis|mov_(muslo|espinilla|pie)_(der|izq))$/ };
/** Monta la figura: cuerpo del soldado y piezas puestas ajustadas a su caja. null si el cuerpo no ha cargado todavía. */
export function buildHoloFigure(worn: WornArmor, reloj: string | null): THREE.Group | null {
  const m = humanoidModelNow("soldado_base"); if (!m) return null;
  const fig = new THREE.Group(), cuerpo = new THREE.Group(); cuerpo.add(m.root); fig.add(cuerpo); fig.updateMatrixWorld(true);
  const todo = caja([m.root]), k = ALTO / (todo.max.y - todo.min.y); cuerpo.scale.setScalar(k); cuerpo.position.y = -todo.min.y * k; fig.updateMatrixWorld(true);
  const nodo = (re: RegExp) => { const r: THREE.Object3D[] = []; m.root.traverse((o) => { if (re.test(o.name)) r.push(o); }); return r; };
  // (solo las mallas propias de cada nodo: los hijos con nombre «mov_*» son otra parte del cuerpo)
  const mallas = (re: RegExp) => { const r: THREE.Mesh[] = []; for (const n of nodo(re)) { const baja = (o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) r.push(o as THREE.Mesh); for (const h of o.children) if (h.name === n.name || !/^mov_[a-z]+(_(der|izq))?$/.test(h.name)) baja(h); }; baja(n); } return r; };
  const partes = { head: mallas(NODOS.head), torso: mallas(NODOS.torso), legs: mallas(NODOS.legs) }, B = { head: caja(partes.head), torso: caja(partes.torso), legs: caja(partes.legs) };
  const mano = nodo(/^mov_antebrazo_izq$/)[0];
  aHolo(m.root, CIAN, 0.5);
  for (const s of ["legs", "torso", "head"] as const) {
    const a = worn[s]; if (!a) continue;
    const o = armorHoloObject(s, a.variant); if (!o) continue;
    const b = B[s], g = new THREE.Group(); g.add(o); fig.add(g); g.updateMatrixWorld(true);
    const p = caja([o]), ps = p.getSize(new THREE.Vector3()), bs = b.getSize(new THREE.Vector3()), bc = b.getCenter(new THREE.Vector3());
    const f = s === "legs" ? (b.max.y + 0.02) / ps.y : s === "head" ? (bs.y * 1.04) / ps.y : (bs.y * 1.02) / ps.y;
    g.scale.setScalar(f); g.updateMatrixWorld(true); const q = caja([o]), qc = q.getCenter(new THREE.Vector3());
    g.position.set(bc.x - qc.x, s === "legs" ? -q.min.y : s === "head" ? b.max.y + 0.012 - q.max.y : b.max.y + 0.01 - q.max.y, bc.z - qc.z);
    aHolo(g, ARMOR_RARITY[a.rarity].color, a.rarity === "legendaria" ? 1.12 : 1);
    if (s !== "torso") { for (const x of partes[s]) x.visible = false; continue; }
    // (bajo el chaleco solo queda el relleno del cuerpo, algo más estrecho, para que no asome entre las placas)
    for (const x of partes.torso) {
      x.geometry.computeBoundingBox(); const c = x.geometry.boundingBox!.getCenter(new THREE.Vector3()), e = new THREE.Vector3(0.7, 1, 0.8);
      x.scale.multiply(e); x.position.add(c.clone().sub(c.clone().multiply(e))); if (/visor|acento/.test(x.userData.mat ?? "")) x.visible = false;
    }
  }
  if (mano) { // el reloj, en la muñeca izquierda (encendido si lleva programa)
    const y = caja([mano]).min.y + 0.185, c = muneca(mano, y), g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, 0.056)), a = new THREE.Mesh(new THREE.CylinderGeometry(c.r + 0.007, c.r + 0.007, 0.032, 18, 1, true));
    w.position.set(c.r + 0.009, 0, 0); g.add(a, w); g.position.set(c.x, y, c.z); g.rotation.y = -0.5; fig.add(g); aHolo(g, reloj ?? CIAN, reloj ? 1.7 : 0.8);
  }
  fig.add(peana()); return fig;
}

let escena: THREE.Scene | null = null, figura: THREE.Group | null = null, clave = "", giro = 0, manual = 0;
const camara = new THREE.PerspectiveCamera(24, HOLO_W / HOLO_H, 0.1, 20);
/** Pinta un fotograma en el lienzo. false = todavía no hay cuerpo. */
export function drawHoloFigure(lienzo: HTMLCanvasElement, worn: WornArmor, reloj: string | null, t: number): boolean {
  const k = [worn.head, worn.torso, worn.legs].map((a) => (a ? `${a.variant}:${a.rarity}:${armorHoloObject(a.slot, a.variant) ? 1 : 0}` : "-")).join("|") + `|${reloj}`;
  if (k !== clave || !figura) { const f = buildHoloFigure(worn, reloj); if (!f) return false; escena ??= new THREE.Scene(); if (figura) escena.remove(figura); escena.add(figura = f); clave = k; }
  uBarrido.value = ((t / 4.2) % 1) * 2.5 - 0.3;
  figura.rotation.y = 0.35 + (manual ? giro : Math.sin(t * 0.45) * 0.6);
  camara.position.set(0, 1.25, 5.05); camara.lookAt(0, 0.89, 0);
  const r = studioRenderer(), g = lienzo.getContext("2d"); if (!g) return true;
  r.setPixelRatio(1); r.setSize(HOLO_W, HOLO_H, false); r.setClearColor(0x000000, 0); r.render(escena!, camara);
  g.clearRect(0, 0, lienzo.width, lienzo.height); g.drawImage(r.domElement, 0, 0, lienzo.width, lienzo.height);
  return true;
}

let raf = 0;
/** Anima la figura mientras su lienzo siga en pantalla (24 fotogramas por segundo). */
export function runHoloFigure(lienzo: HTMLCanvasElement | null, worn: WornArmor, reloj: string | null, activo: () => boolean) {
  cancelAnimationFrame(raf); if (!lienzo) return;
  let q = -1, x0: number | null = null; const t0 = performance.now();
  const plano = () => { const d = document.createElement("div"); d.innerHTML = armorHoloSVG(worn); lienzo.replaceWith(d.firstElementChild!); };
  lienzo.onpointerdown = (e) => { x0 = e.clientX; giro = (figura?.rotation.y ?? 0.35) - 0.35; manual = 1; lienzo.setPointerCapture(e.pointerId); };
  lienzo.onpointermove = (e) => { if (x0 == null) return; giro += (e.clientX - x0) * 0.012; x0 = e.clientX; };
  lienzo.onpointerup = lienzo.onpointercancel = () => { x0 = null; }; lienzo.ondblclick = () => { manual = 0; };
  const paso = (ms: number) => {
    if (!lienzo.isConnected || !activo()) return;
    const n = Math.floor(ms / 41.6);
    if (n !== q) { q = n; try { if (!drawHoloFigure(lienzo, worn, reloj, ms / 1000) && ms - t0 > 8000) return plano(); } catch { return plano(); } }
    raf = requestAnimationFrame(paso);
  };
  paso(performance.now());
}
