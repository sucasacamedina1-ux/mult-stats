// Algoritmos avanzados de particion (Semana 13)
// PAM (Partitioning Around Medoids) con sus dos fases: BUILD y SWAP
// CLARA (Clustering Large Applications): PAM sobre varias muestras y se queda con la de menor costo
// Funcion objetivo: J = suma de las distancias de cada objeto a su medoide (se busca el menor J)

// Asigna cada objeto a su medoide mas cercano y calcula el costo J
// (D es la matriz de distancias ya calculada)
function costoConMedoides(D, medoides) {
  var n = D.length;
  var asignaciones = [];
  var costo = 0;
  var porGrupo = [];
  for (var c = 0; c < medoides.length; c++) porGrupo.push(0);

  for (var i = 0; i < n; i++) {
    var mejor = 0;
    var mejorDist = D[i][medoides[0]];
    for (var m = 1; m < medoides.length; m++) {
      if (D[i][medoides[m]] < mejorDist - 1e-12) {
        mejorDist = D[i][medoides[m]];
        mejor = m;
      }
    }
    asignaciones.push(mejor);
    costo += mejorDist;
    porGrupo[mejor] += mejorDist;
  }
  return { costo: costo, asignaciones: asignaciones, porGrupo: porGrupo };
}

// PAM sobre una matriz de distancias. iniciales (opcional): medoides elegidos por el usuario,
// en ese caso se salta la fase BUILD (como en el ejemplo de clase).
function pamConDistancias(D, k, iniciales) {
  var n = D.length;
  var medoides = [];
  var build = null;

  if (iniciales && iniciales.length === k) {
    medoides = iniciales.slice();
  } else {
    // ---- FASE 1: BUILD ----
    build = [];
    // primer medoide: el que tiene la menor suma de distancias a todos
    var sumas = [];
    var primero = 0;
    for (var i = 0; i < n; i++) {
      var suma = 0;
      for (var j = 0; j < n; j++) suma += D[i][j];
      sumas.push(suma);
      if (suma < sumas[primero] - 1e-12) primero = i;
    }
    medoides.push(primero);
    build.push({ candidatos: sumas.map(function (s, idx) { return { indice: idx, costo: s }; }), elegido: primero, costo: sumas[primero] });

    // los siguientes: el objeto que mas reduce el costo total
    while (medoides.length < k) {
      var candidatos = [];
      var mejorCand = null;
      var mejorCosto = null;
      for (var o = 0; o < n; o++) {
        if (medoides.indexOf(o) !== -1) continue;
        var prueba = costoConMedoides(D, medoides.concat([o])).costo;
        candidatos.push({ indice: o, costo: prueba });
        if (mejorCosto === null || prueba < mejorCosto - 1e-12) {
          mejorCosto = prueba;
          mejorCand = o;
        }
      }
      medoides.push(mejorCand);
      build.push({ candidatos: candidatos, elegido: mejorCand, costo: mejorCosto });
    }
  }

  // ---- FASE 2: SWAP ----
  // se prueba cambiar cada medoide por cada objeto que no es medoide;
  // si el costo baja, se acepta el mejor cambio y se vuelve a empezar
  var swap = [];
  for (var it = 0; it < 100; it++) {
    var actual = costoConMedoides(D, medoides);
    var pruebas = [];
    var mejor = null;
    for (var pos = 0; pos < medoides.length; pos++) {
      for (var obj = 0; obj < n; obj++) {
        if (medoides.indexOf(obj) !== -1) continue;
        var nuevos = medoides.slice();
        nuevos[pos] = obj;
        var c = costoConMedoides(D, nuevos).costo;
        pruebas.push({ sale: medoides[pos], entra: obj, costo: c });
        if (c < actual.costo - 1e-12 && (!mejor || c < mejor.costo - 1e-12)) {
          mejor = { sale: medoides[pos], entra: obj, costo: c, medoides: nuevos };
        }
      }
    }
    swap.push({ medoides: medoides.slice(), costo: actual.costo, porGrupo: actual.porGrupo, pruebas: pruebas, mejor: mejor });
    if (!mejor) break;
    medoides = mejor.medoides;
  }

  // se ordenan los medoides para que C1 sea el grupo de la primera observacion (como en clase)
  medoides = medoides.slice().sort(function (a, b) { return a - b; });
  var final = costoConMedoides(D, medoides);
  return {
    indicesMedoides: medoides,
    asignaciones: final.asignaciones,
    costoTotal: final.costo,
    costoPorGrupo: final.porGrupo,
    build: build,
    swap: swap,
    iteraciones: swap.length
  };
}

function ejecutarPAM(matriz, k, tipoDistancia, q, iniciales) {
  var n = matriz.length;
  if (n === 0 || k < 1 || k > n) return null;
  var D = matrizDistancias(matriz, tipoDistancia, q);
  var ini = indicesInicialesValidos(iniciales, k, n) ? iniciales : null;
  var res = pamConDistancias(D, k, ini);

  var medoides = [];
  for (var c = 0; c < k; c++) medoides.push(matriz[res.indicesMedoides[c]].slice());

  res.medoides = medoides;
  res.medoidesIniciales = ini ? ini.slice() : null;
  res.D = D;
  res.k = k;
  res.n = n;
  res.tipoDistancia = tipoDistancia;
  res.convergio = true;
  return res;
}

// ---------- CLARA ----------
// numMuestras: cuantas muestras se sacan; tamano: cuantos objetos tiene cada muestra
function ejecutarCLARA(matriz, k, tipoDistancia, q, numMuestras, tamano) {
  var n = matriz.length;
  if (n === 0 || k < 1 || k > n) return null;
  if (!numMuestras || numMuestras < 1) numMuestras = 2;
  if (!tamano || tamano < k) tamano = Math.min(n, 40 + 2 * k);
  if (tamano > n) tamano = n;

  var D = matrizDistancias(matriz, tipoDistancia, q);
  var muestras = [];
  var mejor = null;

  for (var s = 0; s < numMuestras; s++) {
    // muestra al azar (sin repetir) y ordenada para que se lea facil
    var indices = sortearIndices(n, tamano).sort(function (a, b) { return a - b; });

    // matriz de distancias solo de la muestra
    var Dm = [];
    for (var i = 0; i < indices.length; i++) {
      Dm.push([]);
      for (var j = 0; j < indices.length; j++) Dm[i].push(D[indices[i]][indices[j]]);
    }
    var resMuestra = pamConDistancias(Dm, k, null);

    // los medoides de la muestra, pero en la numeracion de toda la base (ordenados)
    var medoidesOrig = [];
    for (var m = 0; m < resMuestra.indicesMedoides.length; m++) medoidesOrig.push(indices[resMuestra.indicesMedoides[m]]);
    medoidesOrig.sort(function (a, b) { return a - b; });

    // el costo se mide con TODOS los datos, no solo con la muestra
    var total = costoConMedoides(D, medoidesOrig);
    var info = {
      indices: indices,
      medoides: medoidesOrig,
      costoMuestra: resMuestra.costoTotal,
      costoTotal: total.costo,
      asignaciones: total.asignaciones,
      porGrupo: total.porGrupo
    };
    muestras.push(info);
    if (!mejor || info.costoTotal < mejor.costoTotal - 1e-12) mejor = info;
  }

  var medoidesPuntos = [];
  for (var c = 0; c < k; c++) medoidesPuntos.push(matriz[mejor.medoides[c]].slice());

  return {
    muestras: muestras,
    mejorMuestra: muestras.indexOf(mejor),
    indicesMedoides: mejor.medoides,
    medoides: medoidesPuntos,
    asignaciones: mejor.asignaciones,
    costoTotal: mejor.costoTotal,
    costoPorGrupo: mejor.porGrupo,
    tamano: tamano,
    D: D,
    k: k,
    n: n,
    tipoDistancia: tipoDistancia,
    convergio: true
  };
}
