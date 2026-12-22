// E17: inventario del pack (assets/sonidos/manifest.json). Cada archivo del manifest suena en el juego o está apuntado
// en FUERA con el motivo. Cruza el manifest con la selección real (filesOfType, pickRemoteShot, impactKey, stepKey) y
// con las claves de `efectos` que aparecen en src: una muestra nueva en el manifest obliga a clasificarla.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { SURFACES, impactKey, stepKey } from "../src/game/surfaces";
import { filesOfType, pickRemoteShot, REMOTE_SHOT, type SoundManifest } from "../src/game/sounds";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const m: SoundManifest = JSON.parse(readFileSync(join(ROOT, "assets/sonidos/manifest.json"), "utf8"));
/** Tipos del juego que usan el pack (launcher y flamethrower van con síntesis; el bullpup suena como fusil). */
const GAME = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"];

const srcFiles: string[] = [];
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith(".ts")) srcFiles.push(p); } };
walk(join(ROOT, "src"));
const src = srcFiles.map((p) => readFileSync(p, "utf8")).join("\n");
const mentions = (k: string) => new RegExp(`(^|[^A-Za-z0-9_])${k}([^A-Za-z0-9_]|$)`, "m").test(src);

/** Archivos del manifest que el juego puede reproducir (por arma, por efecto o por superficie). */
function reachable(): Set<string> {
  const used = new Set<string>();
  for (const t of GAME) for (const f of filesOfType(m, t)) used.add(f);
  for (const [k, fs] of Object.entries(m.efectos)) {
    const bySurface = SURFACES.some((s) => impactKey(s) === k || stepKey(s) === k);
    if (bySurface || mentions(k)) for (const f of fs) used.add(f);
  }
  return used;
}
const storm = (m as SoundManifest & { scifi_storm_psr: Record<string, string | string[]> }).scifi_storm_psr;
const manifestFiles = new Set<string>([
  ...Object.values(m.tipos).flatMap((t) => filesOfType({ tipos: { x: t }, efectos: {} } as SoundManifest, "x")),
  ...Object.values(m.efectos).flat(),
  ...Object.values(storm).flatMap((v) => (Array.isArray(v) ? v : [v])),
]);

/**
 * Sin uso en el juego y por qué (E17, 20/12), por clave del manifest. Fuera del manifest quedan además `voces/` (140 wav
 * de la rama de voces), `ia/` (95 wav del asistente del vestíbulo) y `efectos/granada_tiempo*.mp3` (suenan por ruta
 * directa en grenadefx.ts). */
const FUERA: [clave: string, motivo: string][] = [
  ["tipos.crossbow", "no hay arma tipo ballesta (WeaponType no la tiene); candidata para el arponero, pendiente de oído"],
  ["efectos.melee_espada_swing", "no hay espada: el cuerpo a cuerpo son puños, patada, rodillazo, codo, culatazo y el cuchillo del gadget"],
  ["efectos.melee_hacha_golpe", "no hay hacha"],
  ["scifi_storm_psr", "set de un arma de la era sci-fi (carga, apagado, recarga): no existe tal arma y el Storm Caller no se toca"],
];
const filesOfKey = (k: string): string[] =>
  k === "scifi_storm_psr" ? Object.values(storm).flatMap((v) => (Array.isArray(v) ? v : [v])) : k.startsWith("tipos.") ? filesOfType(m, k.slice(6)) : m.efectos[k.slice("efectos.".length)] ?? [];
/** Archivo sin uso → motivo. */
const fuera = new Map<string, string>(FUERA.flatMap(([k, why]) => filesOfKey(k).map((f) => [f, why] as [string, string])));

describe("inventario del pack de sonidos", () => {
  it("todos los archivos del manifest existen en disco", () => {
    expect(manifestFiles.size).toBeGreaterThan(300);
    for (const f of manifestFiles) expect(statSync(join(ROOT, "assets/sonidos", f)).isFile(), f).toBe(true);
  });

  it("cada archivo suena en el juego o está en FUERA con su motivo (ni sobra ni falta ninguno)", () => {
    const used = reachable();
    for (const f of manifestFiles) if (!used.has(f)) expect(fuera.get(f), `${f} sin uso y sin motivo`).toBeDefined();
    for (const [f, why] of fuera) {
      expect(manifestFiles.has(f), `${f}: fila FUERA de un archivo que ya no está en el manifest`).toBe(true);
      expect(used.has(f), `${f} está en FUERA pero ya suena (${why})`).toBe(false);
    }
  });

  it("antes→después: 40 archivos sin uso al empezar E17, 24 después (los 16 `lejano` que sobraban ya suenan en el clon)", () => {
    const used = reachable();
    expect([...manifestFiles].filter((f) => !used.has(f)).length).toBe(24);
    const far = new Set<string>();
    for (const t of GAME) for (let i = 0; i < 60; i++) { const p = pickRemoteShot(m, t, 40, () => i / 60); if (p?.eco) far.add(p.eco); }
    for (const t of ["revolver", "smg", "rifle", "shotgun", "sniper", "lmg"]) for (const f of m.tipos[t].lejano ?? []) expect(far.has(f), `${t}: ${f}`).toBe(true);
  });
});

describe("disparo ajeno por distancia (clon de la cacería)", () => {
  const rifle = (d: number, rand: () => number = () => 0) => pickRemoteShot(m, "rifle", d, rand)!;

  it("cerca suena la muestra seca del jugador (0.55) y ningún eco", () => {
    const p = rifle(3);
    expect(m.tipos.rifle.disparo).toContain(p.main); expect(p.mainGain).toBe(REMOTE_SHOT.gain);
    expect(p.eco).toBeNull(); expect(p.ecoGain).toBe(0);
  });

  it("a medio camino suenan las dos en mezcla de igual potencia (seno y coseno)", () => {
    const p = rifle((REMOTE_SHOT.cerca + REMOTE_SHOT.lejos) / 2);
    expect(p.mainGain).toBeCloseTo(REMOTE_SHOT.gain * Math.SQRT1_2, 9);
    expect(p.ecoGain).toBeCloseTo(REMOTE_SHOT.ecoGain * Math.SQRT1_2, 9);
    expect(m.tipos.rifle.disparo).toContain(p.main); expect(m.tipos.rifle.lejano).toContain(p.eco);
  });

  it("lejos suena solo el eco `lejano`, con variación de tono y el de pistola y revólver algo más alto (vienen más flojos)", () => {
    const p = rifle(40);
    expect(p.main).toBeNull(); expect(p.mainGain).toBe(0); expect(m.tipos.rifle.lejano).toContain(p.eco);
    expect(p.ecoGain).toBe(REMOTE_SHOT.ecoGain); expect(p.rolloff).toBe(REMOTE_SHOT.ecoRolloff);
    expect(rifle(40, () => 0).rate).toBeCloseTo(0.97, 9); expect(rifle(40, () => 1).rate).toBeCloseTo(1.03, 9);
    expect(pickRemoteShot(m, "pistol", 40)!.ecoGain).toBeCloseTo(REMOTE_SHOT.ecoGain * 10 ** (4 / 20), 9);
  });

  it("el eco varía de muestra y el bullpup suena como fusil; los tipos sin pack devuelven null", () => {
    const all = new Set(Array.from({ length: 50 }, (_, i) => rifle(40, () => i / 50).eco!));
    expect(all.size).toBe(m.tipos.rifle.lejano!.length);
    expect(m.tipos.rifle.lejano).toContain(pickRemoteShot(m, "bullpup", 40)!.eco);
    expect(pickRemoteShot(m, "harpoon", 40)).toBeNull(); expect(pickRemoteShot(m, "launcher", 3)).toBeNull();
  });

  it("un tipo sin `lejano` sigue sonando con su muestra seca, también lejos", () => {
    const p = pickRemoteShot({ tipos: { x: { disparo: ["a.ogg"] } }, efectos: {} }, "x", 80, () => 0)!;
    expect(p).toEqual({ main: "a.ogg", mainGain: REMOTE_SHOT.gain, eco: null, ecoGain: 0, rolloff: REMOTE_SHOT.ecoRolloff, rate: 0.97 });
  });
});

// ---------- Calibración con el pack medido (puente/herramientas/medir-sonidos.mjs) ----------
/** Por tipo: dBFS de la ventana de 100 ms más fuerte de la seca y del eco, y pico del eco (medianas). */
const MED: Record<string, { seco: number; eco: number; pico: number }> = {
  pistol: { seco: -12, eco: -29.5, pico: -6.5 }, revolver: { seco: -9.3, eco: -29.5, pico: -6.8 }, smg: { seco: -11.4, eco: -19.8, pico: -6.2 },
  rifle: { seco: -7.4, eco: -20.9, pico: -5.7 }, shotgun: { seco: -9.5, eco: -18.2, pico: -6 }, sniper: { seco: -10.8, eco: -18.2, pico: -6 }, lmg: { seco: -10.5, eco: -21.3, pico: -6.2 },
};
const att = (d: number, rolloff: number) => 3 / (3 + rolloff * Math.max(0, d - 3)); // PannerNode inverso del juego (referencia 3 m)
const db = (x: number) => 20 * Math.log10(x);
/** Nivel audible (dBFS) del disparo ajeno a `d` m: seca y eco, cada uno con la caída de su posicional, sumados en potencia. */
function level(t: string, d: number): number {
  const { seco, eco } = MED[t], p = pickRemoteShot(m, t, d)!;
  return db(Math.hypot(p.mainGain * att(d, 0.7) * 10 ** (seco / 20), p.ecoGain * att(d, p.rolloff) * 10 ** (eco / 20)));
}
const secoAntes = (t: string, d: number) => db(0.55 * att(d, 0.7)) + MED[t].seco; // lo que sonaba el clon antes de E17

describe("calibración del eco lejano con el pack medido", () => {
  it("de lejos el clon suena entre +1 y +10 dB por encima de antes en todos los tipos, sin acercarse al disparo cercano", () => {
    for (const t of Object.keys(MED)) {
      for (const d of [24, 40, 60]) expect(level(t, d) - secoAntes(t, d), `${t} a ${d} m`).toBeGreaterThanOrEqual(0.8);
      expect(level(t, 24) - secoAntes(t, 24), t).toBeLessThanOrEqual(10.5);
      expect(level(t, 24), t).toBeLessThan(db(0.55) + MED[t].seco - 5); // a 24 m sigue sonando a distancia
    }
  });

  it("el volumen no sube al alejarse (mezcla sin baches perceptibles)", () => {
    for (const t of Object.keys(MED)) for (let d = 10; d < 80; d++) expect(level(t, d + 1) - level(t, d), `${t} de ${d} a ${d + 1} m`).toBeLessThanOrEqual(0.8);
  });

  it("un eco solo no pasa de −6 dBFS de pico a 24 m (el bus maestro no tiene limitador)", () => {
    for (const t of Object.keys(MED)) {
      const p = pickRemoteShot(m, t, 24)!;
      expect(MED[t].pico + db(p.ecoGain * att(24, p.rolloff)), t).toBeLessThanOrEqual(-5.9);
    }
  });
});
