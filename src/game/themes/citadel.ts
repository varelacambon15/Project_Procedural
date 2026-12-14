// Ciudadela: una sola ascensión monumental. Metal negro-azulado en ángulos inclinados, contrafuertes enormes, naves
// altísimas que se pierden en bruma, vagonetas colgantes y pistones. Elemento de firma: ascensor de energía a una
// pasarela alta (con aviso), que no corta el paso por el suelo.
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";

function tex(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 64, h = 64) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

export function citadelKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: placa pulida con conducto, losa monumental con desagüe y pasarela atornillada ---
  const polished = tex((g) => {
    g.fillStyle = "#11151c"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 120; i++) { const v = Math.random() > 0.5 ? 220 : 0; g.fillStyle = `rgba(${v},${v},${v},0.04)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // juntas largas y conducto de energía empotrado
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 31, 64, 1); g.fillRect(0, 0, 1, 64);
    g.fillStyle = "#0b0f15"; g.fillRect(0, 40, 64, 6);
    g.fillStyle = "rgba(120,200,255,0.55)"; g.fillRect(0, 42, 64, 1);
    g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(0, 2, 64, 1);
  });
  const flag = tex((g) => {
    g.fillStyle = "#1a1d22"; g.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
      const v = 16 + Math.floor(hash(col, row) * 12);
      g.fillStyle = `rgb(${v},${v + 3},${v + 6})`; g.fillRect(col * 21 + 1, row * 16 + 1, 19, 14);
    }
    g.fillStyle = "rgba(0,0,0,0.55)"; for (let y = 15; y < 64; y += 16) g.fillRect(0, y, 64, 2);
    g.fillStyle = "rgba(120,200,255,0.25)"; g.fillRect(30, 0, 2, 64); // canaleta central
  });
  const walk = tex((g) => {
    g.fillStyle = "#232830"; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(x, 0, 1, 64); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(x + 1, 0, 1, 64); }
    for (let x = 4; x < 62; x += 8) for (const y of [5, 58]) { g.fillStyle = "#3a424c"; g.fillRect(x, y, 2, 2); }
    g.fillStyle = "rgba(255,255,255,0.05)"; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 64, 1); // chapa cepillada
  });
  // --- paredes: plancha inclinada, contrafuerte y ventanal ---
  const plate = tex((g) => {
    g.fillStyle = "#141922"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 140; i++) { const v = Math.random() > 0.5 ? 210 : 0; g.fillStyle = `rgba(${v},${v},${v},0.04)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // juntas inclinadas y remaches
    g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = 2;
    for (let x = -32; x < 64; x += 32) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 22, 0); g.stroke(); }
    g.strokeStyle = "rgba(255,255,255,0.06)"; g.lineWidth = 1;
    for (let x = -32; x < 64; x += 32) { g.beginPath(); g.moveTo(x + 3, 64); g.lineTo(x + 25, 0); g.stroke(); }
    for (let x = 0; x < 64; x += 8) for (const y of [8, 56]) { g.fillStyle = "#2c3440"; g.fillRect(x + 2, y, 2, 2); }
    g.fillStyle = "rgba(120,200,255,0.35)"; g.fillRect(0, 30, 64, 2);
  });
  const buttress = tex((g) => {
    g.fillStyle = "#0f141b"; g.fillRect(0, 0, 64, 64);
    // costillas verticales anchas con sombra
    for (let x = 0; x < 64; x += 21) {
      g.fillStyle = "#1b222b"; g.fillRect(x, 0, 13, 64);
      g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(x, 0, 2, 64);
      g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(x + 13, 0, 3, 64);
    }
    for (let y = 12; y < 64; y += 26) { g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, y, 64, 3); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(0, y + 3, 64, 1); }
  });
  const windows = tex((g) => {
    g.fillStyle = "#0d1219"; g.fillRect(0, 0, 64, 64);
    // banda de ventanales blancos con montantes
    g.fillStyle = "#dfe8f2"; g.fillRect(0, 18, 64, 22);
    g.fillStyle = "rgba(120,150,190,0.35)"; g.fillRect(0, 18, 64, 3); g.fillRect(0, 37, 64, 3);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = "#0a0e14"; g.fillRect(x, 18, 3, 22); }
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4);
    for (let x = 4; x < 64; x += 11) { g.fillStyle = "#2a3340"; g.fillRect(x, 6, 6, 2); }
  });
  const wallTex = [plate, buttress, windows];
  const ceilTex = tex((g) => {
    g.fillStyle = "#0b0e13"; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = "rgba(160,190,220,0.10)"; g.lineWidth = 1.5;
    for (let x = 0; x < 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
    for (let y = 0; y < 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    g.fillStyle = "rgba(200,220,255,0.10)"; g.fillRect(24, 0, 16, 64);
  });
  const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x1c232c, roughness: 0.55, metalness: 0.65 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x2c3540, roughness: 0.45, metalness: 0.7 });

  return {
    id: "citadel",
    heightScale: 1.55,
    wallModule: 7,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 7.4,
    tint: 0xffc8c0,
    background: 0x05080e,
    fog: { color: 0x0a1019, density: 0.006 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? flag : v === 2 ? walk : polished).clone();
        t.repeat.set(Math.max(1, Math.round(w / 4.4)), Math.max(1, Math.round(d / 4.4))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 2 ? 0.45 : 0.3, metalness: v === 2 ? 0.6 : 0.4 });
        if (v === 0) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = 0.25; }
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / 7)), Math.max(1, Math.round(h / 7.5))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.55 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Contrafuertes inclinados cada 7 m, zócalo monumental y banda de ventanas alta: proporción de catedral.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.4;
      // zócalo y moldura de base
      if (s.alongX) { box(s.len, 0.85, 0.4, s.x, 0.42, s.fixed + s.inward * 0.2, trim, false); box(s.len, 0.1, 0.1, s.x, 0.95, s.fixed + s.inward * 0.42, world.glow(0x8ac8ff, 0.35), false); }
      else { box(0.4, 0.85, s.len, s.fixed + s.inward * 0.2, 0.42, s.z, trim, false); box(0.1, 0.1, s.len, s.fixed + s.inward * 0.42, 0.95, s.z, world.glow(0x8ac8ff, 0.35), false); }
      // contrafuertes: cuñas que se inclinan hacia dentro
      for (let t = -s.len / 2 + 3.5; t < s.len / 2 - 1; t += 7) {
        if (Math.abs(t) < 2.5) continue;
        const hh = Math.min(s.h - 0.3, 5.2);
        if (s.alongX) box(1.5, hh, 0.9, s.x + t, hh / 2, s.fixed + s.inward * 0.55, steel, false);
        else box(0.9, hh, 1.5, s.fixed + s.inward * 0.55, hh / 2, s.z + t, steel, false);
      }
      // arcos ciegos entre contrafuertes (perfil de catedral)
      for (let t = -s.len / 2 + 6.5; t < s.len / 2 - 2; t += 14) {
        if (Math.abs(t) < 3.2) continue;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 6, 20, Math.PI), world.glow(0x2a3440));
        arch.position.set(world.O.x + (s.alongX ? s.x + t : s.fixed + s.inward * 0.22), Math.min(s.h - 1.4, 6.4), world.O.z + (s.alongX ? s.fixed + s.inward * 0.22 : s.z + t));
        arch.rotation.y = s.alongX ? 0 : Math.PI / 2;
        arch.userData.noMerge = true; world.g.add(arch);
      }
      // conductos verticales de energía
      for (let t = -s.len / 2 + 1.6; t < s.len / 2 - 0.8; t += 3.5) {
        if (s.alongX) box(0.14, s.h - 1.2, 0.14, s.x + t, (s.h - 1.2) / 2 + 1.2, inner, world.glow(0x1e2a3a), false);
        else box(0.14, s.h - 1.2, 0.14, inner, (s.h - 1.2) / 2 + 1.2, s.z + t, world.glow(0x1e2a3a), false);
      }
      void s.variant;
    },
    doorFrame(world: ThemeWorld, d) {
      // Arco monumental con dovelas y dintel luminoso.
      const { box } = world;
      const h = Math.min(d.h, 4.6), half = d.width / 2 + 0.5;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.2);
        if (d.alongX) box(0.9, h, 0.7, x, y, z, steel); else box(0.7, h, 0.9, x, y, z, steel);
      }
      for (let i = 0; i < 6; i++) {
        const a = -half + (i * (d.width + 1)) / 5;
        const [x, y, z] = at(a, h + 0.2, 0.2);
        if (d.alongX) box((d.width + 1) / 5 - 0.05, 0.55, 0.7, x, y, z, trim, false); else box(0.7, 0.55, (d.width + 1) / 5 - 0.05, x, y, z, trim, false);
      }
      const [lx, ly, lz] = at(0, h + 0.62, 0.2);
      if (d.alongX) box(d.width + 1.6, 0.1, 0.74, lx, ly, lz, world.glow(0xdfe8f2, 0.7), false); else box(0.74, 0.1, d.width + 1.6, lx, ly, lz, world.glow(0xdfe8f2, 0.7), false);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Vagonetas colgando de un raíl, pistones y arcos de la nave: todo alto, para que la sala respire.
      const { box, O, g } = world, { cx, cz, w, d } = room;
      // raíl longitudinal con soportes
      const ry = Math.min(h - 2.6, 9);
      box(w - 2, 0.3, 0.3, cx, ry, cz, steel, false);
      for (let x = cx - w / 2 + 3; x <= cx + w / 2 - 1; x += 9) box(0.12, Math.max(0.5, h - ry - 1.4), 0.12, x, (h + ry) / 2 - 0.2, cz, trim, false);
      // vagoneta: caja oscura que se desplaza por el raíl
      const cart = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 1.7), steel); body.position.y = -1.1; body.userData.noMerge = true; cart.add(body);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.8), world.glow(0x8ac8ff, 0.5)); rim.position.y = -0.42; rim.userData.noMerge = true; cart.add(rim);
      for (const sx of [-0.8, 0.8]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), trim); wheel.rotation.z = Math.PI / 2; wheel.position.set(sx, -0.2, 0); wheel.userData.noMerge = true; cart.add(wheel); }
      cart.position.set(O.x + cx, ry, O.z + cz); cart.userData.noMerge = true; g.add(cart);
      // pistones verticales en dos esquinas que suben y bajan (no llegan al suelo de paso)
      const pistons: THREE.Mesh[] = [];
      for (const s of [-1, 1]) {
        const px = cx + s * (w / 2 - 3.5), pz = cz + s * (d / 2 - 3.5);
        box(1.1, 0.6, 1.1, px, 0.3, pz, steel, false);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.4, 10), trim);
        rod.position.set(O.x + px, 2.3, O.z + pz); rod.userData.noMerge = true; g.add(rod); pistons.push(rod);
        for (const yy of [0.9, 3.6]) box(0.9, 0.22, 0.9, px, yy, pz, world.glow(0x2a3440), false);
      }
      world.tick((t) => {
        const span = w - 8;
        cart.position.x = O.x + cx + Math.sin(t * 0.14 + room.i) * span * 0.5;
        cart.position.z = O.z + cz + Math.cos(t * 0.11 + room.i) * (d - 8) * 0.2;
        pistons.forEach((p, i) => { p.position.y = 2.3 + Math.sin(t * 0.45 + i * 2) * 0.9; p.scale.y = 0.8 + Math.sin(t * 0.45 + i * 2) * 0.2; });
      });
      // arcos de la nave (nervios que cruzan por encima)
      for (let x = cx - w / 2 + 5; x <= cx + w / 2 - 3; x += 10) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(Math.min(w, d) * 0.36, 0.2, 6, 22, Math.PI), steel);
        arch.position.set(O.x + x, h - 1.6, O.z + cz); arch.rotation.y = Math.PI / 2;
        arch.userData.noMerge = true; g.add(arch);
      }
      // ventanales blancos a media altura: la banda que identifica la Ciudadela desde lejos
      const wy = Math.min(h - 1.2, 9.5);
      for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
        if (sx) {
          box(0.12, 0.9, d - 2, cx + sx * (w / 2 - 0.42), wy, cz, world.glow(0xdfe8f2, 0.55), false);
          box(0.16, 1.1, d - 2, cx + sx * (w / 2 - 0.36), wy - 1.05, cz, steel, false);
          for (let t = -d / 2 + 2; t < d / 2 - 1; t += 3) box(0.2, 0.95, 0.16, cx + sx * (w / 2 - 0.4), wy, cz + t, steel, false);
        } else {
          box(w - 2, 0.9, 0.12, cx, wy, cz + sz * (d / 2 - 0.42), world.glow(0xdfe8f2, 0.55), false);
          box(w - 2, 1.1, 0.16, cx, wy - 1.05, cz + sz * (d / 2 - 0.36), steel, false);
          for (let t = -w / 2 + 2; t < w / 2 - 1; t += 3) box(0.16, 0.95, 0.2, cx + t, wy, cz + sz * (d / 2 - 0.4), steel, false);
        }
      }
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], h: number) {
      // Pilar de energía colosal: haz vertical hasta la bruma con anillos que suben.
      if (room.w < 18 || room.d < 18) return;
      const { O, g } = world, { cx, cz } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * room.w * 0.26, bz = cz + sz * room.d * 0.26;
      const top = Math.min(h - 0.6, 13);
      world.box(3.4, 0.8, 3.4, bx, 0.4, bz, steel, true);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, top, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.set(O.x + bx, top / 2 + 0.8, O.z + bz); beam.userData.noMerge = true; g.add(beam);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, top, 8), world.glow(0xdfe8f2, 0.9));
      core.position.copy(beam.position); core.userData.noMerge = true; g.add(core);
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.09, 6, 26), world.glow(0x8ac8ff, 0.8));
        r.rotation.x = Math.PI / 2; r.userData.noMerge = true; g.add(r); rings.push(r);
      }
      world.tick((t) => {
        rings.forEach((r, i) => {
          const ph = (t * 0.16 + i / 5) % 1;
          r.position.set(O.x + bx, 1.1 + ph * (top - 1.8), O.z + bz);
          r.scale.setScalar(0.8 + ph * 0.5);
          r.rotation.z = t * (0.3 + i * 0.05);
        });
      });
      // costillas alrededor del pilar
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        world.box(0.25, top * 0.85, 0.25, bx + Math.cos(a) * 2.6, top * 0.42, bz + Math.sin(a) * 2.6, world.glow(0x1e2a3a), false);
      }
    },
    cover(world: ThemeWorld, c, y0) {
      const { box } = world;
      const h = c.h, w = c.w, d = c.d, top = y0 + h, kind = c.kind ?? "crate";
      const shell = world.glow(0x1a222b), rib = world.glow(0x2c3540), seam = world.glow(0x8ac8ff, 0.4);
      if (kind === "crate") {
        // contenedor del enemigo: caja acanalada con bandas
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6) box(0.16, h * 0.9, d * 0.98, c.x + x, y0 + h / 2, c.z, rib, false);
        box(w + 0.04, 0.1, d + 0.04, c.x, top - 0.05, c.z, seam, false);
      } else if (kind === "pillar") {
        // contrafuerte interior
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w * 0.55, h * 0.9, d * 0.55, c.x, y0 + h / 2, c.z, rib, false);
        box(w + 0.1, 0.2, d + 0.1, c.x, y0 + 0.1, c.z, rib, false);
      } else if (kind === "barrier") {
        box(w, h, d, c.x, y0 + h / 2, c.z, rib);
        box(w + 0.04, 0.08, d + 0.04, c.x, top + 0.01, c.z, seam, false);
      } else if (kind === "rack") {
        // pistón acostado con bridas
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 10), shell);
        m.rotation.z = Math.PI / 2; m.position.set(world.O.x + c.x, y0 + h / 2, world.O.z + c.z); world.g.add(m);
        for (let t = -w / 2 + 0.5; t < w / 2; t += 1.2) box(0.12, h * 1.1, d * 1.1, c.x + t, y0 + h / 2, c.z, rib, false);
      } else if (kind === "platform" || kind === "step") {
        box(w, h, d, c.x, y0 + h / 2, c.z, rib);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.02, c.z, seam, false);
      } else if (kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, rib);
        box(w + 0.06, 0.08, d + 0.06, c.x, y0 + h - 0.04, c.z, seam, false);
      } else if (kind === "wall" || kind === "notch") {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.08, 0.2, d + 0.08, c.x, 1.1, c.z, rib, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, shell);
        box(w + 0.04, 0.1, d + 0.04, c.x, top + 0.02, c.z, rib, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], _hazard) {
      // Ascensor de energía a una pasarela alta: plataforma que sube y baja despacio, con borde de aviso. El paso por
      // el suelo queda siempre libre; la pasarela es una posición elevada, no el camino obligatorio.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 22 || room.d < 22) return;
      const { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? 1 : door === "w" ? -1 : 0, sz = door === "n" ? 1 : door === "s" ? -1 : 0;
      // pasarela en el lado opuesto a la puerta
      const alongX = Math.abs(sx) === 0;
      const top = 4.6, run = 12;
      const pw = alongX ? run : 2.6, pd = alongX ? 2.6 : run;
      const px = cx - sx * (w / 2 - 3.4), pz = cz - sz * (d / 2 - 3.4);
      world.box(pw, 0.24, pd, px, top, pz, world.glow(0x2c3540), true);
      world.box(pw + 0.08, 0.07, pd + 0.08, px, top + 0.15, pz, world.glow(0x8ac8ff, 0.5), false);
      for (const s of [-1, 1]) {
        if (alongX) world.box(pw, 0.9, 0.07, px, top + 0.6, pz + s * (pd / 2 - 0.1), world.glow(0x2c3540), false);
        else world.box(0.07, 0.9, pd, px + s * (pw / 2 - 0.1), top + 0.6, pz, world.glow(0x2c3540), false);
      }
      // hueco del ascensor junto al extremo de la pasarela
      const ex = alongX ? px + sx * (pw / 2 + 1.9) : px, ez = alongX ? pz : pz + sz * (pd / 2 + 1.9);
      const lift = world.solid(2.4, 0.36, 2.4, ex, 0.18, ez, world.glow(0x2a3440));
      const edge = world.glow(0x8ac8ff, 0.6);
      world.box(2.5, 0.06, 0.16, ex, 0.38, ez + 1.12, edge, false);
      world.box(2.5, 0.06, 0.16, ex, 0.38, ez - 1.12, edge, false);
      // guías verticales del hueco
      for (const s of [-1, 1]) world.box(0.18, top + 1.6, 0.18, ex + s * 1.25, (top + 1.6) / 2, ez - 1.25, steel, false);
      world.box(0.18, top + 1.6, 0.18, ex + 1.25, (top + 1.6) / 2, ez + 1.25, steel, false);
      world.box(0.18, top + 1.6, 0.18, ex - 1.25, (top + 1.6) / 2, ez + 1.25, steel, false);
      const warn = world.glow(0xffc8c0, 0.35);
      world.box(2.9, 0.04, 2.9, ex, 0.03, ez, warn, false);
      let y = 0.18, waitT = 0;
      world.tick((_t, dt) => {
        if (waitT > 0) { waitT -= dt; return; }
        const target = y > top / 2 ? 0.18 : top;
        const step = 3.2 * dt;
        y += Math.sign(target - y) * Math.min(step, Math.abs(target - y));
        lift.mesh.position.y = y;
        lift.box.min.y = y - 0.18; lift.box.max.y = y + 0.18;
        if (Math.abs(target - y) < 0.001) waitT = 2.4;
      });
    },
  };
}
