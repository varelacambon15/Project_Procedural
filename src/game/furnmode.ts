// Modo de colocación libre del mobiliario del hall: fantasma que sigue la mirada, rejilla, giro, verde/rojo,
// colocar, recoger y mover. Sin lógica de escena propia: el fantasma lo presta `hallprops` y las poses se validan
// con las matemáticas puras de `furnplace`.
import * as THREE from "three";
import { t } from "../i18n";
import { FURNITURE } from "./hallprops";
import { HALL_BLOCKERS, fits, isFloorFurniture, pickAt, snap, type FurnPose, type PlacedFurniture } from "./furnplace";

export interface FurnModeHooks {
  placed(): PlacedFurniture[];
  /** Sustituye las poses y refresca el hall (mueve grupos, colisionadores y puntos de uso). */
  setPlaced(p: PlacedFurniture[]): void;
  owned(): Set<string>;
  /** Clon semitransparente del mueble (material compartido para teñirlo). */
  ghost(id: string): THREE.Object3D | null;
  toast(s: string): void;
  save(): void;
  beep?(f: number, len: number): void;
}

/** Muebles del almacén (comprados, de suelo y sin colocar), en el orden del catálogo. */
export function storedFurniture(owned: Set<string>, placed: PlacedFurniture[]): string[] {
  const used = new Set(placed.map((p) => p.id));
  return FURNITURE.filter((f) => isFloorFurniture(f.id) && !used.has(f.id) && owned.has(f.id)).map((f) => f.id);
}

export class FurnMode {
  active = false;
  private sel = 0;
  private rot = 0;
  private ghost: THREE.Object3D | null = null;
  private ghostId: string | null = null;
  private mat: THREE.MeshBasicMaterial | null = null;
  private pose: FurnPose | null = null;
  private valid = false;
  private prevFire = true;
  private padRot = 0;
  private bar: HTMLDivElement;
  private touchBar: HTMLDivElement;
  private touchOn = false;

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, private hooks: FurnModeHooks) {
    this.bar = document.createElement("div"); this.bar.id = "furnbar"; this.bar.hidden = true;
    this.bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:center;padding:8px 10px;background:rgba(6,10,14,.86);font:13px monospace;color:#cfe8d8;pointer-events:none";
    this.touchBar = document.createElement("div"); this.touchBar.id = "furntouch"; this.touchBar.hidden = true;
    this.touchBar.style.cssText = "position:fixed;right:10px;bottom:64px;z-index:61;display:flex;gap:8px;pointer-events:auto";
    this.touchBar.innerHTML = `<button type="button" data-fb="l" style="width:44px;height:44px;border-radius:50%;border:1px solid #7aff9a;background:rgba(10,20,16,.8);color:#7aff9a;font:20px monospace">⟲</button>
      <button type="button" data-fb="r" style="width:44px;height:44px;border-radius:50%;border:1px solid #7aff9a;background:rgba(10,20,16,.8);color:#7aff9a;font:20px monospace">⟳</button>
      <button type="button" data-fb="place" style="width:44px;height:44px;border-radius:50%;border:1px solid #7aff9a;background:rgba(10,30,20,.85);color:#7aff9a;font:20px monospace">✓</button>
      <button type="button" data-fb="pick" style="width:44px;height:44px;border-radius:50%;border:1px solid #f2c040;background:rgba(30,24,10,.85);color:#f2c040;font:18px monospace">✋</button>
      <button type="button" data-fb="exit" style="width:44px;height:44px;border-radius:50%;border:1px solid #ff5a5a;background:rgba(30,10,10,.85);color:#ff5a5a;font:18px monospace">✕</button>`;
    document.body.append(this.bar, this.touchBar);
    this.touchOn = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    this.bar.addEventListener("click", (e) => {
      const s = (e.target as HTMLElement).closest<HTMLElement>("[data-fsel]");
      if (s) this.select(Number(s.dataset.fsel));
    });
    this.touchBar.addEventListener("pointerdown", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-fb]")?.dataset.fb;
      if (!b) return;
      e.preventDefault();
      if (b === "l") this.rotate(-1);
      else if (b === "r") this.rotate(1);
      else if (b === "place") this.place();
      else if (b === "pick") this.pick(false);
      else if (b === "exit") this.stop();
    });
  }

  /** Muestra los botones táctiles (si el dispositivo es táctil o si el juego los activa). */
  setTouch(on: boolean) { this.touchOn = on; this.touchBar.hidden = !this.active || !on; }
  private items() { return storedFurniture(this.hooks.owned(), this.hooks.placed()); }

  start(preselect?: string) {
    this.active = true; this.sel = 0; this.rot = 0; this.prevFire = true; this.padRot = 0;
    const items = this.items();
    if (preselect) { const i = items.indexOf(preselect); if (i >= 0) this.sel = i; }
    this.bar.hidden = false; this.touchBar.hidden = !this.touchOn;
    this.ghostId = null; this.refreshGhost(); this.render();
  }
  stop() {
    if (!this.active) return;
    this.active = false; this.bar.hidden = true; this.touchBar.hidden = true;
    this.clearGhost(); this.hooks.save();
  }
  private clearGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost);
    this.mat?.dispose(); this.mat = null; this.ghost = null; this.ghostId = null;
  }
  private refreshGhost() {
    const id = this.items()[this.sel] ?? null;
    if (id === this.ghostId && this.ghost) return;
    this.clearGhost(); this.ghostId = id; this.pose = null; this.valid = false;
    if (!id) return;
    this.ghost = this.hooks.ghost(id);
    if (this.ghost) {
      this.ghost.visible = false; this.scene.add(this.ghost);
      this.mat = (this.ghost.userData.ghostMat as THREE.MeshBasicMaterial | undefined) ?? null;
    }
  }
  private select(i: number) {
    const n = this.items().length; if (!n) return;
    this.sel = ((i % n) + n) % n; this.refreshGhost(); this.render();
  }
  rotate(dir: number) { this.rot = (this.rot + dir * 15 + 360) % 360; }

  /** Punto del suelo bajo la mirada (máximo 8 m) ajustado a la rejilla; null si no se mira al suelo. */
  private aim(): FurnPose | null {
    const o = this.camera.getWorldPosition(new THREE.Vector3()), dir = this.camera.getWorldDirection(new THREE.Vector3());
    if (dir.y > -0.02) return null;
    const d = Math.min(8, -o.y / dir.y);
    if (!(d > 0) || d > 8) return null;
    const p = o.addScaledVector(dir, d);
    return snap(p.x, p.z, this.rot);
  }

  tick(f: { fire: boolean; swap: boolean; interact: boolean; reload: boolean; inspect: boolean; pause: boolean; digit?: number }, edges: boolean[], pad: Gamepad | null) {
    if (!this.active) return;
    if (f.digit) this.select(f.digit - 1);
    if (f.swap) this.rotate(-1);
    if (f.interact) this.rotate(1);
    const lt = (pad?.buttons[6]?.value ?? 0) > 0.5, rt = (pad?.buttons[7]?.value ?? 0) > 0.5;
    const pr = lt ? -1 : rt ? 1 : 0;
    if (pr && pr !== this.padRot) this.rotate(pr);
    this.padRot = pr;
    const fire = f.fire || !!edges[0];
    if (fire && !this.prevFire) this.place();
    this.prevFire = fire;
    if (f.reload || edges[2]) this.pick(false);
    if (f.inspect) this.pick(true);
    if (f.pause || edges[1]) { this.stop(); return; }

    const pose = this.aim();
    this.pose = pose;
    if (!this.ghost || !pose) { if (this.ghost) this.ghost.visible = false; this.valid = false; this.render(); return; }
    this.ghost.visible = true;
    this.ghost.position.set(pose.x, 0, pose.z);
    this.ghost.rotation.y = pose.rot * Math.PI / 180;
    this.valid = !!this.ghostId && fits(this.ghostId, pose, this.hooks.placed(), HALL_BLOCKERS);
    this.mat?.color.set(this.valid ? 0x7aff9a : 0xff5a5a);
    this.render();
  }

  private place() {
    const id = this.ghostId, pose = this.pose;
    if (!id || !pose || !this.valid) { this.hooks.toast(t("fs.noFit")); this.hooks.beep?.(180, 0.1); return; }
    this.hooks.setPlaced([...this.hooks.placed().filter((p) => p.id !== id), { id, ...pose }]);
    this.hooks.toast(t("fs.placedOk", { n: t(`fs.n.${id}`) })); this.hooks.beep?.(880, 0.08);
    this.sel = 0; this.refreshGhost(); this.render();
  }
  /** Recoge el mueble mirado (vuelve al almacén); `move` lo deja listo para colocarlo en otro sitio. */
  private pick(move: boolean) {
    const pose = this.aim(); if (!pose) return;
    const hit = pickAt(pose.x, pose.z, this.hooks.placed());
    if (!hit) { this.hooks.toast(t("fs.nothing")); return; }
    this.hooks.setPlaced(this.hooks.placed().filter((p) => p.id !== hit.id));
    this.rot = hit.rot;
    const items = this.items(), i = items.indexOf(hit.id);
    this.sel = i >= 0 ? i : 0; this.ghostId = null; this.refreshGhost();
    this.hooks.toast(t(move ? "fs.moveOk" : "fs.picked", { n: t(`fs.n.${hit.id}`) }));
    this.hooks.beep?.(520, 0.07);
    this.render();
  }

  private render() {
    const items = this.items();
    const slots = items.slice(0, 9).map((id, i) => `<span data-fsel="${i}" style="pointer-events:auto;padding:4px 7px;border:1px solid ${i === this.sel ? "#7aff9a" : "rgba(255,255,255,.18)"};border-radius:4px;opacity:${i === this.sel ? 1 : 0.7}"><kbd>${i + 1}</kbd> ${t(`fs.n.${id}`)}</span>`).join("");
    const state = this.pose ? (this.valid ? t("fs.ok") : t("fs.noFit")) : "";
    this.bar.innerHTML = `<b style="color:#7aff9a">${t("fs.modeTitle")}</b>${slots || `<span style="opacity:.7">${t("fs.storeEmpty")}</span>`}<span style="opacity:.75">${t("fs.modeHelp")}</span><span style="color:${this.valid ? "#7aff9a" : "#ff8a8a"}">${state}</span>`;
  }
}