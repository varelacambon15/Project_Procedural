// Cambios de fondo en un modelo antes de pulirlo: la pieza pasa a ser otra y se corrigen a la vez sus datos del manifest.
import { boxOf, profile, r4 } from "../glb-piezas.mjs";
import { cargadorCinta } from "./cinta.mjs";
import { caja, lado, prisma, redondo, trozos } from "./rehacer.mjs";

/** Pozos compatibles: las armas del mismo grupo se prestan el cargador aunque sean de tipo distinto. */
export const POZO = {
  fusil: ["x-k-pioneer-4", "x-k-laker-7", "x-k-laker-8k", "x-p3-m4a4", "x-p4-lvoa-c", "x-p5-lpm4", "x-p4-sr25", "x-k-helvet-5", "x-k-shryke-b"],
  ak: ["x-k-volkov-30", "x-k-volkov-u", "x-k-karhu-62", "x-ak12"],
};
const sopa = (p) => p.idx.flatMap((i) => [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]]);
const malla = (P) => ({ P, idx: Array.from({ length: P.length / 3 }, (_, i) => i), N: null, C: null });

/** Raíl de dientes de x0 a x1: base desde y0 y dientes hasta y1. */
const riel = (x0, x1, y0, y1) => {
  const O = [...prisma([[x0, y0], [x1, y0], [x1, y1 - 0.0045], [x1 - 0.003, y1 - 0.0032], [x0 + 0.003, y1 - 0.0032], [x0, y1 - 0.0045]], [], 0.0082)], n = Math.floor((x1 - x0 - 0.008) / 0.0102), m = (x0 + x1 - (n - 1) * 0.0102 - 0.0056) / 2;
  for (let i = 0; i < n; i++) { const a = m + i * 0.0102; O.push(...prisma([[a, y1 - 0.006], [a + 0.0056, y1 - 0.006], [a + 0.0056, y1 - 0.0007], [a + 0.0049, y1], [a + 0.0007, y1], [a, y1 - 0.0007]], [], 0.0106)); }
  return O;
};

/** Vainas de las cintas a la vista (`finish.ts` lo reconoce por el nombre). */
const LATON = { name: "laton_cinta", pbrMetallicRoughness: { baseColorFactor: [0.27, 0.15, 0.04, 1], metallicFactor: 0.5, roughnessFactor: 0.5 } };
export function adaptar(w, ps) {
  { const m = ps.filter((p) => p.role === "magazine"), C = m.length ? cargadorCinta(w.id, m.flatMap(sopa)) : null; if (C) { let puesta = false; ps = ps.flatMap((p) => (p.role !== "magazine" ? [p] : puesta ? [] : ((puesta = true), [{ ...p, ...malla(C.O) }, { ...p, mat: LATON, ...malla(C.V) }]))); } }
  for (const [k, l] of Object.entries(POZO)) if (l.includes(w.id)) w.pozo = k;
  // Trozos del cargador que venían en la malla del cajón (nervaduras de la KARHU-62, lomo del tambor de la AA-12): al poner otro
  // cargador se quedaban en el aire. Los de la KARHU se quitan (su cargador se talla de nuevo) y el otro pasa al cargador.
  const suelto = w.id === "x-k-karhu-62" ? (b) => (b.lo[0] > 0.016 && b.lo[1] < 0.022 && b.s[2] < 0.006) || (b.lo[0] < 0 && b.hi[0] < 0.016 && b.lo[0] > -0.014 && b.lo[1] < -0.013) /* paleta con dos púas */ : w.id === "w-aa12" ? (b) => b.lo[1] < -0.15 && b.s[2] < 0.025 && b.s[1] > 0.1 : null;
  if (suelto) {
    const q = ps.find((p) => p.role === "receiver"), S = trozos(q.idx.flatMap((i) => [q.P[i * 3], q.P[i * 3 + 1], q.P[i * 3 + 2]])), fuera = S.filter((t) => suelto(caja(t))), P = S.filter((t) => !suelto(caja(t))).flat(), m = ps.find((p) => p.role === "magazine");
    const M = m.idx.flatMap((i) => [m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]]).concat(w.id === "w-aa12" ? fuera.flat() : []);
    if (w.id === "x-k-karhu-62") { // retén del cargador liso, donde acaba el guardamonte, y el gatillo que le faltaba
      P.push(...prisma(redondo([[-0.011, 0.038], [0.004, 0.038], [0.002, 0.004], [-0.001, -0.016], [-0.009, -0.018], [-0.012, -0.01], [-0.0085, 0.004]], 0.002), [], 0.0062));
      P.push(...prisma(redondo([[-0.05, 0.04], [-0.038, 0.04], [-0.0375, 0.024], [-0.033, 0.009], [-0.028, 0.003], [-0.033, 0.0015], [-0.04, 0.008], [-0.045, 0.022]], 0.0015), [], 0.0032));
    }
    return ps.map((p) => (p === q ? { ...q, ...malla(P) } : p === m ? { ...m, ...malla(w.id === "x-k-karhu-62" ? trozos(M).sort((a, b) => b.length - a.length)[0] : M) } : p));
  }
  // MG-338: la empuñadura arrastraba la placa de abajo del cajón y trozos del guardamonte, que asomaban por detrás al prestarla.
  if (w.id === "x-p5-mg338") {
    const g = ps.find((p) => p.role === "grip"), q = ps.find((p) => p.role === "receiver"), S = trozos(sopa(g)).sort((a, b) => b.length - a.length), J = { pos: [-0.314, -0.0148, 0], size: [0.0605, 0], type: "grip_mount" };
    w.joints.grip = structuredClone(J); w.joints.gripFace = structuredClone(J); const b = caja(S[0]); w.partBounds.grip = { min: b.lo.map(r4), max: b.hi.map(r4) }; const G = { ...g, ...malla(S[0]) }; w.profiles.grip = profile([G]);
    return ps.map((p) => (p === g ? G : p === q ? { ...q, ...malla(sopa(q).concat(S.slice(1).flat())) } : p));
  }
  // KRAIT: la empuñadura era un ladrillo inclinado hacia la boca, con un aro cuadrado hasta el talón. Una de tamaño y caída normales
  // (la talla `rehacer`), guardamanos fino hasta el talón y gatillo curvo.
  if (w.id === "x-k-mauler-b") return ps.map((p) => {
    if (p.role !== "grip") return p; const U = (...q) => redondo(q, 0.0035);
    const mango = prisma(redondo([[-0.153, 0.02], [-0.1555, -0.01], [-0.1505, -0.028], [-0.1545, -0.056], [-0.169, -0.0875], [-0.1665, -0.0945], [-0.1255, -0.0945], [-0.12, -0.0885], [-0.1135, -0.06], [-0.1085, -0.032], [-0.1055, -0.012], [-0.1055, 0.02]], 0.004), [], 0.0148);
// (guardamanos entero, del cajón al talón, como en los bullpup de verdad: protege los dedos y conserva la silueta de la KRAIT)
    const aro = prisma(U([-0.13, -0.0865], [-0.127, -0.0935], [-0.074, -0.0975], [-0.0605, -0.0925], [-0.0535, -0.0795], [-0.0475, -0.045], [-0.0435, -0.02], [-0.0435, -0.004], [-0.116, -0.004]), [U([-0.1085, -0.0165], [-0.1125, -0.0415], [-0.1185, -0.0715], [-0.1215, -0.0865], [-0.0765, -0.0895], [-0.0665, -0.0865], [-0.0605, -0.0775], [-0.0545, -0.044], [-0.0505, -0.0205], [-0.0505, -0.0165])], 0.0062);
    const gat = prisma(redondo([[-0.0915, -0.008], [-0.0785, -0.008], [-0.0772, -0.0175], [-0.0732, -0.0285], [-0.0675, -0.0365], [-0.0715, -0.0388], [-0.0795, -0.0335], [-0.0855, -0.0245]], 0.0014), [], 0.0036);
    return { ...p, ...malla([...mango, ...aro, ...gat]) };
  });
  // MGP7: entre el bloque del gatillo y el pozo del cargador se veía a través del arma
  if (w.id === "x-mgp7") return ps.map((p) => (p.role === "receiver" ? { ...p, ...malla(sopa(p).concat(prisma([[-0.04, 0.008], [0.02, 0.008], [0.028, 0.024], [0.028, 0.043], [-0.04, 0.043]], [], 0.0125))) } : p));
  // G36 (FALKE-36 y G36C): fuera el asa de transporte; raíl bajo en su sitio, donde se monta cualquier mira
  if (w.id === "x-k-falke-36" || w.id === "x-p4-g36c") {
    const F = w.id === "x-k-falke-36", y = F ? 0.0895 : 0.1085, mueve = (P, dx, dy) => P.map((v, i) => v + [dx, dy, 0][i % 3]);
    const out = ps.map((p) => {
      const T = trozos(sopa(p)), quita = (f) => T.filter((t) => !f(caja(t))).flat();
      if (F && p.role === "receiver") return { ...p, ...malla([...quita((b) => b.lo[1] > 0.0735 && b.hi[1] > 0.11), ...riel(-0.202, 0.0845, 0.066, y)]) };
      if (F && p.role === "front") return { ...p, ...malla([...T.flat(), ...riel(0.0875, 0.244, 0.066, y)]) };
      if (!F && p.role === "receiver") return { ...p, ...malla([...T.flat(), ...riel(-0.124, 0.2275, 0.08, y)]) };
      if (!F && p.role === "front") { // el escalón entre el cajón y la joroba del guardamanos: la misma sección de la joroba hasta el cajón, y el raíl encima
        const H = T.flat(), Z = lado(H), top = 0.0966, sec = []; for (let i = 0; i <= 14; i++) { const q = i / 14, yy = 0.056 + (top - 0.056) * (1 - (1 - q) ** 1.6), h = Z(0.3, Math.min(yy, top - 0.0004), 1), h2 = Z(0.3, Math.min(yy, top - 0.0004), -1); if (h && h2) sec.push([yy, h.z, h2.z]); }
        const ring = [...sec.map((c) => [c[0], c[1]]), ...sec.slice().reverse().map((c) => [c[0], c[2]])], B = prisma(ring.map(([a, b]) => [b, a]), [], 0.5), x0 = 0.2286, x1 = 0.302, G = [];
        for (let i = 0; i < B.length; i += 3) G.push(B[i + 2] > 0 ? x1 : x0, B[i + 1], -B[i]); // (del plano z-y, estirado a lo largo de x)
        return { ...p, ...malla([...H, ...G, ...riel(0.2292, 0.346, 0.09, y)]) };
      }
      if (!F && p.role === "scope") { // su alza y su punto, bajados al raíl; el punto, sobre un taco
        const alza = T.filter((t) => caja(t).lo[1] > 0.12 && caja(t).hi[0] < 0), punto = T.filter((t) => caja(t).lo[1] > 0.125 && caja(t).lo[0] > 0.2);
        return { ...p, ...malla([...mueve(alza.flat(), 0, -0.018), ...mueve(punto.flat(), -0.034, -0.018), ...prisma(redondo([[0.176, y - 0.003], [0.226, y - 0.003], [0.218, 0.1175], [0.184, 0.1175]], 0.002), [], 0.0095)]) };
      }
      return p;
    });
    w.sockets.top.pos[1] = y; w.sockets.rail.pos[1] = y; w.anchors["raíl_superior"][1] = y; if (!F) { w.sockets.optic.pos[1] = y; w.anchors["raíl_frontal"][1] = y; w.anchors.linea_mira[1] = r4(w.anchors.linea_mira[1] - 0.018); }
    for (const role of F ? ["receiver", "front"] : ["receiver", "front", "scope"]) { const m = out.filter((p) => p.role === role), b = boxOf(m); w.partBounds[role] = { min: b.lo.map(r4), max: b.hi.map(r4) }; w.profiles[role] = profile(m); }
    const v = Object.values(w.partBounds); for (let k = 0; k < 3; k++) { w.bounds.min[k] = Math.min(...v.map((x) => x.min[k])); w.bounds.max[k] = Math.max(...v.map((x) => x.max[k])); }
    return out;
  }
  if (w.id !== "x-k-shryke-b") return ps;
  // SHRYKE-B: fuera la caja de cinta. Cargador curvo de fusil en el pozo que ya tenía el cajón y tapa donde entraba la cinta.
  const cx = (y) => -0.041 + (y < 0.01 ? 0.6 * (0.01 - y) ** 1.75 : 0), L = [], R = [], n = 12;
  for (let i = 0; i <= n; i++) { const y = 0.07 - (0.232 * i) / n, d = 1.05 * Math.max(0, 0.01 - y) ** 0.75 * 0.6, a = y < 0.01 ? Math.min(0.32, d) : 0; L.push([cx(y) - 0.0385, y + a * 0.0385]); R.push([cx(y) + 0.0385, y - a * 0.0385]); }
  const mag = prisma([...L, ...R.reverse()], [], 0.0112), out = ps.map((p) => (p.role === "magazine" ? { ...p, ...malla(mag) } : p));
  const q = out.find((p) => p.role === "receiver"), T = prisma(redondo([[-0.093, 0.117], [0.008, 0.117], [0.008, 0.1525], [-0.093, 0.1525]], 0.002), [], 0.0185);
  { const P = [...q.P], idx = [...q.idx]; const b = P.length / 3; for (let i = 0; i < T.length; i++) P.push(T[i]); for (let i = 0; i < T.length / 3; i++) idx.push(b + i); out[out.indexOf(q)] = { ...q, P, idx, N: null, C: null }; }
  const m = out.filter((p) => p.role === "magazine"), b = boxOf(m); w.partBounds.magazine = { min: b.lo.map(r4), max: b.hi.map(r4) }; w.profiles.magazine = profile(m);
  const c = r4((b.lo[0] + b.hi[0]) / 2); w.sockets.magazine = { pos: [c, r4(b.hi[1]), 0], size: [r4(b.hi[0] - b.lo[0]), r4(b.hi[1] - b.lo[1])], type: "mag_well" }; w.anchors.pozo_cargador = [c, r4(b.hi[1]), 0];
  const v = Object.values(w.partBounds); for (let k = 0; k < 3; k++) { w.bounds.min[k] = Math.min(...v.map((x) => x.min[k])); w.bounds.max[k] = Math.max(...v.map((x) => x.max[k])); }
  return out;
}
