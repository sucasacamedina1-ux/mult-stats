// Opciones que se agregaron al menu Analizar: perfil y silueta de los clusters, DBSCAN,
// comparar con grupos reales, analisis por grupos, normalidad, ANOVA y chi-cuadrado.
// Usa las piezas de submenus.js (opcion, conSubmenu, titulo, listaVariables...).

opcionesMenu.porGrupos = { variable: null, grupo: null };
opcionesMenu.normalidad = { variable: null };
opcionesMenu.anova = { excluidas: [] };
opcionesMenu.chi = { filas: null, columnas: null };
opcionesMenu.dbscan = { excluidas: [], eps: null, minPts: null, estandarizar: true };

// Columnas que sirven para agrupar: de texto (o numericas con pocos valores), con 2 a 20 categorias
function columnasDeGrupo() {
  var lista = [];
  for (var c = 0; c < datos.columnas.length; c++) {
    var col = datos.columnas[c];
    var t = tablaFrecuencias(col.valores);
    if (!t) continue;
    var niveles = t.filas.length;
    if (niveles < 2 || niveles > 20 || niveles >= t.total) continue;
    if (col.tipo === "numerica" && niveles > 10) continue;
    lista.push(col);
  }
  return lista;
}

function nombreGrupoValido(nombre) {
  var cols = columnasDeGrupo();
  for (var i = 0; i < cols.length; i++) if (cols[i].nombre === nombre) return nombre;
  return cols.length ? cols[0].nombre : null;
}

function listaColumnasGrupo(elegida, alElegir, saltar) {
  var cols = columnasDeGrupo();
  if (cols.length === 0) return "<div class='dash-sub-vacio'>No hay columnas para agrupar (texto con 2 a 20 categorías)</div>";
  var html = "";
  for (var c = 0; c < cols.length; c++) {
    if (cols[c].nombre === saltar) continue;
    (function (nombre) {
      html += opcion(escaparHTML(nombre), function () { alElegir(nombre); }, nombre === elegida);
    })(cols[c].nombre);
  }
  return html;
}

// Valores de la variable numerica separados por las categorias de la columna de grupo
function separarPorGrupo(colNum, colGrupo) {
  var grupos = {};
  var orden = [];
  for (var f = 0; f < datos.filas; f++) {
    var g = colGrupo.valores[f];
    var v = colNum.valores[f];
    if (esValorPerdido(g) || esValorPerdido(v) || isNaN(Number(v))) continue;
    var clave = String(g).trim();
    if (!grupos[clave]) { grupos[clave] = []; orden.push(clave); }
    grupos[clave].push(Number(v));
  }
  orden.sort(function (a, b) { return a.localeCompare(b, "es", { numeric: true }); });
  return orden.map(function (n) { return { nombre: n, valores: grupos[n] }; });
}

// El resultado del cluster que esta en el panel (mismo algoritmo, K y centros iniciales)
function clusterActual() {
  var calc = calcularClusterDashboard();
  if (!calc || !calc.res) {
    avisarEstadistica("Primero ejecuta el clúster (botón EJECUTAR del panel de parámetros).");
    return null;
  }
  return calc;
}

function textoAlfa() {
  return formatearNumero(1 - opcionesMenu.nivel, 2);
}

var accionesExtra = {

  // ---- Perfil de los clusters: que caracteriza a cada grupo ----
  perfil: function () {
    var calc = clusterActual();
    if (!calc) return;
    var perfil = perfilClusters(calc.matrizOriginal, calc.res.asignaciones, calc.nombres);
    limpiarResultados();
    mostrarTituloResultado("Perfil de los clústeres (" + perfil.k + " grupos)");
    mostrarParrafo("Media de cada variable en cada clúster (en sus unidades originales). La última parte es un ANOVA por variable: " +
      "si p < " + textoAlfa() + ", esa variable separa a los grupos; η² dice qué parte de su variación explican los grupos.");
    var enc = ["Variable"];
    for (var g = 0; g < perfil.k; g++) enc.push("Clúster " + (g + 1) + " (n = " + perfil.tamanos[g] + ")");
    enc = enc.concat(["Media general", "F", "p-valor", "η²"]);
    var filas = perfil.variables.map(function (v) {
      return [v.nombre].concat(v.medias.map(function (m) { return formatearNumero(m, 3); }))
        .concat([formatearNumero(v.mediaGeneral, 3), formatearNumero(v.F, 3), textoP(v.p), formatearNumero(v.eta2, 3)]);
    });
    mostrarTabla(enc, filas);

    mostrarSubtitulo("¿Qué caracteriza a cada clúster?");
    for (var c = 0; c < perfil.k; c++) {
      var rasgos = [];
      for (var i = 0; i < perfil.variables.length; i++) {
        var v = perfil.variables[i];
        if (v.desviacionGeneral === null || v.desviacionGeneral === 0 || v.medias[c] === null) continue;
        var z = (v.medias[c] - v.mediaGeneral) / v.desviacionGeneral;
        if (z >= 0.5) rasgos.push(v.nombre + " alto (" + formatearNumero(z, 2) + " desv. sobre la media)");
        else if (z <= -0.5) rasgos.push(v.nombre + " bajo (" + formatearNumero(z, 2) + " desv.)");
      }
      mostrarParrafo("Clúster " + (c + 1) + " (" + perfil.tamanos[c] + " observaciones): " +
        (rasgos.length ? rasgos.join(" · ") : "valores cercanos al promedio en todas las variables") + ".");
    }
    var separa = perfil.variables.filter(function (v) { return v.p !== null && v.p < 1 - opcionesMenu.nivel; })
      .sort(function (a, b) { return (b.eta2 || 0) - (a.eta2 || 0); });
    if (separa.length) {
      mostrarInterpretacion("Las variables que más separan a los grupos son: " + separa.map(function (v) {
        return v.nombre + " (η² = " + formatearNumero(v.eta2, 2) + ")";
      }).join(", ") + ".");
    }
    mostrarSeccion("resultados");
  },

  // ---- Grafico de silueta del cluster actual ----
  silueta: function () {
    var calc = clusterActual();
    if (!calc) return;
    var sil = calcularSilueta(calc.matriz, calc.res.asignaciones, calc.config.distancia, calc.config.q);
    if (!sil) { avisarEstadistica("Se necesitan al menos 2 grupos para la silueta."); return; }
    limpiarResultados();
    mostrarTituloResultado("Gráfico de silueta");
    mostrarGrafico(dibujarSilueta(sil.s, calc.res.asignaciones, calc.etiquetas, sil.promedio));
    var negativos = sil.s.filter(function (v) { return v < 0; }).length;
    mostrarParrafo("Cada barra es una observación: s(i) = (b − a) / máx(a, b). Cerca de 1 está bien ubicada; cerca de 0 está entre dos grupos; " +
      "si es negativa, quizá debería estar en otro clúster. La línea punteada es el promedio.");
    mostrarInterpretacion("Silueta promedio = " + formatearNumero(sil.promedio, 3) + " (" + interpretarSilueta(sil.promedio) + ")" +
      (negativos ? ". Hay " + negativos + (negativos === 1 ? " observación" : " observaciones") + " con silueta negativa." : "."));
    mostrarSeccion("resultados");
  },

  // ---- Comparar el cluster con una columna de grupos reales ----
  comparar: function (nombreReal) {
    var calc = clusterActual();
    if (!calc) return;
    var colReal = datos.columnas[buscarIndiceColumna(nombreReal)];
    if (!colReal) { avisarEstadistica("Elige la columna con los grupos reales."); return; }
    var reales = calc.filas.map(function (f) { return colReal.valores[f]; });
    var res = compararConReales(calc.res.asignaciones, reales);
    if (!res) { avisarEstadistica("No hay datos suficientes para comparar."); return; }
    limpiarResultados();
    mostrarTituloResultado("Clústeres comparados con «" + nombreReal + "»");
    mostrarKPIs([
      { etiqueta: "Pureza", valor: formatearNumero(res.pureza * 100, 1) + " %", icono: "ajuste", nota: "bien agrupados" },
      { etiqueta: "Índice de Rand", valor: formatearNumero(res.rand, 3), icono: "relacion" },
      { etiqueta: "Rand ajustado", valor: formatearNumero(res.ari, 3), icono: "prueba", nota: "1 = idéntico, 0 = al azar" }
    ]);
    var enc = ["Clúster"].concat(res.clases).concat(["Total", "Grupo real más común"]);
    var filas = [];
    for (var f = 0; f < res.clusters.length; f++) {
      var total = res.tabla[f].reduce(function (s, v) { return s + v; }, 0);
      filas.push(["Clúster " + (res.clusters[f] + 1)].concat(res.tabla[f].map(String)).concat([String(total), res.mayoritaria[f]]));
    }
    mostrarSubtitulo("Tabla de confusión (filas = clúster, columnas = grupo real)");
    mostrarTabla(enc, filas);
    mostrarParrafo("Pureza = observaciones que caen en el grupo real más común de su clúster / n. " +
      "Rand = proporción de parejas de observaciones en las que el clúster y el grupo real coinciden (juntas o separadas). " +
      "El Rand ajustado descuenta lo que coincidiría por azar.");
    mostrarSeccion("resultados");
  },

  // ---- DBSCAN ----
  dbscan: function () {
    var op = opcionesMenu.dbscan;
    var cols = columnasNumericas().filter(function (c) { return op.excluidas.indexOf(c.nombre) === -1; });
    if (cols.length < 1) { avisarEstadistica("Marca al menos una variable."); return; }
    var vars = obtenerVariablesPrincipales();
    var d = obtenerDatosCluster({ variables: cols, x: cols[0], etiquetas: vars.etiquetas });
    if (d.matriz.length < 3) { avisarEstadistica("Se necesitan al menos 3 filas completas."); return; }
    var matriz = op.estandarizar ? estandarizarMatriz(d.matriz) : d.matriz;
    var minPts = op.minPts || Math.max(3, Math.min(10, 2 * cols.length));
    var kdist = distanciasK(matriz, minPts - 1);
    var eps = op.eps || sugerirEps(kdist);
    var res = ejecutarDBSCAN(matriz, eps, minPts, "euclidiana", 2);

    limpiarResultados();
    mostrarTituloResultado("DBSCAN: agrupamiento por densidad");
    mostrarParrafo("Variables: " + d.nombres.join(", ") + " · " + d.matriz.length + " observaciones · distancia euclidiana" +
      (op.estandarizar ? " con datos estandarizados (Z)." : "."));
    mostrarKPIs([
      { etiqueta: "Grupos", valor: String(res.k), icono: "grupos" },
      { etiqueta: "Ruido", valor: String(res.ruido), icono: "conteo", nota: formatearNumero(100 * res.ruido / res.n, 1) + " % de los datos" },
      { etiqueta: "eps", valor: formatearNumero(eps, 3), icono: "relacion", nota: op.eps ? "elegido" : "sugerido (codo)" },
      { etiqueta: "minPts", valor: String(minPts), icono: "conteo" }
    ]);
    mostrarSubtitulo("Paso 1: elegir eps con la curva de distancia al vecino " + (minPts - 1));
    var xs = kdist.map(function (v, i) { return i + 1; });
    mostrarGrafico(dibujarLineaPuntos(xs, kdist, "Distancia al vecino " + (minPts - 1) + " (ordenada)", "Observaciones ordenadas", "Distancia",
      { lineaH: eps, textoLineaH: "eps = " + formatearNumero(eps, 3) }));
    mostrarParrafo("Se ordenan las distancias de cada punto a su vecino número " + (minPts - 1) + ". Donde la curva sube de golpe (el codo) " +
      "empiezan los puntos aislados: ese valor es un buen eps.");
    mostrarSubtitulo("Paso 2: puntos núcleo, frontera y ruido");
    mostrarTabla(["Tipo", "Regla", "Cantidad"], [
      ["Núcleo", "tiene ≥ " + minPts + " puntos a distancia ≤ eps (contándose)", String(res.nucleos)],
      ["Frontera", "no es núcleo pero está a ≤ eps de un núcleo", String(res.n - res.nucleos - res.ruido)],
      ["Ruido", "ni núcleo ni frontera", String(res.ruido)]
    ]);
    var filas = res.tamanos.map(function (t, g) { return ["Grupo " + (g + 1), String(t)]; });
    filas.push(["Ruido", String(res.ruido)]);
    mostrarSubtitulo("Paso 3: grupos encontrados");
    mostrarTabla(["Grupo", "Observaciones"], filas);
    if (d.matriz[0].length >= 2) {
      mostrarGrafico(dibujarDBSCAN(d.matriz.map(function (f) { return f[0]; }), d.matriz.map(function (f) { return f[1]; }),
        res.asignaciones, res.k, d.nombres[0], d.nombres[1]));
    }
    if (res.k === 0) mostrarAdvertencia("No se formó ningún grupo: aumenta eps o baja minPts.");
    else if (res.k === 1 && res.ruido === 0) mostrarAdvertencia("Todo quedó en un solo grupo: baja eps para separar los grupos.");
    mostrarInterpretacion("DBSCAN encontró " + res.k + (res.k === 1 ? " grupo" : " grupos") + " sin decirle K, y marcó " + res.ruido +
      " observaciones como ruido (puntos aislados, posibles atípicos).");
    mostrarSeccion("resultados");
  },

  cambiarParametrosDbscan: function () {
    var op = opcionesMenu.dbscan;
    pedirDatos("Parámetros de DBSCAN", [
      { etiqueta: "eps (radio del vecindario)", valor: op.eps === null ? "" : op.eps, tipo: "number", ayuda: "Déjalo vacío para usar el sugerido por la curva (el codo)." },
      { etiqueta: "minPts (puntos para ser núcleo)", valor: op.minPts === null ? "" : op.minPts, tipo: "number", ayuda: "Vacío = 2 × número de variables (entre 3 y 10)." }
    ], function (v) {
      var eps = v[0].trim() === "" ? null : Number(v[0]);
      var mp = v[1].trim() === "" ? null : parseInt(v[1], 10);
      if (eps !== null && !(eps > 0)) return "eps debe ser un número mayor que 0.";
      if (mp !== null && !(mp >= 2)) return "minPts debe ser un entero de 2 o más.";
      op.eps = eps;
      op.minPts = mp;
      guardarOpcionesMenu();
      accionesExtra.dbscan();
      dibujarSubmenus();
    });
  },

  // ---- Analisis por grupos (una variable numerica separada por una columna de grupos) ----
  porGrupos: function () {
    var op = opcionesMenu.porGrupos;
    var nv = nombreValido(op.variable, 0);
    var ng = nombreGrupoValido(op.grupo);
    if (!nv || !ng) { avisarEstadistica("Se necesita una variable numérica y una columna para agrupar (por ejemplo Sexo o Carrera)."); return; }
    var grupos = separarPorGrupo(datos.columnas[buscarIndiceColumna(nv)], datos.columnas[buscarIndiceColumna(ng)]);
    if (grupos.length < 2) { avisarEstadistica("La columna de grupos necesita al menos 2 categorías con datos."); return; }
    var alfa = 1 - opcionesMenu.nivel;

    limpiarResultados();
    mostrarTituloResultado(nv + " según " + ng);
    var filas = [];
    var normales = true;
    for (var i = 0; i < grupos.length; i++) {
      var r = resumenUnivariado(grupos[i].valores);
      var sw = shapiroWilk(grupos[i].valores);
      if (sw && sw.p < alfa) normales = false;
      filas.push([grupos[i].nombre, String(r.n), formatearNumero(r.media, 3), formatearNumero(r.mediana, 3),
        formatearNumero(r.desviacionMuestral, 3), formatearNumero(r.minimo, 2), formatearNumero(r.maximo, 2),
        sw ? formatearNumero(sw.p, 4) + (sw.p < alfa ? " (no normal)" : " (normal)") : "—"]);
    }
    mostrarSubtitulo("Descriptivos por grupo");
    mostrarTabla([ng, "n", "Media", "Mediana", "Desv. estándar", "Mín", "Máx", "Shapiro-Wilk p"], filas);
    mostrarGrafico(dibujarCajasGrupos(grupos, nv, ng));

    var valores = grupos.map(function (g) { return g.valores; });
    if (grupos.length === 2) {
      var t = pruebaTDosMedias(valores[0], valores[1], opcionesMenu.nivel);
      var mw = pruebaMannWhitney(valores[0], valores[1]);
      mostrarSubtitulo("¿Hay diferencia entre los 2 grupos?");
      mostrarTabla(["Prueba", "Supone", "Estadístico", "p-valor", "Decisión"], [
        ["t de Welch", "normalidad", "t = " + formatearNumero(t ? t.t : null, 4) + " (gl " + formatearNumero(t ? t.gl : null, 1) + ")", textoP(t ? t.p : null), textoDecision(t ? t.p : null)],
        ["Mann-Whitney U", "nada (usa rangos)", "U = " + formatearNumero(mw ? mw.U : null, 2), textoP(mw ? mw.p : null), textoDecision(mw ? mw.p : null)]
      ]);
      mostrarInterpretacion((normales ? "Los grupos parecen normales (Shapiro-Wilk), así que la prueba indicada es la t de Welch: " + textoDecision(t ? t.p : null)
        : "Algún grupo no es normal, así que conviene Mann-Whitney: " + textoDecision(mw ? mw.p : null)) +
        " (H₀: los dos grupos son iguales, α = " + textoAlfa() + ").");
    } else {
      var an = anovaUnFactor(valores);
      var kw = pruebaKruskalWallis(valores);
      mostrarSubtitulo("¿Hay diferencia entre los " + grupos.length + " grupos?");
      mostrarTabla(["Prueba", "Supone", "Estadístico", "p-valor", "Decisión"], [
        ["ANOVA de un factor", "normalidad y varianzas parecidas", "F = " + formatearNumero(an ? an.F : null, 4) + " (gl " + (an ? an.glEntre + " y " + an.glDentro : "—") + ")", textoP(an ? an.p : null), textoDecision(an ? an.p : null)],
        ["Kruskal-Wallis H", "nada (usa rangos)", "H = " + formatearNumero(kw ? kw.H : null, 4) + " (gl " + (kw ? kw.gl : "—") + ")", textoP(kw ? kw.p : null), textoDecision(kw ? kw.p : null)]
      ]);
      if (an) mostrarTablaAnova(an);
      mostrarInterpretacion((normales ? "Los grupos parecen normales, así que la prueba indicada es el ANOVA: " + textoDecision(an ? an.p : null)
        : "Algún grupo no es normal, así que conviene Kruskal-Wallis: " + textoDecision(kw ? kw.p : null)) +
        " (H₀: todos los grupos son iguales, α = " + textoAlfa() + ").");
    }
    mostrarSeccion("resultados");
  },

  // ---- Normalidad ----
  normalidad: function () {
    var nv = nombreValido(opcionesMenu.normalidad.variable, 0);
    if (!nv) { avisarEstadistica("No hay variables numéricas."); return; }
    var valores = valoresNumericosValidos(datos.columnas[buscarIndiceColumna(nv)].valores);
    var sw = shapiroWilk(valores);
    if (!sw) { avisarEstadistica("Shapiro-Wilk necesita entre 3 y 5000 datos que no sean todos iguales."); return; }
    limpiarResultados();
    mostrarTituloResultado("Prueba de normalidad de Shapiro-Wilk: " + nv);
    mostrarParrafo("H₀: los datos vienen de una distribución normal · H₁: no son normales.");
    mostrarKPIs([
      { etiqueta: "W", valor: formatearNumero(sw.W, 4), icono: "prueba", nota: "1 = perfectamente normal" },
      { etiqueta: "p-valor", valor: textoP(sw.p), icono: "prueba" },
      { etiqueta: "n", valor: String(sw.n), icono: "conteo" }
    ]);
    mostrarTabla(["Medida", "Valor"], [
      ["W = (Σ aᵢ x₍ᵢ₎)² / Σ (xᵢ − x̄)²", formatearNumero(sw.W, 4)],
      ["Asimetría", formatearNumero(asimetria(valores), 3)],
      ["Curtosis (exceso)", formatearNumero(curtosis(valores), 3)]
    ]);
    mostrarGrafico(dibujarQQ(valores, nv));
    mostrarDecision(sw.p, 1 - opcionesMenu.nivel, "Los datos NO siguen una distribución normal: conviene una prueba no paramétrica.",
      "No hay evidencia contra la normalidad: se pueden usar la prueba t o el ANOVA.");
    mostrarSeccion("resultados");
  },

  normalidadTodas: function () {
    var cols = columnasNumericas();
    var filas = [];
    for (var c = 0; c < cols.length; c++) {
      var valores = valoresNumericosValidos(cols[c].valores);
      var sw = shapiroWilk(valores);
      if (!sw) continue;
      filas.push([cols[c].nombre, String(sw.n), formatearNumero(sw.W, 4), textoP(sw.p), formatearNumero(asimetria(valores), 3),
        formatearNumero(curtosis(valores), 3), sw.p < 1 - opcionesMenu.nivel ? "No normal" : "Normal"]);
    }
    if (filas.length === 0) { avisarEstadistica("No hay variables con datos suficientes."); return; }
    limpiarResultados();
    mostrarTituloResultado("Normalidad de todas las variables (Shapiro-Wilk)");
    mostrarTabla(["Variable", "n", "W", "p-valor", "Asimetría", "Curtosis", "Conclusión (α = " + textoAlfa() + ")"], filas);
    mostrarSeccion("resultados");
  },

  // ---- ANOVA con columnas como grupos ----
  anova: function () {
    var cols = columnasNumericas().filter(function (c) { return opcionesMenu.anova.excluidas.indexOf(c.nombre) === -1; });
    if (cols.length < 2) { avisarEstadistica("Marca al menos 2 columnas (cada una es un grupo)."); return; }
    var an = anovaUnFactor(cols.map(function (c) { return valoresNumericosValidos(c.valores); }));
    if (!an) { avisarEstadistica("Datos insuficientes para el ANOVA."); return; }
    limpiarResultados();
    mostrarTituloResultado("ANOVA de un factor: " + cols.map(function (c) { return c.nombre; }).join(", "));
    mostrarParrafo("H₀: todas las medias son iguales · H₁: al menos una es diferente.");
    mostrarTabla(["Grupo", "n", "Media"], cols.map(function (c, i) { return [c.nombre, String(an.tamanos[i]), formatearNumero(an.medias[i], 4)]; }));
    mostrarTablaAnova(an);
    mostrarDecision(an.p, 1 - opcionesMenu.nivel, "Al menos una media es diferente.", "No hay evidencia de diferencia entre las medias.");
    mostrarSeccion("resultados");
  },

  // ---- Chi-cuadrado de independencia ----
  chi: function () {
    var op = opcionesMenu.chi;
    var nf = nombreGrupoValido(op.filas);
    var cols = columnasDeGrupo();
    var nc = op.columnas;
    if (!nc || nc === nf || buscarIndiceColumna(nc) === -1) {
      nc = null;
      for (var i = 0; i < cols.length; i++) if (cols[i].nombre !== nf) { nc = cols[i].nombre; break; }
    }
    if (!nf || !nc) { avisarEstadistica("Se necesitan 2 columnas cualitativas (de 2 a 20 categorías cada una)."); return; }
    var res = chiCuadradoIndependencia(datos.columnas[buscarIndiceColumna(nf)].valores, datos.columnas[buscarIndiceColumna(nc)].valores);
    if (!res) { avisarEstadistica("Cada columna necesita al menos 2 categorías."); return; }
    limpiarResultados();
    mostrarTituloResultado("Chi-cuadrado de independencia: " + nf + " × " + nc);
    mostrarParrafo("H₀: " + nf + " y " + nc + " son independientes (no están relacionadas).");
    mostrarKPIs([
      { etiqueta: "χ²", valor: formatearNumero(res.chi2, 3), icono: "prueba" },
      { etiqueta: "gl", valor: String(res.gl), icono: "conteo" },
      { etiqueta: "p-valor", valor: textoP(res.p), icono: "prueba" },
      { etiqueta: "V de Cramér", valor: formatearNumero(res.v, 3), icono: "relacion", nota: "0 = nada · 1 = total" }
    ]);
    var obs = [];
    for (var f = 0; f < res.filas.length; f++) {
      obs.push([res.filas[f]].concat(res.observados[f].map(function (o, c) {
        return o + " (" + formatearNumero(res.esperados[f][c], 1) + ")";
      })).concat([String(res.totalFila[f])]));
    }
    obs.push(["Total"].concat(res.totalCol.map(String)).concat([String(res.n)]));
    mostrarSubtitulo("Tabla de contingencia: observado (esperado)");
    mostrarTabla([nf + " \\ " + nc].concat(res.columnas).concat(["Total"]), obs);
    mostrarParrafo("Esperado = total de la fila × total de la columna / n · χ² = Σ (O − E)² / E · gl = (filas − 1)(columnas − 1).");
    if (res.porcentajeEsperadosMenores5 > 20) {
      mostrarAdvertencia("El " + formatearNumero(res.porcentajeEsperadosMenores5, 0) + " % de las celdas tiene un esperado menor que 5: la aproximación χ² puede no ser confiable (junta categorías o usa más datos).");
    }
    mostrarDecision(res.p, 1 - opcionesMenu.nivel, nf + " y " + nc + " están relacionadas.", "No hay evidencia de relación entre " + nf + " y " + nc + ".");
    mostrarSeccion("resultados");
  },

  // ---- Agregar las puntuaciones CP1 y CP2 a la tabla (para agrupar con ellas) ----
  agregarComponentes: function () {
    var cols = columnasNumericas().filter(function (c) { return opcionesMenu.pca.excluidas.indexOf(c.nombre) === -1 && !/^CP\d+$/.test(c.nombre); });
    if (cols.length < 2) { avisarEstadistica("El PCA necesita al menos 2 variables numéricas."); return; }
    var d = obtenerDatosCluster({ variables: cols, x: cols[0], etiquetas: null });
    var res = calcularPCA(d.matriz);
    if (!res) { avisarEstadistica("No se pudo calcular el PCA."); return; }
    guardarCopiaDatos();
    for (var k = 0; k < 2; k++) {
      var nombre = "CP" + (k + 1);
      var valores = [];
      for (var f = 0; f < datos.filas; f++) valores.push(null);
      for (var i = 0; i < d.filas.length; i++) valores[d.filas[i]] = Math.round(res.puntuaciones[i][k] * 10000) / 10000;
      var pos = buscarIndiceColumna(nombre);
      if (pos === -1) datos.columnas.push({ nombre: nombre, tipo: "numerica", valores: valores });
      else datos.columnas[pos].valores = valores;
    }
    registrarCambio("Se agregaron las columnas CP1 y CP2 (puntuaciones del PCA)");
    dibujarTabla();
    notificarCambioDatos();
    if (typeof window.mostrarToast === "function") window.mostrarToast("Se agregaron CP1 y CP2 a la tabla. Ahora puedes agruparlos con el clúster.", "exito");
  }
};

// Tabla clasica del ANOVA (fuente de variacion, SC, gl, CM, F, p)
function mostrarTablaAnova(an) {
  mostrarSubtitulo("Tabla del ANOVA");
  mostrarTabla(["Fuente", "Suma de cuadrados", "gl", "Cuadrado medio", "F", "p-valor"], [
    ["Entre grupos", formatearNumero(an.scEntre, 4), String(an.glEntre), formatearNumero(an.cmEntre, 4), formatearNumero(an.F, 4), textoP(an.p)],
    ["Dentro de grupos", formatearNumero(an.scDentro, 4), String(an.glDentro), formatearNumero(an.cmDentro, 4), "", ""],
    ["Total", formatearNumero(an.scTotal, 4), String(an.glEntre + an.glDentro), "", "", ""]
  ]);
  mostrarParrafo("F = CM entre / CM dentro · η² = SC entre / SC total = " + formatearNumero(an.eta2, 3) +
    " (proporción de la variación que explican los grupos).");
}

// ---- Submenus nuevos (se llaman desde dibujarMenuAnalizar) ----
function menuExtraInferencia(op) {
  var html = "";
  html += conSubmenu("sub-por-grupos", "Análisis por grupos", accionesExtra.porGrupos,
    titulo("Variable numérica") +
    listaVariables(nombreValido(op.porGrupos.variable, 0), function (n) { op.porGrupos.variable = n; guardarOpcionesMenu(); accionesExtra.porGrupos(); }) + separador +
    titulo("Agrupar por") +
    listaColumnasGrupo(nombreGrupoValido(op.porGrupos.grupo), function (n) { op.porGrupos.grupo = n; guardarOpcionesMenu(); accionesExtra.porGrupos(); }) + separador +
    nivelOpciones());
  html += conSubmenu("sub-normalidad", "Normalidad (Shapiro-Wilk)", accionesExtra.normalidad,
    titulo("Variable") +
    listaVariables(nombreValido(op.normalidad.variable, 0), function (n) { op.normalidad.variable = n; guardarOpcionesMenu(); accionesExtra.normalidad(); }) + separador +
    opcion("Todas las variables", accionesExtra.normalidadTodas, false) + separador +
    nivelOpciones());
  html += conSubmenu("sub-anova", "ANOVA de un factor", accionesExtra.anova,
    titulo("Columnas como grupos") +
    casillasVariables(op.anova.excluidas, function () {}) +
    opcion("Calcular ANOVA", accionesExtra.anova, false) + separador +
    "<div class='dash-sub-vacio'>Para una columna de grupos (Sexo, Carrera…) usa «Análisis por grupos»</div>" + separador +
    nivelOpciones());
  html += conSubmenu("sub-chi", "Chi-cuadrado (tablas de contingencia)", accionesExtra.chi,
    titulo("Filas") +
    listaColumnasGrupo(nombreGrupoValido(op.chi.filas), function (n) { op.chi.filas = n; guardarOpcionesMenu(); accionesExtra.chi(); }) + separador +
    titulo("Columnas") +
    listaColumnasGrupo(op.chi.columnas, function (n) { op.chi.columnas = n; guardarOpcionesMenu(); accionesExtra.chi(); }, nombreGrupoValido(op.chi.filas)) + separador +
    nivelOpciones());
  return html;
}

function menuExtraClusters(op) {
  var html = "";
  html += opcion("Perfil de los clústeres (qué caracteriza a cada uno)", accionesExtra.perfil, false);
  html += opcion("Gráfico de silueta", accionesExtra.silueta, false);
  var reales = "";
  var colsGrupo = columnasDeGrupo();
  for (var i = 0; i < colsGrupo.length; i++) {
    (function (nombre) { reales += opcion(escaparHTML(nombre), function () { accionesExtra.comparar(nombre); }, false); })(colsGrupo[i].nombre);
  }
  html += conSubmenu("sub-comparar", "Comparar con grupos reales", function () {
    if (colsGrupo.length) accionesExtra.comparar(colsGrupo[colsGrupo.length - 1].nombre);
    else avisarEstadistica("No hay una columna con grupos reales (texto con 2 a 20 categorías).");
  }, titulo("Columna con el grupo verdadero") + (reales || "<div class='dash-sub-vacio'>No hay columnas de grupos</div>"));
  html += conSubmenu("sub-dbscan", "DBSCAN (por densidad, sin K)", accionesExtra.dbscan,
    titulo("Variables") +
    opcion("Todas las variables", function () { op.dbscan.excluidas = []; guardarOpcionesMenu(); accionesExtra.dbscan(); }, op.dbscan.excluidas.length === 0) +
    casillasVariables(op.dbscan.excluidas, accionesExtra.dbscan) + separador +
    opcion("Estandarizar (Z)", function () { op.dbscan.estandarizar = !op.dbscan.estandarizar; guardarOpcionesMenu(); accionesExtra.dbscan(); }, op.dbscan.estandarizar, true) +
    opcion("Cambiar eps y minPts… (" + (op.dbscan.eps === null ? "eps sugerido" : "eps " + op.dbscan.eps) + ")", accionesExtra.cambiarParametrosDbscan, false) +
    opcion("Volver al eps sugerido", function () { op.dbscan.eps = null; op.dbscan.minPts = null; guardarOpcionesMenu(); accionesExtra.dbscan(); }, false));
  return html;
}
