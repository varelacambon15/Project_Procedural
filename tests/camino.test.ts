import { describe, expect, it } from "vitest";
import { generateRaid, doorsOf } from "../src/game/raidgen";
import { doorTargets, routeNext } from "../src/game/signage";
import { ladoDe, puertasGuia, salaFinal } from "../src/game/camino";

describe("guía por las puertas", () => {
  it("de la entrada al jefe hay siempre camino y cada puerta encendida existe", () => {
    for (let s = 1; s <= 40; s++) {
      const map = generateRaid(s, { rooms: 7, difficulty: 1 }), fin = salaFinal(map), on = puertasGuia(map, 0, fin);
      expect(on.size, `semilla ${s}`).toBeGreaterThan(0); expect(on.size % 2).toBe(0);
      for (const k of on) { const [i, l] = k.split("|"); expect(doorsOf(map, map.rooms[+i])).toContain(l); }
      expect([...on].filter((k) => k.startsWith("0|"))).toHaveLength(1);
      expect([...on].filter((k) => k.startsWith(`${fin}|`))).toHaveLength(1);
    }
  });
  it("la luz y el cartel de «Ruta principal» mandan a la misma puerta", () => {
    for (let s = 1; s <= 60; s++) {
      const map = generateRaid(s, { rooms: 8, difficulty: 1 }), next = routeNext(map), fin = salaFinal(map);
      for (const r of map.rooms) { if (next[r.i] < 0) continue; const lado = doorTargets(map, r).find((d) => d.to === next[r.i])!.side; expect(puertasGuia(map, r.i, fin).has(`${r.i}|${lado}`), `semilla ${s} sala ${r.i}`).toBe(true); }
    }
  });
  it("en la sala del objetivo no manda a ningún sitio, y los dos lados de un pasillo se miran", () => {
    const map = generateRaid(7, { rooms: 7, difficulty: 1 }); expect(puertasGuia(map, 2, 2).size).toBe(0);
    const c = map.corridors[0]; expect(ladoDe(map, c, c.a)).not.toBe(ladoDe(map, c, c.b));
  });
});
