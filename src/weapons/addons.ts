// Geometría de los añadidos estructurales (low poly, por código). Cada uno ocupa exactamente la caja que el generador
// usó en la silueta (de x0 a x1, de y a y + h) y toma el color del arma por su rol (acabado del arma: anti-parche).
// Roles neutros: ni las manos ni las animaciones los confunden con la empuñadura, el guardamanos o la palanca.
import * as THREE from "three";
import type { Addon, PartRole } from "./types";
import { prism, softBox, turned, wallOf } from "./detail";
import { fillet, type P2 } from "./loft";

function box(w: number, h: number, d: number, x: number, y: number, z = 0, name = "add") {
  return softBox(w, h, d, x, y, z, name);
}
function tube(r: number, len: number, x: number, y: number, name = "add", seg = 24) {
  const c = Math.min(r * 0.2, len * 0.3, 0.0016), h = len / 2; return turned([[-h, 0], [-h, r - c], [c - h, r], [h - c, r], [h, r - c], [h, 0]], [x, y, 0], name, seg);
}

export const ADDON_ROLE: Record<Addon["kind"], PartRole> = {
  rib: "barrel", lug: "barrel", shield: "barrel", jacket: "barrel", ladder: "barrel", bipod: "barrel", handle: "barrel",
  cheek: "stock",
};

/**
 * Carrillera añadida: almohadilla que abraza el lomo de la culata (la sigue por debajo y le baja 5 mm por los lados), con su
 * placa y sus dos tornillos. Antes era una cuña recta que solo tocaba por un punto y, sobre una culata inclinada o de marco,
 * parecía un listón suelto. Si el lomo no da 5 cm seguidos de apoyo, no se pone (null).
 */
export function buildCheek(a: Addon, culata: THREE.Object3D): THREE.Group | null {
  culata.updateMatrixWorld(true); const cae = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3(), n = Math.max(6, Math.round((a.x1 - a.x0) / 0.007)), y = wallOf(culata);
  const lomo = Array.from({ length: n + 1 }, (_, i) => { const x = a.x0 + ((a.x1 - a.x0) * i) / n; let t = -Infinity; for (const z of [0, 0.004, -0.004]) { cae.set(o.set(x, 1, z), abajo); const h = cae.intersectObject(culata, true).find((q) => (q.object as THREE.Mesh).isMesh); if (h) t = Math.max(t, h.point.y); } return [x, t] as P2; });
  // Tramo seguido más largo sin escalones y que no caiga más de 12 mm bajo su punto más alto
  let L: P2[] = []; for (let i = 0; i < lomo.length; i++) { const r: P2[] = []; let hi = -Infinity, lo = Infinity; for (let k = i; k < lomo.length && lomo[k][1] > -1; k++) { hi = Math.max(hi, lomo[k][1]); lo = Math.min(lo, lomo[k][1]); if (hi - lo > 0.012 || (r.length && Math.abs(lomo[k][1] - r[r.length - 1][1]) > 0.0045)) break; r.push(lomo[k]); } if (r.length > L.length) L = r; }
  if (L.length < 2 || L[L.length - 1][0] - L[0][0] < 0.05) return null;
  const x0 = L[0][0], x1 = L[L.length - 1][0], len = x1 - x0, top = Math.max(...L.map((p) => p[1])), alto = Math.min(0.0125, Math.max(0.008, a.y + a.h - top));
  let w = 0; for (const p of L) for (const s of [1, -1] as const) w = Math.max(w, Math.abs(y(p[0], p[1] - 0.004, s) ?? 0)); w = Math.min(0.024, Math.max(0.0085, w)) + 0.0016;
  const en = (x: number) => { const i = Math.min(L.length - 2, Math.max(0, Math.floor(((x - x0) / len) * (L.length - 1)))), f = (x - L[i][0]) / (L[i + 1][0] - L[i][0]); return L[i][1] * (1 - f) + L[i + 1][1] * f; };
  const g = new THREE.Group(), N = 10, sube = (x: number) => en(x) + alto * (0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, 0.25 + ((x1 - x) / len) * 0.6))), X = Array.from({ length: N + 1 }, (_, i) => x0 + (len * i) / N);
  g.add(prism(fillet([...X.map((x) => [x, en(x) - 0.0052] as P2), ...[...X].reverse().map((x) => [x, sube(x)] as P2)], 0.0036, 3), -w, w, "add", Math.min(0.0045, alto * 0.42)));
  g.add(prism(fillet([...X.slice(1, -1).map((x) => [x, en(x) - 0.0074] as P2), ...X.slice(1, -1).reverse().map((x) => [x, en(x) - 0.004] as P2)], 0.001, 2), -w + 0.0006, w - 0.0006, "procmetal", 0.0005));
  for (const s of [1, -1]) for (const f of [0.24, 0.76]) { const x = x0 + len * f, t = turned([[0, 0], [0, 0.0026], [0.0009, 0.0026], [0.0013, 0.0021], [0.0013, 0.0012], [0.0007, 0.001], [0.0007, 0]], [0, 0, 0], "procmetal", 10); t.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; t.position.set(x, en(x) - 0.0008, s * (w - 0.0003)); g.add(t); }
  for (const m of g.children) (m as THREE.Mesh).castShadow = true;
  return g;
}

/** Construye un añadido (menos la carrillera, que va con `buildCheek`). `thick` = grosor del cajón del arma (para que encaje de ancho). */
export function buildAddon(a: Addon, thick: number): THREE.Group {
  const g = new THREE.Group();
  const L = a.x1 - a.x0, cx = (a.x0 + a.x1) / 2, cy = a.y + a.h / 2;
  const t = Math.max(0.012, Math.min(0.05, thick));
  switch (a.kind) {
    case "rib": {
      // Banda ventilada: tira superior sobre postes
      // (alma continua bajo la tira: con postes sueltos, de lejos la banda parecía flotar sobre el cañón)
      g.add(box(L, a.h * 0.4, t * 0.42, cx, a.y + a.h * 0.8));
      g.add(box(L, a.h * 0.7, t * 0.12, cx, a.y + a.h * 0.35));
      for (let x = a.x0 + 0.006; x < a.x1 - 0.004; x += 0.018) g.add(box(0.005, a.h * 0.6, t * 0.3, x, a.y + a.h * 0.32));
      break;
    }
    case "lug": {
      // Tetón bajo el cañón, con el frente achaflanado
      g.add(box(L - 0.006, a.h, t * 0.62, cx - 0.003, cy));
      const nose = box(0.008, a.h * 0.8, t * 0.6, a.x1 - 0.004, cy + a.h * 0.08); nose.rotation.z = 0.35; g.add(nose);
      break;
    }
    case "shield": {
      // Cubrecañón perforado: chapa con filas de respiraderos en relieve
      g.add(box(L, a.h, t * 0.98, cx, cy));
      for (let x = a.x0 + 0.012; x < a.x1 - 0.01; x += 0.016) for (const z of [-1, 1]) g.add(box(0.008, a.h * 0.42, 0.0015, x, cy, z * (t * 0.49 + 0.0008), "vent"));
      break;
    }
    case "jacket": {
      // Camisa de refrigeración: cilindro con aletas
      const r = Math.min(a.h / 2, t * 0.75);
      g.add(tube(r * 0.9, L, cx, cy, "add", 24));
      for (let x = a.x0 + 0.01; x < a.x1 - 0.006; x += 0.016) g.add(tube(r, 0.005, x, cy, "fin", 24));
      break;
    }
    case "bipod": {
      // Bípode plegado bajo el cañón: dos patas y la abrazadera delante
      for (const z of [-1, 1]) g.add(box(L, 0.005, 0.005, cx, a.y + a.h * 0.45, z * t * 0.32));
      g.add(box(0.02, a.h, t * 0.85, a.x1 - 0.01, cy));
      for (const z of [-1, 1]) g.add(box(0.008, 0.008, 0.012, a.x0 + 0.004, a.y + a.h * 0.35, z * t * 0.32));
      break;
    }
    case "ladder": {
      // Alza de escalera: base y hoja levantada con su ranura
      g.add(box(L, a.h * 0.3, t * 0.6, cx, a.y + a.h * 0.15));
      g.add(box(0.004, a.h * 0.85, t * 0.5, a.x0 + L * 0.35, a.y + a.h * 0.55));
      g.add(box(0.004, a.h * 0.85, t * 0.5, a.x0 + L * 0.55, a.y + a.h * 0.55));
      break;
    }
    case "handle": {
      // Asa de transporte: dos postes y la barra superior
      // (patas desde la base hasta la barra; barra de altura fija, no proporcional a toda el asa)
      const bar = Math.min(0.009, a.h * 0.4);
      g.add(box(0.011, a.h, t * 0.55, a.x0 + 0.0055, cy));
      g.add(box(0.011, a.h, t * 0.55, a.x1 - 0.0055, cy));
      g.add(box(L, bar, t * 0.6, cx, a.y + a.h - bar / 2));
      break;
    }
  }
  for (const m of g.children) (m as THREE.Mesh).castShadow = true;
  return g;
}
