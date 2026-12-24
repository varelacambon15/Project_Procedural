import { describe, expect, it } from "vitest";
import { IntensityTracker, layerGroup, MusicDirector, pickTrack } from "../src/game/music";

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

/** Audio mínimo para probar el director sin navegador: simula carga, reproducción y metadatos. */
class FakeAudio {
  src: string; preload = ""; loop = false; volume = 1;
  paused = true; readyState = 0; currentTime = 0; duration = 120;
  private handlers = new Map<string, Array<() => void>>();
  constructor(src = "") { this.src = src; }
  addEventListener(ev: string, f: () => void) {
    const l = this.handlers.get(ev) ?? []; l.push(f); this.handlers.set(ev, l);
  }
  fire(ev: string) { for (const f of this.handlers.get(ev) ?? []) f(); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

describe("MusicDirector: entradas sin corte", () => {
  const withFakeAudio = (fn: () => void) => {
    const prev = (globalThis as { Audio?: unknown }).Audio;
    (globalThis as { Audio?: unknown }).Audio = FakeAudio;
    try { fn(); } finally { (globalThis as { Audio?: unknown }).Audio = prev; }
  };
  const tick = (m: MusicDirector, n: number, c: Parameters<MusicDirector["update"]>[1]) => {
    for (let i = 0; i < n; i++) m.update(1 / 60, c);
  };
  const deck = (m: MusicDirector, id: string) =>
    (m as unknown as { decks: Array<{ id: string; el: FakeAudio; vol: number; started: boolean }> }).decks.find((d) => d.id === id);

  it("no gasta el fundido mientras el archivo aún carga (antes sonaba de golpe)", () => {
    withFakeAudio(() => {
      const m = new MusicDirector("./music/");
      const c = { scene: "raid", intensity: 0 } as const;
      tick(m, 300, c); // 5 s en escena: con el bug, el volumen ya estaba a 1
      const d = deck(m, "i1")!;
      expect(d.el.readyState).toBe(0);
      expect(d.started).toBe(false);
      expect(d.vol).toBe(0);
      expect(d.el.volume).toBe(0);
      // Llega el archivo y empieza a sonar: la entrada es un fundido, no un golpe a volumen pleno
      d.el.readyState = 4; d.el.paused = false; d.el.currentTime = 0.02;
      m.update(1 / 60, c);
      expect(d.started).toBe(true);
      expect(d.vol).toBeGreaterThan(0);
      expect(d.vol).toBeLessThan(0.02);
    });
  });

  it("carga lenta sin error: la pista vieja no se retira a los 6 s; si la nueva falla, sí", () => {
    withFakeAudio(() => {
      const m = new MusicDirector("./music/");
      const tgt = (id: string) => (m as unknown as { decks: Array<{ id: string; target: number }> }).decks.find((d) => d.id === id);
      m.update(1 / 60, { scene: "raid", intensity: 0 });
      const a = deck(m, "i1")!;
      a.el.readyState = 4; a.el.paused = false; a.el.currentTime = 42;
      m.update(1 / 60, { scene: "raid", intensity: 0 });
      expect(a.started).toBe(true);
      m.update(1 / 60, { scene: "raid", intensity: 1 });
      const b = deck(m, "i2")!;
      tick(m, 480, { scene: "raid", intensity: 1 }); // 8 s sin metadatos: antes la vieja se retiraba (hueco)
      expect(tgt("i1")!.target).toBe(1);
      (b.el as unknown as { error: unknown }).error = { code: 4 };
      tick(m, 3, { scene: "raid", intensity: 1 });
      expect(tgt("i1")!.target).toBe(0); // fallida de verdad: no se deja la música equivocada sonando
    });
  });

  it("al cambiar de capa espera a los metadatos y entra en el mismo punto, no desde el principio", () => {
    withFakeAudio(() => {
      const m = new MusicDirector("./music/");
      m.update(1 / 60, { scene: "raid", intensity: 0 });
      const a = deck(m, "i1")!;
      a.el.readyState = 4; a.el.paused = false; a.el.currentTime = 42;
      m.update(1 / 60, { scene: "raid", intensity: 0 });
      expect(a.started).toBe(true);
      // Sube la intensidad: i2 debe entrar al mismo punto del compás (42 s), no desde 0
      m.update(1 / 60, { scene: "raid", intensity: 1 });
      const b = deck(m, "i2")!;
      expect(b.el.paused).toBe(true); // aún sin metadatos: no arranca desde el principio
      b.el.readyState = 1; b.el.fire("loadedmetadata");
      expect(b.el.currentTime).toBe(42);
      expect(b.el.paused).toBe(false);
    });
  });
});
