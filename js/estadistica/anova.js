// ANOVA de un factor y prueba chi-cuadrado de independencia

// p-valor de la F de Fisher: P(F > f) con gl1 y gl2 grados de libertad
// (con la beta incompleta: P(F > f) = I_x(gl2/2, gl1/2), x = gl2 / (gl2 + gl1·f))
function pValorF(f, gl1, gl2) {
  if (f <= 0) return 1;
  return betaIncompletaRegularizada(gl2 / (gl2 + gl1 * f), gl2 / 2, gl1 / 2);
}

// grupos: lista de listas de numeros. Devuelve la tabla del ANOVA o null
function anovaUnFactor(grupos) {
  var validos = grupos.filter(function (g) { return g.length > 0; });
  var k = validos.length;
  if (k < 2) return null;
  var N = 0;
  var sumaTotal = 0;
  for (var i = 0; i < k; i++) {
    N += validos[i].length;
    for (var j = 0; j < validos[i].length; j++) sumaTotal += validos[i][j];
  }
  if (N <= k) return null;
  var mediaTotal = sumaTotal / N;

  var scEntre = 0;   // SC entre grupos: Σ nᵢ (x̄ᵢ − x̄)²
  var scDentro = 0;  // SC dentro de grupos: Σ Σ (xᵢⱼ − x̄ᵢ)²
  var medias = [];
  for (var g = 0; g < k; g++) {
    var mg = media(validos[g]);
    medias.push(mg);
    scEntre += validos[g].length * Math.pow(mg - mediaTotal, 2);
    for (var h = 0; h < validos[g].length; h++) scDentro += Math.pow(validos[g][h] - mg, 2);
  }
  var glEntre = k - 1;
  var glDentro = N - k;
  var cmEntre = scEntre / glEntre;
  var cmDentro = scDentro / glDentro;
  var F = cmDentro === 0 ? null : cmEntre / cmDentro;
  return {
    k: k, N: N, medias: medias, tamanos: validos.map(function (v) { return v.length; }), mediaTotal: mediaTotal,
    scEntre: scEntre, scDentro: scDentro, scTotal: scEntre + scDentro,
    glEntre: glEntre, glDentro: glDentro, cmEntre: cmEntre, cmDentro: cmDentro,
    F: F, p: F === null ? null : pValorF(F, glEntre, glDentro),
    eta2: (scEntre + scDentro) === 0 ? null : scEntre / (scEntre + scDentro) // proporcion explicada por los grupos
  };
}

// Tabla de contingencia de dos columnas cualitativas y prueba chi-cuadrado
function chiCuadradoIndependencia(valoresA, valoresB) {
  var filasNombres = [];
  var colsNombres = [];
  var pares = [];
  for (var i = 0; i < valoresA.length; i++) {
    var a = valoresA[i];
    var b = valoresB[i];
    if (esValorPerdido(a) || esValorPerdido(b)) continue;
    a = String(a).trim();
    b = String(b).trim();
    if (filasNombres.indexOf(a) === -1) filasNombres.push(a);
    if (colsNombres.indexOf(b) === -1) colsNombres.push(b);
    pares.push([a, b]);
  }
  var ordenar = function (x, y) { return String(x).localeCompare(String(y), "es", { numeric: true }); };
  filasNombres.sort(ordenar);
  colsNombres.sort(ordenar);
  var r = filasNombres.length;
  var c = colsNombres.length;
  if (r < 2 || c < 2) return null;

  var observados = [];
  for (var f = 0; f < r; f++) {
    observados.push([]);
    for (var g = 0; g < c; g++) observados[f].push(0);
  }
  for (var p = 0; p < pares.length; p++) {
    observados[filasNombres.indexOf(pares[p][0])][colsNombres.indexOf(pares[p][1])]++;
  }
  var n = pares.length;
  var totalFila = observados.map(function (fila) { return fila.reduce(function (s, v) { return s + v; }, 0); });
  var totalCol = [];
  for (var cc = 0; cc < c; cc++) {
    var t = 0;
    for (var ff = 0; ff < r; ff++) t += observados[ff][cc];
    totalCol.push(t);
  }

  var esperados = [];
  var chi2 = 0;
  var esperadosMenores5 = 0;
  for (var i2 = 0; i2 < r; i2++) {
    esperados.push([]);
    for (var j2 = 0; j2 < c; j2++) {
      var e = totalFila[i2] * totalCol[j2] / n; // E = total fila · total columna / n
      esperados[i2].push(e);
      if (e < 5) esperadosMenores5++;
      chi2 += Math.pow(observados[i2][j2] - e, 2) / e;
    }
  }
  var gl = (r - 1) * (c - 1);
  return {
    filas: filasNombres, columnas: colsNombres, observados: observados, esperados: esperados,
    totalFila: totalFila, totalCol: totalCol, n: n, chi2: chi2, gl: gl, p: chiCuadradoCola(chi2, gl),
    v: Math.sqrt(chi2 / (n * (Math.min(r, c) - 1))), // V de Cramer: 0 = nada, 1 = asociacion total
    porcentajeEsperadosMenores5: 100 * esperadosMenores5 / (r * c)
  };
}
