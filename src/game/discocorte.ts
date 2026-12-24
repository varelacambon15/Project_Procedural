// Disco cortante: la súper del disco gigante (24/12, idea del usuario: el Kienzan de Krilin). Se forma plano y girando
// sobre la palma alzada y sale a media velocidad, a la altura de la cintura, cortando lo que pilla: enemigos, coberturas
// y el canto de las paredes por las que roza. Sin luces: el brillo es del propio material.
import * as THREE from "three";
import type { Dummy } from "./dummies";
import type { Kit } from "./superplus";
import { SUPERS } from "./supers";
import { segmentBlocked } from "./projblock";
import { fxSounds } from "./audio";

export const DISCO_COLOR = 0xffbe2e;
const UP = new THREE.Vector3(0, 1, 0);
/** (Se apaga a menos de 2,5 m de la cámara: al lanzarlo pasa junto a la cara y, si no, deslumbra.) */
const VERT = `varying vec2 vP; varying float vC; void main(){ vP = position.xz; vec4 m = modelViewMatrix * vec4(position, 1.0); vC = length(m.xyz); gl_Position = projectionMatrix * m; }`;
/** `uCapa` 0: hoja (cuerpo ámbar que tapa un poco, para que se lea sobre suelos claros). 1: dientes y estelas, solo luz. */
const FRAG = `varying vec2 vP; varying float vC; uniform float uT; uniform float uCerca; uniform float uCapa; uniform float uK; uniform vec3 uC;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
void main(){
  float uk = uK * mix(1.0, 0.12 + 0.88 * smoothstep(0.9, 3.4, vC), uCerca), r = length(vP), an = atan(vP.y, vP.x), giro = uT * (uCapa < 0.5 ? 9.0 : -14.0); vec3 claro = mix(uC, vec3(1.0, 0.97, 0.82), 0.7), col = vec3(0.0); float a = 0.0;
  float an2 = an + giro + 2.6 * log(r + 0.12); vec2 q = vec2(cos(an2), sin(an2));
  float vetas = vn(q * 5.0 + r * 1.5) * 0.6 + vn(q * 13.0 + r * 2.0) * 0.4, filo = smoothstep(0.80, 0.985, r) * smoothstep(1.02, 0.99, r);
  if (uCapa < 0.5) {
    float hoja = smoothstep(1.01, 0.985, r); a = hoja * (0.34 + 0.30 * smoothstep(0.25, 0.9, r) * vetas + 0.36 * filo);
    col = uC * (0.35 + 1.15 * smoothstep(0.35, 0.8, vetas) * smoothstep(0.1, 0.7, r)) + claro * filo * 2.6 + claro * smoothstep(0.22, 0.02, r) * 1.6 + claro * smoothstep(0.02, 0.0, abs(r - 0.55 - (vetas - 0.5) * 0.07)) * 0.8;
    gl_FragColor = vec4(col * a * uk, a * uk);
  } else {
    float n = 26.0, x = fract((an + uT * 21.0) * n / 6.28318), largo = 0.075 + 0.05 * vn(vec2(floor((an + uT * 21.0) * n / 6.28318), 3.0)); // dientes de sierra inclinados hacia el giro
    float diente = step(0.985, r) * smoothstep(1.0 + largo * (1.0 - x) + 0.012, 1.0 + largo * (1.0 - x) - 0.012, r);
    float halo = exp(-abs(r - 1.0) * 13.0) * 0.55 + exp(-abs(r - 1.0) * 4.0) * 0.16, cola = pow(vn(vec2(an * 3.0 + uT * 40.0, r * 5.0)), 3.0) * smoothstep(1.0, 1.06, r) * smoothstep(1.38, 1.05, r);
    col = claro * diente * 2.2 + uC * (halo * 1.7 + cola * 2.2) + uC * smoothstep(0.62, 0.8, vetas) * smoothstep(0.2, 0.9, r) * step(r, 1.0) * 0.9; col *= smoothstep(1.4, 1.2, r);
    gl_FragColor = vec4(col * uk, 0.0);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const MEZCLA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation } as const;
let geoms: { plano: THREE.BufferGeometry; canto: THREE.BufferGeometry } | null = null;
const geo = () => (geoms ??= { plano: new THREE.CircleGeometry(1.4, 72).rotateX(-Math.PI / 2), canto: new THREE.TorusGeometry(0.995, 0.012, 6, 96).rotateX(Math.PI / 2) });

/** Altura a la que corta sobre el suelo (m): por la cintura de un soldado. */ export const DISCO_ALTO = 1.05;
/** Lo que tarda en comerse una pared antes de reventar (s). */ const MORDER = 0.7;

export class DiscoCorte {
  private g = new THREE.Group(); private mats: THREE.ShaderMaterial[]; private p = new THREE.Vector3(); private dir = new THREE.Vector3(0, 0, -1); private der = new THREE.Vector3(1, 0, 0);
  private vuela = false; private t = 0; private lejos = 0; private desvio = new THREE.Vector3(); private ini = new THREE.Vector3(); private muerde = 0; private cuenta = 0; private roce = 0; private corte = 0; private suelo = 0;
  private tocado = new Map<Dummy, number>(); private muertes = 0;
  /** Ya ha acabado (se quita solo). */ fin = false;
  /** Sus tres mallas, para compilarlas en la carga. */
  static muestra(): THREE.Object3D[] { const g: THREE.Object3D[] = [], falso = { scene: { add: (o: THREE.Object3D) => g.push(o) } } as unknown as Kit; new DiscoCorte(falso); return g; }
  constructor(private k: Kit) {
    const G = geo(), u = (capa: number) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: { value: 0 }, uCapa: { value: capa }, uK: { value: 0 }, uCerca: { value: 0 }, uC: { value: new THREE.Color(DISCO_COLOR) } }, ...MEZCLA });
    this.mats = [u(0), u(1)]; const hoja = new THREE.Mesh(G.plano, this.mats[0]), luz = new THREE.Mesh(G.plano, this.mats[1]), canto = new THREE.Mesh(G.canto, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.7, 1.9), fog: false, transparent: true, opacity: 0 }));
    hoja.renderOrder = 5; luz.renderOrder = 6; canto.renderOrder = 7; this.g.add(hoja, luz, canto); for (const m of this.g.children) { m.frustumCulled = false; m.raycast = () => undefined; } this.g.userData.noHook = this.g.userData.noBlock = true; k.scene.add(this.g);
  }
  get pos() { return this.p; }
  get radio() { return SUPERS.disc.radius ?? 2.2; }
  private pinta(dt: number, r: number, luz: number, inclina: number) {
    this.t += dt; this.g.position.copy(this.p); this.g.scale.set(r, r, r); this.g.quaternion.setFromUnitVectors(UP, UP.clone().addScaledVector(this.dir, -inclina).normalize());
    for (const m of this.mats) { m.uniforms.uT.value = this.t; m.uniforms.uK.value = luz; m.uniforms.uCerca.value = this.vuela ? 1 : 0; } ((this.g.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.min(1, luz) * (this.vuela ? Math.min(1, this.lejos / 2.5) : 1);
  }
  /** Mientras se alza la mano: el disco crece sobre ella, por encima de tu cabeza (`k` 0–1). */
  forma(k: number, dt: number, ojo: THREE.Vector3, dir: THREE.Vector3) {
    const F = this.k.fx(), b = dir.clone().setY(0).normalize(), e = k * k * (3 - 2 * k); this.dir.copy(b);
    this.p.copy(ojo).addScaledVector(b, this.sitio(ojo, b)).setY(ojo.y + 1.18 + Math.sin(this.t * 31) * 0.006 * k); this.pinta(dt * (0.4 + 0.9 * k), 0.12 + (this.radio - 0.12) * e, Math.min(1, k * 3), -0.1);
    if (Math.random() < dt * 40 * k) { const a = Math.random() * 6.283, r = this.radio * e; F.lineas(this.p.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), DISCO_COLOR, 0.5, 3); }
    fxSounds()?.sigue("sierra", this.p, 0.25 + 0.55 * k, 0.5 + 0.5 * e); this.k.hooks.shake(0.02 + 0.05 * k);
  }
  /** A cuánto se forma delante de ti: 2,1 m, o lo que deje la pared. */
  private sitio(ojo: THREE.Vector3, d: THREE.Vector3) { const h = segmentBlocked(ojo, ojo.clone().addScaledVector(d, 2.5)); return h ? Math.max(0.3, h.distanceTo(ojo) - 0.4) : 2.1; }
  /** Lo lanza hacia donde miras. */
  lanza(ojo: THREE.Vector3, dir: THREE.Vector3) {
    this.vuela = true; this.dir.copy(dir).setY(Math.max(-0.35, Math.min(0.6, dir.y))).normalize(); this.der.set(-this.dir.z, 0, this.dir.x).normalize(); if (!this.g.visible || this.p.lengthSq() === 0) this.p.copy(ojo);
    this.ini.copy(ojo).addScaledVector(this.dir, this.sitio(ojo, this.dir)); this.ini.y -= 0.5; this.desvio.copy(this.p).sub(this.ini); this.lejos = 0; this.suelo = this.k.pie(this.ini).y;
  }
  /** Un fotograma de vuelo. */
  vuelo(dt: number) {
    if (this.fin || !this.vuela) return; const tl = SUPERS.disc, F = this.k.fx(), H = this.k.hooks, R = this.radio, k0 = Math.min(1, this.lejos / 5), v = this.muerde > 0 ? 0.5 : (tl.rate ?? 12) * (0.45 + 0.55 * k0);
    const ds = v * dt, baja = Math.max(0, Math.min(1, (this.lejos + ds - 0.5) / 4)), q = this.ini.clone().addScaledVector(this.dir, this.lejos + ds); q.addScaledVector(this.desvio, 1 - baja * baja * (3 - 2 * baja));
    // (no se clava en el suelo: apuntando hacia abajo, planea a la altura de la cintura; y sube los escalones sin saltos)
    const s = this.k.pie(q.clone().setY(Math.max(q.y, this.suelo + DISCO_ALTO) + 0.6)).y; this.suelo += Math.max(-dt * 5, Math.min(dt * 5, s - this.suelo)); q.y = Math.max(q.y, this.suelo + DISCO_ALTO);
    // Lo que hay delante: si por encima de los 2,6 m está libre, es una cobertura y la parte por la mitad; si no, es pared
    const morro = this.p.clone().addScaledVector(this.dir, 0.5), alto = (x: THREE.Vector3) => x.clone().setY(this.suelo + 2.6), muro = segmentBlocked(alto(this.p), alto(morro)) ? segmentBlocked(this.p, morro) : null;
    if (muro) { if (!this.muerde) { F.impacto(muro, DISCO_COLOR, 1.8); H.shake(0.35); H.sound("boom"); } this.muerde += dt; } else { this.muerde = 0; this.p.copy(q); this.lejos += ds; }
    if ((this.corte -= dt) <= 0) { this.corte = 0.06; H.sierra?.(this.p, R); }
    this.pinta(dt, R * Math.min(1, (this.lejos + 3) / 3.2), 1, 0.2); this.chispea(dt, muro); this.corta(dt);
    fxSounds()?.sigue("sierra", this.p, 1, this.muerde ? 0.72 : 1.05); F.estela(this.p, DISCO_COLOR, 0.05, dt);
    if (this.muerde > MORDER || this.lejos > (tl.range ?? 55)) this.estalla();
  }
  /** Los cantos que rozan paredes y coberturas echan chispas y polvo. */
  private chispea(dt: number, muro: THREE.Vector3 | null) {
    if ((this.roce -= dt) > 0) return; this.roce = 0.045; const F = this.k.fx(), R = this.radio;
    for (const a of [-1.5, -0.9, -0.35, 0.35, 0.9, 1.5]) {
      const d = this.dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(this.der, Math.sin(a)).setY(0).normalize(), h = segmentBlocked(this.p, this.p.clone().addScaledVector(d, R)); if (!h || Math.random() < 0.35) continue;
      F.lineas(h, DISCO_COLOR, 1.1, 5, 0.6); F.impacto(h, DISCO_COLOR, 0.45, 0.08); if (Math.random() < 0.4) F.humo(h, 0.35, 1, 0x8a8278, 0.8); if (Math.random() < 0.25) F.escombro(h, 0.4, 2, this.suelo);
    }
    if (muro) this.k.hooks.shake(0.09); else { const pie = this.p.clone().setY(this.suelo + 0.04); if (Math.random() < 0.5) F.anillo(pie, DISCO_COLOR, R * 0.9, 0.22, 0.45); if (Math.random() < 0.3) F.humo(pie.addScaledVector(this.der, (Math.random() - 0.5) * 2 * R), 0.4, 1, 0x9a948a, 0.7); }
  }
  private corta(dt: number) {
    const tl = SUPERS.disc, F = this.k.fx(), H = this.k.hooks, P = this.k.power(); this.cuenta += dt;
    for (const d of this.k.alive()) {
      const e = d.kind.scale ?? 1, c = d.center; if (Math.hypot(c.x - this.p.x, c.z - this.p.z) > this.radio + 0.3 * e || this.p.y - c.y > 1.5 * e || c.y - this.p.y > 1.7 * e) continue;
      const antes = this.tocado.get(d); if (antes !== undefined && this.cuenta - antes < (tl.interval ?? 0.12)) continue; this.tocado.set(d, this.cuenta);
      const en = new THREE.Vector3(c.x, Math.max(c.y - 0.45 * e, Math.min(c.y + 0.35 * e, this.p.y)), c.z), nuevo = antes === undefined;
      H.onHit(d, en, (nuevo ? tl.damage ?? 1100 : tl.tick ?? 160) * P, null); F.lineas(en, DISCO_COLOR, nuevo ? 1.3 : 0.6, nuevo ? 14 : 4); if (nuevo) { F.impacto(en, DISCO_COLOR, 1.1); H.shake(0.12); H.sound("shot"); }
      if (!d.alive) {
        if (this.muertes++ < 2) this.k.slowmo(0.12, 0.3); this.k.punch(1.6, this.muertes % 2 ? 0.8 : -0.8);
        H.slice?.(d, en, UP.clone().addScaledVector(this.dir, -0.2 + (Math.random() - 0.5) * 0.12).addScaledVector(this.der, (Math.random() - 0.5) * 0.2).normalize(), this.dir.clone().multiplyScalar(3.2).setY(2.2));
      } else if (nuevo && !d.kind.boss) d.push(this.dir.clone().setY(0).normalize(), 0.5);
    }
  }
  private estalla() {
    const F = this.k.fx(), H = this.k.hooks, p = this.p.clone(), pie = this.k.pie(p); F.explosion(p, DISCO_COLOR, 3.2, { fuerza: 1.2 }); F.onda(pie, DISCO_COLOR, 6, "energia"); F.lineas(p, DISCO_COLOR, 3.4, 26); F.escombro(p, 1.6, 14, pie.y);
    H.rompe?.(p, 4); this.k.blast(pie, 420 * this.k.power(), 5, "electrico", 1.4); H.shake(0.4); H.sound("boom"); this.k.punch(6, 1.5); this.quita();
  }
  quita() { if (this.fin) return; this.fin = true; this.g.removeFromParent(); for (const m of this.mats) m.dispose(); ((this.g.children[2] as THREE.Mesh).material as THREE.Material).dispose(); }
}
