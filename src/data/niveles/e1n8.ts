// Etapa 1 · Nivel 8. La residencia del personal: un salón de dos alturas, y alrededor, en dos plantas, todo lo que hace falta para
// vivir aquí abajo. Está vacía menos por uno. No se le puede matar de primeras: ronda, oye las puertas, las carreras y los tiros,
// mira donde ha oído algo y, si te ve meterte en un ropero, lo abre. Se le distrae con una televisión o una lavadora. Hay que
// encontrar cómo llegar a la 109, cortar la cadena (y se entera) y soltar a quien está dentro. Entonces se va la luz y ya no huye.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const;
const CALIDA = 0xffc68a, AMBAR = 0xffa850, BLANCA = 0xf4ecd8, FRIA = 0xd2e6f4, LUNA = 0x7c9cd8, VERDE = 0x7fe0a0, ROJA = 0xff4a32;
const A = 3.6, BURDEOS = 0x5e2c28, BEIGE = 0xb9a98c, OLIVA = 0x4c5240, CREMA = 0xc6b99c;
type L = Nivel["lamparas"][number]; type M = Nivel["muebles"][number]; type P = Nivel["puertas"][number]; type Le = Nivel["letreros"][number];

/** Habitaciones: zona, número, esquina (x0, z0) y si la puerta da al sur (ala norte) o al norte. */
const CUARTOS = [["h1", "101", 12, 3, true], ["h2", "102", 22, 3, true], ["h3", "103", 28, 3, true], ["h5", "105", 40, 3, true], ["h6", "106", 12, 37, false], ["h7", "107", 23, 37, false], ["h8", "108", 33, 37, false]] as const;
const puertaCuarto = (id: string, x: number, z: number, y = A): P => ({ id, x, z, y, ancho: 1.8, alto: 2.4, eje: "x", zona: id, aspecto: "cuarto" }), alLado = (id: string, x: number, z: number, zona: string, y = A): P => ({ id, x, z, y, ancho: 1.8, alto: 2.4, eje: "z", zona, aspecto: "cuarto" });
const placa = (n: string, x: number, z: number, mira: "n" | "s"): Le => ({ texto: { es: n, en: n }, x, y: 5.35, z, mira, ancho: 0.42, alto: 0.24, zona: mira === "s" ? "galn" : "gals", estilo: "placa", color: "#3a2a22", fuerte: true });

export const E1N8: Nivel = {
  id: "e1-l8", ancho: 66, fondo: 48,
  // Abajo: i/x ascensores · p portal · s salón · k conserjería · l lavandería · r lectura · m mantenimiento · c comedor · o cocina · e escalera de servicio.
  // Arriba: g y G galerías · w y h pasillos · y pasillo de servicio · 1 a 9 habitaciones (la 4, tapiada) · t lencería · B y V baños.
  plantas: [
    [
      "..................................................................",
      "..................................................................",
      "..................................................................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrrNmmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrrNmmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      "................rrrrrrrrrrrrrrr.mmmmmmmmm.........................",
      ".......................QQ..........NN.............................",
      "................sssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "................sssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "................sssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "................sssssssssssssssssssssssss.cccccccccccccccccFfff...",
      "......ppppppppp.sssssssssssssssssssssssss.cccccccccccccccccFfff...",
      "..xxxXpppppppppvsssssssssssssssssssssssssCccccccccccccccccc.fff...",
      "..xxxXpppppppppvsssssssssssssssssssssssssCccccccccccccccccc.fff...",
      "..xxxXpppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "......pppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "......pppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.fff...",
      "..iiiIpppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.eee...",
      "..iiiIpppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.eee...",
      "..iiiIpppppppppvsssssssssssssssssssssssss.ccccccccccccccccc.eee...",
      "......pppppppppvsssssssssssssssssssssssss....OO.............eee...",
      "......ppppppppp.sssssssssssssssssssssssss.ooooooooooooooooo.eee...",
      ".......KKKK.DD..sssssssssssssssssssssssss.ooooooooooooooooo.eee...",
      "......kkkkkkkkk.sssssssssssssssssssssssss.ooooooooooooooooo.eee...",
      "......kkkkkkkkk.sssssssssssssssssssssssss.ooooooooooooooooo.eee...",
      "......kkkkkkkkk.sssssssssssssssssssssssss.oooooooooooooooooFeee...",
      "......kkkkkkkkk....LL.....................oooooooooooooooooFeee...",
      "......kkkkkkkkk.lllllll...................ooooooooooooooooo.eee...",
      "......kkkkkkkkk.lllllll...................ooooooooooooooooo.eee...",
      "......kkkkkkkkk.lllllll...................ooooooooooooooooo.eee...",
      "........DD......lllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "......lllllllllllllllll...........................................",
      "..................................................................",
      "..................................................................",
    ],
    [
      "..................................................................",
      "..................................................................",
      "..................................................................",
      "............11111.....22222.33333.44444.55555.....................",
      "............11111.BBB.22222.33333.44444.55555.....................",
      "............11111zBBBz22222.33333.44444455555.....................",
      "............11111zBBBz22222.33333.44444455555.....................",
      "............11111.BBB.22222.33333.44444.55555.....................",
      "............11111.BBB.22222.33333.44444.55555.....................",
      "............11111.....22222.33333.44444.55555.....................",
      ".............aa........bb....nn..........dd.......................",
      "............ggggggggggggggggggggggggggggggggg.....................",
      "............ggggggggggggggggggggggggggggggggg.....................",
      "............ggggggggggggggggggggggggggggggggg.....................",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhhyyyyyyyyyyyyyyYEEE...",
      "............www...........................hhhyyyyyyyyyyyyyyYEEE...",
      "............www...........................hhhyyyyyyyyyyyyyy.EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh...............EEE...",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............www...........................hhh.....................",
      "............GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...................",
      "............GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...................",
      "............GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG...................",
      ".............uu....TT...jj........kk......qq......................",
      "............66666.tttt.77777.....88888..9999999...................",
      "............66666.tttt.77777.VVV.88888..9999999...................",
      "............66666.tttt.77777.VVV.88888..9999999...................",
      "............66666.tttt.77777ZVVVZ88888..9999999...................",
      "............66666.tttt.77777ZVVVZ88888..9999999...................",
      "............66666.tttt.77777.VVV.88888..9999999...................",
      "............66666.tttt.77777.VVV.88888..9999999...................",
      "..................................................................",
      "..................................................................",
      "..................................................................",
      "..................................................................",
    ],
  ],
  leyenda: {
    i: { zona: "ascensor", suelo: 0, techo: 2.8 }, I: { zona: "ascensor", suelo: 0, techo: 2.6 }, x: { zona: "salida", suelo: 0, techo: 2.8 }, X: { zona: "salida", suelo: 0, techo: 2.6 }, p: { zona: "portal", suelo: 0, techo: 3.2 }, v: { zona: "portal", suelo: 0, techo: 2.8 }, s: { zona: "salon", suelo: 0, techo: 7.4 },
    K: { zona: "conserjeria", suelo: 1, techo: 2.6 }, D: { zona: "conserjeria", suelo: 0, techo: 2.4 }, k: { zona: "conserjeria", suelo: 0, techo: 2.9 }, l: { zona: "lavanderia", suelo: 0, techo: 3 }, L: { zona: "lavanderia", suelo: 0, techo: 2.4 }, r: { zona: "lectura", suelo: 0, techo: 3.2 }, Q: { zona: "lectura", suelo: 0, techo: 2.4 }, m: { zona: "mantenimiento", suelo: 0, techo: 3 }, N: { zona: "mantenimiento", suelo: 0, techo: 2.4 },
    c: { zona: "comedor", suelo: 0, techo: 3.2 }, C: { zona: "comedor", suelo: 0, techo: 2.4 }, o: { zona: "cocina", suelo: 0, techo: 3.2 }, O: { zona: "cocina", suelo: 0, techo: 2.4 }, e: { zona: "escalera", suelo: 0, techo: 7.2 }, f: { zona: "escalera", suelo: 0, techo: 3.2 }, F: { zona: "escalera", suelo: 0, techo: 2.4 }, E: { zona: "escalera", suelo: A, techo: 7.2 },
    g: { zona: "galn", suelo: A, techo: 6.8 }, G: { zona: "gals", suelo: A, techo: 6.8 }, w: { zona: "oeste", suelo: A, techo: 6.4 }, h: { zona: "este", suelo: A, techo: 6.4 }, y: { zona: "pasillo", suelo: A, techo: 6.4 }, Y: { zona: "pasillo", suelo: A, techo: 6 },
    "1": { zona: "h1", suelo: A, techo: 6.4 }, a: { zona: "h1", suelo: A, techo: 6 }, "2": { zona: "h2", suelo: A, techo: 6.4 }, b: { zona: "h2", suelo: A, techo: 6 }, "3": { zona: "h3", suelo: A, techo: 6.4 }, n: { zona: "h3", suelo: A, techo: 6 }, u: { zona: "h6", suelo: A, techo: 6 }, "4": { zona: "escondite", suelo: A, techo: 6 }, "5": { zona: "h5", suelo: A, techo: 6.4 }, d: { zona: "h5", suelo: A, techo: 6 },
    "6": { zona: "h6", suelo: A, techo: 6.4 }, "7": { zona: "h7", suelo: A, techo: 6.4 }, j: { zona: "h7", suelo: A, techo: 6 }, "8": { zona: "h8", suelo: A, techo: 6.4 }, "9": { zona: "h9", suelo: A, techo: 6.4 }, q: { zona: "h9", suelo: A, techo: 6 }, t: { zona: "lenceria", suelo: A, techo: 6.4 }, T: { zona: "lenceria", suelo: A, techo: 6 },
    B: { zona: "b1", suelo: A, techo: 6.2 }, z: { zona: "b1", suelo: A, techo: 6 }, V: { zona: "b2", suelo: A, techo: 6.2 }, Z: { zona: "b2", suelo: A, techo: 6 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "moqueta", cielo: "placas", tintes: { piso: 0x4a2a28 }, ambiente: [[0.24, 0.22, 0.18], [0.155, 0.155, 0.171]] }, salida: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "moqueta", cielo: "placas", tintes: { piso: 0x4a2a28 }, ambiente: [[0.22, 0.22, 0.19], [0.24, 0.26, 0.22]] },
    portal: { nombre: { es: "Portal", en: "Lobby" }, muro: "madera", piso: "terrazo", cielo: "placas", tintes: { muro: [0x6a4a34, 0x8a6a4c], piso: 0x7a7266, cielo: 0x9c947e }, ambiente: [[0.19, 0.165, 0.13], [0.093, 0.101, 0.116]] },
    salon: { nombre: { es: "Salón", en: "Lounge" }, muro: "madera", piso: "moqueta", cielo: "vidriera", tintes: { muro: [0x6a4632, 0x7c5c42], piso: 0x2f4c4a, cielo: 0x46546a }, ambiente: [[0.13, 0.12, 0.115], [0.078, 0.096, 0.147]] },
    conserjeria: { nombre: { es: "Conserjería", en: "Porter's office" }, muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [OLIVA, CREMA], piso: 0x7c6a50 }, ambiente: [[0.2, 0.18, 0.14], [0.093, 0.096, 0.109]] },
    lavanderia: { nombre: { es: "Lavandería", en: "Laundry" }, muro: "alicatado", piso: "vinilo", cielo: "losa", tintes: { muro: [0x7fa09a, 0xc4cabc], piso: 0x7d857e, cielo: 0x8a8c84 }, ambiente: [[0.2, 0.22, 0.21], [0.085, 0.101, 0.124]] },
    lectura: { nombre: { es: "Sala de lectura", en: "Reading room" }, muro: "madera", piso: "moqueta", cielo: "placas", tintes: { muro: [0x54382a, 0x6c4c36], piso: 0x5a2c28, cielo: 0x8c8068 }, ambiente: [[0.15, 0.125, 0.095], [0.078, 0.081, 0.101]] },
    mantenimiento: { nombre: { es: "Mantenimiento", en: "Maintenance" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x8a8476, 0x9a9484], piso: 0x68665e, cielo: 0x7a766c }, ambiente: [[0.18, 0.175, 0.155], [0.093, 0.096, 0.109]] },
    comedor: { nombre: { es: "Comedor", en: "Canteen" }, muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x3e5a50, 0xc2b694], piso: 0x86725a }, ambiente: [[0.18, 0.17, 0.14], [0.085, 0.093, 0.116]] },
    cocina: { nombre: { es: "Cocina", en: "Kitchen" }, muro: "alicatado", piso: "vinilo", cielo: "placas", tintes: { muro: [0xb8bcb0, 0xc8c8ba], piso: 0x707670 }, ambiente: [[0.22, 0.23, 0.22], [0.093, 0.102, 0.116]] },
    escalera: { nombre: { es: "Escalera de servicio", en: "Service stairs" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x7c7a70, 0xa09c8c], piso: 0x64625a, cielo: 0x86827a }, ambiente: [[0.16, 0.16, 0.145], [0.109, 0.093, 0.085]] },
    ...Object.fromEntries((["galn", "gals"] as const).map((z) => [z, { nombre: { es: "Galería", en: "Gallery" }, muro: "yeso" as const, piso: "moqueta" as const, cielo: "placas" as const, tintes: { muro: [BURDEOS, BEIGE] as [number, number], piso: 0x2f4c4a, cielo: 0x8a806c }, ambiente: [[0.15, 0.13, 0.105], [0.078, 0.087, 0.124]] as const }])),
    ...Object.fromEntries((["oeste", "este", "pasillo"] as const).map((z) => [z, { nombre: { es: "Pasillo", en: "Corridor" }, muro: "yeso" as const, piso: "moqueta" as const, cielo: "placas" as const, tintes: { muro: [BURDEOS, BEIGE] as [number, number], piso: 0x2f4c4a, cielo: 0x8a806c }, ambiente: [[0.13, 0.112, 0.09], [0.07, 0.078, 0.105]] as const }])),
    ...Object.fromEntries(CUARTOS.map(([z, n], i) => [z, { nombre: { es: `Habitación ${n}`, en: `Room ${n}` }, muro: "yeso" as const, piso: i % 3 === 1 ? "vinilo" as const : "moqueta" as const, cielo: "placas" as const, tintes: { muro: [[0x5a4638, 0x40524e, 0x6a5a3a, 0x4a3c4a][i % 4], [0xb8a88c, 0xa9ab98, 0xbcae8a, 0xac9c94][i % 4]] as [number, number], piso: [0x5c4a3a, 0x7a6248, 0x3e4a48][i % 3] }, ambiente: [[0.13, 0.118, 0.1], [0.07, 0.081, 0.112]] as const }])),
    escondite: { nombre: { es: "Habitación 104", en: "Room 104" }, muro: "yeso", piso: "moqueta", cielo: "placas", tintes: { muro: [0x3c3a34, 0x8c8672], piso: 0x4a4238 }, ambiente: [[0.13, 0.105, 0.075], [0.13, 0.105, 0.075]] },
    h9: { nombre: { es: "Habitación 109", en: "Room 109" }, muro: "yeso", piso: "moqueta", cielo: "placas", tintes: { muro: [0x4a3834, 0xa89a84], piso: 0x50423a }, ambiente: [[0.13, 0.118, 0.1], [0.085, 0.096, 0.132]] },
    lenceria: { nombre: { es: "Lencería", en: "Linen room" }, muro: "madera", piso: "vinilo", cielo: "placas", tintes: { muro: [0x86684a, 0xa08462], piso: 0x8a7a60 }, ambiente: [[0.24, 0.205, 0.155], [0.24, 0.205, 0.155]] },
    ...Object.fromEntries((["b1", "b2"] as const).map((z) => [z, { nombre: { es: "Baño", en: "Bathroom" }, muro: "alicatado" as const, piso: "vinilo" as const, cielo: "placas" as const, tintes: { muro: [0x5e7c82, 0xc6cabe] as [number, number], piso: 0x8a9290 }, ambiente: [[0.2, 0.22, 0.22], [0.078, 0.093, 0.124]] as const }])),
  } as Nivel["zonas"],
  inicio: { x: 3, z: 25.5, mira: "e" }, niebla: { color: 0x0c0d12, cerca: 22, lejos: 80 }, foco: [43.5, 40], contrarreloj: 600,
  llaves: { maestra: { es: "llave maestra", en: "master key" }, cizalla: { es: "cizalla", en: "bolt cutters" } },

  caza: {
    encuentro: "elite", desde: "dentro", vel: [2, 3.3, 4.3], cura: 20, aguanta: 0.4,
    puntos: [[14, A, 12.5], [28.5, A, 12.5], [43.4, A, 12.5], [43.4, A, 24], [28.5, A, 34.5], [14, A, 34.5], [13.4, A, 23], [53, A, 20.5], [24.6, A, 7], [30.6, A, 7.6], [42, A, 7.6], [14, A, 7.6], [14, A, 40], [25.6, A, 40], [35, A, 40], [10.5, 0, 23.5], [21, 0, 28], [31, 0, 17.5], [37, 0, 24], [23.5, 0, 9], [18.4, 0, 9], [36, 0, 9.4], [11, 0, 33.4], [18.6, 0, 36.4], [10, 0, 42], [47, 0, 20.5], [55, 0, 20.5], [51, 0, 32.5], [60.6, 0, 27]],
    refugios: [[61.4, A, 15.4], [8, 0, 43], [18, 0, 5.4], [13.4, A, 29]],
  },
  reclamos: [
    { id: "tele", tipo: "tele", x: 27, y: 0, z: 32.72, mira: "n", zona: "salon", r: 38, dura: 16 }, { id: "tele2", tipo: "tele", x: 25.9, y: A, z: 3.3, mira: "s", zona: "h2", r: 26, dura: 16 }, { id: "lavadora", tipo: "lavadora", x: 11.7, y: 0, z: 45.6, mira: "n", zona: "lavanderia", r: 34, dura: 20 },
  ],
  rehen: { tipo: "medic", x: 44.6, y: A, z: 41.4, mira: "n", zona: "h9", libre: "libre", hasta: [3.2, 0, 20.4] },

  escaleras: [{ x: 18, z: 19.4, y0: 0, y1: A, ancho: 2, sube: "n", zona: "salon", madera: true }, { x: 38, z: 27.6, y0: 0, y1: A, ancho: 2, sube: "s", zona: "salon", madera: true }, { x: 62.1, z: 29.4, y0: 0, y1: A, ancho: 1.6, sube: "n", zona: "escalera" }],
  pasarelas: [],
  barandas: [{ x0: 16, z0: 14, x1: 17, z1: 14, y: A, zona: "galn", madera: true }, { x0: 19, z0: 14, x1: 41, z1: 14, y: A, zona: "galn", madera: true }, { x0: 16, z0: 33, x1: 37, z1: 33, y: A, zona: "gals", madera: true }, { x0: 39, z0: 33, x1: 41, z1: 33, y: A, zona: "gals", madera: true }, { x0: 60, z0: 24, x1: 61.3, z1: 24, y: A, zona: "escalera" }],
  ventanas: [{ eje: "x", en: 15.5, a: 19, b: 22, y0: 0, y1: 2.8, zona: "portal" }, { eje: "x", en: 15.5, a: 24, b: 28, y0: 0, y1: 2.8, zona: "portal" }, { eje: "z", en: 29.5, a: 7, b: 11, y0: 1, y1: 2.6, zona: "conserjeria" }],

  puertas: [
    { id: "ascensor", x: 5.5, z: 25.5, y: 0, ancho: 3, alto: 2.6, eje: "z", zona: "ascensor", tipo: "ascensor" }, { id: "salida", x: 5.5, z: 20.5, y: 0, ancho: 3, alto: 2.6, eje: "z", zona: "salida", tipo: "ascensor", cierre: "guion" },
    { id: "cristal", x: 15.5, z: 23, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "portal", tipo: "cristal" }, { id: "conserje", x: 13, z: 29.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "conserjeria", aspecto: "cuarto", cierre: "otroLado", desde: "s" }, { id: "trastienda", x: 9, z: 37.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "conserjeria", aspecto: "cuarto" },
    { id: "lavanderia", x: 20, z: 33.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "lavanderia", aspecto: "cuarto" }, { id: "lectura", x: 24, z: 13.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "lectura", aspecto: "cuarto" }, { id: "mantenimiento", x: 36, z: 13.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "mantenimiento", cierre: "llave", llave: "maestra" }, { id: "trasera", x: 31.5, z: 8, y: 0, ancho: 1.8, alto: 2.4, eje: "z", zona: "mantenimiento", cierre: "otroLado", desde: "e" },
    { id: "comedor", x: 41.5, z: 20, y: 0, ancho: 1.8, alto: 2.4, eje: "z", zona: "comedor", aspecto: "cuarto" }, { id: "cocina", x: 46, z: 27.5, y: 0, ancho: 1.8, alto: 2.4, eje: "x", zona: "cocina" }, { id: "servicio1", x: 59.5, z: 18, y: 0, ancho: 1.8, alto: 2.4, eje: "z", zona: "escalera" }, { id: "servicio2", x: 59.5, z: 33, y: 0, ancho: 1.8, alto: 2.4, eje: "z", zona: "escalera" }, { id: "servicio3", x: 59.5, z: 20, y: A, ancho: 1.8, alto: 2.4, eje: "z", zona: "pasillo" },
    puertaCuarto("h1", 14, 10.5), puertaCuarto("h2", 24, 10.5), puertaCuarto("h3", 30, 10.5), puertaCuarto("h5", 42, 10.5), puertaCuarto("h6", 14, 36.5), puertaCuarto("h7", 25, 36.5), puertaCuarto("h8", 35, 36.5), { ...puertaCuarto("lenceria", 20, 36.5), refugio: true }, { ...puertaCuarto("h9", 43, 36.5), cierre: "guion" },
    alLado("b1o", 17.5, 6, "b1"), alLado("b1e", 21.5, 6, "b1"), alLado("b2o", 28.5, 41, "b2"), alLado("b2e", 32.5, 41, "b2"), { id: "secreta", x: 39.5, z: 6, y: A, ancho: 1.9, alto: 2.3, eje: "z", zona: "h5", tipo: "panel", aspecto: "libreria", cierre: "guion", desde: "e" },
  ],

  lamparas: [
    { tipo: "slab", x: 3.4, y: 2.8, z: 25.5, zona: "ascensor", largo: 1.6, color: CALIDA, k: 0.7, de: S }, { tipo: "slab", x: 3.4, y: 2.8, z: 20.5, zona: "salida", largo: 1.6, color: VERDE, k: 0.9, de: S },
    // Portal: dos plafones y los apliques de los ascensores
    { tipo: "slab", x: 10.5, y: 3.2, z: 21, zona: "portal", largo: 2.4, color: CALIDA, k: 1.2, de: EM }, { tipo: "slab", x: 10.5, y: 3.2, z: 26, zona: "portal", largo: 2.4, color: CALIDA, k: 1.2, de: EM }, { tipo: "bulkhead", x: 6.04, y: 2.9, z: 20.5, zona: "portal", giro: E, color: VERDE, k: 0.7, de: S },
    // Salón: la claraboya, lámparas bajas que cuelgan sobre cada corro y apliques bajo las galerías
    ...[18.5, 27.5].map((z): L => ({ tipo: "bar", x: 28.5, y: 5.6, z, zona: "salon", largo: 16, color: LUNA, k: 5, oculta: true, alcance: 16, de: S })), { tipo: "pendant", x: 33.5, y: 7.4, z: 20, zona: "salon", cuelga: 4.7, color: CALIDA, k: 2, de: EM }, { tipo: "pendant", x: 31.5, y: 7.4, z: 20, zona: "salon", cuelga: 4.7, color: CALIDA, k: 2, de: EM }, { tipo: "pendant", x: 26, y: 7.4, z: 28, zona: "salon", cuelga: 4.4, color: CALIDA, k: 2.8, de: EM }, { tipo: "pendant", x: 21, y: 7.4, z: 23, zona: "salon", cuelga: 4.4, color: CALIDA, k: 2.8, de: EM },
    ...[22, 27, 32, 39].map((x): L => ({ tipo: "sconce", x, y: 2.3, z: 14.04, zona: "salon", giro: 0, color: AMBAR, k: 0.6, de: EM })), ...[23, 31, 35].map((x): L => ({ tipo: "sconce", x, y: 2.3, z: 32.96, zona: "salon", giro: N, color: AMBAR, k: 0.6, de: EM })), ...[17, 29].map((z): L => ({ tipo: "sconce", x: 40.96, y: 2.3, z, zona: "salon", giro: O, color: AMBAR, k: 0.6, de: EM })),
    ...([[34.7, 6.2, 11.04, "galn", 0], [30, 6.3, 35.96, "gals", N], [22.6, 2.9, 32.96, "salon", N], [31, 2.9, 14.04, "salon", 0]] as const).map(([x, y, z, zona, giro]): L => ({ tipo: "bulkhead", x, y, z, zona, giro, color: ROJA, k: 0.8 })),
    { tipo: "tubes", x: 9, y: 2.9, z: 33, zona: "conserjeria", largo: 1.8, color: BLANCA, k: 0.9, de: EM }, { tipo: "sconce", x: 13, y: 2.15, z: 36.96, zona: "conserjeria", giro: N, color: AMBAR, k: 0.5, de: S },
    ...[[9.5, 41.5], [18.5, 41.5], [19.5, 35.6]].map(([x, z], i): L => ({ tipo: "tubes", x, y: 3, z, zona: "lavanderia", largo: 2.4, color: FRIA, k: 1.05, de: EM, ...(i === 1 ? { estado: "flick" as const } : {}) })),
    { tipo: "pendant", x: 20, y: 3.2, z: 7, zona: "lectura", cuelga: 0.9, color: CALIDA, k: 1.1, de: EM }, { tipo: "pendant", x: 26.4, y: 3.2, z: 7, zona: "lectura", cuelga: 0.9, color: CALIDA, k: 1.1, de: EM }, { tipo: "sconce", x: 23, y: 2.3, z: 3.04, zona: "lectura", giro: 0, color: AMBAR, k: 0.5, de: EM },
    { tipo: "cage", x: 36, y: 3, z: 5.6, zona: "mantenimiento", largo: 1.2, color: BLANCA, k: 1.3, de: S }, { tipo: "cage", x: 36, y: 3, z: 10.4, zona: "mantenimiento", largo: 1.2, color: BLANCA, k: 1, de: EM },
    ...[46, 50.5, 55].map((x): L => ({ tipo: "pendant", x, y: 3.2, z: 17.6, zona: "comedor", cuelga: 0.8, color: CALIDA, k: 1, de: EM })), ...[46, 50.5, 55].map((x, i): L => ({ tipo: "pendant", x, y: 3.2, z: 22.8, zona: "comedor", cuelga: 0.8, color: CALIDA, k: 1, de: EM, ...(i === 1 ? { estado: "dead" as const } : {}) })),
    ...[46, 54].map((x): L => ({ tipo: "louver", x, y: 3.2, z: 32, zona: "cocina", largo: 2.4, color: FRIA, k: 1.3, de: EM })), { tipo: "bulkhead", x: 61, y: 6.4, z: 14.04, zona: "escalera", giro: 0, color: ROJA, k: 0.9, de: S }, { tipo: "bulkhead", x: 61, y: 2.7, z: 36.96, zona: "escalera", giro: N, color: BLANCA, k: 1.2, de: EM }, { tipo: "bulkhead", x: 60.04, y: 5.4, z: 30, zona: "escalera", giro: E, color: BLANCA, k: 1, de: EM }, { tipo: "bulkhead", x: 60.04, y: 2.6, z: 21.4, zona: "escalera", giro: E, color: ROJA, k: 0.6, de: S },
    // Galerías y pasillos: un aplique entre puerta y puerta
    ...[18.5, 27, 33, 39.4].map((x): L => ({ tipo: "sconce", x, y: 5.7, z: 11.04, zona: "galn", giro: 0, color: AMBAR, k: 0.75, alcance: 9, de: EM })), ...[17.5, 22, 31, 39].map((x): L => ({ tipo: "sconce", x, y: 5.7, z: 35.96, zona: "gals", giro: N, color: AMBAR, k: 0.75, alcance: 9, de: EM })),
    ...[18, 28].map((z): L => ({ tipo: "sconce", x: 12.04, y: 5.6, z, zona: "oeste", giro: E, color: AMBAR, k: 0.6, de: EM })), ...[16, 28].map((z): L => ({ tipo: "sconce", x: 44.96, y: 5.6, z, zona: "este", giro: O, color: AMBAR, k: 0.6, de: EM })), ...[48.5, 55].map((x): L => ({ tipo: "sconce", x, y: 5.6, z: 19.04, zona: "pasillo", giro: 0, color: AMBAR, k: 0.6, de: EM })),
    // Habitaciones: una lámpara de techo; en unas está encendida y en otras no
    ...CUARTOS.flatMap(([z, , x, z0], i): L[] => (i === 2 || i === 4 ? [{ tipo: "sconce", x: x + (i === 2 ? 4.96 : 0.04), y: 4.9, z: z0 + 3, zona: z, giro: i === 2 ? O : E, color: AMBAR, k: 0.7, de: EM }] : [{ tipo: "slab", x: x + 2.5, y: 6.4, z: z0 + 3.5, zona: z, largo: 1.1, color: CALIDA, k: 0.85, de: EM, ...(i === 6 ? { estado: "flick" as const } : {}) }])),
    { tipo: "slab", x: 19.5, y: 6.2, z: 6.5, zona: "b1", largo: 0.9, color: FRIA, k: 0.9, de: EM }, { tipo: "slab", x: 30.5, y: 6.2, z: 41, zona: "b2", largo: 0.9, color: FRIA, k: 0.9, de: EM }, { tipo: "pendant", x: 20, y: 6.4, z: 40.4, zona: "lenceria", cuelga: 0.7, color: CALIDA, k: 1.3, de: S }, { tipo: "pendant", x: 36, y: 6.4, z: 6, zona: "escondite", cuelga: 0.8, color: AMBAR, k: 1.2, de: S },
    { tipo: "sconce", x: 46.96, y: 5.5, z: 40, zona: "h9", giro: O, color: AMBAR, k: 1, de: EM }, { tipo: "sconce", x: 40.04, y: 5.5, z: 41, zona: "h9", giro: E, color: LUNA, k: 0.5, de: S },
    { tipo: "bar", x: 13, y: 6, z: 20, zona: "oeste", largo: 6, color: LUNA, k: 0.5, oculta: true },
  ],

  muebles: [
    // Portal
    { id: "sofa", x: 13.9, z: 26.6, giro: O, zona: "portal" }, { id: "jardinera", x: 13.6, z: 19.2, zona: "portal" }, { id: "armarioFrio", x: 10, z: 18.3, zona: "portal" },
    // Salón: billar al fondo, el corro de la televisión, otro junto a la entrada y la barra
    { id: "billar", x: 32.5, z: 20, zona: "salon" }, { id: "tele", x: 27, z: 32.7, giro: N, zona: "salon" }, { id: "sofa", x: 27, z: 28.6, zona: "salon" }, { id: "sofa", x: 24, z: 30.2, giro: E, zona: "salon" }, { id: "mesaComer", x: 21.4, z: 23, zona: "salon", variante: 1 }, { id: "sofa", x: 22, z: 26, giro: N, zona: "salon" }, { id: "jardinera", x: 17, z: 30.6, zona: "salon" }, { id: "jardinera", x: 40, z: 15, zona: "salon" }, { id: "jardinera", x: 34.6, z: 31.8, zona: "salon" }, { id: "libreria", x: 27.4, z: 14.4, zona: "salon" }, { id: "ropero", x: 30.8, z: 14.55, zona: "salon" }, { id: "ropero", x: 40.45, z: 25, giro: O, zona: "salon" }, { id: "radiador", x: 40.8, z: 22.4, giro: O, zona: "salon" },
    { id: "alfombra", x: 27, z: 30.4, zona: "salon", blando: true }, { id: "alfombra", x: 32.5, z: 20, zona: "salon", blando: true }, { id: "alfombra", x: 21.4, z: 23, giro: E, zona: "salon", blando: true }, { id: "alfombra", x: 19.6, z: 7.6, giro: E, zona: "lectura", blando: true }, { id: "alfombra", x: 26.4, z: 7, zona: "lectura", blando: true },
    ...([[24, 1.7, 32.98, N, "salon", 1], [31, 1.7, 32.98, N, "salon", 0], [16.02, 1.7, 16.6, E, "salon", 1], [40.98, 1.8, 17.4, O, "salon", 1], [13.2, 1.7, 18.02, 0, "portal", 0], [9.8, 1.8, 36.98, N, "conserjeria", 1], [50.6, 1.9, 14.02, 0, "comedor", 0], [57, 1.8, 14.02, 0, "comedor", 1], [12.02, 5.3, 21, E, "oeste", 0], [44.98, 5.3, 24.6, O, "este", 1], [51.6, 5.3, 19.02, 0, "pasillo", 0], [16.9, 5.3, 11.02, 0, "galn", 0], [40.4, 5.3, 35.98, N, "gals", 1]] as const).map(([x, y, z, giro, zona, variante]): M => ({ id: "laminas", x, y, z, giro, zona, variante, blando: true })),
    // Conserjería: el mostrador bajo el cristal, el tablero de llaves enfrente
    { id: "escritorio", x: 9, z: 30.45, giro: N, zona: "conserjeria" }, { id: "silla", x: 9.2, z: 31.5, giro: 0.3, zona: "conserjeria" }, { id: "llavero", x: 6.02, y: 1.5, z: 33.4, giro: E, zona: "conserjeria", blando: true }, { id: "archivador", x: 6.45, z: 35.6, giro: E, zona: "conserjeria" }, { id: "ropero", x: 14.45, z: 33.4, giro: O, zona: "conserjeria" }, { id: "camaCuarto", x: 12.4, z: 35.9, giro: E, zona: "conserjeria", variante: 1 }, { id: "radiador", x: 6.2, z: 31.4, giro: E, zona: "conserjeria" },
    // Lavandería
    ...[8.1, 9, 9.9, 10.8, 11.7].map((x, i): M => ({ id: "lavadora", x, z: 45.6, giro: N, zona: "lavanderia", variante: i % 2 ? 0 : 1 })), { id: "balda", x: 6.3, z: 41, giro: E, zona: "lavanderia" }, { id: "lavabo", x: 14.4, z: 45.7, giro: N, zona: "lavanderia" }, { id: "ropero", x: 18.4, z: 45.45, giro: N, zona: "lavanderia" }, { id: "cajas", x: 22.3, z: 40, zona: "lavanderia" }, { id: "mesaComer", x: 14.5, z: 41.6, zona: "lavanderia" }, { id: "caldera", x: 21.8, z: 44.2, giro: O, zona: "lavanderia" },
    // Lectura
    ...[17.6, 19.8, 26.4, 28.6].map((x): M => ({ id: "libreria", x, z: 3.35, zona: "lectura" })), { id: "libreria", x: 16.35, z: 6, giro: E, zona: "lectura" }, { id: "libreria", x: 16.35, z: 10.4, giro: E, zona: "lectura" }, { id: "libreria", x: 22.4, z: 8.6, giro: E, zona: "lectura" }, { id: "sofa", x: 19.8, z: 9.6, giro: N, zona: "lectura" }, { id: "mesaComer", x: 26.4, z: 7, zona: "lectura", variante: 1 }, { id: "ropero", x: 28.4, z: 12.45, giro: N, zona: "lectura" }, { id: "radiador", x: 23, z: 3.2, zona: "lectura" },
    // Mantenimiento
    { id: "mesaEmpalme", x: 36, z: 3.9, zona: "mantenimiento" }, { id: "balda", variante: 1, x: 40.6, z: 6, giro: O, zona: "mantenimiento" }, { id: "balda", variante: 1, x: 40.6, z: 9.4, giro: O, zona: "mantenimiento" }, { id: "cajas", x: 33, z: 11.6, zona: "mantenimiento" }, { id: "ropero", x: 32.55, z: 5, giro: E, zona: "mantenimiento" }, { id: "compresor", x: 39.6, z: 11.8, zona: "mantenimiento" },
    // Comedor y cocina
    ...[46, 50.5, 55].flatMap((x): M[] => [17.6, 22.8].map((z, i) => ({ id: "mesaComer", x, z, zona: "comedor", variante: (x + i) % 2 > 1 ? 1 : 0 }))), { id: "barra", x: 53.4, z: 26, giro: N, zona: "comedor" }, { id: "ropero", x: 42.55, z: 24.8, giro: E, zona: "comedor" }, { id: "jardinera", x: 42.8, z: 15, zona: "comedor" }, { id: "radiador", x: 50.5, z: 14.2, zona: "comedor" },
    { id: "cocina", x: 50, z: 36.5, giro: N, zona: "cocina" }, { id: "cocina", x: 54.2, z: 36.5, giro: N, zona: "cocina" }, { id: "criobancada", x: 43.2, z: 35, giro: E, zona: "cocina" }, { id: "balda", variante: 1, x: 58.6, z: 29.6, giro: O, zona: "cocina" }, { id: "mesaComer", x: 51.4, z: 31.6, zona: "cocina" }, { id: "ropero", x: 55.4, z: 28.55, zona: "cocina" }, { id: "cajas", x: 60.8, z: 15.2, zona: "escalera" }, { id: "botiquin", x: 58.9, y: 0, z: 35, giro: O, zona: "cocina", blando: true },
    // Galerías
    { id: "jardinera", x: 12.8, z: 11.8, y: A, zona: "galn" }, { id: "jardinera", x: 46.2, z: 34.4, y: A, zona: "gals" }, { id: "radiador", x: 20, z: 11.15, y: A, zona: "galn" }, { id: "radiador", x: 28.4, z: 35.85, y: A, giro: N, zona: "gals" }, { id: "tapiada", x: 36.5, z: 11.02, y: A, zona: "galn", bateria: true, blando: true }, { id: "sofa", x: 12.6, z: 24, y: A, giro: E, zona: "oeste" }, { id: "cajas", x: 57, z: 21.4, y: A, zona: "pasillo" },
    // Habitaciones: cama, mesa y ropero; cada una a su manera
    ...CUARTOS.flatMap(([z, , x, z0, sur], i): M[] => { const f = sur ? z0 + 1.15 : z0 + 5.85, g = sur ? 0 : N, izq = i % 2 === 0, cx = izq ? x + 0.75 : x + 4.25; return [
      { id: "camaCuarto", x: cx, z: f, y: A, giro: g, zona: z, variante: i % 3 === 1 ? 1 : 0 }, { id: "alfombra", x: x + 2.5, z: z0 + (sur ? 4 : 3), y: A, giro: i % 2 ? E : 0, zona: z, variante: 1, blando: true }, { id: "laminas", x: izq ? x + 3.3 : x + 1.7, y: 5.35, z: sur ? z0 + 0.02 : z0 + 6.98, giro: g, zona: z, variante: ((i >> 1) % 2) as 0 | 1, blando: true }, ...(z === "h2" ? [] : [{ id: "escritorio" as const, x: izq ? x + 3.2 : x + 1.8, z: sur ? z0 + 0.35 : z0 + 6.65, y: A, giro: g, zona: z, variante: (i % 2) as 0 | 1 }, { id: "silla" as const, x: izq ? x + 3.1 : x + 1.9, z: sur ? z0 + 1.35 : z0 + 5.65, y: A, giro: sur ? N : 0, zona: z }]),
    ]; }),
    { id: "ropero", x: 12.55, z: 7.6, y: A, giro: E, zona: "h1" }, { id: "ropero", x: 22.55, z: 3.9 + 4.4, y: A, giro: E, zona: "h2" }, { id: "tele", x: 25.9, z: 3.32, y: A, zona: "h2" }, { id: "ropero", x: 32.45, z: 7.6, y: A, giro: O, zona: "h3" }, { id: "ropero", x: 44.45, z: 7.6, y: A, giro: O, zona: "h5" }, { id: "ropero", x: 16.45, z: 39.4, y: A, giro: O, zona: "h6" }, { id: "ropero", x: 23.55, z: 39, y: A, giro: E, zona: "h7" }, { id: "ropero", x: 37.45, z: 39.4, y: A, giro: O, zona: "h8" },
    { id: "lavabo", x: 19.5, z: 4.3, y: A, zona: "b1" }, { id: "ducha", x: 19.6, z: 8.5, y: A, giro: N, zona: "b1" }, { id: "lavabo", x: 30.5, z: 38.3, y: A, zona: "b2" }, { id: "ducha", x: 30.6, z: 43.5, y: A, giro: N, zona: "b2" },
    { id: "balda", x: 18.3, z: 39, y: A, giro: E, zona: "lenceria" }, { id: "balda", x: 18.3, z: 42, y: A, giro: E, zona: "lenceria" }, { id: "manta", x: 21, z: 42.4, y: A, zona: "lenceria" }, { id: "cajas", x: 21.3, z: 38.4, y: A, zona: "lenceria", variante: 1 },
    // La 104 y la 109
    { id: "camaCuarto", x: 34.8, z: 4.2, y: A, zona: "escondite", variante: 1 }, { id: "escritorio", x: 37.2, z: 3.4, y: A, zona: "escondite", variante: 1 }, { id: "manta", x: 37.6, z: 9, y: A, zona: "escondite" },
    { id: "escritorio", x: 41.2, z: 43.6, y: A, giro: N, zona: "h9", variante: 1 }, { id: "cascotes", x: 41.4, z: 38.6, y: A, zona: "h9", blando: true }, { id: "radiador", x: 44.6, z: 43.82, y: A, giro: N, zona: "h9" }, { id: "camaCuarto", x: 46.4, z: 38.6, y: A, giro: 0, zona: "h9", variante: 1 },
  ],
  tramos: [{ id: "tubos", x0: 7, z0: 38.4, x1: 22, z1: 38.4, y: 2.7, zona: "lavanderia", n: 3 }, { id: "conducto", x0: 44, z0: 30, x1: 58, z1: 30, y: 2.9, zona: "cocina" }, { id: "tubos", x0: 32.4, z0: 3.4, x1: 32.4, z1: 12, y: 2.7, zona: "mantenimiento", n: 3 }],
  letreros: [
    ...CUARTOS.map(([, n, x, , sur]) => placa(n, x === 22 || x === 28 ? x + 3.4 : x + 3.4 + (x === 23 || x === 33 ? 0.4 : 0), sur ? 11 : 36, sur ? "s" : "n")), placa("104", 38.0, 11, "s"), placa("109", 44.6, 36, "n"),
    { texto: { es: "LENCERÍA", en: "LINEN" }, x: 20, y: 6.25, z: 36, mira: "n", ancho: 1.1, alto: 0.24, zona: "gals", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "CONSERJERÍA", en: "PORTER" }, x: 9, y: 2.9, z: 29, mira: "n", ancho: 1.8, alto: 0.3, zona: "portal", estilo: "placa", color: "#3a2a22" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 6, y: 2.95, z: 22.7, mira: "e", ancho: 0.8, alto: 0.24, zona: "portal", estilo: "placa", color: "#1c6b4a" },
    { texto: { es: "LAVANDERÍA", en: "LAUNDRY" }, sub: { es: "y paso a conserjería", en: "and way to the porter's office" }, x: 20, y: 2.8, z: 33, mira: "n", ancho: 1.9, alto: 0.44, zona: "salon", estilo: "placa", color: "#2f5a58" }, { texto: { es: "SALA DE LECTURA", en: "READING ROOM" }, x: 24, y: 2.72, z: 14, mira: "s", ancho: 1.9, alto: 0.28, zona: "salon", estilo: "placa", color: "#3a2a22" }, { texto: { es: "MANTENIMIENTO", en: "MAINTENANCE" }, x: 36, y: 2.72, z: 14, mira: "s", ancho: 1.9, alto: 0.28, zona: "salon", estilo: "placa", color: "#8a4322" }, { texto: { es: "COMEDOR", en: "CANTEEN" }, x: 41, y: 2.72, z: 20, mira: "o", ancho: 1.4, alto: 0.28, zona: "salon", estilo: "placa", color: "#3a2a22" },
    { texto: { es: "101 – 105", en: "101 – 105" }, x: 16.98, y: 2.0, z: 16, mira: "e", ancho: 0.01, alto: 0.01, zona: "salon", estilo: "placa", color: "#3a2a22" }, { texto: { es: "106 – 109", en: "106 – 109" }, x: 41, y: 2.0, z: 31.4, mira: "o", ancho: 1.2, alto: 0.3, zona: "salon", estilo: "placa", color: "#3a2a22", fuerte: true }, { texto: { es: "COCINA", en: "KITCHEN" }, x: 46, y: 2.72, z: 27, mira: "n", ancho: 1.2, alto: 0.26, zona: "comedor", estilo: "placa", color: "#2f5a58" }, { texto: { es: "SERVICIO", en: "SERVICE" }, x: 59, y: 2.72, z: 18, mira: "o", ancho: 1.2, alto: 0.26, zona: "comedor", estilo: "placa", color: "#8a4322" }, { texto: { es: "SERVICIO", en: "SERVICE" }, x: 59, y: 6.25, z: 20, mira: "o", ancho: 1.2, alto: 0.26, zona: "pasillo", estilo: "placa", color: "#8a4322" },
  ],
  rayas: [],
  manchas: [{ tipo: "stain", x: 22, z: 21, w: 3, d: 2, zona: "salon" }, { tipo: "stain", x: 13, z: 42, w: 3, d: 2, zona: "lavanderia" }, { tipo: "puddle", x: 9.8, z: 44, w: 2.6, d: 1.4, zona: "lavanderia" }, { tipo: "stain", x: 52, z: 34, w: 3, d: 1.6, zona: "cocina" }, { tipo: "stain", x: 43, z: 35, y: A, w: 2.6, d: 1.4, zona: "gals" }, { tipo: "stain", x: 43.4, z: 40, y: A, w: 2.4, d: 1.8, zona: "h9" }, { tipo: "scorch", x: 40.6, z: 7.3, y: A, w: 1.1, d: 1.6, zona: "h5" }],
  cofres: [{ id: "104", x: 36.4, z: 8.6, y: A, giro: N, zona: "escondite" }, { id: "lectura", x: 30, z: 4.2, giro: O, zona: "lectura" }],

  pasos: [
    { id: "llaves", texto: { es: "Consigue la llave maestra en conserjería", en: "Get the master key from the porter's office" }, en: [6.6, 1.4, 33.4] }, { id: "cizalla", texto: { es: "Busca una cizalla en mantenimiento", en: "Find bolt cutters in maintenance" }, en: [36, 1.4, 4.4] }, { id: "cadena", texto: { es: "Corta la cadena de la habitación 109", en: "Cut the chain on room 109" }, en: [43, 5, 36] },
    { id: "soltar", texto: { es: "Suelta al rehén", en: "Free the hostage" }, en: [44.6, 5, 41] }, { id: "duelo", texto: { es: "Elimina al soldado de élite", en: "Eliminate the elite soldier" }, en: [28.5, 1.4, 23] }, { id: "salir", texto: { es: "Sal por el ascensor del portal", en: "Leave by the lobby lift" }, en: [3.2, 1.4, 20.5], salida: true },
  ],
  aparatos: [
    { id: "maestra", x: 6.06, y: 1.42, z: 33.7, mira: "e", zona: "conserjeria", usar: { es: "Coger la llave maestra", en: "Take the master key" }, al: [{ hacer: "llave", id: "maestra" }, { hacer: "paso", id: "cizalla" }], forma: "nada", radio: 1.8 },
    { id: "cizalla", x: 35.3, y: 0.95, z: 3.9, mira: "s", zona: "mantenimiento", usar: { es: "Coger la cizalla", en: "Take the bolt cutters" }, al: [{ hacer: "llave", id: "cizalla" }, { hacer: "paso", id: "cadena" }], forma: "cizalla", radio: 1.9 },
    { id: "cadena", x: 43, y: 4.75, z: 35.99, mira: "n", zona: "gals", usar: { es: "Cortar la cadena (se va a oír)", en: "Cut the chain (it will be heard)" }, falta: { es: "Encadenada: hace falta una cizalla", en: "Chained shut: you need bolt cutters" }, necesita: ["cizalla"], al: [{ hacer: "abrir", puerta: "h9" }, { hacer: "sonido", id: "golpe" }, { hacer: "ruido", en: [43, A, 35], r: 70 }, { hacer: "paso", id: "soltar" }], forma: "cadena", radio: 1.9 },
    { id: "soltar", x: 44.6, y: 4.6, z: 41.2, mira: "n", zona: "h9", usar: { es: "Soltarle las ataduras", en: "Untie the hostage" }, al: [{ hacer: "marca", id: "copia" }], forma: "nada", radio: 2 },
    { id: "tele", x: 27, y: 1, z: 32.6, mira: "n", zona: "salon", usar: { es: "Encender la televisión (hace ruido)", en: "Turn on the TV (it's loud)" }, repite: "rec:tele", al: [{ hacer: "reclamo", id: "tele" }], forma: "nada", radio: 1.9 }, { id: "tele2", x: 25.9, y: 4.6, z: 3.4, mira: "s", zona: "h2", usar: { es: "Encender la televisión (hace ruido)", en: "Turn on the TV (it's loud)" }, repite: "rec:tele2", al: [{ hacer: "reclamo", id: "tele2" }], forma: "nada", radio: 1.9 },
    { id: "lavadora", x: 11.7, y: 1, z: 45.3, mira: "n", zona: "lavanderia", usar: { es: "Poner la lavadora (hace ruido)", en: "Start the washer (it's loud)" }, repite: "rec:lavadora", al: [{ hacer: "reclamo", id: "lavadora" }], forma: "nada", radio: 1.7 },
    { id: "libreria", x: 40, y: 4.8, z: 6, mira: "e", zona: "h5", usar: { es: "Mover la librería", en: "Move the bookcase" }, al: [{ hacer: "abrir", puerta: "secreta" }], forma: "nada", radio: 1.7 },
    { id: "botiquin", x: 21.98, y: 5.1, z: 40, mira: "o", zona: "lenceria", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 48, y: 1.5, z: 28.02, mira: "s", zona: "cocina", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  mantener: { x: 44.6, y: A, z: 41.2, radio: 2.2, dura: 7, olas: [], al: [{ hacer: "marca", id: "libre" }, { hacer: "cumple", tipo: "rescue" }, { hacer: "corriente" }, { hacer: "duelo" }, { hacer: "paso", id: "duelo" }] },

  encuentros: [{ id: "elite", zona: "este", puesto: true, tropa: [{ tipo: "cyberelite", x: 43.4, z: 14, y: A, mira: "n" }], al: [{ hacer: "cumple", tipo: "eliminate" }, { hacer: "marca", id: "cazado" }, { hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] }],
  disparadores: [
    { id: "inicio", x0: 1.8, z0: 23.8, x1: 5.2, z1: 27.2, al: [{ hacer: "paso", id: "llaves" }] }, { id: "dentro", x0: 7.4, z0: 18, x1: 15, z1: 29, al: [{ hacer: "marca", id: "dentro" }] },
    { id: "salida", x0: 1.8, z0: 18.8, x1: 5, z1: 22, necesita: ["cazado"], al: [{ hacer: "ganar" }] },
  ],
};
