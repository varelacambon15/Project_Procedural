// Modelos de los enemigos nuevos (tarea 2): GLB hechos en Blender (`assets/enemigos/`, del pack 13) con respaldo
// procedural si el GLB no carga. Ambos se construyen en el espacio del GLB (+X al frente, +Y arriba, metros, origen en
// el suelo o en el centro del cuerpo en los drones) y con los mismos pivotes `mov_*`, así la animación es la misma.
// El envoltorio gira el modelo para que mire a +Z, como el resto de enemigos del juego, y lo escala.
import * as THREE from "three";
import { conDisenos, ponDiseno, sueltaCarnes } from "./enemydesign";
import { gearGeometry } from "./enemyparts";
import type { Mochila } from "./enemyvariant";
import { splitFeet } from "./footwork";
import { buildBrote, buildNodulo } from "./brote";
import { share, shareGeometry } from "./dispose";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Zone } from "./dummies";

export type ModelShape = "hound" | "repairer" | "sentinel" | "gunroller" | "bomber" | "swarmling" | "mech" | "core" | "coremod" | "drone" | "spider" | "roller" | "turret" | "brote" | "nodulo";
/** Robots del pack 13 (tarea 2), con GLB: se precargan al arrancar. */
export const MODEL_SHAPES: readonly ModelShape[] = ["hound", "repairer", "sentinel", "gunroller", "bomber", "swarmling", "mech"];
/** Dron, araña, bola kamikaze y torreta: su GLB sustituye al robot hecho por código, que queda de reserva. */
export const ROBOT_SHAPES: readonly ModelShape[] = ["drone", "spider", "roller", "turret"];
export const isRobotShape = (s: unknown): s is ModelShape => typeof s === "string" && (ROBOT_SHAPES as readonly string[]).includes(s);
/** Robots con malla detallada (24/12): escala pasada a los vértices, un nodo por pieza y versión ligera para lejos. */
const conLejos = (s: ModelShape) => (MODEL_SHAPES as readonly string[]).includes(s) || isRobotShape(s);
/** Jefe final de la campaña (fase d): mismas tuberías de modelo y pivotes; GLB del encargo 65. */
export const CORE_SHAPES: readonly ModelShape[] = ["core", "coremod"];
/** Hechos por código (sin GLB que esperar): el bicho del biolaboratorio (brote.ts). */
export const CODE_SHAPES: readonly ModelShape[] = ["brote", "nodulo"];
export const isModelShape = (s: unknown): s is ModelShape => typeof s === "string" && ((CODE_SHAPES as readonly string[]).includes(s) || (MODEL_SHAPES as readonly string[]).includes(s) || (CORE_SHAPES as readonly string[]).includes(s));

// ---------- Soldados y humanoides de Blender (encargo 72, `raw/pack18_soldados_seg`) ----------
/** Humanoides segmentados por codo y rodilla: 11 raíces independientes sobre su pivote (`pelvis`, `mov_*`). */
export type HumanoidShape = "androide_ligero" | "soldado_base" | "soldado_comandante" | "soldado_francotirador" | "soldado_pesado" | "humanoide_asesino" | "humanoide_berserker" | "soldado_tirador" | "soldado_granadero" | "soldado_zapador" | "soldado_capitan" | "humanoide_invocador";
export const HUMANOID_SHAPES: readonly HumanoidShape[] = ["androide_ligero", "soldado_base", "soldado_comandante", "soldado_francotirador", "soldado_pesado", "humanoide_asesino", "humanoide_berserker", "humanoide_invocador", "soldado_tirador", "soldado_granadero", "soldado_zapador", "soldado_capitan"];
export const isHumanoidShape = (s: unknown): s is HumanoidShape => typeof s === "string" && (HUMANOID_SHAPES as readonly string[]).includes(s);
/** Reparto tipo de enemigo → modelo humanoide (la silueta distingue al tipo; el color, de lejos). */
export const HUMANOID_FOR_KIND: Record<string, HumanoidShape> = {
  small: "androide_ligero", basic: "soldado_base", clone: "soldado_base", large: "soldado_pesado", sturdy: "soldado_pesado",
  elite: "soldado_comandante", commander: "soldado_comandante", boss: "humanoide_berserker", warden: "humanoide_berserker",
  butcher: "humanoide_berserker", polymorph: "humanoide_asesino", mirror: "humanoide_asesino",
  caster: "humanoide_invocador", guardian: "soldado_pesado", gunner: "soldado_tirador", sniper: "soldado_francotirador",
  medic: "soldado_base", glitch: "humanoide_asesino",
  cyberrifle: "soldado_base", cyberpistol: "humanoide_asesino", cyberrecruit: "soldado_base", cyberlight: "androide_ligero", cybershotgun: "soldado_pesado",
  cybergrenadier: "soldado_granadero", cyberelite: "soldado_comandante", cybercaptain: "soldado_capitan",
  cyberblade: "humanoide_asesino", cybershock: "soldado_base", cyberbreacher: "soldado_pesado", cyberaxe: "humanoide_berserker", cybertwin: "humanoide_asesino", cybermarker: "soldado_francotirador", cybersuppress: "soldado_pesado", cybersapper: "soldado_zapador", cyberhammer: "soldado_pesado", cyberplate: "soldado_pesado", cyberscout: "soldado_francotirador", cybertech: "soldado_comandante",
};
/** Alto del GLB en m (origen en el suelo): da `cy`/`top` coherentes con el modelo que se ve. */
export const HUMANOID_HEIGHT: Record<HumanoidShape, number> = { androide_ligero: 1.8, soldado_base: 1.8, soldado_comandante: 1.817, soldado_francotirador: 1.853, soldado_pesado: 1.88, humanoide_asesino: 1.749, humanoide_berserker: 1.92, soldado_tirador: 1.785, soldado_granadero: 1.89, soldado_zapador: 1.794, soldado_capitan: 1.845, humanoide_invocador: 1.798 };
/** Modelo humanoide que le toca a un tipo de enemigo (null si no es humanoide). */
export const humanoidFor = (kindKey: string): HumanoidShape | null => HUMANOID_FOR_KIND[kindKey] ?? null;

const FILE: Record<ModelShape, string> = { brote: "", nodulo: "", hound: "enemigo_sabueso", repairer: "enemigo_dron_reparador", sentinel: "enemigo_centinela_flotante", gunroller: "enemigo_rodante", bomber: "enemigo_dron_bombardero", swarmling: "enemigo_aranita", mech: "enemigo_mech_pesado", core: "enemigo_nucleo", coremod: "enemigo_nucleo_modulo", drone: "enemigo_dron", spider: "enemigo_arana", roller: "enemigo_bola", turret: "enemigo_torreta" };
/** Escala del modelo en el juego (el centinela del pack mide 0,76 m: se agranda para que imponga). */
// (mech: 2,62 m del pack → 3,3 m, un mini-jefe que imponga; arañita: 0,32 → 0,51 m)
export const MODEL_SCALE: Record<ModelShape, number> = { brote: 1.15, nodulo: 1.15, hound: 1.1, repairer: 1.05, sentinel: 1.98, gunroller: 1.2, bomber: 1.3, swarmling: 1.5, mech: 1.25, core: 1, coremod: 1, drone: 0.95, spider: 1, roller: 1, turret: 1 };
export const enemyModelUrl = (s: ModelShape) => `./enemigos/${FILE[s]}.glb`;
/** Los humanoides ya miden lo que miden en el juego (el escalado fino lo da `kind.scale`): 1:1 con el GLB. */
export const humanoidModelUrl = (s: HumanoidShape) => `./enemigos/${s}.glb`;

/**
 * Zona de impacto de cada pieza por su nombre: la cabeza (punto débil: ojos, cráneo, cámara, sensor), las patas y
 * rotores (extremidades), el escudo del centinela (casi no hace daño) y el resto, cuerpo.
 */
export function zoneOf(shape: ModelShape, name: string): Zone {
  const n = name.toLowerCase();
  if (shape === "hound") {
    if (/^mov_pata/.test(n)) return "limb";
    if (/craneo|mascara|visor|ojo_|boca|nariz|oreja|mandibula|diente|escape_boca/.test(n)) return "head";
    return "body";
  }
  if (shape === "repairer") {
    if (/camara|proa/.test(n)) return "head";
    if (/rotor|guarda|tirante|mov_brazo|haz_|halo_|chispa|electrodo/.test(n)) return "limb";
    return "body";
  }
  if (shape === "gunroller") {
    if (/proa|faro|lente|luz_carenado/.test(n)) return "head";
    if (/mov_rueda|guardabarros/.test(n)) return "limb";
    return "body";
  }
  if (shape === "bomber") {
    if (/^ojo_|morro|aro_morro/.test(n)) return "head";
    if (/rotor|brazo|hombro|botalon|deriva|ducto|banda_brazo|montante/.test(n)) return "limb";
    return "body";
  }
  if (shape === "swarmling") {
    if (/casco|visor|ojo|ceja|colmillo|antena/.test(n)) return "head";
    if (/^mov_pata|hombrera/.test(n)) return "limb";
    return "body";
  }
  if (shape === "mech") return /^mov_(pierna|brazo)/.test(n) ? "limb" : "body";
  if (shape === "drone") return /^ojo/.test(n) ? "head" : /^(brazo_rotor|mov_rotor)/.test(n) ? "limb" : "body";
  if (shape === "spider") return /^(cabeza|ojo)/.test(n) ? "head" : /^mov_pata/.test(n) ? "limb" : "body";
  if (shape === "brote") return /^(garganta|petalo)/.test(n) ? "head" : /^(pata|latigo)_/.test(n) ? "limb" : "body";
  if (shape === "nodulo") return /^yema/.test(n) ? "head" : "body";
  if (shape === "roller") return /^(banda|ojo)/.test(n) ? "head" : "body";
  if (shape === "turret") return /^nucleo_luz/.test(n) ? "head" : /^pata/.test(n) ? "limb" : "body";
  if (shape === "core") return /nucleo_luz|domo/.test(n) ? "head" : "body";
  if (shape === "coremod") return /nucleo/.test(n) ? "head" : "body";
  if (/^escudo_/.test(n)) return "shield";
  if (/sensor|domo/.test(n)) return "head";
  return "body";
}

/**
 * Zona de impacto de las piezas de un humanoide de GLB: manda el segmento (`mov_*`/`pelvis`) al que está
 * emparentada la malla —las piezas especiales `pieza_*` cuelgan de su segmento—. La cabeza es punto débil.
 */
export function humanoidZoneOf(o: THREE.Object3D): Zone {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    const n = p.name.toLowerCase();
    if (/^mov_cabeza/.test(n)) return "head";
    if (/^mov_(brazo|antebrazo|muslo|espinilla)/.test(n)) return "limb";
    if (/^(pelvis|mov_torso)/.test(n)) return "body";
  }
  return "body";
}

/** Modelo listo para un enemigo: el envoltorio (mira a +Z, escalado) y sus pivotes por nombre. */
export interface EnemyModel { root: THREE.Group; rig: Map<string, THREE.Object3D>; fromGlb: boolean; /** Humanoid de GLB (encargo 72): sus nodos `mov_*` se animan y son los segmentos del ragdoll. */ humanoid: boolean }

function wrap(inner: THREE.Object3D, shape: ModelShape | HumanoidShape, fromGlb: boolean): EnemyModel {
  const humanoid = isHumanoidShape(shape);
  const root = new THREE.Group(); root.name = `modelo_${shape}`;
  inner.rotation.y = -Math.PI / 2; // (+X del GLB → +Z del juego)
  root.add(inner); root.scale.setScalar(humanoid ? 1 : MODEL_SCALE[shape]);
  // (mech: los brazos cuelgan del torso para girar con él al apuntar; en el GLB están sueltos. En los humanoides
  //  igual: los hombros siguen al torso y cada nodo gira sobre su propio pivote)
  const torso = inner.getObjectByName("mov_torso");
  if (torso) { root.updateMatrixWorld(true); for (const n of ["mov_brazo_der", "mov_brazo_izq"]) { const a = inner.getObjectByName(n); if (a) torso.attach(a); } }
  // (24/12, robots: lo que va montado sobre una pieza móvil se mueve con ella)
  const padre = shape === "turret" ? "mov_cabeza" : shape === "roller" ? "mov_bola" : shape === "repairer" && fromGlb ? "mov_brazo" : "", P = padre ? inner.getObjectByName(padre) : undefined;
  if (P) { root.updateMatrixWorld(true); for (const o of [...P.parent!.children]) if (o !== P && /^(mov_canon|nucleo|banda|ojo|haz_|halo_|chispa)/.test(o.name)) P.attach(o); }
  // (04/12, «se mueven los bíceps pero no los brazos»: en los GLB todos los `mov_*` cuelgan sueltos de la raíz; el
  //  antebrazo —con la mano y el fusil— y la espinilla se quedaban quietos al girar el brazo o el muslo)
  if (humanoid) {
    root.updateMatrixWorld(true);
    for (const s of ["der", "izq"]) for (const [par, kid] of [["mov_brazo_", "mov_antebrazo_"], ["mov_muslo_", "mov_espinilla_"]]) {
      const a = inner.getObjectByName(par + s), b = inner.getObjectByName(kid + s);
      if (a && b && b.parent !== a) a.attach(b);
    }
  }
  const rig = new Map<string, THREE.Object3D>();
  root.traverse((o) => {
    if (/^mov_|^pie_|^haz_|^halo_|^chispa|^cian_|^columna_|^carga_/.test(o.name) && !rig.has(o.name)) rig.set(o.name, o);
    const m = o as THREE.Mesh;
    if (m.isMesh) { m.castShadow = true; m.userData.zone = humanoid ? humanoidZoneOf(o) : zoneOf(shape as ModelShape, m.name || m.parent?.name || ""); }
  });
  if (humanoid) humanoidBasePose(root, rig); // (16/12, PASO 2: cerrar la pose A antes de capturar el reposo)
  for (const o of rig.values()) o.userData.rest = { p: o.position.clone(), r: o.rotation.clone() };
  return { root, rig, fromGlb, humanoid };
}

/** Ángulo deseado del brazo respecto a la vertical (rad): ~5°, el hombro relajado de una persona de pie. */
const ARM_BASE = 0.09;
/** Cuánto como máximo se puede acercar la mano al cuerpo (m): más y los dedos entran en la cartuchera de la cadera. */
const ARM_MAX_SHIFT = 0.035;

/** Centro de la parte más baja del nodo (la mano): referencia para saber dónde cae la muñeca. */
function handCenter(node: THREE.Object3D): THREE.Vector3 {
  node.updateWorldMatrix(true, true);
  const boxes: THREE.Box3[] = [];
  node.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    boxes.push(new THREE.Box3().copy(m.geometry.boundingBox as THREE.Box3).applyMatrix4(m.matrixWorld));
  });
  if (!boxes.length) return node.getWorldPosition(new THREE.Vector3());
  const yMin = Math.min(...boxes.map((b) => b.min.y));
  let alto = 0; for (const b of boxes) alto = Math.max(alto, b.max.y - yMin);
  const corte = yMin + Math.min(0.12, alto * 0.3); // (los últimos cm del antebrazo: puño y dedos)
  const p = new THREE.Vector3(); let n = 0;
  for (const b of boxes) if (b.min.y <= corte) { p.add(new THREE.Vector3((b.min.x + b.max.x) / 2, (Math.max(b.min.y, yMin) + Math.min(b.max.y, corte)) / 2, (b.min.z + b.max.z) / 2)); n++; }
  if (!n) return node.getWorldPosition(new THREE.Vector3());
  return p.divideScalar(n);
}

/**
 * PASO 2 (16/12): los GLB del pack 18 vienen en pose A. La medida real de los nueve modelos (nodos `mov_*`,
 * vértices POSITION) es: hombro→codo abierto 10°-19° y codo→muñeca casi vertical, o sea el codo sale 4-10 cm
 * del cuerpo y hace la "pata" de la A; la muñeca en cambio ya cae a 5-7 cm de la cadera, que es la holgura
 * que pide el encargo. Se cierra el hombro hasta dejar el brazo en una línea recta a ~5° de la vertical
 * (`ARM_TARGET`), doblando el antebrazo hacia fuera lo justo para que la mano NO se meta en el cuerpo: si la
 * recta exigiría acercar la mano más de `ARM_MAX_SHIFT`, el brazo se queda en el ángulo que respeta ese tope.
 * Además el codo se dobla 10° hacia delante (`ARM_ELBOW_FWD`), que es lo que tiene un brazo relajado.
 *
 * Se aplica sobre los nodos `mov_brazo_*` / `mov_antebrazo_*` ANTES de capturar `userData.rest` en `wrap`, y
 * solo suma rotaciones: `animHumanoid` sigue trabajando aditivo sobre esta base (andar, apuntar, impactos y
 * ragdoll no cambian). En ejes del modelo: +X = frente, +Z = lado derecho del personaje.
 */
const ARM_ELBOW_FWD = 0.18;
export function humanoidBasePose(root: THREE.Object3D, rig: Map<string, THREE.Object3D>) {
  root.updateMatrixWorld(true);
  const forma = root.name.replace("modelo_", ""), ARM_TARGET = (forma === "soldado_pesado" || forma === "soldado_zapador") ? 0.172 : DETALLADOS.has(forma) ? 0.13 : ARM_BASE; // (los detallados llevan bolsas y funda en la cadera: el brazo cae algo más abierto; el juggernaut, más: el traje es muy ancho)
  const inv = (rig.get("mov_torso") ?? root).getWorldQuaternion(new THREE.Quaternion()).invert();
  for (const s of ["der", "izq"] as const) {
    const br = rig.get("mov_brazo_" + s), fa = rig.get("mov_antebrazo_" + s);
    if (!br || !fa) continue;
    const sh = br.getWorldPosition(new THREE.Vector3()), el = fa.getWorldPosition(new THREE.Vector3()), hd = handCenter(fa);
    const v1 = el.clone().sub(sh).applyQuaternion(inv), v2 = hd.clone().sub(el).applyQuaternion(inv);
    const side = Math.sign(v1.z) || Math.sign(br.position.z) || (s === "der" ? 1 : -1);
    const L1 = Math.hypot(v1.y, v1.z), L2 = Math.hypot(v2.y, v2.z);
    if (L1 < 0.05 || L2 < 0.05) continue;
    const a1 = Math.atan2(side * v1.z, -v1.y), a2 = Math.atan2(side * v2.z, -v2.y); // (fuera = +)
    if (a1 <= ARM_TARGET && a2 <= ARM_TARGET) { fa.rotation.z += ARM_ELBOW_FWD; continue; } // (ya caído)
    const hOut = L1 * Math.sin(a1) + L2 * Math.sin(a2); // (cuánto cae la mano fuera del hombro)
    // recta a `ARM_TARGET`, salvo que eso acercara la mano más de `ARM_MAX_SHIFT`: entonces el ángulo máximo que respeta el tope
    const recta = Math.asin(THREE.MathUtils.clamp((hOut - ARM_MAX_SHIFT) / (L1 + L2), -0.4, 0.9));
    const obj = Math.max(0, Math.min(ARM_TARGET, recta));
    const drop = THREE.MathUtils.clamp(a1 - obj, 0, 0.35); // (cierre del hombro, hacia dentro)
    br.rotation.x += drop * side; // (+X cierra el brazo del lado +Z)
    fa.rotation.x += (a2 - drop - obj) * side; // (el codo devuelve el antebrazo a la recta: lo que cerró el hombro lo compensa)
    fa.rotation.z += ARM_ELBOW_FWD; // (codo ligeramente doblado hacia delante, igual en los dos lados)
  }
}

// ---------- Silueta por tipo (16/12, PASO 2) ----------
/**
 * Cara del hueso a la que se pega una prenda. En el marco local del pack: +X = frente, +Y = alto, +Z = lado
 * derecho del personaje (los nueve GLB comparten esqueleto y orientación de nodos, medido 16/12).
 */
export type Cara = "frente" | "atras" | "der" | "izq" | "alto" | "bajo";
/** Pieza de equipo: caja pegada a la cara de un hueso, medida sobre SU caja real (nada de constantes por modelo). */
export interface Prenda {
  hueso: string;
  cara: Cara;
  /**
   * Posición a lo largo de la cara (−1..1): lateral en frente/atras, de frente a atrás en der/izq y en alto/bajo.
   */
  u?: number;
  /** Altura en la cara (0 = abajo, 1 = arriba) en frente/atras/der/izq; lateral (−1..1) en alto/bajo. */
  v?: number;
  /** Tamaño [frente, alto, lado] en metros del modelo (antes del `scale` del tipo). */
  tam: [number, number, number];
  /** Ranura de color: toma la paleta del tipo en `tintMaterial` y se fusiona con las piezas de ese ranura. */
  ranura: "traje" | "chaleco" | "oscuro" | "acento";
}
/** Proporciones de un tipo: escala de los huesos de región (1 = la del GLB) y sus prendas. */
export interface Silueta {
  torso?: [number, number, number];
  cabeza?: number;
  brazo?: number;
  muslo?: [number, number, number];
  equipo?: Prenda[];
}

/**
 * Silueta por tipo (encargo 16/12, ojo de pago: «los cuerpos siguen siendo el mismo muñeco con otro color»).
 * Los nueve GLB del pack tienen el MISMO esqueleto y las mismas cajas de región (medido: torso de los cuatro
 * soldados 0,33×0,49×0,46 y hombros a ±0,22 en todos), así que hasta ahora solo cambiaban el color y el
 * `scale` uniforme del tipo: a 10 m la proporción hombros/altura era 0,36-0,37 en siete tipos distintos.
 * Aquí cada tipo compra proporción (escalando huesos existentes en SU marco local) y bulto (prendas), que es
 * lo que se lee de lejos. Los jefes de etapa comparten cuerpo con un tipo base: se diferencian por rasgo.
 */
export const HUMANOID_SILUETA: Record<string, Silueta> = {
  // E01 Pequeño: casco grande y cuerpo estrecho (ya va a 0,72 de escala de tipo: más bajo de lo pedido).
  small: { torso: [1, 1, 0.94], cabeza: 1.2, brazo: 0.94, equipo: [{ hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.13, 0.26, 0.24], ranura: "chaleco" }] },
  // E02 Básico: referencia neutra, con mochila y radio en la espalda.
  basic: { torso: [1, 1, 1], equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.16, 0.34, 0.30], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", u: 0.55, v: 0.8, tam: [0.07, 0.11, 0.09], ranura: "oscuro" }] },
  // Cacería del clon: es el jugador (sus brazos/paleta), silueta neutra como pedía el hueco que dejaba el registro runtime.
  clone: { torso: [1, 1, 1] },
  // E03 Grande: hombros de verdad (+24 % de ancho: 0,67 → 0,86 m) y placa de pecho, no solo más alto.
  large: { torso: [1.06, 1.02, 1.24], brazo: 1.1, muslo: [1.1, 1, 1.12], equipo: [
    { hueso: "mov_torso", cara: "frente", v: 0.62, tam: [0.09, 0.26, 0.36], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", v: 0.4, tam: [0.14, 0.26, 0.40], ranura: "oscuro" }] },
  // E04 Robusto: torso GRUESO de delante a atrás (no ancho, para no repetirse con E03) + depósito de espalda.
  sturdy: { torso: [1.26, 1.02, 1.1], brazo: 1.06, muslo: [1.08, 1, 1.08], equipo: [
    { hueso: "mov_torso", cara: "frente", v: 0.6, tam: [0.13, 0.34, 0.32], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.24, 0.40, 0.26], ranura: "oscuro" },
    { hueso: "mov_cabeza", cara: "frente", v: 0.12, tam: [0.09, 0.12, 0.22], ranura: "oscuro" }] },
  // E05 Élite: rasgo asimétrico (hombrera grande solo en el hombro izquierdo) + cresta; visor naranja/rojo.
  elite: { torso: [1, 1, 1.18], brazo: 1.06, equipo: [
    { hueso: "mov_brazo_izq", cara: "izq", u: 0, v: 0.9, tam: [0.24, 0.13, 0.11], ranura: "acento" },
    { hueso: "mov_cabeza", cara: "alto", u: 0, v: 0, tam: [0.22, 0.11, 0.045], ranura: "acento" }] },
  // E06 Jefe de oleada: pesado con mochila de antenas y placas de cadera.
  boss: { torso: [1.06, 1.02, 1.14], brazo: 1.08, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.18, 0.32, 0.34], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: 0.7, v: 0.9, tam: [0.03, 0.34, 0.03], ranura: "acento" },
    { hueso: "pelvis", cara: "der", u: 0, v: 0.5, tam: [0.16, 0.20, 0.09], ranura: "chaleco" },
    { hueso: "pelvis", cara: "izq", u: 0, v: 0.5, tam: [0.16, 0.20, 0.09], ranura: "chaleco" }] },
  // E07 Invocador: capucha y talismán a la cintura (bulto alto y estrecho).
  caster: { torso: [1.02, 1, 1], cabeza: 1.05, equipo: [
    { hueso: "mov_cabeza", cara: "alto", u: 0.15, v: 0, tam: [0.26, 0.16, 0.28], ranura: "chaleco" },
    { hueso: "pelvis", cara: "izq", u: 0.2, v: 0.55, tam: [0.12, 0.16, 0.07], ranura: "acento" }] },
  // E08 Guardián de oleada: pesado ANCHOS hombreras (sin antenas, para no repetirse con E06).
  warden: { torso: [1.02, 1.02, 1.26], brazo: 1.12, equipo: [
    { hueso: "mov_brazo_der", cara: "der", u: 0, v: 0.9, tam: [0.28, 0.16, 0.14], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "izq", u: 0, v: 0.9, tam: [0.28, 0.16, 0.14], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "frente", v: 0.65, tam: [0.10, 0.30, 0.42], ranura: "oscuro" }] },
  butcher: { torso: [1.2, 1.02, 1.06], brazo: 1.08, equipo: [
    { hueso: "mov_torso", cara: "atras", u: 0.35, v: 0.55, tam: [0.05, 0.46, 0.12], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", u: -0.35, v: 0.55, tam: [0.05, 0.46, 0.12], ranura: "acento" },
    { hueso: "mov_cabeza", cara: "frente", v: 0.62, tam: [0.10, 0.07, 0.30], ranura: "oscuro" }] },
  // E25 Polimorfo: manto ancho y encapuchado sobre piernas finas (lo contrario del pequeño, que comparte GLB).
  polymorph: { torso: [0.98, 1.04, 1.12], cabeza: 1.22, brazo: 1.04, muslo: [0.94, 1, 0.94], equipo: [
    { hueso: "mov_cabeza", cara: "alto", u: 0.1, v: 0, tam: [0.30, 0.18, 0.32], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", v: 0.35, tam: [0.06, 0.56, 0.42], ranura: "chaleco" }] },
  // E28 Espejo: aleta dorsal y hombrera a un lado (silueta asimétrica, como su reflejo roto).
  mirror: { torso: [1.05, 1, 1.04], equipo: [
    { hueso: "mov_torso", cara: "alto", u: -0.1, v: 0, tam: [0.20, 0.16, 0.05], ranura: "acento" },
    { hueso: "mov_brazo_der", cara: "der", u: 0, v: 0.88, tam: [0.20, 0.11, 0.09], ranura: "acento" }] },
  // E30 Guardián blindado (escudo en la mano): pecho ancho y placa lumbar.
  guardian: { torso: [1.1, 1.04, 1.18], brazo: 1.06, muslo: [1.06, 1, 1.1], equipo: [
    { hueso: "mov_torso", cara: "frente", v: 0.6, tam: [0.11, 0.32, 0.40], ranura: "chaleco" },
    { hueso: "pelvis", cara: "atras", v: 0.6, tam: [0.08, 0.16, 0.30], ranura: "oscuro" }] },
  // E31 Ametrallador: sobre el cuerpo del granadero (GLB del pack 14 que estaba sin usar: lanzagranadas en el
  // antebrazo, visera, hombrera y cinturón de granadas; D6), con bandolera y cartuchera propias.
  gunner: { torso: [1.04, 1, 1.1], muslo: [1.06, 1, 1.06], equipo: [
    { hueso: "pelvis", cara: "frente", v: 0.7, tam: [0.10, 0.13, 0.40], ranura: "acento" },
    { hueso: "mov_torso", cara: "frente", u: 0.35, v: 0.5, tam: [0.07, 0.34, 0.11], ranura: "oscuro" }] },
  // E32 Francotirador: cuerpo estrecho y capucha; visera larga (lee «agazapado» aun de pie).
  sniper: { torso: [1, 1, 0.92], cabeza: 1.04, muslo: [0.96, 1, 0.96], equipo: [
    { hueso: "mov_cabeza", cara: "frente", v: 0.68, tam: [0.22, 0.05, 0.26], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", v: 0.6, tam: [0.11, 0.30, 0.22], ranura: "chaleco" }] },
  // E33 Médico: sin arma, brazalete y mochila sanitaria de color propio.
  medic: { torso: [1, 1, 1.06], equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.15, 0.28, 0.32], ranura: "acento" },
    { hueso: "mov_brazo_izq", cara: "izq", u: 0, v: 0.75, tam: [0.10, 0.09, 0.05], ranura: "acento" }] },
  // E34 Comandante: oficial alto de torso, hombreras planas, radio de espalda con antena.
  commander: { torso: [1.04, 1.04, 1.22], brazo: 1.1, equipo: [
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.22, 0.07, 0.20], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.22, 0.07, 0.20], ranura: "chaleco" },
    { hueso: "mov_torso", cara: "atras", v: 0.6, tam: [0.14, 0.30, 0.26], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: -0.5, v: 0.9, tam: [0.03, 0.40, 0.03], ranura: "oscuro" }] },
  // E35 Fallo de código: casco grande, placas desparejadas y una antena torcida.
  glitch: { torso: [0.96, 1, 1.08], cabeza: 1.12, equipo: [
    { hueso: "mov_brazo_der", cara: "der", u: 0, v: 0.9, tam: [0.18, 0.14, 0.10], ranura: "acento" },
    { hueso: "mov_cabeza", cara: "alto", u: 0.45, v: 0.6, tam: [0.03, 0.24, 0.03], ranura: "acento" }] },
  // E06 Soldados cibernéticos: fusilero (ancho y con carga a la espalda), pistolero (ligero, solo funda y antena) y
  // escopetero (hombros anchos, bandolera de cartuchos).
  cyberrifle: { torso: [1.02, 1.02, 1.16], cabeza: 1.06, brazo: 1.04, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.14, 0.40, 0.34], ranura: "oscuro" },
    { hueso: "mov_cabeza", cara: "alto", u: -0.3, v: 0.2, tam: [0.03, 0.22, 0.03], ranura: "acento" }] },
  // Frágiles: el recluta va flaco y sin placas, con un macuto pequeño; el androide, en los huesos y con una antena de enlace.
  cyberrecruit: { torso: [0.88, 0.98, 0.9], cabeza: 1.08, brazo: 0.88, muslo: [0.88, 1, 0.88], equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.09, 0.2, 0.2], ranura: "oscuro" }] },
  cyberlight: { torso: [0.86, 1, 0.88], cabeza: 1.02, brazo: 0.86, muslo: [0.86, 1, 0.86], equipo: [
    { hueso: "mov_torso", cara: "atras", u: 0.4, v: 0.9, tam: [0.025, 0.36, 0.025], ranura: "acento" }] },
  cyberpistol: { torso: [1.04, 1.01, 1.12], cabeza: 1.06, brazo: 1.05, muslo: [1.02, 1, 1.02], equipo: [
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.2, 0.08, 0.18], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.2, 0.08, 0.18], ranura: "chaleco" },
    { hueso: "pelvis", cara: "der", v: 0.6, tam: [0.06, 0.18, 0.12], ranura: "oscuro" },
    { hueso: "mov_cabeza", cara: "alto", u: 0.4, v: 0.5, tam: [0.03, 0.2, 0.03], ranura: "acento" }] },
  cybershotgun: { torso: [1.08, 1.02, 1.3], brazo: 1.12, muslo: [1.06, 1, 1.08], equipo: [
    { hueso: "mov_torso", cara: "frente", u: 0.3, v: 0.5, tam: [0.07, 0.36, 0.12], ranura: "acento" },
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.22, 0.08, 0.20], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.22, 0.08, 0.20], ranura: "chaleco" }] },
  // Cuerpo a cuerpo (24/12): el básico va ligero; el de la porra, con batería a la espalda; el blindado, con placas en
  // pecho, hombros y muslos; el del hacha, ancho de hombros y con radiador.
  cyberblade: { torso: [0.95, 1, 1.02], cabeza: 1.06, brazo: 1, muslo: [0.95, 1, 0.95], equipo: [
    { hueso: "pelvis", cara: "izq", v: 0.6, tam: [0.05, 0.22, 0.1], ranura: "oscuro" }] },
  cybershock: { torso: [1.03, 1.01, 1.08], cabeza: 1.05, brazo: 1.05, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.13, 0.3, 0.26], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: 0.22, v: 0.8, tam: [0.05, 0.12, 0.05], ranura: "acento" }] },
  cyberbreacher: { torso: [1.2, 1.02, 1.22], cabeza: 1.04, brazo: 1.16, muslo: [1.12, 1, 1.12], equipo: [
    { hueso: "mov_torso", cara: "frente", v: 0.62, tam: [0.07, 0.3, 0.36], ranura: "chaleco" },
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.24, 0.09, 0.22], ranura: "acento" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.24, 0.09, 0.22], ranura: "acento" }] },
  cyberaxe: { torso: [1.12, 1.02, 1.1], cabeza: 1.02, brazo: 1.12, muslo: [1.04, 1, 1.06], equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.12, 0.36, 0.3], ranura: "oscuro" }] },
  // 27/12 Doble cuchilla: seco, con dos vainas cruzadas a la espalda. Marcador: equipo de puntería al hombro y antena.
  cybertwin: { torso: [0.94, 1, 1], cabeza: 1.04, brazo: 0.98, muslo: [0.94, 1, 0.94], equipo: [
    { hueso: "mov_torso", cara: "atras", u: -0.3, v: 0.6, tam: [0.04, 0.34, 0.06], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: 0.3, v: 0.6, tam: [0.04, 0.34, 0.06], ranura: "oscuro" }] },
  cybermarker: { torso: [1, 1.01, 1.08], cabeza: 1.04, equipo: [
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.2, 0.11, 0.12], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", u: 0.4, v: 0.95, tam: [0.03, 0.42, 0.03], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.12, 0.28, 0.26], ranura: "oscuro" }] },
  // 27/12 Artillero de supresión: tambor de munición a la espalda con la cinta al costado. Zapador: petate de minas apiladas.
  cybersuppress: { torso: [1.1, 1.02, 1.16], cabeza: 1.03, brazo: 1.1, muslo: [1.06, 1, 1.06], equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.48, tam: [0.26, 0.42, 0.38], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: 0.1, v: 0.95, tam: [0.2, 0.06, 0.3], ranura: "acento" },
    { hueso: "pelvis", cara: "der", u: 0, v: 0.8, tam: [0.2, 0.1, 0.1], ranura: "acento" }] },
  // Placa: hombreras bajas y batería a la espalda (el peto lo pone dummies.ts). Francotirador móvil: mochila corta con antena y rodilleras.
  cyberplate: { torso: [0.94, 1, 0.96], cabeza: 1.04, brazo: 0.96, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.13, 0.3, 0.26], ranura: "oscuro" },
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.22, 0.09, 0.2], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.22, 0.09, 0.2], ranura: "chaleco" }] },
  cyberscout: { torso: [0.98, 1, 0.92], cabeza: 1.04, muslo: [0.98, 1, 0.98], equipo: [
    { hueso: "mov_cabeza", cara: "frente", v: 0.7, tam: [0.16, 0.05, 0.24], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", v: 0.62, tam: [0.12, 0.2, 0.2], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", u: 0.42, v: 0.85, tam: [0.03, 0.42, 0.03], ranura: "oscuro" }] },
  // Rompemuros: hombreras anchas y peto. Técnico: bastidor con la torreta plegada a la espalda y caja de herramienta.
  cyberhammer: { torso: [1.24, 1.03, 1.24], cabeza: 1, brazo: 1.22, muslo: [1.1, 1, 1.12], equipo: [
    { hueso: "mov_torso", cara: "frente", v: 0.6, tam: [0.08, 0.34, 0.4], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.16, 0.34, 0.34], ranura: "chaleco" },
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.3, 0.13, 0.28], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.3, 0.13, 0.28], ranura: "chaleco" }] },
  cybertech: { torso: [1, 1.01, 1.04], cabeza: 1.03, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.5, tam: [0.2, 0.46, 0.2], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", u: 0.34, v: 0.55, tam: [0.07, 0.56, 0.06], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", u: -0.34, v: 0.55, tam: [0.07, 0.56, 0.06], ranura: "acento" },
    { hueso: "pelvis", cara: "der", u: 0, v: 0.55, tam: [0.2, 0.16, 0.1], ranura: "acento" }] },
  cybersapper: { torso: [1.02, 1, 1.06], cabeza: 1.02, equipo: [
    { hueso: "mov_torso", cara: "atras", v: 0.32, tam: [0.16, 0.09, 0.3], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", v: 0.56, tam: [0.16, 0.09, 0.3], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "atras", v: 0.8, tam: [0.16, 0.09, 0.3], ranura: "acento" },
    { hueso: "pelvis", cara: "izq", u: 0, v: 0.6, tam: [0.16, 0.14, 0.1], ranura: "chaleco" }] },
  // E12 Cibergranadero: voluminoso, carcaj de virotes a la espalda y bandolera de carga al pecho.
  cybergrenadier: { torso: [1.06, 1, 1.16], brazo: 1.06, muslo: [1.04, 1, 1.04], equipo: [
    { hueso: "mov_torso", cara: "atras", u: 0.2, v: 0.5, tam: [0.12, 0.44, 0.18], ranura: "oscuro" },
    { hueso: "mov_torso", cara: "frente", u: -0.3, v: 0.5, tam: [0.07, 0.34, 0.11], ranura: "acento" }] },
  // E12 Cibercomando: ancho y alto, hombreras dobles, cresta en el casco y placa dorsal.
  cyberelite: { torso: [1.1, 1.04, 1.3], cabeza: 1.08, brazo: 1.1, equipo: [
    { hueso: "mov_brazo_der", cara: "alto", u: 0, v: 0, tam: [0.26, 0.10, 0.24], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "alto", u: 0, v: 0, tam: [0.26, 0.10, 0.24], ranura: "chaleco" },
    { hueso: "mov_cabeza", cara: "alto", u: 0, v: 0, tam: [0.06, 0.1, 0.28], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.10, 0.36, 0.40], ranura: "oscuro" }] },
  // E12 Cibercapitán: porte erguido, radio con antena larga a la espalda y brazalete de mando.
  cybercaptain: { torso: [1, 1.02, 1.12], cabeza: 1.04, equipo: [
    { hueso: "mov_torso", cara: "atras", u: -0.45, v: 0.95, tam: [0.03, 0.55, 0.03], ranura: "acento" },
    { hueso: "mov_torso", cara: "atras", v: 0.55, tam: [0.12, 0.26, 0.30], ranura: "chaleco" },
    { hueso: "mov_brazo_izq", cara: "izq", u: 0, v: 0.75, tam: [0.12, 0.10, 0.05], ranura: "acento" },
    { hueso: "mov_cabeza", cara: "frente", v: 0.7, tam: [0.10, 0.05, 0.24], ranura: "acento" }] },
};

/** Caja de las mallas que cuelgan del propio hueso, en el marco local del hueso (0,49 de torso, 0,31 de casco…). */
function cajaHueso(o: THREE.Object3D): THREE.Box3 | null {
  const box = new THREE.Box3();
  for (const c of o.children) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !m.geometry) continue;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    m.updateMatrix();
    box.union(new THREE.Box3().copy(m.geometry.boundingBox as THREE.Box3).applyMatrix4(m.matrix));
  }
  return box.isEmpty() ? null : box;
}

/** Centro de la prenda en el marco del hueso, pegada a la cara pedida. `k` acerca la prenda al centro de la cara. */
function lugarPrenda(b: THREE.Box3, p: Prenda, k: number): THREE.Vector3 {
  const mn = [b.min.x, b.min.y, b.min.z], mx = [b.max.x, b.max.y, b.max.z];
  const c = [0, 1, 2].map((i) => (mn[i] + mx[i]) / 2), h = [0, 1, 2].map((i) => (mx[i] - mn[i]) / 2);
  const arriba = p.cara === "alto" || p.cara === "bajo";
  // `u` es una fracción centrada en 0 en todas las caras; `v` es altura (0..1) en los laterales y 0 en las tapas
  const u = THREE.MathUtils.clamp(p.u ?? 0, -1, 1) * k;
  const v = arriba ? THREE.MathUtils.clamp(p.v ?? 0, -1, 1) * k : (p.v ?? 0.5) + (0.5 - (p.v ?? 0.5)) * (1 - k);
  const p1 = (e: number) => e / 2 - 0.02; // (mitad del grosor, metido 2 cm en la carne)
  const c2 = [...c];
  if (p.cara === "frente") { c2[0] = mx[0] + p1(p.tam[0]); c2[1] = mn[1] + (mx[1] - mn[1]) * v; c2[2] = c[2] + h[2] * u; }
  else if (p.cara === "atras") { c2[0] = mn[0] - p1(p.tam[0]); c2[1] = mn[1] + (mx[1] - mn[1]) * v; c2[2] = c[2] + h[2] * u; }
  else if (p.cara === "der") { c2[2] = mx[2] + p1(p.tam[2]); c2[1] = mn[1] + (mx[1] - mn[1]) * v; c2[0] = c[0] + h[0] * u; }
  else if (p.cara === "izq") { c2[2] = mn[2] - p1(p.tam[2]); c2[1] = mn[1] + (mx[1] - mn[1]) * v; c2[0] = c[0] + h[0] * u; }
  else if (p.cara === "alto") { c2[1] = mx[1] + p1(p.tam[1]); c2[0] = c[0] + h[0] * u; c2[2] = c[2] + h[2] * v; }
  else { c2[1] = mn[1] - p1(p.tam[1]); c2[0] = c[0] + h[0] * u; c2[2] = c[2] + h[2] * v; }
  return new THREE.Vector3(c2[0], c2[1], c2[2]);
}

/** Distancia de una caja a unos vértices (0 si alguno cae dentro): lo que separa una prenda mal puesta del cuerpo. */
function distCajaVerts(c: THREE.Vector3, tam: [number, number, number], vs: THREE.Vector3[]): number {
  const d = (a: number, mn: number, mx: number) => Math.max(mn - a, 0, a - mx);
  let best = Infinity;
  for (const v of vs) best = Math.min(best, Math.hypot(d(v.x, c.x - tam[0] / 2, c.x + tam[0] / 2), d(v.y, c.y - tam[1] / 2, c.y + tam[1] / 2), d(v.z, c.z - tam[2] / 2, c.z + tam[2] / 2)));
  return best;
}

/** Vértices de las mallas que cuelgan del hueso, en su marco local: la carne real, no su caja (los hombros son más
 *  estrechos que la caja del torso y una antena pegada a la esquina quedaría flotando en el aire). */
function vertsHueso(o: THREE.Object3D): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const c of o.children) {
    const m = c as THREE.Mesh;
    const p = m.isMesh ? m.geometry?.attributes?.position : undefined;
    if (!p) continue;
    m.updateMatrix();
    for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrix));
  }
  return out;
}

/** Ranura de reserva (el procedural no trae `mat_*`): mismo nombre, así `tintMaterial` y `fuseSegments` lo reconocen. */
const EQUIPO_MAT = new Map<string, THREE.MeshStandardMaterial>();
function equipoMat(ranura: string): THREE.MeshStandardMaterial {
  let m = EQUIPO_MAT.get(ranura);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ name: `mat_${ranura}`, color: 0x808080, metalness: 0.45, roughness: 0.5 });
    EQUIPO_MAT.set(ranura, m);
  }
  return m;
}

/**
 * Materiales del propio modelo por ranura. Se usan en lugar de crear materiales nuevos: `useModel` clona uno por
 * material de origen, así que compartir el del GLB evita cuatro clones y cuatro `gore.warm` por enemigo.
 */
function ranurasDelModelo(root: THREE.Object3D): Map<string, THREE.Material> {
  const map = new Map<string, THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || /^equipo_/.test(m.name)) return;
    const mt = m.material as THREE.Material;
    if (mt?.name && !map.has(mt.name)) map.set(mt.name, mt);
  });
  return map;
}

/** La bola kamikaze se queda como está: ni detalle, ni prendas, ni diseños. */
export const AS_IS = /^roller$/;
/** Y en el combate, ella y los dos granaderos: se plantan donde siempre (sin rodeo ni coberturas), aunque estrenen cuerpo. */
export const SIN_RODEO = /^(gunner|cybergrenadier|roller)$/;
/** Prendas de un tipo, fundidas por (hueso, ranura) para no añadir una llamada de dibujo por caja. */
const EQUIPO_CACHE = new Map<string, { hueso: string; ranura: string; geo: THREE.BufferGeometry }[]>();
function equipoDe(kindKey: string, rig: Map<string, THREE.Object3D>, root: THREE.Object3D, mochila: Mochila = "caja") {
  const ck = AS_IS.test(kindKey) ? kindKey : `${kindKey}|${mochila}`; let g = EQUIPO_CACHE.get(ck);
  if (g) return g;
  const S = HUMANOID_SILUETA[kindKey], grupos = new Map<string, THREE.BufferGeometry[]>();
  for (const p of S?.equipo || []) {
    const hueso = rig.get(p.hueso) ?? root.getObjectByName(p.hueso);
    const caja = hueso && cajaHueso(hueso);
    if (!caja) continue; // (modelo sin ese hueso: se omite la prenda, no se inventa una posición)
    // Se busca el punto de la cara donde de verdad hay carne: la caja del torso envuelve hombreras y arma, así que
    // una antena pegada a su esquina caería al vacío. Se acercar al centro de la cara hasta tocar el modelo.
    const carne = vertsHueso(hueso);
    const k = [1, 0.72, 0.5, 0.34, 0.18, 0].find((f) => !carne.length || distCajaVerts(lugarPrenda(caja, p, f), p.tam, carne) < 0.012) ?? 0;
    const geo = AS_IS.test(kindKey) ? new THREE.BoxGeometry(p.tam[0], p.tam[1], p.tam[2]) : gearGeometry(p.hueso, p.cara, p.tam, mochila);
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(lugarPrenda(caja, p, k)));
    const kk = `${p.hueso}|${p.ranura}`;
    (grupos.get(kk) ?? grupos.set(kk, []).get(kk)!).push(geo);
  }
  g = [...grupos].map(([k, geos]) => ({ hueso: k.split("|")[0], ranura: k.split("|")[1], geo: share(mergeGeometries(geos, false) || geos[0]) }));
  EQUIPO_CACHE.set(ck, g);
  return g;
}

/** Humanoides de Tripo (24/12): ~8.000 triángulos con el equipo modelado y versión ligera en `enemigos/lejos/`. */
export const DETALLADOS: ReadonlySet<string> = new Set<HumanoidShape>(["androide_ligero", "soldado_base", "soldado_comandante", "soldado_francotirador", "soldado_pesado", "humanoide_asesino", "humanoide_berserker", "humanoide_invocador", "soldado_tirador", "soldado_granadero", "soldado_zapador", "soldado_capitan"]);

/**
 * PASO 2 (16/12): proporción y bulto propios por tipo. Se llama al montar el modelo (`Dummy.useModel`), DESPUÉS
 * de `humanoidBasePose` y ANTES de la muñeca y el arma, sobre la copia de un solo enemigo.
 *
 * Solo escala los huesos `mov_*` que ya existen y añade mallas `equipo_*` colgadas de ellos: el esqueleto, los
 * nombres de pivote y `userData.rest` (posición y rotación) no cambian, y la animación no escribe `scale`, así
 * que alerta, carrera, impacto y ragdoll siguen igual. Las prendas usan las ranuras `mat_*` del pack, entran en
 * `fuseSegments` (se funden con las piezas del mismo hueso: ni dibujadas ni memoria extra) y no son caja de
 * impacto nueva: su zona es la del hueso al que van pegadas.
 */
export function humanoidSilhouette(root: THREE.Object3D, rig: Map<string, THREE.Object3D>, kindKey: string, mochila: Mochila = "caja") {
  const S = HUMANOID_SILUETA[kindKey];
  if (!S) return;
  // (los detallados ya traen su silueta: el estirón por tipo, pensado para los modelos viejos, los deformaba; queda un tercio)
  const detallado = DETALLADOS.has(root.name.replace("modelo_", "")), K = detallado ? 0.35 : 1;
  const pone = (n: string, s: [number, number, number] | number) => {
    const o = rig.get(n) ?? root.getObjectByName(n);
    if (!o) return;
    const v = (typeof s === "number" ? [s, s, s] : s).map((x) => 1 + (x - 1) * K);
    o.scale.set(v[0], v[1], v[2]);
  };
  if (S.torso) pone("mov_torso", S.torso);
  if (S.cabeza) pone("mov_cabeza", S.cabeza);
  if (S.brazo) for (const s of ["der", "izq"]) pone(`mov_brazo_${s}`, S.brazo);
  if (S.muslo) for (const s of ["der", "izq"]) pone(`mov_muslo_${s}`, S.muslo);
  const ranuras = ranurasDelModelo(root);
  // (los soldados de Tripo ya traen bolsas, correas y placas modeladas: los bultos por código encima estorban)
  if (detallado) { root.updateMatrixWorld(true); return; }
  for (const prenda of equipoDe(kindKey, rig, root, mochila)) {
    const hueso = rig.get(prenda.hueso) ?? root.getObjectByName(prenda.hueso);
    if (!hueso) continue;
    const m = new THREE.Mesh(prenda.geo, ranuras.get(`mat_${prenda.ranura}`) ?? equipoMat(prenda.ranura));
    m.name = `equipo_${kindKey}_${prenda.hueso}_${prenda.ranura}`;
    m.castShadow = true; m.receiveShadow = true;
    m.userData.zone = humanoidZoneOf(hueso); // (la misma zona que las piezas del hueso: mochila = cuerpo)
    hueso.add(m);
  }
  root.updateMatrixWorld(true);
}

/** Cuelga piezas de armadura ya medidas (grados.ts) de sus huesos, con el material de su ranura y la zona de impacto del hueso. */
export function vistePiezas(root: THREE.Object3D, piezas: { hueso: string; geo: THREE.BufferGeometry; ranura: Prenda["ranura"] }[]) {
  const R = ranurasDelModelo(root);
  for (const p of piezas) { const h = root.getObjectByName(p.hueso); if (!h) { p.geo.dispose(); continue; } const m = new THREE.Mesh(p.geo, R.get(`mat_${p.ranura}`) ?? equipoMat(p.ranura)); m.name = `grado_${p.hueso}`; m.userData.diseno = true; /* (también de lejos: es silueta) */ m.castShadow = m.receiveShadow = true; m.userData.zone = humanoidZoneOf(h); h.add(m); }
  root.updateMatrixWorld(true);
}

/**
 * Los GLB comprimidos (posición en 16 bits) guardan su tamaño en la ESCALA del nodo, y aquí la escala de los `mov_*` es del
 * juego (`humanoidSilhouette` la fija por tipo): se pasa a los vértices y el nodo se queda a 1. Solo para los `DETALLADOS`.
 */
export function sinEscala(root: THREE.Object3D, todos = false) {
  const es = (n: string) => (todos ? n !== "" && n !== root.name : /^(mov_|pelvis)/.test(n)), suelta = (n: string) => (todos ? true : /^(mov_[a-z]+(_izq|_der)?|pelvis)$/.test(n));
  // Un segmento de un solo material llega como malla y no como grupo: se le pone su nodo encima, como a los demás
  for (const o of root.getObjectsByProperty("isMesh", true) as THREE.Mesh[]) {
    if (!suelta(o.name) || es(o.parent?.name ?? "")) continue;
    const n = new THREE.Group(); n.name = o.name; n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); o.parent!.add(n);
    for (const c of [...o.children]) n.add(c); n.add(o); o.name += "_1"; o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.set(1, 1, 1);
  }
  const L: THREE.Object3D[] = []; root.traverse((o) => { if (o !== root && es(o.name) && Math.abs(o.scale.x - 1) + Math.abs(o.scale.y - 1) + Math.abs(o.scale.z - 1) > 1e-6) L.push(o); });
  for (const o of L) {
    const e = o.scale.clone(); o.scale.set(1, 1, 1);
    for (const c of [o, ...o.children]) {
      const m = c as THREE.Mesh; if (c !== o) c.position.multiply(e); if (!m.isMesh) continue;
      const a = m.geometry.attributes.position, P = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { P[i * 3] = a.getX(i) * e.x; P[i * 3 + 1] = a.getY(i) * e.y; P[i * 3 + 2] = a.getZ(i) * e.z; }
      m.geometry.setAttribute("position", new THREE.BufferAttribute(P, 3)); m.geometry.boundingBox = null; m.geometry.boundingSphere = null;
    }
  }
}

const bases = new Map<ModelShape | HumanoidShape, Promise<THREE.Group | null>>();
const ready = new Map<ModelShape | HumanoidShape, THREE.Group>();
function loadBase(s: ModelShape | HumanoidShape): Promise<THREE.Group | null> {
  let p = bases.get(s);
  if (!p) {
    p = new GLTFLoader().loadAsync(isHumanoidShape(s) ? humanoidModelUrl(s) : enemyModelUrl(s)).then((g) => { if (isHumanoidShape(s)) { if (DETALLADOS.has(s)) sinEscala(g.scene); splitFeet(g.scene); } else if (conLejos(s)) sinEscala(g.scene, true); shareGeometry(g.scene); ready.set(s, g.scene); return g.scene; }).catch(() => null);
    bases.set(s, p);
  }
  return p;
}
/** Versión ligera de un humanoide o robot detallado: las mallas de cada segmento por nombre de nodo (null si no ha llegado o no tiene). */
const lejos = new Map<ModelShape | HumanoidShape, Map<string, THREE.Mesh[]>>();
export const lejosDe = (s: string): ReadonlyMap<string, THREE.Mesh[]> | null => lejos.get(s as HumanoidShape) ?? null;
async function loadLejos(s: ModelShape | HumanoidShape) {
  const robot = !isHumanoidShape(s); if (lejos.has(s) || !(robot ? conLejos(s) : DETALLADOS.has(s))) return;
  const g = await new GLTFLoader().loadAsync(`./enemigos/lejos/${robot ? FILE[s as ModelShape] : s}.glb`).catch(() => null); if (!g) return;
  sinEscala(g.scene, robot); if (!robot) splitFeet(g.scene); shareGeometry(g.scene);
  const r = new Map<string, THREE.Mesh[]>();
  g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) (r.get(o.parent!.name) ?? r.set(o.parent!.name, []).get(o.parent!.name)!).push(m); });
  lejos.set(s, r);
}
/** Copia del GLB (materiales compartidos: `Dummy` los clona luego con su plano de recorte). */
function cloneBase(b: THREE.Group) { const c = b.clone(true); c.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name === "" && o.parent) m.name = o.parent.name; }); return c; }

/** Precarga de los modelos (al arrancar el juego). Devuelve una promesa para que la pantalla de carga pueda
 *  esperar a que todos los GLB estén listos antes de destapar el destino. */
export function preloadEnemyModels(): Promise<void> {
  return Promise.all([...MODEL_SHAPES, ...ROBOT_SHAPES, ...CORE_SHAPES, ...HUMANOID_SHAPES].map((s) => Promise.all([loadBase(s), loadLejos(s)]))).then(() => undefined);
}
/** Las piezas de los diseños (`enemydesign.ts`), hechas ya en la carga: amoldar una placa cuesta unos milisegundos la primera vez y no debe caer a mitad de un tiroteo. */
export async function preparaDisenos(): Promise<void> {
  for (const [s, b] of ready) { const h = isHumanoidShape(s); if (!conDisenos(s, h, DETALLADOS.has(s as HumanoidShape))) continue; for (const d of [1, 2, 3] as const) ponDiseno(cloneBase(b), s, d, h); await new Promise((r) => setTimeout(r, 0)); }
  sueltaCarnes();
}
/** Modelo ya cargado o, si aún no ha llegado (o no hay GLB), el procedural. */
export function enemyModelNow(s: ModelShape): EnemyModel {
  const b = ready.get(s);
  return b ? wrap(cloneBase(b), s, true) : wrap(buildProcedural(s), s, false);
}
/** Dron, araña, bola o torreta de GLB, o null si aún no ha llegado (el robot hecho por código hace de reserva). */
export function robotModelNow(s: ModelShape): EnemyModel | null { const b = ready.get(s); return b ? wrap(cloneBase(b), s, true) : null; }
/** Promesa del modelo GLB (null si no carga). */
export async function loadEnemyModel(s: ModelShape): Promise<EnemyModel | null> {
  if (CODE_SHAPES.includes(s)) return null; // (ya está entero: no hay GLB que lo sustituya)
  const b = await loadBase(s); return b ? wrap(cloneBase(b), s, true) : null;
}
/** Humanoide GLB ya cargado, o null si aún no ha llegado (el muñeco de primitivas hace de reserva). */
export function humanoidModelNow(s: HumanoidShape): EnemyModel | null {
  const b = ready.get(s);
  return b ? wrap(cloneBase(b), s, true) : null;
}
/** Promesa del humanoide GLB (null si no carga). */
export async function loadHumanoidModel(s: HumanoidShape): Promise<EnemyModel | null> {
  const b = await loadBase(s); return b ? wrap(cloneBase(b), s, true) : null;
}

// ---------- Respaldo procedural (mismas piezas y pivotes que el GLB, sin el detalle) ----------
const M = (color: number, metal = 0.6, rough = 0.45, emissive = 0, ei = 0) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, emissive, emissiveIntensity: ei });
/** Malla con nombre y girada (con `Object.assign` sobre `rotation`, que es de solo lectura, daba error y el robot no aparecía). */
const turned = (m: THREE.Mesh, name: string, x: number, y: number, z: number) => { m.name = name; m.rotation.set(x, y, z); return m; };
function buildProcedural(s: ModelShape): THREE.Group {
  if (s === "brote") return buildBrote(); if (s === "nodulo") return buildNodulo();
  const g = new THREE.Group();
  const box = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D = g) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.name = name; m.position.set(x, y, z); parent.add(m); return m;
  };
  const pivot = (name: string, x: number, y: number, z: number) => { const p = new THREE.Group(); p.name = name; p.position.set(x, y, z); g.add(p); return p; };
  if (s === "hound") {
    const paint = M(0x161211, 0.4, 0.55), steel = M(0x525e6e, 0.8, 0.35), eye = M(0x200404, 0.2, 0.4, 0xff1a0a, 3);
    box("lomo", 0.8, 0.26, 0.34, -0.02, 0.58, 0, paint); box("peto", 0.28, 0.3, 0.3, 0.32, 0.62, 0, steel);
    box("craneo", 0.3, 0.2, 0.24, 0.52, 0.74, 0, paint); box("visor", 0.04, 0.05, 0.2, 0.67, 0.76, 0, eye);
    const jaw = pivot("mov_mandibula", 0.48, 0.6, 0); box("mov_mandibula_m", 0.26, 0.06, 0.18, 0.12, 0.02, 0, steel, jaw);
    [[0.245, 0.521, 0.13], [0.245, 0.521, -0.13], [-0.286, 0.505, 0.124], [-0.286, 0.505, -0.124]].forEach(([x, y, z], i) => {
      const p = pivot(`mov_pata_${i + 1}`, x, y, z); box(`mov_pata_${i + 1}_m`, 0.08, 0.5, 0.08, 0, -0.25, 0, steel, p);
    });
  } else if (s === "repairer") {
    const paint = M(0x0c0f13, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), green = M(0x0a2a10, 0.2, 0.4, 0x1aff4a, 2.5);
    box("casco", 0.46, 0.22, 0.4, 0, 0, 0, paint); box("franja_verde_1", 0.47, 0.03, 0.41, 0, 0.05, 0, green);
    box("camara_lente", 0.06, 0.1, 0.1, 0.25, -0.02, 0, green);
    [[0.26, 0.15, -0.28], [-0.31, 0.15, -0.28], [-0.31, 0.15, 0.28], [0.26, 0.15, 0.28]].forEach(([x, y, z], i) => {
      box(`brazo_rotor_${i + 1}`, Math.abs(x), 0.04, 0.05, x / 2, 0.1, z / 2, steel).rotation.y = Math.atan2(-z, x);
      const p = pivot(`mov_rotor_${i + 1}`, x, y, z); box(`mov_rotor_${i + 1}_m`, 0.34, 0.012, 0.04, 0, 0, 0, M(0x111111, 0.3, 0.6), p);
    });
    const arm = pivot("mov_brazo", 0.088, 0.076, 0.17); box("mov_brazo_m", 0.3, 0.04, 0.04, 0.15, 0, 0, steel, arm);
  } else if (s === "gunroller") {
    const paint = M(0x1a1d22, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), orange = M(0x301000, 0.2, 0.4, 0xff7a1a, 2.5);
    const wheel = pivot("mov_rueda", 0, 0.28, 0); wheel.add(turned(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 16), M(0x0a0a0a, 0.1, 0.9)), "mov_rueda_m", Math.PI / 2, 0, 0));
    box("chasis", 0.5, 0.3, 0.34, 0.02, 0.56, 0, paint); box("proa", 0.06, 0.12, 0.24, 0.29, 0.58, 0, orange);
    const tur = pivot("mov_torreta", 0, 0.74, 0); box("mov_torreta_m", 0.34, 0.12, 0.2, 0.08, 0.04, 0, steel, tur); box("canon_m", 0.3, 0.04, 0.04, 0.3, 0.05, 0, steel, tur);
  } else if (s === "bomber") {
    const paint = M(0x1a1d22, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), orange = M(0x301000, 0.2, 0.4, 0xff7a1a, 2.5);
    box("casco", 0.62, 0.24, 0.44, 0, 0, 0, paint); box("ojo_lente", 0.06, 0.1, 0.12, 0.33, 0, 0, orange);
    [[0.42, 0.17, -0.4], [0.42, 0.17, 0.4], [-0.37, 0.17, -0.4], [-0.37, 0.17, 0.4]].forEach(([x, y, z], i) => {
      box(`brazo_${i + 1}`, 0.05, 0.04, Math.abs(z), x * 0.8, 0.1, z / 2, steel);
      const p = pivot(`mov_rotor_${i + 1}`, x, y, z); box(`mov_rotor_${i + 1}_m`, 0.4, 0.012, 0.05, 0, 0, 0, M(0x111111, 0.3, 0.6), p);
    });
    for (let i = 0; i < 4; i++) box(`carga_${i + 1}`, 0.16, 0.08, 0.08, (i < 2 ? 0.1 : -0.12), -0.18, (i % 2 ? 0.1 : -0.1), M(0x3a3020, 0.4, 0.5));
  } else if (s === "swarmling") {
    const paint = M(0x1a1416, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), red = M(0x200404, 0.2, 0.4, 0xff1a0a, 3);
    box("lomo", 0.24, 0.12, 0.22, -0.02, 0.18, 0, paint); box("visor", 0.03, 0.04, 0.12, 0.12, 0.2, 0, red);
    for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2); const p = pivot(`mov_pata_${i + 1}`, 0.08 - k * 0.08, 0.17, side * 0.1); box(`mov_pata_${i + 1}_m`, 0.03, 0.03, 0.2, 0, -0.07, side * 0.1, steel, p).rotation.x = side * 0.7; }
  } else if (s === "mech") {
    const paint = M(0x2a2620, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), amber = M(0x301800, 0.2, 0.4, 0xffaa2a, 2.5);
    const torso = pivot("mov_torso", 0, 1.498, 0); box("mov_torso_m", 0.9, 0.8, 1.0, 0, 0.35, 0, paint, torso); box("visor_m", 0.05, 0.12, 0.4, 0.46, 0.45, 0, amber, torso);
    for (const [n, z] of [["der", 0.38], ["izq", -0.38]] as const) { const leg = pivot(`mov_pierna_${n}`, 0, 1.448, z); box(`mov_pierna_${n}_m`, 0.3, 1.45, 0.3, 0, -0.72, 0, steel, leg); }
    for (const [n, z] of [["der", 0.6], ["izq", -0.6]] as const) { const arm = new THREE.Group(); arm.name = `mov_brazo_${n}`; arm.position.set(0, 2.098 - 1.498, z); torso.add(arm); box(`mov_brazo_${n}_m`, 0.9, 0.3, 0.3, 0.35, -0.15, 0, steel, arm); }
  } else if (s === "core") {
    // Jefe final «El Núcleo»: esfera blindada (Ø ~2,4 m, centro a 1,2 m del origen) con 6 pétalos de coraza que se
    // abren en flor (pivotes mov_petalo_1..6, giran en su eje local Z). Dentro, la esfera de luz (nucleo_luz).
    const paint = M(0x2a2f36, 0.7, 0.42);
    const plate = new THREE.MeshStandardMaterial({ color: 0x707c89, metalness: 0.9, roughness: 0.28, side: THREE.DoubleSide });
    const light = M(0x1a1004, 0.2, 0.4, 0xffb060, 1.15); light.name = "nucleo_luz";
    const filo = M(0x2a1000, 0.2, 0.4, 0xffa040, 1.6);
    { const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 14), light); nuc.name = "nucleo_luz"; nuc.position.y = 1.2; g.add(nuc); }
    { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.05, 6, 36), filo); ring.name = "anillo_nucleo"; ring.rotation.x = Math.PI / 2; ring.position.y = 1.2; g.add(ring); }
    { const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.42, 10), paint); hub.name = "cubierta"; hub.position.y = 2.05; g.add(hub); }
    for (let i = 0; i < 6; i++) {
      // (casquete esférico colgando de la bisagra superior: al girar el pivote se abre como un pétalo)
      const p = pivot(`mov_petalo_${i + 1}`, 0, 2.16, 0); p.rotation.y = (i / 6) * Math.PI * 2;
      const lune = new THREE.Mesh(new THREE.SphereGeometry(1.02, 6, 12, Math.PI - Math.PI / 6, (Math.PI / 3) * 0.92, 0.14, Math.PI - 0.28), plate);
      lune.name = `mov_petalo_${i + 1}_m`; lune.position.y = -0.96; lune.castShadow = true; p.add(lune);
      box(`filo_${i + 1}`, 0.07, 0.07, 0.5, 0.98, -1.2, 0, filo, p); // (marca luminosa en el borde de fuera)
    }
  } else if (s === "coremod") {
    // Módulo del núcleo: octaedro de luz con dos aros metálicos giratorios (mov_anillo) y dos soportes.
    const paint = M(0x1c2128, 0.6, 0.45), steel = M(0x525e6e, 0.8, 0.35);
    const light = M(0x241000, 0.2, 0.4, 0xffb060, 2.6); light.name = "nucleo_luz";
    const nuc = pivot("mov_nucleo", 0, 0, 0);
    { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), light); o.name = "nucleo_luz"; nuc.add(o); }
    const ring = pivot("mov_anillo", 0, 0, 0);
    { const o = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.06, 6, 24), steel); o.name = "mov_anillo_m"; ring.add(o); }
    { const o = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.045, 6, 24), steel); o.name = "aro_2"; o.rotation.y = Math.PI / 2; ring.add(o); }
    for (const [n, z] of [[1, 0.66], [2, -0.66]] as const) box(`soporte_${n}`, 0.12, 0.16, 0.12, 0, 0, z, paint);
  } else {
    const paint = M(0x0b1015, 0.5, 0.5), steel = M(0x525e6e, 0.8, 0.35), cyan = M(0x042a34, 0.2, 0.4, 0x2ad8ff, 2.5);
    const shield = new THREE.MeshStandardMaterial({ color: 0x46b8ff, emissive: 0x1a80e6, emissiveIntensity: 1, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    box("casco", 0.42, 0.34, 0.42, 0, 0.42, 0, paint); box("domo_sensor", 0.16, 0.12, 0.16, 0.02, 0.66, 0, cyan);
    const ring = pivot("mov_anillo", 0, 0.126, 0); ring.add(turned(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 20), steel), "mov_anillo_m", Math.PI / 2, 0, 0));
    const can = pivot("mov_canon", 0.19, 0.54, 0); box("mov_canon_m", 0.34, 0.07, 0.07, 0.17, 0, 0, steel, can);
    box("escudo_panel_1", 0.03, 0.5, 0.62, 0.5, 0.4, 0, shield);
  }
  return g;
}
