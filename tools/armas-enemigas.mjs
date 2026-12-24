#!/usr/bin/env node
// Cuece las armas de los enemigos: node tools/armas-enemigas.mjs [tipo…]  → assets/enemigos/armas/<tipo>.bin
// Volver a pasarlo cuando cambien el generador, el ensamblador o los modelos de las armas.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";

const raiz = resolve(import.meta.dirname, ".."), sale = resolve(raiz, "assets/enemigos/armas");
globalThis.fetch = async (u) => new Response(await readFile(resolve(raiz, "assets", String(u).replace(/^\.?\//, ""))), { status: 200 });
const ctx = new Proxy({}, { get: () => () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }), createElementNS: () => ({ style: {}, setAttribute() {}, addEventListener() {} }) };
globalThis.self ??= globalThis;
const v = await createServer({ root: raiz, server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
try {
  const [{ WeaponGenerator }, { WeaponAssembler }, { ligera }, E] = await Promise.all(["/src/weapons/generator.ts", "/src/weapons/assembler.ts", "/src/weapons/ligera.ts", "/src/game/enemyguns.ts"].map((m) => v.ssrLoadModule(m)));
  const gen = new WeaponGenerator(JSON.parse(readFileSync(resolve(raiz, "assets/weapons/manifest.json"), "utf8"))), asm = new WeaponAssembler(gen, "./weapons/"), tipos = process.argv.slice(2);
  mkdirSync(sale, { recursive: true }); let kb = 0;
  for (const k of tipos.length ? tipos : E.armados()) {
    const { spec, type } = E.armaDeTipo(gen, k), w = await asm.assemble(spec), b = E.guarda(E.deMontada(w, ligera(w.group), type));
    writeFileSync(resolve(sale, E.ficheroArma(k)), b); kb += b.length / 1024; console.log(k.padEnd(18), type.padEnd(8), `${(b.length / 1024) | 0} KB`);
  }
  console.log(`total ${(kb / 1024).toFixed(2)} MB`);
} finally { await v.close(); }
