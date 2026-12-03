import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Player } from "../src/game/player";
import { GRAPPLE, arriveRope, reelIn, releaseVelocity, ropeConstraint, zipVelocity } from "../src/game/grapple";
import type { Frame } from "../src/game/input";

const frame = (o: Partial<Frame> = {}): Frame => ({ moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, aim: false, sprint: false, crouch: false, jump: false, reload: false, interact: false, swap: false, inventory: false, pause: false, ...o } as Frame);
const hand = (p: Player) => p.pos.clone().setY(p.pos.y + GRAPPLE.hand);

describe("gancho: quedar colgado", () => {
  it("la cuerda solo tira: floja no corrige; tensa devuelve a la esfera y quita la velocidad que se aleja", () => {
    const rope = { anchor: new THREE.Vector3(0, 5, 0), len: 3 };
    const v = new THREE.Vector3(0, -4, 0);
    expect(ropeConstraint(new THREE.Vector3(0, 3, 0), v, rope)).toBeNull();
    const c = ropeConstraint(new THREE.Vector3(0, 1, 0), v, rope)!;
    expect(c.y).toBeCloseTo(1); expect(v.y).toBeCloseTo(0);
  });

  it("colgado se balancea como un péndulo sin pasar del largo y sin tocar el suelo", () => {
    const p = new Player([]); p.pos.set(2, 2.5, 0); p.onGround = false; p.vel.set(0, 0, 0);
    p.rope = { anchor: new THREE.Vector3(0, 6, 0), len: 3 };
    let minX = 9, maxX = -9;
    for (let i = 0; i < 60 * 4; i++) {
      p.update(1 / 60, frame(), false, 0);
      expect(hand(p).distanceTo(p.rope.anchor)).toBeLessThan(p.rope.len + 0.05);
      minX = Math.min(minX, p.pos.x); maxX = Math.max(maxX, p.pos.x);
    }
    expect(minX).toBeLessThan(-1); expect(maxX).toBeGreaterThan(1);   // va y viene
    expect(p.onGround).toBe(false); expect(p.hanging).toBe(true);
  });

  it("el movimiento alimenta el balanceo desde parado", () => {
    const p = new Player([]); p.pos.set(0, 1.5, 0); p.onGround = false;
    p.rope = { anchor: new THREE.Vector3(0, 6, 0), len: 2.95 };
    let maxX = 0;
    for (let i = 0; i < 60 * 3; i++) { p.update(1 / 60, frame({ moveX: 1 }), false, 0); maxX = Math.max(maxX, Math.abs(p.pos.x)); }
    expect(maxX).toBeGreaterThan(0.6);
  });

  it("recoger la cuerda levanta del suelo hasta el largo mínimo; soltar da impulso", () => {
    const p = new Player([]); p.pos.set(0, 0, 0);
    const rope = { anchor: new THREE.Vector3(0, 7, 0), len: 5.45 }; p.rope = rope;
    for (let i = 0; i < 60; i++) { reelIn(rope, 1 / 60); p.update(1 / 60, frame(), false, 0); }
    expect(rope.len).toBe(GRAPPLE.minLen); expect(p.pos.y).toBeGreaterThan(3.3); expect(p.onGround).toBe(false);
    const v = releaseVelocity(new THREE.Vector3(1, -2, 0), false, new THREE.Vector3(0, 0, -1));
    expect(v.y).toBe(GRAPPLE.releaseUp); expect(v.x).toBe(1);
    const j = releaseVelocity(new THREE.Vector3(0, 0, 0), true, new THREE.Vector3(0, 0.5, -1));
    expect(j.y).toBe(GRAPPLE.jumpUp); expect(j.z).toBeCloseTo(-GRAPPLE.jumpFwd);
  });

  it("sin cuerda el jugador cae como siempre", () => {
    const p = new Player([]); p.pos.set(0, 3, 0); p.onGround = false;
    for (let i = 0; i < 60; i++) p.update(1 / 60, frame(), false, 0);
    expect(p.pos.y).toBe(0); expect(p.onGround).toBe(true); expect(p.hanging).toBe(false);
  });

  it("arrastre estilo Just Cause: va en línea recta al punto sin gravedad, acelera hasta el tope y no se pasa", () => {
    const v = new THREE.Vector3();
    zipVelocity(new THREE.Vector3(0, 1.55, 0), v, new THREE.Vector3(0, 1.55, -30), 1 / 60);
    expect(v.z).toBeLessThan(0); expect(Math.abs(v.x) + Math.abs(v.y)).toBeCloseTo(0);
    for (let i = 0; i < 60; i++) zipVelocity(new THREE.Vector3(0, 1.55, 0), v, new THREE.Vector3(0, 1.55, -30), 1 / 60);
    expect(v.length()).toBeCloseTo(GRAPPLE.zipSpeed);
    zipVelocity(new THREE.Vector3(0, 1.55, -29.9), v, new THREE.Vector3(0, 1.55, -30), 1 / 60);
    expect(v.length() / 60).toBeLessThanOrEqual(0.1 + 1e-6);
    const p = new Player([]); p.pos.set(0, 0, 0);
    p.rope = { anchor: new THREE.Vector3(0, 6, -12), len: 13, zip: true };
    for (let i = 0; i < 40; i++) p.update(1 / 60, frame({ jump: true }), false, 0);
    expect(hand(p).distanceTo(p.rope.anchor)).toBeLessThan(GRAPPLE.arrive); expect(p.onGround).toBe(false); expect(p.hanging).toBe(false);
  });

  it("al llegar: en pared o techo se queda colgado con la cuerda corta; en el suelo se suelta", () => {
    const wall = arriveRope({ anchor: new THREE.Vector3(0, 6, 0), len: 20, zip: true }, new THREE.Vector3(0, 5, 0))!;
    expect(wall.zip).toBeUndefined(); expect(wall.len).toBe(GRAPPLE.cling);
    expect(arriveRope({ anchor: new THREE.Vector3(0, 0, 0), len: 20, zip: true, floor: true }, new THREE.Vector3(0, 1.5, 0))).toBeNull();
  });
});
