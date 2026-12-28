// Etapa 3 · Nivel 6. Cámara de cinta. Tres pasillos de cartuchos, cada uno con un brazo que lo lee de punta a punta: a quien lee, lo saben
// todos. Se pasa entre nicho y nicho, detrás de otro cuerpo o echándole un maniquí. La última cinta la guarda alguien que solo sale de su
// jaula cuando sabe dónde estás: esa vez hay que dejarse leer.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const NEUTRA = 0xf0ead8, FRIA = 0xcfe4ee, AMBAR = 0xffa844, ROJO = 0xff5a3c;
const B = 4.2, H = B + 4.8;

const z = new Lienzo(52, 75, 1, "e3-l6", {
  inicio: { x: 26, y: B, z: 71.4, mira: "n" }, niebla: { color: 0x0e1214, cerca: 32, lejos: 100 }, foco: [26, 44], alturas: [B], contrarreloj: 480, nombre: T("Cámara de cinta", "Tape vault"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, techo = H, suelo = B) => ({ zona, suelo, techo });
n.zonas = {
  esclusa: { nombre: T("Esclusa", "Airlock"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x37444a, 0xa6aca6], piso: 0x666a68 }, ambiente: [[0.085, 0.09, 0.09], [0.165, 0.17, 0.17]] },
  cinta: { nombre: T("Pasillos de cinta", "Tape aisles"), muro: "panel", piso: "tecnico", cielo: "vigas", tintes: { muro: [0x33454a, 0x74868a], piso: 0x66747a, cielo: 0x39444a }, ambiente: [[0.065, 0.078, 0.088], [0.12, 0.142, 0.16]] },
  maquinas: { nombre: T("Sala de máquinas de cinta", "Tape drive room"), muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x2f5148, 0xa4aaa0], piso: 0x7c8078 }, ambiente: [[0.085, 0.092, 0.09], [0.165, 0.175, 0.17]] },
  jaula: { nombre: T("Jaula del custodio", "Custodian's cage"), muro: "hormigon", piso: "chapa", cielo: "losa", tintes: { muro: [0x4a3634, 0x6e6a64], piso: 0x555a5c }, ambiente: [[0.075, 0.065, 0.062], [0.14, 0.13, 0.125]] },
  muelle: { nombre: T("Muelle del pozo", "Well landing"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.155, 0.17]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
};
const ES = "esclusa", CI = "cinta", MA = "maquinas", JA = "jaula", MU = "muelle", PO = "pozo";
// ---------- La planta: tres pasillos de 40 m a lo ancho, con las salas de máquinas entre uno y otro ----------
z.pinta(0, r(20, 63, 32, 73), s(ES, B + 3.6)); z.pinta(0, r(24, 62, 28, 63), s(ES, B + 2.8));
const pasillos = [56, 41, 26] as const; for (const a of pasillos) z.pinta(0, r(6, a, 46, a + 6), s(CI));
z.pinta(0, r(10, 48, 42, 55), s(MA, B + 3.8)); z.pinta(0, r(10, 33, 42, 40), s(MA, B + 3.8));
const PASOS: [number, number][] = [[12, 55], [37, 55], [25, 47], [38, 47], [12, 40], [37, 40], [25, 32], [38, 32]]; for (const [x, a] of PASOS) z.pinta(0, r(x, a, x + 3, a + 1), s(MA, B + 2.8));
const NICHOS: [number, number, number][] = [[13, 62, 0], [36, 62, 0], [12, 24, 1], [37, 24, 1]]; for (const [x, a] of NICHOS) z.pinta(0, r(x, a, x + 3, a + 2), s(CI, B + 2.8));
z.pinta(0, r(20, 19, 32, 25), s(JA, B + 3.8)); z.pinta(0, r(24, 25, 28, 26), s(JA, B + 2.8)); z.pinta(0, r(24, 18, 28, 19), s(MU, B + 2.8));
z.pinta(0, r(15, 12, 37, 18), s(MU, B + 4)); z.pinta(0, r(16, 11, 36, 12), s(MU, B + 3.6, B + 0.9)); z.pinta(0, r(15, 2, 37, 11), s(PO, B + 14, 0.5));
n.ventanas = [{ eje: "z", en: 11.5, a: 16, b: 36, y0: B + 0.9, y1: B + 3.6, zona: MU }];
n.puertas = [
  { id: "entrada", x: 26, z: 62.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: ES, tipo: "carga", rotulo: T("CINTA", "TAPE") },
  { id: "jaula", x: 26, z: 25.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: JA, tipo: "carga", cierre: "guion", rotulo: T("CUSTODIO", "CUSTODIAN") },
  { id: "salida", x: 26, z: 18.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: MU, tipo: "carga", cierre: "guion", rotulo: T("AL POZO", "TO THE WELL") },
];
// ---------- Los brazos ----------
const lee = (id: string, a: number, v: number, desde: number, q: Partial<NonNullable<Nivel["lectores"]>[number]> = {}) => ({ id, zona: CI, eje: "x" as const, x0: 6, x1: 46, z0: a, z1: a + 6, y: B, alto: 3.75, techo: H, v, desde, sin: "borradas", ...q });
n.lectores = [
  lee("l1", 56, 3, 0.95, { acude: ["acude1", "acude1b"] }),
  lee("l2", 41, 4.2, 0.6, { acude: ["acude2", "acude2b"], cebo: { con: "cebo", desde: [13.5, B, 39.4], en: [13.5, B, 43.6] } }),
  lee("l3", 26, 3, 0.1),
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona: string = MA, y = B, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
m("mostrador", 23, 67, E, ES); m("sofa", 30.4, 67, O, ES); m("fichero", 20.34, 71, E, ES); m("fichero", 31.66, 70.4, O, ES, B, { variante: 1 }); m("cajas", 21.2, 64.2, 0.2, ES);
// (cartuchos a los dos lados, menos en las bocas; y dos carros a media calle, que tapan de las balas pero no de la lectura)
const BOCA: Record<number, [number[], number[]]> = { 56: [[13.5, 38.5], [14.5, 26, 37.5]], 41: [[13.5, 38.5], [26.5, 39.5]], 26: [[13.5, 26, 38.5], [26.5, 39.5]] };
for (const a of pasillos) for (const [i, zz] of [a + 0.48, a + 5.52].entries()) for (let k = 0; k < 14; k++) { const x = 8.6 + k * 2.7; if (x < 44 && !BOCA[a][i].some((b) => Math.abs(b - x) < 3.5)) m("estanteria", x, zz, i ? N : 0, CI, B, { variante: (k % 2) as 0 | 1 }); }
for (const [x, zz, g] of [[21, 58.6, 0.1], [32, 60, 1.4], [20.4, 44.8, 0.2], [32.6, 43.4, 1.3], [19.6, 29.6, 0.1], [32.4, 28.4, 1.5]] as const) m("cart", x, zz, g, CI);
for (const [k, y] of [48, 33].entries()) {
  for (let i = 0; i < 5; i++) { m("unidadCinta", 18 + i * 1.14, y + 3.0, N, MA, B, { variante: (i % 2) as 0 | 1 }); m("unidadCinta", 18 + i * 1.14, y + 3.84, 0, MA, B, { variante: ((i + 1) % 2) as 0 | 1 }); }
  for (let i = 0; i < 4; i++) { m("unidadCinta", 31 + i * 1.14, y + 3.0, N, MA, B, { variante: (i % 2) as 0 | 1 }); m("unidadCinta", 31 + i * 1.14, y + 3.84, 0, MA, B, { variante: ((i + 1) % 2) as 0 | 1 }); }
  m("consolaCorreo", 10.6, y + 4.4, E); m("fichero", 10.34, y + 2, E); m("fichero", 41.66, y + 5, O, MA, B, { variante: 1 }); m("cajas", 28, y + 3.4, 0.3 + k); m("cart", 15.4, y + 1.6 + k, 0.8);
}
m("cabina", 41.97, 51, O);
m("unidadCinta", 6.44, 59, E, CI); m("unidadCinta", 45.56, 44, O, CI, B, { variante: 1 }); m("unidadCinta", 22.54, 19.44, 0, JA);
m("unidadCinta", 21.4, 19.44, 0, JA, B, { variante: 1 }); m("unidadCinta", 30.6, 19.44, 0, JA); m("mostrador", 30.6, 22.6, O, JA); m("planero", 20.8, 22.4, E, JA);
m("bancos", 16.6, 17.4, N, MU); m("fichero", 36.66, 15, O, MU); m("cajas", 35.8, 17, 0.2, MU);
for (let k = 0; k < 6; k++) { const y = 2.2 + k * 2.9; for (const x of [17.2, 19.2, 21.2, 23.2, 28.8, 30.8, 32.8, 34.8]) if ((x * 5 + k * 3) % 7 > 1) m("librero", x, 2.3, 0, PO, y, { blando: true }); for (const zz of [4.4, 6.4, 8.4]) { m("librero", 15.3, zz, E, PO, y, { blando: true }); m("librero", 36.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 15, z0: 2, x1: 37, z1: 3.3, y, zona: PO }); }
m("bovedaPuerta", 26, 2.2, 0, PO, 0.5, { blando: true });

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("CÁMARA DE CINTA", "TAPE VAULT", 26, B + 3.2, 63.04, "s", 4.4, 0.5, ES, "letras"); l("ESTRATO 7", "STRATUM 7", 26, B + 2.5, 72.96, "n", 2.4, 0.6, ES); l("PASILLO EN LECTURA", "AISLE BEING READ", 30.2, B + 1.9, 63.04, "s", 2.2, 0.8, ES, "aviso", ["Espera en los nichos", "Wait in the alcoves"]);
for (const [i, a] of pasillos.entries()) { l(`PASILLO ${i + 1}`, `AISLE ${i + 1}`, 6.04, B + 3.5, a + 3, "e", 2.4, 0.5, CI, "letras"); l(`PASILLO ${i + 1}`, `AISLE ${i + 1}`, 45.96, B + 3.5, a + 3, "o", 2.4, 0.5, CI, "letras"); }
l("LEE UN CUERPO CADA VEZ", "READS ONE BODY AT A TIME", 14.4 + 9, B + 2.3, 48.04, "s", 2.4, 0.7, MA, "nota"); l("EL CUSTODIO SOLO SALE SI SABE A POR QUIÉN", "THE CUSTODIAN ONLY COMES OUT IF THEY KNOW WHO FOR", 32.4, B + 2.3, 33.04, "s", 2.6, 0.9, MA, "nota"); l("ESTRATO 8", "STRATUM 8", 36.96, B + 2.4, 13.4, "o", 1.8, 0.5, MU);
n.manchas = [[26, 68, 3, 3, ES], [18, 59, 4, 3, CI], [34, 44, 4, 3, CI], [22, 29, 4, 3, CI], [29, 50, 3, 2, MA], [15, 37, 3, 2, MA], [26, 22, 3, 2, JA], [24, 15, 4, 2, MU]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: B, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 20.02, y: B + 1.8, z: 68.4, giro: E, zona: ES, w: 1.8 }, { id: "extintorMural", x: 41.98, y: B + 1.3, z: 49, giro: O, zona: MA }, { id: "papeles", x: 28, y: B + 0.01, z: 49.4, giro: 1, zona: MA }, { id: "papeles", x: 24, y: B + 0.01, z: 23, giro: 2, zona: JA }];
const FRANJA = 0xb0662a; n.rayas = NICHOS.map(([x, , norte]) => ({ puntos: [[x + 0.1, norte ? 26.2 : 61.8], [x + 2.9, norte ? 26.2 : 61.8]] as [number, number][], y: B, color: FRANJA, ancho: 0.16, zona: CI }));

// ---------- Luz ----------
const L = (k: Lampara) => z.lampara(k);
for (const a of pasillos) for (const x of [11, 21, 31, 41]) L({ tipo: "tubes", x, y: H, z: a + (x % 4 === 3 ? 1.6 : 4.4), cuelga: 0.5, zona: CI, color: FRIA, k: 5, de: S, alcance: 12 });
for (const [x, , norte] of NICHOS) L({ tipo: "bulkhead", x: x + 1.5, y: B + 2.4, z: norte ? 24.05 : 63.95, giro: norte ? 0 : N, zona: CI, color: AMBAR, k: 2.4, de: S });
for (const a of [48, 33]) for (const x of [14, 23, 31, 39]) L({ tipo: "slab", x, y: B + 3.8, z: a + 1.6, zona: MA, color: NEUTRA, k: 3, de: S });
for (const zz of [66, 71]) L({ tipo: "slab", x: 26, y: B + 3.6, z: zz, zona: ES, color: NEUTRA, k: 3.2, de: S }); for (const x of [23, 29]) L({ tipo: "cage", x, y: B + 3.8, z: 22, cuelga: 0.5, zona: JA, color: ROJO, k: 1.7, de: S }); L({ tipo: "tubes", x: 26, y: B + 3.8, z: 20.6, cuelga: 0.3, zona: JA, color: NEUTRA, k: 2.6, de: S }); for (const x of [20, 32]) L({ tipo: "slab", x, y: B + 4, z: 15, zona: MU, color: FRIA, k: 2.6, de: S });
const foco = (x: number, y: number, zz: number, c: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona: PO, color: c, k, de: S, oculta: true, alcance });
for (const x of [20, 32]) { foco(x, B + 10, 6.4, FRIA, 13, 15); foco(x, B + 2, 7, FRIA, 6, 12); } foco(26, 4, 7, 0xffc060, 16, 12); foco(26, 2, 6, 0xffc060, 8, 8); for (let k = 0; k < 5; k++) L({ tipo: "sconce", x: 26, y: 5.4 + k * 2.9, z: 2.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id }), CERROJO: Efecto = { hacer: "sonido", id: "cerrojo" };
const BORRA = T("Borrar la cinta", "Erase the tape"), cinta = (k: number, x: number, zz: number, mira: Lado, zona: string, al: Efecto[]) => n.aparatos.push({ id: `cinta${k}`, x, y: B + 1.3, z: zz, mira, zona, usar: BORRA, al: [marca(`borrada${k}`), CERROJO, ...al], forma: "nada", radio: 2 });
cinta(1, 6.9, 59, "e", CI, [paso("cinta2")]); cinta(2, 45.1, 44, "o", CI, [paso("leeme")]);
cinta(3, 22.54, 19.95, "s", JA, [marca("borradas"), { hacer: "sonido", id: "alarma" }, { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }]);
n.aparatos.push(
  { id: "maniqui", x: 13.5, y: B + 1.2, z: 38.9, mira: "n", zona: MA, usar: T("Empujar el maniquí al pasillo", "Push the dummy into the aisle"), al: [marca("cebo"), { hacer: "sonido", id: "chapa" }], forma: "nada", radio: 1.8 },
  { id: "cabina", x: 41.4, y: B + 1.35, z: 51, mira: "o", zona: MA, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 20.02, y: B + 1.5, z: 65.4, mira: "e", zona: ES, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 41.98, y: B + 1.5, z: 35, mira: "o", zona: MA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = [{ id: "maquinas1", x: 11, z: 49.2, y: B, giro: E, zona: MA }, { id: "maquinas2", x: 41, z: 39, y: B, giro: O, zona: MA }, { id: "jaula", x: 22, z: 24.2, y: B, giro: N, zona: JA }];
n.pasos = [
  { id: "cinta1", texto: T("Un brazo lee el pasillo: que no te lea. Borra la cinta del fondo", "An arm is reading the aisle: don't get read. Erase the tape at the end"), en: [7.7, B + 1.4, 59] },
  { id: "cinta2", texto: T("Cruza las máquinas y borra la cinta del pasillo 2", "Go through the drives and erase the tape in aisle 2"), en: [44.3, B + 1.4, 44] },
  { id: "leeme", texto: T("La última la guarda el custodio. En el pasillo 3, déjate leer: vendrá a por ti", "The custodian keeps the last one. In aisle 3, let yourself be read: they will come for you"), en: [26.5, B + 1.4, 30.2] },
  { id: "custodio", texto: T("Ya sabe dónde estás. Acaba con el custodio", "They know where you are. Take out the custodian"), en: [26.5, B + 1.4, 29] },
  { id: "cinta3", texto: T("Borra la última cinta, en la jaula", "Erase the last tape, in the cage"), en: [22.54, B + 1.4, 20.9] },
  { id: "salir", texto: T("Sin cintas, los brazos se paran. Sal al pozo", "With no tapes, the arms stop. Leave by the well"), en: [26, B + 1.4, 14.6], salida: true },
];
const solo = (id: string, zona: string, tipo: string, x: number, zz: number, mira: Lado, ronda?: [number, number]) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y: B, mira, ronda }] });
solo("pas1", CI, "cyberpistol", 11, 59.6, "e", [18, 59.6]); solo("maq1a", MA, "cyberpistol", 30, 53.6, "s"); solo("maq1b", MA, "cyberrifle", 16, 53.4, "o", [24, 53.4]); solo("pas2", CI, "cybershotgun", 30, 42.9, "e", [22, 42.9]); solo("maq2a", MA, "cyberblade", 27.8, 38.8, "n"); solo("maq2b", MA, "cyberrifle", 34, 34.4, "o", [16.6, 34.4]); solo("pas3", CI, "cyberpistol", 41, 29, "o", [34, 29.4]);
type Q = [string, number, number, number]; const viene = (id: string, zona: string, al: Efecto[] | undefined, ...q: Q[]) => n.encuentros.push({ id, zona, al, tropa: q.map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: B, tras })) });
viene("acude1", MA, undefined, ["cyberpistol", 13.5, 53.6, 0.4], ["cyberblade", 38.5, 53.6, 1]); viene("acude1b", MA, undefined, ["cyberrifle", 38.5, 53.6, 0.4]); viene("acude2", MA, undefined, ["cyberrifle", 26.4, 49.2, 0.4], ["cybershotgun", 39.5, 49.2, 1]); viene("acude2b", MA, undefined, ["cyberbreacher", 39.5, 49.2, 0.4]);
viene("custodio", JA, [marca("libre"), paso("cinta3")], ["cybercaptain", 26, 23.4, 0.5], ["cyberpistol", 23.6, 23.4, 0.9], ["cyberpistol", 28.4, 23.4, 1.2], ["cybershock", 26, 21.4, 5]);
n.disparadores = [{ id: "inicio", x0: 20, z0: 63, x1: 32, z1: 73, y0: B - 1, al: [paso("cinta1")] }, { id: "sale", x0: 15, z0: 12, x1: 37, z1: 18, y0: B - 1, necesita: ["borradas"], al: [{ hacer: "ganar" }] }];
n.juntos = [{ necesita: ["leido:l3", "borrada2"], al: [{ hacer: "abrir", puerta: "jaula" }, paso("custodio"), { hacer: "encuentro", id: "custodio" }] }];
export const E3N6: Nivel = z.acaba();
