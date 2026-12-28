// Controles táctiles (móvil / APK): joystick virtual a la izquierda, arrastrar a la derecha para mirar y botones.
// Se activan solos al primer toque en la pantalla; el ratón y el mando siguen funcionando a la vez.
// Disparar también deja arrastrar para mirar (el pulgar derecho no tiene que soltar el botón para apuntar).

export interface TouchState {
  moveX: number; moveZ: number; lookDX: number; lookDY: number;
  fire: boolean; aim: boolean; sprint: boolean; crouch: boolean;
  /** El botón de usar sigue pulsado (recoger del suelo al soltar, equipar al mantener, como E en teclado). */
  useHeld: boolean;
  /** El botón de equipamiento sigue pulsado (gancho: quedar colgado, como X mantenido). */
  gadgetHeld: boolean; nadeHeld: boolean;
  /** Botones pulsados desde la última lectura: jump, reload, use, swap, inv, pause, inspect. */
  pressed: Set<string>;
}

const STICK_R = 56; // radio del joystick (px)

/** Escala de los menús en pantallas bajas: un móvil apaisado (360-412 px de alto) los dibuja como si midiera 440, que es donde caben enteros. */
export const escalaMenus = (w: number, h: number) => (w > h ? Math.min(1, Math.max(0.7, Math.min(h / 440, w / 860))) : 1);
/** Deja la escala en `--mz` y la rehace al girar o cambiar de tamaño. */
export function ponEscalaMenus() { const pon = () => document.documentElement?.style.setProperty("--mz", escalaMenus(innerWidth, innerHeight).toFixed(3)); pon(); addEventListener("resize", pon); }
export class TouchControls implements TouchState {
  active = false;
  moveX = 0; moveZ = 0; lookDX = 0; lookDY = 0;
  fire = false; aim = false; sprint = false; crouch = false; useHeld = false; gadgetHeld = false; nadeHeld = false;
  pressed = new Set<string>();
  private el: HTMLDivElement;
  private knob!: HTMLDivElement; private base!: HTMLDivElement;
  private stickId: number | null = null; private stickO = { x: 0, y: 0 };
  /** Dedos que giran la cámara (zona derecha o arrastrando desde disparar), con su última posición. */
  private lookers = new Map<number, { x: number; y: number }>();
  /** Puntero → botón que está pulsando (para soltarlo aunque el pointerup llegue de fuera o se pierda). */
  private heldBtns = new Map<number, HTMLElement>();
  private aimToggle = false;

  constructor() {
    this.el = document.createElement("div"); this.el.id = "touch"; this.el.hidden = true;
    this.el.innerHTML = `
      <div class="t-look" data-zone="look"></div>
      <div class="t-stickzone" data-zone="stick"><div class="t-base"><div class="t-knob"></div></div></div>
      <button class="t-btn t-fire" data-b="fire">●</button>
      <button class="t-btn t-aim" data-b="aim">◎</button>
      <button class="t-btn t-jump" data-b="jump">⤒</button>
      <button class="t-btn t-reload" data-b="reload">R</button>
      <button class="t-btn t-crouch" data-b="crouch">⤓</button>
      <button class="t-btn t-sm t-nade" data-b="nade">✹</button>
      <button class="t-btn t-sm t-gadget" data-b="gadget"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg></button>
      <button class="t-btn t-sm t-super" data-b="super">✦</button>
      <button class="t-btn t-use" data-b="use">E</button>
      <button class="t-btn t-swap" data-b="swap">⇄</button>
      <button class="t-btn t-sm t-inv" data-b="inv">☰</button>
      <button class="t-btn t-sm t-pause" data-b="pause">II</button>
      <button class="t-btn t-sm t-map" data-b="map"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16"/></svg></button>
      <button class="t-btn t-sm t-kick" data-b="kick" aria-label="kick"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M2 13l6-3h9v4h-5l-1 4H8l1-4-7 3zM20 6l2-2M20.5 11H23M19 15l3 2"/></svg></button>
      <button class="t-btn t-sm t-light" data-b="light" aria-label="light"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M3 9h7l4-3v12l-4-3H3zM17 12h4M17 7l3-2M17 17l3 2"/></svg></button>
      <button class="t-btn t-sm t-inspect" data-b="inspect" aria-label="🔍">🔍</button>`;
    document.body.appendChild(this.el);
    this.base = this.el.querySelector(".t-base")!; this.knob = this.el.querySelector(".t-knob")!;
    this.el.addEventListener("pointerdown", (e) => this.down(e));
    this.el.addEventListener("pointermove", (e) => this.move(e));
    for (const ev of ["pointerup", "pointercancel"]) {
      this.el.addEventListener(ev, (e) => this.up(e as PointerEvent));
      // Soltar también visto desde la ventana: si la captura del puntero falló y el dedo se suelta fuera
      // del elemento, el pointerup no llega aquí y el botón (o el stick) se queda pegado.
      addEventListener(ev, (e) => this.drop(e as PointerEvent));
    }
    // Captura perdida sin soltar (el navegador se la queda, p. ej. al quitar el elemento de debajo): igual.
    this.el.addEventListener("lostpointercapture", (e) => this.drop(e as PointerEvent));
    this.el.addEventListener("contextmenu", (e) => e.preventDefault());
    ponEscalaMenus(); // (también con mando: una consola portátil tiene la misma pantalla baja que un móvil)
    addEventListener("touchstart", () => this.enable(), { passive: true });
    // En un teléfono o tableta la maquetación táctil está puesta desde el arranque: antes entraba con el primer toque
    // y los botones cambiaban de tamaño justo bajo el dedo.
    if (typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) this.enable();
  }

  enable() { if (this.active) return; this.active = true; this.el.hidden = false; document.body.classList.add("touch"); this.onTouch?.(); }
  /** Se juega con mando en el móvil: fuera botones táctiles y su maquetación. El primer toque en la pantalla los devuelve. */
  suspend() { if (!this.active) return; this.release(); this.active = false; this.el.hidden = true; document.body.classList.remove("touch"); }
  /** Al volver a tocar la pantalla. */ onTouch?: () => void;

  private down(e: PointerEvent) {
    e.preventDefault();
    const t = e.target as HTMLElement;
    try { (t as Element).setPointerCapture?.(e.pointerId); } catch { /* sin captura: el dedo sigue funcionando dentro del elemento */ }
    const btnEl = t.closest<HTMLElement>("[data-b]");
    const b = btnEl?.dataset.b;
    if (b && btnEl) {
      btnEl.classList.add("on");
      this.heldBtns.set(e.pointerId, btnEl);
      if (b === "fire") { this.fire = true; this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY }); }
      else if (b === "aim") { this.aimToggle = !this.aimToggle; this.aim = this.aimToggle; }
      else if (b === "crouch") this.crouch = true;
      else if (b === "use") { this.pressed.add(b); this.useHeld = true; }
      else if (b === "gadget") { this.pressed.add(b); this.gadgetHeld = true; }
      else if (b === "nade") { this.pressed.add(b); this.nadeHeld = true; }
      else this.pressed.add(b);
      return;
    }
    const zone = t.closest<HTMLElement>("[data-zone]")?.dataset.zone;
    if (zone === "stick" && this.stickId === null) {
      this.stickId = e.pointerId; this.stickO = { x: e.clientX, y: e.clientY };
      this.base.style.left = `${e.clientX}px`; this.base.style.top = `${e.clientY}px`; this.base.classList.add("on");
      this.knob.style.transform = "translate(-50%, -50%)";
    } else if (zone === "look") this.lookers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  private move(e: PointerEvent) {
    if (e.pointerId === this.stickId) {
      let dx = e.clientX - this.stickO.x, dy = e.clientY - this.stickO.y;
      const len = Math.hypot(dx, dy); if (len > STICK_R) { dx *= STICK_R / len; dy *= STICK_R / len; }
      this.moveX = dx / STICK_R; this.moveZ = -dy / STICK_R;
      // Empujar a fondo hacia delante = correr
      this.sprint = len > STICK_R * 1.15 && this.moveZ > 0.6;
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      return;
    }
    const l = this.lookers.get(e.pointerId);
    if (l) { this.lookDX += e.clientX - l.x; this.lookDY += e.clientY - l.y; l.x = e.clientX; l.y = e.clientY; }
  }
  private up(e: PointerEvent) {
    if (e.pointerId === this.stickId) this.soltarStick();
    this.lookers.delete(e.pointerId);
    const btn = this.heldBtns.get(e.pointerId);
    if (btn) {
      this.heldBtns.delete(e.pointerId);
      this.soltarBtn(btn);
    }
  }
  /** Soltar visto desde fuera (ventana o captura perdida): limpia por puntero, sin fiarse del objetivo. */
  private drop(e: PointerEvent) {
    if (e.pointerId === this.stickId) this.soltarStick();
    this.lookers.delete(e.pointerId);
    const btn = this.heldBtns.get(e.pointerId);
    if (btn) { this.heldBtns.delete(e.pointerId); this.soltarBtn(btn); }
  }
  private soltarStick() {
    this.stickId = null; this.moveX = this.moveZ = 0; this.sprint = false;
    this.base.classList.remove("on"); this.knob.style.transform = "translate(-50%, -50%)";
  }
  private soltarBtn(btn: HTMLElement) {
    btn.classList.remove("on");
    if (btn.dataset.b === "fire") this.fire = false;
    if (btn.dataset.b === "crouch") this.crouch = false;
    if (btn.dataset.b === "use") this.useHeld = false;
    if (btn.dataset.b === "gadget") this.gadgetHeld = false;
    if (btn.dataset.b === "nade") this.nadeHeld = false;
  }
  /** Al abrir un menú: soltar todo (que no se quede disparando o andando). */
  release() {
    this.stickId = null; this.moveX = this.moveZ = 0; this.sprint = this.fire = this.crouch = this.aim = this.aimToggle = this.useHeld = this.gadgetHeld = this.nadeHeld = false; this.lookers.clear(); this.heldBtns.clear();
    this.lookDX = this.lookDY = 0; this.pressed.clear();
    this.el.querySelectorAll(".on").forEach((x) => x.classList.remove("on"));
  }
}
