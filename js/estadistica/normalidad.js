// Prueba de normalidad de Shapiro-Wilk (aproximacion de Royston, 1995)
// H0: los datos vienen de una distribucion normal.
// Sirve para decidir entre la prueba t / ANOVA (si son normales) o Mann-Whitney / Kruskal-Wallis (si no).

// Inversa de la normal estandar: el z que deja el area p a la izquierda (algoritmo de Acklam)
function normalInversa(p) {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  var q, r;
  if (p < 0.02425) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - 0.02425) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// Polinomio c0 + c1·x + c2·x² + ...
function polinomio(coef, x) {
  var suma = 0;
  for (var i = coef.length - 1; i >= 0; i--) suma = suma * x + coef[i];
  return suma;
}

// Devuelve { W, p, n } o null (se necesitan entre 3 y 5000 datos)
function shapiroWilk(valores) {
  var x = valores.slice().sort(function (a, b) { return a - b; });
  var n = x.length;
  if (n < 3 || n > 5000) return null;
  var m = media(x);
  var ss = 0;
  for (var i = 0; i < n; i++) ss += Math.pow(x[i] - m, 2);
  if (ss === 0) return null; // todos iguales

  // coeficientes a_i
  var a = [];
  if (n === 3) {
    a = [-Math.SQRT1_2, 0, Math.SQRT1_2];
  } else {
    var mi = [];
    var mm = 0;
    for (var j = 0; j < n; j++) {
      mi.push(normalInversa((j + 1 - 0.375) / (n + 0.25)));
      mm += mi[j] * mi[j];
    }
    var u = 1 / Math.sqrt(n);
    var an = polinomio([0, 0.221157, -0.147981, -2.071190, 4.434685, -2.706056], u) + mi[n - 1] / Math.sqrt(mm);
    var phi, inicio;
    for (var k = 0; k < n; k++) a.push(0);
    if (n > 5) {
      var an1 = polinomio([0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633], u) + mi[n - 2] / Math.sqrt(mm);
      phi = (mm - 2 * mi[n - 1] * mi[n - 1] - 2 * mi[n - 2] * mi[n - 2]) / (1 - 2 * an * an - 2 * an1 * an1);
      a[n - 1] = an; a[0] = -an;
      a[n - 2] = an1; a[1] = -an1;
      inicio = 2;
    } else {
      phi = (mm - 2 * mi[n - 1] * mi[n - 1]) / (1 - 2 * an * an);
      a[n - 1] = an; a[0] = -an;
      inicio = 1;
    }
    for (var t = inicio; t < n - inicio; t++) a[t] = mi[t] / Math.sqrt(phi);
  }

  var b = 0;
  for (var s = 0; s < n; s++) b += a[s] * x[s];
  var W = Math.min(1, b * b / ss);

  // p-valor
  var p;
  if (n === 3) {
    p = Math.max(0, 6 / Math.PI * (Math.asin(Math.sqrt(W)) - Math.asin(Math.sqrt(0.75))));
  } else if (n <= 11) {
    var gamma = 0.459 * n - 2.273;
    var mu = polinomio([0.5440, -0.39978, 0.025054, -0.0006714], n);
    var sigma = Math.exp(polinomio([1.3822, -0.77857, 0.062767, -0.0020322], n));
    var z = (-Math.log(gamma - Math.log(1 - W)) - mu) / sigma;
    p = 1 - normalCDF(z);
  } else {
    var ln = Math.log(n);
    var mu2 = polinomio([-1.5861, -0.31082, -0.083751, 0.0038915], ln);
    var sigma2 = Math.exp(polinomio([-0.4803, -0.082676, 0.0030302], ln));
    var z2 = (Math.log(1 - W) - mu2) / sigma2;
    p = 1 - normalCDF(z2);
  }
  // a = coeficientes, x = datos ordenados, b = Σ aᵢ x₍ᵢ₎, ss = Σ (xᵢ − x̄)² (para mostrar el calculo)
  return { W: W, p: Math.min(1, Math.max(0, p)), n: n, a: a, x: x, b: b, ss: ss };
}

// Puntos del grafico Q-Q: cuantil teorico normal contra el dato ordenado
function puntosQQ(valores) {
  var x = valores.slice().sort(function (a, b) { return a - b; });
  var n = x.length;
  var teoricos = [];
  for (var i = 0; i < n; i++) teoricos.push(normalInversa((i + 1 - 0.375) / (n + 0.25)));
  return { teoricos: teoricos, datos: x };
}
