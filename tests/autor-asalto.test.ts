// Asalto generado (src/game/autor/asalto.ts): muchas semillas, y todas se pueden jugar de principio a fin y en el orden que piden.
import { describe, expect, it } from "vitest";
import type { Efecto, Nivel } from "../src/data/niveles/tipos";
import waves from "../src/data/waves.json";
import { generaAsalto, pegasAsalto, SITIOS, type Cierre, type Largo, type Sitio, type Tarea } from "../src/game/autor/asalto";
import { redDe } from "../src/game/autor/gente";
import { DE } from "../src/game/autor/lienzo";
import { Guion } from "../src/game/lugar/guion";

const LARGOS: Largo[] = ["corto", "medio", "largo"], CIERRES: Cierre[] = ["jefe", "aguantar", "cargas"], TAREAS: Tarea[] = ["corriente", "tarjeta", "datos", "valvulas", "mando"], NT = { corto: 1, medio: 2, largo: 3 };
const casos = (Object.keys(SITIOS) as Sitio[]).flatMap((sitio, i) => LARGOS.map((largo, j) => ({ seed: 300 + i * 31 + j * 7, sitio, largo, cierre: CIERRES[(i + j) % 3], dificultad: ((i + j * 2) % 3) as 0 | 1 | 2, tareas: Array.from({ length: NT[largo] }, (_, k) => TAREAS[(i + j + k * (k ? 2 : 1)) % 5]).map((t, k) => (k && t === "corriente" ? "mando" : t)).filter((t, k, l) => l.indexOf(t) === k) as Tarea[] }))).map((c) => ({ ...c, tareas: c.tareas.length === NT[c.largo] ? c.tareas : (["corriente", "valvulas", "tarjeta"] as Tarea[]).slice(0, NT[c.largo]) }));
/** Por dónde se puede andar con lo que lleva hecho: las puertas de un solo lado cuentan como cerradas. */
function anda(n: Nivel, g: Guion) { const red = redDe(n), v = red.alcance({ x: n.inicio.x, y: 0, z: n.inicio.z }, (i) => !n.puertas[i].cierre || g.abiertas.has(n.puertas[i].id)); return (x: number, y: number, z: number) => { const k = red.nodo({ x, y, z }, 1.4); return k >= 0 && !!v[k]; }; }
describe("asaltos", () => {
  it.each(casos)("$sitio · $largo · $tareas · $cierre (semilla $seed) se puede terminar", ({ seed, ...q }) => {
    const r = generaAsalto(seed, q, 1), n = r.nivel; expect(pegasAsalto(n)).toEqual([]); expect(r.enemigos).toBeGreaterThanOrEqual(q.largo === "corto" ? 12 : 22); expect(r.enemigos).toBeLessThanOrEqual(70); expect(n.cofres.length).toBeGreaterThanOrEqual(1);
    const todo = [...n.puertas, ...n.encuentros, ...n.pasos, ...n.aparatos, ...n.cofres].map((o) => o.id); expect(new Set(todo).size, todo.filter((v, i) => todo.indexOf(v) !== i).join()).toBe(todo.length);
    for (const o of [...n.muebles, ...n.lamparas, ...n.letreros, ...n.puertas, ...n.aparatos, ...n.pasarelas, ...n.barandas, ...n.escaleras, ...n.cofres]) expect(n.zonas[o.zona], o.zona).toBeTruthy();
    for (const e of n.encuentros) for (const t of e.tropa) expect(t.tipo in waves.speed, t.tipo).toBe(true);
    // El final no se alcanza hasta hacer las tareas, y cada tarea se alcanza cuando toca
    const g = new Guion(n), haz = (al: Efecto[] | undefined) => g.haz(al), final = n.pasos.find((p) => p.id === "final")!; g.pisa(n.inicio.x, 0, n.inicio.z); expect(g.paso?.id).toBe("p0"); const puerta = n.puertas.find((d) => d.id === "compuerta")!; expect(g.abiertas.has("compuerta")).toBe(false);
    for (let i = 0; i < q.tareas.length; i++) {
      const llega = anda(n, g); let k = 0; for (const a of n.aparatos) if (new RegExp(`^(tarjeta|terminal|valvula)${i}|^cuadro$`).test(a.id) && (a.id !== "cuadro" || i === 0)) { k++; const [dx, dz] = DE[a.mira]; expect(llega(a.x + dx * 0.8, a.y - (a.forma === "nada" ? 1 : 1.5), a.z + dz * 0.8), a.id).toBe(true); g.usa(a); }
      const e = n.encuentros.find((v) => v.id === `mando${i}`); if (e) { k++; expect(llega(e.tropa[0].x, e.tropa[0].y ?? 0, e.tropa[0].z)).toBe(true); g.limpia(e.id); } expect(k).toBeGreaterThan(0);
      if (g.marcas.has("copia") && !g.marcas.has("copiado")) haz([{ hacer: "marca", id: "copiado" }, ...n.mantener!.al!]); expect(g.abiertas.has("compuerta")).toBe(i === q.tareas.length - 1); expect(g.paso?.id).toBe(i === q.tareas.length - 1 ? "vuelve" : `p${i + 1}`);
    }
    expect(anda(n, g)(puerta.x, 0, puerta.z)).toBe(true); const ent = n.disparadores.find((d) => d.id === "entra-final")!; g.pisa((ent.x0 + ent.x1) / 2, 0, (ent.z0 + ent.z1) / 2); expect(g.paso?.id).toBe("final"); expect(final.en).toBeTruthy();
    if (q.cierre === "jefe") g.limpia("jefe"); else for (const a of n.aparatos) if (/^(carga|llamar)/.test(a.id)) g.usa(a); if (q.cierre === "aguantar") haz([...(n.mantener2 ?? n.mantener)!.al!]);
    expect(g.paso?.id).toBe("salir"); const f = n.disparadores.find((d) => d.id === "fuera")!; g.pisa((f.x0 + f.x1) / 2, 0, (f.z0 + f.z1) / 2); expect(g.ganado).toBe(true);
  });
  it("misma semilla, mismo sitio; otra semilla, otro", () => { const j = (s: number) => JSON.stringify(generaAsalto(s).nivel); expect(j(7)).toBe(j(7)); expect(j(7)).not.toBe(j(8)); });
});
