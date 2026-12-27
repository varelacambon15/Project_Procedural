// Portadas de los menús de partida: monta cada sitio en el juego y lo fotografía sin arma ni HUD.
//   node tools/capture/portadas.mjs <carpeta> <asunto[,asunto…]> [--vista N] [--ancho 1280] [--url http://localhost:5199/]
// Asuntos: raid-<tipo> · asalto-<sitio> · arena-<tema> · defensa-<tema> · etapa-<1..10> · nivel-<1..10> · shaft · hunt.
// Sin --vista guarda todas las vistas (asunto.0.webp…) para elegir; con ella, solo esa y sin número.
import { createRequire } from "node:module"; import { mkdirSync, writeFileSync } from "node:fs";
const { chromium } = createRequire(import.meta.url)("playwright"), arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const [out, lista] = process.argv.slice(2), una = arg("vista", ""), W = +arg("ancho", 1280), H = Math.round((W * 9) / 16), url = arg("url", "http://localhost:5199/"); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const asunto of lista.split(",")) {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
  try {
    await p.routeWebSocket(/.*/, () => {}); await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game?.gen, null, { timeout: 60000 });
    const fotos = await p.evaluate(async ([asunto, una]) => {
      const g = window.__game, T = await import("/node_modules/.vite/deps/three.js"), espera = async (f) => { for (let i = 0; i < 400 && !f(); i++) await new Promise((q) => setTimeout(q, 50)); };
      g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.newGame(); g.start.close(); g.state = "play"; g.debug.manual = true; g.debug.noDraw = true; if (g.gun) g.gun.prewarm = null;
      const [modo, que] = asunto.split("-"), vs = [], at = (x, y, z, hx, hy, hz, fov = 62) => vs.push([x, y, z, hx, hy, hz, fov]); let O = new T.Vector3();
      /** Debajo de una lámpara de la zona (seguro que es dentro), mirando a la más lejana. */
      const bajoLamparas = (n, zonas, k) => { const zs = {}; for (const l of n.lamparas) if (zonas.includes(l.zona)) (zs[l.zona] ??= []).push(l); const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); Object.values(zs).map((l) => { let m = [0, l[0], l[0]]; for (const a of l) for (const b of l) if (Math.abs(a.y - b.y) < 0.6 && d(a, b) > m[0]) m = [d(a, b), a, b]; return m; }).sort((a, b) => b[0] - a[0]).slice(0, k).forEach(([, a, b]) => { const y = Math.max(1.7, Math.min(a.y, b.y) - (a.y > 4 ? 2.6 : 1.3)); at(a.x, y, a.z, b.x, y - 0.5, b.z, 72); }); };
      const salas = () => { O = g.RAID_ORIGIN ?? O; const R = [...g.raid.map.rooms].slice(1).sort((a, b) => b.w * b.d - a.w * a.d).slice(0, 4); for (const r of R) { at(r.cx - r.w / 2 + 2, 2.9, r.cz + r.d / 2 - 2, r.cx + 1, 1.2, r.cz - 1, 70); at(r.cx + r.w / 2 - 2, 2.9, r.cz - r.d / 2 + 2, r.cx, 1.2, r.cz, 70); } };
      if (modo === "raid") {
        const hora = { oficinas: "noche", torre: "noche", clinica: "alba", comisaria: "tormenta", datos: "noche", garaje: "ocaso", nave: "ocaso", laboratorio: "alba" }[que];
        await g.startEdificio(11, { dificultad: 1, tipo: que, hora }); await espera(() => g.raid.lugar); const n = g.raid.lugar.n; O = g.raid.lugar.h.O; const A = n.ancho, F = n.fondo, alto = n.alturas.length * 3.6;
        at(A * 0.12, 2.2, F - 3, A * 0.55, alto * 0.42, F * 0.45, 68); at(A - 4, 1.8, F - 3, A * 0.42, alto * 0.42, F * 0.45, 68); at(5, alto * 0.75, F - 2.5, A * 0.55, alto * 0.3, F * 0.42, 60);
      } else if (modo === "asalto") {
        const M = await import("/src/game/autor/asalto.ts"); let sem = 7; for (; sem < 60; sem++) if (!M.generaAsalto(sem, { dificultad: 1, largo: "medio", sitio: que }).tareas.includes("corriente")) break;
        await g.startAsalto(sem, { dificultad: 1, largo: "medio", sitio: que }); await espera(() => g.raid.lugar); const n = g.raid.lugar.n; O = g.raid.lugar.h.O;
        const F = M.SITIOS[que], z = Object.entries(n.zonas).filter(([, v]) => v.nombre?.es === F.centro.es).map(([k]) => k); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        (Array.isArray(n.plano?.[0]) ? n.plano[0] : n.plano ?? n.plantas?.[0] ?? []).forEach((f, j) => [...f].forEach((c, i) => { if (z.includes(n.leyenda[c]?.zona)) { x0 = Math.min(x0, i); x1 = Math.max(x1, i + 1); z0 = Math.min(z0, j); z1 = Math.max(z1, j + 1); } }));
        if (x1 < 0) { const l = n.lamparas.filter((q) => z.includes(q.zona)); for (const q of l) { x0 = Math.min(x0, q.x - 3); x1 = Math.max(x1, q.x + 3); z0 = Math.min(z0, q.z - 3); z1 = Math.max(z1, q.z + 3); } }
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; at(x0 + 1.5, 2.4, z1 - 1.5, cx + 2, 1.7, cz - 2, 72); at(x1 - 1.5, 2.4, z1 - 1.5, cx - 2, 1.7, cz - 2, 72); bajoLamparas(n, z, 1); bajoLamparas(n, Object.entries(n.zonas).filter(([, v]) => v.nombre?.es === F.final.nombre.es).map(([k]) => k), 2);
      } else if (modo === "arena") {
        g.survOpt && (g.survOpt.theme = que); const G = await import("/src/game/arenagen.ts"); const a = g.arena; a.set(G.generateArena(5, a.bounds, 22, que), true, g.player.pos); for (let i = 0; i < 200; i++) a.update(1 / 30, g.player.pos);
        const B = a.bounds, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2; at(cx - 11, 2.2, cz + 11, cx, 2.2, cz, 62); at(cx + 9, 3.4, cz + 13, cx - 1, 1.8, cz, 62); at(cx - 14, 6, cz - 12, cx + 2, 0.8, cz + 2, 58);
      } else if (modo === "etapa" || modo === "nivel") {
        const id = modo === "nivel" ? `e1-l${que}` : `e${que}-l1`; for (const e of Array.from({ length: 10 }, (_, i) => i + 1)) for (let k = 1; k <= 10; k++) g.camp.levels[`e${e}-l${k}`] = { done: true, challenges: 0 };
        g.startCampaign(id); await espera(() => g.raid.active && (g.raid.map || g.raid.lugar)); for (let i = 0; i < 20; i++) g.step(1 / 60);
        if (g.raid.lugar) { const n = g.raid.lugar.n; O = g.raid.lugar.h.O; bajoLamparas(n, Object.keys(n.zonas), 6); } else salas();
      } else if (modo === "hunt") { g.startHunt(); await espera(() => !g.loading.isOpen); for (let i = 0; i < 30; i++) g.step(1 / 60); O = g.player.pos.clone(); for (const a of [0, 1.57, 3.14, -1.57]) { const y = g.player.yaw + a; at(0, 2.4, 0, -Math.sin(y) * 8, 1.6, -Math.cos(y) * 8, 72); } }
      else if (modo === "shaft") { g.startTorre(5); await espera(() => g.torre.run); for (let i = 0; i < 20; i++) g.step(1 / 60); g.torreBaja(); await espera(() => g.raid.map?.rooms.length > 1); for (let i = 0; i < 20; i++) g.step(1 / 60); salas(); }
      else if (modo === "defensa") { g.startDefense(); await espera(() => !g.loading.isOpen); for (let i = 0; i < 30; i++) g.step(1 / 60); O = g.player.pos.clone().add(new T.Vector3(0, 0, -4)); O.y = 0; at(-8, 3.4, 8, 0, 1.2, 0, 60); at(7, 2.4, 6, 0, 1.4, 0, 60); at(-3.5, 1.7, 6, 0.5, 1.6, 0, 60); }
      const rr = g.gfx?.renderer ?? g.renderer, el = rr.domElement, cam = new T.PerspectiveCamera(70, 16 / 9, 0.05, 600), cv = document.createElement("canvas"); cv.width = innerWidth; cv.height = innerHeight; const c = cv.getContext("2d");
      g.gun.hidden = true; for (const q of g.mobs?.list ?? []) q.group.visible = false; for (let i = 0; i < 4 && g.raid.lugar; i++) g.step(1 / 60);
      const salida = [], luz = rr.toneMappingExposure, php = () => { g.php.value = g.php.max; }; vs.forEach(([x, y, z, hx, hy, hz, fov], i) => { if (una !== "" && i !== +una) return; cam.fov = fov; cam.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.13, 0, innerWidth, innerHeight); cam.updateProjectionMatrix(); cam.position.set(x + O.x, y + O.y, z + O.z); cam.lookAt(hx + O.x, hy + O.y, hz + O.z); cam.updateMatrixWorld(true); if (g.raid.active) { g.player.pos.set(x + O.x, Math.max(0, y - 1.7) + O.y + 0.02, z + O.z); g.player.vel.set(0, 0, 0); php(); for (let k = 0; k < 3; k++) g.step(1 / 60); for (const q of g.mobs?.list ?? []) q.group.visible = false; } g.gun.hidden = true; rr.toneMappingExposure = luz * (modo === "raid" ? 1.15 : 1.4); rr.render(g.scene, cam); c.drawImage(el, 0, 0, el.width, el.height, 0, 0, cv.width, cv.height); salida.push([i, cv.toDataURL("image/webp", 0.8)]); });
      return salida;
    }, [asunto, una]);
    for (const [i, d] of fotos) writeFileSync(`${out}/${asunto}${una === "" ? `.${i}` : ""}.webp`, Buffer.from(d.split(",")[1], "base64")); console.log(asunto, fotos.length);
  } catch (e) { console.log("FALLA", asunto, e.message.slice(0, 200)); }
  await p.close();
}
await b.close(); console.log("LISTO");
