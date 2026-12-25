import { expect, test } from "vitest";
import { inspectionFor, trackFor } from "../src/game/vmtracks";
for (const type of ["pistol", "rifle", "shotgun", "smg"]) {
  test(type + " tiene dos inspecciones que vuelven al reposo", () => {
    const a = inspectionFor(type, false)!, b = inspectionFor(type, true)!;
    expect(a).toBe(trackFor(type, "inspect"));
    expect(b.gun).not.toEqual(a.gun);
    for (const tr of [a, b]) {
      const keys = tr.gun!;
      expect(keys[0].v).toEqual([0, 0, 0, 0, 0, 0]);
      expect(keys[keys.length - 1].v).toEqual(keys[0].v);
      expect(keys.every((k, i) => !i || k.t > keys[i-1].t)).toBe(true);
    }
  });
}
test("sin variante se conserva la pista propia", () => {
  expect(inspectionFor("bullpup", true)).toBe(trackFor("bullpup", "inspect"));
});
