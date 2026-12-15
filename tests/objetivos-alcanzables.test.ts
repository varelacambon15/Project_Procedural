// Campaña: alcance de todos los objetivos de nivel. Genera 200 niveles y comprueba que la cadena se puede completar y
// que el ancla de cada objetivo (terminal de hack, cargas, interruptores, fragmentos, núcleos, rehén, zona, dron…)
// cae dentro de la sala y libre de coberturas sólidas (nunca dentro de un pilar, muro o caja).
import { describe, expect, it } from "vitest";
import {
  LEVELS_PER_STAGE, STAGE_COUNT, campaignRaidMap, generateLevel, planLevel, validateLevels, type Objective,
} from "../src/game/campaign";
import { CampaignRun } from "../src/game/campaignrun";
import { pickObjectiveSpot, spotBlockedBy, spotInside } from "../src/game/objspot";

const SEEDS = [1, 2];

/** Recorre la cadena de objetivos completándolos con la API de `CampaignRun`: si termina, el nivel es completable. */
function playThrough(run: CampaignRun): boolean {
  let guard = 0;
  while (!run.done && !run.failed && guard++ < 200) {
    const o = run.current!;
    switch (o.type) {
      case "hack": run.hackTick((o.hold ?? 0) + 1, true); break;
      case "destroy": for (let i = 0; i < (o.count ?? 1); i++) run.destroyedOne(); break;
      case "survive": for (let i = 0; i < (o.waves ?? 1); i++) run.waveDone(); break;
      case "escort": run.escortTick((o.count ?? 1) + 1, true); break;
      case "zone": for (let i = 0; i < (o.count ?? 1); i++) run.zoneTick((o.hold ?? 0) + 1, true); break;
      case "sabotage": for (let i = 0; i < (o.count ?? 2); i++) run.placeCharge(); break;
      case "collect": for (let i = 0; i < (o.count ?? 1); i++) run.collectOne(); break;
      case "chase": run.chaseTick(0, true); break;
      case "power": for (const i of o.order ?? []) run.powerPull(i); break;
      case "precision": for (let i = 0; i < (o.count ?? 1); i++) run.precisionHit(); break;
      case "rescue": run.rescueTick((o.hold ?? 0) + 1, true); break;
      default: run.complete(o.type); break;
    }
  }
  return run.done && !run.failed;
}

/** Mismo ancla que coloca la incursión: comprueba que está libre de coberturas y dentro de la sala. */
function anchorOk(room: { cx: number; cz: number; w: number; d: number; i: number; covers: { x: number; z: number; w: number; d: number; h: number; kind: string; y?: number }[] }, o: Objective): string | null {
  if (o.type === "hack" || o.type === "rescue" || o.type === "zone" || o.type === "escort" || o.type === "chase") {
    const pad = o.type === "hack" ? 1.2 : 0.9;
    const p = pickObjectiveSpot(room as never, { pad, margin: 1.4, prefer: room.i * 0.7 });
    if (!spotInside(room as never, p.x, p.z, 1.2)) return `${o.type}: fuera de la sala`;
    if (spotBlockedBy(room as never, p.x, p.z, 0.7)) return `${o.type}: dentro de una cobertura`;
    return null;
  }
  if (o.type === "sabotage" || o.type === "power" || o.type === "collect" || o.type === "precision") {
    const n = o.type === "sabotage" ? (o.count ?? 2) : o.type === "power" ? (o.count ?? 3) : o.type === "collect" ? (o.count ?? 4) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n)) * Math.PI * 2 + room.i * 0.7;
      const rr = Math.min(room.w, room.d) * (o.type === "collect" ? 0.22 + (i % 2) * 0.18 : o.type === "power" ? 0.34 : o.type === "sabotage" ? 0.32 : 0.3);
      const p = pickObjectiveSpot(room as never, { pad: 0.7, margin: 1.5, prefer: a, around: { x: room.cx + Math.cos(a) * rr, z: room.cz + Math.sin(a) * rr } });
      if (!spotInside(room as never, p.x, p.z, 1.2)) return `${o.type}#${i}: fuera de la sala`;
      if (spotBlockedBy(room as never, p.x, p.z, 0.5)) return `${o.type}#${i}: dentro de una cobertura`;
    }
  }
  return null; // clear/eliminate/retrieve/survive/boss/extract: dependen de enemigos o de la cadena (probada arriba)
}

describe("campaña: 200 niveles y todos sus objetivos alcanzables", () => {
  it("200 niveles generados: cadena completable y anclas de objetivo libres y dentro de la sala", () => {
    let count = 0;
    for (const s of SEEDS) for (let e = 1; e <= STAGE_COUNT; e++) for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
      const L = generateLevel(e, n, s), plan = planLevel(L, s);
      count++;
      expect(validateLevels([L])).toEqual([]);
      expect(playThrough(new CampaignRun(L, plan)), `${L.id} semilla ${s}`).toBe(true);
      const map = campaignRaidMap(s, L, plan);
      const path = map.rooms.filter((r) => r.kind === "fight" || r.kind === "boss").sort((a, b) => a.i - b.i);
      const inRoom = L.objectives.filter((o) => o.type !== "extract");
      for (const rp of plan.rooms) if (rp.objective) {
        const room = path[rp.room - 1];
        expect(room, `${L.id}: falta la sala ${rp.room}`).toBeTruthy();
        const err = anchorOk(room, rp.objective);
        expect(err, `${L.id} sala ${rp.room}`).toBeNull();
      }
      expect(path.length).toBeGreaterThanOrEqual(inRoom.length);
    }
    expect(count).toBe(200);
  });
});
