// Tablas de frecuencias

// Frecuencias para variable categórica o numérica discreta
function tablaFrecuencias(valores) {
  var conteo = {};
  var escrituras = {}; // como se escribio cada categoria (Puno, PUNO...) y cuantas veces
  var total = 0;

  for (var i = 0; i < valores.length; i++) {
    var v = valores[i];
    if (v === null || v === undefined) continue;
    // "NA", "sin dato", "?"... son valores perdidos, no una categoria mas
    if (typeof esValorPerdido === "function" && esValorPerdido(v)) continue;
    // " Puno" y "Puno" son la misma categoria, y "3", "3.0" y 3 son el mismo numero
    var clave = v;
    if (typeof v === "string") {
      v = v.trim();
      if (v === "") continue;
      if (!isNaN(Number(v))) {
        v = Number(v);
        clave = v;
      } else {
        // "PUNO" y "Puno" son la misma ciudad: se cuentan juntas
        clave = v.toLowerCase();
        if (escrituras[clave] === undefined) escrituras[clave] = {};
        escrituras[clave][v] = (escrituras[clave][v] || 0) + 1;
      }
    }
    if (conteo[clave] === undefined) conteo[clave] = 0;
    conteo[clave]++;
    total++;
  }

  var filas = [];
  for (var clave in conteo) {
    // para mostrar se usa la forma en que mas veces se escribio
    var mostrar = clave;
    if (escrituras[clave]) {
      var mas = 0;
      for (var forma in escrituras[clave]) {
        if (escrituras[clave][forma] > mas) { mas = escrituras[clave][forma]; mostrar = forma; }
      }
    }
    filas.push({
      valor: isNaN(Number(mostrar)) ? mostrar : Number(mostrar),
      absoluta: conteo[clave],
      relativa: total > 0 ? (conteo[clave] / total) : 0,
      porcentual: total > 0 ? ((conteo[clave] / total) * 100) : 0
    });
  }

  // Ordenar por valor
  filas.sort(function (a, b) {
    if (typeof a.valor === "number" && typeof b.valor === "number") {
      return a.valor - b.valor;
    }
    return String(a.valor).localeCompare(String(b.valor));
  });

  // Acumuladas
  var acumulada = 0;
  var relAcumulada = 0;
  for (var j = 0; j < filas.length; j++) {
    acumulada += filas[j].absoluta;
    relAcumulada += filas[j].relativa;
    filas[j].acumulada = acumulada;
    filas[j].relativaAcumulada = relAcumulada;
  }

  return { filas: filas, total: total };
}

// Tabla de frecuencias por intervalos para variable numérica continua
function tablaFrecuenciasIntervalos(valores, numIntervalos) {
  var validos = [];
  for (var i = 0; i < valores.length; i++) {
    var v = valores[i];
    if (v === null || v === undefined || v === "") continue;
    var num = Number(v);
    if (!isNaN(num)) validos.push(num);
  }

  if (validos.length === 0) return null;

  // Si en vez de un numero llega una lista, son los limites que escribio el usuario
  if (Array.isArray(numIntervalos)) {
    return tablaFrecuenciasLimites(validos, numIntervalos);
  }

  var min = minimo(validos);
  var max = maximo(validos);
  var rango = max - min;

  if (numIntervalos === undefined || numIntervalos === null) {
    // Regla de Sturges
    numIntervalos = Math.ceil(1 + 3.322 * Math.log10(validos.length));
  }

  var amplitud = rango / numIntervalos;
  if (amplitud === 0) {
    // Todos los valores son iguales
    return {
      intervalos: [{
        limiteInferior: min,
        limiteSuperior: max,
        marcaClase: min,
        absoluta: validos.length,
        relativa: 1,
        porcentual: 100,
        acumulada: validos.length,
        relativaAcumulada: 1
      }],
      total: validos.length,
      numIntervalos: 1,
      amplitud: 0
    };
  }

  var intervalos = [];
  for (var k = 0; k < numIntervalos; k++) {
    var li = min + k * amplitud;
    // Para el último intervalo, forzar limiteSuperior = max para evitar pérdida por punto flotante
    var ls = (k === numIntervalos - 1) ? max : (li + amplitud);
    intervalos.push({
      limiteInferior: li,
      limiteSuperior: ls,
      marcaClase: (li + ls) / 2,
      absoluta: 0,
      relativa: 0,
      porcentual: 0,
      acumulada: 0,
      relativaAcumulada: 0
    });
  }

  // Contar frecuencias en cada intervalo
  for (var j = 0; j < validos.length; j++) {
    var val = validos[j];
    for (var k2 = 0; k2 < intervalos.length; k2++) {
      var esUltimo = (k2 === intervalos.length - 1);
      if (esUltimo) {
        // En el último intervalo se incluye el límite superior con margen de precisión
        if (val >= intervalos[k2].limiteInferior && val <= (intervalos[k2].limiteSuperior + 1e-12)) {
          intervalos[k2].absoluta++;
          break;
        }
      } else {
        if (val >= intervalos[k2].limiteInferior && val < intervalos[k2].limiteSuperior) {
          intervalos[k2].absoluta++;
          break;
        }
      }
    }
  }

  // Relativas y acumuladas
  var acum = 0;
  var relAcum = 0;
  for (var m = 0; m < intervalos.length; m++) {
    intervalos[m].relativa = intervalos[m].absoluta / validos.length;
    intervalos[m].porcentual = intervalos[m].relativa * 100;
    acum += intervalos[m].absoluta;
    relAcum += intervalos[m].relativa;
    intervalos[m].acumulada = acum;
    intervalos[m].relativaAcumulada = relAcum;
  }

  return {
    intervalos: intervalos,
    total: validos.length,
    numIntervalos: numIntervalos,
    amplitud: amplitud
  };
}

// Convierte el texto "10, 13, 16, 20" en una lista de numeros ordenada.
// Devuelve null si el texto esta vacio, o un texto con el error si algo esta mal.
function leerLimitesTexto(texto) {
  if (texto === null || texto === undefined || String(texto).trim() === "") return null;
  var partes = String(texto).split(/[;,\s]+/);
  var limites = [];
  for (var i = 0; i < partes.length; i++) {
    if (partes[i] === "") continue;
    var num = Number(partes[i]);
    if (isNaN(num)) return "\"" + partes[i] + "\" no es un número.";
    if (limites.indexOf(num) === -1) limites.push(num);
  }
  if (limites.length < 2) return "Escribe al menos 2 límites (por ejemplo: 10, 15, 20).";
  limites.sort(function (a, b) { return a - b; });
  return limites;
}

// Tabla de frecuencias con los limites que eligio el usuario.
// Ej: [10, 13, 16, 20] da los intervalos [10, 13), [13, 16), [16, 20]
function tablaFrecuenciasLimites(validos, limites) {
  var intervalos = [];
  for (var k = 0; k < limites.length - 1; k++) {
    intervalos.push({
      limiteInferior: limites[k],
      limiteSuperior: limites[k + 1],
      marcaClase: (limites[k] + limites[k + 1]) / 2,
      absoluta: 0,
      relativa: 0,
      porcentual: 0,
      acumulada: 0,
      relativaAcumulada: 0
    });
  }

  // contamos, y los que no entran en ningun intervalo quedan fuera de rango
  var dentro = 0;
  var fuera = 0;
  for (var j = 0; j < validos.length; j++) {
    var val = validos[j];
    var entro = false;
    for (var k2 = 0; k2 < intervalos.length; k2++) {
      var esUltimo = (k2 === intervalos.length - 1);
      if (val >= intervalos[k2].limiteInferior &&
          (val < intervalos[k2].limiteSuperior || (esUltimo && val <= intervalos[k2].limiteSuperior))) {
        intervalos[k2].absoluta++;
        entro = true;
        break;
      }
    }
    if (entro) dentro++;
    else fuera++;
  }

  // las frecuencias relativas se sacan con los datos que si entraron
  var acum = 0;
  var relAcum = 0;
  for (var m = 0; m < intervalos.length; m++) {
    intervalos[m].relativa = dentro > 0 ? intervalos[m].absoluta / dentro : 0;
    intervalos[m].porcentual = intervalos[m].relativa * 100;
    acum += intervalos[m].absoluta;
    relAcum += intervalos[m].relativa;
    intervalos[m].acumulada = acum;
    intervalos[m].relativaAcumulada = relAcum;
  }

  // si todos los intervalos tienen el mismo ancho mostramos la amplitud, si no es "variable"
  var amplitud = limites[1] - limites[0];
  for (var a = 1; a < limites.length - 1; a++) {
    if (Math.abs((limites[a + 1] - limites[a]) - amplitud) > 1e-9) {
      amplitud = null;
      break;
    }
  }

  return {
    intervalos: intervalos,
    total: dentro,
    numIntervalos: intervalos.length,
    amplitud: amplitud,
    fueraDeRango: fuera,
    personalizados: true
  };
}
