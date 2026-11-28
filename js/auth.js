/* =====================================================================
   AUTH.JS — acceso de administrador (archivo NUEVO)
   Se carga al FINAL de cada .html (después de firebase-auth-compat.js).

   - Los visitantes NUNCA ven nada de esto: la app se ve como siempre.
   - Para entrar como administrador hay dos formas:
       1) Tocar el logo 5 veces seguidas (abre la ventana de login).
       2) Abrir la página secreta admin.html.
   - Con sesión iniciada aparecen "Nueva Letra" y "Editar / Dar de baja"
     en el menú, y "Cerrar sesión" al final del menú.
   - La protección REAL está en las reglas de Firebase: aunque alguien
     manipule esta página, la base de datos solo deja escribir a tu cuenta.
   ===================================================================== */

(function () {
  if (typeof firebase === "undefined" || !firebase.apps || !firebase.apps.length) {
    console.warn("auth.js: Firebase no está inicializado (revisa databaseURL en firebase-config.js).");
    return; // las páginas protegidas se quedan ocultas por el CSS
  }
  if (!firebase.auth) {
    console.error("auth.js: falta cargar firebase-auth-compat.js antes de auth.js.");
    return;
  }

  const auth = firebase.auth();
  const body = document.body;
  const protectedSection = document.querySelector("#page-nueva, #page-editar");

  let currentUser = null;
  let loginOverlay = null, emailInput, passInput, errorEl, submitBtn;
  let toastEl = null, toastTimer = null;

  /* ---------------- mensajes de error entendibles ---------------- */
  function friendlyError(err) {
    switch (err && err.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
        return "Correo o contraseña incorrectos.";
      case "auth/invalid-email":
        return "El correo no es válido.";
      case "auth/too-many-requests":
        return "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";
      case "auth/network-request-failed":
        return "Sin conexión a internet.";
      case "auth/operation-not-allowed":
        return "El acceso con correo y contraseña no está activado en Firebase.";
      default:
        return (err && err.message) || "No se pudo iniciar sesión.";
    }
  }

  /* ---------------- aviso flotante ---------------- */
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "auth-toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------------- ventana de login (se crea una sola vez) ---------------- */
  function buildLogin() {
    if (loginOverlay) return;

    loginOverlay = document.createElement("div");
    loginOverlay.className = "modal-overlay";
    loginOverlay.innerHTML = `
      <form class="modal auth-modal" novalidate>
        <button type="button" class="modal-close" aria-label="Cerrar">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <line x1="5" y1="5" x2="19" y2="19" stroke="black" stroke-width="2.5" stroke-linecap="round"/>
            <line x1="19" y1="5" x2="5" y2="19" stroke="black" stroke-width="2.5" stroke-linecap="round"/>
          </svg>
        </button>
        <span class="modal-name-label auth-title">Acceso de administrador</span>
        <input type="email" class="modal-name-input" placeholder="correo" autocomplete="username">
        <input type="password" class="modal-name-input" placeholder="contraseña" autocomplete="current-password">
        <span class="auth-error" role="alert"></span>
        <button type="submit" class="btn-pill auth-submit">Entrar</button>
      </form>
    `;
    document.body.appendChild(loginOverlay);

    const form = loginOverlay.querySelector("form");
    emailInput = loginOverlay.querySelector('input[type="email"]');
    passInput = loginOverlay.querySelector('input[type="password"]');
    errorEl = loginOverlay.querySelector(".auth-error");
    submitBtn = loginOverlay.querySelector(".auth-submit");

    form.addEventListener("submit", submitLogin);
    loginOverlay.querySelector(".modal-close").addEventListener("click", closeLogin);
    loginOverlay.addEventListener("click", (e) => {
      if (e.target === loginOverlay) closeLogin();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && loginOverlay.classList.contains("open")) closeLogin();
    });
  }

  function openLogin() {
    if (currentUser) { toast("Ya iniciaste sesión"); return; }
    buildLogin();
    errorEl.textContent = "";
    loginOverlay.classList.add("open");
    setTimeout(() => emailInput.focus(), 60);
  }

  function closeLogin() {
    if (!loginOverlay) return;
    loginOverlay.classList.remove("open");
    passInput.value = "";
    errorEl.textContent = "";
  }

  async function submitLogin(e) {
    e.preventDefault();
    const email = emailInput.value.trim();
    const pass = passInput.value;
    if (!email || !pass) {
      errorEl.textContent = "Escribe tu correo y tu contraseña.";
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = "Entrando…";
    errorEl.textContent = "";
    try {
      await auth.signInWithEmailAndPassword(email, pass);
      closeLogin();
      toast("Sesión iniciada ✔");
    } catch (err) {
      errorEl.textContent = friendlyError(err);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Entrar";
    }
  }

  /* ---------------- cerrar sesión ---------------- */
  async function logout() {
    try {
      await auth.signOut();
      const sb = document.getElementById("sidebar");
      const ov = document.getElementById("sidebarOverlay");
      if (sb) sb.classList.remove("open");
      if (ov) ov.classList.remove("open");
      toast("Sesión cerrada");
    } catch (err) {
      console.error(err);
    }
  }

  /* ---------------- aviso en páginas protegidas ---------------- */
  if (protectedSection) {
    protectedSection.style.display = "none"; // oculta hasta confirmar sesión
    const main = document.querySelector("main");
    if (main) {
      const gate = document.createElement("div");
      gate.className = "auth-gate";
      gate.innerHTML = `
        <div class="auth-gate-card">
          <p>🔒 Esta sección es solo para el administrador.</p>
          <button type="button" class="btn-pill auth-gate-login">Iniciar sesión</button>
          <a class="auth-gate-back" href="letras.html">Volver a las letras</a>
        </div>
      `;
      main.appendChild(gate);
      gate.querySelector(".auth-gate-login").addEventListener("click", openLogin);
    }
  }

  /* ---------------- aplicar el estado de sesión a la página ---------------- */
  function applyState() {
    const ok = !!currentUser;
    body.classList.toggle("auth-ok", ok);
    body.classList.add("auth-ready");

    if (protectedSection) protectedSection.style.display = ok ? "" : "none";

    const nav = document.querySelector(".sidebar-nav");
    if (nav) {
      let btn = nav.querySelector(".nav-logout");
      if (ok && !btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nav-item nav-logout";
        btn.textContent = "Cerrar sesión";
        btn.addEventListener("click", logout);
        nav.appendChild(btn);
      }
      if (!ok && btn) btn.remove();
    }

    window.dispatchEvent(new CustomEvent("auth-changed", { detail: { user: currentUser } }));
  }

  auth.onAuthStateChanged((user) => {
    currentUser = user;
    applyState();
  });

  /* ---------------- acceso 1: 5 toques seguidos en el logo ---------------- */
  const logo = document.querySelector(".logo-wrap");
  if (logo) {
    let taps = 0, lastTap = 0;
    logo.addEventListener("click", () => {
      const now = Date.now();
      taps = now - lastTap < 1500 ? taps + 1 : 1;
      lastTap = now;
      if (taps >= 5) {
        taps = 0;
        openLogin();
      }
    });
  }

  /* ---------------- pequeña API para admin.js ---------------- */
  window.Auth = {
    login: (email, pass) => auth.signInWithEmailAndPassword(email, pass),
    logout,
    openLogin,
    friendlyError,
    get user() { return currentUser; },
  };
})();