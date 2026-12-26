// Bloque D (auditoría ProcNet, salas temáticas): tres geometrías que Build.add rechazaba en silencio y dejaban
// salas sin segundo nivel. Estas sondas fuerzan el estilo y comprueban que la pieza existe y que se sube andando.
// Neutralizando cada arreglo por separado, estas sondas fallan: (1) 0/120 salas con losa por estilo; (2) 6/350
// literas con cadena; (3) 282/394 cabinas con cadena.
//
//  1) balcony(): la losa caía a 0,3 m del muro y outside() exige 0,6 m -> add(deck) fallaba SIEMPRE y los seis
//     estilos con balcón (medbay, reactorcore, greenhouse, pipes, datahall, glitch) no tenían losa. Además, la
//     escalera solo se monta si cabe ENTERA (stairsFit): con media escalera se estrechaba el paso de la sala
//     (datacore, seed 5742). Por eso datahall, cuyo atrezo choca con la escalera, monta menos losas (~12%).
//     La barandilla `edge` iba SIEMPRE al extremo A, y la escalera prefiere A: en ~86 % de las losas la barandilla
//     estaba en el mismo extremo que la escalera (cara a 0,3 m del borde; el jugador r=0,35 necesita 0,7 m) y no se
//     podía pisar la losa andando. Ahora va en el extremo opuesto a la escalera (sonda (4), paso real).
//  2) mess (literas): el arranque de la escalera (bz+1,4) solapaba la caja de la cama -> los escalones se
//     rechazaban y la litera superior (1,6 m) era inalcanzable.
//  3) trial (cabina): la escalera caía en la franja de una puerta n/s -> los escalones bajos se rechazaban y la
//     cabina (2,8 m) no tenía cadena desde el suelo en las salas con esa puerta.
import { describe, expect, it } from "vitest";
import { generateRaid, topOf, type RaidBox, type RaidRoom } from "../src/game/raidgen";
import { ROOMSET_STYLES } from "../src/game/roomsets";

const SEEDS = 3000;
const forced = (style: string, seed: number): RaidRoom | undefined =>
  generateRaid(seed, { rooms: 6, difficulty: 2, forceStyle: style }).rooms.find((r) => r.style === style);

/** Estilos con balcón/losa (todas sus decks vienen de balcony()). */
const BALCONY_STYLES = ["medbay", "reactorcore", "greenhouse", "pipes", "datahall", "glitch"] as const;

const touch = (a: RaidBox, b: RaidBox, m = 0.35) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

/** Cadena de escalones de 0,4 m desde el suelo hasta la cara de arriba de `deck` (el patrón de salas_sentido). */
function reachableFromGround(room: RaidRoom, deck: RaidBox): boolean {
  const steps = room.covers.filter((c) => c.kind === "step" && (c.y ?? 0) === 0);
  const reached: RaidBox[] = steps.filter((s) => s.h <= 0.4 + 0.011); // primer escalón, pisado desde el suelo
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of steps) {
      if (reached.includes(s)) continue;
      if (reached.some((t) => Math.abs(s.h - (t.h + 0.4)) < 0.011 && touch(s, t))) { reached.push(s); grew = true; }
    }
  }
  const top = topOf(deck);
  return reached.some((s) => top - s.h > 0.05 && top - s.h <= 0.4 + 0.11 && touch(s, deck));
}

/**
 * PASO REAL (no adyacencia): rejilla de 0,05 m sobre la losa a nivel de piso, con el jugador como disco r=0,35 contra
 * las cajas sólidas de la sala (la barandilla `edge` es una "barrier" de y=top..top+1). Se sale del último escalón y
 * se exige poder avanzar ≥0,7 m por la losa (un disco de 0,7 m de diámetro libre en el eje de llegada).
 */
function canWalkOntoDeck(room: RaidRoom, deck: RaidBox, R = 0.35, MIN = 0.7): boolean {
  const top = topOf(deck);
  const last = room.covers.filter((c) => c.kind === "step" && (c.y ?? 0) === 0 && touch(c, deck))
    .reduce<RaidBox | undefined>((a, b) => (!a || b.h > a.h ? b : a), undefined);
  if (!last) return false;
  const alongX = deck.w >= deck.d;
  const dirX = alongX ? Math.sign(deck.x - last.x) || 1 : 0, dirZ = alongX ? 0 : Math.sign(deck.z - last.z) || 1;
  // (estorban las cajas que sobresalen >0,45 m del piso —paso máximo— y empiezan por debajo de la cabeza)
  const obs = room.covers.filter((c) => c !== deck && (c.y ?? 0) < top + 1.8 && (c.y ?? 0) + c.h > top + 0.45);
  const hx = deck.w / 2, hz = deck.d / 2;
  const inward = (x: number, z: number) => dirX ? (x - (deck.x - dirX * hx)) * dirX : (z - (deck.z - dirZ * hz)) * dirZ;
  const lateral = (x: number, z: number) => alongX ? z - last.z : x - last.x;
  const G = 0.05, W = Math.round(deck.w / G), D = Math.round(deck.d / G);
  const at = (i: number, j: number) => ({ x: deck.x - hx + (i + 0.5) * G, z: deck.z - hz + (j + 0.5) * G });
  const free = new Uint8Array(W * D);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const { x, z } = at(i, j);
    if (Math.abs(x - deck.x) > hx - R || Math.abs(z - deck.z) > hz - R) continue; // el disco se sale de la losa
    if (obs.some((c) => Math.abs(x - c.x) < c.w / 2 + R && Math.abs(z - c.z) < c.d / 2 + R)) continue;
    free[j * W + i] = 1;
  }
  const seen = new Uint8Array(W * D), q: number[] = [];
  for (let n = 0; n < W * D; n++) {
    if (!free[n]) continue;
    const { x, z } = at(n % W, Math.floor(n / W));
    if (inward(x, z) <= R + 0.4 && Math.abs(lateral(x, z)) <= 0.8 - R) { seen[n] = 1; q.push(n); }
  }
  for (let h = 0; h < q.length; h++) {
    const n = q[h], i = n % W, j = (n - i) / W;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di, b = j + dj, m = b * W + a;
      if (a < 0 || b < 0 || a >= W || b >= D || seen[m] || !free[m]) continue;
      seen[m] = 1; q.push(m);
    }
  }
  return q.some((n) => { const { x, z } = at(n % W, Math.floor(n / W)); return inward(x, z) >= MIN; });
}

describe("salas temáticas: piezas que Build.add rechazaba", () => {
  it("(1) los seis estilos con balcón montan su losa y se sube andando (≥1 deck en N salas forzadas por estilo)", () => {
    const N = 120;
    for (const style of BALCONY_STYLES) {
      let decks = 0, ok = 0;
      for (let s = 0; s < N; s++) {
        const r = forced(style, SEEDS + s * 7); if (!r) continue;
        const d = r.covers.find((c) => c.kind === "deck");
        if (d) { decks++; if (reachableFromGround(r, d)) ok++; }
      }
      console.log(`sonda balcony ${style}: ${decks}/${N} con losa, ${ok} con cadena`);
      expect(decks, `${style}: ${decks}/${N} salas con losa`).toBeGreaterThanOrEqual(Math.ceil(N * 0.05));
      expect(ok / decks, `${style}: ${ok}/${decks} losas con cadena`).toBeGreaterThanOrEqual(0.9);
    }
  });

  it("(4) se pisa la losa desde el último escalón: la barandilla va en el extremo opuesto a la escalera", () => {
    const N = 120, res: { style: string; decks: number; ok: number }[] = [];
    for (const style of BALCONY_STYLES) {
      let decks = 0, ok = 0;
      for (let s = 0; s < N; s++) {
        const r = forced(style, SEEDS + s * 7); if (!r) continue;
        for (const d of r.covers.filter((c) => c.kind === "deck" && r.covers.some((x) => x.kind === "step" && (x.y ?? 0) === 0 && touch(x, c)))) {
          decks++;
          if (canWalkOntoDeck(r, d)) ok++;
        }
      }
      res.push({ style, decks, ok });
      console.log(`sonda paso real ${style}: ${ok}/${decks} losas pisables (${decks - ok} selladas)`);
    }
    for (const { style, decks, ok } of res) {
      expect(decks, `${style}: ${decks} losas con escalera`).toBeGreaterThan(0);
      expect(decks - ok, `${style}: ${decks - ok}/${decks} losas selladas por la barandilla`).toBe(0);
    }
  });

  it("(2) cada litera de mess se sube andando desde el suelo hasta la plataforma (≥95% de las literas)", () => {
    let bunks = 0, ok = 0;
    for (let s = 0; s < 400; s++) {
      const r = forced("mess", 2000 + s * 5); if (!r) continue;
      for (const c of r.covers) if (c.kind === "deck" && (c.y ?? 0) > 0) { bunks++; if (reachableFromGround(r, c)) ok++; }
    }
    expect(bunks).toBeGreaterThan(100);
    expect(ok / bunks, `${ok}/${bunks} literas con cadena de escalones`).toBeGreaterThanOrEqual(0.95);
  });

  it("(3) cada cabina de trial tiene cadena completa desde el suelo (≥95% en las orientaciones de puerta)", () => {
    let cabins = 0, ok = 0;
    for (let s = 0; s < 500; s++) {
      const r = forced("trial", 3000 + s * 3); if (!r) continue;
      for (const c of r.covers) if (c.kind === "deck" && c.w === 4.4 && c.d === 4) { cabins++; if (reachableFromGround(r, c)) ok++; }
    }
    expect(cabins).toBeGreaterThan(100);
    expect(ok / cabins, `${ok}/${cabins} cabinas con cadena de escalones`).toBeGreaterThanOrEqual(0.95);
  });

  it("los estilos siguen siendo los mismos (mismas piezas, solo geometría que deja de rechazarse)", () => {
    expect([...ROOMSET_STYLES]).toEqual(["trial", "medbay", "reactorcore", "freight", "greenhouse", "mess", "pipes", "datahall", "glitch"]);
  });
});
