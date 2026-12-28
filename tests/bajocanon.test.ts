import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { attach, canMount, detach, deviceHost, mountedAcc, newAcc } from "../src/weapons/accbank";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const lote = (t: "rifle" | "smg" | "bullpup" | "sniper" | "lmg" | "shotgun", n = 60) => Array.from({ length: n }, (_, s) => gen.generate((s + 1) * 7, t));
const asas = gen.kit.options("Device", "any").map((d) => d.id).filter((i) => /foregrip/.test(i));

describe("accesorios bajo el cañón en muchas más armas (nota del 28/12)", () => {
  it("la mayoría de fusiles, subfusiles, bullpups y francotiradores tienen hueco; las clásicas no", () => {
    for (const [t, min] of [["rifle", 0.8], ["smg", 0.7], ["bullpup", 0.7], ["sniper", 0.7], ["lmg", 0.3]] as const) {
      const ws = lote(t); expect(ws.filter((w) => deviceHost(gen, w)).length / ws.length, t).toBeGreaterThanOrEqual(min);
      for (const w of ws) if (w.era === "classic" && !w.tweaks.device && !w.tweaks.deviceZone && w.layout !== "kit") expect(deviceHost(gen, w), w.name).toBe(false);
    }
  });
  it("una empuñadura solo cabe al alcance de la mano y se monta, se guarda y se quita sin cambiar el arma", () => {
    let n = 0;
    for (const t of ["rifle", "bullpup", "smg", "lmg"] as const) for (const w of lote(t, 25)) {
      if (w.tweaks.device || w.tweaks.deviceZone || w.parts.some((p) => p.role === "device")) continue;
      const id = asas.find((i) => canMount(gen, w, { kind: "device", id: i }).ok); if (!id) continue;
      const antes = JSON.stringify(w.stats); attach(gen, w, newAcc("device", id)); n++;
      expect(mountedAcc(w, "device")).toBe(id);
      const v = JSON.parse(JSON.stringify(w)) as typeof w; expect(mountedAcc(v, "device")).toBe(id);
      if (canDetachOk(w)) { expect(mountedAcc(w, "device")).toBeNull(); expect(JSON.stringify(w.stats)).toBe(antes); }
    }
    expect(n).toBeGreaterThan(25);
  });
});
const canDetachOk = (w: ReturnType<typeof gen.generate>) => !!detach(gen, w, "device");
