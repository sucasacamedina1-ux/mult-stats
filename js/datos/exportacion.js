// Exportación de datos a CSV

function exportarCSV() {
  if (datos.columnas.length === 0) {
    if (typeof window.mostrarToast === "function") {
      window.mostrarToast("No hay datos para exportar.", "aviso");
    } else {
      alert("No hay datos para exportar.");
    }
    return;
  }

  var escaparCSV = function (str) {
    if (str === null || str === undefined) return "";
    var s = String(str);
    if (s.indexOf(",") !== -1 || s.indexOf("\"") !== -1 || s.indexOf("\n") !== -1 || s.indexOf("\r") !== -1) {
      return "\"" + s.replace(/\"/g, "\"\"") + "\"";
    }
    return s;
  };

  var lineas = [];

  // Encabezado
  var encabezado = [];
  for (var c = 0; c < datos.columnas.length; c++) {
    encabezado.push(escaparCSV(datos.columnas[c].nombre));
  }
  lineas.push(encabezado.join(","));

  // Filas
  for (var f = 0; f < datos.filas; f++) {
    var fila = [];
    for (var c2 = 0; c2 < datos.columnas.length; c2++) {
      var v = datos.columnas[c2].valores[f];
      fila.push(escaparCSV(v));
    }
    lineas.push(fila.join(","));
  }

  var contenido = "\uFEFF" + lineas.join("\r\n"); // BOM para compatibilidad con Excel
  var blob = new Blob([contenido], { type: "text/csv;charset=utf-8;" });
  var url = URL.createObjectURL(blob);

  var enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "multistats_datos.csv";
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);

  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Archivo multistats_datos.csv exportado.", "exito");
  }
}

// Exportación a Excel (.xlsx) con la libreria SheetJS
// Hoja 1: los datos. Hoja 2: resultados del cluster (si ya se ejecuto)
function exportarExcel() {
  if (datos.columnas.length === 0) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("No hay datos para exportar.", "aviso");
    return;
  }
  if (typeof XLSX === "undefined") {
    if (typeof window.mostrarToast === "function") {
      window.mostrarToast("No se cargó la librería de Excel. Revisa tu conexión a internet.", "error");
    }
    return;
  }

  // armamos la hoja de datos como lista de filas
  var filasDatos = [];
  var encabezado = [];
  for (var c = 0; c < datos.columnas.length; c++) {
    encabezado.push(datos.columnas[c].nombre);
  }
  filasDatos.push(encabezado);

  for (var f = 0; f < datos.filas; f++) {
    var fila = [];
    for (var c2 = 0; c2 < datos.columnas.length; c2++) {
      var v = datos.columnas[c2].valores[f];
      fila.push(v === null || v === undefined ? "" : v);
    }
    filasDatos.push(fila);
  }

  var libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filasDatos), "Datos");

  // hoja de resultados del cluster, separada de los datos
  if (datos.asignaciones && datos.asignaciones.length > 0) {
    var filasRes = [["Fila", "Clúster"]];
    var total = Math.min(datos.asignaciones.length, datos.filas);
    for (var i = 0; i < total; i++) {
      filasRes.push([filaDeAsignacion(i) + 1, datos.asignaciones[i] + 1]);
    }
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filasRes), "Resultados");
  }

  XLSX.writeFile(libro, "multistats_datos.xlsx");

  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Archivo multistats_datos.xlsx exportado.", "exito");
  }
}

// Exporta el perfil descriptivo de las variables numericas a CSV.
// Va separado con punto y coma y con coma decimal, que es como lo abre el Excel en español.
function exportarResumenCSV() {
  var lineas = [["Variable", "n", "Media", "Mediana", "Desviación estándar", "CV (%)", "Q1", "Q3",
    "Mínimo", "Máximo", "Asimetría", "Curtosis", "Atípicos (1.5·IQR)"]];
  var decimal = function (v) {
    if (v === null || v === undefined || isNaN(v)) return "";
    return String(Math.round(v * 10000) / 10000).replace(".", ",");
  };
  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    if (col.tipo !== "numerica") continue;
    var valores = valoresNumericosValidos(col.valores);
    var r = resumenUnivariado(valores);
    if (!r) continue;
    var atipicos = atipicosIQR(valores).valores.map(decimal).join(" | ");
    lineas.push([col.nombre, r.n, decimal(r.media), decimal(r.mediana), decimal(r.desviacionMuestral),
      decimal(r.coeficienteVariacion), decimal(r.cuartiles.q1), decimal(r.cuartiles.q3), decimal(r.minimo),
      decimal(r.maximo), decimal(r.asimetria), decimal(r.curtosis), atipicos === "" ? "Ninguno" : atipicos]);
  }
  if (lineas.length === 1) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("No hay variables numéricas para resumir.", "aviso");
    return;
  }
  var texto = lineas.map(function (fila) {
    return fila.map(function (v) { return "\"" + String(v).replace(/"/g, "\"\"") + "\""; }).join(";");
  }).join("\r\n");
  var blob = new Blob(["\uFEFF" + texto], { type: "text/csv;charset=utf-8;" });
  var url = URL.createObjectURL(blob);
  var enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "multistats_resumen.csv";
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
  if (typeof window.mostrarToast === "function") window.mostrarToast("Resumen exportado: multistats_resumen.csv", "exito");
}

// Conjunto de ejemplo: 16 estudiantes con 4 variables (sirve para PCA, clúster y regresión múltiple)
function cargarDatosEjemplo() {
  var estudiantes = ["Ana", "Beto", "Carla", "Dante", "Elsa", "Fidel", "Gina", "Hugo",
    "Inés", "Joel", "Kelly", "Luis", "Mery", "Nilo", "Olga", "Pablo"];
  var horas = [2, 3, 4, 5, 6, 7, 8, 3, 4, 5, 6, 7, 2, 8, 5, 4];
  var asistencia = [78, 84, 89, 91, 94, 96, 99, 81, 87, 92, 93, 98, 76, 97, 90, 85];
  var nota = [10, 12, 13, 15, 16, 17, 19, 11, 13, 14, 16, 18, 9, 18, 15, 12];
  var sueno = [5, 7, 7, 8, 7, 8, 8, 6, 7, 7, 8, 8, 5, 7, 7, 6];
  reemplazarDatos([
    { nombre: "Estudiante", tipo: "categorica", valores: estudiantes },
    { nombre: "Horas de estudio", tipo: "numerica", valores: horas },
    { nombre: "Asistencia (%)", tipo: "numerica", valores: asistencia },
    { nombre: "Nota", tipo: "numerica", valores: nota },
    { nombre: "Horas de sueño", tipo: "numerica", valores: sueno }
  ]);
  actualizarTiposColumnas();
  if (typeof refrescarSelectores === "function") refrescarSelectores();
  if (typeof ejecutarClusteringDashboard === "function") ejecutarClusteringDashboard();
  if (typeof window.mostrarToast === "function") window.mostrarToast("Se cargó el conjunto de ejemplo (16 estudiantes, 4 variables).", "exito");
}
