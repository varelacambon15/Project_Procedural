// Hacha arrojadiza (27/12): tomahawk táctico de verdad, hecho por código. Cabeza de acero forjado con filo en cuña,
// contrapeso en pico, cachas de polímero atornilladas y cordón en el pomo. Metros; el mango en Y, el filo hacia +X.
import * as THREE from "three";

/** Pieza plana con el grosor que diga `g` en cada punto (cuña del filo, pico, mango que engorda hacia el pomo). */
function pieza(P: [number, number][], g: (x: number, y: number) => number, mat: THREE.Material): THREE.Mesh {
  const e = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1, bevelEnabled: false, steps: 1 }), p = e.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, (p.getZ(i) - 0.5) * g(p.getX(i), p.getY(i)));
  e.computeVertexNormals(); const m = new THREE.Mesh(e, mat); m.castShadow = true; return m;
}
export function hacha(): THREE.Group {
  const M = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const acero = M(0x6d747b, 0.5, 0.46), filo = M(0xe2e7ea, 0.55, 0.24), polimero = M(0x34373b, 0.05, 0.72), tornillo = M(0xa4abb0, 0.55, 0.32), cordon = M(0xb8622a, 0, 0.9), g = new THREE.Group();
  // Cabeza: cuello, barba y hoja hasta donde empieza la cuña; el filo, en acero vivo, acaba en nada
  const curva = (y: number) => 0.118 - 1.9 * (y - 0.148) ** 2; // (canto donde arranca el filo)
  const Y = [0.222, 0.2, 0.175, 0.15, 0.125, 0.1, 0.078], canto = Y.map((y): [number, number] => [curva(y), y]), fuera = Y.map((y): [number, number] => [curva(y) + 0.02 + (y > 0.21 || y < 0.085 ? 0.002 : 0), y + (y - 0.15) * 0.06]);
  g.add(pieza([[-0.022, 0.186], [0.03, 0.188], [0.07, 0.2], ...canto, [0.07, 0.106], [0.045, 0.124], [0.026, 0.128], [-0.022, 0.128]], (x) => (x < 0.03 ? 0.017 : 0.017 - (x - 0.03) * 0.09), acero));
  g.add(pieza([...canto, ...[...fuera].reverse()], (x, y) => (x > curva(y) + 0.008 ? 0.0008 : 0.009), filo));
  g.add(pieza([[-0.022, 0.184], [-0.05, 0.178], [-0.105, 0.15], [-0.05, 0.142], [-0.022, 0.13]], (x) => Math.max(0.002, 0.017 + (x + 0.022) * 0.17), acero)); // (pico)
  // Espiga entera hasta el pomo y cachas de polímero a los dos lados, con dos ventanas de aligerado
  const perfil = (k: number): [number, number][] => [[-0.016 * k, 0.13], [0.017 * k, 0.13], [0.013 * k, 0.05], [0.012 * k, -0.08], [0.017 * k, -0.15], [0.026 * k, -0.186], [0.018 * k, -0.2], [-0.014 * k, -0.198], [-0.02 * k, -0.17], [-0.016 * k, -0.08], [-0.015 * k, 0.05]];
  g.add(pieza(perfil(1), () => 0.008, acero));
  for (const s of [-1, 1]) {
    const c = pieza(perfil(0.94).map(([x, y]) => [x, Math.min(0.072, y)]), (_, y) => 0.009 + (y < -0.12 ? 0.003 : 0), polimero); c.position.z = s * 0.0085; g.add(c);
    for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.0045, 0.003), polimero); r.position.set(-0.002, -0.045 - i * 0.0135, s * 0.0138); r.rotation.z = 0.22; g.add(r); } // (nervios del agarre)
    for (const y of [0.05, -0.012, -0.158]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.003, 10), tornillo); t.rotation.x = Math.PI / 2; t.position.set(-0.001, y, s * 0.0142); g.add(t); }
    for (const x of [-0.008, 0.012]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.006, 0.003, 6), tornillo); t.rotation.x = Math.PI / 2; t.position.set(x, 0.157, s * 0.0092); g.add(t); }
  }
  // Cordón del pomo: vuelta y dos cabos
  const nudo = new THREE.Mesh(new THREE.TorusGeometry(0.0125, 0.0028, 6, 14), cordon); nudo.position.set(0.002, -0.188, 0); nudo.rotation.y = Math.PI / 2; g.add(nudo);
  for (const [x, a] of [[-0.004, 0.25], [0.008, -0.2]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0022, 0.055, 6), cordon); c.position.set(x + a * 0.02, -0.226, 0); c.rotation.z = a; g.add(c); }
  return g;
}
/** Vuelo del hacha: sale despacio, cae y voltea; todo lo que la hace sentirse pesada al lado del cuchillo. */
export const HACHA = { vel: 23, sube: 1.7, cae: 11, giro: 13, vida: 3, mano: 0.62, empuje: 2.2 } as const;
/** ¿Pasa el tramo a→b por el cuerpo de un enemigo (cilindro alrededor de su centro)? Devuelve el punto, o null. */
export function tocaCuerpo(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number, alto: number): THREE.Vector3 | null {
  const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, t = L < 1e-9 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / L)), p = a.clone().lerp(b, t);
  return Math.hypot(p.x - c.x, p.z - c.z) <= r && Math.abs(p.y - c.y) <= alto ? p : null;
}
