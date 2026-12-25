// Auditoría A1 del inventario de armas (encargo 2026-12-25): genera docs/auditoria-armas.md con
// una fila por arma de assets/weapons/manifest.json (campo `weapons`): id, tipo/clase, triángulos,
// mecanismo (`action`), aprobación (`approved`), cómo recarga y familia de animación.
//
// Fuentes:
// - assets/weapons/manifest.json: catálogo (id, type, file, triangles, action, approved, clase,
//   excluded, quarantine, kit, iron).
// - src/data/anim.json: parámetros de animación por clase (reload.style, rackPart, fases). Se replica
//   la mezcla profunda de src/game/anim.ts (merge(default, classes[clase])) para obtener la recarga
//   efectiva. La clase que usa el juego es spec.type (gun.ts:961 → anim.setClass(item.spec.type);
//   anim.ts:185-187 → animParams(type)): para un bullpup con manifest.clase, el `clase` (generator.ts:627,761)
//   solo marca estadísticas, calibre, sonido y filtros (generator.ts:538-539, clase.ts:8-10), no la animación.
//   Por eso familia y recarga salen SIEMPRE de manifest.type.
//
// Método de triángulos: el manifest trae `triangles` para las 407 armas. Verificación completa: se relee
// la cabecera GLB (glTF 2.0, chunk JSON) de TODAS y se compara con el manifest; la suma es accessor.count
// de los accesores usados como índices por los primitivos, dividido entre 3 (un triángulo son 3 índices).
// Si difiere o el GLB no se puede leer, la fila marca «sin leer», la cifra del manifest no se usa y el id
// se lista en «Discrepancias» al final (no se inventa ninguna cifra).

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
// La animación en el juego usa spec.type (gun.ts:961); el `clase` del manifest no anima.
const familiaAnim = (a) => a.type;

// Verificación de triángulos de TODAS las armas: se relee la cabecera GLB (chunk JSON) de cada una.
const verificacion = [];
for (const a of armas) {
  const glb = triangulosGLB(join(RAIZ, "assets/weapons", a.file));
  verificacion.push({ id: a.id, manifest: a.triangles, glb, ok: glb !== null && a.triangles === glb });
}
const discrepancias = verificacion.filter((v) => !v.ok);
const cifraFiable = new Map(verificacion.filter((v) => v.ok).map((v) => [v.id, v.manifest]));

const filas = [...armas]
  .sort((a, b) => ((a.pack ?? "").localeCompare(b.pack ?? "") || a.id.localeCompare(b.id)))
  .map((a) => {
    const clase = familiaAnim(a);
    const tri = cifraFiable.get(a.id);
    const aprob =
      a.approved === undefined || a.approved === null ? "sin marca" : a.approved.length === 0 ? "vacía (ninguna pieza)" : `sí (${a.approved.join(", ")})`;
    const estado = a.excluded ? "excluida" : a.quarantine ? "cuarentena" : "";
    return `| ${a.id} | ${a.type}${a.clase && a.clase !== a.type ? ` (clase: ${a.clase})` : ""} | ${tri ?? "sin leer"} | ${a.action ?? "sin marca"} | ${aprob} | ${recargaDe(clase)} | ${clase} | ${estado} |`;
  });

const tipos = {};
for (const a of armas) tipos[a.type] = (tipos[a.type] ?? 0) + 1;

const md = `# Auditoría del inventario de armas (A1)

Generado por \`tools/auditoria-inventario.mjs\` (Node, sin dependencias). No editar a mano: regenerar con \`node tools/auditoria-inventario.mjs\`.

## Fuentes y método

- **Catálogo**: \`assets/weapons/manifest.json\` → campo \`weapons\`: **${armas.length} armas** con id único. Además el manifest trae \`kit\` (${datos.kit?.length ?? 0} piezas de plataforma) e \`iron\` (${datos.iron?.length ?? 0} juegos de miras de hierro): son accesorios, no armas, así que no tienen fila propia.
- **Triángulos**: el manifest trae \`triangles\` para todas las armas; se verifica contra el GLB (cabecera glTF 2.0, chunk JSON) de las **${armas.length}**: suma de \`accessor.count\` de los accesores usados como índices por los primitivos, dividido entre 3 (un triángulo = 3 índices). Si difiere o el GLB no se puede leer, la fila marca «sin leer», la cifra del manifest no se usa y el id se lista en «Discrepancias» (ninguna cifra inventada).
- **Mecanismo**: campo \`action\` del manifest (acción real del modelo; ${armas.filter((a) => a.action).length} de ${armas.length} lo traen). Si el arma no lo marca, aparece «sin marca».
- **Aprobada**: campo \`approved\` del manifest (piezas con malla aprobada). Vacío = «vacía»; si el campo no existiera, «sin marca».
- **Recarga y familia de animación**: \`src/data/anim.json\` (parámetros por clase) replicando la mezcla de \`src/game/anim.ts\`. La clase que usa el juego es **spec.type** (gun.ts:961 → \`anim.setClass(item.spec.type)\`; anim.ts:185-187 → \`animParams(type)\`), así que familia = \`type\` del manifest; su \`clase\` (generator.ts:627,761) solo marca estadísticas, calibre, sonido y filtros (generator.ts:538-539, clase.ts:8-10). Excepciones puntuales en partida (gun.ts:1258-1280): basculante en escopetas de cañones abatibles, grapa en revólveres de acción simple y cargador en escopetas con caja — no se modelan en esta tabla.
- **Estado**: \`excluded\` y \`quarantine\` del manifest, para saber si el arma sigue viva en el catálogo.

## Resumen

- Armas: **${armas.length}** · filas generadas: **${filas.length}** · con \`action\`: ${armas.filter((a) => a.action).length} · excluidas: ${armas.filter((a) => a.excluded).length} · en cuarentena: ${armas.filter((a) => a.quarantine).length}.
- Por tipo: ${Object.entries(tipos).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(" · ")}.
- Verificación de triángulos (manifest vs GLB releído, las ${armas.length}): **${verificacion.filter((v) => v.ok).length}/${armas.length} coinciden**${discrepancias.length ? `; discrepancias o no legibles: ${discrepancias.length} (ver «Discrepancias»)` : ""}.

| id | tipo/clase | triángulos | mecanismo | aprobada | cómo recarga | animación | estado |
| --- | --- | --- | --- | --- | --- | --- | --- |
${filas.join("\n")}

${discrepancias.length ? `## Discrepancias de triángulos\n\nArmas cuya cifra del manifest no se ha usado (fila marcada «sin leer»):\n\n${discrepancias.map((v) => `- ${v.id}: manifest ${v.manifest} vs GLB ${v.glb ?? "no legible"}`).join("\n")}\n` : ""}
`;

writeFileSync(SALIDA, md, "utf8");

console.log(`Escrito ${SALIDA}`);
console.log(`Filas: ${filas.length} · armas del catálogo: ${armas.length} · ${filas.length === armas.length ? "COINCIDEN" : "¡DIFERENCIA!"}`);
console.log(`Verificación de triángulos: ${verificacion.filter((v) => v.ok).length}/${armas.length} coinciden`);
for (const v of discrepancias) console.log(`  DISCREPANCIA ${v.id}: manifest ${v.manifest} vs GLB ${v.glb ?? "sin leer"}`);
if (filas.length !== armas.length) process.exitCode = 1;