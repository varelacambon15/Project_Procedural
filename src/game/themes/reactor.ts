// Reactor: anillos alrededor de un núcleo, todo sobre el vacío. Blindajes de plomo, bancos de tuberías, válvulas y
// suelo de rejilla con rejilla emisiva debajo; anillos de contención girando y vapor. Elemento de firma: chorros de
// vapor periódicos que cortan el paso con aviso (empujan, no queman; no bloquean el único camino).
import { settings } from "../settings";
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { paintedTex as tex } from "../paintedtex";


const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

export function reactorKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: rejilla sobre el vacío (emisivo debajo), placa de conductos y explanada de aviso ---
  const grate = tex((g) => {
    g.fillStyle = "#15130f"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#ff5a1a"; for (let y = 8; y < 64; y += 22) g.fillRect(0, y, 64, 3); // rescoldo del vacío
    g.fillStyle = "rgba(255,180,90,0.55)"; for (let y = 9; y < 64; y += 22) g.fillRect(0, y, 64, 1);
    for (let y = 0; y < 64; y += 8) { g.fillStyle = "#34322c"; g.fillRect(0, y, 64, 3); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, y, 64, 1); }
    for (let x = 0; x < 64; x += 32) { g.fillStyle = "#3c3a34"; g.fillRect(x, 0, 3, 64); }
  });
  const plate = tex((g) => {
    g.fillStyle = "#2c2b28"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 220; i++) { const v = Math.random() > 0.5 ? 220 : 10; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // conductos empotrados con abrazaderas
    g.fillStyle = "#1b1a17"; g.fillRect(8, 0, 8, 64); g.fillRect(44, 0, 6, 64);
    g.fillStyle = "#4a463c"; for (let y = 4; y < 64; y += 16) { g.fillRect(6, y, 12, 3); g.fillRect(42, y, 10, 3); }
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
  });
  const apron = tex((g) => {
    g.fillStyle = "#3a3630"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 160; i++) { const v = Math.random() > 0.5 ? 200 : 10; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // franjas de aviso amarillo/negro
    // (una banda gastada por losa: a losa completa, la sala entera era un aviso y no se leía nada encima)
    g.save(); g.beginPath(); g.rect(0, 44, 64, 14); g.clip(); g.fillStyle = "#1c1a16"; g.fillRect(0, 44, 64, 14); for (let x = -16; x < 72; x += 16) { g.fillStyle = "#a8882e"; g.beginPath(); g.moveTo(x, 58); g.lineTo(x + 8, 58); g.lineTo(x + 16, 44); g.lineTo(x + 8, 44); g.closePath(); g.fill(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(48,45,40,${0.3 + Math.random() * 0.5})`; g.fillRect(Math.floor(Math.random() * 64), 44 + Math.floor(Math.random() * 14), 1 + Math.floor(Math.random() * 4), 1); } g.restore();
    g.fillStyle = "rgba(255,255,255,0.07)"; for (let y = 8; y < 42; y += 8) for (let x = (y / 8 % 2) * 4 + 4; x < 62; x += 8) g.fillRect(x, y, 3, 1); // (chapa antideslizante)
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3);
  });
  // --- paredes: blindaje de plomo, banco de tuberías y costillas de contención ---
  const shield = tex((g) => {
    g.fillStyle = "#33322e"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 200; i++) { const v = Math.random() > 0.5 ? 210 : 0; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // escotilla circular con pernos
    g.fillStyle = "#23221e"; g.beginPath(); g.arc(32, 32, 17, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#4a4840"; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 17, 0, Math.PI * 2); g.stroke();
    for (let a = 0; a < 8; a++) { g.fillStyle = "#565248"; g.fillRect(32 + Math.cos(a * Math.PI / 4) * 19 - 1.5, 32 + Math.sin(a * Math.PI / 4) * 19 - 1.5, 3, 3); }
    g.fillStyle = "#d8b234"; g.fillRect(27, 20, 10, 3); // mirilla de aviso
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
  });
  const pipes = tex((g) => {
    g.fillStyle = "#1b1a17"; g.fillRect(0, 0, 64, 64);
    // tres tubos verticales con brillo y abrazaderas en diagonal (no rejillas horizontales)
    for (let x = 5; x < 64; x += 20) {
      g.fillStyle = "#3d3a32"; g.fillRect(x, 0, 11, 64);
      g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 2, 0, 2, 64);
      g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(x + 9, 0, 2, 64);
      for (const y of [9, 39]) {
        g.strokeStyle = "#565248"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 1, y); g.lineTo(x + 12, y + 9); g.stroke();
        g.fillStyle = "#141310"; g.fillRect(x + 1, y + 1, 9, 6);
        g.fillStyle = "#d8b234"; g.fillRect(x + 1, y + 4, 9, 2); // brida de aviso
      }
    }
    // bandeja de cables por delante, abajo
    g.fillStyle = "#23221e"; g.fillRect(0, 54, 64, 10);
    g.fillStyle = "#0e0d0b"; for (let x = 2; x < 64; x += 6) g.fillRect(x, 56, 3, 6);
  });
  const ribs = tex((g) => {
    g.fillStyle = "#2b2a26"; g.fillRect(0, 0, 64, 64);
    // costillas curvas sombreadas y ventana de inspección enrejada
    for (let x = 0; x < 64; x += 16) {
      g.fillStyle = "#1a1916"; g.fillRect(x, 0, 6, 64);
      g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(x + 6, 0, 2, 64);
      g.fillStyle = "#3a3833"; g.fillRect(x + 9, 0, 4, 64);
    }
    g.fillStyle = "#0e0d0b"; g.fillRect(20, 40, 24, 16);
    g.strokeStyle = "rgba(200,200,190,0.25)"; g.lineWidth = 1;
    for (let x = 20; x < 44; x += 3) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 56); g.stroke(); }
    for (let x = 0; x < 64; x += 16) { g.fillStyle = x % 32 ? "#d8b234" : "#141310"; g.fillRect(x, 58, 16, 4); }
  });
  const wallTex = [shield, pipes, ribs];
  const ceilTex = tex((g) => {
    g.fillStyle = "#171613"; g.fillRect(0, 0, 64, 64);
    // cúpula de contención: anillos concéntricos y costillas radiales
    g.strokeStyle = "rgba(200,190,170,0.16)"; g.lineWidth = 1.5;
    for (let r = 8; r < 40; r += 8) { g.beginPath(); g.arc(32, 32, r, 0, Math.PI * 2); g.stroke(); }
    for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a * Math.PI / 4) * 34, 32 + Math.sin(a * Math.PI / 4) * 34); g.stroke(); }
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(30, 0, 4, 64);
  });
  const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3832, roughness: 0.8, metalness: 0.45 });
  const lead = new THREE.MeshStandardMaterial({ color: 0x4a4842, roughness: 0.65, metalness: 0.55 });
  const jet = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, transparent: true, opacity: 0.28, roughness: 1, depthWrite: false });

  return {
    id: "reactor",
    heightScale: 1.25,
    wallModule: 2.6,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 3.8,
    tint: 0xffd6a8,
    background: 0x0a0806,
    fog: { color: 0x14100a, density: 0.009 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? plate : v === 2 ? apron : grate).clone();
        t.repeat.set(Math.max(1, Math.round(w / 2.2)), Math.max(1, Math.round(d / 2.2))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 1 ? 0.5 : 0.85, metalness: v === 1 ? 0.5 : 0.3 });
        if (v === 0) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = 0.35; }
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / (v === 1 ? 2.6 : 3.2))), Math.max(1, Math.round(h / 3))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0.4 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Tuberías gruesas en horizontal, bandeja de cables y abrazaderas de anillo: silueta de sala de máquinas.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.34;
      const pipeY1 = 1.12, pipeY2 = Math.min(s.h - 0.9, 2.4);
      for (const [y, r] of [[pipeY1, 0.2], [pipeY2, 0.16]] as const) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, s.len, 8), iron);
        m.rotation.z = Math.PI / 2;
        if (!s.alongX) m.rotation.y = Math.PI / 2;
        m.position.set(world.O.x + (s.alongX ? s.x : inner), y, world.O.z + (s.alongX ? inner : s.z));
        m.userData.noMerge = true; world.g.add(m);
      }
      for (let t = -s.len / 2 + 1.3; t < s.len / 2 - 0.6; t += 2.6) {
        if (s.alongX) box(0.3, 0.5, 0.5, s.x + t, pipeY1, inner, lead, false);
        else box(0.5, 0.5, 0.3, inner, pipeY1, s.z + t, lead, false);
      }
      // zócalo de chapa y franja de aviso
      if (s.alongX) { box(s.len, 0.42, 0.16, s.x, 0.21, s.fixed + s.inward * 0.08, world.glow(0x1e1d19), false); box(s.len, 0.1, 0.06, s.x, 0.5, s.fixed + s.inward * 0.14, world.glow(0xd8b234, 0.5), false); }
      else { box(0.16, 0.42, s.len, s.fixed + s.inward * 0.08, 0.21, s.z, world.glow(0x1e1d19), false); box(0.06, 0.1, s.len, s.fixed + s.inward * 0.14, 0.5, s.z, world.glow(0xd8b234, 0.5), false); }
      // anillos de contención clavados en la pared
      for (let t = -s.len / 2 + 2; t < s.len / 2 - 1; t += 5.2) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), world.glow(0x5a564c));
        ring.position.set(world.O.x + (s.alongX ? s.x + t : s.fixed + s.inward * 0.2), Math.min(s.h - 0.7, 2.9), world.O.z + (s.alongX ? s.fixed + s.inward * 0.2 : s.z + t));
        ring.rotation.y = s.alongX ? 0 : Math.PI / 2;
        ring.userData.noMerge = true; world.g.add(ring);
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // Compuerta estanca: marco de plomo y volante de cierre a un lado.
      const { box } = world;
      const h = Math.min(d.h, 3.5), half = d.width / 2 + 0.32;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.14);
        if (d.alongX) box(0.55, h, 0.42, x, y, z, lead); else box(0.42, h, 0.55, x, y, z, lead);
        const [x2, y2, z2] = at(s * half, 0.4, 0.28);
        if (d.alongX) box(0.58, 0.24, 0.1, x2, y2, z2, world.glow(0xd8b234, 0.5)); else box(0.1, 0.24, 0.58, x2, y2, z2, world.glow(0xd8b234, 0.5));
      }
      const [lx, ly, lz] = at(0, h + 0.22, 0.14);
      if (d.alongX) { box(d.width + 1.3, 0.42, 0.5, lx, ly, lz, lead, false); box(d.width + 1.2, 0.08, 0.52, lx, ly - 0.26, lz, world.glow(0xff7a3a, 0.5), false); }
      else { box(0.5, 0.42, d.width + 1.3, lx, ly, lz, lead, false); box(0.52, 0.08, d.width + 1.2, lx, ly - 0.26, lz, world.glow(0xff7a3a, 0.5), false); }
      const [wx, wy, wz] = at(half + 0.5, 1.5, 0.3);
      const valve = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 6, 16), world.glow(0x8a8578));
      valve.position.set(world.O.x + wx, wy, world.O.z + wz); valve.userData.noMerge = true; world.g.add(valve);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Anillo de pasarela alrededor de la sala (sobre el vacío), costillas de cúpula y foso emisivo en el borde.
      const { box, O, g } = world, { cx, cz, w, d } = room;
      // foso: franja oscura con vapor tenue en el borde interior del suelo
      for (const [sx, sz, bw, bd] of [[0, 1, w, 1.4], [0, -1, w, 1.4], [1, 0, 1.4, d], [-1, 0, 1.4, d]] as const) {
        const px = cx + sx * (w / 2 - 0.7), pz = cz + sz * (d / 2 - 0.7);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.6, bd - 0.6), world.glow(0xff5a1a, 0.55));
        p.rotation.x = -Math.PI / 2; p.position.set(O.x + px, 0.045, O.z + pz); p.userData.noMerge = true; g.add(p);
      }
      // pasarela elevada perimetral (barandilla; sin colisión, es decorado de altura)
      const cy = Math.min(h - 1.1, 5.4);
      for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        if (sx) { box(0.9, 0.14, d - 3, cx + sx * (w / 2 - 0.9), cy, cz, lead, false); for (let t = -d / 2 + 2; t < d / 2 - 1; t += 2.4) box(0.06, 0.85, 0.06, cx + sx * (w / 2 - 0.45), cy + 0.45, cz + t, iron, false); box(0.06, 0.06, d - 3, cx + sx * (w / 2 - 0.45), cy + 0.9, cz, iron, false); }
        else { box(w - 3, 0.14, 0.9, cx, cy, cz + sz * (d / 2 - 0.9), lead, false); for (let t = -w / 2 + 2; t < w / 2 - 1; t += 2.4) box(0.06, 0.85, 0.06, cx + t, cy + 0.45, cz + sz * (d / 2 - 0.45), iron, false); box(w - 3, 0.06, 0.06, cx, cy + 0.9, cz + sz * (d / 2 - 0.45), iron, false); }
      }
      // costillas de la cúpula
      for (let x = cx - w / 2 + 3; x <= cx + w / 2 - 1; x += 6.5) box(0.5, 0.9, d - 2, x, h - 0.55, cz, iron, false);
      void g;
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], h: number) {
      // Núcleo del reactor: cilindro con anillos de contención girando en distintos ejes, sobre pedestal abierto.
      if (room.w < 18 || room.d < 18) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 7), bz = cz + sz * (d / 2 - 7);
      const top = Math.min(h - 1.4, 8.5);
      // pedestal y columna
      world.box(4.4, 0.5, 4.4, bx, 0.25, bz, lead, true);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, top - 0.5, 14), world.glow(0x3a3630));
      col.position.set(O.x + bx, 0.5 + (top - 0.5) / 2, O.z + bz); col.userData.noMerge = true; g.add(col);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, top - 0.9, 10), world.glow(0xff7a3a, 1.0));
      core.position.copy(col.position); core.userData.noMerge = true; g.add(core);
      // anillos girando
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.55 + i * 0.12, 0.07, 6, 28), world.glow(i % 2 ? 0xffb060 : 0x8a8578, i % 2 ? 0.9 : 0.5));
        r.position.set(O.x + bx, 1.2 + (i * (top - 2)) / 5.4, O.z + bz);
        r.rotation.set(Math.PI / 2 + (i % 3 - 1) * 0.18, 0, 0);
        r.userData.noMerge = true; g.add(r); rings.push(r);
      }
      world.tick((t) => {
        rings.forEach((r, i) => { r.rotation.z = t * (0.35 + i * 0.07) * (i % 2 ? 1 : -1); r.rotation.x = Math.PI / 2 + Math.sin(t * 0.6 + i) * 0.12; });
        core.scale.x = core.scale.z = 1 + Math.sin(t * 1.8) * 0.06;
      });
      // piloto de aviso en la base
      world.lamp?.("beacon", { body: "yellow", low: settings.quality === "low" }, bx, 0.52, bz + 2.3, 0, { tint: 0xffb040, room: room.i }, -Math.PI / 2);
      void h;
    },
    cover(world: ThemeWorld, c, y0) {
      const { box } = world;
      const h = c.h, w = c.w, d = c.d, top = y0 + h, kind = c.kind ?? "crate";
      const dark = world.glow(0x2a2925), steel = world.glow(0x45423a), warn = world.glow(0xd8b234, 0.5), glowEdge = world.glow(0xff7a3a, 0.55);
      if (kind === "crate") {
        // bidón / caja de residuos con aros
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        for (let y = y0 + 0.25; y < top - 0.05; y += 0.42) box(w + 0.04, 0.07, d + 0.04, c.x, y, c.z, steel, false);
        box(w + 0.05, 0.12, d + 0.05, c.x, top - 0.06, c.z, warn, false);
      } else if (kind === "pillar") {
        // columna de criatura (tubería vertical con bridas)
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        for (let y = y0 + 0.6; y < top - 0.2; y += 1.1) box(w + 0.18, 0.16, d + 0.18, c.x, y, c.z, dark, false);
      } else if (kind === "barrier") {
        // blindaje de plomo con franja de aviso
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.05, 0.14, d + 0.05, c.x, top - 0.3, c.z, warn, false);
        box(w * 0.5, 0.2, 0.05, c.x, y0 + h * 0.55, c.z + d / 2, dark, false);
      } else if (kind === "rack") {
        // colector de válvulas: cilindro y volantes
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 10), steel);
        m.position.set(world.O.x + c.x, y0 + h / 2, world.O.z + c.z); world.g.add(m);
        for (let y = y0 + 0.5; y < top; y += 0.9) box(w * 0.7, 0.08, d * 0.7, c.x, y, c.z, glowEdge, false);
      } else if (kind === "platform" || kind === "step") {
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.02, c.z, glowEdge, false);
      } else if (kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.06, 0.08, d + 0.06, c.x, y0 + h - 0.04, c.z, glowEdge, false);
      } else if (kind === "wall" || kind === "notch") {
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.05, 0.16, d + 0.05, c.x, 1.1, c.z, warn, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        box(w + 0.04, 0.1, d + 0.04, c.x, top + 0.02, c.z, steel, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], _hazard) {
      // Chorros de vapor periódicos: primero se enciende el aviso (anillo en el suelo) y luego sale el chorro, que
      // empuja al que esté delante. No se registra como quemadura permanente.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 18 || room.d < 18) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const spots: [number, number][] = [
        [cx - w * 0.32, cz + d * 0.2], [cx + w * 0.32, cz - d * 0.2],
      ];
      let n = 0;
      for (const [px, pz] of spots) {
        let nearDoor = false;
        for (const sd of doors) {
          const dx = sd === "e" ? cx + w / 2 : sd === "w" ? cx - w / 2 : cx;
          const dz = sd === "n" ? cz + d / 2 : sd === "s" ? cz - d / 2 : cz;
          if (Math.hypot(dx - px, dz - pz) < 8) nearDoor = true;
        }
        if (nearDoor) continue;
        const ph = hash(px, pz) * 4;
        // boquilla en el suelo
        world.box(1.5, 0.5, 1.5, px, 0.25, pz, world.glow(0x3a3730), true);
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.35, 12), world.glow(0x565248));
        collar.position.set(O.x + px, 0.68, O.z + pz); collar.userData.noMerge = true; g.add(collar);
        // anillo de aviso en el suelo
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.08, 6, 28), world.glow(0xffc050, 0.8));
        ring.rotation.x = Math.PI / 2; ring.position.set(O.x + px, 0.06, O.z + pz); ring.userData.noMerge = true; g.add(ring);
        // chorro vertical de vapor
        const jetMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.85, 7.5, 12, 1, true), jet);
        jetMesh.position.set(O.x + px, 0.9, O.z + pz); jetMesh.scale.y = 0.001; jetMesh.userData.noMerge = true; g.add(jetMesh);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), jet);
        cap.position.copy(jetMesh.position); cap.scale.setScalar(0.001); cap.userData.noMerge = true; g.add(cap);
        const period = 7, warn = 2.3, blow = 1.5;
        world.tick((t) => {
          const ph2 = (t + ph) % period;
          const warning = ph2 < warn;
          const active = ph2 >= warn && ph2 < warn + blow;
          ring.scale.setScalar(warning ? 0.9 + (ph2 / warn) * 0.35 : 0.9);
          ring.visible = warning || active;
          const k = active ? Math.sin(((ph2 - warn) / blow) * Math.PI) : 0;
          jetMesh.scale.y = Math.max(0.001, k);
          jetMesh.position.y = 0.9 + (7.5 * k) / 2;
          cap.scale.setScalar(Math.max(0.001, k * 0.9));
          // no destello: la opacidad del chorro se queda baja y fija
          if (active) {
            const p = world.player();
            const dx = p.x - (O.x + px), dz = p.z - (O.z + pz);
            const dist = Math.hypot(dx, dz);
            if (dist < 2.3 && p.y < 8) {
              const L = dist || 1;
              world.launch(4.5, (dx / L) * 8, (dz / L) * 8);
            }
          }
        });
        if (++n >= 2) break;
      }
    },
  };
}
