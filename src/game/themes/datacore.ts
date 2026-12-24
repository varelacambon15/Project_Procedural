// Centro de datos: pasillos rectos entre filas de armarios de servidor de piso a techo, suelo de baldosa técnica con
// rejillas, falso techo de bandejas de cables, ventiladores y pilotos en cascada (movimiento), columna de datos con
// anillos (emblema) y filas de armarios que cortan las líneas de tiro largas (elemento de firma). Sin luces nuevas.
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { compacta } from "../merge";
import { paintedTex as tex } from "../paintedtex";


/** Semilla barata para variar piezas sin romper la determinación por semilla del mapa. */
const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

/** Lámina de cuatro frentes de armario de servidores (60 × 240 cm cada uno), con otra solo de pilotos. */
let front: THREE.MeshStandardMaterial | null = null;
function rackFront(): THREE.MeshStandardMaterial {
  if (front) return front; if (typeof document === "undefined") return (front = new THREE.MeshStandardMaterial({ color: 0x1b2026 }));
  const W = 64, H = 256, a = document.createElement("canvas"), b = document.createElement("canvas"); a.width = b.width = W * 4; a.height = b.height = H; const g = a.getContext("2d")!, e = b.getContext("2d")!; e.fillStyle = "#000"; e.fillRect(0, 0, W * 4, H);
  const R = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, L = (c: string, x: number, y: number, w = 2, h = 2) => { R(c, x, y, w, h); e.fillStyle = c; e.fillRect(x, y, w, h); };
  for (let k = 0; k < 4; k++) {
    const X = k * W; R("#14181d", X, 0, W, H); R("#3a434d", X + 1, 0, 4, H); R("#2a3139", X + W - 5, 0, 4, H); for (let y = 6; y < H; y += 12) { R("#0b0e11", X + 2, y, 2, 3); R("#0b0e11", X + W - 4, y, 2, 3); } // (guías con sus agujeros)
    for (let y = 3, i = 0; y < H - 10; i++) {
      const q = hash(k * 7 + i, i * 3 + k), h = q < 0.18 ? 26 : q < 0.5 ? 18 : 10, x = X + 6, w = W - 12; if (y + h > H - 3) break;
      R("#262d35", x, y, w, h); R("#46515c", x, y, w, 1); R("#07090b", x, y + h, w, 2);
      if (h === 26) { for (let d = 0; d < 8; d++) { R("#11151a", x + 3 + d * 6, y + 4, 5, 18); R("#55616d", x + 3 + d * 6, y + 4, 5, 1); R("#7d8a96", x + 4 + d * 6, y + 17, 3, 1); if (hash(d, i + k) > 0.3) L(hash(i, d) > 0.2 ? "#5aff9a" : "#ffb040", x + 5 + d * 6, y + 7, 1, 2); } } // (cabina de discos)
      else if (h === 18) { for (let r = 0; r < 4; r++) for (let d = 0; d < 11; d++) R("#0c1014", x + 4 + d * 3, y + 4 + r * 3, 2, 2); R("#8b98a4", x + w - 12, y + 4, 2, 10); L("#3ad8ff", x + w - 7, y + 4); L("#5aff9a", x + w - 7, y + 8); if (q > 0.4) L("#ff5a40", x + w - 7, y + 12); } // (servidor)
      else if (q > 0.86) { R("#1b2026", x + 1, y + 1, w - 2, h - 2); R("#7d8a96", x + 3, y + 4, 2, 2); R("#7d8a96", x + w - 5, y + 4, 2, 2); } // (tapa ciega)
      else { for (let d = 0; d < 12; d++) { R("#0a0d10", x + 3 + d * 4, y + 3, 3, 4); if (hash(d + k, i) > 0.45) { L(hash(i, d + k) > 0.5 ? "#5aff9a" : "#3ad8ff", x + 3 + d * 4, y + 2, 1, 1); R(["#2f6fb0", "#b08a2f", "#8a3038", "#4a5058"][(d + i) % 4], x + 4 + d * 4, y + 5, 1, 4); } } } // (conmutador con sus cables)
      y += h + 2;
    }
  }
  const T = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 4; return t; };
  front = new THREE.MeshStandardMaterial({ map: T(a), emissive: 0xffffff, emissiveMap: T(b), emissiveIntensity: 1.5, roughness: 0.55, metalness: 0.4 }); front.userData.shared = front.userData.dressed = true; return front;
}

export function datacoreKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: baldosa técnica cuadrada, baldosa con rejilla de ventilación y losa de paso de cables ---
  const tile = tex((g) => {
    g.fillStyle = "#5b646e"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) { const v = Math.random() > 0.5 ? 230 : 20; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.05})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(2, 2, 60, 1); g.fillRect(2, 2, 1, 60);
    // remaches en las esquinas
    for (const [x, y] of [[5, 5], [57, 5], [5, 57], [57, 57]]) { g.fillStyle = "#2e353d"; g.fillRect(x, y, 3, 3); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x, y, 1, 1); }
  });
  const vent = tex((g) => {
    g.fillStyle = "#4a525b"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#20262c"; g.fillRect(0, 0, 64, 64);
    for (let y = 3; y < 62; y += 6) for (let x = 3; x < 62; x += 6) { g.fillStyle = "#3f4852"; g.fillRect(x, y, 4, 4); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(x, y, 4, 1); }
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
  });
  const cableduct = tex((g) => {
    g.fillStyle = "#3a414a"; g.fillRect(0, 0, 64, 64);
    for (let y = 6; y < 64; y += 13) {
      g.fillStyle = "#20252b"; g.fillRect(0, y, 64, 2);
      const cols = ["#7a4a30", "#3a5a7a", "#5a5a5a", "#6a3a5a"];
      for (let x = 0; x < 64; x += 4) { g.fillStyle = cols[(x / 4) % cols.length]; g.fillRect(x + 1, y + 3, 2, 7); }
    }
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(0, 0, 1, 64); g.fillRect(63, 0, 1, 64);
  });
  // --- paredes: armario de servidor, armario de cristal y bandeja de cables ---
  const cabinet = tex((g) => {
    g.fillStyle = "#252b32"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 180; i++) { const v = Math.random() > 0.5 ? 200 : 0; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // franja de unidades con ranuras de ventilación y pilotos
    for (let y = 8; y < 58; y += 8) {
      g.fillStyle = "#161b20"; g.fillRect(3, y, 58, 6);
      g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(3, y, 58, 1);
      for (let x = 6; x < 54; x += 4) { g.fillStyle = "#2c333a"; g.fillRect(x, y + 2, 2, 3); }
      g.fillStyle = Math.random() > 0.5 ? "#5aff9a" : "#3ad8ff"; g.fillRect(56, y + 2, 2, 1);
      if (Math.random() < 0.35) { g.fillStyle = "#ffb03a"; g.fillRect(59, y + 2, 2, 1); }
    }
    g.fillStyle = "#0e1216"; g.fillRect(0, 0, 64, 3); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 2, 64); g.fillRect(62, 0, 2, 64);
  });
  const glass = tex((g) => {
    g.fillStyle = "#1b2a33"; g.fillRect(0, 0, 64, 64);
    // bastidor oscuro y fondo con racks tenues vistos tras el cristal
    g.fillStyle = "#3d4a55"; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64);
    for (let x = 10; x < 54; x += 11) { g.fillStyle = "#22303a"; g.fillRect(x, 8, 8, 48); for (let y = 10; y < 54; y += 4) { g.fillStyle = "rgba(120,200,230,0.20)"; g.fillRect(x + 1, y, 6, 1); } }
    g.fillStyle = "rgba(180,230,255,0.12)"; for (let i = 0; i < 6; i++) g.fillRect(4 + i * 10, 4, 2, 56);
    g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(6, 6, 52, 1);
  });
  const trays = tex((g) => {
    g.fillStyle = "#252a30"; g.fillRect(0, 0, 64, 64);
    // bandejas horizontales con haces de cables
    for (let y = 10; y < 64; y += 18) {
      g.fillStyle = "#14181c"; g.fillRect(0, y, 64, 3);
      for (let x = 1; x < 64; x += 3) { const v = 70 + Math.floor(Math.random() * 80); g.fillStyle = `rgb(${v},${v + 18},${v + 30})`; g.fillRect(x, y + 4, 2, 7); }
    }
    g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(0, 0, 64, 1);
  });
  const wallTex = [cabinet, glass, trays];
  const ceilTex = tex((g) => {
    g.fillStyle = "#181c21"; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 16) { g.fillStyle = "#232a31"; g.fillRect(x, 0, 7, 64); g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(x, 0, 1, 64); }
    for (let y = 4; y < 64; y += 12) { g.fillStyle = "#101418"; g.fillRect(0, y, 64, 2); }
  });
  const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a424b, roughness: 0.6, metalness: 0.55 });

  return {
    id: "datacore",
    heightScale: 1.0,
    wallModule: 2.2,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 3.6,
    tint: 0xbfe8ff,
    background: 0x0b1016,
    fog: { color: 0x0d141b, density: 0.006 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? vent : v === 2 ? cableduct : tile).clone();
        t.repeat.set(Math.max(1, Math.round(w / 1.8)), Math.max(1, Math.round(d / 1.8))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.35 });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        // los armarios tienen módulo estrecho (una unidad cada ~1,1 m)
        t.repeat.set(Math.max(1, Math.round(len / (v === 2 ? 3 : 1.1))), Math.max(1, Math.round(h / (v === 2 ? 2.2 : 3)))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 1 ? 0.35 : 0.7, metalness: v === 1 ? 0.4 : 0.25 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Silueta de sala de servidores: armarios que llegan al techo, rodapié y bandeja de cables arriba.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.30;
      const cabH = s.h - 0.35;
      // cuerpos de armario con junta profunda cada 2,2 m (la variante 2 es bandeja, sin cuerpo)
      if (s.variant !== 2) {
        for (let t = -s.len / 2 + 1.1; t <= s.len / 2 - 1.0; t += 2.2) {
          if (Math.abs(t) < 1.7) continue; // (hueco de la puerta)
          if (s.alongX) box(2.0, cabH, 0.5, s.x + t, cabH / 2, inner, world.glow(0x2b323a));
          else box(0.5, cabH, 2.0, inner, cabH / 2, s.z + t, world.glow(0x2b323a));
        }
      }
      // bandeja de cables a lo largo, por encima de los armarios
      const trayY = s.h - 0.22;
      if (s.alongX) {
        box(s.len, 0.16, 0.42, s.x, trayY, inner, metal);
        box(s.len, 0.1, 0.06, s.x, 0.06, inner + s.inward * 0.05, world.glow(0x161b20));
      } else {
        box(0.42, 0.16, s.len, inner, trayY, s.z, metal);
        box(0.06, 0.1, s.len, inner + s.inward * 0.05, 0.06, s.z, world.glow(0x161b20));
      }
      // Ventiladores de techo que giran en el hueco entre armarios (movimiento).
      for (let t = -s.len / 2 + 5; t < s.len / 2 - 2; t += 11) {
        const cx = s.alongX ? s.x + t : inner, cz = s.alongX ? inner : s.z + t;
        const fan = new THREE.Group();
        fan.position.set(world.O.x + cx, s.h - 0.45, world.O.z + cz);
        for (let i = 0; i < 5; i++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.16), world.glow(0x5a646e));
          blade.rotation.y = (i * Math.PI * 2) / 5; blade.userData.noMerge = true; fan.add(blade);
        }
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8), metal); hub.userData.noMerge = true; fan.add(hub);
        compacta(fan); fan.userData.noMerge = true; world.g.add(fan); // (seis piezas por ventilador y decenas por nivel: un tercio de las llamadas)
        world.tick((_t, dt) => { fan.rotation.y += dt * (1.4 + hash(cx, cz) * 2.2); });
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // Pórtico de acero limpio con piloto de estado en jambas
      const { box } = world;
      const h = Math.min(d.h, 3.4), half = d.width / 2 + 0.22;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.1);
        if (d.alongX) box(0.34, h, 0.26, x, y, z, metal); else box(0.26, h, 0.34, x, y, z, metal);
        const [x2, y2, z2] = at(s * half, 1.9, 0.2);
        if (d.alongX) box(0.12, 0.5, 0.14, x2, y2, z2, world.glow(0xcfe6f2, 0.7)); else box(0.14, 0.5, 0.12, x2, y2, z2, world.glow(0xcfe6f2, 0.7));
      }
      const [lx, ly, lz] = at(0, h + 0.16, 0.1);
      if (d.alongX) { box(d.width + 0.9, 0.32, 0.3, lx, ly, lz, metal); box(d.width + 0.8, 0.06, 0.34, lx, ly - 0.2, lz, world.glow(0x3ad8ff, 0.6)); }
      else { box(0.3, 0.32, d.width + 0.9, lx, ly, lz, metal); box(0.34, 0.06, d.width + 0.8, lx + d.inward * 0.02, ly - 0.2, lz, world.glow(0x3ad8ff, 0.6)); }
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Falso techo de rejilla y bandejas transversales: la retícula de una sala de servidores.
      const { box } = world, { cx, cz, w, d } = room;
      for (let z = cz - d / 2 + 3; z <= cz + d / 2 - 1; z += 6) box(w - 1, 0.12, 0.4, cx, h - 0.3, z, metal, false);
      for (let x = cx - w / 2 + 4; x <= cx + w / 2 - 2; x += 8) box(0.18, 0.5, d - 1, x, h - 0.55, cz, world.glow(0x2a3138), false);
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // Columna de datos: cilindro de cristal con anillos que giran en cascada, visible desde la puerta.
      if (room.w < 15 || room.d < 15) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 5), bz = cz + sz * (d / 2 - 5);
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x8ad8ff, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false });
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 6.2, 18, 1, true), glassMat);
      col.position.set(O.x + bx, 3.1, O.z + bz); col.userData.noMerge = true; g.add(col);
      world.box(1.8, 0.4, 1.8, bx, 0.2, bz, metal, true);
      world.box(1.9, 0.25, 1.9, bx, 6.35, bz, metal, false);
      world.box(0.5, 6.0, 0.5, bx, 3.0, bz, world.glow(0x9adfff, 0.9), false);
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.07, 6, 26), world.glow(0x8ae8ff, 1.2));
        r.rotation.x = Math.PI / 2; r.position.set(O.x + bx, 0.9 + i * 0.8, O.z + bz); r.userData.noMerge = true; g.add(r); rings.push(r);
      }
      world.tick((t) => { rings.forEach((r, i) => { r.rotation.y = t * (0.6 + i * 0.08); r.position.y = world.O.y + 0.9 + i * 0.8 + Math.sin(t * 1.2 + i * 0.7) * 0.08; }); });
      // pilotos en cascada en la base
      const leds: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), world.glow(i % 3 ? 0x5aff9a : 0x3ad8ff, 1.1));
        l.position.set(O.x + bx - 0.8 + (i % 4) * 0.5, 0.6 + Math.floor(i / 4) * 0.38, O.z + bz + 1.05); l.userData.noMerge = true; g.add(l); leds.push(l);
      }
      world.tick((t) => { leds.forEach((l, i) => { l.visible = ((t * 2 + i * 0.37) % 1.6) < 1.0; }); });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const dark = world.glow(0x21272e), body = world.glow(0x2f373f), accent = world.glow(0x3ad8ff, 0.8);
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d, kind = c.kind ?? "crate";
      if (kind === "rack" || kind === "wall" || kind === "block") {
        // armario de servidor (a veces con puerta de cristal)
        box(w, h, d, c.x, y0 + h / 2, c.z, kind === "rack" ? world.glow(0x24303a) : dark);
        // Frentes de armario: módulos de 60 cm con sus unidades, bisagras y pilotos (antes, tiras de luz de lado a lado)
        const n = Math.max(1, Math.round((w - 0.1) / 0.6)), fh = h - 0.22; if (fh > 0.3) for (const s of [-1, 1]) {
          const geo = new THREE.PlaneGeometry(w - 0.1, fh), uv = geo.attributes.uv as THREE.BufferAttribute, off = hash(c.x, c.z + s); for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * n * 0.25 + Math.floor(off * 4) * 0.25, 1 - (1 - uv.getY(i)) * fh / 2.4);
          const f = new THREE.Mesh(geo, rackFront()); if (s < 0) f.rotation.y = Math.PI; f.position.set(O.x + c.x, y0 + 0.12 + fh / 2, O.z + c.z + s * (d / 2 + 0.012)); f.receiveShadow = true; f.userData.noBlock = true; g.add(f);
        }
        world.box(w + 0.05, 0.08, d + 0.05, c.x, top + 0.02, c.z, metal, false);
        if (kind === "wall") for (let y = y0 + 0.5; y < top; y += 0.9) box(w * 0.9, 0.05, d * 0.9, c.x, y, c.z, dark, false);
      } else if (kind === "pillar") {
        // columna de refrigeración: cilindro con aros
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.52, h, 12), body);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        for (let y = y0 + 0.6; y < top; y += 0.9) box(w * 0.94, 0.06, d * 0.94, c.x, y, c.z, accent, false);
      } else if (kind === "barrier") {
        // carro de servidores: caja baja con ruedas y asa
        box(w, h, d, c.x, y0 + h / 2, c.z, body);
        box(w + 0.05, 0.1, d + 0.05, c.x, top - 0.05, c.z, metal, false);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), dark);
          wh.rotation.z = Math.PI / 2; wh.position.set(O.x + c.x + sx * w * 0.36, y0 + 0.12, O.z + c.z + sz * d * 0.36); wh.userData.noMerge = true; g.add(wh);
        }
        box(w * 0.7, 0.05, 0.05, c.x, top + 0.35, c.z, metal, false); // asa
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, body);
        box(w + 0.05, 0.07, d + 0.05, c.x, top - 0.03, c.z, kind === "deck" ? accent : dark, false);
      } else {
        // perchero de cables / caja de paso
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        for (const s of [-1, 1]) {
          box(w, 0.05, 0.05, c.x, top - 0.03, c.z + s * d / 2, accent, false);
          box(0.05, 0.05, d, c.x + s * w / 2, top - 0.03, c.z, accent, false);
        }
        for (let x = -w / 2 + 0.2; x < w / 2; x += 0.35) box(0.06, h * 0.8, 0.05, c.x + x, y0 + h / 2, c.z + d / 2, body, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // Filas de armarios que cortan las líneas de tiro largas: dos hileras con huecos de paso, sin cerrar el recorrido.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 17 || room.d < 17) return;
      const { cx, cz, w, d } = room;
      const alongX = w >= d;
      const door = doors[0] ?? "s";
      const dirZ = door === "n" || door === "s" ? Math.sign(cz - (door === "n" ? cz + d / 2 : cz - d / 2)) : 0;
      const mats = world.glow(0x262e36), cap = world.glow(0x5aff9a, 0.7);
      const seg = (alongX ? w : d) * 0.34;
      for (const f of [-0.16, 0.16]) {
        for (const sgn of [-1, 1]) {
          const px = alongX ? cx + sgn * (seg / 2 + 1.6) : cx + f * w;
          const pz = alongX ? cz + f * d : cz + sgn * (seg / 2 + 1.6);
          // (deja pasillo libre frente a la puerta de entrada)
          if (dirZ !== 0 && Math.sign(pz - cz) === dirZ && Math.abs(pz - cz) > d * 0.32) continue;
          const bw = alongX ? seg : 1.0, bd = alongX ? 1.0 : seg;
          world.box(bw, 2.3, bd, px, 1.15, pz, mats);
          world.box(bw + 0.04, 0.1, bd + 0.04, px, 2.36, pz, cap, false);
        }
      }
    },
  };
}