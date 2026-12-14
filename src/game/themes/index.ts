// Registro de kits de ambientación: un fichero por tema. Los temas sin kit usan el genérico (lo de antes).
import type { ThemeFactory, ThemeKit } from "./kit";
import { genericKit } from "./generic";
import { foundryKit } from "./foundry";
import { skylineKit } from "./skyline";
import { datacoreKit } from "./datacore";
import { biolabKit } from "./biolab";
import { labyrinthKit } from "./labyrinth";
import { archiveKit } from "./archive";
import { arenaKit } from "./arena";
import { reactorKit } from "./reactor";
import { nexusKit } from "./nexus";
import { citadelKit } from "./citadel";

const KITS: Record<string, ThemeFactory> = {
  datacore: datacoreKit,
  foundry: foundryKit,
  biolab: biolabKit,
  labyrinth: labyrinthKit,
  arena: arenaKit,
  archive: archiveKit,
  reactor: reactorKit,
  skyline: skylineKit,
  nexus: nexusKit,
  citadel: citadelKit,
};

/** Kit del tema: el suyo si existe; si no, el genérico con su paleta (no cambia nada). */
export function kitFor(theme: string, pal: import("./kit").ThemePalette): ThemeKit {
  return (KITS[theme] ?? ((p) => genericKit(p, theme)))(pal);
}
