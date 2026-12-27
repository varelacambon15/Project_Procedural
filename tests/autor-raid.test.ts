// Raid generado (src/game/autor/edificio.ts): muchas semillas, y todas se pueden jugar de principio a fin.
import { describe, expect, it } from "vitest";
import type { Efecto } from "../src/data/niveles/tipos";
import waves from "../src/data/waves.json";
import { generaRaid, pegas, TIPOS, type Mision, type TipoEdificio } from "../src/game/autor/edificio";
import { Guion } from "../src/game/lugar/guion";

const MISIONES: Mision[] = ["limpiar", "datos", "bomba", "rehen", "mando"], TODOS = Object.keys(TIPOS) as TipoEdificio[];
const casos = TODOS.flatMap((tipo, i) => MISIONES.map((mision, j) => ({ seed: 100 + i * 17 + j * 5, tipo, mision, dificultad: ((i + j) % 3) as 0 | 1 | 2 })));
describe("edificios de raid", () => {
  it.each(casos)("$tipo · $mision (semilla $seed) se puede terminar", ({ seed, ...q }) => {
    const r = generaRaid(seed, q), n = r.nivel; expect(pegas(n)).toEqual([]); expect(r.tipo).toBe(q.tipo); expect(r.mision).toBe(q.mision);
    // Varias maneras de entrar, gente en cada planta y cosas que romper
    expect(r.entradas).toBeGreaterThanOrEqual(5); expect(r.enemigos).toBeGreaterThanOrEqual(12); expect(r.enemigos).toBeLessThanOrEqual(70); expect(n.muebles.length).toBeGreaterThan(40);
    const ids = new Set([...n.puertas, ...n.encuentros, ...n.pasos, ...n.aparatos, ...n.cofres].map((o) => o.id)); expect(ids.size).toBe(n.puertas.length + n.encuentros.length + n.pasos.length + n.aparatos.length + n.cofres.length);
    for (const o of [...n.muebles, ...n.lamparas, ...n.letreros, ...n.puertas, ...n.aparatos, ...n.pasarelas, ...n.barandas, ...n.escaleras, ...n.cofres]) expect(n.zonas[o.zona], o.zona).toBeTruthy();
    for (const e of n.encuentros) for (const t of e.tropa) expect(t.tipo in waves.speed, t.tipo).toBe(true);
    // El guion llega al final haciendo lo que pide
    const g = new Guion(n), haz = (al: Efecto[] | undefined) => g.haz(al); g.pisa(n.inicio.x, 0, n.inicio.z); expect(g.paso?.id).toBe(n.pasos[0].id);
    for (const a of n.aparatos) if (!a.id.startsWith("botiquin")) g.usa(a); if (g.marcas.has("copia")) haz([{ hacer: "marca", id: "copiado" }, ...n.mantener!.al!]); for (const e of n.encuentros) g.limpia(e.id);
    expect(g.paso?.id).toBe("salir"); g.pisa(n.inicio.x, 0, n.inicio.z); expect(g.ganado).toBe(true);
  });
  it("hay vigías en las ventanas de la fachada, mirando a la calle y pegados al cristal", () => {
    let total = 0; for (const q of casos.filter((_, i) => i % 3 === 0)) { const { nivel: n } = generaRaid(q.seed, q), v = n.encuentros.flatMap((e) => e.tropa).filter((t) => t.asoma); total += v.length;
      for (const t of v) { expect(["n", "s"]).toContain(t.mira); expect(t.fijo).toBeUndefined(); const y = (t.y ?? 0) + 1.4; if (n.ventanas.some((w) => w.rompe)) expect(n.ventanas.some((w) => w.eje === "z" && w.rompe && w.y0 < y && w.y1 > y && t.x > w.a - 0.6 && t.x < w.b + 0.6 && Math.abs(t.z - w.en) < 2.2 && Math.sign(w.en - t.z) === (t.mira === "s" ? 1 : -1)), `${q.tipo} ${t.x},${t.z}`).toBe(true); } }
    expect(total).toBeGreaterThan(20);
  });
  it("misma semilla, mismo sitio; otra semilla, otro", () => { const j = (s: number) => JSON.stringify(generaRaid(s).nivel); expect(j(7)).toBe(j(7)); expect(j(7)).not.toBe(j(8)); });
});
