export interface Malla { P: Float64Array; T: Int32Array; R: Int32Array }
export function soldar(m: Malla, tol: number, porEtiqueta?: boolean): Malla;
export function componentes(m: Malla): { C: Int32Array; L: { tris: number; area: number; lo: number[]; hi: number[] }[] };
export function quedarse(m: Malla, ok: (t: number) => boolean): Malla;
export function reducir(m: Malla, meta: number, o?: { error?: number; borde?: number }): Malla;
export function compactar(m: Malla): Malla;
