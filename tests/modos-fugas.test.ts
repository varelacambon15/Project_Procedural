// Bloque D (modos), tres fugas de estado entre partidas, verificadas en HEAD con aserciones de fuente
// (main.ts es demasiado grande para montar su DOM; patrón hud-tension.test.ts) y, el evento de Arena,
// además con el objeto real (cortesdom.ts + three), que en Node sí se puede montar.
//  1) Defensa no limpiaba `mobs.mod` ni `php.noRegen` al entrar (los otros tres modos sí).
//  2) El evento de Arena (niebla y sólido del metro) sobrevivía a Supervivencia: ni la salida de muerte/botón
//     ni la salida andando lo quitaban, y `arena.update` corre en todos los modos.
//  3) La gravedad baja de campaña (`lowgrav`) dejaba un temporizador de 18 s suelto que seguía vivo tras el nivel.
import "./cortesdom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { WaveArena } from "../src/game/arena";
import { generateArena, mutateArena, type ArenaBounds, type ArenaLayout } from "../src/game/arenagen";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const arenaSrc = readFileSync(join(ROOT, "src/game/arena.ts"), "utf8");
/** Cuerpo de una función de main.ts (cierre a dos espacios, como el resto de la casa). */
const fn = (name: string) => main.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}`))?.[0] ?? "";

describe("modos: Defensa entra limpia como los otros tres modos", () => {
  const otros = ["startRaid", "startHunt", "startShaft"];
  it("la limpieza que comparten los tres (mobs.mod y php.noRegen) está en los tres", () => {
    for (const n of otros) { expect(fn(n), n).toContain("mobs.mod = null"); expect(fn(n), n).toContain("php.noRegen = false"); }
  });
  it("startDefense hace esa misma limpieza, al entrar y antes de montar el nivel", () => {
    const d = fn("startDefense");
    expect(d).not.toBe("");
    expect(d).toContain("mobs.mod = null"); // (si no, los enemigos llevan el modificador de la partida anterior: waves.spawnAt usa this.mod)
    expect(d).toContain("php.noRegen = false"); // (si no, el «noregen» de una oleada o de un nivel anterior sigue toda la partida)
    expect(d.indexOf("mobs.mod = null")).toBeLessThan(d.indexOf("raid.startNode")); // por entrada, como startRaid/startShaft (antes de raid.start*)
    expect(d.indexOf("php.noRegen = false")).toBeLessThan(d.indexOf("raid.startNode"));
  });
  it("lo que Defensa ya hacía (php.reset y waves.stop) sigue ahí", () => {
    expect(fn("startDefense")).toContain("php.reset()");
    expect(fn("startDefense")).toContain("waves.stop()");
  });
});

describe("modos: el evento de Arena no sobrevive a Supervivencia", () => {
  const B: ArenaBounds = { x0: -30, x1: 30, z0: -75.5, z1: -1.5 };
  /** Cadena de mutaciones hasta la primera con ese evento (rotan collapse→fog→metro). */
  const conEvento = (kind: "fog" | "metro", theme: "ruin" | "hangar" | "substation"): ArenaLayout => {
    let L = generateArena(2, B, 22, theme);
    for (let i = 0; i < 5 && L.event?.kind !== kind; i++) L = mutateArena(L, B);
    expect(L.event?.kind, kind).toBe(kind);
    return L;
  };
  /** Arena sobre una escena nueva, con los arrays de choque/impactos que recibe en el juego. */
  const monta = () => {
    const scene = new THREE.Scene(), colliders: THREE.Box3[] = [], shootables: THREE.Object3D[] = [];
    return { scene, colliders, shootables, a: new WaveArena(scene, colliders, shootables, B) };
  };
  const todos = (scene: THREE.Scene) => { const out: string[] = []; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(`${o.position.x},${o.position.y},${o.position.z},${o.rotation.z}`); }); return out.join("|"); };

  it("la niebla deriva antes de salir y, tras dropEvent, ya no mueve nada", () => {
    const s = monta();
    s.a.set(conEvento("fog", "ruin"), false);
    const antes = todos(s.scene); s.a.update(3, new THREE.Vector3());
    expect(todos(s.scene), "la niebla del evento ya derivaba").not.toBe(antes); // premisa del fallo
    const limpio = todos(s.scene);
    s.a.dropEvent();
    expect(todos(s.scene), "fuera la niebla de la escena").not.toBe(limpio);
    const tras = todos(s.scene); s.a.update(3, new THREE.Vector3());
    expect(todos(s.scene), "tras dropEvent, update ya no mueve la sala").toBe(tras);
  });

  it("el sólido del metro (pared invisible) se va con dropEvent y volver a montar sigue funcionando", () => {
    const s = monta();
    const L = conEvento("metro", "hangar");
    s.a.set(L, false);
    const c1 = s.colliders.length, s1 = s.shootables.length; // coberturas + tema + sólido del evento
    s.a.dropEvent();
    expect(s.colliders.length).toBe(c1 - 1); // solo el sólido del evento (y deja de parar balas)
    expect(s.shootables.length).toBe(s1 - 1);
    s.a.dropEvent(); // doble llamada (leaveSurvival y salida andando pueden coincidir): sin daño
    expect(s.colliders.length).toBe(c1 - 1); expect(s.shootables.length).toBe(s1 - 1);
    s.a.set(L, false); // set remonta sólido y niebla desde limpio
    expect(s.colliders.length).toBe(c1); expect(s.shootables.length).toBe(s1);
  });

  it("arena.ts: dropEvent es público, delega en la limpieza privada y set limpia antes de montar", () => {
    expect(arenaSrc).toMatch(/\n  dropEvent\(\) \{ this\.clearEvent\(\); \}/); // público: main no reimplementa la limpieza
    expect(arenaSrc).toMatch(/\n  private clearEvent\(\) \{/);
    expect(arenaSrc).toContain("this.fog = [];");
    expect(arenaSrc.indexOf("this.clearEvent();")).toBeLessThan(arenaSrc.indexOf("this.buildEvent(layout);"));
  });

  it("main.ts: las dos salidas de Supervivencia (muerte/botón y andando) llaman a arena.dropEvent", () => {
    expect(fn("leaveSurvival")).toContain("arena.dropEvent()"); // toHub, muerte y fin del reto diario pasan por aquí
    const salida = main.match(/if \(waves\.active && \(player\.pos\.z < world\.wavesRoom\.z0[^\n]*/);
    expect(salida).not.toBeNull();
    expect(salida![0]).toContain("waves.stop()");
    expect(salida![0]).toContain("arena.dropEvent()");
    expect(main).not.toContain("eventGroup"); // la limpieza vive en arena.ts, no se copia en main
  });

  it("las cuatro salidas hermanas paran las oleadas y sueltan el evento de Arena, juntos", () => {
    const applyBody = main.match(/function apply\(d: SaveData\): number \{[\s\S]*?\n  \}/)?.[0] ?? ""; // el `: number` rompe el helper fn()
    const sitios: [string, string][] = [
      ["newGameNow", fn("newGameNow")],
      ["apply", applyBody],
      ["quit", fn("quit")],
      ["loadFailure", fn("loadFailure")],
    ];
    for (const [nombre, cuerpo] of sitios) {
      expect(cuerpo, nombre).not.toBe("");
      expect(cuerpo, nombre).toContain("waves.stop(); arena.dropEvent();");
    }
  });

  it("la máquina de la puerta (E) para las oleadas y suelta el evento, juntos", () => {
    const puerta = main.match(/near\.id === "waves"\) \{ if \(waves\.active\)[^\n]*/)?.[0] ?? "";
    expect(puerta).not.toBe("");
    expect(puerta).toContain("waves.stop(); arena.dropEvent();");
  });
});

describe("modos: la gravedad baja de campaña no se queda puesta", () => {
  it("el temporizador de lowgrav se guarda (no queda suelto)", () => {
    expect(main).toContain("lowGravT = setTimeout(");
    expect(main).not.toMatch(/player\.gravityMult = 0\.35; setTimeout\(/); // ni un temporizador anónimo que nadie puede cancelar
    expect((main.match(/lowGravT = null;/g) ?? []).length).toBe(2); // al disparar y al cancelar
  });
  it("restoreGravity cancela el temporizador y devuelve el valor normal (1)", () => {
    const g = main.match(/function restoreGravity\(\) \{.*\}/)?.[0] ?? "";
    expect(g).toContain("clearTimeout(lowGravT)");
    expect(g).toContain("player.gravityMult = 1"); // el valor normal, el mismo de startCampaign
  });
  it("returnHub (vuelta al hall de todos los modos) la restaura, antes de que el Descenso ponga la suya", () => {
    const r = fn("returnHub");
    expect(r).toContain("restoreGravity()");
    expect(r.indexOf("restoreGravity()")).toBeLessThan(r.indexOf("session.event")); // de entrada, sin ventana de 18 s
  });
  it("escritores de gravityMult en main.ts: los cuatro de campaña/hall (y el de la torre, por expresión)", () => {
    const sitios = [...main.matchAll(/player\.gravityMult = [^;]+/g)].map((m) => m[0]);
    expect(sitios).toEqual([
      "player.gravityMult = 1", // restoreGravity (al volver al hall)
      "player.gravityMult = 0.35", // evento de campaña `lowgrav`
      "player.gravityMult = 1", // su temporizador, ya guardado
      "player.gravityMult = 1", // startCampaign (entrar en un nivel)
      'player.gravityMult = on ? EVENTO.gravedad : 1', // torre: la escribe por expresión, con su propio cierre
    ]);
  });
});
