// Ajuste en vivo de la guardia de los puños (SOLO exe de pruebas, 13/12): el usuario mueve y gira cada puño con el
// teclado y lo guarda. Cuando estén elegidos, los valores se fijan en gun.ts y este fichero se borra.
import * as THREE from "three";
import type { HandPose } from "./arms";
import { handBasis } from "./arms";

// Punto de partida: la postura que el usuario dio por buena de base (ajuste por puntos a su referencia).
const BASE = {
  R: { pos: [0.161, -0.095, -0.267], rv: [-0.989, 1.265, -0.511], swing: 1.094, turn: 0.8, th: [1.05, 0.016, 0.152], open: 0.006, palm: 0, rest: [0.19, -0.104, -0.36] },
  L: { pos: [-0.169, -0.097, -0.312], rv: [-1.095, -1.337, 0.628], swing: -0.17, turn: 0.858, th: [1.05, 0.125, 0.8], open: 0.028, palm: 0, rest: [-0.19, -0.11, -0.36] },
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
const STORE = "pp-punos-ajuste-2";
/** Guardia elegida por el usuario en el juego (14/12) más lo que pidió encima: dedos y pulgar apretados y puño grueso. */
const BAKE: Record<string, number> = { pitch: 0.65, yaw: -0.42, roll: -1.33, y: 0.024, z: 0.02, x: 0, knu: 0.12, mid: 0.22, tip: 0.28, scale: 1.18 };
/** Pulgar cruzado sobre los dedos con la base cerrada (14/12, medido sobre los huesos). */
const THUMB_BASE = { R: [0.2058, -0.1306, 0.2834, 0.9275], L: [0.2058, 0.1306, -0.2834, 0.9275] } as const;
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
  window.addEventListener("keydown", onKey, true);
  const mount = () => {
    box = document.createElement("div");
    box.style.cssText = "position:fixed;left:16px;top:90px;z-index:99999;background:rgba(0,0,0,.78);color:#fff;font:14px/1.5 Consolas,monospace;padding:12px 16px;white-space:pre;border:1px solid #ffb347;pointer-events:none";
    document.body.appendChild(box); draw();
  };
  if (document.body) mount(); else window.addEventListener("DOMContentLoaded", mount);
}

/** Aplica la guardia ajustada sobre la pose del puño; `ext` (0..1) la lleva al golpe directo y la devuelve. */
export function tuneFist(side: 1 | -1, p: HandPose, ext: number, heavy = false): HandPose {
  const s = side > 0 ? "R" : "L", b = BASE[s], t = d[s];
  const x = (k: string) => (BAKE[k] ?? 0) + ((t as Record<string, number>)[k] ?? 0);
  const get = (k: Key) => x(k) * (side < 0 && PARAMS.find((p) => p[0] === k)![3] ? -1 : 1);
  const offset = new THREE.Vector3(b.pos[0] - b.rest[0] + get("x"), b.pos[1] - b.rest[1] + get("y"), b.pos[2] - b.rest[2] + get("z"));
  const rv = new THREE.Vector3(b.rv[0], b.rv[1], b.rv[2]), a = rv.length();
  const rest = handBasis(new THREE.Vector3(-side * 0.38, 0.75, -0.54), new THREE.Vector3(side * 0.55, 0.45, 0.7));
  const guard = new THREE.Quaternion().setFromEuler(new THREE.Euler(get("pitch"), get("yaw"), 0))
    .multiply(new THREE.Quaternion().setFromAxisAngle(rv.divideScalar(a), a)).multiply(rest);
  // palma: giro sobre el eje de los dedos
  guard.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, -1).applyQuaternion(guard), b.palm + get("roll")));
  let pos = p.pos.clone().add(offset), orient = guard, fore: THREE.Vector3 | undefined;
  if (ext > 0) {
    // Golpe directo (referencias del usuario): el puño viaja recto hacia el centro, el antebrazo se estira desde su
    // esquina, nudillos al frente y la muñeca gira lo justo para dejar el dorso arriba.
    const from = new THREE.Vector3(b.rest[0], b.rest[1], b.rest[2]).add(offset);
    const to = new THREE.Vector3(side * 0.04, heavy ? -0.075 : -0.085, heavy ? -0.6 : -0.56);
    pos = from.clone().lerp(to, ext); pos.z += 0.07 * Math.max(0, Math.sin(Math.min(1, ext / 0.45) * Math.PI)) * (ext < 0.45 ? 1 : 0);
    const eje = new THREE.Vector3(side * -0.45, 0.33, -0.83).normalize(); /* brazo y puno en la misma diagonal (muneca recta) */ const hit = handBasis(eje, new THREE.Vector3(side * 0.35, 0.93, 0.1));
    orient = guard.clone().slerp(hit, ext); fore = eje;
  }
  const phal = p.curl.phal?.map((f) => (f ? [(f[0] ?? 0) + x("knu"), (f[1] ?? 0) + x("mid"), (f[2] ?? 0) + x("tip")] : f)) as typeof p.curl.phal;
  const curl = { ...p.curl, phal, thumbBase: THUMB_BASE[s], thumbPhal: [get("th0") * side, 0.17 + x("th1"), 0.3 + get("th2"), 0] as [number, number, number, number] };
  return { ...p, pos, orient, foreDir: fore, foreMix: Math.min(1, ext * 1.3), curl, thumbSwing: get("swing"), thumbTurn: get("turn"), open: b.open, handScale: x("scale") };
}
