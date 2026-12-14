// Contexto de lienzo falso para construir mapas de la incursión en Node (vitest no trae DOM). Se importa como efecto
// secundario ANTES que raid.ts: al cargarse waves.ts/dummies.ts se crean texturas de lienzo a nivel de módulo.
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
(globalThis as unknown as { document: unknown }).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }),
  createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
};

export {};
