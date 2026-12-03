// Submenus de los menus Analizar y Graficos
// Al pasar el mouse sobre una opcion con ▸ se abre su submenu al costado.
// Cada opcion del submenu cambia una eleccion (variable, tipo, nivel...) y calcula al instante.
// Para no repetir calculos, se llenan los mismos campos de la ventana "Configurar variables"
// y se llama a la misma funcion que ya existia (ejecutarMatrizCor, ejecutarICMedia, etc.).

// ---- Lo que el usuario eligio (se guarda en el navegador) ----
var opcionesMenu = {
  nivel: 0.95,
  univariado: { variable: null, todas: false },
  intervalos: { variable: null, modo: "sturges", numero: 5, limites: "" },
  covcor: { x: null, y: null, tipo: "pearson" },
  matrizCor: { excluidas: [], tipo: "pearson" },
  matrizCov: { excluidas: [], tipo: "muestral" },
  regSimple: { x: null, y: null },
  regMultiple: { y: null, excluidasX: [] },
  ic: { variable: null, exitos: 10, total: 20 },
  pruebaT: { variable: null, mu0: 0, grupo1: null, grupo2: null },
  pca: { excluidas: [] },
  mannWhitney: { grupo1: null, grupo2: null },
  kruskal: { excluidas: [] },
  bootstrap: { variable: null, B: 2000, semilla: 12345 },
  graficos: {
    histVariable: null, histModo: "sturges", histNumero: 5, histLimites: "",
    barrasVariable: null, cajaVariable: null, dispX: null, dispY: null, recta: true,
    histCurva: false, barrasOrden: "valor", cajaPuntos: true,
    dispXs: [] // varias X marcadas a la vez (si hay una sola, es el grafico de siempre)
  }
};

function guardarOpcionesMenu() {
  try {
    localStorage.setItem("multistats_menu", JSON.stringify(opcionesMenu));
  } catch (e) {
    // si no se puede guardar no pasa nada
  }
}

function cargarOpcionesMenu() {
  var texto = null;
  try {
    texto = localStorage.getItem("multistats_menu");
  } catch (e) {
    texto = null;
  }
  if (!texto) return;
  try {
    var guardadas = JSON.parse(texto);
    // se copian solo las partes que existen (por si cambia la estructura)
    for (var clave in opcionesMenu) {
      if (guardadas[clave] === undefined) continue;
      if (typeof opcionesMenu[clave] === "object") {
        for (var sub in opcionesMenu[clave]) {
          if (guardadas[clave][sub] !== undefined) opcionesMenu[clave][sub] = guardadas[clave][sub];
        }
      } else {
        opcionesMenu[clave] = guardadas[clave];
      }
    }
  } catch (e) {
    // si esta danado se ignora
  }
}

// ---- Ayudas con las columnas ----
function columnasNumericas() {
  var lista = [];
  for (var c = 0; c < datos.columnas.length; c++) {
    if (datos.columnas[c].tipo === "numerica") lista.push(datos.columnas[c]);
  }
  return lista;
}

// Nombre elegido si todavia existe; si no, la columna numerica numero "posicion"
function nombreValido(nombre, posicion) {
  var nums = columnasNumericas();
  for (var i = 0; i < nums.length; i++) {
    if (nums[i].nombre === nombre) return nombre;
  }
  if (nums.length === 0) return null;
  return nums[Math.min(posicion || 0, nums.length - 1)].nombre;
}

// Marca en un <select> la opcion con ese nombre de columna
function elegirEnSelect(idSelect, nombre) {
  var sel = document.getElementById(idSelect);
  if (!sel) return;
  for (var i = 0; i < sel.options.length; i++) {
    sel.options[i].selected = sel.options[i].textContent === nombre;
  }
}

// En un <select multiple> marca todas menos las excluidas
function elegirVariasEnSelect(idSelect, excluidas, ademasExcluir) {
  var sel = document.getElementById(idSelect);
  if (!sel) return;
  for (var i = 0; i < sel.options.length; i++) {
    var nombre = sel.options[i].textContent;
    sel.options[i].selected = excluidas.indexOf(nombre) === -1 && nombre !== ademasExcluir;
  }
}

function cambiarEnLista(lista, nombre) {
  var pos = lista.indexOf(nombre);
  if (pos === -1) lista.push(nombre);
  else lista.splice(pos, 1);
}

// ---- Las acciones (cada una llena los campos y calcula) ----
var accionesMenu = {
  univariado: function () {
    actualizarSelectoresVariables();
    if (opcionesMenu.univariado.todas) {
      mostrarResumenTodas();
      return;
    }
    elegirEnSelect("select-variable-univariada", nombreValido(opcionesMenu.univariado.variable, 0));
    ejecutarResumenUnivariado();
  },

  intervalos: function () {
    actualizarSelectoresVariables();
    var op = opcionesMenu.intervalos;
    var nombre = nombreValido(op.variable, 0);
    var idx = buscarIndiceColumna(nombre);
    if (idx === -1) { avisarEstadistica("No hay variables numéricas."); return; }
    var valores = valoresNumericosValidos(datos.columnas[idx].valores);
    var tabla = null;
    if (op.modo === "limites") {
      var limites = leerLimitesTexto(op.limites);
      if (typeof limites === "string" || !limites) { avisarEstadistica(limites || "Escribe los límites."); return; }
      tabla = tablaFrecuenciasIntervalos(valores, limites);
    } else if (op.modo === "numero") {
      tabla = tablaFrecuenciasIntervalos(valores, op.numero);
    } else {
      tabla = tablaFrecuenciasIntervalos(valores); // sin numero = regla de Sturges
    }
    if (!tabla) { avisarEstadistica("Sin valores numéricos válidos."); return; }
    mostrarTablaIntervalos(nombre, tabla);
    if (op.modo === "sturges") {
      mostrarParrafo("Regla de Sturges: k = 1 + 3.322 · log₁₀(" + valores.length + ") = " +
        formatearNumero(1 + 3.322 * Math.log10(valores.length), 2) + " → " + tabla.numIntervalos + " intervalos.");
    }
    mostrarSeccion("resultados");
  },

  covcor: function () {
    actualizarSelectoresVariables();
    var op = opcionesMenu.covcor;
    var nx = nombreValido(op.x, 0);
    var ny = nombreValido(op.y, 1);
    if (mismaVariable(nx, ny)) return;
    elegirEnSelect("select-x-multi", nx);
    elegirEnSelect("select-y-multi", ny);
    ejecutarCovCor();
    if (op.tipo === "spearman") mostrarPasosSpearman(nx, ny);
  },

  matrizCor: function () {
    actualizarSelectoresVariables();
    var op = opcionesMenu.matrizCor;
    elegirVariasEnSelect("select-matriz", op.excluidas);
    if (op.tipo === "spearman") {
      var cols = obtenerColumnasSeleccionadas("select-matriz");
      if (cols.length < 2) { avisarEstadistica("Selecciona al menos 2 variables."); return; }
      var nombres = cols.map(function (c) { return c.nombre; });
      mostrarMatriz("Matriz de correlaciones de Spearman", nombres, matrizSpearman(cols));
      mostrarParrafo("Spearman usa los rangos de los datos (1 = el menor) en vez de los valores: mide si la relación es creciente o decreciente aunque no sea una recta, y le afectan menos los valores extremos.");
      mostrarSeccion("resultados");
      return;
    }
    ejecutarMatrizCor();
  },

  matrizCov: function () {
    actualizarSelectoresVariables();
    var op = opcionesMenu.matrizCov;
    elegirVariasEnSelect("select-matriz", op.excluidas);
    if (op.tipo === "poblacional") {
      var cols = obtenerColumnasSeleccionadas("select-matriz");
      if (cols.length < 2) { avisarEstadistica("Selecciona al menos 2 variables."); return; }
      var nombres = cols.map(function (c) { return c.nombre; });
      mostrarMatriz("Matriz de covarianzas (poblacional, divisor n)", nombres, matrizCovarianzasPoblacional(cols));
      mostrarParrafo("Se divide entre n porque los datos son toda la población. Si son una muestra, usa la muestral (n − 1).");
      mostrarSeccion("resultados");
      return;
    }
    ejecutarMatrizCov();
  },

  regSimple: function () {
    actualizarSelectoresVariables();
    if (mismaVariable(nombreValido(opcionesMenu.regSimple.x, 0), nombreValido(opcionesMenu.regSimple.y, 1))) return;
    elegirEnSelect("select-x-reg", nombreValido(opcionesMenu.regSimple.x, 0));
    elegirEnSelect("select-y-reg", nombreValido(opcionesMenu.regSimple.y, 1));
    ejecutarRegSimple();
  },

  regMultiple: function () {
    actualizarSelectoresVariables();
    var ny = nombreValido(opcionesMenu.regMultiple.y, 0);
    elegirEnSelect("select-y-regmul", ny);
    elegirVariasEnSelect("select-x-regmul", opcionesMenu.regMultiple.excluidasX, ny);
    ejecutarRegMultiple();
  },

  icMedia: function () {
    actualizarSelectoresVariables();
    elegirEnSelect("select-inf-var", nombreValido(opcionesMenu.ic.variable, 0));
    ponerNivel();
    ejecutarICMedia();
  },

  icProporcion: function () {
    pedirDatos("Intervalo de confianza de una proporción", [
      { etiqueta: "Éxitos (x)", valor: opcionesMenu.ic.exitos, tipo: "number", ayuda: "Cuántos cumplen la condición. Ejemplo: 10" },
      { etiqueta: "Total (n)", valor: opcionesMenu.ic.total, tipo: "number", ayuda: "Tamaño de la muestra. Ejemplo: 20" }
    ], function (v) {
      var exitos = Number(v[0]);
      var total = Number(v[1]);
      if (v[0] === "" || v[1] === "" || isNaN(exitos) || isNaN(total)) return "Escribe los dos números.";
      if (total < 1 || exitos < 0 || exitos > total) return "Los éxitos deben estar entre 0 y el total.";
      opcionesMenu.ic.exitos = exitos;
      opcionesMenu.ic.total = total;
      guardarOpcionesMenu();
      document.getElementById("input-exitos").value = exitos;
      document.getElementById("input-total").value = total;
      ponerNivel();
      ejecutarICProporcion();
      dibujarSubmenus();
    });
  },

  tUna: function () {
    actualizarSelectoresVariables();
    elegirEnSelect("select-inf-var", nombreValido(opcionesMenu.pruebaT.variable, 0));
    document.getElementById("input-mu0").value = opcionesMenu.pruebaT.mu0;
    ponerNivel();
    ejecutarTUnaMedia();
  },

  tDos: function () {
    actualizarSelectoresVariables();
    if (mismaVariable(nombreValido(opcionesMenu.pruebaT.grupo1, 0), nombreValido(opcionesMenu.pruebaT.grupo2, 1))) return;
    elegirEnSelect("select-grupo1", nombreValido(opcionesMenu.pruebaT.grupo1, 0));
    elegirEnSelect("select-grupo2", nombreValido(opcionesMenu.pruebaT.grupo2, 1));
    ponerNivel();
    ejecutarTDosMedias();
  },

  tPendiente: function () {
    actualizarSelectoresVariables();
    elegirEnSelect("select-x-pend", nombreValido(opcionesMenu.regSimple.x, 0));
    elegirEnSelect("select-y-pend", nombreValido(opcionesMenu.regSimple.y, 1));
    ponerNivel();
    ejecutarPruebaPendiente();
  },

  pca: function () {
    var vars = obtenerVariablesPrincipales();
    var cols = columnasNumericas().filter(function (c) { return opcionesMenu.pca.excluidas.indexOf(c.nombre) === -1; });
    if (cols.length < 2) { avisarEstadistica("El PCA necesita al menos 2 variables numéricas."); return; }
    var d = obtenerDatosCluster({ variables: cols, x: cols[0], etiquetas: vars.etiquetas });
    if (d.matriz.length < 3) { avisarEstadistica("Se necesitan al menos 3 filas completas."); return; }
    var res = calcularPCA(d.matriz);
    if (!res) { avisarEstadistica("No se pudo calcular el PCA (revisa que las variables no sean constantes)."); return; }
    mostrarPCA(d.nombres, d.etiquetas, res);
    mostrarSeccion("resultados");
  },

  mannWhitney: function () {
    var n1 = nombreValido(opcionesMenu.mannWhitney.grupo1, 0);
    var n2 = nombreValido(opcionesMenu.mannWhitney.grupo2, 1);
    if (!n1 || !n2 || n1 === n2) { avisarEstadistica("Elige dos variables distintas (grupo 1 y grupo 2)."); return; }
    var x = valoresNumericosValidos(datos.columnas[buscarIndiceColumna(n1)].valores);
    var y = valoresNumericosValidos(datos.columnas[buscarIndiceColumna(n2)].valores);
    var res = pruebaMannWhitney(x, y);
    if (!res) { avisarEstadistica("Cada grupo necesita al menos 1 dato."); return; }
    ponerNivel();
    mostrarMannWhitney(n1, n2, res);
    mostrarSeccion("resultados");
  },

  kruskal: function () {
    var cols = columnasNumericas().filter(function (c) { return opcionesMenu.kruskal.excluidas.indexOf(c.nombre) === -1; });
    if (cols.length < 2) { avisarEstadistica("Marca al menos 2 variables (cada una es un grupo)."); return; }
    var grupos = [];
    var nombres = [];
    for (var c = 0; c < cols.length; c++) {
      grupos.push(valoresNumericosValidos(cols[c].valores));
      nombres.push(cols[c].nombre);
    }
    var res = pruebaKruskalWallis(grupos);
    if (!res) { avisarEstadistica("Datos insuficientes para Kruskal-Wallis."); return; }
    ponerNivel();
    mostrarKruskalWallis(nombres, res);
    mostrarSeccion("resultados");
  },

  bootstrap: function () {
    var op = opcionesMenu.bootstrap;
    var nombre = nombreValido(op.variable, 0);
    var idx = buscarIndiceColumna(nombre);
    if (idx === -1) { avisarEstadistica("No hay variables numéricas."); return; }
    var res = bootstrapMedia(valoresNumericosValidos(datos.columnas[idx].valores), opcionesMenu.nivel, op.B, op.semilla);
    if (!res) { avisarEstadistica("Se necesitan al menos 2 datos."); return; }
    mostrarBootstrap(nombre, res);
    mostrarSeccion("resultados");
  },

  histograma: function () {
    actualizarSelectoresVariables();
    var g = opcionesMenu.graficos;
    var nombre = nombreValido(g.histVariable, 0);
    elegirEnSelect("select-graf-hist", nombre);
    var limites = document.getElementById("input-graf-hist-limites");
    var numero = document.getElementById("input-graf-hist-int");
    limites.value = g.histModo === "limites" ? g.histLimites : "";
    if (g.histModo === "numero") {
      numero.value = g.histNumero;
    } else {
      // Sturges: k = 1 + 3.322 log10(n), redondeado hacia arriba
      var idx = buscarIndiceColumna(nombre);
      var n = idx === -1 ? 1 : valoresNumericosValidos(datos.columnas[idx].valores).length;
      numero.value = Math.max(1, Math.ceil(1 + 3.322 * Math.log10(Math.max(n, 1))));
    }
    ejecutarGraficoHistograma();
  },

  barras: function () {
    actualizarSelectoresVariables();
    var nombre = opcionesMenu.graficos.barrasVariable;
    if (buscarIndiceColumna(nombre) === -1 && datos.columnas.length > 0) nombre = datos.columnas[0].nombre;
    elegirEnSelect("select-graf-barras", nombre);
    ejecutarGraficoBarras();
  },

  caja: function () {
    actualizarSelectoresVariables();
    elegirEnSelect("select-graf-caja", nombreValido(opcionesMenu.graficos.cajaVariable, 0));
    ejecutarGraficoCaja();
  },

  dispersion: function () {
    actualizarSelectoresVariables();
    var g = opcionesMenu.graficos;
    var xs = equisElegidas();
    if (xs.length > 1) { graficarVariasX(xs, nombreValido(g.dispY, 1), g.recta); return; }
    if (xs.length === 1) g.dispX = xs[0];
    if (mismaVariable(nombreValido(g.dispX, 0), nombreValido(g.dispY, 1))) return;
    elegirEnSelect("select-graf-disp-x", nombreValido(g.dispX, 0));
    elegirEnSelect("select-graf-disp-y", nombreValido(g.dispY, 1));
    document.getElementById("check-graf-recta").checked = g.recta;
    ejecutarGraficoDispersion();
  }
};

// ---- Todas a la vez ----
// Si X e Y son la misma variable el resultado no dice nada (r = 1, Y = X): se avisa y no se calcula
function mismaVariable(nombreX, nombreY) {
  if (nombreX && nombreX === nombreY) {
    avisarEstadistica("Elegiste la misma variable en X e Y (" + nombreX + "). Elige dos variables distintas o usa la opción «Todas las parejas».");
    return true;
  }
  return false;
}

// Las X marcadas en el submenu de dispersion que todavia existen (sin contar la Y)
function equisElegidas() {
  var g = opcionesMenu.graficos;
  var ny = nombreValido(g.dispY, 1);
  var lista = [];
  for (var i = 0; i < g.dispXs.length; i++) {
    var nombre = g.dispXs[i];
    if (nombre !== ny && buscarIndiceColumna(nombre) !== -1 && datos.columnas[buscarIndiceColumna(nombre)].tipo === "numerica") lista.push(nombre);
  }
  return lista;
}

// Marca o desmarca una X (queda al menos una)
function cambiarEquis(nombre) {
  var g = opcionesMenu.graficos;
  if (g.dispXs.length === 0) g.dispXs = [nombreValido(g.dispX, 0)];
  var pos = g.dispXs.indexOf(nombre);
  if (pos === -1) g.dispXs.push(nombre);
  else if (g.dispXs.length > 1) g.dispXs.splice(pos, 1);
  else { avisarGraficos("Tiene que quedar al menos una variable X."); return; }
  guardarOpcionesMenu();
  accionesMenu.dispersion();
}

// Grafico de dispersion con varias X contra la misma Y, y una tabla con la recta de cada una
function graficarVariasX(nombresX, nombreY, conRecta) {
  var colY = datos.columnas[buscarIndiceColumna(nombreY)];
  var series = [];
  var filas = [];
  for (var i = 0; i < nombresX.length; i++) {
    var pares = paresValidos(datos.columnas[buscarIndiceColumna(nombresX[i])], colY);
    if (pares.n < 2) continue;
    var reg = regresionSimple(pares.x, pares.y);
    series.push({ nombre: nombresX[i], x: pares.x, y: pares.y, reg: reg });
    var r = correlacionPearson(pares.x, pares.y);
    filas.push([nombresX[i], String(pares.n), reg ? formatearNumero(reg.b0, 4) : "—", reg ? formatearNumero(reg.b1, 4) : "—",
      formatearNumero(r, 4), reg ? formatearNumero(reg.r2, 4) : "—"]);
  }
  if (series.length === 0) { avisarGraficos("Datos insuficientes."); return; }
  limpiarResultados();
  mostrarTituloResultado("Dispersión: " + nombresX.join(", ") + " vs " + nombreY);
  mostrarGrafico(dibujarDispersionVariasX(series, nombreY, conRecta));
  mostrarSubtitulo("Recta de cada variable X");
  mostrarTabla(["X", "n", "b0", "b1", "r", "R²"], filas);

  // si las X estan en escalas muy distintas, unas quedan aplastadas contra el eje
  var anchos = series.map(function (se) { var e = extremos(se.x); return e.max - e.min; });
  var mayor = Math.max.apply(null, anchos);
  var menor = Math.min.apply(null, anchos);
  if (menor > 0 && mayor / menor > 10) {
    mostrarAdvertencia("Las variables X están en escalas muy distintas (una varía " + Math.round(mayor / menor) +
      " veces más que otra), por eso algunas se ven apretadas. Para compararlas mira la tabla o grafícalas por separado.");
  }
  mostrarParrafo("Pulsa un nombre de la leyenda para ocultar o mostrar esa variable.");
  mostrarSeccion("resultados");
}

// Todas las parejas de variables numericas: [[colA, colB], ...]
function todasLasParejas() {
  var cols = columnasNumericas();
  var parejas = [];
  for (var i = 0; i < cols.length; i++) {
    for (var j = i + 1; j < cols.length; j++) parejas.push([cols[i], cols[j]]);
  }
  return parejas;
}

function textoDecision(p) {
  if (p === null || p === undefined || isNaN(p)) return "—";
  return p < 1 - opcionesMenu.nivel ? "Se rechaza H₀" : "No se rechaza H₀";
}

function textoP(p) {
  if (p === null || p === undefined || isNaN(p)) return "—";
  return p < 0.0001 ? "< 0.0001" : formatearNumero(p, 4);
}

var accionesTodas = {
  intervalos: function () {
    var cols = columnasNumericas();
    if (cols.length === 0) { avisarEstadistica("No hay variables numéricas."); return; }
    limpiarResultados();
    mostrarTituloResultado("Frecuencias por intervalos de todas las variables (regla de Sturges)");
    for (var c = 0; c < cols.length; c++) {
      var tabla = tablaFrecuenciasIntervalos(valoresNumericosValidos(cols[c].valores));
      if (!tabla) continue;
      mostrarSubtitulo(cols[c].nombre + " · " + tabla.numIntervalos + " intervalos de amplitud " + formatearNumero(tabla.amplitud, 3));
      var filas = [];
      for (var i = 0; i < tabla.intervalos.length; i++) {
        var it = tabla.intervalos[i];
        filas.push(["[" + formatearNumero(it.limiteInferior, 2) + " ; " + formatearNumero(it.limiteSuperior, 2) + (i === tabla.intervalos.length - 1 ? "]" : ")"),
          formatearNumero(it.marcaClase, 2), String(it.absoluta), formatearNumero(it.porcentual, 1) + " %", String(it.acumulada)]);
      }
      mostrarTabla(["Intervalo", "Marca de clase", "fᵢ", "hᵢ (%)", "Fᵢ"], filas);
    }
    mostrarSeccion("resultados");
  },

  covcor: function () {
    var parejas = todasLasParejas();
    if (parejas.length === 0) { avisarEstadistica("Se necesitan al menos 2 variables numéricas."); return; }
    var filas = [];
    for (var i = 0; i < parejas.length; i++) {
      var pares = paresValidos(parejas[i][0], parejas[i][1]);
      if (pares.n < 2) continue;
      var r = correlacionPearson(pares.x, pares.y);
      var rho = correlacionSpearman(pares.x, pares.y);
      filas.push([parejas[i][0].nombre + " – " + parejas[i][1].nombre, String(pares.n),
        formatearNumero(covarianzaMuestral(pares.x, pares.y), 4), formatearNumero(r, 4), formatearNumero(rho, 4),
        r === null ? "—" : interpretarCorrelacion(r)]);
    }
    limpiarResultados();
    mostrarTituloResultado("Covarianza y correlación de todas las parejas");
    mostrarTabla(["Pareja", "n", "Covarianza (n − 1)", "r de Pearson", "ρ de Spearman", "Interpretación (Pearson)"], filas);
    mostrarParrafo("Pearson mide la relación lineal; Spearman usa los rangos (relación creciente o decreciente aunque no sea una recta).");
    mostrarSeccion("resultados");
  },

  regSimple: function () {
    var ny = nombreValido(opcionesMenu.regSimple.y, 1);
    var colY = datos.columnas[buscarIndiceColumna(ny)];
    if (!colY) { avisarEstadistica("No hay variables numéricas."); return; }
    var cols = columnasNumericas();
    var filas = [];
    for (var c = 0; c < cols.length; c++) {
      if (cols[c].nombre === ny) continue;
      var pares = paresValidos(cols[c], colY);
      if (pares.n < 3) continue;
      var reg = regresionSimple(pares.x, pares.y);
      if (!reg) continue;
      var tp = pruebaTPendiente(pares.x, pares.y, opcionesMenu.nivel);
      filas.push({ r2: reg.r2, fila: [cols[c].nombre, String(pares.n), formatearNumero(reg.b0, 4), formatearNumero(reg.b1, 4),
        formatearNumero(reg.r2, 4), tp ? textoP(tp.p) : "—", tp ? textoDecision(tp.p) : "—"] });
    }
    if (filas.length === 0) { avisarEstadistica("Se necesitan al menos 2 variables numéricas."); return; }
    filas.sort(function (a, b) { return (b.r2 || 0) - (a.r2 || 0); });
    limpiarResultados();
    mostrarTituloResultado("Regresión simple de " + ny + " con cada variable X");
    mostrarParrafo("Cada fila es un modelo Y = b0 + b1·X distinto. Ordenadas de mayor a menor R². La prueba es H₀: β₁ = 0 al " + Math.round(opcionesMenu.nivel * 100) + " %.");
    mostrarTabla(["X", "n", "b0", "b1", "R²", "p (pendiente)", "Decisión"], filas.map(function (f) { return f.fila; }));
    mostrarInterpretacion("La variable que mejor explica " + ny + " por sí sola es " + filas[0].fila[0] + " (R² = " + filas[0].fila[4] + ").");
    mostrarSeccion("resultados");
  },

  icMedia: function () {
    var cols = columnasNumericas();
    var filas = [];
    for (var c = 0; c < cols.length; c++) {
      var ic = intervaloConfianzaMedia(valoresNumericosValidos(cols[c].valores), opcionesMenu.nivel);
      if (!ic) continue;
      filas.push([cols[c].nombre, String(ic.n), formatearNumero(ic.media, 4), formatearNumero(ic.limiteInferior, 4),
        formatearNumero(ic.limiteSuperior, 4), formatearNumero(ic.margenError, 4)]);
    }
    if (filas.length === 0) { avisarEstadistica("No hay variables con al menos 2 datos."); return; }
    limpiarResultados();
    mostrarTituloResultado("Intervalo de confianza de la media de todas las variables (" + Math.round(opcionesMenu.nivel * 100) + " %)");
    mostrarTabla(["Variable", "n", "Media", "Límite inferior", "Límite superior", "Margen de error"], filas);
    mostrarParrafo("IC = x̄ ± t(α/2, n − 1) · s / √n");
    mostrarSeccion("resultados");
  },

  tUna: function () {
    var mu0 = opcionesMenu.pruebaT.mu0;
    var cols = columnasNumericas();
    var filas = [];
    for (var c = 0; c < cols.length; c++) {
      var res = pruebaTUnaMedia(valoresNumericosValidos(cols[c].valores), mu0, opcionesMenu.nivel);
      if (!res) continue;
      filas.push([cols[c].nombre, String(res.n), formatearNumero(res.media, 4), formatearNumero(res.t, 4), String(res.gl), textoP(res.p), textoDecision(res.p)]);
    }
    if (filas.length === 0) { avisarEstadistica("No hay variables con al menos 2 datos."); return; }
    limpiarResultados();
    mostrarTituloResultado("Prueba t de una media para todas las variables (H₀: μ = " + mu0 + ")");
    mostrarTabla(["Variable", "n", "Media", "t", "gl", "p-valor", "Decisión"], filas);
    mostrarParrafo("Se usa el mismo μ₀ = " + mu0 + " para todas (cámbialo con «Cambiar μ₀…»). Nivel de significancia α = " + formatearNumero(1 - opcionesMenu.nivel, 2) + ".");
    mostrarSeccion("resultados");
  },

  tDos: function () {
    var parejas = todasLasParejas();
    var filas = [];
    for (var i = 0; i < parejas.length; i++) {
      var res = pruebaTDosMedias(valoresNumericosValidos(parejas[i][0].valores), valoresNumericosValidos(parejas[i][1].valores), opcionesMenu.nivel);
      if (!res) continue;
      filas.push([parejas[i][0].nombre + " – " + parejas[i][1].nombre, formatearNumero(res.diferencia, 4), formatearNumero(res.t, 4),
        formatearNumero(res.gl, 2), textoP(res.p), textoDecision(res.p)]);
    }
    if (filas.length === 0) { avisarEstadistica("Se necesitan al menos 2 variables numéricas."); return; }
    limpiarResultados();
    mostrarTituloResultado("Prueba t de dos medias (Welch) para todas las parejas");
    mostrarTabla(["Pareja", "Diferencia de medias", "t", "gl (Welch)", "p-valor", "Decisión"], filas);
    mostrarAdvertencia("Con muchas parejas aumenta la probabilidad de encontrar alguna diferencia por azar. Con " + filas.length +
      " pruebas, una corrección simple es la de Bonferroni: comparar cada p con α / " + filas.length + " = " +
      formatearNumero((1 - opcionesMenu.nivel) / filas.length, 4) + ".");
    mostrarSeccion("resultados");
  },

  mannWhitney: function () {
    var parejas = todasLasParejas();
    var filas = [];
    for (var i = 0; i < parejas.length; i++) {
      var res = pruebaMannWhitney(valoresNumericosValidos(parejas[i][0].valores), valoresNumericosValidos(parejas[i][1].valores));
      if (!res) continue;
      filas.push([parejas[i][0].nombre + " – " + parejas[i][1].nombre, String(res.n1), String(res.n2), formatearNumero(res.U, 2),
        formatearNumero(res.z, 3), textoP(res.p), textoDecision(res.p)]);
    }
    if (filas.length === 0) { avisarEstadistica("Se necesitan al menos 2 variables numéricas."); return; }
    limpiarResultados();
    mostrarTituloResultado("Prueba U de Mann-Whitney para todas las parejas");
    mostrarTabla(["Pareja", "n₁", "n₂", "U", "z", "p-valor", "Decisión"], filas);
    mostrarAdvertencia("Con " + filas.length + " pruebas, la corrección de Bonferroni compara cada p con α / " + filas.length + " = " +
      formatearNumero((1 - opcionesMenu.nivel) / filas.length, 4) + ". Para comparar todos los grupos de una vez usa Kruskal-Wallis.");
    mostrarSeccion("resultados");
  },

  bootstrap: function () {
    var op = opcionesMenu.bootstrap;
    var cols = columnasNumericas();
    var filas = [];
    for (var c = 0; c < cols.length; c++) {
      var res = bootstrapMedia(valoresNumericosValidos(cols[c].valores), opcionesMenu.nivel, op.B, op.semilla);
      if (!res) continue;
      filas.push([cols[c].nombre, String(res.n), formatearNumero(res.estimacion, 4), formatearNumero(res.inferior, 4),
        formatearNumero(res.superior, 4), formatearNumero(res.errorEstandar, 4)]);
    }
    if (filas.length === 0) { avisarEstadistica("No hay variables con al menos 2 datos."); return; }
    limpiarResultados();
    mostrarTituloResultado("Intervalo bootstrap de la media de todas las variables (" + Math.round(opcionesMenu.nivel * 100) + " %)");
    mostrarTabla(["Variable", "n", "Media", "Límite inferior", "Límite superior", "Error estándar bootstrap"], filas);
    mostrarParrafo(op.B + " muestras con reemplazo por variable, semilla " + op.semilla + " (con la misma semilla sale lo mismo).");
    mostrarSeccion("resultados");
  },

  // ---- graficos ----
  dispersion: function () {
    var cols = columnasNumericas();
    if (cols.length < 2) { avisarGraficos("Se necesitan al menos 2 variables numéricas."); return; }
    if (cols.length > 8) {
      avisarGraficos("Hay " + cols.length + " variables: se muestran las 8 primeras para que la matriz se pueda leer.");
      cols = cols.slice(0, 8);
    }
    limpiarResultados();
    mostrarTituloResultado("Matriz de dispersión (todas las parejas)");
    mostrarGrafico(dibujarMatrizDispersion(cols));
    mostrarParrafo("Abajo de la diagonal está la nube de puntos de cada pareja (X = la variable de la columna, Y = la de la fila). " +
      "Arriba está su correlación r de Pearson: el número es más grande cuanto más fuerte es la relación.");
    mostrarSeccion("resultados");
  },

  caja: function () {
    var cols = columnasNumericas();
    if (cols.length === 0) { avisarGraficos("No hay variables numéricas."); return; }
    limpiarResultados();
    mostrarTituloResultado("Diagramas de caja de todas las variables");
    for (var c = 0; c < cols.length; c++) mostrarGrafico(dibujarCaja(cols[c].valores, cols[c].nombre));
    mostrarSeccion("resultados");
  },

  histograma: function () {
    var cols = columnasNumericas();
    if (cols.length === 0) { avisarGraficos("No hay variables numéricas."); return; }
    limpiarResultados();
    mostrarTituloResultado("Histogramas de todas las variables (regla de Sturges)");
    for (var c = 0; c < cols.length; c++) {
      var valores = valoresNumericosValidos(cols[c].valores);
      if (valores.length === 0) continue;
      mostrarGrafico(dibujarHistograma(valores, cols[c].nombre, Math.max(1, Math.ceil(1 + 3.322 * Math.log10(valores.length)))));
    }
    mostrarSeccion("resultados");
  },

  barras: function () {
    // el diagrama de barras es para las cualitativas; si no hay, se usan todas las columnas
    var cols = datos.columnas.filter(function (c) { return c.tipo !== "numerica"; });
    // las columnas donde cada valor es distinto (codigos, nombres) no sirven para barras
    cols = cols.filter(function (c) {
      var t = tablaFrecuencias(c.valores);
      return t && t.filas.length > 0 && t.filas.length < t.total;
    });
    if (cols.length === 0) { avisarGraficos("No hay columnas cualitativas con valores repetidos para graficar."); return; }
    limpiarResultados();
    mostrarTituloResultado("Diagramas de barras de todas las variables cualitativas");
    mostrarParrafo("No se incluyen las columnas donde cada valor es distinto (códigos o nombres), porque todas sus barras medirían 1.");
    for (var c = 0; c < cols.length; c++) mostrarGrafico(dibujarBarras(cols[c].valores, cols[c].nombre));
    mostrarSeccion("resultados");
  }
};

function buscarIndiceColumna(nombre) {
  for (var c = 0; c < datos.columnas.length; c++) {
    if (datos.columnas[c].nombre === nombre) return c;
  }
  return -1;
}

function ponerNivel() {
  var sel = document.getElementById("select-nivel");
  if (sel) sel.value = opcionesMenu.nivel.toFixed(2);
}

// Pide un numero entero >= 1 en el formulario pequeño (para el numero de intervalos)
function pedirNumeroIntervalos(actual, alElegir) {
  pedirDatos("Número de intervalos", [
    { etiqueta: "¿Cuántos intervalos?", valor: actual, tipo: "number", ayuda: "Un número entero mayor o igual a 1. Con Sturges sería k = 1 + 3.322 · log₁₀(n)." }
  ], function (v) {
    var num = parseInt(v[0], 10);
    if (isNaN(num) || num < 1) return "Escribe un número entero mayor o igual a 1.";
    alElegir(num);
    dibujarSubmenus();
  });
}

// Pide los limites de los intervalos separados por comas
function pedirLimites(actual, alElegir) {
  pedirDatos("Límites de los intervalos", [
    { etiqueta: "Límites", valor: actual, ayuda: "Sepáralos con comas, de menor a mayor. Ejemplo: 0, 5, 10, 15" }
  ], function (v) {
    if (v[0].trim() === "") return "Escribe al menos dos límites.";
    alElegir(v[0]);
    dibujarSubmenus();
  });
}

// Resumen de TODAS las variables numericas en una sola tabla
function mostrarResumenTodas() {
  var cols = columnasNumericas();
  if (cols.length === 0) { avisarEstadistica("No hay variables numéricas."); return; }
  var resumenes = [];
  for (var c = 0; c < cols.length; c++) {
    var valores = valoresNumericosValidos(cols[c].valores);
    var r = resumenUnivariado(valores);
    if (r) r.atipicos = atipicosIQR(valores);
    resumenes.push(r);
  }

  var medidas = [
    ["n", function (r) { return String(r.n); }],
    ["Media", function (r) { return formatearNumero(r.media); }],
    ["Mediana", function (r) { return formatearNumero(r.mediana); }],
    ["Moda", function (r) { return formatearModa(r.moda); }],
    ["Mínimo", function (r) { return formatearNumero(r.minimo); }],
    ["Máximo", function (r) { return formatearNumero(r.maximo); }],
    ["Rango", function (r) { return formatearNumero(r.rango); }],
    ["Varianza muestral", function (r) { return formatearNumero(r.varianzaMuestral); }],
    ["Desviación muestral", function (r) { return formatearNumero(r.desviacionMuestral); }],
    ["Coef. de variación (%)", function (r) { return formatearNumero(r.coeficienteVariacion, 2); }],
    ["Q1", function (r) { return formatearNumero(r.cuartiles.q1); }],
    ["Q3", function (r) { return formatearNumero(r.cuartiles.q3); }],
    ["Asimetría", function (r) { return formatearNumero(r.asimetria); }],
    ["Curtosis", function (r) { return formatearNumero(r.curtosis); }],
    ["Atípicos (1.5·IQR)", function (r) { return textoAtipicos(r.atipicos); }]
  ];
  var filas = [];
  for (var m = 0; m < medidas.length; m++) {
    var fila = [medidas[m][0]];
    for (var r = 0; r < resumenes.length; r++) fila.push(resumenes[r] ? medidas[m][1](resumenes[r]) : "—");
    filas.push(fila);
  }

  limpiarResultados();
  mostrarTituloResultado("Perfil descriptivo de todas las variables (EDA)");
  mostrarTabla(["Medida"].concat(cols.map(function (c) { return c.nombre; })), filas);
  mostrarParrafo("Atípicos: valores fuera de [Q1 − 1.5·IQR , Q3 + 1.5·IQR] (regla de Tukey). Asimetría y curtosis ajustadas por sesgo; la curtosis es el exceso (0 = normal).");
  mostrarSeccion("resultados");
}

// "2: 58, 61" = cuantos atipicos hay y cuales (hasta 5)
function textoAtipicos(a) {
  if (!a || a.valores.length === 0) return "Ninguno";
  var lista = a.valores.slice(0, 5).map(function (v) { return formatearNumero(v, 2); }).join(", ");
  return a.valores.length + ": " + lista + (a.valores.length > 5 ? "…" : "");
}

// Paso a paso de Spearman (rangos de X e Y) debajo de la covarianza y correlacion
function mostrarPasosSpearman(nombreX, nombreY) {
  var colX = datos.columnas[buscarIndiceColumna(nombreX)];
  var colY = datos.columnas[buscarIndiceColumna(nombreY)];
  if (!colX || !colY) return;
  var pares = paresValidos(colX, colY);
  if (pares.n < 2) return;
  var rx = rangosPromedio(pares.x);
  var ry = rangosPromedio(pares.y);
  var rho = correlacionSpearman(pares.x, pares.y);

  mostrarSubtitulo("Correlación de Spearman (con rangos)");
  var filas = [];
  for (var i = 0; i < pares.n && i < 30; i++) {
    filas.push([formatearNumero(pares.x[i], 2), formatearNumero(rx[i], 1), formatearNumero(pares.y[i], 2), formatearNumero(ry[i], 1)]);
  }
  mostrarTabla([nombreX, "Rango " + nombreX, nombreY, "Rango " + nombreY], filas);
  mostrarParrafo("ρ = correlación de Pearson entre los rangos = " + formatearNumero(rho, 4) + ". Si hay valores repetidos, se les da el rango promedio.");
  if (rho !== null) mostrarInterpretacion(interpretarCorrelacion(rho).replace("(r =", "(ρ ="));
}

// ---- Dibujo de los menus ----
// Cada opcion clickeable se guarda en esta lista y el HTML solo lleva su numero
var registroSubmenu = [];

function registrar(funcion, mantenerAbierto) {
  registroSubmenu.push({ funcion: funcion, mantener: mantenerAbierto === true });
  return registroSubmenu.length - 1;
}

function clickSubmenu(evento, numero) {
  var item = registroSubmenu[numero];
  if (!item) return;
  if (item.mantener) {
    // las casillas (elegir varias variables) dejan el menu abierto para seguir marcando
    evento.stopPropagation();
    item.funcion();
    dibujarSubmenus();
    reabrirSubmenu(evento);
    return;
  }
  cerrarTodosDropdowns();
  item.funcion();
  dibujarSubmenus();
}

// despues de redibujar, el submenu donde estaba el mouse sigue abierto
var submenuAbierto = null;
function reabrirSubmenu() {
  if (!submenuAbierto) return;
  var el = document.getElementById(submenuAbierto);
  while (el) {
    if (el.classList && el.classList.contains("dash-sub")) el.classList.add("dash-sub--abierto");
    el = el.parentElement;
  }
}

// Submenu de un tema (Descriptiva, Inferencia...): al hacer clic en el se abre, no calcula nada
function grupoSubmenu(id, texto, contenido) {
  return "<div class='dash-sub' id='" + id + "' onmouseenter='entrarSubmenu(this)' onmouseleave='salirSubmenu(this)'>" +
    "<button type='button' class='dash-dropdown-link dash-sub-padre' onclick=\"event.stopPropagation(); entrarSubmenu(document.getElementById('" + id + "'))\">" +
    "<span>" + texto + "</span><span class='dash-sub-flecha'>▸</span></button>" +
    "<div class='dash-submenu'>" + contenido + "</div></div>";
}

// Corta el menu por sus titulos de tema y mete cada tema en su propio submenu
function agruparPorTemas(html, temas, sueltos) {
  var partes = [];
  for (var i = 0; i < temas.length; i++) {
    var marca = titulo(temas[i]);
    var inicio = html.indexOf(marca);
    var fin = i + 1 < temas.length ? html.indexOf(titulo(temas[i + 1])) : html.length;
    var trozo = html.slice(inicio + marca.length, fin);
    // el separador que quedaba al final de cada tema ya no hace falta
    while (trozo.slice(-separador.length) === separador) trozo = trozo.slice(0, -separador.length);
    partes.push(trozo);
  }
  var nuevo = "";
  for (var j = 0; j < temas.length; j++) {
    if (sueltos.indexOf(temas[j]) !== -1) nuevo += separador + partes[j];
    else nuevo += grupoSubmenu("tema-" + j, temas[j], partes[j]);
  }
  return nuevo;
}

// Una opcion del submenu
function opcion(texto, funcion, marcado, mantener) {
  var n = registrar(funcion, mantener);
  return "<button type='button' class='dash-dropdown-link dash-sub-opcion' onclick='clickSubmenu(event, " + n + ")'>" +
    "<span class='dash-sub-marca'>" + (marcado ? "✓" : "") + "</span><span>" + texto + "</span></button>";
}

function titulo(texto) {
  return "<div class='dash-dropdown-grupo'>" + texto + "</div>";
}

var separador = "<div class='dash-dropdown-separador'></div>";

// Lista de variables numericas; marcada = la elegida; al hacer clic se guarda y se calcula
function listaVariables(elegida, alElegir) {
  var html = "";
  var cols = columnasNumericas();
  if (cols.length === 0) return "<div class='dash-sub-vacio'>No hay variables numéricas</div>";
  for (var c = 0; c < cols.length; c++) {
    (function (nombre) {
      html += opcion(escaparHTML(nombre), function () { alElegir(nombre); }, nombre === elegida);
    })(cols[c].nombre);
  }
  return html;
}

// Casillas de variables (varias a la vez); excluidas = las desmarcadas
function casillasVariables(excluidas, alCambiar, saltar) {
  var html = "";
  var cols = columnasNumericas();
  for (var c = 0; c < cols.length; c++) {
    if (cols[c].nombre === saltar) continue;
    (function (nombre) {
      html += opcion(escaparHTML(nombre), function () {
        cambiarEnLista(excluidas, nombre);
        guardarOpcionesMenu();
        alCambiar();
      }, excluidas.indexOf(nombre) === -1, true);
    })(cols[c].nombre);
  }
  return html;
}

// Opcion principal con su submenu (al hacer clic en la principal se calcula con lo elegido)
function conSubmenu(id, texto, alClic, contenido) {
  var n = registrar(alClic, false);
  return "<div class='dash-sub' id='" + id + "' onmouseenter='entrarSubmenu(this)' onmouseleave='salirSubmenu(this)'>" +
    "<button type='button' class='dash-dropdown-link dash-sub-padre' onclick='clickPadreSubmenu(event, " + n + ", \"" + id + "\")'>" +
    "<span>" + texto + "</span><span class='dash-sub-flecha'>▸</span></button>" +
    "<div class='dash-submenu'>" + contenido + "</div></div>";
}

function entrarSubmenu(el) {
  submenuAbierto = el.id;
  var subs = document.querySelectorAll(".dash-sub--abierto");
  // se cierran los otros submenus, menos los que contienen a este (sus "padres")
  for (var i = 0; i < subs.length; i++) if (subs[i] !== el && !subs[i].contains(el)) subs[i].classList.remove("dash-sub--abierto");
  el.classList.add("dash-sub--abierto");
  // si no entra a la derecha de la pantalla, se abre hacia la izquierda
  var sub = el.querySelector(".dash-submenu");
  el.classList.remove("dash-sub--izquierda");
  if (sub && el.getBoundingClientRect().right + sub.offsetWidth > window.innerWidth) el.classList.add("dash-sub--izquierda");
}

function salirSubmenu(el) {
  el.classList.remove("dash-sub--abierto");
}

// En pantallas tactiles no hay "pasar el mouse": el primer toque abre el submenu
function clickPadreSubmenu(evento, numero, id) {
  var sinMouse = window.matchMedia && window.matchMedia("(hover: none)").matches;
  var el = document.getElementById(id);
  if (sinMouse && el && !el.classList.contains("dash-sub--abierto")) {
    evento.stopPropagation();
    entrarSubmenu(el);
    return;
  }
  clickSubmenu(evento, numero);
}

function nivelOpciones() {
  var html = titulo("Nivel de confianza");
  var niveles = [0.90, 0.95, 0.99];
  for (var i = 0; i < niveles.length; i++) {
    (function (nv) {
      html += opcion(Math.round(nv * 100) + " %", function () { opcionesMenu.nivel = nv; guardarOpcionesMenu(); }, Math.abs(opcionesMenu.nivel - nv) < 1e-9, true);
    })(niveles[i]);
  }
  return html;
}

function dibujarMenuAnalizar() {
  var menu = document.getElementById("menu-analizar");
  if (!menu) return;
  var op = opcionesMenu;
  // el menu se arma por temas para que sea mas facil encontrar cada opcion
  var html = titulo("Descriptiva");

  // Resumen univariado
  html += conSubmenu("sub-univariado", "Resumen univariado", accionesMenu.univariado,
    titulo("Una variable") +
    listaVariables(op.univariado.todas ? null : nombreValido(op.univariado.variable, 0), function (nombre) {
      op.univariado.variable = nombre; op.univariado.todas = false; guardarOpcionesMenu(); accionesMenu.univariado();
    }) + separador +
    opcion("Todas las variables (perfil EDA)", function () { op.univariado.todas = true; guardarOpcionesMenu(); accionesMenu.univariado(); }, op.univariado.todas));

  // Frecuencias por intervalos
  var vi = nombreValido(op.intervalos.variable, 0);
  html += conSubmenu("sub-intervalos", "Frecuencias por intervalos", accionesMenu.intervalos,
    titulo("Variable") +
    listaVariables(vi, function (nombre) { op.intervalos.variable = nombre; guardarOpcionesMenu(); accionesMenu.intervalos(); }) + separador +
    titulo("Intervalos") +
    opcion("Regla de Sturges", function () { op.intervalos.modo = "sturges"; guardarOpcionesMenu(); accionesMenu.intervalos(); }, op.intervalos.modo === "sturges") +
    opcion("Número de intervalos… (" + op.intervalos.numero + ")", function () {
      pedirNumeroIntervalos(op.intervalos.numero, function (num) {
        op.intervalos.numero = num; op.intervalos.modo = "numero"; guardarOpcionesMenu(); accionesMenu.intervalos();
      });
    }, op.intervalos.modo === "numero") +
    opcion("Límites personalizados…", function () {
      pedirLimites(op.intervalos.limites, function (t) {
        op.intervalos.limites = t; op.intervalos.modo = "limites"; guardarOpcionesMenu(); accionesMenu.intervalos();
      });
    }, op.intervalos.modo === "limites") + separador +
    opcion("Todas las variables (Sturges)", accionesTodas.intervalos, false));

  html += separador + titulo("Relación entre variables");

  // Covarianza y correlacion
  html += conSubmenu("sub-covcor", "Covarianza y correlación", accionesMenu.covcor,
    titulo("Variable X") +
    listaVariables(nombreValido(op.covcor.x, 0), function (n) { op.covcor.x = n; guardarOpcionesMenu(); accionesMenu.covcor(); }) + separador +
    titulo("Variable Y") +
    listaVariables(nombreValido(op.covcor.y, 1), function (n) { op.covcor.y = n; guardarOpcionesMenu(); accionesMenu.covcor(); }) + separador +
    titulo("Tipo de correlación") +
    opcion("Pearson", function () { op.covcor.tipo = "pearson"; guardarOpcionesMenu(); accionesMenu.covcor(); }, op.covcor.tipo === "pearson") +
    opcion("Spearman", function () { op.covcor.tipo = "spearman"; guardarOpcionesMenu(); accionesMenu.covcor(); }, op.covcor.tipo === "spearman") + separador +
    opcion("Todas las parejas", accionesTodas.covcor, false));

  // Matriz de correlaciones
  html += conSubmenu("sub-matriz-cor", "Matriz de correlaciones", accionesMenu.matrizCor,
    titulo("Variables") +
    opcion("Todas las variables", function () { op.matrizCor.excluidas = []; guardarOpcionesMenu(); accionesMenu.matrizCor(); }, op.matrizCor.excluidas.length === 0) +
    casillasVariables(op.matrizCor.excluidas, accionesMenu.matrizCor) + separador +
    titulo("Tipo") +
    opcion("Pearson", function () { op.matrizCor.tipo = "pearson"; guardarOpcionesMenu(); accionesMenu.matrizCor(); }, op.matrizCor.tipo === "pearson") +
    opcion("Spearman", function () { op.matrizCor.tipo = "spearman"; guardarOpcionesMenu(); accionesMenu.matrizCor(); }, op.matrizCor.tipo === "spearman"));

  // Matriz de covarianzas
  html += conSubmenu("sub-matriz-cov", "Matriz de covarianzas", accionesMenu.matrizCov,
    titulo("Variables") +
    opcion("Todas las variables", function () { op.matrizCov.excluidas = []; guardarOpcionesMenu(); accionesMenu.matrizCov(); }, op.matrizCov.excluidas.length === 0) +
    casillasVariables(op.matrizCov.excluidas, accionesMenu.matrizCov) + separador +
    titulo("Tipo") +
    opcion("Muestral (n − 1)", function () { op.matrizCov.tipo = "muestral"; guardarOpcionesMenu(); accionesMenu.matrizCov(); }, op.matrizCov.tipo === "muestral") +
    opcion("Poblacional (n)", function () { op.matrizCov.tipo = "poblacional"; guardarOpcionesMenu(); accionesMenu.matrizCov(); }, op.matrizCov.tipo === "poblacional"));

  // Regresion simple
  html += conSubmenu("sub-reg-simple", "Regresión lineal simple", accionesMenu.regSimple,
    titulo("Variable X (independiente)") +
    listaVariables(nombreValido(op.regSimple.x, 0), function (n) { op.regSimple.x = n; guardarOpcionesMenu(); accionesMenu.regSimple(); }) + separador +
    titulo("Variable Y (dependiente)") +
    listaVariables(nombreValido(op.regSimple.y, 1), function (n) { op.regSimple.y = n; guardarOpcionesMenu(); accionesMenu.regSimple(); }) + separador +
    opcion("Todas las X contra la Y elegida", accionesTodas.regSimple, false));

  // Regresion multiple
  var nyMul = nombreValido(op.regMultiple.y, 0);
  html += conSubmenu("sub-reg-multiple", "Regresión múltiple", accionesMenu.regMultiple,
    titulo("Variable Y (dependiente)") +
    listaVariables(nyMul, function (n) { op.regMultiple.y = n; guardarOpcionesMenu(); accionesMenu.regMultiple(); }) + separador +
    titulo("Variables X (independientes)") +
    casillasVariables(op.regMultiple.excluidasX, accionesMenu.regMultiple, nyMul));

  html += separador + titulo("Inferencia");

  // Intervalo de confianza
  html += conSubmenu("sub-ic", "Intervalo de confianza", accionesMenu.icMedia,
    titulo("Media de") +
    listaVariables(nombreValido(op.ic.variable, 0), function (n) { op.ic.variable = n; guardarOpcionesMenu(); accionesMenu.icMedia(); }) + separador +
    opcion("Media de todas las variables", accionesTodas.icMedia, false) +
    opcion("Proporción… (" + op.ic.exitos + " de " + op.ic.total + ")", accionesMenu.icProporcion, false) + separador +
    nivelOpciones());

  // Prueba t
  html += conSubmenu("sub-prueba-t", "Prueba t", accionesMenu.tUna,
    titulo("Una muestra (H₀: μ = " + op.pruebaT.mu0 + ")") +
    listaVariables(nombreValido(op.pruebaT.variable, 0), function (n) { op.pruebaT.variable = n; guardarOpcionesMenu(); accionesMenu.tUna(); }) +
    opcion("Cambiar μ₀… (" + op.pruebaT.mu0 + ")", function () {
      pedirDatos("Prueba t de una muestra", [
        { etiqueta: "Valor de μ₀", valor: op.pruebaT.mu0, tipo: "number", ayuda: "La media que se quiere comprobar. H₀: μ = μ₀" }
      ], function (v) {
        var mu0 = Number(v[0]);
        if (v[0] === "" || isNaN(mu0)) return "Escribe un número.";
        op.pruebaT.mu0 = mu0; guardarOpcionesMenu(); accionesMenu.tUna(); dibujarSubmenus();
      });
    }, false) +
    opcion("Una muestra: todas las variables", accionesTodas.tUna, false) + separador +
    titulo("Dos medias: grupo 1") +
    listaVariables(nombreValido(op.pruebaT.grupo1, 0), function (n) { op.pruebaT.grupo1 = n; guardarOpcionesMenu(); accionesMenu.tDos(); }) +
    titulo("Dos medias: grupo 2") +
    listaVariables(nombreValido(op.pruebaT.grupo2, 1), function (n) { op.pruebaT.grupo2 = n; guardarOpcionesMenu(); accionesMenu.tDos(); }) +
    opcion("Dos medias: todas las parejas", accionesTodas.tDos, false) + separador +
    opcion("Pendiente de la regresión (X e Y de la regresión simple)", accionesMenu.tPendiente, false) + separador +
    nivelOpciones());

  // Pruebas no parametricas
  html += conSubmenu("sub-no-param", "Pruebas no paramétricas", accionesMenu.mannWhitney,
    titulo("Mann-Whitney: grupo 1") +
    listaVariables(nombreValido(op.mannWhitney.grupo1, 0), function (n) { op.mannWhitney.grupo1 = n; guardarOpcionesMenu(); accionesMenu.mannWhitney(); }) +
    titulo("Mann-Whitney: grupo 2") +
    listaVariables(nombreValido(op.mannWhitney.grupo2, 1), function (n) { op.mannWhitney.grupo2 = n; guardarOpcionesMenu(); accionesMenu.mannWhitney(); }) +
    opcion("Mann-Whitney: todas las parejas", accionesTodas.mannWhitney, false) + separador +
    titulo("Kruskal-Wallis: grupos (columnas)") +
    casillasVariables(op.kruskal.excluidas, function () {}) +
    opcion("Calcular Kruskal-Wallis", accionesMenu.kruskal, false) + separador +
    nivelOpciones());

  // Bootstrap
  html += conSubmenu("sub-bootstrap", "Bootstrap de la media", accionesMenu.bootstrap,
    titulo("Variable") +
    listaVariables(nombreValido(op.bootstrap.variable, 0), function (n) { op.bootstrap.variable = n; guardarOpcionesMenu(); accionesMenu.bootstrap(); }) +
    opcion("Todas las variables", accionesTodas.bootstrap, false) + separador +
    titulo("Número de muestras (B)") +
    opcion("1000", function () { op.bootstrap.B = 1000; guardarOpcionesMenu(); accionesMenu.bootstrap(); }, op.bootstrap.B === 1000) +
    opcion("2000", function () { op.bootstrap.B = 2000; guardarOpcionesMenu(); accionesMenu.bootstrap(); }, op.bootstrap.B === 2000) +
    opcion("5000", function () { op.bootstrap.B = 5000; guardarOpcionesMenu(); accionesMenu.bootstrap(); }, op.bootstrap.B === 5000) + separador +
    opcion("Cambiar semilla… (" + op.bootstrap.semilla + ")", function () {
      pedirDatos("Semilla del bootstrap", [
        { etiqueta: "Semilla", valor: op.bootstrap.semilla, tipo: "number", ayuda: "Un número entero. Con la misma semilla sale el mismo intervalo." }
      ], function (v) {
        var semilla = parseInt(v[0], 10);
        if (isNaN(semilla)) return "Escribe un número entero.";
        op.bootstrap.semilla = semilla; guardarOpcionesMenu(); accionesMenu.bootstrap(); dibujarSubmenus();
      });
    }, false) + separador +
    nivelOpciones());

  // analisis por grupos, normalidad, ANOVA y chi-cuadrado (menu_extra.js)
  if (typeof menuExtraInferencia === "function") html += menuExtraInferencia(op);

  html += separador + titulo("Multivariado y clústeres");

  // PCA
  html += conSubmenu("sub-pca", "Componentes principales (PCA)", accionesMenu.pca,
    titulo("Variables") +
    opcion("Todas las variables", function () { op.pca.excluidas = []; guardarOpcionesMenu(); accionesMenu.pca(); }, op.pca.excluidas.length === 0) +
    casillasVariables(op.pca.excluidas, accionesMenu.pca) + separador +
    opcion("Agregar CP1 y CP2 a la tabla", function () { accionesExtra.agregarComponentes(); }, false));

  html += opcion("Elegir K (codo, silueta y otros índices)", function () { ejecutarAccionMenu("elegir-k"); }, false);
  // perfil, silueta, comparar con grupos reales y DBSCAN (menu_extra.js)
  if (typeof menuExtraClusters === "function") html += menuExtraClusters(op);
  html += separador + titulo("Ajustes");
  html += opcion("Elegir fórmulas de la resolución…", function () { ejecutarAccionMenu("elegir-formulas"); }, false);
  html += opcion("Configurar variables y opciones…", function () { ejecutarAccionMenu("config-estadistica"); }, false);

  // cada tema queda en su propio submenu (Analizar ▸ Inferencia ▸ Prueba t ▸ ...); los ajustes quedan al final
  html = agruparPorTemas(html, ["Descriptiva", "Relación entre variables", "Inferencia", "Multivariado y clústeres", "Ajustes"], ["Ajustes"]);
  menu.innerHTML = html;
}

// Casillas de la variable X del grafico de dispersion (se pueden marcar varias)
function casillasEquis() {
  var g = opcionesMenu.graficos;
  var ny = nombreValido(g.dispY, 1);
  var marcadas = equisElegidas();
  if (marcadas.length === 0) marcadas = [nombreValido(g.dispX, 0)];
  var html = "<div class='dash-sub-vacio'>Puedes marcar varias</div>";
  var cols = columnasNumericas();
  for (var c = 0; c < cols.length; c++) {
    if (cols[c].nombre === ny) continue;
    (function (nombre) {
      html += opcion(escaparHTML(nombre), function () { cambiarEquis(nombre); }, marcadas.indexOf(nombre) !== -1, true);
    })(cols[c].nombre);
  }
  return html;
}

function dibujarMenuGraficos() {
  var menu = document.getElementById("menu-graficos");
  if (!menu) return;
  var g = opcionesMenu.graficos;
  var html = "";

  html += conSubmenu("sub-g-dispersion", "Diagrama de dispersión", function () { ejecutarAccionMenu("grafico-dispersion"); },
    titulo("Variable X") +
    casillasEquis() + separador +
    titulo("Variable Y") +
    listaVariables(nombreValido(g.dispY, 1), function (n) { g.dispY = n; guardarOpcionesMenu(); accionesMenu.dispersion(); }) + separador +
    opcion("Con recta de regresión", function () { g.recta = !g.recta; guardarOpcionesMenu(); accionesMenu.dispersion(); }, g.recta, true) + separador +
    opcion("Todas las parejas (matriz de dispersión)", accionesTodas.dispersion, false));

  html += opcion("Gráfico de clústeres", function () { ejecutarAccionMenu("grafico-cluster"); }, false);

  html += conSubmenu("sub-g-caja", "Diagrama de caja (boxplot)", function () { ejecutarAccionMenu("grafico-boxplot"); },
    titulo("Variable") +
    listaVariables(nombreValido(g.cajaVariable, 0), function (n) { g.cajaVariable = n; guardarOpcionesMenu(); accionesMenu.caja(); }) + separador +
    opcion("Mostrar los datos como puntos", function () { g.cajaPuntos = !g.cajaPuntos; guardarOpcionesMenu(); accionesMenu.caja(); }, g.cajaPuntos !== false, true) + separador +
    opcion("Todas las variables", accionesTodas.caja, false));

  html += separador;

  html += conSubmenu("sub-g-histograma", "Histograma de frecuencias", accionesMenu.histograma,
    titulo("Variable") +
    listaVariables(nombreValido(g.histVariable, 0), function (n) { g.histVariable = n; guardarOpcionesMenu(); accionesMenu.histograma(); }) + separador +
    titulo("Intervalos") +
    opcion("Regla de Sturges", function () { g.histModo = "sturges"; guardarOpcionesMenu(); accionesMenu.histograma(); }, g.histModo === "sturges") +
    opcion("Número de intervalos… (" + g.histNumero + ")", function () {
      pedirNumeroIntervalos(g.histNumero, function (num) {
        g.histNumero = num; g.histModo = "numero"; guardarOpcionesMenu(); accionesMenu.histograma();
      });
    }, g.histModo === "numero") +
    opcion("Límites personalizados…", function () {
      pedirLimites(g.histLimites, function (t) {
        g.histLimites = t; g.histModo = "limites"; guardarOpcionesMenu(); accionesMenu.histograma();
      });
    }, g.histModo === "limites") + separador +
    opcion("Con curva normal", function () { g.histCurva = !g.histCurva; guardarOpcionesMenu(); accionesMenu.histograma(); }, g.histCurva, true) + separador +
    opcion("Todas las variables (Sturges)", accionesTodas.histograma, false));

  // barras: cualquier columna (sirve mas para las de texto)
  var opcionesBarras = titulo("Variable");
  var elegidaBarras = buscarIndiceColumna(g.barrasVariable) !== -1 ? g.barrasVariable : (datos.columnas[0] ? datos.columnas[0].nombre : null);
  for (var c = 0; c < datos.columnas.length; c++) {
    (function (nombre) {
      opcionesBarras += opcion(escaparHTML(nombre), function () { g.barrasVariable = nombre; guardarOpcionesMenu(); accionesMenu.barras(); }, nombre === elegidaBarras);
    })(datos.columnas[c].nombre);
  }
  opcionesBarras += separador + opcion("Ordenar de mayor a menor", function () {
    g.barrasOrden = g.barrasOrden === "frecuencia" ? "valor" : "frecuencia"; guardarOpcionesMenu(); accionesMenu.barras();
  }, g.barrasOrden === "frecuencia", true);
  opcionesBarras += separador + opcion("Todas las variables cualitativas", accionesTodas.barras, false);
  html += conSubmenu("sub-g-barras", "Diagrama de barras", accionesMenu.barras, opcionesBarras);

  html += separador;
  html += opcion("Configurar opciones de gráficos…", function () { ejecutarAccionMenu("config-graficos"); }, false);

  menu.innerHTML = html;
}

function dibujarSubmenus() {
  registroSubmenu = [];
  dibujarMenuAnalizar();
  dibujarMenuGraficos();
}

document.addEventListener("DOMContentLoaded", function () {
  cargarOpcionesMenu();
  dibujarSubmenus();
});
