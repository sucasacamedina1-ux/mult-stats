// Exporta el reporte analitico completo (textos, tablas y GRAFICOS) a Word.
// Word no muestra bien los SVG, asi que cada grafico se convierte antes en una imagen PNG.

function svgAImagenPNG(svg) {
  return new Promise(function (resolver) {
    try {
      var exportado = prepararSvgParaExportar(svg);
      var texto = new XMLSerializer().serializeToString(exportado.svg);
      var imagen = new Image();
      imagen.onload = function () {
        var escala = 2;
        var lienzo = document.createElement("canvas");
        lienzo.width = exportado.ancho * escala;
        lienzo.height = exportado.alto * escala;
        var ctx = lienzo.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, lienzo.width, lienzo.height);
        ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        resolver({ src: lienzo.toDataURL("image/png"), ancho: exportado.ancho });
      };
      imagen.onerror = function () { resolver(null); };
      imagen.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(texto);
    } catch (e) {
      resolver(null);
    }
  });
}

function exportarReporteWord() {
  var panel = document.getElementById("panel-resultados");
  if (!panel || panel.innerText.trim() === "") {
    if (typeof window.mostrarToast === "function") window.mostrarToast("El reporte está vacío: primero haz un análisis.", "aviso");
    return;
  }
  // los graficos se pasan a imagen con el tema claro (en Word el fondo es blanco)
  var raiz = document.documentElement;
  var estabaOscuro = raiz.classList.contains("tema-oscuro");
  if (estabaOscuro) raiz.classList.remove("tema-oscuro");

  var tarjetas = panel.querySelectorAll(".graf-tarjeta");
  var promesas = [];
  for (var i = 0; i < tarjetas.length; i++) {
    var svg = tarjetas[i].querySelector("svg.graf-svg");
    promesas.push(svg ? svgAImagenPNG(svg) : Promise.resolve(null));
  }
  if (estabaOscuro) raiz.classList.add("tema-oscuro");

  Promise.all(promesas).then(function (imagenes) {
    var copia = panel.cloneNode(true);
    // botones y cajas de texto no van al documento
    copia.querySelectorAll("button, .res-botones-limpieza, .graf-anuncio, .graf-tooltip, .analisis-barra").forEach(function (el) { el.remove(); });
    copia.querySelectorAll("input, select").forEach(function (el) {
      var span = document.createElement("span");
      span.textContent = el.tagName === "SELECT" ? el.options[el.selectedIndex].text : el.value;
      el.parentNode.replaceChild(span, el);
    });
    var copias = copia.querySelectorAll(".graf-tarjeta");
    for (var j = 0; j < copias.length; j++) {
      var titulo = copias[j].getAttribute("data-titulo") || "";
      var bloque = document.createElement("div");
      if (imagenes[j]) {
        var ancho = Math.min(600, imagenes[j].ancho);
        bloque.innerHTML = "<p style='font-weight:bold;margin:12px 0 4px;'>" + escaparHTML(titulo) + "</p>" +
          "<img src='" + imagenes[j].src + "' width='" + ancho + "'>";
      } else {
        bloque.innerHTML = "<p><em>(No se pudo convertir el gráfico «" + escaparHTML(titulo) + "».)</em></p>";
      }
      copias[j].parentNode.replaceChild(bloque, copias[j]);
    }
    var fecha = new Date();
    var html =
      "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>" +
      "<head><meta charset='utf-8'><title>Reporte MultiStats</title><style>" +
      "body{font-family:Calibri,Arial,sans-serif;color:#132e2b;font-size:11pt;line-height:1.4;}" +
      "h1,h2,h3{color:#005953;} table{border-collapse:collapse;margin:6px 0 12px;}" +
      "th{background:#005953;color:#ffffff;padding:4px 8px;border:1px solid #9fcac4;}" +
      "td{padding:3px 8px;border:1px solid #cfe6e2;}" +
      "</style></head><body>" +
      "<h1>MultiStats · Reporte de resultados</h1>" +
      "<p>Universidad Nacional del Altiplano - Facultad de Ingeniería Estadística e Informática<br>" +
      "Generado el " + fecha.toLocaleDateString("es-PE") + " a las " + fecha.toLocaleTimeString("es-PE") + "</p><hr>" +
      copia.innerHTML + "</body></html>";
    var blob = new Blob(["﻿" + html], { type: "application/msword;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "multistats_reporte.doc";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
    if (typeof window.mostrarToast === "function") {
      window.mostrarToast("Reporte exportado con " + tarjetas.length + (tarjetas.length === 1 ? " gráfico" : " gráficos") + ": multistats_reporte.doc", "exito");
    }
  });
}
