import * as THREE from "three";
import { animeFx } from "./animefx";

/**
 * Muerte de los jefes, por fases y solo de imagen (no hace daño a nadie): el mundo se frena un instante, le revientan piezas
 * por el cuerpo, cae con su peso y, si es una máquina, acaba estallando en el suelo. El tiempo es el del cuerpo: si el cuerpo
 * va despacio (o parado), la muerte también.
 */
type TipoMuerte = "maquina" | "nucleo" | "blindado" | "propia";
/** `propia`: los jefes de `bossfight.ts` ya llevan su estallido al morir; aquí solo se les añade el peso de la caída. */
export function tipoMuerte(key: string): TipoMuerte { return key === "mech" || key === "jefe_fundidor" ? "maquina" : key === "core" ? "nucleo" /* (el Archivista se deshace en descargas) */ : /^(carrion|butcher|overcharge|polymorph)$/.test(key) ? "propia" : "blindado"; }

interface PasoMuerte { t: number; que: "pieza" | "arco" | "caida" | "final" }
export function guionMuerte(tipo: TipoMuerte): PasoMuerte[] {
  if (tipo === "maquina") return [0, 0.16, 0.3, 0.46, 0.58, 0.72].map((t): PasoMuerte => ({ t, que: "pieza" })).concat([{ t: 0.82, que: "caida" }, { t: 1.3, que: "final" }]);
  if (tipo === "nucleo") return [0, 0.14, 0.3, 0.44, 0.56, 0.66].map((t): PasoMuerte => ({ t, que: "arco" })).concat([{ t: 0.8, que: "final" }]);
  if (tipo === "propia") return [{ t: 0.7, que: "caida" }];
  return [0, 0.12, 0.26, 0.42].map((t): PasoMuerte => ({ t, que: "arco" })).concat([{ t: 0.6, que: "caida" }]);
}
/** Cuánto corre el mundo de los enemigos tras matar a un jefe (`t` en segundos reales): casi parado, y vuelve solo. */
export const FRENO = { dura: 0.9, min: 0.22 };
export function frenoMuerte(t: number) { if (t < 0 || t >= FRENO.dura) return 1; const k = Math.max(0, (t - 0.35) / (FRENO.dura - 0.35)); return FRENO.min + (1 - FRENO.min) * k * k * (3 - 2 * k); }

interface Cuerpo { alive: boolean; center: THREE.Vector3; group: THREE.Object3D; kind: { key: string; scale?: number; top?: number } }
interface Muerte { d: Cuerpo; tipo: TipoMuerte; pasos: PasoMuerte[]; t: number; alto: number; suelo: number; at: THREE.Vector3 }

export class MuerteJefes {
  private vivas: Muerte[] = []; private freno = -1; private vistos = new WeakSet<Cuerpo>();
  constructor(private scene: THREE.Scene, private ojo: () => THREE.Vector3, private golpe: (k: number) => void) {}
  get activa() { return this.vivas.length > 0; }
  /** Ritmo del mundo de los enemigos en este fotograma. */
  get ritmo() { return this.freno < 0 ? 1 : frenoMuerte(this.freno); }
  /** Cada fotograma con cada jefe: arranca su muerte en cuanto cae, lo mate lo que lo mate (disparo, fuego, súper, caída). */
  mira(d: Cuerpo) { if (d.alive) this.vistos.delete(d); else if (!this.vistos.has(d)) { this.vistos.add(d); this.empieza(d); } }
  empieza(d: Cuerpo) {
    const tipo = tipoMuerte(d.kind.key), g = d.group.getWorldPosition(new THREE.Vector3());
    this.vivas.push({ d, tipo, pasos: guionMuerte(tipo), t: 0, alto: (d.kind.top ?? 2) * (tipo === "maquina" || tipo === "nucleo" ? 1 : d.kind.scale ?? 1), suelo: g.y, at: d.center.clone() }); this.freno = 0; this.golpe(0.35);
  }
  /** `real`: segundos de reloj (frena el mundo); `cuerpo`: segundos del cuerpo, ya frenados. */
  update(real: number, cuerpo: number) {
    if (this.freno >= 0 && (this.freno += real) >= FRENO.dura) this.freno = -1;
    for (const m of this.vivas) { m.t += cuerpo; while (m.pasos.length && m.pasos[0].t <= m.t) this.paso(m, m.pasos.shift()!); if (m.tipo === "maquina" && m.t > 1.3 && m.t < 2.4) animeFx(this.scene).llamas(m.at.clone().setY(m.suelo + 0.15), 0xff8420, 0.9, cuerpo, 0.7); }
    this.vivas = this.vivas.filter((m) => m.pasos.length || (m.tipo === "maquina" && m.t < 2.4));
  }
  private paso(m: Muerte, p: PasoMuerte) {
    const F = animeFx(this.scene), az = (k: number) => (Math.random() * 2 - 1) * k, w = m.alto * 0.22, lejos = this.ojo().distanceTo(m.at);
    if (p.que === "pieza") {
      const at = m.at.clone().add(new THREE.Vector3(az(w), az(m.alto * 0.25) * (1 - p.t), az(w))); at.y = Math.max(m.suelo + 0.4, at.y - p.t * m.alto * 0.35);
      F.explosion(at, 0xff8420, Math.min(0.75 + Math.random() * 0.4, Math.max(0.4, lejos * 0.25)), { suelo: null, fuerza: 1.4 }); F.descarga(at, 0xffc070, 0.8, 3); this.golpe(0.12);
    } else if (p.que === "arco") { F.descarga(m.at, 0x6ac8ff, m.alto * 0.36, 7); F.impacto(m.at.clone().add(new THREE.Vector3(az(w), az(m.alto * 0.25), az(w))), 0x6ac8ff, 0.45); this.golpe(0.06); }
    else if (p.que === "caida") { F.onda(m.at.clone().setY(m.suelo), 0xb8a890, Math.min(1.9 * m.alto, 7), "polvo"); this.golpe(0.45); }
    else {
      // (cerca, el estallido se encoge: en primera persona taparía la pantalla entera)
      const r = Math.min(m.alto * 1.15, Math.max(1.5, lejos * 0.6)), at = m.tipo === "nucleo" ? m.at.clone() : m.at.clone().setY(m.suelo + 0.7);
      F.explosion(at, m.tipo === "nucleo" ? 0x4aa8ff : 0xff8420, r, { rayos: true, fuerza: 1.5 }); if (m.tipo === "maquina") F.luego(0.12, () => F.humo(at.clone().setY(at.y + 0.6), r * 0.6, 5, 0x504840, 2.4, 0.08)); this.golpe(0.6);
    }
  }
  reset() { this.vivas.length = 0; this.freno = -1; }
}
