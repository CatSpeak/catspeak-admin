import { defineConfig, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME_BY_EXT: Record<string, string> = {
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
};

function selfHostTinyMcePlugin() {
  const tinySrcDir = path.resolve(__dirname, "node_modules/tinymce");
  const tinyDistDir = path.resolve(__dirname, "dist/tinymce");

  const serveMiddleware = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const reqUrl = (req.url || "").split("?")[0];
    if (!reqUrl.startsWith("/tinymce/")) return next();
    const relPath = reqUrl.slice("/tinymce/".length);
    const filePath = path.resolve(tinySrcDir, relPath);
    if (!filePath.startsWith(tinySrcDir + path.sep) || !fs.existsSync(filePath)) {
      return next();
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return next();
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME_BY_EXT[ext] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  };

  return {
    name: "self-host-tinymce",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(serveMiddleware);
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use(serveMiddleware);
    },
    closeBundle() {
      if (fs.existsSync(tinySrcDir)) {
        fs.mkdirSync(tinyDistDir, { recursive: true });
        fs.cpSync(tinySrcDir, tinyDistDir, { recursive: true });
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), selfHostTinyMcePlugin()],
  esbuild: {
    drop: mode === "production" ? ["console", "debugger"] : [],
  },
  server: {
    proxy: {
      "/api": {
        target: "https://admin-staging-api.catspeak.com.vn",
        changeOrigin: true,
        secure: true,
      },
    },
  },
}));
