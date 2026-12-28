// Malla de las armas largas generadas por código (longgen.ts). Cada pieza del perfil se levanta por secciones
// (loft.ts) con cantos redondeados o biselados según la era, y lleva sus detalles: ventana de expulsión, palanca de
// carga, miras, tornillos, remaches, ranuras de refrigeración, eslabones de cinta, nervios de cargador, cantonera…
// Materiales por era (formas y materiales, no solo color):
//   clásica = acero pavonado y madera; moderna = polímero, raíles y ranuras; rústica = chapa, óxido, cinta y remiendos;
//   sci-fi = carcasas anguladas con juntas de panel y carenados (sin luces salvo en legendarias).
import * as THREE from "three";
import { longFeedX, longFrame, longPolys, type LongDesign, type LPoly, type Pt } from "./longgen";
import { arcPath, cutPoly, fillet, guardPath, loftPoly, sweep } from "./loft";
import { band, barrelOf, block, cutRect, drumMag, hideBack, prism, railStrip, rectP, ringP, rod, screw, screws2, sides, tag, turned } from "./detail";
import type { PartRole } from "./types";

const loft = (p: LPoly, name: string, rTop: number, rBot: number, segs = 2, n = 26, o: Partial<Parameters<typeof loftPoly>[1]> & { fr?: number | ((p: Pt) => number) } = {}) =>
  new THREE.Mesh(loftPoly(fillet(p.poly, o.fr ?? 0.006, 2), { half: () => p.depth / 2, rTop, rBot, segs: Math.min(o.oval ? 3 : 4, segs), n, wear: 1.3, ...o }), tag(name));
const downAxis = (a: number) => Math.atan2(-Math.cos(a), -Math.sin(a));
/** Caja de un polígono: [x0, x1, y0, y1]. */
const boxOf = (p: Pt[]): [number, number, number, number] => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
/** Anilla de correa: aro de varilla en el plano del costado. */
const loop = (g: THREE.Object3D, x: number, y: number, r = 0.008) => g.add(new THREE.Mesh(sweep(arcPath(x, y, r, 0, Math.PI * 1.75, 7), 0.0022, 0.004, { closed: true }), tag("procmetal")));
/** Cantonera de goma con el dorso estriado, siguiendo la trasera de la culata. */
const buttPad = (g: THREE.Object3D, x: number, y0: number, y1: number, d: number, t = 0.013) => {
  const n = Math.max(4, Math.round((y1 - y0) / 0.009)), p: Pt[] = [[x + t, y0 + 0.002], [x + t, y1 - 0.002]];
  for (let i = n - 1; i >= 0; i--) { const a = y0 + ((y1 - y0) * i) / n, h = (y1 - y0) / n; p.push([x, a + h * 0.85], [x, a + h * 0.35], [x + 0.0012, a + h * 0.2], [x + 0.0012, a]); }
  g.add(prism(p, -d / 2, d / 2, "procpad", 0.002));
  g.add(prism(rectP(x + t, y0 + 0.001, x + t + 0.0035, y1 - 0.001), -d * 0.485, d * 0.485, "procmetal", 0.0008)); // chapa de montaje
};
/** Alza de mirilla abatible: base, soporte y placa con su orificio (la línea de mira pasa por él). */
const rearSight = (g: THREE.Object3D, x: number, y: number, line: number) => {
  g.add(block(0.018, 0.005, 0.02, x + 0.003, y + 0.0025, 0, "procmetal")); g.add(rod(0.0024, 0.024, [x, y + 0.004, -0.012], "procmetal", 8, "z"));
  const h = line - y, m = prism([[-0.006, 0.002], [0.006, 0.002], [0.007, h], [0.0045, h + 0.0055], [-0.0045, h + 0.0055], [-0.007, h]], -0.0013, 0.0013, "procmetal", 0.0006, [ringP(0, h, 0.0026, 10)]);
  m.rotation.y = Math.PI / 2; m.position.set(x, y, 0); g.add(m);
};
/** Punto de mira: base, dos orejas protectoras y el poste, cuya punta queda en la línea. */
const frontSight = (g: THREE.Object3D, x: number, y: number, line: number, w = 0.02) => {
  g.add(block(0.018, 0.005, w, x - 0.002, y + 0.0025, 0, "procmetal"));
  for (const s of [-1, 1]) g.add(prism([[x - 0.006, y + 0.003], [x + 0.006, y + 0.003], [x + 0.003, line + 0.005], [x - 0.002, line + 0.005]], s * (w / 2 - 0.0028), s * (w / 2), "procmetal", 0.0007));
  g.add(prism([[x - 0.0022, y + 0.003], [x + 0.0022, y + 0.003], [x + 0.001, line], [x - 0.001, line]], -0.0011, 0.0011, "procmetal", 0.0004));
};
/** Una ranura alargada (contorno para huecos). */
const slotP = (x: number, y: number, len: number, h: number): Pt[] => cutRect(x - len / 2, y - h / 2, x + len / 2, y + h / 2, h * 0.42);

/** Suaviza de 0 a 1. */
const ease = (t: number) => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q); };
/** Contorno esculpido del cajón, dentro del rectángulo del diseño. */
function sculpt(d: LongDesign, poly: Pt[], polys: LPoly[]): Pt[] {
  const f = longFrame(d), H = f.top - f.bot, X = f.x1, bull = d.family === "bullpup", hung = polys.filter((p) => p.role === "mag").map((p) => boxOf(p.poly)).filter((b) => b[2] < f.bot - 0.005);
  const pistol = d.grip.kind === "pistol", xm = Math.max(pistol ? d.grip.x + 0.07 : 0.066, ...hung.map((b) => b[1] + 0.014)), xr = d.grip.x - 0.022, tubeFed = d.feed.kind === "tube";
  const rail = d.top === "rail" || d.top === "optic" || d.top === "handle" || d.feed.kind === "pan" || d.feed.kind === "topbox", N = 17, lo: Pt[] = [], hi: Pt[] = [];
  const k = d.recv.style === "angular" ? 0.8 : 1;
  for (let i = 0; i <= N; i++) {
    const x = X * (0.0005 + 0.999 * (i / N)), c = cutPoly(poly, x); if (!c) continue;
    let y0 = c[0], y1 = c[1];
    if (X - xm > 0.03) y0 += ease((x - xm) / Math.min(0.07, X - xm)) * H * (tubeFed ? 0.06 : 0.17) * k; // vientre delantero
    if (!bull && pistol && xr > 0.02) y0 += ease((xr - x) / Math.min(0.045, xr)) * H * 0.13 * k; // por detrás de la empuñadura
    y1 -= ease((X * (bull ? 0.3 : 0.24) - x) / (X * (bull ? 0.3 : 0.24))) * H * (bull ? 0.1 : 0.12) * k; // caída hacia la culata
    y1 -= ease((x - X * 0.76) / (X * 0.24)) * H * (rail ? 0.05 : 0.13) * k; // y hacia el cañón
    lo.push([x, y0]); hi.push([x, Math.max(y1, y0 + H * 0.4)]);
  }
  return [...lo, ...hi.reverse()];
}

export interface BuiltLong { group: THREE.Group; parts: { object: THREE.Object3D; role: PartRole }[]; muzzle: THREE.Vector3; sightY: number; /** X del alza propia (para apuntar a través de ella), si la tiene. */ sightX: number | null; railAt: THREE.Vector3 | null; railLength: number; length: number }

export function buildLong(d: LongDesign, look: { legendary?: boolean } = {}): BuiltLong {
  const group = new THREE.Group(), roles: Record<string, THREE.Group> = {};
  const G = (role: PartRole) => (roles[role] ??= (() => { const g = new THREE.Group(); g.name = role; group.add(g); return g; })());
  const f = longFrame(d), era = d.era, w = d.recv.w;
  // Materiales por era
  const M = {
    body: era === "classic" ? "procmetal" : era === "rustic" ? "procmetal" : "proc",
    furn: era === "classic" ? "procwood" : era === "rustic" ? "procwood" : "proctape",
    grip: era === "classic" ? "proccheck" : era === "rustic" ? "proctape" : "procgrip",
  };
  const round = d.recv.style === "round" ? 1 : d.recv.style === "angular" ? 0.4 : 0.7;
  let railAt: THREE.Vector3 | null = null, railLength = 0, sightY = f.top + 0.01, sightX: number | null = null;
  const polys = longPolys(d);
  // Silueta del cajón con forma: lomo que cae hacia la culata y hacia el cañón, y vientre que sube por delante del cargador
  // y por detrás de la empuñadura. El diseño lo da como un rectángulo y, por muchas piezas que lleve encima, se seguía
  // leyendo como una caja. Va siempre por dentro del contorno del diseño: ni medidas, ni anclas, ni línea de mira cambian.
  { const b = polys.find((p) => p.role === "body"); if (b) b.poly = sculpt(d, b.poly, polys); }
  const twin = d.barrel.profile === "sbs" || d.barrel.profile === "ou", bull = d.family === "bullpup", H = f.top - f.bot, old = era === "classic" || era === "rustic";
  const isTwinSbs = d.barrel.profile === "sbs", scifi = era === "scifi";
  let stockN = 0;
  for (const p of polys) {
    switch (p.role) {
      case "body": receiver(p); break;
      case "stock": stock(p, stockN++); break;
      case "cheek": {
        const g = G("stock"), [x0, x1, y0] = boxOf(p.poly);
        g.add(loft(p, old ? "procwood" : "proctape", 1, 0.2, 5, 5, { fr: 0.012, soft: 0.005 }));
        for (const x of [x0 + (x1 - x0) * 0.25, x0 + (x1 - x0) * 0.75]) { const under = Math.max(...polys.filter((q) => q.role === (bull ? "body" : "stock")).map((q) => cutPoly(q.poly, x)?.[1] ?? -1)), yb = Math.min(y0 - 0.002, Math.max(under, y0 - 0.06)) - 0.003; g.add(rod(0.0045, y0 + 0.004 - yb, [x, yb, 0], "procmetal", 8, "y")); g.add(block(0.018, 0.004, p.depth * 0.7, x, yb + 0.004, 0, "procmetal")); screws2(g, x, y0 + 0.007, p.depth / 2 - 0.0006, 0.0024); }
        break;
      }
      case "grip": grip(p); break;
      case "guard": {
        // Guardamonte de varilla con las esquinas redondeadas, y gatillo curvo con su seguro
        const g = G("trigger"), [gx0, gx1, bottom] = boxOf(p.poly), y0 = f.bot, D = y0 - bottom;
        g.add(new THREE.Mesh(sweep(guardPath(gx0 + 0.004, gx1 - 0.001, y0 + 0.001, bottom + 0.0015, D * 0.4, D * 0.55), 0.0036, p.depth, { closed: false, segs: 1 }), tag("procmetal")));
        g.add(block(0.012, 0.004, p.depth * 1.25, gx1 - 0.004, y0 - 0.001, 0, "procmetal")); // pie delantero
        const tx = gx0 + (gx1 - gx0) * 0.5;
        const inicio = g.children.length;
        for (const x of d.barrel.profile === "sbs" || d.barrel.profile === "ou" ? [tx - 0.006, tx + 0.012] : [tx])
          g.add(new THREE.Mesh(sweep([[x + 0.002, y0], [x + 0.001, y0 - D * 0.25], [x + 0.0005, y0 - D * 0.45], [x + 0.0025, y0 - D * 0.63], [x + 0.0065, y0 - D * 0.76]], 0.0038, 0.007, { closed: false, segs: 1 }), tag("procmetal")));
        for (const hoja of g.children.slice(inicio)) hoja.name = "hoja_gatillo";
        break;
      }
      case "barrel": case "barrel2": barrel(p); break;
      case "muzzle": muzzleDevice(p); break;
      case "front": handguard(p); break;
      case "jacket": jacket(p); break;
      case "pump": {
        // Corredera con costillas de agarre de verdad, topes metálicos y las dos barras de acción hasta el cajón
        const g = G("pump"), [x0, x1, lo, hi] = boxOf(p.poly), n = Math.max(5, Math.floor((x1 - x0 - 0.036) / 0.011)), pitch = (x1 - x0 - 0.036) / n, a0 = x0 + 0.018, ex: number[] = [];
        for (let i = 0; i < n; i++) for (const t of [0.14, 0.3, 0.7, 0.86]) ex.push(a0 + (i + t) * pitch);
        const half = (x: number) => { const u = (x - a0) / pitch; if (u < 0 || u > n) return p.depth / 2; const t = u - Math.floor(u); return p.depth / 2 - (t > 0.25 && t < 0.75 ? 0.0024 : 0); };
        g.add(loft(p, old ? "procwood" : "proctape", 1, 1, 4, 2, { half, extraX: ex, oval: 3, fr: 0.008 }));
        for (const r of [[0, 0.05], [0.95, 1]] as [number, number][]) g.add(loft(p, "procmetal", 1, 1, 4, 1, { range: r, grow: 0.0008, oval: 3, fr: 0.008 }));
        for (const s of [-1, 1]) g.add(block(x0 - f.x1 + 0.02, 0.007, 0.0026, (x0 + f.x1) / 2, (lo + hi) / 2 + 0.002, s * p.depth * 0.36, "procmetal"));
        break;
      }
      case "tube": {
        // Depósito tubular: tubo, abrazadera al cañón y tapón estriado con su anilla
        const g = G("magazine"), [x0, x1, y0, y1] = boxOf(p.poly), r = (y1 - y0) / 2, y = (y0 + y1) / 2;
        g.add(rod(r, x1 - x0 - 0.012, [x0, y, 0], "procmetal", 16));
        g.add(turned([[0, 0], [0, r * 1.05], [0.0015, r * 1.16], [0.004, r * 1.16], [0.005, r * 1.05], [0.0065, r * 1.05], [0.0075, r * 1.16], [0.0105, r * 1.16], [0.012, r * 1.0], [0.015, r * 0.55], [0.015, 0]], [x1 - 0.014, y, 0], "procmetal", 16));
        const bx = x1 - 0.034; g.add(block(0.012, -y + 0.004, r * 0.7, bx, y / 2, 0, "procmetal")); g.add(rod(r * 1.16, 0.011, [bx - 0.0055, y, 0], "procmetal", 14)); screws2(g, bx, y / 2, r * 0.35 - 0.0003, 0.0024);
        break;
      }
      case "mag": magazine(p); break;
      case "top": topPart(p); break;
      case "carry": {
        // Asa: arco barrido con cantos redondeados, chapas de sujeción y su tornillo
        const g = G(d.family === "lmg" && Math.min(...p.poly.map((q) => q[0])) > f.x1 ? "barrel" : "front"), [x0, x1, y0, y1] = boxOf(p.poly), t = bull ? 0.014 : 0.01, k = (x1 - x0) * 0.15;
        const path: Pt[] = [[x0 + 0.004, y0], [x0 + k * 0.7, y0 + (y1 - y0) * 0.65], [x0 + k * 1.2, y1 - 0.007], [x0 + k * 1.8, y1 - 0.004], [x1 - k * 1.8, y1 - 0.004], [x1 - k * 1.2, y1 - 0.007], [x1 - k * 0.7, y0 + (y1 - y0) * 0.65], [x1 - 0.004, y0]];
        g.add(new THREE.Mesh(sweep(path, t, p.depth, { closed: false, segs: 2 }), tag(d.family === "lmg" ? "proctape" : M.body)));
        for (const x of [x0 + 0.006, x1 - 0.006]) { g.add(block(0.022, 0.006, p.depth * 1.12, x, y0 + 0.002, 0, "procmetal")); screws2(g, x, y0 + 0.012, p.depth / 2 - 0.001, 0.0024); }
        for (let x = x0 + k * 2.4; x < x1 - k * 2.2; x += 0.011) g.add(block(0.004, 0.0024, p.depth * 0.7, x, y1 + 0.0004, 0, "procpad", 0.0006)); // estrías del asa
        if (bull || d.top === "handle") sightY = Math.max(sightY, y1 + 0.004);
        break;
      }
      case "bipod": {
        // Bípode plegado: cabeza con su eje, patas telescópicas con casquillo y pies de goma
        const g = G("front"), [x0, x1, y0] = boxOf(p.poly), y = y0 + 0.001;
        g.add(prism(cutRect(x1 - 0.022, y - 0.003, x1 + 0.002, y + 0.012, 0.004), -0.013, 0.013, "procmetal"));
        g.add(prism(cutRect(x1 - 0.019, y + 0.008, x1 - 0.001, y + 0.022, 0.003), -0.0085, 0.0085, "procmetal", 0.0008)); // (cuello: la cabeza cuelga del cañón, no del aire) g.add(rod(0.004, 0.036, [x1 - 0.01, y + 0.003, -0.018], "procmetal", 10, "z"));
        const L = x1 - x0;
        for (const z of [-1, 1]) {
          g.add(turned([[0, 0], [0, 0.0034], [L * 0.45, 0.0034], [L * 0.45, 0.0052], [L * 0.5, 0.0056], [L * 0.55, 0.0052], [L * 0.55, 0.0044], [L - 0.004, 0.0044], [L - 0.004, 0]], [x0 + 0.004, y, z * 0.0125], "procmetal", 9));
          g.add(turned([[0, 0], [0, 0.0045], [0.002, 0.006], [0.011, 0.006], [0.014, 0.004], [0.014, 0]], [x0 - 0.002, y, z * 0.0125], "procpad", 9));
          screw(g, x0 + L * 0.5, y, z * 0.018, z, 0.002);
        }
        break;
      }
    }
  }

  // ---------- Piezas ----------
  function receiver(p: LPoly) {
    const g = G("receiver"), hw = w / 2;
    g.add(loft(p, M.body, round, round * 0.6, 4, 2, { fr: d.recv.style === "angular" ? 0.006 : Math.min(0.016, H * 0.24), soft: 0.004 }));
    const topAt = (x: number) => (cutPoly(p.poly, x) ?? [f.bot, f.top])[1], rT = Math.min(round * hw, H * 0.4);
    // Chapas laterales: el costado se parte en piezas con su junta (la línea entre ellas es un hueco real, no una raya)
    const lowTop = bull ? f.bot + H * 0.3 : f.bot + H * 0.36, hwL = hw * 1.035;
    const ex = bull ? Math.min(d.feed.x + 0.02, f.x1 - 0.1) : f.x1 * 0.55, t = 0.0016;
    if (!bull && !twin) {
      // Cajón inferior: bloque macizo con el brocal marcado y la nariz inclinada
      const a = f.x1 * 0.045, b = f.x1 * 0.975;
      const bel: Pt[] = Array.from({ length: 13 }, (_, i) => { const x = a + ((b - a) * i) / 12; return [x, (cutPoly(p.poly, x) ?? [f.bot, 0])[0] - 0.0008]; });
      g.add(prism(fillet([...bel, [b, lowTop], [a + 0.012, lowTop], [a, lowTop - 0.012]], 0.007, 3), -hwL, hwL, old ? "procmetal" : "proctape", 0.0042));
      // Muñón: bloque donde entra el cañón, con su tuerca
      g.add(loft({ role: "body", depth: w * 0.86, poly: rectP(f.x1 - 0.002, f.bot + H * 0.25, f.x1 + 0.02, f.top - H * 0.13) } as LPoly, "procmetal", 1, 1, 4, 1, { oval: 3, fr: 0.002, soft: [0, 0.003] }));
      g.add(prism(cutRect(-0.001, f.bot + H * 0.14, 0.012, f.top - Math.max(0.004, d.recv.rearSlope * H * 0.5), 0.004), -w * 0.46, w * 0.46, "procmetal", 0.002)); // tapa trasera
      { // (la trasera es lo que más se ve en la mano: chapa sobrepuesta con su bisel, tornillos en las esquinas y nervios)
        const y0 = f.bot + H * 0.14 + 0.004, y1 = f.top - Math.max(0.004, d.recv.rearSlope * H * 0.5) - 0.004, hz = w * 0.46 - 0.0045, m = Math.min(0.006, (y1 - y0) * 0.14);
        const cara = (x0: number, x1: number, ya: number, yb: number, h: number, mat: string, c: number) => { const q = prism([[-h, ya + c], [-h + c, ya], [h - c, ya], [h, ya + c], [h, yb - c], [h - c, yb], [-h + c, yb], [-h, yb - c]], x0, x1, mat, 0.0007); q.rotation.y = -Math.PI / 2; return q; };
        g.add(cara(0.0002, 0.0026, y0, y1, hz, "procmetal", 0.003)); g.add(cara(0.0024, 0.0036, y0 + m, y1 - m, hz - m, "proctape", 0.002));
        for (const y of [y0 + m * 0.62, y1 - m * 0.62]) for (const s of [-1, 1]) g.add(turned([[0, 0], [0, 0.0018], [0.0008, 0.0024], [0.0026, 0.0024]], [-0.0042, y, s * (hz - m * 0.62)], "procmetal", 6));
        for (let i = 0; i < 2; i++) g.add(cara(0.0034, 0.0046, y1 - m - 0.0032 - i * 0.0036, y1 - m - 0.0014 - i * 0.0036, hz - m - 0.003, "procmetal", 0.0004));
      }
    }
    if (bull) {
      // Chasis de polímero (22/12): culata, brocal y asiento de la mano en una pieza, con el canto de arriba que baja por
      // delante de la ventana; encima, el cajón de metal. Antes todo el bullpup era un único bulto liso.
      const mx = longFeedX(d), a = 0.004, b = f.x1 * 0.985, yr = Math.min(f.bot + H * 0.5, topAt(0.03) - 0.02), low = (x: number) => (cutPoly(p.poly, x) ?? [f.bot, 0])[0];
      const bel: Pt[] = Array.from({ length: 25 }, (_, i) => { const x = a + ((b - a) * i) / 24; return [x, low(x) - 0.0009]; }), xe = Math.max(0.05, mx - 0.05);
      g.add(prism(fillet([...bel, [b, lowTop + 0.004], [mx + 0.06, lowTop], [xe + 0.016, lowTop], [xe, yr], [a + 0.004, yr], [a, yr - 0.006]], 0.005, 3), -hwL, hwL, old ? "procwood" : "proctape", 0.0044));
      // Respiraderos y tornillos de la parte delantera, donde apoya la otra mano
      const v0 = d.grip.x + 0.072, v1 = f.x1 - 0.012, n = Math.floor((v1 - v0) / 0.015); for (let i = 0; i < n; i++) { const x = v0 + ((v1 - v0) * (i + 0.5)) / n, y0 = low(x) + 0.009, y1 = lowTop - 0.006; if (y1 - y0 > 0.006) sides(g, hwL - 0.0004, 0.0008, (z0, z1) => prism([[x - 0.0042, y0], [x + 0.0008, y0], [x + 0.0042, y1], [x - 0.0008, y1]], z0, z1, "procpad", 0.0003)); }
      for (const [x, y] of [[mx + 0.038, lowTop - 0.007], [xe - 0.012, yr - 0.009], [0.024, yr - 0.009]]) screws2(g, x, y, hwL - 0.0004, 0.0036);
      if (!old) sides(g, hwL - 0.0004, 0.0012, (z0, z1) => prism(cutRect(mx - 0.026, low(mx) + 0.012, mx + 0.026, low(mx) + 0.017, 0.0015), z0, z1, "procmetal", 0.0005)); // pletina de refuerzo del brocal
    }
    const yB = twin ? f.bot + 0.012 : bull ? lowTop + 0.0026 : lowTop + 0.0024;
    const xa = bull ? 0.036 : twin ? 0.014 : 0.026, xb = f.x1 - (twin ? 0.012 : 0.01);
    // (altura útil: por debajo del redondeo del lomo y del escalón, si lo hay)
    const yT = (x0: number, x1: number) => Math.min(topAt(x0), topAt((x0 + x1) / 2), topAt(x1)) - Math.max(0.004, rT * 0.55);
    const portW = Math.min(0.07, (xb - xa) * 0.34), px0 = Math.max(xa + 0.02, ex - portW / 2), px1 = px0 + portW, slant = scifi || d.recv.style === "angular" ? 0.012 : 0.004;
    if (!twin && yT(px0, px1) - yB > 0.014) {
      const py0 = Math.max(yB + 0.003, -0.007), y1P = yT(px0 - 0.012, px1 + 0.012), py1 = Math.min(y1P - 0.0035, py0 + 0.021);
      const plate = (x0: number, x1: number, sl: number, sr: number, y1: number): Pt[] => fillet([[x0, yB], [x1, yB], [x1 + sr, y1], [x0 + sl, y1]], 0.0045, 2);
      const yR = yT(xa, px0 - 0.012), yF = yT(px1 + 0.012, xb), midX0 = px0 - 0.01, midX1 = px1 + 0.012;
      sides(g, hw - 0.0004, t, (z0, z1, s) => {
        const G2 = new THREE.Group();
        // (chapas de esquinas redondeadas) Tramo trasero, con estrías de agarre o rejilla
        if (midX0 - xa > 0.024) {
          const rear = plate(xa, midX0 - 0.0016, bull ? 0 : 0.004, slant, yR);
          const vents = scifi || era === "modern" ? Math.floor((midX0 - xa - 0.03) / 0.012) : 0, hs: Pt[][] = [];
          for (let i = 0; i < Math.min(vents, 7); i++) { const x = xa + 0.017 + i * 0.012; hs.push([[x, yB + (yR - yB) * 0.3], [x + 0.004, yB + (yR - yB) * 0.3], [x + 0.008, yR - (yR - yB) * 0.24], [x + 0.004, yR - (yR - yB) * 0.24]]); }
          G2.add(prism(rear, z0, z1, M.body, 0.0008, hs));
          if (hs.length) G2.add(prism(rectP(xa + 0.012, yB + 0.003, midX0 - 0.006, yR - 0.003), s > 0 ? z0 - 0.0006 : z1 - 0.0001, s > 0 ? z0 + 0.0001 : z1 + 0.0006, "procpad", 0));
        }
        // Tramo central: a la derecha, ventana de expulsión con el cerrojo dentro
        G2.add(prism(plate(midX0, midX1, slant, slant, y1P), z0, z1, M.body, 0.0008, s > 0 ? [cutRect(px0, py0, px1, py1, 0.0025)] : []));
        // Tramo delantero
        if (xb - midX1 > 0.02) G2.add(prism(plate(midX1 + 0.0016, xb, slant, 0, yF), z0, z1, M.body, 0.0008));
        return G2;
      });
      // Cerrojo: bloque pulido con su cara delantera, uña extractora y raya de la guía; tapa guardapolvo y deflector
      const zc = hw - 0.0004;
      g.add(prism(rectP(px0 + 0.0005, py0 + 0.0005, px1 - 0.0005, py1 - 0.0005), zc - 0.0006, zc + 0.0001, "procpad", 0));
      g.add(prism([[px0 + 0.001, py0 + 0.002], [px1 - portW * 0.22, py0 + 0.002], [px1 - portW * 0.16, py0 + 0.005], [px1 - portW * 0.16, py1 - 0.002], [px0 + 0.001, py1 - 0.002]], zc - 0.0002, zc + 0.0009, "procsteel", 0.0005));
      g.add(block(portW * 0.4, 0.0022, 0.0008, px1 - portW * 0.38, (py0 + py1) / 2 + 0.002, zc + 0.0011, "procpad", 0.0003));
      g.add(prism([[px0, py0 - 0.0008], [px1, py0 - 0.0008], [px1 - 0.002, Math.max(yB - 0.004, py0 - 0.009)], [px0 + 0.002, Math.max(yB - 0.004, py0 - 0.009)]], hwL - 0.0002, hwL + 0.0014, "procmetal", 0.0006));
      g.add(rod(0.0013, portW + 0.006, [px0 - 0.003, py0 - 0.0006, hw + 0.0014], "procmetal", 7));
      g.add(prism([[px0 - 0.012, py0 + 0.001], [px0 - 0.002, py0 + 0.001], [px0 - 0.002, py1 - 0.001], [px0 - 0.006, py1 - 0.001]], hw, hw + 0.0055, "procmetal", 0.0014));
      // Costado izquierdo: recuadro grabado con número y dos tornillos
      const ix0 = px0, ix1 = px1, iy = (yB + y1P) / 2;
      g.add(prism(cutRect(ix0, iy - 0.006, ix1, iy + 0.006, 0.002), -(hw + t), -(hw + t + 0.0007), "procengrave", 0.0004));
      for (const x of [ix0 - 0.005, ix1 + 0.005]) screw(g, x, iy, -(hw + t - 0.0006), -1, 0.002);
      for (const x of [xa + 0.009, xb - 0.008]) screws2(g, x, yB + 0.0052, hw + t - 0.0006, 0.0021);
      // Rayado del lomo en la zona delantera (tramo de agarre del cerrojo)
      if (xb - midX1 > 0.05) sides(g, hw + t - 0.0005, 0.0011, (z0, z1) => { const G2 = new THREE.Group(), y0 = yB + (yF - yB) * 0.22, y1 = yF - (yF - yB) * 0.2, n = Math.min(6, Math.floor((xb - midX1 - 0.03) / 0.0065)); for (let i = 0; i < n; i++) { const x = midX1 + 0.016 + i * 0.0065; G2.add(prism([[x, y0], [x + 0.003, y0], [x + 0.003 + slant * 0.6, y1], [x + slant * 0.6, y1]], z0, z1, M.body, 0.0005)); } return G2; });
    }
    if (twin) {
      // Acción de bisagra: pletina con forma, eje, palanca de apertura y seguro
      sides(g, hw - 0.0004, 0.0018, (z0, z1) => prism(fillet([[0.004, f.bot + 0.012], [f.x1 * 0.5, f.bot + 0.006], [f.x1 - 0.012, f.bot + 0.014], [f.x1 - 0.008, f.top - H * 0.34], [f.x1 * 0.45, f.top - H * 0.26], [0.008, f.top - H * 0.4]], 0.016, 4), z0, z1, "procmetal", 0.001));
      sides(g, hw + 0.0013, 0.0006, (z0, z1) => prism(cutRect(f.x1 * 0.28, f.bot + H * 0.3, f.x1 * 0.78, f.bot + H * 0.46, 0.003), z0, z1, "procengrave", 0.0003));
      for (const [x, y] of [[0.014, f.bot + 0.018], [f.x1 * 0.55, f.top - H * 0.4], [f.x1 - 0.02, f.bot + 0.022]] as Pt[]) screws2(g, x, y, hw + 0.001, 0.0026);
      g.add(turned([[0, 0], [0, 0.006], [0.0012, 0.0075], [w + 0.0048, 0.0075], [w + 0.006, 0.006], [w + 0.006, 0]], [f.x1 - 0.004, f.bot + 0.008, -w / 2 - 0.003], "procmetal", 14, "z"));
      const lever = prism([[-0.012, -0.003], [0.01, -0.005], [0.014, 0], [0.01, 0.005], [-0.012, 0.003]], 0, 0.0035, "procmetal", 0.0009); lever.rotation.x = -Math.PI / 2; lever.position.set(0.03, f.top - 0.0005, 0); g.add(lever);
      g.add(block(0.012, 0.003, 0.007, 0.01, f.top - 0.003, 0, "procmetal"));
    }
    // Controles: selector con su dial, retén del cargador, pasadores
    const zl = hwL;
    if (d.grip.kind === "pistol") {
      const sx = twin ? Math.max(0.026, d.grip.x - 0.012) : d.grip.x - 0.012, sy = f.bot + (twin ? H * 0.24 : 0.0125); // (en las de bisagra, sobre la pletina: más abajo el cajón ya se redondea)
      sides(g, twin ? hw + 0.001 : zl - 0.0004, 0.0022, (z0, z1, s) => { const G2 = new THREE.Group(); G2.add(turned([[0, 0.0055], [s * 0.0016, 0.0055], [s * 0.0022, 0.0045], [s * 0.0022, 0]], [sx, sy, s > 0 ? z0 : z1], "procmetal", 12, "z")); G2.add(prism([[sx - 0.003, sy - 0.002], [sx + 0.012, sy + 0.001], [sx + 0.013, sy + 0.004], [sx - 0.002, sy + 0.0035]], s > 0 ? z1 - 0.0004 : z0 + 0.0004, s > 0 ? z1 + 0.0018 : z0 - 0.0018, "procmetal", 0.0006)); return G2; });
      for (const x of [d.grip.x + 0.018, d.grip.x + 0.046]) screws2(g, x, f.bot + 0.008, zl - 0.0004, 0.0024);
      if (!bull) screws2(g, f.x1 * 0.93, f.bot + H * 0.24, zl - 0.0004, 0.0036);
    }
    if (["box", "curved"].includes(d.feed.kind)) {
      // Brocal reforzado, con el labio abocardado, y retén
      const mx = longFeedX(d), half = d.family === "shotgun" ? 0.039 : 0.029, yb = f.bot - (bull ? 0.013 : 0); // (en el bullpup el cajón baja en el brocal)
      g.add(prism(fillet([[mx - half, yb + 0.006], [mx - half - 0.002, yb - 0.011], [mx + half + 0.002, yb - 0.011], [mx + half, yb + 0.006]], 0.004, 2), -Math.max(hwL * 0.96, d.feed.w / 2 + 0.004), Math.max(hwL * 0.96, d.feed.w / 2 + 0.004), old ? "procmetal" : "proctape", 0.0024));
      screw(g, mx - half + 0.012, f.bot + (bull ? 0.002 : 0.012), zl, 1, 0.0045, "procmetal", 0.003);
      if (!bull) sides(g, zl - 0.0004, 0.0016, (z0, z1) => prism(cutRect(mx - half + 0.022, f.bot + 0.007, mx + half - 0.004, f.bot + 0.013, 0.002), z0, z1, old ? "procmetal" : "proctape", 0.0006));
    }
    if (bull) {
      // Bullpup: carrillera lateral con rejilla, cantonera estriada y anilla
      const c = cutPoly(p.poly, 0.006); if (c) buttPad(g, -0.003, c[0] - 0.002, c[1] - 0.001, w * 1.03, 0.014);
      const x1 = longFeedX(d) - 0.062; if (x1 > 0.07) sides(g, zl - 0.0004, 0.0016, (z0, z1) => { const b = band((x) => { const q = cutPoly(p.poly, x); return q && [q[0], Math.min(q[1], f.bot + 0.01)]; }, 0.03, x1, 6, 0.008, 0); return b.length ? prism(b, z0, z1, old ? "proccheck" : "procgrip", 0.001) : null; });
      loop(g, 0.03, (c?.[0] ?? f.bot) - 0.004);
    } else if (!twin) { g.add(block(0.01, 0.01, 0.005, 0.006, f.bot + H * 0.3, -(hw + 0.001), "procmetal")); loop(g, -0.004, f.bot + H * 0.3, 0.0075); }
    if (era === "rustic") {
      // Remiendo de chapa remachado
      const rx = f.x1 * 0.2, ry = f.bot + 0.006, rw = f.x1 * 0.26, rh = Math.min(H * 0.34, 0.03), z = -(zl + 0.0002);
      g.add(prism([[rx, ry + 0.002], [rx + rw * 0.94, ry], [rx + rw, ry + rh * 0.9], [rx + rw * 0.1, ry + rh]], z, z - 0.0015, "procrust", 0.0006));
      for (const [i, j] of [[0.1, 0.16], [0.88, 0.14], [0.9, 0.78], [0.16, 0.84]]) g.add(turned([[0, 0.002], [-0.0008, 0.0016], [-0.0012, 0]], [rx + rw * i, ry + rh * j, z - 0.0015], "procmetal", 7, "z"));
    }
    // Tapa de alimentación de la ametralladora (cinta): tapa con nervios, bisagra y pestillo
    if (d.family === "lmg" && d.feed.kind === "belt") {
      const x0 = f.x1 * 0.2, x1 = f.x1 * 0.66, y = Math.min(topAt(x0), topAt(x1));
      if (d.top !== "rail") { g.add(prism([[x0, y - 0.004], [x1, y - 0.004], [x1, y + 0.003], [x1 - 0.01, y + 0.006], [x0 + 0.004, y + 0.006], [x0, y + 0.003]], -w * 0.4, w * 0.4, "procmetal", 0.002)); for (const z of [-1, 0, 1]) g.add(block((x1 - x0) * 0.7, 0.002, 0.004, (x0 + x1) / 2, y + 0.0065, z * w * 0.2, "procmetal")); }
      g.add(rod(0.0045, w * 0.94, [x0 - 0.002, y - 0.001, -w * 0.47], "procmetal", 10, "z"));
      g.add(block(0.012, 0.012, 0.004, x1 + 0.004, y - 0.008, hw + 0.001, "procmetal"));
      // Bandeja por donde entra la cinta
      g.add(prism(cutRect(x0 + 0.02, f.top - H * 0.42, x1 - 0.01, f.top - H * 0.2, 0.002), hw + 0.0014, hw + 0.007, "procmetal", 0.0014));
    }
    // Palanca de carga con su guía y pomo moleteado
    const ch = G("charging");
    if (bull) {
      // (sobre el lomo real, que cae hacia delante: a la altura del techo quedaba en el aire) corredera de la palanca y su pomo
      const cx = f.x1 - 0.05, cy = topAt(cx) - 0.003;
      ch.add(prism(cutRect(cx - 0.06, cy - 0.004, cx + 0.022, cy + 0.0042, 0.002), -w * 0.3 - 0.004, -w * 0.3 + 0.004, "procmetal", 0.0008)); ch.add(block(0.016, 0.009, 0.009, cx, cy + 0.004, -w * 0.3 - 0.001, "procmetal", 0.0014));
      ch.add(turned([[0, 0], [0, 0.004], [-0.002, 0.005], [-0.011, 0.005], [-0.013, 0.0035], [-0.013, 0]], [cx, cy + 0.005, -w * 0.3 - 0.003], "procmetal", 10, "z"));
    }
    else if (!twin && d.fore.kind !== "pump") {
      const cx = f.x1 * 0.78, cy = 0.004;
      ch.add(block(0.014, 0.008, 0.009, cx, cy, hw + 0.004, "procmetal", 0.0014));
      ch.add(turned([[0, 0], [0, 0.0035], [0.004, 0.0035], [0.005, 0.0055], [0.007, 0.0062], [0.009, 0.0052], [0.011, 0.0062], [0.013, 0.0052], [0.0145, 0.0062], [0.016, 0.0045], [0.016, 0]], [cx, cy, hw + 0.007], "procmetal", 12, "z"));
    }
  }

  function stock(p: LPoly, i: number) {
    const g = G("stock"), k = d.stock.kind, [x0, x1, , y1] = boxOf(p.poly); let y0 = boxOf(p.poly)[2]; const hw = p.depth / 2, cut = (x: number) => cutPoly(p.poly, x);
    const name = k === "wood" ? M.furn : k === "tube" ? "procmetal" : M.furn === "procwood" ? "proctape" : M.furn;
    // (el talón y la punta, junto a la cantonera, casi en arista: con el redondeo de toda la culata la madera acababa en pico 3 cm antes)
    const talon = (r: number) => (q: Pt) => (q[0] < x0 + 0.02 ? 0.005 : r);
    if (k === "wood") {
      // Madera torneada: sección oval que se afina en la garganta y engorda hacia la cantonera, con la silueta en curva
      const slim = (x: number) => hw * (0.8 + 0.2 * Math.min(1, Math.max(0, (x1 - x) / ((x1 - x0) * 0.55)) ** 1.4)), S = { half: slim, oval: 2.5, fr: talon(0.03) };
      g.add(loft(p, name, 1, 1, 4, 9, { ...S, soft: [0.003, 0] }));
      const c = cut(x0 + 0.006); if (c) g.add(loft({ ...p, poly: rectP(x0 - 0.005, c[0] + 0.002, x0 + 0.002, c[1] - 0.002) }, "procmetal", 1, 1, 4, 1, { half: () => hw * 0.98, oval: 2.6, fr: 0.0005, soft: [0.003, 0] }));
      // Refuerzo metálico en la garganta, tornillo pasante y picado del cuello
      g.add(loft(p, "procmetal", 1, 1, 4, 1, { ...S, range: [0.955, 1], grow: 0.0009 }));
      const xm = x0 + (x1 - x0) * 0.3, cm = cut(xm); if (cm) { g.add(turned([[0, 0.009], [0.0008, 0.0085], [0.0008, 0.005], [0.0003, 0.005], [0.0003, 0]], [xm, (cm[0] + cm[1]) / 2, hw - 0.0002], "procmetal", 16, "z")); g.add(turned([[0, 0.009], [-0.0008, 0.0085], [-0.0008, 0.005], [-0.0003, 0.005], [-0.0003, 0]], [xm, (cm[0] + cm[1]) / 2, -hw + 0.0002], "procmetal", 16, "z")); }
      const xs = x0 + (x1 - x0) * 0.22, cs = cut(xs); if (cs) { g.add(block(0.022, 0.004, 0.012, xs, cs[0], 0, "procmetal")); loop(g, xs, cs[0] - 0.007); }
      return;
    }
    if (k === "solid") {
      g.add(loft(p, name, 1, 1, 4, 7, { oval: 3.2, fr: talon(0.022) }));
      buttPad(g, x0 - 0.004, (cut(x0 + 0.004) ?? [y0, y1])[0], (cut(x0 + 0.004) ?? [y0, y1])[1], p.depth * 1.04);
      // Dos chapas laterales con su junta y, en la trasera, ventanas de aligerado
      const L = x1 - x0, B = (a: number, b: number, k = 0.24) => { const b0 = band((x) => { const c = cut(x); return c && [c[0] + (c[1] - c[0]) * k, c[1] - (c[1] - c[0]) * k]; }, x0 + L * a, x0 + L * b, 5, 0, 0); return b0.length ? fillet(b0, 0.008, 3) : b0; };
      const A = B(0.09, 0.52), C = B(0.54, 0.93);
      sides(g, hw - 0.0022, 0.0034, (z0, z1) => {
        const G2 = new THREE.Group();
        if (A.length) { const hs: Pt[][] = []; for (const q of [0.18, 0.28, 0.38]) { const c = cut(x0 + L * q); if (c && c[1] - c[0] > 0.05) { const h = c[1] - c[0]; hs.push(fillet([[x0 + L * q - 0.007, c[0] + h * 0.33], [x0 + L * q + 0.004, c[0] + h * 0.33], [x0 + L * q + 0.009, c[1] - h * 0.33], [x0 + L * q - 0.002, c[1] - h * 0.33]], 0.0045, 2)); } } G2.add(prism(A, z0, z1, name, 0.0009, hs)); }
        if (C.length) G2.add(prism(C, z0, z1, name, 0.0009));
        return G2;
      });
      if (A.length) sides(g, hw - 0.0001, 0.0004, (z0, z1) => prism(B(0.13, 0.45, 0.31), z0, z1, "procpad", 0));
      const xq = x0 + L * 0.74, cq = cut(xq); if (cq) for (const s of [-1, 1]) screw(g, xq, (cq[0] + cq[1]) / 2, s * (hw + 0.001), s, 0.0055, "procmetal", 0.0016);
      const xs = x0 + L * 0.2, cs = cut(xs); if (cs) { g.add(block(0.02, 0.005, 0.01, xs, cs[0], 0, "procmetal")); loop(g, xs, cs[0] - 0.007); }
      return;
    }
    if (k === "tube") {
      if (i === 0) {
        // Tubo telescópico: tuerca almenada, posiciones por debajo y tapa
        const r = hw * 0.92, L = x1 - x0, y = (y0 + y1) / 2, prof: Pt[] = [[0, 0], [0, r - 0.002], [0.002, r]];
        for (let u = 0.02; u < L - 0.06; u += 0.024) prof.push([u, r], [u + 0.001, r - 0.0016], [u + 0.004, r - 0.0016], [u + 0.005, r]);
        prof.push([L - 0.026, r], [L - 0.025, r * 1.17], [L - 0.016, r * 1.17], [L - 0.014, r * 1.08], [L - 0.012, r * 1.17], [L - 0.002, r * 1.17], [L, r * 1.05], [L, 0]);
        g.add(turned(prof, [x0, y, 0], "procmetal", 16));
      } else if (i === 1) {
        g.add(prism(fillet([[x0, y0], [x1 - 0.004, y0], [x1 + 0.012, y0 + (y1 - y0) * 0.35], [x1 + 0.03, y1 - (y1 - y0) * 0.3], [x1 + 0.03, y1 - 0.004], [x1 + 0.024, y1], [x0, y1]], 0.012, 4), -hw, hw, "proctape", hw * 0.42));
        buttPad(g, x0 - 0.006, y0 - 0.001, y1 + 0.001, p.depth * 1.04);
        sides(g, hw - 0.0004, 0.0016, (z0, z1) => { const G2 = new THREE.Group(); for (let q = 1; q < 6; q++) { const y = y0 + (y1 - y0) * (0.12 + q * 0.11); G2.add(prism(cutRect(x0 + 0.008, y, x1 + 0.002 + q * 0.002, y + 0.004, 0.0015), z0, z1, "proctape", 0.0006)); } return G2; });
        g.add(prism([[x1 + 0.002, y0 + (y1 - y0) * 0.38], [x1 + 0.026, y0 + (y1 - y0) * 0.6], [x1 + 0.022, y0 + (y1 - y0) * 0.62], [x1 - 0.002, y0 + (y1 - y0) * 0.44]], -hw * 0.6, hw * 0.6, "procmetal")); // palanca de ajuste
        loop(g, x0 + 0.012, y0 - 0.006);
      } else { g.add(loft(p, "proctape", 1, 0.2, 4, 4, { fr: 0.008, soft: 0.004 })); for (const x of [x0 + 0.02, x1 - 0.02]) screws2(g, x, (y0 + y1) / 2, hw - 0.0008, 0.0022); }
      return;
    }
    // Marco o plegable: brazos con su chapa hundida, bisagra con nudillos y cantonera estriada
    const isButt = k === "frame" && i === 2, L = x1 - x0;
    if (isButt) {
      // (la cantonera llega hasta el brazo de abajo: antes acababa donde empezaba él y el brazo quedaba colgando)
      for (const q of polys) if (q.role === "stock") y0 = Math.min(y0, cutPoly(q.poly, x0 + 0.013)?.[0] ?? y0);
      p = { ...p, poly: rectP(x0, y0, x1, y1) };
    }
    g.add(loft(p, name, 1, 1, 4, 4, { oval: 3.4, fr: k === "folding" && i === 0 ? 0.02 : 0.008 }));
    if (isButt) { buttPad(g, x0 - 0.006, y0 - 0.001, y1 + 0.001, p.depth * 1.04); for (const y of [y0 + 0.012, y1 - 0.012]) screws2(g, (x0 + x1) / 2 + 0.004, y, hw - 0.0005, 0.0028); loop(g, x1 - 0.004, y0 - 0.005); return; }
    if (k === "folding" && i === 0) { const c = cut(x0 + 0.003); if (c) buttPad(g, x0 - 0.006, c[0] - 0.001, c[1] + 0.001, p.depth * 1.06); loop(g, x0 + 0.016, y0 - 0.005); }
    const a0 = x0 + (k === "folding" && i === 0 ? 0.04 : L * 0.07), a1 = x1 - Math.min(0.03, L * 0.1);
    const arm = (x: number) => { const c = cut(x); return c && (k === "folding" && i === 0 ? ([Math.max(c[0], c[1] - 0.036), c[1]] as [number, number]) : c); };
    const n = 5, seg = (a1 - a0) / n;
    sides(g, hw - 0.0004, 0.0014, (z0, z1) => { const G2 = new THREE.Group(); for (let q = 0; q < n; q++) { const b = band(arm, a0 + seg * q + 0.0016, a0 + seg * (q + 1) - 0.0016, 1, 0.0095, 0.0095); if (b.length) G2.add(prism(fillet(b, 0.004, 2), z0, z1, name, 0.0008)); } return G2; });
    if (k === "folding" && i === 0) {
      const ht = Math.min(0.05, H * 0.6), hy = f.top - 0.008 - ht;
      g.add(turned([[0, 0], [0, 0.007], [0.001, 0.008], [ht * 0.3, 0.008], [ht * 0.31, 0.0068], [ht * 0.34, 0.0068], [ht * 0.35, 0.008], [ht * 0.65, 0.008], [ht * 0.66, 0.0068], [ht * 0.69, 0.0068], [ht * 0.7, 0.008], [ht - 0.001, 0.008], [ht, 0.007], [ht, 0]], [-0.012, hy, -hw - 0.002], "procmetal", 12, "y"));
      g.add(block(0.02, ht * 0.8, 0.004, -0.008, hy + ht / 2, hw, "procmetal")); screw(g, -0.008, hy + ht / 2, hw + 0.0018, 1, 0.0045, "procmetal", 0.002);
    }
  }

  function grip(p: LPoly) {
    const [x0] = boxOf(p.poly);
    // (anclajes: la delantera se separa por su X, delante del cajón; con un umbral de Y quedaba dentro del grupo de la
    //  empuñadura trasera y el anclaje `vgrip` acababa copiando el guardamanos)
    if (x0 > f.x1) {
      const g = G("device"), xs = p.poly.map((q) => q[0]), ys = p.poly.map((q) => q[1]), cx = (xs[0] + xs[1]) / 2, len = ys[0] - Math.min(...ys), hw = p.depth / 2, ex: number[] = [], n = 5;
      for (let i = 0; i < n; i++) for (const t of [0.1, 0.35, 0.65, 0.9]) ex.push(len * (0.2 + ((i + t) / n) * 0.62));
      const wave = (u: number) => { const q = ((u / len - 0.2) / 0.62) * n; if (q < 0 || q > n) return hw; const t = q - Math.floor(q); return hw - (t > 0.3 && t < 0.7 ? 0.0018 : 0); };
      // (el ancho cambia con el avance hacia abajo: `half` recibe la x del mundo, así que se usa una por estación)
      g.add(new THREE.Mesh(turned([[0, 0], [0, hw * 0.96], ...ex.map((u) => [u, wave(u)] as Pt), [len - 0.006, hw], [len - 0.004, hw * 1.12], [len - 0.001, hw * 1.12], [len, hw * 0.95], [len, 0]].map(([u, r]) => [-u, r] as Pt), [cx, ys[0], 0], "proctape", 14, "y").geometry, tag("proctape")));
      g.add(block(0.034, 0.006, p.depth * 1.02, cx, ys[0] - 0.001, 0, "procmetal", 0.0014)); screws2(g, cx, ys[0] - 0.001, p.depth * 0.51 - 0.0004, 0.0024);
      return;
    }
    const g = G("grip"), a = d.grip.angle, o: Pt = [(p.poly[0][0] + p.poly[1][0]) / 2, (p.poly[0][1] + p.poly[1][1]) / 2], hw = p.depth / 2, len = d.grip.len;
    // Perfil anatómico: cola arriba, lomo con la curva de la palma, frente con las ondas de los dedos y talón que se abre
    { const ax = downAxis(a), c = Math.cos(ax), s = Math.sin(ax), out: Pt[] = [], W = (u: number, v: number): Pt => [o[0] + u * c - v * s, o[1] + u * s + v * c];
      const back = (t: number) => -0.0165 - 0.0042 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - (t < 0.12 ? (0.12 - t) * 0.045 : 0) - (t > 0.86 ? (t - 0.86) * 0.03 : 0);
      const face = (t: number) => 0.0158 + (t < 0.16 ? (0.16 - t) * 0.03 : 0) + (t > 0.2 && t < 0.86 ? 0.0017 * Math.sin(((t - 0.2) / 0.22) * Math.PI * 2 - Math.PI / 2) : 0) + (t > 0.86 ? (t - 0.86) * 0.035 : 0);
      for (let i = 0; i <= 6; i++) out.push(W(len * (i / 6), back(i / 6))); for (let i = 17; i >= 0; i--) out.push(W(len * (i / 17), face(i / 17)));
      g.add(new THREE.Mesh(loftPoly(out, { origin: o, angle: ax, half: () => hw, rTop: 1, rBot: 1, segs: 3, n: 2, oval: 2.5, wear: 1.2 }), tag(M.grip))); }
    const L = new THREE.Group(); L.position.set(o[0], o[1], 0); L.rotation.z = downAxis(a); // (x local = hacia abajo; y local = hacia delante)
    // Cachas laterales con su marco, medallón y tornillo; lomo en relieve y tres resaltes para los dedos
    sides(L, hw - 0.0028, 0.0036, (z0, z1) => prism(fillet([[len * 0.24, -0.0095], [len * 0.88, -0.0095], [len * 0.92, -0.006], [len * 0.92, 0.0065], [len * 0.88, 0.0095], [len * 0.32, 0.0095], [len * 0.24, 0.004]], 0.006, 2), z0, z1, M.grip === "procgrip" ? "procgrip" : M.grip, 0.0009));
    for (const s of [-1, 1]) screw(L, len * 0.58, 0, s * (hw + 0.0008), s, 0.0032, "procmetal", 0.0012);
    for (let u = 0.3; u < 0.86; u += 0.07) L.add(block(0.0032, 0.0022, hw * 0.6, len * u, -0.0158 - 0.0042 * Math.sin(Math.PI * Math.min(1, u * 1.15)), 0, "procpad", 0.0006));
    L.add(new THREE.Mesh(loftPoly(fillet([[len - 0.0015, -0.0222], [len + 0.006, -0.0215], [len + 0.006, 0.0212], [len - 0.0015, 0.0218]], 0.002, 2), { half: () => hw * 1.05, rTop: 1, rBot: 1, segs: 3, n: 1, oval: 2.6, soft: [0, 0.003] }), tag("procpad")));
    g.add(L);
    g.add(block(0.042, 0.006, p.depth * 1.08, o[0] + 0.001, f.bot - 0.002, 0, old ? "procmetal" : "proctape", 0.0014)); // collar contra el cajón
  }

  function barrel(p: LPoly) {
    const g = G("barrel"), [x0, x1, y0, y1] = boxOf(p.poly), y = (y0 + y1) / 2, r = (y1 - y0) / 2, L = x1 - x0, prof = d.barrel.profile;
    const bore = r * (d.family === "shotgun" ? 0.78 : 0.5), zs = isTwinSbs ? [-1, 1] : [0];
    for (const z of zs) {
      const Z = z * r * 1.02;
      if (prof === "finned") {
        const st: Pt[] = [[x0, r]]; for (let x = x0 + 0.04; x < x0 + L * 0.6; x += 0.0115) st.push([x, r], [x + 0.0006, r * 1.62], [x + 0.0012, r * 1.7], [x + 0.0032, r * 1.7], [x + 0.0038, r * 1.62], [x + 0.0044, r]);
        g.add(barrelOf(x0, x1, y, Z, r, bore, "procmetal", 16, st));
      } else if (prof === "fluted") g.add(barrelOf(x0, x1, y, Z, r, bore, "procmetal", 24, [[x0, r], [x0 + L * 0.22, r], [x0 + L * 0.225, r], [x0 + L * 0.86, r], [x0 + L * 0.865, r]], [6, 0.17, x0 + L * 0.225, x0 + L * 0.86]));
      else {
        const k = prof === "heavy" ? 1.1 : 1.07;
        g.add(barrelOf(x0, x1, y, Z, r, bore, "procmetal", 18, twin ? [[x0, r], [x0 + 0.05, r], [x0 + 0.07, r * 0.985]] : [[x0, r * k], [x0 + 0.045, r * k], [x0 + 0.052, r * 0.97], [x0 + L * 0.5, r * 0.97], [x0 + L * 0.5 + 0.001, r * 1.02], [x0 + L * 0.5 + 0.012, r * 1.02], [x0 + L * 0.5 + 0.013, r * 0.97], [x1 - 0.022, r * 0.97], [x1 - 0.021, r]]));
      }
    }
    if (p.role === "barrel" && d.top !== "rib") {
      // Punto de mira: anillo en el cañón, rampa y poste con orejas (en gemelos, solo un punto)
      const sx = x1 - 0.014, line = y + r + 0.008;
      if (twin) g.add(turned([[0, 0.0022], [0.003, 0.002], [0.004, 0]], [sx + 0.004, y + r - 0.0002, 0], "procmetal", 8, "y"));
      else { g.add(rod(r + 0.0014, 0.016, [sx - 0.008, y, 0], "procmetal", 18)); g.add(prism([[sx - 0.012, y + r - 0.001], [sx + 0.007, y + r - 0.001], [sx + 0.007, y + r + 0.0025], [sx + 0.002, y + r + 0.004], [sx - 0.004, y + r + 0.004]], -0.005, 0.005, "procmetal")); g.add(prism([[sx - 0.003, y + r + 0.002], [sx + 0.003, y + r + 0.002], [sx + 0.0015, line], [sx - 0.0005, line]], -0.0012, 0.0012, "procmetal", 0.0004)); }
    }
    if (isTwinSbs) {
      // Banda entre los dos cañones, con su estriado
      g.add(prism(rectP(x0 + 0.012, y + r * 0.55, x1 - 0.006, y + r * 0.98), -r * 0.55, r * 0.55, "procmetal", 0.001));
      for (const x of [x0 + L * 0.4, x1 - 0.02]) g.add(prism(cutRect(x - 0.007, y - r * 1.04, x + 0.007, y + r * 1.04, 0.004), -r * 1.4, r * 1.4, "procmetal", 0.0014));
    }
    // Marca de calibre, grabada en el costado del cañón
    if (p.role === "barrel" && !twin) for (const s of [-1, 1]) g.add(block(0.03, r * 0.5, 0.0006, x0 + Math.min(L * 0.36, d.fore.len + 0.04), y, s * (r * 0.985), "procengrave", 0.0002));
  }

  function muzzleDevice(p: LPoly) {
    const g = G("muzzle"), [x0, x1, , ] = boxOf(p.poly), r = (boxOf(p.poly)[3] - boxOf(p.poly)[2]) / 2, L = x1 - x0, k = d.barrel.muzzle, bore = Math.min(r * 0.62, Math.max(d.barrel.d, 0.016) * 0.42);
    const nut = (rr: number): Pt[] => [[0, 0], [0, rr - 0.0015], [0.0015, rr], [0.007, rr], [0.008, rr - 0.0014], [0.0095, rr - 0.0014], [0.0105, rr]];
    const mouth = (rr: number): Pt[] => [[L - 0.0018, rr], [L, rr - 0.0018], [L, bore + 0.001], [L - 0.001, bore], [L - 0.02, bore], [L - 0.02, 0]];
    if (k === "brake") {
      // Freno de cámaras: costados con ventanas pasantes, tapas y el tubo dentro
      const hs: Pt[][] = []; for (let i = 0; i < 3; i++) { const x = x0 + 0.0125 + i * 0.0125; hs.push([[x, -r * 0.5], [x + 0.0065, -r * 0.5], [x + 0.0085, r * 0.5], [x + 0.002, r * 0.5]]); }
      sides(g, r * 0.66, r * 0.34, (z0, z1) => prism([[x0, -r * 0.62], [x0 + 0.004, -r * 0.8], [x1 - 0.004, -r * 0.8], [x1, -r * 0.62], [x1, r * 0.62], [x1 - 0.004, r * 0.8], [x0 + 0.004, r * 0.8], [x0, r * 0.62]], z0, z1, "procmetal", 0.0012, hs));
      for (const s of [-1, 1]) g.add(prism(rectP(x0 + 0.001, s > 0 ? r * 0.52 : -r * 0.78, x1 - 0.001, s > 0 ? r * 0.78 : -r * 0.52), -r * 0.7, r * 0.7, "procmetal", 0.001));
      for (const x of [x0 + 0.001, x0 + 0.0215, x0 + 0.034, x1 - 0.007]) g.add(prism(rectP(x, -r * 0.6, x + 0.0035, r * 0.6), -r * 0.7, r * 0.7, "procmetal", 0.0006));
      g.add(barrelOf(x0, x1 + 0.0006, 0, 0, bore * 1.35, bore, "procpad", 12));
    } else if (k === "comp") {
      g.add(turned([...nut(r), [0.013, r], ...mouth(r)], [x0, 0, 0], "procmetal", 18));
      for (let i = 0; i < 3; i++) for (const a of [-0.7, 0, 0.7]) { const m = prism(cutRect(-0.0028, -0.004, 0.0028, 0.004, 0.0015), -0.0002, 0.0006, "procpad", 0.0002), h = new THREE.Group(); m.position.z = r; h.add(m); h.rotation.x = -Math.PI / 2 + a; h.position.set(x0 + 0.018 + i * 0.0095, 0, 0); g.add(h); }
    } else if (k === "choke") g.add(turned([[0, 0], [0, r - 0.001], [0.001, r], [0.012, r], [0.013, r - 0.0012], [0.0145, r - 0.0012], [0.0155, r], [0.017, r - 0.0012], [0.0185, r], [0.02, r - 0.0012], [0.0215, r], ...mouth(r)], [x0, 0, 0], "procmetal", 20));
    else {
      // Apagallamas: tuerca, cuello y cinco puntas separadas
      g.add(turned([...nut(r * 0.9), [L * 0.34, r * 0.9], [L * 0.38, r * 0.72], [L * 0.44, r * 0.72], [L * 0.44, 0]], [x0, 0, 0], "procmetal", 16)); g.add(rod(bore, L * 0.5, [x0 + L * 0.42, 0, 0], "procpad", 10));
      for (let i = 0; i < 5; i++) { const h = new THREE.Group(); h.add(prism([[x0 + L * 0.38, r * 0.62], [x1 - 0.002, r * 0.7], [x1, r * 0.78], [x1, r * 0.92], [x1 - 0.002, r], [x0 + L * 0.46, r], [x0 + L * 0.38, r * 0.86]], -r * 0.36, r * 0.36, "procmetal", 0.0008)); h.rotation.x = (i / 5) * Math.PI * 2; g.add(h); }
    }
  }

  function handguard(p: LPoly) {
    const g = G("front"), k = d.fore.kind, [x0, x1, lo, hi] = boxOf(p.poly), L = x1 - x0, h = hi - lo, hw = p.depth / 2, wood = k === "wood" || (k === "vented" && !scifi);
    const skin = wood ? M.furn : k === "heatshield" ? "procmetal" : "proctape";
    if (k === "wood" || k === "tube") {
      const G0 = { oval: k === "tube" ? 2.05 : 2.9, fr: 0.012 }; g.add(loft(p, skin, 1, 1, 4, 5, { ...G0, soft: [0, 0.004] }));
      // Casquillos metálicos en los dos extremos y canal para los dedos
      for (const r of [[0, 0.045], [0.955, 1]] as [number, number][]) g.add(loft(p, "procmetal", 1, 1, 4, 1, { ...G0, range: r, grow: 0.0008 }));
      const y = (lo + hi) / 2 - h * 0.02;
      if (k === "wood") { sides(g, hw - 0.0002, 0.0005, (z0, z1) => prism(slotP((x0 + x1) / 2, y, L * 0.76, 0.0045), z0, z1, "procpad", 0.0002)); for (const x of [x0 + L * 0.02, x1 - L * 0.022]) screws2(g, x, y, hw + 0.0006, 0.0022); }
      else for (let q = 0; q < 3; q++) for (let x = x0 + L * 0.1; x < x1 - L * 0.1; x += 0.028) { const t = new THREE.Group(), m = prism(cutRect(-0.0085, -0.0025, 0.0085, 0.0025, 0.0024), 0, 0.0006, "procpad", 0.0002); hideBack(m, 1); for (const s of [0, 1]) { const c = s ? m.clone() : m; const hh = new THREE.Group(); c.position.z = Math.min(hw, h / 2) - 0.0002; hh.add(c); hh.rotation.x = s * Math.PI + (q - 1) * 0.6; t.add(hh); } t.position.set(x, (lo + hi) / 2, 0); t.scale.set(1, h / 2 / Math.min(hw, h / 2), hw / Math.min(hw, h / 2)); g.add(t); }
      if (k === "wood") for (const r of [[0.18, 0.2], [0.8, 0.82]] as [number, number][]) g.add(loft(p, "procpad", 1, 1, 4, 1, { ...G0, range: r, grow: 0.0004 }));
    } else {
      // Guardamanos hueco: núcleo oscuro, solera y techo, y costados con ventanas pasantes por las que se ve dentro
      const shell = 0.0032, tH = Math.min(hw * 0.95, h * 0.36), cap = (y0: number, y1: number, up: boolean) => loft({ ...p, poly: up ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x0, y0], [x1 - 0.008, y0], [x1, y0 + 0.006], [x1, y1], [x0, y1]] }, skin, up ? 1 : 0, up ? 0 : 1, 4, 1, { fr: 0.003 }); // (techo y solera de media caña)
      g.add(prism(rectP(x0 + 0.003, lo + tH * 0.6, x1 - 0.005, hi - tH * 0.6), -hw + shell, hw - shell, "procpad", 0.001));
      g.add(cap(hi - tH, hi, true));
      g.add(cap(lo, lo + tH, false));
      const hs: Pt[][] = [], ya = lo + tH + 0.0012, yb = hi - tH - 0.0012, ym = (ya + yb) / 2, hh = yb - ya, a0 = x0 + 0.014, a1 = x1 - 0.012;
      if (k === "heatshield") { const n = Math.max(3, Math.floor((a1 - a0) / 0.02)), s = (a1 - a0) / n; for (let i = 0; i < n; i++) for (const row of hh > 0.02 ? [0.27, 0.73] : [0.5]) hs.push(ringP(a0 + (i + (row > 0.5 ? 0.62 : 0.38)) * s, ya + hh * row, Math.min(0.0045, hh * 0.19), 6)); }
      else if (k === "vented") { const n = Math.max(3, Math.floor((a1 - a0) / 0.02)), s = (a1 - a0) / n; for (let i = 0; i < n; i++) { const x = a0 + (i + 0.5) * s; hs.push([[x - 0.005, ya + hh * 0.22], [x, ya + hh * 0.22], [x + 0.005, yb - hh * 0.22], [x, yb - hh * 0.22]]); } }
      else { const n = Math.max(2, Math.floor((a1 - a0) / 0.034)), s = (a1 - a0) / n; for (let i = 0; i < n; i++) { hs.push(slotP(a0 + (i + 0.5) * s, ym, s * 0.68, Math.min(0.0085, hh * 0.45))); } }
      sides(g, hw - shell - 0.0004, shell + 0.0004, (z0, z1) => prism([[x0, ya], [x1 - 0.002, ya], [x1 - 0.002, yb], [x0, yb]], z0, z1, skin, 0.0012, hs));
      for (const x of [x0 + 0.007, x1 - 0.007]) { screws2(g, x, hi - tH * 0.8, hw - 0.0008, 0.0022); }
      g.add(loft({ ...p, poly: rectP(x1 - 0.004, lo + 0.002, x1 + 0.003, hi - 0.0012) }, "procmetal", 1, 1, 5, 1, { half: () => hw * 0.95, fr: 0.0005, soft: [0, 0.0025] })); // tapa delantera
      if (k === "rail") {
        const rl = L * 0.62, rx = x0 + L * 0.2;
        const bot = railStrip(rl, 0.007, 0.02, "procmetal", 0.0125); bot.rotation.x = Math.PI; bot.position.set(rx, lo + 0.0005, 0); g.add(bot);
        for (const s of [-1, 1]) { const m = railStrip(rl, 0.0062, Math.min(0.02, hh), "procmetal", 0.0125); m.rotation.x = s * Math.PI / 2; m.position.set(rx, ym, s * (hw - 0.0005)); g.add(m); }
        if (d.top !== "rail") { const m = railStrip(L * 0.9, 0.007, 0.02, "procmetal"); m.position.set(x0 + L * 0.05, hi - 0.0006, 0); g.add(m); }
      }
    }
    if (era === "rustic") for (const [a, b, gr] of [[0.28, 0.38, 0.0014], [0.36, 0.47, 0.002], [0.45, 0.55, 0.0015]] as [number, number, number][]) g.add(loft(p, "proctape", 1, 1, 4, 1, { range: [a, b], grow: gr, ...(wood ? { oval: 2.9, fr: 0.012 } : {}) })); // vueltas de cinta
  }

  function jacket(p: LPoly) {
    // Camisa de refrigeración: tubo ancho con agujeros abocardados, aros y tapa por la que sale el cañón
    const g = G("front"), [x0, x1] = boxOf(p.poly), r = p.depth / 2, L = x1 - x0;
    g.add(turned([[0, 0], [0, r * 1.04], [0.002, r * 1.09], [0.012, r * 1.09], [0.014, r], [L - 0.016, r], [L - 0.014, r * 1.07], [L - 0.004, r * 1.07], [L, r * 0.92], [L, r * 0.5], [L - 0.012, r * 0.45], [L - 0.012, 0]], [x0, 0, 0], "procmetal", 20));
    const n = Math.max(3, Math.floor((L - 0.05) / 0.024)), s = (L - 0.05) / n, hr = Math.min(0.0065, r * 0.3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
      const h = new THREE.Group(), m = turned([[0, hr + 0.0014], [0.0009, hr + 0.0002], [0.0004, 0]], [0, 0, r - 0.0002], "procpad", 8, "z"); h.add(m);
      h.rotation.x = ((k + (i % 2) * 0.5) / 6) * Math.PI * 2; h.position.x = x0 + 0.025 + (i + 0.5) * s; g.add(h);
    }
  }

  function magazine(p: LPoly) {
    const g = G("magazine"), [x0, x1, y0, y1] = boxOf(p.poly), hw = p.depth / 2, K = d.feed.kind;
    if ((K === "drum" || K === "cylinder") && p.poly.length === 8) { const m = drumMag(p.depth / 2, x1 - x0, K === "cylinder" ? 8 : 0); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); g.add(m); return; }
    if (K === "drum" || K === "cylinder") { g.add(prism(p.poly, -hw, hw, "magazine", 0.0018)); sides(g, hw - 0.0004, 0.0012, (z0, z1) => { const G2 = new THREE.Group(); for (const x of [x0 + 0.01, x1 - 0.01]) G2.add(prism(rectP(x - 0.002, y0 + 0.002, x + 0.002, y1 - 0.004), z0, z1, "magazine", 0.0005)); return G2; }); return; }
    if (K === "belt" && p.poly.length === 5) {
      // Caja de cinta: cuerpo con aspa estampada, tapa con pestillo, asa y la cinta de cartuchos entrando en el cajón
      g.add(prism(fillet(p.poly, 0.014, 4), -hw, hw, "proctape", 0.0065));
      g.add(prism(cutRect(x0 - 0.002, y1 - 0.009, x1 + 0.002, y1 + 0.001, 0.002), -hw * 1.05, hw * 1.05, "procmetal", 0.0012));
      const ix0 = x0 + 0.012, ix1 = x1 - 0.008, iy0 = y0 + 0.014, iy1 = y1 - 0.018, mx = (ix0 + ix1) / 2, my = (iy0 + iy1) / 2, q = 0.0035;
      sides(g, hw - 0.0004, 0.0016, (z0, z1) => { const G2 = new THREE.Group(); G2.add(prism(cutRect(ix0, iy0, ix1, iy1, 0.004), z0, z1, "proctape", 0.0008, [[[ix0 + 0.004 + q, iy0 + 0.004], [ix1 - 0.004 - q, iy0 + 0.004], [mx, my - q]], [[ix1 - 0.004, iy0 + 0.004 + q], [ix1 - 0.004, iy1 - 0.004 - q], [mx + q, my]], [[ix1 - 0.004 - q, iy1 - 0.004], [ix0 + 0.004 + q, iy1 - 0.004], [mx, my + q]], [[ix0 + 0.004, iy1 - 0.004 - q], [ix0 + 0.004, iy0 + 0.004 + q], [mx - q, my]]])); return G2; });
      g.add(prism(cutRect(mx - 0.008, y1 - 0.024, mx + 0.008, y1 - 0.004, 0.002), hw, hw + 0.004, "procmetal", 0.0012)); loop(g, x0 - 0.004, y1 - 0.03, 0.01);
      for (let i = 0; i < 6; i++) {
        const cx = x0 + 0.02 + i * 0.0115, cy = y1 + 0.006 + Math.sin((i / 5) * Math.PI) * 0.003;
        g.add(turned([[0, 0], [0, 0.0044], [0.03, 0.0044], [0.033, 0.0032], [0.038, 0.0031], [0.05, 0.0012], [0.05, 0]], [cx, cy, hw * 0.32 - 0.02], "procsteel", 9, "z")); g.add(block(0.0118, 0.0028, 0.012, cx + 0.0045, cy + 0.0035, hw * 0.32 - 0.004, "procmetal", 0.0006));
      }
      return;
    }
    if (K === "pan") {
      const cx = (x0 + x1) / 2, R = (x1 - x0) / 2, h = y1 - y0;
      g.add(turned([[0, 0], [0, R * 0.9], [0.002, R * 0.96], [h * 0.4, R], [h * 0.5, R * 0.985], [h * 0.6, R], [h - 0.004, R * 0.97], [h - 0.001, R * 0.84], [h - 0.001, R * 0.36], [h + 0.003, R * 0.33], [h + 0.003, R * 0.12], [h + 0.006, R * 0.1], [h + 0.006, 0]], [cx, y0, 0], "magazine", 28, "y"));
      g.add(turned([[-0.016, 0], [-0.016, R * 0.4], [-0.006, R * 0.4], [-0.005, R * 0.34], [0.001, R * 0.34], [0.001, 0]], [cx, y0, 0], "procmetal", 24, "y")); // (22/12: el plato gira sobre su pivote; antes quedaba a 4 mm del cajón, en el aire)
      for (let i = 0; i < 12; i++) { const m = prism([[R * 0.4, 0], [R * 0.82, 0], [R * 0.8, 0.002], [R * 0.42, 0.002]], -0.002, 0.002, "magazine", 0.0006), t = new THREE.Group(); t.add(m); t.position.set(cx, y1 - 0.0013, 0); t.rotation.y = (i / 12) * Math.PI * 2; g.add(t); }
      return;
    }
    // Cargador de caja (recto, curvo o superior): cuerpo biselado, nervios en relieve, testigos y base con labio
    g.add(prism(fillet(p.poly, 0.005, 2), -hw, hw, "magazine", Math.min(0.0055, hw * 0.42)));
    const N = p.poly.length, front: Pt[] = N === 4 ? [p.poly[1], p.poly[2]] : N === 14 ? p.poly.slice(0, 7) : [p.poly[1], p.poly[2], p.poly[3]], rear: Pt[] = N === 4 ? [p.poly[0], p.poly[3]] : N === 14 ? p.poly.slice(7).reverse() : [p.poly[0], p.poly[5], p.poly[4]];
    const on = (e: Pt[], t: number): Pt => { const u = Math.min(0.9999, Math.max(0, t)) * (e.length - 1), i = Math.floor(u), q = u - i; return [e[i][0] + (e[i + 1][0] - e[i][0]) * q, e[i][1] + (e[i + 1][1] - e[i][1]) * q]; };
    const at = (t: number, s: number): Pt => { const a = on(rear, t), b = on(front, t); return [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; };
    const strip = (t0: number, t1: number, s0: number, s1: number): Pt[] => { const n = N === 4 ? 1 : 6, a: Pt[] = [], b: Pt[] = []; for (let i = 0; i <= n; i++) { const t = t0 + ((t1 - t0) * i) / n; a.push(at(t, s0)); b.push(at(t, s1)); } return [...a, ...b.reverse()]; };
    sides(g, hw - 0.0004, 0.0013, (z0, z1) => {
      const G2 = new THREE.Group();
      for (const [a, b] of [[0.1, 0.17], [0.83, 0.9]]) G2.add(prism(strip(0.16, 0.9, a, b), z0, z1, "magazine", 0.0005)); // largueros
      if (d.family === "shotgun") for (let t = 0.24; t < 0.86; t += 0.13) G2.add(prism(strip(t, t + 0.055, 0.24, 0.76), z0, z1, "magazine", 0.0006)); // costillas anchas
      else { G2.add(prism(strip(0.2, 0.86, 0.32, 0.38), z0, z1, "magazine", 0.0005)); for (let t = 0.6; t < 0.88; t += 0.07) G2.add(prism(strip(t, t + 0.03, 0.44, 0.78), z0, z1, "magazine", 0.0005)); }
      return G2;
    });
    if (d.family !== "shotgun") for (let t = 0.28; t < 0.56; t += 0.13) { const c = at(t, 0.6); for (const s of [-1, 1]) { g.add(turned(([[0, 0.0032], [0.0008, 0.0028], [0.0008, 0.002], [0.0002, 0.002], [0.0002, 0]] as Pt[]).map(([u, r]) => [u * s, r] as Pt), [c[0], c[1], s * (hw - 0.0002)], "procpad", 8, "z")); } }
    { const e0 = at(1, 1), e1 = at(1, 0), dx = e0[0] - e1[0], dy = e0[1] - e1[1], l = Math.hypot(dx, dy), up = K === "topbox" ? 1 : -1, m = prism([[-0.002, up * -0.004], [l + 0.004, up * -0.004], [l + 0.005, up * 0.002], [l + 0.001, up * 0.005], [-0.001, up * 0.005], [-0.003, up * 0.001]], -hw * 1.14, hw * 1.14, "procpad", 0.0014); m.position.set(e1[0], e1[1], 0); m.rotation.z = Math.atan2(dy, dx); g.add(m); }
  }

  function topPart(p: LPoly) {
    const g = G("front"), [x0, x1, y0, y1] = boxOf(p.poly);
    if (d.top === "rail") {
      const m = railStrip(x1 - x0, y1 - y0 + 0.0002, 0.0225, "procmetal", 0.0118); m.position.set(x0, y0, 0); g.add(m);
      // Donde el lomo queda por debajo del raíl (cajón escalonado, guardamanos más bajo) va un puente con ventanas: antes
      // el raíl volaba hasta 3 cm por encima del arma sin apoyarse en nada
      const under = (x: number) => { let t = -Infinity; for (const q of polys) if (q.role === "body" || q.role === "front") { const c = cutPoly(q.poly, x); if (c && c[1] > t) t = c[1]; } return t; };
      // (el puente sigue el lomo punto a punto: así apoya también donde el cajón cae en curva)
      let run: Pt[] = []; const N = Math.ceil((x1 - x0) / 0.006), close = () => {
        const a = run[0]?.[0] ?? 0, b = run[run.length - 1]?.[0] ?? 0, r = run; run = [];
        if (b - a < 0.006) return;
        const n = Math.max(1, Math.floor((b - a - 0.008) / 0.034)), q = (b - a - 0.008) / n, hs: Pt[][] = [];
        for (let i = 0; i < n; i++) { const u = a + 0.004 + q * i + 0.004, v = u + q - 0.008, m = Math.max(...r.filter(([x]) => x > u - 0.006 && x < v + 0.006).map(([, y]) => y)); if (v - u > 0.01 && y0 - m > 0.009) hs.push(cutRect(u, m + 0.001, v, y0 - 0.002, 0.003)); }
        g.add(prism([...r.map(([x, y]) => [x, y - 0.002] as Pt), [b, y0 + 0.001], [a, y0 + 0.001]], -0.0075, 0.0075, "procmetal", 0.0012, hs));
      };
      for (let i = 0; i <= N; i++) { const x = x0 + ((x1 - x0) * i) / N, t = under(Math.min(Math.max(x, x0 + 1e-4), x1 - 1e-4)); if (!Number.isFinite(t)) {
          // (hasta el final exacto de la pieza de debajo, no hasta el último paso de la cuenta)
          if (run.length) { let ok = run[run.length - 1][0], no = x; for (let k = 0; k < 6; k++) { const m = (ok + no) / 2; if (Number.isFinite(under(m))) ok = m; else no = m; } run.push([ok, Math.min(under(ok), y0)]); }
          close(); continue;
        } run.push([x, Math.min(t, y0)]); }
      close();
      railAt = new THREE.Vector3((x0 + x1) / 2, y1, 0); railLength = x1 - x0; sightY = y1 + 0.008; sightX = x0 + 0.01;
      // (solo en escopetas: las demás montan las miras de hierro del catálogo, ver assembler `procIron`)
      if (d.family === "shotgun") { rearSight(g, x0 + 0.01, y1 - 0.001, sightY); frontSight(g, x1 - 0.01, y1 - 0.001, sightY); } // miras abatibles en los extremos
    } else if (d.top === "optic") {
      // Mira integrada en carcasa (tipo óptica de bullpup): visor con su lente
      G("receiver").add(loft(p, "proctape", 1, 0.2, 5, 6, { fr: 0.012, soft: 0.004 })); const y = y1 - 0.016, L = x1 - x0 + 0.01;
      g.add(turned([[0, 0.012], [0, 0.0165], [0.002, 0.018], [0.014, 0.018], [0.016, 0.016], [L - 0.016, 0.016], [L - 0.014, 0.019], [L - 0.001, 0.019], [L, 0.018], [L, 0.0145], [L - 0.006, 0.014]], [x0 - 0.005, y, 0], "procmetal", 20));
      g.add(rod(0.0142, 0.002, [x1 - 0.003, y, 0], "procpad", 16)); g.add(rod(0.012, 0.002, [x0 - 0.003, y, 0], "procpad", 16));
      g.add(rod(0.006, 0.01, [(x0 + x1) / 2, y1 - 0.002, 0], "procmetal", 12, "y")); g.add(rod(0.006, 0.01, [(x0 + x1) / 2, y, 0.014], "procmetal", 12, "z"));
      sightY = y;
    } else if (d.top === "rib") {
      // Banda ventilada: solera estriada sobre pilares, con el punto en la punta
      const t = Math.max(0.0022, (y1 - y0) * 0.45), n = Math.max(3, Math.round((x1 - x0) / 0.032)), s = (x1 - x0) / n, poly: Pt[] = [[x0, y1], [x0, y0]];
      for (let i = 0; i < n; i++) { const a = x0 + i * s; poly.push([a + s * 0.24, y0], [a + s * 0.24, y1 - t], [a + s * 0.92, y1 - t], [a + s * 0.92, y0]); }
      poly.push([x1, y0], [x1, y1]); g.add(prism(poly, -p.depth / 2, p.depth / 2, "procmetal", 0.0009));
      for (const z of [-1, 1]) g.add(block(x1 - x0 - 0.01, 0.0006, 0.0014, (x0 + x1) / 2, y1 + 0.0001, z * p.depth * 0.2, "procpad", 0.0002));
      g.add(turned([[0, 0.0024], [0.002, 0.0024], [0.0036, 0.0012], [0.004, 0]], [x1 - 0.006, y1 - 0.0002, 0], "procdisplay", 7, "y"));
      sightY = y1 + 0.002; sightX = x0 + (x1 - x0) * 0.2;
    } else if (d.top === "iron" && d.family === "shotgun") {
      // Alza de corredera: base, hoja con su cursor y muesca entre dos orejas
      const sx = x0 + (x1 - x0) * 0.6;
      g.add(prism([[x0, y0], [x1, y0], [x1, y0 + 0.004], [x1 - 0.008, y0 + 0.007], [x0 + 0.004, y0 + 0.007], [x0, y0 + 0.004]], -p.depth * 0.75, p.depth * 0.75, "procmetal", 0.0012));
      g.add(prism([[x0 + 0.003, y0 + 0.006], [x1 - 0.002, y0 + 0.0065], [x1 - 0.002, y0 + 0.0082], [x0 + 0.003, y0 + 0.0082]], -0.0045, 0.0045, "procsteel", 0.0005)); g.add(block(0.007, 0.004, 0.015, x0 + (x1 - x0) * 0.3, y0 + 0.0082, 0, "procmetal", 0.0008));
      for (const z of [-1, 1]) g.add(prism([[sx - 0.004, y0 + 0.004], [sx + 0.005, y0 + 0.004], [sx + 0.002, y1], [sx - 0.002, y1]], z * 0.0028, z * 0.0075, "procmetal", 0.0006));
      sightY = y1; sightX = sx;
    }
  }
  // Legendarias: incrustación grabada y detalle de latón (pieza distintiva sutil)
  if (look.legendary) { const y = bull ? f.top - 0.014 : f.bot + H * 0.3, zl = w / 2 * (bull ? 1 : 1.035); for (const z of [-1, 1]) G("receiver").add(block(f.x1 * 0.5, 0.0016, 0.0008, f.x1 * 0.5, y, z * (zl + 0.0002), "procdisplay", 0.0002)); }
  const mz = new THREE.Vector3(f.muzzleX, 0, 0);
  const all = new THREE.Box3().setFromObject(group);
  return { group, parts: Object.entries(roles).map(([role, object]) => ({ object, role: role as PartRole })), muzzle: mz, sightY, sightX, railAt, railLength, length: all.max.x - all.min.x };
}
