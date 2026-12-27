// Etapa 1 · Nivel 8. Un laberinto de pasillos de servidores, a oscuras y vacío menos por uno. No se le puede matar de primeras:
// ronda, oye las puertas, las carreras y los tiros, mira donde ha oído algo y, si te ve meterte en un armario, lo abre. Se le
// distrae con el monitor de un carro o con una bomba. Desde el puente se ve su linterna entre las filas (y él a ti). Hay que
// encontrar cómo llegar a la jaula, cortar la cadena (y se entera) y soltar a quien está dentro. Entonces se va la luz y ya no huye.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const, ANTES = "antes" as const;
const BLANCA = 0xf2f4f2, FRIA = 0xdceaf6, CIAN = 0x6fd4ee, CALIDA = 0xffc684, VERDE = 0x7fe0a0, ROJA = 0xff4a32;
const RAYA_C = 0x2f8f9c, RAYA_M = 0x3a5fa8, GRIS = 0x9fb6bd;
/** Las seis filas del laberinto: centro x, z y hacia dónde dan la cara. Los huecos son los pasos. */
const FILAS: readonly (readonly [number, number, number])[] = [[18, 11.5, 0], [20.5, 11.5, 0], [25.5, 11.5, N], [28, 11.5, 0], [30.5, 11.5, 0], [38, 11.5, 0], [40.5, 11.5, 0], [43, 11.5, 0], [18, 14.5, N], [23, 14.5, N], [25.5, 14.5, 0], [30.5, 14.5, N], [33, 14.5, N], [40.5, 14.5, N], [23, 17.5, 0], [25.5, 17.5, 0], [28, 17.5, 0], [30.5, 17.5, 0], [33, 17.5, 0], [40.5, 17.5, 0], [18, 26.5, N], [25.5, 26.5, N], [28, 26.5, N], [33, 26.5, N], [35.5, 26.5, N], [38, 26.5, N], [43, 26.5, N], [20.5, 29.5, 0], [25.5, 29.5, N], [28, 29.5, 0], [30.5, 29.5, 0], [38, 29.5, 0], [40.5, 29.5, 0], [43, 29.5, 0], [18, 32.5, N], [20.5, 32.5, N], [23, 32.5, N], [28, 32.5, N], [33, 32.5, N], [35.5, 32.5, 0], [40.5, 32.5, N], [43, 32.5, N]];
/** Armarios técnicos vacíos, de dos en dos: en ellos cabe uno. */
const VACIOS: readonly (readonly [number, number, number])[] = [[32.35, 11.5, N], [33.65, 11.5, N], [19.85, 14.5, 0], [21.15, 14.5, 0], [42.35, 14.5, N], [43.65, 14.5, N], [17.35, 17.5, N], [18.65, 17.5, N], [42.35, 17.5, 0], [43.65, 17.5, 0], [19.85, 26.5, 0], [21.15, 26.5, 0], [32.35, 29.5, N], [33.65, 29.5, N], [29.85, 32.5, 0], [31.15, 32.5, 0]];
const LETRAS = [["A", 11.5], ["B", 14.5], ["C", 17.5], ["D", 26.5], ["E", 29.5], ["F", 32.5]] as const;

export const E1N8: Nivel = {
  id: "e1-l8", ancho: 60, fondo: 46,
  // i/x ascensores · p entrada (v, su mampara) · n sala de servidores · k control · t mantenimiento (h, lo que hay detrás) · d discos
  // e paso de servicio · j jaula (m, su malla) · s refrigeración. Las mayúsculas sueltas son vanos de puerta.
  plantas: [
    [
      "............................................................",
      "............................................................",
      "...................tttttttttttttttttt.hhhhhhh...............",
      "...................ttttttttttttttttttHhhhhhhh...............",
      "...................ttttttttttttttttttHhhhhhhh...............",
      "...................tttttttttttttttttt.hhhhhhh...............",
      "...................tttttttttttttttttt.hhhhhhh...............",
      "....................AA........AA............................",
      "...............nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "...............nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "...............nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "...............nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "...............nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAddddddddddd..",
      "......pppppppp.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAddddddddddd..",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "..xxxXppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "..xxxXppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "..xxxXppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.ddddddddddd..",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.....EE.......",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.eeeeeeeeeee..",
      "..iiiIppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAeeeeeeeeeee..",
      "..iiiIppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAeeeeeeeeeee..",
      "..iiiIppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.eeeeeeeeeee..",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn..............",
      "......ppppppppvnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn..............",
      "......pppppppp.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "...........KK..nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnmjjjjjjjjjjj..",
      "...........KK..nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnmjjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnmjjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAjjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnAjjjjjjjjjjj..",
      "......kkkkkkkkAnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "......kkkkkkkkAnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "......kkkkkkkk.nnnnnnnnnnnnnnnnnnnnnnnnnnnnnnn.jjjjjjjjjjj..",
      "......kkkkkkkk...AA.........AA..............................",
      "......kkkkkkkk.sssssssssssssssss............................",
      "......kkkkkkkkBsssssssssssssssss............................",
      "......kkkkkkkkBsssssssssssssssss............................",
      "......kkkkkkkk.sssssssssssssssss............................",
      "...............sssssssssssssssss............................",
      "...............sssssssssssssssss............................",
      "............................................................",
      "............................................................",
    ],
  ],
  leyenda: {
    i: { zona: "ascensor", suelo: 0, techo: 2.8 }, I: { zona: "ascensor", suelo: 0, techo: 2.6 }, x: { zona: "salida", suelo: 0, techo: 2.8 }, X: { zona: "salida", suelo: 0, techo: 2.6 }, p: { zona: "entrada", suelo: 0, techo: 3.4 }, v: { zona: "entrada", suelo: 0, techo: 2.8 },
    n: { zona: "nave", suelo: 0, techo: 6.8 }, A: { zona: "nave", suelo: 0, techo: 2.6 }, k: { zona: "control", suelo: 0, techo: 3.2 }, K: { zona: "control", suelo: 0, techo: 2.6 }, B: { zona: "control", suelo: 0, techo: 2.6 }, s: { zona: "frio", suelo: 0, techo: 4.2 },
    t: { zona: "mantenimiento", suelo: 0, techo: 3.2 }, H: { zona: "escondite", suelo: 0, techo: 2.5 }, h: { zona: "escondite", suelo: 0, techo: 2.8 }, d: { zona: "discos", suelo: 0, techo: 3.4 }, e: { zona: "servicio", suelo: 0, techo: 3 }, E: { zona: "servicio", suelo: 0, techo: 2.6 }, j: { zona: "jaula", suelo: 0, techo: 3.6 }, m: { zona: "jaula", suelo: 0.9, techo: 2.6 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.26, 0.267, 0.273], [0.1, 0.09, 0.09]] },
    salida: { nombre: { es: "Ascensor de salida", en: "Exit lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.208, 0.234, 0.221], [0.16, 0.18, 0.17]] },
    entrada: { nombre: { es: "Entrada", en: "Entrance" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.247, 0.267, 0.28], [0.15, 0.15, 0.17]] },
    nave: { nombre: { es: "Servidores", en: "Server hall" }, muro: "hormigon", piso: "tecnico", cielo: "nave", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x7c8991, cielo: 0x49545b }, ambiente: [[0.15, 0.166, 0.185], [0.15, 0.15, 0.176]], pilar: 0 },
    control: { nombre: { es: "Control", en: "Control room" }, muro: "tecnico", piso: "tecnico", cielo: "placas", tintes: { piso: 0x687681, cielo: 0x98a2a6 }, ambiente: [[0.225, 0.245, 0.26], [0.14, 0.14, 0.16]] },
    frio: { nombre: { es: "Refrigeración", en: "Cooling" }, muro: "chapa", piso: "tecnico", cielo: "losa", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x6f7b83 }, ambiente: [[0.205, 0.233, 0.255], [0.14, 0.14, 0.164]] },
    mantenimiento: { nombre: { es: "Mantenimiento", en: "Maintenance" }, muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x4c5a62, 0xa6b0b3], piso: 0x7f8a90, cielo: 0x98a2a6 }, ambiente: [[0.247, 0.254, 0.254], [0.15, 0.15, 0.164]] },
    escondite: { nombre: { es: "Tras el armario apagado", en: "Behind the dead rack" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x73818a] }, ambiente: [[0.156, 0.146, 0.13], [0.11, 0.1, 0.09]] },
    discos: { nombre: { es: "Discos", en: "Disk archive" }, muro: "panel", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7f8b92, cielo: 0x4c565d }, ambiente: [[0.195, 0.217, 0.24], [0.14, 0.14, 0.164]] },
    servicio: { nombre: { es: "Paso de servicio", en: "Service passage" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x73818a, 0x808d95], piso: 0x6f7b83 }, ambiente: [[0.195, 0.21, 0.225], [0.14, 0.13, 0.144]] },
    jaula: { nombre: { es: "Jaula de equipos", en: "Equipment cage" }, muro: "chapa", piso: "tecnico", cielo: "losa", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x687681 }, ambiente: [[0.215, 0.225, 0.235], [0.18, 0.17, 0.17]] },
  },
  inicio: { x: 3, z: 22.5, mira: "e" }, niebla: { color: 0x0a1016, cerca: 20, lejos: 70 }, foco: [48, 31], contrarreloj: 420,
  llaves: { maestra: { es: "tarjeta de mantenimiento", en: "maintenance keycard" }, cizalla: { es: "cizalla", en: "bolt cutters" } },

  caza: {
    encuentro: "elite", desde: "dentro", vel: [2, 3.3, 4.3], cura: 20, aguanta: 0.4,
    puntos: [[16, 0, 10], [25, 0, 9.5], [36, 0, 9.5], [45, 0, 10], [21, 0, 13], [33, 0, 13], [41, 0, 13], [45, 0, 16], [16, 0, 16], [28, 0, 16], [24, 0, 19.4], [44.6, 0, 21.6], [31, 0, 24.6], [17, 0, 22], [16, 0, 25], [28.6, 0, 28], [40, 0, 28], [16, 0, 30], [31, 0, 31], [40, 0, 31], [45, 0, 34], [22, 0, 34.6], [35, 0, 34.6], [30, 3.6, 22], [22, 0, 4.4], [33, 0, 4.4], [50, 0, 13], [55, 0, 16], [53, 0, 21.6], [10, 0, 34], [9, 0, 20], [22, 0, 40.6], [29, 0, 40.6]],
    refugios: [[56, 0, 9.2], [16.4, 0, 42.6], [20, 0, 2.8], [8, 0, 40.4], [56.4, 0, 21.6]],
  },
  reclamos: [
    { id: "carro", tipo: "monitor", x: 25.5, y: 0.4, z: 24.3, mira: "o", zona: "nave", r: 38, dura: 16 }, { id: "carro2", tipo: "monitor", x: 56.6, y: 0.4, z: 13.4, mira: "o", zona: "discos", r: 30, dura: 16 }, { id: "bomba", tipo: "maquina", x: 23.4, y: 0, z: 42.2, mira: "n", zona: "frio", r: 34, dura: 20 },
  ],
  rehen: { tipo: "medic", x: 50.6, y: 0, z: 31.4, mira: "o", zona: "jaula", libre: "libre", hasta: [3.2, 0, 16.4] },

  // El puente cruza el laberinto por encima, con una escalera a cada lado
  escaleras: [{ x: 23, z: 28.4, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "nave" }, { x: 37, z: 15.6, y0: 0, y1: 3.6, ancho: 1.5, sube: "s", zona: "nave" }],
  pasarelas: [{ x0: 22, z0: 21, x1: 38, z1: 23, y: 3.6, zona: "nave", patas: true, baranda: "eo" }],
  barandas: [{ x0: 22, z0: 21, x1: 36.2, z1: 21, y: 3.6, zona: "nave" }, { x0: 23.8, z0: 23, x1: 38, z1: 23, y: 3.6, zona: "nave" }],
  ventanas: [
    { eje: "x", en: 14.5, a: 14, b: 21, y0: 0, y1: 2.8, zona: "entrada" }, { eje: "x", en: 14.5, a: 23, b: 26, y0: 0, y1: 2.8, zona: "entrada" }, { eje: "x", en: 46.5, a: 27, b: 30, y0: 0.9, y1: 2.6, zona: "jaula", malla: true }, { eje: "x", en: 52.8, a: 28.4, b: 34, y0: 0, y1: 2.7, zona: "jaula", malla: true },
    // Mamparas entre filas: se ve por dónde anda, pero cierran el paso (y él no ve a través)
    { eje: "x", en: 29.2, a: 12.03, b: 13.97, y0: 0, y1: 2.6, zona: "nave" }, { eje: "x", en: 26.6, a: 15.03, b: 16.97, y0: 0, y1: 2.6, zona: "nave" }, { eje: "x", en: 33.2, a: 27.03, b: 28.97, y0: 0, y1: 2.6, zona: "nave" }, { eje: "x", en: 20.4, a: 30.03, b: 31.97, y0: 0, y1: 2.6, zona: "nave" }, { eje: "x", en: 41.8, a: 30.03, b: 31.97, y0: 0, y1: 2.6, zona: "nave" },
  ],

  puertas: [
    { id: "ascensor", x: 5.5, z: 22.5, y: 0, ancho: 3, alto: 2.6, eje: "z", zona: "ascensor", tipo: "ascensor" }, { id: "salida", x: 5.5, z: 16.5, y: 0, ancho: 3, alto: 2.6, eje: "z", zona: "salida", tipo: "ascensor", cierre: "guion" },
    { id: "cristal", x: 14.5, z: 22, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "entrada", tipo: "cristal" }, { id: "control", x: 12, z: 27.98, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "control", cierre: "otroLado", desde: "s" }, { id: "control2", x: 14.5, z: 34, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nave" }, { id: "control3", x: 14.5, z: 40, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "control" },
    { id: "frio", x: 18, z: 37.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nave" }, { id: "frio2", x: 29, z: 37.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nave" },
    { id: "mantenimiento", x: 31, z: 7.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nave", cierre: "llave", llave: "maestra" }, { id: "trasera", x: 21, z: 7.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nave", cierre: "otroLado", desde: "n" },
    { id: "discos", x: 46.5, z: 13, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nave" }, { id: "servicio", x: 52, z: 19.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "servicio" }, { id: "servicio2", x: 46.5, z: 22, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nave" }, { id: "jaula", x: 46.5, z: 32, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nave", cierre: "guion" },
    { id: "apagado", x: 37.5, z: 4, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "escondite", tipo: "panel", aspecto: "armario", cierre: "guion", desde: "o" },
  ],

  lamparas: [
    { tipo: "slab", x: 3.2, y: 2.8, z: 22.5, zona: "ascensor", largo: 1.6, color: BLANCA, k: 0.7, de: S }, { tipo: "slab", x: 3.2, y: 2.8, z: 16.5, zona: "salida", largo: 1.6, color: VERDE, k: 0.7, de: S }, { tipo: "bulkhead", x: 6.04, y: 2.95, z: 16.5, zona: "entrada", giro: E, color: VERDE, k: 0.7, de: S },
    { tipo: "louver", x: 10, y: 3.4, z: 18, zona: "entrada", largo: 2.4, color: BLANCA, k: 1, de: EM }, { tipo: "louver", x: 10, y: 3.4, z: 23.4, zona: "entrada", largo: 2.4, color: BLANCA, k: 0.8, de: EM },
    // Sala: casi a oscuras. Un tubo blanco cada tantas filas, el resplandor de los pilotos y nada más; cuando se corta, rojo en las esquinas
    ...[[21, 13], [38.6, 13.4], [18, 28.2], [31, 28.2], [42.6, 31]].map(([x, z]) => ({ tipo: "tubes" as const, x, y: 6.8, z, zona: "nave", cuelga: 2.6, largo: 2.4, color: BLANCA, k: 2, alcance: 10, de: EM })), ...[[26, 22], [34, 22]].map(([x, z]) => ({ tipo: "cage" as const, x, y: 6.8, z, zona: "nave", largo: 1.4, color: BLANCA, k: 1.6, alcance: 10, de: EM })),
    ...[[21, 9.8], [35, 9.8], [41, 16], [22, 16], [21, 24.6], [40, 24.4], [36, 31], [24, 31], [33, 34.8], [20, 34.8]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.7, z, zona: "nave", largo: 3, color: CIAN, k: 0.75, oculta: true, alcance: 6, de: EM })),
    ...[[15.04, 3, 10, E], [45.96, 3, 34.6, O], [45.96, 3, 10, O], [15.04, 3, 30, E], [30, 3, 36.96, N], [26, 3, 8.04, 0]].map(([x, y, z, giro]) => ({ tipo: "bulkhead" as const, x, y, z, zona: "nave", giro, color: ROJA, k: 1.6 })), ...[[22, 13], [40.6, 13], [31, 16], [19, 28], [37, 28], [27, 31], [31, 24.6]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 2.9, z, zona: "nave", largo: 1.6, color: ROJA, k: 0.75, oculta: true, alcance: 7 })), { tipo: "bulkhead", x: 15.04, y: 2.95, z: 22, zona: "nave", giro: E, color: VERDE, k: 0.9, de: S },
    { tipo: "bulkhead", x: 31, y: 2.95, z: 8.04, zona: "nave", giro: 0, color: CALIDA, k: 0.9, de: S }, { tipo: "bulkhead", x: 45.96, y: 2.95, z: 32, zona: "nave", giro: O, color: CALIDA, k: 0.9, de: S }, { tipo: "bulkhead", x: 15.04, y: 2.95, z: 34, zona: "nave", giro: E, color: CALIDA, k: 0.8, de: S },
    { tipo: "bar", x: 9.8, y: 1.8, z: 31, zona: "control", largo: 2.4, color: CIAN, k: 0.9, oculta: true, alcance: 7, de: S }, { tipo: "pendant", x: 10, y: 3.2, z: 36.4, zona: "control", cuelga: 0.9, largo: 1.2, color: CALIDA, k: 0.8, de: S }, { tipo: "louver", x: 10, y: 3.2, z: 39.6, zona: "control", largo: 2, color: BLANCA, k: 0.8, de: EM },
    ...[19, 27.6].map((x) => ({ tipo: "cage" as const, x, y: 4.2, z: 40.6, zona: "frio", largo: 1.2, color: FRIA, k: 1.2, cuelga: 0.6, de: EM })), { tipo: "bulkhead", x: 31.96, y: 2.8, z: 41, zona: "frio", giro: O, color: ROJA, k: 0.9 },
    { tipo: "louver", x: 24, y: 3.2, z: 4.4, zona: "mantenimiento", largo: 2.4, color: BLANCA, k: 1, de: EM }, { tipo: "louver", x: 32, y: 3.2, z: 4.4, zona: "mantenimiento", largo: 2.4, color: BLANCA, k: 1.1, de: EM }, { tipo: "bulkhead", x: 27, y: 2.7, z: 2.04, zona: "mantenimiento", giro: 0, color: ROJA, k: 0.7 },
    { tipo: "sconce", x: 41, y: 1.9, z: 2.04, zona: "escondite", giro: 0, color: CALIDA, k: 0.8, de: S },
    ...[11, 15.4].map((z) => ({ tipo: "tubes" as const, x: 52, y: 3.3, z, zona: "discos", largo: 2.4, color: BLANCA, k: 0.9, de: EM })), { tipo: "bar", x: 50, y: 1.7, z: 13, zona: "discos", giro: E, largo: 3, color: CIAN, k: 0.7, oculta: true, alcance: 6, de: EM }, { tipo: "bulkhead", x: 57.96, y: 2.8, z: 10, zona: "discos", giro: O, color: ROJA, k: 0.8 },
    { tipo: "tubes", x: 52, y: 2.9, z: 22, zona: "servicio", largo: 2.4, color: BLANCA, k: 0.75, de: EM, estado: "flick" }, { tipo: "bulkhead", x: 57.96, y: 2.5, z: 22, zona: "servicio", giro: O, color: ROJA, k: 0.6 },
    { tipo: "pendant", x: 50.4, y: 3.6, z: 31.4, zona: "jaula", cuelga: 1.1, largo: 0.8, color: BLANCA, k: 1.3, de: S }, { tipo: "bar", x: 54.6, y: 1.8, z: 28, zona: "jaula", largo: 2.4, color: CIAN, k: 0.7, oculta: true, alcance: 6, de: EM },
  ],

  muebles: [
    { id: "cabina", x: 57.97, z: 16.05, giro: O, zona: "discos", bateria: true },
    // El laberinto: los pilotos se apagan por tramos cuando se corta la luz
    ...FILAS.map(([x, z, giro]) => ({ id: "rack" as const, x, z, giro, zona: "nave", bateria: ANTES })), ...VACIOS.map(([x, z, giro]) => ({ id: "ropero" as const, x, z, giro, zona: "nave" })),
    { id: "rack", x: 18.6, z: 22, giro: O, zona: "nave", bateria: ANTES }, { id: "rack", x: 42, z: 22.6, giro: O, zona: "nave", bateria: ANTES }, { id: "cajas", x: 30.4, z: 24.4, giro: 0.1, zona: "nave", variante: 1 }, { id: "cajas", x: 33, z: 19.6, giro: 0.4, zona: "nave" }, { id: "pale", x: 36.6, z: 24.6, giro: 0.2, zona: "nave" }, { id: "carro", x: 25.5, z: 24.3, giro: O, zona: "nave", bateria: ANTES },
    ...[22.4, 33.6, 38].map((x) => ({ id: "armario" as const, x, z: 36.6, giro: N, zona: "nave", bateria: ANTES })), { id: "ropero", x: 24.4, z: 36.5, giro: N, zona: "nave" }, ...[25.4, 36, 38.1].map((x) => ({ id: "armario" as const, x, z: 8.4, giro: 0, zona: "nave", bateria: ANTES })), { id: "ramal", x: 40.4, z: 8.28, giro: 0, zona: "nave", bateria: ANTES }, { id: "ramal", x: 42, z: 36.72, giro: N, zona: "nave", bateria: ANTES }, { id: "extinguisher", x: 15.3, z: 27, giro: E, zona: "nave" },
    // Entrada
    { id: "bancos", x: 9, z: 13.5, giro: 0, zona: "entrada" }, { id: "armario", x: 7.2, z: 26.6, giro: N, zona: "entrada", bateria: ANTES }, { id: "armario", x: 9.3, z: 26.6, giro: N, zona: "entrada", variante: 1, bateria: ANTES }, { id: "cart", x: 12.6, z: 14.4, giro: 0.4, zona: "entrada" }, { id: "torno", x: 12, z: 24, giro: E, zona: "entrada" },
    // Control
    { id: "mesaMando", x: 9.6, z: 29.9, giro: 0, zona: "control", bateria: true }, { id: "silla", x: 9.8, z: 31.3, giro: 2.7, zona: "control", blando: true }, { id: "desk", x: 9.6, z: 36.6, giro: 0, zona: "control" }, { id: "rack", x: 6.6, z: 33.6, giro: E, zona: "control", bateria: ANTES }, { id: "ropero", x: 6.5, z: 38.6, giro: E, zona: "control" }, { id: "locker", x: 13.5, z: 30.4, giro: O, zona: "control" }, { id: "locker", x: 13.5, z: 31.4, giro: O, zona: "control", variante: 1 }, { id: "archivador", x: 11.2, z: 41.6, giro: N, zona: "control" }, { id: "archivador", x: 11.8, z: 41.6, giro: N, zona: "control", variante: 1 },
    // Refrigeración: dos bombas; una se puede poner en marcha
    { id: "bomba", x: 23.4, z: 42.4, giro: 0, zona: "frio" }, { id: "bomba", x: 26.8, z: 42.4, giro: 0, zona: "frio" }, { id: "ropero", x: 30.6, z: 43.4, giro: N, zona: "frio" }, { id: "cuadro", x: 24, z: 38.45, giro: 0, zona: "frio" }, { id: "armario", x: 18.6, z: 43.6, giro: N, zona: "frio", bateria: ANTES }, { id: "cajas", x: 31, z: 38.6, giro: O, zona: "frio", variante: 1 },
    // Mantenimiento
    { id: "mesaEmpalme", x: 27, z: 2.7, zona: "mantenimiento" }, { id: "shelf", x: 33.6, z: 2.4, giro: 0, zona: "mantenimiento" }, { id: "rack", x: 24.6, z: 6.4, giro: N, zona: "mantenimiento", bateria: ANTES }, { id: "ropero", x: 34.6, z: 6.5, giro: N, zona: "mantenimiento" }, { id: "bobina", x: 19.9, z: 5.6, giro: E, zona: "mantenimiento" }, { id: "cajas", x: 22.4, z: 2.5, giro: 0, zona: "mantenimiento" }, { id: "maleta", x: 30, z: 3, giro: 0.5, zona: "mantenimiento" },
    // Tras el armario apagado
    { id: "desk", x: 41, z: 2.6, giro: 0, zona: "escondite" }, { id: "manta", x: 43.6, z: 5.6, giro: 0.4, zona: "escondite" }, { id: "archivador", x: 44.6, z: 3, giro: O, zona: "escondite" },
    // Discos: dos estantes de cartuchos en medio
    { id: "estanteria", x: 52, z: 12.2, giro: 0, zona: "discos", bateria: ANTES }, { id: "estanteria", x: 52, z: 14.6, giro: 0, zona: "discos", variante: 1, bateria: ANTES }, { id: "rack", x: 50, z: 8.6, giro: 0, zona: "discos", bateria: ANTES }, { id: "ropero", x: 48.4, z: 18.4, giro: N, zona: "discos" }, { id: "carro", x: 56.6, z: 13.4, giro: O, zona: "discos", bateria: ANTES }, { id: "armario", x: 55.6, z: 18.6, giro: N, zona: "discos", bateria: ANTES },
    // Paso de servicio y jaula
    { id: "cajas", x: 48.4, z: 23.5, giro: N, zona: "servicio" }, { id: "cuadro", x: 55.6, z: 20.45, giro: 0, zona: "servicio" },
    ...[49, 51.55, 54.1].map((x) => ({ id: "rack" as const, x, z: 26.6, giro: 0, zona: "jaula", bateria: ANTES })), { id: "criobancada", x: 55.4, z: 31.4, giro: E, zona: "jaula", bateria: ANTES }, ...[48.6, 54.6].map((x) => ({ id: "rack" as const, x, z: 36.4, giro: N, zona: "jaula", bateria: ANTES })), { id: "cajas", x: 48.2, z: 28.4, giro: E, zona: "jaula" }, { id: "pale", x: 51.6, z: 36.3, giro: 0.1, zona: "jaula", variante: 1 },
  ],
  tramos: [
    // La fibra cose las filas por arriba y, al cortarse, se apaga por tramos
    ...[18, 43].map((x) => ({ id: "fibra" as const, x0: x, z0: 8, x1: x, z1: 36.8, y: 3.3, zona: "nave", n: 4, antes: true })), ...[11.5, 17.5, 26.5, 32.5].map((z) => ({ id: "bandeja" as const, x0: 16, z0: z, x1: 45, z1: z, y: 3.15, zona: "nave", n: 6 })), ...[9, 35].map((z) => ({ id: "conducto" as const, x0: 15, z0: z, x1: 46, z1: z, y: 5.6, zona: "nave", r: 0.4 })),
    { id: "fibra", x0: 13.2, z0: 13, x1: 13.2, z1: 27, y: 2.98, zona: "entrada", antes: true }, { id: "tubos", x0: 15, z0: 42.9, x1: 32, z1: 42.9, y: 3.5, zona: "frio", r: 0.14, n: 3 }, { id: "conducto", x0: 19, z0: 5.6, x1: 37, z1: 5.6, y: 2.75, zona: "mantenimiento", r: 0.24 }, { id: "fibra", x0: 47, z0: 10.6, x1: 58, z1: 10.6, y: 2.98, zona: "discos", antes: true }, { id: "bandeja", x0: 47, z0: 23, x1: 58, z1: 23, y: 2.66, zona: "servicio", n: 6 }, { id: "fibra", x0: 47, z0: 28.4, x1: 58, z1: 28.4, y: 3.1, zona: "jaula", antes: true },
  ],
  letreros: [
    ...LETRAS.map(([l, z]) => ({ texto: { es: l, en: l }, x: 16.73, y: 1.9, z, mira: "o" as const, ancho: 0.6, alto: 0.6, zona: "nave", estilo: "letras" as const, color: "#bfe6f0" })),
    { texto: { es: "SERVIDORES", en: "SERVERS" }, x: 14, y: 3.1, z: 22, mira: "o", ancho: 1.8, alto: 0.32, zona: "entrada", estilo: "placa", color: "#1f6a74" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 15, y: 3.4, z: 22, mira: "e", ancho: 1.8, alto: 0.44, zona: "nave", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 6, y: 2.95, z: 17.4, mira: "e", ancho: 0.9, alto: 0.24, zona: "entrada", estilo: "placa", color: "#1c6b4a" },
    { texto: { es: "CONTROL", en: "CONTROL" }, x: 15, y: 3.4, z: 34, mira: "e", ancho: 1.6, alto: 0.34, zona: "nave", estilo: "placa", color: "#1f6a74" }, { texto: { es: "MANTENIMIENTO", en: "MAINTENANCE" }, sub: { es: "Con tarjeta", en: "Keycard" }, x: 31, y: 3.4, z: 8, mira: "s", ancho: 1.9, alto: 0.4, zona: "nave", estilo: "placa", color: "#2c4a86" }, { texto: { es: "REFRIGERACIÓN", en: "COOLING" }, x: 29, y: 3.1, z: 37, mira: "n", ancho: 1.8, alto: 0.32, zona: "nave", estilo: "placa", color: "#3c5a68" }, { texto: { es: "DISCOS", en: "DISKS" }, x: 46, y: 3.1, z: 13, mira: "o", ancho: 1.4, alto: 0.32, zona: "nave", estilo: "placa", color: "#3c5a68" }, { texto: { es: "JAULA", en: "CAGE" }, x: 46, y: 3.4, z: 32, mira: "o", ancho: 1.4, alto: 0.34, zona: "nave", estilo: "placa", color: "#3c5a68" },
  ],
  // Tres rayas salen de la puerta: a control, a mantenimiento y a la jaula
  rayas: [
    { puntos: [[15.2, 22], [16.2, 22], [16.2, 34], [15.2, 34]], color: RAYA_C, zona: "nave" }, { puntos: [[16.2, 21], [16.2, 9.8], [31, 9.8], [31, 8.2]], color: RAYA_M, zona: "nave" }, { puntos: [[45.8, 32], [44.9, 32], [44.9, 24.8], [20, 24.8]], color: GRIS, zona: "nave" }, { puntos: [[6.2, 22.4], [13.8, 22.4]], color: GRIS, zona: "entrada" },
  ],
  manchas: [{ tipo: "stain", x: 24, z: 13, w: 2.6, d: 1.4, zona: "nave" }, { tipo: "scorch", x: 39.5, z: 28, w: 2.2, d: 1.4, zona: "nave" }, { tipo: "puddle", x: 25, z: 40.4, w: 3, d: 1.6, zona: "frio" }, { tipo: "stain", x: 50, z: 32.6, w: 2.2, d: 1.6, zona: "jaula" }, { tipo: "crack", x: 34, z: 34.8, w: 2.4, d: 1.4, zona: "nave" }, { tipo: "scorch", x: 36.4, z: 4.9, w: 1.1, d: 1.5, zona: "mantenimiento" }],
  cofres: [{ id: "apagado", x: 43.4, z: 2.7, giro: 0, zona: "escondite" }, { id: "discos", x: 57.2, z: 9, giro: O, zona: "discos" }],

  pasos: [
    { id: "llaves", texto: { es: "Coge la tarjeta de mantenimiento, en control", en: "Take the maintenance keycard from the control room" }, en: [9.9, 1.4, 36.8] }, { id: "cizalla", texto: { es: "Busca una cizalla en mantenimiento", en: "Find bolt cutters in maintenance" }, en: [26.3, 1.4, 3] }, { id: "cadena", texto: { es: "Corta la cadena de la jaula", en: "Cut the chain on the cage" }, en: [45.6, 1.4, 32] },
    { id: "soltar", texto: { es: "Quédate junto al rehén hasta soltarlo", en: "Stay by the hostage until freed" }, en: [50.4, 1.4, 31.4] }, { id: "duelo", texto: { es: "Elimina al soldado de élite", en: "Eliminate the elite soldier" }, en: [30.5, 1.4, 24.8] }, { id: "salir", texto: { es: "Sal por el ascensor de la entrada", en: "Leave by the entrance lift" }, en: [3.2, 1.4, 16.5], salida: true },
  ],
  aparatos: [
    { id: "maestra", x: 9.9, y: 0.765, z: 36.75, mira: "s", zona: "control", usar: { es: "Coger la tarjeta de mantenimiento", en: "Take the maintenance keycard" }, al: [{ hacer: "llave", id: "maestra" }, { hacer: "paso", id: "cizalla" }], forma: "tarjeta", radio: 1.6 },
    { id: "cizalla", x: 26.3, y: 0.95, z: 2.7, mira: "s", zona: "mantenimiento", usar: { es: "Coger la cizalla", en: "Take the bolt cutters" }, al: [{ hacer: "llave", id: "cizalla" }, { hacer: "paso", id: "cadena" }], forma: "cizalla", radio: 1.9 },
    { id: "cadena", x: 45.99, y: 1.15, z: 32, mira: "o", zona: "nave", usar: { es: "Cortar la cadena (se va a oír)", en: "Cut the chain (it will be heard)" }, falta: { es: "Encadenada: hace falta una cizalla", en: "Chained shut: you need bolt cutters" }, necesita: ["cizalla"], al: [{ hacer: "abrir", puerta: "jaula" }, { hacer: "sonido", id: "golpe" }, { hacer: "ruido", en: [45, 0, 32], r: 70 }, { hacer: "paso", id: "soltar" }], forma: "cadena", radio: 1.9 },
    { id: "soltar", x: 50.4, y: 1, z: 31.4, mira: "o", zona: "jaula", usar: { es: "Soltarle las ataduras", en: "Untie the hostage" }, al: [{ hacer: "marca", id: "copia" }], forma: "nada", radio: 2 },
    { id: "carro", x: 25.35, y: 1, z: 24.3, mira: "o", zona: "nave", usar: { es: "Encender el monitor (hace ruido)", en: "Turn on the monitor (it's loud)" }, repite: "rec:carro", al: [{ hacer: "reclamo", id: "carro" }], forma: "nada", radio: 1.9 }, { id: "carro2", x: 56.45, y: 1, z: 13.4, mira: "o", zona: "discos", usar: { es: "Encender el monitor (hace ruido)", en: "Turn on the monitor (it's loud)" }, repite: "rec:carro2", al: [{ hacer: "reclamo", id: "carro2" }], forma: "nada", radio: 1.9 },
    { id: "bomba", x: 23.4, y: 1, z: 41.5, mira: "n", zona: "frio", usar: { es: "Poner la bomba en marcha (hace ruido)", en: "Start the pump (it's loud)" }, repite: "rec:bomba", al: [{ hacer: "reclamo", id: "bomba" }], forma: "nada", radio: 1.8 },
    { id: "apagado", x: 37, y: 1.2, z: 4, mira: "o", zona: "mantenimiento", usar: { es: "Tirar del armario", en: "Pull the rack" }, al: [{ hacer: "abrir", puerta: "apagado" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.7 },
    { id: "cabina", x: 58, y: 1.5, z: 16.05, mira: "o", zona: "discos", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin2", x: 13.98, y: 1.5, z: 37, mira: "o", zona: "control", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  mantener: { x: 50.4, y: 0, z: 31.4, radio: 2.4, dura: 7, olas: [], al: [{ hacer: "marca", id: "libre" }, { hacer: "cumple", tipo: "rescue" }, { hacer: "corriente" }, { hacer: "duelo" }, { hacer: "paso", id: "duelo" }] },

  encuentros: [{ id: "elite", zona: "nave", puesto: true, tropa: [{ tipo: "cyberelite", x: 44.6, z: 12, mira: "n" }], al: [{ hacer: "cumple", tipo: "eliminate" }, { hacer: "marca", id: "cazado" }, { hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] }],
  disparadores: [
    { id: "inicio", x0: 1.8, z0: 20.8, x1: 5.2, z1: 24.2, al: [{ hacer: "paso", id: "llaves" }] }, { id: "dentro", x0: 7.4, z0: 13, x1: 14, z1: 27, al: [{ hacer: "marca", id: "dentro" }] },
    { id: "salida", x0: 1.8, z0: 14.8, x1: 5, z1: 18, necesita: ["cazado"], al: [{ hacer: "ganar" }] },
  ],
};
