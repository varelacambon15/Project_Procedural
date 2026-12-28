// Etapa 3 · Nivel 7. Pozo de libros. Se baja por dentro del pozo que se veía desde los otros niveles: seis galerías alrededor de un hueco de
// 25 m con cargas colgadas. Soltarlas (con el torno o cortando el cable de un tiro) aplasta a los de abajo, y abajo no hay más cobertura que
// lo que uno haya tirado.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Caida, Efecto, Lado, Lampara, Mueble, Nivel, PiezaId } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const NEUTRA = 0xf0ead8, FRIA = 0xcfe4ee, ORO = 0xffc060, AMBAR = 0xffa844;
const P = 4.2, y = (k: number) => k * P, ALTO = y(6), TECHO = ALTO + 6;

const z = new Lienzo(56, 60, 2, "e3-l7", {
  inicio: { x: 27, y: ALTO, z: 51, mira: "n" }, niebla: { color: 0x0d0f11, cerca: 34, lejos: 110 }, foco: [27, 29], alturas: [0, 1, 2, 3, 4, 5, 6].map(y), contrarreloj: 540, nombre: T("Pozo de libros", "Book well"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  recibidor: { nombre: T("Boca del pozo", "Well head"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x37444a, 0xa6aca6], piso: 0x666a68 }, ambiente: [[0.085, 0.09, 0.09], [0.165, 0.17, 0.17]] },
  pozo: { nombre: T("Pozo de libros", "Book well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5a4f45, 0x7a7064], piso: 0x46433f }, ambiente: [[0.1, 0.1, 0.104], [0.18, 0.184, 0.195]] },
  hueca: { nombre: T("Escalera de servicio", "Service stairs"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x4a4a48, 0x74726c], piso: 0x555a5c }, ambiente: [[0.07, 0.072, 0.075], [0.13, 0.135, 0.14]] },
  fondo: { nombre: T("Fondo del pozo", "Bottom of the well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x4d4c49, 0x6f6d68], piso: 0x3c3a38 }, ambiente: [[0.07, 0.066, 0.06], [0.135, 0.125, 0.11]] },
};
const RE = "recibidor", PO = "pozo", HU = "hueca", FO = "fondo";
// ---------- La planta: 26 × 26 m de pozo, galerías de 5 m de ancho y un hueco de 16 × 16 ----------
const X0 = 14, X1 = 40, Z0 = 16, Z1 = 42, HX0 = 19, HX1 = 35, HZ0 = 21, HZ1 = 37;
z.pinta(0, r(X0, Z0, X1, Z1), s(PO, 0, TECHO));
z.pinta(1, r(21, 43, 33, 54), s(RE, ALTO, ALTO + 3.6)); z.pinta(1, r(25, 42, 29, 43), s(RE, ALTO, ALTO + 2.8));
z.pinta(1, r(6, 20, 13, 37), s(HU, y(1), y(2) + 3.6)); z.pinta(1, r(13, 21, 14, 24), s(HU, y(2), y(2) + 2.8)); z.pinta(0, r(13, 33, 14, 36), s(HU, y(1), y(1) + 2.8));
z.pinta(0, r(22, 43, 32, 50), s(FO, 0, 3.4)); z.pinta(0, r(25, 42, 29, 43), s(FO, 0, 2.8)); z.pinta(0, r(41, 33, 47, 42), s(FO, 0, 3.4)); z.pinta(0, r(40, 34, 41, 37), s(FO, 0, 2.8));
z.pinta(0, r(25, 15, 29, 16), s(FO, 0, 2.8)); z.pinta(0, r(20, 6, 34, 15), s(FO, 0, 5));
const barra = (x0: number, z0: number, x1: number, z1: number, a: number, zona = PO) => n.barandas.push({ x0, z0, x1, z1, y: a, zona }), suelo = (x0: number, z0: number, x1: number, z1: number, a: number, zona = PO) => n.pasarelas.push({ x0, z0, x1, z1, y: a, zona });
// (de cada galería se baja por el lado contrario al que se llega: oeste, este, oeste… La 2 baja por la escalera de servicio)
const BAJA: Record<number, "o" | "e" | null> = { 6: "o", 5: "e", 4: "o", 3: "e", 2: null, 1: "e" };
for (let k = 1; k <= 6; k++) {
  const a = y(k), b = BAJA[k]; suelo(X0, Z0, X1, HZ0, a); suelo(X0, HZ1, X1, Z1, a);
  if (b === "o") { suelo(X0, HZ0, HX0, 26, a); suelo(X0 + 2.4, 26, HX0, 32.4, a); suelo(X0, 32.4, HX0, HZ1, a); n.escaleras.push({ x: X0 + 1.2, z: 32.4, y0: y(k - 1), y1: a, ancho: 2.3, sube: "n", zona: PO }); barra(X0 + 2.4, 26, X0 + 2.4, 32.4, a); barra(X0, 32.4, X0 + 2.4, 32.4, a); } else suelo(X0, HZ0, HX0, HZ1, a);
  if (b === "e") { suelo(HX1, HZ0, X1, 25.6, a); suelo(HX1, 25.6, X1 - 2.4, 32, a); suelo(HX1, 32, X1, HZ1, a); n.escaleras.push({ x: X1 - 1.2, z: 25.6, y0: y(k - 1), y1: a, ancho: 2.3, sube: "s", zona: PO }); barra(X1 - 2.4, 25.6, X1 - 2.4, 32, a); barra(X1 - 2.4, 25.6, X1, 25.6, a); } else suelo(HX1, HZ0, X1, HZ1, a);
  const pv = k === 4, ph = k === 2; if (pv) { barra(HX0, HZ0, 25.5, HZ0, a); barra(28.5, HZ0, HX1, HZ0, a); barra(HX0, HZ1, 25.5, HZ1, a); barra(28.5, HZ1, HX1, HZ1, a); suelo(25.5, HZ0, 28.5, HZ1, a); barra(25.5, HZ0, 25.5, HZ1, a); barra(28.5, HZ0, 28.5, HZ1, a); } else { barra(HX0, HZ0, HX1, HZ0, a); barra(HX0, HZ1, HX1, HZ1, a); }
  if (ph) { barra(HX0, HZ0, HX0, 27.5, a); barra(HX0, 30.5, HX0, HZ1, a); barra(HX1, HZ0, HX1, 27.5, a); barra(HX1, 30.5, HX1, HZ1, a); suelo(HX0, 27.5, HX1, 30.5, a); barra(HX0, 27.5, HX1, 27.5, a); barra(HX0, 30.5, HX1, 30.5, a); } else { barra(HX0, HZ0, HX0, HZ1, a); barra(HX1, HZ0, HX1, HZ1, a); }
}
suelo(6, 20, 13, 25.8, y(2), HU); n.escaleras.push({ x: 9.5, z: 32.2, y0: y(1), y1: y(2), ancho: 2.6, sube: "n", zona: HU }); barra(6, 25.8, 8.2, 25.8, y(2), HU); barra(10.8, 25.8, 13, 25.8, y(2), HU);
n.puertas = [
  { id: "entrada", x: 27, z: 42.5, y: ALTO, ancho: 4, alto: 2.8, eje: "x", zona: RE, tipo: "carga", rotulo: T("POZO", "WELL") },
  { id: "reja", x: 13.5, z: 22.5, y: y(2), ancho: 3, alto: 2.8, eje: "z", zona: HU, tipo: "carga", cierre: "guion", rotulo: T("SERVICIO", "SERVICE") },
  { id: "salida", x: 27, z: 15.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: FO, tipo: "carga", cierre: "guion", rotulo: T("CENSURA", "CENSORSHIP") },
];

// ---------- Cargas ----------
const carga = (id: string, pieza: PiezaId, x: number, zz: number, k: number, lado: Lado, giro = 0, cable = TECHO - 0.3, fondo = 0, baja = 1.4): Caida => {
  const [tx, tz, g, mira]: [number, number, number, Lado] = lado === "s" ? [x, HZ1 + 0.34, N, "s"] : lado === "n" ? [x, HZ0 - 0.34, 0, "n"] : lado === "o" ? [HX0 - 0.34, zz, E, "o"] : [HX1 + 0.34, zz, O, "e"];
  n.aparatos.push({ id: `suelta-${id}`, x: tx, y: y(k) + 1.0, z: tz, mira, zona: PO, usar: T("Soltar la carga", "Release the load"), al: [{ hacer: "marca", id }], forma: "nada", radio: 1.8 });
  return { id, zona: PO, pieza, x, z: zz, y: y(k) - baja, giro, cable, suelo: fondo, con: id, torno: { x: tx, y: y(k), z: tz, giro: g }, variante: (x > 27 ? 1 : 0) as 0 | 1 };
};
n.caidas = [
  carga("c1", "estanteSala", 27, 29, 6, "s", 0, undefined, y(4)), carga("c2", "estanteSala", 22, 25, 5, "o", 0.5), carga("c3", "estanteSala", 32, 33.4, 5, "e", 0.4),
  carga("peso", "archivador", 22.4, 34, 3, "s", 0), carga("c5", "estanteSala", 32, 24.4, 3, "n", -0.5), carga("c6", "planero", 23.4, 29, 1, "o", E, y(2) - 0.3, 0, 0.2), carga("c7", "planero", 30.8, 29, 1, "e", E, y(2) - 0.3, 0, 0.2),
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona: string = PO, a = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y: a, giro, zona, ...q });
m("mostrador", 24, 48, E, RE, ALTO); m("sofa", 31.4, 48, O, RE, ALTO); m("fichero", 21.34, 52, E, RE, ALTO); m("cajas", 22.2, 44.4, 0.2, RE, ALTO);
for (let k = 0; k <= 6; k++) {
  const a = y(k); for (let i = 0; i < 5; i++) { const x = 16.6 + i * 2.1, x2 = 39 - i * 2.1; if ((i + k) % 5 !== 2) m("librero", x, Z0 + 0.24, 0, PO, a, { variante: (i % 2) as 0 | 1 }); if ((i * 2 + k) % 5 !== 1) m("librero", x2 - 1.2, Z0 + 0.24, 0, PO, a); if ((i + k) % 5 !== 1 && x < 24) m("librero", x, Z1 - 0.24, N, PO, a, { variante: (i % 2) as 0 | 1 }); if ((i * 2 + k) % 5 !== 2 && x2 > 31) m("librero", x2 - 1.2, Z1 - 0.24, N, PO, a); }
  if (k && k !== 6) { m(k % 2 ? "cart" : "cajas", k % 2 ? 36.8 : 17, k % 2 ? 19 : 39.4, 0.4 * k, PO, a); m(k % 2 ? "fichero" : "cart", k % 2 ? 21 : 33, k % 2 ? 17 : 39.2, k % 2 ? 0.3 : 1.2, PO, a); }
}
m("cajas", 7, 36, 0.3, HU, y(1)); m("fichero", 6.34, 22, E, HU, y(2)); m("cabina", 7, 20.03, 0, HU, y(2));
m("cajas", 23.4, 48.6, 0.2, FO); m("sacas", 31, 49, 2, FO); m("fichero", 46.66, 40, O, FO); m("cart", 42.4, 40.6, 0.8, FO); m("bancos", 23, 14.4, N, FO); m("bovedaPuerta", 27, 6.2, 0, FO, 0, { blando: true });

// ---------- Letreros ----------
const l = (es: string, en: string, x: number, a: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y: a, z: zz, mira, ancho, alto, zona, estilo });
l("POZO DE LIBROS", "BOOK WELL", 27, ALTO + 3.2, 43.04, "s", 4.4, 0.4, RE, "letras"); l("CARGA SUSPENDIDA", "SUSPENDED LOAD", 31, ALTO + 1.8, 43.04, "s", 2.2, 0.8, RE, "aviso", ["Cae lo que se suelta y lo que se corta", "It falls if released, or if cut"]);
for (let k = 1; k <= 6; k++) l(`GALERÍA ${k}`, `GALLERY ${k}`, X0 + 0.04, y(k) + 3.2, 19, "e", 2, 0.45, PO, "letras"); l("EL PESO SUJETA LA REJA", "THE WEIGHT HOLDS THE GATE", X0 + 0.04, y(2) + 1.9, 26.4, "e", 2.2, 0.8, PO, "aviso", ["Se suelta desde la galería 3", "Release it from gallery 3"]); l("ESTRATO 9", "STRATUM 9", 27, 4.2, 6.04, "s", 3, 0.6, FO);
n.manchas = [[27, 29, 6, 5, PO, 0], [20, 19, 3, 3, PO, 0], [36, 39, 3, 3, PO, 0], [27, 46, 3, 3, FO, 0], [27, 11, 4, 3, FO, 0]].map(([x, zz, w, d, zona, a], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: a as number, giro: i * 0.8, zona: zona as string }));
n.adornos = [...[[22, 23], [31, 35], [26, 32], [33, 27], [20, 31]].map(([x, zz], i) => ({ id: "papeles" as const, x, y: 0.01, z: zz, giro: i, zona: PO })), { id: "corcho", x: 21.02, y: ALTO + 1.8, z: 46, giro: E, zona: RE, w: 1.8 }];

// ---------- Luz: cada galería con sus apliques, y abajo la bóveda encendida ----------
const L = (k: Lampara) => z.lampara(k);
for (let k = 1; k <= 6; k++) { const a = y(k) - 0.2; for (const [x, zz] of [[21, 18.5], [33, 18.5], [21, 39.5], [33, 39.5]]) L({ tipo: "bulkhead", x, y: a - 0.02, z: zz, zona: PO, color: k % 2 ? ORO : NEUTRA, k: 5, de: S, alcance: 12 }); for (const [x, g] of [[X0 + 0.05, E], [X1 - 0.05, O]] as const) L({ tipo: "sconce", x, y: y(k) + 2.6, z: 24, giro: g, zona: PO, color: ORO, k: 4, de: S, alcance: 12 }); }
for (const [x, zz] of [[21, 18], [33, 18], [21, 40], [33, 40]]) L({ tipo: "pendant", x, y: TECHO, z: zz, cuelga: 1.6, zona: PO, color: FRIA, k: 7, de: S, alcance: 16 });
for (const [x, a, zz, c, k, al] of [[27, 6, 25, ORO, 18, 17], [27, 6, 33, ORO, 18, 17], [27, 19, 22, FRIA, 13, 17], [27, 19, 36, FRIA, 13, 17]]) L({ tipo: "flood", x, y: a, z: zz, zona: PO, color: c, k, de: S, oculta: true, alcance: al });
for (const zz of [46, 51]) L({ tipo: "slab", x: 27, y: ALTO + 3.6, z: zz, zona: RE, color: NEUTRA, k: 3.2, de: S }); for (const a of [y(1) + 3.4]) L({ tipo: "bulkhead", x: 6.05, y: a, z: 34, giro: E, zona: HU, color: AMBAR, k: 3, de: S }); L({ tipo: "slab", x: 9.5, y: y(2) + 3.6, z: 23, zona: HU, color: FRIA, k: 2.8, de: S });
L({ tipo: "slab", x: 27, y: 3.4, z: 46, zona: FO, color: AMBAR, k: 2.8, de: S }); L({ tipo: "slab", x: 44, y: 3.4, z: 37, zona: FO, color: AMBAR, k: 2.8, de: S }); for (const x of [23, 31]) L({ tipo: "sconce", x, y: 3, z: 6.05, giro: 0, zona: FO, color: ORO, k: 3.4, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id });
n.aparatos.push(
  { id: "cabina", x: 7, y: y(2) + 1.35, z: 20.6, mira: "s", zona: HU, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 21.02, y: ALTO + 1.5, z: 49.6, mira: "e", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: X1 - 0.02, y: y(4) + 1.5, z: 35, mira: "o", zona: PO, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 6.02, y: y(1) + 1.5, z: 34.6, mira: "e", zona: HU, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = [{ id: "gal5", x: 27, z: 17.2, y: y(5), giro: 0, zona: PO }, { id: "gal3", x: 27, z: 40.8, y: y(3), giro: N, zona: PO }, { id: "servicio", x: 12, z: 36, y: y(1), giro: N, zona: HU }];
n.pasos = [
  { id: "baja", texto: T("Baja por el pozo. Lo que cuelga se puede soltar: debajo hay gente", "Climb down the well. What hangs can be released: there are people underneath"), en: [30, y(3) + 1.4, 38.6] },
  { id: "peso", texto: T("La reja de servicio la sujeta un contrapeso: suéltalo desde la galería 3", "A counterweight holds the service gate shut: release it from gallery 3"), en: [22.4, y(3) + 1.4, 38.6] },
  { id: "servicio", texto: T("Sigue bajando por la escalera de servicio, en la galería 2", "Keep going down the service stairs, on gallery 2"), en: [11, y(1) + 1.4, 34.6] },
  { id: "fondo", texto: T("Suelta lo que quede y baja al fondo: será tu única cobertura", "Release what is left and go down to the bottom: it will be your only cover"), en: [27, 1.4, 19] },
  { id: "aguanta", texto: T("Te esperaban. Acaba con ellos", "They were waiting. Take them out"), en: [27, 1.4, 27] },
  { id: "salir", texto: T("El fondo es tuyo. Sal por la puerta norte", "The bottom is yours. Leave through the north door"), en: [27, 1.4, 11], salida: true },
];
const solo = (id: string, tipo: string, x: number, zz: number, k: number, mira: Lado, ronda?: [number, number]) => n.encuentros.push({ id, zona: PO, puesto: true, tropa: [{ tipo, x, z: zz, y: y(k), mira, ronda }] });
solo("g5a", "cyberpistol", 27, 39, 5, "e", [33, 38.8]); solo("p4a", "cyberrifle", 27, 27.6, 4, "s"); solo("p4b", "cyberpistol", 26.8, 30.4, 4, "s"); solo("g4", "cybershotgun", 24, 18.6, 4, "o"); solo("g3", "cyberpistol", 36.4, 38.6, 3, "o"); solo("g2a", "cyberrifle", 24, 29, 2, "e", [31, 29]); solo("g2b", "cyberblade", 34, 19, 2, "o"); solo("g1", "cyberpistol", 30, 38.8, 1, "o", [20, 38.8]);
solo("f1", "cyberpistol", 22, 25.8, 0, "e"); solo("f2", "cybershotgun", 31.6, 33, 0, "o"); solo("f3", "cyberpistol", 22.8, 33.4, 0, "e");
type Q = [string, number, number, number]; n.encuentros.push({ id: "emboscada", zona: FO, al: [marca("libre"), { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }], tropa: ([["cyberpistol", 27, 45, 0], ["cyberrifle", 44, 36, 0.8], ["cyberblade", 25.6, 46.6, 2], ["cybershock", 43.6, 38.4, 6], ["cybershotgun", 28.4, 46.6, 8], ["cyberrifle", 27, 48, 13], ["cyberbreacher", 44.6, 35, 15], ["cyberpistol", 25.4, 45, 20], ["cyberaxe", 44, 39, 22]] as Q[]).map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: 0, tras })) });
n.disparadores = [
  { id: "inicio", x0: 21, z0: 43, x1: 33, z1: 54, y0: ALTO - 1, al: [paso("baja")] },
  { id: "gal3", x0: X0, z0: 36, x1: X1, z1: Z1, y0: y(3) - 0.5, y1: y(3) + 2.5, al: [paso("peso")] },
  { id: "gal1", x0: 6, z0: 32, x1: 19, z1: 37, y0: y(1) - 0.5, y1: y(1) + 2.5, al: [paso("fondo")] },
  { id: "abajo", x0: 20, z0: Z0, x1: X1, z1: Z1, y0: -1, y1: 2, al: [paso("aguanta"), { hacer: "sonido", id: "alarma" }, { hacer: "tras", s: 2, al: [{ hacer: "encuentro", id: "emboscada" }] }] },
  { id: "sale", x0: 20, z0: 6, x1: 34, z1: 14.4, y0: -1, y1: 3, necesita: ["libre"], al: [{ hacer: "ganar" }] },
];
n.juntos = [{ necesita: ["peso"], al: [{ hacer: "tras", s: 1.4, al: [{ hacer: "sonido", id: "golpe" }, { hacer: "abrir", puerta: "reja" }] }, paso("servicio")] }];
export const E3N7: Nivel = z.acaba();
