// Pistas de poses clave por clase y acción (tarea 13). Datos, no código: cada pista es una lista corta de poses con su
// curva de llegada (ver vmpose.ts). Fuentes: .delegaciones/POSES_PISTOLA_REVOLVER.md (vídeos del usuario: CoD Ghosts
// M9A1 y .44, MW2019 .50 GS, Destiny…) y, para las largas, el patrón común de los shooters tácticos modernos
// (inclinar el arma hacia la mano de apoyo → sacar el cargador → pausa → meter con golpe seco → montar si estaba
// vacía → asentado con micro-rebote). La derecha solo suelta la empuñadura para montar el cerrojo.
//
// Convenios (los de vmpose.ts): `gun` = [x, y, z, cabeceo, guiñada, alabeo] en la cámara, con pivote en la
// empuñadura; cabeceo + = boca arriba; guiñada + = boca a la izquierda; alabeo + = el lomo cae a la izquierda.
// `left.off` en la cámara (m); `left.offW` en el arma (m; +X = hacia la boca, +Y = arriba).
import type { Gun6, Key, LeftKey, MagKey, Track } from "./vmpose";

export type VmAction = "reload" | "reloadEmpty" | "inspect" | "draw";
const Z: Gun6 = [0, 0, 0, 0, 0, 0];
/** Cartuchera / bolsillo: abajo a la izquierda, fuera de cuadro (la mano sale y entra por el borde inferior). */
const POUCH: LeftKey = { at: "cam", off: [-0.2, -0.46, -0.32], hand: "grab" };

// ---------------------------------------------------------------- Pistola
// La inserción y la retenida tienen acentos separados. gun.ts sitúa sus sonidos en el
// 85 % de «in» y el 45 % de «rack» (0,71 y 0,812 de la recarga de pistola).
const pistolLift: Key<Gun6>[] = [
  { t: 0, v: Z },
  { t: 0.065, v: [0.006, -0.009, 0, -0.045, -0.015, 0.018], e: "o" },
  { t: 0.235, v: [-0.008, 0.065, -0.066, 0.34, -0.08, -0.69], e: "o" },
  { t: 0.31, v: [-0.005, 0.055, -0.068, 0.275, -0.07, -0.61] },
  { t: 0.55, v: [-0.012, 0.062, -0.072, 0.32, -0.045, -0.67] },
  { t: 0.675, v: [-0.015, 0.054, -0.07, 0.275, -0.05, -0.64] },
  { t: 0.71, v: [-0.009, 0.069, -0.073, 0.35, -0.04, -0.605], e: "i" },
  { t: 0.755, v: [-0.01, 0.059, -0.068, 0.295, -0.04, -0.62], e: "o" },
];
const pistolGun: Key<Gun6>[] = [
  ...pistolLift,
  { t: 0.94, v: [0.002, -0.004, 0, -0.024, 0, 0.012] },
  { t: 1, v: Z, e: "o" },
];
const pistolGunEmpty: Key<Gun6>[] = [
  ...pistolLift,
  { t: 0.79, v: [-0.006, 0.057, -0.066, 0.29, -0.035, -0.57], e: "l" },
  // El cierre empuja hacia delante y baja levemente la boca.
  { t: 0.812, v: [-0.006, 0.052, -0.077, 0.234, -0.035, -0.55], e: "i" },
  { t: 0.848, v: [-0.005, 0.054, -0.065, 0.27, -0.03, -0.5], e: "o" },
  { t: 0.965, v: [0.001, -0.003, 0, -0.015, 0, 0.008] },
  { t: 1, v: Z, e: "o" },
];
const pinch: LeftKey = { at: "magwell", dir: [0.45, 0.85, -0.25], up: [-0.85, 0.15, 0.5], hand: "pinch" };
const pistolLeftTac: Key<LeftKey>[] = [
  { t: 0, v: { at: "rest" } },
  { t: 0.045, v: { at: "rest" } },
  { t: 0.14, v: { at: "rest", offW: [-0.015, -0.085, 0.045] } },
  { t: 0.28, v: POUCH, e: "i" },
  { t: 0.41, v: POUCH },
  { t: 0.565, v: { ...pinch, off: [-0.065, -0.113, 0.002] }, e: "o" },
  { t: 0.655, v: { ...pinch, off: [-0.034, -0.06, 0] }, e: "l" },
  { t: 0.71, v: { ...pinch, off: [-0.009, -0.025, 0], hand: "palm" }, e: "i" },
  { t: 0.77, v: { ...pinch, off: [-0.034, -0.056, 0.01], hand: "relax" }, e: "o" },
  { t: 0.94, v: { at: "rest" } },
  { t: 1, v: { at: "rest" } },
];
const pistolMagTac: Key<MagKey>[] = [
  { t: 0, v: { mode: "seat" } },
  { t: 0.22, v: { mode: "well", out: 0 } },
  { t: 0.297, v: { mode: "well", out: 0.06 }, e: "i" },
  { t: 0.305, v: { mode: "hide" } },
  { t: 0.46, v: { mode: "hand" } },
  { t: 0.655, v: { mode: "well", out: 0.05 } },
  { t: 0.71, v: { mode: "well", out: 0 }, e: "i" },
  { t: 0.72, v: { mode: "seat" } },
  { t: 1, v: { mode: "seat" } },
];
const pistolSlideEmpty: Key<number>[] = [
  { t: 0, v: 1 }, { t: 0.778, v: 1 }, { t: 0.812, v: 0, e: "i" }, { t: 1, v: 0 },
];

// Al inspeccionar, el apoyo de las compactas pierde la envoltura de cadera.
// Soltar y recoger por debajo del guardamonte evita barrer la corredera.
const lowSupport: LeftKey = { at: "rest", offW: [-0.008, -0.057, 0] };
const pistolInspectLeft: Key<LeftKey>[] = [
  { t: 0, v: lowSupport },
  { t: 0.095, v: POUCH },
  { t: 0.89, v: POUCH },
  { t: 0.99, v: lowSupport },
  { t: 1, v: lowSupport },
];
const pistolInspect: Key<Gun6>[] = [
  { t: 0, v: Z },
  { t: 0.05, v: [0.004, -0.009, 0.003, -0.04, 0.01, -0.02] },
  { t: 0.2, v: [0.026, 0.045, -0.012, 0.31, 0.4, 0.3] },
  { t: 0.31, v: [0.031, 0.047, -0.016, 0.35, 0.47, 0.35] },
  { t: 0.42, v: [0.029, 0.041, -0.012, 0.29, 0.42, 0.27] },
  { t: 0.52, v: [0.012, 0.055, -0.02, 0.26, -0.12, 0.04] },
  { t: 0.655, v: [-0.008, 0.052, -0.014, 0.31, -0.84, -0.25] },
  { t: 0.785, v: [-0.006, 0.047, -0.012, 0.27, -0.92, -0.3] },
  { t: 0.93, v: [0.001, -0.005, 0.002, -0.022, 0.01, 0.012] },
  { t: 1, v: Z },
];
const pistolDraw: Key<Gun6>[] = [
  { t: 0, v: [0.048, -0.255, 0.025, -0.35, -0.06, -0.19] },
  { t: 0.53, v: [-0.003, 0.012, -0.004, 0.078, 0.009, 0.035], e: "o" },
  { t: 0.77, v: [0.001, -0.003, 0, -0.016, 0, -0.009] },
  { t: 1, v: Z },
];

const revolverInspect: Key<Gun6>[] = [
  { t: 0, v: Z },
  { t: 0.045, v: [0.006, -0.006, 0, -0.04, 0, -0.025], e: "o" },
  { t: 0.185, v: [0.02, 0.042, -0.04, 0.32, 0.14, 0.34], e: "o" },
  { t: 0.25, v: [0.027, 0.044, -0.045, 0.29, 0.2, 0.49] },
  { t: 0.46, v: [0.035, 0.061, -0.04, 0.11, 0.045, 0.28] },
  { t: 0.62, v: [0.03, 0.056, -0.04, 0.15, -0.09, 0.18] },
  { t: 0.76, v: [0.022, 0.04, -0.04, 0.26, 0.095, 0.36] },
  { t: 0.794, v: [0.032, 0.046, -0.042, 0.3, 0.055, 0.23], e: "i" },
  { t: 0.84, v: [0.023, 0.036, -0.032, 0.22, 0.07, 0.27], e: "o" },
  { t: 0.95, v: [0, -0.004, 0, -0.015, 0, -0.01] },
  { t: 1, v: Z, e: "o" },
];
const inspectCylinder: Key<number>[] = [
  { t: 0, v: 0 }, { t: 0.18, v: 0 }, { t: 0.247, v: 1, e: "o" },
  { t: 0.756, v: 1 }, { t: 0.794, v: 0, e: "i" }, { t: 1, v: 0 },
];
const cylinderPalm: LeftKey = { at: "cyl", off: [-0.032, -0.034, 0.005], dir: [0.75, 0.36, -0.42], up: [-0.38, 0.2, 0.9], hand: "relax" };
const inspectCylinderLeft: Key<LeftKey>[] = [
  { t: 0, v: lowSupport },
  { t: 0.125, v: { ...cylinderPalm, off: [-0.079, -0.072, 0.01] } },
  { t: 0.18, v: cylinderPalm },
  { t: 0.26, v: cylinderPalm },
  { t: 0.42, v: { ...cylinderPalm, off: [-0.063, -0.093, 0.02] } },
  { t: 0.62, v: { ...cylinderPalm, off: [-0.07, -0.088, 0.02] } },
  { t: 0.756, v: cylinderPalm },
  { t: 0.794, v: { ...cylinderPalm, hand: "palm" }, e: "i" },
  { t: 0.855, v: { ...cylinderPalm, off: [-0.07, -0.087, 0.01] }, e: "o" },
  { t: 0.985, v: lowSupport }, { t: 1, v: lowSupport },
];
// Sacar (0,3–0,6 s): sube desde abajo a la derecha, rolada y con la boca baja; llega con un rebote corto.
const revolverDraw: Key<Gun6>[] = [
  { t: 0, v: [0.04, -0.24, 0.04, -0.32, -0.03, -0.16] }, // (04/12: menos giro; antes entraba torcida y «se corregía» al final)
  { t: 0.62, v: [-0.002, 0.008, 0, 0.07, 0.01, 0.05], e: "o" },
  { t: 0.82, v: [0, -0.003, 0, -0.02, 0, -0.01], e: "io" },
  { t: 1, v: Z, e: "io" },
];
const leftDraw: Key<LeftKey>[] = [{ t: 0, v: POUCH }, { t: 0.16, v: POUCH }, { t: 0.46, v: { at: "rest" }, e: "o" }, { t: 1, v: { at: "rest" } }];

// ---------------------------------------------------------------- Revólver
// Recarga (2,5–3,5 s): la izquierda entra; el arma rola a la izquierda y sube; se abre el tambor; boca arriba y
// sacudida para vaciar; se tumba casi horizontal con el tambor abierto; la izquierda trae el cargador rápido, lo mete,
// lo suelta; cierra el tambor con la palma (golpe seco) y vuelve a cadera.
const revolverGun: Key<Gun6>[] = [
  { t: 0, v: Z },
  { t: 0.07, v: [0.004, -0.008, 0, -0.05, 0, -0.04], e: "o" },
  { t: 0.18, v: [-0.012, 0.02, -0.02, 0.3, 0.12, 0.7], e: "io" },        // rola a la izquierda: tambor a la vista
  { t: 0.3, v: [-0.015, 0.04, -0.03, 0.72, 0.05, 0.5], e: "io" },         // boca arriba (sin irse al centro ni acercarse)
  { t: 0.324, v: [-0.012, 0.055, -0.035, 0.81, 0.05, 0.5], e: "i" },          // sacudida: caen las vainas
  { t: 0.42, v: [-0.012, 0.03, -0.02, 0.35, 0.18, 0.72], e: "io" },         // se tumba (boca a la izquierda)
  { t: 0.7, v: [-0.014, 0.032, -0.02, 0.37, 0.2, 0.75], e: "io" },       // (pausa: carga)
  { t: 0.8, v: [-0.015, 0.02, -0.02, 0.22, 0.14, 0.65], e: "io" },        // se endereza
  { t: 0.824, v: [-0.003, 0.03, -0.024, 0.28, 0.12, 0.51], e: "i" },       // cierre seco
  { t: 0.95, v: [0.002, -0.006, 0, -0.03, 0, 0.03], e: "io" },
  { t: 1, v: Z, e: "o" },
];
const revolverLeft: Key<LeftKey>[] = [
  { t: 0, v: { at: "rest" } },
  { t: 0.14, v: { at: "cyl", off: [-0.04, -0.05, 0.03], hand: "open" }, e: "io" },
  { t: 0.22, v: { at: "cyl", off: [-0.012, -0.02, 0.01], dir: [0.6, 0.6, -0.5], up: [-0.6, 0.0, 0.8], hand: "grab" }, e: "io" }, // abre el tambor
  { t: 0.3, v: { at: "cyl", off: [-0.01, -0.02, 0.01], dir: [0.6, 0.6, -0.5], up: [-0.6, 0.0, 0.8], hand: "grab" } },
  { t: 0.4, v: POUCH, e: "i" },
  { t: 0.5, v: POUCH },
  { t: 0.62, v: { at: "cyl", offW: [-0.035, 0, 0], off: [0, -0.01, 0.02], dir: [0.8, 0.2, -0.5], up: [-0.3, 0.9, 0.3], hand: "pinch" }, e: "o" },
  { t: 0.68, v: { at: "cyl", offW: [-0.01, 0, 0], off: [0, -0.01, 0.02], dir: [0.8, 0.2, -0.5], up: [-0.3, 0.9, 0.3], hand: "pinch" }, e: "io" },
  { t: 0.74, v: { at: "cyl", off: [-0.03, -0.04, 0.03], hand: "open" }, e: "o" },
  { t: 0.782, v: cylinderPalm },
  { t: 0.824, v: { ...cylinderPalm, hand: "palm" }, e: "i" },
  { t: 0.88, v: { ...cylinderPalm, off: [-0.07, -0.073, 0.01] }, e: "o" },
  { t: 1, v: { at: "rest" }, e: "io" },
];
const revolverCyl: Key<number>[] = [{ t: 0, v: 0 }, { t: 0.17, v: 0 }, { t: 0.235, v: 1, e: "o" }, { t: 0.782, v: 1 }, { t: 0.824, v: 0, e: "i" }, { t: 1, v: 0 }];

// Armas largas
/** Inspección de un arma larga, de corrido: baja un dedo, cruza el cañón enseñando el costado izquierdo y lo recorre despacio, la vuelca
 *  sobre la muñeca hasta que el derecho mira arriba (ventana y cerrojo), lo recorre y baja asentando. `roll`/`yaw`: cuánto se tumba y
 *  se cruza en el primero; `vuelca`: alabeo del segundo; `alto`: cuánto sube; `x`: hacia dónde se aparta. */
function longInspect(k: { roll: number; yaw?: number; alto?: number; x?: number; vuelca?: number }): Track {
  const { roll: r, yaw: y = 0.44, alto: h = 0.046, x = -0.03, vuelca: q = 1.02 } = k;
  return {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.055, v: [0.003, -0.009, 0.004, -0.028, -0.02, 0.02] },
      { t: 0.215, v: [x, h, -0.03, 0.13, y, -r] },                          // costado izquierdo
      { t: 0.31, v: [x - 0.006, h + 0.005, -0.036, 0.165, y * 1.1, -r * 1.15] },
      { t: 0.425, v: [x - 0.002, h + 0.001, -0.03, 0.135, y * 0.94, -r * 0.98] },
      { t: 0.535, v: [x * 1.4, h * 1.35, -0.05, 0.16, y * 0.62, q * 0.42] }, // (vuelca sobre la muñeca)
      { t: 0.65, v: [x * 2, h * 1.7, -0.075, 0.21, y * 0.44, q] },          // costado derecho, hacia arriba
      { t: 0.785, v: [x * 2.1, h * 1.78, -0.08, 0.25, y * 0.36, q * 1.1] },
      { t: 0.925, v: [0.001, -0.005, 0.002, -0.02, 0.01, 0.02] },
      { t: 1, v: Z },
    ],
    left: [{ t: 0, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
  };
}
// Cada arma conserva el reloj de sus sonidos. Los golpes coinciden con la salida
// (55 % de out), el encaje (85 % de in) y la liberación (45 % de rack).
interface Handling {
  ready: Gun6;
  raise: number;
  dip: number;
  seat: number;
  latch: number;
  extract: number;
  swing: number;
  check: number;
  drawEnd: number;
  recoil: number;
}

/** `arriba`: cargador encima del cajón (caja superior, plato): sale tirando hacia arriba y el nuevo baja desde encima, en vez de atravesar el arma. */
function magChange(h: Handling, empty: boolean, arriba = false): Track {
  const { ready, raise, seat, extract, latch } = h;
  const [x, y, z, p, yaw, roll] = ready;
  const gun: Key<Gun6>[] = [
    { t: 0, v: Z },
    { t: raise * 0.29, v: [0.004, -h.dip, 0, -0.035, 0, 0.025], e: "o" },
    { t: raise, v: ready, e: raise < 0.2 ? "o" : "io" },
    { t: extract, v: [x, y - 0.008, z, p - 0.04, yaw, roll + 0.03], e: "i" },
    { t: extract + 0.07, v: ready, e: "o" },
    { t: seat - 0.045, v: [x - 0.006, y - 0.004, z, p - 0.022, yaw, roll - 0.035] },
    { t: seat, v: [x, y + h.recoil, z - 0.004, p + 0.055, yaw, roll + 0.025], e: "i" },
    { t: seat + 0.042, v: ready, e: "o" },
  ];
  if (empty) gun.push(
    { t: latch - 0.018, v: [x, y, z, p, yaw, roll + 0.05] },
    { t: latch, v: [x + 0.007, y - 0.005, z - 0.01, p - 0.035, yaw, roll + 0.09], e: "i" },
    { t: latch + 0.031, v: [x * 0.8, y * 0.8, z, p, yaw, roll * 0.8], e: "o" },
  );
  gun.push({ t: 0.955, v: [0.002, -h.dip * 0.4, 0, -0.018, 0, 0.01] }, { t: 1, v: Z, e: "o" });

  const grasp: LeftKey = { at: "mag", off: [-0.008, -0.02, 0.01], dir: [0.3, 0.8, -0.4], up: [-0.9, 0.1, 0.3], hand: "grab" };
  const encima: LeftKey = { ...grasp, at: "magwell" };
  const palm: LeftKey = { ...grasp, at: "magwell", hand: "palm" };
  const left: Key<LeftKey>[] = [
    { t: 0, v: { at: "rest" } },
    { t: raise * 0.42, v: { at: "rest" } },
    { t: extract - 0.085, v: grasp },
    { t: extract, v: grasp },
    { t: 0.455, v: POUCH },
    { t: 0.51, v: POUCH },
    ...(arriba ? [
      { t: seat - 0.103, v: { ...encima, offW: [0, 0.085, 0], off: [-h.swing, 0, 0.018] }, e: "o" },
      { t: seat - 0.045, v: { ...encima, offW: [0, 0.058, 0] }, e: "l" },
    ] as Key<LeftKey>[] : [
      { t: seat - 0.103, v: { ...grasp, at: "magwell", off: [-h.swing, -0.116, 0.018] }, e: "o" },
      { t: seat - 0.045, v: { ...grasp, at: "magwell", off: [-0.025, -0.058, 0.01] }, e: "l" },
    ] as Key<LeftKey>[]),
    { t: seat, v: palm, e: "i" },
  ];
  if (empty) left.push(
    { t: latch - 0.032, v: { ...palm, off: [-0.056, 0.022, 0.01] }, e: "o" },
    { t: latch, v: { ...palm, off: [-0.017, 0.04, 0] }, e: "i" },
  );
  left.push(
    { t: (empty ? latch : seat) + 0.045, v: { ...palm, off: [-0.05, -0.047, 0.01], hand: "relax" }, e: "o" },
    { t: 0.974, v: { at: "rest" } }, { t: 1, v: { at: "rest" } },
  );
  const mag: Key<MagKey>[] = [
    { t: 0, v: { mode: "seat" } },
    { t: extract - 0.074, v: { mode: "well", out: 0 } },
    { t: extract, v: { mode: "well", out: 0.08 }, e: "i" },
    { t: extract + 0.008, v: { mode: empty && !arriba ? "hide" : "hand" } },
    { t: 0.455, v: { mode: "hide" } },
    { t: 0.51, v: { mode: "hand" } },
    { t: seat - 0.045, v: { mode: "well", out: 0.05 } },
    { t: seat, v: { mode: "well", out: 0 }, e: "i" },
    { t: seat + 0.01, v: { mode: "seat" } }, { t: 1, v: { mode: "seat" } },
  ];
  const slide: Key<number>[] | undefined = empty ? [
    { t: 0, v: 1 }, { t: latch - 0.027, v: 1 }, { t: latch, v: 0, e: "i" }, { t: 1, v: 0 },
  ] : undefined;
  return { dur: 2.2, gun, left, mag, slide };
}

function shoulderDraw(end: number, dip: number, cant: number): Track {
  return {
    dur: 0.6,
    gun: [
      { t: 0, v: [0.04, -0.215 - dip * 4, 0.026, -0.28, -0.045, -cant] },
      { t: end, v: [-0.004, dip, -0.006, 0.049, 0.015, 0.032], e: "o" },
      { t: end + (1 - end) * 0.52, v: [0, -dip * 0.35, 0, -0.014, 0, -0.009] },
      { t: 1, v: Z },
    ],
    left: [{ t: 0, v: POUCH }, { t: end * 0.15, v: POUCH }, { t: end * 0.8, v: { at: "rest" }, e: "o" }, { t: 1, v: { at: "rest" } }],
  };
}

/** La misma, con la izquierda bajando a comprobar el cargador mientras se ve ese costado. */
function checkMagazine(h: Handling): Track {
  const tr = longInspect({ roll: h.check * 0.8, alto: 0.036 + h.dip });
  tr.left = [
    { t: 0, v: { at: "rest" } }, { t: 0.15, v: { at: "rest" } },
    { t: 0.245, v: { at: "magwell", off: [-h.swing, -0.071, 0], hand: "relax" }, e: "v" },
    { t: 0.315, v: { at: "magwell", off: [-0.015, -0.036, 0.01], hand: "grab" }, e: "v" },
    { t: 0.4, v: { at: "magwell", off: [-0.015, -0.03, 0.01], hand: "grab" }, e: "v" },
    { t: 0.52, v: { at: "rest" }, e: "v" }, { t: 1, v: { at: "rest" } },
  ];
  return tr;
}

function handled(h: Handling) {
  return { reload: magChange(h, false), reloadEmpty: magChange(h, true), inspect: checkMagazine(h), draw: shoulderDraw(h.drawEnd, h.dip, h.swing * 3) };
}
const standardMag = { extract: 0.337, seat: 0.73, latch: 0.823 };
const carbine: Handling = { ...standardMag, ready: [-0.032, 0.044, -0.024, 0.145, 0.11, -0.48], raise: 0.234, dip: 0.014, swing: 0.067, check: 0.41, drawEnd: 0.64, recoil: 0.015 };
const compact: Handling = { ...standardMag, ready: [-0.012, 0.027, -0.012, 0.09, 0.045, -0.32], raise: 0.169, dip: 0.007, swing: 0.038, check: 0.29, drawEnd: 0.485, recoil: 0.011 };

// Al quedar vacío, la mano sigue los 60 mm de la manilla. En la táctica vuelve al apoyo.
function precisionTracks() {
  const tracks = handled({ ...standardMag, ready: [0.018, 0.067, -0.048, 0.108, 0.045, -0.53],
    raise: 0.248, dip: 0.016, swing: 0.091, check: 0.33, drawEnd: 0.68, recoil: 0.012 });
  const empty = tracks.reloadEmpty;
  const lever: LeftKey = { at: "charge", hand: "grab", dir: [0.45, 0.7, -0.5], up: [-0.8, 0.4, 0] };
  empty.left = [
    ...empty.left!.filter(k => k.t <= standardMag.seat),
    { t: 0.759, v: { ...lever, hand: "relax", off: [-0.066, -0.014, 0.012] } },
    { t: 0.785, v: lever },
    { t: 0.823, v: { ...lever, offW: [-0.06, 0, 0] }, e: "o" },
    { t: 0.836, v: { ...lever, offW: [-0.06, 0, 0] } },
    { t: 0.872, v: lever, e: "i" },
    { t: 0.897, v: { ...lever, hand: "relax", off: [-0.052, 0, 0] } },
    { t: 0.98, v: { at: "rest" } }, { t: 1, v: { at: "rest" } },
  ];
  // El desplazamiento lo comparte con la mano derecha en reloadStroke.
  empty.slide = undefined;
  return tracks;
}

const precision = precisionTracks();
export const precisionRight: Track = {
  ...precision.reloadEmpty,
  // Tras el encaje, girar el cajón hacia la izquierda para enseñar la cara derecha.
  gun: [
    ...precision.reloadEmpty.gun!.filter(k => k.t <= standardMag.seat),
    { t: 0.79, v: [-0.026, 0.039, -0.145, 0.105, 0.06, 0.62] },
    { t: 0.823, v: [-0.031, 0.043, -0.131, 0.136, 0.055, 0.68], e: "o" },
    { t: 0.872, v: [-0.026, 0.036, -0.148, 0.095, 0.07, 0.6], e: "i" },
    { t: 0.905, v: [-0.021, 0.032, -0.119, 0.084, 0.065, 0.47], e: "o" },
    { t: 0.978, v: [0.002, -0.003, 0, -0.01, 0, -0.012] },
    { t: 1, v: Z, e: "o" },
  ],
  left: [
    ...precision.reloadEmpty.left!.filter(k => k.t <= standardMag.seat),
    { t: 0.756, v: { at: "magwell", off: [-0.048, -0.025, 0], hand: "relax" } },
    { t: 0.83, v: { at: "rest" } }, { t: 1, v: { at: "rest" } },
  ],
};
export const precisionTac: Track = { ...precisionRight, mag: precision.reload.mag };
export const gateInspect: Track = { dur: 4.4, suave: true, gun: revolverInspect, left: pistolInspectLeft };

export const TRACKS: Record<string, Partial<Record<VmAction, Track>>> = {
  // El cargador trasero requiere levantar la culata y apartar el codo hacia fuera.
  bullpup: handled({ ...standardMag, ready: [-0.115, 0.136, -0.185, 0.055, 0.215, -0.96],
    raise: 0.204, dip: 0.011, swing: 0.102, check: 0.39, drawEnd: 0.565, recoil: 0.013 }),
  // La caja pesada sube más tarde. El encaje cae al 85 % de una fase de 0,18.
  lmg: handled({ ...standardMag, seat: 0.733, ready: [0.037, 0.087, -0.042, 0.15, 0.095, -0.43],
    raise: 0.252, dip: 0.021, swing: 0.078, check: 0.32, drawEnd: 0.715, recoil: 0.019 }),
  sniper: precision,
  rifle: handled(carbine),
  smg: handled(compact),
  pistol: {
    reload: { dur: 1.4, gun: pistolGun, left: pistolLeftTac, mag: pistolMagTac },
    reloadEmpty: { dur: 1.7, gun: pistolGunEmpty, left: pistolLeftTac, mag: pistolMagTac, slide: pistolSlideEmpty },
    inspect: { dur: 4.4, suave: true, gun: pistolInspect, left: pistolInspectLeft },
    draw: { dur: 0.45, gun: pistolDraw, left: leftDraw },
  },
  revolver: {
    reload: { dur: 2.8, gun: revolverGun, left: revolverLeft, cyl: revolverCyl },
    inspect: { dur: 4.4, suave: true, gun: revolverInspect, left: inspectCylinderLeft, cyl: inspectCylinder },
    draw: { dur: 0.5, gun: revolverDraw, left: leftDraw },
  },
};
TRACKS.revolver.reloadEmpty = TRACKS.revolver.reload;
TRACKS.shotgun = { inspect: longInspect({ roll: 0.26 }) };

/** Recarga en vacío de un arma con palanca a la izquierda (corredera.ts): se quedó atrás al vaciarse; tras encajar el cargador la mano
 *  la agarra, le da un tirón corto y la suelta de golpe. `viaje` = recorrido de la palanca (m). */
const hechas = new WeakMap<Track, Track>();
export function conPalanca(tr: Track, viaje: number): Track {
  const ya = hechas.get(tr); if (ya) return ya;
  const seat = tr.left?.find((k) => k.v.hand === "palm")?.t ?? standardMag.seat, lever: LeftKey = { at: "charge", hand: "grab", dir: [0.45, 0.7, -0.5], up: [-0.8, 0.4, 0] };
  const con = (x: number, z: number, hand: LeftKey["hand"] = "grab"): LeftKey => ({ ...lever, hand, offW: [x, -0.026, z] });
  const out: Track = { ...tr, left: [...(tr.left ?? []).filter((k) => k.t <= seat),
    { t: 0.772, v: con(-viaje - 0.012, -0.055, "relax"), e: "io" }, { t: 0.797, v: con(-viaje, -0.022) }, { t: 0.813, v: con(-viaje - 0.004, -0.022), e: "o" },
    { t: 0.835, v: con(-viaje - 0.012, -0.05, "relax"), e: "o" }, { t: 0.95, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
    slide: [{ t: 0, v: 1 }, { t: 0.815, v: 1 }, { t: 0.829, v: 0, e: "i" }, { t: 1, v: 0 }] };
  hechas.set(tr, out); return out;
}

// Sin brocal común. Mantener el apoyo bajo el tubo mientras se mira el lateral.
function tubeInspection(roll: number, yaw: number, lift: number, turn: number): Track {
  return {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.064, v: [0.004, -0.009, 0, -0.03, 0, -0.02] },
      { t: turn, v: [-0.038, lift, -0.048, 0.09, yaw, roll] },
      { t: 0.43, v: [-0.036, lift + 0.004, -0.05, 0.115, yaw + 0.03, roll + 0.043] },
      { t: 0.65, v: [-0.015, 0.026, -0.038, 0.045, -yaw * 0.4, -roll * 0.63] },
      { t: 0.79, v: [-0.014, 0.024, -0.04, 0.046, -yaw * 0.44, -roll * 0.69] },
      { t: 0.945, v: [0.002, -0.004, 0, -0.012, 0, 0.009] },
      { t: 1, v: Z, e: "o" },
    ],
    left: [{ t: 0, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
  };
}
TRACKS.launcher = { inspect: tubeInspection(0.21, 0.17, 0.029, 0.29), draw: shoulderDraw(0.71, 0.017, 0.12) };
TRACKS.flamethrower = { inspect: tubeInspection(0.3, 0.23, 0.035, 0.255), draw: shoulderDraw(0.665, 0.014, 0.145) };

/** Pista de una clase y acción (o null: se usa la animación procedural de antes). */
export function trackFor(type: string, action: VmAction): Track | null {
  return TRACKS[type]?.[action] ?? null;
}

// ---------------------------------------------------------------- Escopeta de tubo: cartucho a cartucho
/** Ventana de carga (bajo el cajón, justo delante de la empuñadura), en el arma: el «brocal» de una escopeta de tubo es
 *  el propio tubo, muy por delante, y la mano cargaba en la punta. */
const PORT: Pick<LeftKey, "at" | "offW"> = { at: "grip", offW: [0.085, 0.05, 0] };
/** Pista de la recarga cartucho a cartucho con las MISMAS fases que el sonido (`tilt`, n × `shell`, `rack`, `settle`):
 *  inclinar el arma para enseñar la ventana, y por cada cartucho la mano lo trae desde abajo, lo empuja dentro (con un
 *  pequeño golpe del arma) y vuelve; si estaba vacía, bombea al final. */
export function shotgunShells(phases: [string, number][]): Track {
  const gun: Key<Gun6>[] = [{ t: 0, v: Z }];
  const left: Key<LeftKey>[] = [{ t: 0, v: { at: "rest" } }];
  const slide: Key<number>[] = [{ t: 0, v: 0 }];
  const TILT: Gun6 = [-0.034, 0.055, -0.015, 0.14, 0.105, -0.89]; // (rolada de verdad: la ventana de carga, debajo, mira a la cámara)
  const PICK: LeftKey = { ...PORT, off: [-0.05, -0.1, 0.01], dir: [0.6, 0.75, -0.25], up: [-0.8, 0.0, 0.6], hand: "pinch" };
  const IN: LeftKey = { ...PORT, off: [-0.012, -0.022, 0], dir: [0.6, 0.75, -0.25], up: [-0.8, 0.0, 0.6], hand: "pinch" };
  const PUSH: LeftKey = { at: "grip", offW: [0.07, 0.05, 0], off: [-0.006, -0.012, 0], dir: [0.7, 0.65, -0.2], up: [-0.8, 0.0, 0.6], hand: "palm" };
  let acc = 0;
  for (const [id, w] of phases) {
    const a = acc, b = acc + w; acc = b;
    if (id === "tilt") {
      gun.push({ t: a + w * 0.25, v: [0.004, -0.008, 0, -0.03, 0, 0.03], e: "o" }, { t: b, v: TILT, e: "io" });
      left.push({ t: a + w * 0.3, v: { at: "rest" } }, { t: b, v: PICK, e: "io" });
    } else if (id === "shell") {
      // (el cartucho entra al 55 % de la fase, que es cuando suena)
      left.push({ t: a + w * 0.45, v: IN, e: "io" }, { t: a + w * 0.55, v: PUSH, e: "i" }, { t: b, v: PICK, e: "io" });
      gun.push({ t: a + w * 0.55, v: TILT }, { t: a + w * 0.625, v: [TILT[0], TILT[1] + 0.008, TILT[2] - 0.004, TILT[3] + 0.04, TILT[4], TILT[5]], e: "o" }, { t: b, v: TILT, e: "o" });
    } else if (id === "rack") {
      // bombeo: la mano vuelve al guardamanos, tira atrás y empuja adelante (golpe seco)
      left.push({ t: a + w * 0.2, v: { at: "rest" }, e: "io" }, { t: a + w * 0.49, v: { at: "rest", offW: [-0.085, 0, 0] }, e: "o" }, { t: a + w * 0.7, v: { at: "rest" }, e: "i" });
      slide.push({ t: a + w * 0.2, v: 0 }, { t: a + w * 0.49, v: 1, e: "o" }, { t: a + w * 0.7, v: 0, e: "i" });
      gun.push({ t: a + w * 0.2, v: [-0.01, 0.006, 0, 0.05, 0.05, -0.25], e: "io" }, { t: a + w * 0.49, v: [-0.01, 0.0, 0.02, 0.09, 0.05, -0.2], e: "s" }, { t: a + w * 0.7, v: [-0.01, 0.008, -0.01, 0.02, 0.04, -0.2], e: "i" });
    } else if (id === "settle") {
      if (left[left.length - 1].v.at !== "rest") left.push({ t: a + w * 0.5, v: { at: "rest" }, e: "io" });
      gun.push({ t: a + w * 0.75, v: [0.002, -0.006, 0, -0.025, 0, 0.02], e: "io" });
    }
  }
  gun.push({ t: 1, v: Z, e: "o" }); left.push({ t: 1, v: { at: "rest" } }); slide.push({ t: 1, v: 0 });
  return { dur: 3, gun, left, slide };
}
/** Portilla (revólver de acción simple), bala a bala: boca arriba para que caigan las vainas mientras la izquierda coge un puñado de
 *  balas; el arma se tumba con la portilla a la vista y las balas entran seguidas, sin que la mano vuelva a la cartuchera cada vez. */
export function gateRounds(phases: [string, number][]): Track {
  const gun: Key<Gun6>[] = [{ t: 0, v: Z }], left: Key<LeftKey>[] = [{ t: 0, v: { at: "rest" } }];
  const UP: Gun6 = [-0.03, 0.03, -0.08, 0.6, 0.12, 0.52], LOAD: Gun6 = [0.01, 0.05, -0.12, 0.35, 0.68, 0.92];
  const P: LeftKey = { at: "cyl", dir: [0.5, 0.72, -0.5], up: [-0.6, 0.55, 0.6], hand: "pinch" };
  const PICK: LeftKey = { ...P, offW: [-0.028, 0.004, 0.03], off: [-0.022, -0.088, 0.045] }, IN: LeftKey = { ...P, offW: [-0.023, 0.004, 0.02], off: [0, -0.062, 0.03] }, PUSH: LeftKey = { ...P, offW: [-0.008, 0.004, 0.018], off: [-0.002, -0.056, 0.03] };
  const suma = (v: Gun6, d: Gun6) => v.map((x, i) => x + d[i]) as Gun6;
  let acc = 0, n = 0;
  for (const [id, w] of phases) {
    const a = acc, b = acc + w; acc = b;
    if (id === "tilt") {
      gun.push({ t: a + w * 0.18, v: [0.003, -0.006, 0, -0.03, 0, -0.03], e: "o" }, { t: b, v: UP, e: "io" });
      left.push({ t: b, v: POUCH, e: "io" });
    } else if (id === "gate") {
      gun.push({ t: a + w * 0.6, v: suma(UP, [0, -0.006, 0, -0.03, 0, 0]) }, { t: a + w * 0.9, v: suma(UP, [0, 0.012, -0.004, 0.1, 0, 0]), e: "i" }); // (sacudida: caen las vainas)
      left.push({ t: b, v: POUCH });
    } else if (id === "round") {
      const base = suma(LOAD, [0.001 * (n % 2), 0, 0, 0.008 * (n % 3 - 1), 0, 0.012 * (n % 2)]); // (que no salgan seis gestos calcados)
      if (!n) gun.push({ t: a + w * 0.55, v: base, e: "io" });
      left.push({ t: a + w * (n ? 0.32 : 0.5), v: PICK, e: n ? "io" : "o" }, { t: a + w * 0.66, v: IN, e: "io" }, { t: a + w * 0.85, v: PUSH, e: "i" });
      gun.push({ t: a + w * 0.8, v: base }, { t: a + w * 0.88, v: suma(base, [0.003, 0.002, -0.006, -0.012, 0.012, -0.025]), e: "o" }); n++;
    } else if (id === "close") {
      left.push({ t: a + w * 0.4, v: { ...P, hand: "relax", offW: [-0.028, 0.012, 0.035], off: [-0.03, -0.085, 0.04] }, e: "o" }, { t: a + w * 0.7, v: { ...P, hand: "palm", offW: [-0.004, 0.004, 0.024], off: [-0.002, -0.053, 0.028] }, e: "i" });
      gun.push({ t: a + w * 0.35, v: LOAD }, { t: a + w * 0.7, v: suma(LOAD, [0.006, 0.004, -0.004, 0.02, -0.04, -0.12]), e: "i" });
    } else if (id === "settle") {
      gun.push({ t: a + w * 0.72, v: [0.002, -0.006, 0, -0.03, 0, 0.02], e: "io" });
      left.push({ t: a + w * 0.75, v: { at: "rest" }, e: "io" });
    }
  }
  gun.push({ t: 1, v: Z, e: "o" }); left.push({ t: 1, v: { at: "rest" } });
  return { dur: 3, gun, left };
}
const boxShotgun: Handling = {
  ...standardMag, ready: [-0.037, 0.051, -0.035, 0.145, 0.085, -0.46],
  raise: 0.24, dip: 0.016, swing: 0.058, check: 0.36, drawEnd: 0.66, recoil: 0.017,
};
TRACKS.shotgun.reload = magChange(boxShotgun, false);
// Cargador encima: el arma baja y apenas se tumba, para que la mano llegue por la izquierda y se vea el brocal desde arriba.
const topFeed: Handling = { ...standardMag, seat: 0.733, ready: [-0.05, -0.035, 0.05, 0.03, 0.1, -0.2], raise: 0.252, dip: 0.014, swing: 0.06, check: 0.32, drawEnd: 0.715, recoil: -0.012 };
export const topMag: Track = magChange(topFeed, false, true), topMagEmpty: Track = magChange(topFeed, true, true);
TRACKS.shotgun.reloadEmpty = magChange(boxShotgun, true);
TRACKS.shotgun.draw = shoulderDraw(0.66, 0.016, 0.2);

// ---------------------------------------------------------------- Escopeta basculante (dos cañones)
/** Recarga de la basculante con las MISMAS fases que su sonido y su bisagra (`tilt`, `open`, `eject`, n × `load`,
 *  `close`, `settle`): el arma sube un poco y gira la recámara hacia la cámara; la izquierda baja los cañones, se
 *  aparta mientras saltan las vainas, mete cada cartucho en la recámara (abajo-izquierda → recámara) y cierra los
 *  cañones con un golpe hacia arriba. La derecha no suelta la empuñadura. */
export function breakAction(phases: [string, number][]): Track {
  const OPEN: Gun6 = [-0.003, 0.042, -0.026, 0.16, 0.12, -0.36];
  const gun: Key<Gun6>[] = [{ t: 0, v: Z }];
  const left: Key<LeftKey>[] = [{ t: 0, v: { at: "rest" } }];
  const BREECH: LeftKey = { at: "grip", offW: [0.09, 0.03, 0], off: [-0.01, -0.02, 0], dir: [0.55, 0.8, -0.25], up: [-0.8, 0.0, 0.6], hand: "pinch" };
  const PICK: LeftKey = { ...BREECH, off: [-0.105, -0.125, 0.024] };
  let acc = 0;
  for (const [id, w] of phases) {
    const a = acc, b = acc + w; acc = b;
    if (id === "tilt") gun.push({ t: a + w * 0.3, v: [0.004, -0.008, 0, -0.03, 0, 0.03], e: "o" }, { t: b, v: OPEN, e: "io" });
    else if (id === "open") {
      left.push({ t: a + w * 0.5, v: { at: "support", offW: [0, -0.02, 0], off: [-0.03, 0, 0], dir: [0.5, 0.75, -0.43], up: [-0.82, 0.05, 0.55], hand: "grab" }, e: "io" }, { t: b, v: { at: "support", offW: [0, -0.045, 0], off: [-0.043, -0.008, 0], dir: [0.5, 0.75, -0.43], up: [-0.82, 0.05, 0.55], hand: "grab" }, e: "s" });
      gun.push({ t: b, v: [OPEN[0], OPEN[1] + 0.01, OPEN[2], OPEN[3] + 0.06, OPEN[4], OPEN[5]], e: "s" });
    } else if (id === "eject") {
      // sacudida hacia arriba: saltan las vainas
      gun.push({ t: a + w * 0.3, v: [OPEN[0], OPEN[1] + 0.03, OPEN[2], OPEN[3] + 0.2, OPEN[4], OPEN[5]], e: "s" }, { t: b, v: OPEN, e: "io" });
      left.push(
        { t: a + w * 0.38, v: { at: "support", off: [-0.072, -0.056, 0.015], hand: "relax" }, e: "o" },
        { t: b, v: PICK },
      );
    } else if (id === "load") {
      left.push({ t: a + w * 0.55, v: BREECH, e: "io" }, { t: a + w * 0.7, v: { ...BREECH, hand: "palm", off: [-0.004, -0.012, 0] }, e: "i" }, { t: b, v: PICK, e: "io" });
    } else if (id === "close") {
      left.push({ t: a + w * 0.4, v: { at: "support", offW: [0, -0.045, 0], off: [-0.043, -0.008, 0], dir: [0.5, 0.75, -0.43], up: [-0.82, 0.05, 0.55], hand: "grab" }, e: "io" }, { t: a + w * 0.85, v: { at: "rest" }, e: "io" });
      gun.push({ t: a + w * 0.75, v: [OPEN[0], OPEN[1] + 0.02, OPEN[2], OPEN[3] + 0.12, OPEN[4], OPEN[5]], e: "i" });
    } else if (id === "settle") gun.push({ t: a + w * 0.6, v: [0.002, -0.006, 0, -0.025, 0, 0.02], e: "io" });
  }
  gun.push({ t: 1, v: Z, e: "o" }); left.push({ t: 1, v: { at: "rest" } });
  return { dur: 2.2, gun, left };
}

// Segunda inspección. Se elige una vez al iniciarla y no modifica la munición.
const alternateChecks: Partial<Record<string, Track>> = {
  // Subfusil: acercar el cajón, ladearlo hacia el cargador y recuperar el agarre inicial.
  smg: {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.29, v: [-0.015, 0.026, 0.013, 0.016, 0.043, 0.061] },
      { t: 0.58, v: [-0.021, 0.031, 0.009, 0.041, 0.009, -0.164] },
      { t: 0.625, v: [-0.019, 0.028, 0.008, 0.034, 0.008, -0.151] },
      { t: 1, v: Z },
    ],
    left: [{ t: 0, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
  },
  // Precisión: mostrar el lateral del cajón y alinear después la parte superior.
  sniper: {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.4, v: [-0.0095, 0.023, -0.0084, 0.0235, 0.0269, -0.1456] },
      { t: 0.49, v: [-0.0095, 0.0241, -0.009, 0.0224, 0.0274, -0.1484] },
      { t: 0.8, v: [-0.005, 0.0134, -0.0034, -0.0078, 0.0157, 0.0202] },
      { t: 1, v: Z },
    ],
    left: [{ t: 0, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
  },
  // Ametralladora: levantar el conjunto y sostener la inclinación hacia la tapa.
  lmg: {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.25, v: [-0.0061, 0.0177, -0.0088, -0.0061, -0.0116, 0.0374] },
      { t: 0.51, v: [-0.0163, 0.0272, -0.0177, -0.0326, -0.0326, 0.1802] },
      { t: 0.59, v: [-0.0156, 0.0258, -0.0163, -0.0313, -0.0313, 0.1768] },
      { t: 1, v: Z },
    ],
    left: [{ t: 0, v: { at: "rest" } }, { t: 1, v: { at: "rest" } }],
  },
  pistol: {
    dur: 4.4, suave: true, left: pistolInspectLeft,
    gun: [
      { t: 0, v: Z },
      { t: 0.05, v: [0.002, -0.009, 0, -0.046, 0, 0.012] },
      { t: 0.205, v: [-0.031, 0.039, -0.016, 0.22, -0.68, 0.095], e: "o" },
      { t: 0.34, v: [-0.027, 0.043, -0.014, 0.27, -0.71, 0.16] },
      { t: 0.49, v: [-0.018, 0.061, -0.027, -0.095, -0.24, 0.64] },
      { t: 0.65, v: [-0.01, 0.055, -0.023, -0.072, -0.15, 0.7] },
      { t: 0.788, v: [0.012, 0.029, -0.016, 0.13, 0.27, 0.17], e: "o" },
      { t: 0.95, v: [0, -0.003, 0, -0.022, 0, -0.012] },
      { t: 1, v: Z, e: "o" },
    ],
  },
  rifle: {
    dur: 4.4, suave: true,
    gun: [
      { t: 0, v: Z },
      { t: 0.07, v: [0.004, -0.009, 0, -0.03, 0, 0.012] },
      { t: 0.25, v: [-0.019, 0.038, -0.049, 0.16, -0.18, -0.28] },
      { t: 0.41, v: [-0.016, 0.045, -0.044, 0.175, -0.21, -0.32] },
      { t: 0.56, v: [-0.043, 0.064, -0.066, -0.064, 0.21, 0.54] },
      { t: 0.756, v: [-0.045, 0.061, -0.067, -0.035, 0.235, 0.6] },
      { t: 0.942, v: [0.003, -0.005, 0, -0.018, 0, -0.012] },
      { t: 1, v: Z, e: "o" },
    ],
    left: [
      { t: 0, v: { at: "rest" } }, { t: 0.21, v: { at: "rest" } },
      { t: 0.31, v: { at: "rest", offW: [-0.031, 0, 0] } },
      { t: 0.5, v: { at: "rest" } }, { t: 1, v: { at: "rest" } },
    ],
  },
  shotgun: tubeInspection(-0.49, 0.34, 0.059, 0.26),
};

export function inspectionFor(type: string, alternate: boolean): Track | null {
  return (alternate ? alternateChecks[type] : undefined) ?? trackFor(type, "inspect");
}
