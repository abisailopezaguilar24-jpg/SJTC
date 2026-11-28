/* =====================================================================
   MOBILE.JS — visor de diapositivas para celular (archivo NUEVO)
   Se carga al FINAL de cada .html, después de common.js y del js de la
   ventana. En celular/tablet táctil reemplaza el modo presentación por
   un visor vertical (se desliza con el dedo, botón X arriba). En
   computadora no hace nada: sigue funcionando el modo presentación
   normal de common.js (pantalla completa + flechas + Esc).
   Para quitarlo: borra la línea <script ... mobile.js> de los .html.
   ===================================================================== */

(function () {
  // Celular/tablet táctil o pantalla angosta
  const isMobile = () =>
    window.matchMedia("(max-width: 820px), (pointer: coarse)").matches;

  // Guardamos la función original de common.js para usarla en computadora
  const desktopOpen = window.openPresentation;

  let viewer, scroller, titleEl, counterEl, closeBtn;
  let token = 0;          // para cancelar renders si cierran el visor a medias
  let totalPages = 0;
  let wakeLock = null;

  /* ---------- crear el visor (una sola vez) ---------- */
  function ensureViewer() {
    if (viewer) return;

    viewer = document.createElement("div");
    viewer.className = "m-viewer";
    viewer.innerHTML = `
      <div class="m-viewer-bar">
        <span class="m-viewer-title"></span>
        <span class="m-viewer-counter"></span>
        <button class="m-viewer-close" aria-label="Cerrar">✕</button>
      </div>
      <div class="m-viewer-scroll"></div>
    `;
    document.body.appendChild(viewer);

    titleEl = viewer.querySelector(".m-viewer-title");
    counterEl = viewer.querySelector(".m-viewer-counter");
    closeBtn = viewer.querySelector(".m-viewer-close");
    scroller = viewer.querySelector(".m-viewer-scroll");

    // X: si abrimos el visor con pushState, regresamos con history.back()
    closeBtn.addEventListener("click", () => {
      if (history.state && history.state.mViewer) history.back();
      else doClose();
    });

    // Botón "atrás" del celular también cierra el visor (no te saca de la página)
    window.addEventListener("popstate", () => {
      if (viewer.classList.contains("open")) doClose();
    });

    // Esc (por si hay teclado conectado)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && viewer.classList.contains("open")) closeBtn.click();
    });

    // Contador "3 / 12" según la diapositiva que va por la mitad de la pantalla
    let raf = 0;
    scroller.addEventListener("scroll", () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const mid = scroller.scrollTop + scroller.clientHeight / 2;
        let current = 1;
        for (const c of scroller.children) {
          if (c.offsetTop <= mid) current = Number(c.dataset.page);
          else break;
        }
        counterEl.textContent = `${current} / ${totalPages}`;
      });
    });
  }

  function doClose() {
    token++;
    viewer.classList.remove("open");
    document.body.classList.remove("m-lock");
    scroller.innerHTML = "";
    scroller.scrollTop = 0;
    releaseWake();
  }

  /* ---------- mantener la pantalla encendida mientras lees ---------- */
  async function requestWake() {
    try {
      if ("wakeLock" in navigator) wakeLock = await navigator.wakeLock.request("screen");
    } catch (e) { /* no pasa nada si el navegador no lo permite */ }
  }
  function releaseWake() {
    try { if (wakeLock) wakeLock.release(); } catch (e) {}
    wakeLock = null;
  }

  /* ---------- abrir una canción en el visor móvil ---------- */
  window.openPresentation = async function (song) {
    // En computadora: comportamiento de siempre
    if (!isMobile()) return desktopOpen(song);

    const myToken = ++token;
    showLoader();
    try {
      const pdf = await pdfjsLib.getDocument({
        data: base64ToUint8Array(song.pdfBase64),
      }).promise;
      if (myToken !== token) return;

      ensureViewer();
      titleEl.textContent = song.name;
      totalPages = pdf.numPages;
      counterEl.textContent = `1 / ${totalPages}`;
      scroller.innerHTML = "";

      // Espacios reservados (para que el scroll ya tenga su largo final)
      const firstPage = await pdf.getPage(1);
      const vp1 = firstPage.getViewport({ scale: 1 });
      const canvases = [];
      for (let i = 1; i <= totalPages; i++) {
        const c = document.createElement("canvas");
        c.className = "m-slide";
        c.dataset.page = i;
        c.style.aspectRatio = `${vp1.width} / ${vp1.height}`;
        scroller.appendChild(c);
        canvases.push(c);
      }

      // Mostrar el visor
      viewer.classList.add("open");
      document.body.classList.add("m-lock");
      history.pushState({ mViewer: true }, "");
      requestWake();

      // Dibujar las diapositivas una por una (la primera sale de inmediato)
      const cssWidth = scroller.clientWidth - 16;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      for (let i = 1; i <= totalPages; i++) {
        if (myToken !== token) return; // cerraron el visor
        const page = i === 1 ? firstPage : await pdf.getPage(i);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
        const c = canvases[i - 1];
        c.width = viewport.width;
        c.height = viewport.height;
        await page.render({ canvasContext: c.getContext("2d"), viewport }).promise;
        c.style.aspectRatio = ""; // ya tiene su tamaño real
        if (i === 1) hideLoader();
      }
    } catch (err) {
      console.error(err);
      alert("No se pudo abrir el PDF.");
    } finally {
      hideLoader();
    }
  };
})();