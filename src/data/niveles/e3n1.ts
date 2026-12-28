// Etapa 3 · Nivel 1. Vestíbulo y sala de lectura del archivo. La sala cuenta el ruido (silencio.ts): quien dispara poco, golpea o lleva
// silenciador la cruza sin que caigan las persianas; quien no, se queda dentro con la guardia. Hay que subir a la galería a por el pase,
// sellarlo en el mostrador del centro y salir por la escalera del pozo. Al sellar, el reloj da la hora y rompe el silencio por ti.
// Desde la entrada se ve la salida, al fondo, y detrás el pozo por el que se baja el resto de la etapa.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const LECTURA = 0xffd7a0, APLIQUE = 0xffc27c, BANQUERO = 0xffe2a4, FRIA = 0xcfe2f2, ORO = 0xffc060, AMBAR = 0xffa844;
/** Fondo de la escalera, planta de la sala y galería. */
const F = 8.4, B = 16.8, G = B + 4.6, TECHO = B + 11;

const z = new Lienzo(68, 80, 3, "e3-l1", {
  inicio: { x: 33, y: B, z: 74, mira: "n" }, niebla: { color: 0x1a1512, cerca: 36, lejos: 130 }, foco: [33, 42], alturas: [F, B, G], contrarreloj: 420, nombre: T("Sala de lectura", "Reading room"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  vestibulo: { nombre: T("Vestíbulo", "Entrance hall"), muro: "madera", piso: "terrazo", cielo: "placas", pilar: 5, tintes: { muro: [0x7d5a3c, 0x8a6644], piso: 0xa79f90, cielo: 0x9c9080 }, ambiente: [[0.1, 0.085, 0.065], [0.2, 0.17, 0.135]] },
  guardarropa: { nombre: T("Guardarropa", "Cloakroom"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x5d4a3a, 0xb3a58c], piso: 0x8f877a }, ambiente: [[0.1, 0.085, 0.065], [0.19, 0.165, 0.135]] },
  lectura: { nombre: T("Sala de lectura", "Reading room"), muro: "madera", piso: "moqueta", cielo: "vidriera", tintes: { muro: [0x6e4d33, 0x7d5a3c], piso: 0x5a3a32, cielo: 0x5b6d7c }, ambiente: [[0.09, 0.075, 0.06], [0.17, 0.145, 0.115]] },
  galeria: { nombre: T("Galería", "Gallery"), muro: "madera", piso: "moqueta", cielo: "vidriera", tintes: { muro: [0x6e4d33, 0x7d5a3c], piso: 0x4a3a30, cielo: 0x5b6d7c }, ambiente: [[0.09, 0.075, 0.06], [0.17, 0.145, 0.115]] },
  mapas: { nombre: T("Sala de mapas", "Map room"), muro: "yeso", piso: "moqueta", cielo: "placas", tintes: { muro: [0x3f4d48, 0xa89c84], piso: 0x3c4640 }, ambiente: [[0.09, 0.085, 0.07], [0.18, 0.17, 0.145]] },
  ficheros: { nombre: T("Catálogo", "Card catalogue"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x5d4a3a, 0xb3a58c], piso: 0x8a8274 }, ambiente: [[0.1, 0.085, 0.065], [0.19, 0.165, 0.135]] },
  despacho: { nombre: T("Despacho de conservación", "Curator's office"), muro: "madera", piso: "moqueta", cielo: "placas", tintes: { muro: [0x6e4d33, 0x8a6644], piso: 0x39443c }, ambiente: [[0.1, 0.085, 0.065], [0.19, 0.165, 0.13]] },
  deposito: { nombre: T("Depósito de la galería", "Gallery store"), muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x54524c, 0x9c968a], piso: 0x77736a }, ambiente: [[0.09, 0.085, 0.08], [0.17, 0.165, 0.155]] },
  escalera: { nombre: T("Escalera del pozo", "Well stairs"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x6f6a62, 0x8d877c], piso: 0x4a4c4e }, ambiente: [[0.07, 0.075, 0.085], [0.135, 0.145, 0.16]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
  salida: { nombre: T("Bajada a los ficheros", "Way down to the stacks"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x6f6a62, 0x8d877c], piso: 0x4a4c4e }, ambiente: [[0.08, 0.075, 0.065], [0.16, 0.145, 0.125]] },
};

// ---------- La planta ----------
const LE = "lectura", GA = "galeria", VE = "vestibulo", GU = "guardarropa", MA = "mapas", FI = "ficheros", DE = "despacho", DP = "deposito", ES = "escalera", PO = "pozo", SA = "salida";
// Pozo, escalera y salida, por debajo de todo
z.pinta(0, r(22, 2, 44, 11), s(PO, 0.5, TECHO)); z.pinta(0, r(22, 11, 44, 12), s(ES, F + 0.9, TECHO - 2)); z.pinta(0, r(20, 12, 46, 21), s(ES, F, TECHO - 2)); z.pinta(0, r(20, 21, 46, 25), s(ES, F, B - 0.4)); z.pinta(1, r(20, 21, 46, 25), s(ES, B, TECHO - 2));
z.pinta(0, r(31, 25, 35, 26), s(SA, F, F + 3.2)); z.pinta(0, r(28, 26, 38, 37), s(SA, F, F + 3.8));
// Sala de lectura: el centro, de once metros, y el anillo bajo la galería
z.pinta(1, r(18, 26, 48, 57), s(LE, B, TECHO)); for (const q of [r(14, 26, 18, 61), r(48, 26, 52, 61), r(18, 57, 48, 61)]) { z.pinta(1, q, s(LE, B, G - 0.4)); z.pinta(2, q, s(GA, G, TECHO)); }
z.pinta(1, r(31, 25, 35, 26), s(LE, B, B + 3.6)); for (const x of [25, 36]) z.pinta(1, r(x, 25, x + 5, 26), s(LE, B + 0.3, B + 4.2));
// Entrada
z.pinta(1, r(24, 62, 42, 76), s(VE, B, B + 6.4)); z.pinta(1, r(31, 61, 35, 62), s(VE, B, B + 3.6)); z.pinta(1, r(8, 62, 23, 74), s(GU, B, B + 3.4)); z.pinta(1, r(23, 67, 24, 69), s(GU, B, B + 2.4)); z.pinta(1, r(15, 61, 17, 62), s(GU, B, B + 2.4));
// Cuartos de la planta y de la galería
z.pinta(1, r(3, 32, 13, 46), s(MA, B, B + 3.6)); z.pinta(1, r(13, 38, 14, 40), s(MA, B, B + 2.4)); z.pinta(1, r(13, 33, 14, 37), s(MA, B + 0.95, B + 2.6));
z.pinta(1, r(53, 32, 64, 48), s(FI, B, B + 3.6)); z.pinta(1, r(52, 38, 53, 40), s(FI, B, B + 2.4));
z.pinta(2, r(53, 33, 64, 47), s(DE, G, G + 3.6)); z.pinta(2, r(52, 38, 53, 40), s(DE, G, G + 2.4)); z.pinta(2, r(52, 42, 53, 46), s(DE, G + 0.95, G + 2.6));
z.pinta(2, r(4, 33, 13, 47), s(DP, G, G + 3.4)); z.pinta(2, r(13, 39, 14, 41), s(DP, G, G + 2.4));

n.escaleras = [
  { x: 24.9, z: 28, y0: B, y1: G, ancho: 2.4, sube: "o", zona: LE, madera: true }, { x: 41.1, z: 28, y0: B, y1: G, ancho: 2.4, sube: "e", zona: LE, madera: true },
  { x: 21.4, z: 14.7, y0: F + 4.2, y1: B, ancho: 2.4, sube: "s", zona: ES }, { x: 44.6, z: 21, y0: F, y1: F + 4.2, ancho: 2.4, sube: "n", zona: ES },
];
n.pasarelas = [{ x0: 20, z0: 12, x1: 46, z1: 14.7, y: F + 4.2, zona: ES }];
const b = (x0: number, z0: number, x1: number, z1: number, y: number, zona: string, madera = false) => ({ x0, z0, x1, z1, y, zona, madera });
n.barandas = [b(18, 26, 18, 26.7, G, GA, true), b(18, 29.3, 18, 57, G, GA, true), b(48, 26, 48, 26.7, G, GA, true), b(48, 29.3, 48, 57, G, GA, true), b(18, 57, 48, 57, G, GA, true), b(22.7, 21, 46, 21, B, ES), b(22.7, 14.7, 43.3, 14.7, F + 4.2, ES)];
n.ventanas.push({ eje: "z", en: 11.5, a: 22, b: 44, y0: F + 0.9, y1: TECHO - 2, zona: ES }, { eje: "z", en: 25.5, a: 25, b: 30, y0: B + 0.3, y1: B + 4.2, zona: LE }, { eje: "z", en: 25.5, a: 36, b: 41, y0: B + 0.3, y1: B + 4.2, zona: LE },
  { eje: "x", en: 13.5, a: 33, b: 37, y0: B + 0.95, y1: B + 2.6, zona: MA, rompe: true }, { eje: "x", en: 52.5, a: 42, b: 46, y0: G + 0.95, y1: G + 2.6, zona: DE, rompe: true });
const PER = "persianas";
n.puertas = [
  { id: "entrada", x: 33, z: 61.5, y: B, ancho: 4, alto: 3.6, eje: "x", zona: VE, tipo: "carga", sin: PER, rotulo: T("SALA DE LECTURA", "READING ROOM") }, { id: "servicio", x: 16, z: 61.5, y: B, ancho: 2, alto: 2.4, eje: "x", zona: GU, tipo: "carga", sin: PER },
  { id: "guardarropa", x: 23.5, z: 68, y: B, ancho: 2, alto: 2.4, eje: "z", zona: GU, aspecto: "cuarto", rotulo: T("GUARDARROPA", "CLOAKROOM") },
  { id: "mapas", x: 13.5, z: 39, y: B, ancho: 2, alto: 2.4, eje: "z", zona: MA, tipo: "carga", sin: PER, rotulo: T("MAPAS", "MAPS") }, { id: "ficheros", x: 52.5, z: 39, y: B, ancho: 2, alto: 2.4, eje: "z", zona: FI, tipo: "carga", sin: PER, rotulo: T("CATÁLOGO", "CATALOGUE") },
  { id: "despacho", x: 52.5, z: 39, y: G, ancho: 2, alto: 2.4, eje: "z", zona: DE, aspecto: "cuarto", rotulo: T("CONSERVACIÓN", "CURATOR") }, { id: "deposito", x: 13.5, z: 40, y: G, ancho: 2, alto: 2.4, eje: "z", zona: DP, aspecto: "cuarto", rotulo: T("DEPÓSITO", "STORE") },
  { id: "bajada", x: 33, z: 25.5, y: B, ancho: 4, alto: 3.6, eje: "x", zona: LE, tipo: "cristal", cierre: "guion", rotulo: T("AL POZO", "TO THE WELL") },
];

// ---------- El silencio ----------
const MED = [{ x: 30.2, z: 26.02, giro: 0 }, { x: 14.02, z: 47.4, giro: E }, { x: 51.98, z: 47.4, giro: O }, { x: 29.6, z: 60.98, giro: N }].map((q) => ({ ...q, y: B + 0.75, zona: LE }));
n.silencio = { desde: "dentro", hasta: "callado", guardias: ["guardia1", "guardia2", "guardia3"], reloj: { con: "sellado", guardia: "hora", x: 33, z: 26 }, medidores: MED };

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = B, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: LE, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = B, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
for (const q of MED) m("medidorRuido", q.x, q.z, q.y, q.giro, { blando: true }); m("relojSala", 33, 26.02, B + 7.2, 0, { blando: true });
// Sala: el mostrador en medio, las mesas a los lados y las estanterías partiéndola en calles
m("mostradorSello", 33, 42);
[33.6, 39.2, 44.8, 50.4].forEach((zz, i) => { m("mesaLectura", 24.6, zz, B, i % 2 ? 0.02 : 0, { variante: (i % 2) as 0 | 1 }); m("mesaLectura", 41.4, zz, B, i % 2 ? PI : PI - 0.02, { variante: ((i + 1) % 2) as 0 | 1 }); });
m("estanteSala", 33, 52.6, B, 0, { variante: 1 }); m("estanteSala", 33, 34.4, B, 0); m("estanteSala", 28.9, 47.6, B, E); m("estanteSala", 37.1, 47.6, B, E, { variante: 1 }); m("estanteSala", 28.9, 36.6, B, E); m("estanteSala", 37.1, 36.6, B, E); m("estanteSala", 19.6, 54.4, B, 0); m("estanteSala", 46.4, 54.4, B, 0);
for (const zz of [27.4, 29.4, 31.4, 49.8, 51.8, 53.8, 55.8]) { m("librero", 14.2, zz, B, E); m("librero", 51.8, zz, B, O); } for (const zz of [42, 44]) { m("librero", 14.2, zz, B, E); m("librero", 51.8, zz, B, O); } for (const x of [20, 22, 24, 26, 40, 42, 44, 46]) m("librero", x, 60.8, B, N);
m("sofa", 20.4, 58.4, B, 0); m("sofa", 45.6, 58.4, B, 0);
// Galería
const ga = (id: Mueble["id"], x: number, zz: number, giro: number) => e(id, x, zz, giro, GA, G); for (const zz of [27.4, 29.4, 31.4, 33.4, 35.4, 45, 47, 49, 51, 53, 55]) { ga("librero", 14.2, zz, E); if (zz < 36 || zz > 46) ga("librero", 51.8, zz, O); } for (let x = 19; x < 48; x += 2) if (Math.abs(x - 33) > 1) ga("librero", x, 60.8, N); ga("sofa", 33, 60.4, N);
// Vestíbulo y guardarropa
e("mostrador", 29, 69.4, E, VE); e("torno", 31.2, 65.2, 0, VE); e("torno", 34.8, 65.2, 0, VE); e("arco", 33, 65.2, 0, VE); e("sofa", 40.9, 70, O, VE); e("sofa", 40.9, 73, O, VE); e("jardinera", 37.6, 62.8, 0, VE); e("jardinera", 28.4, 62.8, 0, VE); e("fichero", 41.5, 65.6, O, VE); e("bancos", 26, 75.4, N, VE); e("bancos", 40, 75.4, N, VE);
for (let i = 0; i < 6; i++) e("locker", 8.5, 63.4 + i * 1.02, E, GU); e("barra", 13, 70.6, 0, GU); e("cajas", 9.4, 72.6, 0.2, GU); e("cart", 20.6, 72.4, 0.5, GU); e("bancos", 19.6, 62.6, 0, GU); e("vending", 11.6, 73.4, N, GU, B, { bateria: true }); e("fichero", 21, 65, O, GU);
// Mapas
e("mesaJuntas", 8, 36.6, E, MA); e("fichero", 5, 45.6, N, MA, B, { variante: 1 }); e("fichero", 7.1, 45.6, N, MA); e("estanteSala", 4.6, 41.6, E, MA); e("cabina", 3.02, 34.2, E, MA); e("cajas", 11.6, 45, 0.1, MA); e("archivador", 12.4, 32.5, 0, MA); e("archivador", 11.8, 32.5, 0, MA, B, { variante: 1 });
// Catálogo: calles de ficheros
for (const x of [56, 59.6]) for (const zz of [34.4, 36.4, 42.4, 44.4]) { e("fichero", x, zz, E, FI, B, { variante: x === 56 && zz === 36.4 ? 1 : 0 }); e("fichero", x - 0.62, zz, O, FI); } for (const zz of [34, 36, 44, 46]) e("fichero", 63.6, zz, O, FI, B, { variante: zz === 44 ? 1 : 0 }); e("mesaEmpalme", 61.4, 47.3, N, FI); e("cart", 57.6, 40.2, 0.3, FI);
// Despacho y depósito, arriba
e("mesaJuntas", 58, 36.4, 0, DE, G); e("desk", 61.4, 42, O, DE, G); e("librero", 63.8, 36, O, DE, G); e("librero", 63.8, 38, O, DE, G); e("librero", 57, 46.8, N, DE, G); e("librero", 59, 46.8, N, DE, G); e("sofa", 55, 45.9, N, DE, G); e("fichero", 62.6, 33.4, 0, DE, G); e("plant", 53.7, 33.7, 0, DE, G);
for (const zz of [35.4, 37.2]) e("estanteria", 7.6, zz, 0, DP, G, { variante: zz > 36 ? 1 : 0 }); for (const zz of [42.8, 44.8]) e("estanteria", 7.6, zz, 0, DP, G); e("cajas", 4.8, 39.6, E, DP, G); e("cajas", 11.6, 46, 0, DP, G); e("cart", 11, 37, 0.4, DP, G);
// Pozo: una planta de estantes tras otra hasta la puerta de la bóveda, encendida al fondo
for (let k = 0; k < 6; k++) { const y = 7 + k * 3.4; for (const x of [24.2, 26.2, 28.2, 30.2, 35.8, 37.8, 39.8, 41.8]) if ((x * 5 + k * 3) % 7 > 1) e("librero", x, 2.3, 0, PO, y, { blando: true }); for (const zz of [4.4, 6.4, 8.4]) { e("librero", 22.3, zz, E, PO, y, { blando: true }); e("librero", 43.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 22, z0: 2, x1: 44, z1: 3.3, y, zona: PO }); }
e("bovedaPuerta", 33, 2.2, 0, PO, 0.5, { blando: true });
e("barrel", 27, 23.6, 0, ES, F); e("cajas", 38, 23.8, 0.2, ES, F); e("cart", 24, 17, 0.7, ES, F); e("bancos", 41, 24.6, N, ES); e("fichero", 23.6, 24.6, N, ES); e("cart", 36.6, 34.8, 0.4, SA, F); e("fichero", 28.5, 31, E, SA, F); e("fichero", 28.5, 33.2, E, SA, F);

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = LE, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("SILENCIO", "SILENCE", 33, B + 4.7, 62.04, "s", 7, 1, VE, "letras"); l("LA SALA CUENTA EL RUIDO", "THE ROOM COUNTS NOISE", 36.8, B + 1.9, 62.04, "s", 1.9, 0.9, VE, "aviso", ["Si se llena, se cierra", "When it fills, it locks"]);
l("ARCHIVO", "ARCHIVE", 33, B + 4.9, 75.96, "n", 7, 1.1, VE, "letras"); l("GUARDARROPA", "CLOAKROOM", 24.04, B + 2.8, 68, "e", 2.4, 0.42, VE); l("MAPAS", "MAPS", 14.04, B + 2.85, 39, "e", 1.8, 0.42); l("CATÁLOGO", "CATALOGUE", 51.96, B + 2.85, 39, "o", 2, 0.42);
l("CONSERVACIÓN", "CURATOR", 51.96, G + 2.85, 39, "o", 2.6, 0.45, GA); l("DEPÓSITO", "STORE", 14.04, G + 2.85, 40, "e", 2, 0.42, GA); l("AL POZO", "TO THE WELL", 33, B + 4.3, 26.04, "s", 4.4, 0.7, LE, "letras"); l("PASES: CONSERVACIÓN, GALERÍA ESTE", "PASSES: CURATOR, EAST GALLERY", 37.6, B + 1.9, 26.04 + 34.92, "n", 2.6, 0.6, LE, "aviso");
l("FICHEROS", "CARD STACKS", 33, F + 3.45, 26.04, "s", 3.4, 0.5, SA); for (const [k, y] of [["1", B + 2.6], ["2", F + 4.2 + 2.4], ["3", F + 2.4]] as const) l(`ESTRATO ${k}`, `STRATUM ${k}`, 45.96, y, k === "2" ? 13.4 : 23, "o", 2, 0.5, ES);
n.rayas = [{ puntos: [[33, 61], [33, 56], [39.4, 56], [39.4, 31.6], [36, 31.6], [36, 30.2], [40.6, 30.2]], y: B, color: 0xb08a48, ancho: 0.1, zona: LE }];
n.manchas = [[27, 55, 3, 2, LE, B], [38, 40, 2.4, 2, LE, B], [16, 46, 2, 3, LE, B], [34, 70, 3, 2, VE, B], [12, 67, 3, 2, GU, B], [32, 17, 5, 3, ES, F], [32, 31, 4, 2, SA, F]].map(([x, zz, w, d, zona, y], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: y as number, giro: i * 0.8, zona: zona as string }));
const ad = (id: "corcho" | "cuadro" | "radiador" | "percha" | "papeles" | "alfombra" | "extintorMural" | "pasamanos", x: number, y: number, zz: number, giro: number, zona: string, w?: number, h?: number, v?: number) => (n.adornos ??= []).push({ id, x, y, z: zz, giro, zona, w, h, v });
ad("alfombra", 33, B + 0.01, 70, 0, VE, 3, 9); [64.4, 66.8].forEach((zz, i) => ad("cuadro", 41.98, B + 2.6, zz, O, VE, 1.5, 1.1, i)); ad("cuadro", 41.98, B + 2.4, 71.5, O, VE, 2.2, 1.4, 3); ad("percha", 14, B + 1.8, 73.98, N, GU, 3); ad("percha", 18, B + 1.8, 73.98, N, GU, 3, undefined, 1); ad("cuadro", 9.6, B + 1.8, 45.98, N, MA, 1.6, 1.1, 2); ad("cuadro", 6.4, B + 1.9, 32.02, 0, MA, 2.4, 1.4, 4); ad("corcho", 57, B + 1.8, 47.98, N, FI, 2); ad("cuadro", 57.4, G + 1.9, 33.02, 0, DE, 2.2, 1.3, 1); ad("corcho", 63.98, G + 1.7, 41, O, DE, 1.8); ad("papeles", 59, G + 0.01, 41, 0.4, DE); ad("papeles", 26, B + 0.01, 42.4, 1, LE); ad("papeles", 40, B + 0.01, 48, 0.2, LE); ad("extintorMural", 24.02, B + 1.3, 73, E, VE);

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), ap = (x: number, y: number, zz: number, giro: number, zona: string, k = 1.5, color = APLIQUE) => L({ tipo: "sconce", x, y, z: zz, giro, zona, color, k, de: S }), foco = (x: number, y: number, zz: number, zona: string, color: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona, color, k, de: S, oculta: true, alcance });
for (const zz of [33, 42, 51]) for (const x of [25, 41]) L({ tipo: "pendant", x, y: TECHO, z: zz, cuelga: 4.4, zona: LE, color: LECTURA, k: 15, de: S, alcance: 19 });
for (const zz of [33.6, 39.2, 44.8, 50.4]) for (const x of [24.6, 41.4]) foco(x, B + 1.7, zz, LE, BANQUERO, 0.75, 5); foco(33, B + 3.4, 42, LE, BANQUERO, 4.2, 9); foco(33, B + 8.6, 29.4, LE, LECTURA, 4, 9); foco(33, B + 5.4, 57.6, LE, LECTURA, 5, 11); for (const zz of [31, 54]) for (const x of [21, 45]) foco(x, B + 5, zz, LE, LECTURA, 2.4, 9);
for (const zz of [33, 40.8, 46, 57]) { ap(14.02, B + 2.75, zz, E, LE); ap(51.98, B + 2.75, zz, O, LE); } for (const x of [18.6, 28, 38, 47.6]) ap(x, B + 2.75, 60.98, N, LE); for (const zz of [37, 42.6, 58]) { ap(14.02, G + 2.5, zz, E, GA, 1.8); ap(51.98, G + 2.5, zz === 42.6 ? 47.2 : zz, O, GA, 1.8); } for (const x of [22, 30, 36, 44]) ap(x, G + 2.6, 60.98, N, GA, 1.8);
for (const zz of [66, 72]) L({ tipo: "pendant", x: 33, y: B + 6.4, z: zz, cuelga: 1.7, zona: VE, color: LECTURA, k: 4.6, de: S, alcance: 12 }); for (const zz of [65, 71]) ap(24.02, B + 2.6, zz, E, VE, 1.4); ap(41.98, B + 2.6, 69, O, VE, 1.4); foco(33, B + 3.2, 62.8, VE, LECTURA, 1.6, 6);
const cuarto = (zona: string, y: number, color: number, k: number, ...p: [number, number][]) => { for (const [x, zz] of p) L({ tipo: "slab", x, y, z: zz, zona, color, k, de: S }); };
cuarto(GU, B + 3.4, LECTURA, 2.8, [12, 66], [19, 66], [14.6, 72]); cuarto(MA, B + 3.6, LECTURA, 2.8, [8, 36], [8, 42.6]); cuarto(FI, B + 3.6, LECTURA, 2.8, [57.8, 35.4], [57.8, 43.6], [61.8, 39.4]); cuarto(DE, G + 3.6, LECTURA, 2.8, [57, 37], [60, 43.4]); cuarto(DP, G + 3.4, FRIA, 2.2, [8, 39.6], [8, 45.6]);
// El pozo: luz fría que baja y oro abajo, en la bóveda
for (const x of [27, 39]) foco(x, TECHO - 2, 6.4, PO, FRIA, 13, 15); for (const x of [26, 40]) foco(x, B - 2, 7, PO, FRIA, 5, 11); foco(33, 5.6, 7.4, PO, ORO, 17, 13); foco(33, 2.4, 6, PO, ORO, 8, 8); for (let k = 0; k < 6; k++) for (const x of [32.2, 33.8]) L({ tipo: "sconce", x, y: 9 + k * 3.4, z: 2.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });
for (const x of [27, 39]) L({ tipo: "slab", x, y: TECHO - 2, z: 18, zona: ES, color: FRIA, k: 8, de: S, alcance: 17 }); for (const x of [26, 33, 40]) L({ tipo: "bulkhead", x, y: F + 3, z: 24.95, giro: N, zona: ES, color: AMBAR, k: 1.5, de: S }); L({ tipo: "bulkhead", x: 45.95, y: F + 6.6, z: 16, giro: O, zona: ES, color: AMBAR, k: 1.5, de: S }); L({ tipo: "bulkhead", x: 20.05, y: F + 7, z: 16.4, giro: E, zona: ES, color: AMBAR, k: 1.5, de: S });
cuarto(SA, F + 3.8, LECTURA, 3, [33, 29], [33, 34]);

// ---------- Lo que se hace ----------
n.aparatos = [
  { id: "pase", x: 58, y: G + 1.1, z: 37, mira: "s", zona: DE, usar: T("Coger el pase de salida", "Take the exit pass"), al: [{ hacer: "marca", id: "pase" }, { hacer: "sonido", id: "chapa" }, { hacer: "paso", id: "sella" }], forma: "nada", radio: 2.4 },
  { id: "sello", x: 33, y: B + 1.2, z: 43.8, mira: "s", zona: LE, usar: T("Sellar el pase", "Stamp the pass"), falta: T("Hace falta un pase: los guarda conservación, en la galería este", "You need a pass: the curator keeps them, east gallery"), necesita: ["pase"], al: [{ hacer: "marca", id: "sellado" }, { hacer: "sonido", id: "golpe" }, { hacer: "paso", id: "hora" }], forma: "nada", radio: 2 },
  { id: "cabina", x: 3.6, y: B + 1.35, z: 34.2, mira: "e", zona: MA, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 22.98, y: B + 1.5, z: 71.4, mira: "o", zona: GU, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 63.98, y: B + 1.5, z: 40, mira: "o", zona: FI, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  { id: "botiquin3", x: 4.02, y: G + 1.5, z: 41.4, mira: "e", zona: DP, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "guardarropa", x: 9.2, z: 70.6, y: B, giro: E, zona: GU }, { id: "mapas", x: 11.8, z: 42.6, y: B, giro: O, zona: MA }, { id: "deposito", x: 5, z: 46, y: G, giro: E, zona: DP }];
n.pasos = [
  { id: "pase", texto: T("Consigue un pase en conservación, en la galería este", "Get a pass from the curator, in the east gallery"), en: [58, G + 1.4, 38.2] },
  { id: "sella", texto: T("Sella el pase en el mostrador del centro", "Stamp the pass at the central counter"), en: [33, B + 1.4, 44.8] },
  { id: "hora", texto: T("Aguanta hasta que vuelva el silencio", "Hold out until silence returns"), en: [33, B + 1.4, 44.8] },
  { id: "bajar", texto: T("Baja por la escalera del pozo", "Go down the well stairs"), en: [33, F + 1.4, 33], salida: true },
];
// Uno por encuentro: a quien se tumba de un golpe no lo echan en falta los demás
const solo = (id: string, zona: string, tipo: string, x: number, zz: number, y: number, mira: "n" | "s" | "e" | "o", ronda?: [number, number]) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y, mira, ronda }] });
solo("portero", VE, "cyberpistol", 33, 67.4, B, "n"); solo("mesas", LE, "cyberrifle", 21, 47.6, B, "n", [21, 31.4]); solo("pasillo", LE, "cyberpistol", 45, 41.8, B, "e", [45, 52]); solo("mostrador", LE, "cybershotgun", 33, 38.4, B, "n"); solo("galeria1", GA, "cyberrifle", 50, 52, G, "o", [50, 43]); solo("galeria2", GA, "cyberlight", 16, 36, G, "e", [16, 52]);
solo("mapas", MA, "cyberblade", 10.8, 40.6, B, "o"); solo("ficheros", FI, "cyberpistol", 57.8, 45.8, B, "n", [57.8, 41.6]); solo("despacho", DE, "cybershock", 56, 41.6, G, "e"); solo("deposito", DP, "cyberaxe", 9, 40, G, "o"); solo("escalera", ES, "cyberpistol", 33, 23, B, "n");
type Q = [string, number, number, number, number]; const viene = (id: string, zona: string, al: Nivel["encuentros"][number]["al"], ...q: Q[]) => n.encuentros.push({ id, zona, al, tropa: q.map(([tipo, x, zz, y, tras]) => ({ tipo, x, z: zz, y, tras })) });
viene("guardia1", GA, undefined, ["cyberpistol", 11, 40, G, 2], ["cyberpistol", 55, 40, G, 2.4], ["hound", 16, 30, B, 4]);
viene("guardia2", GA, undefined, ["cyberrifle", 11, 40, G, 2], ["cyberblade", 50, 30, B, 3], ["drone", 33, 59, G, 4], ["cyberpistol", 55, 40, G, 5]);
viene("guardia3", GA, undefined, ["cyberbreacher", 16, 58, B, 2], ["cyberrifle", 55, 40, G, 3], ["cybershotgun", 50, 58, B, 4], ["cyberpistol", 11, 40, G, 6]);
viene("hora", LE, [{ hacer: "marca", id: "callado" }, { hacer: "abrir", puerta: "bajada" }, { hacer: "paso", id: "bajar" }, { hacer: "cumple", tipo: "survive" }],
  ["cyberpistol", 16, 58, B, 0.6], ["cyberrifle", 11, 40, G, 1], ["cyberpistol", 50, 58, B, 1.4], ["cyberrifle", 55, 40, G, 5], ["cyberblade", 16, 30, B, 8], ["drone", 33, 59, G, 10], ["hound", 50, 30, B, 14], ["hound", 16, 30, B, 14.6], ["cybershotgun", 50, 56, B, 19], ["cybercaptain", 33, 59, B, 24], ["cyberpistol", 11, 40, G, 26]);
n.disparadores = [
  { id: "inicio", x0: 24, z0: 62, x1: 42, z1: 76, y0: B - 1, al: [{ hacer: "paso", id: "pase" }] },
  { id: "entra", x0: 14, z0: 26, x1: 52, z1: 61, y0: B - 1, al: [{ hacer: "marca", id: "dentro" }] },
  { id: "sale", x0: 28, z0: 28, x1: 38, z1: 37, y0: F - 1, y1: F + 3, necesita: ["callado"], al: [{ hacer: "ganar" }] },
];
export const E3N1: Nivel = z.acaba();
