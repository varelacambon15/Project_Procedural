// Niveles hechos a mano de «Into the ProcNet». Los que no están aquí salen del generador (procnetlevels.ts → raidgen.ts).
import { E1N1 } from "./e1n1";
import type { Nivel } from "./tipos";

export const NIVELES: readonly Nivel[] = [E1N1];
export const nivelDe = (id: string): Nivel | null => NIVELES.find((n) => n.id === id) ?? null;
