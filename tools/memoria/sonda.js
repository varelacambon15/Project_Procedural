// Sonda de memoria: se inyecta en la página antes que el juego (la lanza tools/memoria/medir.mjs) y cuenta lo que nace,
// lo que sube a la gráfica y lo que se libera. `medir.mjs` añade al Three.js servido tres avisos: `__T.nace` en los
// constructores, `__T.sube` cuando la gráfica se queda con el recurso y `__T.muere` al liberarlo.
(() => {
  // ---------- Recursos de Three.js ----------
  const reg = new Map(), of = new WeakMap(), T = (window.__T = { partida: 0, resubidas: 0, pilas: false, reg }); let n = 0;
  const pila = () => { const L = Error.stackTraceLimit; Error.stackTraceLimit = 30; const s = new Error().stack.split("\n").slice(3).filter((l) => !/\/deps\//.test(l)).slice(0, 5).map((l) => l.trim().replace(/^at /, "").replace(/https?:\/\/[^/]+\//, "").replace(/\?[^:)]*/, "")); Error.stackTraceLimit = L; return s.join(" < "); };
  T.nace = (o, tipo) => { const r = { ref: new WeakRef(o), tipo, partida: T.partida, subido: false, liberado: false, pila: T.pilas ? pila() : "" }; reg.set(++n, r); of.set(o, r); };
  T.sube = (o, type) => { if (type !== "dispose") return; const r = of.get(o); if (r) { if (r.liberado) T.resubidas++; r.subido = true; r.liberado = false; } };
  T.muere = (o, ev) => { if (ev.type !== "dispose") return; const r = of.get(o); if (r) r.liberado = true; };
  /** Fuera los que ya no existen y no deben nada a la gráfica. */
  const limpia = () => { for (const [k, r] of reg) if (!r.ref.deref() && (!r.subido || r.liberado)) reg.delete(k); };

  // ---------- Objetos de WebGL (creados menos borrados, en todos los contextos) ----------
  const gl = (T.gl = { Buffer: 0, Texture: 0, VertexArray: 0, Program: 0, Framebuffer: 0, Renderbuffer: 0 });
  for (const P of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) if (P) for (const k of Object.keys(gl)) {
    const c = P[`create${k}`], d = P[`delete${k}`]; if (!c) continue;
    P[`create${k}`] = function (...a) { gl[k]++; return c.apply(this, a); }; P[`delete${k}`] = function (x) { if (x) gl[k]--; return d.call(this, x); };
  }

  // ---------- Temporizadores vivos y oyentes de la ventana ----------
  const set = window.setTimeout, clr = window.clearTimeout, setI = window.setInterval, clrI = window.clearInterval, vivos = (T.tiempos = new Set()), cada = (T.cada = new Set());
  window.setTimeout = (f, ms, ...a) => { const id = set.call(window, (...x) => { vivos.delete(id); typeof f === "function" ? f(...x) : 0; }, ms, ...a); vivos.add(id); return id; };
  window.clearTimeout = (id) => { vivos.delete(id); clr.call(window, id); };
  window.setInterval = (...a) => { const id = setI.apply(window, a); cada.add(id); return id; }; window.clearInterval = (id) => { cada.delete(id); clrI.call(window, id); };
  const oy = (T.oyentes = new Map());
  for (const o of [window, document]) {
    const add = o.addEventListener, rem = o.removeEventListener, key = (t, c) => `${o === window ? "ventana" : "documento"}:${t}:${!!(typeof c === "object" ? c?.capture : c)}`;
    o.addEventListener = function (t, f, c) { const k = key(t, c), s = oy.get(k) ?? oy.set(k, new Set()).get(k); s.add(f); return add.call(o, t, f, c); };
    o.removeEventListener = function (t, f, c) { oy.get(key(t, c))?.delete(f); return rem.call(o, t, f, c); };
  }

  // ---------- Dibujo: el bot juega sin dibujar; aquí se dibuja lo justo para que todo suba a la gráfica ----------
  let render = null, step = null, pasos = 0;
  T.prepara = (cada = 120) => { // un dibujo cada `cada` pasos del juego (los del bot son de 1/30 s)
    const g = window.__game; if (render) return; render = g.renderer.render; step = g.step;
    // (el bot anula la compilación de sombreadores para ir rápido; aquí se compila de verdad: también deja cosas subidas)
    for (const k of ["compile", "compileAsync"]) { const f = g.renderer[k]; Object.defineProperty(g.renderer, k, { get: () => f, set() {} }); }
    T.dibuja = () => {
      const r = g.renderer, w = r.render, nd = g.debug.noDraw; r.render = render;
      try { g.debug.noDraw = false; step(1 / 600); } finally { r.render = w; g.debug.noDraw = nd; }
      // (y una segunda pasada sin recorte de cámara: lo que está detrás o lejos también se sube, como al recorrer el nivel)
      const off = []; g.scene.traverseVisible((o) => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } });
      const rt = r.getRenderTarget(), ac = r.autoClear; try { render.call(r, g.scene, g.gun.camera); } finally { for (const o of off) o.frustumCulled = true; r.setRenderTarget(rt); r.autoClear = ac; }
    };
    g.step = (dt) => { const r = step(dt); if (++pasos % cada === 0) T.dibuja(); return r; };
  };
  /** Unos segundos de hall tras la partida para que acabe lo que estaba a medias (efectos, avisos, chispas). */
  T.reposo = async (seg = 12) => { const g = window.__game, B = window.__botReloj; B.on = true;
    // (la supervivencia deja montada su arena, que es al azar: se pone siempre la misma, la de la primera, para comparar igual con igual)
    if (g.arena.layout) { T.arena ??= structuredClone(g.arena.layout); g.arena.set(structuredClone(T.arena), false); }
    for (let i = 0; i < seg * 30; i++) { B.tick(1000 / 30); g.step(1 / 30); if (g.state === "pause") { g.start.close(); g.state = "play"; } if (i % 30 === 0) await B.breathe(); } B.on = false; T.dibuja();
    // (y fuera los ganchos del bot, que guardan la partida entera: si no, la última partida siempre parecería una fuga)
    const h = g.raid.hooks; for (const k of ["onWin", "onFail", "onObjective"]) if (h["__" + k]) h[k] = h["__" + k]; if (g.php.__hit0) g.php.hit = g.php.__hit0; if (g.raid.__start) g.raid.start = g.raid.__start; delete window.__botW; };

  // ---------- Recuento ----------
  T.cuenta = () => { for (const x of window.__game.renderer.info.programs) if (!nacido.has(x.cacheKey)) nacido.set(x.cacheKey, T.partida);
    limpia(); const g = window.__game, i = g.renderer.info, viv = { g: 0, m: 0, t: 0, r: 0 }, debe = { g: 0, m: 0, t: 0, r: 0 }; for (const r of reg.values()) { if (r.ref.deref()) viv[r.tipo]++; if (r.subido && !r.liberado) debe[r.tipo]++; }
    let obj = 0, luces = 0, sombras = 0; g.scene.traverse((o) => { obj++; if (o.isLight) luces++; if (o.shadow?.map) sombras++; });
    let oyentes = 0; for (const s of oy.values()) oyentes += s.size;
    const ph = window.__phys?.ph?.world, V = window.__botReloj;
    return { geoGPU: i.memory.geometries, texGPU: i.memory.textures, matGPU: debe.m, programas: i.programs.length, bufGL: gl.Buffer, vaoGL: gl.VertexArray, texGL: gl.Texture, fboGL: gl.Framebuffer,
      geoVivas: viv.g, matVivos: viv.m, texVivas: viv.t, dianasVivas: viv.r, objEscena: obj, hijosEscena: g.scene.children.length, luces, sombras,
      colisionadores: g.world.colliders.length, disparables: g.world.shootables.length, enemigos: g.dummies.length, enSuelo: g.pickups.list.length, cuerpos: ph ? ph.bodies.len() : 0, cajasFis: ph ? ph.colliders.len() : 0,
      domVivo: document.getElementsByTagName("*").length, oyentes, espera: vivos.size + (V?.q.size ?? 0), cadaTanto: cada.size, resubidas: T.resubidas, armas: g.inv.all.length, modelosArma: g.gun.cache.size };
  };
  /** Sombreadores nuevos desde la partida `desde`, con lo que cambia respecto al más parecido de los de antes. */
  const nacido = new Map();
  T.sombreadores = (desde) => { const L = [...nacido], R = [];
    for (const [k, p] of L) if (p >= desde) { const a = k.split(","); let mejor = null; for (const [k2, p2] of L) { if (p2 >= p || k2 === k) continue; const b = k2.split(","), d = []; for (let i = 0; i < Math.max(a.length, b.length) && d.length < 12; i++) if (a[i] !== b[i]) d.push(`${i}: ${String(b[i]).slice(0, 40)} → ${String(a[i]).slice(0, 40)}`); if (!mejor || d.length < mejor.length) mejor = d; } R.push(`p${p} ${a[0].slice(0, 30)} | ${mejor?.join("; ")}`); }
    return R; };
  /** De dónde salen los recursos nacidos desde la partida `desde` que siguen vivos o que la gráfica no ha soltado. */
  T.culpables = (desde, tipos = "gmtr", modo = "debe") => { const c = new Map(); for (const r of reg.values()) if (r.partida >= desde && tipos.includes(r.tipo)) { const o = r.ref.deref(); if (modo === "debe" ? !(r.subido && !r.liberado) : !o) continue; const k = `${r.tipo} ${o ? "" : "(sin dueño) "}${o?.type ?? ""} ${o?.name ?? ""} · ${r.pila}`; c.set(k, (c.get(k) ?? 0) + 1); } return [...c].sort((a, b) => b[1] - a[1]); };
})();
