// El cuerpo del que te sigue (su cabeza es caza.ts) y lo que hay para librarse de él: roperos donde esconderse, aparatos que
// suenan y la persona a la que se saca de allí. Lo lleva lugar.ts, que le presta su red de caminos, sus luces y sus cajas.
import * as THREE from "three";
import type { Cazador, Nivel, Reclamo, Rehen } from "../../data/niveles/tipos";
import { animeFx } from "../animefx";
import { cueMat, gateSound, audio, cueOut } from "../audio";
import type { Dummy } from "../dummies";
import { resuena } from "../materia";
import type { CampaignRun } from "../campaignrun";
import { gira } from "./cajas";
import { Caza } from "./caza";
import type { Guion } from "./guion";
import type { Montaje } from "./obra";
import * as P from "./piezas";
import { NORMAL, type Caja } from "./planta";
import type { Red } from "./red";
import { tx } from "./texto";

/** Lo que presta el lugar. */
export interface Casa {
  n: Nivel; O: THREE.Vector3; m: Montaje; red: Red; guion: Guion; run: CampaignRun; yo: THREE.Vector3; zg(z: string): THREE.Object3D; pasa(id: number): boolean;
  libre(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean; choca(c: Caja): THREE.Box3; nace(tipo: string, en: THREE.Vector3): Dummy; toast(s: string): void; dana(n: number): void; gira(y: number, k: number): void; escena(): THREE.Scene | null;
}
interface Ropero { x: number; y: number; z: number; giro: number; hojas: THREE.Mesh; base: Float32Array; k: number; quiere: number; cajas: { b: THREE.Box3; en: THREE.Box3 }[] }
const CENTRO = 0.04, SALE = 1.02, LEJOS = new THREE.Vector3(0, -200, 0), V = new THREE.Vector3(), RAYOS = 9, MEDIO = 0.66;
const GIRO = new THREE.Quaternion(), EZ = new THREE.Vector3(0, 0, 1);
const suave = (t: number) => t * t * (3 - 2 * t), hipo = Math.hypot;

/** Lo que se ve en el monitor del carro: un diagnóstico en gris y azul (trazas, barras y una rejilla), con líneas y ruido de mala señal. */
function diagnostico(): THREE.CanvasTexture {
  const c = document.createElement("canvas"), W = (c.width = 320), H = (c.height = 178), g = c.getContext("2d")!; let n = 7; const az = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  g.fillStyle = "#0b1318"; g.fillRect(0, 0, W, H); g.strokeStyle = "#1b2c36"; g.lineWidth = 1; for (let x = 8; x < 208; x += 20) { g.beginPath(); g.moveTo(x + 0.5, 26); g.lineTo(x + 0.5, 128); g.stroke(); } for (let y = 26; y < 130; y += 17) { g.beginPath(); g.moveTo(8, y + 0.5); g.lineTo(208, y + 0.5); g.stroke(); }
  g.fillStyle = "#31495a"; g.fillRect(0, 0, W, 15); g.fillStyle = "#9db4c1"; g.fillRect(8, 5, 62, 5); g.fillRect(78, 5, 24, 5); g.fillStyle = "#5b7889"; g.fillRect(262, 5, 50, 5);
  for (const [y, h, col, w] of [[52, 15, "#7fb4d2", 1.6], [80, 9, "#a9b8c0", 1.2], [108, 20, "#4d86a8", 1.6]] as const) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let x = 8; x <= 208; x += 2) { const pico = Math.max(0, 1 - Math.abs(((x + y * 3) % 62) - 20) / 4), v = y - pico * h * (0.7 + 0.3 * az()) + (az() - 0.5) * 4; if (x === 8) g.moveTo(x, v); else g.lineTo(x, v); } g.stroke(); }
  for (let i = 0; i < 9; i++) { const y = 24 + i * 12, l = 14 + az() * 74; g.fillStyle = "#1d2f3a"; g.fillRect(220, y, 92, 7); g.fillStyle = i === 5 ? "#c9d3d8" : "#5f8ba4"; g.fillRect(220, y, l, 7); } g.fillStyle = "#8ba2ae"; for (let i = 0; i < 3; i++) for (let x = 8; x < 200; ) { const w = 8 + az() * 26; g.fillRect(x, 138 + i * 12, w, 4); x += w + 6; }
  g.fillStyle = "rgba(0,0,0,0.34)"; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(170,200,215,${0.05 + az() * 0.2})`; g.fillRect(az() * W, az() * H, 1 + az() * 3, 1); } for (const [y, h] of [[70, 3], [121, 6]]) { g.fillStyle = "rgba(190,214,226,0.2)"; g.fillRect(0, y, W, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export class Acecho {
  readonly caza: Caza | null; private d: Dummy | null = null; private vida = 1; private alcance = 14; private readonly paso = new THREE.Vector3(); private readonly mira = new THREE.Vector3(); private tRuta = 0; private ve = false; private tVe = 0; private frac = 1;
  private tiros = 0; private antes = new THREE.Vector3(Infinity); private tRuido = 0; private lampara: THREE.Group | null = null; private avisado = false; private reloj = 0;
  private readonly roperos: Ropero[] = []; private en: Ropero | null = null; private mov: { t: number; de: THREE.Vector3; sale: boolean; tira: boolean } | null = null;
  private readonly recs: { r: Reclamo; t: number; luz: THREE.Mesh | null; giro: number }[] = []; private tSuena = 0;
  private preso: { r: Rehen; d: Dummy; fase: 0 | 1 | 2; t: number; ruta: THREE.Vector3 } | null = null;
  constructor(private readonly s: Casa) {
    this.caza = s.n.caza ? new Caza(s.n.caza) : null; const { O } = s;
    for (const m of s.n.muebles) if (m.id === "ropero") {
      const g = m.giro ?? 0, y = m.y ?? 0, [a, b] = P.hojaRopero().reduce<[ReturnType<typeof P.hojaRopero>, ReturnType<typeof P.hojaRopero>]>((q, p) => { q[0].push({ ...p, x: p.x - 0.6, z: p.z + 0.465 }); q[1].push({ ...p, x: 0.6 - p.x, z: p.z + 0.465, rot: p.rot && [p.rot[0], -p.rot[1], -p.rot[2]] }); return q; }, [[], []]);
      const hojas = s.m.suelta([...a, ...b], m.x, y, m.z, g).children[0] as THREE.Mesh, grupo = hojas.parent!; s.zg(m.zona).add(grupo);
      const cajas = [...P.huecoRopero(), P.bulto(1.3, 2.2, 0.05, 0, 0, 0.46)].map((q) => { const b3 = s.choca(gira(q, m)); return { b: b3, en: b3.clone() }; });
      this.roperos.push({ x: m.x, y, z: m.z, giro: g, hojas, base: Float32Array.from(hojas.geometry.attributes.position.array), k: 0, quiere: 0, cajas });
    }
    for (const r of s.n.reclamos ?? []) {
      const [nx, nz] = NORMAL[r.mira], giro = Math.atan2(nx, nz); let luz: THREE.Mesh | null = null;
      if (r.tipo === "monitor") { luz = new THREE.Mesh(new THREE.PlaneGeometry(1.17, 0.65), new THREE.MeshBasicMaterial({ color: 0x000000, map: diagnostico() })); luz.position.set(r.x + nx * 0.025, r.y + 0.9, r.z + nz * 0.025); luz.rotation.y = giro; luz.visible = false; luz.userData.noMerge = luz.userData.noBlock = true; s.zg(r.zona).add(luz); }
      this.recs.push({ r, t: 0, luz, giro });
    }
    const q = s.n.rehen; if (q) { const d = s.nace(q.tipo, new THREE.Vector3(q.x, q.y, q.z).add(O)), [x, z] = NORMAL[q.mira]; d.group.rotation.y = Math.atan2(x, z); d.chase = null; d.ally = true; d.invulnerable = true; d.alwaysBar = false; this.preso = { r: q, d, fase: 0, t: 0, ruta: new THREE.Vector3() }; }
  }
  get oculto() { return !!this.en && !this.mov; }
  get rehen() { return this.preso?.d ?? null; }
  /** Este enemigo no cuenta como pelea mientras no te tenga. */
  cuenta(d: Dummy) { return d !== this.preso?.d && (d !== this.d || !!this.caza?.encima); }

  // ---------- El que te sigue ----------
  trae(d: Dummy) {
    const c = d.chase!, { O } = this.s; this.d = d; this.alcance = Math.min(17, c.range); d.needsLos = false; (d as unknown as { toCore: boolean }).toCore = true; d.mayMove = undefined; d.mayFire = () => this.ve && this.caza!.modo === "ataca" && this.tVe > 0.45;
    this.paso.copy(d.group.position); c.target = () => this.paso; c.range = 0.15; this.vida = d.maxHp;
    // Hasta el duelo aguanta en pie: lo que pase de la cuenta no le entra. A quien no te ha visto le duele más.
    const da = d.damage.bind(d); d.damage = (n, e, crit, at) => {
      const h = this.caza!, total = d.layers.reduce((a, l) => a + l.value, 0); if (h.modo === "huye") return 0; if (!h.encima) n *= 1.6; const r = da(h.duelo ? n : Math.max(0, Math.min(n, (total - this.vida * 0.12) * 0.9)), e, crit, at);
      h.pega({ x: this.s.yo.x, y: this.s.yo.y, z: this.s.yo.z }); if (!h.duelo && d.alive && d.layers.reduce((a, l) => a + l.value, 0) < this.vida * this.frac * (1 - this.s.n.caza!.aguanta)) this.seVa(d); return r;
    };
    // Linterna al hombro: la luz es del sombreador de los materiales; aquí va el foco que se ve
    const g = new THREE.Group(), disco = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.2, 4.4) })), n = 20, pos: number[] = [], col: number[] = [], L = 3.4, R = 1.25;
    for (const e of [0.42, 0.72, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2; pos.push(0, 0, 0, Math.cos(a) * R * e, Math.sin(a) * R * e, L, Math.cos(b) * R * e, Math.sin(b) * R * e, L); col.push(0.75 - e * 0.45, 0.75 - e * 0.45, 0.75 - e * 0.45, 0, 0, 0, 0, 0, 0); }
    const cono = new THREE.BufferGeometry(); cono.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); cono.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); const haz = new THREE.Mesh(cono, new THREE.MeshBasicMaterial({ color: 0xc8dcf0, vertexColors: true, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); haz.frustumCulled = false;
    for (const q of [disco, haz]) { q.userData.noMerge = q.userData.noBlock = true; g.add(q); } g.position.set(0.21, 1.52, 0.2); d.group.add(g); this.lampara = g; void O;
  }
  private seVa(d: Dummy) {
    const h = this.caza!, y = this.s.yo; h.hiere({ x: y.x, y: y.y, z: y.z }); this.tRuta = 0; const f = this.s.escena(); if (f) { const fx = animeFx(f); for (let i = 0; i < 7; i++) fx.humo(d.group.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6)), 1.5, 2, 0x5a5c5e, 2.6, 0.1); }
    cueMat("detecta", 0.4, 0.7); gateSound("slam", 9);
  }
  duelo() { const h = this.caza; if (!h || !this.d?.alive) return; h.duelo = true; const v = this.vida * Math.max(0.6, 1 - 0.1 * h.heridas); this.cura(this.d, v); if (h.modo === "huye") h.modo = "ronda"; h.ruido(this.s.yo, 999, this.s.yo); }
  private cura(d: Dummy, v: number) { this.frac = v / this.vida; for (const l of d.layers) l.value = l.max * this.frac; }
  /** Algo suena (coordenadas del nivel). */
  oye(x: number, y: number, z: number, r: number, rec: string | null = null) { const d = this.d, h = this.caza; if (!d?.alive || !h) return; const p = d.group.position, O = this.s.O; h.ruido({ x, y, z }, r, { x: p.x - O.x, y: p.y, z: p.z - O.z }, rec); }

  private sigue(dt: number) {
    const h = this.caza, d = this.d, { O, yo, guion } = this.s, luz = this.s.m.taller.c; if (!h || !d) return;
    if (!d.alive || !d.chase) { luz.uFaro.value[0].w = 0; if (this.lampara) this.lampara.visible = false; return; }
    if (h.modo === "quieto" && guion.marcas.has(this.s.n.caza!.desde)) { h.empieza(); }
    const c = d.group.position, x = c.x - O.x, z = c.z - O.z, dx = yo.x - x, dz = yo.z - z, D = hipo(dx, dz), a = d.group.rotation.y, frente = D > 0.01 ? (dx * Math.sin(a) + dz * Math.cos(a)) / D : 1, oculto = this.oculto, cam = this.ojos;
    const ve = !oculto && this.s.guion.ganado === false && (frente > (h.encima ? 0.1 : 0.42) || D < 2.2) && hipo(D, yo.y - c.y) < (h.encima ? 34 : 21) && (this.s.libre(x, c.y + 1.6, z, yo.x, yo.y + cam, yo.z) || (h.encima && this.s.libre(x, c.y + 1.6, z, yo.x, yo.y + 0.9, yo.z)));
    this.ve = ve; this.tVe = ve && h.modo === "ataca" ? this.tVe + dt : 0;
    const pasa = h.tick(dt, { yo: { x, y: c.y, z }, tu: { x: yo.x, y: yo.y, z: yo.z }, ve, oculto: !!this.en, oscuro: guion.corriente });
    if (pasa === "teVe") { cueMat("detecta", 0.5, 0.86); if (!this.avisado) { this.avisado = true; this.s.toast(tx({ es: "Rompe la línea de visión, escóndete o hazle ir a otro ruido", en: "Break line of sight, hide, or draw him to another noise" })); } }
    else if (pasa === "vuelve") this.cura(d, this.vida * Math.max(0.6, 1 - 0.1 * h.heridas));
    else if (pasa === "abre" && this.en && !this.mov) { gateSound("slam", 2); this.s.dana(24); this.sal(true); }
    else if (pasa === "apaga") for (const r of this.recs) if (r.t > 0 && hipo(r.r.x - x, r.r.z - z) < 2.6) { r.t = 0; gateSound("bolt", hipo(r.r.x - yo.x, r.r.z - yo.z)); }
    // Hacia dónde anda y a qué distancia se planta
    const ch = d.chase, v = h.velocidad; if (h.modo === "ataca" && ve) { ch.target = () => V.copy(yo).add(O); ch.range = this.alcance; ch.speed = this.s.n.caza!.vel[2]; }
    else if (v > 0 && (h.pausa === 0 || h.modo === "ataca")) {
      ch.target = () => this.paso; ch.range = 0.12; ch.speed = v; const llega = hipo(this.paso.x - c.x, this.paso.z - c.z) < 0.45; if ((this.tRuta -= dt) <= 0 || llega) { this.tRuta = 0.35; const s = this.s.red.siguiente({ x, y: c.y, z }, h.meta, this.s.pasa); this.paso.set((s?.x ?? h.meta.x) + O.x, c.y, (s?.z ?? h.meta.z) + O.z); }
    } else { const g = this.reloj * 0.9; this.mira.set(c.x + Math.sin(a + Math.sin(g) * 0.9) * 2, c.y, c.z + Math.cos(a + Math.sin(g) * 0.9) * 2); ch.target = () => this.mira; ch.range = 2.9; this.tRuta = 0; }
    this.alumbra(d, x, c.y, z);
  }
  /** Altura de tus ojos: agachado detrás de algo no se te ve. */
  ojos = 1.6;
  private alumbra(d: Dummy, x: number, y: number, z: number) {
    const u = this.s.m.taller.c, { O } = this.s, a = d.group.rotation.y, s = Math.sin(a), c = Math.cos(a), lx = x + c * 0.21 + s * 0.24, lz = z - s * 0.21 + c * 0.24, ly = y + 1.52, si = this.caza!.modo !== "quieto"; this.lampara!.visible = si;
    u.uFaro.value[0].set(lx + O.x, ly + O.y, lz + O.z, si ? 24 : 0); if (!si) return; const baja = -0.1; u.uFaroD.value[0].set(s * Math.cos(baja), Math.sin(baja), c * Math.cos(baja)); this.lampara!.rotation.x = -baja;
    // Hasta dónde llega el haz en cada dirección: un muro o una puerta cerrada lo cortan
    for (let i = 0; i < RAYOS; i++) { const b = a + (i / (RAYOS - 1) - 0.5) * 2 * MEDIO; let r = 0.3; const sx = Math.sin(b), sz = Math.cos(b); for (let q = 1; q <= 24; q += q < 6 ? 0.5 : 1) { if (!this.s.libre(lx, ly, lz, lx + sx * q, ly, lz + sz * q)) break; r = q; } u.uAbanico.value[i] += (r + 0.6 - u.uAbanico.value[i]) * (r + 0.6 < u.uAbanico.value[i] ? 1 : 0.35); }
  }

  // ---------- Roperos ----------
  /** El ropero o el botón que hay delante. */
  delante(x: number, y: number, z: number, fx: number, fz: number): { texto: string; usa: boolean; hacer?: () => void } | null {
    if (this.mov) return { texto: "", usa: false }; if (this.en) return { texto: tx({ es: "Salir", en: "Leave" }), usa: true, hacer: () => this.sal(false) };
    for (const r of this.roperos) { const dx = r.x - x, dz = r.z - z, d = hipo(dx, dz), al = -dx * Math.sin(r.giro) - dz * Math.cos(r.giro); if (Math.abs(r.y - y) > 0.8 || d > 1.75 || al < 0.4 || (dx * fx + dz * fz) / d < 0.5) continue; return { texto: tx({ es: "Esconderse", en: "Hide" }), usa: true, hacer: () => this.entra(r) }; }
    return null;
  }
  private entra(r: Ropero) { if (this.en || this.mov) return; this.en = r; this.mov = { t: 0, de: this.s.yo.clone(), sale: false, tira: false }; gateSound("bolt", 3); for (const c of r.cajas) c.b.set(LEJOS, LEJOS); }
  private sal(tira: boolean) { if (!this.en || this.mov) return; this.mov = { t: 0, de: this.s.yo.clone(), sale: true, tira }; gateSound("bolt", 3); for (const c of this.en.cajas) c.b.set(LEJOS, LEJOS); }
  private esconde(dt: number, p: THREE.Vector3) {
    const { O } = this.s, r = this.en;
    if (r) {
      const s = Math.sin(r.giro), c = Math.cos(r.giro), cx = r.x + s * CENTRO, cz = r.z + c * CENTRO, m = this.mov;
      if (m) {
        m.t += dt; const dura = m.tira ? 0.3 : 0.62, k = suave(Math.max(0, Math.min(1, (m.t - (m.tira ? 0 : 0.16)) / (dura - 0.16)))), ax = m.sale ? r.x + s * SALE : cx, az = m.sale ? r.z + c * SALE : cz; r.quiere = 1;
        p.set(m.de.x + (ax - m.de.x) * k + O.x, r.y + O.y + 0.012, m.de.z + (az - m.de.z) * k + O.z); if (!m.sale) this.s.gira(Math.atan2(-s, -c), 1 - Math.exp(-dt * 9));
        if (m.t >= dura) { this.mov = null; r.quiere = 0; if (m.sale) { this.en = null; for (const q of r.cajas) q.b.copy(q.en); } else { const b = (x0: number, z0: number, x1: number, z1: number) => [new THREE.Vector3(x0, r.y - 0.1, z0).add(O), new THREE.Vector3(x1, r.y + 2.3, z1).add(O)] as const, w = 0.352; [b(cx - 1, cz - 1, cx - w, cz + 1), b(cx + w, cz - 1, cx + 1, cz + 1), b(cx - 1, cz - 1, cx + 1, cz - w), b(cx - 1, cz + w, cx + 1, cz + 1)].forEach((q, i) => r.cajas[i].b.set(q[0], q[1])); } }
      } else p.set(cx + O.x, r.y + O.y + 0.012, cz + O.z);
    }
    for (const q of this.roperos) if (q.k !== q.quiere) {
      q.k = q.quiere > q.k ? Math.min(1, q.k + dt / 0.2) : Math.max(0, q.k - dt / 0.3); if (!q.k) gateSound("bolt", 4); const a = q.hojas.geometry.attributes.position as THREE.BufferAttribute, w = suave(q.k) * 1.75, cs = Math.cos(w), sn = Math.sin(w), b = q.base;
      for (let i = 0; i < b.length; i += 3) { const l = b[i] < 0 ? -1 : 1, hx = l * 0.6, x = b[i] - hx, z = b[i + 2] - 0.465; a.setXYZ(i / 3, hx + x * cs - l * z * sn * -1, b[i + 1], 0.465 + z * cs - l * x * sn); } a.needsUpdate = true;
    }
  }

  // ---------- Reclamos ----------
  /** Enciende el que esté apagado y al revés. */
  toca(id: string) { const q = this.recs.find((r) => r.r.id === id); if (!q) return; for (const o of this.recs) if (o !== q) o.t = 0; q.t = q.t > 0 ? 0 : q.r.dura; this.tSuena = 0; }
  private suenan(dt: number) {
    const F = this.s.m.taller.c, { O, yo } = this.s; let alguno = false;
    for (const q of this.recs) {
      const si = q.t > 0, r = q.r; if (si) { q.t -= dt; this.s.guion.marcas.add(`rec:${r.id}`); } else this.s.guion.marcas.delete(`rec:${r.id}`); if (q.luz) q.luz.visible = si; if (!si) continue; alguno = true;
      const [nx, nz] = NORMAL[r.mira], t = this.reloj, corte = Math.floor(t * 1.3 + Math.sin(t * 0.7)), azar = Math.abs(Math.sin(corte * 12.9898) * 43758.5453) % 1, k = 0.55 + 0.45 * azar + 0.06 * Math.sin(t * 31);
      if (q.luz) { (q.luz.material as THREE.MeshBasicMaterial).color.setScalar(k * (0.92 + 0.12 * azar)); const im = (q.luz.material as THREE.MeshBasicMaterial).map!; if (Math.random() < 0.12) im.offset.x = Math.random() < 0.5 ? (Math.random() - 0.5) * 0.05 : 0; im.offset.y = Math.random() < 0.05 ? Math.random() * 0.12 : im.offset.y * 0.7; F.uFuegoC.value.set(0.5 + 0.25 * azar, 0.75, 1); F.uFuego.value.set(r.x + nx * 0.5 + O.x, r.y + 0.95 + O.y, r.z + nz * 0.5 + O.z, 1.7 * k); }
      if ((this.tSuena -= dt) > 0) continue; const d = hipo(r.x - yo.x, r.z - yo.z, (r.y - yo.y) * 2), v = Math.min(1, 5 / Math.max(2, d)); this.oye(r.x + nx * 1.3, r.y, r.z + nz * 1.3, r.r, r.id);
      try { const a = audio(), ahora = a.currentTime; if (r.tipo === "monitor") { this.tSuena = 0.16 + Math.random() * 0.2; const f = 260 + Math.random() * 520; resuena(a, cueOut(), f, f * (0.75 + Math.random() * 0.5), ahora, 0.13 + Math.random() * 0.16, 0.16 * v, 4); } else { this.tSuena = 0.42; resuena(a, cueOut(), 74, 52, ahora, 0.3, 0.5 * v, 5); resuena(a, cueOut(), 420, 380, ahora + 0.1, 0.24, 0.07 * v, 6); } } catch { this.tSuena = 0.4; }
    }
    if (!alguno && this.recs.length && !this.s.n.vagonetas) F.uFuego.value.w = 0;
  }

  // ---------- La persona ----------
  private saca(dt: number) {
    const q = this.preso; if (!q) return; const { O, guion, red } = this.s, d = q.d, p = d.group.position;
    if (q.fase === 0) { if (!guion.marcas.has(q.r.libre)) return; q.fase = 1; q.ruta.copy(p); const t: NonNullable<Dummy["chase"]> = { target: () => q.ruta, speed: 4.3, range: 0.15, damage: 0, interval: 9, cd: 9, onAttack: () => undefined }; d.chase = t; d.needsLos = false; d.mayFire = () => false; (d as unknown as { toCore: boolean }).toCore = true; }
    if (q.fase !== 1) return; const [hx, hy, hz] = q.r.hasta, x = p.x - O.x, z = p.z - O.z; if (hipo(hx - x, hz - z) < 0.6 && Math.abs(hy - p.y) < 1) { q.fase = 2; d.chase = null; return; }
    if ((q.t -= dt) <= 0 || hipo(q.ruta.x - p.x, q.ruta.z - p.z) < 0.45) { q.t = 0.4; const s = red.siguiente({ x, y: p.y, z }, { x: hx, y: hy, z: hz }, this.s.pasa); q.ruta.set((s?.x ?? hx) + O.x, p.y, (s?.z ?? hz) + O.z); }
  }
  /** Justo antes de pintar: de rodillas y con las manos a la espalda (la animación normal ya ha pasado). */
  posa() {
    const q = this.preso; if (!q || q.fase !== 0 || !q.d.group.visible) return; const rig = (q.d as unknown as { model?: { rig: Map<string, THREE.Object3D> } }).model?.rig; if (!rig) return; const pon = (n: string, x: number, y = 0, z = 0) => { const o = rig.get(n); if (o) o.rotation.set(x, y, z); };
    // (el torso va girado un cuarto: ahí «adelante» es el eje z y «hacia dentro», el x)
    for (const l of ["izq", "der"]) { const s = l === "izq" ? 1 : -1; pon(`mov_muslo_${l}`, -0.12); pon(`mov_espinilla_${l}`, 1.62); pon(`mov_brazo_${l}`, s * -0.1, 0, -0.5); pon(`mov_antebrazo_${l}`, s * -1.05, 0, -0.25); }
    for (const [n, a] of [["mov_torso", -0.13], ["mov_cabeza", -0.4]] as const) { const o = rig.get(n); if (!o) continue; const b = (o.userData.quieto ??= o.quaternion.clone()) as THREE.Quaternion; o.quaternion.copy(b).multiply(GIRO.setFromAxisAngle(EZ, a)); }
    const y = q.d.group.position.y; q.d.group.position.y = y - 0.47; q.d.group.updateMatrixWorld(true); q.d.group.position.y = y;
  }

  update(dt: number, p: THREE.Vector3) {
    this.reloj += dt; const { yo, run } = this.s; if (this.roperos.length) this.esconde(dt, p); if (this.recs.length) this.suenan(dt); this.saca(dt);
    if (this.d) { // Lo que haces tú y se oye
      if (run.shots !== this.tiros) { this.tiros = run.shots; this.oye(yo.x, yo.y, yo.z, 42); if (this.en) this.caza!.visto = { x: yo.x, y: yo.y, z: yo.z }; }
      const v = hipo(yo.x - this.antes.x, yo.z - this.antes.z) / Math.max(dt, 1e-3); this.antes.copy(yo); if ((this.tRuido -= dt) <= 0 && v < 30 && !this.en) { if (v > 5.4) { this.oye(yo.x, yo.y, yo.z, 11); this.tRuido = 0.4; } else if (v > 3.2) { this.oye(yo.x, yo.y, yo.z, 3.6); this.tRuido = 0.4; } }
      this.sigue(dt);
    }
  }
}
export type { Cazador };
