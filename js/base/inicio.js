// Pantalla de inicio (como Excel, Minitab o SPSS): lo primero que se ve al abrir MultiStats.
// Tarjetas grandes para empezar, ejemplos de clase, archivos recientes y la ultima sesion.
// Tambien: guardar y abrir el proyecto (.json) y el guardado automatico de la sesion.

var CLAVE_SESION = "multistats_sesion";
var CLAVE_RECIENTES = "multistats_recientes";
var CLAVE_SIN_INICIO = "multistats_sin_inicio";
var nombreProyecto = "Sin título";

// ---- Guardado automatico: cada cambio en los datos se guarda en el navegador ----
var temporizadorSesion = null;
function guardarSesion() {
  // se espera un momento para no guardar en cada tecla
  if (temporizadorSesion) clearTimeout(temporizadorSesion);
  temporizadorSesion = setTimeout(function () {
    try {
      localStorage.setItem(CLAVE_SESION, JSON.stringify(armarProyecto()));
    } catch (e) {
      // si los datos son muy grandes el navegador no deja guardarlos; no pasa nada
    }
  }, 600);
}

function leerSesion() {
  try {
    var texto = localStorage.getItem(CLAVE_SESION);
    return texto ? JSON.parse(texto) : null;
  } catch (e) {
    return null;
  }
}

// ---- Proyecto: datos + opciones en un solo objeto ----
function armarProyecto() {
  var parametros = {};
  var ids = ["dash-input-k", "dash-select-algoritmo", "dash-select-distancia", "dash-input-q", "dash-input-semilla",
    "dash-select-tipo-jerarquico", "dash-select-enlace", "dash-input-clara-muestras", "dash-input-clara-tamano",
    "dash-input-eps", "dash-input-minpts"];
  for (var i = 0; i < ids.length; i++) {
    var el = document.getElementById(ids[i]);
    if (el) parametros[ids[i]] = el.value;
  }
  var chk = document.getElementById("check-estandarizar");
  return {
    programa: "MultiStats",
    version: 1,
    nombre: nombreProyecto,
    fecha: new Date().toISOString(),
    columnas: datos.columnas,
    parametros: parametros,
    estandarizar: chk ? chk.checked : false,
    menu: typeof opcionesMenu !== "undefined" ? opcionesMenu : null
  };
}

function aplicarProyecto(proyecto) {
  if (!proyecto || !proyecto.columnas || proyecto.columnas.length === 0) {
    avisarInicio("El archivo no es un proyecto de MultiStats.", "error");
    return false;
  }
  nombreProyecto = proyecto.nombre || "Sin título";
  reemplazarDatos(proyecto.columnas);
  if (typeof actualizarTiposColumnas === "function") actualizarTiposColumnas();
  var parametros = proyecto.parametros || {};
  for (var id in parametros) {
    var el = document.getElementById(id);
    if (el && parametros[id] !== undefined) el.value = parametros[id];
  }
  var chk = document.getElementById("check-estandarizar");
  if (chk) chk.checked = !!proyecto.estandarizar;
  var marca = document.getElementById("marca-estandarizar");
  if (marca) marca.textContent = proyecto.estandarizar ? "✓" : "";
  if (proyecto.menu && typeof opcionesMenu !== "undefined") {
    for (var clave in proyecto.menu) {
      if (opcionesMenu[clave] !== undefined) opcionesMenu[clave] = proyecto.menu[clave];
    }
    if (typeof guardarOpcionesMenu === "function") guardarOpcionesMenu();
  }
  if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
  if (typeof dibujarSubmenus === "function") dibujarSubmenus();
  if (typeof ejecutarClusteringDashboard === "function") ejecutarClusteringDashboard(true);
  return true;
}

// Descarga el proyecto como archivo .json (se puede volver a abrir despues)
function guardarProyecto() {
  pedirDatos("Guardar proyecto", [
    { etiqueta: "Nombre del proyecto", valor: nombreProyecto === "Sin título" ? "mi_proyecto" : nombreProyecto,
      ayuda: "Se descarga un archivo .multistats.json con los datos y las opciones. Ábrelo luego con «Abrir proyecto»." }
  ], function (v) {
    var nombre = v[0].trim();
    if (nombre === "") return "Escribe un nombre.";
    nombreProyecto = nombre;
    var texto = JSON.stringify(armarProyecto(), null, 1);
    var blob = new Blob([texto], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre.replace(/[\\/:*?"<>|]/g, "_") + ".multistats.json";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
    agregarReciente(nombre + ".multistats.json", armarProyecto());
    avisarInicio("Proyecto guardado: " + enlace.download, "exito");
  });
}

// Abre un proyecto .json (o, si eligen un Excel o CSV, lo importa como siempre)
function abrirProyecto() {
  var input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,.csv,.xlsx,.xls";
  input.addEventListener("change", function () {
    if (input.files && input.files[0]) abrirArchivoInicio(input.files[0]);
  });
  input.click();
}

function abrirArchivoInicio(archivo) {
  var nombre = archivo.name.toLowerCase();
  if (nombre.endsWith(".json")) {
    var lector = new FileReader();
    lector.onload = function (e) {
      var proyecto = null;
      try {
        proyecto = JSON.parse(e.target.result);
      } catch (error) {
        avisarInicio("No se pudo leer el proyecto.", "error");
        return;
      }
      if (aplicarProyecto(proyecto)) {
        agregarReciente(archivo.name, proyecto);
        cerrarInicio();
        avisarInicio("Proyecto abierto: " + archivo.name, "exito");
      }
    };
    lector.readAsText(archivo);
    return;
  }
  importarArchivo(archivo);
  cerrarInicio();
}

// ---- Recientes: los ultimos 6 archivos (con sus datos, si no son muy grandes) ----
function leerRecientes() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_RECIENTES)) || [];
  } catch (e) {
    return [];
  }
}

function agregarReciente(nombre, proyecto) {
  if (!proyecto) proyecto = armarProyecto();
  var lista = leerRecientes().filter(function (r) { return r.nombre !== nombre; });
  var item = {
    nombre: nombre,
    fecha: new Date().toISOString(),
    filas: proyecto.columnas.length ? proyecto.columnas[0].valores.length : 0,
    columnas: proyecto.columnas.length,
    proyecto: proyecto
  };
  lista.unshift(item);
  lista = lista.slice(0, 6);
  try {
    localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(lista));
  } catch (e) {
    // si no entra con los datos, se guarda solo el nombre
    item.proyecto = null;
    try { localStorage.setItem(CLAVE_RECIENTES, JSON.stringify(lista)); } catch (e2) { /* nada */ }
  }
}

function abrirReciente(indice) {
  var item = leerRecientes()[indice];
  if (!item) return;
  if (!item.proyecto) {
    avisarInicio("Ese archivo era muy grande para guardarlo en el navegador. Ábrelo de nuevo con «Abrir archivo».", "aviso");
    return;
  }
  if (aplicarProyecto(item.proyecto)) {
    agregarReciente(item.nombre, item.proyecto);
    cerrarInicio();
  }
}

// ---- Formas de empezar ----
function empezarHojaEnBlanco() {
  var columnas = [];
  for (var c = 0; c < 3; c++) {
    var valores = [];
    for (var f = 0; f < 10; f++) valores.push(null);
    columnas.push({ nombre: "Variable " + (c + 1), tipo: "numerica", valores: valores });
  }
  nombreProyecto = "Sin título";
  reemplazarDatos(columnas);
  if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
  cerrarInicio();
  irATabla("Escribe tus datos. Haz doble clic en el nombre de una columna para cambiarlo.");
}

function empezarPegando() {
  cerrarInicio();
  irATabla("Copia las celdas en Excel (con los nombres de columna) y pulsa Ctrl + V aquí.");
}

function irATabla(mensaje) {
  var tabla = document.getElementById("contenedor-tabla");
  if (tabla) {
    tabla.scrollIntoView({ behavior: "smooth", block: "center" });
    tabla.focus();
  }
  if (mensaje) avisarInicio(mensaje, "info");
}

// Ejemplos de clase
var EJEMPLOS_INICIO = [
  {
    titulo: "Semana 13 · PAM", detalle: "6 alumnos, 2 variables (ejemplo de clase)", icono: "M3 3h18v18H3z",
    cargar: function () {
      return [
        { nombre: "Estudiante", tipo: "categorica", valores: ["A", "B", "C", "D", "E", "F"] },
        { nombre: "Horas de estudio", tipo: "numerica", valores: [2, 3, 4, 8, 9, 10] },
        { nombre: "Nota", tipo: "numerica", valores: [4, 5, 4, 9, 8, 9] }
      ];
    }
  },
  {
    titulo: "Semana 15 · CLARA", detalle: "10 estudiantes, horas de estudio", icono: "M4 20V10M10 20V4M16 20v-6M22 20H2",
    cargar: function () {
      return [
        { nombre: "Estudiante", tipo: "categorica", valores: ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10"] },
        { nombre: "Horas de estudio", tipo: "numerica", valores: [1, 2, 3, 4, 5, 20, 21, 22, 23, 24] }
      ];
    }
  },
  {
    titulo: "16 estudiantes · PCA", detalle: "4 variables para PCA y regresión", icono: "M12 2v20M2 12h20",
    cargar: null // usa cargarDatosEjemplo()
  },
  {
    titulo: "Clásico A–F", detalle: "El ejemplo con el que abre MultiStats", icono: "M5 12h14",
    cargar: function () {
      return [
        { nombre: "Estudiante", tipo: "categorica", valores: ["A", "B", "C", "D", "E", "F"] },
        { nombre: "Horas de estudio", tipo: "numerica", valores: [1, 3, 5, 7, 9, 11] },
        { nombre: "Nota promedio", tipo: "numerica", valores: [9, 11, 13, 16, 18, 20] }
      ];
    }
  }
];

function abrirEjemplo(indice) {
  var ej = EJEMPLOS_INICIO[indice];
  if (!ej) return;
  nombreProyecto = ej.titulo;
  if (ej.cargar) {
    reemplazarDatos(ej.cargar());
    if (typeof actualizarTiposColumnas === "function") actualizarTiposColumnas();
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarClusteringDashboard === "function") ejecutarClusteringDashboard();
  } else {
    cargarDatosEjemplo();
  }
  cerrarInicio();
  avisarInicio("Ejemplo cargado: " + ej.titulo + ". Prueba el menú Analizar de arriba.", "exito");
}

function continuarSesion() {
  var sesion = leerSesion();
  if (sesion && aplicarProyecto(sesion)) {
    cerrarInicio();
    avisarInicio("Se recuperó tu última sesión.", "exito");
  }
}

function avisarInicio(mensaje, tipo) {
  if (typeof window.mostrarToast === "function") window.mostrarToast(mensaje, tipo || "info");
}

// ---- Dibujo de la pantalla ----
function iconoInicio(ruta) {
  return "<svg viewBox='0 0 24 24' aria-hidden='true' class='inicio-icono-svg'><path d='" + ruta + "'/></svg>";
}

function fechaCorta(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  var hoy = new Date();
  var dias = Math.floor((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  var hora = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  if (dias === 0) return "hoy " + hora;
  if (dias === 1) return "ayer " + hora;
  return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
}

function tarjetaInicio(accion, icono, titulo, texto, principal) {
  return "<button type='button' class='inicio-tarjeta" + (principal ? " inicio-tarjeta--principal" : "") + "' onclick='" + accion + "'>" +
    "<span class='inicio-tarjeta-icono'>" + iconoInicio(icono) + "</span>" +
    "<span class='inicio-tarjeta-titulo'>" + titulo + "</span>" +
    "<span class='inicio-tarjeta-texto'>" + texto + "</span></button>";
}

function mostrarInicio() {
  cerrarInicio();
  var sesion = leerSesion();
  var recientes = leerRecientes();

  var html = "<div class='inicio-caja' role='dialog' aria-modal='true' aria-labelledby='inicio-titulo'>";

  // franja institucional
  html += "<header class='inicio-cabecera'>" +
    "<img src='assets/logo.jpg' alt='' class='inicio-logo'>" +
    "<div><p class='inicio-institucion'>Universidad Nacional del Altiplano · FINESI</p>" +
    "<h1 id='inicio-titulo' class='inicio-titulo'>Multi<span>Stats</span></h1>" +
    "<p class='inicio-lema'>Estadística y aprendizaje no supervisado, paso a paso</p></div>" +
    "<button type='button' class='inicio-cerrar' onclick='cerrarInicio()' title='Ir a la hoja de trabajo'>×</button>" +
    "</header>";

  html += "<div class='inicio-cuerpo'>";

  // continuar donde se quedo
  if (sesion && sesion.columnas && sesion.columnas.length > 0) {
    var filasSesion = sesion.columnas[0].valores.length;
    html += "<button type='button' class='inicio-continuar' onclick='continuarSesion()'>" +
      "<span class='inicio-continuar-icono'>" + iconoInicio("M5 12h14M13 6l6 6-6 6") + "</span>" +
      "<span><strong>Continuar donde lo dejaste</strong><small>" + escaparHTML(sesion.nombre || "Sin título") + " · " +
      filasSesion + " filas × " + sesion.columnas.length + " columnas · " + fechaCorta(sesion.fecha) + "</small></span></button>";
  }

  html += "<h2 class='inicio-subtitulo'>¿Cómo quieres empezar?</h2><div class='inicio-tarjetas'>";
  html += tarjetaInicio("abrirProyecto()", "M3 7h6l2 2h10v10H3z", "Abrir archivo", "Excel, CSV o un proyecto guardado", true);
  html += tarjetaInicio("empezarHojaEnBlanco()", "M5 3h10l4 4v14H5zM9 12h6M12 9v6", "Hoja en blanco", "Escribe tus propios datos");
  html += tarjetaInicio("empezarPegando()", "M8 4h8v4H8zM6 6H4v16h16V6h-2", "Pegar desde Excel", "Copia las celdas y pulsa Ctrl + V");
  html += "</div>";

  html += "<div id='inicio-soltar' class='inicio-soltar'>" + iconoInicio("M12 3v12M7 10l5 5 5-5M4 21h16") +
    "<span>O arrastra aquí tu archivo de Excel o CSV</span></div>";

  html += "<div class='inicio-columnas'>";
  // ejemplos
  html += "<section><h2 class='inicio-subtitulo'>Ejemplos de clase</h2><div class='inicio-lista'>";
  for (var e = 0; e < EJEMPLOS_INICIO.length; e++) {
    html += "<button type='button' class='inicio-fila' onclick='abrirEjemplo(" + e + ")'>" +
      "<span class='inicio-fila-icono'>" + iconoInicio(EJEMPLOS_INICIO[e].icono) + "</span>" +
      "<span><strong>" + EJEMPLOS_INICIO[e].titulo + "</strong><small>" + EJEMPLOS_INICIO[e].detalle + "</small></span></button>";
  }
  html += "</div></section>";

  // recientes
  html += "<section><h2 class='inicio-subtitulo'>Recientes</h2><div class='inicio-lista'>";
  if (recientes.length === 0) {
    html += "<p class='inicio-vacio'>Aquí aparecerán los archivos que abras.</p>";
  }
  for (var r = 0; r < recientes.length; r++) {
    html += "<button type='button' class='inicio-fila' onclick='abrirReciente(" + r + ")'>" +
      "<span class='inicio-fila-icono'>" + iconoInicio("M6 2h9l5 5v15H6zM14 2v6h6") + "</span>" +
      "<span><strong>" + escaparHTML(recientes[r].nombre) + "</strong><small>" + recientes[r].filas + " × " + recientes[r].columnas +
      " · " + fechaCorta(recientes[r].fecha) + "</small></span></button>";
  }
  html += "</div></section></div>";

  // guia de 3 pasos
  html += "<ol class='inicio-pasos'>" +
    "<li><span>1</span><div><strong>Carga tus datos</strong><small>Abre un archivo, pega o escribe en la tabla.</small></div></li>" +
    "<li><span>2</span><div><strong>Elige un análisis</strong><small>Menú Analizar o Gráficos.</small></div></li>" +
    "<li><span>3</span><div><strong>Lee el resultado</strong><small>Reporte, gráficos y resolución paso a paso.</small></div></li>" +
    "</ol>";

  html += "<label class='inicio-recordar'><input type='checkbox' id='inicio-no-mostrar'" + (noMostrarInicio() ? " checked" : "") +
    " onchange='cambiarNoMostrarInicio(this.checked)'> No mostrar al abrir (vuelve con Archivo → Pantalla de inicio)</label>";

  html += "</div></div>";

  var fondo = document.createElement("div");
  fondo.id = "pantalla-inicio";
  fondo.className = "inicio-fondo";
  fondo.innerHTML = html;
  document.body.appendChild(fondo);
  document.body.classList.add("inicio-abierto");

  activarSoltarArchivo(document.getElementById("inicio-soltar"));
  fondo.addEventListener("keydown", function (e) {
    if (e.key === "Escape") cerrarInicio();
  });
  var primera = fondo.querySelector(".inicio-continuar, .inicio-tarjeta");
  if (primera) primera.focus();
}

function cerrarInicio() {
  var pantalla = document.getElementById("pantalla-inicio");
  if (pantalla && pantalla.parentNode) pantalla.parentNode.removeChild(pantalla);
  if (document.body) document.body.classList.remove("inicio-abierto");
}

function activarSoltarArchivo(zona) {
  if (!zona) return;
  ["dragenter", "dragover"].forEach(function (tipo) {
    zona.addEventListener(tipo, function (e) { e.preventDefault(); zona.classList.add("inicio-soltar--activo"); });
  });
  ["dragleave", "drop"].forEach(function (tipo) {
    zona.addEventListener(tipo, function (e) { e.preventDefault(); zona.classList.remove("inicio-soltar--activo"); });
  });
  zona.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) abrirArchivoInicio(e.dataTransfer.files[0]);
  });
  zona.addEventListener("click", abrirProyecto);
}

function noMostrarInicio() {
  try {
    return localStorage.getItem(CLAVE_SIN_INICIO) === "1";
  } catch (e) {
    return false;
  }
}

function cambiarNoMostrarInicio(valor) {
  try {
    if (valor) localStorage.setItem(CLAVE_SIN_INICIO, "1");
    else localStorage.removeItem(CLAVE_SIN_INICIO);
  } catch (e) {
    // nada
  }
}

document.addEventListener("DOMContentLoaded", function () {
  if (!noMostrarInicio()) mostrarInicio();
});
