/* ===== EDITAR.JS - solo la ventana de Editar / Dar de baja ===== */
const editarSearchInput = $("#editarSearchInput");
const editarList = $("#editarList");
const renameModalOverlay = $("#renameModalOverlay");
const renameModalClose = $("#renameModalClose");
const renameInput = $("#renameInput");
const btnGuardarRename = $("#btnGuardarRename");
let renameTargetId = null;

editarSearchInput.addEventListener("input", () => {
  renderEditarList(editarSearchInput.value);
});

async function renderEditarList(query = "") {
  if (songs.length === 0) await loadSongs();
  const q = query.trim().toLowerCase();
  const list = q ? songs.filter((s) => s.name.toLowerCase().includes(q)) : songs;

  editarList.innerHTML = "";
  if (list.length === 0) {
    editarList.innerHTML = `<p class="empty-msg">No se encontraron letras.</p>`;
    return;
  }

  list.forEach((song) => {
    const row = document.createElement("div");
    row.className = "editar-item";
    row.innerHTML = `
      <div class="thumb-box"><img alt="${song.name}"></div>
      <div class="name">${song.name}</div>
      <button class="btn-rename">Renombrar</button>
      <button class="btn-delete">Eliminar</button>
    `;
    getThumbnail(song).then((url) => { if (url) row.querySelector("img").src = url; });

    row.querySelector(".btn-rename").addEventListener("click", () => {
      renameTargetId = song.id;
      renameInput.value = song.name;
      openModal(renameModalOverlay);
    });

    row.querySelector(".btn-delete").addEventListener("click", () => {
      deleteSong(song);
    });

    editarList.appendChild(row);
  });
}

renameModalClose.addEventListener("click", () => closeModal(renameModalOverlay));

btnGuardarRename.addEventListener("click", async () => {
  const newName = renameInput.value.trim();
  if (!newName || !renameTargetId) return;
  showLoader();
  try {
    await rtdb.ref(`songs/${renameTargetId}`).update({ name: newName });
    closeModal(renameModalOverlay);
    await loadSongs();
    renderEditarList(editarSearchInput.value);
  } catch (err) {
    console.error(err);
    alert("No se pudo renombrar la canción:\n" + err.message);
  }
  hideLoader();
});

async function deleteSong(song) {
  const ok = confirm(`¿Eliminar "${song.name}"? Esta acción no se puede deshacer.`);
  if (!ok) return;
  showLoader();
  try {
    await rtdb.ref(`songs/${song.id}`).remove();
    localStorage.removeItem(`thumb_${song.id}`);
    delete thumbCache[song.id];
    await loadSongs();
    renderEditarList(editarSearchInput.value);
  } catch (err) {
    console.error(err);
    alert("No se pudo eliminar la canción:\n" + err.message);
  }
  hideLoader();
}

appReady.then(() => renderEditarList());