// Evaluacion de la calidad del agrupamiento (Semana 15)
// Silhouette (esta en distancias.js), Davies-Bouldin y Calinski-Harabasz
// Davies-Bouldin: menor es mejor · Calinski-Harabasz: mayor es mejor

// Promedio de cada variable en cada grupo
function centroidesDeGrupos(matriz, asignaciones, k) {
  var d = matriz[0].length;
  var sumas = [];
  var cuentas = [];
  for (var c = 0; c < k; c++) {
    var fila = [];
    for (var j = 0; j < d; j++) fila.push(0);
    sumas.push(fila);
    cuentas.push(0);
  }
  for (var i = 0; i < matriz.length; i++) {
    var g = asignaciones[i];
    cuentas[g]++;
    for (var j2 = 0; j2 < d; j2++) sumas[g][j2] += matriz[i][j2];
  }
  var centroides = [];
  for (var c2 = 0; c2 < k; c2++) {
    var cen = [];
    for (var j3 = 0; j3 < d; j3++) cen.push(cuentas[c2] > 0 ? sumas[c2][j3] / cuentas[c2] : 0);
    centroides.push(cen);
  }
  return { centroides: centroides, tamanos: cuentas };
}

// Davies-Bouldin
// Sᵢ = distancia promedio de los puntos del grupo i a su centroide
// Mᵢⱼ = distancia entre los centroides i y j
// Rᵢⱼ = (Sᵢ + Sⱼ) / Mᵢⱼ   →   DB = promedio de los Rᵢⱼ maximos de cada grupo
function indiceDaviesBouldin(matriz, asignaciones, k) {
  if (k < 2) return null;
  var info = centroidesDeGrupos(matriz, asignaciones, k);
  var cen = info.centroides;

  var S = [];
  for (var c = 0; c < k; c++) {
    var suma = 0;
    for (var i = 0; i < matriz.length; i++) {
      if (asignaciones[i] === c) suma += distanciaEuclidiana(matriz[i], cen[c]);
    }
    S.push(info.tamanos[c] > 0 ? suma / info.tamanos[c] : 0);
  }

  var maximos = [];
  var total = 0;
  for (var a = 0; a < k; a++) {
    var mayor = 0;
    var con = null;
    for (var b = 0; b < k; b++) {
      if (a === b) continue;
      var M = distanciaEuclidiana(cen[a], cen[b]);
      var R = M > 0 ? (S[a] + S[b]) / M : 0;
      if (con === null || R > mayor) { mayor = R; con = b; }
    }
    maximos.push({ grupo: a, con: con, R: mayor });
    total += mayor;
  }
  return { valor: total / k, S: S, centroides: cen, maximos: maximos };
}

// Calinski-Harabasz
// B = Σ nᵢ · ||cᵢ - c||²  (separacion entre grupos)
// W = Σ ||x - cᵢ||²       (dispersion dentro de los grupos)
// CH = [B / (K - 1)] / [W / (n - K)]
function indiceCalinskiHarabasz(matriz, asignaciones, k) {
  var n = matriz.length;
  if (k < 2 || n <= k) return null;
  var info = centroidesDeGrupos(matriz, asignaciones, k);
  var todos = [];
  for (var i = 0; i < n; i++) todos.push(i);
  var centroGeneral = centroideDeIndices(matriz, todos);

  var B = 0;
  for (var c = 0; c < k; c++) {
    var d2 = Math.pow(distanciaEuclidiana(info.centroides[c], centroGeneral), 2);
    B += info.tamanos[c] * d2;
  }
  var W = 0;
  for (var i2 = 0; i2 < n; i2++) {
    W += Math.pow(distanciaEuclidiana(matriz[i2], info.centroides[asignaciones[i2]]), 2);
  }
  var valor = W > 0 ? (B / (k - 1)) / (W / (n - k)) : null;
  return { valor: valor, B: B, W: W, centroGeneral: centroGeneral, tamanos: info.tamanos };
}
