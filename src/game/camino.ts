// Guía sin marcador (24/12): de todas las puertas abiertas, las que llevan al objetivo quedan encendidas y las demás a
// media luz. Aquí solo está la cuenta (qué puertas son); el brillo lo pone gates.ts.
import type { DoorSide, RaidMap } from "./raidgen";

/** Lado de la sala `i` por el que sale el pasillo `c` (la misma cuenta que `doorWidth`). */
export function ladoDe(map: RaidMap, c: RaidMap["corridors"][number], i: number): DoorSide {
  const a = map.rooms[i], o = map.rooms[c.a === i ? c.b : c.a], dx = o.cell[0] - a.cell[0], dz = o.cell[1] - a.cell[1];
  return c.sides ? c.sides[c.a === i ? 0 : 1] : dz > 0 ? "n" : dz < 0 ? "s" : dx > 0 ? "e" : "w";
}

/** Puertas del camino más corto entre dos salas, como `sala|lado` (las dos puntas de cada pasillo). Vacío si no hay camino.
 *  Se busca desde la meta, en el mismo orden que `routeNext` (signage.ts): la luz y el cartel «Ruta principal» coinciden siempre. */
export function puertasGuia(map: RaidMap, desde: number, hasta: number): Set<string> {
  const out = new Set<string>(), de = new Map<number, RaidMap["corridors"][number] | null>([[hasta, null]]), cola = [hasta];
  while (cola.length && !de.has(desde)) {
    const i = cola.shift()!;
    for (const c of map.corridors) { if ((c.a !== i && c.b !== i) || (c.service && !c.open)) continue; const o = c.a === i ? c.b : c.a; if (!de.has(o)) { de.set(o, c); cola.push(o); } }
  }
  for (let i = desde, c = de.get(i); c; c = de.get(i)) { const o = c.a === i ? c.b : c.a; out.add(`${i}|${ladoDe(map, c, i)}`).add(`${o}|${ladoDe(map, c, o)}`); i = o; }
  return out;
}
/** Sala final: la del jefe o, si no hay, la última. */
export const salaFinal = (map: RaidMap) => map.rooms.find((r) => r.kind === "boss")?.i ?? map.rooms[map.rooms.length - 1].i;
