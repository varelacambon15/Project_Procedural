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
import { cyborg } from "../props/cyborg";

const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

let backTex: THREE.Texture | null = null;
/** Contraluz del tanque: medio cilindro que brilla por detrás para que el cuerpo se lea como silueta. */
function backlight(): THREE.Texture {
  return (backTex ??= tex((g) => {
    const v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, "#1e3a2c"); v.addColorStop(0.3, "#7fcfa0"); v.addColorStop(0.6, "#b8f0cc"); v.addColorStop(1, "#234434"); g.fillStyle = v; g.fillRect(0, 0, 64, 64);
    const e = g.createLinearGradient(0, 0, 64, 0); e.addColorStop(0, "rgba(4,14,10,.95)"); e.addColorStop(0.35, "rgba(4,14,10,.1)"); e.addColorStop(0.65, "rgba(4,14,10,.1)"); e.addColorStop(1, "rgba(4,14,10,.95)"); g.fillStyle = e; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(6,20,14,.35)"; for (let y = 6; y < 64; y += 12) g.fillRect(0, y, 64, 1);
  }));
}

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
  // (azulejo pequeño a junta corrida; los que faltan van en grupo y con el borde roto, y el dibujo cubre la pared de suelo a techo: antes, cuatro cuadros negros grandes cada 2,4 m parecían un tablero)
  const azulejos = (g: CanvasRenderingContext2D, y0: number, y1: number, base: [number, number, number]) => {
    for (let y = y0; y < y1; y += 2) for (let x = 0; x < 64; x += 4) { const o = ((y / 2) % 2) * 2, k = 0.9 + Math.random() * 0.16; g.fillStyle = `rgb(${base.map((c) => Math.round(c * k)).join()})`; for (const ox of [0, -64]) g.fillRect(x + o + ox + 0.14, y + 0.14, 3.72, 1.72); }
  };
  const chorretes = (g: CanvasRenderingContext2D, n: number) => { for (let i = 0; i < n; i++) { const x = Math.random() * 62, y = Math.random() * 30, l = 10 + Math.random() * 26, v = g.createLinearGradient(0, y, 0, y + l); v.addColorStop(0, "rgba(44,52,38,.32)"); v.addColorStop(1, "rgba(44,52,38,0)"); g.fillStyle = v; g.fillRect(x, y, 0.8 + Math.random() * 2, l); } };
  const tileWall = tex((g) => {
    g.fillStyle = "#59625a"; g.fillRect(0, 0, 64, 64);
    azulejos(g, 0, 40, [146, 154, 143]); azulejos(g, 44, 60, [84, 108, 98]);
    g.fillStyle = "#3c4a44"; g.fillRect(0, 40, 64, 4); g.fillStyle = "#6d7a72"; g.fillRect(0, 40.4, 64, 0.8); // moldura entre los dos tonos
    g.fillStyle = "#39433d"; g.fillRect(0, 60, 64, 4);
    // desconchón: mortero gris con las filas marcadas
    for (const [cx, cy, n, R] of [[17, 17, 26, 13], [47, 31, 13, 9], [38, 6, 7, 7]]) for (let i = 0; i < n; i++) { const fy = Math.round((cy + (Math.random() + Math.random() - 1) * R * 0.7) / 2) * 2, fx = Math.round((cx + (Math.random() + Math.random() - 1) * R) / 4) * 4 + ((fy / 2) % 2) * 2; if (fy > 38) continue; g.fillStyle = i % 3 ? "#666961" : "#5a5d56"; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 4, fy + Math.random() * 0.5); g.lineTo(fx + 3.3 + Math.random() * 0.7, fy + 2); g.lineTo(fx + Math.random(), fy + 2); g.closePath(); g.fill(); }
    chorretes(g, 9); moss(g, 7, 0.1);
  });
  const breach = tex((g) => {
    g.fillStyle = "#59625a"; g.fillRect(0, 0, 64, 64); azulejos(g, 0, 60, [128, 136, 126]); g.fillStyle = "#39433d"; g.fillRect(0, 60, 64, 4);
    // pared abierta: ladrillo a la vista, dos conductos y raíces que salen por ellos
    const borde: [number, number][] = [[5, 60], [7, 53], [4, 47], [8, 41], [14, 39], [16, 31], [22, 29], [24, 23], [31, 24], [34, 30], [41, 32], [43, 39], [51, 42], [50, 49], [57, 53], [56, 60]];
    const traza = (k: number) => { g.beginPath(); borde.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](32 + (x - 32) * k, 60 + (y - 60) * k)); g.closePath(); };
    traza(1); g.fillStyle = "#77796f"; g.fill(); g.save(); traza(0.94); g.clip(); g.fillStyle = "#2b2622"; g.fillRect(0, 0, 64, 64);
    for (let y = 20; y < 60; y += 1.6) for (let x = -3; x < 64; x += 3.4) { if (Math.random() < 0.07) continue; const k = 0.8 + Math.random() * 0.4; g.fillStyle = `rgb(${Math.round(92 * k)},${Math.round(66 * k)},${Math.round(54 * k)})`; g.fillRect(x + (Math.round(y / 1.6) % 2) * 1.7, y, 3.1, 1.3); }
    for (const [x, c] of [[23, "#5d6a66"], [28, "#4a5652"]] as const) { g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(x + 1, 0, 4, 60); g.fillStyle = c; g.fillRect(x, 0, 3.4, 60); g.fillStyle = "rgba(230,240,235,.22)"; g.fillRect(x + 0.7, 0, 0.7, 60); for (const y of [22, 44]) { g.fillStyle = "#333b38"; g.fillRect(x - 0.6, y, 4.6, 1.6); } }
    g.lineCap = "round"; for (let i = 0; i < 11; i++) { const x0 = 12 + Math.random() * 40, ph = Math.random() * 6; g.strokeStyle = ["#3b4a2c", "#2e3324", "#56613a"][i % 3]; g.lineWidth = 0.6 + Math.random() * 1.2; g.beginPath(); for (let y = 8; y <= 60; y += 2) g.lineTo(x0 + Math.sin(y * 0.13 + ph) * 3.4 + (32 - x0) * 0.3 * (y / 60), y); g.stroke(); }
    g.restore(); chorretes(g, 6); moss(g, 5, 0.12);
  });
  const screenWall = tex((g) => {
    // mampara: dos hojas de vidrio esmerilado con montante, travesaño y franja de aviso; detrás, sombras difusas
    const v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, "#3a4c44"); v.addColorStop(0.55, "#4d665a"); v.addColorStop(1, "#2c3a34"); g.fillStyle = v; g.fillRect(0, 0, 64, 64);
    for (const [x, y, r, h] of [[12, 34, 6, 17], [23, 38, 4, 13], [44, 33, 7, 18], [55, 40, 3.5, 12]]) { const q = g.createRadialGradient(x, y, 1, x, y, h); q.addColorStop(0, "rgba(14,24,19,.5)"); q.addColorStop(1, "rgba(14,24,19,0)"); g.fillStyle = q; g.fillRect(x - r, y - h, r * 2, h * 2); }
    g.fillStyle = "rgba(205,225,214,.16)"; g.fillRect(3, 27, 27, 1.2); g.fillRect(34, 27, 27, 1.2); g.fillRect(3, 29.4, 27, 0.5); g.fillRect(34, 29.4, 27, 0.5);
    for (const x of [0, 30.5]) { g.fillStyle = "#59655f"; g.fillRect(x, 0, 3.2, 64); g.fillStyle = "rgba(235,245,240,.2)"; g.fillRect(x + 0.4, 0, 0.6, 64); g.fillStyle = "#1c2421"; g.fillRect(x + 3.2, 0, 0.6, 64); }
    for (const [y, h] of [[0, 3], [46, 2.4], [61, 3]]) { g.fillStyle = "#525e58"; g.fillRect(0, y, 64, h); g.fillStyle = "#1c2421"; g.fillRect(0, y + h, 64, 0.5); } for (const x of [1.6, 32.1]) for (const y of [1.5, 47.2, 62.4]) { g.fillStyle = "#29312e"; g.fillRect(x - 0.5, y - 0.5, 1, 1); }
    chorretes(g, 5);
  });
  const wallTex = [tileWall, breach, screenWall];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a352c, roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a5850, roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9ae8b0, transparent: true, opacity: 0.24, roughness: 0.12, depthWrite: false });

  const panel = new THREE.MeshStandardMaterial({ color: 0x76827a, roughness: 0.62, metalness: 0.15 });
  const hormigon = new THREE.MeshStandardMaterial({ color: 0x6b7068, roughness: 0.9 }), oscuro = new THREE.MeshStandardMaterial({ color: 0x232a27, roughness: 0.7, metalness: 0.3 });
  // (masa de cultivo: bola con pliegues, no lisa)
  const bulto = new THREE.IcosahedronGeometry(1, 2); { const q = bulto.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + Math.sin(x * 5.1 + Math.sin(y * 4.3) * 1.6) * 0.09 + Math.sin(z * 7.3 + x * 3.1) * 0.07 - Math.abs(Math.sin(y * 6.1 + z * 4.7)) * 0.12; q.setXYZ(i, x * k, y * k, z * k); } bulto.computeVertexNormals(); }
  const liquido = new THREE.MeshStandardMaterial({ color: 0x3f8f62, emissive: 0x1f6a40, emissiveIntensity: 0.35, transparent: true, opacity: 0.42, roughness: 0.2, depthWrite: false }), tejido = new THREE.MeshStandardMaterial({ color: 0x7a5a50, emissive: 0x1c3020, emissiveIntensity: 0.4, roughness: 0.55, flatShading: false });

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
        t.repeat.set(Math.max(1, Math.round(len / (v === 2 ? 3.2 : h * 1.15))), v === 2 ? Math.max(1, Math.round(h / 3.6)) : 1); t.needsUpdate = true;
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
      // Tanques de especímenes: tres cilindros a contraluz con burbujas y un cyborg a medio montar en cada uno.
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
        const face = Math.atan2(-sx, -sz || (sx ? 0 : 1)), figure = cyborg(i); // (mira a la sala, de espaldas a la pared)
        figure.position.set(O.x + tx, 0.6, O.z + bz); g.add(figure);
        const back = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.78, 16, 1, true, face + Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshBasicMaterial({ map: backlight(), side: THREE.BackSide })); back.position.set(O.x + tx, 1.75, O.z + bz); back.userData.noMerge = true; g.add(back);
        world.tick((t) => { figure.position.y = 0.6 + Math.sin(t * 0.55 + i * 2) * 0.025; figure.rotation.y = face + Math.sin(t * 0.32 + i * 1.7) * 0.16; });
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
        // columna de hormigón con zuncho y raíces que la abrazan
        const r = Math.min(w, d) * 0.4, col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, h, 16), hormigon); col.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(col);
        for (const [y, k, a] of [[0.18, 1.12, 0.36], [0.42, 1.02, 0.12], [h * 0.55, 0.98, 0.14], [h - 0.2, 1.1, 0.4]]) { const z = new THREE.Mesh(new THREE.CylinderGeometry(r * k, r * k, a, 16), metal); z.position.set(O.x + c.x, y0 + y, O.z + c.z); g.add(z); }
        for (let i = 0; i < 5; i++) { const a0 = i * 1.35 + hash(c.x, c.z) * 6, sube = h * (0.35 + hash(c.x + i, c.z) * 0.6), gira = (i % 2 ? 1 : -1) * (0.8 + hash(c.x, c.z + i) * 1.6), pts = Array.from({ length: 9 }, (_, k) => { const u = k / 8, a = a0 + gira * u, R = r * (0.93 + (1 - u) ** 3 * 0.45) + Math.sin(u * 9 + i) * 0.02; return new THREE.Vector3(O.x + c.x + Math.cos(a) * R, y0 + u * sube, O.z + c.z + Math.sin(a) * R); }); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.035 + 0.02 * (i % 3), 5), world.glow(i % 2 ? 0x3f3a28 : 0x35452a))); }
      } else if (kind === "rack") {
        // fila de cubas de cultivo: zócalo con mandos, vidrio con aros, líquido, espécimen, tapa con tubos (una sola cuba dejaba media cobertura invisible)
        const enX = w >= d, L = enX ? w : d, A = enX ? d : w, n = Math.max(1, Math.round(L / Math.max(1.15, A))), paso = L / n, r = Math.min(paso, A) * 0.42, zoc = Math.min(0.5, h * 0.22), tapa = Math.min(0.34, h * 0.14), alto = h - zoc - tapa;
        box(w, zoc * 0.78, d, c.x, y0 + zoc * 0.39, c.z, metal); box(w - 0.12, zoc * 0.22, d - 0.12, c.x, y0 + zoc * 0.89, c.z, oscuro, false);
        const cil = (r0: number, r1: number, l: number, x: number, y: number, z: number, m: THREE.Material, abierto = false, s = 14) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, l, s, 1, abierto), m); q.position.set(O.x + x, y, O.z + z); g.add(q); return q; };
        for (let i = 0; i < n; i++) {
          const u = -L / 2 + paso * (i + 0.5), x = c.x + (enX ? u : 0), z = c.z + (enX ? 0 : u), y1 = y0 + zoc, q = hash(x, z), lleno = alto * (0.72 + q * 0.18);
          cil(r * 1.06, r * 1.02, 0.1, x, y1 + 0.05, z, metal); cil(r * 1.02, r * 1.06, tapa * 0.5, x, top - tapa * 0.75, z, metal); cil(r * 0.92, r * 0.7, tapa * 0.5, x, top - tapa * 0.25, z, oscuro);
          cil(r * 0.94, r * 0.94, alto, x, y1 + alto / 2, z, glass, true); cil(r * 0.86, r * 0.86, lleno, x, y1 + lleno / 2, z, liquido, false); cil(r * 1.0, r * 1.0, 0.05, x, y1 + alto * 0.62, z, metal, true);
          for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; cil(0.022, 0.022, alto, x + Math.cos(a) * r * 0.99, y1 + alto / 2, z + Math.sin(a) * r * 0.99, metal, true, 6); }
          // masa de cultivo colgada de su varilla: lóbulos irregulares
          cil(0.018, 0.018, alto * 0.5, x, y1 + alto * 0.75, z, oscuro, true, 6);
          for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(bulto, tejido), tam = r * (0.4 - k * 0.04); b.scale.set(tam, tam * 1.35, tam * 0.85); b.rotation.set(q * 6 + k, k * 1.7, q * 3); b.position.set(O.x + x + Math.sin(k * 2.4 + q * 6) * r * 0.2, y1 + alto * (0.56 - k * 0.12), O.z + z + Math.cos(k * 2.4 + q * 6) * r * 0.2); g.add(b); }
          // mandos en el zócalo por los dos lados largos
          for (const s of [-1, 1]) { const v = (A / 2 + 0.012) * s, px = enX ? x : c.x + v, pz = enX ? c.z + v : z; box(enX ? 0.34 : 0.03, zoc * 0.42, enX ? 0.03 : 0.34, px, y0 + zoc * 0.42, pz, oscuro, false); box(enX ? 0.1 : 0.036, 0.035, enX ? 0.036 : 0.1, px + (enX ? 0.08 : 0), y0 + zoc * 0.5, pz + (enX ? 0 : 0.08), world.glow(i % 3 === 1 ? 0xe8a040 : 0x8fe0a8, 0.8), false); }
        }
        // colector que une las tapas
        if (n > 1) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, L - paso, 8), metal); t.rotation.set(enX ? 0 : Math.PI / 2, 0, enX ? Math.PI / 2 : 0); t.position.set(O.x + c.x, top - 0.02, O.z + c.z); g.add(t); }
      } else if (kind === "barrier") {
        // bancal de tierra con brotes
        box(w, h, d, c.x, y0 + h / 2, c.z, soilMat);
        for (let i = 0; i < 4; i++) for (const m of coverMeshes(sprout(i + 1, 0.42), 0)) { m.position.set(O.x + c.x - w / 2 + 0.3 + i * (w - 0.6) / 3, top - 0.02, O.z + c.z); g.add(m); }
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, metalC);
        box(w + 0.05, 0.05, d + 0.05, c.x, top - 0.025, c.z, metal, false); box(w + 0.07, 0.018, d + 0.07, c.x, top - 0.062, c.z, world.glow(0x7fd890, 0.6), false); // (canto metálico y una línea fina de luz: la tapa entera encendida parecía de plástico)
      } else {
        // mampara / bloque de laboratorio
        box(w - 0.06, h - 0.04, d - 0.06, c.x, y0 + h / 2 - 0.02, c.z, panel); box(w, 0.16, d, c.x, y0 + 0.08, c.z, oscuro, false); box(w + 0.02, 0.09, d + 0.02, c.x, top - 0.045, c.z, metal, false); box(w + 0.03, 0.018, d + 0.03, c.x, top - 0.12, c.z, world.glow(0x7fd890, 0.6), false);
        // montantes, paneles con rejilla y tiradores por las cuatro caras (antes, un bloque liso)
        for (const [enX, L, A] of [[true, w, d], [false, d, w]] as const) { const n = Math.max(1, Math.round(L / 1.25)); for (const s of [-1, 1]) {
          const pon = (u: number, y: number, a: number, b: number, f: number, m: THREE.Material) => box(enX ? a : f * 2, b, enX ? f * 2 : a, c.x + (enX ? u : (s * A) / 2 - s * 0.03), y0 + y, c.z + (enX ? (s * A) / 2 - s * 0.03 : u), m, false);
          for (let i = 0; i <= n; i++) pon(-L / 2 + 0.04 + (i * (L - 0.08)) / n, h / 2, 0.07, h - 0.1, 0.035, metal);
          for (let i = 0; i < n && h > 0.9; i++) { const u = -L / 2 + (L * (i + 0.5)) / n; if (i % 2) for (let k = 0; k < 4; k++) pon(u, h * 0.32 + k * 0.085, (L / n) * 0.55, 0.035, 0.03, oscuro); else { pon(u, h * 0.5, (L / n) * 0.78, 0.03, 0.022, oscuro); pon(u + (L / n) * 0.28, h * 0.62, 0.035, 0.22, 0.04, oscuro); } }
        } }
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