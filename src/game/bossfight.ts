// Lo que se ve y lo que duele de los jefes de etapa (la máquina de estados vive en stageboss.ts): la masa con sus
// nódulos, el verdugo que se sube a la pared, el engendro con condensadores y franjas del suelo, y el polymorph con su
// clon. Sin luces reales ni destellos: mallas aditivas y avisos en el suelo (mismo criterio que CoreBossFight).
import * as THREE from "three";
import type { Dummy } from "./dummies";
import { stageBossSfx } from "./bossfx";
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

const flat = (color: number, opacity = 0.85) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
});

/**
 * Pelea de un jefe de etapa. `update` lee el daño que han recibido el cuerpo y sus partes, avanza la máquina de
 * estados, coloca lo que se ve y aplica los ataques que tocan al jugador.
 */
/** Sonda de coste de StageBossFight.update (solo medición, tools/boss-costes.ts): apagada
 *  por defecto; encendida subdivide el tick por tramos reales. */
export const stageProbe = {
  on: false,
  dmgMs: 0, stepMs: 0, eventsMs: 0, bodyMs: 0, partsMs: 0, telegraphMs: 0, hitMs: 0,
  totalMs: 0, calls: 0,
  reset() {
    this.dmgMs = this.stepMs = this.eventsMs = this.bodyMs = this.partsMs = this.telegraphMs = this.hitMs = 0;
    this.totalMs = this.calls = 0;
  },
};

export class StageBossFight {
  state: StageBossState;
  private readonly g = new THREE.Group();
  private readonly parts: (Dummy | null)[] = [];
  private readonly lastPart: number[] = [];
  private lastBody: number;
  private clone: Dummy | null = null;
  private lastClone = 0;
  private readonly spots: THREE.Mesh[] = [];
  private readonly lanes: THREE.Mesh[] = [];
  private readonly slam: THREE.Mesh;
  private readonly claw: THREE.Mesh;
  private hitDone = false;
  private slamAt = new THREE.Vector3();

  constructor(private scene: THREE.Scene, private boss: Dummy, readonly kind: StageBossKind, private w: StageFightWorld, seed: number) {
    this.state = newStageBoss(kind, seed, Math.max(1, boss.layers[0].max));
    this.lastBody = boss.health;
    this.scene.add(this.g);
    boss.chase = null;
    // Charcos de la vomitoria (6 máx.) y aros del salto
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), flat(0xff8a2a, 0.4));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.04; m.visible = false; this.g.add(m); this.spots.push(m);
    }
    // Franjas del reactor (3): cajas largas que cruzan la sala
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(STAGE.overcharge.stripeWidth, this.w.radius * 2), flat(0x7ad8ff, 0.32));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.visible = false; this.g.add(m); this.lanes.push(m);
    }
    this.slam = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), flat(0xff6a2a, 0.5));
    this.slam.rotation.x = -Math.PI / 2; this.slam.position.y = 0.05; this.slam.visible = false; this.g.add(this.slam);
    this.claw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 5), flat(0xff5a2a, 0.35));
    this.claw.rotation.x = -Math.PI / 2; this.claw.visible = false; this.g.add(this.claw);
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
    const st0 = stageProbe.on ? performance.now() : 0; let stL = st0;
    const stMark = stageProbe.on ? (k: "dmgMs" | "stepMs" | "eventsMs" | "bodyMs" | "partsMs" | "telegraphMs" | "hitMs") => { const t = performance.now(); stageProbe[k] += t - stL; stL = t; } : null;
    const stEnd = stageProbe.on ? () => { stageProbe.totalMs += performance.now() - st0; stageProbe.calls++; } : null;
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
    stMark?.("dmgMs");
    const pl = this.w.player();
    const r = stageBossStep(this.state, dt, { damageBody: bodyDmg, partDamage: md, cloneDamage: cloneDmg, player: { x: pl.x, z: pl.z } });
    this.state = r.state;
    stMark?.("stepMs");
    for (const ev of r.events) this.onEvent(ev);
    stMark?.("eventsMs");
    if (this.state.dead) {
      if (this.boss.alive) { this.boss.invulnerable = false; this.boss.damage(1e9, null, false, this.boss.center); }
      stMark?.("bodyMs"); stMark?.("partsMs"); stMark?.("telegraphMs"); stMark?.("hitMs"); stEnd?.();
      return;
    }

    // 2. Estado del cuerpo: invulnerabilidad, altura (verdugo en la pared) y vida sincronizada con la lógica
    const inv = stageBossInvulnerable(this.state);
    body.invulnerable = inv && !(this.kind === "butcher" && this.state.mode === "wall");
    for (const h of body.hitboxes) h.userData.zone = inv ? "shield" : "body";
    if (body.health !== this.state.hp) body.layers[0].value = Math.max(1, this.state.hp);
    if (this.kind === "butcher") { body.flyY = stageBossHeight(this.state); this.butcherMove(dt); }

    stMark?.("bodyMs");
    // 3. Partes en su órbita / suelo
    const c = this.centre();
    this.state.parts.forEach((p, i) => {
      const d = this.parts[i];
      if (!d) return;
      const rad = this.kind === "carrion" ? 2.6 : 3.2;
      d.group.position.set(c.x + Math.cos(p.angle) * rad, this.kind === "carrion" ? 1.15 + Math.sin(this.state.t * 2 + i) * 0.1 : 0, c.z + Math.sin(p.angle) * rad);
      d.invulnerable = !p.alive;
    });

    stMark?.("partsMs");
    // 4. Avisos en el suelo
    this.updateTelegraphs();

    stMark?.("telegraphMs");
    // 5. Golpe de los ataques en su instante de fuego
    const a = this.state.attack;
    if (a && a.stage === "fire" && !this.hitDone) { this.hitDone = true; this.applyHit(a, pl); }
    if (!a || a.stage === "warn") this.hitDone = false;
    stMark?.("hitMs"); stEnd?.();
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
    const warn = a.stage === "warn";
    const col = warn ? 0xffa040 : 0xff4a2a;
    // (los avisos van sobre el suelo real de la sala: en las salas elevadas el 0,05 los dejaría bajo la plataforma)
    const gy = this.boss.group.position.y - (this.boss.kind.fly ?? 0) + 0.06;
    if (a.kind === "vomit") {
      a.spots.forEach((p, i) => {
        const m = this.spots[i]; if (!m) return;
        m.visible = true; m.position.set(p.x, gy, p.z); m.scale.setScalar(STAGE.carrion.vomitRadius);
        (m.material as THREE.MeshBasicMaterial).color.setHex(col);
        (m.material as THREE.MeshBasicMaterial).opacity = warn ? 0.3 + 0.1 * Math.sin(this.state.t * 8) : 0.6;
      });
    } else if (a.kind === "stripe") {
      const c = this.centre();
      a.lanes.forEach((lane, i) => {
        const m = this.lanes[i]; if (!m) return;
        m.visible = true; m.position.set(c.x + lane, gy, c.z);
        (m.material as THREE.MeshBasicMaterial).color.setHex(col);
        (m.material as THREE.MeshBasicMaterial).opacity = warn ? 0.25 + 0.1 * Math.sin(this.state.t * 9) : 0.55;
      });
    } else if (a.kind === "slam") {
      if (warn && !this.slam.visible) {
        const c = this.centre(), p = this.w.player();
        const d = Math.min(Math.max(1, this.w.radius - 2), Math.hypot(p.x - c.x, p.z - c.z));
        const ang = Math.atan2(p.z - c.z, p.x - c.x);
        this.slamAt.set(c.x + Math.cos(ang) * d, 0, c.z + Math.sin(ang) * d);
      }
      this.slam.visible = true; this.slam.position.set(this.slamAt.x, gy, this.slamAt.z);
      this.slam.scale.setScalar(STAGE.butcher.slamRadius);
      (this.slam.material as THREE.MeshBasicMaterial).color.setHex(col);
    } else if (a.kind === "claw" || a.kind === "lunge") {
      // Raia fina desde el jefe en la dirección del zarpazo
      const b = this.boss.group.position, reach = a.radius || 4;
      this.claw.visible = true;
      this.claw.position.set(b.x + Math.cos(a.angle) * reach / 2, gy, b.z + Math.sin(a.angle) * reach / 2);
      this.claw.rotation.z = -a.angle;
      this.claw.rotation.x = -Math.PI / 2;
      (this.claw.material as THREE.MeshBasicMaterial).color.setHex(col);
    }
  }

  private applyHit(a: BossAttack, p: THREE.Vector3) {
    const c = this.centre();
    if (a.kind === "vomit") {
      for (const s of a.spots) if (Math.hypot(p.x - s.x, p.z - s.z) < STAGE.carrion.vomitRadius) { this.w.hit(STAGE.carrion.vomitDamage, "explosive"); break; }
    } else if (a.kind === "stripe") {
      if (a.lanes.some((lane) => inStripe(p.x, c.x, lane))) this.w.hit(STAGE.overcharge.stripeDamage, "orb");
    } else if (a.kind === "slam") {
      if (Math.hypot(p.x - this.slamAt.x, p.z - this.slamAt.z) < STAGE.butcher.slamRadius) this.w.hit(STAGE.butcher.slamDamage, "explosive");
    } else if (a.kind === "claw") {
      const b = this.boss.group.position, d = Math.hypot(p.x - b.x, p.z - b.z);
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(p.z - b.z, p.x - b.x) - a.angle), Math.cos(Math.atan2(p.z - b.z, p.x - b.x) - a.angle)));
      if (d < STAGE.butcher.clawReach && da < Math.PI / 3) this.w.hit(STAGE.butcher.clawDamage, "melee");
    } else if (a.kind === "lunge") {
      const b = this.boss.group.position;
      if (Math.hypot(p.x - b.x, p.z - b.z) < STAGE.polymorph.lungeReach) this.w.hit(STAGE.polymorph.lungeDamage, "melee");
    }
  }

  private onEvent(ev: StageBossEvent) {
    switch (ev.type) {
      case "phase":
        this.w.announce(ev.n === 2 ? "sb.phase2" : "sb.phase3"); this.w.phaseBlow?.(ev.n); stageBossSfx(this.kind, "phase");
        break;
      case "partsRespawn": this.spawnParts(); stageBossSfx(this.kind, "phase"); break;
      case "part": stageBossSfx(this.kind, "break"); break;
      case "down": this.w.announce("sb.down"); stageBossSfx(this.kind, "down"); break;
      case "up": break;
      case "form": stageBossSfx(this.kind, "clone"); break;
      case "clone":
        if (ev.alive) { this.spawnClone(ev.hp); }
        else { this.w.announce("sb.clone.down"); stageBossSfx(this.kind, "clone"); this.w.announce("sb.exposed"); }
        break;
      case "attack": stageBossSfx(this.kind, ev.stage === "warn" ? "warn" : "fire"); break;
      case "dead": this.killProps(); stageBossSfx(this.kind, "death"); break;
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