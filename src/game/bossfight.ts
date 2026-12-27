// Lo que se ve y lo que duele de los jefes de etapa (la máquina de estados vive en stageboss.ts): la masa con sus
// nódulos, el verdugo que se sube a la pared, el engendro con condensadores y franjas del suelo, y el polymorph con su
// clon. Sin luces reales: avisos planos en el suelo (dicen dónde duele) y, al golpear, los efectos de animefx.ts.
import * as THREE from "three";
import { groundDisc, groundFan, groundSize, groundStripe, groundTick, type GroundMark } from "./groundfx";
import type { Dummy } from "./dummies";
import { animeFx, sueloBajo } from "./animefx";
import { stageBossSfx } from "./bossfx";
import { segmentBlocked } from "./projblock";
import {
  STAGE, inStripe, newStageBoss, stageBossHeight, stageBossInvulnerable, stageBossStep,
  type BossAttack, type StageBossEvent, type StageBossKind, type StageBossState,
} from "./stageboss";

export interface StageFightWorld {
  player(): THREE.Vector3;
  centre(): THREE.Vector3;
  /** Daño al jugador con el mismo aviso y resistencias que el resto del juego. */
  hit(dmg: number, kind: "melee" | "orb" | "explosive"): void;
  /** Crea una parte (nódulo, condensador o clon) en el sitio que le toque; ya colocada por el jefe. */
  spawnPart(kind: "nodule" | "condenser" | "mirror", hp: number): Dummy | null;
  announce(key: string): void;
  phaseBlow?(n: number): void;
  /** Radio útil de la sala (m). */
  radius: number;
}

/** Color de cada ataque: bilis, energía del reactor, fuego del salto y filo del zarpazo. */
const COL = { vomit: 0x9ac83a, stripe: 0x4aa8ff, slam: 0xff7a2a, claw: 0xff4a2a } as const;
const _losA = new THREE.Vector3(), _losB = new THREE.Vector3();
// (en stageboss.ts el default de `span` es STAGE.overcharge.stripeSpan y TS infiere el literal 26; se ensancha aquí sin tocar stageboss.ts)
const inStripeSpan = inStripe as (px: number, cx: number, lane: number, width: number, pz: number, cz: number, span: number) => boolean;

/**
 * Pelea de un jefe de etapa. `update` lee el daño que han recibido el cuerpo y sus partes, avanza la máquina de
 * estados, coloca lo que se ve y aplica los ataques que tocan al jugador.
 */
export class StageBossFight {
  state: StageBossState;
  private readonly g = new THREE.Group();
  private readonly parts: (Dummy | null)[] = [];
  private readonly lastPart: number[] = [];
  private lastBody: number;
  private clone: Dummy | null = null;
  private lastClone = 0;
  private readonly spots: GroundMark[] = [];
  private readonly lanes: GroundMark[] = [];
  private readonly slam: GroundMark;
  private readonly claw: GroundMark;
  private hitDone = false;
  private slamAt = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private boss: Dummy, readonly kind: StageBossKind, private w: StageFightWorld, seed: number) {
    this.state = newStageBoss(kind, seed, Math.max(1, boss.layers[0].max));
    this.lastBody = boss.health;
    this.scene.add(this.g);
    boss.chase = null;
    // Charcos de la vomitoria (6 máx.) y aros del salto
    for (let i = 0; i < 6; i++) {
      const m = groundDisc(STAGE.carrion.vomitRadius, 0xff8a2a);
      m.position.y = 0.04; m.visible = false; this.g.add(m); this.spots.push(m);
    }
    // Franjas del reactor (3): cajas largas que cruzan la sala
    for (let i = 0; i < 3; i++) {
      const m = groundStripe(STAGE.overcharge.stripeWidth, this.w.radius * 2, 0x7ad8ff);
      m.position.y = 0.05; m.visible = false; this.g.add(m); this.lanes.push(m);
    }
    this.slam = groundDisc(STAGE.butcher.slamRadius, 0xff6a2a);
    this.slam.position.y = 0.05; this.slam.visible = false; this.g.add(this.slam);
    this.claw = groundFan(4, 0xff5a2a, Math.PI / 3);
    this.claw.visible = false; this.g.add(this.claw);
    this.spawnParts();
    if (this.state.clone) this.spawnClone(this.state.clone.hp);
  }

  get dead() { return this.state.dead; }

  private centre() { return this.w.centre(); }

  /** Crea los muñecos de nódulos/condensadores según el estado. */
  private spawnParts() {
    this.parts.length = 0; this.lastPart.length = 0;
    this.state.parts.forEach((p, i) => {
      const d = p.alive ? this.w.spawnPart(this.kind === "carrion" ? "nodule" : "condenser", p.hp) : null;
      if (d) { d.chase = null; d.bar.style.display = "none"; }
      this.parts[i] = d; this.lastPart[i] = d ? d.health : 0;
    });
  }

  private spawnClone(hp: number) {
    const d = this.w.spawnPart("mirror", hp);
    if (d) {
      const pl = this.w.player;
      d.chase = { target: () => pl(), speed: 2.6, range: 1.7, interval: 1.2, damage: 0, onAttack: () => undefined, cd: 0 };
    }
    this.clone = d; this.lastClone = d ? d.health : 0;
  }

  update(dt: number) {
    const body = this.boss;
    // 1. Daño recibido (cuerpo, partes y clon) entra en la máquina de estados
    const bodyDmg = Math.max(0, this.lastBody - body.health); this.lastBody = body.health;
    const md: { index: number; amount: number }[] = [];
    this.parts.forEach((d, i) => {
      if (!d) return;
      const delta = Math.max(0, this.lastPart[i] - d.health); this.lastPart[i] = d.health;
      if (delta > 0) md.push({ index: i, amount: delta });
    });
    let cloneDmg = 0;
    if (this.clone) { cloneDmg = Math.max(0, this.lastClone - this.clone.health); this.lastClone = this.clone.health; }
    const pl = this.w.player();
    const r = stageBossStep(this.state, dt, {
      damageBody: bodyDmg, partDamage: md, cloneDamage: cloneDmg,
      player: { x: pl.x, z: pl.z }, boss: { x: body.group.position.x, z: body.group.position.z },
    });
    this.state = r.state;
    for (const ev of r.events) this.onEvent(ev);
    if (this.state.dead) {
      if (this.boss.alive) { this.boss.invulnerable = false; this.boss.damage(1e9, null, false, this.boss.center); }
      return;
    }

    // 2. Estado del cuerpo: invulnerabilidad, altura (verdugo en la pared) y vida sincronizada con la lógica
    const inv = stageBossInvulnerable(this.state);
    body.invulnerable = inv && !(this.kind === "butcher" && this.state.mode === "wall");
    for (const h of body.hitboxes) h.userData.zone = inv ? "shield" : "body";
    if (body.health !== this.state.hp) body.layers[0].value = Math.max(1, this.state.hp);
    if (this.kind === "butcher") { body.flyY = stageBossHeight(this.state); this.butcherMove(dt); }

    if (this.kind === "carrion") this.carrionGesto(dt);

    // 3. Partes en su órbita / suelo
    const c = this.centre();
    this.state.parts.forEach((p, i) => {
      const d = this.parts[i];
      if (!d) return;
      const rad = this.kind === "carrion" ? 4.1 : 3.2; // (las vainas, plantadas fuera del alcance de sus patas)
      d.group.position.set(c.x + Math.cos(p.angle) * rad, 0, c.z + Math.sin(p.angle) * rad);
      d.invulnerable = !p.alive;
    });

    // 4. Avisos en el suelo
    this.updateTelegraphs();

    // 5. Golpe de los ataques en su instante de fuego
    const a = this.state.attack;
    if (a && a.stage === "warn") this.warnFx(a, dt);
    if (a && a.stage === "fire" && !this.hitDone) { this.hitDone = true; this.hitFx(a); this.applyHit(a, pl); }
    if (!a || a.stage === "warn") this.hitDone = false;
  }

  /** La masa se encara despacio, echa los látigos atrás mientras avisa y los suelta al vomitar. */
  private carrionGesto(dt: number) {
    const b = this.boss, a = this.state.attack, p = this.w.player(), G = (b.gesto ??= { aviso: 0, golpe: 0 }), k = Math.min(1, dt * 9);
    const quiere = Math.atan2(p.x - b.group.position.x, p.z - b.group.position.z), d = Math.atan2(Math.sin(quiere - b.group.rotation.y), Math.cos(quiere - b.group.rotation.y)); b.group.rotation.y += Math.max(-dt * 0.9, Math.min(dt * 0.9, d));
    G.aviso += ((a?.stage === "warn" ? Math.min(1, (a.t / STAGE.warn) * 1.3) : 0) - G.aviso) * k; G.golpe = a?.stage === "fire" && !this.hitDone ? 1 : Math.max(0, G.golpe - dt * 2.2);
  }

  /** El verdugo pasea por las paredes (orbita) y se descuelga al suelo con un salto. */
  private butcherMove(dt: number) {
    const b = this.boss, c = this.centre(), m = this.state.mode;
    if (m === "wall" || m === "climb") {
      const a = this.state.t * 1.3, rad = Math.max(4, this.w.radius - 2.2);
      b.group.position.set(c.x + Math.cos(a) * rad, 0, c.z + Math.sin(a) * rad);
      b.chase = null;
    } else if (m === "down") {
      b.chase = null;
    } else {
      const pl = this.w.player;
      b.chase = b.chase ?? { target: () => pl(), speed: 2.4, range: 2.6, interval: 2, damage: 0, onAttack: () => undefined, cd: 0 };
      void dt;
    }
  }

  private updateTelegraphs() {
    const a = this.state.attack;
    for (const m of this.spots) m.visible = false;
    for (const m of this.lanes) m.visible = false;
    this.slam.visible = false; this.claw.visible = false;
    if (!a) return;
    const warn = a.stage === "warn", k = warn ? a.t / STAGE.warn : 1;
    const col = warn ? 0xffa040 : 0xff4a2a, pinta = (m: GroundMark) => { m.visible = true; m.material.color.setHex(col); groundTick(m, k, this.state.t, !warn); };
    // (los avisos van sobre el suelo real de la sala: en las salas elevadas el 0,05 los dejaría bajo la plataforma)
    const gy = this.floor + 0.06;
    if (a.kind === "vomit") {
      a.spots.forEach((p, i) => {
        const m = this.spots[i]; if (!m) return;
        pinta(m); m.position.set(p.x, gy, p.z);
      });
    } else if (a.kind === "stripe") {
      const c = this.centre();
      a.lanes.forEach((lane, i) => {
        const m = this.lanes[i]; if (!m) return;
        pinta(m); m.position.set(c.x + lane, gy, c.z);
      });
    } else if (a.kind === "slam") {
      if (warn && !this.slam.visible) {
        const c = this.centre(), p = this.w.player();
        const d = Math.min(Math.max(1, this.w.radius - 2), Math.hypot(p.x - c.x, p.z - c.z));
        const ang = Math.atan2(p.z - c.z, p.x - c.x);
        this.slamAt.set(c.x + Math.cos(ang) * d, 0, c.z + Math.sin(ang) * d);
      }
      pinta(this.slam); this.slam.position.set(this.slamAt.x, gy, this.slamAt.z);
    } else if (a.kind === "claw" || a.kind === "lunge") {
      // Abanico delante del jefe: el mismo ángulo y alcance que el golpe
      const b = this.boss.group.position;
      pinta(this.claw); groundSize(this.claw, a.radius || 4); this.claw.position.set(b.x, gy, b.z);
      this.claw.rotation.y = -a.angle;
    }
  }

  /** Altura del suelo de la sala bajo el jefe. */ private get floor() {
    if (!this.boss.kind.fly) return this.boss.group.position.y;
    return (this.floorY ??= sueloBajo(this.boss.group.position)); // (el reactor sube y baja al flotar: restando su altura, la mitad del tiempo las franjas quedaban bajo el suelo)
  }
  private floorY: number | null = null;
  /** Lo que se cuece durante el aviso: burbujeo en los charcos, chispas en las franjas y polvo que tiembla bajo el salto. */
  private warnFx(a: BossAttack, dt: number) {
    const F = animeFx(this.scene), y = this.floor, c = this.centre(), at = (x: number, z: number, h = 0) => new THREE.Vector3(x, y + h, z);
    if (a.kind === "vomit") { for (const s of a.spots) if (Math.random() < dt * 5) F.humo(at(s.x, s.z, 0.15), STAGE.carrion.vomitRadius * 0.3, 1, 0x8a9a3a, 0.7, 0.3);
      const k = (a.t / STAGE.warn - 0.45) / 0.55; if (k > 0) for (const s of a.spots) { const t = Math.min(1, k), m = this.boca(); F.humo(at(m.x + (s.x - m.x) * t, m.z + (s.z - m.z) * t, (1 - t) * 1.5 + Math.sin(t * Math.PI) * 2.6), 0.32, 1, 0x9ac83a, 0.35, 0.05); } } // (la bilis vuela en arco del hocico al charco)
    else if (a.kind === "stripe") { const R = this.w.radius; for (const l of a.lanes) if (Math.random() < dt * 6) { const z = c.z + (Math.random() * 2 - 1) * R; F.rayo(at(c.x + l, z, 0.06), at(c.x + l + (Math.random() - 0.5), z + (Math.random() - 0.5) * 3, 0.1), COL.stripe, { ancho: 0.02, vida: 0.12, ramas: 1, golpe: false }); } }
    else if (a.kind === "slam") { if (Math.random() < dt * 12) { const g = Math.random() * Math.PI * 2, r = Math.random() * STAGE.butcher.slamRadius; F.escombro(at(this.slamAt.x + Math.cos(g) * r, this.slamAt.z + Math.sin(g) * r, 0.05), 0.25, 1, y); } }
    else { // zarpazo y embestida: chispas que corren por el filo del abanico, cada vez más juntas, y polvo de la zancada
      const b = this.boss.group.position, r = a.radius || 4, k = Math.min(1, a.t / STAGE.warn), borde = (g: number, d: number, h: number) => at(b.x + Math.cos(a.angle + g) * d, b.z + Math.sin(a.angle + g) * d, h), M = Math.PI / 3;
      if (Math.random() < dt * (7 + 16 * k)) { const g = (Math.random() * 2 - 1) * M; F.rayo(borde(g, r * 0.94, 0.06), borde(g + (Math.random() < 0.5 ? -1 : 1) * 0.24, r * 0.94, 0.1), COL.claw, { ancho: 0.018 + 0.02 * k, vida: 0.14, ramas: 1, golpe: false }); }
      if (Math.random() < dt * 9 * k) F.humo(borde((Math.random() * 2 - 1) * 2.6, 0.8, 0.12), 0.5, 1, 0x8c8478, 0.6, 0.4);
    }
  }
  /** Hocico de la masa: por delante del cuerpo. */
  private boca() { const g = this.boss.group; return new THREE.Vector3(g.position.x + Math.sin(g.rotation.y) * 1.5, 0, g.position.z + Math.cos(g.rotation.y) * 1.5); }
  /** El golpe: solo se ve; quién sale herido lo decide `applyHit`. */
  private hitFx(a: BossAttack) {
    const F = animeFx(this.scene), y = this.floor, c = this.centre(), b = this.boss.group.position, at = (x: number, z: number, h = 0) => new THREE.Vector3(x, y + h, z);
    if (a.kind === "vomit") for (const s of a.spots) { F.explosion(at(s.x, s.z, 0.25), COL.vomit, STAGE.carrion.vomitRadius); }
    else if (a.kind === "stripe") {
      const R = this.w.radius; // (la franja entera se enciende: columnas a lo largo y un arco de punta a punta)
      for (const l of a.lanes) { const x = c.x + l; F.rayo(at(x, c.z - R, 0.5), at(x, c.z + R, 0.5), COL.stripe, { ancho: 0.1, vida: 0.4, ramas: 6, quiebro: 0.04, golpe: false }); for (let i = 0; i < 5; i++) { const p = at(x, c.z - R + ((i + 0.5) / 5) * 2 * R); F.luego(i * 0.03, () => { F.haz(p, p.clone().setY(y + 3.4), COL.stripe, STAGE.overcharge.stripeWidth * 0.22, 0.45); F.descarga(p.clone().setY(y + 0.4), COL.stripe, 0.8, 2); }); } }
    } else if (a.kind === "slam") { const p = at(this.slamAt.x, this.slamAt.z), r = STAGE.butcher.slamRadius; F.onda(p, COL.slam, r, "polvo"); F.anillo(p, COL.slam, r); F.quemado(p, COL.slam, r * 0.7); F.escombro(p, r * 0.5, 14, y); F.lineas(p.clone().setY(y + 0.2), COL.slam, r, 8, 0.7); F.impacto(p.clone().setY(y + 0.4), COL.slam, 1.6); }
    else if (a.kind === "claw" || a.kind === "lunge") {
      const r = a.radius || 4, dir = new THREE.Vector3(Math.cos(a.angle), 0, Math.sin(a.angle)), side = new THREE.Vector3(-dir.z, 0, dir.x), h = 1.1; // (tres tajos que barren delante, de lado a lado)
      for (let i = 0; i < 3; i++) { const o = (i - 1) * 0.38, p = at(b.x, b.z, h + o * 0.8).addScaledVector(dir, r * 0.45 + o * 0.5); F.luego(i * 0.035, () => F.haz(p.clone().addScaledVector(side, -r * 0.45).setY(p.y + 0.55), p.clone().addScaledVector(side, r * 0.45).setY(p.y - 0.55), COL.claw, 0.07, 0.24)); }
      F.impacto(at(b.x, b.z, h).addScaledVector(dir, r * 0.5), COL.claw, 1.1); F.lineas(at(b.x, b.z, h).addScaledVector(dir, r * 0.5), COL.claw, r * 0.5, 6);
    }
  }

  /** ¿Llega el golpe sin cobertura de por medio? Segmento a la altura del pecho entre el origen del ataque y el jugador. */
  private sees(x: number, z: number, p: THREE.Vector3): boolean {
    return !segmentBlocked(_losA.set(x, this.floor + 1.2, z), _losB.set(p.x, p.y + 1.2, p.z));
  }

  private applyHit(a: BossAttack, p: THREE.Vector3) {
    const c = this.centre(), b = this.boss.group.position;
    if (a.kind === "vomit") { // (el charco no es persistente: el daño es un estallido único en el instante de fuego, así que la LOS se mira aquí)
      if (!this.sees(b.x, b.z, p)) return;
      for (const s of a.spots) if (Math.hypot(p.x - s.x, p.z - s.z) < STAGE.carrion.vomitRadius) { this.w.hit(STAGE.carrion.vomitDamage, "explosive"); break; }
    } else if (a.kind === "stripe") {
      if (a.lanes.some((lane) => inStripeSpan(p.x, c.x, lane, STAGE.overcharge.stripeWidth, p.z, c.z, this.w.radius * 2)) && this.sees(b.x, b.z, p)) this.w.hit(STAGE.overcharge.stripeDamage, "orb");
    } else if (a.kind === "slam") {
      if (Math.hypot(p.x - this.slamAt.x, p.z - this.slamAt.z) < STAGE.butcher.slamRadius && this.sees(this.slamAt.x, this.slamAt.z, p)) this.w.hit(STAGE.butcher.slamDamage, "explosive");
    } else if (a.kind === "claw" || a.kind === "lunge") { // (los dos pegan justo donde avisa el abanico: la embestida pegaba también por detrás)
      const d = Math.hypot(p.x - b.x, p.z - b.z), g = Math.atan2(p.z - b.z, p.x - b.x) - a.angle;
      const da = Math.abs(Math.atan2(Math.sin(g), Math.cos(g))), claw = a.kind === "claw", r = claw ? STAGE.butcher.clawReach : STAGE.polymorph.lungeReach;
      if (d < r && da < Math.PI / 3 && this.sees(b.x, b.z, p)) this.w.hit(claw ? STAGE.butcher.clawDamage : STAGE.polymorph.lungeDamage, "melee");
    }
  }

  private onEvent(ev: StageBossEvent) {
    switch (ev.type) {
      case "phase":
        this.w.announce(ev.n === 2 ? "sb.phase2" : "sb.phase3"); this.w.phaseBlow?.(ev.n); stageBossSfx(this.kind, "phase");
        break;
      case "partsRespawn": this.spawnParts(); stageBossSfx(this.kind, "phase"); break;
      case "part": { const d = this.parts[ev.i]; if (d) animeFx(this.scene).explosion(d.center, this.kind === "carrion" ? COL.vomit : COL.stripe, 1.6); stageBossSfx(this.kind, "break"); break; }
      case "down": this.w.announce("sb.down"); stageBossSfx(this.kind, "down"); break;
      case "up": break;
      case "form": stageBossSfx(this.kind, "clone"); break;
      case "clone":
        if (ev.alive) { this.spawnClone(ev.hp); }
        else { this.w.announce("sb.clone.down"); stageBossSfx(this.kind, "clone"); this.w.announce("sb.exposed"); }
        break;
      case "attack": stageBossSfx(this.kind, ev.stage === "warn" ? "warn" : "fire", ev.kind); break;
      case "dead": this.killProps(); animeFx(this.scene).explosion(this.boss.center, this.kind === "carrion" ? COL.vomit : this.kind === "butcher" ? COL.slam : COL.stripe, 5, { rayos: true }); stageBossSfx(this.kind, "death"); break;
      default: break;
    }
  }

  private killProps() {
    for (const m of [...this.spots, ...this.lanes, this.slam, this.claw]) m.visible = false;
  }

  dispose() {
    this.scene.remove(this.g);
    this.g.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat.dispose();
    });
  }
}