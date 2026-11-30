// Clustering jerarquico (Semana 11)
// Aglomerativo (AGNES, Bottom-Up): cada observacion empieza sola y se unen los grupos mas cercanos
// Divisivo (DIANA, Top-Down): todas empiezan juntas y se separan las mas diferentes
// Metodos de enlace: simple, completo, promedio y Ward

// Matriz de distancias entre todas las observaciones (n x n)
function matrizDistancias(matriz, tipoDistancia, q) {
  var n = matriz.length;
  var D = [];
  for (var i = 0; i < n; i++) {
    D.push([]);
    for (var j = 0; j < n; j++) {
      D[i].push(i === j ? 0 : calcularDistancia(matriz[i], matriz[j], tipoDistancia, q));
    }
  }
  return D;
}

// Promedio de cada variable de un grupo (para Ward)
function centroideDeIndices(matriz, indices) {
  var d = matriz[0].length;
  var c = [];
  for (var j = 0; j < d; j++) {
    var suma = 0;
    for (var i = 0; i < indices.length; i++) suma += matriz[indices[i]][j];
    c.push(suma / indices.length);
  }
  return c;
}

// Distancia entre dos grupos segun el metodo de enlace
function distanciaEntreGrupos(miembrosA, miembrosB, D, enlace, matriz) {
  if (enlace === "ward") {
    // Ward: cuanto aumenta la suma de cuadrados dentro de los grupos si se unen
    // aumento = (nA * nB / (nA + nB)) * ||cA - cB||²
    var cA = centroideDeIndices(matriz, miembrosA);
    var cB = centroideDeIndices(matriz, miembrosB);
    var dist2 = 0;
    for (var j = 0; j < cA.length; j++) dist2 += Math.pow(cA[j] - cB[j], 2);
    return (miembrosA.length * miembrosB.length / (miembrosA.length + miembrosB.length)) * dist2;
  }

  var minimo = null;
  var maximo = null;
  var suma = 0;
  for (var a = 0; a < miembrosA.length; a++) {
    for (var b = 0; b < miembrosB.length; b++) {
      var d = D[miembrosA[a]][miembrosB[b]];
      if (minimo === null || d < minimo) minimo = d;
      if (maximo === null || d > maximo) maximo = d;
      suma += d;
    }
  }
  if (enlace === "simple") return minimo;
  if (enlace === "completo") return maximo;
  return suma / (miembrosA.length * miembrosB.length); // promedio
}

// Numera los grupos 0, 1, 2... en el orden en que aparece su primer integrante
function asignacionesDesdeGrupos(grupos, n) {
  var ordenados = grupos.slice().sort(function (g1, g2) {
    return Math.min.apply(null, g1.miembros) - Math.min.apply(null, g2.miembros);
  });
  var asignaciones = [];
  for (var i = 0; i < n; i++) asignaciones.push(0);
  for (var g = 0; g < ordenados.length; g++) {
    for (var m = 0; m < ordenados[g].miembros.length; m++) {
      asignaciones[ordenados[g].miembros[m]] = g;
    }
  }
  return asignaciones;
}

// Matriz de distancias entre los grupos que quedan (para mostrarla en el paso a paso)
function matrizEntreGrupos(grupos, D, enlace, matriz) {
  var M = [];
  for (var i = 0; i < grupos.length; i++) {
    M.push([]);
    for (var j = 0; j < grupos.length; j++) {
      M[i].push(i === j ? 0 : distanciaEntreGrupos(grupos[i].miembros, grupos[j].miembros, D, enlace, matriz));
    }
  }
  return M;
}

// ---------- AGLOMERATIVO (AGNES) ----------
function ejecutarJerarquico(matriz, k, tipoDistancia, q, enlace) {
  var n = matriz.length;
  if (n === 0) return null;
  if (k < 1) k = 1;
  if (k > n) k = n;
  if (!enlace) enlace = "promedio";

  var D = matrizDistancias(matriz, tipoDistancia, q);

  // Paso 1: cada observacion es un grupo (una hoja del dendrograma)
  var grupos = [];
  for (var i = 0; i < n; i++) {
    grupos.push({ miembros: [i], altura: 0, hijos: null });
  }

  var pasos = [];
  var asignaciones = k === n ? asignacionesDesdeGrupos(grupos, n) : null;

  // Pasos 3 a 6: unir los dos grupos mas cercanos hasta que quede uno solo
  while (grupos.length > 1) {
    // guardamos la matriz de grupos solo cuando es chica, para mostrarla
    var tabla = grupos.length <= 8 ? matrizEntreGrupos(grupos, D, enlace, matriz) : null;
    var gruposAntes = [];
    for (var g = 0; g < grupos.length; g++) gruposAntes.push(grupos[g].miembros.slice());

    var mejorA = 0;
    var mejorB = 1;
    var mejorDist = null;
    for (var a = 0; a < grupos.length; a++) {
      for (var b = a + 1; b < grupos.length; b++) {
        var dist = distanciaEntreGrupos(grupos[a].miembros, grupos[b].miembros, D, enlace, matriz);
        if (mejorDist === null || dist < mejorDist - 1e-12) {
          mejorDist = dist;
          mejorA = a;
          mejorB = b;
        }
      }
    }

    var nuevo = {
      miembros: grupos[mejorA].miembros.concat(grupos[mejorB].miembros),
      altura: mejorDist,
      hijos: [grupos[mejorA], grupos[mejorB]]
    };

    pasos.push({
      gruposAntes: gruposAntes,
      tabla: tabla,
      unidoA: grupos[mejorA].miembros.slice(),
      unidoB: grupos[mejorB].miembros.slice(),
      distancia: mejorDist
    });

    // se quitan los dos grupos y se agrega el nuevo
    grupos.splice(mejorB, 1);
    grupos.splice(mejorA, 1);
    grupos.push(nuevo);

    // corte del dendrograma: cuando quedan K grupos
    if (grupos.length === k) asignaciones = asignacionesDesdeGrupos(grupos, n);
  }

  // altura del corte: entre la union que deja K grupos y la siguiente
  var alturaCorte = null;
  if (k > 1 && k <= n - 1) {
    var antes = pasos[n - k - 1] ? pasos[n - k - 1].distancia : 0;
    var despues = pasos[n - k] ? pasos[n - k].distancia : antes;
    alturaCorte = (antes + despues) / 2;
  }

  return {
    tipo: "aglomerativo",
    enlace: enlace,
    arbol: grupos[0],
    pasos: pasos,
    asignaciones: asignaciones,
    alturaCorte: alturaCorte,
    D: D,
    k: k,
    n: n,
    tipoDistancia: tipoDistancia
  };
}

// ---------- DIVISIVO (DIANA) ----------
// En cada paso se divide el grupo con mayor diametro (la mayor distancia entre dos de sus integrantes).
// Se saca el elemento mas diferente (mayor distancia promedio) y se le pasan los que estan
// mas cerca de el que de su grupo original.
function ejecutarDiana(matriz, k, tipoDistancia, q) {
  var n = matriz.length;
  if (n === 0) return null;
  if (k < 1) k = 1;
  if (k > n) k = n;

  var D = matrizDistancias(matriz, tipoDistancia, q);
  var todos = [];
  for (var i = 0; i < n; i++) todos.push(i);

  function diametro(miembros) {
    var mayor = 0;
    for (var a = 0; a < miembros.length; a++) {
      for (var b = a + 1; b < miembros.length; b++) {
        if (D[miembros[a]][miembros[b]] > mayor) mayor = D[miembros[a]][miembros[b]];
      }
    }
    return mayor;
  }

  function promedioA(indice, grupo) {
    var suma = 0;
    var cuenta = 0;
    for (var m = 0; m < grupo.length; m++) {
      if (grupo[m] === indice) continue;
      suma += D[indice][grupo[m]];
      cuenta++;
    }
    return cuenta > 0 ? suma / cuenta : 0;
  }

  // nodo del arbol (la raiz tiene a todos)
  var raiz = { miembros: todos, altura: diametro(todos), hijos: null };
  var hojasActuales = [raiz]; // grupos que todavia no se dividieron
  var pasos = [];
  var asignaciones = k === 1 ? asignacionesDesdeGrupos(hojasActuales, n) : null;

  while (hojasActuales.length < n) {
    // Paso 3: el grupo mas heterogeneo (mayor diametro)
    var elegido = null;
    for (var h = 0; h < hojasActuales.length; h++) {
      if (hojasActuales[h].miembros.length < 2) continue;
      if (!elegido || hojasActuales[h].altura > elegido.altura) elegido = hojasActuales[h];
    }
    if (!elegido) break;

    var viejo = elegido.miembros.slice();
    // el mas diferente empieza el grupo nuevo (grupo "astilla")
    var primero = viejo[0];
    var mayorProm = -1;
    var promedios = [];
    for (var v = 0; v < viejo.length; v++) {
      var pr = promedioA(viejo[v], viejo);
      promedios.push({ indice: viejo[v], promedio: pr });
      if (pr > mayorProm) {
        mayorProm = pr;
        primero = viejo[v];
      }
    }
    var nuevo = [primero];
    viejo.splice(viejo.indexOf(primero), 1);

    // se pasan los que estan mas cerca del grupo nuevo que del viejo
    var movidos = [];
    while (viejo.length > 1) {
      var mejor = null;
      var mejorDif = 0;
      for (var w = 0; w < viejo.length; w++) {
        var dif = promedioA(viejo[w], viejo) - promedioA(viejo[w], nuevo);
        if (dif > mejorDif + 1e-12) {
          mejorDif = dif;
          mejor = viejo[w];
        }
      }
      if (mejor === null) break;
      movidos.push({ indice: mejor, diferencia: mejorDif });
      nuevo.push(mejor);
      viejo.splice(viejo.indexOf(mejor), 1);
    }

    var hijoA = { miembros: viejo, altura: diametro(viejo), hijos: null };
    var hijoB = { miembros: nuevo, altura: diametro(nuevo), hijos: null };
    elegido.hijos = [hijoA, hijoB];

    pasos.push({
      dividido: elegido.miembros.slice(),
      diametro: elegido.altura,
      promedios: promedios,
      primero: primero,
      movidos: movidos,
      quedan: viejo.slice(),
      salen: nuevo.slice()
    });

    hojasActuales.splice(hojasActuales.indexOf(elegido), 1);
    hojasActuales.push(hijoA);
    hojasActuales.push(hijoB);

    if (hojasActuales.length === k) asignaciones = asignacionesDesdeGrupos(hojasActuales, n);
  }

  // el corte queda entre el diametro del ultimo grupo dividido para llegar a K y el siguiente
  var alturaCorte = null;
  if (k > 1 && pasos[k - 2]) {
    var arriba = pasos[k - 2].diametro;
    var abajo = pasos[k - 1] ? pasos[k - 1].diametro : 0;
    alturaCorte = (arriba + abajo) / 2;
  }

  return {
    tipo: "divisivo",
    enlace: null,
    arbol: raiz,
    pasos: pasos,
    asignaciones: asignaciones,
    alturaCorte: alturaCorte,
    D: D,
    k: k,
    n: n,
    tipoDistancia: tipoDistancia
  };
}

// ---------- DENDROGRAMA (SVG en texto) ----------
// colores: el color de cada grupo del corte
function dibujarDendrogramaSVG(arbol, etiquetas, asignaciones, alturaCorte, colores) {
  // orden de las hojas recorriendo el arbol
  var hojas = [];
  function recorrer(nodo) {
    if (!nodo.hijos) { hojas.push(nodo.miembros[0]); return; }
    recorrer(nodo.hijos[0]);
    recorrer(nodo.hijos[1]);
  }
  recorrer(arbol);

  var n = hojas.length;
  var ancho = Math.max(320, n * 34 + 70);
  var alto = 260;
  var izq = 50;
  var der = 20;
  var arriba = 16;
  var abajo = 40;
  var alturaMax = arbol.altura > 0 ? arbol.altura : 1;
  var pasoX = (ancho - izq - der) / Math.max(1, n - 1 || 1);

  function posX(hoja) {
    var pos = hojas.indexOf(hoja);
    return n === 1 ? (izq + (ancho - izq - der) / 2) : izq + pos * pasoX;
  }
  function posY(altura) {
    return arriba + (1 - altura / alturaMax) * (alto - arriba - abajo);
  }

  var lineas = "";
  // dibuja cada union y devuelve la x del medio del nodo
  function dibujar(nodo) {
    if (!nodo.hijos) return posX(nodo.miembros[0]);
    var x1 = dibujar(nodo.hijos[0]);
    var x2 = dibujar(nodo.hijos[1]);
    var y = posY(nodo.altura);
    var y1 = posY(nodo.hijos[0].hijos ? nodo.hijos[0].altura : 0);
    var y2 = posY(nodo.hijos[1].hijos ? nodo.hijos[1].altura : 0);
    lineas += "<line x1='" + x1 + "' y1='" + y1 + "' x2='" + x1 + "' y2='" + y + "' />";
    lineas += "<line x1='" + x2 + "' y1='" + y2 + "' x2='" + x2 + "' y2='" + y + "' />";
    lineas += "<line x1='" + x1 + "' y1='" + y + "' x2='" + x2 + "' y2='" + y + "' />";
    return (x1 + x2) / 2;
  }
  dibujar(arbol);

  // eje vertical con la altura (distancia de union)
  var eje = "<line x1='" + (izq - 14) + "' y1='" + posY(0) + "' x2='" + (izq - 14) + "' y2='" + posY(alturaMax) + "' class='dend-eje' />";
  for (var t = 0; t <= 4; t++) {
    var valor = alturaMax * t / 4;
    eje += "<text x='" + (izq - 18) + "' y='" + (posY(valor) + 3) + "' text-anchor='end' class='dend-num'>" + numeroCorto(valor, 1) + "</text>";
  }

  // nombres de las hojas con el color de su grupo
  var textos = "";
  for (var h = 0; h < n; h++) {
    var obs = hojas[h];
    var color = asignaciones ? colores[asignaciones[obs] % colores.length] : "#132e2b";
    textos += "<circle cx='" + posX(obs) + "' cy='" + posY(0) + "' r='3.5' fill='" + color + "' />";
    textos += "<text x='" + posX(obs) + "' y='" + (alto - abajo + 18) + "' text-anchor='middle' class='dend-etiqueta' fill='" + color + "'>" + escaparHTML(etiquetas[obs]) + "</text>";
  }

  // linea de corte (donde quedan K grupos)
  var corte = "";
  if (alturaCorte !== null && alturaCorte !== undefined) {
    var yc = posY(alturaCorte);
    corte = "<line x1='" + (izq - 14) + "' y1='" + yc + "' x2='" + (ancho - 4) + "' y2='" + yc + "' class='dend-corte' />" +
      "<text x='" + (ancho - 6) + "' y='" + (yc - 4) + "' text-anchor='end' class='dend-num'>corte</text>";
  }

  return "<svg class='dend-svg' viewBox='0 0 " + ancho + " " + alto + "' width='" + ancho + "' height='" + alto + "' role='img' aria-label='Dendrograma'>" +
    "<g class='dend-lineas'>" + lineas + "</g>" + eje + corte + textos + "</svg>";
}
