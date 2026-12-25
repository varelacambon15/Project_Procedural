// Plano del hall: qué hay en cada zona, dónde y cuánto ocupa. Puro (sin escena): lo comparten el decorado (hallzonas.ts), los
// puestos (hallcollide.ts), las reglas del mobiliario (furnplace.ts), el mapa y las pruebas. Metros; `yaw` como en Three.js
// (0 = de cara al fondo, +z). Una pieza con `libre` se usa por delante y conserva esos metros despejados.
import { CABINA, HALL, PARADAS } from "./sitios";

const L = Math.PI / 2, R = -Math.PI / 2, F = Math.PI, B = HALL.BACK;
export type ZonaId = "entrada" | "armeria" | "forja" | "estar" | "ascensor" | "intendencia" | "operaciones" | "centro";
export interface Zona { id: ZonaId; x0: number; x1: number; z0: number; z1: number; /** Clave del rótulo pintado en el suelo, dónde va y su giro. */ rotulo?: { clave: string; x: number; z: number; giro: number; color: string } }
export const ZONAS: Zona[] = [
  { id: "entrada", x0: -12, x1: 12, z0: 0, z1: 7 },
  { id: "centro", x0: -12, x1: 12, z0: 7, z1: 27.6 },
  { id: "armeria", x0: -24, x1: -13.4, z0: 0, z1: 18.2, rotulo: { clave: "zone.armory", x: -14.6, z: 10.8, giro: L, color: "#8fd4ea" } },
  { id: "forja", x0: -24, x1: -13.4, z0: 18.2, z1: 28.3, rotulo: { clave: "sign.forge", x: -14.9, z: 24.8, giro: L, color: "#ff8a3a" } },
  { id: "estar", x0: -24, x1: -6, z0: 28.3, z1: B },
  { id: "ascensor", x0: -6, x1: 6, z0: 31, z1: B },
  { id: "intendencia", x0: 7, x1: 24, z0: 27.6, z1: B, rotulo: { clave: "fs.sign", x: 13, z: 33.6, giro: F, color: "#8fd66a" } },
  { id: "operaciones", x0: 13.4, x1: 24, z0: 5.4, z1: 27.6, rotulo: { clave: "zone.ops", x: 15.2, z: 18, giro: R, color: "#f2b45a" } },
];

/** Puestos fijos con su caja (mitades en local) y su mostrador. El orden lo usan las persianas de progreso. */
export const PUESTOS = [
  { id: "chest", x: -23.1, z: 10.0, yaw: L, hx: 0.75, h: 1.6, hz: 0.45 },
  { id: "bench", x: -22.9, z: 15.4, yaw: L, hx: 1.4, h: 1.0, hz: 0.6 },
  { id: "storage", x: -19.4, z: 0.55, yaw: 0, hx: 1.3, h: 2.1, hz: 0.35 },
  { id: "contracts", x: 23.1, z: 24.6, yaw: R, hx: 1.2, h: 2.4, hz: 0.2 },
  { id: "forge", x: -22.6, z: 21.4, yaw: L, hx: 1.15, h: 2.35, hz: 0.45 },
];
/** Armero (mueble en venta) y su hueco en la pared; terminal de Intendencia; asistente. */
export const ARMERO = { x: -23.95, z: 4.4, yaw: L } as const;
export const TIENDA = { x: 13, z: B - 0.65, yaw: F } as const;
export const ASISTENTE = { x: 21.5, z: 12.4, yaw: R } as const;
/** Paneles colgados: vitrina de coleccionables, tablón de honores y récords, noticias. */
export const PANELES = {
  coleccion: { x: 9, z: 0.18, yaw: 0 }, honores: { x: 23.4, z: 6.6, yaw: R }, tele: { x: -12, y: 2.05, z: B - 0.24, yaw: F },
  neon: { x: -12, y: 4.6, z: B - 0.08, yaw: F }, diana: { x: -23.93, y: 1.75, z: 34.6, yaw: L },
} as const;
/** Lo que se corrió la entreplanta respecto a su modelo (nació con el hall de 28 m). */
export const ENTREPLANTA_DZ = B - 28;

export type PiezaHall = "vitrina" | "fusiles" | "reja" | "lamas" | "cajasMunicion" | "yunque" | "bidones" | "gases" | "carro" | "sofa" | "mesaBaja" | "libreria" | "barra" | "planta" | "lampara"
  | "contrapeso" | "cuadro" | "bolardo" | "mostradorAlmacen" | "estanteria" | "palet" | "transpaleta" | "mesaMando" | "silla" | "bancos" | "directorio" | "recepcion" | "portico" | "remolque" | "carretilla";
export interface Fijo { id: PiezaHall; zona: ZonaId; x: number; z: number; yaw: number; w: number; d: number; h: number; /** Metros despejados delante. */ libre?: number; /** Variante del dibujo. */ v?: number; /** Lo que choca, si no es la huella entera: centro x/z, ancho, alto, fondo y altura de la base (en local). */ bultos?: readonly (readonly [number, number, number, number, number, number])[] }
export const FIJOS: Fijo[] = [
  // Entrada: recepción a la derecha, asientos a la izquierda y el directorio; en medio, nada hasta el ascensor
  { id: "recepcion", zona: "entrada", x: 17, z: 2.2, yaw: 0, w: 4.9, d: 1.86, h: 1.14, libre: 1.4 },
  { id: "bancos", zona: "entrada", x: -9.4, z: 0.95, yaw: 0, w: 2.4, d: 0.6, h: 0.85, libre: 1.0 },
  { id: "planta", zona: "entrada", x: -7.4, z: 0.95, yaw: 0, w: 0.7, d: 0.7, h: 1.4 },
  { id: "planta", zona: "entrada", x: 21, z: 1.2, yaw: 1, w: 0.7, d: 0.7, h: 1.4 },
  { id: "directorio", zona: "entrada", x: 3.5, z: 4.5, yaw: Math.PI * 0.9, w: 0.92, d: 0.3, h: 2.15 },
  // Centro: a cada lado del eje, y a más de cuatro metros de las demás zonas. El pórtico con el robot, y el remolque con la carretilla
  { id: "portico", zona: "centro", x: -7.6, z: 15.4, yaw: F, w: 5.1, d: 7.0, h: 6.2, bultos: [
    [0, -1.25, 4.36, 0.2, 4.36, 0], [-0.1, -1.25, 2.4, 4.2, 1.9, 0.2], ...[-2.3, 2.3].flatMap((x) => [-3, 0.5].map((z) => [x, z, 0.46, 5.2, 0.46, 0] as const)), [0, -1.25, 5.1, 1.2, 4.4, 5.0], [-1.72, -1.25, 0.9, 1.1, 3.1, 2.16], [0.8, 2.35, 1.95, 1.5, 1.7, 0], [2.18, 3.05, 0.7, 1.9, 0.7, 0], [-1.55, 2.3, 1.2, 1.05, 0.85, 0], [2.25, 1.75, 0.5, 0.6, 0.8, 0]] },
  { id: "remolque", zona: "centro", x: 7.9, z: 19.6, yaw: F, w: 2.5, d: 6.8, h: 2.35, bultos: [[0, 0, 2.4, 0.74, 5.3, 0], [0, 0.9, 2.3, 1.6, 3.2, 0.74], [0, -1.6, 2.1, 0.65, 1.0, 0.74], [0, 2.95, 0.5, 0.45, 0.9, 0]] },
  { id: "carretilla", zona: "centro", x: 7.4, z: 12.2, yaw: F / 2 + F, w: 1.3, d: 4.6, h: 2.25, bultos: [[0, -0.35, 1.2, 2.2, 2.2, 0], [0, 0.88, 1.0, 2.3, 0.3, 0], [0, 1.65, 1.25, 1.15, 1.25, 0]] },
  // Armería: dos mostradores exentos que hacen calle con los puestos de la pared
  { id: "vitrina", zona: "armeria", x: -15.6, z: 6.6, yaw: R, w: 3.2, d: 0.85, h: 1.05 },
  { id: "vitrina", zona: "armeria", x: -15.6, z: 14.2, yaw: R, w: 3.2, d: 0.85, h: 1.05, v: 1 },
  { id: "fusiles", zona: "armeria", x: -23.68, z: 12.6, yaw: L, w: 1.9, d: 0.42, h: 2.0 },
  { id: "fusiles", zona: "armeria", x: -21.95, z: 0.4, yaw: 0, w: 1.9, d: 0.42, h: 2.0, v: 1 },
  { id: "reja", zona: "armeria", x: -14.2, z: 2.0, yaw: R, w: 3.4, d: 0.14, h: 2.7 },
  { id: "cajasMunicion", zona: "armeria", x: -16.4, z: 0.95, yaw: 0.12, w: 1.9, d: 1.0, h: 1.05 },
  { id: "lamas", zona: "forja", x: -20.4, z: 18.2, yaw: 0, w: 5.3, d: 0.22, h: 2.75 },
  // Forja: taller pesado entre mamparas
  { id: "yunque", zona: "forja", x: -17.0, z: 21.0, yaw: L, w: 2.5, d: 0.95, h: 1.0 },
  { id: "bidones", zona: "forja", x: -22.55, z: 25.9, yaw: 0.2, w: 1.6, d: 1.6, h: 1.0 },
  { id: "gases", zona: "forja", x: -20.9, z: 27.7, yaw: F, w: 1.5, d: 0.55, h: 1.75 },
  { id: "carro", zona: "forja", x: -18.3, z: 26.9, yaw: 2.6, w: 1.15, d: 0.75, h: 1.05 },
  { id: "lamas", zona: "forja", x: -20.4, z: 28.3, yaw: 0, w: 5.3, d: 0.22, h: 2.75, v: 1 },
  // Estar: sofás enfrentados bajo el techo de listones, barra y librería
  { id: "sofa", zona: "estar", x: -14.2, z: 30.3, yaw: 0, w: 2.08, d: 0.9, h: 0.8 },
  { id: "sofa", zona: "estar", x: -14.2, z: 34.1, yaw: F, w: 2.08, d: 0.9, h: 0.8 },
  { id: "mesaBaja", zona: "estar", x: -14.2, z: 32.2, yaw: 0, w: 1.3, d: 0.7, h: 0.42 },
  { id: "libreria", zona: "estar", x: -23.6, z: 31.2, yaw: L, w: 1.9, d: 0.38, h: 2.3, libre: 0.9 },
  { id: "barra", zona: "estar", x: -19.3, z: B - 0.75, yaw: F, w: 4.3, d: 0.78, h: 1.25, libre: 1.2 },
  { id: "planta", zona: "estar", x: -12.7, z: 30.1, yaw: 0.4, w: 0.7, d: 0.7, h: 1.4 },
  { id: "planta", zona: "estar", x: -22.7, z: 29.3, yaw: 2, w: 0.7, d: 0.7, h: 1.4 },
  { id: "lampara", zona: "estar", x: -16.1, z: 30.2, yaw: 0, w: 0.42, d: 0.42, h: 1.75 },
  { id: "lampara", zona: "estar", x: -12.4, z: 34.3, yaw: 0, w: 0.42, d: 0.42, h: 1.75 },
  // Ascensor: contrapeso y guías a un lado, cuadro de maniobra al otro
  { id: "contrapeso", zona: "ascensor", x: 3.6, z: B - 1.5, yaw: F, w: 1.7, d: 1.6, h: 2.3 },
  { id: "cuadro", zona: "ascensor", x: -4.55, z: B - 0.6, yaw: F, w: 3.1, d: 0.74, h: 2.25 },
  { id: "bolardo", zona: "ascensor", x: -2.75, z: 34.3, yaw: 0, w: 0.26, d: 0.26, h: 1.0 },
  { id: "bolardo", zona: "ascensor", x: 2.75, z: 34.3, yaw: 0, w: 0.26, d: 0.26, h: 1.0 },
  // Intendencia: mostrador a los lados del terminal y estanterías cargadas
  { id: "mostradorAlmacen", zona: "intendencia", x: 10.2, z: B - 1.55, yaw: F, w: 2.6, d: 0.8, h: 1.08 },
  { id: "mostradorAlmacen", zona: "intendencia", x: 15.8, z: B - 1.55, yaw: F, w: 2.6, d: 0.8, h: 1.08, v: 1 },
  { id: "estanteria", zona: "intendencia", x: 20.7, z: B - 0.85, yaw: F, w: 2.9, d: 1.1, h: 4.3 },
  { id: "estanteria", zona: "intendencia", x: 23.0, z: 34.4, yaw: R, w: 5.4, d: 1.1, h: 4.3, v: 1 },
  { id: "palet", zona: "intendencia", x: 8.6, z: 34.4, yaw: 0.06, w: 1.25, d: 1.25, h: 1.5 },
  { id: "palet", zona: "intendencia", x: 8.7, z: 31.2, yaw: 1.5, w: 1.25, d: 1.25, h: 1.1, v: 1 },
  { id: "transpaleta", zona: "intendencia", x: 17.2, z: 31.4, yaw: 2.5, w: 0.7, d: 1.9, h: 1.25 },
  // Operaciones: mesa de mando que separa el tablón de contratos del paso
  { id: "mesaMando", zona: "operaciones", x: 16.0, z: 24.4, yaw: R, w: 4.0, d: 0.95, h: 1.5 },
  { id: "silla", zona: "operaciones", x: 14.9, z: 23.4, yaw: 1.2, w: 0.7, d: 0.7, h: 1.1 },
  { id: "silla", zona: "operaciones", x: 14.8, z: 25.4, yaw: 1.9, w: 0.7, d: 0.7, h: 1.1 },
];
/** Conjuntos en venta en Intendencia: el hall empieza con lo imprescindible y cada uno llena su zona al comprarlo. */
export const LOTES = ["waiting", "lounge", "library", "bar", "workshop", "displays", "gunracks", "opsdesk", "freight", "mech"] as const;
export type LoteId = (typeof LOTES)[number];
export const esLote = (id: string): id is LoteId => (LOTES as readonly string[]).includes(id);
const LOTE: Partial<Record<PiezaHall, LoteId>> = {
  bancos: "waiting", sofa: "lounge", mesaBaja: "lounge", lampara: "lounge", libreria: "library", barra: "bar", yunque: "workshop", bidones: "workshop", gases: "workshop", carro: "workshop",
  vitrina: "displays", fusiles: "gunracks", cajasMunicion: "gunracks", reja: "gunracks", mesaMando: "opsdesk", silla: "opsdesk", remolque: "freight", carretilla: "freight", portico: "mech",
};
/** Conjunto al que pertenece una pieza (null: es del edificio y está siempre: recepción, directorio, mamparas, ascensor e Intendencia). */
export const loteDe = (f: Fijo): LoteId | null => (f.id === "planta" ? (f.zona === "estar" ? "lounge" : "waiting") : LOTE[f.id] ?? null);
/** ¿Está puesta esa pieza con lo comprado? Sin lista, todas (el hall completo). */
const puesta = (f: Fijo, tiene?: ReadonlySet<string>) => { const l = loteDe(f); return !l || !tiene || tiene.has(l); };

/** Contenedores de carga del kit, junto a las estanterías (dos en el suelo y uno encima). */
export const CONTENEDORES = [[19.9, 0, 27.9, L], [19.9, 0, 30.2, L + 0.06], [19.95, 1.2, 29.0, L - 0.05]] as const;
/** Pilares del kit: ninguno delante de un puesto; los del fondo pasan por los huecos de la entreplanta. */
export const PILARES = { izq: [7.6, 18.2, 28.3], dcha: [10, 22, 28.9], frente: [-13, -6, 5, 13], fondo: [-16, -8, 7.2, 18] } as const;
/** Techos bajos: listones de la zona de estar, bastidor de la armería y el de operaciones (centro, medidas y altura de la cara de abajo). */
export const TECHOS = {
  estar: { x: -14.3, z: 32.25, w: 10.6, d: 6.7, y: 3.2 }, armeria: { x: -18.6, z: 9.6, w: 9.2, d: 15.4, y: 4.7 }, operaciones: { x: 18.8, z: 16.5, w: 8.8, d: 21, y: 4.9 },
} as const;

/** Cajas de choque de lo fijo (con `tiene`, solo de lo comprado): [nombre, x0, y0, z0, x1, y1, z1]. */
export function cajasFijas(tiene?: ReadonlySet<string>): [string, number, number, number, number, number, number][] {
  return FIJOS.flatMap((f, i) => { if (!puesta(f, tiene)) return []; const c = Math.cos(f.yaw), s = Math.sin(f.yaw), A = Math.abs(c), S = Math.abs(s);
    return (f.bultos ?? [[0, 0, f.w, f.h, f.d, 0] as const]).map(([x, z, w, h, d, y], k): [string, number, number, number, number, number, number] => { const a = (A * w + S * d) / 2, b = (S * w + A * d) / 2, X = f.x + x * c + z * s, Zz = f.z - x * s + z * c; return [`${f.id}#${i}${f.bultos ? `.${k}` : ""}`, X - a, y, Zz - b, X + a, y + h, Zz + b]; }); });
}
/** Lucernarios de la cubierta (centro, ancho y largo): dos filas a los lados del eje, entre cerchas. */
export const LUCERNARIOS = [2.0, 12, 20, 28].flatMap((z) => [-5.6, 5.6].map((x) => ({ x, z: z < 3 ? 2.0 : z, w: 3.6, d: z < 3 ? 2.6 : 5.2 })));

/** Postes de la entreplanta y lo que queda con poco techo (bajo ella y bajo los listones del estar). */
export const POSTES_ENTREPLANTA = ([[-20, 11.2], [-20, 17.5], [-20, 23.8], [-14, 23.8], [-9.2, 23.8], [-5.2, 23.8]] as const).map(([x, z]) => [x, z + ENTREPLANTA_DZ] as const);
/** Rectángulos que no admiten muebles: `rot` en grados, como en furnplace.ts. */
export interface Rect { x: number; z: number; w: number; d: number; rot: number }
const G = 180 / Math.PI;
export const TECHO_BAJO: Rect[] = [{ ...TECHOS.estar, rot: 0 }, { x: -21.9, z: 19.45 + ENTREPLANTA_DZ, w: 4.2, d: 17.1, rot: 0 }, { x: -14.4, z: 26 + ENTREPLANTA_DZ, w: 19, d: 4.2, rot: 0 }];
/** Huella de una pieza más lo que se deja libre delante. */
export const conPaso = (o: { x: number; z: number; yaw: number; w: number; d: number }, libre: number, holgura = 0): Rect => ({ x: o.x + Math.sin(o.yaw) * libre / 2, z: o.z + Math.cos(o.yaw) * libre / 2, w: o.w + holgura, d: o.d + libre, rot: o.yaw * G });
/** Sitio ocupado por lo fijo (con `tiene`, solo lo comprado) y por el paso hasta cada puesto y panel (2,5 m). */
export function ocupado(tiene?: ReadonlySet<string>): Rect[] {
  const p = (x: number, z: number, yaw: number, w: number, d: number, libre = 2.5) => conPaso({ x, z, yaw, w, d }, libre);
  return [
    ...PUESTOS.map((s) => p(s.x, s.z, s.yaw, s.hx * 2 + 0.2, s.hz * 2)), p(ARMERO.x, ARMERO.z, ARMERO.yaw, 4.5, 0.4), p(TIENDA.x, TIENDA.z, TIENDA.yaw, 1.6, 0.9), p(ASISTENTE.x, ASISTENTE.z, ASISTENTE.yaw, 2.1, 2.1),
    ...Object.values(PANELES).filter((q) => q !== PANELES.neon).map((q) => p(q.x, q.z, q.yaw, q === PANELES.diana ? 1.1 : q === PANELES.tele ? 3 : 4.4, 0.5)),
    p(0, 0, 0, 3.2, 0.2), // (tablón de anuncios)
    { x: PARADAS.hall.x, z: (B + PARADAS.hall.z - CABINA.frente - 2.5) / 2, w: CABINA.lado * 2 + 0.6, d: B - PARADAS.hall.z + CABINA.frente + 2.5, rot: 0 },
    { x: 21.5, z: 18, w: 5, d: 4, rot: 0 }, // (puerta de la sala de mando)
    ...FIJOS.filter((f) => puesta(f, tiene)).map((f) => conPaso(f, f.libre ?? 0)), ...CONTENEDORES.slice(0, 2).map(([x, , z]) => ({ x, z, w: 2.3, d: 1.4, rot: 0 })),
    ...PILARES.izq.map((z) => ({ x: -23.5, z, w: 0.9, d: 0.9, rot: 0 })), ...PILARES.dcha.map((z) => ({ x: 23.5, z, w: 0.9, d: 0.9, rot: 0 })),
    ...PILARES.frente.map((x) => ({ x, z: 0.5, w: 0.9, d: 0.9, rot: 0 })), ...PILARES.fondo.map((x) => ({ x, z: B - 0.5, w: 0.9, d: 0.9, rot: 0 })), ...[-23.5, 23.5].flatMap((x) => [0.5, B - 0.5].map((z) => ({ x, z, w: 0.9, d: 0.9, rot: 0 }))),
  ];
}

/** Zonas con nombre, para el directorio de la entrada y el mapa: clave de texto, color y flecha del directorio. */
export const ZONAS_NOMBRE: readonly { id: ZonaId; clave: string; color: string; flecha: string }[] = [
  { id: "armeria", clave: "zone.armory", color: "#8fd4ea", flecha: "←" }, { id: "forja", clave: "sign.forge", color: "#ff8a3a", flecha: "←" }, { id: "estar", clave: "zone.lounge", color: "#ffc27a", flecha: "↖" },
  { id: "ascensor", clave: "sign.range", color: "#e8eef2", flecha: "↑" }, { id: "intendencia", clave: "fs.sign", color: "#8fd66a", flecha: "↗" }, { id: "operaciones", clave: "zone.ops", color: "#f2b45a", flecha: "→" },
];

/** Suelos propios de cada zona (tapan las losetas de hormigón que quedan enteras debajo, que ya no se montan). */
const zonaDe = (id: ZonaId) => ZONAS.find((q) => q.id === id)!, SEP = 0.12;
export const SUELOS_ZONA = [
  { zona: "armeria", x0: -24 + SEP, x1: zonaDe("armeria").x1, z0: SEP, z1: zonaDe("armeria").z1 }, { zona: "forja", x0: -24 + SEP, x1: zonaDe("forja").x1, z0: zonaDe("forja").z0, z1: zonaDe("forja").z1 },
  { zona: "estar", x0: -24 + SEP, x1: zonaDe("estar").x1 - 1.2, z0: zonaDe("estar").z0, z1: B - SEP }, { zona: "operaciones", x0: zonaDe("operaciones").x0, x1: 24 - SEP, z0: zonaDe("operaciones").z0, z1: zonaDe("operaciones").z1 },
] as const;
/** ¿La loseta de 4 × 4 m centrada ahí queda del todo bajo los suelos de zona? (Se mira medio metro a medio metro; el rodapié no cuenta.) */
export function losetaTapada(x: number, z: number): boolean {
  for (let dx = -1.75; dx < 2; dx += 0.5) for (let dz = -1.75; dz < 2; dz += 0.5) if (!SUELOS_ZONA.some((q) => x + dx >= q.x0 && x + dx <= q.x1 && z + dz >= q.z0 && z + dz <= q.z1)) return false;
  return true;
}
