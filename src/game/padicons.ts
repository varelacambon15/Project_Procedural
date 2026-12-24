// Nombres de los botones del mando según su marca. El juego los escribe a la manera de Xbox (Ⓐ, LB, View…); con un mando
// de PlayStation se cambian al pintarlos por los suyos.
export type PadStyle = "xbox" | "ps";
const PS: Record<string, string> = { "Ⓐ": "✕", "Ⓑ": "○", "Ⓧ": "□", "Ⓨ": "△", LB: "L1", RB: "R1", LT: "L2", RT: "R2", LS: "L3", RS: "R3", View: "Create", Start: "Options" };
let style: PadStyle = "xbox";
/** Marca por el nombre que da el navegador (054c es el fabricante Sony). */
export const padStyleOf = (id: string): PadStyle => (/054c|dualsense|dualshock|playstation|wireless controller/i.test(id) && !/xbox/i.test(id) ? "ps" : "xbox");
/** Cambia la marca; true si era otra (hay que repintar). */
export function setPadStyle(s: PadStyle): boolean { const c = s !== style; style = s; return c; }
/** Botón o texto con botones, con los nombres del mando en uso. */
export const padText = (s: string): string => (style === "xbox" ? s : s.replace(/[ⒶⒷⓍⓎ]|\b(?:LB|RB|LT|RT|LS|RS|View|Start)\b/g, (k) => PS[k] ?? k));
/** Lo mismo en una frase del juego: «Start» y «View» solo se toman por botones si la frase habla de otros botones. */
export const padPhrase = (s: string): string => (style === "xbox" || !/[ⒶⒷⓍⓎ✚]|\b(?:LB|RB|LT|RT|LS|RS)\b/.test(s) ? s : padText(s));
