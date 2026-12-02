// Tema claro u oscuro
// Este archivo se carga en el <head> para poner el tema antes de que se dibuje la pagina
// (asi no se ve un "parpadeo" blanco al abrir en modo oscuro).
// La eleccion se guarda en el navegador. Si nunca se eligio, se usa la del sistema.

function temaGuardado() {
  try {
    return localStorage.getItem("multistats_tema");
  } catch (e) {
    return null;
  }
}

function sistemaEnOscuro() {
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function ponerTema(tema) {
  var oscuro = tema === "oscuro";
  document.documentElement.classList.toggle("tema-oscuro", oscuro);
  actualizarBotonTema();
}

function cambiarTema() {
  var ahoraOscuro = document.documentElement.classList.contains("tema-oscuro");
  var nuevo = ahoraOscuro ? "claro" : "oscuro";
  ponerTema(nuevo);
  try {
    localStorage.setItem("multistats_tema", nuevo);
  } catch (e) {
    // si no se puede guardar, el tema dura hasta cerrar la pagina
  }
  redibujarConTema();
}

// Los graficos toman sus colores al dibujarse, por eso se vuelven a dibujar
// (con los mismos centroides iniciales, asi que el resultado no cambia)
function redibujarConTema() {
  if (typeof elegirColoresGrupos === "function") elegirColoresGrupos();
  if (typeof actualizarResolucionPasoAPaso === "function") actualizarResolucionPasoAPaso();
  var tabActivo = document.querySelector(".dash-res-tab--activo");
  if (tabActivo && typeof generarGraficoEnTab === "function") {
    var tab = tabActivo.getAttribute("data-tab");
    if (tab !== "pasos" && tab !== "reporte") generarGraficoEnTab(tab);
  }
}

// En modo claro el boton muestra una luna (para pasar a oscuro) y en modo oscuro un sol
function actualizarBotonTema() {
  var boton = document.getElementById("dash-btn-tema");
  if (!boton) return;
  var oscuro = document.documentElement.classList.contains("tema-oscuro");
  var sol = "<circle cx='12' cy='12' r='5'/><path d='M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'/>";
  var luna = "<path d='M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'/>";
  boton.innerHTML = "<svg class='dash-icono-svg' viewBox='0 0 24 24'>" + (oscuro ? sol : luna) + "</svg>";
  boton.title = oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro";
  boton.setAttribute("aria-label", boton.title);
  boton.setAttribute("aria-pressed", oscuro ? "true" : "false");
}

// se aplica apenas se carga el archivo
var temaInicial = temaGuardado();
if (!temaInicial) temaInicial = sistemaEnOscuro() ? "oscuro" : "claro";
ponerTema(temaInicial);

document.addEventListener("DOMContentLoaded", function () {
  var boton = document.getElementById("dash-btn-tema");
  if (boton) boton.addEventListener("click", cambiarTema);
  actualizarBotonTema();
});
