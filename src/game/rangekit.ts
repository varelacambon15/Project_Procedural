// Equipamiento del campo de tiro (tarea 7): puestos con mostrador blindado y mamparas, dianas de papel con carro, brazo y
// motor de giro, cinta métrica en el suelo, parabalas del fondo y zona trasera. Todo en coordenadas del campo (`rg`):
// tirador en z = 0 mirando a −z. Sin luces: lo que brilla es emisivo. Lo fijo sale fundido, una malla por material.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { t } from "../i18n";
import { chamferBox } from "./props/shapes";
import { projectUV, surfaceMat, type SurfKind } from "./surfmaps";
import { BENCH, DIVIDER, DIVIDERS, RAIL, RANGE, RANGE_LANES, TAPE, TAPE_NUMBERS, TARGET, TARGETS, TRAP, targetScore } from "./rangeprops";

type Role = "steel" | "dark" | "paint" | "orange" | "rubber" | "foam" | "wood" | "brass" | "glass" | "led" | "red" | "white";
const SURF: Partial<Record<Role, [number, number, number, SurfKind, number]>> = { // color, metal, rugosidad, superficie, metros por repetición
  steel: [0x8b939b, 0.75, 0.42, "steel", 1.2], dark: [0x2b3138, 0.5, 0.55, "painted", 1.4], paint: [0x4d5a66, 0.35, 0.6, "painted", 1.6], orange: [0xc8641e, 0.25, 0.55, "painted", 1.2],
  rubber: [0x24272a, 0, 0.95, "rubber", 1], foam: [0x383d43, 0, 1, "rubber", 0.5], wood: [0x8a6a48, 0, 0.7, "wood", 1],
};
function material(r: Role): THREE.Material {
  const f = SURF[r];
  if (f) return surfaceMat(new THREE.MeshStandardMaterial({ color: f[0], metalness: f[1], roughness: f[2], vertexColors: true }), f[3], f[4]);
  if (r === "glass") return new THREE.MeshStandardMaterial({ color: 0xa8d4dc, metalness: 0.2, roughness: 0.12, transparent: true, opacity: 0.22, depthWrite: false });
  if (r === "led") return new THREE.MeshStandardMaterial({ color: 0x58e0a0, emissive: 0x58e0a0, emissiveIntensity: 1.1 });
  if (r === "red") return new THREE.MeshStandardMaterial({ color: 0xff4a30, emissive: 0xff4a30, emissiveIntensity: 1.2 });
  if (r === "white") return new THREE.MeshStandardMaterial({ color: 0xdfe2de, roughness: 0.7, vertexColors: true });
  return new THREE.MeshStandardMaterial({ color: 0xd0a24a, metalness: 0.85, roughness: 0.32 }); // latón
}
/** Acumula piezas por material y las devuelve en una malla por material. */
export class Bin {
  private readonly parts = new Map<Role, THREE.BufferGeometry[]>();
  private put(r: Role, g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const tile = SURF[r]?.[4] ?? 1; let q = g; if (!g.attributes.uv || g.type !== "CylinderGeometry") projectUV(g, tile); else projectUV(g, tile);
    if (q.index) q = q.toNonIndexed();
    if (!q.attributes.color) q.setAttribute("color", new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3));
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    (this.parts.get(r) ?? this.parts.set(r, []).get(r)!).push(q);
  }
  /** Caja con chaflán. */
  b(r: Role, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { this.put(r, chamferBox(w, h, d, r === "foam" ? 0 : Math.min(0.012, Math.min(w, h, d) * 0.22)), x, y, z, rx, ry, rz); }
  /** Cilindro (eje y antes de girar). */
  c(r: Role, rad: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, n = 10, top = rad) { this.put(r, new THREE.CylinderGeometry(top, rad, h, n), x, y, z, rx, ry, rz); }
  /** Medio aro (banda de cascos, tirador). */
  arc(r: Role, rad: number, tube: number, x: number, y: number, z: number, ry = 0, rz = 0) { this.put(r, new THREE.TorusGeometry(rad, tube, 5, 12, Math.PI), x, y, z, 0, ry, rz); }
  build(name: string, shadow = true): THREE.Group {
    const g = new THREE.Group(); g.name = name;
    for (const [r, list] of this.parts) { const m = new THREE.Mesh(mergeGeometries(list)!, material(r)); m.name = `${name}:${r}`; m.castShadow = shadow && r !== "glass" && r !== "led" && r !== "red"; m.receiveShadow = true; m.userData.noMerge = true; if (r === "steel" || r === "dark") m.userData.surface = "metal"; g.add(m); for (const x of list) x.dispose(); }
    return g;
  }
}
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
const panel = (tx: THREE.Texture, w: number, h: number, glow = 0.3) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: glow })); m.userData.noMerge = true; return m;
};
const FONT = "\"DM Mono\", ui-monospace, monospace";

/** Silueta de papel: fondo crudo, cuerpo gris y anillos con su puntuación. */
const silhouette = () => canvas(248, 400, (g) => {
  g.fillStyle = "#d9d3c2"; g.fillRect(0, 0, 248, 400); g.strokeStyle = "#8f8a7a"; g.lineWidth = 3; g.strokeRect(5, 5, 238, 390);
  g.fillStyle = "#2f353a"; g.beginPath(); g.ellipse(124, 84, 34, 44, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(104, 118); g.lineTo(144, 118); g.quadraticCurveTo(150, 140, 200, 150); g.quadraticCurveTo(220, 160, 222, 220); g.lineTo(222, 392); g.lineTo(26, 392); g.lineTo(26, 220); g.quadraticCurveTo(28, 160, 48, 150); g.quadraticCurveTo(98, 140, 104, 118); g.fill();
  g.strokeStyle = "#e8e2d0"; g.fillStyle = "#e8e2d0"; g.lineWidth = 2; g.font = `bold 13px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle";
  for (const [r, n] of [[0.3, 5], [0.22, 7], [0.15, 8], [0.09, 9]] as const) { g.beginPath(); g.ellipse(124, 236, r * 400, r * 400 / 0.82, 0, 0, Math.PI * 2); g.stroke(); g.fillText(String(n), 124 + r * 400 - 11, 236); }
  g.beginPath(); g.ellipse(124, 236, 16, 19, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#2f353a"; g.fillText("10", 124, 237);
  g.strokeStyle = "#e8e2d0"; g.beginPath(); g.ellipse(124, 84, 15, 19, 0, 0, Math.PI * 2); g.stroke();
});
const CHEST_V = 0.5 - 236 / 400; // altura del centro de los anillos respecto al centro del papel

interface Paper { root: THREE.Group; swing: THREE.Group; holes: THREE.InstancedMesh; n: number; vel: number; ang: number; turn: number; back: boolean; shots: number; last: number; lane: number; dist: number; draw: () => void }

export interface RangeKit { group: THREE.Group; /** Partes que se mueven: que no las funda nadie. */ live: THREE.Object3D[]; update(dt: number): void }

export function buildRangeKit(rg: THREE.Object3D, shootables: THREE.Object3D[], collide: (x0: number, x1: number, y1: number, z0: number, z1: number) => void): RangeKit {
  const group = new THREE.Group(); group.name = "campo_tiro"; rg.add(group);
  const live: THREE.Object3D[] = [];

  // ---------- Puestos ----------
  const s = new Bin(), zc = (BENCH.z0 + BENCH.z1) / 2, depth = BENCH.z1 - BENCH.z0;
  const screens: { g: CanvasRenderingContext2D; tx: THREE.CanvasTexture }[] = [];
  RANGE_LANES.forEach((x, i) => {
    s.b("wood", 4.72, 0.05, depth - 0.06, x, BENCH.h - 0.045, zc); s.b("rubber", 3.0, 0.014, depth - 0.24, x - 0.45, BENCH.h - 0.014, zc + 0.03); // tablero y tapete
    s.b("steel", 4.76, 0.07, 0.05, x, BENCH.h - 0.045, BENCH.z1 - 0.025); s.b("steel", 4.76, 0.07, 0.05, x, BENCH.h - 0.045, BENCH.z0 + 0.025);
    for (let k = 0; k < 3; k++) { const px = x - 1.57 + k * 1.57; s.b("paint", 1.52, 0.82, 0.05, px, 0.53, BENCH.z0 + 0.06); s.b("paint", 1.24, 0.5, 0.03, px, 0.55, BENCH.z0 + 0.105); for (const bx of [-0.69, 0.69]) for (const by of [0.2, 0.86]) s.c("steel", 0.016, 0.02, px + bx, by, BENCH.z0 + 0.09, Math.PI / 2, 0, 0, 6); }
    s.b("dark", 4.7, 0.12, 0.1, x, 0.06, BENCH.z0 + 0.09); s.b("steel", 4.6, 0.025, 0.5, x, 0.4, zc - 0.05); // zócalo y balda
    for (const k of [-2.28, 0, 2.28]) { s.b("dark", 0.07, BENCH.h - 0.08, 0.07, x + k, (BENCH.h - 0.08) / 2, BENCH.z1 - 0.08); s.b("dark", 0.05, 0.05, depth - 0.2, x + k, 0.93, zc); }
    // Bandeja de munición, dos cargadores y cartuchos
    s.b("dark", 0.44, 0.02, 0.26, x - 1.5, BENCH.h + 0.01, zc); for (const e of [-0.21, 0.21]) s.b("dark", 0.02, 0.05, 0.26, x - 1.5 + e, BENCH.h + 0.03, zc); for (const e of [-0.12, 0.12]) s.b("dark", 0.44, 0.05, 0.02, x - 1.5, BENCH.h + 0.03, zc + e);
    for (let k = 0; k < 14; k++) s.c("brass", 0.008, 0.06, x - 1.62 + (k % 7) * 0.04, BENCH.h + 0.05, zc - 0.05 + Math.floor(k / 7) * 0.045, 0, 0, 0, 6, 0.006);
    s.b("dark", 0.035, 0.03, 0.17, x - 0.98, BENCH.h + 0.012, zc + 0.06, 0, 0.3 + i * 0.2); s.b("dark", 0.035, 0.03, 0.17, x - 0.86, BENCH.h + 0.012, zc - 0.02, 0, -0.2 - i * 0.13);
    if (i % 2) { s.b("paint", 0.3, 0.16, 0.2, x - 1.95, 0.5, zc - 0.05); s.b("orange", 0.302, 0.03, 0.202, x - 1.95, 0.54, zc - 0.05); } else { s.b("dark", 0.5, 0.13, 0.28, x + 0.5, 0.48, zc - 0.05); s.arc("steel", 0.05, 0.008, x + 0.5, 0.545, zc - 0.05); }
    // Consola: pie, carcasa inclinada, pantalla, botones del carro y piloto
    s.c("steel", 0.022, 0.16, x + 1.55, BENCH.h + 0.08, zc - 0.12); s.b("dark", 0.66, 0.36, 0.06, x + 1.55, BENCH.h + 0.28, zc - 0.12, -0.32); s.b("dark", 0.5, 0.05, 0.16, x + 1.55, BENCH.h + 0.02, zc + 0.08);
    for (let k = 0; k < 3; k++) s.c(k === 2 ? "red" : "led", 0.018, 0.02, x + 1.42 + k * 0.13, BENCH.h + 0.052, zc + 0.08, 0, 0, 0, 8);
    const c = document.createElement("canvas"); c.width = 256; c.height = 128; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const scr = panel(tx, 0.6, 0.3, 0.75); scr.position.set(x + 1.55, BENCH.h + 0.29, zc - 0.085); scr.rotation.x = -0.32; group.add(scr); screens.push({ g: c.getContext("2d")!, tx });
    // Esterilla del tirador con franja, y vainas en el suelo
    s.b("rubber", 4.3, 0.016, 1.25, x, 0.008, 0.2); s.b("orange", 4.3, 0.004, 0.06, x, 0.017, 0.78);
    for (let k = 0; k < 9; k++) { const a = (i * 9 + k) * 2.399, r = 0.35 + 0.13 * k; s.c("brass", 0.006, 0.024, x + 0.7 + Math.cos(a) * r * 0.9, 0.022, 0.15 + Math.sin(a) * r * 0.45, Math.PI / 2, 0, a, 5); }
  });
  // Mamparas: bastidor de acero, panel acústico abajo, cristal arriba, gancho con cascos y número de calle
  const zd = (DIVIDER.z0 + DIVIDER.z1) / 2, dl = DIVIDER.z1 - DIVIDER.z0;
  for (const x of DIVIDERS) {
    for (const z of [DIVIDER.z0, DIVIDER.z1]) { s.b("steel", 0.09, DIVIDER.h, 0.07, x, DIVIDER.h / 2, z); s.b("dark", 0.2, 0.03, 0.18, x, 0.015, z); for (const e of [-0.07, 0.07]) s.c("steel", 0.012, 0.03, x + e, 0.04, z, 0, 0, 0, 6); }
    for (const y of [0.12, 1.28, DIVIDER.h - 0.04]) s.b("steel", 0.07, 0.07, dl, x, y, zd);
    s.b("paint", 0.04, 1.1, dl - 0.06, x, 0.7, zd);
    for (const e of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) s.b("foam", 0.035, 0.22, 0.23, x + e * 0.035, 0.3 + r * 0.26, DIVIDER.z0 + 0.2 + k * 0.268, 0, 0, (r + k) % 2 ? 0.1 : -0.1);
    s.b("glass", 0.02, 1.12, dl - 0.08, x, 1.88, zd);
    if (x < 15) { // (los cascos, a la izquierda de cada tirador)
      s.c("steel", 0.008, 0.12, x + 0.1, 1.36, 0.25, 0, 0, Math.PI / 2, 6); s.arc("dark", 0.085, 0.012, x + 0.13, 1.26, 0.25, Math.PI / 2);
      for (const e of [-0.085, 0.085]) { s.c("orange", 0.042, 0.04, x + 0.13, 1.23, 0.25 + e, Math.PI / 2, 0, 0, 10); s.c("dark", 0.036, 0.025, x + 0.13, 1.23, 0.25 + e * 0.75, Math.PI / 2, 0, 0, 10); }
    }
  }
  s.b("steel", 30.1, 0.1, 0.1, 0, DIVIDER.h + 0.04, DIVIDER.z0); // dintel que lleva los números
  RANGE_LANES.forEach((x, i) => {
    s.b("dark", 0.92, 0.42, 0.05, x, DIVIDER.h + 0.02, DIVIDER.z0 + 0.09); s.b("led", 0.1, 0.03, 0.02, x + 0.34, DIVIDER.h - 0.12, DIVIDER.z0 + 0.12);
    const n = panel(canvas(192, 84, (g) => { g.fillStyle = "#e6a23a"; g.fillRect(0, 0, 192, 84); g.fillStyle = "#17191c"; g.textBaseline = "middle"; g.font = `bold 24px ${FONT}`; g.textAlign = "left"; g.fillText(t("rg.lane"), 12, 44, 100); g.font = `bold 70px ${FONT}`; g.textAlign = "right"; g.fillText(String(i + 1), 180, 46); }), 0.86, 0.36);
    n.position.set(x, DIVIDER.h + 0.02, DIVIDER.z0 + 0.118); group.add(n);
  });
  group.add(s.build("campo_puestos"));
  collide(-BENCH.half, BENCH.half, BENCH.h, BENCH.z0, BENCH.z1);
  for (const x of DIVIDERS) collide(x - 0.06, x + 0.06, DIVIDER.h, DIVIDER.z0 - 0.04, DIVIDER.z1 + 0.04);

  // ---------- Cinta métrica del suelo ----------
  {
    const strip: THREE.BufferGeometry[] = [], tick: THREE.BufferGeometry[] = [], num: THREE.BufferGeometry[] = [];
    const flat = (w: number, d: number, x: number, z: number, y: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
    const cols = 4, rows = 3, atlas = canvas(512, 192, (g) => { g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#f4c23c"; g.font = `bold 60px ${FONT}`; TAPE_NUMBERS.forEach((n, i) => g.fillText(String(n), (i % cols) * 128 + 64, Math.floor(i / cols) * 64 + 35, 120)); });
    for (const x of TAPE.xs) {
      strip.push(flat(TAPE.w, TAPE.last - 1.5, x, -(TAPE.last + 1.5) / 2, 0.016));
      for (let d = 2; d < TAPE.last; d++) { const big = (TAPE_NUMBERS as readonly number[]).includes(d), five = d % 5 === 0; tick.push(flat(big ? TAPE.w : five ? 0.3 : 0.15, big ? 0.07 : 0.045, big ? x : x - TAPE.w / 2 + (five ? 0.15 : 0.075), -d, 0.019)); }
      TAPE_NUMBERS.forEach((d, i) => { const p = flat(0.46, 0.46, x, -d + 0.3, 0.02), uv = p.attributes.uv as THREE.BufferAttribute; for (let k = 0; k < 4; k++) uv.setXY(k, ((i % cols) + uv.getX(k)) / cols, 1 - (Math.floor(i / cols) + 1 - uv.getY(k)) / rows); num.push(p); });
    }
    const flatMat = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o });
    [[strip, flatMat({ color: 0x1b1e21 })], [tick, flatMat({ color: 0xe8e6da, emissive: 0xe8e6da, emissiveIntensity: 0.15, polygonOffsetFactor: -6 })], [num, flatMat({ map: atlas, transparent: true, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.35, polygonOffsetFactor: -8 })]].forEach(([g, m], i) => {
      const mesh = new THREE.Mesh(mergeGeometries(g as THREE.BufferGeometry[])!, m as THREE.Material); mesh.name = "campo_cinta"; mesh.receiveShadow = true; mesh.renderOrder = 1 + i; mesh.userData.noMerge = true; group.add(mesh);
    });
  }

  // ---------- Dianas de papel: carro en el raíl, mástil, brazo, motor de giro y pinzas ----------
  const paperTex = silhouette(), paperMat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95, side: THREE.DoubleSide }), backMat = new THREE.MeshStandardMaterial({ color: 0xb59a6c, roughness: 0.95 });
  const holeGeo = new THREE.CircleGeometry(0.015, 9), holeMat = new THREE.MeshBasicMaterial({ color: 0x0b0b0a }), papers: Paper[] = [];
  const m = new Bin();
  for (const T of TARGETS) {
    const x = RANGE_LANES[T.lane] + T.dx, z = -T.dist, top = TARGET.y + TARGET.h / 2;
    m.b("dark", 0.42, 0.16, 0.6, RANGE_LANES[T.lane], RAIL.y - 0.16, z); for (const e of [-0.2, 0.2]) m.c("steel", 0.05, 0.05, RANGE_LANES[T.lane] + 0.1, RAIL.y - 0.02, z + e, 0, 0, Math.PI / 2, 10); m.b("orange", 0.2, 0.1, 0.24, RANGE_LANES[T.lane] - 0.16, RAIL.y - 0.27, z);
    m.b("steel", T.dx + 0.1, 0.07, 0.07, x - T.dx / 2, RAIL.y - 0.27, z); m.b("steel", 0.05, 0.05, 0.6, x - T.dx / 2, RAIL.y - 0.45, z, 0, Math.PI / 2, 0.55); // brazo y tornapunta
    const len = RAIL.y - 0.27 - (top + 0.26); m.c("steel", 0.032, len * 0.55, x, RAIL.y - 0.27 - len * 0.275, z); m.c("dark", 0.022, len * 0.5, x, top + 0.26 + len * 0.25, z); m.c("orange", 0.042, 0.05, x, RAIL.y - 0.27 - len * 0.55, z);
    for (let k = 0; k < 5; k++) m.c("rubber", 0.007, len / 5, x + 0.05 + (k % 2 ? 0.02 : 0), RAIL.y - 0.27 - len * (k + 0.5) / 5, z - 0.03, 0, 0, k % 2 ? 0.02 : -0.02, 5); // cable
    m.b("dark", 0.16, 0.16, 0.14, x, top + 0.2, z); m.c("steel", 0.05, 0.05, x, top + 0.1, z); m.b("led", 0.03, 0.03, 0.01, x + 0.05, top + 0.23, z + 0.073);
    const root = new THREE.Group(); root.position.set(x, top + 0.07, z); root.name = "campo_diana"; const swing = new THREE.Group(); root.add(swing);
    const b = new Bin(); b.b("steel", TARGET.w + 0.06, 0.035, 0.03, 0, -0.03, 0); for (const e of [-0.24, 0.24]) { b.b("dark", 0.07, 0.07, 0.05, e, -0.07, 0); b.c("steel", 0.009, 0.06, e, -0.055, 0, Math.PI / 2, 0, 0, 6); }
    swing.add(b.build("campo_pinza"));
    const card = new THREE.Mesh(new THREE.BoxGeometry(TARGET.w - 0.01, TARGET.h - 0.01, 0.006), backMat); card.position.set(0, -0.07 - TARGET.h / 2, -0.006); card.castShadow = true; card.userData.noMerge = true; swing.add(card);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(TARGET.w, TARGET.h), paperMat); paper.position.set(0, -0.07 - TARGET.h / 2, 0.001); paper.userData.noMerge = true; paper.receiveShadow = true; swing.add(paper);
    const holes = new THREE.InstancedMesh(holeGeo, holeMat, TARGET.holes); holes.count = 0; holes.position.copy(paper.position).setZ(0.004); holes.frustumCulled = false; swing.add(holes);
    const P: Paper = { root, swing, holes, n: 0, vel: 0, ang: 0, turn: 0, back: false, shots: 0, last: -1, lane: T.lane, dist: T.dist, draw: () => {} };
    P.draw = () => { const { g, tx } = screens[T.lane]; g.fillStyle = "#081013"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#e6a23a"; g.fillRect(0, 0, 256, 26); g.fillStyle = "#101214"; g.font = `bold 19px ${FONT}`; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText(`${t("rg.lane")} ${T.lane + 1}`, 8, 14); g.textAlign = "right"; g.fillText(`${t("rg.target")} ${T.dist} m`, 248, 14, 150);
      g.textAlign = "left"; g.fillStyle = "#6fa3a8"; g.font = `15px ${FONT}`; g.fillText(t("rg.last"), 12, 44); g.fillText(t("rg.shots"), 140, 44); g.fillStyle = "#d8f4f6"; g.font = `bold 52px ${FONT}`; g.fillText(P.last < 0 ? "--" : String(P.last), 10, 88); g.fillText(String(P.shots), 138, 88, 110); tx.needsUpdate = true; };
    // (el papel guarda sus propios agujeros, que se mueven con él: sin la marca de impacto normal, que quedaría flotando)
    paper.raycast = function (rc, out) { const from = out.length; THREE.Mesh.prototype.raycast.call(this, rc, out); for (let i = from; i < out.length; i++) out[i].face = null; };
    paper.userData.surface = "madera"; paper.userData.onShot = (pt?: THREE.Vector3) => {
      if (P.turn > 0) return; const l = pt ? paper.worldToLocal(pt.clone()) : new THREE.Vector3();
      _m.makeTranslation(l.x, l.y, P.n * 0.0002); holes.setMatrixAt(P.n, _m); holes.instanceMatrix.needsUpdate = true; P.n++; holes.count = P.n;
      const head = Math.hypot(l.x / 0.085, (l.y - (0.5 - 84 / 400)) / 0.11) < 1; P.last = head ? 10 : targetScore(l.x, l.y - CHEST_V); P.shots++; P.vel -= 1.6; P.draw(); if (P.n >= TARGET.holes) { P.turn = 1.6; P.back = false; }
    };
    shootables.push(paper); group.add(root); live.push(root); papers.push(P); P.draw();
  }
  group.add(m.build("campo_carros"));

  // ---------- Parabalas del fondo ----------
  {
    const p = new Bin(), bay = RANGE.W / TRAP.bays, dz = TRAP.z1 - TRAP.z0;
    for (let i = 0; i <= TRAP.bays; i++) { const x = -RANGE.W / 2 + i * bay + (i === 0 ? 0.12 : i === TRAP.bays ? -0.12 : 0); for (const e of [-0.09, 0.09]) p.b("dark", 0.2, TRAP.h, 0.03, x, TRAP.h / 2, TRAP.z1 - 0.1 + e); p.b("dark", 0.03, TRAP.h, 0.16, x, TRAP.h / 2, TRAP.z1 - 0.1); p.b("steel", 0.36, 0.03, 0.36, x, 0.015, TRAP.z1 - 0.1); p.b("dark", 0.1, 0.12, dz, x, TRAP.h - 0.1, (TRAP.z0 + TRAP.z1) / 2); }
    for (let i = 0; i < TRAP.bays; i++) {
      const x = -RANGE.W / 2 + (i + 0.5) * bay;
      for (let k = 0; k < 5; k++) { p.b("steel", bay - 0.24, 0.98, 0.04, x, 1.05 + k * 0.72, TRAP.z1 - 0.62 - (k % 2) * 0.03, -0.72); for (const e of [-1, 1]) p.b("dark", 0.05, 0.1, 0.7, x + e * (bay / 2 - 0.2), 1.02 + k * 0.72, TRAP.z1 - 0.6, 0.72); }
      p.b("rubber", bay - 0.22, 0.5, 1.5, x, 0.2, TRAP.z1 - 0.95, 0.12); p.b("orange", bay - 0.22, 0.16, 0.08, x, 0.08, TRAP.z1 - 0.12); // talud de goma y tope
      for (let k = 0; k < 14; k++) { const a = i * 31 + k * 7.3; p.b("rubber", 0.16 + (a % 0.12), 0.1, 0.14, x - bay / 2 + 0.4 + (k / 14) * (bay - 0.8), 0.46 + Math.sin(a) * 0.03, TRAP.z1 - 0.5 - ((a * 1.7) % 0.7), a, a * 2, a * 3); } // goma triturada
    }
    p.b("dark", RANGE.W - 0.1, 0.34, 0.1, 0, TRAP.h + 0.12, TRAP.z1 - 0.1); for (let i = 0; i < TRAP.bays; i++) p.b("red", 0.5, 0.05, 0.03, -RANGE.W / 2 + (i + 0.5) * bay, TRAP.h + 0.02, TRAP.z1 - 0.04);
    const g = p.build("campo_parabalas", false); group.add(g);
    const tag = canvas(512, 48, (c) => { c.fillStyle = "#e6a23a"; c.fillRect(0, 0, 512, 48); c.fillStyle = "#17191c"; for (let x = -20; x < 512; x += 28) if (x < 110 || x > 380) { c.beginPath(); c.moveTo(x, 48); c.lineTo(x + 14, 48); c.lineTo(x + 38, 0); c.lineTo(x + 24, 0); c.fill(); } c.fillStyle = "#e6a23a"; c.fillRect(126, 0, 260, 48); c.fillStyle = "#17191c"; c.font = `bold 30px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t("rg.trap"), 256, 26, 240); });
    for (const x of [-15, 0, 15]) { const q = panel(tag, 3, 0.28); q.position.set(x, TRAP.h + 0.14, TRAP.z1 + 0.01); group.add(q); }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(RANGE.W, TRAP.h), new THREE.MeshBasicMaterial({ visible: false })); wall.position.set(0, TRAP.h / 2, TRAP.z1 - 0.3); wall.userData.noMerge = true; wall.userData.surface = "metal"; group.add(wall); shootables.push(wall);
    collide(-RANGE.W / 2, RANGE.W / 2, TRAP.h, TRAP.z0, TRAP.z1);
  }

  // ---------- Zona trasera: banco, armero de cascos, normas y cubo de vainas (contra la pared de la puerta) ----------
  {
    const p = new Bin(), wz = RANGE.BACK_LOCAL;
    for (const x of [-13.5, -8.2, 14.4]) {
      p.b("wood", 2.6, 0.06, 0.4, x, 0.46, wz - 0.34); for (const e of [-1.05, 1.05]) { p.b("dark", 0.06, 0.44, 0.06, x + e, 0.22, wz - 0.48); p.b("dark", 0.06, 0.44, 0.06, x + e, 0.22, wz - 0.2); p.b("dark", 0.05, 0.05, 0.3, x + e, 0.12, wz - 0.34); } p.b("dark", 2.1, 0.04, 0.04, x, 0.12, wz - 0.34);
      collide(x - 1.3, x + 1.3, 0.5, wz - 0.54, wz);
    }
    // Panel de cascos y gafas
    { const x = -10.85; p.b("white", 1.9, 1.0, 0.05, x, 1.75, wz - 0.03); p.b("steel", 1.94, 0.04, 0.08, x, 2.27, wz - 0.05); p.b("steel", 1.94, 0.04, 0.08, x, 1.23, wz - 0.05);
      for (let k = 0; k < 6; k++) { const hx = x - 0.75 + (k % 3) * 0.75, hy = 2.0 - Math.floor(k / 3) * 0.42; p.c("steel", 0.008, 0.12, hx, hy + 0.1, wz - 0.11, Math.PI / 2, 0, 0, 6); p.arc("dark", 0.085, 0.012, hx, hy, wz - 0.12); for (const e of [-0.085, 0.085]) { p.c(k % 2 ? "orange" : "dark", 0.042, 0.04, hx + e, hy - 0.03, wz - 0.12, 0, 0, Math.PI / 2, 10); p.c("steel", 0.018, 0.045, hx + e, hy - 0.03, wz - 0.12, 0, 0, Math.PI / 2, 8); } }
      const l = panel(canvas(320, 40, (g) => { g.fillStyle = "#2f6fb0"; g.fillRect(0, 0, 320, 40); g.fillStyle = "#fff"; g.font = `bold 22px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t("rg.ear"), 160, 21, 304); }), 1.9, 0.24); l.position.set(x, 2.43, wz - 0.02); l.rotation.y = Math.PI; group.add(l); }
    // Tablón de normas
    for (const x of [-4.6, 5.2]) { p.b("dark", 2.12, 1.32, 0.05, x, 1.95, wz - 0.03);
      const q = panel(canvas(512, 320, (g) => { g.fillStyle = "#ecebe2"; g.fillRect(0, 0, 512, 320); g.fillStyle = "#c23a22"; g.fillRect(0, 0, 512, 62); g.fillStyle = "#fff"; g.font = `bold 36px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t("rg.rules"), 256, 33, 490); g.textAlign = "left"; for (let k = 1; k <= 4; k++) { const y = 42 + k * 58; g.fillStyle = "#c23a22"; g.beginPath(); g.arc(34, y, 19, 0, Math.PI * 2); g.fill(); g.fillStyle = "#fff"; g.font = `bold 24px ${FONT}`; g.textAlign = "center"; g.fillText(String(k), 34, y + 1); g.textAlign = "left"; g.fillStyle = "#1c1f22"; g.font = `25px ${FONT}`; g.fillText(t(`rg.rule${k}` as "rg.rule1"), 66, y + 1, 432); } }), 2, 1.22); q.position.set(x, 1.95, wz - 0.06); q.rotation.y = Math.PI; group.add(q); }
    // Cubo de vainas, cepillo y extintor
    { const x = 12.3, z = wz - 0.4; p.c("dark", 0.2, 0.55, x, 0.275, z, 0, 0, 0, 16, 0.25); p.c("steel", 0.255, 0.03, x, 0.54, z, 0, 0, 0, 16); for (let k = 0; k < 26; k++) { const a = k * 2.399, r = 0.04 * Math.sqrt(k); p.c("brass", 0.011, 0.05, x + Math.cos(a) * r, 0.565 + (k % 3) * 0.008, z + Math.sin(a) * r, 1.3, a, k, 5); }
      p.c("wood", 0.014, 1.35, x + 0.5, 0.72, wz - 0.12, -0.12, 0, 0, 6); p.b("orange", 0.4, 0.1, 0.07, x + 0.5, 0.06, wz - 0.22); collide(x - 0.25, x + 0.25, 0.6, z - 0.25, z + 0.25);
      const l = panel(canvas(128, 40, (g) => { g.fillStyle = "#e6a23a"; g.fillRect(0, 0, 128, 40); g.fillStyle = "#17191c"; g.font = `bold 24px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t("rg.brass"), 64, 21, 120); }), 0.36, 0.11); l.position.set(x, 0.32, z - 0.235); l.rotation.set(0.09, Math.PI, 0, "YXZ"); group.add(l); }
    group.add(p.build("campo_trasera"));
  }

  return { group, live, update(dt) {
    for (const P of papers) {
      if (P.turn > 0) { // papel lleno: se pone de canto, cambia el papel y vuelve
        P.turn = Math.max(0, P.turn - dt); if (P.turn < 1e-9) P.turn = 0; const k = 1 - P.turn / 1.6; if (k > 0.5 && !P.back) { P.back = true; P.n = 0; P.holes.count = 0; P.shots = 0; P.last = -1; P.draw(); }
        P.root.rotation.y = Math.min(1, Math.min(k, 1 - k) / 0.28) * Math.PI / 2; if (P.turn === 0) P.root.rotation.y = 0;
      }
      if (P.vel || P.ang) { P.vel += (-P.ang * 46 - P.vel * 2.6) * dt; P.ang = Math.max(-0.5, Math.min(0.5, P.ang + P.vel * dt)); if (Math.abs(P.vel) < 0.003 && Math.abs(P.ang) < 0.0005) P.vel = P.ang = 0; P.swing.rotation.x = -P.ang; }
    }
  } };
}
const _m = new THREE.Matrix4();
