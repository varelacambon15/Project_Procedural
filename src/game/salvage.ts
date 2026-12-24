// Rescate de una partida que ya no es JSON válido (cortada, o con un trozo ilegible en medio) y sin copia buena:
// se leen por separado los objetos y campos que siguen enteros. Solo se usa como último recurso (save.ts).

/** Final (exclusivo) del valor JSON que empieza en `i`: objeto, lista, texto, número… −1 si no llega a cerrarse. */
function valueEnd(s: string, i: number): number {
  const c = s[i];
  if (c === "{" || c === "[") {
    let depth = 0, str = false;
    for (let k = i; k < s.length; k++) {
      const x = s[k];
      if (str) { if (x === "\\") k++; else if (x === '"') str = false; else if (x < " ") return -1; continue; } // (un texto no lleva controles)
      if (x === '"') str = true;
      else if (x === "{" || x === "[") depth++;
      else if ((x === "}" || x === "]") && --depth === 0) return k + 1;
    }
    return -1;
  }
  if (c === '"') { for (let k = i + 1; k < s.length; k++) { if (s[k] === "\\") k++; else if (s[k] === '"') return k + 1; } return -1; }
  const m = /[,}\]]/.exec(s.slice(i, i + 40)); return m ? i + m.index : -1;
}
const parseAt = (s: string, i: number): { value: unknown; end: number } | null => {
  const end = valueEnd(s, i); if (end < 0) return null;
  try { return { value: JSON.parse(s.slice(i, end)), end }; } catch { return null; }
};
/** Elementos enteros de una lista de objetos que empieza en `i`; los que no se leen se saltan. */
function items(s: string, i: number): unknown[] {
  const out: unknown[] = [];
  for (let k = i + 1; k < s.length && s[k] !== "]"; ) {
    if (s[k] !== "{") { k++; continue; }
    const v = parseAt(s, k);
    if (v) { out.push(v.value); k = v.end; } else { const next = s.indexOf(",{", k + 1); if (next < 0) break; k = next + 1; }
  }
  return out;
}

const LISTS = ["bank", "loadouts", "grenades", "gadgets", "armors", "placed", "quarantine"], PLAIN = ["supersOwned", "furniture"];
const OBJECTS = ["shop", "settings", "contracts", "challenges", "progress", "reticles", "worn", "campaign", "records"];
const NUMBERS = ["version", "playSeconds", "credits", "data", "pixelLevel", "active", "raidsDone", "grenadeActive", "gadgetActive"], STRINGS = ["savedAt", "name", "lang", "superId", "game"];

/** Lo que se pueda leer del texto con la forma de una partida, o null si no queda ninguna arma ni pieza del banco. */
export function salvage(text: string): Record<string, unknown> | null {
  const s = text, out: Record<string, unknown> = {};
  // Armas: cada una se busca por su arranque, así una dañada no arrastra a las siguientes
  const weapons: unknown[] = [];
  for (let at = s.indexOf('{"spec":{'); at >= 0; ) { const v = parseAt(s, at); if (v) weapons.push(v.value); at = s.indexOf('{"spec":{', v ? v.end : at + 1); }
  // Los demás campos van detrás de las armas (o delante): se buscan fuera de ellas
  const first = s.indexOf('"weapons":'), last = s.lastIndexOf('{"spec":{'), lastEnd = last < 0 ? 0 : Math.max(last, valueEnd(s, last));
  const zones: [number, number][] = [[lastEnd, s.length], [0, first < 0 ? s.length : first]];
  const find = (k: string, ok: (c: string) => boolean) => {
    const key = `"${k}":`;
    for (const [a, b] of zones) for (let i = s.indexOf(key, a); i >= 0 && i < b; i = s.indexOf(key, i + 1)) if (ok(s[i + key.length])) return i + key.length;
    return -1;
  };
  for (const k of LISTS) { const i = find(k, (c) => c === "["); if (i >= 0) out[k] = items(s, i); }
  for (const k of [...PLAIN, ...OBJECTS]) { const i = find(k, (c) => c === (PLAIN.includes(k) ? "[" : "{")), v = i >= 0 ? parseAt(s, i) : null; if (v) out[k] = v.value; }
  for (const k of NUMBERS) { const i = find(k, (c) => /[-\d]/.test(c ?? "")), v = i >= 0 ? parseAt(s, i) : null; if (typeof v?.value === "number") out[k] = v.value; }
  for (const k of STRINGS) { const i = find(k, (c) => c === '"'), v = i >= 0 ? parseAt(s, i) : null; if (typeof v?.value === "string") out[k] = v.value; }
  if (!weapons.length && !(out.bank as unknown[] | undefined)?.length) return null;
  return { ...out, weapons };
}
