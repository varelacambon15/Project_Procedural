// Hijo de gatecold-costes: proceso FRESCO por medición (lo lanza el padre, secuencial).
// Cronometra SOLO llamadas ya importado el módulo (el arranque de vite-node queda fuera):
// constructor (solo contexto), 1ª prepare() de este ancho (fría: shared("hoja",w) vacía) y la
// prepare() de una segunda Gate del mismo ancho (caliente de control, en este mismo proceso).
// Emite una línea GATECOLD_JSON con tiempos y conteo de mallas de hojas.
// Uso: npx vite-node tools/gatecold-child.ts <ancho>
import "../tests/fakedom";
import * as THREE from "three";
import { Gate } from "../src/game/gates";

const arg = process.argv.slice(2).map(Number).find((n) => Number.isFinite(n) && n > 0);
if (!arg) { console.error("gatecold-child: falta <ancho>"); process.exit(2); }
const w = arg;
const mallas = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };

const tCtor0 = performance.now();
const g1 = new Gate(w);
const ctorMs = performance.now() - tCtor0;
const antes = mallas(g1.group);
const t0 = performance.now();
g1.prepare();
const coldMs = performance.now() - t0;
const leafMeshes = mallas(g1.group) - antes;

const g2 = new Gate(w);
const t1 = performance.now();
g2.prepare();
const warmMs = performance.now() - t1;
const leafMeshes2 = (() => { const antes2 = 0; void antes2; let n = 0; g2.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; })();

console.log("GATECOLD_JSON " + JSON.stringify({
  width: w,
  ctorMs: Math.round(ctorMs * 100) / 100,
  coldMs: Math.round(coldMs * 100) / 100,
  warmMs: Math.round(warmMs * 100) / 100,
  leafMeshes,
  totalMeshesG2: leafMeshes2,
}));
