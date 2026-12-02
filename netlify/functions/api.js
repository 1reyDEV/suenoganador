"use strict";

/* ============================================================
   SUEÑO GANADOR — API serverless para Netlify Functions
   Guarda content.json y las imágenes en Netlify Blobs.

   Endpoints (mismos que usa el panel actual):
     POST /api/login
     POST /api/logout
     GET  /api/session
     GET  /api/content
     PUT  /api/content
     POST /api/upload
     GET  /api/media/<archivo>

   Variables de entorno:
     ADMIN_PASSWORD  contraseña del panel
     AUTH_SECRET     clave para firmar la cookie de sesión
   ============================================================ */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { getStore } = require("@netlify/blobs");

const STORE_NAME = process.env.BLOBS_STORE || "sueno-ganador";
const SESSION_MS = 12 * 60 * 60 * 1000; // 12 horas
const MAX_IMAGE = 4 * 1024 * 1024;      // 4 MB (Netlify limita la petición a ~6 MB)
const MAX_BODY = 6 * 1024 * 1024;
const COOKIE = "sg_admin";
const BACKUPS_MAX = 10;

const intentos = new Map(); // ip -> { n, reset }

/* ---------- Respuestas ---------- */
function json(statusCode, data, extraHeaders) {
  return {
    statusCode,
    headers: Object.assign(
      {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      },
      extraHeaders || {}
    ),
    body: JSON.stringify(data)
  };
}

function error(statusCode, mensaje) {
  return json(statusCode, { ok: false, error: mensaje });
}

/* ---------- Utilidades ---------- */
function store() {
  return getStore({ name: STORE_NAME });
}

function rutaApi(event) {
  let pathname = "";

  try {
    pathname = new URL(event.rawUrl).pathname;
  } catch (e) { /* rawUrl no disponible */ }

  if (!pathname) pathname = event.path || "/";

  pathname = pathname.replace(/^\/\.netlify\/functions\/api/, "");
  if (!pathname.startsWith("/api")) {
    pathname = "/api" + (pathname.startsWith("/") ? pathname : "/" + pathname);
  }
  return pathname.replace(/\/+$/, "") || "/api";
}

function cabeceras(event) {
  const out = {};
  for (const k of Object.keys(event.headers || {})) {
    out[k.toLowerCase()] = event.headers[k];
  }
  return out;
}

function ipCliente(event) {
  const h = cabeceras(event);
  return String(
    h["x-nf-client-connection-ip"] ||
    (h["x-forwarded-for"] || "").split(",")[0] ||
    "local"
  ).trim();
}

function permitirIntento(ip) {
  const ahora = Date.now();
  const reg = intentos.get(ip);
  if (!reg || reg.reset < ahora) {
    intentos.set(ip, { n: 1, reset: ahora + 60_000 });
    return true;
  }
  reg.n += 1;
  return reg.n <= 8;
}

function cuerpo(event) {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body || "", "base64")
    : Buffer.from(event.body || "", "utf8");
  if (raw.length > MAX_BODY) {
    throw Object.assign(new Error("La petición es demasiado grande."), { status: 413 });
  }
  return raw;
}

function leerJson(event) {
  const raw = cuerpo(event);
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString("utf8"));
  } catch (e) {
    throw Object.assign(new Error("JSON inválido."), { status: 400 });
  }
}

function cookies(event) {
  const out = {};
  const raw = cabeceras(event).cookie || "";
  raw.split(";").forEach(function (part) {
    const i = part.indexOf("=");
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function compararSeguro(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function secreto() {
  return process.env.AUTH_SECRET ||
    ((process.env.ADMIN_PASSWORD || "sueno2026") + "::sueno-ganador-netlify");
}

function firmar(valor) {
  return crypto.createHmac("sha256", secreto()).update(valor).digest("base64url");
}

function crearToken() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + SESSION_MS })).toString("base64url");
  return payload + "." + firmar(payload);
}

function tokenValido(token) {
  if (!token || typeof token !== "string") return false;
  const partes = token.split(".");
  if (partes.length !== 2) return false;
  const esperado = firmar(partes[0]);
  if (esperado.length !== partes[1].length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(partes[1]))) return false;

  try {
    const data = JSON.parse(Buffer.from(partes[0], "base64url").toString("utf8"));
    return Number(data.exp) > Date.now();
  } catch (e) {
    return false;
  }
}

function autenticado(event) {
  return tokenValido(cookies(event)[COOKIE]);
}

function cookieSesion(event, token) {
  const h = cabeceras(event);
  const proto = (h["x-forwarded-proto"] || "https").split(",")[0].trim();
  const secure = proto === "https" ? "; Secure" : "";
  if (!token) {
    return COOKIE + "=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" + secure;
  }
  return COOKIE + "=" + token + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
    Math.floor(SESSION_MS / 1000) + secure;
}

/* ---------- Contenido ---------- */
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

function contenidoRepo() {
  const candidatos = [
    path.join(process.cwd(), "content.json"),
    path.join(__dirname, "content.json"),
    path.join(__dirname, "../../content.json"),
    path.join(__dirname, "../../../content.json")
  ];
  for (const archivo of candidatos) {
    try {
      const data = JSON.parse(fs.readFileSync(archivo, "utf8"));
      if (data && data.config && data.rifaActiva) return data;
    } catch (e) { /* siguiente ruta */ }
  }
  return null;
}

async function leerContenido() {
  try {
    const data = await store().get("content.json", { type: "json" });
    if (data) return data;
  } catch (e) { /* sin blob todavía */ }
  return contenidoRepo();
}

async function guardarContenido(data) {
  const s = store();
  let anterior = null;
  try {
    anterior = await s.get("content.json", { type: "json" });
  } catch (e) { /* sin versión previa */ }

  await s.setJSON("content.json", data);

  if (anterior) {
    try {
      const clave = "backups/" + new Date().toISOString().replace(/[:.]/g, "-") + ".json";
      await s.setJSON(clave, anterior);
      const lista = await s.list({ prefix: "backups/" });
      const claves = lista.blobs.map(function (b) { return b.key; }).sort();
      const sobran = claves.slice(0, Math.max(0, claves.length - BACKUPS_MAX));
      for (const k of sobran) await s.delete(k);
    } catch (e) { /* el respaldo no debe impedir guardar */ }
  }
}

/* ---------- Imágenes ---------- */
async function guardarImagen(data) {
  const m = /^data:(image\/(png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/.exec(data.dataUrl || "");
  if (!m) {
    throw Object.assign(new Error("Formato de imagen no válido (usa JPG, PNG, WEBP o GIF)."), { status: 400 });
  }
  const ext = m[2] === "jpeg" ? "jpg" : m[2];
  const buf = Buffer.from(m[3], "base64");
  if (buf.length > MAX_IMAGE) {
    throw Object.assign(new Error("La imagen supera los 4 MB. Usa una más liviana."), { status: 413 });
  }
  const nombre = Date.now() + "-" + crypto.randomBytes(4).toString("hex") + "." + ext;
  const archivo = new Blob([buf], { type: m[1] });
  await store().set("media/" + nombre, archivo, { metadata: { contentType: m[1] } });
  return "/api/media/" + nombre;
}

async function servirImagen(ruta) {
  const nombre = decodeURIComponent(ruta.slice("/api/media/".length));
  if (!/^[A-Za-z0-9._-]+$/.test(nombre)) {
    return error(400, "Imagen no válida.");
  }
  const r = await store().getWithMetadata("media/" + nombre, { type: "arrayBuffer" });
  if (!r) return error(404, "Imagen no encontrada.");

  const tipo = (r.metadata && r.metadata.contentType) || "application/octet-stream";
  return {
    statusCode: 200,
    headers: {
      "Content-Type": tipo,
      "Cache-Control": "public, max-age=31536000, immutable"
    },
    body: Buffer.from(r.data).toString("base64"),
    isBase64Encoded: true
  };
}

/* ---------- Handler ---------- */
exports.handler = async function (event) {
  const ruta = rutaApi(event);
  const metodo = event.httpMethod;

  try {
    /* Login */
    if (ruta === "/api/login" && metodo === "POST") {
      const ip = ipCliente(event);
      if (!permitirIntento(ip)) {
        return error(429, "Demasiados intentos. Espera un minuto.");
      }
      const body = leerJson(event);
      const clave = process.env.ADMIN_PASSWORD || "sueno2026";
      if (!compararSeguro(body.password || "", clave)) {
        return error(401, "Contraseña incorrecta.");
      }
      return json(200, { ok: true }, {
        "Set-Cookie": cookieSesion(event, crearToken())
      });
    }

    /* Logout */
    if (ruta === "/api/logout" && metodo === "POST") {
      return json(200, { ok: true }, {
        "Set-Cookie": cookieSesion(event, "")
      });
    }

    /* Sesión */
    if (ruta === "/api/session" && metodo === "GET") {
      return json(200, { ok: true, autenticado: autenticado(event) });
    }

    /* Contenido */
    if (ruta === "/api/content" && metodo === "GET") {
      const data = await leerContenido();
      if (!data) return error(404, "Todavía no hay contenido guardado.");
      return json(200, data);
    }

    if (ruta === "/api/content" && metodo === "PUT") {
      if (!autenticado(event)) {
        return error(401, "Sesión no válida. Inicia sesión de nuevo.");
      }
      const body = leerJson(event);
      const err = validarContenido(body);
      if (err) return error(400, err);
      await guardarContenido(body);
      return json(200, { ok: true });
    }

    /* Subida de imágenes */
    if (ruta === "/api/upload" && metodo === "POST") {
      if (!autenticado(event)) {
        return error(401, "Sesión no válida. Inicia sesión de nuevo.");
      }
      const body = leerJson(event);
      const rutaImagen = await guardarImagen(body);
      return json(200, { ok: true, path: rutaImagen });
    }

    /* Imágenes guardadas */
    if (ruta.startsWith("/api/media/") && metodo === "GET") {
      return await servirImagen(ruta);
    }

    if (ruta.startsWith("/api/")) {
      return error(404, "Ruta de API no encontrada.");
    }

    return error(404, "No encontrado.");
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error("[sueno-ganador]", err);
    return error(status, err.message || "Error interno.");
  }
};
