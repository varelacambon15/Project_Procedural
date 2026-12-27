// Convierte un GLB de fuera (Tripo, Meshy, Blender…) en un modelo del juego. Lo usa `tools/importar-modelo.mjs`; guía en `docs/TRIPO.md`.
import * as THREE from "three";
import { build, profile, r4 } from "../glb-piezas.mjs";
import { sombra } from "./biselar.mjs";
import { escribirGLB } from "./glb-general.mjs";
import { nuevo, torno } from "./torno.mjs";
import * as M from "./malla.mjs";
import { normales, prisma } from "./rehacer.mjs";
import * as Z from "./trocear.mjs";
import { montar, primitiva, visibles } from "./montaje.mjs";

export const ROLES = { cajon: "receiver", cuerpo: "receiver", culata: "stock", guardamanos: "front", canon: "front", bomba: "front", empunadura: "grip", cargador: "magazine", tambor: "magazine", mira: "scope", fuera: "fuera", accesorio: "accesorio" };
export const NOMBRE = { receiver: "cajón", stock: "culata", front: "guardamanos y cañón", grip: "empuñadura", magazine: "cargador", scope: "mira" };
const ORDEN = ["receiver", "stock", "front", "grip", "magazine", "scope"];
/** Pieza que sugiere el nombre de un nodo, en español o en inglés (los `tripo_part_3` no dicen nada). */
export function porNombre(n) {
  const s = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); if (/^tripo_|^part_?\d|^node_?\d|^mesh_?\d|^geometry/.test(s)) return null;
  for (const [r, e] of [["scope", /\b(scope|optic|red_?dot|mira|visor|holo)/], ["magazine", /magazin|\bmag\b|_mag\b|clip|cargador|drum|tambor|cylinder/], ["stock", /stock|culata|buttpad|cheek/], ["grip", /pistol_?grip|\bgrip|empunadura|trigger|gatillo|guardamonte/], ["front", /barrel|canon|handguard|guardamanos|muzzle|suppress|silenc|bocacha|foregrip|forend|bipod/], ["receiver", /receiver|body|frame|cajon|cuerpo|bolt|slide|charging|rail/]]) if (e.test(s)) return r;
  return null;
}
const sopa = ({ P, T }, f = null) => { const S = []; for (let t = 0; t < T.length / 3; t++) if (!f || f(t)) for (let k = 0; k < 3; k++) { const i = T[t * 3 + k] * 3; S.push(P[i], P[i + 1], P[i + 2]); } return S; };
const areaT = ({ P, T }, t) => { const [a, b, c] = [0, 1, 2].map((k) => T[t * 3 + k] * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
const centro = ({ P, T }, t) => [0, 1, 2].map((c) => (P[T[t * 3] * 3 + c] + P[T[t * 3 + 1] * 3 + c] + P[T[t * 3 + 2] * 3 + c]) / 3);

/** Junta las mallas del GLB en una sola con etiqueta por pieza del archivo, y el color medio de cada triángulo si hay textura. */
function juntar(glb, imgs) {
  const nombres = [], ids = new Map(), P = [], T = [], R = [], col = [], emi = [], J = [], W = []; let conColor = false;
  for (const m of glb.mallas) {
    const k = m.name + "|" + m.malla; let id = ids.get(k); if (id === undefined) { ids.set(k, (id = nombres.length)); let n = m.name || `pieza_${id}`; while (nombres.includes(n)) n += "_"; nombres.push(n); }
    const o = P.length / 3, tex = imgs?.get(m.mat.tex), te = imgs?.get(m.mat.texEmis), lee = (im, u, v) => { const x = Math.min(im.w - 1, Math.floor((((u % 1) + 1) % 1) * im.w)), y = Math.min(im.h - 1, Math.floor((((v % 1) + 1) % 1) * im.h)), i = (y * im.w + x) * 4; return [im.d[i], im.d[i + 1], im.d[i + 2]].map((c) => (c / 255) ** 2.2); };
    for (const x of m.P) P.push(x); if (m.J) for (let i = 0; i < m.P.length / 3; i++) { J.push([m.J[i * 4], m.J[i * 4 + 1], m.J[i * 4 + 2], m.J[i * 4 + 3]]); W.push([m.W[i * 4], m.W[i * 4 + 1], m.W[i * 4 + 2], m.W[i * 4 + 3]]); } else for (let i = 0; i < m.P.length / 3; i++) { J.push(null); W.push(null); }
    if (tex || m.C || m.mat.color.some((c) => c < 0.999)) conColor = true;
    for (let t = 0; t < m.T.length; t += 3) { const v = [m.T[t], m.T[t + 1], m.T[t + 2]]; T.push(v[0] + o, v[1] + o, v[2] + o); R.push(id); let c = m.mat.color.slice(), e = m.mat.emis.slice();
      if (m.C) c = c.map((x, k) => (x * v.reduce((s, i) => s + m.C.d[i * m.C.k + k], 0)) / 3);
      if (m.UV && (tex || te)) { const uv = [[1 / 3, 1 / 3, 1 / 3], [0.7, 0.15, 0.15], [0.15, 0.7, 0.15], [0.15, 0.15, 0.7]].map((w) => [0, 1].map((k) => w[0] * m.UV[v[0] * 2 + k] + w[1] * m.UV[v[1] * 2 + k] + w[2] * m.UV[v[2] * 2 + k])), md = (im) => uv.map(([a, b]) => lee(im, a, b)).reduce((s, x) => s.map((y, k) => y + x[k] / 4), [0, 0, 0]); if (tex) { const q = md(tex); c = c.map((x, k) => x * q[k]); } if (te) { const q = md(te); e = e.map((x, k) => x * q[k]); } }
      col.push(c); emi.push(e); }
  }
  return { m: { P: Float64Array.from(P), T: Int32Array.from(T), R: Int32Array.from(R) }, nombres, col: conColor ? col : null, emi, J, W };
}

// ───────────────────────────── Armas ─────────────────────────────
/**
 * Arma: `receta` = { id, tipo, nombre?, era?, accion?, largo?, giro?, voltear?, cortes?, piezas?, triangulos?, alisar?, estado? }.
 * Devuelve { entrada (ficha del manifest), glb, informe, vista (para la hoja de revisión) }.
 */
export function importarArma(glb, receta, imgs = null) {
  const { tipo } = receta, hand = Z.corta(tipo), avisos = [...glb.avisos], t0 = Date.now(); if (!Z.LARGO[tipo]) throw new Error(`tipo de arma desconocido «${tipo}»: usa ${Object.keys(Z.LARGO).join(", ")}`);
  const j = juntar(glb, imgs), triOrig = j.m.T.length / 3; let m = j.m; const colSeg = j.col ? j.nombres.map((_, s) => { let a = 0; const c = [0, 0, 0]; for (let t = 0; t < triOrig; t++) if (m.R[t] === s) { const w = areaT(m, t); a += w; for (let k = 0; k < 3; k++) c[k] += j.col[t][k] * w; } return c.map((x) => x / (a || 1)); }) : null;
  const L0 = (() => { const b = M.cajaDe(m.P, m.T); return Math.max(...b.hi.map((h, i) => h - b.lo[i])); })();
  m = M.soldar(m, L0 * 2.5e-5, true);
  // Accesorios que se tiran («fuera») antes de medir nada
  const pedido = j.nombres.map((n) => { const q = receta.piezas?.[n]; if (q !== undefined) { if (!ROLES[q] && !ORDEN.includes(q) && q !== "cortar") throw new Error(`pieza «${q}» desconocida para «${n}»: usa ${Object.keys(ROLES).join(", ")} o cortar`); return ROLES[q] ?? q; } return porNombre(n); });
  for (const n of Object.keys(receta.piezas ?? {})) if (!j.nombres.includes(n)) throw new Error(`la receta nombra la pieza «${n}», que no está en el GLB (hay: ${j.nombres.join(", ")})`);
  if (pedido.includes("fuera")) m = M.compactar(M.quedarse(m, (t) => pedido[m.R[t]] !== "fuera"));
  const or = Z.orientar(m, receta); if (or.conf < 0.35) avisos.push("no está claro hacia dónde apunta: comprueba la hoja y, si va al revés, usa --voltear boca o --voltear arriba");
  const factor = receta.largo ? Math.min(1.15, Math.max(0.87, receta.largo / Z.LARGO[tipo])) : 1, enc = Z.encuadrar(m, tipo, factor), L = Z.LARGO[tipo] * factor;
  { const q = M.sinMotas(m, L * 0.006); m = M.compactar(q.m); if (q.quitadas) avisos.push(`${q.quitadas} motas sueltas quitadas`); } const vueltas = M.enderezar(m); if (vueltas) avisos.push(`${vueltas} trozos venían del revés (corregidos)`);
  // Piezas que se corren (cañones que asoman demasiado) o se enderezan (cañones que la foto dio torcidos): { nodo: [dx, dy, pendiente] }
  for (const [n, [dx = 0, dy = 0, k = 0]] of Object.entries(receta.mover ?? {})) { const s = j.nombres.indexOf(n); if (s < 0) throw new Error(`«mover» nombra la pieza «${n}», que no está en el GLB (hay: ${j.nombres.join(", ")})`); const V = new Set(); for (let t = 0; t < m.R.length; t++) if (m.R[t] === s) for (let c = 0; c < 3; c++) V.add(m.T[t * 3 + c]); let x0 = Infinity; for (const v of V) x0 = Math.min(x0, m.P[v * 3]); for (const v of V) { m.P[v * 3 + 1] += dy - k * (m.P[v * 3] - x0); m.P[v * 3] += dx; } }
  // Anchura (Tripo la inventa a partir de una foto de lado): { nodo o «todo»: factor }
  if (receta.ancho) { const F = j.nombres.map((n) => receta.ancho[n] ?? receta.ancho.todo ?? 1), V = new Map(); for (const n of Object.keys(receta.ancho)) if (n !== "todo" && !j.nombres.includes(n)) throw new Error(`«ancho» nombra la pieza «${n}», que no está en el GLB`); for (let t = 0; t < m.R.length; t++) for (let c = 0; c < 3; c++) if (!V.has(m.T[t * 3 + c])) V.set(m.T[t * 3 + c], F[m.R[t]]); for (const [v, f] of V) m.P[v * 3 + 2] *= f; }
  // Tubo que pasa por dentro de la bomba (Tripo no lo hace: al bombear quedaría un hueco): [x0, x1, y, radio]
  if (receta.tubo) { const [x0, x1, y, R] = receta.tubo, g = nuevo(), o = m.P.length / 3; torno(g, [[x0, 0], [x0, R], [x1, R], [x1, 0]], y, 0, [1, 1, 1], { lados: 20, anima: false }); const P = new Float64Array(m.P.length + g.P.length); P.set(m.P); P.set(g.P, m.P.length); m = M.soldar({ P, T: Int32Array.from([...m.T, ...g.idx.map((v) => v + o)]), R: Int32Array.from([...m.R, ...g.idx.filter((_, i) => i % 3 === 0).map(() => j.nombres.length)]) }, 1e-6, true); j.nombres.push("tubo"); pedido.push("front"); }
  // Bomba: va con el guardamanos, pero el juego la mueve; se guarda su caja para separarla allí (`src/game/bomba.ts`)
  let bomba = null; { const B = new Set(j.nombres.map((n, s) => (receta.piezas?.[n] === "bomba" ? s : -1))), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let t = 0; t < m.R.length; t++) if (B.has(m.R[t])) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) { const v = m.P[m.T[t * 3 + c] * 3 + k]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); } if (hi[0] > lo[0]) bomba = { lo: lo.map((v) => r4(v - 0.0012)), hi: hi.map((v) => r4(v + 0.0012)) }; }
  // Accesorios (silenciadores, frenos…): se separan ya a escala y no forman parte del arma
  const accesorios = pedido.flatMap((q, s) => (q === "accesorio" ? [{ nodo: j.nombres[s], ...accesorioDe(M.quedarse(m, (t) => m.R[t] === s)) }] : [])); if (accesorios.length) m = M.compactar(M.quedarse(m, (t) => pedido[m.R[t]] !== "accesorio"));
  if (receta.boca) { m = ponerBoca(m, receta.boca, j.nombres.length); j.nombres.push("boca"); pedido.push("front"); }
  // Miras y otros salientes que se cortan a ras (y en metros): arrancarlos enteros deja un hueco en esquina que se tapa en cuña
  for (const [n, y] of Object.entries(receta.recortes ?? {})) { const s = j.nombres.indexOf(n); if (s < 0) throw new Error(`el recorte nombra la pieza «${n}», que no está en el GLB (hay: ${j.nombres.join(", ")})`); const q = M.partir(m, 1, y); m = M.compactar(M.quedarse(q, (t) => q.R[t] !== s || centro(q, t)[1] < y)); }
  const referencia = { P: m.P.slice(), T: m.T.slice() }, ancho = M.cajaDe(m.P, m.T); if (ancho.hi[2] - ancho.lo[2] > L * (hand ? 0.35 : 0.24)) avisos.push(`muy gruesa (${((ancho.hi[2] - ancho.lo[2]) * 100).toFixed(1)} cm): ¿lleva manos, correa o accesorios?`);
  // Superficie: primero a un tamaño manejable, luego fuera la ondulación y caras planas de verdad
  if (m.T.length / 3 > 170000) m = M.reducir(m, 170000); const al = receta.alisar ?? 1, e = Math.min(1, L / 0.9);
  if (al > 0) { const g = al * Math.max(0.35, e); M.alisar(m, { pasadas: Math.max(2, Math.round(6 * al)), vertices: 10, tope: 0.0006 * g }); for (const f of [1, 0.7]) { M.aplanar(m, { grados: 8, desvio: 0.0007 * g * f, area: 0.0001 * e * e, tope: 0.0011 * g * f, canto: 0.0008 * g * f }); m = M.soldar(m, 2e-5, true); } }
  // Reparto en piezas
  const cortes = Z.buscarCortes(m, tipo); for (const a of cortes.avisos) avisos.push(a); delete cortes.avisos; for (const [k, v] of Object.entries(receta.cortes ?? {})) cortes[k] = v && typeof v === "object" ? { ...(cortes[k] ?? {}), ...v } : v;
  { const { cargador: c, empunadura: g } = cortes, cm = (v) => (v * 100).toFixed(0); // (cortes poco creíbles: que se miren en la hoja)
    if (c && c.x1 - c.x0 > L * (hand ? 0.5 : 0.26)) avisos.push(`CORTE DUDOSO: el cargador ocupa ${cm(c.x1 - c.x0)} cm de largo; mira la regla de la hoja y dalo con --corte cargador=x0,x1,y`);
    if (g && g.x1 - g.x0 > L * (hand ? 0.75 : 0.3)) avisos.push(`CORTE DUDOSO: la empuñadura ocupa ${cm(g.x1 - g.x0)} cm de largo; mira la regla de la hoja y dala con --corte empunadura=x0,x1,y`);
    if (c && g && !hand && Math.min(c.x1, g.x1) - Math.max(c.x0, g.x0) > 0.35 * (c.x1 - c.x0)) avisos.push("CORTE DUDOSO: cargador y empuñadura se pisan; corrige uno de los dos con --corte"); }
  const nS = j.nombres.length, A = Array.from({ length: nS }, () => ({})), S = new Float64Array(nS); for (let t = 0; t < m.T.length / 3; t++) { const [x, y] = centro(m, t), r = Z.piezaEn(cortes, tipo, x, y), a = areaT(m, t); A[m.R[t]][r] = (A[m.R[t]][r] ?? 0) + a; S[m.R[t]] += a; }
  const mayor = A.map((a, s) => Object.entries(a).sort((x, y) => y[1] - x[1])[0]?.[0] ?? null), suelta = nS > 1, rolSeg = j.nombres.map((_, s) => { if (!S[s]) return "fuera"; if (pedido[s] === "cortar") return null; if (pedido[s]) return pedido[s]; if (!suelta) return null; // null = se corta por zonas
    const resto = Object.entries(A[s]).filter(([r]) => r !== mayor[s]).sort((x, y) => y[1] - x[1])[0]; return resto && resto[1] / S[s] > 0.25 && !mayor.some((r, k) => k !== s && r === resto[0]) && S[s] > 0.12 * S.reduce((x, y) => x + y, 0) ? null : mayor[s]; });
  // Corredera de pistola (corte horizontal): las piezas enteras del cajón que quedan por encima van con ella; las que cruzan, se parten
  if (cortes.corredera) { const c = cortes.corredera, G = rolSeg.map(() => ({ y: 0, a: 0, x0: 9, y0: 9 })); for (let t = 0; t < m.T.length / 3; t++) { const [, y] = centro(m, t), a = areaT(m, t), g = G[m.R[t]]; g.y += y * a; g.a += a; for (let k = 0; k < 3; k++) { const v = m.T[t * 3 + k] * 3; g.x0 = Math.min(g.x0, m.P[v]); g.y0 = Math.min(g.y0, m.P[v + 1]); } }
    rolSeg.forEach((r, s) => { const g = G[s]; if ((r !== "receiver" && r !== "front") || !g.a) return; if (g.y / g.a > c.y && g.x0 > c.x0 - 0.002) rolSeg[s] = g.y0 < c.y - 0.006 ? null : "front"; else if (g.x0 <= c.x0 - 0.002) rolSeg[s] = "receiver"; }); cortes.guardamanos = null; }
  if (rolSeg.some((r) => r === null)) { const cortar = rolSeg.map((r) => r === null); let q = M.quedarse(m, (t) => cortar[m.R[t]]); const queda = M.quedarse(m, (t) => !cortar[m.R[t]]); for (const [c, v] of Z.planos(cortes)) q = M.partir(q, c, v); const o = queda.P.length / 3; const P = new Float64Array(queda.P.length + q.P.length); P.set(queda.P); P.set(q.P, queda.P.length); m = { P, T: Int32Array.from([...queda.T, ...q.T.map((v) => v + o)]), R: Int32Array.from([...queda.R, ...q.R]) }; }
  const R0 = m.R; m.R = Int32Array.from(R0, (s, t) => { let r = rolSeg[s]; if (r === null) { const [x, y] = centro(m, t); r = Z.piezaEn(cortes, tipo, x, y); } return ORDEN.indexOf(r); }); m = M.quedarse(m, (t) => m.R[t] >= 0);
  // Lista de piezas del archivo, para la receta
  const segmentos = j.nombres.map((n, s) => ({ nodo: n, pieza: rolSeg[s] === null ? "(cortada)" : rolSeg[s], area: S[s] })).sort((a, b) => b.area - a.area);
  m = M.soldar(m, 2e-5, true); const tapas = M.tapar(m, { max: receta.tapar ?? Infinity }); m = M.soldar(m, 2e-5, true);
  const fina = { P: m.P.slice(), T: m.T.slice(), R: m.R.slice() }; // (de aquí sale el sombreado de la reducida)
  // Triángulos: lo que pida el error (0,25 mm), entre un suelo y un techo
  const techo = receta.triangulos ?? (hand ? 9000 : 12000); m = M.reducir(m, Math.min(techo, hand ? 3500 : 5000), { error: 0.0002 * Math.max(0.35, e) }); if (m.T.length / 3 > techo) m = M.reducir(m, techo);
  // (lo que va dentro del pozo se estrecha un poco: si no, asoma por las paredes del cajón)
  if (cortes.cargador && !hand) { const K = new Set(); for (let t = 0; t < m.R.length; t++) if (m.R[t] === 4) for (let c = 0; c < 3; c++) K.add(m.T[t * 3 + c]); for (const v of K) { const d = m.P[v * 3 + 1] - cortes.cargador.y; if (d > 0.001) m.P[v * 3 + 2] *= 1 - 0.1 * Math.min(1, d / 0.004); } }
  const presentes = ORDEN.filter((_, i) => m.R.includes(i)); if (!presentes.includes("receiver")) throw new Error("ninguna pieza ha quedado como cajón: revisa los cortes de la receta");
  const ps = presentes.map((role) => { const i = ORDEN.indexOf(role), q = M.quedarse(m, (t) => m.R[t] === i); return { role, P: sopa(q) }; });
  // (en las pistolas Tripo solo separa la base del cargador: se le pone el cuerpo que va dentro de la empuñadura)
  if (tipo === "pistol" && presentes.includes("magazine") && presentes.includes("grip")) { const c = ps.find((p) => p.role === "magazine"), a = M.cajaDe(c.P), b = M.cajaDe(ps.find((p) => p.role === "grip").P); if (a.hi[1] - a.lo[1] < 0.35 * (b.hi[1] - b.lo[1])) c.P = [...c.P, ...cargadorPistola(ps.find((p) => p.role === "grip").P, a.hi[1] - 0.002, [a.lo[0] + 0.001, a.hi[0] - 0.001])]; }
  if (tipo === "pistol" && !presentes.includes("magazine") && presentes.includes("grip")) { const g = ps.find((p) => p.role === "grip"); ps.push({ role: "magazine", P: cargadorPistola(g.P) }); avisos.push("el cargador va dentro de la empuñadura y no venía suelto: se ha fabricado uno"); }
  else if (!presentes.includes("magazine")) avisos.push(tipo === "revolver" ? "sin tambor suelto: en un revólver hay que separarlo en Tripo" : "no se ha encontrado cargador: si lo tiene, dalo en «cortes» o «piezas»; sin él no se le podrán cambiar piezas");
  if (!presentes.includes("grip") && !hand) avisos.push("sin empuñadura suelta (normal en culatas de una pieza)");
  for (const p of ps) { const i = ORDEN.indexOf(p.role); p.N = presentes.includes(p.role) && al < 0.2 ? M.normalesArea(p.P) : presentes.includes(p.role) ? M.normalesDe(M.quedarse(fina, (t) => fina.R[t] === i), p.P, 0.0032 * Math.max(0.35, e)) : normales(p.P, 38); p.idx = Array.from({ length: p.P.length / 3 }, (_, i) => i); }
  sombra(ps).forEach((d, i) => { ps[i].C = { d, k: 3 }; });
  const madera = colSeg ? presentes.filter((r) => { const L = segmentos.filter((s) => s.pieza === r); return L.length && L.every((s) => esMadera(colSeg[j.nombres.indexOf(s.nodo)])); }) : [], madReceta = (receta.madera ?? []).map((r) => ROLES[r] ?? r), wood = [...new Set([...madera, ...madReceta])];
  for (const p of ps) p.mat = { name: { receiver: "cuerpo", stock: "culata", front: "guardamanos_canon", grip: "empunadura", magazine: "cargador", scope: "mira" }[p.role], pbrMetallicRoughness: { baseColorFactor: wood.includes(p.role) ? [0.18, 0.09, 0.04, 1] : [0.05, 0.055, 0.06, 1], metallicFactor: wood.includes(p.role) ? 0 : 0.5, roughnessFactor: 0.6 } };
  const entrada = { ...ficha(ps, { ...receta, wood, corredera: cortes.corredera }), ...(bomba ? { bomba } : {}) }, des = M.desviacion(referencia, { P: Float64Array.from(ps.filter((p) => p.role !== "magazine" || presentes.includes("magazine")).flatMap((p) => p.P)) });
  const abierto = ps.map((p) => { const q = M.soldar({ P: Float64Array.from(p.P), T: Int32Array.from(p.idx), R: null }, 2e-5); return [p.role, M.abiertos(q.T)]; });
  for (const [r, a] of abierto) if (a > 0.05) avisos.push(`${NOMBRE[r]}: ${Math.round(a * 100)} % de los cantos quedan abiertos (en Tripo, completa las piezas después de separarlas)`);
  if (des.p95 > L * 0.004) avisos.push(`la forma se ha separado del original hasta ${(des.p95 * 1000).toFixed(1)} mm: sube --triangulos o baja --alisar`);
  return { entrada, glb: build(ps), accesorios, cortes, vista: { referencia: sopa(referencia), piezas: ps.map((p) => ({ role: p.role, P: p.P, N: p.N, C: p.C.d })) },
    informe: { id: receta.id, tipo, triangulos: [triOrig, entrada.triangles], piezas: Object.fromEntries(ps.map((p) => [p.role, p.P.length / 9])), segmentos: segmentos.map(({ nodo, pieza }) => ({ nodo, pieza })), orientacion: { notas: or.notas, confianza: +or.conf.toFixed(2) }, desviacionMm: { media: +(des.media * 1000).toFixed(2), p95: +(des.p95 * 1000).toFixed(2), max: +(des.max * 1000).toFixed(2) }, tapas, escala: enc.k, avisos, ms: Date.now() - t0 } };
}
const esMadera = (c) => { const [r, g, b] = c.map((x) => x ** (1 / 2.2)); return r > g * 1.12 && g > b * 1.08 && r - b > 0.12 && r > 0.18 && r < 0.75; };

/** Boca torneada: `R` radio de fuera, `r` del ánima, `sale` lo que asoma de más, `y` altura del eje (si no, el centro de la punta). Quita lo que hubiera dentro de `R` y deja corona biselada y ánima hueca de 3 cm. */
export function ponerBoca(m, { R, r, sale = 0, y = null, x = null }, etiqueta) {
  let xm = x ?? -Infinity; if (x === null) for (let i = 0; i < m.P.length; i += 3) if (y === null || Math.hypot(m.P[i + 1] - y, m.P[i + 2]) < R * 1.6) xm = Math.max(xm, m.P[i]);
  if (y === null) { let lo = Infinity, hi = -Infinity; for (let i = 0; i < m.P.length; i += 3) if (m.P[i] > xm - 0.004 && m.P[i] <= xm + 1e-6) { lo = Math.min(lo, m.P[i + 1]); hi = Math.max(hi, m.P[i + 1]); } y = (lo + hi) / 2; }
  const F = 0.03, dentro = (v) => m.P[v * 3] > xm - F && Math.hypot(m.P[v * 3 + 1] - y, m.P[v * 3 + 2]) < R * 0.985, q = sale > 0 ? m : M.compactar(M.quedarse(m, (t) => !(dentro(m.T[t * 3]) && dentro(m.T[t * 3 + 1]) && dentro(m.T[t * 3 + 2])))), g = nuevo(), f = xm + sale + 0.0004, c = Math.min(0.0012, (R - r) * 0.35), a = sale > 0.1 ? [[xm - 0.012, R], [xm + sale * 0.34, R], [xm + sale * 0.34 + 0.001, R * 1.24], [xm + sale * 0.34 + 0.015, R * 1.24], [xm + sale * 0.34 + 0.016, R * 0.88], [f - 0.017, R * 0.88], [f - 0.016, R]] : sale > 0.03 ? [[xm - 0.012, R * 0.84], [f - 0.019, R * 0.84], [f - 0.018, R]] : [[xm - F, R]];
  torno(g, [...a, [f - c, R], [f, R - c], [f, r + c], [f - c, r], [f - F, r], [f - F - 0.0001, 0]], y, 0, [1, 1, 1], { lados: 28, anima: false });
  const o = q.P.length / 3, P = new Float64Array(q.P.length + g.P.length); P.set(q.P); P.set(g.P, q.P.length); return M.soldar({ P, T: Int32Array.from([...q.T, ...g.idx.map((v) => v + o)]), R: Int32Array.from([...q.R, ...g.idx.filter((_, i) => i % 3 === 0).map(() => etiqueta)]) }, 1e-6, true);
}

/** Accesorio de boca suelto: eje en el origen, la rosca en x = 0 y la boca hacia +X. */
function accesorioDe(m0) {
  let m = M.compactar(m0); M.enderezar(m); m = M.soldar(m, 2e-5); M.tapar(m, {}); m = M.reducir(m, 2400, { error: 0.0002 }); if (m.T.length / 3 > 3000) m = M.reducir(m, 3000);
  const b = M.cajaDe(m.P, m.T), c = [b.lo[0], (b.lo[1] + b.hi[1]) / 2, (b.lo[2] + b.hi[2]) / 2], P = sopa(m).map((v, i) => v - c[i % 3]), p = { role: "accesorio", P, N: M.normalesArea(P), idx: Array.from({ length: P.length / 3 }, (_, i) => i), mat: { name: "accesorio", pbrMetallicRoughness: { baseColorFactor: [0.05, 0.055, 0.06, 1], metallicFactor: 0.5, roughnessFactor: 0.6 } } };
  sombra([p]).forEach((d) => { p.C = { d, k: 3 }; }); return { glb: build([p]), largo: b.hi[0] - b.lo[0], alto: b.hi[1] - b.lo[1], triangulos: P.length / 9 };
}

/** Cargador de pistola: cuerpo dentro de la empuñadura, siguiendo su inclinación, y base que asoma por debajo. */
function cargadorPistola(G, desde = null, tope = null) {
  const b = M.cajaDe(G), H = b.hi[1] - b.lo[1], corte = (y) => { let lo = 9, hi = -9, zl = 9, zh = -9; for (let i = 0; i < G.length; i += 9) for (let k = 0; k < 3; k++) { const a = i + k * 3, c = i + ((k + 1) % 3) * 3; if (G[a + 1] > y === G[c + 1] > y) continue; const f = (y - G[a + 1]) / (G[c + 1] - G[a + 1]), x = G[a] + f * (G[c] - G[a]), z = G[a + 2] + f * (G[c + 2] - G[a + 2]); lo = Math.min(lo, x); hi = Math.max(hi, x); zl = Math.min(zl, z); zh = Math.max(zh, z); } return { lo, hi, z: Math.min(-zl, zh) }; };
  const y0 = b.lo[1] + H * 0.12, y1 = b.lo[1] + H * 0.36, A = corte(y0), B = corte(y1), k = ((B.lo + B.hi) / 2 - (A.lo + A.hi) / 2) / (y1 - y0), w = Math.min(A.hi - A.lo, B.hi - B.lo) * 0.66, z = Math.min(A.z, B.z) * 0.62, cx = (y) => (A.lo + A.hi) / 2 + k * (y - y0), yt = b.lo[1] + H * 0.82, yb = desde ?? b.lo[1] - 0.001, W = (A.hi - A.lo) * 0.92;
  const base = [[cx(yb) - W / 2, yb - 0.006], [cx(yb) + W / 2 - 0.0015, yb - 0.006], [cx(yb) + W / 2, yb - 0.0045], [cx(yb) + W / 2, yb + 0.0015], [cx(yb) - W / 2, yb + 0.0015]];
  if (![w, z, k].every(Number.isFinite) || w <= 0 || w > H || z <= 0 || Math.abs(k) > 1.5) throw new Error("la empuñadura no está entera (¿solo las cachas?): parte la pieza del armazón con --pieza nodo=cortar");
  if (desde !== null) return prisma([[Math.max(cx(yb) - w / 2, tope?.[0] ?? -9), yb], [Math.min(cx(yb) + w / 2, tope?.[1] ?? 9), yb], [cx(yt) + w / 2, yt], [cx(yt) - w / 2, yt]], [], z);
  return [...prisma([[cx(yb) - w / 2, yb], [cx(yb) + w / 2, yb], [cx(yt) + w / 2, yt], [cx(yt) - w / 2, yt]], [], z), ...prisma(base, [], A.z * 0.8)];
}

/** Ficha del manifest con el mismo contrato que las armas de `raw/kit39` (juntas, conectores, anclas, cajas y siluetas). */
export function ficha(ps, r) {
  const hand = Z.corta(r.tipo), de = (role) => ps.find((p) => p.role === role), caja = (role) => { const p = de(role); return p ? M.cajaDe(p.P) : null; }, v4 = (a) => a.map(r4), B = Object.fromEntries(ps.map((p) => [p.role, M.cajaDe(p.P)])), rec = B.receiver, fr = B.front ?? rec, todo = M.cajaDe(ps.flatMap((p) => p.P));
  const cara = (role, x, d) => { let lo = 9, hi = -9; for (const p of ps) if (p.role === role) for (let i = 0; i < p.P.length; i += 3) if (Math.abs(p.P[i] - x) < d) { lo = Math.min(lo, p.P[i + 1]); hi = Math.max(hi, p.P[i + 1]); } return hi > lo ? [lo, hi] : null; };
  // Boca: el agujero de delante; se mide la punta del guardamanos
  const punta = cara(B.front ? "front" : "receiver", fr.hi[0], (todo.hi[0] - todo.lo[0]) * 0.012) ?? [fr.lo[1], fr.hi[1]], yb = r4((punta[0] + punta[1]) / 2), dia = Math.max(0.004, Math.min(punta[1] - punta[0], hand ? 0.02 : 0.034));
  // Raíl: la altura más repetida de la parte de arriba del cajón
  const P = de("receiver").P, n = 14, x0 = rec.lo[0] + (rec.hi[0] - rec.lo[0]) * 0.15, x1 = rec.lo[0] + (rec.hi[0] - rec.lo[0]) * 0.85, pr = profile([{ P, idx: Array.from({ length: P.length / 3 }, (_, i) => i) }], n), tops = pr.top.slice(2, -2).filter(Number.isFinite).sort((a, b) => a - b), yr = tops[Math.floor(tops.length * 0.4)] ?? rec.hi[1], xm = (rec.lo[0] + rec.hi[0]) / 2;
  const sockets = { muzzle: { pos: [r4(fr.hi[0]), yb, 0], diameter: r4(dia), type: "barrel_thread" } }, mag = B.magazine; if (mag) sockets.magazine = { pos: v4([(mag.lo[0] + mag.hi[0]) / 2, mag.hi[1], 0]), size: v4([mag.hi[0] - mag.lo[0], mag.hi[1] - mag.lo[1]]), type: "mag_well" };
  const sc = B.scope; if (sc) sockets.optic = { pos: v4([(sc.lo[0] + sc.hi[0]) / 2, sc.lo[1], 0]), size: v4([sc.hi[0] - sc.lo[0], sc.hi[1] - sc.lo[1]]), type: "optic_mount" };
  sockets.top = { pos: v4([xm, rec.hi[1], 0]), type: "top_surface" }; sockets.rail = { pos: v4([(x0 + x1) / 2, yr, 0]), length: r4(x1 - x0), type: "rail_top" };
  const xBajo = fr.lo[0] + (fr.hi[0] - fr.lo[0]) * 0.35, yBajo = cara(B.front ? "front" : "receiver", xBajo, 0.02)?.[0] ?? fr.lo[1], xFr = fr.lo[0] + (fr.hi[0] - fr.lo[0]) * 0.3, yFr = cara(B.front ? "front" : "receiver", xFr, 0.02)?.[1] ?? yr;
  const anchors = { boca: [r4(fr.hi[0]), yb, 0], ...(mag ? { pozo_cargador: v4([(mag.lo[0] + mag.hi[0]) / 2, mag.hi[1], 0]) } : {}), "raíl_superior": v4([xm, yr, 0]), linea_mira: v4([xm, Math.max(yr, rec.hi[1]), 0]), "raíl_inferior": v4([xBajo, yBajo, 0]), "raíl_frontal": v4([xFr, yFr, 0]) };
  const st = B.stock, gb = B.grip, junta = (x, role, def, type) => { const c = cara(role, x, (todo.hi[0] - todo.lo[0]) * 0.012) ?? def; return { pos: v4([x, (c[0] + c[1]) / 2, 0]), size: [r4(c[1] - c[0]), 0], type }; };
  const rear = st && !hand ? junta(st.hi[0], "stock", [st.lo[1], st.hi[1]], "stock_mount") : { pos: [r4(todo.lo[0]), 0, 0], size: [0, 0], type: "stock_mount" }, front = B.front && r.corredera ? { pos: v4([fr.lo[0], r.corredera.y, 0]), size: [r4(fr.hi[1] - r.corredera.y), 0], type: "handguard_mount" } : B.front ? junta(fr.lo[0], "front", [fr.lo[1], fr.hi[1]], "handguard_mount") : { pos: v4([fr.hi[0], yb, 0]), size: [0, 0], type: "handguard_mount" }, grip = gb ? { pos: v4([(gb.lo[0] + gb.hi[0]) / 2, gb.hi[1], 0]), size: [r4(gb.hi[0] - gb.lo[0]), 0], type: "grip_mount" } : { pos: front.pos, size: [0, 0], type: "grip_mount" };
  const F = (p) => ({ P: p.P, idx: Array.from({ length: p.P.length / 3 }, (_, i) => i) });
  return { id: r.id, type: r.tipo, parts: ps.map((p) => ({ role: p.role, node: p.role, source: r.id })), sockets, bounds: { min: v4(todo.lo), max: v4(todo.hi) }, partBounds: Object.fromEntries(ps.map((p) => [p.role, { min: v4(B[p.role].lo), max: v4(B[p.role].hi) }])), wood: r.wood ?? [], profiles: Object.fromEntries(ps.map((p) => [p.role, profile([F(p)])])), triangles: ps.reduce((a, p) => a + p.P.length / 9, 0), pack: "kit39", ...(r.accion ? { action: r.accion } : {}), anchors, joints: r.juntas ?? { rear, front, grip, stockFace: rear, frontFace: front, gripFace: grip },
    ...(B.front ? { modular: true } : {}), ...(gb ? {} : { noGrip: true }), ...(st && !hand ? {} : { noStock: true }), approved: ps.map((p) => p.role).filter((x) => x !== "receiver"), ...(r.estado === "aprobada" ? {} : { excluded: "importada, pendiente de aprobar" }), file: `kit39/${r.id}.glb`, label: r.nombre ?? r.id, ...(r.era ? { era: r.era } : {}), ...(r.con_corredera && B.front ? { corredera: true } : {}), ...(sc ? { ownSight: { kind: "reddot", zoom: 1, lens: v4([(sc.lo[0] + sc.hi[0]) / 2, (sc.lo[1] + sc.hi[1]) / 2]) } } : {}), ...(r.pozo ? { pozo: r.pozo } : {}), ...(r.clase ? { clase: r.clase } : {}), origen: "importada" };
}

// ───────────────────────────── Color ─────────────────────────────
/** Agrupa los colores por triángulo en `k` tonos planos (como los modelos propios), sin motas sueltas. */
export function paleta(m, col, k) {
  const n = m.T.length / 3, a = Float64Array.from({ length: n }, (_, t) => areaT(m, t)), Q = col.map((c) => { const g = c.map((x) => Math.max(0, x) ** (1 / 2.2)), l = 0.3 * g[0] + 0.59 * g[1] + 0.11 * g[2]; return [l, (g[0] - l) * 1.6, (g[2] - l) * 1.6]; }), D = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  const C = [Q[a.indexOf(Math.max(...a.slice(0, 5000)))].slice()], d = Float64Array.from(Q, (q) => D(q, C[0])); while (C.length < k) { let w = 0, s = -1; for (let t = 0; t < n; t++) { const x = d[t] * Math.sqrt(a[t]); if (x > s) { s = x; w = t; } } if (d[w] < 0.0025) break; C.push(Q[w].slice()); for (let t = 0; t < n; t++) d[t] = Math.min(d[t], D(Q[t], C.at(-1))); }
  const G = new Int32Array(n); for (let it = 0; it < 12; it++) { const S = C.map(() => [0, 0, 0, 0]); for (let t = 0; t < n; t++) { let b = 0, bd = Infinity; C.forEach((c, i) => { const x = D(Q[t], c); if (x < bd) { bd = x; b = i; } }); G[t] = b; const s = S[b]; for (let c = 0; c < 3; c++) s[c] += Q[t][c] * a[t]; s[3] += a[t]; } S.forEach((s, i) => { if (s[3]) C[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); }
  // (los colores vivos —visor, testigos, franjas— son pequeños a propósito: se respetan con mucha menos superficie)
  const viv = C.map(([, x, y]) => Math.hypot(x, y) > 0.28); limpiarManchas(m, G, a, viv.map((v) => (v ? 0.0003 : k <= 5 ? 0.0025 : 0.0012)));
  const real = C.map(() => [0, 0, 0, 0]); for (let t = 0; t < n; t++) { const r = real[G[t]]; for (let c = 0; c < 3; c++) r[c] += col[t][c] * a[t]; r[3] += a[t]; }
  return { G, colores: real.map((r) => (r[3] ? [r[0] / r[3], r[1] / r[3], r[2] / r[3]] : [0.5, 0.5, 0.5])) };
}
/** Manchas pequeñas de una etiqueta (menos de `min` de la superficie total): pasan a la etiqueta que las rodea. `a` = área de cada triángulo. */
export function limpiarManchas(m, G, a, min) { // `min`: número, o uno por etiqueta
  const mn = (g) => (typeof min === "number" ? min : min[g]);
  const n = G.length, nb = M.vecinos(m.T), tot = a.reduce((x, y) => x + y, 0);
  for (let it = 0; it < 8; it++) {
    const V = new Int32Array(n).fill(-1), Q = []; // zonas seguidas de la misma etiqueta
    for (let s = 0; s < n; s++) { if (V[s] >= 0) continue; const L = [s], id = Q.length; V[s] = id; let ar = 0; for (let i = 0; i < L.length; i++) { const t = L[i]; ar += a[t]; for (let e = 0; e < 3; e++) { const u = nb[t * 3 + e]; if (u >= 0 && V[u] < 0 && G[u] === G[t]) { V[u] = id; L.push(u); } } } Q.push({ L, ar }); }
    // cada mancha pasa a una vecina MAYOR que ella: si valiera cualquiera, una mota acabaría comiéndose la pieza entera
    const cambia = []; Q.forEach((q, id) => { if (q.ar >= tot * mn(G[q.L[0]])) return; const ve = new Map(); for (const t of q.L) for (let e = 0; e < 3; e++) { const u = nb[t * 3 + e]; if (u >= 0 && V[u] !== id && Q[V[u]].ar > q.ar) ve.set(V[u], (ve.get(V[u]) ?? 0) + 1); } if (ve.size) cambia.push([q.L, G[Q[[...ve].sort((x, y) => y[1] - x[1])[0][0]].L[0]]]); });
    if (!cambia.length) break; for (const [L, g] of cambia) for (const t of L) G[t] = g;
  }
}
const hsv = (c) => { const g = c.map((x) => Math.max(0, x) ** (1 / 2.2)), a = Math.max(...g), b = Math.min(...g); return { v: a, s: a ? (a - b) / a : 0 }; };
/** Lleva el color por triángulo de la malla original a otra ya soldada o cortada: el triángulo original más cercano. */
function pasarColor(deP, deT, valores, m) { const g = (() => { const b = M.cajaDe(deP, deT); return Math.max(...b.hi.map((h, i) => h - b.lo[i])) / 90; })(), H = new Map(), K = (x) => x.map((v) => Math.floor(v / g)).join(), src = { P: deP, T: deT }; for (let t = 0; t < deT.length / 3; t++) { const c = centro(src, t), k = K(c); (H.get(k) ?? H.set(k, []).get(k)).push([c, t]); }
  return Array.from({ length: m.T.length / 3 }, (_, t) => { const c = centro(m, t), q = c.map((v) => Math.floor(v / g)); let b = Infinity, r = 0; for (let e = 1; e < 6 && b === Infinity; e++) for (let x = -e; x <= e; x++) for (let y = -e; y <= e; y++) for (let z = -e; z <= e; z++) for (const [p, i] of H.get([q[0] + x, q[1] + y, q[2] + z].join()) ?? []) { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < b) { b = d; r = i; } } return valores[r]; }); }

// ───────────────────────────── Personajes ─────────────────────────────
const SEG = ["pelvis", "mov_torso", "mov_cabeza", "mov_brazo_izq", "mov_antebrazo_izq", "mov_muslo_izq", "mov_espinilla_izq", "mov_brazo_der", "mov_antebrazo_der", "mov_muslo_der", "mov_espinilla_der"];
/** Segmento del juego que le toca a un hueso por su nombre (Tripo, Mixamo, Unity y Unreal). Los dedos van con el antebrazo. */
export function segmentoDe(nombre) {
  const n = nombre.replace(/^.*[:|]/, ""), s = n.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase(), lado = /(^|[_.\-\s])(l|left|izq)([_.\-\s\d]|$)/.test(s) || /^left/.test(s) ? "izq" : /(^|[_.\-\s])(r|right|der)([_.\-\s\d]|$)/.test(s) || /^right/.test(s) ? "der" : null;
  if (/fore_?arm|lower_?arm|elbow|hand|finger|thumb|index|middle|ring|pinky|wrist/.test(s)) return ["mov_antebrazo", lado]; if (/clavicle|collar|shoulder/.test(s) && !/upper/.test(s)) return ["mov_torso", null]; if (/arm/.test(s)) return ["mov_brazo", lado];
  if (/thigh|up_?leg|upper_?leg/.test(s)) return ["mov_muslo", lado]; if (/calf|shin|leg|knee|foot|toe|ankle|ball/.test(s)) return ["mov_espinilla", lado]; if (/head|neck|jaw|eye|face|hair/.test(s)) return ["mov_cabeza", null]; if (/spine|chest|waist|torso|breast/.test(s)) return ["mov_torso", null]; if (/hip|pelvis|root/.test(s)) return ["pelvis", null]; return null;
}
/** Humanoide con esqueleto → las 11 piezas del juego sobre su pivote, brazos caídos y ranuras de color `mat_*`. */
export function importarHumanoide(glb, receta, imgs = null) {
  if (!glb.huesos.size) throw new Error("el personaje no trae esqueleto: en Tripo hay que pulsar «Auto Rig» (humanoide) antes de exportar el GLB; con los huesos se sabe dónde cortar brazos y piernas");
  const avisos = [...glb.avisos], j = juntar(glb, imgs), H = [...glb.huesos.values()], V3 = THREE.Vector3; let { m } = j; const triOrig = m.T.length / 3;
  const pos = new Map(H.map((h) => [h.nodo, new V3(...h.pos)])), seg = new Map(), sube = (h) => { let q = h; while (q) { const s = segmentoDe(q.name); if (s) return s; q = glb.huesos.get(q.padre); } return ["pelvis", null]; };
  const crudo = new Map(H.map((h) => [h.nodo, sube(h)])), prim = (base, l) => H.find((h) => { const s = segmentoDe(h.name); return s && s[0] === base && (!l || s[1] === l); }); const bI = prim("mov_brazo", "izq"), bD = prim("mov_brazo", "der"); if (!bI || !bD) throw new Error("no reconozco los huesos de los brazos: " + H.map((h) => h.name).slice(0, 40).join(", "));
  // Ejes: +Y arriba, +Z el lado derecho del personaje, +X al frente
  const cab = prim("mov_cabeza"), pel = prim("pelvis") ?? prim("mov_torso"), up = pos.get(cab.nodo).clone().sub(pos.get(pel.nodo)), Y = [new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1)].map((e) => e.multiplyScalar(Math.sign(up.dot(e)) || 1)).sort((a, b) => up.dot(b) - up.dot(a))[0], der = pos.get(bD.nodo).clone().sub(pos.get(bI.nodo)); der.addScaledVector(Y, -der.dot(Y)).normalize();
  const X = new V3().crossVectors(Y, der), RM = new THREE.Matrix4().makeBasis(X, Y, der).transpose(); Z.girar(m, RM); for (const p of pos.values()) p.applyMatrix4(RM);
  const c = M.cajaDe(m.P, m.T), alto = receta.alto ?? 1.8, k = alto / (c.hi[1] - c.lo[1]), pp = pos.get(pel.nodo), T = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-pp.x, -c.lo[1], -pp.z)); Z.girar(m, T); for (const p of pos.values()) p.applyMatrix4(T);
  for (const [n, [b, l]] of crudo) seg.set(n, /brazo|muslo|espinilla/.test(b) ? `${b}_${l ?? (pos.get(n).z < 0 ? "izq" : "der")}` : b); const bone = (s) => { const L = H.filter((h) => { const q = segmentoDe(h.name); return q && seg.get(h.nodo) === s; }); return L.length ? pos.get(L[0].nodo) : null; }; // (el primero de la cadena)
  const piv = { mov_torso: bone("mov_torso"), mov_cabeza: bone("mov_cabeza") }; for (const l of ["izq", "der"]) for (const b of ["brazo", "antebrazo", "muslo", "espinilla"]) { piv[`mov_${b}_${l}`] = bone(`mov_${b}_${l}`); if (!piv[`mov_${b}_${l}`]) throw new Error(`falta el hueso de ${b} ${l} (huesos: ${H.map((h) => h.name).slice(0, 40).join(", ")})`); }
  // Brazos caídos: 12° por fuera de la vertical, el antebrazo casi recto (como los soldados del juego)
  const nV = m.P.length / 3, pesos = Array.from({ length: nV }, (_, i) => { const w = new Float64Array(SEG.length); const J = j.J[i], W = j.W[i]; if (J) for (let q = 0; q < 4; q++) { if (W[q] > 0) w[SEG.indexOf(seg.get(J[q]) ?? "pelvis")] += W[q]; } else w[0] = 1; const s = w.reduce((a, b) => a + b, 0) || 1; return w.map((x) => x / s); }), Mx = SEG.map(() => new THREE.Matrix4()), girado = {};
  for (const l of ["izq", "der"]) { const s = l === "der" ? 1 : -1, h = piv[`mov_brazo_${l}`].clone(), e0 = piv[`mov_antebrazo_${l}`].clone(), mano = (() => { const q = H.filter((x) => /hand|wrist/i.test(x.name) && seg.get(x.nodo) === `mov_antebrazo_${l}`)[0]; return q ? pos.get(q.nodo).clone() : e0.clone().add(e0.clone().sub(h)); })(), gira = (o, a, g) => { const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), g.clone().normalize()); return new THREE.Matrix4().makeTranslation(o.x, o.y, o.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z)); };
    const a0 = Math.acos(Math.min(1, Math.max(-1, e0.clone().sub(h).normalize().dot(new V3(0, -1, 0))))) * 57.3, M1 = a0 > 25 ? gira(h, e0.clone().sub(h), new V3(0.02, -Math.cos(0.21), s * Math.sin(0.21))) : new THREE.Matrix4(), e1 = e0.clone().applyMatrix4(M1), m1 = mano.clone().applyMatrix4(M1), a1 = Math.acos(Math.min(1, Math.max(-1, m1.clone().sub(e1).normalize().dot(new V3(0, -1, 0))))) * 57.3, M2 = a1 > 25 ? gira(e1, m1.clone().sub(e1), new V3(0.1, -1, s * 0.03)).multiply(M1) : M1.clone();
    Mx[SEG.indexOf(`mov_brazo_${l}`)] = M1; Mx[SEG.indexOf(`mov_antebrazo_${l}`)] = M2; piv[`mov_antebrazo_${l}`] = e1; girado[l] = Math.round(a0); }
  const v = new V3(), r = new V3(); for (let i = 0; i < nV; i++) { if (![3, 4, 7, 8].some((q) => pesos[i][q] > 0)) continue; r.set(0, 0, 0); for (let q = 0; q < SEG.length; q++) if (pesos[i][q] > 0) r.addScaledVector(v.fromArray(m.P, i * 3).applyMatrix4(Mx[q]), pesos[i][q]); r.toArray(m.P, i * 3); }
  // Reparto por hueso dominante, con un manguito metido hacia dentro en la pieza de al lado para que no se abra al doblar
  const NT = m.T.length / 3, dom = new Int32Array(NT), Pn = Array.from(m.P), T2 = [], R2 = [], orig = []; const pad = { mov_cabeza: "mov_torso", mov_torso: "pelvis" }; for (const l of ["izq", "der"]) Object.assign(pad, { [`mov_brazo_${l}`]: "mov_torso", [`mov_antebrazo_${l}`]: `mov_brazo_${l}`, [`mov_muslo_${l}`]: "pelvis", [`mov_espinilla_${l}`]: `mov_muslo_${l}` });
  const Nv = new Float64Array(m.P.length); for (let t = 0; t < NT; t++) { const q = [0, 1, 2].map((c2) => new V3().fromArray(m.P, m.T[t * 3 + c2] * 3)), n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); for (let c2 = 0; c2 < 3; c2++) { const i = m.T[t * 3 + c2] * 3; Nv[i] += n.x; Nv[i + 1] += n.y; Nv[i + 2] += n.z; } }
  const PT = Array.from({ length: NT }, (_, t) => { const w = new Float64Array(SEG.length); for (let c2 = 0; c2 < 3; c2++) pesos[m.T[t * 3 + c2]].forEach((x, q) => { w[q] += x / 3; }); let b = 0; w.forEach((x, q) => { if (x > w[b]) b = q; }); dom[t] = b; return w; });
  { const q = M.soldar({ P: m.P, T: m.T, R: Int32Array.from({ length: NT }, (_, t) => t) }, 1e-5), D = Int32Array.from(q.R, (t) => dom[t]); limpiarManchas(q, D, Float64Array.from({ length: D.length }, (_, t) => areaT(q, t)), 0.004); q.R.forEach((t, k) => { dom[t] = D[k]; }); } // (parches sueltos de otro hueso)
  for (let t = 0; t < NT; t++) { const w = PT[t], b = dom[t]; T2.push(m.T[t * 3], m.T[t * 3 + 1], m.T[t * 3 + 2]); R2.push(b); orig.push(t); w.forEach((x, q) => { if (q !== b && x > 0.12 && pad[SEG[q]] === SEG[b]) { for (let c2 = 0; c2 < 3; c2++) { const i = m.T[t * 3 + c2], l = Math.hypot(Nv[i * 3], Nv[i * 3 + 1], Nv[i * 3 + 2]) || 1, d = 0.006 * Math.min(1, (0.5 - Math.min(0.5, pesos[i][q])) * 5 + 0.15); T2.push(Pn.length / 3); Pn.push(m.P[i * 3] - (Nv[i * 3] / l) * d, m.P[i * 3 + 1] - (Nv[i * 3 + 1] / l) * d, m.P[i * 3 + 2] - (Nv[i * 3 + 2] / l) * d); } R2.push(q); orig.push(t); } }); }
  const antes = { P: Float64Array.from(Pn), T: Int32Array.from(T2) }, col0 = orig.map((t) => j.col?.[t] ?? [0.3, 0.32, 0.35]), emi0 = orig.map((t) => j.emi[t]); m = M.soldar({ P: antes.P, T: antes.T, R: Int32Array.from(R2) }, 1.5e-4, true);
  const meta = receta.triangulos ?? 4000; { const q = M.sinMotas(m, 0.008); m = M.compactar(q.m); } if (m.T.length / 3 > 60000) m = M.reducir(m, 60000);
  M.tapar(m, { plano: 0.6 }); m = M.soldar(m, 1.5e-4, true);
  // Color: cinco tonos → las ranuras que el juego recolorea por tipo de enemigo
  const col = j.col ? pasarColor(antes.P, antes.T, col0, m) : Array.from({ length: m.T.length / 3 }, () => [0.3, 0.32, 0.35]), emi = pasarColor(antes.P, antes.T, emi0, m); let { G, colores } = paleta(m, col, 5); const ranura = ranuras(m, G, colores, emi, avisos);
  const K = colores.length, R3 = m.R; m.R = Int32Array.from(R3, (s, t) => s * K + G[t]); if (m.T.length / 3 > meta) m = M.reducir(m, meta, { borde: 25 }); if (m.T.length / 3 > meta) m = M.reducir(m, meta, { borde: 2 });
  const nodos = SEG.map((name, s) => { const o = name === "pelvis" ? null : piv[name].toArray().map(r4), prims = new Map(); const pz = sopa(m, (t) => Math.floor(m.R[t] / K) === s), N = normales(pz, 48); let i = 0; for (let t = 0; t < m.R.length; t++) { if (Math.floor(m.R[t] / K) !== s) continue; const g = ranura[m.R[t] % K], q = prims.get(g.name) ?? prims.set(g.name, { P: [], N: [], mat: g }).get(g.name); for (let c2 = 0; c2 < 9; c2++) { q.P.push(pz[i * 9 + c2]); q.N.push(N[i * 9 + c2]); } i++; } return { name, pos: o ?? undefined, prims: [...prims.values()] }; });
  const vac = nodos.filter((n) => !n.prims.length).map((n) => n.name); if (vac.length) avisos.push("piezas vacías: " + vac.join(", ")); const tris = m.T.length / 3; if (tris > 4000) avisos.push(`${tris} triángulos: por encima del tope de 4.000 de un soldado`); { const b = M.cajaDe(m.P, m.T); if (b.hi[2] - b.lo[2] > alto * 0.62) avisos.push(`muy ancho con los brazos bajados (${(b.hi[2] - b.lo[2]).toFixed(2)} m): ¿lleva un arma o algo en las manos?`); }
  return { glb: escribirGLB(nodos.filter((n) => n.prims.length)), nodos, vista: { referencia: sopa(juntar(glb, null).m), refCol: j.col, piezas: nodos.map((n) => ({ role: n.name, P: n.prims.flatMap((p) => p.P), N: n.prims.flatMap((p) => p.N), col: n.prims.flatMap((p) => Array.from({ length: p.P.length / 3 }, () => p.mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3)).flat()) })) }, informe: { id: receta.id, tipo: "humanoide", triangulos: [triOrig, tris], piezas: Object.fromEntries(nodos.map((n) => [n.name, n.prims.reduce((a, p) => a + p.P.length / 9, 0)])), alto, brazos: `estaban a ${girado.izq}°/${girado.der}° de la vertical`, ranuras: ranura.map((x) => x.name), avisos } };
}
/** Reparte los tonos entre `mat_visor`, `mat_acento`, `mat_oscuro`, `mat_chaleco` y `mat_traje`. */
function ranuras(m, G, colores, emi, avisos) {
  const K = colores.length, A = Array.from({ length: K }, () => ({ a: 0, torso: 0, emi: 0, cab: 0 })); for (let t = 0; t < G.length; t++) { const a = areaT(m, t), q = A[G[t]]; q.a += a; if (m.R[t] === 1) q.torso += a; if (m.R[t] === 2) q.cab += a; q.emi += a * Math.max(...emi[t]); } const tot = A.reduce((s, q) => s + q.a, 0) || 1, nom = Array(K).fill(null), orden = [...colores.keys()].filter((i) => A[i].a > 0), H = colores.map(hsv);
  const brilla = orden.filter((i) => A[i].emi / A[i].a > 0.08 || (H[i].s > 0.55 && H[i].v > 0.7 && A[i].a / tot < 0.04 && A[i].cab / A[i].a > 0.4)).sort((x, y) => A[y].emi - A[x].emi)[0]; if (brilla !== undefined) nom[brilla] = "mat_visor"; const queda = () => orden.filter((i) => !nom[i]);
  const ac = queda().filter((i) => H[i].s > 0.45 && H[i].v > 0.35 && A[i].a / tot < 0.2).sort((x, y) => H[y].s * H[y].v - H[x].s * H[x].v)[0]; if (ac !== undefined) nom[ac] = "mat_acento"; const os = queda().sort((x, y) => H[x].v - H[y].v)[0]; if (os !== undefined && queda().length > 1) nom[os] = "mat_oscuro"; const ch = queda().sort((x, y) => A[y].torso / A[y].a - A[x].torso / A[x].a)[0]; if (ch !== undefined && queda().length > 1) nom[ch] = "mat_chaleco"; for (const i of queda()) nom[i] = "mat_traje";
  if (!nom.includes("mat_visor")) avisos.push("no se distingue un visor luminoso: pide en la imagen un visor de color vivo que brille"); return colores.map((c, i) => ({ name: nom[i] ?? "mat_traje", pbrMetallicRoughness: { baseColorFactor: [...c.map((x) => Math.min(1, x)), 1], metallicFactor: 0.15, roughnessFactor: 0.7 }, ...(nom[i] === "mat_visor" ? { emissiveFactor: c.map((x) => Math.min(1, x)), extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2 } } } : {}) }));
}

// ───────────────────────────── Robots y objetos ─────────────────────────────
/** Tonos de serie para `--tono`: color lineal, metal y rugosidad (los mismos grises que el resto del equipo). `luz` brilla. */
export const TONOS = { negro: [[0.012, 0.013, 0.015], 0.1, 0.75], goma: [[0.008, 0.008, 0.009], 0, 0.92], traje: [[0.034, 0.036, 0.038], 0, 0.95], cuero: [[0.05, 0.034, 0.022], 0.05, 0.7], placa: [[0.052, 0.058, 0.066], 0.45, 0.52], placa_clara: [[0.13, 0.14, 0.15], 0.5, 0.45], metal: [[0.3, 0.31, 0.32], 0.9, 0.35], pavon: [[0.03, 0.032, 0.036], 0.85, 0.4], coyote: [[0.17, 0.12, 0.07], 0, 0.9], oliva: [[0.05, 0.06, 0.03], 0.1, 0.8], naranja: [[0.54, 0.12, 0.013], 0.1, 0.6], laton: [[0.45, 0.28, 0.09], 0.9, 0.35], cobre: [[0.42, 0.16, 0.07], 0.9, 0.4], cristal: [[0.01, 0.014, 0.018], 0.6, 0.08], visor: [[0.02, 0.03, 0.035], 0.7, 0.12], tipo: [[0.11, 0.13, 0.08], 0.15, 0.62], testigo: [[0.54, 0.12, 0.013], 0, 0.5, 1.6], luz: [[0.5, 0.8, 1], 0, 0.4, 2],
  // (robots: chapa de dos tonos, acero gastado y luces por tipo; el nombre con «luz» o «lente» es el que hace que el juego las avive)
  arena: [[0.2, 0.17, 0.125], 0.3, 0.6], gris: [[0.095, 0.1, 0.105], 0.45, 0.5], acero: [[0.17, 0.175, 0.18], 0.85, 0.42], amarillo: [[0.5, 0.27, 0.03], 0.15, 0.6], rojo: [[0.12, 0.026, 0.018], 0.25, 0.6], blanco: [[0.42, 0.43, 0.42], 0.15, 0.55], verde: [[0.05, 0.2, 0.1], 0.2, 0.55], lente: [[0.015, 0.03, 0.045], 0.4, 0.08],
  luz_roja: [[1, 0.025, 0.012], 0, 0.4, 2.4], luz_cian: [[0.12, 0.72, 1], 0, 0.4, 2], luz_ambar: [[1, 0.42, 0.06], 0, 0.4, 2], luz_verde: [[0.15, 1, 0.45], 0, 0.4, 2], energia: [[0.2, 0.6, 0.95], 0, 0.1, 0.35, 0.16] };
const materialTono = (n) => { const [c, me, ro, e, alfa] = TONOS[n]; return { name: n, ...(alfa ? { alphaMode: "BLEND", doubleSided: true } : {}), pbrMetallicRoughness: { baseColorFactor: [...c, alfa ?? 1], metallicFactor: me, roughnessFactor: ro }, ...(e ? { emissiveFactor: c.map((x) => Math.min(1, x)), extensions: { KHR_materials_emissive_strength: { emissiveStrength: e } } } : {}) }; };
/** Sombra de los rincones, por vértice: rayos cortos por una rejilla de la malla fina. Devuelve un gris por vértice (como `COLOR_0`). */
export function rincones(m, P, N, T, { celdas = 110, alcance = 0.1, fuerza = 0.75 } = {}) {
  const g = T / celdas, H = new Set(), K = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, F = (v) => Math.floor(v / g);
  for (let t = 0; t < m.T.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => m.T[t + k] * 3), n = Math.max(1, Math.ceil(Math.max(...[0, 1, 2].map((k) => Math.max(Math.abs(m.P[a + k] - m.P[b + k]), Math.abs(m.P[a + k] - m.P[c + k])))) / g)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; H.add(K(...[0, 1, 2].map((k) => F(m.P[a + k] * w + m.P[b + k] * u + m.P[c + k] * v)))); } }
  const D = Array.from({ length: 32 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 32, r = Math.sqrt(1 - y * y), f = i * 2.399963; return [Math.cos(f) * r, y, Math.sin(f) * r]; }), pasos = Math.ceil((T * alcance) / g), memo = new Map(), C = new Array(P.length);
  for (let i = 0; i < P.length; i += 3) { const k = [P[i], P[i + 1], P[i + 2]].map((v) => Math.round(v / T * 2e4)).join() + [N[i], N[i + 1], N[i + 2]].map((v) => Math.round(v * 6)).join(); let o = memo.get(k);
    if (o === undefined) { let s = 0, w = 0; for (const d of D) { const c = d[0] * N[i] + d[1] * N[i + 1] + d[2] * N[i + 2]; if (c < 0.12) continue; w += c; for (let q = 0; q < pasos; q++) { const e = g * (q + 0.6); if (H.has(K(F(P[i] + N[i] * g * 1.6 + d[0] * e), F(P[i + 1] + N[i + 1] * g * 1.6 + d[1] * e), F(P[i + 2] + N[i + 2] * g * 1.6 + d[2] * e)))) { s += c * (1 - q / pasos); break; } } } memo.set(k, (o = 1 - fuerza * Math.min(1, w ? s / w : 0))); }
    C[i] = C[i + 1] = C[i + 2] = o; }
  return C;
}
/** Hélice de tres palas (36 triángulos), con paso y grosor, centrada en su eje Y. */
function helice(o, R, mat) {
  const P = [], N = [], C = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), h = R * 0.022, Q = [];
    for (const [r, w, g] of [[0.08, 0.05, 1.5], [1, 0.045, 0.35]]) for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const x = r * R, z = u * w * R, y = v * h * g - u * h * 1.6 * g; Q.push([x * c - z * s, y, x * s + z * c]); }
    for (const [A, B, D, E] of [[0, 4, 5, 1], [2, 6, 7, 3], [1, 5, 6, 2], [3, 7, 4, 0], [4, 7, 6, 5], [0, 1, 2, 3]]) for (const T3 of [[A, B, D], [A, D, E]]) {
      const [p, q, r] = T3.map((k) => Q[k]), e = q.map((v, k) => v - p[k]), f = r.map((v, k) => v - p[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], L = Math.hypot(...n) || 1;
      for (const v of [p, q, r]) { P.push(...v.map((w, k) => w + o[k])); N.push(...n.map((k) => k / L)); C.push(1, 1, 1); }
    }
  }
  return { P, N, C, mat };
}
/** Objeto o robot sin esqueleto: una malla por pieza, colores planos y origen en el suelo. `moviles` = { mov_pata_1: ["tripo_part_3"] }. */
export function importarObjeto(glb, receta, imgs = null) {
  const avisos = [...glb.avisos], j = juntar(glb, imgs), triOrig = j.m.T.length / 3, rob = receta.tipo === "robot", meta = receta.triangulos ?? (receta.tipo === "jefe" ? 6000 : rob ? 3500 : 3000); let m = j.m; const nT = (x) => (/^\d+$/.test(x) ? `tripo_part_${x}` : x), tono = new Map();
  // Material por malla del archivo (Tripo sin textura llega en gris): { placa: ["0", "4"], visor: ["7"], cortar: ["8"] }
  for (const [k, L] of Object.entries(receta.tonos ?? {})) { if (!TONOS[k] && k !== "cortar") throw new Error(`tono «${k}» desconocido: usa ${Object.keys(TONOS).join(", ")} o cortar`); for (const x of L) { if (!j.nombres.includes(nT(x))) throw new Error(`la receta nombra «${nT(x)}», que no está en el GLB`); tono.set(nT(x), k); } }
  if (tono.size) { const def = receta.tono_resto ?? "placa", fuera = j.nombres.map((n) => tono.get(n) === "cortar"); if (fuera.some(Boolean)) m = M.compactar(M.quedarse(m, (t) => !fuera[m.R[t]])); for (const n of j.nombres) if (!tono.has(n)) tono.set(n, def); }
  if (receta.giro) Z.orientar(m, receta); const b = M.cajaDe(m.P, m.T), dim = b.hi.map((h, i) => h - b.lo[i]), k = receta.alto ? receta.alto / dim[1] : receta.largo ? receta.largo / Math.max(dim[0], dim[2]) : 1; if (!receta.alto && !receta.largo) avisos.push(`sin --alto: se deja la escala del archivo (${dim.map((x) => x.toFixed(2)).join(" × ")} m)`);
  Z.girar(m, new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-(b.lo[0] + b.hi[0]) / 2, receta.origen === "centro" ? -(b.lo[1] + b.hi[1]) / 2 : -b.lo[1], -(b.lo[2] + b.hi[2]) / 2)));
  if (receta.montaje) m = montar(m, j.nombres, tono, receta.montaje, receta.tono_resto ?? "placa"); // (separar, copiar en espejo y recolocar piezas: montaje.mjs)
  const T = Math.max(...dim) * k, antes = { P: m.P.slice(), T: m.T.slice() }, mov = new Map(); for (const [n, L] of Object.entries(receta.moviles ?? {})) for (const s0 of L) { const s = nT(s0); if (!j.nombres.includes(s)) throw new Error(`la receta nombra «${s}», que no está en el GLB (hay: ${j.nombres.join(", ")})`); mov.set(s, n); } const nom = j.nombres.map((n) => mov.get(n) ?? (receta.nombres?.[n] ?? receta.nombres?.[n.replace("tripo_part_", "")] ?? (tono.size ? "cuerpo" : n))), unicos = [...new Set(nom)], idN = nom.map((n) => unicos.indexOf(n)); const usados = [...new Set([...tono.values()].filter((x) => x !== "cortar"))], NU = Math.max(1, usados.length); m.R = m.R.map((s) => idN[s] * NU + (tono.size ? usados.indexOf(tono.get(j.nombres[s])) : 0));
  m = M.soldar(m, T * 4e-5, true); m = M.compactar(M.sinMotas(m, T * 0.006).m); M.enderezar(m); if (m.T.length / 3 > 90000) m = M.reducir(m, 90000); const fina = tono.size ? { P: m.P.slice(), T: m.T.slice(), R: m.R.slice() } : null, al = receta.alisar ?? 0.7; if (al > 0) { M.alisar(m, { pasadas: Math.round(8 * al), tope: T * 0.0014 * al }); M.aplanar(m, { desvio: T * 0.0014 * al, area: (T * 0.014) ** 2, tope: T * 0.0018 * al }); } if (unicos.length > 1 && !tono.size) M.tapar(m, { plano: 0.5 });
  if (rob && tono.size && receta.interior !== true) { const v = visibles(m, (t) => Math.floor(m.R[t] / NU)); m = v.m; if (v.oculto > 0.02) avisos.push(`${Math.round(v.oculto * 100)} % de la superficie no se ve desde fuera: quitada antes de reducir`); }
  const col = j.col ? pasarColor(antes.P, antes.T, j.col, m) : Array.from({ length: m.T.length / 3 }, () => [0.35, 0.36, 0.38]), emi = receta.montaje ? Array.from({ length: m.T.length / 3 }, () => [0, 0, 0]) : pasarColor(antes.P, antes.T, j.emi, m), { G, colores } = tono.size ? { G: m.R.map((r) => r % NU), colores: usados.map((n) => TONOS[n][0]) } : paleta(m, col, receta.colores ?? 7), K = colores.length, br = colores.map(() => [0, 0]); for (let t = 0; t < G.length; t++) { const a = areaT(m, t); br[G[t]][0] += a * Math.max(...emi[t]); br[G[t]][1] += a; }
  m.R = Int32Array.from(m.R, (s, t) => Math.floor(s / NU) * K + G[t]); const pz = unicos.map((n) => (/^mov_rotor/.test(n) ? 60 : /^mov_rueda/.test(n) ? 4 : 1)), peso = rob && pz.some((x) => x > 1) ? (r) => pz[Math.floor(r / K)] : null; // (palas finas y ruedas: serían lo primero en deformarse)
  for (const borde of [25, 2]) if (m.T.length / 3 > meta) m = M.reducir(m, meta, { borde, peso });
  const mats = tono.size ? usados.map(materialTono) : colores.map((c, i) => { const e = br[i][1] && br[i][0] / br[i][1] > 0.08; return { name: `mat_${e ? "luz" : "tono"}_${i + 1}`, pbrMetallicRoughness: { baseColorFactor: [...c.map((x) => Math.min(1, x)), 1], metallicFactor: 0.25, roughnessFactor: 0.65 }, ...(e ? { emissiveFactor: c.map((x) => Math.min(1, x)), extensions: { KHR_materials_emissive_strength: { emissiveStrength: 2 } } } : {}) }; });
  const nodos = unicos.map((name, s) => { const pz = sopa(m, (t) => Math.floor(m.R[t] / K) === s), N = fina ? M.normalesDe(M.quedarse(fina, (t) => Math.floor(fina.R[t] / NU) === s), pz, T * 0.012, 50) : normales(pz, 40), oc = fina ? rincones(fina, pz, N, T) : null, prims = new Map(); let i = 0; for (let t = 0; t < m.R.length; t++) { if (Math.floor(m.R[t] / K) !== s) continue; const g = m.R[t] % K, q = prims.get(g) ?? prims.set(g, { P: [], N: [], ...(oc ? { C: [] } : {}), mat: mats[g] }).get(g); for (let c = 0; c < 9; c++) { q.P.push(pz[i * 9 + c]); q.N.push(N[i * 9 + c]); if (oc) q.C.push(oc[i * 9 + c]); } i++; } return { name, prims: [...prims.values()], pz }; });
  // Pivote de lo que se mueve: el centro de donde toca al resto del cuerpo
  for (const n of nodos) if (/^mov_/.test(n.name) && n.pz.length) { const o = receta.pivotes?.[n.name] ?? (() => { const S = nodos.filter((q) => q !== n && !/^mov_/.test(q.name)).flatMap((q) => q.pz), g = T * 0.03, H = new Set(); for (let i = 0; i < S.length; i += 3) for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let d = -1; d < 2; d++) H.add([Math.floor(S[i] / g) + a, Math.floor(S[i + 1] / g) + c, Math.floor(S[i + 2] / g) + d].join()); const L = []; for (let i = 0; i < n.pz.length; i += 3) if (H.has([0, 1, 2].map((a) => Math.floor(n.pz[i + a] / g)).join())) L.push([n.pz[i], n.pz[i + 1], n.pz[i + 2]]); const q = M.cajaDe(L.length ? L.flat() : n.pz); if (!L.length) avisos.push(`${n.name} no toca el cuerpo: el pivote queda en su centro; dalo en «pivotes»`); return q.lo.map((x, i) => (x + q.hi[i]) / 2); })(); n.pos = o.map(r4); }
  // Luces, lentes y núcleos hechos a medida: van al nodo que se diga (nuevo o de los de arriba)
  for (const q of receta.primitivas ?? []) { const pr = primitiva(q, materialTono(q.tono ?? "luz")), n = nodos.find((x) => x.name === q.nodo); if (n) { const y = n.prims.find((x) => x.mat.name === pr.mat.name); if (y) { y.P.push(...pr.P); y.N.push(...pr.N); y.C?.push(...pr.C); } else n.prims.push(pr); } else nodos.push({ name: q.nodo, pos: receta.pivotes?.[q.nodo] ?? q.pos, pz: [], prims: [pr] }); }
  // Hélices de código que giran encima de las fijas del modelo: { mov_rotor_l: [x, y, z, radio] } en metros
  for (const [name, [x, y, z, R]] of Object.entries(receta.helices ?? {})) nodos.push({ name, pos: [x, y, z], pz: [], prims: [helice([x, y, z], R, mats[Math.max(0, usados.indexOf("negro"))])] });
  const tris = m.T.length / 3 + Object.keys(receta.helices ?? {}).length * 36; return { glb: escribirGLB(nodos.filter((n) => n.prims.length).map(({ name, pos, prims }) => ({ name, pos, prims })), undefined, { compacto: !!tono.size }), nodos, vista: { referencia: sopa(antes), refCol: j.col, piezas: nodos.map((n) => ({ role: n.name, P: n.prims.flatMap((p) => p.P), N: n.prims.flatMap((p) => p.N), col: n.prims.flatMap((p) => Array.from({ length: p.P.length / 3 }, () => p.mat.pbrMetallicRoughness.baseColorFactor.slice(0, 3)).flat()) })) }, informe: { id: receta.id, tipo: receta.tipo, triangulos: [triOrig, tris], piezas: Object.fromEntries(nodos.map((n) => [n.name, n.pz.length / 9])), segmentos: j.nombres.map((n, i) => ({ nodo: n, pieza: nom[i] })), colores: K, avisos } };
}
