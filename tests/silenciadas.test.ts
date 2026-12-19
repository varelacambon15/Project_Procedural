// E15: el arma silenciada no puede quedarse con una muestra que chillan o que no es un disparo. Las 27 silenciadas del
// manifest se midieron con `puente/herramientas/e15-audio.mjs` (espectro y envolvente; no se pueden oír en un test).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SILENCIADAS_ATIPICAS, filesOfType, pickShot, silencedOf, type SoundManifest } from "../src/game/sounds";

const m: SoundManifest = JSON.parse(readFileSync(new URL("../assets/sonidos/manifest.json", import.meta.url), "utf8"));

// Medidas de cada entrada silenciada: centroide de energía (Hz), cresta (pico/RMS, dB), instante del pico (ms) y
// nivel ponderado A (dB, escala relativa). Mediana de las 27: centroide 3251 Hz, cresta 20,9 dB.
const MEDIDA: Record<string, [number, number, number, number]> = {
  "disparo/pistol/silenciado_five7.ogg": [944, 20.1, 3, -7.9],
  "disparo/pistol/silenciado_gh_m9.ogg": [4904, 25.3, 11, 2.0],
  "disparo/pistol/silenciado_gh_mp443.ogg": [5058, 22.6, 36, 2.7],
  "disparo/pistol/silenciado_gh_p226.ogg": [6600, 24.9, 16, 7.2],
  "disparo/pistol/silenciado_gh_pdw.ogg": [4078, 12.8, 318, 13.6],
  "disparo/smg/silenciado_gh_matrx.ogg": [1779, 23.1, 17, -5.1],
  "disparo/smg/silenciado_gh_vectorcrb.ogg": [1671, 23.7, 18, -5.5],
  "disparo/smg/silenciado_gh_vepr.ogg": [1725, 23.2, 13, -5.6],
  "disparo/smg/silenciado_gh_cbjms.ogg": [2042, 22.6, 10, 0.5],
  "disparo/smg/silenciado_gh_bizon.ogg": [1970, 22.9, 20, 1.9],
  "disparo/smg/silenciado_msmc.ogg": [908, 20.7, 6, -5.8],
  "disparo/rifle/silenciado_m27.ogg": [8723, 20.4, 7, -8.7],
  "disparo/lmg/silenciado_gh_m27iar.ogg": [3251, 22.7, 22, -4.3],
  "disparo/shotgun/silenciado_gh_bulldog.ogg": [4110, 19.8, 36, 8.6],
  "disparo/shotgun/silenciado_gh_fp6.ogg": [6856, 18.9, 48, 14.4],
  "disparo/shotgun/silenciado_gh_mts255.ogg": [4384, 19.3, 69, 6.6],
  "disparo/shotgun/silenciado_gh_tac12.ogg": [2710, 19.1, 68, 5.4],
  "disparo/shotgun/silenciado_s12.ogg": [12798, 19.4, 7, -5.0],
  "disparo/sniper/silenciado_gh_l115.ogg": [3197, 22.4, 16, 4.9],
  "disparo/sniper/silenciado_gh_lynx.ogg": [2369, 23.9, 15, 0.0],
  "disparo/sniper/silenciado_gh_usr.ogg": [4754, 20.5, 37, 6.2],
  "disparo/sniper/silenciado_ballista.ogg": [8561, 19.7, 21, -12.9],
  "disparo/lmg/silenciado_gh_ameli.ogg": [3081, 20.6, 15, -4.2],
  "disparo/lmg/silenciado_gh_chainsaw.ogg": [3212, 20.9, 20, -2.7],
  "disparo/lmg/silenciado_gh_lsat.ogg": [3214, 22.0, 16, -2.8],
  "disparo/lmg/silenciado_lsat.ogg": [7473, 19.2, 4, -10.3],
};
const CENTROIDE_MED = 3251, CRESTA_MED = 20.9;

describe("E15: muestras silenciadas atípicas", () => {
  const entradas = Object.values(m.tipos).flatMap((t) => t.silenciado ?? []); // 27 entradas, 26 archivos (la del M27 IAR sale en rifle y lmg)

  it("están medidas las 26 silenciadas distintas del manifest (si se añade una, medirla antes)", () => {
    expect(entradas.length).toBe(27);
    expect([...Object.keys(MEDIDA)].sort()).toEqual([...new Set(entradas)].sort());
  });

  it("la lista de excluidas es la que sale de la medida: chilla (centroide ≥ 2× la mediana) o sin ataque", () => {
    const regla = Object.keys(MEDIDA).filter((f) => {
      const [centroide, cresta, picoMs] = MEDIDA[f];
      return centroide >= 2 * CENTROIDE_MED || cresta <= CRESTA_MED - 5 || picoMs > 100;
    });
    expect(Object.keys(SILENCIADAS_ATIPICAS).sort()).toEqual(regla.sort());
    expect(regla.length).toBe(7); // 27 → 20 silenciadas que valen (26 % de las armas silenciadas tocaba una atípica)
  });

  it("ningún tipo con silenciadoras se queda sin muestra válida", () => {
    for (const [tipo, t] of Object.entries(m.tipos)) {
      const buenas = silencedOf(t);
      if (!t.silenciado?.length) { expect(buenas).toEqual([]); continue; }
      expect(buenas.length, tipo).toBeGreaterThan(0);
      expect(buenas.length + t.silenciado.filter((f) => SILENCIADAS_ATIPICAS[f]).length, tipo).toBe(t.silenciado.length);
    }
  });

  it("ninguna arma silenciada elige una atípica (500 semillas por tipo)", () => {
    for (const tipo of ["pistol", "smg", "rifle", "shotgun", "sniper", "lmg"]) {
      const vieja = m.tipos[tipo].silenciado!;
      let antes = 0; // semillas con las que la regla vieja (seed % lista) caía en una atípica
      for (let seed = 0; seed < 500; seed++) {
        if (SILENCIADAS_ATIPICAS[vieja[(seed >>> 0) % vieja.length]]) antes++;
        const p = pickShot(m, tipo, true, Math.random, seed)!;
        expect(p.quiet, `${tipo} ${seed}`).toBe(true);
        expect(SILENCIADAS_ATIPICAS[p.main], `${tipo} seed ${seed}`).toBeUndefined();
        expect(vieja).toContain(p.main);
      }
      if (vieja.some((f) => SILENCIADAS_ATIPICAS[f])) expect(antes, tipo).toBeGreaterThan(0); // (el cambio se nota)
    }
  });

  it("la pistola con la muestra sin ataque: la 5.ª de su lista, que salía con seed % 5 = 4", () => {
    const pistolas = m.tipos.pistol.silenciado!;
    expect(pistolas).toHaveLength(5); expect(SILENCIADAS_ATIPICAS[pistolas[4]]).toBeDefined(); expect(SILENCIADAS_ATIPICAS[pistolas[3]]).toBeDefined();
    for (let seed = 3; seed < 500; seed += 1) expect(pickShot(m, "pistol", true, Math.random, seed)!.main).not.toBe(pistolas[4]);
    expect(pickShot(m, "pistol", true, Math.random, 4)!.main).toBe(silencedOf(m.tipos.pistol)[4 % 3]);
  });

  it("las atípicas no se cargan con su tipo", () => {
    for (const tipo of ["pistol", "rifle", "lmg", "shotgun", "sniper"]) for (const f of filesOfType(m, tipo)) expect(SILENCIADAS_ATIPICAS[f], f).toBeUndefined();
  });

  it("sin silenciador no cambia nada", () => {
    for (const tipo of ["pistol", "rifle", "shotgun"]) {
      const p = pickShot(m, tipo, false, Math.random, 77)!;
      expect(m.tipos[tipo].disparo).toContain(p.main); expect(p.quiet).toBe(false);
    }
  });
});
