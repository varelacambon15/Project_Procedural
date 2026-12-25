// Calidad gráfica (02/12): qué cambia de verdad en cada nivel, para que subir se note en la imagen y bajar en el
// rendimiento. El postprocesado sigue en `postPlan` (post.ts); aquí, resolución, sombras, antialiasing y filtrado.
import * as THREE from "three";
import { pbrAlbedoOf } from "./pbrmaterials";
import type { Quality } from "./settings";

export interface GfxPlan {
  /** Resolución: pixelRatio = min(dpr × `prMul`, `prCap`) × escala de render del ajuste. */ prMul: number; prCap: number;
  /** Sombras del sol (la única luz que las proyecta). */ shadows: boolean;
  /** Lado del mapa de sombras (texels sobre ±35 m alrededor del jugador). */ shadowSize: number;
  /** Bordes suaves (PCF suave) en vez de PCF simple. */ softShadows: boolean;
  /** Cada cuántos fotogramas se redibuja el mapa de sombras (1 = todos). */ shadowEvery: number;
  /** Muestras de MSAA de la cadena de postprocesado (0 = solo FXAA). */ msaa: number;
  /** Filtrado anisótropo de las texturas (suelos y paredes nítidos en ángulo). */ aniso: number;
  /**
   * Transparentes de doble cara en dos pasadas (cara trasera y delantera, orden perfecto). three.js las marca
   * `needsUpdate` dos veces por objeto y fotograma y dobla sus llamadas; solo Ultra se lo permite.
   */ twoSidedAlpha: boolean;
}

export const GFX: Record<Quality, GfxPlan> = {
  // Bajo: sin sombras ni postprocesado y a 3/4 de resolución; para equipos flojos y móviles
  low: { prMul: 0.75, prCap: 0.9, shadows: false, shadowSize: 1024, softShadows: false, shadowEvery: 0, msaa: 0, aniso: 1, twoSidedAlpha: false },
  // Medio: resolución nativa (sin pasar de 1), sombras simples refrescadas cada 3 fotogramas
  medium: { prMul: 1, prCap: 1, shadows: true, shadowSize: 2048, softShadows: false, shadowEvery: 3, msaa: 0, aniso: 4, twoSidedAlpha: false },
  // Alto: 1,25× (hasta 1,5× en pantallas densas), sombras suaves cada 2 fotogramas
  high: { prMul: 1.25, prCap: 1.5, shadows: true, shadowSize: 2048, softShadows: true, shadowEvery: 2, msaa: 0, aniso: 8, twoSidedAlpha: false },
  // Ultra: superresolución (1,5× incluso en monitores normales), MSAA 4×, sombras de 4096 en cada fotograma
  ultra: { prMul: 1.5, prCap: 2, shadows: true, shadowSize: 4096, softShadows: true, shadowEvery: 1, msaa: 4, aniso: 16, twoSidedAlpha: true },
};

/** Calidad guardada → plan (cualquier valor desconocido cae a Medio). */
export const gfxPlan = (q: string | undefined): GfxPlan => GFX[(q as Quality) in GFX ? (q as Quality) : "medium"];

/** Líneas que dibuja cada calidad en una pantalla densa. */
export const LINEAS: Record<Quality, number> = { low: 720, medium: 900, high: 1080, ultra: 1440 };

/** pixelRatio del renderizador para una calidad, la densidad de la pantalla y la escala de render del ajuste. */
export function pixelRatioFor(q: string | undefined, dpr: number, renderScale = 1, alto = 0): number {
  const p = gfxPlan(q), base = Math.min(Math.max(dpr, 0.5) * p.prMul, p.prCap);
  // Pantalla densa (móvil, consola portátil): sus píxeles CSS son la mitad o un tercio de los reales, así que el tope de arriba dejaba
  // «Bajo» en 324-486 líneas en una pantalla de 1080. Ahí manda el número de líneas de verdad, sin pasar de la nativa.
  const denso = dpr >= 1.5 && alto > 0 ? Math.min(dpr, LINEAS[(q as Quality) in LINEAS ? (q as Quality) : "medium"] / alto) : 0;
  return Math.max(base, denso) * Math.max(0.25, renderScale);
}

/** ¿Toca redibujar las sombras en este fotograma? */
export const shadowFrame = (p: GfxPlan, frameNo: number) => p.shadows && p.shadowEvery > 0 && frameNo % p.shadowEvery === 0;

/** Ajustes por material de lo que cuelga de `root`: filtrado anisótropo y pasadas de los transparentes de doble cara. */
export function tuneMaterials(root: THREE.Object3D, a: number, twoSidedAlpha: boolean) {
  const aniso = Math.min(8, a); // tope 8: más anisotropy apenas se nota y cuesta VRAM/ancho de banda (RX 580 4 GB)
  root.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    for (const m of ([] as THREE.Material[]).concat(mesh.material)) {
      if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = !twoSidedAlpha;
      // Todos los slots con textura (mapa, normal, rugosidad, metalicidad, AO, emisivo), no solo `map`: si solo
      // se afina el albedo, el normal/ORM PBR quedan con el anisotropy de carga y el rasante se emborrona.
      const sm = m as THREE.MeshStandardMaterial;
      for (const tex of [sm.map, sm.normalMap, sm.roughnessMap, sm.metalnessMap, sm.aoMap, sm.emissiveMap, pbrAlbedoOf(m)]) {
        if (tex && tex.anisotropy !== aniso && tex.minFilter !== THREE.NearestFilter) { tex.anisotropy = aniso; tex.needsUpdate = true; }
      }
    }
  });
}
