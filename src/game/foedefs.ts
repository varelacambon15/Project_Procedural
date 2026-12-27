// Qué suena cada enemigo: pisada, motor o carrera, voz y disparo, con su volumen. Solo datos y reglas puras.
// Los volúmenes salen de medir (tools/audio/enemigos-niveles.mjs): dB sobre el nivel de referencia de foesynth.ts.
import type { FoeCallId, FoeLoopId, FoeShotId, FoeSoundId, StepFloor, StepSize } from "./foesynth";
import { FOE_LOOPS } from "./foesynth";
import type { Surface } from "./surfaces";

export interface FoeVoice {
  /** Pisada, una por apoyo del pie. */ step?: StepSize;
  /** Bucle: motor (siempre que está despierto) o carrera a cuatro o más patas (`gait`: solo si se mueve, sincronizada con ellas). */
  loop?: { id: FoeLoopId; db: number; /** Vueltas del paso por radián del reloj de animación. */ gait?: number; /** Solo suena moviéndose. */ moving?: boolean };
  /** Al verte y al dolerse. */ call?: FoeCallId; hurt?: FoeCallId; /** Al saltar (fallo de código). */ jump?: FoeCallId; /** Al morir. */ die?: FoeCallId; /** Lleva casco con radio: de un tiro en la cabeza no grita, se corta. */ radio?: boolean;
  /** Mech: cañones que cogen vueltas al apuntar, purga de vapor tras la ráfaga y alarma con poca vida; `talk`: amenaza de viva voz (mechvoice.ts). */ arm?: FoeCallId; vent?: FoeCallId; alarm?: FoeCallId; talk?: boolean;
  /** Disparo de los que hoy salen mudos: síntesis o muestra del pack de armas. */
  shot?: { synth: FoeShotId; db: number } | { pack: "rifle" | "sniper" | "lmg" | "smg"; gain: number; rate?: number };
  /** Se oye desde más lejos. */ big?: boolean; /** Tono de su voz (1 = tal cual). */ pitch?: number;
}
const TAU = Math.PI * 2;
export const STEP_DB: Record<StepSize, number> = { ligera: -7.5, media: -5, pesada: -2, giga: 2, mech: 3 };
export const CALL_DB = -3, HURT_DB = -5, DIE_DB = -1.5, ARM_DB = -3, VENT_DB = -6, ALARM_DB = -4;

const raso: FoeVoice = { step: "ligera", call: "raso", hurt: "raso_ay", die: "raso_muere", radio: true }, soldado: FoeVoice = { step: "media", call: "soldado", hurt: "soldado_ay", die: "soldado_muere", radio: true };
const blindado: FoeVoice = { step: "pesada", call: "soldado", hurt: "soldado_ay", die: "soldado_muere", radio: true, pitch: 0.92 }, gigante: FoeVoice = { step: "giga", call: "bruto", hurt: "bruto_ay", die: "bruto_muere", big: true }, coloso: FoeVoice = { step: "giga", call: "coloso", hurt: "coloso_ay", die: "coloso_muere", big: true };
/** Por tipo (clave de `KINDS`). Los generadores y las piezas del jefe final no se mueven ni hablan: no están. */
export const FOE_VOICES: Record<string, FoeVoice> = {
  small: raso, basic: soldado, clone: soldado, medic: { ...soldado, pitch: 1.08 }, mirror: soldado,
  cyberpistol: { ...raso, pitch: 0.95 }, cyberrecruit: { ...raso, pitch: 1.08 }, cyberlight: { ...raso, call: "fallo", hurt: "fallo_ay", die: "fallo_muere", radio: false, pitch: 1.14 }, cyberrifle: soldado, cybershotgun: blindado, cybergrenadier: blindado, cyberelite: { ...blindado, pitch: 0.97 }, cybercaptain: { ...blindado, pitch: 0.88 },
  cyberblade: { ...raso, pitch: 1.06 }, cybershock: { ...soldado, pitch: 0.97 }, cyberbreacher: { ...blindado, call: "bruto", hurt: "bruto_ay", die: "bruto_muere", radio: false, pitch: 1.04 }, cyberaxe: { ...blindado, call: "bruto", hurt: "bruto_ay", die: "bruto_muere", radio: false, pitch: 0.94 },
  cybertwin: { ...raso, pitch: 1.12 }, cybermarker: { ...soldado, pitch: 1.03 }, cybersuppress: { ...soldado, pitch: 0.9 }, cybersapper: { ...soldado, pitch: 0.97 }, cybertech: { ...soldado, pitch: 1.05 }, cyberplate: { ...soldado, pitch: 0.93 }, cyberscout: { ...soldado, pitch: 1.07 },
  mortarmech: { step: "pesada", loop: { id: "turbina", db: -15 }, call: "mech", hurt: "mech_ay", die: "mech_muere", arm: "mech_canones", vent: "mech_vapor", shot: { pack: "lmg", gain: 0.3, rate: 0.7 }, pitch: 1.2 },
  cyberhammer: { ...blindado, call: "bruto", hurt: "bruto_ay", die: "bruto_muere", radio: false, pitch: 0.88 },
  gunner: { ...soldado, shot: { pack: "rifle", gain: 0.34 } }, sniper: { ...raso, pitch: 0.94, shot: { pack: "sniper", gain: 0.5 } },
  elite: blindado, commander: { ...blindado, pitch: 0.85 }, sturdy: { ...blindado, call: "bruto", hurt: "bruto_ay", die: "bruto_muere", radio: false, pitch: 1.08 }, guardian: { ...blindado, call: "bruto", hurt: "bruto_ay", die: "bruto_muere", radio: false }, large: gigante,
  boss: coloso, carrion: coloso, butcher: { ...coloso, pitch: 1.08 }, polymorph: { ...soldado, call: "fallo", hurt: "fallo_ay", die: "fallo_muere", radio: false }, warden: { ...coloso, shot: { synth: "orbe_grande", db: 2 } },
  caster: { step: "ligera", call: "eter", hurt: "eter_ay", die: "eter_muere", shot: { synth: "orbe", db: 0 } }, glitch: { step: "ligera", call: "fallo", hurt: "fallo_ay", die: "fallo_muere", jump: "fallo_salto" },
  drone: { loop: { id: "helices", db: -12.5 }, call: "dron", hurt: "dron_ay", die: "dron_muere", shot: { synth: "orbe_chico", db: -2 } },
  zapdrone: { loop: { id: "helices", db: -12.5 }, call: "dron", hurt: "dron_ay", die: "dron_muere", shot: { synth: "orbe_chico", db: -2 } },
  repairer: { loop: { id: "helices_finas", db: -14.5 }, call: "reparador", hurt: "reparador_ay", die: "dron_muere", pitch: 1.12 },
  bomber: { loop: { id: "helices_graves", db: -12 }, call: "bombardero", hurt: "bombardero_ay", die: "robot_muere", big: true },
  sentinel: { loop: { id: "levita", db: -11.5 }, call: "centinela", hurt: "centinela_ay", die: "centinela_muere", shot: { synth: "orbe_grande", db: 0 } },
  turret: { loop: { id: "servo", db: -14.5 }, call: "torreta", hurt: "torreta_ay", die: "robot_muere", shot: { synth: "orbe_chico", db: -1 } },
  fieldturret: { loop: { id: "servo", db: -14.5 }, call: "torreta", hurt: "torreta_ay", die: "robot_muere", shot: { synth: "orbe_chico", db: -1 }, pitch: 1.18 },
  railturret: { loop: { id: "servo", db: -14.5 }, call: "torreta", hurt: "torreta_ay", die: "robot_muere", shot: { synth: "orbe_chico", db: -1 } },
  gunroller: { loop: { id: "monociclo", db: -11.5 }, call: "rodante", hurt: "rodante_ay", die: "robot_muere", shot: { pack: "smg", gain: 0.3 } },
  roller: { loop: { id: "bola", db: -12, moving: true }, hurt: "bola_ay", die: "patas_muere", pitch: 0.8 },
  mech: { step: "mech", loop: { id: "turbina", db: -11.5 }, call: "mech", hurt: "mech_ay", die: "mech_muere", arm: "mech_canones", vent: "mech_vapor", alarm: "mech_alarma", talk: true, big: true, shot: { pack: "lmg", gain: 0.36, rate: 0.86 } },
  // (vueltas por radián: las mismas que mueven sus patas en `Dummy.animModel` y `animRobot`)
  hound: { loop: { id: "galope", db: -10, gait: 3.1 / TAU }, call: "sabueso", hurt: "sabueso_ay", die: "sabueso_muere" },
  stalker: { loop: { id: "galope", db: -10, gait: 3.1 / TAU }, call: "sabueso", hurt: "sabueso_ay", die: "sabueso_muere", pitch: 0.86 },
  houndblind: { loop: { id: "galope", db: -10, gait: 3.1 / TAU }, call: "sabueso", hurt: "sabueso_ay", die: "sabueso_muere" },
  spider: { loop: { id: "patas", db: -11, gait: 2.6 / TAU }, call: "arana", hurt: "arana_ay", die: "patas_muere", pitch: 0.92 },
  roofspider: { loop: { id: "patas", db: -11, gait: 2.6 / TAU }, call: "arana", hurt: "arana_ay", die: "patas_muere", pitch: 0.9 },
  broodspider: { loop: { id: "patas", db: -9, gait: 2.6 / TAU }, call: "arana", hurt: "arana_ay", die: "patas_muere", pitch: 0.78 },
  webspider: { loop: { id: "patas", db: -11, gait: 2.6 / TAU }, call: "arana", hurt: "arana_ay", die: "patas_muere", pitch: 0.92 },
  fieldmender: { loop: { id: "helices_finas", db: -13.5 }, call: "reparador", hurt: "reparador_ay", die: "dron_muere", pitch: 0.94 },
  smokedrone: { loop: { id: "helices_graves", db: -13 }, call: "dron", hurt: "dron_ay", die: "dron_muere", pitch: 0.86 },
  brote: { loop: { id: "patas", db: -13, gait: 2.7 / TAU }, call: "enjambre", hurt: "enjambre_ay", die: "patas_muere", pitch: 0.6 },
  swarmling: { loop: { id: "patitas", db: -16, gait: 6 / TAU }, call: "enjambre", hurt: "enjambre_ay", die: "patas_muere", pitch: 1.35 },
};
/** Todo lo que puede sonar de un tipo sobre un suelo: para calcularlo antes de que haga falta. */
export function soundsOf(kind: string, floor: StepFloor): FoeSoundId[] {
  const v = FOE_VOICES[kind]; if (!v) return []; const o: FoeSoundId[] = [];
  if (v.step) o.push(`paso:${v.step}:${floor}`); if (v.loop) o.push(`bucle:${v.loop.id}`); if (v.shot && "synth" in v.shot) o.push(`tiro:${v.shot.synth}`);
  for (const c of [v.call, v.hurt, v.jump, v.die, v.radio ? "casco_corte" as const : undefined, v.arm, v.vent, v.alarm]) if (c) o.push(`voz:${c}`); return o;
}
export const floorOf = (s: Surface): StepFloor => (s === "metal" || s === "rejilla" ? "metal" : s === "arena" || s === "madera" || s === "carne" ? "blando" : "duro");

/**
 * Apoyos dados según el reloj de la animación (`Dummy.stepClock`): sube en uno justo cuando un pie llega delante del todo
 * y empieza a cargar peso. Humanoides: un muslo es `−sen(w)`; el mech, `sen(1,6 w)`. Con la pisada nueva de
 * `claude/enemigos-animacion` el reloj sigue valiendo (aterriza en los mismos ángulos) y además se usa su contador.
 */
export const strikes = (clock: number, size: StepSize) => Math.floor(((size === "mech" ? 1.6 : 1) * clock) / Math.PI - 0.5);
/** Volumen de la pisada según la velocidad (dB): despacio se pisa flojo; por encima de 3 m/s, fuerte. */
export const stepDb = (size: StepSize, speed: number, scale: number) => STEP_DB[size] - 7 * (1 - Math.min(1, Math.max(0, speed / (3 * Math.sqrt(scale)))));

/**
 * Ritmo del bucle de un corredor para que sus golpes caigan con las patas: la cadencia real y una corrección pequeña que
 * cierra el desfase (`err`, en vueltas, −0,5…0,5) en medio segundo.
 */
export function gaitRate2(id: FoeLoopId, turnsPerSec: number, err: number): number {
  const l = FOE_LOOPS[id], nominal = (l.cyc ?? 1) / l.sec; return Math.max(0.35, Math.min(1.9, (turnsPerSec + err * 2) / nominal));
}
export const wrapTurn = (x: number) => x - Math.round(x);
/** Tono de un motor: sube con la velocidad y con la carga del disparo. */
export const motorRate = (speed: number, attacking: boolean) => 0.9 + 0.05 * Math.min(5, speed) + (attacking ? 0.12 : 0);
