/* ===== NUEVA.JS - solo la ventana de Nueva Letra ===== */
const btnAddLetras = $("#btnAddLetras");
const fileInput = $("#fileInput");
const dropzone = $("#dropzone");

const uploadModalOverlay = $("#uploadModalOverlay");
const uploadModalClose = $("#uploadModalClose");
const previewCanvas = $("#previewCanvas");
const songNameInput = $("#songNameInput");
const btnGuardar = $("#btnGuardar");

let pendingFile = null;
const MAX_FILE_MB = 8; // aviso suave, no bloqueo duro

btnAddLetras.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) handleFileSelected(e.target.files[0]);
});

["dragenter", "dragover"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((evt) =>
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  })
);
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (file && file.type === "application/pdf") handleFileSelected(file);
  else alert("Por favor arrastra un archivo PDF.");
});

async function handleFileSelected(file) {
  pendingFile = file;
  songNameInput.value = "";
  openModal(uploadModalOverlay);

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1 });
  previewCanvas.width = viewport.width;
  previewCanvas.height = viewport.height;
  const ctx = previewCanvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
}

btnGuardar.addEventListener("click", async () => {
  if (!rtdb) {
    alert("Firebase todavía no está bien configurado. Revisa el aviso rojo en la parte de arriba de la página.");
    return;
  }
  const name = songNameInput.value.trim();
  if (!name) { alert("Ponle un nombre a la canción."); return; }
  if (!pendingFile) { alert("No hay archivo seleccionado."); return; }

  const sizeMB = pendingFile.size / (1024 * 1024);
  if (sizeMB > MAX_FILE_MB) {
    const ok = confirm(
      `Este PDF pesa ${sizeMB.toFixed(1)} MB. Con Realtime Database funciona, ` +
      `pero PDFs muy grandes tardan más en subir/cargar. ¿Quieres continuar?`
    );
    if (!ok) return;
  }

  showLoader();
  try {
    const id = rtdb.ref("songs").push().key;
    const base64 = await fileToBase64(pendingFile);

    await rtdb.ref(`songs/${id}`).set({
      name,
      pdfBase64: base64,
      createdAt: firebase.database.ServerValue.TIMESTAMP,
    });

    closeModal(uploadModalOverlay);
    pendingFile = null;
    fileInput.value = "";
    window.location.href = "letras.html";
  } catch (err) {
    console.error(err);
    alert(
      "Hubo un error guardando la canción:\n\n" + err.message +
      "\n\nRevisa en firebase-config.js que 'databaseURL' esté bien pegada " +
      "(sin las comillas de ejemplo) y que ya hayas creado la Realtime " +
      "Database + reglas de lectura/escritura en la consola de Firebase."
    );
  }
  hideLoader();
});

uploadModalClose.addEventListener("click", () => closeModal(uploadModalOverlay));