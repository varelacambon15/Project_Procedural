// Figura holográfica de la pestaña Armadura: cada pieza equipada cambia de forma según su variante
// (ligera / mediana / pesada) y de color según su rareza. Sin DOM: devuelve el SVG como texto.
import { ARMOR_RARITY, type ArmorSlot, type ArmorSpec } from "../armor";

export type WornArmor = Partial<Record<ArmorSlot, ArmorSpec | null>>;

/** Atributos de estilo de una pieza: color de rareza y, si no hay pieza, vacío (la CSS pinta el cian base). */
function pieceStyle(a: ArmorSpec | null | undefined) {
  if (!a) return ' data-empty="1"';
  const col = ARMOR_RARITY[a.rarity].color;
  return ` data-rarity="${a.rarity}" data-variant="${a.variant}" style="--c:${col}"`;
}

/** Casco: ligero (recon, visor abierto), mediano (combate, visor completo) o pesado (asalto, careta y filtro). */
function headShape(a: ArmorSpec | null | undefined) {
  if (!a) return `<path class="pc base" d="M56 36 Q80 22 104 36 L106 58 Q98 66 80 66 Q62 66 54 58 Z"/>
    <path class="vis" d="M60 45 L100 45 L97 52 L63 52 Z"/>`;
  if (a.variant === "light") return `<path class="pc" d="M60 34 Q80 24 100 34 L103 52 Q96 60 80 60 Q64 60 57 52 Z"/>
    <path class="vis" d="M62 43 L98 43 L95 49 L65 49 Z"/>
    <path class="det" d="M99 36 L104 26 L106 27 L102 38 Z"/>
    <path class="det" d="M60 50 L70 56 L65 60 Z"/>`;
  if (a.variant === "heavy") return `<path class="pc" d="M49 38 Q80 17 111 38 L114 66 L108 78 Q80 84 52 78 L46 66 Z"/>
    <path class="vis" d="M57 45 L103 45 L100 53 L60 53 Z"/>
    <path class="plate" d="M52 56 L66 56 L68 76 L56 74 Z M108 56 L94 56 L92 76 L104 74 Z"/>
    <path class="det" d="M72 68 L88 68 L86 79 L74 79 Z"/>
    <path class="det" d="M78 60 L82 60 L82 68 L78 68 Z"/>`;
  return `<path class="pc" d="M54 36 Q80 21 106 36 L108 60 Q100 70 80 70 Q60 70 52 60 Z"/>
    <path class="vis" d="M59 44 L101 44 L98 53 L62 53 Z"/>
    <path class="det" d="M62 60 L98 60 L95 65 L65 65 Z"/>
    <path class="det" d="M100 38 L104 32 L108 34 L104 42 Z"/>`;
}

/** Torso y hombreras: ligero (chaleco con correas), mediano (portaplacas) o pesado (coraza con placas). */
function torsoShapes(a: ArmorSpec | null | undefined) {
  if (!a) return `<path class="pc base" d="M50 80 L110 80 L116 100 L108 150 L96 162 L64 162 L52 150 L44 100 Z"/>
    <path class="pauldron base" d="M38 80 Q48 74 58 78 L56 96 L40 98 Z M122 80 Q112 74 102 78 L104 96 L120 98 Z"/>
    <path class="line" d="M60 104 L100 104 M58 122 L102 122 M70 138 L90 138"/>`;
  if (a.variant === "light") return `<path class="pc" d="M56 80 L104 80 L110 100 L104 148 L94 158 L66 158 L56 148 L50 100 Z"/>
    <path class="line" d="M62 82 L60 144 M98 82 L100 144"/>
    <path class="det" d="M70 96 L90 96 L90 110 L70 110 Z M74 124 L86 124 L86 138 L74 138 Z"/>
    <path class="pauldron" d="M44 82 Q54 78 60 82 L58 94 L46 96 Z M116 82 Q106 78 100 82 L102 94 L114 96 Z"/>`;
  if (a.variant === "heavy") return `<path class="pc" d="M46 82 L114 82 L122 104 L112 152 L100 166 L60 166 L48 152 L38 104 Z"/>
    <path class="plate" d="M56 88 L104 88 L108 106 L98 114 L62 114 L52 106 Z"/>
    <path class="plate" d="M58 122 L102 122 L100 140 L88 146 L72 146 L60 140 Z"/>
    <path class="det" d="M76 84 L84 84 L84 92 L76 92 Z M78 150 L82 150 L82 162 L78 162 Z"/>
    <path class="pauldron" d="M28 84 Q42 70 60 78 L58 104 L40 110 L28 100 Z M132 84 Q118 70 100 78 L102 104 L120 110 L132 100 Z"/>
    <path class="line" d="M36 92 L52 86 M124 92 L108 86"/>`;
  return `<path class="pc" d="M52 82 L108 82 L114 102 L106 150 L96 160 L64 160 L54 150 L46 102 Z"/>
    <path class="plate" d="M60 90 L100 90 L102 112 L80 120 L58 112 Z"/>
    <path class="line" d="M58 128 L102 128 M66 144 L94 144"/>
    <path class="det" d="M78 82 L82 82 L82 90 L78 90 Z"/>
    <path class="pauldron" d="M34 82 Q46 72 60 78 L58 96 L42 102 L32 94 Z M126 82 Q114 72 100 78 L102 96 L118 102 L128 94 Z"/>`;
}

/** Piernas: ligeras (grebas finas), medianas (rodilleras) o pesadas (musleras y placas grandes). */
function legsShapes(a: ArmorSpec | null | undefined) {
  if (!a) return `<path class="pc base" d="M64 164 L78 164 L76 224 L74 272 L60 272 L60 224 Z M82 164 L96 164 L100 224 L100 272 L86 272 L84 224 Z"/>
    <path class="boot base" d="M58 272 L74 272 L78 288 L54 288 Z M86 272 L102 272 L106 288 L82 288 Z"/>`;
  if (a.variant === "light") return `<path class="pc" d="M65 164 L77 164 L75 222 L73 268 L61 268 L61 222 Z M83 164 L95 164 L99 222 L99 268 L87 268 L85 222 Z"/>
    <path class="det" d="M64 178 L76 178 L76 184 L64 184 Z M84 178 L96 178 L96 184 L84 184 Z"/>
    <path class="boot" d="M59 268 L73 268 L77 282 L54 282 Z M87 268 L101 268 L105 282 L82 282 Z"/>`;
  if (a.variant === "heavy") return `<path class="pc" d="M60 164 L78 164 L76 222 L74 270 L58 270 L58 222 Z M82 164 L100 164 L102 222 L102 270 L86 270 L84 222 Z"/>
    <path class="plate" d="M56 176 L78 176 L77 206 L56 206 Z M82 176 L104 176 L104 206 L83 206 Z"/>
    <path class="plate" d="M58 220 L75 220 L74 240 L59 240 Z M85 220 L102 220 L101 240 L86 240 Z"/>
    <path class="det" d="M68 226 L84 226 L84 240 L68 240 Z"/>
    <path class="boot" d="M56 270 L74 270 L80 290 L50 290 Z M86 270 L104 270 L110 290 L80 290 Z"/>`;
  return `<path class="pc" d="M63 164 L78 164 L76 222 L74 270 L59 270 L59 222 Z M82 164 L97 164 L101 222 L101 270 L86 270 L84 222 Z"/>
    <path class="det" d="M62 200 L76 200 L75 216 L62 216 Z M84 200 L98 200 L99 216 L85 216 Z"/>
    <path class="boot" d="M57 270 L74 270 L79 288 L52 288 Z M86 270 L103 270 L108 288 L81 288 Z"/>`;
}

/** Brazos base (siempre presentes, en cian holográfico) y cuello. */
const ARMS = `<path class="arm" d="M40 100 L50 104 L46 158 L42 186 L32 184 L34 154 Z M120 100 L110 104 L114 158 L118 186 L128 184 L126 154 Z"/>
  <path class="arm" d="M34 184 L44 186 L42 200 L32 198 Z M126 184 L116 186 L118 200 L128 198 Z"/>
  <path class="neck" d="M72 66 L88 66 L88 80 L72 80 Z"/>`;

/** Figura holográfica completa con las tres piezas equipadas. */
export function armorHoloSVG(worn: WornArmor): string {
  const h = worn.head ?? null, t = worn.torso ?? null, l = worn.legs ?? null;
  return `<svg class="holo" viewBox="0 0 160 300" aria-hidden="true">
    <g class="hb">
      <g class="part part-legs"${pieceStyle(l)}>${legsShapes(l)}</g>
      ${ARMS}
      <g class="part part-torso"${pieceStyle(t)}>${torsoShapes(t)}</g>
      <g class="part part-head"${pieceStyle(h)}>${headShape(h)}</g>
    </g>
    <g class="holo-grid"><line x1="80" y1="8" x2="80" y2="292"/><circle cx="80" cy="150" r="58"/></g>
    <line class="scan" x1="0" x2="160" y1="0" y2="0"/>
  </svg>`;
}
