// Facciones: quién vive en cada sitio (referencias: System Shock y Coded Arms, docs/REFERENCIAS-DISENO.md). El sorteo de
// las salas da sobre todo soldados de pistola; aquí parte de ellos se cambia por la gente del lugar, con una carga
// parecida para que la sala no se haga más dura. No toca élites, objetivos ni jefes. Lógica pura.
import type { Element } from "./dummies";

export type Familia = "soldado" | "maquina" | "bicho" | "fallo";
const MAQUINAS = new Set(["drone", "zapdrone", "smokedrone", "spider", "broodspider", "roller", "turret", "railturret", "hound", "houndblind", "repairer", "webspider", "fieldmender", "fieldturret", "roofspider", "stalker", "mortarmech", "sentinel", "gunroller", "bomber", "pylon", "mech"]), BICHOS = new Set(["brote", "swarmling", "carrion", "butcher", "polymorph", "nodule"]);
export const familia = (key: string): Familia => (MAQUINAS.has(key) ? "maquina" : BICHOS.has(key) ? "bicho" : key === "glitch" ? "fallo" : "soldado");
/** Punto flojo de cada familia: lo eléctrico sobrecarga máquinas y el fuego prende a los bichos. */
const DEBIL = 1.25;
export const debilidad = (key: string, el: Element, jefe = false) => (jefe ? 1 : (el === "electrico" && familia(key) === "maquina") || (el === "fuego" && familia(key) === "bicho") ? DEBIL : 1);

interface Faccion { /** Parte de la tropa rasa que se cambia. */ parte: number; /** Quién entra: [tipo, peso, cuántos por cada soldado]. */ gente: readonly (readonly [string, number, number])[] }
const F = (parte: number, ...gente: [string, number, number][]): Faccion => ({ parte, gente });
export const FACCIONES: Record<string, Faccion> = {
  datacore: F(0.35, ["cyberplate", 1, 1], ["cybertech", 1, 1], ["cybersapper", 1, 1], ["cyberblade", 4, 1], ["cybershock", 2, 1], ["drone", 2, 1], ["hound", 1, 1], ["cybermarker", 1, 1]),
  foundry: F(0.65, ["mortarmech", 1, 1], ["cyberhammer", 1, 1], ["fieldmender", 1, 1], ["webspider", 1, 1], ["hound", 3, 1], ["spider", 3, 1], ["roller", 3, 1], ["gunroller", 1, 1], ["cyberbreacher", 1, 1], ["broodspider", 1, 1]),
  biolab: F(0.65, ["brote", 4, 1], ["roofspider", 2, 1], ["swarmling", 5, 3], ["spider", 2, 1], ["hound", 1, 1], ["cybershock", 1, 1], ["broodspider", 1, 1]),
  labyrinth: F(0.5, ["stalker", 2, 1], ["roofspider", 1, 1], ["webspider", 2, 1], ["glitch", 3, 1], ["hound", 2, 1], ["cyberblade", 2, 1], ["caster", 1, 1]),
  archive: F(0.45, ["stalker", 1, 1], ["repairer", 1, 1], ["drone", 3, 1], ["caster", 2, 1], ["cyberblade", 2, 1], ["smokedrone", 1, 1]),
  reactor: F(0.5, ["fieldmender", 1, 1], ["bomber", 2, 1], ["drone", 3, 1], ["roller", 2, 1], ["cyberaxe", 1, 1], ["smokedrone", 1, 1]),
  arena: F(0.4, ["cyberplate", 1, 1], ["cyberhammer", 1, 1], ["cyberaxe", 2, 1], ["cyberblade", 3, 1], ["cyberbreacher", 1, 1], ["cybertwin", 2, 1]),
  skyline: F(0.5, ["cybersuppress", 1, 1], ["drone", 4, 1], ["bomber", 2, 1], ["cyberblade", 1, 1], ["cybermarker", 1, 1]),
  nexus: F(0.5, ["cyberscout", 1, 1], ["stalker", 1, 1], ["glitch", 2, 1], ["caster", 1, 1], ["cyberrifle", 2, 1], ["drone", 1, 1], ["cybertwin", 1, 1]),
  citadel: F(0.45, ["cyberplate", 1, 1], ["cyberscout", 1, 1], ["mortarmech", 1, 1], ["cybertech", 1, 1], ["cybersuppress", 1, 1], ["cybersapper", 1, 1], ["cyberrifle", 3, 1], ["cybershotgun", 2, 1], ["cybershock", 1, 1], ["cyberbreacher", 1, 1], ["cybermarker", 1, 1]),
};
/** Los que, repetidos, hacen la sala injusta o confusa. */
const TOPE: Record<string, number> = { caster: 1, bomber: 2, glitch: 2, gunroller: 1, cyberbreacher: 1, cyberaxe: 1, repairer: 1, cybershotgun: 2, hound: 3, roller: 3, broodspider: 1, smokedrone: 1, cybermarker: 1, cybertwin: 2, cybersuppress: 1, cybersapper: 1, webspider: 2, fieldmender: 1, cyberhammer: 1, cybertech: 1, roofspider: 2, stalker: 2, cyberplate: 1, cyberscout: 1, mortarmech: 1, brote: 2 };

/** Tropa de la sala con la facción del tema. `tope`: gente máxima (los enjambres suman cabezas). */
export function conFaccion(gente: readonly string[], tema: string, r: () => number, tope = 12): string[] {
  const f = FACCIONES[tema]; if (!f) return [...gente];
  const out = [...gente], rasos = out.map((k, i) => (k === "cyberpistol" ? i : -1)).filter((i) => i >= 0), n = Math.round(rasos.length * f.parte), extra: string[] = [];
  for (let i = rasos.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rasos[i], rasos[j]] = [rasos[j], rasos[i]]; }
  for (const i of rasos.slice(0, n)) {
    const l = f.gente.filter(([k, , c]) => out.filter((x) => x === k).length + extra.filter((x) => x === k).length < (TOPE[k] ?? 99) && out.length + extra.length + c - 1 <= tope); if (!l.length) break;
    let x = r() * l.reduce((a, q) => a + q[1], 0), q = 0; while (q < l.length - 1 && (x -= l[q][1]) > 0) q++;
    out[i] = l[q][0]; for (let c = 1; c < l[q][2]; c++) extra.push(l[q][0]);
  }
  return [...out, ...extra];
}
