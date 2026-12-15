// Feedback de daño recibido (15/12): ángulo relativo, fusión de golpes, desvanecido sin destellos,
// umbral de viñeta, panorámica y tope del empujón de cámara. Solo lógica pura (sin DOM ni audio).
import { describe, expect, it } from "vitest";
import { HITFX, arcAlpha, arcStrength, camKick, lowHpLevel, lostSegment, panFor, pushArc, relativeBearing, wrapAngle, type HitArc } from "../src/game/hitfx";

const PI = Math.PI;

describe("ángulo relativo del atacante (hacia dónde mira la cámara)", () => {
  it("con yaw 0: delante 0, derecha +90°, izquierda −90°, detrás ±180°", () => {
    expect(relativeBearing(0, 0, 0, 0, -5)).toBeCloseTo(0);
    expect(relativeBearing(0, 0, 0, 5, 0)).toBeCloseTo(PI / 2);
    expect(relativeBearing(0, 0, 0, -5, 0)).toBeCloseTo(-PI / 2);
    expect(Math.abs(relativeBearing(0, 0, 0, 0, 5))).toBeCloseTo(PI);
  });
  it("respeta el giro de la cámara", () => {
    // yaw +π/2 mira hacia −X: lo que está a −X está delante y lo que está a −Z sale a la derecha
    expect(relativeBearing(0, 0, PI / 2, -5, 0)).toBeCloseTo(0);
    expect(relativeBearing(0, 0, PI / 2, 0, -5)).toBeCloseTo(PI / 2);
    // El mismo punto cambia de bando según la orientación
    expect(relativeBearing(0, 0, -PI / 2, 0, -5)).toBeCloseTo(-PI / 2);
  });
  it("no depende de la posición de la cámara, solo del vector hacia el atacante", () => {
    expect(relativeBearing(10, 4, PI / 3, 10, -6)).toBeCloseTo(relativeBearing(0, 0, PI / 3, 0, -10));
  });
  it("envuelve a (−π, π]: más de media vuelta no produce ángulos fuera de rango", () => {
    for (const raw of [3 * PI, -7.4, PI + 0.01, -(PI + 0.01), 11.3]) {
      const w = wrapAngle(raw);
      expect(w).toBeGreaterThan(-PI - 1e-9);
      expect(w).toBeLessThanOrEqual(PI + 1e-9);
      expect(Math.abs(wrapAngle(w) - w)).toBeLessThan(1e-9);
    }
    expect(wrapAngle(4.5 * PI)).toBeCloseTo(PI / 2);
  });
});

describe("fusión de varios golpes", () => {
  it("dos golpes del mismo lado comparten cuña más intensa y el desvanecido se reinicia", () => {
    const arcs: HitArc[] = [];
    pushArc(arcs, 0, 0.4);
    for (const a of arcs) a.age = 0.5;
    pushArc(arcs, 0.3, 0.5); // dentro de la ventana de 0,42 rad
    expect(arcs.length).toBe(1);
    expect(arcs[0].age).toBe(0);
    expect(arcs[0].strength).toBeGreaterThan(0.6);
    expect(arcs[0].strength).toBeLessThanOrEqual(1);
    // La cuña se queda entre los dos ángulos, no salta al último
    expect(Math.abs(arcs[0].bearing)).toBeLessThan(0.3);
  });
  it("el frente y la espalda son cuñas distintas", () => {
    const arcs: HitArc[] = [];
    pushArc(arcs, 0, 0.5);
    pushArc(arcs, PI, 0.5);
    expect(arcs.length).toBe(2);
  });
  it("varios a la vez, pero con tope: se desaloja la más desvanecida", () => {
    const arcs: HitArc[] = [];
    for (let i = 0; i < HITFX.maxArcs + 3; i++) pushArc(arcs, (i * 2 * PI) / (HITFX.maxArcs + 3), 0.9);
    expect(arcs.length).toBe(HITFX.maxArcs);
  });
});

describe("desvanecido ~0,8 s sin destellos", () => {
  it("entra suave (no nace a tope), cae de forma monótona y muere a 0 al acabar la duración", () => {
    const a: HitArc = { bearing: 0, strength: 1, age: 0 };
    expect(arcAlpha(a)).toBe(0); // justo en el impacto todavía no se ve: sin chispazo
    a.age = HITFX.fadeAttack;
    expect(arcAlpha(a)).toBeCloseTo(1);
    a.age = 0.3; const early = arcAlpha(a);
    a.age = 0.5; const late = arcAlpha(a);
    expect(late).toBeLessThan(early);
    expect(early).toBeGreaterThan(0); expect(late).toBeGreaterThan(0);
    a.age = HITFX.fadeDur; expect(arcAlpha(a)).toBe(0);
    a.age = HITFX.fadeDur + 0.9; expect(arcAlpha(a)).toBe(0);
  });
  it("la intensidad sigue al daño: un roce apenas se ve y un golpe fuerte llena la cuña", () => {
    expect(arcStrength(2, 100)).toBeLessThan(0.45);
    expect(arcStrength(18, 100)).toBeCloseTo(1);
    expect(arcStrength(60, 100)).toBe(1); // con tope
    expect(arcStrength(-5, 100)).toBeGreaterThan(0); // (no negativo)
  });
});

describe("umbral de viñeta de vida baja", () => {
  it("nada de viñeta con vida ≥ 30 % y rampa continua por debajo (sin parpadeo)", () => {
    expect(lowHpLevel(1)).toBe(0);
    expect(lowHpLevel(0.45)).toBe(0);
    expect(lowHpLevel(HITFX.hpThreshold)).toBe(0);
    expect(lowHpLevel(0.29)).toBeGreaterThan(0);
    expect(lowHpLevel(0.15)).toBeCloseTo(0.5);
    expect(lowHpLevel(0)).toBeCloseTo(1);
    expect(lowHpLevel(-2)).toBeCloseTo(1); // (fuera de rango no revienta)
    let prev = -1;
    for (let f = HITFX.hpThreshold; f >= 0; f -= 0.01) { const v = lowHpLevel(f); expect(v).toBeGreaterThanOrEqual(prev); prev = v; }
  });
});

describe("empujón de cámara y panorámica", () => {
  it("proporcional al daño y con tope pequeño (< 1°)", () => {
    expect(camKick(0, 100)).toBe(0);
    expect(camKick(-4, 100)).toBe(0);
    expect(camKick(9, 100)).toBeLessThan(0.004);
    expect(camKick(18, 100)).toBeLessThan(HITFX.kickRad);
    expect(camKick(500, 100)).toBe(HITFX.kickRad); // tope duro
    expect(HITFX.kickRad * (180 / PI)).toBeLessThan(1);
  });
  it("pan: golpe a la derecha suena a la derecha, frente y espalda al centro", () => {
    expect(panFor(0)).toBeCloseTo(0);
    expect(panFor(PI / 2)).toBeCloseTo(1);
    expect(panFor(-PI / 2)).toBeCloseTo(-1);
    expect(panFor(PI)).toBeCloseTo(0, 4);
  });
});

describe("segmento perdido de la vida", () => {
  it("solo hay fantasma cuando la vida baja de verdad", () => {
    const s = lostSegment(0.5, 0.4);
    expect(s).not.toBeNull();
    expect(s!.x).toBeCloseTo(0.4); expect(s!.w).toBeCloseTo(0.1); // (flotante: no pedir igualdad exacta)
    expect(lostSegment(0.5, 0.5)).toBeNull();
    expect(lostSegment(0.4, 0.6)).toBeNull(); // curarse no deja segmento
    expect(lostSegment(0.5, 0.4995)).toBeNull(); // pérdida ínfima: nada
    expect(lostSegment(1, 0)).toEqual({ x: 0, w: 1 });
  });
});
