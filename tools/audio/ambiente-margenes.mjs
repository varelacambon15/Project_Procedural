// Margen de disparos y avisos sobre el ambiente ya atenuado, con audio.ts real sobre OfflineAudioContext:
// node tools/audio/ambiente-margenes.mjs <puerto> <sitios separados por comas | todos> [salida.json] [estímulos a omitir]
import { readFileSync, writeFileSync } from "node:fs"; import { createRequire } from "node:module"; const { chromium } = createRequire(import.meta.url)("playwright");
const [port, IDS, OUT] = process.argv.slice(2);
const b = await chromium.launch(), p = await b.newPage(); p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => { if (m.type() === "error") console.log("C", m.text()); });
await p.route("**/med.html", (r) => r.fulfill({ contentType: "text/html", body: "<body></body>" }));
await p.addInitScript(() => { localStorage.setItem("pp.settings", JSON.stringify({ volume: 1, mapV: 2 })); });
await p.goto(`http://localhost:${port}/med.html`); await p.evaluate(readFileSync(new URL("./medidas.js", import.meta.url), "utf8"));
await p.evaluate(async () => { delete window.Worker; window.D = await import("/src/game/ambdefs.ts");
  const L = {}; window.pcm = async (f) => (L[f] ??= await (await fetch("/sonidos/" + f)).arrayBuffer()).slice(0);
  window.SP = { labyrinth: [22, 20, 8.7], hall: [48, 28, 7.5], command: [32, 28, 6.5], range: [80, 48, 9], night: [80, 48, 9], city: [60, 14, 14], survival: [74, 60, 9], shaft: [4, 4, 3.3] };
  window.scene = (id, mood) => { const [w, d, h] = SP[id] ?? [32, 32, 7]; return { id, type: "sala", mood, center: { x: 0, y: 0, z: 0 }, styles: [], props: [], level: 1, space: { w, d, h, finish: D.AMBIENCES[id].finish, ...(D.AMBIENCES[id].open ? { open: true } : {}) } }; };
  window.STIM = { // cada uno: función (A, t0) con el contexto ya en t0
    rifle: async (A, ctx) => { const x = await ctx.decodeAudioData(await pcm("disparo/rifle/" + RIFLE)); return () => A.playSample(x, 0.65); },
    pistolaSil: async (A, ctx) => { const x = await ctx.decodeAudioData(await pcm(SIL)); return () => A.playSample(x, 0.44); },
    rafaga: async (A, ctx) => { const x = await ctx.decodeAudioData(await pcm("disparo/rifle/" + RIFLE)); return () => { for (let i = 0; i < 10; i++) A.playSample(x, 0.65, 1, ctx.currentTime + i * 0.1); }; },
    paso: async (A, ctx) => { const x = await ctx.decodeAudioData(await pcm(PASO)); return () => { for (let i = 0; i < 4; i++) A.playSample(x, 0.3, 1, ctx.currentTime + i * 0.4); }; },
    botin: async (A) => () => A.lootChime(0), menu: async (A) => () => A.uiSound("move"), armadura: async (A) => () => A.armorCue("hawkeye"), herido: async (A) => () => A.hurtCue(false),
    pitido: async (A, ctx) => () => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 880; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g); g.connect(A.cueOut()); o.start(); o.stop(t + 0.08); },
    jefe: async (A, ctx) => () => { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.5); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); o.connect(g); g.connect(A.cueOut()); o.start(); o.stop(t + 0.52); } };
});
const man = JSON.parse(readFileSync(new URL("../../assets/sonidos/manifest.json", import.meta.url)));
await p.evaluate(([r, s, q]) => { window.RIFLE = r; window.SIL = s; window.PASO = q; }, [man.tipos.rifle.disparo[0].split("/").pop(), man.tipos.pistol.silenciado[0], man.efectos.paso_metal[0]]);
const res = {}, all = await p.evaluate(() => [D.AMB_IDS, Object.keys(STIM)]);
for (const id of IDS === "todos" ? all[0] : IDS.split(",")) for (const st of all[1].filter((s) => !(process.argv[5] ?? "").split(",").includes(s))) {
  res[`${id}:${st}`] = await p.evaluate(async ([id, st]) => {
    const T0 = 4, one = async (withAmb, withStim) => { const ctx = new OfflineAudioContext(2, 5.5 * 48000, 48000); window.AudioContext = function () { return ctx; }; const A = await import(`/src/game/audio.ts?m=${Math.random().toString(36).slice(2)}`);
      let s = 1; const mr = Math.random; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; A.audio(); const amb = A.ambient(), sc = scene(id, D.AMBIENCES[id].layers.some((l) => l.role === "tension") ? "combate" : "calma"); amb.set(sc); if (!withAmb) amb.bed.out.disconnect(); const f = await STIM[st](A, ctx);
      ctx.suspend(T0).then(() => { if (withStim) f(); ctx.resume(); }); const r = await ctx.startRendering(); Math.random = mr; return [r.getChannelData(0), r.getChannelData(1)]; };
    const both = await one(true, true), only = await one(false, true), dry = ((window.DRY ??= {})[id] ??= await one(true, false)), amb = both.map((c, k) => c.map((v, i) => v - only[k][i])), i0 = T0 * 48000;
    const cut = (x, a, n) => x.map((c) => c.subarray(a, a + n)), lufs = (x) => { const k = x.map(M.K); return -0.691 + M.db(M.win(k, x[0].length / 48000, 1)[0]); };
    // ventana de 100 ms más fuerte del estímulo
    const w = M.win(cut(only, i0, 48000), 0.1, 0.01); let k = 0; w.forEach((v, i) => { if (v > w[k]) k = i; }); const a = i0 + Math.round(k * 480), n = 4800;
    const bs = M.bands(cut(only, a, n), 0, n), ba = M.bands(cut(amb, a, n), 0, n), b0 = M.bands(cut(dry, a, n), 0, n), top = Math.max(...bs), main = bs.map((v, i) => (v > top - 10 ? i : -1)).filter((i) => i >= 0);
    const gain = (from, len) => +(M.db(M.win(cut(amb, from, len), len / 48000, 1)[0]) - M.db(M.win(cut(dry, from, len), len / 48000, 1)[0])).toFixed(1);
    return { dLufs: +(lufs(cut(only, a, 19200)) - lufs(cut(amb, a, 19200))).toFixed(1), banda: +Math.min(...main.map((i) => bs[i] - ba[i])).toFixed(1), sinAtenuar: +Math.min(...main.map((i) => bs[i] - b0[i])).toFixed(1), en: main.map((i) => M.B[i]).join("/"), baja20_60ms: gain(i0 + 960, 1920), baja100_200ms: gain(i0 + 4800, 4800), baja1s: gain(i0 + 48000, 9600) };
  }, [id, st]);
  console.log(id.padEnd(10), st.padEnd(11), JSON.stringify(res[`${id}:${st}`]));
}
if (OUT) writeFileSync(OUT, JSON.stringify(res)); await b.close();
