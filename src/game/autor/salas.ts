// Cómo se amuebla una sala: cada tipo es un conjunto pensado (qué va contra la pared, qué va en medio y cómo mira) y el
// colocador se encarga de que nada se pise, de que delante de las puertas quede sitio y de que siempre haya por dónde andar.
import type { Lado, Mueble, Txt, Zona } from "../../data/niveles/tipos";
import { ancho, area, Azar, DE, fondo, GIROS, T, type Lienzo, type R } from "./lienzo";

type Id = Mueble["id"];
/** Ancho, lo que sale por detrás y por delante (+z) y alto de cada mueble, en metros. */
const TAM: Partial<Record<Id, readonly [number, number, number, number]>> = {
  rack: [2.5, 0.53, 0.53, 2.5], capsula: [1.6, 1.1, 1.1, 1.5], mostrador: [5, 0.74, 0.93, 1.14], cuadro: [3.1, 0.37, 0.37, 2.25], caldera: [4.4, 1.05, 1.05, 1.9], bancos: [2.4, 0.25, 0.25, 0.5], cama: [0.9, 1, 1, 0.75], cajas: [2.6, 0.41, 0.41, 1.45], mesaMando: [4, 0.29, 0.61, 1.5], archivador: [0.5, 0.3, 0.3, 1.36],
  puesto: [1.9, 0.51, 0.83, 1.36], sofa: [2.1, 0.45, 0.45, 0.78], mesaJuntas: [3.8, 1.1, 1.1, 0.8], jardinera: [3.04, 0.47, 0.47, 0.95], arbol: [2.2, 1.1, 1.1, 3], barra: [4.3, 0.39, 0.39, 1.02], mesaComer: [0.94, 0.47, 0.47, 0.78], libreria: [1.9, 0.19, 0.19, 2.3], copiadora: [0.98, 0.35, 0.35, 1.06], bomba: [3.3, 0.95, 0.95, 3],
  tanque: [2.4, 0.88, 0.88, 2.8], pale: [1.12, 0.51, 0.51, 1.3], transpaleta: [0.56, 0.6, 0.6, 0.5], compresor: [3.3, 0.85, 0.85, 2.1], criobancada: [2.1, 0.5, 0.5, 1.12], armarioFrio: [2, 0.36, 0.36, 2.5], armario: [2, 0.36, 0.36, 2.5], vitrina: [2.74, 0.71, 0.71, 2.8], baterias: [2.42, 0.45, 0.45, 1.55], transformador: [3.4, 1.1, 1.1, 2.7], cascote: [1.6, 0.55, 0.55, 0.8],
  carro: [1.24, 0.3, 0.3, 1.66], mesaEmpalme: [2.8, 0.45, 0.45, 0.9], bobina: [1.26, 0.43, 0.43, 1.26], vallado: [1.86, 0.08, 0.08, 1], torno: [0.24, 0.73, 0.73, 1.02], arco: [1.92, 0.25, 0.25, 2.3],
  desk: [1.95, 0.75, 0.75, 1.2], locker: [1, 0.4, 0.4, 2], bunk: [2.55, 0.5, 0.5, 2.05], cot: [2, 0.4, 0.4, 1.3], shelf: [2.05, 0.25, 0.25, 1.95], vending: [1, 0.43, 0.43, 2], console: [1.7, 0.48, 0.48, 1.7], barrel: [0.62, 0.31, 0.31, 0.92], pallet: [1.3, 0.55, 0.55, 1], cart: [1.3, 0.35, 0.35, 1.05], bin: [0.45, 0.23, 0.23, 0.75], plant: [0.8, 0.4, 0.4, 1.35],
  ammocrate: [0.9, 0.3, 0.3, 0.55], barricade: [2.6, 0.4, 0.4, 1.15], floodlight: [1, 0.45, 0.45, 2.2], fieldbed: [2, 0.38, 0.38, 0.6], generator: [1.5, 0.55, 0.55, 1.15], server: [1.2, 0.45, 0.45, 2.25], terminal: [0.9, 0.35, 0.35, 1.5], container: [5.9, 1.23, 1.23, 2.6], stall: [2.6, 0.8, 0.8, 2.4], screen: [1.7, 0.1, 0.1, 1.1], extinguisher: [0.35, 0.18, 0.18, 0.85], silla: [0.6, 0.3, 0.3, 1],
};
interface Bloque { x0: number; z0: number; x1: number; z1: number; /** Alto. */ h: number; /** Se deja libre (no es un mueble). */ hueco?: boolean }
/** Paso libre: por él cabe una persona con holgura. */
const PASO = 0.95;

export class Colocador {
  readonly l: Bloque[] = [];
  /** `r`: la sala por dentro. `libres`: delante de puertas y muros flojos. `luces`: delante de las ventanas (ahí solo cosas bajas). */
  constructor(readonly z: Lienzo, readonly r: R, readonly y: number, readonly zona: string, readonly a: Azar, libres: readonly R[] = [], private readonly luces: readonly R[] = []) { for (const q of libres) this.l.push({ ...q, h: 9, hueco: true }); }
  private caja(id: Id, x: number, z: number, giro: number): Bloque { const [w, at, ad, h] = TAM[id] ?? [1, 0.5, 0.5, 1], c = Math.abs(Math.cos(giro)), s = Math.abs(Math.sin(giro)), dz = (ad - at) / 2, cx = x + Math.sin(giro) * dz, cz = z + Math.cos(giro) * dz, d = at + ad, hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2; return { x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, h }; }
  /** `m`: aire que tiene que quedar con lo demás (0 = se puede arrimar). */
  cabe(b: Bloque, m: number) {
    const { r } = this; if (b.x0 < r.x0 + 0.02 || b.x1 > r.x1 - 0.02 || b.z0 < r.z0 + 0.02 || b.z1 > r.z1 - 0.02) return false;
    if (b.h > 1.25 && this.luces.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.z0 < q.z1 && b.z1 > q.z0)) return false;
    return !this.l.some((q) => { const k = q.hueco ? 0 : m; return b.x0 < q.x1 + k && b.x1 > q.x0 - k && b.z0 < q.z1 + k && b.z1 > q.z0 - k; });
  }
  /** En un sitio exacto. */
  pon(id: Id, x: number, z: number, giro = 0, o: { m?: number; extra?: Partial<Mueble>; fuerza?: boolean } = {}): Mueble | null {
    const b = this.caja(id, x, z, giro); if (!o.fuerza && !this.cabe(b, o.m ?? 0.04)) return null; if (!o.extra?.blando) this.l.push(b);
    return this.z.mueble({ id, x: +x.toFixed(3), z: +z.toFixed(3), giro: +giro.toFixed(3), zona: this.zona, ...(this.y ? { y: this.y } : {}), ...o.extra });
  }
  /** De espaldas a un lado, a `t` (0–1) de su largo. */
  pared(id: Id, lado: Lado, t: number, o: { extra?: Partial<Mueble>; aire?: number } = {}): Mueble | null {
    const [w, at] = TAM[id] ?? [1, 0.5], { r } = this, alX = lado === "n" || lado === "s", L = alX ? ancho(r) : fondo(r), c = w / 2 + 0.06 + t * Math.max(0, L - w - 0.12), g = GIROS[lado === "n" ? "s" : lado === "s" ? "n" : lado === "e" ? "o" : "e"], e = at + 0.05 + (o.aire ?? 0);
    const x = alX ? r.x0 + c : lado === "o" ? r.x0 + e : r.x1 - e, z = alX ? (lado === "n" ? r.z0 + e : r.z1 - e) : r.z0 + c; const b = this.caja(id, x, z, g);
    // (entre dos cosas o se arriman o queda paso: un hueco de medio metro es una trampa para quien huye)
    if (!this.cabe(b, 0.03)) return null; return this.pon(id, x, z, g, { extra: o.extra, m: 0.03 });
  }
  /** Prueba por las cuatro paredes hasta colocar `n`. */
  arrima(id: Id, n = 1, extra?: Partial<Mueble>, lados: readonly Lado[] = ["n", "s", "e", "o"]): number {
    let k = 0; for (let i = 0; i < 26 && k < n; i++) if (this.pared(id, this.a.de(lados), this.a.n(), { extra })) k++; return k;
  }
  /** Fila pegada de `n` a lo largo de una pared. */
  fila(id: Id, n: number, extra?: Partial<Mueble>, lados: readonly Lado[] = ["n", "s", "e", "o"]): number {
    const w = (TAM[id]?.[0] ?? 1) + 0.04, { r } = this; let mejor: [Lado, number, number] | null = null;
    for (const lado of this.a.mezcla(lados)) { const alX = lado === "n" || lado === "s", L = alX ? ancho(r) : fondo(r); for (let k = n; k > (mejor?.[2] ?? 0); k--) for (let i = 0; i < 8; i++) { const t0 = 0.05 + this.a.n() * Math.max(0, L - k * w - 0.1); if (t0 + k * w > L) continue; const g = GIROS[lado === "n" ? "s" : lado === "s" ? "n" : lado === "e" ? "o" : "e"], at = TAM[id]![1] + 0.05, ok = Array.from({ length: k }, (_, j) => t0 + (j + 0.5) * w).every((c) => this.cabe(this.caja(id, alX ? r.x0 + c : lado === "o" ? r.x0 + at : r.x1 - at, alX ? (lado === "n" ? r.z0 + at : r.z1 - at) : r.z0 + c, g), 0.02)); if (ok) { mejor = [lado, t0, k]; break; } } }
    if (!mejor) return 0; const [lado, t0, k] = mejor, alX = lado === "n" || lado === "s", g = GIROS[lado === "n" ? "s" : lado === "s" ? "n" : lado === "e" ? "o" : "e"], at = TAM[id]![1] + 0.05;
    for (let j = 0; j < k; j++) { const c = t0 + (j + 0.5) * w; this.pon(id, alX ? r.x0 + c : lado === "o" ? r.x0 + at : r.x1 - at, alX ? (lado === "n" ? r.z0 + at : r.z1 - at) : r.z0 + c, g, { m: 0, extra: typeof extra?.variante === "number" ? extra : { ...extra, ...(VAR.has(id) ? { variante: this.a.si(0.5) ? 1 : 0 } : {}) } }); } return k;
  }
  /** Islas en rejilla por el centro, con paso alrededor: `f` coloca cada una. Devuelve cuántas caben. */
  islas(w: number, d: number, max: number, f: (x: number, z: number, i: number) => void): number {
    const { r } = this, m = PASO + 0.55, W = ancho(r) - m * 2, D = fondo(r) - m * 2, nx = Math.max(0, Math.floor((W + PASO + 0.25) / (w + PASO + 0.25))), nz = Math.max(0, Math.floor((D + PASO + 0.25) / (d + PASO + 0.25))); let k = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx && k < max; i++) {
      const x = r.x0 + m + (nx > 1 ? w / 2 + (i * (W - w)) / (nx - 1) : W / 2), z = r.z0 + m + (nz > 1 ? d / 2 + (j * (D - d)) / (nz - 1) : D / 2);
      if (!this.cabe({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: 1 }, PASO)) continue; f(x, z, k++);
    } return k;
  }
  /** Una sola cosa por el medio, con paso alrededor. */
  suelto(id: Id, n = 1, extra?: Partial<Mueble>, m = PASO, torcido = 0.25): number {
    let k = 0; const { r } = this; for (let i = 0; i < 24 && k < n; i++) { const g = this.a.de([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + (this.a.n() - 0.5) * torcido, x = this.a.entre(r.x0 + 0.8, r.x1 - 0.8), z = this.a.entre(r.z0 + 0.8, r.z1 - 0.8), b = this.caja(id, x, z, g); if (b.x0 < r.x0 + m || b.x1 > r.x1 - m || b.z0 < r.z0 + m || b.z1 > r.z1 - m || !this.cabe(b, m)) continue; this.pon(id, x, z, g, { extra, m }); k++; } return k;
  }
  /** Sillas sin choque alrededor de un punto. */
  silla(x: number, z: number, giro: number) { this.z.mueble({ id: "silla", x, z, giro: giro + (this.a.n() - 0.5) * 0.7, zona: this.zona, blando: true, ...(this.y ? { y: this.y } : {}) }); }
}
const VAR = new Set<Id>(["capsula", "armario", "archivador", "pale", "cajas", "locker", "shelf"]);

export type Sala = "vestibulo" | "oficina" | "juntas" | "despacho" | "servidores" | "comedor" | "vestuario" | "almacen" | "dormitorio" | "clinica" | "control" | "maquinas" | "taller" | "archivo" | "laboratorio" | "seguridad" | "descanso" | "aparcamiento" | "nave" | "electrico";
/** Nombre, acabado y luz de cada tipo de sala. */
const AZ = [0.15, 0.163, 0.176] as const, CA = [0.17, 0.16, 0.146] as const, VE = [0.146, 0.165, 0.158] as const, NO = [0.11, 0.085, 0.082] as const;
export const SALAS: Record<Sala, { nombre: Txt; z: Omit<Zona, "nombre" | "ambiente">; luz: "calida" | "blanca" | "fria"; lamp: "louver" | "tubes" | "slab" | "cage" | "pendant" }> = {
  vestibulo: { nombre: T("Vestíbulo", "Lobby"), z: { muro: "madera", piso: "terrazo", cielo: "placas" }, luz: "calida", lamp: "slab" },
  oficina: { nombre: T("Oficinas", "Offices"), z: { muro: "yeso", piso: "moqueta", cielo: "placas" }, luz: "blanca", lamp: "louver" },
  juntas: { nombre: T("Sala de juntas", "Meeting room"), z: { muro: "madera", piso: "moqueta", cielo: "placas", tintes: { piso: 0x5a5f6e } }, luz: "calida", lamp: "slab" },
  despacho: { nombre: T("Dirección", "Head office"), z: { muro: "madera", piso: "moqueta", cielo: "placas", tintes: { piso: 0x6a4a40 } }, luz: "calida", lamp: "pendant" },
  servidores: { nombre: T("Servidores", "Server room"), z: { muro: "tecnico", piso: "tecnico", cielo: "placas" }, luz: "fria", lamp: "tubes" },
  comedor: { nombre: T("Comedor", "Canteen"), z: { muro: "alicatado", piso: "terrazo", cielo: "placas" }, luz: "calida", lamp: "louver" },
  vestuario: { nombre: T("Vestuarios", "Lockers"), z: { muro: "alicatado", piso: "vinilo", cielo: "placas" }, luz: "blanca", lamp: "tubes" },
  almacen: { nombre: T("Almacén", "Storage"), z: { muro: "hormigon", piso: "epoxi", cielo: "losa" }, luz: "blanca", lamp: "cage" },
  dormitorio: { nombre: T("Dormitorio", "Bunk room"), z: { muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x5a5248, 0xc8c0ae] } }, luz: "calida", lamp: "tubes" },
  clinica: { nombre: T("Enfermería", "Infirmary"), z: { muro: "azulejo", piso: "vinilo", cielo: "placas" }, luz: "blanca", lamp: "louver" },
  control: { nombre: T("Control", "Control room"), z: { muro: "tecnico", piso: "tecnico", cielo: "placas" }, luz: "fria", lamp: "slab" },
  maquinas: { nombre: T("Máquinas", "Plant room"), z: { muro: "hormigon", piso: "epoxi", cielo: "losa" }, luz: "calida", lamp: "cage" },
  taller: { nombre: T("Taller", "Workshop"), z: { muro: "chapa", piso: "epoxi", cielo: "losa" }, luz: "blanca", lamp: "tubes" },
  archivo: { nombre: T("Archivo", "Records"), z: { muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x4d5a52, 0xc4c2b4] } }, luz: "blanca", lamp: "tubes" },
  laboratorio: { nombre: T("Laboratorio", "Laboratory"), z: { muro: "azulejo", piso: "epoxi", cielo: "placas" }, luz: "fria", lamp: "louver" },
  seguridad: { nombre: T("Seguridad", "Security"), z: { muro: "tecnico", piso: "vinilo", cielo: "placas" }, luz: "blanca", lamp: "louver" },
  descanso: { nombre: T("Sala de descanso", "Break room"), z: { muro: "yeso", piso: "vinilo", cielo: "placas", tintes: { muro: [0x7a4f3c, 0xcfc4b0] } }, luz: "calida", lamp: "slab" },
  aparcamiento: { nombre: T("Garaje", "Garage"), z: { muro: "hormigon", piso: "epoxi", cielo: "losa", pilar: 6 }, luz: "blanca", lamp: "tubes" },
  nave: { nombre: T("Nave", "Warehouse"), z: { muro: "chapa", piso: "epoxi", cielo: "vigas" }, luz: "blanca", lamp: "cage" },
  electrico: { nombre: T("Cuadro eléctrico", "Switch room"), z: { muro: "hormigon", piso: "epoxi", cielo: "losa" }, luz: "blanca", lamp: "cage" },
};
export const AMBIENTE = (s: Sala): Zona["ambiente"] => [SALAS[s].luz === "calida" ? CA : SALAS[s].luz === "fria" ? AZ : VE, NO];
const B = { bateria: "antes" as const };

/** Amuebla una sala. */
export function amuebla(t: Sala, c: Colocador) {
  const { a, r } = c, A = area(r), k = Math.max(1, Math.round(A / 40)), PI = Math.PI;
  switch (t) {
    case "vestibulo": {
      // El mostrador mira a la entrada; a los lados, asientos, plantas y los tornos del control
      const m = c.pon("mostrador", (r.x0 + r.x1) / 2, r.z0 + 2.4, 0, { m: 0.9 }); if (m) c.silla(m.x + a.entre(-1.2, 1.2), m.z - 0.3, 0);
      c.fila("sofa", 2, undefined, ["e", "o"]); c.arrima("jardinera", 2); c.arrima("plant", 2); c.suelto("sofa", A > 70 ? 2 : 0); if (a.si(0.6)) c.arrima("vending", 1, B); c.arrima("bin", 1); if (A > 90) c.suelto("arbol", 1, undefined, 1); break;
    }
    case "oficina": {
      // Mesas enfrentadas de dos en dos, con sus sillas, y lo de siempre contra las paredes
      c.islas(1.95, 2.8, 3 * k, (x, z) => { for (const s of [-1, 1]) { const g = s > 0 ? 0 : PI; c.pon("puesto", x, z + s * 0.53, g, { m: 0, extra: { ...B, variante: a.si(0.5) ? 1 : 0 } }); c.silla(x + a.entre(-0.2, 0.2), z + s * 1.62, g + PI); } });
      c.fila("archivador", a.i(2, 4)); c.arrima("copiadora", 1, B); c.arrima("plant", a.i(1, 2)); c.arrima("libreria", a.i(0, 2)); c.arrima("bin", 1); break;
    }
    case "juntas": {
      c.islas(ancho(r) >= fondo(r) ? 3.8 : 2.2, ancho(r) >= fondo(r) ? 2.2 : 3.8, 1, (x, z) => { const g = ancho(r) >= fondo(r) ? 0 : PI / 2; c.pon("mesaJuntas", x, z, g, { m: 0 }); for (const s of [-1, 1]) for (const i of [-1.2, 0, 1.2]) { const lx = i, lz = s * 1.45; c.silla(x + lx * Math.cos(g) + lz * Math.sin(g), z - lx * Math.sin(g) + lz * Math.cos(g), g + (s > 0 ? PI : 0)); } });
      c.arrima("screen", 1, B); c.arrima("plant", 2); c.arrima("libreria", 1); c.arrima("sofa", A > 45 ? 1 : 0); break;
    }
    case "despacho": {
      const s = a.de(["n", "s"] as const), q = c.pared("desk", s, a.entre(0.35, 0.65), { aire: 1.3, extra: B }); if (q) c.silla(q.x, q.z - DE[s === "n" ? "s" : "n"][1] * 1, q.giro ?? 0);
      c.fila("libreria", 2); c.arrima("sofa", 1); c.arrima("plant", 2); c.arrima("vitrina", A > 45 ? 1 : 0, B); c.suelto("mesaComer", 1); break;
    }
    case "servidores": {
      const alX = ancho(r) >= fondo(r); c.islas(alX ? 5.04 : 1.06, alX ? 1.06 : 5.04, 3 * k, (x, z, i) => { for (const s of [-1, 1]) c.pon("rack", x + (alX ? s * 1.26 : 0), z + (alX ? 0 : s * 1.26), alX ? (i % 2 ? PI : 0) : PI / 2, { m: 0, extra: B }); });
      c.arrima("armario", 2, B); c.arrima("cuadro", 1); c.arrima("terminal", 1, B); c.arrima("carro", 1, B); break;
    }
    case "comedor": {
      c.pared("barra", a.de(["n", "s"] as const), 0.5, { aire: 1.1 }); c.fila("vending", 2, B); c.islas(2.2, 1.9, 4 * k, (x, z) => { c.pon("mesaComer", x, z, 0, { m: 0 }); for (const g of [0, PI / 2, PI, -PI / 2]) if (a.si(0.8)) c.silla(x + Math.sin(g) * 0.78, z + Math.cos(g) * 0.78, g + PI); }); c.arrima("bin", 2); c.arrima("plant", 1); break;
    }
    case "vestuario": { const n = c.fila("locker", 6); c.fila("locker", Math.max(2, n - 1)); c.fila("locker", 4); c.islas(2.4, 0.5, 2 * k, (x, z) => { c.pon("bancos", x, z, 0, { m: 0 }); }); c.arrima("bin", 1); break; }
    case "almacen": {
      const alX = ancho(r) >= fondo(r); c.islas(alX ? 4.2 : 1.1, alX ? 1.1 : 4.2, 3 * k, (x, z) => { for (const s of [-1, 1]) for (const q of [-1, 1]) c.pon("shelf", x + (alX ? s * 1.04 : q * 0.27), z + (alX ? q * 0.27 : s * 1.04), alX ? (q > 0 ? 0 : PI) : q > 0 ? PI / 2 : -PI / 2, { m: 0 }); });
      c.fila("shelf", 3); c.arrima("pale", 3, { variante: 1 }); c.arrima("cajas", 2); c.arrima("transpaleta", 1); c.arrima("cart", 1); if (a.si(0.5)) c.arrima("barrel", 2); break;
    }
    case "dormitorio": { c.fila("bunk", 3); c.fila("bunk", 2); c.fila("locker", 4); c.suelto("bancos", 1); c.arrima("bin", 1); if (A > 50) c.suelto("mesaComer", 1); break; }
    case "clinica": { for (const l of ["n", "s"] as const) for (let i = 0; i < Math.min(4, Math.floor(ancho(r) / 2.4)); i++) if (a.si(0.75)) c.pared("cama", l, (i + 0.5) / Math.min(4, Math.floor(ancho(r) / 2.4))); c.arrima("armario", 2, B); c.arrima("cart", 1); c.suelto("carro", 1, B); c.arrima("vitrina", 1, B); break; }
    case "control": { const q = c.pared("mesaMando", a.de(["n", "s"] as const), 0.5, { aire: 0.02, extra: { bateria: true } }); if (q) for (const d of [-1, 1]) c.silla(q.x + d, q.z + Math.cos(q.giro ?? 0) * 1.25, (q.giro ?? 0) + PI); c.fila("rack", 2, B); c.arrima("console", 2, B); c.suelto("desk", 1, B); c.arrima("armario", 1, B); break; }
    case "maquinas": { c.suelto(a.de(["caldera", "compresor", "transformador"] as const), 1, undefined, PASO, 0); if (A > 60) c.suelto("tanque", 1, undefined, PASO, 0); c.arrima("bomba", 1); c.arrima("cuadro", 1); c.arrima("baterias", 1, B); c.arrima("barrel", 3); c.arrima("bobina", 1); break; }
    case "taller": { c.arrima("mesaEmpalme", 2); c.arrima("bobina", 2); c.islas(2.8, 0.9, k, (x, z) => { c.pon("mesaEmpalme", x, z, 0, { m: 0 }); }); c.fila("shelf", 2); c.arrima("cart", 1); c.arrima("compresor", A > 50 ? 1 : 0); c.arrima("barrel", 2); c.arrima("cajas", 1); break; }
    case "archivo": { c.islas(3.9, 0.42, 4 * k, (x, z) => { for (const s of [-1, 1]) c.pon("libreria", x + s * 0.97, z, 0, { m: 0 }); }); c.fila("archivador", 5); c.arrima("desk", 1, B); c.arrima("copiadora", 1, B); break; }
    case "laboratorio": { c.islas(2.1, 1, 3 * k, (x, z) => { c.pon("criobancada", x, z, 0, { m: 0, extra: B }); }); c.arrima("armarioFrio", 2, B); c.arrima("capsula", 2, B); c.arrima("vitrina", 1, B); c.arrima("terminal", 1, B); c.suelto("carro", 1, B); break; }
    case "seguridad": { c.arrima("console", 2, B); c.fila("locker", 3); c.arrima("desk", 1, B); c.fila("ammocrate", 2); c.arrima("sofa", 1); c.arrima("armario", 1, B); break; }
    case "descanso": { c.arrima("sofa", 2); c.arrima("vending", 2, B); c.suelto("mesaComer", 2); c.arrima("plant", 2); c.arrima("libreria", 1); c.arrima("bin", 1); c.arrima("screen", 1, B); break; }
    case "electrico": { c.arrima("cuadro", 2); c.arrima("transformador", 1); c.arrima("baterias", 1, B); c.arrima("bobina", 1); c.arrima("barrel", 1); break; }
    case "aparcamiento": { c.islas(2.6, 0.8, 4 * k, (x, z, i) => { if (i % 3 === 2) c.pon("cajas", x, z, a.entre(-0.3, 0.3), { m: 0 }); else c.pon(a.de(["barricade", "pallet"] as const), x, z, a.entre(-0.2, 0.2), { m: 0 }); }); c.arrima("barrel", 4); c.arrima("pale", 2); c.arrima("cart", 1); c.arrima("generator", 1); c.arrima("bin", 1); break; }
    case "nave": { c.islas(5.9, 2.5, Math.max(1, Math.round(A / 130)), (x, z) => { c.pon("container", x, z, 0, { m: 0 }); }); c.islas(2.4, 1.1, 4 * k, (x, z) => { for (const s of [-1, 1]) c.pon("pale", x + s * 0.6, z, 0, { m: 0, extra: { variante: a.si(0.5) ? 1 : 0 } }); }); c.fila("shelf", 4); c.arrima("transpaleta", 1); c.arrima("cajas", 3); c.arrima("barrel", 3); c.arrima("generator", 1); break; }
  }
}

/** Con qué se completa una sala grande: lo que va en filas por el medio y lo que va contra las paredes. */
const RELLENO: Partial<Record<Sala, { medio: Id[]; muro: Id[]; luz?: boolean }>> = {
  vestibulo: { medio: ["jardinera", "sofa", "arbol", "bancos"], muro: ["vitrina", "jardinera", "bancos", "terminal", "plant"] }, electrico: { medio: ["transformador", "baterias", "bobina"], muro: ["cuadro", "armario", "baterias", "barrel", "extinguisher"] },
  clinica: { medio: ["cama", "carro"], muro: ["armario", "vitrina", "cart", "bancos", "armarioFrio"] }, almacen: { medio: ["pale", "pallet", "cajas"], muro: ["shelf", "cajas", "generator"] }, maquinas: { medio: ["bomba", "tanque", "compresor"], muro: ["armario", "cuadro", "barrel", "generator"] },
  taller: { medio: ["compresor", "bobina", "generator"], muro: ["shelf", "armario", "cajas"] }, despacho: { medio: ["sofa", "mesaComer"], muro: ["libreria", "vitrina", "plant", "sofa"] }, juntas: { medio: ["sofa", "jardinera"], muro: ["libreria", "plant", "vitrina", "copiadora"] },
  control: { medio: ["puesto", "rack", "desk"], muro: ["rack", "armario", "console", "terminal"] }, dormitorio: { medio: ["bunk", "bancos"], muro: ["locker", "bunk", "desk"] }, vestuario: { medio: ["locker", "bancos"], muro: ["locker", "bin", "cart"] }, comedor: { medio: ["mesaComer", "mesaComer"], muro: ["vending", "plant", "bin", "bancos"] },
  oficina: { medio: ["puesto", "jardinera"], muro: ["libreria", "copiadora", "archivador", "sofa"] }, archivo: { medio: ["libreria", "desk"], muro: ["archivador", "libreria", "copiadora"] }, laboratorio: { medio: ["criobancada", "capsula"], muro: ["armarioFrio", "terminal", "vitrina", "cart"] }, seguridad: { medio: ["desk", "ammocrate", "barricade"], muro: ["locker", "armario", "console", "ammocrate"] }, descanso: { medio: ["mesaComer", "sofa"], muro: ["vending", "sofa", "libreria", "plant"] }, servidores: { medio: ["rack"], muro: ["armario", "armario", "cuadro", "baterias"] },
};
const CON_LUZ = new Set<Id>(["rack", "vending", "terminal", "console", "armario", "armarioFrio", "vitrina", "puesto", "desk", "copiadora", "baterias", "criobancada", "capsula", "carro", "server"]);
/** Lo que `amuebla` deja vacío en una sala grande (más de unos 45 m²) se completa: filas ordenadas por el medio, no cosas sueltas. */
export function completa(t: Sala, c: Colocador) {
  const f = RELLENO[t], A = area(c.r); if (!f || A < 45) return; const { a } = c, n = Math.round((A - 25) / 17), girado = a.si(0.5), extra = (id: Id) => (CON_LUZ.has(id) ? B : undefined);
  for (const id of f.medio) { const [w, at, ad] = TAM[id] ?? [1, 0.5, 0.5], d = at + ad; c.islas(girado ? d : w, girado ? w : d, Math.ceil(n / f.medio.length), (x, z, i) => { c.pon(id, x, z, (girado ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0), { m: 0, extra: extra(id) }); if (id === "mesaComer") for (const g of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) if (a.si(0.7)) c.silla(x + Math.sin(g) * 0.78, z + Math.cos(g) * 0.78, g + Math.PI); }); }
  for (let i = 0; i < Math.min(10, n); i++) { const id = f.muro[i % f.muro.length]; c.arrima(id, 1, extra(id)); }
}
