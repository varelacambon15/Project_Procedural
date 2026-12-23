// Accesorios de la ranura 4 («accesorio»): linternas, láseres y combinados. Los del kit del usuario (k-att-* / k-device-*)
// y otros hechos por código (pa-*), con formas distintas. Todos se encienden y apagan con el botón de la linterna.
import * as THREE from "three";

export type LightKind = "light" | "laser" | "both" | "strobe";

/** Accesorios por código: id, tipo y una descripción corta de su forma (las mallas, en buildLight). */
export const PROC_LIGHTS: { id: string; kind: LightKind }[] = [
  { id: "pa-light-long", kind: "light" },     // linterna táctica larga con anilla de sujeción
  { id: "pa-light-compact", kind: "light" },  // linterna compacta, ancha y corta
  { id: "pa-laser-mini", kind: "laser" },     // láser compacto en caja
  { id: "pa-laser-module", kind: "laser" },   // módulo láser largo con dos ventanas
  { id: "pa-combo", kind: "both" },           // caja combinada: linterna y láser
  { id: "pa-strobe", kind: "strobe" },        // linterna estroboscópica (parpadea al encender)
  { id: "pa-killcounter", kind: "light" },    // contador de bajas (pantallita en el costado)
];

/** ¿Es una linterna o un láser (ranura de accesorio) y no algo de bajo el cañón? */
export const isLight = (id: string | null | undefined) => !!id && (/^pa-/.test(id) || /flashlight|laser/.test(id));
export function lightKind(id: string): LightKind {
  const p = PROC_LIGHTS.find((x) => x.id === id); if (p) return p.kind;
  return /laserlight/.test(id) ? "both" : /laser/.test(id) ? "laser" : "light";
}

/**
 * Malla de un accesorio por código. Se construye como los del kit: a lo largo de +X (hacia la boca), con la cara de
 * montaje arriba (y = 0) y el cuerpo colgando hacia -Y; el ensamblador lo gira para el costado.
 */
export function buildLight(id: string): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.55, metalness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x121416, roughness: 0.7, metalness: 0.3 });
  // Lente del iluminador: cristal con clearcoat (reflejo nítido del entorno); solo visores y cristales llevan Physical.
  // Con nombre «Glass» para que applyFinish lo conserve siempre (accesorio montado, encargo 85)
  const glass = new THREE.MeshPhysicalMaterial({ name: "Glass", color: 0x9fb4c8, roughness: 0.15, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color(0x111820) });
  const pon = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  // Cajas con los cantos matados y cuerpos torneados con su escalón: con cajas y cilindros pelados parecían de juguete (23/12)
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z = 0) => { const c = Math.min(w, h, d) * 0.16, a = w / 2 - c, b = h / 2 - c, q = c * 1.4, s = new THREE.Shape([[-a + q, -b], [a - q, -b], [a, -b + q], [a, b - q], [a - q, b], [-a + q, b], [-a, b - q], [-a, -b + q]].map(([u, v]) => new THREE.Vector2(u, v))), e = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelSize: c, bevelThickness: c, bevelSegments: 1, steps: 1 }); e.translate(0, 0, -d / 2 + c); return pon(e, m, x, y, z); };
  /** Torneado a lo largo de X: `p` = [x, radio] desde atrás hasta la boca. */
  const torno = (p: [number, number][], m: THREE.Material, y: number, seg = 24, z = 0) => { const l = new THREE.LatheGeometry(p.map(([x, r]) => new THREE.Vector2(r, x)), seg); l.rotateZ(-Math.PI / 2); return pon(l, m, 0, y, z); };
  /** Cabeza con bisel almenado y lente hundida; `x` = cara delantera. */
  const cabeza = (x: number, r: number, l: number, y: number, dientes = 6) => {
    torno([[x - l, r * 0.86], [x - l + 0.002, r], [x - 0.0045, r], [x - 0.004, r * 0.95], [x, r * 0.95], [x, r * 0.8], [x - 0.004, r * 0.78]], body, y, 28);
    for (let i = 0; i < dientes; i++) { const a = (i / dientes) * Math.PI * 2, o = box(0.003, r * 0.3, r * 0.42, dark, x + 0.0007, y + Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); o.rotation.x = a; }
    const lente = new THREE.Mesh(new THREE.CircleGeometry(r * 0.79, 24), glass); lente.rotation.y = Math.PI / 2; lente.position.set(x - 0.0035, y, 0); g.add(lente);
  };
  const laser = (x: number, y: number, z = 0) => { torno([[x - 0.004, 0.0042], [x, 0.0042], [x, 0.0027], [x - 0.002, 0.0026]], dark, y, 16, z); const o = new THREE.Mesh(new THREE.CircleGeometry(0.0027, 14), glass); o.rotation.y = Math.PI / 2; o.position.set(x - 0.0017, y, z); g.add(o); };
  const tornillo = (x: number, y: number, z: number) => { const o = pon(new THREE.CylinderGeometry(0.0021, 0.0021, 0.0012, 6), dark, x, y, z); o.rotation.x = Math.PI / 2; };
  /** Abrazadera al raíl: mordaza con su tuerca transversal. */
  const clamp = (x: number, w: number) => { box(w, 0.007, 0.022, dark, x, -0.0035); const o = pon(new THREE.CylinderGeometry(0.0038, 0.0038, 0.026, 8), dark, x, -0.0042); o.rotation.x = Math.PI / 2; };
  if (id === "pa-light-long") {
    clamp(0.0, 0.03); torno([[-0.047, 0], [-0.047, 0.0085], [-0.045, 0.0105], [-0.037, 0.0105], [-0.0365, 0.0095], [-0.035, 0.0095], [-0.0345, 0.011], [0.036, 0.011], [0.046, 0.0128]], body, -0.019);
    for (let k = 0; k < 9; k++) torno([[-0.026 + k * 0.0062, 0.0109], [-0.0255 + k * 0.0062, 0.0117], [-0.0225 + k * 0.0062, 0.0117], [-0.022 + k * 0.0062, 0.0109]], dark, -0.019); cabeza(0.072, 0.0148, 0.027, -0.019, 8);
  } else if (id === "pa-light-compact") {
    clamp(0, 0.026); box(0.044, 0.023, 0.022, body, 0, -0.019); for (const z of [-0.0112, 0.0112]) { box(0.02, 0.012, 0.0012, dark, -0.004, -0.02, z); tornillo(0.016, -0.013, z); tornillo(0.016, -0.026, z); }
    box(0.006, 0.01, 0.026, dark, -0.0235, -0.017); cabeza(0.04, 0.0118, 0.019, -0.0195);
  } else if (id === "pa-laser-mini") {
    clamp(0, 0.022); box(0.036, 0.016, 0.019, body, 0, -0.0145); for (const z of [-0.0098, 0.0098]) { for (let k = 0; k < 4; k++) box(0.0016, 0.009, 0.0012, dark, -0.012 + k * 0.0036, -0.0145, z); tornillo(0.011, -0.0145, z); } laser(0.0205, -0.0155); box(0.005, 0.005, 0.012, dark, -0.019, -0.014);
  } else if (id === "pa-laser-module") {
    clamp(-0.01, 0.04); box(0.07, 0.0185, 0.02, body, 0.002, -0.016); box(0.012, 0.0205, 0.0225, dark, 0.033, -0.016); for (const z of [-0.0103, 0.0103]) { box(0.03, 0.007, 0.0012, dark, -0.006, -0.0165, z); tornillo(-0.027, -0.012, z); tornillo(-0.027, -0.021, z); }
    laser(0.0415, -0.0115); laser(0.0415, -0.0205); box(0.01, 0.0025, 0.008, dark, -0.014, -0.0262);
  } else if (id === "pa-combo") {
    clamp(0, 0.03); box(0.05, 0.029, 0.024, body, 0, -0.02); box(0.034, 0.006, 0.0262, dark, -0.003, -0.0135); for (const z of [-0.0123, 0.0123]) { tornillo(-0.019, -0.027, z); tornillo(0.014, -0.027, z); } box(0.006, 0.012, 0.028, dark, -0.0265, -0.018);
    cabeza(0.036, 0.0108, 0.014, -0.016); laser(0.0285, -0.0305);
  } else if (id === "pa-killcounter") {
    // Contador de bajas: caja fina con una pantalla (la cifra la dibuja gun.ts)
    clamp(0, 0.03); box(0.06, 0.026, 0.012, body, 0, -0.017);
  } else {
    // Estroboscópica: cuerpo hexagonal con bisel dentado
    clamp(0, 0.028); torno([[-0.036, 0], [-0.036, 0.0095], [-0.034, 0.012], [0.03, 0.012], [0.036, 0.0135]], body, -0.02, 6); for (const x of [-0.022, 0.018]) torno([[x, 0.0112], [x + 0.0006, 0.0128], [x + 0.0044, 0.0128], [x + 0.005, 0.0112]], dark, -0.02); cabeza(0.056, 0.0152, 0.022, -0.02, 10);
  }
  return g;
}
