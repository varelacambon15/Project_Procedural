// Máquinas de los objetivos de sala (roomtask.ts): carro de carga, muelle, antena, reactor, válvula, consola, seccionador y
// repetidor. Datos puros con las formas del atrezo (shapes.ts). Origen en el centro de la base; el frente mira a +Z. Lo que
// se mueve o cambia de color (volante, palanca, barras, pilotos) va aparte, en goalview.ts.
import type { PropPart, PropRole } from "./catalog";

type V3 = [number, number, number];
const X90: V3 = [Math.PI / 2, 0, 0], Z90: V3 = [0, 0, Math.PI / 2];
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c?: number, rot?: V3, k?: number): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot, k });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg?: number, k?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg, k });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
const W = (role: PropRole, r: number, pts: V3[], seg?: number): PropPart => ({ shape: "tube", role, r, pts, seg, x: 0, y: 0, z: 0 });
/** Tornillos en las cuatro esquinas de un panel que mira a ±Z. */
const bolts = (w: number, h: number, x: number, y: number, z: number, r = 0.014) => [-1, 1].flatMap((a) => [-1, 1].map((b) => C("steel", r, 0.014, x + a * (w / 2 - 0.035), y + b * (h / 2 - 0.035), z, X90, 6)));
/** Franja de aviso: tacos amarillos y negros alternos a lo largo de X. */
const stripes = (len: number, h: number, d: number, x: number, y: number, z: number, n = 6) => Array.from({ length: n }, (_, i) => B(i % 2 ? "dark" : "yellow", len / n, h, d, x - len / 2 + (len / n) * (i + 0.5), y, z, 0));
/** Rejilla de ventilación en una cara ±Z. */
const louver = (w: number, x: number, y: number, z: number, n = 4, gap = 0.05) => Array.from({ length: n }, (_, i) => B("dark", w, 0.018, 0.03, x, y + i * gap, z, 0, [0.5, 0, 0]));

/** Carro de carga oruga: avanza hacia +Z. 1,2 m de ancho, 1,55 de largo; la plataforma, a 0,78. */
export function cartParts(): PropPart[] {
  const out: PropPart[] = [
    B("metal", 0.74, 0.24, 1.36, 0, 0.42, 0, 0.03), B("dark", 0.62, 0.16, 1.2, 0, 0.26, 0, 0.02), // chasis y panza
    B("steel", 1.12, 0.05, 1.4, 0, 0.72, 0, 0.012), B("dark", 1.06, 0.1, 1.32, 0, 0.645, 0, 0.02), // plataforma
  ];
  for (const s of [-1, 1]) {
    const x = s * 0.47;
    out.push(B("rubber", 0.2, 0.09, 1.16, x, 0.045, 0, 0.02), B("rubber", 0.2, 0.07, 1.02, x, 0.49, 0, 0.02)); // cadena, abajo y arriba
    for (const z of [-1, 1]) out.push(B("rubber", 0.2, 0.36, 0.09, x, 0.25, z * 0.64, 0.03, [z * 0.42, 0, 0]), C("steel", 0.2, 0.13, x, 0.27, z * 0.46, Z90, 12), C("dark", 0.07, 0.21, x, 0.27, z * 0.46, Z90, 8));
    for (const z of [-0.2, 0, 0.2]) out.push(C("metal", 0.1, 0.12, x, 0.16, z, Z90, 8));
    for (let i = 0; i < 6; i++) out.push(B("dark", 0.215, 0.03, 0.05, x, 0.012, -0.5 + i * 0.2, 0)); // tacos de la cadena
    out.push(B("yellow", 0.035, 0.12, 1.3, s * 0.565, 0.62, 0, 0.01), ...[-0.5, 0.5].map((z) => C("steel", 0.02, 0.02, s * 0.585, 0.62, z, Z90, 6)));
    out.push(B("steel", 0.03, 0.03, 1.1, s * 0.5, 0.79, 0, 0), B("steel", 0.04, 0.42, 0.04, s * 0.5, 0.95, -0.62, 0), B("steel", 0.04, 0.42, 0.04, s * 0.5, 0.95, 0.4, 0)); // barandilla
  }
  // Carga: cofre blindado con cinchas y bidones
  out.push(B("olive", 0.8, 0.44, 0.62, 0, 0.97, -0.24, 0.035), B("dark", 0.84, 0.06, 0.66, 0, 1.17, -0.24, 0.02), B("steel", 0.18, 0.1, 0.03, 0, 1.06, 0.08, 0.01), B("paper", 0.22, 0.12, 0.006, 0.22, 0.95, 0.073, 0));
  for (const x of [-0.26, 0.26]) out.push(B("cloth", 0.06, 0.012, 0.7, x, 1.205, -0.24, 0), B("cloth", 0.06, 0.46, 0.012, x, 0.97, 0.077, 0), B("steel", 0.09, 0.05, 0.03, x, 0.9, 0.085, 0.006));
  for (const x of [-0.22, 0.22]) out.push(C("red", 0.13, 0.4, x, 0.95, 0.26, undefined, 12), T("dark", 0.132, 0.012, x, 0.87, 0.26, X90), T("dark", 0.132, 0.012, x, 1.04, 0.26, X90), C("steel", 0.04, 0.05, x, 1.17, 0.26, undefined, 8));
  // Morro: parachoques, óptica y faros
  out.push(...stripes(1.0, 0.13, 0.07, 0, 0.42, 0.77, 8), B("dark", 0.5, 0.2, 0.16, 0, 0.6, 0.72, 0.03), B("glass", 0.34, 0.08, 0.02, 0, 0.61, 0.81, 0));
  for (const s of [-1, 1]) out.push(C("dark", 0.06, 0.07, s * 0.36, 0.6, 0.76, X90, 10), C("glow", 0.045, 0.02, s * 0.36, 0.6, 0.8, X90, 10));
  // Mástil del enlace y cables sueltos
  out.push(C("dark", 0.045, 0.1, -0.4, 0.8, -0.55, undefined, 8), C("steel", 0.016, 0.9, -0.4, 1.25, -0.55, undefined, 6), B("dark", 0.16, 0.08, 0.1, -0.4, 1.5, -0.55, 0.015));
  out.push(W("rubber", 0.016, [[-0.4, 1.46, -0.6], [-0.36, 1.1, -0.68], [-0.3, 0.78, -0.62], [-0.1, 0.6, -0.7]]), W("rubber", 0.02, [[0.2, 0.42, -0.69], [0.34, 0.3, -0.8], [0.44, 0.45, -0.68]]), ...louver(0.4, 0, 0.36, -0.69, 4, 0.055));
  return out;
}

/** Muelle de descarga: plataforma a ras de suelo (el carro sube encima) con guías, brazos y cuadro. */
export function dockParts(): PropPart[] {
  const out: PropPart[] = [B("dark", 2.3, 0.05, 2.3, 0, 0.025, 0, 0.02), B("steel", 1.7, 0.02, 2.0, 0, 0.055, 0, 0)];
  for (let i = 0; i < 7; i++) out.push(B("dark", 1.6, 0.012, 0.05, 0, 0.068, -0.84 + i * 0.28, 0));
  for (const s of [-1, 1]) {
    out.push(...stripes(2.2, 0.012, 0.1, 0, 0.058, s * 1.08, 10).map((p) => ({ ...p })), B("yellow", 0.1, 0.09, 2.0, s * 0.98, 0.09, 0, 0.02));
    out.push(B("metal", 0.2, 1.5, 0.2, s * 1.08, 0.75, -1.0, 0.03), B("dark", 0.26, 0.1, 0.26, s * 1.08, 0.05, -1.0, 0.02), B("steel", 0.08, 0.08, 0.7, s * 1.06, 1.42, -0.62, 0.015), C("steel", 0.03, 0.5, s * 0.96, 1.18, -0.5, [0.8, 0, s * 0.2], 8), B("dark", 0.14, 0.16, 0.14, s * 1.04, 1.38, -0.26, 0.02));
    out.push(...bolts(0.18, 0.4, s * 1.08, 0.5, -0.895), W("rubber", 0.022, [[s * 1.08, 1.5, -1.08], [s * 1.18, 0.9, -1.14], [s * 1.12, 0.2, -1.16], [s * 0.6, 0.06, -1.2]]));
  }
  out.push(B("dark", 0.5, 0.34, 0.12, 0, 1.36, -1.04, 0.02), B("screen", 0.4, 0.22, 0.02, 0, 1.38, -0.97, 0), B("steel", 2.0, 0.07, 0.07, 0, 1.36, -1.08, 0.01));
  return out;
}

/** Antena de enlace: armario con pantallas, mástil arriostrado y paneles. 3,3 m. */
export function antennaParts(): PropPart[] {
  const out: PropPart[] = [B("concrete", 1.16, 0.12, 1.16, 0, 0.06, 0, 0.03), B("metal", 0.78, 0.98, 0.62, 0, 0.61, 0, 0.03), B("dark", 0.84, 0.06, 0.68, 0, 1.12, 0, 0.015), B("dark", 0.8, 0.1, 0.64, 0, 0.17, 0, 0.015)];
  out.push(B("dark", 0.62, 0.36, 0.04, 0, 0.88, 0.315, 0.012), B("screen", 0.54, 0.28, 0.01, 0, 0.88, 0.338, 0), ...bolts(0.62, 0.36, 0, 0.88, 0.337), B("steel", 0.56, 0.3, 0.02, 0, 0.46, 0.315, 0.008), ...louver(0.42, 0, 0.38, 0.328, 4), ...bolts(0.56, 0.3, 0, 0.46, 0.326));
  out.push(B("steel", 0.02, 0.7, 0.4, 0.4, 0.62, 0, 0), B("dark", 0.03, 0.1, 0.03, 0.415, 0.66, 0.15, 0), B("paper", 0.012, 0.14, 0.2, -0.394, 0.8, 0.05, 0), B("yellow", 0.013, 0.05, 0.2, -0.394, 0.69, 0.05, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) out.push(B("yellow", 0.09, 0.09, 0.34, x * 0.5, 0.17, z * 0.5, 0.012, [0, (x * z * Math.PI) / 4, 0]), C("steel", 0.022, 1.36, x * 0.27, 1.62, z * 0.27, [-z * 0.32, 0, x * 0.32], 6), C("dark", 0.045, 0.06, x * 0.5, 1.16 - 0.2, z * 0.5, undefined, 8)); // riostras
  out.push(C("metal", 0.075, 1.0, 0, 1.62, 0, undefined, 12), C("steel", 0.05, 1.1, 0, 2.6, 0, undefined, 10), T("dark", 0.085, 0.018, 0, 2.1, 0, X90), T("dark", 0.09, 0.02, 0, 1.2, 0, X90));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); out.push(B("white", 0.24, 0.72, 0.07, s * 0.26, 2.72, c * 0.26, 0.018, [0, a, 0]), B("dark", 0.18, 0.05, 0.075, s * 0.262, 2.44, c * 0.262, 0, [0, a, 0]), B("steel", 0.04, 0.04, 0.22, s * 0.13, 2.9, c * 0.13, 0, [0, a, 0]), B("steel", 0.04, 0.04, 0.22, s * 0.13, 2.55, c * 0.13, 0, [0, a, 0]), W("rubber", 0.014, [[s * 0.27, 2.36, c * 0.27], [s * 0.2, 2.2, c * 0.2], [s * 0.06, 2.0, c * 0.06], [s * 0.09, 1.2, c * 0.09]])); }
  out.push(C("dark", 0.2, 0.1, 0.0, 2.2, 0.16, X90, 16, 0.4), C("steel", 0.012, 0.42, 0, 3.32, 0, undefined, 6));
  out.push(W("rubber", 0.03, [[-0.3, 0.3, -0.31], [-0.42, 0.16, -0.5], [-0.62, 0.14, -0.62], [-0.8, 0.03, -0.9]]), W("rubber", 0.024, [[0.1, 0.4, -0.31], [0.12, 0.2, -0.46], [0.3, 0.14, -0.6], [0.34, 0.03, -0.95]]));
  return out;
}

/** Reactor de sala: vasija con nervios, collarín, tuberías y tapa con los tubos de las barras. 2,5 m (3,1 con la tapa). */
export function reactorParts(): PropPart[] {
  const out: PropPart[] = [C("concrete", 1.04, 0.16, 0, 0.08, 0, undefined, 20), C("dark", 0.95, 0.12, 0, 0.21, 0, undefined, 20), C("metal", 0.74, 0.66, 0, 0.6, 0, undefined, 18), C("metal", 0.74, 0.5, 0, 2.0, 0, undefined, 18, 0.86), C("dark", 0.7, 0.14, 0, 2.31, 0, undefined, 18), C("steel", 0.56, 0.1, 0, 2.43, 0, undefined, 16)];
  out.push(C("steel", 0.84, 0.08, 0, 0.95, 0, undefined, 20), C("steel", 0.84, 0.08, 0, 1.72, 0, undefined, 20));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, s = Math.sin(a), c = Math.cos(a); out.push(B("dark", 0.13, 0.74, 0.16, s * 0.76, 1.335, c * 0.76, 0.015, [0, a, 0]), B("metal", 0.1, 0.6, 0.12, s * 0.78, 0.6, c * 0.78, 0, [0, a, 0]), C("steel", 0.026, 0.05, s * 0.8, 1.78, c * 0.8, undefined, 6)); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); out.push(C("dark", 0.1, 0.12, s * 0.32, 2.52, c * 0.32, undefined, 10), T("steel", 0.1, 0.014, s * 0.32, 2.58, c * 0.32, X90)); } // bocas de las barras
  for (const [sx, y] of [[-1, 0.42], [1, 0.62]] as const) out.push({ shape: "tube", role: "pipe", r: 0.09, seg: 9, x: 0, y: 0, z: 0, pts: [[sx * 0.6, y, -0.36], [sx * 0.92, y, -0.52], [sx * 0.98, y + 0.4, -0.55], [sx * 0.9, y + 1.0, -0.5], [sx * 0.5, 2.16, -0.34]] }, C("steel", 0.13, 0.05, sx * 0.97, y + 0.62, -0.55, undefined, 10));
  out.push(B("dark", 0.52, 0.42, 0.1, 0, 0.62, 0.74, 0.02), B("screen", 0.4, 0.2, 0.012, 0, 0.7, 0.797, 0), B("steel", 0.4, 0.05, 0.02, 0, 0.52, 0.795, 0), ...bolts(0.52, 0.42, 0, 0.62, 0.797), B("yellow", 0.34, 0.26, 0.012, 0, 2.0, 0.71, 0, [-0.21, 0, 0]), B("dark", 0.2, 0.05, 0.014, 0, 2.02, 0.716, 0, [-0.21, 0, 0]));
  for (const s of [-1, 1]) out.push(W("rubber", 0.028, [[s * 0.2, 0.44, 0.78], [s * 0.36, 0.26, 0.92], [s * 0.7, 0.17, 0.86], [s * 1.1, 0.03, 0.74]]), C("steel", 0.018, 0.7, s * 0.6, 2.8 - 0.14, -0.2, [0, 0, s * 0.3], 6));
  return out;
}

/** Columna de válvula: tubería con bridas, manómetro y placa. El volante va aparte (a 1,02 m, mirando a +Z). */
export function valveParts(): PropPart[] {
  const out: PropPart[] = [B("concrete", 0.6, 0.08, 0.6, 0, 0.04, 0, 0.02), C("pipe", 0.12, 0.8, 0, 0.48, -0.08, undefined, 14), C("steel", 0.19, 0.05, 0, 0.11, -0.08, undefined, 14), C("steel", 0.19, 0.05, 0, 0.86, -0.08, undefined, 14), C("red", 0.16, 0.26, 0, 1.0, -0.08, undefined, 14), C("dark", 0.07, 0.22, 0, 1.02, 0.08, X90, 10), C("steel", 0.03, 0.2, 0, 1.02, 0.2, X90, 8)];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; for (const y of [0.15, 0.9]) out.push(C("dark", 0.018, 0.04, Math.sin(a) * 0.16, y, -0.08 + Math.cos(a) * 0.16, undefined, 6)); }
  out.push({ shape: "tube", role: "pipe", r: 0.075, seg: 10, x: 0, y: 0, z: 0, pts: [[0, 1.1, -0.08], [0, 1.3, -0.1], [-0.12, 1.42, -0.14], [-0.26, 1.3, -0.18], [-0.28, 0.9, -0.2], [-0.28, 0.06, -0.2]] }, C("steel", 0.11, 0.04, -0.28, 0.7, -0.2, undefined, 10));
  out.push(C("dark", 0.09, 0.05, 0.2, 1.26, 0.0, X90, 14), C("white", 0.078, 0.01, 0.2, 1.26, 0.028, X90, 14), B("red", 0.01, 0.06, 0.006, 0.215, 1.275, 0.036, 0, [0, 0, -0.6]), C("steel", 0.016, 0.2, 0.12, 1.16, -0.02, [0, 0, -0.8], 6));
  out.push(B("yellow", 0.26, 0.17, 0.014, 0.0, 0.62, 0.06, 0.004), B("dark", 0.2, 0.03, 0.004, 0, 0.65, 0.069, 0), B("dark", 0.14, 0.025, 0.004, 0, 0.6, 0.069, 0), W("rubber", 0.014, [[0.2, 1.17, 0], [0.26, 0.8, 0.02], [0.2, 0.3, 0.05], [0.28, 0.09, 0.1]]));
  return out;
}

/** Consola de mando: pupitre inclinado, monitor doble, botonera y haz de cables. */
export function consoleParts(): PropPart[] {
  const out: PropPart[] = [B("dark", 0.98, 0.1, 0.62, 0, 0.05, -0.04, 0.02), B("metal", 0.9, 0.72, 0.5, 0, 0.45, -0.06, 0.03, undefined, 0.95), B("steel", 0.92, 0.05, 0.5, 0, 0.87, 0.04, 0.012, [0.3, 0, 0]), B("dark", 0.84, 0.02, 0.4, 0, 0.9, 0.05, 0, [0.3, 0, 0])];
  for (const s of [-1, 1]) out.push(B("dark", 0.46, 0.36, 0.05, s * 0.235, 1.22, -0.16, 0.014, [-0.12, -s * 0.16, 0]), B("screen", 0.4, 0.29, 0.012, s * 0.23, 1.224, -0.13, 0, [-0.12, -s * 0.16, 0]), B("steel", 0.05, 0.26, 0.05, s * 0.2, 1.0, -0.22, 0), B("yellow", 0.03, 0.6, 0.02, s * 0.44, 0.45, 0.2, 0));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) if ((i * 7 + r * 3) % 5) out.push(B((i + r) % 4 ? "metal" : (i + r) % 8 ? "yellow" : "red", 0.052, 0.024, 0.042, -0.3 + i * 0.066, 0.945 - r * 0.026, -0.04 + r * 0.075, 0, [0.3, 0, 0]));
  out.push(C("dark", 0.03, 0.05, 0.36, 0.93, 0.04, [0.3, 0, 0], 8), C("steel", 0.012, 0.1, 0.36, 0.98, 0.06, [0.3, 0, 0], 6), C("red", 0.022, 0.03, 0.36, 1.03, 0.075, [0.3, 0, 0], 8));
  out.push(B("steel", 0.6, 0.4, 0.016, 0, 0.42, 0.195, 0.006), ...bolts(0.6, 0.4, 0, 0.42, 0.205), ...louver(0.44, 0, 0.32, 0.206, 5), B("paper", 0.16, 0.1, 0.006, 0.18, 0.68, 0.2, 0));
  for (const x of [-0.3, -0.1, 0.24]) out.push(W("rubber", 0.022, [[x, 0.7, -0.3], [x * 1.1, 0.35, -0.42], [x * 1.3, 0.06, -0.46], [x * 1.9, 0.03, -0.72]]));
  out.push(C("dark", 0.05, 0.03, -0.36, 1.45, -0.18, undefined, 10), C("steel", 0.02, 0.07, -0.36, 1.41, -0.18, undefined, 8));
  return out;
}

/** Seccionador general: armario eléctrico de 1,9 m. La palanca va aparte (eje a 1,18 m, a la derecha). */
export function breakerParts(): PropPart[] {
  const out: PropPart[] = [B("dark", 0.84, 0.1, 0.46, 0, 0.05, 0, 0.02), B("blue", 0.78, 1.66, 0.38, 0, 0.92, 0, 0.03), B("dark", 0.82, 0.08, 0.42, 0, 1.79, 0, 0.02), B("steel", 0.52, 1.36, 0.02, -0.08, 0.96, 0.195, 0.008), ...bolts(0.52, 1.36, -0.08, 0.96, 0.206), B("dark", 0.03, 0.18, 0.04, -0.28, 0.95, 0.215, 0.008)];
  for (const y of [0.5, 1.42]) out.push(B("steel", 0.05, 0.14, 0.03, 0.2, y, 0.2, 0.006));
  out.push(B("dark", 0.34, 0.24, 0.03, -0.08, 1.42, 0.21, 0.01), ...[-0.08, 0.08].flatMap((x) => [C("white", 0.062, 0.01, -0.08 + x, 1.43, 0.23, X90, 14), T("steel", 0.064, 0.008, -0.08 + x, 1.43, 0.232), B("red", 0.007, 0.05, 0.004, -0.08 + x, 1.445, 0.237, 0, [0, 0, 0.5])]));
  out.push(B("yellow", 0.24, 0.24, 0.008, -0.08, 0.98, 0.208, 0, [0, 0, Math.PI / 4]), B("dark", 0.045, 0.11, 0.005, -0.08, 1.0, 0.214, 0, [0, 0, -0.35]), B("dark", 0.045, 0.1, 0.005, -0.07, 0.95, 0.214, 0, [0, 0, -0.35]), ...louver(0.34, -0.08, 0.38, 0.207, 5), ...stripes(0.78, 0.07, 0.012, 0, 0.15, 0.2, 8));
  out.push(B("dark", 0.13, 0.6, 0.05, 0.3, 1.18, 0.205, 0.012), B("paper", 0.09, 0.05, 0.006, 0.3, 1.52, 0.2, 0), B("paper", 0.09, 0.05, 0.006, 0.3, 0.84, 0.2, 0));
  for (const x of [-0.24, 0, 0.24]) out.push(C("pipe", 0.045, 0.7, x, 2.15, -0.04, undefined, 10), C("steel", 0.062, 0.05, x, 1.85, -0.04, undefined, 10), W("rubber", 0.018, [[x, 2.48, -0.04], [x * 1.2, 2.6, -0.1], [x * 1.5, 2.44, -0.2], [x * 1.4, 1.9, -0.24]]));
  return out;
}

/** Repetidor: poste con caja abierta, tarjetas y antena corta. */
export function relayParts(): PropPart[] {
  const out: PropPart[] = [B("concrete", 0.56, 0.08, 0.5, 0, 0.04, 0, 0.02), C("metal", 0.06, 0.8, 0, 0.46, -0.06, undefined, 12), T("steel", 0.075, 0.018, 0, 0.1, -0.06, X90), B("olive", 0.5, 0.6, 0.08, 0, 1.02, -0.12, 0.015)];
  for (const [w, h, x, y] of [[0.5, 0.03, 0, 1.31], [0.5, 0.03, 0, 0.73], [0.03, 0.6, -0.235, 1.02], [0.03, 0.6, 0.235, 1.02]] as const) out.push(B("olive", w, h, 0.22, x, y, 0.0, 0.006));
  out.push({ ...B("olive", 0.46, 0.58, 0.025, 0.23, 0, 0, 0.008), grp: { at: [0.25, 1.02, 0.11], rot: [0, -1.05, 0] } }, { ...B("paper", 0.2, 0.26, 0.004, 0.24, 0.06, -0.016, 0), grp: { at: [0.25, 1.02, 0.11], rot: [0, -1.05, 0] } });
  for (let i = 0; i < 4; i++) out.push(B(i % 2 ? "olive" : "dark", 0.36, 0.09, 0.12, 0, 0.82 + i * 0.12, -0.02, 0.004), B("steel", 0.3, 0.012, 0.012, 0, 0.865 + i * 0.12, 0.045, 0), ...[-0.12, -0.04, 0.05].map((x) => B("warm", 0.03, 0.03, 0.02, x, 0.82 + i * 0.12, 0.046, 0)));
  out.push(W("red", 0.01, [[0.16, 0.82, 0.05], [0.22, 0.95, 0.12], [0.12, 1.08, 0.06]]), W("yellow", 0.01, [[0.16, 0.95, 0.05], [0.24, 0.8, 0.13], [0.1, 0.72, 0.1], [0.05, 0.4, 0.02]]), W("rubber", 0.02, [[-0.1, 0.72, 0], [-0.12, 0.5, 0.04], [-0.16, 0.12, 0.06], [-0.4, 0.03, 0.2]]));
  out.push(C("steel", 0.02, 0.4, -0.16, 1.52, -0.06, undefined, 8), C("dark", 0.035, 0.1, -0.16, 1.37, -0.06, undefined, 8), T("dark", 0.06, 0.01, -0.16, 1.62, -0.06, X90), T("dark", 0.045, 0.01, -0.16, 1.68, -0.06, X90));
  return out;
}

// ---------- Partes móviles ----------
/** Volante de la válvula, centrado en su eje (gira en Z). */
export const wheelParts = (): PropPart[] => [T("red", 0.2, 0.024, 0, 0, 0), C("steel", 0.045, 0.05, 0, 0, 0, X90, 10), ...[0, 1, 2].map((i) => C("red", 0.014, 0.38, 0, 0, 0, [0, 0, (i * Math.PI) / 3], 6)), C("dark", 0.03, 0.06, 0.2, 0, 0.03, X90, 8)];
/** Palanca del seccionador, con el eje en el origen (gira en X). */
export const leverParts = (): PropPart[] => [C("steel", 0.045, 0.12, 0, 0, 0.02, Z90, 10), B("steel", 0.045, 0.34, 0.03, 0, 0.17, 0.05, 0.008), C("red", 0.032, 0.2, 0, 0.35, 0.06, Z90, 10)];
/** Las cuatro barras de control con su yugo (bajan 0,42 m). */
export const rodParts = (): PropPart[] => [...[0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI * 2; return C("steel", 0.045, 0.62, Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32, undefined, 10); }), B("yellow", 0.76, 0.06, 0.1, 0, 0.33, 0, 0.012), B("yellow", 0.1, 0.06, 0.76, 0, 0.33, 0, 0.012), C("dark", 0.09, 0.12, 0, 0.36, 0, undefined, 10)];
