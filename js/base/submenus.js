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
  graficos: {
    histVariable: null, histModo: "sturges", histNumero: 5, histLimites: "",
    barrasVariable: null, cajaVariable: null, dispX: null, dispY: null, recta: true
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
    var texto = pedirTexto("Éxitos y total (por ejemplo: 10 de 20)", opcionesMenu.ic.exitos + " de " + opcionesMenu.ic.total);
    if (texto === null) return;
    var partes = texto.split(/de|\/|,|\s+/).filter(function (t) { return t.trim() !== ""; });
    var exitos = Number(partes[0]);
    var total = Number(partes[1]);
    if (isNaN(exitos) || isNaN(total)) { avisarEstadistica("Escribe dos números, por ejemplo: 10 de 20."); return; }
    opcionesMenu.ic.exitos = exitos;
    opcionesMenu.ic.total = total;
    guardarOpcionesMenu();
    document.getElementById("input-exitos").value = exitos;
    document.getElementById("input-total").value = total;
    ponerNivel();
    ejecutarICProporcion();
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
    elegirEnSelect("select-graf-disp-x", nombreValido(g.dispX, 0));
    elegirEnSelect("select-graf-disp-y", nombreValido(g.dispY, 1));
    document.getElementById("check-graf-recta").checked = g.recta;
    ejecutarGraficoDispersion();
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

function pedirTexto(mensaje, porDefecto) {
  if (typeof window.prompt !== "function") return String(porDefecto);
  return window.prompt(mensaje, porDefecto);
}

// Resumen de TODAS las variables numericas en una sola tabla
function mostrarResumenTodas() {
  var cols = columnasNumericas();
  if (cols.length === 0) { avisarEstadistica("No hay variables numéricas."); return; }
  var resumenes = [];
  for (var c = 0; c < cols.length; c++) resumenes.push(resumenUnivariado(valoresNumericosValidos(cols[c].valores)));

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
    ["Curtosis", function (r) { return formatearNumero(r.curtosis); }]
  ];
  var filas = [];
  for (var m = 0; m < medidas.length; m++) {
    var fila = [medidas[m][0]];
    for (var r = 0; r < resumenes.length; r++) fila.push(resumenes[r] ? medidas[m][1](resumenes[r]) : "—");
    filas.push(fila);
  }

  limpiarResultados();
  mostrarTituloResultado("Análisis univariado de todas las variables");
  mostrarTabla(["Medida"].concat(cols.map(function (c) { return c.nombre; })), filas);
  mostrarSeccion("resultados");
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
  var padre = document.getElementById(submenuAbierto);
  if (padre) padre.classList.add("dash-sub--abierto");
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
  for (var i = 0; i < subs.length; i++) if (subs[i] !== el) subs[i].classList.remove("dash-sub--abierto");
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
  var html = "";

  // Resumen univariado
  html += conSubmenu("sub-univariado", "Resumen univariado", accionesMenu.univariado,
    titulo("Una variable") +
    listaVariables(op.univariado.todas ? null : nombreValido(op.univariado.variable, 0), function (nombre) {
      op.univariado.variable = nombre; op.univariado.todas = false; guardarOpcionesMenu(); accionesMenu.univariado();
    }) + separador +
    opcion("Todas las variables", function () { op.univariado.todas = true; guardarOpcionesMenu(); accionesMenu.univariado(); }, op.univariado.todas));

  // Frecuencias por intervalos
  var vi = nombreValido(op.intervalos.variable, 0);
  html += conSubmenu("sub-intervalos", "Frecuencias por intervalos", accionesMenu.intervalos,
    titulo("Variable") +
    listaVariables(vi, function (nombre) { op.intervalos.variable = nombre; guardarOpcionesMenu(); accionesMenu.intervalos(); }) + separador +
    titulo("Intervalos") +
    opcion("Regla de Sturges", function () { op.intervalos.modo = "sturges"; guardarOpcionesMenu(); accionesMenu.intervalos(); }, op.intervalos.modo === "sturges") +
    opcion("Número de intervalos… (" + op.intervalos.numero + ")", function () {
      var t = pedirTexto("¿Cuántos intervalos?", op.intervalos.numero);
      if (t === null) return;
      var num = parseInt(t, 10);
      if (isNaN(num) || num < 1) { avisarEstadistica("Escribe un número entero mayor o igual a 1."); return; }
      op.intervalos.numero = num; op.intervalos.modo = "numero"; guardarOpcionesMenu(); accionesMenu.intervalos();
    }, op.intervalos.modo === "numero") +
    opcion("Límites personalizados…", function () {
      var t = pedirTexto("Escribe los límites (por ejemplo: 0, 5, 10, 15)", op.intervalos.limites);
      if (t === null) return;
      op.intervalos.limites = t; op.intervalos.modo = "limites"; guardarOpcionesMenu(); accionesMenu.intervalos();
    }, op.intervalos.modo === "limites"));

  html += separador;

  // Covarianza y correlacion
  html += conSubmenu("sub-covcor", "Covarianza y correlación", accionesMenu.covcor,
    titulo("Variable X") +
    listaVariables(nombreValido(op.covcor.x, 0), function (n) { op.covcor.x = n; guardarOpcionesMenu(); accionesMenu.covcor(); }) + separador +
    titulo("Variable Y") +
    listaVariables(nombreValido(op.covcor.y, 1), function (n) { op.covcor.y = n; guardarOpcionesMenu(); accionesMenu.covcor(); }) + separador +
    titulo("Tipo de correlación") +
    opcion("Pearson", function () { op.covcor.tipo = "pearson"; guardarOpcionesMenu(); accionesMenu.covcor(); }, op.covcor.tipo === "pearson") +
    opcion("Spearman", function () { op.covcor.tipo = "spearman"; guardarOpcionesMenu(); accionesMenu.covcor(); }, op.covcor.tipo === "spearman"));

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

  html += separador;

  // Regresion simple
  html += conSubmenu("sub-reg-simple", "Regresión lineal simple", accionesMenu.regSimple,
    titulo("Variable X (independiente)") +
    listaVariables(nombreValido(op.regSimple.x, 0), function (n) { op.regSimple.x = n; guardarOpcionesMenu(); accionesMenu.regSimple(); }) + separador +
    titulo("Variable Y (dependiente)") +
    listaVariables(nombreValido(op.regSimple.y, 1), function (n) { op.regSimple.y = n; guardarOpcionesMenu(); accionesMenu.regSimple(); }));

  // Regresion multiple
  var nyMul = nombreValido(op.regMultiple.y, 0);
  html += conSubmenu("sub-reg-multiple", "Regresión múltiple", accionesMenu.regMultiple,
    titulo("Variable Y (dependiente)") +
    listaVariables(nyMul, function (n) { op.regMultiple.y = n; guardarOpcionesMenu(); accionesMenu.regMultiple(); }) + separador +
    titulo("Variables X (independientes)") +
    casillasVariables(op.regMultiple.excluidasX, accionesMenu.regMultiple, nyMul));

  html += separador;

  // Intervalo de confianza
  html += conSubmenu("sub-ic", "Intervalo de confianza", accionesMenu.icMedia,
    titulo("Media de") +
    listaVariables(nombreValido(op.ic.variable, 0), function (n) { op.ic.variable = n; guardarOpcionesMenu(); accionesMenu.icMedia(); }) + separador +
    opcion("Proporción… (" + op.ic.exitos + " de " + op.ic.total + ")", accionesMenu.icProporcion, false) + separador +
    nivelOpciones());

  // Prueba t
  html += conSubmenu("sub-prueba-t", "Prueba t", accionesMenu.tUna,
    titulo("Una muestra (H₀: μ = " + op.pruebaT.mu0 + ")") +
    listaVariables(nombreValido(op.pruebaT.variable, 0), function (n) { op.pruebaT.variable = n; guardarOpcionesMenu(); accionesMenu.tUna(); }) +
    opcion("Cambiar μ₀…", function () {
      var t = pedirTexto("Valor de μ₀ para H₀: μ = μ₀", op.pruebaT.mu0);
      if (t === null) return;
      var v = Number(t);
      if (isNaN(v)) { avisarEstadistica("Escribe un número."); return; }
      op.pruebaT.mu0 = v; guardarOpcionesMenu(); accionesMenu.tUna();
    }, false) + separador +
    titulo("Dos medias: grupo 1") +
    listaVariables(nombreValido(op.pruebaT.grupo1, 0), function (n) { op.pruebaT.grupo1 = n; guardarOpcionesMenu(); accionesMenu.tDos(); }) +
    titulo("Dos medias: grupo 2") +
    listaVariables(nombreValido(op.pruebaT.grupo2, 1), function (n) { op.pruebaT.grupo2 = n; guardarOpcionesMenu(); accionesMenu.tDos(); }) + separador +
    opcion("Pendiente de la regresión (X e Y de la regresión simple)", accionesMenu.tPendiente, false) + separador +
    nivelOpciones());

  html += separador;
  html += opcion("Elegir K (costo y silueta)", function () { ejecutarAccionMenu("elegir-k"); }, false);
  html += separador;
  html += opcion("Elegir fórmulas de la resolución…", function () { ejecutarAccionMenu("elegir-formulas"); }, false);
  html += opcion("Configurar variables y opciones…", function () { ejecutarAccionMenu("config-estadistica"); }, false);

  menu.innerHTML = html;
}

function dibujarMenuGraficos() {
  var menu = document.getElementById("menu-graficos");
  if (!menu) return;
  var g = opcionesMenu.graficos;
  var html = "";

  html += conSubmenu("sub-g-dispersion", "Diagrama de dispersión", function () { ejecutarAccionMenu("grafico-dispersion"); },
    titulo("Variable X") +
    listaVariables(nombreValido(g.dispX, 0), function (n) { g.dispX = n; guardarOpcionesMenu(); accionesMenu.dispersion(); }) + separador +
    titulo("Variable Y") +
    listaVariables(nombreValido(g.dispY, 1), function (n) { g.dispY = n; guardarOpcionesMenu(); accionesMenu.dispersion(); }) + separador +
    opcion("Con recta de regresión", function () { g.recta = !g.recta; guardarOpcionesMenu(); accionesMenu.dispersion(); }, g.recta, true));

  html += opcion("Gráfico de clústeres", function () { ejecutarAccionMenu("grafico-cluster"); }, false);

  html += conSubmenu("sub-g-caja", "Diagrama de caja (boxplot)", function () { ejecutarAccionMenu("grafico-boxplot"); },
    titulo("Variable") +
    listaVariables(nombreValido(g.cajaVariable, 0), function (n) { g.cajaVariable = n; guardarOpcionesMenu(); accionesMenu.caja(); }));

  html += separador;

  html += conSubmenu("sub-g-histograma", "Histograma de frecuencias", accionesMenu.histograma,
    titulo("Variable") +
    listaVariables(nombreValido(g.histVariable, 0), function (n) { g.histVariable = n; guardarOpcionesMenu(); accionesMenu.histograma(); }) + separador +
    titulo("Intervalos") +
    opcion("Regla de Sturges", function () { g.histModo = "sturges"; guardarOpcionesMenu(); accionesMenu.histograma(); }, g.histModo === "sturges") +
    opcion("Número de intervalos… (" + g.histNumero + ")", function () {
      var t = pedirTexto("¿Cuántos intervalos?", g.histNumero);
      if (t === null) return;
      var num = parseInt(t, 10);
      if (isNaN(num) || num < 1) { avisarGraficos("Escribe un número entero mayor o igual a 1."); return; }
      g.histNumero = num; g.histModo = "numero"; guardarOpcionesMenu(); accionesMenu.histograma();
    }, g.histModo === "numero") +
    opcion("Límites personalizados…", function () {
      var t = pedirTexto("Escribe los límites (por ejemplo: 0, 5, 10, 15)", g.histLimites);
      if (t === null) return;
      g.histLimites = t; g.histModo = "limites"; guardarOpcionesMenu(); accionesMenu.histograma();
    }, g.histModo === "limites"));

  // barras: cualquier columna (sirve mas para las de texto)
  var opcionesBarras = titulo("Variable");
  var elegidaBarras = buscarIndiceColumna(g.barrasVariable) !== -1 ? g.barrasVariable : (datos.columnas[0] ? datos.columnas[0].nombre : null);
  for (var c = 0; c < datos.columnas.length; c++) {
    (function (nombre) {
      opcionesBarras += opcion(escaparHTML(nombre), function () { g.barrasVariable = nombre; guardarOpcionesMenu(); accionesMenu.barras(); }, nombre === elegidaBarras);
    })(datos.columnas[c].nombre);
  }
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
