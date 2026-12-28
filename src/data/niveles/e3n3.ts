// Etapa 3 · Nivel 3. Depósito de compactos. Cinco bancos de armarios sobre raíles cierran el depósito de lado a lado y solo dejan una
// calle abierta en cada uno: los volantes la cambian de sitio. Lo que haya dentro cuando se cierra, se queda dentro. En el tercero te
// cierran la calle a ti, y en el último hay otro volante al otro lado y lo usan ellos.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const FRIA = 0xd3e4ee, NEUTRA = 0xf0ead8, ORO = 0xffc060, AMBAR = 0xffa844;
const F = 4.2, B = 8.4, TECHO = B + 5;

const z = new Lienzo(56, 94, 1, "e3-l3", {
  inicio: { x: 20, y: B, z: 91, mira: "n" }, niebla: { color: 0x101416, cerca: 34, lejos: 110 }, foco: [20, 50], alturas: [F, B], contrarreloj: 480, nombre: T("Depósito de compactos", "Compact shelving depot"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
const color = { muro: [0x3f4f50, 0x8b9490] as const, piso: 0x6b706e, cielo: 0x5a605f };
const tramo = (i: number, es: string, en: string) => ({ nombre: T(es, en), muro: "hormigon" as const, piso: "epoxi" as const, cielo: "vigas" as const, tintes: { ...color, muro: i % 2 ? ([0x4a5048, 0x8f958c] as const) : color.muro }, ambiente: [[0.075, 0.085, 0.09], [0.15, 0.165, 0.175]] as const });
n.zonas = {
  control: { nombre: T("Control de préstamo", "Loans desk"), muro: "yeso", piso: "epoxi", cielo: "placas", tintes: { muro: [0x3f4f50, 0xa7aca4], piso: 0x6b706e }, ambiente: [[0.09, 0.09, 0.085], [0.17, 0.17, 0.16]] },
  dep1: tramo(0, "Banco 1", "Bank 1"), dep2: tramo(1, "Banco 2", "Bank 2"), dep3: tramo(0, "Banco 3", "Bank 3"), dep4: tramo(1, "Banco 4", "Bank 4"), dep5: tramo(0, "Banco 5", "Bank 5"),
  muelle: { nombre: T("Muelle del pozo", "Well landing"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.155, 0.17]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
};

// ---------- La planta: de sur a norte, un pasillo y un banco, cinco veces ----------
const X0 = 7, X1 = 33, CO = "control", MU = "muelle", PO = "pozo";
/** Bancos: fondo (z0) de sus armarios, de 6 m, y el pasillo de delante (al sur). */
const BANCOS = [{ z: 70, zona: "dep1" }, { z: 59, zona: "dep2" }, { z: 48, zona: "dep3" }, { z: 37, zona: "dep4" }, { z: 25, zona: "dep5" }] as const;
z.pinta(0, r(13, 82, 27, 93), s(CO, B, B + 3.8)); z.pinta(0, r(18, 81, 22, 82), s(CO, B, B + 2.8));
z.pinta(0, r(X0, 70, X1, 81), s("dep1", B, TECHO)); z.pinta(0, r(X0, 59, X1, 70), s("dep2", B, TECHO)); z.pinta(0, r(X0, 48, X1, 59), s("dep3", B, TECHO)); z.pinta(0, r(X0, 37, X1, 48), s("dep4", B, TECHO)); z.pinta(0, r(X0, 18, X1, 37), s("dep5", B, TECHO));
// Muros que parten los pasillos: por eso importa qué calle está abierta
z.borra(0, r(17, 65, 18, 70)); z.borra(0, r(23, 54, 24, 59)); z.borra(0, r(13, 43, 14, 48)); z.borra(0, r(27, 43, 28, 48));
z.pinta(0, r(18, 17, 22, 18), s(MU, B, B + 2.8)); z.pinta(0, r(12, 11, 28, 17), s(MU, B, B + 4)); z.pinta(0, r(28, 11, 41, 17), s(MU, F, B + 4)); z.pinta(0, r(12, 10, 28, 11), s(MU, B + 0.9, B + 3.6)); z.pinta(0, r(10, 1, 30, 10), s(PO, 0.5, B + 12));
n.ventanas = [{ eje: "z", en: 10.5, a: 12, b: 28, y0: B + 0.9, y1: B + 3.6, zona: MU }];
n.escaleras = [{ x: 34.4, z: 14, y0: F, y1: B, ancho: 2.8, sube: "o", zona: MU }]; n.barandas = [{ x0: 28, z0: 11, x1: 28, z1: 12.5, y: B, zona: MU }, { x0: 28, z0: 15.5, x1: 28, z1: 17, y: B, zona: MU }];
n.puertas = [
  { id: "entrada", x: 20, z: 81.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: CO, tipo: "carga", rotulo: T("DEPÓSITO", "DEPOT") },
  { id: "salida", x: 20, z: 17.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: "dep5", tipo: "carga", cierre: "guion", rotulo: T("AL POZO", "TO THE WELL") },
];

// ---------- Bancos de armarios ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona = "dep1", y = B, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
const PASO = 5.1, IZQ = X0 + 1.2, HUECO = X1 - 1.2 - IZQ - 4 * PASO;
/** Centro de la calle `g` (0, la del oeste… 4, la del este). */
const calle = (g: number) => IZQ + g * PASO + HUECO / 2;
const marca = (b: number, g: number) => `b${b}g${g}`, abre = (b: number, g: number): Efecto => ({ hacer: "elige", marca: marca(b, g), quita: [0, 1, 2, 3, 4].filter((q) => q !== g).map((q) => marca(b, q)) });
const INICIO = [0, 4, 1, 4, 2];
BANCOS.forEach(({ z: z0, zona }, k) => {
  const b = k + 1, zc = z0 + 3; for (const x of [X0 + 0.55, X1 - 0.55]) m("compacto", x, zc, 0, zona); for (let x = X0 + 2; x < X1; x += 4) m("railes", Math.min(x, X1 - 2), zc, 0, zona, B, { blando: true });
  for (let i = 0; i < 4; i++) {
    const xc = (g: number): [number, number, number] => [IZQ + i * PASO + 2.5 + 0.05 + (i < g ? 0 : HUECO), B, zc];
    (n.corredizos ??= []).push({ id: `b${b}-${i}`, zona, piezas: [-2, -1, 0, 1, 2].map((x) => ({ id: "compacto" as const, x, z: 0, zona, variante: (Math.abs(x) === 2 ? 0 : 1) as 0 | 1 })), w: 5, h: 2.86, d: 6.04, v: 1.7, aplasta: true, sitios: [{ en: xc(INICIO[k]) }, ...[0, 1, 2, 3, 4].map((g) => ({ con: marca(b, g), en: xc(g) }))], volantes: [[0, 1.15, 3.12, 0], [0, 1.15, -3.12, N]] });
  }
});
/** Volante en su pie, delante de un banco: abre la calle `g`. */
const volante = (b: number, g: number, zz: number, mira: Lado, al: Efecto[] = [], necesita?: string[], lado = 1.9) => { const x = calle(g) + lado, giro = mira === "s" ? 0 : N, zona = BANCOS[mira === "n" ? Math.min(4, b) : b - 1].zona; m("pieVolante", x, zz, giro, zona);
  n.aparatos.push({ id: `v${b}${g}${mira}`, x, y: B + 1.05, z: zz + (mira === "s" ? 0.16 : -0.16), mira, zona, usar: T(`Girar el volante: abrir la calle ${g + 1}`, `Turn the wheel: open aisle ${g + 1}`), ...(necesita ? { necesita, falta: T("Bloqueado: hace falta la llave del banco 4", "Locked: needs the bank 4 key") } : {}), repite: marca(b, g), al: [abre(b, g), { hacer: "sonido", id: "cerrojo" }, ...al], forma: "volante", radio: 1.9 }); };
const paso = (id: string): Efecto => ({ hacer: "paso", id });
volante(1, 0, 78.6, "s"); volante(1, 2, 78.6, "s", [paso("cruza1")]); volante(1, 4, 78.6, "s", [paso("cruza1")]);
volante(2, 4, 67.6, "s"); volante(2, 2, 67.6, "s", [paso("cruza2")]);
volante(3, 0, 56.6, "s", [paso("llave")]); volante(3, 2, 56.6, "s", [paso("vuelve3")], ["mando4"]); volante(3, 0, 45.6, "n", [paso("sal3")]);
volante(4, 1, 45.6, "s", [], ["mando4"]); volante(4, 3, 45.6, "s", [paso("cruza4")], ["mando4"], -1.9);
volante(5, 0, 34.4, "s"); volante(5, 2, 34.4, "s"); volante(5, 4, 34.4, "s");
volante(5, 1, 22.4, "n"); volante(5, 3, 22.4, "n");

// ---------- Resto de muebles ----------
m("mostrador", 16.4, 86, E, CO); m("fichero", 13.34, 88.6, E, CO); m("fichero", 13.34, 90.8, E, CO); m("sofa", 26.3, 88, O, CO); m("cart", 24.4, 84.4, 0.3, CO); m("cajas", 25.8, 91.6, 0.1, CO); m("torno", 18.6, 84, 0, CO); m("torno", 21.4, 84, 0, CO); m("archivador", 15, 82.5, 0, CO); m("archivador", 25.4, 82.5, 0, CO, B, { variante: 1 });
for (const [x, zz, g, zona] of [[8.2, 79.8, 0.1, "dep1"], [31.6, 79.6, 1.4, "dep1"], [15.8, 66.4, 0.2, "dep2"], [31.8, 66.6, 1.5, "dep2"], [8, 57.6, 0.1, "dep3"], [31.8, 56, 1.6, "dep3"], [31.6, 45, 1.4, "dep4"], [8.2, 35.6, 0.1, "dep5"], [31.6, 35.6, 1.5, "dep5"], [8.2, 19.4, 0, "dep5"], [31.8, 19.4, 1.6, "dep5"]] as const) m("cajas", x, zz, g, zona);
for (const [x, zz, g, zona] of [[28, 80, 0.4, "dep1"], [8.6, 67.6, 1, "dep2"], [26.4, 58, 0.6, "dep3"], [26.2, 44.2, 1.2, "dep4"], [12, 21, 0.3, "dep5"]] as const) m("cart", x, zz, g, zona);
m("mesaEmpalme", 31.9, 53.9 + 2.4, O, "dep3"); m("fichero", 7.34, 45.6, E, "dep4", B, { variante: 1 }); m("fichero", 12.66, 46.9, O, "dep4"); m("cabina", 32.97, 33.2, O, "dep5"); for (const [x, zz] of [[13.6, 33.2], [26.4, 33.2]] as const) m("pale", x, zz, 0.05, "dep5"); for (const [x, zz] of [[10, 20.4], [30, 20.4]] as const) m("pale", x, zz, 0.1, "dep5");
m("bancos", 13, 16.4, N, MU); m("fichero", 12.34, 14, E, MU); m("cart", 39, 12.4, 0.4, MU, F); m("cajas", 40, 16, 0.2, MU, F); m("barrel", 38, 16.2, 0, MU, F);
for (let k = 0; k < 6; k++) { const y = 3.6 + k * 2.9; for (const x of [12.2, 14.2, 16.2, 18.2, 21.8, 23.8, 25.8, 27.8]) if ((x * 5 + k * 3) % 7 > 1) m("librero", x, 1.3, 0, PO, y, { blando: true }); for (const zz of [3.4, 5.4, 7.4]) { m("librero", 10.3, zz, E, PO, y, { blando: true }); m("librero", 29.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 10, z0: 1, x1: 30, z1: 2.3, y, zona: PO }); }
m("bovedaPuerta", 20, 1.2, 0, PO, 0.5, { blando: true });

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("DEPÓSITO", "DEPOT", 20, B + 3.25, 82.04, "s", 4, 0.6, CO, "letras"); l("ANTES DE CERRAR, MIRE DENTRO", "LOOK INSIDE BEFORE CLOSING", 24, B + 1.9, 82.04, "s", 2.2, 0.8, CO, "aviso", ["Los armarios no se paran", "The shelves do not stop"]); l("ESTRATO 4", "STRATUM 4", 20, B + 2.6, 92.96, "n", 2.4, 0.6, CO); l("AL POZO", "TO THE WELL", 20, B + 3.5, 18.04, "s", 4, 0.7, "dep5", "letras"); l("ESTRATO 5", "STRATUM 5", 40.96, F + 2.6, 14, "o", 2.4, 0.6, MU);
BANCOS.forEach(({ z: z0, zona }, k) => { for (let g = 0; g < 5; g++) l(`${g + 1}`, `${g + 1}`, calle(g), B + 0.02, z0 + 7.1, "s", 0.9, 0.9, zona, "suelo"); l(`BANCO ${k + 1}`, `BANK ${k + 1}`, X0 + 0.04, B + 3.4, z0 + 8, "e", 2.6, 0.6, zona, "letras"); });
n.manchas = [[20, 88, 3, 3, CO], [15, 79, 3, 2, "dep1"], [28, 68, 3, 2, "dep2"], [12, 57, 2, 2, "dep3"], [22, 45, 3, 2, "dep4"], [20, 34, 4, 2, "dep5"], [20, 21, 5, 3, "dep5"], [18, 14, 4, 2, MU]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: B, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 26.98, y: B + 1.8, z: 85.6, giro: O, zona: CO, w: 1.8 }, { id: "extintorMural", x: 32.98, y: B + 1.3, z: 78, giro: O, zona: "dep1" }, { id: "extintorMural", x: 32.98, y: B + 1.3, z: 21, giro: O, zona: "dep5" }, { id: "papeles", x: 10.4, y: B + 0.01, z: 46.6, giro: 0.4, zona: "dep4" }, { id: "papeles", x: 22, y: B + 0.01, z: 78, giro: 1, zona: "dep1" }];
// Sangre donde ya se cerró una vez
m("sangre", calle(4), 63, 0.4, "dep2", B, { blando: true });

// ---------- Luz: una regleta por calle, y ámbar en los pasillos ----------
const L = (q: Lampara) => z.lampara(q);
BANCOS.forEach(({ z: z0, zona }, k) => {
  for (let g = 0; g < 5; g++) L({ tipo: "tubes", x: calle(g), y: TECHO, z: z0 + 3, cuelga: 1.5, giro: E, zona, color: k > 2 ? FRIA : NEUTRA, k: g === INICIO[k] ? 5 : 3.4, de: S, alcance: 9, estado: k === 2 && g === 3 ? "flick" : undefined });
  for (const x of [12, 20, 28]) L({ tipo: "louver", x, y: TECHO, z: z0 + 8.6, cuelga: 1.2, zona, color: k > 2 ? FRIA : NEUTRA, k: 4.6, de: S, alcance: 11 });
});
for (const x of [12, 20, 28]) L({ tipo: "louver", x, y: TECHO, z: 21.4, cuelga: 1.2, zona: "dep5", color: FRIA, k: 4.6, de: S, alcance: 11 });
for (const zz of [85.4, 90]) L({ tipo: "slab", x: 20, y: B + 3.8, z: zz, zona: CO, color: NEUTRA, k: 3, de: S }); for (const x of [16, 24]) L({ tipo: "slab", x, y: B + 4, z: 14, zona: MU, color: FRIA, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 40.95, y: F + 3.4, z: 12.4, giro: O, zona: MU, color: AMBAR, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 36, y: F + 3.4, z: 16.95, giro: N, zona: MU, color: AMBAR, k: 2.6, de: S });
const foco = (x: number, y: number, zz: number, zona: string, c: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona, color: c, k, de: S, oculta: true, alcance });
for (const x of [14, 26]) { foco(x, B + 9, 5, PO, FRIA, 13, 15); foco(x, B - 1, 5.6, PO, FRIA, 5, 11); } foco(20, 5.2, 6, PO, ORO, 17, 13); foco(20, 2.4, 5, PO, ORO, 8, 8); for (let k = 0; k < 5; k++) L({ tipo: "sconce", x: 20, y: 5.4 + k * 2.9, z: 1.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });

// ---------- Lo que se hace ----------
n.llaves = { mando4: T("Llave del banco 4", "Bank 4 key") };
n.aparatos.push(
  { id: "mando4", x: 7.45, y: B + 1.6, z: 45.6, mira: "e", zona: "dep4", usar: T("Coger la llave del banco 4", "Take the bank 4 key"), al: [{ hacer: "marca", id: "mando4" }, { hacer: "sonido", id: "chapa" }, { hacer: "tras", s: 1.2, al: [abre(3, 4), { hacer: "encuentro", id: "encierro" }, paso("abre3")] }], forma: "llave", radio: 2 },
  { id: "botiquin", x: 13.02, y: B + 1.5, z: 85, mira: "e", zona: CO, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 7.02, y: B + 1.5, z: 67.6 + 1.6, mira: "e", zona: "dep2", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 7.02, y: B + 1.5, z: 35, mira: "e", zona: "dep5", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
  { id: "cabina", x: 32.4, y: B + 1.35, z: 33.2, mira: "o", zona: "dep5", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
);
n.cofres = [{ id: "oeste", x: 8.2, z: 65.8, y: B, giro: E, zona: "dep2" }, { id: "este", x: 31.8, z: 58.4, y: B, giro: O, zona: "dep3" }, { id: "llave", x: 11.8, z: 44, y: B, giro: O, zona: "dep4" }];
n.pasos = [
  { id: "abre1", texto: T("La calle abierta no lleva a ninguna parte: gira un volante y abre otra", "The open aisle leads nowhere: turn a wheel and open another"), en: [calle(2) + 1.9, B + 1.4, 79.6] },
  { id: "cruza1", texto: T("Cruza el banco 1", "Cross bank 1"), en: [27, B + 1.4, 68.6] },
  { id: "abre2", texto: T("Hay gente en la calle abierta. Ciérrala y abre la 3", "There are people in the open aisle. Close it and open aisle 3"), en: [calle(2) + 1.9, B + 1.4, 68.6] },
  { id: "cruza2", texto: T("Cruza el banco 2", "Cross bank 2"), en: [20, B + 1.4, 57.8] },
  { id: "abre3a", texto: T("La llave del banco 4 está al otro lado de la calle 1", "The bank 4 key is on the far side of aisle 1"), en: [calle(0) + 1.9, B + 1.4, 57.6] },
  { id: "llave", texto: T("Cruza la calle 1 y coge la llave", "Cross aisle 1 and take the key"), en: [9.2, B + 1.4, 45.6] },
  { id: "abre3", texto: T("Te han cerrado la calle: usa el volante de este lado", "They closed the aisle on you: use the wheel on this side"), en: [calle(0) + 1.9, B + 1.4, 44.6] },
  { id: "sal3", texto: T("Vuelve al otro lado y abre la calle 3", "Go back across and open aisle 3"), en: [calle(2) + 1.9, B + 1.4, 57.6] },
  { id: "vuelve3", texto: T("Cruza el banco 3: con la llave ya puedes mover el 4", "Cross bank 3: with the key you can move bank 4"), en: [calle(3) - 1.9, B + 1.4, 46.6] },
  { id: "cruza4", texto: T("Cruza el banco 4", "Cross bank 4"), en: [25, B + 1.4, 35.6] },
  { id: "final", texto: T("Ellos tienen el otro volante: acaba con todos", "They have the other wheel: take them all out"), en: [20, B + 1.4, 35] },
  { id: "salir", texto: T("Sal al pozo por el muelle", "Leave by the well landing"), en: [38.5, F + 1.4, 14], salida: true },
];
// (de uno en uno los que rondan; dentro de las calles, los que hay que dejar encerrados)
const solo = (id: string, zona: string, tipo: string, x: number, zz: number, mira: Lado, ronda?: [number, number]) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y: B, mira, ronda }] });
solo("mostrador", CO, "cyberpistol", 20, 84.6, "n"); solo("control", "dep1", "cyberpistol", 24, 80.2, "n", [12, 80.2]); solo("cofre", "dep2", "cyberaxe", 11, 67.4, "n");
n.encuentros.push({ id: "encerrados", zona: "dep2", puesto: true, tropa: [{ tipo: "cybershotgun", x: calle(4), z: 64.4, y: B, mira: "s" }, { tipo: "cyberblade", x: calle(4) - 0.6, z: 61.6, y: B, mira: "s" }, { tipo: "cyberpistol", x: calle(4) + 0.6, z: 60.2, y: B, mira: "s" }] });
solo("medio", "dep3", "cyberrifle", 20, 57.4, "s", [9, 57.4]); solo("calle2", "dep3", "cybershock", calle(1), 50.6, "s"); solo("banco3", "dep4", "cyberrifle", 24.4, 46.8, "o", [16, 46.8]); solo("banco4", "dep5", "cyberpistol", 16, 35.8, "e", [28, 35.8]); solo("banco4b", "dep5", "cyberbreacher", 22, 34, "s");
type Q = [string, number, number, number]; const viene = (id: string, zona: string, al: Efecto[] | undefined, ...q: Q[]) => n.encuentros.push({ id, zona, al, tropa: q.map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: B, tras })) });
viene("encierro", "dep3", undefined, ["cyberpistol", 20, 57.6, 0.6], ["cyberblade", 21.4, 56, 1.2], ["cyberrifle", 18.6, 58.2, 2]);
viene("final", "dep5", [{ hacer: "marca", id: "libre" }, abre(5, 2), { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }],
  ["cyberrifle", 19, 20.6, 0.4], ["cyberpistol", 21, 20.6, 0.6], ["cyberblade", 12, 22.6, 3], ["cyberpistol", 28, 22.6, 6], ["cybershotgun", 24, 20.4, 9], ["hound", 16, 20.4, 13], ["hound", 24, 22, 14], ["cyberrifle", 14, 20.4, 17], ["cybercaptain", 20, 20.4, 20], ["cyberbreacher", 26, 20.6, 26]);
/** Ellos giran el suyo: cada nueve segundos se abre otra calle, y avisa antes. */
const turnos = (l: number[]): Efecto[] => (l.length ? [{ hacer: "tras", s: 9, al: [abre(5, l[0]), { hacer: "sonido", id: "cerrojo" }, ...turnos(l.slice(1))] }] : []);
n.disparadores = [
  { id: "inicio", x0: 13, z0: 82, x1: 27, z1: 93, y0: B - 1, al: [paso("abre1")] },
  { id: "pasa1", x0: 18, z0: 65, x1: X1, z1: 70, y0: B - 1, al: [paso("abre2")] }, { id: "pasa2", x0: X0, z0: 54, x1: 23, z1: 58.6, y0: B - 1, al: [paso("abre3a")] },
  { id: "pasa4", x0: X0, z0: 31, x1: X1, z1: 36.4, y0: B - 1, al: [paso("final"), { hacer: "tras", s: 1.2, al: [{ hacer: "encuentro", id: "final" }] }, ...turnos([0, 3, 1, 4, 2, 0])] },
  { id: "sale", x0: 36, z0: 11, x1: 41, z1: 17, y0: F - 1, y1: F + 3, necesita: ["libre"], al: [{ hacer: "ganar" }] },
];
export const E3N3: Nivel = z.acaba();
