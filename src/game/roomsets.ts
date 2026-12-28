// Salas temáticas nuevas (encargo «salas de todos los tipos»): convenciones tomadas de Doom 3, System Shock 2,
// Half-Life y Coded Arms — pieza central reconocible, dos alturas, pared con nervios y paneles, coberturas de 1,1-1,3 m
// y un color de acento propio en materiales emisivos (sin luces nuevas). Cada función devuelve coberturas (cajas que
// el generador y los colliders ya entienden) y decoración (mallas sin colisión) que raid.ts dibuja.
import type { DoorSide, RaidBox, RaidRoom, RoomStyle } from "./raidgen";

export const ROOMSET_STYLES = ["trial", "medbay", "reactorcore", "freight", "greenhouse", "mess", "pipes", "datahall", "glitch"] as const;
export type RoomSetStyle = typeof ROOMSET_STYLES[number];
/** ¿Este estilo lo monta roomsets (y no el atrezo genérico de raidgen)? */
export const isRoomSet = (s: RoomStyle): s is RoomSetStyle => (ROOMSET_STYLES as readonly string[]).includes(s);

/** Temas de incursión compatibles con cada sala (el tema decide qué le pega). */
export const ROOMSET_THEMES: Record<string, RoomSetStyle[]> = {
  datacore: ["datahall", "reactorcore", "pipes", "trial"],
  foundry: ["freight", "pipes", "reactorcore", "trial"],
  labyrinth: ["mess", "pipes", "datahall", "trial"],
  arena: ["trial", "glitch", "reactorcore", "freight"],
  biolab: ["greenhouse", "medbay", "datahall", "trial"],
  archive: ["datahall", "mess", "trial", "medbay"],
  reactor: ["reactorcore", "pipes", "freight", "trial"],
  skyline: ["freight", "trial", "glitch", "mess"],
  nexus: [...ROOMSET_STYLES],
  citadel: ["reactorcore", "glitch", "datahall", "medbay"],
};

export type DecoRole = "metal" | "dark" | "pipe" | "glass" | "accent" | "screen" | "glow" | "green" | "warm";
export interface DecoSpec {
  shape: "box" | "cyl" | "torus" | "plane";
  role: DecoRole;
  x: number; y: number; z: number;
  w?: number; h?: number; d?: number; r?: number; r2?: number;
  rot?: [number, number, number];
}
export interface RoomSetBuild { covers: RaidBox[]; deco: DecoSpec[]; h: number; accent: number }

/** Acentos propios de cada sala (emisivos; el resto de la paleta viene del tema). */
const ACCENT: Record<RoomSetStyle, number> = {
  trial: 0x66d8ff, medbay: 0x4affd0, reactorcore: 0xffa020, freight: 0xffc040, greenhouse: 0xc060ff,
  mess: 0xff9a60, pipes: 0xff7030, datahall: 0x30e0ff, glitch: 0xff40c0,
};

/** Constructor con reglas de planta: todo dentro de la sala, fuera de las franjas de puerta y sin solaparse. */
export class Build {
  covers: RaidBox[] = [];
  deco: DecoSpec[] = [];
  constructor(public room: RaidRoom, public doors: DoorSide[], public rng: () => number, public accent: number, public h: number, public doorWidths: Partial<Record<DoorSide, number>> = {}) {}
  private doorLane(x: number, z: number, w: number, d: number, pad = 0.4) {
    const { cx, cz, w: W, d: D } = this.room;
    return this.doors.some((sd) => {
      const along = sd === "n" || sd === "s" ? w : d;
      const half = (this.doorWidths[sd] ?? 5) / 2 + along / 2 + pad; // (ancho real de la boca: con pasillos de 9–10 m, 2,5 m dejaba armarios en la entrada; y la huella a lo largo de la pared es w en n/s y d en e/w)
      const wall = sd === "n" ? cz + D / 2 - 2.8 : sd === "s" ? cz - D / 2 + 2.8 : sd === "e" ? cx + W / 2 - 2.8 : cx - W / 2 + 2.8;
      return sd === "n" || sd === "s"
        ? Math.abs(x - cx) < half && Math.abs(z - wall) < 2.8 + d / 2 + pad
        : Math.abs(z - cz) < half && Math.abs(x - wall) < 2.8 + w / 2 + pad;
    });
  }
  private outside(x: number, z: number, w: number, d: number) {
    return Math.abs(x - this.room.cx) + w / 2 <= this.room.w / 2 - 0.6 && Math.abs(z - this.room.cz) + d / 2 <= this.room.d / 2 - 0.6;
  }
  private overlap(c: RaidBox) {
    const y0 = c.y ?? 0;
    return this.covers.some((o) => {
      if (o.kind === "hazard") return false;
      const oy = o.y ?? 0;
      return Math.abs(o.x - c.x) < (o.w + c.w) / 2 - 0.02 && Math.abs(o.z - c.z) < (o.d + c.d) / 2 - 0.02 && Math.min(oy + o.h, y0 + c.h) - Math.max(oy, y0) > 0.02;
    });
  }
  /** ¿Encajaría `add` sin colocarla? (para decidir antes de comprometer una pieza que arrastra otras). */
  fits(c: RaidBox): boolean {
    if (!this.outside(c.x, c.z, c.w, c.d) || this.doorLane(c.x, c.z, c.w, c.d)) return false;
    // (el suelo pintado del foso no ocupa volumen: se pisa y no estorba a la máquina central)
    return c.kind === "hazard" || !this.overlap(c);
  }
  /** Coloca una cobertura si cabe; devuelve si lo consiguió. */
  add(c: RaidBox): boolean {
    if (!this.fits(c)) return false;
    this.covers.push(c);
    return true;
  }
  /** Pieza central mínima para salas pequeñas: no mira las franjas de puerta (queda en el centro, con paso alrededor). */
  force(c: RaidBox): boolean {
    if (!this.outside(c.x, c.z, c.w, c.d) || this.overlap(c)) return false;
    this.covers.push(c);
    return true;
  }
  /** Intenta una pieza central escalando hacia abajo hasta que quepa (las salas pequeñas conservan su centro). */
  big(make: (k: number) => RaidBox, k = 1): boolean {
    for (let i = 0; i < 6; i++, k *= 0.85) if (this.add(make(k))) return true;
    return false;
  }
  decoBox(w: number, h: number, d: number, x: number, y: number, z: number, role: DecoRole, rot?: [number, number, number]) {
    this.deco.push({ shape: "box", role, x, y, z, w, h, d, rot });
  }
  decoCyl(r: number, h: number, x: number, y: number, z: number, role: DecoRole, rot?: [number, number, number]) {
    this.deco.push({ shape: "cyl", role, x, y, z, r, h, rot });
  }
  decoTorus(r: number, r2: number, x: number, y: number, z: number, role: DecoRole, rot?: [number, number, number]) {
    this.deco.push({ shape: "torus", role, x, y, z, r, r2, rot });
  }
  decoPlane(w: number, d: number, x: number, y: number, z: number, role: DecoRole) {
    this.deco.push({ shape: "plane", role, x, y, z, w, d });
  }
  /** Escalera de 0,4 m que sube a una losa de altura `top`; devuelve la posición del borde de la losa. */
  stairs(x: number, z: number, dirX: number, dirZ: number, top: number, width = 1.8): boolean {
    const steps = Math.round(top / 0.4), sl = 0.8;
    let any = false;
    for (let k = 1; k < steps; k++) {
      const dist = (steps - k - 0.5) * sl + 0.1;
      any = this.add({ x: x + dirX * dist, z: z + dirZ * dist, w: dirZ ? width : sl, d: dirX ? width : sl, h: k * 0.4, kind: "step" }) || any;
    }
    return any;
  }
  /** ¿Cabe la escalera de `stairs()` entera (todos los escalones) sin salirse, sin pisar franja de puerta ni solapar? */
  stairsFit(x: number, z: number, dirX: number, dirZ: number, top: number, width = 1.8): boolean {
    const steps = Math.round(top / 0.4), sl = 0.8;
    for (let k = 1; k < steps; k++) {
      const dist = (steps - k - 0.5) * sl + 0.1;
      const c: RaidBox = { x: x + dirX * dist, z: z + dirZ * dist, w: dirZ ? width : sl, d: dirX ? width : sl, h: k * 0.4, kind: "step" };
      if (!this.outside(c.x, c.z, c.w, c.d) || this.doorLane(c.x, c.z, c.w, c.d) || this.overlap(c)) return false;
    }
    return true;
  }
  /** Pared trabajada (Doom 3): nervios verticales a intervalo fijo, paneles hundidos y conductos arriba. */
  wallWork(step = 3.4) {
    const { cx, cz, w, d } = this.room, H = this.h;
    for (const [s, alongX] of [[1, true], [-1, true], [1, false], [-1, false]] as const) {
      const len = alongX ? w : d, off = (alongX ? d : w) / 2 - 0.35;
      const pos = alongX ? cz + s * off : cx + s * off;
      for (let t = -len / 2 + 1.6; t <= len / 2 - 1.6; t += step) {
        const x = alongX ? cx + t : pos, z = alongX ? pos : cz + t;
        // (nervio: pilar plano de pared a techo; el panel hundido entre nervios queda más oscuro)
        this.decoBox(alongX ? 0.34 : 0.24, H - 0.2, alongX ? 0.24 : 0.34, x, H / 2, z, "dark");
        if (Math.abs(t) > 3.2) this.decoBox(alongX ? step - 0.6 : 0.12, H * 0.42, alongX ? 0.12 : step - 0.6, alongX ? cx + t + step / 2 : pos - s * 0.06, H * 0.55, alongX ? pos - s * 0.06 : cz + t + step / 2, "metal");
      }
      // (tuberías y cables por lo alto)
      this.decoCyl(0.14, len - 2, alongX ? cx : pos - s * 0.25, H - 0.7, alongX ? pos - s * 0.25 : cz, "pipe", [0, 0, alongX ? Math.PI / 2 : 0]);
      if (alongX) this.decoCyl(0.1, len - 2, cx, H - 1.05, pos - s * 0.42, "pipe", [0, 0, Math.PI / 2]);
    }
  }
  /** Balcón/losa elevada en una pared sin puerta, con escalera. Da el segundo nivel. */
  balcony(top = 2.8, depth = 3.4) {
    // (la losa y los escalones van en pasos de 0,4 m: el alto se ajusta a la rejilla para que el último escalón
    //  quede a 0,4 m de la losa — sin esto el tiro final era de 0,2 m y la escalera no enlaza)
    top = Math.round(top / 0.4) * 0.4;
    const free = (["n", "s", "e", "w"] as const).filter((sd) => !this.doors.includes(sd));
    if (!free.length) return false;
    const sd = free[Math.floor(this.rng() * free.length)], alongX = sd === "n" || sd === "s", sg = sd === "n" || sd === "e" ? 1 : -1;
    const side = alongX ? this.room.w : this.room.d;
    // (la escalera ocupa su propio tramo FUERA de la losa, dentro de la sala: se reserva ese largo)
    const steps = Math.round(top / 0.4), sl = 0.8, extent = (steps - 1) * sl + 0.1;
    const len = Math.min(side * 0.6, side - 1.6 - 2 * extent);
    if (len < 4) return false;
    // (el borde de la losa queda a 0,6 m del muro: el margen que exige outside() para no meterse en los nervios de la pared)
    const off = (alongX ? this.room.d : this.room.w) / 2 - depth / 2 - 0.6;
    const c = this.room;
    const P = (along: number, out: number, la: number, lo: number, h: number, kind: RaidBox["kind"], y?: number): RaidBox =>
      alongX ? { x: c.cx + along, z: c.cz + sg * out, w: la, d: lo, h, kind, y } : { x: c.cx + sg * out, z: c.cz + along, w: lo, d: la, h, kind, y };
    // (escalera en un extremo de la losa, hacia fuera y ascendiendo hasta el borde de la losa. Si NINGÚN extremo la
    //  admite entera —pisa la franja de una puerta o choca con el atrezo del tema— no se monta el balcón: mejor sin
    //  losa que con una escalera a medias, que estrecharía el paso de la sala (por ahí se rompía datacore))
    const endA = P(-len / 2, off, 1, 1, 1, "step"), endB = P(len / 2, off, 1, 1, 1, "step");
    const dirA: [number, number] = alongX ? [-1, 0] : [0, -1], dirB: [number, number] = alongX ? [1, 0] : [0, 1];
    const at = this.stairsFit(endA.x, endA.z, dirA[0], dirA[1], top, 1.6) ? { x: endA.x, z: endA.z, dx: dirA[0], dz: dirA[1] }
      : this.stairsFit(endB.x, endB.z, dirB[0], dirB[1], top, 1.6) ? { x: endB.x, z: endB.z, dx: dirB[0], dz: dirB[1] } : null;
    if (!at) return false;
    const deck = P(0, off, len, depth, 0.4, "deck", top - 0.4);
    if (!this.add(deck)) return false;
    // (la barandilla va en el extremo OPUESTO al de la escalera: en el mismo sella la losa —su cara queda a 0,3 m
    //  del borde y el jugador necesita 0,7 m para pisarla—)
    const atA = at.x === endA.x && at.z === endA.z;
    const edge = P(atA ? len / 2 - 1.2 : -len / 2 + 1.2, off, 1.8, depth, 1, "barrier", top);
    this.add(edge);
    this.stairs(at.x, at.z, at.dx, at.dz, top, 1.6);
    // (barandilla del borde interior)
    this.decoBox(alongX ? len : 0.08, 0.9, alongX ? 0.08 : len, alongX ? c.cx : c.cx + sg * (off - depth / 2), top + 0.45, alongX ? c.cz + sg * (off - depth / 2) : c.cz, "accent");
    return true;
  }
}

const box = (b: Build, x: number, z: number, w: number, d: number, h: number, kind: RaidBox["kind"], y?: number) => b.add({ x, z, w, d, h, kind, y });

// ---------- 1. Cámara de ensayo (Half-Life/Doom 3): máquina central en un pozo, cabina acristalada elevada ----------
function trial(b: Build) {
  const { cx, cz } = b.room, R = Math.min(b.room.w, b.room.d);
  b.h = Math.max(7, b.room.h);
  b.big((k) => ({ x: cx, z: cz, w: R * 0.34 * k, d: R * 0.34 * k, h: 0.04, kind: "hazard" }));
  b.big((k) => ({ x: cx, z: cz, w: R * 0.22 * k, d: R * 0.22 * k, h: 3.4, kind: "block" }));
  b.decoCyl(R * 0.11, 2.6, cx, 3.4 + 1.3, cz, "metal");
  b.decoCyl(R * 0.13, 0.3, cx, 3.6, cz, "accent");
  b.decoTorus(R * 0.15, 0.12, cx, 4.6, cz, "accent", [Math.PI / 2, 0, 0]);
  // (cabina acristalada elevada sobre una esquina, con escalera y consola)
  // (la escalera de 4,5 m tiene que librar la franja de las puertas: se prueban las cuatro esquinas y, en cada
  //  una, los dos lados interiores (X o Z) hasta que los seis escalones caben enteros; así la cabina siempre
  //  tiene cadena hasta el suelo sea cual sea la puerta, sin mover nada más de la sala)
  const sx0 = Math.sign(b.rng() - 0.5) || 1, sz0 = Math.sign(b.rng() - 0.5) || 1;
  let sx = sx0, sz = sz0, px = cx + sx * (b.room.w / 2 - 4.6), pz = cz + sz * (b.room.d / 2 - 4.6);
  const corners: readonly [number, number][] = [[sx0, sz0], [sx0, -sz0], [-sx0, sz0], [-sx0, -sz0]];
  let placed = false;
  for (const [csx, csz] of corners) {
    const qx = cx + csx * (b.room.w / 2 - 4.6), qz = cz + csz * (b.room.d / 2 - 4.6);
    if (!b.fits({ x: qx, z: qz, w: 4.4, d: 4, h: 0.4, kind: "deck", y: 2.4 })) continue;
    const ax = qx - csx * 2.2, az = qz - csz * 2;
    // (candidatos: por el centro de cada borde interior, o pegado a cada borde interior — como el balcón—)
    const cands: readonly [number, number, number, number][] = [
      [ax, qz, -csx, 0], [qx, az, 0, -csz], [ax, qz + csz * 2, 0, -csz], [qx + csx * 2.2, az, -csx, 0],
    ];
    const pick = cands.find(([stx, stz, dx, dz]) => b.stairsFit(stx, stz, dx, dz, 2.8, 2));
    if (!pick) continue; // (en esa esquina la escalera no llega limpia: se prueba otra)
    b.add({ x: qx, z: qz, w: 4.4, d: 4, h: 0.4, kind: "deck", y: 2.4 });
    b.decoBox(4.2, 2.2, 3.8, qx, 3.7, qz, "glass");
    b.decoBox(4.6, 0.18, 4.2, qx, 4.85, qz, "accent");
    b.stairs(pick[0], pick[1], pick[2], pick[3], 2.8, 2);
    sx = csx; sz = csz; px = qx; pz = qz; placed = true; break;
  }
  if (!placed && b.add({ x: px, z: pz, w: 4.4, d: 4, h: 0.4, kind: "deck", y: 2.4 })) {
    // (sin esquina con escalera limpia: al menos la losa de la cabina, como antes del arreglo)
    b.decoBox(4.2, 2.2, 3.8, px, 3.7, pz, "glass");
    b.decoBox(4.6, 0.18, 4.2, px, 4.85, pz, "accent");
    b.stairs(px - sx * 2.2, pz, -sx, 0, 2.8, 2);
  }
  b.decoBox(2.4, 1.0, 1.1, cx - sx * 4.6, 5.1, cz, "screen");
  // (cajas de instrumental y barreras de ensayo: coberturas de 1,2 m)
  for (const [dx, dz] of [[-1, 1], [1, -1], [1, 1]] as const) box(b, cx + dx * R * 0.34, cz + dz * R * 0.3, 1.8, 1.3, 1.2, "crate");
  box(b, cx, cz + R * 0.4, 2.6, 0.5, 1.2, "barrier");
  b.wallWork();
  b.balcony();
}

// ---------- 2. Enfermería (System Shock): boxes con mamparas, mesa de cirugía con brazo, pantallas; cian ----------
function medbay(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(6.4, b.room.h);
  b.big((k) => ({ x: cx, z: cz, w: 4.6 * k, d: 2.4 * k, h: 1.15, kind: "crate" }));
  // (lámpara quirúrgica sobre la mesa, con brazo: la silueta central que se ve desde la puerta)
  b.decoCyl(0.22, 2.8, cx + 2.6, 2.2, cz, "metal", [0, 0, -0.6]);
  b.decoTorus(0.9, 0.14, cx + 3.6, 3.3, cz, "accent", [Math.PI / 2, 0, 0]);
  b.decoCyl(1.0, 0.12, cx + 3.6, 3.3, cz, "accent");
  b.decoBox(4.0, 0.9, 0.12, cx, 2.35, cz - 1.6, "screen");
  // (camillas en dos filas interiores, con mampara, pantalla y piloto; se ven desde cualquier puerta)
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      const x = cx + s * w * 0.2, z = cz + k * d * 0.24;
      if (!box(b, x, z, 1.5, 2.9, 0.95, "crate")) continue;
      box(b, x - s * 1.15, z, 0.16, 3.4, 2.3, "barrier");
      b.decoBox(0.9, 0.6, 0.09, x + s * 0.4, 2.0, z, "screen");
      b.decoCyl(0.1, 0.5, x - s * 0.6, 1.3, z - 1.2, "accent");
    }
    // (armario de suministros y carro)
    const x = cx + s * (w / 2 - 1.2), z = cz - s * d * 0.4;
    if (box(b, x, z, 1.0, 2.2, 2.2, "rack")) b.decoBox(0.8, 0.1, 0.9, x, 1.4, z, "accent");
  }
  b.wallWork(3.1);
  b.balcony(2.4, 3);
}

// ---------- 3. Núcleo del reactor (System Shock 2/Doom 3): cilindro hasta el techo, anillo, pasarela; ámbar ----------
function reactorcore(b: Build) {
  const { cx, cz } = b.room, H = (b.h = Math.max(8, b.room.h));
  const R = Math.min(b.room.w, b.room.d);
  b.big((k) => ({ x: cx, z: cz, w: 2.8 * k, d: 2.8 * k, h: H, kind: "pillar" }));
  b.decoCyl(2.2, H - 0.3, cx, H / 2, cz, "accent");
  for (const y of [1.4, 3.2, 5.6]) b.decoTorus(2.5, 0.16, cx, y, cz, "metal", [Math.PI / 2, 0, 0]);
  // (barandilla en anillo con cuatro aberturas)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, r = R * 0.3;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    box(b, x, z, 4.2, 0.18, 1.2, "barrier");
    // (giro de la barandilla al anillo: segunda pieza corta perpendicular)
    box(b, cx + Math.cos(a + 0.5) * r, cz + Math.sin(a + 0.5) * r, 0.18, 2.2, 1.2, "barrier");
  }
  // (pasarelas de servicio en dos paredes, con escalera: el segundo nivel)
  b.balcony(3, 3);
  // (consola inclinada y tuberías de refrigeración)
  b.decoBox(3.0, 1.3, 1.6, cx + R * 0.34, 1.1, cz, "dark");
  b.decoBox(2.6, 0.7, 0.1, cx + R * 0.34, 1.7, cz + 0.8, "screen");
  b.wallWork(3.6);
}

// ---------- 4. Muelle de carga con vía (Half-Life): foso con raíl, vagoneta, grúa puente, contenedores ----------
function freight(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(8, b.room.h);
  const alongZ = d >= w, L = alongZ ? d : w;
  // (foso estrecho con raíl a lo largo y vagoneta encima)
  b.add({ x: cx, z: cz, w: alongZ ? 4.2 : L * 0.72, d: alongZ ? L * 0.72 : 4.2, h: 0.04, kind: "hazard" });
  box(b, cx, cz, alongZ ? 1.2 : L * 0.5, alongZ ? L * 0.5 : 1.2, 2.4, "block");
  b.decoBox(alongZ ? 2.6 : 6.2, 1.8, alongZ ? 6.2 : 2.6, cx, 2.1, cz, "metal");
  b.decoBox(alongZ ? 2.2 : 5.8, 0.5, alongZ ? 5.8 : 2.2, cx, 3.1, cz, "accent");
  // (grúa puente por lo alto: dos carriles y el puente con polipasto)
  b.decoBox(alongZ ? 0.4 : w - 2, 0.35, alongZ ? d - 2 : 0.4, cx, b.h - 0.6, cz - (alongZ ? 0 : d / 2 - 3), "pipe");
  b.decoBox(alongZ ? 0.4 : w - 2, 0.35, alongZ ? d - 2 : 0.4, cx, b.h - 0.6, cz + (alongZ ? 0 : d / 2 - 3), "pipe");
  b.decoBox(alongZ ? w - 3 : 0.6, 0.5, alongZ ? 0.6 : d - 3, cx, b.h - 1.0, cz, "metal");
  b.decoCyl(0.14, 2.2, cx, b.h - 2.1, cz, "pipe");
  b.decoBox(1.2, 0.7, 1.2, cx, b.h - 3.1, cz, "accent");
  // (contenedores apilados, dos alturas de verdad: se sube al de arriba por escalón)
  for (const s of [-1, 1]) {
    const x = cx + s * (w / 2 - 3.4), z = cz - s * d * 0.22;
    if (box(b, x, z, 3.2, 2.4, 2.4, "block")) {
      const y = 2.4;
      if (b.add({ x: x, z: z + 2.5, w: 3.0, d: 2.2, h: 2.2, kind: "crate", y })) b.decoBox(2.8, 0.15, 2.0, x, y + 2.2, z + 2.5, "accent");
      b.stairs(x + s * 0.4, z - 1.2, 0, -1, 2.4, 1.6);
    }
  }
  // (bidones y barreras sueltas)
  for (let i = 0; i < 4; i++) b.decoCyl(0.42, 1.1, cx + (b.rng() - 0.5) * (w - 8), 0.55, cz + (b.rng() - 0.5) * (d - 8), "warm");
  for (const [dx, dz] of [[-1, 0.6], [0.6, -1], [1, 0.4]] as const) box(b, cx + dx * w * 0.36, cz + dz * d * 0.32, 2.4, 0.55, 1.2, "barrier");
  b.wallWork(4.2);
}

// ---------- 5. Invernadero (System Shock 2 hidroponía): bancales, lámparas moradas, tanques ----------
function greenhouse(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(7, b.room.h);
  const alongZ = d >= w, L = alongZ ? d : w, W = alongZ ? w : d;
  // (filas de bancales con plantas y su lámpara de cultivo encima)
  for (let v = -W / 2 + 4; v <= W / 2 - 4; v += 4.4) {
    for (let u = -L / 2 + 4; u <= L / 2 - 4; u += 6) {
      const x = alongZ ? cx + v : cx + u, z = alongZ ? cz + u : cz + v;
      if (!box(b, x, z, alongZ ? 2.0 : 4.2, alongZ ? 4.2 : 2.0, 1.2, "crate")) continue;
      // (planta: mata verde y tallos; lámpara morada por encima)
      for (let k = 0; k < 5; k++) b.decoBox(0.18, 0.55 + b.rng() * 0.5, 0.18, x + (b.rng() - 0.5) * (alongZ ? 1.5 : 3.4), 1.2 + 0.35, z + (b.rng() - 0.5) * (alongZ ? 3.4 : 1.5), "green");
      b.decoBox(alongZ ? 1.2 : 4.0, 0.16, alongZ ? 4.0 : 1.2, x, 3.9, z, "accent");
    }
  }
  // (tanques de agua cilíndricos, hasta media altura; uno de ellos roto/decorativo)
  for (const s of [-1, 1]) {
    const x = cx + s * (w / 2 - 2.2), z = cz + s * (d / 2 - 4.5);
    if (b.add({ x, z, w: 1.6, d: 1.6, h: 4.2, kind: "pillar" })) {
      b.decoCyl(0.9, 3.6, x, 1.9, z, "glass");
      b.decoBox(2.0, 0.14, 2.0, x, 4.25, z, "accent");
    }
  }
  // (segundo nivel: pasarela de inspección)
  b.balcony(2.6, 2.6);
  b.wallWork(3.8);
}

// ---------- 6. Comedor / camarotes (Doom 3/System Shock 2): mesas, expendedoras, taquillas, literas ----------
function mess(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(5.6, b.room.h);
  // (mesas corridas con bancos; la mesa es cobertura baja y el banco decoración)
  for (let s = -1; s <= 1; s += 2) {
    const x = cx + s * w * 0.2;
    for (let z = cz - d * 0.28; z <= cz + d * 0.28; z += 4.2) {
      if (!box(b, x, z, 2.4, 3.0, 1.15, "crate")) continue;
      b.decoBox(0.5, 0.45, 2.6, x - 1.5, 0.22, z, "metal");
      b.decoBox(0.5, 0.45, 2.6, x + 1.5, 0.22, z, "metal");
      b.decoBox(0.8, 0.3, 0.8, x, 1.35, z, "warm");
    }
  }
  // (máquinas expendedoras y taquillas contra las paredes)
  for (const sd of ["n", "s", "e", "w"] as const) {
    if (b.doors.includes(sd)) continue;
    const alongX = sd === "n" || sd === "s", sg = sd === "n" || sd === "e" ? 1 : -1;
    for (let t = -1; t <= 1; t++) {
      const x = alongX ? cx + t * 4.6 : cx + sg * (w / 2 - 0.9), z = alongX ? cz + sg * (d / 2 - 0.9) : cz + t * 4.6;
      if (!box(b, x, z, alongX ? 1.3 : 1.5, alongX ? 1.5 : 1.3, 2.2, "rack")) continue;
      b.decoBox(alongX ? 1.0 : 0.08, 1.2, alongX ? 0.08 : 1.0, x, 1.3, z, "screen");
    }
  }
  // (literas: dos alturas y escalera corta; la de arriba es plataforma)
  const bx = cx - w * 0.32, bz = cz + d * 0.3;
  if (b.add({ x: bx, z: bz, w: 2.4, d: 4.2, h: 0.4, kind: "deck", y: 1.2 })) {
    box(b, bx, bz, 2.2, 1.8, 1.2, "crate");
    b.decoBox(2.2, 0.12, 3.8, bx, 1.28, bz, "warm");
    // (el arranque de la escalera queda fuera de la caja de la cama: bz+0,9 es el borde de la litera y +0,8 más
    //  deja el escalón inferior libre de solape con la cama antes de subir a la litera superior)
    b.stairs(bx + 1.6, bz + 1.7, -1, 0, 1.6, 1.4);
  }
  b.wallWork(3.3);
}

// ---------- 7. Galería de tuberías (Doom 3): tuberías gruesas, rejilla, válvulas, vapor ----------
function pipes(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(6.5, b.room.h);
  // (rejilla del suelo pintada y tubería maestra que cruza la sala)
  b.decoPlane(w - 2, d - 2, cx, 0.02, cz, "dark");
  for (let t = -d / 2 + 4; t < d / 2 - 3; t += 1.2) b.decoBox(w - 2, 0.05, 0.1, cx, 0.05, cz + t, "dark");
  const alongZ = d >= w;
  b.decoCyl(0.5, (alongZ ? d : w) - 2, cx, 1.5, cz, "pipe", [alongZ ? Math.PI / 2 : 0, 0, alongZ ? 0 : Math.PI / 2]);
  b.decoCyl(0.36, (alongZ ? d : w) - 2, cx, 3.2, cz, "pipe", [alongZ ? Math.PI / 2 : 0, 0, alongZ ? 0 : Math.PI / 2]);
  // (válvulas con rueda a lo largo de la tubería)
  for (let t = -1; t <= 1; t++) {
    const x = alongZ ? cx : cx + t * (w * 0.3), z = alongZ ? cz + t * (d * 0.3) : cz;
    b.decoCyl(0.55, 0.6, x, 1.5, z, "accent");
    b.decoTorus(0.5, 0.08, x, 1.9, z, "warm", [Math.PI / 2, 0, 0]);
  }
  // (fugas de vapor: columnas tenues de planos claros)
  for (let i = 0; i < 3; i++) b.decoPlane(0.5, 2.2, cx + (b.rng() - 0.5) * (w - 6), 1.1, cz + (b.rng() - 0.5) * (d - 6), "glow");
  // (coberturas y una pasarela de mantenimiento con escalera)
  for (let i = 0; i < 5; i++) {
    const x = cx + (b.rng() - 0.5) * (w - 6), z = cz + (b.rng() - 0.5) * (d - 6);
    box(b, x, z, 1.6 + b.rng() * 1.4, 1.2 + b.rng(), 1.2, "crate");
  }
  b.balcony(2.6, 2.8);
  b.wallWork(3.2);
}

// ---------- 8. Sala de datos (System Shock/Citadel): armarios con pilotos, bandejas de cable ----------
function datahall(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(6, b.room.h);
  // (pasillos de armarios, con hueco central de paso)
  const alongZ = d >= w, L = alongZ ? d : w, W = alongZ ? w : d;
  for (let v = -W / 2 + 3.4; v <= W / 2 - 3; v += 4.2) {
    if (Math.abs(v) < 2.6) continue;
    for (let u = -L / 2 + 3; u <= L / 2 - 3; u += 5.2) {
      const x = alongZ ? cx + v : cx + u, z = alongZ ? cz + u : cz + v;
      if (!box(b, x, z, alongZ ? 1.1 : 3.6, alongZ ? 3.6 : 1.1, 2.6, "rack")) continue;
      for (let y = 0.5; y < 2.2; y += 0.35) b.decoBox(0.07, 0.07, 0.07, alongZ ? x + 0.58 : x + (b.rng() - 0.5) * 3, y, alongZ ? z + (b.rng() - 0.5) * 3 : z + 0.58, "accent");
    }
  }
  // (columna central de datos hasta el techo y consola)
  b.big((k) => ({ x: cx, z: cz, w: 2.2 * k, d: 2.2 * k, h: b.h, kind: "pillar" }));
  b.decoCyl(1.1, b.h - 0.5, cx, b.h / 2, cz, "accent");
  // (bandejas de cables colgadas del techo, en peine)
  for (let t = -1; t <= 1; t++) b.decoBox(alongZ ? 0.5 : w - 4, 0.12, alongZ ? d - 4 : 0.5, alongZ ? cx + t * 4 : cx, b.h - 0.9, alongZ ? cz : cz + t * 4, "metal");
  for (let t = -L / 2 + 3; t < L / 2 - 2; t += 1.1) b.decoCyl(0.06, 0.7, alongZ ? cx + t : cx, b.h - 1.35, alongZ ? cz : cz + t, "pipe");
  // (suelo técnico con franjas y segunda altura: pasarela de acceso a los armarios)
  b.decoPlane(w - 3, d - 3, cx, 0.03, cz, "dark");
  // (franjas de datos emisivas muy finas: la cuadrícula de la sala, sin deslumbrar)
  for (let t = -w / 2 + 3; t <= w / 2 - 3; t += 4) b.decoBox(0.08, 0.02, d - 3, cx + t, 0.05, cz, "accent");
  for (const [dx, dz] of [[-1, 1], [1, -1], [1, 1]] as const) box(b, cx + dx * w * 0.34, cz + dz * d * 0.3, 2.0, 1.2, 1.2, "crate");
  b.balcony(2.4, 2.6);
  b.wallWork(3.5);
}

// ---------- 9. Sala corrupta de simulación (Coded Arms): arcos de malla, cubos flotantes, suelo en cuadrícula ----------
function glitch(b: Build) {
  const { cx, cz, w, d } = b.room;
  b.h = Math.max(8, b.room.h);
  // (cuadrícula de suelo y bloques a medio cargar: un edificio con un hueco)
  b.decoPlane(w - 2, d - 2, cx, 0.03, cz, "dark");
  // (cuadrícula de la simulación a medio cargar, en líneas finas)
  for (let t = -w / 2 + 2; t <= w / 2 - 2; t += 2.4) b.decoBox(0.06, 0.02, d - 2, cx + t, 0.06, cz, "accent");
  for (let t = -d / 2 + 2; t <= d / 2 - 2; t += 2.4) b.decoBox(w - 2, 0.02, 0.06, cx, 0.06, cz + t, "accent");
  const bw = Math.min(w, d) * 0.32;
  b.big((k) => ({ x: cx - bw * 0.22 * k, z: cz, w: bw * k, d: bw * 0.9 * k, h: 3.2, kind: "block" }), 1);
  b.add({ x: cx + bw * 0.34, z: cz + bw * 0.15, w: bw * 0.42, d: bw * 0.6, h: 2.0, kind: "block" });
  // (segundo bloque flotante descolocado, la simulación a medio cargar)
  b.decoBox(bw * 0.9, 1.2, bw * 0.7, cx - bw * 0.1, 4.4, cz, "accent", [0.2, 0.4, 0.1]);
  // (arcos de malla de alambre: marcos de cajas huecas cruzando la sala)
  for (const s of [-1, 1]) {
    const x = cx + s * w * 0.3, z = cz + s * d * 0.18;
    for (const [dx, dz, la, lo] of [[0, 0, 0.12, 5.2], [0, 0, 3.4, 0.12], [-1.65, 0, 0.12, 5.2], [1.65, 0, 0.12, 5.2]] as const) {
      if (dz) { b.decoBox(la, 0.12, 3.3, x + dx, 2.6, z + dz, "accent"); }
      else { b.decoBox(la, lo, 0.12, x + dx, lo / 2, z, "accent"); }
    }
  }
  // (cubos de datos flotando a varias alturas)
  for (let i = 0; i < 10; i++) {
    const x = cx + (b.rng() - 0.5) * (w - 6), z = cz + (b.rng() - 0.5) * (d - 6), y = 1.2 + b.rng() * (b.h - 3);
    b.decoBox(0.5, 0.5, 0.5, x, y, z, i % 3 ? "accent" : "glow", [b.rng(), b.rng(), b.rng()]);
  }
  // (coberturas rotas y pasarela elevada)
  for (let i = 0; i < 5; i++) box(b, cx + (b.rng() - 0.5) * (w - 7), cz + (b.rng() - 0.5) * (d - 7), 1.8 + b.rng() * 1.2, 1.2 + b.rng() * 0.5, 1.2, "crate");
  b.balcony(3, 3);
  b.wallWork(4);
}

const BUILDERS: Record<RoomSetStyle, (b: Build) => void> = { trial, medbay, reactorcore, freight, greenhouse, mess, pipes, datahall, glitch };

/** Monta una sala temática dentro de su rectángulo. No toca las franjas de puerta ni se sale de la planta. */
export function buildRoomSet(style: RoomSetStyle, room: RaidRoom, doors: DoorSide[], rng: () => number, palette?: { accent?: number }, doorWidths: Partial<Record<DoorSide, number>> = {}): RoomSetBuild {
  const accent = palette?.accent ?? ACCENT[style];
  const b = new Build(room, doors, rng, accent, room.h, doorWidths);
  BUILDERS[style](b);
  // Red de seguridad en salas pequeñas (las franjas de puerta dejan poco hueco): una pieza central y cuatro
  // coberturas de 1,2 m, para que la sala siempre tenga silueta y juego.
  if (!b.covers.some((c) => (c.kind === "block" || c.kind === "pillar" || c.kind === "rack") && c.h >= 1.9)) {
    let ok = b.big((k) => ({ x: room.cx, z: room.cz, w: 2.4 * k, d: 2.4 * k, h: 2.6, kind: "block" }));
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
      if (ok) break;
      for (let k = 1; k >= 0.6; k -= 0.2) if (b.force({ x: room.cx + dx * room.w * 0.18, z: room.cz + dz * room.d * 0.18, w: 1.5 * k, d: 1.5 * k, h: 2.2, kind: "block" })) { ok = true; break; }
    }
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    if (b.covers.length >= 8) break;
    b.add({ x: room.cx + dx * room.w * 0.3, z: room.cz + dz * room.d * 0.3, w: 1.7, d: 1.3, h: 1.2, kind: "crate" });
  }
  // (cobertura baja de 1,2 m garantizada, también en los cuartos con las cuatro bocas ocupadas)
  if (!b.covers.some((c) => (c.kind === "crate" || c.kind === "barrier") && c.h >= 1.1 && c.h <= 1.3)) {
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5], [0.5, 0.5], [-0.5, -0.5]] as const)
      if (b.force({ x: room.cx + dx * room.w * 0.34, z: room.cz + dz * room.d * 0.34, w: 1.6, d: 1.4, h: 1.2, kind: "crate" })) break;
  }
  // (mínimo de piezas: con bocas de 9–10 m los cuadrantes al 30 % quedan dentro de la franja y la sala se quedaba
  //  con 2–3 piezas; se rellenan las esquinas y las franjas laterales que quedan fuera de cada boca real)
  if (b.covers.length < 4) {
    const nsHalf = Math.max(doorWidths.n ?? 5, doorWidths.s ?? 5) / 2, ewHalf = Math.max(doorWidths.e ?? 5, doorWidths.w ?? 5) / 2;
    const xc = room.w / 2 - 1.5, zc = room.d / 2 - 1.5, xs = nsHalf + 1.45, zs = ewHalf + 1.25;
    const spots: [number, number][] = [
      [-xc, -zc], [xc, -zc], [-xc, zc], [xc, zc],
      [-xs, 0], [xs, 0], [0, -zs], [0, zs],
      [-xs, -zc], [xs, -zc], [-xs, zc], [xs, zc], [-xc, -zs], [xc, -zs], [-xc, zs], [xc, zs],
    ];
    for (const [dx, dz] of spots) {
      if (b.covers.length >= 4) break;
      b.add({ x: room.cx + dx, z: room.cz + dz, w: 1.7, d: 1.3, h: 1.2, kind: "crate" }) || b.add({ x: room.cx + dx, z: room.cz + dz, w: 1.3, d: 1.1, h: 1.2, kind: "crate" });
    }
  }
  return { covers: b.covers, deco: b.deco, h: b.h, accent };
}

/** Estilos temáticos de incursión que encajan con el tema. */
export function roomsetForTheme(theme: string): RoomSetStyle[] {
  return ROOMSET_THEMES[theme] ?? ROOMSET_STYLES.slice(0, 4) as RoomSetStyle[];
}