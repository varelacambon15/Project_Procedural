// Etapa 1 · Nivel 5. La cintoteca: una nave de doce metros con las copias en cartucho, unidades de disco y brazos robot que las cambian
// de sitio, con dos plantas de salas técnicas a los lados y un montacargas en medio. Se entra por arriba y la salida está justo enfrente,
// a la misma altura, con el vacío entre las dos. Tres cuadros en orden: el primero pone en marcha las cintas, y las cintas son la única
// manera de entrar en la jaula (hay que montarse); el segundo enciende la nave; el tercero da corriente al montacargas, que baja con
// gente dentro. Al subir se para a media altura.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const;
const BLANCA = 0xe6f0f4, NOCHE = 0xb4cde2, PAPEL = 0xf4f3ee, FLEXO = 0xffdcb0, CIAN = 0x6fd4ee, VERDE = 0x7fe0a0, ROJA = 0xff5238;
const RAYAC = 0x2f8f9c, RAYAV = 0x3fa06a, RAYAR = 0xb8402c;

export const E1N5: Nivel = {
  id: "e1-l5", ancho: 58, fondo: 45,
  // Abajo: a nave · c clasificación · v jaula de las cintas · d muelle. Arriba (3,6): o oficina · k lectura · R jaula roja.
  // En lo alto (7,2): S galería de entrada, i ascensor · N galería de salida, n ascensor.
  plantas: [
    [
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "...vvvvvvvvvvvv...........................................",
      "...vvvvvvvvvvvv...........................................",
      "...vvvvvvvvvvvv...........................................",
      "...vvvvvvvvvvvv.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvvDaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvvDaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvv.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvvwaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvvwaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvvwaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvv.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...vvvvvvvvvvvv.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      ".....hh.........aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...ccccccccccccAaaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...ccccccccccccAaaaaaaaaaaaaaaaaaaaaaaaaaaEdddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaaEdddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa.dddddddddddd...",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa................",
      "...cccccccccccc.aaaaaaaaaaaaaaaaaaaaaaaaaa................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
    ],
    [
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "..........................................................",
      "............................nnn...........................",
      "............................nnn...........................",
      "............................nnn...........................",
      "............................XXX...........................",
      "................NNNNNNNNNNNNNNNNNNNNNNNNNN................",
      "...kkkkkkkkkkkk.NNNNNNNNNNNNNNNNNNNNNNNNNN................",
      "...kkkkkkkkkkkk.NNNNNNNNNNNNNNNNNNNNNNNNNN................",
      "...kkkkkkkkkkkk.NNNNNNNNNNNNNNNNNNNNNNNNNN................",
      "...kkkkkkkkkkkk...........................................",
      "...kkkkkkkkkkkk...........................................",
      "...kkkkkkkkkkkk............................RRRRRRRRRRRR...",
      "...kkkkkkkkkkkk............................RRRRRRRRRRRR...",
      "...kkkkkkkkkkkk...........................qRRRRRRRRRRRR...",
      "...kkkkkkkkkkkk...........................qRRRRRRRRRRRR...",
      "...kkkkkkkkkkkk...........................qRRRRRRRRRRRR...",
      "...kkkkkkkkkkkk...........................qRRRRRRRRRRRR...",
      "...kkkkkkkkkkkk............................RRRRRRRRRRRR...",
      "........KK.................................RRRRRRRRRRRR...",
      "...oooooooooooo...........................QRRRRRRRRRRRR...",
      "...oooooooooooo...........................QRRRRRRRRRRRR...",
      "...ooooooooooooW...........................RRRRRRRRRRRR...",
      "...ooooooooooooW...........................RRRRRRRRRRRR...",
      "...ooooooooooooW...........................RRRRRRRRRRRR...",
      "...ooooooooooooW...........................RRRRRRRRRRRR...",
      "...oooooooooooo............................RRRRRRRRRRRR...",
      "...oooooooooooo...........................................",
      "...ooooooooooooG..........................................",
      "...ooooooooooooG..........................................",
      "...oooooooooooo...........................................",
      "...oooooooooooo...........................................",
      "...oooooooooooo...........................................",
      "...oooooooooooo...........................................",
      "................SSSSSSSSSSSSSSSSSSSSSSSSSS................",
      "................SSSSSSSSSSSSSSSSSSSSSSSSSS................",
      "................SSSSSSSSSSSSSSSSSSSSSSSSSS................",
      "................SSSSSSSSSSSSSSSSSSSSSSSSSS................",
      "............................III...........................",
      "............................iii...........................",
      "............................iii...........................",
      "............................iii...........................",
      "..........................................................",
    ],
  ],
  leyenda: {
    a: { zona: "nave", suelo: 0, techo: 12 }, S: { zona: "nave", suelo: 7.2, techo: 12 }, N: { zona: "nave", suelo: 7.2, techo: 12 },
    A: { zona: "clasificacion", suelo: 0, techo: 2.6 }, c: { zona: "clasificacion", suelo: 0, techo: 3.1 }, h: { zona: "clasificacion", suelo: 0, techo: 2.6 },
    v: { zona: "jaula", suelo: 0, techo: 3.1 }, D: { zona: "jaula", suelo: 0, techo: 2.6 }, w: { zona: "jaula", suelo: 0.8, techo: 2.6 },
    d: { zona: "muelle", suelo: 0, techo: 3.1 }, E: { zona: "muelle", suelo: 0, techo: 2.6 },
    o: { zona: "oficina", suelo: 3.6, techo: 6.8 }, G: { zona: "oficina", suelo: 3.6, techo: 6.2 }, W: { zona: "oficina", suelo: 4.4, techo: 6.4 }, K: { zona: "lectura", suelo: 3.6, techo: 6.2 }, k: { zona: "lectura", suelo: 3.6, techo: 6.6 },
    R: { zona: "deposito", suelo: 3.6, techo: 6.8 }, Q: { zona: "deposito", suelo: 3.6, techo: 6.2 }, q: { zona: "deposito", suelo: 4.4, techo: 6.4 },
    I: { zona: "ascensor", suelo: 7.2, techo: 9.8 }, i: { zona: "ascensor", suelo: 7.2, techo: 10 }, X: { zona: "salida", suelo: 7.2, techo: 9.8 }, n: { zona: "salida", suelo: 7.2, techo: 10 },
  },
  zonas: {
    nave: { nombre: { es: "Cintoteca", en: "Tape library" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x73818a, 0x808d95], piso: 0x85929b, cielo: 0x49545b }, ambiente: [[0.168, 0.218, 0.269], [0.302, 0.37, 0.426]], pilar: 5 },
    clasificacion: { nombre: { es: "Clasificación", en: "Sorting" }, muro: "panel", piso: "tecnico", cielo: "losa", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7f8b93 }, ambiente: [[0.224, 0.271, 0.304], [0.224, 0.271, 0.304]] },
    jaula: { nombre: { es: "Jaula", en: "Cage" }, muro: "hormigon", piso: "tecnico", cielo: "losa", tintes: { muro: [0x6b7a80, 0x7d8b90], piso: 0x76838a }, ambiente: [[0.198, 0.257, 0.264], [0.198, 0.257, 0.264]], pilar: 4 },
    muelle: { nombre: { es: "Muelle", en: "Loading bay" }, muro: "chapa", piso: "tecnico", cielo: "losa", tintes: { muro: [0x7f8f9a, 0x8a9aa5], piso: 0x7c8991 }, ambiente: [[0.211, 0.257, 0.29], [0.211, 0.257, 0.29]], pilar: 5 },
    oficina: { nombre: { es: "Control de cintas", en: "Tape control" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x93a1a8], piso: 0x7f8b92, cielo: 0x98a2a6 }, ambiente: [[0.198, 0.238, 0.264], [0.264, 0.31, 0.337]] },
    lectura: { nombre: { es: "Sala de lectura", en: "Reading room" }, muro: "panel", piso: "moqueta", cielo: "placas", tintes: { muro: [0x3f4e5a, 0x8b9aa4], piso: 0x66788c, cielo: 0x98a2a6 }, ambiente: [[0.224, 0.264, 0.297], [0.224, 0.264, 0.297]] },
    deposito: { nombre: { es: "Depósito", en: "Secure store" }, muro: "chapa", piso: "tecnico", cielo: "losa", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x76828a }, ambiente: [[0.218, 0.238, 0.264], [0.218, 0.238, 0.264]] },
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.22, 0.22, 0.2], [0.22, 0.22, 0.2]] }, salida: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.22, 0.24, 0.21], [0.22, 0.24, 0.21]] },
  },
  inicio: { x: 29.5, y: 7.2, z: 42.6, mira: "n" }, niebla: { color: 0x0d1418, cerca: 22, lejos: 95 }, foco: [6, 28], contrarreloj: 440,
  llaves: { verde: { es: "tarjeta verde", en: "green keycard" }, roja: { es: "tarjeta roja", en: "red keycard" } },

  escaleras: [{ x: 39, z: 30.6, y0: 3.6, y1: 7.2, ancho: 1.6, sube: "s", zona: "nave" }, { x: 38.9, z: 14, y0: 0, y1: 3.6, ancho: 1.6, sube: "s", zona: "nave" }, { x: 19, z: 33.4, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "nave" }],
  pasarelas: [
    { x0: 40, x1: 42, z0: 12, z1: 30.6, y: 3.6, zona: "nave", patas: true }, { x0: 38, x1: 40, z0: 28.4, z1: 30.6, y: 3.6, zona: "nave", patas: true }, { x0: 38, x1: 40, z0: 19.4, z1: 21.4, y: 3.6, zona: "nave" },
    { x0: 16, x1: 18, z0: 12, z1: 35, y: 3.6, zona: "nave", patas: true }, { x0: 18, x1: 20, z0: 26, z1: 28, y: 3.6, zona: "nave" }, { x0: 23.4, x1: 27, z0: 12.1, z1: 15.9, y: 5, zona: "nave", baranda: "os" },
  ],
  barandas: [
    { x0: 16, z0: 36, x1: 38.15, z1: 36, y: 7.2, zona: "nave" }, { x0: 39.85, z0: 36, x1: 42, z1: 36, y: 7.2, zona: "nave" }, { x0: 16, z0: 12, x1: 27, z1: 12, y: 7.2, zona: "nave" }, { x0: 31, z0: 12, x1: 42, z1: 12, y: 7.2, zona: "nave" },
    { x0: 40, z0: 12, x1: 40, z1: 19.4, y: 3.6, zona: "nave" }, { x0: 40, z0: 21.4, x1: 40, z1: 28.4, y: 3.6, zona: "nave" }, { x0: 38, z0: 28.4, x1: 40, z1: 28.4, y: 3.6, zona: "nave" }, { x0: 38, z0: 28.4, x1: 38, z1: 30.6, y: 3.6, zona: "nave" }, { x0: 38, z0: 21.4, x1: 40, z1: 21.4, y: 3.6, zona: "nave" }, { x0: 38, z0: 19.4, x1: 38, z1: 21.4, y: 3.6, zona: "nave" }, { x0: 40, z0: 30.6, x1: 42, z1: 30.6, y: 3.6, zona: "nave" },
    { x0: 18, z0: 12, x1: 18, z1: 26, y: 3.6, zona: "nave" }, { x0: 18, z0: 28, x1: 18, z1: 35, y: 3.6, zona: "nave" }, { x0: 18, z0: 26, x1: 20, z1: 26, y: 3.6, zona: "nave" }, { x0: 20, z0: 26, x1: 20, z1: 28, y: 3.6, zona: "nave" },
  ],
  ventanas: [
    { eje: "x", en: 15.5, a: 16, b: 19, y0: 0.8, y1: 2.6, zona: "jaula", malla: true }, { eje: "x", en: 42.5, a: 16, b: 20, y0: 4.4, y1: 6.4, zona: "deposito", malla: true }, { eje: "x", en: 15.5, a: 24, b: 28, y0: 4.4, y1: 6.4, zona: "oficina" },
  ],
  cintas: [
    { id: "nave", zona: "nave", x0: 16, x1: 42, z0: 24.2, z1: 25.8, y: 0.4, hacia: "o", v: 1.5, con: "cintas", bultos: true }, { id: "muelle", zona: "muelle", x0: 43, x1: 52, z0: 24.2, z1: 25.8, y: 0.4, hacia: "o", v: 1.5, con: "cintas", bultos: true }, { id: "llega", zona: "clasificacion", x0: 11, x1: 15, z0: 24.2, z1: 25.8, y: 0.4, hacia: "o", v: 1.5, con: "cintas", bultos: true },
    { id: "clasifica", zona: "clasificacion", x0: 5.2, x1: 6.8, z0: 21.5, z1: 33, y: 0.4, hacia: "n", v: 1.7, con: "cintas" }, { id: "jaula", zona: "jaula", x0: 5.2, x1: 6.8, z0: 12, z1: 21.5, y: 0.4, hacia: "n", v: 1.7, con: "cintas" },
  ],
  plataformas: [{ id: "monta", zona: "nave", x0: 27, x1: 31, z0: 12, z1: 16, y: 7.2, suelo: 0.12, paradas: [5, 7.2], baranda: "e", carga: [{ id: "pale", x: 27.72, z: 15.3, zona: "nave" }, { id: "pale", x: 30.2, z: 15.3, zona: "nave", variante: 1 }, { id: "pale", x: 30.2, z: 12.75, zona: "nave", variante: 1 }], auto: [{ con: "subiendo", a: 5 }, { con: "copiado", a: 7.2 }] }],

  puertas: [
    { id: "ascensor", x: 29.5, z: 40.5, y: 7.2, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" }, { id: "salida", x: 29.5, z: 7.5, y: 7.2, ancho: 3, alto: 2.6, eje: "x", zona: "salida", tipo: "ascensor" },
    { id: "muelle", x: 42.5, z: 31, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "muelle" }, { id: "clasificacion", x: 15.5, z: 30, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "clasificacion" },
    { id: "trampilla", x: 6, z: 21.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "clasificacion", cierre: "guion" }, { id: "jaula", x: 15.5, z: 14, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "jaula", cierre: "otroLado", desde: "o" },
    { id: "oficina", x: 15.5, z: 31, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "oficina", cierre: "llave", llave: "verde" }, { id: "lectura", x: 9, z: 21.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "lectura" },
    { id: "deposito", x: 42.5, z: 23, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "deposito", cierre: "llave", llave: "roja" },
  ],

  lamparas: [
    { tipo: "slab", x: 29.5, y: 10, z: 42.4, zona: "ascensor", largo: 1.6, color: BLANCA, k: 0.7, de: S }, { tipo: "slab", x: 29.5, y: 10, z: 5.4, zona: "salida", largo: 1.6, color: VERDE, k: 0.8, de: S },
    // Nave sin corriente: poca luz fría de arriba y unas cuantas de trabajo; la salida, encendida enfrente
    ...[[22, 30], [36, 19]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 9.4, z, zona: "nave", color: NOCHE, k: 5, oculta: true, alcance: 20, de: EM })), { tipo: "bulkhead", x: 29.5, y: 10.15, z: 8.04, zona: "nave", giro: 0, color: VERDE, k: 2.4, de: S, alcance: 11 }, { tipo: "bulkhead", x: 29.5, y: 10.15, z: 39.96, zona: "nave", giro: N, color: BLANCA, k: 0.7, de: S },
    { tipo: "bulkhead", x: 41.96, y: 2.95, z: 31, zona: "nave", giro: O, color: CIAN, k: 1.1, de: S }, { tipo: "bulkhead", x: 16.04, y: 2.95, z: 30, zona: "nave", giro: E, color: CIAN, k: 0.8, de: S }, { tipo: "bulkhead", x: 41.96, y: 6.55, z: 23, zona: "nave", giro: O, color: ROJA, k: 0.8, de: S }, { tipo: "bulkhead", x: 16.04, y: 6.55, z: 31, zona: "nave", giro: E, color: VERDE, k: 1.1, de: S },
    { tipo: "sconce", x: 23.44, y: 6.2, z: 14, zona: "nave", giro: E, color: FLEXO, k: 0.9, de: S }, { tipo: "cage", x: 29, y: 12, z: 20.4, zona: "nave", largo: 1.4, cuelga: 6.4, color: PAPEL, k: 1.6, de: S, alcance: 9 },
    // Focos blancos de trabajo donde se pelea (que se recorten contra el azul) y alguno cálido, pequeño
    ...[[29, 27.6, 5.2], [20.4, 21, 3.4], [37.6, 23.4, 3.4], [30, 33.4, 4.6]].map(([x, z, y]) => ({ tipo: "cage" as const, x, y: 12, z, zona: "nave", largo: 1.4, cuelga: 12 - y, color: PAPEL, k: 1.5, de: S, alcance: 8 })), { tipo: "sconce", x: 41.96, y: 5.6, z: 28, zona: "nave", giro: O, color: FLEXO, k: 0.7, de: S }, { tipo: "sconce", x: 16.04, y: 5.6, z: 20, zona: "nave", giro: E, color: FLEXO, k: 0.7, de: S },
    // Con corriente: seis campanas grandes
    ...[21, 29, 37].flatMap((x) => [18.4, 30].map((z) => ({ tipo: "bell" as const, x, y: 12, z, zona: "nave", cuelga: 2.6, color: BLANCA, k: 8, alcance: 24 }))), ...[21, 37].map((x) => ({ tipo: "tubes" as const, x, y: 12, z: 37.6, zona: "nave", cuelga: 1.6, largo: 2.4, color: BLANCA, k: 1.6 })), ...[21, 37].map((x) => ({ tipo: "tubes" as const, x, y: 12, z: 10, zona: "nave", cuelga: 1.6, largo: 2.4, color: BLANCA, k: 1.6 })),
    // Muelle, clasificación y jaula
    ...[[47, 16], [47, 22], [51.4, 29]].map(([x, z]) => ({ tipo: "cage" as const, x, y: 3.1, z, zona: "muelle", largo: 1.4, color: PAPEL, k: 1.6, de: S })), { tipo: "bulkhead", x: 54.96, y: 2.6, z: 20, zona: "muelle", giro: O, color: CIAN, k: 0.9, de: S },
    { tipo: "tubes", x: 10.4, y: 3.1, z: 24, zona: "clasificacion", largo: 2.4, color: BLANCA, k: 1.35, de: S }, { tipo: "tubes", x: 10.4, y: 3.1, z: 32, zona: "clasificacion", largo: 2.4, color: BLANCA, k: 1.35, de: S, estado: "flick" }, { tipo: "bulkhead", x: 6, y: 2.95, z: 22.04, zona: "clasificacion", giro: 0, color: VERDE, k: 1, de: S },
    ...[[6, 14], [11.4, 17]].map(([x, z]) => ({ tipo: "cage" as const, x, y: 3.1, z, zona: "jaula", largo: 1.4, color: 0xdcefe6, k: 1.3, de: S })), { tipo: "bulkhead", x: 14.96, y: 2.95, z: 14, zona: "jaula", giro: O, color: VERDE, k: 0.5, de: S },
    // Oficina, lectura y depósito
    { tipo: "louver", x: 7, y: 6.8, z: 25.4, zona: "oficina", largo: 2.4, color: BLANCA, k: 0.95 }, { tipo: "louver", x: 10.4, y: 6.8, z: 32, zona: "oficina", largo: 2.4, color: BLANCA, k: 0.95 }, { tipo: "bulkhead", x: 3.04, y: 6.3, z: 28, zona: "oficina", giro: E, color: CIAN, k: 1.1, de: S }, { tipo: "bar", x: 11, y: 5.6, z: 31, zona: "oficina", color: FLEXO, k: 0.7, oculta: true, de: EM, alcance: 8 },
    ...[[6, 13], [11, 16.4]].map(([x, z]) => ({ tipo: "pendant" as const, x, y: 6.6, z, zona: "lectura", cuelga: 1.1, largo: 1.2, color: FLEXO, k: 1.9, de: S, alcance: 9 })), { tipo: "sconce", x: 14.96, y: 5.4, z: 14, zona: "lectura", giro: O, color: FLEXO, k: 0.6, de: S },
    { tipo: "cage", x: 47, y: 6.8, z: 24, zona: "deposito", largo: 1.4, color: PAPEL, k: 1.4, de: S }, { tipo: "cage", x: 51.6, y: 6.8, z: 17, zona: "deposito", largo: 1.4, color: PAPEL, k: 1.4, de: S }, { tipo: "bulkhead", x: 54.96, y: 6.2, z: 21, zona: "deposito", giro: O, color: ROJA, k: 1, de: S },
  ],

  muebles: [
    { id: "reserva", x: 49.3, z: 12.03, giro: 0, zona: "muelle", bateria: true },
    { id: "cabina", x: 14.97, z: 11.45, y: 3.6, giro: O, zona: "lectura", bateria: true },
    { id: "guias", x: 29, z: 14, zona: "nave" },
    // Estanterías: dos bloques al sur, uno a cada lado del montacargas y la que sostiene el altillo
    ...[22.6, 26, 32, 35.4].flatMap((x, i) => [28.9, 31.55].map((z, k) => ({ id: "estanteria" as const, x, z, giro: E, zona: "nave", bateria: true, variante: ((i + k) % 2) as 0 | 1 }))), ...[22.6, 35.4].flatMap((x, i) => [18.9, 21.55].map((z, k) => ({ id: "estanteria" as const, x, z, giro: E, zona: "nave", bateria: true, variante: ((i + k + 1) % 2) as 0 | 1 }))),
    { id: "estanteria", x: 25.1, z: 13, zona: "nave", bateria: true }, { id: "estanteria", x: 25.1, z: 15, zona: "nave", variante: 1, bateria: true }, { id: "estanteria", x: 33.6, z: 12.6, zona: "nave", variante: 1, bateria: true },
    // Servidores contra los muros, bajo las pasarelas, y dos ramales del núcleo a los lados de la salida
    ...[20.6, 22.7, 27.6].map((z, i) => ({ id: "armario" as const, x: 16.42, z, giro: E, zona: "nave", variante: (i % 2) as 0 | 1, bateria: true })), ...[15.4, 17.5, 19.6, 21.7, 27.6].map((z, i) => ({ id: "armario" as const, x: 41.58, z, giro: O, zona: "nave", variante: (i % 2) as 0 | 1, bateria: true })), ...[21.2, 36.2].map((x) => ({ id: "ramal" as const, x, z: 12.27, giro: 0, zona: "nave", bateria: true })),
    { id: "pale", x: 27.2, z: 19.4, giro: 0.1, zona: "nave" }, { id: "pale", x: 31.6, z: 21.4, giro: -0.2, zona: "nave", variante: 1 }, { id: "transpaleta", x: 25.6, z: 20.6, giro: 0.7, zona: "nave" }, { id: "pale", x: 29, z: 28.6, giro: 0.3, zona: "nave", variante: 1 }, { id: "pale", x: 38.6, z: 33.6, zona: "nave" }, { id: "cajas", x: 17, z: 16.4, giro: E, zona: "nave", variante: 1 },
    { id: "cajas", x: 23, z: 38.8, y: 7.2, giro: N, zona: "nave", variante: 1 }, { id: "pale", x: 35.4, z: 38.6, y: 7.2, giro: 0.1, zona: "nave" }, { id: "extinguisher", x: 32, z: 39.7, y: 7.2, giro: N, zona: "nave" }, { id: "pale", x: 22, z: 9.2, y: 7.2, giro: 0.2, zona: "nave", variante: 1 }, { id: "cajas", x: 36.6, z: 8.9, y: 7.2, giro: 0, zona: "nave" }, { id: "vallado", x: 17, z: 13.2, y: 3.6, giro: 0.1, zona: "nave" }, { id: "cajas", x: 41.4, z: 13.4, y: 3.6, giro: O, zona: "nave", variante: 1 },
    // Muelle
    ...[16.4, 18.5].map((z, i) => ({ id: "armario" as const, x: 43.42, z, giro: E, zona: "muelle", variante: i as 0 | 1, bateria: true })),
    { id: "boca", x: 52, z: 25, giro: O, zona: "muelle" }, { id: "boca", x: 43.42, z: 25, giro: E, zona: "muelle" }, { id: "boca", x: 41.58, z: 25, giro: O, zona: "nave" }, { id: "boca", x: 16.42, z: 25, giro: E, zona: "nave" }, { id: "pale", x: 46, z: 14, zona: "muelle" }, { id: "pale", x: 47.8, z: 13.8, giro: 0.1, zona: "muelle", variante: 1 }, { id: "pale", x: 52.8, z: 14.2, zona: "muelle" }, { id: "pale", x: 46.4, z: 20.2, giro: 0.2, zona: "muelle" }, { id: "pale", x: 50.4, z: 20.8, giro: -0.1, zona: "muelle", variante: 1 }, { id: "pale", x: 47.6, z: 28.4, giro: 0.1, zona: "muelle" }, { id: "transpaleta", x: 51, z: 17, giro: 2.2, zona: "muelle" }, { id: "cuadro", x: 54.4, z: 16.6, giro: O, zona: "muelle" }, { id: "cajas", x: 53.8, z: 30.6, giro: O, zona: "muelle" }, { id: "cart", x: 45, z: 32.6, giro: E, zona: "muelle" }, { id: "locker", x: 49, z: 33.5, giro: N, zona: "muelle" }, { id: "locker", x: 49.9, z: 33.5, giro: N, zona: "muelle", variante: 1 },
    // Clasificación
    { id: "boca", x: 11, z: 25, giro: E, zona: "clasificacion" }, { id: "boca", x: 14.58, z: 25, giro: O, zona: "clasificacion" }, { id: "boca", x: 6, z: 33.2, giro: N, zona: "clasificacion" }, { id: "mesaMando", x: 10.4, z: 28.4, giro: 0, zona: "clasificacion", bateria: true }, { id: "pale", x: 13.6, z: 33.8, zona: "clasificacion" }, { id: "pale", x: 11.8, z: 34, giro: 0.2, zona: "clasificacion", variante: 1 }, { id: "armario", x: 9, z: 35.6, giro: N, zona: "clasificacion", bateria: true }, { id: "cart", x: 8.6, z: 23.4, giro: 0.4, zona: "clasificacion" },
    // Jaula
    { id: "boca", x: 6, z: 11.6, giro: 0, zona: "jaula" }, { id: "estanteria", x: 9.6, z: 9.9, zona: "jaula", variante: 1 }, { id: "desk", x: 11.6, z: 18.2, giro: N, zona: "jaula" }, { id: "pale", x: 13.6, z: 10.2, zona: "jaula", variante: 1 }, { id: "cajas", x: 3.9, z: 18.4, giro: E, zona: "jaula" },
    // Oficina
    { id: "puesto", x: 12.8, z: 25.4, y: 3.6, giro: O, zona: "oficina" }, { id: "silla", x: 11.6, z: 25.4, y: 3.6, giro: 1.9, zona: "oficina" }, { id: "armario", x: 5, z: 35.6, y: 3.6, giro: N, zona: "oficina", bateria: true }, { id: "armario", x: 7.2, z: 35.6, y: 3.6, giro: N, zona: "oficina", variante: 1, bateria: true }, { id: "archivador", x: 3.4, z: 24, y: 3.6, giro: E, zona: "oficina" }, { id: "archivador", x: 3.4, z: 24.6, y: 3.6, giro: E, zona: "oficina", variante: 1 }, { id: "archivador", x: 3.4, z: 25.2, y: 3.6, giro: E, zona: "oficina" }, { id: "mesaMando", x: 8.4, z: 30.6, y: 3.6, giro: 0, zona: "oficina" }, { id: "copiadora", x: 13.8, z: 34.8, y: 3.6, giro: N, zona: "oficina" },
    // Lectura (sala de calma)
    ...[5, 7.2, 9.4, 11.6].map((x, i) => ({ id: "armario" as const, x, z: 9.4, y: 3.6, giro: 0, zona: "lectura", variante: (i % 2) as 0 | 1, bateria: true })), { id: "mesaMando", x: 7.2, z: 13.8, y: 3.6, giro: 0, zona: "lectura", bateria: true }, { id: "sofa", x: 13.9, z: 17.6, y: 3.6, giro: O, zona: "lectura" }, { id: "plant", x: 13.9, z: 19.6, y: 3.6, zona: "lectura" }, { id: "desk", x: 4.4, z: 18.4, y: 3.6, giro: E, zona: "lectura" },
    // Depósito
{ id: "cofreMural", x: 48, z: 14.5, y: 3.6, giro: 0, zona: "deposito" }, { id: "armario", x: 44.4, z: 14.45, y: 3.6, giro: 0, zona: "deposito", bateria: true }, { id: "pale", x: 46.4, z: 20.4, y: 3.6, giro: 0.1, zona: "deposito" }, { id: "pale", x: 51.4, z: 24.4, y: 3.6, zona: "deposito", variante: 1 }, { id: "locker", x: 54.5, z: 25.6, y: 3.6, giro: O, zona: "deposito" }, { id: "locker", x: 54.5, z: 26.5, y: 3.6, giro: O, zona: "deposito" }, { id: "cuadro", x: 54.4, z: 16.4, y: 3.6, giro: O, zona: "deposito" },
  ],
  brazos: [
    { zona: "nave", x: 24.3, y: 6.1, z0: 17.4, z1: 33, techo: 12, alcance: 1.02, con: "cintas", paradas: [[29.2, 3.3, "o"], [31.2, 2.55, "e"], [21.2, 4.2, "o"], [28.3, 2.55, "e"], [19.2, 3.3, "o"], [31.9, 4.2, "o"], [29.4, 4.2, "e"], [18.4, 2.55, "o"]] },
    { zona: "nave", x: 33.7, y: 6.1, z0: 17.4, z1: 33, techo: 12, alcance: 1.02, con: "cintas", paradas: [[21.9, 3.3, "e"], [30.9, 4.2, "o"], [28.6, 2.55, "e"], [19.4, 4.2, "e"], [31.6, 3.3, "e"], [29.1, 3.3, "o"]] },
  ],
  tramos: [
    { id: "fibra", x0: 16.3, z0: 12.4, x1: 16.3, z1: 35.6, y: 7.7, zona: "nave", n: 4 }, { id: "fibra", x0: 41.7, z0: 12.4, x1: 41.7, z1: 35.6, y: 7.7, zona: "nave", n: 4 }, { id: "fibra", x0: 3.3, z0: 9.6, x1: 3.3, z1: 20.6, y: 6.1, zona: "lectura" }, { id: "fibra", x0: 43.3, z0: 12.4, x1: 43.3, z1: 33.6, y: 2.8, zona: "muelle" },
    { id: "conducto", x0: 16, z0: 34.6, x1: 42, z1: 34.6, y: 11.2, zona: "nave", r: 0.45 }, { id: "bandeja", x0: 41.4, z0: 12, x1: 41.4, z1: 36, y: 9.4, zona: "nave", n: 6 }, { id: "tubos", x0: 16.5, z0: 12, x1: 16.5, z1: 36, y: 8.6, zona: "nave", r: 0.12, n: 3 },
    { id: "tubos", x0: 43, z0: 12.6, x1: 55, z1: 12.6, y: 2.6, zona: "muelle", r: 0.1, n: 3 }, { id: "bandeja", x0: 53.6, z0: 12, x1: 53.6, z1: 34, y: 2.75, zona: "muelle", n: 5 }, { id: "bandeja", x0: 3.6, z0: 22, x1: 3.6, z1: 36, y: 2.75, zona: "clasificacion", n: 4 }, { id: "conducto", x0: 43, z0: 27.4, x1: 55, z1: 27.4, y: 6.3, zona: "deposito", r: 0.28 },
  ],
  letreros: [
    { texto: { es: "SALIDA", en: "EXIT" }, x: 29.5, y: 10.5, z: 8, mira: "s", ancho: 2.4, alto: 0.6, zona: "nave", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "MUELLE", en: "LOADING BAY" }, x: 42, y: 3.05, z: 31, mira: "o", ancho: 1.6, alto: 0.3, zona: "nave", estilo: "placa", color: "#1f6a74" }, { texto: { es: "CLASIFICACIÓN", en: "SORTING" }, x: 16, y: 3.05, z: 30, mira: "e", ancho: 2, alto: 0.3, zona: "nave", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "CONTROL", en: "CONTROL" }, x: 16, y: 6.66, z: 31, mira: "e", ancho: 1.6, alto: 0.34, zona: "nave", estilo: "placa", color: "#1f7a4a" }, { texto: { es: "DEPÓSITO", en: "SECURE STORE" }, x: 42, y: 6.66, z: 23, mira: "o", ancho: 1.8, alto: 0.34, zona: "nave", estilo: "placa", color: "#a03424" },
    { texto: { es: "1", en: "1" }, x: 55, y: 2.1, z: 20, mira: "o", ancho: 0.5, alto: 0.5, zona: "muelle", estilo: "letras", color: "#bfe6f0", fuerte: true }, { texto: { es: "2", en: "2" }, x: 3, y: 5.7, z: 28, mira: "e", ancho: 0.5, alto: 0.5, zona: "oficina", estilo: "letras", color: "#1f7a4a", fuerte: true }, { texto: { es: "3", en: "3" }, x: 55, y: 5.7, z: 21, mira: "o", ancho: 0.5, alto: 0.5, zona: "deposito", estilo: "letras", color: "#a03424", fuerte: true },
    { texto: { es: "CINTAS", en: "BELTS" }, x: 55, y: 1.05, z: 20, mira: "o", ancho: 0.9, alto: 0.22, zona: "muelle", estilo: "placa", color: "#1f6a74" }, { texto: { es: "ALUMBRADO", en: "LIGHTING" }, x: 3, y: 4.6, z: 28, mira: "e", ancho: 1.1, alto: 0.22, zona: "oficina", estilo: "placa", color: "#1f7a4a" }, { texto: { es: "MONTACARGAS", en: "GOODS LIFT" }, x: 55, y: 4.6, z: 21, mira: "o", ancho: 1.3, alto: 0.22, zona: "deposito", estilo: "placa", color: "#a03424" },
    { texto: { es: "PROHIBIDO SUBIR A LA CINTA", en: "DO NOT RIDE THE BELT" }, x: 8.7, y: 1.9, z: 22, mira: "s", ancho: 1.8, alto: 0.4, zona: "clasificacion", estilo: "aviso" }, { texto: { es: "LECTURA", en: "READING" }, x: 9, y: 6.36, z: 22, mira: "s", ancho: 1.2, alto: 0.26, zona: "oficina", estilo: "placa", color: "#2c4a86" },
    ...[["A", 24.3, 33.2], ["B", 33.7, 33.2]].map(([t, x, z]) => ({ texto: { es: t as string, en: t as string }, x: x as number, y: 0.02, z: z as number, mira: "s" as const, ancho: 1, alto: 1, zona: "nave", estilo: "suelo" as const, color: "#9fb6bd" })), { texto: { es: "CARGA MÁX. 2000 KG", en: "MAX LOAD 2000 KG" }, x: 29, y: 0.02, z: 17.2, mira: "s", ancho: 2.6, alto: 0.5, zona: "nave", estilo: "suelo", color: "#bfe6f0" },
  ],
  rayas: [
    { puntos: [[41.4, 21.6], [41, 31], [41, 31]], y: 3.6, color: RAYAC, zona: "nave" }, { puntos: [[38.9, 13.4], [37.4, 13.4], [37.4, 31], [41.9, 31]], color: RAYAC, zona: "nave" }, { puntos: [[43.1, 31], [45.4, 31], [45.4, 22.6], [53, 22.6], [53, 20], [54.4, 20]], color: RAYAC, zona: "muelle" },
    { puntos: [[16.1, 14], [20.4, 14], [20.4, 34.4], [19, 34.4]], color: RAYAV, zona: "nave" }, { puntos: [[14.9, 31], [4.6, 31], [4.6, 28], [3.6, 28]], y: 3.6, color: RAYAV, zona: "oficina" }, { puntos: [[43.1, 23], [48, 23], [48, 21], [54.4, 21]], y: 3.6, color: RAYAR, zona: "deposito" },
  ],
  manchas: [
    { tipo: "stain", x: 29, z: 23, w: 4, d: 2.4, giro: 0.3, zona: "nave" }, { tipo: "crack", x: 24, z: 34, w: 2.6, d: 1.8, zona: "nave" }, { tipo: "stain", x: 38, z: 27, w: 3, d: 2, zona: "nave" }, { tipo: "stain", x: 49, z: 18, w: 3.4, d: 3, zona: "muelle" }, { tipo: "scorch", x: 45, z: 27.6, w: 2, d: 1.6, zona: "muelle" }, { tipo: "stain", x: 9, z: 32, w: 2.4, d: 1.8, zona: "clasificacion" }, { tipo: "puddle", x: 10, z: 13.4, w: 2.6, d: 1.8, zona: "jaula" }, { tipo: "stain", x: 49, z: 25, y: 3.6, w: 2.4, d: 2, zona: "deposito" },
  ],
  cofres: [{ id: "altillo", x: 24.2, z: 14, y: 5, giro: E, zona: "nave" }, { id: "lectura", x: 4, z: 15.6, y: 3.6, giro: E, zona: "lectura" }, { id: "reserva", x: 49.3, z: 12.62, giro: 0, zona: "muelle", con: "sinOjos" }],
  vigilancia: [{ id: "sinOjos", refuerzo: "vistos", reserva: { x: 49.3, z: 12.03, mira: "s", zona: "muelle" }, camaras: [
    { x: 42, y: 3.3, z: 26.6, mira: "o", hacia: [38.4, 0, 31.4], zona: "nave" }, { x: 16, y: 3.3, z: 26, mira: "e", hacia: [21.6, 0, 29.6], zona: "nave" }, { x: 55, y: 2.8, z: 24, mira: "o", hacia: [48.4, 0, 21.4], zona: "muelle" },
  ] }],

  pasos: [
    { id: "cintas", texto: { es: "Pon en marcha las cintas", en: "Start the belts" }, en: [54, 1.4, 20] }, { id: "monta", texto: { es: "Entra en la jaula por la cinta", en: "Ride the belt into the cage" }, en: [7.6, 1.4, 15] }, { id: "verde", texto: { es: "Coge la tarjeta verde", en: "Take the green keycard" }, en: [11.6, 1.4, 17.4] },
    { id: "luz", texto: { es: "Da la luz de la cintoteca", en: "Turn on the tape library lights" }, en: [4, 5, 28] }, { id: "roja", texto: { es: "Encuentra la tarjeta roja", en: "Find the red keycard" }, en: [5.2, 5, 18.4] }, { id: "carga", texto: { es: "Da corriente al montacargas", en: "Power the goods lift" }, en: [54, 5, 21] },
    { id: "sube", texto: { es: "Sube al montacargas", en: "Get on the goods lift" }, en: [29, 1.6, 14] }, { id: "aguanta", texto: { es: "Se ha parado a medias. Quédate encima: arranca solo", en: "It has stopped halfway. Stay on it: it will restart" }, en: [29, 6.4, 14] }, { id: "salir", texto: { es: "Sal por el ascensor", en: "Leave by the lift" }, en: [29.5, 8.7, 5.4], salida: true },
  ],
  aparatos: [
    { id: "cuadro1", x: 54.98, y: 1.5, z: 20, mira: "o", zona: "muelle", usar: { es: "Poner en marcha las cintas", en: "Start the belts" }, al: [{ hacer: "marca", id: "cintas" }, { hacer: "sonido", id: "golpe" }, { hacer: "abrir", puerta: "trampilla" }, { hacer: "encuentro", id: "nave2" }, { hacer: "paso", id: "monta" }], forma: "palanca", radio: 1.9 },
    { id: "verde", x: 11.5, y: 0.765, z: 18.15, mira: "n", zona: "jaula", usar: { es: "Coger la tarjeta verde", en: "Take the green keycard" }, al: [{ hacer: "llave", id: "verde" }, { hacer: "paso", id: "luz" }], forma: "tarjetaV", radio: 1.6 },
    { id: "cuadro2", x: 3.02, y: 5.1, z: 28, mira: "e", zona: "oficina", usar: { es: "Dar la luz de la cintoteca", en: "Turn on the tape library lights" }, falta: { es: "Antes va el cuadro 1", en: "Board 1 goes first" }, necesita: ["cintas"], al: [{ hacer: "corriente" }, { hacer: "encuentro", id: "nave3" }, { hacer: "paso", id: "roja" }], forma: "palanca", radio: 1.9 },
    { id: "roja", x: 4.45, y: 4.365, z: 18.4, mira: "e", zona: "lectura", usar: { es: "Coger la tarjeta roja", en: "Take the red keycard" }, al: [{ hacer: "llave", id: "roja" }, { hacer: "paso", id: "carga" }], forma: "tarjeta", radio: 1.6 },
    { id: "cuadro3", x: 54.98, y: 5.1, z: 21, mira: "o", zona: "deposito", usar: { es: "Dar corriente al montacargas", en: "Power the goods lift" }, falta: { es: "Antes va el cuadro 2", en: "Board 2 goes first" }, necesita: ["corriente"], al: [{ hacer: "sonido", id: "golpe" }, { hacer: "encuentro", id: "bajan" }, { hacer: "plataforma", id: "monta", a: 0.12, s: 8, al: [{ hacer: "marca", id: "abajo" }] }, { hacer: "cumple", tipo: "power" }, { hacer: "paso", id: "sube" }], forma: "palanca", radio: 1.9 },
    { id: "subir", en: "monta", x: 30.86, y: 1.32, z: 14.1, mira: "o", zona: "nave", usar: { es: "Subir", en: "Go up" }, necesita: ["abajo"], al: [{ hacer: "marca", id: "subiendo" }, { hacer: "sonido", id: "cerrojo" }], forma: "pared", radio: 1.8 },
    { id: "cabina", x: 15, y: 5.1, z: 11.45, mira: "o", zona: "lectura", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin2", x: 43, y: 1.5, z: 28.6, mira: "e", zona: "muelle", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  mantener: { x: 28.4, y: 5, z: 14, radio: 5.4, dura: 30, fuera: { es: "Vuelve al montacargas: baja a por ti", en: "Get back on the goods lift: it comes down for you" }, olas: [[1, "alto"], [9, "lados"], [18, "alto2"]], al: [{ hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] },

  encuentros: [
    { id: "vistos", zona: "nave", tropa: [{ tipo: "cyberblade", x: 29, z: 14.6, tras: 2 }, { tipo: "hound", x: 31.6, z: 14.6, tras: 4 }] }, // (solo si te ve una cámara)
    { id: "pasarela", zona: "nave", puesto: true, tropa: [{ tipo: "cyberpistol", x: 41, z: 17, y: 3.6, mira: "s", ronda: [41, 26] }] }, { id: "nave1", zona: "nave", puesto: true, tropa: [{ tipo: "cyberpistol", x: 29, z: 22.6, mira: "e", ronda: [34, 23.4] }, { tipo: "cybershotgun", x: 24.4, z: 30, mira: "n" }] },
    { id: "muelle", zona: "muelle", puesto: true, tropa: [{ tipo: "cyberrifle", x: 49, z: 16, mira: "s" }, { tipo: "spider", x: 52, z: 27.6, mira: "o" }, { tipo: "cybershock", x: 46, z: 22.8, mira: "s" }] },
    { id: "clasificacion", zona: "clasificacion", puesto: true, tropa: [{ tipo: "cyberblade", x: 9, z: 26.6, mira: "e" }, { tipo: "cybershotgun", x: 8.6, z: 33, mira: "e" }] },
    { id: "nave2", zona: "nave", tropa: [{ tipo: "cyberpistol", x: 21, z: 33.6 }, { tipo: "cyberrifle", x: 17, z: 20, y: 3.6, tras: 0.5 }] }, { id: "nave3", zona: "nave", tropa: [{ tipo: "drone", x: 17, z: 20, y: 3.6, tras: 4 }, { tipo: "cyberrifle", x: 41, z: 17, y: 3.6, tras: 4 }, { tipo: "hound", x: 30, z: 27, tras: 5 }, { tipo: "hound", x: 28, z: 18, tras: 14 }] },
    { id: "oficina", zona: "oficina", puesto: true, tropa: [{ tipo: "cybershotgun", x: 9.6, z: 27, y: 3.6, mira: "e" }, { tipo: "cyberblade", x: 6, z: 33, y: 3.6, mira: "e" }] },
    { id: "deposito", zona: "deposito", puesto: true, tropa: [{ tipo: "spider", x: 50, z: 17.6, y: 3.6, mira: "s" }, { tipo: "spider", x: 48, z: 26, y: 3.6, mira: "o" }] },
    { id: "bajan", zona: "nave", tropa: [{ tipo: "cybershotgun", x: 29, z: 14, y: 7.2 }, { tipo: "cyberpistol", x: 28, z: 13, y: 7.2 }, { tipo: "cyberpistol", x: 29.2, z: 12.6, y: 7.2 }] },
    { id: "alto", zona: "nave", tropa: [{ tipo: "cyberrifle", x: 26, z: 37.4, y: 7.2 }, { tipo: "cyberpistol", x: 33, z: 37.4, y: 7.2, tras: 1.5 }] }, { id: "lados", zona: "nave", tropa: [{ tipo: "cyberpistol", x: 17, z: 18, y: 3.6 }, { tipo: "cyberblade", x: 41, z: 18, y: 3.6, tras: 1 }] }, { id: "alto2", zona: "nave", tropa: [{ tipo: "drone", x: 20, z: 10, y: 7.2 }, { tipo: "cyberpistol", x: 38, z: 10, y: 7.2, tras: 2 }] },
  ],
  disparadores: [
    { id: "inicio", x0: 28, z0: 41, x1: 31, z1: 44, al: [{ hacer: "paso", id: "cintas" }] }, { id: "jaula", x0: 3, z0: 9, x1: 15, z1: 20, y1: 2, al: [{ hacer: "paso", id: "verde" }] },
    { id: "media", x0: 27, z0: 12, x1: 31, z1: 16, y0: 4.9, y1: 5.6, necesita: ["subiendo"], al: [{ hacer: "marca", id: "copia" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "aguanta" }] },
    { id: "salida", x0: 28, z0: 4, x1: 31, z1: 7, y0: 6, necesita: ["copiado"], al: [{ hacer: "ganar" }] },
  ],
};
