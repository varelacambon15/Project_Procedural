// Limpieza de la gráfica entre partidas. Three.js no suelta lo que ha subido (los búferes de una geometría, la ficha de
// un material) hasta que alguien llama a `dispose()`: si el objeto se quita de la escena sin más, se queda para siempre,
// y con él sus vértices en la RAM. Cada módulo libera lo suyo al retirarlo; esto es la red de seguridad para lo que
// nadie libera (cascos de efectos, armas de usar y tirar, miniaturas…): al volver al hall se suelta todo lo que está
// subido y ya no cuelga de la escena. Es seguro con las cachés: si algo vuelve a dibujarse, Three.js lo sube otra vez.
import * as THREE from "three";

type Res = THREE.BufferGeometry | THREE.Material | THREE.InstancedMesh;
/** Lo que alguna gráfica tiene subido ahora mismo (se apunta y se borra solo, ver `trackGpu`). */
const uploaded = new Set<Res>();
let tracking = false;

/**
 * Empieza a apuntar lo que se sube. El renderizador escucha el `dispose` de cada geometría, material y malla instanciada
 * (sus matrices) en el momento de subirlo: ese aviso es la señal, sin tocar Three.js por dentro.
 */
export function trackGpu(): void {
  if (tracking) return; tracking = true;
  for (const P of [THREE.BufferGeometry.prototype, THREE.Material.prototype, THREE.InstancedMesh.prototype] as unknown as THREE.EventDispatcher<{ dispose: object }>[]) {
    const add = P.addEventListener, send = P.dispatchEvent;
    P.addEventListener = function (this: Res, type: "dispose", fn: never) { if (type === "dispose") uploaded.add(this); return add.call(this as never, type, fn); } as typeof add;
    P.dispatchEvent = function (this: Res, ev: never) { if ((ev as { type: string }).type === "dispose") uploaded.delete(this); return send.call(this as never, ev); } as typeof send;
  }
}
export interface GpuCount { geometries: number; materials: number; instances: number }
const tally = (n: GpuCount, r: Res) => { if ((r as THREE.BufferGeometry).isBufferGeometry) n.geometries++; else if ((r as THREE.Material).isMaterial) n.materials++; else n.instances++; };
/** Cuánto hay subido (para las pruebas). */
export function uploadedCount(): GpuCount { const n = { geometries: 0, materials: 0, instances: 0 }; for (const r of uploaded) tally(n, r); return n; }

/** Suelta lo subido que no cuelga de `roots`. Devuelve cuánto ha soltado. */
export function sweepGpu(...roots: THREE.Object3D[]): GpuCount {
  const use = new Set<unknown>(), out = { geometries: 0, materials: 0, instances: 0 };
  for (const root of roots) root.traverse((o) => {
    const m = o as THREE.Mesh; use.add(o); if (m.geometry) use.add(m.geometry);
    for (const x of ([] as (THREE.Material | undefined)[]).concat(m.material, m.customDepthMaterial, m.customDistanceMaterial)) if (x) use.add(x);
  });
  for (const r of [...uploaded]) if (!use.has(r)) { tally(out, r); r.dispose(); }
  return out;
}

interface Programs { info: { programs: { usedTimes: number }[] | null } }
/**
 * Que ningún sombreador compilado se tire: Three.js borra el programa cuando se libera el último material que lo usa, y
 * al volver a salir (el primer enemigo de la partida siguiente) habría que compilarlo otra vez, con su tirón. Son unas
 * decenas, siempre los mismos. Se llama tras cada dibujo: solo mira los nuevos.
 */
export function keepPrograms(r: Programs): void {
  const L = r.info.programs; if (!L) return;
  for (let i = kept.get(r) ?? 0; i < L.length; i++) L[i].usedTimes++;
  kept.set(r, L.length);
}
const kept = new WeakMap<Programs, number>();
