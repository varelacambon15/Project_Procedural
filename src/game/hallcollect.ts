// Coleccionables del hall (★3, 24/12): catálogo puro de 12 objetos con historia corta.
// Solo datos y estado: el spawn en niveles lo cablea el carril B (secretplan/raidgen) y la
// persistencia el carril A (save.ts); aquí no hay lógica de partida ni de guardado.
// Cada pieza referencia una malla/builder YA existente en el hall (hallprops.ts/world.ts):
// la vitrina la reconstruye con la geometría de ese builder, sin assets nuevos.
export type CollectKind = "cilindro" | "cono" | "caja" | "disco" | "ico" | "aro";
export interface Collectible {
  id: string;
  /** Referencia a la pieza existente reutilizada (fichero:línea del builder original). */
  piece: string;
  /** Geometría de la vitrina, la misma familia que la pieza referenciada. */
  kind: CollectKind;
  color: number;
  /** Pista de aparición como DATO para el carril B: tema de incursión y tipo de sala. */
  theme: string;
  room: string;
}
export const COLLECTIBLES: readonly Collectible[] = [
  { id: "taza-horno", piece: "hallprops.ts:415 cup (cilindro blanco de la cafetera)", kind: "cilindro", color: 0xf2f2ee, theme: "foundry", room: "botin" },
  { id: "bidon-azul", piece: "hallprops.ts:163 jug (garrafa azul translúcida de la fuente)", kind: "cilindro", color: 0x7fc8ff, theme: "biolab", room: "sala" },
  { id: "dardo-oro", piece: "hallprops.ts:391 back (reverso de la diana de dardos)", kind: "disco", color: 0xd8a84a, theme: "arena", room: "jefe" },
  { id: "pez-neon", piece: "hallprops.ts:367 fish (cono luminoso del acuario)", kind: "cono", color: 0xff9a40, theme: "skyline", room: "exterior" },
  { id: "lata-club", piece: "hallprops.ts:149 vending (caja roja de la máquina de bebidas)", kind: "caja", color: 0xb8342e, theme: "city", room: "sala" },
  { id: "disco-duro", piece: "hallprops.ts:377 tv box (caja oscura del televisor)", kind: "caja", color: 0x23282e, theme: "datacore", room: "sala" },
  { id: "pagina-archivo", piece: "hallprops.ts:171 board (corcho crema del tablón)", kind: "caja", color: 0xe8dcc0, theme: "archive", room: "botin" },
  { id: "cristal-nexo", piece: "world.ts:628 holo ico (icosaedro del holograma)", kind: "ico", color: 0x7fe6ff, theme: "nexus", room: "sala" },
  { id: "nucleo-mini", piece: "hallprops.ts:156 glowA strip (tira ámbar de la máquina)", kind: "cilindro", color: 0xffb040, theme: "reactor", room: "jefe" },
  { id: "casquillo-lab", piece: "hallprops.ts:415 cup scaled (cilindro pequeño, latón del campo)", kind: "cilindro", color: 0xc8a040, theme: "labyrinth", room: "secreta" },
  { id: "tarjeta-puerta", piece: "hallprops.ts:424 arcade top (caja fina del mueble recreativo)", kind: "caja", color: 0xff9a40, theme: "citadel", room: "secreta" },
  { id: "anilla-granada", piece: "hallprops.ts:438 bumper (toro del robot aspirador)", kind: "aro", color: 0x8a939c, theme: "hall", room: "secreta" },
] as const;
export const COLLECTIBLE_IDS: readonly string[] = COLLECTIBLES.map((c) => c.id);
/** Siguiente historia a mostrar (historias-vitrina): el próximo coleccionable POSEÍDO en orden
 *  de catálogo tras `currentId`, con salto al primero al llegar al final. Lo desconocido (en el
 *  conjunto o como actual) simplemente no cuenta; `null` si no se posee ninguno. Puro y sin estado:
 *  la rotación con tiempo vive en HallProps. */
export function nextStory(ids: ReadonlySet<string>, currentId: string | null): string | null {
  const owned = COLLECTIBLES.filter((c) => ids.has(c.id)).map((c) => c.id);
  if (!owned.length) return null;
  if (currentId == null) return owned[0];
  const at = COLLECTIBLES.findIndex((c) => c.id === currentId);
  if (at < 0) return owned[0];
  return owned.find((id) => COLLECTIBLES.findIndex((c) => c.id === id) > at) ?? owned[0];
}
/** Estado puro para la vitrina: poseído o hueco vacío, en orden de catálogo. */
export function collectState(owned: ReadonlySet<string>): { id: string; owned: boolean }[] {
  return COLLECTIBLES.map((c) => ({ id: c.id, owned: owned.has(c.id) }));
}
