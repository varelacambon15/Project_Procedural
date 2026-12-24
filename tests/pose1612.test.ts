// PASO 2 (16/12, encargo de presentación): cerrar la pose A de los humanoides. `humanoidBasePose` gira los nodos
// `mov_brazo_*` / `mov_antebrazo_*` del GLB para que el brazo caiga pegado al torso con el codo adelantado. Se mide
// sobre los vértices reales de las nueve siluetas humanoides: apertura del brazo, posición del codo y si la mano
// entra en las cajas del torso, el pelvis o el muslo (con la pose y sin ella, para ver el cambio real).
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { DETALLADOS, HUMANOID_SHAPES, humanoidBasePose } from "../src/game/enemymodels";
import { buildHumanoid, cajaDe, distCaja, fondo, lado, manoDe, ownVerts, type Built } from "./glb1612";

const conPose = (shape: (typeof HUMANOID_SHAPES)[number]): Built => {
  const b = buildHumanoid(shape);
  humanoidBasePose(b.root, b.rig);
  return b;
};

/** Medidas del brazo de un lado: apertura hombro→mano, cómo de fuera se sale el codo y holgura de la mano. */
function medir(built: Built, side: "der" | "izq") {
  const br = built.rig.get("mov_brazo_" + side)!, fa = built.rig.get("mov_antebrazo_" + side)!;
  built.root.updateMatrixWorld(true);
  const sh = br.getWorldPosition(new THREE.Vector3()), el = fa.getWorldPosition(new THREE.Vector3());
  const { mano, centro: hd } = manoDe(built, side);
  const torso = cajaDe(ownVerts(built.rig.get("mov_torso")!));
  const pelvis = cajaDe(ownVerts(built.rig.get("pelvis") ?? built.rig.get("mov_torso")!));
  // caja del muslo del PROPIO lado: la caja de ambos muslos incluye la entrepierna, y ahí la mano cuelga sin tocar nada
  const muslos = ownVerts(built.rig.get("mov_muslo_" + side) ?? new THREE.Object3D());
  const cadera = muslos.length ? cajaDe(muslos) : pelvis;
  const signo = Math.sign(el.x) || 1;
  const mismaLado = mano.filter((v) => Math.sign(v.x) === signo);
  return {
    sh, el, hd,
    cajaMuslo: cadera, manoV: mismaLado,
    abertura: Math.atan2(Math.abs(hd.x - sh.x), Math.max(0.1, sh.y - hd.y)),
    codoFuera: lado(el) - Math.abs(sh.x + ((el.y - sh.y) / (hd.y - sh.y)) * (hd.x - sh.x)),
    alTorso: Math.min(...mismaLado.map((v) => distCaja(v, torso))),
    alPelvis: Math.min(...mismaLado.map((v) => distCaja(v, pelvis))),
    alCadera: Math.min(...mismaLado.map((v) => distCaja(v, cadera))),
    dentroTorso: mismaLado.filter((v) => distCaja(v, torso) === 0).length,
    dentroPelvis: mismaLado.filter((v) => distCaja(v, pelvis) === 0).length,
    dentroCadera: mismaLado.filter((v) => distCaja(v, cadera) === 0).length,
    manoN: mismaLado.length,
    codoDelante: hd.z - el.z,
    // (profundidad máxima a la que la mano entra en la caja del muslo de su lado)
    penetra: Math.max(0, ...mismaLado.map((v) => fondo(v, cadera))),
    banda: [Math.min(...mano.map((v) => v.y)), Math.max(...mano.map((v) => v.y))] as number[],
  };
}

describe("PASO 2: pose A cerrada (brazo caído, codo adelantado, mano fuera del cuerpo)", () => {
  it("humanoidBasePose deja los dos brazos pegados al torso sin invadir su caja en las 9 siluetas", () => {
    const filas: string[] = [];
    for (const shape of HUMANOID_SHAPES) {
      for (const side of ["der", "izq"] as const) {
        const sin = medir(buildHumanoid(shape), side);
        const con = medir(conPose(shape), side);
        if (side === "der") console.log(`${shape}: apertura ${(sin.abertura * 57.3).toFixed(1)}°→${(con.abertura * 57.3).toFixed(1)}°, `
          + `codo fuera ${sin.codoFuera.toFixed(3)}→${con.codoFuera.toFixed(3)} m, torso ${(con.alTorso * 100).toFixed(1)} cm, `
          + `cadera ${(Math.min(con.alPelvis, con.alCadera) * 100).toFixed(1)} cm (dentro ${con.dentroCadera}/${con.manoN}, fondo ${(con.penetra * 100).toFixed(1)} cm), `
          + `mano y[${con.banda.map((n) => n.toFixed(2))}]`);
        if (con.dentroCadera > 0 || con.penetra > 0) {
          const r = (b: { min: THREE.Vector3; max: THREE.Vector3 }) => [b.min.x, b.max.x, b.min.z, b.max.z].map((n) => n.toFixed(2)).join(",");
          const mv = con.manoV;
          const rx = [Math.min(...mv.map((v) => v.x)), Math.max(...mv.map((v) => v.x)),
            Math.min(...mv.map((v) => v.z)), Math.max(...mv.map((v) => v.z))].map((n) => n.toFixed(2)).join(",");
          console.log(`  ${shape}/${side} MUSLO x,z[${r(con.cajaMuslo)}] MANO x,z[${rx}] dentro ${con.dentroCadera} fondo ${(con.penetra * 100).toFixed(1)} cm`);
        }
        // (referencia: el modelo tal cual, para comprobar que el test mide la pose A de verdad)
        expect(sin.codoFuera, `${shape}/${side}: el GLB no venía con el codo hacia fuera (${sin.codoFuera.toFixed(3)} m)`).toBeGreaterThan(0.004);
        expect(con.abertura, `${shape}/${side}: brazo todavía abierto ${(con.abertura * 57.3).toFixed(1)}°`).toBeLessThanOrEqual(DETALLADOS.has(shape) ? 0.2 : 0.15);
        expect(con.codoFuera, `${shape}/${side}: el codo sigue ${con.codoFuera.toFixed(3)} m fuera de la línea hombro→mano`).toBeLessThanOrEqual(0.025);
        expect(con.codoDelante, `${shape}/${side}: codo sin doblar hacia delante (${con.codoDelante.toFixed(3)} m)`).toBeGreaterThanOrEqual(0.03);
        expect(con.dentroTorso, `${shape}/${side}: ${con.dentroTorso} vértices de la mano dentro de la caja del torso`).toBe(0);
        expect(con.dentroPelvis, `${shape}/${side}: ${con.dentroPelvis} vértices de la mano dentro de la caja del pelvis`).toBeLessThanOrEqual(DETALLADOS.has(shape) ? Math.ceil(con.manoN * 0.1) : 0); // (los detallados llevan bolsas en el cinturón: la caja es más ancha que la cadera)
        if (!DETALLADOS.has(shape)) expect(con.dentroCadera, `${shape}/${side}: ${con.dentroCadera} de ${con.manoN} vértices de la mano dentro de la caja del muslo de su lado`).toBeLessThanOrEqual(Math.ceil(con.manoN * 0.1));
        // (en los detallados la caja del muslo incluye la funda de pistola: para ellos manda el tope de 5,5 cm de más abajo: es lo que sobresale la funda)
        // (lo duro es el torso: ni un vértice dentro y 2 cm de holgura — el hombro del torso baja hasta la mano)
        expect(con.alTorso, `${shape}/${side}: la mano queda a ${(con.alTorso * 100).toFixed(1)} cm de la caja del torso`).toBeGreaterThanOrEqual(0.02);
        // (la caja del muslo es un ladrillo AABB con la ingle: se tolera rozar la esquina, no que el centro de la mano entre)
        if (!DETALLADOS.has(shape)) expect(distCaja(con.hd, con.cajaMuslo), `${shape}/${side}: el centro de la mano cae dentro de la caja del muslo`).toBeGreaterThan(0);
        expect(con.penetra, `${shape}/${side}: la mano se mete ${(con.penetra * 100).toFixed(1)} cm en la caja de la cadera`).toBeLessThanOrEqual(shape === "soldado_pesado" ? 0.075 : DETALLADOS.has(shape) ? 0.055 : 0.03);
        expect(Math.abs(con.hd.y - sin.hd.y), `${shape}/${side}: la mano sube o baja demasiado (${(con.hd.y - sin.hd.y).toFixed(3)} m)`).toBeLessThanOrEqual(0.08);
        filas.push(`${shape}/${side}`);
      }
    }
    expect(filas.length).toBe(HUMANOID_SHAPES.length * 2);
  });

  it("el offset base del hombro queda acotado (la animación aditiva no se deforma)", () => {
    for (const shape of HUMANOID_SHAPES) {
      const b = conPose(shape);
      for (const side of ["der", "izq"] as const) {
        const drop = (b.rig.get("mov_brazo_" + side)!.userData.baseArmDrop ?? 0) as number;
        expect(Math.abs(drop), `${shape}/${side}: offset base de ${((drop * 180) / Math.PI).toFixed(1)}°`).toBeLessThanOrEqual(0.25);
      }
    }
  });
});
