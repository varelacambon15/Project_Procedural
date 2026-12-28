// Etapa 3 · Nivel 4. Correo neumático. Una sala de reparto con tubos de cristal por el techo y tres cuartos cerrados que solo se
// alcanzan por ellos: a uno le mandas una cápsula explosiva, a otro la tarjeta que abre desde dentro. Después los tubos son suyos: lo
// que cae en las bandejas revienta, y se les puede devolver.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Lado, Lampara, Mueble, Nivel, V3 } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const CALIDA = 0xffdfae, NEUTRA = 0xf0ead8, FRIA = 0xd3e4ee, ORO = 0xffc060, AMBAR = 0xffa844;
const F = 4.2, B = 8.4, TECHO = B + 6.5;

const z = new Lienzo(60, 78, 1, "e3-l4", {
  inicio: { x: 30, y: B, z: 74, mira: "n" }, niebla: { color: 0x14110d, cerca: 34, lejos: 110 }, foco: [30, 50], alturas: [F, B], contrarreloj: 420, nombre: T("Correo neumático", "Pneumatic post"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, suelo: number, techo: number) => ({ zona, suelo, techo });
n.zonas = {
  admision: { nombre: T("Admisión", "Intake"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x4a3a28, 0xb3a68a], piso: 0x6a6250 }, ambiente: [[0.09, 0.085, 0.075], [0.17, 0.16, 0.145]] },
  reparto: { nombre: T("Sala de reparto", "Sorting hall"), muro: "yeso", piso: "terrazo", cielo: "vigas", tintes: { muro: [0x4a3a28, 0xb3a68a], piso: 0x837a68, cielo: 0x4a443a }, ambiente: [[0.085, 0.08, 0.07], [0.165, 0.155, 0.135]] },
  certificados: { nombre: T("Certificados", "Registered mail"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x3c4a40, 0x9fa892], piso: 0x55604f }, ambiente: [[0.08, 0.085, 0.075], [0.16, 0.165, 0.15]] },
  valores: { nombre: T("Valores", "Valuables"), muro: "hormigon", piso: "epoxi", cielo: "losa", tintes: { muro: [0x4a4c4e, 0x8b8e8c], piso: 0x5a5d60 }, ambiente: [[0.075, 0.08, 0.085], [0.15, 0.155, 0.165]] },
  expediciones: { nombre: T("Expediciones", "Dispatch"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x4a2a24, 0xa89a84], piso: 0x6d6558 }, ambiente: [[0.085, 0.08, 0.075], [0.165, 0.155, 0.145]] },
  muelle: { nombre: T("Muelle del pozo", "Well landing"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.075, 0.08, 0.085], [0.145, 0.155, 0.17]] },
  pozo: { nombre: T("Pozo", "The well"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x55534e, 0x6e6a62], piso: 0x3c3a38 }, ambiente: [[0.05, 0.055, 0.065], [0.09, 0.1, 0.12]] },
};
const CO = "admision", RE = "reparto", CE = "certificados", VA = "valores", EX = "expediciones", MU = "muelle", PO = "pozo";
// ---------- La planta ----------
z.pinta(0, r(24, 66, 36, 76), s(CO, B, B + 3.6)); z.pinta(0, r(28, 65, 32, 66), s(CO, B, B + 2.8)); z.pinta(0, r(14, 36, 46, 65), s(RE, B, TECHO));
z.pinta(0, r(3, 42, 13, 58), s(CE, B, B + 3.6)); z.pinta(0, r(13, 52, 14, 55), s(CE, B, B + 2.8)); z.pinta(0, r(13, 44, 14, 49), s(CE, B + 0.9, B + 2.8));
z.pinta(0, r(47, 42, 57, 58), s(VA, B, B + 3.6)); z.pinta(0, r(46, 52, 47, 55), s(VA, B, B + 2.8)); z.pinta(0, r(46, 44, 47, 49), s(VA, B + 0.9, B + 2.8));
z.pinta(0, r(16, 25, 44, 35), s(EX, B, B + 4)); z.pinta(0, r(30, 35, 33, 36), s(EX, B, B + 2.8)); for (const [a, b] of [[17, 28], [35, 43]]) z.pinta(0, r(a, 35, b, 36), s(EX, B + 0.9, B + 3.2));
z.pinta(0, r(28, 24, 32, 25), s(MU, B, B + 2.8)); z.pinta(0, r(20, 18, 36, 24), s(MU, B, B + 4)); z.pinta(0, r(36, 18, 49, 24), s(MU, F, B + 4)); z.pinta(0, r(20, 17, 36, 18), s(MU, B + 0.9, B + 3.6)); z.pinta(0, r(18, 8, 38, 17), s(PO, 0.5, B + 12));
n.ventanas = [{ eje: "x", en: 13.5, a: 44, b: 49, y0: B + 0.9, y1: B + 2.8, zona: CE }, { eje: "x", en: 46.5, a: 44, b: 49, y0: B + 0.9, y1: B + 2.8, zona: VA }, { eje: "z", en: 35.5, a: 17, b: 28, y0: B + 0.9, y1: B + 3.2, zona: EX }, { eje: "z", en: 35.5, a: 35, b: 43, y0: B + 0.9, y1: B + 3.2, zona: EX }, { eje: "z", en: 17.5, a: 20, b: 36, y0: B + 0.9, y1: B + 3.6, zona: MU }];
n.escaleras = [{ x: 42.4, z: 21, y0: F, y1: B, ancho: 2.8, sube: "o", zona: MU }]; n.barandas = [{ x0: 36, z0: 18, x1: 36, z1: 19.5, y: B, zona: MU }, { x0: 36, z0: 22.5, x1: 36, z1: 24, y: B, zona: MU }];
n.puertas = [
  { id: "entrada", x: 30, z: 65.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: CO, tipo: "carga", rotulo: T("REPARTO", "SORTING") },
  { id: "certificados", x: 13.5, z: 53.5, y: B, ancho: 3, alto: 2.8, eje: "z", zona: CE, tipo: "carga", cierre: "guion", rotulo: T("CERTIFICADOS", "REGISTERED") },
  { id: "valores", x: 46.5, z: 53.5, y: B, ancho: 3, alto: 2.8, eje: "z", zona: VA, tipo: "carga", cierre: "guion", rotulo: T("VALORES", "VALUABLES") },
  { id: "expediciones", x: 31.5, z: 35.5, y: B, ancho: 3, alto: 2.8, eje: "x", zona: EX, tipo: "carga", cierre: "guion", rotulo: T("EXPEDICIONES", "DISPATCH") },
  { id: "salida", x: 30, z: 24.5, y: B, ancho: 4, alto: 2.8, eje: "x", zona: MU, tipo: "carga", rotulo: T("AL POZO", "TO THE WELL") },
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro = 0, zona: string = RE, y = B, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
for (const [x, zz] of [[18.2, 57.5], [20.7, 57.5], [39.3, 57.5], [41.8, 57.5], [23.6, 61.4], [36.4, 61.4], [31, 41.6], [33.5, 41.6]]) { m("casillero", x, zz + 0.23, 0, RE, B, { variante: x % 2 > 1 ? 1 : 0 }); m("casillero", x, zz - 0.23, N, RE, B, { variante: x % 2 > 1 ? 0 : 1 }); }
for (const zz of [59, 61.5]) { m("casillero", 14.3, zz, E); m("casillero", 45.7, zz, O, RE, B, { variante: 1 }); } for (const x of [17, 19.5, 40.5, 43]) m("casillero", x, 64.7, N);
m("consolaCorreo", 30, 51.8); for (const [x, zz] of [[21, 44], [25.5, 46.6], [39.5, 44]]) m("bocaCorreo", x, zz);
for (const [x, zz, g] of [[34.6, 54, 0.4], [42.4, 47, 0.2], [17.4, 38.4, 0.7]]) m("cart", x, zz, g); for (const [x, zz, g] of [[35.4, 47.4, 0.06], [17.6, 47.8, 0.1], [43.4, 39, 0.05]]) m("pale", x, zz, g); for (const [x, zz, g] of [[24.8, 38.2, 0.2], [44.6, 63.4, 1.4]]) m("cajas", x, zz, g);
for (const [i, [x, zz, g]] of ([[23.6, 51.2, 0], [36.4, 51.2, 0], [34.8, 44.8, E], [29.4, 45.6, E], [17.6, 50.6, 0], [41.6, 53.9, 0], [25.2, 39.3, 0], [40.4, 40.2, 0], [28, 60.4, E], [33.4, 60.4, E]] as const).entries()) m("mesaReparto", x, zz, g, RE, B, { variante: (i % 2) as 0 | 1 });
for (const [i, [x, zz, g]] of ([[26, 50.9, 0.4], [33.2, 47.6, 1.8], [15.2, 45.6, 1.5], [44.8, 45.2, 1.6], [22.8, 37.2, 0.1], [36.8, 36.9, 0.2], [27, 63.9, 0.1], [20.4, 53.2, 2.2], [39, 49.9, 0.3]] as const).entries()) m("sacas", x, zz, g, RE, B, { variante: (i % 2) as 0 | 1 });
m("bancos", 43, 51.4, 0); m("cabina", 14.03, 40.6, E); m("cajas", 42.4, 41.4, 0.3);
m("mostrador", 27, 70, E, CO); m("sofa", 34.4, 70, O, CO); m("fichero", 24.34, 74, E, CO); m("casillero", 35.7, 74, O, CO); m("cart", 33.6, 67.4, 0.4, CO);
m("consolaCorreo", 6, 42.7, 0, CE); m("bocaCorreo", 8, 51.7, 0, CE); m("fichero", 3.34, 46, E, CE); m("fichero", 3.34, 55, E, CE, B, { variante: 1 }); m("casillero", 10.6, 42.25, 0, CE); m("casillero", 6, 57.7, N, CE); m("cajas", 11.6, 56.8, 0.1, CE); m("barrel", 9.4, 50.4, 0, CE); m("barrel", 7, 53, 0, CE);
m("bocaCorreo", 52, 42.7, 0, VA); m("compacto", 55.9, 46.5, 0, VA); m("archivador", 48.2, 57.4, N, VA); m("archivador", 49.4, 57.4, N, VA, B, { variante: 1 }); m("cajas", 55.8, 56.6, 0.1, VA); m("cart", 50.2, 47.6, 0.5, VA);
for (const [x, zz] of [[21, 32.4], [25.5, 32.4], [39.5, 32.4]]) m("bocaCorreo", x, zz, N, EX); for (const x of [18.4, 21, 23.6, 36.4, 39, 41.6]) m("casillero", x, 25.3, 0, EX, B, { variante: x > 30 ? 1 : 0 }); m("cart", 34.6, 28, 0.6, EX); m("pale", 27, 28.2, 0.05, EX); m("cajas", 17, 30, 1.5, EX);
m("bancos", 21, 23.4, N, MU); m("fichero", 20.34, 21, E, MU); m("cart", 47, 19.4, 0.4, MU, F); m("cajas", 48, 23, 0.2, MU, F);
for (let k = 0; k < 6; k++) { const y = 3.6 + k * 2.9; for (const x of [20.2, 22.2, 24.2, 26.2, 29.8, 31.8, 33.8, 35.8]) if ((x * 5 + k * 3) % 7 > 1) m("librero", x, 8.3, 0, PO, y, { blando: true }); for (const zz of [10.4, 12.4, 14.4]) { m("librero", 18.3, zz, E, PO, y, { blando: true }); m("librero", 37.7, zz, O, PO, y, { blando: true }); } n.pasarelas.push({ x0: 18, z0: 8, x1: 38, z1: 9.3, y, zona: PO }); }
m("bovedaPuerta", 28, 8.2, 0, PO, 0.5, { blando: true });

// ---------- Los tubos ----------
const A = B + 4.7, A2 = B + 5.3, BA = B + 3.15, ZC = 51.54, ZT = 42.44, haz = (dx: number, dz: number): V3[] => [[29.34 + dx, A + dz, ZC], [15, A + dz, ZC]];
const v1: V3[] = [[29.34, B + 1.84, ZC], [29.34, A, ZC], [15, A, ZC], [15, BA, ZC], [8, BA, ZC], [8, B + 1.72, ZC]], v2: V3[] = [[6, B + 1.84, ZT], [6, BA, ZT], [15, BA, ZT], [15, A2, ZT], [45, A2, ZT], [45, BA, ZT], [52, BA, ZT], [52, B + 1.72, ZT]];
const manda = (x: number, zz: number): V3[] => [[x, B + 1.72, 32.4], [x, B + 3.5, 32.4], [x, B + 3.5, 37.4], [x, A, 37.4], [x, A, zz], [x, B + 1.72, zz]], cae = (l: V3[]): V3[] => l.map((p, i): V3 => (i === 0 || i === l.length - 1 ? [p[0], B + 1.05, p[2]] : p));
const BOCAS: [string, number, number][] = [["b1", 21, 44], ["b2", 25.5, 46.6], ["b3", 39.5, 44]];
n.correo = {
  tubos: [{ zona: RE, via: v1.slice(0, 4), techo: TECHO }, { zona: CE, via: v1.slice(3) }, { zona: CE, via: v2.slice(0, 3) }, { zona: RE, via: v2.slice(2, 6), techo: TECHO }, { zona: VA, via: v2.slice(5) },
    ...BOCAS.flatMap(([, x, zz]) => { const v = manda(x, zz); return [{ zona: EX, via: v.slice(0, 3) }, { zona: RE, via: v.slice(2), techo: TECHO }]; }),
    // (los que no se usan: haces que cruzan la sala de lado a lado)
    { zona: RE, via: [[30, B + 1.84, ZC], [30, A2, ZC], [30, A2, 63], [45.7, A2, 63]] as V3[], techo: TECHO }, { zona: RE, via: [[30.66, B + 1.84, ZC], [30.66, A, ZC], [45.7, A, ZC]] as V3[], techo: TECHO }, ...[0.4, 0.8].map((d) => ({ zona: RE, via: haz(0, 0).map(([, y, zz], i): V3 => [i ? 14.3 : 45.7, y + 0.6, zz + d]), techo: TECHO }))],
  envios: [
    { id: "bomba", con: "va:bomba", via: v1, carga: "bomba", r: 6.5, golpe: [8, B, 50], al: [{ hacer: "marca", id: "volado" }, { hacer: "abrir", puerta: "certificados" }, { hacer: "paso", id: "tarjeta" }] },
    { id: "tarjeta", con: "va:tarjeta", via: v2, carga: "tarjeta", al: [{ hacer: "abrir", puerta: "valores" }, { hacer: "sonido", id: "cerrojo" }, { hacer: "paso", id: "aguja" }] },
    ...BOCAS.map(([id, x, zz], i) => ({ id, con: `va:${id}`, via: cae(manda(x, zz)), carga: "bomba" as const, v: 8, r: 3.6, espera: 5, devuelve: `dev:${id}`, al: [{ hacer: "marca", id: `caido${i + 1}` }] as Efecto[] })),
  ],
  ataques: [{ con: "ataque", sin: "libre", cada: 6.5, primero: 1, envios: ["b1", "b3", "b2"] }],
};

// ---------- Letreros y suelo ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("REPARTO", "SORTING", 30, B + 3.2, 66.04, "s", 3.4, 0.55, CO, "letras"); l("ESTRATO 5", "STRATUM 5", 30, B + 2.5, 75.96, "n", 2.4, 0.6, CO); l("LO QUE NO CABE POR LA PUERTA VA POR EL TUBO", "WHAT WON'T FIT THE DOOR GOES BY TUBE", 34.2, B + 1.9, 66.04, "s", 2.4, 0.8, CO, "aviso", ["No envíe líquidos ni animales", "No liquids or animals"]);
l("CERTIFICADOS", "REGISTERED", 14.04, B + 3.9, 53.9, "e", 3.4, 0.5, RE, "letras"); l("VALORES", "VALUABLES", 45.96, B + 3.9, 53.5, "o", 3.4, 0.6, RE, "letras"); l("EXPEDICIONES", "DISPATCH", 31.5, B + 3.9, 36.04, "s", 5, 0.7, RE, "letras"); l("AL POZO", "TO THE WELL", 30, B + 3.4, 25.04, "s", 3.4, 0.55, EX, "letras"); l("ESTRATO 6", "STRATUM 6", 48.96, F + 2.6, 21, "o", 2.4, 0.6, MU);
l("SE ABRE DESDE DENTRO", "OPENS FROM INSIDE", 45.96, B + 1.8, 50.6, "o", 1.8, 0.7, RE, "aviso", ["Lector en la bandeja", "Reader in the tray"]); BOCAS.forEach(([, x, zz], i) => l(`${i + 1}`, `${i + 1}`, x, B + 0.02, zz + 1.6, "s", 0.9, 0.9, RE, "suelo")); l("ENVÍOS", "DISPATCH DESK", 30, B + 0.02, 54.2, "s", 2.4, 0.7, RE, "suelo");
n.manchas = [[30, 71, 3, 3, CO], [22, 50, 4, 3, RE], [38, 55, 3, 2, RE], [30, 45, 3, 3, RE], [8, 48, 3, 3, CE], [52, 52, 3, 2, VA], [30, 30, 4, 3, EX], [26, 21, 4, 2, MU]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: B, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 24.02, y: B + 1.8, z: 71, giro: E, zona: CO, w: 1.8 }, { id: "extintorMural", x: 14.02, y: B + 1.3, z: 50.6, giro: E, zona: RE }, ...[[31.6, 49], [23, 53.6], [37.8, 40]].map(([x, zz], i) => ({ id: "papeles" as const, x, y: B + 0.01, z: zz, giro: i, zona: RE }))];

// ---------- Luz ----------
const L = (q: Lampara) => z.lampara(q);
for (const x of [18, 26, 34, 42]) for (const zz of [39, 47.5, 56, 63]) L({ tipo: "pendant", x, y: TECHO, z: zz, cuelga: 1.5, zona: RE, color: CALIDA, k: zz === 47.5 ? 5 : 4, de: S, alcance: 11 });
for (const zz of [68.4, 73]) L({ tipo: "slab", x: 30, y: B + 3.6, z: zz, zona: CO, color: NEUTRA, k: 3.2, de: S }); for (const zz of [46, 54]) { L({ tipo: "slab", x: 8, y: B + 3.6, z: zz, zona: CE, color: NEUTRA, k: 3.4, de: S, estado: zz === 54 ? "flick" : undefined }); L({ tipo: "slab", x: 52, y: B + 3.6, z: zz, zona: VA, color: FRIA, k: 3.2, de: S }); }
for (const x of [20, 28, 36, 42]) L({ tipo: "slab", x, y: B + 4, z: 30, zona: EX, color: NEUTRA, k: 3.4, de: S }); for (const x of [24, 32]) L({ tipo: "slab", x, y: B + 4, z: 21, zona: MU, color: FRIA, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 48.95, y: F + 3.4, z: 19.4, giro: O, zona: MU, color: AMBAR, k: 2.6, de: S }); L({ tipo: "bulkhead", x: 44, y: F + 3.4, z: 23.95, giro: N, zona: MU, color: AMBAR, k: 2.6, de: S });
const foco = (x: number, y: number, zz: number, c: number, k: number, alcance: number) => L({ tipo: "flood", x, y, z: zz, zona: PO, color: c, k, de: S, oculta: true, alcance });
for (const x of [22, 34]) { foco(x, B + 9, 12, FRIA, 13, 15); foco(x, B - 1, 12.6, FRIA, 5, 11); } foco(28, 5.2, 13, ORO, 17, 13); foco(28, 2.4, 12, ORO, 8, 8); for (let k = 0; k < 5; k++) L({ tipo: "sconce", x: 28, y: 5.4 + k * 2.9, z: 8.02, giro: 0, zona: PO, color: AMBAR, k: 0.9, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id }), CERROJO: Efecto = { hacer: "sonido", id: "cerrojo" };
n.aparatos.push(
  { id: "capsula", x: 42.4, y: B + 1.0, z: 41.4, mira: "s", zona: RE, usar: T("Coger una cápsula explosiva", "Take an explosive capsule"), al: [marca("capsula"), { hacer: "sonido", id: "chapa" }, paso("manda1")], forma: "nada", radio: 2.2 },
  { id: "consola", x: 29.6, y: B + 1.1, z: 52.3, mira: "s", zona: RE, usar: T("Mandar la cápsula a Certificados", "Send the capsule to Registered"), falta: T("No tienes nada que mandar: hay cápsulas junto a Expediciones", "Nothing to send: there are capsules by Dispatch"), necesita: ["capsula"], al: [marca("va:bomba"), CERROJO], forma: "nada", radio: 2 },
  { id: "tarjeta", x: 3.45, y: B + 1.5, z: 50.4, mira: "e", zona: CE, usar: T("Coger la tarjeta de Valores", "Take the Valuables card"), al: [marca("tarjeta"), { hacer: "sonido", id: "chapa" }, paso("manda2"), { hacer: "encuentro", id: "acuden" }], forma: "llave", radio: 2 },
  { id: "consola2", x: 6, y: B + 1.1, z: 43.2, mira: "s", zona: CE, usar: T("Mandar la tarjeta a la bandeja de Valores", "Send the card to the Valuables tray"), falta: T("Hace falta la tarjeta de Valores", "You need the Valuables card"), necesita: ["tarjeta"], al: [marca("va:tarjeta"), CERROJO], forma: "nada", radio: 2 },
  { id: "aguja", x: 54.6, y: B + 0.52, z: 52, mira: "o", zona: VA, usar: T("Abrir el retorno de los tubos de Expediciones", "Open the return line on the Dispatch tubes"), al: [marca("aguja"), CERROJO, paso("devuelve"), { hacer: "encuentro", id: "remitentes" }, { hacer: "encuentro", id: "refuerzo" }, { hacer: "tras", s: 3, al: [marca("ataque")] }], forma: "palanca", radio: 1.8 },
  ...BOCAS.map(([id, x, zz]) => ({ id: `boca-${id}`, x, y: B + 1.05, z: zz + 0.3, mira: "s" as const, zona: RE, usar: T("Devolver la cápsula", "Send the capsule back"), falta: T("La bandeja está vacía", "The tray is empty"), necesita: [`en:${id}`], repite: `dev:${id}`, al: [marca(`dev:${id}`), CERROJO], forma: "nada" as const, radio: 2.1 })),
  { id: "cabina", x: 14.6, y: B + 1.35, z: 40.6, mira: "e", zona: RE, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 24.02, y: B + 1.5, z: 67.6, mira: "e", zona: CO, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 56.98, y: B + 1.5, z: 54.6, mira: "o", zona: VA, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 45.98, y: B + 1.5, z: 42.4, mira: "o", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = [{ id: "certificados", x: 11.6, z: 46.4, y: B, giro: O, zona: CE }, { id: "valores", x: 48.4, z: 45, y: B, giro: E, zona: VA }, { id: "reparto", x: 15.2, z: 37.4, y: B, giro: E, zona: RE }];
n.pasos = [
  { id: "capsula", texto: T("Certificados está cerrado y hay gente dentro. Busca algo que mandarles", "Registered is locked, with people inside. Find something to send them"), en: [42.4, B + 1.4, 43] },
  { id: "manda1", texto: T("Manda la cápsula por el tubo de Certificados", "Send the capsule down the Registered tube"), en: [29.8, B + 1.4, 53.4] },
  { id: "tarjeta", texto: T("Entra y coge la tarjeta de Valores", "Go in and take the Valuables card"), en: [4.4, B + 1.4, 50.4] },
  { id: "manda2", texto: T("Valores solo se abre desde dentro: manda la tarjeta por el tubo", "Valuables only opens from inside: send the card by tube"), en: [6, B + 1.4, 44.2] },
  { id: "aguja", texto: T("Entra en Valores y abre el retorno de los tubos", "Enter Valuables and open the return line"), en: [53.6, B + 1.4, 52] },
  { id: "devuelve", texto: T("Te mandan bombas: devuélvelas antes de que revienten", "They are sending bombs: send them back before they blow"), cuenta: ["caido1", "caido2", "caido3"], en: [25.5, B + 1.4, 48], metas: BOCAS.map(([, x, zz], i): [string, V3] => [`caido${i + 1}`, [x, B + 1.4, zz + 1.1]]) },
  { id: "salir", texto: T("Cruza Expediciones y baja al estrato 6", "Cross Dispatch and go down to stratum 6"), en: [46.5, F + 1.4, 21], salida: true },
];
const solo = (id: string, zona: string, tipo: string, x: number, zz: number, mira: Lado, ronda?: [number, number]) => n.encuentros.push({ id, zona, puesto: true, tropa: [{ tipo, x, z: zz, y: B, mira, ronda }] });
solo("admision", CO, "cyberpistol", 31, 67.6, "n"); solo("pasillo", RE, "cyberpistol", 30, 56.4, "n", [16.6, 55.4]); solo("bandejas", RE, "cyberrifle", 23.4, 41.6, "e", [16.6, 43]); solo("este", RE, "cybershotgun", 37, 45.8, "s", [43.6, 49.4]); solo("fondo", RE, "cyberblade", 37, 38.4, "o", [28, 38.4]);
n.encuentros.push({ id: "certificados", zona: CE, puesto: true, tropa: [{ tipo: "cyberrifle", x: 6, z: 48, y: B, mira: "e" }, { tipo: "cyberpistol", x: 9.6, z: 47.4, y: B, mira: "s" }, { tipo: "cybershock", x: 10.4, z: 53.6, y: B, mira: "o" }] }, { id: "valores", zona: VA, puesto: true, tropa: [{ tipo: "cyberbreacher", x: 52, z: 50, y: B, mira: "o" }, { tipo: "cyberpistol", x: 53, z: 55, y: B, mira: "o" }] });
type Q = [string, number, number, number]; const viene = (id: string, ...q: Q[]) => n.encuentros.push({ id, zona: RE, tropa: q.map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: B, tras })) });
viene("acuden", ["cyberpistol", 29, 62.6, 0.6], ["cyberblade", 31, 62.6, 1.4], ["cyberrifle", 30, 63.6, 3]);
viene("refuerzo", ["cyberpistol", 29, 62.6, 2], ["hound", 31, 62.6, 5], ["cyberblade", 30, 63.6, 10], ["cyberrifle", 28.6, 63.4, 17], ["hound", 31.4, 63.4, 24]);
n.encuentros.push({ id: "remitentes", zona: EX, tropa: BOCAS.map(([, x]) => ({ tipo: "cyberpistol", x, z: 31.2, y: B, mira: "s" as const, fijo: 30 })), al: [marca("libre"), { hacer: "abrir", puerta: "expediciones" }, paso("salir"), { hacer: "cumple", tipo: "clear" }] });
n.disparadores = [{ id: "inicio", x0: 24, z0: 66, x1: 36, z1: 76, y0: B - 1, al: [paso("capsula")] }, { id: "sale", x0: 44, z0: 18, x1: 49, z1: 24, y0: F - 1, y1: F + 3, necesita: ["libre"], al: [{ hacer: "ganar" }] }];
export const E3N4: Nivel = z.acaba();
