// Detonador del explosivo remoto: mando de palanca al estilo de los de las minas claymore (petición del usuario, 28/12:
// «que se parezca al de Black Ops»). Cuerpo verde oliva en el puño y palanca que se aprieta con toda la mano.
// Modelo en metros: +Y arriba (hacia el pulgar), +X la cara de la palanca, −X la palma, +Z la muñeca; origen en el puño.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const ss = THREE.MathUtils.smoothstep;
/** Momentos del gesto (0–1): salta el seguro y la mano aprieta la palanca (ahí estallan). */ export const DETONADOR = { abre: 0.24, pulsa: 0.5, suelta: 0.62 } as const;
/** Giro de la palanca suelta (rad). */ const ABIERTA = 0.085;

export class Detonador {
  readonly root = new THREE.Group(); private palanca = new THREE.Group(); private seguro = new THREE.Group(); private muelle: THREE.Object3D; private led: THREE.MeshBasicMaterial; private antena = new THREE.Group();
  constructor(color: number) {
    const M = (c: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color: c, metalness, roughness });
    const oliva = M(0x4a4f35, 0.08, 0.62), oscuro = M(0x363b28, 0.08, 0.7), goma = M(0x141516, 0.05, 0.85), acero = M(0x8d9499, 0.9, 0.32), marca = M(0xc9b64a, 0.05, 0.7); this.led = new THREE.MeshBasicMaterial({ color });
    const caja = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, p: THREE.Object3D = this.root, k = 0.28) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.004 ? 1 : 2, Math.min(w, h, d) * k), m); o.position.set(x, y, z); p.add(o); return o; };
    const cil = (r: number, h: number, x: number, y: number, z: number, m: THREE.Material, p: THREE.Object3D = this.root, eje: "x" | "y" | "z" = "y", r2 = r) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, 16), m); o.position.set(x, y, z); if (eje === "x") o.rotation.z = Math.PI / 2; if (eje === "z") o.rotation.x = Math.PI / 2; p.add(o); return o; };
    const hilo = (pts: number[][], r: number, m: THREE.Material, p: THREE.Object3D) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v as [number, number, number])), false, "catmullrom", 0.2), 40, r, 8), m); p.add(o); return o; };
    // Cuerpo: media carcasa contra la palma con junta, nervios en los costados y culote
    caja(0.0185, 0.122, 0.033, -0.0038, 0.008, 0, oliva, this.root, 0.3); caja(0.0192, 0.118, 0.0016, -0.0038, 0.008, 0, oscuro); caja(0.021, 0.008, 0.035, -0.0035, -0.05, 0, oscuro, this.root, 0.35);
    for (const z of [-1, 1]) { for (let i = 0; i < 9; i++) caja(0.013, 0.0024, 0.0016, -0.0038, -0.036 + i * 0.0078, z * 0.0166, oscuro); for (const y of [-0.043, 0.06]) { cil(0.0026, 0.0014, -0.004, y, z * 0.0168, acero, this.root, "z"); caja(0.0036, 0.0006, 0.0004, -0.004, y, z * 0.0176, goma, this.root, 0.1); } }
    // Cabeza: orejetas de la bisagra, pasador, testigo, conector con antena corta de goma
    for (const z of [-1, 1]) caja(0.017, 0.017, 0.0045, 0.0055, 0.0565, z * 0.0148, oliva, this.root, 0.35); cil(0.0028, 0.0375, 0.0085, 0.058, 0, acero, this.root, "z"); for (const z of [-1, 1]) cil(0.0042, 0.0012, 0.0085, 0.058, z * 0.0186, acero, this.root, "z");
    caja(0.0165, 0.012, 0.027, -0.0038, 0.0725, 0, oscuro, this.root, 0.3); for (let i = 0; i < 3; i++) caja(0.017, 0.0011, 0.0275, -0.0038, 0.0695 + i * 0.003, 0, goma, this.root, 0.2);
    cil(0.0036, 0.0022, -0.004, 0.0795, 0.007, acero); const l = new THREE.Mesh(new THREE.SphereGeometry(0.0025, 14, 10), this.led); l.position.set(-0.004, 0.0805, 0.007); this.root.add(l);
    this.antena.position.set(-0.004, 0.0785, -0.006); cil(0.0048, 0.008, 0, 0.003, 0, acero, this.antena); for (let i = 0; i < 4; i++) cil(0.0052, 0.001, 0, 0.0005 + i * 0.0018, 0, goma, this.antena); cil(0.0036, 0.03, 0, 0.021, 0, goma, this.antena, "y", 0.0027); cil(0.0031, 0.004, 0, 0.0365, 0, goma, this.antena, "y", 0.0022); this.root.add(this.antena);
    // Palanca: chapa curva con alas, estrías para los dedos y flecha de aviso; bisagra arriba
    this.palanca.position.set(0.0085, 0.058, 0); const P = this.palanca; caja(0.0042, 0.108, 0.0255, 0.0032, -0.054, 0, oliva, P, 0.45); for (const z of [-1, 1]) caja(0.0085, 0.098, 0.0024, -0.001, -0.056, z * 0.0128, oliva, P, 0.4); cil(0.0048, 0.024, 0, 0, 0, oliva, P, "z");
    for (let i = 0; i < 11; i++) caja(0.0014, 0.0022, 0.019, 0.0055, -0.021 - i * 0.0072, 0, oscuro, P, 0.3); const pico = caja(0.0042, 0.013, 0.0255, 0.0052, -0.1105, 0, oliva, P, 0.45); pico.rotation.z = 0.35; caja(0.0008, 0.0045, 0.012, 0.0055, -0.0125, 0, marca, P, 0.2); this.root.add(P);
    this.muelle = cil(0.0032, 0.012, 0.0075, -0.03, 0, acero, this.root, "x");
    // Seguro de alambre: abraza la palanca por abajo y se aparta antes de apretar
    this.seguro.position.set(-0.002, -0.046, 0); hilo([[0, 0, 0.0178], [0.008, 0.002, 0.0178], [0.0165, 0.004, 0.0168], [0.0195, 0.0045, 0.008], [0.0195, 0.0045, -0.008], [0.0165, 0.004, -0.0168], [0.008, 0.002, -0.0178], [0, 0, -0.0178]], 0.00105, acero, this.seguro); this.root.add(this.seguro);
    this.root.name = "detonador"; this.root.traverse((o) => { o.renderOrder = 12; }); this.root.visible = false;
  }
  /** Palanca, seguro, testigo y antena según el progreso del gesto. */
  pon(q: number, dur: number, color: number) {
    const D = DETONADOR, p = aprieta(q); this.palanca.rotation.z = ABIERTA * (1 - p); this.muelle.scale.y = 1 - 0.4 * p; const b = ss(q, D.abre, D.abre + 0.07), t0 = Math.max(0, q - D.abre - 0.07) * dur; this.seguro.rotation.z = -2.5 * b + (b === 1 ? 0.25 * Math.exp(-t0 * 20) * Math.sin(t0 * 80) : 0);
    const g = Math.max(0, q - D.pulsa) * dur, tras = q > D.pulsa; this.led.color.setHex(tras ? (Math.floor(g * 22) % 2 ? 0x2a1208 : 0xffffff) : b === 1 ? color : 0x2a1208);
    this.antena.rotation.x = tras ? 0.16 * Math.exp(-g * 9) * Math.sin(g * 70) : 0;
  }
}
/** Cuánto aprieta el puño (0 palanca suelta – 1 a fondo). */ export const aprieta = (q: number) => ss(q, DETONADOR.pulsa - 0.06, DETONADOR.pulsa) * (1 - ss(q, DETONADOR.suelta, DETONADOR.suelta + 0.1));
/** Dedos medidos sobre el mando (`fitGrip`): suelto y apretado, índice → meñique. */
const SUELTO = [[1.13, 1.2, 1.2], [1.15, 1.32, 1.2], [1.13, 1.08, 1.2], [0.97, 0.6, 1.2]], APRETADO = [[1.13, 1.52, 1.2], [1.17, 1.7, 1.2], [1.15, 1.56, 1.2], [1.0, 0.95, 1.2]];
/**
 * Mano (espacio de la cámara; `side` 1 derecha, −1 izquierda): sube con el mando en el puño, salta el seguro, aprieta
 * con toda la mano y baja. `up` es el eje del mando, `centro` dónde va el mando.
 */
export function poseDetonador(q: number, side: 1 | -1) {
  const D = DETONADOR, s = side, sube = ss(q, 0, 0.24), baja = ss(q, 0.74, 1), p = aprieta(q), t = Math.max(0, q - D.pulsa), golpe = q > D.pulsa ? Math.exp(-t * 16) * Math.sin(t * 60) : 0, v = sube * (1 - baja), carga = ss(q, 0.36, 0.44) * (1 - ss(q, 0.44, 0.5));
  const pos = new THREE.Vector3(s * (0.3 - 0.155 * v), -0.42 + 0.315 * v + 0.012 * Math.sin(Math.min(1, q / 0.3) * Math.PI), -0.34 - 0.03 * v); pos.y += 0.006 * carga - 0.009 * p - 0.006 * golpe; pos.z -= 0.014 * p - 0.006 * carga;
  const up = new THREE.Vector3(-s * (0.16 + 0.3 * (1 - v)), 0.95, 0.1 - 0.16 * p + 0.06 * carga - 0.5 * (1 - v)).normalize(), dedos = new THREE.Vector3(-s * 0.72, 0.05, -0.68);
  const x = up.clone().multiplyScalar(-s), z = dedos.addScaledVector(up, -dedos.dot(up)).normalize().negate(), y = new THREE.Vector3().crossVectors(z, x), orient = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  const phal = SUELTO.map((d, i) => d.map((a, j) => a + (APRETADO[i][j] - a) * p)), thumbPhal = [1.12 * s, 0.02 + 0.12 * p, 0.6 + 0.3 * p];
  return { pos, orient, up, z, w: ss(q, 0, 0.12) * (1 - ss(q, 0.88, 1)), phal, thumbPhal, centro: new THREE.Vector3(0, -0.029, -0.02).applyQuaternion(orient).add(pos) };
}
