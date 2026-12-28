import { defineConfig, type Plugin } from "vite";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
// @ts-expect-error (herramienta sin tipos)
import { textScalePlugin } from "./tools/texto-escala.mjs";
import { sessionRelOk } from "./src/game/sessionpath";

// Guardado automático del registro de sesión desde el navegador (solo en desarrollo): POST /__session/write con
// { rel, b64 }. Escribe en Documentos/ProvingGrounds/sesiones/<rel> (la misma carpeta que el exe de escritorio).
const MAX_WRITE = 20e6;

function sessionWritePlugin(): Plugin {
  return {
    name: "pp-session-write",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__session/write", (req, res) => {
        const fail = (code: number, msg: string) => { res.statusCode = code; res.end(msg); };
        if (req.method !== "POST") return fail(405, "method not allowed");
        let size = 0; const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_WRITE) { fail(413, "too large"); req.destroy(); } else chunks.push(c);
        });
        req.on("end", () => {
          if (res.writableEnded) return;
          let body: { rel?: unknown; b64?: unknown };
          try { body = JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { return fail(400, "bad json"); }
          if (!sessionRelOk(body.rel)) return fail(400, "bad path");
          if (typeof body.b64 !== "string") return fail(400, "bad data");
          const file = join(homedir(), "Documents", "ProvingGrounds", "sesiones", body.rel);
          void mkdir(dirname(file), { recursive: true })
            .then(() => writeFile(file, Buffer.from(body.b64 as string, "base64")))
            .then(() => { res.statusCode = 204; res.end(); }, () => fail(500, "write failed"));
        });
      });
    },
  };
}

// Materiales PBR: las texturas KTX2 y el transcoder Basis viven en public/ (materials/ y basis/), pero el
// `publicDir` de Vite es `assets/` (los GLB/sonidos van ahí), así que sin esto /materials y /basis no se sirven
// ni salen en el build. En desarrollo se sirven tal cual desde public/; al construir se copian a dist/.
const PBR_STATIC = [
  { route: "/materials", dir: "public/materials" },
  { route: "/basis", dir: "public/basis" },
];

function pbrStaticPlugin(): Plugin {
  return {
    name: "pp-pbr-static",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url || "").split("?")[0]);
        for (const s of PBR_STATIC) {
          if (url === s.route || url.startsWith(s.route + "/")) {
            const file = resolve(join(s.dir, url.slice(s.route.length).replace(/^\/+/, "")));
            if (!file.startsWith(resolve(s.dir)) || !existsSync(file) || statSync(file).isDirectory()) return next();
            res.setHeader("content-type", file.endsWith(".wasm") ? "application/wasm" : file.endsWith(".js") ? "text/javascript; charset=utf-8" : "application/octet-stream");
            res.setHeader("cache-control", "no-cache");
            res.end(readFileSync(file));
            return;
          }
        }
        next();
      });
    },
    closeBundle() {
      for (const s of PBR_STATIC) if (existsSync(s.dir)) cpSync(s.dir, join("dist", s.route.slice(1)), { recursive: true });
      // (miniaturas de los accesorios: solo sirven para revisarlos a mano; el juego dibuja las suyas)
      const acc = "dist/weapons/misc/acc"; if (existsSync(acc)) for (const f of readdirSync(acc)) if (f.endsWith(".png")) rmSync(join(acc, f));
    },
  };
}

// Dos páginas: el campo de pruebas (index.html) y el banco de armero (bench.html).
// Los modelos convertidos (assets/) se sirven tal cual en la raíz: /weapons/manifest.json, /weapons/<pack>/<arma>.glb
export default defineConfig({
  plugins: [textScalePlugin() as Plugin, sessionWritePlugin(), pbrStaticPlugin()],
  // (tools/materials tiene sus propias dependencias: fuera de la suite del juego y de la CI)
  test: { exclude: ["**/node_modules/**", "**/dist/**", "tools/materials/**"] },
  base: "./",
  publicDir: "assets",
  build: { outDir: "dist", assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, rollupOptions: { input: { main: "index.html", bench: "bench.html" } } },
});
