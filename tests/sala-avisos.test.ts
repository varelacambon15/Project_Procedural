// Entrada a sala normal de incursión (raid.ts begin): el anuncio rd.goal.<objetivo> solo salía en salas
// no pre-pobladas, y populate() marca pre casi toda sala purge: entraba muda (la limpieza ya avisaba con
// rd.cleared). Ahora roomGoalSay (raidgen) da la clave declarada y begin la emite también en pre: una vez
// por sala (started lo guarda; re-entrar no repite). No es voz: es la clave de texto declarada.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { rig } from "./salabot";
import { RAID_ORIGIN } from "../src/game/raid";
import { generateRaid, roomGoalSay } from "../src/game/raidgen";

describe("sala-avisos: emisor puro por objetivo declarado", () => {
  it("roomGoalSay: la clave rd.goal de cada objetivo llano, siempre la misma (sin voz)", () => {
    expect(roomGoalSay("purge")).toBe("rd.goal.purge");
    expect(roomGoalSay("waves")).toBe("rd.goal.waves");
    expect(roomGoalSay("timed")).toBe("rd.goal.timed");
    for (const g of ["purge", "waves", "timed"] as const) {
      expect(typeof roomGoalSay(g)).toBe("string");
      expect(roomGoalSay(g)).toBe(roomGoalSay(g)); // (determinista: re-entrar decide lo mismo)
    }
  });
  it("semillas 1/42/1999: toda sala purge del mapa tiene su clave de entrada", () => {
    let total = 0;
    for (const seed of [1, 42, 1999]) {
      const m = generateRaid(seed, { rooms: 4, difficulty: (seed % 3) as 0 | 1 | 2, theme: "arena" });
      for (const room of m.rooms) {
        if (room.kind !== "fight" || room.goal !== "purge" || !room.enemies.length) continue;
        total++;
        expect(roomGoalSay(room.goal), `s${seed} sala${room.i}`).toBe("rd.goal.purge");
      }
    }
    expect(total).toBeGreaterThan(0);
  });
});

describe("sala-avisos: relevo real en begin (Raid de verdad)", () => {
  it("entrar en una sala purge pre-poblada anuncia una vez; salir y re-entrar no repite", () => {
    for (const seed of [1, 2]) {
      const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, seed);
      const O = RAID_ORIGIN;
      const centro = (st: (typeof r.states)[number]) => new THREE.Vector3(O.x + st.room.cx, 0, O.z + st.room.cz);
      const entra = (p: THREE.Vector3, ticks: number) => { for (let t = 0; t < ticks; t++) r.raid.update(0.1, p); };
      entra(centro(r.states[0]), 2); // (populate(): las salas normales nacen pre-pobladas)
      const st = r.states.find((s) => s.room.kind === "fight" && s.room.goal === "purge" && !s.task && s.room.enemies.length && !s.cleared);
      expect(st, `semilla ${seed}: debe haber sala purge`).toBeTruthy();
      expect(st!.pre, `semilla ${seed}: la sala es pre-poblada`).toBe(true);
      entra(centro(st!), 3);
      expect(r.said.filter((k) => k === "rd.goal.purge"), `semilla ${seed}: un anuncio al entrar`).toHaveLength(1);
      entra(centro(r.states[0]), 2); // (sale)
      entra(centro(st!), 3); // (re-entra)
      expect(r.said.filter((k) => k === "rd.goal.purge"), `semilla ${seed}: sin repetir`).toHaveLength(1);
      r.raid.end();
    }
  });
});

describe("sala-avisos: intactos citados", () => {
  it("campaña, jefe, tarea, limpieza y contrarreloj siguen por los mismos canales", () => {
    const srcRaid = readFileSync("src/game/raid.ts", "utf8");
    const srcMain = readFileSync("src/game/main.ts", "utf8");
    const srcI18n = readFileSync("src/i18n.ts", "utf8");
    expect(srcRaid).toContain("this.hooks.announce(`cp.goal.${o.type}`");
    expect(srcRaid).toContain('st.room.enemies.includes("core") ? "core.goal" : "rd.goal.boss"');
    expect(srcRaid).toContain("this.hooks.announce(`ob.goal.${st.task.kind}`)");
    expect(srcRaid).toContain("this.hooks.onClear(this.fightsDone, this.fights)");
    expect(srcRaid).toContain('announce("rd.timedOk"');
    expect(srcMain).toContain('toast(t("rd.cleared"');
    for (const k of ["rd.goal.purge", "rd.goal.waves", "rd.goal.timed", "rd.cleared"])
      expect(srcI18n, k).toContain(`"${k}":`);
  });
});
