import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Player } from "../src/game/player";
import { GRAPPLE, arriveRope, attachGrapple, canAttach, newGrapple, reelIn, releaseVelocity, ropeConstraint, stepGrapple, zipVelocity, type GrappleCtx, type GrappleState } from "../src/game/grapple";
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

  it("si el arrastre se atasca lejos del ancla, la cuerda no se acorta por debajo de la distancia (no tira a través de la pared)", () => {
    const anchor = new THREE.Vector3(0, 4, -20), far = new THREE.Vector3(0, 2, -12);
    const r = arriveRope({ anchor, len: 30, zip: true }, far)!;
    expect(r.len).toBeCloseTo(far.distanceTo(anchor));
    expect(ropeConstraint(far, new THREE.Vector3(), r)).toBeNull(); // floja o justa: no hay tirón
  });
});

describe("gancho: máquina de estados (mantener para engancharse y quedar colgado)", () => {
  const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const c = (hand: THREE.Vector3, o: Partial<GrappleCtx> = {}): GrappleCtx => ({ held: true, jump: false, crouch: false, sprint: false, dead: false, onGround: false, hand, ...o });
  const hangAt = (anchor = P(0, 6, 0)): GrappleState => stepGrapple(attachGrapple(newGrapple(), anchor, 10, false), 1 / 60, c(P(0, 4.5, 0), { held: true })).state;

  it("enganchar: solo con el gancho listo, a un punto finito y dentro de alcance", () => {
    const s0 = newGrapple(), anchor = P(0, 8, -10);
    expect(s0.phase).toBe("idle"); expect(canAttach(s0)).toBe(true);
    const zip = attachGrapple(s0, anchor, 10, false);
    expect(zip.phase).toBe("zip"); expect(zip.rope?.zip).toBe(true); expect(zip.rope?.len).toBe(10); expect(canAttach(zip)).toBe(false);
    expect(zip.rope?.anchor).not.toBe(anchor); // (copia: no comparte el vector de la escena)
    expect(attachGrapple(s0, anchor, GRAPPLE.range + 0.01, false)).toBe(s0); // fuera de alcance por defecto
    expect(attachGrapple(s0, anchor, 60.01, false, 60)).toBe(s0);
    expect(attachGrapple(s0, anchor, 60, false, 60).phase).toBe("zip");
    expect(attachGrapple(s0, anchor, 70, false, 73).phase).toBe("zip"); // (gancho de rareza alta)
    expect(attachGrapple(s0, P(NaN, 0, 0), 10, false)).toBe(s0);
    expect(attachGrapple(s0, anchor, NaN, false)).toBe(s0);
    expect(attachGrapple(s0, anchor, 0, false)).toBe(s0);
    expect(attachGrapple(zip, anchor, 5, false)).toBe(zip); // con cuerda activa no se engancha otra
  });

  it("soltar deja recarga; cuenta hacia abajo, se clampa a cero y bloquea enganchar mientras dura", () => {
    const anchor = P(0, 8, 0), hand = P(0, 7, 0);
    let r = stepGrapple(attachGrapple(newGrapple(), anchor, 10, false), 1 / 60, c(hand, { held: false }));
    expect(r.drop).toBe("arrival"); expect(r.state.phase).toBe("idle"); expect(r.state.cooldown).toBe(GRAPPLE.cooldown);
    expect(canAttach(r.state)).toBe(false); expect(attachGrapple(r.state, anchor, 10, false)).toBe(r.state);
    r = stepGrapple(r.state, 0.5, c(hand));
    expect(r.drop).toBeNull(); expect(r.state.cooldown).toBeCloseTo(GRAPPLE.cooldown - 0.5);
    r = stepGrapple(r.state, 100, c(hand));
    expect(r.state.cooldown).toBe(0); expect(canAttach(r.state)).toBe(true);
    r = stepGrapple(r.state, -5, c(hand));
    expect(r.state.cooldown).toBe(0); // dt negativo no rompe ni sube la recarga
  });

  it("mantener al llegar: el arrastre pasa a colgado; sin mantener, llegada con saltito; en el suelo, aterrizaje", () => {
    const anchor = P(0, 6, 0), near = P(0, 4.6, 0);
    const zip = attachGrapple(newGrapple(), anchor, 10, false);
    const hang = stepGrapple(zip, 1 / 60, c(near, { held: true }));
    expect(hang.hung).toBe(true); expect(hang.drop).toBeNull(); expect(hang.state.phase).toBe("hang");
    expect(hang.state.rope?.zip).toBeUndefined(); expect(hang.state.rope?.len).toBeCloseTo(GRAPPLE.cling);
    const tap = stepGrapple(zip, 1 / 60, c(near, { held: false }));
    expect(tap.hung).toBe(false); expect(tap.drop).toBe("arrival"); expect(tap.settle).toBe(true); expect(tap.hop).toBe(true);
    expect(tap.state.phase).toBe("idle"); expect(tap.state.rope).toBeNull();
    const floorZip = attachGrapple(newGrapple(), P(0, 0, -8), 9, true);
    const land = stepGrapple(floorZip, 1 / 60, c(P(0, 1.5, -8), { held: true }));
    expect(land.drop).toBe("landed"); expect(land.settle).toBe(true); expect(land.hop).toBe(false); expect(land.state.phase).toBe("idle");
  });

  it("colgado: solo se mantiene con el botón; soltar, agacharse, saltar o morir lo sueltan; correr recoge; el suelo con holgura suelta", () => {
    const handAt = P(0, 4.5, 0), hang = hangAt();
    expect(hang.phase).toBe("hang"); expect(hang.rope?.len).toBeCloseTo(GRAPPLE.cling);
    const stay = stepGrapple(hang, 1 / 60, c(handAt));
    expect(stay.drop).toBeNull(); expect(stay.hung).toBe(false); expect(stay.state.phase).toBe("hang");
    for (const [o, why] of [[{ held: false }, "release"], [{ crouch: true }, "crouch"], [{ jump: true }, "jump"], [{ dead: true }, "dead"]] as [Partial<GrappleCtx>, string][]) {
      const r = stepGrapple(hang, 1 / 60, c(handAt, o));
      expect(r.drop).toBe(why); expect(r.state.phase).toBe("idle"); expect(r.state.rope).toBeNull();
      expect(r.state.cooldown).toBe(GRAPPLE.cooldown); expect(r.settle).toBe(false); expect(r.hung).toBe(false);
    }
    // correr recoge la cuerda hasta el mínimo sin alargarla si ya es corta (colgado con cling) y no suelta
    const short = { anchor: P(0, 6, 0), len: GRAPPLE.cling }; reelIn(short, 1 / 60); expect(short.len).toBe(GRAPPLE.cling);
    let s = hang;
    for (let i = 0; i < 120; i++) { s = stepGrapple(s, 1 / 60, c(handAt, { sprint: true })).state; expect(s.rope!.len).toBeLessThanOrEqual(GRAPPLE.cling); }
    expect(s.phase).toBe("hang"); expect(s.rope!.len).toBe(GRAPPLE.cling);
    let long = { ...hang, rope: { ...hang.rope!, len: 6 } }; const lens = [long.rope.len];
    for (let i = 0; i < 120; i++) { long = stepGrapple(long, 1 / 60, c(handAt, { sprint: true })).state; lens.push(long.rope!.len); }
    expect(long.phase).toBe("hang"); expect(long.rope!.len).toBe(GRAPPLE.minLen);
    for (let i = 1; i < lens.length; i++) expect(lens[i]).toBeLessThanOrEqual(lens[i - 1]);
    expect(lens[0]).toBe(6); expect(lens[lens.length - 1]).toBe(GRAPPLE.minLen);
    // de pie bajo el punto con holgura se suelta; con la cuerda tensa aguanta mientras se mantiene
    expect(stepGrapple(hang, 1 / 60, c(P(0, 5.7, 0), { onGround: true })).drop).toBe("landed");
    const taut = stepGrapple(hang, 1 / 60, c(handAt, { onGround: true }));
    expect(taut.drop).toBeNull(); expect(taut.state.phase).toBe("hang");
  });

  it("arrastre: saltar pasados 0,1 s suelta en tirachinas; antes no; atasco y tiempo máximo sueltan sin colgar", () => {
    const zip = attachGrapple(newGrapple(), P(0, 6, -30), 31, false), far = P(0, 1.55, 0);
    let r = stepGrapple(zip, 0.05, c(far, { jump: true }));
    expect(r.drop).toBeNull(); expect(r.state.phase).toBe("zip");
    r = stepGrapple(r.state, 0.06, c(far, { jump: true }));
    expect(r.drop).toBe("jump"); expect(r.state.phase).toBe("idle"); expect(r.settle).toBe(false);
    // atasco: la mano deja de acercarse → suelta con saltito, nunca cuelga
    const stalled = P(0, 4, -8);
    let out = stepGrapple(attachGrapple(newGrapple(), P(0, 8, -20), 21, false), 1 / 60, c(stalled, { held: true }));
    for (let i = 0; i < 60 && out.state.phase === "zip"; i++) out = stepGrapple(out.state, 1 / 60, c(stalled, { held: true }));
    expect(out.drop).toBe("blocked"); expect(out.state.phase).toBe("idle"); expect(out.settle).toBe(true); expect(out.hop).toBe(true);
    // se acerca muy despacio sin llegar: a los 5 s se suelta (no se queda arrastrando para siempre)
    let s = attachGrapple(newGrapple(), P(0, 8, -50), 51, false), t = 0, drop: string | null = null;
    for (let i = 0; i < 60 * 8 && !drop; i++) {
      const o = stepGrapple(s, 1 / 60, c(P(0, 4, -20 - i * 0.02), { held: true }));
      s = o.state; t += 1 / 60; drop = o.drop;
    }
    expect(drop).toBe("blocked"); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(5.5); expect(s.phase).toBe("idle");
  });

  it("estados imposibles se normalizan a idle y no atascan", () => {
    const anchor = P(0, 6, 0), hand = P(0, 4.5, 0), empty = { cooldown: 0, zipT: 0, zipLast: Infinity, zipStall: 0 };
    // fase sin cuerda: vuelve a idle (conservando la recarga) y nunca se queda en zip/hang
    const noRope = stepGrapple({ phase: "hang", rope: null, ...empty, cooldown: 0.3 }, 0.1, c(hand, { held: true }));
    expect(noRope.state.phase).toBe("idle"); expect(noRope.state.rope).toBeNull(); expect(noRope.state.cooldown).toBeCloseTo(0.2);
    expect(noRope.drop).toBeNull(); expect(noRope.hung).toBe(false);
    // cuerda con fase incoherente o datos rotos: se suelta con recarga; después vuelve a estar listo
    const bad: GrappleState[] = [
      { phase: "idle", rope: { anchor, len: 3, zip: true }, ...empty },
      { phase: "zip", rope: { anchor, len: 3 }, ...empty },
      { phase: "hang", rope: { anchor, len: 3, zip: true }, ...empty },
      { phase: "hang", rope: { anchor: P(NaN, 6, 0), len: 3 }, ...empty },
      { phase: "hang", rope: { anchor, len: NaN }, ...empty },
      { phase: "hang", rope: { anchor, len: 0 }, ...empty },
    ];
    for (const st of bad) {
      const r = stepGrapple(st, 1 / 60, c(hand, { held: true }));
      expect(r.drop).toBe("invalid"); expect(r.state.phase).toBe("idle"); expect(r.state.rope).toBeNull();
      expect(r.state.cooldown).toBe(GRAPPLE.cooldown); expect(r.hung).toBe(false);
      const ready = stepGrapple(r.state, GRAPPLE.cooldown + 0.01, c(hand));
      expect(ready.drop).toBeNull(); expect(canAttach(ready.state)).toBe(true);
      expect(attachGrapple(ready.state, anchor, 10, false).phase).toBe("zip");
    }
    // temporizadores/recarga corruptos (NaN) se sanean en el paso siguiente sin colgarse por error
    const weird = stepGrapple({ phase: "zip", rope: { anchor, len: 10, zip: true }, cooldown: NaN, zipT: NaN, zipLast: NaN, zipStall: NaN }, 1 / 60, c(P(0, 1.5, 0), { held: true }));
    expect(weird.state.phase).toBe("zip"); expect(Number.isFinite(weird.state.cooldown)).toBe(true);
    expect(Number.isFinite(weird.state.zipT)).toBe(true); expect(Number.isFinite(weird.state.zipLast)).toBe(true);
  });

  it("con Player: mantener el botón arrastra y cuelga, soltar cae, saltar suelta con impulso y morir cancela", () => {
    const anchor = P(0, 7, -8);
    let s = attachGrapple(newGrapple(), anchor, 12, false);
    const p = new Player([]); p.pos.set(0, 0, 0); p.onGround = true; p.rope = s.rope;
    const handP = () => p.pos.clone().setY(p.pos.y + GRAPPLE.hand);
    const tick = (o: Partial<GrappleCtx> = {}) => {
      const st = stepGrapple(s, 1 / 60, { held: true, jump: false, crouch: false, sprint: false, dead: false, onGround: p.onGround, hand: handP(), ...o });
      s = st.state; p.rope = s.rope;
      if (st.drop === "jump" && !p.onGround) { releaseVelocity(p.vel, true, P(0, 0, -1)); p.onGround = false; }
      if (st.hung) p.vel.multiplyScalar(0.15);
      else if (st.settle) { p.vel.multiplyScalar(0.3); if (st.hop) { p.vel.y = Math.max(p.vel.y, GRAPPLE.arriveHop); p.onGround = false; } }
      p.update(1 / 60, frame(), false, 0);
      return st;
    };
    for (let i = 0; i < 180 && s.phase !== "hang"; i++) tick();
    expect(s.phase).toBe("hang"); expect(p.rope).toBe(s.rope);
    for (let i = 0; i < 90; i++) tick();
    expect(s.phase).toBe("hang"); expect(p.onGround).toBe(false); expect(p.hanging).toBe(true);
    expect(handP().distanceTo(anchor)).toBeLessThan(s.rope!.len + 0.05);
    // soltar el botón: cae y aterriza
    expect(tick({ held: false }).drop).toBe("release");
    expect(p.rope).toBeNull();
    for (let i = 0; i < 240; i++) p.update(1 / 60, frame(), false, 0);
    expect(p.onGround).toBe(true); expect(p.pos.y).toBeCloseTo(0);
    // saltar colgado: suelta con impulso hacia arriba y hacia delante
    let s2 = attachGrapple(newGrapple(), anchor, 12, false);
    const q = new Player([]); q.pos.set(0, 0, 0); q.onGround = true; q.rope = s2.rope;
    const handQ = () => q.pos.clone().setY(q.pos.y + GRAPPLE.hand);
    const tickQ = (o: Partial<GrappleCtx> = {}) => {
      const st = stepGrapple(s2, 1 / 60, { held: true, jump: false, crouch: false, sprint: false, dead: false, onGround: q.onGround, hand: handQ(), ...o });
      s2 = st.state; q.rope = s2.rope;
      if (st.drop === "jump" && !q.onGround) { releaseVelocity(q.vel, true, P(0, 0, -1)); q.onGround = false; }
      if (st.hung) q.vel.multiplyScalar(0.15);
      else if (st.settle) { q.vel.multiplyScalar(0.3); if (st.hop) { q.vel.y = Math.max(q.vel.y, GRAPPLE.arriveHop); q.onGround = false; } }
      q.update(1 / 60, frame(), false, 0);
      return st;
    };
    for (let i = 0; i < 180 && s2.phase !== "hang"; i++) tickQ();
    expect(s2.phase).toBe("hang");
    const z0 = q.pos.z;
    const jump = tickQ({ jump: true });
    expect(jump.drop).toBe("jump"); expect(q.rope).toBeNull();
    expect(q.vel.y).toBeGreaterThan(GRAPPLE.jumpUp - 1); expect(q.vel.z).toBeLessThan(-GRAPPLE.jumpFwd + 1.5);
    for (let i = 0; i < 15; i++) q.update(1 / 60, frame(), false, 0);
    expect(q.pos.z).toBeLessThan(z0 - 0.3);
    // morir colgado cancela la cuerda (no es un salto: no lleva impulso) y deja recarga
    let s3 = attachGrapple(newGrapple(), anchor, 12, false);
    const r = new Player([]); r.pos.set(0, 0, 0); r.onGround = true; r.rope = s3.rope;
    const handR = () => r.pos.clone().setY(r.pos.y + GRAPPLE.hand);
    for (let i = 0; i < 180 && s3.phase !== "hang"; i++) {
      const st = stepGrapple(s3, 1 / 60, { held: true, jump: false, crouch: false, sprint: false, dead: false, onGround: r.onGround, hand: handR() });
      s3 = st.state; r.rope = s3.rope;
      if (st.hung) r.vel.multiplyScalar(0.15);
      else if (st.settle) { r.vel.multiplyScalar(0.3); if (st.hop) { r.vel.y = Math.max(r.vel.y, GRAPPLE.arriveHop); r.onGround = false; } }
      r.update(1 / 60, frame(), false, 0);
    }
    expect(s3.phase).toBe("hang");
    const dead = stepGrapple(s3, 1 / 60, { held: true, jump: false, crouch: false, sprint: false, dead: true, onGround: r.onGround, hand: handR() });
    expect(dead.drop).toBe("dead"); expect(dead.state.phase).toBe("idle"); expect(dead.state.rope).toBeNull();
    expect(canAttach(dead.state)).toBe(false); expect(dead.settle).toBe(false); expect(dead.hung).toBe(false);
  });
});

describe("gancho: selección de punto (hookRay)", () => {
  it("solo mallas visibles y opacas dentro del alcance; ignora noHook, transparentes y enemigos", async () => {
    const { hookRay } = await import("../src/game/gadgetfx");
    const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const eye = P(0, 0, 0), dir = P(0, 0, -1);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial()); wall.position.set(0, 0, -10); wall.updateMatrixWorld(true);
    expect(hookRay(eye, dir, GRAPPLE.range, [wall])?.distance).toBeCloseTo(10);
    expect(hookRay(eye, dir, 5, [wall])).toBeNull();
    const near = (z: number, mat: THREE.Material, tag?: string) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat); m.position.set(0, 0, z); if (tag) m.userData[tag] = true; m.updateMatrixWorld(true); return m; };
    expect(hookRay(eye, dir, GRAPPLE.range, [near(-4, new THREE.MeshBasicMaterial(), "noHook"), wall])?.distance).toBeCloseTo(10);
    expect(hookRay(eye, dir, GRAPPLE.range, [near(-3, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2 })), wall])?.distance).toBeCloseTo(10);
    expect(hookRay(eye, dir, GRAPPLE.range, [near(-2, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), "dummy"), wall])?.distance).toBeCloseTo(10);
  });
});
