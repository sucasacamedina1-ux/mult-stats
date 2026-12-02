// Importación de archivos CSV y pegado desde Excel

// Aviso al usuario con mostrarToast (P6) o, si esa rama aún no está, por consola
function avisarDatos(mensaje, tipo) {
  if (typeof window.mostrarToast === "function") window.mostrarToast(mensaje, tipo);
  else console.info(mensaje);
}

// Texto "N filas, M columnas" para los avisos
function resumenHoja() {
  return datos.filas + (datos.filas === 1 ? " fila" : " filas") + ", " +
    datos.columnas.length + (datos.columnas.length === 1 ? " columna" : " columnas");
}

// El archivo importado pasa a la lista de recientes de la pantalla de inicio
function recordarArchivo() {
  if (!nombreArchivoActual) return;
  if (typeof nombreProyecto !== "undefined") nombreProyecto = nombreArchivoActual;
  if (typeof agregarReciente === "function") agregarReciente(nombreArchivoActual);
  nombreArchivoActual = "";
}

// Tras cargar datos nuevos, los selectores de variables deben reflejarlos
function refrescarSelectores() {
  if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
  if (typeof actualizarBarraEstado === "function" && typeof seccionVisible === "function") {
    actualizarBarraEstado(seccionVisible());
  }
}

// Nombre del archivo que se esta importando (para la lista de recientes)
var nombreArchivoActual = "";

// Mira la extension del archivo y llama a la funcion que corresponde
function importarArchivo(archivo) {
  nombreArchivoActual = archivo.name;
  var nombre = archivo.name.toLowerCase();
  if (nombre.endsWith(".xlsx") || nombre.endsWith(".xls")) {
    importarExcel(archivo);
  } else {
    importarCSV(archivo);
  }
}

// Lee un archivo de Excel (.xlsx o .xls) usando la libreria SheetJS
function importarExcel(archivo) {
  if (typeof XLSX === "undefined") {
    avisarDatos("No se cargó la librería de Excel. Revisa tu conexión a internet.", "error");
    return;
  }

  var lector = new FileReader();

  lector.onload = function (evento) {
    try {
      var libro = XLSX.read(new Uint8Array(evento.target.result), { type: "array" });
      // usamos la primera hoja del libro
      var hoja = libro.Sheets[libro.SheetNames[0]];
      var filas = XLSX.utils.sheet_to_json(hoja, { header: 1, defval: "", blankrows: false });
      procesarFilasExcel(filas, libro.SheetNames[0]);
    } catch (e) {
      avisarDatos("No se pudo leer el archivo de Excel.", "error");
    }
  };

  lector.onerror = function () {
    avisarDatos("No se pudo leer el archivo de Excel.", "error");
  };

  lector.readAsArrayBuffer(archivo);
}

// Convierte las filas que vienen de Excel a la estructura de datos
function procesarFilasExcel(filas, nombreHoja) {
  if (filas.length === 0) {
    avisarDatos("La hoja de Excel está vacía.", "error");
    return;
  }

  // la primera fila es encabezado si tiene algun texto
  var primera = filas[0];
  var esEncabezado = false;
  for (var j = 0; j < primera.length; j++) {
    if (typeof primera[j] === "string" && primera[j].trim() !== "" && isNaN(Number(primera[j]))) {
      esEncabezado = true;
    }
  }

  var inicioDatos = esEncabezado ? 1 : 0;

  var maxCols = 0;
  for (var m = 0; m < filas.length; m++) {
    if (filas[m].length > maxCols) maxCols = filas[m].length;
  }

  var nuevasColumnas = [];
  for (var c = 0; c < maxCols; c++) {
    var nombre = "C" + (c + 1);
    if (esEncabezado && primera[c] !== undefined && String(primera[c]).trim() !== "") {
      nombre = String(primera[c]).trim();
    }
    nuevasColumnas.push({ nombre: nombre, tipo: "numerica", valores: [] });
  }

  for (var f = inicioDatos; f < filas.length; f++) {
    for (var c2 = 0; c2 < maxCols; c2++) {
      var celda = filas[f][c2];
      if (celda === undefined || celda === null || String(celda).trim() === "") {
        nuevasColumnas[c2].valores.push(null);
      } else if (typeof celda === "number") {
        nuevasColumnas[c2].valores.push(celda);
      } else {
        var num = Number(celda);
        if (!isNaN(num)) {
          nuevasColumnas[c2].valores.push(num);
        } else {
          nuevasColumnas[c2].valores.push(String(celda).trim());
        }
      }
    }
  }

  reemplazarDatos(nuevasColumnas);
  actualizarTiposColumnas();
  refrescarSelectores();
  recordarArchivo();
  avisarDatos("Excel importado: hoja \"" + nombreHoja + "\" (" + resumenHoja() + ")", "exito");
}

// Lee un archivo CSV y reemplaza los datos
function importarCSV(archivo) {
  var lector = new FileReader();

  lector.onload = function (evento) {
    var texto = evento.target.result;
    procesarCSV(texto);
  };

  lector.onerror = function () {
    avisarDatos("No se pudo leer el archivo CSV.", "error");
  };

  lector.readAsText(archivo);
}

// Elige el separador que mas aparece en la primera linea (coma, punto y coma o tabulacion),
// sin contar lo que esta entre comillas
function detectarDelimitador(texto) {
  var primeraLinea = texto.split(/\r?\n/)[0] || "";
  var sinComillas = primeraLinea.replace(/"[^"]*"/g, "");
  var opciones = [",", ";", "\t"];
  var mejor = ",";
  var veces = 0;
  for (var i = 0; i < opciones.length; i++) {
    var cuenta = sinComillas.split(opciones[i]).length - 1;
    if (cuenta > veces) {
      veces = cuenta;
      mejor = opciones[i];
    }
  }
  return mejor;
}

// Separa el texto en filas y celdas respetando las comillas:
// "Puno, Perú" es UNA celda, y "" dentro de comillas es una comilla escrita.
function separarCSV(texto, delimitador) {
  var filas = [];
  var fila = [];
  var celda = "";
  var dentroComillas = false;
  for (var i = 0; i < texto.length; i++) {
    var ch = texto[i];
    if (dentroComillas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          celda += '"';
          i++;
        } else {
          dentroComillas = false;
        }
      } else {
        celda += ch;
      }
    } else if (ch === '"') {
      dentroComillas = true;
    } else if (ch === delimitador) {
      fila.push(celda);
      celda = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      fila.push(celda);
      filas.push(fila);
      fila = [];
      celda = "";
    } else {
      celda += ch;
    }
  }
  if (celda !== "" || fila.length > 0) {
    fila.push(celda);
    filas.push(fila);
  }
  // se quitan las filas totalmente vacias
  return filas.filter(function (f) {
    for (var j = 0; j < f.length; j++) if (f[j].trim() !== "") return true;
    return false;
  });
}

// Procesa el texto CSV y reemplaza la estructura de datos
function procesarCSV(texto) {
  // se quita la marca BOM que pone Excel al inicio del archivo
  if (texto.charCodeAt(0) === 0xFEFF) texto = texto.slice(1);
  var delimitador = detectarDelimitador(texto);
  var filas = separarCSV(texto, delimitador);

  if (filas.length === 0) {
    avisarDatos("El archivo CSV está vacío.", "error");
    return;
  }

  // Detectar si la primera fila es encabezado
  var primera = filas[0];
  var esEncabezado = false;
  var numerosEnPrimera = 0;
  for (var j = 0; j < primera.length; j++) {
    var num = Number(primera[j]);
    if (!isNaN(num) && primera[j].trim() !== "") numerosEnPrimera++;
  }
  if (numerosEnPrimera < primera.length) {
    esEncabezado = true;
  }

  var nombresColumnas = [];
  var inicioDatos = 0;

  if (esEncabezado) {
    nombresColumnas = primera;
    inicioDatos = 1;
  } else {
    for (var k = 0; k < primera.length; k++) {
      nombresColumnas.push("C" + (k + 1));
    }
  }

  // Detectar número máximo de columnas
  var maxCols = nombresColumnas.length;
  for (var m = inicioDatos; m < filas.length; m++) {
    if (filas[m].length > maxCols) maxCols = filas[m].length;
  }

  // Completar nombres si faltan
  while (nombresColumnas.length < maxCols) {
    nombresColumnas.push("C" + (nombresColumnas.length + 1));
  }

  // Construir columnas
  var nuevasColumnas = [];
  for (var c = 0; c < maxCols; c++) {
    nuevasColumnas.push({
      nombre: nombresColumnas[c].trim() || ("C" + (c + 1)),
      tipo: "numerica",
      valores: []
    });
  }

  // Llenar valores
  for (var f = inicioDatos; f < filas.length; f++) {
    for (var c2 = 0; c2 < maxCols; c2++) {
      var celda = filas[f][c2];
      if (celda === undefined || celda.trim() === "") {
        nuevasColumnas[c2].valores.push(null);
      } else {
        var num = Number(celda);
        if (!isNaN(num) && celda.trim() !== "") {
          nuevasColumnas[c2].valores.push(num);
        } else {
          nuevasColumnas[c2].valores.push(celda.trim());
        }
      }
    }
  }

  reemplazarDatos(nuevasColumnas);
  actualizarTiposColumnas();
  refrescarSelectores();
  recordarArchivo();
  avisarDatos("Datos importados con éxito (" + resumenHoja() + ")", "exito");
}

// Pegado desde Excel (tabulaciones y saltos de línea)
function pegarDesdeTexto(texto) {
  var lineas = texto.split(/\r?\n/);
  var filas = [];

  for (var i = 0; i < lineas.length; i++) {
    var linea = lineas[i];
    if (linea.trim() === "") continue;
    filas.push(linea.split("\t"));
  }

  if (filas.length === 0) {
    avisarDatos("No hay datos para pegar.", "error");
    return;
  }

  // Detectar encabezado en la primera fila
  var primera = filas[0];
  var esEncabezado = false;
  var numerosEnPrimera = 0;
  for (var p = 0; p < primera.length; p++) {
    var numP = Number(primera[p]);
    if (!isNaN(numP) && primera[p].trim() !== "") numerosEnPrimera++;
  }
  if (numerosEnPrimera < primera.length && filas.length > 1) {
    esEncabezado = true;
  }

  var nombresColumnas = [];
  var inicioDatos = 0;

  if (esEncabezado) {
    nombresColumnas = primera;
    inicioDatos = 1;
  } else {
    for (var k = 0; k < primera.length; k++) {
      nombresColumnas.push("C" + (k + 1));
    }
  }

  var maxCols = nombresColumnas.length;
  for (var j = inicioDatos; j < filas.length; j++) {
    if (filas[j].length > maxCols) maxCols = filas[j].length;
  }

  while (nombresColumnas.length < maxCols) {
    nombresColumnas.push("C" + (nombresColumnas.length + 1));
  }

  var nuevasColumnas = [];
  for (var c = 0; c < maxCols; c++) {
    nuevasColumnas.push({
      nombre: nombresColumnas[c].trim() || ("C" + (c + 1)),
      tipo: "numerica",
      valores: []
    });
  }

  for (var f = inicioDatos; f < filas.length; f++) {
    for (var c2 = 0; c2 < maxCols; c2++) {
      var celda = filas[f][c2];
      if (celda === undefined || celda.trim() === "") {
        nuevasColumnas[c2].valores.push(null);
      } else {
        var num = Number(celda);
        if (!isNaN(num) && celda.trim() !== "") {
          nuevasColumnas[c2].valores.push(num);
        } else {
          nuevasColumnas[c2].valores.push(celda.trim());
        }
      }
    }
  }

  reemplazarDatos(nuevasColumnas);
  actualizarTiposColumnas();
  refrescarSelectores();
  avisarDatos("Datos pegados con éxito (" + resumenHoja() + ")", "exito");
}
