// Jugador en primera persona: movimiento con inercia, sprint, salto y colisión contra cajas.
import * as THREE from "three";
import type { Frame } from "./input";
import { BUFFER, COYOTE } from "./flujo";
import { GRAPPLE, ropeConstraint, zipVelocity, type Rope } from "./grapple";

const SLIDE = 0.9; // duración del deslizamiento (s)
const SLIDE_MIN = 0.38; // un toque corto también desliza (con el mando, mantener agacharse a la vez que se corre es incómodo)

export class Player {
  /** Velocidad extra (árbol de habilidades). */ speedMult = 1;
  readonly pos = new THREE.Vector3(0, 0, 6);
  readonly vel = new THREE.Vector3();
  yaw = Math.PI; pitch = 0; // (de cara al interior del hall)
  onGround = true;
  /** Multiplicador de gravedad (sucesos de nivel «fallo de simulación»: gravedad baja un rato). */
  gravityMult = 1;
  /** Segundos de vuelo de un impulsor (04/12): el aire casi no frena el empuje, para llegar al balcón o la azotea. */
  launchT = 0;
  readonly radius = 0.35;
  /** Altura de los ojos: baja al agacharse o deslizarse. */
  /** Lo que se crece dentro del Coloso (m). */ extra = 0;
  get eye() { return 1.65 + this.extra - 0.55 * this.crouchK - 0.17 * this.slideK; }
  /** 0 de pie … 1 agachado (suavizado). */
  crouchK = 0;
  /** Deslizamiento: tiempo restante, dirección y velocidad inicial; slideK (0..1) para la cámara. */
  private slideT = 0; private slideDir = new THREE.Vector3(); private slideV = 0; private prevCrouch = false;
  /** Encadenar acciones (24/12): desde la última zancada, desde que se pulsó agacharse o saltar sin poder, desde que se dejó el suelo, y frenada larga al cortar la carrera. */
  private ranAgo = 9; private crouchBuf = 0; private jumpBuf = 0; private airT = 0; private jumped = false; private glideT = 0;
  /** Carrera suavizada (0..1), para el campo de visión. */ runK = 0;
  slideK = 0;
  get sliding() { return this.slideT > 0; }
  sprinting = false;
  bob = 0;
  /** Armadura (22b): saltos en el aire por salto (Zancada Cero), aviso al deslizarse y al aterrizar (caída en m). */
  airJumpsMax = 0; private airJumps = 0; private peakY = 0;
  /** Habilidades de movimiento (28/12): multiplicadores y permisos. */
  readonly skill = { sprint: 1, slide: 1, jump: 1, air: 1, hover: 1, double: false, wall: false, slam: false };
  /** En pleno picado. */ slamming = false; private slamFrom = 0; onAirJump?: (wall: boolean) => void; onSlam?: (fall: number) => void; onDive?: () => void;
  /** Está en el aire tras saltar corriendo (patada voladora). */ runJump = false;
  /** Pared a menos de un palmo, por el lado que sea: devuelve hacia dónde empuja. */
  private wallPush(): THREE.Vector3 | null {
    const r = this.radius + 0.28, p = this.pos;
    for (const b of this.colliders) { if (b.max.y < p.y + 1.1 || b.min.y > p.y + 1 || p.x + r < b.min.x || p.x - r > b.max.x || p.z + r < b.min.z || p.z - r > b.max.z) continue; const q = new THREE.Vector3(p.x - Math.min(b.max.x, Math.max(b.min.x, p.x)), 0, p.z - Math.min(b.max.z, Math.max(b.min.z, p.z))); if (q.lengthSq() > 1e-6) return q.normalize(); }
    return null;
  }
  onSlide?: () => void; onLand?: (fall: number) => void;
  /** Embestida corta del cuerpo a cuerpo: velocidad extra durante unas décimas (respeta las colisiones). */
  private lungeV = new THREE.Vector3(); private lungeT = 0;
  lunge(dir: THREE.Vector3, dist: number, time = 0.12) { this.lungeV.copy(dir).setY(0).normalize().multiplyScalar(dist / time); this.lungeT = time; }

  /** Levitación (súper Gravedad cero): flota a `floatH` m mientras dura; luego cae con la gravedad normal. */
  floatT = 0; floatH = 2.2;
  levitate(sec: number, h: number) { this.floatT = Math.max(this.floatT, sec); this.floatH = h; }
  /** Gancho para quedar colgado (03/12): cuerda atada a un punto; sin ella, el movimiento es el de siempre. */
  rope: Rope | null = null;
  /** Colgado de verdad: con cuerda, en el aire y la cuerda tensa (o casi). */
  get hanging() { return !!this.rope && !this.rope.zip && !this.onGround && this.pos.clone().setY(this.pos.y + GRAPPLE.hand).distanceTo(this.rope.anchor) > this.rope.len - 0.25; }
  constructor(private colliders: THREE.Box3[]) {}

  update(dt: number, f: Frame, aiming: boolean | number, lookScale: number) {
    const aimK = typeof aiming === "number" ? aiming : aiming ? 1 : 0;
    this.yaw -= f.lookX * lookScale;
    this.pitch = THREE.MathUtils.clamp(this.pitch - f.lookY * lookScale, -1.45, 1.45);
    const hsNow = Math.hypot(this.vel.x, this.vel.z);
    // Deslizamiento: agacharse mientras se esprinta (en el suelo y con velocidad) lanza un deslizamiento con impulso
    // (también si se pulsó un instante antes de caer o justo al cortar la carrera)
    if (this.skill.slam && f.crouch && !this.prevCrouch && !this.onGround && !this.slamming && !this.rope && this.floatT <= 0 && this.pos.y - this.groundAt(this.pos.x, this.pos.z, this.pos.y) > 1.1) { this.slamming = true; this.slamFrom = this.pos.y; this.vel.set(this.vel.x * 0.3, -19, this.vel.z * 0.3); this.onDive?.(); }
    this.crouchBuf = f.crouch && !this.prevCrouch ? BUFFER : Math.max(0, this.crouchBuf - dt); this.ranAgo += dt;
    if (f.crouch && this.crouchBuf > 0 && this.ranAgo < BUFFER + 0.05 && this.onGround && hsNow > 5 && this.slideT <= 0) {
      this.crouchBuf = 0; this.slideT = SLIDE; this.slideDir.set(this.vel.x, 0, this.vel.z).normalize(); this.slideV = Math.min(10.5, hsNow + 2.6) * this.skill.slide;
      this.onSlide?.();
    }
    this.prevCrouch = f.crouch;
    if (this.slideT > 0 && ((!f.crouch && SLIDE - this.slideT > SLIDE_MIN) || (!this.onGround && this.vel.y > 0))) this.slideT = 0; // soltar o saltar termina el deslizamiento (con su inercia)
    this.crouchK += ((f.crouch || this.slideT > 0 ? 1 : 0) - this.crouchK) * Math.min(1, dt * 12);
    this.slideK += ((this.slideT > 0 ? 1 : 0) - this.slideK) * Math.min(1, dt * 10);
    const ran = this.sprinting;
    this.sprinting = f.sprint && f.moveZ > 0.3 && aimK <= 0.5 && !f.crouch && this.slideT <= 0;
    if (this.sprinting) this.ranAgo = 0; else if (ran) this.glideT = 0.45;
    this.glideT = Math.max(0, this.glideT - dt); this.runK += ((this.sprinting ? 1 : 0) - this.runK) * Math.min(1, dt * 10);
    // (al apuntar el paso se acorta a la vez que sube el arma, no de golpe a mitad del gesto)
    const aimS = THREE.MathUtils.smoothstep(aimK, 0.05, 0.95), speed = THREE.MathUtils.lerp(this.sprinting ? 7.2 * this.skill.sprint : this.crouchK > 0.5 ? 2.4 : 4.6, 2.6, aimS) * this.speedMult;
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = fwd.multiplyScalar(f.moveZ).add(right.multiplyScalar(f.moveX)).multiplyScalar(speed);
    if (this.slideT > 0) {
      // Durante el deslizamiento la velocidad cae poco a poco hacia la de ir agachado; se puede corregir un poco
      this.slideT -= dt;
      const k = Math.max(0, this.slideT / SLIDE), v = 2.4 + (this.slideV - 2.4) * Math.pow(k, 0.7);
      this.slideDir.addScaledVector(wish.clone().setY(0).normalize(), dt * 0.9).setY(0).normalize();
      this.vel.x = this.slideDir.x * v; this.vel.z = this.slideDir.z * v;
    } else if (this.rope?.zip) {
      // Arrastre del gancho (estilo Just Cause): la cuerda tira en línea recta hacia el punto, sin gravedad
      zipVelocity(this.pos.clone().setY(this.pos.y + GRAPPLE.hand), this.vel, this.rope.anchor, dt); this.onGround = false;
    } else if (this.rope && !this.onGround) {
      // Colgado: el movimiento empuja el balanceo (fuerza, no velocidad objetivo) con algo de amortiguación
      const w = wish.clone().setY(0); if (w.lengthSq() > 0.01) w.normalize().multiplyScalar(GRAPPLE.swing * dt);
      this.vel.x = (this.vel.x + w.x) * (1 - GRAPPLE.damping * dt); this.vel.z = (this.vel.z + w.z) * (1 - GRAPPLE.damping * dt);
    } else {
      this.launchT = this.onGround ? 0 : Math.max(0, this.launchT - dt);
      // (al cortar la carrera para apuntar o disparar, el cuerpo conserva la inercia; soltar el stick frena como siempre)
      const glide = this.glideT > 0 && wish.lengthSq() > 1 && wish.lengthSq() < hsNow * hsNow && wish.x * this.vel.x + wish.z * this.vel.z > 0;
      const accel = this.onGround ? (glide ? 6.5 : 14) : this.launchT > 0 ? 0.3 : 3 * this.skill.air;
      this.vel.x += (wish.x - this.vel.x) * Math.min(1, accel * dt);
      this.vel.z += (wish.z - this.vel.z) * Math.min(1, accel * dt);
    }
    if (this.rope?.zip) { /* (durante el arrastre no se salta: el salto lo gestiona el gancho) */ }
    else if ((f.jump || this.jumpBuf > 0) && this.onGround) this.hop();
    else if (f.jump && !this.jumped && this.airT <= COYOTE && this.vel.y <= 0 && !this.rope && this.floatT <= 0) this.hop(); // (margen al dejar el borde)
    else if (f.jump && this.skill.wall && !this.rope && this.floatT <= 0 && !this.slamming && this.saltaPared()) { /* (salto de pared: no gasta el doble salto) */ }
    else if (f.jump && this.airJumps > 0 && this.floatT <= 0 && !this.slamming) {
      // Doble salto corto con impulso hacia donde apuntan los mandos (Zancada Cero)
      this.airJumps--; this.vel.y = this.skill.double ? 5.1 : 4.4; this.onAirJump?.(false);
      if (wish.lengthSq() > 0.01) { const w = wish.clone().setY(0).normalize(); this.vel.x += w.x * 2; this.vel.z += w.z * 2; }
    } else if (f.jump) this.jumpBuf = BUFFER; // (pulsado un instante antes de caer: salta al tocar el suelo)
    this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    if (this.floatT > 0) { this.floatT -= dt; this.vel.y = (this.floatH - this.pos.y) * 2.5; this.onGround = false; }
    else if (!this.rope?.zip) this.vel.y -= 16 * this.gravityMult * (this.skill.hover < 1 && aimK > 0.5 && this.vel.y < 1 && !this.slamming ? this.skill.hover : 1) * dt;
    this.move(this.vel.x * dt, 0); this.move(0, this.vel.z * dt);
    if (this.lungeT > 0) { const k = Math.min(dt, this.lungeT); this.lungeT -= dt; this.move(this.lungeV.x * k, 0); this.move(0, this.lungeV.z * k); }
    this.pos.y += this.vel.y * dt;
    if (this.rope && !this.rope.zip) {                 // la cuerda tensa devuelve la mano a su esfera (con colisiones en x/z)
      const c = ropeConstraint(this.pos.clone().setY(this.pos.y + GRAPPLE.hand), this.vel, this.rope);
      if (c) { this.move(c.x, 0); this.move(0, c.z); this.pos.y += c.y; if (c.y > 0) this.onGround = false; }
    }
    // Suelo: el piso o lo más alto que haya bajo los pies (plataformas, escalones); al bajar de un escalón se pega
    const floor = this.groundAt(this.pos.x, this.pos.z, this.pos.y + Player.STEP);
    const wasGround = this.onGround;
    if (this.pos.y <= floor) { this.pos.y = floor; this.vel.y = 0; this.onGround = true; }
    else if (this.onGround && this.vel.y <= 0 && this.pos.y - floor < Player.STEP + 0.05) { this.pos.y = floor; this.vel.y = 0; }
    else this.onGround = false;
    if (this.onGround && this.slamming) { this.slamming = false; this.onSlam?.(this.slamFrom - this.pos.y); }
    if (this.onGround) { this.airT = 0; this.jumped = this.runJump = false; } else this.airT = this.rope || this.floatT > 0 ? 9 : this.airT + dt;
    if (!this.onGround) this.peakY = wasGround ? this.pos.y : Math.max(this.peakY, this.pos.y);
    else if (!wasGround) { this.airJumps = this.airJumpsMax; this.onLand?.(this.peakY - this.pos.y); }
    else this.airJumps = this.airJumpsMax;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround) this.bob += dt * hs * 1.9;
  }

  private saltaPared(): boolean { const n = this.wallPush(); if (!n) return false; this.vel.set(n.x * 5.5 + this.vel.x * 0.3, 5.3, n.z * 5.5 + this.vel.z * 0.3); this.launchT = 0.35; this.onAirJump?.(true); return true; }
  private hop() { this.runJump = this.ranAgo < 0.3 && Math.hypot(this.vel.x, this.vel.z) > 4.5; this.vel.y = 5.2 * this.skill.jump; this.onGround = false; this.jumped = true; this.jumpBuf = 0; }

  /** Altura máxima que se sube andando (escalones). */
  static readonly STEP = 0.42;
  /** Lo más alto bajo el punto (x, z) que no pase de `maxY` (0 = el piso). */
  groundAt(x: number, z: number, maxY: number) {
    let g = 0; const r = this.radius * 0.6;
    for (const b of this.colliders) if (b.max.y <= maxY && b.max.y > g && x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) g = b.max.y;
    return g;
  }
  private move(dx: number, dz: number) {
    const nx = this.pos.x + dx, nz = this.pos.z + dz;
    for (const b of this.colliders) {
      // (lo que asoma poco por encima de los pies se sube andando: escalones y bordes de plataforma)
      if (this.pos.y > b.max.y - 0.05 || this.pos.y + 1.8 < b.min.y || (this.onGround && b.max.y - this.pos.y <= Player.STEP)) continue;
      if (nx + this.radius > b.min.x && nx - this.radius < b.max.x && nz + this.radius > b.min.z && nz - this.radius < b.max.z) return;
    }
    this.pos.x = nx; this.pos.z = nz;
  }

  applyCamera(cam: THREE.PerspectiveCamera, recoilPitch: number) {
    const bobY = Math.sin(this.bob * 2) * 0.025, bobX = Math.cos(this.bob) * 0.015;
    cam.position.set(this.pos.x + bobX, this.pos.y + this.eye + bobY, this.pos.z);
    // Deslizarse: el cuerpo se echa atrás al lanzarse (la vista sube un instante) y se vence de lado; el suelo se nota en un traqueteo mínimo
    const s = this.slideK, launch = this.slideT > 0 ? Math.sin(Math.PI * Math.min(1, (SLIDE - this.slideT) / 0.34)) : 0, rough = this.slideT > 0 ? 0.0014 * s * (this.slideT / SLIDE) : 0;
    cam.rotation.set(this.pitch + recoilPitch + 0.018 * launch + rough * Math.sin(this.slideT * 71), this.yaw, -0.045 * s + rough * Math.sin(this.slideT * 53), "YXZ");
  }
}
