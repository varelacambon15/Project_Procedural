// Etapa 2 · Nivel 2. La nave de los hornos eléctricos. Tres hornos funden por turnos: el que funde ciega a quien lo mira y tapa el
// ruido, y entre turno y turno se oye y se ve todo. Cada uno se para desde un sitio distinto (el cuarto de su transformador, la cabina
// de mando en alto y la subestación del foso), en el orden que se quiera. Con el tercero se va la luz de la nave y solo brilla el caldo.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const, CO = "corriente" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, HORNO = 0xff7a2c, ROJA = 0xff5238, PAPEL = 0xf4f3ee, TECHO = 21;
/** Altura de la plataforma de carga y de la cabina de mando. El foso de colada está a cero. */
const PL = 4, CA = 8.6;
/** Centro de cada horno. */
const HX = [13, 32, 51], HZ = 30;

const z = new Lienzo(64, 62, 2, "e2-l2", {
  inicio: { x: 33, y: PL, z: 57.6, mira: "n" }, niebla: { color: 0x241a14, cerca: 30, lejos: 110 }, foco: [32, 30], alturas: [0, PL, CA], contrarreloj: 480, seApaga: true, nombre: T("Nave de hornos", "Melt shop"),
  hornos: { lista: HX.map((x, i) => ({ id: `h${i + 1}`, zona: "nave", x, y: PL, z: HZ, para: `para${i + 1}` })), ritmo: [2.6, 11, 6], caja: { x0: 3.8, z0: 7.8, x1: 60.2, z1: 50.2 } },
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });
n.zonas = {
  nave: { nombre: T("Nave de hornos", "Melt shop"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4b443d, 0x6e655b], piso: 0x5f5852, cielo: 0x3a3733 }, ambiente: [[0.085, 0.054, 0.04], [0.2, 0.2, 0.2]] },
  acceso: { nombre: T("Entrada de cargas", "Charge entrance"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6a5a4a, 0x8a8074], piso: 0x6a645c }, ambiente: [[0.07, 0.055, 0.045], [0.2, 0.19, 0.17]] },
  trafo: { nombre: T("Transformador del horno 1", "Furnace 1 transformer"), muro: "hormigon", piso: "chapa", cielo: "vigas", tintes: { muro: [0x5c5a54, 0x827c70], piso: 0x55575a }, ambiente: [[0.05, 0.05, 0.055], [0.15, 0.15, 0.15]] },
  laboratorio: { nombre: T("Laboratorio de muestras", "Sample lab"), muro: "alicatado", piso: "vinilo", cielo: "placas", tintes: { muro: [0x6e8078, 0xb8bab0], piso: 0x8c8a80 }, ambiente: [[0.09, 0.085, 0.07], [0.26, 0.255, 0.235]] },
  cabina: { nombre: T("Cabina de fusión", "Melt control"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x676b6e }, ambiente: [[0.075, 0.07, 0.065], [0.2, 0.2, 0.2]] },
  subestacion: { nombre: T("Subestación del horno 3", "Furnace 3 substation"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x5e5a52, 0x80796c], piso: 0x605b53 }, ambiente: [[0.06, 0.05, 0.045], [0.16, 0.155, 0.14]] },
  almacen: { nombre: T("Almacén de refractario", "Refractory store"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x7a4e36, 0x8c8072], piso: 0x6a5c50 }, ambiente: [[0.07, 0.05, 0.04], [0.18, 0.165, 0.14]] },
  salida: { nombre: T("Paso a la colada", "Way to the caster"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.06, 0.04], [0.16, 0.14, 0.12]] },
};

// ---------- La planta ----------
const s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
z.pinta(0, r(4, 8, 60, 26), s("nave", 0, TECHO)); z.pinta(0, r(4, 26, 60, 50), s("nave", PL, TECHO)); // foso de colada y plataforma de carga
z.pinta(0, r(28, 51, 36, 60), s("acceso", PL, PL + 3.4)); z.pinta(0, r(32, 50, 34, 51), s("acceso", PL, PL + 2.4));
z.pinta(0, r(5, 51, 16, 60), s("trafo", PL, PL + 4.4)); z.pinta(0, r(9, 50, 11, 51), s("trafo", PL, PL + 2.4));
z.pinta(0, r(46, 51, 59, 60), s("laboratorio", PL, PL + 3)); z.pinta(0, r(50, 50, 52, 51), s("laboratorio", PL, PL + 2.4)); z.pinta(0, r(54, 50, 58, 51), s("laboratorio", PL + 0.95, PL + 2.4));
z.pinta(1, r(26, 51, 38, 57), s("cabina", CA, CA + 2.7)); z.pinta(1, r(27, 50, 29, 51), s("cabina", CA, CA + 2.3)); z.pinta(1, r(30, 50, 37, 51), s("cabina", CA + 0.95, CA + 2.4));
z.pinta(0, r(47, 1, 60, 7), s("subestacion", 0, 3.6)); z.pinta(0, r(53, 7, 55, 8), s("subestacion", 0, 2.4)); z.pinta(0, r(4, 1, 15, 7), s("almacen", 0, 3.4)); z.pinta(0, r(8, 7, 10, 8), s("almacen", 0, 2.4));
z.pinta(0, r(26, 1, 38, 7), s("salida", 0, 5.2)); z.pinta(0, r(29, 7, 35, 8), s("salida", 0, 4.6));

n.escaleras = [
  ...[22.5, 41.5].map((x) => ({ x, z: 20, y0: 0, y1: PL, ancho: 2.6, sube: "s" as const, zona: "nave", maciza: true })),
  { x: 13.1, z: 48.7, y0: PL, y1: CA, ancho: 1.8, sube: "e", zona: "nave" }, { x: 48.9, z: 48.7, y0: PL, y1: CA, ancho: 1.8, sube: "o", zona: "nave" },
];
n.pasarelas = [{ x0: 20, z0: 47.4, x1: 42, z1: 50, y: CA, zona: "nave", baranda: "n", patas: true }];
n.barandas = [[4, 21.2], [23.8, 40.2], [42.8, 60]].map(([x0, x1]) => ({ x0, z0: 26, x1, z1: 26, y: PL, zona: "nave" }));
n.ventanas.push({ eje: "z", en: 50.5, a: 54, b: 58, y0: PL + 0.95, y1: PL + 2.4, zona: "laboratorio", rompe: true }, { eje: "z", en: 50.5, a: 30, b: 37, y0: CA + 0.95, y1: CA + 2.4, zona: "cabina", rompe: true });
n.puertas = [
  { id: "acceso", x: 33, z: 50.5, y: PL, ancho: 2, alto: 2.4, eje: "x", zona: "acceso" }, { id: "trafo", x: 10, z: 50.5, y: PL, ancho: 2, alto: 2.4, eje: "x", zona: "trafo", rotulo: T("TRANSFORMADOR 1", "TRANSFORMER 1") },
  { id: "laboratorio", x: 51, z: 50.5, y: PL, ancho: 2, alto: 2.4, eje: "x", zona: "laboratorio", rotulo: T("LABORATORIO", "LAB") }, { id: "cabina", x: 28, z: 50.5, y: CA, ancho: 2, alto: 2.3, eje: "x", zona: "cabina", rotulo: T("CABINA DE FUSIÓN", "MELT CONTROL") },
  { id: "subestacion", x: 54, z: 7.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "subestacion", rotulo: T("SUBESTACIÓN 3", "SUBSTATION 3") }, { id: "almacen", x: 9, z: 7.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "almacen" },
  { id: "salida", x: 32, z: 7.5, y: 0, ancho: 6, alto: 4.6, eje: "x", zona: "salida", tipo: "carga", cierre: "guion" },
];
// El puente de carga, parado sobre la nave
n.gruas = [{ id: "puente", zona: "nave", x0: 5.2, x1: 58.8, z0: 10, z1: 48, y: 15.6, con: "nunca", cargas: [] }];
// Lo que quema mientras funde cada horno: la puerta de escoria, el arco del transformador 1 y la purga de vapor ante la subestación 3
n.peligros = [
  ...HX.map((x, i) => ({ tipo: "fuego" as const, zona: "nave", x0: x - 1.2, x1: x + 1.2, z0: 34, z1: 36.4, y: PL, con: `funde:h${i + 1}` })),
  { tipo: "arco", zona: "trafo", x0: 5.6, z0: 56.4, x1: 15.4, z1: 56.4, y: PL + 1.5, suelo: PL, con: "funde:h1", cada: 2, dura: 1.2 }, { tipo: "vapor", zona: "nave", x0: 53.2, x1: 54.8, z0: 9, z1: 10.6, y: 0, con: "funde:h3", cada: 2.6, dura: 1.6 },
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: "nave", ...q }), caldo = { variante: 1 as const, accent: 0xff7a1e, bateria: true };
for (const x of HX) { m("horno", x, HZ, PL); m("cuchara", x, 23.2, 0, 0, caldo); }
// Plataforma: chatarra para la siguiente carga, electrodos de recambio y cestas, con calles anchas entre ellos
m("cuba", 23.4, 42.4, PL, 0.04); m("cuba", 43, 41.6, PL, -0.05); m("cestaGrafito", 32, 40.6, PL, 0.02); m("cestaGrafito", 7, 40, PL, E); m("chatarra", 56.4, 43.4, PL, E); m("pacas", 13.6, 42.6, PL, 0.06); m("barricade", 23.2, 33.6, PL, 0.12); m("barricade", 41, 34, PL, -0.1); m("pallet", 37.2, 44.6, PL, 0.2); m("barrel", 19.2, 37.6, PL, 0); m("barrel", 20, 38.1, PL, 1); m("cart", 45.6, 36.2, PL, 1.3); m("generator", 5.2, 34.6, PL, E); m("barrel", 58.8, 35, PL, 0.4); m("floodlight", 5.4, 45.6, PL, 2.5); m("rubble", 27.4, 36.4, PL, 0.5, { blando: true }); m("rubble", 48.6, 45.4, PL, 1.9, { blando: true });
// Foso: cucharas en espera, canales con caldo y la vía del carro
n.tramos.push({ id: "via", x0: 6, z0: 17.6, x1: 58, z1: 17.6, y: 0, zona: "nave" });
for (const x of [10, 14, 18, 46, 50]) m("canal", x, 13.2, 0, E, { accent: 0xff7a1e, bateria: true }); m("cuchara", 27.4, 13.6, 0, 0.3); m("calderoFrio", 37.4, 12.6, 0, 0.5); m("cuba", 37.6, 23.6, 0, 0.03); m("pacas", 27.4, 23.8, 0, 0); m("barricade", 24.6, 16.6, 0, 1.4); m("barricade", 43.8, 16, 0, 1.7); m("barrel", 57.6, 24.4, 0, 0); m("barrel", 58.4, 23.8, 0, 1); m("pallet", 6.4, 20.6, 0, 0.3); m("cestaGrafito", 6, 10.4, 0, 0.1); m("rubble", 33, 18.8, 0, 0.8, { blando: true });
const e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = PL, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
e("transformador", 7.6, 53.4, E, "trafo"); e("transformador", 13.6, 53.4, O, "trafo"); e("armario", 5.6, 58.8, E, "trafo", PL, { variante: 1 }); e("armario", 15.4, 58.8, O, "trafo", PL, { variante: 1 }); e("extinguisher", 12, 51.4, 0, "trafo", PL, { blando: true });
e("locker", 28.6, 53.2, E, "acceso"); e("locker", 28.6, 54.4, E, "acceso"); e("bancos", 35.4, 55.4, O, "acceso"); e("pallet", 29.4, 58.6, 0.1, "acceso"); e("extinguisher", 35.7, 52.2, O, "acceso", PL, { blando: true });
e("puesto", 57.6, 52, N, "laboratorio"); e("silla", 57.5, 53.8, N, "laboratorio"); e("cabina", 46.02, 55.4, E, "laboratorio"); e("mesaComer", 52.6, 56.6, 0.1, "laboratorio"); e("vending", 49, 59.5, N, "laboratorio", PL, { bateria: true }); e("archivador", 58.6, 58, O, "laboratorio"); e("archivador", 58.6, 58.6, O, "laboratorio", PL, { variante: 1 }); e("bin", 47, 51.6, 0, "laboratorio"); e("plant", 58.4, 55.6, 0, "laboratorio"); e("locker", 46.6, 58.8, E, "laboratorio");
e("mesaMando", 34.4, 51.56, 0, "cabina", CA); e("silla", 34.2, 53.2, N, "cabina", CA); e("rack", 37.2, 54.4, O, "cabina", CA); e("archivador", 26.6, 54.4, E, "cabina", CA); e("archivador", 26.6, 55, E, "cabina", CA); e("bin", 29.8, 56.6, 0, "cabina", CA);
e("mirador", 32, 56.97, N, "cabina", CA + 0.3, { accent: 0xff8a2a, bateria: true });
e("transformador", 49.4, 3, E, "subestacion", 0); e("armario", 52.6, 1.6, 0, "subestacion", 0, { variante: 1 }); e("armario", 54.2, 1.6, 0, "subestacion", 0, { variante: 1 }); e("baterias", 57.6, 1.7, 0, "subestacion", 0);
e("pallet", 5.6, 2.2, 0, "almacen", 0); e("estanteria", 9.4, 1.6, 0, "almacen", 0); e("pale", 13.4, 5.6, 0.1, "almacen", 0); e("pale", 13.4, 2.6, 0, "almacen", 0, { variante: 1 });
e("barrel", 27, 2.2, 0, "salida", 0); e("barrel", 27.8, 1.8, 1, "salida", 0); e("pallet", 36.8, 2.4, 0.2, "salida", 0);

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = "nave", estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("TRANSFORMADOR 1", "TRANSFORMER 1", 10, PL + 2.95, 49.96, "n", 3, 0.42); l("LABORATORIO", "LAB", 51, PL + 2.95, 49.96, "n", 2.4, 0.42); l("CABINA DE FUSIÓN", "MELT CONTROL", 28, CA + 2.75, 49.96, "n", 2.8, 0.42); l("SUBESTACIÓN 3", "SUBSTATION 3", 54, 2.95, 8.04, "s", 2.6, 0.42); l("REFRACTARIO", "REFRACTORY", 9, 2.95, 8.04, "s", 2.4, 0.42); l("COLADA CONTINUA", "CONTINUOUS CASTER", 32, 5.6, 8.04, "s", 7, 0.9, "nave", "letras");
HX.forEach((x, i) => { l(`HORNO ${i + 1}`, `FURNACE ${i + 1}`, x + 3, PL + 7.4, 49.96, "n", 5, 1.1, "nave", "letras"); });
for (const x of [18, 46]) l("NO MIRAR AL ARCO", "DO NOT LOOK AT THE ARC", x, PL + 2.4, 49.96, "n", 3, 0.62, "nave", "aviso"); l("ALTA TENSIÓN", "HIGH VOLTAGE", 10.5, PL + 3.2, 59.96, "n", 2.6, 0.55, "trafo", "aviso");
const marco = (x0: number, z0: number, x1: number, z1: number, y: number, color = 0xe0901c, zona = "nave") => ({ puntos: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]] as [number, number][], y, color, ancho: 0.16, zona });
n.rayas = [
  ...HX.map((x) => marco(x - 1.6, 33.9, x + 1.6, 36.8, PL)), marco(52.8, 8.6, 55.2, 11, 0), { puntos: [[5.4, 55.9], [15.6, 55.9]], y: PL, color: 0xe0901c, ancho: 0.16, zona: "trafo" }, { puntos: [[5.4, 56.9], [15.6, 56.9]], y: PL, color: 0xe0901c, ancho: 0.16, zona: "trafo" },
  { puntos: [[33, 49], [33, 45.8], [10, 45.8], [10, 49]], y: PL, color: 0x3f8f6a, ancho: 0.13, zona: "nave" }, { puntos: [[33.4, 45.8], [51, 45.8], [51, 49]], y: PL, color: 0x3f8f6a, ancho: 0.13, zona: "nave" }, { puntos: [[41.5, 27], [41.5, 38], [38.4, 38], [38.4, 45.8]], y: PL, color: 0xc9a23a, ancho: 0.13, zona: "nave" }, { puntos: [[41.5, 19.6], [41.5, 11.4], [32, 11.4], [32, 8.6]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: "nave" },
];
n.manchas = [[13, 37.6, 4, 2.4, PL], [32, 37.4, 4, 2.2, PL], [51, 37.6, 4, 2.4, PL], [18, 45, 3, 1.8, PL], [38, 47, 3, 1.4, PL], [26, 39, 2.6, 2, PL], [47, 32.4, 2, 2.6, PL], [13, 20, 4, 2.4, 0], [32, 20.4, 4, 2, 0], [51, 20, 4, 2.4, 0], [22, 12, 3, 2.4, 0], [41, 14, 3, 2, 0], [32, 10.4, 4, 2, 0], [57, 13, 2, 3, 0]].map(([x, zz, w, d, y], i) => ({ tipo: (["scorch", "scorch", "scorch", "stain", "crack"] as const)[i % 5], x, z: zz, w, d, y, giro: i * 0.7, zona: "nave" }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), foco = (x: number, y: number, zz: number, k: number, de: Lampara["de"], color = FOCO, alcance = 26) => L({ tipo: "flood", x, y, z: zz, zona: "nave", color, k, de, oculta: true, alcance });
for (const x of [11, 25, 39, 53]) { for (const zz of [15, 41]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 3.6, zona: "nave", color: FOCO, k: 32, de: CO, alcance: 30 }); L({ tipo: "bell", x, y: TECHO, z: 28, cuelga: 3.6, zona: "nave", color: SODIO, k: 14, de: CO, alcance: 26 }); }
for (const x of HX) { foco(x, 4.6, 22.6, 8, S, HORNO, 22); foco(x, PL + 2.1, 35, 4, S, HORNO, 18); foco(x, PL + 5.6, HZ, 3, S, HORNO, 20); }
for (const x of [12, 48]) foco(x, 1.4, 13.2, 4.6, S, HORNO, 18);
const farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, de: Lampara["de"], zona = "nave") => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de });
farol(8.4, PL + 2.8, 49.95, N, SODIO, 1.3, S); farol(49.4, PL + 2.8, 49.95, N, SODIO, 1.3, S); farol(35, PL + 2.8, 49.95, N, SODIO, 1.3, S); farol(28, CA + 3.2, 49.95, N, SODIO, 1.2, S); farol(52.4, 2.7, 8.05, 0, ROJA, 1.4, S); farol(7.4, 2.7, 8.05, 0, SODIO, 1.2, S); farol(28.4, 3.6, 8.05, 0, 0x86d8ff, 1.8, EM); farol(35.6, 3.6, 8.05, 0, 0x86d8ff, 1.8, EM);
for (const zz of [54, 58]) L({ tipo: "tubes", x: 32, y: PL + 3.4, z: zz, zona: "acceso", color: PAPEL, k: 0.8, de: S }); L({ tipo: "cage", x: 10.5, y: PL + 4.4, z: 54, cuelga: 0.6, zona: "trafo", color: 0xbcd4ff, k: 0.9, de: S }); L({ tipo: "cage", x: 10.5, y: PL + 4.4, z: 58.4, cuelga: 0.6, zona: "trafo", color: ROJA, k: 0.9, de: S });
L({ tipo: "louver", x: 49.4, y: PL + 3, z: 54, zona: "laboratorio", color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 55.6, y: PL + 3, z: 54, zona: "laboratorio", color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 52.6, y: PL + 3, z: 58, zona: "laboratorio", color: PAPEL, k: 0.7 });
L({ tipo: "tubes", x: 29.4, y: CA + 2.7, z: 54, zona: "cabina", color: PAPEL, k: 0.6, de: S }); L({ tipo: "tubes", x: 34.6, y: CA + 2.7, z: 54.6, zona: "cabina", color: PAPEL, k: 0.6 }); L({ tipo: "cage", x: 51.4, y: 3.6, z: 4.4, cuelga: 0.5, zona: "subestacion", color: SODIO, k: 0.8, de: S }); L({ tipo: "cage", x: 57, y: 3.6, z: 4.4, cuelga: 0.5, zona: "subestacion", color: ROJA, k: 0.8, de: S }); L({ tipo: "cage", x: 9, y: 3.4, z: 4.2, cuelga: 0.5, zona: "almacen", color: SODIO, k: 1, de: S });
for (const x of [29, 35]) L({ tipo: "bell", x, y: 5.2, z: 3.6, cuelga: 0.6, zona: "salida", color: HORNO, k: 1.5, de: S });

// ---------- Lo que se hace ----------
const corta = (i: number): Efecto[] => [{ hacer: "marca", id: `para${i}` }, { hacer: "sonido", id: "golpe" }, { hacer: "encuentro", id: `acuden${i}` }], cortar = (i: number) => T(`Cortar la corriente del horno ${i}`, `Cut power to furnace ${i}`);
n.aparatos = [
  { id: "corte1", x: 10.5, y: PL + 1.35, z: 59.98, mira: "n", zona: "trafo", usar: cortar(1), al: corta(1), forma: "palanca", radio: 1.8 }, { id: "corte2", x: 31.2, y: CA + 0.52, z: 51.02, mira: "s", zona: "cabina", usar: cortar(2), al: corta(2), forma: "palanca", radio: 1.9 }, { id: "corte3", x: 59.98, y: 1.35, z: 4.4, mira: "o", zona: "subestacion", usar: cortar(3), al: corta(3), forma: "palanca", radio: 1.8 },
  { id: "cabina", x: 46, y: PL + 1.35, z: 55.4, mira: "e", zona: "laboratorio", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 26.02, y: CA + 1.5, z: 52.6, mira: "e", zona: "cabina", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: 1.5, z: 16, mira: "e", zona: "nave", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "trafo", x: 13.4, z: 59.2, y: PL, giro: N, zona: "trafo" }, { id: "almacen", x: 5.2, z: 4.6, giro: E, zona: "almacen" }, { id: "cabina", x: 36.6, z: 56.4, y: CA, giro: N, zona: "cabina" }];
const PARADOS = ["para1", "para2", "para3"];
n.pasos = [
  { id: "hornos", texto: T("Para los tres hornos", "Shut down the three furnaces"), en: [10.5, PL + 1.4, 59.4], cuenta: PARADOS, metas: [["para1", [10.5, PL + 1.4, 59.4]], ["para2", [31.2, CA + 1.4, 51.7]], ["para3", [59.4, 1.4, 4.4]]] },
  { id: "oscuras", texto: T("A oscuras: acaba con quien baja a buscarte", "Lights out: deal with whoever comes looking"), en: [32, 1.4, 11.4] }, { id: "salir", texto: T("Sal hacia la colada continua", "Leave for the continuous caster"), en: [32, 1.4, 3.8], salida: true },
];
n.juntos = [{ necesita: PARADOS, al: [{ hacer: "corriente" }, { hacer: "cumple", tipo: "destroy" }, { hacer: "paso", id: "oscuras" }, { hacer: "encuentro", id: "oscuras" }] }];
n.encuentros = [
  { id: "carga", zona: "nave", puesto: true, tropa: [{ tipo: "cyberpistol", x: 27, z: 38.6, y: PL, mira: "s", ronda: [22.4, 38.6] }, { tipo: "cyberrifle", x: 46.4, z: 38.8, y: PL, mira: "n" }, { tipo: "cyberpistol", x: 37, z: 37.2, y: PL, mira: "n" }] },
  { id: "oeste", zona: "nave", puesto: true, tropa: [{ tipo: "cyberblade", x: 8.6, z: 37.4, y: PL, mira: "e", ronda: [18, 39.6] }, { tipo: "cyberpistol", x: 16.6, z: 46, y: PL, mira: "n" }] }, { id: "trafo", zona: "trafo", puesto: true, tropa: [{ tipo: "cybershock", x: 10.4, z: 58, y: PL, mira: "s" }] },
  { id: "pasarela", zona: "nave", puesto: true, tropa: [{ tipo: "cyberrifle", x: 38, z: 48.6, y: CA, mira: "n", ronda: [24, 48.6] }] }, { id: "mando", zona: "cabina", puesto: true, tropa: [{ tipo: "cyberpistol", x: 32.6, z: 54, y: CA, mira: "n" }] },
  { id: "foso", zona: "nave", puesto: true, tropa: [{ tipo: "cybershotgun", x: 47.4, z: 20, mira: "o" }, { tipo: "cyberpistol", x: 19, z: 20, mira: "e", ronda: [30, 20] }, { tipo: "roller", x: 33, z: 15, mira: "e" }] }, { id: "subestacion", zona: "subestacion", puesto: true, tropa: [{ tipo: "cyberaxe", x: 54, z: 4, mira: "s" }] },
  { id: "acuden1", zona: "nave", tropa: [{ tipo: "cybershotgun", x: 18, z: 45.6, y: PL, tras: 1 }, { tipo: "hound", x: 25.6, z: 46, y: PL, tras: 3 }] }, { id: "acuden2", zona: "nave", tropa: [{ tipo: "cyberrifle", x: 22, z: 48.6, y: CA, tras: 1.5 }, { tipo: "cyberblade", x: 40, z: 48.6, y: CA, tras: 3 }] }, { id: "acuden3", zona: "nave", tropa: [{ tipo: "cyberpistol", x: 45.6, z: 11, tras: 1 }, { tipo: "cybershotgun", x: 56.8, z: 16, tras: 3 }] },
  { id: "oscuras", zona: "nave", tropa: [{ tipo: "cybercaptain", x: 32, z: 10.4, tras: 3 }, { tipo: "cyberblade", x: 24.6, z: 11, tras: 3 }, { tipo: "cyberblade", x: 41, z: 10.6, tras: 5 }, { tipo: "cyberbreacher", x: 34, z: 16, tras: 8 }, { tipo: "cyberrifle", x: 56.6, z: 19.6, tras: 10 }], al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "alarma" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "salir" }] },
];
n.disparadores = [{ id: "inicio", x0: 28, z0: 51, x1: 36, z1: 60, y0: 3, al: [{ hacer: "paso", id: "hornos" }] }, { id: "salida", x0: 26, z0: 1, x1: 38, z1: 5.6, y1: 3, necesita: ["limpio:oscuras"], al: [{ hacer: "ganar" }] }];
export const E2N2: Nivel = z.acaba();
