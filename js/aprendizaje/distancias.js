// Distancias para clustering

// Numero al azar entre 0 y 1. Si el usuario puso una semilla, sale siempre la misma secuencia.
var azarActual = Math.random;
function numeroAzar() {
  return azarActual();
}

function distanciaEuclidiana(a, b) {
  var suma = 0;
  for (var i = 0; i < a.length; i++) {
    suma += Math.pow(a[i] - b[i], 2);
  }
  return Math.sqrt(suma);
}

function distanciaManhattan(a, b) {
  var suma = 0;
  for (var i = 0; i < a.length; i++) {
    suma += Math.abs(a[i] - b[i]);
  }
  return suma;
}

function distanciaMinkowski(a, b, q) {
  if (q <= 0) return null;
  var suma = 0;
  for (var i = 0; i < a.length; i++) {
    suma += Math.pow(Math.abs(a[i] - b[i]), q);
  }
  return Math.pow(suma, 1 / q);
}

function calcularDistancia(a, b, tipo, q) {
  if (tipo === "manhattan") return distanciaManhattan(a, b);
  if (tipo === "minkowski") return distanciaMinkowski(a, b, q || 2);
  return distanciaEuclidiana(a, b);
}

// Coeficiente de silueta
// Para cada punto i:
//   a(i) = distancia promedio a los de su mismo grupo
//   b(i) = la menor distancia promedio a los puntos de otro grupo
//   s(i) = (b(i) - a(i)) / max(a(i), b(i))
// Cerca de 1 = buena separacion, cerca de 0 = grupos encimados, negativo = mal asignado
function calcularSilueta(matriz, asignaciones, tipo, q) {
  var n = matriz.length;
  if (n < 2) return null;

  // cuantos grupos distintos hay
  var grupos = [];
  for (var g = 0; g < asignaciones.length; g++) {
    if (grupos.indexOf(asignaciones[g]) === -1) grupos.push(asignaciones[g]);
  }
  if (grupos.length < 2) return null; // con un solo grupo no se puede calcular

  var valoresA = [];
  var valoresB = [];
  var valoresS = [];
  var suma = 0;

  for (var i = 0; i < n; i++) {
    var sumas = {};
    var cuentas = {};
    for (var j = 0; j < n; j++) {
      if (j === i) continue;
      var grupo = asignaciones[j];
      if (sumas[grupo] === undefined) { sumas[grupo] = 0; cuentas[grupo] = 0; }
      sumas[grupo] += calcularDistancia(matriz[i], matriz[j], tipo, q);
      cuentas[grupo]++;
    }

    var propio = asignaciones[i];
    var a = cuentas[propio] ? sumas[propio] / cuentas[propio] : 0;
    var b = null;
    for (var clave in sumas) {
      if (Number(clave) === propio) continue;
      var promedio = sumas[clave] / cuentas[clave];
      if (b === null || promedio < b) b = promedio;
    }

    var s = 0;
    // si el punto esta solo en su grupo, su silueta es 0
    if (cuentas[propio] && b !== null && Math.max(a, b) > 0) {
      s = (b - a) / Math.max(a, b);
    }

    valoresA.push(a);
    valoresB.push(b);
    valoresS.push(s);
    suma += s;
  }

  return { a: valoresA, b: valoresB, s: valoresS, promedio: suma / n };
}

// Texto para interpretar la silueta (tabla de la Semana 15, son valores orientativos)
function interpretarSilueta(s) {
  if (s === null || s === undefined || isNaN(s)) return "no se puede calcular";
  if (s >= 0.95) return "agrupamiento muy bueno";
  if (s >= 0.7) return "buena separación";
  if (s >= 0.5) return "agrupamiento razonable";
  if (s >= 0.25) return "agrupamiento débil";
  if (s >= 0) return "grupos superpuestos";
  return "posible asignación incorrecta";
}
