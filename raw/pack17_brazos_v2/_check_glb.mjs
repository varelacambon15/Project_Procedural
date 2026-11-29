// Comprobacion rapida del GLB con GLTFLoader (three.js) en Node.
// Uso: node _check_glb.mjs brazo_v2_R.glb
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const ruta = path.join(dir, process.argv[2] || "brazo_v2_R.glb");
const buf = fs.readFileSync(ruta);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

new GLTFLoader().parse(
  ab,
  "",
  (gltf) => {
    const skinned = [];
    const bones = [];
    let tris = 0;
    const mats = new Set();
    gltf.scene.traverse((o) => {
      if (o.isSkinnedMesh) {
        skinned.push(o.name);
        for (const g of o.geometry.groups || []) tris += g.count / 3;
        if (!o.geometry.groups.length) tris += o.geometry.index.count / 3;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m.name);
      }
      if (o.isBone) bones.push(o.name);
    });
    const skins = gltf.parser.json.skins || [];
    console.log("ARCHIVO", path.basename(ruta));
    console.log("  SkinnedMesh:", skinned.join(", ") || "NINGUNO");
    console.log("  bones (isBone):", bones.length, "| skin joints:", skins[0] ? skins[0].joints.length : 0);
    console.log("  orden:", bones.join(","));
    console.log("  triangulos:", Math.round(tris), "| materiales:", [...mats].join(","));
    const imgs = (gltf.parser.json.images || []).length;
    const cams = (gltf.parser.json.cameras || []).length;
    const lits = (gltf.parser.json.lights || []).length;
    console.log("  imagenes:", imgs, "camaras:", cams, "luces:", lits);
    const ok = skinned.length >= 1 && bones.length === 20 && tris <= 4000 && imgs === 0;
    console.log(ok ? "  OK" : "  FALLO");
    process.exit(ok ? 0 : 1);
  },
  (e) => {
    console.error("ERROR al parsear:", e);
    process.exit(1);
  }
);
