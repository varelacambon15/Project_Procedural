// node rutas-1-4.mjs url [semillas=7,101] : en el juego real, rutas alternativas y vueltas del 1-1 al 1-4
// (mismo recorrido lógico que tests/e1-rutas-1-4.test.ts, pero andando con Lugar.red/Lugar.guion, usando
//  raid.extraUse como el jugador y con las semillas indicadas). Un solo navegador; si falta Playwright,
//  sale sin lanzar nada y la comprobación visual queda «sin comprobar».
import { createRequire } from "node:module";

const [url, semillasArg] = process.argv.slice(2), t0 = Date.now(), T = (...m) => console.log(((Date.now() - t0) / 1000).toFixed(0) + "s", ...m);
if (!url) { console.error("uso: node tools/relevo/rutas-1-4.mjs <url> [semillas=7,101]"); process.exit(1); }
let chromium;
try { ({ chromium } = createRequire(import.meta.url)("playwright")); }
catch (e) { console.error("rutas-1-4: falta Playwright en node_modules (" + (String(e?.message ?? e).split("\n")[0]) + "). No se lanza el navegador: rutas en juego real «sin comprobar»."); process.exit(2); }
const semillas = (semillasArg ?? "7,101").split(",").map(Number).filter(Number.isFinite);

// Estado que deja `main` (el robot de niveles-mano) antes de las rutas alternativas, y recorridos por nivel.
// Ops: anda(x,z,y,zona|null,r) · estado(puerta,"cerrada"|"abierta") · aparato(id,yPiso) · abre(puerta) · cruza(puerta)
const ESCENAS = [
  { nivel: "e1-l1", pre: { abiertas: ["acceso", "nucleo", "carga", "ascensor"], marcas: ["tarjeta", "codigo", "copia", "copiado"], usados: ["botiquin", "tarjeta", "palanca", "consola"] }, casos: [
    { nombre: "atajo (ida y vuelta)", ops: [["anda", 26, 28.5, 0, "vestibulo", 1.5], ["estado", "atajo", "cerrada"], ["cruza", "atajo"], ["anda", 25.75, 31.75, 0, "tunel", 1.0], ["abre", "atajo"], ["estado", "atajo", "abierta"], ["cruza", "atajo"], ["anda", 26, 28.5, 0, "vestibulo", 1.2], ["anda", 26, 35, 0, "tunel", 1.5]] },
    { nombre: "deposito (cofre y vuelta)", ops: [["estado", "deposito", "cerrada"], ["aparato", "puerta-deposito", 0], ["estado", "deposito", "abierta"], ["anda", 36, 12.7, 0, "deposito", 1.5], ["anda", 35, 21, 0, "acceso", 1.5]] },
    { nombre: "panel (escondite y vuelta)", ops: [["aparato", "panel", 0], ["estado", "panel", "abierta"], ["anda", 58.7, 44.4, 0, "escondite", 1.5], ["anda", 54, 42, 0, "maquinas", 1.5]] },
    { nombre: "pasarela (ida y vuelta)", ops: [["anda", 38.25, 24, 3.6, "garita", 1.0], ["estado", "pasarela", "cerrada"], ["cruza", "pasarela"], ["anda", 40.75, 24, 3.6, "nucleo", 1.0], ["abre", "pasarela"], ["estado", "pasarela", "abierta"], ["cruza", "pasarela"], ["anda", 35, 18, 3.6, "garita", 1.5], ["anda", 44, 21, 0, "nucleo", 2.0]] },
    { nombre: "carga (ida y vuelta)", ops: [["anda", 53.5, 32.5, 0, "carga", 1.5], ["anda", 47, 40, 0, "maquinas", 2.0]] },
  ] },
  { nivel: "e1-l2", pre: { abiertas: ["montacargas"], marcas: ["pase"], usados: ["pase", "torretas", "soles"] }, casos: [
    { nombre: "galeria (ida y vuelta)", ops: [["anda", 39, 27, 0, "patio", 1.5], ["estado", "galeria", "cerrada"], ["cruza", "galeria"], ["anda", 27, 15, 3.6, "patio", 1.2], ["abre", "galeria"], ["estado", "galeria", "abierta"], ["cruza", "galeria"], ["anda", 27, 15, 3.6, "patio", 1.2], ["anda", 40.5, 20, 3.6, "patio", 1.2], ["anda", 39, 27, 0, "patio", 1.5], ["anda", 32, 10, 3.6, "vigilancia", 2.0]] },
    { nombre: "direccion -> estante -> libreria -> escondite (ida y vuelta)", ops: [["anda", 42.5, 18, 0, "direccion", 1.2], ["aparato", "estante", 0], ["estado", "libreria", "abierta"], ["anda", 60.4, 18.3, 0, "escondite", 1.5], ["anda", 50, 22, 0, "direccion", 2.0]] },
    { nombre: "patio -> recepcion", ops: [["anda", 31.5, 37, 0, "recepcion", 2.0]] },
  ] },
  { nivel: "e1-l3", pre: { abiertas: ["montacargas"], marcas: ["secc-a", "secc-b", "alim-1", "tarjeta", "alim-3", "alim-2"], usados: ["seccionador-a", "seccionador-b", "alimentador-1", "tarjeta", "alimentador-3", "alimentador-2"] }, casos: [
    { nombre: "armario (escondite y vuelta)", ops: [["estado", "armario", "cerrada"], ["aparato", "armario", 3.6], ["estado", "armario", "abierta"], ["anda", 10.9, 15.9, 3.6, "escondite", 1.5], ["anda", 25, 17, 3.6, "anilloN", 1.5]] },
    { nombre: "transformadores (ida y vuelta)", ops: [["anda", 40, 27, 3.6, "anilloE", 1.5], ["estado", "transformadores", "cerrada"], ["cruza", "transformadores"], ["anda", 42.5, 27, 3.6, "transformadores", 1.2], ["abre", "transformadores"], ["estado", "transformadores", "abierta"], ["cruza", "transformadores"], ["anda", 38.5, 27, 3.6, "anilloE", 1.2], ["anda", 45, 30, 3.6, "transformadores", 1.5]] },
    { nombre: "frio (ida y vuelta)", ops: [["anda", 28, 12, 3.6, "frio", 1.5], ["anda", 28, 17.5, 3.6, "anilloN", 1.5]] },
    { nombre: "pozo <-> anillo norte <-> montacargas", ops: [["anda", 26, 28, 0, "pozo", 2.0], ["anda", 25, 17, 3.6, "anilloN", 2.0], ["anda", 26, 28, 0, "pozo", 2.0], ["anda", 28, 17, 0, "montacargas", 1.2]] },
  ] },
  { nivel: "e1-l4", pre: { abiertas: ["filtros", "desague"], marcas: ["con-corriente", "bomba", "volante", "copia", "copiado"], usados: ["interruptor", "bomba", "volante", "valvula"] }, casos: [
    { nombre: "desague <-> montacargas y vuelta al puente", ops: [["anda", 30, 37.5, 0, "desague", 1.5], ["anda", 29.5, 46, 0, "montacargas", 1.5], ["anda", 30, 37.5, 0, "desague", 1.5], ["anda", 30, 27, 0, "balsa", 1.5], ["anda", 29.5, 28, 3.6, null, 1.5]] },
    { nombre: "paso (ida y vuelta)", ops: [["anda", 22.75, 42, 3.6, "llegada", 1.2], ["estado", "paso", "cerrada"], ["cruza", "paso"], ["anda", 20.25, 42, 3.6, "taller", 1.2], ["abre", "paso"], ["estado", "paso", "abierta"], ["cruza", "paso"], ["anda", 23, 42, 3.6, "llegada", 1.2], ["anda", 18, 42, 3.6, "taller", 1.5]] },
    { nombre: "filtros (balsa y vuelta)", ops: [["estado", "filtros", "abierta"], ["anda", 18, 28, 3.6, "balsa", 1.2], ["anda", 15, 28, 3.6, "filtros", 1.2], ["anda", 19, 28, 3.6, "balsa", 1.2], ["anda", 14, 24.5, 3.6, "filtros", 1.5]] },
  ] },
];

let b;
try {
  b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--disable-dev-shm-usage"] });
} catch (e) { console.error("rutas-1-4: no se pudo lanzar el navegador (" + (String(e?.message ?? e).split("\n")[0]) + "). Rutas en juego real «sin comprobar»."); process.exit(2); }
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on("pageerror", (e) => T("ERR", e.message.slice(0, 200)));
await p.addInitScript(() => { try { localStorage.setItem("pg-settings", JSON.stringify({ quality: "low" })); localStorage.setItem("pg-lang", "es"); } catch {} });
try {
  await p.goto(url, { waitUntil: "commit" }); await p.waitForFunction(() => !!window.__game, null, { timeout: 90000 }); T("juego");
  await p.evaluate(() => { const g = window.__game; g.loading.complete = async function () { this.hold(); this.close(); return true; }; g.debug.manual = true; g.debug.noDraw = true; g.newGame(); g.start.close(); g.state = "play"; for (let n = 1; n <= 10; n++) g.camp.levels[`e1-l${n}`] = { done: true, stars: 1 }; });
  let fallos = 0;
  for (const semilla of semillas) {
    for (const esc of ESCENAS) {
      await p.evaluate(([id, sem]) => { const g = window.__game; g.state = "play"; window.__ok = false; Promise.resolve(g.startCampaign(id, sem)).then(() => { window.__ok = true; }); }, [esc.nivel, semilla]);
      try { await p.waitForFunction(() => window.__ok && window.__game.raid.active && !window.__game.loading.active, null, { timeout: 90000 }); }
      catch { T(`${semilla} ${esc.nivel}: NO ARRANCA`); fallos++; continue; }
      const casos = await p.evaluate(([pre, casos]) => {
        const g = window.__game, R = g.raid, L = R.lugar, P = g.player, O = L.h.O, N = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };
        if (!L) return ["sin raid.lugar"];
        L.guion.corriente = true; for (const k of pre.abiertas) L.guion.abiertas.add(k); for (const k of pre.marcas) L.guion.marcas.add(k); for (const k of pre.usados) L.guion.usados.add(k);
        const pasos = (s, quieto) => { for (let i = 0; i < s; i++) { g.state = "play"; for (const l of L.vivos.values()) for (const d of l) d.alive && d.damage(1e9, null, false, d.center); if (quieto) { P.pos.x = O.x + quieto[0]; P.pos.z = O.z + quieto[2]; P.pos.y = quieto[1]; } g.step(1 / 60); } };
        const pon = (x, y, z) => { P.pos.set(O.x + x, y, O.z + z); P.vel.set(0, 0, 0); };
        const mira = (x, y, z, tx, ty, tz) => { const dx = tx - x, dy = ty - (y + 1.6), dz = tz - z, h = Math.hypot(dx, dz) || 1; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, h); return [dx / h, dz / h]; };
        const nodo = (x, z, yRef, r) => { const red = L.red, i0 = Math.floor(x / 0.5), k0 = Math.floor(z / 0.5), R2 = Math.ceil(r / 0.5); let best = -1, bd = Infinity; for (let k = k0 - R2; k <= k0 + R2; k++) for (let i = i0 - R2; i <= i0 + R2; i++) { if (i < 0 || k < 0 || i >= red.nx || k >= red.nz) continue; for (const m of red.casilla[k * red.nx + i]) { if (red.tapa[m] >= 0 && !L.pasa(red.tapa[m])) continue; if (Math.abs(red.py[m] - yRef) > 0.26) continue; const d = Math.hypot(red.px[m] - x, red.pz[m] - z); if (d <= r && d < bd - 1e-9) { best = m; bd = d; } } } return best; };
        const anda = (x, z, yRef, zona, r) => { const red = L.red, yo = { x: P.pos.x - O.x, y: P.pos.y, z: P.pos.z - O.z }, t = nodo(x, z, yRef, r); if (t < 0) return `SIN NODO en (${x},${z}) y~${yRef}`; const c = red.camino(yo, { x: red.px[t], y: red.py[t], z: red.pz[t] }, L.pasa); if (!c) return `SIN CAMINO a (${x},${z}) y~${yRef} desde (${yo.x.toFixed(1)},${yo.y},${yo.z.toFixed(1)})`; for (const k of c) { pon(red.px[k], red.py[k], red.pz[k]); pasos(1); } if (zona && L.zona !== zona) return `acaba en «${L.zona}» (${(P.pos.x - O.x).toFixed(1)},${P.pos.y.toFixed(2)},${(P.pos.z - O.z).toFixed(1)}), no en «${zona}»`; return null; };
        const puerta = (id) => { const q = L.n.puertas.find((d) => d.id === id); return q ? L.guion.puerta(q) : "?"; };
        const cruza = (id) => { const q = L.n.puertas.find((d) => d.id === id), [dx, dz] = N[L.n.puertas.find((d) => d.id === id).desde ?? "s"]; for (let s = -0.6; s <= 0.6001; s += 0.05) { const ox = -dz * s, oz = dx * s; if (L.red.derecho({ x: q.x + dx * 1.2 + ox, y: q.y, z: q.z + dz * 1.2 + oz }, { x: q.x - dx * 1.2 + ox, y: q.y, z: q.z - dz * 1.2 + oz }, L.pasa)) return true; } return false; };
        const ejecuta = (op) => {
          const [t] = op;
          if (t === "anda") { const [, x, z, y, zona, r] = op; return anda(x, z, y, zona, r); }
          if (t === "estado") { const [, id, esp] = op, est = puerta(id); return (est === "cerrada") === (esp === "cerrada") ? null : `puerta ${id}: «${est}», se esperaba «${esp}»`; }
          if (t === "cruza") { const [, id] = op, ok = cruza(id), esp = puerta(id) === "cerrada"; return ok === !esp ? null : `cruza ${id}: ${ok ? "sí" : "no"} con la puerta ${esp ? "cerrada" : "abierta"}`; }
          if (t === "abre") {
            const [, id] = op, q = L.n.puertas.find((d) => d.id === id), [dx, dz] = N[q.desde ?? "s"], x = q.x + dx * 1.0, z = q.z + dz * 1.0;
            pon(x, q.y, z); const [fx, fz] = mira(x, q.y, z, q.x, q.y + 1.2, q.z); pasos(2, [x, q.y, z]); const pr = R.extraPrompt(P.pos, fx, fz);
            if (!pr?.use) return `abre ${id}: sin prompt usable (${pr ? pr.key : "ninguno"})`;
            R.extraUse(P.pos, fx, fz); pasos(12, [x, q.y, z]); return null;
          }
          if (t === "aparato") {
            const [, id, y] = op, a = L.n.aparatos.find((q) => q.id === id), [dx, dz] = N[a.mira], x = a.x + dx * 0.8, z = a.z + dz * 0.8, e = anda(x, z, y, null, 1.4);
            if (e) return `aparato ${id}: ${e}`;
            pon(x, y, z); const [fx, fz] = mira(x, y, z, a.x, a.y, a.z); pasos(2, [x, y, z]); const pr = R.extraPrompt(P.pos, fx, fz);
            if (!pr?.use) return `aparato ${id}: sin prompt usable (${pr ? pr.key : "ninguno"})`;
            R.extraUse(P.pos, fx, fz); pasos(24, [x, y, z]); return null;
          }
          return `op desconocida ${t}`;
        };
        return casos.map((c) => { for (const op of c.ops) { const e = ejecuta(op); if (e) return `${c.nombre}: ${e}`; } return `${c.nombre}: OK`; });
      }, [esc.pre, esc.casos]).catch((e) => esc.casos.map((c) => `${c.nombre}: evaluación interrumpida (${String(e?.message ?? e).split("\n")[0]})`));
      for (const linea of casos) { T(`${semilla} ${esc.nivel} ${linea}`); if (!linea.endsWith(": OK")) fallos++; }
    }
  }
  T(fallos ? `FALLOS ${fallos}` : "sin fallos");
  await b.close(); process.exit(fallos ? 1 : 0);
} catch (e) { console.error("rutas-1-4: error en juego real (" + (String(e?.message ?? e).split("\n")[0]) + "). «sin comprobar»."); try { await b.close(); } catch {} process.exit(2); }
