import { describe, expect, it } from "vitest";
import {
  AMMO_AMBER, AMMO_RED, FLANK_ANGLE, FLANK_TIME, HEART_CONE, HEART_PULSE, HEART_RANGE, HEART_STILL,
  MARK_ACQUIRE, MARK_HOLD, INFO_MODULES, FlankAlert, HeartbeatSensor, TargetMarker,
  ammoLevel, isInfoModule, relAngleDeg,
} from "../src/weapons/infomodules";
import { MODULES } from "../src/weapons/modules";

const target = (id: string, x: number, z: number, alive = true) => ({ id, x, z, alive });

describe("módulos de información (83d-B)", () => {
  it("los cuatro módulos existen en el catálogo interno y no cambian estadísticas", () => {
    expect(INFO_MODULES).toEqual(["mod-heartbeat", "mod-targetmark", "mod-ammogauge", "mod-flankalert"]);
    for (const id of INFO_MODULES) {
      const m = MODULES.find((x) => x.id === id);
      expect(m, id).toBeDefined();
      expect(m!.mods).toEqual({});
      expect(m!.info).toBe(true);
    }
    expect(isInfoModule("mod-heartbeat")).toBe(true);
    expect(isInfoModule("pa-killcounter")).toBe(false);
    expect(isInfoModule(null)).toBe(false);
  });
});

describe("ángulos relativos", () => {
  it("0 delante, ±90 a los lados, ±180 detrás (positivo = derecha)", () => {
    expect(relAngleDeg(0, 0, 0, -1, 0, -10)).toBeCloseTo(0); // delante
    expect(relAngleDeg(0, 0, 0, -1, 10, 0)).toBeCloseTo(90); // derecha mirando -Z es +X
    expect(relAngleDeg(0, 0, 0, -1, -10, 0)).toBeCloseTo(-90); // izquierda
    expect(relAngleDeg(0, 0, 0, -1, 0, 10)).toBeCloseTo(180); // detrás
    expect(relAngleDeg(0, 0, 1, 0, 0, 10)).toBeCloseTo(90); // mirando +X, la derecha es +Z
  });
});

describe("sensor de latidos", () => {
  const beat = (h: HeartbeatSensor, now: number, targets = []) =>
    h.update(now, 1 / 60, 0, 0, 0, -1, targets as never);

  it("marca enemigos vivos a 25 m en el cono de 120° y no fuera de él", () => {
    const h = new HeartbeatSensor();
    const edgeX = Math.sin(Math.PI / 3) * 12, edgeZ = -Math.cos(Math.PI / 3) * 12; // 60° justo en el borde
    const blips = beat(h, 1, [
      target("a", 0, -10), // delante a 10 m → sí
      target("b", 0, -24.9), // al borde del alcance → sí
      target("c", 0, -25.1), // fuera de alcance → no
      target("d", 10, 0), // 90° a la derecha (fuera del cono) → no
      target("e", edgeX, edgeZ), // 60° exactos → sí
      target("f", edgeX + 0.5, edgeZ), // algo más abiertos que el borde → no
    ]);
    const ids = blips.map((b) => b.id).sort();
    expect(ids).toEqual(["a", "b", "e"]);
    expect(Math.abs(relAngleDeg(0, 0, 0, -1, edgeX, edgeZ))).toBeCloseTo(60);
    expect(HEART_CONE).toBe(120);
    expect(HEART_RANGE).toBe(25);
  });

  it("a 60 fps sigue viendo al que camina y pierde al que se para 2 s", () => {
    const h = new HeartbeatSensor();
    let ids: string[] = [];
    for (let f = 0; f < 60 * 6; f++) ids = h.update(f / 60, 1 / 60, 0, 0, 0, -1, [target("anda", (f / 60) * 1.2, -15), target("quieto", 0, -10)]).map((b) => b.id);
    expect(ids).toEqual(["anda"]);
  });

  it("no marca a los muertos y limpia su registro", () => {
    const h = new HeartbeatSensor();
    expect(beat(h, 1, [target("a", 0, -5, false)])).toEqual([]);
    expect(beat(h, 1 + HEART_PULSE, [target("a", 0, -5, true)]).map((b) => b.id)).toEqual(["a"]);
    expect(beat(h, 1 + HEART_PULSE * 2, [target("a", 0, -5, false)])).toEqual([]);
    expect(beat(h, 1 + HEART_PULSE * 3, [target("a", 0, -5, true)]).map((b) => b.id)).toEqual(["a"]); // (registro limpiado: vuelve sin memoria de quietud)
  });

  it("los quietos 2 s se apagan; al moverse vuelven", () => {
    const h = new HeartbeatSensor();
    const dt = 0.5; // (muestreo grueso: nada depende de la finura del fotograma)
    let now = 0;
    expect(h.update(now, dt, 0, 0, 0, -1, [target("a", 0, -5)]).length).toBe(1); // (pulso inicial)
    now += HEART_PULSE;
    for (let i = 0; i <= Math.ceil(HEART_STILL / dt); i++) { h.update(now, dt, 0, 0, 0, -1, [target("a", 0, -5)]); now += dt; }
    // (siguiente pulso: lleva quieto ≥2 s → fuera)
    now += HEART_PULSE - (now % HEART_PULSE);
    expect(h.update(now, dt, 0, 0, 0, -1, [target("a", 0, -5)]).length).toBe(0);
    // (se mueve de verdad: vuelve a marcarse en el pulso siguiente)
    now += HEART_PULSE;
    h.update(now, dt, 0, 0, 0, -1, [target("a", 0, -3)]);
    now += HEART_PULSE;
    expect(h.update(now, dt, 0, 0, 0, -1, [target("a", 0, -3)]).length).toBe(1);
  });

  it("los blips quedan congelados entre pulsos (late cada 1,5 s) y phase recorre 0..1", () => {
    const h = new HeartbeatSensor();
    expect(beat(h, 10, [target("a", 0, -5)]).length).toBe(1);
    // (un enemigo nuevo que aparece entre pulsos no se ve hasta el próximo latido)
    expect(beat(h, 10.5, [target("a", 0, -5), target("b", 3, -5)]).map((b) => b.id)).toEqual(["a"]);
    const blips = beat(h, 11.5, [target("a", 0, -5), target("b", 3, -5)]);
    expect(blips.map((b) => b.id).sort()).toEqual(["a", "b"]);
    expect(blips.find((b) => b.id === "a")!.dist).toBeCloseTo(5);
    expect(h.phase(11.5)).toBeCloseTo(0); // (el pulso acaba de ocurrir)
    expect(h.phase(11.5 + HEART_PULSE / 2)).toBeCloseTo(0.5);
    expect(h.phase(11.5 + HEART_PULSE)).toBeCloseTo(1);
  });
});

describe("marcador de objetivo", () => {
  it("necesita 0,6 s de mira seguidos y después marca 4 s", () => {
    const tm = new TargetMarker();
    let st = tm.update(MARK_ACQUIRE - 0.05, "a");
    expect(st.locked).toBe(false);
    expect(st.progress).toBeCloseTo((MARK_ACQUIRE - 0.05) / MARK_ACQUIRE);
    st = tm.update(0.06, "a");
    expect(st.locked).toBe(true);
    expect(st.id).toBe("a");
    expect(st.left).toBeCloseTo(MARK_HOLD);
  });

  it("la marca cuenta atrás al apartar la mira y expira", () => {
    const tm = new TargetMarker();
    tm.update(MARK_ACQUIRE, "a");
    const st = tm.update(MARK_HOLD + 0.1, null);
    expect(st.locked).toBe(false);
    expect(st.id).toBe(null);
  });

  it("mirándole sigue marcado sin gastar la cuenta atrás", () => {
    const tm = new TargetMarker();
    tm.update(MARK_ACQUIRE, "a");
    const st = tm.update(MARK_HOLD + 0.2, "a");
    expect(st.locked).toBe(true);
    expect(st.left).toBeCloseTo(MARK_HOLD);
  });

  it("cambiar de objetivo reinicia la adquisición", () => {
    const tm = new TargetMarker();
    tm.update(MARK_ACQUIRE - 0.1, "a");
    const st = tm.update(0.01, "b");
    expect(st.locked).toBe(false);
    expect(st.progress).toBeLessThan(0.1);
  });

  it("el progreso sin enemigo bajo la mira se gasta rápido (no se borra de golpe)", () => {
    const tm = new TargetMarker();
    tm.update(0.3, "a");
    // (un instante sin rayo solo gasta el triple de lo que dura: los parpadeos del rayo no reinician)
    expect(tm.update(0.02, null).progress).toBe(0); // (sin enemigo no hay barra)
    expect(tm.update(0.01, "a").progress).toBeGreaterThan(0.3); // (al volver, sigue donde estaba)
    // (apartar la mira de verdad lo gasta entero y empieza de cero)
    expect(tm.update(0.3, null).progress).toBe(0);
    expect(tm.update(0.01, "a").progress).toBeLessThan(0.05);
  });
});

describe("indicador digital de munición", () => {
  it("ámbar al 30 % o menos y rojo al 10 % o menos", () => {
    expect(AMMO_AMBER).toBeCloseTo(0.3);
    expect(AMMO_RED).toBeCloseTo(0.1);
    expect(ammoLevel(31, 100)).toBe("ok");
    expect(ammoLevel(30, 100)).toBe("amber");
    expect(ammoLevel(11, 100)).toBe("amber");
    expect(ammoLevel(10, 100)).toBe("red");
    expect(ammoLevel(1, 100)).toBe("red");
    expect(ammoLevel(0, 100)).toBe("red");
  });

  it("cargadores improbables no rompen (mag 0 o recarga en curso)", () => {
    expect(ammoLevel(0, 0)).toBe("ok");
    expect(ammoLevel(5, 0)).toBe("ok");
    expect(ammoLevel(3, 40)).toBe("red"); // 7,5 % → rojo
    expect(ammoLevel(9, 40)).toBe("amber"); // 22,5 % → ámbar
  });
});

describe("alerta de flanco", () => {
  it("salta fuera de ±70° del frente, con el lado correcto", () => {
    expect(FLANK_ANGLE).toBe(70);
    const f = new FlankAlert();
    expect(f.notify(69)).toBe(false);
    expect(f.notify(-69)).toBe(false);
    expect(f.notify(70)).toBe(false); // (el límite exacto cuenta como frente)
    expect(f.notify(70.5)).toBe(true);
    expect(f.update(0)?.side).toBe(1); // (atacante a la derecha → flecha derecha)
    expect(f.notify(-95)).toBe(true);
    expect(f.update(0)?.side).toBe(-1);
  });

  it("la flecha dura 1,5 s y se apaga sola", () => {
    const f = new FlankAlert();
    expect(f.update(0.5)).toBe(null); // sin alertas previas, nada
    f.notify(120);
    expect(f.update(FLANK_TIME - 0.1)?.left).toBeCloseTo(0.1);
    expect(f.update(0.2)).toBe(null);
  });

  it("un ataque de frente no interrumpe una alerta en curso", () => {
    const f = new FlankAlert();
    f.notify(90);
    expect(f.notify(0)).toBe(false);
    expect(f.update(0)?.k).toBeCloseTo(1);
  });
});
