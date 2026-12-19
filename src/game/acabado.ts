// Acabado de los humanoides de GLB (16/12, pase 2 del encargo): los cinco materiales del pack no traen ninguna
// textura y eso es lo que los hace leerse "de juguete" a 10 m. En vez de hornear AO o bajar mapas de internet,
// aquí se genera UNA textura procedural pequeña por familia (tela y metal), en RAM, una sola vez, y se cachea:
// la comparten los 18 tipos y todos los clones, así que no añade materiales ni llamadas de dibujo por enemigo
// y sube a GPU 2 texturas fijas (~256 KB + ~64 KB con mipmaps). Es DataTexture, sin canvas: da igual en Node
// (vitest) que en el navegador.
import * as THREE from "three";

/** Ruido de valor determinista (mismo dibujo en cada arranque: las capturas son comparables). */
function hash(x: number, y: number, s: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
/** Ruido de valor con celosía envuelta (`per` nodos por eje): la textura se repite por UV sin costura. */
function value2(x: number, y: number, cell: number, per: number, s: number): number {
  const wrap = (v: number) => ((v % per) + per) % per;
  const gx = wrap(Math.floor(x / cell)), gy = wrap(Math.floor(y / cell));
  const fx = x / cell - Math.floor(x / cell), fy = y / cell - Math.floor(y / cell);
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy, s), b = hash(wrap(gx + 1), gy, s), c = hash(gx, wrap(gy + 1), s), e = hash(wrap(gx + 1), wrap(gy + 1), s);
  return (a + (b - a) * sx) * (1 - sy) + (c + (e - c) * sx) * sy;
}

const CACHE = new Map<string, THREE.DataTexture>();

/**
 * Textura de suciedad (tela: manchas de polvo y trama fina) o de rayones (metal: arañazos y picotillas).
 * Blanca y clara de media: al multiplicar contra el color del material solo ensucia, no oscurece el tipo.
 */
export function texturaAcabado(clase: "tela" | "metal"): THREE.DataTexture {
  const previo = CACHE.get(clase);
  if (previo) return previo;
  const N = clase === "tela" ? 256 : 128; // (la tela cubre torso y piernas: más resolución; el metal, piezas pequeñas)
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      // (ruido sobre una celosía virtual de 64 nodos por eje, envuelta: se repite exacto en los bordes, sin costura)
      const wx = (x / N) * 64, wy = (y / N) * 64;
      let v: number;
      if (clase === "tela") {
        const mancha = value2(wx, wy, 16, 4, 11) * 0.6 + value2(wx, wy, 8, 8, 23) * 0.4; // polvo a dos escalas
        const trama = value2(wx, wy, 1, 64, 37); // trenzado fino del tejido
        v = 0.8 + 0.16 * mancha + 0.04 * trama;
      } else {
        const raya = value2(wx, wy, 4, 16, 53); // arañazos: bandas verticales raras y finas
        const picot = value2(wx, wy, 2, 32, 71);
        v = 0.82 + (raya > 0.82 ? 0.16 : 0) + 0.08 * picot;
      }
      const c = Math.max(0, Math.min(1, v)) * 255;
      const i = (y * N + x) * 4;
      data[i] = c; data[i + 1] = c; data[i + 2] = c; data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; // (es un mapa de color difuso: sin esto sale más oscuro de lo que se ve)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; // (DataTexture nace sin mipmaps: a 10 m sin ellos motea y parpadea al mover la cámara)
  tex.anisotropy = 8; // (el renderer lo recorta al máximo real de la GPU: en la Radeon de 4 GB es 16)
  tex.needsUpdate = true;
  CACHE.set(clase, tex);
  return tex;
}

/**
 * Deja un material del pack con el acabado pedido: rugosidad y metalicidad dentro de horquilla
 * (metal 0,3-0,6 / rough 0,45-0,75, según pieza) y su textura de familia. Solo toca los `mat_*` del GLB
 * humanoide; los materiales de los robots y del generador no están en la tabla y salen intactos.
 */
export const ACABADO: Record<string, { rough: number; metal: number; clase: "tela" | "metal" }> = {
  mat_traje: { rough: 0.62, metal: 0.34, clase: "tela" }, // tela del mono: mate, reflejo mínimo
  mat_chaleco: { rough: 0.58, metal: 0.38, clase: "tela" }, // Cordura con hebillas
  mat_oscuro: { rough: 0.5, metal: 0.45, clase: "metal" }, // polímero y correas: semimate
  mat_acento: { rough: 0.46, metal: 0.55, clase: "metal" }, // placas y marco: más duro y brillante
  mat_visor: { rough: 0.45, metal: 0.5, clase: "metal" }, // (emissive fijo: aquí solo se pule la carcasa)
};

export function acabadoMaterial(c: THREE.Material): boolean {
  const A = ACABADO[c.name];
  if (!A) return false;
  const sm = c as THREE.MeshStandardMaterial;
  sm.roughness = A.rough;
  sm.metalness = A.metal;
  if (!sm.map) sm.map = texturaAcabado(A.clase); // (idempotente: el clone de un material ya acabado no se duplica)
  return true;
}
