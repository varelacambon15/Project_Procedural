// Ajuste del arma en mano por su silueta proyectada en pantalla (encargo 46). Solo lógica pura: ni DOM ni Three.js.
// La cámara del viewmodel dibuja el arma con un FOV más estrecho (`VM_FOV`) y situada detrás de la cámara del mundo
// (`VM_BACK`); aquí se mide qué fracción de la pantalla ocupa su silueta (los puntos que proyecta gun.ts) y cuánto
// hay que encogerla en cadera.
//
// Convenio de coordenadas: cada esquina es [x, y, z] en el espacio de la cámara del arma (mira hacia -Z, +Y arriba,
// z negativo delante). Las esquinas no finitas o detrás del plano cercano se ignoran (no se ven).

export type VmCorner = readonly [number, number, number];
export interface ProjectedSize { w: number; h: number }

/** Distancia de la cámara del viewmodel detrás de la del mundo (m); main.ts la usa al crear `vmCam`. */
export const VM_BACK = 0.03;
/** Fracción máxima del ancho de pantalla que puede ocupar el arma en cadera (solo por encima se encoge). */
export const HIP_W_MAX = 0.55;
/** Fracción máxima del alto de pantalla que puede ocupar el arma en cadera (solo por encima se encoge). */
export const HIP_H_MAX = 0.5;
/** Suelo de la escala en cadera: por debajo, la mano y el antebrazo quedaban desproporcionados. */
export const VM_SCALE_MIN = 0.82;
/** Armas pequeñas (nota: "se ve pequeña"): tamaño aparente mínimo en cadera y tope de ampliación. */
export const HIP_APPARENT_MIN_W = 0.3;
export const HIP_APPARENT_MIN_H = 0.28;
export const HIP_ENLARGE_MAX = 1.35;
/** Suelo duro de la escala en cadera (encargo 54: 0,78). Las atípicas que ni así caben ya no se miniaturizan más: el
 *  límite las aleja y converge primero (gun.ts, `planAtypicalFit`). */
export const VM_SCALE_FLOOR = 0.78;
/** Encargo 54: alto que se acepta en las atípicas antes de encogerlas por debajo de `VM_SCALE_MIN` (el objetivo del
 *  encargo es ≤ 0,56; se apunta a 0,55, el máximo de la tabla del 51, para no quedar fuera de ella). */
export const HIP_H_TALL = 0.55;
/** Encargo 54: ancho mínimo que debe conservar la silueta al alejar una atípica (el de las referencias, 0,40). */
export const HIP_W_MIN = 0.4;
/** Plano cercano de medida (m): lo que queda detrás no se ve y no cuenta. */
const NEAR = -0.02;

// ---------- Banda de encuadre del viewmodel en reposo (arreglo 16-12) ----------
// La auditoría midió que el arma en reposo desbordaba la pantalla (hasta 16 veces el alto) y que la culata de las
// largas caía DETRÁS de la cámara; la causa anclada eran los suelos de `hipScale` (línea 85), demasiado altos para
// escalar las armas largas. `fitViewModelBox` resuelve, a partir de la caja envolvente REAL de cada arma, la escala
// (sobre la empuñadura) y el offset de cámara que cumplen la banda pedida: ancho 30–45 %, alto ≤ 60 %, sin geometría
// tras el plano de seguridad y la mira de cadera cerca del centro.
/** Ancho de pantalla (fracción) que debe ocupar el arma en reposo: con presencia, sin tapar la mira ni el centro. */
export const VM_BAND_W_MIN = 0.3;
export const VM_BAND_W_MAX = 0.45;
/** Alto máximo de pantalla (fracción) permitido en reposo. */
export const VM_BAND_H_MAX = 0.6;
/** La mira de cadera debe caer a ± esta fracción del ancho respecto del centro horizontal. */
export const VM_SIGHT_TOL = 0.06;
/** Suelo de escala al encuadrar por caja: las manos y antebrazos se ajustan aparte (paso 2), no atenúan aquí. */
export const VM_FIT_SCALE_MIN = 0.25;
/** Distancia mínima (m) que debe quedar entre la parte más cercana del arma y el plano cercano tras encuadrar. */
export const VM_FIT_CLEAR = 0.06;

/** Punto en coordenadas de la cámara del arma (mira hacia -Z) a fracción de pantalla [x, y] (0 = esquina superior
 *  izquierda); null si está detrás del plano cercano o no es finito. Mismo convenio que `projectedSize`. */
export function projectPoint(p: VmCorner, fov: number, aspect: number): [number, number] | null {
  const [x, y, z] = p;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || z >= NEAR) return null;
  const t = Math.tan((fov * Math.PI) / 360), hw = t * Math.max(1e-4, aspect), hh = t;
  return [0.5 + x / (-z) / hw / 2, 0.5 - y / (-z) / hh / 2];
}

/**
 * Ancho y alto de la caja proyectada como fracción de la pantalla (1 = pantalla entera). Proyecta cada esquina con
 * perspectiva (FOV vertical en grados y aspecto) y devuelve la extensión en NDC/2. Con `clip`, recorta antes al
 * viewport: dos esquinas fuera por el mismo lado no cuentan como pantalla que el arma ocupa. Ignora esquinas detrás
 * del plano cercano o no finitas; sin esquinas válidas devuelve {0, 0}.
 */export function projectedSize(corners: readonly VmCorner[], fov: number, aspect: number, clip = false): ProjectedSize {
  const t = Math.tan((fov * Math.PI) / 360), hw = t * Math.max(1e-4, aspect), hh = t;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of corners) {
    const x = c[0], y = c[1], z = c[2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z) || z >= NEAR) continue;
    const nx = x / (-z) / hw, ny = y / (-z) / hh;
    if (nx < x0) x0 = nx; if (nx > x1) x1 = nx;
    if (ny < y0) y0 = ny; if (ny > y1) y1 = ny;
  }
  if (!(x1 >= x0) || !(y1 >= y0)) return { w: 0, h: 0 };
  if (clip) {
    x0 = Math.max(-1, x0); x1 = Math.min(1, x1);
    y0 = Math.max(-1, y0); y1 = Math.min(1, y1);
    if (!(x1 > x0) || !(y1 > y0)) return { w: 0, h: 0 };
  }
  return { w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
}

/**
 * Ampliación de cadera para armas pequeñas: 1 si la silueta ya llega al mínimo aparente (`minW`×`minH`), o la
 * escala que la lleva justo a él sin pasar de `max` ni de los límites de recorte (`maxW`×`maxH`). Nunca encoge.
 * Se desvanece al apuntar con `aimScale`.
 */
export function apparentEnlarge(w: number, h: number, minW = HIP_APPARENT_MIN_W, minH = HIP_APPARENT_MIN_H, max = HIP_ENLARGE_MAX, maxW = HIP_W_MAX, maxH = HIP_H_MAX): number {
  if (!(w > 0) || !(h > 0) || !Number.isFinite(w) || !Number.isFinite(h)) return 1;
  const need = Math.max(minW / w, minH / h);
  if (need <= 1) return 1;
  const room = Math.min(maxW / w, maxH / h);
  return Math.max(1, Math.min(need, room, max));
}

/**
 * Escala de cadera para una silueta de `w`×`h` (fracción de pantalla): exactamente 1 si cabe dentro de los límites (el
 * arma se ve igual que antes), y si no, la que los cumple, sin bajar de `min`. Nunca supera 1.
 */
export function hipScale(w: number, h: number, min = VM_SCALE_MIN, maxW = HIP_W_MAX, maxH = HIP_H_MAX): number {
  const need = Math.max(w / maxW, h / maxH);
  if (!Number.isFinite(need) || need <= 1) return 1;
  return Math.min(1, Math.max(min, 1 / need));
}

/**
 * Escala final con el apuntado: la de cadera se desvanece con `1 - aimT`, de modo que al apuntar (aimT = 1) vale 1 y
 * la mira no cambia de tamaño. `aimT` se acota a 0..1.
 */
export function aimScale(hip: number, aimT: number): number {
  const k = Math.min(1, Math.max(0, aimT));
  return 1 - (1 - hip) * (1 - k);
}

/** Salida de `fitViewModelBox`: la transformación a aplicar sobre el viewmodel y la silueta resultante. */
export interface VmFitResult {
  /** Escala uniforme sobre el pivote (empuñadura); 1 = sin cambiar. */ scale: number;
  /** Offset [x, y, z] en coordenadas de la cámara del arma (z negativa = empuja hacia delante, aleja del plano). */ off: VmCorner;
  /** Ancho y alto proyectados resultantes (fracción de pantalla, sin recortar). */ w: number; h: number;
  /** Extremos horizontales de la silueta (fracción de pantalla, 0 = borde izquierdo); NaN si no hay caja visible. */
  x0: number; x1: number;
  /** Centro de la mira proyectado (fracción); NaN si no se pasó `sight` o queda detrás. */ sightX: number; sightY: number;
  /** true si toda la caja queda por delante del plano de seguridad (`clear`). */ clear: boolean;
  /** Empuñadura proyectada (fracción de pantalla); NaN si cae detrás del plano. Sirve para elegir pose anclada. */
  grip: [number, number];
  /** true si se cumplen banda de ancho, alto máximo, despeje de cámara y (si procede) la mira centrada. */ ok: boolean;
}

/** Opciones de `fitViewModelBox`. */
export interface VmFitOpts {
  fov: number; aspect: number;
  /** Punto de anclaje del escalado (empuñadura) en el mismo espacio que `corners`. */ pivot: VmCorner;
  /** Mira (alza u óptica) en el mismo espacio; si se da, se centra en horizontal dentro de `sightTol`. */ sight?: VmCorner;
  wMin?: number; wMax?: number; hMax?: number; sightTol?: number;
  clear?: number; scaleMin?: number; scaleMax?: number;
  /** Si se da, `[xMin,xMax,yMin,yMax]` de pantalla donde debe quedar la empuñadura (evita sacarla del rincón inferior). */
  gripRegion?: readonly [number, number, number, number];
  /**
   * Arreglo 16-12: si se da `[x,y]`, la empuñadura se ANCLA a ese punto de pantalla en cada celda de la rejilla
   * (el arma no se sale del rincón inferior derecho por mucho que escale o se aleje) y la búsqueda se queda solo en
   * escala y profundidad. Sin ancla, comportamiento histórico: offsets nulos y `gripRegion` como dureza blanda.
   */
  gripAnchor?: readonly [number, number];
  /**
   * Distancia mínima (m, desde la cámara del viewmodel) de la empuñadura al fondo. Suelo de profundidad de la
   * rejilla: por debajo, el brazo de IK se pliega delante del ojo y la mano se come el cuadro. Defecto 0,55.
   */
  minGrip?: number;
  /** Distancia máxima (m) de la empuñadura al fondo: más allá el brazo queda tieso y la mano diminuta. Defecto 0,90. */
  maxGrip?: number;
}

type VmMeasure = { w: number; h: number; clear: boolean; sx: number; sy: number; gx: number; gy: number; y0: number; y1: number; x0: number; x1: number };

/**
 * Violación de encuadre de una solución (fracción de pantalla; 0 = cumple): ancho fuera de banda, alto, centro
 * (`x0 >= 0,53`), borde derecho (`x1 <= 0,995`), despeje de cámara y —si `checkSight`— mira descentrada. Sirve para
 * comparar candidatos (suelto vs anclado) por lo que incumplen y no solo por la presencia del que más ancho da.
 */
export function fitViolation(
  f: Pick<VmFitResult, "w" | "h" | "x0" | "x1"> & Partial<Pick<VmFitResult, "clear" | "sightX">>,
  wMin = VM_BAND_W_MIN, wMax = VM_BAND_W_MAX, hMax = VM_BAND_H_MAX, checkSight = false, sightTol = VM_SIGHT_TOL,
): number {
  let v = Math.max(0, wMin - f.w) + Math.max(0, f.w - wMax) + Math.max(0, f.h - hMax);
  v += Number.isFinite(f.x0) ? Math.max(0, 0.53 - f.x0) : 1;
  v += Number.isFinite(f.x1) ? Math.max(0, f.x1 - 0.995) : 0;
  if (f.clear === false) v += 1;
  if (checkSight && f.sightX !== undefined && Number.isFinite(f.sightX)) v += Math.max(0, Math.abs(f.sightX - 0.5) - sightTol);
  return v;
}

/**
 * Encadre del viewmodel desde la CAJA ENVOLVENTE REAL de cada arma. Busca (rejilla determinista, una vez por arma)
 * la escala `k` sobre `pivot` y el empuje de profundidad `oz` que dejan la silueta proyectada dentro de la banda
 * (ancho `wMin`..`wMax`, alto ≤ `hMax`), con toda la caja por delante del plano de seguridad y —si se da `sight`—
 * la mira cerca del centro horizontal. `corners` siguen el convenio de `projectedSize` (cámara mira a −Z, z negativa
 * delante; las esquinas no finitas se ignoran). Devuelve también el offset lateral `ox` centrado en la mira.
 */
export function fitViewModelBox(corners: readonly VmCorner[], opts: VmFitOpts): VmFitResult {
  const { fov, aspect, pivot } = opts;
  const t = Math.tan((fov * Math.PI) / 360), hw = t * Math.max(1e-4, aspect), hh = t;
  const wMin = opts.wMin ?? VM_BAND_W_MIN, wMax = opts.wMax ?? VM_BAND_W_MAX, hMax = opts.hMax ?? VM_BAND_H_MAX;
  const tol = opts.sightTol ?? VM_SIGHT_TOL, clearZ = -(opts.clear ?? VM_FIT_CLEAR);
  const scaleMin = opts.scaleMin ?? VM_FIT_SCALE_MIN, scaleMax = opts.scaleMax ?? 1;
  const pts = corners.filter((c) => Number.isFinite(c[0]) && Number.isFinite(c[1]) && Number.isFinite(c[2]));
  const fail: VmFitResult = { scale: 1, off: [0, 0, 0], w: 0, h: 0, x0: NaN, x1: NaN, sightX: NaN, sightY: NaN, grip: [NaN, NaN], clear: false, ok: false };
  if (!pts.length) return fail;

  const tp = (p: VmCorner, k: number, o: VmCorner): VmCorner => [
    pivot[0] + k * (p[0] - pivot[0]) + o[0],
    pivot[1] + k * (p[1] - pivot[1]) + o[1],
    pivot[2] + k * (p[2] - pivot[2]) + o[2],
  ];
  const scr = (p: VmCorner): [number, number] | null =>
    p[2] >= NEAR ? null : [0.5 + p[0] / (-p[2]) / hw / 2, 0.5 - p[1] / (-p[2]) / hh / 2];
  const measure = (k: number, o: VmCorner): VmMeasure => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, closest = -Infinity;
    for (const p of pts) {
      const q = tp(p, k, o);
      if (q[2] > closest) closest = q[2];
      if (q[2] >= NEAR) continue;
      const nx = q[0] / (-q[2]) / hw, ny = q[1] / (-q[2]) / hh;
      if (nx < x0) x0 = nx; if (nx > x1) x1 = nx; if (ny < y0) y0 = ny; if (ny > y1) y1 = ny;
    }
    const sv = opts.sight ? scr(tp(opts.sight, k, o)) : null;
    const gv = scr(tp(pivot, k, o));
    const inFrame = x1 >= x0 && y1 >= y0;
    return {
      w: inFrame ? (x1 - x0) / 2 : 0, h: inFrame ? (y1 - y0) / 2 : 0,
      clear: closest <= clearZ + 1e-9, sx: sv ? sv[0] : NaN, sy: sv ? sv[1] : NaN,
      gx: gv ? gv[0] : NaN, gy: gv ? gv[1] : NaN,
      // Extremos en fracción de pantalla (0 = borde superior/izquierdo): permiten ver lo que se salía por abajo o del centro.
      y0: inFrame ? 0.5 - y1 / 2 : NaN, y1: inFrame ? 0.5 - y0 / 2 : NaN,
      x0: inFrame ? 0.5 + x0 / 2 : NaN, x1: inFrame ? 0.5 + x1 / 2 : NaN,
    };
  };

  // Rejilla sobre escala y profundidad: entre las configuraciones que cumplen las durezas (despeje de cámara, banda
  // de ancho y alto) y mantienen la empuñadura en su región, guarda la de más presencia (mayor ancho); si ninguna
  // cumple la banda, se queda con la menos mala por coste.
  const gripOK = (m: VmMeasure): boolean => {
    if (!opts.gripRegion) return true;
    const [xn, xx, yn, yx] = opts.gripRegion;
    return Number.isFinite(m.gx) && Number.isFinite(m.gy) && m.gx >= xn - 1e-6 && m.gx <= xx + 1e-6 && m.gy >= yn - 1e-6 && m.gy <= yx + 1e-6;
  };
  // Penalización por sacar la empuñadura de la banda de pantalla (blanda: no debe anular el encuadre de una atípica).
  const gripPen = (m: VmMeasure): number => {
    if (!opts.gripRegion) return 0;
    const [xn, xx, yn, yx] = opts.gripRegion;
    if (!Number.isFinite(m.gx) || !Number.isFinite(m.gy)) return 4;
    return Math.max(0, xn - m.gx) + Math.max(0, m.gx - xx) + Math.max(0, yn - m.gy) + Math.max(0, m.gy - yx);
  };
  // Con `gripAnchor`, la traslación x/y se deriva en cada celda (empuñadura fijada al punto pedido de pantalla) y la
  // rejilla solo decide tamaño y distancia — así las armas cortas pueden AGRANDARSE sin que la empuñadura se salga
  // del cuadro, que era lo que dejaba a SMG/LMG/arpón fuera de banda. Sin ancla: comportamiento histórico.
  const anch = opts.gripAnchor;
  const offAt = (oz: number): VmCorner => {
    if (!anch) return [0, 0, oz];
    const z = Math.max(0.05, -(pivot[2] + oz)); // (k no mueve el pivote: la distancia de la empuñadura es pivote+oz)
    return [(anch[0] - 0.5) * 2 * hw * z - pivot[0], (0.5 - anch[1]) * 2 * hh * z - pivot[1], oz];
  };
  type Cell = { k: number; oz: number; m: VmMeasure; hard: boolean; cost: number };
  const better = (cand: Cell, cur: Cell): boolean => {
    if (cand.hard !== cur.hard) return cand.hard;
    if (!cand.hard) return cand.cost < cur.cost - 1e-9;
    // entre duras, más presencia; pero con medio punto de empate manda la ESCALA MENOR: un `k` grande estira el
    // modelo y lo empuja hacia el horizonte para caber en banda, y con ello el anclaje de la mano y el IK del
    // brazo se van a 1,5 m de la cámara (mano desproporcionada). Misma silueta = misma silueta; gana la anatomía.
    if (cand.m.w > cur.m.w + 0.005) return true;
    if (cand.m.w >= cur.m.w - 0.005 && cand.k < cur.k - 1e-9) return true;
    return false;
  };
  // Alejar todo el arma (oz negativo) encoge la silueta y saca la culata de junto al plano; acotar solo al mínimo
  // de despeje dejaba la parte trasera pegada a la cámara y la proyección se disparaba. Se barre hasta lejos.
  const ozMin = -(Math.abs(pivot[2]) + 1.7); // (topa por el despeje de cámara de las armas largas: sin margen ancho, las k grandes mueren en `clear` y la rejilla encoge el arma a la mitad. Con 1,2 la escopeta, alta de caja por el guardamanos colgado, no hallaba celda en banda: alejada 1,7 m gana perspectiva sin que la culata toque el plano.)
  // Suelo de distancia de la empuñadura (arreglo 16-12): la mano cuelga de la empuñadura y el codo del hombro, así
  // que si la empuñadura se queda a 20–30 cm de la cámara del viewmodel el brazo se pliega POR DELANTE del ojo
  // (medido: codo a 7 cm) y la mano, de 0,19 m, ocupa un tercio del cuadro — la queja de «manos enormes» y «arma
  // pegada a la cara». Se exige 0,55 m y el tamaño de silueta se sigue cerrando con `k` (truco estándar: el modelo
  // del viewmodel va sobredimensionado, la anatomía no). Por eso el barrido empieza en `ozMax`, no en 0.
  const ozMax = Math.min(0, -(opts.minGrip ?? 0.55) - pivot[2]);
  // Y techo (0,90 m): sin él, la rejilla descubre que alejar el arma 1,4 m y escalarla ×1,7 da la MISMA silueta sin
  // cruzar el centro (la perspectiva aplasta la culata) y se va fuera de alcance del brazo: manos al 4 % de
  // pantalla y brazos tiesos hacia el horizonte. En 0,55–0,90 m el brazo flexiona y la mano sale de tamaño normal.
  const ozFar = Math.max(ozMin, -pivot[2] - (opts.maxGrip ?? 0.9));
  // Rejilla en dos niveles: un barrido grueso (paso 6 cm de escala / 5 cm de profundidad) localiza la región buena y
  // un refinamiento alrededor del mejor (paso 2 cm) la afina. Con el margen de profundidad ancho, un barrido único
  // fino costaría ~20 M de proyecciones por pasada y rasparía el fotograma al equipar. Devuelve la mejor celda
  // (no guarda el estado fuera: así el llamador ve el resultado con los tipos por delante, sin astucia de closures).
  const scan = (kHi: number, oHi: number, dk: number, dz: number, from: Cell | null): Cell | null => {
    let best = from;
    for (let k = kHi; k >= scaleMin - 1e-9; k -= dk) {
      for (let oz = oHi; oz >= ozFar - 1e-9; oz -= dz) {
        const m = measure(k, offAt(oz));
        if (!m.clear || !Number.isFinite(m.gx) || !Number.isFinite(m.gy)) continue; // dureza: nada tras el plano de seguridad
        const gp = anch ? 0 : gripPen(m);
        // Criterio de encuadre: la silueta mira al centro pero NO lo cruza (borde izquierdo ≥ 0,53: 3 puntos de
        // holgura para el balanceo de inercia, que desplaza 2–3 puntos y con el suelo en 0,512 se medía cruzando).
        // Dura también con ancla (16-12): si no, la rejilla anclada aceptaba cruzar el centro y luego el empuje no
        // podía arreglarlo sin sacar la empuñadura de su región, devolviendo `ok:false` que aun así ganaba por ancho.
        const cr = Number.isFinite(m.x0) ? Math.max(0, 0.53 - m.x0) : 0;
        const hard = m.w <= wMax + 1e-9 && m.h <= hMax + 1e-9 && m.w >= wMin - 1e-9 && gp < 1e-6 && cr < 1e-6;
        const cost = Math.max(0, m.w - wMax) * 10 + Math.max(0, wMin - m.w) * 6 + Math.max(0, m.h - hMax) * 10 + gp * 4 + cr * 14;
        const cand = { k, oz, m, hard, cost };
        if (!best || better(cand, best)) best = cand;
      }
    }
    return best;
  };
  let best = scan(scaleMax, ozMax, 0.06, 0.05, null);
  if (best) best = scan(best.k + 0.06, Math.min(ozMax, best.oz + 0.05), 0.02, 0.01, best);
  if (!best) {
    // Ni a la escala mínima con el empuje máximo entra: se aleja lo justo para despejar la cámara y se reporta ok=false.
    let maxZ0 = -Infinity;
    for (const p of pts) { const z0 = pivot[2] + scaleMin * (p[2] - pivot[2]); if (z0 > maxZ0) maxZ0 = z0; }
    const ozF = Math.min(ozMax, clearZ - maxZ0);
    const m = measure(scaleMin, offAt(ozF));
    return { scale: scaleMin, off: offAt(ozF), w: m.w, h: m.h, x0: m.x0, x1: m.x1, sightX: m.sx, sightY: m.sy, grip: [m.gx, m.gy], clear: m.clear, ok: false };
  }
  let k = best.k;
  let o: VmCorner = offAt(best.oz);
  let m = best.m;

  // Deslize de banda (arreglo 16-12): si la rejilla no halló celda dura —típico al crecer la caja con los vértices
  // extremos del guardamanos—, se crece (w < wMin) o se encoge (w > wMax) SOBRE EL MISMO offset: con ancla el
  // offset depende solo de `oz`, así que la empuñadura no se mueve de su punto. Se rechaza lo que rompería cámara,
  // región, alto o cruzaría el centro / sacaría la culata por el borde derecho.
  const slide = (up: boolean) => {
    for (let it = 0; it < 160; it++) {
      const k2 = k + (up ? 0.02 : -0.02);
      if (k2 > scaleMax + 1e-9 || k2 < scaleMin - 1e-9) break;
      const mm = measure(k2, o);
      if (!mm.clear || !gripOK(mm) || (mm.h ?? 1) > hMax + 1e-9) break;
      if (anch && (!Number.isFinite(mm.x0) || mm.x0 < 0.53 || mm.x0 + mm.w > 0.995)) break;
      k = k2; m = mm;
      if (up ? m.w >= wMin - 1e-9 : m.w <= wMax + 1e-9) return;
    }
  };
  if (m.w < wMin - 1e-9) slide(true);
  else if (m.w > wMax + 1e-9) slide(false);

  // Centrado horizontal de la mira con un desplazamiento lateral; no empeora el despeje (solo mueve x). Primero
  // mete la silueta en el cuadro (con ancla asomaba la culata hasta un 9 % por el borde derecho) y luego acerca la
  // mira al centro todo lo que permitan la región de empuñadura y la dureza de no cruzar el centro exacto. Pasos
  // completo/mitad/cuarto: el paso pleno se comía la región de un bocado y rompía antes de nada (mira a 0,8).
  // El ≤4 px pedido es solo del apuntado, que no recibe este offset.
  {
    const zS = Math.max(0.02, -(pivot[2] + k * (opts.sight ? opts.sight[2] - pivot[2] : 0) + o[2]));
    // (en modo ancla la caja debe entrar holgada: 0,53 deja margen al balanceo de inercia, que desplaza ~2 puntos
    // la silueta y sacaba el borde del arma por encima del centro exacto en la pistola)
    const inFrame = (mm: VmMeasure): boolean => !anch || (Number.isFinite(mm.x0) && mm.x0 >= 0.53 && mm.x0 + mm.w <= 0.995);
    const push = (dx: number): boolean => {
      for (const c of [1, 0.5, 0.25]) {
        const trial: VmCorner = [o[0] + dx * c, o[1], o[2]];
        const mm = measure(k, trial);
        if (!mm.clear || !gripOK(mm) || !inFrame(mm)) continue;
        if (Number.isFinite(mm.x0) && mm.x0 < 0.53) continue; // el centrado de mira nunca reempuja el arma sobre el centro
        o = trial; m = mm; return true;
      }
      return false;
    };
    if (anch && Number.isFinite(m.x0) && m.x0 + m.w > 0.99) push(-(m.x0 + m.w - 0.97) * 2 * hw * zS);
    // Y por la izquierda: con la pose muy tendida (pistolas y revólveres en diagonal) la boca cruzaba el centro
    // exacto; se mete la silueta dentro del semicuadro derecho a pasitos decrecientes (un salto pleno se comía de
    // golpe el margen del borde derecho —la culata cercana— y el empuje se rechazaba entero) hasta x0 ≥ 0,525 o la
    // región de empuñadura. La dureza de no cruzar ya pesa en la rejilla; aquí se remata el encuadre.
    if (anch) {
      for (let it = 0; it < 10 && Number.isFinite(m.x0) && m.x0 < 0.525; it++) {
        let moved = false;
        for (const c of [1, 0.5, 0.25, 0.12]) {
          const trial: VmCorner = [o[0] + (0.55 - m.x0) * 2 * hw * zS * c, o[1], o[2]];
          const mm = measure(k, trial);
          if (!mm.clear || !gripOK(mm) || !Number.isFinite(mm.x0) || mm.x0 + mm.w > 0.995) continue;
          o = trial; m = mm; moved = true; break;
        }
        if (!moved) break;
      }
    }
    if (!anch && opts.sight && Number.isFinite(m.sx)) {
      for (let it = 0; it < 6 && Math.abs(m.sx - 0.5) > tol; it++) {
        if (!push((0.5 - m.sx) * 2 * hw * zS)) break;
      }
    }
  }
  // Desplazamiento vertical: la empuñadura va abajo pero la silueta se salía hasta un 23 % por el borde inferior
  // (contaba como alto y como pieza fuera de cuadro). Se sube lo que sobresalga (y se baja si raspa el techo)
  // probando paso completo/mitad/cuarto para no sacar la empuñadura de su región. No cambia el despeje en Z.
  {
    const zc = Math.max(0.02, -(pivot[2] + o[2]));
    const shift = (target: number, over: number) => {
      if (!(over > 0)) return;
      for (const c of [1, 0.5, 0.25]) {
        const dy = target * over * 2 * hh * zc * c;
        const trial: VmCorner = [o[0], o[1] + dy, o[2]];
        const mm = measure(k, trial);
        if (mm.clear && gripOK(mm)) { o = trial; m = mm; return; }
      }
    };
    shift(1, (m.y1 ?? 0) - 0.95); // subir: el borde inferior vuelve al 95 % de la pantalla (margen de respiración)
    shift(-1, 0.02 - (m.y0 ?? 1)); // bajar: el cañón no raspa el borde superior
    // Asentado (PASO 2): un arma de cadera vive en el RINCÓN de abajo —si flota con hueco libre por debajo se
    // asienta para que el antebrazo de apoyo baje con la mano hasta el tercio inferior. Cautela: al bajar, la
    // perspectiva DILATA la caja y el balanceo añade ~2–4 pts de curso, así que cada intento se rechaza si
    // sacaría el borde inferior de la caja (0,945), la empuñadura (0,94) o si en vez de acercar lo pasa.
    for (let it = 0; it < 8 && Number.isFinite(m.y1) && m.y1 < 0.91; it++) {
      let moved = false;
      for (const c of [1, 0.5, 0.25, 0.1]) {
        const dy = -(0.92 - m.y1) * 2 * hh * zc * c;
        const trial: VmCorner = [o[0], o[1] + dy, o[2]];
        const mm = measure(k, trial);
        if (!mm.clear || !gripOK(mm) || !Number.isFinite(mm.y1) || mm.y1 > 0.945 || !Number.isFinite(mm.gy) || mm.gy > 0.94
          || !Number.isFinite(mm.y0) || mm.y0 < 0.02) continue;
        o = trial; m = mm; moved = true; break;
      }
      if (!moved) break;
    }
  }
  // Con ancla la empuñadura manda (rincón abajo-derecha) y la mira de cadera queda donde la pose la deja: el ≤4 px
  // pedido es del apuntado, que no recibe este offset. Sin ancla se sigue exigiendo centrada como dureza del `ok`.
  const ok = m.clear && m.w <= wMax + 1e-6 && m.h <= hMax + 1e-6 && m.w >= wMin - 1e-6
    && (!opts.sight || !!anch || (Number.isFinite(m.sx) && Math.abs(m.sx - 0.5) <= tol + 1e-6))
    && (!Number.isFinite(m.x0) || m.x0 >= 0.53 - 1e-6) // y la silueta sin cruzar el centro exacto
    && (!Number.isFinite(m.x1) || m.x1 <= 0.995 + 1e-6); // ni salirse por el borde derecho
  return { scale: k, off: o, w: m.w, h: m.h, x0: m.x0, x1: m.x1, sightX: opts.sight ? m.sx : NaN, sightY: opts.sight ? m.sy : NaN, grip: [m.gx, m.gy], clear: m.clear, ok };
}
