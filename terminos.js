/* Términos: sincroniza precio, ofertas y contacto con content.json */
"use strict";
(function () {
  const esc = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const money = (n) => "RD$" + (Number(n) || 0).toLocaleString("es-DO");

  async function cargar() {
    for (const ruta of ["api/content", "content.json"]) {
      try {
        const r = await fetch(ruta, { cache: "no-store" });
        if (!r.ok) continue;
        const d = await r.json();
        if (d && d.config) return d;
      } catch (e) {}
    }
    return null;
  }

  cargar().then(function (data) {
    if (!data) return;
    const cfg = data.config || {};
    const premios = ((data.rifaActiva && data.rifaActiva.premios) || []).filter(Boolean);
    const numero = cfg.whatsappTexto || cfg.whatsapp || "";
    const ig = String(cfg.instagram || "").replace(/^@/, "");
    const precio = Number(cfg.precio) || 0;

    document.querySelectorAll("[data-tel]").forEach(function (el) { el.textContent = numero; });
    document.querySelectorAll("[data-wa]").forEach(function (a) {
      a.href = "https://wa.me/" + String(cfg.whatsapp || "").replace(/\D/g, "");
    });
    document.querySelectorAll("[data-ig]").forEach(function (a) {
      a.href = "https://www.instagram.com/" + ig;
      if (a.textContent.trim().charAt(0) === "@") a.textContent = "@" + ig;
      else a.textContent = "Instagram @" + ig;
    });

    const p = document.querySelector("[data-precio]");
    if (p) p.textContent = money(precio);

    const o5 = Number(cfg.oferta5) || 0;
    const o10 = Number(cfg.oferta10) || 0;
    const el5 = document.querySelector("[data-oferta5]");
    const el10 = document.querySelector("[data-oferta10]");
    if (el5) {
      if (o5 > 0) el5.innerHTML = "Compra <b>5 boletos</b> y recibe <b>" + o5 +
        " gratis</b>: pagas " + money(5 * precio) + " y participas con " + (5 + o5) + " boletos.";
      else el5.remove();
    }
    if (el10) {
      if (o10 > 0) el10.innerHTML = "Compra <b>10 boletos</b> y recibe <b>" + o10 +
        " gratis</b>: pagas " + money(10 * precio) + " y participas con " + (10 + o10) + " boletos.";
      else el10.remove();
    }

    const np = document.querySelector("[data-num-premios]");
    const ng = document.querySelector("[data-num-ganadores]");
    if (np) np.textContent = premios.length;
    if (ng) ng.textContent = premios.length;
  });
})();
