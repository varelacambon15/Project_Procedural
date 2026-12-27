// Etapa 1 · Nivel 10. La base del núcleo: la columna azul llega al suelo de una sala redonda. Primero se le da la vuelta por fuera y se
// conectan tres circuitos (arcos, vapor, torretas); por las compuertas de cristal se ve cómo cada uno despierta dentro. Luego se entra, y
// el jefe vive de ellos: con uno conectado no le entra nada, y hay que cortarlo a mano en su sala, cruzando lo que ese circuito mueve.
// Al cortar el tercero se va la luz: el final es a oscuras, junto a la columna.
import type { Lampara, Nivel, Peligro } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const, ANTES = "antes" as const;
const BLANCA = 0xeef4f8, CIAN = 0x62c8f2, CALIDA = 0xffd2a0, VERDE = 0x7fe0a0, ROJA = 0xff4a32;
const RAYA_C = 0x2f8f9c, RAYA_M = 0x3a5fa8, GRIS = 0x9fb6bd, CX = 30, CZ = 28, FIN = "limpio:jefe";
/** Punto a `r` metros del centro y `g` grados desde el norte, hacia el este. */
const polar = (r: number, g: number): [number, number] => { const a = (g * PI) / 180; return [CX + Math.sin(a) * r, CZ - Math.cos(a) * r]; };
const PILARES = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => 22.5 + k * 45), RP = 8.4;
/** Un peligro del jefe: se prueba al conectar su circuito, con la sala cerrada, y vuelve cuando él tira de ese circuito. */
const dos = (k: number, p: Omit<Peligro, "con" | "sin" | "zona">): Peligro[] => [{ ...p, zona: "nucleo", con: `on${k}`, sin: "dentro" }, { ...p, zona: "nucleo", con: `vivo${k}`, sin: `corte${k}` }];
const ARCOS = PILARES.flatMap((g, k) => { const [x0, z0] = polar(RP, g), [x1, z1] = k % 2 ? polar(12.1, g) : polar(RP, g + 45); return dos(1, { tipo: "arco", x0, z0, y: 1.5, x1, z1, y1: k % 2 ? 1.9 : 1.5, cada: 3.8, dura: 1.6 }); });
const REJILLAS = [0, 60, 120, 180, 240, 300].map((g) => polar(5.4, g + 30)).concat([45, 135, 225, 315, 90, 270].map((g) => polar(10.6, g)));
const VAPOR = REJILLAS.flatMap(([x, z]) => dos(2, { tipo: "vapor", x0: x - 0.85, z0: z - 0.85, x1: x + 0.85, z1: z + 0.85, y: 0, cada: 4.2, dura: 2 }));
const aro = (r: number): [number, number][] => Array.from({ length: 33 }, (_, i) => polar(r, i * 11.25));
const foco = (x: number, z: number, y: number, zona: string, k = 2): Lampara => ({ tipo: "tubes", x, y, z, zona, cuelga: 1.2, largo: 2.4, color: BLANCA, k, de: EM });

export const E1N10: Nivel = {
  id: "e1-l10", ancho: 60, fondo: 56,
  // i ascensor de llegada · n llegada · w cuadros · t taller · s vapor · m bombas · e torretas · h servidores · r base del núcleo (R: el pozo por el que baja la columna)
  // Arriba: c control (v su ventana al núcleo). k escalera · o antesala · x ascensor de salida. Las mayúsculas son vanos de puerta.
  plantas: [
    [
      "............................xxx.............................",
      "............................xxx.............................",
      "............................xxx.............................",
      ".....iii....................XXX.............hhhhhhhhhhhhh...",
      ".....iii..................oooooooo..........hhhhhhhhhhhhh...",
      ".....iii..........kkkk....oooooooo..........hhhhhhhhhhhhh...",
      ".....III..........kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkkKKKKoooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkkKKKKoooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk....oooooooo..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnnLLkkkk.......OO.............hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnnLLkkkk....rrrrrrrr..........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn..kkkk..rrrrrrrrrrrr........hhhhhhhhhhhhh...",
      "....nnnnnnnnnnnn......rrrrrrrrrrrrrrrr......hhhhhhhhhhhhh...",
      "........QQ...........rrrrrrrrrrrrrrrrrr...........QQ........",
      "........QQ..........rrrrrrrrrrrrrrrrrrrr..........QQ........",
      "....wwwwwwwwww.....rrrrrrrrrrrrrrrrrrrrrr.....eeeeeeeeee....",
      "....wwwwwwwwww.....rrrrrrrrrrrrrrrrrrrrrr.....eeeeeeeeee....",
      "....wwwwwwwwww....rrrrrrrrrrrrrrrrrrrrrrrr....eeeeeeeeee....",
      "....wwwwwwwwww....rrrrrrrrrrrRRrrrrrrrrrrr....eeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrrRRRRRRrrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrRRRRRRRRrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrRRRRRRRRrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwwwWWWrrrrrrrrRRRRRRRRRRrrrrrrrrEEEeeeeeeeeee....",
      "....wwwwwwwwwwWWWrrrrrrrrRRRRRRRRRRrrrrrrrrEEEeeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrRRRRRRRRrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrRRRRRRRRrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwww...rrrrrrrrrrRRRRRRrrrrrrrrrr...eeeeeeeeee....",
      "....wwwwwwwwww....rrrrrrrrrrrRRrrrrrrrrrrr....eeeeeeeeee....",
      "....wwwwwwwwww....rrrrrrrrrrrrrrrrrrrrrrrr....eeeeeeeeee....",
      "....wwwwwwwwww.....rrrrrrrrrrrrrrrrrrrrrr.....eeeeeeeeee....",
      "....wwwwwwwwww.....rrrrrrrrrrrrrrrrrrrrrr.....eeeeeeeeee....",
      "........qq..........rrrrrrrrrrrrrrrrrrrr..........qq........",
      "........qq...........rrrrrrrrrrrrrrrrrr...........qq........",
      "....tttttttttttt......rrrrrrrrrrrrrrrr......mmmmmmmmmmmmm...",
      "....tttttttttttt........rrrrrrrrrrrr........mmmmmmmmmmmmm...",
      "....tttttttttttt..........rrrrrrrr..........mmmmmmmmmmmmm...",
      "....tttttttttttt.............SS.............mmmmmmmmmmmmm...",
      "....tttttttttttt.............SS.............mmmmmmmmmmmmm...",
      "....tttttttttttt.............SS.............mmmmmmmmmmmmm...",
      "....tttttttttttt.............SS.............mmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "....ttttttttttttjjjjjjssssssssssssssssjjjjjjmmmmmmmmmmmmm...",
      "....ttttttttttttjjjjjjssssssssssssssssjjjjjjmmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "....tttttttttttt......ssssssssssssssss......mmmmmmmmmmmmm...",
      "......................ssssssssssssssss......................",
      "............................................................",
      "............................................................",
    ],
    [
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "........................ccccccccccccccccccc.................",
      "......................DDcccccccccccccccccccD................",
      "......................DDcccccccccccccccccccD................",
      "........................ccccccccccccccccccc.................",
      "........................ccccccccccccccccccc.................",
      "........................ccccccccccccccccccc.................",
      "........................ccccccccccccccccccc.................",
      "........................ccccccccccccccccccc.................",
      "........................ccccccccccccccccccc.................",
      "..........................vvvvvvvv..........................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
      "............................................................",
    ],
  ],
  leyenda: {
    i: { zona: "ascensor", suelo: 0, techo: 2.8 }, I: { zona: "ascensor", suelo: 0, techo: 2.6 }, n: { zona: "llegada", suelo: 0, techo: 3.8 }, Q: { zona: "llegada", suelo: 0, techo: 2.6 }, w: { zona: "cuadros", suelo: 0, techo: 5.4 }, W: { zona: "cuadros", suelo: 0, techo: 2.6 }, q: { zona: "taller", suelo: 0, techo: 2.6 },
    t: { zona: "taller", suelo: 0, techo: 4.6 }, j: { zona: "pasillo", suelo: 0, techo: 2.8 }, s: { zona: "vapor", suelo: 0, techo: 5.4 }, S: { zona: "vapor", suelo: 0, techo: 2.6 }, m: { zona: "bombas", suelo: 0, techo: 5.4 }, e: { zona: "torretas", suelo: 0, techo: 5.4 }, E: { zona: "torretas", suelo: 0, techo: 2.6 },
    h: { zona: "servidores", suelo: 0, techo: 7.2 }, r: { zona: "nucleo", suelo: 0, techo: 9 }, R: { zona: "nucleo", suelo: 0, techo: 24 }, L: { zona: "escalera", suelo: 0, techo: 2.6 }, D: { zona: "control", suelo: 3.6, techo: 6.2 }, c: { zona: "control", suelo: 3.6, techo: 6.7 }, v: { zona: "control", suelo: 4.5, techo: 6.4 },
    k: { zona: "escalera", suelo: 0, techo: 6.7 }, K: { zona: "antesala", suelo: 0, techo: 2.6 }, o: { zona: "antesala", suelo: 0, techo: 3.2 }, O: { zona: "antesala", suelo: 0, techo: 2.6 }, X: { zona: "salida", suelo: 0, techo: 2.6 }, x: { zona: "salida", suelo: 0, techo: 2.8 },
  },
  zonas: {
    ascensor: { nombre: { es: "Ascensor", en: "Lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.333, 0.346, 0.352], [0.1, 0.1, 0.11]] },
    salida: { nombre: { es: "Ascensor de salida", en: "Exit lift" }, muro: "panel", piso: "chapa", cielo: "placas", ambiente: [[0.307, 0.32, 0.32], [0.24, 0.25, 0.25]] },
    llegada: { nombre: { es: "Llegada", en: "Arrival" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.307, 0.326, 0.339], [0.12, 0.125, 0.14]], pilar: 3.4 },
    cuadros: { nombre: { es: "Cuadros eléctricos", en: "Switchgear" }, muro: "chapa", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6d7d88, 0x7f8f9a], piso: 0x6f7b83, cielo: 0x4c565d }, ambiente: [[0.32, 0.339, 0.358], [0.13, 0.135, 0.15]], pilar: 0 },
    taller: { nombre: { es: "Taller", en: "Workshop" }, muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83, cielo: 0x4c565d }, ambiente: [[0.307, 0.32, 0.326], [0.12, 0.125, 0.14]], pilar: 0 },
    pasillo: { nombre: { es: "Pasillo", en: "Corridor" }, muro: "panel", piso: "chapa", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], cielo: 0x98a2a6 }, ambiente: [[0.282, 0.301, 0.314], [0.12, 0.125, 0.14]] },
    vapor: { nombre: { es: "Vapor", en: "Steam plant" }, muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x687681, cielo: 0x4c565d }, ambiente: [[0.32, 0.339, 0.346], [0.13, 0.135, 0.15]], pilar: 0 },
    bombas: { nombre: { es: "Bombas", en: "Pumps" }, muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6b7a83, 0x808d95], piso: 0x6f7b83, cielo: 0x4c565d }, ambiente: [[0.307, 0.32, 0.333], [0.12, 0.125, 0.14]], pilar: 0 },
    torretas: { nombre: { es: "Seguridad", en: "Security" }, muro: "tecnico", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x6d7d88, 0x9aa8ae], piso: 0x687681, cielo: 0x4c565d }, ambiente: [[0.32, 0.339, 0.358], [0.13, 0.135, 0.15]], pilar: 0 },
    servidores: { nombre: { es: "Servidores", en: "Servers" }, muro: "panel", piso: "tecnico", cielo: "nave", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x8b98a1, cielo: 0x49545b }, ambiente: [[0.269, 0.288, 0.307], [0.12, 0.125, 0.14]], pilar: 4.4 },
    control: { nombre: { es: "Control", en: "Control room" }, muro: "tecnico", piso: "tecnico", cielo: "placas", tintes: { muro: [0x6d7d88, 0x9aa8ae], piso: 0x687681, cielo: 0x98a2a6 }, ambiente: [[0.269, 0.288, 0.301], [0.12, 0.125, 0.14]], pilar: 0 },
    escalera: { nombre: { es: "Escalera", en: "Stairwell" }, muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x73818a, 0x8a979f], piso: 0x6f7b83 }, ambiente: [[0.256, 0.269, 0.282], [0.12, 0.125, 0.14]] },
    antesala: { nombre: { es: "Antesala", en: "Antechamber" }, muro: "panel", piso: "tecnico", cielo: "placas", tintes: { muro: [0x4c5a62, 0x9aa8ae], piso: 0x7c8991, cielo: 0x98a2a6 }, ambiente: [[0.294, 0.314, 0.326], [0.14, 0.15, 0.16]], pilar: 0 },
    nucleo: { nombre: { es: "Base del núcleo", en: "Core base" }, muro: "tecnico", piso: "tecnico", cielo: "nave", tintes: { muro: [0x3a454c, 0x4c5a62], piso: 0x7c8991, cielo: 0x3c474e }, ambiente: [[0.269, 0.294, 0.32], [0.21, 0.235, 0.275]], pilar: 0 },
  },
  inicio: { x: 6.5, z: 4.4, mira: "s" }, niebla: { color: 0x0a1118, cerca: 18, lejos: 78 }, foco: [51, 28], contrarreloj: 540,
  // Se le mata a tiros. Tira de lo que has conectado: el arco sale de la compuerta de la sala donde se corta, y cortarlo lo aturde
  jefe: { encuentro: "jefe", x: CX, z: CZ, r: 11, vida: 0.55, circuitos: [
    { vivo: "vivo1", corte: "corte1", en: [17.7, 3.4, 28], hasta: 0.68 }, { vivo: "vivo2", corte: "corte2", en: [30, 3.4, 40.3], hasta: 0.36, al: [{ hacer: "encuentro", id: "refuerzo" }, { hacer: "sonido", id: "alarma" }] },
    { vivo: "vivo3", corte: "corte3", en: [42.3, 3.4, 28], hasta: 0, al: [{ hacer: "encuentro", id: "torretas" }, { hacer: "encuentro", id: "refuerzo2" }, { hacer: "sonido", id: "alarma" }] },
  ] },
  mantener: { x: 30, y: 3.6, z: 10, radio: 7.5, dura: 15, olas: [[0.5, "asalto"]], al: [{ hacer: "cumple", tipo: "hack" }, { hacer: "marca", id: "listo" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "baja" }] },

  escaleras: [{ x: 45.2, z: 16.4, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "servidores" }, { x: 18.9, z: 13.6, y0: 0, y1: 3.6, ancho: 1.5, sube: "n", zona: "escalera" }],
  pasarelas: [{ x0: 44, z0: 4, x1: 47.4, z1: 11, y: 3.6, zona: "servidores", patas: true, baranda: "ne" }, { x0: 18, z0: 5, x1: 22, z1: 8.2, y: 3.6, zona: "escalera" }, { x0: 25.8, z0: 24, x1: 34.2, z1: 25.2, y: 13, zona: "nucleo" }, { x0: 26.8, z0: 31.4, x1: 33.2, z1: 32.6, y: 18.4, zona: "nucleo" }],
  barandas: [{ x0: 25.8, z0: 25.2, x1: 34.2, z1: 25.2, y: 13, zona: "nucleo" }, { x0: 26.8, z0: 31.4, x1: 33.2, z1: 31.4, y: 18.4, zona: "nucleo" }, { x0: 46, z0: 11, x1: 47.4, z1: 11, y: 3.6, zona: "servidores" }, { x0: 19.7, z0: 8.2, x1: 22, z1: 8.2, y: 3.6, zona: "escalera" }],
  ventanas: [{ eje: "z", en: 14.5, a: 26, b: 34, y0: 4.5, y1: 6.4, zona: "control" }],

  puertas: [
    { id: "ascensor", x: 6.5, z: 6.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "ascensor", tipo: "ascensor" },
    { id: "p1", x: 9, z: 19, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "cuadros", sin: "dentro", vuelve: FIN }, { id: "p2", x: 9, z: 37, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "cuadros", con: ["on1"], sin: "dentro", vuelve: FIN }, { id: "p3", x: 21.5, z: 49, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "vapor", sin: "dentro", vuelve: FIN },
    { id: "p4", x: 38.5, z: 49, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "vapor", con: ["on2"], sin: "dentro", vuelve: FIN }, { id: "p5", x: 51, z: 37, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "torretas", sin: "dentro", vuelve: FIN }, { id: "p6", x: 51, z: 19, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "torretas", con: ["on3"], sin: "dentro", vuelve: FIN },
    { id: "control", x: 43.5, z: 7, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "control" }, { id: "control2", x: 23, z: 7, y: 3.6, ancho: 2, alto: 2.6, eje: "z", zona: "control" }, { id: "antesala", x: 24, z: 11, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "antesala" },
    { id: "atajo", x: 17, z: 15, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "escalera", cierre: "otroLado", desde: "e" },
    // Las compuertas de la sala redonda: tienen cristal
    { id: "norte", x: 30, z: 14.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nucleo", tipo: "carga", con: ["listo"], sin: "dentro", vuelve: FIN, salvo: { x0: 0, z0: 0, x1: 60, z1: 14.6 } }, { id: "oeste", x: 15.5, z: 28, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nucleo", tipo: "estanca", con: ["dentro"] }, { id: "sur", x: 30, z: 42.5, y: 0, ancho: 2, alto: 2.6, eje: "x", zona: "nucleo", tipo: "estanca", con: ["dentro"] }, { id: "este", x: 44.5, z: 28, y: 0, ancho: 2, alto: 2.6, eje: "z", zona: "nucleo", tipo: "estanca", con: ["dentro"] },
    { id: "salida", x: 29.5, z: 3.5, y: 0, ancho: 3, alto: 2.6, eje: "x", zona: "salida", tipo: "ascensor", con: [FIN] },
  ],

  lamparas: [
    { tipo: "slab", x: 6.5, y: 2.8, z: 4.4, zona: "ascensor", largo: 1.8, color: BLANCA, k: 0.8, de: EM }, { tipo: "slab", x: 29.5, y: 2.8, z: 1.5, zona: "salida", largo: 1.8, color: BLANCA, k: 0.9, de: S },
    { tipo: "louver", x: 7, y: 3.8, z: 11.6, zona: "llegada", largo: 2.4, color: BLANCA, k: 1.05, de: EM }, { tipo: "louver", x: 12, y: 3.8, z: 14.6, zona: "llegada", largo: 2.4, color: BLANCA, k: 1, de: EM },
    foco(8.6, 23, 5.4, "cuadros"), foco(8.6, 31.6, 5.4, "cuadros"), { tipo: "bulkhead", x: 13.96, y: 3.1, z: 28, zona: "cuadros", giro: O, color: CIAN, k: 0.9, de: S }, foco(9.6, 42, 4.6, "taller", 1.4), foco(9.6, 48.6, 4.6, "taller", 1.4), foco(13.4, 45.4, 4.6, "taller", 1.4), { tipo: "bulkhead", x: 9, y: 3.2, z: 38.04, zona: "taller", giro: 0, color: CALIDA, k: 0.8, de: EM },
    { tipo: "slab", x: 19, y: 2.8, z: 49, zona: "pasillo", largo: 1.8, color: BLANCA, k: 0.8, de: EM }, { tipo: "slab", x: 41, y: 2.8, z: 49, zona: "pasillo", largo: 1.8, color: BLANCA, k: 0.8, de: EM },
    foco(26, 49, 5.4, "vapor"), foco(34, 49, 5.4, "vapor"), { tipo: "bulkhead", x: 30, y: 3.1, z: 45.04, zona: "vapor", giro: 0, color: CIAN, k: 0.9, de: S }, foco(48, 45, 5.4, "bombas"), foco(53, 41, 5.4, "bombas"), foco(53, 49.4, 5.4, "bombas", 1.3), { tipo: "bulkhead", x: 51, y: 3.2, z: 38.04, zona: "bombas", giro: 0, color: CALIDA, k: 0.8, de: EM },
    foco(51, 23, 5.4, "torretas"), foco(51, 32, 5.4, "torretas"), { tipo: "bulkhead", x: 46.04, y: 3.1, z: 28, zona: "torretas", giro: E, color: CIAN, k: 0.9, de: S },
    ...[[50.4, 6], [50.4, 13.4], [54.6, 9.6]].map(([x, z]) => ({ tipo: "bell" as const, x, y: 7.2, z, zona: "servidores", cuelga: 1.8, color: BLANCA, k: 2, alcance: 13, de: EM })), { tipo: "bar", x: 52, y: 1.9, z: 9.6, zona: "servidores", largo: 3, color: CIAN, k: 0.8, oculta: true, alcance: 7, de: EM },
    ...[28.4, 37].map((x) => ({ tipo: "louver" as const, x, y: 6.7, z: 8.6, zona: "control", largo: 2.4, color: BLANCA, k: 0.95, de: EM })), { tipo: "bar", x: 30, y: 5, z: 12.4, zona: "control", largo: 3, color: CIAN, k: 0.8, oculta: true, alcance: 6, de: S },
    { tipo: "cage", x: 20.6, y: 6.7, z: 11, zona: "escalera", largo: 1.4, color: BLANCA, k: 1.2, cuelga: 0.6, de: EM }, { tipo: "bulkhead", x: 21.96, y: 2.95, z: 11, zona: "escalera", giro: O, color: CALIDA, k: 0.8, de: S }, { tipo: "louver", x: 30, y: 3.2, z: 9, zona: "antesala", largo: 2.4, color: BLANCA, k: 1, de: S }, { tipo: "bulkhead", x: 29.5, y: 2.95, z: 4.04, zona: "antesala", giro: 0, color: VERDE, k: 1, de: S },
    // Base del núcleo: focos blancos en corro, la luz de la columna y, cuando se corta todo, solo la columna y unos pilotos
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => { const [x, z] = polar(k % 2 ? 10.4 : 6.2, k * 45); return { tipo: "bell" as const, x, y: 9, z, zona: "nucleo", cuelga: 2.4, color: BLANCA, k: 3.4, alcance: 14, de: EM }; }),
    ...[0, 90, 180, 270].map((g) => { const [x, z] = polar(2.7, g); return { tipo: "bar" as const, x, y: 3.2, z, zona: "nucleo", largo: 1.6, color: CIAN, k: 1.5, oculta: true, alcance: 13, de: S }; }), ...[67.5, 157.5, 247.5, 337.5].map((g) => { const [x, z] = polar(11.9, g); return { tipo: "bar" as const, x, y: 3.4, z, zona: "nucleo", largo: 1, color: ROJA, k: 1, oculta: true, alcance: 6 }; }),
    ...[[11.4, 0], [11.4, 180], [16, 90], [16, 270], [20.6, 0], [20.6, 180]].map(([y, g]) => { const [x, z] = polar(3.2, g); return { tipo: "bar" as const, x, y, z, zona: "nucleo", largo: 1, color: CIAN, k: 3, oculta: true, alcance: 11, de: S }; }), ...[[26.3, 14.6], [33.7, 19.8]].map(([x, y]) => ({ tipo: "bulkhead" as const, x, y, z: 28, zona: "nucleo", giro: x < 30 ? E : O, color: BLANCA, k: 1.6, de: S })),
    { tipo: "bulkhead", x: 30, y: 3.05, z: 15.04, zona: "nucleo", giro: 0, color: VERDE, k: 1.2 },
  ],

  muebles: [
    { id: "cabina", x: 26.03, z: 9.05, giro: E, zona: "antesala", bateria: true },
    { id: "columna", x: CX, z: CZ, zona: "nucleo", accent: 0x4cc4f0, bateria: true }, ...PILARES.map((g) => { const [x, z] = polar(RP, g); return { id: "pilarNucleo" as const, x, z, zona: "nucleo" }; }), ...REJILLAS.map(([x, z]) => ({ id: "rejilla" as const, x, z, zona: "nucleo" })),
    ...[1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((k) => ({ id: "panelNucleo" as const, x: CX, z: CZ, giro: -k * (PI / 8), zona: "nucleo", variante: (k === 1 || k === 15 ? 1 : 0) as 0 | 1, bateria: true })),
    // Llegada
    { id: "rack", x: 11, z: 7.6, giro: 0, zona: "llegada", bateria: ANTES }, { id: "rack", x: 13.6, z: 7.6, giro: 0, zona: "llegada", bateria: ANTES }, { id: "bancos", x: 5, z: 12.4, giro: E, zona: "llegada" }, { id: "locker", x: 15.4, z: 11, giro: O, zona: "llegada" }, { id: "locker", x: 15.4, z: 12, giro: O, zona: "llegada", variante: 1 }, { id: "extinguisher", x: 7.2, z: 17.6, giro: N, zona: "llegada" },
    // Cuadros: el primer circuito
    { id: "cuadro", x: 4.5, z: 24, giro: E, zona: "cuadros" }, { id: "cuadro", x: 4.5, z: 30.4, giro: E, zona: "cuadros" }, { id: "transformador", x: 9.4, z: 25.4, giro: E, zona: "cuadros" }, { id: "armario", x: 12.6, z: 20.5, giro: 0, zona: "cuadros", bateria: ANTES }, { id: "cajas", x: 12.9, z: 33.6, giro: O, zona: "cuadros" }, { id: "bobina", x: 5, z: 34.6, giro: E, zona: "cuadros" }, { id: "extinguisher", x: 13.6, z: 31, giro: O, zona: "cuadros" },
    // Taller
    { id: "mesaEmpalme", x: 5.2, z: 43, giro: E, zona: "taller" }, { id: "estanteria", x: 12.4, z: 38.6, giro: 0, zona: "taller" }, { id: "pale", x: 10.4, z: 44.4, giro: 0, zona: "taller", variante: 1 }, { id: "cajas", x: 13.6, z: 45.6, giro: O, zona: "taller" }, { id: "transpaleta", x: 7.6, z: 47.6, giro: 0.6, zona: "taller" }, { id: "estanteria", x: 7.4, z: 52.4, giro: N, zona: "taller", variante: 1 }, { id: "bobina", x: 12, z: 51.8, giro: 0, zona: "taller" }, { id: "carro", x: 5.2, z: 48.8, giro: E, zona: "taller" },
    // Vapor: el segundo
    { id: "caldera", x: 25.4, z: 51.6, giro: 0, zona: "vapor" }, { id: "caldera", x: 34.6, z: 51.6, giro: 0, zona: "vapor" }, { id: "tanque", x: 23.4, z: 46.2, zona: "vapor" }, { id: "tanque", x: 36.6, z: 46.2, zona: "vapor", variante: 1 }, { id: "cuadro", x: 30, z: 53.55, giro: N, zona: "vapor" }, { id: "cajas", x: 27, z: 47.4, giro: 0, zona: "vapor", variante: 1 }, { id: "cajas", x: 33.4, z: 47.6, giro: 0, zona: "vapor" },
    // Bombas
    { id: "bomba", x: 47.4, z: 41.6, zona: "bombas" }, { id: "bomba", x: 47.4, z: 45.4, zona: "bombas" }, { id: "compresor", x: 53.6, z: 45.2, giro: E, zona: "bombas" }, { id: "tanque", x: 55.4, z: 39.6, zona: "bombas" }, { id: "tanque", x: 55.4, z: 51, zona: "bombas", variante: 1 }, { id: "cajas", x: 49.6, z: 51.8, giro: N, zona: "bombas" }, { id: "extinguisher", x: 49.4, z: 38.3, giro: 0, zona: "bombas" },
    // Seguridad: el tercero
    { id: "cuadro", x: 55.55, z: 30.4, giro: O, zona: "torretas" }, { id: "armario", x: 55.5, z: 24, giro: O, zona: "torretas", bateria: ANTES }, { id: "armario", x: 55.5, z: 26.2, giro: O, zona: "torretas", bateria: ANTES, variante: 1 }, { id: "mesaMando", x: 48.4, z: 20.7, giro: 0, zona: "torretas", bateria: true }, { id: "cajas", x: 50.4, z: 28, giro: 0, zona: "torretas" }, { id: "locker", x: 46.5, z: 33.4, giro: E, zona: "torretas" }, { id: "locker", x: 46.5, z: 34.4, giro: E, zona: "torretas", variante: 1 }, { id: "maleta", x: 53.4, z: 34.6, giro: 0.4, zona: "torretas" },
    // Servidores y control
    ...[[50, 5.4], [52.55, 5.4], [50, 9.4], [52.55, 9.4], [50, 13.2], [52.55, 13.2]].map(([x, z], i) => ({ id: "rack" as const, x, z, giro: i % 2 ? N : 0, zona: "servidores", bateria: ANTES })), { id: "ramal", x: 50, z: 3.28, giro: 0, zona: "servidores", bateria: ANTES }, { id: "ramal", x: 54, z: 3.28, giro: 0, zona: "servidores", bateria: ANTES }, { id: "cajas", x: 56.4, z: 13, giro: O, zona: "servidores" },
    { id: "mesaMando", x: 27.2, y: 3.6, z: 13.4, giro: N, zona: "control", bateria: true }, { id: "silla", x: 26.4, y: 3.6, z: 11.6, giro: 0.3, zona: "control", blando: true }, { id: "silla", x: 28.4, y: 3.6, z: 11.7, giro: -0.4, zona: "control", blando: true }, { id: "armario", x: 28, y: 3.6, z: 5.5, giro: 0, zona: "control", bateria: ANTES }, { id: "armario", x: 30.1, y: 3.6, z: 5.5, giro: 0, zona: "control", bateria: ANTES, variante: 1 }, { id: "rack", x: 37, y: 3.6, z: 13.3, giro: N, zona: "control", bateria: ANTES }, { id: "rack", x: 39.6, y: 3.6, z: 13.3, giro: N, zona: "control", bateria: ANTES },
    { id: "desk", x: 35, y: 3.6, z: 9.4, giro: E, zona: "control" }, { id: "archivador", x: 41.4, y: 3.6, z: 10.8, giro: O, zona: "control" }, { id: "cajas", x: 25, y: 3.6, z: 11.6, giro: E, zona: "control", variante: 1 }, { id: "rack", x: 33.4, z: 6.4, giro: O, zona: "antesala", bateria: true }, { id: "rack", x: 33.4, z: 11.4, giro: O, zona: "antesala", bateria: true }, { id: "rack", x: 26.6, z: 6.4, giro: E, zona: "antesala", bateria: true },
  ],
  tramos: [
    ...[[18, 28, 27.6, 28], [32.4, 28, 42, 28], [30, 30.4, 30, 40]].map(([x0, z0, x1, z1]) => ({ id: "barras" as const, x0, z0, x1, z1, y: 7.2, zona: "nucleo" })), { id: "fibra", x0: 30, z0: 16, x1: 30, z1: 25.6, y: 7.2, zona: "nucleo", antes: true },
    { id: "barras", x0: 4.4, z0: 27.2, x1: 13.8, z1: 27.2, y: 3.9, zona: "cuadros" }, { id: "conducto", x0: 22.4, z0: 48.8, x1: 37.8, z1: 48.8, y: 4.5, zona: "vapor", r: 0.36 }, { id: "tubos", x0: 22.3, z0: 45.4, x1: 37.8, z1: 45.4, y: 3.6, zona: "vapor", r: 0.09, n: 4 }, { id: "tubos", x0: 44.4, z0: 38.4, x1: 44.4, z1: 52.6, y: 3.4, zona: "bombas", r: 0.11, n: 3 }, { id: "bandeja", x0: 46.4, z0: 27.2, x1: 55.8, z1: 27.2, y: 4, zona: "torretas", n: 6 }, { id: "bandeja", x0: 4.4, z0: 50, x1: 15.6, z1: 50, y: 3.7, zona: "taller", n: 5 },
    { id: "fibra", x0: 48.6, z0: 4, x1: 48.6, z1: 17.6, y: 4.6, zona: "servidores", antes: true }, { id: "conducto", x0: 55.6, z0: 3.4, x1: 55.6, z1: 17.6, y: 5.6, zona: "servidores", r: 0.4 }, { id: "bandeja", x0: 24.4, z0: 9.8, x1: 42.6, z1: 9.8, y: 6.3, zona: "control", n: 5 }, { id: "fibra", x0: 10.4, z0: 8.2, x1: 10.4, z1: 17.6, y: 3.3, zona: "llegada", antes: true },
  ],
  letreros: [
    { texto: { es: "CIRCUITO 1", en: "CIRCUIT 1" }, sub: { es: "Arcos", en: "Arcs" }, x: 9, y: 3.05, z: 18, mira: "n", ancho: 1.6, alto: 0.42, zona: "llegada", estilo: "placa", color: "#1f6a74" }, { texto: { es: "CIRCUITO 2", en: "CIRCUIT 2" }, sub: { es: "Vapor", en: "Steam" }, x: 16, y: 3.05, z: 49, mira: "o", ancho: 1.6, alto: 0.42, zona: "taller", estilo: "placa", color: "#1f6a74" }, { texto: { es: "CIRCUITO 3", en: "CIRCUIT 3" }, sub: { es: "Torretas", en: "Turrets" }, x: 51, y: 3.05, z: 38, mira: "s", ancho: 1.6, alto: 0.42, zona: "bombas", estilo: "placa", color: "#1f6a74" },
    { texto: { es: "CONTROL  ↑", en: "CONTROL  ↑" }, x: 51, y: 3.05, z: 20, mira: "s", ancho: 1.5, alto: 0.34, zona: "torretas", estilo: "placa", color: "#2c4a86" }, { texto: { es: "NÚCLEO", en: "CORE" }, x: 30, y: 2.9, z: 14, mira: "n", ancho: 1.3, alto: 0.32, zona: "antesala", estilo: "placa", color: "#2c4a86" }, { texto: { es: "SALIDA", en: "EXIT" }, x: 29.5, y: 2.9, z: 4, mira: "s", ancho: 1.2, alto: 0.3, zona: "antesala", estilo: "placa", color: "#1c6b4a" },
    { texto: { es: "1", en: "1" }, x: 14, y: 3.5, z: 25.2, mira: "o", ancho: 0.8, alto: 0.8, zona: "cuadros", estilo: "letras" }, { texto: { es: "2", en: "2" }, x: 32.6, y: 3.5, z: 45, mira: "s", ancho: 0.8, alto: 0.8, zona: "vapor", estilo: "letras" }, { texto: { es: "3", en: "3" }, x: 46, y: 3.5, z: 30.8, mira: "e", ancho: 0.8, alto: 0.8, zona: "torretas", estilo: "letras" },
  ],
  rayas: [
    { puntos: aro(4.2), color: RAYA_C, zona: "nucleo" }, { puntos: aro(11.6), color: RAYA_M, zona: "nucleo" }, { puntos: [[6.5, 7.2], [6.5, 16], [8.7, 16], [8.7, 22.2]], color: RAYA_C, zona: "llegada" }, { puntos: [[9.3, 38.2], [9.3, 41], [12, 41], [12, 49.2], [22, 49.2]], color: RAYA_C, zona: "taller" }, { puntos: [[44, 48.7], [50.6, 48.7], [50.6, 38.2]], color: RAYA_C, zona: "bombas" }, { puntos: [[50.7, 17.8], [48.4, 17.2], [45.2, 17.2]], color: RAYA_M, zona: "servidores" }, { puntos: [[30, 13.8], [30, 4.2]], color: GRIS, zona: "antesala" },
  ],
  manchas: [
    ...[45, 135, 225, 315].map((g) => { const [x, z] = polar(8.4, g); return { tipo: "scorch" as const, x, z, w: 1.6, d: 1.4, giro: g / 57.3, zona: "nucleo" }; }), { tipo: "stain", x: 26, z: 38, w: 2.6, d: 1.8, zona: "nucleo" }, { tipo: "stain", x: 7, z: 28.4, w: 1.8, d: 2.2, zona: "cuadros" }, { tipo: "stain", x: 11, z: 47.4, w: 2.4, d: 1.8, zona: "taller" }, { tipo: "puddle", x: 27.6, z: 49.6, w: 2.4, d: 1.6, zona: "vapor" }, { tipo: "puddle", x: 50.4, z: 43.6, w: 2.4, d: 1.8, zona: "bombas" }, { tipo: "crack", x: 53.4, z: 16, w: 2.4, d: 1.4, zona: "servidores" },
  ],
  cofres: [{ id: "taller", x: 5.2, z: 40, giro: E, zona: "taller" }, { id: "servidores", x: 56, z: 5, giro: O, zona: "servidores" }],
  peligros: [...ARCOS, ...VAPOR],

  pasos: [
    { id: "circuitos", texto: { es: "Conecta los tres circuitos", en: "Connect the three circuits" }, en: [5, 1.4, 27.2], cuenta: ["on1", "on2", "on3"], metas: [["on1", [5, 1.4, 27.2]], ["on2", [30, 1.4, 52.6]], ["on3", [54.8, 1.4, 30.4]]] },
    { id: "control", texto: { es: "Arranca el núcleo desde control", en: "Start the core from the control room" }, en: [27.6, 5, 12.4] }, { id: "aguanta", texto: { es: "Aguanta en control", en: "Hold the control room" }, en: [30, 5, 10] }, { id: "baja", texto: { es: "Entra en la base del núcleo", en: "Enter the core base" }, en: [30, 1.4, 19] },
    { id: "corta", texto: { es: "Acaba con él: cortar un circuito lo aturde", en: "Take it down: cutting a circuit stuns it" }, en: [30, 1.4, 24], cuenta: ["corte1", "corte2", "corte3"], metas: [["corte1", [13, 1.4, 25.6]], ["corte2", [32.6, 1.4, 46], "vivo2"], ["corte3", [47, 1.4, 30.8], "vivo3"]], espera: { es: "Dispárale: pronto tirará de otro circuito", en: "Shoot it: it will soon draw on another circuit" } },
    { id: "remata", texto: { es: "Acaba con él", en: "Finish it" }, en: [30, 1.4, 24] }, { id: "salir", texto: { es: "Sal por el ascensor", en: "Leave by the lift" }, en: [29.5, 1.4, 1.6], salida: true },
  ],
  aparatos: [
    { id: "on1", x: 4.9, y: 1.4, z: 24, mira: "e", zona: "cuadros", usar: { es: "Conectar el circuito 1", en: "Connect circuit 1" }, al: [{ hacer: "marca", id: "on1" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.8 }, { id: "on2", x: 30, y: 1.4, z: 53.15, mira: "n", zona: "vapor", usar: { es: "Conectar el circuito 2", en: "Connect circuit 2" }, al: [{ hacer: "marca", id: "on2" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.8 }, { id: "on3", x: 55.15, y: 1.4, z: 30.4, mira: "o", zona: "torretas", usar: { es: "Conectar el circuito 3", en: "Connect circuit 3" }, al: [{ hacer: "marca", id: "on3" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.8 },
    // Los seccionadores, junto a cada compuerta
    { id: "corte1", x: 13.98, y: 1.35, z: 25.2, mira: "o", zona: "cuadros", usar: { es: "Cortar el circuito 1", en: "Cut circuit 1" }, falta: { es: "Circuito 1 sin carga: hiérelo hasta que lo use", en: "Circuit 1 idle: hurt it until it draws on this" }, necesita: ["vivo1"], al: [{ hacer: "marca", id: "corte1" }, { hacer: "sonido", id: "golpe" }], forma: "palanca" }, { id: "corte2", x: 32.6, y: 1.35, z: 45.02, mira: "s", zona: "vapor", usar: { es: "Cortar el circuito 2", en: "Cut circuit 2" }, falta: { es: "Circuito 2 sin carga: hiérelo hasta que lo use", en: "Circuit 2 idle: hurt it until it draws on this" }, necesita: ["vivo2"], al: [{ hacer: "marca", id: "corte2" }, { hacer: "sonido", id: "golpe" }], forma: "palanca" },
    { id: "corte3", x: 46.02, y: 1.35, z: 30.8, mira: "e", zona: "torretas", usar: { es: "Cortar el circuito 3", en: "Cut circuit 3" }, falta: { es: "Circuito 3 sin carga: hiérelo hasta que lo use", en: "Circuit 3 idle: hurt it until it draws on this" }, necesita: ["vivo3"], al: [{ hacer: "marca", id: "corte3" }, { hacer: "torretas", id: "torretas", modo: "apagadas" }, { hacer: "corriente" }, { hacer: "paso", id: "remata" }, { hacer: "sonido", id: "golpe" }], forma: "palanca" },
    { id: "terminal", x: 27.6, y: 4.5, z: 12.9, mira: "n", zona: "control", usar: { es: "Arrancar el núcleo", en: "Start the core" }, falta: { es: "Faltan circuitos por conectar", en: "Circuits still to be connected" }, necesita: ["on1", "on2", "on3"], al: [{ hacer: "marca", id: "copia" }, { hacer: "paso", id: "aguanta" }], forma: "nada", radio: 2 },
    { id: "cabina", x: 26, y: 1.5, z: 9.05, mira: "e", zona: "antesala", usar: { es: "Usar la cabina de curación", en: "Use the med booth" }, al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 }, { id: "botiquin1", x: 4, y: 1.5, z: 21.4, mira: "e", zona: "cuadros", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 26.4, y: 1.5, z: 45, mira: "s", zona: "vapor", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 46, y: 1.5, z: 24.4, mira: "e", zona: "torretas", usar: { es: "Usar el botiquín", en: "Use the medkit" }, al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  ],
  juntos: [{ necesita: ["on1", "on2", "on3"], al: [{ hacer: "paso", id: "control" }] }, { necesita: [FIN], al: [...[1, 2, 3].map((i) => ({ hacer: "marca" as const, id: `corte${i}` })), { hacer: "torretas", id: "torretas", modo: "apagadas" }, { hacer: "corriente" }, { hacer: "cumple", tipo: "boss" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] }],

  encuentros: [
    { id: "cuadros", zona: "cuadros", puesto: true, tropa: [{ tipo: "cyberpistol", x: 7.6, z: 34, mira: "s", ronda: [7.6, 29] }, { tipo: "cybershotgun", x: 11.6, z: 31.4, mira: "s" }] }, { id: "taller", zona: "taller", puesto: true, tropa: [{ tipo: "cyberpistol", x: 13, z: 48.8, mira: "n" }, { tipo: "cyberpistol", x: 8, z: 45.2, mira: "s", ronda: [8.6, 41.6] }] },
    { id: "vapor", zona: "vapor", puesto: true, tropa: [{ tipo: "cybershotgun", x: 31, z: 49.4, mira: "o" }, { tipo: "spider", x: 36.4, z: 48.6, mira: "o" }] }, { id: "bombas", zona: "bombas", puesto: true, tropa: [{ tipo: "cyberpistol", x: 50.4, z: 46.6, mira: "o" }, { tipo: "cyberrifle", x: 52.6, z: 41, mira: "s" }] },
    { id: "seguridad", zona: "torretas", puesto: true, tropa: [{ tipo: "cyberpistol", x: 52.6, z: 24, mira: "s", ronda: [48.4, 24] }, { tipo: "cybershotgun", x: 48.6, z: 31.4, mira: "s" }] }, { id: "servidores", zona: "servidores", puesto: true, tropa: [{ tipo: "cyberrifle", x: 45.6, z: 6, y: 3.6, mira: "e" }, { tipo: "cyberpistol", x: 54.6, z: 11.4, mira: "s", ronda: [54.6, 7] }] },
    { id: "asalto", zona: "control", tropa: [{ tipo: "cyberpistol", x: 20.6, z: 6.6, y: 3.6, tras: 1 }, { tipo: "cybershotgun", x: 45.6, z: 7, y: 3.6, tras: 5 }, { tipo: "cyberpistol", x: 20.6, z: 7, y: 3.6, tras: 9 }] },
    { id: "jefe", zona: "nucleo", tropa: [{ tipo: "warden", x: 30, z: 37 }] }, { id: "refuerzo", zona: "nucleo", tropa: [{ tipo: "cyberpistol", x: 21.2, z: 21.6, tras: 5 }] }, { id: "refuerzo2", zona: "nucleo", tropa: [{ tipo: "cyberpistol", x: 21.2, z: 33.6, tras: 10 }] },
    { id: "torretas", zona: "nucleo", tropa: [225, 330].map((g) => { const [x, z] = polar(11.2, g); return { tipo: "turret", x, z, mira: (g === 225 ? "e" : "s") as "e" | "s" }; }) },
  ],
  disparadores: [
    { id: "inicio", x0: 4.8, z0: 2.8, x1: 8.2, z1: 6.4, al: [{ hacer: "paso", id: "circuitos" }] },
    { id: "dentro", x0: 24, z0: 16.4, x1: 36, z1: 26, y1: 2, al: [{ hacer: "marca", id: "dentro" }, { hacer: "encuentro", id: "jefe" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "corta" }] },
    { id: "salida", x0: 27.8, z0: 0, x1: 31.2, z1: 2.6, necesita: [FIN], al: [{ hacer: "ganar" }] },
  ],
};
