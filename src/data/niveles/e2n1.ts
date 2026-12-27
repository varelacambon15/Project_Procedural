// Etapa 2 · Nivel 1. El parque de chatarra, de noche, con la nave encendida al fondo. Un foso de vías lo parte en dos y al otro lado,
// tras una valla, está la puerta de la nave. Solo se cruza con la grúa: se le da corriente, se sube a su cabina y desde allí se
// pone un chasis de vagón de puente (a la izquierda o a la derecha) y, si se quiere, una cuba de cobertura al otro lado. Al cruzar,
// la grúa pasa a manos de ellos: el gruista se va llevando la cobertura hasta que se le quita de en medio.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel, Sector } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const;
const FOCO = 0xe8f0f6, SODIO = 0xffb068, HORNO = 0xff8238, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, CIELO = 16;
/** Altura de los muelles, de las dos cabinas y del techo de las casetas. */
const MU = 2.4, CA = 6;

const z = new Lienzo(60, 80, 3, "e2-l1", {
  inicio: { x: 30, z: 74.5, mira: "n" }, niebla: { color: 0x1a2230, cerca: 34, lejos: 130 }, foco: [9, 38], alturas: [0, MU, CA], cielo: "noche", horizonte: "fundicion", contrarreloj: 420,
  sol: { hacia: [-0.55, 0.62, 0.5], color: 0xa9c4ea, k: 1.0 }, nombre: T("Parque de chatarra", "Scrapyard"),
});
const n = z.n, patio = (suelo: number, q: Partial<Sector> = {}): Sector => ({ zona: "patio", suelo, techo: CIELO, ...q }), r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 });
n.zonas = {
  patio: { nombre: T("Parque de chatarra", "Scrapyard"), muro: "chapa", piso: "epoxi", cielo: "abierto", tintes: { muro: [0x4c4a46, 0x6d675e], piso: 0x6e675e }, ambiente: [[0.088, 0.102, 0.13], [0.29, 0.31, 0.35]] },
  electrico: { nombre: T("Cuadro eléctrico", "Switchroom"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x6d675c, 0x8c867a], piso: 0x6a655c }, ambiente: [[0.075, 0.062, 0.05], [0.19, 0.185, 0.17]] },
  bascula: { nombre: T("Báscula", "Weighbridge"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x5c6a62, 0xaeb0a2], piso: 0x8f8a7c }, ambiente: [[0.09, 0.08, 0.065], [0.24, 0.225, 0.19]] },
  cabina: { nombre: T("Cabina de la grúa", "Crane cabin"), muro: "chapa", piso: "chapa", cielo: "placas", tintes: { muro: [0x8a6a2c, 0x9c9484], piso: 0x5b5f61 }, ambiente: [[0.07, 0.075, 0.08], [0.2, 0.2, 0.19]] },
  puesto: { nombre: T("Puesto del gruista", "Operator's post"), muro: "chapa", piso: "chapa", cielo: "placas", tintes: { muro: [0x7a4a34, 0x9c9484], piso: 0x5b5f61 }, ambiente: [[0.09, 0.075, 0.06], [0.2, 0.18, 0.15]] },
  nave: { nombre: T("Entrada de la nave", "Mill entrance"), muro: "chapa", piso: "chapa", cielo: "nave", tintes: { muro: [0x4a4038, 0x7a6a58], piso: 0x54504a }, ambiente: [[0.13, 0.07, 0.04], [0.3, 0.17, 0.1]] },
};

// ---------- La planta ----------
z.pinta(0, r(0, 7, 60, 43), patio(MU + 3.4, { borde: true })); z.pinta(0, r(0, 43, 60, 80), patio(3.4, { borde: true })); // (la tapia)
z.pinta(0, r(4, 54, 56, 77), patio(0)); z.pinta(0, r(51, 42, 56, 54), patio(0)); z.pinta(0, r(4, 34, 56, 42), patio(0)); // parque bajo, paso y foso
z.pinta(0, r(4, 42, 51, 54), patio(MU)); z.pinta(0, r(4, 7, 56, 34), patio(MU)); // muelle de carga y patio de la nave
// Caseta del cuadro, en la punta del foso, con salida arriba al muelle
z.borra(0, r(3, 33, 13, 42)); z.pinta(0, r(5, 34, 12, 41), { zona: "electrico", suelo: 0, techo: 5 }); z.pinta(0, r(12, 37, 13, 39), { zona: "electrico", suelo: 0, techo: 2.3 }); z.pinta(0, r(10, 41, 12, 42), { zona: "electrico", suelo: MU, techo: MU + 2.2 }); z.pinta(1, r(3, 33, 13, 42), patio(5.6));
// Báscula: la sala de calma
z.borra(0, r(45, 58, 57, 69)); z.pinta(0, r(46, 59, 56, 68), { zona: "bascula", suelo: 0, techo: 3 }); z.pinta(0, r(45, 65, 46, 67), { zona: "bascula", suelo: 0, techo: 2.3 }); z.pinta(0, r(45, 60, 46, 63), { zona: "bascula", suelo: 0.95, techo: 2.3 }); z.pinta(1, r(45, 58, 57, 69), patio(3.6));
// Cabina de mando de la grúa, sobre el muelle
z.borra(0, r(44, 46, 50, 52)); z.pinta(1, r(45, 47, 49, 51), { zona: "cabina", suelo: CA, techo: 8.6 }); z.pinta(1, r(44, 49, 45, 51), { zona: "cabina", suelo: CA, techo: CA + 2.2 }); for (const k of [46, 51]) z.pinta(1, r(45, k, 49, k + 1), { zona: "cabina", suelo: CA + 0.95, techo: 8.3 }); z.pinta(2, r(44, 46, 50, 52), patio(9));
// Puesto del gruista, en alto junto a la nave
z.borra(0, r(46, 9, 53, 15)); z.pinta(1, r(47, 10, 52, 14), { zona: "puesto", suelo: CA, techo: 8.6 }); z.pinta(1, r(46, 11, 47, 13), { zona: "puesto", suelo: CA, techo: CA + 2.2 }); z.pinta(1, r(47, 14, 52, 15), { zona: "puesto", suelo: CA + 0.95, techo: 8.3 }); z.pinta(2, r(46, 9, 53, 15), patio(9));
// La puerta de la nave
z.pinta(0, r(24, 1, 36, 6), { zona: "nave", suelo: MU, techo: MU + 6 }); z.pinta(0, r(27, 6, 33, 7), { zona: "nave", suelo: MU, techo: MU + 4.6 });

n.escaleras = [
  { x: 14, z: 57.6, y0: 0, y1: MU, ancho: 3, sube: "n", zona: "patio", maciza: true }, { x: 33, z: 57.6, y0: 0, y1: MU, ancho: 3, sube: "n", zona: "patio", maciza: true },
  { x: 43, z: 43, y0: MU, y1: CA, ancho: 1.6, sube: "s", zona: "patio" }, { x: 45, z: 18.4, y0: MU, y1: CA, ancho: 1.6, sube: "n", zona: "patio" }, { x: 6, z: 35.7, y0: 0, y1: MU, ancho: 1.7, sube: "s", zona: "electrico" },
];
n.pasarelas = [
  { x0: 42.1, z0: 48.4, x1: 44, z1: 51.4, y: CA, zona: "patio", baranda: "os", patas: true }, { x0: 44.1, z0: 10.6, x1: 46, z1: 13, y: CA, zona: "patio", baranda: "on", patas: true }, { x0: 5, z0: 39.3, x1: 12, z1: 41, y: MU, zona: "electrico" },
];
n.barandas = [{ x0: 6.9, z0: 39.3, x1: 12, z1: 39.3, y: MU, zona: "electrico" }, { x0: 51, z0: 43, x1: 51, z1: 54, y: MU, zona: "patio" }, { x0: 4, z0: 54, x1: 12.4, z1: 54, y: MU, zona: "patio" }, { x0: 15.6, z0: 54, x1: 31.4, z1: 54, y: MU, zona: "patio" }, { x0: 34.6, z0: 54, x1: 51, z1: 54, y: MU, zona: "patio" }];
// La valla del otro lado: se ve y se dispara a través; solo tiene dos huecos, y los dos dan al vacío
const PASOS_VALLA = [20, 36], valla = (a: number, b: number) => n.ventanas.push({ eje: "z", en: 33.8, a, b, y0: MU, y1: MU + 3, zona: "patio", malla: true });
valla(13, PASOS_VALLA[0] - 1.6); valla(PASOS_VALLA[0] + 1.6, PASOS_VALLA[1] - 1.6); valla(PASOS_VALLA[1] + 1.6, 56);
n.ventanas.push({ eje: "x", en: 45.5, a: 60, b: 63, y0: 0.95, y1: 2.3, zona: "bascula", rompe: true }, { eje: "z", en: 46.5, a: 45, b: 49, y0: CA + 0.95, y1: 8.3, zona: "cabina", rompe: true }, { eje: "z", en: 51.5, a: 45, b: 49, y0: CA + 0.95, y1: 8.3, zona: "cabina", rompe: true }, { eje: "z", en: 14.5, a: 47, b: 52, y0: CA + 0.95, y1: 8.3, zona: "puesto", rompe: true });
n.puertas = [
  { id: "cuadro", x: 12.5, z: 38, y: 0, ancho: 2, alto: 2.3, eje: "z", zona: "electrico", rotulo: T("CUADRO ELÉCTRICO", "SWITCHROOM") }, { id: "atajo", x: 11, z: 41.5, y: MU, ancho: 2, alto: 2.2, eje: "x", zona: "electrico", cierre: "otroLado", desde: "n" },
  { id: "bascula", x: 45.5, z: 66, y: 0, ancho: 2, alto: 2.3, eje: "z", zona: "bascula", rotulo: T("BÁSCULA", "WEIGHBRIDGE") }, { id: "cabina", x: 44.5, z: 50, y: CA, ancho: 2, alto: 2.2, eje: "z", zona: "cabina" }, { id: "puesto", x: 46.5, z: 12, y: CA, ancho: 2, alto: 2.2, eje: "z", zona: "puesto" },
  { id: "nave", x: 30, z: 6.5, y: MU, ancho: 6, alto: 4.6, eje: "x", zona: "nave", tipo: "carga", cierre: "guion" },
];

// ---------- La grúa ----------
const paca = (id: string, x: number, zz: number, al: [string, number, number][], variante: 0 | 1 = 0) => ({ id, w: 3.2, h: 2.05, d: 1.56, piezas: [{ id: "pacas" as const, x: 0, z: 0, zona: "patio", variante }], sitios: [{ en: [x, MU, zz] as const }, ...al.map(([con, a, b]) => ({ con, en: [a, MU, b] as const }))] });
n.gruas = [{
  id: "grua", zona: "patio", x0: 2.6, x1: 57.4, z0: 8, z1: 74, y: 12.6, con: "corriente", para: "sinGruista", v: 9, cargas: [
    { id: "chasis", w: 2.6, h: 0.35, d: 11, pisa: true, piezas: [{ id: "chasis", x: 0, z: 0, zona: "patio" }], sitios: [{ en: [23, 0, 66] }, ...PASOS_VALLA.map((x, i) => ({ con: `puente${i}`, en: [x, MU, 38] as const }))] },
    { id: "cuba", w: 6.1, h: 2.25, d: 2.46, piezas: [{ id: "cuba", x: 0, z: 0, zona: "patio" }], sitios: [{ en: [37, 0, 64.5] }, ...PASOS_VALLA.map((x, i) => ({ con: `cuba${i}`, en: [x, MU, 27.5] as const })), { con: "quita1", en: [9, MU, 14] }] },
    paca("pacas1", 28, 24, [["quita2", 50.6, 24]]), paca("pacas2", 20.4, 18.6, [["quita3", 8.4, 27]], 1), paca("pacas3", 36.4, 19, [["quita4", 28, 27.6]]),
  ],
}];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: "patio", ...q });
// Parque bajo: calles entre montones, con la cizalla de hito
m("chatarra", 8.2, 72.6, 0, 0.3); m("chatarra", 17.2, 73.4, 0, 2.9, { variante: 1 }); m("chatarra", 44, 73.8, 0, 0.2, { variante: 1 }); m("chatarra", 53, 73.4, 0, 3.3); m("cizalla", 10.6, 64.6, 0, 0); m("coches", 36.4, 71.8, 0, 0.12); m("coches", 30.6, 63.6, 0, E + 0.08, { variante: 1 }); m("pacas", 24.6, 73.8, 0, 0.06); m("pacas", 41.2, 58.4, 0, E, { variante: 1 }); m("pacas", 22.6, 58.6, 0, 0.1); m("calderoFrio", 6.6, 57.6, 0, -0.5);
m("mastil", 17.6, 69, 0, N + 0.5, {}); m("mastil", 43, 69.6, 0, N - 0.4, {}); m("barrel", 38.8, 60, 0, 0); m("barrel", 39.5, 60.7, 0, 1); m("pallet", 26.4, 69.6, 0, 0.2); m("cart", 33.6, 74.6, 0, 1.2); m("rubble", 15.4, 60.4, 0, 0.4, { blando: true }); m("rubble", 47.4, 56, 0, 1.4, { blando: true });
// Foso de vías
n.tramos.push({ id: "via", x0: 14, z0: 38, x1: 55.6, z1: 38, y: 0, zona: "patio" }); m("vagonBajo", 28, 38); m("vagonBajo", 45.6, 38, 0, 0, { variante: 1 }); m("rubble", 17, 40.6, 0, 0.6, { blando: true }); m("barrel", 15.6, 35.2, 0, 0.4); m("pallet", 23.4, 35, 0, 0.1); m("chatarra", 53.4, 36.4, 0, E + 0.1);
// Muelle de carga
m("pacas", 9, 46.2, MU, 0.04); m("coches", 17.4, 49.6, MU, 0.1); m("pacas", 26.4, 46.6, MU, E - 0.05, { variante: 1 }); m("barricade", 30.6, 50.2, MU, 0.1); m("coches", 39, 44.8, MU, E, { variante: 1 }); m("barrel", 5.2, 52.6, MU, 0); m("barrel", 6, 53, MU, 1); m("pallet", 22, 52.6, MU, 0.3); m("mastil", 28.6, 43.2, MU, N, {}); m("floodlight", 5.4, 43.4, MU, 2.6);
// Patio de la nave: a los lados, lo que la grúa no puede llevarse
m("chatarra", 7.4, 21, MU, E); m("chatarra", 53, 28.6, MU, E + 0.2, { variante: 1 }); m("coches", 14, 11.4, MU, 0.05); m("barricade", 43.4, 25.6, MU, 0.1); m("barricade", 15.4, 25.4, MU, -0.1); m("cart", 40.4, 9.6, MU, 1.9); m("mastil", 17.6, 8.4, MU, 0.25, {}); m("mastil", 42, 8.4, MU, -0.25, {}); m("barrel", 37.2, 8.3, MU, 0); m("barrel", 38, 8.6, MU, 1); m("generator", 55, 18, MU, O); m("pallet", 23, 9, MU, 0.1);
for (const [i, x] of [6.8, 13, 19.4, 40.6, 46.8, 53].entries()) m("ventanal", x, 7.03, 9.4, 0, { variante: (i % 2) as 0 | 1, bateria: true, accent: 0xff8a3c });
// Caseta, báscula y las dos cabinas
const e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
e("transformador", 9.3, 35.4, 0, "electrico"); e("armario", 11.4, 40.2, O, "electrico", 0, { variante: 1 }); e("extinguisher", 11.6, 34.6, O, "electrico", 0, { blando: true });
e("puesto", 47.4, 61.4, O, "bascula"); e("silla", 48.8, 61.5, O + 0.3, "bascula"); e("cabina", 55.98, 63.4, O, "bascula"); e("archivador", 47, 59.4, 0, "bascula"); e("archivador", 47.6, 59.4, 0, "bascula", 0, { variante: 1 }); e("bancos", 54.2, 67.3, N, "bascula"); e("vending", 51.6, 59.5, 0, "bascula", 0, { bateria: true }); e("locker", 54.6, 59.5, 0, "bascula"); e("mesaComer", 51.6, 64.4, 0.2, "bascula"); e("bin", 49.6, 67.5, 0, "bascula"); e("plant", 46.6, 67.4, 0, "bascula");
e("console", 48.55, 48.6, O, "cabina", CA); e("silla", 47.5, 48.9, E - 0.3, "cabina", CA); e("extinguisher", 48.7, 50.7, O, "cabina", CA, { blando: true });
e("console", 51.55, 12.9, O, "puesto", CA); e("archivador", 51.6, 10.4, 0, "puesto", CA);

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = "patio", estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("CUADRO ELÉCTRICO", "SWITCHROOM", 13.04, 2.95, 38, "e", 2.6, 0.4); l("BÁSCULA", "WEIGHBRIDGE", 44.96, 2.8, 66, "o", 2.2, 0.42); l("GRÚA 4", "CRANE 4", 47, 5.1, 52.05, "s", 3, 0.8, "patio", "letras"); l("GRÚA 4", "CRANE 4", 47, 5.1, 45.95, "n", 3, 0.8, "patio", "letras"); l("NAVE DE HORNOS", "MELT SHOP", 30, 8.3, 7.04, "s", 9, 1.1, "patio", "letras");
l("CARGA SUSPENDIDA", "SUSPENDED LOAD", 25.6, 1.35, 54.04, "s", 3.4, 0.62, "patio", "aviso"); l("CARGA SUSPENDIDA", "SUSPENDED LOAD", 16.4, 1.35, 41.96, "n", 3.4, 0.62, "patio", "aviso"); l("NO PASAR BAJO LA GRÚA", "KEEP CLEAR OF THE CRANE", 24, 3.6, 7.04, "s", 3.2, 0.7, "patio", "aviso"); l("VÍA 2", "TRACK 2", 51.02, 1.6, 48, "e", 1.6, 0.5);
n.rayas = [
  { puntos: [[30, 71.5], [30, 68.4], [50.4, 57], [53.5, 55], [53.5, 41], [14, 41], [14, 38.4], [13.4, 38]].map(([a, b]) => [a, b] as const), color: 0xc9a23a, ancho: 0.14, zona: "patio" },
  { puntos: [[11, 42.6], [11, 45], [41, 48], [43, 43.4]].map(([a, b]) => [a, b] as const), y: MU, color: 0xc9a23a, ancho: 0.14, zona: "patio" },
  ...PASOS_VALLA.flatMap((x) => [-1.75, 1.75].map((d) => ({ puntos: [[x + d, 42.2], [x + d, 44.4]] as [number, number][], y: MU, color: 0xc8571e, ancho: 0.2, zona: "patio" }))),
];
n.manchas = [[12, 69.4, 4, 2.4, 0], [28, 66.4, 3, 2.6, 0], [41, 66, 2.6, 3, 0], [20, 61, 3.4, 2, 0], [48, 56, 2.4, 2, 0], [24, 36, 3, 1.6, 0], [40, 40.2, 3, 1.6, 0], [18, 46, 3, 2.4, MU], [34, 48, 3.4, 2.4, MU], [26, 20.4, 4, 3, MU], [38, 14, 3, 3, MU], [12, 17, 3, 3, MU], [47, 21, 3, 2.4, MU], [30, 10, 5, 2.4, MU]].map(([x, zz, w, d, y], i) => ({ tipo: (["stain", "scorch", "puddle", "crack"] as const)[i % 4], x, z: zz, w, d, y, giro: i * 0.7, zona: "patio" }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), foco = (x: number, y: number, zz: number, k: number, de: Lampara["de"], color = FOCO, alcance = 26) => L({ tipo: "flood", x, y, z: zz, zona: "patio", color, k, de, oculta: true, alcance });
// Con corriente, los mástiles; sin ella, el resplandor de la nave, el sodio de las casetas y los pilotos
foco(17, 8.7, 68, 34, "corriente"); foco(43.4, 8.7, 68.6, 34, "corriente"); foco(28.6, 11, 42.4, 30, "corriente"); foco(28.6, 9.4, 47, 11, "corriente"); foco(18, 11, 10, 34, "corriente"); foco(41.6, 11, 10, 34, "corriente"); foco(36, 7.4, 38, 14, "corriente", FOCO, 20); foco(5.4, 4.6, 44.4, 3, "corriente", SODIO, 16);
for (const x of [10, 30, 50]) foco(x, 11, 9.4, 8, S, HORNO, 28); foco(30, 5.4, 9, 2.6, S, HORNO, 14); foco(30, 7, 60, 3, EM, 0x9cb8dc, 28); foco(30, 8, 38, 3, EM, 0x9cb8dc, 28); foco(37, 0.5, 66.2, 0.5, S, VERDE, 5);
L({ tipo: "bulkhead", x: 44.95, y: 2.6, z: 64.4, giro: O, zona: "patio", color: SODIO, k: 1.5, de: S }); L({ tipo: "bulkhead", x: 13.05, y: 2.6, z: 39.6, giro: E, zona: "patio", color: SODIO, k: 1.7, de: S }); L({ tipo: "bulkhead", x: 13.05, y: 2.6, z: 36.4, giro: E, zona: "patio", color: SODIO, k: 1.7, de: S }); L({ tipo: "bulkhead", x: 51.05, y: 1.9, z: 52.6, giro: E, zona: "patio", color: SODIO, k: 1.4, de: S }); L({ tipo: "bulkhead", x: 51.05, y: 1.9, z: 45, giro: E, zona: "patio", color: SODIO, k: 1.4, de: S });
L({ tipo: "bulkhead", x: 43.95, y: 8.5, z: 50, giro: O, zona: "patio", color: SODIO, k: 1.4, de: S }); L({ tipo: "bulkhead", x: 45.95, y: 8.5, z: 12, giro: O, zona: "patio", color: ROJA, k: 1.3, de: S }); L({ tipo: "bulkhead", x: 26, y: 5.2, z: 7.05, giro: 0, zona: "patio", color: SODIO, k: 1.6, de: S }); L({ tipo: "bulkhead", x: 34, y: 5.2, z: 7.05, giro: 0, zona: "patio", color: SODIO, k: 1.6, de: S }); L({ tipo: "bulkhead", x: 11, y: 5.2, z: 42.05, giro: 0, zona: "patio", color: SODIO, k: 1.2 });
L({ tipo: "cage", x: 8.5, y: 5, z: 37.6, cuelga: 0.6, zona: "electrico", color: SODIO, k: 0.9, de: S }); L({ tipo: "tubes", x: 8.5, y: 5, z: 40, zona: "electrico", color: PAPEL, k: 0.8 });
L({ tipo: "louver", x: 49.4, y: 3, z: 62, zona: "bascula", color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 53.4, y: 3, z: 65.4, zona: "bascula", color: PAPEL, k: 0.7 }); L({ tipo: "tubes", x: 47, y: 8.6, z: 49.2, zona: "cabina", color: PAPEL, k: 0.6, de: S }); L({ tipo: "tubes", x: 49.5, y: 8.6, z: 11.8, zona: "puesto", color: SODIO, k: 0.7, de: S });
for (const x of [27, 33]) L({ tipo: "bell", x, y: MU + 6, z: 3.4, cuelga: 0.6, zona: "nave", color: HORNO, k: 1.8, de: S });

// ---------- Lo que se hace ----------
const turna = (a: string, b: string) => ({ hacer: "turna" as const, marcas: [a, b] });
n.aparatos = [
  { id: "cuadro", x: 11.98, y: 1.35, z: 36.9, mira: "o", zona: "electrico", usar: T("Dar corriente al parque", "Power up the yard"), al: [{ hacer: "sonido", id: "golpe" }, { hacer: "corriente" }, { hacer: "cumple", tipo: "destroy" }, { hacer: "paso", id: "cabina" }, { hacer: "encuentro", id: "acuden" }], forma: "palanca", radio: 1.8 },
  { id: "puente", x: 46.1, y: CA + 0.52, z: 47.02, mira: "s", zona: "cabina", usar: T("Mover el puente: lado izquierdo o derecho", "Move the bridge: left or right side"), falta: T("La grúa no tiene corriente", "The crane has no power"), necesita: ["corriente"], repite: "puente1", al: [turna("puente0", "puente1"), { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "cruza" }], forma: "palanca", radio: 1.9 },
  { id: "cuba", x: 47.5, y: CA + 0.52, z: 47.02, mira: "s", zona: "cabina", usar: T("Mover la cuba: cobertura al otro lado", "Move the skip: cover on the far side"), falta: T("La grúa no tiene corriente", "The crane has no power"), necesita: ["corriente"], repite: "cuba1", al: [turna("cuba0", "cuba1"), { hacer: "marca", id: "cubaFuera" }, { hacer: "sonido", id: "cerrojo" }], forma: "palanca", radio: 1.9 },
  { id: "cabina", x: 56, y: 1.35, z: 63.4, mira: "o", zona: "bascula", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 48.98, y: CA + 1.5, z: 49.6, mira: "o", zona: "cabina", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: MU + 1.5, z: 11, mira: "e", zona: "patio", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "cuadro", x: 5.8, z: 40.3, giro: E, zona: "electrico" }, { id: "cuba", x: 37, z: 64.5, giro: 0, zona: "patio", con: "cubaFuera" }, { id: "puesto", x: 51.2, z: 12.2, y: CA, giro: O, zona: "puesto" }];
n.pasos = [
  { id: "corriente", texto: T("Da corriente a la grúa", "Power up the crane"), en: [11.6, 1.4, 36.9] }, { id: "cabina", texto: T("Sube a la cabina de la grúa", "Climb to the crane cabin"), en: [43.2, CA + 1.4, 50] }, { id: "puente", texto: T("Pon el chasis de puente sobre el foso", "Lay the wagon frame across the trench"), en: [46.1, CA + 1.4, 47.6] },
  { id: "cruza", texto: T("Cruza al patio de la nave", "Cross to the mill yard"), en: [28, MU + 1.4, 30.6] }, { id: "gruista", texto: T("Acaba con el gruista y despeja el patio", "Take out the crane operator and clear the yard"), en: [48.4, CA + 1.4, 12] }, { id: "salir", texto: T("Entra en la nave", "Enter the mill"), en: [30, MU + 1.4, 3.8], salida: true },
];
n.juntos = [{ necesita: ["limpio:gruista", "limpio:norte", "limpio:refuerzo"], al: [{ hacer: "abrir", puerta: "nave" }, { hacer: "sonido", id: "alarma" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "salir" }] }];
n.encuentros = [
  { id: "parque", zona: "patio", puesto: true, tropa: [{ tipo: "cyberpistol", x: 27.6, z: 61, mira: "s", ronda: [18.6, 61] }, { tipo: "cyberblade", x: 40.6, z: 68.6, mira: "o" }, { tipo: "spider", x: 13, z: 69, mira: "e" }] },
  { id: "paso", zona: "patio", puesto: true, tropa: [{ tipo: "cybershotgun", x: 53.4, z: 47, mira: "s" }] }, { id: "foso", zona: "patio", puesto: true, tropa: [{ tipo: "roller", x: 39, z: 36, mira: "e" }, { tipo: "cyberpistol", x: 19, z: 40.4, mira: "e", ronda: [32, 40.4] }] }, { id: "caseta", zona: "electrico", puesto: true, tropa: [{ tipo: "cybershock", x: 7.6, z: 38.6, mira: "e" }] },
  { id: "muelle", zona: "patio", puesto: true, tropa: [{ tipo: "cyberpistol", x: 21.6, z: 49, y: MU, mira: "s", ronda: [33, 49] }, { tipo: "cyberaxe", x: 36, z: 51, y: MU, mira: "s" }] }, { id: "mando", zona: "cabina", puesto: true, tropa: [{ tipo: "cyberpistol", x: 47, z: 50.2, y: CA, mira: "s" }] },
  { id: "acuden", zona: "patio", tropa: [{ tipo: "cyberpistol", x: 35, z: 47.4, y: MU, tras: 0.6 }, { tipo: "hound", x: 30.6, z: 52.4, y: MU, tras: 2 }, { tipo: "cybershotgun", x: 40.6, z: 50.4, y: MU, tras: 5 }] },
  { id: "vallado", zona: "patio", puesto: true, tropa: [{ tipo: "cyberrifle", x: 28, z: 31.6, y: MU, mira: "s" }, { tipo: "cyberpistol", x: 43, z: 30.4, y: MU, mira: "s", ronda: [40, 30.4] }] },
  { id: "gruista", zona: "puesto", puesto: true, tropa: [{ tipo: "cyberpistol", x: 49.5, z: 12, y: CA, mira: "s" }], al: [{ hacer: "marca", id: "sinGruista" }] },
  { id: "norte", zona: "patio", tropa: [{ tipo: "cybershotgun", x: 24, z: 12.6, y: MU }, { tipo: "cyberblade", x: 38, z: 13, y: MU, tras: 2 }, { tipo: "cyberpistol", x: 32, z: 10, y: MU, tras: 4 }] }, { id: "refuerzo", zona: "patio", tropa: [{ tipo: "cyberbreacher", x: 12, z: 15.6, y: MU }, { tipo: "cyberrifle", x: 41, z: 12.4, y: MU, tras: 1.5 }, { tipo: "cybercaptain", x: 30, z: 9.6, y: MU, tras: 6 }] },
];
n.disparadores = [
  { id: "inicio", x0: 27, z0: 72, x1: 33, z1: 77, al: [{ hacer: "paso", id: "corriente" }] }, { id: "arriba", x0: 42, z0: 47, x1: 49, z1: 51, y0: 5.5, necesita: ["corriente"], al: [{ hacer: "paso", id: "puente" }] },
  { id: "norte", x0: 4, z0: 7, x1: 56, z1: 31.6, y0: 2, al: [{ hacer: "paso", id: "gruista" }, { hacer: "encuentro", id: "norte" }, { hacer: "tras", s: 5, al: [{ hacer: "marca", id: "quita1" }] }, { hacer: "tras", s: 20, al: [{ hacer: "marca", id: "quita2" }] }, { hacer: "tras", s: 24, al: [{ hacer: "encuentro", id: "refuerzo" }] }, { hacer: "tras", s: 34, al: [{ hacer: "marca", id: "quita3" }] }, { hacer: "tras", s: 48, al: [{ hacer: "marca", id: "quita4" }] }] },
  { id: "salida", x0: 24, z0: 1, x1: 36, z1: 5.4, necesita: ["limpio:gruista"], al: [{ hacer: "ganar" }] },
];
export const E2N1: Nivel = z.acaba();
