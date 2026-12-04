// Granada de tiempo (encargo 94): la estasis como lógica pura de timegrenade.ts — quién sube, quién se queda sin
// actuar y quién se ralentiza; el alcance con línea de visión; la física de subir-flotar-caer (stasisTick, la misma
// que integra Dummy.update); y el daño de la caída. Sin DOM ni render: los enemigos son falsos con la misma forma.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { setBlockers } from "../src/game/projblock";
import { makeGrenade } from "../src/game/grenades";
import { STASIS, applyStasis, fallDamage, stasisMode, stasisReach, stasisTick, type StasisDummy } from "../src/game/timegrenade";

/** Falso enemigo: registra qué se le ha aplicado (suspend/freeze/slow). */
function fake(kind: Partial<StasisDummy["kind"]>, center = new THREE.Vector3(0, 1, 0)) {
  const calls: string[] = [];
  const d: StasisDummy = {
    alive: true, center, group: new THREE.Group(), kind: { ...kind },
    suspend: (s, h) => calls.push(`suspend ${s} ${h}`),
    freeze: (s, v = 1) => calls.push(`freeze ${s} ${v}`),
    slow: (s, f) => calls.push(`slow ${s} ${f}`),
  };
  return { d, calls };
}

describe("granada de tiempo: datos", () => {
  it("hace algo de daño (≈35 % de la frag) y su radio ronda los 5 m", () => {
    const g = makeGrenade(94, "time", "comun");
    expect(g.damage).toBeGreaterThan(60); expect(g.damage).toBeLessThan(130);
    expect(g.radius).toBeGreaterThan(4.4); expect(g.radius).toBeLessThan(5.6);
    expect(g.charges).toBeGreaterThanOrEqual(2); expect(g.recharge).toBeGreaterThan(0);
  });
});

describe("granada de tiempo: a quién alcanza", () => {
  it("suspende a los cercanos (radio horizontal, con margen del cuerpo)", () => {
    const at = new THREE.Vector3(0, 0.1, 0);
    expect(stasisReach(new THREE.Vector3(4, 1, 0), at, 5)).toBe(true);
    expect(stasisReach(new THREE.Vector3(5.6, 1, 0), at, 5)).toBe(false); // fuera del radio
    expect(stasisReach(new THREE.Vector3(4, 9, 0), at, 5)).toBe(true); // la altura no cuenta: es radio horizontal
  });
  it("la línea de visión corta a los de detrás de una pared", () => {
    const at = new THREE.Vector3(0, 0.1, 0);
    setBlockers([new THREE.Box3(new THREE.Vector3(-1, 0, 1), new THREE.Vector3(1, 2.5, 2))]);
    expect(stasisReach(new THREE.Vector3(0, 1, 4), at, 5)).toBe(false); // pared en medio
    expect(stasisReach(new THREE.Vector3(0, 1, 0.5), at, 5)).toBe(true); // delante de la pared
    setBlockers([]);
  });
  it("jefes sin levantarse (ralentizados), torretas y generadores solo sin actuar, el resto suspendido", () => {
    expect(stasisMode({ boss: true })).toBe("slow");
    expect(stasisMode({ shape: "turret" })).toBe("hold");
    expect(stasisMode({ shape: "pylon" })).toBe("hold");
    expect(stasisMode({})).toBe("lift");
    const at = new THREE.Vector3(0, 0.1, 0);
    const boss = fake({ boss: true }), turret = fake({ shape: "turret" }), basic = fake({}), drone = fake({ fly: 3.2 });
    expect(applyStasis(boss.d, at, 5)).toBe("slow");
    expect(boss.calls).toEqual([`slow ${STASIS.bossSlowSec} ${STASIS.bossSlow}`]);
    expect(applyStasis(turret.d, at, 5)).toBe("hold");
    expect(turret.calls).toEqual([`freeze ${STASIS.dur} 1`]); // (vuln 1: daño normal)
    expect(applyStasis(basic.d, at, 5)).toBe("lift");
    expect(basic.calls).toEqual([`suspend ${STASIS.dur} ${STASIS.rise}`]); // (durante la estasis no actúan: stasisB activo)
    expect(applyStasis(drone.d, at, 5)).toBe("lift");
    expect(drone.calls).toEqual([`suspend ${STASIS.dur} 0`]); // los que vuelan se quedan a su altura
    const far = fake({}, new THREE.Vector3(9, 1, 0));
    expect(applyStasis(far.d, at, 5)).toBeNull(); expect(far.calls).toEqual([]);
  });
});

describe("granada de tiempo: física de la suspensión", () => {
  // (04/12: la granada ya no eleva —`STASIS.rise` = 0—; la física pura sigue sabiendo subir y caer, se prueba con 1,4 m)
  it("congela en el sitio: no sube, no se mueve y al acabar se suelta una sola vez, sin caer", () => {
    expect(STASIS.rise).toBe(0); expect(STASIS.dur).toBeLessThan(3);
    const b = { y: 0, target: STASIS.rise, t: STASIS.dur, fallV: 0, falling: false };
    let landed = 0;
    for (let i = 0; i < 400; i++) { if (stasisTick(b, 0.01)) landed++; expect(b.y).toBe(0); }
    expect(landed).toBe(1); expect(b.falling).toBe(false);
  });
  it("con subida (física pura): sube suave hasta ~1,4 m en ~0,35 s, flota sin bajar y luego cae acelerando hasta el suelo", () => {
    const LIFT = 1.4;
    const b = { y: 0, target: LIFT, t: STASIS.dur, fallV: 0, falling: false };
    // Ascenso: 0,35 s en pasos de 10 ms, siempre hacia arriba y sin pasarse del objetivo
    for (let i = 0; i < 35; i++) expect(stasisTick(b, 0.01)).toBe(false);
    expect(b.y).toBeGreaterThan(1.1); expect(b.y).toBeLessThanOrEqual(LIFT);
    // Flotación: mientras queda tiempo, ni baja ni aterriza
    for (let i = 0; i < 100; i++) expect(stasisTick(b, 0.01)).toBe(false);
    expect(b.y).toBeCloseTo(LIFT, 3);
    // Fin de la flotación: pasa a caer
    expect(b.falling).toBe(false);
    for (let i = 0; i < 400 && b.t > 0; i++) stasisTick(b, 0.01); // agotar el tiempo restante (justo hasta soltarse)
    expect(b.falling).toBe(true);
    // Caída con gravedad: la velocidad crece y aterriza exactamente una vez, en el suelo
    const v1 = b.fallV;
    stasisTick(b, 0.01);
    expect(b.fallV).toBeGreaterThan(v1); // (acelera: g = 18 m/s²)
    let landed = 0;
    for (let i = 0; i < 400 && b.falling; i++) if (stasisTick(b, 0.01)) landed++;
    expect(landed).toBe(1); expect(b.y).toBe(0); expect(b.fallV).toBe(0); expect(b.falling).toBe(false);
    expect(stasisTick(b, 0.01)).toBe(false); // (ya en el suelo: no vuelve a aterrizar)
  });
  it("los que vuelan vuelven a su altura de vuelo: no atraviesan el techo", () => {
    const b = { y: 3.2, target: 3.2, t: STASIS.dur, fallV: 0, falling: false };
    let landed = 0;
    for (let i = 0; i < 500; i++) if (stasisTick(b, 0.01, 3.2)) landed++;
    expect(landed).toBe(1); expect(b.y).toBe(3.2);
  });
});

describe("granada de tiempo: daño de la caída", () => {
  // (04/12: sin subida no hay caída: al soltarse no hacen daño ni aturden; antes ≈15 % de la vida y 0,6 s)
  it("sin daño ni aturdimiento al soltarse", () => {
    expect(fallDamage(300, false)).toBe(0);
    expect(fallDamage(1600, false)).toBe(0);
    expect(fallDamage(7000, true)).toBe(0);
    expect(STASIS.stun).toBe(0);
  });
});
