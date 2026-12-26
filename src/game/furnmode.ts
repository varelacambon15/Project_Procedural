// Modo de colocación libre del mobiliario del hall: fantasma que sigue la mirada, rejilla, giro, verde/rojo,
// colocar, recoger y mover. Sin lógica de escena propia: el fantasma lo presta `hallprops` y las poses se validan
// con las matemáticas puras de `furnplace`.
// (nota t2≈260) HUD estilo Fallout 4: retícula de edición, pieza apuntada resaltada en ámbar, estado de colocación,
// teclas visibles abajo (elegir, girar, colocar, recoger, mover, guardar en almacén, rejilla) y rejilla opcional.
import * as THREE from "three";
import { t } from "../i18n";
import { FURNITURE } from "./hallprops";
import { bloqueosCon, fits, isFloorFurniture, pickAt, snap, type FurnPose, type FurnRect, type PlacedFurniture } from "./furnplace";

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

/** Botones de mando de la colocación que no pasan por `Frame`: ✚←/✚→ eligen pieza y ✚↑ alterna la rejilla (en este modo luz y mapa no se usan). */
export type FurnPadAction = "prev" | "next" | "grid";
export function furnPadActions(edges: readonly boolean[]): FurnPadAction[] {
  const out: FurnPadAction[] = [];
  if (edges[14]) out.push("prev");
  if (edges[15]) out.push("next");
  if (edges[12]) out.push("grid");
  return out;
}

const GREEN = "#7aff9a", RED = "#ff6a6a", AMBER = "#f2a541";

export class FurnMode {
  active = false;
  private sel = 0;
  private rot = 0;
  private grid = true;
  private ghost: THREE.Object3D | null = null;
  private ghostId: string | null = null;
  private mat: THREE.MeshBasicMaterial | null = null;
  /** Clon ámbar del mueble que se está apuntando (resaltado, como en Fallout 4). */
  private hi: THREE.Object3D | null = null;
  private hiId: string | null = null;
  private hiMat: THREE.MeshBasicMaterial | null = null;
  private pose: FurnPose | null = null;
  private valid = false;
  private aimPlaced: PlacedFurniture | null = null;
  private prevFire = true;
  private padRot = 0;
  private sig = "";
  private hud: HTMLDivElement;
  private bar: HTMLDivElement;
  private touchBar: HTMLDivElement;
  private reticle: HTMLDivElement;
  private touchOn = false;

  constructor(private scene: THREE.Scene, private camera: THREE.Camera, private hooks: FurnModeHooks) {
    // HUD superior: pieza elegida y estado de colocación (Fallout 4 enseña el objeto y si cabe).
    this.hud = document.createElement("div"); this.hud.id = "furnhud"; this.hud.hidden = true;
    // Barra inferior: teclas visibles y huecos 1–9 del almacén.
    this.bar = document.createElement("div"); this.bar.id = "furnbar"; this.bar.hidden = true;
    // Retícula de edición (cursor): anillo + punto, verde/rojo/ámbar según lo apuntado.
    this.reticle = document.createElement("div"); this.reticle.id = "furncursor"; this.reticle.hidden = true;
    this.reticle.innerHTML = `<i class="ring"></i><i class="dot"></i><i class="tk" style="--a:0deg"></i><i class="tk" style="--a:90deg"></i><i class="tk" style="--a:180deg"></i><i class="tk" style="--a:270deg"></i>`;
    // Botones táctiles (móvil y mando): girar, colocar, recoger y salir.
    this.touchBar = document.createElement("div"); this.touchBar.id = "furntouch"; this.touchBar.hidden = true;
    this.touchBar.innerHTML = `<button type="button" data-fb="l" aria-label="⟲">⟲</button>
      <button type="button" data-fb="r" aria-label="⟳">⟳</button>
      <button type="button" data-fb="place" aria-label="${t("fs.key.place")}">✓</button>
      <button type="button" data-fb="pick" aria-label="${t("fs.key.store")}">✋</button>
      <button type="button" data-fb="exit" aria-label="${t("fs.key.exit")}">✕</button>`;
    document.body.append(this.hud, this.bar, this.reticle, this.touchBar);
    this.touchOn = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    // Los clics se escuchan donde se pinta cada cosa: la barra lleva los huecos del almacén y el HUD superior
    // los botones «Guardar en almacén» y «Rejilla» (antes el listener vivía solo en la barra y esos dos
    // botones se pintaban sin nadie que los escuchara: clic sin efecto en ratón y táctil).
    const click = (e: Event) => {
      const tg = e.target as HTMLElement;
      const s = tg.closest<HTMLElement>("[data-fsel]");
      if (s) this.select(Number(s.dataset.fsel));
      const b = tg.closest<HTMLElement>("[data-fb]")?.dataset.fb;
      if (b === "store") this.pick(false); else if (b === "grid") { this.grid = !this.grid; this.render(); }
    };
    this.bar.addEventListener("click", click);
    this.hud.addEventListener("click", click);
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
    // Teclas propias del modo: T rejilla, G guardar en el almacén.
    addEventListener("keydown", (e) => {
      if (!this.active) return;
      if (e.code === "KeyT") { e.preventDefault(); this.grid = !this.grid; this.hooks.beep?.(this.grid ? 760 : 420, 0.05); this.render(); }
      else if (e.code === "KeyG") { e.preventDefault(); this.pick(false); }
    });
  }

  /** Muestra los botones táctiles (si el dispositivo es táctil o si el juego los activa). */
  setTouch(on: boolean) { this.touchOn = on; this.touchBar.hidden = !this.active || !on; }
  private items() { return storedFurniture(this.hooks.owned(), this.hooks.placed()); }

  /** Lo ocupado al abrir el modo (los conjuntos sin comprar dejan su sitio libre). */ private bloqueos: FurnRect[] = [];
  start(preselect?: string) {
    this.bloqueos = bloqueosCon(this.hooks.owned());
    this.active = true; this.sel = 0; this.rot = 0; this.prevFire = true; this.padRot = 0;
    const items = this.items();
    if (preselect) { const i = items.indexOf(preselect); if (i >= 0) this.sel = i; }
    this.hud.hidden = false; this.bar.hidden = false; this.reticle.hidden = false;
    this.touchBar.hidden = !this.touchOn;
    this.ghostId = null; this.hiId = null; this.clearHi(); this.refreshGhost(); this.render(true);
  }
  stop() {
    if (!this.active) return;
    this.active = false; this.hud.hidden = true; this.bar.hidden = true; this.reticle.hidden = true; this.touchBar.hidden = true;
    this.clearGhost(); this.clearHi(); this.sig = ""; this.hooks.save();
  }
  private clearGhost() {
    if (!this.ghost) return;
    this.scene.remove(this.ghost);
    this.mat?.dispose(); this.mat = null; this.ghost = null; this.ghostId = null;
  }
  private clearHi() {
    if (!this.hi) return;
    this.scene.remove(this.hi);
    this.hiMat?.dispose(); this.hiMat = null; this.hi = null; this.hiId = null;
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
    const next = ((i % n) + n) % n;
    if (next === this.sel) return;
    this.sel = next; this.refreshGhost(); this.render(true);
  }
  rotate(dir: number) { this.rot = (this.rot + dir * 15 + 360) % 360; }

  /** Punto del suelo bajo la mirada (máximo 8 m); con la rejilla puesta se ajusta a 0,25 m y 15°. */
  private aim(): FurnPose | null {
    const o = this.camera.getWorldPosition(new THREE.Vector3()), dir = this.camera.getWorldDirection(new THREE.Vector3());
    if (dir.y > -0.02) return null;
    const d = Math.min(8, -o.y / dir.y);
    if (!(d > 0) || d > 8) return null;
    const p = o.addScaledVector(dir, d);
    if (!this.grid) return { x: p.x, z: p.z, rot: (this.rot % 360 + 360) % 360 };
    return snap(p.x, p.z, this.rot);
  }

  tick(f: { fire: boolean; swap: boolean; interact: boolean; reload: boolean; inspect: boolean; pause: boolean; digit?: number }, edges: boolean[], pad: Gamepad | null) {
    if (!this.active) return;
    if (f.digit) this.select(f.digit - 1);
    for (const a of furnPadActions(edges)) {
      if (a === "prev") this.select(this.sel - 1);
      else if (a === "next") this.select(this.sel + 1);
      else { this.grid = !this.grid; this.hooks.beep?.(this.grid ? 760 : 420, 0.05); }
    }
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
    this.aimPlaced = pose ? pickAt(pose.x, pose.z, this.hooks.placed()) : null;
    this.syncHi();

    if (!this.ghost || !pose) { if (this.ghost) this.ghost.visible = false; this.valid = false; this.render(); return; }
    this.ghost.visible = true;
    this.ghost.position.set(pose.x, 0, pose.z);
    this.ghost.rotation.y = pose.rot * Math.PI / 180;
    this.valid = !!this.ghostId && fits(this.ghostId, pose, this.hooks.placed(), this.bloqueos);
    this.mat?.color.set(this.valid ? 0x7aff9a : 0xff5a5a);
    this.render();
  }

  /** Resaltado ámbar del mueble ya colocado que se está apuntando (se recoge con R/G, se mueve con F). */
  private syncHi() {
    const hit = this.aimPlaced;
    if (!hit) { this.clearHi(); return; }
    if (hit.id === this.hiId && this.hi) {
      this.hi.position.set(hit.x, 0, hit.z); this.hi.rotation.y = hit.rot * Math.PI / 180; this.hi.visible = true;
      return;
    }
    this.clearHi();
    this.hiId = hit.id;
    this.hi = this.hooks.ghost(hit.id);
    if (!this.hi) return;
    const mat = new THREE.MeshBasicMaterial({ color: 0xf2a541, transparent: true, opacity: 0.5, depthWrite: false });
    this.hiMat = mat;
    this.hi.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = mat; });
    this.hi.position.set(hit.x, 0, hit.z); this.hi.rotation.y = hit.rot * Math.PI / 180;
    this.scene.add(this.hi);
  }

  private place() {
    const id = this.ghostId, pose = this.pose;
    if (!id || !pose || !this.valid) { this.hooks.toast(t("fs.noFit")); this.hooks.beep?.(180, 0.1); return; }
    this.hooks.setPlaced([...this.hooks.placed().filter((p) => p.id !== id), { id, ...pose }]);
    this.hooks.toast(t("fs.placedOk", { n: t(`fs.n.${id}`) })); this.hooks.beep?.(880, 0.08);
    this.sel = 0; this.refreshGhost(); this.render(true);
  }
  /** Recoge el mueble mirado (vuelve al almacén); `move` lo deja listo para colocarlo en otro sitio. */
  private pick(move: boolean) {
    const pose = this.aim(); if (!pose) return;
    const hit = pickAt(pose.x, pose.z, this.hooks.placed());
    if (!hit) { this.hooks.toast(t("fs.nothing")); return; }
    this.hooks.setPlaced(this.hooks.placed().filter((p) => p.id !== hit.id));
    this.rot = hit.rot;
    const items = this.items(), i = items.indexOf(hit.id);
    this.sel = i >= 0 ? i : 0; this.ghostId = null; this.clearHi(); this.refreshGhost();
    this.hooks.toast(t(move ? "fs.moveOk" : "fs.picked", { n: t(`fs.n.${hit.id}`) }));
    this.hooks.beep?.(520, 0.07);
    this.render(true);
  }

  private render(force = false) {
    const items = this.items();
    const id = items[this.sel] ?? null;
    const hitId = this.aimPlaced?.id ?? null;
    const state = !id ? t("fs.storeEmpty") : this.pose ? (this.valid ? t("fs.ok") : t("fs.noFit")) : "";
    const sig = `${items.join(",")}|${this.sel}|${this.ghostId ?? ""}|${this.pose ? 1 : 0}|${this.valid}|${hitId}|${this.grid}`;
    if (!force && sig === this.sig) return;
    this.sig = sig;
    const key = (k: string, label: string) => `<span class="fh-k"><kbd>${k}</kbd>${label}</span>`;
    const slots = items.slice(0, 9).map((fid, i) => `<span data-fsel="${i}" class="fh-slot${i === this.sel ? " on" : ""}"><kbd>${i + 1}</kbd>${t(`fs.n.${fid}`)}</span>`).join("");
    const storeLabel = t("fs.key.store");
    const gridLabel = t(this.grid ? "fs.gridOn" : "fs.gridOff");
    this.bar.innerHTML = `<div class="fh-keys">${key("1–9 / ✚←→", t("fs.key.select"))}${key("Q/E", t("fs.key.rotate"))}${key(t("fs.key.click"), t("fs.key.place"))}${key("R", t("fs.key.pick"))}${key("F", t("fs.key.move"))}${key("G", storeLabel)}${key("T / ✚↑", gridLabel)}${key("Esc", t("fs.key.exit"))}</div>
      <div class="fh-slots">${slots || `<span class="fh-empty">${t("fs.storeEmpty")}</span>`}</div>`;
    const status = hitId ? t("fs.hudHit", { n: t(`fs.n.${hitId}`) }) : state;
    const statusColor = hitId || !this.pose ? AMBER : this.valid ? GREEN : RED;
    this.hud.innerHTML = `<div class="fh-head">${t("fs.modeTitle")}</div>
      <div class="fh-name">${id ? t(`fs.n.${id}`) : t("fs.none")}</div>
      <div class="fh-status" style="color:${statusColor}">${status}</div>
      <div class="fh-btns"><button type="button" data-fb="store" ${hitId ? "" : "disabled"}>${storeLabel}</button><button type="button" data-fb="grid" class="${this.grid ? "on" : ""}">${t("fs.key.grid")}: ${gridLabel}</button></div>`;
    // Retícula de edición: ámbar si apuntas a un mueble, verde/rojo si cabe/no cabe, atenuada si no hay nada.
    const color = hitId ? AMBER : !id || !this.pose ? "rgba(242,165,65,.55)" : this.valid ? GREEN : RED;
    this.reticle.style.setProperty("--rc", color);
    this.reticle.classList.toggle("hit", !!hitId);
    this.reticle.classList.toggle("bad", !hitId && !!id && !!this.pose && !this.valid);
  }
}