// HUD de combate: comprueba la estructura mínima del marcado y los estilos (vida segmentada,
// munición con icono, equipo con contador y tecla, objetivo en una línea).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/game/game.css"), "utf8");
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
describe("HUD de combate", () => {
  it("vida y escudo en barras segmentadas con cifra", () => {
    expect(html).toContain('id="phealth"');
    expect(html).toContain('class="ptrack hp"');
    expect(html).toContain('id="pshield"');
    expect(html).toContain('id="phpnum"');
    expect(css).toMatch(/#phealth \.ptrack::after/);
    expect(css).toContain("repeating-linear-gradient");
  });
  it("munición con icono del arma y sin la línea wtype", () => {
    expect(html).toContain('id="wicon"');
    expect(html).toContain('id="ammo"');
    expect(html).not.toContain('id="wtype"');
    expect(main).toContain("WEAPON_ICONS");
    expect(main).not.toContain('$("wtype")');
  });
  it("equipo como iconos con contador y tecla", () => {
    expect(html).toContain('id="eqdock"');
    expect(main).toContain("eqIcon(");
    expect(main).toContain("eqcount");
    expect(main).toContain("eqkey");
    expect(main).toContain("eqKey(");
  });
  it("objetivo y estado del modo en una línea arriba", () => {
    expect(html).toContain('id="cpobj"');
    expect(html).toContain('id="modestatus"');
    expect(css).toMatch(/#cpobj \{[^}]*display: flex/);
    expect(css).toMatch(/#modestatus \{[^}]*left: 50%/);
  });
  it("minirradar circular arriba a la derecha con regla de brújula", () => {
    expect(html).toContain('id="radarhud"');
    expect(css).toMatch(/#radarhud \.rdisc \{[^}]*border-radius: 50%/);
    expect(css).toMatch(/#radarhud \.rtape/);
    expect(main).toContain("radarHud(");
    expect(css).toMatch(/body\.touch #radarhud \{ display: none/);
  });
  it("dígitos de munición: blanco en normal, ámbar todos a la vez en baja (sin acento por posición)", () => {
    expect(main).not.toContain('class="ld"'); /* el último dígito ya no se envuelve: el cargador es texto continuo */
    expect(main).toMatch(/ammo\.innerHTML[^;]*\$\{cur\}<small> \/ \$\{cap\}<\/small>/); /* se pinta la cifra directa, sin span intermedio */
    expect(css).not.toMatch(/\.ld\b/); /* y no queda ninguna regla que le dé color propio */
    expect(css).not.toMatch(/#ammo[^{]*:last-child|#ammo[^{]*:first-child|#ammo[^{]*nth-child/); /* ni reglas por posición */
    expect(css).toMatch(/#ammo \{[^}]*color: #d7f6f8/); /* munición normal: blanco del HUD */
    expect(css).toMatch(/#ammo\.low \{ color: var\(--hud-crit\);/); /* munición baja: ámbar el contador entero a la vez */
    expect(css).not.toMatch(/#ammo[^{]*\{[^}]*animation/); /* sin parpadeo */
    expect(css).toMatch(/#ammo small \{[^}]*color: var\(--dim\)/); /* la reserva conserva su color diferenciado */
    expect(main).toMatch(/lowAmmo[^;]*cargador \* 0\.25/); /* umbral intacto: decide el estado, no la posición */
    expect(main).toMatch(/classList\.toggle\("low", lowAmmo\)/); /* estado low conservado */
    expect(css).toMatch(/#phealth #phpnum \{[^}]*color-mix[^}]*text-shadow[^}]*\}/); /* cifra de vida: clareada + halo (sin cambios) */
    expect(css).not.toMatch(/#phealth #phpnum \{[^}]*background/); /* sin fondo opaco */
    expect(css).toMatch(/#eqdock \{[^}]*left: 50%/); /* equipo centrado abajo (sin cambios) */
  });
  it("nivel del arma: etiqueta junto al icono con el dato real (spec.level)", () => {
    expect(html).toContain('<div class="wmain"><span id="wlvl"></span><div id="wicon">'); /* va dentro del bloque, junto al icono */
    expect(main).toMatch(/\$\("wlvl"\)\.textContent = s\?\.level \? `\$\{t\("pg\.lv"\)\} \$\{s\.level\}` : ""/); /* cifra = spec.level real, etiqueta i18n existente, sin inventar */
    expect(css).toMatch(/#wlvl:empty \{ display: none; \}/); /* sin arma no deja hueco */
    expect(css).toMatch(/#wlvl \{[^}]*color: var\(--dim\)/); /* neutro: el ámbar es solo para avisos */
    expect(css).toMatch(/#wlvl \{[^}]*font-variant-numeric: tabular-nums/); /* cifras alineadas como el resto */
    expect(css).not.toMatch(/#wlvl[^{]*\{[^}]*animation/); /* sin parpadeo */
  });
  it("créditos: cifra tabular con marco fino y moneda propia del mismo color", () => {
    expect(html).toContain('<div class="wmeta"><span id="crhud"><svg class="crcoin"'); /* sigue en su sitio: dentro de .wmeta */
    expect(html).toContain('<b id="crnum">0</b><small data-i18n="unit.cr">'); /* cifra en #crnum, unidad i18n existente */
    expect(main).toMatch(/num\.textContent = String\(crHud\)/); /* la cifra es inv.credits exacto */
    expect(main).toMatch(/crHud = inv\.credits/);
    expect(main).not.toMatch(/\$\("crhud"\)\.textContent/); /* ya no se pisa el span: el icono sobrevive al refresco */
    expect(css).toMatch(/#crhud \{[^}]*font-variant-numeric: tabular-nums/);
    expect(css).toMatch(/#crhud \{[^}]*border: var\(--hud-hair\) solid/); /* marco fino, no caja gruesa */
    expect(css).toMatch(/#crhud \.crcoin \{[^}]*stroke: currentColor/); /* icono y cifra, mismo color */
    expect(css).toMatch(/#crhud\.gain \{ animation: crgain \.36s ease-out/); /* refuerzo de un ciclo al ganar */
    expect(css).toMatch(/body\.reduce-flash #crhud\.gain \{ animation: none/); /* respeta reducir parpadeo */
    expect(css).not.toMatch(/#crhud[^{]*\{[^}]*infinite/); /* nada en bucle: sin alternancia rápida */
    expect(main).toMatch(/performance\.now\(\) - crGainT > 900/); /* como mucho ~1 pulso por segundo */
  });
  it("súper: anillo con la carga real, variante por clase y sin parpadeo", () => {
    expect(html).toContain('<div id="superhud" class="sp-v1"'); /* id conservado y v1 activa por defecto */
    expect(html).toContain('class="sp-strip"'); /* la variante v2 vive en el mismo marcado */
    const fill = html.match(/class="sp-fill" cx="\d+" cy="\d+" r="(\d+)" stroke-dasharray="([\d.]+)"/);
    expect(fill).not.toBeNull();
    if (fill) expect(Math.abs(+fill[2] - 2 * Math.PI * +fill[1])).toBeLessThan(0.02); /* el trazo sí corresponde con el radio */
    expect(main).toMatch(/const SP_RING_C = 2 \* Math\.PI \* 31/);
    expect(main).toMatch(/SP_RING_C \* \(1 - frac\)/);
    expect(main).toMatch(/left > 0 \? left \/ \(sfx\.activeTotal \|\| 1\) : meter\.charge/); /* relleno = carga real */
    expect(main).toMatch(/el\.classList\.toggle\("ready", left <= 0 && meter\.ready\)/); /* el estado no pisa la clase de variante */
    expect(main).not.toMatch(/el\.className = left > 0 \? "on"/);
    expect(main).toMatch(/SUPER_GLYPH\[inv\.superId\]/); /* el icono es el glifo del módulo, no uno inventado */
    expect(css).toMatch(/#superhud \.sp-fill \{[^}]*stroke: currentColor/); /* anillo, glifo y cifra, un solo color */
    expect(css).toMatch(/#superhud\.ready, #superhud\.on \{[^}]*color: var\(--hud-accent\)/); /* lleno = encendido fijo */
    expect(css).toMatch(/#superhud\.sp-v2 \.sp-strip \{ display: flex/);
    expect(css).toMatch(/#superhud \.sp-fill \{[^}]*transition: stroke-dashoffset/); /* se llena suave, sin saltos */
    expect(css).not.toMatch(/#superhud[^{]*\{[^}]*animation/); /* nada en bucle: sin parpadeos */
    expect(css).not.toContain("superpulse"); /* el viejo pulso infinito, fuera con la regla que lo usaba */
  });
  it("variables del HUD en un único bloque y curación sin parpadeo", () => {
    expect(css).toMatch(/:root \{[^}]*--hud-line[^}]*--hud-accent[^}]*--hud-warn[^}]*--hud-crit/);
    expect(css).toMatch(/#phealth\.gain \.ptrack\.hp::before \{ animation: hpgain/);
    expect(css).toMatch(/body\.reduce-flash #phealth\.gain \.ptrack\.hp::before \{ animation: none/);
  });
});
