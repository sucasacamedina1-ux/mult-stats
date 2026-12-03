// Analisis "vivos" (como en Minitab): cada calculo del menu Analizar se hace entero, paso a paso,
// y despues se puede seguir cambiando sin volver al menu:
//   - barra "Cambiar y recalcular" con las opciones del tema (variables, nivel, μ₀...)
//   - quitar u ocultar observaciones (no se borran de la tabla, solo no entran al calculo)
//   - agregar una observacion o una variable nueva
//   - si se editan los datos de la tabla, el analisis abierto se recalcula solo

var analisisActivo = null;       // { tipo: "regSimple" }
var dibujandoAnalisis = false;   // mientras se dibuja, limpiarResultados no cierra el analisis
var observacionesExcluidas = {}; // por tipo de analisis: { regSimple: [2, 5] } (numero de fila)
var originalesMenu = {};         // las acciones de antes (se reusan en algunos temas)

// ---- Ayudas ----
function fmt(v, dec) {
  return formatearNumero(v, dec === undefined ? 4 : dec);
}

function sumar(lista) {
  var s = 0;
  for (var i = 0; i < lista.length; i++) s += lista[i];
  return s;
}

// Nombre de cada fila: la columna de nombres (si hay) o el numero de fila
function columnaDeNombres() {
  return obtenerVariablesPrincipales().etiquetas;
}

function etiquetaFila(f, colNombres) {
  if (colNombres === undefined) colNombres = columnaDeNombres();
  if (colNombres) {
    var e = colNombres.valores[f];
    if (!esValorPerdido(e)) return String(e);
  }
  return String(f + 1);
}

// Valores numericos de una columna con el nombre de su fila
function valoresConEtiqueta(col) {
  var x = [], et = [];
  var colNombres = columnaDeNombres();
  for (var f = 0; f < datos.filas; f++) {
    var v = col.valores[f];
    if (esValorPerdido(v) || isNaN(Number(v))) continue;
    x.push(Number(v));
    et.push(etiquetaFila(f, colNombres));
  }
  return { x: x, et: et };
}

function paresConEtiqueta(colX, colY) {
  var x = [], y = [], et = [];
  var colNombres = columnaDeNombres();
  for (var f = 0; f < datos.filas; f++) {
    var a = colX.valores[f], b = colY.valores[f];
    if (esValorPerdido(a) || esValorPerdido(b) || isNaN(Number(a)) || isNaN(Number(b))) continue;
    x.push(Number(a));
    y.push(Number(b));
    et.push(etiquetaFila(f, colNombres));
  }
  return { x: x, y: y, et: et, n: x.length };
}

function columnaPorNombre(nombre) {
  var i = buscarIndiceColumna(nombre);
  return i === -1 ? null : datos.columnas[i];
}

// Tabla de calculo: muestra hasta 30 filas (los totales se calculan con todas)
function tablaCalculo(encabezados, filas, totales) {
  var mostradas = filas.length > 30 ? filas.slice(0, 30) : filas.slice();
  if (filas.length > 30) {
    var aviso = ["…"];
    for (var i = 1; i < encabezados.length; i++) aviso.push(i === 1 ? "y " + (filas.length - 30) + " filas más" : "");
    mostradas.push(aviso);
  }
  if (totales) mostradas.push(totales);
  mostrarTabla(encabezados, mostradas);
}

function textoNivel() {
  return Math.round(opcionesMenu.nivel * 100) + " %";
}

// ---- Calculos completos por tema ----

function calculoUnivariado(o) {
  var nombre = nombreValido(o.variable, 0);
  var col = columnaPorNombre(nombre);
  if (!col) { mostrarAdvertencia("No hay variables numéricas."); return; }
  var d = valoresConEtiqueta(col);
  var x = d.x, n = x.length;
  if (n < 2) { mostrarAdvertencia("Se necesitan al menos 2 datos."); return; }
  var m = media(x);
  var dif = x.map(function (v) { return v - m; });
  var ss = sumar(dif.map(function (v) { return v * v; }));
  var s3 = sumar(dif.map(function (v) { return v * v * v; }));
  var s4 = sumar(dif.map(function (v) { return v * v * v * v; }));
  var r = resumenUnivariado(x);
  var s = r.desviacionMuestral;

  mostrarTituloResultado("Análisis descriptivo completo: " + nombre);
  mostrarKPIs([
    { etiqueta: "n", valor: String(n), icono: "conteo" },
    { etiqueta: "Media", valor: fmt(m, 3), icono: "centro" },
    { etiqueta: "Desviación estándar", valor: fmt(s, 3), icono: "dispersion" },
    { etiqueta: "CV", valor: fmt(r.coeficienteVariacion, 1) + " %", icono: "dispersion" }
  ]);
  mostrarSubtitulo("Paso 1: tabla de cálculo");
  var filas = x.map(function (v, i) {
    return [d.et[i], fmt(v, 2), fmt(dif[i], 4), fmt(dif[i] * dif[i], 4), fmt(Math.pow(dif[i], 3), 4), fmt(Math.pow(dif[i], 4), 4)];
  });
  tablaCalculo(["Obs.", "xᵢ", "xᵢ − x̄", "(xᵢ − x̄)²", "(xᵢ − x̄)³", "(xᵢ − x̄)⁴"], filas,
    ["Σ", fmt(sumar(x), 2), fmt(sumar(dif), 4), fmt(ss, 4), fmt(s3, 4), fmt(s4, 4)]);

  mostrarSubtitulo("Paso 2: media, mediana y moda");
  mostrarParrafo("x̄ = Σxᵢ / n = " + fmt(sumar(x), 4) + " / " + n + " = " + fmt(m, 4));
  var ord = x.slice().sort(function (a, b) { return a - b; });
  mostrarParrafo("Datos ordenados: " + ord.slice(0, 40).map(function (v) { return fmt(v, 2); }).join(", ") + (n > 40 ? ", …" : ""));
  if (n % 2 === 1) mostrarParrafo("n = " + n + " es impar → la mediana es el dato de la posición (n + 1) / 2 = " + ((n + 1) / 2) + " → Me = " + fmt(r.mediana, 4));
  else mostrarParrafo("n = " + n + " es par → la mediana es el promedio de las posiciones " + (n / 2) + " y " + (n / 2 + 1) + " → Me = (" + fmt(ord[n / 2 - 1], 2) + " + " + fmt(ord[n / 2], 2) + ") / 2 = " + fmt(r.mediana, 4));
  mostrarParrafo("Moda: " + formatearModa(r.moda));

  mostrarSubtitulo("Paso 3: rango, varianza, desviación y coeficiente de variación");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["Rango", "máx − mín = " + fmt(r.maximo, 2) + " − " + fmt(r.minimo, 2), fmt(r.rango, 4)],
    ["Varianza muestral", "s² = Σ(xᵢ − x̄)² / (n − 1) = " + fmt(ss, 4) + " / " + (n - 1), fmt(r.varianzaMuestral, 4)],
    ["Varianza poblacional", "σ² = Σ(xᵢ − x̄)² / n = " + fmt(ss, 4) + " / " + n, fmt(r.varianzaPoblacional, 4)],
    ["Desviación muestral", "s = √s² = √" + fmt(r.varianzaMuestral, 4), fmt(s, 4)],
    ["Coef. de variación", "CV = s / |x̄| · 100 = " + fmt(s, 4) + " / " + fmt(Math.abs(m), 4) + " · 100", fmt(r.coeficienteVariacion, 2) + " %"]
  ]);

  mostrarSubtitulo("Paso 4: cuartiles (interpolación lineal) y atípicos");
  var filasQ = [["Q1", 0.25], ["Q2 (mediana)", 0.5], ["Q3", 0.75]].map(function (q) {
    var pos = (n - 1) * q[1];
    var k = Math.floor(pos), fr = pos - k;
    var valor = cuantil(x, q[1]);
    var texto = k + 1 >= n ? "x₍" + n + "₎" : "x₍" + (k + 1) + "₎ + " + fmt(fr, 2) + " · (x₍" + (k + 2) + "₎ − x₍" + (k + 1) + "₎) = " +
      fmt(ord[k], 2) + " + " + fmt(fr, 2) + " · (" + fmt(ord[Math.min(k + 1, n - 1)], 2) + " − " + fmt(ord[k], 2) + ")";
    return [q[0], "posición (n − 1)·p + 1 = " + fmt(pos + 1, 2), texto, fmt(valor, 4)];
  });
  mostrarTabla(["Cuartil", "Posición", "Cálculo", "Valor"], filasQ);
  var at = atipicosIQR(x);
  var iqr = r.cuartiles.q3 - r.cuartiles.q1;
  mostrarParrafo("IQR = Q3 − Q1 = " + fmt(iqr, 4) + " → límites [Q1 − 1.5·IQR ; Q3 + 1.5·IQR] = [" + fmt(at.inferior, 4) + " ; " + fmt(at.superior, 4) + "] → " +
    (at.valores.length ? at.valores.length + " atípico(s): " + at.valores.map(function (v) { return fmt(v, 2); }).join(", ") : "sin atípicos"));

  mostrarSubtitulo("Paso 5: asimetría y curtosis");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["Asimetría g₁", "n / ((n−1)(n−2)) · Σ((xᵢ − x̄)/s)³ = " + n + " / (" + (n - 1) + "·" + (n - 2) + ") · " + fmt(s3 / Math.pow(s, 3), 4), fmt(r.asimetria, 4)],
    ["Curtosis g₂ (exceso)", "n(n+1) / ((n−1)(n−2)(n−3)) · Σ((xᵢ − x̄)/s)⁴ − 3(n−1)² / ((n−2)(n−3)), con Σ(...)⁴ = " + fmt(s4 / Math.pow(s, 4), 4), fmt(r.curtosis, 4)]
  ]);
  mostrarGrafico(dibujarCaja(col.valores, nombre));
  var g1 = r.asimetria;
  mostrarInterpretacion("La media de " + nombre + " es " + fmt(m, 2) + " con una desviación de " + fmt(s, 2) + " (CV " + fmt(r.coeficienteVariacion, 1) + " %). " +
    (g1 === null ? "" : Math.abs(g1) < 0.5 ? "La distribución es casi simétrica." : g1 > 0 ? "Tiene asimetría positiva (cola a la derecha)." : "Tiene asimetría negativa (cola a la izquierda).") +
    (at.valores.length ? " Hay " + at.valores.length + " valor(es) atípico(s)." : ""));
}

function calculoCovCor(o) {
  var nx = nombreValido(o.x, 0), ny = nombreValido(o.y, 1);
  if (nx === ny) { mostrarAdvertencia("Elegiste la misma variable en X e Y. Cambia una de las dos en la barra de arriba."); return; }
  var p = paresConEtiqueta(columnaPorNombre(nx), columnaPorNombre(ny));
  if (p.n < 3) { mostrarAdvertencia("Se necesitan al menos 3 pares completos."); return; }
  var mx = media(p.x), my = media(p.y);
  var dx = p.x.map(function (v) { return v - mx; }), dy = p.y.map(function (v) { return v - my; });
  var sxy = sumar(dx.map(function (v, i) { return v * dy[i]; }));
  var sxx = sumar(dx.map(function (v) { return v * v; })), syy = sumar(dy.map(function (v) { return v * v; }));
  var n = p.n;
  var cov = sxy / (n - 1), sx = Math.sqrt(sxx / (n - 1)), sy = Math.sqrt(syy / (n - 1)), r = cov / (sx * sy);

  mostrarTituloResultado("Covarianza y correlación: " + nx + " y " + ny);
  mostrarKPIs([
    { etiqueta: "Covarianza", valor: fmt(cov, 4), icono: "relacion" },
    { etiqueta: "r de Pearson", valor: fmt(r, 4), icono: "relacion" },
    { etiqueta: "n", valor: String(n), icono: "conteo" }
  ]);
  mostrarSubtitulo("Paso 1: tabla de cálculo");
  tablaCalculo(["Obs.", "x", "y", "x − x̄", "y − ȳ", "(x − x̄)(y − ȳ)", "(x − x̄)²", "(y − ȳ)²"],
    p.x.map(function (v, i) { return [p.et[i], fmt(v, 2), fmt(p.y[i], 2), fmt(dx[i], 4), fmt(dy[i], 4), fmt(dx[i] * dy[i], 4), fmt(dx[i] * dx[i], 4), fmt(dy[i] * dy[i], 4)]; }),
    ["Σ", fmt(sumar(p.x), 2), fmt(sumar(p.y), 2), "", "", fmt(sxy, 4), fmt(sxx, 4), fmt(syy, 4)]);
  mostrarSubtitulo("Paso 2: medias, covarianza y desviaciones");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["x̄", "Σx / n = " + fmt(sumar(p.x), 4) + " / " + n, fmt(mx, 4)],
    ["ȳ", "Σy / n = " + fmt(sumar(p.y), 4) + " / " + n, fmt(my, 4)],
    ["Covarianza muestral", "Σ(x − x̄)(y − ȳ) / (n − 1) = " + fmt(sxy, 4) + " / " + (n - 1), fmt(cov, 4)],
    ["Covarianza poblacional", "Σ(x − x̄)(y − ȳ) / n = " + fmt(sxy, 4) + " / " + n, fmt(sxy / n, 4)],
    ["sₓ", "√(Σ(x − x̄)² / (n − 1)) = √(" + fmt(sxx, 4) + " / " + (n - 1) + ")", fmt(sx, 4)],
    ["s_y", "√(Σ(y − ȳ)² / (n − 1)) = √(" + fmt(syy, 4) + " / " + (n - 1) + ")", fmt(sy, 4)],
    ["r de Pearson", "Cov / (sₓ · s_y) = " + fmt(cov, 4) + " / (" + fmt(sx, 4) + " · " + fmt(sy, 4) + ")", fmt(r, 4)]
  ]);
  if (o.tipo === "spearman") {
    var rx = rangosPromedio(p.x), ry = rangosPromedio(p.y);
    var d2 = rx.map(function (v, i) { return Math.pow(v - ry[i], 2); });
    var rho = correlacionSpearman(p.x, p.y);
    mostrarSubtitulo("Paso 3: correlación de Spearman (con rangos)");
    tablaCalculo(["Obs.", "x", "rango x", "y", "rango y", "d = rx − ry", "d²"],
      p.x.map(function (v, i) { return [p.et[i], fmt(v, 2), fmt(rx[i], 1), fmt(p.y[i], 2), fmt(ry[i], 1), fmt(rx[i] - ry[i], 1), fmt(d2[i], 2)]; }),
      ["Σ", "", "", "", "", "", fmt(sumar(d2), 2)]);
    mostrarParrafo("Sin empates: ρ = 1 − 6Σd² / (n(n² − 1)) = 1 − 6·" + fmt(sumar(d2), 2) + " / (" + n + "·" + (n * n - 1) + ") = " +
      fmt(1 - 6 * sumar(d2) / (n * (n * n - 1)), 4) + ". Con empates se usa la correlación de Pearson de los rangos: ρ = " + fmt(rho, 4) + ".");
  }
  mostrarGrafico(dibujarDispersion(p.x, p.y, nx, ny, null));
  mostrarInterpretacion(interpretarCorrelacion(r));
}

function calculoRegSimple(o) {
  var nx = nombreValido(o.x, 0), ny = nombreValido(o.y, 1);
  if (nx === ny) { mostrarAdvertencia("Elegiste la misma variable en X e Y. Cambia una de las dos en la barra de arriba."); return; }
  var p = paresConEtiqueta(columnaPorNombre(nx), columnaPorNombre(ny));
  var n = p.n;
  if (n < 3) { mostrarAdvertencia("Se necesitan al menos 3 pares completos."); return; }
  var mx = media(p.x), my = media(p.y);
  var dx = p.x.map(function (v) { return v - mx; }), dy = p.y.map(function (v) { return v - my; });
  var sxy = sumar(dx.map(function (v, i) { return v * dy[i]; })), sxx = sumar(dx.map(function (v) { return v * v; }));
  var syy = sumar(dy.map(function (v) { return v * v; }));
  if (sxx === 0) { mostrarAdvertencia("La variable X no varía: no se puede ajustar una recta."); return; }
  var b1 = sxy / sxx, b0 = my - b1 * mx;
  var yh = p.x.map(function (v) { return b0 + b1 * v; });
  var e = p.y.map(function (v, i) { return v - yh[i]; });
  var sse = sumar(e.map(function (v) { return v * v; }));
  var r2 = syy === 0 ? null : 1 - sse / syy;
  var gl = n - 2, se = Math.sqrt(sse / gl), eeb1 = se / Math.sqrt(sxx);
  var t = b1 / eeb1, pv = pValorT(t, gl), tc = tCritico(opcionesMenu.nivel, gl);
  var dw = diagnosticoResiduos(e);

  mostrarTituloResultado("Regresión lineal simple: " + ny + " según " + nx);
  mostrarKPIs([
    { etiqueta: "Pendiente b₁", valor: fmt(b1, 4), icono: "relacion" },
    { etiqueta: "Intercepto b₀", valor: fmt(b0, 4), icono: "centro" },
    { etiqueta: "R²", valor: fmt(r2, 4), icono: "ajuste", nota: r2 === null ? "" : porcentajeR2(r2) + " explicado" },
    { etiqueta: "n", valor: String(n), icono: "conteo" }
  ]);
  mostrarSubtitulo("Paso 1: tabla de cálculo");
  tablaCalculo(["Obs.", "x", "y", "x − x̄", "y − ȳ", "(x − x̄)(y − ȳ)", "(x − x̄)²", "ŷ", "e = y − ŷ", "e²"],
    p.x.map(function (v, i) { return [p.et[i], fmt(v, 2), fmt(p.y[i], 2), fmt(dx[i], 4), fmt(dy[i], 4), fmt(dx[i] * dy[i], 4), fmt(dx[i] * dx[i], 4), fmt(yh[i], 4), fmt(e[i], 4), fmt(e[i] * e[i], 4)]; }),
    ["Σ", fmt(sumar(p.x), 2), fmt(sumar(p.y), 2), "", "", fmt(sxy, 4), fmt(sxx, 4), "", fmt(sumar(e), 4), fmt(sse, 4)]);
  mostrarSubtitulo("Paso 2: coeficientes de la recta");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["x̄ ; ȳ", "Σx / n ; Σy / n", fmt(mx, 4) + " ; " + fmt(my, 4)],
    ["Pendiente b₁", "Σ(x − x̄)(y − ȳ) / Σ(x − x̄)² = " + fmt(sxy, 4) + " / " + fmt(sxx, 4), fmt(b1, 4)],
    ["Intercepto b₀", "ȳ − b₁·x̄ = " + fmt(my, 4) + " − " + fmt(b1, 4) + " · " + fmt(mx, 4), fmt(b0, 4)]
  ]);
  mostrarParrafo("Ecuación: Ŷ = " + fmt(b0, 4) + (b1 < 0 ? " − " : " + ") + fmt(Math.abs(b1), 4) + " · " + nx);
  mostrarSubtitulo("Paso 3: bondad de ajuste");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["SST", "Σ(y − ȳ)²", fmt(syy, 4)],
    ["SSE", "Σe²", fmt(sse, 4)],
    ["SSR", "SST − SSE", fmt(syy - sse, 4)],
    ["R²", "1 − SSE / SST = 1 − " + fmt(sse, 4) + " / " + fmt(syy, 4), fmt(r2, 4)],
    ["r", (b1 < 0 ? "−" : "") + "√R²", fmt((b1 < 0 ? -1 : 1) * Math.sqrt(Math.max(r2, 0)), 4)],
    ["Error estándar sₑ", "√(SSE / (n − 2)) = √(" + fmt(sse, 4) + " / " + gl + ")", fmt(se, 4)],
    ["Durbin-Watson", "Σ(eᵢ − eᵢ₋₁)² / Σeᵢ²", fmt(dw ? dw.dw : null, 4)]
  ]);
  mostrarSubtitulo("Paso 4: prueba de la pendiente (H₀: β₁ = 0) al " + textoNivel());
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["EE(b₁)", "sₑ / √Σ(x − x̄)² = " + fmt(se, 4) + " / √" + fmt(sxx, 4), fmt(eeb1, 4)],
    ["t", "b₁ / EE(b₁) = " + fmt(b1, 4) + " / " + fmt(eeb1, 4), fmt(t, 4)],
    ["gl", "n − 2", String(gl)],
    ["t crítico", "t(α/2, " + gl + ")", fmt(tc, 4)],
    ["p-valor", "P(|T| > |t|)", textoP(pv)],
    ["IC de β₁", "b₁ ± t crítico · EE(b₁)", "[" + fmt(b1 - tc * eeb1, 4) + " ; " + fmt(b1 + tc * eeb1, 4) + "]"]
  ]);
  mostrarGrafico(dibujarDispersion(p.x, p.y, nx, ny, { b0: b0, b1: b1, r2: r2 }));
  mostrarDecision(pv, 1 - opcionesMenu.nivel, nx + " sí explica a " + ny + ": por cada unidad más de " + nx + ", " + ny + " cambia en promedio " + fmt(b1, 4) + ".",
    "No hay evidencia de que " + nx + " explique a " + ny + ".");
}

// Inversa de una matriz por Gauss-Jordan (para los errores estandar de la regresion multiple)
function matrizInversa(A) {
  var n = A.length;
  var M = A.map(function (fila, i) {
    var id = [];
    for (var j = 0; j < n; j++) id.push(i === j ? 1 : 0);
    return fila.slice().concat(id);
  });
  for (var c = 0; c < n; c++) {
    var piv = c;
    for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    var tmp = M[c]; M[c] = M[piv]; M[piv] = tmp;
    var div = M[c][c];
    for (var k = 0; k < 2 * n; k++) M[c][k] /= div;
    for (var r2 = 0; r2 < n; r2++) {
      if (r2 === c) continue;
      var factor = M[r2][c];
      for (var k2 = 0; k2 < 2 * n; k2++) M[r2][k2] -= factor * M[c][k2];
    }
  }
  return M.map(function (fila) { return fila.slice(n); });
}

function calculoRegMultiple(o) {
  var ny = nombreValido(o.y, 0);
  var colsX = columnasNumericas().filter(function (c) { return c.nombre !== ny && o.excluidasX.indexOf(c.nombre) === -1; });
  if (colsX.length === 0) { mostrarAdvertencia("Marca al menos una variable X en la barra de arriba."); return; }
  var dm = datosRegresionMultiple(columnaPorNombre(ny), colsX);
  var n = dm.n, k = colsX.length;
  if (n <= k + 1) { mostrarAdvertencia("Hay muy pocas filas completas para " + k + " variables X."); return; }
  var X = [];
  for (var i = 0; i < n; i++) {
    var fila = [1];
    for (var j = 0; j < k; j++) fila.push(dm.columnasX[j][i]);
    X.push(fila);
  }
  var p = k + 1;
  var XtX = [], XtY = [];
  for (var a = 0; a < p; a++) {
    XtX.push([]);
    var sy = 0;
    for (var r = 0; r < n; r++) sy += X[r][a] * dm.y[r];
    XtY.push(sy);
    for (var b = 0; b < p; b++) {
      var s = 0;
      for (var r2 = 0; r2 < n; r2++) s += X[r2][a] * X[r2][b];
      XtX[a].push(s);
    }
  }
  var inv = matrizInversa(XtX);
  if (!inv) { mostrarAdvertencia("Las variables X son colineales (una se obtiene de las otras): quita alguna en la barra de arriba."); return; }
  var coef = inv.map(function (fila) { return sumar(fila.map(function (v, j) { return v * XtY[j]; })); });
  var yh = X.map(function (fila) { return sumar(fila.map(function (v, j) { return v * coef[j]; })); });
  var e = dm.y.map(function (v, i) { return v - yh[i]; });
  var sse = sumar(e.map(function (v) { return v * v; }));
  var my = media(dm.y);
  var sst = sumar(dm.y.map(function (v) { return (v - my) * (v - my); }));
  var gl = n - p, r2 = 1 - sse / sst, r2aj = 1 - (1 - r2) * (n - 1) / gl;
  var cme = sse / gl, F = ((sst - sse) / k) / cme, pF = pValorF(F, k, gl);
  var nombres = ["Intercepto"].concat(colsX.map(function (c) { return c.nombre; }));

  mostrarTituloResultado("Regresión lineal múltiple: " + ny);
  mostrarKPIs([
    { etiqueta: "R²", valor: fmt(r2, 4), icono: "ajuste", nota: porcentajeR2(r2) + " explicado" },
    { etiqueta: "R² ajustado", valor: fmt(r2aj, 4), icono: "ajuste" },
    { etiqueta: "F", valor: fmt(F, 3), icono: "prueba", nota: "p = " + textoP(pF) },
    { etiqueta: "n · k", valor: n + " · " + k, icono: "conteo" }
  ]);
  mostrarSubtitulo("Paso 1: matriz X (con la columna de unos) y vector y");
  tablaCalculo(["Fila", "1"].concat(colsX.map(function (c) { return c.nombre; })).concat([ny]),
    X.map(function (fila, i) { return [String(i + 1)].concat(fila.map(function (v) { return fmt(v, 2); })).concat([fmt(dm.y[i], 2)]); }));
  mostrarSubtitulo("Paso 2: XᵀX y Xᵀy");
  mostrarTabla(["XᵀX"].concat(nombres), XtX.map(function (fila, i) { return [nombres[i]].concat(fila.map(function (v) { return fmt(v, 4); })); }));
  mostrarTabla(["", "Xᵀy"], XtY.map(function (v, i) { return [nombres[i], fmt(v, 4)]; }));
  mostrarSubtitulo("Paso 3: coeficientes b = (XᵀX)⁻¹ Xᵀy y su prueba (H₀: βⱼ = 0)");
  var tc = tCritico(opcionesMenu.nivel, gl);
  mostrarTabla(["Término", "Coeficiente b", "EE(b) = √(CME · cⱼⱼ)", "t = b / EE", "p-valor", "Decisión al " + textoNivel()],
    coef.map(function (b, j) {
      var ee = Math.sqrt(cme * inv[j][j]);
      var t = b / ee;
      var pv = pValorT(t, gl);
      return [nombres[j], fmt(b, 4), fmt(ee, 4), fmt(t, 4), textoP(pv), textoDecision(pv)];
    }));
  var ecuacion = "Ŷ = " + fmt(coef[0], 4);
  for (var c2 = 1; c2 < p; c2++) ecuacion += (coef[c2] < 0 ? " − " : " + ") + fmt(Math.abs(coef[c2]), 4) + " · " + nombres[c2];
  mostrarParrafo(ecuacion + "   (t crítico = " + fmt(tc, 4) + ", gl = " + gl + ")");
  mostrarSubtitulo("Paso 4: estimados y residuos");
  tablaCalculo(["Fila", "y", "ŷ", "e = y − ŷ", "e²"],
    dm.y.map(function (v, i) { return [String(i + 1), fmt(v, 2), fmt(yh[i], 4), fmt(e[i], 4), fmt(e[i] * e[i], 4)]; }),
    ["Σ", fmt(sumar(dm.y), 2), fmt(sumar(yh), 4), fmt(sumar(e), 4), fmt(sse, 4)]);
  mostrarSubtitulo("Paso 5: tabla ANOVA de la regresión");
  mostrarTabla(["Fuente", "SC", "gl", "CM", "F", "p-valor"], [
    ["Regresión", fmt(sst - sse, 4), String(k), fmt((sst - sse) / k, 4), fmt(F, 4), textoP(pF)],
    ["Error", fmt(sse, 4), String(gl), fmt(cme, 4), "", ""],
    ["Total", fmt(sst, 4), String(n - 1), "", "", ""]
  ]);
  mostrarParrafo("R² = 1 − SSE / SST = 1 − " + fmt(sse, 4) + " / " + fmt(sst, 4) + " = " + fmt(r2, 4) + " · R² ajustado = 1 − (1 − R²)(n − 1)/(n − k − 1) = " + fmt(r2aj, 4) +
    " · Durbin-Watson = " + fmt(diagnosticoResiduos(e).dw, 4));
  mostrarDecision(pF, 1 - opcionesMenu.nivel, "El modelo en conjunto sí explica a " + ny + " (prueba F).", "El modelo en conjunto no explica a " + ny + " (prueba F).");
}

function pasosMedia(nombre, x) {
  var n = x.length, m = media(x);
  var dif = x.map(function (v) { return v - m; });
  var ss = sumar(dif.map(function (v) { return v * v; }));
  var s = Math.sqrt(ss / (n - 1));
  return { n: n, m: m, ss: ss, s: s, ee: s / Math.sqrt(n), dif: dif };
}

function calculoICMedia(o) {
  var nombre = nombreValido(o.variable, 0);
  var col = columnaPorNombre(nombre);
  if (!col) { mostrarAdvertencia("No hay variables numéricas."); return; }
  var d = valoresConEtiqueta(col);
  if (d.x.length < 2) { mostrarAdvertencia("Se necesitan al menos 2 datos."); return; }
  var c = pasosMedia(nombre, d.x);
  var gl = c.n - 1, tc = tCritico(opcionesMenu.nivel, gl), E = tc * c.ee;
  mostrarTituloResultado("Intervalo de confianza para la media de " + nombre + " (" + textoNivel() + ")");
  mostrarKPIs([
    { etiqueta: "Media", valor: fmt(c.m, 4), icono: "centro" },
    { etiqueta: "Límite inferior", valor: fmt(c.m - E, 4), icono: "intervalo" },
    { etiqueta: "Límite superior", valor: fmt(c.m + E, 4), icono: "intervalo" }
  ]);
  mostrarSubtitulo("Paso 1: tabla de cálculo");
  tablaCalculo(["Obs.", "xᵢ", "xᵢ − x̄", "(xᵢ − x̄)²"], d.x.map(function (v, i) { return [d.et[i], fmt(v, 2), fmt(c.dif[i], 4), fmt(c.dif[i] * c.dif[i], 4)]; }),
    ["Σ", fmt(sumar(d.x), 2), "", fmt(c.ss, 4)]);
  mostrarSubtitulo("Paso 2: intervalo");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["x̄", "Σx / n = " + fmt(sumar(d.x), 4) + " / " + c.n, fmt(c.m, 4)],
    ["s", "√(Σ(x − x̄)² / (n − 1)) = √(" + fmt(c.ss, 4) + " / " + gl + ")", fmt(c.s, 4)],
    ["Error estándar", "s / √n = " + fmt(c.s, 4) + " / √" + c.n, fmt(c.ee, 4)],
    ["t crítico", "t(α/2 = " + fmt((1 - opcionesMenu.nivel) / 2, 3) + ", gl = " + gl + ")", fmt(tc, 4)],
    ["Margen de error E", "t · s / √n = " + fmt(tc, 4) + " · " + fmt(c.ee, 4), fmt(E, 4)],
    ["Intervalo", "x̄ ± E = " + fmt(c.m, 4) + " ± " + fmt(E, 4), "[" + fmt(c.m - E, 4) + " ; " + fmt(c.m + E, 4) + "]"]
  ]);
  mostrarInterpretacion("Con " + textoNivel() + " de confianza, la media poblacional de " + nombre + " está entre " + fmt(c.m - E, 3) + " y " + fmt(c.m + E, 3) + ".");
}

function calculoTUna(o) {
  var nombre = nombreValido(o.variable, 0);
  var col = columnaPorNombre(nombre);
  if (!col) { mostrarAdvertencia("No hay variables numéricas."); return; }
  var d = valoresConEtiqueta(col);
  if (d.x.length < 2) { mostrarAdvertencia("Se necesitan al menos 2 datos."); return; }
  var c = pasosMedia(nombre, d.x);
  var mu0 = Number(o.mu0) || 0, gl = c.n - 1;
  var t = (c.m - mu0) / c.ee, pv = pValorT(t, gl), tc = tCritico(opcionesMenu.nivel, gl);
  mostrarTituloResultado("Prueba t para una media: " + nombre);
  mostrarParrafo("H₀: μ = " + mu0 + "   ·   H₁: μ ≠ " + mu0 + "   ·   α = " + fmt(1 - opcionesMenu.nivel, 2));
  mostrarKPIs([
    { etiqueta: "t calculado", valor: fmt(t, 4), icono: "prueba" },
    { etiqueta: "t crítico", valor: "± " + fmt(tc, 4), icono: "prueba" },
    { etiqueta: "p-valor", valor: textoP(pv), icono: "prueba" }
  ]);
  mostrarSubtitulo("Paso 1: tabla de cálculo");
  tablaCalculo(["Obs.", "xᵢ", "xᵢ − x̄", "(xᵢ − x̄)²"], d.x.map(function (v, i) { return [d.et[i], fmt(v, 2), fmt(c.dif[i], 4), fmt(c.dif[i] * c.dif[i], 4)]; }),
    ["Σ", fmt(sumar(d.x), 2), "", fmt(c.ss, 4)]);
  mostrarSubtitulo("Paso 2: estadístico t");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["x̄", "Σx / n", fmt(c.m, 4)],
    ["s", "√(Σ(x − x̄)² / (n − 1)) = √(" + fmt(c.ss, 4) + " / " + gl + ")", fmt(c.s, 4)],
    ["t", "(x̄ − μ₀) / (s / √n) = (" + fmt(c.m, 4) + " − " + mu0 + ") / (" + fmt(c.s, 4) + " / √" + c.n + ")", fmt(t, 4)],
    ["gl", "n − 1", String(gl)],
    ["Región de rechazo", "|t| > t(α/2, gl)", "|t| > " + fmt(tc, 4)],
    ["p-valor", "P(|T| > |t|)", textoP(pv)]
  ]);
  mostrarDecision(pv, 1 - opcionesMenu.nivel, "La media de " + nombre + " es diferente de " + mu0 + ".", "No hay evidencia de que la media de " + nombre + " sea diferente de " + mu0 + ".");
}

function calculoTDos(o) {
  var n1 = nombreValido(o.grupo1, 0), n2 = nombreValido(o.grupo2, 1);
  if (n1 === n2) { mostrarAdvertencia("Elegiste la misma variable en los dos grupos. Cambia una en la barra de arriba."); return; }
  var x = valoresNumericosValidos(columnaPorNombre(n1).valores), y = valoresNumericosValidos(columnaPorNombre(n2).valores);
  if (x.length < 2 || y.length < 2) { mostrarAdvertencia("Cada grupo necesita al menos 2 datos."); return; }
  var a = pasosMedia(n1, x), b = pasosMedia(n2, y);
  var v1 = a.s * a.s / a.n, v2 = b.s * b.s / b.n;
  var t = (a.m - b.m) / Math.sqrt(v1 + v2);
  var gl = Math.pow(v1 + v2, 2) / (v1 * v1 / (a.n - 1) + v2 * v2 / (b.n - 1));
  var pv = pValorT(t, gl), tc = tCritico(opcionesMenu.nivel, gl), E = tc * Math.sqrt(v1 + v2);
  mostrarTituloResultado("Prueba t de dos medias (Welch): " + n1 + " y " + n2);
  mostrarParrafo("H₀: μ₁ = μ₂   ·   H₁: μ₁ ≠ μ₂   ·   α = " + fmt(1 - opcionesMenu.nivel, 2));
  mostrarKPIs([
    { etiqueta: "Diferencia", valor: fmt(a.m - b.m, 4), icono: "relacion" },
    { etiqueta: "t", valor: fmt(t, 4), icono: "prueba" },
    { etiqueta: "p-valor", valor: textoP(pv), icono: "prueba" }
  ]);
  mostrarSubtitulo("Paso 1: resumen de cada grupo");
  mostrarTabla(["Grupo", "n", "Σx", "x̄", "Σ(x − x̄)²", "s²", "s² / n"], [
    [n1, String(a.n), fmt(sumar(x), 4), fmt(a.m, 4), fmt(a.ss, 4), fmt(a.s * a.s, 4), fmt(v1, 4)],
    [n2, String(b.n), fmt(sumar(y), 4), fmt(b.m, 4), fmt(b.ss, 4), fmt(b.s * b.s, 4), fmt(v2, 4)]
  ]);
  mostrarSubtitulo("Paso 2: estadístico t y grados de libertad de Welch");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["t", "(x̄₁ − x̄₂) / √(s₁²/n₁ + s₂²/n₂) = (" + fmt(a.m, 4) + " − " + fmt(b.m, 4) + ") / √(" + fmt(v1, 4) + " + " + fmt(v2, 4) + ")", fmt(t, 4)],
    ["gl (Welch)", "(v₁ + v₂)² / (v₁²/(n₁ − 1) + v₂²/(n₂ − 1))", fmt(gl, 2)],
    ["t crítico", "t(α/2, gl)", fmt(tc, 4)],
    ["p-valor", "P(|T| > |t|)", textoP(pv)],
    ["IC de μ₁ − μ₂", "(x̄₁ − x̄₂) ± t crítico · √(v₁ + v₂)", "[" + fmt(a.m - b.m - E, 4) + " ; " + fmt(a.m - b.m + E, 4) + "]"]
  ]);
  mostrarDecision(pv, 1 - opcionesMenu.nivel, "Las medias de " + n1 + " y " + n2 + " son diferentes.", "No hay evidencia de diferencia entre las medias.");
}

function calculoNormalidad(o) {
  var nombre = nombreValido(o.variable, 0);
  var col = columnaPorNombre(nombre);
  if (!col) { mostrarAdvertencia("No hay variables numéricas."); return; }
  var x = valoresNumericosValidos(col.valores);
  var sw = shapiroWilk(x);
  if (!sw) { mostrarAdvertencia("Shapiro-Wilk necesita entre 3 y 5000 datos que no sean todos iguales."); return; }
  var n = sw.n;
  mostrarTituloResultado("Prueba de normalidad de Shapiro-Wilk: " + nombre);
  mostrarParrafo("H₀: los datos vienen de una distribución normal · H₁: no son normales · α = " + fmt(1 - opcionesMenu.nivel, 2));
  mostrarKPIs([
    { etiqueta: "W", valor: fmt(sw.W, 4), icono: "prueba", nota: "1 = perfectamente normal" },
    { etiqueta: "p-valor", valor: textoP(sw.p), icono: "prueba" },
    { etiqueta: "n", valor: String(n), icono: "conteo" }
  ]);
  mostrarSubtitulo("Paso 1: datos ordenados por parejas (el menor con el mayor)");
  var filas = [];
  for (var i = 0; i < Math.floor(n / 2); i++) {
    var ai = sw.a[n - 1 - i], dif = sw.x[n - 1 - i] - sw.x[i];
    filas.push([String(i + 1), fmt(sw.x[i], 3), fmt(sw.x[n - 1 - i], 3), fmt(dif, 4), fmt(ai, 4), fmt(ai * dif, 4)]);
  }
  tablaCalculo(["i", "x₍ᵢ₎", "x₍ₙ₊₁₋ᵢ₎", "diferencia", "aᵢ", "aᵢ · diferencia"], filas, ["Σ", "", "", "", "", fmt(sw.b, 4)]);
  mostrarSubtitulo("Paso 2: estadístico W");
  mostrarTabla(["Medida", "Fórmula con los datos", "Valor"], [
    ["b", "Σ aᵢ · (x₍ₙ₊₁₋ᵢ₎ − x₍ᵢ₎)", fmt(sw.b, 4)],
    ["SS", "Σ(xᵢ − x̄)²", fmt(sw.ss, 4)],
    ["W", "b² / SS = " + fmt(sw.b, 4) + "² / " + fmt(sw.ss, 4), fmt(sw.W, 4)],
    ["p-valor", "aproximación de Royston (1995)", textoP(sw.p)]
  ]);
  mostrarParrafo("Los coeficientes aᵢ salen de los cuantiles de la normal estándar mᵢ = Φ⁻¹((i − 3/8) / (n + 1/4)), ajustados para que Σaᵢ² = 1.");
  mostrarGrafico(dibujarQQ(x, nombre));
  mostrarDecision(sw.p, 1 - opcionesMenu.nivel, "Los datos NO siguen una distribución normal: conviene una prueba no paramétrica.",
    "No hay evidencia contra la normalidad: se pueden usar la prueba t o el ANOVA.");
}

function calculoAnova(o) {
  var cols = columnasNumericas().filter(function (c) { return o.excluidas.indexOf(c.nombre) === -1; });
  if (cols.length < 2) { mostrarAdvertencia("Marca al menos 2 columnas en la barra de arriba (cada una es un grupo)."); return; }
  var grupos = cols.map(function (c) { return valoresNumericosValidos(c.valores); });
  var an = anovaUnFactor(grupos);
  if (!an) { mostrarAdvertencia("Datos insuficientes para el ANOVA."); return; }
  mostrarTituloResultado("ANOVA de un factor: " + cols.map(function (c) { return c.nombre; }).join(", "));
  mostrarParrafo("H₀: todas las medias son iguales · H₁: al menos una es diferente · α = " + fmt(1 - opcionesMenu.nivel, 2));
  mostrarKPIs([
    { etiqueta: "F", valor: fmt(an.F, 4), icono: "prueba" },
    { etiqueta: "p-valor", valor: textoP(an.p), icono: "prueba" },
    { etiqueta: "η²", valor: fmt(an.eta2, 3), icono: "ajuste" }
  ]);
  mostrarSubtitulo("Paso 1: media de cada grupo y media general");
  mostrarTabla(["Grupo", "nᵢ", "Σx", "x̄ᵢ", "(x̄ᵢ − x̄)²", "nᵢ(x̄ᵢ − x̄)²", "Σ(x − x̄ᵢ)²"], cols.map(function (c, i) {
    var g = grupos[i], m = an.medias[i];
    var dentro = sumar(g.map(function (v) { return (v - m) * (v - m); }));
    return [c.nombre, String(g.length), fmt(sumar(g), 4), fmt(m, 4), fmt(Math.pow(m - an.mediaTotal, 2), 4), fmt(g.length * Math.pow(m - an.mediaTotal, 2), 4), fmt(dentro, 4)];
  }).concat([["Total", String(an.N), "", "x̄ = " + fmt(an.mediaTotal, 4), "", fmt(an.scEntre, 4), fmt(an.scDentro, 4)]]));
  mostrarSubtitulo("Paso 2: sumas de cuadrados, cuadrados medios y F");
  mostrarParrafo("SC entre = Σ nᵢ(x̄ᵢ − x̄)² = " + fmt(an.scEntre, 4) + " · SC dentro = ΣΣ(x − x̄ᵢ)² = " + fmt(an.scDentro, 4) +
    " · CM entre = " + fmt(an.scEntre, 4) + " / " + an.glEntre + " = " + fmt(an.cmEntre, 4) + " · CM dentro = " + fmt(an.scDentro, 4) + " / " + an.glDentro + " = " + fmt(an.cmDentro, 4) +
    " · F = " + fmt(an.cmEntre, 4) + " / " + fmt(an.cmDentro, 4) + " = " + fmt(an.F, 4));
  mostrarTablaAnova(an);
  mostrarGrafico(dibujarCajasGrupos(cols.map(function (c, i) { return { nombre: c.nombre, valores: grupos[i] }; }), "Valor", "Grupo"));
  mostrarDecision(an.p, 1 - opcionesMenu.nivel, "Al menos una media es diferente.", "No hay evidencia de diferencia entre las medias.");
}

function calculoChi(o) {
  originalesMenu.chi();
  var nf = nombreGrupoValido(o.filas);
  var nc = o.columnas;
  if (!nc || nc === nf || buscarIndiceColumna(nc) === -1) {
    var cols = columnasDeGrupo();
    nc = null;
    for (var i = 0; i < cols.length; i++) if (cols[i].nombre !== nf) { nc = cols[i].nombre; break; }
  }
  if (!nf || !nc) return;
  var res = chiCuadradoIndependencia(columnaPorNombre(nf).valores, columnaPorNombre(nc).valores);
  if (!res) return;
  mostrarSubtitulo("Contribución de cada celda: (O − E)² / E");
  var filas = [];
  for (var f = 0; f < res.filas.length; f++) {
    filas.push([res.filas[f]].concat(res.observados[f].map(function (ob, c) {
      var e = res.esperados[f][c];
      return fmt(Math.pow(ob - e, 2) / e, 4);
    })));
  }
  var total = ["Σ = χ²"];
  for (var k = 0; k < res.columnas.length; k++) total.push(k === res.columnas.length - 1 ? fmt(res.chi2, 4) : "");
  filas.push(total);
  mostrarTabla([nf + " \\ " + nc].concat(res.columnas), filas);
  mostrarParrafo("V de Cramér = √(χ² / (n · (mín(filas, columnas) − 1))) = √(" + fmt(res.chi2, 4) + " / (" + res.n + " · " + (Math.min(res.filas.length, res.columnas.length) - 1) + ")) = " + fmt(res.v, 4));
}

// ---- Catalogo: cada analisis con sus opciones (lo que se puede cambiar) ----
var ANALISIS = {
  univariado: { titulo: "Descriptiva", opc: function () { return opcionesMenu.univariado; }, controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }], calcular: calculoUnivariado },
  intervalos: {
    titulo: "Frecuencias", opc: function () { return opcionesMenu.intervalos; },
    controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" },
      { tipo: "lista", clave: "modo", etiqueta: "Intervalos", opciones: [["sturges", "Regla de Sturges"], ["numero", "Número elegido"]] },
      { tipo: "numero", clave: "numero", etiqueta: "Cuántos" }],
    calcular: function () { originalesMenu.intervalos(); }
  },
  covcor: {
    titulo: "Correlación", opc: function () { return opcionesMenu.covcor; },
    controles: [{ tipo: "variable", clave: "x", etiqueta: "X", posicion: 0 }, { tipo: "variable", clave: "y", etiqueta: "Y", posicion: 1 },
      { tipo: "lista", clave: "tipo", etiqueta: "Tipo", opciones: [["pearson", "Pearson"], ["spearman", "Pearson y Spearman"]] }],
    calcular: calculoCovCor
  },
  matrizCor: {
    titulo: "Matriz de correlaciones", opc: function () { return opcionesMenu.matrizCor; },
    controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Variables" }, { tipo: "lista", clave: "tipo", etiqueta: "Tipo", opciones: [["pearson", "Pearson"], ["spearman", "Spearman"]] }],
    calcular: function () { originalesMenu.matrizCor(); }
  },
  matrizCov: {
    titulo: "Matriz de covarianzas", opc: function () { return opcionesMenu.matrizCov; },
    controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Variables" }, { tipo: "lista", clave: "tipo", etiqueta: "Tipo", opciones: [["muestral", "Muestral (n − 1)"], ["poblacional", "Poblacional (n)"]] }],
    calcular: function () { originalesMenu.matrizCov(); }
  },
  regSimple: {
    titulo: "Regresión simple", opc: function () { return opcionesMenu.regSimple; },
    controles: [{ tipo: "variable", clave: "x", etiqueta: "X", posicion: 0 }, { tipo: "variable", clave: "y", etiqueta: "Y", posicion: 1 }, { tipo: "nivel" }],
    calcular: calculoRegSimple
  },
  regMultiple: {
    titulo: "Regresión múltiple", opc: function () { return opcionesMenu.regMultiple; },
    controles: [{ tipo: "variable", clave: "y", etiqueta: "Y", posicion: 0 }, { tipo: "variables", clave: "excluidasX", etiqueta: "Variables X", saltar: "y" }, { tipo: "nivel" }],
    calcular: calculoRegMultiple
  },
  icMedia: { titulo: "Intervalo de confianza", opc: function () { return opcionesMenu.ic; }, controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }, { tipo: "nivel" }], calcular: calculoICMedia },
  tUna: {
    titulo: "Prueba t de una media", opc: function () { return opcionesMenu.pruebaT; },
    controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }, { tipo: "numero", clave: "mu0", etiqueta: "μ₀" }, { tipo: "nivel" }],
    calcular: calculoTUna
  },
  tDos: {
    titulo: "Prueba t de dos medias", opc: function () { return opcionesMenu.pruebaT; },
    controles: [{ tipo: "variable", clave: "grupo1", etiqueta: "Grupo 1", posicion: 0 }, { tipo: "variable", clave: "grupo2", etiqueta: "Grupo 2", posicion: 1 }, { tipo: "nivel" }],
    calcular: calculoTDos
  },
  mannWhitney: {
    titulo: "Mann-Whitney", opc: function () { return opcionesMenu.mannWhitney; },
    controles: [{ tipo: "variable", clave: "grupo1", etiqueta: "Grupo 1", posicion: 0 }, { tipo: "variable", clave: "grupo2", etiqueta: "Grupo 2", posicion: 1 }, { tipo: "nivel" }],
    calcular: function () { originalesMenu.mannWhitney(); }
  },
  kruskal: { titulo: "Kruskal-Wallis", opc: function () { return opcionesMenu.kruskal; }, controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Grupos (columnas)" }, { tipo: "nivel" }], calcular: function () { originalesMenu.kruskal(); } },
  bootstrap: {
    titulo: "Bootstrap", opc: function () { return opcionesMenu.bootstrap; },
    controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }, { tipo: "lista", clave: "B", etiqueta: "Muestras", numerico: true, opciones: [[1000, "1000"], [2000, "2000"], [5000, "5000"]] },
      { tipo: "numero", clave: "semilla", etiqueta: "Semilla" }, { tipo: "nivel" }],
    calcular: function () { originalesMenu.bootstrap(); }
  },
  pca: { titulo: "PCA", opc: function () { return opcionesMenu.pca; }, controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Variables" }], calcular: function () { originalesMenu.pca(); } },
  porGrupos: {
    titulo: "Análisis por grupos", opc: function () { return opcionesMenu.porGrupos; },
    controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }, { tipo: "grupo", clave: "grupo", etiqueta: "Agrupar por" }, { tipo: "nivel" }],
    calcular: function () { originalesMenu.porGrupos(); }
  },
  normalidad: { titulo: "Normalidad", opc: function () { return opcionesMenu.normalidad; }, controles: [{ tipo: "variable", clave: "variable", etiqueta: "Variable" }, { tipo: "nivel" }], calcular: calculoNormalidad },
  anova: { titulo: "ANOVA", opc: function () { return opcionesMenu.anova; }, controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Grupos (columnas)" }, { tipo: "nivel" }], calcular: calculoAnova },
  chi: {
    titulo: "Chi-cuadrado", opc: function () { return opcionesMenu.chi; },
    controles: [{ tipo: "grupo", clave: "filas", etiqueta: "Filas" }, { tipo: "grupo", clave: "columnas", etiqueta: "Columnas" }, { tipo: "nivel" }],
    calcular: calculoChi
  },
  histograma: {
    titulo: "Histograma", opc: function () { return opcionesMenu.graficos; },
    controles: [{ tipo: "variable", clave: "histVariable", etiqueta: "Variable" },
      { tipo: "lista", clave: "histModo", etiqueta: "Intervalos", opciones: [["sturges", "Regla de Sturges"], ["numero", "Número elegido"], ["limites", "Límites propios"]] },
      { tipo: "numero", clave: "histNumero", etiqueta: "Cuántos" },
      { tipo: "lista", clave: "histCurva", etiqueta: "Curva normal", booleano: true, opciones: [[false, "No"], [true, "Sí"]] }],
    calcular: function () { originalesMenu.histograma(); }
  },
  barras: {
    titulo: "Diagrama de barras", opc: function () { return opcionesMenu.graficos; },
    controles: [{ tipo: "columna", clave: "barrasVariable", etiqueta: "Variable" },
      { tipo: "lista", clave: "barrasOrden", etiqueta: "Orden", opciones: [["valor", "Por categoría"], ["frecuencia", "De mayor a menor"]] }],
    calcular: function () { originalesMenu.barras(); }
  },
  caja: {
    titulo: "Diagrama de caja", opc: function () { return opcionesMenu.graficos; },
    controles: [{ tipo: "variable", clave: "cajaVariable", etiqueta: "Variable" },
      { tipo: "lista", clave: "cajaPuntos", etiqueta: "Datos", booleano: true, opciones: [[true, "Mostrar puntos"], [false, "Ocultar"]] }],
    calcular: function () { originalesMenu.caja(); }
  },
  dispersion: {
    titulo: "Diagrama de dispersión", opc: function () { return opcionesMenu.graficos; },
    controles: [{ tipo: "incluidas", clave: "dispXs", etiqueta: "Variables X", respaldo: "dispX", saltar: "dispY" },
      { tipo: "variable", clave: "dispY", etiqueta: "Y", posicion: 1 },
      { tipo: "lista", clave: "recta", etiqueta: "Recta", booleano: true, opciones: [[true, "Con recta"], [false, "Sin recta"]] }],
    calcular: function () { originalesMenu.dispersion(); }
  },
  dbscan: {
    titulo: "DBSCAN", opc: function () { return opcionesMenu.dbscan; },
    controles: [{ tipo: "variables", clave: "excluidas", etiqueta: "Variables" }, { tipo: "lista", clave: "estandarizar", etiqueta: "Estandarizar", booleano: true, opciones: [[true, "Sí (Z)"], [false, "No"]] },
      { tipo: "numero", clave: "eps", etiqueta: "eps (vacío = sugerido)", vacio: true }, { tipo: "numero", clave: "minPts", etiqueta: "minPts (vacío = auto)", vacio: true }],
    calcular: function () { originalesMenu.dbscan(); }
  }
};

// ---- Ejecutar y volver a ejecutar ----
function abrirAnalisis(tipo) {
  analisisActivo = { tipo: tipo };
  ejecutarAnalisis(true);
}

function excluidasDe(tipo) {
  if (!observacionesExcluidas[tipo]) observacionesExcluidas[tipo] = [];
  // si se borraron filas, las que ya no existen se olvidan
  observacionesExcluidas[tipo] = observacionesExcluidas[tipo].filter(function (f) { return f < datos.filas; });
  return observacionesExcluidas[tipo];
}

// Mientras se calcula, "datos" es una copia sin las observaciones quitadas (la tabla no cambia)
function conDatosFiltrados(excluidas, funcion) {
  if (excluidas.length === 0) { funcion(); return; }
  var original = datos;
  var copia = {
    columnas: original.columnas.map(function (c) {
      var nueva = {};
      for (var clave in c) nueva[clave] = c[clave];
      nueva.valores = c.valores.filter(function (v, i) { return excluidas.indexOf(i) === -1; });
      return nueva;
    }),
    filas: original.filas - excluidas.length,
    asignaciones: null, seleccion: [], resultados: null
  };
  datos = copia;
  try {
    funcion();
  } finally {
    datos = original;
  }
}

function pestanaActiva() {
  var t = document.querySelector(".dash-res-tab--activo");
  return t ? t.getAttribute("data-tab") : null;
}

function ejecutarAnalisis(cambiarPestana) {
  if (!analisisActivo) return;
  var def = ANALISIS[analisisActivo.tipo];
  if (!def) return;
  var previa = pestanaActiva();
  dibujandoAnalisis = true;
  try {
    conDatosFiltrados(excluidasDe(analisisActivo.tipo), function () {
      limpiarResultados();
      def.calcular(def.opc());
    });
  } catch (e) {
    console.error(e);
    mostrarAdvertencia("No se pudo calcular con estas opciones: " + e.message);
  } finally {
    dibujandoAnalisis = false;
  }
  dibujarBarraAnalisis(def);
  if (cambiarPestana) mostrarSeccion("resultados");
  else if (previa && pestanaActiva() !== previa) cambiarTabResolucion(previa, document.querySelector('[data-tab="' + previa + '"]'));
}

// Cuando cambian los datos (editar una celda, agregar o quitar filas o columnas) el analisis abierto se rehace
var temporizadorAnalisis = null;
function programarRecalculo() {
  if (!analisisActivo) return;
  if (temporizadorAnalisis) clearTimeout(temporizadorAnalisis);
  temporizadorAnalisis = setTimeout(function () { ejecutarAnalisis(false); }, 200);
}

// ---- Barra "Cambiar y recalcular" ----
function htmlControl(def, ctrl, o, i) {
  var html = "<label class='analisis-control'><span>" + escaparHTML(ctrl.etiqueta || "Nivel") + "</span>";
  if (ctrl.tipo === "variable") {
    var elegida = nombreValido(o[ctrl.clave], ctrl.posicion || 0);
    html += "<select onchange='cambiarOpcionAnalisis(" + i + ", this.value)'>";
    columnasNumericas().forEach(function (c) {
      html += "<option" + (c.nombre === elegida ? " selected" : "") + ">" + escaparHTML(c.nombre) + "</option>";
    });
    html += "</select>";
  } else if (ctrl.tipo === "grupo") {
    var cols = columnasDeGrupo();
    var eleg = o[ctrl.clave] && buscarIndiceColumna(o[ctrl.clave]) !== -1 ? o[ctrl.clave] : (cols.length ? cols[ctrl.clave === "columnas" && cols.length > 1 ? 1 : 0].nombre : "");
    html += "<select onchange='cambiarOpcionAnalisis(" + i + ", this.value)'>";
    cols.forEach(function (c) { html += "<option" + (c.nombre === eleg ? " selected" : "") + ">" + escaparHTML(c.nombre) + "</option>"; });
    html += "</select>";
  } else if (ctrl.tipo === "columna") {
    var elegidaCol = buscarIndiceColumna(o[ctrl.clave]) !== -1 ? o[ctrl.clave] : (datos.columnas[0] ? datos.columnas[0].nombre : "");
    html += "<select onchange='cambiarOpcionAnalisis(" + i + ", this.value)'>";
    datos.columnas.forEach(function (c) { html += "<option" + (c.nombre === elegidaCol ? " selected" : "") + ">" + escaparHTML(c.nombre) + "</option>"; });
    html += "</select>";
  } else if (ctrl.tipo === "incluidas") {
    // casillas de las variables que SI entran (como las X del diagrama de dispersion)
    var sinY = nombreValido(o[ctrl.saltar], 1);
    var marcadas = o[ctrl.clave].filter(function (n) { return buscarIndiceColumna(n) !== -1 && n !== sinY; });
    if (marcadas.length === 0) marcadas = [nombreValido(o[ctrl.respaldo], 0)];
    html += "<span class='analisis-casillas'>";
    columnasNumericas().forEach(function (c, j) {
      if (c.nombre === sinY) return;
      html += "<label class='analisis-casilla'><input type='checkbox'" + (marcadas.indexOf(c.nombre) !== -1 ? " checked" : "") +
        " onchange='alternarIncluidaAnalisis(" + i + ", " + j + ", this.checked)'> " + escaparHTML(c.nombre) + "</label>";
    });
    html += "</span>";
  } else if (ctrl.tipo === "nivel") {
    html += "<select onchange='cambiarNivelAnalisis(this.value)'>";
    [0.90, 0.95, 0.99].forEach(function (nv) {
      html += "<option value='" + nv + "'" + (Math.abs(opcionesMenu.nivel - nv) < 1e-9 ? " selected" : "") + ">" + Math.round(nv * 100) + " %</option>";
    });
    html += "</select>";
  } else if (ctrl.tipo === "lista") {
    html += "<select onchange='cambiarOpcionAnalisis(" + i + ", this.value)'>";
    ctrl.opciones.forEach(function (op) {
      html += "<option value='" + op[0] + "'" + (String(o[ctrl.clave]) === String(op[0]) ? " selected" : "") + ">" + escaparHTML(op[1]) + "</option>";
    });
    html += "</select>";
  } else if (ctrl.tipo === "numero") {
    var valor = o[ctrl.clave] === null || o[ctrl.clave] === undefined ? "" : o[ctrl.clave];
    html += "<input type='number' step='any' value='" + escaparHTML(valor) + "' onchange='cambiarOpcionAnalisis(" + i + ", this.value)'>";
  } else if (ctrl.tipo === "variables") {
    var saltar = ctrl.saltar ? nombreValido(o[ctrl.saltar], 0) : null;
    html += "<span class='analisis-casillas'>";
    columnasNumericas().forEach(function (c, j) {
      if (c.nombre === saltar) return;
      html += "<label class='analisis-casilla'><input type='checkbox'" + (o[ctrl.clave].indexOf(c.nombre) === -1 ? " checked" : "") +
        " onchange='alternarVariableAnalisis(" + i + ", " + j + ", this.checked)'> " + escaparHTML(c.nombre) + "</label>";
    });
    html += "</span>";
  }
  return html + "</label>";
}

function dibujarBarraAnalisis(def) {
  var panel = document.getElementById("panel-resultados");
  if (!panel) return;
  var viejo = document.getElementById("analisis-barra");
  if (viejo && viejo.parentNode) viejo.parentNode.removeChild(viejo);
  var o = def.opc();
  var excl = excluidasDe(analisisActivo.tipo);
  var html = "<div class='analisis-barra-fila'><strong class='analisis-barra-titulo'>Cambiar y recalcular</strong>";
  for (var i = 0; i < def.controles.length; i++) html += htmlControl(def, def.controles[i], o, i);
  html += "</div><div class='analisis-barra-fila analisis-barra-datos'>" +
    "<span>Observaciones: usando <strong>" + (datos.filas - excl.length) + "</strong> de " + datos.filas + "</span>" +
    "<button type='button' class='dash-btn-outline' onclick='mostrarListaObservaciones()'>Quitar u ocultar observaciones</button>" +
    (excl.length ? "<button type='button' class='dash-btn-outline' onclick='usarTodasObservaciones()'>Volver a usar todas</button>" : "") +
    "<button type='button' class='dash-btn-outline' onclick='agregarObservacionAnalisis()'>Agregar observación</button>" +
    "<button type='button' class='dash-btn-outline' onclick='calcularNuevaVariable()'>Nueva variable</button>" +
    "<button type='button' class='dash-btn-outline' onclick=\"ejecutarAccionMenu('ir-tabla')\">Editar en la tabla</button>" +
    "</div><div id='analisis-observaciones' class='analisis-observaciones' style='display:none;'></div>";
  var barra = document.createElement("div");
  barra.id = "analisis-barra";
  barra.className = "analisis-barra";
  barra.innerHTML = html;
  panel.insertBefore(barra, panel.firstChild);
}

function cambiarOpcionAnalisis(i, valor) {
  var def = ANALISIS[analisisActivo.tipo];
  var ctrl = def.controles[i];
  var o = def.opc();
  if (ctrl.tipo === "numero") {
    if (valor === "" && ctrl.vacio) o[ctrl.clave] = null;
    else if (valor === "" || isNaN(Number(valor))) return;
    else o[ctrl.clave] = Number(valor);
  } else if (ctrl.booleano) {
    o[ctrl.clave] = valor === "true";
  } else if (ctrl.numerico) {
    o[ctrl.clave] = Number(valor);
  } else {
    o[ctrl.clave] = valor;
  }
  if (ctrl.clave === "numero" && analisisActivo.tipo === "intervalos") o.modo = "numero";
  if (ctrl.clave === "histNumero") o.histModo = "numero";
  if (analisisActivo.tipo === "univariado") o.todas = false;
  guardarOpcionesMenu();
  dibujarSubmenus();
  ejecutarAnalisis(false);
}

function cambiarNivelAnalisis(valor) {
  opcionesMenu.nivel = Number(valor);
  guardarOpcionesMenu();
  dibujarSubmenus();
  ejecutarAnalisis(false);
}

function alternarVariableAnalisis(i, j, usar) {
  var def = ANALISIS[analisisActivo.tipo];
  var lista = def.opc()[def.controles[i].clave];
  var nombre = columnasNumericas()[j].nombre;
  var pos = lista.indexOf(nombre);
  if (usar && pos !== -1) lista.splice(pos, 1);
  if (!usar && pos === -1) lista.push(nombre);
  guardarOpcionesMenu();
  dibujarSubmenus();
  ejecutarAnalisis(false);
}

// Variables que SI entran (al menos una queda marcada)
function alternarIncluidaAnalisis(i, j, usar) {
  var def = ANALISIS[analisisActivo.tipo];
  var ctrl = def.controles[i];
  var o = def.opc();
  var nombre = columnasNumericas()[j].nombre;
  var sinY = nombreValido(o[ctrl.saltar], 1);
  var lista = o[ctrl.clave].filter(function (n) { return buscarIndiceColumna(n) !== -1 && n !== sinY; });
  if (lista.length === 0) lista = [nombreValido(o[ctrl.respaldo], 0)];
  var pos = lista.indexOf(nombre);
  if (usar && pos === -1) lista.push(nombre);
  if (!usar && pos !== -1) {
    if (lista.length === 1) { avisarGraficos("Tiene que quedar al menos una variable X."); ejecutarAnalisis(false); return; }
    lista.splice(pos, 1);
  }
  o[ctrl.clave] = lista;
  if (ctrl.respaldo) o[ctrl.respaldo] = lista[0];
  guardarOpcionesMenu();
  dibujarSubmenus();
  ejecutarAnalisis(false);
}

// ---- Quitar u ocultar observaciones ----
function mostrarListaObservaciones() {
  var caja = document.getElementById("analisis-observaciones");
  if (!caja) return;
  if (caja.style.display === "block") { caja.style.display = "none"; return; }
  var excl = excluidasDe(analisisActivo.tipo);
  var colNombres = columnaDeNombres();
  var html = "<p class='analisis-ayuda'>Desmarca las observaciones que no quieres en el cálculo. No se borran de la tabla: solo no se usan en este análisis.</p><div class='analisis-obs-lista'>";
  for (var f = 0; f < datos.filas; f++) {
    html += "<label class='analisis-casilla'><input type='checkbox'" + (excl.indexOf(f) === -1 ? " checked" : "") +
      " onchange='alternarObservacion(" + f + ", this.checked)'> " + (f + 1) + " · " + escaparHTML(etiquetaFila(f, colNombres)) + "</label>";
  }
  caja.innerHTML = html + "</div>";
  caja.style.display = "block";
}

function alternarObservacion(f, usar) {
  var excl = excluidasDe(analisisActivo.tipo);
  var pos = excl.indexOf(f);
  if (usar && pos !== -1) excl.splice(pos, 1);
  if (!usar && pos === -1) excl.push(f);
  ejecutarAnalisis(false);
  mostrarListaObservaciones(); // la lista sigue abierta despues de recalcular
}

function usarTodasObservaciones() {
  observacionesExcluidas[analisisActivo.tipo] = [];
  ejecutarAnalisis(false);
}

// ---- Agregar una observacion (fila) desde el analisis ----
// Una observacion es una fila entera: se piden TODAS las variables y ninguna puede quedar vacia,
// si no esa variable tendria un dato menos que las otras y los calculos ya no usarian las mismas filas
function agregarObservacionAnalisis() {
  var cols = datos.columnas;
  pedirDatos("Agregar observación (fila " + (datos.filas + 1) + ")", cols.map(function (c) {
    return { etiqueta: c.nombre, valor: "", tipo: c.tipo === "numerica" ? "number" : "text" };
  }), function (v) {
    for (var k = 0; k < cols.length; k++) {
      var texto = String(v[k] === undefined ? "" : v[k]).trim();
      if (texto === "") return "Falta el valor de «" + cols[k].nombre + "». La observación debe tener un valor en todas las variables.";
      if (cols[k].tipo === "numerica" && isNaN(Number(texto))) return "«" + cols[k].nombre + "» es numérica: escribe un número.";
    }
    guardarCopiaDatos();
    for (var c = 0; c < cols.length; c++) {
      var t = String(v[c]).trim();
      datos.columnas[c].valores.push(cols[c].tipo === "numerica" ? Number(t) : t);
    }
    datos.filas++;
    registrarCambio("Se agregó la observación " + datos.filas + " desde el análisis");
    dibujarTabla();
    notificarCambioDatos();
  });
}

// ---- Conexion con el resto de la app ----
// limpiarResultados lo llaman otros reportes: si no es este analisis, el analisis vivo se cierra
var limpiarResultadosOriginal = limpiarResultados;
limpiarResultados = function () {
  if (!dibujandoAnalisis) analisisActivo = null;
  limpiarResultadosOriginal();
};

// cada cambio en los datos rehace el analisis abierto
var notificarCambioDatosOriginal = notificarCambioDatos;
notificarCambioDatos = function () {
  notificarCambioDatosOriginal();
  programarRecalculo();
};

// Las opciones del menu Analizar ahora abren el analisis vivo (se guardan las de antes para reusarlas)
(function () {
  var claves = ["univariado", "intervalos", "covcor", "matrizCor", "matrizCov", "regSimple", "regMultiple", "icMedia", "tUna", "tDos",
    "mannWhitney", "kruskal", "bootstrap", "pca", "histograma", "barras", "caja", "dispersion"];
  claves.forEach(function (clave) {
    originalesMenu[clave] = accionesMenu[clave];
    accionesMenu[clave] = function () {
      if (clave === "univariado" && opcionesMenu.univariado.todas) { originalesMenu.univariado(); return; }
      abrirAnalisis(clave);
    };
  });
  ["porGrupos", "normalidad", "anova", "chi", "dbscan"].forEach(function (clave) {
    originalesMenu[clave] = accionesExtra[clave];
    accionesExtra[clave] = function () { abrirAnalisis(clave); };
  });
})();
