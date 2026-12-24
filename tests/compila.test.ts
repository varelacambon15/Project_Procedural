import { describe, expect, it } from "vitest";
import { compilaSegura } from "../src/game/compila";
describe("24/12: compilar shaders en segundo plano siempre termina", () => {
  const con = (m: Record<string, { isReady(): boolean } | undefined>) => ({ compile: () => new Set(Object.keys(m)), properties: { get: (k: unknown) => ({ currentProgram: m[k as string] }) } });
  it("un material liberado a mitad no la deja colgada", async () => { const m: Record<string, { isReady(): boolean } | undefined> = { a: { isReady: () => false }, b: { isReady: () => true } }; setTimeout(() => { m.a = undefined; }, 30); await compilaSegura(con(m) as never, {} as never, {} as never, null, 2000); expect(m.a).toBeUndefined(); });
  it("espera a los que tardan y tiene tope", async () => { let ok = false; setTimeout(() => { ok = true; }, 40); await compilaSegura(con({ a: { isReady: () => ok } }) as never, {} as never, {} as never); expect(ok).toBe(true); const t = Date.now(); await compilaSegura(con({ a: { isReady: () => false } }) as never, {} as never, {} as never, null, 60); expect(Date.now() - t).toBeLessThan(500); });
});
