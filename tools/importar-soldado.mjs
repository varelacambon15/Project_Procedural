#!/usr/bin/env node
// node tools/importar-soldado.mjs soldado_base [--aprobar]: raw/tripo/soldados/<id>.{json,esqueleto.glb,piezas.glb} → assets/enemigos/<id>.glb
// y assets/enemigos/lejos/<id>.glb. Sin --aprobar los deja en raw/tripo/salida/ para mirarlos.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { leerGLB } from "./lib/glb-general.mjs"; import { importarSoldado } from "./lib/soldado.mjs";
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [id, ...o] = process.argv.slice(2), D = path.join(RAIZ, "raw/tripo/soldados"); if (!id) { console.error("falta el nombre: node tools/importar-soldado.mjs soldado_base"); process.exit(1); }
const lee = async (s) => leerGLB(readFileSync(path.join(D, `${id}.${s}.glb`))), r = importarSoldado(await lee("esqueleto"), await lee("piezas"), JSON.parse(readFileSync(path.join(D, id + ".json"), "utf8")));
const base = path.join(RAIZ, o.includes("--aprobar") ? "assets/enemigos" : "raw/tripo/salida"); mkdirSync(path.join(base, "lejos"), { recursive: true }); writeFileSync(path.join(base, id + ".glb"), r.cerca.glb); writeFileSync(path.join(base, "lejos", id + ".glb"), r.lejos.glb);
const I = r.informe; console.log(`· triángulos ${I.triangulos.join(" → ")} (de cerca, de lejos) · ${(r.cerca.glb.length / 1024).toFixed(0)} KB y ${(r.lejos.glb.length / 1024).toFixed(0)} KB`); console.log("· piezas: " + Object.entries(I.piezas).map((e) => e.join(" ")).join(", ")); if (o.includes("--piezas")) console.log(I.segmento); console.log("· pivotes: " + Object.entries(I.pivotes).map(([n, p]) => n + " " + p.map((x) => x.toFixed(3)).join("/")).join(", ")); console.log("✓ " + path.relative(RAIZ, base));
