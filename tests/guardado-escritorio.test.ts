// Guardado en disco de la versión de escritorio: se ejecuta el proceso principal de verdad (desktop/main.cjs) con un
// Electron de mentira, contra una carpeta temporal real.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const req = createRequire(import.meta.url), Module = req("node:module") as { _load: (id: string, ...a: unknown[]) => unknown };
const dir = mkdtempSync(join(tmpdir(), "pg-guardado-")), saves = join(dir, "saves");
const ipc = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>(), on = new Map<string, (...a: unknown[]) => void>();
const calls = { quit: 0, lock: 0 };
const app = { getPath: () => dir, quit: () => { calls.quit++; }, on: (n: string, f: (...a: unknown[]) => void) => on.set(n, f), whenReady: () => ({ then() { /* sin ventana */ } }), requestSingleInstanceLock: () => { calls.lock++; return true; } };
beforeAll(() => {
  const load = Module._load;
  Module._load = (id, ...a) => id === "electron" ? { app, BrowserWindow: { getAllWindows: () => [] }, protocol: { registerSchemesAsPrivileged() { /* */ } }, net: {}, Menu: {}, ipcMain: { handle: (n: string, f: never) => ipc.set(n, f) } } : load(id, ...a);
  try { req(fileURLToPath(new URL("../desktop/main.cjs", import.meta.url))); } finally { Module._load = load; }
});
beforeEach(() => { rmSync(saves, { recursive: true, force: true }); });
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const call = (n: string, ...a: unknown[]) => ipc.get(n)!(null, ...a);
const doc = (n: number, size = 200_000) => JSON.stringify({ n, fill: "x".repeat(size) });
const n = async (k: string) => { const t = await call("save:read", k) as string | null; return t ? JSON.parse(t).n : null; };

describe("guardado en disco (escritorio)", () => {
  it("guardados simultáneos de la misma ranura no se mezclan: ninguno falla y queda el último", async () => {
    for (let k = 0; k < 6; k++) {
      const rs = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => call("save:write", "auto", doc(i, 400_000 - i * 60_000))));
      expect(rs.filter((r) => r.status === "rejected")).toHaveLength(0);
      expect(await n("auto")).toBe(5);
    }
  });
  it("leer justo después de guardar da lo recién guardado", async () => {
    await call("save:write", "auto", doc(1)); const w = call("save:write", "auto", doc(2)), r = n("auto");
    expect(await r).toBe(2); await w;
  });
  it("se conserva la copia anterior y, si la principal se daña, está disponible", async () => {
    await call("save:write", "auto", doc(1)); await call("save:write", "auto", doc(2));
    writeFileSync(join(saves, "auto.json"), doc(2).slice(0, 5000));
    expect(await n("auto.bak")).toBe(1);
    await call("save:write", "auto", doc(3)); // (la dañada no puede pisar la copia buena)
    expect(await n("auto")).toBe(3); expect([1, 2]).toContain(await n("auto.bak"));
  });
  it("corte entre escribir la temporal y renombrar: se recupera", async () => {
    mkdirSync(saves, { recursive: true }); writeFileSync(join(saves, "slot1.json.tmp"), doc(9));
    expect(await n("slot1")).toBe(9);
  });
  it("la ranura borrada no resucita desde la copia", async () => {
    await call("save:write", "slot1", doc(1)); await call("save:write", "slot1", doc(2)); await call("save:remove", "slot1");
    expect(await call("save:read", "slot1")).toBeNull(); expect(readdirSync(saves)).toEqual([]);
  });
  it("no pisa lo que ha escrito otra ventana si se le dice qué espera encontrar", async () => {
    await call("save:write", "auto", JSON.stringify({ rev: "A", n: 1 }));
    await call("save:write", "auto", JSON.stringify({ rev: "B", n: 2 }), { expect: ["A"] });
    await expect(call("save:write", "auto", JSON.stringify({ rev: "C", n: 3 }), { expect: ["A"] })).rejects.toThrow(/conflict/);
    expect(await n("auto")).toBe(2);
  });
  it("al cerrar la ventana se espera a que el guardado llegue al disco", async () => {
    const w = call("save:write", "auto", doc(7, 3_000_000)); calls.quit = 0;
    let written = false; app.quit = () => { let wait = false; on.get("will-quit")?.({ preventDefault() { wait = true; } }); if (wait) return; calls.quit++; written = existsSync(join(saves, "auto.json")) && JSON.parse(readFileSync(join(saves, "auto.json"), "utf8")).n === 7; };
    on.get("window-all-closed")!();
    await w; await new Promise((r) => setTimeout(r, 400));
    expect(calls.quit).toBe(1); expect(written).toBe(true);
  });
  it("solo se abre una copia del juego a la vez", () => { expect(calls.lock).toBe(1); });
});
