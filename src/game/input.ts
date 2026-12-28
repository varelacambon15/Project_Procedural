// Capa de entrada abstracta: el juego pregunta por acciones, no por teclas. Teclado/ratón, mando y táctil a la vez.
import { LookStick, radialStick } from "./aimassist";
import { TouchControls } from "./touch";

/** Ⓧ del mando: lo que hay que mantener para usar o recoger (pulsar y soltar antes, recarga). */
const USE_HOLD = 0.18;
export interface Frame {
  moveX: number; moveZ: number;          // -1..1 (Z positivo = adelante)
  lookX: number; lookY: number;          // radianes a girar este fotograma
  fire: boolean; aim: boolean;           // mantenidos
  /** Equipamiento (LB / X). */ gadget?: boolean;
  /** Botón de granada mantenido (onda continua, explosivo remoto). */ grenadeHeld?: boolean;
  /** Botón de equipamiento mantenido (gancho: quedar colgado, 03/12). */ gadgetHeld?: boolean;
  jump: boolean; reload: boolean; interact: boolean; swap: boolean; inventory: boolean; pause: boolean; // pulsados este fotograma
  sprint: boolean;
  /** Agacharse (mantenido); agacharse corriendo = deslizarse. */
  crouch: boolean;
  slot1: boolean; slot2: boolean; inspect: boolean;
  /** Lanzar granada (G / RB / botón táctil). */ grenade: boolean;
  /** Invocar el súper (V / LB / botón táctil). */ super: boolean;
  /** Golpe con el arma (Z / R3). */ kick?: boolean;
  /** Correr se acaba de pulsar (teclado, L3 o táctil). */ sprintTap?: boolean;
  /** Parte de `lookX`/`lookY` que viene del stick o del dedo (la que frena la ayuda) y cuánto se empuja (0..1). */ stickX?: number; stickY?: number; stickN?: number;
  /** Encender/apagar linterna y láser del arma (T / cruceta arriba). */ light?: boolean;
  /** Abrir o cerrar el mapa grande (M / cruceta derecha / botón táctil). */ map?: boolean;
  device: "kbm" | "pad";
  /** Botón Ⓧ del mando, como en Call of Duty: mantenido = recoger/usar lo que hay cerca. */
  holdUse?: boolean;
  /** El botón de usar está pulsado ahora mismo (teclado o mando): recoger (pulsar) o equipar (mantener) del suelo. */ useHeld?: boolean;
  /** Tecla numérica 1–9 pulsada este fotograma (elección rápida del modo colocación). */ digit?: number;
}

/** Valor de un eje del mando tras quitar la zona muerta `dz` (lo que queda se reparte de 0 a 1) y con su curva. */
export const stick = (v: number, curve: number, dz: number) => { const a = Math.abs(v); if (a < dz || !a) return 0; return Math.sign(v) * Math.pow((a - dz) / (1 - dz), curve); };

/** Acciones del teclado y su tecla por defecto (el ratón dispara y apunta). */
export const DEFAULT_BINDS: Record<string, string> = {
  forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", jump: "Space", sprint: "ShiftLeft", crouch: "KeyC",
  reload: "KeyR", use: "KeyE", kick: "KeyZ", swap: "KeyQ", slot1: "Digit1", slot2: "Digit2", inspect: "KeyF", grenade: "KeyG", gadget: "KeyX", super: "KeyV", light: "KeyT", inventory: "KeyI", map: "KeyM",
};
export const BIND_ORDER = Object.keys(DEFAULT_BINDS);
/** Botones del mando por acción (índices del mando estándar). Por defecto, al estilo Call of Duty. */
export const DEFAULT_PAD: Record<string, number> = { fire: 7, aim: 6, jump: 0, useReload: 2, crouch: 1, swap: 3, grenade: 5, gadget: 4, sprint: 10, kick: 11, light: 12, inspect: 13, map: 15 };
export const PAD_ORDER = Object.keys(DEFAULT_PAD);
/** Nombre de un botón del mando estándar. */
export const PAD_NAMES = ["Ⓐ", "Ⓑ", "Ⓧ", "Ⓨ", "LB", "RB", "LT", "RT", "View", "Start", "L3", "R3", "✚↑", "✚↓", "✚←", "✚→"];

export class Input {
  /** Ventana de LB/RB (para detectar los dos a la vez) y bloqueo hasta soltarlos tras un súper. */ private bumpT = -1; private bumpWhich: "gadget" | "grenade" = "grenade"; private bumpLock = false;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private mouse = { dx: 0, dy: 0, left: false, right: false, wheel: 0 };
  private padPrev: boolean[] = [];
  device: "kbm" | "pad" = "kbm";
  sensitivity = 0.0022;
  /** Zona muerta de cada stick (ajustes): izquierdo, moverse; derecho, mirar. */ deadL = 0.16; deadR = 0.16;
  /** Modos de alternar (pulsar para activar/desactivar) e inversión del eje vertical (ajustes). */
  toggles = { sprint: false, aim: false, crouch: false }; invertY = false;
  private held = { sprint: false, aim: false, crouch: false }; private on = { sprint: false, aim: false, crouch: false };
  /** Teclas por acción (se pueden cambiar en Controles). */
  binds: Record<string, string> = { ...DEFAULT_BINDS };
  /** Acción a la espera de tecla nueva (menú de controles). */
  private capture: ((code: string) => void) | null = null;
  captureKey(f: (code: string) => void) { this.capture = f; }
  /** Botones del mando por acción y captura de un botón nuevo (menú de controles). */
  padBinds: Record<string, number> = { ...DEFAULT_PAD };
  private padCapture: ((btn: number) => void) | null = null;
  /** Ⓧ: tiempo mantenido (pulsar y soltar = recargar; mantener 0,35 s = recoger/usar) y progreso para el aviso (0..1). */
  private useT = -1; private useDone = false; useHold = 0;
  capturePad(f: (btn: number) => void) { this.padCapture = f; }
  padSensitivity = 3.2;
  /** Stick de mirar: zona muerta redonda, curva y aceleración a fondo; `turbo` 0..1 la permite (nada al apuntar ni con un enemigo bajo la mira). */
  private readonly look = new LookStick(); turbo = 1;
  /** Si el jugador está corriendo de verdad (lo pone el juego): L3 con la carrera cortada vuelve a correr, no la apaga. */ running = true;
  /** L3: un toque deja la carrera puesta hasta soltar el stick; mantenido, corre mientras se mantiene. */
  private runLatch = false; private runHeld = 0; private runIdle = 0;
  dropRun() { this.runLatch = false; this.on.sprint = false; }
  /** Controles táctiles (se activan al primer toque). */
  readonly touch = new TouchControls();
  /** Radianes por píxel arrastrado en la pantalla táctil (se multiplica por la sensibilidad del ajuste). */
  touchSensitivity = 0.0052;

  constructor(private canvas: HTMLCanvasElement) {
    this.touch.onTouch = () => { this.device = "kbm"; };
    addEventListener("keydown", (e) => {
      // Esc cancela la captura (de tecla o de botón de mando) y no hace nada más. Este oyente se registra antes que el
      // del menú (main.ts), así que se corta la propagación inmediata: sin eso, el mismo Esc cerraría Controles y se
      // volvería al menú principal. En el mando, sin desarmar la captura, el siguiente botón se reasignaba en silencio.
      if (e.code === "Escape" && this.padCapture) { e.preventDefault(); e.stopImmediatePropagation(); const f = this.padCapture; this.padCapture = null; f(-1); return; }
      if (this.capture) {
        // La reasignación se come TODA la tecla en el origen, como ya hacía Escape: si el evento sigue,
        // el menú de Controles navega con las flechas/Enter y Retroceso lo cierra mientras asignas.
        e.preventDefault(); e.stopImmediatePropagation();
        const f = this.capture; this.capture = null;
        if (e.code !== "Escape") f(e.code); else f(""); // (Esc sigue cancelando la captura, f(""))
        return;
      }
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code); this.device = "kbm";
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (["Tab", "Space"].includes(e.code) && !typing) e.preventDefault();
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    // Al perder el foco se suelta también el táctil: un botón mantenido (disparo, usar) se quedaba pegado.
    addEventListener("blur", () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; this.touch.release(); });
    // Mando desconectado: el estado del pad vuelve a neutro, como al arrancar. Si no, al reconectar
    // quedaban flancos espurios (padPrev del botón que estaba pulsado) y un Ⓧ a medio mantener (useT)
    // que ya no disparaba recarga al soltar, ni el retraso LB/RB (bumpT) en marcha.
    addEventListener("gamepaddisconnected", () => { this.padPrev = []; this.useT = -1; this.useHold = 0; this.useDone = false; this.bumpT = -1; this.bumpLock = false; });
    addEventListener("mousemove", (e) => { if (this.locked) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    canvas.addEventListener("mousedown", (e) => { if (!this.locked) { if (this.wantLock) this.lock(); return; } /* (notas 04/12: al reanudar con Esc el navegador no acepta la captura —Esc no cuenta como gesto—; el primer clic la recupera) */ if (e.button === 0) this.mouse.left = true; if (e.button === 2) this.mouse.right = true; this.device = "kbm"; });
    addEventListener("mouseup", (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener("wheel", (e) => { if (this.locked) this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("pointerlockchange", () => { if (this.locked && !this.wantLock) document.exitPointerLock(); });
  }

  /** Olvida las teclas pulsadas (al volver de un menú, para que Esc o E no actúen dos veces). */
  flush() { this.pressed.clear(); this.mouse.wheel = 0; this.touch.release(); }
  get locked() { return document.pointerLockElement === this.canvas; }
  /** Si el juego quiere el ratón capturado. Una captura que llega tarde (ya en un menú) se suelta enseguida. */
  private wantLock = false;
  lock() { this.wantLock = true; try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* el navegador puede negarse */ } }
  unlock() { this.wantLock = false; if (this.locked) document.exitPointerLock(); }

  /** Última vez que se tocó el mando (ms): Android repite el botón Ⓑ como «Atrás» y no hay que hacerle caso. */ padAt = -1e9;
  pad(): Gamepad | null { for (const p of navigator.getGamepads?.() ?? []) if (p?.connected) return p; return null; }

  /** 4d (04/12): cruceta en los menús con repetición al mantenerla (primera repetición a 0,36 s y luego cada 0,085 s). */
  private dpadHeld = [0, 0, 0, 0];
  /** El stick izquierdo mueve el foco de los menús como la cruceta (si no, mueve un puntero libre). */ stickNav = true;
  private stickDir = -1; private stickT = 0;
  /** Dirección del stick como botón de la cruceta (12 arriba, 13 abajo, 14 izquierda, 15 derecha) o −1; se suelta por debajo de lo que hizo falta para entrar. */
  private stickAsDpad(p: Gamepad): number {
    const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, m = Math.max(Math.abs(x), Math.abs(y));
    // La zona muerta del ajuste (padDeadL, llega de main.ts vía deadL) manda también aquí: antes eran
    // 0,55/0,35 fijos y un ajuste alto no se respetaba. Con el ajuste por defecto (0,16) quedan 0,55/0,35.
    if (m < (this.stickDir < 0 ? this.deadL + 0.39 : this.deadL + 0.19)) return -1;
    if (this.stickDir >= 0 && Math.abs(Math.abs(x) - Math.abs(y)) < 0.18) return this.stickDir; // (en diagonal no baila entre dos direcciones)
    return Math.abs(x) > Math.abs(y) ? (x < 0 ? 14 : 15) : y < 0 ? 12 : 13;
  }
  padRepeat(dt: number, edges: boolean[]): boolean[] {
    const p = this.pad(), out = edges.slice();
    for (let k = 0; k < 4; k++) {
      const i = 12 + k, on = !!p && !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);
      if (!on) { this.dpadHeld[k] = 0; continue; }
      const t0 = this.dpadHeld[k], t1 = t0 + dt; this.dpadHeld[k] = t1;
      if (t1 >= 0.36 && Math.floor((t1 - 0.36) / 0.085) !== Math.floor((t0 - 0.36) / 0.085)) out[i] = true;
    }
    const d = p && this.stickNav ? this.stickAsDpad(p) : -1;
    if (d < 0) this.stickDir = -1;
    else if (d !== this.stickDir) { this.stickDir = d; this.stickT = 0; out[d] = true; }
    else { const a = this.stickT, b = (this.stickT += dt), paso = b > 1.2 ? 0.065 : 0.12; if (b >= 0.32 && Math.floor((b - 0.32) / paso) !== Math.floor((a - 0.32) / paso)) out[d] = true; } // (primero de uno en uno; mantenido, coge velocidad)
    return out;
  }
  /** 4d: vibración del mando (fuerte = motor grave, débil = agudo; 0..1). Sin soporte o sin mando, no hace nada. */
  rumble(strong: number, weak: number, ms: number) {
    if (this.device !== "pad") return;
    const p = this.pad() as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } }) | null;
    try { void p?.vibrationActuator?.playEffect?.("dual-rumble", { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => undefined); } catch { /* sin vibración */ }
  }
  /** Botones del mando pulsados este fotograma (flanco de subida). */
  padEdges(): boolean[] {
    const p = this.pad(); if (!p) return [];
    const now = p.buttons.map((b) => b.pressed || b.value > 0.5);
    const edges = now.map((v, i) => v && !this.padPrev[i]);
    this.padPrev = now;
    if (this.padCapture) { const i = edges.findIndex(Boolean); if (i >= 0 && i !== 9) { const f = this.padCapture; this.padCapture = null; f(i); return []; } if (edges[9]) { const f = this.padCapture; this.padCapture = null; f(-1); return []; } }
    if (now.some(Boolean) || p.axes.some((a, i) => Math.abs(a) > Math.max(0.3, i < 2 ? this.deadL : this.deadR))) { this.device = "pad"; this.padAt = performance.now(); this.touch.suspend(); }
    return edges;
  }

  read(dt: number, edges: boolean[]): Frame {
    const B = this.binds, k = (a: string) => this.keys.has(B[a]) || (a === "crouch" && this.keys.has("ControlLeft")), kp = (a: string) => this.pressed.has(B[a]);
    const dg = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"].findIndex((c) => this.pressed.has(c));
    const f: Frame = {
      moveX: (k("right") ? 1 : 0) - (k("left") ? 1 : 0), moveZ: (k("forward") ? 1 : 0) - (k("back") ? 1 : 0),
      lookX: this.mouse.dx * this.sensitivity, lookY: this.mouse.dy * this.sensitivity,
      fire: this.mouse.left, aim: this.mouse.right, sprint: k("sprint"), crouch: k("crouch"),
      useHeld: k("use"), jump: kp("jump"), reload: kp("reload"), interact: kp("use"), swap: this.mouse.wheel !== 0 || kp("swap"),
      inventory: kp("inventory") || this.pressed.has("Tab"), pause: this.pressed.has("Escape"), slot1: kp("slot1"), slot2: kp("slot2"), inspect: kp("inspect"), grenade: kp("grenade"), grenadeHeld: k("grenade"), gadget: kp("gadget"), gadgetHeld: k("gadget"), super: kp("super"), kick: kp("kick"), light: kp("light"), map: kp("map"), device: this.device,
      digit: dg >= 0 ? dg + 1 : undefined,
    };
    this.mouse.dx = this.mouse.dy = 0; this.mouse.wheel = 0; this.pressed.clear();
    const p = this.pad();
    if (p) {
      const b = (i: number) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5);
      const mv = radialStick(p.axes[0] ?? 0, p.axes[1] ?? 0, this.deadL), lk = this.look.read(p.axes[2] ?? 0, p.axes[3] ?? 0, this.deadR, dt, this.turbo);
      f.moveX += mv.x; f.moveZ -= mv.y;
      f.stickX = lk.x * this.padSensitivity * dt; f.stickY = lk.y * this.padSensitivity * 0.75 * dt; f.stickN = lk.n; f.lookX += f.stickX; f.lookY += f.stickY;
      // Mando (configurable; por defecto como Call of Duty): RT disparar, LT apuntar, Ⓐ saltar, Ⓧ usar/recargar,
      // Ⓑ agacharse, Ⓨ cambiar arma, RB granada, LB súper, L3 correr, ✚↓ inspeccionar, View inventario, Start pausa
      const P = this.padBinds, e = (a: string) => !!edges[P[a]];
      f.fire ||= b(P.fire); f.aim ||= b(P.aim); f.crouch ||= b(P.crouch);
      const run = b(P.sprint);
      if (e("sprint")) { f.sprintTap = true; this.runLatch = !(this.runLatch && this.running); this.runHeld = this.runIdle = 0; }
      if (run) this.runHeld += dt; else { if (this.runHeld > 0.35) this.runLatch = false; this.runHeld = 0; }
      this.runIdle = f.moveZ < 0.3 ? this.runIdle + dt : 0; if (f.crouch || this.runIdle > 0.2) this.runLatch = false;
      f.sprint ||= run || (this.runLatch && !this.toggles.sprint);
      f.kick ||= e("kick"); f.jump ||= e("jump"); f.swap ||= e("swap"); f.inspect ||= e("inspect"); f.light ||= e("light"); f.map ||= e("map");
      // LB equipamiento, RB granada y LB+RB a la vez súper (como en Overwatch): al pulsar uno se espera un instante por
      // si llega el otro; si llegan los dos, súper; si no, la acción del botón pulsado
      const gb = P.gadget ?? 4, nb = P.grenade ?? 5;
      if (edges[gb] || edges[nb]) { if (this.bumpT < 0) { this.bumpT = 0; this.bumpWhich = edges[gb] ? "gadget" : "grenade"; } }
      if (this.bumpT >= 0) {
        this.bumpT += dt;
        if (b(gb) && b(nb)) { f.super = true; this.bumpT = -1; this.bumpLock = true; }
        else if (this.bumpT >= 0.12) { if (this.bumpWhich === "gadget") f.gadget = true; else f.grenade = true; this.bumpT = -1; }
      }
      if (this.bumpLock && !b(gb) && !b(nb)) this.bumpLock = false;
      if (this.bumpLock) this.bumpT = -1;
      f.gadgetHeld ||= b(gb) && !b(nb); f.grenadeHeld ||= b(nb) && !b(gb) && !this.bumpLock;
      const uh = b(P.useReload); f.useHeld ||= uh;
      if (uh) {
        if (this.useT < 0) { this.useT = 0; this.useDone = false; }
        this.useT += dt; this.useHold = Math.min(1, this.useT / USE_HOLD);
        if (!this.useDone && this.useT >= USE_HOLD) { this.useDone = true; f.holdUse = true; }
      } else if (this.useT >= 0) { if (!this.useDone) f.reload = true; this.useT = -1; this.useHold = 0; }
      f.inventory ||= !!edges[8]; f.pause ||= !!edges[9];
    }
    const t = this.touch;
    if (t.active) {
      const tk = this.touchSensitivity * (this.sensitivity / 0.0022);
      f.moveX += t.moveX; f.moveZ += t.moveZ; const tx = t.lookDX * tk, ty = t.lookDY * tk; f.lookX += tx; f.lookY += ty; t.lookDX = t.lookDY = 0;
      if (this.device !== "pad") { f.stickX = tx; f.stickY = ty; f.stickN = Math.min(1, Math.hypot(tx, ty) / Math.max(1e-4, 2.5 * dt)); }
      f.fire ||= t.fire; f.aim ||= t.aim; f.sprint ||= t.sprint; f.crouch ||= t.crouch; f.useHeld ||= t.useHeld;
      const tp = (b: string) => t.pressed.has(b);
      f.jump ||= tp("jump"); f.reload ||= tp("reload"); f.interact ||= tp("use"); f.swap ||= tp("swap");
      f.inventory ||= tp("inv"); f.pause ||= tp("pause"); f.map ||= tp("map"); f.inspect ||= tp("inspect"); f.grenade ||= tp("nade"); f.super ||= tp("super"); f.gadget ||= tp("gadget"); f.gadgetHeld ||= t.gadgetHeld; f.grenadeHeld ||= t.nadeHeld; f.kick ||= tp("kick"); f.light ||= tp("light");
      t.pressed.clear();
    }
    const len = Math.hypot(f.moveX, f.moveZ); if (len > 1) { f.moveX /= len; f.moveZ /= len; }
    // Alternar: cada pulsación (flanco) cambia el estado; correr se apaga al dejar de avanzar
    for (const a of ["sprint", "aim", "crouch"] as const) {
      const now = f[a], edge = now && !this.held[a]; this.held[a] = now; if (a === "sprint") f.sprintTap ||= edge;
      if (!this.toggles[a] || (a === "aim" && t.active)) continue; // (el táctil ya alterna el apuntado)
      if (edge) this.on[a] = a === "sprint" && this.on.sprint && !this.running ? true : !this.on[a]; // (carrera cortada por apuntar o recargar: pulsar vuelve a correr)
      if (a === "sprint" && f.moveZ < 0.3) this.on.sprint = false;
      f[a] = this.on[a];
    }
    if (this.invertY) { f.lookY = -f.lookY; if (f.stickY) f.stickY = -f.stickY; }
    return f;
  }
}
