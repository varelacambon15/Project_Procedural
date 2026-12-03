import { describe, expect, it } from "vitest";
import { IntensityTracker, layerGroup, pickTrack } from "../src/game/music";

describe("pickTrack", () => {
  it("elige por sitio y modo", () => {
    expect(pickTrack({ scene: "title", intensity: 0 })).toBe("t1");
    // SHAFT//: calma mientras viaja la cabina; en la planta, las capas de la incursión
    expect(pickTrack({ scene: "shaft", intensity: 2, travel: true })).toBe("s1");
    expect([0, 1, 2].map((i) => pickTrack({ scene: "shaft", intensity: i as 0 | 1 | 2 }))).toEqual(["i1", "i2", "i3"]);
    expect(pickTrack({ scene: "hall", intensity: 0 })).toBe("hall");
    expect(pickTrack({ scene: "range", intensity: 2 })).toBe("r1");
    expect(pickTrack({ scene: "command", intensity: 0 })).toBe("s1");
    expect(pickTrack({ scene: "loading", intensity: 0 })).toBe("l1");
    expect(pickTrack({ scene: "silent", intensity: 0 })).toBeNull();
  });
  it("capas por intensidad", () => {
    expect([0, 1, 2].map((i) => pickTrack({ scene: "raid", intensity: i as 0 | 1 | 2 }))).toEqual(["i1", "i2", "i3"]);
    expect([0, 1, 2].map((i) => pickTrack({ scene: "procnet", intensity: i as 0 | 1 | 2 }))).toEqual(["p1", "p2", "p3"]);
    expect(pickTrack({ scene: "procnet5", intensity: 0 })).toBe("p1");
    expect(pickTrack({ scene: "procnet5", intensity: 2 })).toBe("p4");
  });
  it("jefe por fase y defensa por oleada", () => {
    expect(pickTrack({ scene: "boss", intensity: 2 })).toBe("j1");
    expect(pickTrack({ scene: "boss", intensity: 2, bossPhase: 2 })).toBe("j2");
    expect(pickTrack({ scene: "defense", intensity: 0, wave: false })).toBe("d1");
    expect(pickTrack({ scene: "defense", intensity: 2, wave: true })).toBe("d2");
  });
});

describe("layerGroup", () => {
  it("agrupa las capas que comparten tempo", () => {
    expect(layerGroup("i1")).toBe(layerGroup("i3"));
    expect(layerGroup("p1")).toBe(layerGroup("p4"));
    expect(layerGroup("i1")).not.toBe(layerGroup("p1"));
    expect(layerGroup("h1")).toBeNull();
  });
});

describe("IntensityTracker", () => {
  it("sube al momento y baja con retardo", () => {
    const k = new IntensityTracker(8, 5);
    expect(k.update(0.1, false, false)).toBe(0);
    expect(k.update(0.1, true, false)).toBe(1);
    expect(k.update(0.1, true, true)).toBe(2);
    expect(k.update(7, true, false)).toBe(2);   // aún dentro de los 8 s
    expect(k.update(1.5, true, false)).toBe(1); // se acabó el combate, quedan enemigos
    expect(k.update(4, false, false)).toBe(1);  // sala vacía, alerta sostenida
    expect(k.update(1.5, false, false)).toBe(0);
  });
});
