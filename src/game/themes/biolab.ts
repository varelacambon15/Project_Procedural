// Laboratorio biológico: salas orgánicas irregulares de azulejo sucio roto por vegetación, mamparas y raíces; suelos de
// rejilla mojada, charcos y tierra. Goteo, esporas y plantas que se mecen (movimiento), tanques de especímenes (emblema)
// y un tanque reventado que suelta gas verde (elemento de firma, con aviso y sin cerrar el paso). Sin luces nuevas.
import { settings } from "../settings";
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { paintedTex as tex } from "../paintedtex";
import { sprout } from "../props/covergear";
import { coverMeshes } from "../props/mesh";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

/** Espécimen de los tanques: criatura encogida en postura fetal, con cráneo alargado, costillas, garras, cola y sus sondas. */
function specimen(i: number): THREE.BufferGeometry {
  const out: THREE.BufferGeometry[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), paint = (g: THREE.BufferGeometry, c: number) => { const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c), N = n.attributes.position.count, a = new Float32Array(N * 3); for (let q = 0; q < N; q++) { const s = 0.82 + 0.3 * hash(n.attributes.position.getX(q) * 9 + i, n.attributes.position.getY(q) * 7); a[q * 3] = k.r * s; a[q * 3 + 1] = k.g * s; a[q * 3 + 2] = k.b * s; } n.setAttribute("color", new THREE.BufferAttribute(a, 3)); out.push(n); };
  const skin = [0x9aa880, 0xa8957c, 0x86a090][i % 3], dark = 0x4c5a42, B = (c: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, tilt = 0, seg = 9) => paint(new THREE.SphereGeometry(1, seg, 7).applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(tilt, 0, 0)), new THREE.Vector3(rx, ry, rz))), c);
  const T = (c: number, r: number, pts: [number, number, number][], seg = 8) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 5, false), c);
  B(skin, 0, 0.42, 0.12, 0.17, 0.19, 0.24, 0.5, 12); B(skin, 0, 0.33, 0.29, 0.11, 0.09, 0.12, 0.9); for (const s of [-1, 1]) B(0x14180f, s * 0.09, 0.4, 0.32, 0.04, 0.026, 0.03, 0.4, 6); // cráneo, morro y ojos
  T(skin, 0.075, [[0, 0.36, 0], [0, 0.22, -0.13], [0, 0.0, -0.2], [0, -0.24, -0.14], [0, -0.38, 0.02]], 10); B(skin, 0, 0.08, -0.07, 0.17, 0.2, 0.15, 0.2); B(skin, 0, -0.2, -0.03, 0.14, 0.15, 0.14); // espinazo, tórax y vientre
  for (let k = 0; k < 7; k++) { const t = k / 6; B(dark, 0, 0.26 - t * 0.56, -0.2 - Math.sin(t * 3.1) * 0.075, 0.022, 0.03, 0.035, 0, 5); } for (let k = 0; k < 4; k++) for (const s of [-1, 1]) T(dark, 0.011, [[0, 0.2 - k * 0.075, -0.2], [s * 0.15, 0.17 - k * 0.075, -0.1], [s * 0.12, 0.12 - k * 0.07, 0.06]], 5); // vértebras y costillas
  for (const s of [-1, 1]) {
    T(skin, 0.036, [[s * 0.15, 0.17, -0.05], [s * 0.23, 0.02, 0.06], [s * 0.14, 0.1, 0.24], [s * 0.05, 0.17, 0.3]]); for (let f = -1; f < 2; f++) T(dark, 0.009, [[s * 0.05 + f * 0.022, 0.17, 0.3], [s * 0.03 + f * 0.03, 0.12, 0.35], [s * 0.02 + f * 0.03, 0.07, 0.33]], 4); // brazos y garras
    T(skin, 0.055, [[s * 0.1, -0.28, 0], [s * 0.17, -0.1, 0.2], [s * 0.15, -0.3, 0.21], [s * 0.12, -0.46, 0.12]]); B(dark, s * 0.12, -0.48, 0.17, 0.04, 0.025, 0.09, 0.4, 6); // piernas y pies
  }
  T(skin, 0.028, [[0, -0.36, 0], [0.04, -0.52, -0.04], [0.16, -0.58, 0.08], [0.2, -0.46, 0.2]]);
  for (const [x, z, y] of [[0.05, -0.2, 0.12], [-0.06, -0.19, -0.05], [0, -0.05, 0.56]] as const) T(0x20262a, 0.013, [[x, y, z], [x * 2.4, y + 0.3, z * 1.6], [x * 1.2, 1.1, z * 0.5], [x, 1.5, 0]], 10); // sondas hasta la tapa
  const g = mergeGeometries(out)!; for (const o of out) o.dispose(); return g;
}
let flesh: THREE.MeshStandardMaterial | null = null;
function specimenMat(): THREE.MeshStandardMaterial { if (!flesh) { flesh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, emissive: 0x2c5a34, emissiveIntensity: 0.55 }); flesh.userData.shared = flesh.userData.dressed = true; } return flesh; }

/** Manchas irregulares de moho/verdín: no repite el dibujo recto de los temas industriales. */
function moss(g: CanvasRenderingContext2D, n: number, alpha: number) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 64, y = Math.random() * 64, r = 1 + Math.random() * 5;
    g.fillStyle = `rgba(60,${90 + Math.floor(Math.random() * 60)},40,${alpha})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
}

export function biolabKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: losa de laboratorio, rejilla mojada y tierra con raíces ---
  const labtile = tex((g) => {
    g.fillStyle = "#7d857a"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#59635a"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(32, 0, 2, 64); g.fillRect(0, 32, 64, 2);
    for (let i = 0; i < 120; i++) { const v = Math.random() > 0.6 ? 210 : 40; g.fillStyle = `rgba(${v},${v},${v},0.06)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    moss(g, 16, 0.16);
    g.strokeStyle = "rgba(30,40,30,0.5)"; g.lineWidth = 1;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(Math.random() * 64, Math.random() * 64); g.lineTo(Math.random() * 64, Math.random() * 64); g.stroke(); }
  });
  const wetgr = tex((g) => {
    g.fillStyle = "#3f4a42"; g.fillRect(0, 0, 64, 64);
    for (let y = 2; y < 64; y += 6) for (let x = 2; x < 64; x += 6) { g.fillStyle = "#1d2620"; g.fillRect(x, y, 4, 4); g.fillStyle = "rgba(200,255,210,0.10)"; g.fillRect(x, y, 4, 1); }
    g.fillStyle = "#2b3a30"; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
    // charcos brillantes
    for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(140,200,170,0.18)"; g.beginPath(); g.ellipse(Math.random() * 64, Math.random() * 64, 6, 3, 0, 0, Math.PI * 2); g.fill(); }
  });
  const soil = tex((g) => {
    g.fillStyle = "#4a4034"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 320; i++) { const v = 40 + Math.random() * 60; g.fillStyle = `rgb(${v + 20},${v},${v - 20})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // raíces serpenteando
    // (E24: curva de verdad, cerrada al repetir y de grosor y tono distintos; a 256 px el zigzag de 8 px se veía como un rayo)
    for (let i = 0; i < 6; i++) {
      const x0 = Math.random() * 64, ph = Math.random() * 6.28, w = 0.5 + Math.random() * 1.1;
      g.strokeStyle = i % 2 ? "rgba(96,78,56,0.8)" : "rgba(38,32,25,0.75)"; g.lineWidth = w;
      for (const ox of [-64, 0, 64]) { g.beginPath(); for (let y = 0; y <= 64; y += 2) { const a = (y / 64) * Math.PI * 2; g.lineTo(x0 + ox + Math.sin(a + ph) * 5 + Math.sin(a * 3 + ph * 2) * 1.8, y); } g.stroke(); }
    }
    moss(g, 20, 0.2);
  });
  // --- paredes: azulejo sucio, muro reventado y mampara de laboratorio ---
  const tileWall = tex((g) => {
    g.fillStyle = "#8f978c"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#5c675d"; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2); for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
    for (let i = 0; i < 90; i++) { const v = Math.random() > 0.5 ? 230 : 40; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 2); }
    // azulejos que faltan y manchas
    for (let i = 0; i < 4; i++) { g.fillStyle = "#3a443c"; g.fillRect(Math.floor(Math.random() * 3) * 16 + 2, Math.floor(Math.random() * 3) * 16 + 2, 14, 14); }
    moss(g, 26, 0.22);
  });
  const breach = tex((g) => {
    g.fillStyle = "#71796e"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#4d564e"; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
    // hueco roto irregular con masa orgánica verdosa detrás
    g.fillStyle = "#2a352a"; g.beginPath(); g.moveTo(14, 64); g.lineTo(10, 30); g.lineTo(22, 12); g.lineTo(40, 8); g.lineTo(52, 24); g.lineTo(50, 64); g.closePath(); g.fill();
    g.fillStyle = "#3f6a3a"; g.beginPath(); g.arc(32, 40, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#5a8a4a"; g.beginPath(); g.arc(26, 34, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#7a4a4a"; g.beginPath(); g.arc(36, 44, 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#28302a"; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(16 + i * 8, 64); g.lineTo(16 + i * 8 + Math.sin(i) * 8, 30); g.stroke(); }
  });
  const screenWall = tex((g) => {
    g.fillStyle = "#27342e"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#4d5a52"; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64);
    g.fillStyle = "rgba(150,220,180,0.18)"; g.fillRect(4, 4, 56, 56);
    // siluetas de especímenes tras la mampara
    g.fillStyle = "rgba(80,130,90,0.45)";
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(16 + i * 16, 40 - (i % 2) * 8, 5, 9, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "rgba(255,255,255,0.22)"; g.fillRect(8, 8, 1, 48);
  });
  const wallTex = [tileWall, breach, screenWall];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a352c, roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a5850, roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ae8b0, transparent: true, opacity: 0.24, roughness: 0.12, depthWrite: false });

  return {
    id: "biolab",
    heightScale: 1.05,
    wallModule: 3.4,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 4.2,
    tint: 0xc8ffc8,
    background: 0x0a140c,
    fog: { color: 0x14241a, density: 0.014 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? wetgr : v === 2 ? soil : labtile).clone();
        t.repeat.set(Math.max(1, Math.round(w / 2.2)), Math.max(1, Math.round(d / 2.2))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 1 ? 0.35 : 0.8, metalness: 0.15 });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / (v === 1 ? 3.4 : 2.4))), Math.max(1, Math.round(h / 2.8))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 2 ? 0.3 : 0.85, metalness: 0.05, transparent: v === 2, opacity: v === 2 ? 0.92 : 1 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      const { box } = world;
      const inner = s.fixed + s.inward * 0.26;
      // zócalo sanitario curvo (aproximado con listón bajo) y tuberías de cultivo
      if (s.alongX) {
        box(s.len, 0.35, 0.2, s.x, 0.17, inner, metal);
        box(s.len, 0.14, 0.12, s.x, s.h - 0.5, inner + s.inward * 0.08, world.glow(0x3f5a48));
      } else {
        box(0.2, 0.35, s.len, inner, 0.17, s.z, metal);
        box(0.12, 0.14, s.len, inner + s.inward * 0.08, s.h - 0.5, s.z, world.glow(0x3f5a48));
      }
      // plantas colgantes y lianas que se mecen; en el muro reventado son más densas
      const dense = s.variant === 1 ? 2 : 1;
      for (let t = -s.len / 2 + 3; t < s.len / 2 - 2; t += 6 / dense) {
        if (Math.abs(t) < 2.2) continue;
        const vx = s.alongX ? s.x + t : inner, vz = s.alongX ? inner : s.z + t;
        const vine = new THREE.Group();
        const len = 1.4 + hash(vx, vz) * 2.6;
        const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.06), world.glow(0x3f6a3a));
        stalk.position.set(0, -len / 2, 0); stalk.userData.noMerge = true; vine.add(stalk);
        for (let i = 0; i < 4; i++) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.36), world.glow(i % 2 ? 0x5a8a4a : 0x3f7a3a));
          leaf.position.set((i % 2 ? 0.16 : -0.16), -len * (0.25 + i * 0.17), 0); leaf.rotation.z = (i % 2 ? -0.5 : 0.5); leaf.userData.noMerge = true; vine.add(leaf);
        }
        vine.position.set(world.O.x + vx, s.h - 0.5, world.O.z + vz); vine.userData.noMerge = true; world.g.add(vine);
        const ph = hash(vx + 3, vz + 7) * 6.28;
        world.tick((t0) => { vine.rotation.z = Math.sin(t0 * 0.7 + ph) * 0.1; });
      }
      // gotas que caen de la tubería (movimiento)
      const drops: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const drop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), world.glow(0xaaffd0, 0.9));
        drop.userData.noMerge = true; world.g.add(drop); drops.push(drop);
      }
      world.tick((t0) => {
        drops.forEach((drop, i) => {
          const ph = ((t0 * 0.55 + i * 0.5 + hash(s.fixed, i) * 0.6) % 1);
          drop.position.set(world.O.x + (s.alongX ? s.x + s.len * 0.2 : inner), s.h - 0.55 - ph * (s.h - 0.6), world.O.z + (s.alongX ? inner : s.z + s.len * 0.2));
          drop.visible = ph < 0.7;
        });
      });
    },
    doorFrame(world: ThemeWorld, d) {
      // Marco de laboratorio con banda de aviso biológico
      const { box } = world;
      const h = Math.min(d.h, 3.3), half = d.width / 2 + 0.2;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.1);
        if (d.alongX) box(0.3, h, 0.24, x, y, z, metal); else box(0.24, h, 0.3, x, y, z, metal);
        const [x2, y2, z2] = at(s * half, 0.4, 0.2);
        if (d.alongX) box(0.34, 0.2, 0.26, x2, y2, z2, world.glow(0xe8dca0, 0.6)); else box(0.26, 0.2, 0.34, x2, y2, z2, world.glow(0xe8dca0, 0.6));
      }
      const [lx, ly, lz] = at(0, h + 0.14, 0.1);
      if (d.alongX) box(d.width + 0.8, 0.3, 0.28, lx, ly, lz, metal); else box(0.28, 0.3, d.width + 0.8, lx, ly, lz, metal);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      const { O, g } = world, { cx, cz, w, d } = room;
      // Lámparas de cultivo colgantes y lianas del techo (movimiento)
      const n = Math.max(1, Math.floor(w / 12));
      for (let i = 0; i < n; i++) {
        const lx = cx - w / 4 + (i * w) / Math.max(1, 2 * n - 1), lz = cz + (hash(i, room.i) - 0.5) * d * 0.4;
        world.lamp?.("grow", { L: 2.6, drop: 1.0, low: settings.quality !== "high" }, lx, h, lz, 0, { tint: 0xc8ffb0, k: 0.9, room: room.i });
        const vine = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.05), world.glow(0x365c34));
        vine.position.set(O.x + lx + 1.6, h - 1.8, O.z + lz); vine.userData.noMerge = true; g.add(vine);
        world.tick((t) => { vine.rotation.z = Math.sin(t * 0.5 + i) * 0.08; });
      }
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // Tanques de especímenes: tres cilindros verdes con burbujas y un feto orgánico dentro.
      if (room.w < 15 || room.d < 15) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 4.2), bz = cz + sz * (d / 2 - 4.2);
      for (let i = 0; i < 3; i++) {
        const tx = bx + (i - 1) * 2.1;
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 3.2, 14, 1, true), glass);
        tank.position.set(O.x + tx, 1.6, O.z + bz); tank.userData.noMerge = true; g.add(tank);
        world.box(1.7, 0.35, 1.7, tx, 0.17, bz, metal, true);
        world.box(1.7, 0.2, 1.7, tx, 3.25, bz, metal, false);
        const body = new THREE.Mesh(specimen(i), specimenMat()); body.rotation.y = i * 1.9 + 0.6;
        body.position.set(O.x + tx, 1.5, O.z + bz); body.userData.noMerge = true; g.add(body);
        world.tick((t) => { body.position.y = 1.5 + Math.sin(t * 0.8 + i) * 0.12; });
      }
      // burbujas en columna
      const bubbles: THREE.Mesh[] = [];
      for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), world.glow(0xbaffc0, 0.9));
        b.userData.noMerge = true; b.userData.seed = i; g.add(b); bubbles.push(b);
      }
      world.tick((t) => {
        bubbles.forEach((b) => {
          const i = b.userData.seed as number, ph = (t * 0.5 + i * 0.21) % 1;
          b.position.set(O.x + bx - 2.1 + (i % 3) * 2.1 + Math.sin(ph * 8 + i) * 0.28, 0.5 + ph * 2.6, O.z + bz);
        });
      });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const soilMat = world.glow(0x4a4032), metalC = world.glow(0x4a5850);
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d, kind = c.kind ?? "crate";
      if (kind === "crate") {
        // mesa de cultivo: cajón con sustrato y plantas meciéndose
        box(w, h, d, c.x, y0 + h / 2, c.z, soilMat);
        box(w + 0.08, 0.12, d + 0.08, c.x, top - 0.06, c.z, metalC, false);
        const plants: THREE.Object3D[] = [];
        for (let i = 0; i < Math.max(3, Math.round(w * 1.4)); i++) {
          const px = c.x - w / 2 + 0.4 + (i * (w - 0.8)) / Math.max(1, Math.round(w * 1.4) - 1);
          const p = new THREE.Group(); p.add(...coverMeshes(sprout(i + Math.round(c.x * 3 + c.z) ** 2, 0.55), 0)); p.children.forEach((m) => { m.userData.noMerge = true; });
          p.position.set(O.x + px, top - 0.02, O.z + c.z + Math.sin(i) * d * 0.25); p.userData.noMerge = true; g.add(p); plants.push(p);
        }
        world.tick((t) => { plants.forEach((p, i) => { p.rotation.z = Math.sin(t * 0.9 + i) * 0.08; }); });
      } else if (kind === "pillar") {
        // tronco nudoso
        const t = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.42, h, 8), world.glow(0x5a4632));
        t.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(t);
        for (let y = y0 + 0.5; y < top; y += 0.7) box(w * 0.5, 0.12, d * 0.5, c.x, y, c.z, world.glow(0x463626), false);
      } else if (kind === "rack") {
        // tanque de cultivo de pie
        const t = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.44, w * 0.44, h, 14, 1, true), glass);
        t.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(t);
        box(w * 0.9, 0.25, d * 0.9, c.x, y0 + 0.12, c.z, metalC, false);
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.3, w * 0.3, h * 0.7, 10), world.glow(0x4a8a4a, 0.4));
        inner.position.set(O.x + c.x, y0 + h * 0.45, O.z + c.z); world.g.add(inner);
      } else if (kind === "barrier") {
        // bancal de tierra con brotes
        box(w, h, d, c.x, y0 + h / 2, c.z, soilMat);
        for (let i = 0; i < 4; i++) for (const m of coverMeshes(sprout(i + 1, 0.42), 0)) { m.position.set(O.x + c.x - w / 2 + 0.3 + i * (w - 0.6) / 3, top - 0.02, O.z + c.z); g.add(m); }
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, metalC);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.03, c.z, world.glow(0x8aff9a, 0.6), false);
      } else {
        // mampara / bloque de laboratorio
        box(w, h, d, c.x, y0 + h / 2, c.z, world.glow(0x6a7a70));
        box(w + 0.05, 0.1, d + 0.05, c.x, top - 0.05, c.z, world.glow(0x9ae8b0, 0.6), false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, _doors: readonly DoorSide[], hazard) {
      // Tanque reventado que suelta gas verde: zona de aviso con borde luminoso y nube baja; siempre hay paso alrededor.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 17 || room.d < 17) return;
      const { cx, cz, w, d } = room;
      const gx = cx + (hash(room.i, 3) - 0.5) * w * 0.3, gz = cz + (hash(room.i, 9) - 0.5) * d * 0.3;
      const gw = Math.min(7, w * 0.3), gd = Math.min(7, d * 0.3);
      hazard(gx - gw / 2, gz - gd / 2, gx + gw / 2, gz + gd / 2);
      // charco y nube a ras de suelo (sin destellos: opacidad fija)
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd), new THREE.MeshStandardMaterial({ color: 0x1a3a20, emissive: 0x4aff6a, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(world.O.x + gx, 0.035, world.O.z + gz); pool.userData.noMerge = true; world.g.add(pool);
      // bordes de aviso
      for (const [bx, bz, bw, bd] of [[0, -gd / 2, gw + 0.3, 0.18], [0, gd / 2, gw + 0.3, 0.18], [-gw / 2, 0, 0.18, gd], [gw / 2, 0, 0.18, gd]] as const)
        world.box(bw, 0.08, bd, gx + bx, 0.05, gz + bz, world.glow(0x9aff6a, 0.8), false);
      // tanque roto de origen
      world.box(1.2, 1.0, 1.2, gx - gw / 2, 0.5, gz - gd / 2, world.glow(0x4a5850));
      world.box(1.3, 0.16, 1.3, gx - gw / 2, 1.06, gz - gd / 2, world.glow(0x6aff6a, 0.8), false);
      // esporas flotando
      const spores: THREE.Mesh[] = [];
      for (let i = 0; i < 10; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), world.glow(0x8aff9a, 0.9));
        s.userData.seed = i; s.userData.noMerge = true; world.g.add(s); spores.push(s);
      }
      world.tick((t) => {
        spores.forEach((s) => {
          const i = s.userData.seed as number, ph = (t * 0.3 + i * 0.1) % 1;
          s.position.set(world.O.x + gx - gw / 2 + ((i * 0.61) % 1) * gw, 0.2 + ph * 1.6, world.O.z + gz - gd / 2 + ((i * 0.37) % 1) * gd);
        });
      });
    },
  };
}