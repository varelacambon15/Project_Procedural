import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, type RaidHooks } from "../src/game/raid";
import { SKIES, Sky, skyOwner } from "../src/game/sky";
import { towerGeometry } from "../src/game/towers";

const make = () => { const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} }; const scene = new THREE.Scene(); scene.background = new THREE.Color(0x123456); scene.fog = new THREE.Fog(0x123456, 1, 9); return { scene, raid: new Raid(scene, hooks), hooks }; };

describe("cielos", () => {
  for (const th of ["skyline", "arena", "nexus"] as const) it(`${th}: cielo propio con la niebla del mismo color, y todo vuelve al salir`, () => {
    const { scene, raid } = make(); raid.start(4242, { rooms: 4, difficulty: 1, theme: th });
    expect(skyOwner.on).toBe(true); expect(scene.getObjectByName("cielo")).toBeTruthy(); expect((scene.fog as THREE.FogExp2).color.getHex()).toBe(SKIES[th].haze); expect((scene.background as THREE.Color).getHex()).toBe(SKIES[th].haze);
    raid.end(); expect(skyOwner.on).toBe(false); expect(scene.getObjectByName("cielo")).toBeUndefined(); expect((scene.background as THREE.Color).getHex()).toBe(0x123456); expect((scene.fog as THREE.Fog).far).toBe(9);
  });
  it("un tema con techo no monta cielo pero también conserva su niebla", () => { const { scene, raid } = make(); raid.start(4242, { rooms: 4, difficulty: 1, theme: "foundry" }); expect(scene.getObjectByName("cielo")).toBeUndefined(); expect(skyOwner.on).toBe(scene.fog instanceof THREE.FogExp2); raid.end(); });
  it("ni el cielo ni el aire paran balas, y cambiar de mapa no los acumula", () => {
    const { scene, raid, hooks } = make(); for (let i = 0; i < 4; i++) raid.start(4242 + i, { rooms: 4, difficulty: 1, theme: "skyline" });
    let n = 0; scene.traverse((o) => { if (o.name === "cielo") n++; }); expect(n).toBe(1); expect(hooks.shootables.some((o) => o.name === "cielo" || o.name === "aire")).toBe(false); raid.end();
    const s = new Sky(scene, SKIES.arena), r = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); expect(r.intersectObject(s.group, true).length).toBe(0); s.dispose();
  });
  it("las torres bajan hasta la bruma y no pasan de 400 triángulos", () => { const g = towerGeometry([{ x: 0, z: 0, w: 14, d: 12, top: 30, bottom: -75, seed: 4 }]); g.computeBoundingBox(); expect(g.boundingBox!.min.y).toBe(-75); expect(g.index!.count / 3).toBeLessThan(400); });
});
