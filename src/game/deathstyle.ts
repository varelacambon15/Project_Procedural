// Cómo reacciona y cómo cae un humanoide según DÓNDE le dan y CON QUÉ (datos puros, sin Three.js): lo leen la reacción
// de los vivos (`Dummy.react`), el ragdoll de Rapier (ragdoll.ts) y la caída ligera sin Rapier (softfall.ts). Nada de
// esto cambia daño, empujón ni aturdimiento: solo cómo se ve.
import type { Element } from "./dummies";

/** Con qué le han dado, a efectos de cómo se mueve el cuerpo. */
export type HitClass = "pistol" | "auto" | "revolver" | "shotgun" | "sniper" | "blast" | "blade" | "blunt" | "fire" | "shock";
/** Parte alcanzada (la zona «limb» del daño, separada en brazo y pierna). */
export type HitPart = "head" | "torso" | "arm" | "leg";

const BY_WEAPON: Record<string, HitClass> = {
  pistol: "pistol", revolver: "revolver", smg: "auto", rifle: "auto", bullpup: "auto", lmg: "auto",
  shotgun: "shotgun", sniper: "sniper", harpoon: "sniper", launcher: "blast", flamethrower: "fire",
};
/** Tipo de golpe a partir de lo que ya llega al impacto: arma en la mano, elemento y si es cuerpo a cuerpo. */
export function hitClass(o: { weapon?: string | null; element?: Element; melee?: boolean }): HitClass {
  if (o.element === "explosive") return "blast";
  if (o.element === "fuego") return "fire";
  if (o.element === "electrico") return "shock";
  if (o.element === "cortante") return "blade";
  if (o.melee) return "blunt";
  return BY_WEAPON[o.weapon ?? ""] ?? "auto";
}

/** Reacción de los vivos: multiplicadores sobre los muelles de siempre y pose añadida por la parte alcanzada. */
export interface FlinchStyle {
  /** cuánto se dobla el torso, cuánto gira y cuánto se encoge */ bend: number; twist: number; dip: number;
  /** latigazo de la cabeza (rad con un tiro a la cabeza), brazo que se va atrás (0..1) y rodilla que cede (0..1) */ snap: number; arm: number; knee: number;
  /** segundos que tarda en recomponerse el brazo o la pierna alcanzados */ hold: number;
}
export const FLINCH: Record<HitClass, FlinchStyle> = {
  pistol: { bend: 0.9, twist: 1, dip: 0.8, snap: 0.3, arm: 0.6, knee: 0.55, hold: 0.42 },
  auto: { bend: 0.85, twist: 1.35, dip: 0.8, snap: 0.26, arm: 0.6, knee: 0.55, hold: 0.4 },
  revolver: { bend: 1.3, twist: 1.3, dip: 1.2, snap: 0.45, arm: 0.95, knee: 0.85, hold: 0.55 },
  shotgun: { bend: 1.6, twist: 0.8, dip: 1.7, snap: 0.5, arm: 1, knee: 1, hold: 0.62 },
  sniper: { bend: 1.35, twist: 1.7, dip: 1.1, snap: 0.6, arm: 1.1, knee: 1, hold: 0.7 },
  blast: { bend: 1.6, twist: 0.6, dip: 1.6, snap: 0.45, arm: 0.9, knee: 0.9, hold: 0.6 },
  blade: { bend: 0.8, twist: 1.8, dip: 0.9, snap: 0.35, arm: 0.9, knee: 0.7, hold: 0.45 },
  blunt: { bend: 1.4, twist: 1.2, dip: 1.4, snap: 0.6, arm: 0.8, knee: 0.8, hold: 0.55 },
  fire: { bend: 0.35, twist: 0.6, dip: 0.6, snap: 0.12, arm: 0.35, knee: 0.3, hold: 0.35 },
  shock: { bend: 0.5, twist: 0.4, dip: 0.3, snap: 0.2, arm: 0.4, knee: 0.4, hold: 0.3 },
};

/**
 * Caída: velocidades con las que arranca el cuerpo (m/s y rad/s de una persona de 1,8 m; quien la aplica las escala) y
 * cuánto tarda en aflojarse. El rumbo es el del disparo.
 */
export interface DeathStyle {
  /** empuje de todo el cuerpo a favor del disparo y hacia arriba (m/s) */ push: number; lift: number;
  /** vuelco alrededor de los pies (rad/s; negativo = hacia quien dispara) */ topple: number;
  /** giro sobre sí mismo, hacia el lado alcanzado (rad/s) */ twist: number;
  /** velocidad propia de la parte alcanzada: cabeza, brazo o pierna (m/s) */ kick: number;
  /** cuánto ceden las rodillas (0 = cae entero, 1 = se desploma sobre ellas) */ buckle: number;
  /** segundos que el cuerpo aguanta tieso antes de aflojarse */ stiff: number;
}
const base = (push: number, lift: number, topple: number, twist: number, kick: number, buckle: number, stiff: number): DeathStyle => ({ push, lift, topple, twist, kick, buckle, stiff });
/** Tiro en el torso: es donde más se nota el arma. */
export const TORSO: Record<HitClass, DeathStyle> = {
  // (pistola: las piernas dejan de sostenerle; automática: cae girando, cosido a tiros)
  pistol: base(0.35, 0, 0.7, 0.5, 0.6, 0.85, 0.05),
  auto: base(0.7, 0, 1.15, 1.8, 0.8, 0.45, 0.1),
  revolver: base(1.3, 0.1, 1.6, 1.2, 1.2, 0.3, 0.16),
  // (escopeta: lo levanta del suelo y lo tira de espaldas; francotirador: seco, gira y cae entero)
  shotgun: base(1.8, 0.6, 1.9, 0.3, 1, 0.05, 0.22),
  sniper: base(1.5, 0.15, 1.7, 2.6, 2, 0.15, 0.24),
  blast: base(3, 2.2, 1.6, 1, 1.5, 0, 0.1),
  blade: base(0.5, 0, 0.8, 2.4, 0.8, 0.7, 0.05),
  blunt: base(1.8, 0.6, 1.8, 1.2, 1.2, 0.15, 0.15),
  // (fuego: se le doblan las rodillas y cae de bruces; descarga: cae como un tablón)
  fire: base(0.1, 0, -0.75, 0.5, 0.3, 0.9, 0.25),
  shock: base(0.25, 0, 1.25, 0, 0, 0, 9),
};
/** Peso del arma en los tiros que no son al torso. */
const FORCE: Record<HitClass, number> = { pistol: 0.75, auto: 0.9, revolver: 1.2, shotgun: 1.5, sniper: 1.6, blast: 1.6, blade: 0.9, blunt: 1.3, fire: 0.3, shock: 0.2 };

/** Caída de una muerte. `burst` = daño del golpe final entre la vida máxima (0..1): un remate flojo empuja menos. */
export function deathStyle(cls: HitClass, part: HitPart, burst = 1): DeathStyle {
  const t = TORSO[cls], f = FORCE[cls], k = 0.75 + 0.25 * Math.min(1, Math.max(0, burst) * 1.5);
  let s: DeathStyle;
  if (cls === "fire" || cls === "shock" || cls === "blast" || part === "torso") s = { ...t };
  // Cabeza: el latigazo se lleva la cabeza y el cuerpo, sin nadie al mando, se desploma en el sitio
  else if (part === "head") s = base(0.35 * f, 0, 0.75 * f, 0.4 * f, 3 * f, Math.max(0.25, 1 - 0.45 * f), 0);
  // Brazo: gira hacia el lado alcanzado y cae de costado
  else if (part === "arm") s = base(0.5 * f, 0.05 * f, 0.75 * f, 3.2 * f, 3.2 * f, 0.4, 0.06);
  // Pierna: se la barre a favor del disparo y el cuerpo se va hacia delante, sobre ella
  else s = base(0.15 * f, 0, -0.95 * Math.min(1.25, f), 0.9 * f, 3.4 * f, 0.55, 0.04);
  s.push *= k; s.lift *= k; s.kick *= k; s.twist *= k; if (s.topple > 0) s.topple = Math.max(0.6, s.topple * k);
  return s;
}

/** Lo que recuerda un cuerpo del golpe que lo mató. `dir` = rumbo del disparo (mundo, plano); `side` = lado alcanzado (−1 izquierda, +1 derecha). */
export interface DeathHit { style: DeathStyle; cls: HitClass; part: HitPart; dir: { x: number; z: number }; side: number }

/** Parte de la que cuelga cada punto o segmento, para saber cuál recibe el `kick`. */
export type BodyBit = "head" | "torso" | "armL" | "armR" | "legL" | "legR";
export const hitBit = (h: DeathHit): BodyBit => (h.part === "head" ? "head" : h.part === "arm" ? (h.side < 0 ? "armL" : "armR") : h.part === "leg" ? (h.side < 0 ? "legL" : "legR") : "torso");
type V = { x: number; y: number; z: number };
/**
 * Velocidad inicial de un punto del cuerpo. `r` = su posición respecto al apoyo de los pies y `c` respecto al centro del
 * torso (m, de una persona de tamaño normal); `face` = hacia dónde mira el cuerpo; `low` 0..1 = cuánto le toca ceder las
 * rodillas (1 en la rodilla, 0 en el pie). La comparten las dos caídas.
 */
export function deathVelocity(h: DeathHit, r: V, c: V, bit: BodyBit, face: { x: number; z: number }, low: number): V {
  const s = h.style, d = h.dir, w = s.topple;
  // vuelco: ω × r con ω = arriba × rumbo → a favor del disparo arriba, y hacia abajo lo que queda por delante
  const out = { x: d.x * (w * r.y + s.push), y: s.lift - w * (d.x * r.x + d.z * r.z), z: d.z * (w * r.y + s.push) };
  // giro: el lado alcanzado se va atrás, a favor del disparo (la derecha del cuerpo es (−face.z, face.x))
  const L = h.side * (face.x * d.x + face.z * d.z), tw = s.twist * (Math.abs(L) > 0.2 ? Math.sign(L) : h.side);
  out.x += tw * c.z; out.z -= tw * c.x;
  if (bit === hitBit(h)) { const k = s.kick; out.x += d.x * k; out.z += d.z * k; if (h.part === "leg") out.y += 0.25 * k; }
  // rodillas: adelante, y todo lo de arriba hacia abajo
  if (s.buckle > 0) { const b = s.buckle; out.x += face.x * 1.6 * b * low; out.z += face.z * 1.6 * b * low; if (r.y > 0.75) out.y -= 0.9 * b; }
  return out;
}
