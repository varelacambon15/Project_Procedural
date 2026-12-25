// Etapa 1 · Nivel 3. Un archivo de datos en anillo: cuatro pasillos de armarios alrededor de un pozo con la columna en medio. Por los
// cristales se ve el otro lado, y quien ande por él te ve a ti: se elige el sentido y se cruza uno con lo que ha dejado vivo. Hay que
// cortar tres alimentadores, en el orden que se quiera, y cada uno pide una cosa: abrir dos seccionadores (oeste), una tarjeta que está
// abajo, en el taller (norte), y dar la vuelta por la galería de cables, porque su puerta tiene el cerrojo por dentro (este). Aquí la
// luz va al revés que en los otros: al cortar el tercero se apaga todo, y el montacargas está en el fondo del pozo, con dos bajadas.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI;
const LUZ = 0xe6f0f6, OXIDO = 0xffa860, CREMA = 0xf6f3ec, HIELO = 0xbfe6f2, AZUL = 0x59c8f0, ROJA = 0xff4a30, VERDE = 0x86dcb4, FLEXO = 0xffc890;
const BLANCO = 0x9fb6bd;

export const E1N3: Nivel = {
  id: "e1-l3", ancho: 56, fondo: 54, seApaga: true,
  // Abajo: p fondo del pozo · l montacargas · c taller · g galería de cables · s escalera. Arriba: 0 1 2 3 los lados del anillo (sur,
  // este, norte, oeste) con sus cristaleras x z w y · K bajada al pozo · v llegada · b baterías · n refrigeración · e transformadores ·
  // h el hueco tras el armario apagado. Las mayúsculas sueltas son vanos de puerta.
  plantas: [
    [
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "...........................lll..........................",
      "...........................lll..........................",
      "...........................lll..........................",
      "...........................LLL..........................",
      "......................pppppppppppp......................",
      ".....................pppppppppppppp.....................",
      "....................pppppppppppppppp.............ssss...",
      "....................pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.............ssss...",
      "........ccccccccccc.pppppppppppppppp.ggggggggggggssss...",
      "........ccccccccccc.ppppppppppppppppDggggggggggggssss...",
      "........ccccccccccc.ppppppppppppppppDggggggggggggssss...",
      "........cccccccccccCpppppppppppppppp.ggggggggggggssss...",
      "........cccccccccccCpppppppppppppppp....................",
      "........ccccccccccc..pppppppppppppp.....................",
      "......................pppppppppppp......................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
    ],
    [
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "........................................................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "....................nnnnnnnnnnnnnnnn....................",
      "...........................NN...........................",
      "..........hhhh.22222222222222222222222222...............",
      "..........hhhhX22222222222222222222222222...............",
      "..........hhhhX22222222222222222222222222...............",
      "..........hhhh.22222222222222222222222222...............",
      "...............3333...wwwwwwwwwwww...1111...............",
      "....bbbbbbbbbb.3333..................1111.eeeeee........",
      "....bbbbbbbbbb.3333..................1111.eeeeee........",
      "....bbbbbbbbbb.3333K................z1111.eeeeeeS.......",
      "....bbbbbbbbbb.3333K................z1111.eeeeeeS.......",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbbB3333y................z1111Eeeeeee........",
      "....bbbbbbbbbbB3333y................z1111Eeeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "....bbbbbbbbbb.3333y................z1111.eeeeee........",
      "...............3333..................1111...............",
      "...............3333..................1111...............",
      "...............3333...xxxxxxxxxxxx...1111...............",
      "...............00000000000000000000000000...............",
      "...............00000000000000000000000000...............",
      "...............00000000000000000000000000...............",
      "...............00000000000000000000000000...............",
      "...........................VV...........................",
      "......................vvvvvvvvvvvv......................",
      "......................vvvvvvvvvvvv......................",
      "......................vvvvvvvvvvvv......................",
      "......................vvvvvvvvvvvv......................",
      "......................vvvvvvvvvvvv......................",
      "...........................III..........................",
      "...........................iii..........................",
      "...........................iii..........................",
      "...........................iii..........................",
      "........................................................",
      "........................................................",
      "........................................................",
    ],
  ],
  leyenda: {
    p: { zona: "pozo", suelo: 0, techo: 11.6 }, l: { zona: "montacargas", suelo: 0, techo: 2.9 }, L: { zona: "montacargas", suelo: 0, techo: 2.6 },
    c: { zona: "taller", suelo: 0, techo: 3.1 }, C: { zona: "taller", suelo: 0, techo: 2.6 },
    g: { zona: "cables", suelo: 0, techo: 2.8 }, D: { zona: "cables", suelo: 0, techo: 2.6 }, s: { zona: "escalera", suelo: 0, techo: 7.4 }, S: { zona: "escalera", suelo: 3.6, techo: 6.2 },
    0: { zona: "anilloS", suelo: 3.6, techo: 6.9 }, 1: { zona: "anilloE", suelo: 3.6, techo: 6.9 }, 2: { zona: "anilloN", suelo: 3.6, techo: 6.9 }, 3: { zona: "anilloO", suelo: 3.6, techo: 6.9 },
    x: { zona: "anilloS", suelo: 4.4, techo: 6.5 }, z: { zona: "anilloE", suelo: 4.4, techo: 6.5 }, w: { zona: "anilloN", suelo: 4.4, techo: 6.5 }, y: { zona: "anilloO", suelo: 4.4, techo: 6.5 }, K: { zona: "anilloO", suelo: 3.6, techo: 6.2 },
    V: { zona: "llegada", suelo: 3.6, techo: 6.2 }, v: { zona: "llegada", suelo: 3.6, techo: 7.2 }, I: { zona: "ascensor", suelo: 3.6, techo: 6.2 }, i: { zona: "ascensor", suelo: 3.6, techo: 6.4 },
    B: { zona: "baterias", suelo: 3.6, techo: 6.2 }, b: { zona: "baterias", suelo: 3.6, techo: 7.6 }, N: { zona: "frio", suelo: 3.6, techo: 6.2 }, n: { zona: "frio", suelo: 3.6, techo: 7.8 },
    E: { zona: "transformadores", suelo: 3.6, techo: 6.2 }, e: { zona: "transformadores", suelo: 3.6, techo: 7.4 }, X: { zona: "escondite", suelo: 3.6, techo: 5.9 }, h: { zona: "escondite", suelo: 3.6, techo: 6.2 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.08, 0.075, 0.075], [0.264, 0.27, 0.276]] },
    llegada: { nombre: { es: "Llegada", en: "Arrivals" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.075, 0.07, 0.075], [0.252, 0.276, 0.294]], pilar: 4 },
    anilloS: { nombre: { es: "Anillo sur", en: "South ring" }, muro: "hormigon", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.1, 0.085, 0.09], [0.258, 0.288, 0.312]] },
    anilloE: { nombre: { es: "Anillo este", en: "East ring" }, muro: "hormigon", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.1, 0.085, 0.09], [0.258, 0.288, 0.312]] },
    anilloN: { nombre: { es: "Anillo norte", en: "North ring" }, muro: "hormigon", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.1, 0.085, 0.09], [0.258, 0.288, 0.312]] },
    anilloO: { nombre: { es: "Anillo oeste", en: "West ring" }, muro: "hormigon", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.1, 0.085, 0.09], [0.258, 0.288, 0.312]] },
    pozo: { nombre: { es: "Pozo", en: "Shaft" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83, cielo: 0x49545b }, ambiente: [[0.13, 0.115, 0.12], [0.222, 0.246, 0.27]] },
    baterias: { nombre: { es: "Baterías", en: "Batteries" }, muro: "chapa", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x7f8f9a, 0x8a9aa5], piso: 0x7f8b93, cielo: 0x4c565d }, ambiente: [[0.06, 0.055, 0.058], [0.24, 0.264, 0.282]], pilar: 4.5 },
    frio: { nombre: { es: "Refrigeración", en: "Cooling" }, muro: "chapa", piso: "tecnico", cielo: "nave", tintes: { muro: [0x6d7d88, 0xaebbc2], piso: 0x8b98a1, cielo: 0x49545b }, ambiente: [[0.045, 0.055, 0.062], [0.228, 0.27, 0.3]], pilar: 5 },
    transformadores: { nombre: { es: "Transformadores", en: "Transformers" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x73818a, 0x808d95], piso: 0x7c8991, cielo: 0x49545b }, ambiente: [[0.062, 0.055, 0.055], [0.24, 0.258, 0.27]], pilar: 4.5 },
    cables: { nombre: { es: "Galería de cables", en: "Cable gallery" }, muro: "hormigon", piso: "tecnico", cielo: "losa", tintes: { muro: [0x73818a, 0x808d95], piso: 0x687681 }, ambiente: [[0.05, 0.048, 0.052], [0.18, 0.204, 0.222]] },
    escalera: { nombre: { es: "Escalera", en: "Stairs" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83 }, ambiente: [[0.05, 0.05, 0.052], [0.18, 0.198, 0.21]] },
    taller: { nombre: { es: "Taller", en: "Workshop" }, muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x4c5a62, 0xa6b0b3], piso: 0x7f8a90, cielo: 0x98a2a6 }, ambiente: [[0.085, 0.072, 0.06], [0.288, 0.288, 0.282]] },
    montacargas: { nombre: { es: "Montacargas", en: "Goods lift" }, muro: "chapa", piso: "chapa", cielo: "losa", ambiente: [[0.12, 0.12, 0.12], [0.168, 0.174, 0.174]] },
    escondite: { nombre: { es: "Tras el armario apagado", en: "Behind the dead rack" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x73818a] }, ambiente: [[0.075, 0.066, 0.06], [0.12, 0.114, 0.108]] },
  },
  inicio: { x: 28.5, y: 3.6, z: 49.6, mira: "n" }, niebla: { color: 0x0b1319, cerca: 18, lejos: 84 }, foco: [28, 28], contrarreloj: 390,
  llaves: { tarjeta: { es: "tarjeta de refrigeración", en: "cooling keycard" } },

  escaleras: [{ x: 21, z: 30.6, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "pozo" }, { x: 52, z: 30.4, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "escalera" }],
  pasarelas: [{ x0: 20, x1: 22.4, z0: 22, z1: 25.2, y: 3.6, zona: "pozo", baranda: "n", patas: true }, { x0: 49, x1: 53, z0: 22, z1: 25, y: 3.6, zona: "escalera" }],
  barandas: [{ x0: 22.4, z0: 22, x1: 22.4, z1: 25.2, y: 3.6, zona: "pozo" }, { x0: 21.85, z0: 25.2, x1: 22.4, z1: 25.2, y: 3.6, zona: "pozo" }, { x0: 49, z0: 25, x1: 51.15, z1: 25, y: 3.6, zona: "escalera" }],
  ventanas: [
    { eje: "z", en: 36.5, a: 22, b: 34, y0: 4.4, y1: 6.5, zona: "anilloS" }, { eje: "z", en: 19.5, a: 22, b: 34, y0: 4.4, y1: 6.5, zona: "anilloN" },
    { eje: "x", en: 19.5, a: 24, b: 34, y0: 4.4, y1: 6.5, zona: "anilloO" }, { eje: "x", en: 36.5, a: 22, b: 34, y0: 4.4, y1: 6.5, zona: "anilloE" },
  ],

  puertas: [
    { id: "ascensor", x: 28.5, z: 47.5, y: 3.6, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" },
    { id: "anillo", x: 28, z: 41.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "llegada", tipo: "cristal" },
    { id: "baterias", x: 14.5, z: 27, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "baterias" },
    { id: "frio", x: 28, z: 14.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "frio", cierre: "llave", llave: "tarjeta" },
    { id: "transformadores", x: 41.5, z: 27, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "transformadores", cierre: "otroLado", desde: "e" },
    { id: "taller", x: 19.5, z: 33, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "taller" },
    { id: "cables", x: 36.5, z: 31, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "cables" },
    { id: "escalera", x: 48.5, z: 23, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "escalera" },
    { id: "montacargas", x: 28.5, z: 19.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "montacargas", tipo: "ascensor", cierre: "guion" },
    { id: "armario", x: 14.98, z: 17, y: 3.6, ancho: 2, alto: 2.3, eje: "z", zona: "anilloN", tipo: "panel", aspecto: "armario", cierre: "guion", desde: "e" },
  ],

  lamparas: [
    { tipo: "slab", x: 28.5, y: 6.4, z: 49.6, zona: "ascensor", largo: 1.6, color: 0xfff0d8, k: 0.6, de: "siempre" },
    // Llegada: una sola lámpara, para que mande lo que se ve por la puerta
    { tipo: "cage", x: 25, y: 7.2, z: 44.6, zona: "llegada", giro: E, largo: 1.4, cuelga: 0.6, color: LUZ, k: 0.75 }, { tipo: "bulkhead", x: 28, y: 6.45, z: 42.04, zona: "llegada", giro: 0, color: CREMA, k: 0.6, de: "siempre" },
    // Anillo: tubos blancos en el techo, a tramos; con todo cortado, brasas en las esquinas
    ...[18, 24, 32, 38].flatMap((x) => [{ tipo: "tubes" as const, x, y: 6.75, z: 39.2, zona: "anilloS", largo: 2.2, color: x === 32 ? CREMA : LUZ, k: 1.35 }, { tipo: "tubes" as const, x, y: 6.75, z: 16.8, zona: "anilloN", largo: 2.2, color: x === 24 ? CREMA : LUZ, k: 1.35 }]),
    ...[22, 28, 34].flatMap((z) => [{ tipo: "tubes" as const, x: 16.8, y: 6.75, z, zona: "anilloO", giro: E, largo: 2.2, color: LUZ, k: 1.35, estado: (z === 34 ? "flick" : undefined) as "flick" | undefined }, { tipo: "tubes" as const, x: 39.2, y: 6.75, z, zona: "anilloE", giro: E, largo: 2.2, color: z === 28 ? CREMA : LUZ, k: 1.35 }]),
    { tipo: "bulkhead", x: 15.04, y: 6.4, z: 38.6, zona: "anilloS", giro: E, color: ROJA, k: 0.6, de: "emergencia" }, { tipo: "bulkhead", x: 40.96, y: 6.4, z: 38.6, zona: "anilloS", giro: O, color: ROJA, k: 0.6, de: "emergencia" }, { tipo: "bulkhead", x: 40.96, y: 6.4, z: 17.2, zona: "anilloN", giro: O, color: ROJA, k: 0.6, de: "emergencia" },
    { tipo: "bulkhead", x: 22, y: 6.4, z: 15.04, zona: "anilloN", giro: 0, color: ROJA, k: 0.5, de: "emergencia" }, { tipo: "bulkhead", x: 40.96, y: 6.4, z: 31, zona: "anilloE", giro: O, color: ROJA, k: 0.5, de: "emergencia" }, { tipo: "bulkhead", x: 19.04, y: 6.55, z: 23, zona: "pozo", giro: E, color: VERDE, k: 0.6, de: "emergencia" },
    // Una luz sobre la puerta de cada alimentador
    { tipo: "bulkhead", x: 15.04, y: 6.45, z: 27, zona: "anilloO", giro: E, color: CREMA, k: 0.75 }, { tipo: "bulkhead", x: 28, y: 6.45, z: 15.04, zona: "anilloN", giro: 0, color: HIELO, k: 0.8 }, { tipo: "bulkhead", x: 40.96, y: 6.45, z: 27, zona: "anilloE", giro: O, color: FLEXO, k: 0.8 },
    // Pozo: focos blancos donde se pelea, que se apagan con el resto
    ...[[23.4, 24.4], [32.8, 23.2], [33, 32.4]].map(([x, z]) => ({ tipo: "cage" as const, x, y: 11.4, z, zona: "pozo", largo: 1.4, cuelga: 6.6, color: CREMA, k: 1.7, alcance: 9 })),
    // Pozo: la columna azul; al apagarse, el piloto verde del montacargas
    { tipo: "bar", x: 25.8, y: 4.6, z: 28, zona: "pozo", color: AZUL, k: 2.2, oculta: true, alcance: 14 }, { tipo: "bar", x: 30.2, y: 4.6, z: 28, zona: "pozo", color: AZUL, k: 2.2, oculta: true, alcance: 14 }, { tipo: "bar", x: 28, y: 8.6, z: 25.8, zona: "pozo", color: AZUL, k: 1.7, oculta: true, alcance: 13 }, { tipo: "bar", x: 28, y: 8.6, z: 30.2, zona: "pozo", color: AZUL, k: 1.7, oculta: true, alcance: 13 },
    { tipo: "bulkhead", x: 28.5, y: 3.05, z: 20.04, zona: "pozo", giro: 0, color: VERDE, k: 0.95, de: "emergencia" }, { tipo: "cage", x: 23.6, y: 3.4, z: 33.4, zona: "pozo", largo: 1.2, color: LUZ, k: 0.7 }, { tipo: "bulkhead", x: 20.04, y: 2.95, z: 33, zona: "pozo", giro: E, color: FLEXO, k: 0.7, de: "siempre" }, { tipo: "bulkhead", x: 35.96, y: 2.95, z: 31, zona: "pozo", giro: O, color: FLEXO, k: 0.7, de: "siempre" },
    ...[[22, 22], [34, 22], [34, 34]].map(([x, z]) => ({ tipo: "beacon" as const, x, y: 1.1, z, zona: "pozo", color: ROJA, k: 0.32, de: "emergencia" as const })),
    // Baterías
    ...[23.6, 27, 30.6].map((z) => ({ tipo: "bell" as const, x: 9.4, y: 7.6, z, zona: "baterias", cuelga: 0.9, color: LUZ, k: 2, alcance: 12 })), { tipo: "bulkhead", x: 4.04, y: 6.1, z: 27, zona: "baterias", giro: E, color: FLEXO, k: 0.7, de: "siempre" }, { tipo: "sconce", x: 7, y: 6.2, z: 20.04, zona: "baterias", giro: 0, color: CREMA, k: 0.6, de: "siempre" }, { tipo: "sconce", x: 7, y: 6.2, z: 33.96, zona: "baterias", giro: N, color: CREMA, k: 0.6, de: "siempre" },
    // Refrigeración
    ...[23, 28, 33].map((x) => ({ tipo: "bell" as const, x, y: 7.8, z: 9.4, zona: "frio", cuelga: 0.9, color: HIELO, k: 2.7, alcance: 12 })), { tipo: "bulkhead", x: 28, y: 6.3, z: 5.04, zona: "frio", giro: 0, color: FLEXO, k: 0.8, de: "siempre" }, { tipo: "bar", x: 24, y: 4.1, z: 6.4, zona: "frio", color: AZUL, k: 0.7, oculta: true, alcance: 7 },
    // Transformadores
    ...[23.4, 30.6].map((z) => ({ tipo: "bell" as const, x: 45, y: 7.4, z, zona: "transformadores", cuelga: 0.7, color: CREMA, k: 2.2, alcance: 11 })), { tipo: "bulkhead", x: 45, y: 6.1, z: 33.96, zona: "transformadores", giro: N, color: FLEXO, k: 0.8, de: "siempre" }, { tipo: "bar", x: 45, y: 4, z: 27, zona: "transformadores", giro: E, color: OXIDO, k: 0.6, oculta: true, de: "siempre", alcance: 6 },
    // Galería de cables y escalera
    ...[39.4, 44, 48].map((x) => ({ tipo: "cage" as const, x, y: 2.8, z: 31, zona: "cables", largo: 1.2, color: LUZ, k: 0.55, de: "siempre" as const, estado: (x === 44 ? "flick" : undefined) as "flick" | undefined })), { tipo: "cage", x: 51, y: 7.4, z: 27, zona: "escalera", giro: E, largo: 1.4, cuelga: 0.8, color: LUZ, k: 0.9, de: "siempre" },
    // Taller: la luz de la mesa
    { tipo: "pendant", x: 11.2, y: 3.1, z: 25.6, zona: "taller", cuelga: 0.9, largo: 1.2, color: FLEXO, k: 0.75, de: "siempre" }, { tipo: "louver", x: 14.6, y: 3.1, z: 30.4, zona: "taller", largo: 2.4, color: CREMA, k: 0.75 }, { tipo: "sconce", x: 8.04, y: 1.9, z: 31.4, zona: "taller", giro: E, color: FLEXO, k: 0.5, de: "siempre" },
    { tipo: "slab", x: 28.5, y: 2.9, z: 17.4, zona: "montacargas", largo: 1.6, color: 0xf0f6ee, k: 0.85, de: "siempre" }, { tipo: "sconce", x: 10.04, y: 5.4, z: 17, zona: "escondite", giro: E, color: FLEXO, k: 0.7, de: "siempre" }, { tipo: "bar", x: 15.7, y: 3.86, z: 17, zona: "anilloN", giro: E, color: FLEXO, k: 1.5, de: "siempre", oculta: true, alcance: 3 }, // (la rendija del armario apagado)
  ],

  muebles: [
    { id: "cabina", x: 15.25, z: 34.97, giro: N, zona: "taller", bateria: true },
    // Llegada
    { id: "bancos", x: 23, z: 46.6, y: 3.6, giro: N, zona: "llegada" }, { id: "cajas", x: 32.9, z: 43, y: 3.6, giro: O, zona: "llegada" }, { id: "cart", x: 32.8, z: 45.6, y: 3.6, giro: 0.3, zona: "llegada" }, { id: "locker", x: 22.5, z: 43, y: 3.6, giro: E, zona: "llegada" }, { id: "locker", x: 22.5, z: 44, y: 3.6, giro: E, zona: "llegada", variante: 1 }, { id: "extinguisher", x: 31, z: 42.3, y: 3.6, giro: 0, zona: "llegada" },
    // Anillo: armarios contra el muro de fuera; alguno se ha quedado en medio y obliga a rodear
    ...[16.6, 19.15, 21.7, 32, 34.55, 37.1].map((x) => ({ id: "rack" as const, x, z: 40.4, y: 3.6, giro: N, zona: "anilloS" })), ...[20.4, 22.95, 33.2, 35.75, 38.3].map((x) => ({ id: "rack" as const, x, z: 15.6, y: 3.6, giro: 0, zona: "anilloN" })),
    ...[20.6, 23.15, 31, 33.55].map((z) => ({ id: "rack" as const, x: 15.6, z, y: 3.6, giro: E, zona: "anilloO" })), ...[23.15, 31, 33.55].map((z) => ({ id: "rack" as const, x: 40.4, z, y: 3.6, giro: O, zona: "anilloE" })),
    { id: "rack", x: 17.7, z: 36.6, y: 3.6, giro: 0, zona: "anilloO" }, { id: "rack", x: 38.2, z: 19.4, y: 3.6, giro: N, zona: "anilloE" }, { id: "rack", x: 25.4, z: 38, y: 3.6, giro: E, zona: "anilloS" }, { id: "rack", x: 30.3, z: 18, y: 3.6, giro: O, zona: "anilloN" },
    { id: "cajas", x: 38, z: 35, y: 3.6, giro: 0.1, zona: "anilloE" }, { id: "cart", x: 18.3, z: 30.6, y: 3.6, giro: 1.4, zona: "anilloO" }, { id: "extinguisher", x: 15.3, z: 25.4, y: 3.6, giro: E, zona: "anilloO" }, { id: "extinguisher", x: 40.7, z: 25.4, y: 3.6, giro: O, zona: "anilloE" }, { id: "vallado", x: 25.6, z: 16.6, y: 3.6, giro: 0.7, zona: "anilloN" },
    // Pozo
    { id: "columna", x: 28, z: 28, zona: "pozo" }, { id: "cajas", x: 33.6, z: 25, giro: 0.2, zona: "pozo" }, { id: "cajas", x: 24.2, z: 23.6, giro: 1.5, zona: "pozo", variante: 1 }, { id: "rack", x: 31.6, z: 34.4, giro: N, zona: "pozo" }, { id: "vallado", x: 32.4, z: 21.6, giro: 0.3, zona: "pozo" }, { id: "maleta", x: 25.6, z: 34, giro: 0.6, zona: "pozo" }, { id: "caldera", x: 26, z: 34.6, giro: 0, zona: "pozo" },
    // Baterías: dos filas de cuadros con pasillo en medio y, a los lados del alimentador, dos armarios
    ...[24.9, 29.1].map((z) => ({ id: "armario" as const, x: 4.42, z, y: 3.6, giro: E, zona: "baterias" })),
    ...[23.4, 30.6].flatMap((z) => [6.4, 11].map((x) => ({ id: "cuadro" as const, x, z, y: 3.6, giro: z < 27 ? N : 0, zona: "baterias" }))), { id: "rack", x: 12, z: 20.6, y: 3.6, giro: 0, zona: "baterias" }, { id: "rack", x: 12, z: 33.4, y: 3.6, giro: N, zona: "baterias" }, { id: "cajas", x: 13.4, z: 24.4, y: 3.6, giro: O, zona: "baterias", variante: 1 }, { id: "cajas", x: 9, z: 27.6, y: 3.6, giro: 0.2, zona: "baterias" }, { id: "cart", x: 4.8, z: 32.6, y: 3.6, giro: 0.2, zona: "baterias" },
    // Refrigeración: dos enfriadoras y los ventiladores del fondo
    { id: "caldera", x: 23.4, z: 8, y: 3.6, giro: 0, zona: "frio" }, { id: "caldera", x: 32.6, z: 8, y: 3.6, giro: 0, zona: "frio" }, { id: "caldera", x: 32.6, z: 11.6, y: 3.6, giro: N, zona: "frio" }, ...[22, 25, 31, 34].map((x) => ({ id: "ventilador" as const, x, z: 5.02, y: 6.2, giro: 0, zona: "frio" })), { id: "archivador", x: 20.4, z: 12.6, y: 3.6, giro: E, zona: "frio" }, { id: "vallado", x: 26, z: 11, y: 3.6, giro: 1.2, zona: "frio" },
    // Transformadores
    { id: "caldera", x: 45.2, z: 26.4, y: 3.6, giro: E, zona: "transformadores" }, { id: "cuadro", x: 42.4, z: 31.4, y: 3.6, giro: E, zona: "transformadores" }, { id: "cuadro", x: 47.6, z: 30.4, y: 3.6, giro: O, zona: "transformadores" }, { id: "rack", x: 43.4, z: 20.6, y: 3.6, giro: 0, zona: "transformadores" }, { id: "vallado", x: 43.4, z: 28.9, y: 3.6, giro: 0.4, zona: "transformadores" },
    // Galería y escalera
    { id: "cajas", x: 41.6, z: 29.6, giro: 0, zona: "cables", variante: 1 }, { id: "cajas", x: 46.2, z: 32.5, giro: N, zona: "cables" }, { id: "extinguisher", x: 49.4, z: 32.6, giro: E, zona: "escalera" },
    // Taller
    { id: "desk", x: 11.2, z: 25, giro: 0, zona: "taller" }, { id: "shelf", x: 8.6, z: 26.4, giro: E, zona: "taller" }, { id: "shelf", x: 14.4, z: 24.6, giro: 0, zona: "taller" }, { id: "sofa", x: 8.8, z: 30, giro: E, zona: "taller" }, { id: "vending", x: 8.6, z: 33.4, giro: E, zona: "taller", bateria: true }, { id: "mesaComer", x: 12, z: 30.8, zona: "taller" }, { id: "archivador", x: 17.6, z: 24.5, giro: 0, zona: "taller" }, { id: "archivador", x: 17, z: 24.5, giro: 0, zona: "taller", variante: 1 }, { id: "locker", x: 13, z: 34.4, giro: N, zona: "taller" }, { id: "locker", x: 14, z: 34.4, giro: N, zona: "taller", variante: 1 }, { id: "bin", x: 16, z: 34.4, zona: "taller" },
    // Tras el armario apagado: un catre y poco más
    { id: "cama", x: 11, z: 18, y: 3.6, giro: E, zona: "escondite", variante: 1 }, { id: "archivador", x: 13.4, z: 15.6, y: 3.6, giro: O, zona: "escondite" }, { id: "manta", x: 12.4, z: 18.2, y: 3.6, giro: 0.4, zona: "escondite" },
  ],
  tramos: [
    // La fibra de la columna: da la vuelta al anillo por el techo y se apaga con todo lo demás
    { id: "fibra", x0: 18.2, z0: 19, x1: 18.2, z1: 37, y: 6.5, zona: "anilloO", n: 4, antes: false }, { id: "fibra", x0: 37.8, z0: 19, x1: 37.8, z1: 37, y: 6.5, zona: "anilloE", n: 4, antes: false }, { id: "fibra", x0: 19, z0: 18.2, x1: 37, z1: 18.2, y: 6.5, zona: "anilloN", n: 4, antes: false }, { id: "fibra", x0: 19, z0: 37.8, x1: 37, z1: 37.8, y: 6.5, zona: "anilloS", n: 4, antes: false },
    // Bandejas de cable: salen de la columna y van, por el techo del anillo, a la sala de cada alimentador
    { id: "bandeja", x0: 15, z0: 27, x1: 19, z1: 27, y: 6.62, zona: "anilloO", n: 6 }, { id: "bandeja", x0: 28, z0: 15, x1: 28, z1: 19, y: 6.62, zona: "anilloN", n: 6 }, { id: "bandeja", x0: 37, z0: 27, x1: 41, z1: 27, y: 6.62, zona: "anilloE", n: 6 },
    { id: "tubos", x0: 18.6, z0: 19, x1: 18.6, z1: 37, y: 6.7, zona: "anilloO", r: 0.07, n: 3 }, { id: "tubos", x0: 37.4, z0: 19, x1: 37.4, z1: 37, y: 6.7, zona: "anilloE", r: 0.07, n: 3 }, { id: "tubos", x0: 15, z0: 18.6, x1: 41, z1: 18.6, y: 6.7, zona: "anilloN", r: 0.07, n: 3 }, { id: "tubos", x0: 15, z0: 37.4, x1: 41, z1: 37.4, y: 6.7, zona: "anilloS", r: 0.07, n: 3 },
    { id: "bandeja", x0: 37, z0: 29.4, x1: 53, z1: 29.4, y: 2.5, zona: "cables", n: 8 }, { id: "bandeja", x0: 37, z0: 32.6, x1: 49, z1: 32.6, y: 2.5, zona: "cables", n: 8 }, { id: "tubos", x0: 37, z0: 32.75, x1: 49, z1: 32.75, y: 1.1, zona: "cables", r: 0.09, n: 3 },
    { id: "conducto", x0: 20, z0: 12.8, x1: 36, z1: 12.8, y: 7, zona: "frio", r: 0.36 }, { id: "tubos", x0: 20, z0: 6.2, x1: 36, z1: 6.2, y: 6.9, zona: "frio", r: 0.12, n: 3 }, { id: "conducto", x0: 4, z0: 21.4, x1: 14, z1: 21.4, y: 6.9, zona: "baterias", r: 0.26 }, { id: "conducto", x0: 8, z0: 29, x1: 19, z1: 29, y: 2.8, zona: "taller", r: 0.2 },
  ],
  letreros: [
    { texto: { es: "PLANTA −2", en: "LEVEL −2" }, x: 24, y: 5.9, z: 42, mira: "s", ancho: 2.8, alto: 0.6, zona: "llegada", estilo: "letras", color: "#bfe6f0" },
    ...([["B1", 15, 5.6, 29.2, "e", "anilloO"], ["B2", 25.6, 5.6, 15, "s", "anilloN"], ["B3", 41, 5.6, 29.2, "o", "anilloE"]] as const).map(([t, x, y, z, mira, zona]) => ({ texto: { es: t, en: t }, x, y, z, mira, ancho: 1.2, alto: 0.9, zona, estilo: "letras" as const, color: "#bfe6f0" })),
    { texto: { es: "ALIMENTADOR 1", en: "FEEDER 1" }, sub: { es: "Baterías", en: "Batteries" }, x: 15, y: 6.62, z: 27, mira: "e", ancho: 1.9, alto: 0.34, zona: "anilloO", estilo: "placa", color: "#1f6a74" }, { texto: { es: "ALIMENTADOR 2", en: "FEEDER 2" }, sub: { es: "Refrigeración · con tarjeta", en: "Cooling · keycard" }, x: 28, y: 6.62, z: 15, mira: "s", ancho: 1.9, alto: 0.34, zona: "anilloN", estilo: "placa", color: "#2c4a86" }, { texto: { es: "ALIMENTADOR 3", en: "FEEDER 3" }, sub: { es: "Transformadores", en: "Transformers" }, x: 41, y: 6.62, z: 27, mira: "o", ancho: 1.9, alto: 0.34, zona: "anilloE", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "TALLER", en: "WORKSHOP" }, x: 20, y: 2.76, z: 33, mira: "e", ancho: 1.2, alto: 0.26, zona: "pozo", estilo: "placa", color: "#1f6a74" }, { texto: { es: "CABLES · ALIM. 3  ↑", en: "CABLES · FEEDER 3  ↑" }, x: 36, y: 2.76, z: 31, mira: "o", ancho: 1.9, alto: 0.28, zona: "pozo", estilo: "placa", color: "#3c5a68" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 28.5, y: 3.4, z: 20, mira: "s", ancho: 1.8, alto: 0.44, zona: "pozo", estilo: "placa", color: "#1c6b4a" },
    { texto: { es: "SALIDA  ↓", en: "EXIT  ↓" }, x: 19, y: 6.42, z: 23, mira: "o", ancho: 1.3, alto: 0.3, zona: "anilloO", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "SECCIONADOR A", en: "ISOLATOR A" }, x: 7, y: 5.75, z: 20, mira: "s", ancho: 1.3, alto: 0.26, zona: "baterias", estilo: "aviso" }, { texto: { es: "SECCIONADOR B", en: "ISOLATOR B" }, x: 7, y: 5.75, z: 34, mira: "n", ancho: 1.3, alto: 0.26, zona: "baterias", estilo: "aviso" },
    { texto: { es: "ALTA TENSIÓN", en: "HIGH VOLTAGE" }, x: 48, y: 6, z: 27, mira: "o", ancho: 1.6, alto: 0.4, zona: "transformadores", estilo: "aviso" },
  ],
  // Desde el ascensor sale una raya que se abre en dos y da la vuelta entera; en cada puerta, un ramal
  rayas: [
    { puntos: [[28.5, 46.9], [28.5, 43], [28, 42.1]], y: 3.6, color: BLANCO, zona: "llegada" }, { puntos: [[28, 40.9], [28, 39.2]], y: 3.6, color: BLANCO, zona: "anilloS" }, { puntos: [[17.4, 39.2], [38.6, 39.2]], y: 3.6, color: BLANCO, zona: "anilloS" },
    { puntos: [[17.2, 35.6], [17.2, 19]], y: 3.6, color: BLANCO, zona: "anilloO" }, { puntos: [[17.2, 27], [15.1, 27]], y: 3.6, color: 0x2f8f9c, zona: "anilloO" }, { puntos: [[38.8, 36.9], [38.8, 20.6]], y: 3.6, color: BLANCO, zona: "anilloE" }, { puntos: [[38.8, 27], [40.9, 27]], y: 3.6, color: 0x3a5fa8, zona: "anilloE" }, { puntos: [[17.4, 16.9], [38.6, 16.9]], y: 3.6, color: BLANCO, zona: "anilloN" }, { puntos: [[28, 16.9], [28, 15.1]], y: 3.6, color: 0x4a93a8, zona: "anilloN" },
    { puntos: [[23, 32.8], [20.1, 32.8]], color: 0x4a93a8, zona: "pozo" }, { puntos: [[31.6, 31], [35.9, 31]], color: 0x3a5fa8, zona: "pozo" }, { puntos: [[37.1, 31], [50, 31]], color: 0x3a5fa8, zona: "cables" },
  ],
  manchas: [
    { tipo: "scorch", x: 16.2, z: 16.2, y: 3.6, w: 1.9, d: 0.5, giro: 0.6, zona: "anilloN" }, // (lo que ha rozado el armario al abrirse)
    { tipo: "stain", x: 30, z: 38.4, y: 3.6, w: 2.4, d: 1.6, zona: "anilloS" }, { tipo: "scorch", x: 17, z: 32, y: 3.6, w: 2, d: 1.8, zona: "anilloO" }, { tipo: "crack", x: 38.6, z: 29.6, y: 3.6, w: 2.6, d: 1.6, giro: 1.2, zona: "anilloE" }, { tipo: "puddle", x: 27, z: 10.2, y: 3.6, w: 4, d: 2.8, giro: 0.3, zona: "frio" }, { tipo: "puddle", x: 27.8, z: 32.4, w: 3.4, d: 2, giro: 0.2, zona: "pozo" }, { tipo: "scorch", x: 32.4, z: 28.6, w: 2.6, d: 2.2, zona: "pozo" }, { tipo: "stain", x: 9.4, z: 26, y: 3.6, w: 2.6, d: 1.8, zona: "baterias" }, { tipo: "stain", x: 13.4, z: 27, w: 2, d: 1.4, zona: "taller" }, { tipo: "crack", x: 24.4, z: 30.4, w: 3, d: 1.8, giro: 0.5, zona: "pozo" },
  ],
  cofres: [{ id: "escondite", x: 10.9, z: 15.9, y: 3.6, giro: 0, zona: "escondite" }, { id: "taller", x: 16.6, z: 27.4, giro: O, zona: "taller" }],

  pasos: [
    { id: "llegar", texto: { es: "Entra en el anillo", en: "Enter the ring" }, en: [28, 5.2, 40] },
    { id: "alimentadores", texto: { es: "Corta los tres alimentadores", en: "Cut the three feeders" }, en: [5, 5, 27], cuenta: ["alim-1", "alim-2", "alim-3"], metas: [["secc-a", [7, 5, 21]], ["secc-b", [7, 5, 33]], ["alim-1", [5, 5, 27]], ["tarjeta", [11.4, 1.4, 25.9]], ["alim-3", [45, 5, 33]], ["alim-2", [28, 5, 6]]] },
    { id: "bajar", texto: { es: "Baja al montacargas", en: "Go down to the goods lift" }, en: [28.5, 1.7, 21.4], salida: true },
    { id: "montacargas", texto: { es: "Entra en el montacargas", en: "Step into the goods lift" }, en: [28.5, 1.7, 17.4], salida: true },
  ],

  aparatos: [
    { id: "cabina", x: 15.25, y: 1.5, z: 35, mira: "n", zona: "taller", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin2", x: 34, y: 5.1, z: 14, mira: "n", zona: "frio", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
    { id: "tarjeta", x: 11.5, y: 0.765, z: 25.15, mira: "s", zona: "taller", usar: { es: "Coger la tarjeta", en: "Take the keycard" }, al: [{ hacer: "llave", id: "tarjeta" }], forma: "tarjeta", radio: 1.5 },
    { id: "seccionador-a", x: 7, y: 5, z: 20.02, mira: "s", zona: "baterias", usar: { es: "Abrir el seccionador A", en: "Open isolator A" }, al: [{ hacer: "marca", id: "secc-a" }, { hacer: "sonido", id: "cerrojo" }], forma: "palanca", radio: 1.8 }, { id: "seccionador-b", x: 7, y: 5, z: 33.98, mira: "n", zona: "baterias", usar: { es: "Abrir el seccionador B", en: "Open isolator B" }, al: [{ hacer: "marca", id: "secc-b" }, { hacer: "sonido", id: "cerrojo" }], forma: "palanca", radio: 1.8 },
    { id: "alimentador-1", x: 4.02, y: 5, z: 27, mira: "e", zona: "baterias", usar: { es: "Cortar el alimentador 1", en: "Cut feeder 1" }, falta: { es: "Abre antes los seccionadores A y B", en: "Open isolators A and B first" }, necesita: ["secc-a", "secc-b"], al: [{ hacer: "marca", id: "alim-1" }, { hacer: "sonido", id: "golpe" }, { hacer: "encuentro", id: "tras-1" }], forma: "palanca", radio: 1.9 },
    { id: "alimentador-2", x: 28, y: 5, z: 5.02, mira: "s", zona: "frio", usar: { es: "Cortar el alimentador 2", en: "Cut feeder 2" }, al: [{ hacer: "marca", id: "alim-2" }, { hacer: "sonido", id: "golpe" }, { hacer: "encuentro", id: "tras-2" }], forma: "palanca", radio: 1.9 },
    { id: "alimentador-3", x: 45, y: 5, z: 33.98, mira: "n", zona: "transformadores", usar: { es: "Cortar el alimentador 3", en: "Cut feeder 3" }, al: [{ hacer: "marca", id: "alim-3" }, { hacer: "sonido", id: "golpe" }, { hacer: "encuentro", id: "tras-3" }], forma: "palanca", radio: 1.9 },
    { id: "armario", x: 15.1, y: 4.9, z: 17, mira: "e", zona: "anilloN", usar: { es: "Tirar del armario", en: "Pull the rack" }, al: [{ hacer: "abrir", puerta: "armario" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.7 },
  ],
  /** Con los tres cortados se va la luz y llega gente por los dos lados. */
  juntos: [{ necesita: ["alim-1", "alim-2", "alim-3"], al: [{ hacer: "corriente" }, { hacer: "cumple", tipo: "destroy" }, { hacer: "paso", id: "bajar" }, { hacer: "encuentro", id: "pinza" }] }],

  encuentros: [
    { id: "ronda-sur", zona: "anilloS", puesto: true, tropa: [{ tipo: "cyberpistol", x: 17.4, z: 38.6, y: 3.6, mira: "o", ronda: [20.4, 38.6] }] }, // (uno solo y lejos de la puerta: el arranque deja mirar)
    { id: "ronda-oeste", zona: "anilloO", puesto: true, tropa: [{ tipo: "cyberrifle", x: 17.1, z: 32.4, y: 3.6, mira: "n", ronda: [17.1, 22] }] },
    { id: "ronda-este", zona: "anilloE", puesto: true, tropa: [{ tipo: "cyberpistol", x: 39.4, z: 34, y: 3.6, mira: "n" }, { tipo: "cybershotgun", x: 38.4, z: 24, y: 3.6, mira: "s", ronda: [38.4, 31] }] },
    { id: "norte", zona: "anilloN", puesto: true, tropa: [{ tipo: "cyberrifle", x: 24, z: 17.6, y: 3.6, mira: "s" }, { tipo: "drone", x: 35, z: 17.4, y: 3.6, mira: "o" }] },
    { id: "baterias", zona: "baterias", puesto: true, tropa: [{ tipo: "cybershock", x: 6, z: 26, y: 3.6, mira: "o" }, { tipo: "spider", x: 9, z: 32.4, y: 3.6, mira: "e" }] },
    { id: "pozo", zona: "pozo", puesto: true, tropa: [{ tipo: "cyberpistol", x: 33, z: 30, mira: "o", ronda: [33, 27] }, { tipo: "cyberblade", x: 24.6, z: 27.6, mira: "n" }, { tipo: "small", x: 30, z: 23, mira: "s" }] },
    { id: "galeria", zona: "cables", puesto: true, tropa: [{ tipo: "spider", x: 43.6, z: 31, mira: "o" }, { tipo: "spider", x: 47.6, z: 30.4, mira: "o" }] },
    { id: "transformadores", zona: "transformadores", puesto: true, tropa: [{ tipo: "cybershotgun", x: 43.2, z: 24, y: 3.6, mira: "o" }] },
    { id: "frio", zona: "frio", puesto: true, tropa: [{ tipo: "cyberrifle", x: 28, z: 7.4, y: 3.6, mira: "n" }, { tipo: "hound", x: 21.4, z: 10.6, y: 3.6, mira: "e" }, { tipo: "hound", x: 30, z: 10, y: 3.6, mira: "o" }] },
    { id: "tras-1", zona: "anilloO", tropa: [{ tipo: "cyberblade", x: 17.4, z: 21, y: 3.6, tras: 1 }, { tipo: "cyberpistol", x: 17.4, z: 34, y: 3.6, tras: 2 }] },
    { id: "tras-2", zona: "anilloN", tropa: [{ tipo: "cybershotgun", x: 36, z: 17.2, y: 3.6, tras: 1 }, { tipo: "hound", x: 20, z: 17.2, y: 3.6, tras: 2 }] },
    { id: "tras-3", zona: "anilloE", tropa: [{ tipo: "cyberrifle", x: 38.8, z: 32, y: 3.6, tras: 1 }, { tipo: "hound", x: 38.6, z: 23, y: 3.6, tras: 2 }] },
    // La última: por la escalera del oeste y por la galería del este, a la vez
    { id: "pinza", zona: "pozo", tropa: [{ tipo: "cyberrifle", x: 24.6, z: 21.6, tras: 5 }, { tipo: "cyberpistol", x: 23.4, z: 32.4, tras: 6 }, { tipo: "drone", x: 33, z: 24, tras: 7 }] },
    { id: "final", zona: "pozo", tropa: [{ tipo: "cyberpistol", x: 17.4, z: 23, y: 3.6, tras: 0.5 }, { tipo: "cybershotgun", x: 38, z: 31, tras: 1 }, { tipo: "cyberrifle", x: 17.4, z: 25.4, y: 3.6, tras: 3 }, { tipo: "cybershock", x: 39.6, z: 31, tras: 4 }], al: [{ hacer: "abrir", puerta: "montacargas" }, { hacer: "paso", id: "montacargas" }] },
  ],
  disparadores: [
    { id: "inicio", x0: 27, z0: 48, x1: 30, z1: 51, al: [{ hacer: "paso", id: "llegar" }] },
    { id: "anillo", x0: 15, z0: 37, x1: 41, z1: 41, y0: 3, al: [{ hacer: "paso", id: "alimentadores" }] },
    { id: "final", x0: 20, z0: 20, x1: 36, z1: 36, y1: 1.5, necesita: ["corriente"], al: [{ hacer: "encuentro", id: "final" }] },
    { id: "salida", x0: 27, z0: 16, x1: 30, z1: 18.9, necesita: ["limpio:final"], al: [{ hacer: "ganar" }] },
  ],
};
