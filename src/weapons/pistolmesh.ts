// Malla de una pistola o un revólver generado por código, a partir de su diseño (pistolgen.ts). Las piezas grandes salen
// de su polígono de perfil por secciones (loft.ts) y todo lo demás son piezas biseladas, torneadas y con huecos de verdad
// (detail.ts): ventana de expulsión con el cañón dentro, boca con su ánima y su guía, miras con muesca, tapas laterales,
// cachas con marco y cuadrillado, cargador con testigos, guardamanos hueco, raíles apoyados. El revólver lleva tambor con
// acanaladuras y recámaras abiertas, culotes, escudo, placa lateral, grúa y eyector.
// Ni las medidas del diseño ni la boca ni el raíl cambian: solo la malla.
// Las piezas se agrupan por rol para el acabado, la animación (la corredera retrocede, el cargador sale) y las manos.
//
// Nombres de material (los traduce finish.ts): "procmetal" metal, "procpad" acento oscuro (ranuras, huecos),
// "proctape" polímero/secundario, "procgrip" polímero con punteado de agarre, "procwood" madera, "proccheck" madera con
// rejilla, "procengrave" marcaje grabado, "procrust" óxido, "procdisplay" detalle (solo con color en legendarias).
import * as THREE from "three";
import { boreY, designPolys, guardDims, gripCorners, magFrame, muzzleOf, revFloor, revFrame, type PistolDesign, type Pt } from "./pistolgen";
import type { PartRole } from "./types";
import { barrelOf, block, cutRect, drumMag, hideBack, prism, railStrip, rectP, ringP, rod, screw, screws2, sides, tag, turned } from "./detail";
import { arcPath, cutPoly, fillet, guardPath, loftPoly, sweep, type LoftOpts } from "./loft";

/** Pieza por secciones (loft.ts) con su material. */
const lofted = (poly: Pt[], name: string, o: LoftOpts & { fr?: number }) => new THREE.Mesh(loftPoly(o.fr ? fillet(poly, o.fr, 2) : poly, o), tag(name));
/** Varilla barrida con su material. */
const bent = (path: Pt[], t: number, w: number, name: string, o: Parameters<typeof sweep>[3] = {}) => new THREE.Mesh(sweep(path, t, w, o), tag(name));
/** Ángulo del eje de una empuñadura o un cargador inclinado `a` (hacia abajo y atrás). */
const downAxis = (a: number) => Math.atan2(-Math.cos(a), -Math.sin(a));
/** Lámina fina pegada (grabados y filetes: su textura va por caras, sin bisel). */
function box(w: number, h: number, d: number, x: number, y: number, z: number, name: string) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tag(name)); m.position.set(x, y, z); return m;
}
/** Perfil visto desde delante (z, y) extruido a lo largo de X entre x0 y x1. */
const cross = (poly: Pt[], x0: number, x1: number, name: string, c = 0.0008, holes: Pt[][] = []) => { const m = prism(poly, x0, x1, name, c, holes); m.rotation.y = Math.PI / 2; return m; };
/** Encoge un polígono hacia su centro (cachas y paneles). */
const inset = (poly: Pt[], k: number, ky = k): Pt[] => { const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length; return poly.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * ky]); };
/** Punto de un cuadrilátero [a, b, c, d]: `t` de ab a dc y `s` de a a b. */
const inQuad = (q: Pt[], t: number, s: number): Pt => { const l = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; return l(l(q[0], q[1], s), l(q[3], q[2], s), t); };
const subQuad = (q: Pt[], t0: number, t1: number, s0: number, s1: number): Pt[] => [inQuad(q, t0, s0), inQuad(q, t0, s1), inQuad(q, t1, s1), inQuad(q, t1, s0)];
const boxOf = (p: Pt[]): [number, number, number, number] => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
/** Chapa pegada a los dos costados, de `z` hacia fuera. */
const plates = (g: THREE.Object3D, poly: Pt[], z: number, t: number, name: string, c = 0.0005, holes: Pt[][] = []) => sides(g, z, t, (z0, z1) => prism(poly, z0, z1, name, c, holes));
/** Armazón de otro material que la corredera: polímero (moderna y sci-fi) o acero (clásica: igual que la corredera; rústica: otro metal). */
const frameMat = (d: PistolDesign) => (d.era === "modern" || d.era === "scifi" ? "proctape" : d.era === "rustic" ? "procmetal" : "frame");
/** Alza de muesca: base y dos orejas, vista desde atrás. */
const rearNotch = (g: THREE.Object3D, x0: number, x1: number, y: number, w: number, tall: number, name = "procmetal") => {
  const a = w * 0.31, b = w * 0.09, f = tall * 0.38;
  g.add(cross([[-a, 0], [a, 0], [a, tall * 0.72], [a * 0.86, tall], [b, tall], [b, f], [-b, f], [-b, tall], [-a * 0.86, tall], [-a, tall * 0.72]].map(([z, q]) => [z, y + q] as Pt), x0, x1, name, 0.0005));
};

export interface BuiltPistol { group: THREE.Group; parts: { object: THREE.Object3D; role: PartRole }[]; muzzle: THREE.Vector3; sightY: number; railAt: THREE.Vector3 | null; railLength: number }
/** Aspecto pedido al montar: `legendary` (incrustaciones y latón) y `rich` (rarezas altas: más detalle y mejor acabado). */
export interface PistolLook { legendary?: boolean; rich?: boolean }

export function buildPistol(d: PistolDesign, look: PistolLook = {}): BuiltPistol {
  const group = new THREE.Group();
  const roles: Record<string, THREE.Group> = {};
  const G = (role: PartRole) => (roles[role] ??= (() => { const g = new THREE.Group(); g.name = role; group.add(g); return g; })());
  const L = d.slide.len, h = d.slide.h, w = d.slide.w, fh = d.frame.h, by = boreY(d), rev = d.family === "revolver";
  let railAt: THREE.Vector3 | null = null, railLength = 0, sightY = h + 0.006;
  const fm = frameMat(d), gc = gripCorners(d), polys = designPolys(d), slidePoly = polys.find((p) => p.role === "slide")?.poly;
  /** Lomo real de la corredera en x (morro inclinado, escalón, trasera en chaflán). */
  const topAt = (x: number) => (slidePoly && cutPoly(slidePoly, Math.min(Math.max(x, 0.001), L - 0.001))?.[1]) ?? h;
  for (const p of polys) {
    switch (p.role) {
      case "slide": slide(p.poly, p.depth / 2); break;
      case "frame": {
        const f = G("frame");
        if (rev) { buildRevolverFrame(f, d, p.poly, p.depth, look); sightY = revFrame(d).top + 0.004; }
        else autoFrame(f, p.poly, p.depth / 2);
        // Gatillo: hoja curva barrida (más ancha arriba), con la punta hacia delante y, en las modernas, su seguro
        const tx = gc.TF[0] + 0.014, bladeAt = (o: number): Pt[] => [[tx + 0.002 + o, -fh + 0.002], [tx + 0.0005 + o, -fh - 0.004], [tx + 0.0008 + o, -fh - 0.009], [tx + 0.003 + o, -fh - 0.013], [tx + 0.0065 + o, -fh - 0.0155]];
        const inicio = G("trigger").children.length;
        G("trigger").add(bent(bladeAt(0), 0.0034, 0.0056, look.legendary ? "procdisplay" : "procmetal", { segs: 2, r: 0.6 }));
        if (!rev && d.era !== "classic") G("trigger").add(bent(bladeAt(0.0012).slice(1), 0.0026, 0.0018, "procpad", { segs: 1, r: 0.4 }));
        for (const hoja of G("trigger").children.slice(inicio)) hoja.name = "hoja_gatillo";
        break;
      }
      case "guard": guard(p.poly[0][0], p.depth); break;
      case "grip": grip(p.poly, p.depth / 2); break;
      case "mag": {
        buildMag(G("magazine"), d, p.poly, p.depth);
        // Cargador delante del guardamonte: su brocal, con el labio ensanchado
        if (d.mag.kind === "front") {
          const [x0, x1] = boxOf(p.poly), f = G("frame"), hw = p.depth * 0.65;
          f.add(prism([[x0 - 0.003, -fh + 0.001], [x1 + 0.003, -fh + 0.001], [x1 + 0.002, -fh - 0.013], [x0 - 0.002, -fh - 0.013]], -hw, hw, fm, 0.0014));
          f.add(prism([[x0 - 0.002, -fh - 0.0125], [x1 + 0.002, -fh - 0.0125], [x1 + 0.0036, -fh - 0.016], [x0 - 0.0036, -fh - 0.016]], -hw * 1.1, hw * 1.1, fm, 0.001));
          plates(f, cutRect(x0 + 0.002, -fh - 0.01, x1 - 0.002, -fh - 0.0025, 0.002), hw - 0.0002, 0.0007, fm);
        }
        break;
      }
      case "barrel": barrel(p.poly); break;
      case "handguard": handguard(p.poly, p.depth / 2); break;
      case "comp": comp(p.poly, p.depth / 2); break;
      case "hammer": hammer(p.poly, p.depth); break;
      case "top": top(p.poly, p.depth); break;
      case "rail": {
        const [x0, x1] = boxOf(p.poly), m = railStrip(x1 - x0, 0.0075, w * 0.62, "procmetal", 0.0092); m.rotation.x = Math.PI; m.position.set(x0, -fh + 0.0005, 0); G("frame").add(m);
        break;
      }
      case "vgrip": {
        // Empuñadura delantera: cuerpo redondeado, collar de sujeción y aros de agarre
        const g = G("device"), o = { origin: [p.poly[0][0], p.poly[0][1]] as Pt, angle: -Math.PI / 2, half: () => p.depth / 2, rTop: 0.7, rBot: 0.7, segs: 3 }, [x0, x1, y0, y1] = boxOf(p.poly);
        g.add(lofted(p.poly, "procgrip", { ...o, n: 6 }));
        if (y1 - y0 > 0.04) for (const t of [0.24, 0.4, 0.56, 0.72, 0.93]) g.add(lofted(p.poly, "proctape", { ...o, n: 1, range: [t, t + 0.05], grow: 0.0009 }));
        g.add(prism(rectP(x0 + 0.001, y1 - 0.005, x1 - 0.001, y1 + 0.0004), -p.depth * 0.46, p.depth * 0.46, "procmetal", 0.001)); screws2(g, (x0 + x1) / 2, y1 - 0.0025, p.depth * 0.46, 0.0018);
        break;
      }
      case "cell": {
        // Célula de energía: caja con marco, ventana encendida (solo en legendarias) y contactos
        const f = G("frame"), [x0, x1, y0, y1] = boxOf(p.poly), hw = p.depth / 2, m = 0.004;
        f.add(prism(p.poly, -hw, hw, "proctape", 0.0018));
        plates(f, cutRect(x0 + m, y0 + 0.002, x1 - 0.002, y1 - 0.0015, 0.002), hw - 0.0003, 0.0012, "proctape", 0.0005, [cutRect(x0 + m + 0.0025, y0 + 0.005, x1 - 0.0045, y1 - 0.0045, 0.0015)]);
        for (const z of [-1, 1]) f.add(box(x1 - x0 - m - 0.007, 0.0046, 0.0004, (x0 + m + x1 - 0.002) / 2, (y0 + y1) / 2, z * (hw + 0.0002), "procdisplay"));
        for (let k = 0; k < 3; k++) f.add(block(0.003, 0.0016, p.depth * 0.5, x0 + 0.01 + k * 0.006, y0 - 0.0002, 0, "procmetal", 0.0004));
        break;
      }
      case "fairing": {
        // Carenado sci-fi: placa atornillada con una ranura de verdad y su filete dentro (encendido solo en legendarias)
        const s = G(rev ? "frame" : "slide"), z = p.depth / 2, slot = subQuad(p.poly, 0.38, 0.62, 0.16, 0.84);
        plates(s, p.poly, z - 0.0026, 0.0032, "slide", 0.0008, [slot]);
        const y = (p.poly[0][1] + p.poly[2][1]) / 2;
        for (const q of [-1, 1]) s.add(box((p.poly[1][0] - p.poly[0][0]) * 0.7, 0.0018, 0.0006, (slot[0][0] + slot[2][0]) / 2, y, q * (z - 0.0012), "procdisplay"));
        for (const [t, u] of [[0.17, 0.12], [0.17, 0.9], [0.83, 0.12], [0.83, 0.9]]) { const [x, yy] = inQuad(p.poly, t, u); screws2(s, x, yy, z + 0.0004, 0.0016); }
        break;
      }
      case "cyl": buildCylinder(G("magazine"), d, p.poly, look); break;
      case "lug": {
        const b = G("barrel"), [x0, x1, y0, y1] = boxOf(p.poly);
        b.add(lofted(p.poly, "procsteel", { half: () => p.depth / 2, rTop: 0.2, rBot: 0.6, segs: 3, n: 3 }));
        // Pasador de la camisa del eyector, ranura fresada en el costado y labio delantero
        screws2(b, x1 - 0.0045, y0 + 0.0042, p.depth / 2 - 0.0002, 0.0015);
        if (x1 - x0 > 0.03) plates(b, cutRect(x0 + 0.007, (y0 + y1) / 2 - 0.0002, x1 - 0.009, (y0 + y1) / 2 + 0.0014, 0.0007), p.depth / 2 - 0.0002, 0.0004, "procpad", 0.0001);
        break;
      }
    }
  }
  // Revólver: varilla del eyector bajo el cañón (con tetón completo va dentro y solo asoman buje y pasador)
  if (rev) revEjector(G("barrel"), d, look);
  for (const o of group.children) o.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).castShadow = true; });
  const [mx, my] = muzzleOf(d);
  return { group, parts: Object.entries(roles).map(([role, object]) => ({ object, role: role as PartRole })), muzzle: new THREE.Vector3(mx, my, 0), sightY, railAt, railLength };

  // ---------- Piezas ----------
  function slide(poly: Pt[], hw: number) {
    const s = G("slide"), st = d.slide.style, tubeSlide = st === "tube", round = st === "round" || st === "stepped";
    if (tubeSlide) {
      // Corredera de tubo: caña torneada con aros de agarre, recámara en bloque detrás, collar soldado y tirador lateral
      const R = h / 2, rings: Pt[] = [];
      for (let k = 0; k < 4; k++) { const x = L * 0.62 + k * 0.007; rings.push([x, R], [x + 0.0008, R * 0.93], [x + 0.0028, R * 0.93], [x + 0.0036, R]); }
      s.add(turned([[0.03, 0], [0.03, R * 1.06], [0.037, R * 1.06], [0.0385, R], ...rings, [L - 0.007, R], [L - 0.006, R * 1.05], [L - 0.0015, R * 1.05], [L, R * 0.97], [L, 0]], [0, R, 0], "slide", 18));
      s.add(prism(fillet([[0, 0], [0.034, 0], [0.034, h * 0.95], [0.004, h * 0.95], [0, h * 0.75]], 0.006, 3), -hw * 0.8, hw * 0.8, "slide", 0.0045));
      if (d.slide.serr >= 1) for (let k = 0; k < 6; k++) plates(s, [[0.006 + k * 0.004, h * 0.18], [0.0078 + k * 0.004, h * 0.18], [0.0078 + k * 0.004, h * 0.78], [0.006 + k * 0.004, h * 0.78]], hw * 0.8 - 0.0003, 0.0011, "slide", 0.0004);
      s.add(rod(0.0028, 0.012, [0.045, h * 0.62, hw * 0.8], "procmetal", 10, "z")); s.add(rod(0.0042, 0.006, [0.045, h * 0.62, hw * 0.8 + 0.01], "procmetal", 12, "z", 0.0012));
    } else {
      // Estrías talladas: la corredera se estrecha en cada ranura (atrás; delante también en las modernas)
      const grooves: [number, number][] = [];
      if (d.slide.serr >= 1) for (let k = 0; k < 7; k++) grooves.push([0.008 + k * 0.0042, 0.008 + k * 0.0042 + 0.0019]);
      if (d.slide.serr === 2) for (let k = 0; k < 5; k++) grooves.push([L - 0.042 + k * 0.0042, L - 0.042 + k * 0.0042 + 0.0019]);
      const taper = (x: number) => hw * (x > L * 0.82 ? 1 - 0.1 * Math.min(1, (x - L * 0.82) / (L * 0.18)) : 1), port = d.slide.port && st !== "open";
      s.add(lofted(poly, "slide", {
        half: (x) => taper(x) - (grooves.some(([a, b]) => x > a && x < b) ? 0.0013 : 0),
        extraX: grooves.flatMap(([a, b]) => [a - 1e-5, a + 1e-5, b - 1e-5, b + 1e-5]),
        rTop: round ? 1 : st === "shroud" ? 0.8 : 0.6, rBot: 0.12, segs: 4, n: 7, wear: 1.3, fr: st === "shroud" ? 0.009 : 0.006, soft: [0.0025, 0.003],
        notch: port ? { x0: L * 0.33, x1: L * 0.53, y: h * 0.52, depth: hw * 0.75 } : undefined, // ventana de expulsión hueca (derecha)
      }));
      if (port) {
        // Dentro: la recámara del cañón, con su escalón y el calibre grabado; detrás, el extractor y su pasador
        s.add(prism([[L * 0.335, h * 0.5], [L * 0.525, h * 0.5], [L * 0.525, h * 0.84], [L * 0.5, h * 0.9], [L * 0.335, h * 0.9]], -hw * 0.3, hw * 0.62, "procsteel", 0.0022));
        s.add(box(L * 0.1, h * 0.1, 0.0004, L * 0.44, h * 0.7, hw * 0.62 + 0.0001, "procengrave"));
      }
      if (st !== "open") { const e = prism([[L * 0.225, h * 0.6], [L * 0.327, h * 0.58], [L * 0.327, h * 0.71], [L * 0.225, h * 0.69]], hw - 0.0006, hw + 0.0007, "procmetal", 0.0005); hideBack(e, 1); s.add(e); }
      // Costado: ventanas de aligeramiento con su marco o, sin ellas, un cajeado con el canto biselado
      const x1 = L - (d.slide.serr === 2 ? 0.047 : 0.009);
      if (d.slide.cuts) for (let i = 0; i < d.slide.cuts; i++) {
        const cx = L * (0.592 + i * 0.12), y0 = h * 0.36, y1 = Math.min(h * 0.8, topAt(cx + L * 0.045) - h * 0.12); if (y1 - y0 < 0.004) continue;
        plates(s, cutRect(cx - L * 0.05, y0 - 0.0014, cx + L * 0.05, y1 + 0.0014, 0.0025), hw * 0.9 - 0.0002, hw * 0.1 + 0.0008, "slide", 0.0005, [cutRect(cx - L * 0.041, y0, cx + L * 0.041, y1, 0.0018)]);
        for (const z of [-1, 1]) s.add(box(L * 0.09, y1 - y0 + 0.001, 0.0004, cx, (y0 + y1) / 2, z * (hw + 0.0001), "procpad"));
      } else if (x1 - L * 0.56 > 0.02) {
        const n = 5, lo: Pt[] = [], hi: Pt[] = [];
        for (let i = 0; i <= n; i++) { const x = L * 0.56 + ((x1 - L * 0.56) * i) / n, c = cutPoly(poly, x); if (!c) continue; lo.push([x, Math.max(c[0], 0) + h * 0.16]); hi.push([x, Math.max(h * 0.3, c[1] - h * (round ? 0.42 : 0.3))]); }
        plates(s, [...lo, ...hi.reverse()], hw * 0.88, hw * 0.12 + 0.0006, "slide", 0.0006);
      }
      // Tapa trasera con el percutor
      const ph = d.slide.rear === "slant" ? 0.32 : 0.7;
      s.add(cross(cutRect(-hw * 0.62, h * 0.07, hw * 0.62, h * ph, 0.002), -0.0009, 0.0015, "procmetal", 0.0005));
      if (d.hammer === "none") s.add(turned([[0.001, 0.0036], [-0.0012, 0.0032], [-0.0012, 0.0016], [0, 0.0014], [0, 0]], [0, h * ph * 0.55, 0], "procsteel", 10));
      s.add(box(L * 0.24, h * 0.17, 0.0005, L * 0.4, h * 0.5, -(hw + 0.0002), "procengrave"));
    }
    if (tubeSlide && d.slide.port) { const e = prism(cutRect(L * 0.34, h * 0.42, L * 0.54, h * 0.74, 0.003), hw * 0.9, hw + 0.0008, "procmetal", 0.0007, [cutRect(L * 0.355, h * 0.47, L * 0.525, h * 0.69, 0.002)]); hideBack(e, 1); s.add(e); s.add(box(L * 0.17, h * 0.22, 0.0006, L * 0.44, h * 0.58, hw + 0.0001, "procpad")); }
    // Boca: el cañón asoma con su ánima y, debajo, la guía del muelle
    if (st !== "open") s.add(barrelOf(L - 0.022, L + 0.0012, by, 0, d.barrel.d / 2, d.barrel.d * 0.32, "procsteel", 16));
    if (!tubeSlide && by - d.barrel.d / 2 > 0.0035) s.add(turned([[0, 0.0026], [0.0024, 0.0026], [0.003, 0.002], [0.003, 0.0011], [0.001, 0.001], [0.001, 0]], [L - 0.0022, 0.0034, 0], "procmetal", 10));
    // Miras: muesca trasera y punto de mira en rampa; altas para silenciador. Apoyadas donde de verdad está el lomo
    if (d.slide.top === "iron" || d.slide.top === "rib" || d.slide.top === "high") {
      const tall = d.slide.top === "high" ? 0.011 : 0.005, fx = L - 0.012 - (d.slide.nose === "step" ? 0.012 : 0), fy = topAt(fx) - 0.0006, tip = Math.max(tall, h + tall * 0.9 - fy);
      const base = Math.max(0, tip - 0.0052); // (morro hundido: pedestal macizo y encima la hoja de siempre, no una aleta)
      if (base > 0.0012) s.add(prism([[fx - 0.0075, fy - 0.001], [fx + 0.0036, fy - 0.001], [fx + 0.003, fy + base], [fx - 0.0055, fy + base]], -0.003, 0.003, "slide", 0.0008));
      s.add(prism([[fx - 0.0052, fy + base - 0.0004], [fx + 0.0022, fy + base - 0.0004], [fx + 0.0018, fy + tip], [fx - 0.0006, fy + tip], [fx - 0.0042, fy + base + 0.0016]], -0.0013, 0.0013, "procmetal", 0.0004));
      s.add(prism([[fx - 0.009, fy - 0.001], [fx + 0.004, fy - 0.001], [fx + 0.0034, fy + 0.0012], [fx - 0.0082, fy + 0.0012]], -0.0032, 0.0032, "procmetal", 0.0005));
      rearNotch(s, 0.009, 0.0175, topAt(0.013) - 0.0006, w, tall);
      sightY = h + tall * 0.8;
    }
    if (d.slide.fins) for (let k = 0; k < 3; k++) { const x = L * (0.6 + k * 0.08); plates(s, [[x, h * 0.3], [x + 0.0042, h * 0.3], [x + 0.0042 + h * 0.18, h * 0.8], [x + h * 0.18, h * 0.8]], hw - 0.001, 0.0032, "slide", 0.0007); } // aletas sci-fi
    // Remiendo soldado con pernos (rústica)
    if (d.extra.patch) { const x0 = L * 0.17, x2 = L * 0.4, m = prism(cutRect(x0, h * 0.2, x2, h * 0.76, 0.003), hw - 0.0004, hw + 0.0013, "procrust", 0.0006); hideBack(m, 1); s.add(m); for (const x of [x0 + 0.004, x2 - 0.004]) for (const y of [0.3, 0.66]) screw(s, x, h * y, hw + 0.0012, 1, 0.0019); }
    if (fm === "frame" && !tubeSlide) plates(s, rectP(0.004, 0, L - 0.004, 0.0009), hw - 0.0003, 0.0004, "procpad", 0.0001); // junta corredera-armazón (mismo material)
    if (look.legendary) {
      // Legendaria: filete de incrustación, volutas en todo el costado e inserto en el punto de mira
      for (const z of [-1, 1]) { s.add(box(L * 0.82, 0.0014, 0.0007, L * 0.5, h * 0.82, z * (hw + 0.0003), "procdisplay")); s.add(box(L * 0.5, h * 0.42, 0.0005, L * 0.36, h * 0.42, z * (hw + 0.00025), "procengrave")); }
      s.add(box(0.0026, 0.0026, 0.0028, L - 0.012, topAt(L - 0.012) + 0.004, 0, "procdisplay"));
    }
  }

  function autoFrame(f: THREE.Object3D, poly: Pt[], zh: number) {
    f.add(lofted(poly, fm, { half: () => zh, rTop: 0.03, rBot: 0.5, segs: 4, n: 6, fr: 0.0045, soft: [0.001, 0.002] }));
    // Guías de la corredera: la lengua que asoma entre ella y el armazón (con los cantos redondeados se veía la luz entre las dos)
    { const [a, b] = boxOf(poly), e = Math.min(b, L) - 0.0045; f.add(prism(rectP(a + 0.003, -0.0045, e, 0.0045), -zh * 0.93, zh * 0.93, "procmetal", 0.0004)); }
    const fx = boxOf(poly)[1], gx = gc.TF[0], { gl } = guardDims(d), t = 0.0008, z = zh + t - 0.0002;
    // Tapa de los mecanismos y cubrepolvo cajeado; encima, retenida, desarme, retén del cargador, seguro y pasadores
    plates(f, fillet([[0.009, -fh * 0.74], [Math.min(fx - 0.004, gx + gl - 0.004), -fh * 0.74], [Math.min(fx - 0.004, gx + gl + 0.003), -fh * 0.42], [Math.min(fx - 0.004, gx + gl + 0.003), -fh * 0.1], [0.009, -fh * 0.1]], 0.004, 3), zh - 0.0002, t, fm, 0.0005);
    const xa = gx + gl + 0.007, xb = fx - 0.007; // (tramo delantero: una o varias ranuras de aligeramiento)
    if (xb - xa > 0.016) {
      const n = Math.max(1, Math.round((xb - xa) / 0.024)), q = (xb - xa) / n, hs = Array.from({ length: n }, (_, i) => cutRect(xa + i * q + 0.003, -fh * 0.6, xa + (i + 1) * q - 0.003, -fh * 0.32, 0.002));
      plates(f, cutRect(xa, -fh * 0.76, xb, -fh * 0.14, 0.0025), zh - 0.0002, 0.0011, fm, 0.0005, hs);
      plates(f, rectP(xa + 0.002, -fh * 0.63, xb - 0.002, -fh * 0.29), zh - 0.0002, 0.0004, "procpad", 0.0001);
    }
    const lx = L * 0.36, stop = prism([[lx, -fh * 0.16], [lx + 0.03, -fh * 0.16], [lx + 0.03, -fh * 0.42], [lx + 0.012, -fh * 0.46], [lx, -fh * 0.42]], -z - 0.0014, -z + 0.0003, "procmetal", 0.0005); hideBack(stop, -1); f.add(stop);
    for (let k = 0; k < 4; k++) f.add(block(0.0011, fh * 0.2, 0.0008, lx + 0.003 + k * 0.0022, -fh * 0.3, -z - 0.0016, "procmetal", 0.0003));
    screw(f, lx + 0.026, -fh * 0.28, -z - 0.0012, -1, 0.0022);
    const tk = L * 0.58; if (tk < fx - 0.006) for (const q of [-1, 1]) f.add(turned(([[0, 0.0034], [0.001, 0.003], [0.001, 0.0018], [0.0004, 0.0016], [0.0004, 0]] as Pt[]).map(([u, r]) => [u * q, r] as Pt), [tk, -fh * 0.55, q * (tk < gx + gl ? z : zh)], "procmetal", 10, "z"));
    if (d.mag.kind !== "front") for (const q of [-1, 1]) f.add(turned(([[0, 0.0036], [0.0006, 0.0036], [0.0014, 0.003], [0.0014, 0.0022], [0.0009, 0.002], [0.0009, 0.001], [0.0014, 0.0008], [0.0014, 0]] as Pt[]).map(([u, r]) => [u * q, r] as Pt), [gx + 0.0005, -fh * 0.86 - 0.0005, q * (zh * 0.94)], "procmetal", 10, "z"));
    const sf = prism([[0.012, -fh * 0.2], [0.022, -fh * 0.16], [0.0225, -fh * 0.34], [0.013, -fh * 0.42]], -z - 0.0013, -z + 0.0003, "procmetal", 0.0004); hideBack(sf, -1); f.add(sf); screw(f, 0.0145, -fh * 0.31, -z - 0.0011, -1, 0.0016);
    for (const [x, y] of [[gx + 0.012, 0.55], [0.0145, 0.66], [gx + 0.03, 0.62]] as Pt[]) if (x < fx - 0.004) screws2(f, x, -fh * y, z, 0.0016);
    const id = box(0.022, 0.0042, 0.0004, gx + 0.019, -fh * 0.33, z + 0.0002, "procengrave"); if (gx + 0.03 < fx) f.add(id);
    if (d.extra.rivets) for (const x of [0.03, (0.03 + fx) / 2, fx - 0.012]) screws2(f, x, -fh * 0.78, x < gx + gl ? z : zh, 0.0023);
  }

  function guard(gx: number, depth: number) {
    const { gl, gd } = guardDims(d), gt = 0.0045, gm = rev ? "frame" : fm, f = G("frame");
    if (rev) {
      // Revólver: el tramo trasero baja pegado al frente de la empuñadura, siguiendo su inclinación, y la pata delantera
      // sube al fondo plano del armazón (con tambores cortos quedaba en el aire, como un gancho abierto)
      const tf = gc.TF, ta = Math.tan(d.grip.angle), gtr = 0.0055, yT = -fh + 0.001, yB = -fh - gd + gtr / 2, xAt = (y: number) => tf[0] + (y - tf[1]) * ta + gtr * 0.4;
      const xFloor = revFloor(d) - 0.003, x1 = Math.min(gx + gl, xFloor) - gtr / 2, r = Math.min(0.009, (x1 - xAt(yB)) * 0.4, (yT - yB) * 0.6);
      const path: Pt[] = [[xAt(yT), yT], [xAt(yB + 0.003), yB + 0.003], [xAt(yB) + 0.004, yB], ...arcPath(x1 - r, yB + r, r, -Math.PI / 2, 0, 5), [x1, yT]];
      f.add(bent(path, gtr, depth, gm, { segs: 2, r: 0.55 }));
      f.add(bent([[x1, yB + r], [x1 + 0.0022, (yB + yT) / 2], [x1 + 0.0008, yT]], gtr * 1.8, depth * 0.9, gm, { segs: 2, r: 0.5 })); // pata delantera, más ancha donde ancla
      screws2(f, x1 + 0.0012, yT - 0.0022, depth * 0.45, 0.0015);
      return;
    }
    // Varilla barrida con su hueco real; redondo (clásico), de esquinas vivas o con gancho delantero
    const rb = d.frame.guard === "round" ? 0.01 : 0.004, rf = d.frame.guard === "round" ? 0.013 : 0.005, xf = gx + gl;
    f.add(bent(guardPath(gx + 0.004, xf - gt / 2, -fh + 0.001, -fh - gd + gt / 2, rb, rf), gt, depth, gm, { segs: 2, r: 0.55 }));
    if (d.frame.guard === "hook") f.add(bent([[xf - gt / 2, -fh - gd * 0.45], [xf + 0.004, -fh - gd * 0.62], [xf + 0.006, -fh - gd * 0.82], [xf - 0.002, -fh - gd + gt / 2]], gt * 0.9, depth, gm, { segs: 2, r: 0.55 }));
    else if (d.frame.guard === "square") for (let k = 0; k < 4; k++) f.add(block(0.0014, 0.0014, depth * 0.8, xf + 0.0002, -fh - gd * 0.34 - k * 0.0028, 0, gm, 0.0004)); // estriado para el dedo de apoyo
    f.add(prism([[xf - gt - 0.003, -fh + 0.0004], [xf + 0.004, -fh + 0.0004], [xf, -fh - 0.004], [xf - gt, -fh - 0.004]], -depth * 0.48, depth * 0.48, gm, 0.0008)); // refuerzo de la pata
  }

  function grip(poly: Pt[], zh: number) {
    const g = G("grip"), wood = d.grip.panels === "wood", poly0 = d.grip.panels === "polymer";
    const gAx = { origin: gc.TB, angle: downAxis(d.grip.angle), rTop: 1, rBot: 1, segs: 3, oval: 2.7 }, q: Pt[] = [gc.TB, gc.TF, gc.BF, gc.BB];
    // Cuerpo por secciones a lo largo de su eje: sección oval y silueta en curva (lomo con palma, talón redondeado)
    { const c = Math.cos(d.grip.angle), sn = Math.sin(d.grip.angle), n = poly.length, out: Pt[] = [];
      poly.forEach((p, i) => { out.push(p); const e = poly[(i + 1) % n], lomo = p === gc.BB || (Math.hypot(e[0] - gc.TB[0], e[1] - gc.TB[1]) < 1e-6 && i === n - 1); if (lomo && Math.hypot(e[0] - p[0], e[1] - p[1]) > 0.03) for (const t of [0.25, 0.5, 0.75]) { const b = 0.0058 * Math.sin(t * Math.PI); out.push([p[0] + (e[0] - p[0]) * t - b * c, p[1] + (e[1] - p[1]) * t + b * sn]); } });
      // (en las semiautomáticas la empuñadura entra 13 mm en el armazón: a tope con él, su canto redondeado dejaba una rendija)
      if (!rev) for (const p of [gc.TB, gc.TF]) out.forEach((o, i) => { if (Math.hypot(o[0] - p[0], o[1] - p[1]) < 1e-6) out[i] = [o[0] + sn * 0.013, o[1] + c * 0.013]; });
      poly = fillet(out, 0.011, 2); }
    g.add(lofted(poly, wood ? (rev ? "frame" : fm) : poly0 ? "proctape" : "grip", { ...gAx, half: () => zh * (wood ? 0.86 : 1), n: 9, soft: rev ? undefined : [0.009, 0] }));
    const at = (t: number, s = 0.5) => inQuad(q, t, s);
    if (wood) {
      // Cachas: madera lisa con el canto redondeado, paño cuadrillado en relieve, medallón y dos tornillos
      g.add(lofted(inset(poly, 0.86), "procwood", { ...gAx, half: () => zh * 1.04, oval: 3, n: 6, wear: 1.12 }));
      const field: Pt[] = [at(0.17, 0.5), at(0.3, 0.8), at(0.72, 0.8), at(0.87, 0.5), at(0.72, 0.2), at(0.3, 0.2)];
      plates(g, fillet(field, 0.008, 3), zh * 1.04 - 0.002, 0.0026, "proccheck", 0.0005);
      for (const t of [0.11, 0.92]) { const [x, y] = at(t); screws2(g, x, y, zh * 1.04 - 0.0002, 0.0024); }
      if (d.era === "classic") { const [x, y] = at(0.5); for (const s of [-1, 1]) g.add(turned(([[0, 0.005], [0.0009, 0.0045], [0.0009, 0.0036], [0.0004, 0.0034], [0.0004, 0]] as Pt[]).map(([u, r]) => [u * s, r] as Pt), [x, y, s * (zh * 1.04 + 0.0004)], "procsteel", 12, "z")); }
    } else {
      // Polímero: cuerpo liso con dos paños de agarre en relieve, separados por una junta, y costillas en el lomo
      const mt = poly0 ? "procgrip" : "grip";
      plates(g, fillet(subQuad(q, 0.09, 0.6, 0.2, 0.8), 0.007, 3), zh - 0.0026, 0.0034, mt, 0.0008);
      plates(g, fillet(subQuad(q, 0.64, 0.9, 0.2, 0.8), 0.007, 3), zh - 0.0026, 0.0034, mt, 0.0008);
      const a = d.grip.angle; const sale = (x: number, y: number): number | null => { let m: number | null = null; poly.forEach((p, i) => { const e = poly[(i + 1) % poly.length], ux = e[0] - p[0], uy = e[1] - p[1], D = -Math.cos(a) * uy - Math.sin(a) * ux; if (Math.abs(D) < 1e-9) return; const r = ((p[0] - x) * uy - (p[1] - y) * ux) / D, h = ((p[0] - x) * Math.sin(a) + (p[1] - y) * Math.cos(a)) / D; if (h >= 0 && h <= 1 && r > -0.012 && r < 0.02) m = Math.max(m ?? -1, r); }); return m; };
      // (22/12: cada costilla va sobre el contorno de verdad del lomo; calculadas sobre la recta quedaban enterradas dentro)
      for (let k = 0; k < 9; k++) { const [x, y] = at(0.27 + k * 0.062, 0), b = sale(x, y); if (b === null) continue; const m = block(0.0034, 0.0026, zh * 0.86, 0, 0, 0, "procgrip", 0.0007); m.position.set(x - (b - 0.0006) * Math.cos(a), y + (b - 0.0006) * Math.sin(a), 0); m.rotation.z = -a; g.add(m); }
      for (const t of rev ? [0.14, 0.86] : [0.86]) { const [x, y] = at(t); screws2(g, x, y, zh + 0.0007, 0.0021); }
    }
    // Vueltas de cinta que abrazan la forma de la empuñadura
    if (d.grip.panels === "tape" || d.extra.wrap) for (const [t, e] of [[0.18, 0.0012], [0.3, 0.0018], [0.42, 0.0013], [0.55, 0.0019], [0.67, 0.0014]]) g.add(lofted(poly, "proctape", { ...gAx, half: () => zh * (wood ? 1.04 : 1), grow: e + 0.0008, range: [t, t + 0.105], n: 1, wear: 1.15 }));
    // Brocal ensanchado en la base (abertura del cargador), con su labio
    if (!rev && d.mag.kind !== "front" && d.mag.kind !== "none") {
      const a = d.grip.angle, o = (k: number, e: number): Pt[] => [[gc.BB[0] - e + Math.sin(a) * k, gc.BB[1] + Math.cos(a) * k], [gc.BF[0] + e + Math.sin(a) * k, gc.BF[1] + Math.cos(a) * k]];
      const [b1, f1] = o(0.0075, 0.0004), [b0, f0] = o(0, 0.0022), [b2, f2] = o(0.0028, 0.0022);
      g.add(prism([b0, f0, f2, f1, b1, b2], -zh * 1.12, zh * 1.12, fm, 0.0012));
    }
    if (look.legendary) { const [x, y] = at(0.5); for (const z of [-1, 1]) g.add(turned(([[0, 0.0062], [0.0012, 0.0056], [0.0012, 0]] as Pt[]).map(([u, r]) => [u * z, r] as Pt), [x, y, z * (zh + 0.0012)], "procdisplay", 14, "z")); }
    if (d.grip.butt === "lanyard" || (d.era === "classic" && !rev)) { const [x, y] = [gc.BB[0] + 0.004, gc.BB[1] - 0.004]; g.add(bent(arcPath(x, y - 0.0015, 0.0058, 0, Math.PI * 1.75, 7), 0.0021, 0.0026, "procmetal", { closed: true })); g.add(rod(0.0026, 0.004, [x + 0.001, y + 0.0025, 0], "procmetal", 8, "y")); }
  }

  function barrel(poly: Pt[]) {
    const b = G("barrel"), [x0, x1, y0, y1] = boxOf(poly), len = x1 - x0, y = (y0 + y1) / 2;
    // Revólver de cañón largo: algo más grueso para que no parezca una varilla (proporción de los magnum reales)
    const r = ((y1 - y0) / 2) * (rev && len > 0.1 ? 1 + Math.min(0.14, (len - 0.1) * 1.6) : 1), bore = Math.min(r * 0.6, d.barrel.d * 0.34);
    if (d.barrel.shroud && !rev) {
      // Camisa perforada con aros, y el cañón asomando por la punta
      b.add(turned([[x0, 0], [x0, r], [x1 - 0.008, r], [x1 - 0.007, r * 1.06], [x1 - 0.002, r * 1.06], [x1 - 0.0005, r * 0.95], [x1 - 0.0005, r * 0.6], [x1 - 0.006, r * 0.58], [x1 - 0.006, 0]], [0, y, 0], "barrel", 18));
      b.add(barrelOf(x1 - 0.03, x1, y, 0, r * 0.45, r * 0.26, "procsteel", 12));
      const n = Math.max(1, Math.floor((len - 0.012) / 0.013)), q = (len - 0.012) / n;
      for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const o = new THREE.Group(), m = prism(cutRect(-q * 0.32, -0.0021, q * 0.32, 0.0021, 0.0019), r - 0.0006, r + 0.0003, "procpad", 0.0001); hideBack(m, 1); o.add(m); o.rotation.x = (k / 6) * Math.PI * 2; o.position.set(x0 + 0.003 + (i + 0.5) * q, y, 0); b.add(o); }
    } else {
      const prof = d.barrel.profile, grip3 = prof === "fluted" || (rev && prof === "bull"), steps: Pt[] = [];
      const thread = !rev && d.barrel.comp === "none" && !d.barrel.guard && len > 0.014 && (d.era === "modern" || d.era === "scifi");
      if (thread) { steps.push([x0, r], [x1 - 0.0135, r], [x1 - 0.013, r * 0.9]); for (let k = 0; k < 5; k++) steps.push([x1 - 0.012 + k * 0.002, r * 0.9], [x1 - 0.0114 + k * 0.002, r * 0.99], [x1 - 0.011 + k * 0.002, r * 0.99]); }
      else if (grip3) steps.push([x0, r], [x0 + len * 0.12, r], [x0 + len * 0.125, r], [x0 + len * 0.8, r], [x0 + len * 0.805, r]);
      else steps.push([x0, r * 1.05], [x0 + Math.min(0.008, len * 0.2), r * 1.05], [x0 + Math.min(0.0095, len * 0.25), r * 0.98], [x1 - 0.007, r * 0.98], [x1 - 0.006, r * 1.04]);
      b.add(barrelOf(x0, x1, y, 0, r, bore, "procsteel", 18, steps, grip3 ? [6, 0.14, x0 + len * 0.125, x0 + len * 0.8] : undefined));
      if (rev) revSight(b, d, x0, len, y, r, look);
      if (len > 0.03) for (const s of [-1, 1]) b.add(box(Math.min(0.02, len * 0.4), r * 0.4, 0.0005, x0 + len * 0.5, y, s * r * (grip3 ? 0.99 : 0.98), "procengrave"));
    }
    if (d.extra.wrap && !rev) for (const k of [0, 1]) b.add(rod(r * (1.2 + k * 0.08), Math.min(0.011, len * 0.3), [x0 + len * 0.25 + k * Math.min(0.009, len * 0.26), y, 0], "proctape", 14));
  }

  function handguard(poly: Pt[], hw: number) {
    // Cuadrilátero [atrás-abajo, delante-abajo, delante-arriba, atrás-arriba]: `u` a lo largo, `v` hacia arriba
    const g = G("front"), classic = d.era === "classic", skin = classic ? "procwood" : d.era === "rustic" ? "procmetal" : "proctape", [x0, x1] = boxOf(poly), len = x1 - x0;
    const P = (u: number, v: number) => inQuad(poly, v, u), Q = (u0: number, u1: number, v0: number, v1: number): Pt[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
    if (classic) {
      // Clásica: guardamanos de madera con canales para los dedos y casquillo de acero
      g.add(lofted(poly, skin, { half: () => hw, rTop: 1, rBot: 1, segs: 4, n: 4, oval: 2.8 }));
      for (const r of [[0, 0.05], [0.94, 1]] as Pt[]) g.add(lofted(poly, "procmetal", { half: () => hw, rTop: 1, rBot: 1, segs: 4, n: 1, oval: 2.8, range: r, grow: 0.0008 }));
      for (const v of [0.4, 0.58]) plates(g, Q(0.13, 0.87, v, v + 0.1), hw - 0.0003, 0.0005, "procpad", 0.0001);
      return;
    }
    // Hueco: núcleo oscuro, solera y techo, costados con ventanas por las que se ve dentro y tapa delantera
    const shell = 0.0028, n = Math.max(2, Math.round(len / 0.02));
    g.add(prism(Q(0.02, 0.97, 0.12, 0.88), -hw + shell, hw - shell, "procpad", 0.0008));
    g.add(lofted(Q(0, 1, 0.68, 1), skin, { half: () => hw, rTop: 1, rBot: 0, segs: 5, n: 2, soft: [0, 0.002] })); g.add(lofted(Q(0, 1, 0, 0.32), skin, { half: () => hw, rTop: 0, rBot: 1, segs: 5, n: 2, soft: [0, 0.002] })); // (techo y solera de media caña)
    const hs: Pt[][] = []; for (let i = 0; i < n; i++) { const a = 0.07 + (0.86 * i) / n, b = a + (0.86 / n) * 0.62, k = 0.05; hs.push([P(a, 0.36), P(b, 0.36), P(b + k, 0.64), P(a + k, 0.64)]); }
    plates(g, Q(0, 0.985, 0.255, 0.745), hw - shell, shell, skin, 0.0009, hs);
    g.add(lofted(Q(0.97, 1.015, 0.03, 0.97), "procmetal", { half: () => hw * 0.94, rTop: 1, rBot: 1, segs: 5, n: 1, soft: [0, 0.0015] }));
    for (const u of [0.05, 0.93]) { const [x, y] = P(u, 0.73); screws2(g, x, y, hw - 0.0005, 0.0017); }
    // Raíl inferior, pegado a la solera y siguiendo su inclinación (antes eran dientes sueltos por debajo)
    const [ax, ay] = P(0.1, 0), [bx, byy] = P(0.92, 0), m = railStrip(Math.hypot(bx - ax, byy - ay), 0.0062, w * 0.62, "procmetal", 0.0092), o = new THREE.Group(); m.rotation.x = Math.PI; o.add(m); o.position.set(ax, ay + 0.0008, 0); o.rotation.z = Math.atan2(byy - ay, bx - ax); g.add(o);
  }

  function comp(poly: Pt[], hw: number) {
    const c = G("barrel"), [x0, x1, y0, y1] = boxOf(poly), yc = by, ported = d.barrel.comp === "ported";
    if (rev) {
      // Revólver: compensador torneado con tres puertos arriba y los suyos a los lados
      const rr = (y1 - y0) / 2, y = (y0 + y1) / 2;
      c.add(barrelOf(x0, x1, y, 0, rr, d.barrel.d * 0.36, "procsteel", 18, [[x0, rr * 0.9], [x0 + 0.003, rr * 0.9], [x0 + 0.004, rr], [x0 + 0.007, rr], [x0 + 0.0078, rr * 0.93], [x0 + 0.009, rr * 0.93], [x0 + 0.0098, rr]]));
      for (let k = 0; k < (ported ? 3 : 2); k++) for (const a of [-0.75, 0, 0.75]) { const o = new THREE.Group(), m = prism(cutRect(-0.0018, -0.0034, 0.0018, 0.0034, 0.0012), rr - 0.0003, rr + 0.0004, "procpad", 0.0001); hideBack(m, 1); o.add(m); o.rotation.x = -Math.PI / 2 + a; o.position.set(x0 + 0.0135 + k * 0.0062, y, 0); c.add(o); }
      return;
    }
    // Bloque hueco: costados con ventanas pasantes, techo con puertos, tapas y el tubo por dentro
    const t = 0.0026, P = (u: number, v: number) => inQuad(poly, v, u), Q = (u0: number, u1: number, v0: number, v1: number): Pt[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], len = x1 - x0;
    const hs = ported ? [0, 1, 2].map((k) => { const u = 0.18 + k * 0.24; return [P(u, 0.24), P(u + 0.12, 0.24), P(u + 0.2, 0.76), P(u + 0.08, 0.76)]; }) : [Q(0.26, 0.76, 0.24, 0.76)];
    plates(c, Q(0, 1, 0.04, 0.96), hw - t, t, "procsteel", 0.0011, hs);
    for (const [v0, v1] of [[0, 0.17], [0.83, 1]]) c.add(prism(Q(0.01, 0.99, v0, v1), -hw * 0.93, hw * 0.93, "procsteel", 0.0014));
    for (const u of [0.05, ported ? 0.87 : 0.84]) { const xa = x0 + len * u; c.add(prism(rectP(xa, y0 + 0.002, xa + len * 0.1, y1 - 0.003), -hw + t * 0.6, hw - t * 0.6, "procsteel", 0.0006)); }
    c.add(barrelOf(x0, x1 + 0.0008, yc, 0, d.barrel.d * 0.5, d.barrel.d * 0.34, "procpad", 14));
    c.add(turned([[-0.003, d.barrel.d * 0.62], [0.0006, d.barrel.d * 0.62], [0.0012, d.barrel.d * 0.54], [0.0012, d.barrel.d * 0.36]], [x1, yc, 0], "procmetal", 14));
    for (let k = 0; k < (ported ? 3 : 2); k++) { const [x, y] = P(0.26 + k * 0.22, 1); c.add(block(0.0034, 0.001, hw * 1.1, x, y - 0.0002, 0, "procpad", 0.0002)); }
    screws2(c, x0 + 0.0045, y0 + 0.004, hw, 0.0017);
  }

  function hammer(poly: Pt[], depth: number) {
    const hm = G("trigger"), [xb, xf, yb, yt] = boxOf(poly), m = look.legendary ? "procdisplay" : "procsteel", z = depth / 2, H = yt - yb;
    if (d.hammer === "ring") hm.add(prism([[xb + 0.001, yb + 0.001], [xf, yb], [xf, yt - 0.003], [xf - 0.003, yt], [xb + 0.002, yt], [xb - 0.0008, yt - 0.0025], [xb - 0.0008, yt - 0.006]], -z, z, m, 0.0007, [ringP(xb + 0.0046, yt - 0.0046, 0.0024, 9)]));
    else if (d.hammer === "spur") {
      // Espuela curva con el pulgar estriado
      hm.add(prism([[poly[3][0], yb], [xf, yb + H * 0.06], [xf, yt - 0.002], [xf - 0.0025, yt], [xb + 0.004, yt - 0.0004], [xb, yt + 0.001], [xb - 0.0006, yt - 0.0008], [xb + 0.0028, yt - H * 0.28], [xb + 0.0062, yt - H * 0.5]], -z, z, m, 0.0007));
      for (let k = 0; k < 4; k++) hm.add(block(0.0008, 0.0009, depth * 1.12, xb + 0.0012 + k * 0.0017, yt + 0.0006 - k * 0.0003, 0, m, 0.0002));
    } else hm.add(prism([[xb + 0.001, yb], [xf, yb], [xf, yt - 0.002], [xf - 0.002, yt], [xb + 0.001, yt - 0.001], [xb, yt - 0.003]], -z, z, m, 0.0007));
    screws2(hm, xf - 0.0018, yb + H * 0.3, z, 0.0015);
  }

  /** Remate superior apoyado en el lomo real de la corredera; donde el lomo cae mucho, puente con ventanas. */
  function saddle(s: THREE.Object3D, x0: number, x1: number, y: number, depth: number, name: string) {
    const n = 24, lo: Pt[] = [], hs: Pt[][] = []; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; lo.push([x, Math.min(topAt(x), h) - 0.0012]); }
    const deep = lo.filter(([, q]) => y - q > 0.0095); // (tramo hundido: se aligera)
    if (deep.length > 3) { const a = deep[0][0] + 0.004, b = deep[deep.length - 1][0] - 0.004, k = Math.max(1, Math.floor((b - a) / 0.016)), q = (b - a) / k; if (b - a > 0.01) for (let i = 0; i < k; i++) { const xa = a + i * q + 0.0015, xb = a + (i + 1) * q - 0.0015, f = Math.max(topAt(xa), topAt(xb), topAt((xa + xb) / 2)); if (y - f > 0.007) hs.push(cutRect(xa, f + 0.0006, xb, y - 0.0032, 0.002)); } }
    s.add(prism([...lo, [x1, y], [x0, y]], -depth / 2, depth / 2, name, 0.0006, hs));
  }
  function top(poly: Pt[], depth: number) {
    const s = G(rev ? "barrel" : "slide"), [x0, x1, y0, y1] = boxOf(poly);
    if (rev) {
      // Banda del cañón: maciza o ventilada (postes con el hueco abierto), con la línea antirreflejos encima
      if (d.cyl!.rib === "vent" && y1 - y0 > 0.0035) {
        s.add(prism(rectP(x0, y1 - 0.0024, x1, y1), -depth / 2, depth / 2, "procsteel", 0.0006));
        for (let x = x0 + 0.006; x < x1 - 0.003; x += 0.0165) s.add(prism([[x - 0.0026, y0 - 0.001], [x + 0.0026, y0 - 0.001], [x + 0.0016, y1 - 0.0018], [x - 0.0016, y1 - 0.0018]], -depth * 0.38, depth * 0.38, "procsteel", 0.0005));
      } else s.add(prism(poly, -depth / 2, depth / 2, "procsteel", 0.0008));
      s.add(box(x1 - x0 - 0.016, 0.0005, depth * 0.4, (x0 + x1) / 2 - 0.004, y1 + 0.0001, 0, "procpad"));
      return;
    }
    if (d.slide.top === "rail") {
      saddle(s, x0, x1, h + 0.0012, w * 0.5, "procmetal");
      const m = railStrip(x1 - x0, 0.0064, w * 0.62, "procmetal", 0.0092); m.position.set(x0, h + 0.0006, 0); s.add(m);
      railAt = new THREE.Vector3((x0 + x1) / 2, h + 0.007, 0); railLength = x1 - x0; sightY = h + 0.007;
    } else if (d.slide.top === "rib") {
      // Banda de tiro: acaba antes de los escalones hondos (antes seguía en el aire hasta la boca)
      let xe = x0 + 0.01; while (xe < x1 && h - topAt(xe + 0.002) < h * 0.3) xe += 0.002;
      saddle(s, x0, Math.min(xe, x1), y1, depth, "procmetal"); s.add(box((Math.min(xe, x1) - x0) * 0.8, 0.0005, depth * 0.45, (x0 + Math.min(xe, x1)) / 2, y1 + 0.0001, 0, "procpad"));
    } else if (d.slide.top === "optic") {
      // Óptica integrada (sci-fi): carcasa con costados cajeados, aros y lente
      const z = depth / 2, ya = h + 0.0045, yb = y1 - 0.003, m = (poly[2][0] + poly[3][0]) / 2, yc = h + 0.014;
      s.add(lofted(poly, "slide", { half: () => z, rTop: 1, rBot: 0.2, segs: 5, n: 3, fr: 0.008, soft: 0.003 })); saddle(s, x0, x1, h + 0.003, w * 0.7, "procmetal");
      plates(s, cutRect(poly[3][0] + 0.005, ya, poly[2][0] - 0.004, yb, 0.003), z - 0.0002, 0.0012, "slide", 0.0006, [cutRect(poly[3][0] + 0.009, ya + 0.004, poly[2][0] - 0.008, yb - 0.004, 0.002)]);
      for (const [x, q] of [[poly[3][0] - 0.001, -1], [poly[2][0] + 0.001, 1]]) { const f = turned(([[-0.006, 0.0082], [0.0012, 0.0082], [0.002, 0.0076], [0.002, 0.0066], [0, 0.0064]] as Pt[]).map(([u, r]) => [u * q, r] as Pt), [x, yc, 0], "procmetal", 16); s.add(f); s.add(turned(([[0, 0.0065], [0.0002, 0]] as Pt[]).map(([u, r]) => [u * q, r] as Pt), [x, yc, 0], "procdisplay", 14)); }
      s.add(turned([[0, 0.004], [0.003, 0.0036], [0.003, 0]], [m, y1 - 0.0006, 0], "procmetal", 10, "y"));
      sightY = h + 0.014;
    }
    // ("high": las miras altas ya se ponen en la corredera)
  }
}

/** Armazón del revólver: ventana del tambor, puente con alza, escudo, placa lateral atornillada, retén y grúa. */
function buildRevolverFrame(g: THREE.Object3D, d: PistolDesign, poly: Pt[], depth: number, look: PistolLook) {
  const rf = revFrame(d), c = d.cyl!, zh = depth / 2, fh = d.frame.h;
  // Por secciones, redondeado arriba (puente) y abajo, con la ventana del tambor abierta
  g.add(lofted(poly, "frame", { half: () => zh, rTop: 0.9, rBot: 0.7, segs: 4, n: 7, wear: 1.22, fr: 0.007, hole: { x0: rf.xc0 - 0.0005, x1: rf.xc1 + 0.0005, y0: rf.cy - c.r - 0.0008, y1: rf.cy + c.r + 0.0008 } }));
  rearNotch(g, 0.011, 0.018, rf.top - 0.0012, depth * 0.95, 0.0052, "procmetal");
  g.add(box(rf.xf - 0.01, 0.0008, 0.0006, rf.xf / 2, rf.top - 0.003, -(zh + 0.0002), "procengrave"));
  // Escudo de retroceso: el abultamiento redondo que tapa los culotes por detrás del tambor
  const R = c.r * 0.86, xs = rf.xc0 - 0.0012, arc: Pt[] = [];
  for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 + (k / 8) * Math.PI; arc.push([xs + Math.cos(a) * Math.min(R, 0.0165), rf.cy + Math.sin(a) * R]); }
  plates(g, arc, zh - 0.003, 0.0058, "frame", 0.0016);
  // Placa lateral de los mecanismos con dos tornillos, bajo la ventana
  const px0 = 0.0005, px1 = Math.max(px0 + 0.016, rf.xc1 - 0.012), py1 = Math.min(rf.cy - c.r - 0.002, -0.0016), py0 = -fh + 0.0024, pmx = (px0 + px1) / 2, pmy = (py0 + py1) / 2, z = zh + 0.0006;
  plates(g, cutRect(px0, py0, px1, py1, 0.0025), zh - 0.0002, 0.0008, "frame", 0.0004);
  screws2(g, px0 + 0.0042, pmy, z, 0.0021); screws2(g, px1 - 0.0042, pmy, z, 0.0021);
  // Retén del tambor (izquierda, estriado) y grúa por delante, con su eje
  const ly = rf.cy + c.r * 0.1, latch = prism([[-0.002, ly - 0.0035], [0.007, ly - 0.0028], [0.007, ly + 0.0028], [-0.002, ly + 0.0035]], -zh - 0.0052, -zh - 0.002, "procmetal", 0.0008); hideBack(latch, -1); g.add(latch);
  for (let k = 0; k < 3; k++) g.add(block(0.0009, 0.005, 0.0008, -0.0004 + k * 0.0021, ly, -zh - 0.0054, "procmetal", 0.0002));
  plates(g, cutRect(rf.xc1 + 0.0012, rf.cy - c.r * 0.42, rf.xf - 0.0006, rf.cy + c.r * 0.34, 0.0016), zh - 0.0002, 0.0009, "frame", 0.0004); screws2(g, (rf.xc1 + rf.xf) / 2, rf.cy - c.r * 0.16, zh + 0.0005, 0.0017);
  // Variación por era (solo detalle; no cambia ninguna medida del diseño)
  if (d.era === "classic") for (const s of [-1, 1]) g.add(box(px1 - px0 - 0.014, (py1 - py0) * 0.5, 0.0004, pmx, pmy, s * (z + 0.0001), "procengrave"));
  else if (d.era === "rustic") for (const [x, y] of [[rf.xc1 + 0.004, rf.top - 0.0042], [0.004, rf.top - 0.0085]] as Pt[]) screws2(g, x, y, zh - 0.0003, 0.002); // pernos pasantes
  else if (d.era === "scifi") for (const dy of [0.0016, -0.0012]) for (const s of [-1, 1]) g.add(box(px1 - px0 - 0.014, 0.0009, 0.0005, pmx, pmy + dy, s * (z + 0.0002), "procdisplay")); // filetes de acabado
  if (look.rich) for (const s of [-1, 1]) g.add(box(rf.xc1 - rf.xc0, 0.0009, 0.0005, (rf.xc0 + rf.xc1) / 2, rf.top - 0.0021, s * (zh * 0.86), "procdisplay")); // rarezas altas: filete en el puente
}
/** Varilla del eyector: muelle, casquillo, cabeza moleteada y pivote; con tetón completo solo asoman buje y pasador. */
function revEjector(g: THREE.Object3D, d: PistolDesign, look: PistolLook) {
  const rf = revFrame(d), c = d.cyl!, bl = d.barrel.ext, x0 = rf.xc1, x1 = x0 + Math.min(bl * 0.8, 0.012 + bl * 0.7), ln = x1 - x0;
  if (c.lug === "full") { g.add(turned([[0, 0.0044], [0.004, 0.0044], [0.005, 0.0036], [0.005, 0]], [x1 - 0.006, rf.cy, 0], "procmetal", 10)); screws2(g, x1 - 0.0045, rf.cy, d.slide.w * 0.5, 0.0016); return; }
  const p: Pt[] = [[0, 0.0028]];
  if (c.lug === "none") { const e = ln * 0.42, n = Math.max(3, Math.min(7, Math.floor(e / 0.0034))); for (let k = 0; k < n; k++) { const u = 0.001 + (e * k) / n; p.push([u, 0.0028], [u + 0.0005, 0.0041], [u + (e / n) * 0.55, 0.0041], [u + (e / n) * 0.62, 0.0028]); } }
  p.push([ln - 0.0065, 0.0028], [ln - 0.006, 0.005], [ln - 0.0045, 0.005], [ln - 0.0042, 0.0043], [ln - 0.0032, 0.0043], [ln - 0.0029, 0.005], [ln - 0.0014, 0.005], [ln - 0.0004, 0.0042], [ln - 0.0004, 0]);
  g.add(turned(p, [x0, rf.cy, 0], look.rich ? "procsteel" : "procmetal", 10));
  screws2(g, x0 + 0.0016, rf.cy, d.slide.w * 0.5, 0.0014);
}
/** Punto de mira del revólver: base en rampa con estriado y hoja cuya punta queda en la línea de mira del alza. */
function revSight(b: THREE.Object3D, d: PistolDesign, x0: number, len: number, y: number, r: number, look: PistolLook) {
  const c = d.cyl!, line = revFrame(d).top + 0.004, yt = (c.rib !== "none" ? Math.max(revFrame(d).top, y + r + 0.003) : y + r) - 0.0004, xm = x0 + len - 0.008, n = Math.min(0.02, len * 0.45), k = 0.0032;
  b.add(prism([[xm - n * 0.75, yt - 0.001], [xm + 0.0045, yt - 0.001], [xm + 0.0045, yt + 0.001], [xm + 0.0035, yt + 0.0016], [xm - n * 0.6, yt + 0.0008]], -k / 2 - 0.0006, k / 2 + 0.0006, "procsteel", 0.0005));
  const base = Math.max(yt + 0.0008, line - 0.0052); // (pedestal hasta la hoja: con cañón bajo la hoja sola parecía una aleta)
  if (base > yt + 0.0014) b.add(prism([[xm - n * 0.55, yt], [xm + 0.0042, yt], [xm + 0.0036, base], [xm - n * 0.38, base]], -k * 0.7, k * 0.7, "procsteel", 0.0007));
  b.add(prism([[xm - n * 0.36, base - 0.0003], [xm + 0.0034, base - 0.0003], [xm + 0.003, line], [xm + 0.0002, line], [xm - n * 0.3, base + 0.0012]], -k * 0.36, k * 0.36, d.era === "classic" ? "procmetal" : "procsteel", 0.0003));
  if (look.rich) b.add(box(0.0009, (line - yt) * 0.5, 0.0009, xm - 0.0002, line - (line - yt) * 0.32, 0, "procdisplay")); // inserto del punto (rarezas altas)
}
/**
 * Tambor del revólver: manto con acanaladuras de verdad (se hunden y mueren en curva hacia atrás), cara delantera con las
 * recámaras abiertas y, por detrás, los culotes de los cartuchos, la estrella extractora y las muescas del trinquete.
 */
function buildCylinder(g: THREE.Object3D, d: PistolDesign, poly: Pt[], look: PistolLook) {
  const [x0, x1, y0, y1] = boxOf(poly), y = (y0 + y1) / 2, len = x1 - x0, R = d.cyl!.r, N = 6, D = Math.PI / 180;
  /** Radio del manto en el ángulo `a` (0 = arriba), con la acanaladura a la hondura `k`. */
  const rad = (a: number, k: number, r = R) => { const s = Math.PI * 2 / N, q = Math.abs((((a - s / 2) % s) + s * 1.5) % s - s / 2) / (17 * D); return r - (q < 1 ? k * R * 0.17 * Math.sqrt(1 - q * q) : 0); };
  const angs: number[] = []; for (let i = 0; i < N; i++) for (const o of [-30, -17, -13, -7, 0, 7, 13, 17]) angs.push((i * 60 + 30 + o) * D);
  const st: [number, number, number][] = [[0, 0, 0], [0, R - 0.0012, 0], [0.0012, R, 0], [len * 0.27, R, 0], [len * 0.31, R, 0.55], [len * 0.39, R, 0.9], [len * 0.5, R, 1], [len - 0.0012, R, 1], [len, R - 0.0012, 1]];
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let i = 0; i + 1 < st.length; i++) for (let j = 0; j < angs.length; j++) {
    const a = angs[j], b = j + 1 < angs.length ? angs[j + 1] : angs[0] + Math.PI * 2, A = st[i], B = st[i + 1], du = B[0] - A[0], e = 1e-3;
    const V = (s: [number, number, number], t: number, inn: number) => {
      const r = s[1] ? rad(t, s[2], s[1]) : 0, t2 = t + inn * e, mid = A[1] && B[1] ? 1 : 0, r2 = (A[1] ? rad(t2, A[2], A[1]) : 0), r3 = rad(t2, B[2], B[1]), dr = mid ? (r3 - r2) / Math.max(du, 1e-6) : 0;
      const da = mid ? (rad(t2, s[2], s[1]) - rad(t2 + inn * e, s[2], s[1])) / (-inn * e) / Math.max(r, 1e-4) : 0;
      let nx = du < 1e-7 ? -1 : -dr, nr = du < 1e-7 ? 0 : 1, na = du < 1e-7 ? 0 : -da; const l = Math.hypot(nx, nr, na); nx /= l; nr /= l; na /= l;
      return { p: [x0 + s[0], y + r * Math.cos(t), r * Math.sin(t)], n: [nx, nr * Math.cos(t) - na * Math.sin(t), nr * Math.sin(t) + na * Math.cos(t)] };
    };
    const p = V(A, a, 1), q = V(B, a, 1), u = V(B, b, -1), v = V(A, b, -1), k = i === 1 || i === st.length - 2 ? 1.45 : 1;
    for (const T of A[1] ? [[p, q, u], [p, u, v]] : [[p, q, u]]) {
      const [m, n, o] = T, c1 = [0, 1, 2].map((z) => n.p[z] - m.p[z]), c2 = [0, 1, 2].map((z) => o.p[z] - m.p[z]);
      const f = (c1[1] * c2[2] - c1[2] * c2[1]) * m.n[0] + (c1[2] * c2[0] - c1[0] * c2[2]) * m.n[1] + (c1[0] * c2[1] - c1[1] * c2[0]) * m.n[2];
      for (const W of f < 0 ? [m, o, n] : [m, n, o]) { pos.push(...W.p); nor.push(...W.n); col.push(k, k, k); }
    }
  }
  const mk = (p: number[], n: number[], c: number[], name: string) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); q.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((p.length / 3) * 2).fill(0.5), 2)); return new THREE.Mesh(q, tag(name)); };
  g.add(mk(pos, nor, col, "procsteel"));
  // Cara delantera con las seis recámaras abiertas
  const at = R * 0.58, cr = R * 0.22, shape = new THREE.Shape(angs.map((a) => { const r = rad(a, 1, R - 0.0012); return new THREE.Vector2(-r * Math.sin(a), r * Math.cos(a)); })), cen = Array.from({ length: N }, (_, i) => i * 60 * D);
  for (const a of cen) shape.holes.push(new THREE.Path(ringP(-at * Math.sin(a), at * Math.cos(a), cr, 10).map(([p, q]) => new THREE.Vector2(p, q))));
  const fg = new THREE.ShapeGeometry(shape, 1).toNonIndexed(), fp = fg.attributes.position, P: number[] = [];
  for (let i = 0; i < fp.count; i++) P.push(x1, y + fp.getY(i), -fp.getX(i));
  g.add(mk(P, P.map((_, i) => (i % 3 ? 0 : 1)), P.map(() => 1), "procsteel"));
  const vb = 0.0011;
  for (const a of cen) {
    const cy = y + at * Math.cos(a), cz = at * Math.sin(a);
    g.add(turned([[0, cr * 1.04], [-0.0009, cr * 0.9], [-0.013, cr * 0.9], [-0.013, 0]], [x1, cy, cz], "procpad", 10));
    g.add(turned([[0.0004, cr * 1.24], [-vb * 0.6, cr * 1.24], [-vb, cr * 1.12], [-vb, cr * 0.5], [-vb * 0.55, cr * 0.44], [-vb * 0.55, 0]], [x0, cy, cz], "procmetal", 10)); // culote con su pistón
    // Muesca del trinquete, en la banda trasera del manto
    const n = new THREE.Group(), m = prism(cutRect(-0.0022, -0.0014, 0.0022, 0.0014, 0.0008), R - 0.0003, R + 0.0002, "procpad", 0.0001); hideBack(m, 1); n.add(m); n.rotation.x = a - Math.PI / 2; n.position.set(x0 + len * 0.15, y, 0); g.add(n);
    // Estrella extractora: una púa entre culote y culote
    const cl = new THREE.Group(); cl.add(prism([[-R * 0.05, 0], [R * 0.05, 0], [R * 0.035, R * 0.62], [-R * 0.035, R * 0.62]], -0.0009, 0.0004, "procsteel", 0.0003)); const w = new THREE.Group(); cl.rotation.y = Math.PI / 2; w.add(cl); w.rotation.x = a + Math.PI / N; w.position.set(x0, y, 0); g.add(w);
    if (look.rich) { const f = new THREE.Group(), i = prism(cutRect(x0 + len * 0.56, -0.0008, x1 - 0.004, 0.0008, 0.0006), R - 0.0002, R + 0.00035, "procdisplay", 0.0001); hideBack(i, 1); f.add(i); f.rotation.x = a - Math.PI / 2; f.position.y = y; g.add(f); } // rarezas altas: filete entre acanaladuras
  }
  g.add(turned([[0.0004, R * 0.33], [-0.0014, R * 0.33], [-0.0014, R * 0.22], [-0.0028, R * 0.18], [-0.0028, 0]], [x0, y, 0], "procmetal", 12)); // cubo con el trinquete
  g.add(turned([[-0.0004, R * 0.3], [0.0008, R * 0.27], [0.0008, 0]], [x1, y, 0], "procmetal", 12)); // tope delantero
}
/** Cargador: cuerpo con costados en relieve y testigos, y base con labio; el de tambor, torneado con radios y llave. */
function buildMag(g: THREE.Object3D, d: PistolDesign, poly: Pt[], depth: number) {
  const hw = depth / 2, K = d.mag.kind;
  if (K === "drum" && poly.length === 8) {
    const cx = poly.reduce((s, q) => s + q[0], 0) / 8, cy = poly.reduce((s, q) => s + q[1], 0) / 8, m = drumMag(depth / 2, 0.036, 0, "magazine", 28);
    m.position.set(cx, cy, 0); m.rotation.z = -magFrame(d).a; g.add(m);
    return;
  }
  const quad = poly.length === 4;
  if (quad) {
    g.add(lofted(poly, "magazine", { origin: [(poly[0][0] + poly[1][0]) / 2, (poly[0][1] + poly[1][1]) / 2], angle: downAxis(magFrame(d).a), half: () => hw, rTop: 0.6, rBot: 0.6, segs: 4, n: 2 }));
    if (K === "drum") return; // (el cuello del tambor no lleva base: encaja en el brocal)
    if (K !== "flush") {
      // Costados en relieve con los testigos abiertos y los cartuchos detrás
      const n = K === "stick" || K === "front" ? 4 : 2, hs = Array.from({ length: n }, (_, k) => { const [x, y] = inQuad(poly, 0.26 + (k / n) * 0.62, 0.42); return ringP(x, y, 0.0017, 7); });
      plates(g, subQuad(poly, 0.04, 0.93, 0.17, 0.83), hw - 0.0002, 0.0009, "magazine", 0.0004, hs);
      plates(g, subQuad(poly, 0.2, 0.9, 0.34, 0.5), hw - 0.0002, 0.0004, "procpad", 0.0001);
      for (let k = 0; k < 3; k++) g.add(prism(subQuad(poly, 0.5 + k * 0.13, 0.54 + k * 0.13, -0.045, 0.12), -hw * 0.6, hw * 0.6, "magazine", 0.0004)); // costillas del dorso
    }
  } else {
    // Curvo: cuerpo a tramos con dos nervios que siguen la curva
    g.add(prism(fillet(poly, 0.004, 2), -hw, hw, "magazine", 0.0032));
    const m = poly.length / 2, F = poly.slice(0, m), B = poly.slice(m).reverse(), row = (s: number): Pt[] => F.map((f, i) => [f[0] + (B[i][0] - f[0]) * s, f[1] + (B[i][1] - f[1]) * s]);
    for (const [a, b] of [[0.17, 0.38], [0.6, 0.81]]) plates(g, [...row(a).slice(1), ...row(b).slice(1).reverse()], hw - 0.0002, 0.0011, "magazine", 0.0005);
  }
  // Base del cargador: más ancha, con su labio y una costilla
  const half = Math.floor(poly.length / 2), p0 = quad ? poly[3] : poly[half], p1 = quad ? poly[2] : poly[half - 1];
  const ang = K === "curved" ? magFrame(d).a - 0.6 : magFrame(d).a, ux = Math.cos(ang), uy = -Math.sin(ang), dx = -Math.sin(ang), dy = -Math.cos(ang);
  const at = (p: Pt, e: number, k: number): Pt => [p[0] + ux * e + dx * k, p[1] + uy * e + dy * k];
  g.add(prism([at(p1, 0.0015, 0), at(p0, -0.0015, 0), at(p0, -0.0024, 0.0016), at(p0, -0.0018, 0.0045), at(p1, 0.003, 0.0045), at(p1, 0.0036, 0.0016)], -depth * 0.625, depth * 0.625, "procpad", 0.0009));
  plates(g, [at(p1, -0.003, 0.0034), at(p0, 0.003, 0.0034), at(p0, 0.003, 0.0016), at(p1, -0.003, 0.0016)], depth * 0.625 - 0.0002, 0.0007, "procpad", 0.0002);
}
