// Config solo para las capturas del 16-12 (hojas de enemigos DESPUÉS): mismo proyecto, caché de
// dependencias propia, porque node_modules es una junction compartida con otros worktrees y sus
// servidores vite (patrón de vite.antes.config.ts). No forma parte del juego.
//
// 16/12 (pase 2): el servidor vive entre ediciones del arnés y volcados de PNG. El watcher de chokidar
// reventaba con `EBUSY` al sobrescribir archivos por scp (mientras leía `tools/audit/*.ps1` y luego
// `src/game/acabado.ts`). El arnés recarga la página entera en cada pasada: no se necesita HMR, así que
// el watcher va desactivado.
import base from "./vite.config";

export default {
  ...base,
  cacheDir: "node_modules/.vite-capturas-1612",
  server: { ...(base.server || {}), watch: null },
};
