/* ==========================================================================
   TIRAMISÚ BAKERY — JavaScript de la portada
   ==========================================================================

   Dos cosas:
     1. El slideshow de productos destacados.
     2. Los filtros por categoría del menú.

   IMPORTANTE (seguridad): este código está en un ARCHIVO APARTE, no dentro de
   un <script> en el HTML. Nuestra Content-Security-Policy dice
   "script-src 'self'" SIN 'unsafe-inline', o sea que el navegador se niega a
   ejecutar cualquier JavaScript escrito dentro de la página. Eso es lo que
   frena un ataque XSS... y también frenaría nuestro propio código si lo
   escribiéramos ahí. Por eso vive aquí.

   "use strict" activa el modo estricto de JavaScript: convierte en errores
   varios descuidos que si no pasarían silenciosamente (como usar una variable
   sin declararla).
   ========================================================================== */

"use strict";

/* --------------------------------------------------------------------------
   1. SLIDESHOW
   --------------------------------------------------------------------------
   Todas las diapositivas están apiladas una encima de otra con CSS. Solo la
   que tiene la clase "activa" se ve. Este código se limita a mover esa clase
   de una a otra: TODA la animación la hace el CSS.
   -------------------------------------------------------------------------- */
function iniciarSlider() {
  const slider = document.querySelector(".slider");
  if (!slider) return;              // esta página no tiene slideshow: salimos

  const slides = slider.querySelectorAll(".slide");
  const puntos = slider.querySelectorAll(".punto");
  if (slides.length <= 1) return;   // con una sola foto no hay nada que rotar

  let actual = 0;
  let temporizador = null;
  const ESPERA = 6000;              // 6 segundos por diapositiva

  function mostrar(indice) {
    // El operador % (módulo) hace que el índice "dé la vuelta":
    //   si estamos en la última (4) y sumamos 1 -> 5 % 5 = 0 -> vuelve al inicio.
    // Le sumamos slides.length antes por si el índice viene negativo
    //   (al retroceder desde la primera): (-1 + 5) % 5 = 4 -> va a la última.
    actual = (indice + slides.length) % slides.length;

    slides.forEach(function (slide, i) {
      slide.classList.toggle("activa", i === actual);
      // aria-hidden le dice a los lectores de pantalla que ignoren lo que no
      // se está viendo. Sin esto leerían las cinco diapositivas seguidas.
      slide.setAttribute("aria-hidden", i === actual ? "false" : "true");
    });

    puntos.forEach(function (punto, i) {
      punto.classList.toggle("activo", i === actual);
    });
  }

  function avanzar()  { mostrar(actual + 1); }
  function retroceder() { mostrar(actual - 1); }

  function arrancarReloj() {
    detenerReloj();
    temporizador = setInterval(avanzar, ESPERA);
  }
  function detenerReloj() {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  }

  // Cada vez que el visitante toca un control, reiniciamos el reloj. Si no,
  // podría cambiar de foto y que un segundo después salte sola: molesto.
  function conReinicio(accion) {
    return function () { accion(); arrancarReloj(); };
  }

  const flechaIzq = slider.querySelector(".flecha.izq");
  const flechaDer = slider.querySelector(".flecha.der");
  if (flechaIzq) flechaIzq.addEventListener("click", conReinicio(retroceder));
  if (flechaDer) flechaDer.addEventListener("click", conReinicio(avanzar));

  puntos.forEach(function (punto, i) {
    punto.addEventListener("click", conReinicio(function () { mostrar(i); }));
  });

  // Cortesía: si el ratón está encima, el visitante está mirando. No cambiamos.
  slider.addEventListener("mouseenter", detenerReloj);
  slider.addEventListener("mouseleave", arrancarReloj);

  // Flechas del teclado, para quien no usa ratón.
  slider.addEventListener("keydown", function (evento) {
    if (evento.key === "ArrowLeft")  conReinicio(retroceder)();
    if (evento.key === "ArrowRight") conReinicio(avanzar)();
  });

  // Deslizar con el dedo en el celular.
  let inicioX = null;
  slider.addEventListener("touchstart", function (e) {
    inicioX = e.changedTouches[0].clientX;
    detenerReloj();
  }, { passive: true });

  slider.addEventListener("touchend", function (e) {
    if (inicioX === null) return;
    const recorrido = e.changedTouches[0].clientX - inicioX;
    // 45 píxeles de margen: menos que eso es un toque, no un deslizamiento.
    if (recorrido > 45) retroceder();
    else if (recorrido < -45) avanzar();
    inicioX = null;
    arrancarReloj();
  }, { passive: true });

  mostrar(0);
  arrancarReloj();
}


/* --------------------------------------------------------------------------
   2. FILTROS DEL MENÚ POR CATEGORÍA
   --------------------------------------------------------------------------
   Los productos YA están todos en la página (los mandó Django). Al pulsar una
   categoría no se pide nada al servidor: solo escondemos y mostramos tarjetas.
   Por eso el cambio es instantáneo.

   Cada tarjeta lleva un atributo data-categoria con el slug de su categoría.
   Los atributos que empiezan con "data-" son para guardar información nuestra
   dentro del HTML, y se leen desde JavaScript con .dataset.
   -------------------------------------------------------------------------- */
function iniciarFiltros() {
  const botones = document.querySelectorAll(".filtro");
  const tarjetas = document.querySelectorAll("[data-categoria]");
  if (!botones.length || !tarjetas.length) return;

  function filtrar(slug) {
    tarjetas.forEach(function (tarjeta) {
      const coincide = slug === "todo" || tarjeta.dataset.categoria === slug;
      tarjeta.classList.toggle("oculta", !coincide);
    });
  }

  botones.forEach(function (boton) {
    boton.addEventListener("click", function () {
      botones.forEach(function (b) {
        b.classList.remove("activo");
        // aria-pressed le dice a un lector de pantalla cuál está seleccionado.
        b.setAttribute("aria-pressed", "false");
      });
      boton.classList.add("activo");
      boton.setAttribute("aria-pressed", "true");

      filtrar(boton.dataset.filtro);
    });
  });
}


/* --------------------------------------------------------------------------
   Arranque
   --------------------------------------------------------------------------
   DOMContentLoaded se dispara cuando el HTML ya está completo. Si ejecutáramos
   el código antes, querySelector no encontraría nada porque los elementos
   todavía no existirían.
   -------------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", function () {
  iniciarSlider();
  iniciarFiltros();
});
