// Mapas en planta (PNG) del generador de niveles: antes/después del encargo «que no parezca todo el mismo pasillo».
// Uso: npx vite-node tools/niveles/capturas.ts
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as ahora from "../../src/game/raidgen";
import * as antes from "./raidgen_antes";

const TILE = { w: 760, h: 920, pad: 6 };
const BG = [10, 12, 16], ROOM = [26, 32, 40], START = [29, 42, 29], BOSS = [45, 26, 26], LOOT = [42, 42, 26], COR = [32, 38, 47], EDGE = [57, 66, 79], TXT = [207, 214, 224];
const COL: Record<string, [number, number, number]> = {
  crate: [201, 162, 39], pillar: [230, 230, 230], rack: [162, 75, 216], barrier: [47, 198, 176], wall: [106, 114, 128],
  notch: [58, 66, 80], platform: [57, 167, 255], step: [42, 111, 168], deck: [57, 208, 255], block: [224, 138, 60],
  pad: [125, 255, 90], hazard: [255, 74, 58],
};

type Src = typeof ahora;
const SEEDS = [1, 4, 6, 8, 10, 12];
const THEMES = ["arena", "biolab", "labyrinth", "datacore", "reactor", "skyline"];
const ROOMS = 6;

// Fuente 5x7 mínima para numerar las losetas (semilla)
const DIG: Record<string, string[]> = {
  "0": ["111", "101", "101", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "010", "010", "111"],
  "2": ["111", "001", "001", "111", "100", "100", "111"], "3": ["111", "001", "001", "111", "001", "001", "111"],
  "4": ["101", "101", "101", "111", "001", "001", "001"], "5": ["111", "100", "100", "111", "001", "001", "111"],
  "6": ["111", "100", "100", "111", "101", "101", "111"], "7": ["111", "001", "001", "010", "010", "010", "010"],
  "8": ["111", "101", "101", "111", "101", "101", "111"], "9": ["111", "101", "101", "111", "001", "001", "111"],
};

class Img {
  d: Uint8Array;
  constructor(public w: number, public h: number) { this.d = new Uint8Array(w * h * 3); this.fill(0, 0, w, h, BG); }
  fill(x: number, y: number, w: number, h: number, c: [number, number, number]) {
    const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(this.w, Math.round(x + w)), y1 = Math.min(this.h, Math.round(y + h));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const k = (j * this.w + i) * 3; this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; }
  }
  frame(x: number, y: number, w: number, h: number, c: [number, number, number]) {
    this.fill(x, y, w, 1, c); this.fill(x, y + h - 1, w, 1, c); this.fill(x, y, 1, h, c); this.fill(x + w - 1, y, 1, h, c);
  }
  text(s: string, x: number, y: number, c: [number, number, number], s2 = 1) {
    for (const ch of s) { const g = DIG[ch]; if (g) g.forEach((row, j) => [...row].forEach((v, i) => { if (v === "1") this.fill(x + i * s2, y + j * s2, s2, s2, c); })); x += 4 * s2; }
  }
  png(): Buffer {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) { raw[y * (this.w * 3 + 1)] = 0; Buffer.from(this.d.buffer, y * this.w * 3, this.w * 3).copy(raw, y * (this.w * 3 + 1) + 1); }
    const crc = (b: Buffer) => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
    const chunk = (t: string, data: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(t, "ascii"), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(this.w, 0); ihdr.writeUInt32BE(this.h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
  }
}

function drawMap(img: Img, ox: number, oy: number, map: ahora.RaidMap, label: number) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of map.rooms) { x0 = Math.min(x0, r.cx - r.w / 2); x1 = Math.max(x1, r.cx + r.w / 2); z0 = Math.min(z0, r.cz - r.d / 2); z1 = Math.max(z1, r.cz + r.d / 2); }
  const pad = 6, S = Math.min((TILE.w - 8) / (x1 - x0 + 2 * pad), (TILE.h - 22) / (z1 - z0 + 2 * pad));
  const X = (x: number) => ox + 4 + (x - x0 + pad) * S, Z = (z: number) => oy + 16 + (z1 - z + pad) * S;
  // (el título de la loseta: número de semilla)
  img.text(String(label), ox + 6, oy + 4, TXT, 2);
  const seg = (alongZ: boolean, v: number, u0: number, u1: number, w: number) => {
    if (alongZ) img.fill(X(v - w / 2), Z(u1), w * S, (u1 - u0) * S, COR);
    else img.fill(X(u0), Z(v + w / 2), (u1 - u0) * S, w * S, COR);
  };
  for (const c of map.corridors) {
    const a = map.rooms[c.a], b = map.rooms[c.b];
    if (c.bend && c.sides) {
      // (pasillo en codo: dos tramos rectos hasta el punto de giro)
      const [sA, sB] = c.sides;
      const ax = sA === "e" ? a.cx + a.w / 2 : sA === "w" ? a.cx - a.w / 2 : a.cx, az = sA === "n" ? a.cz + a.d / 2 : sA === "s" ? a.cz - a.d / 2 : a.cz;
      const bx = sB === "e" ? b.cx + b.w / 2 : sB === "w" ? b.cx - b.w / 2 : b.cx, bz = sB === "n" ? b.cz + b.d / 2 : sB === "s" ? b.cz - b.d / 2 : b.cz;
      const az1 = sA === "n" || sA === "s", ua = az1 ? az : ax, ub = az1 ? c.bend[1] : c.bend[0];
      seg(az1, az1 ? a.cx : a.cz, Math.min(ua, ub), Math.max(ua, ub), c.width);
      const az2 = sB === "n" || sB === "s", vb = az2 ? bz : bx, wb = az2 ? c.bend[1] : c.bend[0];
      seg(az2, az2 ? b.cx : b.cz, Math.min(vb, wb), Math.max(vb, wb), c.width);
    } else {
      const alongZ = a.cx === b.cx;
      const [lo, hi] = alongZ ? (a.cz < b.cz ? [a, b] : [b, a]) : (a.cx < b.cx ? [a, b] : [b, a]);
      const u0 = alongZ ? lo.cz + lo.d / 2 : lo.cx + lo.w / 2, u1 = alongZ ? hi.cz - hi.d / 2 : hi.cx - hi.w / 2, v = alongZ ? a.cx : a.cz;
      seg(alongZ, v, u0, u1, c.width);
    }
  }
  for (const r of map.rooms) {
    img.fill(X(r.cx - r.w / 2), Z(r.cz + r.d / 2), r.w * S, r.d * S, r.kind === "start" ? START : r.kind === "boss" ? BOSS : r.kind === "loot" ? LOOT : ROOM);
    img.frame(X(r.cx - r.w / 2), Z(r.cz + r.d / 2), r.w * S, r.d * S, EDGE);
  }
  for (const r of map.rooms) for (const c of r.covers) {
    const k = c.kind ?? "crate", col = COL[k] ?? [136, 136, 136];
    img.fill(X(c.x - c.w / 2), Z(c.z + c.d / 2), Math.max(1, c.w * S), Math.max(1, c.d * S), k === "hazard" ? [120, 40, 34] : col);
  }
}

const out = resolve(process.cwd(), "docs/capturas/niveles");
mkdirSync(out, { recursive: true });
for (const [src, name] of [[antes, "antes"], [ahora, "despues"]] as [Src, string][]) {
  const sheet = new Img(TILE.w * 3 + 16, TILE.h * 2 + 16);
  SEEDS.forEach((seed, i) => {
    const map = src.generateRaid(seed, { rooms: ROOMS, difficulty: 2, theme: THEMES[i] });
    const ox = 4 + (i % 3) * (TILE.w + 4), oy = 4 + Math.floor(i / 3) * (TILE.h + 4);
    drawMap(sheet, ox, oy, map, seed);
    const one = new Img(TILE.w, TILE.h); drawMap(one, 0, 0, map, seed);
    writeFileSync(resolve(out, `${name}_s${seed}.png`), one.png());
  });
  writeFileSync(resolve(out, `${name}.png`), sheet.png());
  console.log("escrito", name, "semillas", SEEDS.join(","), "temas", THEMES.join(","));
}

