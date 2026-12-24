// Almacenamiento abstracto de partidas: leer, escribir, listar y borrar por clave. Sin dibujo ni lógica de juego.
// Implementaciones: navegador (localStorage), escritorio (archivos vía Electron) y memoria (tests).
// Escritura segura: la partida que había pasa a ser la copia (`<clave>.bak`) solo si está entera, y luego se reemplaza.
// Una partida dañada nunca pisa la copia buena: se aparta en `<clave>.broken`. Si no hay sitio, lo anterior no se toca.
import { revOf, sound } from "./savecheck";

/** Por qué no se ha podido guardar: sin sitio, bloqueado (permisos), otra ventana guardó antes, u otro fallo. */
export type StoreFail = "full" | "blocked" | "conflict" | "error";
export class StoreError extends Error { constructor(readonly kind: StoreFail, detail = "") { super(detail ? `${kind}: ${detail}` : kind); this.name = "StoreError"; } }
/** Clasifica cualquier error de escritura (navegador o disco; por el puente de Electron solo llega el texto). */
export function storeFail(e: unknown): StoreError {
  if (e instanceof StoreError) return e;
  const x = e as { name?: string; code?: unknown; message?: string } | null, s = `${x?.name ?? ""} ${x?.code ?? ""} ${x?.message ?? ""}`;
  const kind: StoreFail = /conflict/.test(s) ? "conflict" : /quota|ENOSPC|EDQUOT/i.test(s) || x?.code === 22 || x?.code === 1014 ? "full" : /SecurityError|EACCES|EPERM|EROFS|denied|localStorage/i.test(s) ? "blocked" : "error";
  return new StoreError(kind, x?.message ?? "");
}

export interface WriteOpts {
  /** Solo se escribe si lo que hay lo escribió uno de estos (`rev`; null = partida de antes, sin sello). Si no: «conflict». */
  expect?: (string | null)[];
  /** Escribir tal cual, sin dejar copia de lo anterior (para las propias copias). */
  plain?: boolean;
}
export interface SaveStorage {
  read(key: string): Promise<string | null>;
  /** Escritura atómica: o queda el contenido nuevo entero o el anterior, nunca medio archivo. */
  write(key: string, data: string, opts?: WriteOpts): Promise<void>;
  list(prefix?: string): Promise<string[]>;
  /** Borra la partida con su copia. */
  delete(key: string): Promise<void>;
  /** ¿Deja guardar? (el navegador puede tenerlo bloqueado). Sin el método, se supone que sí. */
  usable?(): boolean;
}

const TMP = ".tmp";
/** Copia de la partida anterior y partida dañada apartada, por clave. */
export const BAK = ".bak", BROKEN = ".broken";

/** Base común para almacenes de pares clave/valor síncronos (memoria y localStorage). */
abstract class KVStorage implements SaveStorage {
  protected abstract get(k: string): string | null;
  protected abstract set(k: string, v: string): void;
  protected abstract del(k: string): void;
  protected abstract keys(): string[];
  /** Lo último que se escribió aquí: si sigue igual ya se sabe que está entero (no se vuelve a comprobar). */
  private mine = new Map<string, string>();
  async read(key: string) {
    const main = this.get(key);
    if (sound(main)) return main;
    // La principal falta o está dañada: si quedó una temporal completa (corte en una versión anterior), se usa
    const tmp = this.get(key + TMP);
    if (sound(tmp)) { try { this.set(key, tmp); this.del(key + TMP); } catch { /* (sin sitio: se queda en la temporal) */ } return tmp; }
    return main; // dañada: se devuelve tal cual para que quien lee lo detecte y busque la copia
  }
  // (todo ocurre de seguido, sin esperas: al cerrar la pestaña no queda nada a medias)
  async write(key: string, data: string, opts: WriteOpts = {}) {
    let cur = this.get(key), good = cur !== null && (cur === this.mine.get(key) || sound(cur));
    if (opts.expect && good && !opts.expect.includes(revOf(cur))) throw new StoreError("conflict");
    if (!opts.plain) {
      if (!good) { const tmp = this.get(key + TMP); if (sound(tmp)) { cur = tmp; good = true; } }
      // 1. La anterior pasa a la copia; una dañada se aparta sin tocar la copia. Sin sitio, se sigue sin este paso.
      if (cur) try { this.set(key + (good ? BAK : BROKEN), cur); } catch { /* */ }
    }
    // 2. Reemplazo. Si no cabe, se hace sitio con lo prescindible (la principal, entera, sigue en su sitio) y se reintenta
    try { this.set(key, data); } catch (e) {
      const err = storeFail(e); if (err.kind !== "full" || opts.plain) throw err;
      this.del(key + BROKEN); if (good) this.del(key + BAK);
      try { this.set(key, data); } catch (e2) { if (good) try { this.set(key + BAK, cur!); } catch { /* */ } throw storeFail(e2); }
    }
    if (this.get(key) !== data) throw new StoreError("error", "lo escrito no coincide");
    this.mine.set(key, data); this.del(key + TMP);
  }
  async list(prefix = "") { return this.keys().filter((k) => k.startsWith(prefix) && !k.endsWith(TMP)).sort(); }
  async delete(key: string) { for (const s of ["", TMP, BAK, BROKEN]) this.del(key + s); }
}

export class MemoryStorage extends KVStorage {
  readonly map = new Map<string, string>();
  protected get(k: string) { return this.map.get(k) ?? null; }
  protected set(k: string, v: string) { this.map.set(k, v); }
  protected del(k: string) { this.map.delete(k); }
  protected keys() { return [...this.map.keys()]; }
}

export class BrowserStorage extends KVStorage {
  constructor(readonly ns = "pp.save.") { super(); }
  protected get(k: string) { try { return localStorage.getItem(this.ns + k); } catch { return null; } }
  protected set(k: string, v: string) { localStorage.setItem(this.ns + k, v); }
  protected del(k: string) { try { localStorage.removeItem(this.ns + k); } catch { /* */ } }
  protected keys() {
    const out: string[] = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(this.ns)) out.push(k.slice(this.ns.length)); } } catch { /* */ }
    return out;
  }
  usable() { try { return typeof localStorage.length === "number"; } catch { return false; } }
}

/** Puente que expone el preload de Electron (desktop/preload.cjs): archivos en la carpeta de datos del usuario. */
interface DesktopBridge { read(k: string): Promise<string | null>; write(k: string, d: string, o?: WriteOpts): Promise<void>; list(): Promise<string[]>; remove(k: string): Promise<void> }
export class DesktopStorage implements SaveStorage {
  constructor(private b: DesktopBridge) {}
  read(key: string) { return this.b.read(key); }
  // El proceso principal hace lo mismo que `KVStorage.write`: copia de la anterior, temporal, y renombrar encima
  async write(key: string, data: string, opts?: WriteOpts) { try { await this.b.write(key, data, opts); } catch (e) { throw storeFail(e); } }
  async list(prefix = "") { return (await this.b.list()).filter((k) => k.startsWith(prefix)).sort(); }
  delete(key: string) { return this.b.remove(key); }
}

/** El almacenamiento adecuado a la plataforma (escritorio si hay puente de Electron, si no el navegador). */
export function platformStorage(): SaveStorage {
  const bridge = (globalThis as unknown as { ppStorage?: DesktopBridge }).ppStorage;
  return bridge ? new DesktopStorage(bridge) : new BrowserStorage();
}
