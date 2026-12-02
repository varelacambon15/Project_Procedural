// Tanda 4 de la auditoría del taller: ajuste fino por COPIA de accesorio (tune de −1 a 1 en pasos de 0,25).
// Catálogo acotado; el ajuste da una ventaja y una pega en porcentaje sobre la estadística ya calculada, nunca saca
// el arma de su banda de poder y viaja con la pieza al banco y de vuelta, también en las partidas guardadas.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, computeStats } from "../src/weapons/generator";
import { ACC_KINDS, attach, canMount, detach, inBand, maxTune, mountedAcc, mountedTune, newAcc, setMountedTune, type AccKind } from "../src/weapons/accbank";
import { TUNE_STEP, cleanTune, tuneMods, tuneRow } from "../src/weapons/acctune";
import { SAVE_VERSION, parseSave } from "../src/game/save";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 41 + 3));
/** Arma con mira puesta y margen de ajuste de ±0,5 (stats lejos de los topes, para poder ver el signo del efecto). */
function opticHost() {
  for (let s = 0; s < 1500; s++) {
    const w = gen.generate(s * 37 + 11);
    if (w.stats.precision < 20 || w.stats.precision > 80 || w.stats.manejo < 20 || w.stats.manejo > 80) continue;
    if (!canMount(gen, w, { kind: "optic", id: "acc:reddot" }).ok) continue;
    const c = structuredClone(w); attach(gen, c, newAcc("optic", "acc:reddot"));
    if (maxTune(gen, c, "optic") >= 0.5) return c;
  }
  throw new Error("no hay arma con margen de ajuste de mira");
}

describe("ajuste fino por accesorio (tune)", () => {
  it("dos copias del mismo accesorio con ajustes distintos dan estadísticas distintas", () => {
    const base = opticHost();
    const hi = structuredClone(base), lo = structuredClone(base);
    setMountedTune(gen, hi, "optic", 0.5);
    setMountedTune(gen, lo, "optic", -0.5);
    expect(hi.stats).not.toEqual(lo.stats);
    // La mira más cerca del ojo se maneja mejor y se apunta algo peor: manejo +6·t %, precisión −4·t %
    expect(hi.stats.manejo).toBeGreaterThan(lo.stats.manejo);
    expect(hi.stats.precision).toBeLessThan(lo.stats.precision);
    // El ajuste es de la copia: cada arma conserva el suyo
    expect(mountedTune(hi, "optic")).toBe(0.5);
    expect(mountedTune(lo, "optic")).toBe(-0.5);
    // Un ajuste en pasos que no son de 0,25 se redondea (0,3 → 0,25) y el +3 se recorta a 1
    expect(cleanTune(0.3)).toBe(TUNE_STEP);
    expect(cleanTune(3)).toBe(1);
  });

  it("desmontar pasa el ajuste al banco y volver a montarlo lo trae de vuelta", () => {
    const w = opticHost();
    setMountedTune(gen, w, "optic", 0.5);
    const before = structuredClone(w.stats);
    const item = detach(gen, w, "optic");
    expect(item).not.toBeNull();
    expect(item!.tune).toBe(0.5);                       // viaja con la pieza
    expect(mountedTune(w, "optic")).toBe(0);            // el arma se queda sin ajuste en esa zona
    expect(w.accTune?.optic).toBeUndefined();
    attach(gen, w, item!);
    expect(mountedTune(w, "optic")).toBe(0.5);          // y vuelve con ella
    expect(w.stats).toEqual(before);                    // mismo resultado, determinista
    // Una pieza sin ajuste no lo inventa al pasar por el banco
    expect(newAcc("optic", "acc:reddot").tune).toBeUndefined();
  });

  it("ningún ajuste saca el arma de su banda (30 semillas × 3 rarezas, con maxTune)", () => {
    let tuned = 0;
    for (let s = 0; s < 30; s++) for (const r of ["comun", "rara", "legendaria"] as const) {
      const w = gen.generate(s * 73 + 5, undefined, r);
      expect(inBand(gen, w)).toBe(true);
      for (const k of ACC_KINDS) {
        if (!mountedAcc(w, k)) continue;
        const m = maxTune(gen, w, k);
        if (!m) continue;
        tuned++;
        for (const t of [m, -m]) {
          const c = structuredClone(w); setMountedTune(gen, c, k, t);
          expect(mountedTune(c, k)).toBe(t);
          expect(inBand(gen, c)).toBe(true);
        }
      }
    }
    expect(tuned).toBeGreaterThan(20);
    // Y una copia del banco con el ajuste al máximo se recorta al montarla: nunca deja el arma fuera de banda
    const host = Array.from({ length: 800 }, (_, s) => gen.generate(s * 17 + 601)).find((x) => !x.optic && gen.opticOptions(x).length)!;
    const c = structuredClone(host);
    attach(gen, c, newAcc("optic", "acc:reddot", 1));
    expect(inBand(gen, c)).toBe(true);
    expect(Math.abs(mountedTune(c, "optic"))).toBeLessThanOrEqual(maxTune(gen, c, "optic"));
  });

  it("al cargar, el ajuste se recorta a [−1, 1] y a pasos de 0,25; sin `tune` queda neutro", () => {
    const raw = { version: SAVE_VERSION, weapons: [], bank: [
      { uid: 1, kind: "optic", id: "acc:reddot", tune: 3 },
      { uid: 2, kind: "muzzle", id: "acc:brake", tune: 0.3 },
      { uid: 3, kind: "device", id: "k-att-foregrip-west-01" },
      { uid: 4, kind: "optic", id: "acc:holo", tune: -2 },
      { uid: 5, kind: "muzzle", id: "acc:compensator", tune: "raro" },
    ] };
    const p = parseSave(JSON.stringify(raw));
    expect(p.ok).toBe(true); if (!p.ok) return;
    const tune = (i: number) => p.data.bank[i].tune ?? 0;
    expect([tune(0), tune(1), tune(2), tune(3), tune(4)]).toEqual([1, 0.25, 0, -1, 0]);
    // El ajuste montado en el arma guardado se valida igual (sin la clave = neutro, como las partidas viejas)
    const w = gen.generate(7) as unknown as Record<string, unknown>;
    w.accTune = { optic: 5, muzzle: -0.3, device: 0.1, light: 1 };
    const q = parseSave(JSON.stringify({ version: SAVE_VERSION, weapons: [{ spec: w, ammo: 1, area: "pack", index: 0 }] }));
    expect(q.ok).toBe(true); if (!q.ok) return;
    expect(q.data.weapons[0].spec.accTune).toEqual({ optic: 1, muzzle: -0.25 });
    const old = parseSave(JSON.stringify({ version: SAVE_VERSION, weapons: [] }));
    expect(old.ok && old.data.weapons).toEqual([]);
  });

  it("la ranura de módulo (luz) no tiene ajuste", () => {
    expect(tuneRow("light", "pa-light-long")).toBeNull();
    expect(tuneMods("light", "pa-light-long", 1)).toEqual({});
    expect(newAcc("light", "pa-light-long", 0.5).tune).toBeUndefined();
    const w = many(600).find((x) => x.tweaks.light?.id)!;
    expect(w).toBeTruthy();
    expect(maxTune(gen, w, "light")).toBe(0);
    // Aunque alguien escriba un ajuste en la luz, no cambia ninguna estadística
    const before = structuredClone(w.stats), c = structuredClone(w);
    setMountedTune(gen, c, "light", 1);
    expect(computeStats(c)).toEqual(before);
  });
});

describe("fila del choke", () => {
  it("los chokes de escopeta (acc:choke-*) usan su propia fila", () => {
    expect(tuneRow("muzzle", "acc:choke-full")).toBe("choke");
    expect(tuneRow("muzzle", "acc:choke-cyl")).toBe("choke");
    expect(tuneMods("muzzle", "acc:choke-mod", 1)).toEqual({ alcance: 8, dano: -4 });
  });
});
