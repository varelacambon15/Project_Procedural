// Archivo: atrios de hormigón encofrado con estanterías altísimas, balcones y escaleras; suelos de parquet, losa con
// alfombra y hormigón pulido. Hojas cayendo, carros sobre raíl y polvo (movimiento), fichero monumental (emblema) y
// estanterías que se desploman como cobertura al pasar cerca (elemento de firma). Sin luces nuevas.
import { settings } from "../settings";
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { compacta } from "../merge";
import { paintedTex as tex } from "../paintedtex";

const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
const BOOKS = ["#7a3a2a", "#2a4a5a", "#5a4a2a", "#3a5a3a", "#6a2a3a", "#4a4a5a"];

export function archiveKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: parquet, losa con alfombra y hormigón pulido con alfombra ---
  const parquet = tex((g) => {
    g.fillStyle = "#6a4e32"; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) {
      for (let x = (y % 16 ? 0 : -16); x < 64; x += 32) {
        const v = 90 + Math.floor(Math.random() * 40);
        g.fillStyle = `rgb(${v + 20},${v - 10},${v - 40})`; g.fillRect(x + 1, y + 1, 30, 6);
        g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(x, y, 1, 8); g.fillRect(x, y + 7, 32, 1);
      }
    }
    g.fillStyle = "rgba(255,255,255,0.05)"; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 64, Math.random() * 64, 3, 1);
  });
  const carpet = tex((g) => {
    g.fillStyle = "#4a4a46"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#4a2020"; g.fillRect(4, 0, 56, 64);
    g.fillStyle = "#58282a"; g.fillRect(7, 0, 50, 64);
    for (let i = 0; i < 240; i++) { g.fillStyle = "rgba(0,0,0,0.10)"; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "#9a7a3a"; g.fillRect(6, 6, 52, 1); g.fillRect(6, 57, 52, 1);
  });
  const polished = tex((g) => {
    g.fillStyle = "#8a8478"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 240; i++) { const v = Math.random() > 0.5 ? 220 : 70; g.fillStyle = `rgba(${v},${v},${v},0.04)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);
    // alfombra pequeña en el centro
    g.fillStyle = "#7a2a2a"; g.fillRect(18, 18, 28, 28); g.fillStyle = "#c8a850"; g.fillRect(20, 20, 24, 2);
  });
  // --- paredes: hormigón encofrado, estantería y fichero de cajones ---
  const concrete = tex((g) => {
    g.fillStyle = "#8d877a"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 180; i++) { const v = Math.random() > 0.5 ? 210 : 60; g.fillStyle = `rgba(${v},${v},${v},0.035)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    // tabla de encofrado: líneas horizontales con juntas de 1,2 m
    for (let y = 0; y < 64; y += 12) { g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, y, 64, 2); g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(0, y + 2, 64, 1); }
    for (let x = 0; x < 64; x += 24) { g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x, 0, 1, 64); }
    // tapones de latón del encofrado
    for (let y = 6; y < 64; y += 12) for (let x = 6; x < 64; x += 24) { g.fillStyle = "#4a4436"; g.fillRect(x, y, 2, 2); }
  });
  const shelf = tex((g) => {
    g.fillStyle = "#3a2a1c"; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 16) {
      g.fillStyle = "#5a4030"; g.fillRect(0, y + 13, 64, 3); // balda
      for (let x = 1; x < 64; x += 3 + Math.floor(Math.random() * 3)) {
        if (Math.random() < 0.12) continue;
        g.fillStyle = BOOKS[Math.floor(Math.random() * BOOKS.length)];
        const h = 8 + Math.floor(Math.random() * 5);
        g.fillRect(x, y + 13 - h, 2 + Math.floor(Math.random() * 2), h);
      }
    }
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(0, 0, 3, 64); g.fillRect(61, 0, 3, 64);
  });
  const drawers = tex((g) => {
    g.fillStyle = "#6a5a44"; g.fillRect(0, 0, 64, 64);
    for (let y = 2; y < 64; y += 12) for (let x = 2; x < 64; x += 20) {
      g.fillStyle = "#7a6a52"; g.fillRect(x, y, 18, 10);
      g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(x, y, 18, 1); g.fillRect(x, y + 9, 18, 1); g.fillRect(x, y, 1, 10); g.fillRect(x + 17, y, 1, 10);
      g.fillStyle = "#2a2218"; g.fillRect(x + 7, y + 4, 4, 2); // tirador
      g.fillStyle = "#d8d0b8"; g.fillRect(x + 3, y + 2, 6, 1); // etiqueta
    }
  });
  const wallTex = [concrete, shelf, drawers];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3520, roughness: 0.8 });
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x2f2318, roughness: 0.85 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x8d877a, roughness: 0.95 });

  return {
    id: "archive",
    heightScale: 1.35,
    wallModule: 4.5,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 5.0,
    tint: 0xffe0b0,
    background: 0x140f0a,
    fog: { color: 0x241a10, density: 0.012 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? carpet : v === 2 ? polished : parquet).clone();
        t.repeat.set(Math.max(1, Math.round(w / (v === 0 ? 2.4 : 3.4))), Math.max(1, Math.round(d / (v === 0 ? 2.4 : 3.4)))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 2 ? 0.5 : 0.85, metalness: 0.03 });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / (v === 1 ? 2.6 : 3.6))), Math.max(1, Math.round(h / (v === 1 ? 3.2 : 3.6)))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0.02 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Cornisa de hormigón arriba, pilastras de encofrado y, en la variante de estantería, baldas que sobresalen.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.22;
      // cornisa y zócalo
      if (s.alongX) {
        box(s.len, 0.35, 0.4, s.x, s.h - 0.18, inner, stone, false);
        box(s.len, 0.45, 0.22, s.x, 0.22, inner, woodDark, false);
      } else {
        box(0.4, 0.35, s.len, inner, s.h - 0.18, s.z, stone, false);
        box(0.22, 0.45, s.len, inner, 0.22, s.z, woodDark, false);
      }
      if (s.variant === 0) {
        // pilastras de hormigón cada 4,5 m
        for (let t = -s.len / 2 + 2.2; t < s.len / 2 - 1; t += 4.5) {
          if (Math.abs(t) < 2.4) continue;
          if (s.alongX) box(0.9, s.h, 0.34, s.x + t, s.h / 2, inner, stone);
          else box(0.34, s.h, 0.9, inner, s.h / 2, s.z + t, stone);
        }
      } else if (s.variant === 1) {
        // estantería: baldas de madera cada 1,1 m, de suelo a techo
        for (let y = 0.8; y < s.h - 0.4; y += 1.1) {
          if (s.alongX) box(s.len, 0.12, 0.55, s.x, y, inner, wood);
          else box(0.55, 0.12, s.len, inner, y, s.z, wood);
        }
        // montantes verticales
        for (let t = -s.len / 2 + 1.5; t < s.len / 2; t += 3) {
          if (s.alongX) box(0.16, s.h - 0.4, 0.6, s.x + t, s.h / 2, inner, woodDark);
          else box(0.6, s.h - 0.4, 0.16, inner, s.h / 2, s.z + t, woodDark);
        }
      } else {
        // fichero: cajoneras salientes hasta media altura
        for (let t = -s.len / 2 + 2; t < s.len / 2 - 1; t += 3.4) {
          if (Math.abs(t) < 2.4) continue;
          if (s.alongX) box(2.8, 1.8, 0.3, s.x + t, 1.3, inner, world.glow(0x6a5a44));
          else box(0.3, 1.8, 2.8, inner, 1.3, s.z + t, world.glow(0x6a5a44));
        }
      }
      // polvo flotando en la luz (pequeño, sin destellos)
      const motes: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), world.glow(0xd8c090, 0.4));
        m.userData.seed = i; m.userData.noMerge = true; world.g.add(m); motes.push(m);
      }
      const mx = s.alongX ? s.x : inner, mz = s.alongX ? inner : s.z;
      world.tick((t) => {
        motes.forEach((m, i) => {
          const ph = (t * 0.08 + i * 0.25 + hash(mx, mz)) % 1;
          m.position.set(world.O.x + mx + Math.sin(ph * 12 + i) * s.len * 0.2, 0.6 + ph * (s.h - 1.2), world.O.z + mz + Math.cos(ph * 9 + i) * 0.6);
        });
      });
    },
    doorFrame(world: ThemeWorld, d) {
      // Portón de madera con jambas de piedra y dintel
      const { box } = world;
      const h = Math.min(d.h, 3.4), half = d.width / 2 + 0.22;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.1);
        if (d.alongX) box(0.36, h, 0.28, x, y, z, stone); else box(0.28, h, 0.36, x, y, z, stone);
      }
      const [lx, ly, lz] = at(0, h + 0.16, 0.1);
      if (d.alongX) box(d.width + 0.9, 0.34, 0.3, lx, ly, lz, wood); else box(0.3, 0.34, d.width + 0.9, lx, ly, lz, wood);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      const { box } = world, { cx, cz, w, d } = room;
      // Caserones de luz cálida y balcones de madera en dos lados: atrio de varios pisos.
      for (let z = cz - d / 2 + 4; z < cz + d / 2 - 1; z += 9) {
        for (const s of [-1, 1]) box(w - 2, 0.22, 0.14, cx, h - 0.11, z + s * 0.62, wood, false); // artesón: dos largueros con vidrieras encendidas entre ellos
        const n = Math.max(1, Math.round((w - 4) / 6)); for (let i = 0; i < n; i++) world.lamp?.("laylight", { L: 3, low: settings.quality !== "high" }, cx - w / 2 + 1 + ((w - 2) * (i + 0.5)) / n, h, z, 0, { tint: 0xffd890, k: 0.6, room: room.i });
      }
      for (const s of [-1, 1]) {
        const bx = cx + s * (w / 2 - 2.4);
        box(4.2, 0.4, d - 4, bx, h * 0.55, cz, wood, false); // balcón
        for (let z = cz - d / 2 + 3; z < cz + d / 2 - 2; z += 2.2) box(0.12, 1.0, 0.12, bx + s * 1.9, h * 0.55 + 0.7, z, woodDark, false);
        box(0.12, 0.12, d - 4, bx + s * 1.9, h * 0.55 + 1.2, cz, woodDark, false);
        // escalera sugerida: peldaños pegados al balcón
        for (let i = 0; i < 8; i++) box(2.8, 0.3, 1.0, bx - s * 2.2, 0.4 + i * 0.35, cz + d * 0.28 - i * 1.0, stone, false);
      }
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // Fichero monumental: torre de cajones con carrusel de cintas que gira.
      if (room.w < 15 || room.d < 15) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 5), bz = cz + sz * (d / 2 - 5);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 5.4, 8), world.glow(0x4a3520));
      tower.position.set(O.x + bx, 2.7, O.z + bz); g.add(tower);
      world.box(3.2, 0.3, 3.2, bx, 0.15, bz, woodDark, true);
      world.box(2.6, 5.4, 2.6, bx, 2.7, bz, woodDark, true);
      // cajones alrededor
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        world.box(0.7, 0.5, 0.12, bx + Math.cos(a) * 1.35, 0.9 + (i % 4) * 0.9, bz + Math.sin(a) * 1.35, world.glow(0x7a6a52), false);
      }
      // carrusel de fichas que gira (movimiento)
      const car = new THREE.Group(); car.position.set(O.x + bx, 4.6, O.z + bz); car.userData.noMerge = true; g.add(car);
      const ficha = new THREE.MeshBasicMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide });
      for (let i = 0; i < 6; i++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.4), ficha);
        const a = (i / 6) * Math.PI * 2;
        card.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15); card.rotation.y = -a; card.userData.noMerge = true; car.add(card);
      }
      compacta(car);
      world.tick((_t, dt) => { car.rotation.y += dt * 0.5; });
      // hojas que caen
      const papers: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), new THREE.MeshBasicMaterial({ color: 0xe8dcc0, side: THREE.DoubleSide }));
        p.userData.seed = i; p.userData.noMerge = true; g.add(p); papers.push(p);
      }
      world.tick((t) => {
        papers.forEach((p) => {
          const i = p.userData.seed as number, ph = (t * 0.18 + i * 0.16) % 1;
          p.position.set(O.x + bx + Math.sin(ph * 10 + i) * 2.2, 5.2 - ph * 4.9, O.z + bz + Math.cos(ph * 7 + i) * 2.2);
          p.rotation.z = Math.sin(ph * 14 + i) * 0.9;
        });
      });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d, kind = c.kind ?? "crate";
      if (kind === "rack" || kind === "wall" || kind === "notch" || kind === "block") {
        // estantería de libros con baldas (kind wall/rack = estante alto)
        box(w, h, d, c.x, y0 + h / 2, c.z, woodDark);
        for (let y = y0 + 0.6; y < top - 0.2; y += 0.75) box(w + 0.06, 0.1, d + 0.06, c.x, y, c.z, wood, false);
        // lomos de libros
        for (let y = y0 + 0.6; y < top - 0.3; y += 0.75) {
          const along = w > d;
          const L = along ? w : d;
          for (let t = -L / 2 + 0.2; t < L / 2 - 0.2; t += 0.22) {
            if (hash(t + c.x, y) < 0.15) continue;
            const col = BOOKS[Math.floor(hash(t, c.z + y) * BOOKS.length)];
            if (along) box(0.14, 0.42, d + 0.04, c.x + t, y + 0.26, c.z, world.glow(new THREE.Color(col).getHex()));
            else box(w + 0.04, 0.42, 0.14, c.x, y + 0.26, c.z + t, world.glow(new THREE.Color(col).getHex()));
          }
        }
      } else if (kind === "pillar") {
        // pilar de piedra con capitel
        const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h, d * 0.7), stone);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        box(w + 0.1, 0.2, d + 0.1, c.x, y0 + h - 0.1, c.z, stone, false);
      } else if (kind === "barrier") {
        // archivador bajo
        box(w, h, d, c.x, y0 + h / 2, c.z, world.glow(0x6a5a44));
        for (let i = 0; i < 3; i++) box(w * 0.8, 0.03, 0.05, c.x, y0 + 0.18 + i * 0.18, c.z + d / 2, world.glow(0x2a2218), false);
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, wood);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.03, c.z, world.glow(0xffd890, 0.5), false);
      } else {
        // mesa de lectura / mesa de archivo
        box(w, h, d, c.x, y0 + h / 2, c.z, wood);
        box(w + 0.1, 0.08, d + 0.1, c.x, top + 0.04, c.z, world.glow(0x8a6a48), false);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) box(0.12, h * 0.8, 0.12, c.x + sx * w * 0.4, y0 + h * 0.4, c.z + sz * d * 0.4, woodDark, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom) {
      // Estanterías que se desploman al pasar cerca y quedan como cobertura baja. La de pie es visual; la cobertura
      // caída (baja, 0,55 m) se registra desde el principio en su sitio, así no aparece una pared invisible.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 17 || room.d < 17) return;
      const { cx, cz, w, d } = room;
      const alongX = w >= d;
      const spots: [number, number][] = alongX
        ? [[cx - w * 0.3, cz + d * 0.22], [cx + w * 0.3, cz - d * 0.22]]
        : [[cx + w * 0.22, cz - d * 0.3], [cx - w * 0.22, cz + d * 0.3]];
      const shelfW = 3.0, shelfH = 3.2;
      spots.forEach(([px, pz], i) => {
        // hueco: si hay cobertura del generador encima, no se pone
        if (room.covers.some((c) => Math.abs(c.x - px) < c.w / 2 + 2 && Math.abs(c.z - pz) < c.d / 2 + 2)) return;
        const grp = new THREE.Group();
        grp.position.set(world.O.x + px, 0, world.O.z + pz); grp.userData.noMerge = true; world.g.add(grp);
        const body = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, 0.5), woodDark);
        body.position.set(0, shelfH / 2, 0); body.userData.noMerge = true; grp.add(body);
        for (let y = 0.5; y < shelfH; y += 0.7) { const p = new THREE.Mesh(new THREE.BoxGeometry(shelfW + 0.05, 0.08, 0.55), wood); p.position.set(0, y, 0); p.userData.noMerge = true; grp.add(p); }
        if (!alongX) grp.rotation.y = Math.PI / 2;
        // cobertura caída (baja) en el sitio
        if (alongX) world.box(shelfW, 0.55, 0.9, px, 0.27, pz + 0.5, woodDark);
        else world.box(0.9, 0.55, shelfW, px + 0.5, 0.27, pz, woodDark);
        let fallen = false;
        world.tick(() => {
          if (fallen) return;
          const p = world.player();
          const dx = p.x - (world.O.x + px), dz = p.z - (world.O.z + pz);
          if (dx * dx + dz * dz > 9) return;
          fallen = true; world.toast("¡La estantería se viene abajo!");
        });
        // inclinación progresiva una vez tumbada
        let tilt = 0;
        world.tick((_t, dt) => { if (!fallen || tilt >= 1) return; tilt = Math.min(1, tilt + dt * 1.6); if (alongX) grp.rotation.x = -tilt * Math.PI * 0.42; else grp.rotation.z = tilt * Math.PI * 0.42; });
        void i;
      });
    },
  };
}