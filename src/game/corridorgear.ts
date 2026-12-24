// Herrajes de los pasillos (puro, sin three): lo que separa un bloque liso de una pieza construida. Zócalos, cantoneras,
// abrazaderas, costillas, rejillas, cajas de registro con su tubo, bandeja de cables y suelo antideslizante. Son cajas
// finas sin colisión que sobresalen como mucho 6 cm: ni estrechan el paso ni paran balas, y usan materiales que el mapa
// ya tiene, así que `mergeStatic` las funde con lo demás.
import type { CorridorPiece, LegPlan } from "./corridorplan";

export type GearMat = "dark" | "steel" | "pipe" | "led";
/** Caja en ejes del tramo: u (absoluto), v (desde el eje del tramo), y = centro. */
export interface Gear { u: number; v: number; y: number; lu: number; lv: number; h: number; m: GearMat }

/** `top` = alto útil del pasillo (techo o pretil); `open` = sin techo. */
export function pieceGear(p: CorridorPiece, top: number, open: boolean, k = 0): Gear[] {
  const out: Gear[] = [], H = Math.min(p.h > 0 ? p.h : top, top - p.y);
  const G = (u: number, v: number, y: number, lu: number, lv: number, h: number, m: GearMat) => { if (lu > 0.01 && lv > 0.01 && h > 0.005) out.push({ u: p.u + u, v: p.v + v, y: p.y + y, lu, lv, h, m }); };
  if (p.m === "step") { // listones antideslizantes de lado a lado, cada 35 cm, y zócalo en los costados
    for (let u = -p.lu / 2 + 0.2; u < p.lu / 2 - 0.1; u += 0.35) G(u, 0, H + 0.005, 0.05, p.lv - 0.5, 0.012, "dark");
    return out;
  }
  if (!p.solid) return out;
  const { lu, lv } = p, tall = H > 1.8;
  G(0, 0, 0.08, lu + 0.08, lv + 0.08, 0.16, "dark"); // zócalo
  if (!tall) { // cobertura baja: marco superior, postes en las esquinas, chapa y tirador en las caras largas
    G(0, 0, H - 0.02, lu + 0.06, lv + 0.06, 0.07, "steel");
    for (const a of [-1, 1]) for (const b of [-1, 1]) G(a * (lu / 2 - 0.03), b * (lv / 2 - 0.03), H / 2, 0.1, 0.1, H - 0.1, "steel");
    const alongU = lu >= lv, L = alongU ? lu : lv, n = Math.max(1, Math.round(L / 1.1)), w = L / n;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const c = -L / 2 + w * (i + 0.5), f = s * ((alongU ? lv : lu) / 2 + 0.012), F = (l: number, y: number, h: number, t: number, m: GearMat, o = 0) => (alongU ? G(c + o, f, y, l, t, h, m) : G(f, c + o, y, t, l, h, m));
      F(w - 0.3, H * 0.52, H * 0.5, 0.03, "dark"); F(0.22, H * 0.62, 0.03, 0.08, "steel");
    }
    return out;
  }
  if (!open) { G(0, 0, H - 0.12, lu + 0.08, lv + 0.08, 0.24, "dark"); } // capitel contra el techo
  G(0, 0, 2.28 < H - 0.3 ? 2.28 : H - 0.06, lu + 0.06, lv + 0.06, 0.07, "steel"); // abrazadera
  if (Math.max(lu, lv) <= 1.6) { // columna o jamba: cantoneras, tubo que baja del techo y caja de registro con su piloto
    for (const a of [-1, 1]) for (const b of [-1, 1]) G(a * (lu / 2 - 0.035), b * (lv / 2 - 0.035), 1.18, 0.1, 0.1, 2.05, "steel");
    if (Math.min(lu, lv) >= 0.6) {
      const s = k % 2 ? 1 : -1, f = s * (lu / 2 + 0.02), o = lv * 0.12;
      G(f, o, (1.62 + H) / 2, 0.05, 0.06, H - 1.62, "pipe"); G(f, o, 1.45, 0.07, Math.min(0.32, lv * 0.45), 0.42, "dark"); G(f + s * 0.034, o - 0.08, 1.58, 0.012, 0.05, 0.025, "led");
    }
    return out;
  }
  // Muro largo: costillas a ritmo de panel y una rejilla de ventilación cada dos paños
  const alongU = lu >= lv, L = alongU ? lu : lv, n = Math.max(2, Math.round(L / 1.25)), w = L / n;
  for (const s of [-1, 1]) {
    const f = s * ((alongU ? lv : lu) / 2 + 0.015), F = (c: number, l: number, y: number, h: number, t: number, m: GearMat) => (alongU ? G(c, f, y, l, t, h, m) : G(f, c, y, t, l, h, m));
    for (let i = 0; i <= n; i++) F(-L / 2 + Math.min(L - 0.05, Math.max(0.05, w * i)), 0.1, H / 2, H - 0.3, 0.09, "steel");
    for (let i = k % 2; i < n; i += 2) { const c = -L / 2 + w * (i + 0.5); for (let q = 0; q < 5; q++) F(c, w * 0.6, 1.5 + q * 0.085, 0.035, 0.05, "dark"); }
  }
  return out;
}

/** Bandeja de cables colgada junto a una pared, con tres mangueras y tirantes cada 2,4 m. */
export function trayGear(u0: number, u1: number, v: number, ceil: number): Gear[] {
  const L = u1 - u0, uc = (u0 + u1) / 2, y = ceil - 0.42, out: Gear[] = []; if (L < 2) return out;
  for (const s of [-1, 1]) out.push({ u: uc, v: v + s * 0.17, y: y + 0.03, lu: L, lv: 0.025, h: 0.09, m: "steel" });
  for (let u = u0 + 0.3; u < u1; u += 0.6) out.push({ u, v, y, lu: 0.05, lv: 0.34, h: 0.02, m: "steel" });
  [-0.1, 0.0, 0.09].forEach((o, i) => out.push({ u: uc, v: v + o, y: y + 0.035 + i * 0.006, lu: L, lv: 0.055, h: 0.05, m: i === 1 ? "pipe" : "dark" }));
  for (let u = u0 + 0.9; u < u1 - 0.2; u += 2.4) for (const s of [-1, 1]) out.push({ u, v: v + s * 0.17, y: (y + ceil) / 2, lu: 0.025, lv: 0.02, h: ceil - y, m: "steel" });
  return out;
}

/** Todos los herrajes de un tramo. `lo`–`hi` = parte recta útil (sin el cuadrado del giro); `tray` = lleva bandeja. */
export function legGear(leg: LegPlan, W: number, top: number, open: boolean, tray: boolean, lo: number, hi: number, seed: number): Gear[] {
  const out = leg.pieces.flatMap((p, i) => pieceGear(p, top, open, i + seed));
  if (tray && !open) {
    const s = seed % 2 ? 1 : -1, spans: [number, number][] = leg.m > 0 ? [[lo, leg.mc - leg.m / 2], [leg.mc + leg.m / 2, hi]] : [[lo, hi]];
    // (las jambas y los capiteles llegan al techo: la bandeja se corta en ellos en vez de atravesarlos)
    const v = s * (W / 2 - 0.42), cuts = leg.pieces.filter((p) => p.y + (p.h || top) > top - 0.6 && Math.abs(p.v - v) < p.lv / 2 + 0.25).map((p) => [p.u - p.lu / 2 - 0.05, p.u + p.lu / 2 + 0.05]).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of spans) { let u = a; for (const [c, d] of cuts) { if (d <= u || c >= b) continue; out.push(...trayGear(u, c, v, top)); u = d; } out.push(...trayGear(u, b, v, top)); }
  }
  return out;
}
