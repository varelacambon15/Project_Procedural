// Vuelco de cajas del GLB humanoide 16-12: por nodo con malla, su caja en coordenadas del GLB (+X al frente),
// candidatas a peana (anchas y planas a nivel de suelo), hilos (piezas muy alargadas) y ángulo hombro→mano.
// Uso: node tools/audit/glb-bbox-16-12.mjs [nombre.glb ...]  (por defecto, los 9 humanoides)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, "..", "..", "assets", "enemigos");
const names = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const HUMAN = ["soldado_base", "soldado_comandante", "soldado_francotirador", "soldado_pesado", "humanoide_asesino", "humanoide_berserker", "humanoide_granadero", "humanoide_incinerador", "humanoide_invocador"];
for (const stem of names.length ? names.map((n) => n.replace(/\.glb$/, "")) : HUMAN) {
  const buf = fs.readFileSync(path.join(dir, stem + ".glb"));
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
  const binOff = 20 + jsonLen + 8;
  const bin = buf.slice(binOff, buf.length);
  const accBox = (i) => {
    const a = json.accessors[i];
    return a && a.min && a.max ? { min: a.min, max: a.max } : null;
  };
  // transformaciones: T*R*S (GLTF: rotation cuaternión [x,y,z,w])
  const qmul = (q, v) => { // rotar v por q
    const [x, y, z, w] = q;
    const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
    return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
  };
  const xform = (n, p) => {
    let v = [...p];
    if (n.scale) v = v.map((c, i) => c * n.scale[i]);
    if (n.rotation) v = qmul(n.rotation, v);
    if (n.translation) v = v.map((c, i) => c + n.translation[i]);
    return v;
  };
  const out = [];
  const walk = (i, mtx) => {
    const n = json.nodes[i];
    const chain = (mtx || []).concat([n]);
    if (n.mesh !== undefined) {
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const pr of json.meshes[n.mesh].primitives || []) {
        const b = accBox(pr.attributes.POSITION);
        if (!b) continue;
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) for (let e = 0; e < 2; e++) {
          const p = [a ? b.max[0] : b.min[0], c ? b.max[1] : b.min[1], e ? b.max[2] : b.min[2]];
          let v = [...p];
          for (const nn of chain) v = xform(nn, v);
          v.forEach((q, k) => { if (q < mn[k]) mn[k] = q; if (q > mx[k]) mx[k] = q; });
        }
      }
      const sz = mx.map((v, k) => v - mn[k]);
      const mat = json.meshes[n.mesh].primitives[0]?.material !== undefined ? json.materials[json.meshes[n.mesh].primitives[0].material]?.name : "";
      out.push({ name: n.name || "(anon)", mat, mn, mx, sz });
    }
    for (const c of n.children || []) walk(c, chain);
  };
  const sceneNodes = json.scenes?.[json.scene ?? 0]?.nodes;
  const roots = new Set(sceneNodes ?? json.nodes.filter((n) => !json.nodes.some((m) => (m.children || []).includes(json.nodes.indexOf(n)))).map((n) => json.nodes.indexOf(n)));
  const hasParent = new Set();
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => hasParent.add(c)));
  for (let i = 0; i < json.nodes.length; i++) if (sceneNodes ? roots.has(i) : !hasParent.has(i)) walk(i, []);
  console.log("### " + stem);
  for (const o of out) console.log(`  ${o.name} [${o.mat}] box y=[${o.mn[1].toFixed(3)},${o.mx[1].toFixed(3)}] x=[${o.mn[0].toFixed(3)},${o.mx[0].toFixed(3)}] z=[${o.mn[2].toFixed(3)},${o.mx[2].toFixed(3)}] size=${o.sz.map((s) => s.toFixed(3)).join("x")}`);
  const flat = out.filter((o) => o.mx[1] < 0.25 && o.sz[0] > 0.25 && o.sz[2] > 0.25 && o.sz[1] < 0.15);
  if (flat.length) console.log("  >> PEANA?: " + flat.map((o) => o.name).join(", "));
  const hilo = out.filter((o) => { const s = [...o.sz].sort((a, b) => a - b); return s[0] < 0.035 && s[1] < 0.05 && s[2] > 0.25; });
  if (hilo.length) console.log("  >> HILO?: " + hilo.map((o) => `${o.name}(${o.sz.map((s) => s.toFixed(2)).join("x")} y${o.mn[1].toFixed(2)}-${o.mx[1].toFixed(2)} z${o.mn[2].toFixed(2)}${o.mn[0] < 0.1 && o.mx[0] > -0.1 ? " cadera" : ""})`).join(", "));
  // ángulo del brazo respecto a la vertical: hombro (pivot mov_brazo) → extremo del antebrazo (mano)
  for (const s of ["der", "izq"]) {
    const sh = out.find((o) => o.name === "mov_brazo_" + s), fa = out.find((o) => o.name === "mov_antebrazo_" + s);
    if (!sh || !fa) continue;
    // hombro = centro superior de la caja del brazo; mano = extremo inferior del antebrazo (lado externo = |z| mayor)
    const shP = [(sh.mn[0] + sh.mx[0]) / 2, sh.mx[1], (sh.mn[2] + sh.mx[2]) / 2];
    const sideZ = s === "der" ? fa.mx[2] : fa.mn[2];
    const hand = [(fa.mn[0] + fa.mx[0]) / 2, fa.mn[1], sideZ];
    const d = [hand[0] - shP[0], hand[1] - shP[1], hand[2] - shP[2]];
    const ang = Math.atan2(Math.abs(d[2]), -d[1]) * 180 / Math.PI;
    console.log(`  ARM-${s}: hombro=(${shP.map((v) => v.toFixed(2))}) mano=(${hand.map((v) => v.toFixed(2))}) vector=(${d.map((v) => v.toFixed(2))}) apertura=${ang.toFixed(1)}° desde vertical`);
  }
}
