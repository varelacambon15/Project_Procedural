// Etapa 3 · Nivel 2. Los ficheros. En el índice te dan tres signaturas (fila, cuerpo y cara) y hay que encontrarlas: el mapa no dice
// dónde están, lo dicen las letras de las filas y los números de los cuerpos. Los cajones se sacan: hacen de escalón para subir a la
// galería y de cobertura en las calles. Al coger la tercera vienen a por ti y la vuelta al índice está ocupada.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Corredizo, Efecto, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const LECTURA = 0xffd7a0, FRIA = 0xcfe2f2, NEUTRA = 0xf2e8d4, ORO = 0xffc060, AMBAR = 0xffa844;
const F = 4.2, B = 8.4, G = B + 2.6, TECHO = B + 7.6;

const z = new Lienzo(64, 78, 1, "e3-l2", {
  inicio: { x: 32, y: B, z: 75, mira: "n" }, niebla: { color: 0x14130f, cerca: 34, lejos: 120 }, foco: [32, 40], alturas: [F, B, G], contrarreloj: 480, nombre: T("Ficheros", "Card stacks"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  rellano: { nombre: T("Rellano", "Landing"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x6f6a62, 0x8d877c], piso: 0x4a4c4e }, ambiente: [[0.08, 0.08, 0.08], [0.16, 0.155, 0.145]] },
  indice: { nombre: T("Índice", "Index"), muro: "madera", piso: "terrazo", cielo: "placas", tintes: { muro: [0x7d5a3c, 0x8a6644], piso: 0x9a9284, cielo: 0x9c9080 }, ambiente: [[0.1, 0.085, 0.065], [0.19, 0.165, 0.13]] },
  nave: { nombre: T("Nave de ficheros", "Card hall"), muro: "yeso", piso: "terrazo", cielo: "vigas", tintes: { muro: [0x4c4238, 0x8f8672], piso: 0x7d766a, cielo: 0x57524a }, ambiente: [[0.085, 0.08, 0.07], [0.165, 0.155, 0.135]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
  bajada: { nombre: T("Bajada al depósito", "Way down to the depot"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x6f6a62, 0x8d877c], piso: 0x4a4c4e }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.15, 0.16]] },
};

// ---------- La planta ----------
const RE = "rellano", IN = "indice", NA = "nave", PO = "pozo", BA = "bajada";
z.pinta(0, r(22, 2, 42, 10), s(PO, 0.5, B + 12)); z.pinta(0, r(22, 10, 42, 11), s(NA, B + 0.9, B + 6.4)); z.pinta(0, r(6, 11, 58, 50), s(NA, B, TECHO));
z.pinta(0, r(29, 50, 35, 51), s(IN, B, B + 3.6)); z.pinta(0, r(18, 51, 46, 63), s(IN, B, B + 4.6)); z.pinta(0, r(30, 63, 34, 64), s(RE, B, B + 2.8)); z.pinta(0, r(26, 64, 38, 77), s(RE, B, B + 3.6));
z.pinta(0, r(46, 56, 47, 58), s(BA, B, B + 2.4)); z.pinta(0, r(47, 53, 59, 62), s(BA, B, B + 4)); z.pinta(0, r(47, 62, 59, 75), s(BA, F, B + 4));
n.ventanas = [{ eje: "z", en: 10.5, a: 22, b: 42, y0: B + 0.9, y1: B + 6.4, zona: NA }];
n.escaleras = [{ x: 56.8, z: 38, y0: B, y1: G, ancho: 2.2, sube: "n", zona: NA }, { x: 53, z: 68.2, y0: F, y1: B, ancho: 2.8, sube: "n", zona: BA }];
n.pasarelas = [{ x0: 55.7, z0: 14, x1: 58, z1: 34.2, y: G, zona: NA }, { x0: 6, z0: 11, x1: 58, z1: 14, y: G, zona: NA }, { x0: 6, z0: 14, x1: 8.3, z1: 46, y: G, zona: NA }];
n.barandas = [{ x0: 55.7, z0: 14, x1: 55.7, z1: 34.2, y: G, zona: NA }, { x0: 8.3, z0: 14, x1: 55.7, z1: 14, y: G, zona: NA }, { x0: 8.3, z0: 14, x1: 8.3, z1: 23.6, y: G, zona: NA }, { x0: 8.3, z0: 26.4, x1: 8.3, z1: 46, y: G, zona: NA }, { x0: 6, z0: 46, x1: 8.3, z1: 46, y: G, zona: NA }, { x0: 47, z0: 62, x1: 51.6, z1: 62, y: B, zona: BA }, { x0: 54.4, z0: 62, x1: 59, z1: 62, y: B, zona: BA }];
n.puertas = [
  { id: "entrada", x: 32, z: 63.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: RE, tipo: "doble", rotulo: T("ÍNDICE", "INDEX") }, { id: "nave", x: 32, z: 50.5, y: B, ancho: 6, alto: 3.6, eje: "x", zona: IN, tipo: "carga", cierre: "guion", rotulo: T("FICHEROS", "CARD STACKS") },
  { id: "bajada", x: 46.5, z: 57, y: B, ancho: 2, alto: 2.4, eje: "z", zona: IN, tipo: "carga", cierre: "guion", rotulo: T("DEPÓSITO", "DEPOT") },
];

// ---------- Ficheros: seis filas, de la A a la F, de diez cuerpos numerados desde la entrada ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona = NA, y = B, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
const FILAS = { A: 12, B: 18.6, C: 25.2, D: 38.8, E: 45.4, F: 52 } as const, ZC = [43.8, 41.4, 39, 36.6, 34.2, 26.8, 24.4, 22, 19.6, 17.2];
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona = NA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
for (const [f, x] of Object.entries(FILAS)) {
  ZC.forEach((zz, i) => { m("cajonera", x, zz, E); for (const lado of [-1, 1]) l(`${i + 1}`, `${i + 1}`, x + lado * 0.925, B + 2.97, zz, lado > 0 ? "e" : "o", 0.62, 0.34); });
  for (const [zz, mira] of [[45.03, "s"], [32.97, "n"], [28.03, "s"], [15.97, "n"]] as const) l(f, f, x, B + 1.75, zz, mira, 1.1, 1.3, NA, "placa");
}
/** Gaveta de un cuerpo: fila, cuerpo, cara, mitad (−1 hacia la entrada… 1 hacia el pozo) y hueco (0, abajo). Sale al ponerse su marca. */
const gaveta = (con: string, f: keyof typeof FILAS, c: number, cara: "e" | "o", mitad: -1 | 1, hueco: number, sale = 1.3): { x: number; y: number; z: number } => {
  const k = cara === "e" ? 1 : -1, x = FILAS[f] + k * 0.11, zz = ZC[c - 1] - mitad * 0.6, y = B + 0.14 + hueco * 0.6;
  (n.corredizos ??= []).push({ id: `g-${con}-${f}${c}${hueco}`, zona: NA, piezas: [{ id: "gaveta", x: 0, z: 0, giro: k * E, zona: NA }], w: 1.56, h: 0.57, d: 1.14, v: 1.5, sitios: [{ en: [x, y, zz] }, { con, en: [x + k * sale, y, zz] }] } satisfies Corredizo);
  return { x: FILAS[f] + k * 0.95, y: y + 0.3, z: zz };
};

// Las tres que se buscan
const ficha = (id: string, x: number, y: number, zz: number, mira: Lado, al: Efecto[] = []) => n.aparatos.push({ id, x, y, z: zz, mira, zona: NA, usar: T("Abrir y coger la ficha", "Open and take the card"), falta: T("Pide antes las signaturas en el índice", "Ask for the shelf marks at the index first"), necesita: ["pide"], al: [{ hacer: "marca", id }, { hacer: "sonido", id: "chapa" }, ...al], forma: "nada", radio: 2 });
const f1 = gaveta("f1", "B", 7, "e", 1, 1, 0.8), f2 = gaveta("f2", "F", 9, "o", -1, 1, 0.8); ficha("f1", f1.x, f1.y, f1.z, "e", [{ hacer: "encuentro", id: "pilla1" }]); ficha("f2", f2.x, f2.y, f2.z, "o", [{ hacer: "encuentro", id: "pilla2" }]);
for (const zz of [17, 21, 25, 37, 41]) { m("fichero", 6.32, zz, E, NA, G); } [[17, 1], [21, 2], [25, 3], [37, 4], [41, 5]].forEach(([zz, i]) => l(`${i}`, `${i}`, 6.04, G + 1.85, zz, "e", 0.4, 0.26)); l("GALERÍA", "GALLERY", 6.04, G + 2.3, 28.1, "e", 2.4, 0.5);
ficha("f3", 6.7, G + 1, 17, "e", [{ hacer: "encuentro", id: "pilla3" }]);
// Las que hacen de escalón: tres seguidas en la cara oeste de la fila A, a 0,7, 1,3 y 1,9, y de ahí a la galería por el hueco de la baranda
gaveta("esc1", "A", 6, "o", -1, 0, 1.36); gaveta("esc2", "A", 6, "o", 1, 1, 1.36); gaveta("esc3", "A", 7, "o", -1, 2, 1.36);
n.aparatos.push({ id: "escala", x: 11.05, y: B + 1.3, z: 27.6, mira: "o", zona: NA, usar: T("Sacar los cajones para subir", "Pull the drawers out to climb"), al: [{ hacer: "marca", id: "esc1" }, { hacer: "sonido", id: "chapa" }, { hacer: "tras", s: 0.35, al: [{ hacer: "marca", id: "esc2" }] }, { hacer: "tras", s: 0.7, al: [{ hacer: "marca", id: "esc3" }] }], forma: "nada", radio: 2 });
// Cobertura: se sacan de un tirón en la calle central
([["cob1", "C", 3, "e", 1], ["cob2", "D", 4, "o", -1], ["cob3", "C", 8, "e", -1], ["cob4", "D", 8, "o", 1], ["cob5", "E", 3, "e", 1], ["cob6", "B", 3, "o", 1]] as const).forEach(([id, f, c, cara, mitad]) => { const a = gaveta(id, f, c, cara, mitad, 0, 1.36); gaveta(id, f, c, cara, mitad, 1, 1.05); n.aparatos.push({ id, x: a.x, y: a.y + 0.7, z: a.z, mira: cara, zona: NA, usar: T("Sacar los cajones (cubren)", "Pull the drawers out (cover)"), al: [{ hacer: "marca", id }, { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.7 }); });
// Al coger la tercera, ellos sacan las suyas
(["C:2:e", "C:5:e", "C:7:e", "D:2:o", "D:6:o", "D:9:o"] as const).forEach((q, i) => { const [f, c, cara] = q.split(":") as [keyof typeof FILAS, string, "e" | "o"]; gaveta("tres", f, +c, cara, i % 2 ? 1 : -1, 0, 1.36); gaveta("tres", f, +c, cara, i % 2 ? 1 : -1, 1, 0.9); });

// ---------- Resto de muebles ----------
for (const zz of [30.6]) { m("mesaLectura", 32, zz, 0, NA, B, { variante: 1 }); } m("cart", 27.2, 38.4, 0.3); m("cart", 37, 21, 0.1); m("cart", 15.4, 40, 0.1); m("cart", 47, 24, 0.1); m("cajas", 6.9, 47.6, E); m("cajas", 57, 47.4, O); m("cajas", 48.4, 48.9, N); m("cajas", 21.6, 48.8, N, NA, B, { variante: 1 });
for (const x of [9, 11, 13, 15, 17, 47, 49, 51, 53]) m("fichero", x, 49.68, N); for (const x of [10, 14, 18, 46, 50]) m("fichero", x, 11.34, 0, NA, B); for (const x of [10, 14, 18, 24, 40, 46, 50]) m("fichero", x, 11.34, 0, NA, G);
// Índice: mostrador de lado a lado, con el hueco de paso, y detrás el índice general
m("mostrador", 25.4, 57, 0, IN); m("mostradorSello", 32, 56.6, 0, IN); m("mostrador", 38.8, 57, 0, IN); for (const x of [20, 22, 24, 26]) m("fichero", x, 51.34, 0, IN); for (const x of [38, 40, 42, 44]) m("fichero", x, 51.34, 0, IN); for (const zz of [53.4, 55.4, 59.4, 61.4]) m("librero", 18.24, zz, E, IN); m("librero", 45.76, 53.4, O, IN); m("sofa", 22.4, 62.3, N, IN); m("sofa", 41.6, 62.3, N, IN); m("jardinera", 27.6, 62.2, 0, IN); m("jardinera", 36.4, 62.2, 0, IN); m("cart", 43.4, 60, 0.4, IN); m("relojSala", 24.4, 51.02, 0, IN, B + 3.1, { blando: true });
// Rellano y bajada
m("estufa", 27, 66, E, RE); m("bancos", 26.4, 71, E, RE); m("bancos", 37.6, 71, O, RE); m("fichero", 28, 76.6, N, RE); m("cajas", 36.6, 75.6, 0.2, RE); m("cajas", 49, 54, 0.2, BA); m("fichero", 58.6, 58, O, BA); m("fichero", 58.6, 55.6, O, BA); m("cart", 49, 71, 0.5, BA, F); m("cajas", 57.6, 73.6, 0.1, BA, F); m("barrel", 48, 73.8, 0, BA, F);
// Pozo: plantas de estantes por encima y por debajo, y la bóveda encendida
for (let k = 0; k < 5; k++) { const y = 4 + k * 3.2; for (const x of [24.2, 26.2, 28.2, 30.2, 34.2, 35.8, 37.8, 39.8]) if ((x * 5 + k * 3) % 7 > 1) m("librero", x, 2.3, 0, PO, y, { blando: true }); for (const zz of [4.4, 6.4, 8.4]) { m("librero", 22.3, zz, E, PO, y, { blando: true }); m("librero", 41.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 22, z0: 2, x1: 42, z1: 3.3, y, zona: PO }); }
m("bovedaPuerta", 32, 2.2, 0, PO, 0.5, { blando: true });

// ---------- Letreros ----------
l("FICHEROS", "CARD STACKS", 32, B + 4.1, 51.04, "s", 6, 0.8, IN, "letras"); l("ÍNDICE", "INDEX", 32, B + 3.2, 64.04, "s", 2.6, 0.55, RE, "letras"); l("PIDA AQUÍ SUS SIGNATURAS", "ASK HERE FOR SHELF MARKS", 32, B + 0.62, 58.32, "s", 1.24, 0.36, IN, "aviso"); l("DEPÓSITO", "DEPOT", 45.96, B + 2.85, 57, "o", 2, 0.42, IN);
l("FILA · CUERPO · CARA", "ROW · UNIT · SIDE", 26.6, B + 2.2, 50.04 + 0.0, "n", 2.8, 0.7, NA, "aviso", ["Las filas van de la A, al oeste, a la F", "Rows run from A, in the west, to F"]); l("ESTRATO 3", "STRATUM 3", 58.96, B + 2, 60, "o", 2, 0.5, BA); l("ESTRATO 4", "STRATUM 4", 53, F + 2.6, 74.96, "n", 3, 0.7, BA, "letras"); l("ESTRATO 2", "STRATUM 2", 32, B + 2.5, 76.96, "n", 2.4, 0.6, RE);
l("OESTE", "WEST", 15.3, B + 0.02, 30.5, "s", 2.2, 0.7, NA, "suelo"); l("ESTE", "EAST", 48.7, B + 0.02, 30.5, "s", 2, 0.7, NA, "suelo");
n.manchas = [[31, 40, 3, 2, NA, B], [22, 30, 3, 2, NA, B], [42, 30, 2, 3, NA, B], [32, 20, 3, 3, NA, B], [9, 40, 2, 3, NA, B], [55, 45, 2, 2, NA, B], [28, 60, 3, 2, IN, B], [31, 70, 3, 3, RE, B], [52, 71, 4, 3, BA, F]].map(([x, zz, w, d, zona, y], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: y as number, giro: i * 0.8, zona: zona as string }));
const ad = (id: "corcho" | "cuadro" | "radiador" | "percha" | "papeles" | "alfombra" | "extintorMural", x: number, y: number, zz: number, giro: number, zona: string, w?: number, h?: number, v?: number) => (n.adornos ??= []).push({ id, x, y, z: zz, giro, zona, w, h, v });
ad("alfombra", 32, B + 0.01, 60.6, E, IN, 2.6, 5); ad("corcho", 43, B + 1.9, 62.98, N, IN, 2); ad("cuadro", 21, B + 2, 62.98, N, IN, 1.8, 1.2, 2); ad("extintorMural", 26.02, B + 1.3, 65, E, RE); ad("papeles", 30, B + 0.01, 44, 0.3, NA); ad("papeles", 34.4, B + 0.01, 26, 1.1, NA); ad("papeles", 21.8, B + 0.01, 21, 0.2, NA); ad("papeles", 48, B + 0.01, 18.6, 0.8, NA); ad("cuadro", 37.98, B + 1.9, 67, O, RE, 1.8, 1.2, 4);

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), foco = (x: number, y: number, zz: number, zona: string, color: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona, color, k, de: S, oculta: true, alcance });
for (const zz of [17.5, 24.5, 31, 37.5, 44]) { L({ tipo: "pendant", x: 32, y: TECHO, z: zz, cuelga: 2.6, zona: NA, color: LECTURA, k: 8, de: S, alcance: 15 }); for (const x of [15.3, 21.9, 42.1, 48.7]) L({ tipo: "tubes", x, y: TECHO, z: zz, cuelga: 3.4, giro: E, zona: NA, color: NEUTRA, k: (x * 3 + zz) % 5 > 3.4 ? 1.5 : 2.6, de: S, alcance: 11, estado: x === 48.7 && zz === 24.5 ? "flick" : undefined }); }
for (const zz of [18, 27, 36, 44]) { L({ tipo: "sconce", x: 6.02, y: G + 2.6, z: zz, giro: E, zona: NA, color: LECTURA, k: 1.9, de: S }); L({ tipo: "sconce", x: 6.02, y: B + 1.85, z: zz, giro: E, zona: NA, color: LECTURA, k: 1.5, de: S }); L({ tipo: "sconce", x: 57.98, y: zz < 34 ? G + 2.6 : B + 2.5, z: zz, giro: O, zona: NA, color: LECTURA, k: 1.8, de: S }); }
for (const x of [12, 22, 42, 52]) L({ tipo: "sconce", x, y: B + 2.6, z: 49.98, giro: N, zona: NA, color: LECTURA, k: 1.8, de: S }); foco(32, B + 3, 14, NA, FRIA, 3, 9);
foco(32, B + 3.4, 54, IN, LECTURA, 3, 8); foco(32, B + 3.4, 60.4, IN, LECTURA, 2.4, 7); for (const x of [23, 41]) L({ tipo: "pendant", x, y: B + 4.6, z: 57, cuelga: 1.5, zona: IN, color: LECTURA, k: 3.4, de: S, alcance: 10 }); for (const x of [22, 42]) L({ tipo: "sconce", x: x === 22 ? 18.02 : 45.98, y: B + 2.9, z: x === 22 ? 57.4 : 60.4, giro: x === 22 ? E : O, zona: IN, color: LECTURA, k: 1.6, de: S });
for (const zz of [67.5, 73]) L({ tipo: "slab", x: 32, y: B + 3.6, z: zz, zona: RE, color: LECTURA, k: 2.6, de: S }); L({ tipo: "slab", x: 53, y: B + 4, z: 57.5, zona: BA, color: LECTURA, k: 2.8, de: S }); for (const zz of [66, 72]) L({ tipo: "bulkhead", x: 58.95, y: F + 3.2, z: zz, giro: O, zona: BA, color: AMBAR, k: 3, de: S }); L({ tipo: "bulkhead", x: 47.05, y: F + 3.2, z: 71, giro: E, zona: BA, color: AMBAR, k: 3, de: S });
for (const x of [26, 38]) { foco(x, B + 9, 6, PO, FRIA, 13, 15); foco(x, B - 1, 6.6, PO, FRIA, 5, 11); } foco(32, 5.4, 7, PO, ORO, 17, 13); foco(32, 2.4, 6, PO, ORO, 8, 8); for (let k = 0; k < 5; k++) L({ tipo: "sconce", x: 32, y: 6 + k * 3.2, z: 2.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });

// ---------- Lo que se hace ----------
n.aparatos.push(
  { id: "pide", x: 32, y: B + 1.2, z: 58.4, mira: "s", zona: IN, usar: T("Pedir las signaturas", "Ask for the shelf marks"), al: [{ hacer: "marca", id: "pide" }, { hacer: "abrir", puerta: "nave" }, { hacer: "sonido", id: "golpe" }, { hacer: "paso", id: "busca" }], forma: "nada", radio: 2 },
  { id: "entrega", x: 32, y: B + 1.2, z: 54.8, mira: "n", zona: IN, usar: T("Entregar las tres fichas", "Hand in the three cards"), falta: T("Faltan fichas", "Cards missing"), necesita: ["f1", "f2", "f3", "despeja"], al: [{ hacer: "marca", id: "sello" }, { hacer: "abrir", puerta: "bajada" }, { hacer: "sonido", id: "golpe" }, { hacer: "paso", id: "bajar" }, { hacer: "cumple", tipo: "retrieve" }], forma: "nada", radio: 2 },
  { id: "botiquin", x: 57.98, y: B + 1.5, z: 43, mira: "o", zona: NA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 26.02, y: B + 1.5, z: 68, mira: "e", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  { id: "cabina", x: 45.3, y: B + 1.35, z: 61.9, mira: "o", zona: IN, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
); m("cabina", 45.97, 61.9, O, IN);
n.cofres = [{ id: "galeria", x: 7, z: 44.6, y: G, giro: E, zona: NA }, { id: "fondo", x: 56.8, z: 12.4, y: B, giro: O, zona: NA }, { id: "suroeste", x: 6.9, z: 45.2, y: B, giro: E, zona: NA }];
const DONDE = T("Busca tres fichas: fila B, cuerpo 7, cara este · fila F, cuerpo 9, cara oeste · galería, fichero 1", "Find three cards: row B, unit 7, east side · row F, unit 9, west side · gallery, cabinet 1");
n.pasos = [
  { id: "pide", texto: T("Pide las signaturas en el índice", "Ask for the shelf marks at the index"), en: [32, B + 1.4, 59.2] },
  { id: "busca", texto: DONDE, en: [32, B + 1.4, 31], busca: true, cuenta: ["f1", "f2", "f3"], metas: [["f1", [f1.x + 0.8, B + 1.4, f1.z]], ["f2", [f2.x - 0.8, B + 1.4, f2.z]], ["f3", [7.5, G + 1.4, 17]]] },
  { id: "vuelve", texto: T("Vuelve al índice: te están esperando", "Get back to the index: they are waiting for you"), en: [32, B + 1.4, 47.5] },
  { id: "entrega", texto: T("Entrega las fichas en el mostrador", "Hand the cards in at the counter"), en: [32, B + 1.4, 54] },
  { id: "bajar", texto: T("Baja al depósito", "Go down to the depot"), en: [53, F + 1.4, 73], salida: true },
];
n.juntos = [{ necesita: ["f1", "f2", "f3"], al: [{ hacer: "marca", id: "tres" }, { hacer: "encuentro", id: "vuelta" }, { hacer: "paso", id: "vuelve" }, { hacer: "sonido", id: "alarma" }] }];
const solo = (id: string, tipo: string, x: number, zz: number, y: number, mira: Lado, ronda?: [number, number], zona = NA) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y, mira, ronda }] });
solo("indice", "cyberpistol", 38, 60, B, "o", undefined, IN); solo("central1", "cyberrifle", 29, 44, B, "s", [29, 19]); solo("central2", "cybershotgun", 35, 18, B, "s", [35, 40]); solo("calleB", "cyberpistol", 22, 36, B, "s", [22, 18]); solo("calleA", "cyberblade", 15.2, 20, B, "s", [15.2, 38]); solo("calleE", "cyberpistol", 42, 42, B, "n", [42, 20]); solo("calleF", "cyberrifle", 48.6, 19, B, "s", [48.6, 41]); solo("orilla", "cyberpistol", 54.6, 26, B, "s"); solo("galeria", "cyberrifle", 7.4, 36, G, "n", [7.4, 19]); solo("norte", "cyberlight", 32, 12.6, G, "s", [48, 12.6]);
type Q = [string, number, number, number, number]; const viene = (id: string, al: Efecto[] | undefined, ...q: Q[]) => n.encuentros.push({ id, zona: NA, al, tropa: q.map(([tipo, x, zz, y, tras]) => ({ tipo, x, z: zz, y, tras })) });
viene("pilla1", undefined, ["cyberblade", 22, 30.4, B, 1.4], ["cyberpistol", 22, 14.6, B, 2.4]); viene("pilla2", undefined, ["cyberpistol", 48.6, 30.4, B, 1.4], ["hound", 48.6, 12.6, B, 2.6]); viene("pilla3", undefined, ["cybershock", 20, 12.6, G, 1.4], ["cyberpistol", 7.3, 34, G, 2.4]);
viene("vuelta", [{ hacer: "marca", id: "despeja" }, { hacer: "paso", id: "entrega" }], ["cyberrifle", 29.4, 46, B, 0.6], ["cyberrifle", 34.6, 46, B, 0.8], ["cyberbreacher", 32, 48, B, 1.2], ["cyberpistol", 28.6, 35, B, 1.6], ["cybershotgun", 35.4, 34, B, 3], ["cyberpistol", 15.4, 47, B, 5], ["cyberpistol", 48.6, 47, B, 5], ["cybercaptain", 32, 47, B, 9], ["drone", 32, 26.5, B, 11]);
n.disparadores = [{ id: "inicio", x0: 26, z0: 64, x1: 38, z1: 77, y0: B - 1, al: [{ hacer: "paso", id: "pide" }] }, { id: "sale", x0: 47, z0: 69, x1: 59, z1: 75, y0: F - 1, y1: F + 3, necesita: ["sello"], al: [{ hacer: "ganar" }] }];
export const E3N2: Nivel = z.acaba();
