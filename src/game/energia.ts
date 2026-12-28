// Rayos de energía (28/12, petición del usuario): ocupan la ranura de granadas y se lanzan con el mismo botón. Todos piden
// una carga corta en la palma antes de salir, así que ni son instantáneos ni se pueden encadenar.
//   ebeam   onda de energía: cabeza redonda y cuerpo grueso que atraviesa todo hasta la pared, donde estalla
//   espread onda de dispersión: ocho haces finos en abanico, como una escopeta
//   orb     esfera de energía (el proyectil vive en gadgetfx.ts; aquí, solo su carga)
//   epulse  onda de choque: la palma se abre hacia el enemigo y el aire golpea a corta distancia (un cuerpo a cuerpo mejorado)
//   estream onda continua: sin cargas; gasta un medidor mientras se mantiene el botón
//   eblade  hoja de energía: una media luna que corta a todos los que cruza
import * as THREE from "three";
import { animeFx, sueloBajo } from "./animefx";
import type { Dummy } from "./dummies";
import { isEnergy, type EnergyKind } from "./energiakinds";
import { GRENADE_KINDS, type GrenadeSpec } from "./grenades";
import { FiloMano, HazEnergia, HojaEnergia, OndaAire } from "./ondafx";
import { ESFERA } from "./gadgets";
import { segmentBlocked } from "./projblock";

export { ENERGY_KINDS, isEnergy, type EnergyKind } from "./energiakinds";
/**
 * Números de cada rayo. `ritmo`: velocidad del gesto (la carga dura `CARGA_GESTO / ritmo` segundos). `r`: radio de la
 * bola que se junta en la palma. El daño, el radio y la recarga están en GRENADE_KINDS.
 */
export const ENERGIA: Record<EnergyKind, { ritmo: number; r: number }> = {
  ebeam: { ritmo: 0.85, r: 0.085 }, espread: { ritmo: 1.1, r: 0.06 }, orb: { ritmo: 1, r: 0.08 }, epulse: { ritmo: 1.75, r: 0 }, estream: { ritmo: 1.1, r: 0.06 }, eblade: { ritmo: 1, r: 0.05 },
};
/** Rayo: segundos que dura, alcance, medio grosor y parte del daño que pone el estallido final. */
export const RAYO = { dur: 1.15, alcance: 60, vel: 62, r: 0.62, golpes: 6, final: 0.35 } as const;
/** Ocho haces: velocidad a la que se alargan, alcance, apertura, grosor de lo que tocan, medio grosor a la vista y segundos que duran. */
export const DISPERSION = { n: 8, vel: 130, alcance: 26, abre: 0.23, r: 0.22, grueso: 0.042, dur: 0.44 } as const;
/** Onda de choque: medio ángulo del cono (coseno), empuje y segundos de aturdido. */
export const CHOQUE = { cono: 0.35, empuje: 9, aturde: 1.1 } as const;
export const CONTINUA = { alcance: 34, r: 0.27, cada: 0.1 } as const;
export const HOJA = { vel: 28, alcance: 42, ancho: 1.7, giro: -0.32 } as const;

export interface EnergiaHooks {
  enemies(): Dummy[];
  onHit(d: Dummy, at: THREE.Vector3, dmg: number, element: "electrico" | "explosive" | "cortante" | null): void;
  view(): { eye: THREE.Vector3; dir: THREE.Vector3 };
  /** Punto del mundo que se ve en la palma. */ mano(): THREE.Vector3;
  pies(): THREE.Vector3;
  tiembla?(k: number): void;
  /** Tirón de cámara (grados de campo de visión). */ tiron?(fov: number): void;
  destello?(k: number, color: number): void;
  /** Rompe lo rompible a `r` metros. */ rompe?(at: THREE.Vector3, r: number): void;
  /** Dobla la imagen en un anillo desde ese punto. */ lente?(p: THREE.Vector3): void;
  suena?(que: "choque", p: THREE.Vector3): void;
  /** Canto de la mano y punta del filo (espacio de la cámara) y la matriz de la cámara. */ filo?(): { a: THREE.Vector3; b: THREE.Vector3; cam: THREE.Matrix4 };
  /** Lanza la esfera (la lleva gadgetfx.ts); `carga`: 0-1, lo que se ha mantenido el botón. */ esfera?(g: GrenadeSpec, carga: number): boolean;
}
interface Haz { h: HazEnergia; u: THREE.Vector3; largo: number; tope: number; t: number; dmg: number }
interface Hoja { m: HojaEnergia; p: THREE.Vector3; v: THREE.Vector3; ini: THREE.Vector3; t: number; dmg: number; dados: Set<Dummy>; eje: THREE.Vector3 }

/** Distancia de `p` al segmento a→b y cuánto ha avanzado por él (0–1). */
export function aSegmento(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): { d: number; t: number } {
  const ab = b.clone().sub(a), t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()), 0, 1);
  return { d: a.clone().addScaledVector(ab, t).distanceTo(p), t };
}
/** Color del aire que se comprime. */ const AIRE = 0xdfeaf0;
const cuerpo = (d: Dummy) => 0.42 * (d.kind.scale ?? 1);

export class EnergiaFx {
  /** Lo que se está cargando o soltando ahora mismo. */
  private ahora: { g: GrenadeSpec; kind: EnergyKind; t: number; fuera: boolean; gasta: () => boolean; /** Segundos de más con el botón pulsado (esfera). */ mas: number } | null = null;
  private aguantando = false;
  /** ¿Espera la palma con la esfera creciendo? (la mano no la suelta mientras) */ get aguanta() { return this.aguantando; }
  private rayo: { h: HazEnergia; g: GrenadeSpec; t: number; golpe: number; frente: number; choco: boolean; dados: number } | null = null;
  private chorro: { h: HazEnergia; g: GrenadeSpec; t: number; golpe: number; fin: number } | null = null;
  private haces: Haz[] = []; private aire: OndaAire[] = []; private filo: { m: FiloMano; t: number; suelto: number } | null = null; private hojas: Hoja[] = [];
  constructor(private scene: THREE.Scene, private hooks: EnergiaHooks) {}
  private get fx() { return animeFx(this.scene); }
  private vivos() { return this.hooks.enemies().filter((d) => d.alive && d.group.visible); }

  /** ¿Está la mano ocupada (cargando, con el rayo saliendo o con la onda continua)? */
  get ocupada() { return !!this.ahora || !!this.rayo || !!this.chorro; }
  /** ¿Debe quedarse la palma delante? */
  get sostiene() { return !!this.rayo || this.haces.length > 0 || (!!this.chorro && this.chorro.fin < 0); }
  /** Empieza a juntar energía. `gasta` cobra la carga en el momento de salir. */
  carga(g: GrenadeSpec, gasta: () => boolean): boolean {
    if (this.ocupada || !isEnergy(g.kind)) return false; this.ahora = { g, kind: g.kind, t: 0, fuera: false, gasta, mas: 0 }; return true;
  }
  /** La mano llega delante: sale lo cargado. */
  suelta() {
    const a = this.ahora; if (!a || a.fuera) return; this.ahora = null; if (!a.gasta()) return;
    const { g } = a, H = this.hooks, F = this.fx, c = GRENADE_KINDS[a.kind].color, m = H.mano(), { eye, dir } = H.view();
    if (a.kind !== "epulse") F.impacto(m, c, a.kind === "eblade" || a.kind === "espread" ? 0.14 : 0.3, 0.1);
    if (a.kind === "ebeam") {
      this.rayo = { h: new HazEnergia(this.scene, c, RAYO.r), g, t: 0, golpe: 0, frente: 0, choco: false, dados: 0 };
      const pie = H.pies(); for (let i = 0; i < 10; i++) F.humo(pie.clone().add(new THREE.Vector3(Math.cos(i * 0.63) * 1.6, 0.2, Math.sin(i * 0.63) * 1.6)), 0.6, 0.9, 0x9098a0, 0.7, 0.3); F.anillo(pie.clone().setY(sueloBajo(pie) + 0.06), c, 4.5, 0.45); F.lineas(m.clone().addScaledVector(dir, 2.6), c, 1.6, 18); H.tiembla?.(0.45); H.tiron?.(9); H.destello?.(0.22, c);
    } else if (a.kind === "espread") {
      const x = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), y = new THREE.Vector3().crossVectors(x, dir);
      for (let i = 0; i < DISPERSION.n; i++) {
        // (un anillo de siete y una en el centro: se abre parejo, sin huecos al azar)
        const an = (i / (DISPERSION.n - 1)) * Math.PI * 2 + 0.3, q = i === DISPERSION.n - 1 ? 0 : DISPERSION.abre * (0.8 + 0.2 * Math.random()), v = this.haciaLaMira(m, eye, dir.clone().addScaledVector(x, Math.cos(an) * q).addScaledVector(y, Math.sin(an) * q * 0.72).normalize(), 14);
        this.haces.push({ h: new HazEnergia(this.scene, c, DISPERSION.grueso * 3.4, 1.6), u: v, largo: 0.3, tope: DISPERSION.alcance, t: 0, dmg: g.damage / DISPERSION.n });
      }
      F.lineas(m.clone().addScaledVector(dir, 1.8), c, 1.1, 10); H.tiembla?.(0.28); H.tiron?.(5);
    } else if (a.kind === "epulse") this.choque(g, m, eye, dir);
    else if (a.kind === "estream") this.chorro = { h: new HazEnergia(this.scene, c, 0.42, 1.7), g, t: 0, golpe: 0, fin: -1 };
    else if (a.kind === "eblade") {
      const v = this.haciaLaMira(m, eye, dir, 30); this.hojas.push({ m: new HojaEnergia(this.scene, c, HOJA.ancho), p: eye.clone().addScaledVector(dir, 1.1).lerp(m, 0.35), ini: m.clone(), v: v.multiplyScalar(HOJA.vel), t: 0, dmg: g.damage, dados: new Set(), eje: new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().applyAxisAngle(dir, HOJA.giro) });
      F.lineas(m.clone().addScaledVector(dir, 1.6), c, 0.9, 10); H.tiembla?.(0.2); H.tiron?.(4);
    } else H.esfera?.(g, Math.min(1, a.mas / ESFERA.carga));
  }
  /** Dirección desde la mano hasta lo que hay en la mira (`d` metros o la primera pared). */
  private haciaLaMira(m: THREE.Vector3, eye: THREE.Vector3, dir: THREE.Vector3, d: number) { const lejos = eye.clone().addScaledVector(dir, d); return (segmentBlocked(eye, lejos) ?? lejos).clone().sub(m).normalize(); }

  private choque(g: GrenadeSpec, m: THREE.Vector3, eye: THREE.Vector3, dir: THREE.Vector3) {
    const F = this.fx, H = this.hooks, pie = H.pies(), n = g.radius, frente = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    // Aire comprimido, sin color: dos frentes casi transparentes, la imagen que se dobla y el polvo que levanta del suelo
    this.aire.push(new OndaAire(this.scene, m.clone(), dir.clone(), n)); F.luego(0.055, () => this.aire.push(new OndaAire(this.scene, m.clone(), dir.clone(), n * 0.75, 0.24))); H.lente?.(m.clone().addScaledVector(dir, 1.2)); H.suena?.("choque", m);
    F.lineas(m.clone().addScaledVector(dir, 1), AIRE, 1.1, 9); for (let i = 0; i < 7; i++) F.humo(pie.clone().addScaledVector(frente, 1 + i * n * 0.13).add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5)).setY(sueloBajo(pie) + 0.15), 0.45 + i * 0.06, 1, 0x9098a0, 0.55, 0.25);
    H.tiembla?.(0.38); H.tiron?.(6); H.rompe?.(eye.clone().addScaledVector(dir, 1.8), 1.8);
    for (const d of this.vivos()) {
      const v = d.center.sub(eye), l = v.length(), cerca = Math.max(0, l - cuerpo(d)); if (cerca > n || (l > 1.2 && v.dot(dir) / l < CHOQUE.cono) || segmentBlocked(eye, d.center)) continue;
      H.onHit(d, d.center, g.damage * (cerca < n * 0.45 ? 1 : 1 - 0.55 * (cerca / n - 0.45) / 0.55), null); d.push(new THREE.Vector3(v.x, 0, v.z).normalize(), CHOQUE.empuje); d.slow(CHOQUE.aturde, 0.15); F.impacto(d.center, AIRE, 0.45, 0.1); F.lineas(d.center, AIRE, 0.7, 6); F.humo(d.center, 0.4, 1, 0x9098a0, 0.4, 0.25);
    }
  }

  /** `sigue`: el botón continúa pulsado; `queda`: medidor de 0 a 1; `consume`: gasta esa parte del medidor. */
  update(dt: number, sigue = false, queda = 0, consume: (n: number) => void = () => {}) {
    if (dt <= 0) return; const F = this.fx, H = this.hooks;
    const a = this.ahora;
    if (a) {
      a.t += dt; this.aguantando = a.kind === "orb" && sigue; /* (cargada del todo, espera a que sueltes) */ if (a.kind === "orb" && a.t * ENERGIA.orb.ritmo > 0.42 && sigue) { a.mas += dt; H.tiembla?.(0.05 * Math.min(1, a.mas / ESFERA.carga)); } const mas = Math.min(1, a.mas / ESFERA.carga), e = ENERGIA[a.kind], c = GRENADE_KINDS[a.kind].color, k = Math.min(1, a.t * e.ritmo / 0.5), m = H.mano();
      if (a.kind === "epulse") { /* (aire: no se junta ninguna bola) */ }
      else if (a.kind === "eblade") { F.converge(m, c, 0.3, 0.6 * k, dt); if (H.filo) this.filo ??= { m: new FiloMano(this.scene, c), t: 0, suelto: -1 }; }
      else { const onda = a.kind !== "orb"; F.esfera(m, c, e.r * (0.25 + 0.75 * k) * (1 + 0.75 * mas), dt, onda ? 0 : 1 + 2 * k); F.converge(m, c, 0.34 + 0.2 * k, k, dt, !onda); if (!onda && Math.random() < dt * 14 * k) F.descarga(m, c, 0.12, 1); }
      if (a.kind === "ebeam") { F.carga(H.pies(), c, 0.3 * k, dt, 1.5); H.tiembla?.(0.05 * k); }
      if (a.t > 2.5 + a.mas) this.ahora = null; // (el gesto se perdió por el camino: no se queda la bola en la mano)
    }
    else this.aguantando = false;
    this.mueveRayo(dt); this.mueveChorro(dt, sigue, queda, consume); this.mueveHaces(dt); this.mueveHojas(dt); this.mueveFilo(dt); this.aire = this.aire.filter((o) => { if (o.update(dt)) return true; o.dispose(); return false; });
  }
  /** El filo crece en la mano mientras se arma el corte, deja estela al cortar y se apaga cuando la hoja ya vuela. */
  private mueveFilo(dt: number) {
    const L = this.filo; if (!L) return; L.t += dt; if (!this.ahora && L.suelto < 0) L.suelto = 0; if (L.suelto >= 0) L.suelto += dt; const q = this.hooks.filo?.();
    if (q && L.suelto < 0.13) { L.m.pon(q.cam, q.a, q.b, Math.min(1, Math.max(0, (L.t - 0.08) / 0.24)) * (L.suelto > 0 ? 1 - 0.5 * L.suelto / 0.13 : 1), L.t > 0.3, dt); return; }
    if (!L.m.apaga(dt)) { L.m.dispose(); this.filo = null; }
  }
  private mueveRayo(dt: number) {
    const R = this.rayo; if (!R) return; const F = this.fx, H = this.hooks, c = GRENADE_KINDS.ebeam.color; R.t += dt; if (R.t >= RAYO.dur) { R.h.dispose(); this.rayo = null; return; }
    const m = H.mano(), { eye, dir } = H.view(), lejos = eye.clone().addScaledVector(dir, RAYO.alcance), pared = segmentBlocked(eye, lejos), meta = (pared ?? lejos).clone(), largo = m.distanceTo(meta); R.frente = Math.min(largo, R.frente + RAYO.vel * dt);
    const fin = m.clone().lerp(meta, R.frente / largo), k = Math.min(1, R.t / 0.06) * Math.min(1, (RAYO.dur - R.t) / 0.2);
    R.h.pon(m, fin, k, dt); F.esfera(m, c, 0.04 * k, dt, 0); if (Math.random() < dt * 14) F.impacto(m, c, 0.1 * k, 0.08); H.tiembla?.(0.12 * k);
    if (R.frente < largo) { if (R.frente > 5 && Math.random() < dt * 30) F.humo(fin.clone().setY(sueloBajo(fin) + 0.1), 0.5, 1, 0x9098a0, 0.6, 0.25); } // (la cabeza va en la propia onda; el suelo se levanta a su paso)
    else if (!R.choco) { R.choco = true; if (pared) { F.explosion(fin, c, 3.4, { rayos: false, fuerza: 1.3 }); F.onda(fin.clone().setY(sueloBajo(fin)), c, 5, "energia"); H.tiembla?.(0.4); H.rompe?.(fin, 2.2); this.estalla(fin, R.g.damage * RAYO.final, R.g.radius); } }
    else if (pared && Math.random() < dt * 26) { F.impacto(fin, c, 1.1, 0.1); F.lineas(fin, c, 1, 5); }
    // Daño repartido en golpes mientras pasa: quien se queda dentro lo come entero
    R.golpe -= dt; if (R.golpe > 0 || R.dados >= RAYO.golpes) return; R.dados++; R.golpe += (RAYO.dur - 0.12) / RAYO.golpes;
    for (const d of this.vivos()) { const s = aSegmento(d.center, m, fin); if (s.d > RAYO.r + cuerpo(d)) continue; H.onHit(d, d.center, R.g.damage / RAYO.golpes, "electrico"); d.push(dir.clone().setY(0).normalize(), 1.6); d.slow(0.25, 0.3); F.impacto(d.center, c, 0.6, 0.1); }
  }
  private estalla(at: THREE.Vector3, dmg: number, r: number) {
    const ojo = at.clone().addScaledVector(this.hooks.view().dir, -0.3); // (un poco antes de la pared, para que no la atraviese el daño)
    for (const d of this.vivos()) { const l = Math.max(0, d.center.distanceTo(at) - cuerpo(d)); if (l < r && !segmentBlocked(ojo, d.center)) { this.hooks.onHit(d, d.center, dmg * (1 - 0.6 * l / r), "electrico"); d.push(d.center.sub(at).setY(0).normalize(), 2.4); } }
  }
  private mueveChorro(dt: number, sigue: boolean, queda: number, consume: (n: number) => void) {
    const C = this.chorro; if (!C) return; const F = this.fx, H = this.hooks, c = GRENADE_KINDS.estream.color; C.t += dt;
    if (C.fin < 0 && (!sigue || queda <= 0)) C.fin = 0; if (C.fin >= 0 && (C.fin += dt) > 0.18) { C.h.dispose(); this.chorro = null; return; }
    const m = H.mano(), { eye, dir } = H.view(), lejos = eye.clone().addScaledVector(dir, CONTINUA.alcance), pared = segmentBlocked(eye, lejos), meta = pared ?? lejos, l = m.distanceTo(meta), fin = m.clone().lerp(meta, Math.min(1, C.t * 48 / l)), k = Math.min(1, C.t / 0.1) * (C.fin < 0 ? 1 : 1 - C.fin / 0.18);
    C.h.pon(m, fin, k * (0.93 + 0.07 * Math.sin(C.t * 40)), dt); F.esfera(m, c, 0.032 * k, dt, 0); H.tiembla?.(0.05 * k);
    if (Math.random() < dt * 22) { F.impacto(fin, c, 0.6, 0.1); F.lineas(fin, c, 0.7, 4); } if (pared && Math.random() < dt * 4) { F.explosion(fin, c, 0.9, { humo: false, rayos: false }); H.rompe?.(fin, 0.8); }
    if (C.fin >= 0) return; consume(dt / Math.max(0.5, C.g.fuse));
    C.golpe -= dt; if (C.golpe > 0) return; C.golpe += CONTINUA.cada;
    // (se para en el primero que toca: es un chorro, no el rayo que atraviesa)
    const v = this.vivos().map((d) => ({ d, s: aSegmento(d.center, m, fin) })).filter((x) => x.s.d < CONTINUA.r + cuerpo(x.d)).sort((x, y) => x.s.t - y.s.t)[0];
    if (v) { H.onHit(v.d, v.d.center, C.g.damage * CONTINUA.cada, "electrico"); v.d.slow(0.2, 0.55); F.impacto(v.d.center, c, 0.45, 0.1); if (Math.random() < 0.5) F.lineas(v.d.center, c, 0.5, 4); }
  }
  private mueveHaces(dt: number) {
    if (!this.haces.length) return; const F = this.fx, H = this.hooks, c = GRENADE_KINDS.espread.color, m = H.mano();
    this.haces = this.haces.filter((q) => {
      q.t += dt; if (q.t >= DISPERSION.dur) { q.h.dispose(); return false; }
      if (q.largo < q.tope) { // la punta avanza hasta lo primero que toca; ahí se clava
        const antes = m.clone().addScaledVector(q.u, q.largo); q.largo = Math.min(q.tope, q.largo + DISPERSION.vel * dt); const fin = m.clone().addScaledVector(q.u, q.largo), pared = segmentBlocked(antes, fin), meta = pared ?? fin;
        const d = this.vivos().map((x) => ({ x, s: aSegmento(x.center, antes, meta) })).filter((x) => x.s.d < DISPERSION.r + cuerpo(x.x)).sort((x, y) => x.s.t - y.s.t)[0];
        if (d) { const p = d.x.center; q.tope = q.largo = Math.max(0.3, p.distanceTo(m)); H.onHit(d.x, p, q.dmg, "electrico"); d.x.push(q.u.clone().setY(0).normalize(), 0.8); F.impacto(p, c, 0.5); F.lineas(p, c, 0.6, 5); }
        else if (pared) { q.tope = q.largo = Math.max(0.3, pared.distanceTo(m)); F.explosion(pared, c, 0.6, { humo: false, rayos: false }); H.rompe?.(pared, 0.5); }
      } else if (q.tope < DISPERSION.alcance && Math.random() < dt * 18) F.impacto(m.clone().addScaledVector(q.u, q.tope), c, 0.35, 0.08);
      q.h.pon(m, m.clone().addScaledVector(q.u, q.largo), Math.min(1, q.t / 0.04) * Math.min(1, (DISPERSION.dur - q.t) / 0.16), dt); return true;
    });
  }
  private mueveHojas(dt: number) {
    const F = this.fx, H = this.hooks, c = GRENADE_KINDS.eblade.color;
    this.hojas = this.hojas.filter((h) => {
      const antes = h.p.clone(); h.t += dt; h.p.addScaledVector(h.v, dt); const u = h.v.clone().normalize(), s = HOJA.vel * h.t, crece = Math.min(1, 0.55 + h.t * 6), k = Math.min(1, (HOJA.alcance - s) / 8), pared = segmentBlocked(antes, h.p), med = HOJA.ancho * crece;
      h.m.pon(h.p, u, HOJA.giro, Math.max(0, k), crece, dt);
      for (const l of [-0.9, -0.45, 0.45, 0.9]) if (s > 4 && Math.random() < dt * 40) F.dardo(h.p.clone().addScaledVector(h.eje, l * med).addScaledVector(u, -0.5), u, c, 0.9, 0.05);
      if (Math.random() < dt * 14) F.descarga(h.p.clone().addScaledVector(h.eje, (Math.random() * 2 - 1) * med), c, 0.3, 1);
      for (const d of this.vivos()) {
        if (h.dados.has(d)) continue; const v = d.center.sub(antes), av = v.dot(u), paso = HOJA.vel * dt + 0.6; if (av < -0.4 || av > paso) continue; const p = v.addScaledVector(u, -av), lado = Math.abs(p.dot(h.eje)), alto = Math.sqrt(Math.max(0, p.lengthSq() - lado * lado));
        if (lado > med + cuerpo(d) || alto > 1.05 * (d.kind.scale ?? 1)) continue; h.dados.add(d); H.onHit(d, d.center, h.dmg, "cortante"); d.push(u.clone().setY(0).normalize(), 1.4); F.impacto(d.center, c, 0.9); F.haz(d.center.addScaledVector(h.eje, -1), d.center.addScaledVector(h.eje, 1), c, 0.07, 0.2, 0.9);
      }
      if (pared) { F.explosion(pared, c, 1.5, { humo: false, rayos: true }); F.haz(pared.clone().addScaledVector(h.eje, -med), pared.clone().addScaledVector(h.eje, med), c, 0.09, 0.45); H.rompe?.(pared, 1.4); }
      if (pared || s >= HOJA.alcance) { h.m.dispose(); return false; } return true;
    });
  }
  /** Corta todo (muerte, cambio de zona, menú de salida). */
  clear() { this.ahora = null; this.aguantando = false; this.rayo?.h.dispose(); this.rayo = null; this.chorro?.h.dispose(); this.chorro = null; for (const h of this.hojas) h.m.dispose(); this.hojas = []; for (const q of this.haces) q.h.dispose(); this.haces = []; for (const o of this.aire) o.dispose(); this.aire = []; this.filo?.m.dispose(); this.filo = null; }
  get enVuelo() { return this.haces.length + this.hojas.length; }
}
