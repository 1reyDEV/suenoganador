#!/usr/bin/env node
/* ============================================================
   SUEÑO GANADOR — Servidor + API del panel de administración
   Sin dependencias externas. Requiere Node.js 18+.

   Uso:
     node server.js
     PORT=3000 ADMIN_PASSWORD=miClave node server.js

   - Sirve el sitio estático (index.html, styles.css, assets…).
   - Guarda el contenido editable en content.json.
   - Sube imágenes a assets/uploads/.
   - Protege las rutas de escritura con login por contraseña.
   ============================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8765;
const PASSWORD = process.env.ADMIN_PASSWORD || "sueno2026";
const SESSION_MS = 12 * 60 * 60 * 1000; // 12 horas
const MAX_BODY = 12 * 1024 * 1024;      // 12 MB (imágenes en base64)
const CONTENT_FILE = path.join(ROOT, "content.json");
const UPLOAD_DIR = path.join(ROOT, "assets", "uploads");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

const sessions = new Map();   // token -> expira (ms)
const intentos = new Map();   // ip -> { n, reset }

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function log(...args) {
  console.log("[sueno-ganador]", ...args);
}

function json(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Payload demasiado grande"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const raw = await readBody(req);
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch {
    throw Object.assign(new Error("JSON inválido"), { status: 400 });
  }
}

function parseCookies(req) {
  const out = {};
  (req.headers.cookie || "").split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function sessionToken(req) {
  const token = parseCookies(req).sg_admin;
  if (!token) return null;
  const exp = sessions.get(token);
  if (!exp) return null;
  if (exp < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return token;
}

function requireAuth(req, res) {
  if (sessionToken(req)) return true;
  json(res, 401, { ok: false, error: "Sesión no válida. Inicia sesión de nuevo." });
  return false;
}

function sameSecret(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function clientIp(req) {
  return (req.socket.remoteAddress || "local").replace(/^::ffff:/, "");
}

function loginPermitido(ip) {
  const now = Date.now();
  const reg = intentos.get(ip);
  if (!reg || reg.reset < now) {
    intentos.set(ip, { n: 1, reset: now + 60_000 });
    return true;
  }
  reg.n += 1;
  return reg.n <= 8;
}

function validarContenido(data) {
  if (!data || typeof data !== "object") return "El contenido debe ser un objeto.";
  if (!data.config || typeof data.config !== "object") return "Falta el bloque config.";
  if (!data.rifaActiva || typeof data.rifaActiva !== "object") return "Falta la rifa activa.";
  if (!Array.isArray(data.finalizadas)) return "finalizadas debe ser una lista.";
  if (!Array.isArray(data.rifaActiva.premios)) return "La rifa activa debe tener una lista de premios.";
  if (!Array.isArray(data.rifaActiva.imagenes)) return "La rifa activa debe tener una lista de imágenes.";
  const precio = Number(data.config.precio);
  if (!Number.isFinite(precio) || precio < 0) return "El precio del boleto no es válido.";
  if (Number(data.config.boletosVendidos) < 0) return "Los boletos vendidos no pueden ser negativos.";
  if (Number(data.config.metaBoletos) < 0) return "La meta de boletos no puede ser negativa.";
  return null;
}

function guardarContenido(data) {
  const texto = JSON.stringify(data, null, 2) + "\n";
  const tmp = CONTENT_FILE + ".tmp";
  if (fs.existsSync(CONTENT_FILE)) {
    try { fs.copyFileSync(CONTENT_FILE, CONTENT_FILE + ".bak"); } catch {}
  }
  fs.writeFileSync(tmp, texto, "utf8");
  fs.renameSync(tmp, CONTENT_FILE);
}

const ARCHIVOS_PRIVADOS = new Set(["/server.js", "/package.json", "/content.json.bak", "/content.json.tmp"]);

function servirArchivo(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === "/") rel = "/index.html";
  if (rel === "/admin") rel = "/admin.html";
  if (ARCHIVOS_PRIVADOS.has(rel) || rel.split("/").some(function (p) { return p.startsWith(".") && p.length > 1; })) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("No encontrado");
  }

  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT + path.sep) && file !== ROOT) {
    return json(res, 403, { ok: false, error: "Ruta no permitida" });
  }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end("<h1>404</h1><p>No encontrado.</p>");
    }
    const ext = path.extname(file).toLowerCase();
    const noCache = [".html", ".css", ".js", ".json"].includes(ext);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": noCache ? "no-cache" : "public, max-age=3600"
    });
    fs.createReadStream(file).pipe(res);
  });
}

function guardarImagen(data) {
  const m = /^data:(image\/(png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(data.dataUrl || "");
  if (!m) throw Object.assign(new Error("Formato de imagen no válido (usa JPG, PNG, WEBP o GIF)."), { status: 400 });
  const ext = m[2] === "jpeg" ? "jpg" : m[2];
  const buf = Buffer.from(m[3], "base64");
  if (buf.length > 8 * 1024 * 1024) {
    throw Object.assign(new Error("La imagen supera los 8 MB."), { status: 413 });
  }
  const nombre = Date.now() + "-" + crypto.randomBytes(4).toString("hex") + "." + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, nombre), buf);
  return "assets/uploads/" + nombre;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pathname = url.pathname;
  const method = req.method;

  try {
    /* ---------- API ---------- */
    if (pathname === "/api/login" && method === "POST") {
      const ip = clientIp(req);
      if (!loginPermitido(ip)) {
        return json(res, 429, { ok: false, error: "Demasiados intentos. Espera un minuto." });
      }
      const body = await readJson(req);
      if (!sameSecret(body.password || "", PASSWORD)) {
        return json(res, 401, { ok: false, error: "Contraseña incorrecta." });
      }
      const token = crypto.randomBytes(32).toString("hex");
      sessions.set(token, Date.now() + SESSION_MS);
      res.setHeader("Set-Cookie",
        "sg_admin=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + Math.floor(SESSION_MS / 1000));
      return json(res, 200, { ok: true });
    }

    if (pathname === "/api/logout" && method === "POST") {
      const token = sessionToken(req);
      if (token) sessions.delete(token);
      res.setHeader("Set-Cookie", "sg_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
      return json(res, 200, { ok: true });
    }

    if (pathname === "/api/session" && method === "GET") {
      return json(res, 200, { ok: true, autenticado: Boolean(sessionToken(req)) });
    }

    if (pathname === "/api/content" && method === "GET") {
      const raw = fs.existsSync(CONTENT_FILE) ? fs.readFileSync(CONTENT_FILE, "utf8") : "{}";
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(raw);
    }

    if (pathname === "/api/content" && method === "PUT") {
      if (!requireAuth(req, res)) return;
      const body = await readJson(req);
      const err = validarContenido(body);
      if (err) return json(res, 400, { ok: false, error: err });
      guardarContenido(body);
      log("Contenido guardado en content.json");
      return json(res, 200, { ok: true });
    }

    if (pathname === "/api/upload" && method === "POST") {
      if (!requireAuth(req, res)) return;
      const body = await readJson(req);
      const ruta = guardarImagen(body);
      log("Imagen subida:", ruta);
      return json(res, 200, { ok: true, path: ruta });
    }

    if (pathname.startsWith("/api/")) {
      return json(res, 404, { ok: false, error: "Ruta de API no encontrada." });
    }

    /* ---------- Sitio estático ---------- */
    if (method !== "GET" && method !== "HEAD") {
      return json(res, 405, { ok: false, error: "Método no permitido." });
    }
    servirArchivo(req, res, pathname);
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    json(res, status, { ok: false, error: err.message || "Error interno" });
  }
});

server.listen(PORT, () => {
  log(`Sitio:  http://localhost:${PORT}`);
  log(`Panel:  http://localhost:${PORT}/admin`);
  log(`Contraseña del panel: ${process.env.ADMIN_PASSWORD ? "(definida con ADMIN_PASSWORD)" : PASSWORD}`);
  log("Consejo: cambia la contraseña con la variable ADMIN_PASSWORD.");
});
