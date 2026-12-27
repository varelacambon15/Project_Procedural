// Pantalla para empezar una partida, igual en todos los modos: el sitio de fondo a toda pantalla, a la izquierda qué es y el
// botón de empezar, a la derecha lo propio del modo y abajo la cinta de sitios. Aquí solo se compone el HTML; main.ts pone los datos.

/** Una ficha de la cinta (o un nivel). `attr` es lo que escucha main.ts al pulsarla. */
export interface Sitio { attr: string; img?: string; nombre: string; sub?: string; texto?: string; sel?: boolean; cerrado?: string; hecho?: boolean; clase?: string }
export interface FichaPartida {
  modo: string; titulo: string; nivel: string; volver: string; pie: string;
  /** Foto de fondo (assets/menu/<img>.webp). */ img: string;
  kicker?: string; nombre: string; texto: string; datos?: { k: string; v: string }[];
  /** Condición si el modo está cerrado, o lo próximo que se abre. */ aviso?: string; cerrado?: boolean;
  acciones?: { attr: string; txt: string; menor?: boolean }[];
  /** Opciones cortas bajo el texto (duración, ruleta…). */ opciones?: { titulo: string; html: string; nota?: string }[];
  lado?: string; ladoAncho?: boolean; cinta?: { titulo: string; sitios: Sitio[]; dos?: boolean };
}
const foto = (n: string) => `./menu/${n}.webp`, esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
/** Datos con los que la cabecera se adelanta al pasar por encima (o al llegar con el mando). */
const asoma = (s: Sitio) => `data-asoma data-nom="${esc(s.nombre)}" data-txt="${esc(s.cerrado ?? s.texto ?? "")}"${s.img ? ` data-img="${foto(s.img)}"` : ""}`;

export function sitioHTML(s: Sitio): string {
  return `<button type="button" class="pt-sitio${s.sel ? " sel" : ""}${s.cerrado ? " cerrado" : ""}${s.hecho ? " hecho" : ""}${s.clase ? ` ${s.clase}` : ""}" ${s.attr} ${asoma(s)}${s.cerrado ? ' aria-disabled="true"' : ""} data-nav>${s.img ? `<img src="${foto(s.img)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="pt-azar" aria-hidden="true"></span>`}<b>${s.nombre}</b>${s.sub ? `<span>${s.sub}</span>` : ""}</button>`;
}

export function partidaHTML(f: FichaPartida): string {
  const datos = (f.datos ?? []).map((d) => `<div><dt>${d.k}</dt><dd>${d.v}</dd></div>`).join("");
  const opciones = (f.opciones ?? []).map((o) => `<div class="pt-op"><h3>${o.titulo}</h3><div class="chips">${o.html}</div>${o.nota ? `<p class="note">${o.nota}</p>` : ""}</div>`).join("");
  const acciones = (f.acciones ?? []).map((a) => `<button type="button" class="btn${a.menor ? " ghost" : " pt-go"}" ${a.attr}${f.cerrado ? " disabled" : ""} data-nav>${a.txt}</button>`).join("");
  return `<div class="pt-fondo"><img src="${foto(f.img)}" data-base="${foto(f.img)}" alt="" onerror="this.style.opacity=0" onload="this.style.opacity=''"></div>
  <div class="term wide partida${f.cinta ? " con-cinta" : ""}${f.ladoAncho ? " lado-ancho" : ""}" data-modo="${f.modo}"><header class="termbar"><span class="sim">SIM//</span><h1>${f.titulo}</h1><span class="credits">${f.nivel}</span><button type="button" class="btn ghost sm" data-close="1" data-nav>${f.volver}</button></header>
    <div class="pt-cuerpo"><section class="pt-que">${f.kicker ? `<p class="pt-kicker">${f.kicker}</p>` : ""}<h2 data-base="${esc(f.nombre)}">${f.nombre}</h2><p class="pt-texto" data-base="${esc(f.texto)}">${f.texto}</p>
      ${datos ? `<dl class="pt-datos">${datos}</dl>` : ""}${opciones}${f.aviso ?? ""}${acciones ? `<div class="actions">${acciones}</div>` : ""}</section>
      ${f.lado ? `<section class="pt-lado">${f.lado}</section>` : ""}</div>
    ${f.cinta ? `<section class="pt-cinta${f.cinta.dos ? " dos" : ""}"><h3>${f.cinta.titulo}</h3><div>${f.cinta.sitios.map(sitioHTML).join("")}</div></section>` : ""}
    <footer class="foot">${f.pie}</footer></div>`;
}

/** La cabecera enseña el sitio por el que se pasa y vuelve al elegido al salir. Se engancha una vez al contenedor. */
export function asomaPartida(el: HTMLElement) {
  const pon = (s: HTMLElement | null) => {
    const im = el.querySelector<HTMLImageElement>(".pt-fondo img"), h = el.querySelector<HTMLElement>(".pt-que h2"), p = el.querySelector<HTMLElement>(".pt-texto"); if (!im || !h || !p) return;
    const src = s?.dataset.img ?? im.dataset.base!, nom = s?.dataset.nom || h.dataset.base!, txt = s?.dataset.txt || p.dataset.base!;
    if (im.getAttribute("src") !== src) im.src = src; if (h.textContent !== nom) h.textContent = nom; if (p.textContent !== txt) p.textContent = txt;
  };
  const de = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>("[data-asoma]") ?? null;
  el.addEventListener("pointerover", (e) => { if ((e as PointerEvent).pointerType !== "touch") pon(de(e) ?? (el.contains(document.activeElement) ? document.activeElement!.closest<HTMLElement>("[data-asoma]") : null)); });
  el.addEventListener("focusin", (e) => { pon(de(e)); de(e)?.scrollIntoView?.({ block: "nearest", inline: "nearest" }); });
}
