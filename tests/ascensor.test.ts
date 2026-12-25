// Ascensor entre el hall y el campo de tiro: cuenta del trayecto, sitio de las dos cabinas y reglas que lo atan al resto.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { TRAYECTO, Viaje } from "../src/game/ascensor";
import { CABINA, CAMPO, HALL, PARADAS, puntoCampo, ZONA_PRUEBAS } from "../src/game/sitios";
import { hubZone } from "../src/game/hubatmo";
import { ambScene } from "../src/game/ambdefs";
import { HALL_BLOCKERS, fits } from "../src/game/furnplace";

const corre = (v: Viaje, s: number, o: { dentro?: boolean; listo?: boolean } = {}) => { const dt = 1 / 30, ev: string[] = []; for (let t = 0; t < s; t += dt) { const e = v.paso(dt, o.dentro ?? true, v.t >= 0.95, o.listo ?? true); if (e) ev.push(e); } return ev; };

describe("ascensor del campo de tiro", () => {
  it("cierra, viaja unos 2,5 s y llega a la otra planta; y lo mismo de vuelta", () => {
    const v = new Viaje(); expect(v.parada).toBe("hall"); expect(v.pide()).toBe(true); expect(v.pide()).toBe(false);
    expect(corre(v, 0.9)).toEqual([]); expect(corre(v, 0.2)).toEqual(["arranca"]); expect(corre(v, TRAYECTO - 0.3)).toEqual([]); expect(corre(v, 0.6)).toEqual(["llega"]);
    expect(v.parada).toBe("campo"); expect(v.fase).toBe("quieto"); v.pide(); expect(corre(v, 4)).toEqual(["arranca", "llega"]); expect(v.parada).toBe("hall");
  });
  it("si el jugador se sale mientras se cierran las puertas, no arranca", () => {
    const v = new Viaje(); v.pide(); expect(corre(v, 0.5, { dentro: false })).toEqual(["cancela"]); expect(v.fase).toBe("quieto"); expect(v.parada).toBe("hall");
  });
  it("no abre abajo hasta que el campo está montado", () => {
    const v = new Viaje(); v.pide(); expect(corre(v, 8, { listo: false })).toEqual(["arranca"]); expect(v.parada).toBe("hall"); expect(corre(v, 0.1)).toEqual(["llega"]);
  });
  it("la cabina del hall cabe dentro y la de abajo queda a ras de la pared de detrás del tirador", () => {
    expect(PARADAS.hall.z + CABINA.fondo).toBeLessThan(HALL.BACK); expect(PARADAS.hall.dz).toBe(-1); expect(PARADAS.campo.dz).toBe(1);
    const pared = puntoCampo(0, CAMPO.BACK).z; expect(Math.abs(PARADAS.campo.z + CABINA.frente - pared)).toBeLessThan(0.4);
    expect(CAMPO.RF - CAMPO.BACK).toBeGreaterThan(HALL.BACK + 200); // lejos: ninguno entra en el dibujo del otro
  });
  it("zonas, ambiente y zona de pruebas siguen reconociéndose en su sitio nuevo", () => {
    expect(hubZone(PARADAS.hall)).toBe("hall"); expect(hubZone(PARADAS.campo)).toBe("range"); expect(hubZone(puntoCampo(0, -70))).toBe("range"); expect(hubZone(puntoCampo(ZONA_PRUEBAS.x, ZONA_PRUEBAS.z))).toBe("range"); expect(hubZone({ x: 0, z: 60 })).toBeNull();
    const amb = (p: { x: number; z: number }, cabin = false) => ambScene({ screen: "juego", pos: { x: p.x, y: 0, z: p.z }, night: false, fighting: 0, cabin })!.id;
    expect(amb(PARADAS.hall)).toBe("hall"); expect(amb(puntoCampo(0, 0))).toBe("range"); expect(amb(PARADAS.hall, true)).toBe("shaft");
  });
  it("no deja poner muebles en la cabina ni delante de sus puertas", () => {
    for (const z of [PARADAS.hall.z, PARADAS.hall.z - CABINA.frente - 1.5]) expect(fits("roomba", { x: 0, z, rot: 0 }, [], HALL_BLOCKERS)).toBe(false);
  });
  it("el campo no se monta al arrancar y no pone luces", () => {
    const w = readFileSync(new URL("../src/game/world.ts", import.meta.url), "utf8"), c = readFileSync(new URL("../src/game/campo.ts", import.meta.url), "utf8"), m = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8");
    expect(w).not.toContain("buildRangeKit"); expect(w).not.toContain("buildNightCity"); expect(c).not.toMatch(/new THREE\.\w*Light\(/);
    expect(m).not.toMatch(/=\s*spawnDummies\(/); expect((c.match(/^\s*yield;/gm) ?? []).length).toBeGreaterThan(6);
  });
});
