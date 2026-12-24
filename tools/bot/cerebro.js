// Cerebro del bot de partidas (se inyecta en la página; lo lanza tools/bot/jugar.mjs). Juega con el jugador de verdad:
// busca camino sobre las colisiones del juego, anda con las teclas, apunta con la vista y dispara con el gatillo.
// Hace trampa en tres cosas: vida, munición y arma fija (para medir si la partida SE PUEDE terminar, no lo difícil que es).
(() => {
  // ---------- Reloj simulado: el juego avanza a pasos fijos y sus temporizadores van con él ----------
  const real = { set: window.setTimeout.bind(window), clear: window.clearTimeout.bind(window), now: performance.now.bind(performance), random: Math.random };
  const V = { on: false, now: 0, id: 1e6, q: new Map() };
  window.setTimeout = (f, ms = 0, ...a) => { if (!V.on || typeof f !== "function") return real.set(f, ms, ...a); const id = ++V.id; V.q.set(id, { at: V.now + (+ms || 0), f: () => f(...a) }); return id; };
  window.clearTimeout = (id) => { if (!V.q.delete(id)) real.clear(id); };
  performance.now = () => (V.on ? V.now : real.now());
  const tick = (ms) => { V.now += ms; for (const [id, e] of [...V.q].sort((a, b) => a[1].at - b[1].at)) if (e.at <= V.now && V.q.delete(id)) e.f(); };
  const breathe = async () => { await window.__botPausa; await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); };
  window.__botReloj = { tick, breathe, q: V.q, get on() { return V.on; }, set on(v) { V.on = v; if (v) V.now = V.now || real.now(); } }; // (tools/memoria: pausa entre tandas y reposo en el hall)
  const mulberry = (a) => () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const DT = 1 / 30, CELL = 0.5, STEP = 0.42, JUMP = 0.78;

  window.__bot = async (mode, seed, opt = {}) => {
    const g = window.__game, P = g.player, raid = g.raid, V3 = P.pos.constructor;
    const log = []; let simT = 0;
    const at = (p) => p ? [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)] : null;
    const note = (tipo, d = {}) => { if (tipo.includes("inalcanzable")) d.cerca = near(P.pos.x, P.pos.z).filter((b) => b.min.x < P.pos.x + 1 && b.max.x > P.pos.x - 1 && b.min.z < P.pos.z + 1 && b.max.z > P.pos.z - 1).slice(0, 5).map((b) => [at(b.min), at(b.max)]); if (log.filter((l) => l.tipo === tipo).length < 12) log.push({ tipo, t: +simT.toFixed(1), pos: at(P.pos), ...d }); };
    Math.random = mulberry(seed * 7919 + 17);
    g.debug.manual = true; g.debug.noDraw = true;
    { const r = g.renderer; r.compile = () => new Set(); r.compileAsync = async (s) => s; r.render = () => {}; } // (nada de sombreadores ni dibujo: solo la partida)
    const keys = new Set(), key = (c, on) => { if (on === keys.has(c)) return; on ? keys.add(c) : keys.delete(c); window.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code: c, key: c, bubbles: true })); };
    const tap = (c) => { if (c === "KeyE" && g.shaft?.active && g.shaft.canLeave) return; /* (junto a la botonera, E acaba la partida) */ window.dispatchEvent(new KeyboardEvent("keydown", { code: c, key: c, bubbles: true })); real.set(() => window.dispatchEvent(new KeyboardEvent("keyup", { code: c, key: c, bubbles: true })), 0); };
    const release = () => { for (const c of [...keys]) key(c, false); g.debug.fire = g.debug.aim = false; };

    // ---------- Mapa: rejilla con alturas sobre las colisiones de verdad (mismas reglas que Player.move) ----------
    const R = P.radius, buckets = new Map(), B = 4;
    let nCol = -1;
    let idxT = 0; const index = () => { buckets.clear(); nCol = g.world.colliders.length; for (const b of g.world.colliders) { if (b.max.x - b.min.x > 4000) continue; for (let x = Math.floor((b.min.x - 1) / B); x <= Math.floor((b.max.x + 1) / B); x++) for (let z = Math.floor((b.min.z - 1) / B); z <= Math.floor((b.max.z + 1) / B); z++) { const k = x * 100003 + z; let l = buckets.get(k); if (!l) buckets.set(k, l = []); l.push(b); } } };
    const near = (x, z) => buckets.get(Math.floor(x / B) * 100003 + Math.floor(z / B)) ?? [];
    const blocked = (x, z, y, ground, m = 0.03) => { for (const b of near(x, z)) { if (y > b.max.y - 0.05 || y + 1.8 < b.min.y || (ground && b.max.y - y <= STEP)) continue; if (x + R + m > b.min.x && x - R - m < b.max.x && z + R + m > b.min.z && z - R - m < b.max.z) return true; } return false; };
    const groundAt = (x, z, maxY) => { let h = 0; const r = R * 0.6; for (const b of near(x, z)) if (b.max.y <= maxY && b.max.y > h && x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) h = b.max.y; return h; };
    const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
    /** Dijkstra por cubos desde el jugador. `goal(x,y,z)` corta la búsqueda; `bounds` avisa si el suelo se sale del mapa. */
    const flood = (goal, limit = 400000) => {
      if (g.world.colliders.length !== nCol) index();
      const sx = Math.round(P.pos.x / CELL), sz = Math.round(P.pos.z / CELL), K = (i, j, y) => `${i},${j},${Math.round(y * 5)}`;
      const start = { i: sx, j: sz, x: P.pos.x, z: P.pos.z, y: P.pos.y, c: 0, prev: null, jump: false }, seen = new Map([[K(sx, sz, P.pos.y), start]]), Q = [[start]]; let n = 0;
      for (let q = 0; q < Q.length; q++) { const L = Q[q]; if (!L) continue; for (let u = 0; u < L.length; u++) {
        const a = L[u]; if (a.done) continue; a.done = true; if (++n > limit) return { seen, end: null, full: true };
        if (goal && goal(a.x, a.y, a.z)) return { seen, end: a };
        for (const [dx, dz, w] of D8) {
          const i = a.i + dx, j = a.j + dz, x = i * CELL, z = j * CELL; let y, jump = false, c = w, air = 0;
          const mx = (a.x + x) / 2, mz = (a.z + z) / 2;
          if (!blocked(x, z, a.y, true) && !blocked(mx, mz, a.y, true)) { y = groundAt(x, z, a.y + STEP); if (blocked(x, z, y, true)) { if ((a.air ?? 0) > 1) continue; y = a.y; air = (a.air ?? 0) + 1; } /* (aún rozando el borde del que se cae) */ if (a.y - y > 1) c += 3; }
          else if (!blocked(x, z, a.y + JUMP, false) && !blocked(a.x, a.z, a.y + JUMP, false)) { y = groundAt(x, z, a.y + JUMP + 0.05); if (y <= a.y + STEP) continue; jump = true; c += 5; }
          else continue;
          const k = K(i, j, y), o = seen.get(k), cc = a.c + c; if (o && o.c <= cc) continue;
          const m = { i, j, x, z, y, c: cc, prev: a, jump, air }; seen.set(k, m); (Q[Math.floor(cc)] ??= []).push(m);
        }
      } }
      return { seen, end: null };
    };
    const route = (e) => { const r = []; for (let n = e; n && n.prev; n = n.prev) r.push(n); return r.reverse(); };
    const segClear = (a, b) => { const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z], ax = ["x", "y", "z"]; for (const c of g.world.colliders) { let t0 = 0, t1 = 0.97, hit = true; for (let k = 0; k < 3; k++) { const lo = c.min[ax[k]], hi = c.max[ax[k]]; if (Math.abs(d[k]) < 1e-6) { if (o[k] < lo || o[k] > hi) { hit = false; break; } continue; } let u = (lo - o[k]) / d[k], v = (hi - o[k]) / d[k]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { hit = false; break; } } if (hit) return false; } return true; };
    const eye = () => new V3(P.pos.x, P.pos.y + P.eye, P.pos.z);

    // ---------- Un paso del juego ----------
    const W = (window.__botW = { paso: 0 }); let steps = 0, ammoOut = 0, dmgTaken = 0;
    // El bot no muere (mide si la partida se puede terminar), pero apunta los golpes que matarían de uno solo con la vida llena
    const hit0 = g.php.__hit0 ??= g.php.hit; let deadly = 0; g.php.hit = function (d) { if (d >= this.max && deadly++ < 3) note("golpe-mortal", { dano: Math.round(d), max: this.max, cerca: foes().sort((a, b) => a.group.position.distanceTo(P.pos) - b.group.position.distanceTo(P.pos)).slice(0, 3).map((e) => [e.kind.key, +e.group.position.distanceTo(P.pos).toFixed(1)]) }); return hit0.call(this, Math.min(d, Math.max(0, this.value - 1))); };
    const frame = async () => {
      if (g.php.value < g.php.max) dmgTaken += g.php.max - g.php.value; g.php.value = g.php.max;
      const it = g.inv.current; if (it && it.ammo <= 0) { it.ammo = it.spec.stats.cargador; ammoOut++; }
      tick(DT * 1000); const r0 = real.now(); g.step(DT); if (steps % 30 === 0) g.scene.updateMatrixWorld(); else for (const d of foes()) d.group.updateMatrixWorld(); g.gun.camera?.updateMatrixWorld?.(); simT += DT; W.paso += real.now() - r0; W.t = simT; W.arma = g.inv.current?.spec.name; W.blanco = target?.kind.key; W.fuego = g.debug.fire; W.mov = moveYaw; W.hp = target && Math.round(hpOf(target)); W.d = target && +target.group.position.distanceTo(P.pos).toFixed(1); W.tT = +tT.toFixed(1); W.kick = P.pitch.toFixed(2); W.gun = [g.gun.hidden, g.gun.reloading, g.gun.state]; if (++steps % 20 === 0) await breathe();
    };
    const waitLoad = async () => { for (let i = 0; i < 6000 && (g.loading.active || g.state !== "play"); i++) { await frame(); if (i % 30 === 29) await new Promise((r) => real.set(r, 4)); if (!g.loading.active && g.state !== "play" && i > 200) break; } simT = 0; };

    // ---------- Moverse ----------
    let path = null, pathFor = null, pathT = 0, stuckT = 0, last = P.pos.clone(), jamN = 0, wig = 0;
    /** Da un paso hacia `goal`; devuelve "ok" (en camino), "there" o "no" (no hay camino). */
    let noT = 0, noKey = null;
    const go = (keyG, goal, keep = 1.2) => {
      if (keyG === noKey && simT < noT) { stop(); return "wait"; } // (sin camino hace un momento: no se busca en cada fotograma)
      if (keyG !== pathFor || pathT <= 0 || !path) { const f = flood(goal); path = f.end ? route(f.end) : null; pathFor = keyG; pathT = keep; if (!path) { pathT = 0; noKey = keyG; noT = simT + 1; stop(); return "no"; } }
      pathT -= DT;
      while (path.length && Math.hypot(path[0].x - P.pos.x, path[0].z - P.pos.z) < 0.3 && Math.abs(path[0].y - P.pos.y) < 1.2) path.shift();
      if (!path.length) { stop(); pathT = 0; return "there"; }
      const n = path[0], yaw = Math.atan2(-(n.x - P.pos.x), -(n.z - P.pos.z));
      moveTo(yaw); if (n.jump && P.onGround) tap("Space");
      stuckT += DT; if (stuckT > 2.5) { if (last.distanceTo(P.pos) < 0.35) { jamN++; const cs = near(P.pos.x, P.pos.z).filter((b) => Math.abs(b.min.x + b.max.x - 2 * P.pos.x) / 2 < (b.max.x - b.min.x) / 2 + 0.6 && Math.abs(b.min.z + b.max.z - 2 * P.pos.z) / 2 < (b.max.z - b.min.z) / 2 + 0.6).slice(0, 3).map((b) => [at(b.min), at(b.max)]); note("atasco", { hacia: at(n), y: +n.y.toFixed(2), salto: n.jump, cerca: cs }); wig = 0.7; pathT = 0; } stuckT = 0; last.copy(P.pos); }
      return "ok";
    };
    let moveYaw = null; const stop = () => { moveYaw = null; stuckT = 0; last.copy(P.pos); };
    const moveTo = (yaw) => { moveYaw = yaw; };
    /** Traduce la marcha a teclas según hacia dónde se mira. */
    const legs = (lookYaw, run) => {
      if (wig > 0) { wig -= DT; const s = Math.floor(simT * 3) % 2; key("KeyA", !!s); key("KeyD", !s); key("KeyS", true); key("KeyW", false); if (P.onGround) tap("Space"); return; }
      if (moveYaw === null) { for (const c of ["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft"]) key(c, false); return; }
      const a = moveYaw - lookYaw, f = Math.cos(a), s = -Math.sin(a);
      key("KeyW", f > 0.38); key("KeyS", f < -0.38); key("KeyD", s > 0.38); key("KeyA", s < -0.38); key("ShiftLeft", run && f > 0.9);
    };

    // ---------- Pelear ----------
    const foes = () => (g.hunt.active && g.hunt.clone ? [g.hunt.clone] : g.waves.active ? g.waves.list : g.mobs.list).filter((d) => d.alive && d.group.visible && d.group.position.y > -50);
    // Qué malla hay entre el ojo y el blanco cuando los disparos no llegan
    const tapa = (d) => { try { const e = eye(), c = d.center.clone().sub(e), L = c.length(), rc = new (window.__THREE.Raycaster)(e, c.normalize(), 0.3, L); const h = rc.intersectObjects([...g.world.shootables, ...d.hitboxes], false).filter((x) => x.object.visible)[0]; if (!h) return "nada"; h.object.geometry.computeBoundingBox(); const b = h.object.geometry.boundingBox.clone().applyMatrix4(h.object.matrixWorld); return [h.object.name || h.object.parent?.name || "?", +h.distance.toFixed(1), at(h.point), !!h.object.userData.dummy, at(b.min), at(b.max), Object.keys(h.object.userData).join()]; } catch (e) { return String(e.message); } };
    let target = null, tHp = 0, tT = 0; const skip = new Map(), unreach = new Map();
    const hpOf = (d) => d.layers.reduce((a, l) => a + l.value, 0);
    const aimAt = (p) => { const e = eye(), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.max(-1.4, Math.min(1.4, Math.atan2(dy, Math.hypot(dx, dz)))); };
    const shotPoint = (d) => { const e = eye(), c = d.center.clone(); if (segClear(e, c)) return c; const h = d.group.position.clone().setY(d.group.position.y + (d.kind.top ?? 1.7) * (d.kind.scale ?? 1) * 0.88); return segClear(e, h) ? h : null; };
    /** Elige blanco, dispara si lo ve y devuelve true si está peleando. */
    let losT = 0, seen = null;
    const fight = (list, range = 45) => {
      losT -= DT;
      if (losT <= 0 || (seen && !seen.d.alive)) { losT = 0.2; seen = null; for (const d of list.slice().sort((a, b) => a.group.position.distanceTo(P.pos) - b.group.position.distanceTo(P.pos))) { if ((skip.get(d) ?? 0) > simT || d.group.position.distanceTo(P.pos) > range) continue; const p = shotPoint(d); if (p) { seen = { d, off: p.sub(d.group.position) }; break; } } }
      if (!seen) { g.debug.fire = g.debug.aim = false; target = null; return null; }
      const d = seen.d; aimAt(d.group.position.clone().add(seen.off)); const far = d.group.position.distanceTo(P.pos) > 14; g.debug.fire = far || (d === target && tT > 1.5) ? simT % 0.7 < 0.2 : true; /* (ráfagas cortas: en una larga el retroceso sube los tiros por encima de los blancos bajos) */ g.debug.aim = far;
      if (d !== target) { target = d; tHp = hpOf(d); tT = 0; } else { tT += DT; if (hpOf(d) < tHp - 0.5) { tHp = hpOf(d); tT = 0; } if (tT > 6) { skip.set(d, simT + 4); d.__miss = (d.__miss ?? 0) + 1; if (d.__miss === 3) note("sin-dano", { tapa: tapa(d), tipo2: d.kind.key, en: at(d.group.position), dist: +d.group.position.distanceTo(P.pos).toFixed(1), vida: Math.round(hpOf(d)) }); tT = 0; losT = 0; } }
      return d;
    };
    /** Ir hacia un enemigo hasta tenerlo a tiro. */
    const hunt = (list) => {
      const d = list.slice().sort((a, b) => a.group.position.distanceTo(P.pos) - b.group.position.distanceTo(P.pos)).find((x) => (unreach.get(x) ?? 0) < simT); if (!d) return "none";
      const q = d.group.position, c = d.center.clone(); let n = 0;
      const r = go(d, (x, y, z) => { const h = Math.hypot(x - q.x, z - q.z); if (h < 1.6 && Math.abs(y - q.y) < 2) return true; if (h > 26 || ((n++) & 3)) return false; return segClear({ x, y: y + P.eye, z }, c); });
      if (r === "no") { unreach.set(d, simT + 5); d.__no = (d.__no ?? 0) + 1; if (d.__no === 3) { const rm = raid.map?.rooms.find((r) => Math.abs(q.x - 700 - r.cx) < r.w / 2 + 3 && Math.abs(q.z - r.cz) < r.d / 2 + 3); note("enemigo-inalcanzable", { tipo2: d.kind.key, en: at(q), tema: raid.map?.theme, sala: rm && [rm.i, rm.kind, 700 + rm.cx, rm.cz, rm.w, rm.d], junto: near(q.x, q.z).filter((b) => b.min.x < q.x + 2.5 && b.max.x > q.x - 2.5 && b.min.z < q.z + 2.5 && b.max.z > q.z - 2.5 && b.max.y > 0.45 && b.min.y < 1.8).slice(0, 9).map((b) => [at(b.min), at(b.max)]) }); } }
      else if (r === "there" && !seen) { d.__there = (d.__there ?? 0) + 1; if (d.__there > 60) { unreach.set(d, simT + 3); d.__there = 0; } }
      return r;
    };
    const closeTo = (p, rad) => (x, y, z) => Math.hypot(x - p.x, z - p.z) < rad && Math.abs(y - p.y) < 3.5;

    // ---------- Fuera del mapa ----------
    const insideRaid = (p) => { const m = raid.map; if (!m) return true; const ox = raid.__o ??= raidOrigin(), x = p.x - ox.x, z = p.z - ox.z; return m.rooms.some((r) => Math.abs(x - r.cx) < r.w / 2 + 2 && Math.abs(z - r.cz) < r.d / 2 + 2) || m.corridors.some((c) => { const pts = c.bend ? [[c.x0, c.z0], c.bend, [c.x1, c.z1]] : [[c.x0, c.z0], [c.x1, c.z1]]; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < c.width / 2 + 2.5) return true; } return false; }); };
    const raidOrigin = () => { const s = raid.spawnAt ?? P.pos, r = raid.map.rooms[0]; return { x: s.x - r.cx, z: s.z - r.cz }; };
    let outT = 0, inBox = 0, lastFree = null;
    /** ¿Metido dentro de algo sólido? (al aparecer una cobertura encima, por un empujón…): el sitio y la caja. */
    const trail = []; const checkInside = () => { trail.push([+simT.toFixed(2), ...at(P.pos), g.shaft?.s?.phase, g.shaft?.s?.floor, g.shaft?.inside, P.onGround, g.world.colliders.length]); if (trail.length > 24) trail.shift(); if (g.world.colliders.length !== nCol || simT - idxT > 0.5) { idxT = simT; index(); } const p = P.pos, b = near(p.x, p.z).find((c) => p.x > c.min.x + 0.05 && p.x < c.max.x - 0.05 && p.z > c.min.z + 0.05 && p.z < c.max.z - 0.05 && p.y < c.max.y - 0.3 && p.y + 1.7 > c.min.y); if (!b) { inBox = 0; lastFree = p.clone(); return; } if ((inBox += DT) > 0.5) { inBox = -1e9; note("dentro-de-solido", { caja: [at(b.min), at(b.max)], antes: at(lastFree), rastro: opt.rastro ? trail.slice() : undefined, ev: g.shaft?.active ? g.shaft.ev?.id : undefined }); } };
    const checkOut = () => { if (P.pos.y < -3 || !Number.isFinite(P.pos.x + P.pos.y + P.pos.z)) { note("caida", {}); return true; } if (raid.active && raid.map && !g.shaft.active && !insideRaid(P.pos)) { outT += DT; if (outT > 1) { outT = -30; note("fuera-del-mapa", {}); } } else outT = Math.min(0, outT + DT) ; return false; };

    // ---------- Preparar ----------
    window.__THREE ??= g.THREE ?? await import(performance.getEntriesByType("resource").map((e) => e.name).find((u) => /\/deps\/three\.js/.test(u)) ?? "/node_modules/.vite/deps/three.js"); const info0 = {}, R0 = window.__bot0; if (!R0) { g.newGame(); g.start.close(); g.state = "play"; window.__bot0 = true; } V.on = true; V.now = V.now || real.now();
    release();
    // Arma fija: la que lleve, con daño y cargador de sobra (se conserva su cadencia y su dispersión).
    for (const o of [...Object.values(g.gun), ...Object.values(g.gen), ...Object.values(g.bench ?? {})]) if (o && typeof o === "object" && "noAO" in o) { o.noAO = true; W.ao = true; } // (sombras de contacto: solo aspecto y muy lentas)
    { const spec = g.gen.generate(4242, "rifle", "epica"); g.inv.set({ area: "equip", index: 0 }, { uid: 900000 + seed, spec, ammo: 200 }); g.inv.active = 0; g.inv.changed(); }
    if (g.inv.current) { const s = g.inv.current.spec; info0.arma = s.name; s.stats.dano = opt.dmg ?? 90; s.stats.cargador = 200; g.inv.current.ammo = 200; g.inv.changed(); } else note("sin-arma", {});
    let ended = null, goalN = 0;
    const HK = raid.hooks, wrap = (o, k, f) => { const x = o["__" + k] ??= o[k]; o[k] = (...a) => { f(...a); return x?.apply(o, a); }; };
    wrap(HK, "onWin", () => { if (mode !== "hack") ended ??= "ganada"; }); wrap(HK, "onFail", () => { ended ??= "fallida"; }); wrap(HK, "onObjective", () => { goalN++; progress = simT; });
    let progress = 0;

    // ---------- Modos ----------
    const uiClick = (sel) => { const b = document.querySelector(sel); if (b) { b.click(); return true; } return false; };
    let limit = opt.limit ?? 900, step, info = {};
    const roomPlan = () => { if (!raid.active || !raid.map) { ended ??= "cerrada"; return null; } // incursión, campaña y hack: salas en orden; dentro, enemigos y objetivo
      const st = raid.current, live = foes(), here = st && st.started && !st.cleared ? live.filter((d) => st.mobs.includes(d) && d !== st.drone && d !== st.target) : [];
      const tgt = st?.target?.alive && st.target.group.visible ? [st.target] : [], pyl = st?.pylons?.filter((d) => d.alive) ?? [];
      const f = fight([...tgt, ...here.filter((d) => !pyl.includes(d)), ...pyl, ...live.filter((d) => !here.includes(d) && d !== st?.drone && d.group.position.distanceTo(P.pos) < 22)]);
      if (f) { progress = Math.max(progress, simT - 20); }
      const O = raid.__o ??= raidOrigin();
      if (raid.campaign) {
        const c = raid.campaign.current; info.obj = c?.type;
        if (st?.started && !st.cleared && st.obj) {
          const o = st.obj.type; let p = null, rad = 1.5;
          if (o === "hack" && raid.terminal) { p = raid.terminal.g.position; rad = 2.6; }
          else if (o === "zone" && st.zoneG) { p = st.zoneG.position; rad = 2.8; }
          else if (o === "sabotage") p = st.chargeG?.find((x) => !x.userData.placed)?.position;
          else if (o === "collect") p = st.frags?.find((x) => !x.userData.got)?.position;
          else if (o === "power") { const w = st.switchOrder?.[raid.campaign.powerStep]; p = st.switches?.find((x) => x.userData.idx === w)?.position; rad = 1.2; }
          else if (o === "rescue" && st.captive) { p = st.captive.position; rad = 2; }
          else if (o === "escort" && st.drone?.alive) { p = st.drone.group.position; rad = 6; }
          else if (o === "chase" && st.courier?.alive) { fight([st.courier]); p = st.courier.group.position; rad = 1.6; }
          if (p) { const r = go(`o${o}${at(p)}`, closeTo(p, rad)); if (r === "no" && (st.__no = (st.__no ?? 0) + 1) === 5) note("objetivo-inalcanzable", { obj: o, en: at(p) }); return f; }
        }
        if (st?.started && !st.cleared && here.length + tgt.length + pyl.length) { if (!f) hunt([...tgt, ...pyl, ...here]); else stop(); return f; }
        if (st?.started && !st.cleared) { stop(); return f; }
        const gt = raid.guideTarget(); if (gt) { const p = gt.pos.clone(); const S = raid.states.find((s) => s.obj === c && !s.cleared); if (S && S !== st) { p.set(O.x + S.room.cx, 0, O.z + S.room.cz); const r = go("g" + S.room.i, (x, y, z) => Math.abs(x - p.x) < S.room.w / 2 - 2 && Math.abs(z - p.z) < S.room.d / 2 - 2); if (r === "no" && (S.__no = (S.__no ?? 0) + 1) === 5) note("sala-inalcanzable", { sala: S.room.i, obj: c?.type }); return f; } const r = go("x" + at(p), closeTo(p, 1.4)); if (r === "no" && (raid.__xno = (raid.__xno ?? 0) + 1) === 5) note(gt.exit ? "salida-inalcanzable" : "guia-inalcanzable", { obj: c?.type, en: at(p) }); }
        return f;
      }
      if (st?.started && !st.cleared) { if (!f) { if (here.length) hunt(here); else stop(); } else if (f.group.position.distanceTo(P.pos) > 18) hunt([f]); else stop(); return f; }
      const S = raid.states.filter((s) => !s.cleared && (s.room.kind === "fight" || s.room.kind === "boss")).sort((a, b) => (a.room.kind === "boss") - (b.room.kind === "boss") || a.room.i - b.room.i)[0];
      if (S) { const x0 = O.x + S.room.cx, z0 = O.z + S.room.cz, r = go("s" + S.room.i, (x, y, z) => Math.abs(x - x0) < S.room.w / 2 - 2 && Math.abs(z - z0) < S.room.d / 2 - 2); if (r === "no" && (S.__no = (S.__no ?? 0) + 1) === 5) note("sala-inalcanzable", { sala: S.room.i, tipo2: S.room.kind }); }
      return f;
    };
    const roomsDone = () => raid.active ? raid.cleared : -1;
    if (mode === "incursion") {
      const o = { rooms: [4, 6, 8][seed % 3], difficulty: seed % 3 }; info = { ...o }; const s0 = raid.__start ??= raid.start.bind(raid); raid.start = (s, p) => s0(s, { ...p, ...o });
      g.startRaid(); await waitLoad(); g.mobs.index = o.difficulty * 5; info.tema = raid.map?.theme; step = roomPlan;
    } else if (mode === "campana") {
      const e = (seed % 3) + 1, n = 1 + Math.floor(seed / 3) % 10, id = opt.level ?? `e${e}-l${n}`; info.nivel = id;
      const lv = {}; for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) lv[`e${a}-l${b}`] = { done: true, ch: 0 }; g.camp = { ...g.camp, levels: { ...lv } };
      raid.__start && (raid.start = raid.__start); g.startCampaign(id); await waitLoad(); info.tema = raid.map?.theme; info.objs = raid.campaign?.level.objectives?.map((x) => x.type).join(">"); info.clase = raid.campaign?.level.kind; step = roomPlan; if (!raid.campaign) note("no-empieza", {});
    } else if (mode === "hack") {
      raid.__start && (raid.start = raid.__start); g.startHack(); await waitLoad(); info.sector = 1; const plan = roomPlan; ended = null;
      step = () => { if (g.state === "raidmenu") { stop(); if (uiClick("[data-hkb]")) return null; if (info.sector < 3 && uiClick("[data-hkgo]")) { info.sector++; progress = simT; raid.__o = null; return null; } if (info.sector >= 3 && uiClick("[data-hkx]")) ended = "ganada"; return null; } return plan(); };
    } else if (mode === "supervivencia") {
      const th = ["warehouse", "hangar", "ruin", "lab"]; void th; g.startSurvival(); await waitLoad(); info.meta = "oleada 12"; let w = -1;
      step = () => { if (g.waves.index !== w) { w = g.waves.index; progress = simT; info.oleada = w + 1; } if (w >= 11) ended = "ganada"; const L = foes(), f = fight(L); if (!f) hunt(L); else stop(); return f; };
    } else if (mode === "defensa") {
      g.startDefense(); await waitLoad(); info.meta = "oleada 8"; let w = 0;
      step = () => { const D = g.dmode; if (D.wave !== w) { w = D.wave; progress = simT; info.oleada = w; } if (w >= 8) ended = "ganada"; if (!D.active) ended ??= "nucleo-destruido"; const L = foes(), f = fight(L, 60); if (!L.length) { go("core", closeTo(g.defense.core.pos, 5)); } else if (!f) hunt(L); else stop(); return f; };
    } else if (mode === "ascensor") {
      g.startShaft(); await waitLoad(); info.meta = "planta 10"; let fl = 0; const S = g.shaft, evs = info.plantas = [];
      step = () => {
        if (!S.active) { if (!ended) note("cerrado", { obj: info.obj, vida: P.hp ?? g.vitals?.hp, menu: document.getElementById("raidmenu")?.innerText.slice(0, 160) }); ended ??= "cerrado"; return null; } const s = S.s; if (s.floor !== fl) { fl = s.floor; progress = simT; evs.push(S.ev?.id); } if (fl > 10) ended = "ganada";
        const L = foes(), f = fight(L); if (f) progress = Math.max(progress, simT - 30); if (S.inside && s.phase !== "open") { stop(); return f; }
        const E = g.shaftEv, room = S.active && raid.map ? null : null; void room;
        let p = null, rad = 1.3; const pk = E.handles?.find((h) => g.pickups.list.includes(h) && !E.picked);
        if (S.doorsOpen && s.phase === "open") { if (L.length) { if (!f) hunt(L); else stop(); return f; } if (E.panels?.length && !E.choice) p = E.panels[0].at ?? E.panels[0].pos ?? E.panels[0].o?.position; else if (pk) p = pk.root.position; else if (raid.states?.[1]?.chest && !raid.states[1].chest.userData.open) p = raid.states[1].chest.position; }
        if (p) { const r = go("e" + at(p), closeTo(p, rad)); info.obj = { va: at(p), r, fase: s.phase, puertas: S.doorsOpen, dentro: S.inside, elegido: E.choice, cofre: !!raid.states?.[1]?.chest?.userData.open }; if (r === "there") { aimAt(p); if (!S.inside && Math.floor(simT * 4) % 2) tap("KeyE"); /* (dentro de la cabina, E es salir de la partida) */ } else if (r === "no" && (S.__no = (S.__no ?? 0) + 1) === 5) note("objetivo-inalcanzable", { obj: S.ev?.id, en: at(p) }); return f; }
        const c = S.world(0, 0, 0); const r = go("cab" + fl, closeTo(c, 1)); info.obj = { cabina: at(c), r, fase: s.phase, puertas: S.doorsOpen, dentro: S.inside }; if (r === "no" && (S.__cno = (S.__cno ?? 0) + 1) === 30) note("cabina-inalcanzable", { ev: S.ev?.id }); return f;
      };
    } else if (mode === "caceria") {
      g.startHunt(); await waitLoad(); const H = g.hunt; info.meta = "clon";
      step = () => { if (!H.active) { ended ??= "cerrada"; return null; } const c = H.clone; if (!c || !c.alive) { ended = "ganada"; return null; } const f = fight([c], 60); if (f) { stop(); return f; }
        const tm = H.terms.find((x) => !x.used); if (H.cl.revealT > 0 || !tm) hunt([c]); else { const r = go("t" + at(tm.at), closeTo(tm.at, 1.2), 5); if (r === "there") { key("KeyE", true); progress = simT; } else key("KeyE", false); if (r === "no" && (tm.__no = (tm.__no ?? 0) + 1) === 3) { note("terminal-inalcanzable", { en: at(tm.at) }); } } return null; };
    }
    // ---------- Bucle ----------
    raid.__o = null; raid.spawnAt = P.pos.clone(); let rooms = roomsDone(), wall = real.now(); progress = 0; const base = g.sceneResources ? null : null; void base;
    let slow = 0;
    while (!ended && simT < limit) {
      const f = step(); if (ended) break;
      if (!f && moveYaw !== null) { P.yaw = moveYaw; P.pitch = 0; }
      legs(P.yaw, !f); await frame();
      const r = roomsDone(); if (r !== rooms) { rooms = r; progress = simT; }
      // Morir a propósito a los `morir` segundos (tools/memoria): un golpe de verdad, con su animación, sus pérdidas y su vuelta al hall
      if (opt.morir && simT > opt.morir) { const bot = g.php.hit; g.php.hit = hit0; g.mobs.ev.onPlayerHit(1e9, "melee"); g.mobs.ev.onPlayerHit(1e9, "melee"); g.php.hit = bot; if (!g.deathFx.active) note("no-muere", {}); release(); for (let i = 0; i < 900 && g.deathFx.active; i++) await frame(); ended = "muerto"; break; }
      // (hacer daño nuevo también es avanzar: una oleada larga no es una partida bloqueada)
      if (steps % 60 === 0) for (const d of foes()) { const h = hpOf(d); if (h < (d.__min ?? 1e9) - 1) { if (d.__min !== undefined) progress = simT; d.__min = h; } }
      checkInside(); if (checkOut()) { ended = "caida"; break; }
      if (simT - progress > (opt.idle ?? 100)) { const st = raid.current; note("no-avanza", { obj: info.obj, sala: st?.room.i, empezada: st?.started, limpia: st?.cleared, cola: st?.queue?.length, vivos: foes().slice(0, 6).map((d) => [d.kind.key, at(d.group.position), Math.round(hpOf(d))]) }); ended = "bloqueada"; break; }
      if (g.state === "pause") { g.start.close(); g.state = "play"; } /* (sin gesto real no hay captura del ratón y el juego se pausa solo) */
      if (g.state !== "play" && g.state !== "raidmenu" && ++slow > 300) { note("estado-raro", { estado: g.state }); ended = "bloqueada"; break; }
    }
    release(); const res = { mode, seed, fin: ended ?? "tiempo", simT: Math.round(simT), real: Math.round((real.now() - wall) / 1000), salas: roomsDone(), objetivos: goalN, danoRecibido: Math.round(dmgTaken), info, arma: info0.arma, avisos: log };
    // Vuelta al hall para la partida siguiente
    if (opt.stay) return res; for (let i = 0; i < 400 && (raid.active || g.hunt.active || g.shaft.active || g.waves.active || g.dmode.active) && !opt.stay; i++) { if (i === 200 || (i === 0 && mode !== "incursion" && mode !== "campana")) { if (g.shaft.active) g.shaft.die(); if (g.hunt.active) g.huntEnd("left"); if (g.waves.active) g.waves.stop(); if (g.dmode.active) { g.dmode.active = false; g.mobs.core = null; } if (raid.active) g.returnHub(false); } await frame(); }
    const menu = document.getElementById("raidmenu");
    for (let i = 0, calm = 0; i < 1500 && calm < 60; i++) { await frame(); if (!menu.hidden && i % 40 === 20) uiClick("[data-sumok]"); calm = menu.hidden && !g.loading.active && !raid.active && g.state === "play" && i > 90 ? calm + 1 : 0; if (i % 30 === 0) await new Promise((r) => real.set(r, 4)); }
    if (g.loading.active) note("carga-colgada", {});
    if (raid.active) note("no-vuelve-al-hall", {}); if (g.state !== "play") { document.getElementById("raidmenu").hidden = true; g.state = "play"; }
    g.waves.stop(); g.mobs.stop?.(); V.on = false; Math.random = real.random; return res;
  };
})();
