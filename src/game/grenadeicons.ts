// Iconos de granada del HUD (estilo Half-Life): una silueta plana monocroma por tipo, pintada con currentColor
// sobre un viewBox de 24×24. Datos puros (sin DOM ni three) para probarlos y compartirlos.
import type { GrenadeKind } from "./grenades";

/** Silueta (contenido SVG interior) de cada tipo de granada; todas distintas y solo con formas rellenas. */
export const GRENADE_GLYPH: Record<GrenadeKind, string> = {
  // Fragmentación: piña clásica con palanca
  frag: '<rect x="9" y="2" width="6" height="2.2" rx="0.6"/><rect x="11" y="3.8" width="2" height="2.6"/><circle cx="12" cy="14" r="7"/><path d="M16.5 5.5l3 1.4-1.2 2.2-3-1.2z"/>',
  // Incendiaria: llama sobre bote
  incendiary: '<path d="M12 1c2.2 2.6 3.4 4.4 3.4 6.2A3.4 3.4 0 0 1 12 10.6a3.4 3.4 0 0 1-3.4-3.4C8.6 5.4 9.8 3.6 12 1z"/><rect x="6.5" y="12" width="11" height="10" rx="3"/>',
  // Descarga: rayo
  shock: '<path d="M13.5 1 4 13.5h6.2L8 23l10.5-13h-6.6z"/>',
  // Racimo: cuerpo central y bombetas alrededor
  cluster: '<circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="3.5" r="2.2"/><circle cx="20" cy="10" r="2"/><circle cx="17.5" cy="19" r="2.2"/><circle cx="6.5" cy="19" r="2"/><circle cx="4" cy="10" r="2"/>',
  // Singularidad: espiral con núcleo
  singularity: '<path d="M12 2a10 10 0 1 0 10 10h-3.5a6.5 6.5 0 1 1-6.5-6.5z"/><circle cx="12" cy="12" r="2.6"/>',
  // Adhesiva: cuerpo que gotea y se pega
  sticky: '<path d="M9 2h6v2.2h-2v2.4A7 7 0 0 1 19 13c0 3-2 5-3.8 6.2l-.7 2.3a1.6 1.6 0 0 1-3.1-.2l.1-2.1A7.2 7.2 0 0 1 5 13a7 7 0 0 1 6-6.4V4.2H9z"/>',
  // Tiempo (estasis): reloj de arena
  time: '<path d="M5 2h14v2h-2v3.2c0 2-1.6 3.4-4 4.8 2.4 1.4 4 2.8 4 4.8V20h2v2H5v-2h2v-3.2c0-2 1.6-3.4 4-4.8-2.4-1.4-4-2.8-4-4.8V4H5z"/><rect x="7.5" y="5.2" width="9" height="1.7"/><rect x="7.5" y="17.1" width="9" height="1.7"/>',
  // Orbe: esfera con anillo
  orb: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14z" fill-rule="evenodd"/><path d="M1.5 14.5c1.6-1 5.6-1.7 10.5-1.7s8.9.7 10.5 1.7c-1.6 1-5.6 1.7-10.5 1.7S3.1 15.5 1.5 14.5z"/>',
  // Cuchillo: hoja arrojadiza
  knife: '<path d="M21.5 2.5c-5.5.3-10 2-13.2 5.2L6 10l4.5 3.5L14 10c.8-3 4-6.4 7.5-7.5zM8.5 14.5l-5 5 1.5 1.5 5-5z"/>',
  // Hacha: hoja con barba, pico y mango en diagonal
  axe: '<path d="M9.6 5.2l2.2-2.2 3 3C17.4 4.6 19.6 5 22 7.6c-.4 4-2.6 7-6.4 8.2-1-2-1.2-3.4-.6-5l-1.2-1.2L5 22l-2.6-2.4L11.6 7.4zM8.8 6L4.4 3.2 8 8.4z"/>',
  // Mina: cuerpo con patas y antena
  mine: '<circle cx="12" cy="13" r="5.5"/><rect x="10.8" y="4" width="2.4" height="3.5" rx="0.5"/><path d="M4 8.5l3 2-1.2 1.8-3-2zM20 8.5l-3 2 1.2 1.8 3-2zM9 19.5l-2.5 3 1.5 1.2 2.5-3zM15 19.5l2.5 3-1.5 1.2-2.5-3z"/>',
  // Cadena: eslabones enlazados
  chain: '<path d="M10 6a5 5 0 0 0 0 10h4a5 5 0 0 0 0-10h-4zm0 3h4a2 2 0 0 1 0 4h-4a2 2 0 0 1 0-4z" fill-rule="evenodd"/><rect x="11" y="1.5" width="2" height="3.2" rx="0.6"/><rect x="11" y="19.3" width="2" height="3.2" rx="0.6"/>',
  // Arpón: punta con arponcillo
  harpoon: '<path d="M21 3l-6.5 1 4 4L4 17.5 6.5 20 16 9.5l4 4L21 3zM3 18l3 3-3 1z"/>',
  // Dirigida: flecha con esquirlas
  dirfrag: '<path d="M12 1l10 9-8 3.2L12 22l-2-8.8L2 10z"/><circle cx="4" cy="20" r="1.4"/><circle cx="20" cy="20" r="1.4"/>',
  // Humera: nube
  smoke: '<circle cx="9" cy="10" r="4"/><circle cx="15" cy="9" r="4.5"/><circle cx="12" cy="14" r="4"/><rect x="4" y="14" width="16" height="4" rx="2"/>',
  // Choque en cadena: doble rayo
  shockchain: '<path d="M11 1 3 12.5h5.2L6 21l8-10h-5.3z"/><path d="M19 5l-4.5 6.5h2.8L16 17l5-6.8h-3z"/>',
  // Señuelo sonoro: altavoz con ondas
  siren: '<path d="M3 10h4l7-4v12l-7-4H3z"/><path d="M16.5 8.5l1.8-1.6a7.5 7.5 0 0 1 0 10.2l-1.8-1.6a5 5 0 0 0 0-7zM19.5 5.5l1.6-1.6a11 11 0 0 1 0 16.2l-1.6-1.6a8.5 8.5 0 0 0 0-13z"/>',
  // Congelación: copo de seis puntas
  cryo: '<path d="M11 2h2v20h-2zM3.3 6.5l1-1.7 16.4 9.5-1 1.7zM19.7 4.8l1 1.7L4.3 16l-1-1.7z"/>',
  // Tinta: gota con salpicaduras
  ink: '<path d="M12 2c3.8 5 7 8.4 7 12.4A7 7 0 0 1 5 14.4C5 10.4 8.2 7 12 2z"/><circle cx="18.5" cy="19" r="2"/><circle cx="4.5" cy="20" r="1.5"/>',
  // Cepo láser: bola con haces que salen a los lados
  snare: '<circle cx="12" cy="10" r="4.4"/><path d="M7 11.6L1 15.4l.6 1 6.3-3.5zM17 11.6l6 3.8-.6 1-6.3-3.5zM9 14.2L5.4 21.6l1.1.5 3.7-7.2zM15 14.2l3.6 7.4-1.1.5-3.7-7.2zM8.2 6.6L4 2.2l-.8.8 4.3 4.5zM15.8 6.6L20 2.2l.8.8-4.3 4.5zM11.4 15h1.2v7.5h-1.2z"/>',
};

/** Lista de tipos con icono propio (mismo orden que GRENADE_KINDS). */
export const GRENADE_GLYPH_LIST = Object.keys(GRENADE_GLYPH) as GrenadeKind[];

/** Marcado del icono de una granada: silueta monocroma (currentColor) dentro de `.eqicon`, como el resto del HUD. */
export function grenadeIcon(kind: string): string {
  const g = GRENADE_GLYPH[kind as GrenadeKind] ?? GRENADE_GLYPH.frag;
  return `<span class="eqicon nadeicon" data-nade-icon="${kind}"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">${g}</g></svg></span>`;
}
