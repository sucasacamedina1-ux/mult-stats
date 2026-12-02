// Herramientas para las variables (como en SPSS):
//   - Calcular una nueva variable con una formula: IMC = [Peso] / [Talla]^2
//   - Recodificar una variable numerica en rangos: Edad → Joven / Adulto / Mayor
//   - Vista de variables: nombre, tipo, etiqueta y valores que cuentan como perdidos

var FUNCIONES_FORMULA = {
  raiz: "Math.sqrt", sqrt: "Math.sqrt", ln: "Math.log", log: "Math.log10", abs: "Math.abs",
  exp: "Math.exp", redondear: "Math.round", round: "Math.round", min: "Math.min", max: "Math.max"
};

// Convierte "[Peso] / [Talla]^2" en una funcion de JavaScript segura.
// Solo se aceptan: numeros, + - * / ^ ( ) , nombres de columna entre corchetes y las funciones de arriba.
function compilarFormula(texto) {
  var usadas = [];
  var js = "";
  var i = 0;
  while (i < texto.length) {
    var ch = texto[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === "[") {
      var fin = texto.indexOf("]", i);
      if (fin === -1) return { error: "Falta cerrar el corchete ]." };
      var nombre = texto.slice(i + 1, fin).trim();
      var idx = buscarIndiceColumna(nombre);
      if (idx === -1) return { error: "No existe la columna «" + nombre + "»." };
      if (usadas.indexOf(idx) === -1) usadas.push(idx);
      js += "v[" + idx + "]";
      i = fin + 1;
      continue;
    }
    var numero = /^\d+(\.\d+)?/.exec(texto.slice(i));
    if (numero) { js += numero[0]; i += numero[0].length; continue; }
    var palabra = /^[a-zA-Z]+/.exec(texto.slice(i));
    if (palabra) {
      var f = FUNCIONES_FORMULA[palabra[0].toLowerCase()];
      if (!f) return { error: "No se conoce «" + palabra[0] + "». Los nombres de columna van entre corchetes: [Peso]." };
      js += f;
      i += palabra[0].length;
      continue;
    }
    if ("+-*/(),".indexOf(ch) !== -1) { js += ch; i++; continue; }
    if (ch === "^") { js += "**"; i++; continue; }
    return { error: "No se entiende el símbolo «" + ch + "»." };
  }
  if (usadas.length === 0) return { error: "La fórmula debe usar al menos una columna, por ejemplo [Peso]." };
  try {
    return { funcion: new Function("v", "return (" + js + ");"), usadas: usadas };
  } catch (e) {
    return { error: "La fórmula está incompleta (revisa los paréntesis y operadores)." };
  }
}

function calcularNuevaVariable() {
  var ejemplo = columnasNumericas().slice(0, 2).map(function (c) { return "[" + c.nombre + "]"; });
  pedirDatos("Calcular nueva variable", [
    { etiqueta: "Nombre de la nueva columna", valor: "", ayuda: "Ejemplo: IMC" },
    { etiqueta: "Fórmula", valor: ejemplo.length === 2 ? ejemplo[0] + " / " + ejemplo[1] : "",
      ayuda: "Columnas entre corchetes. Operadores + − * / ^ y funciones raiz(), ln(), log(), abs(), exp(), redondear(). Ejemplo: [Peso] / [Talla]^2" }
  ], function (v) {
    var nombre = v[0].trim();
    if (nombre === "") return "Escribe el nombre de la nueva columna.";
    if (buscarIndiceColumna(nombre) !== -1) return "Ya existe una columna con ese nombre.";
    var formula = compilarFormula(v[1]);
    if (formula.error) return formula.error;

    var valores = [];
    var vacios = 0;
    for (var f = 0; f < datos.filas; f++) {
      var fila = [];
      var completa = true;
      for (var c = 0; c < datos.columnas.length; c++) {
        var x = datos.columnas[c].valores[f];
        if (formula.usadas.indexOf(c) !== -1 && (esValorPerdido(x) || isNaN(Number(x)))) completa = false;
        fila.push(Number(x));
      }
      var resultado = completa ? formula.funcion(fila) : null;
      if (resultado === null || !isFinite(resultado)) { valores.push(null); vacios++; }
      else valores.push(Math.round(resultado * 1e6) / 1e6);
    }
    guardarCopiaDatos();
    datos.columnas.push({ nombre: nombre, tipo: "numerica", valores: valores });
    registrarCambio("Nueva variable «" + nombre + "» = " + v[1].trim());
    dibujarTabla();
    notificarCambioDatos();
    if (typeof window.mostrarToast === "function") {
      window.mostrarToast("Se creó «" + nombre + "»" + (vacios ? " (" + vacios + " filas quedaron vacías por datos faltantes o división entre 0)" : "") + ".", "exito");
    }
  });
}

// Recodifica una variable numerica en rangos con etiquetas
function recodificarEnRangos() {
  var cols = columnasNumericas().map(function (c) { return c.nombre; });
  if (cols.length === 0) { avisarEstadistica("No hay variables numéricas."); return; }
  pedirDatos("Recodificar en rangos", [
    { etiqueta: "Variable", valor: cols[0], opciones: cols },
    { etiqueta: "Puntos de corte", valor: "", ayuda: "De menor a mayor, separados por comas. Ejemplo: 18, 30, 60 → 4 rangos." },
    { etiqueta: "Etiquetas de los rangos", valor: "", ayuda: "Una más que los cortes. Ejemplo: Menor, Joven, Adulto, Adulto mayor. Vacío = «[18 ; 30)»." },
    { etiqueta: "Nombre de la nueva columna", valor: "", ayuda: "Vacío = nombre de la variable + « (rangos)»." }
  ], function (v) {
    var col = datos.columnas[buscarIndiceColumna(v[0])];
    var cortes = v[1].split(/[,;]/).map(function (t) { return t.trim(); }).filter(function (t) { return t !== ""; }).map(Number);
    if (cortes.length === 0 || cortes.some(isNaN)) return "Escribe al menos un punto de corte (números separados por comas).";
    for (var k = 1; k < cortes.length; k++) if (cortes[k] <= cortes[k - 1]) return "Los cortes deben ir de menor a mayor.";
    var etiquetas = v[2].split(/[,;]/).map(function (t) { return t.trim(); }).filter(function (t) { return t !== ""; });
    if (etiquetas.length === 0) {
      etiquetas.push("< " + cortes[0]);
      for (var e = 1; e < cortes.length; e++) etiquetas.push("[" + cortes[e - 1] + " ; " + cortes[e] + ")");
      etiquetas.push("≥ " + cortes[cortes.length - 1]);
    }
    if (etiquetas.length !== cortes.length + 1) return "Con " + cortes.length + " cortes se necesitan " + (cortes.length + 1) + " etiquetas.";
    var nombre = v[3].trim() || col.nombre + " (rangos)";
    if (buscarIndiceColumna(nombre) !== -1) return "Ya existe una columna con ese nombre.";

    var valores = col.valores.map(function (x) {
      if (esValorPerdido(x) || isNaN(Number(x))) return null;
      var num = Number(x);
      var r = 0;
      while (r < cortes.length && num >= cortes[r]) r++; // [corte anterior ; corte siguiente)
      return etiquetas[r];
    });
    guardarCopiaDatos();
    datos.columnas.push({ nombre: nombre, tipo: "categorica", valores: valores });
    registrarCambio("Se recodificó «" + col.nombre + "» en «" + nombre + "» (cortes " + cortes.join(", ") + ")");
    dibujarTabla();
    notificarCambioDatos();
    if (typeof window.mostrarToast === "function") window.mostrarToast("Se creó «" + nombre + "». Puedes usarla en Análisis por grupos o Chi-cuadrado.", "exito");
  });
}

// ---- Vista de variables (una fila por columna, editable) ----
function mostrarVistaVariables() {
  limpiarResultados();
  mostrarTituloResultado("Vista de variables");
  mostrarParrafo("Cada fila es una columna de la tabla. Puedes cambiar el nombre, fijar el tipo y marcar códigos que significan «sin dato» (por ejemplo 999). Los cambios se aplican al salir de cada casilla.");
  var panel = document.getElementById("panel-resultados");
  var html = "<div class='res-tabla-contenedor'><table class='res-tabla vista-variables'><thead><tr>" +
    "<th>#</th><th>Nombre</th><th>Tipo</th><th>Etiqueta / descripción</th><th>Válidos</th><th>Perdidos</th><th>Distintos</th><th>Mín – Máx</th><th>Códigos de perdido</th>" +
    "</tr></thead><tbody>";
  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    var perdidos = filasPerdidas(col.valores).length;
    var t = tablaFrecuencias(col.valores);
    var nums = valoresNumericosValidos(col.valores);
    var rango = col.tipo === "numerica" && nums.length ? formatearNumero(Math.min.apply(null, nums), 2) + " – " + formatearNumero(Math.max.apply(null, nums), 2) : "—";
    var forzado = col.tipoForzado || "";
    html += "<tr><td>" + (c + 1) + "</td>" +
      "<td><input type='text' value='" + escaparHTML(col.nombre) + "' onchange='renombrarDesdeVista(" + c + ", this.value)'></td>" +
      "<td><select onchange='fijarTipoColumna(" + c + ", this.value)'>" +
        "<option value=''" + (forzado === "" ? " selected" : "") + ">Automático (" + (col.tipo === "numerica" ? "numérica" : "cualitativa") + ")</option>" +
        "<option value='numerica'" + (forzado === "numerica" ? " selected" : "") + ">Numérica</option>" +
        "<option value='categorica'" + (forzado === "categorica" ? " selected" : "") + ">Cualitativa</option>" +
      "</select></td>" +
      "<td><input type='text' value='" + escaparHTML(col.etiqueta || "") + "' placeholder='Ej.: nota del examen final' onchange='etiquetarColumna(" + c + ", this.value)'></td>" +
      "<td>" + (col.valores.length - perdidos) + "</td><td>" + perdidos + "</td><td>" + (t ? t.filas.length : 0) + "</td><td>" + rango + "</td>" +
      "<td><input type='text' placeholder='999, -1' onchange='marcarCodigosPerdidos(" + c + ", this.value)'></td></tr>";
  }
  html += "</tbody></table></div>";
  var caja = document.createElement("div");
  caja.innerHTML = html;
  panel.appendChild(caja);
  mostrarSeccion("resultados");
}

function renombrarDesdeVista(c, nombre) {
  nombre = nombre.trim();
  if (nombre === "" || (buscarIndiceColumna(nombre) !== -1 && buscarIndiceColumna(nombre) !== c)) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("Ese nombre está vacío o ya existe.", "error");
    mostrarVistaVariables();
    return;
  }
  cambiarNombreColumna(c, nombre);
  dibujarTabla();
  if (typeof dibujarSubmenus === "function") dibujarSubmenus();
}

function fijarTipoColumna(c, tipo) {
  var col = datos.columnas[c];
  if (tipo) col.tipoForzado = tipo;
  else delete col.tipoForzado;
  registrarCambio("Tipo de «" + col.nombre + "»: " + (tipo === "numerica" ? "numérica" : tipo === "categorica" ? "cualitativa" : "automático"));
  notificarCambioDatos();
  mostrarVistaVariables();
}

function etiquetarColumna(c, texto) {
  datos.columnas[c].etiqueta = texto.trim();
  registrarCambio("Etiqueta de «" + datos.columnas[c].nombre + "»: " + texto.trim());
  if (typeof guardarSesion === "function") guardarSesion();
}

// Los codigos escritos (999, -1...) se vuelven celdas vacias (con Deshacer se recuperan)
function marcarCodigosPerdidos(c, texto) {
  var codigos = texto.split(/[,;]/).map(function (t) { return t.trim(); }).filter(function (t) { return t !== ""; });
  if (codigos.length === 0) return;
  var col = datos.columnas[c];
  guardarCopiaDatos();
  var cambiados = 0;
  for (var f = 0; f < col.valores.length; f++) {
    var v = col.valores[f];
    if (v === null || v === undefined) continue;
    for (var k = 0; k < codigos.length; k++) {
      var igual = String(v).trim() === codigos[k] || (!isNaN(Number(codigos[k])) && Number(v) === Number(codigos[k]));
      if (igual) { col.valores[f] = null; cambiados++; break; }
    }
  }
  registrarCambio("En «" + col.nombre + "» los códigos " + codigos.join(", ") + " se marcaron como perdidos (" + cambiados + " celdas)");
  dibujarTabla();
  notificarCambioDatos();
  if (typeof window.mostrarToast === "function") window.mostrarToast(cambiados + (cambiados === 1 ? " celda quedó" : " celdas quedaron") + " como perdidas.", "info");
  mostrarVistaVariables();
}
