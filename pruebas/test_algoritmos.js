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
  'js/aprendizaje/distancias.js',
  'js/aprendizaje/kmeans.js',
  'js/aprendizaje/kmedoids.js',
  'js/aprendizaje/jerarquico.js',
  'js/aprendizaje/pam.js',
  'js/aprendizaje/evaluacion.js'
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

console.log('--- TODAS LAS PRUEBAS DE ALGORITMOS PASARON ---');
