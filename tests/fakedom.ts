// Contexto de lienzo falso para construir mapas de la incursión en Node (vitest no trae DOM). Se importa como efecto
// secundario ANTES que raid.ts: al cargarse waves.ts/dummies.ts se crean texturas de lienzo a nivel de módulo.
// (los degradados devuelven un objeto con `addColorStop`; el resto de métodos, un resultado con `data`)
const grad = { addColorStop: () => {} };
const ctx = new Proxy({}, { get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};

export {};
