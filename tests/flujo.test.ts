// Acciones encadenadas: carrera cortada y reanudada, pulsaciones tempranas, margen de salto, deslizamiento y munición ya dentro.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BUFFER, RESUME, SprintFlow, roundsIn, seatedAt, sprintOutTime, type FlowIn } from "../src/game/flujo";
import { Player } from "../src/game/player";
import { trackFor } from "../src/game/vmtracks";
import type { Frame } from "../src/game/input";

const DT = 1 / 60;
const flow = (o: Partial<FlowIn> = {}): FlowIn => ({ dt: DT, sprint: true, tap: false, forward: true, fire: false, aim: false, melee: false, gesture: false, reloading: false, loaded: "", runReload: false, ...o });
const frame = (o: Partial<Frame> = {}): Frame => ({ moveX: 0, moveZ: 1, lookX: 0, lookY: 0, fire: false, aim: false, jump: false, reload: false, interact: false, swap: false, inventory: false, pause: false, sprint: true, crouch: false, slot1: false, slot2: false, inspect: false, grenade: false, super: false, device: "pad", ...o });
const runner = (boxes: THREE.Box3[] = []) => { const p = new Player(boxes); p.pos.set(0, 0, 0); for (let i = 0; i < 60; i++) p.update(DT, frame(), 0, 1); return p; };
const speed = (p: Player) => Math.hypot(p.vel.x, p.vel.z);

describe("la carrera se corta y se reanuda", () => {
  it("cualquier acción la corta en el mismo fotograma y, al soltar, vuelve sola", () => {
    for (const [k, wait] of [["aim", RESUME.aim], ["fire", RESUME.fire], ["melee", 0], ["gesture", 0]] as const) {
      const f = new SprintFlow(); expect(f.step(flow()).sprint).toBe(true); expect(f.step(flow({ [k]: true })).sprint).toBe(false);
      let n = 0; while (!f.step(flow()).sprint && n < 60) n++; expect(n * DT).toBeLessThanOrEqual(wait + 0.02); expect(n * DT).toBeGreaterThanOrEqual(wait - 0.04);
    }
  });
  it("recargar la corta hasta que entra el cargador; entonces correr acaba la recarga", () => {
    const f = new SprintFlow(); f.step(flow()); expect(f.step(flow({ reloading: true }))).toEqual({ sprint: false, finish: false });
    expect(f.step(flow({ reloading: true, loaded: "mag" }))).toEqual({ sprint: true, finish: true });
  });
  it("volver a pulsar correr recarga corriendo, como siempre; cartucho a cartucho solo se corta pulsando", () => {
    const f = new SprintFlow(); f.step(flow()); f.step(flow({ reloading: true }));
    expect(f.step(flow({ reloading: true, loaded: "some" })).finish).toBe(false); expect(f.step(flow({ reloading: true, tap: true }))).toEqual({ sprint: true, finish: false }); expect(f.step(flow({ reloading: true })).sprint).toBe(true);
    expect(f.step(flow({ reloading: true, loaded: "some", tap: true })).finish).toBe(true);
  });
  it("con «Recarga en carrera» puesta, recargar no la corta", () => { const f = new SprintFlow(); f.step(flow()); expect(f.step(flow({ reloading: true, runReload: true })).sprint).toBe(true); });
  it("del sprint al disparo, 0,1–0,2 s según el peso", () => {
    for (const t of ["pistol", "smg", "rifle", "shotgun", "sniper", "lmg"]) for (const m of [20, 50, 90]) { expect(sprintOutTime(t, m)).toBeGreaterThan(0.08); expect(sprintOutTime(t, m)).toBeLessThanOrEqual(0.21); }
    expect(sprintOutTime("pistol", 50)).toBeLessThan(sprintOutTime("rifle", 50)); expect(sprintOutTime("rifle", 50)).toBeLessThan(sprintOutTime("lmg", 50));
  });
});

describe("munición ya dentro", () => {
  it("según la pista o las fases", () => {
    const ph: [string, number][] = [["tilt", 0.2], ["out", 0.2], ["in", 0.3], ["settle", 0.3]];
    expect(seatedAt(ph)).toBeCloseTo(0.7); expect(seatedAt(ph, trackFor("pistol", "reload")!.mag)).toBe(0.72);
    const sh: [string, number][] = [["tilt", 0.1], ["shell", 0.3], ["shell", 0.3], ["settle", 0.3]];
    expect(seatedAt(sh)).toBeNull(); expect([0, 0.2, 0.4, 0.69, 1].map((p) => roundsIn(sh, p))).toEqual([0, 0, 1, 2, 2]);
  });
});

describe("jugador", () => {
  it("apuntar corriendo frena con inercia: sin pérdidas bruscas, y llega al paso de apuntar", () => {
    const p = runner(); let prev = speed(p), max = 0; expect(prev).toBeGreaterThan(7);
    for (let i = 0; i < 60; i++) { p.update(DT, frame({ sprint: false, aim: true }), Math.min(1, i / 10), 1); max = Math.max(max, prev - speed(p)); prev = speed(p); }
    expect(max).toBeLessThan(0.4); expect(prev).toBeCloseTo(2.6, 1);
    const q = runner(); for (let i = 0; i < 12; i++) q.update(DT, frame({ sprint: false, moveZ: 0 }), 0, 1); expect(speed(q)).toBeLessThan(0.5); // (soltar el stick para como siempre)
  });
  it("salta si se pulsó un instante antes de caer, y no si fue mucho antes", () => {
    const go = (before: number) => { const p = new Player([]); p.pos.set(0, 0, 0); p.update(DT, frame({ jump: true }), 0, 1); let n = 0; while (!p.onGround) { p.update(DT, frame(), 0, 1); n++; } const q = new Player([]); q.pos.set(0, 0, 0); q.update(DT, frame({ jump: true }), 0, 1); for (let i = 0; i < n; i++) q.update(DT, frame({ jump: i === n - Math.round(before / DT) }), 0, 1); for (let i = 0; i < 3; i++) q.update(DT, frame(), 0, 1); return q.vel.y > 1; };
    expect(go(0.1)).toBe(true); expect(go(BUFFER + 0.1)).toBe(false);
  });
  it("salta un instante después de dejar el borde, pero no dos veces ni al rato", () => {
    const edge = () => { const p = new Player([new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 2, 5))]); p.pos.set(0, 2, -4.4); p.yaw = 0; p.update(DT, frame(), 0, 1); while (p.onGround) p.update(DT, frame(), 0, 1); return p; };
    const a = edge(); a.update(DT, frame({ jump: true }), 0, 1); expect(a.vel.y).toBeGreaterThan(4); a.update(DT, frame({ jump: true }), 0, 1); expect(a.vel.y).toBeLessThan(4.9);
    const b = edge(); for (let i = 0; i < 12; i++) b.update(DT, frame(), 0, 1); b.update(DT, frame({ jump: true }), 0, 1); expect(b.vel.y).toBeLessThan(0);
  });
  it("un toque de agacharse desliza un rato, y también pulsado justo antes de caer", () => {
    const p = runner(); p.update(DT, frame({ crouch: true }), 0, 1); let n = 0; while (p.sliding && n < 80) { p.update(DT, frame(), 0, 1); n++; } expect(n * DT).toBeGreaterThan(0.33); expect(n * DT).toBeLessThan(0.5);
    const q = runner(); q.update(DT, frame({ jump: true }), 0, 1); while (q.vel.y > 0 || q.pos.y > 0.4) q.update(DT, frame(), 0, 1); let slid = false; for (let i = 0; i < 12; i++) { q.update(DT, frame({ crouch: true }), 0, 1); slid ||= q.sliding; } expect(slid).toBe(true);
  });
});
