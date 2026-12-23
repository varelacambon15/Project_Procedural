// Canales de sonido de los enemigos: un número FIJO de cadenas (filtro → tono → volumen → posición) que se crean una vez
// y se reutilizan; por cada sonido solo nace y muere su fuente. Así no hay fugas de nodos aunque haya 50 enemigos.

export interface Place { /** Dirección unitaria en el espacio del oyente. */ dir: { x: number; y: number; z: number }; /** Volumen final. */ level: number; /** Corte de agudos (Hz) y tono de detrás/arriba (dB). */ cut: number; shelf: number }
interface Strip { lp: BiquadFilterNode; sh: BiquadFilterNode; g: GainNode; pan: StereoPannerNode; x: number; bus: AudioNode | null; src: AudioBufferSourceNode | null; level: number; cut: number; shelf: number }

/** Izquierda-derecha (−1..1) de una dirección: el mismo reparto que un PannerNode «equalpower», que automatizado cuesta cinco veces más. */
export const panOf = (dir: { x: number }) => (Math.asin(Math.max(-1, Math.min(1, dir.x))) * 2) / Math.PI;

export class Strips {
  private s: Strip[] = []; /** Fuentes vivas (sonando o apagándose). */ sources = 0;
  constructor(private a: BaseAudioContext, n: number) {
    for (let i = 0; i < n; i++) {
      const lp = a.createBiquadFilter(), sh = a.createBiquadFilter(), g = a.createGain(), pan = a.createStereoPanner();
      lp.type = "lowpass"; lp.Q.value = 0.5; sh.type = "highshelf"; sh.frequency.value = 2800; g.gain.value = 0;
      // (distancia, detrás y arriba los calcula foespace.ts: el panorámico solo reparte izquierda y derecha)
      lp.connect(sh); sh.connect(g); g.connect(pan); this.s.push({ lp, sh, g, pan, bus: null, src: null, x: 0, level: 0, cut: 0, shelf: 0 });
    }
  }
  /** Nodos fijos creados. */ get nodes() { return this.s.length * 4; }
  get time() { return this.a.currentTime; }
  start(i: number, buf: AudioBuffer, bus: AudioNode, p: Place, o: { rate?: number; loop?: boolean; offset?: number; fade?: number; done: () => void }) {
    const s = this.s[i], a = this.a, t = a.currentTime, src = a.createBufferSource();
    if (s.src) { s.src.onended = null; try { s.src.stop(); } catch { /* ya parada */ } this.drop(s.src); s.src = null; } // (no debería: el canal se pide libre)
    if (s.bus !== bus) { if (s.bus) s.pan.disconnect(); s.pan.connect(bus); s.bus = bus; }
    const jump = (q: AudioParam, v: number) => { q.cancelScheduledValues(0); q.setValueAtTime(v, t); };
    const x = panOf(p.dir); s.lp.frequency.value = p.cut; s.sh.gain.value = p.shelf; jump(s.pan.pan, x);
    if (o.fade) { jump(s.g.gain, 0); s.g.gain.setTargetAtTime(p.level, t, o.fade / 3); } else jump(s.g.gain, p.level);
    s.x = x; s.level = p.level; s.cut = p.cut; s.shelf = p.shelf;
    src.buffer = buf; src.loop = !!o.loop; src.playbackRate.value = o.rate ?? 1; src.connect(s.lp); s.src = src; this.sources++;
    src.onended = () => { this.drop(src); if (s.src === src) s.src = null; o.done(); };
    src.start(t, o.offset ?? 0);
  }
  private drop(src: AudioBufferSourceNode) { src.disconnect(); this.sources--; }
  /** Mueve y acomoda un canal en marcha (suave, sin saltos). Los filtros van por valor directo, a pasos: automatizarlos doblaba el coste. */
  place(i: number, p: Place, tau = 0.045) {
    const s = this.s[i], t = this.a.currentTime, go = (q: AudioParam, v: number) => { q.cancelScheduledValues(t); q.setTargetAtTime(v, t, tau); };
    const x = panOf(p.dir); if (Math.abs(x - s.x) > 0.004) { go(s.pan.pan, x); s.x = x; }
    if (Math.abs(p.level - s.level) > s.level * 0.01) { go(s.g.gain, p.level); s.level = p.level; }
    if (Math.abs(p.cut - s.cut) > s.cut * 0.02) { s.cut *= (p.cut / s.cut) ** 0.4; s.lp.frequency.value = s.cut; }
    if (Math.abs(p.shelf - s.shelf) > 0.1) { s.shelf += (p.shelf - s.shelf) * 0.4; s.sh.gain.value = s.shelf; }
  }
  rate(i: number, r: number) { const s = this.s[i]; if (s.src) s.src.playbackRate.setValueAtTime(r, this.a.currentTime); }
  /** Apaga un canal con un fundido corto y para su fuente. */
  cut(i: number, fade: number) {
    const s = this.s[i], t = this.a.currentTime; s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0, t, fade / 6); s.level = 0;
    if (s.src) try { s.src.stop(t + fade * 0.95); } catch { /* ya parada */ }
  }
}
