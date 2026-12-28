// Etapa 2 · Nivel 7. Planta de humos y chimeneas. Se sube cuarenta metros por dentro, llevado por el tiro: las compuertas mandan la
// corriente a un ramal o a otro, así que en cada planta hay que decidir para qué se usa el aire (llevarse el humo que tapa la vista o
// subir). Nave de filtros, galería con rachas de cara, sala de ventiladores, chimenea y, arriba, la azotea con viento y tiradores.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, LUNA = 0xb8cdea;
/** Galería, sala de ventiladores y azotea. */
const P1 = 13, P2 = 26, P3 = 40, CIELO = 52;

const z = new Lienzo(56, 60, 4, "e2-l7", {
  inicio: { x: 25, z: 54.5, mira: "n" }, niebla: { color: 0x1a1e24, cerca: 36, lejos: 150 }, foco: [28, 32], alturas: [0, P1, P2, P3], cielo: "noche", horizonte: "fundicion", contrarreloj: 480, sol: { hacia: [-0.55, 0.62, 0.5], color: 0xa9c4ea, k: 1.0 }, nombre: T("Planta de humos", "Fume plant"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number, borde?: boolean) => ({ zona, suelo, techo, ...(borde ? { borde } : {}) });
const conducto = (es: string, en: string) => ({ nombre: T(es, en), muro: "chapa" as const, piso: "chapa" as const, cielo: "losa" as const, tintes: { muro: [0x4e443a, 0x6b6154] as const, piso: 0x47443f }, ambiente: [[0.1, 0.085, 0.07], [0.2, 0.18, 0.155]] as const });
n.zonas = {
  filtros: { nombre: T("Nave de filtros", "Filter hall"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4a4f50, 0x7c7a70], piso: 0x605d58, cielo: 0x3a3a38 }, ambiente: [[0.11, 0.105, 0.1], [0.21, 0.205, 0.2]] },
  acceso: { nombre: T("Paso desde el taller", "Way from the machine shop"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.18, 0.16, 0.14]] },
  tiro1: conducto("Tiro 1", "Draught 1"), tiro2: conducto("Tiro 2", "Draught 2"), chimenea: conducto("Chimenea", "Chimney"),
  galeria: { nombre: T("Galería de conductos", "Duct gallery"), muro: "chapa", piso: "chapa", cielo: "vigas", tintes: { muro: [0x6f8880, 0xa3a69a], piso: 0x6a6862 }, ambiente: [[0.12, 0.12, 0.12], [0.23, 0.235, 0.235]] },
  ventiladores: { nombre: T("Sala de ventiladores", "Fan room"), muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x6d5a3c, 0x8f877a], piso: 0x625c55 }, ambiente: [[0.105, 0.095, 0.085], [0.21, 0.2, 0.185]] },
  azotea: { nombre: T("Azotea de chimeneas", "Chimney roof"), muro: "hormigon", piso: "epoxi", cielo: "abierto", tintes: { muro: [0x55524d, 0x77736a], piso: 0x68655f }, ambiente: [[0.09, 0.105, 0.135], [0.29, 0.31, 0.355]] },
  salida: { nombre: T("Montacargas de la escombrera", "Slag yard lift"), muro: "panel", piso: "chapa", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x55524d }, ambiente: [[0.12, 0.11, 0.095], [0.23, 0.22, 0.2]] },
};

// ---------- La planta ----------
z.pinta(0, r(6, 20, 48, 46), s("filtros", 0, 10)); z.pinta(0, r(20, 47, 30, 57), s("acceso", 0, 4)); z.pinta(0, r(23, 46, 27, 47), s("acceso", 0, 3.2)); z.pinta(0, r(8, 15, 13, 20), s("tiro1", 0, P1 + 4.5));
z.pinta(1, r(6, 4, 48, 15), s("galeria", P1, P1 + 4.5)); z.pinta(1, r(40, 15, 45, 20), s("tiro2", P1, P2 + 4.6));
z.pinta(2, r(6, 20, 48, 46), s("ventiladores", P2, P2 + 5.4)); z.pinta(2, r(8, 15, 13, 20), s("chimenea", P2, P3 + 5));
z.pinta(3, r(1, 0, 55, 47), s("azotea", P3 + 1.1, CIELO, true)); z.pinta(3, r(2, 1, 54, 46), s("azotea", P3, CIELO)); z.borra(3, r(7, 14, 14, 21)); z.pinta(3, r(9, 14, 12, 15), s("chimenea", P3, P3 + 3));
z.borra(3, r(44, 36, 55, 47)); z.pinta(3, r(45, 37, 53, 45), s("salida", P3, P3 + 3.4)); z.pinta(3, r(44, 40, 45, 43), s("salida", P3, P3 + 2.8));

const FI = "filtros", GA = "galeria", VE = "ventiladores", AZ = "azotea";
n.puertas = [{ id: "acceso", x: 25, z: 46.5, y: 0, ancho: 4, alto: 3.2, eje: "x", zona: "acceso", tipo: "carga" }, { id: "salida", x: 44.5, z: 41.5, y: P3, ancho: 3, alto: 2.8, eje: "z", zona: "salida", tipo: "carga", cierre: "guion", rotulo: T("ESCOMBRERA", "SLAG YARD") }];

// ---------- Aire ----------
const RACHA = { calma: 3.6, aviso: 1, dura: 2.5 };
n.corrientes = [
  { id: "tiro1", zona: "tiro1", x0: 8, z0: 15, x1: 13, z1: 20, y0: 0, y1: P1 + 1.2, hacia: "arriba", v: 5.4, con: "sube1", sale: [[10.5, 0, 18], [10.5, P1, 14.2]] },
  { id: "galeria", zona: GA, x0: 6, z0: 4, x1: 48, z1: 15, y0: P1, y1: P1 + 4.5, hacia: "o", v: 5.6, sin: "sube2", rachas: RACHA },
  { id: "tiro2", zona: "tiro2", x0: 40, z0: 15, x1: 45, z1: 20, y0: P1, y1: P2 + 1.2, hacia: "arriba", v: 5.4, con: "sube2", sale: [[42.5, P1, 16.8], [42.5, P2, 20.8]] },
  { id: "chimenea", zona: "chimenea", x0: 8, z0: 15, x1: 13, z1: 20, y0: P2, y1: P3 + 1.2, hacia: "arriba", v: 6, con: "sube3", sale: [[10.5, P2, 18], [10.5, P3, 14.2]] },
  { id: "azotea", zona: AZ, x0: 2, z0: 1, x1: 54, z1: 46, y0: P3, y1: P3 + 10, hacia: "o", v: 6.2, rachas: { calma: 5, aviso: 1.3, dura: 3 }, boca: 0, manga: [[26, P3, 9.4], [40.6, P3, 33]] },
];
n.humos = [{ zona: FI, x0: 6, z0: 20, x1: 48, z1: 46, y0: 0, y1: 5.5, sin: "limpia1" }, { zona: VE, x0: 6, z0: 20, x1: 48, z1: 46, y0: P2, y1: P2 + 4.6, sin: "sube3" }];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, zona = FI, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
// Nave de filtros: seis casas de mangas con calles entre ellas
for (const [x, zz, v] of [[20.6, 25.4, 0], [30.6, 25.4, 1], [40.6, 25.4, 0], [14, 37, 1], [25, 37, 0], [36, 37, 1]] as const) m("filtroMangas", x, zz, 0, 0, FI, { variante: v });
m("barrel", 17.2, 27, 0, 0); m("barrel", 17.4, 23.4, 0, 1); m("barricade", 25.6, 30.6, 0, 0.1); m("barricade", 35.8, 31, 0, -0.1); m("barricade", 14.6, 30.4, 0, 0.2); m("pallet", 45, 32, 0, 0.3); m("pale", 45.6, 41, 0, 0); m("pale", 45.4, 43, 0, 0.1, FI, { variante: 1 }); m("compresor", 9, 43.6, 0, 0); m("tanque", 7.4, 33, 0, 0); m("tanque", 7.4, 30.6, 0, 0, FI, { variante: 1 }); m("cuadro", 47.4, 36.6, 0, O); m("mesaEmpalme", 31, 45.3, 0, N); m("estanteria", 40, 45.4, 0, N); m("cabina", 47.98, 28.8, 0, O);
m("barricade", 20, 42.6, 0, 0.1); m("barricade", 31, 42, 0, 0.05); m("cajas", 16.6, 45.3, 0, N); m("locker", 18.4, 45.5, 0, N); m("extinguisher", 21.4, 45.7, 0, N, FI, { blando: true });
m("barrel", 21, 55.6, 0, 0, "acceso"); m("pallet", 28.6, 55, 0, 0.2, "acceso"); m("bancos", 29.5, 51, 0, O, "acceso");
// Galería: conductos y bultos al tresbolillo, a menos de una carrera uno de otro, que paran el viento
m("armario", 15.4, 7, P1, O, GA); m("armario", 15.4, 5, P1, O, GA); m("baterias", 20.4, 11.6, P1, E, GA); m("compresor", 25.8, 6.4, P1, 0, GA); m("pale", 30.6, 11.4, P1, 0, GA); m("pale", 30.6, 13, P1, 0.1, GA, { variante: 1 }); m("bomba", 35, 6.4, P1, 0, GA); m("armario", 38.6, 10.4, P1, O, GA, { variante: 1 }); m("armario", 38.6, 12.5, P1, O, GA); m("barrel", 22, 5, P1, 0, GA); m("barrel", 26, 13.6, P1, 0.5, GA); m("baterias", 10, 4.8, P1, 0, GA, { variante: 1 }); m("rack", 47, 13.4, P1, O, GA); m("bin", 41, 4.8, P1, 0, GA);
// Sala de ventiladores
m("compresor", 15, 32, P2, 0, VE); m("compresor", 24, 25.6, P2, 0, VE, { variante: 1 }); m("compresor", 24, 38.6, P2, 0, VE); m("bomba", 33, 32, P2, 0, VE); m("bomba", 33, 27, P2, 0, VE); m("compresor", 40, 38, P2, 0, VE); m("transformador", 15, 41.4, P2, 0, VE); m("tanque", 46.8, 31, P2, 0, VE); m("tanque", 46.8, 33.4, P2, 0, VE); m("baterias", 28.4, 32, P2, E, VE); m("barricade", 19.4, 27.2, P2, 0.2, VE); m("barricade", 36.4, 34.8, P2, 1.4, VE); m("barricade", 19.6, 35.8, P2, 1.5, VE); m("barricade", 30, 42, P2, 0.1, VE); m("pale", 36, 44, P2, 0, VE); m("locker", 28, 45.5, P2, N, VE); m("mesaEmpalme", 23.6, 45.3, P2, N, VE); m("cuadro", 6.6, 28, P2, E, VE); m("estanteria", 38, 20.6, P2, 0, VE); m("barrel", 44.6, 44.6, P2, 0, VE); m("barrel", 45.4, 44, P2, 1, VE);
// Azotea: chimeneas de chapa, climatizadoras y claraboyas; todo lo que pasa de la cintura para el viento
for (const [x, zz] of [[20, 5], [30.4, 12.6], [39, 6.4], [23, 21.4], [35, 24.6], [47.6, 20], [14.6, 32], [27.6, 34], [38.4, 41.4]] as const) m("chimeneaMetal", x, zz, P3, 0.3 * x, AZ);
m("compresor", 24.4, 13.4, P3, E, AZ); m("compresor", 43.6, 13.2, P3, E, AZ, { variante: 1 }); m("compresor", 29.6, 27, P3, E, AZ); m("compresor", 20.6, 37, P3, E, AZ); m("compresor", 41.4, 28.6, P3, E, AZ, { variante: 1 }); m("pacas", 35, 17, P3, E, AZ); m("tanque", 6, 27, P3, 0, AZ); m("tanque", 6, 30, P3, 0, AZ, { variante: 1 }); m("barricade", 33, 33.4, P3, 1.5, AZ); m("barricade", 17, 14.4, P3, 1.6, AZ); m("barricade", 26, 41, P3, 1.55, AZ); m("barricade", 47, 32, P3, 1.6, AZ); m("floodlight", 50, 34.6, P3, -2.4, AZ); m("floodlight", 4, 4, P3, 0.8, AZ); m("floodlight", 32, 44, P3, 2.6, AZ); m("pallet", 10, 38, P3, 0.2, AZ); m("bobina", 8, 41, P3, 0.6, AZ); m("bancos", 52.4, 41, P3, O, "salida"); m("barrel", 46, 38, P3, 0, "salida");

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = FI, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa") => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo });
l("TIRO 1", "DRAUGHT 1", 16, 5.2, 20.04, "s", 4.4, 1.1, FI, "letras"); l("SI GIRA, SUBE", "IF IT SPINS, IT LIFTS", 15.4, 2.6, 20.04, "s", 2.6, 0.55, FI, "aviso"); l("REPARTO DE TIRO", "DRAUGHT CONTROL", 47.96, 3, 25, "o", 3, 0.5); l("NAVE", "HALL", 47.96, 2.2, 23.4, "o", 1.1, 0.34); l("TIRO 1", "DRAUGHT 1", 47.96, 2.2, 26.6, "o", 1.3, 0.34);
l("RACHAS: CÚBRETE CON EL ÁMBAR", "GUSTS: TAKE COVER ON AMBER", 14, P1 + 2.9, 14.96, "n", 3.6, 0.6, GA, "aviso"); l("TIRO 2", "DRAUGHT 2", 37, P1 + 3, 14.96, "n", 2.6, 0.8, GA, "letras"); l("CHIMENEA", "CHIMNEY", 16.6, P2 + 3.6, 20.04, "s", 4.6, 1, VE, "letras"); l("COMPUERTA A", "DAMPER A", 6.04, P2 + 2.6, 38, "e", 2, 0.45, VE); l("COMPUERTA B", "DAMPER B", 47.96, P2 + 2.6, 41, "o", 2, 0.45, VE); l("ESCOMBRERA", "SLAG YARD", 43.96, P3 + 3.25, 41.5, "o", 3.4, 0.6, AZ, "letras"); l("RACHAS EN CUBIERTA", "GUSTS ON THE ROOF", 10.5, P3 + 3.6, 13.96, "n", 3.4, 0.55, AZ, "aviso");
n.rayas = [{ puntos: [[25, 45.6], [25, 41], [44, 41], [44, 26.4], [47, 26.4]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: FI }, { puntos: [[44, 29.6], [10.5, 29.6], [10.5, 20.4]], y: 0, color: 0x3f8f6a, ancho: 0.13, zona: FI }, { puntos: [[13.4, 13], [43, 13], [43, 9]], y: P1, color: 0x3f8f6a, ancho: 0.13, zona: GA }, { puntos: [[10.5, 13.4], [10.5, 9.4], [32, 9.4], [32, 20.6], [38.2, 20.6], [38.2, 35], [42.6, 35], [42.6, 41.5]], y: P3, color: 0xc9a23a, ancho: 0.14, zona: AZ }];
n.manchas = [[12, 23, 4, 3, 0, FI], [30, 31, 5, 3, 0, FI], [20, 40, 4, 3, 0, FI], [42, 34, 4, 3, 0, FI], [18, 9, 3, 2, P1, GA], [34, 10, 4, 2, P1, GA], [24, 32, 5, 4, P2, VE], [36, 38, 4, 3, P2, VE], [12, 26, 4, 3, P2, VE], [14, 7, 4, 3, P3, AZ], [28, 20, 6, 4, P3, AZ], [40, 22, 5, 3, P3, AZ], [18, 28, 5, 4, P3, AZ], [34, 38, 5, 3, P3, AZ]].map(([x, zz, w, d, y, zona], i) => ({ tipo: (["stain", "scorch", "crack", "puddle"] as const)[i % 4], x: x as number, z: zz as number, w: w as number, d: d as number, y: y as number, giro: i * 0.8, zona: zona as string }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = FI) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S });
for (const x of [11, 25.6, 41]) for (const zz of [31, 42.6]) L({ tipo: "bell", x, y: 10, z: zz, cuelga: 1.6, zona: FI, color: x > 20 && x < 30 ? SODIO : FOCO, k: 22, de: S, alcance: 22 }); L({ tipo: "bell", x: 44.6, y: 10, z: 23, cuelga: 1.6, zona: FI, color: FOCO, k: 16, de: S, alcance: 18 }); L({ tipo: "flood", x: 10.5, y: 5.5, z: 22, zona: FI, color: SODIO, k: 6, de: S, oculta: true, alcance: 14 });
farol(6.05, 3, 24, E, SODIO, 1.4); farol(6.05, 3, 38, E, SODIO, 1.4); farol(47.95, 3.4, 22, O, VERDE, 1.4); farol(47.95, 3, 33, O, SODIO, 1.4); farol(34, 3, 45.95, N, SODIO, 1.4); farol(25.6, 3.4, 20.05, 0, SODIO, 1.4); farol(36, 3.4, 20.05, 0, SODIO, 1.4);
for (const [zona, x, y0, y1] of [["tiro1", 10.5, 0, P1 + 4], ["tiro2", 42.5, P1, P2 + 4], ["chimenea", 10.5, P2, P3 + 4]] as const) for (let y = y0 + 2.2; y < y1; y += 4.4) { farol(x, y, 15.05 + (y > y1 - 5 && zona !== "tiro2" ? 4.9 : 0), y > y1 - 5 && zona !== "tiro2" ? N : 0, SODIO, 1.7, zona); farol(x - 2.45, y + 2.2 < y1 ? y + 2.2 : y, 17.5, E, ROJA, 0.7, zona); }
for (const x of [11, 19, 27, 35, 43]) L({ tipo: "tubes", x, y: P1 + 4.5, z: 9.5, zona: GA, color: PAPEL, k: 5, de: S, alcance: 16, estado: x === 27 ? "flick" : undefined }); farol(40.4, P1 + 2.8, 4.05, 0, VERDE, 1.4, GA); farol(24, P1 + 2.6, 14.95, N, SODIO, 1.2, GA);
for (const x of [13, 27, 41]) for (const zz of [27, 39]) L({ tipo: "bell", x, y: P2 + 5.4, z: zz, cuelga: 0.7, zona: VE, color: zz === 27 ? FOCO : SODIO, k: 7, de: S, alcance: 16 }); farol(6.05, P2 + 2.8, 35.6, E, VERDE, 1.4, VE); farol(47.95, P2 + 2.8, 43.4, O, VERDE, 1.4, VE); farol(20, P2 + 3, 20.05, 0, SODIO, 1.4, VE);
for (const [x, zz] of [[8, 6], [27, 7], [46, 7], [18, 26], [32, 21], [48, 25], [10, 36], [32, 40]] as const) L({ tipo: "flood", x, y: P3 + 6, z: zz, zona: AZ, color: LUNA, k: 9, de: S, oculta: true, alcance: 17 }); farol(43.95, P3 + 2.6, 38.6, O, VERDE, 1.6, AZ); farol(13.4, P3 + 2.4, 13.95, N, SODIO, 1.6, AZ); farol(14.05, P3 + 2.4, 17.5, E, SODIO, 1.6, AZ); farol(43.95, P3 + 2.6, 44.6, O, ROJA, 1.5, AZ); for (const x of [18, 34, 50]) L({ tipo: "beacon", x, y: P3 + 1.45, z: 0.5, zona: AZ, color: ROJA, k: 0.8, de: S });
L({ tipo: "tubes", x: 25, y: 4, z: 52, zona: "acceso", color: PAPEL, k: 0.9, de: S }); L({ tipo: "louver", x: 49, y: P3 + 3.4, z: 41, zona: "salida", color: PAPEL, k: 1, de: S });

// ---------- Lo que se hace ----------
n.aparatos = [
  { id: "limpia1", x: 47.98, y: 0.52, z: 23.4, mira: "o", zona: FI, usar: T("Tiro a la nave: se lleva el humo", "Draught to the hall: clears the smoke"), al: [{ hacer: "elige", marca: "limpia1", quita: ["sube1"] }, { hacer: "sonido", id: "cerrojo" }], repite: "limpia1", forma: "palanca", radio: 1.6 },
  { id: "sube1", x: 47.98, y: 0.52, z: 26.6, mira: "o", zona: FI, usar: T("Tiro a la cámara 1: sube", "Draught to shaft 1: lifts"), al: [{ hacer: "elige", marca: "sube1", quita: ["limpia1"] }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "sube1" }, { hacer: "encuentro", id: "acuden1" }], repite: "sube1", forma: "palanca", radio: 1.6 },
  { id: "sube2", x: 43.4, y: P1 + 0.52, z: 4.02, mira: "s", zona: GA, usar: T("Mandar la corriente al tiro 2", "Send the airflow to draught 2"), al: [{ hacer: "marca", id: "sube2" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "sube2" }, { hacer: "encuentro", id: "acuden2" }], forma: "palanca", radio: 1.7 },
  { id: "compA", x: 6.02, y: P2 + 0.52, z: 38, mira: "e", zona: VE, usar: T("Abrir la compuerta A", "Open damper A"), al: [{ hacer: "marca", id: "compA" }, { hacer: "sonido", id: "golpe" }], forma: "palanca", radio: 1.7 }, { id: "compB", x: 47.98, y: P2 + 0.52, z: 41, mira: "o", zona: VE, usar: T("Abrir la compuerta B", "Open damper B"), al: [{ hacer: "marca", id: "compB" }, { hacer: "sonido", id: "golpe" }], forma: "palanca", radio: 1.7 },
  { id: "llama", x: 43.98, y: P3 + 1.3, z: 39, mira: "o", zona: AZ, usar: T("Llamar al montacargas", "Call the lift"), al: [{ hacer: "marca", id: "llamado" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "salir" }, { hacer: "encuentro", id: "asalto" }, { hacer: "tras", s: 24, al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "marca", id: "llega" }, { hacer: "sonido", id: "golpe" }, { hacer: "cumple", tipo: "survive" }] }], forma: "panel", radio: 1.7 },
  { id: "cabina", x: 47.4, y: 1.35, z: 28.8, mira: "o", zona: FI, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 20.4, y: P1 + 1.5, z: 14.98, mira: "n", zona: GA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 32, y: P2 + 1.5, z: 45.98, mira: "n", zona: VE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 14.02, y: P3 + 1.5, z: 19, mira: "e", zona: AZ, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.juntos = [{ necesita: ["compA", "compB"], al: [{ hacer: "marca", id: "sube3" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "sube3" }, { hacer: "encuentro", id: "acuden3" }] }];
n.cofres = [{ id: "filtros", x: 7, z: 45, giro: E, zona: FI }, { id: "galeria", x: 47.2, z: 5, y: P1, giro: O, zona: GA }, { id: "ventiladores", x: 47.2, z: 21.2, y: P2, giro: O, zona: VE }, { id: "azotea", x: 51, z: 4, y: P3, giro: O, zona: AZ }];
n.pasos = [
  { id: "reparto", texto: T("Ve al reparto de tiro y manda la corriente a la cámara 1", "Reach the draught control and send the air to shaft 1"), en: [46.6, 1.4, 26.6] }, { id: "sube1", texto: T("Métete en el tiro 1: la corriente te sube", "Step into draught 1: the air lifts you"), en: [10.5, P1 + 1.4, 12.4] },
  { id: "galeria", texto: T("Cruza la galería entre rachas hasta la palanca", "Cross the gallery between gusts to the lever"), en: [43.4, P1 + 1.4, 5.4] }, { id: "sube2", texto: T("Sube por el tiro 2", "Ride draught 2 up"), en: [42.5, P2 + 1.4, 22.4] },
  { id: "compuertas", texto: T("Abre las dos compuertas de la chimenea", "Open both chimney dampers"), en: [7.4, P2 + 1.4, 38], cuenta: ["compA", "compB"], metas: [["compB", [46.6, P2 + 1.4, 41]], ["compA", [7.4, P2 + 1.4, 38]]] }, { id: "sube3", texto: T("Sal por la chimenea", "Leave through the chimney"), en: [10.5, P3 + 1.4, 11.4] },
  { id: "llama", texto: T("Cruza la azotea y llama al montacargas", "Cross the roof and call the lift"), en: [42.6, P3 + 1.4, 39] }, { id: "salir", texto: T("Baja a la escombrera", "Go down to the slag yard"), espera: T("Aguanta hasta que llegue el montacargas", "Hold out until the lift arrives"), en: [42.4, P3 + 1.4, 41.5], metas: [["fuera", [49, P3 + 1.4, 41], "llega"]], salida: true },
];
n.encuentros = [
  { id: "filtros", zona: FI, puesto: true, tropa: [{ tipo: "cyberpistol", x: 25.6, z: 29, mira: "s" }, { tipo: "cyberrifle", x: 35.6, z: 29, mira: "o", ronda: [30, 29] }, { tipo: "cybershock", x: 44, z: 36, mira: "o" }] },
  { id: "acuden1", zona: FI, tropa: [{ tipo: "cyberblade", x: 10.5, z: 23.4, tras: 2 }, { tipo: "cybershotgun", x: 12, z: 28, tras: 4 }, { tipo: "drone", x: 20, z: 31, tras: 5 }] },
  { id: "galeria", zona: GA, puesto: true, tropa: [{ tipo: "cyberrifle", x: 27.6, z: 11, y: P1, mira: "o" }, { tipo: "cyberpistol", x: 36.4, z: 11, y: P1, mira: "o" }, { tipo: "cyberaxe", x: 41.6, z: 8, y: P1, mira: "o" }] }, { id: "acuden2", zona: GA, tropa: [{ tipo: "drone", x: 30, z: 9, y: P1, tras: 2 }, { tipo: "drone", x: 24, z: 9, y: P1, tras: 3 }] },
  { id: "ventiladores", zona: VE, puesto: true, tropa: [{ tipo: "cybershotgun", x: 38, z: 31, y: P2, mira: "e" }, { tipo: "cyberrifle", x: 42, z: 34.6, y: P2, mira: "n" }, { tipo: "cyberblade", x: 21, z: 32, y: P2, mira: "e" }, { tipo: "cyberpistol", x: 10, z: 35, y: P2, mira: "e" }] }, { id: "acuden3", zona: VE, tropa: [{ tipo: "cyberbreacher", x: 16, z: 26, y: P2, tras: 2 }, { tipo: "hound", x: 28, z: 22.6, y: P2, tras: 4 }, { tipo: "cyberrifle", x: 21.6, z: 22.8, y: P2, tras: 6 }] },
  { id: "azotea", zona: AZ, puesto: true, tropa: [{ tipo: "cyberpistol", x: 27.4, z: 16.6, y: P3, mira: "o" }, { tipo: "cyberrifle", x: 38, z: 20, y: P3, mira: "o", ronda: [38, 14] }] }, { id: "tirador1", zona: AZ, puesto: true, tropa: [{ tipo: "sniper", x: 51.6, z: 14, y: P3, mira: "o", fijo: 40 }] }, { id: "tirador2", zona: AZ, puesto: true, tropa: [{ tipo: "sniper", x: 4.6, z: 43.4, y: P3, mira: "e", fijo: 34 }] },
  { id: "asalto", zona: AZ, tropa: [{ tipo: "drone", x: 30, z: 30, y: P3, tras: 2 }, { tipo: "cyberrifle", x: 24, z: 24.6, y: P3, tras: 3 }, { tipo: "cybershotgun", x: 38.4, z: 11, y: P3, tras: 6 }, { tipo: "cyberblade", x: 32, z: 20, y: P3, tras: 9 }, { tipo: "drone", x: 20, z: 44, y: P3, tras: 12 }, { tipo: "cybercaptain", x: 17.4, z: 40, y: P3, tras: 15 }] },
];
n.disparadores = [{ id: "inicio", x0: 20, z0: 46, x1: 30, z1: 57, al: [{ hacer: "paso", id: "reparto" }] }, { id: "arriba1", x0: 6, z0: 4, x1: 48, z1: 15, y0: P1 - 0.5, y1: P1 + 4, al: [{ hacer: "paso", id: "galeria" }] }, { id: "arriba2", x0: 6, z0: 20, x1: 48, z1: 46, y0: P2 - 0.5, y1: P2 + 4, al: [{ hacer: "paso", id: "compuertas" }] }, { id: "arriba3", x0: 2, z0: 1, x1: 54, z1: 14, y0: P3 - 0.5, y1: P3 + 6, al: [{ hacer: "paso", id: "llama" }] }, { id: "salida", x0: 45, z0: 37, x1: 53, z1: 45, y0: P3 - 0.5, y1: P3 + 3, necesita: ["llega"], al: [{ hacer: "ganar" }] }];
export const E2N7: Nivel = z.acaba();
