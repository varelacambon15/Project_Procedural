// Piezas comunes de la interfaz: ficha de arma, losetas, fotos de armas, visor 3D, cursor circular y navegación por
// direcciones (mando y teclado). Estética de terminal de la simulación (ver menus.css).
import { uiSound } from "../audio";
import { silhouetteOf } from "../silhouette";
import { VERSION_SILUETA, escribe, lee, resumen } from "./siluetas";
import { overPenalty } from "../progress";
import { GRENADE_RARITY, isMetered, type GrenadeSpec } from "../grenades";
import { STASIS } from "../timegrenade";
import { ARMOR_RARITY, shieldOf, type ArmorSpec } from "../armor";
import { GADGET_RARITY, type GadgetSpec } from "../gadgets";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { backdropTexture, studioSetup } from "../iconstudio";
import { keepPrograms } from "../gpukeep";
import { infoDe } from "../../weapons/generator";
import type { WeaponAssembler, WeaponMounts } from "../../weapons/assembler";
import type { StatKey, WeaponSpec } from "../../weapons/types";
import { archName, calName, holdName, damageText, effectCost, effectDesc, effectName, modeName, rarityName, className } from "../../weapons/labels";
import { displayName } from "../../weapons/naming";
import { t } from "../../i18n";
import type { Item } from "../inventory";
import { compareWeapons, diffClass, diffText, shotDamage } from "../weaponlist";
import { pickNext, type Dir } from "./navpick";
import { padText } from "../padicons";
export type { Dir } from "./navpick";

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Escapa texto del jugador (nombres elegidos) antes de meterlo en HTML. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const nameOf = (s: WeaponSpec) => esc(displayName(s));
export const eraName = (s: WeaponSpec) => t(`era.${s.era ?? "modern"}`);
/** Atajo visible: tecla de teclado y botón de mando (según el dispositivo en uso). */
export const keyHint = (kb: string, pad: string, label: string) => `<span class="hint" data-kb="${esc(kb)}" data-pad="${esc(pad)}"><kbd class="kb">${kb}</kbd><kbd class="pad">${padText(pad)}</kbd>${label}</span>`;

const STATS: [StatKey, (v: number) => string][] = [
  ["cadencia", (v) => `${Math.round(v)}${t("unit.rpm")}`],
  ["precision", (v) => `${Math.round(v)}`],
  ["alcance", (v) => `${Math.round(v)} ${t("unit.m")}`],
  ["manejo", (v) => `${Math.round(v)}`],
  ["cargador", (v) => `${Math.round(v)}`],
];

/**
 * Ficha de arma legible en 5 segundos: nombre, rareza, clase y era; daño grande; barras de estadísticas con la
 * diferencia (verde/rojo) respecto a `cmp`; y los efectos en una línea cada uno.
 */
/** Nivel del jugador (para avisar en la ficha de las armas de nivel superior). */
export const CARD = { playerLevel: 0 };
/** Barras de estadísticas con la marca de `cmp` y la diferencia numérica: se reutiliza en la vista previa del taller. */
export function statsHTML(s: WeaponSpec, cmp?: WeaponSpec | null) {
  const base = infoDe(s).base;
  const delta = (k: StatKey) => {
    if (!cmp) return `<span class="d"></span>`;
    const d = s.stats[k] - cmp.stats[k]; // (flecha, signo y color: se entiende también sin distinguir los colores)
    return `<span class="d ${diffClass(d)}">${diffText(d)}</span>`;
  };
  return STATS.map(([k, f]) => {
    const pct = Math.max(4, Math.min(100, (s.stats[k] / (k === "precision" || k === "manejo" ? 100 : base[k] * 1.8)) * 100));
    const cpct = cmp ? Math.max(4, Math.min(100, (cmp.stats[k] / (k === "precision" || k === "manejo" ? 100 : base[k] * 1.8)) * 100)) : null;
    return `<span class="k">${t(`stat.${k}`)}</span><span class="meter"><i style="width:${pct}%"></i>${cpct !== null ? `<b style="left:${cpct}%"></b>` : ""}</span><span class="v">${f(s.stats[k])}</span>${delta(k)}`;
  }).join("");
}
const pozoFx = (s: WeaponSpec) => s.pozo ? `<div class="fxs"><div class="fx pozo-${s.pozo}"><span class="ico">◆</span><div><b>${esc(t(`to.w.${s.pozo}`))}</b><small>${esc(t(`to.w.${s.pozo}.d`))}</small></div></div></div>` : "";
const fxList = (s: WeaponSpec) => pozoFx(s) + (s.effects.length ? `<div class="fxs">${s.effects.map((e) => `<div class="fx tier-${e.tier}"><span class="ico" style="color:${e.color}">${e.icon}</span><div><b style="color:${e.color}">${esc(effectName(e))}</b><small><span class="bonus">${esc(effectDesc(e))}</span>${effectCost(e) ? ` <span class="cost">${esc(effectCost(e))}</span>` : ""}</small></div></div>`).join("")}</div>` : `<div class="fxs none">${t("ui.noEffects")}</div>`);
/** Dos armas lado a lado: `a` es la referencia y `b` la que se mira. Cada cifra lleva ▲ en la que gana, y la diferencia
 *  de `b` va con flecha, signo y color. Arriba, el resumen: en cuántas cifras es mejor y en cuántas peor. */
export function compareCard(a: WeaponSpec, b: WeaponSpec, title = "") {
  const rows = compareWeapons(a, b), up = rows.filter((r) => r.win > 0).length, down = rows.filter((r) => r.win < 0).length;
  const head = (s: WeaponSpec, lab: string) => `<div class="cmph" style="--c:${s.rarity.color}"><span class="vs">${lab}</span><span class="nm">${nameOf(s)}</span><span class="rar">${rarityName(s)}</span><span class="meta">${className(s)} · ${t("label.lv")} ${s.level}</span></div>`;
  const unit = (k: string) => (k === "cadencia" ? t("unit.rpm") : k === "alcance" ? ` ${t("unit.m")}` : "");
  return `<div class="card wide cmpcard" style="--c:${b.rarity.color}">${head(a, title || t("cmp.ref"))}${head(b, t("cmp.this"))}
    <p class="cmpsum"><span class="up">▲ ${t("cmp.better", { n: up })}</span> <span class="down">▼ ${t("cmp.worse", { n: down })}</span></p>
    <div class="cmprows">${rows.map((r) => `<span class="k">${t(r.key === "dano" ? "cmp.shot" : `stat.${r.key}`)}</span><span class="v ${r.win < 0 ? "win" : ""}">${r.win < 0 ? "▲ " : ""}${r.a}${unit(r.key)}</span><span class="v ${r.win > 0 ? "win" : ""}">${r.b}${unit(r.key)}</span><span class="d ${diffClass(r.diff)}">${diffText(r.diff)}</span>`).join("")}</div>
    <div class="cmpfx">${fxList(a)}${fxList(b)}</div></div>`;
}
export function weaponCard(s: WeaponSpec, cmp?: WeaponSpec | null, title = "", opts: { wide?: boolean } = {}) {
  const dd = cmp ? Math.round(shotDamage(s)) - Math.round(shotDamage(cmp)) : 0;
  const renamed = s.customName ? `<span class="orig">${esc(s.name)}</span>` : "";
  return `<div class="card ${opts.wide ? "wide" : ""}" style="--c:${s.rarity.color}">
    ${title ? `<span class="vs">${title}</span>` : ""}
    <span class="rar">${rarityName(s)} · ${className(s)} · ${eraName(s)} · ${t("label.level")} ${s.level}</span>
    <span class="nm">${nameOf(s)}</span>${renamed}${CARD.playerLevel && s.level > CARD.playerLevel ? `<span class="over">${t("label.over", { p: Math.round((1 - overPenalty(s.level, CARD.playerLevel)) * 100) })}</span>` : ""}
    <span class="meta">${archName(s)} · ${modeName(s)}${calName(s) ? ` · ${calName(s)}` : ""}${s.hold ? ` · ${holdName(s)}` : ""}</span>
    <div class="big"><strong>${damageText(s)}</strong><span>${t("label.damage")}</span>${cmp && Math.abs(dd) >= 0.5 ? `<span class="${diffClass(dd)}">${diffText(dd)}</span>` : ""}</div>
    <div class="stats">${statsHTML(s, cmp)}</div>
    ${fxList(s)}
  </div>`;
}

/** Loseta de arma (rejilla de inventario, lista del taller). Con `cmp` enseña la diferencia de daño respecto a esa arma. */
export function tileHTML(it: Item, o: { sel?: boolean; slot?: number | null; inHand?: boolean; dim?: boolean; small?: boolean; cmp?: WeaponSpec | null; /** Fijada para comparar. */ pin?: boolean } = {}) {
  const s = it.spec;
  const dd = o.cmp ? Math.round(shotDamage(s)) - Math.round(shotDamage(o.cmp)) : 0;
  const cmpChip = o.cmp && Math.abs(dd) >= 0.5 ? `<span class="cmpv ${diffClass(dd)}">${diffText(dd)}</span>` : "";
  return `<button type="button" class="tile ${o.small ? "small" : ""} ${o.sel ? "sel" : ""} ${o.dim ? "dim" : ""} r-${s.rarity.id}" style="--c:${s.rarity.color}" data-uid="${it.uid}" data-nav>
    ${o.slot != null ? `<span class="slotno">${o.slot + 1}</span>` : ""}${o.inHand ? `<span class="inhand">${t("ui.inHand")}</span>` : it.fresh ? `<span class="fresh">${t("ui.new")}</span>` : ""}${s.fav ? `<span class="fav" title="${t("ui.fav")}">★</span>` : ""}${o.pin ? `<span class="pinned" title="${t("cmp.pinned")}">⇄</span>` : ""}
    <img class="thumb" data-thumb="${it.uid}" alt="">
    <span class="rlabel">${rarityName(s)}</span>
    <span class="lbl">${className(s)} · ${eraName(s)}</span><span class="nm">${nameOf(s)}</span>
    <span class="dm">${damageText(s)} ${cmpChip}<span class="ty">${t("label.lv")} ${s.level}</span></span></button>`;
}

/** Botón que pide una segunda pulsación para confirmar (confirmación suave). Devuelve true en la segunda. */
export function softConfirm(btn: HTMLElement, label: string, ms = 3000): boolean {
  if (btn.dataset.armed === "1") { btn.dataset.armed = ""; btn.classList.remove("armed"); return true; }
  const prev = btn.innerHTML; btn.dataset.armed = "1"; btn.classList.add("armed"); btn.innerHTML = label;
  setTimeout(() => { if (btn.dataset.armed === "1") { btn.dataset.armed = ""; btn.classList.remove("armed"); btn.innerHTML = prev; } }, ms);
  return false;
}

// ---------------------------------------------------------------------------
/** Miniaturas de las armas: holograma pequeño para las rejillas y grande para la ficha; se dibujan una vez y se guardan. */
export class Thumbnails {
  private renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  private cache = new Map<number, Promise<string>>();
  private flats = new Map<number, Promise<string>>();
  private queue: Promise<unknown> = Promise.resolve();
  /** Fondo suave de la miniatura: gris azulado más claro que el arma en sombra (se recoloca en cada foto). */
  private backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: backdropTexture(), transparent: true, depthWrite: false, toneMapped: false,
  }));
  constructor(private asm: WeaponAssembler) {
    this.renderer.setSize(320, 140, false);
    this.renderer.setPixelRatio(1);
    // Estudio propio de la miniatura (no toca las luces del juego), compartido con los iconos del resto de objetos.
    studioSetup(this.scene, this.renderer);
    this.scene.add(this.backdrop);
  }
  /** Las siluetas van en el color de su rareza: se rehacen al cambiar la paleta (daltonismo). */
  forgetFlats() { this.flats.clear(); this.cache.clear(); }
  forget(uid: number) { this.cache.delete(uid); this.flats.delete(uid); }
  /** Olvida las imágenes de las armas que no están en la lista (las del escaparate llevan uid negativo y también caen: se rehacen al abrirlo). */
  keepOnly(uids: ReadonlySet<number>) { for (const m of [this.cache, this.flats]) for (const uid of [...m.keys()]) if (!uids.has(uid)) m.delete(uid); }
  /** Silueta de perfil en el color de su rareza (rejillas de tienda, mochila y almacén). */
  get(it: Item): Promise<string> {
    if (!this.flats.has(it.uid)) {
      // Las guardadas de otras veces salen al momento; las nuevas hacen cola (una por tramo: la interfaz no se congela).
      // Sin oclusión de contacto: en una silueta no se ve y era lo que más tardaba.
      const spec = structuredClone(it.spec), clave = resumen(`${VERSION_SILUETA}|${spec.rarity.color}|${specSignature(spec)}`);
      const p = lee(clave).then((hecha) => {
        if (hecha) return hecha;
        const q = this.queue.then(async () => {
          const built = await this.asm.assemble(spec, { ao: "no" });
          await new Promise((r) => setTimeout(r, 0));
          built.group.rotation.set(0, 0, 0);
          const url = silhouetteOf(built.group, spec.rarity.color); void escribe(clave, url); return url;
        });
        this.queue = q.catch(() => undefined); return q;
      });
      p.catch(() => { if (this.flats.get(it.uid) === p) this.flats.delete(it.uid); }); // (si falla, se reintenta la próxima vez)
      this.flats.set(it.uid, p);
    }
    return this.flats.get(it.uid)!;
  }
  /** Dibuja un arma una vez (sin guardar nada) para compilar sus materiales antes de la primera miniatura. */
  warm(obj: THREE.Object3D) { const prev = obj.parent; this.scene.add(obj); try { this.renderer.render(this.scene, this.camera); keepPrograms(this.renderer); } finally { this.scene.remove(obj); prev?.add(obj); } }
  /** Icono grande (la ficha del arma elegida en la tienda): el mismo holograma, al doble de resolución. */
  photo(it: Item): Promise<string> {
    if (!this.cache.has(it.uid)) {
      const spec = structuredClone(it.spec);
      const p = this.queue.then(async () => {
        const built = await this.asm.assemble(spec, { ao: "no" });
        await new Promise((r) => setTimeout(r, 0)); // (una miniatura por tramo: la interfaz no se congela)
        built.group.rotation.set(0, 0, 0);
        return silhouetteOf(built.group, spec.rarity.color, { grande: true });
      });
      this.queue = p.catch(() => undefined);
      this.cache.set(it.uid, p);
    }
    return this.cache.get(it.uid)!;
  }
  /** Rellena las imágenes <img data-thumb="uid"> de un contenedor (índice por uid: una búsqueda por lista, no por imagen). */
  fill(root: HTMLElement, items: Item[]) {
    const byUid = new Map(items.map((x) => [x.uid, x]));
    root.querySelectorAll<HTMLImageElement>("img[data-thumb]").forEach((img) => {
      const it = byUid.get(Number(img.dataset.thumb)); if (!it) return;
      this.get(it).then((url) => { img.src = url; img.classList.add("ready"); }).catch(() => undefined);
    });
  }
}

// ---------------------------------------------------------------------------
/**
 * Visor 3D de un arma (taller, inspección, pantalla de inicio): un único renderizador que se mueve al contenedor
 * visible. Giro con arrastre o stick derecho, zoom con la rueda o los gatillos. Cachea los modelos montados.
 */
/** Firma de una spec (su JSON): si no cambia, el modelo no se reensambla (encargo 30i). */
export const specSignature = (s: WeaponSpec) => JSON.stringify(s);
/** ¿El sistema pide reducir el movimiento? (con ello el giro automático del visor arranca apagado) */
export const prefersReducedMotion = () => typeof globalThis.matchMedia === "function" && globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Punto proyectado de una montura del arma, en píxeles relativos al visor. */
export interface SlotPoint { x: number; y: number }
/** Última proyección de las monturas de las 4 ranuras de accesorio (solo las que el arma tiene). */
export type SlotPoints = Partial<Record<"optic" | "muzzle" | "device" | "light", SlotPoint>>;
/** ¿Los puntos proyectados de las ranuras son los mismos? (para no avisar ni tocar el DOM si no cambian). */
export function sameSlotPoints(a: SlotPoints, b: SlotPoints): boolean {
  for (const k of ["optic", "muzzle", "device", "light"] as const) {
    const p = a[k], q = b[k];
    if (!p !== !q) return false;
    if (p && q && (p.x !== q.x || p.y !== q.y)) return false;
  }
  return true;
}
export class ModelView {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.01, 30);
  private model: THREE.Object3D | null = null;
  private token = 0; private host: HTMLElement | null = null;
  /** Firma del último modelo ensamblado: repetir la misma spec (ordenar, filtrar, cambiar el foco) no reensambla. */
  private lastSig: string | null = null;
  yaw = -0.2; pitch = 0.18; private spinT = 0; zoom = 1; private dist = 1; private dragging = false; private last = [0, 0];
  autoSpin = !prefersReducedMotion();
  /** Portada: balanceo suave en vez de giro amplio, y en las legendarias brillo naranja de borde y chispas eléctricas. */
  showcase = false;
  private legRim: THREE.DirectionalLight | null = null; private sparks: THREE.Points | null = null; private sparkT = 0; private box = new THREE.Box3();
  /** Volver al encuadre de 3/4 en el próximo modelo (al elegir otra arma). */
  resetYaw = false;
  /** Monturas de las ranuras del arma mostrada (coordenadas locales del grupo; las fija `show`). */
  private mounts: WeaponMounts | null = null;
  /** Última proyección de las monturas (px relativos al visor; la refresca `update`). */
  slots: SlotPoints = {};
  /** Callback con los puntos proyectados de las ranuras (una vez por frame, tras renderizar). */
  onSlots: ((p: SlotPoints) => void) | null = null;
  private prj = new THREE.Vector3();
  constructor(private asm: WeaponAssembler) {}
  private ensure() {
    if (this.renderer) return this.renderer;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x333333, 0.4));
    const k = new THREE.DirectionalLight(0xfff0dd, 1.6); k.position.set(2, 3, 3); this.scene.add(k);
    const rim = new THREE.DirectionalLight(0x9fe8ee, 0.8); rim.position.set(-3, 1, -2); this.scene.add(rim);
    // Borde naranja de las legendarias (luz a contraluz) y chispas: cuadraditos que saltan cerca del arma
    this.legRim = new THREE.DirectionalLight(0xff9a3a, 0); this.legRim.position.set(0.5, 1.2, -3); this.scene.add(this.legRim);
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(24 * 3), 3));
    this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x9fe0ff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.sparks);
    const c = r.domElement;
    c.addEventListener("pointerdown", (e) => { this.dragging = true; this.last = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => { if (!this.dragging) return; this.rotate((e.clientX - this.last[0]) * 0.01, (e.clientY - this.last[1]) * 0.006); this.last = [e.clientX, e.clientY]; });
    c.addEventListener("pointerup", () => { this.dragging = false; });
    c.addEventListener("wheel", (e) => { e.preventDefault(); this.zoomBy(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    this.renderer = r; return r;
  }
  attach(host: HTMLElement) { const r = this.ensure(); if (this.host !== host) { this.host = host; host.prepend(r.domElement); } }
  /** Encuadre y luz del taller: el arma ocupa unos dos tercios del ancho del visor (sin salirse si es estrecho) y se ve más clara que en la portada. */
  banco(si: boolean) { const h = this.host, a = h ? h.clientWidth / Math.max(1, h.clientHeight) : 1; this.zoom = si ? THREE.MathUtils.clamp(1.65 / a, 0.7, 1) : 1; if (this.renderer) this.renderer.toneMappingExposure = si ? 1.75 : 1; }
  rotate(dx: number, dy = 0) { this.yaw -= dx; this.pitch = THREE.MathUtils.clamp(this.pitch + dy, -0.6, 0.9); }
  zoomBy(f: number) { this.zoom = THREE.MathUtils.clamp(this.zoom * f, 0.45, 1.6); }
  async show(spec: WeaponSpec | null) {
    const my = ++this.token;
    if (!spec) { this.lastSig = null; if (this.model) this.scene.remove(this.model); this.model = null; this.mounts = null; return; }
    const sig = specSignature(spec);
    // Memorización por firma: la misma spec (ordenar, filtrar, cambiar el foco) no vuelve a ensamblar el modelo
    if (sig === this.lastSig && this.model) {
      if (this.resetYaw) { this.yaw = -0.2; this.spinT = 0; this.resetYaw = false; }
      return;
    }
    const built = await this.asm.assemble(structuredClone(spec));
    if (my !== this.token) return;
    if (this.model) this.scene.remove(this.model);
    this.model = built.group; this.scene.add(built.group); this.dist = built.length * 1.7 + 0.08;
    this.box.setFromObject(built.group);
    this.lastSig = sig; this.mounts = built.mounts ?? null;
    if (this.legRim) this.legRim.intensity = spec.rarity.id === "legendaria" ? 2.2 : 0;
    if (this.resetYaw) { this.yaw = -0.2; this.spinT = 0; this.resetYaw = false; }
  }
  update(dt: number) {
    // Pestaña oculta o visor fuera de pantalla: no se renderiza ni se avanza el giro automático.
    const doc = (globalThis as { document?: { hidden?: boolean } }).document;
    if (doc?.hidden) return;
    if (!this.renderer || !this.host || !this.host.offsetParent) return;
    const r = this.host.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const c = this.renderer.domElement;
    if (c.width !== Math.round(r.width * this.renderer.getPixelRatio()) || c.height !== Math.round(r.height * this.renderer.getPixelRatio())) this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height; this.camera.updateProjectionMatrix();
    // Giro automático: vaivén alrededor de la vista de 3/4 (nunca de punta, que la haría parecer diminuta)
    if (!this.dragging && this.autoSpin) this.spinT += dt;
    const yaw = this.yaw + (this.showcase ? Math.sin(this.spinT * 0.35) * 0.28 : Math.sin(this.spinT * 0.45) * 0.8);
    if (this.model && this.showcase) { this.model.position.y = Math.sin(this.spinT * 0.9) * 0.006; this.model.rotation.z = Math.sin(this.spinT * 0.6) * 0.025; }
    // Chispas eléctricas ocasionales (solo portada y legendarias): una ráfaga corta cada pocos segundos
    if (this.sparks) {
      const on = this.showcase && (this.legRim?.intensity ?? 0) > 0; this.sparkT -= dt;
      const m = this.sparks.material as THREE.PointsMaterial;
      if (on && this.sparkT <= 0) {
        this.sparkT = 1.8 + Math.random() * 2.5;
        const p = this.sparks.geometry.attributes.position as THREE.BufferAttribute, b = this.box, c = b.getCenter(new THREE.Vector3());
        const at = new THREE.Vector3(b.min.x + Math.random() * (b.max.x - b.min.x), c.y + (Math.random() - 0.3) * (b.max.y - b.min.y) * 0.5, c.z);
        for (let i = 0; i < p.count; i++) p.setXYZ(i, at.x + (Math.random() - 0.5) * 0.06, at.y + (Math.random() - 0.5) * 0.04, at.z + (Math.random() - 0.5) * 0.05);
        p.needsUpdate = true; m.opacity = 1;
      }
      m.opacity = on ? Math.max(0, m.opacity - dt * 5) * (Math.random() < 0.7 ? 1 : 0.3) : 0;
    }
    const d = this.dist * this.zoom;
    this.camera.position.set(Math.sin(yaw) * Math.cos(this.pitch) * d, Math.sin(this.pitch) * d, Math.cos(yaw) * Math.cos(this.pitch) * d); this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera); keepPrograms(this.renderer);
    // Proyección de las monturas de las ranuras a píxeles del visor (30j): los conectores del taller las siguen al
    // girar y ampliar. Tras renderizar: las matrices de cámara están al día. Solo atributos, nada de DOM nuevo.
    const pts: SlotPoints = {};
    if (this.model && this.mounts) {
      for (const k of ["optic", "muzzle", "device", "light"] as const) {
        const m = this.mounts[k]; if (!m) continue;
        const p = this.prj.copy(m); this.model.localToWorld(p).applyMatrix4(this.camera.matrixWorldInverse);
        if (p.z >= -0.001) continue; // detrás de la cámara: sin punto
        p.applyMatrix4(this.camera.projectionMatrix); // (Vector3.applyMatrix4 ya divide por w: queda NDC)
        pts[k] = { x: (p.x * 0.5 + 0.5) * r.width, y: (0.5 - p.y * 0.5) * r.height };
      }
    }
    if (!sameSlotPoints(this.slots, pts)) { this.slots = pts; this.onSlots?.(pts); }
  }
}

// ---------------------------------------------------------------------------
/**
 * Cursor circular de los menús (ratón o stick izquierdo). Con el mando va más despacio sobre los elementos
 * interactivos y Ⓐ hace clic. La navegación por direcciones (MenuNav) lo lleva al elemento con foco.
 */
export class MenuCursor {
  private el = $("vcursor");
  x = innerWidth / 2; y = innerHeight / 2;
  private last: Element | null = null;
  constructor() {
    this.place(); this.el.classList.add("idle"); // invisible hasta que se mueva (no se queda en el centro tapando el arma)
    addEventListener("mousemove", (e) => { this.el.classList.remove("idle"); this.x = e.clientX; this.y = e.clientY; this.place(); this.track(false); });
    addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") return; this.el.classList.remove("idle"); this.x = e.clientX; this.y = e.clientY; this.place(); this.track(false); }); // (dedo y lápiz: el ratón ya va por mousemove; con mando nada cambia)
    addEventListener("mousedown", () => this.el.classList.add("press"));
    addEventListener("mouseup", () => this.el.classList.remove("press"));
  }
  show(on: boolean) { this.el.hidden = !on; document.body.classList.toggle("menu-cursor", on); }
  private place() { this.el.style.transform = `translate(${this.x}px, ${this.y}px)`; }
  private track(synthetic: boolean) {
    const under = document.elementFromPoint(this.x, this.y);
    const target = under?.closest("button,select,input,[data-nav]") ?? null;
    this.el.classList.toggle("over", !!target);
    if (under !== this.last) {
      if (synthetic) under?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, clientX: this.x, clientY: this.y }));
      this.last = under;
    }
    if (synthetic) under?.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: this.x, clientY: this.y }));
  }
  moveTo(el: HTMLElement) {
    // (los menús van a escala con `zoom`: los navegadores de antes de 2024 dan las medidas de dentro sin escalar)
    const r = el.getBoundingClientRect(), k = "currentCSSZoom" in el || !el.closest(".screen") ? 1 : Number(getComputedStyle(document.documentElement).getPropertyValue("--mz")) || 1;
    this.x = (r.left + r.width / 2) * k; this.y = (r.top + r.height / 2) * k; this.place(); this.track(true); }
  /** `dead`: zona muerta del stick izquierdo (por debajo de 0,2 el cursor tampoco se mueve). */
  update(dt: number, ax: number, ay: number, dead = 0) {
    const dz = Math.max(0.2, dead), over = this.el.classList.contains("over");
    if (Math.abs(ax) > dz || Math.abs(ay) > dz) this.el.classList.remove("idle");
    const sp = (over ? 520 : 1000) * dt;
    if (Math.abs(ax) > dz) this.x += Math.sign(ax) * Math.pow(Math.abs(ax), 1.7) * sp;
    if (Math.abs(ay) > dz) this.y += Math.sign(ay) * Math.pow(Math.abs(ay), 1.7) * sp;
    this.x = Math.max(0, Math.min(innerWidth - 2, this.x)); this.y = Math.max(0, Math.min(innerHeight - 2, this.y));
    this.place();
    if (Math.abs(ax) > dz || Math.abs(ay) > dz) { this.track(true); return true; }
    return false;
  }
  /** Dónde está (para saber si se ha arrastrado algo). */ get pos() { return { x: this.x, y: this.y }; }
  /** El panel con desplazamiento que hay bajo el cursor (el más interior que aún tenga contenido fuera). */
  private panel(): HTMLElement | null {
    for (let e = document.elementFromPoint(this.x, this.y) as HTMLElement | null; e; e = e.parentElement) if (e.scrollHeight - e.clientHeight > 8 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    return null;
  }
  /** Desplaza lo que hay bajo el cursor; false si ahí no hay nada que desplazar. */
  scroll(px: number): boolean { const p = this.panel(); if (!p) return false; p.scrollTop += px; this.track(true); return true; }
  /** Al empujar el cursor contra el borde de arriba o de abajo de una lista, la lista avanza sola (más rápido cuanto más cerca). */
  edgeScroll(dt: number, ay: number, dead = 0) {
    const dentro = this.panel(); if (dentro) this.ultimo = dentro; if (Math.abs(ay) <= Math.max(0.2, dead)) return;
    // (pegado al borde de la pantalla, por debajo del panel: sigue moviendo la última lista en la que ha estado)
    const tope = this.y <= 1 || this.y >= innerHeight - 3, u = this.ultimo, b = tope && u?.isConnected ? u.getBoundingClientRect() : null, p = dentro ?? (b && this.x >= b.left && this.x <= b.right ? u : null); if (!p) return;
    const r = p.getBoundingClientRect(), z = Math.min(70, r.height * 0.22), k = ay > 0 ? 1 - (r.bottom - this.y) / z : 1 - (this.y - r.top) / z;
    if (k > 0) { p.scrollTop += Math.sign(ay) * Math.min(1, k) * Math.abs(ay) * 900 * dt; this.track(true); }
  }
  private ultimo: HTMLElement | null = null;
  click(right = false) {
    const under = document.elementFromPoint(this.x, this.y) as HTMLElement | null;
    if (!under) return;
    this.el.classList.add("press"); setTimeout(() => this.el.classList.remove("press"), 120);
    if (right) under.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: this.x, clientY: this.y }));
    else (under.closest("button,select,input,[data-nav]") as HTMLElement | null ?? under).click();
  }
}

/**
 * Navegación por direcciones (cruceta, flechas): mueve el foco al elemento más cercano en esa dirección dentro de la
 * pantalla activa, con foco visible. En un deslizador, izquierda/derecha cambian su valor.
 */
export class MenuNav {
  private root: HTMLElement | null = null;
  constructor(private cursor: MenuCursor) {}
  setRoot(el: HTMLElement | null) { if (el !== this.root) this.at = null; this.root = el; }
  private items(): HTMLElement[] {
    if (!this.root) return [];
    // Con una ventana encima ([data-navmodal]) solo cuenta lo suyo: el foco no se cuela por detrás
    const top = [...this.root.querySelectorAll<HTMLElement>("[data-navmodal]")].find((e) => !e.hidden) ?? this.root;
    return [...top.querySelectorAll<HTMLElement>("button:not([disabled]),select,input,[data-nav]")].filter((e) => e.offsetParent !== null && !e.closest("[hidden]") && !(e as HTMLButtonElement).disabled);
  }
  get current(): HTMLElement | null { const a = document.activeElement as HTMLElement | null; return a && this.root?.contains(a) ? a : null; }
  focus(el: HTMLElement | null) {
    if (!el) return;
    el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest", inline: "nearest" });
    document.body.classList.add("nav-keys");
    this.cursor.moveTo(el);
  }
  /** Por dónde se empieza: lo que la pantalla proponga, lo elegido o el primer elemento (no el botón de volver de la barra). */
  first() { const it = this.items(); this.focus(it.find((e) => e.matches("[data-navfirst]")) ?? it.find((e) => e.matches(".tile.sel")) ?? it.find((e) => !e.closest("[data-close], .termbar")) ?? it[0] ?? null); }
  move(dir: Dir) {
    const cur = this.current;
    if (cur instanceof HTMLInputElement && cur.type === "range" && (dir === "left" || dir === "right")) {
      if (dir === "left") cur.stepDown(); else cur.stepUp();
      cur.dispatchEvent(new Event("input", { bubbles: true })); return;
    }
    const items = this.items(); if (!items.length) return;
    if (!cur || !items.includes(cur)) { this.first(); return; }
    const rest = items.filter((e) => e !== cur), best = rest[pickNext(cur.getBoundingClientRect(), rest.map((e) => e.getBoundingClientRect()), dir)];
    if (best) { this.focus(best); uiSound("move"); }
  }
  private at: DOMRect | null = null;
  /** Con mando siempre hay algo elegido: si lo que tenía el foco ha desaparecido, pasa a lo que quede más cerca de su sitio. */
  keep() {
    const c = this.current; if (c && c.offsetParent !== null) { this.at = c.getBoundingClientRect(); return; }
    const it = this.items(); if (!it.length) return; const a = this.at; if (!a) return this.first();
    let best = it[0], d = Infinity; for (const e of it) { const r = e.getBoundingClientRect(), q = Math.hypot(r.left + r.width / 2 - a.left - a.width / 2, r.top + r.height / 2 - a.top - a.height / 2); if (q < d) { d = q; best = e; } } this.focus(best);
  }
  /** Stick derecho: desplaza el panel de lo enfocado (o el primero de la pantalla que tenga más contenido del que cabe). */
  scroll(px: number) {
    const cabe = (e: HTMLElement) => e.scrollHeight - e.clientHeight < 8 || !/auto|scroll/.test(getComputedStyle(e).overflowY); let e = this.current;
    while (e && cabe(e)) e = e.parentElement; e ??= [...(this.root?.querySelectorAll<HTMLElement>("*") ?? [])].find((x) => x.offsetParent !== null && !cabe(x)) ?? null; e?.scrollBy(0, px);
  }
  private seen: HTMLElement | null = null;
  /** El cursor sigue al foco cuando lo mueve la propia pantalla (al vender, guardar, abrir una ventana…). */
  sync() { const c = this.current; if (c && c !== this.seen && document.body.classList.contains("nav-keys")) this.cursor.moveTo(c); this.seen = c; }
  activate() { const c = this.current; if (c) c.click(); else this.first(); }
}

/** Ficha de granada con el mismo formato que la de las armas: foto, rareza, nombre, daño grande y barras de datos. */
export function grenadeCard(g: GrenadeSpec, title = "", cmp: GrenadeSpec | null = null) {
  const col = GRENADE_RARITY[g.rarity].color;
  const bar = (k: string, v: number, max: number, txt: string, better: number | null) => `<span class="k">${t(k)}</span><span class="meter"><i style="width:${Math.max(4, Math.min(100, (v / max) * 100))}%"></i></span><span class="v">${txt}</span>${better == null || Math.abs(better) < 0.01 ? `<span class="d"></span>` : `<span class="d ${better > 0 ? "up" : "down"}">${better > 0 ? "▲" : "▼"}</span>`}`;
  const dd = cmp ? g.damage - cmp.damage : 0;
  return `<div class="card" style="--c:${col}">${title ? `<span class="vs">${title}</span>` : ""}
    <span class="rar">${t(`rarity.${g.rarity}`)} · ${t("gr.title1")}</span>
    <span class="nm">${t(`gr.${g.kind}`)}</span><span class="meta">${t(`gr.desc.${g.kind}`)}</span>
    <div class="nadebig"><img data-nadethumb="${g.kind}:${g.rarity}" alt=""></div>
    <div class="big"><strong>${g.damage}</strong><span>${t(g.kind === "estream" ? "gr.perSec" : "label.damage")}</span>${cmp && Math.abs(dd) >= 1 ? `<span class="${dd > 0 ? "up" : "down"}">${dd > 0 ? "+" : ""}${Math.round(dd)}</span>` : ""}</div>
    <div class="stats">${bar("gr.k.radius", g.radius, 10, `${g.radius} m`, cmp ? g.radius - cmp.radius : null)}${isMetered(g.kind) ? bar("gr.k.meter", g.fuse, 6, `${g.fuse} s`, cmp && cmp.kind === g.kind ? g.fuse - cmp.fuse : null) : bar("gr.k.charges", g.charges, 4, `${g.charges}`, cmp ? g.charges - cmp.charges : null)}${bar("gr.k.recharge", 30 - g.recharge, 30, `${g.recharge} s`, cmp ? cmp.recharge - g.recharge : null)}${g.kind === "time" ? bar("gr.k.stasis", STASIS.dur, 5, `${STASIS.dur} s`, null) : ""}</div>
  </div>`;
}
/** Loseta de granada con el formato de las de armas. */
export function grenadeTile(g: GrenadeSpec, o: { sel?: boolean; slot?: string; attrs?: string } = {}) {
  return `<button type="button" class="tile ${o.sel ? "sel" : ""} r-${g.rarity}" style="--c:${GRENADE_RARITY[g.rarity].color}" ${o.attrs ?? ""} data-nav>
    ${o.slot ? `<span class="slotno">${o.slot}</span>` : ""}<img class="thumb" data-nadethumb="${g.kind}:${g.rarity}" alt="">
    <span class="rlabel">${t(`rarity.${g.rarity}`)}</span><span class="lbl">${t("gr.title1")}</span><span class="nm${largo(t(`gr.${g.kind}`))}">${t(`gr.${g.kind}`)}</span>
    <span class="dm">${g.damage} <span class="ty">${isMetered(g.kind) ? t("gr.perSec") : t("gr.chargesShort", { c: g.charges })}</span></span></button>`;
}

/** Efecto épico o legendario de la pieza y el bonus de su línea (diseño 22b). */
function armorFxLines(a: ArmorSpec, col: string) {
  const fx = a.legendary ?? a.epic;
  if (!fx) return "";
  const line = `<div class="fx tier-2"><span class="ico" style="color:${col}">◆</span><div><b style="color:${col}">${t(`ar.fx.${fx}`)}</b><small>${t(`ar.fxd.${fx}`)}</small></div></div>`;
  const set = `<div class="fx"><span class="ico">▸</span><div><b>${t(`ar.set.${a.variant}`)}</b><small>2: ${t(`ar.set2.${a.variant}`)} · 3: ${t(`ar.set3.${a.variant}`)}</small></div></div>`;
  return line + set;
}
/** Ficha de armadura con el formato de las armas: foto, rareza, ranura y variante, reducción grande y ventajas. */
export function armorCard(a: ArmorSpec, title = "", cmp: ArmorSpec | null = null) {
  const col = ARMOR_RARITY[a.rarity].color, d = cmp ? a.reduction - cmp.reduction : 0, pct = (v: number) => `${Math.round(v * 1000) / 10} %`;
  return `<div class="card" style="--c:${col}">${title ? `<span class="vs">${title}</span>` : ""}
    <span class="rar">${t(`rarity.${a.rarity}`)} · ${t(`ar.slot.${a.slot}`)} · ${t(`ar.var.${a.variant}`)}</span>
    <span class="nm">${a.legendary ? t(`ar.fx.${a.legendary}`) : t(`ar.name.${a.slot}.${a.variant}`)}</span><span class="meta">${t(`ar.desc.${a.variant}`)}</span>
    <div class="nadebig"><img data-armorthumb="${a.slot}:${a.variant}:${a.rarity}" alt=""></div>
    <div class="big"><strong>${pct(a.reduction)}</strong><span>${t("ar.reduction")}</span><strong style="color:var(--shield, #5cc8f0)">+${shieldOf(a)}</strong><span>${t("ar.shield")}</span>${cmp && Math.abs(d) >= 0.001 ? `<span class="${d > 0 ? "up" : "down"}">${d > 0 ? "+" : ""}${pct(d)}</span>` : ""}</div>
    <div class="fxs">${a.perks.map((p) => `<div class="fx tier-1"><span class="ico" style="color:${col}">◆</span><div><b style="color:${col}">${t(`ar.perk.${p.id}`)}</b><small><span class="bonus">+${pct(p.value)}</span></small></div></div>`).join("")}${a.slow && a.legendary !== "titanPistons" ? `<div class="fx"><span class="ico">▾</span><div><b>${t("ar.slow")}</b><small><span class="cost">−${pct(a.slow)}</span></small></div></div>` : ""}${armorFxLines(a, col)}</div>
  </div>`;
}
/** Loseta de armadura con el formato de las de armas. */
export function armorTile(a: ArmorSpec, o: { sel?: boolean; slot?: string; attrs?: string } = {}) {
  return `<button type="button" class="tile ${o.sel ? "sel" : ""} r-${a.rarity}" style="--c:${ARMOR_RARITY[a.rarity].color}" ${o.attrs ?? ""} data-nav>
    ${o.slot ? `<span class="slotno">${o.slot}</span>` : ""}<img class="thumb" data-armorthumb="${a.slot}:${a.variant}:${a.rarity}" alt="">
    <span class="rlabel">${t(`rarity.${a.rarity}`)}</span><span class="lbl">${t(`ar.slot.${a.slot}`)} · ${t(`ar.var.${a.variant}`)}</span><span class="nm">${t(`ar.name.${a.slot}.${a.variant}`)}</span>
    <span class="dm">${Math.round(a.reduction * 1000) / 10} % <span class="ty">${t("ar.short")}</span></span></button>`;
}

/** Ficha de una pieza de equipamiento (tienda y suelo), con la que llevas al lado para comparar. */
export function gadgetCard(g: GadgetSpec, title = "", cmp: GadgetSpec | null = null) {
  const col = GADGET_RARITY[g.rarity].color, c = cmp && cmp.kind === g.kind ? cmp : null;
  const d = (v: number, w: number | undefined, lowerBetter = false) => { if (w == null || Math.abs(v - w) < 0.05) return ""; const up = lowerBetter ? v < w : v > w; return ` <span class="${up ? "up" : "down"}">${v > w ? "+" : ""}${+(v - w).toFixed(1)}</span>`; };
  return `<div class="card gdcard" style="--c:${col}">${title ? `<span class="vs">${title}</span>` : ""}
    <img class="thumb gdthumb" data-gadgetthumb="${g.kind}:${g.rarity}" alt=""><span class="rar">${t(`rarity.${g.rarity}`)} · ${t("gd.title1")}</span>
    <span class="nm">${t(`gd.${g.kind}`)}</span><span class="meta">${t(`gd.d.${g.kind}`)}</span>
    <div class="gdstats">${isMetered(g.kind) ? "" : `<span class="k">${t("gr.k.charges")}</span><span class="v">${g.charges}${d(g.charges, c?.charges)}</span>`}
      <span class="k">${t("gr.k.recharge")}</span><span class="v">${g.recharge} s${d(g.recharge, c?.recharge, true)}</span>
      ${g.duration ? `<span class="k">${t("gd.k.duration")}</span><span class="v">${g.duration} s${d(g.duration, c?.duration)}</span>` : ""}
      ${g.radius ? `<span class="k">${t("gr.k.radius")}</span><span class="v">${g.radius} m${d(g.radius, c?.radius)}</span>` : ""}</div>
  </div>`;
}

/** Ficha de equipamiento para la mochila y la ranura de Gear: misma forma que las de granada, con foto 2D. */
export function gadgetTile(g: GadgetSpec, o: { sel?: boolean; slot?: string; attrs?: string } = {}) {
  return `<button type="button" class="tile ${o.sel ? "sel" : ""} r-${g.rarity}" style="--c:${GADGET_RARITY[g.rarity].color}" ${o.attrs ?? ""} data-nav>
    ${o.slot ? `<span class="slotno">${o.slot}</span>` : ""}<img class="thumb" data-gadgetthumb="${g.kind}:${g.rarity}" alt="">
    <span class="rlabel">${t(`rarity.${g.rarity}`)}</span><span class="lbl">${t("gd.title1")}</span><span class="nm${largo(t(`gd.${g.kind}`))}">${t(`gd.${g.kind}`)}</span>
    <span class="dm">${isMetered(g.kind) ? `${g.duration} <span class="ty">s</span>` : `${g.charges} <span class="ty">${t("gr.k.charges")}</span>`}</span></button>`;
}
/** Nombre con una palabra larga («Fragmentación»): letra algo menor en las tarjetas estrechas, para no partirla por la mitad. */
function largo(n: string): string { return n.split(/\s+/).some((w) => w.length > 10) ? " largo" : ""; }
