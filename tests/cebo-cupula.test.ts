// Cebo de Permuta y cúpula de contención, según el texto visible de cada súper:
// - sp.d.swap: «los suyos le disparan a él durante {a} s» → solo el daño ENEMIGO va al cebo
//   (tu Carga inestable y los peligros del ascensor te llegan a ti, como sin cebo).
// - sp.d.dome: «no entran disparos ni esferas de FUERA» → quien ya entró en la cúpula sí puede dañar al jugador.
// Aserciones de fuente con el patrón hud-tension (main.ts es demasiado grande para montar su DOM).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const waves = readFileSync(join(ROOT, "src/game/waves.ts"), "utf8");

describe("Cebo de Permuta: solo el daño enemigo va al cebo", () => {
  it("hurtPlayer recibe el origen y el cebo solo traga daño enemigo", () => {
    const fn = main.match(/function hurtPlayer\([\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).toMatch(/origen: "enemigo" \| "otro" = "enemigo"/); // discriminador de fuente en la firma
    expect(fn[0]).toContain('if (sfx.decoyPos && origen === "enemigo") { sfx.cobraCebo(dmg); return; }');
  });
  it("el auto-daño del arma y los peligros del ascensor NO van al cebo", () => {
    expect(main).toContain('hurt(dmg) { hurtPlayer(dmg, "melee", undefined, "otro"); },'); // gun.ts selfBlast (Carga inestable)
    expect(main).toContain('hurt: (dmg, element) => hurtPlayer(dmg, "melee", undefined, "otro", element),'); // shaftevents: fuego/gas/láser (elemento opcional al final)
  });
  it("el daño enemigo sigue yendo al cebo (llamantes con origen por defecto)", () => {
    expect(main).toContain("hurtPlayer(dmg, kind, from, undefined, element);"); // oleadas (waves.onPlayerHit; elemento opcional al final)
    expect(main).toMatch(/hurt: \(dmg, from\) => hurtPlayer\(dmg, "orb", from\),/); // cacería del clon
    expect(main).toMatch(/hiere: \(dmg, de\) => \{ hurtPlayer\(dmg, "orb", de\);/); // torre
    expect(main).toMatch(/explota\(at, radio, dano\) \{[^]*?hurtPlayer\(dano \* \(1 - 0\.5 \* d \/ radio\), "orb"\);/); // autodestrucción enemiga (torre): al cebo por origen «enemigo», sin from (clase b)
  });
});

describe("Cúpula: para lo de fuera, no lo que ya está dentro", () => {
  it("el escudo solo anula el daño de origen fuera (o de origen desconocido)", () => {
    expect(main).toContain("if (sfx.shieldsPlayer(player.pos) && !(from && sfx.shieldsPlayer(from))) return;");
  });
  it("quien dispara desde dentro no queda protegido por la cúpula del jugador", () => {
    const fn = main.match(/function hurtPlayer\([\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).not.toContain("if (sfx.shieldsPlayer(player.pos)) return;"); // el bloqueo total antiguo no puede quedar
  });
});

describe("Origen del daño para la cúpula: (a) posición real del atacante, (b) sintética o de impacto neutralizada", () => {
  it("clase (a): melee, zapdrone y kamikaze (waves) más clon y torre conservan la posición real", () => {
    expect(waves).toContain("this.ev.onPlayerHit(x, k, d.group.position, el);"); // waves.ts:283, la usan melee (326), zapdrone con shock (330) y kamikaze (289)
    expect(main).toMatch(/hurt: \(dmg, from\) => hurtPlayer\(dmg, "orb", from\),/); // cacería del clon (clonehunt.ts:503, posición real del clon)
    expect(main).toMatch(/hiere: \(dmg, de\) => \{ hurtPlayer\(dmg, "orb", de\);/); // torre (torre.ts:323, posición real con línea de visión)
  });
  it("clase (b): blast, mina, strike y bomba volátil de la torre ya no mandan su punto de impacto como from", () => {
    // El blast quedó dentro del recuento: su estallido calcula hurt con línea de visión y llama igual que mina y strike.
    // Los tres caminos explosivos al jugador, todos a 2 args sin from: blast de orbe, mina del francotirador y strike.
    // (sitios por función, sin números de línea: se desplazan con cada cambio y el comentario caducaría).
    // Un cuarto sitio nuevo debe saltar aquí a propósito, no por accidente.
    expect((waves.match(/this\.ev\.onPlayerHit\(hurt, "explosive"\);/g) ?? []).length).toBe(3);
    expect(waves).toContain("const hurt = d < r ? dmg * (1 - 0.5 * d / r) : 0;"); // fórmula de falloff del blast (antes la cubría la línea 53 vieja)
    expect(main).toContain('hurtPlayer(dano * (1 - 0.5 * d / radio), "orb");'); // torre-escena: bomba volátil (torreescena.ts:66)
  });
  it("clase (b): el orbe ya no construye p−v para hurtPlayer (el Orb no guarda origen de disparo: waves.ts:99)", () => {
    expect(waves).toContain('else if (hit) this.ev.onPlayerHit(o.dmg, "orb");');
    expect(waves).not.toMatch(/onPlayerHit\([^\n]*\.sub\(o\.v\)/);
  });
});