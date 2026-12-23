// Objetivos de campaña que no se podían acabar: la zona que se iba a otra sala y el objetivo prioritario que faltaba o moría antes.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Bot, rig } from "./salabot";
import { HAND_LEVELS, toCampaignLevel } from "../src/game/procnetlevels";
import type { ObjectiveType } from "../src/game/campaign";

const dt = 0.1;
const cases = (type: ObjectiveType) => HAND_LEVELS.map(toCampaignLevel).flatMap((l) => l.objectives.flatMap((o, k) => (o.type === type ? [{ l, k, id: `${l.id}` }] : [])));

/** Deja la cadena en el objetivo `k` del nivel y pone al jugador en la puerta de su sala. */
function enter(l: ReturnType<typeof toCampaignLevel>, k: number, seed: number) {
  const r = rig({ level: l }, seed); r.run!.idx = k;
  const st = r.states.find((s) => s.obj === l.objectives[k])!; const bot = new Bot(r, st);
  return { r, st, bot };
}

describe("campaña: objetivos que se quedaban sin final", () => {
  it.each(cases("zone").map((c) => [c.id, c] as const))("%s: la zona se termina sin salir de su sala", (_id, c) => {
    const res = [1, 2, 3].map((seed) => {
      const { r, st, bot } = enter(c.l, c.k, seed); let t = 0;
      for (; t < 240 && r.run!.current?.type === "zone" && !r.run!.failed; t += dt) {
        for (const f of r.mobs.list) f.damage(99); // (sin enemigos que estorben)
        if (st.zoneG) bot.go(st.zoneG.position.x, st.zoneG.position.z, 2, dt);
        r.raid.update(dt, bot.pos);
      }
      const ok = !r.run!.failed && r.run!.current?.type !== "zone"; r.raid.end(); return ok;
    });
    expect(res).toEqual([true, true, true]);
  });
  it.each(cases("eliminate").map((c) => [c.id, c] as const))("%s: el objetivo prioritario siempre se puede eliminar, aunque caiga antes de entrar o no haya salido", (_id, c) => {
    const res = (["dentro", "desde la puerta", "falta"] as const).map((how) => {
      const { r, st, bot } = enter(c.l, c.k, 2);
      r.raid.update(dt, new THREE.Vector3(0, 0, 0)); // (el mapa se puebla con el jugador fuera)
      if (how === "falta") for (const f of st.mobs) f.kind.key = "cyberpistol";
      if (how === "desde la puerta") for (const f of st.mobs) f.damage(99);
      for (let t = 0; t < 60 && r.run!.current?.type === "eliminate"; t += dt) { r.raid.update(dt, bot.pos); if (t > 1) for (const f of r.mobs.list) f.damage(99); }
      const ok = !r.run!.failed && r.run!.current?.type !== "eliminate"; r.raid.end(); return `${how}: ${ok ? "sí" : "NO"}`;
    });
    expect(res).toEqual(["dentro: sí", "desde la puerta: sí", "falta: sí"]);
  });
});
