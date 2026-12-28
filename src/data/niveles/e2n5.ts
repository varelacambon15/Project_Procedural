// Etapa 2 · Nivel 5. El tren de laminación. Una plancha al rojo recorre cada pocos segundos una mesa de 92 metros que parte la nave en
// dos: corta el paso a quien juega y también a ellos. Cada caja de laminación tiene cerrado un lado, así que hay que cruzar la mesa
// cuatro veces. Al cortar la línea, esta se vacía a toda prisa y salen dos bandos de máquinas, uno a cada lado.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, TECHO = 15;
/** Las cuatro cajas y el eje de la mesa. */
const CAJAS = [22, 40, 58, 76], EJE = 24;

const z = new Lienzo(100, 52, 1, "e2-l5", {
  inicio: { x: 10, z: 47.4, mira: "n" }, niebla: { color: 0x261b15, cerca: 34, lejos: 125 }, foco: [50, 24], contrarreloj: 420, nombre: T("Tren de laminación", "Rolling mill"),
  laminadores: [{ id: "tren", zona: "nave", x0: 4, x1: 96, z0: EJE - 2, z1: EJE + 2, y: 0, hacia: "o", v: 15, largo: 17, cada: 4.6, cajas: CAJAS, para: "parada", prisa: { con: "vacia", cada: 1.7 } }],
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, techo: number, suelo = 0) => ({ zona, suelo, techo });
n.zonas = {
  nave: { nombre: T("Tren de laminación", "Rolling mill"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4a4f50, 0x73756f], piso: 0x605d58, cielo: 0x3a3a38 }, ambiente: [[0.115, 0.1, 0.092], [0.2, 0.195, 0.19]] },
  acceso: { nombre: T("Paso desde las pasarelas", "Way from the walkways"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.08, 0.065], [0.18, 0.16, 0.14]] },
  rodillos: { nombre: T("Taller de rodillos", "Roll shop"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x4f5c60, 0x7f8a8b], piso: 0x5f6263 }, ambiente: [[0.09, 0.095, 0.1], [0.19, 0.2, 0.205]] },
  oficina: { nombre: T("Sala de turno", "Shift room"), muro: "madera", piso: "vinilo", cielo: "placas", tintes: { muro: [0x6e5a44, 0xa89c86], piso: 0x83796a }, ambiente: [[0.11, 0.1, 0.08], [0.24, 0.23, 0.2]] },
  mando: { nombre: T("Mando del tren", "Mill control"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x676b6e }, ambiente: [[0.1, 0.095, 0.085], [0.2, 0.2, 0.19]] },
  salida: { nombre: T("Paso al parque de bobinas", "Way to the coil yard"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.1, 0.075, 0.055], [0.18, 0.15, 0.12]] },
};

// ---------- La planta ----------
z.pinta(0, r(4, 8, 96, 40), s("nave", TECHO));
z.pinta(0, r(5, 41, 15, 50), s("acceso", 3.6)); z.pinta(0, r(8, 40, 12, 41), s("acceso", 3));
z.pinta(0, r(24, 1, 35, 7), s("rodillos", 3.6)); z.pinta(0, r(28, 7, 30, 8), s("rodillos", 2.4));
z.pinta(0, r(44, 1, 55, 7), s("oficina", 2.9)); z.pinta(0, r(48, 7, 50, 8), s("oficina", 2.4)); z.pinta(0, r(51, 7, 54, 8), s("oficina", 2.4, 0.95));
z.pinta(0, r(80, 41, 93, 50), s("mando", 2.9)); z.pinta(0, r(81, 40, 83, 41), s("mando", 2.4)); z.pinta(0, r(85, 40, 91, 41), s("mando", 2.5, 0.95));
z.pinta(0, r(83, 1, 95, 7), s("salida", 5)); z.pinta(0, r(86, 7, 92, 8), s("salida", 4.6));

const NA = "nave";
n.ventanas.push({ eje: "z", en: 7.5, a: 51, b: 54, y0: 0.95, y1: 2.4, zona: "oficina", rompe: true }, { eje: "z", en: 40.5, a: 85, b: 91, y0: 0.95, y1: 2.5, zona: "mando", rompe: true });
// Vallas: en cada caja, un lado cerrado (se ve y se dispara a través). Sur, norte, sur, norte
CAJAS.forEach((x, i) => n.ventanas.push(i % 2 === 0 ? { eje: "x", en: x, a: EJE + 3.35, b: 40, y0: 0, y1: 3.4, zona: NA, malla: true } : { eje: "x", en: x, a: 8, b: EJE - 3.35, y0: 0, y1: 3.4, zona: NA, malla: true }));
n.puertas = [
  { id: "acceso", x: 10, z: 40.5, y: 0, ancho: 4, alto: 3, eje: "x", zona: "acceso", tipo: "carga" }, { id: "rodillos", x: 29, z: 7.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "rodillos", rotulo: T("RODILLOS", "ROLL SHOP") },
  { id: "oficina", x: 49, z: 7.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "oficina", rotulo: T("SALA DE TURNO", "SHIFT ROOM") }, { id: "mando", x: 82, z: 40.5, y: 0, ancho: 2, alto: 2.4, eje: "x", zona: "mando", rotulo: T("MANDO DEL TREN", "MILL CONTROL") },
  { id: "salida", x: 89, z: 7.5, y: 0, ancho: 6, alto: 4.6, eje: "x", zona: "salida", tipo: "carga", cierre: "guion" },
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, giro, zona: NA, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, q: Partial<Mueble> = {}) => m(id, x, zz, giro, { zona, ...q });
// Lado sur, de oeste a este
m("bobina", 6.4, 31.4, 0.2); m("barricade", 14.6, 31.4, 0.1); m("cuba", 17.6, 37.4, 0.02); m("pallet", 5.4, 37.8, 0.2); m("barrel", 20.4, 33.4, 0); m("barrel", 20.2, 34.2, 1);
m("barricade", 28.4, 33.4, 1.5); m("pacas", 35.6, 37.8, 0.05); m("bobina", 25.6, 38, 0); m("cestaGrafito", 34.6, 30.8, 0.06); m("rubble", 29.6, 37, 0.4, { blando: true });
m("cuba", 47, 36.6, -0.03); m("barricade", 45.6, 30.6, 0.1); m("bobina", 54.6, 37.8, 0.1); m("barrel", 55.2, 31, 0); m("generator", 42, 38.6, N); m("pallet", 50.8, 31.6, 0.6);
m("chatarra", 66, 37, 0.3); m("barricade", 63.6, 31.4, 0.3); m("bobina", 72.2, 38, 0); m("calderoFrio", 71, 32, 0.8);
m("barricade", 81.6, 31.8, 0.1); m("cuba", 90.6, 33.4, 0.04); m("bobina", 78.6, 38, 0.2); m("barrel", 94.6, 38.6, 0); m("pallet", 86.2, 37, 0.3); m("floodlight", 94.6, 29.6, 4.2);
// Lado norte
m("cuba", 11.4, 12.4, 0.03); m("barricade", 9.4, 18, -0.1); m("barrel", 5, 16.6, 0); m("bobina", 5.6, 9.6, 0); m("generator", 5.2, 13, E);
m("barricade", 29.6, 16.6, 0.1); m("cestaGrafito", 34.6, 12, E); m("bobina", 24.6, 10.4, 0.1); m("pallet", 36.8, 9.6, 0.4); m("barrel", 26, 17.8, 0.3);
m("barricade", 47, 17.4, -0.1); m("pacas", 52.8, 13.2, 0.04); m("bobina", 43.6, 10, 0); m("rubble", 46, 12.4, 1.2, { blando: true });
m("cuba", 67, 13, -0.04); m("barricade", 64.6, 18.2, 0.2); m("bobina", 72.6, 10, 0.1); m("barrel", 61, 9.8, 0); m("barrel", 61.9, 9.6, 1); m("pallet", 71.6, 18, 0.7);
m("barricade", 84, 16.4, 0.1); m("bobina", 80.6, 9.6, 0); m("cestaGrafito", 91.6, 14.4, 0.1); m("chatarra", 80.6, 13.6, 1.2); m("barrel", 95, 10, 0);
e("locker", 5.6, 44, E, "acceso"); e("locker", 5.6, 45, E, "acceso"); e("bancos", 14.4, 46, O, "acceso"); e("pallet", 6.4, 48.6, 0.1, "acceso"); e("extinguisher", 14.7, 42.4, O, "acceso", { blando: true });
e("bobina", 25.6, 2.6, 0, "rodillos"); e("cestaGrafito", 32.6, 2, 0, "rodillos"); e("estanteria", 28.6, 1.6, 0, "rodillos"); e("barrel", 34.4, 5.8, 0, "rodillos"); e("armario", 24.5, 5.6, E, "rodillos", { variante: 1 });
e("cabina", 54.98, 4.4, O, "oficina"); e("mesaComer", 47.4, 3.2, 0.1, "oficina"); e("vending", 45, 1.6, 0, "oficina", { bateria: true }); e("puesto", 51.6, 2, 0, "oficina"); e("silla", 51.5, 3.6, N, "oficina"); e("archivador", 44.5, 5.4, E, "oficina"); e("archivador", 44.5, 6, E, "oficina", { variante: 1 }); e("bin", 53.8, 6.4, 0, "oficina");
e("mesaMando", 89.4, 41.56, 0, "mando"); e("silla", 89.2, 43.2, N, "mando"); e("rack", 92.4, 46, O, "mando"); e("rack", 92.4, 47, O, "mando"); e("archivador", 83, 49.5, N, "mando"); e("archivador", 83.6, 49.5, N, "mando", { variante: 1 }); e("bin", 80.6, 44, 0, "mando"); e("armario", 80.5, 47.4, E, "mando", { variante: 1 });
e("bobina", 84.6, 2.6, 0, "salida"); e("barrel", 94, 2, 0, "salida"); e("pallet", 93.6, 5, 0.2, "salida");

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = NA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("TREN DE LAMINACIÓN", "ROLLING MILL", 50, 10.6, 8.04, "s", 14, 1.6, NA, "letras"); l("RODILLOS", "ROLL SHOP", 29, 2.95, 8.04, "s", 2.2, 0.42); l("SALA DE TURNO", "SHIFT ROOM", 49, 2.95, 8.04, "s", 2.4, 0.42); l("MANDO DEL TREN", "MILL CONTROL", 82, 2.95, 39.96, "n", 2.6, 0.42); l("PARQUE DE BOBINAS", "COIL YARD", 89, 6, 8.04, "s", 7, 0.9, NA, "letras");
CAJAS.forEach((x, i) => { l(`CAJA ${i + 1}`, `STAND ${i + 1}`, x, 7.6, 39.96, "n", 4.4, 1, NA, "letras"); l(`CAJA ${i + 1}`, `STAND ${i + 1}`, x, 7.6, 8.04, "s", 4.4, 1, NA, "letras"); });
for (const x of [16, 49, 68]) l("LUZ ROJA: NO CRUZAR", "RED LIGHT: DO NOT CROSS", x, 2.6, 39.96, "n", 3.2, 0.62, NA, "aviso"); for (const x of [14, 66]) l("LUZ ROJA: NO CRUZAR", "RED LIGHT: DO NOT CROSS", x, 2.6, 8.04, "s", 3.2, 0.62, NA, "aviso");
// (los pasos, pintados: por dónde se cruza en cada tramo)
const paso = (x: number) => [EJE - 3, EJE + 3].map((zz) => ({ puntos: [[x - 2, zz], [x + 2, zz]] as [number, number][], y: 0, color: 0xe0901c, ancho: 0.4, zona: NA }));
n.rayas = [...[11, 31, 49, 67].flatMap(paso), { puntos: [[10, 39], [11, 27.4]], y: 0, color: 0x3f8f6a, ancho: 0.14, zona: NA }, { puntos: [[11, 20.6], [11, 15.4], [31, 15.4], [31, 20.6]], y: 0, color: 0x3f8f6a, ancho: 0.14, zona: NA }, { puntos: [[31, 27.4], [31, 34.4], [49, 34.4], [49, 27.4]], y: 0, color: 0x3f8f6a, ancho: 0.14, zona: NA }, { puntos: [[49, 20.6], [49, 15.4], [67, 15.4], [67, 20.6]], y: 0, color: 0x3f8f6a, ancho: 0.14, zona: NA }, { puntos: [[67, 27.4], [67, 34.4], [82, 34.4], [82, 39]], y: 0, color: 0x3f8f6a, ancho: 0.14, zona: NA }];
n.manchas = [[12, 28.6, 4, 2], [30, 28.8, 4, 2], [50, 19, 4, 2], [68, 28.8, 4, 2], [86, 19, 4, 2], [20, 12, 3, 2], [38, 34, 3, 2], [56, 34, 3, 2], [74, 14, 3, 2], [90, 28.6, 3, 2]].map(([x, zz, w, d], i) => ({ tipo: (["scorch", "stain", "crack"] as const)[i % 3], x, z: zz, w, d, y: 0, giro: i * 0.8, zona: NA }));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = NA) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S });
for (let i = 0; i < 6; i++) for (const zz of [14, 34]) L({ tipo: "bell", x: 13 + i * 15, y: TECHO, z: zz, cuelga: 2, zona: NA, color: (i + (zz > 20 ? 1 : 0)) % 3 ? FOCO : SODIO, k: 34, de: S, alcance: 27 });
for (const x of [6.4, 15, 33, 51, 60, 70, 94]) farol(x, 3.2, 39.95, N, SODIO, 1.4); for (const x of [7, 18, 26.6, 36, 46.6, 63, 70, 84.4]) farol(x, 3.2, 8.05, 0, SODIO, 1.4); farol(80, 2.8, 39.95, N, VERDE, 1.5); farol(85.4, 3.4, 8.05, 0, ROJA, 1.6); farol(92.6, 3.4, 8.05, 0, ROJA, 1.6);
for (const zz of [43.5, 48]) L({ tipo: "tubes", x: 10, y: 3.6, z: zz, zona: "acceso", color: PAPEL, k: 0.8, de: S }); for (const x of [27, 32]) L({ tipo: "tubes", x, y: 3.6, z: 4, zona: "rodillos", color: PAPEL, k: 0.75, de: S }); for (const x of [47, 52]) L({ tipo: "louver", x, y: 2.9, z: 4, zona: "oficina", color: PAPEL, k: 0.85, de: S }); for (const x of [83.5, 89.5]) L({ tipo: "louver", x, y: 2.9, z: 45.4, zona: "mando", color: PAPEL, k: 1.7, de: S }); for (const x of [86, 92]) L({ tipo: "bell", x, y: 5, z: 4, cuelga: 0.6, zona: "salida", color: SODIO, k: 1.5, de: S });

// ---------- Lo que se hace ----------
n.aparatos = [
  { id: "corte", x: 86.6, y: 0.52, z: 41.02, mira: "s", zona: "mando", usar: T("Cortar la línea", "Cut the line"), al: [{ hacer: "marca", id: "vacia" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "bandos" }, { hacer: "encuentro", id: "bandoSur" }, { hacer: "encuentro", id: "bandoNorte" }], forma: "palanca", radio: 1.9 },
  { id: "cabina", x: 54.4, y: 1.35, z: 4.4, mira: "o", zona: "oficina", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 92.98, y: 1.5, z: 43.4, mira: "o", zona: "mando", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 34.98, y: 1.5, z: 4, mira: "o", zona: "rodillos", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "rodillos", x: 26.6, z: 5.8, giro: N, zona: "rodillos" }, { id: "sur", x: 38.6, z: 38.8, giro: N, zona: NA }, { id: "mando", x: 88, z: 49, giro: N, zona: "mando" }];
const cruce = (i: number, x: number, lado: 1 | -1) => ({ id: `caja${i}`, texto: T(`Cruza la mesa y pasa la caja ${i}`, `Cross the table and get past stand ${i}`), en: [x, 1.4, EJE + lado * 8.6] as [number, number, number] });
n.pasos = [
  cruce(1, 25.6, -1), cruce(2, 43.4, 1), cruce(3, 61.4, -1), cruce(4, 79.4, 1), { id: "corta", texto: T("Corta la línea desde el mando", "Cut the line from the control room"), en: [86.6, 1.4, 41.8] },
  { id: "bandos", texto: T("La línea se vacía a toda prisa: acaba con los dos bandos", "The line is flushing: destroy both squads"), en: [84, 1.4, 34.8] }, { id: "salir", texto: T("Sal hacia el parque de bobinas", "Leave for the coil yard"), en: [89, 1.4, 3.8], salida: true },
];
n.juntos = [{ necesita: ["limpio:bandoSur", "limpio:bandoNorte"], al: [{ hacer: "marca", id: "parada" }, { hacer: "abrir", puerta: "salida" }, { hacer: "sonido", id: "alarma" }, { hacer: "cumple", tipo: "clear" }, { hacer: "paso", id: "salir" }] }];
n.encuentros = [
  { id: "uno", zona: NA, puesto: true, tropa: [{ tipo: "cyberpistol", x: 16, z: 30, mira: "s", ronda: [8.6, 29] }, { tipo: "cyberrifle", x: 12.6, z: 17.2, mira: "s" }, { tipo: "cyberblade", x: 18.4, z: 14.6, mira: "o" }] },
  { id: "dos", zona: NA, puesto: true, tropa: [{ tipo: "cybershotgun", x: 32.4, z: 15, mira: "o" }, { tipo: "cyberpistol", x: 27, z: 13, mira: "o", ronda: [27, 9.4] }, { tipo: "cyberrifle", x: 31, z: 34, mira: "n" }, { tipo: "cyberaxe", x: 36.6, z: 33, mira: "n" }] },
  { id: "tres", zona: NA, puesto: true, tropa: [{ tipo: "cyberlight", x: 51, z: 34, mira: "o", ronda: [44, 33.4] }, { tipo: "cyberbreacher", x: 49.6, z: 29.6, mira: "o" }, { tipo: "cyberrifle", x: 48, z: 14.6, mira: "s" }, { tipo: "drone", x: 54, z: 16.6, mira: "s" }] },
  { id: "cuatro", zona: NA, puesto: true, tropa: [{ tipo: "cybercaptain", x: 68, z: 16.6, mira: "o" }, { tipo: "cybershotgun", x: 63, z: 15, mira: "o" }, { tipo: "cyberpistol", x: 66, z: 33, mira: "n" }, { tipo: "cyberrifle", x: 74, z: 34.6, mira: "n" }] },
  { id: "mando", zona: "mando", puesto: true, tropa: [{ tipo: "cybershock", x: 86, z: 46, mira: "n" }] },
  { id: "bandoSur", zona: NA, tropa: [{ tipo: "roller", x: 79.6, z: 34, tras: 1.5 }, { tipo: "spider", x: 93, z: 36.6, tras: 2.5 }, { tipo: "hound", x: 79.4, z: 29.6, tras: 5 }, { tipo: "gunroller", x: 93.6, z: 30.4, tras: 9 }] },
  { id: "bandoNorte", zona: NA, tropa: [{ tipo: "gunroller", x: 87, z: 13, tras: 1.5 }, { tipo: "sentinel", x: 82.6, z: 18.6, tras: 3 }, { tipo: "spider", x: 93.4, z: 18, tras: 6 }, { tipo: "hound", x: 87, z: 18.6, tras: 10 }] },
];
const tramo = (id: string, x0: number, x1: number, sig: string) => ({ id, x0, z0: 8, x1, z1: 40, al: [{ hacer: "paso" as const, id: sig }] });
n.disparadores = [{ id: "inicio", x0: 5, z0: 41, x1: 15, z1: 50, al: [{ hacer: "paso", id: "caja1" }] }, tramo("p1", 24.6, 38, "caja2"), tramo("p2", 42.6, 56, "caja3"), tramo("p3", 60.6, 74, "caja4"), tramo("p4", 78.6, 96, "corta"), { id: "salida", x0: 83, z0: 1, x1: 95, z1: 5.6, necesita: ["parada"], al: [{ hacer: "ganar" }] }];
export const E2N5: Nivel = z.acaba();
