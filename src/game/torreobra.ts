// SHAFT//, el Descenso: salas compuestas (28/12, el usuario: «mejora enorme en el diseño de escenarios, profundidad»).
// El generador reparte cajas y losas sueltas; aquí cada sala tiene una idea: una pieza que se ve al entrar, dos o tres
// alturas unidas en bucle (se sube por un sitio y se baja por otro) y un lado que manda sobre el otro. Se dibujan con las
// piezas y el tema de siempre. Lógica pura: coberturas y decoración; quien no deja cruzar la sala no se usa.
import { doorWidth, doorsOf, topOf, type DoorSide, type RaidBox, type RaidMap, type RaidRoom } from "./raidgen";
import { Build, type DecoRole } from "./roomsets";
import type { PropPart, PropRole } from "./props/catalog";
import { mulberry32 } from "../weapons/rng";

export const OBRAS = ["zanja", "torreon", "gradas", "pasarelas", "silos", "claustro", "contenedores", "nucleo"] as const;
export type ObraId = (typeof OBRAS)[number];
/** Lado mínimo de la sala, techo y a qué temas les pega (vacío: a todos). */
const FICHA: Record<ObraId, { w: number; d: number; h: number; temas?: string[] }> = {
  zanja: { w: 30, d: 34, h: 9 }, torreon: { w: 32, d: 32, h: 10.5 }, gradas: { w: 30, d: 34, h: 10 }, pasarelas: { w: 28, d: 36, h: 8.5 }, silos: { w: 32, d: 34, h: 10, temas: ["foundry", "biolab", "reactor", "nexus", "citadel", "datacore"] },
  claustro: { w: 34, d: 34, h: 9.5, temas: ["archive", "labyrinth", "citadel", "arena", "nexus", "biolab", "datacore"] }, contenedores: { w: 32, d: 34, h: 10, temas: ["foundry", "skyline", "arena", "labyrinth", "nexus"] }, nucleo: { w: 34, d: 34, h: 10.5, temas: ["reactor", "datacore", "nexus", "citadel", "foundry", "arena"] },
};
const T = 0.3; /** Alto de un escalón. */ const PASO = 0.4;

/** Pinta en el sistema de la sala: u = de lado, v = hacia el fondo desde la puerta de entrada, y = altura. */
class Obra {
  constructor(readonly b: Build, private lado: DoorSide, private esp: 1 | -1, readonly r: () => number) {}
  get W() { return this.lado === "n" || this.lado === "s" ? this.b.room.w : this.b.room.d; } get D() { return this.lado === "n" || this.lado === "s" ? this.b.room.d : this.b.room.w; }
  private xz(u: number, v: number): [number, number] { const { cx, cz } = this.b.room, U = u * this.esp; return this.lado === "s" ? [cx + U, cz + v] : this.lado === "n" ? [cx - U, cz - v] : this.lado === "w" ? [cx + v, cz - U] : [cx - v, cz + U]; }
  private get cruz() { return this.lado === "e" || this.lado === "w"; }
  /** Una pieza (centro u, v; ancho y fondo; alto; base). ¿Ha cabido? */
  p(kind: RaidBox["kind"], u: number, v: number, w: number, d: number, h: number, y = 0) { const [x, z] = this.xz(u, v); return this.b.add({ x, z, w: this.cruz ? d : w, d: this.cruz ? w : d, h, kind, ...(y ? { y } : {}) }); }
  /** Losa con la cara de arriba a `top`. */ losa(u: number, v: number, w: number, d: number, top: number) { return this.p("deck", u, v, w, d, T, top - T); }
  /** Escalera que baja desde el borde (u, v) hacia (du, dv). Se pone entera o no se pone. */
  baja(u: number, v: number, du: number, dv: number, top: number, desde = 0, ancho = 2) { const n = Math.round((top - desde) / PASO), l: RaidBox[] = []; for (let k = 1; k < n; k++) { const s = (n - k - 0.5) * 0.8, [x, z] = this.xz(u + du * s, v + dv * s), lu = dv !== 0; const w = lu ? ancho : 0.8, d = lu ? 0.8 : ancho; l.push({ x, z, w: this.cruz ? d : w, d: this.cruz ? w : d, h: k * PASO + desde, kind: "step" }); } if (!l.every((c) => this.b.fits(c))) return false; for (const c of l) this.b.add(c); return true; }
  impulsor(u: number, v: number, du: number, dv: number) { const [x, z] = this.xz(u, v), [x1, z1] = this.xz(u + du, v + dv); return this.b.add({ x, z, w: 1.8, d: 1.8, h: 0.08, kind: "pad", aim: [x1 - x, z1 - z] }); }
  caja(u: number, v: number, w: number, h: number, d: number, y: number, role: DecoRole, giro = 0) { const [x, z] = this.xz(u, v); this.b.decoBox(this.cruz ? d : w, h, this.cruz ? w : d, x, y, z, role, giro ? [0, giro, 0] : undefined); }
  cil(u: number, v: number, radio: number, h: number, y: number, role: DecoRole) { const [x, z] = this.xz(u, v); this.b.decoCyl(radio, h, x, y, z, role); }
  aro(u: number, v: number, radio: number, tubo: number, y: number, role: DecoRole) { const [x, z] = this.xz(u, v); this.b.decoTorus(radio, tubo, x, y, z, role, [Math.PI / 2, 0, 0]); }
  /** Bordillo con luz en el canto de una pasarela (se puede saltar por encima: no finge ser una barandilla). */
  baranda(u0: number, v0: number, u1: number, v1: number, y: number) { const lu = Math.abs(u1 - u0) > Math.abs(v1 - v0), L = Math.max(Math.abs(u1 - u0), Math.abs(v1 - v0)); this.caja((u0 + u1) / 2, (v0 + v1) / 2, lu ? L : 0.12, 0.14, lu ? 0.12 : L, y + 0.07, "dark"); this.caja((u0 + u1) / 2, (v0 + v1) / 2, lu ? L : 0.05, 0.03, lu ? 0.05 : L, y + 0.155, "accent"); }
  /** Coberturas sueltas en una zona, sin pegarse a nada. */
  sueltas(n: number, u0: number, u1: number, v0: number, v1: number, y = 0) { for (let k = 0, i = 0; k < n && i < 40; i++) { const u = u0 + this.r() * (u1 - u0), v = v0 + this.r() * (v1 - v0), bar = this.r() < 0.45, w = bar ? 2.4 : 1.4 + this.r() * 0.8, d = bar ? 0.6 : 1.2 + this.r() * 0.6, [x, z] = this.xz(u, v); if (this.b.covers.some((c) => c.kind !== "deck" && Math.abs(c.x - x) < c.w / 2 + 2.2 && Math.abs(c.z - z) < c.d / 2 + 2.2 && Math.abs((c.y ?? 0) - y) < 2)) continue; if (this.p(bar ? "barrier" : "crate", u, v, w, d, bar ? 1.15 : 1.1 + this.r() * 0.4, y)) k++; } }
}

const HAZ: Record<ObraId, (o: Obra) => void> = {
  // Una zanja que quema parte la sala en dos: puente ancho a la vista de un balcón, y un paso alto por el otro lado
  zanja(o) {
    const { W, D } = o, m = W / 2; o.p("hazard", 0, 0, W - 1.4, 6, 0.04); o.p("block", m * 0.42, 0, 4, 7.6, 0.8); for (const s of [-1, 1]) o.p("step", m * 0.42, s * 4.2, 4, 0.8, 0.4); for (const s of [-1, 1]) o.p("barrier", m * 0.42 + s * 1.75, 0, 0.5, 2.6, 0.95, 0.8);
    o.p("block", -m * 0.55, -5.4, 5, 4, 2.8); o.p("block", -m * 0.55, 5.4, 5, 4, 2.8); if (o.losa(-m * 0.55, 0, 2.6, 6.8, 2.8)) o.baranda(-m * 0.55 - 1.25, -3.3, -m * 0.55 - 1.25, 3.3, 2.8); o.baja(-m * 0.55 + 2.5, -5.4, 1, 0, 2.8); o.baja(-m * 0.55 + 2.5, 5.4, 1, 0, 2.8); o.p("barrier", -m * 0.55, 7.1, 3, 0.5, 1, 2.8); o.p("barrier", -m * 0.55, -7.1, 3, 0.5, 1, 2.8);
    o.losa(m * 0.4, D / 2 - 2.6, W * 0.42, 4, 3.2); o.baja(m * 0.4 - W * 0.21, D / 2 - 2.2, -1, 0, 3.2); for (const t of [-0.22, 0.22]) o.p("barrier", m * 0.4 + t * W * 0.42, D / 2 - 4.2, 2.4, 0.5, 1, 3.2);
    for (const s of [-1, 1]) { o.caja(0, s * 3.15, W - 1.6, 0.16, 0.3, 0.08, "dark"); for (let u = -m + 3; u < m - 2; u += 5.2) o.cil(u, s * 3.3, 0.11, 0.7, 0.35, "accent"); } for (let u = -m + 2.5; u < m - 1; u += 3) o.caja(u, 0, 0.1, 0.03, 5.6, 0.07, "dark");
    o.sueltas(3, -m + 3, m - 3, -D / 2 + 7, -6.5); o.sueltas(4, -m + 3, m - 3, 6.5, D / 2 - 6);
  },
  // Torreón en el centro con la escalera enroscada por fuera; manda sobre todo, pero se le entra por dos lados
  torreon(o) {
    const { W, D } = o; o.p("block", 0, 0, 7, 7, 3.6); o.baja(3.5, -2.5, 1, 0, 3.6) || o.baja(3.5, 2.5, 1, 0, 3.6); o.baja(-3.5, 2.5, -1, 0, 3.6) || o.baja(-3.5, -2.5, -1, 0, 3.6); for (const [u, v, w, d] of [[0, -3.2, 3.4, 0.5], [0, 3.2, 3.4, 0.5], [-3.2, -1.6, 0.5, 2.4], [3.2, 1.6, 0.5, 2.4]]) o.p("barrier", u, v, w, d, 1, 3.6);
    o.cil(0, 0, 0.55, 5.6, 6.4, "dark"); o.aro(0, 0, 1.5, 0.09, 6.2, "accent"); o.aro(0, 0, 1.1, 0.07, 7.4, "accent"); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; o.caja(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.14, 4.6, 0.14, 6, "metal"); }
    for (const [u, v] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) { const a = u * (W / 2 - 4.2), b = v * (D / 2 - 5); if (o.p("block", a, b, 4.4, 3, 1.6)) { o.baja(a - u * 2.2, b, -u, 0, 1.6); o.p("barrier", a, b - v * 1.2, 2.6, 0.5, 1, 1.6); } }
    for (const s of [-1, 1]) { o.p("barrier", s * 7.4, 0, 0.6, 3.6, 1.15); o.p("barrier", 0, s * 7.6, 3.6, 0.6, 1.15); } o.sueltas(4, -W / 2 + 3, W / 2 - 3, -D / 2 + 3, D / 2 - 3);
  },
  // Gradas: el fondo sube en tres bancales hasta una tribuna; el que está abajo lo tiene crudo hasta que gana el flanco
  gradas(o) {
    const { W, D } = o, f = D / 2; for (const [i, h] of [1.2, 2.4, 3.6].entries()) { const v = f - 9.6 + i * 3.4; o.p("block", 0, v, W * 0.62 - i * 0.01, 3.38, h); for (const s of [-1, 1]) o.p("barrier", s * W * (i % 2 ? 0.1 : 0.2), v - 1.35, 2.8, 0.5, 0.95, h); }
    for (const [i, h] of [1.2, 2.4].entries()) { const v = f - 9.6 + i * 3.4, u = (i ? -1 : 1) * W * 0.05; for (const k of [1, 2]) o.p("step", u, v + 1.69 - 0.4 - (2 - k) * 0.8, 2.4, 0.8, k * PASO, h); }
    for (const k of [1, 2]) o.p("step", 0, f - 9.6 - 1.69 - 0.4 - (2 - k) * 0.8, 5, 0.8, k * PASO); o.baja(-W * 0.31, f - 2.8, -1, 0, 3.6, 0, 2.4); o.baja(W * 0.31, f - 2.8, 1, 0, 3.6, 0, 2.4);
    for (const s of [-1, 1]) { o.p("block", s * W * 0.36, -1.5, 3.4, 5, 2); o.baja(s * W * 0.36, -4, 0, -1, 2); o.p("barrier", s * (W * 0.36 - 1.45), -1.2, 0.5, 3, 1, 2); }
    for (const s of [-1, 1]) o.caja(s * W * 0.17, f - 0.66, 0.3, 7.6, 0.26, 3.8, "metal"); o.caja(0, f - 0.7, W * 0.4, 2.6, 0.18, 6.4, "dark"); o.caja(0, f - 0.82, W * 0.36, 2.1, 0.06, 6.4, "screen"); for (const s of [-1, 1]) o.caja(s * W * 0.21, f - 0.8, 0.12, 3.2, 0.14, 6.3, "accent"); for (let i = 0; i < 3; i++) o.caja(0, f - 9.6 + i * 3.4 - 1.72, W * 0.6, 0.07, 0.05, 1.1 + i * 1.2, "accent");
    o.p("rack", -4.2, -4.6, 3.6, 0.9, 1.5); o.p("rack", 4.2, -4.6, 3.6, 0.9, 1.5); o.sueltas(3, -W / 2 + 6, W / 2 - 6, -f + 7, -6);
  },
  // Dos pasarelas largas a los lados, cruzadas por puentes: abajo hay una calle que se ve desde todas partes
  pasarelas(o) {
    const { W, D } = o, u = W / 2 - 3.4, L = D * 0.62; for (const s of [-1, 1]) { o.losa(s * u, 0, 3.2, L, 3); for (const v of [-L * 0.32, 0, L * 0.32]) o.p("pillar", s * (u - 1.1), v, 0.7, 0.7, 2.7); o.baja(s * u, s * L / 2, 0, s, 3) || o.baja(s * u, -s * L / 2, 0, -s, 3); for (const v of [-L * 0.36, L * 0.05, L * 0.38]) o.p("barrier", s * (u - 1.35), v, 0.5, 2.6, 1, 3); }
    for (const v of [-L * 0.17, L * 0.24]) { if (o.losa(0, v, 2 * (u - 1.6), 2.6, 3)) o.baranda(-u + 1.6, v - 1.25, u - 1.6, v - 1.25, 3); } o.p("block", 0, L * 0.24 + 3.6, 5, 3, 1.2); for (const s of [-1, 1]) for (const k of [1, 2]) o.p("step", s * (2.5 + (2 - k + 0.5) * 0.8), L * 0.24 + 3.6, 0.8, 2, k * PASO);
    for (let v = -L * 0.45; v <= L * 0.46; v += L * 0.225) { o.caja(0, v, 0.3, 0.03, 1.3, 0.03, "accent"); for (const s of [-1, 1]) { o.caja(s * (u + 1.62), v, 0.14, 2.9, 1, 4.6, "dark"); o.caja(s * (u + 1.53), v, 0.06, 1.1, 0.8, 5.3, "screen"); } } for (const s of [-1, 1]) { o.caja(s * (u - 1.62), 0, 0.06, 0.12, L, 2.86, "accent"); }
    o.p("crate", -2.6, -L * 0.36, 2.2, 1.6, 1.3); o.p("crate", 2.8, -1.4, 2.4, 1.6, 1.3); o.p("rack", -3, L * 0.05, 3.4, 0.9, 2.4); o.sueltas(3, -W / 2 + 7, W / 2 - 7, -D / 2 + 6, D / 2 - 6);
  },
  // Depósitos altos unidos por pasarelas: se pelea entre ellos o por encima
  silos(o) {
    const { W, D } = o, R = 2.1, P: [number, number][] = [[-W * 0.24, -D * 0.16], [W * 0.24, -D * 0.12], [0, D * 0.06], [-W * 0.26, D * 0.24], [W * 0.26, D * 0.26]]; const hay = P.map(([u, v], i) => { const ok = o.p("pillar", u, v, R * 1.55, R * 1.55, i === 2 ? 7.4 : 5.6); if (ok) { const H = i === 2 ? 7.4 : 5.6; o.cil(u, v, R * 1.13, H, H / 2, i === 2 ? "metal" : "dark"); o.cil(u, v, R * 0.85, 0.9, H + 0.45, "metal"); for (const y of [0.5, 2.5, H - 0.6]) o.aro(u, v, R * 1.15, 0.1, y, "metal"); o.aro(u, v, R * 1.18, 0.055, H - 1.4, i === 2 ? "warm" : "accent"); o.cil(u + R * 0.8, v + R * 0.8, 0.16, H + 1.6, H / 2 + 0.8, "pipe"); } return ok; });
    // Corredor en alto: rodea el depósito del centro y sale hacia los de delante
    if (hay[2]) { const v = D * 0.06; for (const s of [-1, 1]) { o.losa(s * (R + 1.3), v, 2.2, 7.2, 3.2); } o.losa(0, v - R - 1.2 - 1.1, 2 * R + 4.8, 1.8, 3.2); for (const s of [-1, 1]) { o.baja(s * (R + 2.4), v + 2.4, s, 0, 3.2); o.p("barrier", s * (R + 2.15), v - 1.4, 0.5, 2.8, 1, 3.2); } o.p("barrier", 0, v - R - 2.9, 3, 0.4, 1, 3.2); }
    if (o.losa(0, D / 2 - 2.6, W * 0.4, 3.6, 3.2)) { o.baja(W * 0.2, D / 2 - 2.6, 1, 0, 3.2) || o.baja(-W * 0.2, D / 2 - 2.6, -1, 0, 3.2); o.p("barrier", 0, D / 2 - 4.1, 4, 0.5, 1, 3.2); }
    o.sueltas(5, -W / 2 + 3, W / 2 - 3, -D / 2 + 5, D / 2 - 5);
  },
  // Claustro: galería alta por los cuatro lados alrededor de un patio hundido entre muros bajos
  claustro(o) {
    const { W, D } = o, u = W / 2 - 2.6, v = D / 2 - 2.6, H = 3.2; o.losa(-u, 0, 3.6, D - 1.8, H); o.losa(u, 0, 3.6, D - 1.8, H); o.losa(0, v, W - 9, 3.6, H); o.losa(0, -v, W - 9, 3.6, H); for (const s of [-1, 1]) for (const q of [-0.24, 0.24]) { o.p("pillar", s * (u - 1.5), q * D, 0.8, 0.8, H - T); o.p("pillar", q * W, s * (v - 1.5), 0.8, 0.8, H - T); }
    o.baja(-u + 1.8, -D * 0.1, 1, 0, H) || o.baja(-u + 1.8, D * 0.1, 1, 0, H); o.baja(u - 1.8, D * 0.1, -1, 0, H) || o.baja(u - 1.8, -D * 0.1, -1, 0, H); for (const s of [-1, 1]) { o.p("barrier", s * (u - 1.5), -D * 0.33, 0.5, 2.8, 1, H); o.p("barrier", s * (u - 1.5), D * 0.33, 0.5, 2.8, 1, H); o.p("barrier", 0, s * (v - 1.5), 3.4, 0.5, 1, H); }
    o.p("block", 0, 0, 4.6, 4.6, 1.2); for (const s of [-1, 1]) for (const k of [1, 2]) o.p("step", 0, s * (2.3 + (2 - k + 0.5) * 0.8), 2.6, 0.8, k * PASO); o.cil(0, 0, 0.7, 3.2, 2.8, "glass"); o.cil(0, 0, 0.28, 3, 2.8, "glow"); o.aro(0, 0, 0.85, 0.12, 1.3, "metal"); o.aro(0, 0, 0.85, 0.12, 4.4, "metal");
    for (const a of [-1, 1]) for (const b of [-1, 1]) { o.p("wall", a * W * 0.17, b * D * 0.2, W * 0.13, 0.7, 1.3); o.caja(a * W * 0.17, b * D * 0.2, W * 0.13, 0.05, 0.74, 1.33, "accent"); } o.sueltas(3, -W * 0.28, W * 0.28, -D * 0.3, D * 0.3);
  },
  // Contenedores apilados: calles estrechas abajo y saltos entre techos arriba
  contenedores(o) {
    const { W, D } = o, h = 2.8, c = (u: number, v: number, giro: boolean, y = 0) => { const w = giro ? 2.8 : 6.4, d = giro ? 6.4 : 2.8, ok = o.p("block", u, v, w, d, h, y); if (ok) for (const s of [-1, 1]) o.caja(u + (giro ? s * 1.42 : 0), v + (giro ? 0 : s * 1.42), giro ? 0.04 : 5.6, 0.34, giro ? 5.6 : 0.04, y + h - 0.6, "accent"); return ok; };
    const base: [number, number, boolean][] = [[-W * 0.2, -D * 0.17, false], [W * 0.22, -D * 0.17, true], [0, D * 0.04, false], [-W * 0.33, D * 0.1, true], [W * 0.31, D * 0.16, false], [-W * 0.12, D * 0.26, false], [W * 0.14, D * 0.34, true]], hay = base.map(([u, v, g]) => c(u, v, g));
    if (hay[2]) { o.baja(3.2, D * 0.04, 1, 0, h, 0, 2.2); if (hay[5]) o.losa(-W * 0.06, D * 0.15, 1.8, D * 0.22 - 2.8 + 0.1, h); } if (hay[0]) o.baja(-W * 0.2 - 3.2, -D * 0.17, -1, 0, h, 0, 2.2); if (hay[5]) c(-W * 0.12 - 1.4, D * 0.26, true, h); if (hay[4]) { o.p("barrier", W * 0.31, D * 0.16 - 1.15, 3.6, 0.5, 1, h); o.impulsor(W * 0.31 - 1.6, D * 0.16 - 3.4, 0, 1); }
    if (hay[1]) o.p("barrier", W * 0.22, -D * 0.17 - 2.4, 2, 0.5, 1, h); for (const s of [-1, 1]) { o.caja(W * 0.02 - 5.6, s * D * 0.4, 0.4, 9, 0.4, 4.5, "metal"); o.caja(W * 0.02 + 5.6, s * D * 0.4, 0.4, 9, 0.4, 4.5, "metal"); o.caja(W * 0.02, s * D * 0.4, 11.6, 0.45, 0.45, 8.5, "metal"); } o.caja(W * 0.02, 0, 0.5, 0.5, D * 0.8, 8.8, "dark"); o.caja(W * 0.02, -D * 0.05, 3, 0.7, 1.2, 8.3, "warm"); o.cil(W * 0.02, -D * 0.05, 0.05, 3, 6.5, "metal"); o.caja(W * 0.02, -D * 0.05, 0.6, 0.4, 0.3, 5, "warm");
    o.sueltas(5, -W / 2 + 3, W / 2 - 3, -D / 2 + 5, D / 2 - 3);
  },
  // Núcleo suspendido sobre un foso redondo: anillo alrededor, cuatro contrafuertes y un paso por encima
  nucleo(o) {
    const { W, D } = o; o.p("hazard", 0, 0, 9, 9, 0.04); for (const a of [-1, 1]) for (const b of [-1, 1]) { o.p("block", a * 5.7, b * 5.7, 3, 3, 3.2); o.caja(a * 4.5, b * 4.5, 0.5, 6.4, 0.5, 5.2, "dark", Math.PI / 4); o.caja(a * 3.4, b * 3.4, 2.8, 0.35, 0.35, 7.8, "metal", (a * b > 0 ? -1 : 1) * Math.PI / 4); }
    for (const s of [-1, 1]) { o.losa(s * 5.7, 0, 2.4, 8.4, 3.2); o.p("barrier", s * 4.75, 0, 0.4, 3, 1, 3.2); } o.losa(0, 5.7, 8.4, 2.4, 3.2); o.baja(7.2, 5.7, 1, 0, 3.2); o.baja(-7.2, -5.7, -1, 0, 3.2); o.baja(7.2, -5.7, 1, 0, 3.2);
    o.cil(0, 0, 1.5, 4.2, 5.4, "glass"); o.cil(0, 0, 0.7, 4, 5.4, "glow"); for (const y of [3.2, 4.6, 6.2, 7.6]) o.aro(0, 0, 1.75 + (y === 4.6 || y === 6.2 ? 0.4 : 0), 0.14, y, y === 4.6 || y === 6.2 ? "accent" : "metal"); o.cil(0, 0, 0.9, 1.6, 8.7, "dark"); o.aro(0, 0, 4.7, 0.12, 0.12, "accent"); for (let i = 0; i < 5; i++) o.cil(Math.cos(i * 1.257) * 1.9, Math.sin(i * 1.257) * 1.9, 0.09, 2.4, 9, "pipe");
    for (const [u, v] of [[-W * 0.36, D * 0.3], [W * 0.36, -D * 0.02], [-W * 0.38, -D * 0.02]]) o.p("rack", u, v, 1, 3.6, 2.5); o.sueltas(5, -W / 2 + 3, W / 2 - 3, -D / 2 + 5, D / 2 - 3);
  },
};

/** Con qué se forran los bloques de cada tema: paño, marco y remate. */
const FORRO: Record<string, [PropRole, PropRole, PropRole]> = {
  foundry: ["rust", "dark", "yellow"], archive: ["wood", "dark", "steel"], labyrinth: ["concrete", "dark", "accent"], arena: ["metal", "dark", "red"], biolab: ["white", "metal", "accent"],
  reactor: ["metal", "dark", "yellow"], skyline: ["concrete", "steel", "accent"], nexus: ["dark", "steel", "accent"], citadel: ["dark", "steel", "red"], datacore: ["dark", "metal", "accent"],
};
/** Lo que se ve de cerca: paños con marco y rejillas en los bloques, vigas y cruces bajo las losas y la estructura del techo. Sin colisión. */
export function viste(room: Pick<RaidRoom, "cx" | "cz" | "w" | "d" | "h" | "covers">, theme: string, seed: number): PropPart[] {
  const r = mulberry32((seed ^ 0x1b873593) >>> 0), out: PropPart[] = [], [pano, marco, remate] = FORRO[theme] ?? FORRO.nexus, B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rot?: [number, number, number]) => out.push({ shape: "box", role, w, h, d, x, y, z, rot, c: 0 });
  for (const c of room.covers) {
    const y0 = c.y ?? 0, Y = topOf(c);
    if (c.kind === "block" && c.h >= 1.1) for (const [eje, s] of [["x", 1], ["x", -1], ["z", 1], ["z", -1]] as const) {
      const L = eje === "x" ? c.d : c.w, cara = (eje === "x" ? c.x + s * c.w / 2 : c.z + s * c.d / 2), mid = eje === "x" ? c.z : c.x, P = (role: PropRole, l: number, h: number, g: number, t: number, y: number, fuera = 0) => eje === "x" ? B(role, g, h, l, cara + s * (g / 2 + fuera), y, mid + t) : B(role, l, h, g, mid + t, y, cara + s * (g / 2 + fuera));
      // (una cara pegada a otro bloque igual de alto no se ve: ni se forra)
      if (room.covers.some((o) => o !== c && o.kind === "block" && topOf(o) >= Y - 0.05 && (o.y ?? 0) <= y0 && (eje === "x" ? Math.abs(cara - (o.x - s * o.w / 2)) < 0.15 && Math.abs(o.z - c.z) < (o.d - L) / 2 + 0.2 : Math.abs(cara - (o.z - s * o.d / 2)) < 0.15 && Math.abs(o.x - c.x) < (o.w - L) / 2 + 0.2))) continue;
      P("dark", L, 0.2, 0.07, 0, y0 + 0.1); P(marco, L + 0.12, 0.16, 0.08, 0, Y - 0.08); P(remate, L - 0.1, 0.045, 0.03, 0, Y - 0.19); const n = Math.max(1, Math.round(L / 1.7)), l = L / n, H = c.h - 0.5;
      for (let i = 0; i <= n; i++) P(marco, 0.12, c.h - 0.36, 0.09, -L / 2 + i * l + (i === 0 ? 0.06 : i === n ? -0.06 : 0), y0 + c.h / 2);
      for (let i = 0; i < n; i++) { const t = -L / 2 + (i + 0.5) * l, q = r(); P(pano, l - 0.24, H, 0.045, t, y0 + 0.22 + H / 2); if (q < 0.26 && H > 0.9) { P("dark", l - 0.5, 0.5, 0.03, t, y0 + H * 0.68, 0.045); for (let k = 0; k < 4; k++) P(marco, l - 0.56, 0.05, 0.05, t, y0 + H * 0.68 - 0.18 + k * 0.12, 0.05); } else if (q < 0.42 && H > 1.2) { P("dark", 0.5, 0.62, 0.12, t, y0 + 1.25, 0.045); P("screen", 0.34, 0.22, 0.02, t, y0 + 1.38, 0.165); P("glow", 0.06, 0.06, 0.02, t - 0.12, y0 + 1.1, 0.165); } else if (q < 0.6) P(marco, l - 0.24, 0.07, 0.03, t, y0 + H * 0.55, 0.045); }
    }
    if (c.kind === "deck" && Math.min(c.w, c.d) > 1.2) {
      const lx = c.w >= c.d, L = lx ? c.w : c.d, A = lx ? c.d : c.w, P = (role: PropRole, l: number, h: number, a: number, t: number, y: number, o: number) => lx ? B(role, l, h, a, c.x + t, y, c.z + o) : B(role, a, h, l, c.x + o, y, c.z + t);
      for (const s of [-1, 1]) { P(marco, L, 0.34, 0.07, 0, y0 - 0.1, s * (A / 2 - 0.09)); P(marco, L, 0.05, 0.22, 0, y0 - 0.27, s * (A / 2 - 0.14)); P(remate, L - 0.1, 0.05, 0.03, 0, Y - 0.12, s * (A / 2 + 0.015)); }
      const n = Math.max(1, Math.round(L / 2.4)), l = L / n, g = Math.atan2(A - 0.3, l); for (let i = 0; i < n; i++) { const t = -L / 2 + (i + 0.5) * l, hip = Math.hypot(A - 0.3, l) - 0.1; if (lx) B("steel", hip, 0.06, 0.09, c.x + t, y0 - 0.16, c.z, [0, i % 2 ? g : -g, 0]); else B("steel", 0.09, 0.06, hip, c.x, y0 - 0.16, c.z + t, [0, i % 2 ? g : -g, 0]); if (i % 2 === 0) P("glow", 0.9, 0.04, 0.12, t, y0 - 0.02, 0); }
    }
    if (c.kind === "pillar" && (c.y ?? 0) === 0 && c.w < 1) { for (const y of [0.12, c.h - 0.12]) B(marco, c.w + 0.3, 0.24, c.d + 0.3, c.x, y, c.z); B(remate, c.w + 0.04, 0.06, c.d + 0.04, c.x, 1.5, c.z); }
  }
  if (theme !== "skyline") {
    // Techo con estructura: vigas de lado a lado, un conducto con abrazaderas y bandejas de cable
    const lx = room.w <= room.d, L = lx ? room.d : room.w, A = lx ? room.w : room.d, y = room.h - 0.42, P = (role: PropRole, l: number, h: number, a: number, t: number, Yy: number, o: number) => lx ? B(role, a, h, l, room.cx + o, Yy, room.cz + t) : B(role, l, h, a, room.cx + t, Yy, room.cz + o), n = Math.round(L / 6.4);
    for (let i = 0; i < n; i++) { const t = -L / 2 + (i + 0.5) * (L / n); P(marco, 0.1, 0.62, A, t, y, 0); for (const q of [-0.3, 0.3]) P(marco, 0.34, 0.06, A, t, y + q, 0); for (const s of [-1, 1]) { P(marco, 0.5, room.h - 0.5, 0.34, t, (room.h - 0.5) / 2, s * (A / 2 - 0.17)); P(remate, 0.12, 1.5, 0.03, t, 2.5, s * (A / 2 - 0.355)); } }
    const o = (r() < 0.5 ? -1 : 1) * A * 0.26; out.push({ shape: "cyl", role: "pipe", r: 0.38, h: L - 0.6, x: room.cx + (lx ? o : 0), y: y - 0.72, z: room.cz + (lx ? 0 : o), rot: lx ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2] }); for (let t = -L / 2 + 2; t < L / 2 - 1; t += 3.2) P("steel", 0.14, 0.86, 0.86, t, y - 0.72, o); P("dark", L - 0.6, 0.1, 0.5, 0, y - 0.45, -o); for (const q of [-0.14, 0, 0.14]) P("rubber", L - 0.6, 0.06, 0.09, 0, y - 0.38, -o + q);
  }
  return out;
}

/** ¿Se puede ir andando de cada puerta a las demás, y subir a alguna altura? Rejilla de medio metro que sabe de escalones, pasos por debajo y caídas. */
export function cruzable(room: RaidRoom, doors: DoorSide[]): { puertas: boolean; alto: number } {
  const g = 0.5, nx = Math.floor(room.w / g) - 1, nz = Math.floor(room.d / g) - 1, X = (i: number) => room.cx - room.w / 2 + g + i * g, Z = (j: number) => room.cz - room.d / 2 + g + j * g, R = 0.32, C = room.covers.filter((c) => c.kind !== "pad" && c.kind !== "hazard"), fuego = room.covers.filter((c) => c.kind === "hazard");
  const cerca = new Map<number, RaidBox[]>(); for (const c of C) for (let i = Math.max(0, Math.floor((c.x - c.w / 2 - R - X(0)) / g)); i <= Math.min(nx, Math.ceil((c.x + c.w / 2 + R - X(0)) / g)); i++) for (let j = Math.max(0, Math.floor((c.z - c.d / 2 - R - Z(0)) / g)); j <= Math.min(nz, Math.ceil((c.z + c.d / 2 + R - Z(0)) / g)); j++) { const k = i * 1000 + j; (cerca.get(k) ?? cerca.set(k, []).get(k)!).push(c); }
  const pisa = (i: number, j: number, y: number) => { const x = X(i), z = Z(j), l = (cerca.get(i * 1000 + j) ?? []).filter((c) => Math.abs(c.x - x) < c.w / 2 + R && Math.abs(c.z - z) < c.d / 2 + R); let s = 0; for (const c of l) if (topOf(c) <= y + 0.5 && topOf(c) > s) s = topOf(c); if (l.some((c) => topOf(c) > s + 0.05 && (c.y ?? 0) < s + 1.7)) return -1; return s < 0.2 && fuego.some((c) => Math.abs(c.x - x) < c.w / 2 && Math.abs(c.z - z) < c.d / 2) ? -1 : s; };
  const boca = (s: DoorSide): [number, number] => s === "n" ? [Math.round(nx / 2), nz - 1] : s === "s" ? [Math.round(nx / 2), 1] : s === "e" ? [nx - 1, Math.round(nz / 2)] : [1, Math.round(nz / 2)], [a, b] = boca(doors[0] ?? "s"), vis = new Set<string>([`${a},${b},0`]), pl = new Set<number>([a * 1000 + b]), q: [number, number, number][] = [[a, b, 0]]; let alto = 0;
  for (let k = 0; k < q.length && k < 60000; k++) { const [i, j, y] = q[k]; if (y >= 1.9) alto++; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = i + di, n = j + dj; if (m < 0 || n < 0 || m > nx || n > nz) continue; const s = pisa(m, n, y); if (s < 0) continue; const id = `${m},${n},${Math.round(s * 10)}`; if (vis.has(id)) continue; vis.add(id); pl.add(m * 1000 + n); q.push([m, n, s]); } }
  return { puertas: doors.every((d) => { const [m, n] = boca(d); return pl.has(m * 1000 + n); }), alto: alto * g * g };
}

/** Quita lo que se ha quedado sin apoyo porque su pieza no cabía: parapetos en el aire y escalones que no llevan a nada. */
function sinApoyo(l: RaidBox[]): RaidBox[] {
  const encima = (a: RaidBox, b: RaidBox) => a !== b && Math.abs(topOf(b) - (a.y ?? 0)) < 0.05 && Math.abs(a.x - b.x) < b.w / 2 && Math.abs(a.z - b.z) < b.d / 2;
  const sigue = (a: RaidBox, b: RaidBox) => a !== b && topOf(b) - topOf(a) > 0.15 && topOf(b) - topOf(a) < PASO + 0.05 && Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 0.2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + 0.2;
  for (let k = 0; k < 12; k++) { const n = l.filter((a) => ((a.y ?? 0) <= 0 || a.kind === "deck" || l.some((b) => encima(a, b))) && (a.kind !== "step" || l.some((b) => sigue(a, b)))); if (n.length === l.length) break; l = n; } return l;
}
/** Compone una sala. null si ninguna medida deja cruzarla (se queda como estaba). */
export function compon(id: ObraId, room: RaidRoom, doors: DoorSide[], anchos: Partial<Record<DoorSide, number>>, seed: number): Pick<RaidRoom, "covers" | "deco" | "w" | "d" | "h"> | null {
  const F = FICHA[id], lado = doors[0] ?? "s", cruz = lado === "e" || lado === "w";
  for (let k = 0; k < 2; k++) { const r = mulberry32((seed + k * 7919) >>> 0), W = Math.min(40, Math.max(F.w, cruz ? room.d : room.w)), D = Math.min(40, Math.max(F.d, cruz ? room.w : room.d)), q: RaidRoom = { ...room, w: cruz ? D : W, d: cruz ? W : D, h: F.h, shape: "box", covers: [], deco: [] }, b = new Build(q, doors, r, room.accent ?? 0x66d8ff, F.h, anchos), o = new Obra(b, lado, r() < 0.5 ? 1 : -1, r); HAZ[id](o); q.covers = sinApoyo(b.covers); const c = cruzable(q, doors); if (c.puertas && c.alto >= 6) return { covers: q.covers, deco: b.deco, w: q.w, d: q.d, h: F.h }; }
  return null;
}
/** Compone una sala que ya tiene un mueble contra la pared (la seta de un reto): deja libre su frente. */
export function obraCon(map: RaidMap, i: number, m: { x: number; z: number; dx: number; dz: number }, floor: number): ObraId | null {
  const room = map.rooms[i], doors = doorsOf(map, room), anchos = Object.fromEntries(doors.map((s) => [s, doorWidth(map, room, s)])), r = mulberry32((map.seed ^ Math.imul(floor, 0x2545f491)) >>> 0), l = OBRAS.filter((o) => o !== "claustro" && (!FICHA[o].temas || FICHA[o].temas!.includes(map.theme)));
  while (l.length) {
    const id = l.splice(Math.floor(r() * l.length), 1)[0], q = compon(id, room, doors, anchos, (map.seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0); if (!q) continue;
    // (la sala crece: el mueble va a la pared nueva)
    const x = m.x - m.dx * (q.w - room.w) / 2, z = m.z - m.dz * (q.d - room.d) / 2, fx = x + m.dx * 1.8, fz = z + m.dz * 1.8, hx = m.dx ? 2.4 : 2.6, hz = m.dx ? 2.6 : 2.4; q.covers = sinApoyo(q.covers.filter((c) => Math.abs(c.x - fx) > c.w / 2 + hx || Math.abs(c.z - fz) > c.d / 2 + hz));
    const c = cruzable({ ...room, ...q }, doors); if (!c.puertas || c.alto < 6) continue; Object.assign(room, q, { shape: "box", style: "crates", obra: id }); m.x = x; m.z = z; return id;
  } return null;
}
/** Reparte composiciones por la planta: algo más de la mitad de las salas de pelea, sin repetir hasta agotarlas. */
export function obras(map: RaidMap, floor: number, fuera: number[] = []): { sala: number; id: ObraId }[] {
  const r = mulberry32((map.seed ^ Math.imul(floor, 0x3c6ef372)) >>> 0), out: { sala: number; id: ObraId }[] = []; let bolsa: ObraId[] = [], ultima: ObraId | "" = "";
  for (const room of map.rooms) {
    if (room.kind !== "fight" || fuera.includes(room.i) || room.event === "merchant" || room.sealed) continue; if (r() > 0.74 && out.length) continue; const doors = doorsOf(map, room), anchos = Object.fromEntries(doors.map((s) => [s, doorWidth(map, room, s)]));
    for (let i = 0; i < 4; i++) { if (!bolsa.length) bolsa = OBRAS.filter((o) => !FICHA[o].temas || FICHA[o].temas!.includes(map.theme)); let n = Math.floor(r() * bolsa.length); if (bolsa[n] === ultima) n = (n + 1) % bolsa.length; const id = bolsa.splice(n, 1)[0]; if (id === ultima) continue; const q = compon(id, room, doors, anchos, (map.seed ^ Math.imul(room.i + 1, 0x9e3779b1)) >>> 0); if (!q) continue; Object.assign(room, q, { shape: "box", style: "crates", obra: id }); out.push({ sala: room.i, id }); ultima = id; break; }
  }
  return out;
}
