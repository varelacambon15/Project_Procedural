// Envoltorio de escritorio (Electron): abre el juego compilado (dist/) en una ventana propia.
// Los archivos se sirven con un protocolo propio (app://) para que fetch() y los módulos funcionen como en la web.
const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");

protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 900, backgroundColor: "#0d0e0f", autoHideMenuBar: true, title: "Proving Grounds",
    webPreferences: { contextIsolation: true, backgroundThrottling: false, preload: path.join(__dirname, "preload.cjs") },
  });
  win.loadURL("app://game/index.html");
  win.webContents.on("before-input-event", (_e, input) => { if (input.type === "keyDown" && input.key === "F11") win.setFullScreen(!win.isFullScreen()); });
}

// ---------- Partidas guardadas: un archivo .json por clave en la carpeta de datos del usuario ----------
// Escritura segura ante cortes: se escribe a .tmp, se fuerza al disco y se renombra encima (operación atómica). La
// anterior, si está entera, pasa a <clave>.bak; una dañada se aparta en <clave>.broken y no toca la copia buena.
// Las órdenes van en fila, una detrás de otra: dos guardados seguidos de la misma ranura escribían a la vez el mismo .tmp.
const savesDir = () => path.join(app.getPath("userData"), "saves");
const safeKey = (k) => { if (typeof k !== "string" || !/^[a-z0-9._-]{1,64}$/i.test(k)) throw new Error("bad key"); return k; };
const fileOf = (k) => path.join(savesDir(), `${safeKey(k)}.json`);
// (mismas reglas que src/game/savecheck.ts: JSON válido y, si lleva suma de comprobación, que coincida)
const checksum = (s) => {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16);
};
const sound = (s) => {
  if (!s) return false;
  const m = /,"check":"([0-9a-f]+)"\}$/.exec(s.slice(-40));
  if (m && checksum(`${s.slice(0, -m[0].length)}}`) !== m[1]) return false;
  try { const d = JSON.parse(s); return !!d && typeof d === "object" && !Array.isArray(d); } catch { return false; }
};
const revOf = (s) => (s ? (/^\{"rev":"([^"]*)"/.exec(s) || [])[1] ?? null : null);
let queue = Promise.resolve();
const inLine = (work) => { const r = queue.then(work); queue = r.catch(() => undefined); return r; };
const readFile = (f) => fs.readFile(f, "utf8").catch(() => null);
const writeFile = async (f, data) => {
  const h = await fs.open(f + ".tmp", "w");
  try { await h.writeFile(data, "utf8"); await h.sync(); } finally { await h.close(); }
  await fs.rename(f + ".tmp", f);
};
ipcMain.handle("save:read", (_e, key) => inLine(async () => {
  const f = fileOf(key);
  const main = await readFile(f);
  if (sound(main)) return main;
  const tmp = await readFile(f + ".tmp");
  if (sound(tmp)) { await fs.rename(f + ".tmp", f).catch(() => undefined); return tmp; }
  return main;
}));
ipcMain.handle("save:write", (_e, key, data, opts) => inLine(async () => {
  if (typeof data !== "string" || data.length > 20e6) throw new Error("bad data");
  await fs.mkdir(savesDir(), { recursive: true });
  const f = fileOf(key), cur = await readFile(f), good = sound(cur);
  if (good && Array.isArray(opts?.expect) && !opts.expect.includes(revOf(cur))) throw new Error("conflict");
  // (sin sitio para la copia se guarda igual: la principal no se toca hasta que la nueva está entera en el disco)
  if (cur && !opts?.plain) await writeFile(fileOf(`${key}.${good ? "bak" : "broken"}`), cur).catch(() => undefined);
  try { await writeFile(f, data); } catch (e) { await fs.rm(f + ".tmp", { force: true }).catch(() => undefined); throw e; }
}));
ipcMain.handle("save:list", () => inLine(async () => (await fs.readdir(savesDir()).catch(() => [])).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5))));
ipcMain.handle("save:remove", (_e, key) => inLine(async () => {
  for (const k of [key, `${key}.bak`, `${key}.broken`]) for (const ext of ["", ".tmp"]) await fs.rm(fileOf(k) + ext, { force: true });
}));
ipcMain.handle("app:quit", () => app.quit());
// Registro de sesión: solo rutas del tipo «carpeta/archivo» con caracteres seguros, dentro de Documentos/ProvingGrounds/sesiones.
ipcMain.handle("session:write", async (_e, rel, b64) => {
  if (typeof rel !== "string" || !/^[0-9A-Za-z_-]{1,40}\/[0-9A-Za-z._-]{1,80}$/.test(rel)) throw new Error("bad path");
  const f = path.join(app.getPath("documents"), "ProvingGrounds", "sesiones", rel);
  await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f, Buffer.from(String(b64), "base64"));
});

// Una sola copia del juego a la vez: dos ventanas guardarían sobre las mismas partidas. La segunda enseña la primera.
const only = app.requestSingleInstanceLock();
if (!only) app.quit();
app.on("second-instance", () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
app.whenReady().then(() => {
  if (!only) return;
  const root = path.join(__dirname, "..", "dist");
  protocol.handle("app", (req) => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, "");
    const file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root)) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  createWindow();
});
app.on("window-all-closed", () => app.quit());
// Al cerrarse el juego manda un último guardado: se le da un momento para llegar y no se sale hasta que está en el disco.
let flushed = false;
app.on("will-quit", (e) => {
  if (flushed) return;
  e.preventDefault();
  setTimeout(() => inLine(() => undefined).then(() => { flushed = true; app.quit(); }), 150);
});
