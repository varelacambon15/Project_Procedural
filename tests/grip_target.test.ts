// La mano de apoyo en el segmento usa una sola cuenta en gun.ts, el anclaje `front` del ensamblador y gripcheck:
// recorte dentro del guardamanos (4 cm por detrás / 7,5 por delante) y tope de alcance desde la empuñadura.
import { describe, expect, it } from "vitest";
import { sampleSupportSegment, supportTargetAt, type SupportSegment } from "../src/weapons/grip";

const seg = (x0: number, x1: number): SupportSegment => {
  const mk = (t: number) => {
    const x = x0 + (x1 - x0) * t;
    return { t, center: [x, 0, 0] as [number, number, number], bottom: -0.02 - 0.01 * t, top: 0.02 - 0.01 * t, width: 0.03, height: 0.04 };
  };
  const fine = Array.from({ length: 9 }, (_, i) => mk(i / 8));
  return { start: [x0, -0.02, 0], end: [x1, -0.03, 0], boreY: 0.02, samples: [0, 2, 4, 6, 8].map((i) => ({ ...fine[i], t: i / 8 })), fine };
};

describe("punto de apoyo sobre el segmento (gun.ts y gripcheck)", () => {
  it("respeta el tramo útil del guardamanos (4 cm detrás, 7,5 cm delante)", () => {
    const s = seg(0.1, 0.4);
    expect(supportTargetAt(s, 0.1, "rifle", 0)[0]).toBeCloseTo(0.14, 6);
    expect(supportTargetAt(s, 0.1, "rifle", 0)[1]).toBeCloseTo(-0.02 - 0.01 * (0.04 / 0.3), 6);
    expect(supportTargetAt(s, 0.1, "rifle", 1)[0]).toBeCloseTo(0.325, 6);
    expect(supportTargetAt(s, 0.1, "rifle", 0.5)[0]).toBeCloseTo(0.25, 6);
  });

  it("aplica el tope de alcance por clase: 24 cm normal, 30 lmg y 45 en agarre libre", () => {
    const s = seg(0.16, 0.65);
    // Francotirador a t=0.7: el punto crudo (0.503) queda lejos; el recorte lo deja en el inicio útil (0.20).
    expect(supportTargetAt(s, -0.2, "sniper", 0.7)[0]).toBeCloseTo(0.2, 6);
    const l = seg(0.05, 0.6);
    expect(supportTargetAt(l, -0.25, "lmg", 0.5)[0]).toBeCloseTo(0.09, 6); // -0.25 + 0.30 queda detrás del inicio útil (0.05 + 0.04)
    expect(supportTargetAt(l, -0.25, "lmg", 0.5, true)[0]).toBeCloseTo(0.2, 6); // -0.25 + 0.45, aún bajo x1-0.075
    expect(supportTargetAt(l, -0.4, "rifle", 0.5, true)[0]).toBeCloseTo(0.09, 6); // el tope nunca deja el punto detrás del inicio útil
  });

  it("interpola con la tabla densa (`fine`) igual que sampleSupportSegment", () => {
    const s = seg(0, 1);
    const at = supportTargetAt(s, 0.7, "rifle", 0.37); // tramo útil: [0.04, 0.925], t crudo 0.37 dentro
    expect(at).toEqual(sampleSupportSegment(s, 0.37).at);
  });
});
