// Etapa 1 · Nivel 4. La refrigeración líquida: una balsa con armarios de servidores sumergidos y encendidos en medio, tres salas alrededor y, debajo, la galería de tuberías.
// La salida se ve desde el primer minuto, encendida en el fondo de la balsa llena. Hay que vaciarla: dar corriente a la bomba, bajar a
// arrancarla y salir por el otro lado, porque al arrancar revienta una tubería y el agua sube por fases detrás de uno. Arriba falta el
// volante de la válvula. Y mientras baja el agua, el puente se defiende por sus tres lados. Lo que había debajo aparece solo.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI;
const FRIA = 0xeef4f8, AGUA = 0x62c8f2, AIRE = 0xf2f2ec, CREMA = 0xf4f1ea, SALIDA = 0x6fe8a0, FLEXO = 0xffd2a0;
const RAYA = 0x3a5fa8, RAYAC = 0x2f8f9c;

export const E1N4: Nivel = {
  id: "e1-l4", ancho: 62, fondo: 51, seApaga: true,
  // Abajo: p fondo de la balsa · h hueco del oeste · g galería (m, su cristal bajo el agua) · u subida · b bombas · e escalera · t desagüe ·
  // n montacargas. Arriba: r el borde de la balsa · v ventilación · c cuadros · f filtros · k taller · l llegada · i ascensor.
  plantas: [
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
      ".....uuuugggggggggggggggggggggggggggggggggg.bbbbbbbbbbb.......",
      ".....uuuuggggggggggggggggggggggggggggggggggGbbbbbbbbbbb.......",
      ".....uuuuggggggggggggggggggggggggggggggggggGbbbbbbbbbbb.......",
      ".....uuuugggggggggggggggggggggggggggggggggg.bbbbbbbbbbb.......",
      ".....uuuu...................gggg............bbbbbbbbbbb.......",
      ".....uuuu...................gggg............bbbbbbbbbbb.......",
      ".....uuuu...................gggg............bbbbbbbbbbb.......",
      ".....uuuu...................gggg............bbbbbbbbbbb.eeee..",
      ".....uuuu...................mmmm............bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbbQeeee..",
      "....................pppppppppppppppppppp....bbbbbbbbbbbQeeee..",
      ".................hhhpppppppppppppppppppp....bbbbbbbbbbb.eeee..",
      ".................hhhpppppppppppppppppppp................eeee..",
      ".................hhhpppppppppppppppppppp......................",
      ".................hhhpppppppppppppppppppp......................",
      "....................pppppppppppppppppppp......................",
      ".............................TT...............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................tttt..............................",
      "............................MMM...............................",
      "............................nnn...............................",
      "............................nnn...............................",
      "............................nnn...............................",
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
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      "......................vvvvvvvvvvvvvvvv........................",
      ".............................VV...............................",
      ".................rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".................rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".................rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      "......UU.........rrr....................rrr.cccccccccccS......",
      ".....fffffffffff.rrr....................rrr.cccccccccccS......",
      ".....fffffffffff.rrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrrCccccccccccc.......",
      ".....fffffffffffFrrr....................rrrCccccccccccc.......",
      ".....fffffffffffFrrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrrxccccccccccc.......",
      ".....fffffffffff.rrr....................rrrxccccccccccc.......",
      ".....fffffffffff.rrr....................rrrxccccccccccc.......",
      ".....fffffffffff.rrr....................rrrxccccccccccc.......",
      ".....fffffffffff.rrr....................rrr.ccccccccccc.......",
      ".....fffffffffff.rrr....................rrr...................",
      ".....fffffffffff.rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".........KK......rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".....kkkkkkkkkkk.rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".....kkkkkkkkkkk.rrrrrrrrrrrrrrrrrrrrrrrrrr...................",
      ".....kkkkkkkkkkk.......yyyy..LL..yyyy.........................",
      ".....kkkkkkkkkkk......llllllllllllllll........................",
      ".....kkkkkkkkkkkkkkkkJllllllllllllllll........................",
      ".....kkkkkkkkkkkkkkkkJllllllllllllllll........................",
      ".....kkkkkkkkkkk......llllllllllllllll........................",
      ".....kkkkkkkkkkk......llllllllllllllll........................",
      "......................llllllllllllllll........................",
      "............................III...............................",
      "............................iii...............................",
      "............................iii...............................",
      "............................iii...............................",
      "..............................................................",
    ],
  ],
  leyenda: {
    p: { zona: "balsa", suelo: 0, techo: 11, muro: "chapa" }, r: { zona: "balsa", suelo: 3.6, techo: 11 }, h: { zona: "escondite", suelo: 0, techo: 2.3 },
    g: { zona: "tuberias", suelo: 0, techo: 3.1 }, m: { zona: "tuberias", suelo: 0.6, techo: 2.6 }, u: { zona: "subida", suelo: 0, techo: 7.4 }, U: { zona: "subida", suelo: 3.6, techo: 6.2 },
    G: { zona: "bombas", suelo: 0, techo: 2.6 }, b: { zona: "bombas", suelo: 0, techo: 3.2 }, Q: { zona: "escalera", suelo: 0, techo: 2.6 }, e: { zona: "escalera", suelo: 0, techo: 7.4 }, S: { zona: "escalera", suelo: 3.6, techo: 6.2 },
    T: { zona: "desague", suelo: 0, techo: 2.6 }, t: { zona: "desague", suelo: 0, techo: 2.9 }, M: { zona: "montacargas", suelo: 0, techo: 2.6 }, n: { zona: "montacargas", suelo: 0, techo: 2.9 },
    V: { zona: "ventilacion", suelo: 3.6, techo: 6.2 }, v: { zona: "ventilacion", suelo: 3.6, techo: 8.2 }, C: { zona: "cuadros", suelo: 3.6, techo: 6.2 }, c: { zona: "cuadros", suelo: 3.6, techo: 6.8 }, x: { zona: "cuadros", suelo: 4.4, techo: 6.4 },
    F: { zona: "filtros", suelo: 3.6, techo: 6.2 }, f: { zona: "filtros", suelo: 3.6, techo: 7.4 }, K: { zona: "taller", suelo: 3.6, techo: 6.2 }, k: { zona: "taller", suelo: 3.6, techo: 6.5 }, J: { zona: "taller", suelo: 3.6, techo: 6.2 },
    L: { zona: "llegada", suelo: 3.6, techo: 6.2 }, l: { zona: "llegada", suelo: 3.6, techo: 6.8 }, y: { zona: "llegada", suelo: 4.4, techo: 6.4 }, I: { zona: "ascensor", suelo: 3.6, techo: 6.2 }, i: { zona: "ascensor", suelo: 3.6, techo: 6.4 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.1, 0.105, 0.11], [0.338, 0.353, 0.361]] },
    llegada: { nombre: { es: "Vestuario", en: "Changing room" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.1, 0.11, 0.12], [0.323, 0.361, 0.384]], pilar: 5 },
    balsa: { nombre: { es: "Balsa de refrigeración", en: "Cooling basin" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.1, 0.12, 0.14], [0.33, 0.384, 0.422]], pilar: 5 },
    ventilacion: { nombre: { es: "Climatización", en: "Air handling" }, muro: "chapa", piso: "tecnico", cielo: "nave", tintes: { muro: [0x7f8f9a, 0x8a9aa5], piso: 0x7f8b93, cielo: 0x49545b }, ambiente: [[0.1, 0.11, 0.12], [0.361, 0.4, 0.422]], pilar: 5 },
    cuadros: { nombre: { es: "Cuadros", en: "Switch room" }, muro: "panel", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7f8b92, cielo: 0x4c565d }, ambiente: [[0.1, 0.105, 0.11], [0.338, 0.368, 0.384]] },
    escalera: { nombre: { es: "Escalera", en: "Stairs" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83 }, ambiente: [[0.09, 0.1, 0.11], [0.215, 0.238, 0.253]] },
    bombas: { nombre: { es: "Bombas", en: "Pumps" }, muro: "chapa", piso: "tecnico", cielo: "losa", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x6f7b83 }, ambiente: [[0.09, 0.1, 0.11], [0.538, 0.599, 0.646]], pilar: 5 },
    tuberias: { nombre: { es: "Galería de tuberías", en: "Pipe gallery" }, muro: "hormigon", piso: "tecnico", cielo: "losa", tintes: { muro: [0x73818a, 0x808d95], piso: 0x687681 }, ambiente: [[0.08, 0.1, 0.11], [0.4, 0.461, 0.506]], pilar: 4 },
    subida: { nombre: { es: "Subida", en: "Way up" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83 }, ambiente: [[0.09, 0.1, 0.11], [0.199, 0.223, 0.238]] },
    filtros: { nombre: { es: "Filtros", en: "Filters" }, muro: "panel", piso: "tecnico", cielo: "nave", tintes: { muro: [0x5f6f7a, 0x8d9ba3], piso: 0x7c8991, cielo: 0x49545b }, ambiente: [[0.1, 0.11, 0.12], [0.338, 0.377, 0.4]], pilar: 5 },
    taller: { nombre: { es: "Taller", en: "Workshop" }, muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x4c5a62, 0xa6b0b3], piso: 0x7f8a90, cielo: 0x98a2a6 }, ambiente: [[0.11, 0.105, 0.1], [0.353, 0.361, 0.361]] },
    desague: { nombre: { es: "Desagüe", en: "Outflow" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x5f6d76 }, ambiente: [[0.09, 0.1, 0.11], [0.284, 0.323, 0.346]] },
    montacargas: { nombre: { es: "Montacargas", en: "Goods lift" }, muro: "chapa", piso: "chapa", cielo: "losa", ambiente: [[0.12, 0.12, 0.12], [0.307, 0.314, 0.314]] },
    escondite: { nombre: { es: "Hueco bajo la balsa", en: "Hollow under the basin" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x73818a] }, ambiente: [[0.09, 0.105, 0.115], [0.176, 0.215, 0.238]] },
  },
  inicio: { x: 29.5, y: 3.6, z: 48.6, mira: "n" }, niebla: { color: 0x0b151c, cerca: 20, lejos: 90 }, foco: [30, 28], contrarreloj: 420,
  llaves: { volante: { es: "volante de la válvula", en: "valve handwheel" } },
  aguas: [
    { id: "balsa", zona: "balsa", x0: 17, z0: 20, x1: 40, z1: 35, y: 3.15, fondo: 0, halo: 3.2 }, { id: "galeria", zona: "tuberias", x0: 5, z0: 11, x1: 43, z1: 20, y: 0, fondo: 0 }, { id: "bombas", zona: "bombas", x0: 43, z0: 11, x1: 55, z1: 31, y: 0, fondo: 0 },
  ],

  escaleras: [{ x: 20.95, z: 27.4, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "balsa" }, { x: 39.05, z: 27.6, y0: 0, y1: 3.6, ancho: 1.6, sube: "s", zona: "balsa" }, { x: 58.2, z: 28.4, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "escalera" }, { x: 5.95, z: 12.6, y0: 0, y1: 3.6, ancho: 1.6, sube: "s", zona: "subida" }],
  pasarelas: [
    { x0: 20, x1: 22, z0: 20, z1: 22, y: 3.6, zona: "balsa", patas: true }, { x0: 38, x1: 40, z0: 33, z1: 35, y: 3.6, zona: "balsa", patas: true }, { x0: 56, x1: 60, z0: 18, z1: 23, y: 3.6, zona: "escalera" }, { x0: 5, x1: 9, z0: 18, z1: 20, y: 3.6, zona: "subida" },
    { x0: 20, x1: 27, z0: 27, z1: 30, y: 3.6, zona: "balsa", baranda: "ns", patas: true }, { x0: 33, x1: 40, z0: 27, z1: 30, y: 3.6, zona: "balsa", baranda: "ns", patas: true }, { x0: 27, x1: 33, z0: 25.5, z1: 31.5, y: 3.6, zona: "balsa", baranda: "ns", patas: true },
  ],
  barandas: [
    { x0: 22, z0: 20, x1: 40, z1: 20, y: 3.6, zona: "balsa" }, { x0: 20, z0: 22, x1: 20, z1: 27, y: 3.6, zona: "balsa" }, { x0: 20, z0: 30, x1: 20, z1: 35, y: 3.6, zona: "balsa" }, { x0: 40, z0: 20, x1: 40, z1: 27, y: 3.6, zona: "balsa" }, { x0: 40, z0: 30, x1: 40, z1: 33, y: 3.6, zona: "balsa" }, { x0: 20, z0: 35, x1: 38, z1: 35, y: 3.6, zona: "balsa" },
    { x0: 22, z0: 20, x1: 22, z1: 22, y: 3.6, zona: "balsa" }, { x0: 38, z0: 33, x1: 38, z1: 35, y: 3.6, zona: "balsa" },
    { x0: 27, z0: 25.5, x1: 27, z1: 27, y: 3.6, zona: "balsa" }, { x0: 27, z0: 30, x1: 27, z1: 31.5, y: 3.6, zona: "balsa" }, { x0: 33, z0: 25.5, x1: 33, z1: 27, y: 3.6, zona: "balsa" }, { x0: 33, z0: 30, x1: 33, z1: 31.5, y: 3.6, zona: "balsa" },
    { x0: 56, z0: 23, x1: 57.35, z1: 23, y: 3.6, zona: "escalera" }, { x0: 59.05, z0: 23, x1: 60, z1: 23, y: 3.6, zona: "escalera" }, { x0: 6.8, z0: 18, x1: 9, z1: 18, y: 3.6, zona: "subida" },
  ],
  ventanas: [
    { eje: "z", en: 39.5, a: 23, b: 27, y0: 4.4, y1: 6.4, zona: "llegada" }, { eje: "z", en: 39.5, a: 33, b: 37, y0: 4.4, y1: 6.4, zona: "llegada" }, { eje: "x", en: 43.5, a: 29, b: 33, y0: 4.4, y1: 6.4, zona: "cuadros" }, { eje: "z", en: 19.6, a: 28, b: 32, y0: 0.6, y1: 2.6, zona: "tuberias" },
  ],

  puertas: [
    { id: "ascensor", x: 29.5, z: 46.5, y: 3.6, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" },
    { id: "balsa", x: 30, z: 39.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "llegada", tipo: "cristal" },
    { id: "ventilacion", x: 30, z: 16.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "ventilacion" },
    { id: "cuadros", x: 43.5, z: 27, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "cuadros" },
    { id: "escalera", x: 55.5, z: 21, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "escalera" },
    { id: "bombas", x: 55.5, z: 29, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "escalera", cierre: "guion" },
    { id: "galeria", x: 43.5, z: 13, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "bombas" },
    { id: "subida", x: 7, z: 20.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "subida" },
    { id: "filtros", x: 16.5, z: 28, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "filtros", cierre: "otroLado", desde: "o" },
    { id: "taller", x: 10, z: 36.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "taller" },
    { id: "paso", x: 21.5, z: 42, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "taller", cierre: "otroLado", desde: "o" },
    { id: "desague", x: 30, z: 35.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "desague", tipo: "cristal", cierre: "guion" },
    { id: "montacargas", x: 29.5, z: 44.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "montacargas", tipo: "ascensor" },
  ],

  lamparas: [
    { tipo: "slab", x: 29.5, y: 6.4, z: 48.4, zona: "ascensor", largo: 1.6, color: FRIA, k: 0.6 },
    ...[25.5, 34].map((x) => ({ tipo: "tubes" as const, x, y: 6.8, z: 42.6, zona: "llegada", largo: 2.4, color: FRIA, k: 0.9, estado: (x === 34 ? "flick" : undefined) as "flick" | undefined })), { tipo: "bulkhead", x: 30, y: 6.45, z: 40.04, zona: "llegada", giro: 0, color: AGUA, k: 0.5 },
    // Balsa: focos altos que se miran en el agua, y los del fondo, que la encienden por dentro
    ...[[23.5, 24], [36.5, 24], [23.5, 31.5], [36.5, 31.5]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 11, z, zona: "balsa", cuelga: 2.6, color: FRIA, k: 2.9, alcance: 16 })), ...[21, 30, 39].map((x) => ({ tipo: "tubes" as const, x, y: 7.2, z: 18.2, zona: "balsa", cuelga: 0, largo: 2.2, color: FRIA, k: 0.55 })),
    { tipo: "bar", x: 24, y: 0.9, z: 21, zona: "balsa", color: AGUA, k: 2.6, oculta: true, alcance: 12 }, { tipo: "bar", x: 36, y: 0.9, z: 25, zona: "balsa", color: AGUA, k: 2.6, oculta: true, alcance: 12 }, { tipo: "bar", x: 30, y: 2.6, z: 27.6, zona: "balsa", color: 0xeef4f8, k: 2.2, oculta: true, alcance: 12 }, { tipo: "bar", x: 30, y: 2, z: 34.2, zona: "balsa", color: AGUA, k: 2.4, oculta: true, alcance: 9 },
    ...[[24, 20.04, 0], [36, 20.04, 0]].map(([x, z, g]) => ({ tipo: "bulkhead" as const, x, y: 1, z, zona: "balsa", giro: g, color: AGUA, k: 1.7 })), { tipo: "bulkhead", x: 30, y: 2.95, z: 34.96, zona: "balsa", giro: N, color: SALIDA, k: 1 }, { tipo: "bar", x: 21, y: 0.7, z: 32.4, zona: "balsa", giro: E, color: FLEXO, k: 0.9, oculta: true, alcance: 4 }, // (algo encendido en el hueco)
    { tipo: "bulkhead", x: 30, y: 6.45, z: 17.04, zona: "balsa", giro: 0, color: AIRE, k: 0.8 }, { tipo: "bulkhead", x: 42.96, y: 6.45, z: 27, zona: "balsa", giro: O, color: CREMA, k: 0.8 }, { tipo: "bulkhead", x: 17.04, y: 6.45, z: 28, zona: "balsa", giro: E, color: FRIA, k: 0.45 },
    ...[22, 38].map((x) => ({ tipo: "bulkhead" as const, x, y: 8.2, z: 38.96, zona: "balsa", giro: N, color: FRIA, k: 1.5, alcance: 11 })),
    // Ventilación, cuadros y escalera
    ...[25, 34].map((x) => ({ tipo: "bell" as const, x, y: 8.2, z: 10.4, zona: "ventilacion", cuelga: 0.9, color: AIRE, k: 3.4, alcance: 15 })), { tipo: "bulkhead", x: 30, y: 6.4, z: 5.04, zona: "ventilacion", giro: 0, color: FLEXO, k: 0.9 },
    ...[23.5, 30].map((z) => ({ tipo: "tubes" as const, x: 49, y: 6.7, z, zona: "cuadros", giro: E, largo: 2.6, color: CREMA, k: 1.7 })), { tipo: "bulkhead", x: 54.96, y: 6.4, z: 21, zona: "cuadros", giro: O, color: CREMA, k: 0.6 },
    { tipo: "cage", x: 58, y: 7.4, z: 26, zona: "escalera", giro: E, largo: 1.4, cuelga: 0.8, color: FRIA, k: 1 }, { tipo: "bulkhead", x: 56.04, y: 2.95, z: 29, zona: "escalera", giro: E, color: RAYAC, k: 0.5 },
    // Bombas y galería: lo justo, y el cristal del fondo de la balsa
    ...[[47, 15], [51.6, 24.6], [47, 28]].map(([x, z], i) => ({ tipo: "cage" as const, x, y: 3.2, z, zona: "bombas", largo: 1.4, color: 0xeef4f8, k: 3.3, estado: (i === 2 ? "flick" : undefined) as "flick" | undefined })), { tipo: "bulkhead", x: 44.04, y: 2.9, z: 13, zona: "bombas", giro: E, color: SALIDA, k: 0.6 }, { tipo: "bulkhead", x: 49, y: 2.7, z: 11.04, zona: "bombas", giro: 0, color: FLEXO, k: 0.7 },
    ...[38.5, 24, 16].map((x) => ({ tipo: "cage" as const, x, y: 3.1, z: 12.6, zona: "tuberias", largo: 1.4, color: x === 16 ? CREMA : FRIA, k: 1.8, estado: (x === 24 ? "flick" : undefined) as "flick" | undefined })), { tipo: "bar", x: 30, y: 1.7, z: 18.3, zona: "tuberias", color: AGUA, k: 1.2, oculta: true, alcance: 6 },
    { tipo: "cage", x: 7, y: 7.4, z: 15.4, zona: "subida", giro: E, largo: 1.4, cuelga: 0.8, color: CREMA, k: 1.3 }, { tipo: "bulkhead", x: 8.96, y: 2.6, z: 17.6, zona: "subida", giro: O, color: SALIDA, k: 0.7 },
    // Filtros y taller
    ...[24.4, 31.6].map((z) => ({ tipo: "bell" as const, x: 10, y: 7.4, z, zona: "filtros", cuelga: 0.7, color: AIRE, k: 2.4, alcance: 12 })), { tipo: "bulkhead", x: 10, y: 6.4, z: 35.96, zona: "filtros", giro: N, color: FLEXO, k: 0.7 },
    { tipo: "pendant", x: 8, y: 6.5, z: 40.2, zona: "taller", cuelga: 0.9, largo: 1.2, color: FLEXO, k: 0.95 }, { tipo: "louver", x: 12.6, y: 6.5, z: 42, zona: "taller", largo: 2.4, color: CREMA, k: 0.8 }, { tipo: "cage", x: 18.6, y: 6.5, z: 42, zona: "taller", largo: 1.2, color: CREMA, k: 0.5 },
    ...[38, 42].map((z) => ({ tipo: "cage" as const, x: 30, y: 2.9, z, zona: "desague", largo: 1.2, color: SALIDA, k: 0.6 })), { tipo: "slab", x: 29.5, y: 2.9, z: 46.2, zona: "montacargas", largo: 1.6, color: FRIA, k: 0.85 }, { tipo: "sconce", x: 17.04, y: 1.7, z: 32, zona: "escondite", giro: E, color: FLEXO, k: 0.8 },
  ],

  muebles: [
    { id: "cabina", x: 15.05, z: 44.97, y: 3.6, giro: N, zona: "taller", bateria: true },
    // Vestuario: taquillas, bancos y un carro de herramientas
    ...[22.4, 23.3, 24.2].map((x, i) => ({ id: "locker" as const, x, z: 45.6, y: 3.6, giro: N, zona: "llegada", variante: (i === 1 ? 1 : 0) as 0 | 1 })), ...[34.8, 35.7, 36.6].map((x) => ({ id: "locker" as const, x, z: 45.6, y: 3.6, giro: N, zona: "llegada" })), { id: "bancos", x: 24.4, z: 42.8, y: 3.6, giro: 0, zona: "llegada" }, { id: "bancos", x: 34.8, z: 42.8, y: 3.6, giro: 0, zona: "llegada", variante: 1 }, { id: "bin", x: 26.6, z: 45.6, y: 3.6, zona: "llegada" }, { id: "extinguisher", x: 31.8, z: 40.3, y: 3.6, giro: 0, zona: "llegada" },
    // Borde de la balsa
    { id: "cajas", x: 24, z: 37.6, y: 3.6, giro: N, zona: "balsa" }, { id: "cajas", x: 37, z: 37.4, y: 3.6, giro: 0.2, zona: "balsa", variante: 1 }, { id: "vallado", x: 18.4, z: 24.6, y: 3.6, giro: 1.4, zona: "balsa" }, { id: "cart", x: 36.4, z: 17.8, y: 3.6, giro: 0.4, zona: "balsa" }, { id: "cuadro", x: 23.6, z: 17.5, y: 3.6, giro: 0, zona: "balsa" }, { id: "armario", x: 42.58, z: 21.4, y: 3.6, giro: O, zona: "balsa", bateria: true }, { id: "armario", x: 42.58, z: 34.4, y: 3.6, giro: O, zona: "balsa", variante: 1, bateria: true }, ...[20.6, 32.4, 34.5].map((z) => ({ id: "armario" as const, x: 17.42, z, y: 3.6, giro: E, zona: "balsa", bateria: true })), { id: "extinguisher", x: 42.7, z: 24.8, y: 3.6, giro: O, zona: "balsa" }, { id: "cajas", x: 41.4, z: 32, y: 3.6, giro: O, zona: "balsa", variante: 1 },
    // Fondo de la balsa: depósitos y tuberías que nadie veía
    ...[[25.4, 23.4, 0], [34.8, 23, 0], [22.6, 31.8, E], [35.4, 32, PI]].map(([x, z, giro], i) => ({ id: "sumergido" as const, x, z, giro, zona: "balsa", variante: (i % 2) as 0 | 1, bateria: true })), ...[24, 26.1, 34, 36.1].map((x, i) => ({ id: "armario" as const, x, z: 20.4, giro: 0, zona: "balsa", variante: (i % 2) as 0 | 1, bateria: true })), ...[25.7, 34.3].map((x) => ({ id: "armario" as const, x, z: 34.6, giro: N, zona: "balsa", bateria: true })),
    // Arriba, a los lados de la climatización, dos ramales del núcleo
    ...[27.2, 32.8].map((x) => ({ id: "ramal" as const, x, z: 17.28, y: 3.6, giro: 0, zona: "balsa", bateria: true })), { id: "bomba", x: 30, z: 24.6, zona: "balsa" }, { id: "cascotes", x: 27, z: 33, zona: "balsa" },
    // Ventilación
    { id: "caldera", x: 25, z: 8, y: 3.6, giro: 0, zona: "ventilacion" }, { id: "caldera", x: 34.6, z: 8, y: 3.6, giro: N, zona: "ventilacion" }, ...[24, 27, 33, 36].map((x) => ({ id: "ventilador" as const, x, z: 5.02, y: 6.4, giro: 0, zona: "ventilacion" })), { id: "vallado", x: 27.6, z: 12, y: 3.6, giro: 0.3, zona: "ventilacion" }, { id: "cajas", x: 34, z: 13, y: 3.6, giro: 0.1, zona: "ventilacion", variante: 1 }, { id: "rack", x: 23.6, z: 14.8, y: 3.6, giro: N, zona: "ventilacion", bateria: true }, { id: "armario", x: 36.8, z: 15.5, y: 3.6, giro: N, zona: "ventilacion", bateria: true },
    // Cuadros
    { id: "cuadro", x: 47, z: 20.6, y: 3.6, giro: 0, zona: "cuadros" }, { id: "cuadro", x: 51, z: 33.4, y: 3.6, giro: N, zona: "cuadros" }, { id: "cuadro", x: 47, z: 33.4, y: 3.6, giro: N, zona: "cuadros" }, { id: "mesaMando", x: 45.4, z: 31, y: 3.6, giro: O, zona: "cuadros" }, { id: "armario", x: 54.6, z: 25.4, y: 3.6, giro: O, zona: "cuadros", bateria: true }, { id: "rack", x: 50.4, z: 26.4, y: 3.6, giro: E, zona: "cuadros", bateria: true },
    // Bombas: una fila que cruza la sala
    { id: "bomba", x: 48.6, z: 13, giro: 0, zona: "bombas" }, { id: "bomba", x: 48.4, z: 19, giro: 0, zona: "bombas" }, { id: "bomba", x: 48.4, z: 24.4, giro: 0, zona: "bombas" }, { id: "cajas", x: 53, z: 17, giro: O, zona: "bombas" }, { id: "cajas", x: 45, z: 22, giro: E, zona: "bombas", variante: 1 }, { id: "cuadro", x: 46, z: 30.4, giro: N, zona: "bombas" }, { id: "maleta", x: 51.2, z: 14.6, giro: 0.8, zona: "bombas" }, ...[21.6, 23.7, 25.8].map((z, i) => ({ id: "armario" as const, x: 54.6, z, giro: O, zona: "bombas", variante: (i % 2) as 0 | 1, bateria: true })),
    // Galería
    { id: "cajas", x: 36, z: 14.4, giro: N, zona: "tuberias", variante: 1 }, { id: "tanque", x: 26.4, z: 14, zona: "tuberias", variante: 1 }, { id: "cajas", x: 19, z: 11.6, giro: 0, zona: "tuberias" }, { id: "vallado", x: 13, z: 13.6, giro: 0.5, zona: "tuberias" },
    // Filtros: dos filas de depósitos
    ...[23.4, 26, 31.4, 34].map((z, i) => ({ id: (i % 2 ? "sumergido" : "tanque") as "tanque", x: 7, z, y: 3.6, giro: 0, zona: "filtros", bateria: true })), ...[23.4, 31.6, 34].map((z, i) => ({ id: (i === 1 ? "sumergido" : "tanque") as "tanque", x: 13, z, y: 3.6, giro: PI, zona: "filtros", variante: 1 as const, bateria: true })), { id: "cart", x: 12.6, z: 26.4, y: 3.6, giro: 1.2, zona: "filtros" },
    // Taller (sala de calma)
    { id: "desk", x: 8, z: 38, y: 3.6, giro: 0, zona: "taller" }, { id: "shelf", x: 5.6, z: 41, y: 3.6, giro: E, zona: "taller" }, { id: "shelf", x: 12.8, z: 37.6, y: 3.6, giro: 0, zona: "taller" }, { id: "sofa", x: 7.4, z: 44.3, y: 3.6, giro: N, zona: "taller" }, { id: "vending", x: 13.4, z: 44.4, y: 3.6, giro: N, zona: "taller" }, { id: "mesaComer", x: 9.6, z: 42, y: 3.6, zona: "taller" }, { id: "archivador", x: 15.5, z: 38, y: 3.6, giro: O, zona: "taller" }, { id: "cajas", x: 17.6, z: 41.5, y: 3.6, giro: 0, zona: "taller", variante: 1, blando: true },
    { id: "cajas", x: 30.9, z: 39, giro: O, zona: "desague", variante: 1 },
  ],
  tramos: [
    // Al fondo de la balsa, el circuito que une los armarios; y fibra por donde pasan los datos
    { id: "tubos", x0: 22, z0: 20.94, x1: 38, z1: 20.94, y: 2.75, zona: "balsa", r: 0.1, n: 2 }, { id: "tubos", x0: 21.4, z0: 33.95, x1: 28.6, z1: 33.95, y: 2.75, zona: "balsa", r: 0.1, n: 2 }, { id: "tubos", x0: 31.6, z0: 33.95, x1: 37, z1: 33.95, y: 2.75, zona: "balsa", r: 0.1, n: 2 },
    { id: "fibra", x0: 17.3, z0: 17.4, x1: 17.3, z1: 39.4, y: 7.6, zona: "balsa", n: 4 }, { id: "fibra", x0: 42.7, z0: 17.4, x1: 42.7, z1: 39.4, y: 7.6, zona: "balsa", n: 4 }, { id: "fibra", x0: 9.4, z0: 11.3, x1: 42.6, z1: 11.3, y: 2.95, zona: "tuberias" }, { id: "fibra", x0: 45, z0: 34.6, x1: 54.6, z1: 34.6, y: 6.3, zona: "cuadros" }, { id: "fibra", x0: 22.4, z0: 45.7, x1: 38, z1: 45.7, y: 6.5, zona: "llegada" },
    // Tuberías gordas: de las bombas a la galería, por el techo, hasta los filtros
    { id: "tubos", x0: 9, z0: 11.5, x1: 43, z1: 11.5, y: 2.5, zona: "tuberias", r: 0.2, n: 2 }, { id: "tubos", x0: 32, z0: 14.6, x1: 43, z1: 14.6, y: 2.4, zona: "tuberias", r: 0.13, n: 2 }, { id: "tubos", x0: 9, z0: 14.6, x1: 28, z1: 14.6, y: 2.4, zona: "tuberias", r: 0.13, n: 2 }, { id: "tubos", x0: 44.4, z0: 11, x1: 44.4, z1: 31, y: 2.6, zona: "bombas", r: 0.2, n: 2 }, { id: "bandeja", x0: 53.8, z0: 11, x1: 53.8, z1: 31, y: 2.7, zona: "bombas", n: 5 },
    { id: "conducto", x0: 17, z0: 20.6, x1: 43, z1: 20.6, y: 9.6, zona: "balsa", r: 0.5 }, { id: "tubos", x0: 42.5, z0: 17, x1: 42.5, z1: 39, y: 8.4, zona: "balsa", r: 0.2, n: 2 }, { id: "tubos", x0: 17.4, z0: 17, x1: 17.4, z1: 39, y: 8.4, zona: "balsa", r: 0.2, n: 2 },
    { id: "conducto", x0: 22, z0: 11, x1: 38, z1: 11, y: 7.4, zona: "ventilacion", r: 0.45 }, { id: "tubos", x0: 5.5, z0: 21, x1: 5.5, z1: 36, y: 6.8, zona: "filtros", r: 0.16, n: 3 }, { id: "bandeja", x0: 53.8, z0: 20, x1: 53.8, z1: 34, y: 6.3, zona: "cuadros", n: 6 }, { id: "tubos", x0: 28.3, z0: 36, x1: 28.3, z1: 44, y: 2.4, zona: "desague", r: 0.14, n: 2 },
  ],
  letreros: [
    { texto: { es: "PLANTA −3", en: "LEVEL −3" }, x: 26.6, y: 5.9, z: 46, mira: "n", ancho: 2.4, alto: 0.5, zona: "llegada", estilo: "letras", color: "#bfe6f0" },
    { texto: { es: "REFRIGERACIÓN", en: "COOLING" }, x: 30, y: 6.5, z: 40, mira: "s", ancho: 2, alto: 0.3, zona: "llegada", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "CLIMATIZACIÓN", en: "AIR HANDLING" }, sub: { es: "Corriente de la bomba", en: "Pump power" }, x: 30, y: 6.66, z: 17, mira: "s", ancho: 2.2, alto: 0.38, zona: "balsa", estilo: "placa", color: "#2c4a86" }, { texto: { es: "BOMBAS  ↓", en: "PUMPS  ↓" }, x: 43, y: 6.66, z: 27, mira: "o", ancho: 1.8, alto: 0.34, zona: "balsa", estilo: "placa", color: "#1f6a74" }, { texto: { es: "FILTROS · TALLER", en: "FILTERS · WORKSHOP" }, x: 17, y: 6.66, z: 28, mira: "e", ancho: 2.2, alto: 0.34, zona: "balsa", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "SALIDA", en: "EXIT" }, x: 30, y: 3.1, z: 35, mira: "n", ancho: 1.8, alto: 0.44, zona: "balsa", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "3 m", en: "3 m" }, x: 40, y: 2.95, z: 24, mira: "o", ancho: 0.7, alto: 0.34, zona: "balsa", estilo: "letras", color: "#d6e6ee", fuerte: true }, { texto: { es: "2 m", en: "2 m" }, x: 40, y: 1.95, z: 24, mira: "o", ancho: 0.7, alto: 0.34, zona: "balsa", estilo: "letras", color: "#d6e6ee", fuerte: true }, { texto: { es: "1 m", en: "1 m" }, x: 40, y: 0.95, z: 24, mira: "o", ancho: 0.7, alto: 0.34, zona: "balsa", estilo: "letras", color: "#d6e6ee", fuerte: true },
    { texto: { es: "BOMBAS  ↓", en: "PUMPS  ↓" }, x: 55, y: 6.5, z: 21, mira: "o", ancho: 1.6, alto: 0.3, zona: "cuadros", estilo: "placa", color: "#1f6a74" }, { texto: { es: "SALIDA  ←", en: "EXIT  ←" }, x: 34, y: 2.1, z: 11, mira: "s", ancho: 1.5, alto: 0.34, zona: "tuberias", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "SALIDA  ←", en: "EXIT  ←" }, x: 16, y: 2.1, z: 11, mira: "s", ancho: 1.5, alto: 0.34, zona: "tuberias", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 44, y: 2.86, z: 13, mira: "e", ancho: 1.2, alto: 0.28, zona: "bombas", estilo: "placa", color: "#1c6b4a" },
    { texto: { es: "RIESGO DE INUNDACIÓN", en: "FLOOD RISK" }, x: 53, y: 1.8, z: 31, mira: "n", ancho: 1.8, alto: 0.4, zona: "bombas", estilo: "aviso" }, { texto: { es: "TALLER", en: "WORKSHOP" }, x: 10, y: 6.5, z: 36, mira: "n", ancho: 1.4, alto: 0.3, zona: "filtros", estilo: "placa", color: "#3c5a68" }, { texto: { es: "VÁLVULA DE FONDO", en: "BOTTOM VALVE" }, x: 30, y: 3.62, z: 30.6, mira: "s", ancho: 1.8, alto: 0.4, zona: "balsa", estilo: "suelo", color: "#bfe6f0" },
  ],
  rayas: [
    { puntos: [[29.5, 45.8], [29.5, 41.5], [30, 40.2]], y: 3.6, color: RAYA, zona: "llegada" }, { puntos: [[30, 38.8], [30, 37], [41, 37], [41, 27], [42.9, 27]], y: 3.6, color: RAYAC, zona: "balsa" }, { puntos: [[41, 27], [41, 18.4], [30, 18.4], [30, 17.1]], y: 3.6, color: 0x9fb6bd, zona: "balsa" },
    { puntos: [[44.1, 27], [45.6, 27], [45.6, 23], [53, 23], [53, 21], [54.9, 21]], y: 3.6, color: RAYAC, zona: "cuadros" }, { puntos: [[54.9, 29], [51.6, 29], [51.6, 16], [49.6, 16]], color: RAYAC, zona: "bombas" }, { puntos: [[43, 12.9], [9.4, 12.9]], color: 0x3fa06a, zona: "tuberias" },
  ],
  manchas: [
    { tipo: "puddle", x: 33, z: 36.8, y: 3.6, w: 3.4, d: 1.8, giro: 0.1, zona: "balsa" }, { tipo: "stain", x: 26, z: 18.4, y: 3.6, w: 2.4, d: 1.4, zona: "balsa" }, { tipo: "puddle", x: 30, z: 28.4, w: 5, d: 3.4, giro: 0.2, zona: "balsa" }, { tipo: "stain", x: 26, z: 27, w: 4, d: 2.6, giro: 0.7, zona: "balsa" }, { tipo: "stain", x: 34, z: 28, w: 3, d: 3, zona: "balsa" }, { tipo: "puddle", x: 52, z: 20, w: 3.4, d: 3, zona: "bombas" }, { tipo: "puddle", x: 22, z: 13, w: 4, d: 2, zona: "tuberias" }, { tipo: "stain", x: 34, z: 12.6, w: 3, d: 2, zona: "tuberias" }, { tipo: "puddle", x: 10, z: 28.6, y: 3.6, w: 3.4, d: 2.2, zona: "filtros" }, { tipo: "stain", x: 30, z: 10, y: 3.6, w: 2.6, d: 2, zona: "ventilacion" }, { tipo: "stain", x: 27, z: 43.6, y: 3.6, w: 2, d: 1.4, zona: "llegada" }, { tipo: "crack", x: 49.6, z: 29, y: 3.6, w: 2.4, d: 1.6, zona: "cuadros" },
  ],
  cofres: [{ id: "hueco", x: 18, z: 32.4, giro: E, zona: "escondite" }, { id: "taller", x: 14.6, z: 40, y: 3.6, giro: O, zona: "taller" }],

  pasos: [
    { id: "llegar", texto: { es: "Entra en la sala de la balsa", en: "Enter the basin hall" }, en: [30, 5.2, 37] },
    { id: "corriente", texto: { es: "Da corriente a la bomba", en: "Power the pump" }, en: [30, 5, 6] },
    { id: "bomba", texto: { es: "Baja a arrancar la bomba", en: "Go down and start the pump" }, en: [49, 1.4, 15] },
    { id: "huye", texto: { es: "Sube: el agua no para", en: "Climb: the water keeps rising" }, en: [7, 5, 18.6] },
    { id: "volante", texto: { es: "Busca un volante para la válvula", en: "Find a handwheel for the valve" }, en: [9.9, 5.3, 43.9] },
    { id: "valvula", texto: { es: "Abre la válvula del puente", en: "Open the valve on the bridge" }, en: [30, 4.8, 28.5] },
    { id: "aguanta", texto: { es: "Aguanta en el puente mientras se vacía", en: "Hold the bridge while it drains" }, en: [30, 4.8, 28.5] },
    { id: "salir", texto: { es: "Sal por el fondo de la balsa", en: "Leave through the basin floor" }, en: [29.5, 1.5, 46.4], salida: true },
  ],

  aparatos: [
    { id: "interruptor", x: 30, y: 5, z: 5.02, mira: "s", zona: "ventilacion", usar: { es: "Dar corriente a la bomba", en: "Power the pump" }, al: [{ hacer: "marca", id: "con-corriente" }, { hacer: "sonido", id: "golpe" }, { hacer: "abrir", puerta: "bombas" }, { hacer: "paso", id: "bomba" }], forma: "palanca", radio: 1.9 },
    { id: "bomba", x: 49.6, y: 1.5, z: 14.05, mira: "s", zona: "bombas", usar: { es: "Arrancar la bomba", en: "Start the pump" }, falta: { es: "La bomba no tiene corriente", en: "The pump has no power" }, necesita: ["con-corriente"], al: [{ hacer: "marca", id: "bomba" }, { hacer: "sonido", id: "chapa" }, { hacer: "cerrar", puerta: "bombas" }, { hacer: "agua", id: "bombas", fases: [[0.35, 6], [0.35, 8], [0.85, 9], [0.85, 10], [1.6, 14], [2.75, 22]] }, { hacer: "agua", id: "galeria", fases: [[0.35, 7], [0.35, 7], [0.85, 9], [0.85, 10], [1.6, 14], [2.75, 22]] }, { hacer: "encuentro", id: "huida" }, { hacer: "paso", id: "huye" }], forma: "pared", radio: 1.8 },
    { id: "volante", x: 9.9, y: 5.3, z: 44.98, mira: "n", zona: "taller", usar: { es: "Coger el volante", en: "Take the handwheel" }, al: [{ hacer: "llave", id: "volante" }, { hacer: "paso", id: "valvula" }], forma: "volante", radio: 1.7 },
    { id: "valvula", x: 30, y: 3.6, z: 28.5, mira: "s", zona: "balsa", usar: { es: "Montar el volante y abrir", en: "Fit the handwheel and open" }, falta: { es: "Le falta el volante", en: "The handwheel is missing" }, necesita: ["volante", "bomba"], al: [{ hacer: "marca", id: "copia" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "aguanta" }], forma: "valvula", radio: 1.7 },
    { id: "cabina", x: 15.05, y: 5.1, z: 45, mira: "n", zona: "taller", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin2", x: 55, y: 5.1, z: 28, mira: "o", zona: "cuadros", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  mantener: { x: 30, y: 3.6, z: 28.5, radio: 10.5, dura: 40, olas: [[1.5, "ola-norte"], [13, "ola-este"], [25, "ola-oeste"]], vacia: ["balsa", 0], al: [{ hacer: "abrir", puerta: "desague" }, { hacer: "cumple", tipo: "survive" }, { hacer: "paso", id: "salir" }] },

  encuentros: [
    { id: "borde", zona: "balsa", puesto: true, tropa: [{ tipo: "cyberpistol", x: 24, z: 28.5, y: 3.6, mira: "o", ronda: [36, 28.5] }, { tipo: "cyberpistol", x: 34, z: 18.4, y: 3.6, mira: "o", ronda: [26.6, 18.4] }] },
    { id: "ventilacion", zona: "ventilacion", puesto: true, tropa: [{ tipo: "cybershotgun", x: 30.4, z: 8.6, y: 3.6, mira: "n" }, { tipo: "hound", x: 23, z: 11.4, y: 3.6, mira: "e" }, { tipo: "hound", x: 36.4, z: 11, y: 3.6, mira: "o" }] },
    { id: "cuadros", zona: "cuadros", puesto: true, tropa: [{ tipo: "cybershock", x: 48, z: 23, y: 3.6, mira: "n" }, { tipo: "cyberrifle", x: 52.8, z: 30, y: 3.6, mira: "o" }] },
    { id: "bombas", zona: "bombas", puesto: true, tropa: [{ tipo: "spider", x: 51.6, z: 21, mira: "s" }, { tipo: "cyberblade", x: 45.8, z: 17, mira: "n" }, { tipo: "spider", x: 53, z: 14, mira: "o" }] },
    // Por la galería, mientras sube: cierran el paso, no persiguen
    { id: "huida", zona: "tuberias", tropa: [{ tipo: "spider", x: 33, z: 13.4, tras: 2 }, { tipo: "cyberblade", x: 21.4, z: 13.2, tras: 3 }, { tipo: "spider", x: 11, z: 13, tras: 6 }] },
    { id: "filtros", zona: "filtros", puesto: true, tropa: [{ tipo: "cyberblade", x: 10, z: 32, y: 3.6, mira: "s" }, { tipo: "cybershotgun", x: 10, z: 27, y: 3.6, mira: "e" }] },
    { id: "ola-norte", zona: "ventilacion", tropa: [{ tipo: "cyberrifle", x: 29.4, z: 13.4, y: 3.6 }, { tipo: "cyberpistol", x: 30.6, z: 12.4, y: 3.6, tras: 1 }, { tipo: "hound", x: 31.6, z: 13.6, y: 3.6, tras: 3 }] },
    { id: "ola-este", zona: "cuadros", tropa: [{ tipo: "cybershotgun", x: 46, z: 27, y: 3.6 }, { tipo: "drone", x: 47, z: 25, y: 3.6, tras: 3 }] },
    { id: "ola-oeste", zona: "filtros", tropa: [{ tipo: "cybershock", x: 13.6, z: 28, y: 3.6 }, { tipo: "hound", x: 11, z: 28.6, y: 3.6, tras: 1 }, { tipo: "hound", x: 10, z: 27.4, y: 3.6, tras: 2.5 }] },
    { id: "fondo", zona: "desague", tropa: [{ tipo: "cybershotgun", x: 30, z: 41, tras: 0.2 }, { tipo: "spider", x: 29, z: 42.6, tras: 0.6 }] },
  ],
  disparadores: [
    { id: "inicio", x0: 28, z0: 47, x1: 31, z1: 50, al: [{ hacer: "paso", id: "llegar" }] },
    { id: "borde", x0: 17, z0: 35, x1: 43, z1: 39, y0: 3, al: [{ hacer: "paso", id: "corriente" }] },
    { id: "arriba", x0: 5, z0: 18, x1: 9, z1: 20, y0: 3, necesita: ["bomba"], al: [{ hacer: "paso", id: "volante" }] },
    { id: "fondo", x0: 20, z0: 20, x1: 40, z1: 35, y1: 1.2, necesita: ["copiado"], al: [{ hacer: "encuentro", id: "fondo" }] },
    { id: "salida", x0: 28, z0: 45, x1: 31, z1: 48, y1: 2, necesita: ["copiado"], al: [{ hacer: "ganar" }] },
  ],
};
