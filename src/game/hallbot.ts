// Asistente del hall: un holograma (02/12, 79/80) sobre un proyector junto a la sala de mando. Es un iris con párpados,
// pintado en un sombreador (sin luces nuevas): el ánimo se lee en cómo los cierra, en la pupila y en el color; aparece al acercarte (unos 6 m) o cuando
// habla y se desvanece al alejarte. Voz grabada en inglés nativo y calmada (Kokoro, `tools/voces/ia_hall.py`,
// `assets/sonidos/ia/`); si falta un audio, usa la síntesis del navegador. Subtítulo en el idioma del juego. Tiene humor propio y reacciona a lo que pasa:
//  - al entrar en el hall te saluda por tu nombre (Ajustes → Tu nombre);
//  - si le disparas se enfada: iris rojo, párpados en pico, interferencias y groserías (cuantos más tiros, peor);
//    con el tiempo se calma y te perdona (con retintín);
//  - al volver de una incursión (ganada o perdida), al subir de nivel, al acercarte, si lo ignoras mucho rato (se
//    aburre y se duerme) y al despertarle;
//  - y al contexto de tu progreso: pocos créditos al entrar al hall, súper desbloqueada, equipamiento recogido y
//    mobiliario del hall completo.
// Para que parezca vivo: respira (la cara sube y baja), parpadea a ritmo irregular (a veces doble), mueve los ojos a
// saltitos, te sigue con la mirada, ladea la cara y cambia de expresión poco a poco (las formas se interpolan); la voz
// cambia de tono y velocidad según el ánimo.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PropPart } from "./props/catalog";
import { B, C, range, T, W as Cable, X90 } from "./props/detail";
import { coverMeshes } from "./props/mesh";
import { getLang, t } from "../i18n";
import { lastRunEvent, lastRunModeKey, lastRunMood, lastRunSignature, sanitiseLastRun, type LastRunSummary } from "./hallreact";
export type { LastRunSummary };

export interface HallBotOpts {
  /** Dónde va la plataforma (en el suelo) y hacia dónde mira al empezar (ángulo Y). */ pos: THREE.Vector3; rotY: number;
  /** Nombre del jugador (ajustes) y volumen 0..1. */ name: () => string; volume: () => number; voice: () => boolean;
  /** Última partida terminada (★4): si devuelve un resumen, el asistente lo comenta al entrar
   *  al hall en vez del saludo (una sola vez por partida: se deduplica por huella). */
  lastRun?: () => LastRunSummary | null;
}
/** Estados de ánimo (cada uno es una cara). */
export type Mood = "happy" | "neutral" | "angry" | "furious" | "hurt" | "sad" | "surprised" | "sleepy" | "excited" | "smug" | "curious";
export type BotEvent = "raidWon" | "raidLost" | "levelUp" | "lowCredits" | "newSuper" | "newGadget" | "furnitureFull";

const W = 900, H = 160; // (lienzo del subtítulo)
/** Cuántas frases hay de cada tipo (claves bot.<tipo>.0 … N-1 en i18n). */
export const BOT_LINES = { idle: 14, shot: 8, rage: 6, forgive: 4, near: 5, bored: 4, wake: 3, raidWon: 3, raidLost: 3, levelUp: 3, lowCredits: 3, newSuper: 3, newGadget: 3, furnitureFull: 3, drone: 5, lastRunWon: 3, lastRunLost: 3 } as const;

/** Forma de la cara por ánimo: apertura de ojos, cejas (+ fruncidas, − de pena), sonrisa (−1..1), boca abierta, ojos felices (^ ^), color. */
interface Face { eye: number; brow: number; browY: number; smile: number; open: number; happyEyes: number; color: [number, number, number]; cheeks: number }
const FACES: Record<Mood, Face> = {
  happy: { eye: 1, brow: 0, browY: 0, smile: 1, open: 0, happyEyes: 0, color: [127, 230, 255], cheeks: 0.35 },
  neutral: { eye: 0.9, brow: 0, browY: 0, smile: 0.25, open: 0, happyEyes: 0, color: [127, 230, 255], cheeks: 0.1 },
  excited: { eye: 1, brow: -0.2, browY: 6, smile: 1, open: 0.6, happyEyes: 1, color: [140, 255, 200], cheeks: 0.55 },
  smug: { eye: 0.55, brow: 0.2, browY: 0, smile: 0.7, open: 0, happyEyes: 0, color: [150, 220, 255], cheeks: 0.25 },
  curious: { eye: 1.15, brow: -0.25, browY: 8, smile: 0.2, open: 0.15, happyEyes: 0, color: [150, 210, 255], cheeks: 0.1 },
  surprised: { eye: 1.35, brow: -0.1, browY: 14, smile: 0, open: 0.8, happyEyes: 0, color: [190, 230, 255], cheeks: 0 },
  sad: { eye: 0.75, brow: -0.7, browY: 2, smile: -0.7, open: 0, happyEyes: 0, color: [110, 150, 255], cheeks: 0 },
  hurt: { eye: 0.45, brow: -0.7, browY: 0, smile: -0.5, open: 0.35, happyEyes: 0, color: [255, 190, 120], cheeks: 0 },
  angry: { eye: 0.7, brow: 0.8, browY: -4, smile: -0.6, open: 0.2, happyEyes: 0, color: [255, 110, 80], cheeks: 0 },
  furious: { eye: 0.55, brow: 1, browY: -8, smile: -1, open: 0.7, happyEyes: 0, color: [255, 50, 40], cheeks: 0 },
  sleepy: { eye: 0.1, brow: -0.15, browY: -2, smile: 0.1, open: 0, happyEyes: 0, color: [90, 140, 200], cheeks: 0 },
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpAngle = (a: number, b: number, k: number) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; };

export class HallBot {
  readonly mesh: THREE.Group;
  /** Mallas a las que se puede disparar (la cara y la plataforma): llevan `userData.onShot`. */
  readonly hitMeshes: THREE.Mesh[] = [];
  /** Caja de la plataforma, para las colisiones del hall. */
  readonly collider: THREE.Box3;
  /** Cara proyectada (se orienta hacia el jugador), cono de luz y aparición 0..1. */
  private head: THREE.Group; private faceMat: THREE.ShaderMaterial; private coneMat: THREE.ShaderMaterial; private aroMat: THREE.MeshBasicMaterial; private subMat: THREE.MeshBasicMaterial; private aros: THREE.Mesh[] = []; private vis = 0; private rotulo = "";
  private u = { t: { value: 0 }, vis: { value: 0 }, col: { value: new THREE.Color() }, mira: { value: new THREE.Vector2() }, parpado: { value: new THREE.Vector4(1, 1, 0, 0) }, pupila: { value: 0.3 }, voz: { value: 0 }, roto: { value: 0 } };
  /** Voz grabada: duración de cada clave (indice.json) y el audio que suena. */
  private clips: Record<string, number> | null = null; private audio: HTMLAudioElement | null = null;
  private cv = document.createElement("canvas");
  private ctx = this.cv.getContext("2d")!;
  private tex: THREE.CanvasTexture;
  private time = 0; private drawT = 0; private blinkT = 2.5; private blink = 0; private doubleBlink = false;
  private talkT = 0; private sub = ""; private subT = 0;
  private idleT = 25; private lastLine: Record<string, number> = {}; private greetCd = 0; private wasIn = false; private lastRunSeen = "";
  private look = new THREE.Vector2(); private gaze = new THREE.Vector2(); private saccade = new THREE.Vector2(); private saccT = 1;
  /** Ánimo actual (con su duración), ánimo al que vuelve y cara interpolada. */
  private mood: Mood = "happy"; private moodT = 0; private base: Mood = "happy";
  private face: Face = { ...FACES.happy, color: [...FACES.happy.color] as [number, number, number] };
  /** Enfado acumulado por disparos (baja con el tiempo) y momento del último insulto. */
  private anger = 0; private lastInsult = -9; private shake = 0; private glitch = 0;
  /** Tiempo ignorándole en el hall (se aburre y se duerme) y si el jugador estaba cerca. */
  private ignored = 0; private asleep = false; private wasNear = false; private nearCd = 0;
  private tilt = 0; private tiltTo = 0; private tiltT = 3;
  private pending: { text: string; mood: Mood; key: string } | null = null;

  constructor(private o: HallBotOpts) {
    this.cv.width = W; this.cv.height = H;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Group();
    // Proyector: bancada redonda por anillos, tres garras con emisor, aletas y cable (piezas de props/detail.ts)
    const AZ = 0x7fd8f2, zocalo: PropPart[] = [C("rubber", 1.05, 0.04, 0, 0.02, 0, undefined, 1, 40), C("dark", 1.0, 0.13, 0, 0.1, 0, undefined, 0.95, 40), C("metal", 0.88, 0.05, 0, 0.185, 0, undefined, 1, 40), C("dark", 0.7, 0.05, 0, 0.215, 0, undefined, 0.9, 32), T("accent", 0.79, 0.012, 0, 0.214, 0, X90), T("steel", 0.42, 0.03, 0, 0.245, 0, X90), C("dark", 0.36, 0.05, 0, 0.245, 0, undefined, 1, 28), C("glow", 0.24, 0.03, 0, 0.262, 0, undefined, 1, 28), T("steel", 0.24, 0.018, 0, 0.275, 0, X90)];
    for (const i of range(24)) { const a = (i * Math.PI) / 12; zocalo.push(B(i % 8 === 4 ? "yellow" : "steel", 0.05, 0.075, 0.03, Math.sin(a) * 0.985, 0.1, Math.cos(a) * 0.985, [0, a, 0], 0)); }
    for (const i of range(3)) { const a = (i * Math.PI * 2) / 3 + Math.PI, q = Math.sin(a), k = Math.cos(a), P = (r: number, y: number): [number, number, number] => [q * r, y, k * r]; zocalo.push(B("dark", 0.2, 0.12, 0.24, q * 0.8, 0.25, k * 0.8, [0, a, 0], 0.02), Cable("steel", 0.032, P(0.84, 0.28), P(0.94, 0.5), P(0.9, 0.72), P(0.76, 0.86)), Cable("rubber", 0.012, P(0.78, 0.3), P(0.84, 0.52), P(0.82, 0.7), P(0.74, 0.8)), B("dark", 0.13, 0.1, 0.18, q * 0.73, 0.88, k * 0.73, [0, a, 0], 0.02), C("glow", 0.03, 0.02, q * 0.635, 0.885, k * 0.635, [Math.PI / 2, a, 0], 1, 12)); }
    const base = new THREE.Group(); for (const m of coverMeshes(zocalo, AZ)) base.add(m); g.add(base);
    // Haz del proyector (aditivo, se apaga hacia arriba)
    this.coneMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, col: this.u.col }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float k; uniform vec3 col; varying vec2 v; void main(){ gl_FragColor = vec4(col * k * pow(1.0 - v.y, 2.0), 1.0); }" });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.22, 1.5, 32, 1, true), this.coneMat); cone.position.y = 1.03; g.add(cone);
    // El iris: todo el dibujo va en el sombreador (párpados, fibras, pupila, onda de voz), y delante y detrás giran tres aros sueltos
    this.faceMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: "varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: OJO });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.faceMat); this.head = new THREE.Group(); this.head.position.y = 2.02; this.head.add(face); g.add(this.head);
    this.aroMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    for (const [r, w, tramos, z] of [[0.99, 0.022, [[0, 1.5], [2.1, 0.7], [3.4, 1.9]], -0.12], [1.06, 0.01, [[0.4, 2.4], [3.6, 2.2]], 0.1], [0.9, 0.012, [[0, 0.5], [1.05, 0.5], [2.1, 0.5], [3.15, 0.5], [4.2, 0.5], [5.25, 0.5]], 0.16]] as const) { const a = new THREE.Mesh(mergeGeometries(tramos.map(([x, l]) => new THREE.RingGeometry(r - w, r, Math.ceil(l * 14), 1, x, l)))!, this.aroMat); a.position.z = z; this.aros.push(a); this.head.add(a); }
    // Rótulo del subtítulo, en su propia banda bajo el iris (solo se redibuja al cambiar la frase)
    this.subMat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); const banda = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5 * H / W), this.subMat); banda.position.set(0, -0.98, 0.3); banda.renderOrder = 3; this.head.add(banda);
    base.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = m.receiveShadow = true; m.userData.onShot = () => this.shot(); this.hitMeshes.push(m as THREE.Mesh); } }); face.userData.onShot = () => this.shot(); this.hitMeshes.push(face);
    g.position.copy(o.pos); g.rotation.y = o.rotY; this.mesh = g;
    this.collider = new THREE.Box3(new THREE.Vector3(o.pos.x - 1.05, 0, o.pos.z - 1.05), new THREE.Vector3(o.pos.x + 1.05, 0.25, o.pos.z + 1.05));
    if (typeof fetch === "function") fetch("./sonidos/ia/indice.json").then((r) => (r.ok ? r.json() : null)).then((j) => { this.clips = j; }).catch(() => { /* sin voz grabada */ });
    this.draw();
  }

  // ---------- Reacciones ----------
  /** Le han disparado: se enfada (más con cada tiro) y suelta una grosería (no a cada bala: como mucho cada 1,3 s). */
  shot() {
    this.anger = Math.min(10, this.anger + 1); this.shake = 0.35; this.glitch = 0.25; this.ignored = 0;
    this.asleep = false;
    const furious = this.anger >= 5;
    if (this.time - this.lastInsult > 1.3) { this.lastInsult = this.time; this.line(furious ? "rage" : "shot", furious ? "furious" : "angry", true); }
    else this.setMood(furious ? "furious" : this.anger >= 2 ? "angry" : "hurt", 2);
  }
  /** Han disparado a un dron de mantenimiento: sale en su defensa (enfado leve). */
  defendDrone() {
    this.anger = Math.min(10, this.anger + 0.6);
    if (this.time - this.lastInsult > 2.5) { this.lastInsult = this.time; this.line("drone", "angry", true); }
  }
  /** Algo ha pasado (dentro o fuera del hall): lo comenta, como mucho una vez cada ~20 s (reutiliza el enfriamiento
   *  del saludo). Si ya estás en el hall lo dice en el momento; si no, la próxima vez que entres. */
  event(e: BotEvent) {
    if (this.greetCd > 70) return; // (el saludo/frase anterior deja el enfriamiento en 90 s: ~20 s de margen)
    const mood: Mood = e === "raidLost" ? "sad" : e === "lowCredits" ? "smug" : e === "newGadget" ? "curious" : "excited";
    const { text, key } = this.pick(e);
    if (this.wasIn) { this.say(text, mood, true, key); this.greetCd = 90; }
    else this.pending = { text, mood, key };
  }
  /** ¿Tiene algo pendiente de comentar al entrar al hall? */
  get hasPending() { return this.pending !== null; }

  /** Comenta la última partida con sus cifras (modo, bajas, créditos y récord), ★4. En el hall lo
   *  dice al momento; fuera, queda pendiente para la entrada. La misma partida no se comenta dos
   *  veces (huella), y la variante no se repite dos veces seguidas (lastLine en pick). */
  commentLastRun(raw: LastRunSummary | null, force = false): boolean {
    const r = sanitiseLastRun(raw); if (!r) return false;
    const sig = lastRunSignature(r); if (sig === this.lastRunSeen) return false;
    this.lastRunSeen = sig;
    const kind = lastRunEvent(r), mood = lastRunMood(r);
    const mk = lastRunModeKey(r.mode);
    const { text, key } = this.pick(kind, {
      mode: mk ? t(mk) : r.mode, kills: r.kills, cr: r.credits,
      rec: r.recordBroken ? t("bot.lastRunRecord") : "",
    });
    if (this.wasIn || force) { this.say(text, mood, true, key); this.greetCd = 90; }
    else this.pending = { text, mood, key };
    return true;
  }

  /** Cada fotograma: `inHall` = el jugador está en el hall; `player` y `camDir` (dirección de la cámara) para mirarle. */
  update(dt: number, inHall: boolean, player: THREE.Vector3, camDir?: THREE.Vector3) {
    this.time += dt; this.greetCd = Math.max(0, this.greetCd - dt); this.nearCd = Math.max(0, this.nearCd - dt);
    this.shake = Math.max(0, this.shake - dt); this.glitch = Math.max(0, this.glitch - dt);
    // El enfado se pasa poco a poco; al calmarse del todo, te perdona (con retintín)
    if (this.anger > 0) { const was = this.anger; this.anger = Math.max(0, this.anger - dt * 0.3); if (was > 0 && this.anger === 0) this.line("forgive", "smug"); }
    if (inHall && !this.wasIn) {
      this.ignored = 0;
      const lr = this.o.lastRun ? this.o.lastRun() : null;
      if (lr && this.commentLastRun(lr, true)) { this.pending = null; this.greetCd = 90; }
      else if (this.pending) { this.say(this.pending.text, this.pending.mood, true, this.pending.key); this.pending = null; this.greetCd = 90; }
      else if (this.greetCd <= 0) { this.greet(); this.greetCd = 90; }
      this.idleT = 35 + Math.random() * 25;
    }
    this.wasIn = inHall;
    const head = this.head.getWorldPosition(new THREE.Vector3()), d = Math.hypot(player.x - head.x, player.z - head.z);
    // ¿Le está mirando el jugador? (cámara apuntando a la pantalla)
    const toBot = new THREE.Vector3(head.x - player.x, head.y - player.y - 1.6, head.z - player.z).normalize();
    const watched = inHall && !!camDir && camDir.dot(toBot) > 0.95 && d < 22;
    if (inHall) {
      this.ignored = Math.max(0, this.ignored + (watched || d < 5 ? -dt * 4 : dt));
      // Se duerme si lo ignoras mucho rato; se despierta sobresaltado si te acercas o le miras
      if (!this.asleep && this.ignored > 70 && this.anger === 0 && this.talkT <= 0) { this.asleep = true; this.line("bored", "sleepy"); }
      else if (this.asleep && this.talkT <= 0 && (d < 6 || watched)) { this.asleep = false; this.ignored = 0; this.line("wake", "surprised"); }
      // Te acercas: curiosidad (no siempre habla)
      const near = d < 5;
      if (near && !this.wasNear && this.nearCd <= 0 && this.anger < 1 && !this.asleep && this.talkT <= 0) { this.nearCd = 40; if (Math.random() < 0.6) this.line("near", "curious"); else this.setMood("curious", 3); }
      this.wasNear = near;
      if (!this.asleep && this.anger < 1 && this.talkT <= 0 && (this.idleT -= dt) <= 0) { this.line("idle", Math.random() < 0.3 ? "smug" : "happy"); this.idleT = 45 + Math.random() * 40; }
    }
    this.base = this.asleep ? "sleepy" : this.anger > 3 ? "angry" : this.anger > 0.5 ? "neutral" : "happy";
    if ((this.moodT -= dt) <= 0) this.mood = this.base;
    // Parpadeo irregular (a veces doble); dormido no parpadea
    if ((this.blinkT -= dt) <= 0 && !this.asleep) { this.blink = 0.14; this.blinkT = this.doubleBlink ? 0.22 : 1.6 + Math.random() * 4; this.doubleBlink = !this.doubleBlink && Math.random() < 0.2; }
    this.blink = Math.max(0, this.blink - dt);
    // Mirada: hacia el jugador, con saltitos de vez en cuando; enfadado te clava la vista
    // El holograma gira hacia el jugador (solo en Y); los ojos siguen la altura
    const yaw = Math.atan2(player.x - head.x, player.z - head.z) - this.mesh.rotation.y;
    this.head.rotation.y = lerpAngle(this.head.rotation.y, yaw, Math.min(1, dt * 4));
    const local = this.head.worldToLocal(player.clone().setY(player.y + 1.6));
    this.look.set(THREE.MathUtils.clamp(local.x / 7, -1, 1), THREE.MathUtils.clamp(local.y / 5, -1, 1));
    // Aparece cerca, al hablar o enfadado; se desvanece al alejarte (con parpadeo de proyector al encender)
    const want = inHall && (d < 6 || this.talkT > 0 || this.anger > 0.5) ? 1 : 0;
    this.vis = THREE.MathUtils.clamp(this.vis + (want ? dt * 1.8 : -dt * 1.2), 0, 1);
    const flick = this.vis < 1 && want ? (Math.random() < 0.3 ? 0.25 : 1) : 1, hum = 0.88 + Math.sin(this.time * 31) * 0.04 + (this.glitch > 0 ? Math.random() * 0.3 : 0);
    this.u.vis.value = this.vis * flick * hum; this.coneMat.uniforms.k.value = 0.2 * this.vis * flick; this.aroMat.opacity = 0.75 * this.vis * flick; this.aros.forEach((a, i) => { a.rotation.z += dt * [0.22, -0.13, 0.4][i] * (1 + this.anger * 0.5 + (this.talkT > 0 ? 1 : 0)); a.rotation.y = Math.sin(this.time * 0.5 + i) * 0.12; });
    this.head.visible = this.vis > 0.01; this.head.scale.set(1, Math.max(0.02, this.vis), 1);
    if ((this.saccT -= dt) <= 0) { this.saccT = 0.6 + Math.random() * 2.2; this.saccade.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3); if (this.anger > 1) this.saccade.multiplyScalar(0.1); }
    const tgt = inHall ? this.look.clone().add(this.saccade) : this.saccade.clone().multiplyScalar(2);
    this.gaze.lerp(tgt, Math.min(1, dt * 12));
    // Ladeo de la cara de vez en cuando (más con curiosidad)
    if ((this.tiltT -= dt) <= 0) { this.tiltT = 2 + Math.random() * 4; this.tiltTo = (Math.random() - 0.5) * (this.mood === "curious" ? 0.35 : 0.14); }
    this.tilt = lerp(this.tilt, this.tiltTo, Math.min(1, dt * 3));
    // La cara se transforma hacia la del ánimo actual
    const f = FACES[this.mood], k = Math.min(1, dt * 6);
    for (const key of ["eye", "brow", "browY", "smile", "open", "happyEyes", "cheeks"] as const) this.face[key] = lerp(this.face[key], f[key], k);
    for (let i = 0; i < 3; i++) this.face.color[i] = lerp(this.face.color[i], f.color[i], k);
    this.talkT = Math.max(0, this.talkT - dt); this.subT = Math.max(0, this.subT - dt);
    // (02/12: el lienzo solo se redibuja y sube a GPU dentro del hall, como máximo a 15 Hz)
    this.drawT += dt;
    if (!inHall) this.drawT = 1 / 15;
    else if (this.drawT >= 1 / 15) { this.drawT %= 1 / 15; this.draw(); }
  }

  /** Saludo con tu nombre (o uno genérico si no hay nombre). */
  greet() {
    const n = this.o.name().trim(), k = Math.floor(Math.random() * 3);
    this.say(n ? t(`bot.hello.${k}`, { n }) : t(`bot.helloAnon.${k}`), "happy", true, n ? `bot.hello.${k}` : `bot.helloAnon.${k}`);
  }
  private pick(kind: keyof typeof BOT_LINES, params: Record<string, string | number> = {}) {
    const n = BOT_LINES[kind]; let k = Math.floor(Math.random() * n); if (n > 1 && k === this.lastLine[kind]) k = (k + 1) % n; this.lastLine[kind] = k;
    const key = `bot.${kind}.${k}`;
    return { text: t(key, { n: this.o.name().trim() || t("bot.friend"), ...params }), key };
  }
  private line(kind: keyof typeof BOT_LINES, mood: Mood, interrupt = false) { const p = this.pick(kind); this.say(p.text, mood, interrupt, p.key); }
  private setMood(m: Mood, sec: number) { this.mood = m; this.moodT = sec; }

  /** Dice una frase: voz (si hay y está activada) + subtítulo; la boca se mueve mientras habla. */
  say(text: string, mood: Mood = "happy", interrupt = true, key?: string) {
    if (!interrupt && this.talkT > 0) return;
    this.sub = text; const est = 0.9 + text.length * 0.06; this.talkT = est; this.subT = est + 2.5;
    this.setMood(mood, est + 1.5);
    if (!this.o.voice()) return;
    // Voz grabada (inglés, calmada); la boca se mueve lo que dura el audio
    const dur = key && this.clips ? this.clips[key] : undefined;
    if (dur !== undefined && typeof Audio !== "undefined") {
      try {
        this.hush(false);
        const a = new Audio(`./sonidos/ia/${key}.ogg`); a.volume = Math.max(0, Math.min(1, this.o.volume()));
        this.talkT = dur; this.subT = dur + 2.5; a.onended = () => { if (this.audio === a) { this.talkT = 0; this.subT = 2; } };
        this.audio = a; void a.play().catch(() => { /* sin permiso de audio todavía */ });
        return;
      } catch { /* sigue con la síntesis */ }
    }
    const ss = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!ss) return;
    try {
      ss.cancel();
      const u = new SpeechSynthesisUtterance(text), lang = getLang() === "es" ? "es-ES" : "en-US";
      u.lang = lang; u.volume = Math.max(0, Math.min(1, this.o.volume()));
      // La voz cambia con el ánimo: enfadado más grave y rápido; triste, lento; dormido, muy lento
      const angry = mood === "angry" || mood === "furious";
      u.pitch = angry ? 0.85 : mood === "sad" ? 1.05 : mood === "excited" ? 1.6 : mood === "sleepy" ? 0.9 : 1.35;
      u.rate = angry ? 1.2 : mood === "sad" ? 0.9 : mood === "sleepy" ? 0.8 : mood === "excited" ? 1.12 : 1.04;
      const v = ss.getVoices().find((x) => x.lang === lang) ?? ss.getVoices().find((x) => x.lang.startsWith(lang.slice(0, 2)));
      if (v) u.voice = v;
      u.onend = () => { this.talkT = 0; this.subT = 2; };
      ss.speak(u);
    } catch { /* sin voz: queda el subtítulo */ }
  }
  /** Calla. */
  hush(reset = true) {
    try { window.speechSynthesis?.cancel(); } catch { /* */ }
    if (this.audio) { this.audio.pause(); this.audio = null; }
    if (reset) this.talkT = 0;
  }

  // ---------- Dibujo ----------
  /** Pasa el ánimo al iris: los párpados se cierran con el sueño y el enfado (en pico hacia dentro), se arquean con la pena y suben desde abajo al sonreír. */
  private draw() {
    const f = this.face, u = this.u, habla = this.talkT > 0;
    u.t.value = this.time; u.col.value.setRGB(f.color[0] / 255, f.color[1] / 255, f.color[2] / 255, THREE.SRGBColorSpace); u.mira.value.copy(this.gaze); u.roto.value = Math.max(this.glitch * 3, this.mood === "furious" ? 0.35 : 0);
    const cierra = this.blink > 0 ? 0.04 : 1, alto = Math.min(1.15, f.eye) * cierra; u.parpado.value.set(alto * (1 - Math.max(0, f.brow) * 0.3), Math.max(0.05, (1 - Math.max(0, f.smile) * 0.28 - f.happyEyes * 0.75) * alto), f.brow, this.tilt + (this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0));
    u.pupila.value = 0.27 + f.open * 0.12 + (this.mood === "curious" ? 0.07 : 0) - Math.max(0, f.brow) * 0.09 + Math.sin(this.time * 1.6) * 0.008; u.voz.value = habla ? 0.35 + Math.abs(Math.sin(this.time * 17)) * 0.45 + Math.abs(Math.sin(this.time * 7.3)) * 0.2 : 0; this.aroMat.color.copy(u.col.value);
    const s = this.subT > 0 ? this.sub : ""; this.subMat.opacity = s ? this.vis : 0; if (!s || s === this.rotulo) return; this.rotulo = s;
    const c = this.ctx; c.clearRect(0, 0, W, H); c.font = "600 34px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; const l = wrap(c, s, W - 70).slice(0, 3), a = Math.min(W - 8, Math.max(...l.map((q) => c.measureText(q).width)) + 56), h = l.length * 44 + 24, y0 = (H - h) / 2, x0 = (W - a) / 2;
    c.fillStyle = "rgba(4,12,17,.8)"; c.beginPath(); c.roundRect(x0, y0, a, h, 6); c.fill(); const col = this.anger > 0.5 ? "#ff7a66" : "#7fd8f2"; c.fillStyle = col; c.fillRect(x0, y0, 5, h); c.fillRect(x0 + a - 5, y0, 5, h); c.fillStyle = "#f1f8fb"; l.forEach((q, i) => c.fillText(q, W / 2, y0 + 12 + 44 * (i + 0.5))); this.tex.needsUpdate = true;
  }
}

/** Iris holográfico. `parpado` = apertura de arriba, de abajo, ceño (+ enfado, − pena) y ladeo. */
const OJO = /* glsl */`
  uniform float t, vis, pupila, voz, roto; uniform vec3 col; uniform vec2 mira; uniform vec4 parpado; varying vec2 v;
  float azar(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  float ruido(float x) { float i = floor(x), f = fract(x); return mix(azar(i), azar(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  float raya(float d, float w) { float a = fwidth(d) + 0.0015; return 1.0 - smoothstep(w, w + a, abs(d)); }
  void main() {
    vec2 p = v; float fr = floor(p.y * 26.0), g = step(0.72, azar(fr + floor(t * 24.0))) * roto; p.x += g * (azar(fr * 3.1 + floor(t * 24.0)) - 0.5) * 0.35;
    float cz = cos(parpado.w), sz = sin(parpado.w); p = mat2(cz, sz, -sz, cz) * p; float r = length(p), a = atan(p.y, p.x);
    vec3 luz = vec3(0.0); float alfa = 0.0; vec3 claro = mix(col, vec3(1.0), 0.55);
    // globo: disco oscuro con volumen y malla de meridianos
    float globo = 1.0 - smoothstep(0.735, 0.745, r); vec2 q = p / 0.74; float z = sqrt(max(0.0, 1.0 - dot(q, q)));
    alfa = max(alfa, globo * 0.78); luz += col * globo * (0.035 + pow(1.0 - z, 3.0) * 0.5);
    // almendra de los párpados
    float x = p.x / 0.74, forma = sqrt(max(0.0, 1.0 - x * x)), dentro = 1.0 - abs(x);
    float ar = 0.60 * parpado.x * forma - max(0.0, parpado.z) * 0.2 * dentro + max(0.0, -parpado.z) * 0.16 * (dentro - 0.45), ab = -0.60 * parpado.y * forma;
    float abre = smoothstep(ar + 0.004, ar - 0.004, p.y) * smoothstep(ab - 0.004, ab + 0.004, p.y) * globo;
    // iris, un poco hundido (se mueve más que la pupila al mirar)
    vec2 o = p - vec2(mira.x * 0.2, mira.y * 0.14); float ri = length(o), ai = atan(o.y, o.x), R = 0.42;
    float iris = 1.0 - smoothstep(R - 0.006, R, ri), rad = clamp((ri - pupila * 0.62) / (R - pupila * 0.62), 0.0, 1.0);
    float fibra = ruido(ai * 26.0 + ruido(ri * 22.0) * 2.0 + 90.0) * 0.6 + ruido(ai * 61.0 + 300.0) * 0.4;
    vec3 ci = col * (0.22 + 0.95 * pow(fibra, 1.6) * (0.35 + 0.65 * sin(rad * 3.1416))) + claro * exp(-rad * 9.0) * 0.55;
    ci += claro * raya(ri - R + 0.012, 0.006) + col * raya(ri - R * 0.8, 0.002) * step(0.5, fract(ai * 15.9155 + t * 0.4));
    float pup = 1.0 - smoothstep(pupila * 0.62 - 0.006, pupila * 0.62, ri); ci = mix(ci, vec3(0.004, 0.012, 0.016), pup); ci += claro * pup * raya(ri - pupila * 0.3, 0.004) * 0.7 + claro * pup * (1.0 - smoothstep(0.012, 0.02, ri));
    luz = mix(luz, ci, iris * abre); luz += col * 0.1 * (1.0 - iris) * abre; alfa = max(alfa, iris * abre * 0.95);
    luz += vec3(1.0) * abre * (1.0 - smoothstep(0.03, 0.05, length((o - vec2(-0.13, 0.15)) * vec2(1.0, 1.35)))) * 0.85; // brillo del cristal
    // párpados: lamas de obturador y canto encendido
    float tapa = globo * (1.0 - abre); luz += col * tapa * (0.07 + 0.16 * step(0.86, fract(p.y * 17.0 + (p.y > 0.0 ? -ar : -ab) * 17.0))); alfa = max(alfa, tapa * 0.86);
    luz += claro * globo * max(raya(p.y - ar, 0.007), raya(p.y - ab, 0.004) * 0.7) * step(abs(x), 0.97);
    // aro exterior: borde, graduación y onda de voz
    luz += claro * raya(r - 0.745, 0.006); alfa = max(alfa, raya(r - 0.745, 0.006));
    float gr = fract(a * 11.4592), lar = mod(floor(a * 11.4592), 6.0) < 0.5 ? 0.05 : 0.022, tic = step(0.42, gr) * step(gr, 0.58) * step(0.775, r) * step(r, 0.775 + lar); luz += col * tic * 0.8; alfa = max(alfa, tic * 0.8);
    float onda = voz * (0.25 + 0.75 * ruido(floor(a * 15.2789) * 1.7 + floor(t * 22.0) * 7.0)) * 0.13, bar = step(0.3, fract(a * 15.2789)) * step(0.835, r) * step(r, 0.838 + onda); luz += claro * bar; alfa = max(alfa, bar * 0.9);
    // resplandor, barrido y salida
    float halo = exp(-abs(r - 0.75) * 9.0) * 0.16; luz += col * halo; alfa = max(alfa, halo);
    luz *= 0.9 + 0.1 * sin(v.y * 330.0 + t * 7.0); luz *= 1.0 + 0.35 * smoothstep(0.05, 0.0, abs(fract(t * 0.13) * 2.6 - 1.3 - v.y)); gl_FragColor = vec4(luz * 1.15, alfa * vis);
    #include <colorspace_fragment>
  }`;

function wrap(c: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let cur = "";
  for (const w of text.split(" ")) { const s = cur ? `${cur} ${w}` : w; if (c.measureText(s).width > max && cur) { out.push(cur); cur = w; } else cur = s; }
  if (cur) out.push(cur); return out;
}
