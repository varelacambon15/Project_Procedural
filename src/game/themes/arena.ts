// Arena: ruedo al aire libre. Pista de tierra, gradas escalonadas, vallas de patrocinio, torres de focos que barren,
// banderines y un marcador holográfico (emblema). Elemento de firma: plataformas de salto que impulsan al jugador.
// La silueta es de estadio (peto bajo, gradas y postes), no de sala de servidores.
import { settings } from "../settings";
import { LumBatch } from "../lummesh";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TOWER_LOOKS, towerGeometry, towerMaterial, type Tower } from "../towers";
import { SKIES } from "../sky";
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { paintedTex as tex } from "../paintedtex";


const hash = (x: number, z: number) => Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;

/** Bloques de tiza que imitan cifras pintadas (sin fuentes: el juego no depende de tipografías). */
function glyph(g: CanvasRenderingContext2D, x: number, y: number, n: number, s: number, col: string) {
  const digits: number[][] = [[1, 1, 1, 0, 1, 1, 1], [0, 1, 0, 0, 1, 0, 0], [1, 1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 0, 0], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 1, 1], [1, 1, 0, 0, 1, 0, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0, 1]];
  const seg = digits[n];
  g.fillStyle = col;
  const w = s * 0.55, h = s;
  if (seg[0]) g.fillRect(x, y, w, s * 0.14);
  if (seg[1]) g.fillRect(x + w - s * 0.12, y, s * 0.12, h / 2);
  if (seg[2]) g.fillRect(x + w - s * 0.12, y + h / 2, s * 0.12, h / 2);
  if (seg[3]) g.fillRect(x, y + h - s * 0.14, w, s * 0.14);
  if (seg[4]) g.fillRect(x, y + h / 2, s * 0.12, h / 2);
  if (seg[5]) g.fillRect(x, y, s * 0.12, h / 2);
  if (seg[6]) g.fillRect(x, y + h / 2 - s * 0.07, w, s * 0.14);
}

export function arenaKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: pista de tierra con círculos pintados, arena rastrillada y explanada de servicio ---
  const ring = tex((g) => {
    g.fillStyle = "#6b4a38"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { const v = Math.random() > 0.5 ? 40 : 210; g.fillStyle = `rgba(${v},${v - 30},${v - 60},${Math.random() * 0.06})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), Math.random() < 0.3 ? 2 : 1, 1); }
    g.strokeStyle = "rgba(232,226,206,0.55)"; g.lineWidth = 2.5;
    g.beginPath(); g.arc(32, 32, 25, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.4; g.beginPath(); g.arc(32, 32, 15, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "rgba(232,226,206,0.5)"; g.fillRect(30, 2, 4, 10); g.fillRect(30, 52, 4, 10);
  });
  const sand = tex((g) => {
    g.fillStyle = "#8f6f4c"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 520; i++) { const v = 90 + Math.floor(Math.random() * 100); g.fillStyle = `rgb(${v + 24},${v + 4},${v - 18})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    // rastro del rastrillo
    for (let y = 3; y < 64; y += 9) { g.strokeStyle = "rgba(60,42,28,0.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 2); g.stroke(); }
  });
  const apron = tex((g) => {
    g.fillStyle = "#4a4b48"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 200; i++) { const v = Math.random() > 0.5 ? 200 : 10; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "rgba(0,0,0,0.4)"; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2); g.fillRect(0, 0, 2, 64);
    g.fillStyle = "#c9a53a"; g.fillRect(0, 7, 64, 3);
    g.fillStyle = "rgba(230,225,210,0.7)"; glyph(g, 6, 16, 2, 9, "rgba(230,225,210,0.7)"); glyph(g, 14, 16, 1, 9, "rgba(230,225,210,0.7)");
  });
  // --- paredes: muro de grada con número, valla de patrocinio y bahía de servicio ---
  const standWall = tex((g) => {
    g.fillStyle = "#7d786d"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 220; i++) { const v = Math.random() > 0.5 ? 210 : 40; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
    // encofrado: juntas horizontales y agujas verticales
    g.fillStyle = "rgba(0,0,0,0.28)"; for (let y = 20; y < 64; y += 21) g.fillRect(0, y, 64, 2);
    g.fillStyle = "rgba(255,255,255,0.08)"; for (let y = 22; y < 64; y += 21) g.fillRect(0, y, 64, 1);
    g.fillStyle = "rgba(0,0,0,0.20)"; for (let x = 0; x < 64; x += 32) g.fillRect(x, 0, 1, 64);
    // banda pintada con cifra de la grada
    g.fillStyle = "#5b2430"; g.fillRect(0, 4, 64, 13);
    glyph(g, 28, 5, 7, 11, "rgba(236,230,214,0.85)");
    g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, 60, 64, 4);
  });
  const barrierWall = tex((g) => {
    g.fillStyle = "#5d5a52"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3);
    // valla metálica en la mitad alta
    g.strokeStyle = "rgba(190,190,180,0.35)"; g.lineWidth = 1;
    for (let x = 0; x < 64; x += 5) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, 30); g.stroke(); }
    for (let y = 0; y < 30; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    // franja de patrocinio con bloques (sin texto legible)
    g.fillStyle = "#2a6a68"; g.fillRect(0, 32, 64, 14);
    g.fillStyle = "#e8e2d4"; for (let x = 4; x < 58; x += 8) g.fillRect(x, 36, 5, 6);
    g.fillStyle = "#c9a53a"; g.fillRect(0, 47, 64, 3);
  });
  const bayWall = tex((g) => {
    g.fillStyle = "#4c4a45"; g.fillRect(0, 0, 64, 64);
    // lamas de ventilación de la bahía
    for (let y = 6; y < 46; y += 5) { g.fillStyle = "#26251f"; g.fillRect(4, y, 56, 3); g.fillStyle = "rgba(255,255,255,0.09)"; g.fillRect(4, y, 56, 1); }
    g.fillStyle = "#33312c"; g.fillRect(0, 0, 3, 64); g.fillRect(61, 0, 3, 64);
    g.fillStyle = "#15140f"; g.fillRect(28, 48, 8, 16); // rendija de puerta
    // banda amarilla y negra
    for (let x = 0; x < 64; x += 10) { g.fillStyle = x % 20 ? "#d8b234" : "#1c1a16"; g.fillRect(x, 55, 10, 6); }
  });
  const wallTex = [standWall, barrierWall, bayWall];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x1a1424, roughness: 1 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8a857a, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2c2a26, roughness: 0.9 });

  const person = (up: boolean) => {
    const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => g.rotateX(rx).rotateZ(rz).translate(x, y, z);
    // (~45 triángulos: hay unas 250 personas por sala)
    const parts = [at(new THREE.CylinderGeometry(0.21, 0.16, 0.5, 6, 1, true), 0, 0.3, 0), at(new THREE.ConeGeometry(0.21, 0.17, 6, 1, true), 0, 0.635, 0), at(new THREE.IcosahedronGeometry(0.14, 0), 0, 0.8, 0.02)];
    if (up) for (const s of [-1, 1]) parts.push(at(new THREE.CylinderGeometry(0.05, 0.055, 0.5, 3, 1, true), s * 0.24, 0.8, 0, 0, -s * 0.25)); else parts.push(at(new THREE.BoxGeometry(0.34, 0.13, 0.34), 0, 0.1, 0.24));
    const flat = parts.map((p) => p.index ? p.toNonIndexed() : p), out = mergeGeometries(flat)!; for (const p of [...parts, ...flat]) p.dispose(); return out;
  };
  const fanGeo = person(false), fanUp = person(true);
  const cityMat = towerMaterial(TOWER_LOOKS.arena);

  return {
    id: "arena",
    heightScale: 1.18,
    wallModule: 5.5,
    wallVariants: 3,
    floorVariants: 3,
    openSky: true,
    parapet: 1.6,
    corridorH: 4.1,
    tint: 0xffb8e0,
    background: 0x3a2044,
    sky: SKIES.arena,
    fog: { color: 0x3a2044, density: 0.004 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? sand : v === 2 ? apron : ring).clone();
        t.repeat.set(Math.max(1, Math.round(w / 3.6)), Math.max(1, Math.round(d / 3.6))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.96, metalness: 0.02 });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / 5.5)), Math.max(1, Math.round(h / 2.6))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.06 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // Peto de estadio: zócalo, pasamanos y banderines; los postes de la valla marcan el módulo de 5,5 m.
      const { box } = world;
      const inner = s.fixed + s.inward * 0.16;
      if (s.alongX) box(s.len, 0.34, 0.34, s.x, 0.17, inner, concrete, false);
      else box(0.34, 0.34, s.len, inner, 0.17, s.z, concrete, false);
      // pasamanos superior
      if (s.alongX) { box(s.len, 0.09, 0.09, s.x, s.h + 0.88, s.fixed, dark, false); for (let t = -s.len / 2 + 2.75; t < s.len / 2; t += 5.5) box(0.08, 0.9, 0.08, s.x + t, s.h + 0.44, s.fixed, dark, false); }
      else { box(0.09, 0.09, s.len, s.fixed, s.h + 0.88, s.z, dark, false); for (let t = -s.len / 2 + 2.75; t < s.len / 2; t += 5.5) box(0.08, 0.9, 0.08, s.fixed, s.h + 0.44, s.z + t, dark, false); }
      // banderines alternos (pequeños, quietos; el color los hace legibles)
      const cols = [0xe8567a, 0x3fd0d8, 0xe8c04a];
      for (let t = -s.len / 2 + 1.4, i = 0; t < s.len / 2 - 0.6; t += 2.6, i++) {
        const c = cols[(i + s.variant) % cols.length];
        if (s.alongX) box(1.1, 0.42, 0.03, s.x + t, s.h + 1.25, s.fixed, world.glow(c, 0.35), false);
        else box(0.03, 0.42, 1.1, s.fixed, s.h + 1.25, s.z + t, world.glow(c, 0.35), false);
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // Boca de túnel: marco grueso de hormigón con banda de aviso y número de túnel.
      const { box } = world;
      const h = Math.min(d.h, 3.6), half = d.width / 2 + 0.4;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.16);
        if (d.alongX) box(0.6, h, 0.5, x, y, z, concrete); else box(0.5, h, 0.6, x, y, z, concrete);
        const [x2, y2, z2] = at(s * half, 0.55, 0.36);
        if (d.alongX) box(0.64, 0.5, 0.06, x2, y2, z2, world.glow(0xd8b234, 0.5)); else box(0.06, 0.5, 0.64, x2, y2, z2, world.glow(0xd8b234, 0.5));
      }
      const [lx, ly, lz] = at(0, h + 0.34, 0.16);
      if (d.alongX) box(d.width + 1.6, 0.7, 0.55, lx, ly, lz, concrete, false); else box(0.55, 0.7, d.width + 1.6, lx, ly, lz, concrete, false);
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // Gradas escalonadas en los cuatro lados, público y torres de focos en las esquinas.
      const { box, O, g } = world, { cx, cz, w, d } = room;
      const par = 1.6;
      /** Una persona del público, sentada y mirando al foso: cabeza, tronco y piernas; algunas con el brazo en alto. */
      const fan = (x: number, y: number, z: number, ry: number, t: number, i: number) => {
        const m = new THREE.Mesh(hash(t, i * 3) < 0.25 ? fanUp : fanGeo, world.glow([0x3a3340, 0x2f3a3e, 0x46303a, 0x39404f][Math.floor(hash(t, i) * 4)])); m.position.set(O.x + x, y, O.z + z); m.rotation.y = ry + (hash(i, t) - 0.5) * 0.5; m.scale.setScalar(0.92 + hash(t, 7) * 0.16); g.add(m);
      };
      const tier = (alongX: boolean, side: number, len: number) => {
        for (let i = 0; i < 4; i++) {
          const off = 0.55 + i * 1.05, yTop = par + 0.35 + i * 0.62;
          const y = yTop - 0.31;
          if (alongX) {
            box(len, 0.62, 1.0, cx, y, cz + side * (d / 2 - off), i % 2 ? concrete : world.glow(0x6e6a60));
            // público: bloques de hombros y cabezas
            for (let t = -len / 2 + 0.8; t < len / 2 - 0.4; t += 1.3) {
              if (hash(t, i + side) < 0.32) continue;
              fan(cx + t, yTop, cz + side * (d / 2 - off), side > 0 ? Math.PI : 0, t, i);
            }
          } else {
            box(1.0, 0.62, len, cx + side * (w / 2 - off), y, cz, i % 2 ? concrete : world.glow(0x6e6a60));
            for (let t = -len / 2 + 0.8; t < len / 2 - 0.4; t += 1.3) {
              if (hash(t, i + side) < 0.32) continue;
              fan(cx + side * (w / 2 - off), yTop, cz + t, side > 0 ? -Math.PI / 2 : Math.PI / 2, t, i);
            }
          }
        }
      };
      tier(true, 1, w - 1); tier(true, -1, w - 1); tier(false, 1, d - 1); tier(false, -1, d - 1);
      // cuerpo del estadio bajo el foso y dos torres vecinas: las salas no flotan en la noche
      const list: Tower[] = [{ x: O.x + cx, z: O.z + cz, w: w + 1.4, d: d + 1.4, top: -0.25, bottom: -30, seed: room.i * 7 + 3, roof: false }];
      for (const k of [0, 1]) { const a = hash(room.i * 5 + k, 3) * Math.PI * 2, R = 62 + hash(room.i, k * 9) * 26; list.push({ x: O.x + cx + Math.cos(a) * R, z: O.z + cz + Math.sin(a) * R, w: 12 + hash(k, room.i) * 8, d: 12, top: 8 + hash(room.i * 3, k) * 26, bottom: -30, seed: room.i * 11 + k }); }
      const far = new THREE.Mesh(towerGeometry(list), cityMat); far.userData.noMerge = true; far.raycast = () => {}; g.add(far);
      // torres de focos en dos esquinas con el haz barriendo despacio (cono translúcido, sin luz real)
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide });
      for (const [sx, sz] of [[-1, -1], [1, 1]] as const) {
        const px = cx + sx * (w / 2 - 2.2), pz = cz + sz * (d / 2 - 2.2);
        box(0.28, 7.4, 0.28, px, 3.7, pz, dark, false);
        box(2.2, 0.22, 0.22, px, 7.3, pz, dark, false);
        const head = new THREE.Group(); head.position.set(O.x + px, 7.1, O.z + pz); g.add(head);
        const lum = new LumBatch(); for (const i of [0, 1, 2]) lum.put("flood", { low: settings.quality !== "high" }, -0.75 + i * 0.75, 0, 0.1, 0, { tint: 0xfff0c8, room: room.i }, 0.6);
        for (const m of lum.finish()) { m.userData.noMerge = true; head.add(m); }
        const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 9, 12, 1, true), beamMat);
        beam.position.y = -4.5; beam.rotation.x = Math.PI; beam.userData.noMerge = true; head.add(beam);
        head.userData.noMerge = true;
        world.tick((t) => { head.rotation.y = Math.sin(t * 0.22 + sx + sz) * 0.9; lum.update(0); });
      }
      void h;
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], h: number) {
      // Marcador holográfico: panel con cifras sobre postes en el lado opuesto a la puerta, más un aro que gira.
      if (room.w < 18 || room.d < 18) return;
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 3.2), bz = cz + sz * (d / 2 - 3.2);
      const alongX = sx !== 0;
      const bw = 10, bh = 4.4, by = Math.min(h - 1.5, 6.4);
      const c = document.createElement("canvas"); c.width = 128; c.height = 64;
      const gg = c.getContext("2d")!;
      gg.fillStyle = "#150e1e"; gg.fillRect(0, 0, 128, 64);
      gg.fillStyle = "#2a1740"; gg.fillRect(3, 3, 122, 30);
      glyph(gg, 14, 6, 3, 22, "#ff8ac8"); glyph(gg, 28, 6, 7, 22, "#ff8ac8");
      gg.fillStyle = "#3fd0d8"; gg.fillRect(58, 10, 6, 18); gg.fillStyle = "#ffd050"; gg.fillRect(80, 10, 6, 18);
      gg.fillStyle = "#c8ffe8"; gg.fillRect(96, 10, 6, 18); gg.fillStyle = "#3a2b4a"; gg.fillRect(3, 36, 122, 25);
      gg.fillStyle = "#ffd050"; for (let x = 8; x < 120; x += 9) gg.fillRect(x, 42, 6, 4);
      gg.fillStyle = "#3fd0d8"; for (let x = 8; x < 120; x += 9) gg.fillRect(x, 50, 6, 4);
      const screenTex = new THREE.CanvasTexture(c); screenTex.colorSpace = THREE.SRGBColorSpace;
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
      screen.position.set(O.x + bx, by, O.z + bz);
      screen.rotation.y = alongX ? sx * Math.PI / 2 : (sz > 0 ? Math.PI : 0);
      screen.userData.noMerge = true; g.add(screen);
      // estructura del marcador
      for (const t of [-1, 1]) {
        if (alongX) world.box(0.3, by, 0.3, bx, by / 2, bz + t * (bw / 2 - 0.6), dark, false);
        else world.box(0.3, by, 0.3, bx + t * (bw / 2 - 0.6), by / 2, bz, dark, false);
      }
      // aro holográfico sobre el ruedo: gira despacio y se ve desde la puerta
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.09, 8, 40), world.glow(0xff8ac8, 1.0));
      ring.position.set(O.x + cx, Math.min(h - 2, 7), O.z + cz); ring.rotation.x = Math.PI / 2;
      ring.userData.noMerge = true; g.add(ring);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), world.glow(0x3fd0d8, 0.9));
      core.position.copy(ring.position); core.userData.noMerge = true; g.add(core);
      world.tick((t) => { ring.rotation.z = t * 0.7; core.rotation.y = t * 1.4; core.position.y = Math.min(h - 2, 7) + Math.sin(t * 1.3) * 0.15; });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box } = world;
      const h = c.h, w = c.w, d = c.d, top = y0 + h, kind = c.kind ?? "crate";
      const band = world.glow(0x2a6a68), stone = world.glow(0x7d786d), steel = world.glow(0x4a4842), warn = world.glow(0xd8b234, 0.5);
      if (kind === "crate") {
        // cajones de material del ruedo con banda de patrocinio
        box(w, h, d, c.x, y0 + h / 2, c.z, stone);
        box(w + 0.04, 0.28, d + 0.04, c.x, top - 0.14, c.z, band, false);
        box(w + 0.06, 0.07, d + 0.06, c.x, top + 0.02, c.z, steel, false);
      } else if (kind === "pillar") {
        // poste de valla con banderín
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.08, 0.16, d + 0.08, c.x, y0 + 0.1, c.z, stone, false);
        box(w * 0.7, 0.9, 0.05, c.x, top + 0.45, c.z, world.glow(0xe8567a, 0.4), false);
      } else if (kind === "barrier") {
        // barrera de hormigón con franja amarilla
        box(w, h, d, c.x, y0 + h / 2, c.z, stone);
        box(w + 0.05, 0.16, d + 0.05, c.x, top - 0.36, c.z, warn, false);
      } else if (kind === "rack") {
        // jaula de equipo: caja calada
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        for (let y = y0 + 0.3; y < top - 0.1; y += 0.5) box(w * 0.86, 0.05, d * 0.86, c.x, y, c.z, world.glow(0x27251f), false);
      } else if (kind === "platform" || kind === "step") {
        // grada de obra / plataforma de andamio
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.05, 0.07, d + 0.05, c.x, top - 0.02, c.z, warn, false);
      } else if (kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, steel);
        box(w + 0.06, 0.08, d + 0.06, c.x, y0 + h - 0.04, c.z, world.glow(0xff8ac8, 0.6), false);
      } else if (kind === "wall" || kind === "notch") {
        box(w, h, d, c.x, y0 + h / 2, c.z, stone);
        box(w + 0.05, 0.3, d + 0.05, c.x, 1.1, c.z, band, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, stone);
        box(w + 0.04, 0.1, d + 0.04, c.x, top + 0.02, c.z, steel, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[], _hazard) {
      // Plataformas de salto: discos que lanzan al jugador hacia el ruedo. No son camino obligatorio.
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 22 || room.d < 22) return;
      const { cx, cz, w, d } = room, O = world.O;
      const far = (x: number, z: number) => {
        for (const sd of doors) {
          const px = sd === "e" ? cx + w / 2 : sd === "w" ? cx - w / 2 : cx;
          const pz = sd === "n" ? cz + d / 2 : sd === "s" ? cz - d / 2 : cz;
          if (Math.hypot(px - x, pz - z) < 7) return false;
        }
        return true;
      };
      const spots: [number, number][] = [[cx - w * 0.3, cz + d * 0.28], [cx + w * 0.3, cz - d * 0.28], [cx + w * 0.3, cz + d * 0.28]];
      let built = 0;
      for (const [px, pz] of spots) {
        if (built >= 2 || !far(px, pz)) continue;
        built++;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.22, 20), world.glow(0x2a2a33));
        base.position.set(O.x + px, 0.11, O.z + pz); base.userData.noMerge = true; world.g.add(base);
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 20), world.glow(0xff8ac8, 0.8));
        pad.position.set(O.x + px, 0.24, O.z + pz); pad.userData.noMerge = true; world.g.add(pad);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 6, 26), world.glow(0xffd050, 0.7));
        rim.rotation.x = Math.PI / 2; rim.position.set(O.x + px, 0.26, O.z + pz); rim.userData.noMerge = true; world.g.add(rim);
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 4), world.glow(0xfff0c8, 0.7));
        arrow.position.set(O.x + px, 1.05, O.z + pz); arrow.userData.noMerge = true; world.g.add(arrow);
        let cd = 0;
        world.tick((t, dt) => {
          cd = Math.max(0, cd - dt);
          rim.scale.setScalar(1 + Math.sin(t * 2.2 + px) * 0.05);
          arrow.position.y = 1.05 + Math.sin(t * 1.8 + pz) * 0.12;
          arrow.rotation.y = t * 1.5;
          const p = world.player();
          if (cd <= 0 && p.y < 1.2 && Math.hypot(p.x - (O.x + px), p.z - (O.z + pz)) < 1.15) {
            cd = 1.1;
            const lx = px - cx, lz = pz - cz, L = Math.hypot(lx, lz) || 1;
            world.launch(10.5, (lx / L) * 5.5, (lz / L) * 5.5);
          }
        });
      }
    },
  };
}
