// Arreglo del viewmodel en primera persona (16-12), PASO 1: `fitViewModelBox` encuadra cada arma a partir de su caja
// envolvente REAL para cumplir la banda pedida — ancho 30–45 % de la pantalla, alto ≤ 60 %, sin geometría por detrás
// del plano de seguridad y la mira de cadera cerca del centro (± 6 % del ancho). Se prueban cuatro cajas sintéticas
// con las longitudes de la auditoría: pistola 0,34 m, fusil 0,89 m, francotirador 1,31 m y arpón 0,77 m.
import { describe, expect, it } from "vitest";
import {
  VM_BAND_H_MAX, VM_BAND_W_MAX, VM_BAND_W_MIN, VM_SIGHT_TOL,
  fitViewModelBox, projectPoint, type VmCorner,
} from "../src/game/vmfit";
import { VM_FOV } from "../src/game/anim"; // (el FOV real con que vmCam dibuja el arma: main.ts:143; el arnés mide con él)

// El encuadre se comprueba con el FOV de la cámara del viewmodel (VM_FOV = 62°, el que se renderiza y el que midió
// la auditoría) y la pantalla de medición 16:9 (1920×1080), no con un valor teórico.
const FOV = VM_FOV;
const ASPECT = 16 / 9;

// Empuñadura del arma en el espacio de la cámara del viewmodel: abajo a la derecha, a 24 cm de la cámara.
const GRIP: VmCorner = [0.09, -0.1, -0.24];
// Dirección del cañón: arriba-izquierda-delante. La culata va por el lado contrario (abajo-derecha-ATRÁS), que es
// justo lo que en las armas largas cruzaba el plano cercano y salía detrás de la cámara.
const norm = (v: VmCorner): VmCorner => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: VmCorner, b: VmCorner): VmCorner =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: VmCorner, b: VmCorner): VmCorner => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: VmCorner, s: number): VmCorner => [a[0] * s, a[1] * s, a[2] * s];

const DIR = norm([-0.55, 0.5, -0.67]);
const PERP = norm(cross([0, 1, 0], DIR));
const VERT = norm(cross(DIR, PERP));

/** Caja envolvente de un arma de longitud `L` en pose de cadera (65 % hacia la boca, 35 % hacia la culata). */
function gunBox(L: number): { corners: VmCorner[]; sight: VmCorner } {
  const fwd = 0.65 * L, rear = 0.35 * L, th = 0.05, ht = 0.06;
  const corners: VmCorner[] = [];
  for (const s of [-rear, fwd])
    for (const pv of [-th, th])
      for (const vv of [-ht, ht])
        corners.push(add(add(add(GRIP, mul(DIR, s)), mul(PERP, pv)), mul(VERT, vv)));
  const sight = add(add(GRIP, mul(DIR, 0.5 * L)), mul(VERT, ht)); // alza cerca de la boca, sobre el lomo
  return { corners, sight };
}

describe("fitViewModelBox: encuadre del viewmodel por caja envolvente real (arreglo 16-12, paso 1)", () => {
  const armas: [string, number][] = [["pistola", 0.34], ["fusil", 0.89], ["francotirador", 1.31], ["arpón", 0.77]];

  for (const [nombre, L] of armas) {
    it(`${nombre} (${L} m): entra en la banda, sin geometría tras la cámara y con la mira centrada`, () => {
      const { corners, sight } = gunBox(L);
      const r = fitViewModelBox(corners, { fov: FOV, aspect: ASPECT, pivot: GRIP, sight });

      // Dureza 1: ninguna parte del arma queda por detrás del plano de seguridad (0,06 m).
      expect(r.clear).toBe(true);
      // Dureza 2: ancho dentro de la banda 30–45 % del ancho de pantalla.
      expect(r.w).toBeGreaterThanOrEqual(VM_BAND_W_MIN - 1e-6);
      expect(r.w).toBeLessThanOrEqual(VM_BAND_W_MAX + 1e-6);
      // Dureza 3: alto ≤ 60 %.
      expect(r.h).toBeLessThanOrEqual(VM_BAND_H_MAX + 1e-6);
      // Dureza 4: la mira cae cerca del centro horizontal (± 6 % del ancho).
      expect(Math.abs(r.sightX - 0.5)).toBeLessThanOrEqual(VM_SIGHT_TOL + 1e-6);
      // Y la solución se declara válida.
      expect(r.ok).toBe(true);
    });
  }

  it("no encoge un arma que ya cabe en la banda (escala 1) y la mantiene centrada", () => {
    // Caja pequeña y lejos, ya dentro de la banda: no debe tocarle la escala.
    const far = gunBox(0.16).corners.map((c) => [c[0], c[1], c[2] - 0.4] as VmCorner);
    const r = fitViewModelBox(far, { fov: FOV, aspect: ASPECT, pivot: [GRIP[0], GRIP[1], GRIP[2] - 0.4], sight: add(GRIP, [0, 0, -0.4]) });
    expect(r.scale).toBeLessThanOrEqual(1 + 1e-9);
    expect(r.clear).toBe(true);
    expect(r.h).toBeLessThanOrEqual(VM_BAND_H_MAX + 1e-6);
  });

  it("respeta la región de empuñadura cuando se exige (no la saca del rincón inferior derecho)", () => {
    // Con gripRegion, tras aplicar la solución, la empuñadura (pivot + off: el pivote no se escala) debe seguir dentro.
    const { corners, sight } = gunBox(0.95);
    const region = [0.45, 0.99, 0.4, 1.06] as const;
    const r = fitViewModelBox(corners, { fov: FOV, aspect: ASPECT, pivot: GRIP, sight, gripRegion: region });
    expect(r.clear).toBe(true);
    const g = projectPoint([GRIP[0] + r.off[0], GRIP[1] + r.off[1], GRIP[2] + r.off[2]], FOV, ASPECT);
    expect(g).not.toBeNull();
    expect(g![0]).toBeGreaterThanOrEqual(region[0] - 0.06); // tolerancia de rejilla (0,02 m de paso)
    expect(g![0]).toBeLessThanOrEqual(region[1] + 0.06);
    expect(g![1]).toBeGreaterThanOrEqual(region[2] - 0.06);
    expect(g![1]).toBeLessThanOrEqual(region[3] + 0.06);
  });

  it("ignora esquinas no finitas (detrás del plano o NaN) sin romper el encuadre", () => {
    const { corners, sight } = gunBox(0.9);
    const dirty = [...corners, [NaN, 0, -1], [0, 0, 2], [0, 0, -1]] as VmCorner[];
    const r = fitViewModelBox(dirty, { fov: FOV, aspect: ASPECT, pivot: GRIP, sight });
    expect(r.scale).toBeGreaterThan(0);
    expect(r.clear).toBe(true);
  });

  it("con ancla de empuñadura, la deja en su esquina y la silueta entra entera en el cuadro", () => {
    // Modo ancla (armas menudas): la rejilla deriva x/y en cada celda para acercar la empuñadura a [0,72 ; 0,90].
    // Si la culata cuelga del borde inferior, el desplazamiento vertical manda (nada fuera de cuadro) y la empuñadura
    // queda algo más alta: lo que se exige es que siga en su región abajo-derecha y que ningún vértice asome.
    const { corners, sight } = gunBox(1.31); // (larga y pesada: sin margen de profundidad no cabría; se aleja lo que haga falta)
    const region = [0.52, 0.96, 0.46, 1.04] as const;
    const r = fitViewModelBox(corners, { fov: FOV, aspect: ASPECT, pivot: GRIP, sight, gripAnchor: [0.72, 0.9], gripRegion: region, scaleMax: 2 });
    expect(r.clear).toBe(true);
    const g = projectPoint([GRIP[0] + r.off[0], GRIP[1] + r.off[1], GRIP[2] + r.off[2]], FOV, ASPECT);
    expect(g).not.toBeNull();
    expect(g![0]).toBeGreaterThanOrEqual(region[0] - 0.02);
    expect(g![0]).toBeLessThanOrEqual(region[1] + 0.02);
    expect(g![1]).toBeGreaterThanOrEqual(region[2] - 0.02);
    expect(g![1]).toBeLessThanOrEqual(region[3] + 0.02);
    let ymax = -Infinity;
    for (const c of corners) {
      const q: VmCorner = [GRIP[0] + r.scale * (c[0] - GRIP[0]) + r.off[0], GRIP[1] + r.scale * (c[1] - GRIP[1]) + r.off[1], GRIP[2] + r.scale * (c[2] - GRIP[2]) + r.off[2]];
      const p = projectPoint(q, FOV, ASPECT);
      if (p) ymax = Math.max(ymax, p[1]);
    }
    expect(ymax).toBeLessThan(1.0);
    expect(r.h).toBeLessThanOrEqual(VM_BAND_H_MAX + 1e-6);
  });

  it("sube la silueta que se salía por el borde inferior hasta dejarla dentro del cuadro", () => {
    // Caja desplazada hacia abajo (como la pistola medida, cuyo cargador asomaba un 11 % por debajo): tras aplicar
    // la solución (escala + off), ningún vértice proyectado debe colgar del borde inferior de la pantalla.
    const { corners, sight } = gunBox(0.6);
    const low = corners.map((c) => [c[0], c[1] - 0.12, c[2]] as VmCorner);
    const r = fitViewModelBox(low, { fov: FOV, aspect: ASPECT, pivot: GRIP, sight });
    expect(r.clear).toBe(true);
    let ymax = -Infinity;
    for (const c of low) {
      const q: VmCorner = [
        GRIP[0] + r.scale * (c[0] - GRIP[0]) + r.off[0],
        GRIP[1] + r.scale * (c[1] - GRIP[1]) + r.off[1],
        GRIP[2] + r.scale * (c[2] - GRIP[2]) + r.off[2],
      ];
      const p = projectPoint(q, FOV, ASPECT);
      if (p) ymax = Math.max(ymax, p[1]);
    }
    expect(ymax).toBeLessThan(1.0); // (entrentero: el objetivo del solver es el 98 %)
  });
});
