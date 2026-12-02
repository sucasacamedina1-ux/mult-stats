// Validaciones de datos

// Simbolos que en clase vimos que significan "valor perdido" (NA, NaN, --, NULL)
// y las formas que se escriben en las encuestas en español (sin dato, s/d, nd...)
var SIMBOLOS_PERDIDOS = ["na", "n/a", "nan", "null", "none", "--", "-", "?",
  "sin dato", "sin datos", "s/d", "sd", "nd", "n/d", "n.d.", "no registra", "no sabe"];

function esValorPerdido(v) {
  if (v === null || v === undefined) return true;
  if (typeof v === "number") return isNaN(v);
  var texto = String(v).trim().toLowerCase();
  if (texto === "") return true;
  return SIMBOLOS_PERDIDOS.indexOf(texto) !== -1;
}

// Detecta el tipo de una columna a partir de sus valores
function detectarTipoColumna(valores) {
  var tieneNumeros = false;
  var tieneTexto = false;

  for (var i = 0; i < valores.length; i++) {
    var v = valores[i];
    // un "NA" no debe volver categorica a una columna de numeros
    if (esValorPerdido(v)) continue;

    if (typeof v === "number" && !isNaN(v)) {
      tieneNumeros = true;
    } else {
      var num = Number(v);
      if (!isNaN(num) && String(v).trim() !== "") {
        tieneNumeros = true;
      } else {
        tieneTexto = true;
      }
    }
  }

  if (tieneTexto) return "categorica";
  if (tieneNumeros) return "numerica";
  return "vacia";
}

// Cuenta valores vacíos en una columna
function contarVacios(valores) {
  var cuenta = 0;
  for (var i = 0; i < valores.length; i++) {
    if (valores[i] === null || valores[i] === undefined || valores[i] === "") {
      cuenta++;
    }
  }
  return cuenta;
}

// Devuelve un arreglo solo con valores numéricos válidos (ignora vacíos y texto)
function valoresNumericosValidos(valores) {
  var resultado = [];
  for (var i = 0; i < valores.length; i++) {
    var v = valores[i];
    if (v === null || v === undefined || v === "") continue;
    var num = Number(v);
    if (!isNaN(num)) {
      resultado.push(num);
    }
  }
  return resultado;
}

// Verifica si una columna es numérica
function esColumnaNumerica(columna) {
  return columna.tipo === "numerica";
}

// Actualiza el tipo de todas las columnas según sus valores
function actualizarTiposColumnas() {
  for (var c = 0; c < datos.columnas.length; c++) {
    // si en la Vista de variables se eligio el tipo a mano, se respeta
    if (datos.columnas[c].tipoForzado) datos.columnas[c].tipo = datos.columnas[c].tipoForzado;
    else datos.columnas[c].tipo = detectarTipoColumna(datos.columnas[c].valores);
  }
}

// Devuelve un resumen de problemas encontrados
function validarDatos() {
  var problemas = [];
  actualizarTiposColumnas();

  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    var vacios = contarVacios(col.valores);
    if (vacios > 0) {
      problemas.push("Columna '" + col.nombre + "': " + vacios + " valor(es) vacío(s).");
    }
    if (col.tipo === "vacia") {
      problemas.push("Columna '" + col.nombre + "': sin datos.");
    }
  }
  return problemas;
}
// LIMPIEZA DE DATOS (Semana 1): valores perdidos, imputacion y duplicados

// Filas (empezando en 0) que tienen valor perdido en una columna
function filasPerdidas(valores) {
  var filas = [];
  for (var i = 0; i < valores.length; i++) {
    if (esValorPerdido(valores[i])) filas.push(i);
  }
  return filas;
}

// Busca filas repetidas: devuelve [{ fila: 3, igualA: 0 }, ...]
function buscarDuplicados() {
  var vistos = {};
  var duplicados = [];
  for (var f = 0; f < datos.filas; f++) {
    var partes = [];
    var vacia = true;
    for (var c = 0; c < datos.columnas.length; c++) {
      var v = datos.columnas[c].valores[f];
      if (!esValorPerdido(v)) vacia = false;
      partes.push(esValorPerdido(v) ? "" : String(v).trim().toLowerCase());
    }
    if (vacia) continue; // las filas vacias no cuentan como duplicadas
    var clave = partes.join("|");
    if (vistos[clave] !== undefined) {
      duplicados.push({ fila: f, igualA: vistos[clave] });
    } else {
      vistos[clave] = f;
    }
  }
  return duplicados;
}

// Valor de la moda para cualquier tipo de dato (si hay empate se queda el primero que aparece)
function modaSimple(valores) {
  var conteo = {};
  var orden = [];
  for (var i = 0; i < valores.length; i++) {
    var clave = String(valores[i]);
    if (conteo[clave] === undefined) { conteo[clave] = 0; orden.push(valores[i]); }
    conteo[clave]++;
  }
  var mejor = null;
  var maxVeces = 0;
  for (var j = 0; j < orden.length; j++) {
    if (conteo[String(orden[j])] > maxVeces) {
      maxVeces = conteo[String(orden[j])];
      mejor = orden[j];
    }
  }
  return { valor: mejor, veces: maxVeces };
}

// Muestra en el reporte cuantos valores faltan, si hay duplicados y botones para corregir
function mostrarDiagnosticoLimpieza() {
  limpiarResultados();
  mostrarTituloResultado("Limpieza de datos: diagnóstico");
  mostrarParrafo("Se consideran valores perdidos las celdas vacías y los símbolos NA, NaN, NULL, --, ?, «sin dato» y S/D.");

  var filas = [];
  var totalPerdidos = 0;
  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    var perdidas = filasPerdidas(col.valores);
    totalPerdidos += perdidas.length;
    var listaFilas = [];
    for (var p = 0; p < perdidas.length && p < 10; p++) listaFilas.push(perdidas[p] + 1);
    filas.push([
      col.nombre,
      col.tipo === "numerica" ? "Cuantitativa" : "Cualitativa",
      String(perdidas.length),
      perdidas.length === 0 ? "—" : listaFilas.join(", ") + (perdidas.length > 10 ? "..." : "")
    ]);
  }
  mostrarTabla(["Columna", "Tipo", "Valores perdidos", "Filas"], filas);

  // filas completas: las que tienen todas las columnas numericas con dato (las que usan PCA, clúster y regresión)
  var numericas = [];
  var constantes = [];
  for (var c3 = 0; c3 < datos.columnas.length; c3++) {
    var col3 = datos.columnas[c3];
    if (col3.tipo === "numerica") numericas.push(col3);
    var distintos = {};
    var cuantos = 0;
    for (var f3 = 0; f3 < col3.valores.length; f3++) {
      if (esValorPerdido(col3.valores[f3])) continue;
      var clave = String(col3.valores[f3]).trim().toLowerCase();
      if (distintos[clave] === undefined) { distintos[clave] = true; cuantos++; }
    }
    if (cuantos === 1 && datos.filas > 1) constantes.push(col3.nombre);
  }
  var completas = 0;
  for (var f4 = 0; f4 < datos.filas; f4++) {
    var completa = numericas.length > 0;
    for (var c4 = 0; c4 < numericas.length; c4++) {
      if (esValorPerdido(numericas[c4].valores[f4]) || isNaN(Number(numericas[c4].valores[f4]))) { completa = false; break; }
    }
    if (completa) completas++;
  }
  mostrarParrafo(datos.filas + " observaciones · " + datos.columnas.length + " variables (" + numericas.length +
    " numéricas). Filas completas en las variables numéricas: " + completas + " de " + datos.filas +
    " (son las que usan el PCA, el clúster y la regresión múltiple).");
  if (constantes.length > 0) {
    mostrarAdvertencia("Columnas constantes (un solo valor): " + constantes.join(", ") +
      ". No aportan información: su varianza es 0, la correlación no se puede calcular y al estandarizar se dividiría entre 0.");
  }

  var duplicados = buscarDuplicados();
  if (duplicados.length === 0) {
    mostrarParrafo("No hay filas duplicadas.");
  } else {
    var textoDup = [];
    for (var d = 0; d < duplicados.length; d++) {
      textoDup.push("fila " + (duplicados[d].fila + 1) + " = fila " + (duplicados[d].igualA + 1));
    }
    mostrarAdvertencia("Filas duplicadas: " + textoDup.join(" · ") + ". Antes de borrarlas verifica que no sean observaciones reales.");
  }

  if (totalPerdidos > 0) {
    mostrarSubtitulo("¿Qué método conviene?");
    mostrarParrafo("Media: cuando la variable no tiene fuerte asimetría (pero reduce la variabilidad). Mediana: cuando hay asimetría u outliers. Moda: para variables cualitativas.");
    // recomendacion para cada columna numerica con perdidos
    for (var c2 = 0; c2 < datos.columnas.length; c2++) {
      var col2 = datos.columnas[c2];
      if (col2.tipo !== "numerica" || filasPerdidas(col2.valores).length === 0) continue;
      var nums = valoresNumericosValidos(col2.valores);
      if (nums.length < 2) continue;
      var g1 = asimetria(nums);
      var q = cuartiles(nums);
      var iqr = q.q3 - q.q1;
      var hayAtipicos = false;
      for (var k = 0; k < nums.length; k++) {
        if (nums[k] < q.q1 - 1.5 * iqr || nums[k] > q.q3 + 1.5 * iqr) hayAtipicos = true;
      }
      var recomendado = (hayAtipicos || (g1 !== null && Math.abs(g1) > 1)) ? "mediana" : "media";
      mostrarParrafo(col2.nombre + ": asimetría g₁ = " + (g1 === null ? "—" : g1.toFixed(2)) +
        (hayAtipicos ? ", tiene outliers" : ", sin outliers") + " → se recomienda la " + recomendado + ".");
    }
  }

  // botones para corregir directo desde el reporte
  var panel = document.getElementById("panel-resultados");
  if (panel) {
    var cont = document.createElement("div");
    cont.className = "res-botones-limpieza";
    cont.innerHTML =
      "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('imputar-media')\">Imputar con la media</button>" +
      "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('imputar-mediana')\">Imputar con la mediana</button>" +
      "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('imputar-moda')\">Imputar con la moda</button>" +
      "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('quitar-duplicados')\">Quitar duplicados</button>" +
      "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('filtrar-datos')\">Eliminar filas incompletas</button>";
    panel.appendChild(cont);
  }

  if (typeof cambiarTabResolucion === "function") cambiarTabResolucion("reporte");
}

// Rellena los valores perdidos. metodo: "media", "mediana" o "moda".
// Las columnas cualitativas siempre se rellenan con la moda.
function imputarValoresPerdidos(metodo) {
  var resumen = [];
  var hubo = false;

  // primero revisamos si hay algo que imputar (para no guardar copia en vano)
  for (var c0 = 0; c0 < datos.columnas.length; c0++) {
    if (filasPerdidas(datos.columnas[c0].valores).length > 0) hubo = true;
  }
  if (!hubo) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("No hay valores perdidos para imputar.", "info");
    return;
  }
  guardarCopiaDatos();

  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    var perdidas = filasPerdidas(col.valores);
    if (perdidas.length === 0) continue;

    // valores que si estan
    var presentes = [];
    for (var i = 0; i < col.valores.length; i++) {
      if (!esValorPerdido(col.valores[i])) presentes.push(col.valores[i]);
    }
    if (presentes.length === 0) {
      resumen.push([col.nombre, String(perdidas.length), "—", "no se pudo (columna sin datos)"]);
      continue;
    }

    var esNumerica = detectarTipoColumna(presentes) === "numerica";
    var valorUsado = null;
    var metodoUsado = metodo;

    if (esNumerica && metodo !== "moda") {
      var nums = [];
      for (var n = 0; n < presentes.length; n++) nums.push(Number(presentes[n]));
      valorUsado = metodo === "mediana" ? mediana(nums) : media(nums);
      valorUsado = Math.round(valorUsado * 100) / 100; // dos decimales
    } else {
      // cualitativa (o si eligio moda)
      var m = modaSimple(presentes);
      valorUsado = esNumerica ? Number(m.valor) : m.valor;
      metodoUsado = "moda";
      if (m.veces === 1) metodoUsado = "moda (ningún valor se repite, se usó el primero)";
    }

    for (var p = 0; p < perdidas.length; p++) {
      col.valores[perdidas[p]] = valorUsado;
    }

    var listaFilas = [];
    for (var lf = 0; lf < perdidas.length && lf < 10; lf++) listaFilas.push(perdidas[lf] + 1);
    resumen.push([col.nombre, listaFilas.join(", ") + (perdidas.length > 10 ? "..." : ""), metodoUsado, String(valorUsado)]);
  }

  actualizarTiposColumnas();
  dibujarTabla();
  notificarCambioDatos();
  registrarCambio("Imputación de valores perdidos con la " + metodo + " (" + resumen.length + (resumen.length === 1 ? " columna)" : " columnas)"));

  limpiarResultados();
  mostrarTituloResultado("Imputación de valores perdidos (" + metodo + ")");
  mostrarTabla(["Columna", "Filas rellenadas", "Método", "Valor usado"], resumen);
  if (metodo === "media") {
    mostrarAdvertencia("La media puede reducir artificialmente la variabilidad y se ve afectada por los valores extremos.");
  }
  mostrarParrafo("Si te equivocaste, usa Deshacer para volver a los datos anteriores.");
  if (typeof cambiarTabResolucion === "function") cambiarTabResolucion("reporte");
  if (typeof window.mostrarToast === "function") window.mostrarToast("Valores perdidos imputados con la " + metodo + ".", "exito");
}

// Quita las filas repetidas (se queda con la primera). Pregunta antes porque
// dos registros iguales pueden ser observaciones reales.
function quitarDuplicados() {
  var duplicados = buscarDuplicados();
  if (duplicados.length === 0) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("No hay filas duplicadas.", "info");
    return;
  }

  var texto = [];
  for (var d = 0; d < duplicados.length && d < 10; d++) {
    texto.push("Fila " + (duplicados[d].fila + 1) + " es igual a la fila " + (duplicados[d].igualA + 1));
  }
  var mensaje = "Se encontraron " + duplicados.length + " filas duplicadas:\n" + texto.join("\n") +
    (duplicados.length > 10 ? "\n..." : "") +
    "\n\nOjo: dos registros iguales podrían ser observaciones reales.\n¿Eliminar las filas repetidas (se conserva la primera)?";
  if (typeof confirm === "function" && !confirm(mensaje)) return;

  guardarCopiaDatos();
  var borrar = [];
  for (var i = 0; i < duplicados.length; i++) borrar.push(duplicados[i].fila);

  // se borran de atras para adelante para no mover los indices
  borrar.sort(function (a, b) { return b - a; });
  for (var b = 0; b < borrar.length; b++) {
    for (var c = 0; c < datos.columnas.length; c++) {
      datos.columnas[c].valores.splice(borrar[b], 1);
    }
    datos.filas--;
  }
  datos.asignaciones = null;
  dibujarTabla();
  notificarCambioDatos();
  registrarCambio("Se eliminaron " + borrar.length + (borrar.length === 1 ? " fila duplicada" : " filas duplicadas"));
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Se eliminaron " + borrar.length + (borrar.length === 1 ? " fila duplicada." : " filas duplicadas."), "exito");
  }
}
