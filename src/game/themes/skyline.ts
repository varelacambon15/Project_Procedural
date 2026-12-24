// Azoteas: al aire libre… en apariencia: de noche y dentro de un plató (cúpula de pantallas, sky.ts). Petos bajos, edificios lejanos, climatizadoras/depósitos/chimeneas, antena y cartel
// (emblema), aspas que giran y rachas de viento con aviso. Sin techo: el cielo es el fondo y la niebla lejana.
import { settings } from "../settings";
import { TOWER_LOOKS, towerGeometry, towerMaterial, type Tower } from "../towers";
import { SKIES } from "../sky";
import * as THREE from "three";
import { t as tr } from "../../i18n";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";
import { compacta } from "../merge";
import { paintedTex as tex } from "../paintedtex";


/** Azoteas de noche: los colores de día, bajados y fríos (la luz la ponen las farolas y los rótulos). */
const NOCHE = 0x76859c, NK = new THREE.Color(NOCHE), CN = new THREE.Color();
const noche = (world: ThemeWorld, c: number) => world.glow(CN.set(c).multiply(NK).getHex());

export function skylineKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  const pavers = tex((g) => {
    g.fillStyle = "#9a958c"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 200; i++) { const v = Math.random() > 0.5 ? 220 : 90; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.strokeStyle = "#5f5a52"; g.lineWidth = 2;
    for (let x = 0; x <= 64; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
    for (let y = 0; y <= 64; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    g.fillStyle = "#6e6a62"; g.fillRect(0, 31, 64, 1); g.fillRect(31, 0, 1, 64);
  });
  const gravel = tex((g) => {
    g.fillStyle = "#7d786f"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { const v = Math.random() > 0.5 ? 150 : 70; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), Math.random() < 0.3 ? 2 : 1, 1); }
  });
  const decking = tex((g) => {
    g.fillStyle = "#8a8276"; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 8) { g.fillStyle = x % 16 ? "#968d80" : "#7c7468"; g.fillRect(x, 0, 7, 64); g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(x + 7, 0, 1, 64); }
    for (let i = 0; i < 60; i++) { g.fillStyle = "rgba(0,0,0,0.10)"; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 4, 1); }
  });
  const parapets = [
    tex((g) => { // hormigón liso con manchas
      g.fillStyle = "#8d8a82"; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 180; i++) { const v = Math.random() > 0.5 ? 190 : 60; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 2, 1); }
      g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(0, 58, 64, 6);
    }),
    tex((g) => { // panel prefabricado con rejillas de ventilación
      g.fillStyle = "#7f8079"; g.fillRect(0, 0, 64, 64);
      g.fillStyle = "rgba(0,0,0,0.35)"; for (let x = 2; x < 64; x += 16) g.fillRect(x, 0, 1, 64);
      for (let x = 5; x < 60; x += 16) for (let y = 10; y < 58; y += 7) { g.fillStyle = "#2b2d2b"; g.fillRect(x, y, 9, 3); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(x, y, 9, 1); }
    }),
    tex((g) => { // ladrillo claro con albardilla
      g.fillStyle = "#8e7361"; g.fillRect(0, 0, 64, 64);
      for (let row = 0, y = 0; y < 58; y += 7, row++) for (let x = (row % 2) * -6; x < 64; x += 12) { const v = 110 + Math.floor(Math.random() * 22); g.fillStyle = `rgb(${v + 20},${v},${v - 10})`; g.fillRect(x + 1, y + 1, 10, 5); }
      g.fillStyle = "#b6b0a4"; g.fillRect(0, 0, 64, 5);
    }),
  ];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x9fb0c4, roughness: 1 });
  // cartel: bloques de color plano (sin destellos)
  const bill = tex((g) => {
    g.fillStyle = "#1b2430"; g.fillRect(0, 0, 128, 64);
    g.fillStyle = "#ff4a8a"; g.fillRect(8, 10, 112, 18);
    g.fillStyle = "#3fd0d8"; g.fillRect(8, 36, 70, 8);
    g.fillStyle = "#ffd050"; g.fillRect(84, 36, 36, 8);
    g.fillStyle = "#e8eef6"; for (let x = 10; x < 118; x += 6) g.fillRect(x, 52, 4, 4);
  }, 128, 64);
  const billMat = new THREE.MeshBasicMaterial({ map: bill, toneMapped: false });
  const cityMat = towerMaterial(TOWER_LOOKS.skyline);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x4c5562, roughness: 0.95 });

  return {
    id: "skyline",
    heightScale: 0.92,
    wallModule: 4,
    wallVariants: 3,
    floorVariants: 3,
    openSky: true,
    parapet: 1.15,
    corridorH: 3.4,
    tint: 0xbfe0ff,
    background: 0x23434f,
    sky: SKIES.skyline,
    fog: { color: 0x23434f, density: 0.006 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? gravel : v === 2 ? decking : pavers).clone();
        t.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(d / 3))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0.04, color: NOCHE });
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = parapets[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / 3)), Math.max(1, Math.round(h / 1.4))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0.02, color: NOCHE });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // albardilla de piedra sobre el peto y barandilla metálica encima: silueta de azotea
      const { box } = world;
      const top = s.h;
      if (s.alongX) {
        box(s.len, 0.16, 0.55, s.x, top + 0.08, s.fixed, noche(world, 0xb8b2a6), false);
        for (let t = -s.len / 2 + 1; t < s.len / 2; t += 3) box(0.06, 1.0, 0.06, s.x + t, top + 0.6, s.fixed, noche(world, 0x3a3f44), false);
        box(s.len, 0.06, 0.06, s.x, top + 1.1, s.fixed, noche(world, 0x3a3f44), false);
      } else {
        box(0.55, 0.16, s.len, s.fixed, top + 0.08, s.z, noche(world, 0xb8b2a6), false);
        for (let t = -s.len / 2 + 1; t < s.len / 2; t += 3) box(0.06, 1.0, 0.06, s.fixed, top + 0.6, s.z + t, noche(world, 0x3a3f44), false);
        box(0.06, 0.06, s.len, s.fixed, top + 1.1, s.z, noche(world, 0x3a3f44), false);
      }
    },
    doorFrame(world: ThemeWorld, d) {
      // marco metálico sencillo de salida a la azotea
      const { box } = world;
      for (const s of [-1, 1]) {
        const a = s * (d.width / 2 + 0.16);
        if (d.alongX) box(0.3, d.h, 0.3, d.x + a, d.h / 2, d.z + d.inward * 0.1, noche(world, 0x4a5058)); else box(0.3, d.h, 0.3, d.x + d.inward * 0.1, d.h / 2, d.z + a, noche(world, 0x4a5058));
      }
      if (d.alongX) box(d.width + 0.9, 0.25, 0.3, d.x, d.h + 0.1, d.z + d.inward * 0.1, noche(world, 0x4a5058)); else box(0.3, 0.25, d.width + 0.9, d.x + d.inward * 0.1, d.h + 0.1, d.z, noche(world, 0x4a5058));
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number, doors: readonly DoorSide[]) {
      const { box } = world, { cx, cz, w, d } = room;
      // edificios lejanos: la silueta de la ciudad; sin colisión ni luces
      const r = (n: number) => Math.abs(Math.sin(n * 12.9898 + cx * 78.233 + cz * 37.719) * 43758.5453) % 1;
      // (torres enteras hasta la bruma, y el edificio que hay debajo de esta azotea: nada flota ni se ve cortado)
      const list: Tower[] = [{ x: world.O.x + cx, z: world.O.z + cz, w: w + 1.2, d: d + 1.2, top: -0.25, bottom: -75, seed: room.i * 7 + 3, roof: false }];
      for (const [s, dx, dz] of [["n", 0, 1], ["s", 0, -1], ["e", 1, 0], ["w", -1, 0]] as const) {
        if (doors.includes(s)) continue;
        for (let i = -1; i <= 1; i++) {
          if (i === 0) continue; // (nunca en el eje de un pasillo: taparía la vista desde la entrada)
          const dist = 42 + r(i + 3) * 26, bw = 11 + r(i + 17) * 10;
          list.push({ x: world.O.x + cx + dx * (w / 2 + dist) + (dx === 0 ? i * (w / 3 + 6) : 0), z: world.O.z + cz + dz * (d / 2 + dist) + (dz === 0 ? i * (d / 3 + 6) : 0), w: bw, d: 10 + r(i + 23) * 9, top: 12 + r(i + 11) * 40, bottom: -75, seed: i * 5 + cx + cz * 3 });
        }
      }
      const far = new THREE.Mesh(towerGeometry(list), cityMat); far.userData.noMerge = true; far.raycast = () => {}; world.g.add(far);
      // equipos de azotea junto a paredes sin puerta
      const corners: [DoorSide, number, number][] = [["n", 0, 1], ["s", 0, -1], ["e", 1, 0], ["w", -1, 0]];
      for (const [s, dx, dz] of corners) {
        if (doors.includes(s)) continue;
        const px = cx + dx * (w / 2 - 4.5) + (dx === 0 ? w / 4 : 0), pz = cz + dz * (d / 2 - 4.5) + (dz === 0 ? d / 4 : 0);
        if (r(px * 3 + pz) < 0.5) {
          // climatizadora
          box(2.4, 1.1, 1.6, px, 0.55, pz, noche(world, 0x7a8088));
          for (let k = 0; k < 4; k++) box(0.1, 0.9, 1.4, px - 0.9 + k * 0.6, 1.15, pz, noche(world, 0x3a3f44), false);
        } else {
          // depósito cilíndrico sobre patas
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 12), noche(world, 0x6e747c));
          tank.position.set(world.O.x + px, 1.9, world.O.z + pz); world.g.add(tank);
          for (const [sx, sz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) box(0.12, 0.9, 0.12, px + sx, 0.45, pz + sz, noche(world, 0x3a3f44), false);
        }
      }
      // chimenea de ventilación
      const chx = cx + (r(cx) - 0.5) * (w - 10), chz = cz + (r(cz) - 0.5) * (d - 10);
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3.2, 10), noche(world, 0x8a8175));
      chimney.position.set(world.O.x + chx, 1.6, world.O.z + chz); world.g.add(chimney);
      void h;
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // antena + cartel gigante en la pared opuesta a la entrada, con aspa de climatización girando
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 3), bz = cz + sz * (d / 2 - 3);
      const mastMat = noche(world, 0x4a5058);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 16, 8), mastMat);
      mast.position.set(O.x + bx, 8, O.z + bz); g.add(mast);
      world.box(1.6, 0.5, 1.6, bx, 0.25, bz, mastMat, true); // base con colisión
      for (let y = 3; y < 15; y += 3) world.box(1.1, 0.08, 1.1, bx, y, bz, noche(world, 0x2f343a), false);
      // baliza de la antena (parpadeo lento, sin destellos)
      world.lamp?.("beacon", { body: "red", low: settings.quality === "low" }, bx, 16, bz, 0, { tint: 0xff4030, room: room.i }, -Math.PI / 2);
      // cartel sobre estructura
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.2), billMat);
      const face = door === "e" || door === "w" ? (door === "e" ? -Math.PI / 2 : Math.PI / 2) : (door === "n" ? Math.PI : 0);
      panel.position.set(O.x + bx - sx * 1.2, 6.4, O.z + bz - sz * 1.2); panel.rotation.y = face; g.add(panel);
      // caja del cartel: marco, trasera, tornapuntas al mástil y tres bañadores desde el larguero de abajo
      const nx = Math.sin(face), nz = Math.cos(face), rx = Math.cos(face), rz = -Math.sin(face), px = bx - sx * 1.2, pz = bz - sz * 1.2;
      const bar = (u: number, y: number, v: number, lu: number, hh: number, lv: number) => world.box(Math.abs(rx) > 0.5 ? lu : lv, hh, Math.abs(rx) > 0.5 ? lv : lu, px + rx * u + nx * v, y, pz + rz * u + nz * v, mastMat, false);
      bar(0, 6.4, -0.12, 9.1, 4.3, 0.16); for (const s of [-1, 1]) { bar(0, 6.4 + s * 2.16, 0, 9.4, 0.16, 0.34); bar(s * 4.6, 6.4, 0, 0.16, 4.4, 0.34); bar(s * 2.6, 5.2, -0.3, 0.12, 6.4, 0.12); } bar(0, 4.0, 0.3, 8.6, 0.1, 0.6);
      for (const u of [-2.8, 0, 2.8]) world.lamp?.("flood", { low: settings.quality === "low" }, px + rx * u + nx * 0.62, 3.95, pz + rz * u + nz * 0.62, face + Math.PI, { tint: 0xfff0d0, k: 0.7, room: room.i }, -0.9);
      // aspa de ventilación que gira
      const fan = new THREE.Group(); fan.position.set(O.x + bx + 2.6, 2.2, O.z + bz);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.3), noche(world, 0x9aa0a6)); b.rotation.z = (i * Math.PI) / 2; b.userData.noMerge = true; fan.add(b); }
      g.add(compacta(fan));
      world.tick((_t, dt) => { fan.rotation.y += dt * 4.2; });
      // banderines que se mecen (aviso visual de viento)
      const flags: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.6), new THREE.MeshBasicMaterial({ color: 0x7c2c1e, side: THREE.DoubleSide }));
        f.position.set(O.x + bx - 3 + i * 1.6, 10.5 - (i % 2) * 0.4, O.z + bz + 0.1); f.userData.noMerge = true; g.add(f); flags.push(f);
      }
      world.tick((t) => { for (const f of flags) f.rotation.y = Math.sin(t * 3 + f.position.x) * 0.5; });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const dark = noche(world, 0x5a6068), light = noche(world, 0x9aa0a8), rail = noche(world, 0x3a3f44);
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d, kind = c.kind ?? "crate";
      const hsh = Math.abs(Math.sin(c.x * 12.9 + c.z * 78.2)) % 1;
      if (kind === "crate") {
        if (hsh < 0.5) {
          // climatizadora: caja con rejillas y ventilador
          box(w, h, d, c.x, y0 + h / 2, c.z, light);
          for (let i = 0; i < 4; i++) box(w * 0.9, 0.05, 0.02, c.x, y0 + 0.18 + i * 0.18, c.z + d / 2, dark, false);
          const fan = new THREE.Mesh(new THREE.CylinderGeometry(Math.min(w, d) * 0.28, Math.min(w, d) * 0.28, 0.06, 10), rail);
          fan.rotation.x = Math.PI / 2; fan.position.set(O.x + c.x, top + 0.03, O.z + c.z); g.add(fan);
        } else {
          // depósito de agua sobre patas
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.45, h * 0.85, 12), light);
          tank.position.set(O.x + c.x, y0 + h * 0.55, O.z + c.z); g.add(tank);
          for (const [sx, sz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) box(0.12, h * 0.4, 0.12, c.x + sx * w, y0 + h * 0.2, c.z + sz * d, dark, false);
          // colisión de la caja envolvente
          box(w * 0.9, h * 0.85, d * 0.9, c.x, y0 + h * 0.45, c.z, dark, true);
        }
      } else if (kind === "pillar") {
        // chimenea de ladrillo
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.55, h, 10), noche(world, 0x8e7361));
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        box(w * 0.8, h, d * 0.8, c.x, y0 + h / 2, c.z, noche(world, 0x8e7361));
        box(w * 0.9, 0.18, d * 0.9, c.x, y0 + h - 0.1, c.z, rail, false);
      } else if (kind === "rack") {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 12), light);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        box(w, h, d, c.x, y0 + h / 2, c.z, light);
        box(w + 0.05, 0.08, d + 0.05, c.x, y0 + h * 0.7, c.z, dark, false);
      } else if (kind === "platform" || kind === "step" || kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, kind === "deck" ? noche(world, 0x8a8276) : concrete);
        if (kind !== "step") {
          const along = w > d, L = along ? w : d;
          for (let t = -L / 2 + 1; t < L / 2; t += 2.2) box(0.05, 1.0, 0.05, along ? c.x + t : c.x + w / 2, top + 0.5, along ? c.z + d / 2 : c.z + t, rail, false);
          box(along ? w : 0.05, 0.05, along ? 0.05 : d, along ? c.x : c.x + w / 2, top + 1.0, along ? c.z + d / 2 : c.z, rail, false);
        }
      } else if (kind === "barrier") {
        box(w, h, d, c.x, y0 + h / 2, c.z, concrete);
        box(w + 0.02, 0.12, d * 0.5, c.x, top + 0.06, c.z, noche(world, 0xb8b2a6), false);
      } else {
        // caseta de azotea / muro: hormigón con remate y rejilla
        box(w, h, d, c.x, y0 + h / 2, c.z, concrete);
        box(w + 0.06, 0.12, d + 0.06, c.x, top + 0.05, c.z, noche(world, 0xb8b2a6), false);
        box(w * 0.6, 0.06, 0.04, c.x, y0 + h * 0.7, c.z + d / 2, dark, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom) {
      if (!SIGNATURE_HAZARDS) return;
      // rachas: empujan de lado cada ~9 s con aviso en pantalla; nunca son la única vía (solo desplazan)
      let last = -99;
      world.tick((t) => {
        if (t - last < 9) return;
        const p = world.player();
        if (Math.abs(p.x - (world.O.x + room.cx)) > room.w / 2 || Math.abs(p.z - (world.O.z + room.cz)) > room.d / 2) return;
        last = t;
        world.toast(tr("rd.gusts"));
        const a = (room.i * 2.399) % (Math.PI * 2);
        world.launch(0, Math.cos(a) * 6, Math.sin(a) * 6);
      });
    },
  };
}
