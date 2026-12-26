// Galería de tiro en el campo (contenido 03/12, punto 7): puesto para lanzar la ronda, doce blancos abatibles entre
// la línea de tiro y los muñecos de práctica (5,5–8,5 m), y el marcador de la ronda. La lógica está en `gallery.ts`.
// Sin luces reales: los blancos usan emisivos suaves.
import * as THREE from "three";
import { t } from "../i18n";
import { GALLERY, GalleryRound, type GKind, type GSpawn } from "./gallery";
import type { Interactable } from "./world";
import { Bin } from "./rangekit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface GalleryHooks {
  /** Puntos de un impacto (para el sonido y el número flotante). */ points(p: number, head: boolean, at: THREE.Vector3): void;
  /** Fin de la ronda: puntuación final. */ finished(r: GalleryRound): void;
  sound(kind: "start" | "raise" | "hit" | "armor" | "hostage" | "miss" | "end"): void;
}

const KIND_COLOR: Record<GKind, number> = { plate: 0xd8501a, fast: 0x1fa8c0, armored: 0x5a626c, hostage: 0xeef2f5 };

interface Slot { root: THREE.Group; pivot: THREE.Group; plate: THREE.Mesh; head: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshStandardMaterial; spawn: GSpawn | null; up: number; target: number }

export class GalleryFx {
  readonly console: Interactable;
  round: GalleryRound | null = null;
  private slots: Slot[] = [];
  private hud: HTMLDivElement;
  private flash = 0; private flashText = "";
  private hudSig = ""; // último innerHTML escrito: solo se reescribe si cambia (patrón coreMarkHud de main.ts: el texto solo varía con sec/score/mult o al entrar/salir el flash)

  constructor(scene: THREE.Scene, rangePt: (x: number, z: number) => THREE.Vector3, shootables: THREE.Object3D[], colliders: THREE.Box3[], private hooks: GalleryHooks) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: 0.6, metalness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a939c, roughness: 0.4, metalness: 0.6 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x2f7fd8 });
    const plateGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 20).rotateX(Math.PI / 2);
    const headGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14).rotateX(Math.PI / 2);
    const ringGeo = new THREE.TorusGeometry(0.17, 0.025, 6, 20);
    const faceGeo = mergeGeometries([plateGeo.clone().translate(0, 0.86, -0.03), headGeo.clone().translate(0, 1.21, -0.03)])!;
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const base = new Bin(); // (las bases no se mueven: salen fundidas, una malla por material)
    for (let i = 0; i < GALLERY.slots; i++) {
      const x = -14 + (28 / (GALLERY.slots - 1)) * i, d = 5.5 + (i % 3) * 1.5;
      const root = new THREE.Group(); root.position.copy(rangePt(x, -d)); scene.add(root);
      // Mecanismo: bastidor atornillado, eje con rodamientos, motorreductor, pistón de retorno y chapa blindada delante
      { const X = x, Z = -d;
        base.b("dark", 0.72, 0.05, 0.46, X, 0.025, Z); for (const e of [-0.32, 0.32]) for (const f of [-0.19, 0.19]) base.c("steel", 0.014, 0.02, X + e, 0.058, Z + f, 0, 0, 0, 6);
        base.b("paint", 0.74, 0.24, 0.03, X, 0.13, Z + 0.22, -0.28); base.b("orange", 0.74, 0.035, 0.034, X, 0.235, Z + 0.192, -0.28); for (const e of [-0.31, 0.31]) base.b("steel", 0.03, 0.16, 0.16, X + e, 0.12, Z + 0.13);
        base.c("steel", 0.018, 0.5, X, 0.14, Z, 0, 0, Math.PI / 2, 8); for (const e of [-0.14, 0.14]) { base.b("dark", 0.05, 0.13, 0.09, X + e, 0.1, Z); base.c("steel", 0.034, 0.055, X + e, 0.14, Z, 0, 0, Math.PI / 2, 10); }
        base.c("dark", 0.055, 0.16, X + 0.25, 0.115, Z - 0.02, 0, 0, Math.PI / 2, 12); base.c("steel", 0.06, 0.02, X + 0.18, 0.115, Z - 0.02, 0, 0, Math.PI / 2, 12); base.b("orange", 0.09, 0.05, 0.08, X + 0.25, 0.185, Z - 0.02);
        base.c("steel", 0.012, 0.16, X - 0.23, 0.1, Z - 0.07, 1.25, 0, 0, 8); base.c("dark", 0.02, 0.1, X - 0.23, 0.08, Z - 0.13, 1.25, 0, 0, 8); base.c("rubber", 0.009, 0.3, X + 0.3, 0.035, Z - 0.14, Math.PI / 2, 0, 0, 6); base.b("led", 0.03, 0.014, 0.02, X - 0.3, 0.056, Z - 0.17); }
      const pivot = new THREE.Group(); pivot.position.y = 0.14; root.add(pivot);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.05), steel); post.position.y = 0.43; pivot.add(post);
      const mat = new THREE.MeshStandardMaterial({ color: KIND_COLOR.plate, emissive: KIND_COLOR.plate, emissiveIntensity: 0.12, roughness: 0.7, metalness: 0.1 });
      const plate = new THREE.Mesh(plateGeo, hitMat); plate.position.set(0, 0.86, -0.03); pivot.add(plate);
      const head = new THREE.Mesh(headGeo, hitMat); head.position.set(0, 1.21, -0.03); pivot.add(head);
      // (19/12, rendimiento: la placa y la cabeza comparten material -mismo color siempre-; se ven como una sola malla y
      //  las dos de arriba siguen siendo los blancos con su superficie: material invisible, el rayo si las toca)
      const face = new THREE.Mesh(faceGeo, mat); face.castShadow = true; pivot.add(face);
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(0, 0.86, -0.05); ring.visible = false; pivot.add(ring);
      pivot.rotation.x = Math.PI / 2;               // abatido hacia el fondo
      const s: Slot = { root, pivot, plate, head, ring, mat, spawn: null, up: 0, target: 0 };
      plate.userData.onShot = () => this.onHit(s, false); head.userData.onShot = () => this.onHit(s, true);
      shootables.push(plate, head);
      this.slots.push(s);
    }
    { const bases = base.build("galeria_bases"), o = rangePt(0, 0), f = rangePt(0, -1).sub(o); bases.position.copy(o); bases.rotation.y = Math.atan2(-f.x, -f.z); scene.add(bases); }
    // Puesto de la galería: atril detrás de la línea de tiro, a la derecha de la entrada al campo
    const at = rangePt(9.5, 2.0), con = new THREE.Group(); con.position.copy(at); con.rotation.y = Math.PI; scene.add(con);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.55), dark); ped.position.y = 0.52; ped.castShadow = true; con.add(ped);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.65), steel); top.position.y = 1.08; top.rotation.x = -0.25; con.add(top);
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96; const g = cv.getContext("2d")!;
    g.fillStyle = "#0b0e10"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#ff8a2a"; g.fillRect(0, 0, 256, 6);
    g.font = "bold 26px monospace"; g.fillText(t("gl.sign"), 12, 44, 232); g.fillStyle = "#9fe3e8"; g.font = "16px monospace"; g.fillText(t("gl.sub"), 12, 76, 232);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.41), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); scr.position.set(0, 1.62, 0); con.add(scr);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), steel); pole.position.set(0, 1.3, -0.08); con.add(pole);
    colliders.push(new THREE.Box3(new THREE.Vector3(at.x - 0.5, 0, at.z - 0.33), new THREE.Vector3(at.x + 0.5, 1.1, at.z + 0.33)));
    this.console = { id: "gallery", position: at.clone(), radius: 2.0, label: "gallery", object: con };
    this.hud = document.createElement("div"); this.hud.className = "hud"; this.hud.id = "galleryhud"; this.hud.hidden = true;
    Object.assign(this.hud.style, { top: "64px", left: "50%", transform: "translateX(-50%)", font: "bold calc(18px * var(--tx, 1)) monospace", color: "#fff", textShadow: "0 1px 3px #000", textAlign: "center", whiteSpace: "nowrap" });
    document.body.appendChild(this.hud);
  }

  get active() { return !!this.round; }

  start(seed = (Math.random() * 2 ** 31) | 0) {
    this.round = new GalleryRound(seed);
    this.hudSig = ""; // ronda nueva: fuerza el refresco del HUD aunque el texto coincida con la ronda anterior
    for (const s of this.slots) { s.spawn = null; s.target = 0; }
    this.hooks.sound("start");
  }
  stop() {
    this.round = null; this.hud.hidden = true;
    for (const s of this.slots) { s.spawn = null; s.target = 0; }
  }

  update(dt: number, show: boolean) {
    for (const s of this.slots) {                    // animación de subir y bajar (0,15 s)
      s.up += Math.sign(s.target - s.up) * Math.min(Math.abs(s.target - s.up), dt / 0.15);
      s.pivot.rotation.x = (1 - s.up) * Math.PI / 2;
    }
    const r = this.round; if (!r) return;
    const ev = r.update(dt);
    for (const sp of ev.raise) {
      const s = this.slots[sp.slot]; s.spawn = sp; s.target = 1;
      const c = KIND_COLOR[sp.kind]; s.mat.color.setHex(c); s.mat.emissive.setHex(sp.kind === "hostage" ? 0x000000 : c);
      s.ring.visible = sp.kind === "hostage";
      this.hooks.sound("raise");
    }
    for (const l of ev.lower) {
      const s = this.slots[l.s.slot]; if (s.spawn?.id === l.s.id) { s.spawn = null; s.target = 0; }
      if (l.missed) this.hooks.sound("miss");
    }
    this.flash = Math.max(0, this.flash - dt);
    this.hud.hidden = !show;
    const sec = Math.ceil(r.timeLeft);
    // (mientras el flash decae el texto no varía: la firma usa flashText y flash>0, no el valor continuo, para no
    //  reescribir por fotograma — y ocultar solo toca `hidden`, barato, como en coreMarkHud)
    const html = `${t("gl.hud", { s: sec, p: r.score.toLocaleString(), m: r.mult.toFixed(1) })}${this.flash > 0 ? `<br><span style="color:${this.flashText.startsWith("-") ? "#ff6a5a" : "#ffd27a"}">${this.flashText}</span>` : ""}`;
    if (html !== this.hudSig) { this.hudSig = html; this.hud.innerHTML = html; }
    if (r.done) { this.hooks.sound("end"); this.hooks.finished(r); this.stop(); }
  }

  private onHit(s: Slot, head: boolean) {
    const r = this.round, sp = s.spawn; if (!r || !sp) return;
    const res = r.hit(sp.id, head); if (!res) return;
    if (!res.down) { s.mat.color.setHex(KIND_COLOR.plate); s.mat.emissive.setHex(KIND_COLOR.plate); this.hooks.sound("armor"); return; }
    s.spawn = null; s.target = 0;
    this.flashText = res.points > 0 ? `+${res.points}${head ? " ◎" : ""}` : `${res.points}`; this.flash = 0.8;
    this.hooks.sound(res.points < 0 ? "hostage" : "hit");
    this.hooks.points(res.points, head, s.plate.getWorldPosition(new THREE.Vector3()));
  }
}
