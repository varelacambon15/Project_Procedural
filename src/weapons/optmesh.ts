// Miras propias (acc:reddot, acc:reflex, acc:holo, acc:acog/-c, acc:magnified, acc:scope2/6), hechas por código a medida del raíl.
// (23/12) Eran cajas y tubos lisos sobre dos tacos. Ahora: montura con mordazas y tuercas, cuerpos torneados con sus escalones, torretas
// estriadas, anillas partidas con tornillos y lentes metidas en su aro. Los tubos son huecos de verdad: al apuntar se mira a través.
import * as THREE from "three";
import { block, cutRect, fuse, prism, ringP, screw, turned } from "./detail";
import { fillet, type P2 } from "./loft";

const MATS: Record<string, () => THREE.Material> = {
  Steel: () => new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42, vertexColors: true }),
  Polymer: () => new THREE.MeshStandardMaterial({ name: "Polymer", color: 0x232426, metalness: 0.15, roughness: 0.65, vertexColors: true }),
  Port: () => new THREE.MeshStandardMaterial({ name: "Port", color: 0x060607, metalness: 0, roughness: 1 }),
};
// Óptica: único uso de MeshPhysicalMaterial (el visor devuelve un reflejo nítido de vidrio real). (E19: vidrio claro que no ocluye al apuntar)
const glass = () => new THREE.MeshPhysicalMaterial({ name: "Glass", color: 0xbfe4ff, metalness: 0.05, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
const redDot = () => new THREE.MeshBasicMaterial({ color: 0xff3020 });

/** Perfil (z, y) extruido a lo largo del arma, de `x0` a `x1`. */
function alongX(poly: P2[], x0: number, x1: number, name: string, c = 0.0008, holes: P2[][] = []): THREE.Mesh {
  const m = prism(poly.map(([z, y]) => [-z, y] as P2), x0, x1, name, c, holes.map((h) => h.map(([z, y]) => [-z, y] as P2))); m.rotation.y = Math.PI / 2; return m;
}
const disc = (r: number, x: number, y: number, mat: THREE.Material, seg = 28) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, seg), mat); m.rotation.y = Math.PI / 2; m.position.set(x, y, 0); return m; };
/** Pie de raíl de `x0` a `x1`: placa, mordazas a los lados y `n` tuercas con su espiga a la derecha. */
function foot(g: THREE.Group, x0: number, x1: number, n: number, h = 0.007) {
  g.add(alongX([[-0.0115, 0.0012], [-0.0095, 0], [0.0095, 0], [0.0115, 0.0012], [0.0115, h - 0.0016], [0.0098, h], [-0.0098, h], [-0.0115, h - 0.0016]], x0, x1, "Steel"));
  for (const s of [-1, 1]) g.add(prism(cutRect(x0 + 0.002, -0.0022, x1 - 0.002, h - 0.0016, 0.0016), s > 0 ? 0.0108 : -0.0136, s > 0 ? 0.0136 : -0.0108, "Steel", 0.0007));
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + 0.009 + ((x1 - x0 - 0.018) * i) / (n - 1), y = h * 0.42;
    g.add(turned([[0, 0.0036], [0.0008, 0.0042], [0.0042, 0.0042], [0.005, 0.0036], [0.005, 0.0018], [0.0066, 0.0018], [0.0066, 0]], [x, y, 0.0132], "Steel", 6, "z")); screw(g, x, y, -0.0134, -1, 0.0028, "Steel");
  }
}
/** Torreta estriada (eje `y` hacia arriba o `z` hacia la derecha) con su base, tapa y ranura. */
function turret(g: THREE.Group, at: [number, number, number], r: number, h: number, axis: "y" | "z") {
  g.add(turned([[0, r * 1.18], [h * 0.16, r * 1.18], [h * 0.2, r * 0.86], [h * 0.36, r * 0.86]], at, "Steel", 18, axis), turned([[h * 0.36, r * 0.8], [h * 0.36, r], [h * 0.86, r]], at, "Steel", 20, axis, [12, 0.08, h * 0.35, h * 0.87]), turned([[h * 0.86, r], [h, r * 0.8], [h, 0]], at, "Steel", 18, axis));
  g.add(axis === "y" ? block(r * 1.2, 0.0006, r * 0.2, at[0], at[1] + h, at[2], "Port", 0) : block(r * 1.2, r * 0.2, 0.0006, at[0], at[1], at[2] + h, "Port", 0));
}
/** Anilla partida: aro, orejetas con dos tornillos por lado y pata hasta su propio pie de raíl. */
function ringMount(g: THREE.Group, x: number, y: number, r: number, w = 0.012) {
  foot(g, x - w * 0.85, x + w * 0.85, 1, 0.006);
  g.add(turned([[0, r * 0.99], [0, r + 0.0022], [0.0006, r + 0.0028], [w - 0.0006, r + 0.0028], [w, r + 0.0022], [w, r * 0.99]], [x - w / 2, y, 0], "Steel", 24));
  for (const s of [-1, 1]) {
    const z = s * (r + 0.0036); g.add(block(w, 0.0052, 0.0046, x, y + 0.0032, z, "Steel", 0.0007), block(w, 0.0052, 0.0046, x, y - 0.0032, z, "Steel", 0.0007));
    for (const d of [-1, 1]) g.add(turned([[0, 0.0016], [0.0009, 0.0014], [0.0009, 0.0007], [0.0002, 0.0006], [0.0002, 0]], [x + d * w * 0.24, y + 0.0058, z], "Steel", 6, "y"));
  }
  const ro = r + 0.0012, W = Math.min(r * 0.92, 0.0108), t = y - Math.sqrt(ro * ro - W * W), cuna = [0.66, 0.33, 0, -0.33, -0.66].map((k) => [W * k, y - Math.sqrt(ro * ro - W * W * k * k)] as P2); // (la pata acaba en cuna, por fuera del tubo, y se estrecha por el medio)
  if (y - ro > 0.0062) g.add(alongX([[-0.0102, 0.0052], [0.0102, 0.0052], [W * 0.78, 0.0052 + (t - 0.0052) * 0.45], [W, t], ...cuna, [-W, t], [-W * 0.78, 0.0052 + (t - 0.0052) * 0.45]], x - w / 2, x + w / 2, "Steel", 0.0008));
}
/** Tubo hueco a lo largo de +X: `out` = perfil exterior [x, radio]; `ri`/`rf` = radio libre detrás y delante (abocinado). */
function hollow(g: THREE.Group, y: number, out: P2[], ri: number, rf: number, name = "Steel", flute?: [number, number, number, number]) {
  const a = out[0][0], b = out[out.length - 1][0], q = a + (b - a) * 0.55;
  g.add(turned([[a, ri], ...out, [b, rf]], [0, y, 0], name, 24, "x", flute), turned([[b, rf], [b - 0.0045, rf * 0.985], [q, ri], [a, ri]], [0, y, 0], "Port", 24));
}

/** Mira. Origen en la base (centro inferior), eje +X hacia delante. `rail` = largo disponible del raíl. */
export function buildOptic(id: string, rail: number, L: number): { group: THREE.Group; sightHeight: number } {
  const g = new THREE.Group(); let h = 0.04;
  if (id === "acc:reddot") {
    // Punto rojo de tubo corto: pie con cuello, capuchón torneado, mando de brillo a la derecha y tapa de la torreta arriba
    foot(g, -0.02, 0.02, 2);
    g.add(prism([[-0.018, 0.006], [0.018, 0.006], [0.0155, 0.0125], [0.0155, 0.019], [0.018, 0.0265], [-0.018, 0.0265], [-0.0155, 0.019], [-0.0155, 0.0125]], -0.0088, 0.0088, "Polymer", 0.0014, [cutRect(-0.0095, 0.0105, 0.0095, 0.018, 0.0022)]));
    hollow(g, h, [[-0.0195, 0.0152], [-0.0188, 0.016], [-0.0155, 0.016], [-0.0148, 0.0152], [-0.0125, 0.0152], [-0.0115, 0.0164], [0.0105, 0.0164], [0.0115, 0.0155], [0.0138, 0.0155], [0.0146, 0.0166], [0.0208, 0.0166], [0.0215, 0.016]], 0.0132, 0.0138);
    g.add(turned([[0, 0.0088], [0.003, 0.0088], [0.0036, 0.0074], [0.0044, 0.0082], [0.0098, 0.0082], [0.0106, 0.0072], [0.0106, 0]], [0.0005, h - 0.0035, 0.0142], "Steel", 24, "z", [14, 0.09, 0.0043, 0.0099]), block(0.009, 0.0014, 0.0006, 0.0005, h - 0.0035, 0.0249, "Port", 0));
    g.add(turned([[0, 0.0066], [0.0025, 0.0066], [0.0032, 0.0058], [0.0066, 0.0058], [0.0072, 0.005], [0.0072, 0]], [0.0005, h + 0.0148, 0], "Steel", 20, "y", [12, 0.08, 0.0031, 0.0067]), block(0.007, 0.0006, 0.0012, 0.0005, h + 0.0222, 0, "Port", 0));
    for (const x of [-0.011, 0.012]) screw(g, x, 0.0095, -0.0088, -1, 0.0019, "Steel");
    g.add(disc(0.0137, 0.0165, h, glass())); const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0012, 6, 4), redDot()); dot.position.set(0.012, h, 0); g.add(dot);
  } else if (id === "acc:reflex") {
    // Réflex abierta: carcasa baja en cuña, marco de aluminio con escuadras a los lados, botones y tornillos de montaje
    h = 0.037; const X = 0.0125;
    foot(g, -0.021, 0.02, 2); g.add(prism(cutRect(-0.0225, 0.0062, 0.0215, 0.0115, 0.0016), -0.0128, 0.0128, "Steel", 0.0009));
    g.add(prism([[-0.0235, 0.0108], [0.02, 0.0108], [0.02, 0.0205], [0.006, 0.0205], [-0.006, 0.0182], [-0.0205, 0.0172], [-0.0235, 0.0145]], -0.0135, 0.0135, "Polymer", 0.0017));
    const fuera = fillet([[-0.0182, 0.0185], [0.0182, 0.0185], [0.0182, 0.0545], [-0.0182, 0.0545]], (p) => (p[1] > 0.03 ? 0.0085 : 0.0025), 5), luz = fillet([[-0.0152, 0.0222], [0.0152, 0.0222], [0.0152, 0.0515], [-0.0152, 0.0515]], (p) => (p[1] > 0.03 ? 0.0062 : 0.0025), 5);
    g.add(alongX(fuera, X - 0.0042, X + 0.0042, "Steel", 0.0009, [luz]));
    for (const s of [-1, 1]) {
      g.add(prism([[X, 0.0135], [X - 0.027, 0.0135], [X - 0.027, 0.0175], [X - 0.012, 0.0225], [X - 0.0035, 0.041], [X, 0.041]], s > 0 ? 0.0133 : -0.0168, s > 0 ? 0.0168 : -0.0133, "Steel", 0.0008)); // (escuadra que protege el marco)
      for (const x of [-0.0085, -0.0015]) g.add(turned([[0, 0.0022], [0.0011 * s, 0.0021], [0.0016 * s, 0.0015], [0.0016 * s, 0]], [x, 0.0163, s * 0.0167], "Polymer", 12, "z")); screw(g, 0.0085, 0.0168, s * 0.0168, s, 0.002, "Steel");
      g.add(turned([[0, 0.0021], [0.0008, 0.0018], [0.0008, 0.0009], [0.0002, 0.0008], [0.0002, 0]], [-0.0165, 0.0172, s * 0.0085], "Steel", 10, "y"));
    }
    g.add(block(0.006, 0.0032, 0.0062, -0.0045, 0.0195, 0, "Steel", 0.0008), disc(0.0016, -0.0014, 0.0198, MATS.Port(), 10)); // (emisor)
    const v = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(luz.map(([z, y]) => new THREE.Vector2(z, y))), 1), glass()); v.rotation.y = Math.PI / 2; v.position.x = X; g.add(v);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.0038, 0.0047, 20), redDot()); ring.rotation.y = Math.PI / 2; ring.position.set(X - 0.001, h, 0); g.add(ring);
  } else if (id === "acc:holo") {
    // Holográfica: base con palanca de cierre, carcasa con el cajón de la pila cruzado delante y capucha de chapa atornillada
    h = 0.047;
    foot(g, -0.04, 0.043, 2); g.add(prism([[-0.0435, 0.006], [0.0445, 0.006], [0.0445, 0.0118], [0.041, 0.0142], [-0.0435, 0.0142]], -0.0145, 0.0145, "Steel", 0.0012));
    g.add(prism([[-0.0425, 0.0132], [0.0425, 0.0132], [0.0425, 0.0265], [0.036, 0.0325], [0.0085, 0.0325], [0.0045, 0.0298], [-0.0425, 0.0298]], -0.0165, 0.0165, "Polymer", 0.002));
    g.add(turned([[0, 0.0085], [0.0012, 0.0096], [0.032, 0.0096], [0.0332, 0.0088], [0.0332, 0.0074], [0.0358, 0.0074], [0.0364, 0.0068], [0.0364, 0]], [0.032, 0.0232, -0.0172], "Polymer", 24, "z", [10, 0.06, 0.0334, 0.0359])); // pila
    const cap: P2[] = fillet([[-0.0188, 0.026], [0.0188, 0.026], [0.0188, 0.0668], [-0.0188, 0.0668]], (p) => (p[1] > 0.04 ? 0.0052 : 0.001), 3), hue: P2[] = fillet([[-0.0152, 0.0305], [0.0152, 0.0305], [0.0152, 0.0632], [-0.0152, 0.0632]], (p) => (p[1] > 0.04 ? 0.0034 : 0.002), 3);
    g.add(alongX(cap, -0.0385, -0.0325, "Steel", 0.001, [hue]), alongX(cap, 0.0002, 0.0062, "Steel", 0.001, [hue])); // (aros de las dos ventanas)
    const techo: P2[] = [[-0.0186, 0.0255], [-0.0186, 0.062], [-0.0135, 0.0666], [0.0135, 0.0666], [0.0186, 0.062], [0.0186, 0.0255], [0.0162, 0.0255], [0.0162, 0.0611], [0.0126, 0.0642], [-0.0126, 0.0642], [-0.0162, 0.0611], [-0.0162, 0.0255]];
    g.add(alongX(techo, -0.033, 0.0008, "Steel", 0.0006));
    for (const s of [-1, 1]) {
      g.add(prism([[-0.0405, 0.0215], [0.0085, 0.0215], [0.0055, 0.0365], [-0.0012, 0.0405], [-0.0305, 0.0405], [-0.0382, 0.0365]], s > 0 ? 0.0166 : -0.0206, s > 0 ? 0.0206 : -0.0166, "Polymer", 0.0012, [cutRect(-0.0245, 0.0292, -0.0085, 0.0345, 0.0018)]));
      for (const x of [-0.034, 0.0015]) screw(g, x, 0.0262, s * 0.0206, s, 0.0024, "Steel"); for (const x of [0.013, 0.0165, 0.02]) g.add(block(0.0014, 0.0085, 0.0008, x, 0.0258, s * 0.0167, "Port", 0));
      g.add(turned([[0, 0.0032], [-0.0014, 0.003], [-0.0019, 0.0024], [-0.0019, 0]], [-0.0422, 0.0212, s * 0.0068], "Steel", 14)); // botones de brillo, detrás
    }
    g.add(prism([[-0.0125, 0.0025], [0.0155, 0.0025], [0.019, 0.0045], [0.0155, 0.0075], [-0.0125, 0.0082]], 0.0138, 0.0168, "Steel", 0.0008)); // palanca de cierre
    const pv = hue.map(([z, y]) => new THREE.Vector2(z, y)); for (const x of [-0.0355, 0.0032]) { const w = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pv), 1), glass()); w.rotation.y = Math.PI / 2; w.position.x = x; g.add(w); }
    const dot = new THREE.Mesh(new THREE.RingGeometry(0.0025, 0.0035, 16), redDot()); dot.rotation.y = Math.PI / 2; dot.position.set(0.0015, h, 0); g.add(dot);
  } else if (id === "acc:scope2" || id === "acc:scope6") {
    // Visor de tubo: ocular con aro de enfoque, anillo de aumentos estriado, silla de torretas, campana del objetivo y dos anillas partidas
    const big = id === "acc:scope6", len = big ? Math.min(Math.max(0.17, L * 0.34), rail * 1.6 + 0.1) : Math.min(Math.max(0.12, L * 0.16), rail * 1.6 + 0.06), R = big ? 0.015 : 0.0125, O = R * (big ? 1.62 : 1.34), C = R * 1.3, a = -len / 2, b = len / 2, ri = R * 0.9;
    h = O + (big ? 0.0125 : 0.0105); const X = (t: number) => a + len * t;
    hollow(g, h, [[a, C - 0.0008], [a + 0.0008, C], [X(0.055), C], [X(0.06), C * 0.95], [X(0.075), C * 0.95], [X(0.08), C], [X(0.17), C], [X(0.235), R * 1.03], [X(0.31), R], [X(0.68), R], [X(0.8), O * 0.98], [X(0.815), O], [X(0.955), O], [X(0.96), O * 0.96], [X(0.968), O * 0.96], [X(0.972), O], [b - 0.0008, O], [b, O - 0.0008]], ri, O * 0.9);
    g.add(turned([[0, R], [0, R * 1.26], [len * 0.056, R * 1.26], [len * 0.056, R]], [X(0.245), h, 0], "Steel", 28, "x", [16, 0.05, -0.0005, len * 0.0565]), block(len * 0.02, 0.0032, 0.004, X(0.273), h + R * 1.32, 0, "Steel", 0.0007)); // aumentos y su uña
    const sx = X(0.49), sw = len * 0.055, q = R * 1.17; g.add(alongX(fillet([[-q, h - q], [q, h - q], [q, h + q], [-q, h + q]], R * 0.42, 3), sx - sw, sx + sw, "Steel", 0.0012, [ringP(0, h, R * 0.97, 20)]));
    const tr = Math.min(R * 0.56, sw * 0.86); turret(g, [sx, h + q - 0.0004, 0], tr, R * (big ? 1.05 : 0.86), "y"); turret(g, [sx, h, q - 0.0004], tr, R * (big ? 0.95 : 0.78), "z");
    if (big) g.add(turned([[0, tr * 1.25], [-0.0045, tr * 1.25], [-0.0055, tr * 1.1], [-0.0055, 0]], [sx, h, -q + 0.0004], "Steel", 24, "z", [12, 0.07, -0.0046, -0.0002])); // paralaje, a la izquierda
    ringMount(g, X(0.37), h, R, 0.0115); ringMount(g, X(0.62), h, R, 0.0115);
    g.add(disc(O * 0.9, b - 0.0045, h, glass()));
  } else {
    // Prismática (ACOG y ×4): ocular corto, cuerpo forjado con cresta, objetivo ancho y pata de una pieza con ventana
    const c = id === "acc:acog-c", len = Math.min(Math.max(c ? 0.088 : 0.128, L * (c ? 0.12 : 0.165)), rail * 1.6 + (c ? 0.05 : 0.08)), R = c ? 0.0118 : 0.0145, O = R * 1.36, a = -len / 2, b = len / 2, X = (t: number) => a + len * t, ri = R * 0.92, m4 = id === "acc:magnified";
    h = O + (c ? 0.014 : 0.0185);
    hollow(g, h, [[a, R * 1.14], [a + 0.0009, R * 1.2], [X(0.05), R * 1.2], [X(0.055), R * 1.12], [X(0.075), R * 1.12], [X(0.08), R * 1.2], [X(0.14), R * 1.2], [X(0.17), R * 1.08], [X(0.56), R * 1.08], [X(0.66), O * 0.98], [X(0.68), O], [X(0.9), O], [X(0.905), O * 0.96], [X(0.925), O * 0.96], [X(0.93), O], [b - 0.0009, O], [b, O * 0.95]], ri, O * 0.88, m4 ? "Polymer" : "Steel");
    const q = R * 1.2, cu: P2[] = [[-q, h - q * 0.62], [-q * 0.6, h - q * 1.02], [q * 0.6, h - q * 1.02], [q, h - q * 0.62], [q, h + q * 0.55], [q * 0.52, h + q * 1.1], [-q * 0.52, h + q * 1.1], [-q, h + q * 0.55]];
    g.add(alongX(cu, X(0.2), X(0.55), m4 ? "Polymer" : "Steel", 0.0016, [ringP(0, h, R * 1.0, 20)]));
    const cy = h + q * 1.08, alto = h + O * 1.05 - cy; // cresta: del lomo del cuerpo al objetivo, con su canal
    g.add(prism([[X(0.22), cy - 0.001], [X(0.94), cy - 0.001], [X(0.94), cy + alto + 0.0022], [X(0.62), cy + alto + 0.0022], [X(0.52), cy + 0.0026], [X(0.24), cy + 0.0026]], -q * 0.4, q * 0.4, m4 ? "Polymer" : "Steel", 0.0009), block(len * 0.3, 0.0008, q * 0.34, X(0.78), cy + alto + 0.0023, 0, "Port", 0));
    turret(g, [X(0.36), cy + 0.0018, 0], R * 0.42, R * 0.5, "y"); turret(g, [X(0.36), h, q - 0.0004], R * 0.42, R * 0.5, "z");
    for (const s of [-1, 1]) { g.add(prism(cutRect(X(0.23), h - q * 0.42, X(0.3), h + q * 0.42, 0.0014), s > 0 ? q - 0.0004 : -q - 0.0008, s > 0 ? q + 0.0008 : -q + 0.0004, "Steel", 0.0005), prism(cutRect(X(0.42), h - q * 0.42, X(0.53), h + q * 0.42, 0.0014), s > 0 ? q - 0.0004 : -q - 0.0008, s > 0 ? q + 0.0008 : -q + 0.0004, "Steel", 0.0005)); screw(g, X(0.475), h, s * (q + 0.0008), s, 0.0021, "Steel"); }
    const p0 = X(0.2), p1 = X(0.64), top = h - q * 0.9; foot(g, p0 - 0.003, p1 + 0.003, 2);
    const v: P2[] = cutRect(p0 + (p1 - p0) * 0.26, 0.0095, p1 - (p1 - p0) * 0.26, Math.max(0.0125, top - 0.0035), 0.0022);
    g.add(prism([[p0, 0.006], [p1, 0.006], [p1 - 0.003, 0.0105], [X(0.56), top], [X(0.2), top], [p0 + 0.002, 0.0105]], -0.0082, 0.0082, m4 ? "Polymer" : "Steel", 0.0013, top > 0.0165 ? [v] : []));
    g.add(disc(O * 0.88, b - 0.0045, h, glass()));
  }
  // Una malla por material, con los materiales de siempre (acero, polímero, ánima, vidrio)
  const own = new Map<string, THREE.Material>();
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name, mk = MATS[n]; if (mk) { if (!own.has(n)) own.set(n, mk()); m.material = own.get(n)!; } });
  fuse(g); return { group: g, sightHeight: h };
}
