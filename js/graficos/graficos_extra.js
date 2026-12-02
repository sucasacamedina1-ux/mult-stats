// Graficos que se agregaron despues: linea con puntos (codo, silueta por K, sedimentacion,
// distancia k), grafico de silueta, biplot del PCA, varias cajas juntas, Q-Q normal y DBSCAN.
// Usan las mismas piezas de graficos.js (crearSVG, prepararPlanoXY, crearTarjetaGrafico...).

// Linea con puntos. opciones: { lineaH: valor (linea horizontal de referencia), textoLineaH,
// marcarX: x que se resalta, textoMarca, enteros: true si el eje X son enteros (K) }
function dibujarLineaPuntos(xs, ys, titulo, nombreX, nombreY, opciones) {
  opciones = opciones || {};
  if (xs.length === 0) return null;
  var todosY = ys.slice();
  if (opciones.lineaH !== undefined && opciones.lineaH !== null) todosY.push(opciones.lineaH);
  var plano = prepararPlanoXY(extremos(xs), extremos(todosY), titulo, nombreX, nombreY);
  var svg = plano.svg;
  var color = colorSerie(0);

  if (opciones.lineaH !== undefined && opciones.lineaH !== null) {
    var yRef = plano.y(opciones.lineaH);
    var ref = svgLinea(svg, plano.area.izquierda, yRef, plano.area.derecha, yRef, "graf-recta");
    ref.setAttribute("stroke-dasharray", "6 4");
    if (opciones.textoLineaH) {
      svgTexto(svg, plano.area.derecha - 4, yRef - 6, opciones.textoLineaH, 11, "end", "graf-valor-fuerte graf-halo");
    }
  }

  var g = svgElemento("g", { "class": "graf-puntos", "data-serie": 0 }, svg);
  var d = "";
  for (var i = 0; i < xs.length; i++) d += (i === 0 ? "M" : "L") + redondear2(plano.x(xs[i])) + "," + redondear2(plano.y(ys[i]));
  svgElemento("path", { d: d, fill: "none", stroke: color, "stroke-width": 2.5 }, g);
  for (var j = 0; j < xs.length; j++) {
    var p = dibujarPunto(g, plano.x(xs[j]), plano.y(ys[j]), color, j);
    marcarInteractivo(p, nombreX + " = " + formatearDato(xs[j]) + " · " + nombreY + " = " + formatearDato(ys[j]));
    if (opciones.marcarX !== undefined && xs[j] === opciones.marcarX) {
      svgCirculo(g, redondear2(plano.x(xs[j])), redondear2(plano.y(ys[j])), 10, "graf-atipico");
      if (opciones.textoMarca) {
        svgTexto(g, plano.x(xs[j]) + 14, plano.y(ys[j]) - 10, opciones.textoMarca, 11, "start", "graf-valor-fuerte graf-halo");
      }
    }
  }
  return crearTarjetaGrafico(svg, "linea", titulo, { resumen: titulo + ": " + xs.length + " puntos." });
}

// Grafico de silueta: una barra horizontal por observacion, ordenadas dentro de cada cluster
function dibujarSilueta(s, asignaciones, etiquetas, promedio) {
  var n = s.length;
  if (n === 0) return null;
  var k = 0;
  for (var i = 0; i < n; i++) if (asignaciones[i] + 1 > k) k = asignaciones[i] + 1;
  var orden = [];
  for (var c = 0; c < k; c++) {
    var del = [];
    for (var j = 0; j < n; j++) if (asignaciones[j] === c) del.push(j);
    del.sort(function (a, b) { return s[b] - s[a]; });
    orden.push(del);
  }
  var alturaBarra = n <= 40 ? 14 : (n <= 120 ? 5 : Math.max(1.2, 600 / n));
  var separacion = 12;
  var arriba = GRAF_FRANJA_TITULO + 22;
  var alto = Math.max(GRAF_ALTO, arriba + n * alturaBarra + k * separacion + 50);
  var izquierda = 90;
  var derecha = GRAF_ANCHO - 30;
  var titulo = "Gráfico de silueta (promedio = " + formatearNumero(promedio, 3) + ")";
  var svg = crearSVG(GRAF_ANCHO, alto);
  dibujarTituloGrafico(svg, { ancho: GRAF_ANCHO }, titulo);

  // escala de -1 a 1 (o de min(s) a 1)
  var minS = Math.min(0, Math.min.apply(null, s));
  var escX = function (v) { return izquierda + (v - minS) / (1 - minS) * (derecha - izquierda); };
  var abajo = alto - 40;
  var ejes = svgElemento("g", { "class": "graf-ejes" }, svg);
  var ticks = minS < 0 ? [-1, -0.5, 0, 0.25, 0.5, 0.75, 1].filter(function (t) { return t >= minS; }) : [0, 0.25, 0.5, 0.75, 1];
  for (var t = 0; t < ticks.length; t++) {
    var xt = escX(ticks[t]);
    svgLinea(ejes, xt, arriba - 6, xt, abajo, "graf-rejilla-linea");
    svgTexto(ejes, xt, abajo + 16, formatearNumero(ticks[t], 2), 11, "middle", "graf-tick");
  }
  svgTexto(ejes, (izquierda + derecha) / 2, alto - 8, "Coeficiente de silueta s(i)", 12, "middle", "graf-titulo-eje");
  // linea del promedio
  var xp = escX(promedio);
  var lp = svgLinea(svg, xp, arriba - 6, xp, abajo, "graf-recta");
  lp.setAttribute("stroke-dasharray", "6 4");

  var y = arriba;
  for (var g = 0; g < k; g++) {
    var color = colorSerie(g);
    var grupo = svgElemento("g", { "data-serie": g }, svg);
    var inicioGrupo = y;
    for (var b = 0; b < orden[g].length; b++) {
      var idx = orden[g][b];
      var x0 = escX(0);
      var x1 = escX(s[idx]);
      var barra = svgElemento("rect", {
        x: Math.min(x0, x1), y: y, width: Math.max(0.5, Math.abs(x1 - x0)), height: Math.max(1, alturaBarra - (alturaBarra > 4 ? 1.5 : 0)),
        fill: color, "class": "graf-barra"
      }, grupo);
      marcarInteractivo(barra, (etiquetas ? etiquetas[idx] : "Obs. " + (idx + 1)) + " · Cluster " + (g + 1) + " · s = " + formatearNumero(s[idx], 3), g);
      if (alturaBarra >= 12 && etiquetas) svgTexto(grupo, izquierda - 6, y + alturaBarra / 2, recortarTexto(etiquetas[idx], 10), 10, "end", "graf-tick").setAttribute("dy", "0.32em");
      y += alturaBarra;
    }
    if (alturaBarra < 12) {
      var tg = svgTexto(grupo, izquierda - 8, (inicioGrupo + y) / 2, "C" + (g + 1) + " (" + orden[g].length + ")", 11, "end", "graf-valor-fuerte");
      tg.setAttribute("dy", "0.32em");
    }
    y += separacion;
  }
  var series = [];
  for (var sg = 0; sg < k; sg++) series.push({ nombre: "Cluster " + (sg + 1) + " (" + orden[sg].length + ")", color: colorSerie(sg) });
  return crearTarjetaGrafico(svg, "silueta", titulo, { resumen: n + " observaciones en " + k + " clusters, silueta promedio " + formatearNumero(promedio, 3) + ".", series: series });
}

// Biplot del PCA: las observaciones en CP1-CP2 y una flecha por variable (sus cargas)
function dibujarBiplot(puntuaciones, cargas, nombresVar, etiquetas, explicada) {
  if (!puntuaciones.length || puntuaciones[0].length < 2) return null;
  var xs = puntuaciones.map(function (p) { return p[0]; });
  var ys = puntuaciones.map(function (p) { return p[1]; });
  // las flechas se agrandan para que se vean junto a los puntos
  var maxPunto = Math.max.apply(null, xs.concat(ys).map(Math.abs)) || 1;
  var maxCarga = 0;
  for (var v = 0; v < cargas.length; v++) maxCarga = Math.max(maxCarga, Math.abs(cargas[v][0]), Math.abs(cargas[v][1]));
  var factor = maxCarga > 0 ? 0.8 * maxPunto / maxCarga : 1;
  var todosX = xs.slice(), todosY = ys.slice();
  for (var v2 = 0; v2 < cargas.length; v2++) { todosX.push(cargas[v2][0] * factor); todosY.push(cargas[v2][1] * factor); }
  var titulo = "Biplot: CP1 (" + formatearNumero(explicada[0], 1) + " %) y CP2 (" + formatearNumero(explicada[1], 1) + " %)";
  var plano = prepararPlanoXY(extremos(todosX), extremos(todosY), titulo, "CP1 (" + formatearNumero(explicada[0], 1) + " %)", "CP2 (" + formatearNumero(explicada[1], 1) + " %)");
  var svg = plano.svg;

  var puntos = svgElemento("g", { "class": "graf-puntos", "data-serie": 0 }, svg);
  for (var i = 0; i < xs.length; i++) {
    var p = svgCirculo(puntos, redondear2(plano.x(xs[i])), redondear2(plano.y(ys[i])), xs.length > 100 ? 2.5 : 4, "graf-punto", colorSerie(0));
    marcarInteractivo(p, (etiquetas ? etiquetas[i] : "Obs. " + (i + 1)) + " · CP1 = " + formatearNumero(xs[i], 3) + " · CP2 = " + formatearNumero(ys[i], 3), 0);
  }
  var flechas = svgElemento("g", { "data-serie": 1 }, svg);
  var x0 = plano.x(0), y0 = plano.y(0);
  for (var f = 0; f < cargas.length; f++) {
    var x1 = plano.x(cargas[f][0] * factor);
    var y1 = plano.y(cargas[f][1] * factor);
    var linea = svgLinea(flechas, x0, y0, x1, y1, "graf-recta");
    linea.setAttribute("style", "stroke-width: 2.2");
    // punta de la flecha
    var ang = Math.atan2(y1 - y0, x1 - x0);
    var punta = "M" + redondear2(x1) + "," + redondear2(y1) +
      "L" + redondear2(x1 - 10 * Math.cos(ang - 0.4)) + "," + redondear2(y1 - 10 * Math.sin(ang - 0.4)) +
      "L" + redondear2(x1 - 10 * Math.cos(ang + 0.4)) + "," + redondear2(y1 - 10 * Math.sin(ang + 0.4)) + "Z";
    svgElemento("path", { d: punta, "class": "graf-recta", style: "fill: currentColor" }, flechas);
    var etiqueta = svgTexto(flechas, x1 + 8 * Math.cos(ang), y1 + 8 * Math.sin(ang), recortarTexto(nombresVar[f], 18), 11,
      Math.cos(ang) >= 0 ? "start" : "end", "graf-valor-fuerte graf-halo");
    etiqueta.setAttribute("dy", "0.32em");
    marcarInteractivo(etiqueta, nombresVar[f] + " · carga CP1 = " + formatearNumero(cargas[f][0], 3) + " · carga CP2 = " + formatearNumero(cargas[f][1], 3), 1);
  }
  return crearTarjetaGrafico(svg, "biplot", titulo, {
    resumen: xs.length + " observaciones en los dos primeros componentes y " + cargas.length + " variables como flechas.",
    series: [{ nombre: "Observaciones", color: colorSerie(0) }, { nombre: "Variables (cargas)", color: colorSerie(3), forma: "linea" }]
  });
}

// Varias cajas en un mismo grafico (una por grupo): grupos = [{ nombre, valores }]
function dibujarCajasGrupos(grupos, nombreVariable, nombreGrupo) {
  var validos = grupos.filter(function (g) { return g.valores.length >= 2; });
  if (validos.length === 0) return null;
  var resumenes = validos.map(function (g) {
    var q = cuartiles(g.valores);
    var iqr = q.q3 - q.q1;
    var li = q.q1 - 1.5 * iqr, ls = q.q3 + 1.5 * iqr;
    var dentro = g.valores.filter(function (v) { return v >= li && v <= ls; });
    return { nombre: g.nombre, q: q, min: Math.min.apply(null, dentro), max: Math.max.apply(null, dentro),
      atipicos: g.valores.filter(function (v) { return v < li || v > ls; }), n: g.valores.length, media: media(g.valores) };
  });
  var todos = [];
  resumenes.forEach(function (r) { todos.push(r.min, r.max); todos = todos.concat(r.atipicos); });
  var titulo = "Diagrama de caja de " + nombreVariable + " por " + nombreGrupo;
  var ejeY = ticksConHolgura(Math.min.apply(null, todos), Math.max.apply(null, todos), 6, 0.05);
  var area = areaGrafico(GRAF_ANCHO, GRAF_ALTO, margenGrafico(ejeY.valores, ejeY.paso));
  var escY = escalaDeTicks(ejeY, [area.abajo, area.arriba]);
  var svg = crearSVG(GRAF_ANCHO, GRAF_ALTO);
  dibujarTituloGrafico(svg, area, titulo);
  dibujarRejilla(svg, { y: escY }, area);
  dibujarEjes(svg, { y: escY }, area, { tituloY: nombreVariable, tituloX: nombreGrupo });

  var banda = (area.derecha - area.izquierda) / resumenes.length;
  var anchoCaja = Math.min(70, banda * 0.55);
  for (var i = 0; i < resumenes.length; i++) {
    var r = resumenes[i];
    var cx = area.izquierda + banda * (i + 0.5);
    var color = colorSerie(i);
    var g = svgElemento("g", { "class": "graf-caja", "data-serie": i }, svg);
    svgLinea(g, cx, escY(r.max), cx, escY(r.q.q3), "graf-bigote");
    svgLinea(g, cx - anchoCaja / 4, escY(r.max), cx + anchoCaja / 4, escY(r.max), "graf-bigote");
    svgLinea(g, cx, escY(r.q.q1), cx, escY(r.min), "graf-bigote");
    svgLinea(g, cx - anchoCaja / 4, escY(r.min), cx + anchoCaja / 4, escY(r.min), "graf-bigote");
    var caja = svgElemento("rect", { x: cx - anchoCaja / 2, y: escY(r.q.q3), width: anchoCaja, height: Math.max(0, escY(r.q.q1) - escY(r.q.q3)),
      rx: 4, fill: color, stroke: color, "class": "graf-caja-rect" }, g);
    marcarInteractivo(caja, r.nombre + " (n = " + r.n + ") · Mediana: " + formatearDato(r.q.q2) + " · Q1: " + formatearDato(r.q.q1) +
      " · Q3: " + formatearDato(r.q.q3) + " · Media: " + formatearDato(r.media), i);
    svgLinea(g, cx - anchoCaja / 2, escY(r.q.q2), cx + anchoCaja / 2, escY(r.q.q2), "graf-mediana");
    // la media como un rombo pequeño
    var ym = escY(r.media);
    svgElemento("path", { d: "M" + cx + "," + (ym - 5) + "L" + (cx + 5) + "," + ym + "L" + cx + "," + (ym + 5) + "L" + (cx - 5) + "," + ym + "Z",
      "class": "graf-mediana", style: "fill: none" }, g);
    for (var a = 0; a < r.atipicos.length; a++) {
      marcarInteractivo(svgCirculo(g, cx, escY(r.atipicos[a]), 4, "graf-atipico"), "Atípico · " + r.nombre + ": " + formatearDato(r.atipicos[a]), i);
    }
    svgTexto(g, cx, area.abajo + 19, recortarTexto(r.nombre, Math.max(6, Math.floor(banda / 7))), 11, "middle", "graf-tick");
  }
  return crearTarjetaGrafico(svg, "cajas", titulo, {
    resumen: resumenes.map(function (r) { return r.nombre + ": mediana " + formatearDato(r.q.q2); }).join(" · ") + ". El rombo marca la media."
  });
}

// Q-Q normal: si los puntos siguen la recta, los datos se parecen a una normal
function dibujarQQ(valores, nombre) {
  if (valores.length < 3) return null;
  var qq = puntosQQ(valores);
  var m = media(valores);
  var s = desviacionMuestral(valores);
  var titulo = "Gráfico Q-Q normal: " + nombre;
  var ry = extremos(qq.datos.concat([m + s * qq.teoricos[0], m + s * qq.teoricos[qq.teoricos.length - 1]]));
  var plano = prepararPlanoXY(extremos(qq.teoricos), ry, titulo, "Cuantil teórico normal (z)", nombre);
  var svg = plano.svg;
  var a = qq.teoricos[0], b = qq.teoricos[qq.teoricos.length - 1];
  svgLinea(svg, plano.x(a), plano.y(m + s * a), plano.x(b), plano.y(m + s * b), "graf-recta");
  var g = svgElemento("g", { "class": "graf-puntos", "data-serie": 0 }, svg);
  for (var i = 0; i < qq.datos.length; i++) {
    marcarInteractivo(dibujarPunto(g, plano.x(qq.teoricos[i]), plano.y(qq.datos[i]), colorSerie(0), i),
      "z = " + formatearNumero(qq.teoricos[i], 2) + " · " + nombre + " = " + formatearDato(qq.datos[i]));
  }
  return crearTarjetaGrafico(svg, "qq", titulo, { resumen: "Gráfico Q-Q de " + nombre + " con " + valores.length + " datos. La recta es x̄ + s·z." });
}

// DBSCAN en dos variables: un color por grupo y el ruido como circulos huecos
function dibujarDBSCAN(xs, ys, asignaciones, k, nombreX, nombreY) {
  var titulo = "DBSCAN: " + nombreX + " vs " + nombreY + " (" + k + (k === 1 ? " grupo" : " grupos") + ")";
  var plano = prepararPlanoXY(extremos(xs), extremos(ys), titulo, nombreX, nombreY);
  var svg = plano.svg;
  var capas = [];
  for (var c = 0; c < k; c++) capas.push(svgElemento("g", { "class": "graf-puntos", "data-serie": c }, svg));
  var capaRuido = svgElemento("g", { "data-serie": k }, svg);
  var cuentas = [];
  for (var c2 = 0; c2 <= k; c2++) cuentas.push(0);
  for (var i = 0; i < xs.length; i++) {
    var a = asignaciones[i];
    var texto = nombreX + ": " + formatearDato(xs[i]) + " · " + nombreY + ": " + formatearDato(ys[i]);
    if (a < 0) {
      marcarInteractivo(svgCirculo(capaRuido, redondear2(plano.x(xs[i])), redondear2(plano.y(ys[i])), 5, "graf-atipico"), "Ruido · " + texto, k);
      cuentas[k]++;
    } else {
      marcarInteractivo(dibujarPunto(capas[a], plano.x(xs[i]), plano.y(ys[i]), colorSerie(a), i), "Grupo " + (a + 1) + " · " + texto, a);
      cuentas[a]++;
    }
  }
  var series = [];
  for (var s = 0; s < k; s++) series.push({ nombre: "Grupo " + (s + 1) + " (" + cuentas[s] + ")", color: colorSerie(s) });
  series.push({ nombre: "Ruido (" + cuentas[k] + ")", color: colorVariable("--color-texto-muted", "#6f928d") });
  return crearTarjetaGrafico(svg, "dbscan", titulo, { resumen: k + " grupos y " + cuentas[k] + " puntos de ruido.", series: series });
}
