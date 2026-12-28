// Etapa 2 · Nivel 10. Al pie del horno alto, contra el mech. Se le mata a tiros y siempre le entra el daño. La nave ayuda a quien la usa:
// dos calderos, dos bobinas colgadas y la piquera; si le pillan lo aturden y le abren la coraza unos segundos, pero ninguna hace falta.
// Con cada fase cambia de ataques y el suelo se va: el caldo se sale por las esquinas y ya no se enfría.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Carga, Efecto, Escoria, Lampara, Mueble } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, FIN = "limpio:jefe";
const FOCO = 0xe6eef4, SODIO = 0xffb068, ROJA = 0xff5238, VERDE = 0x7fe0a0, PAPEL = 0xf4f3ee, HORNO = 0xff7a30;
const TECHO = 18, GA = 3.4, VIA = 7.4;

const z = new Lienzo(64, 80, 1, "e2-l10", {
  inicio: { x: 32, z: 77.4, mira: "n" }, niebla: { color: 0x2a201a, cerca: 36, lejos: 120 }, foco: [32, 30], alturas: [0, GA], contrarreloj: 460, nombre: T("Horno alto", "Blast furnace"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  nave: { nombre: T("Nave del horno alto", "Furnace hall"), muro: "chapa", piso: "epoxi", cielo: "nave", tintes: { muro: [0x4c4038, 0x7a6e60], piso: 0x5c534b, cielo: 0x332d28 }, ambiente: [[0.13, 0.105, 0.085], [0.25, 0.215, 0.185]] },
  acceso: { nombre: T("Paso al horno alto", "Way to the blast furnace"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x5a4a40, 0x7c7266], piso: 0x55524d }, ambiente: [[0.115, 0.08, 0.055], [0.21, 0.165, 0.125]] },
  tolvas: { nombre: T("Nave de carga", "Stockhouse"), muro: "hormigon", piso: "epoxi", cielo: "vigas", tintes: { muro: [0x4a4038, 0x6f665a], piso: 0x56504a }, ambiente: [[0.115, 0.095, 0.08], [0.22, 0.195, 0.175]] },
  mando: { nombre: T("Sala de control del horno", "Furnace control room"), muro: "panel", piso: "vinilo", cielo: "placas", tintes: { muro: [0x56685e, 0xb2b1a0], piso: 0x857d6c }, ambiente: [[0.12, 0.11, 0.09], [0.26, 0.245, 0.215]] },
  salida: { nombre: T("Montacargas de personal", "Staff lift"), muro: "panel", piso: "chapa", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x55524d }, ambiente: [[0.12, 0.11, 0.095], [0.23, 0.22, 0.2]] },
};

// ---------- La planta ----------
z.pinta(0, r(8, 11, 56, 49), s("nave", 0, TECHO)); z.pinta(0, r(26, 73, 38, 79), s("acceso", 0, 4)); z.pinta(0, r(30, 72, 34, 73), s("acceso", 0, 3)); z.pinta(0, r(8, 55, 40, 72), s("tolvas", 0, 6.4)); z.pinta(0, r(41, 55, 56, 72), s("mando", 0, 3.2));
z.pinta(0, r(40, 64, 41, 66), s("mando", 0, 2.4)); z.pinta(0, r(40, 57, 41, 61), s("mando", 0.95, 2.4)); z.pinta(0, r(28, 49, 36, 55), s("acceso", 0, 5)); z.pinta(0, r(10, 10, 14, 11), s("salida", 0, 2.8)); z.pinta(0, r(9, 4, 15, 10), s("salida", 0, 3));

const NA = "nave", TO = "tolvas", MA = "mando";
// Las dos galerías, altas y a los lados: se está a salvo de la embestida, no de los misiles
n.pasarelas = [{ x0: 8, z0: 24, x1: 11, z1: 36, y: GA, zona: NA, baranda: "en", patas: true }, { x0: 53, z0: 24, x1: 56, z1: 36, y: GA, zona: NA, baranda: "on", patas: true }];
n.escaleras = [{ x: 9.5, z: 41.1, y0: 0, y1: GA, ancho: 2, sube: "n", zona: NA }, { x: 54.5, z: 41.1, y0: 0, y1: GA, ancho: 2, sube: "n", zona: NA }];
n.ventanas = [{ eje: "x", en: 40.5, a: 57, b: 61, y0: 0.95, y1: 2.4, zona: MA, rompe: true }];
n.puertas = [
  { id: "acceso", x: 32, z: 72.5, y: 0, ancho: 4, alto: 3, eje: "x", zona: "acceso", tipo: "carga" }, { id: "mando", x: 40.5, z: 65, y: 0, ancho: 2, alto: 2.4, eje: "z", zona: MA, rotulo: T("CONTROL", "CONTROL") },
  { id: "nave", x: 32, z: 54.5, y: 0, ancho: 8, alto: 5, eje: "x", zona: "acceso", tipo: "carga", con: ["paso"], rotulo: T("HORNO ALTO", "BLAST FURNACE") }, { id: "cierra", x: 32, z: 49.5, y: 0, ancho: 8, alto: 5, eje: "x", zona: "acceso", tipo: "carga", sin: "dentro", vuelve: FIN },
  { id: "salida", x: 12, z: 10.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: "salida", tipo: "ascensor", con: [FIN] },
];

// ---------- El jefe y lo que se pierde ----------
const CX = 32, CZ = 32;
const pierde = (...l: string[]): Efecto[] => [...l.map((id): Efecto => ({ hacer: "marca", id })), { hacer: "sonido", id: "alarma" }];
n.jefe = { encuentro: "jefe", x: CX, z: CZ, r: 15, vida: 1, circuitos: [], fases: [
  { hasta: 1, ataques: ["onda"] }, { hasta: 0.66, ataques: ["onda", "embiste"], al: [...pierde("pierde1"), { hacer: "encuentro", id: "refuerzo" }] }, { hasta: 0.33, ataques: ["onda", "embiste", "brasas"], al: [...pierde("pierde2"), { hacer: "encuentro", id: "refuerzo2" }] },
] };
const charco = (id: string, con: string, q: [number, number, number, number], boca: [number, number, number]): Escoria => ({ id, zona: NA, x0: q[0], z0: q[1], x1: q[2], z1: q[3], fondo: 0, y: 0.16, con, boca, eterna: true });
const cae = (id: string, x: number, zz: number, caldero: "n" | "s"): Escoria => { const q = caldero === "n" ? -1 : 1, c = zz + q * 2.9; return { id, zona: NA, x0: x - 2.6, x1: x + 2.6, z0: c - 2, z1: c + 2, fondo: 0, y: 1.05, con: `cae:${id}`, boca: [x, VIA, zz], caldero, parapeto: true }; };
n.escorias = [
  cae("caldO", 23, CZ, "n"), cae("caldE", 41, CZ, "s"), { id: "colada", zona: NA, x0: 29.4, x1: 34.6, z0: 21.4, z1: 26.6, fondo: 0, y: 0.18, con: "cae:colada", boca: [32, 1.7, 21.9] },
  charco("p1", "pierde1", [12, 13, 20, 21.6], [16, 9, 17]), charco("p2", "pierde1", [44, 41, 52, 48], [48, 9, 44.6]), charco("p3", "pierde2", [44, 13, 52, 21.6], [48, 9, 17]), charco("p4", "pierde2", [12, 41, 20, 48], [16, 9, 44.6]),
];
const colgada = (id: string, de: [number, number], a: [number, number]): Carga => ({ id, w: 2.1, h: 2.13, d: 1.8, piezas: [{ id: "bobinaAcero", x: 0, z: 0, zona: NA, variante: 1, bateria: true, accent: 0xff8a2a }], sitios: [{ en: [de[0], 0, de[1]] }, { con: `suelta:${id}`, en: [a[0], 0, a[1]] }] });
n.gruas = [{ id: "puente", zona: NA, x0: 9, x1: 55, z0: 13, z1: 47, y: 15.2, v: 14, iza: 11, cargas: [colgada("bobN", [41.6, 13.4], [37.6, 25.6]), colgada("bobS", [22.4, 46.6], [26.4, 39])] }];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, y = 0, giro = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona: NA, ...q }), e = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, q: Partial<Mueble> = {}) => m(id, x, zz, 0, giro, { zona, ...q });
m("hornoAlto", 32, 16.4); for (const x of [13, 23, 32, 41, 51]) m("viaducto", x, CZ, 0, 0);
// Coberturas de la nave: gruesas, y con hueco para rodearlas
m("barricade", 26, 44.6, 0, 0.1); m("barricade", 38, 44.6, 0, -0.1); m("barricade", 17.6, 36.8, 0, 1.4); m("barricade", 46.6, 27.4, 0, 1.7); m("lobo", 20.6, 25.4, 0, 0.6); m("lobo", 43.6, 38.6, 0, 2.2); m("pacas", 37.4, 40.6, 0, 0.3); m("cuba", 47.4, 37.4, 0, E); m("calderoFrio", 15.4, 27, 0, 0.4); m("barricade", 32, 29, 0, 0.05);
m("mesaMando", 9.1, 30, GA, E); m("mesaMando", 54.9, 30, GA, O); m("botonera", 24.4, 47.6, 0, N, { bateria: true }); m("botonera", 45.2, 24.4, 0, O, { bateria: true }); m("cuadro", 24.4, 11.36, 0, 0); m("cuadro", 40, 11.36, 0, 0); m("barrel", 55, 46.6, 0, 0); m("barrel", 9, 46.8, 0, 0); m("locker", 40.6, 48.5, 0, N); m("extinguisher", 27.4, 48.7, 0, N, { blando: true });
// Nave de carga: carbón, mineral y las tolvas
e("escombro", 13, 59.6, 0.3, TO); e("escombro", 13.4, 67.6, 1.4, TO, { variante: 1 }); e("lobo", 21.4, 62.6, 0.8, TO); e("barricade", 27.4, 66, 0.1, TO); e("barricade", 35.4, 61.4, 1.5, TO); e("barricade", 22, 57.6, 0.1, TO); e("pale", 37.6, 70, 0.1, TO); e("pallet", 26.6, 70.4, 0.3, TO); e("generator", 38.8, 68, O, TO); e("barrel", 9, 71, 0, TO); e("cart", 28.8, 59, 0.9, TO); e("cuadro", 18, 55.36, 0, TO); for (const x of [13, 20]) m("tolva", x, 63.6, 4.6, 0, { zona: TO });
e("barrel", 27, 78, 0, "acceso"); e("bancos", 36.4, 78.5, N, "acceso"); e("extinguisher", 37.7, 75, O, "acceso", { blando: true }); e("barrel", 29, 53.4, 0, "acceso");
e("cabina", 55.98, 62, O, MA); e("mesaMando", 47.6, 55.62, 0, MA); e("silla", 47.4, 57.4, N + 0.2, MA); e("rack", 52, 55.6, 0, MA); e("rack", 53, 55.6, 0, MA); e("mesaJuntas", 49, 64.6, 0, MA); e("archivador", 45, 71.5, N, MA); e("archivador", 45.6, 71.5, N, MA, { variante: 1 }); e("vending", 49.6, 71.4, N, MA, { bateria: true }); e("bancos", 52.6, 71.4, N, MA); e("plant", 41.7, 71.3, 0, MA); e("locker", 42.6, 55.5, 0, MA); e("estanteria", 55.4, 68, O, MA);

// ---------- Letreros, rayas y suciedad ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", ancho: number, alto: number, zona = NA, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", color?: string) => z.letrero({ texto: T(es, en), x, y, z: zz, mira, ancho, alto, zona, estilo, color });
l("HORNO ALTO 1", "BLAST FURNACE 1", 46, 9.4, 11.04, "s", 9, 1.3, NA, "letras"); l("CONTROL", "CONTROL", 39.96, 2.95, 65, "o", 2, 0.42, TO); l("HORNO ALTO", "BLAST FURNACE", 32, 5.7, 55.04, "s", 5, 0.8, TO, "letras"); l("SALIDA", "EXIT", 12, 3.4, 11.04, "s", 1.8, 0.42); l("PIQUERA", "TAPHOLE", 40, 2.7, 11.04, "s", 1.8, 0.4);
l("CALDERO OESTE", "WEST LADLE", 8.04, GA + 2.5, 30, "e", 2.2, 0.44); l("CALDERO ESTE", "EAST LADLE", 55.96, GA + 2.5, 30, "o", 2.2, 0.44); l("LA MÁQUINA LO PARA; LAS BALAS LO MATAN", "MACHINES STOP IT; BULLETS KILL IT", 52.4, 2.45, 55.04, "s", 3, 0.6, MA, "aviso");
const marco = (x: number, zz: number, w: number, d: number, color = 0xe0901c) => ({ puntos: [[x - w / 2, zz - d / 2], [x + w / 2, zz - d / 2], [x + w / 2, zz + d / 2], [x - w / 2, zz + d / 2], [x - w / 2, zz - d / 2]] as [number, number][], y: 0, color, ancho: 0.12, zona: NA });
n.rayas = [...n.escorias.map((q) => marco((q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0, q.z1 - q.z0, q.eterna ? 0xb8402a : 0xe0901c)), marco(37.6, 25.6, 2.6, 2.3), marco(26.4, 39, 2.6, 2.3), { puntos: [[32, 71.6], [32, 65], [39.6, 65]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: TO }, { puntos: [[32, 65], [32, 55.4]], y: 0, color: 0xc9a23a, ancho: 0.13, zona: TO }];
n.manchas = [[24, 20, 4, 3], [40, 20, 4, 3], [18, 32, 4, 3], [46, 32, 4, 3], [32, 36, 5, 3], [28, 46, 4, 3], [38, 40, 4, 3], [22, 42, 4, 3]].map(([x, zz, w, d], i) => ({ tipo: (["scorch", "stain", "crack", "scorch"] as const)[i % 4], x, z: zz, w, d, y: 0, giro: i * 0.8, zona: NA }));
n.manchas.push(...[[18, 60, 5, 3], [30, 63, 4, 3], [22, 68, 4, 3], [35, 57, 3, 3]].map(([x, zz, w, d], i) => ({ tipo: (["scorch", "stain"] as const)[i % 2], x, z: zz, w, d, y: 0, giro: i, zona: TO })));

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q), farol = (x: number, y: number, zz: number, giro: number, color: number, k: number, zona = NA) => L({ tipo: "bulkhead", x, y, z: zz, giro, zona, color, k, de: S }), foco = (x: number, y: number, zz: number, color: number, k: number, alcance: number, zona = NA) => L({ tipo: "flood", x, y, z: zz, zona, color, k, de: S, oculta: true, alcance });
for (const [x, zz] of [[17, 21], [47, 21], [17, 43], [47, 43], [32, 43]] as const) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 3, zona: NA, color: FOCO, k: 62, de: S, alcance: 31 }); for (const [x, zz] of [[18, 32], [32, 32], [46, 32]] as const) foco(x, 6, zz, SODIO, 7, 15);
foco(32, 3.4, 23, HORNO, 15, 21); foco(25.6, 5, 16, HORNO, 8, 15); foco(38.4, 5, 16, HORNO, 8, 15); foco(9.6, GA + 2.6, 30, SODIO, 2.6, 9); foco(54.4, GA + 2.6, 30, SODIO, 2.6, 9);
farol(8.05, 3, 44, E, SODIO, 1.4); farol(55.95, 3, 44, O, SODIO, 1.4); farol(10, 3.1, 11.05, 0, VERDE, 1.6); farol(24.4, 3, 11.05, 0, ROJA, 1.5); farol(40, 3.2, 11.05, 0, ROJA, 1.5); for (const x of [22, 42]) farol(x, 3, 48.95, N, SODIO, 1.4);
for (const [x, zz] of [[15, 60], [15, 68], [27, 63], [36, 58], [35, 69]] as const) L({ tipo: "bell", x, y: 6.4, z: zz, cuelga: 0.8, zona: TO, color: x < 20 ? SODIO : FOCO, k: 5, de: S, alcance: 15 }); L({ tipo: "tubes", x: 32, y: 4, z: 76, zona: "acceso", color: PAPEL, k: 1, de: S }); L({ tipo: "bell", x: 32, y: 5, z: 52, cuelga: 0.6, zona: "acceso", color: HORNO, k: 1.8, de: S });
for (const [x, zz] of [[45, 60], [52, 60], [45, 67], [52, 67]] as const) L({ tipo: "louver", x, y: 3.2, z: zz, zona: MA, color: PAPEL, k: 0.85, de: S }); L({ tipo: "louver", x: 12, y: 3, z: 7, zona: "salida", color: PAPEL, k: 1, de: S });

// ---------- Lo que se hace ----------
const tira = (id: string, marca: string, x: number, y: number, zz: number, mira: "n" | "s" | "e" | "o", es: string, en: string, forma: "palanca" | "nada") => ({ id, x, y, z: zz, mira, zona: NA, usar: T(es, en), al: [{ hacer: "marca" as const, id: marca }, { hacer: "sonido" as const, id: "cerrojo" as const }], forma, radio: 1.8 });
n.aparatos = [
  { id: "paso", x: 47.6, y: 1.15, z: 55.92, mira: "s", zona: MA, usar: T("Abrir la nave del horno", "Open the furnace hall"), al: [{ hacer: "marca", id: "paso" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "jefe" }], forma: "terminal", radio: 1.8 },
  tira("caldO", "cae:caldO", 9.42, GA + 1.15, 30, "e", "Volcar el caldero oeste", "Tip the west ladle", "palanca"), tira("caldE", "cae:caldE", 54.58, GA + 1.15, 30, "o", "Volcar el caldero este", "Tip the east ladle", "palanca"),
  tira("bobN", "suelta:bobN", 45.08, 1.3, 24.4, "o", "Mandar la bobina norte", "Send the north coil", "nada"), tira("bobS", "suelta:bobS", 24.4, 1.3, 47.48, "n", "Mandar la bobina sur", "Send the south coil", "nada"), tira("colada", "cae:colada", 40, 1.35, 11.7, "s", "Abrir la piquera", "Open the taphole", "palanca"),
  { id: "cabina", x: 56, y: 1.35, z: 62, mira: "o", zona: MA, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 8.02, y: 1.5, z: 22, mira: "e", zona: NA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 55.98, y: 1.5, z: 22, mira: "o", zona: NA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 36.4, y: 1.5, z: 48.98, mira: "n", zona: NA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
];
n.cofres = [{ id: "carga", x: 9.2, z: 56.4, giro: E, zona: TO }, { id: "mando", x: 55, z: 57, giro: O, zona: MA }];
n.pasos = [
  { id: "mando", texto: T("Abre la nave del horno desde la sala de control", "Open the furnace hall from the control room"), en: [47.6, 1.4, 56.8] },
  { id: "jefe", texto: T("Entra en la nave y destruye el mech", "Enter the hall and destroy the mech"), en: [32, 1.4, 38.6] }, { id: "salir", texto: T("Sal en el montacargas", "Leave in the lift"), en: [12, 1.4, 7], salida: true },
];
n.juntos = [{ necesita: [FIN], al: [{ hacer: "cumple", tipo: "boss" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "salir" }] }];
n.encuentros = [
  { id: "carga", zona: TO, puesto: true, tropa: [{ tipo: "cyberrifle", x: 24.4, z: 60, mira: "e" }, { tipo: "cyberpistol", x: 36.6, z: 63.6, mira: "o" }, { tipo: "cybershotgun", x: 17.6, z: 65, mira: "e" }, { tipo: "cyberblade", x: 30, z: 57, mira: "s" }] }, { id: "mando", zona: MA, puesto: true, tropa: [{ tipo: "cybershock", x: 51.6, z: 61, mira: "o" }, { tipo: "cyberpistol", x: 45, z: 69, mira: "n" }] },
  { id: "jefe", zona: NA, tropa: [{ tipo: "mech", x: 32, z: 34.8 }] }, { id: "refuerzo", zona: NA, tropa: [{ tipo: "cyberpistol", x: 12.8, z: 39, tras: 4 }, { tipo: "cyberpistol", x: 54, z: 26.6, tras: 6 }] }, { id: "refuerzo2", zona: NA, tropa: [{ tipo: "drone", x: 24, z: 14, tras: 4 }, { tipo: "cyberblade", x: 51.4, z: 39.4, tras: 7 }] },
];
n.disparadores = [{ id: "inicio", x0: 26, z0: 72, x1: 38, z1: 79, al: [{ hacer: "paso", id: "mando" }] }, { id: "dentro", x0: 24, z0: 38, x1: 40, z1: 47.4, al: [{ hacer: "marca", id: "dentro" }, { hacer: "encuentro", id: "jefe" }, { hacer: "sonido", id: "alarma" }] }, { id: "salida", x0: 9, z0: 4, x1: 15, z1: 9.4, necesita: [FIN], al: [{ hacer: "ganar" }] }];
export const E2N10 = z.acaba();
