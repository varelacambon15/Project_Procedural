import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Nervios de sección trapezoidal barridos sobre el perfil medido del modelo.
 * Coordenadas locales en mm. La raíz se hunde en la superficie. */
export function lomo(node: T.Group, id: string, seed: number, grip: boolean) {
  const cz = id === "x-p4-cz75", compact = id === "x-p4-m9";
  if (grip ? !(cz || compact) : !(id === "x-p4-hk45" || id === "x-t-vison")) return;
  const ribs: T.BufferGeometry[] = [];
  function rib(x: number, y: number, width: number, height: number, curve: number, slope: number, relief: number) {
    const points: number[] = [];
    const vertex = (u: number, side: number, outside: boolean) => {
      const z = width * u, dy = height * side * (outside ? .28 : .5);
      const depth = outside ? relief * (1 - .7 * Math.pow(u, 6)) : -2;
      points.push((x + slope * dy + curve * u * u - depth) / 1000, (y + dy) / 1000, z / 1000);
    };
    for (let i = -5; i <= 5; i++) {
      vertex(i / 5, -1, false); vertex(i / 5, -1, true);
      vertex(i / 5, 1, true); vertex(i / 5, 1, false);
    }
    const idx: number[] = [];
    for (let a = 0; a < 40; a++) {
      const b = a % 4 === 3 ? a - 3 : a + 1;
      idx.push(a, a + 4, b, b, a + 4, b + 4);
    }
    idx.push(0,1,2,0,2,3,40,42,41,40,43,42);
    const g = new T.BufferGeometry().setAttribute("position",new T.Float32BufferAttribute(points,3)).setIndex(idx).toNonIndexed();
    g.computeVertexNormals();
    ribs.push(g);
  }
  if (grip) {
    const style = (seed >>> 0) % 3, n = [6, 9, 12][style];
    for (let i = 0; i < n; i++) {
      const y = -38 + i * 30 / (n - 1);
      const x = cz ? -79 + y * .4 + Math.max(0, -y-28)*.14 : -86 + y * .4;
      rib(x, y, style === 1 && i % 2 ? 5 : 8, 21/n, compact ? 5.2 : 1.5, .4, 1.35);
    }
  } else if (id === "x-p4-hk45") {
    for (let i = 0; i < 6; i++) {
      const y = 39 + 3.7*i;
      rib([-93.7, -92.5, -91.9, -91.4, -91.1, -90.6][i], y, i === 5 ? 7 : 10, 2.45, 1.5, .205, 1.65);
    }
  } else {
    // Dos bandas de apoyo en los hombros de la cubierta. El canal central queda libre.
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      rib(-122, -118 + i*4, 6, 3.4, 1, 0, 2.4);
      ribs[ribs.length-1].rotateZ(-Math.PI/2).translate(0, 0, side*.017);
    }
  }
  const base = node.children.find(o => o instanceof T.Mesh) as T.Mesh | undefined;
  if (!base) return;
  const mesh = new T.Mesh(mergeGeometries(ribs), (Array.isArray(base.material) ? base.material[0] : base.material).clone());
  mesh.name = "lomo";
  node.add(mesh);
}
