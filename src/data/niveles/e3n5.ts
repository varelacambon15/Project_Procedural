// Etapa 3 · Nivel 5. Taller de restauración. La sala está partida por un hundimiento y los proyectores enseñan cómo era: el puente que
// hubo y la escalera que ya no está se pisan mientras dure la luz, y solo hay corriente para uno. Tranquilo hasta que el plano está
// completo; entonces se enciende el tercero, y con la sala vieja vuelve la gente que había en ella.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const NEUTRA = 0xf0ead8, FRIA = 0xd3e4ee, ORO = 0xffc060, AMBAR = 0xffa844;
const F = 4.2, B = 8.4, G = B + 2.6, TECHO = B + 6.2;

const z = new Lienzo(52, 72, 1, "e3-l5", {
  inicio: { x: 26, y: B, z: 69, mira: "n" }, niebla: { color: 0x0f1112, cerca: 32, lejos: 105 }, foco: [26, 44], alturas: [F, B, G], contrarreloj: 480, nombre: T("Taller de restauración", "Restoration workshop"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  recibidor: { nombre: T("Recibidor", "Reception"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x37444a, 0xa6aca6], piso: 0x666a68 }, ambiente: [[0.085, 0.09, 0.09], [0.165, 0.17, 0.17]] },
  taller: { nombre: T("Taller", "Workshop"), muro: "yeso", piso: "terrazo", cielo: "vigas", tintes: { muro: [0x37444a, 0xa6aca6], piso: 0x74746c, cielo: 0x40464a }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.155, 0.165]] },
  hundido: { nombre: T("Hundimiento", "Cave-in"), muro: "hormigon", piso: "pizarra", cielo: "vigas", tintes: { muro: [0x4d4c49, 0x6f6d68], piso: 0x44423f }, ambiente: [[0.06, 0.06, 0.065], [0.115, 0.12, 0.13]] },
  muelle: { nombre: T("Muelle del pozo", "Well landing"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.155, 0.17]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
};
const CO = "recibidor", TA = "taller", HU = "hundido", MU = "muelle", PO = "pozo";
// ---------- La planta: el taller, partido en dos por un hundimiento de 8 m; abajo, un muro con una puerta que se descorre desde el este ----------
z.pinta(0, r(20, 60, 32, 71), s(CO, B, B + 3.6)); z.pinta(0, r(24, 59, 28, 60), s(CO, B, B + 2.8));
z.pinta(0, r(12, 46, 40, 59), s(TA, B, TECHO)); z.pinta(0, r(12, 28, 40, 38), s(TA, B, TECHO)); z.pinta(0, r(12, 38, 32, 46), s(HU, F, TECHO)); z.pinta(0, r(33, 38, 40, 46), s(HU, F, TECHO)); z.pinta(0, r(32, 40, 33, 43), s(HU, F, F + 2.8));
z.pinta(0, r(18, 27, 22, 28), s(MU, B, B + 2.8)); z.pinta(0, r(10, 21, 26, 27), s(MU, B, B + 4)); z.pinta(0, r(26, 21, 39, 27), s(MU, F, B + 4)); z.pinta(0, r(10, 20, 26, 21), s(MU, B + 0.9, B + 3.6)); z.pinta(0, r(8, 11, 28, 20), s(PO, 0.5, B + 12));
n.ventanas = [{ eje: "z", en: 20.5, a: 10, b: 26, y0: B + 0.9, y1: B + 3.6, zona: MU }];
n.escaleras = [{ x: 32.4, z: 24, y0: F, y1: B, ancho: 2.8, sube: "o", zona: MU }, { x: 13.4, z: 39.6, y0: F, y1: B, ancho: 2.4, sube: "s", zona: HU }, { x: 38.6, z: 44.4, y0: F, y1: B, ancho: 2.4, sube: "n", zona: HU }];
const bar = (x0: number, z0: number, x1: number, z1: number, zona: string, y = B) => n.barandas.push({ x0, z0, x1, z1, y, zona });
bar(26, 21, 26, 22.5, MU); bar(26, 25.5, 26, 27, MU); bar(14.8, 46, 22, 46, TA); bar(26, 46, 32, 46, TA); bar(33, 46, 40, 46, TA); bar(12, 38, 22, 38, TA); bar(26, 38, 32, 38, TA); bar(33, 38, 37.2, 38, TA);
n.pasarelas.push({ x0: 24, z0: 28, x1: 40, z1: 30.4, y: G, zona: TA }); bar(24, 28, 24, 30.4, TA, G); bar(24, 30.4, 29.8, 30.4, TA, G); bar(32.2, 30.4, 40, 30.4, TA, G);
n.puertas = [
  { id: "entrada", x: 26, z: 59.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: CO, tipo: "carga", rotulo: T("TALLER", "WORKSHOP") },
  { id: "abajo", x: 32.5, z: 41.5, y: F, ancho: 2, alto: 2.3, eje: "z", zona: HU, cierre: "otroLado", desde: "e" },
  { id: "salida", x: 20, z: 27.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: MU, tipo: "carga", cierre: "guion", rotulo: T("AL POZO", "TO THE WELL") },
];

// ---------- Muebles de ahora ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona: string = TA, y = B, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
m("mostrador", 23, 65, E, CO); m("sofa", 30.4, 65, O, CO); m("fichero", 20.34, 69, E, CO); m("fichero", 31.66, 68.4, O, CO, B, { variante: 1 }); m("cart", 29.6, 61.4, 0.4, CO); m("cajas", 21.2, 61, 0.2, CO);
m("mesaTaller", 18, 53); m("mesaTaller", 34.4, 50.4, E, TA, B, { variante: 1 }); m("mesaTaller", 34.4, 55, E); m("planero", 12.7, 50, E); m("planero", 12.7, 52, E, TA, B, { variante: 1 }); m("planero", 39.3, 53, O); m("fichero", 15, 58.66, N); m("casillero", 18, 58.7, N); m("casillero", 32, 58.7, N, TA, B, { variante: 1 }); m("cajas", 38.6, 57.6, 1.5); m("cart", 28.8, 53.6, 0.7); m("cajas", 13.4, 56.4, 0.1); m("cabina", 39.97, 48.4, O);
m("mesaTaller", 14.8, 34, E, TA, B, { variante: 1 }); m("mesaTaller", 36.4, 34.6, 0); m("planero", 12.7, 30, E); m("planero", 39.3, 36.2, O, TA, B, { variante: 1 }); m("casillero", 27.4, 28.3, 0); m("casillero", 36.6, 28.3, 0, TA, B, { variante: 1 }); m("cart", 17.8, 36.4, 1.1); m("cajas", 13, 36.8, 0.2); m("sacas", 23.4, 29, 0.2);
m("fichero", 38.6, 28.36, 0, TA, G); m("cajas", 25, 28.8, 0.1, TA, G); m("librero", 35.6, 28.25, 0, TA, G);
for (const [x, zz, g] of [[21.8, 40.4, 0.3], [29.4, 44, 1.9]] as const) m("cajas", x, zz, g, HU, F); m("estanteSala", 26, 39.2, 0.06, HU, F); m("cart", 18.8, 44.6, 0.8, HU, F); m("pale", 34.6, 39, 0.1, HU, F); m("barrel", 30.8, 39, 0, HU, F); m("sacas", 24, 44.8, 2.6, HU, F);
m("bancos", 11, 26.4, N, MU); m("fichero", 10.34, 24, E, MU); m("cart", 37, 22.4, 0.4, MU, F); m("cajas", 38, 26, 0.2, MU, F);
for (let k = 0; k < 6; k++) { const y = 3.6 + k * 2.9; for (const x of [10.2, 12.2, 14.2, 16.2, 19.8, 21.8, 23.8, 25.8]) if ((x * 5 + k * 3) % 7 > 1) m("librero", x, 11.3, 0, PO, y, { blando: true }); for (const zz of [13.4, 15.4, 17.4]) { m("librero", 8.3, zz, E, PO, y, { blando: true }); m("librero", 27.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 8, z0: 11, x1: 28, z1: 12.3, y, zona: PO }); }
m("bovedaPuerta", 18, 11.2, 0, PO, 0.5, { blando: true });

// ---------- Los proyectores: solo hay corriente para uno ----------
const proy = (x: number, zz: number, giro: number) => m("proyectorSala", x, zz, giro); proy(29, 48.6, 2.5); proy(25.6, 35, 1.9); proy(26, 57.6, N);
const q = (id: Mueble["id"], x: number, zz: number, giro = 0, variante: 0 | 1 = 0): Mueble => ({ id, x, z: zz, y: B, giro, zona: TA, variante });
n.proyecciones = [
  { id: "p1", zona: TA, con: "p1", suelos: [0, 1, 2, 3].map((i) => ({ x0: 22, x1: 26, z0: 38 + i * 2, z1: 40 + i * 2, y: B })), foco: [28.7, B + 1.5, 48.2], hacia: [24, B, 41.5] },
  { id: "p2", zona: TA, con: "p2", suelos: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ x0: 30, x1: 32, z0: 30.4 + (6 - i) * 0.64, z1: 30.4 + (7 - i) * 0.64, y: B + (i + 1) * (2.6 / 7) })), foco: [26.1, B + 1.5, 34.8], hacia: [31, B + 1.2, 32.6] },
  { id: "p3", zona: TA, con: "vieja", suelos: [], muebles: [q("mesaLectura", 23, 50.6, 0), q("mesaLectura", 29, 55.6, 0, 1), q("estanteSala", 21.6, 55.4, E), q("estanteSala", 31.2, 51, E, 1), q("estanteSala", 15.4, 48.4, 0), q("estanteSala", 26.4, 47.4, 0, 1), q("mesaReparto", 37, 47.6, 0)], foco: [26, B + 1.5, 57.1], hacia: [26, B + 0.8, 49] },
];

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("RESTAURACIÓN", "RESTORATION", 26, B + 3.2, 60.04, "s", 4.4, 0.5, CO, "letras"); l("ESTRATO 6", "STRATUM 6", 26, B + 2.5, 70.96, "n", 2.4, 0.6, CO); l("UN SOLO PROYECTOR A LA VEZ", "ONE PROJECTOR AT A TIME", 30.2, B + 1.9, 60.04, "s", 2.2, 0.8, CO, "aviso", ["La línea no da para más", "The line can't take more"]);
l("SUELO HUNDIDO", "FLOOR COLLAPSED", 38, B + 1.8, 46.04 + 12.92, "n", 2, 0.7, TA, "aviso"); l("AL POZO", "TO THE WELL", 20, B + 3.4, 28.04, "s", 3.4, 0.55, TA, "letras"); l("LO QUE SE VE SE PISA", "WHAT YOU SEE, YOU CAN STAND ON", 39.96, B + 2.3, 50.8, "o", 2.2, 0.7, TA, "nota"); l("ESTRATO 7", "STRATUM 7", 38.96, F + 2.6, 24, "o", 2.4, 0.6, MU);
n.manchas = [[26, 65, 3, 3, CO, B], [20, 49, 4, 3, TA, B], [30, 56, 3, 2, TA, B], [20, 33, 4, 3, TA, B], [24, 42, 5, 4, HU, F], [36, 42, 3, 3, HU, F], [16, 24, 4, 2, MU, B]].map(([x, zz, w, d, zona, y], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: y as number, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 20.02, y: B + 1.8, z: 66, giro: E, zona: CO, w: 1.8 }, { id: "extintorMural", x: 12.02, y: B + 1.3, z: 54.4, giro: E, zona: TA }, ...[[21, 50], [31, 48.4], [22, 34]].map(([x, zz], i) => ({ id: "papeles" as const, x, y: B + 0.01, z: zz, giro: i, zona: TA })), { id: "papeles", x: 27, y: F + 0.01, z: 42, giro: 2, zona: HU }];

// ---------- Luz: poca, para que mande la de los proyectores ----------
const L = (k: Lampara) => z.lampara(k);
for (const [x, zz] of [[18, 53], [34.4, 52.6], [26, 53], [15, 48.4], [36.6, 57], [21, 57.4], [30, 48], [14.8, 34], [36.4, 34], [22, 32], [29, 35.4]]) L({ tipo: "bell", x, y: TECHO, z: zz, cuelga: 2.6, zona: TA, color: NEUTRA, k: 6.4, de: S, alcance: 12 }); L({ tipo: "tubes", x: 34, y: TECHO, z: 29.4, cuelga: 0.9, zona: TA, color: FRIA, k: 2.4, de: S });
for (const [x, zz, g] of [[12.05, 44, E], [31.95, 44.6, O], [39.95, 41, O], [22, 45.95, N]]) L({ tipo: "bulkhead", x, y: F + 2.8, z: zz, giro: g, zona: HU, color: AMBAR, k: 2.4, de: S });
for (const zz of [63, 68]) L({ tipo: "slab", x: 26, y: B + 3.6, z: zz, zona: CO, color: NEUTRA, k: 3.2, de: S }); for (const x of [14, 22]) L({ tipo: "slab", x, y: B + 4, z: 24, zona: MU, color: FRIA, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 38.95, y: F + 3.4, z: 22.4, giro: O, zona: MU, color: AMBAR, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 34, y: F + 3.4, z: 26.95, giro: N, zona: MU, color: AMBAR, k: 2.6, de: S });
const foco = (x: number, y: number, zz: number, c: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona: PO, color: c, k, de: S, oculta: true, alcance });
for (const x of [12, 24]) { foco(x, B + 9, 15, FRIA, 13, 15); foco(x, B - 1, 15.6, FRIA, 5, 11); } foco(18, 5.2, 16, ORO, 17, 13); foco(18, 2.4, 15, ORO, 8, 8); for (let k = 0; k < 5; k++) L({ tipo: "sconce", x: 18, y: 5.4 + k * 2.9, z: 11.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });

for (const [x, zz, g] of [[12.05, 55, E], [39.95, 55, O], [12.05, 48.6, E], [22, 58.95, N], [30.4, 58.95, N], [12.05, 33, E], [39.95, 34, O]]) L({ tipo: "sconce", x, y: B + 2.7, z: zz, giro: g, zona: TA, color: ORO, k: 2.2, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id }), CERROJO: Efecto = { hacer: "sonido", id: "cerrojo" }, enciende = (id: string): Efecto => ({ hacer: "elige", marca: id, quita: ["p1", "p2", "vieja"].filter((k) => k !== id) });
const trozo = (id: string, x: number, y: number, zz: number, mira: Lado, zona: string, sig: string) => n.aparatos.push({ id, x, y, z: zz, mira, zona, usar: T("Coger el trozo del plano", "Take the piece of the plan"), al: [marca(id), { hacer: "sonido", id: "chapa" }, paso(sig)], forma: "nada", radio: 2.2 });
n.aparatos.push(
  { id: "enciende1", x: 28.2, y: B + 1.3, z: 49.2, mira: "s", zona: TA, usar: T("Encender el proyector: el puente", "Light the projector: the bridge"), falta: T("Toda la corriente se la lleva el proyector del fondo", "The far projector is drawing all the power"), necesita: ["corriente1"], al: [enciende("p1"), CERROJO, paso("trozo1")], repite: "p1", forma: "nada", radio: 2 },
  { id: "enciende2", x: 25, y: B + 1.3, z: 35.4, mira: "s", zona: TA, usar: T("Encender el proyector: la escalera (apaga el puente)", "Light the projector: the stairs (puts out the bridge)"), al: [enciende("p2"), CERROJO, paso("trozo2")], repite: "p2", forma: "nada", radio: 2 },
  { id: "mesa", x: 18, y: B + 1, z: 53.5, mira: "s", zona: TA, usar: T("Recomponer el plano en la mesa de luz", "Piece the plan together on the light table"), falta: T("Faltan trozos del plano", "Some pieces of the plan are missing"), necesita: ["trozo1", "trozo2", "trozo3"], al: [{ hacer: "quita", ids: ["corriente1"] }, enciende("vieja"), { hacer: "sonido", id: "alarma" }, paso("viejos"), { hacer: "tras", s: 1.6, al: [{ hacer: "encuentro", id: "viejos" }] }], forma: "nada", radio: 2 },
  { id: "cabina", x: 39.4, y: B + 1.35, z: 48.4, mira: "o", zona: TA, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 20.02, y: B + 1.5, z: 63, mira: "e", zona: CO, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 39.98, y: B + 1.5, z: 32, mira: "o", zona: TA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
trozo("trozo1", 36.2, B + 1, 35.1, "s", TA, "enciende2"); trozo("trozo2", 38.6, G + 1.4, 28.6, "s", TA, "trozo3"); trozo("trozo3", 34.6, F + 1, 39.5, "s", HU, "mesa");
n.cofres = [{ id: "taller", x: 13, z: 47.4, y: B, giro: E, zona: TA }, { id: "hundido", x: 30.6, z: 45, y: F, giro: N, zona: HU }, { id: "altillo", x: 33.4, z: 28.6, y: G, giro: 0, zona: TA }];
n.pasos = [
  { id: "enciende1", texto: T("El taller está partido en dos. El proyector enseña cómo era", "The workshop is split in two. The projector shows how it was"), en: [28.4, B + 1.4, 50.4] },
  { id: "trozo1", texto: T("Cruza por lo que ves y busca el plano de la bajada", "Cross on what you see and find the plan of the descent"), en: [36.2, B + 1.4, 36] },
  { id: "enciende2", texto: T("Falta un trozo arriba, y ya no hay escalera: usa el otro proyector", "There's a piece up top, and no stairs any more: use the other projector"), en: [25, B + 1.4, 36.4] },
  { id: "trozo2", texto: T("Sube por la escalera que hubo", "Climb the stairs that were there"), en: [38.4, G + 1.4, 29.5] },
  { id: "trozo3", texto: T("Sin puente, se vuelve por abajo: el último trozo cayó al hundimiento", "No bridge now, so back is down: the last piece fell into the cave-in"), en: [34.6, F + 1.4, 40.6] },
  { id: "mesa", texto: T("Recompón el plano en la mesa de luz", "Piece the plan together on the light table"), en: [18, B + 1.4, 54.4] },
  { id: "viejos", texto: T("Así estaba la sala el último día. Acaba con quienes la llenaban", "This is the room on its last day. Take out the people who filled it"), en: [26, B + 1.4, 53.4] },
  { id: "salir", texto: T("El puente ha vuelto: cruza y sal al pozo", "The bridge is back: cross it and leave by the well"), en: [36.5, F + 1.4, 24], salida: true },
];
const solo = (id: string, zona: string, tipo: string, x: number, zz: number, mira: Lado, y = B, ronda?: [number, number]) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y, mira, ronda }] });
solo("sur", TA, "cyberpistol", 22, 48, "n", B, [30, 50.4]); solo("norte", TA, "cyberrifle", 28.6, 33, "o", B, [19.4, 31]); solo("mesa2", TA, "cyberpistol", 34, 36.4, "e"); solo("altillo", TA, "cyberpistol", 36.6, 29.4, "o", G); solo("abajo1", HU, "cyberblade", 36, 43, "n", F); solo("abajo2", HU, "cybershotgun", 28, 42, "e", F); solo("abajo3", HU, "cyberpistol", 19, 42.4, "e", F);
type Q = [string, number, number, number]; n.encuentros.push({ id: "viejos", zona: TA, al: [marca("libre"), marca("corriente1"), enciende("p1"), { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }], tropa: ([["cyberpistol", 23, 48.6, 0], ["cyberpistol", 26, 53.4, 0.4], ["cyberblade", 32.6, 56, 1.2], ["cyberrifle", 14.6, 57, 5], ["cybershock", 37, 50.4, 7], ["cyberpistol", 25, 55.6, 12], ["cybershotgun", 30, 48.6, 14], ["cyberrifle", 37.6, 56, 18], ["cyberbreacher", 24, 57.4, 22]] as Q[]).map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: B, tras })) });
n.disparadores = [{ id: "inicio", x0: 20, z0: 60, x1: 32, z1: 71, y0: B - 1, al: [marca("corriente1"), paso("enciende1")] }, { id: "sale", x0: 34, z0: 21, x1: 39, z1: 27, y0: F - 1, y1: F + 3, necesita: ["libre"], al: [{ hacer: "ganar" }] }];
export const E3N5: Nivel = z.acaba();
