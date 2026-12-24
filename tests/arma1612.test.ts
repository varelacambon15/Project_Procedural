// PASO 3 (16/12, encargo de presentación): arma coherente en la mano derecha de los humanoides luchadores, del
// generador del proyecto y en rareza común (sin accesorios: nada de linternas ni focos nuevos). Se comprueba que
// cada tipo armado tiene arma y cada tipo de apoyo no, que el punto de agarre del ensamblado (`handles.grip`) cae
// sobre el hueso de la mano (< 1 cm) y dentro de su palma, y que el cañón sigue mirando al frente del modelo.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { HUMANOID_FOR_KIND, type EnemyModel, humanoidBasePose } from "../src/game/enemymodels";
import { anchorWeaponByGrip, Dummy, enemyWeapon, ENEMY_WEAPON_RARITY, KINDS, randomLook, UNARMED_KINDS } from "../src/game/dummies";
import { buildHumanoid, manoDe } from "./glb1612";
import { WeaponGenerator } from "../src/weapons/generator";
import { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest } from "../src/weapons/types";

// La oclusión de contacto (rayos por vértice) no interviene en el agarre y cuesta ~0,5 s por arma: fuera de este test.
vi.mock("../src/weapons/ao", () => ({ contactAO: () => {}, contactAOAsync: async () => {} }));
// El ensamblador carga los .glb con `fetch`: en Node se sirven del disco (mismo apaño que `handhold.test.ts`).
const RAIZ = resolve(__dirname, "..");
const fetchReal = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (/^https?:/.test(url)) return fetchReal(input as RequestInfo, init);
  const buf = await readFile(resolve(RAIZ, "assets", url.replace(/^\.?\//, "")));
  return new Response(buf, { status: 200, headers: { "content-type": "application/octet-stream" } });
}) as typeof fetch;
(globalThis as unknown as { self: unknown }).self = { ...(globalThis as object) };

describe("PASO 3: arma coherente agarrada con la mano derecha", () => {
  const claves = Object.keys(HUMANOID_FOR_KIND).filter((k) => !KINDS[k]?.cqc); // (los cuerpo a cuerpo llevan arma propia, no del generador: tests/cqc.test.ts)

  it("el anclaje por agarre no depende del arma: el origen del holder es el punto de agarre y el cañón mira al frente del modelo (+X)", () => {
    for (const grip of [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.28, -0.11, 0.19), new THREE.Vector3(0.31, -0.05, -0.02)]) {
      for (const front of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)]) {
        const muneca = new THREE.Object3D(); muneca.position.set(0.1, -0.36, 0.04);
        const raiz = new THREE.Group(); raiz.add(muneca); raiz.updateMatrixWorld(true);
        const arma = new THREE.Group();
        muneca.add(anchorWeaponByGrip(arma, grip, front));
        raiz.updateMatrixWorld(true);
        const p = arma.localToWorld(grip.clone());
        expect(p.distanceTo(muneca.getWorldPosition(new THREE.Vector3())), `grip ${grip.toArray()} front ${front.toArray()}`).toBeLessThan(1e-6);
        const canion = arma.localToWorld(new THREE.Vector3(front.x, 0, front.z).add(grip)).sub(p).normalize();
        expect(canion.x, `front ${front.toArray()} → ${canion.toArray()}`).toBeGreaterThan(0.999);
        expect(Math.abs(canion.y) + Math.abs(canion.z), `front ${front.toArray()} → ${canion.toArray()}`).toBeLessThan(1e-6);
      }
    }
  });

  it("todo tipo luchador tiene arma asignada; sin arma solo los de apoyo y en rareza común", () => {
    const armados: string[] = [], apoyo: string[] = [];
    for (const key of claves) {
      expect(KINDS[key as keyof typeof KINDS], `${key}: no está en la tabla de tipos`).toBeTruthy();
      (enemyWeapon(key) ? armados : apoyo).push(key);
    }
    const apoyoSinArma = UNARMED_KINDS.filter((k) => claves.includes(k)); // (el dron reparador no es humanoide: no está en la tabla)
    expect(apoyo.sort(), "los humanoides sin arma deben ser solo los de apoyo").toEqual([...apoyoSinArma].sort());
    expect(armados.length, "tipos luchadores armados").toBe(claves.length - apoyoSinArma.length);
    expect(ENEMY_WEAPON_RARITY).toBe("comun"); // (nada de accesorios: ni linternas ni focos nuevos)
    console.log(`armados: ${armados.join(", ")} · sin arma: ${apoyo.join(", ")}`);
  });

  // Una prueba por tipo (antes, las 23 armas en una sola: 5,6 s con un tope de 5). Las comprobaciones son las mismas.
  describe("el arma queda anclada al hueso de la mano en cada tipo armado (< 1 cm) y en su palma", () => {
    const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
    const asm = new WeaponAssembler(gen, "./weapons/");
    const hechos: string[] = [], malas: string[] = [];
    for (const key of claves) {
      const tipo = enemyWeapon(key);
      if (!tipo) continue;
      it(`${key} (${tipo})`, async () => {
        let h = 7; for (const c of `${key}-1612`) h = (h * 31 + c.charCodeAt(0)) >>> 0; // (misma semilla que `main.ts`)
        const spec = gen.generate(h, tipo, ENEMY_WEAPON_RARITY);
        spec.tweaks.light = null; spec.tweaks.device = null; // (como en `main.ts`: el enemigo no estrena foco ni láser)
        expect(spec.rarity.id, `${key}: arma de rareza ${spec.rarity.id}, debía ser común`).toBe(ENEMY_WEAPON_RARITY);
        const arma = await asm.assemble(spec);
        let luces = 0; arma.group.traverse((o) => { if ((o as THREE.Light).isLight) luces++; });
        expect(luces, `${key}: el arma del enemigo añade ${luces} luces dinámicas`).toBe(0);
        const grip = arma.handles.grip.clone();
        const model = buildHumanoid("soldado_base");
        humanoidBasePose(model.root, model.rig); // (la pose que monta el juego al cargar el GLB)
        Dummy.weaponProvider = async () => ({ group: arma.group, grip });
        const d = new Dummy({ ...KINDS[key as keyof typeof KINDS] }, `arma-${key}`, new THREE.Vector3(0, 0, 8), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
        const interna = d as unknown as { useModel(m: EnemyModel, late: boolean): void; gunWrist: THREE.Object3D | null };
        interna.useModel({ root: model.root, rig: model.rig, humanoid: true } as EnemyModel, false);
        await new Promise((r) => setTimeout(r, 0)); // (el provider es asíncrono: una ronda de micro/tareas)
        const muneca = interna.gunWrist;
        expect(muneca, `${key}: no se crea la muñeca del arma`).toBeTruthy();
        expect(muneca!.parent?.name, `${key}: la muñeca no cuelga del hueso de la mano derecha`).toBe("mov_antebrazo_der");
        d.group.updateMatrixWorld(true);
        const agarre = arma.group.localToWorld(grip.clone());
        const hueso = muneca!.getWorldPosition(new THREE.Vector3());
        expect(agarre.distanceTo(hueso), `${key}: el agarre cae a ${(agarre.distanceTo(hueso) * 100).toFixed(1)} cm del hueso de la mano`).toBeLessThan(0.01);
        const { centro } = manoDe(model, "der");
        expect(agarre.distanceTo(centro), `${key}: el agarre está a ${(agarre.distanceTo(centro) * 100).toFixed(1)} cm de la palma del modelo`).toBeLessThan(0.14);
        // El cañón, en el marco del juego (el humanoide envuelto por `wrap` mira a +Z): el eje empuñadura→boca no puede
        // ir hacia atrás (arma del revés), ni casi vertical (mortero), ni ladeado. La elevación propia del arma (el
        // agarre va más bajo que el cañón) no cuenta como defecto del anclaje: se compara con la del diseño.
        const q = arma.group.getWorldQuaternion(new THREE.Quaternion());
        const eje = arma.muzzle.clone().sub(grip);
        const largo = eje.length();
        const elevLocal = (Math.asin(THREE.MathUtils.clamp(eje.y / largo, -1, 1)) * 180) / Math.PI;
        const mundo = eje.clone().applyQuaternion(q);
        const plano = new THREE.Vector2(mundo.x, mundo.z).normalize();
        const elev = (Math.asin(THREE.MathUtils.clamp(mundo.y / largo, -1, 1)) * 180) / Math.PI;
        const arriba = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        const tilt = elev - elevLocal; // (lo que añade el anclaje sobre el diseño del arma)
        const boca = arma.group.localToWorld(arma.muzzle.clone()).sub(agarre).y;
        console.log(`${key}(${tipo}): agarre-hueso ${(agarre.distanceTo(hueso) * 100).toFixed(2)} cm, palma ${(agarre.distanceTo(centro) * 100).toFixed(1)} cm, `
          + `planta (${plano.x.toFixed(2)}, ${plano.y.toFixed(2)}), elevación ${elev.toFixed(1)}° (arma ${elevLocal.toFixed(1)}°, anclaje ${tilt.toFixed(1)}°), `
          + `boca ${(boca * 100).toFixed(0)} cm sobre la mano`);
        if (plano.y <= 0.9) malas.push(`${key}: el cañón en planta mira a (${plano.x.toFixed(2)},${plano.y.toFixed(2)})`);
        if (Math.abs(tilt) > 12) malas.push(`${key}: el anclaje inclina el arma ${tilt.toFixed(1)}°`);
        if (arriba.y < 0.7) malas.push(`${key}: el arma está ladeada (arriba.y ${arriba.y.toFixed(2)})`);
        hechos.push(`${key}(${tipo}) ${elev.toFixed(0)}°/${tilt.toFixed(0)}°`);
        Dummy.weaponProvider = null;
        arma.group.removeFromParent();
        expect(malas.filter((m) => m.startsWith(`${key}:`)), "anclajes con el cañón fuera de sitio").toEqual([]);
      });
    }
    it("no se ha quedado ninguno sin comprobar", () => {
      expect(hechos.length, "tipos armados y anclados comprobados").toBeGreaterThanOrEqual(claves.length - 2);
      expect(malas, "anclajes con el cañón fuera de sitio").toEqual([]);
      console.log(`ancladas: ${hechos.join(", ")}`);
    });
  });
});
