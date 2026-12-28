// Etapa 2 · Nivel 9. Almacén automático de bobinas. Un laberinto de bobinas de veinte toneladas que el puente reordena con gente dentro:
// las tres marcadas son las puertas (al llevárselas queda el hueco) y, detrás de quien pasa, el puente tapa ese hueco con otra y abre
// uno distinto, así que nunca se queda nada encerrado, pero se vuelve por otro sitio. Al final los pasillos se van cerrando.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Carga, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, HORNO = 0xff7a30;
const TECHO = 13.5, CA = 3.4;

const z = new Lienzo(68, 79, 1, "e2-l9", {
  inicio: { x: 30, z: 76.4, mira: "n" }, niebla: { color: 0x20242a, cerca: 36, lejos: 130 }, foco: [30, 40], alturas: [0, CA], contrarreloj: 440, nombre: T("Almacén de bobinas", "Coil store"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  almacen: { nombre: T("Almacén de bobinas", "Coil store"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x44525c, 0x7d878a], piso: 0x65676a, cielo: 0x383c40 }, ambiente: [[0.115, 0.12, 0.13], [0.22, 0.23, 0.245]] },
  acceso: { nombre: T("Apeadero de bobinas", "Coil halt"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.19, 0.17, 0.145]] },
  oficina: { nombre: T("Oficina de expediciones", "Dispatch office"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x56685e, 0xb2b1a0], piso: 0x857d6c }, ambiente: [[0.12, 0.11, 0.09], [0.25, 0.24, 0.21]] },
  cabina: { nombre: T("Pupitre del puente", "Crane desk"), muro: "chapa", piso: "chapa", cielo: "placas", tintes: { muro: [0x8a6a2c, 0x9c9484], piso: 0x5b5f61 }, ambiente: [[0.1, 0.1, 0.095], [0.21, 0.21, 0.2]] },
  salida: { nombre: T("Paso al horno alto", "Way to the blast furnace"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.115, 0.075, 0.05], [0.2, 0.15, 0.11]] },
};

// ---------- La planta ----------
z.pinta(0, r(4, 8, 56, 69), s("almacen", 0, TECHO)); z.pinta(0, r(25, 70, 35, 78), s("acceso", 0, 4)); z.pinta(0, r(28, 69, 32, 70), s("acceso", 0, 3.2));
z.pinta(0, r(57, 57, 67, 68), s("oficina", 0, 3)); z.pinta(0, r(56, 64, 57, 66), s("oficina", 0, 2.4)); z.pinta(0, r(56, 58, 57, 62), s("oficina", 0.95, 2.4));
z.pinta(0, r(57, 43, 66, 53), s("cabina", CA, CA + 2.9)); z.pinta(0, r(56, 43, 57, 45), s("cabina", CA, CA + 2.4)); z.pinta(0, r(56, 46, 57, 52), s("cabina", CA + 0.95, CA + 2.5));
z.pinta(0, r(24, 1, 36, 7), s("salida", 0, 5)); z.pinta(0, r(27, 7, 33, 8), s("salida", 0, 4.4));

const AL = "almacen";
n.escaleras = [{ x: 53.2, z: 51.4, y0: 0, y1: CA, ancho: 2, sube: "n", zona: AL }];
n.pasarelas = [{ x0: 52, z0: 43, x1: 56, z1: 46.3, y: CA, zona: AL, baranda: "on", patas: true }];
n.ventanas = [{ eje: "x", en: 56.5, a: 58, b: 62, y0: 0.95, y1: 2.4, zona: "oficina", rompe: true }, { eje: "x", en: 56.5, a: 46, b: 52, y0: CA + 0.95, y1: CA + 2.5, zona: "cabina", rompe: true }];
n.puertas = [
  { id: "acceso", x: 30, z: 69.5, y: 0, ancho: 4, alto: 3.2, eje: "x", zona: "acceso", tipo: "carga" }, { id: "oficina", x: 56.5, z: 65, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "oficina", rotulo: T("EXPEDICIONES", "DISPATCH") },
  { id: "cabina", x: 56.5, z: 44, y: CA, ancho: 2, alto: 2.4, eje: "z", zona: "cabina", rotulo: T("PUPITRE", "CRANE DESK") }, { id: "salida", x: 30, z: 7.5, y: 0, ancho: 6, alto: 4.4, eje: "x", zona: "salida", tipo: "carga", cierre: "guion", rotulo: T("HORNO ALTO", "BLAST FURNACE") },
];

// ---------- Bobinas ----------
/** De una bobina a la siguiente en una fila que cruza la nave: veintitrés de muro a muro. */
const PASO = 52 / 23, X = (i: number) => 4 + PASO * (i + 0.5), FILAS = [56, 42.4, 27.4] as const;
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: AL, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
const bob = (x: number, zz: number, giro = 0, y = 0) => m("bobinaAcero", x, zz, y, giro);
/** Huecos de cada fila: el de la marcada y el de la que luego lo tapa. */
const HUECO = [[4, 19], [17, 2], [7, 15]] as const, enHueco = (f: number, i: number) => HUECO[f].includes(i as never);
FILAS.forEach((zz, f) => { for (let i = 0; i < 23; i++) { if (!enHueco(f, i)) bob(X(i), zz, ((i * 5 + f) % 7) * 0.012 - 0.03); if (i < 22 && !(f === 1 && i > 19) && !enHueco(f, i) && !enHueco(f, i + 1) && (i * 7 + f * 3) % 5 < 3) bob(X(i) + PASO / 2, zz, 0, 1.72); } }); // (segunda altura, a medias)
/** Tabique de bobinas a lo largo de z. */
const tab = (x: number, zz: readonly number[], doble: readonly number[] = []) => { for (const q of zz) bob(x, q, E); for (const q of doble) bob(x, q, E, 1.72); };
tab(23, [45.4, 47.7, 50], [46.55, 48.85]); tab(35.6, [48.2, 50.5, 52.8], [49.35, 51.65]); // segunda calle
tab(37, [30.4, 32.7, 35], [31.55, 33.85]); tab(27.6, [34.6, 36.9, 39.2], [35.75, 38.05]); tab(12.6, [30.4, 32.7], [31.55]); // tercera
bob(6.6, 47.4); bob(8.8, 47.4); bob(7.7, 47.4, 0, 1.72); // (el nicho del cofre, que cierra la que se mueve desde el pupitre)
// Anillo del final: cuatro huecos, y el puente va tapando tres
const C0 = [30, 17.4] as const, ANI = { n: 11.8, s: 23, o: 23.3, e: 36.7 };
for (const zz of [ANI.n, ANI.s]) for (const d of [-4.52, -2.26, 2.26, 4.52]) bob(C0[0] + d, zz); for (const x of [ANI.o, ANI.e]) for (const d of [-3.4, 3.4]) bob(x, C0[1] + d, E); for (const zz of [ANI.n, ANI.s]) for (const d of [-3.39, 3.39]) bob(C0[0] + d, zz, 0, 1.72);
for (const [x, zz] of [[44.6, 22], [46.9, 22], [12, 15], [14.3, 15], [45, 12.6]]) bob(x, zz); bob(45.75, 22, 0, 1.72); bob(13.15, 15, 0, 1.72);
// Primera calle: pilas sueltas al llegar
for (const [x, zz, g] of [[20, 63.6, 0], [22.3, 63.6, 0], [40, 62.4, 0], [42.3, 62.4, 0], [8.4, 61.6, E], [49.6, 60.4, E]] as const) bob(x, zz, g); bob(21.15, 63.6, 0, 1.72); bob(41.15, 62.4, 0, 1.72);
const carga = (id: string, x: number, zz: number, al: Carga["sitios"][number][], variante: 0 | 1 = 0, giro = 0): Carga => ({ id, w: giro ? 1.8 : 2.1, h: 2.13, d: giro ? 2.1 : 1.8, piezas: [{ id: "bobinaAcero", x: 0, z: 0, zona: AL, variante, giro, ...(variante ? { bateria: true, accent: 0xff8a2a } : {}) }], sitios: [{ en: [x, 0, zz] }, ...al] });
const saca = (i: number, x: number): Carga => carga(`marcada${i + 1}`, X(HUECO[i][0]), FILAS[i], [{ con: `pide${i + 1}`, en: [x, 0, 9.6], al: [{ hacer: "marca", id: `fuera${i + 1}` }] }], 1), tapa = (i: number): Carga => carga(`tapa${i + 1}`, X(HUECO[i][1]), FILAS[i], [{ con: `cruza${i + 1}`, en: [X(HUECO[i][0]), 0, FILAS[i]] }]);
n.gruas = [{ id: "puente", zona: AL, x0: 5, x1: 55, z0: 9.6, z1: 58.1, y: 10.8, v: 13, cargas: [
  saca(0, 8), saca(1, 11), saca(2, 50), tapa(0), tapa(1), tapa(2),
  carga("nicho", 9.3, 45.3, [{ con: "nicho", en: [29.4, 0, 53.4] }], 0, E),
  carga("cierraS", 45.2, 25, [{ con: "aprieta1", en: [C0[0], 0, ANI.s] }]), carga("cierraO", 7, 22.4, [{ con: "aprieta2", en: [ANI.o, 0, C0[1]] }], 0, E), carga("cierraE", 53, 17, [{ con: "aprieta3", en: [ANI.e, 0, C0[1]] }], 0, E),
] }];

// ---------- Muebles ----------
// La botonera de cada marcada, a su lado, y lo que hay en las calles
const BOT = [[X(5) + 0.2, FILAS[0] + 1.7], [X(18) + 0.2, FILAS[1] + 1.7], [X(8) + 0.2, FILAS[2] + 1.7]] as const; for (const [x, zz] of BOT) m("botonera", x, zz, 0, 0, { bateria: true });
m("barricade", 14.6, 65, 0, 0.1); m("barricade", 33.4, 60.4, 0, 0.05); m("pale", 26.8, 66.6, 0, 0.1); m("transpaleta", 36, 66.4, 0, 0.6); m("barrel", 6, 66.4, 0, 0); m("barrel", 6.8, 67, 0, 1); m("locker", 44.4, 68.5, 0, N); m("locker", 45.4, 68.5, 0, N); m("mesaEmpalme", 12, 68.4, 0, N); m("extinguisher", 34.4, 68.7, 0, N, { blando: true }); m("cuadro", 17, 68.6, 0, N);
m("barricade", 17.4, 51.4, 0, 1.5); m("barricade", 29, 46.6, 0, 0.1); m("pallet", 13, 53.4, 0, 0.2); m("barricade", 42, 49, 0, 1.6); m("pale", 48.6, 53.2, 0, 0); m("barrel", 26, 53.6, 0, 0); m("compresor", 47.6, 45.6, 0, 0); m("cajas", 4.9, 52, 0, E);
m("barricade", 43.4, 36, 0, 0.1); m("barricade", 32.4, 32, 0, 1.5); m("pallet", 50.6, 30.6, 0, 0.4); m("generator", 54.8, 35.6, 0, O); m("barrel", 49, 40, 0, 0); m("barricade", 20, 35.4, 0, 0.05); m("pale", 7.6, 39.6, 0, 0.1, { variante: 1 }); m("tanque", 5.2, 34.4, 0, 0); m("cart", 16.6, 39.8, 0, 1.2);
m("mesaMando", C0[0], C0[1] - 0.6, 0, 0); m("barricade", 27, 20.2, 0, 0.1); m("barricade", 33, 20.2, 0, -0.1); m("barricade", 26.4, 14.6, 0, 0.2); m("barricade", 33.6, 14.6, 0, -0.2); m("barricade", 18.4, 19.6, 0, 1.5); m("barricade", 41.4, 17, 0, 1.6); m("barrel", 19, 10.4, 0, 0); m("pallet", 40, 25, 0, 0.1); m("cuadro", 18.4, 8.3, 0, 0); m("floodlight", 6.4, 11.4, 0, 0.8); m("floodlight", 53.6, 11.4, 0, -0.8);
e("barrel", 26, 77, 0, "acceso"); e("pallet", 33.6, 76.4, 0.2, "acceso"); e("bancos", 25.6, 73, E, "acceso"); e("bobina", 33.6, 72, 0, "acceso"); e("extinguisher", 34.7, 74.4, O, "acceso", 0, { blando: true });
e("cabina", 66.98, 62.4, O, "oficina"); e("mostrador", 60.4, 61.4, E, "oficina"); e("silla", 61.8, 61.2, O, "oficina"); e("puesto", 64.4, 66.6, N, "oficina"); e("archivador", 62, 57.5, 0, "oficina"); e("archivador", 62.6, 57.5, 0, "oficina", 0, { variante: 1 }); e("archivador", 63.2, 57.5, 0, "oficina"); e("vending", 60.6, 67.4, N, "oficina", 0, { bateria: true }); e("bancos", 58, 67.4, N, "oficina"); e("plant", 66.3, 57.7, 0, "oficina"); e("bin", 66.4, 65, 0, "oficina"); e("estanteria", 66, 59.4, O, "oficina");
e("mesaMando", 57.6, 48, E, "cabina", CA); e("silla", 59.3, 48.4, O, "cabina", CA); e("rack", 65.4, 45.4, O, "cabina", CA); e("rack", 65.4, 46.4, O, "cabina", CA); e("locker", 60, 52.5, N, "cabina", CA); e("archivador", 63, 52.4, N, "cabina", CA); e("mesaComer", 62, 48.6, 0.1, "cabina", CA);
e("pale", 25.4, 2.4, 0, "salida"); e("barrel", 35, 2, 0, "salida"); e("calderoFrio", 26.6, 5, 0.3, "salida");

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = AL, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("ALMACÉN AUTOMÁTICO", "AUTOMATED STORE", 30, 8.6, 68.96, "n", 13, 1.4, AL, "letras"); l("EL PUENTE NO TE VE", "THE CRANE CAN'T SEE YOU", 24.4, 2.9, 68.96, "n", 3.2, 0.62, AL, "aviso"); l("SIRENA: SAL DE LA MARCA", "SIREN: LEAVE THE MARK", 36.4, 2.9, 68.96, "n", 3.4, 0.62, AL, "aviso"); l("EXPEDICIONES", "DISPATCH", 55.96, 2.95, 65, "o", 2.4, 0.42); l("PUPITRE", "CRANE DESK", 55.96, CA + 2.95, 44, "o", 2.2, 0.42); l("HORNO ALTO", "BLAST FURNACE", 30, 6, 8.04, "s", 8, 1.1, AL, "letras");
l("NICHO", "BAY", 57.04, CA + 2.7, 48, "e", 1.2, 0.3, "cabina"); (["1", "2", "3"] as const).forEach((q, i) => l(`CALLE ${q}`, `AISLE ${q}`, 4.04, 5.6, [62, 49, 35][i], "e", 4.6, 1.1, AL, "letras")); l("CALLE 4", "AISLE 4", 4.04, 5.6, 17, "e", 4.6, 1.1, AL, "letras");
const marco = (x: number, zz: number, w = 2.3, d = 2) => ({ puntos: [[x - w / 2, zz - d / 2], [x + w / 2, zz - d / 2], [x + w / 2, zz + d / 2], [x - w / 2, zz + d / 2], [x - w / 2, zz - d / 2]] as [number, number][], y: 0, color: 0xe0901c, ancho: 0.1, zona: AL });
n.rayas = [...HUECO.flatMap((h, f) => h.map((i) => marco(X(i), FILAS[f]))), marco(C0[0], ANI.s), marco(ANI.o, C0[1], 2, 2.3), marco(ANI.e, C0[1], 2, 2.3), ...[8, 11, 50].map((x) => marco(x, 9.6)),
  { puntos: [[30, 68], [30, 61.6], [17, 58.6], [BOT[0][0], 58.6]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: AL }, { puntos: [[X(4), 54], [X(4), 52], [20, 52.6], [25.4, 52.6], [32, 46], [38, 45.6], [BOT[1][0], 45]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: AL }, { puntos: [[X(17), 40], [40, 38], [34, 37.6], [30.4, 32], [24.6, 31.4], [BOT[2][0], 30]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: AL }, { puntos: [[X(7), 25.4], [30, 25.4], [30, 19]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: AL }];
n.manchas = [[30, 64, 5, 3], [14, 62, 4, 3], [46, 65, 4, 3], [18, 48, 4, 3], [40, 51, 4, 3], [50, 48, 4, 3], [44, 32, 4, 3], [32, 36, 4, 3], [18, 31, 4, 3], [8, 36, 3, 3], [30, 20, 5, 4], [20, 24, 4, 3], [42, 14, 4, 3], [12, 20, 4, 3]].map(([x, zz, w, d], i) => ({ tipo: (["stain", "scorch", "crack", "stain"] as const)[i % 4], x, z: zz, w, d, y: 0, giro: i * 0.8, zona: AL }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = AL) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S }), foco = (x: number, y: number, zz: number, color: number, k: number, alcance: number, zona = AL) => L({ tipo: "flood", x, y, z: zz, zona, color, k, de: S, oculta: true, alcance });
for (const zz of [63, 49, 34.6, 18]) for (const x of [12, 30, 48]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 1.5, zona: AL, color: zz === 34.6 || x === 30 ? SODIO : FOCO, k: 48, de: S, alcance: 28 });
for (const [x, zz] of BOT) foco(x - 1.6, 3.4, zz + 1, HORNO, 2.6, 8); foco(30, 3.4, 17, SODIO, 3, 10); foco(30, 4, 10, HORNO, 3, 11);
for (const zz of [60, 48, 34, 18]) farol(4.05, 3.2, zz, E, SODIO, 1.4); for (const zz of [36, 20]) farol(55.95, 3.2, zz, O, SODIO, 1.4); farol(55.95, 2.9, 63, O, VERDE, 1.4); farol(55.95, CA + 2.8, 45.6, O, VERDE, 1.4); farol(26.4, 3.4, 8.05, 0, ROJA, 1.6); farol(33.6, 3.4, 8.05, 0, ROJA, 1.6); for (const x of [14, 46]) farol(x, 3, 8.05, 0, SODIO, 1.4); farol(26.6, 3.4, 68.95, N, SODIO, 1.4); farol(33.4, 3.4, 68.95, N, SODIO, 1.4);
L({ tipo: "tubes", x: 30, y: 4, z: 74, zona: "acceso", color: PAPEL, k: 1, de: S }); for (const [x, zz] of [[59.6, 60], [64.4, 60], [62, 65.4]] as const) L({ tipo: "louver", x, y: 3, z: zz, zona: "oficina", color: PAPEL, k: 0.85, de: S }); for (const zz of [45.6, 50.4]) L({ tipo: "louver", x: 61.4, y: CA + 2.9, z: zz, zona: "cabina", color: PAPEL, k: 0.75, de: S }); for (const x of [27, 33]) L({ tipo: "bell", x, y: 5, z: 4, cuelga: 0.6, zona: "salida", color: HORNO, k: 1.6, de: S });

// ---------- Lo que se hace ----------
const pide = (i: number, oleada: string) => ({ id: `pide${i + 1}`, x: BOT[i][0], y: 1.3, z: BOT[i][1] + 0.12, mira: "s" as const, zona: AL, usar: T(`Expedir la bobina ${i + 1}: el puente se la lleva`, `Dispatch coil ${i + 1}: the crane takes it away`), al: [{ hacer: "marca" as const, id: `pide${i + 1}` }, { hacer: "sonido" as const, id: "alarma" as const }, { hacer: "encuentro" as const, id: oleada }], forma: "nada" as const, radio: 1.7 });
n.aparatos = [
  pide(0, "acuden1"), pide(1, "acuden2"), pide(2, "acuden3"),
  { id: "nicho", x: 57.86, y: CA + 1.15, z: 48, mira: "e", zona: "cabina", usar: T("Apartar la bobina del nicho", "Move the coil off the bay"), al: [{ hacer: "marca", id: "nicho" }, { hacer: "sonido", id: "cerrojo" }], forma: "palanca", radio: 1.7 },
  { id: "expide", x: C0[0], y: 1.15, z: C0[1] - 0.24, mira: "s", zona: AL, usar: T("Cerrar la expedición", "Close the dispatch"), al: [{ hacer: "marca", id: "expide" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "salir" }, { hacer: "encuentro", id: "asalto1" }, { hacer: "marca", id: "aprieta1" }, { hacer: "tras", s: 13, al: [{ hacer: "marca", id: "aprieta2" }, { hacer: "encuentro", id: "asalto2" }] }, { hacer: "tras", s: 27, al: [{ hacer: "marca", id: "aprieta3" }, { hacer: "encuentro", id: "asalto3" }] }, { hacer: "tras", s: 42, al: [{ hacer: "abrir", puerta: "salida" }, { hacer: "marca", id: "llega" }, { hacer: "sonido", id: "golpe" }, { hacer: "cumple", tipo: "survive" }] }], forma: "terminal", radio: 1.8 },
  { id: "cabina", x: 67, y: 1.35, z: 62.4, mira: "o", zona: "oficina", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 61.4, y: CA + 1.5, z: 43.02, mira: "s", zona: "cabina", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: 1.5, z: 32, mira: "e", zona: AL, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 22, y: 1.5, z: 8.02, mira: "s", zona: AL, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "llegada", x: 54.8, z: 67.6, giro: O, zona: AL }, { id: "nicho", x: 5, z: 45.2, giro: E, zona: AL }, { id: "calle3", x: 54.8, z: 31.4, giro: O, zona: AL }, { id: "calle4", x: 5, z: 12.6, giro: E, zona: AL }];
n.pasos = [
  { id: "calle1", texto: T("Busca la bobina 1 y expídela: es la puerta", "Find coil 1 and dispatch it: it is the door"), espera: T("Aguanta mientras el puente se lleva la bobina 1", "Hold on while the crane takes coil 1"), en: [X(4), 1.4, 58.6], metas: [["pide1", [BOT[0][0], 1.4, 58.6]], ["cruza1", [X(4), 1.4, 53], "fuera1"]] },
  { id: "calle2", texto: T("Pasa por el hueco y expide la bobina 2", "Go through the gap and dispatch coil 2"), espera: T("Aguanta mientras el puente se lleva la bobina 2", "Hold on while the crane takes coil 2"), en: [X(17), 1.4, 45], metas: [["pide2", [BOT[1][0], 1.4, 45]], ["cruza2", [X(17), 1.4, 39.6], "fuera2"]] },
  { id: "calle3", texto: T("Sigue por el hueco y expide la bobina 3", "Carry on through and dispatch coil 3"), espera: T("Aguanta mientras el puente se lleva la bobina 3", "Hold on while the crane takes coil 3"), en: [X(7), 1.4, 30], metas: [["pide3", [BOT[2][0], 1.4, 30]], ["cruza3", [X(7), 1.4, 24.6], "fuera3"]] },
  { id: "expide", texto: T("Cierra la expedición en el pupitre del centro", "Close the dispatch at the centre desk"), en: [30, 1.4, 18.4] },
  { id: "salir", texto: T("Sal hacia el horno alto", "Leave for the blast furnace"), espera: T("Aguanta: el puente está cerrando los pasillos", "Hold out: the crane is closing the aisles"), en: [30, 1.4, 15.4], metas: [["fuera", [30, 1.4, 4], "llega"]], salida: true },
];
n.encuentros = [
  { id: "calle1", zona: AL, puesto: true, tropa: [{ tipo: "cyberpistol", x: 24, z: 60, mira: "s" }, { tipo: "cyberrifle", x: 46.4, z: 63.6, mira: "o", ronda: [46.4, 59] }, { tipo: "cyberblade", x: 11, z: 65, mira: "e" }] }, { id: "acuden1", zona: AL, tropa: [{ tipo: "drone", x: 40, z: 59, tras: 1.5 }, { tipo: "cybershotgun", x: 44, z: 66.4, tras: 3 }] },
  { id: "calle2", zona: AL, puesto: true, tropa: [{ tipo: "cybershotgun", x: 18.6, z: 45.6, mira: "s" }, { tipo: "cyberpistol", x: 29.4, z: 49.6, mira: "o" }, { tipo: "cyberaxe", x: 40, z: 53, mira: "o" }] }, { id: "pupitre", zona: "cabina", puesto: true, tropa: [{ tipo: "cyberpistol", x: 60.4, z: 46.6, y: CA, mira: "o" }] }, { id: "acuden2", zona: AL, tropa: [{ tipo: "hound", x: 14, z: 49, tras: 1 }, { tipo: "cyberrifle", x: 31, z: 45.4, tras: 3 }, { tipo: "drone", x: 26, z: 50, tras: 5 }] },
  { id: "calle3", zona: AL, puesto: true, tropa: [{ tipo: "cyberrifle", x: 47.6, z: 33, mira: "s" }, { tipo: "cybershock", x: 32.4, z: 38.6, mira: "e" }, { tipo: "cyberblade", x: 23, z: 38, mira: "e" }, { tipo: "cyberpistol", x: 8.4, z: 36, mira: "e" }] }, { id: "acuden3", zona: AL, tropa: [{ tipo: "cyberbreacher", x: 32, z: 34, tras: 1.5 }, { tipo: "roller", x: 8, z: 31, tras: 3 }, { tipo: "cyberrifle", x: 42, z: 31, tras: 5 }] },
  { id: "calle4", zona: AL, puesto: true, tropa: [{ tipo: "cyberpistol", x: 30, z: 20.6, mira: "s" }, { tipo: "cyberrifle", x: 41.4, z: 20.4, mira: "s" }, { tipo: "spider", x: 16, z: 21, mira: "s" }] },
  { id: "asalto1", zona: AL, tropa: [{ tipo: "cyberrifle", x: 20, z: 24.6 }, { tipo: "cyberblade", x: 40, z: 23, tras: 1.5 }, { tipo: "drone", x: 48, z: 15, tras: 4 }] }, { id: "asalto2", zona: AL, tropa: [{ tipo: "cybershotgun", x: 42, z: 13 }, { tipo: "cyberaxe", x: 18, z: 13, tras: 1.5 }, { tipo: "hound", x: 44, z: 18, tras: 4 }] }, { id: "asalto3", zona: AL, tropa: [{ tipo: "cybercaptain", x: 40, z: 10 }, { tipo: "cyberbreacher", x: 20.6, z: 12, tras: 2 }] },
];
n.disparadores = [{ id: "inicio", x0: 25, z0: 69.6, x1: 35, z1: 78, al: [{ hacer: "paso", id: "calle1" }] }, { id: "cruza1", x0: 4, z0: 43.6, x1: 56, z1: 54.4, al: [{ hacer: "paso", id: "calle2" }, { hacer: "marca", id: "cruza1" }] }, { id: "cruza2", x0: 4, z0: 28.6, x1: 56, z1: 40.6, al: [{ hacer: "paso", id: "calle3" }, { hacer: "marca", id: "cruza2" }] }, { id: "cruza3", x0: 4, z0: 8, x1: 56, z1: 25.6, al: [{ hacer: "paso", id: "expide" }, { hacer: "marca", id: "cruza3" }] }, { id: "salida", x0: 24, z0: 1, x1: 36, z1: 6.6, necesita: ["llega"], al: [{ hacer: "ganar" }] }];
export const E2N9: Nivel = z.acaba();
