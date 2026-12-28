// Etapa 2 · Nivel 8. Escombrera y túnel del tren de escoria. De noche, entre lomas negras: el tren pasa por un viaducto sobre dos fosos y
// sus calderos se vuelcan donde se les diga. Lo que cae es el suelo por el que se cruza, cuando deja de quemar. En el segundo foso hay que
// esperar en mitad del aire; en el túnel la misma escoria sirve para otra cosa: cerrar el paso a los que vienen.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Escoria, Lampara, Mueble, Nivel, Sector } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, LUNA = 0xb8cdea, HORNO = 0xff7a30;
/** Las lomas y los andenes; abajo, los fosos. */
const MU = 2.6, CIELO = 22, VIA = 7.4;

const z = new Lienzo(60, 86, 2, "e2-l8", {
  inicio: { x: 30, y: MU, z: 81.4, mira: "n" }, niebla: { color: 0x1c212a, cerca: 34, lejos: 135 }, foco: [30, 52], alturas: [0, MU], cielo: "noche", horizonte: "fundicion", contrarreloj: 440, sol: { hacia: [-0.55, 0.62, 0.5], color: 0xa9c4ea, k: 1.0 }, nombre: T("Escombrera", "Slag yard"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo }), patio = (suelo: number, q: Partial<Sector> = {}): Sector => ({ zona: "patio", suelo, techo: CIELO, ...q });
n.zonas = {
  patio: { nombre: T("Escombrera", "Slag yard"), muro: "hormigon", piso: "epoxi", cielo: "abierto", tintes: { muro: [0x4a4540, 0x68625a], piso: 0x5a5550 }, ambiente: [[0.09, 0.1, 0.125], [0.28, 0.3, 0.335]] },
  llegada: { nombre: T("Montacargas de la chimenea", "Chimney lift"), muro: "panel", piso: "chapa", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x55524d }, ambiente: [[0.12, 0.11, 0.095], [0.23, 0.22, 0.2]] },
  vuelco: { nombre: T("Caseta de vuelco", "Tipping hut"), muro: "chapa", piso: "chapa", cielo: "placas", tintes: { muro: [0x8a6a2c, 0x9c9484], piso: 0x5b5f61 }, ambiente: [[0.1, 0.095, 0.085], [0.21, 0.205, 0.19]] },
  guarda: { nombre: T("Casa del guardagujas", "Pointsman's house"), muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x6c5a48, 0xa79c86], piso: 0x7a6d5a }, ambiente: [[0.12, 0.1, 0.075], [0.25, 0.225, 0.185]] },
  tunel: { nombre: T("Túnel del tren de escoria", "Slag train tunnel"), muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x4a4038, 0x6f665a], piso: 0x4f4a45 }, ambiente: [[0.115, 0.092, 0.075], [0.21, 0.185, 0.165]] },
  salida: { nombre: T("Apeadero de bobinas", "Coil halt"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.06], [0.19, 0.17, 0.145]] },
};

// ---------- La planta ----------
z.pinta(0, r(0, 11, 60, 78), patio(MU + 3.4, { borde: true })); // (la tapia)
z.pinta(0, r(4, 11, 56, 77), patio(MU)); z.pinta(0, r(4, 48, 56, 58), patio(0)); z.pinta(0, r(4, 15, 56, 29), patio(0)); z.pinta(0, r(25, 19, 35, 25), patio(MU)); // andenes, los dos fosos y el machón del segundo
z.pinta(0, r(26, 78, 34, 84), s("llegada", MU, MU + 3.2)); z.pinta(0, r(28, 77, 32, 78), s("llegada", MU, MU + 2.8));
// Caseta de vuelco, con ventana al foso
z.borra(0, r(41, 64, 53, 73)); z.pinta(0, r(42, 65, 52, 72), s("vuelco", MU, MU + 3)); z.pinta(0, r(41, 68, 42, 70), s("vuelco", MU, MU + 2.3)); z.pinta(0, r(44, 64, 51, 65), s("vuelco", MU + 0.95, MU + 2.4)); z.pinta(1, r(41, 64, 53, 73), patio(MU + 3.8));
// Casa del guardagujas: la sala de calma, con puerta a los dos lados del patio
z.borra(0, r(23, 36, 37, 46)); z.pinta(0, r(24, 37, 36, 45), s("guarda", MU, MU + 3)); z.pinta(0, r(23, 40, 24, 42), s("guarda", MU, MU + 2.3)); z.pinta(0, r(36, 40, 37, 42), s("guarda", MU, MU + 2.3)); z.pinta(0, r(26, 36, 30, 37), s("guarda", MU + 0.95, MU + 2.2)); z.pinta(1, r(23, 36, 37, 46), patio(MU + 3.8));
// Túnel y apeadero
z.pinta(0, r(4, 2, 48, 10), s("tunel", MU, MU + 6)); z.pinta(0, r(26, 10, 34, 11), s("tunel", MU, MU + 4.4)); z.pinta(0, r(49, 2, 57, 10), s("salida", MU, MU + 4.6)); z.pinta(0, r(48, 3, 49, 9), s("salida", MU, MU + 4.2));
z.pinta(1, r(0, 0, 60, 11), patio(MU + 7.6, { borde: true }));

const PA = "patio", TU = "tunel";
n.escaleras = [{ x: 24.5, z: 54.1, y0: 0, y1: MU, ancho: 3, sube: "s", zona: PA, maciza: true }, { x: 8, z: 25.1, y0: 0, y1: MU, ancho: 3, sube: "s", zona: PA, maciza: true }];
const b = (x0: number, zz: number, x1: number) => ({ x0, z0: zz, x1, z1: zz, y: MU, zona: PA });
/** Dónde cae cada caldero: oeste y este del primer foso, y las dos mitades del segundo. */
const OES = [11, 17] as const, EST = [43, 49] as const, MED = [27, 33] as const;
n.barandas = [b(4, 58, OES[0]), b(OES[1], 58, 22.9), b(26.1, 58, EST[0]), b(EST[1], 58, 56), b(4, 48, OES[0]), b(OES[1], 48, EST[0]), b(EST[1], 48, 56), b(4, 29, 6.4), b(9.6, 29, MED[0]), b(MED[1], 29, 56), b(4, 15, MED[0]), b(MED[1], 15, 56)];
// Tela metálica que parte el patio en dos: se ve y se dispara a través; se pasa por la casa o por el norte
n.ventanas = [{ eje: "x", en: 30, a: 46, b: 48, y0: MU, y1: MU + 3, zona: PA, malla: true }, { eje: "z", en: 64.5, a: 44, b: 51, y0: MU + 0.95, y1: MU + 2.4, zona: "vuelco", rompe: true }, { eje: "z", en: 36.5, a: 26, b: 30, y0: MU + 0.95, y1: MU + 2.2, zona: "guarda", rompe: true }];
n.puertas = [
  { id: "llegada", x: 30, z: 77.5, y: MU, ancho: 4, alto: 2.8, eje: "x", zona: "llegada", tipo: "carga" }, { id: "vuelco", x: 41.5, z: 69, y: MU, ancho: 2, alto: 2.3, eje: "z", zona: "vuelco", rotulo: T("CASETA DE VUELCO", "TIPPING HUT") },
  { id: "guardaO", x: 23.5, z: 41, y: MU, ancho: 2, alto: 2.3, eje: "z", zona: "guarda", rotulo: T("GUARDAGUJAS", "POINTSMAN") }, { id: "guardaE", x: 36.5, z: 41, y: MU, ancho: 2, alto: 2.3, eje: "z", zona: "guarda", rotulo: T("GUARDAGUJAS", "POINTSMAN") },
  { id: "salida", x: 48.5, z: 6, y: MU, ancho: 6, alto: 4.2, eje: "z", zona: "salida", tipo: "carga", cierre: "guion", rotulo: T("ALMACÉN DE BOBINAS", "COIL STORE") },
];

// ---------- Los calderos ----------
const cae = (id: string, x: readonly [number, number], z0: number, z1: number, via: number, caldero: "n" | "s", q: Partial<Escoria> = {}): Escoria => ({ id, zona: PA, x0: x[0], x1: x[1], z0, z1, fondo: 0, y: MU, con: `cae:${id}`, boca: [(x[0] + x[1]) / 2, VIA, via], caldero, ...q });
n.escorias = [
  cae("oeste", OES, 48, 58, 53, "n"), cae("este", EST, 48, 58, 53, "n"), cae("sur", MED, 25, 29, 24.6, "s", { llega: "tren2", boca: [30, VIA, 25.6] }), cae("norte", MED, 15, 19, 18.4, "n", { llega: "tren2", boca: [30, VIA, 18.4] }),
  { id: "tolvaO", zona: TU, x0: 13, x1: 15.4, z0: 2.6, z1: 7.6, fondo: MU, y: MU + 1.15, con: "cae:tolvaO", boca: [14.2, MU + 4.3, 5], parapeto: true }, { id: "tolvaE", zona: TU, x0: 39, x1: 41.4, z0: 4.4, z1: 9.4, fondo: MU, y: MU + 1.15, con: "cae:tolvaE", boca: [40.2, MU + 4.3, 7], parapeto: true },
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = MU, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: PA, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, q: Partial<Mueble> = {}) => m(id, x, zz, MU, giro, { zona, ...q });
// El viaducto sobre los fosos y el resto del tren, parado arriba
for (const x of [4.6, 14.5, 24.5, 34.5, 44.5, 54.5]) m("viaducto", x, 53, 0);
for (const x of [10, 20, 30, 40, 50]) for (const zz of [25.6, 18.4]) m("viaducto", x, zz, 0);
for (const x of [24, 34]) m("calderoVia", x, 53, VIA, 0, { blando: true });
// Escombrera del sur: lomas con calles entre ellas
m("escombro", 9, 72.4, MU, 0.2); m("escombro", 18.4, 74, MU, 1.6, { variante: 1 }); m("escombro", 8.2, 62.6, MU, 2.4, { variante: 1 }); m("escombro", 37.6, 74, MU, 0.5); m("escombro", 53.4, 75, MU, 2.2, { variante: 1 }); m("lobo", 18.6, 66.4, MU, 0.4); m("lobo", 21.4, 64.6, MU, 1.9, { variante: 1 }); m("lobo", 33.6, 66.8, MU, 2.6); m("lobo", 27, 61.6, MU, 0.9); m("lobo", 38, 62.2, MU, 4, { variante: 1 }); m("lobo", 13.6, 68.6, MU, 5.1); m("barricade", 24.6, 70.4, MU, 0.2); m("barricade", 33, 60.8, MU, 0.1); m("rubble", 28.6, 68, MU, 0.7, { blando: true }); m("rubble", 16, 61, MU, 1.9, { blando: true }); m("cart", 23.6, 75.4, MU, 0.8); m("barrel", 35.6, 70.6, MU, 0); m("barrel", 36.4, 70.2, MU, 1); m("pallet", 54.4, 62.4, MU, 0.2); m("generator", 54.4, 60, MU, O); m("floodlight", 6, 59.6, MU, 2.6); m("floodlight", 39.6, 59.4, MU, 3.4);
// Primer foso: agua sucia, escorias viejas y lo que se cayó
m("lobo", 21.6, 55.6, 0, 1.2); m("lobo", 38.4, 50.6, 0, 2.2, { variante: 1 }); m("rubble", 26, 50, 0, 0.4, { blando: true }); m("rubble", 34, 56, 0, 1.4, { blando: true }); m("lobo", 7, 50.4, 0, 0.3); m("chatarra", 53.2, 55.6, 0, E); m("barrel", 32.6, 56.8, 0, 0); m("barrel", 33.4, 57.2, 0, 1);
// Patio del medio. Al oeste, lomas y tapado; al este, llano y con un tirador en la loma
m("escombro", 8, 44.4, MU, 0.9); m("escombro", 18.6, 34.4, MU, 2.8, { variante: 1 }); m("lobo", 19.6, 44, MU, 1.4); m("lobo", 11.4, 37.6, MU, 0.2, { variante: 1 }); m("lobo", 15.4, 40, MU, 3.3); m("barricade", 9.4, 33, MU, 0.1); m("pacas", 20.8, 39, MU, E); m("rubble", 14, 45.4, MU, 0.5, { blando: true });
m("escombro", 52.6, 33.4, MU, 0.3); m("lobo", 42.4, 41.6, MU, 2); m("barricade", 46.8, 43.6, MU, 1.5); m("barricade", 41, 35.6, MU, 0.2); m("lobo", 52, 44, MU, 0.8, { variante: 1 }); m("cuba", 46.6, 37.4, MU, 0.1); m("barrel", 40.2, 45.8, MU, 0); m("pallet", 54.4, 39.4, MU, 0.1); m("floodlight", 38.6, 47, MU, 2.8); m("floodlight", 21.4, 31, MU, 0.6);
m("barricade", 25.4, 32.6, MU, 0.05); m("barricade", 35.2, 32.8, MU, -0.05); m("mesaMando", 36.4, 29.7, MU, 0); m("lobo", 30.2, 33.6, MU, 1.1);
// Segundo foso, su machón y el andén del túnel
m("lobo", 15, 21, 0, 0.6); m("lobo", 46, 22.4, 0, 2.2, { variante: 1 }); m("rubble", 38.6, 27, 0, 0.8, { blando: true }); m("rubble", 20.6, 16.8, 0, 2, { blando: true }); m("chatarra", 52.8, 26.4, 0, 0.2); m("barrel", 11.4, 27.8, 0, 0); m("mesaMando", 26, 22.8, MU, E); m("barricade", 28.4, 20.2, MU, 0.05); m("barricade", 32.6, 20.2, MU, -0.05); m("barrel", 34.4, 24.2, MU, 0.4);
m("barricade", 21, 12.6, MU, 1.5); m("barricade", 39, 12.6, MU, 1.6); m("lobo", 9, 13, MU, 0.7); m("pallet", 50, 12.4, MU, 0.2); m("barrel", 53.6, 12.4, MU, 0); m("pacas", 45, 12.6, MU, 0.04);
// Túnel: la vía, el accionamiento de agujas en el centro y las dos tolvas
n.tramos.push({ id: "via", x0: 4.4, z0: 5, x1: 47.6, z1: 5, y: MU, zona: TU }); e("agujas", 27, 6.9, 0, TU); for (const [x, zz] of [[14.2, 5], [40.2, 7]]) m("tolva", x, zz, MU + 4.3, 0, { zona: TU });
e("cuadro", 24.4, 9.6, N, TU); e("cuadro", 35.6, 9.6, N, TU); e("barricade", 21.6, 7.4, 1.5, TU); e("barricade", 33.4, 3.6, 1.6, TU); e("pallet", 20, 9, 0.1, TU); e("barrel", 37.4, 9.3, 0, TU); e("barrel", 18.4, 2.7, 0.6, TU); e("locker", 30.6, 2.36, 0, TU); e("mesaEmpalme", 24, 2.6, 0, TU); e("bobina", 9, 8.6, 0.1, TU); e("bobina", 45.4, 2.9, 0.1, TU);
e("bobina", 51, 3.2, 0.05, "salida"); e("bobina", 55.4, 8.8, 0, "salida"); e("bancos", 52.6, 9.55, N, "salida"); e("transpaleta", 55.6, 3.6, 2.4, "salida");
// Interiores
e("bancos", 26.6, 82, E, "llegada"); e("barrel", 33.3, 83.2, 0, "llegada"); e("extinguisher", 33.7, 79.4, O, "llegada", { blando: true });
e("mesaMando", 47.6, 65.56, 0, "vuelco"); e("silla", 47.4, 67.2, N + 0.3, "vuelco"); e("archivador", 51.6, 70.4, O, "vuelco"); e("archivador", 51.6, 71, O, "vuelco", { variante: 1 }); e("locker", 43, 71.6, N, "vuelco"); e("estufa", 49.4, 71.4, N, "vuelco"); e("mesaComer", 45.4, 69.4, 0.2, "vuelco");
e("cabina", 32.4, 37.02, 0, "guarda"); e("cama", 34.8, 38.6, 0, "guarda"); e("estufa", 25, 44.3, N, "guarda"); e("sofa", 28, 44.3, N, "guarda"); e("mesaJuntas", 29.4, 41, 0, "guarda", { variante: 1 }); e("libreria", 31.6, 44.7, N, "guarda"); e("fogones", 34.2, 44.4, N, "guarda"); e("plant", 24.7, 37.7, 0, "guarda"); e("mesaMando", 28, 37.56, 0, "guarda"); e("vending", 30.9, 37.5, 0, "guarda", { bateria: true });

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = PA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("CASETA DE VUELCO", "TIPPING HUT", 40.96, MU + 2.9, 69, "o", 2.8, 0.44); l("OESTE", "WEST", 46.2, MU + 2.62, 65.04, "s", 1.1, 0.3, "vuelco"); l("ESTE", "EAST", 49, MU + 2.62, 65.04, "s", 1.1, 0.3, "vuelco"); l("ROJO QUEMA · COSTRA: NO TE PARES · NEGRO, FIRME", "RED BURNS · CRUST: KEEP MOVING · BLACK, SOLID", 42.04, MU + 1.9, 66.6, "e", 2.4, 0.7, "vuelco", "aviso");
l("GUARDAGUJAS", "POINTSMAN", 22.96, MU + 2.75, 41, "o", 2.4, 0.4); l("GUARDAGUJAS", "POINTSMAN", 37.04, MU + 2.75, 41, "e", 2.4, 0.4); l("TÚNEL DE ESCORIA", "SLAG TUNNEL", 30, MU + 5.4, 11.04, "s", 9, 1.1, PA, "letras"); l("CALDEROS EN VUELCO", "TIPPING LADLES", 24.4, MU + 1.9, 77.04 - 0.08, "n", 3, 0.6, PA, "aviso");
l("AGUJAS 1", "POINTS 1", 27, MU + 3.2, 2.04, "s", 2.8, 0.7, TU, "letras"); l("TOLVA OESTE", "WEST CHUTE", 24.4, MU + 2.5, 9.96, "n", 1.8, 0.4, TU); l("TOLVA ESTE", "EAST CHUTE", 35.6, MU + 2.5, 9.96, "n", 1.8, 0.4, TU); l("BOBINAS", "COILS", 47.96, MU + 4.9, 6, "o", 3.6, 0.8, TU, "letras");
n.rayas = [{ puntos: [[30, 76.4], [30, 71.6], [39.6, 69], [40.8, 69]], y: MU, color: 0xc9a23a, ancho: 0.14, zona: PA }, { puntos: [[30, 71.6], [23.6, 60], [14, 60], [14, 58.4]], y: MU, color: 0xc8571e, ancho: 0.14, zona: PA }, { puntos: [[39.6, 69], [39.6, 60.4], [46, 60.4], [46, 58.4]], y: MU, color: 0xc8571e, ancho: 0.14, zona: PA }, { puntos: [[30, 31.6], [30, 29.4]], y: MU, color: 0xc8571e, ancho: 0.2, zona: PA }, { puntos: [[30, 14.6], [30, 11.4]], y: MU, color: 0xc9a23a, ancho: 0.14, zona: PA }, { puntos: [[30, 9.4], [30, 8.6], [27.4, 8.6]], y: MU, color: 0xc9a23a, ancho: 0.14, zona: TU }];
n.manchas = [[12, 65, 5, 4, MU], [25, 66, 5, 3, MU], [36, 65, 4, 3, MU], [48, 61, 5, 3, MU], [30, 73, 4, 3, MU], [18, 52, 6, 4, 0], [34, 52, 6, 4, 0], [44, 53, 5, 4, 0], [12, 42, 4, 3, MU], [26, 34, 4, 3, MU], [44, 33, 5, 4, MU], [50, 41, 4, 3, MU], [18, 22, 6, 4, 0], [42, 24, 6, 4, 0], [30, 13, 6, 3, MU], [14, 13, 4, 2, MU]].map(([x, zz, w, d, y], i) => ({ tipo: (["scorch", "stain", "scorch", "crack"] as const)[i % 4], x, z: zz, w, d, y, giro: i * 0.8, zona: PA }));
n.manchas.push(...[[14.2, 5, 4, 5], [40.2, 6.6, 4, 5], [28, 7, 3, 2], [20, 5, 4, 3]].map(([x, zz, w, d], i) => ({ tipo: (["scorch", "scorch", "stain", "crack"] as const)[i], x, z: zz, w, d, y: MU, giro: i, zona: TU })));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = PA) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S }), foco = (x: number, y: number, zz: number, color: number, k: number, alcance: number, zona = PA) => L({ tipo: "flood", x, y, z: zz, zona, color, k, de: S, oculta: true, alcance });
for (const [x, zz] of [[12, 66], [30, 67], [46, 61], [12, 40], [19, 37], [44, 39], [51, 38], [30, 31]] as const) foco(x, MU + 6.6, zz, FOCO, 15, 21); for (const [x, zz] of [[12, 13], [30, 13], [48, 13]] as const) foco(x, MU + 5, zz, SODIO, 7, 15);
for (const x of [10, 24, 36, 50]) { foco(x, 4.8, 53, LUNA, 5, 14); foco(x, 5, 22, LUNA, 5, 14); } foco(30, MU + 4, 22, SODIO, 9, 13); foco(30, 4, 13.6, SODIO, 3, 9); foco(30, 7, 76, HORNO, 2.4, 14);
for (const x of [10, 20, 41, 50]) { farol(x, 2, 15.05, 0, SODIO, 1.7); farol(x, 2, 28.95, N, SODIO, 1.7); foco(x, 3.4, 22, SODIO, 6, 11); } // (segundo foso: apliques bajos en sus dos muros, que si no se camina a oscuras)
for (const x of [20, 40]) farol(x, MU + 3, 11.05, 0, SODIO, 1.5); farol(25.4, MU + 3, 11.05, 0, ROJA, 1.6); farol(34.6, MU + 3, 11.05, 0, ROJA, 1.6); farol(40.95, MU + 2.6, 67.2, O, SODIO, 1.4); farol(22.95, MU + 2.6, 43.2, O, SODIO, 1.5); farol(37.05, MU + 2.6, 43.2, E, SODIO, 1.5); farol(26, MU + 2.9, 76.95, N, SODIO, 1.5); farol(34, MU + 2.9, 76.95, N, SODIO, 1.5); farol(26, MU + 2.7, 35.95, N, SODIO, 1.3); farol(34, MU + 2.7, 35.95, N, SODIO, 1.3); farol(46, MU + 2.8, 73.05, 0, SODIO, 1.2);
for (const x of [8, 18, 30, 43]) L({ tipo: "tubes", x, y: MU + 6, z: 6, cuelga: 1.2, zona: TU, color: x === 30 ? PAPEL : SODIO, k: 5, de: S, alcance: 16, estado: x === 8 ? "flick" : undefined }); farol(4.05, MU + 3.4, 5, E, ROJA, 1.6, TU); farol(47.95, MU + 3, 2.6, O, VERDE, 1.4, TU); foco(27, MU + 3, 6, SODIO, 2.4, 9, TU);
L({ tipo: "louver", x: 30, y: MU + 3.2, z: 81, zona: "llegada", color: PAPEL, k: 1, de: S }); L({ tipo: "louver", x: 47, y: MU + 3, z: 68.6, zona: "vuelco", color: PAPEL, k: 0.9, de: S }); for (const x of [27, 33]) L({ tipo: "pendant", x, y: MU + 3, z: 41, cuelga: 0.7, zona: "guarda", color: 0xffd9a0, k: 1.1, de: S }); for (const x of [51.4, 55]) L({ tipo: "bell", x, y: MU + 4.6, z: 6, cuelga: 0.5, zona: "salida", color: SODIO, k: 1.5, de: S });

// ---------- Lo que se hace ----------
const vuelca = (id: string, ...al: NonNullable<Nivel["aparatos"][number]["al"]>) => [{ hacer: "marca" as const, id: `cae:${id}` }, { hacer: "sonido" as const, id: "cerrojo" as const }, ...al];
n.aparatos = [
  { id: "oeste", x: 46.2, y: MU + 1.15, z: 65.86, mira: "s", zona: "vuelco", usar: T("Volcar el caldero oeste", "Tip the west ladle"), al: vuelca("oeste", { hacer: "paso", id: "cruza1" }, { hacer: "encuentro", id: "acuden1" }), forma: "palanca", radio: 1.7 }, { id: "este", x: 49, y: MU + 1.15, z: 65.86, mira: "s", zona: "vuelco", usar: T("Volcar el caldero este", "Tip the east ladle"), al: vuelca("este", { hacer: "paso", id: "cruza1" }, { hacer: "encuentro", id: "acuden1" }), forma: "palanca", radio: 1.7 },
  { id: "tren2", x: 28, y: MU + 1.15, z: 37.9, mira: "s", zona: "guarda", usar: T("Dar paso al segundo tren", "Clear the second train through"), al: [{ hacer: "marca", id: "tren2" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "sur" }, { hacer: "encuentro", id: "acuden2" }], forma: "terminal", radio: 1.7 },
  { id: "sur", x: 36.4, y: MU + 1.15, z: 30.06, mira: "s", zona: PA, usar: T("Volcar en la mitad sur", "Tip onto the south half"), falta: T("No hay calderos encima: falta dar paso al tren", "No ladles overhead: the train needs clearing through"), necesita: ["tren2"], al: vuelca("sur", { hacer: "paso", id: "norte" }), forma: "palanca", radio: 1.7 },
  { id: "norte", x: 26.34, y: MU + 1.15, z: 22.8, mira: "e", zona: PA, usar: T("Volcar en la mitad norte", "Tip onto the north half"), necesita: ["tren2"], al: vuelca("norte", { hacer: "paso", id: "tunel" }, { hacer: "encuentro", id: "machon" }), forma: "palanca", radio: 1.7 },
  { id: "tolvaO", x: 24.4, y: MU + 1.35, z: 9.44, mira: "n", zona: TU, usar: T("Abrir la tolva oeste", "Open the west chute"), al: vuelca("tolvaO"), forma: "palanca", radio: 1.7 }, { id: "tolvaE", x: 35.6, y: MU + 1.35, z: 9.44, mira: "n", zona: TU, usar: T("Abrir la tolva este", "Open the east chute"), al: vuelca("tolvaE"), forma: "palanca", radio: 1.7 },
  { id: "agujas", x: 27, y: MU + 0.8, z: 7.3, mira: "s", zona: TU, usar: T("Mover las agujas", "Throw the points"), al: [{ hacer: "marca", id: "copia" }, { hacer: "sonido", id: "golpe" }], forma: "nada", radio: 1.8 },
  { id: "cabina", x: 32.4, y: MU + 1.35, z: 37, mira: "s", zona: "guarda", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 42.02, y: MU + 1.5, z: 71, mira: "e", zona: "vuelco", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 22, y: MU + 1.5, z: 11.02, mira: "s", zona: PA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 32.6, y: MU + 1.5, z: 2.02, mira: "s", zona: TU, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.mantener = { x: 28, y: MU, z: 6.6, radio: 9.5, dura: 38, fuera: T("Vuelve a las agujas: si se alejan de ti, las devuelven", "Get back to the points: leave them and they will be thrown back"), olas: [[1, "ola1"], [13, "ola2"], [25, "ola3"]], al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "alarma" }, { hacer: "cumple", tipo: "defend" }, { hacer: "paso", id: "salir" }] };
n.cofres = [{ id: "foso", x: 52.6, z: 50.4, y: 0, giro: O, zona: PA }, { id: "loma", x: 54.6, z: 46.4, y: MU, giro: O, zona: PA }, { id: "guarda", x: 35.2, z: 42.9, y: MU, giro: O, zona: "guarda" }, { id: "foso2", x: 54.4, z: 17, y: 0, giro: O, zona: PA }];
n.pasos = [
  { id: "vuelco", texto: T("Entra en la caseta y vuelca un caldero sobre el foso", "Get into the hut and tip a ladle over the trench"), en: [47.6, MU + 1.4, 66.6] }, { id: "cruza1", texto: T("Cruza el foso cuando la escoria deje de quemar", "Cross the trench once the slag stops burning"), en: [30, MU + 1.4, 33] },
  { id: "tren2", texto: T("Da paso al segundo tren desde la casa del guardagujas", "Clear the second train from the pointsman's house"), en: [28, MU + 1.4, 38.7] }, { id: "sur", texto: T("Vuelca el caldero del segundo foso", "Tip the ladle at the second trench"), en: [36.4, MU + 1.4, 30.8] },
  { id: "norte", texto: T("Pasa al machón y vuelca el otro", "Reach the pier and tip the other one"), en: [27.2, MU + 1.4, 22.8] }, { id: "tunel", texto: T("Entra en el túnel del tren de escoria", "Enter the slag train tunnel"), en: [30, MU + 1.4, 9] },
  { id: "agujas", texto: T("Mueve las agujas hacia el almacén", "Throw the points towards the coil store"), en: [27, MU + 1.4, 8.1] }, { id: "salir", texto: T("Sal hacia el almacén de bobinas", "Leave for the coil store"), en: [53, MU + 1.4, 6], salida: true },
];
n.encuentros = [
  { id: "lomas", zona: PA, puesto: true, tropa: [{ tipo: "cyberpistol", x: 24.4, z: 67.4, y: MU, mira: "s" }, { tipo: "cyberrifle", x: 38.6, z: 65.4, y: MU, mira: "o", ronda: [38.6, 69] }, { tipo: "cyberblade", x: 14, z: 65, y: MU, mira: "e" }] }, { id: "caseta", zona: "vuelco", puesto: true, tropa: [{ tipo: "cybershock", x: 49.6, z: 68.6, y: MU, mira: "o" }] },
  { id: "foso1", zona: PA, puesto: true, tropa: [{ tipo: "spider", x: 20, z: 51, mira: "e" }, { tipo: "roller", x: 36, z: 54, mira: "o" }, { tipo: "spider", x: 50, z: 53, mira: "o" }] },
  { id: "acuden1", zona: PA, tropa: [{ tipo: "drone", x: 28, z: 47, y: MU, tras: 3 }, { tipo: "cyberrifle", x: 13, z: 46.8, y: MU, tras: 5 }, { tipo: "cyberrifle", x: 45.4, z: 46.8, y: MU, tras: 6 }] },
  { id: "medioO", zona: PA, puesto: true, tropa: [{ tipo: "cybershotgun", x: 13, z: 42.6, y: MU, mira: "s" }, { tipo: "cyberaxe", x: 18.6, z: 41.4, y: MU, mira: "s" }, { tipo: "cyberpistol", x: 12, z: 34.8, y: MU, mira: "e" }] }, { id: "medioE", zona: PA, puesto: true, tropa: [{ tipo: "cyberpistol", x: 49.4, z: 41, y: MU, mira: "s", ronda: [49.4, 46] }, { tipo: "sniper", x: 47.6, z: 31.4, y: MU, mira: "s", fijo: 34 }] },
  { id: "acuden2", zona: PA, tropa: [{ tipo: "hound", x: 22, z: 32.4, y: MU, tras: 4 }, { tipo: "cyberbreacher", x: 38.6, z: 38.6, y: MU, tras: 6 }] },
  { id: "norteS", zona: PA, puesto: true, tropa: [{ tipo: "cyberrifle", x: 24, z: 13.8, y: MU, mira: "s", ronda: [28.6, 13.8] }, { tipo: "cyberpistol", x: 36.4, z: 13, y: MU, mira: "s" }] }, { id: "foso2", zona: PA, puesto: true, tropa: [{ tipo: "roller", x: 20, z: 24, mira: "o" }, { tipo: "spider", x: 42, z: 20, mira: "o" }] },
  { id: "machon", zona: PA, tropa: [{ tipo: "drone", x: 20, z: 13, y: MU, tras: 1 }, { tipo: "drone", x: 41, z: 13.4, y: MU, tras: 2.5 }, { tipo: "cybershotgun", x: 29.4, z: 12.6, y: MU, tras: 9 }] },
  { id: "tunel", zona: TU, puesto: true, tropa: [{ tipo: "cyberpistol", x: 31.4, z: 5.4, y: MU, mira: "s" }, { tipo: "cyberblade", x: 22.6, z: 4.4, y: MU, mira: "e" }] },
  { id: "ola1", zona: TU, tropa: [{ tipo: "cyberrifle", x: 6, z: 5, y: MU }, { tipo: "cyberblade", x: 6.4, z: 3.4, y: MU, tras: 1 }, { tipo: "cyberpistol", x: 6.4, z: 7, y: MU, tras: 2.5 }] }, { id: "ola2", zona: TU, tropa: [{ tipo: "cybershotgun", x: 46.4, z: 5.4, y: MU }, { tipo: "cyberaxe", x: 46.4, z: 7.6, y: MU, tras: 1.2 }, { tipo: "hound", x: 44.6, z: 6.4, y: MU, tras: 3 }] }, { id: "ola3", zona: TU, tropa: [{ tipo: "cyberbreacher", x: 6, z: 5, y: MU }, { tipo: "cybercaptain", x: 46.4, z: 6, y: MU, tras: 2 }, { tipo: "drone", x: 7, z: 4, y: MU, tras: 4 }] },
];
n.disparadores = [{ id: "inicio", x0: 26, z0: 77, x1: 34, z1: 84, al: [{ hacer: "paso", id: "vuelco" }] }, { id: "medio", x0: 4, z0: 29, x1: 56, z1: 47.6, y0: 2, al: [{ hacer: "paso", id: "tren2" }] }, { id: "tunel", x0: 4, z0: 2, x1: 48, z1: 9.8, y0: 2, al: [{ hacer: "paso", id: "agujas" }] }, { id: "salida", x0: 49.6, z0: 2, x1: 57, z1: 10, y0: 2, necesita: ["copiado"], al: [{ hacer: "ganar" }] }];
export const E2N8: Nivel = z.acaba();
