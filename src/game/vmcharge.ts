import { Vector3, type Object3D } from "three";
import { easeBy } from "./vmpose";

// Puntos de contacto aproximados en mm, ejes del cajón. Las mallas de kit39
// incluyen la manilla en el cajón. No mover un accesorio con rol charging.
type Side = "right" | "left" | "top";
export const handles: Record<string, [Side, number, number, number]> = {
  "x-sniper-0": ["right", -153, 34, 33],
  "x-sniper-1": ["right", -185, 62, 88],
  "x-sniper-2": ["right", -162, 7, 59],
  "w-l115": ["right", -227, -5, 45],
  "x-p4-mosin": ["right", -146, 93, 26],
  "x-p5-duplet": ["right", -58, 55, 34],
  "x-p4-ssg69": ["right", -286, 72, 39],
  "x-p4-m200": ["right", -373, 60, 99],
  "x-p4-m24": ["right", -269, 99, 40],
  "x-p4-jng90": ["right", -203, 77, 48],
  "x-k-albion-m": ["right", -233, 23, 42],
  "x-k-hollow-24": ["right", -179, 12, 51],
  "x-k-nordlys": ["right", -215, 68, 38],
  "x-k-tundra-7": ["right", -190, 7, 51],
  "x-p4-sr25": ["top", -242, 84, 0],
  "x-p4-m82": ["right", -154, 58, 52],
  "x-p2-dv-762": ["left", -143, 32, -34],
  "x-k-anvil-50": ["right", -147, 19, 42],
  "x-k-colossus": ["right", -40, 84, 38],
  "x-k-drava-76": ["right", -42, 53, 42],
  "x-k-ranger-21": ["right", -76, 78, 32],
  "x-k-vorona-d": ["right", -80, 30, 35],
};

export function chargeSide(id: string, manual: boolean, z: number): Side {
  if (manual) return "right";
  return handles[id]?.[0] ?? (Math.abs(z) < 0.012 ? "top" : z < 0 ? "left" : "right");
}

export function chargePoint(id: string, fallback: Vector3, side: Side, receiver?: Object3D) {
  const p = handles[id];
  if (p) {
    const point = new Vector3(p[1], p[2], p[3]).multiplyScalar(0.001);
    // El ensamblador escala y recentra el cajón respecto al grupo del arma.
    return receiver ? point.multiply(receiver.scale).applyQuaternion(receiver.quaternion).add(receiver.position) : point;
  }
  const at = fallback.clone();
  if (side === "right") at.z = Math.max(0.038, at.z);
  return at;
}

// Tiempo normalizado de la recarga. Asir antes de abrir, frenar en el tope
// y soltar al cerrar. Solo el cerrojo manual necesita levantar la manilla.
export function reloadStroke(t: number, manual: boolean) {
  const reach = easeBy("io", (t - 0.724) / 0.057) * (1 - easeBy("io", (t - 0.892) / 0.093));
  const lift = manual ? easeBy("io", (t - 0.777) / 0.019) * (1 - easeBy("io", (t - 0.872) / 0.02)) : 0;
  const pull = easeBy("o", (t - 0.796) / 0.027) * (1 - easeBy("i", (t - 0.836) / 0.036));
  return { reach, lift, pull };
}
