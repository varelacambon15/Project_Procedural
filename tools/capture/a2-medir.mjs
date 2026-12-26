// Auditoría A2: medida automática de TODAS las armas de assets/weapons/manifest.json, en el juego real
// (viewmodel montado y animado), 6 medidas por arma. Recorre el manifest y equipa cada arma con el generador y
// ensamblador del propio juego (la página ya los trae) y mide sin capturar ni una imagen.
//
// MÉTODO Y UMBRAL DE CADA MEDIDA (avisos «primer filo»: ordenan el repaso, no son leyes):
//  1) Huecos/solapes entre piezas montadas — patrón de juntas.ts (surfacePoints juntas.ts:56, minDist juntas.ts:114,
//     roles estructurales juntas.ts:150, «charging» fuera juntas.ts:148): por pieza, distancia mínima de su
//     superficie muestreada (paso ~3 mm, interior de triángulos incluido) a la pieza estructural más cercana, en el
//     sistema del arma. Solape: pares con distancia < 0,5 mm, estimado con AABB comunes (patrón solapes.mjs:
//     intersección 3D y cuánto se mete una pieza en otra a lo largo del arma). NO voxeliza: no sustituye a
//     `juntas.ts --solape`. AVISO: hueco > 2 mm (juntas.ts:4: «> 2 mm se ve como pieza flotando») o solape > 25 %
//     SOLO si además los centros de las cajas casi coinciden (< 15 % del tamaño menor): piezas encajadas por
//     diseño (culata sobre receiver, corredera sobre armazón) solapan en AABB sin estar mal.
//  2) Distancia de cada mano a su agarre en TODA la recarga (recarga y recargaEnVacio, fotograma a fotograma; no
//     solo reposo) — palma como en gripcheck.mjs:122 (v2 huesos: centroide de nudillos mezclado con la muñeca).
//     Métrica de asiento = palma↔SUPERFICIE del arma − 1,15 cm de radio de palma (gripcheck.mjs:168); los anclas del
//     modelo NO coinciden con la palma por diseño (medido: 4-5 cm con la palma bien apoyada). Si la palma queda a
//     > 7,5 cm de toda la malla no hay medida (null): en acciones asentadas cuenta como mano flotante, en
//     recarga/inspección es el viaje de diseño. REGLA DE PRESENCIA: si con el arma asentada el ancla más cercana de
//     una mano queda SIEMPRE a > 25 cm, el juego no apoya esa mano en esta arma (pistola a una mano: izquierda a
//     ~83 cm) → su asiento no se juzga y se anota «unaMano». AVISO: asiento > 1,5 cm (umbral de gripcheck.mjs:8) en
//     reposo/disparo/ads; el viaje máximo de recarga/recargaEnVacio/inspección (palma↔ancla más cercana, ~43 cm
//     hasta la bolsa, fase «pouch») se registra como dato, sin veredicto.
//  3) Eje de boca contra mira (desviación) — TODO en el sistema del arma: m.muzzle y (sightX, sightY, sightZ) de
//     gun.ts:1008 ya son coordenadas del arma (el bore va por +X con z=0). Desviación lateral = |z_mira − z_boca|
//     (mm) y ángulo horizontal entre el eje del cañón (+X) y la línea mira→boca (grados); altura mira↔boca
//     informativa. Medirlo en mundo era paralaje (el arma vive a ~6 m del origen). AVISO: |ángulo| > 1,5° o
//     lateral > 5 mm.
//  4) Dedos que atraviesan la malla — distancia yema↔superficie (punto↔triángulo exacto, patrón pointTri2 de
//     gripcheck.mjs:86, Ericson; rejilla de 5 cm) para 4 dedos + pulgar de cada mano en TODAS las acciones, más
//     PENETRACIÓN con signo: lado de la yema respecto a la normal del triángulo más próximo (supone bobinado
//     consistente por pieza; si un pack viniera invertido se vería como penetración sistemática en la muestra).
//     El signo SOLO se evalúa con la yema a < 2 cm de la superficie (más lejos, el triángulo «más próximo» es
//     arbitrario y daba penetraciones falsas de 2-14 cm). MEDIDA INFORMATIVA, SIN AVISO: en la muestra los valores
//     se agolpan justo bajo el tope (15-20 mm) en TODAS las armas y acciones — firma de artefacto de mallas
//     abiertas/cóncavas (una yema legítima dentro del aro del guardamonte lee «dentro»), no de dedos atravesados.
//     El dato (minTipMm, penetranMm) queda en el JSON para el repaso; la confirmación visual es de vmdedos.mjs.
//  5) Saltos bruscos entre fotogramas — por acción, transformación del arma RELATIVA a la cámara (posición local y
//     cuaternión) en cada fotograma; velocidad lineal (m/s) y angular (rad/s) entre consecutivos. Umbral inspirado
//     en maxAngularSpeed (vmpose.ts:120, «detecta manos locas y saltos»). AVISO: > 10 rad/s o > 4 m/s. Con 16
//     fotogramas por acción, un salto más corto que el paso de muestreo puede no verse (nota conocida).
//  6) Piezas o anclas fuera de pantalla en cadera — pose de reposo: caja proyectada de cada pieza (patrón de caja
//     proyectada de vmhoja.mjs y vmcap.mjs MEASURE) con margen del 2 %; una pieza ENTERA fuera → aviso. Anclas
//     fuera: informativo (la boca de un fusil largo puede rozar el borde sin ser defecto).
//
// QUÉ NO MIDE: oclusión ADS en % (adscheck.mjs), huecos voxelizados exactos ni «asoma» por vóxeles
// (juntas.ts --solape), lectura visual de dedos en silueta (vmdedos.mjs), materiales/texturas, audio, balanceo del
// jugador, balística ni rendimiento. Umbrales = primer filo para ordenar el repaso, no veredicto final.
//
// Recorrido del manifest: TODAS las entradas de assets/weapons/manifest.json (407). Entradas con rol
// receiver/body/frame se montan como arma propia (layouts modular-long / modular-pistol / body, con partes
// «from» = la propia entrada; scope incrustada = optic propia, como generator.ts:697). Donantes (front/stock/grip
// sueltos, silenciadores, visores y accesorios) se montan sobre un anfitrión del mismo tipo (cajón modular
// generado con semilla fija, pieza sustituida / spec.muzzle / spec.optic): la medida es de la pieza EN CONTEXTO.
//
// Uso:
//   node tools/capture/a2-medir.mjs --limit 12           (muestra: una por tipo + resto uniforme; ideal para verificar)
//   node tools/capture/a2-medir.mjs                      (barrido completo: 407 armas, ~1-2 h, un solo navegador)
//   node tools/capture/a2-medir.mjs --only q-pistol-1,x-lib-gm-rieles-corto --frames 24
//   [--url http://localhost:5199/] [--port 5219] [--out docs] [--frames 16]
// Requisitos: levanta él mismo un servidor vite (puerto --port, 5219 por defecto) si no hay --url; Playwright se
// resuelve del proyecto o de la caché de npx. UN solo navegador a la vez en toda la máquina: si falla, NO reintenta.
// Salida: <out>/auditoria-a2.json (crudo por arma, filas por acción) y <out>/auditoria-a2.md (resumen peor→mejor).
// Cada arma que falla se anota «error: <motivo corto>» y el recorrido SIGUE; nunca aborta a mitad por un arma
// (si 3 armas seguidas fallan por recorrido/página, para el barrido: la página está colgada).
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
const LIMIT = arg("limit", "") ? Number(arg("limit", "")) : null;
const ONLY = (arg("only", "") || "").split(",").map((s) => s.trim()).filter(Boolean);
const FRAMES = Math.max(4, Number(arg("frames", 16)));
const OUT = path.resolve(RAIZ, arg("out", "docs"));
const URL_ = arg("url", "") || null;
const PORT = Number(arg("port", 5219)); // (los puertos 5213/5220/5241/5243 son de otros encargos: no usar)
const [W, H] = [1280, 720];

// ---- Playwright: proyecto, NODE_PATH o caché de npx (sin dependencias nuevas) ----
function cargaPlaywright() {
  try { return createRequire(import.meta.url)("playwright"); } catch { /* siguiente */ }
  for (const c of ["C:/Users/avarela/AppData/Local/npm-cache/_npx", "C:/Users/varel/AppData/Local/npm-cache/_npx"]) {
    if (!existsSync(c)) continue;
    for (const d of readdirSync(c)) {
      const idx = path.join(c, d, "node_modules", "playwright", "index.js");
      if (existsSync(idx)) { try { return createRequire(idx)("playwright"); } catch { /* siguiente */ } }
    }
  }
  throw new Error("Playwright no encontrado (proyecto, NODE_PATH ni caché de npx)");
}

const withTimeout = (p, ms, tag) => {
  let t;
  // Limpia el temporizador al resolverse O rechazarse la carrera (si no, queda un setTimeout de 240 s vivo por
  // arma y el proceso tarda en salir). La semántica no cambia: quien resuelva primero sigue ganando.
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`timeout ${tag} (${ms} ms)`)), ms); })]).finally(() => clearTimeout(t));
};
const corto = (e) => String(e?.message ?? e).replace(/\s+/g, " ").slice(0, 180);

// ---- Servidor de desarrollo (uno solo, propio; se apaga al terminar) ----
let servidor = null;
async function levantaServidor() {
  if (URL_) return URL_;
  const url = `http://127.0.0.1:${PORT}/`;
  const vite = path.join(RAIZ, "node_modules", "vite", "bin", "vite.js");
  if (!existsSync(vite)) throw new Error(`falta ${vite} (¿junction de node_modules?)`);
  // (vite 5 se liga por defecto a ::1 y el fetch de Node pide 127.0.0.1: forzamos IPv4)
  servidor = spawn(process.execPath, [vite, "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], { cwd: RAIZ, stdio: "ignore" });
  servidor.on("error", () => {});
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    try { const r = await fetch(url); if (r.ok) return url; } catch { /* aún no */ }
    if (servidor.exitCode !== null) throw new Error(`vite salió con código ${servidor.exitCode} (¿puerto ${PORT} ocupado?)`);
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`vite no respondió en ${url} en 120 s`);
}

// ---- Arranque de la página (patrón vmcap.mjs:46 boot) ----
async function boot(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 240000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 240000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    g.newGame(); g.start.close(); g.state = "play";
    g.debug.manual = true; g.debug.noDraw = true;
    const st = document.createElement("style");
    st.textContent = "body > *:not(canvas){visibility:hidden !important} canvas{visibility:visible !important}";
    document.head.appendChild(st);
    g.player.pos.set(0, 0, 6); g.player.yaw = Math.PI; g.player.pitch = -0.05;
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    g.debug.noDraw = false;
  });
  await page.evaluate(instalaA2);
  await page.waitForFunction(() => !!window.__A2, null, { timeout: 30000 });
}

// ---- Herramientas EN LA PÁGINA (se instalan una vez; toda la medida vive aquí) ----
function instalaA2() {
  const g = window.__game;
  const corto = (e) => String(e?.message ?? e).replace(/\s+/g, " ").slice(0, 180); // (copia del de Node para los errores por arma)
  const V3C = g.gun.camera.position.constructor;    // THREE.Vector3
  const QC = g.gun.camera.quaternion.constructor;   // THREE.Quaternion
  const M4C = g.gun.camera.matrixWorld.constructor; // THREE.Matrix4
  const A2 = {};

  const vmCam = () => { const cam = g.gun.camera; return cam.children.find((c) => c.isPerspectiveCamera); };
  const pasos = (n) => { g.debug.noDraw = true; for (let i = 0; i < n; i++) g.step(1 / 60); g.debug.noDraw = false; };

  // Equipar (patrón vmcap.mjs:85 equip)
  async function equipa(spec, mi = null) {
    const gun = g.gun;
    const it = { uid: 600000 + Math.floor(Math.random() * 99999), spec, ammo: spec.stats.cargador };
    g.inv.equip[0] = it; g.inv.equip[1] = null; g.inv.active = 0;
    gun.pending = null; gun.holsterT = 0; gun.model = null;
    await gun.equip(it, true);
    for (let i = 0; i < 400 && !gun.model; i++) {
      // Re-chequeo del token en cada vuelta del sondeo: si el timeout del barrido saltó durante el equip,
      // esta medición quedó abandonada y no debe seguir esperando/montando su arma (ventana (a)).
      if (abandonada(mi)) throw Object.assign(new Error(msgAbandono), { abandonada: true });
      await new Promise((r) => setTimeout(r, 25));
    }
    if (!gun.model) throw new Error("el modelo no llegó en 10 s");
    g.debug.fire = false; g.debug.aim = false; gun.inspectT = 0; gun.reloadT = 0;
    pasos(120); // asentado en cadera
  }

  // ---- Spec desde una entrada del manifest ----
  const hostsCache = new Map();
  function hostDe(tipo, role) {
    const k = tipo + ":" + role;
    if (hostsCache.has(k)) return hostsCache.get(k);
    // muzzle/scope van en spec.muzzle/spec.optic (gun.ts:1007), no como pieza del host: vale cualquier modular-long
    const cualquiera = role === "muzzle" || role === "scope";
    for (let s = 1; s < 90; s++) {
      let w = null;
      try { w = g.gen.generate(s, tipo, "comun"); } catch { continue; }
      if (w?.layout === "modular-long" && (cualquiera || w.parts.some((p) => p.role === role))) { hostsCache.set(k, s); return s; }
    }
    hostsCache.set(k, null);
    return null;
  }
  function specDe(entry) {
    const parts = entry.parts ?? [];
    const propio = (p) => ({ role: p.role, from: entry.id });
    const base = (tipo) => {
      for (let s = 7; s < 70; s++) { try { return g.gen.generate(s, tipo, "comun"); } catch { /* siguiente */ } }
      throw new Error(`sin spec base de tipo ${tipo}`);
    };
    if (parts.some((p) => p.role === "receiver")) {
      const t = base(entry.type);
      return { modo: "modular-long", spec: { ...t, name: entry.label, seed: 1, layout: "modular-long", ...(entry.clase ? { clase: entry.clase } : {}), barrelLength: 1, parts: parts.map(propio), optic: null, muzzle: null, device: null, tweaks: null } };
    }
    if (parts.some((p) => p.role === "frame")) {
      const t = base(entry.type);
      return { modo: "modular-pistol", spec: { ...t, name: entry.label, seed: 1, layout: "modular-pistol", ...(entry.clase ? { clase: entry.clase } : {}), barrelLength: 1, parts: parts.map(propio), optic: null, muzzle: null, device: null, tweaks: null } };
    }
    if (parts.some((p) => p.role === "body")) {
      const ps = parts.filter((p) => p.role === "body").map(propio);
      if (entry.sockets?.magazine) ps.push({ role: "magazine", from: entry.id });
      const scopePropia = parts.some((p) => p.role === "scope");
      // El generador excluye por diseño accessory/flamethrower/launcher (generator.ts:455): para esos tipos se
      // hereda una base de rifle (archetype/stats/anim) y solo se sustituyen tipo, piezas y nombre.
      let t;
      try { t = base(entry.type); } catch { t = base("rifle"); }
      return { modo: "body", spec: { ...t, type: entry.type, name: entry.label, seed: 1, layout: "body", ...(entry.clase ? { clase: entry.clase } : {}), barrelLength: 1, parts: ps, optic: scopePropia ? entry.id : null, muzzle: null, device: null, tweaks: null } };
    }
    // Donante: se mide montada en un anfitrión del mismo tipo (piezas sueltas, silenciadores, visores, accesorios)
    const role = ["front", "stock", "grip", "muzzle", "scope"].find((r) => parts.some((p) => p.role === r));
    if (!role) throw new Error("sin rol montable (¿pieza sin front/stock/grip/muzzle/scope?)");
    const tipoHost = entry.type === "accessory" ? "rifle" : entry.type;
    const semilla = hostDe(tipoHost, role);
    if (semilla === null) throw new Error(`sin anfitrión modular de ${tipoHost} con rol ${role}`);
    const host = g.gen.generate(semilla, tipoHost, "comun");
    let spec;
    if (role === "muzzle") spec = { ...host, muzzle: entry.id, optic: null, device: null };
    else if (role === "scope") spec = { ...host, optic: entry.id, muzzle: null, device: null };
    else spec = { ...host, parts: host.parts.map((p) => (p.role === role ? { ...p, from: entry.id } : p)), optic: null, muzzle: null, device: null };
    return { modo: `donante:${role}@${host.parts[0].from}`, spec };
  }

  // ---- Geometría: triángulos y puntos de superficie en el sistema del arma ----
  // (patrón juntas.ts:56 surfacePoints, con muestreo del interior de los triángulos)
  function trisDe(objs, inv, topeTris = 12000) {
    const out = [];
    const a = new V3C(), b = new V3C(), c = new V3C();
    for (const root of objs) root.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false;
      if (!vis) return;
      const pos = o.geometry.attributes.position; if (!pos) return;
      const idx = o.geometry.index, n = idx ? idx.count : pos.count;
      const paso = Math.max(1, Math.ceil(n / 3 / topeTris));
      for (let t = 0; t + 2 < n; t += 3 * paso) {
        a.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        b.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        c.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
        out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
    });
    return new Float32Array(out);
  }
  function puntosDe(soup, paso = 0.003, tope = 24000) {
    const out = [];
    const total = soup.length / 9;
    const stride = Math.max(1, Math.ceil(total / Math.max(1, tope / 6)));
    for (let t = 0; t < total; t += stride) {
      const o = t * 9;
      const ax = soup[o], ay = soup[o + 1], az = soup[o + 2], bx = soup[o + 3], by = soup[o + 4], bz = soup[o + 5], cx = soup[o + 6], cy = soup[o + 7], cz = soup[o + 8];
      const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - bx, cy - by, cz - bz), Math.hypot(ax - cx, ay - cy, az - cz));
      const k = Math.min(30, Math.max(1, Math.ceil(L / paso)));
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) {
        const u = i / k, v = j / k, w = 1 - u - v;
        out.push(ax * w + bx * u + cx * v, ay * w + by * u + cy * v, az * w + bz * u + cz * v);
      }
    }
    return new Float32Array(out);
  }
  const cajaDe = (soup) => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < soup.length; i += 3) {
      if (soup[i] < x0) x0 = soup[i]; if (soup[i] > x1) x1 = soup[i];
      if (soup[i + 1] < y0) y0 = soup[i + 1]; if (soup[i + 1] > y1) y1 = soup[i + 1];
      if (soup[i + 2] < z0) z0 = soup[i + 2]; if (soup[i + 2] > z1) z1 = soup[i + 2];
    }
    return [x0, y0, z0, x1, y1, z1];
  };
  // Rejilla de puntos (celda 5 mm) y distancia mínima con tope — patrón juntas.ts:114 minDist
  function gridDe(pts, celda = 0.005) {
    const m = new Map();
    for (let i = 0; i < pts.length; i += 3) {
      const k = `${Math.floor(pts[i] / celda)},${Math.floor(pts[i + 1] / celda)},${Math.floor(pts[i + 2] / celda)}`;
      let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(i);
    }
    return { m, celda };
  }
  function minDist(pa, gridB, pb, R = 0.03) {
    const C = gridB.celda, m = gridB.m;
    // caja de B: descarta puntos de A lejanos de golpe (juntas.ts:121) y radio adaptativo mientras se estrecha best
    let bx0 = Infinity, by0 = Infinity, bz0 = Infinity, bx1 = -Infinity, by1 = -Infinity, bz1 = -Infinity;
    for (let j = 0; j < pb.length; j += 3) {
      if (pb[j] < bx0) bx0 = pb[j]; if (pb[j] > bx1) bx1 = pb[j];
      if (pb[j + 1] < by0) by0 = pb[j + 1]; if (pb[j + 1] > by1) by1 = pb[j + 1];
      if (pb[j + 2] < bz0) bz0 = pb[j + 2]; if (pb[j + 2] > bz1) bz1 = pb[j + 2];
    }
    let best = R;
    for (let i = 0; i < pa.length; i += 3) {
      const x = pa[i], y = pa[i + 1], z = pa[i + 2];
      const lb = Math.hypot(Math.max(0, bx0 - x, x - bx1), Math.max(0, by0 - y, y - by1), Math.max(0, bz0 - z, z - bz1)) - C;
      if (lb >= best) continue;
      const xi = Math.floor(x / C), yi = Math.floor(y / C), zi = Math.floor(z / C);
      const r = Math.ceil(best / C);
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
        const l = m.get(`${xi + dx},${yi + dy},${zi + dz}`); if (!l) continue;
        for (const j of l) {
          const d = (x - pb[j]) ** 2 + (y - pb[j + 1]) ** 2 + (z - pb[j + 2]) ** 2;
          if (d < best * best) best = Math.sqrt(d);
        }
        if (best < 1e-4) return 0;
      }
    }
    return best;
  }
  // Punto-triángulo exacto (Ericson) — patrón gripcheck.mjs:86 pointTri2
  // Deja en PT el punto más próximo (lo usa ladoMalla para el signo de penetración).
  const PT = [0, 0, 0];
  function puntoTri(px, py, pz, t) {
    const ax = t[0], ay = t[1], az = t[2], abx = t[3] - ax, aby = t[4] - ay, abz = t[5] - az, acx = t[6] - ax, acy = t[7] - ay, acz = t[8] - az;
    const apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    let x = ax, y = ay, z = az;
    if (!(d1 <= 0 && d2 <= 0)) {
      const bpx = px - t[3], bpy = py - t[4], bpz = pz - t[5], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) { x = t[3]; y = t[4]; z = t[5]; }
      else {
        const vc0 = d1 * d4 - d3 * d2;
        if (vc0 <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); x = ax + abx * v; y = ay + aby * v; z = az + abz * v; }
        else {
          const cpx = px - t[6], cpy = py - t[7], cpz = pz - t[8], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
          if (d6 >= 0 && d5 <= d6) { x = t[6]; y = t[7]; z = t[8]; }
          else {
            const vb0 = d5 * d2 - d1 * d6;
            if (vb0 <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); x = ax + abx * w; y = ay + aby * w; z = az + abz * w; }
            else {
              const va0 = d3 * d6 - d5 * d4;
              if (va0 <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); x = t[3] + (t[6] - t[3]) * w; y = t[4] + (t[7] - t[4]) * w; z = t[5] + (t[8] - t[5]) * w; }
              else { const den = 1 / (va0 + vb0 + vc0), v = vb0 * den, w = vc0 * den; x = ax + abx * v + acx * w; y = ay + aby * v + acy * w; z = az + abz * v + acz * w; }
            }
          }
        }
      }
    }
    return Math.hypot(px - x, py - y, pz - z);
  }
  // Rejilla de TRIÁNGULOS (celda 5 cm; alcance de consulta 7,5 cm, como la sonda de agarre de gripcheck.mjs:71)
  function gridTris(soup, celda = 0.05) {
    const m = new Map();
    const total = soup.length / 9;
    for (let t = 0; t < total; t++) {
      const o = t * 9;
      for (let x = Math.floor(Math.min(soup[o], soup[o + 3], soup[o + 6]) / celda); x <= Math.floor(Math.max(soup[o], soup[o + 3], soup[o + 6]) / celda); x++)
        for (let y = Math.floor(Math.min(soup[o + 1], soup[o + 4], soup[o + 7]) / celda); y <= Math.floor(Math.max(soup[o + 1], soup[o + 4], soup[o + 7]) / celda); y++)
          for (let z = Math.floor(Math.min(soup[o + 2], soup[o + 5], soup[o + 8]) / celda); z <= Math.floor(Math.max(soup[o + 2], soup[o + 5], soup[o + 8]) / celda); z++) {
            const k = `${x},${y},${z}`; let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(t);
          }
    }
    return { m, soup, celda };
  }
  function distMalla(grid, p, alcance = 0.075) {
    const C = grid.celda, r = Math.ceil(alcance / C);
    const xi = Math.floor(p.x / C), yi = Math.floor(p.y / C), zi = Math.floor(p.z / C);
    let best = Infinity, bT = -1, bx = 0, by = 0, bz = 0;
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
      const l = grid.m.get(`${xi + dx},${yi + dy},${zi + dz}`); if (!l) continue;
      for (const t of l) {
        const o = t * 9;
        const d = puntoTri(p.x, p.y, p.z, [grid.soup[o], grid.soup[o + 1], grid.soup[o + 2], grid.soup[o + 3], grid.soup[o + 4], grid.soup[o + 5], grid.soup[o + 6], grid.soup[o + 7], grid.soup[o + 8]]);
        if (d < best) { best = d; bT = t; bx = PT[0]; by = PT[1]; bz = PT[2]; }
      }
    }
    // penetración firmada respecto al triángulo ganador (distMalla.pen > 0 = yema dentro de la malla; ver cabecera 4).
    // Solo con la yema a < 2 cm de la superficie: más lejos, el triángulo «más próximo» es arbitrario y el signo no
    // significa nada (daba penetraciones de 20-145 mm en manos en la bolsa).
    distMalla.pen = 0;
    if (Number.isFinite(best) && best > 1e-6 && best < 0.02 && bT >= 0) {
      const o = bT * 9, s = grid.soup;
      const nx = (s[o + 4] - s[o + 1]) * (s[o + 8] - s[o + 2]) - (s[o + 5] - s[o + 2]) * (s[o + 7] - s[o + 1]);
      const ny = (s[o + 5] - s[o + 2]) * (s[o + 6] - s[o]) - (s[o + 3] - s[o]) * (s[o + 8] - s[o + 2]);
      const nz = (s[o + 3] - s[o]) * (s[o + 7] - s[o + 1]) - (s[o + 4] - s[o + 1]) * (s[o + 6] - s[o]);
      const L = Math.hypot(nx, ny, nz) || 1;
      if (((p.x - bx) * nx + (p.y - by) * ny + (p.z - bz) * nz) / L < 0) distMalla.pen = best;
    }
    return best;
  }

  // ---- Manos: palma y yemas (patrón gripcheck.mjs:115-137, v2 huesos y v1 grupos) ----
  function manos() {
    const hands = g.gun.arms ?? {};
    const res = { ok: false };
    if (!hands.rightHand || !hands.leftHand) return res;
    const isBone = !!hands.rightHand?.fingers?.[0]?.[0]?.isBone;
    const wp = (o) => o.getWorldPosition(new V3C());
    const boneRaiz = (hand) => { let b = hand.fingers[0][0]; while (b && b.name !== "hand") b = b.parent; return b; };
    const bones = isBone ? { R: boneRaiz(hands.rightHand), L: boneRaiz(hands.leftHand) } : null;
    const palmOf = (hand, b) => {
      if (isBone) { const c = hand.fingers.map((ch) => wp(ch[0])).reduce((a, p) => a.add(p), new V3C()).multiplyScalar(1 / 4); return c.lerp(wp(b), 0.45); }
      return wp(hand.g);
    };
    const tipOf = (hand, f) => {
      const ch = hand.fingers[f];
      if (isBone) { const a = wp(ch[1]), b = wp(ch[2]); const d = b.clone().sub(a), len = d.length() || 0.02; return b.add(d.normalize().multiplyScalar(len * 0.79)); }
      const out = [new V3C(), new V3C(), new V3C()]; hand.tipWorlds(f, out); return out[2];
    };
    const thumbOf = (hand) => {
      if (isBone) { const a = wp(hand.thumb[1]), b = wp(hand.thumb[2]); const d = b.clone().sub(a), len = d.length() || 0.02; return b.add(d.normalize().multiplyScalar(len * 0.79)); }
      const out = [new V3C(), new V3C(), new V3C()]; hand.tipWorlds(0, out, true); return out[2];
    };
    res.ok = true;
    res.palmR = () => palmOf(hands.rightHand, bones.R);
    res.palmL = () => palmOf(hands.leftHand, bones.L);
    res.tips = () => ({
      R: [0, 1, 2, 3].map((f) => tipOf(hands.rightHand, f)),
      Rt: thumbOf(hands.rightHand),
      L: [0, 1, 2, 3].map((f) => tipOf(hands.leftHand, f)),
      Lt: thumbOf(hands.leftHand),
    });
    return res;
  }

  // ---- Agrupación de piezas montadas (claves como juntas.ts:163) ----
  const SKIPR = new Set(["charging"]); // juntas.ts:148
  const STRUCT = new Set(["receiver", "body", "frame", "slide", "stock", "front", "grip", "magazine", "barrel", "pump", "trigger"]); // juntas.ts:150
  function gruposDe(m, inv) {
    const grupos = new Map();
    for (const p of m.parts) {
      if (SKIPR.has(p.role) || p.object.visible === false) continue;
      const key = p.role + ":" + (p.from?.id ?? p.role);
      if (!grupos.has(key)) grupos.set(key, { role: p.role, id: p.from?.id ?? p.role, objs: [] });
      grupos.get(key).objs.push(p.object);
    }
    for (const gr of grupos.values()) {
      gr.soup = trisDe(gr.objs, inv);
      gr.puntos = puntosDe(gr.soup);
      gr.caja = cajaDe(gr.soup);
      gr.grid = gridDe(gr.puntos);
    }
    return [...grupos.values()];
  }

  // ---- MEDIDA 1: huecos/solapes entre piezas montadas ----
  function midePiezas(lista) {
    const core = lista.find((q) => q.role === "receiver") ?? lista.find((q) => q.role === "body") ?? lista.find((q) => q.role === "frame");
    const filas = [];
    for (const gr of lista) {
      if (gr === core || !gr.puntos.length) continue;
      let hueco = Infinity, con = "";
      for (const q of lista) {
        if (q === gr || !STRUCT.has(q.role) || !q.puntos.length) continue;
        const lb = Math.hypot(Math.max(0, q.caja[0] - gr.caja[3], gr.caja[0] - q.caja[3]), Math.max(0, q.caja[1] - gr.caja[4], gr.caja[1] - q.caja[4]), Math.max(0, q.caja[2] - gr.caja[5], gr.caja[2] - q.caja[5]));
        if (lb >= Math.min(hueco, 0.03)) continue;
        const d = minDist(gr.puntos, q.grid, q.puntos, Math.min(hueco, 0.03));
        if (d < hueco) { hueco = d; con = q.role; }
        if (hueco < 1e-4) break;
      }
      if (!Number.isFinite(hueco)) hueco = 0.03;
      filas.push({ pieza: gr.role, id: gr.id, huecoMm: +(hueco * 1000).toFixed(1), con });
    }
    // Solape: pares que se tocan/atraviesan (< 0,5 mm), estimado con AABB comunes (patrón solapes.mjs)
    let solape = { pct: 0, par: "", meteMm: 0 };
    const vol = (c) => Math.max(0, c[3] - c[0]) * Math.max(0, c[4] - c[1]) * Math.max(0, c[5] - c[2]);
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
      const A = lista[i], B = lista[j];
      if (!A.puntos.length || !B.puntos.length) continue;
      const lb = Math.hypot(Math.max(0, B.caja[0] - A.caja[3], A.caja[0] - B.caja[3]), Math.max(0, B.caja[1] - A.caja[4], A.caja[1] - B.caja[4]), Math.max(0, B.caja[2] - A.caja[5], A.caja[2] - B.caja[5]));
      if (lb >= 0.002) continue;
      if (minDist(A.puntos, B.grid, B.puntos, 0.005) >= 0.0005) continue;
      const ix0 = Math.max(A.caja[0], B.caja[0]), ix1 = Math.min(A.caja[3], B.caja[3]);
      const iy0 = Math.max(A.caja[1], B.caja[1]), iy1 = Math.min(A.caja[4], B.caja[4]);
      const iz0 = Math.max(A.caja[2], B.caja[2]), iz1 = Math.min(A.caja[5], B.caja[5]);
      const comun = Math.max(0, ix1 - ix0) * Math.max(0, iy1 - iy0) * Math.max(0, iz1 - iz0);
      const pct = (100 * comun) / Math.max(1e-9, Math.min(vol(A.caja), vol(B.caja)));
      // Solape AABB alto + centros casi coincidentes = pieza montada ENCIMA de otra (duplicado/desplazada).
      // Encajes por diseño (culata↔receiver, corredera↔armazón) solapan en AABB con centros separados.
      const cA = [(A.caja[0] + A.caja[3]) / 2, (A.caja[1] + A.caja[4]) / 2, (A.caja[2] + A.caja[5]) / 2];
      const cB = [(B.caja[0] + B.caja[3]) / 2, (B.caja[1] + B.caja[4]) / 2, (B.caja[2] + B.caja[5]) / 2];
      const tam = Math.min(Math.max(A.caja[3] - A.caja[0], A.caja[4] - A.caja[1], A.caja[5] - A.caja[2]), Math.max(B.caja[3] - B.caja[0], B.caja[4] - B.caja[1], B.caja[5] - B.caja[2]));
      const centroPct = +(100 * Math.hypot(cA[0] - cB[0], cA[1] - cB[1], cA[2] - cB[2]) / Math.max(1e-9, tam)).toFixed(0);
      if (pct > solape.pct) solape = { pct: +pct.toFixed(1), par: `${A.role}:${A.id}↔${B.role}:${B.id}`, meteMm: +((ix1 - ix0) * 1000).toFixed(0), centroPct };
    }
    const peor = filas.reduce((a, f) => (f.huecoMm > (a?.huecoMm ?? -1) ? f : a), null);
    return { peorHuecoMm: peor ? peor.huecoMm : null, pieza: peor?.pieza ?? null, con: peor?.con ?? null, peorSolapePct: solape.pct, solapePar: solape.par, solapeMeteMm: solape.meteMm, solapeCentroPct: solape.centroPct ?? null, filas: filas.sort((a, b) => b.huecoMm - a.huecoMm).slice(0, 8) };
  }

  // ---- MEDIDA 6: piezas/anclas fuera de pantalla en cadera (caja proyectada, patrón vmcap MEASURE) ----
  function midePantalla(m, vm, lista) {
    const pr = (v) => { const q = v.clone().project(vm); return [0.5 + q.x / 2, 0.5 - q.y / 2]; };
    const fuera = (soup) => {
      let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
      const paso = Math.max(3, Math.floor(soup.length / 3 / 600) * 3);
      for (let i = 0; i < soup.length; i += paso) {
        const [sx, sy] = pr(new V3C(soup[i], soup[i + 1], soup[i + 2]).applyMatrix4(m.group.matrixWorld));
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return x1 < -0.02 || x0 > 1.02 || y1 < -0.02 || y0 > 1.02;
    };
    const piezasFuera = lista.filter((gr) => gr.soup.length && fuera(gr.soup)).map((gr) => `${gr.role}:${gr.id}`);
    const anclas = [];
    const h = m.handles ?? {};
    for (const [name, p] of [["grip", h.grip], ["support", h.support], ["muzzle", m.muzzle], ...Object.entries(h.anchors ?? {})]) {
      if (!p || !Number.isFinite(p.x)) continue;
      const [sx, sy] = pr(new V3C(p.x, p.y, p.z).applyMatrix4(m.group.matrixWorld));
      if (sx < -0.02 || sx > 1.02 || sy < -0.02 || sy > 1.02) anclas.push(name);
    }
    return { piezasFuera, anclasFuera: anclas };
  }

  // ---- MEDIDA 3: eje de boca contra mira en ADS completo ----
  function mideBocaMira() {
    const gun = g.gun, m = gun.model, h = m.handles ?? {};
    g.debug.aim = true; pasos(90); // 1,5 s: ADS completo y pose asentada (patrón adscheck.mjs:72)
    gun.camera.updateMatrixWorld(true); m.group.updateMatrixWorld(true);
    // TODO en el sistema del arma: m.muzzle y (sightX, sightY, sightZ) de gun.ts:1008 ya son gun-local (el juego les
    // aplica m.group.matrix después). El bore va por +X con z=0, así que la desviación real es lateral (z) y el
    // ángulo horizontal de la línea mira→boca contra el eje del cañón. Medirlo en mundo era paralaje (el arma vive
    // a ~6 m del origen: daba «6,2 m de desvío lateral»).
    const mx = m.muzzle.x, my = m.muzzle.y, mz = m.muzzle.z ?? 0;
    const sx = m.sightX ?? m.opticX ?? (h.grip ? h.grip.x : 0);
    const sy = m.sightY ?? (h.grip ? h.grip.y : 0);
    const sz = m.sightZ ?? 0;
    g.debug.aim = false; pasos(40);
    return {
      deg: +(Math.atan2(mz - sz, Math.abs(mx - sx)) * 180 / Math.PI).toFixed(2),
      lateralMm: +(Math.abs(sz - mz) * 1000).toFixed(1),
      verticalMm: +((sy - my) * 1000).toFixed(1),
      sight: gun.sight ?? null,
    };
  }

  // ---- Acciones: preparación (patrón vmcap.mjs:112 runAction) ----
  function prepara(act) {
    const gun = g.gun, it = gun.item;
    g.debug.fire = false; g.debug.aim = false; gun.inspectT = 0; gun.reloadT = 0;
    pasos(90);
    if (act === "disparo") { it.ammo = it.spec.stats.cargador; g.debug.fire = true; g.step(1 / 60); g.debug.fire = false; return 0.6; }
    if (act === "recarga") { it.ammo = Math.max(1, Math.floor(it.spec.stats.cargador / 3)); gun.startReload(); return gun.reloadDur + 0.3; }
    if (act === "recargaEnVacio") { it.ammo = 0; gun.startReload(); return gun.reloadDur + 0.3; }
    if (act === "inspeccion") { gun.inspectT = 2.6; return 2.8; }
    if (act === "ads") { g.debug.aim = true; return 1.2; }
    return 2.0; // reposo
  }
  const cierra = (act) => { g.debug.fire = false; if (act === "ads") g.debug.aim = false; };

  // ---- Fila por fotograma: manos, dedos, pose relativa a cámara ----
  let gridMalla = null, manosCache = null;
  function fila(f, dt) {
    const gun = g.gun, m = gun.model;
    if (!m) return { f, error: "sin modelo" };
    const cam = gun.camera, vm = vmCam();
    cam.updateMatrixWorld(true); vm.updateMatrixWorld(true); m.group.updateMatrixWorld(true);
    const inv = new M4C().copy(m.group.matrixWorld).invert();
    const aGun = (w) => new V3C().copy(w).applyMatrix4(inv);
    const fila = { f, t: +((f + 1) * dt).toFixed(3), fase: gun.reloadPhase?.id ?? null };
    const h = m.handles ?? {};
    if (manosCache?.ok) {
      const pr = aGun(manosCache.palmR()), pl = aGun(manosCache.palmL());
      // Asiento: palma↔malla − 1,15 cm de radio de palma (gripcheck.mjs:168). Los anclas del modelo NO coinciden
      // con la palma por diseño (medido: 4-5 cm con la palma bien apoyada), por eso la referencia es la malla.
      if (gridMalla) {
        let penM = 0;
        const mallaCm = (w) => { const d = distMalla(gridMalla, w); if (!Number.isFinite(d)) return null; if (distMalla.pen > penM) penM = distMalla.pen; return +(Math.max(0, d - 0.0115) * 100).toFixed(2); };
        fila.pr = mallaCm(pr); fila.pl = mallaCm(pl);
        const tips = manosCache.tips();
        const dT = (w) => { const d = distMalla(gridMalla, aGun(w)); if (!Number.isFinite(d)) return null; if (distMalla.pen > penM) penM = distMalla.pen; return +(d * 1000).toFixed(2); };
        fila.tips = [...tips.R.map(dT), dT(tips.Rt), ...tips.L.map(dT), dT(tips.Lt)];
        fila.pen = +(penM * 1000).toFixed(2); // mm: mayor penetración firmada del fotograma
      }
      // Distancia al ancla MÁS CERCANA de cada mano (informativo; el viaje de recarga/inspección es de diseño)
      const cerca = (p, refs) => { let mej = Infinity, nom = null; for (const [name, q] of refs) { if (!q || !Number.isFinite(q.x)) continue; const d = p.distanceTo(q); if (d < mej) { mej = d; nom = name; } } return Number.isFinite(mej) ? [+(mej * 100).toFixed(2), nom] : null; };
      const cr = cerca(pr, [["grip", h.grip], ["a.grip", h.anchors?.grip], ["a.custom", h.anchors?.custom]]);
      const cl = cerca(pl, [["grip", h.grip], ["support", h.support], ...Object.entries(h.anchors ?? {})]);
      if (cr) { fila.prA = cr[0]; fila.prAn = cr[1]; }
      if (cl) { fila.plA = cl[0]; fila.plAn = cl[1]; }
    }
    // pose relativa a la cámara (para saltos: medida 5)
    const q = m.group.getWorldQuaternion(new QC());
    const cq = cam.getWorldQuaternion(new QC()).invert();
    const qr = cq.multiply(q);
    const p = cam.worldToLocal(m.group.getWorldPosition(new V3C()));
    fila.q = [qr.w, qr.x, qr.y, qr.z].map((v) => +v.toFixed(4));
    fila.p = [p.x, p.y, p.z].map((v) => +v.toFixed(4));
    return fila;
  }

  async function accion(act, n) {
    const dur = prepara(act);
    const sub = Math.max(1, Math.round((dur / n) * 60));
    const dt = sub / 60;
    const filas = [];
    for (let f = 0; f < n; f++) {
      // pasos de simulación sin dibujar: las matrices y las manos se actualizan en g.step (gun.ts:2134)
      g.debug.noDraw = true;
      for (let i = 0; i < sub; i++) {
        if (act === "ads" && f >= n / 2) g.debug.aim = false;
        g.step(1 / 60);
      }
      g.debug.noDraw = false;
      filas.push(fila(f, dt));
    }
    cierra(act);
    // resumen de la acción
    let maxAng = 0, maxLin = 0, fSalto = null;
    const ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
    for (let i = 1; i < filas.length; i++) {
      const A = filas[i - 1], B = filas[i];
      if (A.q && B.q) {
        const w = ang(A.q, B.q) / dt, l = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1], B.p[2] - A.p[2]) / dt;
        if (w > maxAng) { maxAng = w; fSalto = i; }
        if (l > maxLin) maxLin = l;
      }
    }
    const conTips = filas.filter((r) => r.tips);
    const tipVals = conTips.flatMap((r) => r.tips.filter((v) => v !== null));
    const minTip = tipVals.length ? Math.min(...tipVals) : null;
    // maxPr/maxPl: máximo de las lecturas PRESENTES; null = ninguna lectura de contacto con la malla en la acción
    // (palma a >7,5 cm en todos los fotogramas: mano flotante). Antes era el pseudovalor 6,4, que parecía una medida.
    const maxCm = (k) => { const v = filas.map((f) => f[k]).filter((x) => x != null); return v.length ? +Math.max(0, ...v).toFixed(2) : null; };
    return {
      dur: +dur.toFixed(2), filas,
      maxAngVel: +maxAng.toFixed(1), maxLinVel: +maxLin.toFixed(2), fSalto,
      maxPr: maxCm("pr"),
      maxPl: maxCm("pl"),
      maxPrA: +Math.max(0, ...filas.map((r) => r.prA ?? 0)).toFixed(2),
      maxPlA: +Math.max(0, ...filas.map((r) => r.plA ?? 0)).toFixed(2),
      minTipMm: minTip === null ? null : +minTip.toFixed(2),
      penMm: +Math.max(0, ...filas.map((r) => r.pen ?? 0)).toFixed(2),
    };
  }

  A2.lista = () => (g.gen.manifest.weapons ?? []).map((w) => ({ id: w.id, type: w.type, tipo: w.type, pack: w.pack ?? "", label: w.label ?? w.id, parts: w.parts ?? [], sockets: w.sockets ?? null, clase: w.clase ?? null }));
  // Token de intento: el barrido numera cada medición; la que agota su timeout queda abandonada en cuanto Node
  // pide la siguiente. A2.intento indefinido al inicio cuenta como 0 (en seguro: no abandona nada); sin mi
  // (llamada manual en consola) nunca abandona. Camino feliz (mi == A2.intento): no-op.
  const abandonada = (mi) => mi != null && mi < (A2.intento ?? 0);
  const msgAbandono = "abandonada: timeout, hay una medición más nueva en curso";
  A2.medirArma = async (entry, n, mi = null) => {
    const r = { id: entry.id, tipo: entry.tipo ?? entry.type, pack: entry.pack ?? "", nombre: entry.label ?? entry.id, modo: null, medidas: {}, acciones: {}, errores: [] };
    if (mi != null) { r.intento = mi; A2.intento = mi; } // token del intento actual: Node descarta los resultados tardíos por él
    let spec;
    try { const b = specDe(entry); spec = b.spec; r.modo = b.modo; } catch (e) { r.errores.push("spec: " + corto(e)); return r; }
    try { await equipa(spec, mi); } catch (e) { r.errores.push((e?.abandonada ? "" : "equip: ") + corto(e)); return r; }
    // Esta medición agotó su timeout en Node y hay una más nueva en curso: no siga tocando el arma montada ni las
    // variables compartidas (manosCache/gridMalla); su resultado tardío ya se descarta en Node por el token.
    if (abandonada(mi)) { r.errores.push(msgAbandono); return r; }
    const m = g.gun.model;
    // matrices frescas tras equipar: toda la geometría y proyección se lee de matrixWorld (camera → … → m.group)
    g.gun.camera.updateMatrixWorld(true); const vm = vmCam(); vm.updateMatrixWorld(true); m.group.updateMatrixWorld(true);
    manosCache = null;
    try { manosCache = manos(); } catch (e) { r.errores.push("manos: " + corto(e)); }
    // malla completa del arma para las yemas (triángulos en el sistema del arma)
    try {
      const inv = new M4C().copy(m.group.matrixWorld).invert();
      gridMalla = gridTris(trisDe(m.parts.filter((p) => p.object.visible !== false).map((p) => p.object), inv, 20000));
    } catch (e) { r.errores.push("malla: " + corto(e)); gridMalla = null; }
    // estáticas en cadera
    try { const inv = new M4C().copy(m.group.matrixWorld).invert(); const lista = gruposDe(m, inv); r.medidas.piezas = midePiezas(lista); r.medidas.pantalla = midePantalla(m, vm, lista); } catch (e) { r.errores.push("estaticas: " + corto(e)); }
    // acciones
    for (const act of ["reposo", "disparo", "recarga", "recargaEnVacio", "inspeccion", "ads"]) {
      // Re-chequeo del token entre acciones (ventana (b)): una abandonada no sigue pisando
      // g.debug.fire/aim, reloadT… con la medición más nueva.
      if (abandonada(mi)) { r.errores.push(msgAbandono); return r; }
      try { r.acciones[act] = await accion(act, n); } catch (e) { r.errores.push(`${act}: ` + corto(e)); try { cierra(act); } catch { /* */ } }
    }
    // ADS completo para boca↔mira
    try { r.medidas.bocaMira = mideBocaMira(); } catch (e) { r.errores.push("bocaMira: " + corto(e)); }
    // resumen por medida
    const sentados = ["reposo", "disparo", "ads"].map((a) => r.acciones[a]).filter(Boolean);
    const viaje = ["recarga", "recargaEnVacio", "inspeccion"].map((a) => r.acciones[a]).filter(Boolean);
    if (sentados.length && manosCache?.ok && gridMalla) {
      // Presencia: si el ancla más cercana de una mano queda SIEMPRE lejos (> 25 cm) con el arma asentada, el juego
      // no apoya esa mano en esta arma (pistola a una mano: izquierda a ~83 cm) → su asiento no se juzga.
      const minAncla = (k) => Math.min(...sentados.flatMap((v) => v.filas.map((f) => f[k] ?? Infinity)));
      const sientaR = minAncla("prA") < 25, sientaL = minAncla("plA") < 25;
      // maxPr/maxPl null = acción sin NINGUNA lectura de contacto (palma a >7,5 cm en toda la acción): mano
      // flotante, no un asiento bueno. Clasifica como aviso (sinContacto) y sale como ausencia, nunca como número.
      const peorDe = (k) => { const v = sentados.map((x) => x[k]).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
      const peorR = sientaR ? peorDe("maxPr") : null;
      const peorL = sientaL ? peorDe("maxPl") : null;
      const flotaR = sientaR && sentados.some((x) => x.maxPr == null);
      const flotaL = sientaL && sentados.some((x) => x.maxPl == null);
      const sinContacto = flotaR || flotaL;
      const asiento = Math.max(peorR ?? 0, peorL ?? 0);
      r.medidas.manos = {
        peorAsientoCm: (peorR != null || peorL != null) ? +asiento.toFixed(2) : null,
        ...(sinContacto ? { sinContacto: true } : {}),
        ...(sientaR !== sientaL ? { unaMano: sientaR ? "derecha" : "izquierda" } : {}),
        ...(viaje.length ? { viajePrCm: +Math.max(...viaje.map((v) => v.maxPrA ?? 0)).toFixed(2), viajePlCm: +Math.max(...viaje.map((v) => v.maxPlA ?? 0)).toFixed(2) } : {}),
      };
    }
    const acts = Object.entries(r.acciones);
    if (acts.length) {
      const salto = acts.map(([a, v]) => ({ a, ang: v.maxAngVel ?? 0, lin: v.maxLinVel ?? 0, f: v.fSalto })).sort((x, y) => y.ang - x.ang)[0];
      r.medidas.saltos = { maxAngVel: salto.ang, maxLinVel: salto.lin, accion: salto.a, f: salto.f };
      let peorTip = null, peorPen = null;
      for (const [a, v] of acts) {
        const mt = v.minTipMm; if (mt !== null && mt !== undefined && Number.isFinite(mt) && (peorTip === null || mt < peorTip.mm)) peorTip = { mm: mt, accion: a };
        const mp = v.penMm; if (Number.isFinite(mp) && (peorPen === null || mp > peorPen.mm)) peorPen = { mm: mp, accion: a };
      }
      if (gridMalla && (peorTip || peorPen)) r.medidas.dedos = { minTipMm: peorTip?.mm ?? null, accionTip: peorTip?.accion ?? null, penetranMm: peorPen?.mm ?? 0, accionPen: peorPen?.accion ?? null };
    }
    return r;
  };
  window.__A2 = A2; // (el barrido lo espera: waitForFunction !!window.__A2)
  return A2;
}

// ---- Barrido ----
const umbrales = {
  huecoMm: 2, solapePct: 25, solapeCentroPct: 15, // solape AVISA solo si además los centros casi coinciden
  asientoCm: 1.5, // palma↔malla − radio de palma, en reposo/disparo/ads (gripcheck.mjs:8)
  bocaDeg: 1.5, bocaLateralMm: 5,
  dedoMm: 20, // (informativa) tope de la ventana del signo: penetración firmada ≤ 20 mm por malla abierta/cóncava
  saltoRadS: 10, saltoMS: 4,
};

function veredictos(r) {
  const v = {};
  const p = r.medidas.piezas;
  v.piezas = p ? (p.peorHuecoMm > umbrales.huecoMm || (p.peorSolapePct > umbrales.solapePct && (p.solapeCentroPct ?? 100) < umbrales.solapeCentroPct) ? "AVISO" : "OK") : "error";
  const m2 = r.medidas.manos;
  // sinContacto = mano que el juego apoya pero sin ninguna lectura de asiento en alguna acción sentada: flotante → AVISO
  v.manos = m2 ? (m2.sinContacto || (m2.peorAsientoCm != null && m2.peorAsientoCm > umbrales.asientoCm) ? "AVISO" : "OK") : "error";
  const b = r.medidas.bocaMira;
  v.bocaMira = b ? ((Math.abs(b.deg ?? 0) > umbrales.bocaDeg) || b.lateralMm > umbrales.bocaLateralMm ? "AVISO" : "OK") : "error";
  const d = r.medidas.dedos;
  // Informativa (ver cabecera 4): el signo no es fiable con mallas abiertas/cóncavas; no emite AVISO automático
  v.dedos = d ? "OK" : "error";
  const s = r.medidas.saltos;
  v.saltos = s ? (s.maxAngVel > umbrales.saltoRadS || s.maxLinVel > umbrales.saltoMS ? "AVISO" : "OK") : "error";
  const q = r.medidas.pantalla;
  v.pantalla = q ? (q.piezasFuera.length > 0 ? "AVISO" : "OK") : "error";
  return v;
}

async function main() {
  const { chromium } = cargaPlaywright();
  const url = await levantaServidor();
  console.log(`servidor: ${url}`);
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  // Cierre garantizado del navegador (UNO solo en toda la máquina): cualquier fallo tras el launch (boot,
  // evaluate, escrituras) no debe dejar el Chromium abierto. En el camino feliz ya se cierra antes del resumen
  // (igual que antes); browser.close() es idempotente, así que el finally no hace nada allí.
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const pageerrors = [];
    page.on("pageerror", (e) => pageerrors.push({ t: Date.now(), msg: corto(e) }));
    await boot(page, url);
    const lista = await page.evaluate(() => window.__A2.lista());
    let seleccion = lista;
    if (ONLY.length) { const set = new Set(ONLY); seleccion = lista.filter((w) => set.has(w.id)); }
    else if (LIMIT) {
      // Muestra que garantiza una entrada de CADA TIPO (por orden de manifest) y rellena el resto uniformemente
      seleccion = [];
      const vistos = new Set();
      for (const w of lista) { if (vistos.has(w.tipo)) continue; vistos.add(w.tipo); seleccion.push(w); if (seleccion.length >= LIMIT) break; }
      if (seleccion.length < LIMIT) {
        const paso = Math.max(1, Math.floor(lista.length / LIMIT));
        for (let i = 0; i < lista.length && seleccion.length < LIMIT; i += paso) if (!seleccion.includes(lista[i])) seleccion.push(lista[i]);
      }
    }
    console.log(`armas: ${seleccion.length} de ${lista.length} (${ONLY.length ? "--only" : LIMIT ? `--limit ${LIMIT}` : "barrido completo"})`);
    const filas = [];
    let fallosSeguidos = 0;
    let intento = 0; // token por arma: identifica cada medición para descartar resultados tardíos tras un timeout
    for (const [i, entry] of seleccion.entries()) {
      const t0 = Date.now();
      const antes = pageerrors.length;
      const mi = ++intento;
      let r;
      try {
        // El timeout NO cancela la evaluación en página (Promise.race solo abandona la espera): la medición
        // abandonada sale de su await, ve un intento más nuevo y se retira; si aun así resuelve tarde, aquí
        // no la espera nadie. El .catch vacío evita que un rechazo tardío (página colgada) mate el proceso.
        const p = page.evaluate(({ entry, n, mi }) => window.__A2.medirArma(entry, n, mi), { entry, n: FRAMES, mi });
        p.catch(() => {});
        r = await withTimeout(p, 240000, entry.id);
        fallosSeguidos = 0;
      } catch (e) {
        r = { id: entry.id, tipo: entry.tipo, pack: entry.pack, nombre: entry.label, modo: null, medidas: {}, acciones: {}, errores: ["recorrido: " + corto(e)] };
        if (corto(e).startsWith("timeout")) r.timeout = true; // constancia explícita: la medición de esta arma se abandonó
        if (++fallosSeguidos >= 3) { console.error("3 armas seguidas sin respuesta: paro el barrido (¿página colgada?)"); filas.push(r); break; }
      }
      const pes = pageerrors.slice(antes);
      if (pes.length) r.pageerrors = [...new Set(pes.map((p) => p.msg))];
      r.veredictos = veredictos(r);
      filas.push(r);
      const avisos = Object.entries(r.veredictos).filter(([, x]) => x === "AVISO").map(([k]) => k).join(",");
      console.log(`#${i + 1}/${seleccion.length} ${r.id} [${r.modo ?? "—"}] ${((Date.now() - t0) / 1000).toFixed(1)}s ${r.errores.length ? "ERRORES: " + r.errores.join(" | ") : "ok"}${avisos ? " AVISO: " + avisos : ""}${pes.length ? " pageerrors:" + pes.length : ""}`);
      // JSON crudo progresivo (si el barrido se corta, lo que hay queda escrito)
      await mkdir(OUT, { recursive: true });
      await writeFile(path.join(OUT, "auditoria-a2.json"), JSON.stringify({ generado: new Date().toISOString(), args: { limit: LIMIT, only: ONLY, frames: FRAMES, url }, umbrales, conteo: null, armas: filas }, null, 1));
    }
    await browser.close();

    // ---- Resumen MD (peor→mejor por medida) ----
    const nOk = filas.filter((r) => r.errores.length === 0).length;
    const conError = filas.length - nOk;
    const tabla = (titulo, clave, valor, fmt) => {
      const con = filas.filter((r) => r.medidas[clave]).sort((a, b) => valor(b) - valor(a));
      let t = `\n## ${titulo} (peor→mejor)\n\n| arma | modo | medida | veredicto |\n|---|---|---|---|\n`;
      for (const r of con) t += `| ${r.id} | ${r.modo ?? "—"} | ${fmt(r)} | ${r.veredictos[clave] === "AVISO" ? "**AVISO**" : "OK"} |\n`;
      const sin = filas.filter((r) => !r.medidas[clave]);
      if (sin.length) t += `\nSin medida (${sin.length}): ${sin.map((r) => `${r.id} — ${r.errores.join("; ") || "sin datos"}`).join(", ")}\n`;
      return t;
    };
    let md = `# Auditoría A2 — medida automática del viewmodel\n\n`;
    md += `Generado: ${new Date().toISOString()} · servidor: ${url} · fotogramas/acción: ${FRAMES}\n\n`;
    md += `**Conteo: ${nOk} medidas · ${conError} con error · ${lista.length - filas.length} saltadas (fuera de --only/--limit) · ${lista.length} entradas en el manifest.**\n\n`;
    md += `Método y umbrales: cabecera de \`tools/capture/a2-medir.mjs\` (fuente de verdad). Umbrales: hueco > ${umbrales.huecoMm} mm, solape AABB > ${umbrales.solapePct} % con centros coincidentes (< ${umbrales.solapeCentroPct} %), asiento de palma > ${umbrales.asientoCm} cm (reposo/disparo/ads; el viaje de recarga/inspección es de diseño y va como dato; el asiento en disparo incluye el retroceso), boca↔mira > ${umbrales.bocaDeg}° o ${umbrales.bocaLateralMm} mm laterales, salto > ${umbrales.saltoRadS} rad/s o ${umbrales.saltoMS} m/s, pieza entera fuera de pantalla en cadera. Medida 4 (dedos) es INFORMATIVA: penetranMm/minTipMm van al JSON; el signo no es fiable con mallas abiertas/cóncavas y el repaso visual es de \`vmdedos.mjs\`.\n`;
    md += tabla("1 · Huecos/solapes entre piezas", "piezas", (r) => r.medidas.piezas.peorHuecoMm + r.medidas.piezas.peorSolapePct, (r) => { const p = r.medidas.piezas; return `hueco ${p.peorHuecoMm} mm (${p.pieza}→${p.con}) · solape ${p.peorSolapePct} % (${p.solapePar || "—"}, centros ${p.solapeCentroPct ?? "—"} %)`; });
    md += tabla("2 · Manos asentadas (reposo/disparo/ads)", "manos", (r) => (r.medidas.manos.sinContacto ? Infinity : r.medidas.manos.peorAsientoCm ?? -1), (r) => { const m = r.medidas.manos; return `asiento ${m.peorAsientoCm ?? "—"} cm${m.sinContacto ? " (sin contacto: mano flotante en alguna acción sentada)" : ""}${m.unaMano ? ` (${m.unaMano} sola: el juego no apoya la otra)` : ""} · viaje recarga/inspección pr ${m.viajePrCm ?? "—"} cm / pl ${m.viajePlCm ?? "—"} cm (dato)`; });
    md += tabla("3 · Eje boca↔mira (ADS)", "bocaMira", (r) => Math.max(Math.abs(r.medidas.bocaMira.deg ?? 0), r.medidas.bocaMira.lateralMm), (r) => `${r.medidas.bocaMira.deg ?? "—"}° · lateral ${r.medidas.bocaMira.lateralMm} mm · altura ${r.medidas.bocaMira.verticalMm ?? "—"} mm (mira: ${r.medidas.bocaMira.sight ?? "—"})`);
    md += tabla("4 · Dedos contra la malla (informativa)", "dedos", (r) => r.medidas.dedos.penetranMm, (r) => `penetración firmada ${r.medidas.dedos.penetranMm} mm (${r.medidas.dedos.accionPen ?? "—"}, artefacto de malla — ver cabecera) · yema más próxima ${r.medidas.dedos.minTipMm} mm (${r.medidas.dedos.accionTip ?? "—"}, tocar no es defecto)`);
    md += tabla("5 · Saltos entre fotogramas", "saltos", (r) => r.medidas.saltos.maxAngVel, (r) => `${r.medidas.saltos.maxAngVel} rad/s · ${r.medidas.saltos.maxLinVel} m/s (${r.medidas.saltos.accion} f${r.medidas.saltos.f})`);
    md += tabla("6 · Fuera de pantalla en cadera", "pantalla", (r) => r.medidas.pantalla.piezasFuera.length, (r) => r.medidas.pantalla.piezasFuera.length ? r.medidas.pantalla.piezasFuera.join(", ") : "— (anclas fuera: " + (r.medidas.pantalla.anclasFuera.join(", ") || "ninguna") + ")");
    if (filas.some((r) => r.pageerrors?.length)) {
      md += `\n## Pageerrors anotados\n\n`;
      for (const r of filas) if (r.pageerrors?.length) md += `- ${r.id}: ${r.pageerrors.join(" · ")}\n`;
    }
    await writeFile(path.join(OUT, "auditoria-a2.md"), md);
    await writeFile(path.join(OUT, "auditoria-a2.json"), JSON.stringify({ generado: new Date().toISOString(), args: { limit: LIMIT, only: ONLY, frames: FRAMES, url }, umbrales, conteo: { medidas: nOk, conError, saltadas: lista.length - filas.length, total: lista.length }, armas: filas }, null, 1));
    console.log(`hecho: ${nOk} medidas, ${conError} con error → ${path.join(OUT, "auditoria-a2.json")} y .md`);
  } finally {
    try { await browser.close(); } catch { /* ya cerrada o colgada: no enmascarar el error original */ }
  }
}

try { await main(); } finally { try { servidor?.kill(); } catch { /* */ } }