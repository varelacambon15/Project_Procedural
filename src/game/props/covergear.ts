// Coberturas de sala (cajas, barreras y armarios que se usan de parapeto): herrajes que convierten el bloque en un objeto
// construido. El cuerpo con colisión lo pone el tema con su medida exacta; esto son piezas SIN colisión que sobresalen 5 cm
// como mucho, así que no cambian ni el paso, ni la altura de parapeto, ni por dónde pasan las balas.
import type { PropPart, PropRole } from "./catalog";

export type CoverStyle = "crate" | "tech" | "stone" | "ingot" | "planter" | "archive";
/** Qué se construye en cada tema (caja y barrera). */
export const COVER_STYLE: Record<string, { crate: CoverStyle; barrier: CoverStyle }> = {
  datacore: { crate: "tech", barrier: "tech" }, foundry: { crate: "ingot", barrier: "stone" }, labyrinth: { crate: "crate", barrier: "stone" }, arena: { crate: "crate", barrier: "stone" },
  biolab: { crate: "planter", barrier: "planter" }, archive: { crate: "archive", barrier: "archive" }, reactor: { crate: "crate", barrier: "stone" }, skyline: { crate: "tech", barrier: "stone" }, citadel: { crate: "tech", barrier: "tech" },
};
export const COVER_OUT = 0.05;

/** Herrajes de una cobertura de `w`×`h`×`d` apoyada en y = 0 y centrada en el origen. */
export function coverGear(style: CoverStyle, w: number, h: number, d: number, seed: number): PropPart[] {
  const out = build(style, w, h, d, seed);
  // (en las coberturas grandes los paños van sin chaflán: de 44 a 12 triángulos por pieza y el conjunto, bajo 3.000)
  if (out.length > 170) return out.filter((p) => !(p.role === "steel" && (p.h ?? 1) < 0.03 && Math.max(p.w ?? 0, p.d ?? 0) < 0.04)).map((p) => ({ ...p, c: 0 })); // (y sin tornillos)
  return out.length > 60 ? out.map((p) => ((p.w ?? 0) < Math.max(w, d) ? { ...p, c: 0 } : p)) : out;
}
function build(style: CoverStyle, w: number, h: number, d: number, seed: number): PropPart[] {
  const out: PropPart[] = [], r = (k: number) => Math.abs((Math.sin(seed * 12.9 + k * 78.2) * 43758.5) % 1);
  const B = (role: PropRole, bw: number, bh: number, bd: number, x: number, y: number, z: number, c?: number) => { if (bw > 0.004 && bh > 0.004 && bd > 0.004) out.push({ shape: "box", role, w: bw, h: bh, d: bd, x, y, z, c }); };
  /** Pieza en una de las cuatro caras: `a` a lo largo, `y` altura, `la`×`lh`, `t` = lo que sobresale. */
  const F = (face: number, role: PropRole, a: number, y: number, la: number, lh: number, t: number, c = 0) => {
    const s = face % 2 ? -1 : 1, alongX = face < 2, off = (alongX ? d : w) / 2 + t / 2 - 0.004;
    if (alongX) B(role, la, lh, t + 0.008, a, y, s * off, c); else B(role, t + 0.008, lh, la, s * off, y, a, c);
  };
  const len = (f: number) => (f < 2 ? w : d);
  const bolt = (f: number, a: number, y: number) => F(f, "steel", a, y, 0.028, 0.028, 0.03);
  const faces = [0, 1, 2, 3];
  const corners = (role: PropRole, s: number, t: number, y0 = 0, y1 = h) => { for (const x of [-1, 1]) for (const z of [-1, 1]) B(role, s, y1 - y0, s, x * (w / 2 - s / 2 + t), (y0 + y1) / 2, z * (d / 2 - s / 2 + t), 0.008); };

  if (style === "stone") { // hormigón prefabricado: base ancha, junta, asas de izado, desconchones con ferralla y franja de aviso
    B("concrete", w + 0.09, Math.min(0.22, h * 0.25), d + 0.09, 0, Math.min(0.11, h * 0.125), 0, 0.03); B("concrete", w + 0.05, 0.09, d + 0.05, 0, h - 0.045, 0, 0.022);
    for (const f of faces) { const L = len(f); if (L < 0.7) continue; for (let a = -L / 2 + 0.16; a < L / 2 - 0.1; a += 0.24) F(f, Math.round((a + L / 2) / 0.24) % 2 ? "dark" : "yellow", a, h * 0.72, 0.2, 0.1, 0.006); for (const a of [-L / 2 + 0.1, L / 2 - 0.1]) F(f, "steel", a, h * 0.42, 0.07, 0.2, 0.012); const a = (r(f) - 0.5) * L * 0.6; F(f, "rust", a, h * 0.36, 0.16, 0.012, 0.02); F(f, "rust", a + 0.03, h * 0.3, 0.12, 0.012, 0.02); }
    return out;
  }
  if (style === "planter") { // bancal de cultivo: cajón de tablas con pletinas, tubo de riego y goteros, etiquetas
    for (const f of faces) { const L = len(f), n = Math.max(2, Math.round(h / 0.24)); for (let i = 0; i < n; i++) F(f, "wood", 0, (h - 0.1) * ((i + 0.5) / n), L - 0.08, (h - 0.1) / n - 0.022, 0.018, 0.006); for (let a = -L / 2 + 0.5; a < L / 2 - 0.3; a += 0.95) { F(f, "steel", a, h * 0.46, 0.05, h * 0.86, 0.03); bolt(f, a, h * 0.2); bolt(f, a, h * 0.7); } if (L > 1) F(f, "paper", (r(f) - 0.5) * L * 0.5, h * 0.66, 0.17, 0.1, 0.026); }
    corners("steel", 0.09, 0.03); const alongX = w >= d, L = (alongX ? w : d) - 0.3;
    out.push({ shape: "cyl", role: "dark", r: 0.018, h: L, x: alongX ? 0 : w / 2 - 0.12, y: h + 0.02, z: alongX ? d / 2 - 0.12 : 0, rot: alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0] });
    return out;
  }
  if (style === "archive") { // cajonera de madera: cajones con tirador y tarjetero en las caras largas, zócalo y tapa moldurada
    B("wood", w + 0.05, 0.1, d + 0.05, 0, 0.05, 0, 0.012); B("wood", w + 0.09, 0.045, d + 0.09, 0, h - 0.022, 0, 0.014);
    for (const f of faces) { const L = len(f), long = L >= Math.max(w, d) - 0.01, cols = long ? Math.max(1, Math.round(L / 0.55)) : 1, rows = Math.max(1, Math.min(5, Math.round((h - 0.2) / 0.26))), cw = (L - 0.08) / cols, rh = (h - 0.2) / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const a = -L / 2 + 0.04 + cw * (i + 0.5), y = 0.13 + rh * (j + 0.5); if (!long && j) continue; if (!long) { F(f, "wood", 0, h / 2, L - 0.2, h - 0.34, 0.016, 0.008); continue; } F(f, "wood", a, y, cw - 0.03, rh - 0.03, 0.018, 0.007); F(f, "steel", a, y - 0.02, 0.1, 0.018, 0.04); F(f, "paper", a, y + 0.055, 0.1, 0.045, 0.022); } }
    return out;
  }
  // Familias metálicas: zócalo, perfil superior y cantoneras; en medio, lo propio de cada una
  B("dark", w + 0.05, 0.1, d + 0.05, 0, 0.05, 0, 0.012); B("steel", w + 0.06, 0.05, d + 0.06, 0, h - 0.025, 0, 0.012); corners("steel", 0.08, 0.025, 0.1, h - 0.05);
  if (style === "ingot") { // cajón de fundición: nervios de colada, orejetas de grúa y chapa de colada
    for (const f of faces) { const L = len(f); for (let a = -L / 2 + 0.35; a <= L / 2 - 0.3; a += 0.45) F(f, "rust", a, h * 0.5, 0.07, h - 0.24, 0.03, 0.01); F(f, "rust", 0, h * 0.62, L - 0.2, 0.06, 0.036); if (L > 1) { F(f, "paper", (r(f) - 0.5) * L * 0.4, h * 0.34, 0.22, 0.11, 0.034); for (const s of [-1, 1]) F(f, "steel", s * (L / 2 - 0.22), h * 0.8, 0.12, 0.12, 0.045); } }
    return out;
  }
  for (const f of faces) {
    const L = len(f); if (L < 0.5) continue; const n = Math.max(1, Math.round(L / 0.95)), pw = (L - 0.2) / n;
    for (let i = 0; i < n; i++) {
      const a = -L / 2 + 0.1 + pw * (i + 0.5), k = Math.floor(r(f * 7 + i) * 3), y = h * 0.5, ph = h - 0.32;
      F(f, style === "tech" ? "dark" : "metal", a, y, pw - 0.08, ph, 0.014, 0.005); for (const x of [-1, 1]) for (const v of [-1, 1]) bolt(f, a + x * (pw / 2 - 0.075), y + v * (ph / 2 - 0.035));
      if (style === "tech") { // registro con rejilla, panel de conexiones o tapa con asa
        if (k === 0) for (let q = 0; q < 6; q++) F(f, "steel", a, y - ph * 0.3 + q * ph * 0.12, pw * 0.6, 0.016, 0.026); else if (k === 1) { for (let q = 0; q < 8; q++) F(f, "rubber", a - pw * 0.26 + (q % 4) * pw * 0.13, y + (q < 4 ? 0.06 : -0.04), 0.055, 0.05, 0.024); F(f, "accent", a + pw * 0.3, y + 0.06, 0.025, 0.025, 0.024); F(f, "warm", a + pw * 0.3, y - 0.01, 0.025, 0.025, 0.024); } else { F(f, "steel", a, y, 0.2, 0.03, 0.045); F(f, "paper", a, y + ph * 0.28, 0.16, 0.08, 0.018); }
      } else { // caja de transporte: refuerzos, cierres, asa abatible y etiqueta
        F(f, "steel", a, y, 0.06, ph, 0.022); if (k) { F(f, "dark", a + pw * 0.24, y - 0.02, 0.2, 0.1, 0.02); F(f, "steel", a + pw * 0.24, y + 0.01, 0.16, 0.025, 0.045); } F(f, "paper", a - pw * 0.24, y + ph * 0.18, 0.18, 0.12, 0.018); if (k === 2) F(f, "yellow", a - pw * 0.24, y - ph * 0.22, 0.18, 0.04, 0.018);
      }
    }
    if (L > 1) for (const s of [-1, 1]) F(f, "steel", s * L * 0.28, h - 0.09, 0.06, 0.12, 0.045, 0.006);
  }
  return out;
}

/** Mata de cultivo (origen en la base): tallo y hojas en espiral. `k` = altura en metros. */
export function sprout(seed: number, k = 0.5): PropPart[] {
  const n = 9 + (seed % 3), out: PropPart[] = [{ shape: "cyl", role: "wood", r: 0.012, h: k * 0.8, x: 0, y: k * 0.4, z: 0 }];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + seed, t = i / n; out.push({ shape: "leaf", role: seed % 5 === 4 ? "wilt" : "green", w: 0.12 + (i % 2) * 0.03, h: k * (0.62 - t * 0.25), k: 0.4 + (1 - t) * 0.5, x: 0, y: k * (0.12 + t * 0.68), z: 0, rot: [0, a, 0] }); }
  return out;
}
