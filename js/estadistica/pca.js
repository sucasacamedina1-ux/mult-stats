// Analisis de componentes principales (PCA)
// 1) se estandarizan las variables (media 0, desviacion 1)
// 2) se arma la matriz de correlaciones R
// 3) se sacan los autovalores y autovectores de R con el metodo de Jacobi
// 4) cada autovalor dice cuanta varianza explica su componente

// Metodo de Jacobi para una matriz simetrica: va anulando el elemento mas grande
// fuera de la diagonal con rotaciones, hasta que la matriz queda casi diagonal.
// Al final la diagonal son los autovalores y las columnas de V los autovectores.
function jacobiAutovalores(matriz) {
  var p = matriz.length;
  var A = [];
  var V = [];
  for (var i = 0; i < p; i++) {
    A.push(matriz[i].slice());
    V.push([]);
    for (var j = 0; j < p; j++) V[i].push(i === j ? 1 : 0);
  }

  var rotaciones = 0;
  for (var it = 0; it < 100 * p * p; it++) {
    // elemento mas grande fuera de la diagonal
    var fila = 0;
    var col = 1;
    var mayor = 0;
    for (var a = 0; a < p; a++) {
      for (var b = a + 1; b < p; b++) {
        if (Math.abs(A[a][b]) > mayor) {
          mayor = Math.abs(A[a][b]);
          fila = a;
          col = b;
        }
      }
    }
    if (mayor < 1e-10) break;

    // angulo de la rotacion
    var app = A[fila][fila];
    var aqq = A[col][col];
    var apq = A[fila][col];
    var tau = (aqq - app) / (2 * apq);
    var t = (tau >= 0 ? 1 : -1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    var c = 1 / Math.sqrt(1 + t * t);
    var s = t * c;

    for (var k = 0; k < p; k++) {
      if (k === fila || k === col) continue;
      var akp = A[k][fila];
      var akq = A[k][col];
      A[k][fila] = A[fila][k] = c * akp - s * akq;
      A[k][col] = A[col][k] = s * akp + c * akq;
    }
    A[fila][fila] = app - t * apq;
    A[col][col] = aqq + t * apq;
    A[fila][col] = A[col][fila] = 0;

    for (var k2 = 0; k2 < p; k2++) {
      var vkp = V[k2][fila];
      var vkq = V[k2][col];
      V[k2][fila] = c * vkp - s * vkq;
      V[k2][col] = s * vkp + c * vkq;
    }
    rotaciones++;
  }

  // se ordenan de mayor a menor autovalor
  var orden = [];
  for (var o = 0; o < p; o++) orden.push(o);
  orden.sort(function (x, y) { return A[y][y] - A[x][x]; });

  var valores = [];
  var vectores = []; // vectores[k] = autovector del componente k
  for (var m = 0; m < p; m++) {
    valores.push(A[orden[m]][orden[m]]);
    var v = [];
    for (var r = 0; r < p; r++) v.push(V[r][orden[m]]);
    // signo: que el coeficiente mas grande sea positivo (para que no cambie entre ejecuciones)
    var mayorAbs = 0;
    for (var r2 = 1; r2 < p; r2++) if (Math.abs(v[r2]) > Math.abs(v[mayorAbs])) mayorAbs = r2;
    if (v[mayorAbs] < 0) v = v.map(function (x) { return -x; });
    vectores.push(v);
  }
  return { valores: valores, vectores: vectores, rotaciones: rotaciones };
}

// matriz = filas completas (n x p)
function calcularPCA(matriz) {
  var n = matriz.length;
  if (n < 2 || !matriz[0] || matriz[0].length < 1) return null;
  var p = matriz[0].length;

  // 1) estandarizar
  var medias = [];
  var desviaciones = [];
  for (var j = 0; j < p; j++) {
    var col = [];
    for (var i = 0; i < n; i++) col.push(matriz[i][j]);
    medias.push(media(col));
    var s = desviacionMuestral(col);
    desviaciones.push(s > 0 ? s : 1);
  }
  var Z = [];
  for (var i2 = 0; i2 < n; i2++) {
    var fila = [];
    for (var j2 = 0; j2 < p; j2++) fila.push((matriz[i2][j2] - medias[j2]) / desviaciones[j2]);
    Z.push(fila);
  }

  // 2) matriz de correlaciones R = Zᵀ Z / (n - 1)
  var R = [];
  for (var a = 0; a < p; a++) {
    R.push([]);
    for (var b = 0; b < p; b++) {
      var suma = 0;
      for (var i3 = 0; i3 < n; i3++) suma += Z[i3][a] * Z[i3][b];
      R[a].push(suma / (n - 1));
    }
  }

  // 3) autovalores y autovectores
  var eig = jacobiAutovalores(R);
  var total = 0;
  for (var t = 0; t < p; t++) total += eig.valores[t];

  // 4) varianza explicada, cargas y puntuaciones
  var explicada = [];
  var acumulada = [];
  var acum = 0;
  for (var k = 0; k < p; k++) {
    var porc = total > 0 ? eig.valores[k] / total * 100 : 0;
    acum += porc;
    explicada.push(porc);
    acumulada.push(acum);
  }
  // carga = correlacion entre la variable y el componente = coeficiente · √λ
  var cargas = [];
  for (var k2 = 0; k2 < p; k2++) {
    var raiz = Math.sqrt(Math.max(eig.valores[k2], 0));
    cargas.push(eig.vectores[k2].map(function (x) { return x * raiz; }));
  }
  // puntuacion de cada observacion en cada componente = Z · autovector
  var puntuaciones = [];
  for (var i4 = 0; i4 < n; i4++) {
    var pf = [];
    for (var k3 = 0; k3 < p; k3++) {
      var sum = 0;
      for (var j3 = 0; j3 < p; j3++) sum += Z[i4][j3] * eig.vectores[k3][j3];
      pf.push(sum);
    }
    puntuaciones.push(pf);
  }
  // criterio de Kaiser: se quedan los componentes con autovalor mayor que 1
  var kaiser = 0;
  for (var k4 = 0; k4 < p; k4++) if (eig.valores[k4] > 1) kaiser++;

  return {
    n: n, p: p, medias: medias, desviaciones: desviaciones, R: R,
    valores: eig.valores, vectores: eig.vectores, rotaciones: eig.rotaciones,
    explicada: explicada, acumulada: acumulada, cargas: cargas, puntuaciones: puntuaciones,
    kaiser: kaiser
  };
}

// Muestra el PCA paso a paso en el reporte
function mostrarPCA(nombres, etiquetas, res) {
  limpiarResultados();
  mostrarTituloResultado("Análisis de componentes principales (PCA)");
  mostrarParrafo("Variables: " + nombres.join(", ") + " · " + res.n + " observaciones completas.");
  mostrarKPIs([
    { etiqueta: "Componentes", valor: String(res.p), icono: "grupos" },
    { etiqueta: "CP1 explica", valor: formatearNumero(res.explicada[0], 1) + " %", icono: "ajuste" },
    { etiqueta: "Kaiser (λ > 1)", valor: String(res.kaiser), icono: "conteo", nota: "componentes a conservar" }
  ]);

  mostrarSubtitulo("Paso 1: estandarizar (zᵢⱼ = (xᵢⱼ − x̄ⱼ) / sⱼ)");
  var filasEst = [];
  for (var j = 0; j < res.p; j++) filasEst.push([nombres[j], formatearNumero(res.medias[j]), formatearNumero(res.desviaciones[j])]);
  mostrarTabla(["Variable", "Media", "Desviación"], filasEst);

  mostrarSubtitulo("Paso 2: matriz de correlaciones R = Zᵀ Z / (n − 1)");
  var filasR = [];
  for (var a = 0; a < res.p; a++) {
    var fila = [nombres[a]];
    for (var b = 0; b < res.p; b++) fila.push(formatearNumero(res.R[a][b]));
    filasR.push(fila);
  }
  mostrarTabla([""].concat(nombres), filasR);

  mostrarSubtitulo("Paso 3: autovalores (λ) y varianza explicada");
  mostrarParrafo("Se resolvió R · v = λ · v con el método de Jacobi (" + res.rotaciones + " rotaciones). La suma de los autovalores es igual al número de variables (" + res.p + ").");
  var filasL = [];
  for (var k = 0; k < res.p; k++) {
    filasL.push(["CP" + (k + 1), formatearNumero(res.valores[k]), formatearNumero(res.explicada[k], 2) + " %", formatearNumero(res.acumulada[k], 2) + " %", res.valores[k] > 1 ? "Sí" : "No"]);
  }
  mostrarTabla(["Componente", "Autovalor λ", "% de varianza", "% acumulado", "¿λ > 1? (Kaiser)"], filasL);

  mostrarSubtitulo("Paso 4: cargas (correlación de cada variable con cada componente = vⱼ · √λ)");
  var encabezados = ["Variable"];
  for (var k2 = 0; k2 < res.p; k2++) encabezados.push("CP" + (k2 + 1));
  var filasC = [];
  for (var j2 = 0; j2 < res.p; j2++) {
    var fc = [nombres[j2]];
    for (var k3 = 0; k3 < res.p; k3++) fc.push(formatearNumero(res.cargas[k3][j2]));
    filasC.push(fc);
  }
  mostrarTabla(encabezados, filasC);

  mostrarSubtitulo("Paso 5: puntuaciones de cada observación (Z · v)");
  var filasP = [];
  for (var i = 0; i < res.n && i < 30; i++) {
    var fp = [etiquetas[i]];
    for (var k4 = 0; k4 < res.p; k4++) fp.push(formatearNumero(res.puntuaciones[i][k4]));
    filasP.push(fp);
  }
  mostrarTabla(["Observación"].concat(encabezados.slice(1)), filasP);
  if (res.n > 30) mostrarParrafo("... y " + (res.n - 30) + " observaciones más.");

  mostrarInterpretacion("El primer componente resume el " + formatearNumero(res.explicada[0], 1) + " % de la información" +
    (res.p > 1 ? " y los dos primeros juntos el " + formatearNumero(res.acumulada[1], 1) + " %" : "") +
    ". Según el criterio de Kaiser conviene conservar " + res.kaiser + (res.kaiser === 1 ? " componente." : " componentes."));

  // graficos: sedimentacion (autovalores) y biplot
  if (typeof dibujarLineaPuntos === "function") {
    mostrarSubtitulo("Gráfico de sedimentación");
    var numeros = res.valores.map(function (v, i) { return i + 1; });
    mostrarGrafico(dibujarLineaPuntos(numeros, res.valores, "Gráfico de sedimentación (autovalores)", "Componente", "Autovalor λ",
      { lineaH: 1, textoLineaH: "λ = 1 (Kaiser)" }));
    mostrarParrafo("Se conservan los componentes que están sobre la línea λ = 1, o hasta donde la curva se aplana.");
  }
  if (res.p >= 2 && typeof dibujarBiplot === "function") {
    mostrarSubtitulo("Biplot (CP1 y CP2)");
    var cargasVar = [];
    for (var v = 0; v < res.p; v++) cargasVar.push([res.cargas[0][v], res.cargas[1][v]]);
    mostrarGrafico(dibujarBiplot(res.puntuaciones, cargasVar, nombres, etiquetas, res.explicada));
    mostrarParrafo("Cada punto es una observación. Cada flecha es una variable: apunta hacia donde crece; flechas en la misma dirección " +
      "son variables correlacionadas y flechas largas están bien representadas por los dos componentes.");
  }
}
