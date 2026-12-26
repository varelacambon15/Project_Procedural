// Ajuste en vivo de la guardia de los puños (SOLO exe de pruebas, 13/12): el usuario mueve y gira cada puño con el
// teclado y lo guarda. Cuando estén elegidos, los valores se fijan en gun.ts y este fichero se borra.
import * as THREE from "three";
import type { HandPose } from "./arms";
import { handBasis } from "./arms";
import { settings } from "./settings";

// Punto de partida: la postura que el usuario dio por buena de base (ajuste por puntos a su referencia).
const BASE = {
  R: { pos: [0.161, -0.095, -0.267], open: 0.006, palm: 0, rest: [0.19, -0.104, -0.36] },
  L: { pos: [-0.169, -0.097, -0.312], open: 0.028, palm: 0, rest: [-0.19, -0.11, -0.36] },
} as const;

/** [clave, texto, paso, ¿se invierte en la mano izquierda?] */
const PARAMS = [
  ["pitch", "Inclinar (adelante / hacia ti)", 0.08, false],
  ["yaw", "Girar (dentro / fuera)", 0.08, true],
  ["roll", "Palma: girar el puño sobre su eje", 0.08, true],
  ["x", "Separar", 0.008, true],
  ["y", "Altura", 0.008, false],
  ["z", "Alejar / acercar", 0.01, false],
  ["swing", "Pulgar: cruzar", 0.1, false],
  ["turn", "Pulgar: girar", 0.1, false],
  ["th0", "Pulgar: doblar base", 0.1, false],
  ["th2", "Pulgar: doblar punta", 0.1, false],
  ["scale", "Mano: tamaño", 0.05, false],
  ["knu", "Dedos: cerrar nudillo", 0.08, false],
  ["mid", "Dedos: cerrar falange media", 0.08, false],
  ["tip", "Dedos: cerrar punta", 0.08, false],
] as const;
type Key = (typeof PARAMS)[number][0];
type Deltas = { R: Partial<Record<Key, number>>; L: Partial<Record<Key, number>> };
// (19/12) Clave nueva: la guardia cambió de base y los ajustes guardados sobre la anterior la volverían a torcer.
const STORE = "pp-punos-ajuste-3";
/** Ajustes fijados de la guardia: posición, dedos apretados y puño grueso. (19/12: sin giros; la orientación es `GUARD`.) */
const BAKE: Record<string, number> = { y: -0.035, z: 0.02, x: 0, knu: 0.12, mid: 0.22, tip: 0.28, scale: 1.18 };
/**
 * Guardia en reposo de la mano DERECHA en el espacio de la cámara (la izquierda, en espejo en X). `knuckles` = eje de la
 * mano (muñeca → nudillos); `back` = dorso. 19/12-b, referencias del usuario (puente/capturas/punos/referencias): guardia
 * de boxeo con los puños algo altos, nudillos arriba/al frente, PALMAS HACIA DENTRO en diagonal hacia la cámara (se ven
 * las falanges medias en fila y el pulgar cruzado delante) y el antebrazo en la misma línea que la mano (muñeca recta)
 * entrando desde la esquina inferior hacia el centro. (La 19/12-a, con el dorso plano arriba, se veía peor.)
 */
export const FIST_GUARD = { knuckles: [-0.32, 0.78, -0.54], back: [0.8, 0, -0.6] } as const;
/** Golpe directo (mano derecha; la izquierda en espejo): nudillos al blanco, palma hacia dentro y abajo, muñeca recta. */
export const FIST_HIT = { knuckles: [-0.45, 0.33, -0.83], back: [0.7, 0.7, 0.1] } as const;
/**
 * Pulgar (19/12-b, buscado sobre los huesos del guante `brazo_v2_*.glb`): doblado y CRUZADO por fuera de las falanges
 * medias del índice y del corazón, sin tocarlas (≥ 16 mm entre ejes) ni pasar de la línea de nudillos. El pulgar del
 * guante no llega desde su base de reposo (se quedaba al lado del índice o lo atravesaba), así que su base se saca
 * 16 mm hacia fuera y 16 mm hacia la palma (`THUMB_SHIFT`, marco del hueso `hand`) y sus falanges se pliegan 60°/60°.
 */
const THUMB_BASE = { R: [0.0375, -0.6804, 0.1735, 0.711], L: [0.0375, 0.6804, -0.1735, 0.711] } as const;
/** Oposición (× lado) y flexión de las dos falanges del pulgar del puño. */
export const FIST_THUMB = [-0.857, 1.05, 1.055] as const;
/** Desplazamiento de la base del pulgar (m; x hacia fuera, se refleja en la izquierda). */
export const THUMB_SHIFT = [0.016, -0.0064, 0.016] as const;
/** Gancho ascendente del remate (mano derecha): nudillos arriba y al frente, dorso hacia el blanco, codo debajo. */
export const FIST_UPPER = { knuckles: [-0.34, 0.76, -0.56], back: [0.42, 0.5, -0.76] } as const;

/** Un golpe en el instante `k` (0..1 de su duración): carga, extensión, vuelta y rebote del impacto. */
export interface PunchPhase { /** 1 = directo de izquierda, 2 = cruzado de derecha, 3 = gancho ascendente. */ step: 1 | 2 | 3; wind: number; ext: number; back: number; jolt: number }
const smooth = (x: number) => x * x * (3 - 2 * x);
/**
 * Ritmo del puñetazo: carga corta hacia atrás, extensión que acelera hasta el contacto (k = 0,27; el daño se resuelve en
 * 0,28), el puño se clava un instante con un rebote seco y vuelve por debajo a la guardia.
 */
export function punchPhase(step: 1 | 2 | 3, k: number): PunchPhase {
  const kw = step === 3 ? 0.12 : 0.08, kh = 0.27, ks = step === 3 ? 0.46 : 0.4;
  if (k <= 0 || k >= 1) return { step, wind: 0, ext: 0, back: 0, jolt: 0 };
  const wind = k < kw ? Math.sin((k / kw) * Math.PI / 2) : Math.max(0, 1 - (k - kw) / ((kh - kw) * 0.8));
  if (k < kh) return { step, wind, ext: k < kw ? 0 : Math.pow((k - kw) / (kh - kw), 1.45), back: 0, jolt: 0 };
  const h = (k - 0.33) / (ks - 0.33), jolt = h > 0 && h < 1 ? Math.sin(h * Math.PI) * (1 - h) : 0;
  if (k < ks) return { step, wind: 0, ext: 1, back: 0, jolt };
  const u = (k - ks) / (1 - ks), e = smooth(1 - (1 - u) * (1 - u)); // (sale rápido del contacto y frena al llegar a la guardia)
  return { step, wind: 0, ext: 1 - e, back: Math.sin(e * Math.PI), jolt: 0 };
}
const HANDS = ["las dos", "derecha", "izquierda"] as const;

let d: Deltas = { R: {}, L: {} };
let open = false, sel = 0, hand = 0, note = "";
let box: HTMLDivElement | null = null;

function save(final: boolean) {
  try { localStorage.setItem(STORE, `PUNOS_AJUSTE ${JSON.stringify({ final, d })} FIN_PUNOS`); } catch { /* sin almacenamiento */ }
}

function draw() {
  if (!box) return;
  box.style.display = open ? "block" : "none";
  const val = (k: Key) => (hand === 2 ? d.L[k] : d.R[k]) ?? 0;
  box.textContent = [
    `AJUSTE DE PUÑOS  (mano: ${HANDS[hand]})`,
    ...PARAMS.map(([k, label], i) => `${i === sel ? ">" : " "} ${label.padEnd(36)} ${val(k) >= 0 ? "+" : ""}${val(k).toFixed(3)}`),
    "",
    "Flechas arriba/abajo: elegir   izquierda/derecha: cambiar (Mayús = fino)",
    "H: cambiar de mano   Retroceso: deshacer este   Intro: GUARDAR   F4: cerrar",
    note,
  ].join("\n");
}

function onKey(e: KeyboardEvent) {
  if (e.code === "F4") { open = !open; note = ""; draw(); e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (!open) return;
  const [key, , step] = PARAMS[sel];
  const sides = hand === 0 ? (["R", "L"] as const) : hand === 1 ? (["R"] as const) : (["L"] as const);
  if (e.code === "ArrowUp") sel = (sel + PARAMS.length - 1) % PARAMS.length;
  else if (e.code === "ArrowDown") sel = (sel + 1) % PARAMS.length;
  else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
    const inc = (e.code === "ArrowRight" ? 1 : -1) * step * (e.shiftKey ? 0.25 : 1);
    for (const s of sides) d[s][key] = +((d[s][key] ?? 0) + inc).toFixed(4);
    note = ""; save(false);
  } else if (e.code === "KeyH") hand = (hand + 1) % 3;
  else if (e.code === "Backspace") { for (const s of sides) delete d[s][key]; save(false); }
  else if (e.code === "Enter") { save(true); note = "GUARDADO. Ya puedes cerrar el juego."; }
  else return;
  e.preventDefault(); e.stopImmediatePropagation(); draw();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  try {
    const m = /PUNOS_AJUSTE (.*) FIN_PUNOS/.exec(localStorage.getItem(STORE) ?? "");
    if (m) d = (JSON.parse(m[1]) as { d: Deltas }).d;
  } catch { /* valores de fábrica */ }
  // Panel de desarrollo: solo con el modo dev del ajuste (el patrón del proyecto, como en main.ts con
  // la física o los súperes). Antes el F4 y su panel capturaban el teclado en la build normal.
  if (settings.dev) {
    window.addEventListener("keydown", onKey, true);
    const mount = () => {
      box = document.createElement("div");
      box.style.cssText = "position:fixed;left:16px;top:90px;z-index:99999;background:rgba(0,0,0,.78);color:#fff;font:14px/1.5 Consolas,monospace;padding:12px 16px;white-space:pre;border:1px solid #ffb347;pointer-events:none";
      document.body.appendChild(box); draw();
    };
    if (document.body) mount(); else window.addEventListener("DOMContentLoaded", mount);
  }
}

/** Aplica la guardia ajustada sobre la pose del puño; `punch` la lleva al golpe y la devuelve. */
export function tuneFist(side: 1 | -1, p: HandPose, punch: PunchPhase | null): HandPose {
  const s = side > 0 ? "R" : "L", b = BASE[s], t = d[s];
  const x = (k: string) => (BAKE[k] ?? 0) + ((t as Record<string, number>)[k] ?? 0);
  const get = (k: Key) => x(k) * (side < 0 && PARAMS.find((p) => p[0] === k)![3] ? -1 : 1);
  const offset = new THREE.Vector3(b.pos[0] - b.rest[0] + get("x"), b.pos[1] - b.rest[1] + get("y"), b.pos[2] - b.rest[2] + get("z"));
  const v = (a: readonly number[]) => new THREE.Vector3(side * a[0], a[1], a[2]).normalize();
  const knuckles = v(FIST_GUARD.knuckles);
  // (los giros del ajuste en vivo, si los hay, encima de la guardia: inclinar/girar en la cámara y la palma sobre su eje)
  const guard = new THREE.Quaternion().setFromEuler(new THREE.Euler(get("pitch"), get("yaw"), 0)).multiply(handBasis(knuckles, v(FIST_GUARD.back)));
  guard.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1).applyQuaternion(guard), b.palm + get("roll")));
  // Antebrazo en la línea de la mano (muñeca recta): el eje de los nudillos de la guardia ya ajustada
  const pos = p.pos.clone().add(offset); let orient = guard, fore = new THREE.Vector3(0, 0, -1).applyQuaternion(guard);
  if (punch) {
    // El puño viaja desde donde esté (también corriendo) hacia el centro y el antebrazo se estira desde su esquina con la
    // muñeca recta. Directo y cruzado (referencias del usuario): nudillos al frente y dorso arriba. Remate: baja, y sube.
    const { step, wind, ext, back, jolt } = punch, up = step === 3;
    const to = up ? new THREE.Vector3(side * 0.035, 0.012, -0.5) : step === 2 ? new THREE.Vector3(side * 0.02, -0.062, -0.565) : new THREE.Vector3(side * 0.035, -0.07, -0.545);
    pos.lerp(to, ext);
    if (up) { pos.y -= 0.022 * wind + 0.045 * Math.sin(ext * Math.PI) * (back > 0 ? 0 : 1); pos.z += 0.028 * wind; pos.x += side * 0.015 * wind; pos.y += 0.022 * Math.max(0, jolt); }
    else { pos.z += (step === 2 ? 0.07 : 0.05) * wind; pos.x += side * 0.012 * wind; pos.y -= 0.008 * wind; }
    pos.z += (up ? 0.012 : 0.02) * jolt; pos.y -= 0.045 * back; pos.x += side * 0.012 * back;
    const aim = up ? FIST_UPPER : FIST_HIT;
    orient = guard.clone().slerp(handBasis(v(aim.knuckles), v(aim.back)), ext); fore = new THREE.Vector3(0, 0, -1).applyQuaternion(orient); // (brazo y puño en la misma diagonal)
  }
  const phal = p.curl.phal?.map((f) => (f ? [(f[0] ?? 0) + x("knu"), (f[1] ?? 0) + x("mid"), (f[2] ?? 0) + x("tip")] : f)) as typeof p.curl.phal;
  const thumbPhal = [(FIST_THUMB[0] + get("th0")) * side, FIST_THUMB[1] + x("th1"), FIST_THUMB[2] + get("th2"), 0] as [number, number, number, number];
  const curl = { ...p.curl, phal, thumbBase: THUMB_BASE[s], thumbShift: THUMB_SHIFT, thumbPhal };
  return { ...p, pos, orient, foreDir: fore, foreMix: 1, curl, thumbSwing: get("swing"), thumbTurn: get("turn"), open: b.open, handScale: x("scale") };
}
