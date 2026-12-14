// Fundición: naves muy altas de ladrillo oscuro y vigas roblonadas, suelos de chapa/rejilla/canal, cerchas y cadenas,
// crisol que vuelca colada (emblema) y un canal de metal fundido que quema y se cruza por pasarelas. Sin luces nuevas.
import * as THREE from "three";
import type { DoorSide, RaidRoom } from "../raidgen";
import { SIGNATURE_HAZARDS, type ThemeKit, type ThemePalette, type ThemeWorld, type WallSpan } from "./kit";

function tex(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 64, h = 64, emissive = false) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter;
  if (!emissive) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function foundryKit(_pal: ThemePalette): ThemeKit {
  const floors = new Map<string, THREE.MeshStandardMaterial>(), walls = new Map<string, THREE.MeshStandardMaterial>();
  // --- suelos: chapa estriada, rejilla y canal con vetas de metal fundido ---
  const plate = tex((g) => {
    g.fillStyle = "#2e2620"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 220; i++) { const v = Math.random() > 0.5 ? 240 : 10; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.07})`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "rgba(0,0,0,0.45)"; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
    g.fillStyle = "rgba(255,255,255,0.07)"; for (let y = 2; y < 64; y += 16) { for (let x = 2; x < 60; x += 10) g.fillRect(x, y, 6, 1); }
    g.fillStyle = "rgba(0,0,0,0.5)"; for (let x = 0; x < 64; x += 32) { g.fillRect(x, 0, 1, 64); for (let y = 6; y < 64; y += 16) g.fillRect(x + 3, y, 2, 2); }
  });
  const grate = tex((g) => {
    g.fillStyle = "#2e2822"; g.fillRect(0, 0, 64, 64);
    for (let y = 4; y < 64; y += 8) for (let x = 2; x < 60; x += 10) { g.fillStyle = "#15120f"; g.fillRect(x, y, 7, 4); g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(x, y, 7, 1); }
    g.fillStyle = "rgba(0,0,0,0.6)"; for (let x = 0; x < 64; x += 16) g.fillRect(x, 0, 2, 64);
  });
  const channel = tex((g) => {
    g.fillStyle = "#3a302a"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 120; i++) { const v = Math.random() > 0.5 ? 200 : 0; g.fillStyle = `rgba(${v},${v},${v},0.06)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "#1a1410"; g.fillRect(0, 26, 64, 12);
    g.fillStyle = "#ff8a30"; g.fillRect(0, 28, 64, 2); g.fillRect(0, 34, 64, 2);
    g.fillStyle = "#ffd070"; g.fillRect(0, 30, 64, 1);
  });
  const channelE = tex((g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#ff7a20"; g.fillRect(0, 28, 64, 2); g.fillRect(0, 34, 64, 2);
    g.fillStyle = "#ffd070"; g.fillRect(0, 30, 64, 1);
  }, 64, 64, true);
  // --- paredes: ladrillo con viga, ladrillo con horno y caldera roblonada ---
  const brick = (niche: boolean) => tex((g) => {
    g.fillStyle = "#33261f"; g.fillRect(0, 0, 64, 64);
    for (let row = 0, y = 0; y < 64; y += 8, row++) {
      for (let x = (row % 2) * -8; x < 64; x += 16) {
        const v = 34 + Math.floor(Math.random() * 18);
        g.fillStyle = `rgb(${v + 8},${v - 4},${v - 8})`; g.fillRect(x + 1, y + 1, 14, 6);
        if (Math.random() < 0.2) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(x + 2, y + 2, 3, 2); }
      }
    }
    if (niche) {
      // horno: arco rehundido con rescoldo naranja al fondo
      g.fillStyle = "#140c08"; g.beginPath(); g.moveTo(20, 62); g.lineTo(20, 34); g.arc(32, 34, 12, Math.PI, 0); g.lineTo(44, 62); g.closePath(); g.fill();
      g.fillStyle = "#a33a10"; g.fillRect(24, 52, 16, 8); g.fillStyle = "#ff6a20"; g.fillRect(26, 55, 12, 3);
    }
    g.fillStyle = "#3e342b"; g.fillRect(0, 38, 64, 5); // viga de hierro
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fillRect(0, 38, 64, 1);
    g.fillStyle = "#171310"; for (let x = 3; x < 64; x += 11) g.fillRect(x, 39, 2, 2);
  });
  const boiler = tex((g) => {
    g.fillStyle = "#3a332d"; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 260; i++) { const v = Math.random() > 0.6 ? 210 : 0; g.fillStyle = `rgba(${v},${v},${v},0.06)`; g.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1); }
    g.fillStyle = "rgba(0,0,0,0.5)"; for (let x = 0; x < 64; x += 21) g.fillRect(x, 0, 2, 64);
    g.fillStyle = "rgba(255,255,255,0.10)"; for (let x = 1; x < 64; x += 21) g.fillRect(x, 0, 1, 64);
    for (let x = 6; x < 64; x += 21) for (let y = 4; y < 64; y += 9) { g.fillStyle = "#0e0b09"; g.fillRect(x, y, 2, 2); g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(x, y, 1, 1); }
    g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, 54, 64, 10);
  });
  const wallTex = [brick(false), brick(true), boiler];
  const ceilMat = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 1 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.92, metalness: 0.35 });

  return {
    id: "foundry",
    heightScale: 1.4,
    wallModule: 3,
    wallVariants: 3,
    floorVariants: 3,
    corridorH: 6.4,
    tint: 0xffc890,
    background: 0x1a0f09,
    fog: { color: 0x2a1911, density: 0.011 },
    allowDeco: false,
    floor(v, w, d) {
      const k = `${v}:${Math.round(w)}x${Math.round(d)}`;
      let m = floors.get(k);
      if (!m) {
        const t = (v === 1 ? grate : v === 2 ? channel : plate).clone();
        t.repeat.set(Math.max(1, Math.round(w / 2.4)), Math.max(1, Math.round(d / 2.4))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: v === 1 ? 0.75 : 0.55, metalness: 0.55 });
        if (v === 2) { m.emissive = new THREE.Color(0xffffff); m.emissiveMap = channelE.clone(); m.emissiveMap.repeat.copy(t.repeat); m.emissiveMap.needsUpdate = true; m.emissiveIntensity = 0.9; }
        floors.set(k, m);
      }
      return m;
    },
    wall(v, len, h) {
      const k = `${v}:${Math.round(len)}x${Math.round(h)}`;
      let m = walls.get(k);
      if (!m) {
        const t = wallTex[v % 3].clone();
        t.repeat.set(Math.max(1, Math.round(len / 3)), Math.max(1, Math.round(h / 3.2))); t.needsUpdate = true;
        m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.1 });
        walls.set(k, m);
      }
      return m;
    },
    ceiling() { return ceilMat; },
    wallRelief(world: ThemeWorld, s: WallSpan) {
      // viga en I cada módulo y zócalo de acero: silueta vertical de nave industrial
      const { box } = world;
      const inner = s.fixed + s.inward * 0.32;
      for (let t = -s.len / 2 + s.variant * 1.2; t <= s.len / 2 - 1; t += 3) {
        if (Math.abs(t) < 2.2) continue;
        if (s.alongX) { box(0.5, s.h, 0.22, s.x + t, s.h / 2, inner, world.glow(0x2a2420)); box(0.7, 0.25, 0.3, s.x + t, 0.2, inner, world.glow(0x2a2420)); }
        else { box(0.22, s.h, 0.5, inner, s.h / 2, s.z + t, world.glow(0x2a2420)); box(0.3, 0.25, 0.7, inner, 0.2, s.z + t, world.glow(0x2a2420)); }
      }
      // zócalo
      if (s.alongX) box(s.len, 0.5, 0.16, s.x, 0.25, s.fixed + s.inward * 0.1, world.glow(0x1e1914));
      else box(0.16, 0.5, s.len, s.fixed + s.inward * 0.1, 0.25, s.z, world.glow(0x1e1914));
      // cadenas colgando (animadas)
      for (let t = -s.len / 2 + 6; t < s.len / 2 - 3; t += 12) {
        const x = s.alongX ? s.x + t : inner, z = s.alongX ? inner : s.z + t;
        const chain = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), world.glow(0x1c1814));
        chain.position.set(world.O.x + x, s.h - 2.2, world.O.z + z); chain.userData.noMerge = true; world.g.add(chain);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 12), world.glow(0x3a2c20));
        hook.position.set(world.O.x + x, s.h - 3.3, world.O.z + z); hook.userData.noMerge = true; world.g.add(hook);
        world.tick((t0) => { chain.rotation.z = Math.sin(t0 * 0.6 + x) * 0.06; hook.position.x = world.O.x + x + Math.sin(t0 * 0.6 + x) * 0.14; });
      }
    },
    doorFrame(world: ThemeWorld, d) {
      const { box } = world;
      const h = Math.min(d.h, 3.6), half = d.width / 2 + 0.28;
      const at = (a: number, y: number, out: number) => d.alongX ? [d.x + a, y, d.z + d.inward * out] as const : [d.x + d.inward * out, y, d.z + a] as const;
      for (const s of [-1, 1]) {
        const [x, y, z] = at(s * half, h / 2, 0.12);
        if (d.alongX) box(0.5, h, 0.32, x, y, z, world.glow(0x241e18)); else box(0.32, h, 0.5, x, y, z, world.glow(0x241e18));
        const [x2, y2, z2] = at(s * half, 0.35, 0.24);
        if (d.alongX) box(0.56, 0.18, 0.36, x2, y2, z2, world.glow(0xff7a20, 0.6)); else box(0.36, 0.18, 0.56, x2, y2, z2, world.glow(0xff7a20, 0.6));
      }
      const [lx, ly, lz] = at(0, h + 0.2, 0.12);
      if (d.alongX) { box(d.width + 1.1, 0.4, 0.36, lx, ly, lz, world.glow(0x241e18)); box(d.width + 1.0, 0.1, 0.4, lx, ly - 0.22, lz + d.inward * 0.02, world.glow(0xffa040, 0.5)); }
      else { box(0.36, 0.4, d.width + 1.1, lx, ly, lz, world.glow(0x241e18)); box(0.4, 0.1, d.width + 1.0, lx + d.inward * 0.02, ly - 0.22, lz, world.glow(0xffa040, 0.5)); }
    },
    shell(world: ThemeWorld, room: RaidRoom, h: number) {
      // cerchas vistas y puente grúa: el techo de una nave, no un falso techo
      const { box } = world, { cx, cz, w, d } = room;
      for (let x = cx - w / 2 + 4; x <= cx + w / 2 - 2; x += 7) box(0.45, 0.6, d, x, h - 0.9, cz, world.glow(0x241c16), false);
      box(w, 1.1, 0.8, cx, h - 2.2, cz, world.glow(0x2a201a), false);
      box(w - 8, 0.35, 0.5, cx, h - 3.2, cz, world.glow(0x352a20), false);
      for (const s of [-1, 1]) box(0.5, 3.2, 0.5, cx + s * (w / 2 - 5), h - 2.4, cz, world.glow(0x2a201a), false);
    },
    emblem(world: ThemeWorld, room: RaidRoom, doors: readonly DoorSide[]) {
      // crisol gigante: cuerpo, aro incandescente, colada y balsa; en la pared opuesta a la primera puerta
      const { O, g } = world, { cx, cz, w, d } = room;
      const door = doors[0] ?? "s";
      const sx = door === "e" ? -1 : door === "w" ? 1 : 0, sz = door === "n" ? -1 : door === "s" ? 1 : 0;
      const bx = cx + sx * (w / 2 - 4.4), bz = cz + sz * (d / 2 - 4.4);
      const bodyMat = ironMat;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.5, 3.4, 12), bodyMat);
      body.position.set(O.x + bx, 1.7, O.z + bz); g.add(body);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.18, 6, 20), world.glow(0xff6a20, 1.1));
      rim.rotation.x = Math.PI / 2; rim.position.set(O.x + bx, 3.4, O.z + bz); g.add(rim);
      const melt = new THREE.Mesh(new THREE.CircleGeometry(1.9, 20), world.glow(0xffc050, 1.6));
      melt.rotation.x = -Math.PI / 2; melt.position.set(O.x + bx, 3.38, O.z + bz); g.add(melt);
      // colada que cae a una balsa, con borde de aviso
      const sx2 = bx + 1.4;
      const stream = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.1, 0.45), world.glow(0xffb040, 1.4));
      stream.position.set(O.x + sx2, 1.6, O.z + bz); g.add(stream);
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.1, 0.6, 14), ironMat);
      basin.position.set(O.x + sx2, 0.3, O.z + bz); g.add(basin);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.15, 16), world.glow(0xffb040, 1.5));
      pool.rotation.x = -Math.PI / 2; pool.position.set(O.x + sx2, 0.62, O.z + bz); g.add(pool);
      // colisión del crisol y la balsa
      for (const [px, pz, r] of [[bx, bz, 2.2], [sx2, bz, 1.4]] as const) world.box(r * 2, 3.2, r * 2, px, 1.6, pz, bodyMat, true);
      // chispas: suben y se apagan en bucle
      const sparks: THREE.Mesh[] = [];
      for (let i = 0; i < 7; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), world.glow(0xffc86a, 1.6));
        s.userData.noMerge = true; s.userData.seed = i; g.add(s); sparks.push(s);
      }
      world.tick((t) => {
        for (const s of sparks) {
          const i = s.userData.seed as number, ph = (t * 0.7 + i * 0.37) % 1;
          s.position.set(O.x + sx2 + Math.sin(ph * 9 + i) * 0.5, 0.65 + ph * 2.8, O.z + bz + Math.cos(ph * 7) * 0.5);
          s.visible = ph < 0.85;
        }
      });
    },
    cover(world: ThemeWorld, c, y0) {
      const { box, O, g } = world;
      const iron = world.glow(0x4a3a2c), dark = world.glow(0x241c16), edge = world.glow(0xff8a30, 0.8);
      const top = y0 + c.h, h = c.h, w = c.w, d = c.d;
      const kind = c.kind ?? "crate";
      if (kind === "crate") {
        // lingotera: cajón de hierro con lingotes apilados y filo candente
        box(w, h, d, c.x, y0 + h / 2, c.z, iron);
        for (let i = 0; i < 3; i++) box(w * 0.24, 0.14, d * 0.8, c.x - w * 0.28 + i * w * 0.28, top + 0.07, c.z, dark, false);
        box(w * 0.92, 0.05, d * 0.92, c.x, top + 0.01, c.z, edge, false);
      } else if (kind === "pillar") {
        // columna de hierro roblonada (caja con colisión + aros)
        box(w, h, d, c.x, y0 + h / 2, c.z, iron);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.58, w * 0.62, h, 12), dark);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        box(w + 0.2, 0.16, d + 0.2, c.x, y0 + 0.08, c.z, dark, false);
        box(w + 0.1, 0.12, d + 0.1, c.x, y0 + h - 0.2, c.z, edge, false);
      } else if (kind === "rack") {
        // caldera roblonada
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 12), dark);
        m.position.set(O.x + c.x, y0 + h / 2, O.z + c.z); g.add(m);
        for (let y = y0 + 0.5; y < top; y += 0.7) box(w * 0.9, 0.05, d * 0.9, c.x, y, c.z, edge, false);
      } else if (kind === "platform" || kind === "step") {
        box(w, h, d, c.x, y0 + h / 2, c.z, iron);
        box(w + 0.04, 0.06, d + 0.04, c.x, top - 0.02, c.z, edge, false);
        const along = w > d;
        if (kind === "platform") for (let t = -0.45; t <= 0.46; t += 0.15) box(0.05, 0.9, 0.05, along ? c.x + t * w : c.x + w / 2, top + 0.45, along ? c.z + d / 2 : c.z + t * d, dark, false);
      } else if (kind === "deck") {
        box(w, h, d, c.x, y0 + h / 2, c.z, iron);
        box(w + 0.06, 0.07, d + 0.06, c.x, y0 + h - 0.03, c.z, edge, false);
        const along = w > d, L = along ? w : d;
        for (let t = -L / 2 + 1.5; t < L / 2 - 1; t += 3) box(along ? 0.2 : w - 0.2, 0.25, along ? d - 0.2 : 0.2, along ? c.x + t : c.x, y0 - 0.13, along ? c.z : c.z + t, dark, false);
      } else if (kind === "barrier") {
        // bloque de escoria con vetas candentes
        box(w, h, d, c.x, y0 + h / 2, c.z, dark);
        for (let i = 0; i < 3; i++) box(w * (0.3 + i * 0.15), 0.05, 0.08, c.x + (i - 1) * w * 0.2, top - 0.06, c.z + d / 2, edge, false);
        box(w + 0.04, 0.08, d + 0.04, c.x, top + 0.02, c.z, iron, false);
      } else {
        box(w, h, d, c.x, y0 + h / 2, c.z, iron);
        box(w + 0.03, 0.16, d + 0.03, c.x, top - 0.1, c.z, dark, false);
        box(w + 0.05, 0.05, d + 0.05, c.x, y0 + h * 0.55, c.z, edge, false);
      }
    },
    signature(world: ThemeWorld, room: RaidRoom, _doors: readonly DoorSide[], hazard) {
      if (!SIGNATURE_HAZARDS) return;
      if (room.kind !== "fight" && room.kind !== "boss") return;
      if (room.w < 16 || room.d < 16) return;
      const { cx, cz, w, d } = room;
      // canal de colada que cruza la sala; se pasa por dos pasarelas de acero
      const alongX = w >= d, L = (alongX ? w : d) * 0.72, W = 2.4;
      const x0 = cx - (alongX ? L / 2 : W / 2), x1 = cx + (alongX ? L / 2 : W / 2);
      const z0 = cz - (alongX ? W / 2 : L / 2), z1 = cz + (alongX ? W / 2 : L / 2);
      hazard(x0, z0, x1, z1);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), world.glow(0xff7a20, 1.05));
      floor.rotation.x = -Math.PI / 2; floor.position.set(world.O.x + (x0 + x1) / 2, 0.04, world.O.z + (z0 + z1) / 2);
      floor.userData.noMerge = true; world.g.add(floor);
      // bordes de aviso
      const edge = (ex: number, ez: number, ew: number, ed: number) => world.box(ew, 0.1, ed, ex, 0.06, ez, world.glow(0xffc83a, 0.7), false);
      edge((x0 + x1) / 2, (alongX ? z0 : z0), x1 - x0 + 0.5, 0.22);
      edge((x0 + x1) / 2, alongX ? z1 : z1, x1 - x0 + 0.5, 0.22);
      // pasarelas
      for (const f of [-0.26, 0.26]) {
        const px = alongX ? cx + f * L : cx, pz = alongX ? cz : cz + f * L;
        const pw = alongX ? 3 : W + 2, pd = alongX ? W + 2 : 3;
        world.box(pw, 0.18, pd, px, 0.09, pz, world.glow(0x4a4038));
        world.box(pw + 0.1, 0.06, pd + 0.1, px, 0.2, pz, world.glow(0xffc83a, 0.5), false);
      }
    },
  };
}
