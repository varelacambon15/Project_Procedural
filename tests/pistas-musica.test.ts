// Pistas musica (carril D): el catálogo de music.ts resuelve a ficheros reales en assets/music
// (servido como ./music/ por publicDir vite.config.ts:82), una vez por pista, sin huérfanos ni escapes.
// Heredado sin recontar: entradas/fundidos en musica-entradas.test.ts y pickTrack en music.test.ts.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { GRID, HALL_PLAYLIST, STINGS, pickTrack, type MusicScene } from "../src/game/music";
import { hasKey } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TREE = join(ROOT, "assets/music");
const meta = JSON.parse(readFileSync(join(TREE, "musica.json"), "utf8")) as Record<string, { dur: number; loopEnd: number }>;

const loopIds = new Set<string>(HALL_PLAYLIST);
for (const scene of ["title", "loading", "range", "command", "raid", "procnet", "procnet5", "boss", "defense", "shaft"] as MusicScene[])
  for (const intensity of [0, 1, 2] as const)
    for (const extra of [{}, { bossPhase: 2 as const }, { wave: true }, { wave: false }, { travel: true }]) {
      const id = pickTrack({ scene, intensity, ...extra });
      if (id && id !== "hall") loopIds.add(id);
    }
const stingIds = Object.values(STINGS);
const declared = [...loopIds, ...stingIds];

describe("pistas musica: catálogo ↔ fichero", () => {
  it("17 bucles + 5 stings, ids únicos y sin escapes del árbol", () => {
    expect(loopIds.size).toBe(17);
    expect(stingIds).toHaveLength(5);
    expect(new Set(declared).size).toBe(22);
    expect(new Set(stingIds).size).toBe(5);
    for (const id of declared) expect(id).toMatch(/^[a-z0-9][a-z0-9-]*$/);
  });

  it("todo id declarado existe en assets/music con tamaño > 0, y ningún .ogg queda sin pista", () => {
    for (const id of declared) {
      const p = join(TREE, `${id}.ogg`);
      expect(existsSync(p), id).toBe(true);
      expect(statSync(p).size, id).toBeGreaterThan(0);
    }
    const disk = readdirSync(TREE).filter((f) => f.endsWith(".ogg")).map((f) => f.slice(0, -4)).sort();
    expect(disk).toEqual([...declared].sort());
  });

  it("GRID cubre los bucles salvo ambient-03 (declarado sin rejilla, music.ts:66) y cabe en musica.json", () => {
    expect(Object.keys(GRID).sort()).toEqual([...loopIds].filter((id) => id !== "ambient-03").sort());
    expect(Object.keys(GRID)).toHaveLength(16);
    for (const [id, g] of Object.entries(GRID)) {
      expect(meta[id], id).toBeDefined();
      expect(g.end, id).toBeLessThanOrEqual(meta[id].dur);
      expect(meta[id].loopEnd, id).toBeLessThanOrEqual(meta[id].dur);
      expect(meta[id].loopEnd, id).toBeGreaterThan(0);
    }
    expect(Object.keys(meta).sort()).toEqual([...Object.keys(GRID), ...stingIds].sort());
  });

  it("el consumidor monta el director en ./music/ y dispara los 5 stings", () => {
    const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
    expect(main).toContain('new MusicDirector("./music/")');
    for (const k of Object.keys(STINGS)) expect(main).toContain(`music.sting("${k}")`);
  });
});

describe("pistas musica: estaciones del hall (hallprops, solo lectura)", () => {
  const hallprops = readFileSync(join(ROOT, "src/game/hallprops.ts"), "utf8");

  it("las 4 estaciones tienen clave hb.st.* en ES y EN, y fuente: lista, síntesis o silencio", () => {
    const stations = [...hallprops.match(/const STATIONS = \[([^\]]+)\]/)![1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
    expect(stations).toEqual(["ambient", "neon", "pulse", "off"]);
    for (const s of stations) for (const lang of ["en", "es"] as const) expect(hasKey(lang, `hb.st.${s}`), `${s} ${lang}`).toBe(true);
    expect(hallprops).toContain('setMusicOn(this.station === "ambient")'); // ambient = HALL_PLAYLIST; resto corta el director
    expect(hallprops).toContain('this.station === "neon" || this.station === "pulse"'); // síntesis WebAudio
    expect(HALL_PLAYLIST.length).toBeGreaterThan(0); // la estación ambient no está vacía
  });
});
