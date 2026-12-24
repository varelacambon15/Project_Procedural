// El resto de objetivos de la campaña jugable: el jugador de prueba sigue SOLO el marcador del juego (guideTarget) y los
// termina en todos los niveles a mano. Incluye los que el bot de partidas encontró bloqueados: mensajero abatido (chase),
// interruptores que se borraban solos (power) y el dron del convoy, que caía por enemigos dormidos tras un muro.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Bot, rig } from "./salabot";
import { HAND_LEVELS, toCampaignLevel } from "../src/game/procnetlevels";

const dt = 0.1, lv = HAND_LEVELS.map(toCampaignLevel), TYPES = ["collect", "destroy", "survive", "clear", "sabotage", "power", "chase", "precision", "rescue", "zone"];
const cases = lv.flatMap((l) => l.objectives.flatMap((o, k) => (TYPES.includes(o.type) ? [[`${l.id} ${o.type}`, l, k] as const] : [])));
const enter = (l: (typeof lv)[number], k: number, seed: number) => { const r = rig({ level: l }, seed); r.run!.idx = k; const st = r.states.find((s) => s.obj === l.objectives[k])!; r.raid.update(dt, new THREE.Vector3()); return { r, st, bot: new Bot(r, st) }; };

describe("campaña: los demás objetivos se terminan siguiendo el marcador", () => {
  it.each(cases)("%s", (_n, l, k) => {
    const o = l.objectives[k], bad: string[] = [];
    for (const seed of [3, 4]) {
      const { r, st, bot } = enter(l, k, seed), pal = (r.raid as unknown as { convoy: unknown }).convoy; let t = 0, kill = 0;
      for (; t < 240 && (r.run!.idx === k || !st.cleared) && !r.run!.failed; t += dt) {
        const courier = (st as unknown as { courier?: unknown }).courier, v = r.raid.guideTarget();
        if ((kill += dt) > 1.5) { kill = 0; r.mobs.list.filter((f) => f.alive && f !== pal && f !== courier && f.group.position.y > -50).sort((a, b) => a.group.position.distanceTo(bot.pos) - b.group.position.distanceTo(bot.pos))[0]?.damage(9999); }
        if (v && !v.exit) bot.go(v.pos.x, v.pos.z, o.type === "chase" ? 0.6 : 1.2, dt, o.type === "chase" ? 7.2 : 4.6);
        r.raid.update(dt, bot.pos);
      }
      if (r.run!.idx !== k + 1 || r.run!.failed) bad.push(`semilla ${seed}: ${r.run!.failed ? "perdida" : "bloqueada"} a los ${Math.round(t)} s`); else if (st.barriers.length) bad.push(`semilla ${seed}: puertas cerradas`);
      r.raid.end();
    }
    expect(bad).toEqual([]);
  }, 40000);
});

describe("bloqueos encontrados jugando", () => {
  const find = (id: string, type: string) => { const l = lv.find((x) => x.id === id)!; return [l, l.objectives.findIndex((o) => o.type === type)] as const; };
  it.each(["e1-l7", "e3-l9"])("%s: si el mensajero cae a tiros, la cadena sigue con el objetivo siguiente", (id) => {
    const [l, k] = find(id, "chase"), { r, st, bot } = enter(l, k, 5); r.raid.update(dt, bot.pos); (st as unknown as { courier: { damage(n: number): void } }).courier.damage(9999); r.raid.update(dt, bot.pos);
    expect(r.run!.idx).toBe(k + 1); expect(r.run!.current!.type).toBe("precision"); expect(st.cleared).toBe(true); r.raid.end();
  });
  it("e1-l5: quedarse en el interruptor correcto no borra lo hecho, cruzar por otro tampoco; pararse en uno equivocado sí", () => {
    const [l, k] = find("e1-l5", "power"), { r, st, bot } = enter(l, k, 5); r.raid.update(dt, bot.pos); const S = (st as unknown as { switches: THREE.Group[] }).switches, order = l.objectives[k].order!, at = (n: number) => S.find((g) => g.userData.idx === order[n])!.position, stand = (p: THREE.Vector3, s: number) => { for (let i = 0; i < s / dt; i++) r.raid.update(dt, new THREE.Vector3(p.x + 0.9, 0, p.z)); };
    stand(at(0), 5); expect(r.run!.powerStep).toBe(1); stand(at(2), 0.6); expect(r.run!.powerStep).toBe(1); stand(new THREE.Vector3(at(2).x + 30, 0, at(2).z), 0.3); stand(at(2), 1.5); expect(r.run!.powerStep).toBe(0);
    for (const n of [0, 1, 2]) stand(at(n), 1.5); expect(r.run!.idx).toBe(k + 1); r.raid.end();
  });
  it("e2-l9: el dron del convoy no pierde vida por enemigos dormidos ni tras un muro, y se repara sin nadie cerca", () => {
    const [l] = find("e2-l9", "escort"), r = rig({ level: l }, 6), d = (r.raid as unknown as { convoy: { layers: { value: number; max: number }[]; group: THREE.Group } }).convoy, p = d.group.position.clone();
    r.raid.update(dt, p); for (const f of r.mobs.list) if ((f as unknown) !== d) { f.group.position.copy(p).add(new THREE.Vector3(3, 0, 0)); f.center.copy(f.group.position).setY(1); f.chase = null; } const max = d.layers[0].max;
    for (let i = 0; i < 300; i++) r.raid.update(dt, p); expect(d.layers[0].value).toBe(max); expect(r.run!.failed).toBe(false);
    d.layers[0].value = 20; for (let i = 0; i < 300; i++) r.raid.update(dt, p); expect(d.layers[0].value).toBe(max); r.raid.end();
  });
});
