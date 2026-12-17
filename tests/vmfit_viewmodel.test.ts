// Arreglo del viewmodel en primera persona (16-12), PASO 1: `fitViewModelBox` encuadra cada arma a partir de su caja
// envolvente REAL para cumplir la banda pedida — ancho 30–45 % de la pantalla, alto ≤ 60 %, sin geometría por detrás
// del plano de seguridad, la silueta sin cruzar el centro exacto y la mira de cadera cerca del centro (± 6 % del
// ancho). Se prueban cuatro cajas sintéticas con las longitudes de la auditoría: pistola 0,34 m, fusil 0,89 m,
// francotirador 1,31 m y arpón 0,77 m.
import { describe, expect, it } from "vitest";
import {
  VM_BAND_H_MAX, VM_BAND_W_MAX, VM_BAND_W_MIN,
  fitViewModelBox, fitViolation, projectPoint, type VmCorner, type VmFitResult,
} from "../src/game/vmfit";
import { VM_FOV } from "../src/game/anim"; // (el FOV real con que vmCam dibuja el arma: main.ts:143; el arnés mide con él)

// El encuadre se comprueba con el FOV de la cámara del viewmodel (VM_FOV = 62°, el que se renderiza y el que midió
// la auditoría) y la pantalla de medición 16:9 (1920×1080), no con un valor teórico.
const FOV = VM_FOV;
const ASPECT = 16 / 9;

// Empuñadura del arma en el espacio de la cámara del viewmodel: abajo a la derecha, a 24 cm de la cámara.
const GRIP: VmCorner = [0.09, -0.1, -0.24];
// Dirección del cañón: hacia el centro SIN cruzarlo (como los marcos de cadera reales de anim.json, boca objetivo
// ~0,55) y arriba-delante. La culata va por el lado contrario (abajo-derecha-ATRÁS), que es justo lo que en las
// armas largas cruzaba el plano cercano y salía detrás de la cámara.
const norm = (v: VmCorner): VmCorner => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: VmCorner, b: VmCorner): VmCorner =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: VmCorner, b: VmCorner): VmCorner => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: VmCorner, s: number): VmCorner => [a[0] * s, a[1] * s, a[2] * s];

const DIR = norm([-0.38, 0.48, -0.79]);
// Pose agresiva (la histórica): cañón muy tendido que cruza el centro exacto. Sirve para comprobar que el encuadre
// mete la silueta en el semicuadro derecho (criterio del arreglo 16-12).
const DIR_X = norm([-0.55, 0.5, -0.67]);

/** Caja envolvente de un arma de longitud `L` en pose de cadera (65 % hacia la boca, 35 % hacia la culata). */
function gunBox(L: number, dir: VmCorner = DIR): { corners: VmCorner[]; sight: VmCorner } {
  const PERP2 = norm(cross([0, 1, 0], dir));
  const VERT2 = norm(cross(dir, PERP2));
  const fwd = 0.65 * L, rear = 0.35 * L, th = 0.05, ht = 0.06;
  const corners: VmCorner[] = [];
  for (const s of [-rear, fwd])
    for (const pv of [-th, th])
      for (const vv of [-ht, ht])
        corners.push(add(add(add(GRIP, mul(dir, s)), mul(PERP2, pv)), mul(VERT2, vv)));
  const sight = add(add(GRIP, mul(dir, 0.5 * L)), mul(VERT2, ht)); // alza cerca de la boca, sobre el lomo
  return { corners, sight };
}

/** Misma elección que `gun.ts`: primero la que menos viola el encuadre; a igualdad, la que conserva presencia. */
const pickFit = (r: VmFitResult, ra: VmFitResult, wMin = VM_BAND_W_MIN, wMax = VM_BAND_W_MAX, hMax = VM_BAND_H_MAX): VmFitResult => {
  const vr = fitViolation(r, wMin, wMax, hMax, true), vra = fitViolation(ra, wMin, wMax, hMax, false);
  if (vra < vr - 1e-9) return ra;
  if (Math.abs(vra - vr) <= 1e-9 && (ra.w > r.w - 0.015 || ra.h < r.h - 0.06)) return ra;
  return r;
};

describe("fitViewModelBox: encuadre del viewmodel por caja envolvente real (arreglo 16-12, paso 1)", () => {
  const armas: [string, number][] = [["pistola", 0.34], ["fusil", 0.89], ["francotirador", 1.31], ["arpón", 0.77]];

  for (const [nombre, L] of armas) {
    it(`${nombre} (${L} m): entra en la banda, sin geometría tras la cámara y sin cruzar el centro`, () => {
      // Se resuelve EXACTAMENTE que en el juego (gun.ts `computeBoxFit`): sin ancla primero, anclada después, y se
      // prefiere la anclada si conserva presencia o aplasta el alto. Con la dureza de no cruzar el centro, las cajas
      // tendidas solo cumplen banda en modo ancla (la empuñadura anclada permite alejar y agrandar a la vez).
      const { corners, sight } = gunBox(L);
      const base = { fov: FOV, aspect: ASPECT, pivot: GRIP, sight, gripRegion: [0.52, 0.96, 0.46, 1.04] } as const;
      let r = fitViewModelBox(corners, { ...base, scaleMax: 2 });
      const ra = fitViewModelBox(corners, { ...base, scaleMax: 3.4, gripAnchor: [0.72, 0.9] });
      r = pickFit(r, ra);

      // Dureza 1: ninguna parte del arma queda por detrás del plano de seguridad (0,06 m).
      expect(r.clear).toBe(true);
      // Dureza 2: ancho dentro de la banda 30–45 % del ancho de pantalla.
      expect(r.w).toBeGreaterThanOrEqual(VM_BAND_W_MIN - 1e-6);
      expect(r.w).toBeLessThanOrEqual(VM_BAND_W_MAX + 1e-6);
      // Dureza 3: alto ≤ 60 %.
      expect(r.h).toBeLessThanOrEqual(VM_BAND_H_MAX + 1e-6);
      // Dureza 4: ningún vértice proyectado cruza el centro exacto (0,5 + holgura de rejilla).
      let xmin = Infinity;
      for (const c of corners) {
        const q: VmCorner = [
          GRIP[0] + r.scale * (c[0] - GRIP[0]) + r.off[0],
          GRIP[1] + r.scale * (c[1] - GRIP[1]) + r.off[1],
          GRIP[2] + r.scale * (c[2] - GRIP[2]) + r.off[2],
        ];
        const p = projectPoint(q, FOV, ASPECT);
        if (p) xmin = Math.min(xmin, p[0]);
      }
      expect(xmin).toBeGreaterThanOrEqual(0.505 - 0.02);
      // El resultado expone sus extremos y ninguno cruza el centro ni se sale por la derecha.
      expect(r.x0).toBeGreaterThanOrEqual(0.53 - 1e-6);
      expect(r.x1).toBeLessThanOrEqual(0.995 + 1e-6);
      expect(r.x0).toBeCloseTo(xmin, 9);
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
    // Con ancla el borde de centro también es duro: tampoco se cruza el centro ni se sale por la derecha.
    expect(r.x0).toBeGreaterThanOrEqual(0.53 - 1e-6);
    expect(r.x1).toBeLessThanOrEqual(0.995 + 1e-6);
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

  it("pose tendida que cruza el centro: la solución deja toda la silueta a la derecha del centro exacto", () => {
    // Pose histórica agresiva (boca al 44 % de la pantalla): el criterio del arreglo prohíbe cruzar el centro.
    // Se resuelve como en el juego (dos pasadas y se prefiere la anclada) y se proyectan TODOS los vértices con la
    // solución: ninguno debe quedar a la izquierda del centro (0,505 = centro + holgura de rejilla/balanceo).
    const { corners, sight } = gunBox(0.34, DIR_X);
    const base = { fov: FOV, aspect: ASPECT, pivot: GRIP, sight, gripRegion: [0.52, 0.96, 0.46, 1.04] } as const;
    let r = fitViewModelBox(corners, { ...base, scaleMax: 2 });
    const ra = fitViewModelBox(corners, { ...base, scaleMax: 3.4, gripAnchor: [0.72, 0.9] });
    r = pickFit(r, ra);
    expect(r.clear).toBe(true);
    let xmin = Infinity;
    for (const c of corners) {
      const q: VmCorner = [
        GRIP[0] + r.scale * (c[0] - GRIP[0]) + r.off[0],
        GRIP[1] + r.scale * (c[1] - GRIP[1]) + r.off[1],
        GRIP[2] + r.scale * (c[2] - GRIP[2]) + r.off[2],
      ];
      const p = projectPoint(q, FOV, ASPECT);
      if (p) xmin = Math.min(xmin, p[0]);
    }
    expect(xmin).toBeGreaterThanOrEqual(0.505 - 0.02); // (paso de rejilla 0,02 m + empujes fraccionarios)
    expect(r.x0).toBeGreaterThanOrEqual(0.53 - 1e-6); // (el contrato ya no es blando con ancla)
    expect(r.x1).toBeLessThanOrEqual(0.995 + 1e-6);
  });

  it("si un candidato anclado viola el encuadre y el otro no, gana el que cumple (no el más ancho)", () => {
    // Caja y empuñadura como la escopeta en cadera: el candidato suelto entra en banda sin cruzar el centro;
    // el anclado se pasa de ancho o cruza el centro. La elección de gun.ts no puede quedarse con el violador.
    const { corners, sight } = gunBox(0.95);
    const base = { fov: FOV, aspect: ASPECT, pivot: GRIP, sight, gripRegion: [0.52, 0.96, 0.46, 1.04] } as const;
    const r = fitViewModelBox(corners, { ...base, scaleMax: 2 });
    const ra = fitViewModelBox(corners, { ...base, scaleMax: 3.4, gripAnchor: [0.72, 0.9] });
    const elegido = pickFit(r, ra);
    expect(fitViolation(elegido)).toBeLessThanOrEqual(Math.min(fitViolation(r), fitViolation(ra)) + 1e-9);
    expect(elegido.x0).toBeGreaterThanOrEqual(0.53 - 1e-6);
    expect(elegido.x1).toBeLessThanOrEqual(0.995 + 1e-6);
  });
});
