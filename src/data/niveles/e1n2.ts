// Etapa 1 · Nivel 2. Unas oficinas de noche alrededor de un patio con lucernario. Un tirador apostado en la pasarela cubre el patio;
// se le ve desde la recepción, nada más llegar. Una torreta cierra el pasillo de seguridad y dos guardan la salida. Quien llega a la
// sala de vigilancia, arriba, los ve a todos por las cámaras y elige: apagar las torretas o ponerlas de su lado (hace falta la clave,
// que está en un puesto de la oficina), y encender los soles del patio, que ciegan al tirador. Se puede ir por la oficina y el pasillo
// o a la carrera por los soportales. Todo da al patio: la vuelta es por la galería de arriba, que solo se abre desde dentro.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI;
const LUNA = 0x9dbde6, TARDE = 0xffe9c8, FLEXO = 0xffdcb6, OFI = 0xeaf2f6, VERDE = 0x86dcb4, ROJA = 0xff5a40, PANT = 0x9fe0d8, LATON = 0x2f8f9c;

export const E1N2: Nivel = {
  id: "e1-l2", ancho: 64, fondo: 46,
  // a ascensor · r recepción · p patio (q soportales, bajo la galería) · o oficina abierta · j sala de juntas · t pasillo de seguridad
  // s escalera · c comedor · d Dirección · e montacargas · h despacho escondido. Minúsculas sueltas (w x y z k) son cristaleras y las
  // mayúsculas, el vano de cada puerta. Arriba: G galería del patio · V sala de vigilancia (v su cristalera).
  plantas: [
    [
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "............ttttttSsssssCcccccccccccccccc.......................",
      "............ttttttSsssssCcccccccccccccccc.......................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "............tttttt.sssss.cccccccccccccccc.......................",
      "...jjjjjjjj.tttttt.sssss.cccccccccccccccc.......................",
      "...jjjjjjjj.tttttt.........PP..zzzzzzzz.........................",
      "...jjjjjjjjKtttttt....qqqqqqqqqqqqqqqqqqqq.ddddddddddddddd.hhhh.",
      "...jjjjjjjjKtttttt....qqqqqqqqqqqqqqqqqqqq.dddddddddddddddXhhhh.",
      "...jjjjjjjj.tttttt....qqppppppppppppppppqq.dddddddddddddddXhhhh.",
      "...jjjjjjjj.tttttt....qqppppppppppppppppqqHddddddddddddddd.hhhh.",
      "...jjjjjjjj.tttttt....qqppppppppppppppppqqHddddddddddddddd.hhhh.",
      "...yyyyyJJ....TT......qqppppppppppppppppqq.ddddddddddddddd......",
      "...oooooooooooooooooo.qqppppppppppppppppqq.ddddddddddddddd......",
      "...ooooooooooooooooooxqqppppppppppppppppqqkddddddddddddddd......",
      "...ooooooooooooooooooxqqppppppppppppppppqqkdddddddddddddddEeee..",
      "...ooooooooooooooooooxqqppppppppppppppppqqkdddddddddddddddEeee..",
      "...ooooooooooooooooooxqqppppppppppppppppqqkdddddddddddddddEeee..",
      "...ooooooooooooooooooxqqppppppppppppppppqqkddddddddddddddd......",
      "...ooooooooooooooooooxqqppppppppppppppppqqkddddddddddddddd......",
      "...oooooooooooooooooo.qqppppppppppppppppqq.ddddddddddddddd......",
      "...ooooooooooooooooooDqqppppppppppppppppqq......................",
      "...ooooooooooooooooooDqqppppppppppppppppqq......................",
      "...oooooooooooooooooo...wwwww.BBBB.wwwww........................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...ooooooooooooooooooWrrrrrrrrrrrrrrrrrrr.......................",
      "...ooooooooooooooooooWrrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "...oooooooooooooooooo.rrrrrrrrrrrrrrrrrrr.......................",
      "..............................AAA...............................",
      "..............................aaa...............................",
      "..............................aaa...............................",
      "..............................aaa...............................",
      "................................................................",
      "................................................................",
    ],
    [
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "........................QVVVVVVVVVVVVVVVV.......................",
      "........................QVVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      ".........................VVVVVVVVVVVVVVVV.......................",
      "..........................RR.vvvvvvvvvv.........................",
      "......................GGGGGGGGGGGGGGGGGGGG......................",
      "......................GGGGGGGGGGGGGGGGGGGG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "......................GG................GG......................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
      "................................................................",
    ],
  ],
  leyenda: {
    a: { zona: "ascensor", suelo: 0, techo: 2.8 }, A: { zona: "ascensor", suelo: 0, techo: 2.6 },
    r: { zona: "recepcion", suelo: 0, techo: 3.8 }, B: { zona: "recepcion", suelo: 0, techo: 2.8 }, w: { zona: "recepcion", suelo: 0.5, techo: 3, muro: "yeso" },
    p: { zona: "patio", suelo: 0, techo: 9.4 }, q: { zona: "patio", suelo: 0, techo: 3.2, cielo: "placas" }, G: { zona: "patio", suelo: 3.6, techo: 9.4, piso: "moqueta" },
    o: { zona: "oficina", suelo: 0, techo: 3.4 }, W: { zona: "oficina", suelo: 0, techo: 2.6 }, x: { zona: "oficina", suelo: 0.9, techo: 2.9 }, D: { zona: "oficina", suelo: 0, techo: 2.6 },
    j: { zona: "juntas", suelo: 0, techo: 3.2 }, y: { zona: "juntas", suelo: 0.4, techo: 2.8, muro: "yeso" }, J: { zona: "juntas", suelo: 0, techo: 2.6 }, K: { zona: "juntas", suelo: 0, techo: 2.6 },
    t: { zona: "pasillo", suelo: 0, techo: 3.2 }, T: { zona: "pasillo", suelo: 0, techo: 2.6 }, s: { zona: "escalera", suelo: 0, techo: 7 }, S: { zona: "escalera", suelo: 0, techo: 2.6 },
    c: { zona: "comedor", suelo: 0, techo: 3.2 }, C: { zona: "comedor", suelo: 0, techo: 2.6 }, P: { zona: "comedor", suelo: 0, techo: 2.6 }, z: { zona: "comedor", suelo: 0.9, techo: 2.8, muro: "yeso" },
    d: { zona: "direccion", suelo: 0, techo: 3.4 }, H: { zona: "direccion", suelo: 0, techo: 2.6 }, k: { zona: "direccion", suelo: 0.9, techo: 2.9 },
    e: { zona: "montacargas", suelo: 0, techo: 3 }, E: { zona: "montacargas", suelo: 0, techo: 2.6 }, h: { zona: "escondite", suelo: 0, techo: 2.7 }, X: { zona: "escondite", suelo: 0, techo: 2.3 },
    V: { zona: "vigilancia", suelo: 3.6, techo: 6.8 }, Q: { zona: "vigilancia", suelo: 3.6, techo: 6.2 }, R: { zona: "vigilancia", suelo: 3.6, techo: 6.2 }, v: { zona: "vigilancia", suelo: 4.4, techo: 6.4, muro: "yeso" },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.102, 0.102, 0.102], [0.286, 0.273, 0.26]] },
    recepcion: { nombre: { es: "Recepción", en: "Reception" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x6f7b83, cielo: 0x98a2a6 }, ambiente: [[0.154, 0.162, 0.171], [0.325, 0.325, 0.319]], pilar: 0 },
    patio: { nombre: { es: "Patio", en: "Court" }, muro: "hormigon", piso: "pizarra", cielo: "vidriera", tintes: { muro: [0x73818a, 0x8a979f] }, ambiente: [[0.075, 0.093, 0.128], [0.468, 0.429, 0.364]], pilar: 4 },
    oficina: { nombre: { es: "Oficina abierta", en: "Open office" }, muro: "panel", piso: "moqueta", cielo: "placas", tintes: { muro: [0x4c5a62, 0xa6b0b3], piso: 0x65727c }, ambiente: [[0.109, 0.116, 0.128], [0.299, 0.293, 0.267]], pilar: 5 },
    juntas: { nombre: { es: "Sala de juntas", en: "Meeting room" }, muro: "madera", piso: "moqueta", cielo: "placas", tintes: { piso: 0x5a6670 }, ambiente: [[0.087, 0.078, 0.072], [0.26, 0.24, 0.208]] },
    pasillo: { nombre: { es: "Pasillo de seguridad", en: "Security corridor" }, muro: "tecnico", piso: "tecnico", cielo: "placas", tintes: { piso: 0x7f8b92 }, ambiente: [[0.087, 0.072, 0.075], [0.234, 0.234, 0.234]], pilar: 3.5 },
    escalera: { nombre: { es: "Escalera de servicio", en: "Service stairs" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83 }, ambiente: [[0.072, 0.08, 0.08], [0.234, 0.234, 0.221]] },
    comedor: { nombre: { es: "Comedor", en: "Canteen" }, muro: "panel", piso: "terrazo", cielo: "placas", tintes: { muro: [0x4c5a62, 0xb0b4b0] }, ambiente: [[0.109, 0.096, 0.075], [0.286, 0.26, 0.221]] },
    vigilancia: { nombre: { es: "Sala de vigilancia", en: "Surveillance room" }, muro: "tecnico", piso: "tecnico", cielo: "placas", tintes: { piso: 0x687681 }, ambiente: [[0.133, 0.154, 0.162], [0.221, 0.234, 0.234]], pilar: 4 },
    direccion: { nombre: { es: "Dirección", en: "Executive wing" }, muro: "madera", piso: "moqueta", cielo: "placas", ambiente: [[0.167, 0.138, 0.116], [0.26, 0.227, 0.195]], pilar: 0, tintes: { piso: 0x4d5a66 } },
    montacargas: { nombre: { es: "Montacargas", en: "Goods lift" }, muro: "chapa", piso: "chapa", cielo: "losa", ambiente: [[0.087, 0.087, 0.087], [0.26, 0.247, 0.234]] },
    escondite: { nombre: { es: "Detrás de la librería", en: "Behind the bookcase" }, muro: "madera", piso: "moqueta", cielo: "losa", ambiente: [[0.116, 0.094, 0.065], [0.13, 0.107, 0.078]] },
  },
  inicio: { x: 31.5, z: 42.6, mira: "n" }, niebla: { color: 0x0c1118, cerca: 16, lejos: 80 }, foco: [32, 22], contrarreloj: 330,
  llaves: { pase: { es: "Pase de Dirección", en: "Executive pass" } },

  escaleras: [{ x: 21.5, z: 11.7, y0: 0, y1: 3.6, ancho: 1.6, sube: "n", zona: "escalera" }, { x: 39.1, z: 28.4, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "patio" }],
  pasarelas: [{ x0: 19, x1: 24, z0: 4, z1: 6.3, y: 3.6, zona: "escalera" }, { x0: 24, x1: 40, z0: 21, z1: 23, y: 3.6, zona: "patio", patas: true, baranda: "n" }],
  barandas: [
    { x0: 19, z0: 6.3, x1: 20.65, z1: 6.3, y: 3.6, zona: "escalera" }, { x0: 22.35, z0: 6.3, x1: 24, z1: 6.3, y: 3.6, zona: "escalera" }, { x0: 24, z0: 16, x1: 40, z1: 16, y: 3.6, zona: "patio", cristal: true }, { x0: 24, z0: 16, x1: 24, z1: 21, y: 3.6, zona: "patio", cristal: true }, { x0: 24, z0: 23, x1: 24, z1: 30, y: 3.6, zona: "patio", cristal: true },
    { x0: 40, z0: 16, x1: 40, z1: 21, y: 3.6, zona: "patio", cristal: true }, { x0: 40, z0: 23, x1: 40, z1: 30, y: 3.6, zona: "patio", cristal: true }, { x0: 24, z0: 23, x1: 38.3, z1: 23, y: 3.6, zona: "patio" },
  ],
  ventanas: [
    { eje: "z", en: 30.5, a: 24, b: 29, y0: 0.5, y1: 3, zona: "recepcion" }, { eje: "z", en: 30.5, a: 35, b: 40, y0: 0.5, y1: 3, zona: "recepcion" }, { eje: "x", en: 21.5, a: 21, b: 27, y0: 0.9, y1: 2.9, zona: "oficina" }, { eje: "z", en: 19.5, a: 3, b: 8, y0: 0.4, y1: 2.8, zona: "juntas" },
    { eje: "z", en: 13.5, a: 31, b: 39, y0: 0.9, y1: 2.8, zona: "comedor" }, { eje: "z", en: 13.5, a: 29, b: 39, y0: 4.4, y1: 6.4, zona: "vigilancia" }, { eje: "x", en: 42.5, a: 21, b: 27, y0: 0.9, y1: 2.9, zona: "direccion" },
  ],

  puertas: [
    { id: "ascensor", x: 31.5, z: 40.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" },
    { id: "patio", x: 32, z: 30.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: "recepcion", tipo: "cristal" },
    { id: "oficina", x: 21.5, z: 36, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "oficina" },
    { id: "soportal", x: 21.5, z: 29, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "oficina", tipo: "cristal" },
    { id: "juntas", x: 9, z: 19.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "juntas", tipo: "cristal" },
    { id: "juntas2", x: 11.5, z: 15, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "juntas" },
    { id: "pasillo", x: 15, z: 19.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "pasillo" },
    { id: "escalera", x: 18.5, z: 9, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "escalera" },
    { id: "comedor", x: 24.5, z: 9, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "comedor" },
    { id: "comedor2", x: 28, z: 13.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "comedor", tipo: "cristal" },
    { id: "vigilancia", x: 24.5, z: 5, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "vigilancia" },
    { id: "galeria", x: 27, z: 13.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "vigilancia", cierre: "otroLado", desde: "n" },
    { id: "direccion", x: 42.5, z: 18, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "direccion", cierre: "llave", llave: "pase" },
    { id: "montacargas", x: 58.5, z: 23.5, y: 0, ancho: 3, alto: 2.6, eje: "z", zona: "montacargas", tipo: "ascensor", cierre: "guion" },
    { id: "libreria", x: 58.02, z: 16, y: 0, ancho: 2, alto: 2.3, eje: "z", zona: "direccion", tipo: "panel", aspecto: "libreria", cierre: "guion", desde: "o" },
  ],

  lamparas: [
    { tipo: "slab", x: 31.5, y: 2.8, z: 42.4, zona: "ascensor", largo: 1.6, color: 0xfff0d8, k: 0.5, de: "siempre" },
    // Recepción: tres lámparas sobre el mostrador que nunca se apagaron; el resto, con los soles
    ...[33.9, 35.8, 37.7].map((x) => ({ tipo: "pendant" as const, x, y: 3.8, z: 35, zona: "recepcion", cuelga: 1.4, largo: 0.8, color: FLEXO, k: 0.55, de: "siempre" as const })), { tipo: "sconce", x: 40.96, y: 2, z: 38, zona: "recepcion", giro: O, color: FLEXO, k: 0.6, de: "siempre" }, { tipo: "bar", x: 34, y: 0.7, z: 38, zona: "recepcion", color: FLEXO, k: 0.75, de: "siempre", oculta: true, alcance: 7 }, { tipo: "bulkhead", x: 22.04, y: 2.95, z: 36, zona: "recepcion", giro: E, color: VERDE, k: 0.42, de: "emergencia" },
    ...[[25, 33.4], [25, 37.4], [30.5, 35.4]].map(([x, z]) => ({ tipo: "louver" as const, x, y: 3.8, z, zona: "recepcion", largo: 2.4, color: TARDE, k: 1.1 })),
    { tipo: "louver", x: 27, y: 3.8, z: 36.6, zona: "recepcion", largo: 2.4, color: OFI, k: 1.2, de: "siempre" },
    // Lo que alumbran los armarios tras el cristal
    { tipo: "bar", x: 39.1, y: 1.8, z: 34.6, zona: "recepcion", giro: E, color: 0xb4e2f4, k: 1.3, de: "siempre", oculta: true, alcance: 5 }, ...[24.8, 28].map((z) => ({ tipo: "bar" as const, x: 4.9, y: 1.8, z, zona: "oficina", giro: E, color: 0xb4e2f4, k: 1.3, de: "siempre" as const, oculta: true, alcance: 5 })), { tipo: "bar", x: 45.4, y: 1.8, z: 26, zona: "direccion", color: 0xb4e2f4, k: 1.1, de: "siempre", oculta: true, alcance: 5 },
    // Vigilancia y patio: focos blancos donde se pelea
    ...[27, 37].map((x) => ({ tipo: "flood" as const, x, y: 7.9, z: 14.12, giro: 0, zona: "patio", color: OFI, k: 1.9, de: "emergencia" as const, alcance: 17 })), { tipo: "slab", x: 33.4, y: 6.8, z: 10.6, zona: "vigilancia", largo: 2.4, color: OFI, k: 0.8, de: "siempre" },
    // Patio: luna por el lucernario y, cuando se encienden, los soles artificiales de las cornisas
    ...[19, 26.4].flatMap((z) => [27, 37].map((x) => ({ tipo: "laylight" as const, x, y: 9.4, z, zona: "patio", largo: 4.2, color: LUNA, k: 1.75, de: "siempre" as const, alcance: 14 }))),
    ...[19, 26.4].map((z) => ({ tipo: "laylight" as const, x: 32, y: 9.4, z, zona: "patio", largo: 4.2, color: TARDE, k: 5, alcance: 16 })),
    ...[27, 32, 37].map((x) => ({ tipo: "flood" as const, x, y: 7.9, z: 29.9, giro: N, zona: "patio", color: TARDE, k: 6.5, alcance: 22 })), ...[25.5, 38.5].map((x) => ({ tipo: "flood" as const, x, y: 7.9, z: 14.12, giro: 0, zona: "patio", color: TARDE, k: 5.5, alcance: 22 })),
    { tipo: "bulkhead", x: 28, y: 2.85, z: 14.04, zona: "patio", giro: 0, color: VERDE, k: 0.5, de: "emergencia" }, { tipo: "bulkhead", x: 41.96, y: 2.85, z: 18, zona: "patio", giro: O, color: ROJA, k: 0.42, de: "emergencia" }, { tipo: "bulkhead", x: 22.04, y: 2.85, z: 29, zona: "patio", giro: E, color: VERDE, k: 0.36, de: "emergencia" }, { tipo: "bulkhead", x: 27, y: 6.5, z: 14.04, zona: "patio", giro: 0, color: FLEXO, k: 0.45, de: "siempre" },
    // Oficina: dos regletas despiertas, una a tirones, y el resplandor de los monitores
    { tipo: "louver", x: 8, y: 3.4, z: 27, zona: "oficina", largo: 2.4, color: OFI, k: 1.5, de: "siempre" }, { tipo: "louver", x: 15.4, y: 3.4, z: 33, zona: "oficina", largo: 2.4, color: OFI, k: 1.2, de: "siempre", estado: "flick" }, { tipo: "bulkhead", x: 15, y: 2.85, z: 20.04, zona: "oficina", giro: 0, color: ROJA, k: 0.42, de: "emergencia" }, { tipo: "bulkhead", x: 20.96, y: 2.85, z: 36, zona: "oficina", giro: O, color: VERDE, k: 0.36, de: "emergencia" },
    ...[[8, 21.6], [15.4, 21.6], [15.4, 27], [8, 33], [8, 38], [15.4, 38]].map(([x, z]) => ({ tipo: "louver" as const, x, y: 3.4, z, zona: "oficina", largo: 2.4, color: OFI, k: 1.6 })), { tipo: "bar", x: 16.5, y: 1.25, z: 22.8, zona: "oficina", color: FLEXO, k: 0.8, de: "siempre", oculta: true, alcance: 4 }, ...[[6, 24.4], [9.8, 24.4], [17.4, 24.4], [10, 30.4], [17.4, 35.2]].map(([x, z]) => ({ tipo: "bar" as const, x, y: 1.5, z, zona: "oficina", color: PANT, k: 0.8, de: "siempre" as const, oculta: true, alcance: 5 })),
    { tipo: "pendant", x: 6.6, y: 3.2, z: 15.2, zona: "juntas", cuelga: 1.1, largo: 2, color: FLEXO, k: 0.6, de: "siempre" }, { tipo: "louver", x: 6.6, y: 3.2, z: 13, zona: "juntas", largo: 2.4, color: TARDE, k: 0.8 },
    // Pasillo de seguridad: rojo, con la torreta al fondo
    { tipo: "bulkhead", x: 15, y: 2.75, z: 4.04, zona: "pasillo", giro: 0, color: ROJA, k: 0.62, de: "siempre" }, { tipo: "bulkhead", x: 12.04, y: 2.6, z: 11, zona: "pasillo", giro: E, color: ROJA, k: 0.4, de: "siempre" }, { tipo: "tubes", x: 15, y: 3.2, z: 16.6, zona: "pasillo", largo: 1.4, color: OFI, k: 0.6, de: "siempre", estado: "flick" }, ...[7, 12].map((z) => ({ tipo: "tubes" as const, x: 15, y: 3.2, z, giro: E, zona: "pasillo", largo: 1.8, color: OFI, k: 0.75 })),
    { tipo: "cage", x: 21.5, y: 7, z: 9, zona: "escalera", largo: 1.4, cuelga: 0.8, color: OFI, k: 1.7, de: "siempre" }, { tipo: "bulkhead", x: 21, y: 2.6, z: 4.04, zona: "escalera", giro: 0, color: VERDE, k: 0.35, de: "emergencia" },
    // Comedor: la única luz de tarde del edificio
    ...[29, 32.4].map((x) => ({ tipo: "pendant" as const, x, y: 3.2, z: 9, zona: "comedor", cuelga: 1, largo: 0.8, color: FLEXO, k: 0.62, de: "siempre" as const })), { tipo: "slab", x: 36, y: 3.2, z: 5, zona: "comedor", largo: 2.4, color: TARDE, k: 0.7, de: "siempre" }, { tipo: "louver", x: 37, y: 3.2, z: 9.6, zona: "comedor", largo: 2.4, color: TARDE, k: 0.85 }, { tipo: "louver", x: 28, y: 3.2, z: 6, zona: "comedor", largo: 2.4, color: TARDE, k: 0.7 },
    // Vigilancia: casi a oscuras, para ver los monitores
    { tipo: "bar", x: 33, y: 5.7, z: 5.1, zona: "vigilancia", color: PANT, k: 1.25, de: "siempre", oculta: true, alcance: 10 }, { tipo: "sconce", x: 40.2, y: 6.1, z: 12.96, zona: "vigilancia", giro: N, color: FLEXO, k: 0.8, de: "siempre" }, { tipo: "sconce", x: 40.96, y: 5.5, z: 6.4, zona: "vigilancia", giro: O, color: FLEXO, k: 0.5, de: "siempre" }, { tipo: "bulkhead", x: 27, y: 6.45, z: 12.96, zona: "vigilancia", giro: N, color: VERDE, k: 0.5, de: "emergencia" }, { tipo: "slab", x: 30, y: 6.8, z: 9.4, zona: "vigilancia", largo: 2.4, color: OFI, k: 0.4 }, { tipo: "slab", x: 36.6, y: 6.8, z: 9.4, zona: "vigilancia", largo: 2.4, color: OFI, k: 0.4 },
    // Dirección
    ...[[47, 17.4], [53, 18]].map(([x, z]) => ({ tipo: "pendant" as const, x, y: 3.4, z, zona: "direccion", cuelga: 1.1, largo: 1.4, color: FLEXO, k: 0.62, de: "siempre" as const })), { tipo: "pendant", x: 50.5, y: 3.4, z: 25.2, zona: "direccion", cuelga: 1.1, largo: 1.4, color: FLEXO, k: 0.55, de: "siempre" }, { tipo: "bulkhead", x: 57.96, y: 2.95, z: 23.5, zona: "direccion", giro: O, color: ROJA, k: 0.5, de: "siempre" }, ...[[46, 24.4], [51, 21], [54.6, 25.4]].map(([x, z]) => ({ tipo: "louver" as const, x, y: 3.4, z, zona: "direccion", largo: 2.4, color: TARDE, k: 0.9 })),
    { tipo: "bar", x: 57.3, y: 0.3, z: 16, zona: "direccion", giro: E, color: 0xffb060, k: 1.1, de: "siempre", oculta: true, alcance: 3.5 }, // (luz bajo la librería que no es librería)
    { tipo: "slab", x: 60.5, y: 3, z: 23.5, zona: "montacargas", giro: E, largo: 1.6, color: OFI, k: 0.8, de: "siempre" }, { tipo: "sconce", x: 62.96, y: 1.8, z: 16.4, zona: "escondite", giro: O, color: FLEXO, k: 0.7, de: "siempre" },
  ],

  muebles: [
    { id: "reserva", x: 40.97, z: 6.4, y: 3.6, giro: O, zona: "vigilancia", bateria: true },
    { id: "cabina", x: 40.97, z: 12.45, giro: O, zona: "comedor", bateria: true },
    // Lo que da de comer al edificio, tras cristal: en recepción, en la oficina y en Dirección; y los ramales de la columna, en el patio
    { id: "vitrina", x: 40.26, z: 34.6, giro: O, zona: "recepcion", bateria: true }, ...[23.4, 26.3, 29.2].map((z) => ({ id: "vitrina" as const, x: 3.74, z, giro: E, zona: "oficina", bateria: true })), { id: "vitrina", x: 45.4, z: 27.26, giro: N, zona: "direccion", bateria: true },
    ...[25.02, 40.3].map((x) => ({ id: "ramal" as const, x, z: 14.28, y: 3.6, giro: 0, zona: "patio", bateria: true })), { id: "armario", x: 25.42, z: 12, y: 3.6, giro: E, zona: "vigilancia", bateria: true },
    // Recepción
    { id: "mostrador", x: 35.8, z: 35.2, giro: 0, zona: "recepcion", bateria: true }, { id: "sofa", x: 24.4, z: 32.2, giro: 0, zona: "recepcion" }, { id: "sofa", x: 22.75, z: 33.7, giro: E, zona: "recepcion" }, { id: "plant", x: 22.6, z: 31.7, zona: "recepcion", variante: 1 }, { id: "plant", x: 40.4, z: 31.7, zona: "recepcion", variante: 1 }, { id: "torno", x: 28.6, z: 38.6, giro: 0, zona: "recepcion" }, { id: "libreria", x: 38.6, z: 39.75, giro: N, zona: "recepcion" }, { id: "archivador", x: 36.9, z: 39.6, giro: N, zona: "recepcion", variante: 1 }, { id: "bin", x: 23.4, z: 39.4, zona: "recepcion" }, { id: "cart", x: 25.8, z: 38.8, giro: 0.4, zona: "recepcion" },
    // Patio: jardineras para cruzar de una a otra, tilos secos y bancos
    { id: "arbol", x: 28, z: 18.6, zona: "patio", variante: 1 }, { id: "arbol", x: 35.4, z: 26.6, zona: "patio" }, { id: "arbol", x: 26.6, z: 26.8, giro: 2, zona: "patio", variante: 1 }, { id: "jardinera", x: 31.2, z: 27.4, zona: "patio" }, { id: "jardinera", x: 30.6, z: 24.6, giro: E, zona: "patio" }, { id: "jardinera", x: 35.6, z: 19.2, zona: "patio" }, { id: "jardinera", x: 32.2, z: 18.2, giro: E, zona: "patio" }, { id: "jardinera", x: 25.4, z: 22.6, giro: E, zona: "patio" }, { id: "bancos", x: 35.2, z: 16.9, giro: 0, zona: "patio" }, { id: "bancos", x: 23, z: 24, giro: E, zona: "patio", variante: 1 }, { id: "vending", x: 22.6, z: 20, giro: E, zona: "patio", variante: 1 },
    { id: "bancos", x: 34, z: 14.35, y: 3.6, giro: 0, zona: "patio" }, { id: "plant", x: 22.5, z: 14.5, y: 3.6, zona: "patio", variante: 1 }, { id: "archivador", x: 22.35, z: 18.4, y: 3.6, giro: E, zona: "patio" }, { id: "archivador", x: 22.35, z: 19, y: 3.6, giro: E, zona: "patio", variante: 1 }, { id: "cajas", x: 22.45, z: 28.8, y: 3.6, giro: E, zona: "patio", variante: 1 }, { id: "plant", x: 41.4, z: 14.6, y: 3.6, zona: "patio", variante: 1 }, { id: "locker", x: 41.6, z: 20, y: 3.6, giro: O, zona: "patio" }, { id: "bancos", x: 41.4, z: 27.4, y: 3.6, giro: O, zona: "patio" },
    // Oficina: cuatro islas de puestos y una mesa apartada, junto al paso a recepción
    ...[6, 7.9, 9.8].flatMap((x, i) => [{ id: "puesto" as const, x, z: 24.2, giro: 0, zona: "oficina", variante: (i === 1 ? 1 : 0) as 0 | 1, bateria: i !== 1 }, { id: "puesto" as const, x, z: 23.2, giro: N, zona: "oficina" }]), ...[14.6, 16.5].flatMap((x, i) => [{ id: "puesto" as const, x, z: 24.2, giro: 0, zona: "oficina", bateria: i === 1 }, { id: "puesto" as const, x, z: 23.2, giro: N, zona: "oficina", variante: (i ? 0 : 1) as 0 | 1, bateria: i === 1 }]),
    ...[6, 7.9, 9.8].flatMap((x, i) => [{ id: "puesto" as const, x, z: 30.6, giro: 0, zona: "oficina", bateria: i === 2 }, { id: "puesto" as const, x, z: 29.6, giro: N, zona: "oficina", variante: (i === 2 ? 1 : 0) as 0 | 1 }]), ...[14.6, 16.5].map((x) => ({ id: "puesto" as const, x, z: 29.6, giro: N, zona: "oficina" })),
    { id: "puesto", x: 17.4, z: 35, giro: 0, zona: "oficina", bateria: true }, { id: "puesto", x: 6, z: 36, giro: 0, zona: "oficina", variante: 1 }, { id: "copiadora", x: 20.55, z: 32.6, giro: O, zona: "oficina" }, { id: "archivador", x: 11.6, z: 39.6, giro: N, zona: "oficina" }, { id: "archivador", x: 12.2, z: 39.6, giro: N, zona: "oficina", variante: 1 }, { id: "archivador", x: 12.8, z: 39.6, giro: N, zona: "oficina" }, { id: "plant", x: 3.6, z: 20.7, zona: "oficina", variante: 1 }, { id: "plant", x: 20.4, z: 39.4, zona: "oficina", variante: 1 }, { id: "bin", x: 20.4, z: 20.5, zona: "oficina" }, { id: "locker", x: 3.5, z: 33, giro: E, zona: "oficina" }, { id: "locker", x: 3.5, z: 34, giro: E, zona: "oficina" }, { id: "sofa", x: 8.6, z: 39.4, giro: N, zona: "oficina" }, { id: "extinguisher", x: 20.7, z: 34.4, giro: O, zona: "oficina" },
    // Juntas
    { id: "mesaJuntas", x: 6.6, z: 15.2, zona: "juntas" }, { id: "archivador", x: 3.4, z: 12.5, giro: E, zona: "juntas" }, { id: "plant", x: 10.4, z: 12.6, zona: "juntas", variante: 1 }, { id: "cart", x: 10.4, z: 18, giro: E, zona: "juntas" },
    // Pasillo: dos jardineras de control atravesadas y taquillas
    { id: "jardinera", x: 13.55, z: 14.2, zona: "pasillo" }, { id: "jardinera", x: 16.45, z: 10.6, zona: "pasillo" }, { id: "locker", x: 12.5, z: 17.4, giro: E, zona: "pasillo" }, { id: "locker", x: 17.5, z: 14.4, giro: O, zona: "pasillo" }, { id: "locker", x: 17.5, z: 13.4, giro: O, zona: "pasillo" }, { id: "cajas", x: 12.8, z: 8, giro: E, zona: "pasillo", variante: 1 },
    { id: "plant", x: 23.55, z: 12.55, zona: "escalera", variante: 1 }, { id: "cajas", x: 22.6, z: 5, giro: 0.1, zona: "escalera" }, { id: "extinguisher", x: 19.3, z: 7, giro: E, zona: "escalera" },
    // Comedor
    { id: "barra", x: 36.2, z: 5.7, zona: "comedor", bateria: true }, { id: "mesaComer", x: 28.8, z: 9, zona: "comedor" }, { id: "mesaComer", x: 32.3, z: 9.2, giro: 1, zona: "comedor", variante: 1 }, { id: "mesaComer", x: 35.4, z: 10.4, giro: 2, zona: "comedor" }, { id: "mesaComer", x: 38.7, z: 9.4, giro: 0.6, zona: "comedor", variante: 1 }, { id: "vending", x: 25.8, z: 4.55, giro: 0, zona: "comedor", bateria: true }, { id: "vending", x: 27, z: 4.55, giro: 0, zona: "comedor", variante: 1 }, { id: "bin", x: 28.1, z: 4.4, zona: "comedor" }, { id: "sofa", x: 30.8, z: 4.6, giro: 0, zona: "comedor" }, { id: "plant", x: 25.6, z: 12.4, zona: "comedor", variante: 1 }, { id: "shelf", x: 40.4, z: 5, giro: O, zona: "comedor" },
    // Vigilancia
    { id: "mesaMando", x: 33, z: 5.5, y: 3.6, giro: 0, zona: "vigilancia", bateria: true }, { id: "rack", x: 40.4, z: 9.4, y: 3.6, giro: O, zona: "vigilancia", bateria: true }, { id: "sofa", x: 25.5, z: 9.6, y: 3.6, giro: E, zona: "vigilancia" }, { id: "locker", x: 28.4, z: 4.5, y: 3.6, giro: 0, zona: "vigilancia" }, { id: "locker", x: 29.4, z: 4.5, y: 3.6, giro: 0, zona: "vigilancia", variante: 1 }, { id: "archivador", x: 38.6, z: 4.4, y: 3.6, giro: 0, zona: "vigilancia", variante: 1 }, { id: "archivador", x: 39.2, z: 4.4, y: 3.6, giro: 0, zona: "vigilancia" }, { id: "silla", x: 33.2, z: 7, y: 3.6, giro: 2.7, zona: "vigilancia", blando: true }, { id: "silla", x: 34.9, z: 7.4, y: 3.6, giro: 1.2, zona: "vigilancia", blando: true }, { id: "bin", x: 36.8, z: 4.5, y: 3.6, zona: "vigilancia" }, { id: "cajas", x: 30, z: 12.4, y: 3.6, giro: N, zona: "vigilancia", variante: 1 },
    // Dirección
    ...[50, 51.95, 53.9, 55.85].map((x) => ({ id: "libreria" as const, x, z: 14.2, giro: 0, zona: "direccion" })), { id: "libreria", x: 57.8, z: 18.2, giro: O, zona: "direccion" }, { id: "sofa", x: 46.6, z: 14.6, giro: 0, zona: "direccion" }, { id: "sofa", x: 44.6, z: 16, giro: E, zona: "direccion" }, { id: "plant", x: 43.6, z: 14.6, zona: "direccion", variante: 1 }, { id: "mesaJuntas", x: 48, z: 24.6, zona: "direccion" }, { id: "jardinera", x: 48.2, z: 19.6, giro: E, zona: "direccion" }, { id: "jardinera", x: 53.2, z: 21.6, giro: E, zona: "direccion" }, { id: "desk", x: 53.2, z: 17.2, giro: N, zona: "direccion" }, { id: "archivador", x: 51.4, z: 27.6, giro: N, zona: "direccion" }, { id: "archivador", x: 52, z: 27.6, giro: N, zona: "direccion", variante: 1 }, { id: "copiadora", x: 53.4, z: 27.55, giro: N, zona: "direccion" }, { id: "plant", x: 57.4, z: 19.8, zona: "direccion", variante: 1 }, { id: "camara", x: 43.02, y: 3.05, z: 27.4, giro: E, zona: "direccion" },
    // El despacho escondido
    { id: "desk", x: 62.2, z: 15.2, giro: O, zona: "escondite" }, { id: "libreria", x: 60.6, z: 14.2, giro: 0, zona: "escondite" }, { id: "archivador", x: 62.6, z: 18.4, giro: O, zona: "escondite", variante: 1 },
  ],
  tramos: [
    { id: "fibra", x0: 4.6, z0: 20.2, x1: 4.6, z1: 39.6, y: 3.02, zona: "oficina" }, { id: "fibra", x0: 13.4, z0: 4, x1: 13.4, z1: 19, y: 2.94, zona: "pasillo" }, { id: "fibra", x0: 25, z0: 5.3, x1: 41, z1: 5.3, y: 6.5, zona: "vigilancia" }, { id: "fibra", x0: 22.4, z0: 39.2, x1: 40.6, z1: 39.2, y: 3.42, zona: "recepcion" },
    { id: "conducto", x0: 3, z0: 27.6, x1: 21, z1: 27.6, y: 3.12, zona: "oficina", r: 0.24 }, { id: "bandeja", x0: 12.5, z0: 4, x1: 12.5, z1: 19, y: 2.9, zona: "pasillo", n: 5 }, { id: "conducto", x0: 17, z0: 4, x1: 17, z1: 19, y: 2.9, zona: "pasillo", r: 0.24 }, { id: "bandeja", x0: 25, z0: 4.5, x1: 41, z1: 4.5, y: 6.5, zona: "vigilancia", n: 6 }, { id: "conducto", x0: 25, z0: 12.2, x1: 41, z1: 12.2, y: 6.55, zona: "vigilancia", r: 0.2 }, { id: "conducto", x0: 25, z0: 11.9, x1: 41, z1: 11.9, y: 2.95, zona: "comedor", r: 0.2 }, { id: "tubos", x0: 23.7, z0: 4, x1: 23.7, z1: 13, y: 6.4, zona: "escalera", r: 0.08, n: 2 },
  ],
  letreros: [
    { texto: { es: "PLANTA −1", en: "LEVEL −1" }, x: 36, y: 2.55, z: 40, mira: "n", ancho: 3.6, alto: 0.7, zona: "recepcion", estilo: "letras", color: "#bfe6f0" },
    { texto: { es: "PATIO", en: "COURT" }, x: 32, y: 3.3, z: 31, mira: "s", ancho: 2.4, alto: 0.42, zona: "recepcion", estilo: "placa", color: "#1f6a74" },
    { texto: { es: "OFICINAS", en: "OFFICES" }, x: 22, y: 2.96, z: 36, mira: "e", ancho: 1.5, alto: 0.3, zona: "recepcion", estilo: "placa", color: "#2c4a86" },
    { texto: { es: "VIGILANCIA", en: "SURVEILLANCE" }, x: 34, y: 7.3, z: 14, mira: "s", ancho: 5.4, alto: 0.72, zona: "patio", estilo: "letras", color: "#bfe6f0" }, { texto: { es: "COMEDOR", en: "CANTEEN" }, x: 28, y: 2.94, z: 14, mira: "s", ancho: 1.5, alto: 0.3, zona: "patio", estilo: "placa", color: "#3c5a68" }, { texto: { es: "DIRECCIÓN", en: "MANAGEMENT" }, sub: { es: "Con pase", en: "Pass holders" }, x: 42, y: 2.94, z: 18, mira: "o", ancho: 1.6, alto: 0.36, zona: "patio", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "SALA DE JUNTAS", en: "MEETING ROOM" }, x: 9, y: 2.95, z: 20, mira: "s", ancho: 1.6, alto: 0.3, zona: "oficina", estilo: "placa", color: "#2c4a86" }, { texto: { es: "ZONA DE TORRETAS", en: "TURRET ZONE" }, sub: { es: "Lleve la acreditación a la vista", en: "Keep your badge visible" }, x: 15, y: 3.02, z: 20, mira: "s", ancho: 2, alto: 0.42, zona: "oficina", estilo: "aviso" }, { texto: { es: "ESCALERA  ↑", en: "STAIRS  ↑" }, x: 18, y: 2.9, z: 9, mira: "o", ancho: 1.3, alto: 0.28, zona: "pasillo", estilo: "placa" },
    { texto: { es: "ALTO", en: "HALT" }, x: 15.4, y: 0, z: 17, mira: "s", ancho: 2.6, alto: 0.9, zona: "pasillo", estilo: "suelo", color: "#d9b13a" }, { texto: { es: "TORRETAS 0907", en: "TURRETS 0907" }, x: 17.05, y: 1.13, z: 34.585, mira: "s", ancho: 0.3, alto: 0.22, zona: "oficina", estilo: "nota" },
    { texto: { es: "SILENCIO, POR FAVOR", en: "QUIET, PLEASE" }, x: 33.6, y: 2.55, z: 4, mira: "s", ancho: 1.5, alto: 0.4, zona: "comedor", estilo: "placa", color: "#3c5a68" },
    { texto: { es: "CÁM 2 · PASILLO", en: "CAM 2 · CORRIDOR" }, x: 30.2, y: 4.94, z: 4, mira: "s", ancho: 1.1, alto: 0.16, zona: "vigilancia", estilo: "placa" }, { texto: { es: "CÁM 1 · PATIO", en: "CAM 1 · COURT" }, x: 33, y: 4.94, z: 4, mira: "s", ancho: 1.1, alto: 0.16, zona: "vigilancia", estilo: "placa" }, { texto: { es: "CÁM 3 · DIRECCIÓN", en: "CAM 3 · MANAGEMENT" }, x: 35.8, y: 4.94, z: 4, mira: "s", ancho: 1.1, alto: 0.16, zona: "vigilancia", estilo: "placa" },
    { texto: { es: "SOLES DEL PATIO", en: "COURT SUNLAMPS" }, sub: { es: "De 9 a 18 h · No mirar de frente", en: "9 am to 6 pm · Do not look directly" }, x: 40, y: 5.65, z: 13, mira: "n", ancho: 1.3, alto: 0.32, zona: "vigilancia", estilo: "aviso" }, { texto: { es: "MONTACARGAS", en: "GOODS LIFT" }, sub: { es: "Planta −2", en: "Level −2" }, x: 58, y: 3.02, z: 23.5, mira: "o", ancho: 1.8, alto: 0.4, zona: "direccion", estilo: "placa" },
  ],
  // Una tira de latón en el suelo lleva del ascensor a la sala de vigilancia: por la oficina, el pasillo y la escalera
  rayas: [
    { puntos: [[31.5, 39.9], [31.5, 36], [22.1, 36]], color: LATON, ancho: 0.06, zona: "recepcion" }, { puntos: [[20.9, 36], [19.6, 36], [19.6, 21.6], [15, 21.6], [15, 20.1]], color: LATON, ancho: 0.06, zona: "oficina" },
    { puntos: [[15, 18.9], [15, 9], [17.9, 9]], color: LATON, ancho: 0.06, zona: "pasillo" }, { puntos: [[19.1, 9], [19.85, 9], [19.85, 12.4], [21.5, 12.4], [21.5, 11.9]], color: LATON, ancho: 0.06, zona: "escalera" },
  ],
  manchas: [
    { tipo: "scorch", x: 56.9, z: 15.3, w: 1.5, d: 0.3, giro: 0.5, zona: "direccion" }, // (roce de la hoja en la moqueta)
    { tipo: "stain", x: 29.6, z: 36.6, w: 2.4, d: 1.8, zona: "recepcion" }, { tipo: "scorch", x: 32.4, z: 32, w: 1.6, d: 1.2, zona: "recepcion" }, { tipo: "puddle", x: 33.6, z: 21.6, w: 3.6, d: 2.6, giro: 0.4, zona: "patio" }, { tipo: "puddle", x: 28.4, z: 24, w: 2.4, d: 1.8, giro: 1.2, zona: "patio" }, { tipo: "stain", x: 32.6, z: 28.6, w: 2, d: 1.4, zona: "patio" }, { tipo: "stain", x: 30, z: 20.6, w: 1.6, d: 2.2, giro: 0.6, zona: "patio" }, { tipo: "crack", x: 36.8, z: 22.4, w: 3, d: 1.8, giro: 0.9, zona: "patio" },
    { tipo: "stain", x: 12.2, z: 26.6, w: 2.4, d: 1.6, zona: "oficina" }, { tipo: "scorch", x: 13, z: 36, w: 2, d: 1.8, zona: "oficina" }, { tipo: "stain", x: 5, z: 33.4, w: 1.6, d: 2.4, giro: 0.5, zona: "oficina" }, { tipo: "scorch", x: 15.8, z: 15.6, w: 1.8, d: 1.8, zona: "pasillo" }, { tipo: "scorch", x: 13.2, z: 11.6, w: 1.6, d: 1.6, zona: "pasillo" }, { tipo: "stain", x: 15.6, z: 8.4, w: 1.4, d: 2, zona: "pasillo" }, { tipo: "stain", x: 31, z: 7.4, w: 1.8, d: 1.4, zona: "comedor" }, { tipo: "stain", x: 50.6, z: 21.6, w: 2.2, d: 2, zona: "direccion" }, { tipo: "stain", x: 28.6, z: 8.6, y: 3.6, w: 2, d: 1.6, zona: "vigilancia" },
  ],
  cofres: [{ id: "escondite", x: 60.4, z: 18.3, giro: N, zona: "escondite" }, { id: "vigilancia", x: 38.4, z: 11.9, y: 3.6, giro: N, zona: "vigilancia" }, { id: "reserva", x: 40.38, z: 6.4, y: 3.6, giro: O, zona: "vigilancia", con: "sinOjos" }],
  // Las tres que dan a los monitores y a las oficinas: rotas las tres, se abre el armario de la sala de vigilancia
  vigilancia: [{ id: "sinOjos", refuerzo: "vistos", reserva: { x: 40.97, z: 6.4, y: 3.6, mira: "o", zona: "vigilancia" }, camaras: [
    { x: 21, y: 3, z: 21, mira: "o", hacia: [14.4, 0, 21.4], zona: "oficina" }, { x: 17, y: 2.75, z: 19, mira: "n", hacia: [14.8, 0, 13], barre: 0.35, zona: "pasillo", monitor: 0 }, { x: 24.4, y: 6.6, z: 14, mira: "s", hacia: [30, 0, 21.6], zona: "patio", monitor: 1 },
  ] }],

  pantallas: [
    { x: 30.2, y: 5.75, z: 4, mira: "s", ancho: 2.5, alto: 1.4, zona: "vigilancia", camara: { x: 17.4, y: 2.9, z: 18.3, hacia: [14, 1, 7], zona: "pasillo", fov: 66 } },
    { x: 33, y: 5.75, z: 4, mira: "s", ancho: 2.5, alto: 1.4, zona: "vigilancia", camara: { x: 24.5, y: 6.4, z: 14.8, hacia: [32.6, 3.8, 23], zona: "patio", fov: 62 } },
    { x: 35.8, y: 5.75, z: 4, mira: "s", ancho: 2.5, alto: 1.4, zona: "vigilancia", camara: { x: 43.5, y: 3, z: 27.2, hacia: [54.5, 1, 20.5], zona: "direccion", fov: 70 } },
  ],

  pasos: [
    { id: "llegar", texto: { es: "Entra en recepción", en: "Enter reception" }, en: [31.5, 1.7, 37] },
    { id: "vigilancia", texto: { es: "Llega a la sala de vigilancia", en: "Reach the surveillance room" }, en: [32.4, 5.2, 7] },
    { id: "soles", texto: { es: "Enciende los soles del patio", en: "Switch on the court sunlamps" }, en: [40, 5, 12] },
    { id: "tirador", texto: { es: "Acaba con el tirador", en: "Take out the sniper" }, en: [32, 4.8, 22] },
    { id: "salir", texto: { es: "Llega al montacargas", en: "Reach the goods lift" }, en: [56.6, 1.7, 23.5], salida: true },
    { id: "montacargas", texto: { es: "Entra en el montacargas", en: "Step into the goods lift" }, en: [60.4, 1.7, 23.5], salida: true },
  ],

  aparatos: [
    { id: "cabina", x: 41, y: 1.5, z: 12.45, mira: "o", zona: "comedor", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin2", x: 29.4, y: 1.5, z: 40, mira: "n", zona: "recepcion", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
    { id: "pase", x: 31.45, y: 4.385, z: 6.02, mira: "s", zona: "vigilancia", usar: { es: "Coger el pase de Dirección", en: "Take the executive pass" }, al: [{ hacer: "llave", id: "pase" }], forma: "tarjeta", radio: 1.5 },
    { id: "torretas", x: 32.9, y: 4.6, z: 5.9, mira: "s", zona: "vigilancia", usar: { es: "Apagar las torretas", en: "Switch the turrets off" }, al: [{ hacer: "torretas", id: "torreta", modo: "apagadas" }, { hacer: "torretas", id: "torretas-dir", modo: "apagadas" }], forma: "nada", radio: 1.5 },
    { id: "lista", x: 34.5, y: 4.6, z: 6, mira: "s", zona: "vigilancia", usar: { es: "Clave 0907: volver las torretas", en: "Code 0907: turn the turrets" }, falta: { es: "Control de torretas: hace falta la clave", en: "Turret control: code required" }, necesita: ["clave"], al: [{ hacer: "torretas", id: "torreta", modo: "aliadas" }, { hacer: "torretas", id: "torretas-dir", modo: "aliadas" }], forma: "nada", radio: 1.5 },
    { id: "soles", x: 40, y: 4.95, z: 13, mira: "n", zona: "vigilancia", usar: { es: "Encender los soles", en: "Switch the sunlamps on" }, al: [{ hacer: "corriente" }, { hacer: "paso", id: "tirador" }, { hacer: "encuentro", id: "refuerzos" }], forma: "palanca", radio: 1.7 },
    { id: "estante", x: 57.6, y: 1.35, z: 16, mira: "o", zona: "direccion", usar: { es: "Tirar de la librería", en: "Pull the bookcase" }, al: [{ hacer: "abrir", puerta: "libreria" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.7 },
  ],

  encuentros: [
    { id: "vistos", zona: "oficina", tropa: [{ tipo: "cyberblade", x: 19, z: 37.6, tras: 2 }, { tipo: "drone", x: 15, z: 38, tras: 4 }] }, // (solo si te ve una cámara)
    { id: "tirador", zona: "patio", puesto: true, tropa: [{ tipo: "sniper", x: 32, z: 22.1, y: 3.6, mira: "s", fijo: 30 }], al: [{ hacer: "cumple", tipo: "eliminate" }, { hacer: "paso", id: "salir" }] },
    { id: "oficina", zona: "oficina", puesto: true, tropa: [{ tipo: "cyberpistol", x: 12.2, z: 25.8, mira: "s", ronda: [12.2, 37.6] }, { tipo: "cyberblade", x: 7.4, z: 27, mira: "e" }] },
    { id: "juntas", zona: "juntas", puesto: true, tropa: [{ tipo: "cyberpistol", x: 9.6, z: 13, mira: "s" }] },
    { id: "torreta", zona: "pasillo", puesto: true, tropa: [{ tipo: "turret", x: 15, z: 5.1, mira: "s" }] },
    { id: "refuerzos", zona: "recepcion", tropa: [{ tipo: "cyberrifle", x: 27, z: 36, tras: 3 }, { tipo: "cybershock", x: 31.6, z: 36.8, tras: 4.2 }, { tipo: "hound", x: 28.6, z: 34, tras: 6 }] },
    { id: "direccion", zona: "direccion", puesto: true, tropa: [{ tipo: "cyberpistol", x: 51, z: 17.8, mira: "o" }, { tipo: "cyberrifle", x: 50.8, z: 22.4, mira: "o" }] },
    { id: "torretas-dir", zona: "direccion", puesto: true, tropa: [{ tipo: "turret", x: 56.8, z: 21, mira: "o" }, { tipo: "turret", x: 56.8, z: 26.4, mira: "o" }] },
  ],
  disparadores: [
    { id: "clave", x0: 15.6, z0: 34.4, x1: 19.4, z1: 37, al: [{ hacer: "marca", id: "clave" }] }, // (la clave está pinchada en la mampara de ese puesto)
    { id: "inicio", x0: 30, z0: 41, x1: 33, z1: 44, al: [{ hacer: "paso", id: "llegar" }] },
    { id: "recepcion", x0: 22, z0: 31, x1: 41, z1: 39.4, al: [{ hacer: "paso", id: "vigilancia" }] },
    { id: "vigilancia", x0: 25, z0: 4, x1: 41, z1: 13, y0: 3, al: [{ hacer: "paso", id: "soles" }] },
    { id: "montacargas", x0: 53.6, z0: 19, x1: 58, z1: 28, necesita: ["limpio:tirador"], al: [{ hacer: "abrir", puerta: "montacargas" }, { hacer: "paso", id: "montacargas" }] },
    { id: "salida", x0: 59, z0: 22, x1: 62, z1: 25, necesita: ["limpio:tirador"], al: [{ hacer: "ganar" }] },
  ],
};
