// Raid: un patio al aire libre con un edificio lleno de gente, distinto en cada semilla. Se puede entrar por la puerta, por el
// muelle, rompiendo una ventana o un muro flojo, o subiendo por la escalera de incendios hasta la azotea. Sale en el mismo
// formato que los niveles hechos a mano, así que lo monta, lo ilumina y lo mueve lo mismo que a ellos. Puro, sin three.
import { viste } from "./vestido";
import type { Aparato, Efecto, Lado, Lampara, Nivel, Paso, Puerta, Txt, V3, Zona } from "../../data/niveles/tipos";
import { cajasDe, puertasDe } from "../lugar/cajas";
import { levanta } from "../lugar/planta";
import { Red } from "../lugar/red";
import { ancho, area, Azar, DE, dentro, fondo, Lienzo, OPUESTO, T, type R } from "./lienzo";
import { AMBIENTE, amuebla, Colocador, SALAS, type Sala } from "./salas";

export const PLANTA = 3.6, TECHO = 3.1;
export type Mision = "limpiar" | "datos" | "bomba" | "rehen" | "mando";
export const MISIONES: readonly Mision[] = ["limpiar", "datos", "bomba", "rehen", "mando"];
export type Hora = "noche" | "ocaso" | "alba" | "tormenta";
export type TipoEdificio = "oficinas" | "torre" | "clinica" | "comisaria" | "datos" | "garaje" | "nave" | "laboratorio";
export interface Pedido { dificultad?: 0 | 1 | 2; mision?: Mision; tipo?: TipoEdificio; hora?: Hora }
export interface Raid { nivel: Nivel; mision: Mision; tipo: TipoEdificio; hora: Hora; plantas: number; enemigos: number; /** Maneras de entrar. */ entradas: number }

interface Traza { nombre: Txt; p: [number, number]; l: [number, number]; d: [number, number]; baja: Sala[]; medias: Sala[]; alta: Sala[]; /** Fachada: muro y colores [bajo, alto]. */ muro: Zona["muro"]; tintes: readonly (readonly [number, number])[]; /** Hueco a doble altura a la entrada. */ atrio?: Sala; /** Todo diáfano, sin tabiques. */ diafano?: boolean; /** Cada cuánto hay ventana. */ ritmo: number; retranqueo: number }
export const TIPOS: Record<TipoEdificio, Traza> = {
  oficinas: { nombre: T("Edificio de oficinas", "Office building"), p: [3, 4], l: [30, 38], d: [8, 9], baja: ["seguridad", "comedor", "almacen", "archivo", "vestuario", "electrico"], medias: ["oficina", "oficina", "juntas", "archivo", "descanso", "servidores", "oficina"], alta: ["despacho", "juntas", "oficina", "control", "descanso"], muro: "panel", tintes: [[0x4c5257, 0xa8aca8], [0x3d4650, 0x93a0a8], [0x5a4a40, 0xb0a596]], atrio: "vestibulo", ritmo: 3, retranqueo: 0.5 },
  torre: { nombre: T("Rascacielos", "High-rise"), p: [7, 9], l: [24, 28], d: [8, 8], baja: ["seguridad", "electrico", "almacen", "vestuario"], medias: ["oficina", "juntas", "servidores", "descanso", "archivo", "oficina", "comedor"], alta: ["despacho", "control", "juntas", "oficina"], muro: "tecnico", tintes: [[0x4a545c, 0x9fb0ba], [0x55504a, 0xb4aa9c]], atrio: "vestibulo", ritmo: 3, retranqueo: 0.25 },
  clinica: { nombre: T("Clínica", "Clinic"), p: [2, 3], l: [32, 40], d: [8, 9], baja: ["clinica", "almacen", "comedor", "seguridad", "archivo"], medias: ["clinica", "laboratorio", "clinica", "vestuario", "descanso", "dormitorio"], alta: ["laboratorio", "despacho", "clinica", "archivo"], muro: "yeso", tintes: [[0x5c7470, 0xd2d2c8], [0x6a7886, 0xd6d8d4]], atrio: "vestibulo", ritmo: 3, retranqueo: 0.4 },
  comisaria: { nombre: T("Cuartel", "Barracks"), p: [2, 3], l: [28, 36], d: [8, 9], baja: ["seguridad", "vestuario", "comedor", "almacen", "electrico"], medias: ["dormitorio", "oficina", "archivo", "descanso", "control", "seguridad"], alta: ["control", "despacho", "juntas", "archivo"], muro: "hormigon", tintes: [[0x55574f, 0x9a9a8c], [0x4a5058, 0x8c9298]], atrio: "vestibulo", ritmo: 4, retranqueo: 0.5 },
  datos: { nombre: T("Centro de datos", "Data centre"), p: [3, 3], l: [28, 36], d: [8, 9], baja: ["electrico", "maquinas", "seguridad", "almacen"], medias: ["servidores", "servidores", "control", "taller", "archivo"], alta: ["control", "servidores", "despacho", "laboratorio"], muro: "chapa", tintes: [[0x40484d, 0x7d8a90], [0x3c4238, 0x7e8578]], atrio: "vestibulo", ritmo: 4, retranqueo: 0.3 },
  garaje: { nombre: T("Garaje de plantas", "Parking structure"), p: [3, 4], l: [32, 40], d: [8, 9], baja: ["aparcamiento"], medias: ["aparcamiento"], alta: ["aparcamiento"], muro: "hormigon", tintes: [[0x6d6a62, 0xa09c92]], diafano: true, ritmo: 4, retranqueo: 0 },
  nave: { nombre: T("Almacén industrial", "Industrial warehouse"), p: [2, 2], l: [34, 42], d: [9, 10], baja: ["taller", "almacen", "maquinas", "electrico", "vestuario"], medias: ["oficina", "control", "descanso", "archivo"], alta: ["oficina", "control", "despacho", "archivo", "descanso"], muro: "chapa", tintes: [[0x3f4f58, 0x74868e], [0x6a4a34, 0x9a7a5c]], atrio: "nave", ritmo: 5, retranqueo: 0 },
  laboratorio: { nombre: T("Laboratorios", "Research labs"), p: [2, 4], l: [28, 36], d: [8, 9], baja: ["laboratorio", "almacen", "seguridad", "maquinas"], medias: ["laboratorio", "archivo", "laboratorio", "servidores", "descanso"], alta: ["laboratorio", "control", "despacho", "juntas"], muro: "azulejo", tintes: [[0x52616a, 0xc4c8c6], [0x49564e, 0xbcc4b8]], atrio: "vestibulo", ritmo: 3, retranqueo: 0.5 },
};
/** Luz de cada hora: relleno de fuera, sol o luna, cielo y niebla. */
const HORAS: Record<Hora, { amb: V3; sol?: Nivel["sol"]; niebla: Nivel["niebla"]; focos: number; dentro: number }> = {
  noche: { amb: [0.125, 0.155, 0.21], sol: { hacia: [-0.5, 0.75, 0.45], color: 0xa8c4ee, k: 0.42 }, niebla: { color: 0x1a2836, cerca: 26, lejos: 120 }, focos: 1, dentro: 0.75 },
  ocaso: { amb: [0.44, 0.36, 0.4], sol: { hacia: [-0.72, 0.42, 0.5], color: 0xffa860, k: 1.5 }, niebla: { color: 0x9a6a52, cerca: 34, lejos: 150 }, focos: 0.5, dentro: 0.85 },
  alba: { amb: [0.62, 0.66, 0.7], sol: { hacia: [0.6, 0.55, 0.5], color: 0xffeccc, k: 1.25 }, niebla: { color: 0xa8b6ba, cerca: 34, lejos: 150 }, focos: 0, dentro: 0.95 },
  tormenta: { amb: [0.36, 0.41, 0.46], niebla: { color: 0x4a575f, cerca: 20, lejos: 95 }, focos: 0.8, dentro: 0.85 },
};
const LUZ = { calida: 0xffd7a2, blanca: 0xf2f4ee, fria: 0xd4e8fa } as const;
/** Lo que pide cada misión: [en qué sala, con qué mueble]. */
const PIDE: Record<Mision, { salas: Sala[]; mueble?: string }> = { limpiar: { salas: [] }, datos: { salas: ["control", "servidores", "despacho"], mueble: "console" }, bomba: { salas: ["servidores", "electrico", "maquinas", "laboratorio"], mueble: "armario" }, rehen: { salas: ["archivo", "almacen", "vestuario"] }, mando: { salas: ["despacho", "juntas", "control"] } };

interface Cuarto { id: string; p: number; r: R; sala: Sala; banda: "n" | "s"; y: number; libres: R[]; luces: R[]; meta?: boolean; techo: number; doble?: boolean }
interface Nucleo { r: R; banda: "n" | "s"; tope: number }

/** Reparte [a, b) en tramos de `lo` a `hi` con un muro de 1 entre medias. */
function reparte(z: Azar, a: number, b: number, lo: number, hi: number): [number, number][] {
  const L = b - a; if (L < 3) return []; let k = Math.max(1, Math.round((L + 1) / (z.entre(lo, hi) + 1))); while (k > 1 && (L - (k - 1)) / k < lo) k--;
  const libre = L - (k - 1), w = Array.from({ length: k }, () => z.entre(0.8, 1.25)), s = w.reduce((q, v) => q + v, 0), out: [number, number][] = []; let x = a;
  for (let i = 0; i < k; i++) { const v = i === k - 1 ? b - x : Math.max(3, Math.round((libre * w[i]) / s)); if (v < 3) { if (out.length) out[out.length - 1][1] = b; break; } out.push([x, x + v]); x += v + 1; } return out;
}

function traza(seed: number, q: Pedido): Raid {
  const a = new Azar(seed), dif = q.dificultad ?? 1, tipo = q.tipo ?? a.de(Object.keys(TIPOS) as TipoEdificio[]), t = TIPOS[tipo], hora = q.hora ?? a.de(["noche", "noche", "ocaso", "alba", "tormenta"] as const), h = HORAS[hora];
  const mision = q.mision ?? a.de(["limpiar", "datos", "bomba", "rehen", "mando"] as const), P = a.i(...t.p), L = a.i(...t.l), dn = a.i(...t.d), ds = a.i(...t.d), PAS = 3;
  // ---------- El solar: patio alrededor y el edificio en medio ----------
  const mO = a.i(9, 12), mE = a.i(9, 12), mN = a.i(8, 11), mS = a.i(14, 17), B: R = { x0: mO, z0: mN, x1: mO + L + 2, z1: mN + dn + ds + PAS + 4 }, W = B.x1 + mE, D = B.z1 + mS, cz0 = B.z0 + 1 + dn + 1, SK = P * PLANTA + TECHO + 5;
  /** Hasta qué x llega cada planta (las de arriba pueden quedarse cortas y dejar una terraza). */
  const hasta = Array.from({ length: P }, () => B.x1); if (P > 1 && a.si(t.retranqueo)) { const c = B.x0 + 1 + Math.round(L * a.entre(0.58, 0.72)); for (let p = Math.max(1, P - a.i(1, Math.max(1, P - 2))); p < P; p++) hasta[p] = c; }
  const cuantas = (x: number) => hasta.filter((v) => x < v).length;
  const z = new Lienzo(W, D, P + 2, `raid-${seed}`, { inicio: { x: 0, z: 0, mira: "n" }, niebla: h.niebla, foco: [W / 2, D / 2], alturas: Array.from({ length: P + 1 }, (_, i) => i * PLANTA), rompible: true, cielo: hora, sol: h.sol, nombre: t.nombre, juntos: [] }), n = z.n;
  const am = (v: V3): Zona["ambiente"] => [[v[0] / 2.9, v[1] / 2.9, v[2] / 3.25], v];
  n.zonas.patio = { nombre: T("Patio", "Yard"), muro: t.muro, piso: "pizarra", cielo: "abierto", ambiente: am(h.amb), tintes: { muro: a.de(t.tintes), piso: 0xa4a4a0 } };
  n.zonas.azotea = { nombre: T("Azotea", "Rooftop"), muro: "hormigon", piso: "epoxi", cielo: "abierto", ambiente: am(h.amb), tintes: { piso: 0x94948c } };
  z.pinta(0, { x0: 0, z0: 0, x1: W, z1: D }, { zona: "patio", suelo: 3.4, techo: SK, borde: true, piso: "epoxi" });
  z.pinta(0, { x0: 1, z0: 1, x1: W - 1, z1: D - 1 }, { zona: "patio", suelo: 0, techo: SK, muro: undefined }); z.borra(0, B);
  /** Cielo sobre el edificio: azotea o terraza en cada columna, con su pretil. */
  for (let x = B.x0; x < B.x1; x++) { const c = cuantas(x), y = c * PLANTA, orilla = (zz: number) => zz === B.z0 || zz === B.z1 - 1 || x === B.x0 || (x === hasta[c - 1] - 1); for (let zz = B.z0; zz < B.z1; zz++) z.pinta(c, { x0: x, z0: zz, x1: x + 1, z1: zz + 1 }, { zona: "azotea", suelo: y + (orilla(zz) ? 1 : 0), techo: SK }); }

  // ---------- Escaleras: dos cajas, en bandas y extremos distintos ----------
  const nucleos: Nucleo[] = [], caja = (banda: "n" | "s", x: number): Nucleo => { const r: R = banda === "n" ? { x0: x, x1: x + 4, z0: cz0 - 1 - 8, z1: cz0 - 1 } : { x0: x, x1: x + 4, z0: cz0 + PAS + 1, z1: cz0 + PAS + 1 + 8 }; return { r, banda, tope: cuantas(x + 4) }; };
  const lado = a.si(0.5), xa = B.x0 + 2 + a.i(0, 3), corte = hasta[P - 1], xb = Math.min(corte - 2 - 4 - a.i(0, 3), corte - 6); nucleos.push(caja("n", lado ? xa : xb)); if (corte - B.x0 > 20) nucleos.push(caja(t.atrio === "nave" ? "n" : "s", lado ? xb : xa));
  if (corte < B.x1 && B.x1 - corte > 9 && hasta[1] === B.x1) { /* el cuerpo bajo tiene la suya si es largo */ }
  n.zonas.escalera = { nombre: T("Escalera", "Stairwell"), muro: "hormigon", piso: "epoxi", cielo: "losa", ambiente: am(AMBIENTE("almacen")[1]) };
  for (const u of nucleos) {
    const { r, tope } = u, Y = tope * PLANTA; z.pinta(0, r, { zona: "escalera", suelo: 0, techo: Y + 2.7 });
    const cab: R = { x0: r.x0 - 1, z0: r.z0 - 1, x1: r.x1 + 1, z1: r.z1 + 1 }; for (let x = cab.x0; x < cab.x1; x++) for (let k = cab.z0; k < cab.z1; k++) if (x < B.x1 && z.plantas[tope][k]?.[x] !== undefined) { z.plantas[tope][k][x] = "."; z.pinta(tope + 1, { x0: x, z0: k, x1: x + 1, z1: k + 1 }, { zona: "azotea", suelo: Y + 3.1, techo: SK }); }
    for (let p = 0; p < tope; p++) n.escaleras.push({ x: r.x0 + 1, z: r.z0 + 1.3, y0: p * PLANTA, y1: (p + 1) * PLANTA, ancho: 1.9, sube: "s", zona: "escalera" });
    for (let p = 1; p <= tope; p++) { const y = p * PLANTA, ult = p === tope; n.pasarelas.push({ x0: r.x0 + 2, z0: r.z0, x1: r.x1, z1: r.z1, y, zona: "escalera" }, { x0: r.x0, z0: r.z0 + 6.7, x1: r.x0 + 2, z1: r.z1, y, zona: "escalera" }); if (!ult) n.pasarelas.push({ x0: r.x0, z0: r.z0, x1: r.x0 + 2, z1: r.z0 + 1.3, y, zona: "escalera" }); n.barandas.push({ x0: r.x0 + 2, z0: r.z0 + (ult ? 0 : 1.3), x1: r.x0 + 2, z1: r.z0 + 6.7, y, zona: "escalera" }); }
    for (let p = 0; p <= tope; p++) { z.lampara({ tipo: "bulkhead", x: r.x1 - 0.02, y: p * PLANTA + 2.3, z: (r.z0 + r.z1) / 2, giro: -Math.PI / 2, zona: "escalera", color: LUZ.blanca, k: 0.9, de: "siempre", alcance: 9 }); if (p) z.letrero({ texto: T(p === tope ? "AZOTEA" : `PLANTA ${p}`, p === tope ? "ROOF" : `FLOOR ${p}`), x: r.x1 - 0.02, y: p * PLANTA + 1.75, z: r.z0 + 2, mira: "o", ancho: 1.3, alto: 0.32, zona: "escalera", estilo: "placa" }); }
  }

  // ---------- Puertas ----------
  let np = 0; const cuartos: Cuarto[] = [];
  const libra = (p: number, x: number, zz: number, eje: "x" | "z", w: number, l = 1.5) => { const r: R = eje === "x" ? { x0: x - w / 2 - 0.25, x1: x + w / 2 + 0.25, z0: zz - 0.5 - l, z1: zz + 0.5 + l } : { x0: x - 0.5 - l, x1: x + 0.5 + l, z0: zz - w / 2 - 0.25, z1: zz + w / 2 + 0.25 }; for (const c of cuartos) if (c.p === p || (c.doble && p === c.p)) c.libres.push(r); fuera.push(r); };
  const fuera: R[] = [];
  /** Hueco de 2 casillas en un muro, con su puerta. `eje`: a lo largo de qué va la hoja. */
  const puerta = (p: number, x: number, zz: number, eje: "x" | "z", zona: string, o: Partial<Puerta> = {}): Puerta => {
    const w = o.ancho ?? 2, y = p * PLANTA, alto = o.alto ?? 2.4, r: R = eje === "x" ? { x0: Math.round(x - w / 2), x1: Math.round(x + w / 2), z0: Math.floor(zz), z1: Math.floor(zz) + 1 } : { x0: Math.floor(x), x1: Math.floor(x) + 1, z0: Math.round(zz - w / 2), z1: Math.round(zz + w / 2) };
    z.pinta(p, r, { zona, suelo: y, techo: y + alto }); libra(p, x, zz, eje, w); return z.puerta({ id: `d${np++}`, x, z: zz, y, ancho: w, alto, eje, zona, ...o });
  };
  const ocupado = (p: number, r: R) => n.puertas.some((d) => { const y = p * PLANTA, hx = d.eje === "x" ? d.ancho / 2 + 0.6 : 0.6, hz = d.eje === "z" ? d.ancho / 2 + 0.6 : 0.6; return Math.abs(d.y - y) < 0.5 && d.x + hx > r.x0 && d.x - hx < r.x1 && d.z + hz > r.z0 && d.z - hz < r.z1; });

  // ---------- Plantas: pasillo por el medio y salas a los dos lados ----------
  const atrio: { x0: number; x1: number } | null = (() => { if (!t.atrio) return null; const c = nucleos.filter((u) => u.banda === "s").map((u) => u.r); if (t.atrio === "nave") return { x0: B.x0 + 1, x1: B.x1 - 1 }; const w = a.i(9, 13); for (let i = 0; i < 30; i++) { const x0 = a.i(B.x0 + 1, B.x1 - 1 - w); if (c.every((r) => x0 + w < r.x0 - 1 || x0 > r.x1 + 1) && (x0 === B.x0 + 1 || x0 > B.x0 + 4) && (x0 + w === B.x1 - 1 || x0 + w < B.x1 - 4)) return { x0, x1: x0 + w }; } return null; })();
  const doble = !!atrio && P > 1 && (t.atrio === "nave" || a.si(0.6)) && hasta[1] >= atrio.x1 + 1;
  const visto = new Map<Sala, number>();
  for (let p = 0; p < P; p++) {
    const y = p * PLANTA, X1 = hasta[p] - 1, pas = `p${p}`, lista = p === 0 ? t.baja : p === P - 1 ? t.alta : t.medias, techo = y + TECHO; let bolsa = a.mezcla(lista);
    const saca = (): Sala => { if (!bolsa.length) bolsa = a.mezcla(lista); return bolsa.pop()!; };
    n.zonas[pas] = { nombre: T(p ? `Pasillo, planta ${p}` : "Pasillo, planta baja", p ? `Corridor, floor ${p}` : "Corridor, ground floor"), muro: t.diafano ? "hormigon" : t.atrio === "nave" ? "chapa" : a.de(["panel", "yeso", "tecnico"] as const), piso: t.diafano || t.atrio === "nave" ? "epoxi" : p === P - 1 ? "moqueta" : "vinilo", cielo: t.diafano ? "losa" : "placas", ambiente: am(AMBIENTE("oficina")[1].map((v) => v * h.dentro) as unknown as V3) };
    if (!t.diafano) z.pinta(p, { x0: B.x0 + 1, z0: cz0, x1: X1, z1: cz0 + PAS }, { zona: pas, suelo: y, techo: techo - 0.2 });
    for (const banda of ["n", "s"] as const) {
      const bz0 = banda === "n" ? B.z0 + 1 : cz0 + PAS + 1, bz1 = banda === "n" ? cz0 - 1 : B.z1 - 1, topes = nucleos.filter((u) => u.banda === banda && p < u.tope).map((u) => u.r).sort((c, d) => c.x0 - d.x0), vanos: [number, number, boolean][] = []; let x = B.x0 + 1;
      const cortes: { x0: number; x1: number; atrio?: boolean }[] = [...topes, ...(banda === "s" && atrio && (p === 0 || (p === 1 && doble)) ? [{ ...atrio, atrio: true }] : [])].sort((c, d) => c.x0 - d.x0);
      for (const c of cortes) { if (c.x0 - 1 - x >= 3) for (const [i, j] of t.diafano ? [[x, c.x0 - 1]] : reparte(a, x, c.x0 - 1, 5, 10)) vanos.push([i, j, false]); if (c.atrio) vanos.push([c.x0, c.x1, true]); x = c.x1 + 1; }
      if (X1 - x >= 3) for (const [i, j] of t.diafano ? [[x, X1]] : reparte(a, x, X1, 5, 10)) vanos.push([i, j, false]);
      for (const [i, j, at] of vanos) {
        if (at && p === 1) { z.pinta(1, { x0: i, z0: cz0 + PAS, x1: j, z1: cz0 + PAS + 1 }, { zona: pas, suelo: y, techo: techo - 0.2 }); n.barandas.push({ x0: i, z0: cz0 + PAS + 0.92, x1: j, z1: cz0 + PAS + 0.92, y, zona: pas, cristal: t.atrio !== "nave" }); continue; }
        let sala = at ? t.atrio! : saca(); if (!at && !t.diafano && (j - i) * (bz1 - bz0) < 32 && ["servidores", "juntas", "laboratorio"].includes(sala)) sala = a.de(["archivo", "vestuario", "almacen", "descanso"] as const); visto.set(sala, (visto.get(sala) ?? 0) + 1);
        const id = `s${p}${banda}${cuartos.length}`; cuartos.push({ id, p, r: { x0: i, x1: j, z0: bz0, z1: bz1 }, sala, banda, y, libres: [], luces: [], techo: at && doble ? PLANTA + TECHO : techo, doble: at && doble });
      }
    }
    if (t.diafano) { const id = `s${p}c`; cuartos.push({ id, p, r: { x0: B.x0 + 1, z0: cz0 - 1, x1: X1, z1: cz0 + PAS + 1 }, sala: "aparcamiento", banda: "n", y, libres: [], luces: [], techo }); }
  }
  // La sala del objetivo: lejos de la entrada y del tipo que toca
  const pide = PIDE[mision], metas: Cuarto[] = []; { const l = a.mezcla(cuartos.filter((c) => c.sala !== t.atrio && ancho(c.r) >= 5 && !(t.diafano && c.id.endsWith("c")))).sort((c, d) => d.p - c.p); const alta = l.filter((c) => c.p >= Math.ceil((P - 1) / 2)); for (let i = 0; i < (mision === "limpiar" ? 0 : mision === "bomba" ? 2 : 1); i++) { const c = (i ? l.filter((v) => !metas.includes(v) && v.p !== metas[0].p) : alta.length ? alta : l)[0] ?? l.find((v) => !metas.includes(v))!; c.meta = true; if (!t.diafano) c.sala = a.de(pide.salas); metas.push(c); } }

  if (t.diafano) { n.rayas = []; for (let p = 0; p < P; p++) for (const c of cuartos.filter((q) => q.p === p && !q.id.endsWith("c"))) for (let x = c.r.x0 + 1.5; x < c.r.x1; x += 2.8) n.rayas.push({ zona: c.id, y: p * PLANTA, color: 0xd8d2c0, ancho: 0.1, puntos: c.banda === "n" ? [[x, c.r.z0 + 0.6], [x, c.r.z0 + 5.4]] : [[x, c.r.z1 - 0.6], [x, c.r.z1 - 5.4]] }); }
  // Se pintan y se unen con el pasillo y entre ellas
  for (const c of cuartos) {
    const k = SALAS[c.sala]; n.zonas[c.id] = { nombre: k.nombre, ...k.z, ambiente: am(AMBIENTE(c.sala)[1].map((v) => v * h.dentro) as unknown as V3) }; z.pinta(c.p, c.r, { zona: c.id, suelo: c.y, techo: c.techo, ...(c.doble ? { cielo: c.sala === "nave" ? "nave" : "losa" } : {}) });
  }
  for (const c of cuartos) {
    if (t.diafano) continue; const zm = c.banda === "n" ? cz0 - 1 : cz0 + PAS, W2 = ancho(c.r);
    if (c.sala === t.atrio) { for (let x = c.r.x0; x < c.r.x1; x++) if ((x - c.r.x0) % 5 !== 4 || c.r.x1 - x < 2) z.pinta(c.p, { x0: x, z0: zm, x1: x + 1, z1: zm + 1 }, { zona: c.id, suelo: c.y, techo: c.y + TECHO - 0.2 }); c.libres.push({ x0: c.r.x0, x1: c.r.x1, z0: c.r.z0, z1: c.r.z0 + 1 }); continue; }
    const abierta = !c.meta && W2 >= 8 && (c.sala === "oficina" || c.sala === "comedor" || c.sala === "descanso") && a.si(0.4);
    if (abierta) { const x0 = c.r.x0 + 1, x1 = c.r.x1 - 1; z.pinta(c.p, { x0, z0: zm, x1, z1: zm + 1 }, { zona: c.id, suelo: c.y, techo: c.y + 2.6 }); c.libres.push({ x0, x1, z0: zm - 1.2, z1: zm + 2.2 }); }
    else for (let i = 0; i < (W2 >= 9 ? 2 : 1); i++) { const x = W2 >= 9 ? (i ? c.r.x1 - a.i(2, 3) : c.r.x0 + a.i(2, 3)) : a.i(c.r.x0 + 1, c.r.x1 - 1); puerta(c.p, x, zm + 0.5, "x", c.id, { tipo: c.sala === "juntas" || c.sala === "laboratorio" || c.sala === "clinica" ? "cristal" : "doble" }); }
    // (con la de al lado: puerta, o un tabique que se echa abajo)
    const v = cuartos.find((d) => d.p === c.p && d.banda === c.banda && d.r.x0 === c.r.x1 + 1); if (!v || v.sala === t.atrio && c.p > 0) continue; const zz = a.i(c.r.z0 + 2, c.r.z1 - 2), que = a.peso([["puerta", 3], ["flojo", 3], ["nada", 3]] as const);
    if (que === "puerta") puerta(c.p, c.r.x1 + 0.5, zz, "z", c.id, { tipo: "doble" }); else if (que === "flojo") puerta(c.p, c.r.x1 + 0.5, zz, "z", c.id, { tipo: "panel", aspecto: "muro", cierre: "guion", rompe: true });
  }
  if (t.diafano) for (let p = 0; p < P; p++) for (const c of cuartos.filter((q) => q.p === p)) if (!c.id.endsWith("c")) { const m = cuartos.find((q) => q.id === `s${p}c`)!, zm = c.banda === "n" ? cz0 - 1 : cz0 + PAS; void zm; c.libres.push({ x0: c.r.x0, x1: c.r.x1, z0: c.banda === "n" ? c.r.z1 - 0.8 : c.r.z0, z1: c.banda === "n" ? c.r.z1 : c.r.z0 + 0.8 }); m.libres.push({ x0: c.r.x0, x1: c.r.x1, z0: c.banda === "n" ? m.r.z0 : m.r.z1 - 0.8, z1: c.banda === "n" ? m.r.z0 + 0.8 : m.r.z1 }); }
  // Puertas de las escaleras: a cada planta y a la azotea
  const zonaPas = (p: number) => (t.diafano ? `s${p}c` : `p${p}`);
  for (const u of nucleos) for (let p = 0; p <= u.tope; p++) { const zm = u.banda === "n" ? cz0 - 1 : cz0 + PAS; puerta(p, u.r.x0 + 3, zm + 0.5, "x", "escalera", { tipo: "doble", alto: p === u.tope ? 2.3 : 2.4 }); void zonaPas; }

  // ---------- Fachada: entrada, muelle, ventanas, muros flojos y escalera de incendios ----------
  const reja: { lado: Lado; x: number; z: number }[] = []; let entradas = 0;
  const at = cuartos.find((c) => c.sala === t.atrio && c.p === 0) ?? cuartos.filter((c) => c.p === 0 && c.banda === "s").sort((c, d) => ancho(d.r) - ancho(c.r))[0], px = Math.round((at.r.x0 + at.r.x1) / 2);
  const principal = puerta(0, px, B.z1 - 0.5, "x", at.id, t.atrio === "nave" || t.diafano ? { tipo: "carga", ancho: 4, alto: 2.9 } : { tipo: "cristal", ancho: 4, alto: 2.8 }); entradas++; reja.push({ lado: "s", x: px, z: B.z1 });
  { const c = a.de(cuartos.filter((q) => q.p === 0 && q.banda === "n" && ancho(q.r) >= 5)); if (c) { const x = a.i(c.r.x0 + 2, c.r.x1 - 2); puerta(0, x, B.z0 + 0.5, "x", c.id, { tipo: "carga", ancho: 2, alto: 2.6 }); entradas++; reja.push({ lado: "n", x, z: B.z0 }); } }
  const zc = cz0 + PAS / 2; if (cuantas(B.x1 - 2) >= 1) { puerta(0, B.x1 - 0.5, Math.round(zc), "z", zonaPas(0), { tipo: "doble" }); entradas++; reja.push({ lado: "e", x: B.x1, z: zc }); }
  { // Escalera de incendios, en la fachada oeste
    const e0 = Math.round(zc) - 3, X = B.x0; for (let p = 0; p < P; p++) n.escaleras.push({ x: X - 2, z: e0, y0: p * PLANTA, y1: (p + 1) * PLANTA, ancho: 1.1, sube: "s", zona: "patio" });
    for (let p = 1; p <= P; p++) { const y = p * PLANTA, ult = p === P; n.pasarelas.push({ x0: X - 1.4, z0: e0 - 1.3, x1: X, z1: e0 + 6.7, y, zona: "patio" }, { x0: X - 2.6, z0: e0 + 5.4, x1: X - 1.4, z1: e0 + 6.7, y, zona: "patio", baranda: "so" }); if (!ult) n.pasarelas.push({ x0: X - 2.6, z0: e0 - 1.3, x1: X - 1.4, z1: e0, y, zona: "patio", baranda: "no" });
      n.barandas.push({ x0: X - 1.4, z0: e0 - (ult ? 1.3 : 0), x1: X - 1.4, z1: e0 + 5.4, y, zona: "patio" }, { x0: X - 1.4, z0: e0 - 1.3, x1: X, z1: e0 - 1.3, y, zona: "patio" }, { x0: X - 1.4, z0: e0 + 6.7, x1: X, z1: e0 + 6.7, y, zona: "patio" });
      if (p < P) puerta(p, B.x0 + 0.5, Math.round(zc), "z", zonaPas(p), { tipo: "doble" }); else z.pinta(P, { x0: B.x0, z0: Math.round(zc) - 1, x1: B.x0 + 1, z1: Math.round(zc) + 1 }, { zona: "azotea", suelo: P * PLANTA, techo: SK }); entradas++; }
    fuera.push({ x0: X - 4, x1: X, z0: e0 - 3, z1: e0 + 9 });
  }
  // Salida a la terraza, si la hay
  for (let p = 1; p < P; p++) if (hasta[p] < hasta[p - 1]) puerta(p, hasta[p] - 0.5, Math.round(zc), "z", zonaPas(p), { tipo: "cristal" });
  // Muros flojos de fuera: dos o tres, en salas de la planta baja
  for (const c of a.mezcla(cuartos.filter((q) => q.p === 0 && q !== at && ancho(q.r) >= 5)).slice(0, 2)) { const x = a.i(c.r.x0 + 2, c.r.x1 - 2), zz = c.banda === "n" ? B.z0 : B.z1 - 1; if (ocupado(0, { x0: x - 1, x1: x + 1, z0: zz, z1: zz + 1 })) continue; puerta(0, x, zz + 0.5, "x", "patio", { tipo: "panel", aspecto: "muro", cierre: "guion", rompe: true }); entradas++; }
  // Ventanas: el mismo ritmo en todas las plantas, para que la fachada se lea ordenada
  const miradores: { c: Cuarto; r: R; mira: Lado }[] = [];
  const vano = (c: Cuarto, x: number, w: number, zz: number, y0: number, y1: number) => { const r: R = { x0: x, x1: x + w, z0: zz, z1: zz + 1 }; if (ocupado(c.p, r)) return; z.pinta(c.p, r, { zona: c.id, suelo: c.y + y0, techo: c.y + y1 }); if (!t.diafano) z.ventana({ eje: "z", en: zz + 0.5, a: x, b: x + w, y0: c.y + y0, y1: c.y + y1, zona: c.id, rompe: true }); c.luces.push({ x0: x, x1: x + w, z0: zz === B.z0 ? zz + 1 : zz - 1.2, z1: zz === B.z0 ? zz + 2.2 : zz }); if (!c.p) entradas++; if (y0 < 1.2) miradores.push({ c, r: { x0: x, x1: x + w, z0: zz === B.z0 ? zz + 1.5 : zz - 1.3, z1: zz === B.z0 ? zz + 2.3 : zz - 0.5 }, mira: zz === B.z0 ? "n" : "s" }); };
  for (const c of cuartos) { if (t.diafano && c.id.endsWith("c")) continue; const zz = c.banda === "n" ? B.z0 : B.z1 - 1, w = t.diafano ? 3 : tipo === "torre" ? 2 : t.ritmo >= 4 ? 2 : 2, ciega = c.sala === "servidores" || c.sala === "electrico" || c.sala === "vestuario";
    for (let x = B.x0 + 2; x + w <= hasta[c.p] - 1; x += t.ritmo) { if (x < c.r.x0 || x + w > c.r.x1) continue; if (c.sala === "vestibulo" && c.p === 0) vano(c, x, w, zz, 0.35, 2.8); else if (ciega) { if (!c.p) continue; vano(c, x, w, zz, 1.7, 2.5); } else vano(c, x, w, zz, t.diafano ? 0.95 : 0.35, t.diafano ? 2.5 : 2.55); if (c.doble) { const r: R = { x0: x, x1: x + w, z0: zz, z1: zz + 1 }; z.pinta(1, r, { zona: c.id, suelo: PLANTA + 0.3, techo: PLANTA + 2.6 }); z.ventana({ eje: "z", en: zz + 0.5, a: x, b: x + w, y0: PLANTA + 0.3, y1: PLANTA + 2.6, zona: c.id, rompe: true }); } }
  }

  // ---------- Objetivo ----------
  const colocadores = new Map<Cuarto, Colocador>(); for (const c of cuartos) colocadores.set(c, new Colocador(z, c.r, c.y, c.id, a, c.libres, c.luces));
  const usos: { c: Cuarto; en: V3; mira: Lado }[] = [];
  for (const c of metas) {
    const co = colocadores.get(c)!; let puesto = false;
    for (let i = 0; i < 60 && !puesto; i++) { const l = i < 40 ? a.de(["e", "o"] as const) : a.de(["e", "o", c.banda === "n" ? "s" : "n"] as const), m = pide.mueble ? co.pared(pide.mueble as never, l, a.n(), { extra: { bateria: true } }) : null; if (pide.mueble && !m) continue; const mira = OPUESTO[l], [dx, dz] = DE[mira], x = m ? m.x : l === "e" ? c.r.x1 - 1 : l === "o" ? c.r.x0 + 1 : a.entre(c.r.x0 + 2, c.r.x1 - 2), zz = m ? m.z : l === "s" ? c.r.z1 - 1 : l === "n" ? c.r.z0 + 1 : a.entre(c.r.z0 + 2, c.r.z1 - 2); if (!m && c.libres.some((q) => dentro(q, x, zz, -0.4))) continue;
      usos.push({ c, en: [x + dx * 0.45, c.y + 1, zz + dz * 0.45], mira }); co.l.push({ x0: x - 1 + dx, x1: x + 1 + dx, z0: zz - 1 + dz, z1: zz + 1 + dz, h: 9, hueco: true }); puesto = true; }
    if (!puesto) throw new Error("sin sitio para el objetivo");
  }

  // ---------- Muebles y luces ----------
  for (const c of cuartos) {
    amuebla(c.sala, colocadores.get(c)!); const k = SALAS[c.sala], nx = Math.max(1, Math.round(ancho(c.r) / 4.4)), nz = Math.max(1, Math.round(fondo(c.r) / 4.4)), muertas = a.si(0.25);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cu = c.doble ? (k.lamp === "cage" ? 1.4 : 0.9) : k.lamp === "pendant" ? 0.9 : k.lamp === "cage" ? 0.4 : 0, l: Lampara = { tipo: k.lamp, x: c.r.x0 + ((i + 0.5) * ancho(c.r)) / nx, y: c.techo, z: c.r.z0 + ((j + 0.5) * fondo(c.r)) / nz, zona: c.id, giro: ancho(c.r) >= fondo(c.r) ? 0 : Math.PI / 2, largo: 1.8, ...(cu ? { cuelga: cu } : {}), color: LUZ[k.luz], k: (c.doble ? 2.1 : 1) * a.entre(0.85, 1.1), de: "siempre", ...(muertas && i + j > 0 && a.si(0.4) ? { estado: a.si(0.5) ? "dead" as const : "flick" as const } : {}) }; z.lampara(l); }
    if (!t.diafano && c.sala !== t.atrio) { const d = n.puertas.find((q) => q.zona === c.id && q.eje === "x" && Math.abs(q.z - (c.banda === "n" ? cz0 - 0.5 : cz0 + PAS + 0.5)) < 0.1); if (d) z.letrero({ texto: k.nombre, x: d.x + 1.65, y: c.y + 1.75, z: c.banda === "n" ? cz0 + 0.02 : cz0 + PAS - 0.02, mira: c.banda === "n" ? "s" : "n", ancho: 1, alto: 0.3, zona: `p${c.p}`, estilo: "placa" }); }
  }
  // (los letreros que caen en un hueco se quitan: el de al lado ya lo dice)
  n.letreros = n.letreros.filter((l) => l.zona === "escalera" || !n.puertas.some((d) => Math.abs(d.y - Math.floor(l.y / PLANTA) * PLANTA) < 0.5 && Math.abs(d.z - l.z) < 0.7 && Math.abs(d.x - l.x) < d.ancho / 2 + 0.55) && z.plantas[Math.floor(l.y / PLANTA)][Math.floor(l.z + (l.mira === "s" ? -0.5 : 0.5))][Math.floor(l.x)] === "." && z.plantas[Math.floor(l.y / PLANTA)][Math.floor(l.z + (l.mira === "s" ? -0.5 : 0.5))][Math.floor(l.x + 0.5)] === "." && z.plantas[Math.floor(l.y / PLANTA)][Math.floor(l.z + (l.mira === "s" ? -0.5 : 0.5))][Math.floor(l.x - 0.5)] === ".");
  if (!t.diafano) for (let p = 0; p < P; p++) { const c = new Colocador(z, { x0: B.x0 + 1, z0: cz0, x1: hasta[p] - 1, z1: cz0 + PAS }, p * PLANTA, `p${p}`, a, [...fuera.filter(() => false), ...cuartos.filter((q) => q.p === p).flatMap((q) => q.libres), ...n.puertas.filter((d) => Math.abs(d.y - p * PLANTA) < 0.5).map((d) => ({ x0: d.x - 1.4, x1: d.x + 1.4, z0: d.z - 1.6, z1: d.z + 1.6 }))]); for (let x = B.x0 + 3; x < hasta[p] - 2; x += 5) z.lampara({ tipo: "louver", x, y: p * PLANTA + TECHO - 0.2, z: zc, zona: `p${p}`, largo: 1.6, color: LUZ.blanca, k: 0.95, de: "siempre", ...(a.si(0.08) ? { estado: "flick" as const } : {}) }); for (const id of a.mezcla(["bancos", "plant", "extinguisher", "bin", "vending", "cart", "archivador", "plant"] as const).slice(0, 5)) c.arrima(id, 1, undefined, ["n", "s"]); }

  // ---------- Patio y azotea ----------
  const patio = new Colocador(z, { x0: 1.2, z0: 1.2, x1: W - 1.2, z1: D - 1.2 }, 0, "patio", a, [{ x0: B.x0 - 1.4, x1: B.x1 + 1.4, z0: B.z0 - 1.4, z1: B.z1 + 1.4 }, ...fuera.map((r) => ({ x0: r.x0, x1: r.x1, z0: r.z0 - 1, z1: r.z1 + 1 }))]);
  const de = a.de(["s", "s", "e", "o"] as const), ini: V3 = de === "s" ? [a.entre(6, W - 6), 0, D - 3.2] : de === "e" ? [W - 3.2, 0, D - a.entre(5, 9)] : [3.2, 0, D - a.entre(5, 9)]; n.inicio = { x: +ini[0].toFixed(2), z: +ini[2].toFixed(2), mira: de === "s" ? "n" : de === "e" ? "o" : "e" }; const zi: R = { x0: ini[0] - 2, x1: ini[0] + 2, z0: ini[2] - 2, z1: ini[2] + 2 }; patio.l.push({ ...zi, h: 9, hueco: true });
  // Cobertura para arrancar, contenedores que cortan la vista y un camino señalado hasta la puerta
  const [ax, az] = DE[n.inicio.mira]; patio.pon("barricade", ini[0] + ax * 3.2, ini[2] + az * 3.2, ax ? Math.PI / 2 : 0, { m: 0.1 }); patio.suelto("container", Math.max(2, Math.round((W * D - area(B)) / 420)), undefined, 1.3, 0.12); patio.suelto(a.de(["arbol", "jardinera"] as const), a.i(2, 4), undefined, 1.1);
  for (const s of [-1, 1]) patio.pon(a.de(["jardinera", "barricade"] as const), px + s * 3.6, B.z1 + 2.6, 0, { m: 0.3 }); patio.suelto("barricade", 4); patio.suelto("vallado", 4); patio.suelto("pale", 3); patio.suelto("cajas", 3); patio.suelto("barrel", 5, undefined, 0.95); patio.suelto("generator", 1); patio.suelto("bobina", 2);
  const focos = h.focos > 0 ? patio.l.length : 0; if (focos) for (let i = 0; i < 4; i++) { const x = i % 2 ? W - 3 : 3, zz = i < 2 ? 3 : D - 4, m = patio.pon("floodlight", x + a.entre(-1, 1), zz, Math.atan2(W / 2 - x, D / 2 - zz), { m: 0.5, extra: { bateria: true } }); if (m) z.lampara({ tipo: "flood", x: m.x + Math.sin(m.giro!) * 0.6, y: 2.35, z: m.z + Math.cos(m.giro!) * 0.6, zona: "patio", color: hora === "tormenta" ? 0xe4eef2 : 0xffe0b0, k: 4.2 * h.focos, de: "siempre", oculta: true, alcance: 20 }); }
  // Luz sobre cada entrada: es lo que dice por dónde se puede entrar sin poner una flecha
  for (const r of reja) { const [dx, dz] = DE[r.lado]; for (const s of r === reja[0] ? [-1, 1] : [0]) z.lampara({ tipo: "bulkhead", x: r.x + (dz ? s * 2.6 : 0) + dx * 0.02, y: 3.1, z: r.z + dz * 0.02, giro: Math.atan2(dx, dz), zona: "patio", color: 0xffcf90, k: 1.5 * (0.4 + h.focos * 0.6), de: "siempre", alcance: 10 }); }
  for (let p = 1; p < P; p++) z.lampara({ tipo: "bulkhead", x: B.x0 - 0.02, y: p * PLANTA + 2.75, z: Math.round(zc), giro: -Math.PI / 2, zona: "patio", color: 0xffcf90, k: 0.9 * (0.4 + h.focos * 0.6), de: "siempre", alcance: 8 });
  z.letrero({ texto: t.nombre, x: px, y: 3.55, z: B.z1 + 0.05, mira: "s", ancho: 7, alto: 0.7, zona: "patio", estilo: "letras" }); n.manchas.push(...Array.from({ length: 14 }, () => ({ tipo: a.de(["stain", "crack", "puddle"] as const), x: a.entre(2, W - 2), z: a.si(0.5) ? a.entre(2, B.z0 - 1.5) : a.entre(B.z1 + 1.5, D - 2), w: a.entre(1, 2.6), d: a.entre(1, 2.6), giro: a.entre(0, 3), zona: "patio" })));
  n.rayas = [...(n.rayas ?? []), { zona: "patio", color: 0xd8d2c0, ancho: 0.12, puntos: [[px - 2.2, B.z1 + 0.6], [px - 2.2, B.z1 + 6]] }, { zona: "patio", color: 0xd8d2c0, ancho: 0.12, puntos: [[px + 2.2, B.z1 + 0.6], [px + 2.2, B.z1 + 6]] }];
  const cubiertas: { r: R; y: number; c: number }[] = []; { let x0 = B.x0; while (x0 < B.x1) { const c = cuantas(x0); let x1 = x0; while (x1 < B.x1 && cuantas(x1) === c) x1++; cubiertas.push({ r: { x0: (c === P ? B.x0 : x0) + 1, x1: x1 - 1, z0: B.z0 + 1, z1: B.z1 - 1 }, y: c * PLANTA, c }); x0 = x1; } }
  for (const c of cubiertas) { const co = new Colocador(z, c.r, c.y, "azotea", a, [...nucleos.filter((u) => u.tope === c.c).map((u) => ({ x0: u.r.x0 - 1.5, x1: u.r.x1 + 1.5, z0: u.r.z0 - (u.banda === "s" ? 3 : 1.2), z1: u.r.z1 + (u.banda === "n" ? 3 : 1.2) })), { x0: c.r.x0, x1: c.r.x0 + 2.5, z0: zc - 2, z1: zc + 2 }]); if (area(c.r) < 25) continue; for (const id of ["compresor", "transformador", "baterias", "generator", "cajas", "barricade", "pale", "barrel"] as const) co.suelto(id, area(c.r) > 200 ? 2 : 1, undefined, 1, 0); }

  // ---------- Se repasa: lo que tapa el paso se quita ----------
  let obra = levanta(z.acaba()), red = red0(n, obra), v = red.alcance({ x: n.inicio.x, y: 0, z: n.inicio.z });
  for (let i = 0; i < 24; i++) { const malos: number[] = []; for (let k = 0; k < red.px.length; k++) if (!v[k] && ras(red.py[k])) malos.push(k); if (!malos.length) break;
    const quita = new Set<number>(); for (const k of malos) { let mj = -1, md = 3.2; n.muebles.forEach((m, j) => { if (m.blando || Math.abs((m.y ?? 0) - red.py[k]) > 0.5) return; const d = Math.hypot(m.x - red.px[k], m.z - red.pz[k]); if (d < md) { md = d; mj = j; } }); if (mj >= 0 && !(metas.length && usos.some((u) => Math.hypot(u.en[0] - n.muebles[mj].x, u.en[2] - n.muebles[mj].z) < 1))) quita.add(mj); if (quita.size > 2) break; }
    if (!quita.size) break; n.muebles = n.muebles.filter((_, j) => !quita.has(j)); obra = levanta(n); red = red0(n, obra); v = red.alcance({ x: n.inicio.x, y: 0, z: n.inicio.z }); }
  const bien = (k: number) => !!v[k] && red.tapa[k] < 0 && red.vecinos[k].length === 8;

  // ---------- Gente ----------
  const tomados: [number, number, number][] = [[n.inicio.x, 0, n.inicio.z]]; let enemigos = 0;
  /** Un sitio de pie dentro de un rectángulo, apartado de los demás. */
  const sitio = (r: R, y: number, m = 1.5, ok: (x: number, zz: number) => boolean = () => true): [number, number] | null => { const l: number[] = []; for (let k = Math.floor(r.z0 * 2); k < r.z1 * 2; k++) for (let i = Math.floor(r.x0 * 2); i < r.x1 * 2; i++) for (const q of red.casilla[k * red.nx + i] ?? []) if (Math.abs(red.py[q] - y) < 0.05 && bien(q) && ok(red.px[q], red.pz[q]) && tomados.every(([x, yy, zz]) => Math.abs(yy - y) > 1 || Math.hypot(x - red.px[q], zz - red.pz[q]) > m)) l.push(q); if (!l.length) return null; const q = a.de(l); tomados.push([red.px[q], y, red.pz[q]]); return [red.px[q], red.pz[q]]; };
  const TROPA: readonly (readonly [string, number])[] = dif === 0 ? [["cyberpistol", 5], ["cyberrifle", 4], ["cyberblade", 2], ["cybershotgun", 1]] : dif === 1 ? [["cyberpistol", 2], ["cyberrifle", 5], ["cybershotgun", 3], ["cyberblade", 2], ["cybershock", 1], ["cybersuppress", 1], ["medic", 1], ["hound", 1]] : [["cyberrifle", 5], ["cybershotgun", 3], ["cyberbreacher", 2], ["cybersuppress", 2], ["cyberplate", 1], ["cyberaxe", 1], ["medic", 1], ["cyberelite", 1], ["hound", 1], ["cybershock", 1]];
  const grupo = (id: string, r: R, y: number, zona: string, k: number, tipos: readonly (readonly [string, number])[] = TROPA, o: { fijo?: number; ronda?: boolean; al?: Efecto[]; tras?: number; puesto?: boolean } = {}) => {
    const tropa = Array.from({ length: k }, (_, i) => { const s = sitio(r, y); if (!s) return null; const [x, zz] = s; let ronda: [number, number] | undefined; if (o.ronda !== false && a.si(0.3)) for (let j = 0; j < 8 && !ronda; j++) { const g = sitio(r, y, 0.4, (u, w) => Math.hypot(u - x, w - zz) > 3); if (!g) break; tomados.pop(); if (red.derecho({ x, y, z: zz }, { x: g[0], y, z: g[1] })) ronda = g; } return { tipo: a.peso(tipos), x, z: zz, ...(y ? { y } : {}), mira: a.de(["n", "s", "e", "o"] as const), ...(ronda ? { ronda } : {}), ...(o.fijo ? { fijo: o.fijo } : {}), ...(o.tras !== undefined ? { tras: o.tras + i * 0.7 } : {}) }; }).filter((q): q is NonNullable<typeof q> => !!q);
    if (!tropa.length) return false; enemigos += o.puesto === false ? 0 : tropa.length; z.encuentro({ id, zona, puesto: o.puesto !== false, tropa, ...(o.al ? { al: o.al } : {}) }); return true;
  };
  const porPlanta: string[][] = Array.from({ length: P }, () => []), suelo = cuartos.reduce((q, c) => q + area(c.r), 0), carga = Math.min([0.022, 0.029, 0.036][dif], [15, 21, 27][dif] / suelo), alguno = Math.min(0.65, 9 / cuartos.length);
  // Vigías en las ventanas: miran a la calle, rompen el cristal al verte y dejan el sitio si te metes en su planta
  const conVigia = new Set<Cuarto>(); for (const m of a.mezcla(miradores).sort((u, v) => Number(v.mira === "s") - Number(u.mira === "s"))) {
    if (conVigia.size >= 2 + dif + Math.min(1, P - 2)) break; if (conVigia.has(m.c) || m.c.meta || (conVigia.size > 1 && [...conVigia].every((c) => c.p === m.c.p) && miradores.some((q) => q.c.p !== m.c.p && !q.c.meta))) continue;
    const id = `v-${m.c.id}`; if (!grupo(id, m.r, m.c.y, m.c.id, 1, dif ? [["cyberrifle", 3], ["cybersuppress", dif - 1], ["cyberpistol", 1]] : [["cyberpistol", 2], ["cyberrifle", 1]], { ronda: false })) continue;
    const g = n.encuentros[n.encuentros.length - 1].tropa[0]; g.mira = m.mira; g.z += m.mira === "s" ? 0.4 : -0.4; g.asoma = 24 + dif * 3; conVigia.add(m.c); porPlanta[m.c.p].push(id);
  }
  for (const c of cuartos) { if (c.meta && (mision === "mando" || mision === "rehen")) continue; const k = (conVigia.has(c) ? -1 : 0) + Math.min(5, Math.max(a.si(alguno) ? 1 : 0, Math.round(area(c.r) * carga * a.entre(0.7, 1.3)))); if (k > 0 && grupo(`e-${c.id}`, c.r, c.y, c.id, k)) porPlanta[c.p].push(`e-${c.id}`); }
  if (!t.diafano) for (let p = 0; p < P; p++) if (grupo(`e-p${p}`, { x0: B.x0 + 1, x1: hasta[p] - 1, z0: cz0, z1: cz0 + PAS }, p * PLANTA, `p${p}`, 1 + a.i(0, dif))) porPlanta[p].push(`e-p${p}`);
  grupo("e-patio", { x0: 2, x1: W - 2, z0: B.z1 + 1, z1: Math.min(D - 9, B.z1 + 7) }, 0, "patio", 2 + dif); grupo("e-atras", { x0: 2, x1: W - 2, z0: 2, z1: B.z0 - 1 }, 0, "patio", 1 + Math.min(1, dif)); { const c = cubiertas[0]; grupo("e-azotea", c.r, c.y, "azotea", 1 + dif, [["sniper", 1], ["cyberrifle", 2]], { ronda: true }); }
  if (dif > 0) { const c = a.de(cuartos.filter((q) => q.p > 0 && !q.meta && ancho(q.r) > 5)); if (c) grupo("e-torreta", c.r, c.y, c.id, 1, [["turret", 1]], { ronda: false }); }

  // ---------- Qué hay que hacer ----------
  const salida: V3 = [n.inicio.x, 1.4, n.inicio.z], acaba: Efecto[] = [{ hacer: "marca", id: "hecho" }, { hacer: "paso", id: "salir" }], entra: V3 = [principal.x, 1.4, principal.z], pasos: Paso[] = [], ap = (u: (typeof usos)[number], id: string, usar: Txt, al: Efecto[], o: Partial<Aparato> = {}) => n.aparatos.push({ id, x: +u.en[0].toFixed(2), y: u.en[1], z: +u.en[2].toFixed(2), mira: u.mira, zona: u.c.id, usar, al, forma: "nada", radio: 1.9, ...o });
  const refuerzo = (id: string, y: number, p: number, k: number): string | null => { const s = a.de(nucleos), r: R = t.diafano ? { x0: B.x0 + 1, x1: hasta[p] - 1, z0: cz0, z1: cz0 + PAS } : { x0: B.x0 + 1, x1: hasta[p] - 1, z0: cz0, z1: cz0 + PAS }; void s; return grupo(id, r, y, zonaPas(p), k, TROPA, { ronda: false, tras: 0, puesto: false }) ? id : null; };
  if (mision === "limpiar") {
    const m = porPlanta.map((l, p) => ({ l, p })).filter((q) => q.l.length); for (const { l, p } of m) n.juntos!.push({ necesita: l.map((e) => `limpio:${e}`), al: [{ hacer: "marca", id: `planta${p}` }, { hacer: "sonido", id: "cerrojo" }] });
    n.juntos!.push({ necesita: m.map((q) => `planta${q.p}`), al: acaba }); pasos.push({ id: "limpiar", texto: T("Despeja el edificio, planta a planta", "Clear the building, floor by floor"), en: entra, cuenta: m.map((q) => `planta${q.p}`), metas: m.map(({ p }) => [`planta${p}`, [(B.x0 + hasta[p]) / 2, p * PLANTA + 1.4, zc] as V3] as [string, V3]) });
  } else if (mision === "datos") {
    const u = usos[0], y = u.c.y, olas = [6, 18, 30].slice(0, 2 + Math.min(1, dif)).map((s, i) => [s, refuerzo(`ola${i}`, y, u.c.p, 2 + dif)] as const).filter((q): q is readonly [number, string] => !!q[1]);
    ap(u, "terminal", T("Conectar el USB y copiar los datos", "Plug in the USB and copy the data"), [{ hacer: "marca", id: "copia" }, { hacer: "sonido", id: "alarma" }, { hacer: "paso", id: "aguantar" }]);
    n.mantener = { x: u.en[0], y, z: u.en[2], radio: 6, dura: 36 + dif * 6, olas: olas as never, al: acaba }; pasos.push({ id: "llegar", texto: T("Encuentra el terminal y conecta el USB", "Find the terminal and plug in the USB"), en: [u.en[0], y + 1.4, u.en[2]] }, { id: "aguantar", texto: T("Aguanta cerca del terminal hasta que acabe la copia", "Hold near the terminal until the copy finishes"), en: [u.en[0], y + 1.4, u.en[2]] });
  } else if (mision === "bomba") {
    usos.forEach((u, i) => { ap(u, `carga${i}`, T("Colocar la carga", "Plant the charge"), [{ hacer: "marca", id: `carga${i}` }, { hacer: "sonido", id: "cerrojo" }]); n.muebles.push({ id: "maleta", x: +(u.en[0] + DE[u.mira][0] * 0.35).toFixed(2), z: +(u.en[2] + DE[u.mira][1] * 0.35).toFixed(2), ...(u.c.y ? { y: u.c.y } : {}), zona: u.c.id, con: `carga${i}`, blando: true, bateria: true }); });
    const olas = [refuerzo("ola0", 0, 0, 2 + dif)].filter(Boolean) as string[];
    n.juntos!.push({ necesita: usos.map((_, i) => `carga${i}`), al: [{ hacer: "sonido", id: "alarma" }, ...olas.map((id) => ({ hacer: "encuentro" as const, id })), ...acaba, { hacer: "tras", s: 40, al: usos.flatMap((u) => [{ hacer: "revienta" as const, en: u.en, r: 9, dano: 400 }]) }] });
    pasos.push({ id: "cargas", texto: T("Coloca las cargas", "Plant the charges"), en: [usos[0].en[0], usos[0].c.y + 1.4, usos[0].en[2]], cuenta: usos.map((_, i) => `carga${i}`), metas: usos.map((u, i) => [`carga${i}`, [u.en[0], u.c.y + 1.4, u.en[2]] as V3] as [string, V3]) });
  } else if (mision === "rehen") {
    const u = usos[0], y = u.c.y; grupo("e-guardia", u.c.r, y, u.c.id, 2 + dif); n.rehen = { tipo: "medic", x: +u.en[0].toFixed(2), y, z: +u.en[2].toFixed(2), mira: u.mira, zona: u.c.id, libre: "libre", hasta: [n.inicio.x, 0, n.inicio.z] };
    ap(u, "soltar", T("Soltarle las ataduras", "Untie the hostage"), [{ hacer: "marca", id: "copia" }], { radio: 2.2 }); n.mantener = { x: u.en[0], y, z: u.en[2], radio: 2.6, dura: 5, olas: [], al: [{ hacer: "marca", id: "libre" }, ...[refuerzo("ola0", 0, 0, 2 + dif)].filter(Boolean).map((id) => ({ hacer: "encuentro" as const, id: id! })), ...acaba] };
    pasos.push({ id: "buscar", texto: T("Encuentra al rehén y suéltalo", "Find the hostage and free them"), en: [u.en[0], y + 1.4, u.en[2]] });
  } else {
    const u = usos[0], y = u.c.y, s = sitio(u.c.r, y, 1)!; z.encuentro({ id: "e-mando", zona: u.c.id, puesto: true, tropa: [{ tipo: dif === 0 ? "cyberelite" : "cybercaptain", x: s[0], z: s[1], ...(y ? { y } : {}), mira: u.mira }], al: acaba }); enemigos++; grupo("e-guardia", u.c.r, y, u.c.id, 2 + dif, [["cyberrifle", 3], ["cybershotgun", 2], ["cyberbreacher", dif]]);
    pasos.push({ id: "mando", texto: T("Elimina a quien da las órdenes", "Eliminate whoever is giving the orders"), en: [u.en[0], y + 1.4, u.en[2]] });
  }
  pasos.push({ id: "salir", texto: T("Vuelve al punto de llegada", "Get back to the drop point"), en: salida, salida: true }); n.pasos = pasos;
  n.disparadores.push({ id: "inicio", ...zi, al: [{ hacer: "paso", id: pasos[0].id }] }, { id: "salida", ...zi, y0: -1, y1: 2, necesita: ["hecho"], al: [{ hacer: "ganar" }] });
  // Botiquines y cofres: en salas apartadas, para que apetezca registrar
  const pega = (c: Cuarto) => { for (let i = 0; i < 30; i++) { const l = a.de(["e", "o"] as const), zz = a.entre(c.r.z0 + 1, c.r.z1 - 1), x = l === "e" ? c.r.x1 : c.r.x0; const d = l === "e" ? -1 : 1, k = red.nodo({ x: x + d * 0.75, y: c.y, z: zz }, 0.45); if (k < 0 || !v[k] || Math.abs(red.py[k] - c.y) > 0.1 || n.puertas.some((q) => Math.hypot(q.x - x, q.z - zz) < 1.8 && Math.abs(q.y - c.y) < 0.5)) continue; const col = z.plantas[c.p][Math.floor(zz)][Math.floor(x - d * 0.5)]; if (col !== ".") continue; return { x: x + d * 0.02, y: c.y + 1.5, z: +zz.toFixed(2), mira: (l === "e" ? "o" : "e") as Lado }; } return null; };
  let nb = 0; for (const c of a.mezcla(cuartos.filter((q) => q.sala !== t.atrio))) { if (nb > 1 + Math.floor(P / 2)) break; const q = pega(c); if (q) n.aparatos.push({ id: `botiquin${nb++}`, ...q, zona: c.id, usar: T("Usar el botiquín", "Use the medkit"), al: [{ hacer: "vida", n: 60 }], forma: "botiquin" }); }
  for (const c of a.mezcla(cuartos.filter((q) => q.sala !== t.atrio && q !== metas[0])).slice(0, 2)) { const s = sitio({ x0: c.r.x0 + 0.6, x1: c.r.x1 - 0.6, z0: c.r.z0 + 0.6, z1: c.r.z1 - 0.6 }, c.y, 1.4, (x, zz) => !c.libres.some((q) => dentro(q, x, zz))); if (s) n.cofres.push({ id: `cofre-${c.id}`, x: s[0], z: s[1], ...(c.y ? { y: c.y } : {}), giro: a.de([0, Math.PI / 2, Math.PI, -Math.PI / 2]), zona: c.id }); }
  // Rascacielos: la torre sigue otras 18-24 plantas sobre la azotea, que queda como terraza técnica entre sus pilares
  if (tipo === "torre") { const k = new Azar(seed ^ 0x70e), y = P * PLANTA + 6.6, X = hasta[P - 1]; n.remate = { x0: B.x0, z0: B.z0, x1: X, z1: B.z1, y, plantas: k.i(18, 24), alto: PLANTA, tinte: n.zonas.patio.tintes!.muro![1], semilla: seed, luz: h.amb };
    n.adornos ??= []; const pon = (x: number, zz: number) => n.adornos!.push({ id: "columnata", x, y: P * PLANTA + 1, z: zz, zona: "azotea", h: 5 }); const nx = Math.round((X - B.x0) / 6), nz = 3; for (let i = 0; i <= nx; i++) for (const zz of [B.z0 + 0.5, B.z1 - 0.5]) pon(B.x0 + 0.5 + (i * (X - B.x0 - 1)) / nx, zz); for (let i = 1; i < nz; i++) { const zz = B.z0 + 0.5 + (i * (B.z1 - B.z0 - 1)) / nz; pon(X - 0.5, zz); if (Math.abs(zz - zc) > 2.2) pon(B.x0 + 0.5, zz); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) z.lampara({ tipo: "flood", x: B.x0 + ((i + 0.5) * (X - B.x0)) / 4, y: P * PLANTA + 5.4, z: B.z0 + ((j + 0.5) * (B.z1 - B.z0)) / 3, zona: "azotea", color: LUZ.calida, k: 1.6 * (0.35 + h.focos * 0.65), de: "siempre", oculta: true, alcance: 9 }); }
  viste({ n, B, hasta, tipo, planta: PLANTA, techo: TECHO, focos: h.focos, puerta: px, ritmo: t.ritmo, diafano: !!t.diafano, atrio: t.atrio, pasillo: { x0: B.x0 + 1, z0: cz0, x1: B.x1 - 1, z1: cz0 + PAS }, cuartos }, seed);
  return { nivel: z.acaba(), mision, tipo, hora, plantas: P, enemigos, entradas };
}
const red0 = (n: Nivel, obra = levanta(n)) => new Red(obra, cajasDe(n, obra).map((c) => c.c), puertasDe(n));
/** ¿Es el suelo de alguna planta (y no lo alto de un mueble)? */
const ras = (y: number) => Math.abs(y / PLANTA - Math.round(y / PLANTA)) < 0.01;

/** Lo que impide jugar un nivel, en palabras (vacío = bien). Lo usan el generador, para descartar, y las pruebas. */
export function pegas(n: Nivel): string[] {
  const obra = levanta(n), red = red0(n, obra), malos: string[] = [], v = red.alcance({ x: n.inicio.x, y: 0, z: n.inicio.z }), pisa = (x: number, y: number, z: number, r: number) => { const k = red.nodo({ x, y, z }, r); return k >= 0 && !!v[k] && Math.abs(red.py[k] - y) < 0.3; };
  const sueltos: string[] = []; for (let k = 0; k < red.px.length; k++) if (!v[k] && ras(red.py[k])) sueltos.push(`(${red.px[k]}, ${red.py[k].toFixed(1)}, ${red.pz[k]})`); if (sueltos.length) malos.push(`${sueltos.length} casillas sin salida: ${sueltos.slice(0, 6).join(" ")}`);
  for (const e of n.encuentros) for (const t of e.tropa) if (!pisa(t.x, t.y ?? 0, t.z, 0.6)) malos.push(`${e.id}: ${t.tipo} mal puesto`);
  for (const a of n.aparatos) { const [dx, dz] = DE[a.mira]; if (!pisa(a.x + dx * 0.8, a.y - (a.forma === "nada" ? 1 : 1.5), a.z + dz * 0.8, 1.2)) malos.push(`${a.id}: no se llega`); }
  for (const c of n.cofres) if (!pisa(c.x, c.y ?? 0, c.z, 1.4)) malos.push(`${c.id}: no se llega`); return malos;
}
/** El nivel de una semilla. Si un intento sale mal, prueba con el siguiente (siempre los mismos: misma semilla, mismo sitio). */
export function generaRaid(seed: number, q: Pedido = {}): Raid {
  let ultimo = ""; for (let i = 0; i < 12; i++) try { const r = traza((seed + i * 7919) >>> 0, q), m = pegas(r.nivel); if (!m.length) { r.nivel.id = `raid-${seed}`; return r; } ultimo = m.join("; "); } catch (e) { ultimo = String(e); }
  throw new Error(`raid ${seed}: ${ultimo}`);
}
