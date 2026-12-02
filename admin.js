/* ============================================================
   SUEÑO GANADOR — Panel de administración
   Edita content.json a través de la API del servidor o, en modo
   estático, descarga un content.json actualizado para publicar.
   ============================================================ */
"use strict";

const $ = (s, ctx) => (ctx || document).querySelector(s);
const $$ = (s, ctx) => Array.from((ctx || document).querySelectorAll(s));
const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

let contenido = null;
let original = null;
let modo = "estatico";     // "servidor" | "estatico"
let tab = "general";
let dirty = false;
let guardando = false;

const clone = (o) => JSON.parse(JSON.stringify(o));

/* ---------- Estado / avisos ---------- */
function setStatus(texto, tipo) {
  const el = $("#save-status");
  if (!el) return;
  el.textContent = texto;
  el.className = "admin-status" + (tipo ? " " + tipo : "");
}

function marcarSucio() {
  dirty = true;
  setStatus("Cambios sin guardar", "dirty");
}

function setPath(obj, path, value) {
  const partes = path.split(".");
  let actual = obj;
  for (let i = 0; i < partes.length - 1; i++) {
    if (actual[partes[i]] == null) return;
    actual = actual[partes[i]];
  }
  actual[partes[partes.length - 1]] = value;
}

function mover(arr, i, dir) {
  const j = i + dir;
  if (!Array.isArray(arr) || j < 0 || j >= arr.length) return false;
  const tmp = arr[i];
  arr[i] = arr[j];
  arr[j] = tmp;
  return true;
}

/* ---------- API ---------- */
async function cargarContenido() {
  const rutas = modo === "servidor" ? ["api/content"] : ["content.json", "api/content"];
  for (const ruta of rutas) {
    try {
      const r = await fetch(ruta, { cache: "no-store" });
      if (!r.ok) continue;
      const data = await r.json();
      if (data && data.config && data.rifaActiva) return data;
    } catch (e) { /* siguiente opción */ }
  }
  throw new Error("No se pudo cargar el contenido del sitio.");
}

async function apiJson(url, opciones) {
  const r = await fetch(url, Object.assign({ credentials: "same-origin" }, opciones || {}));
  let data = {};
  try { data = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error(data.error || "Error del servidor (" + r.status + ")");
  return data;
}

/* ---------- Arranque ---------- */
(async function iniciar() {
  const forzarLocal = new URLSearchParams(location.search).get("local") === "1";

  if (!forzarLocal) {
    try {
      const ses = await apiJson("api/session");
      modo = "servidor";
      $("#btn-logout").hidden = !ses.autenticado;
      if (ses.autenticado) await abrirPanel();
      else mostrarLogin();
      return;
    } catch (e) {
      /* sin API: seguimos en modo estático */
    }
  }

  modo = "estatico";
  try { await abrirPanel(); }
  catch (err) {
    mostrarLogin();
    $("#login-msg").textContent = err.message;
  }
})();

function mostrarLogin() {
  $("#admin-cargando").hidden = true;
  $("#login-view").hidden = false;
  $("#panel-view").hidden = true;
  $("#admin-pass").focus();
}

async function abrirPanel() {
  const hashTab = (location.hash || "").replace("#", "");
  if (["general", "activa", "finalizadas"].includes(hashTab)) tab = hashTab;
  contenido = await cargarContenido();
  original = clone(contenido);
  $("#admin-cargando").hidden = true;
  $("#login-view").hidden = true;
  $("#panel-view").hidden = false;

  const nota = $("#modo-nota");
  const banner = $("#admin-banner");
  if (modo === "servidor") {
    nota.textContent = "Conectado al servidor · los cambios se publican al guardar.";
    banner.hidden = true;
  } else {
    nota.textContent = "Modo archivo · los cambios se guardan en este navegador.";
    banner.hidden = false;
    banner.className = "admin-banner";
    banner.innerHTML = "⚠️ <b>Modo estático.</b> No se encontró la API del servidor. Puedes editar todo, pero al guardar se descargará un <b>content.json</b> actualizado: súbelo a tu hosting para publicar los cambios.";
  }
  $("#btn-logout").hidden = modo !== "servidor";

  renderTab();
  setStatus("Sin cambios");
  window.addEventListener("beforeunload", function (e) {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = "";
  });
}

/* ---------- Campos ---------- */
function campo(opciones) {
  const tipo = opciones.type || "text";
  const id = "f-" + opciones.path.replace(/\./g, "-");
  const full = opciones.full ? " full" : "";
  let control = "";

  if (tipo === "textarea") {
    control = '<textarea class="adm-textarea" id="' + id + '" data-bind="' + esc(opciones.path) + '"' +
      (opciones.rows ? ' rows="' + opciones.rows + '"' : "") +
      ' placeholder="' + esc(opciones.placeholder || "") + '">' + esc(opciones.value) + '</textarea>';
  } else if (tipo === "select") {
    control = '<select class="adm-select" id="' + id + '" data-bind="' + esc(opciones.path) + '">' +
      (opciones.opciones || []).map(function (o) {
        return '<option value="' + esc(o.valor) + '"' + (String(o.valor) === String(opciones.value) ? " selected" : "") + '>' + esc(o.texto) + '</option>';
      }).join("") + '</select>';
  } else {
    const attrs = [];
    if (tipo === "number") {
      attrs.push('inputmode="numeric"');
      if (opciones.min != null) attrs.push('min="' + opciones.min + '"');
      if (opciones.max != null) attrs.push('max="' + opciones.max + '"');
      if (opciones.step != null) attrs.push('step="' + opciones.step + '"');
    }
    control = '<input class="adm-input" type="' + tipo + '" id="' + id + '" data-bind="' + esc(opciones.path) + '" value="' +
      esc(opciones.value == null ? "" : opciones.value) + '" placeholder="' + esc(opciones.placeholder || "") + '" ' +
      attrs.join(" ") + '>';
  }

  return '<div class="adm-field' + full + '">' +
    '<label for="' + id + '">' + esc(opciones.label) + '</label>' +
    control +
    (opciones.help ? '<span class="adm-help">' + esc(opciones.help) + '</span>' : "") +
    '</div>';
}

function fotoControl(etiqueta, src, opciones) {
  const fi = opciones.fi != null ? ' data-fi="' + opciones.fi + '"' : "";
  const gi = opciones.gi != null ? ' data-gi="' + opciones.gi + '"' : "";
  const upload = opciones.upload;
  return '<div class="adm-field full">' +
    '<label>' + esc(etiqueta) + '</label>' +
    '<div class="adm-photo-row">' +
      '<div class="adm-photo-thumb' + (src ? "" : " vacio") + '">' +
        (src ? '<img src="' + esc(src) + '" alt="">' : "Sin imagen") +
      '</div>' +
      '<label class="adm-btn adm-btn-mini">⬆ Subir imagen' +
        '<input type="file" accept="image/*" data-upload="' + upload + '"' + fi + gi + ' style="display:none">' +
      '</label>' +
      (src ? '<button type="button" class="adm-btn adm-btn-mini adm-btn-peligro" data-action="' +
        (upload === "flyer" ? "flyer-del" : "win-foto-del") + '"' + fi + gi + '>Quitar</button>' : "") +
    '</div>' +
    (opciones.help ? '<span class="adm-help">' + esc(opciones.help) + '</span>' : "") +
  '</div>';
}

/* ---------- Pestaña General ---------- */
function renderGeneral() {
  const c = contenido.config;
  const pct = Number(c.metaBoletos) > 0
    ? Math.max(0, Math.min(100, Math.round((Number(c.boletosVendidos) || 0) / Number(c.metaBoletos) * 100)))
    : 0;

  $("#tab-general").innerHTML =
    '<div class="adm-panel">' +
      '<div class="adm-panel-head">' +
        '<div><h2>Ajustes del sorteo</h2><p class="adm-sub">Precio, contacto, fecha y porcentaje de boletos vendidos.</p></div>' +
        '<div class="adm-panel-head-actions"><a class="adm-btn" href="index.html" target="_blank" rel="noopener">👁 Ver sitio</a></div>' +
      '</div>' +
      '<div class="adm-grid">' +
        campo({ path: "config.precio", label: "Precio del boleto (RD$)", type: "number", value: c.precio, min: 0, step: 1 }) +
        campo({ path: "config.metaBoletos", label: "Meta de boletos", type: "number", value: c.metaBoletos, min: 0, step: 1, help: "Total de boletos previstos para calcular el porcentaje." }) +
        campo({ path: "config.boletosVendidos", label: "Boletos vendidos", type: "number", value: c.boletosVendidos, min: 0, step: 1, help: "Se usa para la barra de progreso del sitio." }) +
        '<div class="adm-field"><label>Porcentaje que verá el público</label>' +
          '<div class="barra" style="height:26px"><div style="width:' + pct + '%"></div></div>' +
          '<span class="adm-help"><b id="pct-preview" style="color:#8fc2ff">' + pct + '%</b> vendido de la meta.</span>' +
        '</div>' +
        campo({ path: "config.whatsapp", label: "WhatsApp (solo números, con código de país)", value: c.whatsapp, placeholder: "18295021528" }) +
        campo({ path: "config.whatsappTexto", label: "WhatsApp que se muestra", value: c.whatsappTexto, placeholder: "829-502-1528" }) +
        campo({ path: "config.instagram", label: "Instagram (sin @)", value: c.instagram, placeholder: "suenoganadorrd" }) +
        campo({ path: "config.fechaSorteo", label: "Fecha y hora del sorteo", type: "datetime-local", value: c.fechaSorteo, help: "Déjala vacía para mostrar «fecha por anunciar»." }) +
        campo({ path: "config.oferta5", label: "Boletos gratis por cada 5 pagados", type: "number", value: c.oferta5, min: 0, step: 1 }) +
        campo({ path: "config.oferta10", label: "Boletos gratis por cada 10 pagados", type: "number", value: c.oferta10, min: 0, step: 1 }) +
        campo({ path: "config.heroAyuda", label: "Frase bajo el título", value: c.heroAyuda, full: true }) +
      '</div>' +
    '</div>' +
    '<div class="adm-panel">' +
      '<div class="adm-panel-head"><div><h2>Publicación</h2><p class="adm-sub">Cómo se aplican los cambios.</p></div></div>' +
      '<p class="adm-help" style="font-size:13px;line-height:1.7">' +
        (modo === "servidor"
          ? "Al pulsar <b>Guardar cambios</b> se actualiza <code>content.json</code> en el servidor y el sitio público lo muestra al instante. Se guarda una copia de seguridad en <code>content.json.bak</code>."
          : "En modo estático, <b>Guardar cambios</b> descarga un <code>content.json</code> con todo (incluidas las imágenes subidas). Reemplaza el archivo del hosting para publicar. También se conserva un borrador en este navegador.") +
      '</p>' +
    '</div>';
}

/* ---------- Pestaña Rifa activa ---------- */
function renderActiva() {
  const r = contenido.rifaActiva;
  const imgs = r.imagenes || [];

  const imagenesHtml = imgs.map(function (src, i) {
    return '<div class="adm-image-cell">' +
      '<div class="adm-image"><img src="' + esc(src) + '" alt="">' +
        '<span class="adm-image-badge">' + (i === 0 ? "Principal" : i + 1) + '</span></div>' +
      '<div class="adm-image-actions">' +
        '<button type="button" class="adm-btn adm-btn-mini" data-action="img-up" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + '>↑</button>' +
        '<button type="button" class="adm-btn adm-btn-mini" data-action="img-down" data-i="' + i + '"' + (i === imgs.length - 1 ? " disabled" : "") + '>↓</button>' +
        '<button type="button" class="adm-btn adm-btn-mini adm-btn-peligro" data-action="img-del" data-i="' + i + '">Quitar</button>' +
      '</div>' +
    '</div>';
  }).join("");

  const premiosHtml = (r.premios || []).map(function (p, i) {
    return '<div class="adm-row">' +
      '<span class="adm-num">' + (i + 1) + '.</span>' +
      '<input class="adm-input" data-bind="rifaActiva.premios.' + i + '" value="' + esc(p) + '" placeholder="Ej.: 🏍️ YZ 85 2024">' +
      '<div class="adm-row-actions">' +
        '<button type="button" class="adm-btn adm-btn-icon" data-action="premio-up" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + '>↑</button>' +
        '<button type="button" class="adm-btn adm-btn-icon" data-action="premio-down" data-i="' + i + '"' + (i === (r.premios || []).length - 1 ? " disabled" : "") + '>↓</button>' +
        '<button type="button" class="adm-btn adm-btn-icon adm-btn-peligro" data-action="premio-del" data-i="' + i + '">✕</button>' +
      '</div>' +
    '</div>';
  }).join("");

  $("#tab-activa").innerHTML =
    '<div class="adm-panel">' +
      '<div class="adm-panel-head"><div><h2>Rifa activa</h2><p class="adm-sub">Título, fotos, video y premios que se muestran ahora.</p></div></div>' +
      '<div class="adm-grid">' +
        campo({ path: "rifaActiva.etiqueta", label: "Etiqueta superior", value: r.etiqueta }) +
        campo({ path: "rifaActiva.titulo", label: "Título de la rifa", value: r.titulo, full: true }) +
        campo({ path: "rifaActiva.videoTitulo", label: "Título del video", value: r.videoTitulo }) +
        campo({ path: "rifaActiva.video", label: "Ruta o URL del video", value: r.video, help: "Ej.: assets/mi-video.mp4. Déjala vacía para ocultar el video." }) +
        campo({ path: "rifaActiva.notaGanadores", label: "Texto de ganadores", value: r.notaGanadores, type: "textarea", full: true, rows: 2 }) +
      '</div>' +
      '<label class="adm-check" style="margin-top:14px">' +
        '<input type="checkbox" data-bind="rifaActiva.premioMayor"' + (r.premioMayor !== false ? " checked" : "") + '>' +
        'Resaltar el primer premio como «PREMIO MAYOR»' +
      '</label>' +

      '<div class="adm-subhead">Imágenes de la galería <span class="adm-help">La primera es la principal</span></div>' +
      '<div class="adm-images">' + imagenesHtml +
        '<label class="adm-image-add"><span>＋</span>Agregar imágenes' +
          '<input type="file" accept="image/*" multiple data-upload="activa">' +
        '</label>' +
      '</div>' +

      '<div class="adm-subhead">Premios de la rifa' +
        '<button type="button" class="adm-btn adm-btn-mini" data-action="premio-add">＋ Añadir premio</button>' +
      '</div>' +
      '<div class="adm-rows">' + (premiosHtml || '<p class="adm-help">Aún no hay premios. Agrega el primero.</p>') + '</div>' +
    '</div>';
}

/* ---------- Pestaña Rifas finalizadas ---------- */
function renderFinalizadas() {
  const lista = contenido.finalizadas || [];

  const html = lista.map(function (f, fi) {
    const premios = (f.premios || []).map(function (p, i) {
      return '<div class="adm-row">' +
        '<span class="adm-num">' + (i + 1) + '.</span>' +
        '<input class="adm-input" data-bind="finalizadas.' + fi + '.premios.' + i + '" value="' + esc(p) + '" placeholder="Premio">' +
        '<div class="adm-row-actions">' +
          '<button type="button" class="adm-btn adm-btn-icon" data-action="fin-premio-up" data-fi="' + fi + '" data-i="' + i + '"' + (i === 0 ? " disabled" : "") + '>↑</button>' +
          '<button type="button" class="adm-btn adm-btn-icon" data-action="fin-premio-down" data-fi="' + fi + '" data-i="' + i + '"' + (i === (f.premios || []).length - 1 ? " disabled" : "") + '>↓</button>' +
          '<button type="button" class="adm-btn adm-btn-icon adm-btn-peligro" data-action="fin-premio-del" data-fi="' + fi + '" data-i="' + i + '">✕</button>' +
        '</div>' +
      '</div>';
    }).join("");

    const ganadores = (f.ganadores || []).map(function (g, gi) {
      return '<div class="adm-ganador">' +
        '<div class="adm-ganador-head"><span>Ganador ' + (gi + 1) + '</span>' +
          '<button type="button" class="adm-btn adm-btn-mini adm-btn-peligro" data-action="win-del" data-fi="' + fi + '" data-gi="' + gi + '">Eliminar</button>' +
        '</div>' +
        '<div class="adm-grid">' +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".nombre", label: "Nombre del ganador", value: g.nombre, placeholder: "Nombre y apellido", full: true, help: "Si lo dejas vacío se muestra la etiqueta y el lugar." }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".etiqueta", label: "Etiqueta", value: g.etiqueta || "Ganador", placeholder: "Ganador / Ganadora" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".puesto", label: "Puesto", type: "select", value: g.puesto || (gi + 1), opciones: [
            { valor: 1, texto: "1.º — Primer lugar" }, { valor: 2, texto: "2.º — Segundo lugar" },
            { valor: 3, texto: "3.º — Tercer lugar" }, { valor: 4, texto: "4.º — Cuarto lugar" },
            { valor: 5, texto: "5.º — Quinto lugar" }, { valor: 6, texto: "6.º — Sexto lugar" },
            { valor: 7, texto: "7.º — Séptimo lugar" }, { valor: 8, texto: "8.º — Octavo lugar" },
            { valor: 9, texto: "9.º — Noveno lugar" }, { valor: 10, texto: "10.º — Décimo lugar" }
          ] }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".premio", label: "Premio", value: g.premio, placeholder: "🏆 Premio entregado" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".boleto", label: "Número de boleto", value: g.boleto, placeholder: "Ej.: 04587" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".enlace", label: "Enlace de la boleta (opcional)", value: g.enlace, placeholder: "https://…", help: "Vacío: «Ver boleta» abre una ficha con los datos." }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".lugar", label: "Lugar / procedencia", value: g.lugar, placeholder: "Cotuí" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".fecha", label: "Fecha de entrega", value: g.fecha, placeholder: "Entregada el…" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".nota", label: "Nota", value: g.nota, full: true, placeholder: "Detalle opcional" }) +
          fotoControl("Foto del ganador", g.foto, { upload: "win", fi: fi, gi: gi, help: "Sin foto se muestra un avatar con sus iniciales o el emoji." }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".emoji", label: "Emoji (sin foto ni nombre)", value: g.emoji, placeholder: "💵" }) +
          campo({ path: "finalizadas." + fi + ".ganadores." + gi + ".texto", label: "Texto (sin foto)", value: g.texto, placeholder: "RD$25,000" }) +
        '</div>' +
      '</div>';
    }).join("");

    return '<div class="adm-fin">' +
      '<div class="adm-fin-head">' +
        '<strong><span>' + (fi + 1) + '. ' + esc(f.titulo || "Rifa finalizada") + '</span></strong>' +
        '<div class="adm-fin-actions">' +
          '<button type="button" class="adm-btn adm-btn-mini" data-action="fin-up" data-fi="' + fi + '"' + (fi === 0 ? " disabled" : "") + '>↑</button>' +
          '<button type="button" class="adm-btn adm-btn-mini" data-action="fin-down" data-fi="' + fi + '"' + (fi === lista.length - 1 ? " disabled" : "") + '>↓</button>' +
          '<button type="button" class="adm-btn adm-btn-mini adm-btn-peligro" data-action="fin-del" data-fi="' + fi + '">Eliminar rifa</button>' +
        '</div>' +
      '</div>' +
      '<div class="adm-fin-body">' +
        '<div class="adm-grid">' +
          campo({ path: "finalizadas." + fi + ".titulo", label: "Título", value: f.titulo, full: true }) +
          campo({ path: "finalizadas." + fi + ".meta", label: "Texto de fecha / resumen", value: f.meta, type: "textarea", rows: 2, full: true }) +
          campo({ path: "finalizadas." + fi + ".nota", label: "Nota final", value: f.nota, type: "textarea", rows: 2, full: true, placeholder: "Mira las entregas en Instagram @suenoganadorrd" }) +
          fotoControl("Flyer / foto principal", f.flyer, { upload: "flyer", fi: fi }) +
        '</div>' +

        '<div class="adm-subhead">Premios de esta rifa' +
          '<button type="button" class="adm-btn adm-btn-mini" data-action="fin-premio-add" data-fi="' + fi + '">＋ Añadir premio</button>' +
        '</div>' +
        '<div class="adm-rows">' + (premios || '<p class="adm-help">Sin premios.</p>') + '</div>' +

        '<div class="adm-subhead">Ganadores' +
          '<button type="button" class="adm-btn adm-btn-mini" data-action="win-add" data-fi="' + fi + '">＋ Añadir ganador</button>' +
        '</div>' +
        (ganadores || '<p class="adm-help">Sin ganadores publicados.</p>') +
      '</div>' +
    '</div>';
  }).join("");

  $("#tab-finalizadas").innerHTML =
    '<div class="adm-panel">' +
      '<div class="adm-panel-head">' +
        '<div><h2>Rifas finalizadas</h2><p class="adm-sub">Historial de premios entregados y ganadores.</p></div>' +
        '<div class="adm-panel-head-actions"><button type="button" class="adm-btn adm-btn-primario" data-action="fin-add">＋ Nueva rifa finalizada</button></div>' +
      '</div>' +
      (html || '<p class="adm-help">Todavía no hay rifas finalizadas.</p>') +
    '</div>';
}

/* ---------- Render por pestaña ---------- */
function renderTab() {
  $$(".admin-tab-btn").forEach(function (b) {
    const act = b.getAttribute("data-tab") === tab;
    b.classList.toggle("activo", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });
  ["general", "activa", "finalizadas"].forEach(function (t) {
    const el = $("#tab-" + t);
    if (el) el.hidden = t !== tab;
  });

  if (tab === "general") renderGeneral();
  if (tab === "activa") renderActiva();
  if (tab === "finalizadas") renderFinalizadas();

  if (dirty) setStatus("Cambios sin guardar", "dirty");
}

/* ---------- Eventos: pestañas ---------- */
$$(".admin-tab-btn").forEach(function (b) {
  b.addEventListener("click", function () {
    tab = b.getAttribute("data-tab");
    try { history.replaceState(null, "", "#" + tab); } catch (e) {}
    renderTab();
  });
});

/* ---------- Eventos: campos ---------- */
function alEditar(e) {
  const el = e.target.closest("[data-bind]");
  if (!el) return;
  let valor;
  if (el.type === "checkbox") valor = el.checked;
  else if (el.type === "number") valor = el.value === "" ? 0 : Number(el.value);
  else valor = el.value;

  setPath(contenido, el.getAttribute("data-bind"), valor);
  marcarSucio();

  const path = el.getAttribute("data-bind");
  if (path === "config.metaBoletos" || path === "config.boletosVendidos") {
    const c = contenido.config;
    const pct = Number(c.metaBoletos) > 0
      ? Math.max(0, Math.min(100, Math.round((Number(c.boletosVendidos) || 0) / Number(c.metaBoletos) * 100)))
      : 0;
    const prev = $("#pct-preview");
    if (prev) prev.textContent = pct + "%";
    const barra = $("#pct-preview") && $("#pct-preview").closest(".adm-field").querySelector(".barra > div");
    if (barra) barra.style.width = pct + "%";
  }
}
document.addEventListener("input", alEditar);
document.addEventListener("change", alEditar);

/* ---------- Eventos: acciones ---------- */
document.addEventListener("click", function (e) {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const accion = btn.getAttribute("data-action");
  const i = Number(btn.getAttribute("data-i"));
  const fi = Number(btn.getAttribute("data-fi"));
  const gi = Number(btn.getAttribute("data-gi"));
  const activa = contenido.rifaActiva;
  let render = null;

  switch (accion) {
    case "premio-add":
      activa.premios.push("");
      render = renderActiva;
      break;
    case "premio-del":
      if (activa.premios.length <= 0) return;
      activa.premios.splice(i, 1);
      render = renderActiva;
      break;
    case "premio-up":
      mover(activa.premios, i, -1);
      render = renderActiva;
      break;
    case "premio-down":
      mover(activa.premios, i, 1);
      render = renderActiva;
      break;

    case "img-del":
      activa.imagenes.splice(i, 1);
      render = renderActiva;
      break;
    case "img-up":
      mover(activa.imagenes, i, -1);
      render = renderActiva;
      break;
    case "img-down":
      mover(activa.imagenes, i, 1);
      render = renderActiva;
      break;

    case "fin-add": {
      const nueva = {
        id: "rifa-" + Date.now(),
        titulo: "NUEVA RIFA FINALIZADA",
        meta: "",
        flyer: "",
        premios: [""],
        ganadores: [],
        nota: ""
      };
      contenido.finalizadas.push(nueva);
      render = renderFinalizadas;
      break;
    }
    case "fin-del":
      if (!confirm("¿Eliminar esta rifa finalizada y sus ganadores?")) return;
      contenido.finalizadas.splice(fi, 1);
      render = renderFinalizadas;
      break;
    case "fin-up":
      mover(contenido.finalizadas, fi, -1);
      render = renderFinalizadas;
      break;
    case "fin-down":
      mover(contenido.finalizadas, fi, 1);
      render = renderFinalizadas;
      break;

    case "fin-premio-add":
      contenido.finalizadas[fi].premios.push("");
      render = renderFinalizadas;
      break;
    case "fin-premio-del":
      contenido.finalizadas[fi].premios.splice(i, 1);
      render = renderFinalizadas;
      break;
    case "fin-premio-up":
      mover(contenido.finalizadas[fi].premios, i, -1);
      render = renderFinalizadas;
      break;
    case "fin-premio-down":
      mover(contenido.finalizadas[fi].premios, i, 1);
      render = renderFinalizadas;
      break;

    case "win-add": {
      const lista = contenido.finalizadas[fi].ganadores;
      lista.push({
        etiqueta: "Ganador", nombre: "", puesto: lista.length + 1,
        premio: "", boleto: "", enlace: "", lugar: "", fecha: "",
        nota: "", foto: "", emoji: "", texto: ""
      });
      render = renderFinalizadas;
      break;
    }
    case "win-del":
      if (!confirm("¿Eliminar este ganador?")) return;
      contenido.finalizadas[fi].ganadores.splice(gi, 1);
      render = renderFinalizadas;
      break;
    case "win-foto-del":
      contenido.finalizadas[fi].ganadores[gi].foto = "";
      render = renderFinalizadas;
      break;
    case "flyer-del":
      contenido.finalizadas[fi].flyer = "";
      render = renderFinalizadas;
      break;
    default:
      return;
  }

  e.preventDefault();
  if (render) {
    marcarSucio();
    render();
  }
});

/* ---------- Imágenes ---------- */
function redimensionarImagen(file) {
  return new Promise(function (resolve, reject) {
    if (!/^image\//.test(file.type)) return reject(new Error("El archivo no es una imagen."));
    const lector = new FileReader();
    lector.onload = function () {
      const img = new Image();
      img.onload = function () {
        const max = 1600;
        const escala = Math.min(1, max / Math.max(img.width, img.height));
        if (escala === 1 && file.size < 600 * 1024) return resolve(lector.result);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext("2d");
        if (file.type !== "image/png") {
          ctx.fillStyle = "#0a1224";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.86));
      };
      img.onerror = function () { reject(new Error("No se pudo leer la imagen.")); };
      img.src = lector.result;
    };
    lector.onerror = function () { reject(new Error("No se pudo leer el archivo.")); };
    lector.readAsDataURL(file);
  });
}

async function subirImagen(file) {
  const dataUrl = await redimensionarImagen(file);
  if (modo !== "servidor") return dataUrl;
  const data = await apiJson("api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, dataUrl: dataUrl })
  });
  return data.path;
}

document.addEventListener("change", async function (e) {
  const input = e.target.closest("[data-upload]");
  if (!input) return;
  const files = Array.from(input.files || []);
  input.value = "";
  if (!files.length) return;

  const tipo = input.getAttribute("data-upload");
  const fi = Number(input.getAttribute("data-fi"));
  const gi = Number(input.getAttribute("data-gi"));

  setStatus("Subiendo imagen…", "dirty");
  try {
    for (const file of files) {
      const ruta = await subirImagen(file);
      if (tipo === "activa") contenido.rifaActiva.imagenes.push(ruta);
      if (tipo === "flyer") contenido.finalizadas[fi].flyer = ruta;
      if (tipo === "win") contenido.finalizadas[fi].ganadores[gi].foto = ruta;
    }
    marcarSucio();
    if (tipo === "activa") renderActiva();
    else renderFinalizadas();
    setStatus("Imagen lista. Recuerda guardar.", "dirty");
  } catch (err) {
    setStatus(err.message, "error");
    alert(err.message);
  }
});

/* ---------- Guardar / descargar / salir ---------- */
function descargarJson() {
  const blob = new Blob([JSON.stringify(contenido, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "content.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

async function guardar() {
  if (guardando || !contenido) return;
  guardando = true;
  const btn = $("#btn-guardar");
  btn.classList.add("cargando");
  btn.disabled = true;
  setStatus("Guardando…");

  try {
    if (modo === "servidor") {
      await apiJson("api/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contenido)
      });
      original = clone(contenido);
      dirty = false;
      setStatus("✔ Cambios guardados en el sitio", "ok");
    } else {
      localStorage.setItem("sg_contenido", JSON.stringify(contenido));
      descargarJson();
      original = clone(contenido);
      dirty = false;
      setStatus("✔ Borrador guardado y content.json descargado", "ok");
    }
  } catch (err) {
    setStatus(err.message, "error");
    alert("No se pudo guardar:\n\n" + err.message);
  } finally {
    guardando = false;
    btn.classList.remove("cargando");
    btn.disabled = false;
  }
}

$("#btn-guardar").addEventListener("click", guardar);

$("#btn-descartar").addEventListener("click", function () {
  if (!original) return;
  if (dirty && !confirm("¿Descartar los cambios sin guardar?")) return;
  contenido = clone(original);
  dirty = false;
  renderTab();
  setStatus("Cambios descartados");
});

$("#btn-descargar").addEventListener("click", function () {
  if (!contenido) return;
  descargarJson();
  setStatus("content.json descargado", "ok");
});

$("#btn-logout").addEventListener("click", async function () {
  if (dirty && !confirm("Hay cambios sin guardar. ¿Salir de todos modos?")) return;
  try { await apiJson("api/logout", { method: "POST" }); } catch (e) {}
  location.reload();
});

/* ---------- Login ---------- */
$("#login-form").addEventListener("submit", async function (e) {
  e.preventDefault();
  const btn = $("#login-btn");
  const msg = $("#login-msg");
  const pass = $("#admin-pass").value;
  btn.disabled = true;
  btn.classList.add("cargando");
  msg.textContent = "";
  msg.className = "admin-msg";

  try {
    await apiJson("api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pass })
    });
    await abrirPanel();
    $("#admin-pass").value = "";
  } catch (err) {
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.classList.remove("cargando");
  }
});
