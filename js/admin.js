/* ===== ADMIN.JS - solo la ventana secreta de acceso (admin.html) =====
   El inicio de sesión de verdad lo hace auth.js (window.Auth);
   aquí solo se conecta el formulario de esta página. */
const adminOut = $("#adminLoggedOut");
const adminIn = $("#adminLoggedIn");
const adminForm = $("#adminForm");
const adminEmail = $("#adminEmail");
const adminPass = $("#adminPass");
const adminError = $("#adminError");
const adminSubmit = $("#adminSubmit");
const adminUser = $("#adminUser");
const adminLogout = $("#adminLogout");

function renderAdmin(user) {
  adminOut.classList.toggle("is-hidden", !!user);
  adminIn.classList.toggle("is-hidden", !user);
  if (user) adminUser.textContent = user.email || "";
}

// auth.js avisa con este evento cuando se sabe si hay sesión o no
window.addEventListener("auth-changed", (e) => renderAdmin(e.detail.user));

adminForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!window.Auth) {
    adminError.textContent = "No se cargó el módulo de acceso (auth.js). Revisa admin.html.";
    return;
  }
  const email = adminEmail.value.trim();
  const pass = adminPass.value;
  if (!email || !pass) {
    adminError.textContent = "Escribe tu correo y tu contraseña.";
    return;
  }
  adminSubmit.disabled = true;
  adminSubmit.textContent = "Entrando…";
  adminError.textContent = "";
  try {
    await window.Auth.login(email, pass);
    adminPass.value = "";
  } catch (err) {
    adminError.textContent = window.Auth.friendlyError(err);
  } finally {
    adminSubmit.disabled = false;
    adminSubmit.textContent = "Entrar";
  }
});

adminLogout.addEventListener("click", () => {
  if (window.Auth) window.Auth.logout();
});