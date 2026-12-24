// Enemigos de lejos en una sola pasada (24/12). Un soldado son unas trece mallas que cuelgan cada una de su hueso; con quince a la
// vista eso eran doscientas llamadas de dibujo, y en un móvil lo que ahoga es el número de llamadas, no los triángulos. Aquí las
// piezas se copian en una sola malla cuyos «huesos» son las propias piezas: la animación, los impactos, el desmembramiento y el
// ragdoll siguen trabajando con ellas, que solo dejan de dibujarse. En cuanto algo no cuadra (muere, le cortan, se acerca), vuelven.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GeometriaComun, VertexPbrMaterial, idDe } from "./vcmerge";

/** Esfera de radio negativo: la malla que la lleva nunca pasa la criba de la cámara (y los rayos, que usan la de su geometría, le siguen dando). */
const NUNCA = new THREE.Sphere(new THREE.Vector3(), -1e9);
const IDENT = new THREE.Matrix4(), NADA = new THREE.Matrix4().makeScale(0, 0, 0);
type Pieza = THREE.Mesh & { boundingSphere?: THREE.Sphere };

class Piezas extends THREE.Skeleton {
  constructor(private piezas: THREE.Object3D[], private raiz: THREE.Object3D) { super(piezas as THREE.Bone[], piezas.map(() => IDENT)); }
  update() {
    const m = this.boneMatrices; if (!m) return;
    for (let i = 0; i < this.piezas.length; i++) {
      let o: THREE.Object3D | null = this.piezas[i]; while (o && o !== this.raiz && o.visible) o = o.parent; // (arrancada, escondida o en otro sitio: no se dibuja)
      (o === this.raiz ? this.piezas[i].matrixWorld : NADA).toArray(m, i * 16);
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true;
  }
}

let ultima = 0;
/** Montar un bloque cuesta 1–4 ms: como mucho uno cada 12 ms, para que al empezar un nivel no se junten veinte. */
export const tocaBloque = () => { const t = performance.now(); if (t - ultima < 12) return false; ultima = t; return true; };

/** Todo menos el color es igual en los enemigos del mismo tipo: se junta una vez (por los atributos que comparten) y se reutiliza. */
const cuerpos = new Map<string, THREE.BufferGeometry>();
function cuerpo(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const clave = geos.map((g) => idDe(g.attributes.position)).join(","); let base = cuerpos.get(clave);
  if (!base) {
    const cop = geos.map((g, i) => {
      const c = new THREE.BufferGeometry(), n = g.attributes.position.count, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (const k of Object.keys(g.attributes)) if (k !== "color") c.setAttribute(k, g.attributes[k]);
      for (let v = 0; v < n; v++) { si[v * 4] = i; sw[v * 4] = 255; } c.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); c.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4, true)); return c;
    });
    const m = mergeGeometries(cop, false); if (!m) throw new Error("bloque: atributos distintos"); base = m; cuerpos.set(clave, m);
  }
  const g = new GeometriaComun(); for (const k of Object.keys(base.attributes)) { g.setAttribute(k, base.attributes[k]); g.comunes.push(k); }
  const col = new Float32Array(base.attributes.position.count * 3); let at = 0; for (const x of geos) { col.set(x.attributes.color.array as Float32Array, at); at += x.attributes.color.array.length; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); return g;
}

export class Bloque {
  readonly malla: THREE.SkinnedMesh; private mat: VertexPbrMaterial; activo = false;
  constructor(raiz: THREE.Object3D, private piezas: Pieza[], geos: THREE.BufferGeometry[], private de: VertexPbrMaterial, alto: number) {
    const g = cuerpo(geos);
    this.mat = materialBloque(de); const m = this.malla = new THREE.SkinnedMesh(g, this.mat); m.name = "bloque"; m.visible = false; m.userData.noHit = true; m.raycast = () => {};
    m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, alto / 2, 0), alto * 0.75 + 0.8); m.customDepthMaterial = SOMBRA;
    m.bind(new Piezas(piezas, raiz), IDENT); raiz.add(m);
    // (los avisos de daño, el brillo y el carbonizado cambian el material de las piezas: el del bloque los copia al dibujar)
    m.onBeforeRender = () => { const a = this.mat, b = this.de; a.emissiveIntensity = b.emissiveIntensity; a.opacity = b.opacity; a.color.copy(b.color); };
  }
  /** Las piezas siguen enteras y con el material de siempre. */
  vale(geo: (i: number) => THREE.BufferGeometry) { for (let i = 0; i < this.piezas.length; i++) if (this.piezas[i].material !== this.de || this.piezas[i].geometry !== geo(i)) return false; return !this.de.transparent; }
  pon(on: boolean) { if (on === this.activo) return; this.activo = on; this.malla.visible = on; for (const p of this.piezas) { if (on) p.boundingSphere = NUNCA; else delete p.boundingSphere; } }
  dispose() { this.pon(false); this.malla.removeFromParent(); this.malla.geometry.dispose(); this.malla.skeleton.dispose(); this.mat.dispose(); }
}
const SOMBRA = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
/** Mismo aspecto que `de`, con sus valores compartidos y sin plano de corte (de pie y lejos no recorta nada). */
function materialBloque(de: VertexPbrMaterial) { const m = de.clone() as VertexPbrMaterial; m.clippingPlanes = null; m.emissive = de.emissive; Object.assign(m, { emK: de.emK, camoC: de.camoC, camoK: de.camoK, wearK: de.wearK }); return m; }

/** Muestra para compilar el sombreador en la pantalla de carga. */
export function muestraBloque(detail = true): THREE.Object3D {
  const de = new VertexPbrMaterial(); de.detail = detail; const g = new THREE.BufferGeometry(), A = (k: string, n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  A("position", 3); A("normal", 3); A("color", 3); A("rm", detail ? 4 : 2); A("em", 3); if (detail) { A("duv", 2); A("ed", 3); }
  const raiz = new THREE.Group(), p = new THREE.Mesh(g, de); raiz.add(p); const b = new Bloque(raiz, [p], [g], de, 1); b.pon(true); b.malla.frustumCulled = false; return raiz;
}
