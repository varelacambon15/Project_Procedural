import { describe, expect, it } from "vitest";
import { GALLERY, GalleryRound, gallerySchedule } from "../src/game/gallery";

describe("galería de tiro", () => {
  it("el calendario es determinista, dura la ronda y acelera", () => {
    const a = gallerySchedule(7), b = gallerySchedule(7);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(55);
    expect(a.every((s) => s.t < GALLERY.duration && s.slot >= 0 && s.slot < GALLERY.slots)).toBe(true);
    const gaps = a.slice(1).map((s, i) => s.t - a[i].t);
    const first = gaps.slice(0, 10).reduce((x, y) => x + y) / 10, last = gaps.slice(-10).reduce((x, y) => x + y) / 10;
    expect(last).toBeLessThan(first);
    expect(new Set(a.map((s) => s.kind)).size).toBe(4);
  });

  it("nunca levanta dos blancos a la vez en el mismo hueco", () => {
    const p = gallerySchedule(123);
    for (const s of p) for (const o of p) if (o !== s && o.slot === s.slot) expect(o.t >= s.t + s.up || s.t >= o.t + o.up).toBe(true);
  });

  it("puntúa cabeza doble, racha y reacción; la blindada pide dos impactos", () => {
    const r = new GalleryRound(5);
    const ev = r.update(r.plan[0].t);
    const s = ev.raise[0];
    if (s.kind === "hostage") return; // (semilla con rehén primero: lo cubre el otro test)
    if (s.kind === "armored") expect(r.hit(s.id, false)).toEqual({ points: 0, down: false });
    const h = r.hit(s.id, true)!;
    expect(h.down).toBe(true);
    expect(h.points).toBeGreaterThanOrEqual(GALLERY.base * 2);
    expect(r.streak).toBe(1);
    expect(r.hit(s.id, true)).toBeNull(); // ya abatida
  });

  it("dejar escapar una placa corta la racha y tocar un rehén resta", () => {
    const r = new GalleryRound(99);
    let hostage: number | null = null, escaped = false;
    for (let i = 0; i < 60 * 70 && !r.done; i++) {
      const ev = r.update(1 / 60);
      for (const s of ev.raise) {
        if (s.kind === "hostage" && (hostage === null || (hostage >= 0 && !r.isUp(hostage)))) hostage = s.id;
        else if (s.kind !== "hostage" && r.hits < 3) { r.hit(s.id, false); if (s.kind === "armored") r.hit(s.id, false); }
      }
      if (hostage !== null && r.isUp(hostage) && r.hits >= 3) { const before = r.score; r.hit(hostage, false); expect(r.score).toBe(Math.max(0, before + GALLERY.hostage)); expect(r.streak).toBe(0); hostage = -1; }
      if (ev.lower.some((l) => l.missed)) escaped = true;
    }
    expect(r.done).toBe(true);
    expect(escaped).toBe(true);
    expect(r.missed).toBeGreaterThan(0);
    expect(r.hostagesHit).toBe(1);
  });

  it("solo da premio al batir el récord, con tope", () => {
    const r = new GalleryRound(1); r.score = 5000;
    expect(r.prize(6000)).toBe(0);
    expect(r.prize(4000)).toBe(GALLERY.prizeBase + 50);
    r.score = 1e6; expect(r.prize(0)).toBe(GALLERY.prizeCap);
  });

  it("bonifica la ronda perfecta (sin escapados ni rehenes) una sola vez", () => {
    const r = new GalleryRound(42);
    for (let i = 0; i < 60 * 70 && !r.done; i++) {
      const ev = r.update(1 / 60);
      for (const s of ev.raise) if (s.kind !== "hostage") while (r.isUp(s.id)) { const h = r.hit(s.id, true); if (!h || h.down) break; }
    }
    expect(r.done).toBe(true);
    const before = r.score;
    const b = r.finalize();
    expect(b.map((x) => x.key)).toEqual(["gl.b.perfect", "gl.b.noHostage"]);
    expect(r.score).toBe(before + GALLERY.bonusPerfect + GALLERY.bonusNoHostage);
    // (idempotente: main puede llamarlo dos veces sin pagar dos veces)
    expect(r.finalize()).toBe(b);
    expect(r.score).toBe(before + GALLERY.bonusPerfect + GALLERY.bonusNoHostage);
  });

  it("con algún escapado da la bonificación de puntería pero no la perfecta", () => {
    const r = new GalleryRound(7);
    for (let i = 0; i < 60 * 70 && !r.done; i++) {
      const ev = r.update(1 / 60);
      for (const s of ev.raise) if (s.kind !== "hostage" && r.missed === 0 && r.hits < 55) while (r.isUp(s.id)) { const h = r.hit(s.id, true); if (!h || h.down) break; }
    }
    const keys = r.finalize().map((x) => x.key);
    expect(keys).not.toContain("gl.b.perfect");
    expect(r.missed).toBeGreaterThan(0);
    if (r.hits / (r.hits + r.missed) >= GALLERY.accuracyGood) expect(keys).toContain("gl.b.accuracy");
  });
});
