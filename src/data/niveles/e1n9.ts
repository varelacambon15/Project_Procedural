// Etapa 1 · Nivel 9. Baterías y alimentación: la nave de baterías, los transformadores y los grupos electrógenos. Se entra con alguien
// que va contigo y dispara. Tres cargas en el orden que se quiera y un detonador en la cabina de cristal que mira a la nave: desde allí
// se ve reventar todo. Se va la luz y el camino de vuelta ya no es el de ida: la entrada se ha hundido, el puente se ha caído y hay un
// muro abierto. Lleva al túnel de servicio del 1-1 y a su vestíbulo, el mismo, ardiendo.
import { E1N1 } from "./e1n1";
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const, ANTES = "antes" as const;
const BLANCA = 0xeef4f8, CIAN = 0x62c8f2, CALIDA = 0xffd2a0, VERDE = 0x7fe0a0, ROJA = 0xff4a32, FUEGO = 0xff7a2a;
const RAYA_C = 0x2f8f9c, RAYA_M = 0x3a5fa8, GRIS = 0x9fb6bd, RUINA = "ruina";
/** Bancadas de baterías: seis filas bajas (se ve por encima), con sus pasos alternos. */
const BANCADAS: readonly (readonly [number, number])[] = [
  [28.2, 20.4], [30.7, 20.4], [38.6, 20.4], [41.1, 20.4], [31.6, 23.2], [39.6, 23.2], [42.1, 23.2],
  [31.6, 30], [34.1, 30], [39.6, 30], [42.1, 30], [33.4, 33.2], [35.9, 33.2], [41, 33.2], [29.4, 36.4], [31.9, 36.4], [37, 36.4], [39.5, 36.4], [33.4, 39.6], [35.9, 39.6], [42.4, 39.6],
];
/** Las que revientan. */
const REVIENTAN = new Set([1, 2, 4, 7, 11, 12, 18]);
// El vestíbulo es el del 1-1: sus mismos muebles, rótulos y rayas, nueve metros más al oeste en este plano.
const DX = 9, VEST = "vestibulo", mio = (q: { zona: string }) => q.zona === VEST, corre = <T extends { x: number }>(q: T): T => ({ ...q, x: q.x - DX });

export const E1N9: Nivel = {
  id: "e1-l9", ancho: 62, fondo: 47,
  // i ascensor de llegada · p entrada · b baterías · f transformadores (y, lo que hay detrás de un cuadro) · g grupos electrógenos
  // Arriba: c cabina (w su cristalera) · e su escalera. t túnel · v vestíbulo (u bajo la entreplanta, M entreplanta) · a ascensor de salida.
  plantas: [
    [
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..................................iii.........................",
      "..................................iii...........fffffffffffff.",
      "..................................iii...........fffffffffffff.",
      "..................................III.....yyyyy.fffffffffffff.",
      ".............................pppppppppppp.yyyyyYfffffffffffff.",
      ".............................pppppppppppp.yyyyyYfffffffffffff.",
      ".............................pppppppppppp.yyyyy.fffffffffffff.",
      ".............................pppppppppppp.......fffffffffffff.",
      "...............VV............pppppppppppp.......fffffffffffff.",
      ".......uuuuuuuuuuuuuuuu......pppppppppppp.......fffffffffffff.",
      ".......uuuuuuuuuuuuuuuu......pppppppppppp.......fffffffffffff.",
      ".......uuuuuuuuuuuuuuuu......pppppppppppp.......fffffffffffff.",
      ".......uuuuuuuuuuuuuuuu...........PP............fffffffffffff.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbbFfffffffffffff.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbbFfffffffffffff.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...............",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...............",
      "......VvvvvvvvvvvvvvvvvV.bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      "......VvvvvvvvvvvvvvvvvV.bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........eee.",
      ".......vvvvvvvvvvvvvvvv..bbbbbbbbbbbbbbbbbbbbbb...........GG..",
      "..........AAA...TT.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "..........aaa...tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "..........aaa...tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "..........aaa...tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "................tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "................tt.......bbbbbbbbbbbbbbbbbbbbbbHggggggggggggg.",
      "................tt.......bbbbbbbbbbbbbbbbbbbbbbHggggggggggggg.",
      "................tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "................tt.......bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "................ttttttttTbbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "................ttttttttTbbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      ".........................bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      ".........................bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      ".........................bbbbbbbbbbbbbbbbbbbbbb.ggggggggggggg.",
      "..............................................................",
      "..............................................................",
      "..............................................................",
    ],
    [
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      ".......MMMMMMMMMMMMMMMM.......................................",
      ".......MMMMMMMMMMMMMMMM.......................................",
      ".......MMMMMMMMMMMMMMMM.......................................",
      ".......MMMMMMMMMMMMMMMM.......................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "................................................cccccccccD....",
      "...............................................wcccccccccD....",
      "...............................................wccccccccc.....",
      "...............................................wccccccccc.....",
      "...............................................wccccccccc.....",
      "...............................................Cccccccccc.....",
      "...............................................Cccccccccc.....",
      "................................................ccccccccc.....",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
    ],
  ],
  leyenda: {
    v: { zona: "vestibulo", suelo: 0, techo: 8 }, u: { zona: "vestibulo", suelo: 0, techo: 3.2, cielo: "placas" }, M: { zona: "vestibulo", suelo: 3.6, techo: 8 }, V: { zona: "vestibulo", suelo: 0, techo: 2.6 }, A: { zona: "salida", suelo: 0, techo: 2.6 }, a: { zona: "salida", suelo: 0, techo: 2.8 },
    t: { zona: "tunel", suelo: 0, techo: 2.8 }, T: { zona: "tunel", suelo: 0, techo: 2.6 }, i: { zona: "ascensor", suelo: 0, techo: 2.8 }, I: { zona: "ascensor", suelo: 0, techo: 2.6 }, p: { zona: "entrada", suelo: 0, techo: 3.6 }, P: { zona: "entrada", suelo: 0, techo: 2.6 },
    b: { zona: "baterias", suelo: 0, techo: 7.6 }, F: { zona: "baterias", suelo: 0, techo: 2.6 }, H: { zona: "baterias", suelo: 0, techo: 2.6 }, f: { zona: "transformadores", suelo: 0, techo: 5.4 }, Y: { zona: "escondite", suelo: 0, techo: 2.4 }, y: { zona: "escondite", suelo: 0, techo: 2.7 },
    w: { zona: "cabina", suelo: 4.5, techo: 6.3 }, C: { zona: "cabina", suelo: 3.6, techo: 6.2 }, c: { zona: "cabina", suelo: 3.6, techo: 6.7 }, D: { zona: "escalera", suelo: 3.6, techo: 6.2 }, e: { zona: "escalera", suelo: 0, techo: 6.7 }, G: { zona: "grupos", suelo: 0, techo: 2.6 }, g: { zona: "grupos", suelo: 0, techo: 5.4 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.26, 0.27, 0.275], [0.1, 0.09, 0.09]] },
    salida: { nombre: { es: "Ascensor de salida", en: "Exit lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.24, 0.24, 0.23], [0.24, 0.24, 0.23]] },
    entrada: { nombre: { es: "Entrada", en: "Entrance" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.24, 0.255, 0.265], [0.12, 0.11, 0.11]], pilar: 3.4 },
    baterias: { nombre: { es: "Baterías", en: "Battery hall" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x8b98a1, cielo: 0x49545b }, ambiente: [[0.21, 0.225, 0.235], [0.46, 0.38, 0.35]], pilar: 4.4 },
    transformadores: { nombre: { es: "Transformadores", en: "Transformers" }, muro: "chapa", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x6f7b83, cielo: 0x4c565d }, ambiente: [[0.27, 0.285, 0.295], [0.2, 0.155, 0.14]], pilar: 0 },
    escondite: { nombre: { es: "Detrás del cuadro", en: "Behind the panel" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x73818a] }, ambiente: [[0.15, 0.135, 0.115], [0.12, 0.1, 0.09]] },
    cabina: { nombre: { es: "Cabina", en: "Control cabin" }, muro: "tecnico", piso: "tecnico", cielo: "placas", tintes: { piso: 0x687681, cielo: 0x98a2a6 }, ambiente: [[0.23, 0.245, 0.255], [0.3, 0.27, 0.26]] },
    escalera: { nombre: { es: "Escalera", en: "Stairwell" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x6f7b83 }, ambiente: [[0.18, 0.19, 0.2], [0.12, 0.1, 0.1]] },
    grupos: { nombre: { es: "Grupos electrógenos", en: "Generators" }, muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83, cielo: 0x4c565d }, ambiente: [[0.25, 0.26, 0.27], [0.2, 0.155, 0.14]], pilar: 0 },
    tunel: { ...E1N1.zonas.tunel, tintes: { muro: [0x73818a, 0x808d95] }, ambiente: [[0.3, 0.26, 0.235], [0.3, 0.26, 0.235]] },
    vestibulo: { ...E1N1.zonas.vestibulo, ambiente: [[0.25, 0.235, 0.225], [0.25, 0.235, 0.225]] },
  },
  inicio: { x: 35.5, z: 4.6, mira: "s" }, niebla: { color: 0x0b1118, cerca: 18, lejos: 78 }, foco: [36, 31], contrarreloj: 480,
  llaves: { tarjeta: { es: "tarjeta de la cabina", en: "cabin keycard" } },
  acompana: { tipo: "medic", x: 34.5, y: 0, z: 4, mira: "s", zona: "ascensor", hasta: [11.5, 0, 32.4], marca: "juntas" },

  escaleras: [
    { x: 28, z: 32.4, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "baterias" }, { x: 45, z: 19.6, y0: 0, y1: 3.6, ancho: 1.5, sube: "s", zona: "baterias" }, { x: 60, z: 27.6, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "escalera" },
    ...E1N1.escaleras.filter(mio).map(corre),
  ],
  pasarelas: [
    { x0: 27, z0: 25, x1: 34, z1: 27, y: 3.6, zona: "baterias", patas: true, baranda: "no" }, { x0: 39, z0: 25, x1: 47, z1: 27, y: 3.6, zona: "baterias", patas: true, baranda: "s" }, { x0: 58, z0: 20, x1: 61, z1: 22.2, y: 3.6, zona: "escalera" },
    ...E1N1.pasarelas.filter(mio).map((p) => ({ ...p, x0: p.x0 - DX, x1: p.x1 - DX })),
  ],
  barandas: [
    { x0: 28.8, z0: 27, x1: 34, z1: 27, y: 3.6, zona: "baterias" }, { x0: 39, z0: 25, x1: 44.2, z1: 25, y: 3.6, zona: "baterias" }, { x0: 45.8, z0: 25, x1: 47, z1: 25, y: 3.6, zona: "baterias" }, { x0: 58, z0: 22.2, x1: 59.2, z1: 22.2, y: 3.6, zona: "escalera" },
    ...E1N1.barandas.filter(mio).map((p) => ({ ...p, x0: p.x0 - DX, x1: p.x1 - DX })),
  ],
  ventanas: [{ eje: "x", en: 47.5, a: 21, b: 25, y0: 4.5, y1: 6.3, zona: "cabina" }, { eje: "x", en: 54.5, a: 4.02, b: 9.6, y0: 0, y1: 2.6, zona: "transformadores", malla: true }, { eje: "x", en: 54.5, a: 12.2, b: 17.98, y0: 0, y1: 2.6, zona: "transformadores", malla: true }],
  // El tramo de en medio del puente: cuando revienta la nave, se viene abajo
  plataformas: [{ id: "puente", zona: "baterias", x0: 34, z0: 25, x1: 39, z1: 27, y: 3.6, suelo: 0.18, paradas: [3.6], baranda: "ns" }],

  puertas: [
    { id: "ascensor", x: 35.5, z: 6.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" },
    { id: "cabina", x: 47.5, z: 26, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "cabina" }, { id: "cabina2", x: 57.5, z: 21, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "escalera", cierre: "llave", llave: "tarjeta" }, { id: "grupos", x: 59, z: 29.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "grupos" }, { id: "atajo", x: 47.5, z: 36, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "baterias", cierre: "otroLado", desde: "e" },
    { id: "cuadro", x: 47.5, z: 8, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "escondite", tipo: "panel", aspecto: "armario", cierre: "guion", desde: "e" },
    // Lo que cambia con la explosión
    { id: "hundida", x: 35, z: 15.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "entrada", tipo: "panel", aspecto: "escombros", sin: RUINA }, { id: "hundida2", x: 47.5, z: 17, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "baterias", tipo: "panel", aspecto: "escombros", sin: RUINA }, { id: "muro", x: 24.6, z: 40, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "tunel", tipo: "panel", aspecto: "muro", con: [RUINA] },
    // Las otras salidas del vestíbulo
    { id: "tapada1", x: 6.6, z: 21, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "vestibulo", tipo: "panel", aspecto: "escombros", cierre: "guion" }, { id: "tapada2", x: 16, z: 11.6, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "vestibulo", tipo: "panel", aspecto: "escombros", cierre: "guion" }, { id: "tapada3", x: 23.4, z: 21, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "vestibulo", tipo: "panel", aspecto: "escombros", cierre: "guion" },
    { id: "salida", x: 11.5, z: 30.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "salida", tipo: "ascensor", cierre: "guion" },
  ],

  lamparas: [
    { tipo: "slab", x: 35.5, y: 2.8, z: 4.5, zona: "ascensor", largo: 1.8, color: BLANCA, k: 0.8, de: EM }, { tipo: "slab", x: 11.5, y: 2.8, z: 32.5, zona: "salida", largo: 1.8, color: BLANCA, k: 0.8, de: S },
    ...[31.6, 38].map((x) => ({ tipo: "louver" as const, x, y: 3.6, z: 10.6, zona: "entrada", largo: 2.4, color: BLANCA, k: 1.05, de: EM })),
    // Nave: focos blancos sobre los pasos y un resplandor frío entre las bancadas; al reventar, fuego y rojo
    ...[[29.4, 18], [36.4, 18.4], [42.4, 18], [30, 28.4], [41.4, 28.4], [30, 34.8], [38.4, 34.8], [44.4, 34], [31, 41.6], [39.4, 41.6]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 7.6, z, zona: "baterias", cuelga: 2, color: BLANCA, k: 2.5, alcance: 14, de: EM })),
    ...[[34, 21.8], [36.6, 31.6], [30, 38], [44, 37.8]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.9, z, zona: "baterias", largo: 3, color: CIAN, k: 0.8, oculta: true, alcance: 7, de: EM })),
    ...[[36, 32], [31, 22], [27.4, 34.6], [41.6, 38], [45.6, 18], [36.5, 26]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.3, z, zona: "baterias", largo: 2.4, color: FUEGO, k: 8, oculta: true, alcance: 15 })), ...[[25.04, 3.1, 29, E], [36, 3.1, 43.96, N], [46.96, 3.1, 33, O], [31, 3.1, 16.04, 0]].map(([x, y, z, giro]) => ({ tipo: "bulkhead" as const, x, y, z, zona: "baterias", giro, color: CALIDA, k: 1.1 })),
    { tipo: "bulkhead", x: 46.96, y: 2.95, z: 17, zona: "baterias", giro: O, color: CALIDA, k: 0.9, de: EM }, { tipo: "bulkhead", x: 25.04, y: 3, z: 40, zona: "baterias", giro: E, color: 0xcfe8dc, k: 1.3 },
    ...[[51, 10.6], [57.6, 11.6], [51, 15.6]].map(([x, z]) => ({ tipo: "tubes" as const, x, y: 5.4, z, zona: "transformadores", cuelga: 1.3, largo: 2.4, color: BLANCA, k: 1.9, de: EM })), { tipo: "bulkhead", x: 54, y: 3.6, z: 4.04, zona: "transformadores", giro: 0, color: CALIDA, k: 0.8, de: EM }, { tipo: "bar", x: 52, y: 1.4, z: 12, zona: "transformadores", largo: 2, color: FUEGO, k: 1.6, oculta: true, alcance: 9 },
    { tipo: "sconce", x: 44.4, y: 1.8, z: 6.04, zona: "escondite", giro: 0, color: CALIDA, k: 0.8, de: S },
    { tipo: "louver", x: 52.4, y: 6.7, z: 24, zona: "cabina", largo: 2.4, color: BLANCA, k: 0.95, de: EM }, { tipo: "bar", x: 51.6, y: 5, z: 26.4, zona: "cabina", largo: 2.4, color: CIAN, k: 0.9, oculta: true, alcance: 5, de: S }, { tipo: "bulkhead", x: 56.96, y: 6.1, z: 24, zona: "cabina", giro: O, color: CALIDA, k: 1.3 },
    { tipo: "cage", x: 59, y: 6.7, z: 24.4, zona: "escalera", largo: 1.4, color: BLANCA, k: 1.2, cuelga: 0.6, de: EM }, { tipo: "bulkhead", x: 58.04, y: 3, z: 25, zona: "escalera", giro: E, color: ROJA, k: 0.8 },
    ...[[52.6, 32], [52.6, 41], [58, 36.4]].map(([x, z]) => ({ tipo: "tubes" as const, x, y: 5.4, z, zona: "grupos", cuelga: 1.3, largo: 2.4, color: BLANCA, k: 1.35, de: EM })), { tipo: "bulkhead", x: 48.04, y: 2.95, z: 36, zona: "grupos", giro: E, color: CALIDA, k: 0.8, de: EM }, { tipo: "bar", x: 55, y: 1.4, z: 36.4, zona: "grupos", largo: 2, color: FUEGO, k: 1.6, oculta: true, alcance: 9 },
    { tipo: "cage", x: 17, y: 2.8, z: 35.5, zona: "tunel", giro: E, largo: 1.2, color: CALIDA, k: 0.9, de: S, estado: "flick" }, { tipo: "bulkhead", x: 20.6, y: 2.4, z: 39.04, zona: "tunel", giro: 0, color: CALIDA, k: 0.6, de: S },
    ...[[7.5, 21], [16, 12.6], [22.5, 21]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.7, z, zona: "vestibulo", largo: 0.8, color: CALIDA, k: 0.9, oculta: true, alcance: 3.5, de: S })), // (los derrumbes de las otras salidas)
    // Vestíbulo: solo el fuego y lo que queda de la luz de emergencia
    ...[[10.6, 26.3], [16.4, 20], [20.6, 27.4], [8, 21], [20, 16.6]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.4, z, zona: "vestibulo", largo: 2, color: FUEGO, k: 1.7, oculta: true, alcance: 14, de: S })), { tipo: "bar", x: 18.4, y: 4.8, z: 13.4, zona: "vestibulo", largo: 2, color: FUEGO, k: 1.5, oculta: true, alcance: 12, de: S },
    ...[[10.4, 20], [16, 23.2], [20, 27.4]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 8, z, zona: "vestibulo", cuelga: 2.3, color: CALIDA, k: 1, estado: "dead" as const })), { tipo: "bulkhead", x: 11.5, y: 2.95, z: 29.96, zona: "vestibulo", giro: N, color: VERDE, k: 1.1, de: S }, { tipo: "bulkhead", x: 7.04, y: 6, z: 27, zona: "vestibulo", giro: E, color: BLANCA, k: 1.4, de: S }, { tipo: "bulkhead", x: 22.96, y: 6.55, z: 14, zona: "vestibulo", giro: O, color: BLANCA, k: 0.9, de: S },
  ],

  muebles: [
    ...BANCADAS.map(([x, z], i) => ({ id: "baterias" as const, x, z, giro: i % 2 ? N : 0, variante: (i % 5 === 2 ? 1 : 0) as 0 | 1, zona: "baterias", ...(REVIENTAN.has(i) ? { hasta: RUINA } : { bateria: ANTES }) })), ...[...REVIENTAN].map((i) => ({ id: "bateriasRotas" as const, x: BANCADAS[i][0], z: BANCADAS[i][1], variante: (i % 2) as 0 | 1, zona: "baterias", con: RUINA })),
    // Servidores a los lados y ramales de la columna al fondo
    ...[18.2, 20.75, 23.3].map((z) => ({ id: "rack" as const, x: 25.6, z, giro: E, zona: "baterias", bateria: ANTES })), { id: "rack", x: 25.6, z: 35.2, giro: E, zona: "baterias", bateria: ANTES }, ...[28.8, 31.35].map((z) => ({ id: "rack" as const, x: 46.4, z, giro: O, zona: "baterias", bateria: ANTES })), ...[29, 36, 43].map((x) => ({ id: "ramal" as const, x, z: 43.72, giro: N, zona: "baterias", bateria: ANTES })),
    { id: "cuadro", x: 28.6, z: 16.45, giro: 0, zona: "baterias" }, { id: "cuadro", x: 40.6, z: 16.45, giro: 0, zona: "baterias" }, { id: "cajas", x: 45.8, z: 39.8, giro: O, zona: "baterias" }, { id: "pale", x: 26.4, z: 42.6, giro: 0.1, zona: "baterias", variante: 1 }, { id: "transpaleta", x: 38.8, z: 42.4, giro: 1.2, zona: "baterias" }, { id: "extinguisher", x: 33.4, z: 16.3, giro: 0, zona: "baterias" }, { id: "bobina", x: 26.2, z: 29.4, giro: E, zona: "baterias" },
    // Donde van las cargas, y las cargas puestas
    { id: "carga", x: 35.9, y: 0.95, z: 33.63, giro: 0, zona: "baterias", hasta: RUINA }, { id: "carga", x: 35.9, y: 0.95, z: 33.63, giro: 0, zona: "baterias", variante: 1, con: "c1", hasta: RUINA }, { id: "carga", x: 57.6, y: 1.1, z: 8.56, giro: 0, zona: "transformadores" }, { id: "carga", x: 57.6, y: 1.1, z: 8.56, giro: 0, zona: "transformadores", variante: 1, con: "c2", bateria: true }, { id: "carga", x: 52.75, y: 1, z: 39.2, giro: 0, zona: "grupos" }, { id: "carga", x: 52.75, y: 1, z: 39.2, giro: 0, zona: "grupos", variante: 1, con: "c3", bateria: true },
    // Lo que queda por el suelo cuando revienta
    ...[[36.4, 31.6], [31.4, 21.8], [27.4, 34.3], [41.6, 38], [35, 17.3], [45.6, 17], [26, 40.9]].map(([x, z]) => ({ id: "cascotes" as const, x, z, zona: "baterias", con: RUINA })), { id: "cascotes", x: 23, z: 39.3, zona: "tunel" }, { id: "cascotes", x: 24.2, z: 40.7, zona: "tunel" },
    // Entrada
    { id: "bancos", x: 30.6, z: 7.6, giro: 0, zona: "entrada" }, { id: "locker", x: 40.4, z: 8, giro: O, zona: "entrada" }, { id: "locker", x: 40.4, z: 9, giro: O, zona: "entrada", variante: 1 }, { id: "rack", x: 31, z: 14.4, giro: N, zona: "entrada", bateria: ANTES }, { id: "rack", x: 38.6, z: 14.4, giro: N, zona: "entrada", bateria: ANTES }, { id: "maleta", x: 38.6, z: 9.6, giro: 0.4, zona: "entrada" }, { id: "cajas", x: 29.7, z: 11, giro: E, zona: "entrada", variante: 1 },
    // Transformadores: el que hay que volar queda tras la malla
    { id: "transformador", x: 51.4, z: 12.4, giro: 0, zona: "transformadores" }, { id: "transformador", x: 57.6, z: 7.6, giro: 0, zona: "transformadores" }, { id: "transformador", x: 57.6, z: 15.2, giro: N, zona: "transformadores" }, { id: "desk", x: 50.6, z: 4.6, giro: 0, zona: "transformadores" }, { id: "cuadro", x: 52.8, z: 17.5, giro: N, zona: "transformadores" }, { id: "armario", x: 48.4, z: 13.6, giro: E, zona: "transformadores", bateria: ANTES }, { id: "extinguisher", x: 53.9, z: 4.3, giro: 0, zona: "transformadores" },
    { id: "archivador", x: 42.4, z: 7, giro: E, zona: "escondite" }, { id: "cajas", x: 44.4, z: 9.4, giro: N, zona: "escondite", variante: 1 },
    // Cabina
    { id: "mesaMando", x: 51.6, y: 3.6, z: 27.4, giro: N, zona: "cabina", bateria: true }, { id: "silla", x: 51.2, y: 3.6, z: 25.9, giro: 0.4, zona: "cabina", blando: true }, { id: "armario", x: 51.4, y: 3.6, z: 20.5, giro: 0, zona: "cabina", bateria: ANTES }, { id: "armario", x: 53.5, y: 3.6, z: 20.5, giro: 0, zona: "cabina", bateria: ANTES, variante: 1 }, { id: "archivador", x: 54.4, y: 3.6, z: 27.5, giro: N, zona: "cabina" },
    // Grupos electrógenos
    { id: "caldera", x: 52.4, z: 34, giro: 0, zona: "grupos" }, { id: "caldera", x: 52.4, z: 38.4, giro: 0, zona: "grupos" }, { id: "cuadro", x: 60.45, z: 37, giro: O, zona: "grupos" }, { id: "tanque", x: 58.6, z: 41.6, zona: "grupos", variante: 1 }, { id: "cajas", x: 49, z: 43, giro: N, zona: "grupos" }, { id: "rack", x: 53.4, z: 30.6, giro: 0, zona: "grupos", bateria: ANTES }, { id: "bobina", x: 56.6, z: 42.6, giro: 0, zona: "grupos" },
    // Túnel y vestíbulo, después
    ...E1N1.muebles.filter((m) => mio(m) && m.id !== "vallado" && m.id !== "maleta" && m.id !== "pallet" && !(m.id === "torno" && Math.abs(m.z - 21) < 0.7)).map(corre),
    { id: "cascote", x: 13.2, z: 24.2, giro: 0.4, zona: "vestibulo" }, { id: "cascote", x: 18.6, z: 25.4, giro: 2.2, zona: "vestibulo", variante: 1 }, { id: "cascote", x: 16, z: 26.6, giro: 0.2, zona: "vestibulo" }, { id: "cascote", x: 9.6, z: 22.4, giro: 1.2, zona: "vestibulo" }, { id: "cascote", x: 20.4, z: 17.4, giro: 3, zona: "vestibulo", variante: 1 }, { id: "cascotes", x: 15, z: 28, zona: "vestibulo" }, { id: "cascotes", x: 12.4, z: 19.6, zona: "vestibulo" }, { id: "cascotes", x: 11, z: 14.4, y: 3.6, zona: "vestibulo" },
  ],
  tramos: [
    ...[22, 31.6, 38].map((z) => ({ id: "barras" as const, x0: 25.2, z0: z, x1: 46.8, z1: z, y: 5.1, zona: "baterias" })), { id: "fibra", x0: 25.5, z0: 16.2, x1: 25.5, z1: 43, y: 3.4, zona: "baterias", antes: true }, { id: "fibra", x0: 46.4, z0: 27.4, x1: 46.4, z1: 43, y: 3.4, zona: "baterias", antes: true }, { id: "conducto", x0: 36.4, z0: 16, x1: 36.4, z1: 44, y: 6.4, zona: "baterias", r: 0.42 },
    { id: "barras", x0: 48.2, z0: 10.8, x1: 60.8, z1: 10.8, y: 3.6, zona: "transformadores" }, { id: "barras", x0: 48.2, z0: 36.2, x1: 60.8, z1: 36.2, y: 3.8, zona: "grupos" }, { id: "conducto", x0: 48, z0: 42.6, x1: 61, z1: 42.6, y: 4.2, zona: "grupos", r: 0.36 },
    { id: "fibra", x0: 29.2, z0: 13.2, x1: 40.8, z1: 13.2, y: 3.1, zona: "entrada", antes: true }, { id: "bandeja", x0: 48.2, z0: 26.6, x1: 56.8, z1: 26.6, y: 6.3, zona: "cabina", n: 5 }, { id: "tubos", x0: 17.7, z0: 31, x1: 17.7, z1: 41, y: 2.4, zona: "tunel", r: 0.07, n: 3 },
    ...E1N1.tramos.filter(mio).map((t) => ({ ...t, x0: t.x0 - DX, x1: t.x1 - DX })),
  ],
  letreros: [
    { texto: { es: "BATERÍAS", en: "BATTERIES" }, x: 35, y: 3.05, z: 15, mira: "n", ancho: 1.8, alto: 0.34, zona: "entrada", estilo: "placa", color: "#1f6a74" }, { texto: { es: "TRANSFORMADORES", en: "TRANSFORMERS" }, x: 47, y: 3.4, z: 17, mira: "o", ancho: 2.1, alto: 0.36, zona: "baterias", estilo: "placa", color: "#2c4a86" }, { texto: { es: "GRUPOS", en: "GENERATORS" }, sub: { es: "Entrada por la cabina", en: "Way in through the cabin" }, x: 47, y: 3.4, z: 36, mira: "o", ancho: 1.9, alto: 0.42, zona: "baterias", estilo: "placa", color: "#3c5a68" }, { texto: { es: "CABINA  ↑", en: "CABIN  ↑" }, x: 25, y: 2, z: 32.6, mira: "e", ancho: 1.3, alto: 0.32, zona: "baterias", estilo: "placa", color: "#1f6a74" },
    { texto: { es: "ALTA TENSIÓN", en: "HIGH VOLTAGE" }, x: 54, y: 4.2, z: 4, mira: "s", ancho: 2.2, alto: 0.4, zona: "transformadores", estilo: "aviso" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 35.5, y: 3.05, z: 7, mira: "s", ancho: 1.2, alto: 0.3, zona: "entrada", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "GRUPOS", en: "GENERATORS" }, x: 59, y: 3, z: 29, mira: "n", ancho: 1.3, alto: 0.3, zona: "escalera", estilo: "placa", color: "#3c5a68" },
    ...E1N1.letreros.filter(mio).map(corre),
  ],
  // Las rayas salen de la entrada: a los transformadores y a la escalera de la cabina
  rayas: [
    { puntos: [[35.2, 7.2], [35.2, 18.5], [46.8, 18.5], [46.8, 17]], color: RAYA_M, zona: "baterias" }, { puntos: [[34.8, 16.2], [34.8, 18.8], [27, 18.8], [27, 33], [28, 33]], color: RAYA_C, zona: "baterias" }, { puntos: [[46.8, 36], [44.6, 36], [44.6, 28.4], [27, 28.4]], color: GRIS, zona: "baterias" },
    ...(E1N1.rayas ?? []).filter(mio).map((r) => ({ ...r, puntos: r.puntos.map(([x, z]) => [x - DX, z] as const) })),
  ],
  manchas: [
    { tipo: "stain", x: 37.4, z: 28.4, w: 2.6, d: 1.6, zona: "baterias" }, { tipo: "crack", x: 30, z: 41.4, w: 3, d: 1.6, zona: "baterias" }, { tipo: "puddle", x: 50.6, z: 15.2, w: 2.2, d: 1.4, zona: "transformadores" }, { tipo: "stain", x: 55.6, z: 34, w: 2.6, d: 2, zona: "grupos" }, { tipo: "scorch", x: 54.5, z: 11, w: 1.6, d: 2, zona: "transformadores" }, { tipo: "scorch", x: 48.7, z: 8, w: 1.1, d: 1.5, zona: "transformadores" },
    { tipo: "scorch", x: 10.6, z: 26.4, w: 3.4, d: 2.8, zona: "vestibulo" }, { tipo: "scorch", x: 16.4, z: 19.4, w: 2.8, d: 2.4, zona: "vestibulo" }, { tipo: "scorch", x: 20.4, z: 27.6, w: 2.6, d: 2.2, zona: "vestibulo" }, { tipo: "crack", x: 14.6, z: 23, w: 3.4, d: 2.2, giro: 0.4, zona: "vestibulo" },
  ],
  cofres: [{ id: "cuadro", x: 42.8, z: 8.6, giro: E, zona: "escondite" }, { id: "grupos", x: 60, z: 31, giro: O, zona: "grupos" }],

  // El arco salta en el único paso hacia el transformador de la malla: se le coge el tiempo o se corta en el seccionador
  peligros: [
    { tipo: "arco", zona: "transformadores", x0: 54.5, z0: 9.7, y: 1.7, x1: 54.5, z1: 12.1, y1: 0.9, sin: "seccionado", cada: 3.4, dura: 1.5 },
    ...([[34.4, 31, 38.2, 32.2], [30.2, 21.4, 33, 22.2], [37.4, 21, 40.2, 21.8], [26.4, 33.8, 28, 35.2], [40.4, 37.6, 43.2, 38.6], [44.4, 16.2, 46.6, 18], [34.6, 25.4, 36.4, 26.6]] as const).map(([x0, z0, x1, z1]) => ({ tipo: "fuego" as const, zona: "baterias", x0, z0, x1, z1, y: 0, con: RUINA })),
    ...([[9.2, 24.8, 12, 25.9, 0], [15.8, 18.8, 17, 20.2, 0], [19.4, 26.8, 21.6, 28.2, 0], [7.4, 20.4, 8.4, 21.8, 0], [17.2, 13, 19.6, 14, 3.6], [20.6, 17, 22, 18.2, 0]] as const).map(([x0, z0, x1, z1, y]) => ({ tipo: "fuego" as const, zona: "vestibulo", x0, z0, x1, z1, y, con: RUINA })),
  ],

  pasos: [
    { id: "cargas", texto: { es: "Coloca las cargas", en: "Plant the charges" }, en: [35.9, 1.4, 34.2], cuenta: ["c1", "c2", "c3"], metas: [["c1", [35.9, 1.4, 34.2]], ["tarjeta", [50.4, 1.4, 5.2]], ["c2", [57.6, 1.4, 9.4]], ["c3", [52.75, 1.4, 40]]] },
    { id: "detonar", texto: { es: "Acciona el detonador de la cabina", en: "Set off the charges from the cabin" }, en: [48.4, 5, 23] }, { id: "volver", texto: { es: "Busca otra salida", en: "Find another way out" }, en: [20.6, 1.4, 40] },
    { id: "despejar", texto: { es: "Abríos paso por el vestíbulo", en: "Fight your way through the lobby" }, en: [13.5, 1.4, 27.4] }, { id: "salir", texto: { es: "Salid juntas por el ascensor", en: "Leave together by the lift" }, en: [11.5, 1.4, 32.2], salida: true },
  ],
  aparatos: [
    { id: "c1", x: 35.9, y: 0.95, z: 33.63, mira: "s", zona: "baterias", usar: { es: "Colocar la carga", en: "Plant the charge" }, al: [{ hacer: "marca", id: "c1" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "encuentro", id: "acude1" }], forma: "nada", radio: 1.7 },
    { id: "c2", x: 57.6, y: 1.1, z: 8.56, mira: "s", zona: "transformadores", usar: { es: "Colocar la carga", en: "Plant the charge" }, al: [{ hacer: "marca", id: "c2" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "encuentro", id: "acude2" }], forma: "nada", radio: 1.7 },
    { id: "c3", x: 52.75, y: 1, z: 39.2, mira: "s", zona: "grupos", usar: { es: "Colocar la carga", en: "Plant the charge" }, al: [{ hacer: "marca", id: "c3" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "encuentro", id: "acude3" }], forma: "nada", radio: 1.7 },
    { id: "tarjeta", x: 50.3, y: 0.765, z: 4.7, mira: "s", zona: "transformadores", usar: { es: "Coger la tarjeta de la cabina", en: "Take the cabin keycard" }, al: [{ hacer: "llave", id: "tarjeta" }], forma: "tarjeta", radio: 1.6 },
    { id: "seccionador", x: 48.02, y: 1.35, z: 11, mira: "e", zona: "transformadores", usar: { es: "Cortar el seccionador", en: "Open the isolator" }, al: [{ hacer: "marca", id: "seccionado" }, { hacer: "sonido", id: "golpe" }], forma: "palanca" },
    { id: "detonador", x: 48.0, y: 4.44, z: 23, mira: "e", zona: "cabina", usar: { es: "Detonar las cargas", en: "Set off the charges" }, falta: { es: "Faltan cargas por colocar", en: "Charges still to be planted" }, necesita: ["c1", "c2", "c3"], al: [
      { hacer: "sonido", id: "alarma" }, { hacer: "tras", s: 1.1, al: [{ hacer: "revienta", en: [45.4, 1.4, 17], r: 3.4 }] }, { hacer: "tras", s: 1.9, al: [{ hacer: "revienta", en: [45.6, 1.4, 36], r: 3.2 }] },
      { hacer: "tras", s: 2.9, al: [{ hacer: "revienta", en: [36, 1.4, 32], r: 5.5 }, { hacer: "plataforma", id: "puente", a: 0.18, s: 0.7 }, { hacer: "marca", id: RUINA }, { hacer: "corriente" }, { hacer: "paso", id: "volver" }, { hacer: "encuentro", id: "huida" }] },
      { hacer: "tras", s: 2.4, al: [{ hacer: "revienta", en: [38.8, 1.6, 20.6], r: 4 }] }, { hacer: "tras", s: 3.5, al: [{ hacer: "revienta", en: [32.4, 1.8, 21.4], r: 5 }] }, { hacer: "tras", s: 4.1, al: [{ hacer: "revienta", en: [27, 1.4, 38.6], r: 3.6 }, { hacer: "cumple", tipo: "sabotage" }] },
    ], forma: "detonador", radio: 1.7 },
    { id: "cuadro", x: 48, y: 1.2, z: 8, mira: "e", zona: "transformadores", usar: { es: "Tirar del cuadro", en: "Pull the panel" }, al: [{ hacer: "abrir", puerta: "cuadro" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.7 },
    { id: "botiquin", x: 57, y: 5.1, z: 25.4, mira: "o", zona: "cabina", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 41, y: 1.5, z: 11, mira: "o", zona: "entrada", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 18, y: 1.5, z: 33, mira: "o", zona: "tunel", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  juntos: [{ necesita: ["c1", "c2", "c3"], al: [{ hacer: "paso", id: "detonar" }] }, { necesita: ["limpio:vestibulo", "limpio:entreplanta"], al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] }],

  encuentros: [
    { id: "nave", zona: "baterias", puesto: true, tropa: [{ tipo: "cyberpistol", x: 36.6, z: 28.4, mira: "n", ronda: [30.6, 28.4] }, { tipo: "cyberpistol", x: 44.6, z: 33, mira: "s" }] }, { id: "puente", zona: "baterias", puesto: true, tropa: [{ tipo: "cyberrifle", x: 45, z: 26, y: 3.6, mira: "e" }] }, { id: "fondo", zona: "baterias", puesto: true, tropa: [{ tipo: "cybershotgun", x: 38.6, z: 41.4, mira: "n" }, { tipo: "cyberpistol", x: 29.6, z: 41.4, mira: "e", ronda: [36, 41.4] }] },
    { id: "transformadores", zona: "transformadores", puesto: true, tropa: [{ tipo: "cyberpistol", x: 50.4, z: 9.6, mira: "s" }, { tipo: "spider", x: 58, z: 11.6, mira: "o" }] }, { id: "grupos", zona: "grupos", puesto: true, tropa: [{ tipo: "cybershotgun", x: 56.4, z: 36.2, mira: "e" }, { tipo: "cyberpistol", x: 50, z: 41.4, mira: "e" }, { tipo: "spider", x: 49.4, z: 31.4, mira: "e" }] },
    { id: "acude1", zona: "baterias", tropa: [{ tipo: "cyberpistol", x: 27.6, z: 19.4 }, { tipo: "cyberpistol", x: 43.6, z: 42, tras: 1.5 }] }, { id: "acude2", zona: "baterias", tropa: [{ tipo: "hound", x: 43, z: 18.6 }, { tipo: "cyberpistol", x: 37, z: 18.6, tras: 1 }] }, { id: "acude3", zona: "baterias", tropa: [{ tipo: "cyberrifle", x: 32, z: 26, y: 3.6 }, { tipo: "cyberpistol", x: 43.6, z: 34.6, tras: 1 }] },
    { id: "huida", zona: "baterias", tropa: [{ tipo: "cyberpistol", x: 30, z: 41.4, tras: 5 }, { tipo: "cybershotgun", x: 39, z: 41.6, tras: 7 }] },
    { id: "tunel", zona: "tunel", tropa: [{ tipo: "roller", x: 17, z: 33.4 }, { tipo: "roller", x: 17, z: 32.2, tras: 1.4 }] },
    { id: "vestibulo", zona: "vestibulo", tropa: [{ tipo: "cyberpistol", x: 14.6, z: 19.6 }, { tipo: "cybershotgun", x: 20.6, z: 20.6, tras: 5 }] }, { id: "entreplanta", zona: "vestibulo", tropa: [{ tipo: "cyberpistol", x: 20.8, z: 14.8, y: 3.6, tras: 10 }, { tipo: "cybercaptain", x: 9, z: 14, y: 3.6, tras: 16 }] },
  ],
  disparadores: [
    { id: "inicio", x0: 33.8, z0: 2.8, x1: 37.2, z1: 6.2, al: [{ hacer: "paso", id: "cargas" }] }, { id: "tunel", x0: 18, z0: 38.8, x1: 24, z1: 41.2, al: [{ hacer: "paso", id: "despejar" }, { hacer: "encuentro", id: "tunel" }] },
    { id: "vestibulo", x0: 15.8, z0: 27, x1: 18.4, z1: 30.8, al: [{ hacer: "encuentro", id: "vestibulo" }, { hacer: "encuentro", id: "entreplanta" }] },
    { id: "salida", x0: 9.8, z0: 30.8, x1: 13.2, z1: 34.2, necesita: ["juntas", "limpio:vestibulo", "limpio:entreplanta"], al: [{ hacer: "cumple", tipo: "escort" }, { hacer: "ganar" }] },
  ],
};
