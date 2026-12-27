import { describe, expect, it } from "vitest";
import { campaignRaidMap, planLevel } from "../src/game/campaign";
import { FACCIONES, conFaccion, debilidad, familia } from "../src/game/facciones";
import { campaignLevel } from "../src/game/procnetlevels";
import { generateRaid, rng } from "../src/game/raidgen";
import { floorInfo } from "../src/game/shaftpartida";
import { preparaPlanta, salasDe, dificultad } from "../src/game/torreplanta";

const parte = (l: string[], f: string) => l.filter((k) => familia(k) === f).length / l.length;
describe("Facciones por lugar", () => {
  it("la fundición es de máquinas, el biolab de bichos y el centro de datos de soldados con gente cuerpo a cuerpo", () => {
    const junta = (e: number) => { const out: string[] = []; for (let n = 1; n <= 9; n++) for (let s = 1; s <= 6; s++) { const l = campaignLevel(e, n, s * 977), m = campaignRaidMap(s * 977, l, planLevel(l, s * 977)); for (const r of m.rooms) if (r.kind === "fight") out.push(...r.enemies); } return out; };
    const [e1, e2, e3] = [1, 2, 5].map(junta), /* (el laberinto ya no es etapa: se mira su reparto) */ e4 = Array.from({ length: 40 }, (_, s) => conFaccion(Array(8).fill("cyberpistol"), "labyrinth", rng(s))).flat(), info = [e1, e2, e3, e4].map((l) => ["soldado", "maquina", "bicho", "fallo"].map((f) => Math.round(parte(l, f) * 100)).join("/")); console.log("soldado/máquina/bicho/fallo por etapa", info);
    expect(parte(e1, "soldado")).toBeGreaterThan(0.5); expect(e1).toContain("cyberblade"); expect(parte(e2, "maquina")).toBeGreaterThan(0.45); expect(parte(e3, "bicho")).toBeGreaterThan(0.2); expect(parte(e4, "fallo")).toBeGreaterThan(parte(e1, "fallo"));
  });
  it("no toca objetivos ni élites, no pasa del tope y repite lo mismo con la misma semilla", () => {
    const g = ["commander", "cyberelite", ...Array(8).fill("cyberpistol")];
    for (const t of Object.keys(FACCIONES)) for (let s = 1; s <= 60; s++) { const a = conFaccion(g, t, rng(s)); expect(a.slice(0, 2)).toEqual(["commander", "cyberelite"]); expect(a.length).toBeLessThanOrEqual(12); expect(a.length).toBeGreaterThanOrEqual(g.length); expect(conFaccion(g, t, rng(s))).toEqual(a); expect(a.filter((k) => k === "caster").length).toBeLessThanOrEqual(1); }
    expect(conFaccion(g, "nada", rng(1))).toEqual(g);
  });
  it("en el Descenso también manda el tema del estrato", () => {
    for (let s = 1; s <= 40; s++) { const f = floorInfo(s, 3), m = generateRaid(s, { rooms: salasDe(f), difficulty: dificultad(f).nivel, theme: f.theme, layout: "chain" }); preparaPlanta(m, f); for (const r of m.rooms) if (r.kind === "fight") expect(r.enemies.length).toBeGreaterThan(0); }
  });
  it("punto flojo de cada familia; los jefes no tienen", () => {
    expect(debilidad("drone", "electrico")).toBe(1.25); expect(debilidad("swarmling", "fuego")).toBe(1.25); expect(debilidad("drone", "fuego")).toBe(1); expect(debilidad("cyberpistol", "electrico")).toBe(1); expect(debilidad("mech", "electrico", true)).toBe(1);
  });
});
