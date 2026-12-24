// Muertes: los cuerpos no atraviesan paredes ni coberturas, se quedan quietos, y caen según la zona y el arma. Con Rapier y
// sin él. `MUERTES=1 npx vitest run tests/muertes.test.ts` pasa la tanda larga (60 muertes por fila) e imprime la tabla.
import "./cortesdom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { simulate, type Case, type Result } from "./muertesim";

const PI = Math.PI, LONG = !!process.env.MUERTES, WALLS = { fina: { t: 0.2, h: 4, d: 0.35 }, gruesa: { t: 1, h: 4, d: 0.5 }, cobertura: { t: 0.8, h: 1.1, d: 0.4 } };
type K = "alive" | "peak" | "rest" | "gun" | "floor" | "floorPeak" | "creep" | "spin" | "quiet" | "down" | "jitter" | "moved" | "fall";
const max = (r: Result[], k: K) => Math.max(...r.map((x) => x[k])), avg = (r: Result[], k: K) => r.reduce((a, x) => a + x[k], 0) / r.length;
async function group(phys: boolean, wall: keyof typeof WALLS | null) {
  const out: Result[] = [];
  for (const kind of LONG ? ["basic", "small", "large", "cyberrifle"] : ["basic", "large"]) for (const shot of LONG ? [0, PI / 2, PI] : [0]) for (const face of [0, PI / 2, PI]) {
    const c: Case = { kind, phys, shot, face, wall: wall ? WALLS[wall] : undefined, weapon: "rifle", dmg: 80 };
    out.push(await simulate(c)); if (shot === 0) out.push(await simulate({ ...c, weapon: "shotgun", pellets: 6, dmg: 40 }), await simulate({ ...c, element: "explosive", push: 1.6, dmg: 200 }));
  }
  return out;
}
// (azar con semilla: la misma tanda en cada ejecución)
beforeEach(() => { let s = 12345; vi.spyOn(Math, "random").mockImplementation(() => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }); });
afterEach(() => { vi.restoreAllMocks(); });
describe("muertes contra paredes y en reposo", () => {
  for (const phys of [true, false]) for (const wall of ["fina", "gruesa", "cobertura", null] as const) it(`${phys ? "Rapier" : "ligera"} · ${wall ?? "abierto"}`, async () => {
    const r = await group(phys, wall);
    if (LONG) console.log(`${phys ? "Rapier" : "ligera"} ${wall ?? "abierto"} (${r.length}): vivo ${max(r, "alive").toFixed(0)} | pared peor ${max(r, "peak").toFixed(0)} cm, media ${avg(r, "peak").toFixed(1)} | tendido peor ${max(r, "rest").toFixed(0)}, media ${avg(r, "rest").toFixed(1)} | arma ${max(r, "gun").toFixed(0)} | suelo ${max(r, "floor").toFixed(1)}, media ${avg(r, "floor").toFixed(1)} | temblor ${max(r, "jitter").toFixed(1)} cm/s, media ${avg(r, "jitter").toFixed(2)} | quieto a ${avg(r, "quiet").toFixed(2)} s (peor ${max(r, "quiet").toFixed(2)}) | dormidos ${r.filter((x) => x.asleep).length}/${r.length} | de pie ${r.filter((x) => x.stand).length}`);
    // (cm dentro de la pared cuando ya ha caído, durante la caída y bajo el suelo)
    expect(max(r, "rest")).toBeLessThan(15); expect(avg(r, "peak")).toBeLessThan(phys ? 3 : 10); expect(max(r, "floor")).toBeLessThan(20); expect(avg(r, "floor")).toBeLessThan(5);
    // (quietos: casi todos dormidos a los 4 s y sin temblar)
    expect(r.filter((x) => !x.asleep).length).toBeLessThanOrEqual(LONG ? 3 : 1); expect(avg(r, "jitter")).toBeLessThan(phys ? 4 : 2);
    if (wall !== "cobertura") expect(r.filter((x) => x.stand).length, "nadie se queda de pie").toBeLessThanOrEqual(1);
  }, 170000);
});
describe("la caída depende de la zona y del arma", () => {
  const N = LONG ? 6 : 3;
  const many = async (c: Partial<Case>, phys: boolean) => { const o: Result[] = []; for (let i = 0; i < N; i++) o.push(await simulate({ kind: "basic", phys, shot: 0, face: PI, weapon: "rifle", dmg: 80, sec: 2.6, ...c })); return o; };
  for (const phys of [true, false]) it(phys ? "Rapier" : "ligera", async () => {
    const R: Record<string, Result[]> = {
      pistola: await many({ weapon: "pistol" }, phys), automática: await many({}, phys), escopeta: await many({ weapon: "shotgun", pellets: 6, dmg: 40 }, phys), francotirador: await many({ weapon: "sniper", dmg: 300 }, phys),
      explosión: await many({ element: "explosive", push: 1.6, dmg: 200 }, phys), "auto · cabeza": await many({ zone: "head" }, phys), "auto · brazo": await many({ zone: "limb", side: 1 }, phys), "auto · pierna": await many({ zone: "limb", limbLow: true, side: 1 }, phys),
    };
    if (LONG) console.log(Object.entries(R).map(([k, r]) => `MED ${phys ? "Rapier" : "ligera"} ${k}: desplaza ${avg(r, "moved").toFixed(2)} m | cabeza ${avg(r, "fall").toFixed(0)}° del tiro | baja en ${avg(r, "down").toFixed(2)} s`).join("\n"));
    const mv = (k: string) => avg(R[k], "moved"), fl = (k: string) => avg(R[k], "fall");
    expect(mv("escopeta")).toBeGreaterThan(mv("pistola") + 0.2); expect(mv("explosión")).toBeGreaterThan(mv("escopeta")); expect(mv("auto · cabeza")).toBeLessThan(mv("escopeta"));
    // (al torso de frente cae de espaldas, a favor del tiro; barrida la pierna, el cuerpo se viene hacia quien dispara)
    expect(fl("escopeta")).toBeLessThan(60); expect(fl("auto · pierna")).toBeGreaterThan(fl("escopeta") + 40);
    for (const r of Object.values(R).flat()) r.d.group.removeFromParent();
  }, 170000);
});
