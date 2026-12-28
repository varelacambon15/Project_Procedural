// Tren de laminación (2-5): cada pocos segundos una plancha al rojo recorre la mesa de rodillos y corta el paso a los dos bandos. Avisa
// siempre antes (luces, sirena y los rodillos que se aceleran) y nunca sale con menos calma que la dicha. `Tren` es la cuenta pura (se
// prueba sin pantalla); `TrenMontado` la enseña, alumbra la nave y atropella a quien pille.
import * as THREE from "three";
import type { Laminador } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { gateSound } from "../audio";
import { castiga } from "./castigo";
import type { Dummy } from "../dummies";
import type { Montaje } from "./obra";
import type { Compartido } from "./materiales";
import * as F from "./piezasfundicion";

/** Lo que sobresale la mesa del suelo, y grueso de la plancha. */
export const MESA = 0.16, GRUESO = 0.36; const AVISO = 1.9;
export class Tren {
  /** Segundos de calma que quedan. */ calma: number; /** Segundos de aviso que quedan (0 = no avisa). */ aviso = 0; /** Metros que ha entrado la punta (−1 = no hay plancha). */ punta = -1; pasadas = 0;
  constructor(readonly l: Laminador) { this.calma = l.cada * 0.6; }
  get mesa() { return this.l.x1 - this.l.x0; }
  get pasa() { return this.punta >= 0; }
  /** Avanza; devuelve lo que acaba de pasar. */
  tick(dt: number, tiene: (m: string) => boolean): "aviso" | "entra" | "sale" | null {
    const { l } = this;
    if (this.punta >= 0) { this.punta += l.v * dt; if (this.punta < this.mesa + l.largo) return null; this.punta = -1; this.pasadas++; this.calma = l.prisa && tiene(l.prisa.con) ? l.prisa.cada : l.cada; return "sale"; }
    if (this.aviso > 0) { if ((this.aviso -= dt) > 0) return null; this.aviso = 0; this.punta = 0; return "entra"; }
    if ((l.con && !tiene(l.con)) || (l.para && tiene(l.para))) return null; if (l.prisa && tiene(l.prisa.con)) this.calma = Math.min(this.calma, l.prisa.cada);
    if ((this.calma -= dt) > 0) return null; this.aviso = AVISO; return "aviso";
  }
  /** Tramo de la mesa que ocupa la plancha [desde, hasta] en x, o null. */
  tramo(): [number, number] | null { if (this.punta < 0) return null; const { l } = this, a = Math.max(0, this.punta - l.largo), b = Math.min(this.mesa, this.punta); return l.hacia === "e" ? [l.x0 + a, l.x0 + b] : [l.x1 - b, l.x1 - a]; }
  /** ¿Pilla a alguien de pie ahí? (por encima se salta) */
  pilla(x: number, y: number, z: number, r = 0.3): boolean { const t = this.tramo(), { l } = this; return !!t && x > t[0] - r && x < t[1] + r && z > l.z0 + 0.4 - r && z < l.z1 - 0.4 + r && y < l.y + MESA + GRUESO + 0.05 && y > l.y - 0.5; }
  /** Los enemigos no la cruzan mientras avisa o pasa. */
  cierra(x: number, y: number, z: number): boolean { const { l } = this; return (this.aviso > 0 || this.punta >= 0) && x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1 && Math.abs(y - l.y) < 0.6; }
}

export interface MundoTren { O: THREE.Vector3; m: Montaje; c: Compartido; tiene(m: string): boolean; zg(z: string): THREE.Group; gente(): Dummy[]; escena(): THREE.Scene | null; dana(k: number): void; cabe(p: THREE.Vector3, dx: number, dz: number): boolean; cambia(): void }
const ROJO = new THREE.Color(0xff5a18);
export class TrenMontado {
  readonly k: Tren; private readonly plancha: THREE.Mesh; private readonly luces: THREE.MeshBasicMaterial; private readonly rodillos: THREE.InstancedMesh; private readonly uT = { value: 0 }; private t = 0; private giro = 0; private vg = 0; private suena = 0; private dado = 0; private humea = 0; private readonly mates = new WeakSet<Dummy>();
  constructor(readonly l: Laminador, private readonly s: MundoTren) {
    this.k = new Tren(l); const z = s.zg(l.zona), cz = (l.z0 + l.z1) / 2, w = l.z1 - l.z0, L = l.x1 - l.x0, mia = (m: THREE.Mesh) => { m.userData.noMerge = m.userData.noBlock = true; z.add(m); return m; };
    const pon = (p: ReturnType<typeof F.cajaLaminado>, x: number, giro = 0) => z.add(s.m.suelta(p, x, l.y, cz, giro, true, 0xff6a1e)); for (const x of l.cajas) pon(F.cajaLaminado(w), x); pon(F.bocaTren(w), l.x0, 0); pon(F.bocaTren(w), l.x1, Math.PI);
    for (let i = 0, n = Math.round(L / 11.5); i < n; i++) z.add(s.m.suelta(F.bastidorMesa(L / n, w), l.x0 + ((i + 0.5) * L) / n, l.y, cz, 0));
    const n = Math.floor(L / 0.9), g = new THREE.CylinderGeometry(0.15, 0.15, w - 0.7, 12).rotateX(Math.PI / 2); this.rodillos = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8b8a86, metalness: 0.75, roughness: 0.42 }), n); this.rodillos.frustumCulled = false; mia(this.rodillos); this.gira();
    this.plancha = mia(new THREE.Mesh(new THREE.BoxGeometry(1, GRUESO, w - 1.1, 60, 1, 1).translate(0, GRUESO / 2, 0), alRojo(this.uT))); this.plancha.visible = false; this.plancha.position.set(0, l.y + MESA, cz); this.plancha.frustumCulled = false;
    this.luces = new THREE.MeshBasicMaterial({ color: 0x331008 }); const bola = new THREE.SphereGeometry(0.12, 12, 8); for (const x of [...l.cajas.flatMap((c) => [c - 1.8, c + 1.8]), ...Array.from({ length: Math.floor(L / 9) }, (_, i) => l.x0 + 4.5 + i * 9)]) for (const d of [-1, 1]) { const q = mia(new THREE.Mesh(bola, this.luces)); q.position.set(x, l.y + 0.2, cz + d * (w / 2 - 0.16)); }
  }
  private gira() { const { l } = this, cz = (l.z0 + l.z1) / 2; for (let i = 0; i < this.rodillos.count; i++) this.rodillos.setMatrixAt(i, M.makeRotationZ(-this.giro * (l.hacia === "e" ? 1 : -1) + i).setPosition(l.x0 + 0.5 + i * 0.9, l.y + MESA - 0.14, cz)); this.rodillos.instanceMatrix.needsUpdate = true; }
  update(dt: number, p: THREE.Vector3) {
    const { k, s, l } = this, O = s.O, x = p.x - O.x, z = p.z - O.z, cz = (l.z0 + l.z1) / 2; this.t += dt; this.uT.value = this.t % 600; const f = k.tick(dt, (m) => s.tiene(m)); if (f === "aviso" || f === "sale") s.cambia();
    const D = Math.max(0, Math.abs(z - cz) - 2); if (f === "aviso") this.suena = 0; if (k.aviso > 0 && (this.suena -= dt) <= 0) { this.suena = 0.45; gateSound("unlock", 3 + D * 0.4); } if (f === "entra") { gateSound("slam", 4 + D * 0.3); this.suena = 0; }
    const on = (k.aviso > 0 && Math.sin(this.t * 14) > 0) || k.pasa; this.luces.color.setHex(0xff3a16).multiplyScalar(on ? 3 : 0.12);
    this.vg += ((k.aviso > 0 || k.pasa ? l.v / 0.15 : 0) - this.vg) * Math.min(1, dt * 2.2); if (dt && this.vg > 0.3) { this.giro = (this.giro + Math.min(this.vg, 40) * dt) % 6.2832; this.gira(); }
    const t = k.tramo(), u = s.c.uFuego.value; this.plancha.visible = !!t;
    if (!t) { if (f === "sale") u.w = 0; return; } const a = t[0], b = t[1], n = Math.max(a, Math.min(b, x)); this.plancha.scale.x = Math.max(0.05, b - a); this.plancha.position.x = (a + b) / 2;
    u.set(n + O.x, l.y + O.y + 1.1, cz + O.z, 1.5 + 0.1 * Math.sin(this.t * 13)); s.c.uFuegoC.value.set(ROJO.r, ROJO.g, ROJO.b); if (!dt) return;
    const lejos = Math.hypot(x - n, z - cz); if ((this.suena -= dt) <= 0) { this.suena = 0.12; if (lejos < 26) gateSound("bolt", 2 + lejos * 0.5); }
    const e = s.escena(); if (e && (this.humea -= dt) <= 0) { this.humea = 0.09; for (const c of l.cajas) if (c > a && c < b && Math.abs(c - x) < 34) { const q = V.set(c + O.x + (l.hacia === "e" ? 1 : -1), l.y + O.y + 0.6, cz + O.z + (Math.random() - 0.5) * 3); animeFx(e).lineas(q, 0xffa040, 1.1, 3, 0.6); if (Math.random() < 0.4) animeFx(e).humo(q, 0.8, 1, 0xcfd6da, 0.8, 0.4); } }
    // Atropella: a quien juega lo aparta por el lado más corto; a ellos los barre
    this.dado -= dt; if (k.pilla(x, p.y, z)) { if (this.dado <= 0) { this.dado = 0.8; s.dana(34); } const v = (z < cz ? -1 : 1) * 7 * dt; if (s.cabe(p, 0, v * 4)) p.z += v; }
    for (const q of s.gente()) { const w = q.group.position; if (q.kind.fly || this.mates.has(q) || !k.pilla(w.x - O.x, w.y, w.z - O.z, 0.35)) continue; this.mates.add(q); castiga(q, q.maxHp * 1.1); if (q.alive) w.z += Math.sign(w.z - O.z - cz || 1) * 1.5; }
    if (f === "sale") this.luces.color.setHex(0x331008);
  }
}
const M = new THREE.Matrix4(), V = new THREE.Vector3();
/** Acero al rojo: más claro por el centro, bordes que se enfrían, cascarilla que cambia y brilla por las grietas. */
const alRojo = (uT: { value: number }) => new THREE.ShaderMaterial({ uniforms: { uT },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = vec3(position.x * length(modelMatrix[0].xyz), position.y, position.z); vN = normal; vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uT; varying vec3 vP; varying vec3 vN; varying vec3 vV;
    float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float r(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
    void main() { vec2 q = vP.xz; float n = r(q * vec2(0.9, 1.7)) * 0.5 + r(q * 4.3) * 0.3 + r(q * 11.0) * 0.2, borde = smoothstep(1.55, 0.7, abs(vP.z)), costra = smoothstep(0.5, 0.62, r(q * vec2(1.6, 3.4) + 20.0) * 0.6 + r(q * 8.0) * 0.4);
      float c = 0.42 + 0.5 * borde * n + 0.12 * sin(vP.x * 0.6 - uT * 2.0) * n; c *= 1.0 - 0.45 * costra; if (abs(vN.y) < 0.5) c = 0.55 + 0.25 * r(vec2(q.x * 3.0, vP.y * 9.0)); vec3 k = mix(vec3(0.55, 0.03, 0.004), vec3(2.4, 0.42, 0.035), smoothstep(0.15, 0.62, c)); k = mix(k, vec3(3.2, 1.5, 0.38), smoothstep(0.7, 1.15, c)); gl_FragColor = vec4(k, 1.0); }` });
