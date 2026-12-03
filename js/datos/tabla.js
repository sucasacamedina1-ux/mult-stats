// Estructura de datos común y renderizado de la tabla editable
// Esta estructura es la fuente de verdad para todos los módulos.

var datos = {
  columnas: [
    { nombre: "Estudiante", tipo: "categorica", valores: ["A", "B", "C", "D", "E", "F"] },
    { nombre: "Horas de estudio", tipo: "numerica", valores: [1, 3, 5, 7, 9, 11] },
    { nombre: "Nota promedio", tipo: "numerica", valores: [9, 11, 13, 16, 18, 20] }
  ],
  filas: 6,
  asignaciones: [0, 0, 0, 1, 1, 1],
  seleccion: [],
  resultados: null
};

// Letra de columna estilo Excel: 0 → A, 25 → Z, 26 → AA
function letraColumna(indice) {
  var letra = "";
  indice++;
  while (indice > 0) {
    var resto = (indice - 1) % 26;
    letra = String.fromCharCode(65 + resto) + letra;
    indice = Math.floor((indice - 1) / 26);
  }
  return letra;
}

// Escapa texto para insertarlo en HTML
function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Icono "×" para los botones de eliminar
var TABLA_ICONO_ELIMINAR = "<svg viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path d='M7 7l10 10M17 7L7 17'/></svg>";

// Dibuja la tabla con el formato y estilo UNA/MultiStats
function dibujarTabla() {
  var contenedor = document.getElementById("contenedor-tabla");
  if (!contenedor) return;

  // Estado vacío
  if (datos.columnas.length === 0 || datos.filas === 0) {
    contenedor.innerHTML =
      "<div class='tabla-vacio'>" +
      "<p class='tabla-vacio-titulo'>Aún no hay datos en la hoja</p>" +
      "<p class='tabla-vacio-texto'>Importa un archivo CSV o pega datos copiados desde Excel (Ctrl+V).</p>" +
      "<button type='button' class='dash-btn-outline' onclick=\"document.getElementById('input-archivo').click()\">Importar CSV</button>" +
      "</div>";
    return;
  }

  var html = "<div class='dash-tabla-contenedor'><table class='dash-tabla-data'>";

  // Encabezados de columnas (Estilo UNA: verde azulado #005953)
  html += "<thead><tr>";
  html += "<th style='width: 38px; text-align: center;'>#</th>";
  for (var c = 0; c < datos.columnas.length; c++) {
    var nombre = escaparHTML(datos.columnas[c].nombre);
    html += "<th><div style='display: flex; align-items: center; justify-content: space-between; gap: 4px;'>";
    html += "<input type='text' value='" + nombre + "' title='Editar nombre de columna' ";
    html += "style='color: #ffffff; font-weight: 600; background: transparent; border: none; font-size: 12px; width: 100%; cursor: text;' ";
    html += "onchange='cambiarNombreColumna(" + c + ", this.value)'>";
    html += "<button type='button' onclick='eliminarColumna(" + c + ")' title='Eliminar columna' ";
    html += "style='background: transparent; border: none; color: #a7f3d0; cursor: pointer; padding: 0 2px; font-size: 12px;'>×</button>";
    html += "</div></th>";
  }

  html += "<th style='width: 32px; text-align: center;'></th>";
  html += "</tr></thead>";

  // Filas del cuerpo de la tabla
  html += "<tbody>";
  for (var f = 0; f < datos.filas; f++) {
    html += "<tr>";
    html += "<td style='text-align: center; font-weight: 600; color: var(--color-texto-muted);'>" + (f + 1) + "</td>";

    for (var c2 = 0; c2 < datos.columnas.length; c2++) {
      var valor = datos.columnas[c2].valores[f];
      var esNumero = typeof valor === "number";
      if (valor === undefined || valor === null) valor = "";
      html += "<td style='" + (esNumero ? "text-align: right;" : "") + "'>";
      html += "<input type='text' value='" + escaparHTML(valor) + "' ";
      html += "style='text-align: " + (esNumero ? "right" : "left") + ";' ";
      html += "aria-label='Fila " + (f + 1) + ", " + escaparHTML(datos.columnas[c2].nombre) + "' ";
      // data-f y data-c sirven para moverse con Enter y flechas
      html += "data-f='" + f + "' data-c='" + c2 + "' ";
      html += "onchange='cambiarCelda(" + f + "," + c2 + ", this.value)'>";
      html += "</td>";
    }

    html += "<td style='text-align: center;'>";
    html += "<button type='button' onclick='eliminarFila(" + f + ")' title='Eliminar fila' ";
    html += "style='background: transparent; border: none; color: var(--color-texto-muted); cursor: pointer; font-size: 13px;'>×</button>";
    html += "</td>";

    html += "</tr>";
  }
  html += "</tbody></table></div>";

  contenedor.innerHTML = html;

  // los resultados del cluster van en otra tabla aparte (no se mezclan con los datos)
  dibujarTablaResultados();
}

// ---- Moverse en la tabla como en Excel ----
// Enter o flecha abajo: celda de abajo (si es la ultima fila, se crea una nueva)
// Shift+Enter o flecha arriba: celda de arriba
// Flecha izquierda/derecha: celda del costado cuando el cursor esta al borde del texto
function enfocarCelda(fila, columna) {
  var celda = document.querySelector("#contenedor-tabla input[data-f='" + fila + "'][data-c='" + columna + "']");
  if (!celda) return false;
  celda.focus();
  celda.select();
  return true;
}

function moverseEnTabla(evento) {
  var input = evento.target;
  if (!input || input.getAttribute("data-f") === null) return;
  var f = Number(input.getAttribute("data-f"));
  var c = Number(input.getAttribute("data-c"));
  var tecla = evento.key;
  var destinoF = f;
  var destinoC = c;

  if (tecla === "Enter") {
    destinoF = evento.shiftKey ? f - 1 : f + 1;
  } else if (tecla === "ArrowDown") {
    destinoF = f + 1;
  } else if (tecla === "ArrowUp") {
    destinoF = f - 1;
  } else if (tecla === "ArrowLeft") {
    // solo si el cursor esta al inicio, si no la flecha mueve el cursor dentro del texto
    if (input.selectionStart !== 0 || input.selectionEnd !== 0) return;
    destinoC = c - 1;
  } else if (tecla === "ArrowRight") {
    if (input.selectionStart !== input.value.length) return;
    destinoC = c + 1;
  } else {
    return;
  }

  evento.preventDefault();
  if (destinoF < 0 || destinoC < 0 || destinoC >= datos.columnas.length) return;

  // Enter en la ultima fila: se guarda lo escrito y se agrega una fila nueva
  if (destinoF >= datos.filas) {
    if (tecla !== "Enter") return;
    input.blur(); // dispara el onchange de la celda
    agregarFila();
    enfocarCelda(destinoF, destinoC);
    return;
  }
  enfocarCelda(destinoF, destinoC);
}

// Fila de la tabla que corresponde a la asignacion numero i
function filaDeAsignacion(i) {
  if (datos.filasCluster && datos.filasCluster.length === datos.asignaciones.length) {
    return datos.filasCluster[i];
  }
  return i;
}

// Tabla aparte con los resultados del agrupamiento (no se edita, la llena el sistema)
function dibujarTablaResultados() {
  var tarjeta = document.getElementById("dash-card-resultados-tabla");
  var contenedor = document.getElementById("contenedor-tabla-resultados");
  if (!contenedor) return;

  var hayClusters = datos.asignaciones && datos.asignaciones.length > 0 && datos.filas > 0;
  if (!hayClusters) {
    contenedor.innerHTML = "";
    if (tarjeta) tarjeta.style.display = "none";
    return;
  }
  if (tarjeta) tarjeta.style.display = "block";

  // buscamos una columna de texto para poner el nombre de cada observacion
  var colNombres = null;
  for (var c = 0; c < datos.columnas.length; c++) {
    if (datos.columnas[c].tipo === "categorica") {
      colNombres = datos.columnas[c];
      break;
    }
  }

  // contamos cuantos hay en cada cluster
  var conteo = {};
  for (var i = 0; i < datos.asignaciones.length; i++) {
    var g = datos.asignaciones[i] + 1;
    if (conteo[g] === undefined) conteo[g] = 0;
    conteo[g]++;
  }

  var resumen = "";
  for (var clave in conteo) {
    resumen += "<span class='dash-cluster-pill dash-cluster-pill--" + clave + "'>Clúster " + clave + ": " + conteo[clave] + "</span> ";
  }

  var html = "<p class='tabla-resultados-resumen'>" + resumen + "</p>";
  html += "<div class='dash-tabla-contenedor'><table class='dash-tabla-data'>";
  html += "<thead><tr><th style='width: 38px; text-align: center;'>#</th><th>Observación</th><th style='width: 90px; text-align: center;'>Clúster</th></tr></thead>";
  html += "<tbody>";
  var total = Math.min(datos.asignaciones.length, datos.filas);
  for (var a = 0; a < total; a++) {
    // filasCluster dice a que fila de la tabla corresponde cada asignacion
    // (las filas incompletas no entran al cluster)
    var f = filaDeAsignacion(a);
    var nombre = "Fila " + (f + 1);
    if (colNombres && colNombres.valores[f] !== null && colNombres.valores[f] !== undefined && colNombres.valores[f] !== "") {
      nombre = colNombres.valores[f];
    }
    var numCluster = (datos.asignaciones[a] !== undefined && datos.asignaciones[a] !== null) ? (datos.asignaciones[a] + 1) : 1;
    html += "<tr>";
    html += "<td style='text-align: center; font-weight: 600; color: var(--color-texto-muted);'>" + (f + 1) + "</td>";
    html += "<td>" + escaparHTML(nombre) + "</td>";
    html += "<td style='text-align: center;'><span class='dash-cluster-pill dash-cluster-pill--" + numCluster + "'>" + numCluster + "</span></td>";
    html += "</tr>";
  }
  html += "</tbody></table></div>";

  contenedor.innerHTML = html;
}

// Notifica a los selectores y barra de estado que los datos han cambiado
function notificarCambioDatos() {
  // guardado automatico de la sesion (js/base/inicio.js)
  if (typeof guardarSesion === "function") guardarSesion();
  if (typeof actualizarTiposColumnas === "function") {
    actualizarTiposColumnas();
  }
  if (typeof actualizarSelectoresVariables === "function") {
    actualizarSelectoresVariables();
  }
  if (typeof actualizarResolucionPasoAPaso === "function") {
    actualizarResolucionPasoAPaso();
  }
  if (typeof actualizarBarraEstado === "function" && typeof seccionVisible === "function") {
    actualizarBarraEstado(seccionVisible());
  }
}

// ---- Historial de cambios: un registro de lo que se fue modificando (con la hora) ----
var historialCambios = [];

function registrarCambio(texto) {
  var ahora = new Date();
  var hora = ("0" + ahora.getHours()).slice(-2) + ":" + ("0" + ahora.getMinutes()).slice(-2) + ":" + ("0" + ahora.getSeconds()).slice(-2);
  var fecha = ahora.getFullYear() + "-" + ("0" + (ahora.getMonth() + 1)).slice(-2) + "-" + ("0" + ahora.getDate()).slice(-2);
  historialCambios.push({ fecha: fecha, hora: hora, texto: texto });
  if (historialCambios.length > 300) historialCambios.shift(); // no se guardan mas de 300
  try {
    localStorage.setItem("multistats_historial", JSON.stringify(historialCambios));
  } catch (e) {
    // si el navegador no deja guardar, el historial sigue en esta sesion
  }
}

function cargarHistorialCambios() {
  try {
    var texto = localStorage.getItem("multistats_historial");
    if (texto) historialCambios = JSON.parse(texto) || [];
  } catch (e) {
    historialCambios = [];
  }
}

// Muestra el historial en el reporte (lo mas nuevo primero)
function mostrarHistorialCambios() {
  limpiarResultados();
  mostrarTituloResultado("Historial de cambios");
  if (historialCambios.length === 0) {
    mostrarParrafo("Todavía no hay cambios registrados.");
  } else {
    mostrarParrafo(historialCambios.length + (historialCambios.length === 1 ? " cambio registrado" : " cambios registrados") + " (se guardan los últimos 300).");
    var filas = [];
    for (var i = historialCambios.length - 1; i >= 0; i--) {
      filas.push([historialCambios[i].fecha + " " + historialCambios[i].hora, historialCambios[i].texto]);
    }
    mostrarTabla(["Fecha y hora", "Cambio"], filas);
  }
  var panel = document.getElementById("panel-resultados");
  if (panel && historialCambios.length > 0) {
    var cont = document.createElement("div");
    cont.className = "res-botones-limpieza";
    cont.innerHTML = "<button type='button' class='dash-btn-outline' onclick='borrarHistorialCambios()'>Borrar historial</button>";
    panel.appendChild(cont);
  }
  if (typeof cambiarTabResolucion === "function") cambiarTabResolucion("reporte");
}

function borrarHistorialCambios() {
  if (typeof confirm === "function" && !confirm("¿Borrar todo el historial de cambios? Los datos no se modifican.")) return;
  historialCambios = [];
  try {
    localStorage.removeItem("multistats_historial");
  } catch (e) {
    // nada
  }
  mostrarHistorialCambios();
}

// ---- Deshacer: guardamos una copia de los datos antes de cada cambio ----
var historialDatos = [];

function guardarCopiaDatos() {
  var copia = JSON.stringify({ columnas: datos.columnas, filas: datos.filas, asignaciones: datos.asignaciones });
  historialDatos.push(copia);
  // no guardamos demasiadas copias
  if (historialDatos.length > 20) historialDatos.shift();
}

function deshacerCambio() {
  if (historialDatos.length === 0) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("No hay cambios para deshacer.", "aviso");
    return;
  }
  var copia = JSON.parse(historialDatos.pop());
  datos.columnas = copia.columnas;
  datos.filas = copia.filas;
  datos.asignaciones = copia.asignaciones;
  dibujarTabla();
  notificarCambioDatos();
  registrarCambio("Se deshizo el último cambio");
  if (typeof window.mostrarToast === "function") window.mostrarToast("Se deshizo el último cambio.", "info");
}

// Cambia el valor de una celda en la estructura de datos
function cambiarCelda(fila, columna, valor) {
  guardarCopiaDatos();
  var anterior = datos.columnas[columna].valores[fila];
  registrarCambio("Celda fila " + (fila + 1) + ", «" + datos.columnas[columna].nombre + "»: " +
    (anterior === null || anterior === undefined || anterior === "" ? "(vacía)" : anterior) + " → " + (valor === "" ? "(vacía)" : valor));
  if (valor === "") {
    datos.columnas[columna].valores[fila] = null;
  } else {
    var num = Number(valor);
    if (!isNaN(num) && valor.trim() !== "") {
      datos.columnas[columna].valores[fila] = num;
    } else {
      datos.columnas[columna].valores[fila] = valor;
    }
  }
  if (typeof actualizarTiposColumnas === "function") {
    actualizarTiposColumnas();
  }
  if (typeof actualizarResolucionPasoAPaso === "function") {
    actualizarResolucionPasoAPaso();
  }
  avisarCambioCelda();
}

// Al editar una celda o un nombre: se guarda la sesion y se rehace el analisis abierto (si hay uno)
function avisarCambioCelda() {
  if (typeof guardarSesion === "function") guardarSesion();
  if (typeof programarRecalculo === "function") programarRecalculo();
}

// Cambia el nombre de una columna
function cambiarNombreColumna(columna, nombre) {
  guardarCopiaDatos();
  registrarCambio("Columna «" + datos.columnas[columna].nombre + "» renombrada a «" + nombre + "»");
  datos.columnas[columna].nombre = nombre;
  if (typeof actualizarSelectoresVariables === "function") {
    actualizarSelectoresVariables();
  }
  avisarCambioCelda();
  if (typeof actualizarResolucionPasoAPaso === "function") {
    actualizarResolucionPasoAPaso();
  }
}

// Agrega una fila vacía
function agregarFila() {
  guardarCopiaDatos();
  registrarCambio("Se agregó 1 fila");
  for (var c = 0; c < datos.columnas.length; c++) {
    datos.columnas[c].valores.push(null);
  }
  datos.filas++;
  if (datos.asignaciones) datos.asignaciones.push(0);
  dibujarTabla();
  notificarCambioDatos();
}

// Agrega una columna vacía
function agregarColumna() {
  guardarCopiaDatos();
  registrarCambio("Se agregó 1 columna");
  var nuevoNombre = "C" + (datos.columnas.length + 1);
  var nuevaColumna = { nombre: nuevoNombre, tipo: "numerica", valores: [] };
  for (var f = 0; f < datos.filas; f++) {
    nuevaColumna.valores.push(null);
  }
  datos.columnas.push(nuevaColumna);
  dibujarTabla();
  notificarCambioDatos();
}

// Lee la cantidad que puso el usuario en una cajita (si no hay nada, es 1)
function leerCantidad(idInput) {
  var input = document.getElementById(idInput);
  var cant = input ? parseInt(input.value, 10) : 1;
  if (isNaN(cant) || cant < 1) cant = 1;
  if (cant > 500) cant = 500; // limite para que no se cuelgue la pagina
  return cant;
}

// Agrega las filas que el usuario pidio
function agregarVariasFilas() {
  var cant = leerCantidad("input-cant-filas");
  guardarCopiaDatos();
  registrarCambio("Se agregaron " + cant + (cant === 1 ? " fila" : " filas"));
  for (var i = 0; i < cant; i++) {
    for (var c = 0; c < datos.columnas.length; c++) {
      datos.columnas[c].valores.push(null);
    }
    datos.filas++;
    if (datos.asignaciones) datos.asignaciones.push(0);
  }
  dibujarTabla();
  notificarCambioDatos();
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Se agregaron " + cant + (cant === 1 ? " fila." : " filas."), "exito");
  }
}

// Agrega las columnas que el usuario pidio
function agregarVariasColumnas() {
  var cant = leerCantidad("input-cant-columnas");
  if (cant > 50) cant = 50;
  guardarCopiaDatos();
  registrarCambio("Se agregaron " + cant + (cant === 1 ? " columna" : " columnas"));
  for (var i = 0; i < cant; i++) {
    var nuevaColumna = { nombre: "C" + (datos.columnas.length + 1), tipo: "numerica", valores: [] };
    for (var f = 0; f < datos.filas; f++) {
      nuevaColumna.valores.push(null);
    }
    datos.columnas.push(nuevaColumna);
  }
  dibujarTabla();
  notificarCambioDatos();
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Se agregaron " + cant + (cant === 1 ? " columna." : " columnas."), "exito");
  }
}

// Color del encabezado de la tabla (lo elige el usuario)
function cambiarColorEncabezado(color) {
  if (!color) return;
  document.documentElement.style.setProperty("--color-tabla-head-bg", color);
  try {
    localStorage.setItem("multistats_color_encabezado", color);
  } catch (e) {
    // si el navegador no deja guardar, no pasa nada
  }
}

function cargarColorEncabezado() {
  var color = null;
  try {
    color = localStorage.getItem("multistats_color_encabezado");
  } catch (e) {
    color = null;
  }
  if (color) {
    cambiarColorEncabezado(color);
    var input = document.getElementById("input-color-encabezado");
    if (input) input.value = color;
  }
}

// Elimina una fila con confirmación
function eliminarFila(fila) {
  if (!confirm("¿Eliminar la fila " + (fila + 1) + "?")) return;
  guardarCopiaDatos();
  registrarCambio("Se eliminó la fila " + (fila + 1));
  for (var c = 0; c < datos.columnas.length; c++) {
    datos.columnas[c].valores.splice(fila, 1);
  }
  if (datos.asignaciones) datos.asignaciones.splice(fila, 1);
  datos.filas--;
  dibujarTabla();
  notificarCambioDatos();
}

// Elimina una columna con confirmación
function eliminarColumna(columna) {
  if (!confirm("¿Eliminar la columna " + datos.columnas[columna].nombre + "?")) return;
  guardarCopiaDatos();
  registrarCambio("Se eliminó la columna «" + datos.columnas[columna].nombre + "»");
  datos.columnas.splice(columna, 1);
  dibujarTabla();
  notificarCambioDatos();
}

// Reemplaza toda la estructura de datos (usado por importación y pegado)
function reemplazarDatos(nuevasColumnas) {
  guardarCopiaDatos();
  registrarCambio("Se cargaron datos nuevos (importar o pegar): " + nuevasColumnas.length + " columnas, " +
    (nuevasColumnas.length > 0 ? nuevasColumnas[0].valores.length : 0) + " filas");
  datos.columnas = nuevasColumnas;
  datos.filas = 0;
  if (nuevasColumnas.length > 0) {
    datos.filas = nuevasColumnas[0].valores.length;
  }
  datos.asignaciones = null;
  datos.seleccion = [];
  datos.resultados = null;
  dibujarTabla();
  notificarCambioDatos();
}
