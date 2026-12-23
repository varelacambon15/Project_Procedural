// Salida de audio compartida: un solo contexto y un volumen general ligado a los ajustes.
import { onSettings, settings } from "./settings";

let ctx: AudioContext | null = null, master: GainNode | null = null;
export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = settings.volume; master.connect(ctx.destination);
    onSettings((s) => { if (master) master.gain.value = s.volume; });
  }
  return ctx;
}
export function out(): AudioNode { audio(); return master!; }

/**
 * Aviso de botín: un acorde breve cuyo número de notas y brillo sube con la rareza (0 = blanca … 4 = legendaria).
 * La legendaria añade un barrido largo para reconocerla sin mirar.
 */
export function lootChime(level: number) {
  try {
    const a = audio(), t = a.currentTime, base = 392;
    const steps = [0, 4, 7, 12, 16].slice(0, Math.max(1, level + 1));
    steps.forEach((s, i) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = level >= 3 ? "triangle" : "square";
      o.frequency.value = base * Math.pow(2, s / 12);
      const at = t + i * 0.07, len = 0.18 + level * 0.05;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g); g.connect(out()); o.start(at); o.stop(at + len + 0.02);
    });
    if (level >= 4) {
      const o = a.createOscillator(), g = a.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.9);
      g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(g); g.connect(out()); o.start(t); o.stop(t + 1.15);
    }
  } catch { /* sin audio */ }
}

let uiLast = 0;
/**
 * 4d (04/12): sonidos cortos de menú, sintetizados: mover el foco (tic agudo muy suave), confirmar (dos notas que
 * suben) y volver (una nota que baja). Como mucho uno cada 35 ms, para que la repetición de la cruceta no sature.
 */
export function uiSound(kind: "move" | "ok" | "back") {
  try {
    const a = audio(), t = a.currentTime;
    if (t - uiLast < 0.035) return; uiLast = t;
    const notes: [number, number, number][] = kind === "move" ? [[1320, 0, 0.035]] : kind === "ok" ? [[880, 0, 0.05], [1320, 0.045, 0.07]] : [[660, 0, 0.05], [440, 0.04, 0.07]];
    for (const [f, d, len] of notes) {
      const o = a.createOscillator(), g = a.createGain(), at = t + d;
      o.type = kind === "move" ? "sine" : "triangle"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === "move" ? 0.025 : 0.04, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g); g.connect(out()); o.start(at); o.stop(at + len + 0.02);
    }
  } catch { /* sin audio */ }
}

/** Familia de sonido de cada efecto de armadura (22b). */
const ARMOR_CUE: Record<string, "guard" | "gain" | "move" | "sense" | "big"> = {
  lastStand: "guard", blackMirror: "guard", reactivePlate: "guard", heatsink: "guard",
  leech: "gain", neuralSurge: "gain", architectCrown: "gain",
  kickoff: "move", hardLanding: "move", zeroStride: "move", titanPistons: "move",
  hawkeye: "sense", ping: "sense", reactorHeart: "big",
};
const cueLast = new Map<string, number>();
/**
 * Sonido corto al saltar un efecto de armadura, sintetizado (sin muestras nuevas) y por familias para reconocerlo:
 * protección (barrido grave), ganancia (dos notas que suben), movimiento (soplo), detección (ping con eco) y el gran
 * pulso del Corazón de Reactor. Como mucho uno cada 0,25 s por efecto.
 */
export function armorCue(id: string) {
  const kind = ARMOR_CUE[id]; if (!kind) return;
  try {
    const a = audio(), t = a.currentTime;
    if ((cueLast.get(id) ?? -1) > t - 0.25) return; cueLast.set(id, t);
    const tone = (type: OscillatorType, f0: number, f1: number, at: number, len: number, vol: number) => {
      const o = a.createOscillator(), g = a.createGain(); o.type = type;
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g); g.connect(out()); o.start(at); o.stop(at + len + 0.02);
    };
    if (kind === "guard") { tone("sawtooth", 180, 70, t, 0.35, 0.05); tone("sine", 520, 260, t, 0.25, 0.04); }
    else if (kind === "gain") { tone("triangle", 660, 680, t, 0.09, 0.045); tone("triangle", 990, 1000, t + 0.07, 0.12, 0.045); }
    else if (kind === "sense") { tone("sine", 1320, 1250, t, 0.18, 0.04); tone("sine", 1320, 1250, t + 0.16, 0.18, 0.015); }
    else if (kind === "big") { [0, 4, 7].forEach((st) => tone("square", 110 * Math.pow(2, st / 12), 55 * Math.pow(2, st / 12), t, 0.7, 0.03)); }
    else {
      // Soplo: ruido filtrado que barre hacia arriba
      const len = 0.28, buf = a.createBuffer(1, Math.floor(a.sampleRate * len), a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); src.buffer = buf;
      f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + len);
      g.gain.value = 0.12; src.connect(f); f.connect(g); g.connect(out()); src.start(t);
    }
  } catch { /* sin audio */ }
}

// ---------------------------------------------------------------------------------------------------------------
// Sonido procedural de las bajas y de los impactos (15/12): capas sintetizadas, sin ficheros nuevos. Todo sale por
// `out()`, que ya respeta el volumen general. Variación aleatoria de tono para que no suene igual cada vez.
/** Ruido con envolvente por filtro: base de golpes sordos, chorros húmedos y estruendos. */
function noiseBurst(a: AudioContext, at: number, len: number, type: BiquadFilterType, f0: number, f1: number, vol: number, q = 1) {
  const n = Math.max(1, Math.floor(a.sampleRate * len));
  const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  src.connect(f); f.connect(g); g.connect(out()); src.start(at);
}
function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, at: number, len: number, vol: number) {
  const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(out()); o.start(at); o.stop(at + len + 0.02);
}
const jp = (m: number) => 1 + (Math.random() - 0.5) * m; // variación de tono ±m/2

/**
 * Impacto de bala por zona (disparo normal): cabeza seca y aguda, torso sordo y grave, extremidad intermedia. Corto
 * y suave; como mucho uno cada 40 ms (el fuego automático no satura). NO lleva hit-stop (eso es solo cuerpo a cuerpo).
 */
let hitLast = 0;
export function impactHit(zone: "head" | "body" | "limb", heavy: boolean) {
  try {
    const a = audio(), t = a.currentTime; if (t - hitLast < 0.04) return; hitLast = t;
    const k = heavy ? 1 : 0.7;
    if (zone === "head") { tone(a, "square", 1150 * jp(0.1), 420 * jp(0.12), t, 0.06, 0.05 * k); noiseBurst(a, t, 0.05, "bandpass", 2600, 1400, 0.05 * k, 1.6); }
    else if (zone === "limb") { tone(a, "triangle", 520 * jp(0.14), 180 * jp(0.12), t, 0.09, 0.045 * k); noiseBurst(a, t, 0.07, "lowpass", 900, 300, 0.04 * k); }
    else { tone(a, "sine", 260 * jp(0.12), 120 * jp(0.1), t, 0.11, 0.06 * k); noiseBurst(a, t, 0.09, "lowpass", 700, 220, 0.05 * k); }
  } catch { /* sin audio */ }
}
/** Estallido de cabeza (disparo fuerte): golpe sordo + crujido + chorro húmedo corto, tono variado. */
export function headExplode() {
  try {
    const a = audio(), t = a.currentTime;
    tone(a, "sine", 150 * jp(0.2), 60 * jp(0.15), t, 0.22, 0.11);
    noiseBurst(a, t, 0.16, "bandpass", 2400 * jp(0.3), 700, 0.09, 2.2);
    noiseBurst(a, t + 0.02, 0.28, "lowpass", 1600 * jp(0.2), 240, 0.07);
    tone(a, "triangle", 900 * jp(0.4), 260, t + 0.01, 0.09, 0.05);
  } catch { /* sin audio */ }
}
/** Corte limpio (filo/cuchillo): silbido que sube, contacto y tajada. */
export function slashCut() {
  try {
    const a = audio(), t = a.currentTime;
    noiseBurst(a, t, 0.16, "bandpass", 3200 * jp(0.4), 5200, 0.06, 3.5);
    tone(a, "sawtooth", 1800 * jp(0.3), 500, t + 0.08, 0.08, 0.05);
    noiseBurst(a, t + 0.09, 0.12, "highpass", 1800, 900, 0.05);
  } catch { /* sin audio */ }
}
/** Explosión que despedaza: estruendo grave + crepitar de fragmentos (se suma al boom del arma, no lo sustituye). */
export function goreBlast(mech = false) {
  try {
    const a = audio(), t = a.currentTime;
    tone(a, "sine", 90 * jp(0.2), 40, t, 0.5, 0.1);
    noiseBurst(a, t, 0.4, "lowpass", 1200, 180, 0.08);
    for (let i = 0; i < 5; i++) noiseBurst(a, t + 0.05 + Math.random() * 0.35, 0.05, "bandpass", mech ? 3000 : 1800, 900, 0.035, 4);
  } catch { /* sin audio */ }
}

// ---------------------------------------------------------------------------------------------------------------
/**
 * Música de ambiente (pista pregrabada en bucle, assets/music). Arranca con el primer gesto del jugador (los
 * navegadores no dejan reproducir sonido antes) y sigue el volumen general × el de la música.
 */
let music: HTMLAudioElement | null = null;
export function startMusic(url: string) {
  if (music || typeof Audio === "undefined") return;
  music = new Audio(url); music.loop = true; music.preload = "auto";
  const vol = () => { if (music) music.volume = Math.max(0, Math.min(1, settings.volume * settings.music)); };
  vol(); onSettings(vol);
  const go = () => { if (!musicOff) void music?.play().catch(() => { /* aún sin permiso: se reintenta en el siguiente gesto */ }); };
  for (const ev of ["pointerdown", "keydown", "gamepadconnected"]) addEventListener(ev, go);
  go();
}
/** Música de ambiente encendida o apagada (la radio del hall la sustituye por sus emisoras). */
let musicOff = false;
let musicHook: ((on: boolean) => void) | null = null;
/** El director de música (music.ts) se entera de cuándo la radio del hall toma el relevo. */
export function onMusicToggle(f: (on: boolean) => void) { musicHook = f; }
export function setMusicOn(on: boolean) { musicOff = !on; musicHook?.(on); if (!music) return; if (on) void music.play().catch(() => undefined); else music.pause(); }

// ---------------------------------------------------------------------------------------------------------------
// Ambiente procedural de cada etapa (Into the ProcNet): un zumbido/rugido grave propio del tema, sin muestras nuevas.
// Se apaga al desmontar la incursión. Si no hay AudioContext (pruebas, navegador sin audio) no hace nada.
let ambStop: (() => void) | null = null;
/** Arranca el ambiente del tema (foundry: fragor y golpes metálicos; skyline: viento y ciudad). */
export function startAmbience(id: string) {
  stopAmbience();
  try {
    if (typeof AudioContext === "undefined") return;
    const a = audio(), t = a.currentTime;
    const bus = a.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(0.06, t + 1.2); bus.connect(out());
    const sources: AudioScheduledSourceNode[] = [];
    // ruido marrón en bucle (base de fragor y viento)
    const len = Math.floor(a.sampleRate * 2), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    const noise = a.createBufferSource(); noise.buffer = buf; noise.loop = true; sources.push(noise);
    const filt = a.createBiquadFilter(), ng = a.createGain(); noise.connect(filt); filt.connect(ng); ng.connect(bus);
    const timers: number[] = [];
    if (id === "foundry") {
      // fragor grave + yunques lejanos
      filt.type = "lowpass"; filt.frequency.value = 180; ng.gain.value = 0.9; noise.start();
      for (const f of [41, 62, 93]) { const o = a.createOscillator(), g = a.createGain(); o.type = "sawtooth"; o.frequency.value = f; g.gain.value = 0.035; o.connect(g); g.connect(bus); o.start(); sources.push(o); }
      const clang = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "triangle"; o.frequency.setValueAtTime(900 + Math.random() * 700, at); o.frequency.exponentialRampToValueAtTime(300, at + 0.35);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.05, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.55);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(clang, 4200) as unknown as number);
    } else if (id === "datacore") {
      // zumbido de servidores y discos girando
      filt.type = "lowpass"; filt.frequency.value = 240; ng.gain.value = 0.7; noise.start();
      for (const f of [60, 120, 180]) { const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.value = 0.022; o.connect(g); g.connect(bus); o.start(); sources.push(o); }
      const tick = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "square"; o.frequency.value = 1800 + Math.random() * 900;
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.012, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.06);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(tick, 380) as unknown as number);
    } else if (id === "biolab") {
      // goteo y burbujas en líquido
      filt.type = "bandpass"; filt.frequency.value = 320; filt.Q.value = 1.4; ng.gain.value = 0.35; noise.start();
      const drip = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(900 + Math.random() * 500, at); o.frequency.exponentialRampToValueAtTime(260, at + 0.12);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.035, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.28);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(drip, 2600) as unknown as number);
      // burbujeo continuo
      const bub = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(120 + Math.random() * 80, at); o.frequency.exponentialRampToValueAtTime(300 + Math.random() * 120, at + 0.18);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.018, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.22);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(bub, 700) as unknown as number);
    } else if (id === "labyrinth") {
      // silencio y resonancia: casi nada de ruido, un tono grave muy bajo y ecos metálicos lejanos
      filt.type = "lowpass"; filt.frequency.value = 110; ng.gain.value = 0.22; noise.start();
      const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = 38; g.gain.value = 0.03; o.connect(g); g.connect(bus); o.start(); sources.push(o);
      const echo = () => {
        try {
          const at = a.currentTime, os = a.createOscillator(), gs = a.createGain();
          os.type = "sine"; os.frequency.value = 210 + Math.random() * 320;
          gs.gain.setValueAtTime(0.0001, at); gs.gain.exponentialRampToValueAtTime(0.02, at + 0.02); gs.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
          os.connect(gs); gs.connect(bus); os.start(at); os.stop(at + 1.7);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(echo, 9000) as unknown as number);
    } else if (id === "archive") {
      // papel, relojes y ecos de sala grande
      filt.type = "bandpass"; filt.frequency.value = 1500; filt.Q.value = 0.7; ng.gain.value = 0.3; noise.start();
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 500; lfo.connect(lg); lg.connect(filt.frequency); lfo.start(); sources.push(lfo);
      const clock = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "triangle"; o.frequency.value = 1200;
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.02, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.07);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(clock, 1000) as unknown as number);
    } else if (id === "skyline") {
      // viento filtrado y rumor de ciudad
      filt.type = "bandpass"; filt.frequency.value = 620; filt.Q.value = 0.6; ng.gain.value = 0.7; noise.start();
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 260; lfo.connect(lg); lg.connect(filt.frequency); lfo.start(); sources.push(lfo);
      for (const f of [55, 82]) { const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.value = 0.03; o.connect(g); g.connect(bus); o.start(); sources.push(o); }
    } else if (id === "arena") {
      // público lejano y bocina de estadio
      filt.type = "bandpass"; filt.frequency.value = 900; filt.Q.value = 0.5; ng.gain.value = 0.32; noise.start();
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.23; lg.gain.value = 260; lfo.connect(lg); lg.connect(filt.frequency); lfo.start(); sources.push(lfo);
      const horn = () => {
        try {
          const at = a.currentTime;
          for (const f of [196, 294]) {
            const o = a.createOscillator(), g = a.createGain();
            o.type = "sawtooth"; o.frequency.setValueAtTime(f, at); o.frequency.linearRampToValueAtTime(f * 0.94, at + 1.8);
            g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.02, at + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, at + 2.4);
            o.connect(g); g.connect(bus); o.start(at); o.stop(at + 2.5);
          }
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(horn, 14000) as unknown as number);
    } else if (id === "reactor") {
      // pulso grave del núcleo y alarmas suaves lejanas
      filt.type = "lowpass"; filt.frequency.value = 90; ng.gain.value = 0.6; noise.start();
      const pulse = a.createOscillator(), pg = a.createGain(), plfo = a.createOscillator(), plg = a.createGain();
      pulse.type = "sine"; pulse.frequency.value = 38; pg.gain.value = 0.035;
      plfo.frequency.value = 0.45; plg.gain.value = 0.022; plfo.connect(plg); plg.connect(pg.gain);
      pulse.connect(pg); pg.connect(bus); pulse.start(); plfo.start(); sources.push(pulse, plfo);
      const alarm = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(690, at); o.frequency.exponentialRampToValueAtTime(520, at + 1.2);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.014, at + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.5);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 1.6);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(alarm, 11000) as unknown as number);
    } else if (id === "nexus") {
      // pads sintéticos y clics del vacío
      filt.type = "bandpass"; filt.frequency.value = 2400; filt.Q.value = 2.2; ng.gain.value = 0.10; noise.start();
      for (const f of [220, 277, 330]) {
        const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg2 = a.createGain();
        o.type = "sine"; o.frequency.value = f; g.gain.value = 0.014;
        l.frequency.value = 0.06 + f / 6000; lg2.gain.value = 0.008; l.connect(lg2); lg2.connect(g.gain);
        o.connect(g); g.connect(bus); o.start(); l.start(); sources.push(o, l);
      }
      const click = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "square"; o.frequency.value = 2100 + Math.random() * 1400;
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.008, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 0.05);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(click, 1700) as unknown as number);
    } else if (id === "citadel") {
      // motor gigantesco y sirenas lejanas
      filt.type = "lowpass"; filt.frequency.value = 82; ng.gain.value = 0.75; noise.start();
      for (const f of [33, 47, 66]) { const o = a.createOscillator(), g = a.createGain(); o.type = "sawtooth"; o.frequency.value = f; g.gain.value = 0.026; o.connect(g); g.connect(bus); o.start(); sources.push(o); }
      const siren = () => {
        try {
          const at = a.currentTime, o = a.createOscillator(), g = a.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(250, at); o.frequency.linearRampToValueAtTime(470, at + 2.4); o.frequency.linearRampToValueAtTime(250, at + 4.8);
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.012, at + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, at + 5);
          o.connect(g); g.connect(bus); o.start(at); o.stop(at + 5.1);
        } catch { /* sin audio */ }
      };
      timers.push(setInterval(siren, 22000) as unknown as number);
    } else {
      // temas sin ambiente propio todavía: solo un pulso grave muy suave
      filt.type = "lowpass"; filt.frequency.value = 140; ng.gain.value = 0.5; noise.start();
    }
    ambStop = () => {
      const now = a.currentTime;
      for (const tm of timers) clearInterval(tm);
      bus.gain.cancelScheduledValues(now); bus.gain.setValueAtTime(bus.gain.value, now); bus.gain.linearRampToValueAtTime(0, now + 0.5);
      for (const s of sources) { try { s.stop(now + 0.6); } catch { /* ya parado */ } }
      setTimeout(() => { try { bus.disconnect(); } catch { /* nada */ } }, 800);
    };
  } catch { /* sin audio: seguir sin ambiente */ }
}
/** Apaga el ambiente en curso. */
export function stopAmbience() { if (ambStop) { ambStop(); ambStop = null; } }

// ---------------------------------------------------------------------------------------------------------------
// Muestras del pack de sonidos (assets/sonidos): AudioBuffer cargados bajo demanda (por tipo de arma al equiparla).
// Si algo falla (sin red, sin decodificador), `sample()` devuelve null y quien llama usa la síntesis de siempre.
import type { SoundManifest } from "./sounds";

let soundBase = "";
let manifestP: Promise<SoundManifest | null> | null = null;
export let soundManifest: SoundManifest | null = null;
const buffers = new Map<string, AudioBuffer | null>();
const loading = new Map<string, Promise<AudioBuffer | null>>();

/** Fija la carpeta del pack y carga su manifest (una vez). */
export function initSounds(base: string): Promise<SoundManifest | null> {
  soundBase = base.endsWith("/") ? base : base + "/";
  manifestP ??= fetch(soundBase + "manifest.json").then((r) => (r.ok ? r.json() : null)).then((m) => (soundManifest = m)).catch(() => null);
  return manifestP;
}
/** Carga (una vez) los archivos indicados; los fallidos quedan como null. */
export function loadSamples(files: string[]): Promise<unknown> {
  return Promise.all(files.map((f) => {
    if (buffers.has(f)) return buffers.get(f);
    let p = loading.get(f);
    if (!p) {
      p = fetch(soundBase + f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(f)))).then((b) => audio().decodeAudioData(b))
        .then((b) => { buffers.set(f, b); return b; }, () => { buffers.set(f, null); return null; });
      loading.set(f, p);
    }
    return p;
  }));
}
/** Muestra ya cargada (si no lo está, se pide para la próxima vez y devuelve null). */
export function sample(file: string | null | undefined): AudioBuffer | null {
  if (!file) return null;
  if (!buffers.has(file)) { void loadSamples([file]); return null; }
  return buffers.get(file) ?? null;
}
export interface SampleHandle {
  g: GainNode; src: AudioBufferSourceNode;
  /** Mueve la fuente en el mundo (sonidos posicionales que siguen a la granada o al enemigo). */
  place?: (pos: Vec3, listener: Vec3, quat: Quat) => void;
}
/** Punto y orientación del oyente (la cámara): para el audio 3D. */
export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }

/** Coordenadas de `pos` relativas al oyente y giradas a su espacio (WebAudio escucha hacia -Z). */
function listenerSpace(pos: Vec3, l: Vec3, q: Quat): Vec3 {
  const dx = pos.x - l.x, dy = pos.y - l.y, dz = pos.z - l.z;
  const qx = -q.x, qy = -q.y, qz = -q.z, qw = q.w; // conjugado: del mundo al espacio del oyente
  const tx = 2 * (qy * dz - qz * dy), ty = 2 * (qz * dx - qx * dz), tz = 2 * (qx * dy - qy * dx);
  return { x: dx + qw * tx + (qy * tz - qz * ty), y: dy + qw * ty + (qz * tx - qx * tz), z: dz + qw * tz + (qx * ty - qy * tx) };
}

/**
 * Reproduce una muestra con ganancia y tono, al momento `when` (segundos del contexto; 0 = ya). Devuelve su nodo de
 * ganancia (para cortarla con un fundido) o null.
 */
export function playSample(buf: AudioBuffer | null, gain: number, rate = 1, when = 0): SampleHandle | null {
  if (!buf) return null;
  try {
    const a = audio(), src = a.createBufferSource(), g = a.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
    src.connect(g); g.connect(out()); src.start(Math.max(a.currentTime, when));
    return { g, src };
  } catch { return null; }
}

/** Opciones de `playSampleAt`: recorte y fundidos (en segundos) para usar un trozo de un mp3 largo. */
/**
 * Sonido renderizado por código (recetas puras de synthsurf.ts): se convierte en AudioBuffer una vez por `key` y suena
 * con `playSample`, igual que una muestra del pack. Sin nodos nuevos por sonido: la síntesis ya viene hecha en números.
 */
const rendered = new Map<string, AudioBuffer>();
export function playRendered(key: string, render: () => Float32Array, gain: number, rate = 1, sampleRate = 48000): SampleHandle | null {
  let buf = rendered.get(key);
  if (!buf) {
    const data = render(), a = audio();
    buf = a.createBuffer(1, Math.max(1, data.length), sampleRate); buf.getChannelData(0).set(data);
    rendered.set(key, buf);
  }
  return playSample(buf, gain, rate);
}
export interface SampleAtOpts { rate?: number; when?: number; offset?: number; dur?: number; fadeIn?: number; fadeOut?: number; rolloff?: number }

/**
 * Igual que `playSample` pero posicional: un PannerNode atenúa por distancia y reparte izquierda/derecha según la
 * posición respecto a `listener` (la cámara). Se pasa la posición ya en el espacio del oyente, así que el oyente de
 * WebAudio se queda en el origen mirando a -Z. Con `dur` se recorta la muestra y se le pone fundido al acabar.
 */
export function playSampleAt(buf: AudioBuffer | null, gain: number, pos: Vec3, listener: Vec3, quat: Quat, opts: SampleAtOpts = {}): SampleHandle | null {
  if (!buf) return null;
  try {
    const a = audio(), src = a.createBufferSource(), g = a.createGain(), p = a.createPanner();
    const rate = opts.rate ?? 1, fadeIn = opts.fadeIn ?? 0.02;
    src.buffer = buf; src.playbackRate.value = rate;
    p.panningModel = "equalpower"; p.distanceModel = "inverse"; p.refDistance = 3; p.rolloffFactor = opts.rolloff ?? 0.7; p.maxDistance = 80;
    const place = (pp: Vec3, ll: Vec3, qq: Quat) => {
      const v = listenerSpace(pp, ll, qq);
      p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z;
    };
    place(pos, listener, quat);
    src.connect(g); g.connect(p); p.connect(out());
    const t0 = Math.max(a.currentTime, opts.when ?? 0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + fadeIn);
    if (opts.dur != null) {
      const fo = Math.min(opts.fadeOut ?? 0.15, opts.dur * 0.5);
      g.gain.setValueAtTime(Math.max(0.0002, gain), t0 + Math.max(fadeIn, opts.dur - fo));
      g.gain.linearRampToValueAtTime(0, t0 + opts.dur);
      src.start(t0, opts.offset ?? 0, opts.dur);
    } else {
      src.start(t0, opts.offset ?? 0);
    }
    return { g, src, place };
  } catch { return null; }
}
/** Corta un sonido con un fundido corto (disparos automáticos: no se solapan las colas). */
export function fadeOut(h: { g: GainNode; src: AudioBufferSourceNode } | null, time = 0.03) {
  if (!h) return;
  try { const a = audio(), t = a.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + time); h.src.stop(t + time + 0.01); } catch { /* ya parado */ }
}

// ---------------------------------------------------------------------------------------------------------------
// Feedback de daño recibido (15/12): golpe grave sintético, corto y sin destello sonoro.
let hurtLastT = 0;
/**
 * «Thud» al recibir daño (procedural, como el resto del audio): ruido grave filtrado + seno que cae.
 * Con `heavy` (golpe fuerte) es más grave, algo más largo y alto; `pan` (−1..1) lo pone en el lado del golpe.
 * Como mucho uno cada 90 ms: una ráfaga de impactos suena como golpes, no como zumbido.
 */
export function hurtCue(heavy: boolean, pan = 0) {
  try {
    const a = audio(), t = a.currentTime;
    if (t - hurtLastT < 0.09) return;
    hurtLastT = t;
    let tail: AudioNode = out();
    try {
      if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(out()); tail = p; }
    } catch { /* sin panorámica: al centro */ }
    const thump = (f0: number, f1: number, len: number, vol: number) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(tail); o.start(t); o.stop(t + len + 0.02);
    };
    thump(heavy ? 96 : 132, heavy ? 38 : 55, heavy ? 0.26 : 0.15, heavy ? 0.085 : 0.055);
    const nlen = heavy ? 0.12 : 0.08;
    const buf = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * nlen)), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), ng = a.createGain();
    src.buffer = buf; f.type = "lowpass"; f.frequency.value = heavy ? 320 : 480; ng.gain.value = heavy ? 0.06 : 0.045;
    src.connect(f); f.connect(ng); ng.connect(tail); src.start(t);
  } catch { /* sin audio */ }
}


// ---------------------------------------------------------------------------------------------------------------
// Parada del tiempo (E09, el usuario: «más contundentes, menos cutres o de dibujos animados»): un reloj que se para.
// Tres recetas puras (golpe grave, mecanismo que se va frenando con tictac cada vez más lento y cierre metálico al
// pararse; tictac mientras dura; reanudación con el mecanismo arrancando y un estruendo) y un reproductor que las
// suena. Sintetizado, sin ficheros nuevos, igual que los impactos y las bajas.
export interface SoundEvent { wave: OscillatorType | "noise"; f0: number; f1: number; at: number; len: number; vol: number; filter?: BiquadFilterType; q?: number }
/** Un tic de reloj: chasquido seco de banda estrecha y una nota corta (más grave en el toc). */
const tick = (at: number, vol: number, tock = false): SoundEvent[] => [
  { wave: "noise", f0: 3200, f1: 2500, at, len: 0.028, vol, filter: "bandpass", q: 3 },
  { wave: "sine", f0: tock ? 1650 : 2150, f1: tock ? 1350 : 1750, at, len: 0.03, vol: vol * 0.45 },
];
/** Golpe seco de chapa (cierres y encajes). */
const clunk = (at: number, vol: number): SoundEvent[] => [
  { wave: "sine", f0: 96, f1: 44, at, len: 0.24, vol },
  { wave: "square", f0: 430, f1: 110, at, len: 0.06, vol: vol * 0.22 },
  { wave: "noise", f0: 2600, f1: 420, at, len: 0.05, vol: vol * 0.65, filter: "lowpass" },
];
export const TIME_STOP: Record<"stop" | "tick" | "resume", SoundEvent[]> = {
  // El tiempo se para: golpe grave y aire que se cierra, el mecanismo baja de tono mientras el tictac se espacia
  // (0,14 → 0,18 → 0,25 → 0,36 s entre tic y tic), encaje metálico y un fino zumbido agudo mientras todo está quieto
  stop: [
    { wave: "sine", f0: 130, f1: 32, at: 0, len: 0.5, vol: 0.5 },
    { wave: "noise", f0: 2000, f1: 120, at: 0, len: 0.25, vol: 0.3, filter: "lowpass" },
    { wave: "triangle", f0: 660, f1: 42, at: 0.02, len: 1.15, vol: 0.17 },
    { wave: "square", f0: 1320, f1: 84, at: 0.02, len: 1.15, vol: 0.04 },
    ...tick(0.05, 0.2), ...tick(0.19, 0.2, true), ...tick(0.37, 0.19), ...tick(0.62, 0.18, true), ...tick(0.98, 0.17),
    ...clunk(1.22, 0.42),
    { wave: "sine", f0: 2640, f1: 2600, at: 1.25, len: 2.2, vol: 0.028 },
  ],
  tick: tick(0, 0.22, true),
  // Se reanuda: el encaje suelta, el mecanismo arranca subiendo de tono, el reloj vuelve a tictac y el mundo entra de golpe
  resume: [
    { wave: "square", f0: 210, f1: 940, at: 0, len: 0.05, vol: 0.12 },
    { wave: "noise", f0: 1900, f1: 3600, at: 0, len: 0.045, vol: 0.24, filter: "bandpass", q: 2 },
    { wave: "triangle", f0: 42, f1: 900, at: 0.03, len: 0.45, vol: 0.2 },
    ...tick(0.3, 0.17), ...tick(0.39, 0.17, true), ...tick(0.49, 0.16),
    { wave: "sine", f0: 96, f1: 28, at: 0.3, len: 0.55, vol: 0.5 },
    { wave: "noise", f0: 2600, f1: 140, at: 0.3, len: 0.32, vol: 0.36, filter: "lowpass" },
  ],
};
export function timeStopSound(kind: keyof typeof TIME_STOP) { playEvents(TIME_STOP[kind], 1); }
function playEvents(list: readonly SoundEvent[], k: number) {
  try {
    const a = audio(), t0 = a.currentTime;
    for (const e of list) {
      if (e.wave === "noise") noiseBurst(a, t0 + e.at, e.len, e.filter ?? "lowpass", e.f0, e.f1, e.vol * k, e.q ?? 1);
      else tone(a, e.wave, e.f0, e.f1, t0 + e.at, e.len, e.vol * k);
    }
  } catch { /* sin audio */ }
}
/** Compuertas (gates.ts): golpe de las hojas al cerrar, cerrojos y desbloqueo con arranque de los motores. */
export const GATE_SOUND: Record<"slam" | "bolt" | "unlock", SoundEvent[]> = {
  slam: [{ wave: "sine", f0: 78, f1: 30, at: 0, len: 0.55, vol: 0.5 }, { wave: "noise", f0: 1500, f1: 90, at: 0, len: 0.34, vol: 0.32, filter: "lowpass" }, { wave: "triangle", f0: 212, f1: 184, at: 0.01, len: 0.7, vol: 0.07 }, ...clunk(0.17, 0.12)],
  bolt: [...clunk(0, 0.26), ...clunk(0.07, 0.2)],
  unlock: [...clunk(0, 0.24), { wave: "noise", f0: 3800, f1: 900, at: 0.05, len: 0.3, vol: 0.09, filter: "bandpass", q: 1 }, { wave: "sawtooth", f0: 48, f1: 92, at: 0.26, len: 0.6, vol: 0.05 }, { wave: "noise", f0: 420, f1: 700, at: 0.26, len: 0.62, vol: 0.1, filter: "bandpass", q: 2 }],
};
/** Salas secretas y atajos (raidextras.ts): golpeteo hueco detrás de la pared, mecanismo, quejido, recorrido y tope. */
export const SECRET_SOUND: Record<"knock" | "trigger" | "groan" | "move" | "stop" | "dull", SoundEvent[]> = {
  knock: [0, 0.19, 0.5].flatMap((at, i) => [{ wave: "sine" as const, f0: 168 - i * 14, f1: 88, at, len: 0.13, vol: 0.2 }, { wave: "noise" as const, f0: 900, f1: 260, at, len: 0.05, vol: 0.11, filter: "lowpass" as const }]),
  trigger: [...clunk(0, 0.3), ...tick(0.12, 0.16), ...tick(0.21, 0.16, true), ...clunk(0.36, 0.34)],
  groan: [{ wave: "noise", f0: 300, f1: 120, at: 0, len: 0.42, vol: 0.34, filter: "lowpass" }, { wave: "sawtooth", f0: 62, f1: 47, at: 0, len: 0.4, vol: 0.07 }, { wave: "sine", f0: 70, f1: 38, at: 0.02, len: 0.4, vol: 0.36 }],
  move: [{ wave: "noise", f0: 210, f1: 420, at: 0, len: 1.85, vol: 0.3, filter: "lowpass" }, { wave: "noise", f0: 1500, f1: 1900, at: 0.15, len: 1.6, vol: 0.05, filter: "bandpass", q: 2 }, { wave: "sine", f0: 44, f1: 58, at: 0, len: 1.8, vol: 0.26 }],
  stop: [{ wave: "sine", f0: 82, f1: 28, at: 0, len: 0.5, vol: 0.46 }, { wave: "noise", f0: 1300, f1: 90, at: 0, len: 0.3, vol: 0.28, filter: "lowpass" }, ...clunk(0.13, 0.14)],
  dull: [{ wave: "sine", f0: 190, f1: 96, at: 0, len: 0.2, vol: 0.22 }, { wave: "triangle", f0: 142, f1: 88, at: 0.13, len: 0.26, vol: 0.14 }],
};
export function secretSound(kind: keyof typeof SECRET_SOUND, dist: number) { if (dist < 30) playEvents(SECRET_SOUND[kind], Math.min(1, 4 / Math.max(1, dist))); }
/** A `dist` metros: pleno hasta 4 m y fuera de oído a partir de 45. */
export function gateSound(kind: keyof typeof GATE_SOUND, dist: number) { const k = Math.min(1, 4 / Math.max(1, dist)); if (dist < 45) playEvents(GATE_SOUND[kind], k); }