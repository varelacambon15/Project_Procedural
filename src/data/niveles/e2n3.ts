// Etapa 2 · Nivel 3. La colada continua. El suelo son moldes que avanzan por una cadena: los que llevan caldo queman, los vacíos se
// pisan y te llevan. Se cruzan dos (una hacia cada lado), se baja al foso a soltar los dos tensores atascados de la grande, se arranca
// desde el pupitre y se pelea sobre ella, que tira hacia atrás, hasta el otro lado.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, EM = "emergencia" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, HORNO = 0xff7a2c, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, TECHO = 18;
/** Altura de los andenes y de la cara de los moldes. El foso está a cero. */
const PL = 4;

const z = new Lienzo(60, 86, 2, "e2-l3", {
  inicio: { x: 30, y: PL, z: 82, mira: "n" }, niebla: { color: 0x261c16, cerca: 30, lejos: 115 }, foco: [30, 40], alturas: [0, PL], contrarreloj: 480, nombre: T("Colada continua", "Continuous caster"),
  cadenas: [
    { id: "uno", zona: "nave", x0: 11, x1: 49, z0: 59, z1: 64, y: PL, hacia: "e", v: 1.3, patron: "CCCfff" }, { id: "dos", zona: "nave", x0: 11, x1: 49, z0: 51, z1: 56, y: PL, hacia: "o", v: 1.8, patron: "CCCCff" },
    ...[[20, 28], [32, 40]].map(([x0, x1], i) => ({ id: `grande${i + 1}`, zona: "nave", x0, x1, z0: 14, z1: 39, y: PL, hacia: "s" as const, v: 1.35 + i * 0.25, patron: i ? "fflfffl" : "lfffflf", con: "corriente", antes: "C" })),
  ],
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  nave: { nombre: T("Colada continua", "Continuous caster"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4c4740, 0x716a60], piso: 0x605a54, cielo: 0x3a3733 }, ambiente: [[0.115, 0.095, 0.085], [0.2, 0.19, 0.185]] },
  acceso: { nombre: T("Paso desde los hornos", "Way from the furnaces"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.18, 0.16, 0.14]] },
  mando: { nombre: T("Pupitre de la cadena", "Chain control desk"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x676b6e }, ambiente: [[0.1, 0.095, 0.085], [0.2, 0.2, 0.19]] },
  oficina: { nombre: T("Oficina de colada", "Casting office"), muro: "madera", piso: "vinilo", cielo: "placas", tintes: { muro: [0x6e5a44, 0xa89c86], piso: 0x83796a }, ambiente: [[0.11, 0.1, 0.08], [0.24, 0.23, 0.2]] },
  bombas: { nombre: T("Bombas de agua", "Water pumps"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x4e5a5c, 0x748082], piso: 0x55595b }, ambiente: [[0.07, 0.08, 0.085], [0.14, 0.15, 0.155]] },
  salida: { nombre: T("Paso a las pasarelas", "Way to the walkways"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.075, 0.055], [0.18, 0.15, 0.12]] },
};

// ---------- La planta ----------
z.pinta(0, r(4, 8, 56, 76), s("nave", 0, TECHO)); // foso
z.pinta(0, r(4, 64, 56, 76), s("nave", PL, TECHO)); z.pinta(0, r(4, 40, 56, 51), s("nave", PL, TECHO)); z.pinta(0, r(4, 8, 56, 14), s("nave", PL, TECHO)); // andenes sur, del medio y norte
z.pinta(0, r(25, 77, 35, 85), s("acceso", PL, PL + 3.6)); z.pinta(0, r(28, 76, 32, 77), s("acceso", PL, PL + 3)); z.pinta(0, r(24, 1, 36, 7), s("salida", PL, PL + 4.6)); z.pinta(0, r(27, 7, 33, 8), s("salida", PL, PL + 4));
z.borra(0, r(4, 41, 15, 50)); z.pinta(0, r(5, 42, 14, 49), s("mando", PL, PL + 2.9)); z.pinta(0, r(14, 46, 15, 48), s("mando", PL, PL + 2.3)); z.pinta(0, r(14, 42, 15, 45), s("mando", PL + 0.95, PL + 2.3)); z.pinta(0, r(6, 41, 12, 42), s("mando", PL + 0.95, PL + 2.3)); // pupitre
z.borra(0, r(45, 41, 56, 50)); z.pinta(0, r(46, 42, 55, 49), s("oficina", PL, PL + 2.9)); z.pinta(0, r(45, 46, 46, 48), s("oficina", PL, PL + 2.3)); z.pinta(0, r(45, 42, 46, 45), s("oficina", PL + 0.95, PL + 2.3)); // oficina
for (const zz of [40, 50]) { z.pinta(0, r(4, zz, 15, zz + 1), s("nave", PL, TECHO)); z.pinta(0, r(45, zz, 56, zz + 1), s("nave", PL, TECHO)); }
z.borra(0, r(48, 13, 57, 24)); z.pinta(0, r(49, 14, 56, 23), s("bombas", 0, 3.4)); z.pinta(0, r(48, 18, 49, 20), s("bombas", 0, 2.4)); z.pinta(0, r(48, 8, 56, 14), s("nave", PL, TECHO)); // cuarto de bombas, en el foso
z.pinta(1, r(4, 41, 15, 50), s("nave", PL + 3.5, TECHO)); z.pinta(1, r(45, 41, 56, 50), s("nave", PL + 3.5, TECHO)); z.pinta(1, r(48, 14, 56, 24), s("nave", PL, TECHO)); // (por encima de los cuartos sigue la nave)

n.escaleras = [
  { x: 54.4, z: 58, y0: 0, y1: PL, ancho: 2.4, sube: "s", zona: "nave", maciza: true }, { x: 5.6, z: 58, y0: 0, y1: PL, ancho: 2.4, sube: "s", zona: "nave", maciza: true }, // del foso de las dos cadenas se vuelve al andén de salida
  { x: 9, z: 34, y0: 0, y1: PL, ancho: 2.8, sube: "s", zona: "nave", maciza: true }, { x: 45, z: 34, y0: 0, y1: PL, ancho: 2.8, sube: "s", zona: "nave", maciza: true },
];
n.pasarelas = [
  { x0: 9.4, z0: 56, x1: 50.6, z1: 59, y: PL, zona: "nave", baranda: "eo", patas: true }, // isla entre las dos cadenas
  { x0: 20, z0: 39.1, x1: 28, z1: 40, y: PL, zona: "nave" }, { x0: 32, z0: 39.1, x1: 40, z1: 40, y: PL, zona: "nave" },
];
const b = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1, y: PL, zona: "nave" });
n.barandas = [b(6.8, 64, 10.6, 64), b(49.4, 64, 53.2, 64), b(4, 51, 10.6, 51), b(49.4, 51, 56, 51), b(4, 40, 7.6, 40), b(10.4, 40, 19.8, 40), b(28.2, 40, 31.8, 40), b(40.2, 40, 43.6, 40), b(46.4, 40, 56, 40), b(4, 14, 19.8, 14), b(28.2, 14, 31.8, 14), b(40.2, 14, 47.8, 14), b(48, 14, 48, 24), b(48, 24, 56, 24)];
n.ventanas.push({ eje: "x", en: 14.5, a: 42, b: 45, y0: PL + 0.95, y1: PL + 2.3, zona: "mando", rompe: true }, { eje: "z", en: 41.5, a: 6, b: 12, y0: PL + 0.95, y1: PL + 2.3, zona: "mando", rompe: true }, { eje: "x", en: 45.5, a: 42, b: 45, y0: PL + 0.95, y1: PL + 2.3, zona: "oficina", rompe: true });
n.puertas = [
  { id: "acceso", x: 30, z: 76.5, y: PL, ancho: 4, alto: 3, eje: "x", zona: "acceso", tipo: "carga" }, { id: "mando", x: 14.5, z: 47, y: PL, ancho: 2, alto: 2.3, eje: "z", zona: "mando", rotulo: T("PUPITRE", "CONTROL DESK") },
  { id: "oficina", x: 45.5, z: 47, y: PL, ancho: 2, alto: 2.3, eje: "z", zona: "oficina", rotulo: T("OFICINA", "OFFICE") }, { id: "bombas", x: 48.5, z: 19, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "bombas", rotulo: T("BOMBAS", "PUMPS") },
  { id: "salida", x: 30, z: 7.5, y: PL, ancho: 6, alto: 4, eje: "x", zona: "salida", tipo: "carga", cierre: "guion" },
];
n.gruas = [{ id: "puente", zona: "nave", x0: 5.2, x1: 54.8, z0: 10, z1: 74, y: 14, con: "nunca", cargas: [] }];
// Duchas de enfriado del foso: vapor que sale a ratos de sus rejillas
n.peligros = ([[17, 28], [43, 27.4], [30, 20.6], [30, 33], [22, 54], [38, 60]] as const).map(([x, zz], i) => ({ tipo: "vapor" as const, zona: "nave", x0: x - 0.9, x1: x + 0.9, z0: zz - 0.9, z1: zz + 0.9, y: 0, cada: 4.2 + (i % 3) * 0.6, dura: 1.7 }));

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: "nave", ...q }), caldo = { accent: 0xff7a1e, bateria: true };
// Las artesas que llenan las dos primeras cadenas, donde empieza cada una
m("artesa", 12.6, 61.5, PL, 0, caldo); m("artesa", 47.4, 53.5, PL, 0, caldo);
// Andén de salida
m("cuchara", 8.4, 70, PL, 0.2, { variante: 1, ...caldo }); m("cuchara", 51.4, 70.4, PL, -0.3); m("pacas", 20.4, 70.6, PL, 0.05); m("barricade", 37, 68, PL, 0.1); m("cestaGrafito", 41.6, 73.6, PL, 0); m("barrel", 16, 74.8, PL, 0); m("barrel", 16.8, 74.5, PL, 1); m("pallet", 24, 73.4, PL, 0.2); m("floodlight", 45.4, 74.4, PL, N + 0.4); m("cart", 33.6, 72.8, PL, 1.2);
// Andén del medio
m("pacas", 24, 47.6, PL, 0.04, { variante: 1 }); m("barricade", 34.4, 46.6, PL, -0.08); m("generator", 30, 49.6, PL, 0); m("barrel", 18, 41.4, PL, 0); m("barrel", 18.8, 41.2, PL, 1); m("pallet", 41.4, 49, PL, 0.3); m("cart", 40.6, 42.6, PL, 2); m("rubble", 28.6, 43, PL, 0.6, { blando: true });
// Andén norte
m("cuba", 12.4, 10, PL, 0.02); m("pacas", 42.6, 10.2, PL, 0.04); m("barricade", 24, 11.6, PL, 0.05); m("barricade", 36, 11.6, PL, -0.05); m("barrel", 20, 9, PL, 0); m("barrel", 47, 9.2, PL, 1); m("pallet", 51.4, 10, PL, 0.2);
// Foso grande: los dos tensores, tubería de agua y lo que ha ido cayendo
m("tensor", 24, 36.6, 0, N); m("tensor", 36, 17.4, 0, 0); m("chatarra", 8.6, 20, 0, E); m("chatarra", 14.6, 16.6, 0, 0.1, { variante: 1 }); m("calderoFrio", 45, 24.4, 0, 1.2); m("coches", 6.4, 28.6, 0, E); m("pacas", 30, 27, 0, E); m("cestaGrafito", 13.4, 38, 0, 0); m("barrel", 40.6, 37.6, 0, 0); m("barrel", 41.4, 38.2, 0, 1); m("pallet", 53, 28, 0, 0.2); m("rubble", 26, 24.4, 0, 0.4, { blando: true }); m("rubble", 36.6, 30.6, 0, 1.4, { blando: true }); m("rubble", 19, 17, 0, 2.2, { blando: true }); m("barricade", 16.4, 23, 0, 1.4); m("barricade", 47, 32.6, 0, 0.2);
n.tramos.push({ id: "tubos", x0: 5, z0: 13.6, x1: 47, z1: 13.6, y: 2.6, r: 0.13, n: 3, zona: "nave" });
// Foso de las dos cadenas
m("chatarra", 30, 53, 0, 0.1); m("pacas", 20, 58.4, 0, 0); m("cuba", 41, 57.6, 0, 0.02); m("barrel", 8.4, 53, 0, 0); m("rubble", 50.4, 60, 0, 0.7, { blando: true }); m("rubble", 9.6, 55, 0, 1.7, { blando: true });
const e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = PL, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
e("locker", 25.6, 79, E, "acceso"); e("locker", 25.6, 80.2, E, "acceso"); e("bancos", 34.4, 80, O, "acceso"); e("pallet", 33.6, 84, 0.1, "acceso"); e("extinguisher", 34.7, 78, O, "acceso", PL, { blando: true });
e("mesaMando", 8.4, 42.56, 0, "mando"); e("silla", 8.6, 44.2, N, "mando"); e("rack", 5.7, 46, E, "mando"); e("archivador", 13.6, 45.4, O, "mando"); e("bin", 13.4, 48.5, 0, "mando"); e("armario", 7.6, 48.5, N, "mando", PL, { variante: 1 });
e("puesto", 53.4, 43, 0, "oficina"); e("silla", 53.3, 44.4, N, "oficina"); e("cabina", 54.98, 46.4, O, "oficina"); e("mesaComer", 49.4, 46, 0.2, "oficina"); e("vending", 51.6, 48.5, N, "oficina", PL, { bateria: true }); e("archivador", 47, 48.5, N, "oficina"); e("archivador", 47.6, 48.5, N, "oficina", PL, { variante: 1 }); e("plant", 46.6, 42.6, 0, "oficina"); e("mirador", 49.4, 42.03, 0, "oficina", PL + 0.3, { accent: 0xff8a2a, bateria: true });
e("bomba", 53.4, 16, O, "bombas", 0); e("tanque", 54.9, 21.8, O, "bombas", 0); e("armario", 49.6, 15, E, "bombas", 0, { variante: 1 });
e("barrel", 25, 2, 0, "salida"); e("barrel", 25.8, 1.8, 1, "salida"); e("pallet", 34.8, 2.4, 0.2, "salida");

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = "nave", estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("PUPITRE", "CONTROL DESK", 15.04, PL + 2.75, 47, "e", 2, 0.42); l("OFICINA", "OFFICE", 44.96, PL + 2.75, 47, "o", 2, 0.42); l("BOMBAS", "PUMPS", 47.96, 2.85, 19, "o", 1.8, 0.42); l("PASARELAS", "WALKWAYS", 30, PL + 5, 8.04, "s", 6, 0.9, "nave", "letras");
l("CADENA 1", "CHAIN 1", 30, 2.6, 63.96, "n", 4, 0.8, "nave", "letras"); l("PISAR SOLO MOLDES OSCUROS", "STEP ON DARK MOULDS ONLY", 24, PL + 2.6, 75.96, "n", 3.6, 0.7, "nave", "aviso"); l("PISAR SOLO MOLDES OSCUROS", "STEP ON DARK MOULDS ONLY", 36, PL + 2.6, 75.96, "n", 3.6, 0.7, "nave", "aviso"); l("TENSOR 1", "TENSIONER 1", 24, 2.6, 39.96, "n", 2.2, 0.5, "nave", "aviso"); l("TENSOR 2", "TENSIONER 2", 36, 2.9, 14.04, "s", 2.2, 0.5, "nave", "aviso");
const raya = (y: number, color: number, ...puntos: [number, number][]) => ({ puntos, y, color, ancho: 0.14, zona: "nave" });
n.rayas = [
  ...[[64.35, 11, 49], [50.65, 11, 49]].map(([zz, x0, x1]) => ({ ...raya(PL, 0xe0901c, [x0, zz], [x1, zz]), ancho: 0.24 })), ...[[20, 28], [32, 40]].map(([x0, x1]) => ({ ...raya(PL, 0xe0901c, [x0, 40.35], [x1, 40.35]), ancho: 0.24 })), ...[[20, 28], [32, 40]].map(([x0, x1]) => ({ ...raya(PL, 0xe0901c, [x0, 13.65], [x1, 13.65]), ancho: 0.24 })),
  raya(PL, 0xc9a23a, [30, 49], [30, 45], [16.6, 45], [16.6, 47]), raya(PL, 0xc9a23a, [16.6, 45], [16.6, 41.8], [9, 41.8 - 1.2]), raya(0, 0xc9a23a, [9, 33.4], [9, 31], [24, 31], [24, 35.2]), raya(0, 0xc9a23a, [24, 31], [32.6, 31], [32.6, 20], [36, 20], [36, 18.8]), raya(PL, 0x3f8f6a, [30.4, 45], [43.6, 45], [43.6, 47]),
];
n.manchas = [[30, 68, 4, 2.4, PL], [14, 67, 3, 2, PL], [46, 66.4, 3, 2, PL], [36, 44, 3, 2, PL], [21, 44.4, 3, 2, PL], [30, 11, 4, 2, PL], [24, 20, 5, 3, 0], [36, 26, 5, 3, 0], [12, 30, 3, 3, 0], [48, 37, 3, 2, 0], [28, 60, 5, 3, 0], [14, 54, 4, 3, 0], [45, 54, 4, 3, 0]].map(([x, zz, w, d, y], i) => ({ tipo: (["scorch", "stain", "puddle", "crack"] as const)[i % 4], x, z: zz, w, d, y, giro: i * 0.7, zona: "nave" }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), foco = (x: number, y: number, zz: number, k: number, de: Lampara["de"], color = FOCO, alcance = 24) => L({ tipo: "flood", x, y, z: zz, zona: "nave", color, k, de, oculta: true, alcance });
for (const x of [12, 30, 48]) for (const zz of [11, 28, 45, 58, 70]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 3, zona: "nave", color: zz === 28 ? SODIO : FOCO, k: zz === 28 ? 9 : 17, de: S, alcance: 27 });
foco(12.6, PL + 1.4, 61.5, 5, S, HORNO, 15); foco(47.4, PL + 1.4, 53.5, 5, S, HORNO, 15); for (const x of [20, 29]) foco(x, PL + 1, 61.5, 1.8, S, HORNO, 9); for (const x of [40, 31]) foco(x, PL + 1, 53.5, 1.8, S, HORNO, 9); foco(8.4, PL + 4, 70, 2.6, S, HORNO, 12);
for (const x of [24, 36]) for (const zz of [19, 27, 35]) foco(x, PL + 1.4, zz, 2.6, EM, HORNO, 11); for (const x of [24, 36]) for (const zz of [19, 33]) foco(x, 10, zz, 24, "corriente", FOCO, 24); // (el caldo parado de la grande; en marcha, blanco)
foco(30, 2.4, 57.4, 2.2, S, SODIO, 14); foco(14, 2.6, 57.4, 1.6, S, SODIO, 12); foco(46, 2.6, 55, 1.6, S, SODIO, 12);
const farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, de: Lampara["de"] = S, zona = "nave") => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de });
for (const x of [14, 24, 36, 46.6]) farol(x, 3, 39.95, N, SODIO, 1.5); for (const x of [10, 24, 36, 45]) farol(x, 3, 14.05, 0, x === 36 ? VERDE : SODIO, 1.5); farol(4.05, 3, 24, E, SODIO, 1.4); farol(55.95, 3, 30, O, SODIO, 1.4); farol(47.95, 2.7, 20.6, O, SODIO, 1.3); farol(15.05, PL + 2.6, 48.6, E, SODIO, 1.2); farol(44.95, PL + 2.6, 48.6, O, SODIO, 1.2); farol(26, PL + 3.4, 8.05, 0, ROJA, 1.5, EM); farol(34, PL + 3.4, 8.05, 0, ROJA, 1.5, EM); farol(26, PL + 3.4, 8.05, 0, VERDE, 1.6, "corriente"); farol(34, PL + 3.4, 8.05, 0, VERDE, 1.6, "corriente");
for (const zz of [79, 83]) L({ tipo: "tubes", x: 30, y: PL + 3.6, z: zz, zona: "acceso", color: PAPEL, k: 0.8, de: S }); L({ tipo: "louver", x: 9.5, y: PL + 2.9, z: 45.5, zona: "mando", color: PAPEL, k: 0.8, de: S }); L({ tipo: "louver", x: 49, y: PL + 2.9, z: 45, zona: "oficina", color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 53, y: PL + 2.9, z: 46.4, zona: "oficina", color: PAPEL, k: 0.7, de: S }); L({ tipo: "cage", x: 52.4, y: 3.4, z: 18.4, cuelga: 0.5, zona: "bombas", color: SODIO, k: 1, de: S });
for (const x of [27, 33]) L({ tipo: "bell", x, y: PL + 4.6, z: 4, cuelga: 0.6, zona: "salida", color: SODIO, k: 1.5, de: S });

// ---------- Lo que se hace ----------
const suelta = (i: number) => ({ usar: T("Soltar el tensor atascado", "Free the jammed tensioner"), al: [{ hacer: "marca" as const, id: `tensor${i}` }, { hacer: "sonido" as const, id: "golpe" as const }, { hacer: "encuentro" as const, id: `foso${i}` }], forma: "palanca" as const, radio: 1.9 }), TENSORES = ["tensor1", "tensor2"];
n.aparatos = [
  { id: "tensor1", x: 24, y: 1.35, z: 35.96, mira: "n", zona: "nave", ...suelta(1) }, { id: "tensor2", x: 36, y: 1.35, z: 18.04, mira: "s", zona: "nave", ...suelta(2) },
  { id: "arranque", x: 11.4, y: PL + 0.52, z: 42.02, mira: "s", zona: "mando", usar: T("Arrancar la cadena grande", "Start the main chain"), falta: T("Cadena atascada: suelta los dos tensores del foso", "Chain jammed: free both tensioners in the pit"), necesita: TENSORES, al: [{ hacer: "corriente" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "cumple", tipo: "destroy" }, { hacer: "paso", id: "cruza2" }, { hacer: "encuentro", id: "moldes" }], forma: "palanca", radio: 1.9 },
  { id: "cabina", x: 55, y: PL + 1.35, z: 46.4, mira: "o", zona: "oficina", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 55.98, y: 1.5, z: 36, mira: "o", zona: "nave", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: PL + 1.5, z: 10, mira: "e", zona: "nave", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "bombas", x: 55.2, z: 18.4, giro: O, zona: "bombas" }, { id: "foso", x: 30, z: 56, giro: 0, zona: "nave" }, { id: "mando", x: 12.4, z: 44.4, y: PL, giro: O, zona: "mando" }];
n.pasos = [
  { id: "cruza", texto: T("Cruza las dos cadenas: pisa solo los moldes oscuros", "Cross both chains: only step on the dark moulds"), en: [30, PL + 1.4, 48] },
  { id: "baja", texto: T("Baja al foso y suelta los dos tensores", "Go down to the pit and free both tensioners"), en: [24, 1.4, 35.2], cuenta: TENSORES, metas: [["tensor1", [24, 1.4, 35.2]], ["tensor2", [36, 1.4, 18.8]]] },
  { id: "arranca", texto: T("Arranca la cadena desde el pupitre", "Start the chain from the control desk"), en: [11.4, PL + 1.4, 42.7] }, { id: "cruza2", texto: T("Cruza sobre los moldes en marcha y despeja el otro lado", "Cross on the moving moulds and clear the far side"), en: [30, PL + 1.4, 10.6] }, { id: "salir", texto: T("Sal hacia las pasarelas", "Leave for the walkways"), en: [30, PL + 1.4, 3.8], salida: true },
];
n.juntos = [{ necesita: TENSORES, al: [{ hacer: "paso", id: "arranca" }] }, { necesita: ["limpio:moldes", "limpio:norte"], al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "alarma" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "salir" }] }];
n.encuentros = [
  { id: "sur", zona: "nave", puesto: true, tropa: [{ tipo: "cyberpistol", x: 27, z: 67, y: PL, mira: "n", ronda: [14, 67] }, { tipo: "cyberblade", x: 45, z: 69, y: PL, mira: "o" }] }, { id: "isla", zona: "nave", puesto: true, tropa: [{ tipo: "cyberpistol", x: 36, z: 57.4, y: PL, mira: "s", ronda: [20, 57.4] }] },
  { id: "medio", zona: "nave", puesto: true, tropa: [{ tipo: "cyberrifle", x: 27, z: 49.8, y: PL, mira: "s" }, { tipo: "cybershotgun", x: 38, z: 45, y: PL, mira: "s" }, { tipo: "cyberpistol", x: 18.6, z: 48.6, y: PL, mira: "s", ronda: [18.6, 43.4] }] }, { id: "mando", zona: "mando", puesto: true, tropa: [{ tipo: "cybershock", x: 9.6, z: 46.4, y: PL, mira: "e" }] },
  { id: "foso", zona: "nave", puesto: true, tropa: [{ tipo: "cyberaxe", x: 20.4, z: 32, mira: "o" }, { tipo: "spider", x: 33, z: 24, mira: "s" }, { tipo: "cyberpistol", x: 44, z: 20, mira: "o", ronda: [38.6, 20.6] }] }, { id: "bajo", zona: "nave", puesto: true, tropa: [{ tipo: "roller", x: 25, z: 60, mira: "e" }, { tipo: "cyberblade", x: 36, z: 55, mira: "o" }] },
  { id: "foso1", zona: "nave", tropa: [{ tipo: "cybershotgun", x: 12, z: 30, tras: 1 }, { tipo: "hound", x: 41, z: 34, tras: 2.5 }] }, { id: "foso2", zona: "nave", tropa: [{ tipo: "cyberblade", x: 28.6, z: 16, tras: 1 }, { tipo: "cyberpistol", x: 45.6, z: 29, tras: 2.5 }] },
  { id: "moldes", zona: "nave", tropa: [{ tipo: "cyberrifle", x: 24, z: 10, y: PL, tras: 1 }, { tipo: "cyberpistol", x: 36.4, z: 9.6, y: PL, tras: 2 }, { tipo: "cyberblade", x: 30, z: 10, y: PL, tras: 6 }] },
  { id: "norte", zona: "nave", tropa: [{ tipo: "cyberbreacher", x: 30, z: 9.4, y: PL }, { tipo: "cybershotgun", x: 18, z: 11.6, y: PL, tras: 1.5 }, { tipo: "cybercaptain", x: 39.4, z: 9.4, y: PL, tras: 4 }] },
];
n.disparadores = [
  { id: "inicio", x0: 25, z0: 77, x1: 35, z1: 85, y0: 3, al: [{ hacer: "paso", id: "cruza" }] }, { id: "medio", x0: 4, z0: 40, x1: 56, z1: 50.8, y0: 3, al: [{ hacer: "paso", id: "baja" }] },
  { id: "norte", x0: 18, z0: 8, x1: 42, z1: 26, y0: 3, necesita: ["corriente"], al: [{ hacer: "encuentro", id: "norte" }] }, { id: "salida", x0: 24, z0: 1, x1: 36, z1: 5.6, y0: 3, necesita: ["limpio:norte"], al: [{ hacer: "ganar" }] },
];
export const E2N3: Nivel = z.acaba();
