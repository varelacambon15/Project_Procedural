// Etapa 3 · Nivel 9. Copia maestra. Tres alas con un sello cada una: cada medio minuto el sello devuelve su ala a como estaba, y los caídos
// se levantan en su sitio. Matar solo compra tiempo para llegar al sello. El del centro restaura a quien pise su círculo cuando suena.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const NEUTRA = 0xf2eadb, FRIA = 0xd3e4ee, ORO = 0xffc060, AMBAR = 0xffa844;
const H = 6.4, G = 3.36;

const z = new Lienzo(60, 77, 1, "e3-l9", {
  inicio: { x: 30, y: 0, z: 72.4, mira: "n" }, niebla: { color: 0x11120f, cerca: 34, lejos: 100 }, foco: [30, 51], alturas: [0, G], contrarreloj: 540, nombre: T("Copia maestra", "Master copy"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, techo = H) => ({ zona, suelo: 0, techo });
const sala = (nombre: [string, string], a: number, b: number, piso = 0x6c6a62, q: Partial<Nivel["zonas"][string]> = {}): Nivel["zonas"][string] => ({ nombre: T(...nombre), muro: "yeso", piso: "terrazo", cielo: "vigas", tintes: { muro: [a, b], piso, cielo: 0x3c4038 }, ambiente: [[0.1, 0.1, 0.098], [0.19, 0.19, 0.185]], ...q });
n.zonas = {
  recibidor: sala(["Depósito legal", "Legal deposit"], 0x37444a, 0xa6aca6, undefined, { cielo: "placas" }), centro: sala(["Sala de la copia maestra", "Master copy hall"], 0x2f4a40, 0xb0ac9c),
  oeste: sala(["Ala de actas", "Records wing"], 0x4a3a30, 0xaea692), este: sala(["Ala de planos", "Plans wing"], 0x36444e, 0xa8adac), norte: sala(["Ala de registros", "Registers wing"], 0x46323a, 0xaca49c),
  salida: { nombre: T("Paso a la bóveda", "Passage to the vault"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.085, 0.088, 0.09], [0.16, 0.168, 0.18]] },
};
const RE = "recibidor", CE = "centro", OE = "oeste", ES = "este", NO = "norte", SA = "salida";
z.pinta(0, r(24, 65, 36, 75), s(RE, 3.6)); z.pinta(0, r(28, 64, 32, 65), s(RE, 2.8)); z.pinta(0, r(19, 40, 41, 64), s(CE));
z.pinta(0, r(3, 40, 18, 62), s(OE)); z.pinta(0, r(18, 49, 19, 53), s(OE, 3)); z.pinta(0, r(42, 40, 57, 62), s(ES)); z.pinta(0, r(41, 49, 42, 53), s(ES, 3)); z.pinta(0, r(16, 20, 44, 39), s(NO)); z.pinta(0, r(28, 39, 32, 40), s(NO, 3));
z.pinta(0, r(28, 19, 32, 20), s(SA, 2.8)); z.pinta(0, r(21, 9, 39, 19), s(SA, 4.4));
// (el ala este tiene un altillo al fondo, y arriba está su sello)
n.pasarelas.push({ x0: 52, z0: 40, x1: 57, z1: 62, y: G, zona: ES }); n.barandas.push({ x0: 52, z0: 40, x1: 52, z1: 59.2, y: G, zona: ES }); n.escaleras.push({ x: 46.9, z: 60.6, y0: 0, y1: G, ancho: 2.4, sube: "e", zona: ES });
n.puertas = [
  { id: "entrada", x: 30, z: 64.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: RE, tipo: "carga", rotulo: T("COPIA MAESTRA", "MASTER COPY") },
  { id: "salida", x: 30, z: 19.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: SA, tipo: "carga", cierre: "guion", rotulo: T("BÓVEDA", "VAULT") },
];
// ---------- Los sellos ----------
n.sellos = [
  { id: "actas", zona: OE, x: 4.4, y: 0, z: 44, giro: E, cada: 34, encuentros: ["o1", "o2"], roto: "roto1", oye: 22 },
  { id: "planos", zona: ES, x: 55.6, y: G, z: 43, giro: O, cada: 34, encuentros: ["e1", "e2"], roto: "roto2", oye: 22 },
  { id: "registros", zona: NO, x: 18, y: 0, z: 21.6, giro: 0, cada: 38, encuentros: ["n1", "n2"], roto: "roto3", oye: 24 },
  { id: "maestro", zona: CE, x: 30, y: 0, z: 51, cada: 16, primero: 16, encuentros: [], roto: "roto4", con: "final", cura: true },
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
m("mostrador", 27, 69, E, RE); m("sofa", 34.4, 69, O, RE); m("fichero", 24.34, 73, E, RE); m("casillero", 35.7, 73.4, O, RE); m("cajas", 25.2, 66.2, 0.2, RE);
for (const [x, zz, g] of [[24, 46, 0.3], [36, 46, -0.3], [24, 57, -0.3], [36, 57, 0.3]] as const) m("mesaLectura", x, zz, g, CE, 0, { variante: (x > 30 ? 1 : 0) as 0 | 1 });
for (const x of [21.4, 25, 35, 38.6]) { m("estanteSala", x, 40.44, 0, CE, 0, { variante: (x > 30 ? 1 : 0) as 0 | 1 }); m("estanteSala", x, 63.56, N, CE); } m("cabina", 19.03, 59, E, CE); m("planero", 40.3, 57, O, CE); m("planero", 40.3, 45, O, CE, 0, { variante: 1 });
// (oeste: calles cruzadas de estanterías; hay que serpentear)
for (const x of [5.0, 8.4, 11.8]) m("estanteSala", x, 57.4, 0, OE); for (const x of [16.1, 12.7, 9.3]) m("estanteSala", x, 47.2, N, OE, 0, { variante: 1 }); m("mesaCensor", 12, 52, 0.2, OE); m("cart", 6, 52, 0.8, OE); m("librero", 14, 40.24, 0, OE); m("librero", 11.6, 40.24, 0, OE, 0, { variante: 1 }); m("fichero", 17.66, 43, O, OE); m("cajas", 16.6, 60.8, 0.2, OE);
// (este: planeros y mesas de luz, con el altillo al fondo)
m("mesaTaller", 46.4, 45, 0, ES); m("mesaTaller", 46.4, 55.4, 0, ES, 0, { variante: 1 }); m("planero", 49.8, 50, E, ES); m("planero", 44, 41, 0, ES); m("planero", 46, 41, 0, ES, 0, { variante: 1 }); m("fichero", 42.34, 58, E, ES); m("cart", 50.4, 42.4, 1, ES); for (const zz of [46.6, 49, 51.4]) m("librero", 56.76, zz, O, ES, G); m("cajas", 56, 60.6, 0.3, ES, G); for (const zz of [43, 47, 51]) m("casillero", 56.7, zz, O, ES);
// (norte: dos filas a lo ancho con el hueco cambiado de lado)
for (const x of [20.5, 24, 27.5, 31]) m("estanteSala", x, 27, 0, NO); for (const x of [39.5, 36, 32.5, 29]) m("estanteSala", x, 33, N, NO, 0, { variante: 1 }); m("mesaCensor", 38, 24, 0.2, NO); m("sacas", 42, 37, 1, NO); m("cart", 21, 35, 0.5, NO); m("casillero", 43.7, 28, O, NO); m("fichero", 16.34, 30, E, NO); m("trituradora", 42.6, 21, 0, NO);
m("bancos", 25, 18.4, N, SA); m("fichero", 38.66, 14, O, SA); m("cajas", 22.2, 10.2, 0.2, SA); m("bovedaPuerta", 30, 9.2, 0, SA, 0, { blando: true });

// ---------- Letreros ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("COPIA MAESTRA", "MASTER COPY", 30, 3.2, 65.04, "s", 3.6, 0.42, RE, "letras"); l("AQUÍ NADA SE PIERDE", "NOTHING IS LOST HERE", 34.2, 1.9, 65.04, "s", 2.2, 0.8, RE, "aviso", ["El sello lo devuelve todo a su sitio", "The seal puts everything back"]);
l("ACTAS", "RECORDS", 19.04, 3.6, 51, "e", 2.4, 0.5, CE, "letras"); l("PLANOS", "PLANS", 40.96, 3.6, 51, "o", 2.4, 0.5, CE, "letras"); l("REGISTROS", "REGISTERS", 30, 3.6, 40.04, "s", 3, 0.5, CE, "letras"); l("ESTRATO 12", "STRATUM 12", 38.96, 2.4, 16.6, "o", 1.8, 0.5, SA);
n.manchas = [[30, 70, 3, 3, RE], [25, 51, 4, 3, CE], [36, 52, 4, 3, CE], [10, 54, 4, 3, OE], [47, 50, 4, 3, ES], [28, 30, 4, 3, NO], [30, 14, 4, 2, SA]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: 0, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 24.02, y: 1.8, z: 70.6, giro: E, zona: RE, w: 1.8 }, ...([[27, 54, CE], [33, 47, CE], [8, 50, OE], [45, 49, ES], [34, 30, NO], [22, 30, NO]] as const).map(([x, zz, zona], i) => ({ id: "papeles" as const, x, y: 0.01, z: zz, giro: i, zona }))];

// ---------- Luz ----------
const L = (k: Lampara) => z.lampara(k);
for (const [x, zz] of [[24, 45], [36, 45], [24, 58], [36, 58]]) L({ tipo: "pendant", x, y: H, z: zz, cuelga: 2, zona: CE, color: NEUTRA, k: 7, de: S, alcance: 12 });
for (const [x, zz] of [[7, 44], [14, 44], [7, 52], [14, 52], [10, 60]]) L({ tipo: "bell", x, y: H, z: zz, cuelga: 2.2, zona: OE, color: ORO, k: 5.5, de: S, alcance: 11 });
for (const [x, zz] of [[46, 43], [46, 50], [46, 57], [54.4, 46], [54.4, 56]]) L({ tipo: "bell", x, y: H, z: zz, cuelga: 1.4, zona: ES, color: FRIA, k: 5.5, de: S, alcance: 11 });
for (const x of [20, 30, 40]) for (const zz of [23.6, 30, 36.4]) L({ tipo: "bell", x, y: H, z: zz, cuelga: 2.2, zona: NO, color: x === 30 ? NEUTRA : ORO, k: 4.6, de: S, alcance: 11 });
for (const zz of [45, 49.6]) L({ tipo: "bulkhead", x: 56.95, y: 2.6, z: zz, giro: O, zona: ES, color: AMBAR, k: 2.2, de: S }); for (const zz of [68, 73]) L({ tipo: "slab", x: 30, y: 3.6, z: zz, zona: RE, color: NEUTRA, k: 3.2, de: S }); for (const x of [26, 34]) L({ tipo: "slab", x, y: 4.4, z: 14, zona: SA, color: FRIA, k: 3.4, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id });
const ROMPE = T("Romper el sello", "Break the seal"), rompe = (k: number, x: number, y: number, zz: number, mira: Lado, zona: string) => n.aparatos.push({ id: `sello${k}`, x, y: y + 1.2, z: zz, mira, zona, usar: ROMPE, al: [marca(`roto${k}`)], forma: "nada", radio: 2.1 });
rompe(1, 4.9, 0, 44, "e", OE); rompe(2, 55.1, G, 43, "o", ES); rompe(3, 18, 0, 22.1, "s", NO);
n.aparatos.push(
  { id: "enciende", x: 30, y: 1.2, z: 51.5, mira: "s", zona: CE, usar: T("Despertar el sello maestro", "Wake the master seal"), falta: T("Aún responde a otros sellos", "It still answers to other seals"), necesita: ["tres"], al: [marca("final"), { hacer: "sonido", id: "alarma" }, paso("aguanta"), { hacer: "tras", s: 2, al: [{ hacer: "encuentro", id: "final" }] }], forma: "nada", radio: 2.1 },
  { id: "sello4", x: 30, y: 1.2, z: 50.5, mira: "n", zona: CE, usar: ROMPE, falta: T("Todavía te hace falta", "You still need it"), necesita: ["libre"], al: [marca("roto4"), { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }], forma: "nada", radio: 2.1 },
  { id: "cabina", x: 19.6, y: 1.35, z: 59, mira: "e", zona: CE, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 24.02, y: 1.5, z: 67.4, mira: "e", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 34, y: 1.5, z: 38.98, mira: "n", zona: NO, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = [{ id: "actas", x: 4, z: 60.6, y: 0, giro: E, zona: OE }, { id: "planos", x: 56, z: 54.6, y: G, giro: O, zona: ES }, { id: "registros", x: 43, z: 24, y: 0, giro: O, zona: NO }];
const TRES = ["roto1", "roto2", "roto3"], SITIO: [string, [number, number, number]][] = [["roto1", [6, 1.4, 44]], ["roto2", [54, G + 1.4, 43]], ["roto3", [18, 1.4, 23.2]]];
n.pasos = [
  { id: "sellos", texto: T("Los que caen vuelven mientras su sello siga entero. Rompe los tres", "The fallen come back while their seal is whole. Break all three"), en: [30, 1.4, 54], cuenta: TRES, metas: SITIO },
  { id: "maestro", texto: T("Queda el del centro. Despiértalo", "One left, in the middle. Wake it"), en: [30, 1.4, 52.4] },
  { id: "aguanta", texto: T("Este te restaura a ti: pisa su círculo cuando suene. Acaba con ellos", "This one restores you: be in its circle when it sounds. Take them out"), en: [30, 1.4, 57] },
  { id: "rompe4", texto: T("Ya no lo necesitas. Rómpelo por detrás", "You don't need it any more. Break it from behind"), en: [30, 1.4, 49.4] },
  { id: "salir", texto: T("Nada vuelve ya. Sal por el ala norte, hacia la bóveda", "Nothing comes back now. Leave through the north wing, to the vault"), en: [30, 1.4, 13], salida: true },
];
type P = [string, number, number, Lado, number?, [number, number]?]; const pone = (id: string, zona: string, ...t: P[]) => n.encuentros.push({ id, zona, puesto: true, tropa: t.map(([tipo, x, zz, mira, y = 0, ronda]) => ({ tipo, x, z: zz, y, mira, ronda })) });
pone("c1", CE, ["cyberpistol", 27, 47, "s"], ["cyberpistol", 34, 51.4, "o"]);
pone("o1", OE, ["cyberpistol", 14.6, 54.4, "e"], ["cybershotgun", 8, 54.6, "e"]); pone("o2", OE, ["cyberrifle", 7, 49.4, "e"], ["cyberpistol", 10.4, 43.6, "s"]);
pone("e1", ES, ["cyberpistol", 45, 47.6, "o"], ["cyberblade", 48, 53, "o"]); pone("e2", ES, ["cyberrifle", 53.6, 50, "o", G, [53.6, 45]], ["cybershock", 54.4, 57, "s", G]);
pone("n1", NO, ["cyberrifle", 24, 36.4, "s"], ["cyberpistol", 36, 30, "o"]); pone("n2", NO, ["cybershotgun", 28, 30, "e"], ["cyberbreacher", 22, 24, "e"]);
type Q = [string, number, number, number]; n.encuentros.push({ id: "final", zona: CE, al: [marca("libre"), paso("rompe4")], tropa: ([["cyberpistol", 16.6, 51, 0], ["cyberpistol", 43.4, 51, 0.5], ["cyberrifle", 30, 37, 3], ["cyberblade", 16.6, 50, 7], ["cybershotgun", 43.4, 52, 10], ["cybershock", 30, 36.4, 15], ["cyberrifle", 16.6, 52, 19], ["cyberaxe", 43.4, 50, 24], ["cyberpistol", 31, 37, 27], ["cyberbreacher", 16.6, 51, 32], ["cybercaptain", 30, 36, 36]] as Q[]).map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: 0, tras })) });
n.disparadores = [{ id: "inicio", x0: 24, z0: 65, x1: 36, z1: 75, al: [paso("sellos")] }, { id: "sale", x0: 21, z0: 9, x1: 39, z1: 18, necesita: ["roto4"], al: [{ hacer: "ganar" }] }];
n.juntos = [{ necesita: TRES, al: [marca("tres"), paso("maestro")] }];
export const E3N9: Nivel = z.acaba();
