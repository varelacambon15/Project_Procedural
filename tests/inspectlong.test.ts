import { expect, test } from "vitest";
import { checkTrack } from "../src/game/vmpose";
import { inspectionFor, trackFor } from "../src/game/vmtracks";

test.each(["sniper", "lmg"])("segunda inspección de %s con la mano de apoyo en su sitio", type => {
  const alt = inspectionFor(type, true)!;
  expect(inspectionFor(type, false)).toBe(trackFor(type, "inspect"));
  expect(alt.gun).not.toEqual(inspectionFor(type, false)?.gun);
  expect(checkTrack(alt)).toEqual([]);
  expect(alt.left?.map(k => k.v)).toEqual([{at:"rest"}, {at:"rest"}]);
  expect(alt.mag).toBeUndefined();
});
