// Iconos de los módulos del pozo (Descenso): trazos en un lienzo de 24 × 24, uno por módulo.
const BALA = "M9 21V9.5C9 6 10.5 3.5 12 2.5c1.5 1 3 3.5 3 7V21zM9 17.5h6M9 10h6", ESCUDO = "M12 3l7.5 2.8v5.4c0 4.6-3 7.9-7.5 9.8-4.5-1.9-7.5-5.2-7.5-9.8V5.8z", CAJA = "M8 3h7l1.5 18H7z", RAYO = "M13 2.5L6.5 13H11l-1 8.5L17.5 10H13z";
const P: Record<string, string> = {
  calibre: `${BALA}M18.5 5v6M21.5 8h-6`, martillo: "M4 20l8.5-8.5M10 7l7 7M9 8l5-5 7 7-5 5zM3 6h3M3 10h2", cargador: `${CAJA}M9.5 7h5M9.7 10.5h5M9.9 14h5.2M20.5 8v6M17.9 11h5`, perfora: "M2 12h20M18 8l4 4-4 4M8 4v5M8 15v5M14 4v5M14 15v5",
  caliente: "M12 21c-3.9 0-6.5-2.6-6.5-6 0-4 3.5-5.5 3.5-9.5 2.5 1 4 3 4 5.5 1-.5 1.5-1.5 1.5-2.5 2.5 1.5 4 4 4 6.5 0 3.4-2.6 6-6.5 6zM12 21c-1.5 0-2.5-1-2.5-2.5 0-1.7 2.5-2.5 2.5-4.5 1.5 1 2.5 2.5 2.5 4.5 0 1.5-1 2.5-2.5 2.5",
  suela: "M7 3h5v8l7 3.5c1.5.8 2 1.8 2 3.5H7zM7 21h14M2 7h3M1.5 11H5M2 15h3", placa: `${ESCUDO}M12 7.5v8M8 11.5h8`, sangre: "M12 3c3.5 4.5 6 7.8 6 11.3A6 6 0 0 1 12 21a6 6 0 0 1-6-6.7C6 10.8 8.5 7.5 12 3zM9 14.5a3 3 0 0 0 3 3.2", bolsillo: "M4 5h16v9c0 4-3.5 6.5-8 6.5S4 18 4 14zM4 9h16M12 12l2.5 2.5L12 17l-2.5-2.5z",
  ladron: "M4 21l7-7M9.5 10.5l4 4M12 8l4 4 5-9zM5 5l1 2 2 1-2 1-1 2-1-2-2-1 2-1z", gracia: "M12 2v4M12 18v4M2 12h4M18 12h4M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM9.5 9.5l5 5M14.5 9.5l-5 5", gatillo: `M4 4h12v4c0 6-2.5 9-7 9M9 8c0 3 .5 5 2 7M20 9l-3 5h3.5l-2 5`, desenfunde: "M3 8h12l1 3h-4l-1.5 3H7l-2 6H2l2-9zM19 4l2.5 3L19 10M14 17h7M16 20h5",
  descarga: `${RAYO}M4 6a9 9 0 0 0 0 12M20 6a9 9 0 0 1 0 12`, caida: "M12 2v11M8 9l4 4 4-4M3 20c2-3 4-3 5 0M10 20c1-2 3-2 4 0M16 20c1-3 3-3 5 0", desliz: "M3 20h18M4 16l6-2 4-6 4 1M14 8l-3-3-4 1M17.5 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM16 15l5 1", aliento: "M3 12h4l2-5 3 10 2.5-7 1.5 2h5M12 3v1.5M12 19.5V21", reactivo: `M12 6l4.5 1.7v3.5c0 2.9-1.8 5-4.5 6.3-2.7-1.3-4.5-3.4-4.5-6.3V7.7zM3.5 5a12 12 0 0 0 0 14M20.5 5a12 12 0 0 1 0 14`,
  regateo: "M3 12l9-9h8v8l-9 9zM16.5 6.5v.1M8.5 12.5l4 4M12.5 11l-4.5 1.5", ancla: "M12 7v14M12 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 10.5h8M4 13c0 5 3.5 8 8 8s8-3 8-8M4 13l-2 2.5M4 13l2.5 2M20 13l2 2.5M20 13l-2.5 2", senuelo: "M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3.5 20c0-4 2-6.5 5.5-6.5s5.5 2.5 5.5 6.5M15 5.5a3 3 0 0 1 0 5M17.5 14c2 1 3 3.2 3 6", firma: "M4 18c3-1 4-12 7-12s-2 12 1 12 3-6 5-6 0 5 3 4M3 21.5h18",
  ultima: "M4 5h16v11h-9l-4.5 4.5V16H4zM12 7.5v4M12 13.7v.1", vida: "M12 20.5C6 16.5 3.5 13 3.5 9.5A4.5 4.5 0 0 1 12 7.3a4.5 4.5 0 0 1 8.5 2.2c0 3.5-2.5 7-8.5 11zM12 10v6M9 13h6", midas: "M12 12.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v.5M6 4l.6.6M18 4l-.6.6M5 21c0-4.5 3-6.5 7-6.5s7 2 7 6.5M9.5 18h5", simbiosis: "M9 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM15 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM12 9.5v5", contrasena: "M5 11h14v9.5H5zM8 11V8a4 4 0 0 1 8 0v3M8.5 15.7h.1M12 15.7h.1M15.5 15.7h.1",
  hambre: "M3 6c6 4 12 4 18 0v5c-2 6-5 8.5-9 8.5S5 17 3 11zM6 8l1.5 4L9.5 9l2.5 4 2.5-4 2 3L18 8M8 18.5l1.5-3 2.5 3 2.5-3 1.5 3", pacto: "M7 3l3 6-4 4 5 8M7 3c4 0 8 2 10 6M13 13c2.5 3.3 4 4.5 4 6.5a2 2 0 0 1-4 0c0-2 0-3.5 0-6.5z", prisa: "M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 13l4-4M9.5 2.5h5M12 2.5V5M1.5 9H4M1 13h2.5", avaricia: "M7 9l-3-4 4 1 4-4 4 4 4-1-3 4zM6.5 9C5 11 4 13.5 4 16c0 3.5 3 5 8 5s8-1.5 8-5c0-2.5-1-5-2.5-7M12 12.5v5M10 14l2-1.5 2 1.5M10 16l2 1.5 2-1.5",
};
export const modIcon = (id: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[id] ?? P.calibre}"/></svg>`;
export const MOD_ICONS = Object.keys(P);

/** Iconos de los tratos del santuario. */
const TR: Record<string, string> = {
  sangre: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9.500 15a2.500 2.500 0 0 0 2.500 2.500", peso: "M9 6a3 3 0 1 1 6 0M6 9h12l2 11H4zM9 14h6",
  tiempo: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9", eco: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14",
  riesgo: "M12 3l9 17H3zM12 9v5M12 17v.500", ofrenda: "M4 15h16l-2 5H6zM12 12V3M8 7l4-4 4 4",
};
export const tratoIcon = (id: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TR[id] ?? TR.riesgo}"/></svg>`;

/** Iconos de los artículos de las tiendas del pozo. */
const AR: Record<string, string> = {
  arma: "M2 9h17v4h-6l-1 2H9l-1 5H4l1-7H2zM19 10h3", rareza: "M12 3l3 6 6 1-4.500 4.500 1 6.500-5.500-3-5.500 3 1-6.500L3 10l6-1z", vida: "M4 7h16v12H4zM9 7V4h6v3M12 10v6M9 13h6", vidamax: "M12 20C5 15 3 11 3 8a4.500 4.500 0 0 1 9-1.500A4.500 4.500 0 0 1 21 8c0 3-2 7-9 12zM12 9v5M9.500 11.500h5",
  municion: "M6 21V9l2-5 2 5v12zM14 21V9l2-5 2 5v12zM6 17h4M14 17h4", llave: "M8 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h9v4M17 12v3", vendellave: "M8 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 10h9v4M5 20h12M14 17l3 3-3 3", calma: "M3 12h4l2-5 3 10 2-5h7M5 20h14", caja: "M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9", cambia: "M5 9a7 7 0 0 1 13-2M19 3v5h-5M19 15a7 7 0 0 1-13 2M5 21v-5h5",
};
AR.fg = "M12 2.500l7 5v9l-7 5-7-5v-9zM12 7.500l3 2.200v4.600l-3 2.200-3-2.200V9.700z"; AR.calavera = "M12 3c-4.500 0-7.500 3-7.500 7 0 2.500 1.200 4.300 3 5.300V19h9v-3.700c1.800-1 3-2.800 3-5.300 0-4-3-7-7.500-7zM8.500 9.500l2 1.500-2 1.500zM15.500 9.500l-2 1.500 2 1.500zM10.500 19v-2M13.500 19v-2"; AR.modulo = "M7 7h10v10H7zM10 10h4v4h-4zM9.500 7V3.500M14.500 7V3.500M9.500 20.500V17M14.500 20.500V17M7 9.500H3.500M7 14.500H3.500M20.500 9.500H17M20.500 14.500H17"; AR.nada = "M6 6l12 12M18 6L6 18";
export const tiendaIcon = (id: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${AR[id] ?? AR.caja}"/></svg>`;
