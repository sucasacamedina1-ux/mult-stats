// Pruebas de los algoritmos con los ejemplos de las clases
// Semana 11: jerarquico · Semana 13: PAM (BUILD + SWAP) · Semana 15: CLARA y Silhouette
// Se corre con:  node pruebas/test_algoritmos.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

console.log('--- PRUEBAS DE ALGORITMOS (EJEMPLOS DE CLASE) ---');

// funciones de ayuda que usan los archivos (en la app estan en otros scripts)
global.escaparHTML = (t) => String(t);
global.numeroCorto = (v) => String(Math.round(v * 100) / 100);
global.sortearIndices = function (n, k) {
  const disponibles = [...Array(n).keys()];
  const elegidos = [];
  for (let c = 0; c < k; c++) elegidos.push(disponibles.splice(Math.floor(Math.random() * disponibles.length), 1)[0]);
  return elegidos;
};

const scripts = [
  'js/estadistica/descriptiva.js',
  'js/datos/validacion.js',
  'js/estadistica/frecuencias.js',
  'js/estadistica/regresion.js',
  'js/estadistica/inferencia.js',
  'js/estadistica/pca.js',
  'js/estadistica/noparametricas.js',
  'js/estadistica/normalidad.js',
  'js/estadistica/anova.js',
  'js/datos/importacion.js',
  'js/aprendizaje/distancias.js',
  'js/aprendizaje/kmeans.js',
  'js/aprendizaje/kmedoids.js',
  'js/aprendizaje/jerarquico.js',
  'js/aprendizaje/pam.js',
  'js/aprendizaje/evaluacion.js',
  'js/aprendizaje/dbscan.js',
  'js/aprendizaje/comparar.js'
];
for (const s of scripts) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', s), 'utf8'), { filename: s });
}

function revisar(condicion, mensaje) {
  if (!condicion) throw new Error('Fallo: ' + mensaje);
  console.log('✓ ' + mensaje);
}
const cerca = (a, b, tol) => Math.abs(a - b) <= (tol || 0.001);

// ---- Semana 13: PAM con distancia Manhattan ----
const estudiantes = [[2, 4], [3, 5], [4, 4], [8, 9], [9, 8], [10, 9]]; // A, B, C, D, E, F
const D = matrizDistancias(estudiantes, 'manhattan');
revisar(D[0].join(',') === '0,2,2,11,11,13' && D[5].join(',') === '13,11,11,2,2,0', 'PAM: matriz de distancias Manhattan igual a la diapositiva');
const pam = ejecutarPAM(estudiantes, 2, 'manhattan', 2, [0, 3]);
revisar(pam.swap[0].costo === 8 && pam.swap[0].porGrupo.join('+') === '4+4', 'PAM: costo inicial con medoides A y D = 4 + 4 = 8');
const ab = pam.swap[0].pruebas.find(p => p.sale === 0 && p.entra === 1);
const de = pam.swap[0].pruebas.find(p => p.sale === 3 && p.entra === 4);
revisar(ab.costo === 8 && de.costo === 8 && pam.swap[0].mejor === null, 'PAM: los intercambios A por B y D por E no mejoran (costo 8)');
revisar(pam.indicesMedoides.join(',') === '0,3' && pam.asignaciones.join('') === '000111', 'PAM: medoides finales A y D, clusters {A,B,C} y {D,E,F}');

// ---- Semana 15: CLARA y Silhouette con una sola variable ----
const horas = [1, 2, 3, 4, 5, 20, 21, 22, 23, 24].map(v => [v]); // E1 ... E10
const Dh = matrizDistancias(horas, 'manhattan');
revisar(costoConMedoides(Dh, [1, 7]).costo === 13 && costoConMedoides(Dh, [2, 7]).costo === 12, 'CLARA: muestra 1 (medoides 2 y 22) cuesta 13 y muestra 2 (3 y 22) cuesta 12');
const clara = ejecutarCLARA(horas, 2, 'manhattan', 2, 3, 6);
revisar(clara.muestras.length === 3 && clara.costoTotal === Math.min(...clara.muestras.map(m => m.costoTotal)), 'CLARA: se queda con la muestra de menor costo total');
const asig = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1];
const sil = calcularSilueta(horas, asig, 'manhattan', 2);
revisar(sil.a[0] === 2.5 && sil.b[0] === 21 && cerca(sil.s[0], 0.881), 'Silhouette de E1: a = 2.50, b = 21.00, s = 0.881');
revisar(cerca(sil.s[2], 0.921) && cerca(sil.s[4], 0.853), 'Silhouette de E3 = 0.921 y de E5 = 0.853 (tabla de la clase)');
revisar(cerca(sil.promedio, 0.894), 'Silhouette promedio = 0.894');
const db = indiceDaviesBouldin(horas, asig, 2);
const ch = indiceCalinskiHarabasz(horas, asig, 2);
revisar(db.valor > 0 && db.valor < 0.5 && ch.valor > 100, 'Davies-Bouldin bajo y Calinski-Harabasz alto en grupos bien separados');

// ---- Semana 11: clustering jerarquico ----
const seis = [[2, 10], [3, 11], [4, 12], [8, 17], [9, 18], [10, 19]];
for (const enlace of ['simple', 'completo', 'promedio', 'ward']) {
  const j = ejecutarJerarquico(seis, 2, 'euclidiana', 2, enlace);
  revisar(j.pasos.length === 5 && j.asignaciones.join('') === '000111', 'Aglomerativo con enlace ' + enlace + ': 5 uniones y corte K = 2 → {A,B,C} y {D,E,F}');
}
const simple = ejecutarJerarquico(seis, 2, 'euclidiana', 2, 'simple');
revisar(cerca(simple.pasos[0].distancia, Math.SQRT2) && cerca(simple.pasos[4].distancia, Math.sqrt(41)), 'Enlace simple: primera unión a √2 = 1.41 y la última a √41 = 6.40 (distancia mínima C–D)');
const diana = ejecutarDiana(seis, 2, 'euclidiana', 2);
revisar(diana.asignaciones.join('') === '000111' && diana.pasos[0].dividido.length === 6, 'Divisivo DIANA: empieza con todos y la primera división separa {A,B,C} de {D,E,F}');
revisar(dibujarDendrogramaSVG(simple.arbol, ['A', 'B', 'C', 'D', 'E', 'F'], simple.asignaciones, simple.alturaCorte, ['#000', '#111']).indexOf('<svg') === 0, 'El dendrograma se dibuja como SVG');

// ---- Lo que se agrego revisando mult-stats-main ----
const mw = pruebaMannWhitney([1, 2, 3], [4, 5, 6]);
revisar(mw.U === 0, 'Mann-Whitney: grupos sin traslape dan U = 0');
const kw = pruebaKruskalWallis([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
revisar(cerca(kw.H, 7.2) && kw.gl === 2, 'Kruskal-Wallis: H = 7.2 con 2 gl');
const b1 = bootstrapMedia([1, 2, 3, 4, 5], 0.95, 1000, 123);
const b2 = bootstrapMedia([1, 2, 3, 4, 5], 0.95, 1000, 123);
revisar(b1.inferior === b2.inferior && b1.superior === b2.superior && b1.inferior <= 3 && b1.superior >= 3, 'Bootstrap: con la misma semilla sale el mismo intervalo y contiene la media 3');
revisar(diagnosticoResiduos([1, -1, 1, -1]).dw === 3, 'Durbin-Watson de [1, -1, 1, -1] = 3');
const pca = calcularPCA([[1, 2], [2, 4], [3, 6], [4, 8]]);
revisar(cerca(pca.explicada[0], 100), 'PCA: dos variables colineales, el CP1 explica el 100 %');
const filasCSV = separarCSV('nombre,ciudad\n"Ana","Puno, Perú"\n"Luis ""el grande""",Juliaca\n', detectarDelimitador('nombre,ciudad'));
revisar(filasCSV.length === 3 && filasCSV[1][1] === 'Puno, Perú' && filasCSV[2][0] === 'Luis "el grande"', 'CSV: respeta comillas y comillas dobles');
revisar(detectarDelimitador('a;b;c\n1;2;3') === ';', 'CSV: detecta el punto y coma como separador');
azarActual = crearAleatorio(7);
const r1 = ejecutarKmeans(seis, 2, 100, 'euclidiana', 2);
azarActual = crearAleatorio(7);
const r2 = ejecutarKmeans(seis, 2, 100, 'euclidiana', 2);
revisar(r1.centroidesIniciales.join('|') === r2.centroidesIniciales.join('|'), 'Semilla: K-Means con la misma semilla empieza igual');

// ---- Diagrama de barras: el conteo junta espacios y numeros escritos distinto ----
const frec = tablaFrecuencias(['Puno', ' Puno', 'Juliaca', '', null, 'Puno ']);
revisar(frec.filas.length === 2 && frec.filas[1].valor === 'Puno' && frec.filas[1].absoluta === 3 && frec.total === 4, 'Frecuencias: " Puno" y "Puno" cuentan juntos (Puno = 3)');
const frecNum = tablaFrecuencias([3, '3', '3.0', 2]);
revisar(frecNum.filas.length === 2 && frecNum.filas[1].absoluta === 3, 'Frecuencias: 3, "3" y "3.0" son el mismo valor');

// ---- Distribucion t (valores de la tabla t de Student) ----
revisar(cerca(tCritico(0.95, 2), 4.3027) && cerca(tCritico(0.95, 5), 2.5706) && cerca(tCritico(0.95, 30), 2.0423), 't crítico al 95 %: gl 2 = 4.303, gl 5 = 2.571, gl 30 = 2.042');
revisar(cerca(pValorT(2, 5), 0.10194, 1e-4) && cerca(pValorT(2, 299), 0.04640, 1e-4), 'p-valor de t = 2: gl 5 = 0.102 y gl 299 = 0.046 (con muestras grandes ya no sale NaN)');
const frecMay = tablaFrecuencias(['Puno', 'PUNO', 'Puno', 'NA', 'sin dato', 'Juli']);
revisar(frecMay.filas.length === 2 && frecMay.filas[1].valor === 'Puno' && frecMay.filas[1].absoluta === 3 && frecMay.total === 4, 'Frecuencias: PUNO y Puno juntos, y NA o "sin dato" no cuentan como categoría');
revisar(esValorPerdido('sin dato') && esValorPerdido('S/D'), '"sin dato" y "S/D" son valores perdidos');

// ---- Normalidad, ANOVA, chi-cuadrado, DBSCAN y Rand (valores comparados con scipy) ----
const sw = shapiroWilk([2.3, 3.1, 4.8, 5.0, 5.2, 6.7, 7.1, 8.4, 9.9, 12.5]);
const sw2 = shapiroWilk([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 100]);
revisar(sw.p > 0.05 && sw2.p < 0.0001 && sw2.W < 0.6, 'Shapiro-Wilk: datos parecidos a normal (p > 0.05) y con un atípico enorme (p < 0.0001)');
revisar(cerca(normalInversa(0.975), 1.959964, 1e-5) && cerca(normalInversa(0.5), 0, 1e-9), 'Inversa de la normal: z(0.975) = 1.96');
const an = anovaUnFactor([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
revisar(cerca(an.F, 27) && an.glEntre === 2 && an.glDentro === 6 && cerca(an.p, 0.001, 1e-3), 'ANOVA: F = 27 con gl 2 y 6');
revisar(cerca(pValorF(3.885, 2, 12), 0.05, 1e-3), 'F crítica 3.885 con gl (2, 12) deja p = 0.05');
const chi = chiCuadradoIndependencia(['A','A','A','A','B','B','B','B'], ['x','x','x','y','y','y','y','x']);
revisar(cerca(chi.chi2, 2) && chi.gl === 1, 'Chi-cuadrado de una tabla 2×2: χ² = 2 con 1 gl');
const db2 = ejecutarDBSCAN([[1], [1.2], [1.1], [5], [5.1], [5.2], [20]], 0.5, 2, 'euclidiana', 2);
revisar(db2.k === 2 && db2.ruido === 1 && db2.asignaciones[6] === -1, 'DBSCAN: 2 grupos y el 20 queda como ruido');
const cr = compararConReales([0, 0, 1, 1], ['a', 'a', 'b', 'b']);
revisar(cr.pureza === 1 && cr.rand === 1 && cr.ari === 1, 'Comparar con grupos reales: agrupamiento perfecto da pureza, Rand y Rand ajustado = 1');

console.log('--- TODAS LAS PRUEBAS DE ALGORITMOS PASARON ---');
