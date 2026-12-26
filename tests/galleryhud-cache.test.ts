// Rendimiento (menor, mismo patrón que coremark-cache.test.ts sobre coreMarkHud): el HUD de la galería
// reasignaba innerHTML cada fotograma durante toda la ronda aunque el texto no cambiara. Test conductual:
// GalleryFx se monta sobre el DOM falso (fakedom + body para appendChild) y se cuenta cuántas veces se
// escribe el innerHTML del div #galleryhud (setter que cuenta, como piden los vecinos de fuente).
import "./fakedom";
(globalThis as unknown as { document: { body: unknown } }).document.body = { appendChild: () => {} };
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GalleryFx, type GalleryHooks } from "../src/game/galleryfx";

const hooks: GalleryHooks = { points: () => {}, finished: () => {}, sound: () => {} };

function mount() {
  const fx = new GalleryFx(new THREE.Scene(), (x, z) => new THREE.Vector3(x, 0, z), [], [], hooks);
  const hud = (fx as unknown as { hud: HTMLDivElement }).hud;
  let writes = 0, last = "";
  Object.defineProperty(hud, "innerHTML", { set(v: string) { writes++; last = v; }, get: () => last });
  return { fx, writes: () => writes, last: () => last };
}

describe("HUD de la galería (caché de firma)", () => {
  it("dos update() con los mismos valores → una sola asignación a innerHTML", () => {
    const m = mount();
    m.fx.start(5);
    m.fx.update(1 / 60, true);
    const w0 = m.writes();
    expect(w0).toBe(1);
    m.fx.update(1 / 60, true);
    m.fx.update(1 / 60, true);
    expect(m.writes()).toBe(w0); // mismo sec (60), score 0, ×1.0 y sin flash: sin reescritura
  });

  it("reescribe cuando cambia el texto visible (score o segundo)", () => {
    const m = mount();
    m.fx.start(5);
    m.fx.update(1 / 60, true);
    const w0 = m.writes();
    ((m.fx as unknown as { round: { score: number } }).round!).score += 250;
    m.fx.update(1 / 60, true);
    expect(m.writes()).toBe(w0 + 1);
    const w1 = m.writes();
    m.fx.update(1.1, true); // el segundo visible baja de 60 a 59
    expect(m.writes()).toBe(w1 + 1);
  });

  it("el flash entra y sale con una reescritura; mientras decae no reescribe", () => {
    const m = mount();
    m.fx.start(5);
    m.fx.update(1 / 60, true);
    const f = m.fx as unknown as { flash: number; flashText: string };
    f.flashText = "+150 ◎"; f.flash = 0.8;
    m.fx.update(1 / 60, true); // entra el flash
    const w1 = m.writes();
    expect(m.last()!.endsWith('<br><span style="color:#ffd27a">+150 ◎</span>')).toBe(true);
    m.fx.update(0.2, true);
    m.fx.update(0.2, true);    // decae 0,8→0,4 sin cambiar el texto
    expect(m.writes()).toBe(w1);
    m.fx.update(0.6, true);    // llega a 0: desaparece el <br><span>
    expect(m.writes()).toBe(w1 + 1);
    expect(m.last()).not.toContain("<br>");
    f.flashText = "-300"; f.flash = 0.8;
    m.fx.update(1 / 60, true); // rehén: color negativo
    expect(m.last()).toContain('color:#ff6a5a">-300</span>');
  });

  it("start() invalida la firma: la ronda nueva reescribe aunque el texto coincida", () => {
    const m = mount();
    m.fx.start(5);
    m.fx.update(1 / 60, true);
    m.fx.stop();
    m.fx.start(5);
    m.fx.update(1 / 60, true);
    expect(m.writes()).toBe(2); // sin invalidación sería 1 (mismo texto: score 0, ×1.0, 60 s)
  });
});