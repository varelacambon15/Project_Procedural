import { BoxGeometry, Group, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import type { Dummy } from "../src/game/dummies";
import { Guion } from "../src/game/lugar/guion";
import { CORTE, Jefe, turno } from "../src/game/lugar/jefe";

const n = NIVELES.find((q) => q.id === "e1-l10")!, c = n.jefe!.circuitos;
function sala() {
  const group = new Group(), torso = new Group(), h = new Mesh(new BoxGeometry(1, 1, 1)); torso.name = "mov_torso"; h.userData.zone = "body"; group.add(torso); torso.add(h); torso.position.y = 1.5; group.position.set(30, 0, 37);
  const d = { alive: true, invulnerable: false, layers: [{ value: 1000, max: 1000 }], hitboxes: [h], group, vulnT: 0, vuln: 1, stunT: 0, aturde(t: number) { this.stunT = t; } }, g = new Guion(n);
  const j = new Jefe(n.jefe!, { O: new Vector3(), guion: g, yo: new Vector3(30, 0, 20), escena: () => null, vivos: () => [d as unknown as Dummy], dana() {}, golpe() {} }); j.update(0.016); return { d, g, j };
}
describe("el jefe del 1-10", () => {
  it("pide circuitos según pierde vida, los cortes o no", () => { expect(turno(c, -1, 1)).toBe(0); expect(turno(c, 0, 0.9)).toBe(0); expect(turno(c, 0, 0.6)).toBe(1); expect(turno(c, 1, 0.3)).toBe(2); expect(turno(c, 2, 0.01)).toBe(2); });
  it("nunca es inmune, y se le puede bajar hasta el final sin cortar nada", () => {
    const { d, g, j } = sala(); for (let k = 0; k < 20; k++) { d.layers[0].value -= d.layers[0].max / 20; j.update(0.016); expect(d.invulnerable).toBe(false); expect(d.hitboxes.map((h) => h.userData.zone)).not.toContain("shield"); }
    expect(["vivo1", "vivo2", "vivo3"].every((m) => g.tiene(m))).toBe(true); expect(d.stunT).toBe(0);
  });
  it("cortar un circuito lo aturde y abre su punto débil, una vez por corte", () => {
    const { d, g, j } = sala(), nodo = d.hitboxes[1]; expect(nodo.userData.zone).toBe("body"); g.haz([{ hacer: "marca", id: "corte1" }]); j.update(0.016);
    expect([d.stunT, d.vulnT, d.vuln]).toEqual([CORTE.aturde, CORTE.abierto, CORTE.dano]); expect(nodo.userData.zone).toBe("head"); d.stunT = d.vulnT = 0; j.update(0.016); expect(d.stunT).toBe(0); expect(nodo.userData.zone).toBe("body");
  });
  it("muerto sin cortar nada, se apaga todo y se abre la salida", () => { const g = new Guion(n); g.haz([{ hacer: "marca", id: "listo" }]); g.pisa(30, 0, 20); g.limpia("jefe"); expect(g.paso?.id).toBe("salir"); expect(["corte1", "corte2", "corte3"].every((m) => g.tiene(m))).toBe(true); });
});
