/* =====================================================================
   COMMON.JS
   Todo lo que comparten TODAS las ventanas: topbar, sidebar, buscador,
   miniaturas, carga de canciones y modo presentación.
   Este archivo se carga en TODAS las páginas, después de
   firebase-config.js y antes del JS específico de cada ventana
   (home.js / letras.js / nueva.js / dice.js / editar.js).
   ===================================================================== */

pdfjsLib.GlobalWorkerOptions.workerSrc =
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* --------------------------- ESTADO GLOBAL --------------------------- */
let songs = [];            // [{id, name, pdfBase64, createdAt}]
const thumbCache = {};     // cache en memoria de miniaturas ya generadas

/* --------------------------- HELPERS base64 --------------------------- */
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function base64ToUint8Array(base64) {
  const binaryStr = atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binaryStr.charCodeAt(i);
  return bytes;
}

/* --------------------------- LOADER helper --------------------------- */
const loader = $("#loader");
function showLoader() { loader && loader.classList.add("open"); }
function hideLoader() { loader && loader.classList.remove("open"); }

/* --------------------------- MODALES genéricos --------------------------- */
function openModal(overlay) { overlay.classList.add("open"); }
function closeModal(overlay) { overlay.classList.remove("open"); }

/* =====================================================================
   REALTIME DATABASE: cargar canciones
   ===================================================================== */
async function loadSongs() {
  if (!rtdb) {
    // firebase-config.js ya mostró el aviso en pantalla; no seguimos.
    songs = [];
    return;
  }
  showLoader();
  try {
    const snap = await rtdb.ref("songs").orderByChild("name").once("value");
    songs = [];
    snap.forEach((child) => {
      songs.push({ id: child.key, ...child.val() });
    });
  } catch (err) {
    console.error("Error cargando canciones:", err);
    songs = [];
  }
  hideLoader();
}

/* =====================================================================
   THUMBNAILS (primera página del PDF como imagen)
   ===================================================================== */
async function getThumbnail(song) {
  if (thumbCache[song.id]) return thumbCache[song.id];

  const lsKey = `thumb_${song.id}`;
  const cached = localStorage.getItem(lsKey);
  if (cached) {
    thumbCache[song.id] = cached;
    return cached;
  }

  try {
    const pdf = await pdfjsLib.getDocument({ data: base64ToUint8Array(song.pdfBase64) }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.6 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
    thumbCache[song.id] = dataUrl;
    try { localStorage.setItem(lsKey, dataUrl); } catch (e) { /* storage lleno, ignorar */ }
    return dataUrl;
  } catch (err) {
    console.error("Error generando miniatura para", song.name, err);
    return null;
  }
}

/* =====================================================================
   SIDEBAR (presente en todas las ventanas)
   ===================================================================== */
const menuBtn = $("#menuBtn");
const closeSidebarBtn = $("#closeSidebarBtn");
const sidebar = $("#sidebar");
const sidebarOverlay = $("#sidebarOverlay");

function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.add("open");
}
function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("open");
}

if (menuBtn) menuBtn.addEventListener("click", openSidebar);
if (closeSidebarBtn) closeSidebarBtn.addEventListener("click", closeSidebar);
if (sidebarOverlay) sidebarOverlay.addEventListener("click", closeSidebar);

/* =====================================================================
   BÚSQUEDA (barra superior, presente en todas las ventanas)
   ===================================================================== */
const searchInput = $("#searchInput");
const searchResults = $("#searchResults");
let searchDebounce = null;

if (searchInput) {
  searchInput.addEventListener("input", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(runSearch, 150);
  });
  searchInput.addEventListener("focus", runSearch);
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) searchResults.classList.remove("open");
  });
}

async function runSearch() {
  const q = searchInput.value.trim().toLowerCase();
  if (songs.length === 0) await loadSongs();

  const matches = q
    ? songs.filter((s) => s.name.toLowerCase().includes(q))
    : songs;

  searchResults.innerHTML = "";
  if (matches.length === 0) {
    searchResults.innerHTML = `<div class="search-result-empty">Sin resultados</div>`;
  } else {
    matches.slice(0, 12).forEach((song) => {
      const item = document.createElement("div");
      item.className = "search-result-item";
      item.textContent = song.name;
      item.addEventListener("click", () => {
        searchResults.classList.remove("open");
        searchInput.value = "";
        openPresentation(song);
      });
      searchResults.appendChild(item);
    });
  }
  searchResults.classList.add("open");
}

/* =====================================================================
   MODO PRESENTACIÓN (presente en todas las ventanas)
   ===================================================================== */
let currentPdfDoc = null;
let currentPage = 1;
let totalPages = 1;

const presentation = $("#presentation");
const presentationCanvas = $("#presentationCanvas");
const presentationClose = $("#presentationClose");

async function openPresentation(song) {
  showLoader();
  try {
    currentPdfDoc = await pdfjsLib.getDocument({ data: base64ToUint8Array(song.pdfBase64) }).promise;
    totalPages = currentPdfDoc.numPages;
    currentPage = 1;
    presentation.classList.add("open");
    await renderPresentationPage();

    // Pantalla completa real del navegador (con prefijos por compatibilidad)
    try {
      const el = presentation;
      const request =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.msRequestFullscreen;
      if (request) await request.call(el);
    } catch (fsErr) {
      // Si el navegador bloquea el fullscreen (poco común), seguimos
      // igual en el overlay a pantalla completa de CSS, sin romper nada.
      console.warn("No se pudo activar pantalla completa:", fsErr);
    }
  } catch (err) {
    console.error(err);
    alert("No se pudo abrir el PDF.");
  }
  hideLoader();
}

async function renderPresentationPage() {
  const page = await currentPdfDoc.getPage(currentPage);
  const viewport = page.getViewport({ scale: 2 });
  presentationCanvas.width = viewport.width;
  presentationCanvas.height = viewport.height;
  const ctx = presentationCanvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
}

function closePresentation() {
  presentation.classList.remove("open");
  currentPdfDoc = null;

  // Salir de pantalla completa real si seguimos en ella
  const exit =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.msExitFullscreen;
  if (document.fullscreenElement && exit) {
    exit.call(document).catch(() => {});
  }
}

if (presentationClose) presentationClose.addEventListener("click", closePresentation);

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && presentation.classList.contains("open")) {
    presentation.classList.remove("open");
    currentPdfDoc = null;
  }
});

document.addEventListener("keydown", (e) => {
  if (!presentation || !presentation.classList.contains("open")) return;
  if (e.key === "Escape") {
    closePresentation();
  } else if (e.key === "ArrowRight") {
    if (currentPage < totalPages) { currentPage++; renderPresentationPage(); }
  } else if (e.key === "ArrowLeft") {
    if (currentPage > 1) { currentPage--; renderPresentationPage(); }
  }
});

/* =====================================================================
   INIT — cada página espera a "appReady" antes de dibujar lo suyo
   ===================================================================== */
const appReady = loadSongs();