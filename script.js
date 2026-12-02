/* ============================================================
   SUEÑO GANADOR — Sitio público
   Carga el contenido editable desde /api/content (servidor) o
   desde content.json (hosting estático) y pinta la página.
   ============================================================ */
"use strict";

/* Respaldo por si la página se abre sin servidor y sin content.json */
const RESPALDO = {
  config: {
    whatsapp: "18295021528", whatsappTexto: "829-502-1528",
    instagram: "suenoganadorrd", precio: 100,
    metaBoletos: 2500, boletosVendidos: 0, fechaSorteo: "",
    oferta5: 3, oferta10: 6,
    heroAyuda: "Dios primero 🙏🏻 · Suerte 🍀 para todos ‼️"
  },
  rifaActiva: {
    etiqueta: "🔥 Rifa activa",
    titulo: "🏆 GRAN SORTEO SUEÑO GANADOR — 10 PREMIOS",
    imagenes: ["assets/yz85.jpg", "assets/yz85-mini.jpg", "assets/ps5.jpg"],
    video: "assets/yz85.mp4",
    videoTitulo: "▶️ MIRA LA YZ 85 EN VIDEO",
    notaGanadores: "10 ganadores, uno por premio, sacados por tómbola entre todos los boletos vendidos",
    premios: [
      "🏍️ YZ 85 2024", "🎮 PlayStation 5",
      "💰 RD$30,000 en efectivo", "💰 RD$15,000 en efectivo",
      "💰 RD$10,000 en efectivo", "💰 RD$10,000 en efectivo",
      "💰 RD$10,000 en efectivo", "💰 RD$10,000 en efectivo",
      "💰 RD$5,000 en efectivo", "💰 RD$5,000 en efectivo"
    ],
    premioMayor: true
  },
  finalizadas: [
    {
      titulo: "🚙 RIFA HONDA CR-V 2020",
      meta: "🎲 Sorteo: 22 de noviembre de 2026 · Entregas realizadas el 23 y 24 de noviembre de 2026 · Boleto RD$100",
      flyer: "assets/honda.jpg",
      premios: ["🚙 Honda CR-V 2020 recién importada", "📱 iPhone 17 Pro Max 256 GB", "📱 iPhone 17 Pro Max 256 GB", "💰 RD$25,000 en premios", "💰 RD$25,000 en premios"],
      ganadores: [
        { etiqueta: "Ganador", premio: "🏆 Honda CR-V 2020 (la guagua)", lugar: "Cotuí", fecha: "Entregada el 24 de noviembre de 2026", nota: "", foto: "assets/honda.jpg", emoji: "", texto: "", puesto: 1, nombre: "", boleto: "", enlace: "" },
        { etiqueta: "Ganador", premio: "📱 iPhone 17 Pro Max", lugar: "Yamasá", fecha: "Entregado el 23 de noviembre de 2026", nota: "", foto: "assets/iphone17.jpg", emoji: "", texto: "", puesto: 2, nombre: "", boleto: "", enlace: "" },
        { etiqueta: "Ganador", premio: "💰 RD$50,000 en efectivo", lugar: "Nagua", fecha: "Entregado el 23 de noviembre de 2026", nota: "Eligió el efectivo en vez del iPhone 17 Pro Max del 3.º lugar", foto: "", emoji: "💵", texto: "RD$50,000", puesto: 3, nombre: "", boleto: "", enlace: "" },
        { etiqueta: "Ganador", premio: "💰 RD$25,000 en efectivo", lugar: "San Francisco de Macorís", fecha: "Entregado el 23 de noviembre de 2026", nota: "", foto: "", emoji: "💵", texto: "RD$25,000", puesto: 4, nombre: "", boleto: "", enlace: "" },
        { etiqueta: "Ganadora", premio: "💰 RD$25,000 en efectivo", lugar: "Sánchez Ramírez", fecha: "Entregada el 23 de noviembre de 2026", nota: "", foto: "", emoji: "💵", texto: "RD$25,000", puesto: 5, nombre: "", boleto: "", enlace: "" }
      ],
      nota: "📸 Mira los videos y fotos de cada entrega en nuestro Instagram @suenoganadorrd."
    },
    {
      titulo: "🎉 GRAN RIFA BY ALEX",
      meta: "✅ Rifa realizada · Boleto RD$50 · 6 premios entregados",
      flyer: "assets/iphone14.jpg",
      premios: ["📱 iPhone 14 Pro Max", "💰 RD$6,000 en efectivo", "💰 RD$4,000 en efectivo", "🧢 Gorra Cristo", "🎧 AirPods Max", "🎧 AirPods Pro"],
      ganadores: [],
      nota: ""
    }
  ]
};

/* ---------- Utilidades ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const money = (n) => "RD$" + (Number(n) || 0).toLocaleString("es-DO");
const tel = (s) => String(s || "").replace(/\D/g, "");

function merge(a, b) {
  const out = Object.assign({}, a, b || {});
  for (const k of Object.keys(a)) {
    if (a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) {
      out[k] = merge(a[k], (b || {})[k]);
    }
  }
  return out;
}

async function cargarContenido() {
  const rutas = ["api/content", "content.json"];
  for (const ruta of rutas) {
    try {
      const r = await fetch(ruta, { cache: "no-store" });
      if (!r.ok) continue;
      const data = await r.json();
      if (data && data.config && data.rifaActiva) return data;
    } catch (e) { /* siguiente opción */ }
  }
  return RESPALDO;
}

/* ---------- Estado global ---------- */
let cfg = RESPALDO.config;
let rifa = RESPALDO.rifaActiva;
let finalizadas = RESPALDO.finalizadas || [];
let contadorTimer = null;
let vistaActual = "en-curso";
let finalizadaAbierta = null;

/* ---------- Fecha y contador ---------- */
function pintarFecha() {
  const el = $("#dato-sorteo");
  const cont = $("#contador");
  if (!el) return;
  const fecha = cfg.fechaSorteo ? new Date(cfg.fechaSorteo) : null;
  const valida = fecha && !isNaN(fecha.getTime());

  if (contadorTimer) { clearInterval(contadorTimer); contadorTimer = null; }

  if (!valida) {
    el.textContent = "fecha por anunciar";
    if (cont) cont.classList.add("oculto");
    return;
  }

  el.textContent = fecha.toLocaleString("es-DO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  if (!cont) return;
  cont.classList.remove("oculto");

  const tick = () => {
    const diff = fecha - new Date();
    if (diff <= 0) { cont.textContent = "⏰ ¡El sorteo es hoy!"; return; }
    const d = Math.floor(diff / 86400000);
    const h = Math.floor(diff / 3600000) % 24;
    const m = Math.floor(diff / 60000) % 60;
    const s = Math.floor(diff / 1000) % 60;
    cont.textContent = "⏰ Cierra en " + (d > 0 ? d + "d " : "") +
      String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };
  tick();
  contadorTimer = setInterval(tick, 1000);
}

/* ---------- Galería ---------- */
function pintarGaleria() {
  const principal = $("#foto-principal");
  const cont = $("#miniaturas");
  if (!principal || !cont) return;
  const imgs = (rifa.imagenes || []).filter(Boolean);

  if (!imgs.length) {
    principal.src = "assets/logo.png";
    principal.alt = rifa.titulo || "Sueño Ganador";
    cont.innerHTML = "";
    cont.style.display = "none";
    return;
  }

  principal.src = imgs[0];
  principal.alt = rifa.titulo || "Foto del premio";

  if (imgs.length < 2) {
    cont.innerHTML = "";
    cont.style.display = "none";
    return;
  }

  cont.style.display = "";
  cont.innerHTML = imgs.map(function (src, i) {
    return '<button type="button" class="' + (i === 0 ? "sel" : "") + '" data-src="' + esc(src) + '">' +
      '<img src="' + esc(src) + '" alt="Miniatura ' + (i + 1) + ' de ' + esc(rifa.titulo || "la rifa") + '"></button>';
  }).join("");

  cont.querySelectorAll("button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      principal.src = btn.getAttribute("data-src");
      principal.alt = rifa.titulo || "Foto del premio";
      cont.querySelectorAll("button").forEach(function (b) { b.classList.remove("sel"); });
      btn.classList.add("sel");
    });
  });
}

/* ---------- Premios ---------- */
function pintarPremios() {
  const lista = $("#lista-premios");
  if (!lista) return;
  const premios = (rifa.premios || []).filter(Boolean);
  lista.innerHTML = premios.map(function (p, i) {
    const mayor = i === 0 && rifa.premioMayor !== false;
    return '<li class="' + (mayor ? "premio-mayor" : "") + '">' +
      '<span class="pos">' + (i + 1) + '.º</span>' +
      '<span class="premio-nom">' + esc(p) + '</span>' +
      (mayor ? '<span class="premio-tag">PREMIO MAYOR</span>' : '') +
      '</li>';
  }).join("");

  const titulo = $("#premios-titulo");
  if (titulo) titulo.textContent = "🎁 LOS " + premios.length + " PREMIOS";
  const conf = $("#conf-premios");
  if (conf) conf.textContent = premios.length;
  const por = $("#precio-por");
  if (por) por.textContent = "por boleto · ¡son " + premios.length + " ganadores, no 1!";

  if ($("#hero-subtitulo")) {
    $("#hero-subtitulo").innerHTML = "🔥 ¡Por tan solo <span class=\"precio-gancho\">" +
      esc(cfg.precio) + " PESITOS</span> puedes ganar uno de los <b>" +
      premios.length + " PREMIOS</b>! 🔥";
  }
}

/* ---------- WhatsApp / Instagram ---------- */
function mensajeWa() {
  return "Hola, quiero comprar boletos del Gran Sorteo Sueño Ganador 🎟️";
}
function waUrl(texto) {
  return "https://wa.me/" + tel(cfg.whatsapp) + "?text=" + encodeURIComponent(texto || mensajeWa());
}
function pintarContactos() {
  $$("[data-wa]").forEach(function (a) {
    if (a.id === "btn-pedir") return; // lo maneja la calculadora
    a.href = waUrl();
  });
  const numero = cfg.whatsappTexto || cfg.whatsapp || "";
  $$("[data-tel]").forEach(function (el) { el.textContent = numero; });

  const ig = String(cfg.instagram || "").replace(/^@/, "");
  $$("[data-ig]").forEach(function (a) {
    a.href = "https://www.instagram.com/" + ig;
    const b = a.querySelector("b");
    if (b) b.textContent = "@" + ig;
    else if (a.textContent.trim().charAt(0) === "@") a.textContent = "@" + ig;
    else a.textContent = "Instagram @" + ig;
  });

  const aviso = $("#aviso-wa");
  if (aviso) {
    aviso.textContent = "💬 Pedir boletos por WhatsApp (" + numero + ")";
  }
}

/* ---------- Progreso ---------- */
function pintarProgreso() {
  const meta = Number(cfg.metaBoletos) || 0;
  const vendidos = Number(cfg.boletosVendidos) || 0;
  const pct = meta > 0 ? Math.max(0, Math.min(100, Math.round((vendidos / meta) * 100))) : 0;

  if ($("#barra-pct")) $("#barra-pct").textContent = pct + "%";
  if ($("#barra-fill")) $("#barra-fill").style.width = pct + "%";
  if ($("#barra-quedan")) {
    $("#barra-quedan").textContent = vendidos > 0
      ? "Ya van " + vendidos.toLocaleString("es-DO") + " boletos vendidos de " +
        meta.toLocaleString("es-DO") + ". ¡Asegura los tuyos antes de que se agoten!"
      : "¡Asegura tus boletos antes de que se agoten!";
  }
}

/* ---------- Promos y calculadora ---------- */
function pintarOfertas() {
  const caja = $("#promos");
  const o5 = Number(cfg.oferta5) || 0;
  const o10 = Number(cfg.oferta10) || 0;
  const p = Number(cfg.precio) || 0;
  const lineas = [];

  if (o5 > 0) {
    lineas.push("🎁 <b>OFERTA:</b> Compras <b>5 boletos y te regalamos " + o5 +
      "</b> (pagas " + money(5 * p) + " y juegas con " + (5 + o5) + ")");
  }
  if (o10 > 0) {
    lineas.push("🎁 <b>OFERTA:</b> Compras <b>10 boletos y te regalamos " + o10 +
      "</b> (pagas " + money(10 * p) + " y juegas con " + (10 + o10) + ")");
  }
  if (caja) {
    caja.innerHTML = lineas.join("<br>");
    caja.style.display = lineas.length ? "" : "none";
  }

  const explica = $("#pedido-explica");
  if (explica) {
    const partes = [];
    if (o5 > 0) partes.push("por cada 5 boletos te regalamos " + o5);
    if (o10 > 0) partes.push("por cada 10 te regalamos " + o10);
    explica.innerHTML = partes.length
      ? "Elige cuántos boletos quieres pagar y la oferta se aplica sola: <b>" +
        partes.join(" y ") + "</b>, siempre con el mayor beneficio para ti."
      : "Elige cuántos boletos quieres pagar. La cantidad se envía directo a WhatsApp.";
  }
}

function iniciarCalculadora() {
  const input = $("#cant-input");
  const detalle = $("#pedido-detalle");
  const totalEl = $("#pedido-total");
  const btnPedir = $("#btn-pedir");
  if (!input || !detalle || !totalEl || !btnPedir) return;

  const botones = $$(".cant-btn");
  const precio = Number(cfg.precio) || 0;
  const o5 = Number(cfg.oferta5) || 0;
  const o10 = Number(cfg.oferta10) || 0;

  function gratisPor(paga) {
    let resto = paga, gratis = 0;
    if (o10 > 0) {
      const de10 = Math.floor(resto / 10);
      gratis += de10 * o10;
      resto -= de10 * 10;
    }
    if (o5 > 0) {
      const de5 = Math.floor(resto / 5);
      gratis += de5 * o5;
      resto -= de5 * 5;
    }
    return gratis;
  }

  const bol = function (n) { return n === 1 ? "boleto" : "boletos"; };

  function actualizar() {
    let paga = parseInt(input.value, 10);
    if (isNaN(paga) || paga < 1) paga = 1;
    const gratis = gratisPor(paga);
    const recibe = paga + gratis;
    const total = paga * precio;

    detalle.innerHTML = "Pagas <b>" + paga + " " + bol(paga) + "</b> y recibes <b>" +
      recibe + " " + bol(recibe) + "</b> en total" +
      (gratis > 0 ? " 🎁 <span class=\"gratis\">¡" + gratis + " GRATIS!</span>" : "");
    totalEl.textContent = money(total);

    let msg = "Hola, quiero comprar " + paga + " " + bol(paga) + " del Gran Sorteo Sueño Ganador 🎟️";
    if (gratis > 0) msg += " Con la oferta recibo " + recibe + " boletos en total.";
    msg += " Total a pagar: " + money(total);
    btnPedir.href = waUrl(msg);

    botones.forEach(function (b) {
      b.classList.toggle("sel", parseInt(b.getAttribute("data-cant"), 10) === paga);
    });
  }

  botones.forEach(function (b) {
    b.addEventListener("click", function () {
      input.value = b.getAttribute("data-cant");
      actualizar();
    });
  });
  input.addEventListener("input", actualizar);
  input.addEventListener("change", function () {
    if (isNaN(parseInt(input.value, 10)) || parseInt(input.value, 10) < 1) input.value = 1;
    actualizar();
  });
  actualizar();
}

/* ---------- Rifas finalizadas ---------- */
function linkInstagram(texto) {
  const ig = String(cfg.instagram || "").replace(/^@/, "");
  const seguro = esc(texto);
  if (!ig) return seguro;
  const buscado = "@" + esc(ig);
  return seguro.split(buscado).join(
    '<a href="https://www.instagram.com/' + esc(ig) + '" target="_blank" rel="noopener"><b>' + buscado + '</b></a>'
  );
}

function tarjetaFinalizada(f, idx) {
  const ganadores = (f.ganadores || []).filter(Boolean);
  const titulo = f.titulo || "Rifa finalizada";
  const media = f.flyer
    ? '<img src="' + esc(f.flyer) + '" alt="' + esc(titulo) + '">'
    : '<span class="fr-sin-flyer" aria-hidden="true">🎁</span>';

  return '<article class="fr-card">' +
    '<button type="button" class="fr-media" data-resultados="' + idx + '" aria-label="Ver resultados de ' + esc(titulo) + '">' +
      media +
      '<span class="fr-estado">Finalizado</span>' +
      (ganadores.length ? '<span class="fr-corona">👑 Ganador</span>' : '') +
    '</button>' +
    '<div class="fr-body">' +
      '<h3 class="fr-titulo">' + esc(titulo) + '</h3>' +
      '<div class="fr-sold"><span>Vendidos</span><b>100%</b></div>' +
      '<div class="fr-barra" aria-hidden="true"><i></i></div>' +
      '<div class="fr-linea">' +
        '<span class="fr-cerrado">Cerrado</span>' +
        (ganadores.length
          ? '<span class="fr-chip">👑 Ganador</span>'
          : '<span class="fr-chip gris">Sin resultados</span>') +
        (ganadores.length ? '<span class="fr-num">' + ganadores.length + (ganadores.length === 1 ? " ganador" : " ganadores") + '</span>' : '') +
      '</div>' +
      '<button type="button" class="fr-btn" data-resultados="' + idx + '">VER RESULTADOS</button>' +
    '</div>' +
  '</article>';
}

function detalleFinalizada(f, fi) {
  const titulo = f.titulo || "Rifa finalizada";
  const ganadores = ganadoresPlanos
    .map(function (g, idx) { return { g: g, idx: idx }; })
    .filter(function (o) { return o.g._fi === fi; });

  return '<div class="fr-detalle">' +
    '<button type="button" class="fr-volver" data-volver-finalizados>← Volver a finalizados</button>' +
    '<div class="fr-detalle-head">' +
      (f.flyer ? '<div class="fr-detalle-img"><img src="' + esc(f.flyer) + '" alt="' + esc(titulo) + '"></div>' : '') +
      '<div class="fr-detalle-info">' +
        '<span class="ganadores-kicker">Rifa finalizada</span>' +
        '<h2 class="fr-detalle-titulo">' + esc(titulo) + '</h2>' +
        (f.meta ? '<p class="fr-detalle-meta">' + esc(f.meta) + '</p>' : '') +
        '<p class="fr-detalle-meta"><b>' + ganadores.length + '</b> ' +
          (ganadores.length === 1 ? "ganador publicado" : "ganadores publicados") + '</p>' +
      '</div>' +
    '</div>' +
    (f.premios && f.premios.filter(Boolean).length
      ? '<div class="fr-premios"><h3>🎁 Premios entregados</h3><ol class="premios premios-fin">' +
          f.premios.filter(Boolean).map(function (p, i) {
            return '<li><span class="pos">' + (i + 1) + '.º</span><span class="premio-nom">' + esc(p) + '</span></li>';
          }).join("") + '</ol></div>'
      : '') +
    (ganadores.length
      ? '<div class="ganadores-grid">' + ganadores.map(function (o) {
          return tarjetaGanadorPublica(o.g, o.idx);
        }).join("") + '</div>'
      : '<p class="fr-vacio">Esta rifa todavía no tiene ganadores publicados.</p>') +
    (f.nota ? '<p class="fin-nota">' + linkInstagram(f.nota) + '</p>' : '') +
  '</div>';
}

function pintarFinalizadas() {
  const cont = $("#lista-finalizadas");
  if (!cont) return;

  const abierta = finalizadaAbierta;
  if (abierta != null && finalizadas[abierta]) {
    cont.classList.remove("fr-grid");
    cont.innerHTML = detalleFinalizada(finalizadas[abierta], abierta);
  } else {
    cont.classList.add("fr-grid");
    cont.innerHTML = (finalizadas || []).map(tarjetaFinalizada).join("") ||
      '<p class="fr-vacio">Todavía no hay rifas finalizadas.</p>';
  }
}

/* ---------- Sección Ganadores ---------- */
const LUGARES = [
  "Primer lugar", "Segundo lugar", "Tercer lugar", "Cuarto lugar", "Quinto lugar",
  "Sexto lugar", "Séptimo lugar", "Octavo lugar", "Noveno lugar", "Décimo lugar"
];
let ganadoresPlanos = [];

function lugarTexto(n) {
  const i = Number(n);
  return i >= 1 && i <= LUGARES.length ? LUGARES[i - 1] : "Ganador";
}

function iniciales(nombre) {
  return String(nombre || "").trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(function (p) { return p.charAt(0).toUpperCase(); }).join("");
}

function tarjetaGanadorPublica(g, idx) {
  const nombre = g.nombre || ((g.etiqueta || "Ganador") + (g.lugar ? " de " + g.lugar : ""));
  const puesto = Number(g.puesto) || 1;

  let media;
  if (g.foto) {
    media = '<img src="' + esc(g.foto) + '" alt="' + esc(nombre) + '">';
  } else {
    const ini = g.nombre ? iniciales(g.nombre) : "";
    media = '<div class="gcard-avatar">' +
      (ini ? esc(ini) : '<span class="gcard-emoji">' + esc(g.emoji || "🏆") + '</span>') +
      '</div>';
  }

  const boton = g.enlace
    ? '<a href="' + esc(g.enlace) + '" target="_blank" rel="noopener">🎟️ Ver boleta ↗</a>'
    : '<button type="button" data-boleto="' + idx + '">🎟️ Ver boleta</button>';

  return '<article class="gcard">' +
    '<div class="gcard-media">' + media +
      '<span class="gcard-place">🏆 ' + esc(lugarTexto(puesto)) + '</span>' +
      '<span class="gcard-medal" aria-hidden="true">' + (puesto === 1 ? "🥇" : puesto === 2 ? "🥈" : puesto === 3 ? "🥉" : "⭐") + '</span>' +
    '</div>' +
    '<div class="gcard-body">' +
      '<span class="gcard-label">' + esc(g.etiqueta || "Ganador") + '</span>' +
      '<h3 class="gcard-name">' + esc(nombre) + '</h3>' +
      (g.premio ? '<p class="gcard-prize">' + esc(g.premio) + '</p>' : '') +
      '<div class="gcard-data">' +
        '<div><span>Boleto</span><b>' + esc(g.boleto || "—") + '</b></div>' +
        '<div class="gcard-fecha"><span>Fecha</span><b>' + esc(g.fecha || "—") + '</b></div>' +
      '</div>' +
      (g._rifa ? '<p class="gcard-rifa">🎲 ' + esc(g._rifa) + '</p>' : '') +
      '<div class="gcard-btn">' + boton + '</div>' +
    '</div>' +
  '</article>';
}

function pintarGanadores() {
  ganadoresPlanos = [];
  (finalizadas || []).forEach(function (f, fi) {
    (f.ganadores || []).forEach(function (g) {
      if (!g || !(g.nombre || g.premio || g.foto || g.texto || g.boleto)) return;
      const copia = Object.assign({}, g);
      copia._rifa = f.titulo || "Rifa finalizada";
      copia._fi = fi;
      ganadoresPlanos.push(copia);
    });
  });

  const seccion = $("#seccion-ganadores");
  const cont = $("#lista-ganadores");
  if (!seccion || !cont) return;

  if (!ganadoresPlanos.length) {
    seccion.hidden = true;
    cont.innerHTML = "";
    return;
  }

  seccion.hidden = false;
  cont.innerHTML = ganadoresPlanos.map(tarjetaGanadorPublica).join("");

  const count = $("#ganadores-count");
  if (count) {
    count.textContent = ganadoresPlanos.length + (ganadoresPlanos.length === 1 ? " ganador publicado" : " ganadores publicados");
  }
}

/* ---------- Pestañas EN CURSO / FINALIZADOS ---------- */
function mostrarVista(nombre, opciones) {
  const opc = opciones || {};
  vistaActual = nombre === "finalizados" ? "finalizados" : "en-curso";
  const esFin = vistaActual === "finalizados";

  const enCurso = $("#vista-en-curso");
  const fin = $("#vista-finalizados");
  if (!enCurso || !fin) return;

  enCurso.hidden = esFin;
  fin.hidden = !esFin;

  $$(".rifa-tab").forEach(function (b) {
    const act = b.getAttribute("data-vista") === vistaActual;
    b.classList.toggle("activo", act);
    b.setAttribute("aria-selected", act ? "true" : "false");
  });

  if (esFin) {
    finalizadaAbierta = null;
    pintarFinalizadas();
  }

  if (opc.hash !== false) {
    try {
      history.replaceState(null, "", esFin ? "#finalizados" : "#en-curso");
    } catch (e) { /* sin historial */ }
  }

  if (opc.scroll !== false) {
    const tabs = $(".rifa-tabs-wrap");
    if (tabs) tabs.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function abrirResultados(idx) {
  if (!finalizadas[idx]) return;
  finalizadaAbierta = idx;
  pintarFinalizadas();
  const cont = $("#lista-finalizadas");
  if (cont) cont.scrollIntoView({ behavior: "smooth", block: "start" });
}

function volverFinalizados() {
  finalizadaAbierta = null;
  pintarFinalizadas();
  const cont = $("#lista-finalizadas");
  if (cont) cont.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ---------- Modal de boleta ---------- */
function abrirBoleto(idx) {
  const g = ganadoresPlanos[idx];
  const modal = $("#boleto-modal");
  if (!g || !modal) return;

  const nombre = g.nombre || ((g.etiqueta || "Ganador") + (g.lugar ? " de " + g.lugar : ""));
  const set = function (sel, texto) {
    const el = $(sel);
    if (el) el.textContent = texto;
  };

  set("#boleto-modal-puesto", "🏆 " + lugarTexto(Number(g.puesto) || 1));
  set("#boleto-modal-nombre", nombre);
  set("#boleto-modal-premio", g.premio || "");
  set("#boleto-modal-numero", g.boleto || "—");
  set("#boleto-modal-rifa", g._rifa || "—");
  set("#boleto-modal-fecha", g.fecha || "—");
  set("#boleto-modal-nota", g.nota || "");

  const enlace = $("#boleto-modal-enlace");
  if (enlace) {
    if (g.enlace) {
      enlace.href = g.enlace;
      enlace.hidden = false;
    } else {
      enlace.hidden = true;
      enlace.removeAttribute("href");
    }
  }

  modal.hidden = false;
  document.body.style.overflow = "hidden";
  const cerrar = modal.querySelector(".boleto-modal-x");
  if (cerrar) cerrar.focus();
}

function cerrarBoleto() {
  const modal = $("#boleto-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = "";
}

document.addEventListener("click", function (e) {
  const tabBtn = e.target.closest("[data-vista]");
  if (tabBtn) {
    e.preventDefault();
    mostrarVista(tabBtn.getAttribute("data-vista"));
    return;
  }

  const resultados = e.target.closest("[data-resultados]");
  if (resultados) {
    e.preventDefault();
    abrirResultados(Number(resultados.getAttribute("data-resultados")));
    return;
  }

  if (e.target.closest("[data-volver-finalizados]")) {
    e.preventDefault();
    volverFinalizados();
    return;
  }

  const btn = e.target.closest("[data-boleto]");
  if (btn) {
    e.preventDefault();
    abrirBoleto(Number(btn.getAttribute("data-boleto")));
    return;
  }
  if (e.target.closest("[data-cerrar-boleto]")) {
    e.preventDefault();
    cerrarBoleto();
  }
});

document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") cerrarBoleto();
});

/* ---------- Aplicar todo ---------- */
function aplicarContenido(data) {
  cfg = merge(RESPALDO.config, data.config || {});
  rifa = merge(RESPALDO.rifaActiva, data.rifaActiva || {});
  finalizadas = Array.isArray(data.finalizadas) ? data.finalizadas : [];

  if ($("#hero-ayuda")) $("#hero-ayuda").textContent = cfg.heroAyuda || "";
  if ($("#conf-precio")) $("#conf-precio").textContent = money(cfg.precio);
  if ($("#precio-numero")) $("#precio-numero").textContent = Number(cfg.precio).toLocaleString("es-DO");
  if ($("#rifa-titulo")) $("#rifa-titulo").textContent = rifa.titulo || "";
  if ($("#rifa-etiqueta")) $("#rifa-etiqueta").textContent = rifa.etiqueta || "";
  if ($("#dato-ganadores")) $("#dato-ganadores").textContent = rifa.notaGanadores || "";

  const video = $("#bloque-video");
  if (video) {
    if (rifa.video) {
      video.style.display = "";
      const v = $("#video-rifa");
      v.src = rifa.video;
      const poster = (rifa.imagenes || [])[0];
      if (poster) v.poster = poster;
      if ($("#video-titulo")) $("#video-titulo").textContent = rifa.videoTitulo || "▶️ MIRA EL PREMIO EN VIDEO";
    } else {
      video.style.display = "none";
    }
  }

  pintarGaleria();
  pintarPremios();
  pintarFecha();
  pintarContactos();
  pintarProgreso();
  pintarOfertas();
  pintarFinalizadas();
  pintarGanadores();
  iniciarCalculadora();

  if ($("#tab-count-curso")) $("#tab-count-curso").textContent = rifa ? "1" : "0";
  if ($("#tab-count-finalizados")) $("#tab-count-finalizados").textContent = String((finalizadas || []).length);

  const hash = (location.hash || "").replace("#", "");
  mostrarVista(hash === "finalizados" ? "finalizados" : "en-curso", { scroll: false, hash: false });

  document.title = "SUEÑO GANADOR — " + (cfg.precio ? "Boletos RD$" + cfg.precio : "Gran Sorteo");
}

cargarContenido().then(aplicarContenido).catch(function (e) {
  console.error("No se pudo cargar el contenido:", e);
  aplicarContenido(RESPALDO);
});

/* Abre la pestaña correcta desde el enlace (#finalizados) sin esperar al contenido */
(function vistaInicial() {
  const hash = (location.hash || "").replace("#", "");
  if (hash === "finalizados") mostrarVista("finalizados", { scroll: false, hash: false });
})();
