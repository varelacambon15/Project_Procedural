// Hoja de revisión de un modelo importado: el original y el resultado por los dos lados, las piezas en color y separadas, y la
// silueta con regla en metros (la que se usa para dar los cortes a mano).
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), TONO = { receiver: "#9aa0a8", stock: "#d58a3a", front: "#4c93d9", grip: "#58b566", magazine: "#dc5050", scope: "#a866d0" };
const HTML = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#20242b;font:15px sans-serif;color:#e8ebf0}#g{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px}figure{margin:0;background:#2b3038}figcaption{padding:5px 9px}canvas{display:block}</style><h3 id="t" style="margin:8px 12px 2px"></h3><div id="g"></div><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><script type="module">
import * as THREE from "three";
window.dibuja = (d) => {
  document.getElementById("t").textContent = d.titulo; const W = 780, H = d.alto ?? 380, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace;
  const dec = (s) => new Float32Array(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer), geo = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(dec(p.P), 3)); if (p.N) g.setAttribute("normal", new THREE.BufferAttribute(dec(p.N), 3)); else g.computeVertexNormals(); if (p.C) g.setAttribute("color", new THREE.BufferAttribute(dec(p.C), 3)); return g; };
  const ref = { g: geo(d.ref) }, ps = d.piezas.map((p) => ({ ...p, g: geo(p) }));
  const cel = (txt, monta, az, el, opc = {}) => {
    const s = new THREE.Scene(); s.background = new THREE.Color("#3a4049"); s.add(new THREE.HemisphereLight("#ffffff", "#59606c", 1.5)); const l = new THREE.DirectionalLight("#fff4e4", 2.6); s.add(l); const l2 = new THREE.DirectionalLight("#9fc0ff", 1.1); s.add(l2); const G = new THREE.Group(); s.add(G); monta(G);
    const b = new THREE.Box3().setFromObject(G), c = b.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.001, 50); cam.position.copy(c).addScaledVector(dir, 10); cam.lookAt(c); cam.updateMatrixWorld(); l.position.copy(cam.position).add(new THREE.Vector3(2, 9, 0)); l2.position.copy(c).add(new THREE.Vector3(-6, 2, -dir.z * 6));
    const q = [], inv = cam.matrixWorldInverse; for (let i = 0; i < 8; i++) q.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(inv)); const hx = Math.max(...q.map((v) => Math.abs(v.x))) * 1.06, hy = Math.max(...q.map((v) => Math.abs(v.y))) * 1.1, k = Math.max(hx / (W / 2), hy / (H / 2)); cam.left = -k * W / 2; cam.right = k * W / 2; cam.top = k * H / 2; cam.bottom = -k * H / 2; cam.updateProjectionMatrix(); r.render(s, cam);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"); x.drawImage(r.domElement, 0, 0); if (opc.regla) opc.regla(x, (X, Y) => { const v = new THREE.Vector3(X, Y, 0).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; }, b); const f = document.createElement("figure"); f.append(cv); const t = document.createElement("figcaption"); t.innerHTML = txt; f.append(t); document.getElementById("g").append(f);
  };
  const gris = () => new THREE.MeshStandardMaterial({ color: "#8d939c", roughness: 0.55, metalness: 0.25 }), pon = (G, g, m, o) => { const q = new THREE.Mesh(g, m); if (o) q.position.set(...o); G.add(q); };
  const acab = (G) => { for (const p of ps) pon(G, p.g, new THREE.MeshStandardMaterial({ color: p.C && !d.arma ? "#ffffff" : "#8d939c", vertexColors: !!p.C, roughness: 0.55, metalness: 0.25 })); }, color = (G, e = 0) => { for (const p of ps) pon(G, p.g, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6, metalness: 0.1 }), e ? p.sep.map((v) => v * e) : null); };
  const [A, E] = d.arma ? [0, 0.05] : [Math.PI / 2 - 0.6, 0.2];
  cel("Original", (G) => pon(G, ref.g, d.ref.C ? new THREE.MeshStandardMaterial({ color: "#ffffff", vertexColors: true, roughness: 0.55, metalness: 0.25 }) : gris()), A, E); cel("Resultado (" + d.tris + " triángulos)", acab, A, E);
  if (d.arma) { cel("Resultado, tres cuartos por delante", acab, 0.75, 0.3); cel("Resultado, por el otro lado y desde atrás", acab, Math.PI + 0.55, 0.25); }
  else { cel("Resultado, por detrás", acab, A + Math.PI, E); cel("Resultado, de perfil", acab, 0, 0.05); }
  cel(d.leyenda, (G) => color(G, 1), d.arma ? 0.15 : A, 0.12);
  cel(d.arma ? "Regla en metros (para los cortes a mano)" : "Piezas montadas", (G) => color(G), d.arma ? 0 : A, d.arma ? 0 : E, { regla: d.arma ? (x, P, b) => { x.font = "11px sans-serif"; x.lineWidth = 1; for (let v = Math.ceil(b.min.x / d.paso) * d.paso; v <= b.max.x; v += d.paso) { const [a, y0] = P(v, b.min.y), y1 = P(v, b.max.y)[1]; x.strokeStyle = "rgba(255,255,255,.22)"; x.beginPath(); x.moveTo(a, y0 + 8); x.lineTo(a, y1 - 8); x.stroke(); x.fillStyle = "#fff"; x.fillText(v.toFixed(2).replace("-0.00", "0.00"), a - 11, H - 4); } for (let v = Math.ceil(b.min.y / d.paso) * d.paso; v <= b.max.y; v += d.paso) { const y = P(0, v)[1]; x.strokeStyle = "rgba(255,255,255,.22)"; x.beginPath(); x.moveTo(26, y); x.lineTo(W, y); x.stroke(); x.fillText(v.toFixed(2).replace("-0.00", "0.00"), 1, y + 4); }
    x.lineWidth = 2; const L = (c, a) => { x.strokeStyle = c; x.beginPath(); a.forEach((p, i) => (i ? x.lineTo(...P(...p)) : x.moveTo(...P(...p)))); x.stroke(); }, c = d.cortes, lo = b.min.y, hi = b.max.y; if (c.culata != null) L("#ff9d2e", [[c.culata, lo], [c.culata, hi]]); if (c.guardamanos != null) L("#39a0ff", [[c.guardamanos, lo], [c.guardamanos, hi]]); for (const [q, col, y] of [[c.empunadura, "#3fe05c", lo], [c.cargador, "#ff4545", lo], [c.mira, "#d07bff", hi]]) if (q) L(col, [[q.x0, y], [q.x0, q.y], [q.x1, q.y], [q.x1, y]]); } : null });
  r.dispose(); return true;
};
window.listo = true;
</script>`;
const b64 = (a) => { const f = Float32Array.from(a); return Buffer.from(f.buffer).toString("base64"); };
/** `v` = { referencia, piezas: [{ role, P, N, C? | col? }] } */
export async function hoja(archivo, { titulo, vista, cortes = null, arma = true, nombres = {} }) {
  const srv = createServer(async (q, s) => { try { if (q.url === "/") { s.setHeader("content-type", "text/html"); s.end(HTML); return; } const f = path.join(ROOT, decodeURIComponent(q.url)); if (!f.startsWith(path.join(ROOT, "node_modules/three"))) throw 0; s.setHeader("content-type", "text/javascript"); s.end(await readFile(f)); } catch { s.statusCode = 404; s.end(); } }); await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1590, height: 1300 } }); p.on("pageerror", (e) => console.error("[hoja]", e.message)); await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction(() => window.listo);
    const C = (P) => { const c = [0, 0, 0]; for (let i = 0; i < P.length; i++) c[i % 3] += P[i]; return c.map((x) => x / (P.length / 3 || 1)); }, todo = C(vista.piezas.flatMap((q) => q.P)), PAL = ["#9aa0a8", "#d58a3a", "#4c93d9", "#58b566", "#dc5050", "#a866d0", "#d9c04c", "#4cc7c0", "#e07bb0", "#7f8fe0", "#b0c060"], piezas = vista.piezas.map((q, i) => { const c = C(q.P); return { P: b64(q.P), N: b64(q.N), C: q.C ? b64(q.C) : q.col ? b64(q.col) : null, color: TONO[q.role] ?? PAL[i % PAL.length], sep: c.map((x, k) => (x - todo[k]) * (arma ? (k === 2 ? 0 : 0.45) : 0.5)) }; });
    let ref = vista.referencia, rc = vista.refCol ?? null; if (ref.length > 9 * 600000) { const n = Math.ceil(ref.length / 9 / 600000); ref = ref.filter((_, i) => Math.floor(i / 9) % n === 0); rc = rc?.filter((_, i) => i % n === 0); } const L = Math.max(...ref.filter((_, i) => i % 3 === 0 && i % 90 === 0)) * 2;
    await p.evaluate((d) => window.dibuja(d), { titulo, arma, cortes, paso: L > 0.6 ? 0.05 : 0.02, tris: vista.piezas.reduce((a, q) => a + q.P.length / 9, 0), ref: { P: b64(ref), C: rc ? b64(rc.flatMap((c) => [...c, ...c, ...c])) : null }, piezas, leyenda: vista.piezas.map((q, i) => `<b style="color:${piezas[i].color}">■</b> ${nombres[q.role] ?? q.role} ${q.P.length / 9}`).join(" &nbsp; ") });
    await p.screenshot({ path: archivo, fullPage: true });
  } finally { await b.close(); srv.close(); }
}
