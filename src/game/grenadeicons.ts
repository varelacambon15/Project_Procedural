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
  orb: '<circle cx="13" cy="12" r="5.4"/><path d="M13 3.200a8.800 8.800 0 0 1 7.700 4.500l-1.700 1a6.900 6.900 0 0 0-6-3.500zM21.500 12.500a8.800 8.800 0 0 1-4.300 7l-1-1.700a6.900 6.900 0 0 0 3.300-5.300zM8.600 19.700A8.800 8.800 0 0 1 4.300 11.500l2 .2a6.900 6.900 0 0 0 3.300 6.300z"/><circle cx="4" cy="6" r="1.500"/><circle cx="1.800" cy="10" r="1"/>',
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
  // Rayo de energía: palma con una onda gruesa que se abre
  ebeam: '<circle cx="4.5" cy="12" r="3.2"/><path d="M8.5 10.6L23 5.5v13L8.5 13.4z"/><path d="M8 7.4L20 2.6l.7 1.7L9.2 8.8zM8 16.6l12 4.8.7-1.7-11.5-4.5z"/>',
  // Onda de dispersión: ondas finas en abanico
  espread: '<circle cx="3.6" cy="12" r="2.6"/><path d="M7 11.3L23 11v2l-16-.3zM6.8 10.2L21.6 5.6l.6 1.9L7.2 11zM6.8 13.8l14.8 4.6.6-1.9L7.2 13zM6.2 9.2L17.6 1.4l1.1 1.6L6.9 10zM6.2 14.8l11.4 7.8 1.1-1.6L6.9 14z"/>',
  // Onda de choque: arcos que se abren desde la palma
  epulse: '<circle cx="4" cy="12" r="2.8"/><path d="M8.4 7.2l2-1.3a10 10 0 0 1 0 12.2l-2-1.3a7.6 7.6 0 0 0 0-9.6zM12.6 4.5l1.900-1.300a15 15 0 0 1 0 17.600l-1.900-1.300a12.700 12.700 0 0 0 0-15zM17 2.200l1.700-1.200a20 20 0 0 1 0 22l-1.700-1.200a17.900 17.900 0 0 0 0-19.600z"/>',
  // Onda continua: haz recto con pulsos y medidor
  estream: '<circle cx="4" cy="9.5" r="3"/><rect x="7.5" y="8" width="15.5" height="3" rx="1.5"/><path d="M10 5.8l3-2.6v2.6zM16 5.8l3-2.6v2.6zM10 13.2l3 2.6v-2.6zM16 13.2l3 2.6v-2.6z"/><path d="M2 19h20v3H2zm1 1v1h12v-1z" fill-rule="evenodd"/>',
  // Hoja de energía: media luna con estela
  eblade: '<path d="M6 2c9 1.5 14.500 5 16 10-1.500 5-7 8.500-16 10 6-3.200 9-6.500 9-10S12 5.200 6 2z"/><path d="M2 8.200h7.500v1.500H2zM1 11.300h9.500v1.500H1zM2 14.400h7.500v1.500H2z"/>',
  // Explosivo remoto: carga con antena que emite
  remote: '<path d="M4 11h13a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 17 21H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 11zm1.5 2.500v4.500h5v-4.500zM15 14.200a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z" fill-rule="evenodd"/><rect x="13.600" y="5" width="1.600" height="6.500"/><path d="M16.600 3.900l1.300-1a5 5 0 0 1 0 6l-1.300-1a3.300 3.300 0 0 0 0-4zM19.600 2l1.300-1a8.500 8.500 0 0 1 0 9.800l-1.300-1a6.800 6.800 0 0 0 0-7.800zM12.200 3.900l-1.300-1a5 5 0 0 0 0 6l1.300-1a3.300 3.300 0 0 1 0-4z"/>',
};

/** Lista de tipos con icono propio (mismo orden que GRENADE_KINDS). */
export const GRENADE_GLYPH_LIST = Object.keys(GRENADE_GLYPH) as GrenadeKind[];

/** Marcado del icono de una granada: silueta monocroma (currentColor) dentro de `.eqicon`, como el resto del HUD. */
export function grenadeIcon(kind: string): string {
  const g = GRENADE_GLYPH[kind as GrenadeKind] ?? GRENADE_GLYPH.frag;
  return `<span class="eqicon nadeicon" data-nade-icon="${kind}"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">${g}</g></svg></span>`;
}
