// Server lokal sederhana untuk development: `npm run dev` lalu buka http://localhost:3000
// Menyajikan file statis (index.html, style.css, dll) dan meneruskan /api/chat ke handler.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Muat .env jika ada (Node 20.6+)
if (fs.existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");

const { default: chatHandler } = await import("./api/chat.js");
const { default: studioHandler } = await import("./api/studio.js");
const { default: werkstattHandler } = await import("./api/werkstatt.js");
const { default: werkstattAdminHandler } = await import("./api/werkstatt-admin.js");
const { default: projektHandler } = await import("./api/projekt.js");
const { default: hep25Handler } = await import("./api/hep25.js");
const { default: hep25MaterialsHandler } = await import("./api/hep25-materials.js");
const { default: hep25SpieleHandler } = await import("./api/hep25-spiele.js");
const { default: kontenHandler } = await import("./api/konten.js");

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname === "/api/chat") return chatHandler(req, res);
    if (url.pathname === "/api/studio") return studioHandler(req, res);
    if (url.pathname === "/api/werkstatt") return werkstattHandler(req, res);
    if (url.pathname === "/api/werkstatt-admin") return werkstattAdminHandler(req, res);
    if (url.pathname === "/api/projekt") return projektHandler(req, res);
    if (url.pathname === "/api/hep25") return hep25Handler(req, res);
    if (url.pathname === "/api/hep25-materials") return hep25MaterialsHandler(req, res);
    if (url.pathname === "/api/hep25-spiele") return hep25SpieleHandler(req, res);
    if (url.pathname === "/api/konten") return kontenHandler(req, res);

    let rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).slice(1);
    if (["studio", "karten", "werkstatt", "projekt", "hep25", "konten", "datenschutz"].includes(rel)) rel = rel + ".html"; // meniru cleanUrls di Vercel
    const file = path.join(root, rel);
    if (!file.startsWith(root) || rel.startsWith("api/") || rel.startsWith(".")) {
      res.statusCode = 403;
      return res.end("Forbidden");
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.statusCode = 404;
        return res.end("Not found");
      }
      res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
      res.end(data);
    });
  })
  .listen(PORT, () => console.log(`Website berjalan di http://localhost:${PORT}`));
