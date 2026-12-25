// Datos puros de colisión del hall (sin escena ni DOM) para que `world.ts`, `hallprops.ts` y los tests
// compartan exactamente las mismas cajas: puestos fijos, asistente y piezas del kit.
import * as THREE from "three";
import { hallKitLayout, placementBox } from "./hallkit";
import { ASISTENTE, PUESTOS } from "./hallplano";

export interface HallStationDef { id: string; x: number; z: number; yaw: number; hx: number; h: number; hz: number }

/** Puestos fijos del hall: sitio y medidas, en el plano (hallplano.ts). */
export const HALL_STATIONS: HallStationDef[] = PUESTOS;

/** Caja de un puesto (caja local girada alrededor de Y, apoyada en el suelo). */
export function stationBox(s: HallStationDef): THREE.Box3 {
  const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  const hw = Math.abs(c) * s.hx + Math.abs(sn) * s.hz, hd = Math.abs(sn) * s.hx + Math.abs(c) * s.hz;
  return new THREE.Box3(new THREE.Vector3(s.x - hw, 0, s.z - hd), new THREE.Vector3(s.x + hw, s.h, s.z + hd));
}

export function stationCollider(x: number, z: number, yaw: number, hx: number, h: number, hz: number): THREE.Box3 {
  return stationBox({ id: "", x, z, yaw, hx, h, hz });
}

/** Asistente holográfico: posición y caja de su plataforma. */
export const HALL_BOT = { ...ASISTENTE, half: 1.05, h: 0.25 } as const;
export function hallBotBox(): THREE.Box3 {
  return new THREE.Box3(new THREE.Vector3(HALL_BOT.x - HALL_BOT.half, 0, HALL_BOT.z - HALL_BOT.half), new THREE.Vector3(HALL_BOT.x + HALL_BOT.half, HALL_BOT.h, HALL_BOT.z + HALL_BOT.half));
}

export interface NamedBox { name: string; box: THREE.Box3 }

/** Piezas sólidas del kit (paredes, pilares y contenedores), con nombre legible. */
export function hallKitSolidBoxes(): NamedBox[] {
  return hallKitLayout().filter((p) => p.collide).map((p) => ({ name: `${p.piece}@${p.pos[0].toFixed(1)},${p.pos[2].toFixed(1)}`, box: placementBox(p) }));
}
