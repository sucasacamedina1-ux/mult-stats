// Formulario pequeño dentro de la app (reemplaza a las ventanitas prompt del navegador).
// pedirDatos("Titulo", campos, alAceptar)
//   campos: lista de { etiqueta, valor, ayuda, tipo, opciones }  (tipo: "text" o "number";
//           si trae opciones: [..] sale una lista desplegable para elegir)
//   alAceptar(valores): recibe lo escrito en cada campo (en el mismo orden).
//   Si alAceptar devuelve un texto, ese texto se muestra como error y el formulario sigue abierto.

function pedirDatos(tituloFormulario, campos, alAceptar) {
  // fuera del navegador (pruebas) no hay donde mostrarlo: se usan los valores que ya tienen
  if (typeof window.prompt !== "function" || !document.body) {
    var porDefecto = [];
    for (var d = 0; d < campos.length; d++) porDefecto.push(String(campos[d].valor === undefined ? "" : campos[d].valor));
    alAceptar(porDefecto);
    return;
  }

  cerrarFormulario(); // por si quedo otro abierto

  var fondo = document.createElement("div");
  fondo.id = "form-chico";
  fondo.className = "dash-modal-overlay";

  var html = "<form class='dash-modal-contenido form-chico' role='dialog' aria-labelledby='form-chico-titulo'>" +
    "<div class='dash-modal-header'>" +
      "<h3 id='form-chico-titulo' class='dash-modal-titulo'>" + escaparHTML(tituloFormulario) + "</h3>" +
      "<button type='button' class='dash-modal-cerrar' title='Cerrar' onclick='cerrarFormulario()'>×</button>" +
    "</div>" +
    "<div class='dash-modal-cuerpo'>";
  for (var i = 0; i < campos.length; i++) {
    var c = campos[i];
    var valor = c.valor === undefined || c.valor === null ? "" : String(c.valor);
    html += "<label class='form-chico-campo'><span>" + escaparHTML(c.etiqueta) + "</span>";
    if (c.opciones) {
      html += "<select class='form-chico-input'>";
      for (var o = 0; o < c.opciones.length; o++) {
        html += "<option" + (c.opciones[o] === valor ? " selected" : "") + ">" + escaparHTML(c.opciones[o]) + "</option>";
      }
      html += "</select></label>";
    } else {
      html += "<input class='form-chico-input' type='" + (c.tipo === "number" ? "number" : "text") + "'" +
        (c.tipo === "number" ? " step='any'" : "") +
        " value='" + escaparHTML(valor) + "'></label>";
    }
    if (c.ayuda) html += "<small class='form-chico-ayuda'>" + escaparHTML(c.ayuda) + "</small>";
  }
  html += "<p class='form-chico-error' style='display:none;'></p>" +
    "<div class='form-chico-botones'>" +
      "<button type='button' class='dash-btn-outline' onclick='cerrarFormulario()'>Cancelar</button>" +
      "<button type='submit' class='form-chico-aceptar'>Aceptar</button>" +
    "</div></div></form>";
  fondo.innerHTML = html;
  document.body.appendChild(fondo);

  // clic fuera del cuadro = cancelar
  fondo.addEventListener("mousedown", function (e) {
    if (e.target === fondo) cerrarFormulario();
  });

  var formulario = fondo.querySelector("form");
  formulario.addEventListener("keydown", function (e) {
    if (e.key === "Escape") cerrarFormulario();
  });
  formulario.addEventListener("submit", function (e) {
    e.preventDefault();
    var cajas = formulario.querySelectorAll(".form-chico-input");
    var valores = [];
    for (var j = 0; j < cajas.length; j++) valores.push(cajas[j].value);
    var error = alAceptar(valores);
    if (typeof error === "string" && error !== "") {
      var cajaError = formulario.querySelector(".form-chico-error");
      cajaError.textContent = error;
      cajaError.style.display = "block";
      return;
    }
    cerrarFormulario();
  });

  // el cursor empieza en el primer campo, con el texto seleccionado
  var primera = formulario.querySelector(".form-chico-input");
  if (primera) {
    primera.focus();
    if (primera.select) primera.select();
  }
}

function cerrarFormulario() {
  var viejo = document.getElementById("form-chico");
  if (viejo && viejo.parentNode) viejo.parentNode.removeChild(viejo);
}
