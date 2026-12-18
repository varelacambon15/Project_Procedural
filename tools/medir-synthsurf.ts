import { STEP_TABLE, STEP_IDS, renderStep, peakOf, audibleDur, shaftHum, shaftHeartbeat, renderBeat, renderHum } from "../src/game/synthsurf";
const r3 = (v: number) => Math.round(v * 1000) / 1000;
for (const id of STEP_IDS) {
  const r = (STEP_TABLE as any)[id]; let d0 = 9, d1 = 0, p = 0, dl = 0, pl = 0;
  for (const f of ["L", "R"] as const) for (let s = 0; s < 12; s++) { const x = renderStep(r, f, { step: s }); d0 = Math.min(d0, audibleDur(x)); d1 = Math.max(d1, audibleDur(x)); p = Math.max(p, peakOf(x)); const l = renderStep(r, f, { step: s, landing: true }); dl = Math.max(dl, audibleDur(l)); pl = Math.max(pl, peakOf(l)); }
  console.log(["STEP", id, r.sample, r.band.join("-"), r3(d0), r3(d1), r3(p), r3(dl), r3(pl)].join("|"));
}
for (const c of [0, 25, 50, 75, 90, 95, 99, 100]) { const h = shaftHum(c), b = shaftHeartbeat(c); const bx = b ? renderBeat(b) : null;
  console.log(["SHAFT", c, r3(h.freq), r3(h.gain), Math.round(h.cutoff), r3(h.detuneCents), r3(peakOf(renderHum(h, 0.5))), b ? r3(b.bpm) : "-", b ? r3(b.freq) : "-", bx ? r3(audibleDur(bx)) : "-", bx ? r3(peakOf(bx)) : "-"].join("|")); }
