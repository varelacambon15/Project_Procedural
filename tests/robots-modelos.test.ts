// Robots con modelo detallado (24/12): cada GLB trae las piezas que mueve el juego, cabe en su presupuesto y tiene versión ligera con los mismos nodos.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MODEL_SHAPES, ROBOT_SHAPES, enemyModelUrl, zoneOf, type ModelShape } from "../src/game/enemymodels";

const lee = (f: string) => { const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString("utf8")); let t = 0; for (const m of j.meshes) for (const p of m.primitives) t += (p.indices === undefined ? j.accessors[p.attributes.POSITION].count : j.accessors[p.indices].count) / 3; return { nodos: j.nodes.map((x: { name: string }) => x.name) as string[], tri: t }; };
const n = (p: string, k: number) => Array.from({ length: k }, (_, i) => `${p}${i + 1}`);
const MUEVE: Partial<Record<ModelShape, string[]>> = { hound: ["mov_mandibula", ...n("mov_pata_", 4)], repairer: [...n("mov_rotor_", 4), "mov_brazo", "haz_soldadura"], sentinel: ["mov_anillo", "mov_canon", "escudo_panel_1"], gunroller: ["mov_rueda", "mov_torreta"], bomber: ["carga_1", "carga_2"], swarmling: n("mov_pata_", 8), mech: ["mov_torso", "mov_brazo_der", "mov_brazo_izq", "mov_pierna_der", "mov_pierna_izq"], drone: [...n("mov_rotor_", 4), "mov_canon"], spider: n("mov_pata_", 6), roller: ["mov_bola", "banda_luz"], turret: ["mov_cabeza", "mov_canon", "nucleo_luz"] };

describe("robots: modelos detallados", () => {
  for (const s of [...MODEL_SHAPES, ...ROBOT_SHAPES]) it(s, () => {
    const f = enemyModelUrl(s).replace("./", "assets/"), a = lee(f), b = lee(f.replace("enemigos/", "enemigos/lejos/"));
    for (const x of MUEVE[s]!) expect(a.nodos).toContain(x);
    expect(a.tri).toBeLessThanOrEqual(9600); expect(b.tri).toBeLessThanOrEqual(3600); expect(b.tri).toBeLessThan(a.tri * 0.5);
    expect(b.nodos.every((x) => a.nodos.includes(x))).toBe(true);
    if (s !== "mech") expect(a.nodos.some((x) => zoneOf(s, x) === "head")).toBe(true); // (el punto débil sigue ahí)
  });
});
