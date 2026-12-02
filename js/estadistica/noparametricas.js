// Pruebas no parametricas y remuestreo
// - Mann-Whitney U: compara dos grupos usando rangos (no necesita normalidad)
// - Kruskal-Wallis H: compara tres o mas grupos usando rangos
// - Bootstrap: intervalo de confianza de la media remuestreando los datos

// Generador de numeros al azar con semilla (congruencial lineal):
// con la misma semilla siempre salen los mismos numeros, asi el resultado se puede repetir.
function crearAleatorio(semilla) {
  var estado = semilla >>> 0;
  return function () {
    estado = (1664525 * estado + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

// Junta todos los valores, los ordena y le da a cada uno su rango (empates = rango promedio).
// Devuelve los rangos por grupo y la suma de (t³ - t) de los empates.
function rangosPorGrupo(grupos) {
  var todos = [];
  for (var g = 0; g < grupos.length; g++) {
    for (var i = 0; i < grupos[g].length; i++) todos.push({ valor: grupos[g][i], grupo: g });
  }
  todos.sort(function (a, b) { return a.valor - b.valor; });
  var N = todos.length;
  var sumaEmpates = 0;
  var j = 0;
  while (j < N) {
    var k = j;
    while (k + 1 < N && todos[k + 1].valor === todos[j].valor) k++;
    var rango = (j + 1 + k + 1) / 2;
    for (var m = j; m <= k; m++) todos[m].rango = rango;
    var t = k - j + 1;
    if (t > 1) sumaEmpates += t * t * t - t;
    j = k + 1;
  }
  var rangos = [];
  for (var g2 = 0; g2 < grupos.length; g2++) rangos.push([]);
  for (var n = 0; n < N; n++) rangos[todos[n].grupo].push({ valor: todos[n].valor, rango: todos[n].rango });
  return { rangos: rangos, sumaEmpates: sumaEmpates, N: N };
}

// ---- Mann-Whitney U (aproximacion normal con correccion de continuidad y empates) ----
function pruebaMannWhitney(x, y) {
  var n1 = x.length;
  var n2 = y.length;
  if (n1 < 1 || n2 < 1) return null;
  var info = rangosPorGrupo([x, y]);
  var N = n1 + n2;

  var R1 = 0;
  for (var i = 0; i < info.rangos[0].length; i++) R1 += info.rangos[0][i].rango;
  var R2 = 0;
  for (var j = 0; j < info.rangos[1].length; j++) R2 += info.rangos[1][j].rango;

  var U1 = R1 - n1 * (n1 + 1) / 2;
  var U2 = n1 * n2 - U1;
  var U = Math.min(U1, U2);
  var mu = n1 * n2 / 2;
  var varianza = n1 * n2 / 12 * ((N + 1) - info.sumaEmpates / (N * (N - 1)));
  var z = 0;
  var p = 1;
  if (varianza > 0) {
    z = (Math.abs(U1 - mu) - 0.5) / Math.sqrt(varianza);
    if (z < 0) z = 0;
    p = 2 * (1 - normalCDF(z));
  }
  return {
    n1: n1, n2: n2, R1: R1, R2: R2, U1: U1, U2: U2, U: U, mu: mu,
    varianza: varianza, z: z, p: Math.max(0, Math.min(1, p)), rangos: info.rangos
  };
}

// ---- Kruskal-Wallis H ----
// H = 12 / (N(N+1)) · Σ Rᵢ² / nᵢ − 3(N+1), corregido por empates: H / C, C = 1 − Σ(t³ − t) / (N³ − N)
function pruebaKruskalWallis(grupos) {
  var validos = grupos.filter(function (g) { return g.length > 0; });
  var k = validos.length;
  if (k < 2) return null;
  var info = rangosPorGrupo(validos);
  var N = info.N;

  var sumas = [];
  var termino = 0;
  for (var g = 0; g < k; g++) {
    var R = 0;
    for (var i = 0; i < info.rangos[g].length; i++) R += info.rangos[g][i].rango;
    sumas.push(R);
    termino += R * R / validos[g].length;
  }
  var Hsin = 12 / (N * (N + 1)) * termino - 3 * (N + 1);
  var C = 1 - info.sumaEmpates / (Math.pow(N, 3) - N);
  var H = C > 0 ? Hsin / C : Hsin;
  var gl = k - 1;
  var p = chiCuadradoCola(H, gl);
  return { k: k, N: N, sumas: sumas, tamanos: validos.map(function (v) { return v.length; }), Hsin: Hsin, C: C, H: H, gl: gl, p: p };
}

// logGamma esta en inferencia.js (se carga antes)

// P(χ² > x) con gl grados de libertad = Q(gl/2, x/2) (gamma incompleta regularizada superior)
function chiCuadradoCola(x, gl) {
  var a = gl / 2;
  var xx = x / 2;
  if (xx <= 0) return 1;
  var lg = logGamma(a);
  if (xx < a + 1) {
    // serie
    var ap = a;
    var suma = 1 / a;
    var del = suma;
    for (var n = 1; n < 500; n++) {
      ap++;
      del *= xx / ap;
      suma += del;
      if (Math.abs(del) < Math.abs(suma) * 1e-14) break;
    }
    return Math.max(0, Math.min(1, 1 - suma * Math.exp(-xx + a * Math.log(xx) - lg)));
  }
  // fraccion continua
  var b = xx + 1 - a;
  var c = 1 / 1e-300;
  var d = 1 / b;
  var h = d;
  for (var i = 1; i < 500; i++) {
    var an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    var delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) break;
  }
  return Math.max(0, Math.min(1, Math.exp(-xx + a * Math.log(xx) - lg) * h));
}

// ---- Bootstrap: intervalo percentil de la media ----
// Se sacan B muestras con reemplazo del mismo tamaño, se calcula la media de cada una
// y el intervalo son los percentiles (1-nivel)/2 y 1-(1-nivel)/2 de esas medias.
function bootstrapMedia(valores, nivel, B, semilla) {
  var n = valores.length;
  if (n < 2) return null;
  var azar = crearAleatorio(semilla);
  var medias = [];
  for (var b = 0; b < B; b++) {
    var suma = 0;
    for (var i = 0; i < n; i++) suma += valores[Math.floor(azar() * n)];
    medias.push(suma / n);
  }
  medias.sort(function (a, c) { return a - c; });
  var alfa = 1 - nivel;
  return {
    estimacion: media(valores),
    inferior: cuantil(medias, alfa / 2),
    superior: cuantil(medias, 1 - alfa / 2),
    errorEstandar: desviacionMuestral(medias),
    nivel: nivel, B: B, semilla: semilla, n: n
  };
}

// ---- Mostrar en el reporte ----
function mostrarMannWhitney(nombre1, nombre2, res) {
  limpiarResultados();
  mostrarTituloResultado("Prueba U de Mann-Whitney");
  mostrarParrafo("Grupos: " + nombre1 + " (n₁ = " + res.n1 + ") y " + nombre2 + " (n₂ = " + res.n2 + "). H₀: las dos distribuciones son iguales.");
  mostrarKPIs([
    { etiqueta: "U", valor: formatearNumero(res.U, 2), icono: "prueba" },
    { etiqueta: "z", valor: formatearNumero(res.z, 3), icono: "prueba" },
    { etiqueta: "p-valor", valor: formatearNumero(res.p, 4), icono: "prueba" }
  ]);
  mostrarSubtitulo("Paso 1: rangos de todos los datos juntos (empates = rango promedio)");
  var filas = [];
  for (var g = 0; g < 2; g++) {
    for (var i = 0; i < res.rangos[g].length && filas.length < 40; i++) {
      filas.push([g === 0 ? nombre1 : nombre2, formatearNumero(res.rangos[g][i].valor, 2), formatearNumero(res.rangos[g][i].rango, 1)]);
    }
  }
  mostrarTabla(["Grupo", "Valor", "Rango"], filas);
  mostrarSubtitulo("Paso 2: estadístico U");
  mostrarTabla(["Cálculo", "Valor"], [
    ["R₁ (suma de rangos de " + nombre1 + ")", formatearNumero(res.R1, 1)],
    ["U₁ = R₁ − n₁(n₁ + 1) / 2", formatearNumero(res.U1, 1)],
    ["U₂ = n₁·n₂ − U₁", formatearNumero(res.U2, 1)],
    ["U = mín(U₁, U₂)", formatearNumero(res.U, 1)],
    ["μ = n₁·n₂ / 2", formatearNumero(res.mu, 2)],
    ["σ² (con corrección por empates)", formatearNumero(res.varianza, 4)],
    ["z = (|U₁ − μ| − 0.5) / σ", formatearNumero(res.z, 4)],
    ["p-valor (bilateral)", formatearNumero(res.p, 4)]
  ]);
  mostrarDecision(res.p, 1 - obtenerNivel(), "Hay diferencia significativa entre los grupos.", "No hay evidencia de diferencia entre los grupos.");
  mostrarParrafo("Se usa la aproximación normal; con muestras muy pequeñas el valor exacto puede diferir.");
}

function mostrarKruskalWallis(nombres, res) {
  limpiarResultados();
  mostrarTituloResultado("Prueba H de Kruskal-Wallis");
  mostrarParrafo("Grupos: " + nombres.join(", ") + " (N = " + res.N + "). H₀: todos los grupos vienen de la misma distribución.");
  mostrarKPIs([
    { etiqueta: "H", valor: formatearNumero(res.H, 3), icono: "prueba" },
    { etiqueta: "gl", valor: String(res.gl), icono: "conteo" },
    { etiqueta: "p-valor", valor: formatearNumero(res.p, 4), icono: "prueba" }
  ]);
  var filas = [];
  for (var g = 0; g < res.k; g++) {
    filas.push([nombres[g], String(res.tamanos[g]), formatearNumero(res.sumas[g], 1), formatearNumero(res.sumas[g] * res.sumas[g] / res.tamanos[g], 2)]);
  }
  mostrarSubtitulo("Paso 1: suma de rangos de cada grupo");
  mostrarTabla(["Grupo", "nᵢ", "Rᵢ", "Rᵢ² / nᵢ"], filas);
  mostrarSubtitulo("Paso 2: estadístico H");
  mostrarTabla(["Cálculo", "Valor"], [
    ["H = 12 / (N(N + 1)) · Σ Rᵢ²/nᵢ − 3(N + 1)", formatearNumero(res.Hsin, 4)],
    ["C = 1 − Σ(t³ − t) / (N³ − N) (empates)", formatearNumero(res.C, 4)],
    ["H corregido = H / C", formatearNumero(res.H, 4)],
    ["gl = k − 1", String(res.gl)],
    ["p-valor = P(χ² > H)", formatearNumero(res.p, 4)]
  ]);
  mostrarDecision(res.p, 1 - obtenerNivel(), "Al menos un grupo es diferente.", "No hay evidencia de diferencia entre los grupos.");
}

function mostrarBootstrap(nombre, res) {
  limpiarResultados();
  mostrarTituloResultado("Intervalo bootstrap de la media: " + nombre);
  mostrarKPIs([
    { etiqueta: "Media", valor: formatearNumero(res.estimacion, 3), icono: "centro" },
    { etiqueta: "Límite inferior", valor: formatearNumero(res.inferior, 3), icono: "intervalo" },
    { etiqueta: "Límite superior", valor: formatearNumero(res.superior, 3), icono: "intervalo" }
  ]);
  mostrarSubtitulo("Procedimiento");
  mostrarTabla(["Paso", "Detalle"], [
    ["1. Muestras", res.B + " muestras con reemplazo de tamaño n = " + res.n],
    ["2. Medias", "Se calcula la media de cada muestra"],
    ["3. Percentiles", "Percentil " + formatearNumero((1 - res.nivel) / 2 * 100, 1) + " % y " + formatearNumero((1 + res.nivel) / 2 * 100, 1) + " % de las medias"],
    ["Error estándar bootstrap", formatearNumero(res.errorEstandar, 4)],
    ["Semilla", String(res.semilla) + " (con la misma semilla sale el mismo intervalo)"]
  ]);
  mostrarInterpretacion("Con " + Math.round(res.nivel * 100) + " % de confianza, la media está entre " + formatearNumero(res.inferior, 3) + " y " + formatearNumero(res.superior, 3) + ".");
}
