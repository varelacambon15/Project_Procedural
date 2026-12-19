// Rework puntual de MP9 (raw/kit39/MP9, id de juego x-mp9), reproducible desde el commit base.
// Uso: node tools/mp9-rework.mjs [refGit]   (refGit por defecto: ee3469e)
// Mediciones previas (2026-12-18, sobre ee3469e):
//  - Fuente raw: 5850 tris (cuerpo 3229, guardamanos_canon 1017, culata 540, empunadura 435,
//    mira 305, cargador 164, agarre 160). El GLB de juego x-mp9 traia 9255 tris en el manifest
//    y 9400 reales (receiver 4595, front 2533, stock 1040, grip 609, magazine 252,
//    front.001/agarre 226, scope 145): la subdivision AO del conversor (tope 3x/malla,
//    arista 2 cm) infla 1,4-2,5x por pieza (guardamanos 2,49x, culata 1,93x, cuerpo 1,42x).
//  - Scope de juego: resto sin parte en el manifest (145 tris, tira de 5 mm sobre el lomo
//    del receiver; caso (ii) tipo smg45/evo3/g36c, no el vaciado a 1 tri de fusil_1). La mira
//    raw SI es pieza real (punto_rojo de 305 tris con centro_lente y apertura): al regenerar
//    con build-assets vuelve a ser pieza real intercambiable; el pipeline puede re-ejecutar
//    sinmiras86 despues si se decide. tools/sinmiras86.mjs no lista x-mp9 de forma especial.
//  - Proporciones en juego: largo total 441,8 mm; receiver 59,2 mm de alto x 27,5 mm de ancho,
//    front 27,2 mm, stock 24,9 mm, grip 16,3 mm, magazine 12,4 mm. La SMG45 cerrada quedo en
//    receiver 45,5 mm / front 55,7 mm tras su slim, pero la MP9 fina es legitima: su fuente
//    va a escala real (largo 520 mm, receiver 32,4 mm de ancho) y no se engorda. Ninguna
//    medida se toca: solo decimacion con guarda de silhouette (bbox por pieza intacta).
// Hace: decimacion de la fuente por colapso de arista (punto medio o hacia el extremo
// protegido, necesario aqui porque las caras planas subdivididas caen enteras en los planos
// de la bbox) con guarda de normales
// (ningun triangulo gira mas del angulo de la pieza ni degenera) y vertices protegidos: extremos
// de la bbox de cada pieza y de cada componente conexo, planos de union de las anclas, boca y tubo
// del canon, suela del cargador, punta de empunadura, lomo superior del cuerpo/guardamanos
// (del lomo sale el socket rail del juego) y base/postes de la mira. Objetivos por pieza
// para que, tras la subdivision AO (tope 3x/malla), el GLB real quede holgado bajo 6000 tris.
// NO se mueve ninguna ancla (boca, pozo_cargador, raíl_superior, cara_culata, cara_guardamanos,
// cara_empunadura, centro_lente, raíl_inferior, raíl_frontal) ni material/nodo/pieza del contrato.
// Reescribe GLB, manifest y catalogo raw (solo la entrada de SMG45).
import { writeFileSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REF = process.argv[2] || "ee3469e";
const DIR = "raw/kit39/MP9";
const OBJETIVOS = { cuerpo: 650, guardamanos_canon: 420, culata: 150, empunadura: 120, cargador: 90, mira: 120, agarre: 60 };
// Primera pasada (18-12): con los angulos de la plantilla SMG45 el colapso se bloqueaba
// (raw 2867 tris: empunadura 358, cargador intacto). Se relajan por pieza; la silueta la
// guardan los vertices protegidos (extremos de bbox, anclas, boca, suela, lomo, lente).
const ANGULOS = { cuerpo: 85, guardamanos_canon: 100, culata: 65, empunadura: 80, cargador: 70, mira: 80, agarre: 75 };
const SLIM_FRONT_Z = 1.0; // sin adelgazamiento: las medidas de la MP9 ya son sanas (MP9 fina legitima)

// ---------- GLB minimo (sin dependencias) ----------
function parseGLB(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(Buffer.from(chunk).toString("utf8"));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  if (!json) throw new Error("GLB sin JSON");
  return { json, bin };
}
function buildGLB(json, bin) {
  const enc = Buffer.from(JSON.stringify(json), "utf8");
  const pad = (n) => (4 - (n % 4)) % 4;
  const ePad = pad(enc.length), bPad = pad(bin.length), total = 12 + 8 + enc.length + ePad + (bin.length ? 8 + bin.length + bPad : 0);
  const out = Buffer.alloc(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, enc.length + ePad, true); dv.setUint32(16, 0x4e4f534a, true);
  enc.copy(out, 20);
  for (let k = 0; k < ePad; k++) out[20 + enc.length + k] = 0x20;
  const o = 20 + enc.length + ePad;
  if (bin.length) { dv.setUint32(o, bin.length + bPad, true); dv.setUint32(o + 4, 0x004e4942, true); bin.copy(out, o + 8); }
  return out;
}
function accArr(json, bin, ai) {
  const a = json.accessors[ai], bv = json.bufferViews[a.bufferView], start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const Ctor = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : a.componentType === 5123 ? Uint16Array : Uint8Array;
  return new Ctor(bin.buffer, bin.byteOffset + start, a.count * n);
}

// ---------- lectura de la fuente original desde REF ----------
const origBuf = execFileSync("git", ["show", `${REF}:${DIR}/MP9_ensamblada.glb`], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });
const origMan = JSON.parse(execFileSync("git", ["show", `${REF}:${DIR}/manifest.json`], { cwd: ROOT }).toString());
const { json, bin } = parseGLB(origBuf);
const ANCH = origMan.anclas;
const BOCA = ANCH.boca; // eje del canon (y,z) para proteger el tubo
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function triN(verts, t) {
  const n = cross(sub(verts[t[1]], verts[t[0]]), sub(verts[t[2]], verts[t[0]]));
  const l = Math.hypot(...n);
  return l > 1e-12 ? n.map((v) => v / l) : null;
}

function pieceWorld(node) {
  const pr = json.meshes[node.mesh].primitives[0];
  const pos = accArr(json, bin, pr.attributes.POSITION);
  const t = node.translation || [0, 0, 0];
  let idx;
  if (pr.indices !== undefined) idx = Array.from(accArr(json, bin, pr.indices));
  else idx = Array.from({ length: pos.length / 3 }, (_, i) => i);
  // soldar por posicion exacta
  const map = new Map(), verts = [], remap = new Array(pos.length / 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const p = [pos[i * 3] + t[0], pos[i * 3 + 1] + t[1], pos[i * 3 + 2] + t[2]];
    const k = p.map((v) => Math.round(v * 1e6)).join(",");
    let id = map.get(k);
    if (id === undefined) { id = verts.length; map.set(k, id); verts.push(p); }
    remap[i] = id;
  }
  const tris = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const tr = [remap[idx[i]], remap[idx[i + 1]], remap[idx[i + 2]]];
    if (tr[0] !== tr[1] && tr[1] !== tr[2] && tr[0] !== tr[2]) tris.push(tr);
  }
  return { verts, tris, mat: pr.material, t };
}

// ---------- proteccion (en mundo) ----------
function protectedVerts(name, verts, tris) {
  const prot = new Set();
  const mn = [0, 1, 2].map((a) => Math.min(...verts.map((v) => v[a])));
  const mx = [0, 1, 2].map((a) => Math.max(...verts.map((v) => v[a])));
  const near = (v, a, val, tol = 0.0015) => Math.abs(v[a] - val) <= tol;
  verts.forEach((v, i) => {
    if ([0, 1, 2].some((a) => v[a] - mn[a] <= 0.0015 || mx[a] - v[a] <= 0.0015)) prot.add(i);
    if (name === "cuerpo" && (near(v, 0, ANCH.cara_culata[0]) || near(v, 0, ANCH.cara_guardamanos[0]))) prot.add(i);
    if (name === "cuerpo" && v[1] >= ANCH["raíl_superior"][1] - 0.0025) prot.add(i); // lomo superior: de el sale el socket rail del juego
    if (name === "guardamanos_canon") {
      if (near(v, 0, ANCH.cara_guardamanos[0])) prot.add(i);
      if (v[0] >= BOCA[0] - 0.02) prot.add(i); // boca del canon
      const r = Math.hypot(v[1] - BOCA[1], v[2] - BOCA[2]);
      if (r <= 0.014 && v[0] > 0.20) prot.add(i); // tubo del canon
      if (v[1] >= ANCH["raíl_frontal"][1] - 0.0025) prot.add(i); // lomo superior del guardamanos
    }
    if (name === "culata" && near(v, 0, ANCH.cara_culata[0])) prot.add(i);
    if (name === "empunadura") {
      if (near(v, 1, ANCH.cara_empunadura[1])) prot.add(i);
      if (v[1] <= mn[1] + 0.004) prot.add(i); // punta inferior
    }
    if (name === "cargador") {
      if (near(v, 1, ANCH.pozo_cargador[1])) prot.add(i);
      if (v[1] <= 0.012) prot.add(i); // suela
    }
    if (name === "mira") {
      if (near(v, 1, ANCH["raíl_superior"][1], 0.002)) prot.add(i); // base del rail
      if (v[1] >= ANCH.centro_lente[1] - 0.004) prot.add(i); // coronacion y anillo de la lente (apertura 14 mm)
      if (Math.abs(v[0] - ANCH.centro_lente[0]) <= 0.02 && Math.abs(v[1] - ANCH.centro_lente[1]) <= 0.016) prot.add(i);
    }
    if (name === "agarre") {
      if (near(v, 1, ANCH["raíl_inferior"][1], 0.002)) prot.add(i); // cara superior contra el rail inferior
      if (v[1] <= mn[1] + 0.004) prot.add(i); // punta inferior
    }
  });
  return prot;
}

// ---------- aplicar por pieza ----------
const items = [];
for (const node of json.nodes) {
  if (node.mesh === undefined) continue;
  const name = node.name, obj = OBJETIVOS[name];
  if (!obj) throw new Error(`pieza sin objetivo: ${name}`);
  const pw = pieceWorld(node);
  let verts = pw.verts;
  if (name === "guardamanos_canon") {
    const zc = (Math.min(...verts.map((v) => v[2])) + Math.max(...verts.map((v) => v[2]))) / 2;
    verts = verts.map((v) => [v[0], v[1], zc + (v[2] - zc) * SLIM_FRONT_Z]);
  }
  const antes = pw.tris.length;
  const prot = protectedVerts(name, verts, pw.tris);
  const dec = decimateGuarded(verts, pw.tris, obj, prot, ANGULOS[name] ?? 50);
  // a locales (restar traslacion del nodo)
  const pos = [], nor = [];
  for (const t of dec.tris) {
    const P = t.map((i) => [dec.verts[i][0] - pw.t[0], dec.verts[i][1] - pw.t[1], dec.verts[i][2] - pw.t[2]]);
    const n = cross(sub(P[1], P[0]), sub(P[2], P[0]));
    const l = Math.hypot(...n) || 1;
    for (const p of P) { pos.push(...p); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  }
  const mn = [0, 1, 2].map((a) => Math.min(...dec.tris.flatMap((t) => t.map((i) => dec.verts[i][a] - pw.t[a]))));
  const mx = [0, 1, 2].map((a) => Math.max(...dec.tris.flatMap((t) => t.map((i) => dec.verts[i][a] - pw.t[a]))));
  items.push({ name, mat: pw.mat, pos, nor, tris: dec.tris.length, mn, mx, antes, prot: prot.size });
  console.log(`${name}: ${antes} -> ${dec.tris.length} tris (protegidos ${prot.size})`);
}

// ---------- decimacion por colapso de arista con guarda de normales ----------
// Decimacion con guarda: la normal de referencia se toma con a y b en su sitio;
// se prueba moviendo a al punto medio y se exige que ninguna cara incidente gire de mas.
function decimateGuarded(verts0, tris0, target, protSet, maxAngleDeg) {
  const verts = verts0.map((v) => [...v]);
  // Extremos que definen la bbox (tol. 1,5 mm, como en protectedVerts): tras cada colapso
  // debe quedar al menos un vertice referenciado pegado a cada uno de los seis planos.
  const mn0 = [0, 1, 2].map((a) => Math.min(...verts0.map((v) => v[a])));
  const mx0 = [0, 1, 2].map((a) => Math.max(...verts0.map((v) => v[a])));
  let tris = tris0.map((t) => [...t]);
  const cosMax = Math.cos((maxAngleDeg * Math.PI) / 180);
  while (tris.length > target) {
    const edges = new Map();
    tris.forEach((t, ti) => {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
        const k = a < b ? `${a},${b}` : `${b},${a}`;
        if (!edges.has(k)) edges.set(k, { a: Math.min(a, b), b: Math.max(a, b), faces: [] });
        edges.get(k).faces.push(ti);
      }
    });
    const cand = [...edges.values()]
      .filter((e) => !(protSet.has(e.a) && protSet.has(e.b)) && e.faces.length <= 2)
      .sort((e1, e2) => Math.hypot(...sub(verts[e1.a], verts[e1.b])) - Math.hypot(...sub(verts[e2.a], verts[e2.b])));
    let collapsed = false;
    for (const e of cand) {
      // En piezas subdivididas casi toda la superficie plana cae en un plano de la bbox y
      // queda protegida: se permite colapsar HACIA el extremo protegido (no se mueve),
      // o al punto medio/extremo libre si ambos estan libres.
      const pa = protSet.has(e.a), pb = protSet.has(e.b);
      const opciones = pa && !pb ? [verts[e.a]]
        : pb && !pa ? [verts[e.b]]
        : [[(verts[e.a][0] + verts[e.b][0]) / 2, (verts[e.a][1] + verts[e.b][1]) / 2, (verts[e.a][2] + verts[e.b][2]) / 2], verts[e.a], verts[e.b]];
      const incident = new Set();
      tris.forEach((t, ti) => { if (t.includes(e.a) || t.includes(e.b)) incident.add(ti); });
      const savedA = verts[e.a];
      let elegido = null;
      for (const pos of opciones) {
        let ok = true;
        for (const ti of incident) {
          const t = tris[ti];
          const nOld = triN(verts, t); // verts aun sin mover
          if (t.includes(e.a) && t.includes(e.b)) continue;
          verts[e.a] = pos;
          const mapped = t.map((x) => (x === e.b ? e.a : x));
          const nn = triN(verts, mapped);
          verts[e.a] = savedA;
          if (!nOld || !nn || dot(nn, nOld) < cosMax) { ok = false; break; }
        }
        if (ok) { elegido = pos; break; }
      }
      if (!elegido) continue;
      verts[e.a] = [...elegido];
      const nuevas = tris
        .map((t) => t.map((x) => (x === e.b ? e.a : x)))
        .filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2] && triN(verts, t));
      // Guarda anti-huerfano de extremos: un vertice pegado a un plano de la bbox puede
      // perder su unica cara si esta comparte arista con el colapso, y la pieza se encoge
      // (paso 1: cuerpo -9 mm en Xmin). Se exige que cada plano siga representado.
      let huerfano = false;
      for (let a = 0; a < 3 && !huerfano; a++) {
        let hayMin = false, hayMax = false;
        for (const t of nuevas) for (const vi of t) {
          if (verts[vi][a] <= mn0[a] + 0.0015) hayMin = true;
          if (verts[vi][a] >= mx0[a] - 0.0015) hayMax = true;
          if (hayMin && hayMax) break;
        }
        if (!hayMin || !hayMax) huerfano = true;
      }
      if (huerfano) { verts[e.a] = savedA; continue; }
      tris = nuevas;
      collapsed = true;
      break;
    }
    if (!collapsed) break;
  }
  return { verts, tris };
}

// ---------- escribir GLB: mismos nodos/materiales/anclas, mallas no indexadas ----------
const chunks = [], views = [], accessors = [];
let byteOff = 0;
const pushAcc = (arr, type, comp, itemSize, minMax) => {
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const al = (4 - (byteOff % 4)) % 4;
  if (al) { chunks.push(Buffer.alloc(al)); byteOff += al; }
  views.push({ buffer: 0, byteOffset: byteOff, byteLength: buf.length });
  const acc = { bufferView: views.length - 1, componentType: comp, count: arr.length / itemSize, type };
  if (minMax) { acc.min = minMax[0]; acc.max = minMax[1]; }
  accessors.push(acc);
  chunks.push(buf); byteOff += buf.length;
  return accessors.length - 1;
};
const meshes = [], nodesOut = [], meshIndexOf = new Map();
for (const it of items) {
  const pa = pushAcc(new Float32Array(it.pos), "VEC3", 5126, 3, [it.mn, it.mx]);
  const na = pushAcc(new Float32Array(it.nor), "VEC3", 5126, 3);
  meshes.push({ name: it.name, primitives: [{ attributes: { POSITION: pa, NORMAL: na }, material: it.mat }] });
  meshIndexOf.set(it.name, meshes.length - 1);
}
for (const node of json.nodes) {
  const n = { name: node.name };
  if (node.translation) n.translation = node.translation;
  if (node.mesh !== undefined) n.mesh = meshIndexOf.get(node.name);
  nodesOut.push(n);
}
const outJson = {
  asset: { version: "2.0", generator: "mp9-rework" },
  scene: 0, scenes: [{ nodes: nodesOut.map((_, i) => i) }], nodes: nodesOut, meshes,
  materials: json.materials, accessors, bufferViews: views, buffers: [{ byteLength: byteOff }],
};
writeFileSync(path.join(ROOT, DIR, "MP9_ensamblada.glb"), buildGLB(outJson, Buffer.concat(chunks)));

// ---------- manifest raw + catalogo (solo MP9) ----------
const manPath = path.join(ROOT, DIR, "manifest.json");
const man = JSON.parse(readFileSync(manPath, "utf8"));
let total = 0;
for (const it of items) {
  const pz = man.piezas[it.name];
  if (!pz) throw new Error(`sin pieza en manifest raw: ${it.name}`);
  pz.triangulos = it.tris;
  pz.bbox_local_min = it.mn.map((v) => +v.toFixed(4));
  pz.bbox_local_max = it.mx.map((v) => +v.toFixed(4));
  total += it.tris;
}
man.triangulos_total = total;
writeFileSync(manPath, JSON.stringify(man, null, 1) + "\n");
// catalogo: parche textual de solo la entrada MP9 (sin reescribir el archivo ni tocar otras entradas)
const catPath = path.join(ROOT, "raw/kit39/catalogo.json");
const catTxt = readFileSync(catPath, "utf8");
const at = catTxt.indexOf('"nombre": "MP9"');
if (at < 0) throw new Error("MP9 fuera del catalogo kit39");
const m = catTxt.slice(at).match(/"triangulos_total":\s*\d+/);
if (!m) throw new Error("sin triangulos_total en la entrada MP9");
const idx = at + m.index;
writeFileSync(catPath, catTxt.slice(0, idx) + '"triangulos_total": ' + total + catTxt.slice(idx + m[0].length));
console.log(`total raw: ${total} tris`);
