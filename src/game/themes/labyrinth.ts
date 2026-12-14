// Laberinto: pasillos muy estrechos y altos, losas lisas mate con juntas finas, nichos numerados, sin techo visible
// (negro arriba), línea guía en el suelo y tiras de luz al pie. Paneles que se deslizan a lo lejos y tabiques correderos
// con paso siempre abierto (elemento de firma). Sin luces nuevas.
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

export function labyrinthKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: losa continua con línea guía, losa pintada y losa acanalada ---
  const slab = tex((g) => {
    g.fillStyle = "#8d8f8a"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 220; i++) { const v = Math.random() > 0.5 ? 220 : 60; g.fillStyle = `rgba(${v},${v},${v},0.035)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    // junta finísima en L y línea guía centrada
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64);
    g.fillStyle = "#e8e4da"; g.fillRect(0, 30, 64, 3);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, 29, 64, 1); g.fillRect(0, 33, 64, 1);
  });
  const painted = tex((g) => {
    g.fillStyle = "#858a86"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 160; i++) { const v = Math.random() > 0.5 ? 230 : 30; g.fillStyle = `rgba(${v},${v},${v},0.04)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "#1c1f22"; g.fillRect(0, 0, 64, 1); g.fillRect(0, 63, 64, 1);
    // flecha pintada
    g.fillStyle = "#d8d4c8"; g.beginPath(); g.moveTo(32, 8); g.lineTo(48, 30); g.lineTo(38, 30); g.lineTo(38, 56); g.lineTo(26, 56); g.lineTo(26, 30); g.lineTo(16, 30); g.closePath(); g.fill();
    for (let i = 0; i < 30; i++) { g.fillStyle = "rgba(90,94,90,0.5)"; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 2); }
  });
  const ribbed = tex((g) => {
    g.fillStyle = "#7d817e"; g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 8) { g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(0, y, 64, 1); g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, y + 6, 64, 2); }
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(31, 0, 2, 64);
  });
  // --- paredes: losa lisa, losa con nicho numerado y losa con banda de servicio ---
  const plainSlab = tex((g) => {
    g.fillStyle = "#b0aea6"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 200; i++) { const v = Math.random() > 0.5 ? 230 : 70; g.fillStyle = `rgba(${v},${v},${v},0.03)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    g.fillStyle = "rgba(0,0,0,0.32)"; g.fillRect(0, 0, 1, 64); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(1, 0, 1, 64);
    g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(0, 60, 64, 4);
  });
  const niche = tex((g) => {
    g.fillStyle = "#a9a79f"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(0, 0, 1, 64);
    // nicho rehundido rectangular con un número pintado al lado
    g.fillStyle = "#2a2c2e"; g.fillRect(14, 18, 22, 30);
    g.fillStyle = "#3c4042"; g.fillRect(16, 20, 18, 26);
    g.fillStyle = "#d8d4c8"; g.font = "bold 14px monospace"; g.fillText("7", 46, 34);
    g.fillStyle = "rgba(0,0,0,0.2)"; g.fillRect(0, 60, 64, 4);
  });
  const band = tex((g) => {
    g.fillStyle = "#9d9c96"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(0,0,0,0.28)"; for (let y = 10; y < 64; y += 22) g.fillRect(0, y, 64, 3);
    g.fillStyle = "rgba(255,255,255,0.10)"; for (let y = 13; y < 64; y += 22) g.fillRect(0, y, 64, 1);
    g.fillStyle = "#3a3d40"; g.fillRect(4, 4, 6, 6); g.fillRect(54, 4, 6, 6);
    g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(0, 60, 64, 4);
  });
  const wallTex = [plainSlab, niche, band];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 1 });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x6e6f6a, roughness: 0.95 });
  const slabLight = new THREE.MeshStandardMaterial({ color: 0xa8a69e, roughness: 0.95 });
  const slabMid = new THREE.MeshStandardMaterial({ color: 0x7a7c76, roughness: 0.95 });
  const slabTrim = new THREE.MeshStandardMaterial({ color: 0x2b2c2c, roughness: 0.9 });

  return {
    id: "labyrinth",
    heightScale: 1.45,
    wallModule: 7,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 5.4,
    tint: 0xf4f6ff,
    background: 0x030304,
    fog: { color: 0x080809, density: 0.004 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? painted : v === 2 ? ribbed : slab).clone();
        t.repeat.set(Math.max(1, Math.round(w / 3.2)), Math.max(1, Math.round(d / 3.2))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0.05 });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / (v === 1 ? 3.4 : 5))), Math.max(1, Math.round(h / 5))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0.02 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Losas de gran formato: junta vertical hundida, tira de luz al pie y, en la variante de nicho, hornacina.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.16;
      const seam = (t: number) => {
        if (s.alongX) box(0.12, s.h, 0.2, s.x + t, s.h / 2, inner, slabTrim, false);
        else box(0.2, s.h, 0.12, inner, s.h / 2, s.z + t, slabTrim, false);
      };
      for (let t = -s.len / 2 + 3.5; t < s.len / 2; t += 7) seam(t);
      // tira de luz continua al pie (aviso de suelo, sin destellos)
      if (s.alongX) box(s.len, 0.08, 0.06, s.x, 0.12, inner, world.glow(0xf4f6ff, 0.7), false);
      else box(0.06, 0.08, s.len, inner, 0.12, s.z, world.glow(0xf4f6ff, 0.7), false);
      // nichos rehundidos
      if (s.variant === 1) for (let t = -s.len / 2 + 5; t < s.len / 2 - 3; t += 11) {
        if (Math.abs(t) < 2.4) continue;
        if (s.alongX) { box(1.6, 1.4, 0.34, s.x + t, 1.9, inner, world.glow(0x2a2c2e), false); box(1.7, 0.12, 0.4, s.x + t, 2.62, inner, slabMid, false); }
        else { box(0.34, 1.4, 1.6, inner, 1.9, s.z + t, world.glow(0x2a2c2e), false); box(0.4, 0.12, 1.7, inner, 2.62, s.z + t, slabMid, false); }
      }
      // Paneles lejanos que se deslizan despacio (movimiento), sin colisión.
      if (s.variant === 2) for (let t = -s.len / 2 + 8; t < s.len / 2 - 4; t += 14) {
        // Paneles enrasados en la cara del muro, deslizando A LO LARGO (antes cruzaban su grosor y podían atravesar al jugador)
        const px = s.alongX ? s.x + t : s.fixed + s.inward * 0.42, pz = s.alongX ? s.fixed + s.inward * 0.42 : s.z + t;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(s.alongX ? 3.2 : 0.18, s.h * 0.8, s.alongX ? 0.18 : 3.2), world.glow(0x565854));
        panel.position.set(world.O.x + px, s.h * 0.4, world.O.z + pz); panel.userData.noMerge = true; world.g.add(panel);
        const ph = hash(px, pz) * 6.28;
        world.tick((t0) => {
          const d = Math.sin(t0 * 0.25 + ph) * 1.6;
          panel.position.x = world.O.x + px + (s.alongX ? d : 0);
          panel.position.z = world.O.z + pz + (s.alongX ? 0 : d);
        });
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // Pórtico mínimo: dos jambas de losa y un dintel, sin adornos
      const { box } = world;
      const h = Math.min(d.h, 3.2), half = d.width / 2 + 0.18;
      const at = (a: number) => d.alongX ? [d.x + a, d.z + d.inward * 0.08] as const : [d.x + d.inward * 0.08, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, z] = at(s * half);
        if (d.alongX) box(0.3, h, 0.24, x, h / 2, z, slabLight); else box(0.24, h, 0.3, x, h / 2, z, slabLight);
      }
      const [lx, lz] = at(0);
      if (d.alongX) box(d.width + 0.8, 0.26, 0.26, lx, h + 0.12, lz, slabLight); else box(0.26, 0.26, d.width + 0.8, lx, h + 0.12, lz, slabLight);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Nada de techo visible: remate negro arriba y costillas altas que se pierden (silueta de losa vertical).
      const { box } = world, { cx, cz, w, d } = room;
      box(w, 0.3, d, cx, h + 0.15, cz, world.glow(0x050607), false);
      for (let x = cx - w / 2 + 5; x <= cx + w / 2 - 3; x += 9) box(0.5, h * 0.55, 0.5, x, h * 0.28, cz - d / 2 + 1.2, slabMat, false);
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // Monolito numerado: losa alta con el número pintado, visible desde la puerta.
      if (room.w < 14 || room.d < 14) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const box = world.box;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 4), bz = cz + sz * (d / 2 - 4);
      const alongDoor = door === "e" || door === "w";
      world.box(alongDoor ? 0.7 : 2.4, 5.6, alongDoor ? 2.4 : 0.7, bx, 2.8, bz, slabMat, true);
      // bandas rehundidas y remate superior: el monolito no queda como una losa lisa
      for (const fy of [0.25, 0.5, 0.75]) {
        if (alongDoor) box(0.06, 0.14, 2.2, bx + (door === "e" ? -0.37 : 0.37), 5.6 * fy, bz, slabTrim, false);
        else box(2.2, 0.14, 0.06, bx, 5.6 * fy, bz + (door === "n" ? 0.37 : -0.37), slabTrim, false);
      }
      world.box(alongDoor ? 0.9 : 2.8, 0.22, alongDoor ? 2.8 : 0.9, bx, 5.7, bz, slabTrim, false);
      // número grande pintado en las dos caras (planos sin luz)
      const ntex = numberTex(Math.floor(hash(bx, bz) * 90) + 10);
      for (const face of [-1, 1]) {
        const num = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), new THREE.MeshBasicMaterial({ map: ntex, toneMapped: false }));
        if (alongDoor) { num.position.set(O.x + bx + face * 0.37, 3.4, O.z + bz); num.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2; }
        else { num.position.set(O.x + bx, 3.4, O.z + bz + face * 0.37); num.rotation.y = face > 0 ? 0 : Math.PI; }
        g.add(num);
      }
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const dark = slabMid, light = slabLight, strip = world.glow(0xf4f6ff, 0.6);
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d, kind = c.kind ?? "crate";
      if (kind === "wall" || kind === "notch" || kind === "block") {
        // losa vertical de gran formato con junta
        box(w, h, d, c.x, y0 + h / 2, c.z, light);
        if (w > d) { box(w, 0.12, 0.06, c.x, top - 0.1, c.z + d / 2, dark, false); box(0.08, h, 0.06, c.x, y0 + h / 2, c.z + d / 2, dark, false); }
        else { box(0.06, 0.12, d, c.x + w / 2, top - 0.1, c.z, dark, false); box(0.06, h, 0.08, c.x + w / 2, y0 + h / 2, c.z, dark, false); }
      } else if (kind === "pillar") {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h, d * 0.8), light);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        box(w, 0.18, d, c.x, top - 0.09, c.z, dark, false);
      } else if (kind === "barrier") {
        // media pared con luz al pie
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        box(w + 0.05, 0.06, d + 0.05, c.x, top - 0.05, c.z, strip, false);
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, light);
        box(w + 0.05, 0.05, d + 0.05, c.x, top - 0.02, c.z, strip, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        box(w + 0.05, 0.08, d + 0.05, c.x, top - 0.04, c.z, light, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom) {
      // Tabiques correderos: dos paneles que se deslizan en huecos laterales; el paso central nunca se cierra.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 15 || room.d < 15) return;
      const { cx, cz, w, d } = room;
      const alongX = w >= d;
      const panelMat = world.glow(0x9a9a94);
      const frames: [number, number][] = alongX ? [[cx - w * 0.26, cz], [cx + w * 0.26, cz]] : [[cx, cz - d * 0.26], [cx, cz + d * 0.26]];
      frames.forEach(([px, pz], i) => {
        // guía superior y paneles que se deslizan en sentidos opuestos
        if (alongX) world.box(4.2, 0.14, 0.3, px, 3.1, pz, world.glow(0x3a3c3c), false);
        else world.box(0.3, 0.14, 4.2, px, 3.1, pz, world.glow(0x3a3c3c), false);
        const a = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.7 : 0.16, 2.9, alongX ? 0.16 : 1.7), panelMat);
        a.position.set(world.O.x + px, 1.45, world.O.z + pz); a.userData.noMerge = true; world.g.add(a);
        const b = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.7 : 0.16, 2.9, alongX ? 0.16 : 1.7), slabMid);
        b.position.set(world.O.x + px, 1.45, world.O.z + pz); b.userData.noMerge = true; world.g.add(b);
        const ph = i * 1.7 + hash(px, pz) * 3;
        world.tick((t) => {
          const o = Math.sin(t * 0.35 + ph) * 0.85;
          a.position.x = world.O.x + px + (alongX ? -1.2 + o : 0); a.position.z = world.O.z + pz + (alongX ? 0 : -1.2 + o);
          b.position.x = world.O.x + px + (alongX ? 1.2 - o : 0); b.position.z = world.O.z + pz + (alongX ? 0 : 1.2 - o);
        });
        // pilares del marco con colisión (el hueco entre ambos deja paso)
        for (const s of [-1, 1]) {
          const fx = px + (alongX ? s * 2.4 : 0), fz = pz + (alongX ? 0 : s * 2.4);
          world.box(0.4, 3.2, 0.4, fx, 1.6, fz, slabMid);
        }
      });
    },
  };
}

/** Número pintado con barras (sin depender de fuentes del sistema en el render). */
function numberTex(n: number) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 96; const g = c.getContext("2d")!;
  g.fillStyle = "#8f8d86"; g.fillRect(0, 0, 64, 96);
  g.fillStyle = "#1a1c1e"; g.font = "bold 64px monospace"; g.textAlign = "center"; g.fillText(String(n), 32, 70);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}
