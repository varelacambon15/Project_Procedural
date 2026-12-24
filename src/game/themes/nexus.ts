// Nexo: plataformas sueltas sobre el vacío, con marcos de alambre y flujos de datos. Sin techo macizo (se ve el vacío),
// petos de luz, cubos de datos flotando y girando. Elemento de firma: puertas/puentes de luz que suben y bajan en
// turnos (siempre queda un hueco abierto; avisan antes de moverse).
import { SKIES } from "../sky";
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { paintedTex as tex } from "../paintedtex";


const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

/** Trama de las puertas de luz: malla de celdas con marco encendido, en lugar de un paño liso. */
let gateT: THREE.Texture | null = null;
function gateTex(): THREE.Texture {
  return (gateT ??= tex((g) => {
    g.fillStyle = "#1c1c1c"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#4a4a4a"; for (let y = 2; y < 64; y += 4) g.fillRect(0, y, 64, 1);
    g.fillStyle = "#7a7a7a"; for (let k = 8; k < 64; k += 8) { g.fillRect(k, 0, 1, 64); g.fillRect(0, k, 64, 1); } for (let i = 0; i < 14; i++) { g.fillStyle = i % 3 ? "#5c5c5c" : "#c8c8c8"; g.fillRect(((i * 37) % 8) * 8 + 1, ((i * 23) % 8) * 8 + 1, 7, 7); }
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2); g.fillRect(0, 0, 1, 64); g.fillRect(63, 0, 1, 64);
  }));
}

export function nexusKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: plataforma de cuadrícula, flujo de datos y losas sueltas ---
  const grid = tex((g) => {
    g.fillStyle = "#04080d"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#1c5a68"; g.lineWidth = 1;
    for (let x = 0; x <= 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
    for (let y = 0; y <= 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    // celdas encendidas sueltas
    for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) if (hash(x, y) > 0.72) { g.fillStyle = "rgba(90,230,210,0.22)"; g.fillRect(x + 8, y + 8, 6, 6); }
    g.fillStyle = "#2a8a92"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);
  });
  const traces = tex((g) => {
    g.fillStyle = "#050a10"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#2a8a92"; g.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const y = 6 + i * 10; g.beginPath(); g.moveTo(0, y); g.lineTo(8 + (i % 3) * 12, y); g.lineTo(8 + (i % 3) * 12, y + 5); g.lineTo(64, y + 5); g.stroke();
      g.fillStyle = i % 2 ? "#8affd0" : "#4ad8ff"; g.fillRect(8 + (i % 3) * 12 - 1, y + 3, 3, 3);
    }
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
  });
  const slabs = tex((g) => {
    g.fillStyle = "#070c12"; g.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      g.fillStyle = hash(col * 9, row * 7) > 0.5 ? "#16222a" : "#101a20";
      g.fillRect(col * 32 + 3, row * 32 + 3, 26, 26);
      g.fillStyle = "rgba(140,240,230,0.35)"; g.fillRect(col * 32 + 3, row * 32 + 3, 26, 1); g.fillRect(col * 32 + 3, row * 32 + 3, 1, 26);
    }
  });
  // --- paredes: marco holográfico, retícula de datos y trazas de circuito ---
  const frame = tex((g) => {
    g.fillStyle = "#060b14"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(120,235,220,0.55)"; g.lineWidth = 2;
    g.strokeRect(5, 7, 54, 50);
    g.strokeStyle = "rgba(120,235,220,0.18)"; g.lineWidth = 1; g.strokeRect(10, 12, 44, 40);
    g.fillStyle = "rgba(120,235,220,0.30)"; g.fillRect(9, 20, 20, 2); g.fillRect(9, 30, 34, 1); g.fillRect(9, 38, 26, 1);
    g.fillStyle = "rgba(200,255,240,0.65)"; g.fillRect(52, 10, 3, 3); g.fillRect(52, 48, 3, 3);
  });
  const lattice = tex((g) => {
    g.fillStyle = "#050910"; g.fillRect(0, 0, 64, 64);
    for (let y = 4; y < 60; y += 7) for (let x = 4; x < 60; x += 7) {
      const v = hash(x, y);
      g.fillStyle = v > 0.74 ? "rgba(140,255,235,0.80)" : v > 0.4 ? "rgba(60,170,180,0.55)" : "rgba(30,70,85,0.55)";
      g.fillRect(x + 1, y + 1, 3, 3);
    }
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3);
  });
  const circuit = tex((g) => {
    g.fillStyle = "#080d14"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "#2a6a7a"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 12); g.lineTo(22, 12); g.lineTo(22, 30); g.lineTo(50, 30); g.lineTo(50, 50); g.lineTo(64, 50); g.stroke();
    g.beginPath(); g.moveTo(14, 64); g.lineTo(14, 46); g.lineTo(40, 46); g.lineTo(40, 22); g.lineTo(64, 22); g.stroke();
    g.fillStyle = "#8affd0"; g.fillRect(20, 10, 4, 4); g.fillRect(48, 28, 4, 4); g.fillRect(38, 44, 4, 4);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, 1, 64); g.fillRect(63, 0, 1, 64);
  });
  const wallTex = [frame, lattice, circuit];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x03060b, roughness: 1 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x2f5a62, roughness: 0.4, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b141b, roughness: 0.6, metalness: 0.4 });

  return {
    id: "nexus",
    heightScale: 1.0,
    wallModule: 6,
    wallVariants: 3,
    floorVariants: 3,
    openSky: true,
    parapet: 1.25,
    corridorH: 2.6,
    tint: 0xc8fff0,
    background: 0x0b3a44,
    sky: SKIES.nexus,
    fog: { color: 0x0b3a44, density: 0.013 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? traces : v === 2 ? slabs : grid).clone();
        t.repeat.set(Math.max(1, Math.round(w / 2.6)), Math.max(1, Math.round(d / 2.6))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.55 });
        m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = 0.5;
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / 6)), Math.max(1, Math.round(h / 1.6))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.4 });
        if (v === 0) { m.transparent = true; m.opacity = 0.85; m.depthWrite = false; } // marco holográfico: se ve el vacío detrás
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Barandilla de luz con postes escasos y marco flotante por encima: no hay muro macizo, hay borde de plataforma.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.1;
      if (s.alongX) {
        box(s.len, 0.07, 0.07, s.x, s.h, s.fixed, rail, false);
        box(s.len, 0.05, 0.05, s.x, s.h * 0.55, s.fixed, world.glow(0x4ad8ff, 0.45), false);
        for (let t = -s.len / 2 + 2; t < s.len / 2 - 0.5; t += 6) box(0.09, s.h, 0.09, s.x + t, s.h / 2, s.fixed, rail, false);
      } else {
        box(0.07, 0.07, s.len, s.fixed, s.h, s.z, rail, false);
        box(0.05, 0.05, s.len, s.fixed, s.h * 0.55, s.z, world.glow(0x4ad8ff, 0.45), false);
        for (let t = -s.len / 2 + 2; t < s.len / 2 - 0.5; t += 6) box(0.09, s.h, 0.09, s.fixed, s.h / 2, s.z + t, rail, false);
      }
      // marcos de alambre flotando por encima del borde (geometría de ciberespacio)
      for (let t = -s.len / 2 + 3; t < s.len / 2 - 1.5; t += 12) {
        const fx = s.alongX ? s.x + t : inner, fz = s.alongX ? inner : s.z + t;
        const hgt = 2.4 + hash(t, s.variant) * 2.4;
        if (s.alongX) { box(4.2, 0.07, 0.07, fx, s.h + hgt, fz, world.glow(0x4ad8ff, 0.5), false); box(0.07, hgt, 0.07, fx - 2.1, s.h + hgt / 2, fz, rail, false); box(0.07, hgt, 0.07, fx + 2.1, s.h + hgt / 2, fz, rail, false); }
        else { box(0.07, 0.07, 4.2, fx, s.h + hgt, fz, world.glow(0x4ad8ff, 0.5), false); box(0.07, hgt, 0.07, fx, s.h + hgt / 2, fz - 2.1, rail, false); box(0.07, hgt, 0.07, fx, s.h + hgt / 2, fz + 2.1, rail, false); }
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // Portal de luz: dos montantes finos y un dintel que no llega a cerrar (marco flotante).
      const { box } = world;
      const h = Math.min(d.h, 3.2), half = d.width / 2 + 0.3;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.1);
        if (d.alongX) box(0.16, h, 0.16, x, y, z, rail); else box(0.16, h, 0.16, x, y, z, rail);
        const [x2, y2, z2] = at(s * half, 0.25, 0.16);
        if (d.alongX) box(0.22, 0.5, 0.22, x2, y2, z2, world.glow(0x4ad8ff, 0.7)); else box(0.22, 0.5, 0.22, x2, y2, z2, world.glow(0x4ad8ff, 0.7));
      }
      const [lx, ly, lz] = at(0, h + 0.2, 0.1);
      if (d.alongX) box(d.width + 0.9, 0.14, 0.14, lx, ly, lz, world.glow(0x4ad8ff, 0.8), false); else box(0.14, 0.14, d.width + 0.9, lx, ly, lz, world.glow(0x4ad8ff, 0.8), false);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Cubos de datos flotando y girando, y flujos de datos que suben por los bordes de la plataforma.
      const { O, g } = world, { cx, cz, w, d } = room;
      const cubes: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i++) {
        const a = hash(i * 7, room.i) * Math.PI * 2, rr = 0.2 + hash(i, room.i * 3) * 0.28;
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.6 + hash(i, 2) * 0.9, 0.6 + hash(i, 5) * 0.9, 0.6 + hash(i, 8) * 0.9), world.glow(i % 3 ? 0x2a6a7a : 0x8affd0, 0.5));
        s.position.set(O.x + cx + Math.cos(a) * w * rr, 2.2 + hash(i, 9) * Math.min(4.5, h - 2), O.z + cz + Math.sin(a) * d * rr);
        s.userData.noMerge = true; g.add(s); cubes.push(s);
      }
      // flujos verticales (columnas de segmentos que suben)
      const streams: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const side = i % 4, t = (hash(i, room.i) - 0.5) * 0.7;
        const x = side === 0 ? cx + w * 0.42 : side === 1 ? cx - w * 0.42 : cx + t * w;
        const z = side === 2 ? cz + d * 0.42 : side === 3 ? cz - d * 0.42 : cz + t * d;
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), world.glow(0x4ad8ff, 0.7));
        st.position.set(O.x + x, 1.1, O.z + z); st.userData.noMerge = true; g.add(st); streams.push(st);
      }
      world.tick((t) => {
        cubes.forEach((c, i) => { c.rotation.set(t * (0.2 + i * 0.03), t * (0.3 + i * 0.04), 0); c.position.y += Math.sin(t * 0.7 + i) * 0.002; });
        streams.forEach((s, i) => { s.position.y = 0.9 + ((t * 0.7 + i * 0.6) % 1) * Math.min(5, h - 1); s.visible = (t * 0.7 + i * 0.6) % 1 < 0.9; });
      });
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], h: number) {
      // Poliedro que gira con anillos y planos flotantes: la firma visual del nexo, visible desde la puerta.
      if (room.w < 17 || room.d < 17) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 6), bz = cz + sz * (d / 2 - 6), by = Math.min(h - 2, 4.2);
      const poly = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), new THREE.MeshStandardMaterial({ color: 0x0d2a33, emissive: 0x4ad8ff, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.6, flatShading: true }));
      poly.position.set(O.x + bx, by, O.z + bz); poly.userData.noMerge = true; g.add(poly);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.05, 6, 34), world.glow(0x8affd0, 0.8));
      ring.position.copy(poly.position); ring.userData.noMerge = true; g.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.04, 6, 34), world.glow(0x4ad8ff, 0.6));
      ring2.position.copy(poly.position); ring2.rotation.x = 1.1; ring2.userData.noMerge = true; g.add(ring2);
      // planos flotantes alrededor
      const planes: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x8affd0 : 0x4ad8ff, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
        p.position.set(O.x + bx, by, O.z + bz); p.userData.noMerge = true; g.add(p); planes.push(p);
      }
      world.tick((t) => {
        poly.rotation.set(t * 0.32, t * 0.5, 0);
        ring.rotation.y = t * 0.6; ring.rotation.x = Math.PI / 2 + Math.sin(t * 0.5) * 0.25;
        ring2.rotation.z = t * 0.4;
        planes.forEach((p, i) => {
          const a = t * 0.25 + (i * Math.PI * 2) / 5;
          p.position.set(O.x + bx + Math.cos(a) * 3.1, by + Math.sin(t * 0.8 + i) * 0.4, O.z + bz + Math.sin(a) * 3.1);
          p.lookAt(O.x + bx, by, O.z + bz);
        });
      });
      // atril de llegada
      world.box(1.6, 0.14, 1.6, bx, 0.07, bz, dark, false);
    },
    cover(world: ThemeWorld, c, y0) {
      const { box } = world;
      const h = c.h, w = c.w, d = c.d, top = y0 + h, kind = c.kind ?? "crate";
      const shell = world.glow(0x0e2028), edge = world.glow(0x4ad8ff, 0.7), hot = world.glow(0x8affd0, 0.8);
      if (kind === "crate") {
        // cubo de datos: caja flotante con aristas encendidas (flota un palmo)
        const fl = 0.28;
        box(w * 0.86, h - fl, d * 0.86, c.x, y0 + fl + (h - fl) / 2, c.z, shell);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(0.06, h - fl, 0.06, c.x + sx * w * 0.43, y0 + fl + (h - fl) / 2, c.z + sz * d * 0.43, edge, false);
        box(w * 0.88, 0.06, d * 0.88, c.x, top, c.z, edge, false);
      } else if (kind === "pillar") {
        // torre de datos: pilar calado con anillos
        box(w * 0.5, h, d * 0.5, c.x, y0 + h / 2, c.z, shell);
        for (let y = y0 + 0.4; y < top; y += 0.8) box(w, 0.06, d, c.x, y, c.z, edge, false);
      } else if (kind === "barrier") {
        // panel flotante traslúcido
        const m = new THREE.MeshStandardMaterial({ color: 0x0d2a33, emissive: 0x2a8a92, emissiveIntensity: 0.5, transparent: true, opacity: 0.55, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false });
        box(w, h, 0.12, c.x, y0 + h / 2, c.z, m);
        box(w, 0.06, 0.16, c.x, top, c.z, edge, false);
      } else if (kind === "rack") {
        // fragmento de servidor flotante
        box(w, h * 0.8, d, c.x, y0 + 0.2 + h * 0.4, c.z, shell);
        box(w + 0.03, 0.05, d + 0.03, c.x, y0 + h * 0.8, c.z, hot, false);
      } else if (kind === "platform" || kind === "step") {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.02, c.z, edge, false);
      } else if (kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.06, 0.07, d + 0.06, c.x, y0 + h - 0.03, c.z, hot, false);
      } else if (kind === "wall" || kind === "notch") {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.05, 0.1, d + 0.05, c.x, 1.1, c.z, edge, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.04, 0.08, d + 0.04, c.x, top + 0.02, c.z, edge, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], _hazard) {
      // Puertas de luz: una fila de paneles que suben y bajan en turnos. Siempre hay huecos abiertos y avisan con el
      // borde encendido antes de moverse; atraviesan la sala por un lado, no la puerta.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 20 || room.d < 20) return;
      const { cx, cz, w, d } = room;
      const alongX = w >= d;              // la fila cruza la sala en el eje corto
      const L = (alongX ? w : d) * 0.7, off = (alongX ? d : w) * 0.16;
      const cols = [0x4ad8ff, 0x8affd0];
      const n = 3, seg = L / n;
      let built = 0;
      for (let i = 0; i < n; i++) {
        const a = -L / 2 + seg * (i + 0.5);
        const px = alongX ? cx + a : cx + off, pz = alongX ? cz + off : cz + a;
        // (si ya hay atrezo en ese punto, no se pone la puerta)
        if (room.covers.some((c) => Math.abs(c.x - px) < c.w / 2 + 2.4 && Math.abs(c.z - pz) < c.d / 2 + 2.4)) continue;
        built++;
        const ph = hash(px, pz) * 2;
        const pw = alongX ? seg - 1.4 : 0.36, pd = alongX ? 0.36 : seg - 1.4;
        const gateMat = new THREE.MeshStandardMaterial({ color: 0x0a1c22, emissive: cols[i % 2], emissiveMap: gateTex(), emissiveIntensity: 0.55, transparent: true, opacity: 0.72, roughness: 0.3, depthWrite: false, side: THREE.DoubleSide });
        const gate = world.solid(pw, 2.5, pd, px, 1.35, pz, gateMat);
        // montantes del marco (fuera del paso)
        if (alongX) for (const s of [-1, 1]) world.box(0.14, 3.6, 0.8, px + s * (seg / 2 - 0.5), 1.8, pz, world.glow(0x2f5a62), false);
        else for (const s of [-1, 1]) world.box(0.8, 3.6, 0.14, px, 1.8, pz + s * (seg / 2 - 0.5), world.glow(0x2f5a62), false);
        // borde de aviso en el suelo
        const warn = world.glow(cols[i % 2], 0.3);
        if (alongX) world.box(pw + 1.2, 0.04, 0.5, px, 0.03, pz - 0.5, warn, false);
        else world.box(0.5, 0.04, pd + 1.2, px - 0.5, 0.03, pz, warn, false);
        let y = 1.35;
        world.tick((t, dt) => {
          // turnos: cada puerta sube 4 s y baja 4 s; los desfases reparten los huecos
          const cyc = ((t + ph) / 4) % 2;
          const target = cyc < 1 ? 1.35 : -2.4;
          y += (target - y) * Math.min(1, dt * 3.2);
          gate.mesh.position.y = y;
          gate.box.min.y = y - 1.25; gate.box.max.y = y + 1.25;
          gateMat.emissiveIntensity = cyc < 0.18 || (cyc > 1 && cyc < 1.18) ? 1.0 : 0.55;
        });
      }
      void doors;
    },
  };
}
