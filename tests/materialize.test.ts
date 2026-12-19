import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MATERIALIZE, materializeOpacity, materializeStep, newMaterializeState, resetMaterializeState } from "../src/game/materialize";

describe("materialización holográfica de sala (07)", () => {
  it("dura ~0,6 s y el progreso avanza de 0 a 1 sin retroceder", () => {
    expect(MATERIALIZE.dur).toBeCloseTo(0.6, 5);
    const s = newMaterializeState();
    const first = materializeStep(s, 1, 1 / 60, false);
    expect(first.active).toBe(true); expect(first.room).toBe(1);
    expect(first.progress).toBeGreaterThan(0); expect(first.progress).toBeLessThan(0.05);
    let prev = first.progress, activeFrames = 1, total = 1 / 60;
    for (let i = 0; i < 120; i++) {
      const f = materializeStep(s, 1, 1 / 60, false);
      total += 1 / 60;
      if (!f.active) { expect(f.progress).toBe(1); expect(f.opacity).toBe(0); break; }
      expect(f.progress).toBeGreaterThanOrEqual(prev);
      expect(f.room).toBe(1);
      prev = f.progress; activeFrames++;
    }
    expect(activeFrames).toBeGreaterThanOrEqual(35); expect(activeFrames).toBeLessThanOrEqual(36); // 0,6 s a 60 fps
    expect(total).toBeGreaterThanOrEqual(MATERIALIZE.dur - 1e-9); expect(total).toBeLessThan(MATERIALIZE.dur + 0.04);
    // Tras terminar sigue inactivo mientras el jugador no cambie de sala
    const after = materializeStep(s, 1, 0.1, false);
    expect(after.active).toBe(false); expect(after.opacity).toBe(0);
  });

  it("el progreso es proporcional al tiempo y la opacidad tiene un solo pico suave", () => {
    const s = newMaterializeState();
    const a = materializeStep(s, 2, 0.15, false);
    expect(a.progress).toBeCloseTo(0.25, 5); expect(a.opacity).toBeGreaterThan(0);
    const b = materializeStep(s, 2, 0.15, false);
    expect(b.progress).toBeCloseTo(0.5, 5); expect(b.opacity).toBeCloseTo(MATERIALIZE.peakOpacity, 5);
    expect(materializeOpacity(0)).toBe(0); expect(materializeOpacity(1)).toBe(0);
    expect(materializeOpacity(-0.2)).toBe(0); expect(materializeOpacity(1.2)).toBe(0);
    // Un único pulso: sube hasta 0.5 y baja después; menos de 3 destellos por segundo (1 / 0.6 = 1,67)
    let peak = -1, peakI = -1, rises = 0, falls = 0, flips = 0, lastSign = 0;
    const N = 600, vals: number[] = [];
    for (let i = 0; i <= N; i++) vals.push(materializeOpacity(i / N));
    for (let i = 1; i <= N; i++) {
      const d = vals[i] - vals[i - 1];
      if (vals[i] > peak) { peak = vals[i]; peakI = i; }
      if (d > 1e-12) { rises++; if (lastSign < 0) flips++; lastSign = 1; }
      else if (d < -1e-12) { falls++; if (lastSign > 0) flips++; lastSign = -1; }
    }
    expect(peak).toBeCloseTo(MATERIALIZE.peakOpacity, 5);
    // El pico se alcanza al acabar la subida y se mantiene hasta empezar el apagado (meseta plana, sin oscilar)
    const i0 = Math.ceil(MATERIALIZE.fadeIn * N), i1 = Math.floor((1 - MATERIALIZE.fadeOut) * N);
    expect(peakI).toBeGreaterThanOrEqual(i0); expect(peakI).toBeLessThanOrEqual(i1);
    for (let i = i0; i <= i1; i++) expect(vals[i]).toBeCloseTo(MATERIALIZE.peakOpacity, 5);
    expect(rises).toBeGreaterThan(0); expect(falls).toBeGreaterThan(0);
    expect(flips).toBe(1); // un solo cambio de subida a bajada
    expect(MATERIALIZE.peakOpacity).toBeLessThanOrEqual(0.35);
    expect(1 / MATERIALIZE.dur).toBeLessThanOrEqual(3);
  });

  it("en calidad Baja no se activa nunca y corta en seco si se cambia a mitad", () => {
    const low = newMaterializeState();
    for (let i = 0; i < 40; i++) {
      const f = materializeStep(low, 1, 1 / 60, true);
      expect(f.active).toBe(false); expect(f.opacity).toBe(0); expect(f.room).toBe(MATERIALIZE.none);
    }
    // Al volver a calidad alta estando ya dentro de la sala, no aparece de golpe un barrido atrasado
    expect(materializeStep(low, 1, 1 / 60, false).active).toBe(false);
    // Una sala nueva en calidad alta sí se materializa
    expect(materializeStep(low, 2, 1 / 60, false).active).toBe(true);
    // Cambio a Bajo a mitad del barrido: se apaga en el acto y no se repite al volver a Alta
    const s = newMaterializeState();
    expect(materializeStep(s, 3, 0.2, false).active).toBe(true);
    const cut = materializeStep(s, 3, 1 / 60, true);
    expect(cut.active).toBe(false); expect(cut.opacity).toBe(0); expect(cut.room).toBe(MATERIALIZE.none);
    expect(materializeStep(s, 3, 1 / 60, false).active).toBe(false);
  });

  it("no se repite si ya estás en la sala; solo se dispara al entrar por primera vez en cada una", () => {
    const s = newMaterializeState();
    expect(materializeStep(s, 1, 1 / 60, false).active).toBe(true);
    // Seguir dentro de la sala no reinicia el barrido: el progreso sigue avanzando
    const p1 = materializeStep(s, 1, 0.2, false).progress;
    const p2 = materializeStep(s, 1, 0.2, false).progress;
    expect(p2).toBeGreaterThan(p1);
    expect(materializeStep(s, 1, 0.5, false).active).toBe(false);
    for (let i = 0; i < 10; i++) expect(materializeStep(s, 1, 1 / 60, false).active).toBe(false);
    // Salir al pasillo y volver a la misma sala tampoco lo repite
    expect(materializeStep(s, null, 1 / 60, false).active).toBe(false);
    expect(materializeStep(s, 1, 1 / 60, false).active).toBe(false);
    // Otra sala nueva sí lo dispara una vez
    const other = materializeStep(s, 4, 1 / 60, false);
    expect(other.active).toBe(true); expect(other.room).toBe(4);
    // Y tras resetear el mapa (nueva incursión) vuelve a estar disponible
    resetMaterializeState(s);
    expect(materializeStep(s, 1, 1 / 60, false).active).toBe(true);
  });
});

describe("integración de la materialización en raid.ts y main.ts", () => {
  const raid = readFileSync(new URL("../src/game/raid.ts", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8");
  const pure = readFileSync(new URL("../src/game/materialize.ts", import.meta.url), "utf8");

  it("la lógica pura no depende de Three.js, DOM ni luces", () => {
    expect(pure).not.toMatch(/from "three"|\bdocument\b|\bwindow\b/);
    // raid.ts no añade ninguna luz real (los focos de la incursión son paneles emisivos)
    expect(raid).not.toMatch(/new THREE\.(PointLight|SpotLight|HemisphereLight|DirectionalLight|AmbientLight|RectAreaLight)\(/);
  });

  it("raid.ts aplica el barrido al entrar en sala, con calidad Baja desde main.ts y sin tocar el resto", () => {
    expect(raid).toContain('from "./materialize"');
    expect(raid).toContain("materializeStep(this.scanState, here ? here.room.i : null, dt, this.hooks.low?.() ?? false)");
    expect(raid).toContain("resetMaterializeState(this.scanState)");
    expect(raid).toContain("low?(): boolean");
    expect(raid).toContain("new THREE.PlaneGeometry(1, 1)");
    expect(raid).toContain("blending: THREE.AdditiveBlending, depthWrite: false");
    expect(raid).toContain("this.scan.visible = false");
    expect(raid).toContain("userData.noMerge = true");
    expect(main).toContain('low: () => settings.quality === "low"');
    // El time-stop visual (body.chrono) y la exposición de los temas siguen intactos en main.ts
    expect(main).toContain('document.body.classList.toggle("chrono"');
    expect(main).toContain("onLook:");
  });
});
