// Figura holográfica de la pestaña Armadura: cada pieza equipada cambia de forma según su variante
// (ligera / mediana / pesada) y de color según su rareza. Sin DOM: devuelve el SVG como texto.
// Se dibuja por capas (sombra hundida, cuerpo, placa, brillo, detalles y visor) para dar relieve.
import { ARMOR_RARITY, type ArmorSlot, type ArmorSpec } from "../armor";

export type WornArmor = Partial<Record<ArmorSlot, ArmorSpec | null>>;

/** Atributos de estilo de una pieza: color de rareza y, si no hay pieza, vacío (la CSS pinta el cian base). */
function pieceStyle(a: ArmorSpec | null | undefined) {
  if (!a) return ' data-empty="1"';
  const col = ARMOR_RARITY[a.rarity].color;
  return ` data-rarity="${a.rarity}" data-variant="${a.variant}" style="--c:${col}"`;
}

/** Casco: ligero (recon, visor abierto y antena), mediano (combate, casco completo) o pesado (asalto, careta y filtros). */
function headShape(a: ArmorSpec | null | undefined) {
  if (!a) return `
    <path class="pc base" d="M56 35 Q80 21 104 35 L106 56 Q99 68 80 69 Q61 68 54 56 Z"/>
    <path class="hi" d="M62 33 Q80 24 98 33 L96 38 Q80 31 64 38 Z"/>
    <path class="vis" d="M60 44 L100 44 L97 52 L63 52 Z"/>
    <path class="line" d="M66 60 L94 60 M72 60 L72 66 M88 60 L88 66"/>`;

  if (a.variant === "light") return `
    <path class="deep" d="M58 42 L102 42 L99 56 Q88 62 80 62 Q72 62 61 56 Z"/>
    <path class="pc" d="M59 34 Q80 22 101 34 L104 52 Q97 60 80 61 Q63 60 56 52 Z"/>
    <path class="hi" d="M65 32 Q80 25 95 32 L93 37 Q80 32 67 37 Z"/>
    <path class="plate" d="M55 46 L63 44 L63 54 L57 52 Z M105 46 L97 44 L97 54 L103 52 Z"/>
    <path class="vis" d="M62 42 L98 42 L95 49 L65 49 Z"/>
    <path class="line" d="M66 49 L66 56 M71 51 L71 58 M94 49 L94 56 M89 51 L89 58"/>
    <path class="det" d="M78 56 L82 56 L82 61 L78 61 Z"/>
    <path class="det" d="M100 35 L108 24 L111 25 L104 38 Z"/>
    <path class="det" d="M57 36 L52 40 L52 49 L56 49 Z"/>
    <circle class="det" cx="54" cy="44" r="2.2"/>`;

  if (a.variant === "heavy") return `
    <path class="deep" d="M50 42 L110 42 L112 66 Q104 78 80 82 Q56 78 48 66 Z"/>
    <path class="pc" d="M47 39 Q80 14 113 39 L116 65 L108 80 Q80 87 52 80 L44 65 Z"/>
    <path class="hi" d="M56 34 Q80 20 104 34 L101 41 Q80 29 59 41 Z"/>
    <path class="plate" d="M49 46 L61 43 L64 66 L54 72 Z M111 46 L99 43 L96 66 L106 72 Z"/>
    <path class="plate" d="M68 60 L92 60 L95 77 Q80 82 65 77 Z"/>
    <path class="vis" d="M58 45 L102 45 L99 53 L61 53 Z"/>
    <path class="deep" d="M63 47 L97 47 L95 51 L65 51 Z"/>
    <path class="det" d="M70 66 L75 66 L75 77 L70 76 Z M90 66 L85 66 L85 77 L90 76 Z"/>
    <path class="det" d="M76 56 L84 56 L83 64 L77 64 Z"/>
    <path class="det" d="M43 52 L50 50 L52 66 L45 68 Z M117 52 L110 50 L108 66 L115 68 Z"/>
    <path class="line" d="M48 41 Q80 20 112 41"/>
    <path class="det" d="M75 15 L85 15 L83 23 L77 23 Z"/>`;

  return `
    <path class="deep" d="M57 40 L103 40 L100 58 Q90 66 80 66 Q70 66 60 58 Z"/>
    <path class="pc" d="M55 35 Q80 20 105 35 L107 58 Q100 70 80 71 Q60 70 53 58 Z"/>
    <path class="hi" d="M62 33 Q80 24 98 33 L96 39 Q80 32 64 39 Z"/>
    <path class="plate" d="M58 46 L65 44 L67 64 L61 62 Z M102 46 L95 44 L93 64 L99 62 Z"/>
    <path class="vis" d="M60 43 L100 43 L97 53 L63 53 Z"/>
    <path class="deep" d="M64 45 L96 45 L94 50 L66 50 Z"/>
    <path class="det" d="M72 58 L88 58 L86 63 L74 63 Z"/>
    <path class="line" d="M68 55 L70 68 M92 55 L90 68 M75 66 L85 66"/>
    <path class="det" d="M100 37 L107 31 L110 33 L104 41 Z"/>
    <circle class="det" cx="105" cy="45" r="2.2"/>
    <path class="det" d="M74 30 L86 30 L84 35 L76 35 Z"/>`;
}

/** Torso y hombreras: ligero (chaleco con correas), mediano (portaplacas) o pesado (coraza con placas). */
function torsoShapes(a: ArmorSpec | null | undefined) {
  if (!a) return `
    <path class="deep" d="M52 82 L108 82 L114 101 L106 150 L96 161 L64 161 L54 150 L46 101 Z"/>
    <path class="pc base" d="M50 80 L110 80 L116 100 L108 150 L96 162 L64 162 L52 150 L44 100 Z"/>
    <path class="hi" d="M58 82 L102 82 L107 96 L97 94 L92 86 L68 86 L63 94 L53 96 Z"/>
    <path class="pauldron base" d="M38 80 Q48 74 58 78 L56 96 L40 98 Z M122 80 Q112 74 102 78 L104 96 L120 98 Z"/>
    <path class="plate base" d="M66 96 L94 96 L98 118 L80 126 L62 118 Z"/>
    <path class="line" d="M60 130 L100 130 M64 144 L96 144 M74 136 L86 136"/>`;

  if (a.variant === "light") return `
    <path class="deep" d="M58 82 L102 82 L108 100 L102 147 L93 157 L67 157 L58 147 L52 100 Z"/>
    <path class="pc" d="M56 80 L104 80 L110 100 L104 148 L94 158 L66 158 L56 148 L50 100 Z"/>
    <path class="hi" d="M61 83 L99 83 L103 96 L95 94 L93 87 L67 87 L65 94 L57 96 Z"/>
    <path class="plate" d="M68 96 L92 96 L95 112 L80 119 L65 112 Z"/>
    <path class="deep" d="M71 99 L89 99 L91 110 L80 115 L69 110 Z"/>
    <path class="line" d="M62 84 L60 144 M98 84 L100 144"/>
    <path class="plate" d="M66 124 L77 124 L77 140 L67 140 Z M83 124 L94 124 L93 140 L83 140 Z"/>
    <path class="det" d="M68 127 L75 127 L75 137 L69 137 Z M85 127 L92 127 L91 137 L85 137 Z"/>
    <path class="pauldron" d="M42 82 Q53 77 61 82 L59 94 L46 97 L40 92 Z M118 82 Q107 77 99 82 L101 94 L114 97 L120 92 Z"/>
    <path class="line" d="M44 87 L58 84 M116 87 L102 84"/>
    <path class="det" d="M78 120 L82 120 L82 128 L78 128 Z"/>`;

  if (a.variant === "heavy") return `
    <path class="deep" d="M48 84 L112 84 L120 104 L110 152 L99 165 L61 165 L50 152 L40 104 Z"/>
    <path class="pc" d="M46 82 L114 82 L122 104 L112 152 L100 166 L60 166 L48 152 L38 104 Z"/>
    <path class="hi" d="M54 85 L106 85 L113 102 L104 100 L99 91 L61 91 L56 100 L47 102 Z"/>
    <path class="plate" d="M54 92 L106 92 L110 110 L99 119 L61 119 L50 110 Z"/>
    <path class="plate" d="M58 124 L102 124 L100 143 L89 150 L71 150 L60 143 Z"/>
    <path class="deep" d="M62 127 L98 127 L96 140 L88 145 L72 145 L64 140 Z"/>
    <path class="line" d="M68 96 L92 96 M66 104 L94 104 M70 132 L90 132"/>
    <path class="det" d="M76 86 L84 86 L84 93 L76 93 Z M78 151 L82 151 L82 163 L78 163 Z"/>
    <path class="det" d="M52 112 L58 112 L58 122 L52 121 Z M108 112 L102 112 L102 122 L108 121 Z"/>
    <path class="pauldron" d="M27 86 Q42 68 62 78 L59 104 L41 111 L27 101 Z M133 86 Q118 68 98 78 L101 104 L119 111 L133 101 Z"/>
    <path class="plate" d="M31 88 Q43 76 57 82 L55 94 L40 98 L31 93 Z M129 88 Q117 76 103 82 L105 94 L120 98 L129 93 Z"/>
    <path class="line" d="M34 93 L54 85 M126 93 L106 85"/>
    <path class="det" d="M42 102 L48 100 L48 108 L42 110 Z M118 102 L112 100 L112 108 L118 110 Z"/>`;

  return `
    <path class="deep" d="M54 82 L106 82 L112 102 L104 150 L95 159 L65 159 L56 150 L48 102 Z"/>
    <path class="pc" d="M52 81 L108 81 L114 102 L106 150 L96 160 L64 160 L54 150 L46 102 Z"/>
    <path class="hi" d="M59 84 L101 84 L107 99 L98 97 L94 89 L66 89 L62 97 L53 99 Z"/>
    <path class="plate" d="M60 91 L100 91 L103 113 L80 122 L57 113 Z"/>
    <path class="deep" d="M64 94 L96 94 L98 110 L80 116 L62 110 Z"/>
    <path class="line" d="M58 128 L102 128 M65 144 L95 144 M72 136 L88 136"/>
    <path class="det" d="M76 82 L84 82 L84 90 L76 90 Z"/>
    <path class="det" d="M68 120 L76 120 L76 126 L68 126 Z M84 120 L92 120 L92 126 L84 126 Z"/>
    <path class="pauldron" d="M33 83 Q46 71 61 78 L58 96 L41 102 L31 94 Z M127 83 Q114 71 99 78 L102 96 L119 102 L129 94 Z"/>
    <path class="plate" d="M37 84 Q47 77 57 81 L55 92 L42 95 L34 90 Z M123 84 Q113 77 103 81 L105 92 L118 95 L126 90 Z"/>
    <path class="line" d="M40 89 L54 83 M120 89 L106 83"/>
    <path class="det" d="M59 88 L64 88 L64 96 L59 96 Z M101 88 L96 88 L96 96 L101 96 Z"/>`;
}

/** Piernas, cinturón y botas: ligeras (grebas finas), medianas (rodilleras) o pesadas (musleras y placas grandes). */
function legsShapes(a: ArmorSpec | null | undefined) {
  if (!a) return `
    <path class="pc base" d="M64 164 L78 164 L76 224 L74 272 L60 272 L60 224 Z M82 164 L96 164 L100 224 L100 272 L86 272 L84 224 Z"/>
    <path class="hi" d="M65 167 L72 167 L71 220 L63 220 Z M88 167 L95 167 L97 220 L89 220 Z"/>
    <path class="boot base" d="M58 271 L74 271 L78 288 L53 288 Z M86 271 L102 271 L107 288 L82 288 Z"/>
    <path class="line" d="M62 232 L75 232 M86 232 L100 232 M60 278 L75 278 M86 278 L103 278"/>`;

  if (a.variant === "light") return `
    <path class="deep" d="M66 166 L77 166 L75 222 L73 267 L62 267 L62 222 Z M83 166 L94 166 L98 222 L98 267 L87 267 L85 222 Z"/>
    <path class="pc" d="M65 164 L77 164 L75 222 L73 268 L61 268 L61 222 Z M83 164 L95 164 L99 222 L99 268 L87 268 L85 222 Z"/>
    <path class="hi" d="M67 168 L72 168 L71 219 L64 219 Z M89 168 L94 168 L96 219 L90 219 Z"/>
    <path class="line" d="M64 184 L76 184 M84 184 L96 184 M63 232 L74 232 M86 232 L98 232"/>
    <path class="plate" d="M61 216 L75 216 L74 226 L61 224 Z M85 216 L100 216 L100 226 L86 224 Z"/>
    <path class="knee" d="M62 204 L74 204 L73 216 L63 216 Z M86 204 L99 204 L98 216 L87 216 Z"/>
    <path class="det" d="M66 208 L70 208 L70 212 L66 212 Z M91 208 L95 208 L95 212 L91 212 Z"/>
    <path class="boot" d="M58 268 L73 268 L78 283 L52 283 Z M87 268 L101 268 L106 283 L82 283 Z"/>
    <path class="deep" d="M55 279 L75 279 L76 283 L52 283 Z M85 279 L104 279 L106 283 L82 283 Z"/>
    <path class="det" d="M60 270 L72 270 L73 274 L59 274 Z M88 270 L100 270 L101 274 L87 274 Z"/>`;

  if (a.variant === "heavy") return `
    <path class="deep" d="M61 165 L77 165 L75 221 L73 269 L59 269 L59 221 Z M83 165 L99 165 L101 221 L101 269 L87 269 L85 221 Z"/>
    <path class="pc" d="M60 164 L78 164 L76 222 L74 270 L58 270 L58 222 Z M82 164 L100 164 L102 222 L102 270 L86 270 L84 222 Z"/>
    <path class="hi" d="M62 168 L70 168 L69 218 L60 218 Z M90 168 L98 168 L100 218 L91 218 Z"/>
    <path class="plate" d="M56 176 L78 176 L77 207 L56 207 Z M82 176 L104 176 L104 207 L83 207 Z"/>
    <path class="deep" d="M60 180 L74 180 L73 202 L60 202 Z M86 180 L100 180 L100 202 L87 202 Z"/>
    <path class="line" d="M62 186 L72 186 M88 186 L98 186 M62 196 L72 196 M88 196 L98 196"/>
    <path class="knee" d="M55 214 L78 214 L77 242 L57 242 Z M84 214 L104 214 L103 242 L85 242 Z"/>
    <path class="plate" d="M59 219 L74 219 L73 237 L60 237 Z M88 219 L100 219 L100 237 L89 237 Z"/>
    <path class="det" d="M64 224 L70 224 L70 232 L64 232 Z M91 224 L97 224 L97 232 L91 232 Z"/>
    <path class="plate" d="M56 244 L76 244 L75 260 L58 260 Z M86 244 L104 244 L102 260 L87 260 Z"/>
    <path class="deep" d="M66 252 L84 252 L84 266 L66 266 Z"/>
    <path class="boot" d="M55 270 L74 270 L81 291 L49 291 Z M86 270 L104 270 L112 291 L80 291 Z"/>
    <path class="plate" d="M53 284 L78 284 L81 291 L49 291 Z M83 284 L110 284 L112 291 L80 291 Z"/>
    <path class="det" d="M58 263 L72 263 L73 269 L56 269 Z M88 263 L102 263 L103 269 L86 269 Z"/>`;

  return `
    <path class="deep" d="M64 165 L77 165 L75 222 L73 269 L61 269 L61 222 Z M83 165 L96 165 L100 222 L100 269 L87 269 L85 222 Z"/>
    <path class="pc" d="M63 164 L78 164 L76 222 L74 270 L59 270 L59 222 Z M82 164 L97 164 L101 222 L101 270 L86 270 L84 222 Z"/>
    <path class="hi" d="M65 168 L72 168 L71 219 L62 219 Z M89 168 L96 168 L98 219 L90 219 Z"/>
    <path class="plate" d="M60 184 L75 184 L74 202 L61 202 Z M85 184 L99 184 L100 202 L86 202 Z"/>
    <path class="deep" d="M63 188 L72 188 L72 198 L63 198 Z M88 188 L97 188 L97 198 L88 198 Z"/>
    <path class="knee" d="M61 210 L75 210 L74 228 L62 228 Z M86 210 L99 210 L98 228 L87 228 Z"/>
    <path class="plate" d="M64 214 L72 214 L71 224 L65 224 Z M89 214 L96 214 L95 224 L90 224 Z"/>
    <path class="line" d="M63 236 L74 236 M86 236 L98 236 M62 250 L73 250 M87 250 L99 250"/>
    <path class="plate" d="M60 238 L74 238 L73 250 L61 250 Z M86 238 L100 238 L99 250 L87 250 Z"/>
    <path class="boot" d="M57 270 L73 270 L79 288 L52 288 Z M87 270 L103 270 L109 288 L81 288 Z"/>
    <path class="deep" d="M55 283 L77 283 L79 288 L52 288 Z M83 283 L107 283 L109 288 L81 288 Z"/>
    <path class="det" d="M60 271 L72 271 L73 276 L58 276 Z M88 271 L100 271 L101 276 L86 276 Z"/>
    <path class="line" d="M56 279 L78 279 M84 279 L108 279"/>`;
}

/** Cinturón: en todos los casos va sobre la cintura, con hebilla y bolsillos según la variante. */
function beltShapes(a: ArmorSpec | null | undefined) {
  if (a?.variant === "heavy") return `
    <path class="belt" d="M55 155 L105 155 L107 166 L53 166 Z"/>
    <path class="deep" d="M57 159 L103 159 L104 162 L56 162 Z"/>
    <path class="plate" d="M71 153 L89 153 L91 168 L69 168 Z"/>
    <path class="det" d="M76 157 L84 157 L84 164 L76 164 Z"/>
    <path class="plate" d="M53 156 L64 156 L63 167 L52 167 Z M96 156 L107 156 L108 167 L97 167 Z"/>
    <path class="det" d="M57 158 L61 158 L60 165 L56 165 Z M100 158 L104 158 L104 165 L99 165 Z"/>`;
  if (a?.variant === "light") return `
    <path class="belt" d="M61 158 L99 158 L100 166 L60 166 Z"/>
    <path class="det" d="M77 157 L83 157 L84 167 L76 167 Z"/>
    <path class="plate" d="M63 160 L71 160 L70 166 L62 166 Z M90 160 L98 160 L98 166 L91 166 Z"/>`;
  return `
    <path class="belt" d="M58 156 L102 156 L104 166 L56 166 Z"/>
    <path class="deep" d="M60 160 L100 160 L100 163 L60 163 Z"/>
    <path class="plate" d="M74 154 L86 154 L87 168 L73 168 Z"/>
    <path class="det" d="M78 157 L82 157 L82 164 L78 164 Z"/>
    <path class="plate" d="M57 157 L67 157 L66 166 L56 166 Z M93 157 L103 157 L104 166 L94 166 Z"/>`;
}

/** Brazos base (en cian holográfico) con antebrazo y guantes con nudillos. */
const ARMS = `
  <path class="deep" d="M40 101 L49 104 L45 158 L42 184 L34 184 L34 154 Z M120 101 L111 104 L115 158 L118 184 L126 184 L126 154 Z"/>
  <path class="arm" d="M40 100 L50 104 L46 158 L42 186 L32 184 L34 154 Z M120 100 L110 104 L114 158 L118 186 L128 184 L126 154 Z"/>
  <path class="arm" d="M36 150 L46 152 L45 166 L35 166 Z M124 150 L114 152 L115 166 L125 166 Z"/>
  <path class="line" d="M37 168 L44 169 M123 168 L116 169 M38 174 L43 175 M122 174 L117 175"/>
  <path class="glove" d="M33 183 L44 185 L43 201 Q38 207 32 203 L30 195 Z M127 183 L116 185 L117 201 Q122 207 128 203 L130 195 Z"/>
  <path class="deep" d="M33 195 L43 197 L42 201 L33 202 Z M127 195 L117 197 L118 201 L127 202 Z"/>
  <path class="det" d="M34 187 L42 189 L42 194 L33 192 Z M126 187 L118 189 L118 194 L127 192 Z"/>
  <path class="det" d="M30 190 L28 194 L29 198 L32 195 Z M130 190 L132 194 L131 198 L128 195 Z"/>
  <path class="line" d="M36 203 L36 206 M39 203 L39 206 M41 202 L41 205 M124 203 L124 206 M121 203 L121 206 M119 202 L119 205"/>`;

/** Figura holográfica completa con las tres piezas equipadas. */
export function armorHoloSVG(worn: WornArmor): string {
  const h = worn.head ?? null, t = worn.torso ?? null, l = worn.legs ?? null;
  return `<svg class="holo" viewBox="0 0 160 300" aria-hidden="true">
    <g class="hb">
      <g class="part part-legs"${pieceStyle(l)}>${legsShapes(l)}${beltShapes(l)}</g>
      ${ARMS}
      <g class="part part-torso"${pieceStyle(t)}>${torsoShapes(t)}</g>
      <g class="part part-head"${pieceStyle(h)}>${headShape(h)}</g>
    </g>
    <g class="holo-grid"><line x1="80" y1="8" x2="80" y2="292"/><circle cx="80" cy="150" r="58"/></g>
    <line class="scan" x1="0" x2="160" y1="0" y2="0"/>
  </svg>`;
}
