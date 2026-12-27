import type { CrateId } from "../shop";

/** Lo que se ve dentro de cada cápsula, en silueta (sobre una ventana de 60×96 centrada en 0,0). */
const DENTRO: Record<string, string> = {
  common: `<path d="M-19-9h34v3h4v5h-24l-3 4h-3l-4 14h-10l4-15v-7h2z"/>`,
  advanced: `<path d="M-26-6h11l3-3h22v3h15v3h-15v4h-9l3 12h-6l-4-11h-3l-3 7h-6l2-8-10 5z"/>`,
  elite: `<path d="M-27-3h11l3-4h20v3h19v3h-19v4h-9l3 11h-6l-4-10h-3l-3 7h-6l2-8-8 4zM-9-13h13v3h-13zM0-36l2.6 6 6.4.6-4.8 4.300 1.400 6.300L0-22.200l-5.600 3.400 1.400-6.300L-9-29.400l6.400-.6z"/>`,
  gear: `<path d="M-6-30h9v4h5v5h-4v3a12 12 0 1 1-10 0v-3h-3v-6h3z"/><path d="M-18 14l18-5 18 5v9q0 10-18 17q-18-7-18-17z" fill-opacity=".55"/>`,
  parts: `<path d="M-23-24h28v3h10v7h-10v3h-6v5h-14v-5h-8zM-21 2h36v4h6v6h-6v4h-36zM-17 24h24l5 3v6l-5 3h-24z"/>`,
};

/** Cápsula del terminal: cuerpo metálico con tapas, nervios, ventana encendida en su color y la silueta de lo que trae. */
export function capsulaSvg(id: CrateId): string {
  const k = `cap-${id}`, nervio = (y: number) => `<path d="M-46 ${y}h92v5h-92z" fill="url(#${k}m)"/><path d="M-46 ${y}h92" stroke="#dfe9ea" stroke-opacity=".35"/>`;
  return `<svg class="capsula" viewBox="-70 -104 140 208" aria-hidden="true"><defs>
    <linearGradient id="${k}m"><stop offset="0" stop-color="#15191b"/><stop offset=".22" stop-color="#7d888b"/><stop offset=".36" stop-color="#3b4346"/><stop offset=".74" stop-color="#202628"/><stop offset=".92" stop-color="#5a6467"/><stop offset="1" stop-color="#101314"/></linearGradient>
    <radialGradient id="${k}l" r=".75"><stop offset="0" stop-color="var(--c)" stop-opacity=".75"/><stop offset="1" stop-color="var(--c)" stop-opacity=".1"/></radialGradient></defs>
    <ellipse cx="0" cy="96" rx="58" ry="7" fill="var(--c)" opacity=".16"/>
    <path d="M-30-96h60l12 12v10h-84v-10zM-42 74h84v10l-12 12h-60l-12-12z" fill="url(#${k}m)"/><path d="M-16-101h32v6h-32zM-26-88h52v4h-52zM-26 86h52v3h-52z" fill="#0c0f10"/>
    <path d="M-48-74h96v148h-96z" fill="url(#${k}m)"/>
    <path d="M-34-56h68l5 6v100l-5 6h-68l-5-6v-100z" fill="#05090a" stroke="#0b0e0f" stroke-width="3"/><path d="M-34-56h68l5 6v100l-5 6h-68l-5-6v-100z" fill="url(#${k}l)" stroke="var(--c)" stroke-opacity=".75"/>
    <g fill="var(--c)" stroke="#fff" stroke-opacity=".35" stroke-width=".6">${DENTRO[id] ?? ""}</g>
    <path d="M-30-52h16l-24 62v-56z" fill="#fff" opacity=".09"/>${nervio(-70)}${nervio(64)}
    <path d="M-54-50h7v26h-7zM47-50h7v26h-7zM-54 24h7v26h-7zM47 24h7v26h-7z" fill="url(#${k}m)" stroke="#0b0e0f"/><path d="M-52-44v14M52-44v14M-52 30v14M52 30v14" stroke="var(--c)" stroke-width="1.500"/>
    <g fill="#0b0e0f"><circle cx="-41" cy="-66" r="1.800"/><circle cx="41" cy="-66" r="1.800"/><circle cx="-41" cy="67" r="1.800"/><circle cx="41" cy="67" r="1.800"/></g></svg>`;
}
