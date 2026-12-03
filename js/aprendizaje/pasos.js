// Módulo de Resolución Paso a Paso y Controlador del Dashboard
// MultiStats / UNA FINESI - Formato Paso a Paso y Visualización

// CATALOGO DE FORMULAS
// Aqui estan todas las formulas que se pueden poner en la resolucion paso a paso.
// "activa" dice si se muestra o no, y el orden de la lista es el orden de las tarjetas.
// "grupo" es para los botones de filtro (Media, Varianza, Covarianza...).
var catalogoFormulas = [
  {
    id: "media", nombre: "Media y mediana", formula: "x̄ = Σxᵢ / n", grupo: "media", activa: true,
    descripcion: "La media es el promedio de los datos. La mediana es el valor del centro cuando se ordenan y no le afectan tanto los valores extremos."
  },
  {
    id: "varianza", nombre: "Varianza muestral", formula: "s² = Σ(xᵢ - x̄)² / (n - 1)", grupo: "varianza", activa: true,
    descripcion: "Mide qué tan alejados están los datos de la media. Se divide entre n - 1 porque trabajamos con una muestra."
  },
  {
    id: "desviacion", nombre: "Desviación estándar y cuartiles", formula: "s = √s²", grupo: "varianza", activa: true,
    descripcion: "La desviación está en las mismas unidades que los datos. Con los cuartiles sacamos el IQR y los límites para ver si hay atípicos."
  },
  {
    id: "outliers", nombre: "Detección de outliers (IQR y Z-Score)", formula: "Z = (xᵢ - μ) / σ → atípico si |Z| > umbral ; IQR: [Q₁ - 1.5·IQR , Q₃ + 1.5·IQR]", grupo: "varianza", activa: true, ancha: true,
    descripcion: "Un outlier se aleja mucho del resto y puede mover los centroides. Se revisa con el IQR y con el Z-Score (σ poblacional); el umbral |Z| se elige en el panel de parámetros."
  },
  {
    id: "covarianza", nombre: "Covarianza", formula: "Cov = Σ(xᵢ - x̄)(yᵢ - ȳ) / (n - 1)", grupo: "covarianza", activa: true,
    descripcion: "Dice si las dos variables se mueven juntas: positiva si suben juntas, negativa si una sube y la otra baja."
  },
  {
    id: "correlacion", nombre: "Correlación de Pearson", formula: "r = Cov / (sₓ · sy)", grupo: "correlacion", activa: true,
    descripcion: "Es la covarianza pero sin unidades, va de -1 a 1. Mientras más cerca de 1 o -1, más fuerte es la relación lineal."
  },
  {
    id: "cluster", nombre: "Clúster (K-Means, K-Medoids, PAM, CLARA o jerárquico)", formula: "d(p, C) = √Σ(pᵢ - cᵢ)²", grupo: "cluster", activa: true, ancha: true,
    descripcion: "Agrupa las observaciones en K grupos. Cada punto va al centroide más cercano y los centroides se recalculan hasta que ya no cambian."
  },
  {
    id: "silueta", nombre: "Coeficiente de silueta", formula: "s(i) = (b(i) - a(i)) / max(a(i), b(i))", grupo: "cluster", activa: true, ancha: true,
    descripcion: "Evalúa la cohesión (qué tan cerca están los de un mismo grupo) y la separación (qué tan lejos están los otros grupos). 0.70 a 1 buena separación · 0.50 a 0.69 razonable · 0.25 a 0.49 débil · cerca de 0 superpuestos · menor que 0 posible asignación incorrecta."
  },
  {
    id: "evaluacion", nombre: "Evaluación de la calidad (Davies-Bouldin y Calinski-Harabasz)", formula: "DB = (1/K) Σ máx (Sᵢ + Sⱼ) / d(cᵢ, cⱼ) ; CH = [B / (K - 1)] / [W / (n - K)]", grupo: "cluster", activa: true, ancha: true,
    descripcion: "Además de la silueta: Davies-Bouldin mide qué tan parecidos son los grupos entre sí (menor es mejor) y Calinski-Harabasz compara la separación entre grupos con la dispersión interna (mayor es mejor)."
  },
  // estas vienen apagadas, el usuario las agrega si las necesita
  {
    id: "cv", nombre: "Coeficiente de variación", formula: "CV = (s / x̄) · 100", grupo: "varianza", activa: false,
    descripcion: "Sirve para comparar la dispersión de variables con distintas unidades. Si es menor a 30% los datos se consideran homogéneos."
  },
  {
    id: "error", nombre: "Error estándar de la media", formula: "EE = s / √n", grupo: "varianza", activa: false,
    descripcion: "Indica cuánto podría cambiar la media si tomamos otra muestra del mismo tamaño."
  },
  {
    id: "asimetria", nombre: "Asimetría de Fisher", formula: "g₁ = n / ((n-1)(n-2)) · Σ((xᵢ - x̄) / s)³", grupo: "varianza", activa: false,
    descripcion: "Dice hacia dónde se cargan los datos: positiva es cola a la derecha, negativa es cola a la izquierda y cerca de 0 es simétrica."
  },
  {
    id: "curtosis", nombre: "Curtosis", formula: "g₂ = n(n+1) / ((n-1)(n-2)(n-3)) · Σ((xᵢ - x̄) / s)⁴ - 3(n-1)² / ((n-2)(n-3))", grupo: "varianza", activa: false,
    descripcion: "Mide qué tan puntiaguda es la distribución comparada con la normal (0 = como la normal)."
  },
  {
    id: "zscore", nombre: "Puntuación Z (estandarización)", formula: "zᵢ = (xᵢ - x̄) / s", grupo: "media", activa: false,
    descripcion: "Pasa los datos a media 0 y desviación 1. Se usa para comparar variables y antes de hacer el clúster."
  },
  {
    id: "regresion", nombre: "Recta de regresión", formula: "Ŷ = b₀ + b₁X ; b₁ = Cov / sₓ² ; b₀ = ȳ - b₁x̄", grupo: "correlacion", activa: false,
    descripcion: "Es la recta que mejor pasa por los puntos. b₁ dice cuánto cambia Y cuando X aumenta en 1."
  }
];

// copia del catalogo como estaba al inicio (para el boton Restablecer)
var catalogoOriginal = JSON.stringify(catalogoFormulas);

// Variables que eligio el usuario para X e Y (se guarda el nombre de la columna)
var variablesElegidas = { x: null, y: null };

function buscarColumnaPorNombre(nombre) {
  for (var c = 0; c < datos.columnas.length; c++) {
    if (datos.columnas[c].nombre === nombre) return datos.columnas[c];
  }
  return null;
}

// Columnas que el usuario saco del calculo (por nombre). Las demas numericas
// entran todas, asi una columna nueva se incluye sola apenas tiene numeros.
var variablesExcluidas = [];

function obtenerVariablesPrincipales() {
  var colEtiquetas = null;
  var numericas = [];

  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    if (col.tipo === "categorica" && !colEtiquetas) {
      colEtiquetas = col;
    } else if (col.tipo === "numerica" && variablesExcluidas.indexOf(col.nombre) === -1) {
      numericas.push(col);
    }
  }

  // primero vemos si el usuario eligio las variables en el panel de formulas
  var colX = null;
  var colY = null;
  if (variablesElegidas.x) {
    var elegidaX = buscarColumnaPorNombre(variablesElegidas.x);
    if (elegidaX && numericas.indexOf(elegidaX) !== -1) colX = elegidaX;
  }
  if (variablesElegidas.y) {
    var elegidaY = buscarColumnaPorNombre(variablesElegidas.y);
    if (elegidaY && numericas.indexOf(elegidaY) !== -1 && elegidaY !== colX) colY = elegidaY;
  }

  // si no eligio, se toman las primeras numericas en el orden de la tabla
  for (var i = 0; i < numericas.length; i++) {
    if (!colX && numericas[i] !== colY) colX = numericas[i];
    else if (!colY && numericas[i] !== colX) colY = numericas[i];
  }

  // todas las variables del calculo: primero X e Y, despues las demas en el orden de la tabla
  var variables = [];
  if (colX) variables.push(colX);
  if (colY) variables.push(colY);
  for (var v = 0; v < numericas.length; v++) {
    if (variables.indexOf(numericas[v]) === -1) variables.push(numericas[v]);
  }

  return { etiquetas: colEtiquetas, x: colX, y: colY, variables: variables };
}

// Saca o vuelve a meter una columna en el calculo
function usarVariable(nombre, usar) {
  var pos = variablesExcluidas.indexOf(nombre);
  if (usar && pos !== -1) variablesExcluidas.splice(pos, 1);
  if (!usar && pos === -1) {
    // tienen que quedar al menos 2 variables
    if (obtenerVariablesPrincipales().variables.length <= 1) {
      if (typeof window.mostrarToast === "function") window.mostrarToast("Se necesita al menos 1 variable en el cálculo.", "aviso");
      dibujarPanelFormulas();
      return;
    }
    variablesExcluidas.push(nombre);
  }
  aplicarCambioFormulas();
}

function usarVariablePorIndice(indice, usar) {
  if (datos.columnas[indice]) usarVariable(datos.columnas[indice].nombre, usar);
}

// Arma el HTML de una tarjeta con su numero, formula y descripcion
// formula y descripcion son opcionales (por ejemplo el cluster cambia si es K-Means o K-Medoids)
function armarTarjeta(item, numero, titulo, cuerpo, formula, descripcion, ancha) {
  var clase = (item.ancha || ancha) ? "dash-paso-card dash-paso-card--ancha" : "dash-paso-card";
  return "<div class='" + clase + "' data-paso='" + item.grupo + "'>" +
      "<div class='dash-paso-header'>" +
        "<span class='dash-paso-num'>" + numero + "</span>" +
        "<span class='dash-paso-titulo'>" + titulo + "</span>" +
      "</div>" +
      "<div class='dash-paso-formula'>" + (formula ? formula : item.formula) + "</div>" +
      "<div class='dash-paso-desc'>" + (descripcion ? descripcion : item.descripcion) + "</div>" +
      "<div class='dash-paso-cuerpo'>" + cuerpo + "</div>" +
    "</div>";
}

function redondear(num, dec) {
  if (num === null || num === undefined || isNaN(num)) return "—";
  if (dec === undefined) dec = 2;
  return Number(num).toFixed(dec);
}

// Genera el HTML y cálculos de las tarjetas paso a paso
// Trabaja con TODAS las variables numericas que estan en el calculo (no solo X e Y)
function actualizarResolucionPasoAPaso() {
  var contenedor = document.getElementById("dash-pasos-grid");
  if (!contenedor) return;

  var vars = obtenerVariablesPrincipales();
  if (!vars.x) {
    contenedor.innerHTML = "<p style='color:var(--color-texto-muted); padding:16px;'>Agrega al menos una variable numérica para ver la resolución paso a paso.</p>";
    return;
  }

  // filas completas en todas las variables (las mismas que usa el cluster)
  var info = obtenerDatosCluster(vars);
  var n = info.matriz.length;
  if (n < 2) {
    contenedor.innerHTML = "<p style='color:var(--color-texto-muted); padding:16px;'>Se necesitan al menos 2 filas con datos numéricos completos.</p>";
    return;
  }

  var etiquetas = info.etiquetas;
  var nombres = info.nombres;
  var p = nombres.length;

  // separamos los valores de cada variable (columna de la matriz)
  var valores = [];
  for (var j = 0; j < p; j++) {
    var colValores = [];
    for (var i = 0; i < n; i++) colValores.push(info.matriz[i][j]);
    valores.push(colValores);
  }

  // estadisticas de cada variable
  var est = [];
  for (var v = 0; v < p; v++) {
    var datosV = valores[v];
    var suma = 0;
    for (var a = 0; a < n; a++) suma += datosV[a];
    var m = suma / n;
    var cuad = [];
    var sumaCuad = 0;
    for (var b = 0; b < n; b++) {
      var dc = Math.pow(datosV[b] - m, 2);
      cuad.push(dc);
      sumaCuad += dc;
    }
    var s2 = sumaCuad / (n - 1);
    var s = Math.sqrt(s2);
    var q = cuartiles(datosV);
    var iqr = q.q3 - q.q1;
    var li = q.q1 - 1.5 * iqr;
    var ls = q.q3 + 1.5 * iqr;
    var fuera = 0;
    for (var t = 0; t < n; t++) {
      if (datosV[t] < li || datosV[t] > ls) fuera++;
    }
    est.push({
      nombre: nombres[v], valores: datosV, suma: suma, media: m, mediana: mediana(datosV), moda: moda(datosV),
      cuadrados: cuad, sumaCuad: sumaCuad, varianza: s2, desviacion: s,
      min: minimo(datosV), max: maximo(datosV), cv: (s / Math.abs(m)) * 100,
      q: q, iqr: iqr, li: li, ls: ls, fuera: fuera
    });
  }

  // X e Y son las dos primeras (las que se eligen en el panel de formulas)
  var ex = est[0];
  // con una sola variable (como el ejemplo de la Semana 15) no hay covarianza ni correlacion
  var unaVariable = p < 2;
  var ey = unaVariable ? est[0] : est[1];
  var x = ex.valores;
  var y = ey.valores;
  var nombreX = ex.nombre;
  var nombreY = ey.nombre;
  var mediaX = ex.media;
  var mediaY = ey.media;
  var sX = ex.desviacion;
  var sY = ey.desviacion;
  var varX = ex.varianza;

  // aqui se guarda lo que va dentro de cada tarjeta (por id del catalogo)
  var cuerpos = {};
  var titulos = {};
  var formulas = {};      // por si alguna tarjeta cambia su formula (ej: tipo de distancia)
  var descripciones = {};
  var anchas = {};         // tarjetas que ocupan toda la fila (ej: matrices con muchas variables)

  var notaVariables = p > 2 ? "<div class='paso-nota'>" + p + " variables en el cálculo: " + escaparHTML(nombres.join(", ")) + "</div>" : "";
  // si hay filas con alguna celda vacia, no entran (se avisa para que no sea sorpresa)
  if (n < datos.filas) {
    notaVariables += "<div class='paso-nota' style='color:var(--color-aviso-texto);'>Se usan " + n + " de " + datos.filas +
      " filas: las que tienen alguna celda vacía en estas variables no entran al cálculo.</div>";
  }

  // --- 1. MEDIA Y MEDIANA ---
  var htmlMedia = "";
  var textoMediana = [];
  var textoModa = [];
  for (var v1 = 0; v1 < p; v1++) {
    var e1 = est[v1];
    // si son muchos datos no ponemos toda la suma
    var sumaTexto = n <= 12 ? "(" + e1.valores.join("+") + ")/" + n + " = " : "Σ = ";
    htmlMedia += "<div>" + escaparHTML(e1.nombre) + ": " + sumaTexto + redondear(e1.suma, 1) + "/" + n + " = <strong>" + redondear(e1.media, 2) + "</strong></div>";
    textoMediana.push(escaparHTML(e1.nombre) + " <strong>" + redondear(e1.mediana, 2) + "</strong>");
    if (e1.moda.tipo === "unica") textoModa.push(escaparHTML(e1.nombre) + ": " + e1.moda.valor);
  }
  cuerpos.media = notaVariables + htmlMedia +
        "<div style='margin-top:4px;'>Mediana: " + textoMediana.join(" · ") + "</div>" +
        "<div style='color:var(--color-texto-muted); font-size:11px;'>Moda: " + (textoModa.length ? textoModa.join(" · ") : "no hay (sin valores repetidos)") + "</div>";

  // --- 2. VARIANZA MUESTRAL ---
  var htmlVar = "";
  var textoRango = [];
  for (var v2 = 0; v2 < p; v2++) {
    var e2 = est[v2];
    var cuadTexto = e2.cuadrados.slice(0, 6).map(function (c) { return redondear(c, 1); }).join("+") + (n > 6 ? "+..." : "");
    htmlVar += "<div>" + escaparHTML(e2.nombre) + ": (" + cuadTexto + ")/" + (n - 1) + " = <strong>" + redondear(e2.varianza, 2) + "</strong></div>";
    textoRango.push(escaparHTML(e2.nombre) + " " + e2.max + " - " + e2.min + " = <strong>" + redondear(e2.max - e2.min, 1) + "</strong>");
  }
  cuerpos.varianza = htmlVar + "<div style='margin-top:4px;'>Rango: " + textoRango.join(" · ") + "</div>";

  // --- 3. DESVIACIÓN ESTÁNDAR Y CUARTILES ---
  var htmlDesv = "";
  for (var v3 = 0; v3 < p; v3++) {
    var e3 = est[v3];
    var textoAtipicos = e3.fuera === 0 ? "sin outliers" : (e3.fuera + (e3.fuera === 1 ? " outlier" : " outliers"));
    htmlDesv += "<div><strong>" + escaparHTML(e3.nombre) + "</strong>: s = √" + redondear(e3.varianza, 1) + " = <strong>" + redondear(e3.desviacion, 2) + "</strong> · CV = " + redondear(e3.cv, 1) + "%</div>" +
      "<div>Q₁ = " + redondear(e3.q.q1, 1) + " · Q₃ = " + redondear(e3.q.q3, 1) + " → IQR = " + redondear(e3.iqr, 1) +
      " · <span style='color:" + (e3.fuera === 0 ? "var(--color-texto-marca)" : "var(--color-aviso-texto)") + ";'>límites [" + redondear(e3.li, 1) + ", " + redondear(e3.ls, 1) + "] → " + textoAtipicos + "</span></div>";
  }
  cuerpos.desviacion = htmlDesv;

  // --- 4. COVARIANZA ---
  // paso a paso para X e Y, y si hay mas variables la matriz de covarianzas completa
  var prods = [];
  var sumaProd = 0;
  for (var k1 = 0; k1 < n; k1++) {
    var pVal = (x[k1] - mediaX) * (y[k1] - mediaY);
    prods.push(redondear(pVal, 1));
    sumaProd += pVal;
  }
  var covM = sumaProd / (n - 1);

  // covarianza y correlacion entre dos variables cualquiera (con las filas completas)
  function covarianzaEntre(e1, e2) {
    var sumaP = 0;
    for (var r1 = 0; r1 < n; r1++) sumaP += (e1.valores[r1] - e1.media) * (e2.valores[r1] - e2.media);
    return sumaP / (n - 1);
  }
  function matrizHTML(tipo) {
    var html = "<table class='paso-tabla'><tr><th></th>";
    for (var c1 = 0; c1 < p; c1++) html += "<th>" + escaparHTML(est[c1].nombre) + "</th>";
    html += "</tr>";
    for (var f1 = 0; f1 < p; f1++) {
      html += "<tr><th>" + escaparHTML(est[f1].nombre) + "</th>";
      for (var c2 = 0; c2 < p; c2++) {
        var cov = covarianzaEntre(est[f1], est[c2]);
        var val = cov;
        if (tipo === "correlacion") {
          var den = est[f1].desviacion * est[c2].desviacion;
          val = den !== 0 ? cov / den : 0;
        }
        html += "<td>" + redondear(val, tipo === "correlacion" ? 3 : 2) + "</td>";
      }
      html += "</tr>";
    }
    return html + "</table>";
  }

  cuerpos.covarianza =
        "<div>" + escaparHTML(nombreX) + " y " + escaparHTML(nombreY) + " · productos: " + prods.slice(0, 6).join(" · ") + (n > 6 ? " ..." : "") + "</div>" +
        "<div>Suma: <strong>" + redondear(sumaProd, 1) + "</strong></div>" +
        "<div>Cov = " + redondear(sumaProd, 1) + " / " + (n - 1) + " = <strong>" + redondear(covM, 2) + "</strong> (" + (covM >= 0 ? "relación positiva" : "relación negativa") + ")</div>" +
        (p > 2 ? "<div style='margin-top:4px;'>Matriz de covarianzas (" + p + " variables):</div>" + matrizHTML("covarianza") : "");

  // con 3 o mas variables la matriz no entra en una tarjeta angosta
  if (p > 2) {
    anchas.covarianza = true;
    anchas.correlacion = true;
  }

  // --- 5. CORRELACIÓN DE PEARSON ---
  var denom = sX * sY;
  var r = denom !== 0 ? (covM / denom) : 0;
  var r2 = r * r;
  // interpretacion segun la tabla de la clase (+1 perfecta, 0.8 fuerte, 0.5 moderada, 0 sin relacion)
  var signoR = r >= 0 ? "positiva" : "negativa";
  var descrR;
  if (Math.abs(r) >= 0.9) descrR = "Correlación " + signoR + " muy fuerte";
  else if (Math.abs(r) >= 0.7) descrR = "Correlación " + signoR + " fuerte";
  else if (Math.abs(r) >= 0.4) descrR = "Correlación " + signoR + " moderada";
  else if (Math.abs(r) >= 0.2) descrR = "Correlación " + signoR + " débil";
  else descrR = "Sin relación lineal clara";

  cuerpos.correlacion =
        "<div>" + escaparHTML(nombreX) + " y " + escaparHTML(nombreY) + ": r = " + redondear(covM, 2) + " / (" + redondear(sX, 2) + " × " + redondear(sY, 2) + ") = <strong>" + redondear(r, 3) + "</strong></div>" +
        "<div>r² = <strong>" + redondear(r2, 3) + "</strong></div>" +
        "<div style='color:var(--color-texto-marca); font-weight:600; margin-top:4px;'>" + descrR + "</div>" +
        (p > 2 ? "<div style='margin-top:4px;'>Matriz de correlaciones (" + p + " variables):</div>" + matrizHTML("correlacion") : "");

  // --- 6. CLÚSTER (el algoritmo que esta elegido en el panel derecho) ---
  var calc = calcularClusterDashboard();
  var kValor = calc ? calc.config.k : 2;
  var algoritmo = calc ? calc.config.algoritmo : "kmeans";
  var grupos = [];
  var centros = [];

  // nombre, descripcion y funcion del paso a paso de cada algoritmo
  var infoAlgoritmos = {
    kmeans: { titulo: "Clúster K-Means", desc: null, paso: pasoAPasoKmeans },
    kmedoids: { titulo: "Clúster K-Medoids (mejor de cada grupo)",
      desc: "El medoide siempre es una observación real: la que tiene la menor suma de distancias a los demás de su grupo. Es más robusto ante outliers que K-Means.",
      paso: pasoAPasoKmedoids },
    pam: { titulo: "Clúster PAM (BUILD + SWAP)",
      desc: "PAM busca los K medoides que minimizan J = Σ d(xᵢ, mₖ). En BUILD elige los medoides iniciales que más bajan el costo y en SWAP prueba cambiar cada medoide por cada objeto hasta que ningún cambio mejora.",
      paso: pasoAPasoPAM },
    clara: { titulo: "Clúster CLARA (muestras + PAM)",
      desc: "CLARA aplica PAM a varias muestras de los datos y se queda con la solución de menor costo calculado con toda la base. Sirve para bases grandes.",
      paso: pasoAPasoCLARA },
    jerarquico: { titulo: "Clúster jerárquico",
      desc: "No necesita K al inicio: arma un árbol (dendrograma) uniendo los grupos más parecidos (aglomerativo) o dividiendo los más diferentes (divisivo). K solo dice dónde se corta el árbol.",
      paso: pasoAPasoJerarquico }
  };

  if (calc && calc.res) {
    var infoAlg = infoAlgoritmos[algoritmo] || infoAlgoritmos.kmeans;
    // las asignaciones van a la tabla de resultados (con la fila real de cada una)
    datos.asignaciones = calc.res.asignaciones;
    datos.filasCluster = calc.filas;
    grupos = armarGrupos(calc.res.asignaciones, calc.etiquetas, kValor);
    centros = calc.res.medoides ? calc.res.medoides : calc.res.centroides;

    var detalle = "";
    if (algoritmo === "jerarquico") {
      detalle = calc.config.tipoJerarquico === "divisivo" ? " divisivo DIANA" : " aglomerativo · enlace " + calc.config.enlace;
    }
    titulos.cluster = infoAlg.titulo + detalle + " (K=" + kValor + ")" + (p > 2 ? " con " + p + " variables" : "");
    formulas.cluster = textoFormulaDistancia(calc.config.distancia, calc.config.q);
    if (algoritmo === "pam" || algoritmo === "clara") formulas.cluster = "J = Σ d(xᵢ, mₖ) ; " + formulas.cluster;
    if (algoritmo === "jerarquico" && calc.config.tipoJerarquico !== "divisivo") formulas.cluster += " ; " + textoEnlace(calc.config.enlace);
    if (infoAlg.desc) descripciones.cluster = infoAlg.desc;
    var notaZ = calc.estandarizado ? "<div class='paso-nota'>Datos estandarizados: cada variable se pasó a Z = (x − x̄) / s antes de agrupar " +
      "(menú Datos → Estandarizar). Las tablas de abajo están en unidades Z.</div>" : "";
    cuerpos.cluster = notaVariables + notaZ + infoAlg.paso(calc);
    cuerpos.silueta = cuerpoSilueta(calc);
    cuerpos.evaluacion = cuerpoEvaluacion(calc);
  } else if (calc && calc.cancelado) {
    datos.asignaciones = null; // que no queden los grupos de un calculo anterior
    titulos.cluster = "Clúster (K=" + kValor + ")";
    cuerpos.cluster = "<div class='paso-nota'>Cálculo cancelado: con " + calc.n + " filas este algoritmo tarda mucho. " +
      "Usa K-Means, K-Medoids o CLARA, o presiona EJECUTAR y acepta el aviso para calcularlo igual.</div>";
    cuerpos.silueta = "<div>Sin calcular.</div>";
    cuerpos.evaluacion = "<div>Sin calcular.</div>";
  } else {
    titulos.cluster = "Clúster (K=" + kValor + ")";
    cuerpos.cluster = "<div>No se pudo ejecutar el clúster con estos datos.</div>";
    cuerpos.silueta = "<div>No se pudo calcular.</div>";
    cuerpos.evaluacion = "<div>No se pudo calcular.</div>";
  }

  // --- OUTLIERS (IQR y Z-Score) de todas las variables ---
  cuerpos.outliers = cuerpoOutliers(valores, nombres, etiquetas);

  // --- FORMULAS EXTRA (las que el usuario puede agregar) ---
  function textoAsimetria(g) {
    if (g === null) return "necesita n ≥ 3";
    if (Math.abs(g) < 0.5) return "casi simétrica";
    return g > 0 ? "sesgo a la derecha" : "sesgo a la izquierda";
  }
  function textoCurtosis(g) {
    if (g === null) return "necesita n ≥ 4";
    if (Math.abs(g) < 0.5) return "mesocúrtica (parecida a la normal)";
    return g > 0 ? "leptocúrtica (más puntiaguda)" : "platicúrtica (más plana)";
  }

  cuerpos.cv = "";
  cuerpos.error = "";
  cuerpos.asimetria = "";
  cuerpos.curtosis = "";
  for (var v4 = 0; v4 < p; v4++) {
    var e4 = est[v4];
    var nom = escaparHTML(e4.nombre);
    // Coeficiente de variacion
    cuerpos.cv += "<div>" + nom + ": (" + redondear(e4.desviacion, 2) + " / " + redondear(e4.media, 2) + ") · 100 = <strong>" +
      redondear(e4.cv, 1) + "%</strong> → datos " + (e4.cv < 30 ? "homogéneos" : "heterogéneos") + "</div>";
    // Error estandar
    cuerpos.error += "<div>" + nom + ": " + redondear(e4.desviacion, 2) + " / √" + n + " = <strong>" + redondear(e4.desviacion / Math.sqrt(n), 3) + "</strong></div>";
    // Asimetria y curtosis
    var g1 = asimetria(e4.valores);
    var g2 = curtosis(e4.valores);
    cuerpos.asimetria += "<div>" + nom + ": g₁ = <strong>" + redondear(g1, 3) + "</strong> → " + textoAsimetria(g1) + "</div>";
    cuerpos.curtosis += "<div>" + nom + ": g₂ = <strong>" + redondear(g2, 3) + "</strong> → " + textoCurtosis(g2) + "</div>";
  }

  // Puntuacion Z de cada variable (solo las primeras 6 observaciones para que no se llene la tarjeta)
  var htmlZ = "<table class='paso-tabla'><tr><th>Obs.</th>";
  for (var v5 = 0; v5 < p; v5++) htmlZ += "<th>z " + escaparHTML(est[v5].nombre) + "</th>";
  htmlZ += "</tr>";
  for (var z = 0; z < Math.min(n, 6); z++) {
    htmlZ += "<tr><td>" + escaparHTML(etiquetas[z]) + "</td>";
    for (var v6 = 0; v6 < p; v6++) {
      var e6 = est[v6];
      var valorZ = e6.desviacion !== 0 ? (e6.valores[z] - e6.media) / e6.desviacion : 0;
      htmlZ += "<td>" + redondear(valorZ, 2) + "</td>";
    }
    htmlZ += "</tr>";
  }
  htmlZ += "</table>";
  var ejemploZ = sX !== 0 ? (x[0] - mediaX) / sX : 0;
  cuerpos.zscore = "<div>Ejemplo: " + escaparHTML(etiquetas[0]) + " en " + escaparHTML(nombreX) + ": (" + x[0] + " - " + redondear(mediaX, 2) + ") / " +
    redondear(sX, 2) + " = <strong>" + redondear(ejemploZ, 2) + "</strong></div>" + htmlZ +
    (n > 6 ? "<div class='paso-nota'>... y " + (n - 6) + " observaciones más</div>" : "");

  // Recta de regresion (Y en funcion de X)
  var b1 = varX !== 0 ? covM / varX : 0;
  var b0 = mediaY - b1 * mediaX;
  cuerpos.regresion =
        "<div>" + escaparHTML(nombreY) + " en función de " + escaparHTML(nombreX) + "</div>" +
        "<div>b₁ = " + redondear(covM, 2) + " / " + redondear(varX, 2) + " = <strong>" + redondear(b1, 3) + "</strong></div>" +
        "<div>b₀ = " + redondear(mediaY, 2) + " - " + redondear(b1, 3) + " × " + redondear(mediaX, 2) + " = <strong>" + redondear(b0, 3) + "</strong></div>" +
        "<div>Ŷ = <strong>" + redondear(b0, 3) + " + " + redondear(b1, 3) + "·X</strong> · R² = " + redondear(r2, 3) + "</div>";

  if (unaVariable) {
    var aviso = "<div class='paso-nota'>Con una sola variable no hay covarianza, correlación ni regresión: agrega otra columna numérica.</div>";
    cuerpos.covarianza = aviso;
    cuerpos.correlacion = aviso;
    cuerpos.regresion = aviso;
    descrR = "";
  }

  // --- ARMAMOS LAS TARJETAS EN EL ORDEN DEL CATALOGO (solo las activas) ---
  var html = "";
  var numero = 0;
  for (var q = 0; q < catalogoFormulas.length; q++) {
    var item = catalogoFormulas[q];
    if (!item.activa) continue;
    if (item.propia) {
      // formula escrita por el usuario: se muestra tal cual, no se calcula
      numero++;
      html += armarTarjeta(item, numero, escaparHTML(item.nombre),
        "<div class='paso-nota'>Fórmula agregada por el usuario; MultiStats no la calcula automáticamente.</div>",
        escaparHTML(item.formula), escaparHTML(item.descripcion), false);
      continue;
    }
    if (cuerpos[item.id] === undefined) continue;
    numero++;
    var titulo = titulos[item.id] ? titulos[item.id] : item.nombre;
    html += armarTarjeta(item, numero, titulo, cuerpos[item.id], formulas[item.id], descripciones[item.id], anchas[item.id]);
  }

  if (numero === 0) {
    html = "<p style='color:var(--color-texto-muted); padding:16px;'>No hay fórmulas seleccionadas. Usa el botón <strong>Fórmulas</strong> para elegir cuáles mostrar.</p>";
  }

  contenedor.innerHTML = html;
  // se vuelve a aplicar el filtro de las pildoras (las tarjetas se dibujaron de nuevo)
  if (filtroPasoActual !== "todos") filtrarPasoAPaso(filtroPasoActual);

  // el panel de formulas tambien se actualiza (por si cambiaron las columnas)
  dibujarPanelFormulas();

  // barra de estado de abajo con lo que de verdad se esta usando
  var footerEstado = document.getElementById("dash-footer-estado");
  if (footerEstado) {
    footerEstado.innerHTML =
      "<span class='dash-footer-item'>Listo</span> | " +
      "<span class='dash-footer-item'>" + n + " observaciones</span> | " +
      "<span class='dash-footer-item'>" + p + (p === 1 ? " variable" : " variables") + "</span> | " +
      "<span class='dash-footer-item'>K=" + kValor + "</span>";
  }

  // Actualizar la interpretación automática del panel derecho
  actualizarInterpretacionAutomatica(grupos, centros, est, descrR, r, nombreX, nombreY);
}

// Actualiza el texto de interpretación automática del panel lateral derecho.
// Cada grupo se describe comparando su centro con la media general.
// est = estadisticas de cada variable (en el mismo orden que las columnas de los centros)
function actualizarInterpretacionAutomatica(grupos, centros, est, descrR, r, nombreX, nombreY) {
  var el = document.getElementById("dash-interp-cuerpo");
  if (!el) return;
  if (!grupos || grupos.length === 0) {
    el.textContent = "Ejecuta el clúster para ver la interpretación.";
    return;
  }

  var texto = "Se identificaron " + grupos.length + (grupos.length === 1 ? " clúster. " : " clústeres. ");
  for (var g = 0; g < grupos.length; g++) {
    if (grupos[g].length === 0 || !centros[g]) continue;
    // cada variable del centro se compara con el promedio general
    var partes = [];
    for (var v = 0; v < est.length && v < centros[g].length; v++) {
      var nivel = centros[g][v] < est[v].media ? "menor" : "mayor";
      partes.push(nivel + " " + est[v].nombre.toLowerCase());
    }
    var lista = partes.length > 1 ? partes.slice(0, -1).join(", ") + " y " + partes[partes.length - 1] : partes.join("");
    // con muchas observaciones solo se nombran las primeras (si no, el texto ocupa toda la columna)
    var miembros = grupos[g].length <= 8 ? grupos[g].join(", ") : grupos[g].slice(0, 6).join(", ") + " y " + (grupos[g].length - 6) + " más";
    texto += "El Clúster " + (g + 1) + " (" + miembros + ") agrupa observaciones con " + lista + " que el promedio. ";
  }
  if (descrR) texto += descrR + " entre " + nombreX.toLowerCase() + " y " + nombreY.toLowerCase() + " (r=" + redondear(r, 3) + "). ";
  texto += "Ojo: el clúster solo encuentra grupos, no demuestra que una variable cause la otra.";
  el.textContent = texto;
}

// PANEL DE CONTROL DE FORMULAS
// Aqui el usuario ve todas las formulas con su descripcion y decide cuales van o no,
// en que orden salen y con que variables (X e Y) se calculan.

function dibujarPanelFormulas() {
  var panel = document.getElementById("dash-panel-formulas");
  if (!panel) return;

  var activas = 0;
  for (var a = 0; a < catalogoFormulas.length; a++) {
    if (catalogoFormulas[a].activa) activas++;
  }

  // lista de variables numericas para elegir X e Y
  var vars = obtenerVariablesPrincipales();
  var opcionesX = "";
  var opcionesY = "";
  var casillas = "";
  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    if (col.tipo !== "numerica") continue;
    var nombre = escaparHTML(col.nombre);
    var usada = vars.variables.indexOf(col) !== -1;
    // casilla para meter o sacar la columna del calculo
    casillas += "<label class='formulas-var-check'><input type='checkbox'" + (usada ? " checked" : "") +
      " onchange='usarVariablePorIndice(" + c + ", this.checked)'> " + nombre + "</label>";
    if (!usada) continue;
    opcionesX += "<option value='" + nombre + "'" + (vars.x === col ? " selected" : "") + ">" + nombre + "</option>";
    opcionesY += "<option value='" + nombre + "'" + (vars.y === col ? " selected" : "") + ">" + nombre + "</option>";
  }

  var html = "<div class='formulas-cabecera'>" +
    "<strong>Control de fórmulas</strong>" +
    "<span class='formulas-contador'>" + activas + " de " + catalogoFormulas.length + " fórmulas incluidas</span>" +
    "</div>";

  html += "<div class='formulas-variables'><span class='formulas-etiqueta'>Variables del cálculo (" + vars.variables.length + "):</span>" + casillas + "</div>";
  html += "<p class='formulas-ayuda'>Toda columna numérica nueva entra sola al cálculo. X e Y se usan para la covarianza, la correlación, la regresión y el gráfico.</p>";
  html += "<div class='formulas-variables'>" +
    "<label>Variable X <select onchange=\"elegirVariable('x', this.value)\">" + opcionesX + "</select></label>" +
    "<label>Variable Y <select onchange=\"elegirVariable('y', this.value)\">" + opcionesY + "</select></label>" +
    "</div>";

  html += "<p class='formulas-ayuda'>Marca las fórmulas que quieres en la resolución. Con ▲ y ▼ cambias el orden de las tarjetas.</p>";

  html += "<ul class='formulas-lista'>";
  for (var i = 0; i < catalogoFormulas.length; i++) {
    var item = catalogoFormulas[i];
    html += "<li class='formulas-item" + (item.activa ? "" : " formulas-item--apagada") + "'>";
    var nombreItem = item.propia ? escaparHTML(item.nombre) + " <em>(propia)</em>" : item.nombre;
    html += "<label class='formulas-check'><input type='checkbox'" + (item.activa ? " checked" : "") +
      " onchange='activarFormula(" + i + ", this.checked)'> <span class='formulas-nombre'>" + nombreItem + "</span></label>";
    html += "<span class='formulas-mover'>" +
      "<button type='button' title='Subir' onclick='moverFormula(" + i + ", -1)'" + (i === 0 ? " disabled" : "") + ">▲</button>" +
      "<button type='button' title='Bajar' onclick='moverFormula(" + i + ", 1)'" + (i === catalogoFormulas.length - 1 ? " disabled" : "") + ">▼</button>" +
      (item.propia ? "<button type='button' title='Eliminar' onclick='eliminarFormulaPropia(" + i + ")'>✕</button>" : "") +
      "</span>";
    if (item.propia) {
      html += "<code class='formulas-codigo'>" + escaparHTML(item.formula) + "</code>";
      html += "<span class='formulas-desc'>" + escaparHTML(item.descripcion) + "</span>";
    } else {
      html += "<code class='formulas-codigo'>" + item.formula + "</code>";
      html += "<span class='formulas-desc'>" + item.descripcion + "</span>";
    }
    html += "</li>";
  }
  html += "</ul>";

  html += "<div class='formulas-botones'>" +
    "<button type='button' class='dash-btn-outline' onclick='marcarTodasFormulas(true)'>Marcar todas</button>" +
    "<button type='button' class='dash-btn-outline' onclick='marcarTodasFormulas(false)'>Quitar todas</button>" +
    "<button type='button' class='dash-btn-outline' onclick='restablecerFormulas()'>Restablecer</button>" +
    "<button type='button' class='dash-btn-outline' onclick='agregarFormulaPropia()'>Agregar fórmula propia…</button>" +
    "</div>";

  panel.innerHTML = html;
}

// Abre o cierra el panel de formulas
function mostrarPanelFormulas() {
  var panel = document.getElementById("dash-panel-formulas");
  if (!panel) return;
  if (panel.style.display === "block") {
    panel.style.display = "none";
  } else {
    panel.style.display = "block";
    dibujarPanelFormulas();
  }
}

// Despues de cualquier cambio se guarda y se vuelve a dibujar todo
// (actualizarResolucionPasoAPaso ya vuelve a dibujar el panel)
function aplicarCambioFormulas() {
  guardarConfigFormulas();
  actualizarResolucionPasoAPaso();
  dibujarTablaResultados();
}

function activarFormula(indice, valor) {
  if (!catalogoFormulas[indice]) return;
  catalogoFormulas[indice].activa = valor;
  registrarCambio("Fórmula «" + catalogoFormulas[indice].nombre + "» " + (valor ? "incluida" : "quitada") + " de la resolución");
  aplicarCambioFormulas();
}

// El usuario puede escribir su propia formula (por ejemplo una que vio en clase).
// Se muestra como tarjeta en la resolucion, pero no se calcula.
function agregarFormulaPropia() {
  pedirDatos("Agregar fórmula propia", [
    { etiqueta: "Nombre", valor: "", ayuda: "Ejemplo: Coeficiente de variación" },
    { etiqueta: "Fórmula", valor: "", ayuda: "Ejemplo: CV = s / x̄ · 100" },
    { etiqueta: "Descripción (opcional)", valor: "" }
  ], function (v) {
    var nombre = v[0].trim();
    var expresion = v[1].trim();
    var descripcion = v[2].trim();
    if (nombre === "" || expresion === "") return "Escribe el nombre y la fórmula.";
    catalogoFormulas.push({
      id: "propia-" + Date.now(),
      nombre: nombre,
      formula: expresion,
      descripcion: descripcion === "" ? "Fórmula agregada por el usuario." : descripcion,
      grupo: "media",
      activa: true,
      propia: true
    });
    registrarCambio("Se agregó la fórmula propia «" + nombre + "»");
    aplicarCambioFormulas();
  });
}

function eliminarFormulaPropia(indice) {
  var item = catalogoFormulas[indice];
  if (!item || !item.propia) return;
  if (!confirm("¿Eliminar la fórmula «" + item.nombre + "»?")) return;
  catalogoFormulas.splice(indice, 1);
  registrarCambio("Se eliminó la fórmula propia «" + item.nombre + "»");
  aplicarCambioFormulas();
}

function moverFormula(indice, direccion) {
  var destino = indice + direccion;
  if (destino < 0 || destino >= catalogoFormulas.length) return;
  var temporal = catalogoFormulas[indice];
  catalogoFormulas[indice] = catalogoFormulas[destino];
  catalogoFormulas[destino] = temporal;
  aplicarCambioFormulas();
}

function marcarTodasFormulas(valor) {
  for (var i = 0; i < catalogoFormulas.length; i++) {
    catalogoFormulas[i].activa = valor;
  }
  aplicarCambioFormulas();
}

function restablecerFormulas() {
  catalogoFormulas = JSON.parse(catalogoOriginal);
  variablesElegidas = { x: null, y: null };
  variablesExcluidas = [];
  registrarCambio("Se restablecieron las fórmulas (se quitaron las propias)");
  aplicarCambioFormulas();
}

function elegirVariable(eje, nombre) {
  variablesElegidas[eje] = nombre;
  // si eligio la misma variable en X e Y, la otra vuelve a la que toca por defecto
  if (variablesElegidas.x === variablesElegidas.y) {
    if (eje === "x") variablesElegidas.y = null;
    else variablesElegidas.x = null;
  }
  aplicarCambioFormulas();
}

// Guarda en el navegador que formulas estan activas, el orden y las variables
function guardarConfigFormulas() {
  var config = { orden: [], variables: variablesElegidas, excluidas: variablesExcluidas, propias: [] };
  for (var i = 0; i < catalogoFormulas.length; i++) {
    config.orden.push({ id: catalogoFormulas[i].id, activa: catalogoFormulas[i].activa });
    if (catalogoFormulas[i].propia) config.propias.push(catalogoFormulas[i]);
  }
  try {
    localStorage.setItem("multistats_formulas", JSON.stringify(config));
  } catch (e) {
    // si no se puede guardar no pasa nada
  }
}

function cargarConfigFormulas() {
  var texto = null;
  try {
    texto = localStorage.getItem("multistats_formulas");
  } catch (e) {
    texto = null;
  }
  if (!texto) return;

  var config = null;
  try {
    config = JSON.parse(texto);
  } catch (e) {
    return;
  }
  if (!config || !config.orden) return;

  // las formulas propias se vuelven a poner en el catalogo
  if (config.propias) {
    for (var p = 0; p < config.propias.length; p++) {
      if (config.propias[p] && config.propias[p].propia) catalogoFormulas.push(config.propias[p]);
    }
  }

  // armamos la lista otra vez en el orden guardado
  var nuevaLista = [];
  for (var i = 0; i < config.orden.length; i++) {
    for (var j = 0; j < catalogoFormulas.length; j++) {
      if (catalogoFormulas[j].id === config.orden[i].id) {
        catalogoFormulas[j].activa = config.orden[i].activa;
        nuevaLista.push(catalogoFormulas[j]);
      }
    }
  }
  // si hay formulas nuevas que no estaban guardadas, van al final
  for (var k = 0; k < catalogoFormulas.length; k++) {
    if (nuevaLista.indexOf(catalogoFormulas[k]) === -1) nuevaLista.push(catalogoFormulas[k]);
  }
  catalogoFormulas = nuevaLista;

  if (config.variables) variablesElegidas = config.variables;
  if (config.excluidas) variablesExcluidas = config.excluidas;
}

// Filtra las tarjetas paso a paso por tema (píldoras)
// Al abrir se ven solo las tarjetas del cluster (para no mostrar todo de golpe);
// las demas se eligen con las pildoras. El filtro elegido se mantiene al recalcular.
var filtroPasoActual = "cluster";

function filtrarPasoAPaso(tipo, boton) {
  filtroPasoActual = tipo;
  var pills = document.querySelectorAll(".dash-filtro-pills .dash-pill");
  pills.forEach(function (p) { p.classList.remove("dash-pill--activo"); });
  if (!boton) boton = document.querySelector('.dash-filtro-pills [data-filtro="' + tipo + '"]');
  if (boton) boton.classList.add("dash-pill--activo");

  var cards = document.querySelectorAll(".dash-paso-card");
  cards.forEach(function (c) {
    if (tipo === "todos" || c.getAttribute("data-paso") === tipo) {
      c.style.display = "flex";
    } else {
      c.style.display = "none";
    }
  });
}

// Cambio de pestañas en la tarjeta central (Dispersión, Clúster, Boxplot, Resolución, Reporte)
function cambiarTabResolucion(tabNombre, boton) {
  var tabs = document.querySelectorAll(".dash-res-tab");
  tabs.forEach(function (t) { t.classList.remove("dash-res-tab--activo"); });
  if (boton) {
    boton.classList.add("dash-res-tab--activo");
  } else {
    var tabElem = document.querySelector('.dash-res-tab[data-tab="' + tabNombre + '"]');
    if (tabElem) tabElem.classList.add("dash-res-tab--activo");
  }

  // Sincronizar el enlace "Interpretación" en el encabezado
  var linkInterp = document.getElementById("dash-menu-interpretacion");
  if (linkInterp) {
    if (tabNombre === "pasos") linkInterp.classList.add("dash-menu-link--activo");
    else linkInterp.classList.remove("dash-menu-link--activo");
  }

  var gridPasos = document.getElementById("dash-pasos-grid");
  var barraFiltros = document.getElementById("dash-barra-filtros");
  var areaGrafico = document.getElementById("dash-area-grafico");
  var areaReporte = document.getElementById("dash-area-reporte");

  // el panel de formulas solo tiene sentido en la resolucion paso a paso
  var panelFormulas = document.getElementById("dash-panel-formulas");
  if (panelFormulas && tabNombre !== "pasos") panelFormulas.style.display = "none";

  if (tabNombre === "pasos") {
    if (gridPasos) gridPasos.style.display = "grid";
    if (barraFiltros) barraFiltros.style.display = "flex";
    if (areaGrafico) areaGrafico.style.display = "none";
    if (areaReporte) areaReporte.style.display = "none";
    actualizarResolucionPasoAPaso();
  } else if (tabNombre === "reporte") {
    if (gridPasos) gridPasos.style.display = "none";
    if (barraFiltros) barraFiltros.style.display = "none";
    if (areaGrafico) areaGrafico.style.display = "none";
    if (areaReporte) areaReporte.style.display = "block";
  } else {
    if (gridPasos) gridPasos.style.display = "none";
    if (barraFiltros) barraFiltros.style.display = "none";
    if (areaGrafico) areaGrafico.style.display = "block";
    if (areaReporte) areaReporte.style.display = "none";
    generarGraficoEnTab(tabNombre);
  }
}

// Control de menús desplegables del encabezado (Archivo, Editar, Datos, Analizar, Gráficos, Ayuda)
function toggleDropdownMenu(idMenu, evento) {
  if (evento) evento.stopPropagation();
  var menu = document.getElementById(idMenu);
  if (!menu) return;
  var estaAbierto = menu.classList.contains("dash-dropdown--abierto");
  cerrarTodosDropdowns();
  if (!estaAbierto) {
    // los submenus se vuelven a armar por si se agrego o cambio una columna
    if ((idMenu === "menu-analizar" || idMenu === "menu-graficos") && typeof dibujarSubmenus === "function") dibujarSubmenus();
    menu.classList.add("dash-dropdown--abierto");
  }
}

function cerrarTodosDropdowns() {
  var abiertos = document.querySelectorAll(".dash-dropdown.dash-dropdown--abierto");
  abiertos.forEach(function (m) { m.classList.remove("dash-dropdown--abierto"); });
}

if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("click", function () {
    cerrarTodosDropdowns();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") cerrarTodosDropdowns();
  });
}

// Pregunta una cantidad en el formulario pequeño, la pone en la cajita de la tabla
// y despues llama a alAceptar (agregarVariasFilas o agregarVariasColumnas)
function pedirCantidad(mensaje, idInput, alAceptar) {
  var input = document.getElementById(idInput);
  var actual = input && input.value ? input.value : "1";
  pedirDatos("Agregar a la tabla", [
    { etiqueta: mensaje, valor: actual, tipo: "number", ayuda: "Entre 1 y 50." }
  ], function (v) {
    var cant = parseInt(v[0], 10);
    if (isNaN(cant) || cant < 1) return "Escribe un número mayor o igual a 1.";
    if (input) input.value = cant;
    alAceptar();
  });
}

// Ejecución de acciones reales de los menús
function ejecutarAccionMenu(accion) {
  cerrarTodosDropdowns();

  if (accion === "importar-csv") {
    var inp = document.getElementById("input-archivo");
    if (inp) inp.click();
  } else if (accion === "exportar-csv") {
    if (typeof exportarCSV === "function") exportarCSV();
  } else if (accion === "exportar-excel") {
    if (typeof exportarExcel === "function") exportarExcel();
  } else if (accion === "exportar-word") {
    if (typeof exportarResolucionWord === "function") exportarResolucionWord();
  } else if (accion === "imprimir-pdf") {
    window.print();
  } else if (accion === "limpiar-datos") {
    limpiarTablaDatos();
  } else if (accion === "deshacer") {
    if (typeof deshacerCambio === "function") deshacerCambio();
  } else if (accion === "agregar-fila") {
    pedirCantidad("¿Cuántas filas deseas agregar?", "input-cant-filas", agregarVariasFilas);
  } else if (accion === "agregar-columna") {
    pedirCantidad("¿Cuántas columnas deseas agregar?", "input-cant-columnas", agregarVariasColumnas);
  } else if (accion === "color-encabezado") {
    var inputColor = document.getElementById("input-color-encabezado");
    if (inputColor && inputColor.click) inputColor.click();
  } else if (accion === "elegir-k") {
    analizarEleccionK();
  } else if (accion === "diagnostico-limpieza") {
    mostrarDiagnosticoLimpieza();
  } else if (accion === "imputar-media") {
    imputarValoresPerdidos("media");
  } else if (accion === "imputar-mediana") {
    imputarValoresPerdidos("mediana");
  } else if (accion === "imputar-moda") {
    imputarValoresPerdidos("moda");
  } else if (accion === "quitar-duplicados") {
    quitarDuplicados();
  } else if (accion === "detectar-outliers") {
    mostrarTarjetaOutliers();
  } else if (accion === "elegir-formulas") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    var panelF = document.getElementById("dash-panel-formulas");
    if (panelF && panelF.style.display !== "block") mostrarPanelFormulas();
  } else if (accion === "filtrar-datos") {
    filtrarDatosValidos();
  } else if (accion === "ir-tabla") {
    var tbl = document.getElementById("contenedor-tabla");
    if (tbl) {
      tbl.scrollIntoView({ behavior: "smooth" });
      tbl.focus();
    }
  } else if (accion === "pantalla-inicio") {
    mostrarInicio();
  } else if (accion === "guardar-proyecto") {
    guardarProyecto();
  } else if (accion === "abrir-proyecto") {
    abrirProyecto();
  } else if (accion === "cargar-ejemplo") {
    cargarDatosEjemplo();
  } else if (accion === "exportar-resumen") {
    exportarResumenCSV();
  } else if (accion === "toggle-estandarizar") {
    var chk = document.getElementById("check-estandarizar");
    if (chk) chk.checked = !chk.checked;
    // la marca ✓ del menu dice si esta activada
    var marca = document.getElementById("marca-estandarizar");
    if (marca) marca.textContent = chk && chk.checked ? "✓" : "";
    ejecutarClusteringDashboard();
    if (typeof window.mostrarToast === "function") {
      window.mostrarToast("Estandarización: " + (chk && chk.checked ? "Activada" : "Desactivada"), "info");
    }
  } else if (accion === "resumen-univariado") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarResumenUnivariado === "function") ejecutarResumenUnivariado();
  } else if (accion === "frecuencias-intervalos") {
    // primero se abre la ventana para que el usuario elija cuantos intervalos o los limites
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    abrirModalSeccion("estadistica");
    var campoInt = document.getElementById("input-num-intervalos");
    if (campoInt && campoInt.focus) campoInt.focus();
  } else if (accion === "covarianza-correlacion") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarCovCor === "function") ejecutarCovCor();
  } else if (accion === "matriz-correlaciones") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarMatrizCor === "function") ejecutarMatrizCor();
  } else if (accion === "matriz-covarianzas") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarMatrizCov === "function") ejecutarMatrizCov();
  } else if (accion === "regresion-simple") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarRegSimple === "function") ejecutarRegSimple();
  } else if (accion === "regresion-multiple") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarRegMultiple === "function") ejecutarRegMultiple();
  } else if (accion === "ic-media") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarICMedia === "function") ejecutarICMedia();
  } else if (accion === "prueba-t-una") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarTUnaMedia === "function") ejecutarTUnaMedia();
  } else if (accion === "prueba-t-dos") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarTDosMedias === "function") ejecutarTDosMedias();
  } else if (accion === "config-estadistica") {
    abrirModalSeccion("estadistica");
  } else if (accion === "grafico-dispersion") {
    cambiarTabResolucion("dispersion");
  } else if (accion === "grafico-cluster") {
    cambiarTabResolucion("cluster");
  } else if (accion === "grafico-boxplot") {
    cambiarTabResolucion("boxplot");
  } else if (accion === "grafico-histograma") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarGraficoHistograma === "function") ejecutarGraficoHistograma();
  } else if (accion === "grafico-barras") {
    if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();
    if (typeof ejecutarGraficoBarras === "function") ejecutarGraficoBarras();
  } else if (accion === "config-graficos") {
    abrirModalSeccion("graficos");
  } else if (accion === "interpretacion") {
    cambiarTabResolucion("pasos");
    var interpCard = document.querySelector(".dash-card-interp");
    if (interpCard) {
      interpCard.scrollIntoView({ behavior: "smooth" });
      interpCard.style.outline = "2px solid #00a896";
      setTimeout(function () { interpCard.style.outline = "none"; }, 1500);
    }
  } else if (accion === "ayuda-guia") {
    mostrarAyudaDashboard();
  } else if (accion === "ayuda-acerca") {
    alert(
      "MultiStats v2.0 · Aprendizaje no supervisado\n\n" +
      "Universidad Nacional del Altiplano - Puno\n" +
      "Facultad de Ingeniería Estadística e Informática (FINESI)\n\n" +
      "Plataforma de clustering interactivo (K-Means y K-Medoids),\n" +
      "análisis estadístico descriptivo e inferencial y resolución matemática paso a paso."
    );
  }
}

// Genera el gráfico interactivo directamente en el contenedor del tab
function generarGraficoEnTab(tipo) {
  var contenedor = document.getElementById("dash-area-grafico");
  if (!contenedor) return;
  contenedor.innerHTML = "";

  var vars = obtenerVariablesPrincipales();
  if (!vars.x) {
    contenedor.innerHTML = "<p style='color:var(--color-texto-muted);'>Se necesita al menos una variable numérica.</p>";
    return;
  }

  var svgCard = null;

  if (tipo === "boxplot") {
    // el boxplot sale con una sola variable (Y si hay dos, si no X)
    var colCaja = vars.y ? vars.y : vars.x;
    var valoresCaja = valoresNumericosValidos(colCaja.valores);
    if (valoresCaja.length < 2) {
      contenedor.innerHTML = "<p style='color:var(--color-texto-muted);'>Datos insuficientes para graficar.</p>";
      return;
    }
    svgCard = dibujarCaja(valoresCaja, colCaja.nombre);
  } else if (!vars.y) {
    // dispersion y cluster necesitan dos ejes
    if (tipo === "cluster") {
      var calc1 = calcularClusterDashboard();
      if (calc1 && calc1.res && calc1.res.arbol) {
        contenedor.innerHTML = "<div class='dend-contenedor'>" +
          dibujarDendrogramaSVG(calc1.res.arbol, calc1.etiquetas, calc1.res.asignaciones, calc1.res.alturaCorte, COLORES_GRUPOS) + "</div>";
        return;
      }
    }
    contenedor.innerHTML = "<p style='color:var(--color-texto-muted);'>Este gráfico necesita 2 variables numéricas (con una sola variable mira la tarjeta del clúster).</p>";
    return;
  } else if (tipo === "dispersion") {
    var pares = paresValidos(vars.x, vars.y);
    if (pares.n < 2) {
      contenedor.innerHTML = "<p style='color:var(--color-texto-muted);'>Datos insuficientes para graficar.</p>";
      return;
    }
    var reg = regresionSimple(pares.x, pares.y);
    svgCard = dibujarDispersion(pares.x, pares.y, vars.x.nombre, vars.y.nombre, reg);
  } else if (tipo === "cluster") {
    // el mismo resultado que la resolucion paso a paso (mismo algoritmo, K y centros iniciales)
    var calc = calcularClusterDashboard();
    if (calc && calc.res) {
      var esMedoide = usaMedoides(calc.config.algoritmo);
      var centrosGraf = calc.res.medoides ? calc.res.medoides : calc.res.centroides;
      var ejes = calc.estandarizado ? [vars.x.nombre + " (Z)", vars.y.nombre + " (Z)"] : [vars.x.nombre, vars.y.nombre];
      svgCard = dibujarClusters(calc.matriz, calc.res.asignaciones, ejes, centrosGraf, esMedoide);
      // en el jerarquico tambien va el dendrograma
      if (calc.res.arbol) {
        if (svgCard) contenedor.appendChild(svgCard);
        var cajaDend = document.createElement("div");
        cajaDend.className = "dend-contenedor";
        cajaDend.innerHTML = dibujarDendrogramaSVG(calc.res.arbol, calc.etiquetas, calc.res.asignaciones, calc.res.alturaCorte, COLORES_GRUPOS);
        contenedor.appendChild(cajaDend);
        return;
      }
    }
  }

  if (svgCard) {
    contenedor.appendChild(svgCard);
  }
}

// Word no entiende las variables de CSS (var(--...)): se cambian por los colores del tema claro
var coloresWord = {
  "--color-texto-marca": "#005953", "--color-texto-acento": "#0f766e", "--color-texto": "#132e2b",
  "--color-titulo": "#1e293b", "--color-texto-suave": "#4a6b66", "--color-texto-gris": "#64748b",
  "--color-texto-muted": "#6f928d", "--color-aviso-texto": "#92400e", "--color-error-texto": "#a12626",
  "--color-borde": "#cfe6e2", "--color-superficie": "#ffffff", "--color-superficie-suave": "#f4faf8",
  "--color-primario-suave": "#e6f7f5", "--color-aviso-fondo": "#fffbeb"
};

function quitarVariablesCSS(html) {
  return html.replace(/var\((--[a-z0-9-]+)(,\s*([^)]*))?\)/g, function (todo, nombre, resto, respaldo) {
    if (coloresWord[nombre]) return coloresWord[nombre];
    return respaldo ? respaldo : "inherit";
  });
}

// Exportar resolución a archivo Word (.doc)
function exportarResolucionWord() {
  var contenido = document.getElementById("dash-pasos-grid");
  if (!contenido) return;

  // tabla de datos (sin los inputs, solo el texto)
  var tablaDatos = "<table border='1' cellpadding='4' style='border-collapse:collapse;'><tr><th>#</th>";
  for (var c = 0; c < datos.columnas.length; c++) {
    tablaDatos += "<th>" + escaparHTML(datos.columnas[c].nombre) + "</th>";
  }
  tablaDatos += "</tr>";
  for (var f = 0; f < datos.filas; f++) {
    tablaDatos += "<tr><td>" + (f + 1) + "</td>";
    for (var c2 = 0; c2 < datos.columnas.length; c2++) {
      var v = datos.columnas[c2].valores[f];
      tablaDatos += "<td>" + (v === null || v === undefined ? "" : escaparHTML(v)) + "</td>";
    }
    tablaDatos += "</tr>";
  }
  tablaDatos += "</table>";

  // resultados del cluster en otra tabla
  var tablaRes = "";
  if (datos.asignaciones && datos.asignaciones.length > 0) {
    tablaRes = "<h3>2. Resultados del agrupamiento</h3><table border='1' cellpadding='4' style='border-collapse:collapse;'><tr><th>Fila</th><th>Clúster</th></tr>";
    var total = Math.min(datos.asignaciones.length, datos.filas);
    for (var i = 0; i < total; i++) {
      tablaRes += "<tr><td>" + (filaDeAsignacion(i) + 1) + "</td><td>" + (datos.asignaciones[i] + 1) + "</td></tr>";
    }
    tablaRes += "</table>";
  }

  var html =
    "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>" +
    "<head><meta charset='utf-8'><title>Resolución Paso a Paso - MultiStats</title>" +
    "<style>body{font-family:Arial,sans-serif;color:#132e2b;line-height:1.6;} " +
    "h2,h3{color:#005953;} th{background:#005953;color:#ffffff;} .dash-paso-card{border:1px solid #cfe6e2;padding:12px;margin-bottom:12px;} " +
    ".dash-paso-formula{font-family:'Courier New',monospace;background:#f4faf8;} .dash-paso-desc{font-style:italic;color:#4a6b66;}</style></head>" +
    "<body><h2>MultiStats · Resolución Paso a Paso</h2>" +
    "<p><strong>Universidad Nacional del Altiplano - Facultad de Ingeniería Estadística e Informática</strong></p>" +
    "<hr><h3>1. Tabla de datos</h3>" + tablaDatos + tablaRes +
    "<h3>" + (tablaRes ? "3" : "2") + ". Resolución paso a paso</h3>" + quitarVariablesCSS(contenido.innerHTML) + "</body></html>";

  var blob = new Blob([html], { type: "application/msword;charset=utf-8" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = "multistats_resolucion_paso_a_paso.doc";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Documento Word exportado con éxito.", "exito");
  }
}

// Muestra el toast de completado idéntico al de la imagen
function mostrarToastCompletado(segundos) {
  var toast = document.getElementById("dash-toast-completado");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "dash-toast-completado";
    toast.className = "dash-toast-completado";
    document.body.appendChild(toast);
  }
  toast.innerHTML = "<span class='dash-toast-check'>✓</span> Clustering completado en " + (segundos || "0.03") + "s";
  toast.style.display = "flex";

  clearTimeout(toast._timer);
  toast._timer = setTimeout(function () {
    toast.style.display = "none";
  }, 3500);
}

// Conexión del botón EJECUTAR del panel derecho
// sinSortear = true para no cambiar los centroides aleatorios (ej: al reiniciar)
function ejecutarClusteringDashboard(sinSortear) {
  var vars = obtenerVariablesPrincipales();
  if (!vars.x) {
    if (typeof window.mostrarToast === "function") window.mostrarToast("Faltan variables numéricas.", "error");
    return;
  }

  var info = prepararDatosCluster(vars);
  var n = info.matriz.length;
  var config = leerParametrosDashboard(n);
  var k = config.k;

  // en modo aleatorio cada vez que se ejecuta se sortean otros centroides iniciales
  // (si hay semilla, siempre los mismos)
  reiniciarAzar();
  if (inicialesCluster.modo === "aleatorio" && sinSortear !== true) {
    inicialesCluster.aleatorios = sortearIndices(n, k);
    inicialesCluster.intentos = 1;
    // K-Means y K-Medoids: se prueban 10 sorteos y se queda el mejor (si no es muy lento)
    if ((config.algoritmo === "kmeans" || config.algoritmo === "kmedoids") && n > k) {
      inicialesCluster.aleatorios = elegirMejorInicio(info.matriz, config, 10, inicialesCluster.aleatorios);
      inicialesCluster.intentos = 10;
    }
  }

  var inicio = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
  // la resolucion paso a paso corre el algoritmo y guarda las asignaciones
  actualizarResolucionPasoAPaso();
  var fin = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
  var tiempoSeg = ((fin - inicio) / 1000).toFixed(2);
  if (Number(tiempoSeg) === 0) tiempoSeg = "0.03";

  // Redibujamos la tabla y la tabla de resultados
  dibujarTabla();
  dibujarSelectoresIniciales();

  // Si estamos en un tab de gráfico, lo refrescamos
  var tabActivo = document.querySelector(".dash-res-tab--activo");
  if (tabActivo && tabActivo.getAttribute("data-tab") !== "pasos") {
    generarGraficoEnTab(tabActivo.getAttribute("data-tab"));
  }

  // Notificación tipo toast de la imagen
  mostrarToastCompletado(tiempoSeg);

  // Actualizamos la barra de estado inferior
  var footerEstado = document.getElementById("dash-footer-estado");
  if (footerEstado) {
    footerEstado.innerHTML =
      "<span class='dash-footer-item'>Listo</span> | " +
      "<span class='dash-footer-item'>" + n + " observaciones</span> | " +
      "<span class='dash-footer-item'>" + info.nombres.length + (info.nombres.length === 1 ? " variable" : " variables") + "</span> | " +
      "<span class='dash-footer-item'>K=" + k + "</span>";
  }
}

// Marca el boton Aleatorio o Manual y muestra/oculta los selectores
function marcarModoIniciales() {
  var btnA = document.getElementById("dash-centroides-aleatorio");
  var btnM = document.getElementById("dash-centroides-manual");
  if (btnA) btnA.classList.toggle("dash-toggle-btn--activo", inicialesCluster.modo === "aleatorio");
  if (btnM) btnM.classList.toggle("dash-toggle-btn--activo", inicialesCluster.modo === "manual");
  dibujarSelectoresIniciales();
}

// El parametro q solo se ve con Minkowski
function actualizarCampoQDashboard() {
  var campo = document.getElementById("dash-campo-q");
  var dist = document.getElementById("dash-select-distancia");
  if (campo && dist) campo.style.display = dist.value === "minkowski" ? "block" : "none";

  // cada algoritmo muestra solo los campos que usa
  var alg = document.getElementById("dash-select-algoritmo");
  var valor = alg ? alg.value : "kmeans";
  var campoJer = document.getElementById("dash-campo-jerarquico");
  if (campoJer) campoJer.style.display = valor === "jerarquico" ? "block" : "none";
  var campoClara = document.getElementById("dash-campo-clara");
  if (campoClara) campoClara.style.display = valor === "clara" ? "block" : "none";
  // el jerarquico y CLARA no usan centros iniciales
  var campoIni = document.getElementById("dash-campo-iniciales");
  if (campoIni) campoIni.style.display = (valor === "jerarquico" || valor === "clara") ? "none" : "block";
  // el enlace solo sirve en el aglomerativo
  var tipoJer = document.getElementById("dash-select-tipo-jerarquico");
  var campoEnlace = document.getElementById("dash-campo-enlace");
  if (campoEnlace && tipoJer) campoEnlace.style.display = tipoJer.value === "divisivo" ? "none" : "block";
}

// Activa la tarjeta de outliers (si estaba apagada) y la muestra sola
function mostrarTarjetaOutliers() {
  for (var i = 0; i < catalogoFormulas.length; i++) {
    if (catalogoFormulas[i].id === "outliers" && !catalogoFormulas[i].activa) {
      catalogoFormulas[i].activa = true;
      guardarConfigFormulas();
    }
  }
  cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
  filtrarPasoAPaso("varianza", document.querySelector('[data-filtro="varianza"]'));
  var tarjetas = document.querySelectorAll(".dash-paso-card");
  for (var t = 0; t < tarjetas.length; t++) {
    var titulo = tarjetas[t].querySelector(".dash-paso-titulo");
    if (titulo && titulo.textContent.indexOf("outliers") !== -1 && tarjetas[t].scrollIntoView) {
      tarjetas[t].scrollIntoView({ behavior: "smooth" });
    }
  }
}

// Reinicia a los valores iniciales
function reiniciarDashboard() {
  var kInput = document.getElementById("dash-input-k");
  if (kInput) kInput.value = 2;
  var algSelect = document.getElementById("dash-select-algoritmo");
  if (algSelect) algSelect.value = "kmeans";
  var distSelect = document.getElementById("dash-select-distancia");
  if (distSelect) distSelect.value = "euclidiana";
  var umbral = document.getElementById("dash-select-umbral-z");
  if (umbral) umbral.value = "3";

  // vuelve a los centroides iniciales repartidos (A y D con los datos de ejemplo)
  inicialesCluster.modo = "aleatorio";
  inicialesCluster.aleatorios = null;
  inicialesCluster.manuales = null;
  marcarModoIniciales();
  actualizarCampoQDashboard();

  ejecutarClusteringDashboard(true);
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Parámetros y cálculos restablecidos.", "info");
  }
}

// Ajuste del valor de K mediante los botones + y -
function cambiarK(delta) {
  var kInput = document.getElementById("dash-input-k");
  if (!kInput) return;
  var val = Number(kInput.value) || 2;
  val = Math.max(1, Math.min(datos.filas || 6, val + delta));
  kInput.value = val;
  ejecutarClusteringDashboard();
}

// Inicialización de los eventos del dashboard
function inicializarDashboardEventos() {
  cargarConfigFormulas(); // formulas y orden que el usuario dejo la ultima vez
  if (typeof cargarHistorialCambios === "function") cargarHistorialCambios();
  dibujarTabla();
  actualizarResolucionPasoAPaso();
  dibujarTablaResultados();

  var btnEjecutar = document.getElementById("dash-btn-ejecutar");
  if (btnEjecutar) btnEjecutar.addEventListener("click", function () {
    respuestaCalculoLento = {}; // con el boton se vuelve a preguntar si el calculo es lento
    ejecutarClusteringDashboard();
  });

  var btnReiniciar = document.getElementById("dash-btn-reiniciar");
  if (btnReiniciar) btnReiniciar.addEventListener("click", reiniciarDashboard);

  var btnStepUp = document.getElementById("dash-k-up");
  if (btnStepUp) btnStepUp.addEventListener("click", function () { cambiarK(1); });

  var btnStepDown = document.getElementById("dash-k-down");
  if (btnStepDown) btnStepDown.addEventListener("click", function () { cambiarK(-1); });

  var kInput = document.getElementById("dash-input-k");
  if (kInput) kInput.addEventListener("change", ejecutarClusteringDashboard);

  // Botones de exportar
  var btnWord = document.getElementById("dash-export-word");
  if (btnWord) btnWord.addEventListener("click", exportarResolucionWord);
  var btnWord2 = document.getElementById("dash-export-word-2");
  if (btnWord2) btnWord2.addEventListener("click", exportarResolucionWord);

  var btnPdf = document.getElementById("dash-export-pdf");
  if (btnPdf) btnPdf.addEventListener("click", function () { window.print(); });
  var btnPdf2 = document.getElementById("dash-export-pdf-2");
  if (btnPdf2) btnPdf2.addEventListener("click", function () { window.print(); });

  var btnInforme = document.getElementById("dash-generar-informe");
  if (btnInforme) btnInforme.addEventListener("click", function () {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    window.print();
  });

  // Toggle de centroides aleatorio / manual
  var toggleAleatorio = document.getElementById("dash-centroides-aleatorio");
  var toggleManual = document.getElementById("dash-centroides-manual");
  if (toggleAleatorio && toggleManual) {
    toggleAleatorio.addEventListener("click", function () {
      inicialesCluster.modo = "aleatorio";
      marcarModoIniciales();
      ejecutarClusteringDashboard();
    });
    toggleManual.addEventListener("click", function () {
      // al pasar a manual se empieza con los que estaban, y el usuario los cambia
      var info = obtenerDatosCluster(obtenerVariablesPrincipales());
      var n = info.matriz.length;
      inicialesCluster.manuales = obtenerIndicesIniciales(n, leerParametrosDashboard(n).k).slice();
      inicialesCluster.modo = "manual";
      marcarModoIniciales();
      ejecutarClusteringDashboard(true);
    });
  }

  // si cambia el algoritmo, la distancia, q o el umbral, se vuelve a calcular (sin sortear de nuevo)
  var idsParametros = ["dash-select-algoritmo", "dash-select-distancia", "dash-input-q", "dash-select-umbral-z",
    "dash-select-tipo-jerarquico", "dash-select-enlace", "dash-input-clara-muestras", "dash-input-clara-tamano"];
  for (var p = 0; p < idsParametros.length; p++) {
    var control = document.getElementById(idsParametros[p]);
    if (control) {
      control.addEventListener("change", function () {
        actualizarCampoQDashboard();
        ejecutarClusteringDashboard(true);
      });
    }
  }
  actualizarCampoQDashboard();
  dibujarSelectoresIniciales();
}

// Opciones del menu Metodos (antes estaban en la barra de la izquierda)
function ejecutarMetodo(accion) {
  cerrarTodosDropdowns();

  if (accion === "kmeans") {
    var alg = document.getElementById("dash-select-algoritmo");
    if (alg) alg.value = "kmeans";
    ejecutarClusteringDashboard();
    cambiarTabResolucion("cluster", document.querySelector('[data-tab="cluster"]'));
  } else if (accion === "kmedoids") {
    var alg2 = document.getElementById("dash-select-algoritmo");
    if (alg2) alg2.value = "kmedoids";
    ejecutarClusteringDashboard();
    cambiarTabResolucion("cluster", document.querySelector('[data-tab="cluster"]'));
  } else if (accion === "elegir-k") {
    analizarEleccionK();
  } else if (accion === "tendencia") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("media", document.querySelector('[data-filtro="media"]'));
  } else if (accion === "dispersion") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("varianza", document.querySelector('[data-filtro="varianza"]'));
  } else if (accion === "boxplot") {
    cambiarTabResolucion("boxplot", document.querySelector('[data-tab="boxplot"]'));
  } else if (accion === "covarianza") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("covarianza", document.querySelector('[data-filtro="covarianza"]'));
  } else if (accion === "correlacion") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("correlacion", document.querySelector('[data-filtro="correlacion"]'));
  } else if (accion === "matriz") {
    ejecutarAccionMenu("matriz-correlaciones");
  } else if (accion === "pca") {
    accionesMenu.pca();
  } else if (accion === "limpieza") {
    // antes borraba filas directo; ahora primero muestra el diagnostico
    mostrarDiagnosticoLimpieza();
  } else if (accion === "escalamiento") {
    ejecutarAccionMenu("toggle-estandarizar");
  } else if (accion === "exploracion") {
    ejecutarAccionMenu("resumen-univariado");
  } else if (accion === "outliers") {
    mostrarTarjetaOutliers();
  } else if (accion === "transformaciones") {
    abrirModalSeccion("estadistica");
  } else if (accion === "jerarquico" || accion === "pam" || accion === "clara") {
    // se elige el algoritmo en el panel y se muestra su tarjeta paso a paso
    var alg3 = document.getElementById("dash-select-algoritmo");
    if (alg3) alg3.value = accion;
    actualizarCampoQDashboard();
    ejecutarClusteringDashboard(true);
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("cluster", document.querySelector('[data-filtro="cluster"]'));
  } else if (accion === "evaluacion") {
    cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
    filtrarPasoAPaso("cluster", document.querySelector('[data-filtro="cluster"]'));
  } else if (accion === "conclusiones") {
    var interpCard = document.querySelector(".dash-card-interp");
    if (interpCard) {
      interpCard.scrollIntoView({ behavior: "smooth" });
      interpCard.style.outline = "2px solid #00a896";
      setTimeout(function () { interpCard.style.outline = "none"; }, 1500);
    }
  }
}

// Funciones adicionales de utilidad para el Dashboard

function limpiarTablaDatos() {
  if (confirm("¿Deseas restablecer la tabla a los datos predeterminados de la sesión?")) {
    if (typeof guardarCopiaDatos === "function") guardarCopiaDatos();
    datos.columnas = [
      { nombre: "Estudiante", tipo: "categorica", valores: ["A", "B", "C", "D", "E", "F"] },
      { nombre: "Horas de estudio", tipo: "numerica", valores: [1, 3, 5, 7, 9, 11] },
      { nombre: "Nota promedio", tipo: "numerica", valores: [9, 11, 13, 16, 18, 20] }
    ];
    datos.filas = 6;
    datos.asignaciones = [0, 0, 0, 1, 1, 1];
    dibujarTabla();
    notificarCambioDatos();
    ejecutarClusteringDashboard();
  }
}

function filtrarDatosValidos() {
  if (typeof guardarCopiaDatos === "function") guardarCopiaDatos();
  var filasValidas = [];
  for (var f = 0; f < datos.filas; f++) {
    var valida = true;
    for (var c = 0; c < datos.columnas.length; c++) {
      var v = datos.columnas[c].valores[f];
      if (v === null || v === undefined || v === "") {
        valida = false;
        break;
      }
    }
    if (valida) filasValidas.push(f);
  }
  for (var c2 = 0; c2 < datos.columnas.length; c2++) {
    datos.columnas[c2].valores = filasValidas.map(function(idx) { return datos.columnas[c2].valores[idx]; });
  }
  datos.filas = filasValidas.length;
  if (datos.asignaciones) {
    datos.asignaciones = filasValidas.map(function(idx) { return datos.asignaciones[idx]; });
  }
  dibujarTabla();
  notificarCambioDatos();
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast("Filtro aplicado: " + datos.filas + " observaciones válidas.");
  }
}

function abrirModalSeccion(nombreSeccion) {
  var modal = document.getElementById("dash-modal-avanzado");
  if (!modal) return;
  modal.style.display = "flex";

  // las listas de variables se refrescan (por si se agrego o lleno una columna)
  if (typeof actualizarSelectoresVariables === "function") actualizarSelectoresVariables();

  if (typeof mostrarSeccion === "function") {
    mostrarSeccion(nombreSeccion);
  }
  
  var titulos = {
    datos: "Gestión de Datos y Hoja de Cálculo",
    estadistica: "Análisis Estadístico e Inferencia",
    aprendizaje: "Parámetros Avanzados de Aprendizaje no Supervisado",
    graficos: "Visualizaciones y Gráficos Exploratorios",
    resultados: "Reporte de Resultados Analíticos"
  };
  var tituloModal = document.getElementById("dash-modal-titulo");
  if (tituloModal) {
    tituloModal.textContent = titulos[nombreSeccion] || "Herramientas Avanzadas";
  }
}

function cerrarModalSeccion() {
  var modal = document.getElementById("dash-modal-avanzado");
  if (modal) modal.style.display = "none";
}

function activarTabResolucionDirecta() {
  cambiarTabResolucion("pasos", document.querySelector('[data-tab="pasos"]'));
}

function mostrarAyudaDashboard() {
  alert(
    "MultiStats · Aprendizaje no supervisado\n\n" +
    "Plataforma de clustering y análisis estadístico diseñada para la Universidad Nacional del Altiplano (FINESI).\n\n" +
    "• Edita cualquier celda haciendo clic sobre ella.\n" +
    "• Ajusta el valor de K y la métrica de distancia en el panel derecho y haz clic en EJECUTAR.\n" +
    "• Explora la resolución matemática detallada en las 6 tarjetas de la zona central.\n" +
    "• Exporta la resolución completa a Word o PDF con los botones superiores."
  );
}

document.addEventListener("DOMContentLoaded", inicializarDashboardEventos);
