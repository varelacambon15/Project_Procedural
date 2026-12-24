// Coloso: la súper del mech (24/12, idea del usuario: pelear como en Titanfall, pero la armadura te envuelve como la de
// Iron Man en vez de caer del cielo). Las placas llegan volando y se van cerrando sobre los brazos, del codo a la punta;
// luego el casco se cierra delante de los ojos, se queda a oscuras un instante y arranca la pantalla. Dentro: cañón
// rotatorio (disparo), salva de cohetes (apuntar) y pisotón (golpe). Los brazos van en la cámara del arma, sin luces.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Dummy } from "./dummies";
import type { Kit } from "./superplus";
import { SUPERS } from "./supers";
import { segmentBlocked } from "./projblock";
import { fxSounds } from "./audio";
import { t as tr } from "../i18n";

export const COLOSO_COLOR = 0xffa63a;
/** Lo que se crece dentro (m sobre los ojos). */ export const COLOSO_ALTO = 0.8;
/** Momentos de la invocación (s): empiezan las placas, acaban, se cierra el casco, y se abre la vista. */
export const FASES = { placas: 0.35, puestas: 1.75, cierre: 1.95, abre: 2.2, lista: 2.6 };
const sua = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

// ---------- brazos ----------
type Lado = "canon" | "puno";
interface Brazo { m: THREE.Mesh; u: { uMonta: { value: number }; uFuera: { value: number }; uGiro: { value: number } } }
/** Cada brazo: giro del GLB para que mire a −Z, largo final (m) y, en el cañón, dónde empiezan los tubos (fracción desde la punta) y su eje. */
const MODELO: Record<Lado, { giro: [number, number, number]; largo: number; tubos?: { desde: number; y: number; x: number } }> = {
  canon: { giro: [0, 0, 0], largo: 1.32, tubos: { desde: 0.365, y: 0, x: 0.019 } }, puno: { giro: [0, 0, 0], largo: 1.15 },
};
const listos = new Map<Lado, { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }>(); let pedidos: Promise<unknown> | null = null;
/** Une los triángulos que comparten vértices: cada grupo es una pieza suelta del modelo. */
function sueltas(p: THREE.BufferAttribute): Int32Array {
  const n = p.count, u = new Int32Array(n), v = new Map<string, number>(), raiz = (x: number) => { while (u[x] !== x) x = u[x] = u[u[x]]; return x; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`, q = v.get(k); if (q === undefined) { v.set(k, i); u[i] = i; } else u[i] = q; }
  for (let i = 0; i < n; i += 3) { const a = raiz(i); u[raiz(i + 1)] = a; u[raiz(i + 2)] = a; }
  const o = new Int32Array(n / 3); for (let i = 0; i < n; i += 3) o[i / 3] = raiz(i); return o;
}
/**
 * Reparte el brazo en placas para que se monten una a una: las piezas sueltas grandes del modelo vuelan enteras, cada
 * tornillo o tubo pequeño va con la más cercana y lo que sea una sola malla enorme se corta por tramos y por caras.
 */
export function enPlacas(g: THREE.BufferGeometry, tramos = 7): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g.clone(), p = q.attributes.position as THREE.BufferAttribute, n = p.count, nt = n / 3; q.computeBoundingBox(); const b = q.boundingBox!, L = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
  const cen = new Float32Array(n), de = sueltas(p), cuantos = new Map<number, number>(); for (let i = 0; i < nt; i++) { for (let k = 0; k < 9; k++) cen[i * 3 + (k % 3)] += p.array[i * 9 + k] / 3; cuantos.set(de[i], (cuantos.get(de[i]) ?? 0) + 1); }
  const id = new Int32Array(nt); for (let i = 0; i < nt; i++) { id[i] = de[i]; if (cuantos.get(de[i])! > nt * 0.45) { const a = Math.floor(((Math.atan2(cen[i * 3 + 1] - cy, cen[i * 3] - cx) / (Math.PI * 2) + 1.125) % 1) * 4), s = Math.min(tramos - 1, Math.floor(((b.max.z - cen[i * 3 + 2]) / L) * tramos)); id[i] = -1 - s * 4 - a; } }
  const suma = new Map<number, { c: THREE.Vector3; n: number }>(), mete = () => { suma.clear(); for (let i = 0; i < nt; i++) { const m = suma.get(id[i]) ?? { c: new THREE.Vector3(), n: 0 }; m.c.x += cen[i * 3]; m.c.y += cen[i * 3 + 1]; m.c.z += cen[i * 3 + 2]; m.n++; suma.set(id[i], m); } for (const m of suma.values()) m.c.divideScalar(m.n); };
  mete(); const gordas = [...suma].filter(([, m]) => m.n >= nt * 0.012), va = new Map<number, number>(); for (const [k, m] of suma) if (m.n < nt * 0.012 && gordas.length) va.set(k, gordas.reduce((a, x) => (x[1].c.distanceToSquared(m.c) < a[1].c.distanceToSquared(m.c) ? x : a))[0]);
  for (let i = 0; i < nt; i++) id[i] = va.get(id[i]) ?? id[i]; mete();
  const orden = [...suma].sort((x, y) => y[1].c.z - x[1].c.z).map(([k]) => k), turno = new Map(orden.map((k, i) => [k, orden.length > 1 ? i / (orden.length - 1) : 0])), pieza = new Float32Array(n * 4); // centro de la placa y orden de llegada (0 = la primera, junto al codo)
  for (let i = 0; i < n; i++) { const k = id[Math.floor(i / 3)], m = suma.get(k)!; pieza[i * 4] = m.c.x; pieza[i * 4 + 1] = m.c.y; pieza[i * 4 + 2] = m.c.z; pieza[i * 4 + 3] = turno.get(k)!; }
  q.setAttribute("pieza", new THREE.BufferAttribute(pieza, 4)); return q;
}
/** Material del brazo: el suyo, más el vuelo de las placas, el giro de los tubos y el brillo de lo recién encajado. */
function vestido(base: THREE.MeshStandardMaterial, u: Brazo["u"], tubos: { z: number; x: number; y: number } | null) {
  const m = base.clone(); m.color.multiplyScalar(tubos ? 0.46 : 0.85); m.roughness *= tubos ? 1.7 : 1.35; m.metalness *= 0.8; m.side = THREE.DoubleSide; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTubo: { value: tubos ? new THREE.Vector3(tubos.x, tubos.y, tubos.z) : new THREE.Vector3(0, 0, -99) }, uCol: { value: new THREE.Color(COLOSO_COLOR) } });
    const giro = `vec3 cGira(vec3 p, vec3 e, float a){ float c = cos(a), s = sin(a); return p * c + cross(e, p) * s + e * dot(e, p) * (1.0 - c); }`;
    s.vertexShader = `attribute vec4 pieza; uniform float uMonta; uniform float uFuera; uniform float uGiro; uniform vec3 uTubo; varying float vCal; varying float vVe;\n${giro}\nfloat cK; vec3 cEje; float cAng;\n` + s.vertexShader
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        cK = clamp((uMonta * 1.46 - pieza.w) / 0.28, 0.0, 1.0); { float h = fract(sin(dot(pieza.xyz, vec3(12.98, 78.23, 37.7))) * 43758.5); cEje = normalize(vec3(h - 0.5, fract(h * 7.3) - 0.5, fract(h * 13.7) - 0.5) + 1e-3); float r = 1.0 - cK; cAng = (r * r * 2.6 + uFuera * uFuera * 5.0) * (h > 0.5 ? 1.0 : -1.0); }
        if (position.z < uTubo.z) objectNormal = cGira(objectNormal, vec3(0.0, 0.0, 1.0), uGiro); objectNormal = cGira(objectNormal, cEje, cAng);`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        if (position.z < uTubo.z) transformed = cGira(transformed - vec3(uTubo.xy, 0.0), vec3(0.0, 0.0, 1.0), uGiro) + vec3(uTubo.xy, 0.0);
        { float r = 1.0 - cK; vec3 f = normalize(vec3(pieza.xy * 3.0, 0.35) + 1e-3); transformed = cGira((transformed - pieza.xyz) * (1.0 - r * 0.45), cEje, cAng) + pieza.xyz + f * (r * r * 2.4 + uFuera * 2.6) + vec3(0.0, uFuera * uFuera * -1.6, 0.0); }
        vCal = cK >= 1.0 ? 1.0 - clamp((uMonta * 1.46 - pieza.w - 0.28) / 0.16, 0.0, 1.0) : 0.35 * cK * cK; vVe = step(0.001, cK) * step(uFuera, 0.97);`);
    s.fragmentShader = `uniform vec3 uCol; varying float vCal; varying float vVe;\n` + s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n if (vVe < 0.5) discard; totalEmissiveRadiance += uCol * vCal * vCal * 0.62;`);
  };
  m.customProgramCacheKey = () => "coloso"; return m;
}
/** Pide los modelos de los brazos (una vez, en segundo plano). */
export function preparaColoso(): Promise<unknown> {
  if (typeof document === "undefined") return Promise.resolve();
  return pedidos ??= Promise.all((["canon", "puno"] as Lado[]).map((k) => new GLTFLoader().loadAsync(`./supers3d/coloso_${k}.glb`).then((g) => {
    g.scene.updateMatrixWorld(true); const M: THREE.Mesh[] = []; g.scene.traverse((x) => { if ((x as THREE.Mesh).isMesh) M.push(x as THREE.Mesh); }); if (!M.length) return;
    const G = M.map((m) => { const c = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld); for (const a of Object.keys(c.attributes)) if (!["position", "normal", "uv"].includes(a)) c.deleteAttribute(a); return c; }), geo = G.length > 1 ? mergeGeometries(G) : G[0], src = M[0];
    listos.set(k, { geo: enPlacas(encaja(geo, k)), mat: src.material as THREE.MeshStandardMaterial });
  }).catch(() => { /* se queda la forma sencilla */ })));
}
/** Lo deja mirando a −Z, centrado en su eje y a su largo. */
function encaja(g: THREE.BufferGeometry, k: Lado) {
  const { giro, largo } = MODELO[k]; g.rotateX(THREE.MathUtils.degToRad(giro[0])).rotateY(THREE.MathUtils.degToRad(giro[1])).rotateZ(THREE.MathUtils.degToRad(giro[2])); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), s = largo / (b.max.z - b.min.z);
  return g.translate(-c.x, -c.y, -c.z).scale(s, s, s);
}
function brazo(k: Lado): Brazo {
  const l = listos.get(k), geo = l?.geo ?? enPlacas(encaja(new THREE.BoxGeometry(0.4, 0.4, 1.5, 3, 3, 14), k)), base = l?.mat ?? new THREE.MeshStandardMaterial({ color: 0x34373a, metalness: 0.7, roughness: 0.45 }), u = { uMonta: { value: 0 }, uFuera: { value: 0 }, uGiro: { value: 0 } };
  const T = MODELO[k].tubos, L = MODELO[k].largo, m = new THREE.Mesh(geo, vestido(base, u, T ? { z: -L / 2 + L * T.desde, x: T.x, y: T.y } : null)); m.frustumCulled = false; m.raycast = () => undefined; return { m, u };
}

/** Los dos brazos tal como se ven, para compilar sus sombreadores en la pantalla de carga (vacío si aún no han llegado). */
export const colosoMuestra = (): THREE.Object3D[] => { void preparaColoso(); return listos.size ? [brazo("canon").m] : []; };

// ---------- casco ----------
/** Marco del visor en dos mitades (arriba y abajo), en unidades de media pantalla. */
function marco(arriba: boolean) {
  const s = new THREE.Shape(), P: [number, number][] = arriba ? [[-1.5, 0.12], [-0.95, 0.12], [-0.9, 0.5], [-0.8, 0.79], [-0.42, 0.86], [-0.3, 0.93], [0.3, 0.93], [0.42, 0.86], [0.8, 0.79], [0.9, 0.5], [0.95, 0.12], [1.5, 0.12], [1.5, 2.2], [-1.5, 2.2]]
    : [[-1.5, 0.1], [-0.95, 0.1], [-0.93, -0.4], [-0.84, -0.8], [-0.5, -0.93], [0.5, -0.93], [0.84, -0.8], [0.93, -0.4], [0.95, 0.1], [1.5, 0.1], [1.5, -2.2], [-1.5, -2.2]];
  P.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); const G = [new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelSegments: 2 })];
  return G[0];
}
let geoMarco: [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;

interface Cohete { p: THREE.Vector3; v: THREE.Vector3; d: Dummy | null; t: number; espera: number }

export class Coloso {
  private g = new THREE.Group(); private canon: Brazo; private puno: Brazo; private casco = new THREE.Group(); private mitad: THREE.Mesh[]; private tapa: THREE.Mesh[]; private hud: HTMLElement | null = null;
  private t = 0; private dentro = 0; private sale = -1; private giro = 0; private vel = 0; private tiro = 0; private patada = 0; private salva = 0; private pisoton = 0; private golpe = 0; private bob = 0; private paso = 0; private placas = 0; private cerrado = false;
  private cohetes: Cohete[] = []; private apuntaba = false; private alto = 0; private mats: THREE.Material[] = []; private mina = new THREE.Vector3();
  fin = false;
  constructor(private k: Kit, private cam: THREE.PerspectiveCamera) {
    this.canon = brazo("canon"); this.puno = brazo("puno"); this.g.add(this.canon.m, this.puno.m); const [a, b] = geoMarco ??= [marco(true), marco(false)];
    const acero = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.55, roughness: 0.55 }), negro = new THREE.MeshBasicMaterial({ color: 0x010101, fog: false }); this.mats = [acero, negro, this.canon.m.material as THREE.Material, this.puno.m.material as THREE.Material];
    this.mitad = [new THREE.Mesh(a, acero), new THREE.Mesh(b, acero)]; const tapa = new THREE.PlaneGeometry(3.2, 1.2); this.tapa = [new THREE.Mesh(tapa, negro), new THREE.Mesh(tapa, negro)]; this.casco.add(...this.mitad, ...this.tapa); this.casco.visible = false; this.g.add(this.casco);
    this.g.traverse((o) => { o.frustumCulled = false; o.raycast = () => undefined; }); cam.add(this.g);
  }
  /** ¿Ya se manda? (armadura cerrada y vista encendida). */ get listo() { return this.dentro > 0 && this.sale < 0; }
  /** Punto del mundo que se ve donde un punto de la vista del arma. */
  private mundo(x: number, y: number, z: number) { return this.k.hooks.hand?.(new THREE.Vector3(x, y, z)) ?? this.cam.localToWorld(new THREE.Vector3(x, y, z)); }

  /** Invocación: `t` segundos desde que alzas los brazos. */
  monta(t: number, dt: number) {
    const F = FASES, k = Math.min(1, Math.max(0, (t - F.placas) / (F.puestas - F.placas))); this.t += dt; this.canon.u.uMonta.value = this.puno.u.uMonta.value = k;
    // Una sacudida, chispa y golpe de metal por cada tanda de placas que encaja
    const n = Math.floor(k * 14); if (n > this.placas) { this.placas = n; const d = n % 2 ? 1 : -1, p = this.mundo(0.34 * d, -0.24, -0.5 - 0.35 * k), fx = this.k.fx(); fx.lineas(p, COLOSO_COLOR, 0.22, 5); if (n % 3 === 0) fx.impacto(p, COLOSO_COLOR, 0.2, 0.08); fxSounds()?.suena("placa", p, 0.7 + 0.6 * (1 - k), 0.55 + 0.45 * k); this.k.hooks.shake(0.05 + 0.05 * k); this.k.punch(-0.35, d * 0.35); }
    if (t > F.puestas && !this.cerrado) { this.cerrado = true; const p = this.mundo(0, 0, -0.5); fxSounds()?.suena("placa", p, 2.4, 1.2); this.k.hooks.shake(0.3); this.k.punch(-3, 0); }
    this.alto = COLOSO_ALTO * sua((t - 0.9) / 1.1); this.k.hooks.crece?.(this.alto); this.vista(t, 0); fxSounds()?.sigue("servo", this.cam.getWorldPosition(this.mina), 0.9, 0.7 + 0.5 * k);
  }
  /** Coloca brazos y casco. `t` = reloj de la invocación; `sale` 0–1 = se abre y las placas salen despedidas. */
  private vista(t: number, sale: number) {
    const F = FASES, e = sua((t - 0.5) / 1.5), ox = Math.sin(this.bob) * 0.012, oy = -Math.abs(Math.cos(this.bob)) * 0.016, vib = this.vel * 0.0022, r = Math.random;
    const C = this.canon.m, P = this.puno.m; C.position.set(0.32 + 0.1 * e + ox + (r() - 0.5) * vib, -0.32 - 0.07 * e + oy + (r() - 0.5) * vib + this.patada * 0.012, -0.8 - 0.1 * e + this.patada * 0.05); C.rotation.set(0.17 + this.patada * 0.03, 0.13, 0);
    const g = this.golpe > 0 ? Math.sin(Math.min(1, this.golpe / 0.5) * Math.PI) : 0; P.position.set(-0.31 - 0.12 * e + ox + g * 0.16, -0.31 - 0.07 * e + oy - g * 0.02, -0.76 - 0.08 * e - g * 0.32); P.rotation.set(0.24 - g * 0.2, -0.16 + g * 0.05, 0);
    this.canon.u.uFuera.value = this.puno.u.uFuera.value = sale; this.canon.u.uGiro.value = this.giro;
    // Casco: a la distancia en que media pantalla mide lo mismo con cualquier formato
    const z = 0.3, h = Math.tan(THREE.MathUtils.degToRad(this.camVm / 2)) * z, w = h * this.cam.aspect, c = sua((t - F.puestas) / (F.cierre - F.puestas)), ab = sua((t - F.abre) / (F.lista - F.abre)); this.casco.visible = c > 0.001 && sale < 0.98; this.casco.position.set(0, 0, -z + this.zVm); this.casco.scale.set(w, h, h);
    this.mitad[0].position.set(0, (1 - c) * 1.9 + sale * 2.2, 0); this.mitad[1].position.set(0, (c - 1) * 1.7 - sale * 2, 0); this.mitad[0].rotation.x = (1 - c) * 0.9 + sale; this.mitad[1].rotation.x = (c - 1) * 0.7 - sale;
    const cubre = c * (1 - ab); this.tapa[0].position.set(0, 1.62 - 1.02 * cubre, -0.05); this.tapa[1].position.set(0, -1.62 + 1.02 * cubre, -0.05); this.tapa[0].visible = this.tapa[1].visible = cubre > 0.002 && sale === 0;
  }
  /** Campo y retraso de la cámara del arma (el marco se mide con ella). */ private get camVm() { const v = this.cam.children.find((c) => (c as THREE.PerspectiveCamera).isPerspectiveCamera) as THREE.PerspectiveCamera | undefined; return v?.fov ?? this.cam.fov; }
  private get zVm() { return this.cam.children.find((c) => (c as THREE.PerspectiveCamera).isPerspectiveCamera)?.position.z ?? 0; }

  /** La armadura ya está: onda al asentarse y pantalla encendida. */
  arranca(o: THREE.Vector3) {
    const p = this.k.pie(o), F = this.k.fx(); F.onda(p, COLOSO_COLOR, 7, "polvo"); F.escombro(p, 2.2, 16, p.y); F.anillo(p.clone().setY(p.y + 0.05), COLOSO_COLOR, 5, 0.5); this.k.blast(p, 300 * this.k.power(), 6, null, 1.4); this.k.hooks.shake(0.5); fxSounds()?.suena("pisada", p, 1.6, 1.2); this.dentro = 1e-3; this.enciende();
  }
  private enciende() {
    if (typeof document === "undefined" || this.hud) return; const h = document.createElement("div"); h.id = "colosohud";
    h.innerHTML = `<svg viewBox="-100 -100 200 200" aria-hidden="true"><g class="aro"><path d="M-34 0A34 34 0 0 1 -24 -24M24 -24A34 34 0 0 1 34 0M34 0A34 34 0 0 1 24 24M-24 24A34 34 0 0 1 -34 0"/></g><path class="mira" d="M-14 0H-5M5 0H14M0 -14V-5M0 5V14"/><circle r="1.4"/><path class="horiz" d="M-92 0H-52M52 0H92M-92 0v8M92 0v8"/></svg>
      <div class="izq"><b>${tr("sp.mech")}</b><i class="blind"><s></s></i><small>${tr("mech.on")}</small></div><div class="der"><span class="coh">${"<i></i>".repeat(SUPERS.mech.count ?? 6)}</span><small>${tr("mech.rockets")}</small><span class="pis"><s></s></span><small>${tr("mech.stomp")}</small></div>`;
    document.body.append(h); document.body.classList.add("coloso"); this.hud = h;
  }
  /** Un fotograma dentro. */
  manda(dt: number, o: THREE.Vector3, m: { fire: boolean; aim: boolean; kick: boolean; vel: number; suelo: boolean }, queda: number) {
    this.t += dt; this.dentro += dt; const tl = SUPERS.mech, F = this.k.fx(), H = this.k.hooks, P = this.k.power(), eye = H.view?.() ?? { o: o.clone().setY(o.y + 2.4), dir: new THREE.Vector3(0, 0, -1) };
    this.alto += (this.techo(o) - this.alto) * Math.min(1, dt * 8); H.crece?.(this.alto);
    // Cañón: coge vueltas en 0,3 s y dispara mientras gira
    this.vel += ((m.fire ? 1 : 0) - this.vel) * Math.min(1, dt * (m.fire ? 7 : 2.5)); this.giro = (this.giro + dt * 30 * this.vel) % (Math.PI * 2); this.patada = Math.max(0, this.patada - dt * 12); if (this.vel > 0.05) fxSounds()?.sigue("servo", eye.o, 1.6 * this.vel, 0.8 + 1.5 * this.vel);
    this.tiro -= dt; if (m.fire && this.vel > 0.6 && this.tiro <= 0) { this.tiro = Math.max(this.tiro + 1 / (tl.rate ?? 14), 0); this.bala(eye, (tl.damage ?? 62) * P); }
    // Cohetes: una salva por pulsación, cada uno a un enemigo distinto de los que ves
    this.salva = Math.max(0, this.salva - dt); if (m.aim && !this.apuntaba && this.salva <= 0) this.lanza(eye, tl.count ?? 6); this.apuntaba = m.aim; this.vuelan(dt, (tl.rocket ?? 260) * P);
    // Pisotón
    this.pisoton = Math.max(0, this.pisoton - dt); if (this.golpe > 0 && (this.golpe += dt) > 0.5) this.golpe = 0;
    if (m.kick && this.pisoton <= 0 && m.suelo) { this.pisoton = tl.pause ?? 3; this.golpe = 1e-3; const p = this.k.pie(o).addScaledVector(eye.dir.clone().setY(0).normalize(), 1.6), r = tl.radius ?? 7; F.explosion(p.clone().setY(p.y + 0.3), COLOSO_COLOR, 2, { fuerza: 1.1 }); F.onda(p, COLOSO_COLOR, r, "polvo"); F.escombro(p, 2.4, 20, p.y); H.rompe?.(p.clone().setY(p.y + 0.6), 3.5); this.k.blast(p, (tl.stomp ?? 420) * P, r, null, 1.8); H.shake(0.6); this.k.punch(6, -2); H.sound("boom"); fxSounds()?.suena("pisada", p, 2, 1.3); }
    // Pasos: pesan, suenan y mueven la vista
    if (m.suelo && m.vel > 0.6) { this.bob += dt * Math.min(1.5, m.vel / 4.6) * 6.6; const n = Math.floor(this.bob / Math.PI); if (n !== this.paso) { this.paso = n; const p = this.k.pie(o); fxSounds()?.suena("pisada", p, 1, 0.75); H.shake(0.07); this.k.punch(0, n % 2 ? 0.5 : -0.5); F.humo(p, 0.5, 2, 0x8d877d, 0.7); } }
    this.vista(9, 0); this.pantalla(queda);
  }
  private techo(o: THREE.Vector3) { const a = o.clone().setY(o.y + 1.65), h = segmentBlocked(a, a.clone().setY(a.y + COLOSO_ALTO + 0.35)); return h ? Math.max(0, h.y - a.y - 0.35) : COLOSO_ALTO; }
  private pantalla(queda: number) {
    const h = this.hud; if (!h) return; const q = (s: string) => h.querySelector<HTMLElement>(s)!; q(".blind s").style.width = `${Math.round(queda * 100)}%`; const n = SUPERS.mech.count ?? 6, l = this.salva <= 0 ? n : Math.floor((1 - this.salva / (SUPERS.mech.interval ?? 5)) * n); h.querySelectorAll<HTMLElement>(".coh i").forEach((x, i) => x.classList.toggle("ok", i < l));
    q(".pis s").style.width = `${Math.round((1 - this.pisoton / (SUPERS.mech.pause ?? 3)) * 100)}%`; h.classList.toggle("fuego", this.vel > 0.6); h.classList.toggle("poco", queda < 0.22);
  }
  /** Boca del cañón en el mundo. */ private boca() { return this.mundo(0.36, -0.25, -1.5); }
  private bala(eye: { o: THREE.Vector3; dir: THREE.Vector3 }, dmg: number) {
    const F = this.k.fx(), H = this.k.hooks, a = this.boca(), d = eye.dir.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.022)).normalize(), max = SUPERS.mech.range ?? 70; this.patada = 1;
    let lim = max; const muro = segmentBlocked(eye.o, eye.o.clone().addScaledVector(d, max)); if (muro) lim = muro.distanceTo(eye.o); const da = enLinea(eye.o, d, lim, this.k.alive()), fin = da ? da.at : eye.o.clone().addScaledVector(d, lim);
    F.haz(a, fin, 0xffc060, 0.045, 0.1, 1.2); F.impacto(a, 0xffb040, 0.46, 0.075); if (Math.random() < 0.4) F.lineas(a, 0xffc060, 0.35, 3); fxSounds()?.suena("canon", a, 1, 0.8); H.shake(0.035);
    if (da) { H.onHit(da.d, fin, dmg, null); F.impacto(fin, 0xffb040, 0.4, 0.08); F.lineas(fin, 0xffc060, 0.4, 3); } else if (muro) { F.impacto(muro, 0xffb040, 0.35, 0.08); F.lineas(muro, 0xffc060, 0.5, 4, 0.4); if (Math.random() < 0.35) F.humo(muro, 0.25, 1, 0x8d877d, 0.6); H.pica?.(muro); }
  }
  private lanza(eye: { o: THREE.Vector3; dir: THREE.Vector3 }, n: number) {
    this.salva = SUPERS.mech.interval ?? 5; const L = this.k.alive().filter((d) => { const q = d.center.sub(eye.o); return q.length() < 60 && eye.dir.angleTo(q) < 0.75 && !segmentBlocked(eye.o, d.center); }).sort((a, b) => eye.dir.angleTo(a.center.sub(eye.o)) - eye.dir.angleTo(b.center.sub(eye.o)));
    for (let i = 0; i < n; i++) this.cohetes.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), d: L.length ? L[i % L.length] : null, t: 0, espera: i * 0.09 }); this.k.punch(3, 1.5);
  }
  private vuelan(dt: number, dmg: number) {
    const F = this.k.fx(), H = this.k.hooks;
    for (const c of [...this.cohetes]) {
      if (c.espera > 0) { if ((c.espera -= dt) <= 0) { const eye = H.view?.(); if (!eye) continue; c.p.copy(this.mundo(-0.4 + (Math.random() - 0.5) * 0.08, -0.12, -0.75)); c.v.copy(eye.dir).add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.18 + Math.random() * 0.2, (Math.random() - 0.5) * 0.35)).normalize().multiplyScalar(20); F.impacto(c.p, COLOSO_COLOR, 0.5, 0.08); F.humo(c.p, 0.3, 2, 0x9a9a9a, 0.6); fxSounds()?.suena("haz", c.p, 0.5, 0.35); H.shake(0.08); } continue; }
      c.t += dt; const v = 20 + Math.min(18, c.t * 26); if (c.d && !c.d.alive) c.d = this.k.alive().filter((d) => d.center.distanceTo(c.p) < 14)[0] ?? null;
      if (c.d && c.t > 0.12) { const q = c.d.center.sub(c.p).normalize(), k = Math.min(1, dt * (4 + c.t * 14)); c.v.normalize().lerp(q, k).normalize(); } c.v.normalize().multiplyScalar(v);
      const b = c.p.clone().addScaledVector(c.v, dt), muro = segmentBlocked(c.p, b), cerca = this.k.alive().some((d) => d.center.distanceTo(b) < 0.9 * (d.kind.scale ?? 1)); F.haz(c.p, b, COLOSO_COLOR, 0.07, 0.16, 1.2); if (Math.random() < dt * 45) F.humo(c.p, 0.16, 1, 0xa8a49c, 0.55);
      if (muro || cerca || c.t > 3) { const at = muro ?? b; F.explosion(at, 0xff8a30, 1.5); this.k.blast(at, dmg, 3.2, null, 0.9); H.rompe?.(at, 2.6); H.shake(0.12); this.cohetes.splice(this.cohetes.indexOf(c), 1); } else c.p.copy(b);
    }
  }
  /** Se acaba: el casco se abre y las placas salen despedidas. */
  suelta(o: THREE.Vector3) {
    if (this.sale >= 0) return; this.sale = 0; this.hud?.remove(); this.hud = null; if (typeof document !== "undefined") document.body.classList.remove("coloso"); const p = this.k.pie(o), F = this.k.fx(); F.onda(p, COLOSO_COLOR, 8, "energia"); F.pulso(p.clone().setY(p.y + 1.2), COLOSO_COLOR, 3, 0.4);
    this.k.blast(p, (SUPERS.mech.exit ?? 500) * this.k.power(), 8, null, 1.8); this.k.hooks.shake(0.45); this.k.punch(10, 2); this.k.hooks.sound("boom"); fxSounds()?.suena("placa", p, 2.2, 1.2);
  }
  /** Despedida (0,7 s), ya con las manos libres. */
  cierra(dt: number) { if (this.sale < 0 || this.fin) return; this.sale += dt / 0.7; const k = Math.min(1, this.sale); this.k.hooks.crece?.(this.alto * (1 - sua(k * 1.3))); this.vista(9, k); this.vuelan(dt, (SUPERS.mech.rocket ?? 260) * this.k.power()); if (k >= 1 && !this.cohetes.length) this.quita(); }
  quita() { if (this.fin) return; this.fin = true; this.g.removeFromParent(); this.hud?.remove(); this.hud = null; if (typeof document !== "undefined") document.body.classList.remove("coloso"); this.k.hooks.crece?.(0); this.cohetes = []; for (const m of this.mats) m.dispose(); this.tapa[0].geometry.dispose(); }
}
/** Primer enemigo que cruza la línea de tiro (cuerpo como cápsula), y dónde. */
export function enLinea(o: THREE.Vector3, d: THREE.Vector3, max: number, list: Dummy[]): { d: Dummy; at: THREE.Vector3 } | null {
  let best: { d: Dummy; at: THREE.Vector3 } | null = null, bt = max; const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const x of list) { const e = x.kind.scale ?? 1, c = x.center, t = p.copy(c).sub(o).dot(d); if (t < 0.3 || t > bt) continue; q.copy(o).addScaledVector(d, t); if (Math.hypot(q.x - c.x, q.z - c.z) > 0.42 * e || Math.abs(q.y - c.y) > 0.95 * e) continue; bt = t; best = { d: x, at: q.clone().addScaledVector(d, -0.25 * e) }; }
  return best;
}
