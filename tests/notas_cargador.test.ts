// Encargo «notas-bugs», punto 5: el cargador no puede atravesar el guardamonte ni la empuñadura en NINGUNA
// plataforma de arma larga (el jugador lo vio en supervivencia: «el cargador atraviesa el handgrip del gatillo»,
// «mal cargador, mal posicionado»). Se comprueba sobre el perfil 2D que dibuja la malla (`longPolys`):
// arquetipos × eras, la mutación de alimentación y la de longitud de cajón, con holgura mínima de 2 mm.
import { describe, expect, it } from "vitest";
import { LONG_MUTATIONS, longArchDesign, longPolys, type LongDesign, type Pt } from "../src/weapons/longgen";
import { LEra, LFamily } from "../src/weapons/types";

type Poly = Pt[];

/** Distancia mínima (m) entre dos polígonos simples; 0 si se solapan o uno contiene al otro. */
function polyDist(a: Poly, b: Poly): number {
  const seg = (p: Pt, q: Pt) => ({ x0: p[0], y0: p[1], x1: q[0], y1: q[1] });
  /** Distancia de un punto a un segmento (proyección recortada al segmento, no a la línea infinita). */
  const ptSeg = (px: number, py: number, s: { x0: number; y0: number; x1: number; y1: number }) => {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l = dx * dx + dy * dy;
    const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((px - s.x0) * dx + (py - s.y0) * dy) / l));
    return Math.hypot(px - (s.x0 + dx * t), py - (s.y0 + dy * t));
  };
  const distSeg = (s: { x0: number; y0: number; x1: number; y1: number }, t: { x0: number; y0: number; x1: number; y1: number }) => {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, ex = t.x1 - t.x0, ey = t.y1 - t.y0;
    const den = dx * ey - dy * ex;
    if (den !== 0) { // intersección de las líneas infinitas
      const u = ((t.x0 - s.x0) * ey - (t.y0 - s.y0) * ex) / den, v = ((t.x0 - s.x0) * dy - (t.y0 - s.y0) * dx) / den;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return 0; // se cruzan: solape
    }
    return Math.min(ptSeg(s.x0, s.y0, t), ptSeg(s.x1, s.y1, t), ptSeg(t.x0, t.y0, s), ptSeg(t.x1, t.y1, s));
  };
  let best = Infinity;
  for (let i = 0; i < a.length; i++) { const s = seg(a[i], a[(i + 1) % a.length]);
    for (let j = 0; j < b.length; j++) { const d = distSeg(s, seg(b[j], b[(j + 1) % b.length])); if (d < best) best = d; if (best === 0) return 0; } }
  const inside = (p: Poly, q: Pt) => { let c = false; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { if ((p[i][1] > q[1]) !== (p[k][1] > q[1]) && q[0] < ((p[k][0] - p[i][0]) * (q[1] - p[i][1])) / (p[k][1] - p[i][1]) + p[i][0]) c = !c; } return c; };
  for (const p of a) if (inside(b, p)) return 0;
  for (const q of b) if (inside(a, q)) return 0;
  return best;
}

const HOLGURA = 0.002; // 2 mm: ni atraviesa ni «pegado» (la nota habla de cargador pegado al guardamonte)

/** Piezas que el cargador no puede tocar: guardamonte y empuñaduras (la de gatillo y la delantera). */
function clearanceMag(d: LongDesign): number {
  const ps = longPolys(d);
  const mags = ps.filter((p) => p.role === "mag"), blockers = ps.filter((p) => p.role === "guard" || p.role === "grip");
  let worst = Infinity;
  for (const m of mags) for (const b of blockers) { const c = polyDist(m.poly, b.poly); if (c < worst) worst = c; }
  return worst;
}

const FAMILIES: LFamily[] = ["lmg", "shotgun", "bullpup"];
const ERAS: LEra[] = ["classic", "modern", "rustic", "scifi"];

describe("cargador sin solapes (notas-bugs punto 5)", () => {
  it("todo arquetipo × era deja holgura entre el cargador y el guardamonte/empuñadura", () => {
    const bad: string[] = [];
    for (const f of FAMILIES) for (const arch of ["shell", "bhandle", "bcarbine", "compact", "bdmr", "slabpup", "belt", "ldrum", "light", "topmag", "jacket", "heavyslab", "pump", "semi", "double", "coach", "sdrum", "sbox"]) {
      const d = longArchDesign(arch, "modern");
      if (d.family !== f) continue;
      for (const era of ERAS) {
        const dd = longArchDesign(arch, era);
        if (clearanceMag(dd) < HOLGURA) bad.push(`${arch}/${era}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("la mutación de alimentación mantiene la holgura en todas las variantes", () => {
    const feed = LONG_MUTATIONS.find((m) => m.id === "feed")!;
    const bad: string[] = [];
    for (const arch of ["belt", "ldrum", "light", "topmag", "jacket", "heavyslab", "pump", "semi", "sdrum", "sbox"]) {
      for (let s = 0; s < 60; s++) {
        const d = longArchDesign(arch, "modern");
        const r = () => (s * 9301 + 49297) % 233280 / 233280; // pseudo-aleatorio determinista
        feed.run(d, r, 1);
        if (clearanceMag(d) < HOLGURA) { bad.push(`${arch} seed${s} feed=${d.feed.kind}`); break; }
      }
    }
    expect(bad).toEqual([]);
  });

  it("acortar el cajón (recv-len) no vuelve a solapar el cargador", () => {
    const recv = LONG_MUTATIONS.find((m) => m.id === "recv-len")!;
    const bad: string[] = [];
    for (const arch of ["belt", "ldrum", "light", "heavyslab", "sdrum", "sbox"]) {
      const d = longArchDesign(arch, "modern");
      const r = () => 0.1; // escala mínima (0.85): el caso que más acerca cargador y empuñadura
      recv.run(d, r, 1);
      if (clearanceMag(d) < HOLGURA) bad.push(arch);
    }
    expect(bad).toEqual([]);
  });
});
