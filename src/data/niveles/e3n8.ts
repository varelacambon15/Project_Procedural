// Etapa 3 · Nivel 8. Censura. Tres salas vigiladas desde un balcón y casi sin parapetos: lo que tapa son franjas negras que se corren solas.
// En la primera van de lado, en la segunda te llevan hacia el fondo y en la tercera son pequeñas y paran poco. En la última queda una, y encoge.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Efecto, Franja, Lado, Lampara, Mueble, Nivel } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const;
const NEUTRA = 0xf2efe6, FRIA = 0xd3e4ee, AMBAR = 0xffa844, ROJO = 0xff5a3c;
const H = 6.6, G = 3.36;

const z = new Lienzo(52, 105, 1, "e3-l8", {
  inicio: { x: 26, y: 0, z: 101.4, mira: "n" }, niebla: { color: 0x121314, cerca: 34, lejos: 105 }, foco: [26, 60], alturas: [0, G], contrarreloj: 480, nombre: T("Censura", "Censorship"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, techo = H) => ({ zona, suelo: 0, techo });
const sala = (nombre: [string, string], a: number, b: number): Nivel["zonas"][string] => ({ nombre: T(...nombre), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [a, b], piso: 0x85857e }, ambiente: [[0.11, 0.115, 0.115], [0.205, 0.21, 0.21]] });
n.zonas = {
  recibidor: sala(["Registro de censura", "Censorship registry"], 0x37444a, 0xa6aca6), sala1: sala(["Sala de lectura previa", "Pre-reading room"], 0x3a3f42, 0xb2b2a8), sala2: sala(["Sala de tachado", "Redaction room"], 0x40383a, 0xb2aca4), sala3: sala(["Sala de recorte", "Cutting room"], 0x363c42, 0xaeb2ae),
  final: { nombre: T("Sala del original", "Room of the original"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x4a4a4a, 0x7c7a75], piso: 0x4c4a48 }, ambiente: [[0.12, 0.12, 0.126], [0.22, 0.225, 0.235]] },
  salida: { nombre: T("Paso a la copia maestra", "Passage to the master copy"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5f625f, 0x868983], piso: 0x4a4c4e }, ambiente: [[0.08, 0.085, 0.09], [0.155, 0.165, 0.18]] },
};
const RE = "recibidor", FI = "final", SA = "salida", SALAS = ["sala1", "sala2", "sala3"], Z = [74, 55, 36];
z.pinta(0, r(20, 93, 32, 103), s(RE, 3.6)); z.pinta(0, r(24, 92, 28, 93), s(RE, 2.8));
for (const [i, a] of Z.entries()) { z.pinta(0, r(8, a, 44, a + 18), s(SALAS[i])); z.pinta(0, r(24, a - 1, 28, a), s(SALAS[i], 2.8)); }
z.pinta(0, r(12, 11, 40, 35), s(FI, 5.4)); for (const zz of [15, 27]) { z.pinta(0, r(6, zz, 11, zz + 4), s(FI, 3.2)); z.pinta(0, r(11, zz, 12, zz + 4), s(FI, 2.8)); z.pinta(0, r(41, zz, 46, zz + 4), s(FI, 3.2)); z.pinta(0, r(40, zz, 41, zz + 4), s(FI, 2.8)); }
z.pinta(0, r(24, 10, 28, 11), s(SA, 2.8)); z.pinta(0, r(18, 2, 34, 10), s(SA, 4.4));
// (balcón al fondo de cada sala, sobre la puerta, con su escalera al este)
for (const [i, a] of Z.entries()) { const q = SALAS[i]; n.pasarelas.push({ x0: 8, z0: a, x1: 44, z1: a + 2.6, y: G, zona: q }); n.barandas.push({ x0: 8, z0: a + 2.6, x1: 41.2, z1: a + 2.6, y: G, zona: q }); n.escaleras.push({ x: 42.6, z: a + 2.6 + 5.12, y0: 0, y1: G, ancho: 2.4, sube: "n", zona: q }); }
n.puertas = [
  { id: "entrada", x: 26, z: 92.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: RE, tipo: "carga", rotulo: T("CENSURA", "CENSORSHIP") },
  ...Z.map((a, i) => ({ id: `p${i + 1}`, x: 26, z: a - 0.5, y: 0, ancho: 4, alto: 2.8, eje: "x" as const, zona: SALAS[i], tipo: "carga" as const, cierre: "guion" as const, rotulo: i < 2 ? T(`SALA ${i + 2}`, `ROOM ${i + 2}`) : T("EL ORIGINAL", "THE ORIGINAL") })),
  { id: "salida", x: 26, z: 10.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: SA, tipo: "carga", cierre: "guion", rotulo: T("COPIA MAESTRA", "MASTER COPY") },
];
// ---------- Las franjas ----------
const f = (id: string, zona: string, w: number, d: number, de: [number, number], a: [number, number], v: number, q: Partial<Franja> = {}): Franja => ({ id, zona, w, d, alto: 3.1, de, a, v, ...q });
n.franjas = [
  // (1: dos de punta a punta de la sala, que van de lado: se cruza andando dentro de una)
  f("f1", "sala1", 5, 13, [12, 84.4], [36, 84.4], 1.3, { para: 1.5 }), f("f2", "sala1", 5, 13, [38, 84.4], [16, 84.4], 1.3, { para: 1.5, desfase: 6 }),
  // (2: anchas y cortas, que van y vienen de la entrada al fondo)
  f("f3", "sala2", 13, 3.6, [17, 70.6], [17, 60], 1.5, { para: 2 }), f("f4", "sala2", 13, 3.6, [33, 60], [33, 70.6], 1.5, { para: 2 }),
  // (3: pequeñas y a saltos)
  f("f5", "sala3", 4.4, 4.4, [14, 51], [26, 45], 3, { para: 2.6 }), f("f6", "sala3", 4.4, 4.4, [38, 51], [26, 51], 3, { para: 2.6, desfase: 1.5 }), f("f7", "sala3", 4.4, 4.4, [34, 43.4], [16, 43.4], 3, { para: 2.6, desfase: 3 }),
  // (la última: quieta, y encogiendo)
  f("f8", FI, 15, 13, [26, 23], [26, 23], 1, { alto: 3.4, mengua: { con: "encoge", w: 4, d: 4, s: 55 } }),
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, y = 0, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y, giro, zona, ...q });
m("mostrador", 23, 97, E, RE); m("sofa", 30.4, 97, O, RE); m("fichero", 20.34, 101, E, RE); m("casillero", 31.7, 101.2, O, RE); m("cajas", 21.2, 94.2, 0.2, RE);
for (const [i, a] of Z.entries()) { const q = SALAS[i]; // (pupitres sueltos: tapan agachado, de pie no)
  for (const [k, [x, dz]] of ([[[14, 13.4], [21.6, 9.6], [31, 13.4], [36, 8.4]], [[12.4, 9.4], [26, 11.6], [38.4, 9.8], [26, 6.4]], [[20, 12.6], [32.6, 11.4], [12.6, 6.6], [27.4, 6.2]]] as [number, number][][])[i].entries()) m("mesaCensor", x, a + dz, k % 2 ? N : 0, q, 0, { variante: (k % 2) as 0 | 1 });
  m("trituradora", 9, a + 12 - i * 2, E, q); m("casillero", 8.3, a + 6.2, E, q, 0, { variante: 1 }); m("fichero", 43.66, a + 13, O, q); m("planero", 43.3, a + 15.4, O, q); m("sacas", 10.4, a + 15.6, 0.4, q); m("cart", i === 1 ? 24 : 39.6, a + 15.4, 0.9, q); for (const x of [11, 15.6, 34.4]) m("librero", x, a + 0.24, 0, q, G, { variante: (x > 20 ? 1 : 0) as 0 | 1 });
}
m("cabina", 8.03, 66.6, E, "sala2");
for (const [x, zz, g] of [[15, 13, 0], [37, 13, 0], [15, 33, N], [37, 33, N]] as const) m("mesaCensor", x, zz, g, FI); m("trituradora", 20, 11.7, 0, FI); m("trituradora", 32, 11.7, 0, FI); m("mesaTaller", 26, 23, 0, FI); m("sacas", 13, 23, 1, FI); m("sacas", 39, 24, 2, FI);
m("bancos", 21, 9.4, N, SA); m("fichero", 33.66, 6, O, SA); m("cajas", 19.2, 3.2, 0.2, SA); m("bovedaPuerta", 26, 2.2, 0, SA, 0, { blando: true });

// ---------- Letreros: medio tachados ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("CENSURA", "CENSORSHIP", 26, 3.2, 93.04, "s", 3.4, 0.45, RE, "letras"); l("LO TACHADO NO SE VE", "WHAT IS STRUCK OUT IS NOT SEEN", 30.4, 1.9, 93.04, "s", 2.4, 0.8, RE, "aviso", ["Ni desde fuera ni desde dentro", "Not from outside, not from inside"]);
for (const [i, a] of Z.entries()) { const q = SALAS[i]; l(["LEER", "TACHAR", "RECORTAR"][i], ["READ", "STRIKE", "CUT"][i], 8.04, 4.6, a + 10, "e", 4.4, 0.9, q, "letras"); l("████ ██ ██████ ███", "████ ██ ██████ ███", 43.96, 4.6, a + 10, "o", 5, 0.7, q, "letras"); l(`SALA ${i + 1}`, `ROOM ${i + 1}`, 19.6, 4.9, a + 0.04, "s", 2.2, 0.6, q); }
l("███████ ORIGINAL ███", "███████ ORIGINAL ███", 26, 4.4, 34.96, "n", 7, 0.8, FI, "letras"); l("ESTRATO 11", "STRATUM 11", 33.96, 2.4, 8, "o", 1.8, 0.5, SA);
n.manchas = [[26, 98, 3, 3, RE], [18, 85, 4, 3, "sala1"], [32, 80, 4, 3, "sala1"], [20, 65, 4, 3, "sala2"], [34, 62, 3, 3, "sala2"], [24, 48, 4, 3, "sala3"], [20, 18, 4, 3, FI], [32, 28, 4, 3, FI]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: 0, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 20.02, y: 1.8, z: 98.4, giro: E, zona: RE, w: 1.8 }, ...Z.flatMap((a, i) => [{ id: "papeles" as const, x: 17 + i * 6, y: 0.01, z: a + 12, giro: i, zona: SALAS[i] }, { id: "papeles" as const, x: 33 - i * 4, y: 0.01, z: a + 7, giro: i + 2, zona: SALAS[i] }, { id: "extintorMural" as const, x: 43.98, y: 1.3, z: a + 11, giro: O, zona: SALAS[i] }]), { id: "papeles", x: 24, y: 0.01, z: 17, giro: 2, zona: FI }];

// ---------- Luz ----------
const L = (k: Lampara) => z.lampara(k);
for (const [i, a] of Z.entries()) for (const x of [14, 26, 38]) for (const dz of [6, 13]) L({ tipo: "slab", x, y: H, z: a + dz, zona: SALAS[i], color: i === 1 ? NEUTRA : FRIA, k: 4.6, de: S, alcance: 12 });
for (const [i, a] of Z.entries()) for (const x of [14, 38]) L({ tipo: "bulkhead", x, y: 2.5, z: a + 0.05, giro: 0, zona: SALAS[i], color: AMBAR, k: 2, de: S });
for (const zz of [96, 101]) L({ tipo: "slab", x: 26, y: 3.6, z: zz, zona: RE, color: NEUTRA, k: 3.2, de: S });
for (const [x, zz] of [[17, 16], [35, 16], [17, 30], [35, 30]]) L({ tipo: "bell", x, y: 5.4, z: zz, cuelga: 1.2, zona: FI, color: NEUTRA, k: 9, de: S, alcance: 16 }); for (const zz of [17, 29]) for (const [x, g] of [[6.05, E], [45.95, O]] as const) L({ tipo: "bulkhead", x, y: 2.6, z: zz, giro: g, zona: FI, color: ROJO, k: 2.4, de: S }); for (const x of [22, 30]) L({ tipo: "slab", x, y: 4.4, z: 6, zona: SA, color: FRIA, k: 3, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id }), marca = (id: string): Efecto => ({ hacer: "marca", id });
const SIG = ["sala2", "sala3", "original"];
for (const [i, a] of Z.entries()) n.aparatos.push({ id: `abre${i + 1}`, x: 22.8, y: 1.4, z: a + 0.02, mira: "s", zona: SALAS[i], usar: T("Abrir la puerta", "Open the door"), al: [{ hacer: "abrir", puerta: `p${i + 1}` }, { hacer: "sonido", id: "cerrojo" }, paso(SIG[i])], forma: "panel" });
n.aparatos.push(
  { id: "original", x: 26, y: 1, z: 23.5, mira: "s", zona: FI, usar: T("Destapar el original", "Uncover the original"), al: [marca("encoge"), { hacer: "sonido", id: "alarma" }, paso("aguanta"), { hacer: "tras", s: 2, al: [{ hacer: "encuentro", id: "censores" }] }], forma: "nada", radio: 2 },
  { id: "cabina", x: 8.6, y: 1.35, z: 66.6, mira: "e", zona: "sala2", usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 20.02, y: 1.5, z: 95.4, mira: "e", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 29.6, y: 1.5, z: 36.02, mira: "s", zona: "sala3", usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin3", x: 12.02, y: 1.5, z: 21, mira: "e", zona: FI, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = Z.map((a, i) => ({ id: `balcon${i + 1}`, x: 24, z: a + 0.9, y: G, giro: 0, zona: SALAS[i] }));
n.pasos = [
  { id: "sala1", texto: T("Las franjas negras tapan: ni te ven ni las ves. Cruza dentro de una y abre la puerta", "The black strips hide you: they can't see in, you can't see out. Cross inside one and open the door"), en: [22.8, 1.4, 75] },
  { id: "sala2", texto: T("Estas van al fondo y vuelven: déjate llevar", "These go to the far end and back: ride one"), en: [22.8, 1.4, 56] },
  { id: "sala3", texto: T("Ahora son pequeñas y paran poco. Salta de una a otra", "Now they are small and hardly stop. Hop from one to the next"), en: [22.8, 1.4, 37] },
  { id: "original", texto: T("El original está dentro de la última franja. Destápalo", "The original is inside the last strip. Uncover it"), en: [26, 1.4, 24.4] },
  { id: "aguanta", texto: T("La franja encoge y vienen de los cuatro lados. Acaba con ellos", "The strip is shrinking and they come from all four sides. Take them out"), en: [26, 1.4, 25] },
  { id: "salir", texto: T("Ya no queda nada tachado. Sal por la puerta norte", "Nothing is struck out any more. Leave through the north door"), en: [26, 1.4, 5.4], salida: true },
];
const pone = (id: string, zona: string, ...t: [string, number, number, Lado, number?, [number, number]?][]) => t.forEach(([tipo, x, zz, mira, y = 0, ronda], i) => n.encuentros.push({ id: `${id}${i}`, zona, puesto: true, tropa: [{ tipo, x, z: zz, y, mira, ronda }] }));
pone("s1", "sala1", ["cyberrifle", 18, 75.5, "s", G, [12, 75.5]], ["cyberpistol", 33, 75.5, "s", G], ["cyberpistol", 26, 80, "s"]);
pone("s2", "sala2", ["cyberrifle", 14, 56.5, "s", G], ["cyberrifle", 37, 56.5, "s", G, [30, 56.5]], ["cybershotgun", 20, 61, "s"], ["cyberblade", 34.6, 61.6, "s"]);
pone("s3", "sala3", ["cyberrifle", 13, 37.5, "s", G, [21, 37.5]], ["cyberrifle", 32, 37.5, "s", G], ["cyberpistol", 38.4, 37.5, "s", G], ["cybershock", 26, 41.2, "s"]);
type Q = [string, number, number, number]; n.encuentros.push({ id: "censores", zona: FI, al: [marca("libre"), { hacer: "abrir", puerta: "salida" }, paso("salir"), { hacer: "cumple", tipo: "clear" }], tropa: ([["cyberpistol", 8.6, 17, 0], ["cyberpistol", 43.4, 29, 0.6], ["cyberblade", 43.4, 17, 3], ["cyberrifle", 8.6, 29, 6], ["cybershotgun", 43.4, 16, 11], ["cybershock", 8.6, 28, 14], ["cyberrifle", 43.4, 30, 20], ["cyberpistol", 8.6, 16, 22], ["cyberaxe", 43.4, 18, 29], ["cybercaptain", 8.6, 30, 34]] as Q[]).map(([tipo, x, zz, tras]) => ({ tipo, x, z: zz, y: 0, tras })) });
n.disparadores = [{ id: "inicio", x0: 20, z0: 93, x1: 32, z1: 103, al: [paso("sala1")] }, { id: "sale", x0: 18, z0: 2, x1: 34, z1: 9, necesita: ["libre"], al: [{ hacer: "ganar" }] }];
export const E3N8: Nivel = z.acaba();
