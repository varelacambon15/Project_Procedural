// Etapa 1 · Nivel 1. El vestíbulo, la enfermería, la garita, las máquinas y el núcleo de un centro de datos
// abandonado, sin corriente. Enseña lo básico sin decirlo: andar y mirar (inmersión), disparar y cubrirse
// (vestíbulo), una llave y una puerta (enfermería → garita), alturas y flancos (máquinas), aguantar un sitio (núcleo).
// El edificio es un ocho: se sale del vestíbulo por arriba y se vuelve por abajo. Lo que se busca se ve desde el principio: el
// núcleo, a través de los cristales del control de acceso, y el ascensor, sin corriente, en la pared sur del vestíbulo.
import type { Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI;
const VERDE = 0x3a8063, OCRE = 0xa87b30, AZUL = 0x41789a;
const FRIA = 0xdfeaf2, CALIDA = 0xffecd2, CIAN = 0x7fd4ea, ROJA = 0xff6446, AMBAR = 0xffd2a4;

export const E1N1: Nivel = {
  id: "e1-l1", ancho: 62, fondo: 47,
  // i inmersión · e esclusa · v vestíbulo (u bajo la entreplanta) · f enfermería · c control de acceso · d depósito · n núcleo (N tarima)
  // k muelle de carga · m máquinas · t túnel de servicio · a ascensor · x escondite. Mayúsculas: el vano de la puerta de cada sitio.
  // Arriba: M entreplanta · S garita de seguridad (w sus cristaleras) · P galería técnica.
  plantas: [
    [
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..............................................................",
      "..................fffffffff...................................",
      "..................fffffffff...................................",
      "..................fffffffff...................................",
      "..................fffffffff...................................",
      "..................fffffffff...................................",
      "..................fffffffff...................................",
      "........................FF..............nnnnnnnnnnnnnnnnnnn...",
      "................uuuuuuuuuuuuuuuu.ddddd..nnnnnnnnnnnnnnnnnnn...",
      "................uuuuuuuuuuuuuuuu.ddddd..nnnnnnnnnnnnnnnnnnn...",
      "................uuuuuuuuuuuuuuuu.ddddd..nnnnnnnnnnnnnnnnnnn...",
      "................uuuuuuuuuuuuuuuu.ddddd..nnnnnnnnnnnnnnnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv.ddddd..nnnnnnnnnnnnnnnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv..DD....nnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv..DD....nnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.eee.vvvvvvvvvvvvvvvvCccccccCnnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiiiIeeeEvvvvvvvvvvvvvvvvCccccccCnnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiiiIeeeEvvvvvvvvvvvvvvvvCccccccCnnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.eee.vvvvvvvvvvvvvvvvCccccccCnnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv........nnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv........nnnnnnNNNNNNNNnnnnn...",
      "..iiiiiiiii.....vvvvvvvvvvvvvvvv........nnnnnnnnnnnnnnnnnnn...",
      "................vvvvvvvvvvvvvvvv........nnnnnnnnnnnnnnnnnnn...",
      "................vvvvvvvvvvvvvvvv........nnnnnnnnnnnnnnnnnnn...",
      "................vvvvvvvvvvvvvvvv........nnnnnnnnnnnnnnnnnnn...",
      "................vvvvvvvvvvvvvvvv........nnnnnnnnnnnnnnnnnnn...",
      "...................AAA...TT.............nnnnnnnnnnnnnnnnnnn...",
      "...................aaa...tt.............nnnnnnnnnnnnnnnnnnn...",
      "...................aaa...tt.........................kkkk......",
      "...................aaa...tt.........................kkkk......",
      ".........................tt.........................kkkk......",
      ".........................tt..mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".........................tt..mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".........................tt..mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".........................tt..mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".........................ttTTmmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".........................ttTTmmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".............................mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
      ".............................mmmmmmmmmmmmmmmmmmmmmmmmmmmXxxxx.",
      ".............................mmmmmmmmmmmmmmmmmmmmmmmmmmmXxxxx.",
      ".............................mmmmmmmmmmmmmmmmmmmmmmmmmmm.xxxx.",
      ".............................mmmmmmmmmmmmmmmmmmmmmmmmmmm......",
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
      "................MMMMMMMMMMMMMMMM.SSSSSS.......................",
      "................MMMMMMMMMMMMMMMMQSSSSSS.......................",
      "................MMMMMMMMMMMMMMMMQSSSSSS.......................",
      "................MMMMMMMMMMMMMMMM.SSSSSSw......................",
      ".................................SSSSSSw......................",
      "................................wSSSSSSw......................",
      "................................wSSSSSSw......................",
      "................................wSSSSSSw......................",
      "................................wSSSSSSw......................",
      "................................wSSSSSSw......................",
      "................................wSSSSSS.......................",
      "................................wSSSSSSQ......................",
      ".................................SSSSSSQ......................",
      "...................................GG.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "..................................PPP.........................",
      "...................................GG.........................",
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
    i: { zona: "inmersion", suelo: 0, techo: 3.4 }, I: { zona: "inmersion", suelo: 0, techo: 2.6 }, e: { zona: "esclusa", suelo: 0, techo: 2.8 }, E: { zona: "esclusa", suelo: 0, techo: 2.6 },
    v: { zona: "vestibulo", suelo: 0, techo: 8 }, u: { zona: "vestibulo", suelo: 0, techo: 3.2, cielo: "placas" }, M: { zona: "vestibulo", suelo: 3.6, techo: 8 },
    f: { zona: "enfermeria", suelo: 0, techo: 3 }, F: { zona: "enfermeria", suelo: 0, techo: 2.6 }, c: { zona: "acceso", suelo: 0, techo: 3.2 }, C: { zona: "acceso", suelo: 0, techo: 2.8 },
    d: { zona: "deposito", suelo: 0, techo: 3.2 }, D: { zona: "deposito", suelo: 0, techo: 2.6 }, n: { zona: "nucleo", suelo: 0, techo: 10 }, N: { zona: "nucleo", suelo: 1, techo: 10 },
    k: { zona: "carga", suelo: 0, techo: 4.2 }, m: { zona: "maquinas", suelo: 0, techo: 7.4 }, t: { zona: "tunel", suelo: 0, techo: 2.8 }, T: { zona: "tunel", suelo: 0, techo: 2.6 },
    a: { zona: "ascensor", suelo: 0, techo: 2.8 }, A: { zona: "ascensor", suelo: 0, techo: 2.6 }, x: { zona: "escondite", suelo: 0, techo: 2.6 }, X: { zona: "escondite", suelo: 0, techo: 2.3 },
    S: { zona: "garita", suelo: 3.6, techo: 6.8 }, Q: { zona: "garita", suelo: 3.6, techo: 6.2 }, w: { zona: "garita", suelo: 4.5, techo: 6.3 }, P: { zona: "galeria", suelo: 3.6, techo: 6.4 }, G: { zona: "galeria", suelo: 3.6, techo: 6.2 },
  },
  zonas: {
    inmersion: { nombre: { es: "Sala de inmersión", en: "Immersion room" }, muro: "panel", piso: "tecnico", cielo: "placas", ambiente: [[0.075, 0.085, 0.1], [0.2, 0.21, 0.22]], pilar: 3.4 },
    esclusa: { nombre: { es: "Esclusa", en: "Airlock" }, muro: "tecnico", piso: "chapa", cielo: "losa", ambiente: [[0.06, 0.07, 0.085], [0.16, 0.18, 0.2]] },
    vestibulo: { nombre: { es: "Vestíbulo", en: "Lobby" }, muro: "panel", piso: "terrazo", cielo: "vigas", ambiente: [[0.07, 0.075, 0.09], [0.19, 0.19, 0.19]], pilar: 4 },
    enfermeria: { nombre: { es: "Enfermería", en: "Infirmary" }, muro: "azulejo", piso: "vinilo", cielo: "placas", ambiente: [[0.07, 0.085, 0.085], [0.24, 0.25, 0.24]], pilar: 0 },
    acceso: { nombre: { es: "Control de acceso", en: "Access control" }, muro: "tecnico", piso: "tecnico", cielo: "placas", ambiente: [[0.05, 0.055, 0.07], [0.17, 0.185, 0.2]], pilar: 3 },
    deposito: { nombre: { es: "Depósito", en: "Stores" }, muro: "chapa", piso: "epoxi", cielo: "losa", ambiente: [[0.05, 0.05, 0.05], [0.17, 0.16, 0.14]] },
    garita: { nombre: { es: "Garita de seguridad", en: "Security office" }, muro: "panel", piso: "tecnico", cielo: "placas", ambiente: [[0.07, 0.07, 0.075], [0.17, 0.17, 0.165]], pilar: 0 },
    galeria: { nombre: { es: "Galería técnica", en: "Service gallery" }, muro: "hormigon", piso: "chapa", cielo: "losa", ambiente: [[0.06, 0.055, 0.055], [0.13, 0.13, 0.125]] },
    maquinas: { nombre: { es: "Sala de máquinas", en: "Plant room" }, muro: "hormigon", piso: "epoxi", cielo: "nave", ambiente: [[0.075, 0.066, 0.06], [0.17, 0.16, 0.145]], pilar: 4.5 },
    tunel: { nombre: { es: "Túnel de servicio", en: "Service tunnel" }, muro: "hormigon", piso: "epoxi", cielo: "losa", ambiente: [[0.05, 0.05, 0.05], [0.13, 0.125, 0.115]] },
    carga: { nombre: { es: "Muelle de carga", en: "Loading bay" }, muro: "chapa", piso: "chapa", cielo: "losa", ambiente: [[0.05, 0.05, 0.055], [0.15, 0.15, 0.15]] },
    nucleo: { nombre: { es: "Núcleo", en: "Core" }, muro: "nucleo", piso: "tecnico", cielo: "nave", ambiente: [[0.055, 0.06, 0.08], [0.15, 0.18, 0.21]], pilar: 3.8 },
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.04, 0.04, 0.045], [0.25, 0.24, 0.22]] },
    escondite: { nombre: { es: "Detrás del cuadro 4", en: "Behind panel 4" }, muro: "hormigon", piso: "epoxi", cielo: "losa", ambiente: [[0.09, 0.075, 0.055], [0.11, 0.095, 0.07]] },
  },
  inicio: { x: 6.1, z: 21, mira: "e" }, niebla: { color: 0x0b1016, cerca: 14, lejos: 75 }, foco: [30, 37.4], contrarreloj: 300,

  escaleras: [
    { x: 18, z: 16.82, y0: 0, y1: 3.6, ancho: 1.5, sube: "e", zona: "vestibulo" },
    { x: 50.4, z: 35.82, y0: 0, y1: 3.6, ancho: 1.5, sube: "o", zona: "maquinas" },
    { x: 57.7, z: 24, y0: 0, y1: 3.6, ancho: 1.5, sube: "s", zona: "nucleo" },
    { x: 44.5, z: 21, y0: 0, y1: 1, ancho: 3.4, sube: "e", zona: "nucleo", maciza: true }, { x: 55.5, z: 21, y0: 0, y1: 1, ancho: 3.4, sube: "o", zona: "nucleo", maciza: true },
  ],
  pasarelas: [
    { x0: 23.4, x1: 25.2, z0: 16, z1: 17.6, y: 3.6, zona: "vestibulo", baranda: "se" },
    { x0: 34.2, x1: 45, z0: 35, z1: 36.6, y: 3.6, zona: "maquinas", baranda: "os", patas: true },
    { x0: 40, x1: 41.8, z0: 22.6, z1: 29.4, y: 3.6, zona: "nucleo", baranda: "ne", patas: true },
    { x0: 40, x1: 59, z0: 29.4, z1: 32, y: 3.6, zona: "nucleo", patas: true },
  ],
  barandas: [
    { x0: 16, z0: 16, x1: 23.4, z1: 16, y: 3.6, zona: "vestibulo", cristal: true }, { x0: 25.2, z0: 16, x1: 32, z1: 16, y: 3.6, zona: "vestibulo", cristal: true },
    { x0: 41.8, z0: 29.4, x1: 56.9, z1: 29.4, y: 3.6, zona: "nucleo" },
    { x0: 46, z0: 17, x1: 54, z1: 17, y: 1, zona: "nucleo" }, { x0: 46, z0: 25, x1: 54, z1: 25, y: 1, zona: "nucleo" }, { x0: 46, z0: 17, x1: 46, z1: 19.3, y: 1, zona: "nucleo" }, { x0: 46, z0: 22.7, x1: 46, z1: 25, y: 1, zona: "nucleo" }, { x0: 54, z0: 17, x1: 54, z1: 19.3, y: 1, zona: "nucleo" }, { x0: 54, z0: 22.7, x1: 54, z1: 25, y: 1, zona: "nucleo" },
  ],
  ventanas: [{ eje: "x", en: 32.5, a: 17, b: 24, y0: 4.5, y1: 6.3, zona: "garita" }, { eje: "x", en: 39.5, a: 15, b: 22, y0: 4.5, y1: 6.3, zona: "garita" }],

  puertas: [
    { id: "inmersion", x: 11.5, z: 21, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "inmersion" },
    { id: "esclusa", x: 15.5, z: 21, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "esclusa" },
    { id: "enfermeria", x: 25, z: 11.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "enfermeria" },
    { id: "garita", x: 32.5, z: 14, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "garita", cierre: "llave", llave: "tarjeta" },
    { id: "galeria", x: 36, z: 25.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "galeria" },
    { id: "maquinas", x: 36, z: 34.5, y: 3.6, ancho: 2, alto: 2.6, eje: "x", zona: "galeria" },
    { id: "acceso", x: 32.5, z: 21, y: 0, ancho: 4, alto: 2.8, eje: "z", zona: "acceso", tipo: "cristal", cierre: "corriente" },
    { id: "nucleo", x: 39.5, z: 21, y: 0, ancho: 4, alto: 2.8, eje: "z", zona: "acceso", tipo: "cristal", cierre: "corriente" },
    { id: "deposito", x: 35, z: 18, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "deposito", cierre: "codigo" },
    { id: "tunel", x: 28, z: 40, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "tunel" },
    { id: "atajo", x: 26, z: 30.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "tunel", cierre: "otroLado", desde: "s" },
    { id: "carga", x: 54, z: 33.5, y: 0, ancho: 4, alto: 4.2, eje: "x", zona: "carga", tipo: "carga", cierre: "guion" },
    { id: "pasarela", x: 39.5, z: 24, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "garita", cierre: "otroLado", desde: "e" },
    { id: "ascensor", x: 20.5, z: 30.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor", cierre: "guion" },
    { id: "panel", x: 56.02, z: 43, y: 0, ancho: 2, alto: 2.3, eje: "z", zona: "maquinas", tipo: "panel", cierre: "guion", desde: "o" },
  ],

  lamparas: [
    // Inmersión: la única sala con batería propia
    { tipo: "louver", x: 4.6, y: 3.4, z: 21, zona: "inmersion", giro: E, largo: 2.4, color: CIAN, k: 0.62, de: "siempre" }, { tipo: "louver", x: 8.4, y: 3.4, z: 18.4, zona: "inmersion", largo: 2.4, color: FRIA, k: 0.9 }, { tipo: "louver", x: 8.4, y: 3.4, z: 23.6, zona: "inmersion", largo: 2.4, color: FRIA, k: 0.9 },
    { tipo: "bulkhead", x: 10.96, y: 2.95, z: 21, zona: "inmersion", giro: O, color: AMBAR, k: 0.5, de: "emergencia" },
    { tipo: "slab", x: 13.5, y: 2.8, z: 21, zona: "esclusa", giro: E, largo: 1.6, color: CIAN, k: 0.75, de: "corriente" }, { tipo: "bulkhead", x: 13.5, y: 2.35, z: 19.04, zona: "esclusa", giro: 0, color: ROJA, k: 0.26, de: "emergencia" },
    // Vestíbulo: campanas colgadas de las vigas; sin corriente quedan los apliques de emergencia y lo que entra del núcleo
    ...[[19.4, 20], [19.4, 26], [25, 23.2], [29, 27.4], [29, 19.4], [22.6, 18.6]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 8, z, zona: "vestibulo", cuelga: 2.3, color: CALIDA, k: 3.3, alcance: 17 })),
    ...[18.5, 23, 28.5].map((x) => ({ tipo: "slab" as const, x, y: 3.2, z: 14, zona: "vestibulo", largo: 1.8, color: CALIDA, k: 0.75 })), ...[19, 27.5].map((x) => ({ tipo: "slab" as const, x, y: 8, z: 14, zona: "vestibulo", largo: 2.4, color: CALIDA, k: 1.9 })),
    { tipo: "bulkhead", x: 16.04, y: 2.95, z: 21, zona: "vestibulo", giro: E, color: AMBAR, k: 0.62, de: "emergencia" }, { tipo: "bulkhead", x: 25, y: 2.75, z: 12.04, zona: "vestibulo", giro: 0, color: 0x8fd8c0, k: 0.8, de: "emergencia" }, { tipo: "bulkhead", x: 31.96, y: 3.3, z: 25.6, zona: "vestibulo", giro: O, color: ROJA, k: 0.5, de: "emergencia" }, { tipo: "bulkhead", x: 26, y: 3.1, z: 29.96, zona: "vestibulo", giro: N, color: ROJA, k: 0.34, de: "emergencia" }, { tipo: "bulkhead", x: 31.96, y: 6.55, z: 14, zona: "vestibulo", giro: O, color: AMBAR, k: 0.7, de: "emergencia" }, { tipo: "bulkhead", x: 16.04, y: 6, z: 27, zona: "vestibulo", giro: E, color: AMBAR, k: 0.8, de: "emergencia" },
    // Enfermería
    { tipo: "louver", x: 20.6, y: 3, z: 8, giro: E, largo: 2.6, zona: "enfermeria", color: 0xeaf6f2, k: 0.95 }, { tipo: "louver", x: 24.4, y: 3, z: 8, giro: E, largo: 2.6, zona: "enfermeria", color: 0xeaf6f2, k: 0.95, estado: "flick" }, { tipo: "bulkhead", x: 22, y: 2.72, z: 5.04, zona: "enfermeria", giro: 0, color: 0x9fe0cc, k: 0.62, de: "emergencia" }, { tipo: "sconce", x: 18.04, y: 1.9, z: 9.6, zona: "enfermeria", giro: E, color: CALIDA, k: 0.4, de: "siempre" },
    // Control de acceso y depósito
    { tipo: "slab", x: 34.5, y: 3.2, z: 21, zona: "acceso", giro: E, largo: 2.6, color: FRIA, k: 0.9 }, { tipo: "slab", x: 37.5, y: 3.2, z: 21, zona: "acceso", giro: E, largo: 2.6, color: FRIA, k: 0.9 }, { tipo: "bulkhead", x: 36, y: 2.85, z: 22.96, zona: "acceso", giro: N, color: ROJA, k: 0.37, de: "emergencia" },
    { tipo: "cage", x: 35.5, y: 3.2, z: 14.5, zona: "deposito", largo: 2, color: CALIDA, k: 0.9 },
    // Garita: flexos ámbar y el resplandor de los monitores
    { tipo: "slab", x: 36, y: 6.8, z: 15.4, zona: "garita", largo: 2.2, color: CALIDA, k: 1.7 }, { tipo: "slab", x: 36, y: 6.8, z: 21.4, zona: "garita", largo: 2.2, color: CALIDA, k: 1.7 }, { tipo: "bulkhead", x: 36, y: 6.4, z: 12.04, zona: "garita", giro: 0, color: AMBAR, k: 0.6, de: "emergencia" }, { tipo: "bar", x: 34.6, y: 5.2, z: 20.5, zona: "garita", color: 0x86cfe6, k: 0.9, de: "siempre", oculta: true, alcance: 7 },
    // Galería técnica
    { tipo: "cage", x: 35.5, y: 6.4, z: 28, zona: "galeria", giro: E, largo: 1.4, color: CALIDA, k: 0.6 }, { tipo: "cage", x: 35.5, y: 6.4, z: 32, zona: "galeria", giro: E, largo: 1.4, color: CALIDA, k: 0.6, estado: "flick" }, { tipo: "bulkhead", x: 34.04, y: 5.7, z: 27.4, zona: "galeria", giro: E, color: ROJA, k: 0.26, de: "emergencia" }, { tipo: "bulkhead", x: 36.96, y: 5.7, z: 32.2, zona: "galeria", giro: O, color: AMBAR, k: 0.42, de: "emergencia" },
    // Sala de máquinas
    ...[[32.5, 40], [38.5, 38.8], [44.5, 38.8], [50.5, 41], [38.5, 44.2], [45.5, 44.2]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 7.4, z, zona: "maquinas", cuelga: 1.9, color: CALIDA, k: 2.7, alcance: 15 })),
    { tipo: "flood", x: 30.4, y: 4.6, z: 37.4, zona: "maquinas", giro: E, color: 0xffb45c, k: 1.9, de: "siempre", oculta: true, alcance: 12 }, { tipo: "bulkhead", x: 29.04, y: 3.3, z: 37.4, zona: "maquinas", giro: E, color: AMBAR, k: 0.8, de: "siempre" }, { tipo: "bulkhead", x: 36, y: 6.75, z: 35.04, zona: "maquinas", giro: 0, color: AMBAR, k: 0.7, de: "emergencia" }, { tipo: "bulkhead", x: 41.5, y: 3.2, z: 45.96, zona: "maquinas", giro: N, color: ROJA, k: 0.59, de: "emergencia" }, { tipo: "bulkhead", x: 50, y: 3.2, z: 45.96, zona: "maquinas", giro: N, color: ROJA, k: 0.53, de: "emergencia" }, { tipo: "bulkhead", x: 55.96, y: 3.4, z: 38.6, zona: "maquinas", giro: O, color: AMBAR, k: 0.9, de: "emergencia" }, { tipo: "bulkhead", x: 45, y: 3, z: 35.04, zona: "maquinas", giro: 0, color: AMBAR, k: 0.7, de: "emergencia" },
    { tipo: "bar", x: 55.75, y: 0.14, z: 43, zona: "maquinas", color: 0xffb060, k: 0.34, de: "siempre", oculta: true, alcance: 3 }, // (la rendija del cuadro 4)
    { tipo: "cage", x: 26, y: 2.8, z: 33.6, zona: "tunel", giro: E, largo: 1.4, color: CALIDA, k: 0.55 }, { tipo: "cage", x: 26, y: 2.8, z: 38, zona: "tunel", giro: E, largo: 1.4, color: CALIDA, k: 0.55 }, { tipo: "bulkhead", x: 25.04, y: 2.4, z: 36, zona: "tunel", giro: E, color: ROJA, k: 0.22, de: "emergencia" },
    { tipo: "slab", x: 54, y: 4.2, z: 32.7, zona: "carga", largo: 2.6, color: FRIA, k: 1 }, { tipo: "slab", x: 54, y: 4.2, z: 34.4, zona: "carga", largo: 2.6, color: FRIA, k: 1 },
    // Núcleo: luz fría en alto, el corazón azul y, sin corriente, brasas rojas a ras de suelo
    ...[[43.5, 14.5], [43.5, 27], [50, 13.4], [50, 28], [56, 15], [56, 26]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 10, z, zona: "nucleo", cuelga: 2.6, color: 0xcfe6f5, k: 3.7, alcance: 18 })),
    { tipo: "bar", x: 47.6, y: 4.4, z: 21, zona: "nucleo", color: 0x59c8f0, k: 2.1, oculta: true, alcance: 13 }, { tipo: "bar", x: 52.4, y: 4.4, z: 21, zona: "nucleo", color: 0x59c8f0, k: 2.1, oculta: true, alcance: 13 }, { tipo: "bar", x: 47.6, y: 3.2, z: 21, zona: "nucleo", color: ROJA, k: 0.93, de: "emergencia", oculta: true, alcance: 13 }, { tipo: "bar", x: 52.4, y: 3.2, z: 21, zona: "nucleo", color: ROJA, k: 0.81, de: "emergencia", oculta: true, alcance: 12 },
    { tipo: "bulkhead", x: 40.04, y: 3.3, z: 17.6, zona: "nucleo", giro: E, color: ROJA, k: 0.56, de: "emergencia" }, { tipo: "bulkhead", x: 58.96, y: 3.2, z: 21.4, zona: "nucleo", giro: O, color: ROJA, k: 0.56, de: "emergencia" }, { tipo: "bulkhead", x: 50, y: 3.1, z: 31.96, zona: "nucleo", giro: N, color: AMBAR, k: 0.9, de: "emergencia" }, { tipo: "bulkhead", x: 50, y: 4.4, z: 11.04, zona: "nucleo", giro: 0, color: AMBAR, k: 0.9, de: "emergencia" },
    { tipo: "slab", x: 20.5, y: 2.8, z: 32.5, largo: 1.6, zona: "ascensor", color: 0xfff0d8, k: 1.1 }, { tipo: "sconce", x: 59, y: 1.7, z: 44.96, zona: "escondite", giro: N, color: 0xffb060, k: 0.7, de: "siempre" },
  ],

  muebles: [
    // Inmersión
    { id: "capsula", x: 3.5, z: 17.2, giro: E, zona: "inmersion", variante: 1 }, { id: "capsula", x: 3.5, z: 21, giro: E, zona: "inmersion", bateria: true }, { id: "capsula", x: 3.5, z: 24.8, giro: E, zona: "inmersion", variante: 1 },
    { id: "console", x: 8.2, z: 16.6, giro: 0, zona: "inmersion", bateria: true }, { id: "locker", x: 7, z: 25.5, giro: N, zona: "inmersion" }, { id: "locker", x: 8, z: 25.5, giro: N, zona: "inmersion", variante: 1 }, { id: "cart", x: 9.9, z: 24.7, giro: 0.2, zona: "inmersion" }, { id: "extinguisher", x: 10.7, z: 19.2, giro: O, zona: "inmersion" }, { id: "rack", x: 5.4, z: 16.62, giro: 0, zona: "inmersion" },
    { id: "arco", x: 13.4, z: 21, giro: E, zona: "esclusa" },
    // Vestíbulo
    { id: "mostrador", x: 25.6, z: 21.4, giro: O, zona: "vestibulo" }, { id: "torno", x: 30.2, z: 19.3, giro: E, zona: "vestibulo" }, { id: "torno", x: 30.2, z: 20.43, giro: E, zona: "vestibulo" }, { id: "torno", x: 30.2, z: 21.57, giro: E, zona: "vestibulo" }, { id: "torno", x: 30.2, z: 22.7, giro: E, zona: "vestibulo" },
    { id: "bancos", x: 19.4, z: 25.3, giro: 0, zona: "vestibulo" }, { id: "bancos", x: 19.5, z: 27.5, giro: N, zona: "vestibulo", variante: 1 }, { id: "plant", x: 16.7, z: 23.6, zona: "vestibulo", variante: 1 }, { id: "plant", x: 17, z: 29.3, zona: "vestibulo", variante: 1 }, { id: "plant", x: 31.3, z: 24.4, zona: "vestibulo", variante: 1 }, { id: "plant", x: 31.3, z: 17.4, zona: "vestibulo", variante: 1 },
    { id: "vending", x: 17.2, z: 12.55, giro: 0, zona: "vestibulo", variante: 1 }, { id: "vending", x: 18.4, z: 12.55, giro: 0, zona: "vestibulo" }, { id: "bin", x: 19.5, z: 12.4, zona: "vestibulo" }, { id: "extinguisher", x: 22.6, z: 12.3, giro: 0, zona: "vestibulo" }, { id: "cajas", x: 28.9, z: 28.9, giro: N, zona: "vestibulo" }, { id: "pallet", x: 31, z: 28.9, giro: 0.1, zona: "vestibulo" }, { id: "cajas", x: 28.6, z: 14, giro: 0.12, zona: "vestibulo", variante: 1 }, { id: "vallado", x: 23.4, z: 28.4, giro: 0.25, zona: "vestibulo" }, { id: "maleta", x: 22.3, z: 29.1, giro: 2.5, zona: "vestibulo" }, { id: "locker", x: 30.9, z: 12.5, giro: 0, zona: "vestibulo" }, { id: "locker", x: 29.9, z: 12.5, giro: 0, zona: "vestibulo", variante: 1 },
    { id: "archivador", x: 16.45, z: 13, y: 3.6, giro: E, zona: "vestibulo", variante: 1 }, { id: "archivador", x: 16.45, z: 13.6, y: 3.6, giro: E, zona: "vestibulo" }, { id: "desk", x: 20.4, z: 12.9, y: 3.6, giro: 0, zona: "vestibulo" }, { id: "bancos", x: 27.4, z: 12.5, y: 3.6, giro: 0, zona: "vestibulo" }, { id: "plant", x: 30.6, z: 12.7, y: 3.6, zona: "vestibulo", variante: 1 }, { id: "cart", x: 24.4, z: 12.7, y: 3.6, giro: 0.1, zona: "vestibulo" },
    // Enfermería
    { id: "cama", x: 19.4, z: 6.15, giro: 0, zona: "enfermeria" }, { id: "cama", x: 21.8, z: 6.15, giro: 0, zona: "enfermeria", variante: 1 }, { id: "cama", x: 24.2, z: 6.15, giro: 0, zona: "enfermeria" }, { id: "manta", x: 26.1, z: 6.6, giro: 0.08, zona: "enfermeria", blando: true }, { id: "cart", x: 22.4, z: 9.5, giro: 0.3, zona: "enfermeria", variante: 1 }, { id: "desk", x: 19.4, z: 10.1, giro: N, zona: "enfermeria", bateria: true }, { id: "shelf", x: 26.6, z: 8, giro: O, zona: "enfermeria" }, { id: "archivador", x: 26.65, z: 9.9, giro: O, zona: "enfermeria", variante: 1 },
    // Acceso y depósito
    { id: "arco", x: 35.4, z: 21, giro: E, zona: "acceso" }, { id: "vallado", x: 38, z: 19.9, giro: 0.1, zona: "acceso" }, { id: "extinguisher", x: 38.6, z: 19.3, giro: 0, zona: "acceso" },
    { id: "shelf", x: 33.35, z: 14.3, giro: E, zona: "deposito" }, { id: "ammocrate", x: 37.4, z: 13, giro: O, zona: "deposito" }, { id: "ammocrate", x: 37.4, z: 14.2, giro: O, zona: "deposito", variante: 1 }, { id: "cajas", x: 34.2, z: 12.5, giro: 0, zona: "deposito", variante: 1 }, { id: "barrel", x: 37.5, z: 16.4, zona: "deposito" },
    // Garita
    { id: "mesaMando", x: 34, z: 20.5, y: 3.6, giro: E, zona: "garita", bateria: true }, { id: "locker", x: 36.6, z: 12.5, y: 3.6, giro: 0, zona: "garita" }, { id: "locker", x: 37.6, z: 12.5, y: 3.6, giro: 0, zona: "garita", variante: 1 }, { id: "archivador", x: 38.65, z: 13.8, y: 3.6, giro: O, zona: "garita" }, { id: "archivador", x: 38.65, z: 14.4, y: 3.6, giro: O, zona: "garita", variante: 1 }, { id: "desk", x: 37.9, z: 18.4, y: 3.6, giro: O, zona: "garita" }, { id: "plant", x: 33.6, z: 24.4, y: 3.6, zona: "garita", variante: 1 }, { id: "bin", x: 38.6, z: 20.2, y: 3.6, zona: "garita" },
    // Galería
    { id: "cascotes", x: 36.3, z: 29.8, y: 3.6, giro: 0.6, zona: "galeria", blando: true }, { id: "maleta", x: 34.6, z: 31.6, y: 3.6, giro: 0.9, zona: "galeria" }, { id: "barrel", x: 34.45, z: 26.6, y: 3.6, zona: "galeria" },
    // Máquinas
    { id: "cuadro", x: 29.42, z: 37.4, giro: E, zona: "maquinas", bateria: true, accent: 0xffa040 }, { id: "caldera", x: 37.6, z: 41.7, giro: 0, zona: "maquinas" }, { id: "caldera", x: 45.4, z: 41.7, giro: N, zona: "maquinas" }, { id: "cajas", x: 33.2, z: 43.9, giro: 0.08, zona: "maquinas" }, { id: "cajas", x: 41.6, z: 38.7, giro: E, zona: "maquinas", variante: 1 }, { id: "cajas", x: 51.4, z: 43.9, giro: N, zona: "maquinas" }, { id: "pallet", x: 34.2, z: 39, giro: E, zona: "maquinas" }, { id: "cajas", x: 50.3, z: 38.9, giro: 0.1, zona: "maquinas", variante: 1 },
    { id: "barrel", x: 55.4, z: 40.6, zona: "maquinas" }, { id: "barrel", x: 55.3, z: 41.35, zona: "maquinas", variante: 1 }, { id: "barrel", x: 54.6, z: 40.9, zona: "maquinas" }, { id: "shelf", x: 30.4, z: 45.6, giro: N, zona: "maquinas" }, { id: "cart", x: 32.4, z: 37, giro: 1.9, zona: "maquinas" }, { id: "ventilador", x: 41.5, z: 45.97, y: 5, giro: N, zona: "maquinas" }, { id: "ventilador", x: 47.5, z: 45.97, y: 5, giro: N, zona: "maquinas" }, { id: "ventilador", x: 35.5, z: 45.97, y: 5, giro: N, zona: "maquinas" }, { id: "maleta", x: 31, z: 38.9, giro: 2, zona: "maquinas" }, { id: "extinguisher", x: 52.3, z: 45.6, giro: N, zona: "maquinas" },
    { id: "cable", x: 25.7, z: 36.2, giro: E, zona: "tunel", blando: true }, { id: "bin", x: 25.4, z: 31.5, zona: "tunel" },
    // Núcleo
    { id: "columna", x: 50, z: 21, y: 1, zona: "nucleo", accent: 0x4cc4f0 },
    ...[43.4, 45.95, 48.5, 51.05, 53.6, 56.15].map((x) => ({ id: "rack" as const, x, z: 11.6, giro: 0, zona: "nucleo" })), ...[44.6, 47.15, 52.85, 55.4].map((x) => ({ id: "rack" as const, x, z: 14.9, giro: 0, zona: "nucleo" })), ...[44.6, 47.15, 52.85, 55.4].map((x) => ({ id: "rack" as const, x, z: 27.2, giro: N, zona: "nucleo" })), ...[13.4, 15.95, 18.5].map((z) => ({ id: "rack" as const, x: 58.4, z, giro: O, zona: "nucleo" })),
    { id: "console", x: 47.35, z: 21, y: 1, giro: O, zona: "nucleo", bateria: true }, { id: "cajas", x: 42.6, z: 24.6, giro: E, zona: "nucleo", variante: 1 }, { id: "cajas", x: 42.7, z: 17.2, giro: 0.1, zona: "nucleo", variante: 1 }, { id: "cart", x: 50.1, z: 27.6, giro: 0.3, zona: "nucleo" }, { id: "cajas", x: 50, z: 15.2, giro: 0, zona: "nucleo", variante: 1 }, { id: "cascotes", x: 56.2, z: 22.6, giro: 0, zona: "nucleo", blando: true }, { id: "barrel", x: 41, z: 12.2, zona: "nucleo" }, { id: "barrel", x: 58.4, z: 11.6, zona: "nucleo" }, { id: "barrel", x: 57.8, z: 11.45, zona: "nucleo", variante: 1 }, { id: "vallado", x: 48.4, z: 30.3, giro: 0.2, zona: "nucleo" },
    // Escondite
    { id: "cot", x: 59.9, z: 43.2, giro: E, zona: "escondite" }, { id: "archivador", x: 57.4, z: 44.6, giro: N, zona: "escondite", variante: 1 },
  ],
  tramos: [
    { id: "bandeja", x0: 2, z0: 19.3, x1: 11, z1: 19.3, y: 2.95, zona: "inmersion" }, { id: "conducto", x0: 2, z0: 22.9, x1: 11, z1: 22.9, y: 3.05, zona: "inmersion", r: 0.26 },
    { id: "conducto", x0: 18, z0: 9.9, x1: 27, z1: 9.9, y: 2.72, zona: "enfermeria", r: 0.22 }, { id: "bandeja", x0: 33, z0: 19.4, x1: 39, z1: 19.4, y: 2.8, zona: "acceso" }, { id: "bandeja", x0: 33, z0: 22.6, x1: 39, z1: 22.6, y: 2.8, zona: "acceso" },
    { id: "conducto", x0: 16, z0: 29.2, x1: 32, z1: 29.2, y: 6.6, zona: "vestibulo", r: 0.4 }, { id: "bandeja", x0: 16.6, z0: 16, x1: 16.6, z1: 30, y: 6.5, zona: "vestibulo" }, { id: "tubos", x0: 16, z0: 12.3, x1: 32, z1: 12.3, y: 2.95, zona: "vestibulo", r: 0.07, n: 3 },
    { id: "conducto", x0: 38.4, z0: 12, x1: 38.4, z1: 25, y: 6.42, zona: "garita", r: 0.28 },
    { id: "tubos", x0: 36.8, z0: 26, x1: 36.8, z1: 34, y: 4.1, zona: "galeria", r: 0.13, n: 1 }, { id: "tubos", x0: 36.75, z0: 26, x1: 36.75, z1: 34, y: 5.3, zona: "galeria", r: 0.09, n: 1 }, { id: "bandeja", x0: 34.3, z0: 26, x1: 34.3, z1: 34, y: 5.95, zona: "galeria", n: 6 }, { id: "conducto", x0: 35.5, z0: 26, x1: 35.5, z1: 34, y: 6.1, zona: "galeria", r: 0.22 },
    { id: "conducto", x0: 29, z0: 44.9, x1: 56, z1: 44.9, y: 6.4, zona: "maquinas", r: 0.5 }, { id: "tubos", x0: 29, z0: 45.6, x1: 56, z1: 45.6, y: 2.45, zona: "maquinas", r: 0.14, n: 2 }, { id: "tubos", x0: 29, z0: 45.72, x1: 56, z1: 45.72, y: 0.55, zona: "maquinas", r: 0.17, n: 1 }, { id: "bandeja", x0: 29, z0: 39.4, x1: 56, z1: 39.4, y: 5.2, zona: "maquinas", n: 6 }, { id: "tubos", x0: 37.25, z0: 36.7, x1: 37.25, z1: 46, y: 5.7, zona: "maquinas", r: 0.13, n: 2 }, { id: "tubos", x0: 45.75, z0: 36.7, x1: 45.75, z1: 46, y: 5.9, zona: "maquinas", r: 0.13, n: 2 },
    { id: "tubos", x0: 26.72, z0: 31, x1: 26.72, z1: 39, y: 2.2, zona: "tunel", r: 0.1, n: 1 }, { id: "bandeja", x0: 25.3, z0: 31, x1: 25.3, z1: 41, y: 2.45, zona: "tunel", n: 4 },
    { id: "bandeja", x0: 40, z0: 21, x1: 48.4, z1: 21, y: 7.2, zona: "nucleo", n: 6 }, { id: "bandeja", x0: 51.6, z0: 21, x1: 59, z1: 21, y: 7.2, zona: "nucleo", n: 6 }, { id: "bandeja", x0: 42, z0: 13.3, x1: 59, z1: 13.3, y: 3.5, zona: "nucleo", n: 6 }, { id: "conducto", x0: 40, z0: 12, x1: 59, z1: 12, y: 7.6, zona: "nucleo", r: 0.55 }, { id: "conducto", x0: 40, z0: 30.4, x1: 59, z1: 30.4, y: 7.6, zona: "nucleo", r: 0.55 }, { id: "tubos", x0: 58.7, z0: 11, x1: 58.7, z1: 32, y: 5.2, zona: "nucleo", r: 0.15, n: 1 },
  ],
  letreros: [
    { texto: { es: "INMERSIÓN", en: "IMMERSION" }, sub: { es: "Tres puestos · No interrumpir la sesión", en: "Three berths · Do not interrupt a session" }, x: 2, y: 2.4, z: 21, mira: "e", ancho: 2.6, alto: 0.5, zona: "inmersion", estilo: "placa" },
    { texto: { es: "VESTÍBULO  →", en: "LOBBY  →" }, x: 11, y: 1.75, z: 23.2, mira: "o", ancho: 1.3, alto: 0.3, zona: "inmersion", estilo: "placa" },
    { texto: { es: "CENTRO DE DATOS", en: "DATA CENTRE" }, sub: { es: "PLANTA 0", en: "LEVEL 0" }, x: 32, y: 7.15, z: 20.5, mira: "o", ancho: 7, alto: 1.15, zona: "vestibulo", estilo: "placa", color: "#13232b" },
    { texto: { es: "NÚCLEO", en: "CORE" }, sub: { es: "Solo personal con acceso 2", en: "Clearance 2 personnel only" }, x: 32, y: 3.3, z: 21, mira: "o", ancho: 2.4, alto: 0.46, zona: "vestibulo", estilo: "placa", color: "#143a4a" },
    { texto: { es: "ENFERMERÍA", en: "INFIRMARY" }, x: 25, y: 2.96, z: 12, mira: "s", ancho: 1.7, alto: 0.3, zona: "vestibulo", estilo: "placa", color: "#1f5a48" },
    { texto: { es: "SEGURIDAD  ↑", en: "SECURITY  ↑" }, sub: { es: "Entreplanta", en: "Mezzanine" }, x: 16, y: 1.95, z: 18.6, mira: "e", ancho: 1.5, alto: 0.44, zona: "vestibulo", estilo: "placa" },
    { texto: { es: "SEGURIDAD", en: "SECURITY" }, sub: { es: "Llame y espere", en: "Ring and wait" }, x: 32, y: 6.5, z: 14, mira: "o", ancho: 1.6, alto: 0.34, zona: "vestibulo", estilo: "placa" },
    { texto: { es: "ASCENSOR", en: "LIFT" }, sub: { es: "Superficie · Planta −1 · Planta −2", en: "Surface · Level −1 · Level −2" }, x: 20.5, y: 3.05, z: 30, mira: "n", ancho: 2.2, alto: 0.44, zona: "vestibulo", estilo: "placa" },
    { texto: { es: "SALIDA", en: "EXIT" }, x: 40, y: 3.3, z: 21, mira: "e", ancho: 1.5, alto: 0.4, zona: "nucleo", estilo: "placa", color: "#1c6b4a" }, { texto: { es: "← VESTÍBULO · NÚCLEO", en: "← LOBBY · CORE" }, x: 29, y: 2.98, z: 40, mira: "e", ancho: 2, alto: 0.32, zona: "maquinas", estilo: "placa", color: "#143a4a" },
    { texto: { es: "SALA DE MÁQUINAS", en: "PLANT ROOM" }, x: 36, y: 6.46, z: 25, mira: "n", ancho: 1.9, alto: 0.3, zona: "garita", estilo: "aviso" }, { texto: { es: "DEPÓSITO 0312", en: "STORES 0312" }, x: 34.7, y: 5.2, z: 12, mira: "s", ancho: 0.5, alto: 0.36, zona: "garita", estilo: "nota" },
    { texto: { es: "SOLO MANTENIMIENTO", en: "MAINTENANCE ONLY" }, x: 26, y: 2.98, z: 30, mira: "n", ancho: 1.8, alto: 0.32, zona: "vestibulo", estilo: "aviso" },
    { texto: { es: "CONTROL", en: "CONTROL" }, x: 28.3, y: 0, z: 21, mira: "o", ancho: 3.4, alto: 0.8, zona: "vestibulo", estilo: "suelo", color: "#d8d4c6" },
    { texto: { es: "DEPÓSITO", en: "STORES" }, sub: { es: "Código de cuatro cifras", en: "Four-digit code" }, x: 35, y: 2.88, z: 19, mira: "s", ancho: 1.4, alto: 0.34, zona: "acceso", estilo: "placa" },
    { texto: { es: "SALA DE MÁQUINAS", en: "PLANT ROOM" }, sub: { es: "Protección auditiva obligatoria", en: "Hearing protection required" }, x: 36, y: 6.3, z: 34, mira: "n", ancho: 2, alto: 0.32, zona: "galeria", estilo: "aviso" },
    { texto: { es: "ALTA TENSIÓN", en: "HIGH VOLTAGE" }, sub: { es: "Cuadro general · 4.000 A", en: "Main switchboard · 4,000 A" }, x: 29, y: 4.05, z: 37.4, mira: "e", ancho: 2.4, alto: 0.54, zona: "maquinas", estilo: "aviso" },
    { texto: { es: "CARGA", en: "LOADING" }, sub: { es: "Gálibo 4,2 m", en: "Clearance 4.2 m" }, x: 54, y: 4.75, z: 35, mira: "s", ancho: 2.8, alto: 0.6, zona: "maquinas", estilo: "aviso" },
    { texto: { es: "CUADRO 4", en: "PANEL 4" }, x: 56, y: 2.62, z: 43, mira: "o", ancho: 0.9, alto: 0.24, zona: "maquinas", estilo: "placa" },
    { texto: { es: "MÁQUINAS", en: "PLANT" }, x: 30.6, y: 0, z: 41.6, mira: "e", ancho: 2.8, alto: 0.7, zona: "maquinas", estilo: "suelo", color: "#d9b13a" },
    { texto: { es: "SALA 1", en: "ROOM 1" }, x: 40, y: 7.1, z: 26.6, mira: "e", ancho: 4.4, alto: 1.6, zona: "nucleo", estilo: "letras", color: "#8fa3ad" },
    { texto: { es: "PASILLO FRÍO A", en: "COLD AISLE A" }, x: 45.8, y: 0, z: 13.3, mira: "o", ancho: 2.8, alto: 0.5, zona: "nucleo", estilo: "suelo", color: "#9fd4e6" }, { texto: { es: "PASILLO FRÍO B", en: "COLD AISLE B" }, x: 45.8, y: 0, z: 25.9, mira: "o", ancho: 2.8, alto: 0.5, zona: "nucleo", estilo: "suelo", color: "#9fd4e6" },
  ],
  // Rayas de guía: verde, enfermería; ámbar, seguridad y máquinas; azul, el núcleo
  rayas: [
    { puntos: [[16.2, 20.7], [23.7, 20.7], [23.7, 12.7], [24.7, 12.7], [24.7, 12.05]], color: VERDE, zona: "vestibulo" }, { puntos: [[16.2, 21], [17.2, 21], [17.2, 16.8]], color: OCRE, zona: "vestibulo" }, { puntos: [[24.3, 16.8], [24.3, 14], [31.9, 14]], y: 3.6, color: OCRE, zona: "vestibulo" },
    { puntos: [[16.2, 21.3], [23.4, 21.3], [23.4, 24.7], [28.2, 24.7], [28.2, 21], [31.9, 21]], color: AZUL, zona: "vestibulo" }, { puntos: [[26, 29.9], [26, 26.6], [28.2, 26.6], [28.2, 24.7]], color: AZUL, zona: "vestibulo" },
    { puntos: [[33.1, 14], [35.9, 14], [35.9, 24.9]], y: 3.6, color: OCRE, zona: "garita" }, { puntos: [[51.4, 37.2], [30.7, 37.2]], color: OCRE, zona: "maquinas" }, { puntos: [[30.7, 37.6], [30.7, 40.3], [29.1, 40.3]], color: AZUL, zona: "maquinas" }, { puntos: [[26.9, 40.3], [26.2, 40.3], [26.2, 31.1]], color: AZUL, zona: "tunel" },
  ],
  manchas: [
    { tipo: "stain", x: 6.4, z: 21.6, w: 1.6, d: 1.2, zona: "inmersion" }, { tipo: "puddle", x: 9, z: 23.4, w: 1.8, d: 1.4, giro: 0.6, zona: "inmersion" }, { tipo: "scorch", x: 27.4, z: 24.6, w: 1.9, d: 1.6, zona: "vestibulo" }, { tipo: "crack", x: 20.6, z: 22.4, w: 3, d: 1.7, giro: 0.4, zona: "vestibulo" }, { tipo: "puddle", x: 18.4, z: 19.4, w: 2.4, d: 1.8, giro: 1, zona: "vestibulo" }, { tipo: "stain", x: 29.4, z: 26.2, w: 2.6, d: 2, zona: "vestibulo" }, { tipo: "stain", x: 25.4, z: 7.4, w: 1.2, d: 2, giro: 0.3, zona: "enfermeria" }, { tipo: "stain", x: 25.2, z: 8.6, w: 0.8, d: 1.4, giro: 0.8, zona: "enfermeria" },
    { tipo: "puddle", x: 41.6, z: 43.4, w: 3, d: 2, zona: "maquinas" }, { tipo: "stain", x: 37.8, z: 39.9, w: 3.4, d: 1.6, zona: "maquinas" }, { tipo: "stain", x: 46.8, z: 43.6, w: 3, d: 1.8, giro: 0.4, zona: "maquinas" }, { tipo: "scorch", x: 31.4, z: 37.4, w: 2, d: 2, zona: "maquinas" }, { tipo: "stain", x: 54.8, z: 43.5, w: 1.8, d: 0.9, zona: "maquinas" }, { tipo: "crack", x: 49, z: 40.6, w: 3.4, d: 2, giro: 1.1, zona: "maquinas" }, { tipo: "scorch", x: 43.6, z: 22.8, w: 2.4, d: 2, zona: "nucleo" }, { tipo: "puddle", x: 55, z: 29, w: 2.6, d: 1.8, zona: "nucleo" }, { tipo: "stain", x: 42, z: 14, w: 2.6, d: 2.6, zona: "nucleo" }, { tipo: "stain", x: 35.6, z: 30, y: 3.6, w: 2, d: 2.6, zona: "galeria" },
  ],
  cofres: [{ id: "escondite", x: 58.7, z: 44.4, giro: N, zona: "escondite" }, { id: "deposito", x: 36, z: 12.7, giro: 0, zona: "deposito" }],

  pasos: [
    { id: "salir", texto: { es: "Sal de la sala de inmersión", en: "Leave the immersion room" }, en: [16.8, 1.7, 21] },
    { id: "tarjeta", texto: { es: "Encuentra una tarjeta de acceso", en: "Find a keycard" }, en: [19.8, 1.4, 9.9] },
    { id: "garita", texto: { es: "Abre la puerta de seguridad", en: "Open the security door" }, en: [33.4, 5, 14] },
    { id: "bajar", texto: { es: "Llega a la sala de máquinas", en: "Reach the plant room" }, en: [36, 5, 35.4] },
    { id: "corriente", texto: { es: "Restablece la corriente", en: "Restore the power" }, en: [30, 1.8, 37.4] },
    { id: "nucleo", texto: { es: "Entra en el núcleo", en: "Enter the core" }, en: [47, 2.6, 21] },
    { id: "copiar", texto: { es: "Copia los datos: quédate junto a la consola", en: "Copy the data: stay by the console" }, en: [47, 2.8, 21] },
    { id: "ascensor", texto: { es: "Vuelve al vestíbulo y toma el ascensor", en: "Return to the lobby and take the lift" }, en: [20.5, 1.8, 29.4], salida: true },
    { id: "subir", texto: { es: "Entra en el ascensor", en: "Step into the lift" }, en: [20.5, 1.8, 32.5], salida: true },
  ],
  mantener: { x: 46.9, y: 1, z: 21, radio: 3.6, olas: [[0.5, "nucleo-1"], [5.5, "nucleo-2"]] },

  aparatos: [
    { id: "botiquin", x: 18, y: 1.5, z: 8, mira: "e", zona: "enfermeria", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
    { id: "botiquin2", x: 37.6, y: 1.5, z: 23, mira: "n", zona: "acceso", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
    { id: "tarjeta", x: 19.85, y: 0.765, z: 9.86, mira: "n", zona: "enfermeria", usar: { es: "Coger la tarjeta de acceso", en: "Take the keycard" }, al: [{ hacer: "llave", id: "tarjeta" }, { hacer: "paso", id: "garita" }], forma: "tarjeta", radio: 1.7 },
    { id: "puerta-deposito", x: 36.62, y: 1.35, z: 19, mira: "s", zona: "acceso", usar: { es: "Marcar 0312", en: "Enter 0312" }, falta: { es: "Teclado: hace falta el código", en: "Keypad: you need the code" }, necesita: ["codigo"], al: [{ hacer: "abrir", puerta: "deposito" }], forma: "pared", radio: 1.6 },
    { id: "palanca", x: 29.82, y: 1.4, z: 37.4, mira: "e", zona: "maquinas", usar: { es: "Subir el interruptor", en: "Raise the breaker" }, al: [{ hacer: "corriente" }, { hacer: "abrir", puerta: "acceso" }, { hacer: "abrir", puerta: "nucleo" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "nucleo" }, { hacer: "encuentro", id: "limpieza" }], forma: "palanca", radio: 1.9 },
    { id: "panel", x: 56, y: 1.2, z: 43, mira: "o", zona: "maquinas", usar: { es: "Retirar el panel suelto", en: "Pull the loose panel" }, al: [{ hacer: "abrir", puerta: "panel" }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.5 },
    { id: "consola", x: 46.9, y: 2, z: 21, mira: "o", zona: "nucleo", usar: { es: "Copiar los datos", en: "Copy the data" }, falta: { es: "Consola sin corriente", en: "Console has no power" }, necesita: ["corriente"], al: [{ hacer: "marca", id: "copia" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "copiar" }], forma: "nada", radio: 1.8 },
  ],

  encuentros: [
    // Dos distraídos: uno de ronda y otro de espaldas tras el mostrador. Se les puede sorprender
    { id: "vestibulo", zona: "vestibulo", puesto: true, tropa: [{ tipo: "cyberpistol", x: 21.8, z: 25, mira: "s", ronda: [28.6, 25.4] }, { tipo: "cyberpistol", x: 27.4, z: 20.6, mira: "e" }], al: [{ hacer: "cumple", tipo: "clear" }] },
    // Desde la pasarela se les ve a todos antes de que ellos te vean
    { id: "maquinas", zona: "maquinas", puesto: true, tropa: [{ tipo: "cyberpistol", x: 41.6, z: 43.8, mira: "e", ronda: [49, 43.8] }, { tipo: "cyberpistol", x: 33.4, z: 40.8, mira: "o" }, { tipo: "cyberpistol", x: 52.6, z: 41.4, mira: "s" }] },
    // Al volver la luz entra la «limpieza» por el muelle: dos que corren y uno que dispara
    { id: "limpieza", zona: "maquinas", tropa: [{ tipo: "small", x: 53, z: 34.3, tras: 2.6 }, { tipo: "small", x: 54.8, z: 34.3, tras: 3.2 }, { tipo: "cyberpistol", x: 54, z: 32.8, tras: 4 }] },
    { id: "nucleo", zona: "nucleo", puesto: true, tropa: [{ tipo: "cyberpistol", x: 43.4, z: 26, mira: "n" }, { tipo: "cyberpistol", x: 56.4, z: 18.4, mira: "o", ronda: [56.4, 23] }, { tipo: "cyberpistol", x: 48.6, z: 30.6, y: 3.6, mira: "n" }] },
    { id: "nucleo-1", zona: "nucleo", tropa: [{ tipo: "drone", x: 43, z: 13.3 }, { tipo: "small", x: 54, z: 30.8, tras: 0.6 }, { tipo: "cyberpistol", x: 41, z: 28.6, tras: 1.2 }] },
    { id: "nucleo-2", zona: "nucleo", tropa: [{ tipo: "drone", x: 57, z: 27.4 }, { tipo: "cyberpistol", x: 55.4, z: 13.2, tras: 1.4 }] },
    // Salen del ascensor cuando vuelves: por la pasarela se les pilla desde arriba
    { id: "ascensor", zona: "vestibulo", tropa: [{ tipo: "cyberpistol", x: 19.8, z: 32.4, tras: 1.6 }, { tipo: "cyberpistol", x: 21.2, z: 32.4, tras: 2.1 }, { tipo: "cyberrifle", x: 20.5, z: 33.2, tras: 2.8 }], al: [{ hacer: "paso", id: "subir" }] },
  ],
  disparadores: [
    { id: "codigo", x0: 33, z0: 12, x1: 37.4, z1: 15.4, y0: 3, al: [{ hacer: "marca", id: "codigo" }] }, // (el código está en un papel, en la pared del fondo)
    { id: "inicio", x0: 2, z0: 16, x1: 11, z1: 26, al: [{ hacer: "paso", id: "salir" }] },
    { id: "vestibulo", x0: 16, z0: 12, x1: 32, z1: 30, al: [{ hacer: "paso", id: "tarjeta" }] },
    { id: "garita", x0: 33, z0: 12, x1: 39, z1: 25, y0: 3, al: [{ hacer: "paso", id: "bajar" }] },
    { id: "maquinas", x0: 34, z0: 35, x1: 56, z1: 46, al: [{ hacer: "paso", id: "corriente" }] },
    { id: "limpieza", x0: 28, z0: 35, x1: 56, z1: 46, necesita: ["corriente"], al: [{ hacer: "abrir", puerta: "carga" }] },
    { id: "ascensor", x0: 16, z0: 12, x1: 32, z1: 30, necesita: ["copiado"], al: [{ hacer: "abrir", puerta: "ascensor" }, { hacer: "encuentro", id: "ascensor" }] },
    { id: "salida", x0: 19, z0: 31, x1: 22, z1: 34, necesita: ["copiado", "limpio:ascensor"], al: [{ hacer: "ganar" }] },
  ],
};
