// El cuerpo alto de un rascacielos generado: las plantas que siguen por encima de lo que se pisa. Va en dos mallas sin luz propia
// (el color ya lleva la de la hora), con su muro cortina planta a planta, montantes, forjados, plantas técnicas, dos retranqueos y mástil.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Nivel, Remate } from "../../data/niveles/tipos";

const PLANTA = 3.6;
export function remate(r: Remate, noche: boolean, sol?: Nivel["sol"]): THREE.Group {
  let s = (r.semilla >>> 0) || 1; const azar = () => { let t = (s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const obra: THREE.BufferGeometry[] = [], vidrio: THREE.BufferGeometry[] = [], base = new THREE.Color(r.tinte).multiplyScalar(0.42), d = sol ? new THREE.Vector3(...sol.hacia).normalize() : null, cs = sol ? new THREE.Color(sol.color).multiplyScalar(sol.k * 0.8) : null;
  const pinta = (g: THREE.BufferGeometry, f: (i: number, n: THREE.Vector3, p: THREE.Vector3) => readonly [number, number, number]) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute("uv"); const p = q.attributes.position, m = q.attributes.normal, a = new Float32Array(p.count * 3), n = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) a.set(f(i, n.fromBufferAttribute(m, i), v.fromBufferAttribute(p, i)), i * 3); q.setAttribute("color", new THREE.BufferAttribute(a, 3)); return q; };
  /** Cuerpo de obra: relleno del cielo, más el sol si le da, y más oscuro por debajo. */
  const cuerpo = (g: THREE.BufferGeometry, k = 1) => { obra.push(pinta(g, (_, n) => { const c = d && cs ? Math.max(0, n.dot(d)) : 0, a = n.y < -0.5 ? 0.35 : n.y > 0.5 ? 1.1 : 0.8 + Math.abs(n.x) * 0.12; return [base.r * k * (r.luz[0] * a + (cs?.r ?? 0) * c), base.g * k * (r.luz[1] * a + (cs?.g ?? 0) * c), base.b * k * (r.luz[2] * a + (cs?.b ?? 0) * c)]; })); };
  const caja = (x: number, y: number, z: number, w: number, h: number, f: number, k = 1) => cuerpo(new THREE.BoxGeometry(w, h, f).translate(x, y + h / 2, z), k);
  const luz = (x: number, y: number, z: number, w: number, h: number, f: number, c: readonly [number, number, number]) => vidrio.push(pinta(new THREE.BoxGeometry(w, h, f).translate(x, y, z), () => c));
  /** Un paño de muro cortina: módulos de 3 m con su vidrio (encendido o reflejando el cielo), montantes y antepechos. */
  const cielo: [number, number, number] = noche ? [0.028, 0.045, 0.075] : [r.luz[0] * 0.55, r.luz[1] * 0.6, r.luz[2] * 0.68];
  const tramo = (x0: number, z0: number, x1: number, z1: number, y0: number, n: number, tecnicas: number[]) => {
    const w = x1 - x0, f = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = n * PLANTA;
    for (const [lx, lz, L, giro] of [[cx, z1, w, 0], [x1, cz, f, Math.PI / 2], [cx, z0, w, Math.PI], [x0, cz, f, -Math.PI / 2]] as const) {
      const k = Math.max(3, Math.round(L / 3)), m = L / k, pon = (g: THREE.BufferGeometry) => g.rotateY(giro).translate(lx, 0, lz);
      for (let p = 0; p < n; p++) {
        const y = y0 + p * PLANTA, tec = tecnicas.includes(p); let viva = azar() < 0.55, calida = azar() < 0.6;
        for (let i = 0; i < k; i++) {
          const x = -L / 2 + (i + 0.5) * m; if (azar() < 0.4) { viva = azar() < 0.5; calida = azar() < 0.6; }
          if (tec) { for (let j = 0; j < 7; j++) cuerpo(pon(new THREE.BoxGeometry(m - 0.5, 0.12, 0.3).rotateX(0.6).translate(x, y + 0.5 + j * 0.42, -0.1)), 0.55); vidrio.push(pinta(pon(new THREE.PlaneGeometry(m, PLANTA).translate(x, y + PLANTA / 2, -0.4)), () => [0.004, 0.005, 0.007])); continue; }
          const on = viva && azar() < (noche ? 0.82 : 0.3), q = on ? 0.5 + azar() * 0.6 : 0, t = calida ? [1, 0.74, 0.42] : [0.78, 0.9, 1], a = noche ? 1 : 0.55, v = 0.75 + azar() * 0.5, estor = on ? azar() * 0.8 : 0;
          // (la luz viene de los tubos del techo: más clara arriba, con el estor a media altura)
          vidrio.push(pinta(pon(new THREE.PlaneGeometry(m, 2.35, 1, 3).translate(x, y + 1.5, -0.14)), (_, __, p) => { const h = (p.y - y - 0.33) / 2.35, g = on ? q * a * (0.32 + h * 0.68) * (h > 1 - estor * 0.6 ? 0.8 : 1) : 0, c = v * (0.6 + h * 0.6); return [t[0] * g + cielo[0] * c, t[1] * g + cielo[1] * c, t[2] * g + cielo[2] * c]; }));
        }
        cuerpo(pon(new THREE.BoxGeometry(L + 0.3, 0.34, 0.34).translate(0, y + 0.16, 0))); cuerpo(pon(new THREE.BoxGeometry(L + 0.3, 0.92, 0.22).translate(0, y + PLANTA - 0.46, -0.04)), 0.8); cuerpo(pon(new THREE.BoxGeometry(L + 0.5, 0.1, 0.62).translate(0, y + PLANTA - 0.03, 0.06)), 1.25);
      }
      for (let i = 0; i <= k; i++) { const x = -L / 2 + i * m, g = i % 2 ? 0.16 : 0.42; cuerpo(pon(new THREE.BoxGeometry(g, H, i % 2 ? 0.34 : 0.62).translate(x, y0 + H / 2, 0.06)), i % 2 ? 0.7 : 1.15); }
    }
    caja(cx, y0 + H, cz, w + 0.7, 0.35, f + 0.7, 1.2); for (const [x, z, a, b] of [[cx, z1, w + 0.6, 0.35], [cx, z0, w + 0.6, 0.35], [x0, cz, 0.35, f + 0.6], [x1, cz, 0.35, f + 0.6]]) caja(x, y0 + H + 0.35, z, a, 1.1, b);
  };
  const { x0, z0, x1, z1, y } = r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, f = z1 - z0, n1 = Math.round(r.plantas * 0.45), n2 = Math.round(r.plantas * 0.33), n3 = r.plantas - n1 - n2;
  // Vientre: el forjado que cubre la terraza, con sus vigas cruzadas y tiras de luz
  caja(cx, y - 0.6, cz, w + 0.9, 0.6, f + 0.9, 1.1); for (let i = 0; i <= 6; i++) caja(x0 + (i * w) / 6, y - 1.05, cz, 0.4, 0.5, f, 0.8); for (let i = 0; i <= 4; i++) caja(cx, y - 1.0, z0 + (i * f) / 4, w, 0.42, 0.4, 0.8);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) luz(x0 + ((i + 0.5) * w) / 6, y - 0.66, z0 + ((j + 0.5) * f) / 4, 1.8, 0.08, 0.16, noche ? [1.5, 1.35, 1.1] : [0.9, 0.88, 0.8]);
  let h = y; tramo(x0, z0, x1, z1, h, n1, [Math.floor(n1 / 2)]); h += n1 * PLANTA + 0.35; const a = 2.6; tramo(x0 + a, z0 + a, x1 - a, z1 - a, h, n2, [0]); h += n2 * PLANTA + 0.35; const b = 5.6; tramo(x0 + b, z0 + b, x1 - b, z1 - b, h, n3, [n3 - 1]); h += n3 * PLANTA + 0.35;
  // Coronación: caseta, depósitos, mástil con sus tirantes y balizas
  caja(cx, h, cz, w * 0.3, 4.2, f * 0.3); caja(cx, h + 4.2, cz, w * 0.34, 0.3, f * 0.34, 1.2); for (const q of [-1, 1]) cuerpo(new THREE.CylinderGeometry(1.1, 1.1, 2.6, 16).translate(cx + q * w * 0.23, h + 1.5, cz)); cuerpo(new THREE.CylinderGeometry(0.16, 0.42, 20, 10).translate(cx, h + 14.2, cz)); for (let i = 0; i < 5; i++) { caja(cx, h + 7 + i * 3, cz, 1.8 - i * 0.25, 0.12, 0.12); caja(cx, h + 7 + i * 3, cz, 0.12, 0.12, 1.8 - i * 0.25); }
  const roja: [number, number, number] = noche ? [3.4, 0.25, 0.12] : [1.6, 0.12, 0.06]; luz(cx, h + 24.4, cz, 0.6, 0.6, 0.6, roja); for (const [q, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { luz(cx + q * (w / 2 - b), h + 1.7, cz + e * (f / 2 - b), 0.4, 0.4, 0.4, roja); luz(cx + q * (w / 2), y + n1 * PLANTA + 1.8, cz + e * (f / 2), 0.4, 0.4, 0.4, roja); }
  const g = new THREE.Group(); g.name = "remate"; for (const l of [obra, vidrio]) { const m = new THREE.Mesh(mergeGeometries(l)!, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); for (const q of l) q.dispose(); m.name = "remate"; m.userData.noMerge = m.userData.noBlock = true; m.raycast = () => {}; g.add(m); } return g;
}
