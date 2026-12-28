// SHAFT// — lo que rodea al Purgador: humo negro que sube del cuerpo, sombra en el suelo, rayos OSCUROS de vez en cuando y
// las bolas de vacío que lanza. Los efectos de animefx.ts suman luz y por eso no pueden ser negros: aquí se TAPA la escena
// (mezcla normal) y solo el borde lleva un rojo violáceo, que es lo que lo recorta en una sala a oscuras.
import * as THREE from "three";

const HUMOS = 72, SEG = 9, RAYOS = 9;
/** Mancha suave: alfa que cae hacia fuera y borde encendido. */
const manchaVS = `attribute vec4 dato; varying vec2 vU; varying vec4 vD; void main(){ vU = uv*2.-1.; vD = dato; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const manchaFS = `varying vec2 vU; varying vec4 vD; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ float r=length(vU), s=vD.y; float q=n(vU*2.6+s)*.6+n(vU*6.+s*3.)*.4; float a=smoothstep(1.,.15,r+(q-.5)*.75); if(a<.01) discard; float b=smoothstep(.02,.35,a)*(1.-smoothstep(.35,.85,a)); gl_FragColor=vec4(mix(vec3(.006,.004,.008),vec3(.2,.008,.014),b*vD.z), a*vD.x); }`;
const rayoFS = `varying vec2 vU; varying vec4 vD; void main(){ float x=abs(vU.x), nuc=smoothstep(.42,.26,x), hal=pow(max(0.,1.-x),1.7); if(hal<.02) discard; gl_FragColor=vec4(mix(vec3(.55,.012,.03),vec3(.0),nuc), max(nuc,hal*.6)*vD.x); }`;
function tira(n: number) {
  const g = new THREE.BufferGeometry(), I: number[] = [], U = new Float32Array(n * 8); for (let i = 0; i < n; i++) { U.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("uv", new THREE.BufferAttribute(U, 2)); g.setAttribute("dato", new THREE.BufferAttribute(new Float32Array(n * 16), 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(I); return g;
}
interface Humo { p: THREE.Vector3; v: THREE.Vector3; t: number; dur: number; r: number; s: number; borde: number; a: number }
interface Rayo { p: THREE.Vector3[]; de: THREE.Vector3; a: THREE.Vector3; t: number; dur: number; w: number; salta: number }
interface Bola { g: THREE.Group; v: THREE.Vector3; t: number; estela: number }
const V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3();

export class PurgadorFx {
  readonly g = new THREE.Group(); private humos: Humo[] = []; private rayos: Rayo[] = []; readonly bolas: Bola[] = []; private gh = tira(HUMOS); private gr = tira(RAYOS * SEG); private mh: THREE.ShaderMaterial; private mr: THREE.ShaderMaterial; private sombra: THREE.Mesh; private sombraGeo = new THREE.CircleGeometry(1, 28); private chispa = 1; private echa = 0;
  private bolaGeo = new THREE.IcosahedronGeometry(0.34, 4); /** Negro por dentro, con venas rojas que giran y el filo encendido. */ private negro = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: `varying vec3 vN,vV,vP; void main(){ vP=position*3.; vN=normalMatrix*normal; vec4 q=modelViewMatrix*vec4(position,1.); vV=-q.xyz; gl_Position=projectionMatrix*q; }`,
    fragmentShader: `uniform float uT; varying vec3 vN,vV,vP; float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5); } float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ float c=cos(uT*2.2+vP.y),s=sin(uT*2.2+vP.y); vec3 p=vec3(vP.x*c-vP.z*s,vP.y,vP.x*s+vP.z*c)*2.4; float a=abs(n(p+n(p*1.7)*1.6)-.5), v=smoothstep(.055,.0,a); float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.); gl_FragColor=vec4(vec3(.7,.012,.02)*(v*.8+f*1.1),1.); }` }); private borde = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, vertexShader: `varying float vF; void main(){ vec3 n=normalize(normalMatrix*normal); vec4 q=modelViewMatrix*vec4(position,1.); vF=abs(dot(n,normalize(-q.xyz))); gl_Position=projectionMatrix*q; }`, fragmentShader: `varying float vF; void main(){ gl_FragColor=vec4(mix(vec3(.05,.0,.0),vec3(.85,.03,.03),smoothstep(.15,.75,vF)), pow(smoothstep(0.,.8,vF),1.6)*.55); }` });
  constructor(private scene: THREE.Scene, private azar: () => number = Math.random) {
    const mat = (fragmentShader: string) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: manchaVS, fragmentShader }); this.mh = mat(manchaFS); this.mr = mat(rayoFS);
    for (const [g, m] of [[this.gh, this.mh], [this.gr, this.mr]] as const) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; this.g.add(o); }
    this.sombra = new THREE.Mesh(this.sombraGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 vU; void main(){ float r=length(vU); gl_FragColor=vec4(.01,0.,.01,smoothstep(1.,.1,r)*.8); }` })); this.sombra.rotation.x = -Math.PI / 2; this.sombra.visible = false; this.g.add(this.sombra); this.g.name = "purgador_fx"; this.g.userData.noMerge = true; scene.add(this.g);
  }
  private humo(p: THREE.Vector3, r: number, dur: number, borde: number, a: number, v?: THREE.Vector3) { if (this.humos.length >= HUMOS) return; const R = this.azar; this.humos.push({ p: p.clone(), v: v ?? new THREE.Vector3((R() - 0.5) * 0.35, 0.35 + R() * 0.55, (R() - 0.5) * 0.35), t: 0, dur, r, s: R() * 50, borde, a }); }
  /** Rayo oscuro quebrado entre dos puntos. */
  rayo(de: THREE.Vector3, a: THREE.Vector3, w = 0.05, dur = 0.26) { if (this.rayos.length >= RAYOS) return; const r: Rayo = { p: [], de: de.clone(), a: a.clone(), t: 0, dur, w, salta: 0 }; this.quiebra(r); this.rayos.push(r); }
  private quiebra(r: Rayo) { const d = r.de.distanceTo(r.a), R = this.azar; r.p = Array.from({ length: SEG + 1 }, (_, i) => { const k = i / SEG, f = Math.sin(k * Math.PI) * d * 0.13; return r.de.clone().lerp(r.a, k).add(V1.set((R() - 0.5) * 2 * f, (R() - 0.5) * 2 * f, (R() - 0.5) * 2 * f)); }); }
  /** El cuerpo este fotograma: puntos de donde sale el humo, pies y cuánta furia lleva. */
  cuerpo(dt: number, pts: THREE.Vector3[], pie: THREE.Vector3, furia: number) {
    const R = this.azar; this.sombra.visible = true; this.sombra.position.copy(pie).setY(pie.y + 0.03); this.sombra.scale.setScalar(2.3 + furia * 0.6 + Math.sin(performance.now() / 420) * 0.12);
    this.echa += dt * (30 + furia * 8); for (let i = 0; i < 6 && this.echa >= 1; i++) { this.echa--; const p = pts[Math.floor(R() * pts.length)]; if (p) this.humo(V2.copy(p).add(V1.set((R() - 0.5) * 0.7, (R() - 0.5) * 0.5, (R() - 0.5) * 0.7)), 0.55 + R() * 0.6, 1.2 + R() * 0.9, 0.75 + furia * 0.6, 0.8); }
    if ((this.chispa -= dt) <= 0 && pts.length) {
      this.chispa = (0.7 + R() * 1.9) * (1 - 0.45 * furia); const n = 1 + Math.floor(R() * (2 + furia)); for (let i = 0; i < n; i++) { const p = pts[Math.floor(R() * pts.length)], an = R() * Math.PI * 2, l = 0.9 + R() * 1.5, suelo = R() < 0.55; this.rayo(p, V3.set(p.x + Math.cos(an) * l, suelo ? pie.y + 0.02 : p.y + (R() - 0.35) * 1.5, p.z + Math.sin(an) * l), 0.07 + R() * 0.06, 0.2 + R() * 0.26); } return true;
    }
    return false;
  }
  /** Bola de vacío. */
  lanza(de: THREE.Vector3, v: THREE.Vector3) { const g = new THREE.Group(), h = new THREE.Mesh(this.bolaGeo, this.borde); h.scale.setScalar(1.7); g.add(new THREE.Mesh(this.bolaGeo, this.negro), h); g.position.copy(de); this.g.add(g); this.bolas.push({ g, v: v.clone(), t: 0, estela: 0 }); }
  /** La bola que se va formando entre las manos (0-1; 0 la quita). */
  private forma: THREE.Group | null = null;
  formando(at: THREE.Vector3 | null, k: number) { if (!at || k <= 0) { this.forma?.removeFromParent(); this.forma = null; return; } if (!this.forma) { const h = new THREE.Mesh(this.bolaGeo, this.borde); h.scale.setScalar(1.7); this.forma = new THREE.Group(); this.forma.add(new THREE.Mesh(this.bolaGeo, this.negro), h); this.g.add(this.forma); } this.forma.position.copy(at); this.forma.scale.setScalar(0.1 + k * 1.05 + Math.sin(performance.now() / 35) * 0.04); if (this.azar() < 0.3) this.rayo(V2.copy(at).add(V1.set((this.azar() - 0.5) * 1.6, (this.azar() - 0.5) * 1.6, (this.azar() - 0.5) * 1.6)), at, 0.035, 0.1); }
  quitaBola(b: Bola) { b.g.removeFromParent(); const i = this.bolas.indexOf(b); if (i >= 0) this.bolas.splice(i, 1); }
  /** Estallido de vacío: humo negro hacia fuera y rayos en corona. */
  estalla(at: THREE.Vector3, r: number) { const R = this.azar; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, u = R() * 1.2; this.humo(at, r * (0.3 + R() * 0.25), 0.55 + R() * 0.45, 0.8, 0.75, new THREE.Vector3(Math.cos(a) * r * 1.3, u, Math.sin(a) * r * 1.3)); } for (let i = 0; i < 5; i++) { const a = R() * Math.PI * 2; this.rayo(at, V3.set(at.x + Math.cos(a) * r, at.y + (R() - 0.3) * r, at.z + Math.sin(a) * r), 0.09, 0.3); } }

  update(dt: number, cam: THREE.Camera) {
    this.negro.uniforms.uT.value += dt;    V3.setFromMatrixColumn(cam.matrixWorld, 0); V4.setFromMatrixColumn(cam.matrixWorld, 1); const P = this.gh.attributes.position as THREE.BufferAttribute, D = this.gh.attributes.dato as THREE.BufferAttribute;
    for (const b of this.bolas) { b.t += dt; b.g.scale.setScalar(1 + Math.sin(b.t * 31) * 0.06); if ((b.estela += dt) > 0.05) { b.estela = 0; this.humo(b.g.position, 0.42, 0.5, 1, 0.7, V1.clone().set(0, 0.2, 0)); if (this.azar() < 0.3) this.rayo(b.g.position, V2.copy(b.g.position).add(V1.set((this.azar() - 0.5) * 1.8, (this.azar() - 0.5) * 1.8, (this.azar() - 0.5) * 1.8)), 0.04, 0.12); } }
    this.humos = this.humos.filter((h) => (h.t += dt) < h.dur); const F = Math.exp(-dt * 1.6);
    for (let i = 0; i < HUMOS; i++) { const h = this.humos[i]; if (!h) { for (let j = 0; j < 4; j++) { P.setXYZ(i * 4 + j, 0, -999, 0); D.setXYZW(i * 4 + j, 0, 0, 0, 0); } continue; } h.p.addScaledVector(h.v, dt); h.v.x *= F; h.v.z *= F; const k = h.t / h.dur, r = h.r * (0.55 + 0.75 * k), a = h.a * Math.min(1, k * 6) * (1 - k) ** 1.2; for (let j = 0; j < 4; j++) { const x = j === 1 || j === 2 ? r : -r, y = j > 1 ? r : -r; P.setXYZ(i * 4 + j, h.p.x + V3.x * x + V4.x * y, h.p.y + V3.y * x + V4.y * y, h.p.z + V3.z * x + V4.z * y); D.setXYZW(i * 4 + j, a, h.s + h.t * 0.35, h.borde, 0); } }
    P.needsUpdate = D.needsUpdate = true;
    const Q = this.gr.attributes.position as THREE.BufferAttribute, E = this.gr.attributes.dato as THREE.BufferAttribute, ojo = V1.setFromMatrixPosition(cam.matrixWorld).clone(); this.rayos = this.rayos.filter((r) => (r.t += dt) < r.dur);
    for (let i = 0; i < RAYOS; i++) { const r = this.rayos[i]; if (r && (r.salta += dt) > 0.05) { r.salta = 0; this.quiebra(r); }
      for (let s = 0; s < SEG; s++) { const o = (i * SEG + s) * 4; if (!r) { for (let j = 0; j < 4; j++) { Q.setXYZ(o + j, 0, -999, 0); E.setXYZW(o + j, 0, 0, 0, 0); } continue; } const a = r.p[s], b = r.p[s + 1], d = V2.copy(b).sub(a), n = V1.copy(ojo).sub(a).cross(d).normalize(), cerca = (q: THREE.Vector3) => Math.min(1, Math.max(0.05, (q.distanceTo(ojo) - 0.3) / 4)), w0 = r.w * (1.7 - s / SEG * 1.3) * cerca(a), w1 = r.w * (1.7 - (s + 1) / SEG * 1.3) * cerca(b), al = Math.min(1, (r.dur - r.t) / r.dur * 2.2); Q.setXYZ(o, a.x - n.x * w0, a.y - n.y * w0, a.z - n.z * w0); Q.setXYZ(o + 1, a.x + n.x * w0, a.y + n.y * w0, a.z + n.z * w0); Q.setXYZ(o + 2, b.x + n.x * w1, b.y + n.y * w1, b.z + n.z * w1); Q.setXYZ(o + 3, b.x - n.x * w1, b.y - n.y * w1, b.z - n.z * w1); for (let j = 0; j < 4; j++) E.setXYZW(o + j, al, 0, 0, 0); } }
    Q.needsUpdate = E.needsUpdate = true;
  }
  /** Ya no hay cuerpo: se apaga la sombra (el humo que queda se va solo). */ sinCuerpo() { this.sombra.visible = false; this.formando(null, 0); }
  quita() { for (const b of [...this.bolas]) this.quitaBola(b); this.sinCuerpo(); this.scene.remove(this.g); this.gh.dispose(); this.gr.dispose(); this.mh.dispose(); this.mr.dispose(); this.bolaGeo.dispose(); this.negro.dispose(); this.borde.dispose(); this.sombraGeo.dispose(); (this.sombra.material as THREE.Material).dispose(); }
}
