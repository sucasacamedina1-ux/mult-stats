// Comparar los clusters con grupos reales (tabla de confusion, pureza, Rand y Rand ajustado)
// y perfil de cada cluster (media de cada variable y ANOVA para ver que variables los separan)

function combinaciones2(n) {
  return n * (n - 1) / 2;
}

// asignaciones: numero de cluster de cada fila · reales: etiqueta real de cada fila (mismo orden)
function compararConReales(asignaciones, reales) {
  var clusters = [];
  var clases = [];
  var pares = [];
  for (var i = 0; i < asignaciones.length; i++) {
    if (asignaciones[i] === undefined || asignaciones[i] === null || esValorPerdido(reales[i])) continue;
    var c = asignaciones[i];
    var r = String(reales[i]).trim();
    if (clusters.indexOf(c) === -1) clusters.push(c);
    if (clases.indexOf(r) === -1) clases.push(r);
    pares.push([c, r]);
  }
  clusters.sort(function (a, b) { return a - b; });
  clases.sort(function (a, b) { return a.localeCompare(b, "es"); });
  var n = pares.length;
  if (n < 2) return null;

  var tabla = [];
  for (var f = 0; f < clusters.length; f++) {
    tabla.push([]);
    for (var g = 0; g < clases.length; g++) tabla[f].push(0);
  }
  for (var p = 0; p < n; p++) tabla[clusters.indexOf(pares[p][0])][clases.indexOf(pares[p][1])]++;

  // pureza: cada cluster se queda con su clase mas comun
  var aciertos = 0;
  var mayoritaria = [];
  for (var f2 = 0; f2 < clusters.length; f2++) {
    var max = 0, cual = 0;
    for (var g2 = 0; g2 < clases.length; g2++) if (tabla[f2][g2] > max) { max = tabla[f2][g2]; cual = g2; }
    aciertos += max;
    mayoritaria.push(clases[cual]);
  }

  // Rand y Rand ajustado (Hubert y Arabie)
  var sumaCeldas = 0;
  var sumaFilas = 0;
  var sumaCols = 0;
  for (var a = 0; a < clusters.length; a++) {
    var totalFila = 0;
    for (var b = 0; b < clases.length; b++) {
      sumaCeldas += combinaciones2(tabla[a][b]);
      totalFila += tabla[a][b];
    }
    sumaFilas += combinaciones2(totalFila);
  }
  for (var b2 = 0; b2 < clases.length; b2++) {
    var totalCol = 0;
    for (var a2 = 0; a2 < clusters.length; a2++) totalCol += tabla[a2][b2];
    sumaCols += combinaciones2(totalCol);
  }
  var totalPares = combinaciones2(n);
  var rand = (totalPares + 2 * sumaCeldas - sumaFilas - sumaCols) / totalPares;
  var esperado = sumaFilas * sumaCols / totalPares;
  var maximo = (sumaFilas + sumaCols) / 2;
  var ari = maximo === esperado ? 1 : (sumaCeldas - esperado) / (maximo - esperado);

  return { clusters: clusters, clases: clases, tabla: tabla, n: n, pureza: aciertos / n, mayoritaria: mayoritaria, rand: rand, ari: ari };
}

// matrizOriginal: filas con los valores de cada variable (en sus unidades) · asignaciones · nombres de las variables
function perfilClusters(matrizOriginal, asignaciones, nombres) {
  var k = 0;
  for (var i = 0; i < asignaciones.length; i++) if (asignaciones[i] + 1 > k) k = asignaciones[i] + 1;
  var variables = [];
  for (var v = 0; v < nombres.length; v++) {
    var grupos = [];
    var todos = [];
    for (var g = 0; g < k; g++) grupos.push([]);
    for (var f = 0; f < matrizOriginal.length; f++) {
      if (asignaciones[f] < 0) continue; // el ruido de DBSCAN no cuenta
      grupos[asignaciones[f]].push(matrizOriginal[f][v]);
      todos.push(matrizOriginal[f][v]);
    }
    var an = anovaUnFactor(grupos);
    variables.push({
      nombre: nombres[v],
      medias: grupos.map(function (gr) { return gr.length ? media(gr) : null; }),
      mediaGeneral: media(todos),
      desviacionGeneral: desviacionMuestral(todos),
      F: an ? an.F : null, p: an ? an.p : null, eta2: an ? an.eta2 : null
    });
  }
  var tamanos = [];
  for (var g2 = 0; g2 < k; g2++) tamanos.push(asignaciones.filter(function (a) { return a === g2; }).length);
  return { k: k, tamanos: tamanos, variables: variables };
}
