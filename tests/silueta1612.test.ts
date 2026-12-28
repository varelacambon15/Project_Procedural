// PASO 2 (16/12, segunda pasada): cada tipo tiene que leerse con SILUETA propia. Se mide sobre los vértices reales
// de los nueve GLB (tests/glb1612.ts) en el orden en que los monta `Dummy.useModel`: `wrap` (pose base y `rest`
// ya capturados) -> `humanoidSilhouette` -> muñeca y arma. No usa WebGL: caja y triángulos por geometría.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DETALLADOS, HUMANOID_FOR_KIND, HUMANOID_SILUETA, humanoidBasePose, humanoidSilhouette } from "../src/game/enemymodels";
import { buildHumanoid, cajaDe, manoDe, ownVerts } from "./glb1612";

const TIPOS = Object.keys(HUMANOID_FOR_KIND);
const shapeDe = (k: string) => (HUMANOID_FOR_KIND as Record<string, string>)[k];

/** Vértices del nodo y sus descendientes, incluidas las prendas (los helpers de `glb1612` solo ven la malla del GLB). */
function cajaMesh(node: THREE.Object3D): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const out: THREE.Vector3[] = [];
  node.traverse((o) => {
    const m = o as THREE.Mesh;
    const p = m.isMesh ? m.geometry?.attributes?.position : undefined;
    if (!p) return;
    for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  });
  return out;
}

interface Medida { kind: string; shape: string; alto: number; hombros: number; ratio: number; vol: number; mallas: number; tri: number }

/** Monta el modelo como lo haría un enemigo y mide su silueta (caja del cuerpo + prendas, ancho de hombros). */
function medir(kind: string): Medida {
  const b = buildHumanoid(shapeDe(kind) as never);
  humanoidBasePose(b.root, b.rig);
  humanoidSilhouette(b.root, b.rig, kind);
  b.root.updateMatrixWorld(true);
  const cuerpo = cajaMesh(b.root);
  let mallas = 0, tri = 0;
  b.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !/^equipo_/.test(m.name)) return;
    mallas++;
    tri += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  });
  const caja = cajaDe(cuerpo);
  const alto = caja.max.y - caja.min.y;
  // Hombros como los ve el ojo a 10 m: lo más ancho de la franja alta (brazos, hombreras, manto y placas)
  const banda = cuerpo.filter((v) => v.y > caja.min.y + alto * 0.58 && v.y < caja.min.y + alto * 0.9);
  expect(banda.length, `${kind}: franja de hombros vacía`).toBeGreaterThan(20);
  const xs = banda.map((v) => v.x);
  const hombros = Math.max(...xs) - Math.min(...xs);
  return {
    kind, shape: shapeDe(kind), alto, hombros, ratio: hombros / alto,
    vol: alto * (caja.max.x - caja.min.x) * (caja.max.z - caja.min.z), mallas, tri,
  };
}

const MEMO = new Map<string, Medida>();
const medida = (k: string) => { const m = MEMO.get(k) || medir(k); MEMO.set(k, m); return m; };

describe("PASO 2: silueta y proporciones por tipo", () => {
  it("los 35 humanoides tienen tabla, transformadas sanas y equipo puesto", () => {
    expect(TIPOS.length).toBe(38); // (+ Ciberrecluta y Androide tirador del 28/12; − CARRION, que ya no es un soldado; + placa, francotirador móvil, rompemuros y técnico, doble cuchilla, marcador, artillero de supresión y zapador del 27/12; 24 + el clon + los cuatro cuerpo a cuerpo del 24/12; antes: 18 + los tres soldados cibernéticos de E06 + los tres de la plantilla E12)
    for (const k of TIPOS) {
      expect(HUMANOID_SILUETA[k], `sin tabla de silueta: ${k}`).toBeTruthy();
      const b = buildHumanoid(shapeDe(k) as never);
      humanoidBasePose(b.root, b.rig);
      const huesos = [...b.rig.entries()].map(([n, o]) => [n, o.position.clone(), o.rotation.clone()] as const);
      humanoidSilhouette(b.root, b.rig, k);
      b.root.updateMatrixWorld(true);
      const m = medida(k);
      expect([m.alto, m.hombros, m.ratio, m.vol].every(Number.isFinite), `${k}: caja con NaN`).toBe(true);
      if (DETALLADOS.has(shapeDe(k) as never)) expect(m.mallas, `${k}: el equipo ya viene modelado`).toBe(0); else expect(m.mallas, `${k}: sin prendas`).toBeGreaterThan(0);
      // el esqueleto no cambia: mismos pivotes, mismas posiciones y giros (solo `scale` y mallas nuevas)
      expect(b.rig.size).toBe(huesos.length);
      for (const [n, p, r] of huesos) {
        const o = b.rig.get(n)!;
        expect(o.name, `${k}: pivote perdido ${n}`).toBe(n);
        expect(o.position.distanceTo(p), `${k} ${n}: la silueta mueve el hueso`).toBeLessThan(1e-6);
        const t = [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.scale.y, o.scale.z];
        expect(t.every(Number.isFinite), `${k} ${o.name}: transformada con NaN`).toBe(true);
        for (const s of [o.scale.x, o.scale.y, o.scale.z]) expect(s, `${k} ${o.name}: escala <= 0`).toBeGreaterThan(0);
      }
      for (const v of cajaMesh(b.root)) {
        expect(Number.isFinite(v.x + v.y + v.z), `${k}: vértice NaN`).toBe(true);
        expect(v.y, `${k}: la silueta hunde el modelo bajo el suelo (${v.y.toFixed(2)})`).toBeGreaterThan(-0.03);
        expect(Math.abs(v.x), `${k}: la silueta se sale del cuerpo (${v.x.toFixed(2)})`).toBeLessThan(1.2);
      }
    }
  });

  it("al menos 6 tipos cambian el ratio hombros/altura frente al Básico", () => {
    const base = medida("basic");
    console.log(TIPOS.map((k) => {
      const m = medida(k);
      return `${k.padEnd(10)} ${m.shape.padEnd(22)} alto ${m.alto.toFixed(2)}  hombros ${m.hombros.toFixed(2)}  ratio ${m.ratio.toFixed(3)}`
        + `  Δ ${(m.ratio - base.ratio >= 0 ? "+" : "") + (m.ratio - base.ratio).toFixed(3)}  vol ${m.vol.toFixed(2)}  equipo ${m.mallas} mallas / ${Math.round(m.tri)} tri`;
    }).join("\n"));
    const distintos = TIPOS.filter((k) => k !== "basic" && Math.abs(medida(k).ratio - base.ratio) >= 0.02);
    console.log(`ratio distinto del Básico (|Δ| >= 0,02): ${distintos.length} -> ${distintos.join(", ")}`);
    expect(distintos.length).toBeGreaterThanOrEqual(6);
  });

  it("los tipos que comparten GLB se distinguen entre sí (proporción o bulto)", () => {
    const porForma = new Map<string, string[]>();
    for (const k of TIPOS) porForma.set(shapeDe(k), [...(porForma.get(shapeDe(k)) || []), k]);
    const malas: string[] = [];
    for (const [shape, ks] of porForma) {
      if (DETALLADOS.has(shape as never)) continue; // (24/12: a los detallados casi no se les estira el cuerpo —los deformaba—; los distinguen el uniforme, el rango, la talla y el arma)
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
        const a = medida(ks[i]), b2 = medida(ks[j]);
        const dr = Math.abs(a.ratio - b2.ratio), dv = Math.abs(a.vol - b2.vol) / Math.max(a.vol, b2.vol);
        if (dr < 0.012 && dv < 0.05) malas.push(`${ks[i]} vs ${ks[j]} (${shape}): ratio ${a.ratio.toFixed(3)}/${b2.ratio.toFixed(3)}, vol ${a.vol.toFixed(2)}/${b2.vol.toFixed(2)}`);
        else console.log(`${shape}: ${ks[i]} (ratio ${a.ratio.toFixed(3)}, vol ${a.vol.toFixed(2)}) ≠ ${ks[j]} (ratio ${b2.ratio.toFixed(3)}, vol ${b2.vol.toFixed(2)})`);
      }
    }
    expect(malas, malas.join(" | ")).toEqual([]);
  });

  it("las prendas van pegadas al cuerpo (no flotan) y la mano sigue libre del torso", () => {
    for (const k of TIPOS) {
      const b = buildHumanoid(shapeDe(k) as never);
      humanoidBasePose(b.root, b.rig);
      humanoidSilhouette(b.root, b.rig, k);
      b.root.updateMatrixWorld(true);
      const cuerpo: THREE.Vector3[] = [];
      const cajas: { n: string; b: THREE.Box3 }[] = [];
      b.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if (/^equipo_/.test(m.name)) cajas.push({ n: m.name, b: new THREE.Box3().setFromObject(o) }); else cuerpo.push(...cajaMesh(o));
      });
      if (DETALLADOS.has(shapeDe(k) as never)) { expect(cajas).toEqual([]); continue; } // (equipo modelado, sin cajas)
      expect(cajas.length, `${k}: sin mallas de equipo`).toBeGreaterThan(0);
      const toca = (c: THREE.Box3) => {
        let min = Infinity;
        for (const v of cuerpo) min = Math.min(min, Math.hypot(Math.max(c.min.x - v.x, 0, v.x - c.max.x), Math.max(c.min.y - v.y, 0, v.y - c.max.y), Math.max(c.min.z - v.z, 0, v.z - c.max.z)));
        return min;
      };
      const dist = cajas.map((c) => ({ n: c.n, b: c.b, d: toca(c.b) }));
      for (const c of dist) {
        // una prenda puede ir anclada a otra que sí toca el cuerpo (la antena va sobre el radio de la espalda)
        const apoyada = dist.some((o) => o !== c && o.d < 0.02 && o.b.intersectsBox(c.b));
        if (!apoyada) expect(c.d, `${k}: ${c.n} flota a ${c.d.toFixed(2)} m del cuerpo`).toBeLessThan(0.02);
      }
      // el puño no se mete dentro del torso ahora que el torso está escalado (regla de la pose del pase anterior)
      const torso = cajaDe(ownVerts(b.rig.get("mov_torso")!));
      for (const s of ["der", "izq"] as const) {
        const { mano } = manoDe(b, s);
        expect(mano.length, `${k}: sin vértices de mano`).toBeGreaterThan(20);
        const dentro = mano.filter((v) => v.x > torso.min.x && v.x < torso.max.x && v.y > torso.min.y && v.y < torso.max.y && v.z > torso.min.z && v.z < torso.max.z);
        expect(dentro.length / mano.length, `${k} ${s}: el puño entra en el torso escalado`).toBeLessThan(0.1);
      }
    }
  });
});
