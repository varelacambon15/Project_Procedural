import { describe, expect, it } from "vitest";
import { MELEE_MAX_DY, blastDamage, chargeLevel, climbWaypoint, flankPoint, gaitRate, meleeReach, pickHealTarget, pounceState, separation, shotWind, strideAmp, strideK, strikePattern, turnToward, type ClimbBox } from "../src/game/enemyai";
import { MODEL_SHAPES, zoneOf } from "../src/game/enemymodels";
import { RAID_THEMES, generateRaid, isSurface, topOf } from "../src/game/raidgen";

describe("enemigos nuevos: lógica pura (tarea 2)", () => {
  it("sabueso: de lejos rodea por su flanco; cerca va directo", () => {
    const pl = { x: 0, z: 0 };
    const l = flankPoint({ x: 0, z: 20 }, pl, 1), r = flankPoint({ x: 0, z: 20 }, pl, -1);
    expect(Math.sign(l.x)).toBe(-Math.sign(r.x)); expect(Math.abs(l.x)).toBeGreaterThan(3); expect(Math.abs(l.x)).toBeLessThanOrEqual(4.5);
    expect(Math.sign(flankPoint({ x: 0, z: 4 }, pl, 1).x)).toBe(Math.sign(l.x)); // (y se queda de su lado)
    const near = flankPoint({ x: 0, z: 4 }, pl, 1); expect(Math.hypot(near.x, near.z)).toBeLessThanOrEqual(0.8 + 1e-9); // (cerca: casi directo)
    // cuanto más cerca, menos se abre
    expect(Math.abs(flankPoint({ x: 0, z: 7 }, pl, 1).x)).toBeLessThan(Math.abs(l.x));
  });
  it("salto del sabueso: se agacha (aviso), salta y termina", () => {
    expect(pounceState(-1).phase).toBe("none");
    expect(pounceState(0.1).phase).toBe("crouch");
    expect(pounceState(0.5).phase).toBe("leap");
    expect(pounceState(2).phase).toBe("none");
  });
  it("reparador: cura al aliado vivo más herido a su alcance, nunca a sí mismo", () => {
    const c = [
      { x: 1, z: 0, hurt: 0.9, alive: true, self: true },
      { x: 2, z: 0, hurt: 0.3, alive: true },
      { x: 3, z: 0, hurt: 0.6, alive: true },
      { x: 30, z: 0, hurt: 0.95, alive: true },
      { x: 2, z: 1, hurt: 0.99, alive: false },
      { x: 1, z: 1, hurt: 0.01, alive: true },
    ];
    expect(pickHealTarget({ x: 0, z: 0 }, c)).toBe(2);
    expect(pickHealTarget({ x: 0, z: 0 }, c, 40)).toBe(3);
    expect(pickHealTarget({ x: 0, z: 0 }, [c[0], c[5]])).toBe(-1);
  });
  it("centinela: gira despacio por el camino corto y avisa antes de disparar", () => {
    expect(turnToward(0, 1, 0.2)).toBeCloseTo(0.2, 6);
    expect(turnToward(0, 0.1, 0.2)).toBeCloseTo(0.1, 6);
    expect(turnToward(3, -3, 0.2)).toBeCloseTo(3.2, 6); // (cruza ±π por el lado corto)
    expect(chargeLevel(2, 0.75)).toBe(0); expect(chargeLevel(0.375, 0.75)).toBeCloseTo(0.5, 6); expect(chargeLevel(0, 0.75)).toBe(1);
  });
  it("zonas de impacto por nombre de pieza", () => {
    expect(MODEL_SHAPES).toHaveLength(7);
    expect(zoneOf("hound", "visor")).toBe("head"); expect(zoneOf("hound", "mov_pata_3")).toBe("limb"); expect(zoneOf("hound", "lomo")).toBe("body");
    expect(zoneOf("repairer", "camara_lente")).toBe("head"); expect(zoneOf("repairer", "mov_rotor_2")).toBe("limb");
    expect(zoneOf("gunroller", "mov_rueda")).toBe("limb"); expect(zoneOf("bomber", "ojo_lente")).toBe("head"); expect(zoneOf("bomber", "carga_2")).toBe("body");
    expect(zoneOf("swarmling", "visor")).toBe("head"); expect(zoneOf("mech", "mov_pierna_der")).toBe("limb"); expect(zoneOf("mech", "mov_torso")).toBe("body");
    expect(zoneOf("sentinel", "escudo_panel_1")).toBe("shield"); expect(zoneOf("sentinel", "sensor_lente")).toBe("head"); expect(zoneOf("sentinel", "casco")).toBe("body");
  });
  it("andanadas: uno en el centro y el resto en anillo; daño con caída hasta el borde", () => {
    const pts = strikePattern({ x: 10, z: 5 }, 4, 3, () => 0.5);
    expect(pts).toHaveLength(4); expect(pts[0]).toEqual({ x: 10, z: 5 });
    for (const p of pts.slice(1)) { const d = Math.hypot(p.x - 10, p.z - 5); expect(d).toBeGreaterThanOrEqual(2.25 - 1e-9); expect(d).toBeLessThanOrEqual(3 + 1e-9); }
    expect(blastDamage(0, 3, 20)).toBe(20); expect(blastDamage(1, 3, 20)).toBe(20);
    expect(blastDamage(2.999, 3, 20)).toBeCloseTo(6, 1); expect(blastDamage(3, 3, 20)).toBe(0);
  });
});

describe("zancada ligada a la velocidad (notas-enemigos, punto 1)", () => {
  it("parado no bate las piernas y cuanto mas rapido va, mas cadencia", () => {
    expect(gaitRate(0, 0.5)).toBe(0);
    const slow = gaitRate(1, 0.5), fast = gaitRate(4, 0.5);
    expect(fast).toBeGreaterThan(slow);
    expect(fast / slow).toBeCloseTo(4, 4);
  });
  it("el pie recorre lo mismo que avanza el cuerpo: 2*leg*sin(amp) por media zancada", () => {
    const leg = 0.6, amp = 0.5, speed = 3;
    const rate = gaitRate(speed, amp, leg);
    const halfStep = Math.PI / rate;
    expect(speed * halfStep).toBeCloseTo(2 * leg * Math.sin(amp), 5);
  });
  it("amplitud mayor = zancada mas larga = menos cadencia", () => {
    expect(gaitRate(3, 0.7)).toBeLessThan(gaitRate(3, 0.3));
  });
});

describe("ajustes de comportamiento (anti-amontonamiento y aviso de disparo)", () => {
  it("separación: dos que se pisan se apartan en sentidos opuestos, sin pasarse del tope", () => {
    const a = { x: 0, z: 0 }, b = { x: 0.4, z: 0 };
    const pa = separation(a, [a, b], 1.2, 0.2), pb = separation(b, [a, b], 1.2, 0.2);
    expect(pa.x).toBeLessThan(0); expect(pb.x).toBeGreaterThan(0); // (cada uno hacia su lado)
    expect(Math.hypot(pa.x, pa.z)).toBeLessThanOrEqual(0.2 + 1e-9);
    expect(pa.z).toBeCloseTo(0, 6);
    // lejos: no hay empuje
    expect(separation({ x: 0, z: 0 }, [{ x: 5, z: 0 }])).toEqual({ x: 0, z: 0 });
    // uno encima del otro: sale una dirección fija (no se quedan pegados ni girando)
    const same = separation({ x: 1, z: 1 }, [{ x: 1, z: 1 }]);
    expect(Math.hypot(same.x, same.z)).toBeGreaterThan(0);
    expect(same).toEqual(separation({ x: 1, z: 1 }, [{ x: 1, z: 1 }]));
  });
  it("aviso de disparo: los humanoides a distancia cargan el gesto; robots y francotirador ya avisan por su cuenta", () => {
    expect(shotWind(undefined, undefined, 1.6)).toBe(0.35); // cuerpo a cuerpo: suelo WARN_MIN de respaldo (con GLB manda meleeWindOf)
    expect(shotWind("humanoid", undefined, 17)).toBeGreaterThan(0.3); // lanzador
    expect(shotWind(undefined, "rifle", 16)).toBeGreaterThan(0.3); // tirador
    expect(shotWind("drone", undefined, 13)).toBe(0); // el dron ya brilla al cargar
    expect(shotWind(undefined, "sniper", 42)).toBe(0); // el francotirador avisa con el láser
  });
});

describe("D5: ciclo de zancada que crece con la velocidad (auditoría 15-12)", () => {
  it("de 1 a 6 m/s, integrando el reloj a 60 Hz, se dan más pasos que con el factor fijo de antes", () => {
    // antes: el humano no-GLB avanzaba walkT con gaitRate(1.5, ...) (velocidad fijada a mano); ahora, real
    const pasosAntes = (() => { let w = 0; for (let i = 0; i < 300; i++) w += (1 / 60) * gaitRate(1.5, strideAmp(1.5, 0.42, 0.66)); return w / Math.PI; })();
    const v = (i: number) => 1 + (6 - 1) * (i / 299); // aceleración continua de 1 a 6 m/s (5 s)
    let w = 0; for (let i = 0; i < 300; i++) w += (1 / 60) * gaitRate(v(i), strideAmp(v(i), 0.42, 0.66)); const pasosAhora = w / Math.PI;
    expect(pasosAhora).toBeGreaterThan(pasosAntes * 1.5);
  });
  it("al acelerar y frenar de golpe (consigna 1.5→6→1.5) la fase no salta: con la inercia real de speedNow, pose continua", () => {
    // dummies.ts amortigua la velocidad medida: speedNow += (v - speedNow)*min(1, dt*10). Se simula igual.
    const dt = 1 / 60;
    let s = 1.5, w = 0, prevJump = dt * gaitRate(1.5, strideAmp(1.5, 0.42, 0.66)), prevPose = Math.sin(0) * strideAmp(1.5, 0.42, 0.66);
    for (let i = 0; i < 300; i++) {
      const target = i < 120 ? 1.5 : i < 220 ? 6 : 1.5; // órdenes bruscas de la IA (arranque y frenada)
      s += (target - s) * Math.min(1, dt * 10);
      const jump = dt * gaitRate(s, strideAmp(s, 0.42, 0.66));
      expect(Math.abs(jump - prevJump)).toBeLessThan(0.09); // cadencia: sin escalones (acotado por la inercia dt*10)
      w += jump;
      const pose = Math.sin(w) * strideAmp(s, 0.42, 0.66); // lo que hace el muslo (rot = sin(fase)*A)
      expect(Math.abs(pose - prevPose)).toBeLessThan(0.35); // y la pierna no teletransporta
      prevJump = jump; prevPose = pose;
    }
    expect(w).toBeGreaterThan(0); // (el reloj avanza: no se queda congelado tras el cambio)
  });
  it("gaitRate sigue siendo coherente con la amplitud nueva (el pie recorre lo que avanza el cuerpo)", () => {
    for (const s of [2, 4, 5.5]) { const amp = strideAmp(s, 0.42, 0.66); expect(s * (Math.PI / gaitRate(s, amp, 0.6))).toBeCloseTo(2 * 0.6 * Math.sin(amp), 5); }
  });
});

describe("alcance cuerpo a cuerpo con altura (04: pasarelas)", () => {
  it("misma altura: golpea dentro del alcance (y en escalón o salto normal), no fuera", () => {
    expect(meleeReach(1.2, 0, 1.6)).toBe(true);
    expect(meleeReach(1.6, 0, 1.6)).toBe(true);
    expect(meleeReach(1.61, 0, 1.6)).toBe(false);
    expect(meleeReach(0.8, 0.4, 1.6)).toBe(true); // escalón de 0,4
    expect(meleeReach(0.8, 0.85, 2.1)).toBe(true); // salto normal
  });
  it("distinta planta o pasarela: no golpea aunque coincidan en XZ", () => {
    // (pasarela real de raidgen: el hueco bajo la plataforma es > 1,8 m; debajo se pasa de pie)
    let deck = 0;
    for (const t of RAID_THEMES) {
      for (let s = 0; s < 12 && !deck; s++) {
        const m = generateRaid(2000 + s * 37, { rooms: 6, difficulty: 2, theme: t.id, noRoomsets: true });
        const r = m.rooms.find((x) => x.shape === "pasarela");
        const pl = r?.covers.find((c) => c.kind === "platform");
        if (pl) deck = topOf(pl);
      }
      if (deck) break;
    }
    expect(deck).toBeGreaterThan(1.8);
    expect(deck).toBeGreaterThan(MELEE_MAX_DY);
    expect(meleeReach(0.2, deck, 1.6)).toBe(false); // enemigo abajo, jugador en la pasarela
    expect(meleeReach(0.2, -deck, 2.1)).toBe(false); // enemigo en la pasarela, jugador abajo (sabueso)
    expect(meleeReach(0.2, deck, 1.6, deck + 0.01)).toBe(true); // umbral configurable
  });
});

describe("subida a pasarelas (04: pathing por escalones)", () => {
  const topAt = (x: number, z: number, y: number, boxes: ClimbBox[]) => {
    let g = 0;
    for (const b of boxes) if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && b.top <= y + 0.45 && b.top > g) g = b.top;
    return g;
  };
  const walk = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, boxes: ClimbBox[]) => {
    const p = { ...from }; let steps = 0;
    for (; steps < 800; steps++) {
      if (Math.abs(p.y - to.y) <= MELEE_MAX_DY && Math.hypot(p.x - to.x, p.z - to.z) <= 1.4) break;
      const wp = climbWaypoint(p, to, boxes);
      const gx = wp ? wp.x : to.x, gz = wp ? wp.z : to.z, dx = gx - p.x, dz = gz - p.z, l = Math.hypot(dx, dz);
      if (l > 1e-4) { p.x += (dx / l) * Math.min(l, 0.15); p.z += (dz / l) * Math.min(l, 0.15); }
      p.y = topAt(p.x, p.z, p.y, boxes);
    }
    return { ...p, steps };
  };

  it("una escalera sintética lleva al cuerpo a cuerpo desde el suelo hasta la plataforma", () => {
    const boxes: ClimbBox[] = [
      { minX: -4, maxX: 6, minZ: -2, maxZ: 2, top: 2.4 },
      { minX: -4.9, maxX: -4, minZ: -2, maxZ: 2, top: 2.0 },
      { minX: -5.8, maxX: -4.9, minZ: -2, maxZ: 2, top: 1.6 },
      { minX: -6.7, maxX: -5.8, minZ: -2, maxZ: 2, top: 1.2 },
      { minX: -7.6, maxX: -6.7, minZ: -2, maxZ: 2, top: 0.8 },
      { minX: -8.5, maxX: -7.6, minZ: -2, maxZ: 2, top: 0.4 },
    ];
    const to = { x: 0, y: 2.4, z: 0 }, from = { x: -11, y: 0, z: 0 };
    const first = climbWaypoint(from, to, boxes);
    expect(first).not.toBeNull();
    expect(first!.x).toBeLessThan(-7.6); // (empieza por el escalón bajo, no por la plataforma)
    expect(climbWaypoint({ x: 0, y: 2.4, z: 0 }, to, boxes)).toBeNull(); // (ya está a la altura)
    const end = walk(from, to, boxes);
    expect(Math.abs(end.y - to.y)).toBeLessThanOrEqual(MELEE_MAX_DY);
    expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeLessThanOrEqual(1.6);
    expect(meleeReach(Math.hypot(end.x - to.x, end.z - to.z), to.y - end.y, 1.6)).toBe(true);
  });

  it("sin escalones no hay camino (se queda al pie) y sin caja en el destino devuelve null", () => {
    const only = [{ minX: -4, maxX: 6, minZ: -2, maxZ: 2, top: 2.4 }];
    expect(climbWaypoint({ x: -11, y: 0, z: 0 }, { x: 0, y: 2.4, z: 0 }, only)).toBeNull();
    expect(climbWaypoint({ x: -11, y: 0, z: 0 }, { x: 0, y: 2.4, z: 0 }, [])).toBeNull();
  });

  it("en una pasarela generada por raidgen el melee sube por su escalera hasta el jugador", () => {
    let boxes: ClimbBox[] = [], target: { x: number; y: number; z: number } | null = null, start: { x: number; y: number; z: number } | null = null;
    outer: for (const t of RAID_THEMES) for (let s = 0; s < 16; s++) {
      const m = generateRaid(3000 + s * 41, { rooms: 6, difficulty: 2, theme: t.id, noRoomsets: true });
      const r = m.rooms.find((x) => x.covers.some((c) => c.kind === "platform") && x.covers.filter((c) => c.kind === "step").length >= 2);
      if (!r) continue;
      boxes = r.covers.filter(isSurface).map((c) => ({ minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2, top: topOf(c) }));
      const pl = r.covers.find((c) => c.kind === "platform")!;
      const low = r.covers.filter((c) => c.kind === "step").reduce((a, b) => (topOf(a) <= topOf(b) ? a : b));
      target = { x: pl.x, y: topOf(pl), z: pl.z };
      const dx = low.x - pl.x, dz = low.z - pl.z, l = Math.hypot(dx, dz) || 1;
      start = { x: low.x + (dx / l) * 2.2, y: 0, z: low.z + (dz / l) * 2.2 };
      if (start.x < r.cx - r.w / 2 || start.x > r.cx + r.w / 2 || start.z < r.cz - r.d / 2 || start.z > r.cz + r.d / 2) start = null;
      if (start) break outer;
    }
    expect(target).not.toBeNull(); expect(start).not.toBeNull(); expect(boxes.length).toBeGreaterThan(4);
    const end = walk(start!, target!, boxes);
    expect(Math.abs(end.y - target!.y)).toBeLessThanOrEqual(MELEE_MAX_DY);
    expect(meleeReach(Math.hypot(end.x - target!.x, end.z - target!.z), target!.y - end.y, 1.6)).toBe(true);
  });
});
