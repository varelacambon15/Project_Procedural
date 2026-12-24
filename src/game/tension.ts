// Zonas de tensión (encargo 82): regla CENTRALIZADA de lo que cuesta morir y de las recompensas mejoradas.
// Solo Incursión ('raid') y Ascensor ('elevator', encargo 81) son zonas de tensión. Into the ProcNet,
// Supervivencia, Defensa del núcleo y el campo de tiro NO lo son: allí morir solo cuesta la regla general de
// créditos, sin perder objetos ni mostrar el aviso. El hack tiene además su propia regla de «datos» (DEATH_LOSS
// en hackgen.ts): es una penalización de botín aún no cobrado, distinta de esta, y NO convierte al ProcNet en
// zona de tensión (no se apilan ambas al morir dentro del hack).
import { materia, resuena } from "./materia";
import { t } from "../i18n";
import { audio, cueOut } from "./audio";
import type { Item } from "./inventory";
import type { RarityId } from "../weapons/types";

/** Identificadores de las dos únicas zonas de tensión. 'elevator' se reserva para el encargo 81. */
export const TENSION_MODES = ["raid", "elevator"] as const;
export type TensionMode = (typeof TENSION_MODES)[number];
export function isTensionMode(mode: string | null | undefined): mode is TensionMode {
  return !!mode && (TENSION_MODES as readonly string[]).includes(mode);
}

// ---------------------------------------------------------------------------------------------------------------
// Dinero: 15 % de los créditos, mínimo 50 y máximo 5.000; el saldo nunca baja de 0 (si tienes menos de 50,
// pierdes lo que tienes). Se aplica en TODOS los modos (en el hack se suma a DEATH_LOSS, que es de datos sin cobrar).
export const DEATH_CREDIT_RATE = 0.15;
export const DEATH_CREDIT_MIN = 50;
export const DEATH_CREDIT_MAX = 5000;
export function deathCreditLoss(credits: number): number {
  if (!Number.isFinite(credits) || credits <= 0) return 0;
  const cut = Math.max(DEATH_CREDIT_MIN, Math.min(DEATH_CREDIT_MAX, Math.round(credits * DEATH_CREDIT_RATE)));
  return Math.min(Math.floor(credits), cut);
}

// ---------------------------------------------------------------------------------------------------------------
// Recompensas compensan el riesgo: +50 % de créditos y +1 nivel de rareza en el 25 % del botín (de épica a
// legendaria eso aumenta la probabilidad de legendaria; una legendaria se queda en legendaria).
export const TENSION_CREDIT_MULT = 1.5;
export const TENSION_RARITY_UP_CHANCE = 0.25;
const RARITY_ORDER: readonly RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
export function tensionCredits(credits: number, mode: string | null | undefined): number {
  return isTensionMode(mode) ? Math.round(credits * TENSION_CREDIT_MULT) : credits;
}
/** `roll` es un aleatorio en [0, 1); se pasa desde fuera para poder decidir con el RNG de la partida. */
export function tensionLootRarity(rarity: RarityId, roll: number, mode: string | null | undefined): RarityId {
  if (!isTensionMode(mode) || roll < 0 || roll >= TENSION_RARITY_UP_CHANCE) return rarity;
  const i = RARITY_ORDER.indexOf(rarity);
  return RARITY_ORDER[Math.min(RARITY_ORDER.length - 1, Math.max(0, i) + 1)];
}

// ---------------------------------------------------------------------------------------------------------------
// Pérdida de objetos: SOLO lo que se lleva en la mochila (`pack`). Se conservan siempre las armas de las ranuras
// (`equip`), el almacén del hall (`storage`) y todo lo demás que se lleva equipado (armadura, equipamiento,
// granadas, MP3). Las legendarias garantizadas de jefe de la campaña, marcadas al entregarlas, también se conservan.
type MarkedSpec = { bossGuaranteed?: boolean };
export interface InventoryLike {
  equip: readonly (Item | null)[];
  pack: readonly (Item | null)[];
  storage: readonly (Item | null)[];
}
export interface LostSlot { index: number; item: Item }
export interface TensionLoss { lost: LostSlot[]; kept: LostSlot[] }

/** Marca la legendaria garantizada de un jefe de campaña (el marcador viaja con la spec, así sobrevive al guardado). */
export function markBossLegendary(item: Item): Item {
  if (item.spec.rarity.id === "legendaria") (item.spec as MarkedSpec).bossGuaranteed = true;
  return item;
}
export function isBossLegendary(item: Item): boolean {
  return (item.spec as MarkedSpec).bossGuaranteed === true;
}
/** Devuelve qué se perdería al caer en zona de tensión, sin modificar el inventario. */
export function tensionLoss(inv: InventoryLike): TensionLoss {
  const lost: LostSlot[] = [], kept: LostSlot[] = [];
  inv.pack.forEach((item, index) => {
    if (!item) return;
    (isBossLegendary(item) ? kept : lost).push({ index, item });
  });
  return { lost, kept };
}
/** Número de objetos en riesgo (para el HUD y el aviso de entrada). */
export const tensionRisk = (inv: InventoryLike) => tensionLoss(inv).lost.length;

// ---------------------------------------------------------------------------------------------------------------
// Aviso de entrada: overlay propio, centrado-alto, NO bloqueante (pointer-events: none, no cambia el estado del
// juego). Calavera dibujada en SVG por código, entrada con barrido/glitch SIM, sonido grave sintetizado y fundido.
const WARNING_MS = 4000;
let styleInjected = false;
let warningEl: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | null = null;
let removeTimer: ReturnType<typeof setTimeout> | null = null;

const SKULL_SVG = `<svg class="tension-skull" viewBox="0 0 120 120" aria-hidden="true">
  <defs>
    <linearGradient id="tkc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e8d5"/><stop offset=".5" stop-color="#cfc2a8"/><stop offset="1" stop-color="#8a7a66"/></linearGradient>
    <linearGradient id="tkj" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d6e5c"/><stop offset="1" stop-color="#c2b498"/></linearGradient>
    <radialGradient id="tke" cx=".62" cy=".55" r=".6"><stop offset="0" stop-color="#8e1608"/><stop offset=".55" stop-color="#3a0805"/><stop offset="1" stop-color="#060304"/></radialGradient>
    <g id="tsk"><path d="M47 7 60 0.5 108 28V92L73 112M47 112 12 92V28L34 15" fill="none" stroke="#ff6a3c" stroke-width="3.5"/><path d="M102 50V70M18 50V70" stroke="#ff6a3c" stroke-width="1.6" opacity=".7"/><path d="M36.5 72 L36 82 C37 95 42 106 49.5 113.5 L60 116 L60 107 L52.5 104.5 L46.5 94 L42.5 79 Z" fill="url(#tkj)" stroke="#0c0707" stroke-width="1.2" stroke-linejoin="round"/><path d="M83.5 72L84 82C83 95 78 106 70.5 113.5L60 116L60 107L67.5 104.5L73.5 94L77.5 79Z" fill="url(#tkj)" stroke="#0c0707" stroke-width="1.2" stroke-linejoin="round"/><path d="M43 75 L60 80 L77 75 L73.5 94 L67.5 105 L52.5 105 L46.5 94 Z" fill="#050203"/><path d="M49 90 L71 90 L66 103 L54 103 Z" fill="#4a0b07" opacity=".5"/><path d="M60 7 C45 7 34 14 31 27 C29 37 30 44 34 50 L31 57 C30 62 32 66 37 69 L42 73 L45.5 87 L60 89 Z" fill="url(#tkc)"/><path d="M60 7C75 7 86 14 89 27C91 37 90 44 86 50L89 57C90 62 88 66 83 69L78 73L74.5 87L60 89Z" fill="url(#tkc)"/><path d="M32 26 C29 37 31 45 35 50 L39 45 C36 40 35 33 37 24 Z" fill="#1b1211" opacity=".5"/><path d="M88 26C91 37 89 45 85 50L81 45C84 40 85 33 83 24Z" fill="#1b1211" opacity=".5"/><path d="M33 60 L42 68 L47 78 L46 87 L42 74 L36 69 Z" fill="#120b0a" opacity=".8"/><path d="M87 60L78 68L73 78L74 87L78 74L84 69Z" fill="#120b0a" opacity=".8"/><path d="M46 72 L53 75 L55.5 88 L48.5 87 Z" fill="#120b0a" opacity=".28"/><path d="M74 72L67 75L64.5 88L71.5 87Z" fill="#120b0a" opacity=".28"/><path d="M71 9 C81 12 87 18 89 27 C91 37 90 44 86 50 L89 57 C90 62 88 66 83 69 L78 73 L74.5 87 L66 88.5 L69 79 L64 70 L68 56 L64 44 L70 32 L66 20 Z" fill="#000" opacity=".3"/><path d="M35 45.5 C40 42.5 50 46.5 56.5 54 C57.5 59 55.5 64 52 67.5 C47 72 39.5 71 35.5 65.5 C32 60 32 50 35 45.5 Z" fill="#050203"/><path d="M85 45.5C80 42.5 70 46.5 63.5 54C62.5 59 64.5 64 68 67.5C73 72 80.5 71 84.5 65.5C88 60 88 50 85 45.5Z" fill="#050203"/><path d="M38 51.5 C42 49 49 52 53.5 57 C53.5 61 51 65 47 66.5 C42 67.5 38 64.5 36.8 60 C36 56.5 36.5 53 38 51.5 Z" fill="url(#tke)"/><path d="M82 51.5C78 49 71 52 66.5 57C66.5 61 69 65 73 66.5C78 67.5 82 64.5 83.2 60C84 56.5 83.5 53 82 51.5Z" fill="url(#tke)"/><path d="M32.5 45.5 C38 38.5 50 41 58.5 51.5 L57.5 55 C50 46.5 41 43 34.5 46.5 Z" fill="#f3ead8" opacity=".75"/><path d="M87.5 45.5C82 38.5 70 41 61.5 51.5L62.5 55C70 46.5 79 43 85.5 46.5Z" fill="#f3ead8" opacity=".75"/><path d="M37 67 C42 72 49 71 53 66 L51.5 70 C48 73 41 73 37.5 70 Z" fill="#0c0707" opacity=".45"/><path d="M83 67C78 72 71 71 67 66L68.5 70C72 73 79 73 82.5 70Z" fill="#0c0707" opacity=".45"/><g class="ts-eye"><path d="M45 57.8 L48.6 57.8 L48.6 61.4 L45 61.4 Z" fill="#ff2f14"/><path d="M75 57.8L71.4 57.8L71.4 61.4L75 61.4Z" fill="#ff2f14"/><path d="M46 58.8 L47.6 58.8 L47.6 60.4 L46 60.4 Z" fill="#ffe2b0"/><path d="M74 58.8L72.4 58.8L72.4 60.4L74 60.4Z" fill="#ffe2b0"/></g><path d="M60 60 L63.6 67 L66 76.5 L62.4 74.5 L60 78.5 L57.6 74.5 L54 77 L56.8 66 Z" fill="#050203"/><path d="M52 34 C54 37 57 39 58 44 M47 31 C51 32 54 34 56 37" fill="none" stroke="#1b1211" stroke-width="1.1" opacity=".55"/><path d="M68 34C66 37 63 39 62 44M73 31C69 32 66 34 64 37" fill="none" stroke="#1b1211" stroke-width="1.1" opacity=".55"/><path d="M45.80 81.5 L47.89 81.5 L48.3 85.55 L48.01 90.5 L45.74 90.14 L45.4 85.55 Z" fill="#a3936f" stroke="#0c0707" stroke-width=".9"/><path d="M48.72 83 L50.88 83 L51.3 88.17 L51 94.5 L48.66 94.04 L48.3 88.17 Z" fill="#c4b595" stroke="#0c0707" stroke-width=".9"/><path d="M51.74 84 L54.05 84 L54.5 88.5 L54.18 94 L51.68 93.6 L51.3 88.5 Z" fill="#d8cbb0" stroke="#0c0707" stroke-width=".9"/><path d="M54.94 84.8 L57.25 84.8 L57.7 90.65 L57.38 97.8 L54.88 97.28 L54.5 90.65 Z" fill="#e4d9c1" stroke="#0c0707" stroke-width=".9"/><path d="M58.30 85.2 L60.89 85.2 L61.4 90.6 L61.04 97.2 L58.23 96.72 L57.8 90.6 Z" fill="#eadfc8" stroke="#0c0707" stroke-width=".9"/><path d="M61.97 85 L64.42 85 L64.9 91.3 L64.56 99 L61.90 98.44 L61.5 91.3 Z" fill="#dccfb5" stroke="#0c0707" stroke-width=".9"/><path d="M68.80 83.4 L70.89 83.4 L71.3 88.57 L71.01 94.9 L68.74 94.44 L68.4 88.57 Z" fill="#bdae8d" stroke="#0c0707" stroke-width=".9"/><path d="M71.69 82 L73.70 82 L74.1 85.82 L73.82 90.5 L71.63 90.16 L71.3 85.82 Z" fill="#93835f" stroke="#0c0707" stroke-width=".9"/><path d="M49.19 102.5 L51.20 102.5 L51.6 98.67 L51.32 94 L49.13 94.34 L48.8 98.67 Z" fill="#8d7d5d" stroke="#0c0707" stroke-width=".9"/><path d="M52.02 105 L54.18 105 L54.6 101.85 L54.3 98 L51.96 98.28 L51.6 101.85 Z" fill="#a99a78" stroke="#0c0707" stroke-width=".9"/><path d="M55.02 106.5 L57.18 106.5 L57.6 102.9 L57.3 98.5 L54.96 98.82 L54.6 102.9 Z" fill="#bcae8d" stroke="#0c0707" stroke-width=".9"/><path d="M58.14 107 L60.45 107 L60.9 104.07 L60.58 100.5 L58.08 100.76 L57.7 104.07 Z" fill="#c6b899" stroke="#0c0707" stroke-width=".9"/><path d="M61.43 107 L63.66 107 L64.1 103.17 L63.79 98.5 L61.37 98.84 L61 103.17 Z" fill="#bcae8d" stroke="#0c0707" stroke-width=".9"/><path d="M64.62 106 L66.78 106 L67.2 102.85 L66.9 99 L64.56 99.28 L64.2 102.85 Z" fill="#a99a78" stroke="#0c0707" stroke-width=".9"/><path d="M67.59 103.5 L69.60 103.5 L70 99.45 L69.72 94.5 L67.53 94.86 L67.2 99.45 Z" fill="#8d7d5d" stroke="#0c0707" stroke-width=".9"/><path d="M46.6 81 L45.6 77.5 M49.8 82.5 L49 77.5 M52.9 83.6 L52.4 79 M56.1 84.4 L55.9 80 M59.6 85 L59.6 81 M63.2 84.6 L63.5 80 M66.4 84 L67 79 M69.8 83 L70.6 78 M72.8 81.6 L73.8 77.6" stroke="#120b0a" stroke-width="1" opacity=".6" fill="none"/><path d="M72 9 L67.5 19 L74 25.5 L69 33.5 L73 42 M74 25.5 L81.5 29 L84.5 36 M69 33.5 L62 38 L61 45" fill="none" stroke="#0a0505" stroke-width="1.8" stroke-linejoin="bevel"/><path d="M36 62 L40.5 68 L38.5 72 M53 113.5 L55.5 109 L53 106 M42 16 L46.5 23 L43.5 28 L46 33 M80 75 L76 80 L78 86" fill="none" stroke="#0a0505" stroke-width="1.3" stroke-linejoin="bevel"/><path d="M81 13 L92 22 L92 37 L87 35 L86.5 29 L81.5 27 L82.5 21 L77.5 18.5 Z" fill="#050203"/><path d="M41.4 68 L44 69 L43.4 85 L42.4 96 L41.2 84 Z M48.4 69.5 L50 69 L49.6 78 L49 82 Z M74.6 69 L77.4 68.5 L77 81 L76 91 L74.8 80 Z" fill="#050203"/></g>
    <clipPath id="tsa"><path d="M0 0H120V30H0ZM0 36H120V76H0ZM0 82H120V120H0Z"/></clipPath>
    <clipPath id="tsb"><rect y="30" width="120" height="6"/></clipPath>
    <clipPath id="tsc"><rect y="76" width="120" height="6"/></clipPath>
  </defs>
  <use href="#tsk" clip-path="url(#tsa)"/>
  <g class="ts-g1"><use href="#tsk" clip-path="url(#tsb)" transform="translate(6 0)"/></g>
  <g class="ts-g2"><use href="#tsk" clip-path="url(#tsc)" transform="translate(-5 0)"/></g>
  <g class="ts-px" fill="#d9cdb4"><path d="M91 17h3.4v3.4H91zM96 12h2.4v2.4H96zM95 22h2.6v2.6H95zM88 11h2v2h-2z"/></g>
  <g class="ts-px" fill="#ff6a3c">
    <path d="M113 38h6v6h-6zM112 52h3v3h-3zM116 62h4v4h-4zM1 70h5v5H1zM6 80h3v3H6z"/>
    <path fill="#35e0ff" d="M112 46h4v4h-4zM0 44h4v4H0zM5 36h3v3H5zM113 74h3v3h-3z"/>
  </g>
</svg>`;

function injectStyle() {
  if (styleInjected || typeof document === "undefined") return;
  styleInjected = true;
  const st = document.createElement("style");
  st.id = "tension-style";
  st.textContent = `.tension-warning{position:fixed;inset:0;z-index:50;pointer-events:none;display:flex;justify-content:center;align-items:flex-start;opacity:0;transition:opacity .45s}
.tension-warning.show{opacity:1}
.tension-warning.out{opacity:0}
.tension-card{margin-top:19vh;box-sizing:border-box;width:min(92vw,720px);padding:14px 22px 16px;text-align:center;font-family:var(--display);color:#f4ede0;background:linear-gradient(180deg,rgba(8,10,12,.94),rgba(8,10,12,.86));border:1px solid rgba(255,105,56,.6);box-shadow:0 12px 40px rgba(0,0,0,.7);text-shadow:0 0 18px rgba(255,75,45,.6),0 2px 4px #000;animation:tensionIn .55s steps(6,end) both}
.tension-skull{width:136px;height:auto;display:block;margin:0 auto 6px;filter:drop-shadow(-2.5px 0 0 rgba(53,224,255,.8)) drop-shadow(2.5px 0 0 rgba(255,45,85,.8));-webkit-mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px);mask-image:repeating-linear-gradient(180deg,#000 0 2px,rgba(0,0,0,.5) 2px 3px)}
.ts-g1{animation:tsGlitch 1.3s steps(1,end) infinite}
.ts-g2{animation:tsGlitch 1.3s steps(1,end) -.55s infinite}
.ts-eye{animation:tsEye 2.6s ease-in-out infinite}
@keyframes tsEye{0%,100%{opacity:1}45%{opacity:.35}55%{opacity:.35}}
.ts-px{animation:tsPix 1.3s steps(2,end) infinite}
@keyframes tsGlitch{0%,62%{transform:none}68%{transform:translateX(-9px)}76%{transform:translateX(4px)}84%,100%{transform:none}}
@keyframes tsPix{0%,100%{transform:none}50%{transform:translateY(-2px)}}
body:has(.tension-warning) #toast{top:auto!important;bottom:17vh!important}
.tension-card b{display:block;font-size:calc(clamp(26px,5vw,56px) * var(--txg, 1));letter-spacing:.16em;color:#ff6a3c}
.tension-card span{display:block;font-size:calc(clamp(12px,1.7vw,16px) * var(--tx, 1));letter-spacing:.06em;margin-top:4px;color:#ece6da}
.tension-card i{display:block;font-size:calc(12px * var(--tx, 1));margin-top:8px;color:#ffb08c;letter-spacing:.04em}
@keyframes tensionIn{0%{opacity:0;transform:translateY(-14px) scaleX(1.08);filter:brightness(2.4)}35%{opacity:1;transform:translateY(2px) scaleX(.96)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}100%{opacity:1;transform:none;filter:none}}
@media(max-height:520px){.tension-card{margin-top:13vh}.tension-skull{width:92px}}`;
  document.head.appendChild(st);
}

/** Sonido grave propio (sintetizado, sin assets nuevos; respeta el volumen general por `out()`). */
export function playTensionSound() {
  try {
    const a = audio(), now = a.currentTime;
    materia(a, cueOut(), "nucleo", 0.42, 0.85); resuena(a, cueOut(), 120, 48, now, 1.2, 0.1, 4);
  } catch { /* sin audio */ }
}

/** Muestra el aviso ~4 s al entrar en zona de tensión; no bloquea el control ni la mira. */
export function showTensionWarning(risk = 0): void {
  if (typeof document === "undefined") return;
  hideTensionWarning();
  injectStyle();
  const el = document.createElement("div");
  el.className = "tension-warning hud";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div class="tension-card">${SKULL_SVG}<b>${t("tension.title")}</b><span>${t("tension.warning")}</span>${risk ? `<i>${t("tension.risk", { n: risk })}</i>` : ""}</div>`;
  document.body.appendChild(el);
  warningEl = el;
  requestAnimationFrame(() => el.classList.add("show"));
  hideTimer = setTimeout(() => {
    el.classList.add("out");
    removeTimer = setTimeout(() => { el.remove(); if (warningEl === el) warningEl = null; }, 500);
  }, WARNING_MS);
}

export function hideTensionWarning() {
  if (hideTimer) clearTimeout(hideTimer);
  if (removeTimer) clearTimeout(removeTimer);
  hideTimer = removeTimer = null;
  warningEl?.remove();
  warningEl = null;
}
