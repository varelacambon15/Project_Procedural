// Etapa 3 · Nivel 10. La bóveda: el Archivista. Se le mata disparando. Al perder cada cuarto de vida se archiva en tres estanterías de datos, y
// hay que tumbarlas para que vuelva. Del techo cuelgan cuatro cargas: una bien soltada lo pone de rodillas y le abre la coraza.
import { Lienzo, T } from "../../game/autor/lienzo";
import type { Caida, Efecto, Lado, Lampara, Mueble, Nivel, PiezaId } from "./tipos";

const PI = Math.PI, E = PI / 2, O = -PI / 2, N = PI, S = "siempre" as const, FIN = "limpio:jefe";
const NEUTRA = 0xf2eadb, FRIA = 0xc8e0f0, ORO = 0xffc060, AMBAR = 0xffa844, ROJA = 0xff4a34;
const X0 = 14, X1 = 46, Z0 = 20, Z1 = 52, H = 12;

const z = new Lienzo(60, 88, 1, "e3-l10", {
  inicio: { x: 30, y: 0, z: 83.4, mira: "n" }, niebla: { color: 0x0b0f13, cerca: 34, lejos: 100 }, foco: [30, 40], alturas: [0], contrarreloj: 540, nombre: T("Bóveda", "Vault"),
});
const n = z.n, r = (x0: number, z0: number, x1: number, z1: number) => ({ x0, z0, x1, z1 }), s = (zona: string, techo: number) => ({ zona, suelo: 0, techo });
n.zonas = {
  recibidor: { nombre: T("Antecámara", "Antechamber"), muro: "yeso", piso: "terrazo", cielo: "placas", tintes: { muro: [0x37444a, 0xa6aca6], piso: 0x666a68 }, ambiente: [[0.085, 0.09, 0.09], [0.165, 0.17, 0.17]] },
  custodia: { nombre: T("Sala de custodia", "Custody room"), muro: "yeso", piso: "terrazo", cielo: "vigas", tintes: { muro: [0x46323a, 0xaca49c], piso: 0x6c6a62, cielo: 0x3c4038 }, ambiente: [[0.1, 0.1, 0.098], [0.19, 0.19, 0.185]] },
  boveda: { nombre: T("Bóveda", "Vault"), muro: "hormigon", piso: "pizarra", cielo: "losa", tintes: { muro: [0x5a646a, 0x868e92], piso: 0x70757a }, ambiente: [[0.23, 0.24, 0.255], [0.36, 0.375, 0.4]] },
  salida: { nombre: T("Ascensor de la bóveda", "Vault lift"), muro: "panel", piso: "chapa", cielo: "placas", tintes: { muro: [0x55606a, 0x9aa0a0], piso: 0x55524d }, ambiente: [[0.12, 0.12, 0.12], [0.23, 0.23, 0.23]] },
};
const RE = "recibidor", CU = "custodia", BO = "boveda", SA = "salida";
z.pinta(0, r(24, 76, 36, 86), s(RE, 3.6)); z.pinta(0, r(28, 75, 32, 76), s(RE, 2.8)); z.pinta(0, r(19, 58, 41, 75), s(CU, 5.2)); z.pinta(0, r(28, 52, 32, 58), s(CU, 3.4));
z.pinta(0, r(X0, Z0, X1, Z1), s(BO, H)); z.pinta(0, r(28, 19, 32, 20), s(SA, 2.8)); z.pinta(0, r(26, 12, 34, 19), s(SA, 3));
n.puertas = [
  { id: "entrada", x: 30, z: 75.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: RE, tipo: "carga", rotulo: T("CUSTODIA", "CUSTODY") },
  { id: "boveda", x: 30, z: 57.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: CU, tipo: "estanca", con: ["paso"], rotulo: T("BÓVEDA", "VAULT") },
  { id: "salida", x: 30, z: 19.5, y: 0, ancho: 4, alto: 2.8, eje: "x", zona: SA, tipo: "ascensor", con: [FIN] },
];

// ---------- El jefe ----------
n.jefe = { encuentro: "jefe", x: 30, z: 36, r: 15, vida: 0.7, prestado: r(X0 + 1, Z0 + 1, X1 - 1, Z1 - 1), circuitos: [], fases: [
  { hasta: 1, ataques: [] }, { hasta: 0.6, ataques: [], al: [{ hacer: "tras", s: 9, al: [{ hacer: "encuentro", id: "refuerzo" }] }] }, { hasta: 0.35, ataques: [], al: [{ hacer: "tras", s: 9, al: [{ hacer: "encuentro", id: "refuerzo2" }] }] },
] };
const carga = (id: string, pieza: PiezaId, x: number, zz: number, tx: number, tz: number, g: number, mira: Lado, variante: 0 | 1): Caida => {
  n.aparatos.push({ id: `suelta-${id}`, x: tx, y: 1.0, z: tz, mira, zona: BO, usar: T("Soltar la carga", "Release the load"), al: [{ hacer: "marca", id }], forma: "nada", radio: 1.8 });
  return { id, zona: BO, pieza, x, z: zz, y: 6.6, giro: 0, cable: H - 0.3, suelo: 0, con: id, torno: { x: tx, y: 0, z: tz, giro: g }, variante };
};
n.caidas = [
  carga("no", "estanteSala", 23, 30, X0 + 0.5, 30, E, "e", 0), carga("ne", "estanteSala", 37, 30, X1 - 0.5, 30, O, "o", 1), carga("so", "archivador", 23, 42, X0 + 0.5, 42, E, "e", 0), carga("se", "estanteSala", 37, 42, X1 - 0.5, 42, O, "o", 0),
];

// ---------- Muebles ----------
const m = (id: Mueble["id"], x: number, zz: number, giro: number, zona: string, q: Partial<Mueble> = {}) => z.mueble({ id, x, z: zz, y: 0, giro, zona, ...q });
m("mostrador", 27, 80, E, RE); m("sofa", 34.4, 80, O, RE); m("fichero", 24.34, 84, E, RE); m("casillero", 35.7, 84.4, O, RE); m("cajas", 25.2, 77.4, 0.2, RE);
for (const [x, zz, g] of [[24, 70, 0], [36, 70, 0], [30, 67, 0]] as const) m("mesaCensor", x, zz, g + 0.1, CU); for (const x of [22, 25.4, 34.6, 38]) m("estanteSala", x, 58.44, 0, CU, { variante: (x > 30 ? 1 : 0) as 0 | 1 }); m("planero", 20, 66, E, CU); m("planero", 40, 66, O, CU, { variante: 1 }); m("trituradora", 20, 73, E, CU); m("sacas", 39.6, 73.4, 1, CU); m("cart", 25, 63, 0.5, CU); m("fichero", 40.66, 62, O, CU);
// (la bóveda: muros de estanterías, y en el suelo solo lo justo para cubrirse; las cargas caídas son más parapeto)
for (const x of [17, 20.5, 24, 36, 39.5, 43]) { m("estanteSala", x, Z0 + 0.44, 0, BO, { variante: (x > 30 ? 1 : 0) as 0 | 1 }); m("estanteSala", x, Z1 - 0.44, N, BO, { variante: (x > 30 ? 0 : 1) as 0 | 1 }); }
for (const zz of [24.5, 36, 47.5]) { m("estanteSala", X0 + 0.44, zz, E, BO); m("estanteSala", X1 - 0.44, zz, O, BO, { variante: 1 }); }
m("mesaLectura", 24, 48, 0.2, BO); m("mesaLectura", 36.4, 24.4, -0.2, BO, { variante: 1 }); m("cajas", 43, 36, 0.4, BO); m("cart", 34, 62.6, 0.8, CU); m("sacas", 17, 38.6, 0.6, BO);
m("planero", 30, 45.6, 0, BO); m("planero", 19.4, 36, E, BO, { variante: 1 }); m("planero", 40.6, 36, O, BO); m("mesaCensor", 30, 26.6, 0, BO); m("cabina", 26, 51.5, N, BO);
m("cajas", 33, 13.2, 0.2, SA);

// ---------- Letreros ----------
const l = (es: string, en: string, x: number, y: number, zz: number, mira: Lado, ancho: number, alto: number, zona: string, estilo: "placa" | "letras" | "aviso" | "suelo" | "nota" = "placa", sub?: [string, string]) => z.letrero({ texto: T(es, en), sub: sub ? T(...sub) : undefined, x, y, z: zz, mira, ancho, alto, zona, estilo });
l("CUSTODIA", "CUSTODY", 30, 3.2, 76.04, "s", 2.8, 0.42, RE, "letras"); l("BÓVEDA", "VAULT", 30, 4.1, 58.04, "s", 3, 0.6, CU, "letras");
l("NO PASAR BAJO LA CARGA", "KEEP CLEAR OF THE LOAD", 28.04, 1.8, 55, "e", 2.2, 0.8, CU, "aviso", ["Se suelta desde el torno o cortando el cable", "Released at the winch or by cutting the cable"]); l("ESTRATO 12", "STRATUM 12", 30, 6.4, Z0 + 0.04, "s", 6, 1.1, BO, "letras");
n.manchas = [[30, 80, 3, 3, RE], [28, 64, 4, 3, CU], [35, 66, 3, 3, CU], [24, 36, 5, 4, BO], [36, 37, 5, 4, BO], [30, 30, 4, 4, BO]].map(([x, zz, w, d, zona], i) => ({ tipo: (["stain", "crack"] as const)[i % 2], x: x as number, z: zz as number, w: w as number, d: d as number, y: 0, giro: i * 0.8, zona: zona as string }));
n.adornos = [{ id: "corcho", x: 24.02, y: 1.8, z: 81.6, giro: E, zona: RE, w: 1.8 }, ...([[27, 72, CU], [33, 64, CU], [27, 34, BO], [34, 39, BO], [22, 46, BO]] as const).map(([x, zz, zona], i) => ({ id: "papeles" as const, x, y: 0.01, z: zz, giro: i, zona }))];

// ---------- Luz ----------
const L = (k: Lampara) => z.lampara(k);
for (const [x, zz] of [[24, 71], [36, 71], [24, 62], [36, 62]]) L({ tipo: "pendant", x, y: 5.2, z: zz, cuelga: 1.6, zona: CU, color: NEUTRA, k: 6, de: S, alcance: 11 });
for (const [x, zz] of [[30, 25], [30, 47], [18.5, 25], [41.5, 25], [18.5, 47], [41.5, 47]]) L({ tipo: "bell", x, y: H, z: zz, cuelga: 4.4, zona: BO, color: x === 30 ? NEUTRA : ORO, k: 15, de: S, alcance: 17 }); L({ tipo: "bell", x: 30, y: H, z: 36, cuelga: 3, zona: BO, color: FRIA, k: 24, de: S, alcance: 22 });
for (const zz of [30, 42]) { L({ tipo: "bulkhead", x: X0 + 0.05, y: 2.5, z: zz, giro: E, zona: BO, color: AMBAR, k: 1.1, de: S }); L({ tipo: "bulkhead", x: X1 - 0.05, y: 2.5, z: zz, giro: O, zona: BO, color: AMBAR, k: 1.1, de: S }); }
for (const zz of [79, 84]) L({ tipo: "slab", x: 30, y: 3.6, z: zz, zona: RE, color: NEUTRA, k: 3.2, de: S }); L({ tipo: "slab", x: 30, y: 3.4, z: 55, zona: CU, color: ROJA, k: 2.2, de: S }); L({ tipo: "slab", x: 30, y: 3, z: 15.5, zona: SA, color: NEUTRA, k: 3, de: S });

// ---------- Lo que se hace ----------
const paso = (id: string): Efecto => ({ hacer: "paso", id });
n.aparatos.push(
  { id: "puesto", x: 32.6, y: 1.15, z: 58.02, mira: "s", zona: CU, usar: T("Abrir la bóveda", "Open the vault"), al: [{ hacer: "marca", id: "paso" }, { hacer: "sonido", id: "alarma" }, paso("jefe")], forma: "terminal", radio: 1.8 },
  { id: "cabina", x: 26, y: 1.35, z: 50.9, mira: "n", zona: BO, usar: T("Usar la cabina de curación", "Use the med booth"), al: [{ hacer: "vida", n: 40 }], usos: 3, forma: "nada", radio: 1.7 },
  { id: "botiquin", x: 24.02, y: 1.5, z: 78.6, mira: "e", zona: RE, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }, { id: "botiquin2", x: 31.98, y: 1.5, z: 54, mira: "o", zona: CU, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" },
);
n.cofres = [{ id: "custodia", x: 20, z: 60.4, y: 0, giro: E, zona: CU }, { id: "boveda", x: 34, z: 50.9, y: 0, giro: N, zona: BO }];
n.pasos = [
  { id: "puesto", texto: T("Abre la bóveda desde el puesto de custodia", "Open the vault from the custody post"), en: [32.6, 1.4, 59.4] },
  { id: "jefe", texto: T("Entra y destruye al Archivista. Si se archiva, tumba sus estanterías", "Go in and destroy the Archivist. If it files itself away, bring down its shelves"), en: [30, 1.4, 49] },
  { id: "salir", texto: T("Sal en el ascensor", "Leave in the lift"), en: [30, 1.4, 15.4], salida: true },
];
n.encuentros = [
  { id: "c1", zona: CU, puesto: true, tropa: [{ tipo: "cyberpistol", x: 27, z: 69, mira: "n" }, { tipo: "cyberrifle", x: 34, z: 65, mira: "o" }] }, { id: "c2", zona: CU, puesto: true, tropa: [{ tipo: "cybershotgun", x: 24, z: 66, mira: "e" }, { tipo: "cyberpistol", x: 37, z: 60.6, mira: "s" }] },
  { id: "jefe", zona: BO, tropa: [{ tipo: "jefe_archivista", x: 30, z: 33 }] },
  { id: "refuerzo", zona: BO, tropa: [{ tipo: "cyberpistol", x: 16, z: 27.4 }, { tipo: "cyberpistol", x: 44, z: 27.4, tras: 2 }] }, { id: "refuerzo2", zona: BO, tropa: [{ tipo: "cyberrifle", x: 16, z: 45 }, { tipo: "cyberblade", x: 44, z: 45, tras: 3 }] },
];
n.disparadores = [{ id: "inicio", x0: 24, z0: 76, x1: 36, z1: 86, al: [paso("puesto")] }, { id: "dentro", x0: 24, z0: 42, x1: 36, z1: 50.6, al: [{ hacer: "marca", id: "dentro" }, { hacer: "encuentro", id: "jefe" }, { hacer: "sonido", id: "alarma" }] }, { id: "salida", x0: 26, z0: 12, x1: 34, z1: 18, necesita: [FIN], al: [{ hacer: "ganar" }] }];
n.juntos = [{ necesita: [FIN], al: [{ hacer: "cumple", tipo: "boss" }, { hacer: "sonido", id: "cerrojo" }, paso("salir")] }];
export const E3N10: Nivel = z.acaba();
