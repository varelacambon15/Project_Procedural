// Etapa 2 · Nivel 4. Pasarelas bajo el techo. Una cuchara de 80 toneladas recorre la nave: lo que queda debajo de su camino arde. Sus
// paradas se eligen desde tres puestos (izquierda o derecha), y donde se posa aplasta lo que haya y deja cobertura. Al final se cuelga
// ante la compuerta blindada, que no se abre de otra forma, y se vuelca sobre ella.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Carga, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, HORNO = 0xff7a2c, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, TECHO = 21;
/** Altura de las pasarelas. El suelo de la nave está a cero. */
const PA = 6;

const z = new Lienzo(66, 92, 2, "e2-l4", {
  inicio: { x: 27, y: PA, z: 88, mira: "n" }, niebla: { color: 0x241a15, cerca: 32, lejos: 120 }, foco: [27, 45], alturas: [0, PA], contrarreloj: 480, nombre: T("Pasarelas bajo el techo", "Walkways under the roof"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  nave: { nombre: T("Nave de cucharas", "Ladle bay"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4e4841, 0x746c61], piso: 0x625c55, cielo: 0x3a3733 }, ambiente: [[0.11, 0.092, 0.082], [0.2, 0.19, 0.185]] },
  acceso: { nombre: T("Paso desde la colada", "Way from the caster"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.18, 0.16, 0.14]] },
  taller: { nombre: T("Taller de cucharas", "Ladle repair shop"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x74583f, 0x94897a], piso: 0x6c6156 }, ambiente: [[0.1, 0.09, 0.075], [0.23, 0.215, 0.19]] },
  cabina: { nombre: T("Puesto 3", "Post 3"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x676b6e }, ambiente: [[0.1, 0.095, 0.085], [0.2, 0.2, 0.19]] },
  salida: { nombre: T("Paso a laminación", "Way to the rolling mill"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.075, 0.055], [0.18, 0.15, 0.12]] },
};

// ---------- La planta ----------
z.pinta(0, r(4, 10, 50, 80), s("nave", 0, TECHO));
z.pinta(0, r(22, 81, 32, 91), s("acceso", PA, PA + 3.6)); z.pinta(0, r(25, 80, 29, 81), s("acceso", PA, PA + 3));
z.pinta(0, r(51, 58, 63, 69), s("taller", 0, 3.8)); z.pinta(0, r(50, 62, 51, 64), s("taller", 0, 2.4)); z.pinta(0, r(50, 65, 51, 68), s("taller", 0.95, 2.4));
z.pinta(0, r(51, 18, 61, 27), s("cabina", PA, PA + 2.9)); z.pinta(0, r(50, 24, 51, 26), s("cabina", PA, PA + 2.4)); z.pinta(0, r(50, 19, 51, 23), s("cabina", PA + 0.95, PA + 2.5));
z.pinta(0, r(20, 1, 34, 9), s("salida", 0, 5)); z.pinta(0, r(24, 9, 30, 10), s("salida", 0, 4.6));

const NA = "nave";
// (de la pasarela sur se baja por los dos lados; al tramo del medio solo se sube por el este, y del medio al norte se baja por el oeste)
n.escaleras = [
  { x: 5.7, z: 57, y0: 0, y1: PA, ancho: 2.4, sube: "s", zona: NA }, { x: 48.3, z: 67, y0: 0, y1: PA, ancho: 2.4, sube: "s", zona: NA },
  { x: 48.3, z: 55, y0: 0, y1: PA, ancho: 2.4, sube: "n", zona: NA }, { x: 5.7, z: 34, y0: 0, y1: PA, ancho: 2.4, sube: "s", zona: NA }, { x: 48.3, z: 36, y0: 0, y1: PA, ancho: 2.4, sube: "n", zona: NA },
];
const pas = (x0: number, z0: number, x1: number, z1: number, patas = true) => ({ x0, z0, x1, z1, y: PA, zona: NA, patas });
n.pasarelas = [
  pas(4, 76, 50, 80), pas(4, 66, 7, 76), pas(22, 73, 32, 76), // sur, ramal del oeste y balcón del puesto 1
  pas(4, 43, 50, 46), pas(22, 40, 32, 43), // la del medio y el balcón del puesto 2
  pas(46.6, 18, 50, 27), // rellano del puesto 3
];
const b = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1, y: PA, zona: NA });
n.barandas = [
  b(7, 66, 7, 76), b(7, 76, 22, 76), b(22, 73, 22, 76), b(22, 73, 32, 73), b(32, 73, 32, 76), b(32, 76, 47, 76),
  b(4, 46, 47, 46), b(7, 43, 22, 43), b(22, 40, 22, 43), b(22, 40, 32, 40), b(32, 40, 32, 43), b(32, 43, 50, 43), b(46.6, 18, 46.6, 27), b(46.6, 18, 50, 18),
];
n.ventanas.push({ eje: "x", en: 50.5, a: 65, b: 68, y0: 0.95, y1: 2.4, zona: "taller", rompe: true }, { eje: "x", en: 50.5, a: 19, b: 23, y0: PA + 0.95, y1: PA + 2.5, zona: "cabina", rompe: true });
n.puertas = [
  { id: "acceso", x: 27, z: 80.5, y: PA, ancho: 4, alto: 3, eje: "x", zona: "acceso", tipo: "carga" }, { id: "taller", x: 50.5, z: 63, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: "taller", rotulo: T("TALLER", "REPAIR SHOP") },
  { id: "cabina", x: 50.5, z: 25, y: PA, ancho: 2, alto: 2.4, eje: "z", zona: "cabina", rotulo: T("PUESTO 3", "POST 3") }, { id: "salida", x: 27, z: 9.5, y: 0, ancho: 6, alto: 4.6, eje: "x", zona: "salida", tipo: "carga", cierre: "guion" },
];
/** Paradas de la cuchara: dónde empieza, izquierda y derecha de cada puesto, y ante la compuerta. */
const PARADAS: [number, number][] = [[27, 66], [15, 59], [39, 57], [15, 30], [38, 31]];
const cuchara: Carga = {
  id: "cuchara", piezas: [{ id: "cucharaColgada", x: 0, z: 0, zona: NA, accent: 0xff7a1e, bateria: true }], w: 3.2, h: 3.6, d: 3.2, caldo: 1.7,
  sitios: [...PARADAS.map(([x, zz], i) => ({ ...(i ? { con: ["izq1", "der1", "izq2", "der2"][i - 1] } : {}), en: [x, 0, zz] as [number, number, number] })), { con: "tres", en: [27, 4.2, 14.8], cuelga: true, al: [{ hacer: "marca", id: "encima" }, { hacer: "sonido", id: "alarma" }] }],
  vuelca: { con: "encima", hacia: "n", s: 5, al: [{ hacer: "revienta", en: [27, 2.2, 10.4], r: 4.4 }, { hacer: "abrir", puerta: "salida" }, { hacer: "marca", id: "fundida" }, { hacer: "cumple", tipo: "destroy" }, { hacer: "paso", id: "salir" }] },
};
n.gruas = [{ id: "puente", zona: NA, x0: 5.2, x1: 48.8, z0: 12, z1: 78, y: 16.5, v: 6.5, cargas: [cuchara] }];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: NA, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => m(id, x, zz, y, giro, { zona, ...q });
for (const [x, zz] of PARADAS) m("caballete", x, zz);
// Entre paradas: cucharas frías, cestas y chatarra, con calles anchas
m("cuchara", 9.6, 51, 0, 0.3); m("cuba", 25.4, 53.4, 0, 0.05); m("calderoFrio", 32.6, 62.6, 0, 0.6); m("cestaGrafito", 20.6, 66, 0, E); m("chatarra", 42.4, 66.6, 0, 0.4); m("pacas", 8.8, 71.4, 0, 0.1); m("cuba", 38, 71.6, 0, 0.02); m("barricade", 21, 60.4, 0, 1.4); m("barricade", 33.4, 55.6, 0, 1.7); m("barricade", 27, 49.6, 0, 0.1); m("pallet", 44.2, 60.6, 0, 0.3); m("barrel", 12.4, 65.8, 0, 0); m("barrel", 13.2, 66.3, 0, 1); m("rubble", 6.4, 52, 0, 0.6, { blando: true });
m("cuchara", 26.6, 30, 0, 0.1); m("calderoFrio", 45, 21, 0, 1.1); m("cestaGrafito", 10, 21, 0, 0.1); m("pacas", 20.4, 36.4, 0, E); m("chatarra", 33, 37, 0, 0.2); m("cuba", 9.4, 14.4, 0, 0.04); m("cuba", 42.6, 14, 0, -0.05); m("barricade", 20.4, 22.6, 0, 0.2); m("barricade", 33.2, 22.2, 0, -0.2); m("barricade", 20, 30.8, 0, 1.5); m("barricade", 32.4, 30, 0, 1.6); m("pallet", 41.8, 38.4, 0, 0.5); m("barrel", 14.8, 38.6, 0, 0); m("barrel", 15.6, 38.1, 0, 1); m("generator", 5.2, 26, 0, E); m("floodlight", 6, 18, 0, 2.2); m("rubble", 37, 18.4, 0, 1.4, { blando: true });
m("canal", 27, 12.6, 0, 0, { accent: 0x1a1512 });
// En las pasarelas, poca cosa y pegada a un lado
m("pallet", 12, 79.3, PA, 0.2); m("pallet", 41.6, 79.2, PA, 0.5); m("barrel", 36, 79.4, PA, 0); m("pallet", 10, 45.3, PA, 0.2); m("pallet", 37.4, 43.7, PA, 0.3); m("barrel", 42.8, 45.4, PA, 0.4);
e("locker", 22.6, 84, E, "acceso", PA); e("locker", 22.6, 85, E, "acceso", PA); e("bancos", 31.4, 86, O, "acceso", PA); e("pallet", 23.4, 89.6, 0.1, "acceso", PA); e("extinguisher", 31.7, 82.4, O, "acceso", PA, { blando: true });
e("cabina", 62.98, 63.4, O, "taller"); e("mesaComer", 56.6, 66, 0.1, "taller"); e("vending", 60, 68.5, N, "taller", 0, { bateria: true }); e("estanteria", 56, 58.6, 0, "taller"); e("pale", 52.6, 60, 0.1, "taller"); e("pale", 61.6, 59.6, 0, "taller", 0, { variante: 1 }); e("bancos", 53, 68.55, N, "taller"); e("bin", 55.6, 68.5, 0, "taller"); e("locker", 62.4, 61, O, "taller"); e("mesaEmpalme", 59, 58.9, 0, "taller");
e("mesaMando", 51.56, 20.2, E, "cabina", PA); e("silla", 53.2, 21.2, O, "cabina", PA); e("rack", 60.4, 20, O, "cabina", PA); e("rack", 60.4, 21, O, "cabina", PA); e("archivador", 55, 18.5, 0, "cabina", PA); e("archivador", 55.6, 18.5, 0, "cabina", PA, { variante: 1 }); e("bin", 53, 26.4, 0, "cabina", PA); e("armario", 60.5, 25.6, O, "cabina", PA, { variante: 1 });
e("barrel", 21, 2.4, 0, "salida"); e("barrel", 21.8, 2, 1, "salida"); e("pallet", 32.8, 2.6, 0.2, "salida"); e("bobina", 32.4, 6.6, 0, "salida");

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = NA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("CARGA COLGADA: 80 T", "OVERHEAD LOAD: 80 T", 19, PA + 2.4, 79.96, "n", 3.4, 0.62, NA, "aviso"); l("NADIE DEBAJO", "NOBODY BELOW", 35.4, PA + 2.4, 79.96, "n", 2.8, 0.62, NA, "aviso"); l("NAVE DE CUCHARAS", "LADLE BAY", 27, 14, 79.96, "n", 12, 1.5, NA, "letras");
l("LAMINACIÓN", "ROLLING MILL", 27, 6.4, 10.04, "s", 8, 1.1, NA, "letras"); l("COMPUERTA BLINDADA", "ARMOURED GATE", 27, 5.2, 10.04, "s", 3.6, 0.46); l("TALLER", "REPAIR SHOP", 49.96, 3, 63, "o", 2.2, 0.42); l("PUESTO 3", "POST 3", 49.96, PA + 2.95, 25, "o", 2.2, 0.42); l("ANTES DE POSAR, MIRA ABAJO", "LOOK BELOW BEFORE LOWERING", 60.96, PA + 2, 23, "o", 2.6, 0.55, "cabina", "aviso");
const marco = (x: number, zz: number) => ({ puntos: [[x - 3.2, zz - 2.2], [x + 3.2, zz - 2.2], [x + 3.2, zz + 2.2], [x - 3.2, zz + 2.2], [x - 3.2, zz - 2.2]] as [number, number][], y: 0, color: 0xe0901c, ancho: 0.18, zona: NA });
n.rayas = [...PARADAS.map(([x, zz]) => marco(x, zz)), { puntos: [[8, 56], [8, 47.6], [45, 47.6], [48.3, 56]], y: 0, color: 0x3f8f6a, ancho: 0.13, zona: NA }, { puntos: [[5.7, 33], [5.7, 24.6], [44, 24.6], [44, 37.4], [48.3, 37.4]], y: 0, color: 0x3f8f6a, ancho: 0.13, zona: NA }, { puntos: [[30, 24.6], [30, 10.6]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: NA }];
n.manchas = [[27, 66, 5, 4], [15, 59, 5, 4], [39, 57, 5, 4], [15, 30, 5, 4], [38, 31, 5, 4], [27, 13, 5, 4], [22, 46.6, 3, 2], [31, 70, 3, 2], [11, 40, 2.6, 2], [44, 28, 3, 2], [24, 24, 4, 2.4], [36, 48, 3, 2]].map(([x, zz, w, d], i) => ({ tipo: (["scorch", "scorch", "stain", "crack"] as const)[i % 4], x, z: zz, w, d, y: 0, giro: i * 0.8, zona: NA }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), foco = (x: number, y: number, zz: number, k: number, color = FOCO, alcance = 24) => L({ tipo: "flood", x, y, z: zz, zona: NA, color, k, de: S, oculta: true, alcance }), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = NA) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S });
for (const zz of [16, 30, 44, 58, 72]) for (const x of [15, 39]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 2.4, zona: NA, color: zz === 44 ? SODIO : FOCO, k: 78, de: S, alcance: 36 });
for (const [x, zz] of PARADAS) foco(x + 2.6, 2.6, zz + 1.8, 2.4, SODIO, 14); foco(27, 3.4, 16, 5, HORNO, 20);
for (const [x, zz] of [[14, 74.6], [40, 74.6], [14, 44.5], [40, 44.5]] as const) foco(x, PA - 0.6, zz, 2.6, SODIO, 14); // (bajo las pasarelas)
for (const x of [9, 22, 32, 45]) farol(x, PA + 3, 79.95, N, SODIO, 1.5); farol(23.4, 3.4, 10.05, 0, ROJA, 1.8); farol(30.6, 3.4, 10.05, 0, ROJA, 1.8); for (const x of [10, 16, 38, 44]) farol(x, 3, 10.05, 0, SODIO, 1.5); for (const zz of [20, 38, 62]) farol(4.05, 3, zz, E, SODIO, 1.4); farol(49.95, 2.8, 60.8, O, VERDE, 1.4); farol(49.95, 3, 50, O, SODIO, 1.3); farol(49.95, PA + 2.8, 23.6, O, VERDE, 1.4); farol(49.95, 3, 40, O, SODIO, 1.3);
for (const x of [24.4, 29.6]) L({ tipo: "bulkhead", x, y: PA - 0.5, z: 43.4, giro: 0, zona: NA, color: SODIO, k: 1.1, de: S });
for (const zz of [84, 88.4]) L({ tipo: "tubes", x: 27, y: PA + 3.6, z: zz, zona: "acceso", color: PAPEL, k: 0.8, de: S }); for (const [x, zz] of [[54, 62], [60, 62], [57, 66.4]] as const) L({ tipo: "louver", x, y: 3.8, z: zz, zona: "taller", color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 54, y: PA + 2.9, z: 22.5, zona: "cabina", color: PAPEL, k: 0.75, de: S }); L({ tipo: "louver", x: 58.4, y: PA + 2.9, z: 22.5, zona: "cabina", color: PAPEL, k: 0.75, de: S });
for (const x of [23, 31]) L({ tipo: "bell", x, y: 5, z: 5, cuelga: 0.6, zona: "salida", color: SODIO, k: 1.5, de: S });

// ---------- Lo que se hace ----------
/** Cada palanca quita la contraria: se puede cambiar de lado hasta que la cuchara pase al puesto siguiente. */
const manda = (i: number, lado: string) => [{ hacer: "elige" as const, marca: `${lado}${i}`, quita: [`${lado === "izq" ? "der" : "izq"}${i}`] }, { hacer: "marca" as const, id: `puesto${i}` }, { hacer: "sonido" as const, id: "cerrojo" as const }], IZQ = T("Cuchara a la izquierda", "Ladle to the left"), DER = T("Cuchara a la derecha", "Ladle to the right");
n.aparatos = [
  { id: "izq1", x: 24.6, y: PA + 0.52, z: 73.02, mira: "s", zona: NA, usar: IZQ, al: manda(1, "izq"), repite: "izq1", forma: "palanca", radio: 1.7 }, { id: "der1", x: 29.4, y: PA + 0.52, z: 73.02, mira: "s", zona: NA, usar: DER, al: manda(1, "der"), repite: "der1", forma: "palanca", radio: 1.7 },
  { id: "izq2", x: 24.6, y: PA + 0.52, z: 40.02, mira: "s", zona: NA, usar: IZQ, al: manda(2, "izq"), repite: "izq2", forma: "palanca", radio: 1.7 }, { id: "der2", x: 29.4, y: PA + 0.52, z: 40.02, mira: "s", zona: NA, usar: DER, al: manda(2, "der"), repite: "der2", forma: "palanca", radio: 1.7 },
  { id: "tres", x: 51.02, y: PA + 0.52, z: 22.4, mira: "e", zona: "cabina", usar: T("Llevar la cuchara a la compuerta y volcarla", "Take the ladle to the gate and pour it"), al: [{ hacer: "marca", id: "tres" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "vuelca" }, { hacer: "encuentro", id: "asalto" }], forma: "palanca", radio: 1.9 },
  { id: "cabina", x: 62.4, y: 1.35, z: 63.4, mira: "o", zona: "taller", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 60.98, y: PA + 1.5, z: 24, mira: "o", zona: "cabina", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 4.02, y: 1.5, z: 48, mira: "e", zona: NA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "taller", x: 58.4, z: 68, giro: N, zona: "taller" }, { id: "medio", x: 4.8, z: 45, y: PA, giro: E, zona: NA }, { id: "cabina", x: 58, z: 26.2, y: PA, giro: N, zona: "cabina" }];
n.pasos = [
  { id: "puesto1", texto: T("Puesto 1: elige dónde se posa la cuchara", "Post 1: choose where the ladle lands"), en: [27, PA + 1.4, 74] }, { id: "puesto2", texto: T("Cruza por abajo hasta el puesto 2 y mándala al norte", "Cross below to post 2 and send it north"), en: [27, PA + 1.4, 41.2] },
  { id: "puesto3", texto: T("Llega al puesto 3, al otro lado de la nave", "Reach post 3 across the bay"), en: [52, PA + 1.4, 21] }, { id: "vuelca", texto: T("Aguanta hasta que la cuchara se vuelque sobre la compuerta", "Hold out until the ladle pours on the gate"), en: [30.6, 1.4, 20] }, { id: "salir", texto: T("Sal hacia el tren de laminación", "Leave for the rolling mill"), en: [28.6, 1.4, 4.2], salida: true },
];
n.juntos = [{ necesita: ["puesto1"], al: [{ hacer: "paso", id: "puesto2" }, { hacer: "encuentro", id: "acuden1" }] }, { necesita: ["puesto2"], al: [{ hacer: "paso", id: "puesto3" }, { hacer: "encuentro", id: "acuden2" }] }];
n.encuentros = [
  { id: "sur", zona: NA, puesto: true, tropa: [{ tipo: "cyberpistol", x: 14, z: 78, y: PA, mira: "e", ronda: [20, 78] }, { tipo: "cyberpistol", x: 40, z: 77.6, y: PA, mira: "o" }] },
  { id: "izq1", zona: NA, puesto: true, tropa: [{ tipo: "cybershotgun", x: 15, z: 59, mira: "s" }, { tipo: "cyberrifle", x: 17.8, z: 57, mira: "s" }, { tipo: "cyberblade", x: 11.6, z: 60.4, mira: "e" }] },
  { id: "der1", zona: NA, puesto: true, tropa: [{ tipo: "cyberrifle", x: 39, z: 57, mira: "s" }, { tipo: "cyberpistol", x: 42, z: 57, mira: "o" }, { tipo: "cyberaxe", x: 36, z: 59.6, mira: "s" }] },
  { id: "medio", zona: NA, puesto: true, tropa: [{ tipo: "cyberlight", x: 14, z: 44.5, y: PA, mira: "s", ronda: [20, 44] }, { tipo: "cyberpistol", x: 35, z: 44.6, y: PA, mira: "e" }] },
  { id: "izq2", zona: NA, puesto: true, tropa: [{ tipo: "cyberbreacher", x: 15, z: 30, mira: "s" }, { tipo: "cyberrifle", x: 17.8, z: 28, mira: "s" }, { tipo: "hound", x: 11.4, z: 31, mira: "s" }] },
  { id: "der2", zona: NA, puesto: true, tropa: [{ tipo: "cybercaptain", x: 38, z: 31, mira: "s" }, { tipo: "cybershotgun", x: 41.4, z: 31, mira: "o" }, { tipo: "cyberpistol", x: 35, z: 33, mira: "s" }] },
  { id: "cabina", zona: "cabina", puesto: true, tropa: [{ tipo: "cybershock", x: 56, z: 23, y: PA, mira: "o" }] },
  { id: "acuden1", zona: NA, tropa: [{ tipo: "cyberpistol", x: 28, z: 51.6, tras: 4 }, { tipo: "drone", x: 20, z: 50, tras: 6 }] }, { id: "acuden2", zona: NA, tropa: [{ tipo: "cyberblade", x: 24, z: 18, tras: 3 }, { tipo: "drone", x: 36, z: 24, tras: 5 }] },
  { id: "asalto", zona: NA, tropa: [{ tipo: "cyberblade", x: 10, z: 24.6, tras: 1 }, { tipo: "cyberrifle", x: 23, z: 19, tras: 2 }, { tipo: "cyberrifle", x: 32, z: 18, tras: 3.5 }, { tipo: "cyberbreacher", x: 28, z: 24, tras: 6 }, { tipo: "cybershotgun", x: 14, z: 18, tras: 9 }, { tipo: "drone", x: 27, z: 22, tras: 11 }] },
];
n.disparadores = [{ id: "inicio", x0: 22, z0: 81, x1: 32, z1: 91, y0: 5, al: [{ hacer: "paso", id: "puesto1" }] }, { id: "salida", x0: 20, z0: 1, x1: 34, z1: 6, necesita: ["fundida"], al: [{ hacer: "ganar" }] }];
export const E2N4: Nivel = z.acaba();
