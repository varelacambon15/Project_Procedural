// Flujo del taller (encargo 30i, pieza 2): elegir crea un candidato sin tocar inventario ni banco (cancelar deja
// spec y banco idénticos), deshacer global LIFO con spec y banco previos, y memorización del modelo por firma de spec.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACCESSORIES } from "../src/weapons/accessories";
import { accZones, attach, canMount, newAcc, type AccItem } from "../src/weapons/accbank";
import { UNDO_MAX, UndoStack, stageCandidate } from "../src/game/ui/workshop";
import { ModelView, specSignature } from "../src/game/ui/common";
import type { WeaponAssembler } from "../src/weapons/assembler";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
/** Un arma con boca ocupada a la que se le puede montar otro accesorio de boca distinto. */
const pick = () => Array.from({ length: 600 }, (_, s) => gen.generate(s + 11))
  .find((x) => x.muzzle && accZones(gen, x).includes("muzzle")
    && ACCESSORIES.some((a) => a.kind === "muzzle" && a.id !== x.muzzle && canMount(gen, x, { kind: "muzzle", id: a.id }).ok))!;

describe("candidato del taller (vista previa)", () => {
  it("elegir un accesorio crea un candidato sin tocar la spec ni el banco; cancelar los deja idénticos", () => {
    const w = pick(), other = ACCESSORIES.find((a) => a.kind === "muzzle" && a.id !== w.muzzle && canMount(gen, w, { kind: "muzzle", id: a.id }).ok)!;
    const bank: AccItem[] = [newAcc("muzzle", other.id, w.rarity.id)];
    const specBefore = structuredClone(w), bankBefore = structuredClone(bank);
    const r = stageCandidate(w, bank, "montar la prueba", (spec, bk) => {
      const i = bk.findIndex((x) => x.id === other.id);
      const [mine] = bk.splice(i, 1);
      const old = attach(gen, spec, mine);
      if (old) bk.push(old);
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.pending.spec.muzzle).toBe(other.id);
    expect(r.pending.bank.length).toBe(w.muzzle ? 1 : 0); // la boca anterior vuelve al banco del candidato
    expect(w.muzzle).toBe(specBefore.muzzle); // el arma real no ha cambiado
    expect(structuredClone(w)).toEqual(specBefore);
    expect(bank).toEqual(bankBefore); // el banco real tampoco
    // Cancelar = tirar el candidato: la spec y el banco siguen idénticos
    expect(structuredClone(w)).toEqual(specBefore);
    expect(structuredClone(bank)).toEqual(bankBefore);
  });

  it("si el cambio no es válido, no se crea candidato y tampoco toca nada", () => {
    const w = pick();
    const specBefore = structuredClone(w);
    const r = stageCandidate(w, [], "montar lo mismo", (spec) => { attach(gen, spec, newAcc("muzzle", w.muzzle!, w.rarity.id)); });
    expect(r).toEqual({ ok: false, error: "acc.same" });
    expect(structuredClone(w)).toEqual(specBefore);
  });
});

describe("deshacer global LIFO", () => {
  it("cambia A, cambia B, deshacer devuelve primero B y luego A, cada uno con su spec y su banco previos", () => {
    const stack = new UndoStack();
    const A0 = { name: "A0" } as WeaponSpec, B0 = { name: "B0" } as WeaponSpec;
    const banco0: AccItem[] = [];
    const banco1 = [newAcc("muzzle", "acc:brake", "comun")]; // el cambio de A desmontó una pieza al banco
    stack.push({ uid: 1, spec: A0, bank: banco0, label: "cambio A" });
    stack.push({ uid: 2, spec: B0, bank: banco1, label: "cambio B" });
    const u1 = stack.pop();
    expect(u1).toEqual({ uid: 2, spec: B0, bank: banco1, label: "cambio B" });
    const u2 = stack.pop();
    expect(u2).toEqual({ uid: 1, spec: A0, bank: banco0, label: "cambio A" });
    expect(stack.pop()).toBeNull();
    expect(stack.size).toBe(0);
  });

  it("la pila guarda como máximo 20 entradas y al desbordar suelta la más vieja", () => {
    const stack = new UndoStack();
    for (let i = 0; i <= UNDO_MAX; i++) stack.push({ uid: i, spec: { name: `s${i}` } as WeaponSpec, bank: [], label: `${i}` });
    expect(stack.size).toBe(UNDO_MAX);
    const uids: number[] = [];
    for (let u = stack.pop(); u; u = stack.pop()) uids.push(u.uid);
    expect(uids).toEqual(Array.from({ length: UNDO_MAX }, (_, k) => UNDO_MAX - k)); // la entrada 0 se perdió
  });
});

describe("memorización del modelo por firma de spec", () => {
  it("la misma spec (aunque llegue como clon nuevo) no vuelve a ensamblar; una spec distinta sí", async () => {
    const w = pick();
    let builds = 0;
    const asm = { assemble: async () => { builds++; return { group: new THREE.Object3D(), length: 0.5 }; } } as unknown as WeaponAssembler;
    const view = new ModelView(asm);
    await view.show(w);
    expect(builds).toBe(1);
    await view.show(structuredClone(w)); // ordenar, filtrar o cambiar el foco: misma firma, no reensambla
    await view.show(structuredClone(w));
    expect(builds).toBe(1);
    const mod = structuredClone(w); mod.muzzle = null; // otra spec: sí reensambla
    await view.show(mod);
    expect(builds).toBe(2);
    await view.show(mod);
    expect(builds).toBe(2);
    expect(specSignature(structuredClone(w))).toBe(specSignature(w));
    expect(specSignature(mod)).not.toBe(specSignature(w));
  });
});
