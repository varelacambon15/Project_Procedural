// Detector de clipping del atrezo (encargo «piezas que se atraviesan / flotan / tapan carteles»).
// Uso: node tools/detect-clipping.mjs   (arranca Vite en el puerto 5242, abre el juego con Playwright y cierra todo).
// No es un test: informa por consola y escribe tools/clipping-report.json.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(String.raw`C:\Users\varel\AppData\Local\npm-cache\_npx\e41f203b7505f1fb\node_modules\playwright`);
const PORT = 5242, BASE = `http://localhost:${PORT}/`;
const vite = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--port", String(PORT), "--strictPort"], { stdio: "ignore", cwd: process.cwd() });
const done = async (code) => { try { vite.kill(); } catch {} process.exit(code); };

async function waitServer() {
  for (let i = 0; i < 120; i++) { try { const r = await fetch(BASE); if (r.ok) return; } catch {} await sleep(500); }
  throw new Error("Vite no arranca en " + PORT);
}

const BROWSER_SCRIPT = async () => {
  const THREE = await import("/node_modules/three/build/three.module.js");
  const g = window.__game, scene = g.scene;
  scene.updateMatrixWorld(true);
  const isProp = (o) => o && (o.isMesh || o.isLine || o.isPoints || o.isSprite);
  // AABB en mundo a partir del bounding box local (sin depender del objeto THREE global de la página).
  const boxOf = (o) => {
    const geo = o.geometry; if (!geo) return null;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox; if (!b) return null;
    const e = o.matrixWorld.elements;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
      x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy); z0 = Math.min(z0, wz); z1 = Math.max(z1, wz);
    }
    return { o, x0, x1, y0, y1, z0, z1 };
  };
  const meshes = [];
  scene.traverse((o) => { if (!isProp(o) || !o.visible) return; const b = boxOf(o); if (b) meshes.push(b); });
  const signs = meshes.filter((b) => /^sign:/.test(b.o.name));
  const out = { signs: [], generators: {} };
  const ray = new THREE.Raycaster();
  const skipHit = (h) => {
    const o = h.object; if (!o.visible || !o.isMesh) return true;
    const mats = ([]).concat(o.material ?? []); return mats.some((m) => m && m.transparent && (m.opacity ?? 1) < 0.6);
  };
  for (const s of signs) {
    const o = s.o, e = o.matrixWorld.elements;
    const nx = e[8], ny = e[9], nz = e[10], nl = Math.hypot(nx, ny, nz) || 1;
    const pos = o.geometry.parameters || {};
    const hw = (pos.width ?? 1) / 2, hh = (pos.height ?? 1) / 2;
    let covered = 0, total = 0; const hits = new Set();
    for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) {
      total++;
      const p = o.localToWorld(new THREE.Vector3(a * hw * 0.85, c * hh * 0.85, 0));
      const n = new THREE.Vector3(nx / nl, ny / nl, nz / nl);
      // Desde 2 m por delante del cartel hacia su cara: si algo corta el rayo, tapa esa parte del cartel.
      ray.set(p.clone().addScaledVector(n, 2), n.clone().negate());
      ray.far = 1.95;
      const hs = ray.intersectObjects(scene.children, true).filter((h) => !skipHit(h));
      if (hs.length) { covered++; hits.add(hs[0].object.name || hs[0].object.type); }
    }
    if (covered) {
      const x = +e[12].toFixed(2), z = +e[14].toFixed(2);
      const scenario = x > 24 ? "command" : (z < 0 || z > 28.5) ? "range" : "hall";
      out.signs.push({ scenario, name: o.name, x, y: +e[13].toFixed(2), z, covered, of: total, by: [...hits].slice(0, 4) });
    }
  }
  // Solapes de cajas del generador (incursión/ProcNet y arenas): mismo criterio que tests/worldsolapes.test.ts.
  const EPS = 0.05;
  const overlaps = (list) => {
    const bad = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.kind === "deck" && b.kind === "deck" && (a.y ?? 0) === (b.y ?? 0)) continue;
      const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
      const oz = Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2);
      const oy = Math.min((a.y ?? 0) + a.h, (b.y ?? 0) + b.h) - Math.max(a.y ?? 0, b.y ?? 0);
      if (ox > EPS && oz > EPS && oy > EPS) bad.push(`${a.kind ?? "?"}@${a.x.toFixed(1)},${a.z.toFixed(1)} × ${b.kind ?? "?"}@${b.x.toFixed(1)},${b.z.toFixed(1)}`);
    }
    return bad;
  };
  const readRaid = () => {
    const m = g.raid.map; if (!m) return [];
    const bad = [];
    for (const r of m.rooms) if (r.kind !== "start" && r.kind !== "loot") for (const x of overlaps(r.covers.filter((c) => c.kind !== "hazard"))) bad.push(`sala ${r.i}: ${x}`);
    return bad;
  };
  out.generators.arena = g.arena?.layout?.covers ? overlaps(g.arena.layout.covers) : ["sin arena"];
  out.generators.raid_seed = readRaid();
  return out;
};

(async () => {
  try {
    await waitServer();
    const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader"] });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text()); });
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__game?.scene, null, { timeout: 60000 });
    await sleep(5000); // hallkit, modelos GLB y arena iniciales
    const report = { hall: null, range: null, command: null, arena: null, raids: [] };
    report.hall = await page.evaluate(BROWSER_SCRIPT);
    // Captura del hall mirando a los carteles laterales (SHOP / WORKSHOP): evidencia del clipping pendiente.
    await page.evaluate(() => {
      const g = window.__game; document.getElementById("start")?.style.setProperty("display", "none");
      g.player.pos.set(-17, 0, 16); g.player.vel.set(0, 0, 0); g.player.yaw = -Math.PI / 2; g.player.pitch = 0;
    });
    await sleep(700);
    await page.screenshot({ path: "tools/clipping-hall-shop-before.png" });
    // Arenas de supervivencia/defensa y ProcNet (campaña): los generadores son puros; se importan del propio dev server.
    report.arena = await page.evaluate(async () => {
      const { generateArena, mutateArena } = await import("/src/game/arenagen.ts");
      const b = window.__game.arena?.bounds ?? { x0: -16, x1: 16, z0: 12, z1: 48 }, EPS = 0.05, bad = [];
      for (let i = 0; i < 40; i++) {
        let a = generateArena(9000 + i, b); for (let s = 0; s < 3; s++) a = mutateArena(a, b);
        const c = a.covers;
        for (let x = 0; x < c.length; x++) for (let y = x + 1; y < c.length; y++) {
          const p = c[x], q = c[y];
          const ox = Math.min(p.x + p.w / 2, q.x + q.w / 2) - Math.max(p.x - p.w / 2, q.x - q.w / 2);
          const oz = Math.min(p.z + p.d / 2, q.z + q.d / 2) - Math.max(p.z - p.d / 2, q.z - q.d / 2);
          if (ox > EPS && oz > EPS && Math.min(p.h, q.h) > EPS) bad.push(`semilla ${a.seed} etapa ${a.stage}: ${p.kind} × ${q.kind}`);
        }
      }
      return { checked: 40, bad: bad.slice(0, 20) };
    });
    report.procnet = await page.evaluate(async () => {
      const { RAID_THEMES, generateRaid } = await import("/src/game/raidgen.ts");
      const EPS = 0.05, bad = [];
      let rooms = 0;
      for (const t of RAID_THEMES) for (const seed of [11, 23, 37, 52, 61, 74]) {
        const m = generateRaid(4000 + seed, { rooms: 7, difficulty: 2, theme: t.id });
        for (const room of m.rooms) {
          if (room.kind === "start" || room.kind === "loot") continue;
          rooms++;
          const list = room.covers.filter((c) => c.kind !== "hazard");
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            if (a.kind === "deck" && b.kind === "deck" && (a.y ?? 0) === (b.y ?? 0)) continue;
            const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
            const oz = Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2);
            const oy = Math.min((a.y ?? 0) + a.h, (b.y ?? 0) + b.h) - Math.max(a.y ?? 0, b.y ?? 0);
            if (ox > EPS && oz > EPS && oy > EPS) bad.push(`${t.id}/${seed} sala ${room.i} (${room.style}/${room.shape}): ${a.kind} × ${b.kind}`);
          }
        }
      }
      return { maps: RAID_THEMES.length * 6, rooms, bad: bad.slice(0, 20) };
    });
    for (const seed of [101, 202, 303, 404, 505]) {
      await page.evaluate((sd) => {
        const g = window.__game; try { g.raid.end(); } catch {}
        const at = g.raid.start(sd, { rooms: 7, difficulty: 2 });
        document.getElementById("start")?.style.setProperty("display", "none");
        g.player.pos.copy(at.pos); g.player.vel.set(0, 0, 0); g.player.yaw = at.yaw; g.player.pitch = 0;
      }, seed);
      await sleep(900);
      const r = await page.evaluate(() => {
        const g = window.__game, m = g.raid.map; if (!m) return { theme: null, bad: [], signs: [] };
        const EPS = 0.05, bad = [];
        for (const room of m.rooms) {
          if (room.kind === "start" || room.kind === "loot") continue;
          const list = room.covers.filter((c) => c.kind !== "hazard");
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            if (a.kind === "deck" && b.kind === "deck" && (a.y ?? 0) === (b.y ?? 0)) continue;
            const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
            const oz = Math.min(a.z + a.d / 2, b.z + b.d / 2) - Math.max(a.z - a.d / 2, b.z - b.d / 2);
            const oy = Math.min((a.y ?? 0) + a.h, (b.y ?? 0) + b.h) - Math.max(a.y ?? 0, b.y ?? 0);
            if (ox > EPS && oz > EPS && oy > EPS) bad.push(`sala ${room.i}: ${a.kind}@${a.x.toFixed(1)},${a.z.toFixed(1)} × ${b.kind}@${b.x.toFixed(1)},${b.z.toFixed(1)}`);
          }
        }
        return { theme: m.theme, bad };
      });
      report.raids.push({ seed, ...r });
      await page.screenshot({ path: `tools/clipping-raid-${seed}.png` });
    }
    await page.evaluate(() => { try { window.__game.raid.end(); } catch {} });
    writeFileSync("tools/clipping-report.json", JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    await browser.close();
    await done(0);
  } catch (e) {
    console.error(e);
    await done(1);
  }
})();