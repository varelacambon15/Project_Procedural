#!/usr/bin/env node
// Mete en el juego un modelo de fuera (Tripo, Meshy, Blender…). Guía completa: docs/TRIPO.md
//   node tools/importar-modelo.mjs descargas/fusil.glb --id halcon --tipo rifle --nombre "HALCÓN-5"     primera vez
//   node tools/importar-modelo.mjs halcon --corte cargador=0.02,0.11,-0.01                              corregir y repetir
//   node tools/importar-modelo.mjs halcon --aprobar                                                     que salga en el botín
// Cada modelo deja su receta en raw/tripo/<id>.json (con todo lo corregido) y su hoja de revisión en raw/tripo/hojas/<id>.png.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirImagenes, leerGLB } from "./lib/glb-general.mjs";
import { NOMBRE, ROLES, importarArma, importarHumanoide, importarObjeto } from "./lib/importar.mjs";
import { LARGO } from "./lib/trocear.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), DIR = path.join(ROOT, "raw/tripo"), MAN = path.join(ROOT, "assets/weapons/manifest.json");
const TIPOS = [...Object.keys(LARGO), "humanoide", "robot", "jefe", "objeto"], fallo = (t) => { console.error("✗ " + t); process.exit(1); };
const AYUDA = `Uso: node tools/importar-modelo.mjs <archivo.glb | id> [opciones]
  --id nombre           identificador (minúsculas y guiones); solo la primera vez
  --tipo T              ${TIPOS.join(", ")}
  --nombre "TEXTO"      nombre que se ve          --era classic|modern|rustic|scifi
  --accion A            automatica, semiautomatica, cerrojo, bombeo, revolver_simple, revolver_doble
  --largo M | --alto M  medida real en metros     --triangulos N    techo de triángulos
  --alisar 0..2         quitar ondulación (1 = normal; 0 = tal cual)
  --pieza nodo=P        qué es cada malla del GLB: ${Object.keys(ROLES).join(", ")}, cortar
  --corte P=…           culata=x · guardamanos=x · cargador=x0,x1,y · empunadura=x0,x1,y · mira=x0,x1,y · corredera=x0,y (pistolas: todo lo de encima) · (P=no: no la hay)
  --recorte nodo=y      corta esa malla a ras de la altura y (miras fijas: se quedan en un taco, sin hueco)
  --mover nodo=dx[,dy[,pendiente]]   corre esa malla (cañón que asoma de más) o la endereza (cañón torcido)
  --ancho f | nodo=f    estrecha (o ensancha) el arma entera o una malla: con una foto de lado Tripo inventa el grosor
  --tubo x0,x1,y,radio  tubo que pasa por dentro de la bomba (la bomba se da con --pieza nodo=bomba y se mueve al bombear)
  --tapar M             no tapa agujeros de más de M metros de contorno (si una tapa cruza por encima de otra pieza)
  --boca R,r[,sale[,y[,x]]]  rehace la boca: radio de fuera, del ánima, lo que asoma, altura del eje y dónde empieza (en metros)
  --accesorio nodo=nombre   (con --pieza nodo=accesorio) guarda esa malla en assets/weapons/misc/acc/<nombre>.glb
  --mallas  lámina con cada malla numerada y sus medidas, para decidir los roles (no importa nada)
  --voltear boca|arriba --giro x,y,z (grados)     --madera culata,guardamanos    --pozo fusil|ak (comparte cargadores)
  --tono placa=0,4,12   material de esas mallas (objetos sin textura): negro, goma, traje, cuero, placa, placa_clara, metal, pavon,
                        coyote, oliva, naranja, laton, cobre, cristal, visor, testigo (rareza), tipo y luz (color de cada granada), o cortar. Las que no se nombran: --tono_resto (placa)
  --clase C             solo bullpup: rifle, smg, shotgun o sniper (de qué arma tiene los números)
  --movil mov_X=nodo+nodo   pieza que se mueve (robots y objetos)     --origen suelo|centro
  --helice mov_X=x,y,z,radio   hélice de tres palas que gira ahí (drones; metros desde el origen)
  --renombrar nodo=nombre   (en robots, la cabeza se llama «craneo», «ojo_…»…: así cuenta como punto débil)
  --sustituye carpeta/modelo   modelo del juego al que reemplaza (enemigos/soldado_base, equipo3d/turret…)
  --remaster x-k-…       versión nueva de un arma que ya existe: conserva su id (y su sitio en el botín y en las partidas guardadas)
  --probar  solo la hoja, sin tocar el juego      --aprobar  lo pone en juego     --retirar  lo saca del juego
  --lista   modelos importados                    --quitar opcion   borra algo de la receta (cortes, piezas, giro…)`;
const args = process.argv.slice(2); if (!args.length || args.includes("--ayuda") || args.includes("--help")) { console.log(AYUDA); process.exit(0); }
if (args.includes("--lista")) { const L = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith(".json")) : []; for (const f of L) { const r = JSON.parse(readFileSync(path.join(DIR, f), "utf8")); console.log(`${r.id.padEnd(22)} ${r.tipo.padEnd(10)} ${r.estado ?? "revision"}  ${r.nombre ?? ""}`); } if (!L.length) console.log("todavía no hay modelos importados"); process.exit(0); }
const [quien, ...resto] = args, num = (v, k) => { const n = Number(String(v).replace(",", ".")); if (!Number.isFinite(n)) fallo(`--${k} espera un número, no «${v}»`); return n; };
const corto = quien.replace(/^x-t-/, ""), esId = !/\.glb$/i.test(quien); if (/\.(fbx|obj|stl|usdz)$/i.test(quien)) fallo("solo entra GLB: en Tripo, exporta en ese formato"); if (!esId && !existsSync(quien)) fallo("no encuentro " + quien); if (esId && /\.[a-z0-9]{2,5}$/i.test(quien)) fallo("solo entra GLB, no " + path.extname(quien));
const o = {}, listas = { piezas: {}, cortes: {}, moviles: {}, nombres: {}, recortes: {}, mover: {}, accesorios: {}, tonos: {}, helices: {}, ancho: {} }, quitar = []; let probar = false, aprobar = false, retirar = false, laminas = false;
for (let i = 0; i < resto.length; i++) {
  const k = resto[i].replace(/^--/, ""), v = () => { const x = resto[++i]; if (x === undefined) fallo(`--${k} necesita un valor`); return x; }, par = () => { const x = v(), n = x.indexOf("="); if (n < 1) fallo(`--${k} se escribe nombre=valor`); return [x.slice(0, n), x.slice(n + 1)]; };
  if (!resto[i].startsWith("--")) fallo("no entiendo «" + resto[i] + "»\n" + AYUDA);
  if (k === "probar") probar = true; else if (k === "aprobar") aprobar = true; else if (k === "retirar") retirar = true; else if (k === "mallas") laminas = true; else if (k === "quitar") quitar.push(v());
  else if (["largo", "alto", "triangulos", "alisar", "colores"].includes(k)) o[k] = num(v(), k); else if (["id", "tipo", "nombre", "era", "accion", "voltear", "pozo", "origen", "sustituye", "tono_resto", "clase", "remaster"].includes(k)) o[k] = v();
  else if (k === "giro") o.giro = v().split(",").map((x) => num(x, k)); else if (k === "madera") o.madera = v().split(","); else if (k === "pieza") { const [n, p] = par(); listas.piezas[n] = p; } else if (k === "renombrar") { const [n, p] = par(); listas.nombres[n] = p; } else if (k === "movil") { const [n, p] = par(); if (!/^mov_/.test(n)) fallo("las piezas móviles se llaman mov_…"); listas.moviles[n] = p.split("+"); }
  else if (k === "tono") { const [n, p] = par(); listas.tonos[n] = p.split(","); }
  else if (k === "helice") { const [n, p] = par(), q = p.split(",").map((x) => num(x, k)); if (!/^mov_/.test(n) || q.length !== 4) fallo("--helice mov_nombre=x,y,z,radio"); listas.helices[n] = q; }
  else if (k === "ancho") { const x = v(), n = x.indexOf("="); listas.ancho[n < 0 ? "todo" : x.slice(0, n)] = num(n < 0 ? x : x.slice(n + 1), k); }
  else if (k === "tapar") o.tapar = num(v(), k);
  else if (k === "tubo") { o.tubo = v().split(",").map((x) => num(x, k)); if (o.tubo.length !== 4) fallo("--tubo x0,x1,y,radio (metros)"); }
  else if (k === "recorte") { const [n, p] = par(); listas.recortes[n] = num(p, k); }
  else if (k === "mover") { const [n, p] = par(); listas.mover[n] = p.split(",").map((x) => num(x, k)); } else if (k === "accesorio") { const [n, p] = par(); listas.accesorios[n] = p; listas.piezas[n] = "accesorio"; }
  else if (k === "boca") { const [R, r, sale = 0, y = null, x = null] = v().split(",").map((x) => num(x, k)); if (!(r > 0 && R > r)) fallo("--boca R,r[,sale[,y]]: el radio de fuera tiene que ser mayor que el del ánima"); o.boca = { R, r, sale, y, x }; }
  else if (k === "corte") { const [n, p] = par(); if (!["culata", "guardamanos", "cargador", "empunadura", "mira", "corredera"].includes(n)) fallo("no existe el corte «" + n + "»"); if (p === "no") listas.cortes[n] = null; else { const q = p.split(",").map((x) => num(x, k)); if (["culata", "guardamanos"].includes(n)) listas.cortes[n] = q[0]; else if (n === "corredera") listas.cortes[n] = { x0: q[0], y: q[1] }; else { if (q.length !== 3 || q[0] >= q[1]) fallo(`--corte ${n}=x0,x1,y (x0 menor que x1)`); listas.cortes[n] = { x0: q[0], x1: q[1], y: q[2], s0: q[0], s1: q[1] }; } } }
  else fallo(`opción desconocida --${k}\n` + AYUDA);
}
const id0 = esId ? corto : o.id ?? path.basename(quien).replace(/\.glb$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); if (!/^[a-z0-9][a-z0-9-]*$/.test(id0)) fallo("el identificador solo lleva minúsculas, números y guiones");
const fr = path.join(DIR, id0 + ".json"), fg = path.join(DIR, id0 + ".glb"); if (esId && !existsSync(fr)) fallo(`no hay ningún modelo importado que se llame «${id0}» (--lista los enseña)`); if (!esId && existsSync(fr) && !resto.length) console.log("· ya existía: se usa la receta guardada con el archivo nuevo");
const receta = existsSync(fr) ? JSON.parse(readFileSync(fr, "utf8")) : { id: id0 }; for (const q of quitar) delete receta[q]; Object.assign(receta, o, { id: id0 }); for (const [k, v] of Object.entries(listas)) if (Object.keys(v).length) receta[k] = { ...(receta[k] ?? {}), ...v }; if (!TIPOS.includes(receta.tipo)) fallo(`falta --tipo (${TIPOS.join(", ")})`);
const arma = receta.tipo in LARGO, idJuego = receta.remaster ?? "x-t-" + id0, dest = arma ? path.join(ROOT, `assets/weapons/kit39/${idJuego}.glb`) : receta.sustituye ? path.join(ROOT, "assets", receta.sustituye.replace(/\.glb$/, "") + ".glb") : null;
const guardaMan = (f) => { const m = JSON.parse(readFileSync(MAN, "utf8")); f(m); writeFileSync(MAN, JSON.stringify(m, null, 1) + "\n"); };
if (receta.remaster) { const w = JSON.parse(readFileSync(MAN, "utf8")).weapons.find((x) => x.id === receta.remaster); if (!w || w.pack !== "kit39" || !arma) fallo("--remaster espera el id de un arma de kit39 que exista"); if (w.label) receta.nombre = w.label; if (receta.largo === undefined && receta.alto === undefined) receta.largo = +(w.bounds.max[0] - w.bounds.min[0]).toFixed(4); receta.accion ??= w.action; receta.nombre ??= w.label; receta.era ??= w.era; receta.juntas ??= w.joints; /* (misma silueta y mismo largo: las juntas medidas de la vieja siguen valiendo) */ if (w.corredera) receta.con_corredera = true; if (w.excluded && w.excluded !== "retirada a mano") console.log("· estaba excluida: " + w.excluded); }
if (retirar && receta.remaster) fallo(`es una versión nueva de ${receta.remaster}: para volver a la vieja, git checkout del modelo y del manifest`);
if (retirar) { receta.estado = "retirada"; if (arma) guardaMan((m) => { const w = m.weapons.find((x) => x.id === idJuego); if (w) w.excluded = "retirada a mano"; }); else console.log("· el modelo del juego no se restaura solo: git checkout -- " + (dest ? path.relative(ROOT, dest) : "")); writeFileSync(fr, JSON.stringify(receta, null, 1) + "\n"); console.log("✓ retirado: ya no sale en el botín (las armas guardadas que lo usen siguen funcionando)"); process.exit(0); }
if (laminas) { const { mallas } = await import("./lib/mallas.mjs"), s = path.join(DIR, "hojas", id0 + "-mallas.png"); mkdirSync(path.dirname(s), { recursive: true }); await mallas(esId ? fg : quien, s, receta); console.log("✓ lámina: " + path.relative(ROOT, s)); process.exit(0); }
if (aprobar) receta.estado = "aprobada"; else if (receta.estado !== "aprobada") receta.estado = "revision";
mkdirSync(path.join(DIR, "hojas"), { recursive: true }); if (!esId && path.resolve(quien) !== fg) copyFileSync(quien, fg); if (!existsSync(fg)) fallo("falta el modelo original " + path.relative(ROOT, fg) + ": vuelve a dar el archivo .glb");
const buf = readFileSync(fg), glb = await leerGLB(buf).catch((e) => fallo(e.message)), n0 = glb.mallas.reduce((a, m) => a + m.T.length / 3, 0); console.log(`· ${path.basename(quien)}: ${(buf.length / 1e6).toFixed(1)} MB, ${glb.mallas.length} mallas, ${n0} triángulos${glb.huesos.size ? `, ${glb.huesos.size} huesos` : ""}`);
let imgs = null; { const S = new Set(glb.mallas.flatMap((m) => [m.mat.tex, m.mat.texEmis]).filter((x) => x !== null && x !== undefined)); if (S.size) try { imgs = await abrirImagenes(glb.imagenes, S); } catch (e) { console.log("· no se han podido leer las texturas (hace falta Playwright): se sigue sin color. " + e.message.split("\n")[0]); } }
if (arma && receta.alisar === undefined && n0 < 30000) receta.alisar = 0.35; // (malla ya limpia, de «smart low poly»: con poco basta)
let r; try { r = arma ? importarArma(glb, { ...receta, id: idJuego }, imgs) : receta.tipo === "humanoide" ? importarHumanoide(glb, receta, imgs) : importarObjeto(glb, receta, imgs); } catch (e) { writeFileSync(fr, JSON.stringify(receta, null, 1) + "\n"); if (process.env.DEBUG) throw e; fallo(e.message); }
writeFileSync(fr, JSON.stringify(receta, null, 1) + "\n"); const I = r.informe, hoja = path.join(DIR, "hojas", id0 + ".png");
console.log(`· triángulos ${I.triangulos[0]} → ${I.triangulos[1]}`); console.log("· piezas: " + Object.entries(I.piezas).map(([k, v]) => `${NOMBRE[k] ?? k} ${v}`).join(", "));
if (I.segmentos?.length > 1) console.log("· mallas del archivo: " + I.segmentos.map((s) => `${s.nodo} = ${NOMBRE[s.pieza] ?? s.pieza}`).join(", ")); if (I.orientacion) console.log(`· orientación: ${I.orientacion.notas.join(", ") || "ya venía bien"} (confianza ${Math.round(I.orientacion.confianza * 100)} %)`); if (I.desviacionMm) console.log(`· diferencia con el original: ${I.desviacionMm.media} mm de media, ${I.desviacionMm.p95} mm en el 95 %`);
if (r.cortes) console.log("· cortes: " + Object.entries(r.cortes).filter(([k, v]) => k !== "base" && v !== null).map(([k, v]) => `${k}=${typeof v === "number" ? v.toFixed(3) : [v.x0, v.x1, v.y].filter((x) => x !== undefined).map((x) => x.toFixed(3)).join(",")}`).join("  "));
for (const a of I.avisos) console.log("⚠ " + a); if (buf.length > 40e6) console.log("⚠ el original pesa mucho para subirlo al repositorio: súbelo solo si hace falta (la receta y el modelo final sí)");
try { const H = await import("./lib/hoja.mjs"); await H.hoja(hoja, { titulo: `${receta.nombre ?? id0} · ${receta.tipo}`, vista: r.vista, cortes: r.cortes, arma, nombres: NOMBRE }); console.log("· hoja de revisión: " + path.relative(ROOT, hoja)); } catch (e) { console.log("⚠ no se ha podido hacer la hoja de revisión: " + e.message.split("\n")[0]); }
if (probar) { console.log("✓ solo prueba: el juego no se ha tocado"); process.exit(0); }
for (const a of r.accesorios ?? []) { const n = receta.accesorios?.[a.nodo]; if (!n) { console.log(`⚠ ${a.nodo} es un accesorio sin nombre: dáselo con --accesorio ${a.nodo}=nombre`); continue; } writeFileSync(path.join(ROOT, `assets/weapons/misc/acc/${n}.glb`), a.glb); console.log(`· accesorio ${n}: ${(a.largo * 100).toFixed(1)} cm, ${a.triangulos} triángulos (falta su ficha en src/weapons/accessories.ts)`); }
if (arma) { const nueva = !JSON.parse(readFileSync(MAN, "utf8")).weapons.some((w) => w.id === idJuego); writeFileSync(dest, r.glb); guardaMan((m) => { const i = m.weapons.findIndex((w) => w.id === idJuego); if (i < 0) m.weapons.push(r.entrada); else m.weapons[i] = r.entrada; }); console.log(receta.estado === "aprobada" ? `✓ ${idJuego} está en juego` : `✓ ${idJuego} ${nueva ? "dada de alta" : "actualizada"}, sin salir en el botín hasta --aprobar. MIRA la hoja antes.`); }
else { mkdirSync(path.join(DIR, "salida"), { recursive: true }); const s = path.join(DIR, "salida", id0 + ".glb"); writeFileSync(s, r.glb); if (receta.estado !== "aprobada" || !dest) console.log(`✓ modelo listo en ${path.relative(ROOT, s)}${dest ? "; con --aprobar reemplaza a " + path.relative(ROOT, dest) : " (con --sustituye carpeta/modelo y --aprobar entra en el juego)"}`); else { if (receta.lejos) { const L = path.join(path.dirname(dest), "lejos", path.basename(dest)), q = importarObjeto(glb, { ...receta, triangulos: receta.lejos, primitivas: (receta.primitivas ?? []).filter((q) => !/luz|lente|energia/.test(q.tono ?? "luz")) }, imgs); mkdirSync(path.dirname(L), { recursive: true }); writeFileSync(L, q.glb); console.log(`✓ versión ligera: ${q.informe.triangulos[1]} triángulos en ${path.relative(ROOT, L)}`); }
  if (!existsSync(dest)) { writeFileSync(dest, r.glb); console.log("✓ en juego (modelo nuevo): " + path.relative(ROOT, dest)); process.exit(0); } const a = await leerGLB(readFileSync(dest)), mv = (g) => new Set(g.nodos.map((n) => n.name).filter((n) => /^mov_|^pelvis$/.test(n))), b = mv(await leerGLB(r.glb)), falta = [...mv(a)].filter((n) => !b.has(n) && !(receta.sin_moviles ?? []).includes(n)); /* `sin_moviles`: pivotes del modelo viejo que el nuevo no tiene a propósito */ if (falta.length) fallo(`al modelo le faltan piezas que el juego mueve: ${falta.join(", ")}. Dalas con --movil`); writeFileSync(dest, r.glb); console.log("✓ en juego: " + path.relative(ROOT, dest)); } }
