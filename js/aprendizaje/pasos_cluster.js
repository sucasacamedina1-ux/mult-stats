// Resolucion paso a paso del clustering (como se hace en clase)
// K-Means: tabla de distancias de cada observacion, asignacion, nuevos centroides y repetir
// K-Medoids: tabla de distancias, suma de distancias de cada candidato y costo total
// Tambien: silueta, deteccion de outliers (IQR y Z-Score) y eleccion de K

// ---- Centroides / medoides iniciales ----
// modo "aleatorio": se sortean al presionar EJECUTAR
// modo "manual": el usuario elige que observaciones son C1, C2, ...
var inicialesCluster = {
  modo: "aleatorio",
  aleatorios: null,
  manuales: null
};

// Numero bonito: si es entero no muestra decimales (3 en vez de 3.00)
function numeroCorto(v, dec) {
  if (v === null || v === undefined || isNaN(v)) return "—";
  if (dec === undefined) dec = 2;
  if (Math.abs(v - Math.round(v)) < 1e-9) return String(Math.round(v));
  // se suma un poquito para que 0.9125 quede 0.913 (toFixed solo a veces redondea mal)
  var factor = Math.pow(10, dec);
  return (Math.round(v * factor + (v >= 0 ? 1e-9 : -1e-9)) / factor).toFixed(dec);
}

function textoPunto(p) {
  var partes = [];
  for (var i = 0; i < p.length; i++) partes.push(numeroCorto(p[i]));
  return "(" + partes.join(", ") + ")";
}

// Filas completas (con numero en TODAS las variables del calculo) con su nombre,
// para que todo quede alineado. Si se agrega otra columna numerica, entra aqui.
function obtenerDatosCluster(vars) {
  var matriz = [];
  var etiquetas = [];
  var filas = [];
  var columnas = vars.variables ? vars.variables : [vars.x, vars.y];
  columnas = columnas.filter(function (col) { return col; });
  var nombres = [];
  for (var c = 0; c < columnas.length; c++) {
    if (columnas[c]) nombres.push(columnas[c].nombre);
  }
  // con una sola variable tambien se puede agrupar (como el ejemplo de horas de estudio de la Semana 15)
  if (!vars.x) return { matriz: matriz, etiquetas: etiquetas, filas: filas, nombres: nombres };

  for (var f = 0; f < datos.filas; f++) {
    var fila = [];
    var completa = true;
    for (var c2 = 0; c2 < columnas.length; c2++) {
      var v = columnas[c2].valores[f];
      if (v === null || v === undefined || v === "" || isNaN(Number(v))) {
        completa = false;
        break;
      }
      fila.push(Number(v));
    }
    if (!completa) continue;

    matriz.push(fila);
    filas.push(f);

    var nombre = null;
    if (vars.etiquetas) {
      var e = vars.etiquetas.valores[f];
      if (e !== null && e !== undefined && e !== "") nombre = String(e);
    }
    if (!nombre) {
      // si no hay columna de nombres usamos letras A, B, C... (o el numero de fila)
      nombre = matriz.length <= 26 ? String.fromCharCode(64 + matriz.length) : "F" + (f + 1);
    }
    etiquetas.push(nombre);
  }
  return { matriz: matriz, etiquetas: etiquetas, filas: filas, nombres: nombres };
}

// Datos del cluster; si en Datos esta activado "Estandarizar", cada variable se pasa a Z = (x - media) / s
// (asi una variable con numeros grandes, como el ingreso, no pesa mas que las otras)
function prepararDatosCluster(vars) {
  var info = obtenerDatosCluster(vars);
  info.estandarizado = false;
  var chk = document.getElementById("check-estandarizar");
  if (chk && chk.checked && info.matriz.length > 1) {
    info.matrizOriginal = info.matriz;
    info.matriz = estandarizarMatriz(info.matriz);
    info.estandarizado = true;
  }
  return info;
}

// Lee lo que esta en el panel de parametros de la derecha
function leerParametrosDashboard(n) {
  var k = 2;
  var inputK = document.getElementById("dash-input-k");
  if (inputK && Number(inputK.value) >= 1) k = Math.floor(Number(inputK.value));
  if (k > n) k = n;
  if (k < 1) k = 1;

  var algoritmo = "kmeans";
  var selAlg = document.getElementById("dash-select-algoritmo");
  if (selAlg && selAlg.value) algoritmo = selAlg.value;

  var distancia = "euclidiana";
  var selDist = document.getElementById("dash-select-distancia");
  if (selDist && selDist.value) distancia = selDist.value;

  var q = 2;
  var inputQ = document.getElementById("dash-input-q");
  if (inputQ && Number(inputQ.value) >= 1) q = Number(inputQ.value);

  // jerarquico: aglomerativo o divisivo, y el metodo de enlace
  var tipoJerarquico = "aglomerativo";
  var selTipo = document.getElementById("dash-select-tipo-jerarquico");
  if (selTipo && selTipo.value) tipoJerarquico = selTipo.value;
  var enlace = "promedio";
  var selEnlace = document.getElementById("dash-select-enlace");
  if (selEnlace && selEnlace.value) enlace = selEnlace.value;

  // CLARA: cuantas muestras y de que tamano
  var claraMuestras = 2;
  var inputMuestras = document.getElementById("dash-input-clara-muestras");
  if (inputMuestras && Number(inputMuestras.value) >= 1) claraMuestras = Math.floor(Number(inputMuestras.value));
  var claraTamano = 6;
  var inputTamano = document.getElementById("dash-input-clara-tamano");
  if (inputTamano && Number(inputTamano.value) >= 1) claraTamano = Math.floor(Number(inputTamano.value));
  if (claraTamano < k) claraTamano = k;
  if (claraTamano > n) claraTamano = n;

  return {
    k: k, algoritmo: algoritmo, distancia: distancia, q: q,
    tipoJerarquico: tipoJerarquico, enlace: enlace,
    claraMuestras: claraMuestras, claraTamano: claraTamano
  };
}

// Corre el algoritmo que esta elegido (se usa en EJECUTAR y en Elegir K)
function correrAlgoritmo(matriz, k, config, iniciales) {
  var alg = config.algoritmo;
  var res = null;
  if (alg === "kmedoids") {
    res = ejecutarKmedoids(matriz, k, 50, config.distancia, config.q, iniciales);
  } else if (alg === "pam") {
    res = ejecutarPAM(matriz, k, config.distancia, config.q, iniciales);
  } else if (alg === "clara") {
    res = ejecutarCLARA(matriz, k, config.distancia, config.q, config.claraMuestras, config.claraTamano);
  } else if (alg === "jerarquico") {
    res = config.tipoJerarquico === "divisivo"
      ? ejecutarDiana(matriz, k, config.distancia, config.q)
      : ejecutarJerarquico(matriz, k, config.distancia, config.q, config.enlace);
  } else {
    res = ejecutarKmeans(matriz, k, 50, config.distancia, config.q, iniciales);
  }
  if (!res) return null;

  // el jerarquico no tiene centros: se sacan los promedios de cada grupo y su SCDC
  if (alg === "jerarquico") {
    var info = centroidesDeGrupos(matriz, res.asignaciones, k);
    res.centroides = info.centroides;
    res.tamanos = info.tamanos;
    var scdc = 0;
    for (var i = 0; i < matriz.length; i++) {
      scdc += Math.pow(distanciaEuclidiana(matriz[i], res.centroides[res.asignaciones[i]]), 2);
    }
    res.wcss = scdc;
  }
  return res;
}

// Algoritmos que trabajan con medoides (observaciones reales)
function usaMedoides(algoritmo) {
  return algoritmo === "kmedoids" || algoritmo === "pam" || algoritmo === "clara";
}

// Repartidos en la lista: para n=6 y k=2 da [0, 3] → A y D (como en clase)
function indicesRepartidos(n, k) {
  var indices = [];
  var salto = Math.floor(n / k);
  if (salto < 1) salto = 1;
  for (var c = 0; c < k; c++) indices.push(Math.min(c * salto, n - 1));
  return indices;
}

// Lee la semilla del panel: si hay una, el azar se reinicia con ella; si esta vacia, es azar normal
function reiniciarAzar() {
  var input = document.getElementById("dash-input-semilla");
  var texto = input && input.value !== undefined ? String(input.value).trim() : "";
  if (texto !== "" && !isNaN(Number(texto)) && typeof crearAleatorio === "function") {
    azarActual = crearAleatorio(Number(texto));
  } else {
    azarActual = Math.random;
  }
}

function sortearIndices(n, k) {
  var disponibles = [];
  for (var i = 0; i < n; i++) disponibles.push(i);
  var elegidos = [];
  for (var c = 0; c < k && disponibles.length > 0; c++) {
    var pos = Math.floor(numeroAzar() * disponibles.length);
    elegidos.push(disponibles[pos]);
    disponibles.splice(pos, 1);
  }
  return elegidos;
}

function obtenerIndicesIniciales(n, k) {
  if (inicialesCluster.modo === "manual") {
    if (!indicesInicialesValidos(inicialesCluster.manuales, k, n)) {
      inicialesCluster.manuales = indicesRepartidos(n, k);
    }
    return inicialesCluster.manuales;
  }
  if (indicesInicialesValidos(inicialesCluster.aleatorios, k, n)) {
    return inicialesCluster.aleatorios;
  }
  return indicesRepartidos(n, k);
}

// Como se eligieron los centros iniciales (para el texto del Paso 2)
function textoModoIniciales() {
  if (inicialesCluster.modo === "manual") return "elegidos por el usuario";
  if (inicialesCluster.aleatorios && inicialesCluster.intentos > 1) {
    return "sorteados al ejecutar (se probaron " + inicialesCluster.intentos + " sorteos y se quedó el de menor costo)";
  }
  if (inicialesCluster.aleatorios) return "sorteados al ejecutar";
  return "repartidos en la lista";
}

// K-Means y K-Medoids dependen de donde empiezan: con un mal sorteo pueden juntar dos grupos.
// Por eso se prueban varios sorteos y se queda el de menor costo (WCSS o costo total).
// primeros = el primer sorteo (el que ya se hizo); devuelve los indices iniciales ganadores
function elegirMejorInicio(matriz, config, intentos, primeros) {
  var n = matriz.length;
  var mejor = null;
  for (var t = 0; t < intentos; t++) {
    var indices = t === 0 && primeros ? primeros : sortearIndices(n, config.k);
    var res = correrAlgoritmo(matriz, config.k, config, indices);
    if (!res) continue;
    var costo = usaMedoides(config.algoritmo) ? res.costoTotal : res.wcss;
    if (!mejor || costo < mejor.costo - 1e-12) mejor = { indices: indices, costo: costo };
  }
  return mejor ? mejor.indices : primeros;
}

// Segundos que mas o menos tarda el algoritmo (medido con los Excel de prueba).
// El jerarquico crece con n³: 600 filas ≈ 2.5 s, 2000 filas ≈ 90 s.
function segundosEstimados(n, config) {
  if (config.algoritmo === "jerarquico" && config.tipoJerarquico !== "divisivo") {
    var base = config.enlace === "ward" ? 2.5 : 0.9;
    return base * Math.pow(n / 600, 3);
  }
  if (config.algoritmo === "pam") return 6 * Math.pow(n / 2000, 2.5);
  return 0;
}

// Antes de un calculo lento se pregunta (una sola vez por algoritmo y numero de filas)
var respuestaCalculoLento = {};
function confirmarCalculoLento(n, config, veces) {
  var segundos = segundosEstimados(n, config) * (veces || 1);
  if (segundos < 3) return true;
  var clave = config.algoritmo + "|" + config.tipoJerarquico + "|" + config.enlace + "|" + n + "|" + (veces || 1);
  if (respuestaCalculoLento[clave] !== undefined) return respuestaCalculoLento[clave];
  var texto = "Con " + n + " filas este cálculo puede tardar cerca de " + Math.round(segundos) +
    " segundos y la página no responderá mientras tanto.\n\n¿Calcular de todos modos?" +
    (config.algoritmo === "jerarquico" ? "\n\n(Para muchas filas conviene K-Means o CLARA.)" : "");
  var respuesta = typeof confirm === "function" ? confirm(texto) : true;
  respuestaCalculoLento[clave] = respuesta;
  return respuesta;
}

// Corre el algoritmo elegido con los datos y parametros del dashboard
function calcularClusterDashboard() {
  reiniciarAzar(); // CLARA usa muestras al azar
  var vars = obtenerVariablesPrincipales();
  var info = prepararDatosCluster(vars);
  var n = info.matriz.length;
  if (n < 1) return null;

  var config = leerParametrosDashboard(n);
  if (!confirmarCalculoLento(n, config)) return { res: null, cancelado: true, n: n, config: config };
  var iniciales = obtenerIndicesIniciales(n, config.k);
  // PAM solo usa los medoides del usuario en modo manual; si no, los busca con BUILD
  var iniUsados = (config.algoritmo === "pam" && inicialesCluster.modo !== "manual") ? null : iniciales;
  var res = correrAlgoritmo(info.matriz, config.k, config, iniUsados);

  return {
    res: res,
    matriz: info.matriz,
    estandarizado: info.estandarizado,
    etiquetas: info.etiquetas,
    filas: info.filas,
    config: config,
    iniciales: iniciales,
    nombres: info.nombres,
    matrizOriginal: info.matrizOriginal || info.matriz,
    nombreX: vars.x ? vars.x.nombre : "X",
    nombreY: vars.y ? vars.y.nombre : "Y"
  };
}

function textoFormulaDistancia(tipo, q) {
  if (tipo === "manhattan") return "d(p, C) = Σ|pᵢ - cᵢ|";
  if (tipo === "minkowski") return "d(p, C) = (Σ|pᵢ - cᵢ|^q)^(1/q) , q = " + numeroCorto(q);
  return "d(p, C) = √Σ(pᵢ - cᵢ)²";
}

// Grupos con los nombres de sus integrantes
function armarGrupos(asignaciones, etiquetas, k) {
  var grupos = [];
  for (var c = 0; c < k; c++) grupos.push([]);
  for (var i = 0; i < asignaciones.length; i++) grupos[asignaciones[i]].push(etiquetas[i]);
  return grupos;
}

// Tabla de distancias de una iteracion (Obs | punto | d(C1) | d(C2) ... | grupo)
function tablaDistanciasHTML(matriz, etiquetas, distancias, asignaciones, prefijo, k) {
  var maxFilas = 30;
  var html = "<table class='paso-tabla'><tr><th>Obs.</th><th>Punto</th>";
  for (var c = 0; c < k; c++) html += "<th>d(" + prefijo + (c + 1) + ")</th>";
  html += "<th>Grupo</th></tr>";
  for (var i = 0; i < matriz.length && i < maxFilas; i++) {
    html += "<tr><td>" + escaparHTML(etiquetas[i]) + "</td><td>" + textoPunto(matriz[i]) + "</td>";
    for (var c2 = 0; c2 < k; c2++) {
      var esMenor = asignaciones[i] === c2;
      html += "<td" + (esMenor ? " class='paso-menor'" : "") + ">" + numeroCorto(distancias[i][c2]) + "</td>";
    }
    html += "<td>" + prefijo + (asignaciones[i] + 1) + "</td></tr>";
  }
  html += "</table>";
  if (matriz.length > maxFilas) {
    html += "<div class='paso-nota'>... y " + (matriz.length - maxFilas) + " observaciones más.</div>";
  }
  return html;
}

// ---------- K-MEANS paso a paso ----------
function pasoAPasoKmeans(calc) {
  var res = calc.res;
  var etiquetas = calc.etiquetas;
  var matriz = calc.matriz;
  var k = res.k;
  var html = "";

  // Paso 1 y 2: K y centroides iniciales
  var textoIni = [];
  for (var c = 0; c < k; c++) {
    textoIni.push("C" + (c + 1) + " = " + escaparHTML(etiquetas[calc.iniciales[c]]) + " = " + textoPunto(res.centroidesIniciales[c]));
  }
  html += "<div><strong>Paso 1:</strong> K = " + k + "</div>";
  html += "<div><strong>Paso 2:</strong> centroides iniciales (" + textoModoIniciales() + "): " + textoIni.join(" · ") + "</div>";

  var maxIter = 4; // para que la tarjeta no sea eterna
  for (var h = 0; h < res.historial.length && h < maxIter; h++) {
    var paso = res.historial[h];
    html += "<div class='paso-iter'>Iteración " + (h + 1) + "</div>";
    if (h > 0) {
      var actuales = [];
      for (var c1 = 0; c1 < k; c1++) actuales.push("C" + (c1 + 1) + " = " + textoPunto(paso.centroides[c1]));
      html += "<div>Centroides: " + actuales.join(" · ") + "</div>";
    }
    html += "<div><strong>Paso 3:</strong> distancias de cada observación a cada centroide (se asigna al más cercano)</div>";
    html += tablaDistanciasHTML(matriz, etiquetas, paso.distancias, paso.asignaciones, "C", k);

    var grupos = armarGrupos(paso.asignaciones, etiquetas, k);
    var textoGrupos = [];
    for (var g = 0; g < k; g++) textoGrupos.push("C" + (g + 1) + " = {" + grupos[g].join(", ") + "}");
    html += "<div><strong>Paso 4:</strong> asignación: " + textoGrupos.join(" · ") + "</div>";

    // Paso 5: nuevos centroides con el calculo del promedio
    html += "<div><strong>Paso 5:</strong> nuevos centroides (promedio de cada grupo):</div>";
    var dimensiones = matriz[0].length; // una coordenada por cada variable
    for (var c2 = 0; c2 < k; c2++) {
      // valores de cada coordenada de los integrantes del grupo
      var porCoordenada = [];
      for (var d = 0; d < dimensiones; d++) porCoordenada.push([]);
      for (var i = 0; i < matriz.length; i++) {
        if (paso.asignaciones[i] === c2) {
          for (var d2 = 0; d2 < dimensiones; d2++) porCoordenada[d2].push(numeroCorto(matriz[i][d2]));
        }
      }
      var cuantos = porCoordenada[0].length;
      if (cuantos === 0) {
        html += "<div class='paso-linea'>C" + (c2 + 1) + " no tiene integrantes, se queda igual: " + textoPunto(paso.nuevosCentroides[c2]) + "</div>";
      } else if (cuantos <= 8) {
        var partes = [];
        for (var d3 = 0; d3 < dimensiones; d3++) partes.push("(" + porCoordenada[d3].join("+") + ")/" + cuantos);
        html += "<div class='paso-linea'>C" + (c2 + 1) + " = (" + partes.join(", ") + ") = <strong>" + textoPunto(paso.nuevosCentroides[c2]) + "</strong></div>";
      } else {
        html += "<div class='paso-linea'>C" + (c2 + 1) + " = promedio de " + cuantos + " observaciones = <strong>" + textoPunto(paso.nuevosCentroides[c2]) + "</strong></div>";
      }
    }

    var esUltima = (h === res.historial.length - 1);
    if (esUltima && res.convergio) {
      html += "<div class='paso-fin'>Los grupos ya no cambiaron → FIN</div>";
    } else if (!esUltima) {
      html += "<div class='paso-nota'>Los centroides cambiaron → <strong>Paso 6:</strong> se repite con los nuevos centroides.</div>";
    }
  }
  if (res.historial.length > maxIter) {
    html += "<div class='paso-nota'>... se hicieron " + res.historial.length + " iteraciones en total (se muestran las primeras " + maxIter + ").</div>";
  }

  var scdc = numeroCorto(res.wcss, 1);
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Converge en la " + res.iteraciones + ".ª iteración · SCDC = <strong>" + scdc + "</strong> (suma de cuadrados dentro de los clústeres)</div>";
  return html;
}

// ---------- K-MEDOIDS paso a paso ----------
function pasoAPasoKmedoids(calc) {
  var res = calc.res;
  var etiquetas = calc.etiquetas;
  var matriz = calc.matriz;
  var config = calc.config;
  var k = res.k;
  var html = "";

  var textoIni = [];
  for (var c = 0; c < k; c++) {
    var idx = res.medoidesIniciales[c];
    textoIni.push("M" + (c + 1) + " = " + escaparHTML(etiquetas[idx]) + " = " + textoPunto(matriz[idx]));
  }
  html += "<div><strong>Paso 1:</strong> K = " + k + "</div>";
  html += "<div><strong>Paso 2:</strong> medoides iniciales (" + textoModoIniciales() + ", son datos reales): " + textoIni.join(" · ") + "</div>";

  var maxIter = 4;
  for (var h = 0; h < res.historial.length && h < maxIter; h++) {
    var paso = res.historial[h];
    html += "<div class='paso-iter'>Iteración " + (h + 1) + "</div>";
    if (h > 0) {
      var actuales = [];
      for (var c1 = 0; c1 < k; c1++) actuales.push("M" + (c1 + 1) + " = " + escaparHTML(etiquetas[paso.medoides[c1]]));
      html += "<div>Medoides: " + actuales.join(" · ") + "</div>";
    }
    html += "<div><strong>Paso 3:</strong> distancias a cada medoide y asignación al más cercano</div>";
    html += tablaDistanciasHTML(matriz, etiquetas, paso.distancias, paso.asignaciones, "M", k);

    html += "<div><strong>Paso 4:</strong> en cada grupo se prueba cada integrante como medoide (suma de distancias a los demás):</div>";
    for (var g = 0; g < k; g++) {
      var candidatos = paso.candidatos[g];
      if (!candidatos || candidatos.length === 0) {
        html += "<div class='paso-linea'>Grupo " + (g + 1) + ": vacío</div>";
        continue;
      }
      var miembros = candidatos[0].miembros;
      var nombresMiembros = [];
      for (var mm = 0; mm < miembros.length; mm++) nombresMiembros.push(etiquetas[miembros[mm]]);
      html += "<div class='paso-linea'>Grupo " + (g + 1) + " = {" + escaparHTML(nombresMiembros.join(", ")) + "}</div>";

      for (var cd = 0; cd < candidatos.length && cd < 8; cd++) {
        var cand = candidatos[cd];
        var sumandos = [];
        for (var m2 = 0; m2 < miembros.length && miembros.length <= 8; m2++) {
          sumandos.push(numeroCorto(calcularDistancia(matriz[miembros[m2]], matriz[cand.indice], config.distancia, config.q)));
        }
        var esElegido = cand.indice === paso.nuevosMedoides[g];
        html += "<div class='paso-linea paso-sangria" + (esElegido ? " paso-elegido" : "") + "'>Candidato " + escaparHTML(etiquetas[cand.indice]) + ": " +
          (sumandos.length > 0 ? sumandos.join(" + ") + " = " : "") + "<strong>" + numeroCorto(cand.costo) + "</strong>" +
          (esElegido ? " ← menor distancia total" : "") + "</div>";
      }
      if (candidatos.length > 8) html += "<div class='paso-nota paso-sangria'>... y " + (candidatos.length - 8) + " candidatos más.</div>";
    }

    var nuevos = [];
    for (var c2 = 0; c2 < k; c2++) nuevos.push("M" + (c2 + 1) + " = " + escaparHTML(etiquetas[paso.nuevosMedoides[c2]]) + " " + textoPunto(matriz[paso.nuevosMedoides[c2]]));
    html += "<div>Medoides elegidos: <strong>" + nuevos.join(" · ") + "</strong></div>";

    var esUltima = (h === res.historial.length - 1);
    if (esUltima && res.convergio) {
      html += "<div class='paso-fin'>Los medoides no cambiaron → FIN</div>";
    } else if (!esUltima) {
      html += "<div class='paso-nota'>Los medoides cambiaron → se repite con los nuevos medoides.</div>";
    }
  }
  if (res.historial.length > maxIter) {
    html += "<div class='paso-nota'>... se hicieron " + res.historial.length + " iteraciones en total.</div>";
  }

  // Paso 5: costo total por grupo
  html += "<div><strong>Paso 5:</strong> costo total = suma de distancias de cada punto a su medoide</div>";
  var partes = [];
  for (var g2 = 0; g2 < k; g2++) {
    var suma = 0;
    for (var i = 0; i < matriz.length; i++) {
      if (res.asignaciones[i] === g2) suma += calcularDistancia(matriz[i], matriz[res.indicesMedoides[g2]], config.distancia, config.q);
    }
    partes.push(numeroCorto(suma));
    html += "<div class='paso-linea'>Grupo " + (g2 + 1) + " (medoide " + escaparHTML(etiquetas[res.indicesMedoides[g2]]) + "): " + numeroCorto(suma) + "</div>";
  }
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Costo total = " + partes.join(" + ") + " = <strong>" + numeroCorto(res.costoTotal) + "</strong></div>";
  return html;
}

// ---------- SILUETA ----------
function cuerpoSilueta(calc) {
  if (!calc || !calc.res) return "<div>No se pudo calcular el clúster.</div>";
  if (calc.res.k < 2) return "<div>Con K = 1 no se puede calcular la silueta (se necesitan al menos 2 grupos).</div>";

  var sil = calcularSilueta(calc.matriz, calc.res.asignaciones, calc.config.distancia, calc.config.q);
  if (!sil) return "<div>No se puede calcular la silueta con estos grupos.</div>";

  var html = "<div>a(i) = distancia promedio a los de su grupo · b(i) = distancia promedio al grupo vecino más cercano</div>";
  html += "<table class='paso-tabla'><tr><th>Obs.</th><th>Grupo</th><th>a(i)</th><th>b(i)</th><th>s(i)</th></tr>";
  for (var i = 0; i < calc.matriz.length && i < 30; i++) {
    html += "<tr><td>" + escaparHTML(calc.etiquetas[i]) + "</td><td>" + (calc.res.asignaciones[i] + 1) + "</td><td>" +
      numeroCorto(sil.a[i]) + "</td><td>" + numeroCorto(sil.b[i]) + "</td><td>" + numeroCorto(sil.s[i], 3) + "</td></tr>";
  }
  html += "</table>";
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Silueta promedio = <strong>" + numeroCorto(sil.promedio, 3) + "</strong> → " + interpretarSilueta(sil.promedio) + "</div>";
  html += "<div class='paso-nota'>Para comparar varios K usa Analizar → Elegir K (costo y silueta).</div>";
  return html;
}

// ---------- OUTLIERS: IQR y Z-Score ----------
function leerUmbralZ() {
  var sel = document.getElementById("dash-select-umbral-z");
  var u = sel ? Number(sel.value) : 3;
  if (isNaN(u) || u <= 0) u = 3;
  return u;
}

// valores = una lista por variable; nombres = nombre de cada variable
function cuerpoOutliers(valores, nombres, etiquetas) {
  var umbral = leerUmbralZ();
  var p = valores.length;
  var n = valores[0].length;

  // media y desviacion poblacional de cada variable (en clase se usa la poblacional para el Z-Score)
  var medias = [];
  var sigmas = [];
  var textoParam = [];
  for (var v = 0; v < p; v++) {
    medias.push(media(valores[v]));
    sigmas.push(desviacionPoblacional(valores[v]));
    textoParam.push(escaparHTML(nombres[v]) + ": μ = " + numeroCorto(medias[v]) + " · σ = " + numeroCorto(sigmas[v]));
  }
  var html = "<div>" + textoParam.join(" &nbsp;|&nbsp; ") + " (σ poblacional)</div>";

  html += "<table class='paso-tabla'><tr><th>Obs.</th>";
  for (var v1 = 0; v1 < p; v1++) html += "<th>" + escaparHTML(nombres[v1]) + "</th><th>Z</th>";
  html += "<th>¿Atípico? (|Z| &gt; " + numeroCorto(umbral) + ")</th></tr>";

  var atipicosZ = [];
  for (var i = 0; i < n; i++) {
    var esAtipico = false;
    var celdas = "";
    for (var v2 = 0; v2 < p; v2++) {
      var z = sigmas[v2] > 0 ? (valores[v2][i] - medias[v2]) / sigmas[v2] : 0;
      if (Math.abs(z) > umbral) esAtipico = true;
      celdas += "<td>" + numeroCorto(valores[v2][i]) + "</td><td>" + numeroCorto(z) + "</td>";
    }
    if (esAtipico) atipicosZ.push(etiquetas[i]);
    // solo dibujamos 30 filas, pero se cuentan todas
    if (i < 30) {
      html += "<tr" + (esAtipico ? " class='paso-fila-atipica'" : "") + "><td>" + escaparHTML(etiquetas[i]) + "</td>" + celdas +
        "<td>" + (esAtipico ? "Sí" : "No") + "</td></tr>";
    }
  }
  html += "</table>";
  if (n > 30) html += "<div class='paso-nota'>... y " + (n - 30) + " observaciones más (igual se revisan).</div>";

  // Metodo IQR para cada variable
  html += "<div><strong>Método IQR:</strong></div>";
  for (var v3 = 0; v3 < p; v3++) {
    var q = cuartiles(valores[v3]);
    var iqr = q.q3 - q.q1;
    var li = q.q1 - 1.5 * iqr;
    var ls = q.q3 + 1.5 * iqr;
    var fuera = [];
    for (var j = 0; j < n; j++) {
      if (valores[v3][j] < li || valores[v3][j] > ls) fuera.push(etiquetas[j] + " (" + numeroCorto(valores[v3][j]) + ")");
    }
    html += "<div class='paso-linea'>" + escaparHTML(nombres[v3]) + ": Q₁ = " + numeroCorto(q.q1) + " · Q₃ = " + numeroCorto(q.q3) +
      " · IQR = " + numeroCorto(iqr) + " → límites [" + numeroCorto(li) + ", " + numeroCorto(ls) + "] → " +
      (fuera.length === 0 ? "sin outliers" : "outliers: " + escaparHTML(fuera.join(", "))) + "</div>";
  }

  html += "<div style='color:" + (atipicosZ.length ? "var(--color-aviso-texto)" : "var(--color-texto-marca)") + "; font-weight:600; margin-top:6px;'>Z-Score: " +
    (atipicosZ.length === 0 ? "ninguna observación pasa |Z| > " + numeroCorto(umbral) : "atípicos → " + escaparHTML(atipicosZ.join(", "))) + "</div>";
  html += "<div class='paso-nota'>Detectar un outlier no significa eliminarlo: si es real se conserva, si es error de digitación se corrige y si es sospechoso se investiga.</div>";
  return html;
}

// ---------- Selectores de centroides manuales (panel de parametros) ----------
function dibujarSelectoresIniciales() {
  var cont = document.getElementById("dash-iniciales-manual");
  if (!cont) return;
  var selAlg = document.getElementById("dash-select-algoritmo");
  var alg = selAlg ? selAlg.value : "kmeans";
  if (inicialesCluster.modo !== "manual" || alg === "jerarquico" || alg === "clara") {
    cont.style.display = "none";
    cont.innerHTML = "";
    return;
  }

  var vars = obtenerVariablesPrincipales();
  var info = obtenerDatosCluster(vars);
  var n = info.matriz.length;
  if (n === 0) {
    cont.style.display = "block";
    cont.innerHTML = "<p class='dash-iniciales-ayuda'>No hay datos completos.</p>";
    return;
  }
  var config = leerParametrosDashboard(n);
  var indices = obtenerIndicesIniciales(n, config.k);
  var letra = usaMedoides(config.algoritmo) ? "M" : "C";

  var html = "<p class='dash-iniciales-ayuda'>Elige qué observación es cada " + (letra === "M" ? "medoide" : "centroide") + " inicial:</p>";
  for (var c = 0; c < config.k; c++) {
    html += "<label class='dash-iniciales-fila'>" + letra + (c + 1) + " <select onchange='elegirInicial(" + c + ", this.value)'>";
    for (var i = 0; i < n; i++) {
      html += "<option value='" + i + "'" + (indices[c] === i ? " selected" : "") + ">" + escaparHTML(info.etiquetas[i]) + " " + textoPunto(info.matriz[i]) + "</option>";
    }
    html += "</select></label>";
  }
  cont.innerHTML = html;
  cont.style.display = "block";
}

function elegirInicial(posicion, valor) {
  var vars = obtenerVariablesPrincipales();
  var n = obtenerDatosCluster(vars).matriz.length;
  var k = leerParametrosDashboard(n).k;
  var indices = obtenerIndicesIniciales(n, k).slice();
  var nuevo = Number(valor);

  // si ya estaba elegido en otra posicion, los intercambiamos para que no se repita
  var otra = indices.indexOf(nuevo);
  if (otra !== -1 && otra !== posicion) indices[otra] = indices[posicion];
  indices[posicion] = nuevo;

  inicialesCluster.manuales = indices;
  ejecutarClusteringDashboard();
}

// ---------- Elegir K: costo y silueta para K = 2, 3, 4, ... ----------
function analizarEleccionK() {
  reiniciarAzar();
  var vars = obtenerVariablesPrincipales();
  var info = prepararDatosCluster(vars);
  var n = info.matriz.length;
  if (n < 3) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("Se necesitan al menos 3 observaciones completas.", "error");
    return;
  }
  var config = leerParametrosDashboard(n);
  var kMax = Math.min(8, n - 1);
  // se corre una vez por cada K (de 2 a kMax); como el usuario lo pidio, se vuelve a preguntar
  respuestaCalculoLento = {};
  if (!confirmarCalculoLento(n, config, kMax - 1)) return;
  var conCostoJ = usaMedoides(config.algoritmo);
  // los que empiezan al azar se corren 10 veces; PAM (BUILD) y el jerarquico dan siempre lo mismo
  var intentos = (config.algoritmo === "pam" || config.algoritmo === "jerarquico") ? 1 : 10;
  var nombreAlg = { kmeans: "K-Means", kmedoids: "K-Medoids", pam: "PAM", clara: "CLARA", jerarquico: "Jerárquico" }[config.algoritmo] || config.algoritmo;

  var filas = [];
  var mejorK = null;
  var mejorS = -2;
  var listaK = [], listaCosto = [], listaSil = [];
  for (var k = 2; k <= kMax; k++) {
    var mejor = null;
    for (var intento = 0; intento < intentos; intento++) {
      var configK = {};
      for (var clave in config) configK[clave] = config[clave];
      configK.k = k;
      if (configK.claraTamano < k) configK.claraTamano = Math.min(n, k + 2);
      var res = correrAlgoritmo(info.matriz, k, configK, null);
      if (!res) continue;
      var costo = conCostoJ ? res.costoTotal : res.wcss;
      if (!mejor || costo < mejor.costo) mejor = { res: res, costo: costo };
    }
    if (!mejor) continue;
    var sil = calcularSilueta(info.matriz, mejor.res.asignaciones, config.distancia, config.q);
    var s = sil ? sil.promedio : null;
    var db = indiceDaviesBouldin(info.matriz, mejor.res.asignaciones, k);
    var ch = indiceCalinskiHarabasz(info.matriz, mejor.res.asignaciones, k);
    if (s !== null && s > mejorS) { mejorS = s; mejorK = k; }
    listaK.push(k);
    listaCosto.push(mejor.costo);
    listaSil.push(s === null ? 0 : s);
    filas.push([String(k), numeroCorto(mejor.costo, 3), s === null ? "—" : numeroCorto(s, 3),
      db ? numeroCorto(db.valor, 3) : "—", ch && ch.valor !== null ? numeroCorto(ch.valor, 2) : "—", interpretarSilueta(s)]);
  }

  limpiarResultados();
  mostrarTituloResultado("Elegir K con " + nombreAlg + ": costo, silueta, Davies-Bouldin y Calinski-Harabasz");
  mostrarParrafo("Variables: " + info.nombres.join(", ") + " · " + n + " observaciones · distancia " + config.distancia +
    (info.estandarizado ? " · datos estandarizados (Z)." : "."));
  if (intentos > 1) mostrarParrafo("Como el inicio es al azar, para cada K el algoritmo se corrió " + intentos + " veces y se guardó el resultado de menor costo.");
  mostrarTabla(["K", conCostoJ ? "Costo total J" : "SCDC", "Silueta (mayor mejor)", "Davies-Bouldin (menor mejor)", "Calinski-Harabasz (mayor mejor)", "Interpretación"], filas);
  mostrarParrafo("El costo siempre baja cuando K aumenta; conviene fijarse dónde deja de bajar mucho (el \"codo\"). Un costo menor no basta: también hay que mirar la separación.");
  if (listaK.length > 1 && typeof dibujarLineaPuntos === "function") {
    // codo: el K mas alejado de la recta que une el primer y el ultimo costo
    var kCodo = listaK[0], dMax = -1;
    for (var c = 0; c < listaK.length; c++) {
      var x1 = 0, y1 = listaCosto[0], x2 = listaK.length - 1, y2 = listaCosto[listaK.length - 1];
      var dist = Math.abs((y2 - y1) * c - (x2 - x1) * listaCosto[c] + x2 * y1 - y2 * x1);
      if (dist > dMax) { dMax = dist; kCodo = listaK[c]; }
    }
    mostrarGrafico(dibujarLineaPuntos(listaK, listaCosto, "Método del codo", "Número de clústeres K", conCostoJ ? "Costo total J" : "SCDC (WCSS)",
      { marcarX: kCodo, textoMarca: "codo: K = " + kCodo }));
    mostrarGrafico(dibujarLineaPuntos(listaK, listaSil, "Silueta promedio según K", "Número de clústeres K", "Silueta promedio",
      { marcarX: mejorK, textoMarca: "mayor silueta: K = " + mejorK }));
    mostrarParrafo("Codo sugerido: K = " + kCodo + " (donde la curva deja de bajar fuerte). Mayor silueta: K = " + mejorK + ".");
  }
  if (mejorK !== null) {
    mostrarInterpretacion("La mayor silueta promedio se obtiene con K = " + mejorK + " (s = " + numeroCorto(mejorS, 3) + ", " + interpretarSilueta(mejorS) + ").");
  }
  cambiarTabResolucion("reporte");
}

// SEMANAS 11, 13 y 15: jerarquico, PAM (BUILD + SWAP), CLARA y evaluacion

// Colores de los grupos (los mismos de las pastillas de la tabla de resultados)
var COLORES_GRUPOS_CLARO = ["#0369a1", "#047857", "#b45309", "#7e22ce", "#be123c", "#0f766e", "#4d7c0f", "#9d174d"];
// en modo oscuro los mismos colores pero mas claros, para que se lean sobre el fondo oscuro
var COLORES_GRUPOS_OSCURO = ["#7dd3fc", "#6ee7b7", "#fcd34d", "#d8b4fe", "#fda4af", "#5eead4", "#bef264", "#f9a8d4"];
var COLORES_GRUPOS = COLORES_GRUPOS_CLARO;

function elegirColoresGrupos() {
  var raiz = document.documentElement;
  var oscuro = raiz && raiz.classList && raiz.classList.contains("tema-oscuro");
  COLORES_GRUPOS = oscuro ? COLORES_GRUPOS_OSCURO : COLORES_GRUPOS_CLARO;
}
elegirColoresGrupos();

// Matriz de distancias como tabla (solo si son pocos datos, si no no se lee)
function matrizDistanciasHTML(D, etiquetas) {
  if (D.length > 12) return "<div class='paso-nota'>La matriz de distancias tiene " + D.length + "×" + D.length + " valores; se muestra solo con 12 observaciones o menos.</div>";
  var html = "<table class='paso-tabla'><tr><th></th>";
  for (var c = 0; c < D.length; c++) html += "<th>" + escaparHTML(etiquetas[c]) + "</th>";
  html += "</tr>";
  for (var f = 0; f < D.length; f++) {
    html += "<tr><th>" + escaparHTML(etiquetas[f]) + "</th>";
    for (var c2 = 0; c2 < D.length; c2++) html += "<td>" + numeroCorto(D[f][c2]) + "</td>";
    html += "</tr>";
  }
  return html + "</table>";
}

function nombresDe(indices, etiquetas) {
  var lista = [];
  for (var i = 0; i < indices.length; i++) lista.push(etiquetas[indices[i]]);
  return escaparHTML(lista.join(", "));
}

// Tabla final: cluster · integrantes · medoide · costo del grupo
function tablaGruposMedoides(res, etiquetas) {
  var html = "<table class='paso-tabla'><tr><th>Cluster</th><th>Integrantes</th><th>Medoide</th><th>Costo</th></tr>";
  for (var g = 0; g < res.k; g++) {
    var miembros = [];
    for (var i = 0; i < res.asignaciones.length; i++) if (res.asignaciones[i] === g) miembros.push(i);
    html += "<tr><td>C" + (g + 1) + "</td><td>" + nombresDe(miembros, etiquetas) + "</td><td>" + escaparHTML(etiquetas[res.indicesMedoides[g]]) +
      "</td><td>" + numeroCorto(res.costoPorGrupo[g]) + "</td></tr>";
  }
  return html + "</table>";
}

// ---------- PAM paso a paso (Semana 13) ----------
function pasoAPasoPAM(calc) {
  var res = calc.res;
  var et = calc.etiquetas;
  var k = res.k;
  var html = "<div><strong>Paso 1:</strong> K = " + k + " · matriz de distancias entre todos los objetos:</div>";
  html += matrizDistanciasHTML(res.D, et);

  // FASE 1: BUILD
  html += "<div class='paso-iter'>Fase 1: BUILD</div>";
  if (!res.build) {
    html += "<div>Medoides iniciales elegidos por el usuario: <strong>" + nombresDe(res.medoidesIniciales, et) +
      "</strong> (se salta BUILD, como en el ejemplo de clase).</div>";
  } else {
    for (var b = 0; b < res.build.length; b++) {
      var paso = res.build[b];
      // ordenamos los candidatos para mostrar los mejores primero
      var cands = paso.candidatos.slice().sort(function (x, y) { return x.costo - y.costo; });
      var muestra = [];
      for (var c = 0; c < cands.length && c < 6; c++) muestra.push(escaparHTML(et[cands[c].indice]) + " = " + numeroCorto(cands[c].costo));
      if (b === 0) {
        html += "<div>Primer medoide: el objeto con menor suma de distancias a todos → " + muestra.join(" · ") + (cands.length > 6 ? " ..." : "") + "</div>";
      } else {
        html += "<div>Medoide " + (b + 1) + ": el objeto que deja el menor costo total → " + muestra.join(" · ") + (cands.length > 6 ? " ..." : "") + "</div>";
      }
      html += "<div class='paso-linea paso-sangria paso-elegido'>Se elige " + escaparHTML(et[paso.elegido]) + " (costo " + numeroCorto(paso.costo) + ")</div>";
    }
  }

  // FASE 2: SWAP
  html += "<div class='paso-iter'>Fase 2: SWAP</div>";
  for (var s = 0; s < res.swap.length && s < 4; s++) {
    var it = res.swap[s];
    var partes = [];
    for (var g = 0; g < it.porGrupo.length; g++) partes.push(numeroCorto(it.porGrupo[g]));
    html += "<div>Iteración " + (s + 1) + ": medoides " + nombresDe(it.medoides, et) + " → costo J = " + partes.join(" + ") + " = <strong>" + numeroCorto(it.costo) + "</strong></div>";

    // se muestran los intercambios ordenados por costo (los 10 mejores si son muchos)
    var pruebas = it.pruebas.slice().sort(function (x, y) { return x.costo - y.costo; });
    html += "<table class='paso-tabla'><tr><th>Sale</th><th>Entra</th><th>Costo nuevo</th><th>¿Mejora?</th></tr>";
    for (var p = 0; p < pruebas.length && p < 10; p++) {
      var mejora = pruebas[p].costo < it.costo - 1e-12;
      html += "<tr" + (it.mejor && pruebas[p].sale === it.mejor.sale && pruebas[p].entra === it.mejor.entra ? " class='paso-fila-elegida'" : "") + "><td>" +
        escaparHTML(et[pruebas[p].sale]) + "</td><td>" + escaparHTML(et[pruebas[p].entra]) + "</td><td>" + numeroCorto(pruebas[p].costo) +
        "</td><td>" + (mejora ? "Sí" : "No") + "</td></tr>";
    }
    html += "</table>";
    if (pruebas.length > 10) html += "<div class='paso-nota'>Se probaron " + pruebas.length + " intercambios; se muestran los 10 de menor costo.</div>";

    if (it.mejor) {
      html += "<div>Se acepta cambiar " + escaparHTML(et[it.mejor.sale]) + " por " + escaparHTML(et[it.mejor.entra]) + " (el costo baja a " + numeroCorto(it.mejor.costo) + ").</div>";
    } else {
      html += "<div class='paso-fin'>Ningún intercambio baja el costo → los medoides ya son óptimos.</div>";
    }
  }

  html += tablaGruposMedoides(res, et);
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Costo total J = <strong>" + numeroCorto(res.costoTotal) + "</strong></div>";
  return html;
}

// ---------- CLARA paso a paso (Semanas 13 y 15) ----------
function pasoAPasoCLARA(calc) {
  var res = calc.res;
  var et = calc.etiquetas;
  var html = "<div><strong>Paso 1:</strong> se sacan " + res.muestras.length + " muestras de " + res.tamano + " objetos (de " + res.n + ").</div>";
  html += "<div><strong>Paso 2:</strong> se aplica PAM a cada muestra y con sus medoides se asignan <strong>todos</strong> los objetos.</div>";

  html += "<table class='paso-tabla'><tr><th>Muestra</th><th>Objetos</th><th>Medoides</th><th>Costo en la muestra</th><th>Costo total (toda la base)</th></tr>";
  for (var m = 0; m < res.muestras.length; m++) {
    var mu = res.muestras[m];
    html += "<tr" + (m === res.mejorMuestra ? " class='paso-fila-elegida'" : "") + "><td>" + (m + 1) + "</td><td>" + nombresDe(mu.indices, et) +
      "</td><td>" + nombresDe(mu.medoides, et) + "</td><td>" + numeroCorto(mu.costoMuestra) + "</td><td>" + numeroCorto(mu.costoTotal) + "</td></tr>";
  }
  html += "</table>";
  html += "<div><strong>Paso 3:</strong> la mejor solución es la muestra " + (res.mejorMuestra + 1) + " porque tiene el menor costo total.</div>";
  html += tablaGruposMedoides(res, et);
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Costo total J = <strong>" + numeroCorto(res.costoTotal) + "</strong></div>";
  html += "<div class='paso-nota'>Las muestras son al azar: cada vez que se presiona EJECUTAR pueden salir otras.</div>";
  return html;
}

// ---------- JERARQUICO paso a paso (Semana 11) ----------
function textoEnlace(enlace) {
  if (enlace === "simple") return "Enlace simple: distancia mínima entre los elementos de los dos grupos";
  if (enlace === "completo") return "Enlace completo: distancia máxima entre los elementos de los dos grupos";
  if (enlace === "ward") return "Ward: el menor aumento de la suma de cuadrados dentro de los grupos";
  return "Enlace promedio: promedio de las distancias entre todos los pares de los dos grupos";
}

function nombreGrupo(miembros, etiquetas) {
  return "{" + nombresDe(miembros, etiquetas) + "}";
}

function pasoAPasoJerarquico(calc) {
  var res = calc.res;
  var et = calc.etiquetas;
  var html = "";

  if (res.tipo === "divisivo") {
    html += "<div><strong>Paso 1:</strong> todas las observaciones empiezan en un solo cluster: " + nombreGrupo(res.arbol.miembros, et) + "</div>";
    html += "<div><strong>Paso 2:</strong> matriz de distancias:</div>" + matrizDistanciasHTML(res.D, et);
    for (var p = 0; p < res.pasos.length && p < 6; p++) {
      var pd = res.pasos[p];
      html += "<div class='paso-iter'>División " + (p + 1) + "</div>";
      html += "<div>Grupo más heterogéneo: " + nombreGrupo(pd.dividido, et) + " (diámetro " + numeroCorto(pd.diametro) + ")</div>";
      var proms = [];
      for (var q = 0; q < pd.promedios.length && q < 8; q++) proms.push(escaparHTML(et[pd.promedios[q].indice]) + " = " + numeroCorto(pd.promedios[q].promedio));
      html += "<div class='paso-linea'>Distancia promedio a los demás: " + proms.join(" · ") + (pd.promedios.length > 8 ? " ..." : "") + "</div>";
      html += "<div>El más diferente es <strong>" + escaparHTML(et[pd.primero]) + "</strong> y empieza el grupo nuevo.</div>";
      if (pd.movidos.length > 0) {
        var mov = [];
        for (var mv = 0; mv < pd.movidos.length; mv++) mov.push(escaparHTML(et[pd.movidos[mv].indice]) + " (diferencia " + numeroCorto(pd.movidos[mv].diferencia) + ")");
        html += "<div class='paso-linea'>Se pasan al grupo nuevo los que están más cerca de él: " + mov.join(", ") + "</div>";
      }
      html += "<div>Resultado: " + nombreGrupo(pd.quedan, et) + " y " + nombreGrupo(pd.salen, et) + "</div>";
    }
    if (res.pasos.length > 6) html += "<div class='paso-nota'>... se hicieron " + res.pasos.length + " divisiones hasta separar todas las observaciones.</div>";
  } else {
    html += "<div><strong>Paso 1:</strong> cada observación empieza como un cluster: " + res.n + " clusters.</div>";
    html += "<div><strong>Paso 2:</strong> matriz de distancias:</div>" + matrizDistanciasHTML(res.D, et);
    html += "<div><strong>Pasos 3 a 6:</strong> se unen los dos grupos más cercanos (" + textoEnlace(res.enlace).toLowerCase() + ") y se actualiza la matriz.</div>";

    html += "<table class='paso-tabla'><tr><th>Unión</th><th>Se unen</th><th>" + (res.enlace === "ward" ? "Aumento de SC" : "Distancia") + "</th><th>Grupos que quedan</th></tr>";
    for (var u = 0; u < res.pasos.length && u < 30; u++) {
      var pa = res.pasos[u];
      var quedan = res.n - (u + 1);
      html += "<tr" + (quedan === res.k ? " class='paso-fila-elegida'" : "") + "><td>" + (u + 1) + "</td><td>" + nombreGrupo(pa.unidoA, et) + " + " + nombreGrupo(pa.unidoB, et) +
        "</td><td>" + numeroCorto(pa.distancia) + "</td><td>" + quedan + "</td></tr>";
    }
    html += "</table>";

    // la matriz actualizada despues de la primera union (si es chica)
    if (res.pasos[1] && res.pasos[1].tabla) {
      var siguiente = res.pasos[1];
      var nombres = [];
      for (var g = 0; g < siguiente.gruposAntes.length; g++) nombres.push(nombreGrupo(siguiente.gruposAntes[g], et));
      html += "<div><strong>Paso 5:</strong> matriz actualizada después de la primera unión:</div>";
      html += "<table class='paso-tabla'><tr><th></th>";
      for (var c = 0; c < nombres.length; c++) html += "<th>" + nombres[c] + "</th>";
      html += "</tr>";
      for (var f = 0; f < nombres.length; f++) {
        html += "<tr><th>" + nombres[f] + "</th>";
        for (var c2 = 0; c2 < nombres.length; c2++) html += "<td>" + numeroCorto(siguiente.tabla[f][c2]) + "</td>";
        html += "</tr>";
      }
      html += "</table>";
    }
  }

  // dendrograma con el corte en K
  html += "<div><strong>Dendrograma</strong> (la línea punteada es el corte que deja K = " + res.k + " grupos):</div>";
  html += "<div class='dend-contenedor'>" + dibujarDendrogramaSVG(res.arbol, et, res.asignaciones, res.alturaCorte, COLORES_GRUPOS) + "</div>";

  var grupos = armarGrupos(res.asignaciones, et, res.k);
  var textoGrupos = [];
  for (var gr = 0; gr < grupos.length; gr++) textoGrupos.push("C" + (gr + 1) + " = {" + escaparHTML(grupos[gr].join(", ")) + "}");
  html += "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:6px;'>Corte en K = " + res.k + ": " + textoGrupos.join(" · ") + "</div>";
  return html;
}

// ---------- EVALUACION DE LA CALIDAD (Semana 15) ----------
function cuerpoEvaluacion(calc) {
  if (!calc || !calc.res) return "<div>No se pudo calcular el clúster.</div>";
  var k = calc.res.k;
  if (k < 2) return "<div>Con K = 1 no se puede evaluar (se necesitan al menos 2 grupos).</div>";
  var asig = calc.res.asignaciones;
  var et = calc.etiquetas;

  var sil = calcularSilueta(calc.matriz, asig, calc.config.distancia, calc.config.q);
  var db = indiceDaviesBouldin(calc.matriz, asig, k);
  var ch = indiceCalinskiHarabasz(calc.matriz, asig, k);

  var html = "<table class='paso-tabla'><tr><th>Métrica</th><th>¿Qué evalúa?</th><th>Valor</th><th>Interpretación</th></tr>";
  html += "<tr><td>Silhouette</td><td>Cohesión y separación</td><td>" + (sil ? numeroCorto(sil.promedio, 3) : "—") + "</td><td>Mayor es mejor · " + (sil ? interpretarSilueta(sil.promedio) : "—") + "</td></tr>";
  html += "<tr><td>Davies-Bouldin</td><td>Similitud entre clusters</td><td>" + (db ? numeroCorto(db.valor, 3) : "—") + "</td><td>Menor es mejor</td></tr>";
  html += "<tr><td>Calinski-Harabasz</td><td>Separación respecto a la dispersión interna</td><td>" + (ch && ch.valor !== null ? numeroCorto(ch.valor, 2) : "—") + "</td><td>Mayor es mejor</td></tr>";
  var costo = calc.res.costoTotal !== undefined ? calc.res.costoTotal : calc.res.wcss;
  if (costo !== undefined) {
    html += "<tr><td>" + (calc.res.costoTotal !== undefined ? "Costo total J" : "SCDC") + "</td><td>" + (calc.res.costoTotal !== undefined ? "Suma de distancias a los medoides" : "Suma de cuadrados dentro de los grupos") +
      "</td><td>" + numeroCorto(costo, 2) + "</td><td>Menor es mejor</td></tr>";
  }
  html += "</table>";

  if (db) {
    var textoS = [];
    for (var c = 0; c < k; c++) textoS.push("S" + (c + 1) + " = " + numeroCorto(db.S[c]));
    html += "<div><strong>Davies-Bouldin:</strong> distancia promedio de cada grupo a su centroide: " + textoS.join(" · ") + "</div>";
    var textoR = [];
    for (var m = 0; m < db.maximos.length; m++) {
      textoR.push("C" + (m + 1) + ": máx R con C" + (db.maximos[m].con + 1) + " = " + numeroCorto(db.maximos[m].R, 3));
    }
    html += "<div class='paso-linea'>Rᵢⱼ = (Sᵢ + Sⱼ) / d(cᵢ, cⱼ) → " + textoR.join(" · ") + " → DB = promedio = <strong>" + numeroCorto(db.valor, 3) + "</strong></div>";
  }
  if (ch && ch.valor !== null) {
    html += "<div><strong>Calinski-Harabasz:</strong> B = " + numeroCorto(ch.B) + " (entre grupos) · W = " + numeroCorto(ch.W) + " (dentro de los grupos)</div>";
    html += "<div class='paso-linea'>CH = [" + numeroCorto(ch.B) + " / (" + k + " - 1)] / [" + numeroCorto(ch.W) + " / (" + calc.matriz.length + " - " + k + ")] = <strong>" + numeroCorto(ch.valor, 2) + "</strong></div>";
  }
  html += "<div class='paso-nota'>Un costo menor no garantiza por sí solo un mejor agrupamiento: también hay que mirar la separación (silueta) y si los grupos se pueden interpretar.</div>";
  return html;
}
