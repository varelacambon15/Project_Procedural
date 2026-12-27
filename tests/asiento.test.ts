import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Asiento, GOLPES } from "../src/game/asiento";

const corre = (tipo: string, evento: string, fps: number, t = 0.05) => { const a = new Asiento(); a.clase(tipo); a.golpe(evento); for (let i = 0; i < Math.round(t * fps); i++) a.update(1 / fps); return a; };

describe("peso del arma al recargar", () => {
  it("cada golpe llega a su desvío y no lo pasa", () => {
    for (const tipo of ["pistol", "rifle", "lmg"]) for (const ev of Object.keys(GOLPES)) {
      const a = new Asiento(); a.clase(tipo); a.golpe(ev); let max = 0; for (let i = 0; i < 480; i++) { a.update(1 / 480); max = Math.max(max, Math.abs(a.x[3])); }
      const pide = Math.abs(GOLPES[ev][3]); expect(max).toBeLessThanOrEqual(pide * 1.12); expect(max).toBeGreaterThanOrEqual(pide * 0.75);
    }
  });
  it("vuelve al reposo en menos de un segundo y deja de costar", () => {
    for (const tipo of ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "lmg"]) {
      const a = corre(tipo, "cargador_dentro", 60, 1); expect(Math.max(...a.x.slice(3).map(Math.abs))).toBeLessThan(5e-4);
      for (let i = 0; i < 120; i++) a.update(1 / 60); expect(a.vivo).toBe(false); expect(a.x).toEqual([0, 0, 0, 0, 0, 0]);
    }
  });
  it("se mueve igual a 30 que a 240 fotogramas", () => {
    const a = corre("rifle", "cargador_dentro", 30, 0.1), b = corre("rifle", "cargador_dentro", 240, 0.1); a.x.forEach((x, i) => expect(x).toBeCloseTo(b.x[i], 6));
  });
  it("todos los pasos de recarga con sonido tienen su golpe (menos el giro del tambor)", () => {
    const m = JSON.parse(readFileSync("assets/sonidos/manifest.json", "utf8")), ev = new Set<string>();
    for (const [t, v] of Object.entries<{ recarga?: { pasos: { evento: string }[] }[] }>(m.tipos)) if (t !== "crossbow") for (const r of v.recarga ?? []) for (const p of r.pasos) ev.add(p.evento);
    ev.delete("girar"); expect([...ev].filter((e) => !GOLPES[e])).toEqual([]);
  });
});
