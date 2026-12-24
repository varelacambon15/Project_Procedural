// Iconos de las súperes (24/12): antes eran caracteres sueltos («@», «♥», «»»), que cambiaban con la tipografía de cada
// sistema. Ahora, dibujos propios en un lienzo de 48×48 y dos tonos: trazo con el color del texto y acento con el de la súper.
import type { SuperId } from "./supers";

const T = Math.PI * 2, f = (n: number) => +n.toFixed(2);
const pt = (r: number, a: number, cx = 24, cy = 24) => `${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`;
/** Polígono o estrella de `n` puntas (r2 = radio de los valles). */
const pol = (n: number, r: number, r2 = r, a0 = -Math.PI / 2, cx = 24, cy = 24) => { const p: string[] = []; for (let i = 0; i < n; i++) { p.push(pt(r, a0 + (i / n) * T, cx, cy)); if (r2 !== r) p.push(pt(r2, a0 + ((i + 0.5) / n) * T, cx, cy)); } return `M${p.join("L")}Z`; };
const arc = (r: number, a: number, b: number, cx = 24, cy = 24) => `M${pt(r, a, cx, cy)}A${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${pt(r, b, cx, cy)}`;
const rays = (n: number, r0: number, r1: number, a0 = -Math.PI / 2) => Array.from({ length: n }, (_, i) => `M${pt(r0, a0 + (i / n) * T)}L${pt(r1, a0 + (i / n) * T)}`).join("");
const cir = (r: number, cx = 24, cy = 24) => `M${f(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const spiral = (a0: number, r0: number, r1: number, giro: number) => { const p: string[] = []; for (let i = 0; i <= 14; i++) { const k = i / 14; p.push(pt(r0 + (r1 - r0) * k, a0 + giro * k)); } return `M${p.join("L")}`; };

/** Color de acento. */
export const SUPER_COLOR: Record<SuperId, string> = { overload: "#ffb347", shockwave: "#9fe8ff", storm: "#7ab8ff", inferno: "#ff7a2a", stasis: "#8fe4ff", orbital: "#ff5a3a", seekers: "#ff9a3a", aegis: "#6fd0ff", deadeye: "#ff4a3a", vortex: "#b47aff", sentry: "#ffb347", zerog: "#b0a0ff", timestop: "#ffd76a", leech: "#ff4a6a", decoy: "#5fe8d0", spirit: "#ffe08a", railgun: "#5ab4ff", dash: "#7affd4", dome: "#6fd0ff", shards: "#c8a0ff", core: "#ff8a3a", torrent: "#ffcf5a", disc: "#ffbe2e", mech: "#ffa63a", swap: "#c57aff", mutiny: "#ff4a6e", echoes: "#5ad0ff", titan: "#ffa030", leviathan: "#30d8ff", rift: "#d8e4ff", ascend: "#ffd850" };
/** Por icono: [trazo], [acento de trazo], [relleno suave del acento], [relleno pleno del acento]. */
type Dib = { t?: string; a?: string; s?: string; l?: string };
const D: Record<SuperId, Dib> = {
  // un cartucho con la energía desbordando
  overload: { t: "M18 42V20l3-8h6l3 8v22ZM18 36h12M18 22h12", s: "M18 22h12v14H18Z", l: "M25.5 23l-5 7h3l-1.5 5 5.5-7h-3.2Z", a: "M10 16l3 3M8 26h4M38 16l-3 3M40 26h-4M24 4v4" },
  shockwave: { t: arc(20, 0.3, 1.27) + arc(20, 1.87, 2.84) + arc(20, 3.44, 4.41) + arc(20, 5.01, 5.98), a: cir(12.5), s: cir(12.5), l: pol(8, 7, 3.2) },
  storm: { t: "M12 24a7 7 0 0 1 1-14 10 10 0 0 1 19-1 8 8 0 0 1 4 15", s: "M12 24a7 7 0 0 1 1-14 10 10 0 0 1 19-1 8 8 0 0 1 4 15Z", l: "M27 17l-9 13h6l-4 13 12-16h-6l5-10Z", a: "M12 30l-3 7M38 30l-3 7" },
  inferno: { t: "M24 43c-9 0-14-6-14-13 0-8 7-11 8-21 5 3 7 7 7 11 2-1 3-3 3-5 6 5 10 10 10 16 0 7-5 12-14 12Z", s: "M24 43c-9 0-14-6-14-13 0-8 7-11 8-21 5 3 7 7 7 11 2-1 3-3 3-5 6 5 10 10 10 16 0 7-5 12-14 12Z", l: "M24 40c-5 0-7-3-7-6.500 0-4 4-5.500 5-10 4 3 9 6.500 9 11 0 3.500-3 5.500-7 5.500Z" },
  stasis: { t: rays(6, 0, 20) + [0, 1, 2, 3, 4, 5].map((i) => { const a = -Math.PI / 2 + (i / 6) * T; return `M${pt(18, a - 0.28)}L${pt(12.5, a)}L${pt(18, a + 0.28)}`; }).join(""), s: pol(6, 9.5, 9.5, 0), a: pol(6, 9.5, 9.5, 0), l: pol(6, 3.5) },
  // rayo desde el satélite
  orbital: { t: "M19 4h10v7H19ZM4 5h11v5H4ZM33 5h11v5H33ZM7.700 5v5M11.300 5v5M36.700 5v5M40.300 5v5M15 7.500h4M29 7.500h4", s: "M21.500 12h5L30 38H18Z", l: "M23.200 12h1.600l1 27h-3.600Z", a: "M10 39a14 4.500 0 0 0 28 0 14 4.500 0 0 0-28 0ZM16 39a8 2.300 0 0 0 16 0" },
  // tres misiles que convergen
  seekers: { t: "M24 5c3 3 4 6 4 9v8h-8v-8c0-3 1-6 4-9ZM20 17l-4 5v3l4-2M28 17l4 5v3l-4-2M9 19c2 2 3 4 3 6v6H6v-6c0-2 1-4 3-6ZM39 19c2 2 3 4 3 6v6h-6v-6c0-2 1-4 3-6Z", s: "M24 5c3 3 4 6 4 9v8h-8v-8c0-3 1-6 4-9Z", l: "M21.500 24h5L24 36ZM7 33h4l-2 8ZM37 33h4l-2 8Z", a: "M22.500 13h3" },
  aegis: { t: "M24 4l16 6v12c0 10-6 17-16 22C14 39 8 32 8 22V10Z", s: "M24 4l16 6v12c0 10-6 17-16 22C14 39 8 32 8 22V10Z", a: pol(6, 8.5, 8.5, 0, 24, 22) + "M24 10.500v4.100M24 29.400v6M13 16l3.600 2M35 16l-3.600 2M14 29l2.900-1.600M34 29l-2.900-1.600", l: pol(6, 3.6, 3.6, 0, 24, 22) },
  deadeye: { t: "M4 24c5-9 12-13 20-13s15 4 20 13c-5 9-12 13-20 13S9 33 4 24ZM24 3v5M24 40v5", s: cir(8.5), a: cir(8.5) + "M24 13v5M24 30v5M13 24h5M30 24h5", l: cir(3) },
  vortex: { t: spiral(0, 5, 21, 3.6) + spiral(T / 3, 5, 21, 3.6), a: spiral((T / 3) * 2, 5, 21, 3.6), s: cir(11), l: cir(4.5) },
  sentry: { t: "M14 14h16v11H14ZM30 16h12M30 21h9M22 25v5M22 30L10 43M22 30l12 13M22 30v13M10 17h4v6h-4Z", s: "M14 14h16v11H14Z", l: "M18 17.500h8v3.500h-8Z", a: "M22 14V7M17 7h10" },
  // un cuerpo que sube y el suelo que se queda atrás
  zerog: { t: "M20.500 13a4 4 0 1 1 8 0a4 4 0 0 1-8 0ZM21 20h7l1 10h-8ZM21 21l-8-4-4 3M28 21l8 5 4-3M22 30l-5 6 2 5M28 30l6 3 1 6", s: "M21 20h7l1 10h-8Z", a: "M7 12l4-5 4 5M34 15l4-5 4 5M9 44h30", l: "M22 11.500h5v2.500h-5ZM6 30l3-1.500 2 3-3 1.500ZM41 32l3 1-1 3-3-1Z" },
  timestop: { t: cir(19) + rays(12, 16, 19), s: cir(19), a: "M24 24V11M24 24l8 5", l: cir(2.6) + "M21 1.500h6V5h-6Z" },
  leech: { t: "M24 41C12 32 6 26 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 8-6 14-18 23Z", s: "M24 41C12 32 6 26 6 18a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 8-6 14-18 23Z", a: "M9 24h7l3-7 5 13 4-8 2 2h9", l: "M24 4c2 3 3 4.500 3 6.200a3 3 0 0 1-6 0C21 8.500 22 7 24 4Z" },
  // el soldado y su copia
  decoy: { t: "M12 11a5 5 0 0 1 10 0v3a5 5 0 0 1-10 0ZM5 42V29c0-5 4-8 8-8h8c4 0 8 3 8 8v13", a: "M27 9a5 5 0 0 1 9 2v3a5 5 0 0 1-7 4M32 21c6 0 11 3 11 8v13M33 42V31", s: "M27 9a5 5 0 0 1 9 2v3a5 5 0 0 1-7 4ZM31 21c7 0 12 3 12 8v13H33V29c0-3-1-6-2-8Z", l: "M39 27h2v2h-2ZM36 33h2v2h-2ZM39 37h2v2h-2ZM14 10.500h6v2.500h-6Z" },
  spirit: { t: rays(12, 15, 21), s: cir(12), a: cir(12) + spiral(0, 3, 11, 3.3) + spiral(Math.PI, 3, 11, 3.3), l: cir(4) },
  railgun: { t: "M3 15h26v5H3ZM3 28h26v5H3ZM8 20v8M15 20v8M22 20v8M3 12v24", s: "M3 20h41v8H3Z", l: "M6 23h39v2H6Z", a: "M34 14l4 4M34 34l4-4M41 17l2 2M41 31l2-2" },
  dash: { t: "M21 8l15 16-15 16M30 8l15 16-15 16", s: "M21 8h9l15 16-15 16h-9l15-16Z", a: "M3 15h15M8 24h18M3 33h15", l: "M10 8.500h6v2h-6ZM10 37.500h6v2h-6Z" },
  dome: { t: "M4 38a20 20 0 0 1 40 0ZM2 38h44M2 42h44", s: "M4 38a20 20 0 0 1 40 0Z", a: "M24 18v20M14 20.700C10 26 9.500 32 9.500 38M34 20.700C38 26 38.500 32 38.500 38M6.500 29h35", l: "M24 28.500a2.700 2.700 0 1 1 0 .1ZM20 38c0-4 1.500-6 4-6s4 2 4 6Z" },
  shards: { t: "M24 3l5 12-5 14-5-14ZM19 15h10", s: "M24 3l5 12-5 14-5-14Z", a: "M9 17l5 6 1 13-7-9ZM39 17l-5 6-1 13 7-9ZM24 32l3 5-3 8-3-8Z", l: "M9 17l5 6 1 13ZM39 17l-5 6-1 13ZM24 3v26l-5-14Z" },
  core: { t: "M14 4h20l4 6v6l-4-3H14l-4 3v-6ZM14 44h20l4-6v-6l-4 3H14l-4-3v6Z", s: cir(9), a: arc(12, -0.5, 0.5) + arc(12, Math.PI - 0.5, Math.PI + 0.5) + "M4 24h4M40 24h4", l: pol(10, 7.5, 4.2) },
  torrent: { t: "M4 10h12l4 4-4 4H4ZM4 20h18l4 4-4 4H4ZM4 30h12l4 4-4 4H4Z", s: "M4 20h18l4 4-4 4H4Z", a: "M26 14h8M26 34h8M32 24h12", l: "M37 11l5 3-5 3ZM37 31l5 3-5 3ZM8 22.500h11v3H8Z" },
  // rueda dentada en vuelo, con su estela
  // casco de frente con hombreras
  mech: { t: "M15 20l3-11h12l3 11-4 9H19ZM4 22l9-5 2 8-3 9H5ZM44 22l-9-5-2 8 3 9h7ZM17 32h14l3 12H14Z", s: "M15 20l3-11h12l3 11-4 9H19Z", a: "M19 19l10 0M24 9v5M8 34v8M40 34v8", l: "M19 17h10l-1.500 4h-7Z" },
  disc: { t: pol(12, 17, 13.5, 0, 29, 24) + cir(9, 29, 24), s: cir(13, 29, 24), a: "M3 14h9M1 24h9M3 34h9" + [0, 1, 2].map((i) => `M${pt(4, (i / 3) * T, 29, 24)}L${pt(9, (i / 3) * T, 29, 24)}`).join(""), l: cir(3.6, 29, 24) },
  // dos cuerpos que se cambian el sitio
  swap: { t: "M8 14a4 4 0 1 1 8 0a4 4 0 0 1-8 0ZM5 38v-9c0-4 3-7 7-7s7 3 7 7v9ZM32 14a4 4 0 1 1 8 0a4 4 0 0 1-8 0ZM29 38v-9c0-4 3-7 7-7s7 3 7 7v9Z", s: "M29 38v-9c0-4 3-7 7-7s7 3 7 7v9ZM32 14a4 4 0 1 1 8 0a4 4 0 0 1-8 0Z", a: "M14 6c6-4 14-4 20 0M34 43c-6 3-14 3-20 0", l: "M37.500 8.500l-6-.500 3.500-5ZM10.500 40.500l6 .500-3.500 5Z" },
  // soldado marcado y los hilos que lo mueven
  mutiny: { t: "M18 23a6 6 0 0 1 12 0v3a6 6 0 0 1-12 0ZM10 45v-3c0-5 4-8 9-8h10c5 0 9 3 9 8v3", s: "M10 45v-3c0-5 4-8 9-8h10c5 0 9 3 9 8v3Z", a: "M8 3l6 34M24 3v14M40 3l-6 34M5 3h38", l: "M20 22.500l3.200 1.500-3.200 1ZM28 22.500l-3.200 1.500 3.200 1ZM24 36l3 4-3 4-3-4Z" },
  // tú y tres copias detrás
  echoes: { t: "M19.500 19a4.500 4.500 0 1 1 9 0a4.500 4.500 0 0 1-9 0ZM14 45V34c0-4 3-7 7-7h6c4 0 7 3 7 7v11Z", s: "M4 38V27c0-3 2-5 5-5h4M44 38V27c0-3-2-5-5-5h-4M19 9a5 5 0 0 1 10 0Z", a: "M6.500 15a3.500 3.500 0 1 1 7 0a3.500 3.500 0 0 1-7 0ZM34.500 15a3.500 3.500 0 1 1 7 0a3.500 3.500 0 0 1-7 0ZM11 38H4V27c0-3 2-5 5-5h3M37 38h7V27c0-3-2-5-5-5h-3M20.500 9a3.500 3.500 0 1 1 7 0", l: "M21.500 32h5v5h-5Z" },
  // puño acorazado que revienta lo que toca
  titan: { t: "M3 16h11v17H3ZM14 14h6c0-4 3-6 7-6h5c4 0 6 3 6 6v20c0 4-3 6-7 6h-6c-4 0-6-3-6-6h-5Z", s: "M14 14h6c0-4 3-6 7-6h5c4 0 6 3 6 6v20c0 4-3 6-7 6h-6c-4 0-6-3-6-6h-5Z", a: "M27 16h11M27 24h11M27 32h11M43 10l3-3M44 24h3M43 38l3 3", l: "M6 20h5v9H6ZM18 21l5-1v8l-5-1Z" },
  // serpiente que se enrosca con las fauces abiertas
  leviathan: { t: "M27 14l15-4-7 7 9 3-13 5c-4 2-10 1-14-2 1-6 4-9 10-9Z", s: "M27 14l15-4-7 7 9 3-13 5c-4 2-10 1-14-2 1-6 4-9 10-9Z", a: "M17 21C6 20 2 28 8 33s24 1 30 5-3 8-10 6M12 25l-4-5M9 33l-6 1M20 34l-2 6M30 34l1 6M22 13l-5-6M27 13l-2-8", l: "M26 17l4 .500-2.500 2ZM35 17l-3 4 4-2.500ZM26 45l-6-2 6-2Z" },
  // tajos cruzados y el cuerpo partido
  rift: { t: "M6 42L40 6l2 2L10 44ZM8 8l34 32", s: pol(4, 13), a: "M4 20l14-6M30 36l14-6M18 44l5-9M27 11l4-8", l: "M24 14l10 10-7.500 1.500L24 34 14 24l7.500-1.500Z" },
  // figura en alto con el aura encendida
  ascend: { t: "M20.500 13a3.500 3.500 0 1 1 7 0a3.500 3.500 0 0 1-7 0ZM20 19h8l1 11h-10ZM20 20l-8 5M28 20l8 5M21 30l-2 11M27 30l2 11", s: "M24 1c3 5 14 10 14 23 0 9-5 16-9 20H19c-4-4-9-11-9-20C10 11 21 6 24 1Z", a: "M24 1c3 5 14 10 14 23 0 9-5 16-9 20M24 1c-3 5-14 10-14 23 0 9 5 16 9 20M4 34l2 6M44 34l-2 6", l: cir(2.4, 11, 26) + cir(2.4, 37, 26) },
};
/** SVG en línea: hereda el color y el tamaño (1em) del texto que lo contiene. */
export function superIcon(id: string): string {
  const d = D[id as SuperId]; if (!d) return "◆";
  return `<svg class="sicon" viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true" style="--sc:${SUPER_COLOR[id as SuperId]}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${d.s ? `<path d="${d.s}" fill="var(--sc)" fill-opacity=".22"/>` : ""}${d.t ? `<path d="${d.t}" stroke="currentColor"/>` : ""}${d.a ? `<path d="${d.a}" stroke="var(--sc)"/>` : ""}${d.l ? `<path d="${d.l}" fill="var(--sc)"/>` : ""}</svg>`;
}
/** Candado pequeño sobre el icono de una súper sin desbloquear. */
export const candado = () => `<svg class="slock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M4.500 11h15v10.500h-15Z" fill="currentColor"/><path d="M12 14.500v3.500" stroke="#0b1216" stroke-width="2.400" stroke-linecap="round"/></svg>`;
/** Súper secreta: una silueta sin nombre. */
export const incognita = () => `<svg class="sicon" viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${pol(6, 20)}" stroke-dasharray="4 4" fill="currentColor" fill-opacity=".08"/><path d="M18.500 19a5.500 5.500 0 1 1 8 5c-1.800 1-2.500 2-2.500 4M24 33.500v.1" stroke-width="3"/></svg>`;
