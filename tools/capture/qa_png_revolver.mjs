// QA independiente por píxeles de los PNG entregados (decodifica el PNG de disco, sin tocar el navegador).
// Reproduce las métricas del arnés: brillo medio del arma (px que se separan del fondo por >42 en suma
// de canales) y ocupación dentro del rectángulo de encuadre registrado en render.json.
import { readFile, writeFile } from "node:fs/promises";
import zlib from "node:zlib";

// Uso: node qa_png_revolver.mjs <dirCombinaciones> <render.json>   (dirCombinaciones contiene revolver.json y revolver/)
const DIR = process.argv[2] ?? "C:/Github/Misc/galeria/resultados/armas/combinaciones";
const doc = JSON.parse(await readFile(`${DIR}/revolver.json`, "utf8"));
const render = JSON.parse(await readFile(process.argv[3] ?? "render.json", "utf8"));

function decodifica(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error("no es PNG");
  let o = 8, w = 0, h = 0, depth = 0, tipo = 0, interl = 0;
  const idat = [];
  while (o < buf.length) {
    const len = buf.readUInt32BE(o), tipoTag = buf.toString("ascii", o + 4, o + 8);
    const dat = buf.subarray(o + 8, o + 8 + len);
    if (tipoTag === "IHDR") { w = dat.readUInt32BE(0); h = dat.readUInt32BE(4); depth = dat[8]; tipo = dat[9]; interl = dat[12]; }
    else if (tipoTag === "IDAT") idat.push(dat);
    else if (tipoTag === "IEND") break;
    o += 12 + len;
  }
  if (depth !== 8 || interl !== 0 || (tipo !== 6 && tipo !== 2)) throw new Error(`soporte PNG depth=${depth} tipo=${tipo} interl=${interl}`);
  const bpp = tipo === 6 ? 4 : 3;
  const crudo = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let p = 0;
  for (let y = 0; y < h; y++) {
    const f = crudo[p++];
    const fila = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const v = crudo[p + x];
      const a = x >= bpp ? fila[x - bpp] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + b;
      else if (f === 3) r = v + ((a + b) >> 1);
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      else throw new Error(`filtro ${f}`);
      fila[x] = r & 255;
    }
    p += stride;
  }
  return { w, h, bpp, data: out };
}

const filas = [];
for (const c of doc.combos) {
  const clave = `${c.base.id}__${c.seed}`;
  const h = render[clave];
  const png = await readFile(`${DIR}/revolver/${c.numero}.png`);
  const img = decodifica(png);
  const px = (x, y) => { const i = (y * img.w + x) * img.bpp; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
  const esq = [[1, 1], [img.w - 2, 1], [1, img.h - 2], [img.w - 2, img.h - 2]].map(([x, y]) => px(x, y));
  const bg = [0, 1, 2].map((k) => Math.round(esq.reduce((s, q) => s + q[k], 0) / esq.length));
  const lum = (q) => 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2];
  const r = h.qa.rect;
  const x0 = Math.max(0, Math.floor(r.x0 * img.w)), x1 = Math.min(img.w, Math.ceil(r.x1 * img.w));
  const y0 = Math.max(0, Math.floor(r.y0 * img.h)), y1 = Math.min(img.h, Math.ceil(r.y1 * img.h));
  let n = 0, arma = 0, sSum = 0, negros = 0, blancos = 0, sTodo = 0, nTodo = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const q = px(x, y); n++;
    if (q[0] <= 6 && q[1] <= 6 && q[2] <= 6) negros++;
    if (q[0] >= 250 && q[1] >= 250 && q[2] >= 250) blancos++;
    const dBg = Math.abs(q[0] - bg[0]) + Math.abs(q[1] - bg[1]) + Math.abs(q[2] - bg[2]);
    if (dBg > 42) { arma++; sSum += lum(q); }
  }
  for (let y = 0; y < img.h; y += 4) for (let x = 0; x < img.w; x += 4) { sTodo += lum(px(x, y)); nTodo++; }
  const brillo = arma ? +(sSum / arma).toFixed(1) : null;
  const ocupa = +(arma / Math.max(1, n)).toFixed(3);
  const ok = brillo > 40 && ocupa > 0.12 && negros / Math.max(1, n) < 0.9 && blancos / Math.max(1, n) < 0.6 && sTodo / nTodo > 20;
  filas.push({ numero: c.numero, tam: [img.w, img.h], brillo, ocupa, negros: +(negros / Math.max(1, n)).toFixed(3), blancos: +(blancos / Math.max(1, n)).toFixed(3), mediaFrame: +(sTodo / nTodo).toFixed(1), ok, json: { brillo: h.qa.brillo, ocupa: h.qa.ocupa }, difBrillo: Math.abs(brillo - h.qa.brillo), difOcupa: Math.abs(ocupa - h.qa.ocupa) });
}
const res = { generado: new Date().toISOString(), fuente: `${DIR}/revolver/*.png`, criterio: "brillo>40, ocupa>0.12, negros<0.90, blancos<0.60, mediaFrame>20", total: filas.length, pasan: filas.filter((f) => f.ok).length, fallan: filas.filter((f) => !f.ok).map((f) => f.numero), maxDifBrillo: Math.max(...filas.map((f) => f.difBrillo)), maxDifOcupa: Math.max(...filas.map((f) => f.difOcupa)), brilloMin: Math.min(...filas.map((f) => f.brillo)), brilloMax: Math.max(...filas.map((f) => f.brillo)), ocupaMin: Math.min(...filas.map((f) => f.ocupa)), mediaFrameMin: Math.min(...filas.map((f) => f.mediaFrame)), tams: [...new Set(filas.map((f) => f.tam.join("x")))], detalle: filas };
await writeFile(`${DIR}/revolver.qa.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ ...res, detalle: undefined }, null, 1));
