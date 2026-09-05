/* ===== LETRAS.JS - solo la ventana de Letras ===== */
const letrasGrid = $("#letrasGrid");
const letrasEmptyMsg = $("#letrasEmptyMsg");

async function renderLetrasGrid() {
  await loadSongs();
  letrasGrid.innerHTML = "";
  letrasEmptyMsg.hidden = songs.length > 0;

  songs.forEach((song) => {
    const card = document.createElement("div");
    card.className = "song-card";
    card.innerHTML = `
      <div class="thumb-box"><img alt="${song.name}"></div>
      <h3>${song.name}</h3>
    `;
    card.addEventListener("click", () => openPresentation(song));
    letrasGrid.appendChild(card);

    getThumbnail(song).then((url) => {
      if (url) card.querySelector("img").src = url;
    });
  });
}

appReady.then(() => renderLetrasGrid());