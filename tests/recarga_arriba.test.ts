// Ametralladoras con el cargador encima (caja superior o plato): el nuevo baja desde arriba, no atraviesa el arma.
import { describe, expect, it } from "vitest";
import { checkTrack } from "../src/game/vmpose";
import { topMag, topMagEmpty } from "../src/game/vmtracks";

describe("recarga con el cargador encima", () => {
  it.each([["a medias", topMag], ["en vacío", topMagEmpty]])("%s: pista válida, el cargador va siempre en la mano y entra por arriba", (_n, tr) => {
    expect(checkTrack(tr)).toEqual([]);
    const cerca = tr.left!.filter((k) => k.v.at === "magwell" && (k.v.offW?.[1] ?? 0) !== 0);
    expect(cerca).toHaveLength(2); expect(cerca[0].v.offW![1]).toBeGreaterThan(cerca[1].v.offW![1]); expect(cerca[1].v.offW![1]).toBeGreaterThan(0);
    expect(tr.mag!.filter((k) => k.v.mode === "hand")).toHaveLength(2); // (sale en la mano y vuelve en la mano: no se suelta solo)
  });
});
