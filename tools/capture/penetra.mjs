// Intrusión REAL entre MALLAS del viewmodel (encargo 09, paso 4). La caja envolvente de la pieza entera confunde:
// un manguito que abraza el tubo y una madera que atraviesa el cañón dan la misma caja «solapada». Aquí se mide con
// los vértices en el espacio del arma: (a) holgura = distancia mínima entre nubes de vértices (superficie real) y
// (b) intrusión = cuántos puntos de la superficie de A caen dentro del volumen de B, por paridad de cruces
// (Möller-Trumbore propio, sin depender de THREE). Uso:
//   node tools/capture/penetra.mjs --tipos shotgun --raridades comun,rara,epica,legendaria
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://[::1]:5173/");
const TIPOS = arg("tipos", "shotgun").split(",");
const RARIDADES = arg("raridades", "comun,rara,epica,legendaria").split(",");
const MAXPARES = Number(arg("pares", "12"));

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 240)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* */ }
  g.newGame?.();
});
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => {
  await p.evaluate(() => { try { window.__game.start.close(); } catch { /* */ } window.__game.state = "play"; });
});
await p.evaluate(() => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
});

for (const t of TIPOS) {
  for (const rar of RARIDADES) {
    const listo = await p.evaluate(async ({ t, rar }) => {
      const g = window.__game;
      let sem = null;
      for (let s = 1; s < 9000; s++) { try { const w = g.gen.generate(s, t, rar); if (w?.parts?.[0]?.from) { sem = { sd: s, spec: w }; break; } } catch { /* */ } }
      if (!sem) return null;
      const it = { uid: 780000 + Math.floor(Math.random() * 99999), spec: sem.spec, ammo: sem.spec.stats.cargador };
      g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
      g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null; g.debug.noDraw = true; g.debug.aim = false;
      await g.gun.equip(it, true);
      for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
      for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
      return { sd: sem.sd, nombre: sem.spec.name, piezas: (sem.spec.parts || []).map((x) => x.role + ":" + x.from).join(" ") };
    }, { t, rar });
    if (!listo) { console.log(`${t}/${rar}: sin arma`); continue; }
    const res = await p.evaluate(({ maxpares }) => {
      const g = window.__game, m = g.gun.model;
      m.group.updateMatrixWorld(true);
      const V = m.group.position.constructor, MM = m.group.matrixWorld.constructor;
      const inv = m.group.matrixWorld.clone().invert();
      const MUE = 1200; // vértices por malla para holgura
      const mallas = [];
      for (const pt of m.parts) {
        let n = 0;
        pt.object.traverse((o) => {
          if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
          n++;
          const mat = new MM().multiplyMatrices(inv, o.matrixWorld);
          const e = mat.elements, pos = o.geometry.attributes.position, idx = o.geometry.index;
          const W = (i) => {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
          };
          const v = []; for (let i = 0; i < pos.count; i++) v.push(W(i));
          const tn = idx ? idx.count : pos.count;
          const tri = []; for (let i = 0; i + 2 < tn; i += 3) { const a = idx ? idx.getX(i) : i, bb = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2; tri.push([W(a), W(bb), W(c)]); }
          const bx = [1e9, 1e9, 1e9], bX = [-1e9, -1e9, -1e9];
          for (const q of v) for (let k = 0; k < 3; k++) { bx[k] = Math.min(bx[k], q[k]); bX[k] = Math.max(bX[k], q[k]); }
          mallas.push({ nom: `${pt.role}:${pt.from?.id ?? "?"}#${n}`, v, tri, bx, bX });
        });
      }
      const sol = (A, B) => { let o = 1e9; for (let k = 0; k < 3; k++) o = Math.min(o, Math.min(A.bX[k], B.bX[k]) - Math.max(A.bx[k], B.bx[k])); return o * 1000; };
      const pares = [];
      for (let i = 0; i < mallas.length; i++) for (let j = i + 1; j < mallas.length; j++) {
        const o = sol(mallas[i], mallas[j]);
        if (o >= 2) pares.push([mallas[i], mallas[j], o]); // 2 mm de precinto: rozones de montaje no cuentan
      }
      pares.sort((a, c) => c[2] - a[2]);
      const dentro = (P, T) => { // paridad de cruces de la semirrecta (1,1,1)/√3 con los triángulos de la otra malla
        const D = [0.57735027, 0.57735027, 0.57735027];
        const st = Math.max(1, Math.ceil(P.length / 160));
        let n = 0, muest = 0;
        for (let k = 0; k < P.length; k += st) {
          const pt = P[k]; muest++; let c = 0;
          for (const [a, b0, c0] of T) {
            const e1x = b0[0] - a[0], e1y = b0[1] - a[1], e1z = b0[2] - a[2];
            const e2x = c0[0] - a[0], e2y = c0[1] - a[1], e2z = c0[2] - a[2];
            const hx = D[1] * e2z - D[2] * e2y, hy = D[2] * e2x - D[0] * e2z, hz = D[0] * e2y - D[1] * e2x;
            const dv = hx * e1x + hy * e1y + hz * e1z;
            if (dv > -1e-10 && dv < 1e-10) continue;
            const sx = pt[0] - a[0], sy = pt[1] - a[1], sz = pt[2] - a[2];
            const u = (hx * sx + hy * sy + hz * sz) / dv;
            if (u < 0 || u > 1) continue;
            const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
            const vv = (qx * D[0] + qy * D[1] + qz * D[2]) / dv;
            if (vv < 0 || u + vv > 1) continue;
            const tt = (qx * e2x + qy * e2y + qz * e2z) / dv;
            if (tt > 1e-5) c++;
          }
          if (c % 2 === 1) n++;
        }
        return { n, m: muest };
      };
      const out = [];
      for (const [A, B, o] of pares.slice(0, maxpares)) {
        const sub = (P) => P.length > MUE ? P.filter((_, i) => i % Math.ceil(P.length / MUE) === 0) : P;
        const sa = sub(A.v), sb = sub(B.v);
        let d2 = 1e18;
        for (const a of sa) for (const c of sb) { const dx = a[0] - c[0], dy = a[1] - c[1], dz = a[2] - c[2], q = dx * dx + dy * dy + dz * dz; if (q < d2) d2 = q; }
        out.push({ par: `${A.nom} × ${B.nom}`, caja: +o.toFixed(0), holgura: +(Math.sqrt(d2) * 1000).toFixed(1), AenB: dentro(A.v, B.tri), BenA: dentro(B.v, A.tri), t: [A.tri.length, B.tri.length] });
      }
      return { mallas: mallas.length, pares: out };
    }, { maxpares: MAXPARES }).catch((e) => ({ error: String(e).slice(0, 240), pares: [] }));
    console.log(`## ${t}/${rar} semilla ${listo.sd} — ${listo.nombre}`);
    console.log(`  piezas: ${listo.piezas}`);
    if (res.error) console.log(`  ERROR: ${res.error}`);
    console.log(`  mallas leídas: ${res.mallas ?? 0}`);
    for (const pr of (res.pares || [])) {
      const nom = pr.par.split(" × ");
      const inv = (x) => x.n ? `INTRUSIÓN ${x.n}/${x.m}` : "no";
      console.log(`  ${pr.par} | caja ${pr.caja}mm | holgura ${pr.holgura}mm | ${nom[0]} dentro de ${nom[1]}: ${inv(pr.AenB)} | al revés: ${inv(pr.BenA)} | tris ${pr.t[0]}/${pr.t[1]}`);
    }
    if (!res.pares?.length && !res.error) console.log("  (ninguna pareja de mallas se solapa 2 mm o más)");
  }
}
await b.close();
console.log("PENETRA-FIN");
