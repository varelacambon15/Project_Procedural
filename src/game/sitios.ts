// Dónde está cada parte del complejo y cuánto mide. Puro: lo comparten la escena (world.ts, campo.ts, ascensor.ts), el mapa,
// el ambiente, el kit de Blender y las reglas del mobiliario. Si algo cambia de sitio, cambia aquí.
import * as THREE from "three";

/** Hall: x ∈ ±W/2, z ∈ [0, BACK]. */
export const HALL = { W: 48, BACK: 28, H: 7.5 } as const;
/** Campo de tiro: en su sistema la línea de tiro es z = 0, los blancos van hacia −z y detrás del tirador hay 4,5 m. En el
 *  mundo está girado 180° y lejos del hall (la línea, en `RF`): se llega en ascensor. */
export const CAMPO = { RF: 333, FRONT: -82, BACK: 4.5 } as const;
/** Punto del campo (coordenadas suyas) en el mundo. */
export const puntoCampo = (x: number, z: number) => new THREE.Vector3(-x, 0, CAMPO.RF - z);
/** Centro del círculo de pruebas (en coordenadas del campo). */
export const ZONA_PRUEBAS = { x: -18.6, z: -8.5 } as const;
/** Media planta de la cabina del ascensor con su forro (m) y fondo desde el centro hasta la cara de las puertas. */
export const CABINA = { lado: 2.36, frente: 2.31, fondo: 2.48 } as const;
/** Las dos paradas: centro de la cabina en el mundo y hacia dónde abren las puertas. */
export const PARADAS = {
  hall: { x: 0, z: HALL.BACK - CABINA.fondo - 0.15, dx: 0, dz: -1 },
  campo: { x: 0, z: CAMPO.RF - CAMPO.BACK - 0.3 - CABINA.frente, dx: 0, dz: 1 },
} as const;
export type Parada = keyof typeof PARADAS;
