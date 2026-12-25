// Auditoría A1 del inventario de armas (encargo 2026-12-25): genera docs/auditoria-armas.md con
// una fila por arma de assets/weapons/manifest.json (campo `weapons`): id, tipo/clase, triángulos,
// mecanismo (`action`), aprobación (`approved`), cómo recarga y familia de animación.
//
// Fuentes:
// - assets/weapons/manifest.json: catálogo (id, type, file, triangles, action, approved, clase,
//   excluded, quarantine, kit, iron).
// - src/data/anim.json: parámetros de animación por clase (reload.style, rackPart, fases). Se replica
//   la mezcla profunda de src/game/anim.ts (merge(default, classes[clase])) para obtener la recarga
//   efectiva de cada clase; la clase de animación es manifest.clase si existe y si no manifest.type.
//
// Método de triángulos: el manifest trae `triangles` para las 407 armas, así que se usa ese valor.
// Verificación muestral: se relee el GLB (cabecera glTF 2.0, chunk JSON) y se suma accessor.count de
// los accesores usados como índices por los primitivos de cada malla, dividido entre 3 (un triángulo
// son 3 índices). Si un arma no trajera `triangles` en el manifest se intenta el GLB; si no se puede
// leer, se escribe «sin leer» y se anota al final (no se inventa ninguna cifra).

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = join(RAIZ, "assets/weapons/manifest.json");
const ANIM = join(RAIZ, "src/data/anim.json");
const SALIDA = join(RAIZ, "docs/auditoria-armas.md");

/** Mezcla profunda igual que merge() de src/game/anim.ts (los objetos se combinan, el resto pisa). */
function mezcla(base, sobre) {
  if (typeof sobre !== "object" || sobre === null || Array.isArray(sobre)) return sobre ?? base;
  const out = { ...base };
  for (const [k, v] of Object.entries(sobre)) out[k] = typeof v === "object" && v !== null && !Array.isArray(v) && typeof out[k] === "object" && out[k] !== null ? mezcla(out[k], v) : v;
  return out;
}

/** Triángulos de un GLB: suma de count de los accesores de índices / 3. null si no se puede leer. */
function triangulosGLB(ruta) {
  try {
    const buf = readFileSync(ruta);
    if (buf.readUInt32LE(0) !== 0x46546c67) return null; // firma "glTF"
    const largoChunk = buf.readUInt32LE(12);
    if (buf.readUInt32LE(16) !== 0x4e4f534a) return null; // chunk JSON
    const json = JSON.parse(buf.slice(20, 20 + largoChunk).toString("utf8"));
    const acc = json.accessors ?? [];
    const idx = new Set();
    for (const malla of json.meshes ?? []) for (const p of malla.primitives ?? []) if (p.indices !== undefined) idx.add(p.indices);
    let indices = 0;
    for (const i of idx) indices += acc[i]?.count ?? 0;
    return indices % 3 === 0 ? indices / 3 : null;
  } catch {
    return null;
  }
}

const datos = JSON.parse(readFileSync(MANIFEST, "utf8"));
const anim = JSON.parse(readFileSync(ANIM, "utf8"));
const armas = datos.weapons ?? [];

// Recarga efectiva por clase de animación (default mezclado con la clase, como animParams()).
const ESTILO = { mag: "cargador", shells: "cartuchos uno a uno", cylinder: "tambor", break: "basculante", gate: "grapa" };
const MONTAR = { slide: "corredera", pump: "bombeo", charging: "palanca de carga", "": "" };
function recargaDe(clase) {
  const p = mezcla(anim.default, anim.classes?.[clase]).reload ?? {};
  const estilo = ESTILO[p.style] ?? `estilo ${p.style}`;
  const montar = MONTAR[p.rackPart ?? ""] ?? p.rackPart;
  const fases = (p.phases ?? []).map((f) => f[0]).join("/");
  let texto = estilo;
  if (montar) texto += ` + montar ${montar}`;
  if (fases && fases !== "tilt/grab/out/pouch/in/rack/settle") texto += ` (fases: ${fases})`;
  return texto;
}
const familiaAnim = (a) => a.clase ?? a.type;

// Verificación muestral contra GLB: 5 ids al azar con semilla fija (reproducible), más las armas
// sin `triangles` en el manifest (ahí la lectura del GLB es obligatoria, no de muestra).
let semilla = 20261225;
const azar = () => (semilla = (semilla * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
const porId = [...armas].sort((a, b) => (a.id < b.id ? -1 : 1));
const muestra = new Set();
while (muestra.size < 5 && muestra.size < porId.length) muestra.add(porId[Math.floor(azar() * porId.length)].id);
const sinTriangles = armas.filter((a) => typeof a.triangles !== "number").map((a) => a.id);
const comprobar = new Set([...muestra, ...sinTriangles]);

const verificacion = [];
for (const id of comprobar) {
  const a = armas.find((x) => x.id === id);
  const glb = triangulosGLB(join(RAIZ, "assets/weapons", a.file));
  verificacion.push({ id, manifest: a.triangles, glb, ok: glb !== null && a.triangles === glb });
}

const esc = (t) => String(t).replaceAll("|", "\\|").replaceAll("\n", " ");
const filas = [...armas]
  .sort((a, b) => ((a.pack ?? "").localeCompare(b.pack ?? "") || a.id.localeCompare(b.id)))
  .map((a) => {
    const clase = familiaAnim(a);
    const aprob =
      a.approved === undefined || a.approved === null ? "sin marca" : a.approved.length === 0 ? "vacía (ninguna pieza)" : `sí (${a.approved.join(", ")})`;
    const estado = a.excluded ? "excluida" : a.quarantine ? "cuarentena" : "";
    return `| ${a.id} | ${a.type}${a.clase && a.clase !== a.type ? ` (clase: ${a.clase})` : ""} | ${a.triangles ?? "sin leer"} | ${a.action ?? "sin marca"} | ${aprob} | ${recargaDe(clase)} | ${clase} | ${estado} |`;
  });

const noLeidos = verificacion.filter((v) => v.glb === null).map((v) => v.id);
const tipos = {};
for (const a of armas) tipos[a.type] = (tipos[a.type] ?? 0) + 1;

const md = `# Auditoría del inventario de armas (A1)

Generado por \`tools/auditoria-inventario.mjs\` (Node, sin dependencias). No editar a mano: regenerar con \`node tools/auditoria-inventario.mjs\`.

## Fuentes y método

- **Catálogo**: \`assets/weapons/manifest.json\` → campo \`weapons\`: **${armas.length} armas** con id único. Además el manifest trae \`kit\` (${datos.kit?.length ?? 0} piezas de plataforma) e \`iron\` (${datos.iron?.length ?? 0} juegos de miras de hierro): son accesorios, no armas, así que no tienen fila propia.
- **Triángulos**: el manifest trae \`triangles\` para todas las armas y se usa ese valor. Verificación muestral: se relee el GLB (cabecera glTF 2.0, chunk JSON) y se suma \`accessor.count\` de los accesores usados como índices por los primitivos, dividido entre 3 (un triángulo = 3 índices). Si un arma no trajera \`triangles\` se intenta leer su GLB; si no se puede, aparece «sin leer» (ninguna cifra inventada).
- **Mecanismo**: campo \`action\` del manifest (acción real del modelo; ${armas.filter((a) => a.action).length} de ${armas.length} lo traen). Si el arma no lo marca, aparece «sin marca».
- **Aprobada**: campo \`approved\` del manifest (piezas con malla aprobada). Vacío = «vacía»; si el campo no existiera, «sin marca».
- **Recarga y familia de animación**: \`src/data/anim.json\` (parámetros por clase) replicando la mezcla de \`src/game/anim.ts\`: familia = \`clase\` si el manifest la marca y si no \`type\`; la recarga sale de \`reload.style\` y \`rackPart\` efectivos de esa clase.
- **Estado**: \`excluded\` y \`quarantine\` del manifest, para saber si el arma sigue viva en el catálogo.

## Resumen

- Armas: **${armas.length}** · filas generadas: **${filas.length}** · con \`action\`: ${armas.filter((a) => a.action).length} · excluidas: ${armas.filter((a) => a.excluded).length} · en cuarentena: ${armas.filter((a) => a.quarantine).length}.
- Por tipo: ${Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(" · ")}.
- Verificación de triángulos (manifest vs GLB releído): ${verificacion.filter((v) => v.ok).length}/${verificacion.length} muestras coinciden${noLeidos.length ? `; GLB no legible: ${noLeidos.join(", ")}` : ""}.

| id | tipo/clase | triángulos | mecanismo | aprobada | cómo recarga | animación | estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
${filas.join("\n")}
`;

writeFileSync(SALIDA, md, "utf8");

console.log(`Escrito ${SALIDA}`);
console.log(`Filas: ${filas.length} · armas del catálogo: ${armas.length} · ${filas.length === armas.length ? "COINCIDEN" : "¡DIFERENCIA!"}`);
console.log("Verificación de triángulos (muestras):");
for (const v of verificacion) console.log(`  ${v.id}: manifest ${v.manifest} vs GLB ${v.glb ?? "sin leer"} ${v.ok ? "OK" : "¡DIFIERE!"}`);
if (noLeidos.length) console.log(`GLB no legibles: ${noLeidos.join(", ")}`);
if (filas.length !== armas.length) process.exitCode = 1;