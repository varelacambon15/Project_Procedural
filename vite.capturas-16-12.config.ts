// Config solo para las capturas del 16-12 (hojas de enemigos DESPUÉS): mismo proyecto, caché de
// dependencias propia, porque node_modules es una junction compartida con otros worktrees y sus
// servidores vite (patrón de vite.antes.config.ts). No forma parte del juego.
import base from "./vite.config";

export default { ...base, cacheDir: "node_modules/.vite-capturas-1612" };
