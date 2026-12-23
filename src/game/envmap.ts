// Mapa de entorno (PMREM, generado por código): no es una luz — no cuenta para las 8 luces de la escena ni cambia los
// programas al moverlo — pero hace que metal, polímero y suelos devuelvan el entorno en vez de verse planos. La
// intensidad se escala con la calidad gráfica (ENV_INTENSITY) y se aplica a todos los materiales estándar de la
// escena; cada material puede matizarla con `userData.envBoost` (las armas, para no perder su brillo al bajar la
// calidad). E24: el origen ya no es el estudio blanco de `RoomEnvironment` sino un interior procedural del propio
// juego (pared gris azulada oscura, paneles de luz cálidos en el techo y franjas de neón cian/ámbar): el metal y la
// pintura devuelven bandas de luz con color en vez del blanco uniforme que quemaba los suelos claros.
import * as THREE from "three";
import type { Quality } from "./settings";

/** Intensidad del mapa de entorno por calidad gráfica: Bajo casi plano, Medio equilibrado, Alto reflejos completos.
 *  (E24: subida ~30 % porque el entorno del hangar es más oscuro que el estudio anterior: mismo brillo percibido,
 *  más forma en los reflejos; ver capturas e24/.) */
export const ENV_INTENSITY: Record<Quality, number> = { low: 0.26, medium: 0.42, high: 0.58, ultra: 0.58 };

/**
 * Intensidad efectiva para una calidad y una hora (día/noche). De noche el entorno de interior cede protagonismo al
 * neón, así que baja algo. `boost` multiplica por material (las armas lo usan para mantener su look).
 */
export function envIntensityFor(quality: Quality, night = false, boost = 1): number {
  return ENV_INTENSITY[quality] * (night ? 0.7 : 1) * boost;
}

/**
 * Escena de origen del mapa de entorno: una sala de mantenimiento procedural con el mismo lenguaje de luz que el
 * nivel (paneles cálidos en el techo, franjas de neón cian a media altura, zócalo ámbar, suelo gris que rebota).
 * Solo geometría y colores planos: se dibuja una vez con el cubo de PMREM y se descarta. Compartida por todas las
 * salas (uno solo: el coste de generar varios no compensa, la diferencia está en la luz propia de cada sala).
 */
export function envScene(): THREE.Scene {
  const sc = new THREE.Scene();
  const panel = (w: number, h: number, d: number, x: number, y: number, z: number, c: THREE.ColorRepresentation) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: c }));
    m.position.set(x, y, z); sc.add(m);
  };
  // Cubo de la sala (visto desde dentro): paredes oscuras, suelo algo más claro (rebote), techo medio
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.085, 0.10, 0.12), side: THREE.BackSide }));
  sc.add(room);
  panel(30, 0.1, 30, 0, -5.9, 0, new THREE.Color(0.16, 0.17, 0.18)); // suelo
  // Paneles de luz cálidos del techo (dos filas: dan las bandas horizontales que se ven en el acero)
  for (const sx of [-7, 7]) for (const z of [-9, 0, 9]) panel(5, 0.1, 1.6, sx, 5.9, z, new THREE.Color(3.2, 2.9, 2.4));
  // Franja de neón cian a media altura (como las canalizaciones del hall) y zócalo ámbar bajo
  for (const sx of [-1, 1]) {
    panel(0.1, 0.5, 30, sx * 14.9, 2.2, 0, new THREE.Color(0.25, 1.6, 1.8));
    panel(0.1, 0.35, 30, sx * 14.9, -4.6, 0, new THREE.Color(1.7, 0.85, 0.28));
    panel(30, 0.5, 0.1, 0, 2.2, sx * 14.9, new THREE.Color(0.22, 1.35, 1.55));
    panel(30, 0.35, 0.1, 0, -4.6, sx * 14.9, new THREE.Color(1.5, 0.75, 0.25));
  }
  return sc;
}

/** Genera el mapa de entorno (una vez por renderizador; se comparte escena, arma y miniaturas). */
export function makeEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const gen = new THREE.PMREMGenerator(renderer), sc = envScene(), tex = gen.fromScene(sc, 0.02).texture;
  // la escena de origen y los programas del generador ya no hacen falta (el resultado vive en `tex`)
  sc.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  gen.dispose();
  return tex;
}

/**
 * Aplica una intensidad de entorno a todos los materiales estándar de un subárbol (los Lambert no llevan envMap y
 * se quedan como están). Idempotente y barata: se puede re-aplicar cada pocos fotogramas para cubrir lo que se
 * añade después (armas, enemigos) sin coste de compilación.
 */
export function applyEnvIntensity(root: THREE.Object3D, intensity: number) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of ([] as THREE.Material[]).concat(mesh.material)) {
      const sm = m as THREE.MeshStandardMaterial;
      if (sm.isMeshStandardMaterial) sm.envMapIntensity = intensity * ((sm.userData.envBoost as number | undefined) ?? 1);
    }
  });
}
