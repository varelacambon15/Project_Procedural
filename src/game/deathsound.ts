// Sonido de la muerte, generado por código: golpe grave, crepitar que sube mientras la mano se deshace y apagón.
import { audio, loadSamples, out, playSample, sample, soundManifest } from "./audio";
import { DISSOLVE_END, DISSOLVE_START } from "./deathtimeline";

function noise(ctx: AudioContext, secs: number, grain: boolean): AudioBuffer {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * secs), ctx.sampleRate), d = b.getChannelData(0);
  let env = 0;
  for (let i = 0; i < d.length; i++) {
    if (!grain) { d[i] = Math.random() * 2 - 1; continue; }
    // granos sueltos (cada vez más densos): suena a materia que se rompe en píxeles, no a soplido
    const k = i / d.length;
    if (Math.random() < (40 + 420 * k) / ctx.sampleRate) env = 0.5 + Math.random() * 0.5;
    d[i] = (Math.random() * 2 - 1) * env; env *= 0.992;
  }
  return b;
}

export function playDeathSound(): void {
  const ctx = audio(), t0 = ctx.currentTime + 0.01;
  const bus = ctx.createDynamicsCompressor();
  bus.threshold.value = -16; bus.ratio.value = 5; bus.attack.value = 0.002; bus.release.value = 0.18;
  bus.connect(out());
  const gain = (peak: number, at: number, attack: number, decay: number) => {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(bus); return g;
  };
  const tone = (type: OscillatorType, from: number, to: number, at: number, dur: number, to_: AudioNode) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur);
    o.connect(to_); o.start(at); o.stop(at + dur + 0.05);
  };
  const burst = (buf: AudioBuffer, at: number, type: BiquadFilterType, from: number, to: number, dur: number, q: number, dest: AudioNode) => {
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
    s.connect(f); f.connect(dest); s.start(at); s.stop(at + dur);
  };
  // 1) golpe: cuerpo grave + chasquido
  tone("sine", 165, 36, t0, 0.45, gain(1, t0, 0.004, 0.55));
  tone("triangle", 320, 60, t0, 0.14, gain(0.5, t0, 0.002, 0.14));
  burst(noise(ctx, 0.2, false), t0, "lowpass", 2600, 250, 0.18, 0.7, gain(0.7, t0, 0.002, 0.17));
  // cuerpo: sonidos reales del juego ralentizados por debajo (explosión grave en el golpe, escombros al deshacerse)
  const layer = (kind: string, rate: number, level: number, at: number) => {
    const files = soundManifest?.efectos[kind] ?? [];
    if (!files.length) return;
    const file = files[Math.floor(Math.random() * files.length)];
    void loadSamples([file]).then(() => { playSample(sample(file), level, rate, at); });
  };
  layer("explosion_grave", 0.55, 0.45, t0);
  layer("escombros", 0.7, 0.3, t0 + DISSOLVE_START);
  // 2) desintegración: crepitar que barre hacia agudos y un brillo que cae
  const a = t0 + DISSOLVE_START, len = DISSOLVE_END - DISSOLVE_START;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.75, a + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, a + len); g.connect(bus);
  burst(noise(ctx, len, true), a, "bandpass", 900, 5200, len, 1.4, g);
  tone("sine", 990, 240, a, len, gain(0.09, a, 0.25, len - 0.3));
  tone("sine", 1004, 232, a, len, gain(0.09, a, 0.25, len - 0.3));
  // 3) apagón final
  const e = t0 + DISSOLVE_END - 0.05, lp = ctx.createBiquadFilter(); lp.type = "lowpass";
  lp.frequency.setValueAtTime(1400, e); lp.frequency.exponentialRampToValueAtTime(90, e + 0.6); lp.connect(gain(0.45, e, 0.01, 0.65));
  tone("sawtooth", 230, 32, e, 0.65, lp);
  tone("sine", 95, 28, e, 0.6, gain(0.9, e, 0.005, 0.65));
}
