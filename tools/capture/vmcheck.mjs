// Sonda rápida del arreglo del viewmodel (16-12). Mide EN JUEGO, con la cámara real del viewmodel (vmCam), lo mismo
// que `MEDIRJUEGO` de armas.mjs: silueta proyectada (ancho/alto %), desvío de mira (px), geometría tras cámara y
// posición de empuñadura/boca; en reposo y apuntando. No sustituye al arnés completo: es el control por paso.
// Uso: node tools/capture/vmcheck.mjs [--tipos pistol,smg,rifle,sniper,harpoon] [--url http://[::1]:5173/]
import { createRequire } from "node:module";
const req = createRequire("C:/Users/varel/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.js");
const { chromium } = req("playwright");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const URLA = arg("url", "http://[::1]:5173/");
const TIPOS = arg("tipos", "pistol,revolver,smg,rifle,lmg,bullpup,shotgun,sniper,harpoon").split(",");
const GW = Number(arg("gw", "1280")), GH = Number(arg("gh", "720"));

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: GW, height: GH } });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
await p.goto(URLA, { waitUntil: "domcontentloaded", timeout: 240000 });
await p.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
await p.waitForTimeout(2000);
await p.evaluate(async () => {
  const g = window.__game;
  try { g.setSetting("quality", "medium"); } catch { /* */ }
  g.newGame?.(); // (SIN `manual` todavía: el flujo de carga necesita fotogramas reales; si se corta el bucle aquí, el juego
  // se queda en `title` y `gun.update` ignora `debug.aim` → el apuntado nunca entra y la medida de ADS sale falsa.)
});
await p.waitForFunction(() => window.__game.state === "play", null, { timeout: 90000 }).catch(async () => {
  await p.evaluate(() => { try { window.__game.start.close(); } catch { /* */ } window.__game.state = "play"; });
});
await p.evaluate(() => {
  const g = window.__game;
  g.debug.manual = true; g.debug.fire = false; g.debug.aim = false; g.debug.noDraw = true;
  const st = document.createElement("style"); st.id = "cap-hud";
  st.textContent = "body > *:not(#game){visibility:hidden !important} #game,#game canvas{visibility:visible !important}";
  document.head.appendChild(st);
  if (g.player) { g.player.pos.set(0, 0, 3); g.player.yaw = Math.PI; g.player.pitch = 0; if (g.player.vel) g.player.vel.set(0, 0, 0); }
});

// Semillas: mismo criterio determinista que el arnés de auditoría (primera semilla con pieza base).
const semillas = await p.evaluate(({ tipos }) => {
  const g = window.__game, out = {};
  for (const t of tipos) for (let s = 1; s < 6000; s++) {
    try { const w = g.gen.generate(s, t, "comun"); if (w?.parts?.[0]?.from) { out[t] = { sd: s, nombre: w.name, spec: w }; break; } } catch { /* */ }
  }
  return out;
}, { tipos: TIPOS });

const MEDIR = () => {
  const g = window.__game, m = g.gun.model;
  const cam = g.gun.camera, vm = cam.children.find((o) => o.isPerspectiveCamera);
  const V = cam.position.constructor;
  cam.updateMatrixWorld(true); vm.updateMatrixWorld(true);
  vm.matrixWorldInverse.copy(vm.matrixWorld).invert(); vm.updateProjectionMatrix();
  m.group.updateMatrixWorld(true);
  const scr = (mundo) => {
    const dz = -(mundo.clone().applyMatrix4(vm.matrixWorldInverse).z);
    const q = mundo.clone().project(vm);
    return { x: 0.5 + q.x / 2, y: 0.5 - q.y / 2, detras: dz <= vm.near * 0.5 };
  };
  const wm = (v) => v.clone().applyMatrix4(m.group.matrixWorld);
  const b = { x0: 1, x1: 0, y0: 1, y1: 0 };
  let detras = 0, total = 0;
  m.group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const pos = o.geometry?.attributes?.position; if (!pos) return;
    for (let i = 0; i < pos.count; i += 7) {
      const s = scr(new V().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
      total++; if (s.detras) { detras++; continue; }
      b.x0 = Math.min(b.x0, s.x); b.x1 = Math.max(b.x1, s.x); b.y0 = Math.min(b.y0, s.y); b.y1 = Math.max(b.y1, s.y);
    }
  });
  const grip = scr(wm(new V(m.handles.grip.x, m.handles.grip.y, m.handles.grip.z)));
  const boca = scr(wm(new V(m.muzzle.x, m.muzzle.y, m.muzzle.z)));
  const alza = scr(wm(new V(m.sightX ?? m.handles.grip.x + 0.06, m.sightY ?? m.handles.grip.y, 0)));
  // (diagnóstico 16-12) quiénes son los puntos más bajos de la silueta y desde qué malla vienen.
  const bajos = [];
  m.group.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const pos = o.geometry?.attributes?.position; if (!pos) return;
    for (let i = 0; i < pos.count; i += 3) {
      const s = scr(new V().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
      if (!s.detras) bajos.push([+s.y.toFixed(3), +s.x.toFixed(3), String(o.name || "sin-nombre").slice(0, 30), String(o.parent?.name || "").slice(0, 20)]);
    }
  });
  bajos.sort((a2, b2) => b2[0] - a2[0]);
  return {
    bajos: bajos.slice(0, 4),
    anchoPct: +((b.x1 - b.x0) * 100).toFixed(1), altoPct: +((b.y1 - b.y0) * 100).toFixed(1),
    bbox: [+b.x0.toFixed(3), +b.y0.toFixed(3), +b.x1.toFixed(3), +b.y1.toFixed(3)],
    miraPx: [Math.round((alza.x - 0.5) * innerWidth), Math.round((alza.y - 0.5) * innerHeight)],
    gripPant: [+grip.x.toFixed(3), +grip.y.toFixed(3)], bocaPant: [+boca.x.toFixed(3), +boca.y.toFixed(3)],
    trasCamaraPct: +(100 * detras / Math.max(1, total)).toFixed(2), escala: +(g.gun.vmFit?.scale ?? 1).toFixed(3),
  };
};
await p.evaluate((src) => { window.__MEDIR = eval(src); }, MEDIR.toString());

const informe = {};
for (const t of TIPOS) {
  const s = semillas[t];
  if (!s) { informe[t] = { error: "sin semilla" }; console.log(JSON.stringify({ t, error: "sin semilla" })); continue; }
  await p.evaluate(async (spec) => {
    const g = window.__game;
    const it = { uid: 700000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    g.gun.pending = null; g.gun.holsterT = 0; g.gun.model = null;
    g.debug.noDraw = true;
    await g.gun.equip(it, true);
    for (let i = 0; i < 600 && !g.gun.model; i++) await new Promise((r) => setTimeout(r, 20));
    g.debug.aim = false;
    // Jugador fijado (16-12, paso 3): en el estado `play` de verdad la física mueve al personaje y el balanceo de
    // poses (bob/zancada) cambia la caja que mide el solver y la silueta medida 2–4 puntos → sin fijar, las armas
    // entraban y salían de banda según el fotograma. Con `vel` a cero cada paso: `moving` = 0, apoyado, sin temblor.
    for (let i = 0; i < 420; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); } // asentado + encuadre por caja (1ª pasada + definitiva a los 90 f) sin render
  }, s.spec);
  const reposo = await p.evaluate(() => window.__MEDIR());
  // (diagnóstico 16-12) curso vertical de la silueta durante 90 fotogramas de reposo: separa balanceo de sesgo.
  const curso = await p.evaluate(async () => {
    const g = window.__game; let lo = 9, hi = -9, loF = 9, hiF = -9;
    for (let i = 0; i < 90; i++) {
      if (g.player?.vel) g.player.vel.set(0, 0, 0);
      g.step(1 / 60);
      const r = window.__MEDIR();
      lo = Math.min(lo, r.bbox[1]); hi = Math.max(hi, r.bbox[3]);
      loF = Math.min(loF, r.bbox[0]); hiF = Math.max(hiF, r.bbox[2]);
    }
    return { y: [+lo.toFixed(3), +hi.toFixed(3)], x: [+loF.toFixed(3), +hiF.toFixed(3)] };
  });
  const fit = await p.evaluate(() => {
    const gun = window.__game.gun, p = gun.anim?.p;
    return {
      box: gun.vmBoxFit ? { k: +gun.vmBoxFit.k.toFixed(3), off: gun.vmBoxFit.off?.map((n) => +n.toFixed(3)), w: +gun.vmBoxFit.w.toFixed(3), h: +gun.vmBoxFit.h.toFixed(3), ok: gun.vmBoxFit.ok, sx: +gun.vmBoxFit.sightX.toFixed(3) } : null,
      flags: { aimT: +(gun.aimT ?? 0).toFixed(3), moving: +(Math.min(1, Math.hypot(window.__game.player?.vel?.x ?? 0, window.__game.player?.vel?.z ?? 0) / 5)).toFixed(3), grounded: !!window.__game.player?.onGround, drawIn: +(gun.drawIn ?? 0).toFixed(3), reloadT: +(gun.reloadT ?? 0).toFixed(3), holsterT: +(gun.holsterT ?? 0).toFixed(3), equipT: +(gun.equipT ?? 0).toFixed(3), hipSol: !!gun.hipSol, boxFitDone: gun.boxFitDone, boxFitSettle: gun.boxFitSettle, vmPtsN: (gun.vmPts ?? []).length, vmLocalN: (gun.vmLocal ?? []).length, snap: gun.snap },
      pose: { hipYaw: +(p?.hipYaw ?? 0).toFixed(3), hipPitch: +(p?.hipPitch ?? 0).toFixed(3), hipRoll: +(p?.hipRoll ?? 0).toFixed(3), hipScale: p?.hipScale ?? null, hip: p?.hip ?? null, aimZ: p?.aimZ ?? null },
      aspect: +gun.camera.aspect.toFixed(3), vmScale: +gun.vmScale.toFixed(3),
      // (diagnóstico 16-12) mallas visibles del grupo que NO están bajo ninguna part (el solver las ignora): nombres
      // y su y mínima en pantalla. Si algún "kit" sale por abajo, ahí está.
      fueraDePart: (() => {
        const mm = gun.model; if (!mm) return [];
        const inParts = new Set(); for (const pt of mm.parts) pt.object.traverse((o) => inParts.add(o));
        const cam2 = gun.camera, vm2 = cam2.children.find((o) => o.isPerspectiveCamera); const V2 = cam2.position.constructor;
        mm.group.updateMatrixWorld(true);
        const out = [];
        mm.group.traverse((o) => {
          if (!o.isMesh || !o.visible || inParts.has(o)) return;
          const pos = o.geometry?.attributes?.position; if (!pos) return;
          let ymin = 9;
          for (let i = 0; i < pos.count; i += 5) {
            const q = new V2().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(vm2);
            ymin = Math.min(ymin, 0.5 - q.y / 2);
          }
          out.push(String(o.name || "sin-nombre").slice(0, 22) + "@" + ymin.toFixed(3));
        });
        return out;
      })(),
    };
  });
  await p.evaluate(async () => {
    const g = window.__game; g.debug.aim = true;
    for (let i = 0; i < 120; i++) { if (g.player?.vel) g.player.vel.set(0, 0, 0); g.step(1 / 60); }
  });
  const apunte = await p.evaluate(MEDIR);
  const aimTAds = await p.evaluate(() => +window.__game.gun.aimT.toFixed(3)); // (control: sin esto el ADS medía la cadera)
  await p.evaluate(() => { window.__game.debug.aim = false; });
  informe[t] = { nombre: s.nombre, semilla: s.sd, reposo, curso, apunte, aimTAds, fit };
  console.log(`${t} (${s.nombre}) curso ${JSON.stringify(curso)}`);
  console.log(`${t} (${s.nombre}) reposo: ${reposo.anchoPct}%Ax${reposo.altoPct}%H bbox ${JSON.stringify(reposo.bbox)} mira ${JSON.stringify(reposo.miraPx)} detras ${reposo.trasCamaraPct}% escala ${reposo.escala} | fit ${JSON.stringify(fit.box)} flags ${JSON.stringify(fit.flags)} hip ${JSON.stringify(fit.pose.hip)} aimZ ${fit.pose.aimZ} | ADS(${aimTAds}): ${apunte.anchoPct}%Ax${apunte.altoPct}%H mira ${JSON.stringify(apunte.miraPx)} detras ${apunte.trasCamaraPct}% bbox ${JSON.stringify(apunte.bbox)}`);
}
console.log("### " + JSON.stringify({ viewport: [GW, GH], errs: errs.slice(0, 6), informe }));
await b.close();
