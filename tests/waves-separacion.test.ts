// keepApart (oleadas): el empuje anti-amontonamiento es secuencial (lo que se mueve un enemigo en el mismo
// frame lo ve el siguiente), así que el resultado depende del orden de los pares. Este caso fijo amontona 3
// enemigos en el mismo punto (el desempate a 0 m sale por índice, renumerado al saltarse el propio), 1 cerca
// y 1 fuera de radio, y fija las posiciones exactas tras 10 frames: deben coincidir bit a bit aunque deje de
// materializarse el array filtrado por enemigo (auditoría D rendimiento).
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Waves, type WaveEvents } from "../src/game/waves";

const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {} } as unknown as WaveEvents;

describe("keepApart: empuje idéntico sin el array filtrado", () => {
  it("mismas posiciones tras 10 frames con enemigos amontonados, cercanos y fuera de radio", () => {
    const scene = new THREE.Scene();
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => new THREE.Vector3(0, 0, 60), () => {}, ev);
    const ds = [
      w.spawnAt("basic", new THREE.Vector3(0, 0, 0)),
      w.spawnAt("basic", new THREE.Vector3(0, 0, 0)), // (exactamente encima: desempate por índice)
      w.spawnAt("basic", new THREE.Vector3(0, 0, 0)), // (tercero apilado: índice renumerado en el filtro)
      w.spawnAt("basic", new THREE.Vector3(0.5, 0, 0)), // (dentro del radio: rama normal)
      w.spawnAt("basic", new THREE.Vector3(5, 0, 0)), // (fuera del radio: no empuja)
    ];
    const ka = (w as unknown as { keepApart(dt: number): void }).keepApart.bind(w);
    for (let f = 0; f < 10; f++) ka(1 / 60);
    const fin = ds.map((d) => [d.group.position.x, d.group.position.z]);
    // (capturado con la implementación original — pts.filter por enemigo—; la versión en línea debe dar exactamente esto)
    const GOLDEN: number[][] = [
      [-0.24819114178515655, 0.25193293096390096],
      [0.34928156516444, -0.10014398792064266],
      [-0.2653336285685421, -0.2362483577304224],
      [0.865363082774942, 0.02254801685235195],
      [5, 0], // (fuera de radio: nunca se mueve)
    ];
    expect(fin).toEqual(GOLDEN);
    w.stop();
  });
});