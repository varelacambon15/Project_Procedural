// Diagnóstico temporal (encargo 84): de dónde sale la segunda mira en el francotirador de la queja.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const URL_ = process.env.URL ?? "http://localhost:5199/";
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await p.goto(URL_);
await p.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await p.waitForTimeout(1500);

const info = await p.evaluate(async () => {
  const g = window.__game;
  const w = g.gen.generate(11, "sniper");
  if (w.tweaks.device?.at) w.tweaks.device = { id: "acc:bipod-fold", at: w.tweaks.device.at };
  g.gen.refresh(w);
  const be = g.gen.byId.get(w.parts[0].from);
  const { WeaponAssembler } = await import("/src/weapons/assembler.ts");
  const asm = new WeaponAssembler(g.gen, "./weapons/");
  const built = await asm.assemble(w);
  if (built.ao) await built.ao;
  const scopes = built.parts.filter((x) => x.role === "scope").map((x) => {
    let nMesh = 0, nVis = 0;
    const names = [];
    x.object.traverse((o) => {
      if (o.isMesh) { nMesh++; if (o.visible) nVis++; names.push(o.name || "(sin nombre)"); }
    });
    return { id: x.from.id, pack: x.from.pack, objectVisible: x.object.visible, nMesh, nVis, names };
  });
  const bodyScopes = (be?.parts ?? []).filter((x) => x.role === "scope");
  return {
    name: w.name, optic: w.optic, layout: w.layout,
    body: { id: w.parts[0].from, pack: be?.pack, ownSight: be?.ownSight ?? null, bodyScopes },
    scopes,
    opticOptions: g.gen.opticOptions(w),
  };
});
console.log(JSON.stringify(info, null, 1));
if (errs.length) console.log("ERRORES:\n" + errs.slice(0, 6).join("\n"));
await b.close();
