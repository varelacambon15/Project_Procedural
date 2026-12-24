// Ocio del hall (24/12, encargo de Intendencia): las cuentas de la máquina de impacto, la canasta, las cápsulas diarias, la
// gramola, la consola de ambiente, los hologramas y el perro robot, y lo que se guarda de todo ello. Sin Three.js ni DOM.

export type Mood = "normal" | "noche" | "lluvia" | "fiesta";
export const MOODS: readonly Mood[] = ["normal", "noche", "lluvia", "fiesta"];
/** Discos de la gramola (null = la música de siempre del hall). Todos son pistas que ya trae el juego. */
export const DISCOS: readonly (string | null)[] = [null, "t1", "s1", "r1", "p1", "i2", "d2", "j1"];
export type HoloQue = "a" | "b" | "jefe";
export type PerroModo = "pasea" | "sigue" | "sentado";
export const PERRO_MODOS: readonly PerroModo[] = ["pasea", "sigue", "sentado"];
export const BAILES = 3;

/** Lo que recuerda el hall. Su sola presencia en la partida dice que se empezó (o se cargó ya) con el armero a la venta. */
export interface Ocio {
  /** Récord de la máquina de impacto (kg) y arma con la que se hizo. */ golpe: number; golpeCon: string;
  /** Canasta: mejor racha y canastas totales. */ racha: number; canastas: number;
  /** Cápsula diaria: último día cobrado (AAAA-MM-DD), días seguidos y total ganado. */ capDia: string; capRacha: number; capTotal: number;
  disco: string | null; mood: Mood; baile: number; holo: HoloQue; perro: PerroModo;
}
export const nuevoOcio = (): Ocio => ({ golpe: 0, golpeCon: "", racha: 0, canastas: 0, capDia: "", capRacha: 0, capTotal: 0, disco: null, mood: "normal", baile: 0, holo: "a", perro: "pasea" });
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
/** Lee lo guardado campo a campo: lo dañado vuelve a su valor de fábrica y el resto se conserva. */
export function leeOcio(raw: unknown): Ocio {
  const o = nuevoOcio(); if (!obj(raw)) return o;
  const n = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0), de = <T,>(v: unknown, l: readonly T[], d: T) => (l.includes(v as T) ? (v as T) : d);
  o.golpe = n(raw.golpe, GOLPE_MAX); o.golpeCon = typeof raw.golpeCon === "string" ? raw.golpeCon.slice(0, 40) : ""; o.racha = n(raw.racha); o.canastas = n(raw.canastas);
  o.capDia = typeof raw.capDia === "string" && /^\d{4}-\d\d-\d\d$/.test(raw.capDia) ? raw.capDia : ""; o.capRacha = n(raw.capRacha); o.capTotal = n(raw.capTotal);
  o.disco = de(raw.disco, DISCOS, null); o.mood = de(raw.mood, MOODS, "normal"); o.baile = n(raw.baile, BAILES - 1); o.holo = de(raw.holo, ["a", "b", "jefe"] as const, "a"); o.perro = de(raw.perro, PERRO_MODOS, "pasea");
  return o;
}
/** El armero era de serie hasta esta versión: las partidas sin `ocio` lo conservan (van con él comprado); las nuevas lo compran. */
export function conArmero(furniture: readonly string[], ocio: unknown): string[] {
  return obj(ocio) || furniture.includes("rack") ? [...furniture] : [...furniture, "rack"];
}

// ---------- Máquina de impacto ----------
export const GOLPE_MAX = 999;
/** Aguja del medidor (0–1): va y viene cada vez más deprisa cuanto más cerca del máximo está el récord. */
export const aguja = (t: number, record = 0) => 0.5 - 0.5 * Math.cos(t * (2.6 + 1.9 * Math.min(1, record / 700)));
/** Fuerza de un golpe en kg: pega lo que pegue el arma, pero manda el momento (`punto` = altura de la aguja) y ayuda llegar corriendo. */
export function fuerza(dano: number, punto: number, velocidad: number): number {
  const base = 190 + 46 * Math.sqrt(Math.max(1, dano)), p = Math.max(0, Math.min(1, punto));
  return Math.min(GOLPE_MAX, Math.round(base * (0.35 + 0.75 * p * p) * (1 + 0.035 * Math.max(0, Math.min(8, velocidad)))));
}
/** Categoría del golpe (0–5) para el rótulo de la pantalla. */
export const rango = (kg: number) => (kg >= 720 ? 5 : kg >= 560 ? 4 : kg >= 400 ? 3 : kg >= 260 ? 2 : kg >= 140 ? 1 : 0);

// ---------- Cápsulas ----------
/** Día local en AAAA-MM-DD. */
export const diaDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Días naturales entre dos fechas AAAA-MM-DD (NaN si falta alguna). */
export const diasEntre = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
/** Premios (créditos del juego), su peso en el sorteo y el color de la cápsula. */
export const PREMIOS = [{ cr: 50, peso: 46, color: 0x8a97a3 }, { cr: 100, peso: 32, color: 0x4f86a8 }, { cr: 200, peso: 16, color: 0xc2601e }, { cr: 500, peso: 6, color: 0xd9b24a }] as const;
export const capLibre = (o: Ocio, hoy: string) => o.capDia !== hoy && !(diasEntre(o.capDia, hoy) < 0); // (atrasar el reloj no da otra)
/** Saca la cápsula del día: apunta la fecha y devuelve el premio (hasta un 50 % más por días seguidos). null = ya se ha sacado. */
export function sacaCapsula(o: Ocio, hoy: string, rnd: () => number = Math.random): { cr: number; nivel: number; racha: number } | null {
  if (!capLibre(o, hoy)) return null;
  const total = PREMIOS.reduce((s, p) => s + p.peso, 0); let x = rnd() * total, nivel = 0; while (nivel < PREMIOS.length - 1 && (x -= PREMIOS[nivel].peso) >= 0) nivel++;
  o.capRacha = diasEntre(o.capDia, hoy) === 1 ? o.capRacha + 1 : 1; o.capDia = hoy;
  const cr = Math.round((PREMIOS[nivel].cr * (1 + 0.1 * Math.min(5, o.capRacha - 1))) / 5) * 5; o.capTotal += cr; return { cr, nivel, racha: o.capRacha };
}

// ---------- Canasta ----------
export interface V3 { x: number; y: number; z: number }
export interface Caja { min: V3; max: V3 }
/** Aro: centro, y hacia dónde mira el tablero (unitario en horizontal). El tablero queda a `TABLERO` del centro del aro. */
export interface Aro extends V3 { nx: number; nz: number }
export interface Pelota { p: V3; v: V3; /** Pasó por encima del aro hacia abajo. */ dentro: boolean; quieta: number }
export const R_PELOTA = 0.12, R_ARO = 0.235, TABLERO = 0.36, TAB = { w: 1.4, y0: -0.12, y1: 0.86, g: 0.05 } as const, G = 9.8;
export type Toque = "suelo" | "tablero" | "aro" | "pared" | "canasta";

/** Un paso de la pelota (subpasos de 1/180 s): bota en suelo, paredes y muebles, da en tablero y aro, y avisa si entra. */
export function pasoPelota(b: Pelota, dt: number, aro: Aro, cajas: readonly Caja[], sala: Caja): { que: Toque; k: number }[] {
  const out: { que: Toque; k: number }[] = [], n = Math.max(1, Math.ceil(dt * 180)), h = dt / n, { p, v } = b;
  const bota = (nx: number, ny: number, nz: number, hondo: number, rest: number, que: Toque) => {
    p.x += nx * hondo; p.y += ny * hondo; p.z += nz * hondo; const vn = v.x * nx + v.y * ny + v.z * nz; if (vn >= 0) return;
    const j = -(1 + rest) * vn; v.x += nx * j; v.y += ny * j; v.z += nz * j; const roce = que === "suelo" ? 0.985 : 0.94; if (ny > 0.5) { v.x *= roce; v.z *= roce; } if (-vn > 0.5) out.push({ que, k: Math.min(1, -vn / 7) });
  };
  for (let i = 0; i < n; i++) {
    v.y -= G * h; const y0 = p.y; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    if (p.y < sala.min.y + R_PELOTA) { bota(0, 1, 0, sala.min.y + R_PELOTA - p.y, Math.abs(v.y) < 0.6 ? 0 : 0.72, "suelo"); const f = Math.exp(-h * 0.7); v.x *= f; v.z *= f; }
    if (p.y > sala.max.y - R_PELOTA) bota(0, -1, 0, p.y - sala.max.y + R_PELOTA, 0.5, "pared");
    if (p.x < sala.min.x + R_PELOTA) bota(1, 0, 0, sala.min.x + R_PELOTA - p.x, 0.65, "pared"); else if (p.x > sala.max.x - R_PELOTA) bota(-1, 0, 0, p.x - sala.max.x + R_PELOTA, 0.65, "pared");
    if (p.z < sala.min.z + R_PELOTA) bota(0, 0, 1, sala.min.z + R_PELOTA - p.z, 0.65, "pared"); else if (p.z > sala.max.z - R_PELOTA) bota(0, 0, -1, p.z - sala.max.z + R_PELOTA, 0.65, "pared");
    for (const c of cajas) {
      const qx = Math.max(c.min.x, Math.min(c.max.x, p.x)), qy = Math.max(c.min.y, Math.min(c.max.y, p.y)), qz = Math.max(c.min.z, Math.min(c.max.z, p.z)), dx = p.x - qx, dy = p.y - qy, dz = p.z - qz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R_PELOTA * R_PELOTA) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); bota(dx / d, dy / d, dz / d, R_PELOTA - d, 0.62, dy / d > 0.7 ? "suelo" : "pared"); }
      else { // (dentro de la caja: sale por la cara más cercana)
        const l = [p.x - c.min.x, c.max.x - p.x, p.y - c.min.y, c.max.y - p.y, p.z - c.min.z, c.max.z - p.z], m = l.indexOf(Math.min(...l)), s = m % 2 ? 1 : -1; bota(m < 2 ? s : 0, m === 2 || m === 3 ? s : 0, m > 3 ? s : 0, l[m] + R_PELOTA, 0.4, "pared");
      }
    }
    // Tablero: caja fina en el sistema del aro (u: a lo ancho, w: hacia delante)
    const rx = p.x - aro.x, ry = p.y - aro.y, rz = p.z - aro.z, w = rx * aro.nx + rz * aro.nz, u = rx * aro.nz - rz * aro.nx;
    { const cu = Math.max(-TAB.w / 2, Math.min(TAB.w / 2, u)), cy = Math.max(TAB.y0, Math.min(TAB.y1, ry)), cw = Math.max(-TABLERO - TAB.g, Math.min(-TABLERO, w)), du = u - cu, dy = ry - cy, dw = w - cw, d = Math.hypot(du, dy, dw);
      if (d < R_PELOTA && d > 1e-6) bota((du * aro.nz + dw * aro.nx) / d, dy / d, (-du * aro.nx + dw * aro.nz) / d, R_PELOTA - d, 0.6, "tablero"); }
    // Aro: el punto del círculo más cercano
    const rh = Math.hypot(rx, rz); if (rh > 1e-6) { const ax = p.x - (aro.x + (rx / rh) * R_ARO), az = p.z - (aro.z + (rz / rh) * R_ARO), d = Math.hypot(ax, ry, az), R = R_PELOTA + 0.012; if (d < R && d > 1e-6) bota(ax / d, ry / d, az / d, R - d, 0.45, "aro"); }
    const h2 = Math.hypot(p.x - aro.x, p.z - aro.z);
    if (y0 >= aro.y && p.y < aro.y && h2 < R_ARO - 0.05) { b.dentro = true; v.x *= 0.35; v.z *= 0.35; v.y *= 0.55; out.push({ que: "canasta", k: 1 }); } // (la red la frena)
  }
  b.quieta = Math.hypot(v.x, v.z) < 0.12 && Math.abs(v.y) < 0.5 && p.y < sala.min.y + 0.5 ? b.quieta + dt : 0; return out;
}
/** Velocidad que lleva la pelota de `o` al centro del aro con un arco natural (más tendido cuanto más lejos). */
export function tiroJusto(o: V3, aro: V3): V3 {
  const dx = aro.x - o.x, dz = aro.z - o.z, d = Math.max(0.4, Math.hypot(dx, dz)), dy = aro.y + 0.02 - o.y, a = Math.max(0.9, 1.15 - d * 0.022, Math.atan2(dy, d) + 0.32), c = Math.cos(a), v = Math.sqrt((G * d * d) / (2 * c * c * Math.max(0.05, d * Math.tan(a) - dy)));
  return { x: (dx / d) * v * c, y: v * Math.sin(a), z: (dz / d) * v * c };
}
/** Lanzamiento según la mirada (unitaria). Mirando al aro entra; cuanto más te apartas, más se nota el fallo. Mirando a otro lado, un pase. */
export function lanza(o: V3, mira: V3, aro: V3): { v: V3; tiro: boolean } {
  const tx = aro.x - o.x, ty = aro.y + 0.15 - o.y, tz = aro.z - o.z, d = Math.hypot(tx, tz) || 1e-6, dl = Math.hypot(mira.x, mira.z) || 1e-6;
  const yaw = Math.atan2((mira.x * tz - mira.z * tx) / (dl * d), (mira.x * tx + mira.z * tz) / (dl * d)), pitch = Math.atan2(mira.y, dl) - Math.atan2(ty, d);
  if (Math.abs(yaw) > 0.42 || Math.abs(pitch) > 0.5 || d > 16) return { v: { x: mira.x * 7.5, y: mira.y * 7.5 + 2.2, z: mira.z * 7.5 }, tiro: false };
  const v = tiroJusto(o, aro), muerta = (x: number, m: number) => Math.sign(x) * Math.max(0, Math.abs(x) - m), ey = muerta(yaw, 0.045) * 0.8, k = 1 + muerta(pitch, 0.09) * 0.55, c = Math.cos(ey), s = Math.sin(ey); // (margen de unos 3° a los lados y 5° arriba o abajo)
  return { v: { x: (v.x * c + v.z * s) * k, y: v.y * k, z: (v.z * c - v.x * s) * k }, tiro: true };
}
/** Puntos de una canasta según desde dónde se lanzó. */
export const puntosDe = (dist: number) => (dist > 6.25 ? 3 : dist > 1.2 ? 2 : 1);
