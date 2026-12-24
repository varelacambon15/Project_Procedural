// Alarma de rastreo del hack de sala (roomtask.ts HackTask.trace 0..1): el progreso, el corte de repetidor,
// el enlace perdido y el fin ya avisaban (squad/step/say, done/fail), pero el rastreo subía en silencio
// hasta perder el pirateo; solo el HUD cambiaba a la variante con rastreo al pasar 0,25. Ahora traceAlerts
// (0,25/0,5/0,75) emite una alarma por umbral y tarea, relevo raid onTask("alarm") -> gateSound en main.
// No es voz de radio (devuelve números): la guarda MUTE no aplica.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HackTask, TRACE_ALERTS, traceAlerts, type TaskSpot } from "../src/game/roomtask";
import { rng } from "../src/game/raidgen";

const AT: TaskSpot = { kind: "console", x: 0, z: 0, solid: false, q: 0 };
const FAR = { x: 20, y: 0, z: 20 }, IN = { x: 0, y: 0, z: 0 };
const nueva = () => new HackTask({ raid: true, difficulty: 0, hold: 300 }, AT, [], 10);
function ticks(h: HackTask, p: { x: number; y: number; z: number }, secs: number): string[] {
  const kinds: string[] = [];
  for (let s = 0; s < secs; s++) { h.tick(1, p); for (const e of h.drain()) kinds.push(e.t); }
  return kinds;
}

describe("hack-avisos: emisor puro por umbral", () => {
  it("traceAlerts: cruza en el umbral exacto, una vez por umbral gracias a seen, y sin voz", () => {
    expect(TRACE_ALERTS).toEqual([0.25, 0.5, 0.75]);
    const vacio = new Set<number>();
    expect(traceAlerts(0, vacio)).toEqual([]);
    expect(traceAlerts(0.24, vacio)).toEqual([]);
    expect(traceAlerts(0.25, vacio)).toEqual([0.25]); // (en el umbral ya cuenta; es el del HUD)
    expect(traceAlerts(0.6, vacio)).toEqual([0.25, 0.5]);
    expect(traceAlerts(0.6, new Set([0.25, 0.5]))).toEqual([]);
    expect(traceAlerts(1, vacio)).toEqual([0.25, 0.5, 0.75]);
    for (const t of traceAlerts(1, vacio)) expect(typeof t).toBe("number"); // (sin situación de radio)
  });
  it("semillas 1/42/1999: subir a 1 emite [0.25, 0.5, 0.75] y resubir no repite", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed), seen = new Set<number>(), emitted: number[] = [];
      let trace = 0;
      while (trace < 1) { trace = Math.min(1, trace + (1 + Math.floor(r() * 9)) / 100); for (const t of traceAlerts(trace, seen)) { seen.add(t); emitted.push(t); } }
      expect(emitted, `s${seed}`).toEqual([0.25, 0.5, 0.75]);
      for (const t of traceAlerts(0.9, seen)) emitted.push(t);
      expect(emitted, `s${seed} sin repetir`).toHaveLength(3);
    }
  });
});

describe("hack-avisos: relevo real en HackTask", () => {
  it("fuera del anillo: una alarma por umbral al subir; dentro baja y resubir no repite; lleno falla", () => {
    const h = nueva();
    const subida = ticks(h, FAR, 50).filter((t) => t === "alarm");
    expect(subida).toHaveLength(3); expect(h.trace).toBeGreaterThan(0.75); expect(h.status).toBe("run");
    ticks(h, IN, 40); // (transmite: el rastreo baja)
    expect(h.trace).toBeLessThan(0.25);
    const resubida = ticks(h, FAR, 50).filter((t) => t === "alarm");
    expect(resubida).toHaveLength(0); // (ya sonaron en esta tarea)
    for (let s = 0; s < 30 && h.status === "run"; s++) h.tick(1, FAR);
    expect(h.status).toBe("failed"); // (sin tocar la lógica: a 1 se pierde el pirateo)
  });
  it("en campaña (sin raid) el rastreo no alarma ni falla: solo manda en incursión", () => {
    const h = new HackTask({ raid: false, difficulty: 0, hold: 300 }, AT, [], 10);
    const kinds = ticks(h, FAR, 60);
    expect(kinds.filter((t) => t === "alarm")).toHaveLength(0);
    expect(h.trace).toBe(0); expect(h.status).toBe("run");
  });
  it("una tarea nueva vuelve a alarmar (otra sala, otros umbrales)", () => {
    const h = nueva();
    expect(ticks(h, FAR, 50).filter((t) => t === "alarm")).toHaveLength(3);
  });
});

describe("hack-avisos: intactos citados", () => {
  it("progreso, corte, enlace y fin siguen avisando por los mismos canales", () => {
    const srcTask = readFileSync("src/game/roomtask.ts", "utf8");
    const srcRaid = readFileSync("src/game/raid.ts", "utf8");
    const srcMain = readFileSync("src/game/main.ts", "utf8");
    expect(srcTask).toContain('this.emit({ t: "squad", n: 2 + this.opt.difficulty })');
    expect(srcTask).toContain('this.say("ob.hack.cut")');
    expect(srcTask).toContain('this.say("ob.hack.relayOk")');
    expect(srcTask).toContain('this.say("ob.hack.lost")');
    expect(srcTask).toContain('this.opt.raid && this.trace > 0.25'); // (el cambio de HUD declarado, intacto)
    expect(srcRaid).toContain('else if (e.t === "alarm") this.hooks.onTask?.("alarm", at())');
    expect(srcRaid).toContain('this.hooks.onTask?.(ok ? "done" : "fail", at())');
    expect(srcMain).toContain('gateSound(ev === "alarm" ? "unlock"');
  });
});
