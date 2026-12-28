// Niveles hechos a mano de «Into the ProcNet». Los que no están aquí salen del generador (procnetlevels.ts → raidgen.ts).
import { E1N1 } from "./e1n1";
import { E1N2 } from "./e1n2";
import { E1N3 } from "./e1n3";
import { E1N4 } from "./e1n4";
import { E1N5 } from "./e1n5";
import { E1N6 } from "./e1n6";
import { E1N7 } from "./e1n7";
import { E1N8 } from "./e1n8";
import { E1N9 } from "./e1n9";
import { E1N10 } from "./e1n10";
import { E2N1 } from "./e2n1";
import { E2N2 } from "./e2n2";
import { E2N3 } from "./e2n3";
import { E2N4 } from "./e2n4";
import { E2N5 } from "./e2n5";
import { E2N6 } from "./e2n6";
import { E2N7 } from "./e2n7";
import { E2N8 } from "./e2n8";
import { E2N9 } from "./e2n9";
import { E2N10 } from "./e2n10";
import { E3N1 } from "./e3n1";
import { E3N2 } from "./e3n2";
import { E3N3 } from "./e3n3";
import { E3N4 } from "./e3n4";
import type { Nivel } from "./tipos";

export const NIVELES: readonly Nivel[] = [E1N1, E1N2, E1N3, E1N4, E1N5, E1N6, E1N7, E1N8, E1N9, E1N10, E2N1, E2N2, E2N3, E2N4, E2N5, E2N6, E2N7, E2N8, E2N9, E2N10, E3N1, E3N2, E3N3, E3N4].map((n) => ({ ...n, enseres: true }));
export const nivelDe = (id: string): Nivel | null => NIVELES.find((n) => n.id === id) ?? null;
