/* ===== DICE.JS - solo la ventana de Dados ===== */
const helpBtn = $("#helpBtn");
const helpModalOverlay = $("#helpModalOverlay");
const diceCount = $("#diceCount");
const diceResults = $("#diceResults");
const btnGirar = $("#btnGirar");

diceCount.addEventListener("input", () => {
  let v = parseInt(diceCount.value, 10);
  if (isNaN(v)) return;
  if (v > 10) diceCount.value = 10;
  if (v < 1) diceCount.value = 1;
});

helpBtn.addEventListener("click", () => openModal(helpModalOverlay));
helpModalOverlay.addEventListener("click", (e) => {
  if (e.target === helpModalOverlay) closeModal(helpModalOverlay);
});

btnGirar.addEventListener("click", async () => {
  if (songs.length === 0) await loadSongs();
  if (songs.length === 0) { alert("No hay letras guardadas todavía."); return; }

  let n = parseInt(diceCount.value, 10) || 1;
  n = Math.min(10, Math.max(1, n));
  n = Math.min(n, songs.length);

  const shuffled = [...songs].sort(() => Math.random() - 0.5);
  const finalPicks = shuffled.slice(0, n);

  diceResults.innerHTML = "";
  const slotEls = [];

  for (let i = 0; i < n; i++) {
    const slot = document.createElement("div");
    slot.className = "dice-slot spinning";
    slot.innerHTML = `<div class="thumb-box"><img alt=""></div><h4>&nbsp;</h4>`;
    diceResults.appendChild(slot);
    slotEls.push(slot);
  }

  const spinIntervals = slotEls.map((slot) => {
    const img = slot.querySelector("img");
    const h4 = slot.querySelector("h4");
    return setInterval(() => {
      const rnd = songs[Math.floor(Math.random() * songs.length)];
      h4.textContent = rnd.name;
      getThumbnail(rnd).then((url) => { if (url) img.src = url; });
    }, 80);
  });

  slotEls.forEach((slot, i) => {
    const stopDelay = 900 + i * 350;
    setTimeout(() => {
      clearInterval(spinIntervals[i]);
      slot.classList.remove("spinning");
      slot.classList.add("landed");
      const song = finalPicks[i];
      const img = slot.querySelector("img");
      const h4 = slot.querySelector("h4");
      h4.textContent = song.name;
      getThumbnail(song).then((url) => { if (url) img.src = url; });
      slot.addEventListener("click", () => openPresentation(song));
      slot.style.cursor = "pointer";
    }, stopDelay);
  });
});

appReady.then(() => { diceResults.innerHTML = ""; });