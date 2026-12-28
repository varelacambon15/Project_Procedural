// Prepara `dist/` para publicarlo como página de claude.ai: junta los recursos sueltos (~1.800) en paquetes de unos
// megas y añade a index.html un `fetch` que los sirve desde ahí. Uso: node tools/enlace.mjs <dist> <salida>
import { cpSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const [D, O] = process.argv.slice(2), TOPE = 5e6;
if (!D || !O) { console.error("uso: node tools/enlace.mjs <dist> <salida nueva>"); process.exit(1); }
const todos = []; const anda = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? anda(join(d, e.name)) : todos.push(relative(D, join(d, e.name)).replaceAll("\\", "/")); }; anda(D);
// Sueltos: la página, su código y lo que se carga con <img> o CSS (no pasa por fetch; `new Audio` se sirve aparte)
const suelto = (f) => /\.(html|js|css|webp|png)$/.test(f);
const idx = {}, packs = []; let act = [], n = 0;
const cierra = () => { if (!act.length) return; packs.push(act); act = []; n = 0; };
mkdirSync(O); let sueltos = 0;
for (const f of todos.sort()) {
  if (f.endsWith(".md") || /^bench|\/bench-|_hoja_/.test(f)) continue;
  if (suelto(f)) { if (f !== "index.html") { mkdirSync(dirname(join(O, f)), { recursive: true }); cpSync(join(D, f), join(O, f)); } sueltos++; continue; }
  const s = statSync(join(D, f)).size; if (n && n + s > TOPE) cierra(); idx[f] = [packs.length, n, s]; act.push(f); n += s;
}
cierra(); mkdirSync(join(O, "p")); packs.forEach((l, i) => writeFileSync(join(O, "p", `${i}.bin`), gzipSync(Buffer.concat(l.map((f) => readFileSync(join(D, f)))), { level: 9 })));
const guion = `<script>{
const I=${JSON.stringify(idx).replace(/</g, "\\u003c")},F=window.fetch.bind(window),B=new URL(".",document.baseURI).href,C=new Map(),T={json:"application/json",wasm:"application/wasm",ogg:"audio/ogg",glb:"model/gltf-binary"};
const trae=async(n)=>{for(let i=0;;i++){try{const r=await F(B+"p/"+n+".bin");if(!r.ok)throw new Error("paquete "+n+": "+r.status);return await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();}catch(e){if(i>=3)throw e;await new Promise(q=>setTimeout(q,600*(i+1)));}}};
const pack=(n)=>{let p=C.get(n);if(p){C.delete(n);C.set(n,p);return p;}p=trae(n);p.catch(()=>C.delete(n));C.set(n,p);if(C.size>24)C.delete(C.keys().next().value);return p;};
window.fetch=(q,o)=>{let u;try{u=new URL(typeof q==="string"?q:q.url??String(q),document.baseURI).href.split(/[?#]/)[0];}catch{return F(q,o);}const k=u.startsWith(B)?decodeURIComponent(u.slice(B.length)):"",e=I[k];if(!e)return F(q,o);return pack(e[0]).then(b=>new Response(b.slice(e[1],e[1]+e[2]),{status:200,headers:{"content-type":T[k.split(".").pop()]??"application/octet-stream","content-length":String(e[2])}}));};
const A=window.Audio;window.Audio=function(s){const e=s&&I[String(s).replace(/^\\.\\//,"")];if(!e)return s===undefined?new A():new A(s);const a=new A(),play=a.play.bind(a),listo=window.fetch(s).then(r=>r.blob()).then(b=>{a.src=URL.createObjectURL(b);});let quiere=0;a.play=()=>{const n=++quiere;return listo.then(()=>n===quiere?play():undefined);};const pausa=a.pause.bind(a);a.pause=()=>{quiere++;pausa();};return a;};window.Audio.prototype=A.prototype;
}</script>`;
const html = readFileSync(join(D, "index.html"), "utf8").replace(/<title>[^<]*<\/title>/, (t) => `${t}\n  <meta name="claude:search" content="Proving Grounds, un shooter en primera persona con armas generadas al azar que se juega en el navegador. Hall, campo de tiro, campaña por niveles y oleadas, con notas de prueba dentro del juego.">\n  ${guion}`);
writeFileSync(join(O, "index.html"), html);
console.log(`${sueltos} sueltos, ${Object.keys(idx).length} en ${packs.length} paquetes, index ${(html.length / 1024).toFixed(0)} KB`);
