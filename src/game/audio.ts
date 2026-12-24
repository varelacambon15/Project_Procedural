// Salida de audio compartida: un solo contexto, la mezcla por buses (mixbus.ts: efectos con la reverberación de la sala,
// avisos secos y ambiente que se aparta) y un volumen general ligado a los ajustes.
import { onSettings, settings } from "./settings";
import { AmbientSound } from "./ambience";
import { RenderQueue } from "./ambrender";
import { buildMix, type Mix } from "./mixbus";
import { FoeSounds } from "./foesound";
import { FxSounds } from "./fxsound";

let ctx: AudioContext | null = null, master: GainNode | null = null, mix: Mix | null = null, amb: AmbientSound | null = null, foe: FoeSounds | null = null, fxs: FxSounds | null = null;
/** Limitador de la salida: solo actúa en los picos (con varios estallidos y la música encima, la suma pasaba de 1 y crujía). El 0,82 compensa la subida que el compresor del navegador añade por su cuenta. */
function limitador(c: AudioContext): AudioNode | null {
  try { const l = c.createDynamicsCompressor(), g = c.createGain(); l.threshold.value = -3; l.knee.value = 2; l.ratio.value = 20; l.attack.value = 0.002; l.release.value = 0.08; g.gain.value = 0.82; l.connect(g).connect(c.destination); return l; } catch { return null; }
}
export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = settings.volume; master.connect(limitador(ctx) ?? ctx.destination);
    onSettings((s) => { if (master) master.gain.value = s.volume; });
    try {
      const queue = typeof Worker === "undefined" ? null : new RenderQueue(async () => new (await import("./ambworker?worker&inline")).default());
      mix = buildMix(ctx, master, queue); amb = new AmbientSound(ctx, mix, Math.random, queue); foe = new FoeSounds(ctx, mix, queue); fxs = new FxSounds(ctx, mix, queue);
    } catch { mix = null; amb = null; foe = null; fxs = null; } // (sin algún nodo: todo directo a la salida, como antes)
  }
  return ctx;
}
/** Salida de los efectos del mundo: suenan dentro de la sala (con su reverberación). */
export function out(): AudioNode { audio(); return mix?.sfx ?? master!; }
/** Salida de avisos e interfaz: secos, iguales en cualquier sala, y el ambiente se aparta mientras suenan. */
export function cueOut(): AudioNode { audio(); return mix?.cue ?? master!; }
/** Ambiente de la partida (ambience.ts). null hasta que el jugador da permiso de sonido (primer gesto) o sin audio. */
export function ambient(): AmbientSound | null {
  if (typeof AudioContext === "undefined") return null;
  if (!ctx && typeof navigator !== "undefined" && navigator.userActivation && !navigator.userActivation.hasBeenActive) return null; // (no crear el contexto antes de tiempo)
  try { audio(); return amb; } catch { return null; }
}
/** Sonido de los enemigos (foesound.ts). null en los mismos casos que el ambiente. */
export function foeSounds(): FoeSounds | null { return ambient() ? foe : null; }
/** Sonido de los efectos: explosiones, plasma, rayos, súper (fxsound.ts). null en los mismos casos que el ambiente. */
export function fxSounds(): FxSounds | null { return ambient() ? fxs : null; }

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
      o.connect(g); g.connect(cueOut()); o.start(at); o.stop(at + len + 0.02);
    });
    if (level >= 4) {
      const o = a.createOscillator(), g = a.createGain(); o.type = "sine";
      o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(1760, t + 0.9);
      g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      o.connect(g); g.connect(cueOut()); o.start(t); o.stop(t + 1.15);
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
      o.connect(g); g.connect(cueOut()); o.start(at); o.stop(at + len + 0.02);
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
      o.connect(g); g.connect(cueOut()); o.start(at); o.stop(at + len + 0.02);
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
      g.gain.value = 0.12; src.connect(f); f.connect(g); g.connect(cueOut()); src.start(t);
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
    let tail: AudioNode = cueOut();
    try {
      if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(cueOut()); tail = p; }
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