// Regresiones de geometría de armas (auditoría 17/12): pistolas kit demasiado largas (R001-R006),
// junta de culata separada (B004-B006) y empuñadura flotante (F059).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, contactPieces, profileGap } from "../src/weapons/generator";
import type { Manifest, RarityId, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const TYPE_LENGTH: Record<string, number> = { pistol: 0.22, revolver: 0.26, smg: 0.5, rifle: 0.9, bullpup: 0.75, shotgun: 1.0, sniper: 1.2, lmg: 1.15 };

function lengthRatio(w: WeaponSpec): number {
  let x0 = Infinity, x1 = -Infinity;
  for (const p of gen.silhouette(w.layout, w.parts, w.tweaks, w.barrelLength)) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; }
  return (x1 - x0) / (TYPE_LENGTH[w.type] ?? 0.9);
}

function longGaps(w: WeaponSpec): { stock: number; grip: number } {
  const get = (role: string) => gen.byId.get(w.parts.find((p) => p.role === role)!.from)!;
  const recv = get("receiver"), front = get("front");
  const opt = (role: "stock" | "grip", none?: boolean) => (none ? recv : get(role));
  const stock = opt("stock", recv.noStock), grip = opt("grip", recv.noGrip);
  const placed = contactPieces(recv, stock, front, grip, w.tweaks)!;
  const recvP = placed[0].p;
  const stockP = placed.find((x) => x.role === "stock");
  const gripP = placed.find((x) => x.role === "grip");
  let gripGap = Infinity;
  if (gripP) for (const other of placed) if (other !== gripP) gripGap = Math.min(gripGap, profileGap(gripP.p, other.p));
  return { stock: stockP ? profileGap(stockP.p, recvP) : 0, grip: Number.isFinite(gripGap) ? gripGap : 0 };
}

describe("geometría de armas: regresiones 17/12", () => {
  it("pistolas kit (R001-R006): largo total dentro del límite de 1,45 veces el tipo", () => {
    const combos: [string, number, RarityId][] = [  // (R003: 23/12, la 215 da ahora una pistola de corredera; la 843 es la misma pistola de kit, piezas y cañón; con el lote de armas nuevas cambian también R002, B004-B006 y F059: mismas bases, mismos límites)
      ["R001", 7, "comun"], ["R002", 35, "epica"], ["R003", 843, "rara"],
      ["R004", 45, "rara"], ["R005", 79, "epica"], ["R006", 121, "comun"],
    ];
    for (const [num, seed, rarity] of combos) {
      const w = gen.generate(seed, "pistol", rarity);
      expect(w.layout, num).toBe("kit");
      expect(["k-platform-9-01", "k-platform-9-02"], num).toContain(w.parts[0].from);
      expect(lengthRatio(w), num).toBeLessThanOrEqual(1.45);
    }
  });

  it("culatas propias (B004-B006) y empuñadura propia (F059) siguen pegadas al cajón", () => {
    const stocks: [string, number, "bullpup", RarityId][] = [
      ["B004", 2, "bullpup", "comun"], ["B005", 4, "bullpup", "comun"], ["B006", 70, "bullpup", "rara"],
    ];
    for (const [num, seed, type, rarity] of stocks) {
      const w = gen.generate(seed, type, rarity);
      expect(w.layout, num).toBe("modular-long");
      expect(w.parts[0].from, num).toBe("x-k-mauler-b");
      expect(longGaps(w).stock, num).toBeLessThanOrEqual(0.003);
    }
    const f = gen.generate(48, "rifle", "comun");
    expect(f.layout).toBe("modular-long");
    expect(f.parts[0].from).toBe("x-p2-rd-556");
    expect(longGaps(f).grip).toBeLessThanOrEqual(0.006);
  });
});
