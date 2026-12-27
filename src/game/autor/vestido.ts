// Viste un edificio generado: fachada, tapia y calle por fuera; paredes, techos y suelos por dentro. Todo sin choque (adornos.ts) y con
// su propio azar, para que el trazado de una semilla no dependa de los adornos. Puro, sin three.
import type { Adorno, AdornoId, Lado, Nivel } from "../../data/niveles/tipos";
import { ancho, area, Azar, dentro, fondo, GIROS, type R } from "./lienzo";
import type { Sala } from "./salas";

export interface Vestir { n: Nivel; B: R; hasta: readonly number[]; tipo: string; planta: number; techo: number; focos: number; puerta: number; ritmo: number; diafano: boolean; atrio?: Sala; pasillo: R; cuartos: readonly { id: string; p: number; r: R; sala: Sala; banda: "n" | "s"; y: number; techo: number; doble?: boolean }[] }
const ALTOS = new Set(["libreria", "locker", "vending", "rack", "armario", "shelf", "vitrina", "bunk", "armarioFrio", "capsula", "screen", "cuadro", "estanteria", "caldera", "tanque", "transformador", "compresor", "copiadora", "panel", "mesaMando", "console", "archivador", "baterias", "botiquin", "arbol", "plant", "terminal", "barra"]);

export function viste(v: Vestir, seed: number) {
  const { n, B, hasta, tipo, planta: H, puerta: px } = v, P = hasta.length, a = new Azar(seed ^ 0x5bd1e995), out: Adorno[] = (n.adornos ??= []);
  const pon = (id: AdornoId, x: number, y: number, z: number, zona: string, o: Partial<Adorno> = {}) => { out.push({ id, x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), zona, ...o }); };
  const vent = n.ventanas.filter((w) => w.eje === "z"), ofi = tipo === "torre" || tipo === "oficinas" || tipo === "laboratorio", nave = tipo === "nave", O = Math.PI / 2;
  // ---------- Fachadas norte y sur ----------
  for (const w of vent) { const sur = w.en > (B.z0 + B.z1) / 2, z = sur ? B.z1 : B.z0, g = sur ? 0 : Math.PI, x = (w.a + w.b) / 2, l = w.b - w.a; pon("recerco", x, w.y0, z, "patio", { giro: g, w: l, h: +(w.y1 - w.y0).toFixed(2) });
    const p = Math.round(w.y0 / H - 0.1); if (p > 0 && ofi && sur) pon("visera", x, w.y1 + 0.34, z, "patio", { giro: g, w: l + 0.4 });
    else if (p > 0 && a.si(sur ? 0.2 : 0.38) && w.y0 - p * H < 1.2 && !nave) pon("aire", x + (sur ? 1 : -1) * a.entre(-0.4, 0.4), w.y0 - 0.5, z, "patio", { giro: g, v: a.i(0, 1) }); }
  for (const s of [1, -1]) { const z = s > 0 ? B.z1 : B.z0, g = s > 0 ? 0 : Math.PI;
    for (let p = 1; p <= P; p++) { const x1 = hasta[Math.min(p, P - 1)], y = p * H - 0.24, corte: [number, number][] = s > 0 && p === 1 ? [[B.x0, px - 3.9], [px + 3.9, x1]] : [[B.x0, p === P ? hasta[P - 1] : x1]]; for (const [i, j] of corte) for (let x = i; x < j - 0.5; x += 9) { const e = Math.min(j, x + 9); if (p < P) pon("cornisa", (x + e) / 2, y, z, "patio", { giro: g, w: e - x }); else pon("coronacion", (x + e) / 2, P * H + 1, z, "patio", { giro: g, w: e - x }); } }
    // Pilastras entre huecos: en los edificios altos recorren la fachada; en el resto, cada dos vanos
    for (let x = B.x0 + 2 + v.ritmo - (v.ritmo - 2) / 2, i = 0; x < B.x1 - 1; x += v.ritmo, i++) { const pisos = hasta.filter((q) => x < q - 0.4).length; if (!pisos || (!ofi && i % 2) || nave && i % 2 === 0) continue; const abajo = s > 0 && Math.abs(x - px) < 4.4 || n.puertas.some((d) => d.y < 1 && d.eje === "x" && Math.abs(d.z - z) < 0.8 && Math.abs(d.x - x) < d.ancho / 2 + 0.5) ? H + 0.1 : 0, h = pisos * H - 0.4 - abajo; if (vent.some((w) => x > w.a - 0.3 && x < w.b + 0.3 && Math.abs(w.en - z) < 1) || h < 2) continue; pon("pilastra", x, abajo, z, "patio", { giro: g, w: ofi ? 0.42 : 0.55, h: +h.toFixed(2) }); }
    for (const x of [B.x0 + 0.5, hasta[P - 1] - 0.5]) pon("bajante", x, 0, z, "patio", { giro: g, h: P * H - 0.3 });
  }
  // ---------- Testeros: el este entero y el oeste a los lados de la escalera ----------
  const zc = (v.pasillo.z0 + v.pasillo.z1) / 2; for (const s of [1, -1]) { const p0 = P - 1, x = s > 0 ? hasta[p0] : B.x0, g = s * O, libre = (z: number, m = 1) => (s > 0 ? Math.abs(z - zc) > 2 + m : z < zc - 6 - m || z > zc + 7 + m), desde = s > 0 && hasta[p0] < B.x1 ? hasta.findIndex((q) => q < B.x1) : 0;
    for (let p = Math.max(1, desde + 1); p <= P; p++) for (const [i, j] of s > 0 && p < P ? [[B.z0, B.z1]] : p === P && s > 0 ? [[B.z0, B.z1]] : [[B.z0, zc - 5.4], [zc + 6.6, B.z1]]) { if (j - i < 0.8) continue; const y = p * H; pon(p === P ? "coronacion" : "cornisa", x, p === P ? y + 1 : y - 0.24, (i + j) / 2, "patio", { giro: g, w: j - i }); }
    for (let z = B.z0 + 2.5; z < B.z1 - 1.5; z += 2.6) { if (!libre(z)) continue; for (let p = desde; p < P; p++) if (a.si(0.34)) pon("rejillaMuro", x, p * H + a.entre(1.7, 2.3), z, "patio", { giro: g, w: a.de([0.7, 1.1]), h: a.de([0.5, 0.8]) }); else if (p && a.si(0.3) && !nave) pon("aire", x, p * H + 1.5, z, "patio", { giro: g, v: a.i(0, 1) }); }
    for (const z of [B.z0 + 1, B.z1 - 1]) if (libre(z, 0)) pon("bajante", x, desde * H, z, "patio", { giro: g, h: (P - desde) * H - 0.3 }); { const z = B.z1 - 3.2; if (libre(z) && !desde) pon("acometida", x, 0, z, "patio", { giro: g, h: P * H - 0.6 }); }
  }
  if (!nave) pon("marquesina", px, 3.12, B.z1, "patio", { w: 5.6 });
  // ---------- Azotea: antenas junto al pretil ----------
  const yA = P * H, X = hasta[P - 1]; for (const [x, z] of a.mezcla([[B.x0 + 0.5, B.z0 + 0.5], [X - 0.5, B.z0 + 0.5], [X - 0.5, B.z1 - 0.5], [B.x0 + 0.5, B.z1 - 0.5]] as const).slice(0, n.remate ? 0 : 3)) pon("antena", x, yA + 1, z, "azotea", { h: a.de([3.2, 4.6, 6]), v: a.i(0, 3) });
  if (!n.remate) for (let i = 0; i < 3; i++) pon("parabolica", a.entre(B.x0 + 4, X - 4), yA + 0.45, B.z1 - 1, "azotea", { giro: Math.PI });
  // ---------- Tapia y calle ----------
  const W = n.ancho, D = n.fondo; for (const [l, L] of [["n", W], ["s", W], ["o", D], ["e", D]] as [Lado, number][]) { const g = GIROS[l] + Math.PI, en = (c: number): [number, number] => (l === "n" ? [c, 1] : l === "s" ? [c, D - 1] : l === "o" ? [1, c] : [W - 1, c]), k = Math.round((L - 2) / 5), m = (L - 2) / k;
    for (let i = 0; i < k; i++) { const c = 1 + (i + 0.5) * m, [x, z] = en(c), [x2, z2] = en(1 + (i + (i ? 0 : 0.06)) * m); pon("albardilla", x, 3.4, z, "patio", { giro: g, w: m }); pon("contrafuerte", x2, 0, z2, "patio", { giro: g, h: 3.3 }); if (i % 2 === 1) { const [fx, fz] = en(c + m * 0.3); pon("farola", fx + Math.sin(g) * 0.25, 0, fz + Math.cos(g) * 0.25, "patio", { giro: g }); if (v.focos > 0) n.lamparas.push({ tipo: "flood", x: fx + Math.sin(g) * 1.45, y: 4.7, z: fz + Math.cos(g) * 1.45, zona: "patio", color: 0xffd9a4, k: 1.7 * v.focos, de: "siempre", oculta: true, alcance: 11 }); } } }
  for (let i = 0; i < 10; i++) { const x = a.entre(3, W - 3), z = a.si(0.6) ? a.entre(B.z1 + 2, D - 3) : a.entre(2.5, B.z0 - 1.5); pon("registro", x, 0, z, "patio", { v: a.i(0, 1), giro: a.si(0.5) ? O : 0 }); }

  // ---------- Dentro: sitio libre en cada pared ----------
  type Pared = { zona: string; r: R; y: number; l: Lado; ocupa: [number, number, boolean][] };
  const pared = (zona: string, r: R, y: number, l: Lado, extra: [number, number][] = []): Pared => {
    const alX = l === "n" || l === "s", en = l === "n" ? r.z0 : l === "s" ? r.z1 : l === "o" ? r.x0 : r.x1, o: Pared["ocupa"] = extra.map(([i, j]) => [i, j, true]);
    for (const d of n.puertas) if (Math.abs(d.y - y) < 0.5 && (d.eje === "x") === alX && Math.abs((alX ? d.z : d.x) - en) < 1.2) { const c = alX ? d.x : d.z; o.push([c - d.ancho / 2 - 0.3, c + d.ancho / 2 + 0.3, true]); }
    for (const w of n.ventanas) if ((w.eje === "z") === alX && Math.abs(w.en - en) < 1.2 && w.y0 < y + 2.8 && w.y1 > y) o.push([w.a - 0.15, w.b + 0.15, true]);
    for (const q of n.letreros) if (Math.abs(q.y - y - 1.7) < 1.2 && Math.abs((alX ? q.z : q.x) - en) < 0.5) { const c = alX ? q.x : q.z; o.push([c - q.ancho / 2 - 0.1, c + q.ancho / 2 + 0.1, true]); }
    for (const q of n.aparatos) if (Math.abs(q.y - y - 1.3) < 1.5 && Math.abs((alX ? q.z : q.x) - en) < 0.8) { const c = alX ? q.x : q.z; o.push([c - 0.6, c + 0.6, true]); }
    for (const m of n.muebles) if (Math.abs((m.y ?? 0) - y) < 0.5) { const f = Math.abs((alX ? m.z : m.x) - en); if (f < 1.1 && dentro(r, m.x, m.z, -0.3)) { const c = alX ? m.x : m.z, k = m.id === "sofa" || m.id === "bunk" || m.id === "desk" || m.id === "vending" || m.id === "barra" ? 1.15 : 0.75; o.push([c - k, c + k, ALTOS.has(m.id)]); } }
    return { zona, r, y, l, ocupa: o };
  };
  /** Cuelga algo de `w` de ancho: si `bajo`, tampoco puede haber muebles bajos delante. Devuelve si ha cabido. */
  const cuelga = (q: Pared, id: AdornoId, w: number, alto: number, o: Partial<Adorno> = {}, bajo = false): boolean => {
    const alX = q.l === "n" || q.l === "s", i0 = alX ? q.r.x0 : q.r.z0, i1 = alX ? q.r.x1 : q.r.z1; if (i1 - i0 < w + 0.4) return false;
    for (let i = 0; i < 14; i++) { const c = a.entre(i0 + w / 2 + 0.2, i1 - w / 2 - 0.2); if (q.ocupa.some(([u, v2, t]) => (t || bajo) && c + w / 2 > u && c - w / 2 < v2)) continue; q.ocupa.push([c - w / 2 - 0.12, c + w / 2 + 0.12, true]); const e = q.l === "n" ? q.r.z0 : q.l === "s" ? q.r.z1 : q.l === "o" ? q.r.x0 : q.r.x1; pon(id, alX ? c : e, q.y + alto, alX ? e : c, q.zona, { giro: GIROS[q.l] + Math.PI, ...o }); return true; } return false;
  };
  const cuadro = (q: Pared) => { const w = a.de([0.6, 0.8, 1.2]); cuelga(q, "cuadro", w, 1.65, { w, h: w > 1 ? 0.75 : 0.85, v: a.i(0, 4) }); };
  for (const c of v.cuartos) {
    const at = c.sala === v.atrio, { r, y } = c; if (v.diafano && c.id.endsWith("c")) continue; const nom = c.sala, limpia = ["oficina", "juntas", "despacho", "descanso", "comedor", "clinica", "dormitorio", "vestibulo", "archivo", "seguridad", "laboratorio", "control"].includes(nom), lados = (["n", "s", "e", "o"] as Lado[]).filter((l) => !((at || v.diafano) && (c.banda === "n" ? l === "s" : l === "n"))), ps = a.mezcla(lados.map((l) => pared(c.id, r, y, l))), otra = (i: number) => ps[i % ps.length];
    if (limpia) for (const w of n.ventanas) if (w.zona === c.id && w.eje === "z" && a.si(0.8)) { const s = w.en > (r.z0 + r.z1) / 2 ? 1 : -1, baja = a.de([0.25, 0.4, 0.6, 0.9]); pon("estor", (w.a + w.b) / 2, w.y1 + 0.06, (s > 0 ? r.z1 : r.z0) - s * 0.08, c.id, { w: w.b - w.a, h: baja, v: a.i(0, 2) }); }
    if (["oficina", "juntas", "despacho", "laboratorio", "control"].includes(nom)) cuelga(otra(0), "pizarra", 1.8, 1.55, { w: 1.8, h: 1.05, v: a.i(0, 4) }) || cuelga(otra(1), "pizarra", 1.2, 1.55, { w: 1.2, h: 0.9 });
    if (["oficina", "descanso", "seguridad", "comedor", "taller", "almacen", "vestuario", "dormitorio", "archivo", "clinica"].includes(nom)) cuelga(otra(1), "corcho", 1.3, 1.6, { w: 1.3, h: 0.9, v: a.i(0, 5) });
    if (["oficina", "despacho", "taller", "archivo", "laboratorio", "clinica", "descanso", "almacen"].includes(nom)) for (let i = 0; i < 2; i++) cuelga(otra(i + 2), "estante", 1.3, 1.45, { w: 1.3, v: a.i(0, 6) });
    if (limpia) { for (let i = 0; i < 2 + Math.floor(area(r) / 40); i++) cuadro(otra(i + 1)); cuelga(otra(2), "radiador", 1.1, 0, { w: 1.02 }, true); cuelga(otra(0), "radiador", 1.4, 0, { w: 1.19 }, true); cuelga(otra(3), "percha", 1, 1.75, { w: 1, v: a.i(0, 3) }, true); }
    cuelga(otra(0), "reloj", 0.4, 2.35); cuelga(otra(1), "mando", 0.5, 1.25, { v: a.i(0, 1) }); cuelga(otra(2), "extintorMural", 0.35, 0.95, {}, true);
    if (!at && !v.diafano) for (const q of ps.slice(0, 2)) { const alX = q.l === "n" || q.l === "s", L = alX ? ancho(r) : fondo(r); if (L > 3) cuelga(q, "canaleta", Math.min(2.2, L - 1), 2.62, { w: Math.min(2.2, L - 1), h: 1.35 }); }
    if (["juntas", "despacho", "descanso", "dormitorio"].includes(nom) && ancho(r) > 4) pon("alfombra", (r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2, c.id, { w: Math.min(5, ancho(r) - 1.6), h: Math.min(3.6, fondo(r) - 2), v: a.i(0, 2) });
    if (limpia && a.si(0.7)) for (let i = 0; i < 2; i++) pon("papeles", a.entre(r.x0 + 1, r.x1 - 1), y + 0.014, a.entre(r.z0 + 1, r.z1 - 1), c.id, { v: a.i(0, 9) });
    const placas = limpia || nom === "servidores" || nom === "vestuario"; // techo
    for (let i = 0; i < Math.max(1, Math.round(area(r) / 22)); i++) { const x = a.entre(r.x0 + 1, r.x1 - 1), z = a.entre(r.z0 + 1, r.z1 - 1); if (n.lamparas.some((l) => l.zona === c.id && Math.abs(l.x - x) < 1.4 && Math.abs(l.z - z) < 1.4)) continue; pon(placas ? a.de(["difusor", "difusor", "detector", "aspersor"] as const) : a.de(["detector", "aspersor"] as const), x, c.techo - (placas ? 0.02 : 0), z, c.id); }
    if (!placas) { const alX = ancho(r) >= fondo(r), L = (alX ? ancho(r) : fondo(r)) - 0.3; pon("tuberiaTecho", alX ? (r.x0 + r.x1) / 2 : r.x1 - 0.6, c.techo, alX ? r.z0 + 0.5 : (r.z0 + r.z1) / 2, c.id, { giro: alX ? 0 : O, w: L }); }
  }
  // ---------- Pasillos ----------
  if (!v.diafano) for (let p = 0; p < P; p++) { const r: R = { ...v.pasillo, x1: hasta[p] - 1 }, y = p * H, abierto = (b: "n" | "s"): [number, number][] => v.cuartos.filter((c) => c.sala === v.atrio && c.banda === b && (c.p === p || (c.doble && c.p === p - 1))).map((c) => [c.r.x0 - 0.5, c.r.x1 + 0.5]), ps = [pared(`p${p}`, r, y, "n", abierto("n")), pared(`p${p}`, r, y, "s", abierto("s"))];
    for (const q of ps) { cuelga(q, "hidrante", 0.7, 1.15); cuelga(q, "extintorMural", 0.35, 0.95, {}, true); cuelga(q, "corcho", 1.6, 1.6, { w: 1.6, h: 0.95, v: a.i(0, 6) }); for (let i = 0; i < 4; i++) cuadro(q); cuelga(q, "radiador", 1.3, 0, { w: 1.19 }, true); cuelga(q, "reloj", 0.4, 2.35); cuelga(q, "mando", 0.5, 1.25, { v: 1 }); if (tipo === "clinica") for (let i = 0; i < 5; i++) cuelga(q, "pasamanos", 2, 0.92, { w: 2 }, true); }
    for (let x = r.x0 + 5.5; x < r.x1 - 2; x += 10) pon("salida", x, y + v.techo - 0.22, (r.z0 + r.z1) / 2, `p${p}`, { giro: O }); for (let x = r.x0 + 1; x < r.x1 - 1; x += 5) pon(a.de(["detector", "aspersor", "difusor"] as const), x, y + v.techo - 0.22, (r.z0 + r.z1) / 2 + a.de([-0.8, 0.8]), `p${p}`); for (let i = 0; i < 2; i++) pon("papeles", a.entre(r.x0 + 1, r.x1 - 1), y, a.entre(r.z0 + 0.6, r.z1 - 0.6), `p${p}`, { v: a.i(0, 9) }); }
}
