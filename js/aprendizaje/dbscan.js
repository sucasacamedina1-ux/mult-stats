// DBSCAN: agrupamiento por densidad (no necesita K)
// eps = radio del vecindario · minPts = vecinos (contando al mismo punto) para ser punto nucleo
//   - punto nucleo: tiene al menos minPts puntos a distancia ≤ eps
//   - punto frontera: no es nucleo, pero esta cerca de un nucleo
//   - ruido: ni nucleo ni frontera (asignacion -1)

function ejecutarDBSCAN(matriz, eps, minPts, tipoDistancia, q) {
  var n = matriz.length;
  if (n === 0 || !(eps > 0) || !(minPts >= 1)) return null;
  var D = matrizDistancias(matriz, tipoDistancia || "euclidiana", q || 2);

  // vecinos de cada punto
  var vecinos = [];
  for (var i = 0; i < n; i++) {
    var lista = [];
    for (var j = 0; j < n; j++) if (D[i][j] <= eps) lista.push(j);
    vecinos.push(lista);
  }
  var esNucleo = vecinos.map(function (v) { return v.length >= minPts; });

  var asignaciones = [];
  for (var a = 0; a < n; a++) asignaciones.push(-2); // -2 = sin visitar
  var grupo = 0;
  for (var p = 0; p < n; p++) {
    if (asignaciones[p] !== -2) continue;
    if (!esNucleo[p]) { asignaciones[p] = -1; continue; } // ruido (por ahora)
    // nuevo grupo: se expande desde p por todos los nucleos alcanzables
    asignaciones[p] = grupo;
    var cola = vecinos[p].slice();
    while (cola.length > 0) {
      var x = cola.shift();
      if (asignaciones[x] === -1) asignaciones[x] = grupo; // el ruido pasa a ser frontera
      if (asignaciones[x] !== -2) continue;
      asignaciones[x] = grupo;
      if (esNucleo[x]) cola = cola.concat(vecinos[x]);
    }
    grupo++;
  }

  var tamanos = [];
  for (var g = 0; g < grupo; g++) tamanos.push(0);
  var ruido = 0;
  for (var r = 0; r < n; r++) {
    if (asignaciones[r] === -1) ruido++;
    else tamanos[asignaciones[r]]++;
  }
  return {
    asignaciones: asignaciones, k: grupo, tamanos: tamanos, ruido: ruido,
    nucleos: esNucleo.filter(function (v) { return v; }).length, esNucleo: esNucleo,
    eps: eps, minPts: minPts, n: n, D: D
  };
}

// Distancia de cada punto a su vecino numero k (ordenadas): el "codo" de esta curva sugiere eps
function distanciasK(matriz, k, tipoDistancia, q) {
  var D = matrizDistancias(matriz, tipoDistancia || "euclidiana", q || 2);
  var lista = [];
  for (var i = 0; i < D.length; i++) {
    var fila = D[i].slice().sort(function (a, b) { return a - b; });
    lista.push(fila[Math.min(k, fila.length - 1)]); // fila[0] es el mismo punto (distancia 0)
  }
  return lista.sort(function (a, b) { return a - b; });
}

// eps sugerido: el punto de la curva k-distancia mas alejado de la recta entre sus extremos (el codo)
function sugerirEps(kdist) {
  var n = kdist.length;
  if (n < 3) return kdist[n - 1] || 1;
  var x1 = 0, y1 = kdist[0], x2 = n - 1, y2 = kdist[n - 1];
  var mejor = 0, mejorD = -1;
  for (var i = 0; i < n; i++) {
    var d = Math.abs((y2 - y1) * i - (x2 - x1) * kdist[i] + x2 * y1 - y2 * x1);
    if (d > mejorD) { mejorD = d; mejor = i; }
  }
  return kdist[mejor];
}
