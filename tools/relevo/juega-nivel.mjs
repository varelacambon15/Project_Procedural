// node tools/relevo/juega-nivel.mjs <url> [niveles=1..10] [semilla=7] [segundos de juego=900]
// Juega de verdad los niveles a mano: camina con las teclas (física, puertas y escalones del juego), usa los aparatos con E y sigue el
// objetivo del mapa. Los enemigos mueren al rato de despertar y el jugador no pierde vida: lo que se busca son atascos, no dificultad.
// Además de 1..10 admite raid:<limpiar|datos|bomba|rehen|mando>[:semilla] y asalto:<corto|medio|largo>[:semilla].
// Dice dónde se queda parado (y sigue desde el siguiente punto del camino) y si no encuentra qué hacer.
import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [url, nivs = "1,2,3,4,5,6,7,8,9,10", sem = "7", tope = "900"] = process.argv.slice(2), t0 = Date.now(), T = (...m) => console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", ...m);
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-dev-shm-usage"] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on("pageerror", (e) => T("ERR", e.message.slice(0, 200)));
await p.addInitScript(() => { try { localStorage.setItem("pg-settings", JSON.stringify({ quality: "low" })); localStorage.setItem("pg-lang", "es"); } catch {} });
await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
await p.evaluate((traza) => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.debug.manual = true; g.debug.noDraw = true; window.__traza = traza; g.newGame(); g.start.close(); g.state = "play"; for (const e of [1, 2, 3]) for (let n = 1; n <= 10; n++) g.camp.levels[`e${e}-l${n}`] = { done: true, stars: 1 }; }, !!process.env.TRAZA);
let mal = 0;
for (const n of nivs.split(",")) {
  await p.evaluate(([id, s]) => { const g = window.__game; g.state = "play"; window.__ok = false; const [m, a, b] = id.split(":"); Promise.resolve(m === "raid" ? g.startEdificio(+(b ?? s), { dificultad: 0, mision: a || undefined }) : m === "asalto" ? g.startAsalto(+(b ?? s), { dificultad: 0, largo: a || "medio" }) : g.startCampaign(id, s)).then(() => { window.__ok = true; }); }, [/^\d+$/.test(n) ? `e1-l${n}` : n, +sem]);
  try { await p.waitForFunction(() => window.__ok && window.__game.raid.active && !window.__game.loading.active, null, { timeout: 90000 }); } catch { T(`1-${n} NO ARRANCA`); mal++; continue; }
  await p.evaluate(() => {
    const g = window.__game, R = g.raid, L = R.lugar, P = g.player, G = L.guion, O = L.h.O, N = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }, red = L.red, vistos = new Map();
    const tecla = (c, v) => dispatchEvent(new KeyboardEvent(v ? "keydown" : "keyup", { code: c })), W = { on: false }, anda = (v) => { if (v !== W.on) { tecla("KeyW", v); W.on = v; } };
    const r = (window.__robot = { t: 0, log: [], fin: false, paso: "", quieto: 0 }), di = (m) => { r.log.push(`${r.t.toFixed(0)}s ${m}`); }, yo = () => ({ x: P.pos.x - O.x, y: P.pos.y, z: P.pos.z - O.z });
    const paso = (dt = 1 / 60) => { g.state = "play"; g.php.value = g.php.max; for (const l of L.vivos.values()) for (const d of l) if (d.alive && (d.chase || (d.kind.boss && !d.invulnerable) || (d.kind.key === "pylon" && d.group.position.distanceTo(P.pos) < 24 && G.paso?.cuenta) || (G.paso && Math.hypot(d.group.position.x - O.x - G.paso.en[0], d.group.position.z - O.z - G.paso.en[2]) < 7 && d.group.position.distanceTo(P.pos) < 14))) { const t = (vistos.get(d) ?? 0) + dt; vistos.set(d, t); if (t > 2.5) d.damage(1e9, null, false, d.center); } g.step(dt); r.t += dt; };
    const mira = (x, y, z) => { const q = yo(), dx = x - q.x, dz = z - q.z, h = Math.hypot(dx, dz) || 1; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.max(-1.2, Math.min(1.2, Math.atan2(y - (q.y + 1.6), h))); };
    const hecho = () => G.ganado || !R.active; let ultimoAtasco = "";
    /** Camina hasta (x, y, z). true si llega; null si no hay camino. */
    // Cadenas de moldes: los enemigos no las cruzan si llevan caldo; el robot sí, por donde no quema (espera a que pase un hueco)
    const libra = () => { for (const c of L.cadenas ?? []) if (red.hondos) for (let k = 0; k < red.px.length; k++) if (c.k.molde(red.px[k], red.py[k], red.pz[k], 0.3) >= 0) red.hondos[k] = 0; for (const c of L.escorias ?? []) if (red.hondos && c.k.fase !== "nada") for (let k = 0; k < red.px.length; k++) if (Math.abs(red.py[k] - c.e.y) < 0.05 && c.k.dentro(red.px[k], red.pz[k])) red.hondos[k] = 0; for (const c of L.laminadores ?? []) if (red.hondos) for (let k = 0; k < red.px.length; k++) if (c.k.cierra(red.px[k], red.py[k], red.pz[k])) red.hondos[k] = 0; };
    /** Mesa de laminación: con la luz roja, quieto antes de pisarla (y si ya está encima, sigue). */
    const espera = (k, q) => (L.laminadores ?? []).some((c) => { const l = c.k.l, en = (z, m) => z > l.z0 - m && z < l.z1 + m; return (c.k.aviso > 0 || c.k.pasa) && !en(q.z, 0) && en(q.z, 0.9) && en(red.pz[k] + Math.sign(red.pz[k] - q.z) * 0.6, 0.3); });
    const quema = (k, q) => (L.cadenas ?? []).some((c) => { const d = Math.hypot(red.px[k] - q.x, red.pz[k] - q.z) || 1; return !c.k.quema(q.x, q.y, q.z) && [0.35, 0.7].some((m) => c.k.quema(q.x + ((red.px[k] - q.x) / d) * m, red.py[k], q.z + ((red.pz[k] - q.z) / d) * m)); }) || (L.escorias ?? []).some((c) => ["aviso", "cae", "quema"].includes(c.k.fase) && !c.k.dentro(q.x, q.z) && c.k.dentro(red.px[k], red.pz[k], 0.4));
    function* ve(x, y, z, cerca = 0.45, para = null) {
      let c = null, i = 0, mejor = 1e9, sin = 0, rec = 0;
      for (let f = 0; f < 60 * 90; f++) {
        if (hecho() || para?.()) { anda(false); return true; }
        const q = yo(); if (!c || rec-- <= 0) { libra(); c = red.camino(q, { x, y, z }, L.pasa); i = 0; rec = 90; if (!c) { anda(false); return null; } }
        while (i < c.length - 1 && Math.hypot(red.px[c[i]] - q.x, red.pz[c[i]] - q.z) < 0.4 && Math.abs(red.py[c[i]] - q.y) < 0.9) i++;
        const k = c[i]; if (k === undefined || (i >= c.length - 1 && Math.hypot(red.px[k] - q.x, red.pz[k] - q.z) < cerca)) { anda(false); return true; }
        if (quema(k, q) || espera(k, q)) { anda(false); paso(); if (f % 40 === 39) yield; continue; } mira(red.px[k], red.py[k] + 1.5, red.pz[k]); anda(true); const d = c.length - i + Math.hypot(red.px[k] - q.x, red.pz[k] - q.z); if (d < mejor - 0.05) { mejor = d; sin = 0; } else if (!L.aire?.ramas.some((r) => r.s.c.hacia !== "arriba" && r.s.empuja(q.x, q.y, q.z))) sin++; // (contra una racha no se avanza: no es un atasco)
       
        paso(); if (sin === 80) { tecla("Space", true); } if (sin === 86) tecla("Space", false); if (sin === 120) tecla("KeyD", true); if (sin === 160 || (!sin && f)) tecla("KeyD", false);
        const lift = sin > 200 && L.n.plataformas?.some((q) => red.px[k] > q.x0 - 1 && red.px[k] < q.x1 + 1 && red.pz[k] > q.z0 - 1 && red.pz[k] < q.z1 + 1); // (los caminos no saben de la carga ni la baranda de un montacargas: ahí no se cuenta)
        if (sin > 200) { const m = `ATASCO en ${L.zona} (${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}) hacia (${red.px[k]}, ${red.py[k].toFixed(1)}, ${red.pz[k]})`; if (!lift) { if (m !== ultimoAtasco) di(m); ultimoAtasco = m; r.atascos = (r.atascos ?? 0) + 1; } const s = c[Math.min(c.length - 1, i + 2)]; P.pos.set(O.x + red.px[s], red.py[s] + 0.02, O.z + red.pz[s]); P.vel.set(0, 0, 0); sin = 0; mejor = 1e9; rec = 0; }
        if (window.__traza && f % 240 === 239) di(`  voy por ${L.zona} (${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}) hacia ${red.px[k]}/${red.py[k].toFixed(1)}/${red.pz[k]}, quedan ${c.length - i}`);
        if (f % 6 === 5) yield;
      }
      di(`90 s andando sin llegar a (${x}, ${y}, ${z})`); anda(false); return false;
    }
    const suelo = (y, x, z) => { let m = Math.max(0, y - 1.4), e = 1e9; for (let k = Math.floor(z * 2) - 2; k <= Math.floor(z * 2) + 2; k++) for (let i = Math.floor(x * 2) - 2; i <= Math.floor(x * 2) + 2; i++) for (const q of red.casilla[k * red.nx + i] ?? []) { const v = red.py[q], d = Math.abs(v - (y - 1.4)) + 0.3 * Math.hypot(red.px[q] - x, red.pz[q] - z); if (v < y + 0.2 && d < e) { e = d; m = v; } } return m; };
    function* usa(a) { const [dx, dz] = N[a.mira], x = a.x + dx * 0.8, z = a.z + dz * 0.8, ok = yield* ve(x, suelo(a.y, x, z), z, 0.3); if (!ok) return ok; for (let i = 0; i < 5; i++) { mira(a.x, a.y, a.z); paso(); } const antes = G.usados.size + G.marcas.size + G.gastos.size, q = yo(), dd = Math.hypot(a.x - q.x, a.z - q.z) || 1, pr = L.delante(P.pos, (a.x - q.x) / dd, (a.z - q.z) / dd); tecla("KeyE", true); for (let i = 0; i < 30; i++) paso(); tecla("KeyE", false); for (let i = 0; i < 20; i++) paso(); yield; const bien = G.usados.size + G.marcas.size + G.gastos.size > antes; if (!bien && !a.repite) di(`${a.id}: E no hace nada (cartel: ${pr ? pr.texto : "ninguno"}; estoy en ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)})`); else di(`usa ${a.id}`); return bien; }
    r.gen = (function* () {
      let vueltas = 0, nada = 0; const fallados = new Map();
      while (!hecho() && vueltas++ < 400) {
        const p = G.paso, en = G.meta?.() ?? p?.en; if (!p || !en) { for (let i = 0; i < 30; i++) paso(); yield; continue; } if (r.paso !== p.id) { r.paso = p.id; di(`→ ${p.id}: ${p.texto.es}`); nada = 0; }
        if (window.__traza) { const q = yo(), c = red.camino(q, { x: en[0], y: suelo(en[1], en[0], en[2]), z: en[2] }, L.pasa); di(`traza desde ${q.x.toFixed(1)},${q.y.toFixed(1)},${q.z.toFixed(1)} a suelo ${suelo(en[1], en[0], en[2])}: ${c ? c.filter((_, i) => i % 6 === 0 || i === c.length - 1).map((k) => [red.px[k], red.py[k].toFixed(1), red.pz[k]].join('/')).join(' ') : 'sin camino'}`); }
        const estado = () => G.usados.size + G.marcas.size + G.abiertas.size + G.hechos.size + G.limpios.size + (G.paso?.id ?? ""), e0 = estado();
        let ok = yield* ve(en[0], suelo(en[1], en[0], en[2]), en[2], 0.6, () => estado() !== e0 && G.paso?.id !== p.id);
        if (hecho()) break;
        const sirve = (a) => G.sirve(a) && !G.usado(a) && G.cumple(a.necesita) && (fallados.get(a.id) ?? 0) < 3;
        if (ok === null) { // (una corriente que sube: se mete en el tiro, se deja llevar y sale por arriba)
          const q = yo(), c = (L.n.corrientes ?? []).find((c) => c.sale && (!c.con || G.tiene(c.con)) && Math.abs(q.y - c.sale[0][1]) < 1.2 && en[1] > c.sale[1][1] - 0.5), dentro = () => { const v = yo(); return c && v.x > c.x0 + 0.5 && v.x < c.x1 - 0.5 && v.z > c.z0 + 0.8 && v.z < c.z1 - 0.8; };
          if (c && !dentro()) yield* ve(...c.sale[0], 0.45, dentro); if (c && dentro()) { const [x, y, z] = c.sale[1]; let f = 0; for (; f < 60 * 20 && !(yo().y < y + 0.5 && yo().y > y - 0.3 && Math.hypot(yo().x - x, yo().z - z) < 0.8); f++) { mira(x, y + 1.5, z); anda(yo().y > y + 0.35); paso(); if (f % 30 === 29) yield; } anda(false); di(f < 1200 ? `sube por ${c.id} en ${(f / 60).toFixed(1)} s` : `ATASCO: no sale de ${c.id} (${JSON.stringify(yo())})`); if (f >= 1200) { r.atascos = (r.atascos ?? 0) + 1; P.pos.set(O.x + x, y + 0.02, O.z + z); } continue; }
        }
        if (ok === null) { // (sin camino: cerrojos del lado bueno y palancas que se repiten)
          if (L.corredizos?.some((c) => c.k.fase !== "quieta")) { for (let i = 0; i < 60; i++) paso(); yield; continue; } // (espera a que acaben de correr)
          let hay = false; for (const d of L.n.puertas) if (d.cierre === "otroLado" && d.desde && G.puerta(d) === "cerrada") { const [dx, dz] = N[d.desde]; if (yield* ve(d.x + dx * 1.1, d.y, d.z + dz * 1.1, 0.4)) { mira(d.x, d.y + 1.2, d.z); paso(); tecla("KeyE", true); for (let i = 0; i < 20; i++) paso(); tecla("KeyE", false); if (G.puerta(d) !== "cerrada") { di(`abre ${d.id}`); hay = true; break; } } }
          if (!hay) for (const a of L.n.aparatos.filter((a) => a.repite || sirve(a))) if (yield* usa(a)) { hay = true; break; } else if (!a.repite) fallados.set(a.id, (fallados.get(a.id) ?? 0) + 1);
          if (!hay) { for (let i = 0; i < 120; i++) paso(); yield; if (++nada > 12) { const q = yo(); di(`SIN CAMINO a «${p.id}» (${en}) desde ${L.zona} (${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)})`); r.perdido = true; break; } } continue;
        }
        const cerca = L.n.aparatos.filter((a) => sirve(a) && Math.hypot(a.x - en[0], a.z - en[2]) < 3.5 && Math.abs(a.y - en[1]) < 2.4 && !(a.repite && G.tiene(a.repite)));
        for (const a of cerca) { if (!(yield* usa(a))) fallados.set(a.id, (fallados.get(a.id) ?? 0) + 1); if (hecho() || G.paso?.id !== p.id) break; }
        if (estado() === e0 && p.cuenta) { const q = yo(), v = [...L.vivos.values()].flat().filter((d) => d.alive).map((d) => ({ x: d.group.position.x - O.x, y: d.group.position.y, z: d.group.position.z - O.z })).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z, 4 * (a.y - q.y)) - Math.hypot(b.x - q.x, b.z - q.z, 4 * (b.y - q.y)))[0]; if (v && (yield* ve(v.x, v.y, v.z, 1.5)) === true) { nada = Math.max(0, nada - 1); for (let i = 0; i < 170; i++) paso(); yield; } } // (despejar: va a por quien quede)
        if (estado() === e0 && nada % 4 === 1) { const q = yo(), a = Math.random() * 6.28, l = []; for (let k = 0; k < red.px.length; k++) if (Math.abs(red.py[k] - q.y) < 0.3 && Math.hypot(red.px[k] - q.x - Math.cos(a) * 2, red.pz[k] - q.z - Math.sin(a) * 2) < 0.6) l.push(k); if (l.length) yield* ve(red.px[l[0]], red.py[l[0]], red.pz[l[0]]); }
        if (estado() === e0) { for (let i = 0; i < 90; i++) { paso(); if (i % 10 === 9) yield; } if (++nada > 45) { const q = yo(); di(`NADA QUE HACER en «${p.id}» desde hace rato: ${L.zona} (${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)})`); r.perdido = true; break; } } else nada = 0;
      }
      anda(false); r.fin = true;
    })();
  });
  let dicho = 0, r;
  for (;;) { r = await p.evaluate(() => { const r = window.__robot, t = performance.now(); try { while (!r.fin && performance.now() - t < 4000) if (r.gen.next().done) r.fin = true; } catch (e) { r.fin = true; r.log.push("FALLO " + (e.stack ?? e).toString().slice(0, 400)); } return { t: r.t, log: r.log, fin: r.fin, atascos: r.atascos ?? 0, gana: window.__game.raid.lugar?.guion.ganado ?? true }; }); for (; dicho < r.log.length; dicho++) T(`1-${n}`, r.log[dicho]); if (r.fin || r.t > +tope) break; }
  T(`1-${n} ${r.gana ? "TERMINADO" : "SIN TERMINAR"} en ${r.t.toFixed(0)} s de juego, ${r.atascos} atascos`); if (!r.gana || r.atascos) mal++;
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 600; i++) { if (i % 60 === 0 && g.raid.active === false) break; g.step(1 / 60); } g.returnHub(); for (let i = 0; i < 30; i++) g.step(1 / 60); }); // (que acabe la escena de victoria: si no, corta el nivel siguiente)
}
await b.close(); process.exit(mal ? 1 : 0);
